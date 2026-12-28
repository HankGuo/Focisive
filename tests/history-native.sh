#!/bin/bash
# Real isolated AppKit/WKWebView with deterministic synthetic local history.
# No provider runs, fake CLIs, user histories, installed bundle edits or network calls.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[[ "$(basename "$PWD")" = Focisive ]] || { echo 'Refusing outside Focisive project' >&2;exit 2; }
mkdir -p .work evidence/direct
work=$(mktemp -d "$PWD/.work/history-native_XXXXXX")
echo "$work" > .work/history-native-last
mkdir -p "$work/home" "$work/tmp"
actual=$(env -i HOME="$work/home" CFFIXED_USER_HOME="$work/home" PATH="/usr/bin:/bin" ZDOTDIR="$work/home" SHELL=/bin/zsh TMPDIR="$work/tmp/" /usr/bin/swift -e 'import Foundation;print(FileManager.default.homeDirectoryForCurrentUser.path)')
[[ "$actual" = "$work/home" ]] || { echo 'Unsafe Foundation HOME; refusing launch' >&2; exit 2; }
# Test only the current source. Historical baseline evidence remains external
# to this execution; do not launch retired binaries or require old tags.
mkdir -p "$work/current/candidate";cp -R candidate/src "$work/current/candidate/src"
for name in current;do
  dest="$work/$name"; src="$dest/candidate/src"; T="$dest/HistoryQA.app/Contents"
  mkdir -p "$T/Resources" "$T/MacOS" "$dest/dev-state"
  cp "$src/Info.plist" "$T/Info.plist"
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier org.focisive.history-qa-$name" "$T/Info.plist"
  /usr/libexec/PlistBuddy -c 'Set :CFBundleExecutable HistoryQA' "$T/Info.plist"
  /usr/libexec/PlistBuddy -c 'Add :LSUIElement bool true' "$T/Info.plist"
  cp "$src"/*.js "$src"/*.html "$src"/*.css "$src"/*.py assets/Focisive.icns "$T/Resources/"
  cp -R "$src/marks" "$T/Resources/"
  cat tests/history-native-check.js >> "$T/Resources/view.js"
  /usr/bin/swiftc -O -swift-version 5 -D TESTING "$src"/*.swift -o "$T/MacOS/HistoryQA"
done
/usr/bin/python3 - "$work" <<'PY'
import json,os,pathlib,subprocess,sys,time
work=pathlib.Path(sys.argv[1]); home=work/'home'
assert work.parent.name=='.work' and work.name.startswith('history-native_')
env={'HOME':str(home),'CFFIXED_USER_HOME':str(home),'PATH':'/usr/bin:/bin','ZDOTDIR':str(home),'SHELL':'/bin/zsh','TMPDIR':str(work/'tmp')+'/','LANG':'en_US.UTF-8'}
def snapshot(pid):
 data=subprocess.check_output(['/bin/ps','-p',str(pid),'-o','rss=,pcpu='],text=True).strip().split()
 return (int(data[0]),float(data[1])) if len(data)==2 else (0,0.)
reports=[]
for name in ('current',):
 for history in (0,1000):
  d=work/name; stateFile=d/'dev-state'/'聊天记录.json'; rows=[]
  for i in range(history):
   t=f'hist{i}'; rows.extend([{'id':t+'u','by':'me','body':'SYNTHETIC_QUESTION_'+str(i)+' u'*120,'turn':t,'state':'ok','kind':'user','source':'me','ts':100+i*2},{'id':t+'r','by':'codex','body':'SYNTHETIC_RESPONSE_'+str(i)+' r'*500,'turn':t,'state':'ok','kind':'reply','source':'me','ts':101+i*2}])
  state={'active':'histqa','members':['codex'],'chats':[{'id':'histqa','lead':'codex','rows':rows,'draft':'','time':1,'unread':False}]}
  stateFile.write_text(json.dumps(state)); samples=[]; log=d/(f'history-{history}.log'); err=d/(f'history-{history}.err')
  with log.open('wb') as out,err.open('wb') as e:
   proc=subprocess.Popen([str(d/'HistoryQA.app/Contents/MacOS/HistoryQA')],env=env,stdout=out,stderr=e,start_new_session=True)
   start=time.monotonic()
   while proc.poll() is None:
    try: samples.append(snapshot(proc.pid))
    except subprocess.CalledProcessError: pass
    if time.monotonic()-start>60:
     proc.terminate();proc.wait(timeout=3);raise RuntimeError(f'{name} fixture timed out')
    time.sleep(.1)
   rc=proc.wait();elapsed=time.monotonic()-start
  if rc!=0:raise RuntimeError(f'{name} fixture failed {rc}')
  report=[json.loads(s) for s in log.read_text().splitlines() if s.startswith('{')][-1];assert report['success'],report
  final=json.loads(stateFile.read_text())['chats'][0]
  assert len(final['rows'])==history*2+24 and final['rows'][-1]['body'].startswith('SYNTHETIC_RESULT_11') and final['rows'][-2]['notes'][0]['text']=='SYNTHETIC_NOTE_8'
  if name=='current': assert final['draft']=='SYNTHETIC_QUIT_FLUSH_PROBE',final['draft']
  report.update({'source':name,'process_wall_ms':round(elapsed*1000),'samples':len(samples),'peak_main_rss_kib':max(v[0] for v in samples),'peak_main_ps_cpu_pct':max(v[1] for v in samples),'disk_bytes_after_quit':stateFile.stat().st_size,'persisted_all_fields':True,'quit_snapshot_probe':name=='current'})
  reports.append(report); print(json.dumps(report),flush=True)
(work/'report.json').write_text(json.dumps({'runs':reports,'scope':'Actual isolated AppKit/WKWebView/main Swift process, real local bridge and filesystem, synthetic data mutation only; no real/fake providers. Main RSS excludes detached WebKit XPC processes, ps CPU is sampled moving average, synchronous JavaScript durations include UI rendering and posting save.'},indent=2))
PY
cp "$work/report.json" evidence/direct/history-native-performance.json
