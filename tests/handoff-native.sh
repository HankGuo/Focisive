#!/bin/bash
# WKWebView -> Swift runner -> isolated fake CLIs -> Swift -> app. No real model or account.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[[ "$(basename "$PWD")" = Focisive ]] || { echo 'Refusing to run outside Focisive checkout' >&2; exit 2; }
mkdir -p .work evidence/direct
work="$(mktemp -d "$PWD/.work/handoffQA_XXXXXX")"
work="$(cd "$work" && pwd -P)"
root="$work/home"
T="$work/HandoffQA.app/Contents"
mkdir -p "$T/Resources" "$T/MacOS" "$root/bin" "$root/Library/Application Support" "$work/dev-state" "$work/project" "$work/tmp"
cp candidate/src/Info.plist "$T/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier org.focisive.qa.native-qa' "$T/Info.plist"
cp candidate/src/*.js candidate/src/*.html candidate/src/*.css candidate/src/*.py "$T/Resources/"
cp -R candidate/src/marks "$T/Resources/"
if [ -f src/Desk.icns ]; then cp src/Desk.icns "$T/Resources/"; fi
# Fixture is the sole executable for each allowed adapter. No fake node wrapper required.
cp tests/handoff-fixture.py "$work/fixture"
chmod 700 "$work/fixture"
for id in codex agy kimi mcode claude codebuddy; do ln -s "$work/fixture" "$root/bin/$id"; done
printf 'export PATH="$HOME/bin:/usr/bin:/bin"\n' >"$root/.zshrc"
printf 'NATIVE-HANDOFF-PROJECT-PROOF\n' >"$work/project/TASK.md"
/usr/bin/python3 - "$work" "$T/Resources/view.js" <<'PY'
import json, pathlib, sys
w=pathlib.Path(sys.argv[1]); view=pathlib.Path(sys.argv[2]); q=w/'project'; home=w/'home'
state={'active':'nativeqa','members':['codex','agy','kimi','mcode','claude','codebuddy'],'chats':[{'id':'nativeqa','lead':'codex','rows':[],'draft':'','time':1,'unread':False,'project':str(q)}]}
(w/'dev-state'/'聊天记录.json').write_text(json.dumps(state,ensure_ascii=False))
with view.open('a') as f:
    f.write('\nconst handoffQARoot='+json.dumps(str(w))+';\n')
PY
cat tests/handoff-native-check.js >> "$T/Resources/view.js"
actual=$(env -i HOME="$root" CFFIXED_USER_HOME="$root" PATH="/usr/bin:/bin" ZDOTDIR="$root" SHELL=/bin/zsh TMPDIR="$work/tmp/" /usr/bin/swift -e 'import Foundation;print(FileManager.default.homeDirectoryForCurrentUser.path)')
[[ "$actual" = "$root" ]] || { echo 'Unsafe Foundation HOME; refusing to launch' >&2; exit 2; }
# Always compile the production source files with only the existing TESTING switch.
/usr/bin/swiftc -swift-version 5 -D TESTING candidate/src/*.swift -o "$T/MacOS/Desk"
# Watchdog uses a clean env, forbids inherited API keys and kills only the test process
# or fixture PIDs recorded by the deterministic executable (verified process command).
/usr/bin/python3 - "$work" "$root" "$T/MacOS/Desk" <<'PY'
import json, os, pathlib, signal, subprocess, sys, time
work,home,app=map(pathlib.Path,sys.argv[1:]); log=work/'native.log'; err=work/'error.log'; trace=home/'handoff-trace.jsonl'
env={'HOME':str(home),'CFFIXED_USER_HOME':str(home),'PATH':'/usr/bin:/bin','ZDOTDIR':str(home),'SHELL':'/bin/zsh','TMPDIR':str(work/'tmp')+'/','LANG':'en_US.UTF-8','FOCISIVE_QA_ROOT':str(work)}
with log.open('wb') as out, err.open('wb') as e:
    child=subprocess.Popen([str(app)],env=env,stdout=out,stderr=e,start_new_session=True)
    try: rc=child.wait(timeout=45)
    except subprocess.TimeoutExpired:
        os.killpg(child.pid,signal.SIGTERM)
        try: child.wait(timeout=3)
        except subprocess.TimeoutExpired: os.killpg(child.pid,signal.SIGKILL); child.wait()
        rc=124
rows=[json.loads(x) for x in trace.read_text().splitlines()] if trace.exists() else []
survivors=[]
for row in rows:
    if row.get('event')!='start': continue
    pid=row['pid']
    try: os.kill(pid,0)
    except ProcessLookupError: continue
    # Never signal a PID that might have been reused by an unrelated process.
    cmd=subprocess.run(['/bin/ps','-p',str(pid),'-o','command='],capture_output=True,text=True).stdout
    if str(home) in cmd or str(work/'fixture') in cmd:
        survivors.append(pid)
        try: os.kill(pid,signal.SIGKILL)
        except ProcessLookupError: pass
print(log.read_text())
if err.exists() and err.stat().st_size: print('Native stderr:',err.read_text()[-2000:])
if rc or survivors: raise SystemExit(f'native QA failed, exit={rc}, surviving test PIDs={survivors}')
if not trace.exists(): raise SystemExit('No fake native executable was called')
text=log.read_text(); assert 'FINISH HANDOFF NATIVE' in text and 'FAIL ' not in text, 'WKWebView assertions failed'
# Check actual OS process launches, not merely app-rendered messages.
from collections import Counter
starts=[x for x in rows if x['event']=='start']; ends=[x for x in rows if x['event']=='end']
assert len(starts)==len(ends) and Counter(x['call_id'] for x in starts)==Counter(x['call_id'] for x in ends)
assert all(x['cwd']==str(work/'project') and x['fake'] for x in starts), starts
assert len({x['call_id'] for x in starts})==len(starts)
chain=[x for x in starts if x['scenario']=='chain']
assert [x['agent'] for x in chain]==['codex','kimi','claude','kimi','codex'], chain
assert [x['step'] for x in chain]==['A0','B0','C0','B1','A1'],chain
for prior,nxt in zip(chain,chain[1:]):
    complete=next(x for x in ends if x['call_id']==prior['call_id'])
    assert nxt['time_ns']>=complete['time_ns'],(prior,nxt)
a=next(x for x in starts if x['scenario']=='parallel-A'); b=next(x for x in starts if x['scenario']=='parallel-B')
ae=next(x for x in ends if x['call_id']==a['call_id']); be=next(x for x in ends if x['call_id']==b['call_id'])
assert b['time_ns'] < ae['time_ns'] and be['time_ns'] < ae['time_ns'], 'Independent task did not overlap or return ahead'
assert a['agent']=='codex' and b['agent']=='codex'
assert {x['scenario'] for x in starts}=={'chain','parallel-A','parallel-B','ordinary','deny'}, starts
proof={'mode':'native Swift bridge with deterministic fake CLI only (no real account/model)','work':str(work),'sequence':[x['agent']+':'+x['step'] for x in chain], 'process_calls':len(starts),'overlap_ms':(min(ae['time_ns'],be['time_ns'])-max(a['time_ns'],b['time_ns']))/1e6,'assertions':text.splitlines(),'surviving_fixture_pids':survivors,'trace':rows}
(work/'handoff-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
print(json.dumps({k:proof[k] for k in ['mode','sequence','process_calls','overlap_ms','surviving_fixture_pids']},ensure_ascii=False))
PY
cp "$work/handoff-proof.json" evidence/direct/handoff-native.json
printf 'Native deterministic evidence: %s/evidence/direct/handoff-native.json\n' "$PWD"
