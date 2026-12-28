import Foundation

// Deterministic contract checks only, using documented envelope examples
// with synthetic identifiers. No CLI/provider process or real account data.
let id = "4e502687-290c-4030-b908-5ed6c68fa5dc"
let id2 = "9ec58bfd-4d67-4f5e-83a5-9d907e9c6b1f"
let uid=UUID(uuidString:id)!
let uid2=UUID(uuidString:id2)!
let root=URL(fileURLWithPath:CommandLine.arguments[1]).resolvingSymlinksInPath().standardizedFileURL
let project=root.appendingPathComponent("project")
let other=root.appendingPathComponent("other")
let home=root.appendingPathComponent("home")
let settings=home.appendingPathComponent(".gemini/antigravity-cli/settings.json")
try FileManager.default.createDirectory(at:project,withIntermediateDirectories:true)
try FileManager.default.createDirectory(at:other,withIntermediateDirectories:true)
try FileManager.default.createDirectory(at:settings.deletingLastPathComponent(),withIntermediateDirectories:true)
try Data("{}".utf8).write(to:settings)
let exe=root.appendingPathComponent("synthetic executable metadata")
try Data("metadata fixture only, never executed".utf8).write(to:exe)

var checks=0
func check(_ yes:@autoclosure ()->Bool,_ detail:String){
    guard yes() else {fputs("FAILED: \(detail)\n",stderr);exit(1)}
    checks += 1
}
func envelope(_ json:[String:Any])->Data {try! JSONSerialization.data(withJSONObject:json)}
func agy(_ session:String=id, _ status:String="SUCCESS")->Data {
    envelope(["conversation_id":session,"status":status,"response":"completed"])
}
func codex(_ rows:[[String:Any]])->Data {
    rows.map {String(decoding:envelope($0),as:UTF8.self)}.joined(separator:"\n").data(using:.utf8)!
}
func scope(turn:String="task_1",step:String="row_1",folder:URL?=nil,readOnly:Bool=true,
           model:String="gemini-4-hydrogen-low",effort:String="low",authority:String="{\"v\":1,\"share\":[]}") -> ProviderSessionScope {
    ProviderSessionScope(thread:"chat_1",turn:turn,step:step,agent:"agy",project:(folder ?? project).path,
                         readOnly:readOnly,model:model,effort:effort,authority:authority)!
}
let env=["HOME":home.path,"PATH":"/usr/bin:/bin"]
func start(_ book:ProviderSessionRegistry,_ s:ProviderSessionScope?=nil,
           env supplied:[String:String]?=nil,now:Double=100)->ProviderSessionLaunch? {
    book.begin(scope:s ?? scope(),executable:exe,environment:supplied ?? env,providerHome:home,now:now)
}
func end(_ book:ProviderSessionRegistry,_ job:ProviderSessionLaunch,data:Data?=nil,success:Bool=true,
         env supplied:[String:String]?=nil,now:Double=101)->ProviderSessionObservation {
    book.finish(job,output:data ?? agy(),succeeded:success,executable:exe,environment:supplied ?? env,
                providerHome:home,now:now)
}
func seeded()->ProviderSessionRegistry {
    let book=ProviderSessionRegistry()
    let job=start(book)!
    check(end(book,job).ready,"seed prior success")
    return book
}

check(ProviderSessionCapabilities.forAgent("agy").enabled,"Agy verified CLI contract capability")
check(ProviderSessionCapabilities.forAgent("codex").explicitNativeResume,"Codex documents explicit ID")
check(!ProviderSessionCapabilities.forAgent("codex").enabled,"no Codex native persistence by default")
check(!ProviderSessionCapabilities.forAgent("kimi").enabled,"unknown provider portable")
check(ProviderSessionOutput.successfulID(agent:"agy",output:agy())==uid,"documented Agy envelope")
check(ProviderSessionOutput.successfulID(agent:"agy",output:agy(id,"ERROR"))==nil,"failed Agy")
check(ProviderSessionOutput.successfulID(agent:"agy",output:agy("--continue"))==nil,"reject option injection")
check(ProviderSessionOutput.successfulID(agent:"agy",output:agy("00000000-0000-0000-0000-000000000000"))==nil,"reject empty UUID")
check(ProviderSessionOutput.successfulID(agent:"agy",output:envelope(["status":"SUCCESS","response":id]))==nil,"never derive ID from model prose")
check(ProviderSessionOutput.successfulID(agent:"agy",output:envelope(["status":"SUCCESS","response":"nested","data":["conversation_id":id]]))==nil,"reject nested candidate")
check(ProviderSessionOutput.successfulID(agent:"agy",output:envelope(["status":"SUCCESS","response":"done","conversation_id":id,"error":"bad"]))==nil,"reject conflicting status")
check(ProviderSessionOutput.successfulID(agent:"agy",output:envelope(["status":"SUCCESS","conversation_id":id]))==nil,"missing response")
var twoObjects=agy();twoObjects.append(10);twoObjects.append(agy(id2))
check(ProviderSessionOutput.successfulID(agent:"agy",output:twoObjects)==nil,"ambiguous JSON envelopes")
check(ProviderSessionOutput.successfulID(agent:"codex",output:codex([["type":"thread.started","thread_id":id],["type":"turn.completed"]]))==uid,"documented Codex JSONL capability")
check(ProviderSessionOutput.successfulID(agent:"codex",output:codex([["type":"thread.started","thread_id":id]]))==nil,"incomplete Codex turn")
check(ProviderSessionOutput.successfulID(agent:"codex",output:codex([["type":"thread.started","thread_id":id],["type":"thread.started","thread_id":id2],["type":"turn.completed"]]))==nil,"multiple Codex IDs")
check(ProviderSessionOutput.successfulID(agent:"codex",output:codex([["type":"thread.started","thread_id":id],["type":"error"],["type":"turn.completed"]]))==nil,"failed Codex turn")
check(ProviderSessionOutput.successfulID(agent:"kimi",output:agy())==nil,"wrong provider cannot claim ID")
check(ProviderSessionScope(thread:"bad:id",turn:"t",step:"r",agent:"agy",project:project.path,readOnly:true,model:"",effort:"",authority:"{}")==nil,"invalid Focisive row ID")
check(ProviderSessionScope(thread:"t",turn:"t",step:"r",agent:"agy",project:project.path,readOnly:true,model:"",effort:"",authority:"not JSON")==nil,"invalid authority")
check(ProviderSessionScope(thread:"t",turn:"t",step:"r",agent:"codex",project:project.path,readOnly:true,model:"",effort:"",authority:"{}")==nil,"Codex explicit native feature disabled")
let symlink=root.appendingPathComponent("project link")
try FileManager.default.createSymbolicLink(at:symlink,withDestinationURL:project)
check(ProviderSessionScope(thread:"t",turn:"t",step:"r",agent:"agy",project:symlink.path,readOnly:true,model:"",effort:"",authority:"{}")==nil,"scope must be canonical project")

do {
    let book=ProviderSessionRegistry(),first=start(book)!
    check(first.resumeID==nil,"fresh independent task portable")
    check(start(book)==nil,"reject duplicate actual step launch")
    let observed=end(book,first)
    check(observed.mode == .nativeNew && observed.ready,"first result created real-observed ID candidate")
    let before=["--print-timeout","290s","--output-format","json","-p","hello"]
    let resumed=start(book,now:102)!
    check(resumed.resumeID==uid,"same scope native resume ID")
    check(resumed.agyArguments(before)==["--conversation",id]+before,"exact-ID Agy args preserve execution options")
    let done=end(book,resumed,now:103)
    check(done.mode == .nativeResumed && done.ready,"returned same native metadata verifies continuation")
    let changed=start(book,now:104)!
    let mismatch=end(book,changed,data:agy(id2),now:105)
    check(mismatch.mode == .nativeUnverified && !mismatch.ready,"mismatched native ID cannot create lease")
    check(start(book,now:106)!.resumeID==nil,"no hidden new/other ID after mismatch")
}
do {
    let book=seeded()
    check(start(book,scope(turn:"task_2"),now:102)!.resumeID==nil,"other independent turn cannot resume first")
    check(start(book,scope(step:"other_row"),now:102)!.resumeID==nil,"other step cannot resume first")
    check(start(book,now:102)!.resumeID==uid,"unrelated starts did not steal first session")
}
for altered in [scope(readOnly:false),scope(folder:other),scope(model:"gemini-4-other"),
                scope(effort:"high"),scope(authority:"{\"v\":1,\"share\":[\"kimi\"]}")] {
    let book=seeded(),new=start(book,altered,now:102)!
    check(new.resumeID==nil,"changed authorization/project/model/effort starts portable")
    book.abandon(new)
    check(start(book,now:103)!.resumeID==nil,"scope change invalidates stale lease even if reverted")
}
do {
    let book=seeded()
    let after=start(book,env:["HOME":home.path,"PATH":"/usr/bin:/bin","AGY_ACCOUNT_MODE":"synthetic-change"],now:102)!
    check(after.resumeID==nil,"changed launch route environment cannot reuse lease")
}
do {
    let book=seeded()
    try Data("{\"mode\":\"synthetic-changed-config\"}".utf8).write(to:settings)
    let after=start(book,now:102)!
    check(after.resumeID==nil,"changed local config metadata invalidates lease")
}
do {
    let book=seeded()
    let stale=start(book,now:1000)!
    check(stale.resumeID==nil,"expired lease cannot resume")
}
do {
    let book=seeded(),job=start(book,now:102)!
    let outcome=end(book,job,success:false,now:103)
    check(outcome.mode == .nativeUnverified && !outcome.ready,"cancelled or failed process cannot resume")
    check(start(book,now:104)!.resumeID==nil,"no prior native ID after failure")
}
do {
    let book=seeded()
    let job=start(book,now:102)!
    book.abandon(job)
    let late=end(book,job,now:103)
    check(!late.ready,"stale completion after abandonment not accepted")
    check(start(book,now:104)!.resumeID==nil,"abandoned lease cannot be reused")
}
do {
    let firstRegistry=seeded()
    _=firstRegistry
    check(start(ProviderSessionRegistry(),now:102)!.resumeID==nil,"fresh app instance has no persisted session grant")
}
do {
    let book=ProviderSessionRegistry(),job=start(book)!
    try Data("{\"changed\":true,\"mode\":\"during run\",\"note\":\"longer\"}".utf8).write(to:settings)
    check(!end(book,job).ready,"configuration change during call cannot register lease")
}
print("Pure session adapter: \(checks)/\(checks) passed (no model/provider processes)")
