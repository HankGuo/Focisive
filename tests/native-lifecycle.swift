import Foundation
import Darwin
let fixture=URL(fileURLWithPath:CommandLine.arguments[1])
var lifecyclePass=0,lifecycleFail=0,classifierPass=0,classifierFail=0
func check(_ label:String,_ yes:Bool,_ pure:Bool=false){
    if yes {if pure {classifierPass+=1}else{lifecyclePass+=1};print("PASS",label)}
    else {if pure {classifierFail+=1}else{lifecycleFail+=1};print("FAIL",label)}
}
func waitUntil(_ predicate:()->Bool)->Bool{
    let deadline=Date().addingTimeInterval(4)
    while !predicate() && Date()<deadline {
        _=RunLoop.current.run(mode:.default,before:Date().addingTimeInterval(0.025))
    }
    return predicate()
}
func local(_ executable:String,_ args:[String])->Process{
    let p=Process();p.executableURL=URL(fileURLWithPath:executable);p.arguments=args
    p.standardInput=FileHandle.nullDevice;p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
    p.currentDirectoryURL=fixture
    return p
}
let runner=Runner(),history=HistoryStore()
let chat:[String:Any]=["id":"c","lead":"codex","rows":[["id":"old","body":"legacy"]]]
let validData=try JSONSerialization.data(withJSONObject:["chats":[chat],"future":"retained"])
check("older history retains unknown fields",(try? HistoryStore.decode(validData)["future"] as? String)=="retained")
let broken:[String:Any]=["id":"c","lead":"codex","rows":[["route":["targets":"kimi"]]]]
let malformed:[[String:Any]]=[
    ["chats":NSNull()],["chats":"x"],["chats":[chat,chat]],["chats":[["rows":9]]],
    ["chats":[broken]],["members":[1]],["libraries":[true]],["profiles":"invalid"]
]
for (index,value) in malformed.enumerated(){
    let data=try JSONSerialization.data(withJSONObject:value)
    check("refuse malformed history container \(index)",(try? HistoryStore.decode(data))==nil)
}
check("truncated JSON never loads",(try? HistoryStore.decode(Data("{".utf8)))==nil)
var firstReport="",drained=false
let sleeper=local("/bin/sleep",["10"])
try runner.trackLocalQuotaLifecycle(sleeper){report in firstReport=report["error"] as? String ?? "missing"}
check("real local subprocess started",sleeper.isRunning && runner.jobs.count==1)
runner.shutdown{drained=true}
check("quit closes admissions immediately",runner.closing)
var rejectedWhileClosing=false
do {try runner.trackLocalQuotaLifecycle(local("/usr/bin/true",[])){_ in}}
catch {rejectedWhileClosing=true}
check("no process launches while quitting",rejectedWhileClosing)
check("real child terminated and drain acknowledged",waitUntil{drained && runner.jobs.isEmpty && !sleeper.isRunning})
check("quota cancellation receipt not suppressed during shutdown",firstReport=="cancel")
let badHistory=fixture.appendingPathComponent("history-is-a-directory")
try directory(badHistory)
history.enqueue(["draft":"synthetic"],to:badHistory)
check("real atomic history write failure detected",!history.flush())
check("runner remains closed pending quit decision",runner.closing)
runner.resumeAfterCancelledShutdown()
check("failed-quit cancellation restores native admission",!runner.closing && runner.jobs.isEmpty)
let goodHistory=fixture.appendingPathComponent("history.json")
history.enqueue(["draft":"recovered"],to:goodHistory)
check("storage retry writes genuine local history",history.flush() && (try? Data(contentsOf:goodHistory)) != nil)
var secondReport=""
let trueProcess=local("/usr/bin/true",[])
try runner.trackLocalQuotaLifecycle(trueProcess){report in secondReport=report["error"] as? String ?? "missing"}
check("real new process accepted after cancelled quit",waitUntil{secondReport=="ended" && runner.jobs.isEmpty && !trueProcess.isRunning} && trueProcess.terminationStatus==0)
var secondDrain=false
runner.shutdown{secondDrain=true}
check("idle quit closes admissions too",secondDrain && runner.closing)
runner.resumeAfterCancelledShutdown()
check("idle cancellation restores native admission",!runner.closing)
var staleDrain=false,earlyReport=""
let secondSleeper=local("/bin/sleep",["10"])
try runner.trackLocalQuotaLifecycle(secondSleeper){report in earlyReport=report["error"] as? String ?? "missing"}
runner.shutdown{staleDrain=true}
runner.resumeAfterCancelledShutdown()
check("early cancel keeps old stopping process tracked",!runner.closing && runner.jobs["!quota"]===secondSleeper)
check("old process still terminates and acknowledges cancellation",waitUntil{earlyReport=="cancel" && runner.jobs.isEmpty})
check("cancelled quit cannot fire stale drain callback",!staleDrain)
// Capture activity is a fixed signal from real local output; it has no
// data argument, and output bytes remain private until finish.
var observedActivity=0
let captured=OutputCapture(65536,activity:{observedActivity+=1},overflow:{})
try captured.start()
let writer=Process()
writer.executableURL=URL(fileURLWithPath:"/bin/sh")
writer.arguments=["-c","printf 'synthetic-local-event'"]
writer.standardInput=FileHandle.nullDevice;writer.standardOutput=captured.pipe;writer.standardError=FileHandle.nullDevice
try writer.run();writer.waitUntilExit()
let capturedData=captured.finish()
check("real local stdout generated a non-content activity signal",writer.terminationStatus==0 && observedActivity>=1)
check("actual local output retained for final parse only",capturedData==Data("synthetic-local-event".utf8))
check("successful answer starting 429",!quotaFailure("429 is an HTTP status code","",failed:false),true)
check("successful answer starting quota exceeded",!quotaFailure("quota exceeded can be a sample error","",failed:false),true)
check("success ignores warning stderr",!quotaFailure("answer","HTTP 429 Too Many Requests",failed:false),true)
check("failed explicit HTTP 429",quotaFailure("HTTP 429 Too Many Requests","",failed:true),true)
check("failed structured rate-limit stderr",quotaFailure("generic failure","Error: rate_limit_exceeded",failed:true),true)
check("failed quota actual body",quotaFailure("Error: quota exceeded","",failed:true),true)
check("failed resource exhausted",quotaFailure("RESOURCE_EXHAUSTED","",failed:true),true)
check("failed unrelated number 429",!quotaFailure("could not save record 429","",failed:true),true)
check("failed storage problem",!quotaFailure("storage error: quota exceeded in fixture volume","",failed:true),true)
check("failed timeout",!quotaFailure("timeout after 429ms","",failed:true),true)
check("failed unauthorized is not quota",!quotaFailure("HTTP 401 Unauthorized","",failed:true),true)
let message=#"{"type":"item.completed","item":{"type":"agent_message","text":"ok"}}"#
let end=#"{"type":"turn.completed"}"#
let errorEvent=#"{"type":"error","message":"failed"}"#
for (index,events) in [[end,message],[message,end,end],[message,end,errorEvent],
    [message,errorEvent,end],[message,end,"{"],[message,"{",end],[end],
    [message.replacingOccurrences(of:"ok",with:" "),end]].enumerated(){
    check("incomplete or contradictory codex sequence \(index)",Reply.parse(Data(events.joined(separator:"\n").utf8),"codex").failed,true)
}
check("complete codex stream",!Reply.parse(Data((message+"\n"+end+"\n").utf8),"codex").failed,true)
for agent in ["agy","claude","codebuddy"] {
    for (index,raw) in [#"{"result":" "}"#,#"{"status":"pending","result":"partial"}"#,
                        #"[{"type":"result","result":"old"},{"type":"error","message":"failed"}]"#,
                        #"{"type":"error","result":"not a success"}"#].enumerated() {
        check("invalid final \(agent) \(index)",Reply.parse(Data(raw.utf8),agent).failed,true)
    }
}
let codex=Reply.parse(Data("{\"type\":\"turn.failed\",\"error\":{\"code\":429,\"message\":\"request failed\"}}".utf8),"codex")
check("Codex explicit failed machine event",codex.failed && quotaFailure(codex.body,"",failed:codex.failed,machineError:codex.stats["quotaError"] as? Bool==true),true)
let agy=Reply.parse(Data("{\"status\":\"error\",\"error\":{\"code\":\"RESOURCE_EXHAUSTED\",\"message\":\"request failed\"}}".utf8),"agy")
check("adapter explicit failed machine event",agy.failed && quotaFailure(agy.body,"",failed:agy.failed,machineError:agy.stats["quotaError"] as? Bool==true),true)
let normal=Reply.parse(Data("{\"status\":\"ok\",\"response\":\"429 is documented\"}".utf8),"agy")
check("adapter actual success preserved",!normal.failed && !quotaFailure(normal.body,"",failed:normal.failed),true)
let secretMarker="private-token=fixture-secret /Users/private/secret.json"
let startupErrors:[(String,String)]=[
    ("current_local_runtime_v2_migration_failed:sqlite:runtime-state:open:Could not locate the bindings file better_sqlite3.node","SQLite 原生依赖缺失"),
    ("current_local_runtime_v2_migration_failed SQLITE_BUSY","数据库初始化失败"),
    ("EPERM operation not permitted","本机文件权限错误"),
    ("HTTP 401 Unauthorized","认证错误"),
    ("selected model xyz does not exist or no access","当前模型不存在或不可访问"),
    ("ECONNRESET socket hang up","网络连接或证书错误"),
    ("unknown option --foo","不支持当前命令参数"),
    ("arbitrary vendor error","原因暂未确认"),
    ("failed to save record 40123","原因暂未确认")
]
for (raw,wanted) in startupErrors {
    let diagnostic=safeCLIExitDiagnostic(raw+" "+secretMarker,exitCode:4)
    check("safe CLI startup diagnosis "+wanted,diagnostic.contains(wanted) && diagnostic.contains("退出码 4") && !diagnostic.contains(secretMarker) && !diagnostic.contains("fixture-secret") && !diagnostic.contains("/Users/private"),true)
}
let fallback=Reply.parse(Data(),"mcode")
check("missing machine result classified without raw stderr",fallback.failed && genericCLIReplyFailure(fallback.body),true)
check("structured valid response is not generic failure",!genericCLIReplyFailure(normal.body),true)
check("empty stderr preserves actual exit code and unknown reason",safeCLIExitDiagnostic("",exitCode:70).contains("退出码 70"),true)
print("LIFECYCLE",lifecyclePass,"PASS",lifecycleFail,"FAIL")
print("CLASSIFIER",classifierPass,"PASS",classifierFail,"FAIL")
if lifecycleFail>0 || classifierFail>0 {exit(1)}
