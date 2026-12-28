#!/bin/bash
# Real WKWebView + production Swift source. Real CLI path discovery only. Synthetic display history explicitly seeded; no model or quota requests.
set -euo pipefail
cd "$(dirname "$0")/.."; umask 077
[[ "$(basename "$PWD")" = Focisive ]] || { echo 'Run from Focisive only' >&2; exit 2; }
mkdir -p .work evidence/direct
work="$(mktemp -d "$PWD/.work/focusNative_XXXXXX")"
work="$(cd "$work" && pwd -P)"
T="$work/FocusQA.app/Contents"
mkdir -p "$T/Resources" "$T/MacOS" "$work/dev-state" "$work/project" "$work/proof" "$work/home" "$work/tmp"
cp candidate/src/Info.plist "$T/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier org.focisive.qa.focus-ui-qa' "$T/Info.plist"
cp candidate/src/*.js candidate/src/*.html candidate/src/*.css candidate/src/*.py "$T/Resources/"
cp -R candidate/src/marks "$T/Resources/"
if [[ -d candidate/local-provider-marks && "${FOCISIVE_BRAND_ASSETS:-auto}" != neutral ]]; then
  for id in codex agy kimi mcode claude codebuddy; do
    test -f "candidate/local-provider-marks/$id.png" && test ! -L "candidate/local-provider-marks/$id.png"
    cp "candidate/local-provider-marks/$id.png" "$T/Resources/marks/$id.png"
  done
  test -f candidate/local-provider-marks/provider-marks.css && test ! -L candidate/local-provider-marks/provider-marks.css
  cp candidate/local-provider-marks/provider-marks.css "$T/Resources/provider-marks.css"
fi
# All state and HOME isolated. Discover only preexisting real executables: do not fabricate a shell wrapper or invoke one.
known='/usr/bin:/bin:/usr/sbin:/sbin'
for id in codex agy kimi mcode claude codebuddy; do
  one="$(command -v "$id" || true)"
  if [[ "$one" = /* && -x "$one" ]]; then known="$(dirname "$one"):$known"; fi
done
printf '%s\n' 'SYNTHETIC QA: no personal files or remote model calls.' > "$work/project/TASK.md"
/usr/bin/python3 - "$work" "$T/Resources/view.js" <<'PY'
import json,pathlib,sys
w=pathlib.Path(sys.argv[1]); p=pathlib.Path(sys.argv[2]);
with p.open('a') as f:f.write('\nconst focusQAProject='+json.dumps(str(w/'project'))+';\n')
PY
cat tests/focus-ui-native-check.js >> "$T/Resources/view.js"
node --check "$T/Resources/chat.js"
node --check "$T/Resources/view.js"
actual=$(env -i HOME="$work/home" CFFIXED_USER_HOME="$work/home" PATH="/usr/bin:/bin" /usr/bin/swift -e 'import Foundation;print(FileManager.default.homeDirectoryForCurrentUser.path)')
[[ "$actual" = "$work/home" ]] || { echo 'Unsafe HOME; refused' >&2; exit 2; }
# Real app source in a test-only snapshot. Any attempted model or quota launch
# is counted as a failure and refused at the native ingress, never fabricated.
mkdir "$work/swift"
cp candidate/src/*.swift "$work/swift/"
/usr/bin/python3 - "$work/swift/main.swift" <<'PATCH'
import pathlib,sys
p=pathlib.Path(sys.argv[1]);s=p.read_text()
needle='        switch op {'
assert s.count(needle)==1
s=s.replace(needle,'        if ["run","quota"].contains(op) {print("FAIL ZERO_BUDGET_MODEL_OR_QUOTA "+op);fflush(stdout);app.terminate(nil);return}\n'+needle)
p.write_text(s)
PATCH
/usr/bin/swiftc -swift-version 5 -D TESTING "$work/swift/"*.swift -o "$T/MacOS/Focisive"
/usr/bin/python3 - "$work" "$known" "$T/MacOS/Focisive" <<'PY'
import os,json,pathlib,signal,subprocess,sys
w=pathlib.Path(sys.argv[1]); known=sys.argv[2]; exe=sys.argv[3]
home=w/'home';env={'HOME':str(home),'CFFIXED_USER_HOME':str(home),'ZDOTDIR':str(home),'SHELL':'/bin/zsh','PATH':known,'TMPDIR':str(w/'tmp')+'/','LANG':'en_US.UTF-8'}
with (w/'native.log').open('wb') as out,(w/'error.log').open('wb') as err:
    p=subprocess.Popen([exe],env=env,stdout=out,stderr=err,start_new_session=True)
    try: rc=p.wait(timeout=45)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid,signal.SIGTERM)
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait()
        rc=124
s=(w/'native.log').read_text();print(s)
if rc or 'PASS FINISH REAL NATIVE FOCUS UI' not in s or 'FAIL ' in s or 'BROWSER ERROR' in s or 'BROWSER RECEIVE ERROR' in s:
    print((w/'error.log').read_text()[-1200:]);raise SystemExit(f'Native Focus UI QA failed (exit={rc}); evidence: {w}')
steps=[]
for line in s.splitlines():
    if line.startswith('PASS '):steps.append(line[5:])
assert 'no model or quota execution requested' in steps,steps
result={'mode':'real production WKWebView and Swift bridge; actual real executable discovery; isolated HOME/records/project; synthetic task history for layout only; no model or quota provider requests','passed':len(steps)-1,'steps':steps[:-1],'work':str(w),'screenshots':sorted(str(x) for x in (w/'proof').glob('*.png'))}
(w/'report.json').write_text(json.dumps(result,indent=2,ensure_ascii=False));print(json.dumps(result,ensure_ascii=False,indent=2))
PY
cp "$work/report.json" evidence/direct/focus-ui-native.json
