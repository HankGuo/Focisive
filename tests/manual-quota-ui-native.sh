#!/bin/bash
# Real native UI, no new inference/quota. Reuses previously observed zero hold;
# CodeBuddy's synthetic paused history is ONLY a fixture to exercise the UI.
set -euo pipefail
cd "$(dirname "$0")/.."; umask 077
[[ "$(basename "$PWD")" = Focisive ]] || exit 2
[[ $# = 1 ]] || { echo 'usage: bash tests/manual-quota-ui-native.sh .work/realAcceptance_<real exhausted proof>' >&2; exit 2; }
proof="$(cd "$1" && pwd -P)"
[[ "$proof" = "$PWD"/.work/realAcceptance_* ]] || { echo 'Not an isolated genuine exhausted-test directory' >&2; exit 2; }
mkdir -p .work evidence/direct
work="$(mktemp -d "$PWD/.work/manualQuotaNative_XXXXXX")"; work="$(cd "$work" && pwd -P)"
T="$work/ManualQuotaQA.app/Contents"
mkdir -p "$T/Resources" "$T/MacOS" "$work/dev-state" "$work/project" "$work/proof" "$work/home" "$work/tmp" "$work/native-src"
cp candidate/src/Info.plist "$T/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier org.focisive.qa.manual-quota-ui-qa' "$T/Info.plist"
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
cp candidate/src/*.swift "$work/native-src/"
known='/usr/bin:/bin:/usr/sbin:/sbin'
for id in codex codebuddy kimi agy mcode; do
  one="$(command -v "$id" || true)"
  [[ "$one" = /* && -x "$one" ]] || { echo "Real executable not found: $id" >&2; exit 2; }
  known="$(dirname "$one"):$known"
done
printf 'Synthetic UI fixture. No personal data.\n' > "$work/project/TASK.md"
/usr/bin/python3 -IB - "$work" "$proof" "$T/Resources/view.js" <<'PY'
import json,pathlib,sys,time
w,proof,view=map(pathlib.Path,sys.argv[1:]); now=int(time.time()*1000)
logs=(proof/'live.log').read_text().splitlines()
assert any(x.startswith('FINISH REAL_ACCEPTANCE real exhausted') for x in logs) and not any(x.startswith(('REAL_DISPATCH ','REAL_BUDGET_BLOCK','FAIL '))for x in logs),'not genuine zero-dispatch evidence'
er=next(json.loads(x[len('EXHAUSTED_RESULT '):])for x in logs if x.startswith('EXHAUSTED_RESULT '))
assert er['left']==0 and er['account']=='actual ChatGPT subscription'
old=json.loads((proof/'dev-state/聊天记录.json').read_text())
blocks=[x for x in old.get('quotaBlocks',[]) if x.get('agent')=='codex' and x.get('kind')=='zero' and x.get('reset')==er['resetMs']]
assert blocks,'missing previously genuine durable zero hold'
codex=next(c for c in old['chats'] if c['lead']=='codex' and any(r.get('id')==er['pausedRowId'] and r.get('state')=='paused' for r in c['rows']))
assert all(r.get('kind')!='user' or 'FOCISIVE_REAL_EXHAUSTED'in r.get('body','')for r in codex['rows']),'refuse non-QA history'
project=str(w/'project');codex['project']=project
cfg={'model':'','effort':'','role':'','label':'','level':''}
route={'authVersion':2,'privacyIsolated':False,'shareRound':False,'writable':False,'allowed':[],'targets':[],'profiles':{'codebuddy':cfg},'start':0,'historyIds':[],'passes':1,'plan':False,'serial':False,'policy':'wait','minutes':5,'brief':''}
def user(i,turn,body):return {'id':i,'turn':turn,'by':'me','body':body,'state':'ok','kind':'user','ts':now,'pass':1,'passes':1,'route':route}
def reply(i,turn,body,state):return {'id':i,'turn':turn,'by':'codebuddy','body':body,'state':state,'kind':'reply','ts':now,'pass':1,'passes':1,'config':cfg,'readOnly':True,'launched':True}
paused=reply('manual-paused','manual-turn','【合成UI夹具】仅用于测试真实窗口的恢复确认，不代表真实模型已失败。','paused')
paused.update(reason='quota',quotaAgent='codebuddy',quotaObservedAt=now-2000,quotaReset=None)
former=reply('badge-fixture','badge-turn','【合成UI夹具】人工恢复标记样式，不是模型回复。','ok');former['manualQuotaAttempt']=True
chat={'id':'manualqa','lead':'codebuddy','project':project,'draft':'','time':now,'unread':False,'rows':[user('badge-user','badge-turn','【合成UI夹具】'),former,user('manual-user','manual-turn','【合成UI夹具】测试人工确认入口'),paused]}
# Synthetic last-confirmed API state strictly for no-charge dialog UI; not a real account finding.
api_records=[{'agent':'kimi','epoch':'qa-kimi-api-epoch','observedAt':now-1000},{'agent':'agy','epoch':'qa-agy-api-epoch','observedAt':now-1000}]
api_route={**route,'profiles':{'kimi':cfg},'apiConsent':[]}
api_user={**user('api-user','api-turn','【合成计费UI夹具】非真实账号计费发现'),'route':api_route}
api_row={**reply('api-paused','api-turn','【合成计费UI夹具】等待费用确认，不代表真实调用。','fail'),'by':'kimi','reason':'billing','billingAgent':'kimi','launched':False}
api_badge={**reply('api-badge','api-badge-turn','【合成计费UI夹具】授权标记，不是模型回复。','ok'),'by':'kimi','apiFeeAuthorized':True}
api_badge_user={**user('api-badge-user','api-badge-turn','【合成计费UI夹具】'),'route':api_route}
api_chat={'id':'apiqa','lead':'kimi','project':project,'draft':'','time':now+1,'unread':False,'rows':[api_badge_user,api_badge,api_user,api_row]}
state={'active':'manualqa','members':['codebuddy','codex','kimi','agy','mcode'],'chats':[chat,codex,api_chat],'libraries':[{'path':project,'text':''}],'minutes':5,'limit':3,'quotaBlocks':blocks+[{'agent':'codebuddy','scope':'*','name':'CLI 限额','kind':'provider','observedAt':now-2000,'reset':None}],'apiBilling':api_records}
(w/'dev-state/聊天记录.json').write_text(json.dumps(state,ensure_ascii=False))
with view.open('a') as f:f.write('\nconst manualQASpec='+json.dumps({'zeroId':er['pausedRowId'],'zeroReset':er['resetMs'],'codexChat':codex['id']})+';\n')
# Refuse any unexpected real native query or run, rather than mocking a successful result.
p=w/'native-src/main.swift';s=p.read_text()
branch='        switch op {'
assert s.count(branch)==1
s=s.replace(branch,'        if op == "run" || op == "quota" { print("FORBIDDEN_PROVIDER_REQUEST");fflush(stdout);app.terminate(nil);return }\n'+branch,1)
p.write_text(s)
PY
cat tests/manual-quota-ui-native-check.js >> "$T/Resources/view.js"
node --check "$T/Resources/chat.js"; node --check "$T/Resources/view.js"
actual=$(env -i HOME="$work/home" CFFIXED_USER_HOME="$work/home" PATH=/usr/bin:/bin /usr/bin/swift -e 'import Foundation;print(FileManager.default.homeDirectoryForCurrentUser.path)')
[[ "$actual" = "$work/home" ]] || exit 2
/usr/bin/swiftc -swift-version 5 -D TESTING "$work/native-src/"*.swift -o "$T/MacOS/Focisive"
/usr/bin/python3 -IB - "$work" "$known" "$T/MacOS/Focisive" "$proof" <<'PY'
import os,json,pathlib,signal,subprocess,sys
w=pathlib.Path(sys.argv[1]); known=sys.argv[2]; exe=sys.argv[3]; proof=sys.argv[4]; home=w/'home'
env={'HOME':str(home),'CFFIXED_USER_HOME':str(home),'ZDOTDIR':str(home),'SHELL':'/bin/zsh','PATH':known,'TMPDIR':str(w/'tmp')+'/','LANG':'en_US.UTF-8'}
with (w/'native.log').open('wb') as out,(w/'error.log').open('wb') as err:
    p=subprocess.Popen([exe],env=env,stdout=out,stderr=err,start_new_session=True)
    try: rc=p.wait(timeout=45)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid,signal.SIGTERM)
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait()
        rc=124
s=(w/'native.log').read_text();print(s)
if rc or 'FINISH MANUAL NATIVE UI' not in s or any(x in s for x in ['FAIL ','FORBIDDEN_PROVIDER_REQUEST','BROWSER ERROR','BROWSER RECEIVE ERROR']):
    print((w/'error.log').read_text()[-1500:]);raise SystemExit(f'Manual quota UI QA failed exit={rc}; evidence {w}')
steps=[line[5:] for line in s.splitlines() if line.startswith('PASS ')]
result={'mode':'real native WKWebView + Swift, no real inference/queries; prior genuine Codex zero-hold restored; explicitly synthetic CodeBuddy paused and API billing/authorization fixture records, not live account billing; no final approval submitted','passed':len(steps),'steps':steps,'priorRealExhaustedProof':proof,'work':str(w),'screenshots':sorted(str(x)for x in (w/'proof').glob('*.png'))}
(w/'report.json').write_text(json.dumps(result,indent=2,ensure_ascii=False));print(json.dumps(result,ensure_ascii=False,indent=2))
PY
cp "$work/report.json" evidence/direct/manual-quota-native.json
