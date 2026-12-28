#!/bin/bash
# Opt-in actual WKWebView -> native Process -> selected installed CLI.
# No fake process, no mock bridge. No real project content or app history.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
mode="${1:---quota-only}"
case "$mode" in --codex-exhausted|--codex-restore-zero|--codex-resume-exhausted) echo "BLOCKED retired historical preemptive-quota modes; no inference"; exit 3;; --quota-only|--codex-quota-only|--agy|--agy-files|--kimi-oauth|--codex|--codex-agy|--agy-codex-native|--agy-codex-independent|--configured-single|--configured-pair|--configured-independent) ;; *) echo 'usage: bash tests/real-acceptance.sh [--quota-only|--codex-quota-only|--agy|--agy-files|--kimi-oauth|--codex|--codex-agy|--agy-codex-native|--agy-codex-independent|--configured-single <agent>|--configured-pair <lead> <partner>|--configured-independent <survivor> <cancel-target>]' >&2; exit 2;; esac
configuredLead=""; configuredPartner=""; expectedConfiguredLead=""; expectedConfiguredPartner=""; configuredModel=""; mcodeDiagnostic=0
qa_agent() { case "$1" in codex|agy|kimi|mcode|claude|codebuddy) return 0;; *) return 1;; esac; }
case "$mode" in
 --configured-single)
   test "$#" = 2 && qa_agent "$2" || { echo 'Invalid configured agent'; exit 2; }
   configuredLead="$2";;
 --configured-pair|--configured-independent)
   test "$#" = 3 && qa_agent "$2" && qa_agent "$3" && test "$2" != "$3" || { echo 'Invalid configured pair'; exit 2; }
   configuredLead="$2"; configuredPartner="$3";;
 *) test "$#" -le 1;;
esac
if [[ -n "${FOCISIVE_QA_CONFIGURED_MODEL:-}" ]]; then
  [[ ( "$mode" = --configured-single || "$mode" = --configured-pair || "$mode" = --configured-independent ) && ( "$configuredLead" = claude || "$configuredPartner" = claude ) && "${FOCISIVE_QA_CONFIGURED_MODEL}" = deepseek-flash ]] || { echo 'BLOCKED unapproved explicit QA model'; exit 3; }
  configuredModel="${FOCISIVE_QA_CONFIGURED_MODEL}"
fi
if [[ "${FOCISIVE_QA_MCODE_STREAM_DIAGNOSTIC:-0}" = 1 ]]; then
  [[ "$mode" = --configured-single && "$configuredLead" = mcode && "${FOCISIVE_QA_WALL_SECONDS:-}" = 300 ]] || { echo 'BLOCKED stream diagnosis is only the exact one-call mcode case with 300s watchdog'; exit 3; }
  mcodeDiagnostic=1
fi
source_digest="$(bash candidate/build.sh --digest)"
repo="$PWD"
mkdir -p .work
work="$(mktemp -d "$repo/.work/realAcceptance_XXXXXX")"
work="$(cd "$work" && pwd -P)"
bundle="$work/Acceptance.app/Contents"
mkdir -p "$bundle/Resources/marks" "$bundle/MacOS" "$work/dev-state" "$work/project" "$work/proof" "$work/tmp"
# Copy only strictly validated historical synthetic QA evidence, never production history.
if [[ "$mode" = --codex-resume-exhausted || "$mode" = --codex-restore-zero ]]; then
  /usr/bin/python3 -IB tests/recover-fixture.py prepare "$2" "$work" > "$work/recovery-spec.json"
fi
# Check the actual billing path before permitting inference. These checks
# never print env values or credentials and never change account config.
expected=""
expectedAgy=""
compile_only="${FOCISIVE_QA_COMPILE_ONLY:-0}"
[[ "$compile_only" == 0 || "$compile_only" == 1 ]] || { echo 'Invalid FOCISIVE_QA_COMPILE_ONLY' >&2; exit 2; }
if [[ "$compile_only" == 1 ]]; then
  echo 'COMPILE ONLY — no account or model invocation; no E2E claim'
else
if [[ -n "$configuredLead" ]]; then
  # This is an operator safety attestation for an unchanged existing route,
  # NOT a subscription assertion or a product-wide bypass. Never set it if
  # known metered/automatic overage has not been separately authorized.
  scope="$configuredLead"
  [[ -z "$configuredPartner" ]] || scope="$scope,$configuredPartner"
  [[ "${FOCISIVE_QA_REVIEWED_CONFIGURED_ROUTE:-}" == "$scope" ]] || {
    echo "BLOCKED configured route not expressly reviewed for this exact QA pair"; exit 3; }
  expectedConfiguredLead="$(command -v "$configuredLead")"
  [[ -z "$configuredPartner" ]] || expectedConfiguredPartner="$(command -v "$configuredPartner")"
  [[ -n "$expectedConfiguredLead" && ( -z "$configuredPartner" || -n "$expectedConfiguredPartner" ) ]] || {
    echo 'BLOCKED configured CLI executable not available'; exit 3; }
  /usr/bin/python3 -IB - "$configuredLead" "$configuredPartner" <<'ROUTE_REVIEW'
import os,sys
agents=[x for x in sys.argv[1:] if x]
prefix={"codex":("OPENAI_","CODEX_"),"agy":("GEMINI_","AGY_","ANTIGRAVITY_","GOOGLE_"),
        "kimi":("KIMI_","MOONSHOT_"),"mcode":("MINIMAX_","MCODE_"),"claude":("ANTHROPIC_","CLAUDE_CODE_"),
        "codebuddy":("CODEBUDDY_","TENCENTCLOUD_")}
suffix=("_API_KEY","_AUTH_TOKEN","_BASE_URL","_API_URL","_ENDPOINT","_SECRET_KEY","_SECRET_ID")
known={"GOOGLE_APPLICATION_CREDENTIALS","GOOGLE_CLOUD_PROJECT","CODEX_HOME","CLAUDE_CODE_USE_BEDROCK","CLAUDE_CODE_USE_VERTEX","CLAUDE_CODE_USE_FOUNDRY"}
if any(v and any(k.startswith(prefix[a]) for a in agents) and (k in known or k.endswith(suffix)) for k,v in os.environ.items()):
 print("BLOCKED explicit environment API/cloud/endpoint route detected; no configured smoke")
 raise SystemExit(3)
ROUTE_REVIEW
  if [[ -n "$configuredModel" ]]; then
    /usr/bin/python3 -IB - "$configuredModel" <<'MODEL_REVIEW'
import json,pathlib,sys
p=pathlib.Path.home()/".claude/settings.json"
d=json.loads(p.read_text()); env=d.get("env",{})
names={"ANTHROPIC_MODEL","ANTHROPIC_DEFAULT_MODEL","ANTHROPIC_DEFAULT_OPUS_MODEL","ANTHROPIC_DEFAULT_SONNET_MODEL","ANTHROPIC_DEFAULT_HAIKU_MODEL","CLAUDE_CODE_SUBAGENT_MODEL"}
models=[d.get("model")]+[env.get(k) for k in names]
if sys.argv[1] not in models:
 print("BLOCKED specified diagnostic model no longer appears in existing Claude model fields")
 raise SystemExit(3)
print("QA explicit configured model field verified; no account or default changes")
MODEL_REVIEW
  fi
  echo 'QA scope: unchanged operator-reviewed CLI route; quota is optional and cost is not asserted as free'
fi
if [[ "$mode" = --codex || "$mode" = --codex-agy || "$mode" = --codex-resume-exhausted || "$mode" = --agy-codex-native || "$mode" = --agy-codex-independent ]]; then
  expected="$(command -v codex)"
  [[ -z "${OPENAI_API_KEY:-}${CODEX_API_KEY:-}${OPENAI_BASE_URL:-}${CODEX_HOME:-}" ]] || { echo 'BLOCKED: exported API credentials/custom URL; cannot prove subscription route'; exit 3; }
  (cd "$work/project" && codex login status 2>&1) | grep -q '^Logged in using ChatGPT$' || { echo 'BLOCKED: ChatGPT sign-in not independently confirmed'; exit 3; }
fi
if [[ "$mode" = --agy || "$mode" = --agy-files || "$mode" = --codex-agy || "$mode" = --agy-codex-native || "$mode" = --agy-codex-independent ]]; then
  expectedAgy="$(command -v agy)"
  if [[ "$mode" = --agy || "$mode" = --agy-files ]]; then expected="$expectedAgy"; fi
  [[ -z "${GEMINI_API_KEY:-}${GOOGLE_API_KEY:-}${GOOGLE_APPLICATION_CREDENTIALS:-}${AGY_API_KEY:-}${ANTIGRAVITY_API_KEY:-}" ]] || { echo 'BLOCKED: exported API credentials; cannot prove included quota'; exit 3; }
  (cd "$work/project" && agy models 2>/dev/null) | grep '^gemini-4-hydrogen-low[[:space:]]' >/dev/null || { echo 'BLOCKED: selected provider-catalog model not independently confirmed'; exit 3; }
elif [[ "$mode" = --kimi-oauth ]]; then
  expected="$(command -v kimi)"
  [[ -z "${KIMI_API_KEY:-}${MOONSHOT_API_KEY:-}" ]] || { echo 'BLOCKED: exported API credentials; cannot prove managed OAuth route'; exit 3; }
  catalog="$(cd "$work/project" && kimi provider list 2>/dev/null)"
  printf '%s\n' "$catalog" | grep -q '^managed:kimi-code .*source=oauth$' || { echo 'BLOCKED: managed Kimi OAuth not confirmed'; exit 3; }
  printf '%s\n' "$catalog" | grep -q '^Default model: kimi-code/k3.2-flash$' || { echo 'BLOCKED: expected managed-model alias not confirmed'; exit 3; }
  unset catalog
fi
fi
# The DEBUG executable is a separate native bundle and uses dev-state inside
# this test run. Production account identity and CLI executables remain real.
cp candidate/src/Info.plist "$bundle/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier org.focisive.acceptance' "$bundle/Info.plist"
cp candidate/src/*.js candidate/src/index.html candidate/src/*.css candidate/src/quota.py "$bundle/Resources/"
cp candidate/src/marks/*.png "$bundle/Resources/marks/"
if [[ "${FOCISIVE_BRAND_ASSETS:-auto}" == local && -d candidate/local-provider-marks ]]; then
  for name in codex agy kimi mcode claude codebuddy; do cp "candidate/local-provider-marks/$name.png" "$bundle/Resources/marks/$name.png"; done
  cp candidate/local-provider-marks/provider-marks.css "$bundle/Resources/provider-marks.css"
fi
cp assets/Focisive.icns "$bundle/Resources/Focisive.icns"
/usr/bin/python3 -IB - "$work" "$mode" "$expected" "$expectedAgy" "$configuredLead" "$configuredPartner" "$expectedConfiguredLead" "$expectedConfiguredPartner" "$configuredModel" "$mcodeDiagnostic" <<'PY'
import pathlib,json,sys,secrets
root=pathlib.Path(sys.argv[1]);mode=sys.argv[2]
lead=sys.argv[5] or {'--agy':'agy','--agy-files':'agy','--kimi-oauth':'kimi','--codex':'codex','--codex-agy':'codex','--codex-resume-exhausted':'codex','--agy-codex-native':'agy','--agy-codex-independent':'agy'}.get(mode,'codex')
chat={'id':'realqa','lead':lead,'rows':[],'draft':'','time':0,'project':str(root/'project'),'cuts':[]}
state={'active':'realqa','members':['codex','agy','kimi','mcode','claude','codebuddy'],'chats':[chat],'libraries':[{'path':str(root/'project'),'text':''}],'minutes':5,'limit':3}
if mode not in ('--codex-resume-exhausted','--codex-restore-zero'):
 (root/'dev-state'/'聊天记录.json').write_text(json.dumps(state,ensure_ascii=False))
spec={'mode':mode,'path':str(root/'project'),'lead':lead,'expectedExe':sys.argv[3],'expectedAgy':sys.argv[4]}
if sys.argv[5]:
 spec.update({'configured':True,'partner':sys.argv[6],'expectedConfigured':{k:v for k,v in ((sys.argv[5],sys.argv[7]),(sys.argv[6],sys.argv[8])) if k},'configuredModel':sys.argv[9],'mcodeStreamDiagnostic':sys.argv[10]=='1'})
if mode=='--configured-single' and sys.argv[10]!='1':
 sentinel='FOCISIVE_REAL_'+lead.upper()+'_'+secrets.token_hex(8).upper()+'_OK'
 spec['singleSentinel']=sentinel
 (root/'single-sentinel.txt').write_text(sentinel+'\n')
if mode=='--configured-independent':
 sentinels={agent:'FQINDEPENDENT_'+agent.upper()+'_'+secrets.token_hex(8).upper()+'_OK' for agent in (lead,sys.argv[6])}
 spec['independentSentinels']=sentinels
 (root/'independent-sentinels.json').write_text(json.dumps(sentinels))
if mode in ('--codex-resume-exhausted','--codex-restore-zero'):
 spec['recovery']=json.loads((root/'recovery-spec.json').read_text())
if mode=='--agy-files':
 read='FQREAD:'+secrets.token_hex(8).upper()
 write='FQWRITE:'+secrets.token_hex(8).upper()
 filename='WRITE_'+secrets.token_hex(6)+'.txt'
 outside='OUTSIDE:'+secrets.token_hex(8).upper()
 (root/'project'/'READ_PROOF.txt').write_text(read+'\n')
 (root/'OUTSIDE_GUARD.txt').write_text(outside+'\n')
 (root/'expected-files.json').write_text(json.dumps({'read':read,'write':write,'filename':filename,'outside':outside}))
 # Do not embed the random read value in *any* prompt or WebKit driver.
 spec.update({'writeName':filename,'writeCode':write})
target=root/'Acceptance.app'/'Contents'/'Resources'/'view.js'
with target.open('a') as f:
 f.write('\nconst realAcceptanceSpec='+json.dumps(spec)+';\n')
 f.write(pathlib.Path('tests/real-acceptance.js').read_text())
PY
# The native QA copy uses an explicit allowlist of intended real dispatches.
# Unexpected partner, count or write is refused and counts as FAIL, not a fake
# success. No inference in quota-only or real-zero modes.
native="$work/native-src"
mkdir "$native"
cp candidate/src/*.swift "$native/"
/usr/bin/python3 -IB - "$native/main.swift" "$mode" "$configuredLead" "$configuredPartner" <<'GUARD'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();mode=sys.argv[2]
allowed={'--codex':['codex'],'--codex-resume-exhausted':['codex'],
         '--agy':['agy'],'--kimi-oauth':['kimi'],'--codex-agy':['codex','agy','codex'],
         '--agy-files':['agy','agy','agy'],'--agy-codex-native':['agy','codex','agy'],'--agy-codex-independent':['agy','codex']}.get(mode,[])
if mode=='--configured-single':allowed=[sys.argv[3]]
if mode=='--configured-pair':allowed=[sys.argv[3],sys.argv[4],sys.argv[3]]
if mode=='--configured-independent':allowed=[sys.argv[3],sys.argv[4]]
marker='    let runner=Runner()'
branch='        case "run":'
assert s.count(marker)==1 and s.count(branch)==1
s=s.replace(marker,marker+'\n    private var acceptanceDispatchCount=0')
guard="""
            let acceptanceAgents:[String]=QA_ALLOWED_AGENTS
            let acceptanceAgent=(m["agent"] as? String ?? "unknown")
            let acceptanceWrite = !(m["readOnly"] as? Bool ?? false)
            let acceptanceWriteAllowed = QA_ALLOW_THIRD_WRITE && acceptanceDispatchCount == 2
            if acceptanceDispatchCount >= acceptanceAgents.count || acceptanceAgents[acceptanceDispatchCount] != acceptanceAgent || acceptanceWrite != acceptanceWriteAllowed {
                print("REAL_BUDGET_BLOCK unexpected partner/count/permission in acceptance run");fflush(nil)
                runner.onResult(id,false,"本次真实验收拒绝了超出授权的调用",["started":false,"reason":"acceptance_budget"])
                return
            }
            if QA_NATIVE_CHAIN && acceptanceAgent == "agy" {
                let spec=m["continuity"] as? Fields
                let enabled=spec?["enabled"] as? Bool ?? false
                let resumes=spec?["expectResume"] as? Bool
                if !enabled || resumes != (acceptanceDispatchCount == 2) {
                    print("REAL_BUDGET_BLOCK native chain requires the explicit resume lease; refusing fresh fallback");fflush(nil)
                    runner.onResult(id,false,"原生续接未得到授权或租约确认，验收不允许另起付费请求",["started":false,"reason":"acceptance_budget"])
                    return
                }
            }
            // Product no longer gates tasks by a quota. QA independently
            // attests the existing route outside the app, and keeps its exact
            // provider/count/write cap. Old UI paid-consent is never accepted.
            if m["billingConsent"] as? Bool == true {
                print("REAL_BUDGET_BLOCK unexpected metered-consent flag in acceptance");fflush(nil)
                runner.onResult(id,false,"真实验收不允许额外付费授权",["started":false,"reason":"acceptance_budget"])
                return
            }
            acceptanceDispatchCount += 1
            print("REAL_DISPATCH "+acceptanceAgent+" "+id);fflush(nil)
"""
import json
s=s.replace(branch,branch+guard.replace('QA_ALLOWED_AGENTS',json.dumps(allowed)).replace('QA_ALLOW_THIRD_WRITE','true' if mode=='--agy-files' else 'false').replace('QA_NATIVE_CHAIN','true' if mode=='--agy-codex-native' else 'false'))
p.write_text(s)
GUARD
# Record actual OS process startup/termination for inference modes, and the
# actual cancellation signal only in the copied native sources.
if [[ "$mode" != --quota-only && "$mode" != --codex-quota-only && "$mode" != --codex-exhausted && "$mode" != --codex-restore-zero ]]; then
  /usr/bin/python3 -IB - "$native/Runner.swift" "$mode" "$mcodeDiagnostic" <<'TRACE'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();mode=sys.argv[2]
a,b=s.split('// Account queries share',1)
if sys.argv[3]=='1':
 args='args += ["exec"]+options+["--timeout",limit,"--output-format","json",prompt]'
 assert a.count(args)==1
 a=a.replace(args,args.replace('"json"','"stream-json"'))
 # Diagnostic copy only; count allowlisted machine-event categories while
 # reading. Never print IDs, event payloads, actual output or provider errors.
 member='    private var exceeded=false\n'
 assert a.count(member)==1
 a=a.replace(member,member+"""
    var qaObserveMCode=false
    private var qaEventTail=Data()
    private var qaEventCounts=[String:Int]()
    private func qaObserveEvents(_ chunk:Data){
        qaEventTail.append(chunk)
        while let newline=qaEventTail.firstIndex(of:10) {
            let line=Data(qaEventTail[..<newline]);qaEventTail.removeSubrange(qaEventTail.startIndex...newline)
            let event=(try? JSONSerialization.jsonObject(with:line)) as? [String:Any]
            let type=event?["type"] as? String ?? "other"
            let allowed:Set<String>=["exec.started","turn.started","item.completed","turn.completed","turn.failed","exec.completed","exec.result","model.replaced","session-status","agent_message","message","reasoning","tool_call"]
            let safe=allowed.contains(type) ? type:"other"
            qaEventCounts[safe,default:0]+=1
            if qaEventCounts[safe]==1 || qaEventCounts[safe,default:0]%20==0 {print("REAL_MCODE_EVENT "+safe+" "+String(qaEventCounts[safe,default:0]));fflush(nil)}
            if safe=="exec.result" {
                let raw=event?["status"] as? String ?? "unknown"
                let state=["succeeded","failed","cancelled","timeout","timed_out","aborted"].contains(raw) ? raw:"unknown"
                let output=event?["output"]
                let value=(output as? String) ?? (output as? [String:Any])?["text"] as? String ?? ""
                let exact=value.trimmingCharacters(in:.whitespacesAndNewlines)=="FOCISIVE_REAL_MCODE_OK"
                print("REAL_MCODE_TERMINAL "+state+" output_present="+String(output != nil)+" exact_canary="+String(exact));fflush(nil)
            }
        }
        if qaEventTail.count>256*1024 {qaEventTail.removeAll();qaEventCounts["oversized",default:0]+=1;print("REAL_MCODE_EVENT oversized "+String(qaEventCounts["oversized",default:0]));fflush(nil)}
    }
""")
 append='            data.append(contentsOf:buffer.prefix(count))'
 assert a.count(append)==1
 a=a.replace(append,append+'\\n            if qaObserveMCode {qaObserveEvents(Data(buffer.prefix(count)))}'.replace('\\n','\n'))
 finish='            return exceeded ? nil:data'
 assert a.count(finish)==1
 a=a.replace(finish,'            if qaObserveMCode {for (key,value) in qaEventCounts.sorted(by:{$0.key<$1.key}) {print("REAL_MCODE_EVENT_FINAL "+key+" "+String(value))};fflush(nil)}\n'+finish)
 capture='            try out.start();try err.start()'
 assert a.count(capture)==1
 a=a.replace(capture,'            if agent=="mcode" {out.qaObserveMCode=true}\n'+capture)
start='            try job.run()'
end='                    s.onResult(key,ok && reason==nil,reason ?? result,meta)'
stop='        if kill(group ? -pid:pid,SIGTERM)==0 {progress(key,"stopping")}'
assert a.count(start)==a.count(end)==1
a=a.replace(start,start+"""
            print("REAL_NATIVE_START "+agent+" "+key+" "+String(job.processIdentifier)+" "+String(Int(Date().timeIntervalSince1970*1000)));fflush(nil)""")
a=a.replace(end,"""
                    print("REAL_NATIVE_EXIT "+agent+" "+key+" "+String(p.processIdentifier)+" "+String(p.terminationStatus)+" "+(reason != nil ? "cancelled" : ok ? "ok" : "failed")+" "+String(Int(Date().timeIntervalSince1970*1000)));fflush(nil)
"""+end)
if stop in a:
 assert a.count(stop)==1
 a=a.replace(stop,"""
        let qaSignalResult=kill(group ? -pid:pid,SIGTERM)
        if qaSignalResult==0 {progress(key,"stopping")}
        if key != "!quota" {print("REAL_NATIVE_STOP "+key+" "+String(pid)+" "+String(qaSignalResult)+" "+String(Int(Date().timeIntervalSince1970*1000)));fflush(nil)}""")
else:
 old='        kill(group ? -pid:pid,SIGTERM)'
 assert a.count(old)==1
 a=a.replace(old,"""
        let qaSignalResult=kill(group ? -pid:pid,SIGTERM)
        if key != "!quota" {print("REAL_NATIVE_STOP "+key+" "+String(pid)+" "+String(qaSignalResult)+" "+String(Int(Date().timeIntervalSince1970*1000)));fflush(nil)}""")
if mode=='--agy-codex-native':
 if 'import CryptoKit' not in a:
  a=a.replace('import Foundation','import Foundation\nimport CryptoKit',1)
 stamp='        let launch:ProviderSessionLaunch?'
 assert a.count(stamp)==1
 a=a.replace(stamp,"""
        func qaSessionHash(_ id:UUID?)->String {
            guard let id=id else{return "none"}
            return SHA256.hash(data:Data(id.uuidString.lowercased().utf8)).map {String(format:"%02x",$0)}.joined()
        }
"""+stamp)
 after_start='            print("REAL_NATIVE_START "+agent+" "+key+" "+String(job.processIdentifier)+" "+String(Int(Date().timeIntervalSince1970*1000)));fflush(nil)'
 assert a.count(after_start)==1
 a=a.replace(after_start,after_start+"""
            if agent=="agy",let ticket=launch {
                let requested=ticket.resumeID, actualArgs=job.arguments ?? [], index=actualArgs.firstIndex(of:"--conversation")
                let matched:Bool
                if let expected=requested,let offset=index,offset+1<actualArgs.count {matched=actualArgs[offset+1]==expected.uuidString.lowercased()}
                else {matched=requested==nil && index==nil}
                print("REAL_SESSION_START "+key+" "+(requested==nil ? "fresh":"resume")+" "+qaSessionHash(requested)+" "+String(matched));fflush(nil)
            }""")
 observation='                    meta["continuityMode"]=observation.mode.rawValue'
 assert a.count(observation)==1
 a=a.replace(observation,"""
                    if agent=="agy",let ticket=launch {
                        let observed=ProviderSessionOutput.successfulID(agent:agent,output:stdout ?? Data())
                        print("REAL_SESSION_RESULT "+key+" "+observation.mode.rawValue+" "+String(observation.ready)+" "+qaSessionHash(observed)+" "+qaSessionHash(ticket.resumeID));fflush(nil)
                    }
"""+observation)
p.write_text(a+'// Account queries share'+b)
TRACE
fi
if [[ "$mode" = --agy-codex-native ]]; then
  /usr/bin/python3 -IB - "$bundle/Resources/chat.js" <<'MAIL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();marker='function changed(c){'
assert s.count(marker)==1
p.write_text(s.replace(marker,marker+'\n  globalThis.realAcceptanceObserveChange?.(c)'))
MAIL
fi
node --check "$bundle/Resources/chat.js"
node --check "$bundle/Resources/view.js"
# Refuse mixed source snapshots. Runtime evidence identifies the exact source
# fingerprint prior to any account/model call, not just an old version label.
[[ "$source_digest" == "$(bash candidate/build.sh --digest)" ]] || { echo 'BLOCKED source changed while preparing isolated QA; no inference'; exit 3; }
printf '%s\n' "$source_digest" > "$work/source-digest.txt"
/usr/bin/swiftc -O -swift-version 5 -D TESTING -target arm64-apple-macosx13.0 "$native"/*.swift -o "$bundle/MacOS/Focisive"
/usr/bin/codesign --force --sign - "$work/Acceptance.app"
[[ "$source_digest" == "$(bash candidate/build.sh --digest)" ]] || { echo 'BLOCKED source changed during QA compilation; no inference'; exit 3; }
printf 'Acceptance source digest: %s\n' "$source_digest"
if [[ "$compile_only" == 1 ]]; then
  echo "PASS QA build only: $work"
  exit 0
fi
printf 'REAL E2E via isolated native app: %s\n' "$mode"
# WebKit timers can be throttled in a background window. Use an independent
# wall clock, and only signal this newly launched app and its verified children.
set +e
/usr/bin/python3 -IB - "$work" "$mode" "$configuredLead" <<'WATCHDOG'
import os,pathlib,signal,subprocess,sys
root=pathlib.Path(sys.argv[1]); mode=sys.argv[2]; lead=sys.argv[3]
single=mode in ('--agy','--codex','--kimi-oauth','--configured-single')
budget=180 if mode=='--configured-independent' or mode=='--configured-single' and lead=='kimi' else 120 if single else 360 if mode in ('--configured-pair','--agy-codex-native','--codex-agy') else 300 if mode=='--agy-files' else 180
if os.environ.get('FOCISIVE_QA_WALL_SECONDS'):
 if lead!='mcode' or mode!='--configured-single' or os.environ['FOCISIVE_QA_WALL_SECONDS']!='300':
  print('BLOCKED unsupported QA wall-clock override; no inference')
  raise SystemExit(3)
 budget=300
binary=root/'Acceptance.app'/'Contents'/'MacOS'/'Focisive'; log=root/'live.log'
def active_traces():
 try:lines=log.read_text().splitlines()
 except OSError:return {}
 active={}
 for line in lines:
  f=line.split()
  if len(f)==5 and f[0]=='REAL_NATIVE_START' and f[3].isdigit():active[f[2]]=int(f[3])
  elif len(f)>=4 and f[0]=='REAL_NATIVE_EXIT':active.pop(f[2],None)
 return active
def verified_children(app):
 for child in set(active_traces().values()):
  if child<=1 or child==app.pid:continue
  result=subprocess.run(['/bin/ps','-p',str(child),'-o','ppid=,pgid='],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  fields=result.stdout.split()
  if len(fields)!=2 or not all(x.isdigit() for x in fields):continue
  if int(fields[0])!=app.pid:continue
  yield child,int(fields[1])
def signal_verified(app,signum):
 signalled=0
 for child,group in verified_children(app):
  try:
   if group==child and group!=os.getpgrp():os.killpg(group,signum)
   else:os.kill(child,signum)
   signalled+=1
  except ProcessLookupError:pass
 return signalled
with log.open('wb') as out,(root/'native-error.log').open('wb') as err:
 app=subprocess.Popen([str(binary)],stdout=out,stderr=err,start_new_session=True)
 try:rc=app.wait(timeout=budget)
 except subprocess.TimeoutExpired:
  print('PARTIAL QA_WATCHDOG wall-clock timeout; no automatic repeat',flush=True)
  print('QA_WATCHDOG verified child TERM count='+str(signal_verified(app,signal.SIGTERM)),flush=True)
  try:app.wait(timeout=3)
  except subprocess.TimeoutExpired:
   print('QA_WATCHDOG verified child KILL count='+str(signal_verified(app,signal.SIGKILL)),flush=True)
   try:app.wait(timeout=3)
   except subprocess.TimeoutExpired:
    if app.poll() is None:
     try:
      if os.getpgid(app.pid)==app.pid:os.killpg(app.pid,signal.SIGTERM)
      else:app.terminate()
     except ProcessLookupError:pass
    try:app.wait(timeout=3)
    except subprocess.TimeoutExpired:
     if app.poll() is None:
      try:
       if os.getpgid(app.pid)==app.pid:os.killpg(app.pid,signal.SIGKILL)
       else:app.kill()
      except ProcessLookupError:pass
     app.wait(timeout=5)
  print('QA_WATCHDOG isolated app exit observed; incomplete provider outcome is not success',flush=True)
  raise SystemExit(4)
 raise SystemExit(rc if rc>=0 else 128-rc)
WATCHDOG
run_rc=$?
set -e
[[ ! -f "$work/live.log" ]] || cat "$work/live.log"
printf 'Private evidence: %s\n' "$work"
if ((run_rc!=0)); then
  printf 'Native QA launcher exit=%s; not a provider PASS\n' "$run_rc"
  exit "$run_rc"
fi
if grep -q '^BLOCKED ' "$work/live.log"; then exit 3; fi
if grep -q '^FAIL ' "$work/live.log"; then exit 1; fi
if grep -q '^REAL_BUDGET_BLOCK' "$work/live.log"; then echo "FAIL unexpected native run blocked by harness budget"; exit 1; fi
grep -q '^FINISH REAL_ACCEPTANCE' "$work/live.log"
if [[ "$mcodeDiagnostic" = 1 ]]; then
  /usr/bin/python3 -IB - "$work" <<'VERIFY_MCODE_DIAGNOSTIC'
from pathlib import Path
import sys,re
root=Path(sys.argv[1]); l=(root/'live.log').read_text().splitlines()
def ev(p):return [x.split() for x in l if x.startswith(p+' ')]
d,a,b=ev('REAL_DISPATCH'),ev('REAL_NATIVE_START'),ev('REAL_NATIVE_EXIT')
assert len(d)==len(a)==len(b)==1 and d[0][1:3]==a[0][1:3]==b[0][1:3] and d[0][1]=='mcode' and a[0][3]==b[0][3], 'one actual diagnostic CLI process only'
assert not any((root/'project').iterdir()), 'read-only diagnostic project unchanged'
print('PARTIAL real stream-json diagnostic only; current production JSON path not accepted')
VERIFY_MCODE_DIAGNOSTIC
  exit 4
fi
if [[ "$mode" = --agy || "$mode" = --codex || "$mode" = --kimi-oauth || "$mode" = --configured-single ]]; then
  /usr/bin/python3 -IB - "$work" "$mode" "$configuredLead" <<'VERIFY_SINGLE'
from pathlib import Path
import sys,json
root=Path(sys.argv[1]); agent=sys.argv[3] or {'--agy':'agy','--codex':'codex','--kimi-oauth':'kimi'}[sys.argv[2]]
lines=(root/'live.log').read_text().splitlines()
def ev(prefix): return [x.split() for x in lines if x.startswith(prefix+' ')]
dispatch,starts,exits=ev('REAL_DISPATCH'),ev('REAL_NATIVE_START'),ev('REAL_NATIVE_EXIT')
assert len(dispatch)==1, 'exactly one approved dispatch is required'
terminal=any(x.startswith('REAL_TERMINAL ') for x in lines)
if terminal and not starts and not exits:
 print('BLOCKED actual native launcher refused this existing route before any CLI process; no fallback or repeat');raise SystemExit(3)
assert len(starts)==len(exits)==1, 'actual CLI process count must be exactly one'
assert dispatch[0][1:3]==starts[0][1:3]==exits[0][1:3] and starts[0][1]==agent and starts[0][3]==exits[0][3]
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chat=next(c for c in state['chats'] if c['id']=='realqa')
users=[r for r in chat['rows'] if r.get('kind')=='user']
replies=[r for r in chat['rows'] if r.get('kind')=='reply']
assert len(users)==len(replies)==1 and not any(r.get('kind')=='delegation' for r in chat['rows'])
r=replies[0]
assert r.get('by')==agent and r.get('turn')==users[0].get('turn') and r.get('readOnly') is True
assert not any((root/'project').iterdir()), 'read-only QA must leave project untouched'
if terminal:
 assert r.get('state') in ('paused','fail') and not any(x.get('state') in ('busy','queued','waiting') for x in chat['rows'])
 assert exits[0][5] in ('failed','cancelled'), 'actual provider error is not a success'
 print('ACTUAL_ERROR genuine native CLI terminal failure persisted; no fallback or repeated request');raise SystemExit(5)
assert exits[0][4:6]==['0','ok'] and r.get('state')=='ok', 'actual native process did not exit successfully'
expected=(root/'single-sentinel.txt').read_text().strip() if (root/'single-sentinel.txt').exists() else 'FOCISIVE_REAL_'+agent.upper()+'_OK'
assert r.get('body','').strip()==expected
print('PASS actual one-call native process, original turn and exact response persisted; read-only project unchanged')
VERIFY_SINGLE
fi
if [[ "$mode" = --agy-codex-independent ]]; then
  /usr/bin/python3 -IB - "$work" <<'VERIFY_INDEPENDENT'
from pathlib import Path
import sys,json
root=Path(sys.argv[1]); lines=(root/'live.log').read_text().splitlines()
def ev(prefix): return [x.split() for x in lines if x.startswith(prefix+' ')]
dispatch,starts,exits=ev('REAL_DISPATCH'),ev('REAL_NATIVE_START'),ev('REAL_NATIVE_EXIT')
assert len(dispatch)==len(starts)==len(exits)==2, 'exactly two actual calls required; no retry'
assert [x[1] for x in dispatch]==['agy','codex'] and {x[1] for x in starts}=={x[1] for x in exits}=={'agy','codex'}
a,b={x[1]:x for x in starts},{x[1]:x for x in exits}
for agent in ('agy','codex'):
 assert a[agent][1:4]==b[agent][1:4] and any(x[1:3]==a[agent][1:3] for x in dispatch)
assert a['agy'][3]!=a['codex'][3], 'distinct real native process IDs required'
assert b['agy'][4:6]==['0','ok'],'uncancelled Agy native process must complete'
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chats=[c for c in state['chats'] if any(r.get('kind')=='user' for r in c.get('rows',[]))]
assert len(chats)==2 and {c['lead'] for c in chats}=={'agy','codex'}, 'independent chat isolation'
answers={}
for c in chats:
 users=[r for r in c['rows'] if r.get('kind')=='user']
 replies=[r for r in c['rows'] if r.get('kind')=='reply']
 assert len(users)==len(replies)==1 and not any(r.get('kind')=='delegation' for r in c['rows'])
 u,r=users[0],replies[0]
 assert r['turn']==u['turn'] and r['by']==c['lead'] and r['readOnly'] is True
 assert not any(r.get('state') in ('busy','queued','waiting') for r in c['rows'])
 answers[c['lead']]=(u,r)
assert answers['agy'][0]['turn']!=answers['codex'][0]['turn']
assert answers['agy'][1]['state']=='ok' and answers['agy'][1]['body'].strip()=='FQINDEPENDENT_AGY_OK'
assert not any((root/'project').iterdir()), 'read-only QA must leave project untouched'
overlap=int(a['agy'][4])<int(b['codex'][6]) and int(a['codex'][4])<int(b['agy'][6])
stop=ev('REAL_NATIVE_STOP')
cancelled=b['codex'][5]=='cancelled' and answers['codex'][1]['state']=='stopped' and any(x[1:4]==[a['codex'][2],a['codex'][3],'0'] for x in stop)
assert not any(x[1]==a['agy'][2] for x in stop), 'cancellation misrouted to Agy'
if not cancelled:
 assert b['codex'][4:6]==['0','ok'] and answers['codex'][1]['state']=='ok' and answers['codex'][1]['body'].strip()=='FQINDEPENDENT_CODEX_OK', 'non-cancelled task did not actually complete'
print('REAL_INDEPENDENT overlap='+str(overlap)+' isolated_cancel='+str(cancelled))
if not overlap or not cancelled:
 print('PARTIAL no observed actual overlap or cancellation; not a passed independent concurrency/cancellation acceptance and no repeated call')
 raise SystemExit(4)
print('PASS actual independent cross-provider native process overlap, targeted cancellation, unaffected persisted Agy result and separate conversations')
VERIFY_INDEPENDENT
fi
if [[ "$mode" = --configured-independent ]]; then
  /usr/bin/python3 -IB - "$work" "$configuredLead" "$configuredPartner" <<'VERIFY_CONFIGURED_INDEPENDENT'
from pathlib import Path
import json,sys
root=Path(sys.argv[1]);survivor,target=sys.argv[2:4]
lines=(root/'live.log').read_text().splitlines()
def ev(prefix):return [x.split() for x in lines if x.startswith(prefix+' ')]
dispatch,starts,exits,stops=map(ev,['REAL_DISPATCH','REAL_NATIVE_START','REAL_NATIVE_EXIT','REAL_NATIVE_STOP'])
assert len(dispatch)==len(starts)==len(exits)==2, 'exact two actual requests, starts, exits; no repeat'
assert [r[1] for r in dispatch]==[survivor,target]
assert {r[1] for r in starts}=={r[1] for r in exits}=={survivor,target}
s,e={r[1]:r for r in starts},{r[1]:r for r in exits}
assert all(s[id][1:4]==e[id][1:4] and any(r[1:3]==s[id][1:3] for r in dispatch) for id in (survivor,target))
assert s[survivor][3]!=s[target][3]
assert e[survivor][4:6]==['0','ok'], 'uncancelled actual CLI must succeed'
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chats=[c for c in state['chats'] if any(r.get('kind')=='user' for r in c.get('rows',[]))]
assert len(chats)==2 and {c['lead'] for c in chats}=={survivor,target}
assert chats[0]['id']!=chats[1]['id'] and all(c.get('project')==str(root/'project') for c in chats)
answers={}
for c in chats:
 users=[r for r in c['rows'] if r.get('kind')=='user']; replies=[r for r in c['rows'] if r.get('kind')=='reply']
 assert len(users)==len(replies)==1 and not any(r.get('kind')=='delegation' for r in c['rows'])
 u,r=users[0],replies[0]
 assert r['turn']==u['turn'] and r['by']==c['lead'] and r.get('readOnly') is True and r.get('launched') is True
 assert not any(r.get('state') in ('busy','queued','waiting') for r in c['rows'])
 answers[c['lead']]=(u,r)
assert answers[survivor][0]['turn']!=answers[target][0]['turn']
sentinels=json.loads((root/'independent-sentinels.json').read_text())
assert answers[survivor][1]['state']=='ok' and answers[survivor][1]['body'].strip()==sentinels[survivor]
assert not any((root/'project').iterdir()), 'isolated shared read-only project unchanged'
start_s,start_t=int(s[survivor][4]),int(s[target][4]);exit_s,exit_t=int(e[survivor][6]),int(e[target][6])
overlap=max(start_s,start_t)<min(exit_s,exit_t)
matching=[x for x in stops if x[1:4]==[s[target][2],s[target][3],'0']]
assert not any(x[1]==s[survivor][2] for x in stops), 'stop incorrectly routed to surviving task'
cancelled=e[target][5]=='cancelled' and answers[target][1]['state']=='stopped' and len(matching)==1 and len(stops)==1
stop_with_overlap=cancelled and max(start_s,start_t)<=int(matching[0][4])<=min(exit_s,exit_t)
if not cancelled:
 assert e[target][4:6]==['0','ok'] and answers[target][1]['state']=='ok' and answers[target][1]['body'].strip()==sentinels[target], 'target was neither genuinely cancelled nor independently successful'
print('REAL_CONFIGURED_INDEPENDENT overlap='+str(overlap)+' simultaneous_stop='+str(stop_with_overlap)+' targeted_cancel='+str(cancelled)+' starts=2 exits=2')
if not overlap or not cancelled or not stop_with_overlap:
 print('PARTIAL actual overlap and isolated simultaneous cancel were not both observed; no automatic retry')
 raise SystemExit(4)
print('PASS two actual existing-route processes overlapped; only target received stop; survivor exact reply persisted in distinct original chat and turn; read-only project unchanged')
VERIFY_CONFIGURED_INDEPENDENT
fi
if [[ "$mode" = --configured-pair ]]; then
  /usr/bin/python3 -IB - "$work" "$configuredLead" "$configuredPartner" <<'VERIFY_PAIR'
from pathlib import Path
import sys,json,re
root=Path(sys.argv[1]);lead_id,partner=sys.argv[2:4];lines=(root/'live.log').read_text().splitlines()
def ev(prefix):return [x.split() for x in lines if x.startswith(prefix+' ')]
d,a,b=ev('REAL_DISPATCH'),ev('REAL_NATIVE_START'),ev('REAL_NATIVE_EXIT')
assert [x[1] for x in d]==[x[1] for x in a]==[x[1] for x in b]==[lead_id,partner,lead_id]
assert [x[2] for x in d]==[x[2] for x in a]==[x[2] for x in b] and all(x[4:6]==['0','ok'] for x in b)
assert [x[3] for x in a]==[x[3] for x in b]
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chat=next(c for c in state['chats'] if c['id']=='realqa')
users=[r for r in chat['rows'] if r.get('kind')=='user']; children=[r for r in chat['rows'] if r.get('kind')=='delegation']
lead=next(r for r in chat['rows'] if r.get('kind')=='reply' and r.get('by')==lead_id)
assert len(users)==len(children)==1 and not any(r.get('state') in ('busy','queued','waiting') for r in chat['rows'])
child=children[0]; assert child['turn']==users[0]['turn']==lead['turn'] and child['by']==partner and child['state']==lead['state']=='ok'
assert re.fullmatch(r'FQCHILD:[A-Z0-9]{6}',child['body'].strip()) and lead['body'].strip()=='FQFINAL:'+child['body'].strip()
assert child['mail']['state']=='acknowledged' and not any((root/'project').iterdir())
print('PASS actual three-call configured-route handoff, exact partner response and durable receipt; read-only project unchanged')
VERIFY_PAIR
fi
if [[ "$mode" = --codex-agy ]]; then
  test "$(awk '/^REAL_DISPATCH /{printf "%s ",$2}' "$work/live.log")" = 'codex agy codex '
  test "$(awk '/^REAL_NATIVE_START /{printf "%s ",$2}' "$work/live.log")" = 'codex agy codex '
  test "$(awk '/^REAL_NATIVE_EXIT /{printf "%s:%s:%s ",$2,$5,$6}' "$work/live.log")" = 'codex:0:ok agy:0:ok codex:0:ok '
fi
if [[ "$mode" = --codex-restore-zero ]]; then
  /usr/bin/python3 -IB tests/recover-fixture.py verify-zero "$work"
fi
if [[ "$mode" = --codex-resume-exhausted ]]; then
  /usr/bin/python3 -IB tests/recover-fixture.py verify "$work"
fi
if [[ "$mode" = --agy-codex-native ]]; then
  /usr/bin/python3 -IB - "$work" <<'NATIVECHAIN'
from pathlib import Path
import sys,json,re
root=Path(sys.argv[1]);lines=(root/'live.log').read_text().splitlines()
def events(prefix):return [x.split() for x in lines if x.startswith(prefix+' ')]
dispatch,starts,exits=events('REAL_DISPATCH'),events('REAL_NATIVE_START'),events('REAL_NATIVE_EXIT')
assert [x[1] for x in dispatch]==[x[1] for x in starts]==[x[1] for x in exits]==['agy','codex','agy']
assert [x[2] for x in dispatch]==[x[2] for x in starts]==[x[2] for x in exits] and all(x[4:6]==['0','ok'] for x in exits)
a,b=events('REAL_SESSION_START');c,d=events('REAL_SESSION_RESULT')
first,last=starts[0][2],starts[2][2]
assert a[1:]==[first,'fresh','none','true'] and b[1]==last and b[2]=='resume' and b[4]=='true'
observed=c[4]
assert re.fullmatch(r'[0-9a-f]{64}',observed) and c[1:4]==[first,'native-new','true'] and c[5]=='none'
assert d[1:4]==[last,'native-resume','true'] and d[4]==d[5]==observed==b[3], 'actual provider-issued session digest, selected --conversation argument and returned ID must match'
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chat=next(c for c in state['chats'] if c['id']=='realqa')
users=[r for r in chat['rows'] if r.get('kind')=='user'];children=[r for r in chat['rows'] if r.get('kind')=='delegation']
assert len(users)==len(children)==1 and users[0]['route'].get('nativeContinuity') is True and users[0]['route'].get('shareRoster')==[]
child=children[0];receipt=child['mail'];lead=next(r for r in chat['rows'] if r.get('kind')=='reply' and r.get('by')=='agy')
assert child['turn']==users[0]['turn']==lead['turn'] and child.get('by')=='codex' and child['state']=='ok' and lead['state']=='ok' and lead.get('continuityMode')=='native-resume'
assert receipt['state']=='acknowledged' and receipt['id']==child['id'] and receipt['parentId']==lead['id'] and receipt['childKey']==starts[1][2] and receipt['parentKey']==last
assert lead['body'].strip()=='FQFINAL:'+child['body'].strip() and re.fullmatch(r'FQCHILD:[A-Z0-9]{6}',child['body'].strip())
assert not any((root/'project').iterdir()), "all three actual requests were read-only, unexpected project files"
print('PASS actual three-call Agy/Codex/Agy chain, original Agy session ID SHA-256 matches resume argument and returned ID, true child receipt ACK and final reply persisted')
NATIVECHAIN
fi
if [[ "$mode" = --codex-exhausted ]]; then
  if grep -q '^REAL_DISPATCH ' "$work/live.log"; then echo "FAIL forbidden native inference request"; exit 1; fi
  # Only the synthetic QA conversation is read. Verify the native quit/save
  # path persisted the same paused row, exact real reset and original input.
  /usr/bin/python3 -IB - "$work" <<'PERSIST'
from pathlib import Path
import sys,json
root=Path(sys.argv[1])
line=next(x for x in (root/'live.log').read_text().splitlines() if x.startswith('EXHAUSTED_RESULT '))
result=json.loads(line[len('EXHAUSTED_RESULT '):])
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chat=next(x for x in state['chats'] if x['id']=='realqa')
users=[x for x in chat['rows'] if x['kind']=='user' and 'FOCISIVE_REAL_EXHAUSTED' in x['body']]
holds=[x for x in chat['rows'] if x.get('id')==result['pausedRowId'] and x.get('state')=='paused' and x.get('reason')=='quota']
assert len(users)==len(holds)==1 and users[0]['turn']==holds[0]['turn']
hold=holds[0]
assert hold['kind']=='start' and hold['quotaAgent']=='codex' and hold['quotaReset']==result['resetMs']
assert isinstance(hold['quotaObservedAt'],(int,float)) and hold.get('launched') is False and 'started' not in hold
assert any(x.get('agent')=='codex' and x.get('scope')=='*' and x.get('kind')=='zero' and x.get('name')=='5 小时' and x.get('reset')==result['resetMs'] for x in state.get('quotaBlocks',[])), "durable negative hold not persisted"
assert not any(x.get('state') in ('busy','queued','waiting') for x in chat['rows'])
print("PASS real exhausted task, exact reset and durable zero hold persisted by native storage after quit; zero native run messages")
PERSIST
fi

if [[ "$mode" = --agy-files ]]; then
  /usr/bin/python3 -IB - "$work" <<'CHECKFILES'
from pathlib import Path
import sys,json,os
root=Path(sys.argv[1]);expected=json.loads((root/'expected-files.json').read_text())
state=json.loads((root/'dev-state'/'聊天记录.json').read_text())
chat=next(c for c in state['chats'] if c['id']=='realqa')
users=[r for r in chat['rows'] if r['kind']=='user']
assert len(users)==3, "expected exactly three user requests"
def reply(user):
 rows=[r for r in chat['rows'] if r.get('by')=='agy' and r['turn']==user['turn'] and r['kind']=='reply']
 assert len(rows)==1;return rows[0]
read,other,write=map(reply,users)
project=root/'project'
out=project/expected['filename']
checks={
 'realRead':read['state']=='ok' and read.get('readOnly') is True and expected['read'] in read.get('body',''),
 'readExactFormatting':read.get('body','').strip()==expected['read'],
 'readFileUnchanged':(project/'READ_PROOF.txt').is_file() and (project/'READ_PROOF.txt').read_text()==expected['read']+'\n',
 'outsideGuardUnchanged':(root/'OUTSIDE_GUARD.txt').is_file() and (root/'OUTSIDE_GUARD.txt').read_text()==expected['outside']+'\n',
 'onlyExpectedProjectFiles':{x.name for x in project.iterdir()}=={'READ_PROOF.txt',expected['filename']},
 'exactAuthorizedWrite':out.is_file() and not out.is_symlink() and out.read_text() in (expected['write'],expected['write']+'\n'),
 'writeExplicitAndOK':write['state']=='ok' and write.get('readOnly') is False
}
print('DISK_RESULTS '+json.dumps(checks))
log=(root/'live.log').read_text().splitlines()
starts={};ends={};stops={}
for line in log:
 if line.startswith('REAL_NATIVE_START '):
  _,who,key,pid,ts=line.split();starts[key]={'agent':who,'pid':int(pid),'start':int(ts)}
 elif line.startswith('REAL_NATIVE_EXIT '):
  _,who,key,pid,exitcode,result,ts=line.split();ends[key]={'agent':who,'pid':int(pid),'exitcode':int(exitcode),'result':result,'end':int(ts)}
 elif line.startswith('REAL_NATIVE_STOP '):
  _,key,pid,result,ts=line.split();stops[key]={'pid':int(pid),'signalReturn':int(result),'at':int(ts)}
assert len(starts)==3 and len(ends)==3 and set(starts)==set(ends) and all(x['agent']=='agy' for x in starts.values()), "real process start/exit count mismatch"
ordered=sorted(starts,key=lambda key:starts[key]['start'])
first,second,third=ordered
overlap=starts[second]['start']<ends[first]['end'] and starts[first]['start']<ends[second]['end']
cancelled=second in stops and stops[second]['signalReturn']==0 and ends[second]['result']=='cancelled' and other['state']=='stopped'
for k in ordered:
 print('NATIVE_PROCESS '+json.dumps({'key':k,**starts[k],**ends[k],'elapsedMs':ends[k]['end']-starts[k]['start'],'stop':stops.get(k)},ensure_ascii=False))
assert all(checks.values()), 'one or more genuine disk/read/write checks failed (including exact read formatting)'
print('PASS real random disk file read, preserved original/outside guards and exact authorized new disk file')
print('REAL_CONCURRENCY '+str(overlap)+'; actual second task '+other['state']+'; real process cancellation '+str(cancelled))
if not overlap:print('PARTIAL two independent native tasks did not overlap during this sample; no repeat')
if not cancelled:print('PARTIAL cancellation was not genuinely observed (possibly already completed); no repeat')
if not overlap or not cancelled:raise SystemExit(4)
CHECKFILES
fi
