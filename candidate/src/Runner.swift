import Foundation
import Darwin
import CryptoKit
import CoreFoundation

let fm = FileManager.default
let home = fm.homeDirectoryForCurrentUser
let support = home.appendingPathComponent("Library/Application Support/Focisive")
let agentIDs = ["codex","agy","kimi","mcode","claude","codebuddy"]
func directory(_ url:URL) throws {
    try fm.createDirectory(at:url, withIntermediateDirectories:true, attributes:[.posixPermissions:0o700])
}
func valid(_ s:String)->Bool { !s.isEmpty && s.count<100 && s.range(of:#"\A[a-zA-Z0-9_-]+\z"#,options:.regularExpression) != nil }
func line(_ file:URL)->String {
    guard let h=try? FileHandle(forReadingFrom:file) else{return ""}
    defer {try? h.close()}
    let length = (try? h.seekToEnd()) ?? 0
    try? h.seek(toOffset: length>180000 ? length-180000 : 0)
    let bytes=(try? h.readToEnd()) ?? Data()
    return (length>180000 ? "〔长回复，仅保留末尾部分〕\n":"") + String(decoding:bytes,as:UTF8.self).trimmingCharacters(in:.whitespacesAndNewlines)
}
// Keep machine-readable tool events in memory only. A producer cannot grow the
// transcript indefinitely or fill /tmp. All reads, including the final drain, are serialized.
final class OutputCapture {
    let pipe=Pipe()
    private let queue=DispatchQueue(label:"org.focisive.output")
    private var source:DispatchSourceRead?
    private var data=Data()
    private var exceeded=false
    private let cap:Int
    private let overflow:()->Void
    private let activity:()->Void
    private var lastActivity:TimeInterval = -.infinity
    init(_ cap:Int,activity:@escaping ()->Void = {},overflow:@escaping ()->Void) {
        self.cap=cap;self.activity=activity;self.overflow=overflow
    }
    func start() throws {
        let fd=pipe.fileHandleForReading.fileDescriptor
        guard fcntl(fd,F_SETFL,O_NONBLOCK) != -1 else{throw CocoaError(.fileReadUnknown)}
        let s=DispatchSource.makeReadSource(fileDescriptor:fd,queue:queue)
        s.setEventHandler { [weak self] in self?.readAvailable() }
        let reader=pipe.fileHandleForReading
        s.setCancelHandler {try? reader.close()}
        source=s;s.resume()
    }
    private func readAvailable(){
        guard !exceeded else{return}
        var buffer=[UInt8](repeating:0,count:32768)
        while true {
            let count=Darwin.read(pipe.fileHandleForReading.fileDescriptor,&buffer,buffer.count)
            if count<0 && errno==EINTR {continue}
            if count==0 {source?.cancel()}
            guard count>0 else{return}
            if data.count+count>cap {exceeded=true;source?.cancel();overflow();return}
            data.append(contentsOf:buffer.prefix(count))
            // Emit only evidence that actual output occurred. No raw text,
            // byte count, prompt, tool payload, or provider-internal event leaves
            // this capture before the final result has been parsed.
            let now=ProcessInfo.processInfo.systemUptime
            if now-lastActivity>=1 {lastActivity=now;activity()}
        }
    }
    func finish()->Data? {
        queue.sync {
            if source?.isCancelled==false {readAvailable();source?.cancel()}
            return exceeded ? nil:data
        }
    }
}
typealias Fields=[String:Any]
func cleanModel(_ value:String)->Bool {
    value.utf8.count<=128 && value.range(of:#"\A[A-Za-z0-9][A-Za-z0-9_./:+@-]*\z"#,options:.regularExpression) != nil
}
let effortOptions=[
    "codex":["low","medium","high","xhigh","max","ultra","persistent"],
    "agy":["none","low","medium","high","xhigh","max"],
    "claude":["low","medium","high","xhigh","max"],
    "mcode":["low","medium","high","xhigh","max"],
    "codebuddy":["minimal","low","medium","high","xhigh","max"]
]
private let machineQuotaCodes:Set<String>=["429","resource_exhausted","rate_limit_exceeded","rate_limited","quota_exceeded","usage_limit_reached","usage_limit_exceeded","insufficient_quota","credits_exhausted"]
func quotaMachineCode(_ value:Any?)->Bool {
    let text:String
    if let n=value as? NSNumber {text=n.stringValue}
    else if let s=value as? String {text=s.trimmingCharacters(in:.whitespacesAndNewlines)}
    else {return false}
    return machineQuotaCodes.contains(text.lowercased().replacingOccurrences(of:"-",with:"_"))
}
func quotaMachineError(_ event:Fields)->Bool {
    let nested=event["error"] as? Fields ?? [:]
    return ["status","code","type","statusCode","http_status","status_code"].contains{
        quotaMachineCode(nested[$0]) || quotaMachineCode(event[$0])
    }
}
func quotaFailure(_ body:String,_ stderr:String,failed:Bool,machineError:Bool=false)->Bool {
    guard failed else{return false}
    if machineError{return true}
    // Match an error/status at the beginning of a line, not an arbitrary
    // number or discussion of usage limits in a successful model answer.
    let pattern=#"(?im)^\s*(?:\[error\]\s*|error\s*[:：-]\s*|(?:request|api|http)\s+(?:failed|error)\s*[:：-]\s*)?(?:(?:HTTP(?:/\d(?:\.\d)?)?\s+|status(?: code)?\s*[:=]\s*|code\s*[:=]\s*)?429\b|RESOURCE_EXHAUSTED\b|rate[ _-]?limit(?:ed|[ _-]reached|[ _-]exceeded)\b|too many requests\b|quota[ _-]exceeded\b|insufficient[ _-]quota\b|usage[ _-]limit[ _-](?:reached|exceeded)\b|you.ve hit your usage limit\b|额度已用尽|余额不足|请求频率超限)"#
    return body.range(of:pattern,options:.regularExpression) != nil || stderr.range(of:pattern,options:.regularExpression) != nil
}
// A provider can fail before its first machine event. Never show raw stderr
// (it can contain local paths, request URLs or credentials). Classify only
// recognized errors, retain the actual process exit code, and stay failed.
func genericCLIReplyFailure(_ body:String)->Bool {
    if body.isEmpty{return true}
    return [
        "未收到结构化 CLI 最终回复","未收到完整的最终回复","无法解析 CLI 结果",
        "没有收到 CLI 最终回复","Kimi CLI 未返回完整结构化结果",
        "Kimi CLI 没有确认完整最终回复","Kimi CLI 没有完整结束标记",
        "Kimi CLI 报告执行错误","MiniMax CLI 未返回完整 exec.result 终态",
        "Codex 没有返回完整结果"
    ].contains(where:{body.hasPrefix($0)})
}
func safeCLIExitDiagnostic(_ stderr:String,exitCode:Int32)->String {
    let evidence=String(stderr.suffix(16000)).lowercased()
    func matches(_ pattern:String)->Bool {evidence.range(of:pattern,options:.regularExpression) != nil}
    let category:String
    if evidence.contains("could not locate the bindings file") && evidence.contains("better_sqlite3.node") {
        category="CLI 本机 SQLite 原生依赖缺失，请修复原 CLI 安装。"
    } else if matches(#"current_local_runtime_v2_migration_failed|sqlite_cantopen|sqlite_corrupt|sqlite_busy|database is locked|unable to open database file"#) {
        category="CLI 本机运行状态或数据库初始化失败，请先在原 CLI 检查。"
    } else if matches(#"operation not permitted|permission denied|\b(?:eperm|eacces)\b"#) {
        category="CLI 报告本机文件权限错误，请先核对原 CLI 和任务权限。"
    } else if matches(#"\b(?:auth_required|auth_refresh_commit_pending|unauthorized)\b|not logged in|sign in to|http(?:/\d(?:\.\d)?)?\s+401\b"#) {
        category="CLI 报告认证错误，请在原 CLI 核对登录。"
    } else if matches(#"(?:selected|requested) model[^\n]{0,150}(?:does not exist|not found|not available|no access|access denied)|model[^\n]{0,100}(?:not accessible|not supported)"#) {
        category="CLI 报告当前模型不存在或不可访问，请核对已选模型。"
    } else if matches(#"\b(?:econnrefused|econnreset|enetunreach|ehostunreach|etimedout|enotfound)\b|socket hang up|failed to fetch|network error|certificate verify failed"#) {
        category="CLI 报告网络连接或证书错误，请检查现有连接。"
    } else if matches(#"unknown option|unrecognized (?:option|argument)|unexpected argument|invalid option"#) {
        category="CLI 报告不支持当前命令参数，请核对已安装版本。"
    } else {
        category="CLI 未提供可验证的最终结果，原因暂未确认。"
    }
    return category+"（退出码 "+String(exitCode)+"）"
}
struct Reply {
    var body=""
    var failed=false
    var stats=Fields()
    static func parse(_ data:Data,_ agent:String)->Reply {
        let raw=String(decoding:data,as:UTF8.self).trimmingCharacters(in:.whitespacesAndNewlines)
        var reply=Reply()
        if agent=="kimi" {
            var answer:String?, ended=false, sawVersion=false, sawActivity=false
            // JSONL separators are ASCII LF; preserve Unicode line separators
            // that may occur inside a provider's JSON string content.
            for line in data.split(separator:10) {
                guard !ended,
                      let e=(try? JSONSerialization.jsonObject(with:Data(line))) as? Fields else {
                    return Reply(body:"Kimi CLI 未返回完整结构化结果，请核对后重试。",failed:true)
                }
                let role=e["role"] as? String ?? "", type=e["type"] as? String ?? ""
                if type=="error" {
                    var failure=Reply(body:"Kimi CLI 报告执行错误，请核对登录或任务状态。",failed:true)
                    if quotaMachineError(e){failure.stats["quotaError"]=true;failure.body="Kimi CLI 报告额度不足或限流。"}
                    return failure
                }
                switch role {
                case "meta":
                    if type=="system.version" {
                        guard !sawVersion,!sawActivity,e["version"] is String else{return Reply(body:"Kimi CLI 版本元数据无效。",failed:true)}
                        sawVersion=true
                    } else if type=="turn.step.retrying" {
                        // A later retry is not success evidence for earlier output.
                        sawActivity=true;answer=nil
                    } else if type=="session.resume_hint" {
                        guard let session=e["session_id"] as? String,
                              session.range(of:#"\A[A-Za-z0-9_-]{1,160}\z"#,options:.regularExpression) != nil,
                              answer != nil else {return Reply(body:"Kimi CLI 没有确认完整最终回复。",failed:true)}
                        ended=true
                    } else {return Reply(body:"Kimi CLI 返回未知的结构化事件，请核对版本。",failed:true)}
                case "assistant":
                    sawActivity=true
                    if let calls=e["tool_calls"] {
                        guard let toolCalls=calls as? [Fields],!toolCalls.isEmpty else{return Reply(body:"Kimi CLI 工具调用记录无效。",failed:true)}
                        answer=nil // An intermediate tool intent is not a final reply.
                    } else {
                        guard let content=e["content"] as? String,!content.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else{return Reply(body:"Kimi CLI 没有返回有效的助手正文。",failed:true)}
                        answer=content
                    }
                case "tool":
                    guard e["tool_call_id"] is String else{return Reply(body:"Kimi CLI 工具结果记录无效。",failed:true)}
                    sawActivity=true;answer=nil
                default:return Reply(body:"Kimi CLI 返回未知格式，未确认任务完成。",failed:true)
                }
            }
            guard ended,let answer=answer else{return Reply(body:"Kimi CLI 没有完整结束标记，请核对任务状态。",failed:true)}
            return Reply(body:answer)
        }
        if agent=="codex" {
            var events=false, end=false, error=""
            for row in data.split(separator:10) {
                // One exec request is one turn. A damaged stream or data after
                // the terminal event cannot confirm a successful response.
                guard !end,let e=(try? JSONSerialization.jsonObject(with:Data(row))) as? Fields,
                      let type=e["type"] as? String else {
                    return Reply(body:"Codex 返回了不完整或重复的终态，请核对执行结果。",failed:true)
                }
                switch type {
                case "thread.started","turn.started":events=true;reply.body=""
                case "item.completed":
                    events=true
                    if let item=e["item"] as? Fields,item["type"] as? String=="agent_message" {reply.body=item["text"] as? String ?? ""}
                case "turn.completed":events=true;end=true
                case "error","turn.failed":
                    events=true
                    error=(e["error"] as? Fields)?["message"] as? String ?? e["message"] as? String ?? ""
                    // A retry must produce a fresh assistant message.
                    reply.body=""
                    if type=="turn.failed" {reply.failed=true}
                    if quotaMachineError(e){reply.stats["quotaError"]=true}
                default:break
                }
            }
            if events {
                if !end || reply.failed || reply.body.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {reply.failed=true;reply.body=error.isEmpty ? "Codex 没有返回完整结果，请先核对进度。":error}
                return reply
            }
        } else if agent != "kimi",let value=try? JSONSerialization.jsonObject(with:data) {
            let last=(value as? [Fields])?.last
            let event=(value as? Fields) ?? (last?["type"] as? String == "result" ? last:nil)
            guard let e=event else{return Reply(body:"未收到完整的最终回复，请检查 CLI 输出格式。",failed:true)}
            let status=(e["status"] as? String ?? "").lowercased()
            if agent=="mcode" {
                guard e["type"] as? String=="exec.result",
                      let version=e["schemaVersion"] as? NSNumber,
                      CFGetTypeID(version) != CFBooleanGetTypeID(),version.doubleValue==1,
                      let runID=e["runId"] as? String,!runID.isEmpty,
                      let sessionID=e["sessionId"] as? String,!sessionID.isEmpty,
                      let turnID=e["turnId"] as? String,!turnID.isEmpty,
                      let duration=e["durationMs"] as? NSNumber,
                      CFGetTypeID(duration) != CFBooleanGetTypeID(),duration.doubleValue.isFinite,duration.doubleValue>=0 else {
                    return Reply(body:"MiniMax CLI 未返回完整 exec.result 终态。",failed:true)
                }
                if status=="succeeded" {
                    guard e["error"]==nil,let output=e["output"] as? String,!output.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {
                        return Reply(body:"MiniMax CLI 成功终态缺少有效正文。",failed:true)
                    }
                }
            }
            let explicitQuota=quotaMachineError(e)
            let invalidStatus=["failed","error","cancelled","canceled","timeout","timed_out","aborted","running","pending","queued","in_progress","partial"].contains(status)
            let invalidType=["error","failed","progress","partial"].contains((e["type"] as? String ?? "").lowercased())
            reply.failed=(e["is_error"] as? Bool == true) || invalidStatus || invalidType || explicitQuota || (agent=="mcode" && status != "succeeded")
            if explicitQuota{reply.stats["quotaError"]=true}
            reply.body=(agent=="mcode" ? e["output"] : (e["result"] ?? e["response"] ?? e["output"] ?? e["error"])) as? String ?? ""
            if reply.body.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {reply.failed=true;reply.body=(e["error"] as? Fields)?["message"] as? String ?? "没有收到 CLI 最终回复。"}
            if let usage=e["modelUsage"] as? Fields,usage.count==1,let id=usage.keys.first,cleanModel(id) {reply.stats["actual"]=id}
            if let m=e["model"] as? Fields,let id=m["modelId"] as? String,cleanModel(id){reply.stats["actual"]=id}
            return reply
        }
        if agent != "kimi" && (raw.hasPrefix("{") || raw.hasPrefix("[{")) {
            return Reply(body:"无法解析 CLI 结果，请先检查进度再重试。",failed:true)
        }
        return Reply(body:"未收到结构化 CLI 最终回复；请先在原 CLI 核对登录、版本和已执行操作。",failed:true)
    }
}
func clippedBody(_ s:String)->String {
    guard s.utf8.count>180000 else{return s}
    return "〔长回复，仅保留末尾部分〕\n"+String(decoding:s.utf8.suffix(180000),as:UTF8.self)
}

// Each agent inherits its own provider authentication/configuration, not every
// secret exported by the app's parent process. Keep common network/certificate
// settings for the user's existing connections, without copying any value to UI.
func isolatedEnvironment(_ source:[String:String],agent:String,paths:String,temp:URL)->[String:String] {
    let common:Set<String>=["USER","LOGNAME","HTTP_PROXY","HTTPS_PROXY","ALL_PROXY","NO_PROXY","http_proxy","https_proxy","all_proxy","no_proxy","SSL_CERT_FILE","SSL_CERT_DIR","NODE_EXTRA_CA_CERTS","REQUESTS_CA_BUNDLE","CURL_CA_BUNDLE"]
    let provider:[String:[String]]=[
        "codex":["OPENAI_","CODEX_API_KEY"],
        "agy":["GEMINI_","GOOGLE_API_KEY","GOOGLE_APPLICATION_CREDENTIALS","GOOGLE_CLOUD_PROJECT","GOOGLE_CLOUD_LOCATION","ANTIGRAVITY_","AGY_"],
        "kimi":["KIMI_","MOONSHOT_"],
        "mcode":["MINIMAX_","MCODE_"],
        "claude":["ANTHROPIC_"],
        "codebuddy":["CODEBUDDY_","TENCENTCLOUD_"]
    ]
    var e=source.filter{k,_ in
        common.contains(k) || (provider[agent] ?? []).contains{token in token.hasSuffix("_") ? k.hasPrefix(token) : k==token}
    }
    e["HOME"]=home.path;e["PATH"]=paths;e["TMPDIR"]=temp.path+"/"
    e["NO_COLOR"]="1";e["TERM"]="dumb";e["LANG"]="en_US.UTF-8"
    e["SHELL"]="/bin/zsh"
    return e
}

// Native billing confirmation is scoped to the actual executable, process
// environment and observable account/configuration metadata. The opaque proof
// remains in memory; never expose credentials, file contents or hashes to UI.
enum BillingRouteBoundary {
    static func hasExplicitRoute(_ env:[String:String],_ agent:String)->Bool {
        let known:Set<String> = ["OPENAI_API_KEY","CODEX_API_KEY","OPENAI_BASE_URL","CODEX_HOME","GEMINI_API_KEY","GOOGLE_API_KEY","GOOGLE_APPLICATION_CREDENTIALS","GOOGLE_CLOUD_PROJECT","AGY_API_KEY","ANTIGRAVITY_API_KEY","KIMI_API_KEY","MOONSHOT_API_KEY","MINIMAX_API_KEY","MCODE_API_KEY","ANTHROPIC_API_KEY","ANTHROPIC_AUTH_TOKEN","ANTHROPIC_BASE_URL","CODEBUDDY_API_KEY","TENCENTCLOUD_SECRET_ID","TENCENTCLOUD_SECRET_KEY"]
        return env.contains { key,value in
            guard !value.isEmpty else{return false}
            return known.contains(key) || ["_API_KEY","_AUTH_TOKEN","_BASE_URL","_API_URL","_ENDPOINT","_SECRET_KEY"].contains(where:{key.hasSuffix($0)})
        }
    }
    // Quota checks run outside the selected project. A project-specific
    // provider configuration is not evidence that that exact route is included.
    static func hasProjectRouteConfig(_ agent:String,folder:URL,providerHome:URL=home)->Bool {
        let files:[String:[String]]=[
            "codex":[".codex/config.toml"],
            "agy":[".gemini/settings.json",".gemini/antigravity-cli/settings.json",".agents/settings.json"],
            "kimi":[".kimi-code/config.toml",".kimi/config.toml"],
            "mcode":[".minimax/config.yaml"],
            "claude":[".claude/settings.json",".claude/settings.local.json"],
            "codebuddy":[".codebuddy/settings.json"]
        ]
        guard let names=files[agent] else{return true}
        let personal=providerHome.resolvingSymlinksInPath().path
        var dir=folder.resolvingSymlinksInPath().standardizedFileURL
        for _ in 0..<64 {
            if dir.path==personal || dir.path=="/" {return false}
            if names.contains(where:{ name in
                var st=stat()
                return lstat(dir.appendingPathComponent(name).path,&st)==0
            }){return true}
            let parent=dir.deletingLastPathComponent()
            if parent.path==dir.path{return false}
            dir=parent
        }
        return true
    }
    static func stamp(_ agent:String,exe:URL,environment:[String:String],providerHome:URL=home)->Data? {
        let names:[String:[String]]=[
            "codex":[".codex/auth.json",".codex/config.toml"],
            "agy":[".gemini/oauth_creds.json",".gemini/settings.json",".gemini/antigravity-cli/settings.json",".gemini/antigravity-cli/auth.json",".config/gcloud/application_default_credentials.json","Library/Keychains/login.keychain-db"],
            "kimi":[".kimi-code/config.toml",".kimi-code/auth.json",".kimi-code/credentials.json"],
            "mcode":[".minimax/config.yaml",".minimax/auth.json",".minimax/credentials.json"],
            "claude":[".claude/settings.json",".claude/.credentials.json",".claude.json","Library/Keychains/login.keychain-db"],
            "codebuddy":[".codebuddy/settings.json",".codebuddy/auth.json"]
        ]
        guard let files=names[agent] else{return nil}
        let paths=[exe.path]+files.map{providerHome.appendingPathComponent($0).path}
        let stamps=paths.map { raw -> String? in
            let path=URL(fileURLWithPath:raw).resolvingSymlinksInPath().path
            var st=stat()
            if lstat(path,&st) != 0 {return errno==ENOENT || errno==ENOTDIR ? "missing:"+path:nil}
            return [path,String(st.st_dev),String(st.st_ino),String(st.st_size),String(st.st_mtimespec.tv_sec),String(st.st_mtimespec.tv_nsec),String(st.st_ctimespec.tv_sec),String(st.st_ctimespec.tv_nsec)].joined(separator:"|")
        }
        guard stamps.allSatisfy({$0 != nil}) else{return nil}
        let stable=environment.filter{$0.key != "TMPDIR" && !$0.key.hasPrefix("FOCISIVE_") && $0.key != "CODEX_SQLITE_HOME"}
        guard let encoded=try? JSONSerialization.data(withJSONObject:["paths":stamps.compactMap{$0},"env":stable],options:[.sortedKeys]) else{return nil}
        return Data(SHA256.hash(data:encoded))
    }
}
private struct BillingRouteProof {
    let token:String
    let stamp:Data
    let expires:TimeInterval
}

// A process may refresh its own cache/runtime metadata, but not write to
// other home directories, other providers' state, app history, or the
// selected project in read-only mode. Provider configuration and credentials
// are read-only unless the CLI itself manages data inside an allowed runtime
// directory. These are OS-enforced write limits, not network/read isolation.
// Seatbelt matches the kernel's actual path (not Foundation's /tmp or
// /var alias). Resolve existing ancestors as well as not-yet-created cache
// leaves; otherwise valid writes can be denied and private reads missed.
func kernelPath(_ path:String)->String {
    if let pointer=Darwin.realpath(path,nil) {
        defer{free(pointer)}
        return String(cString:pointer)
    }
    let parent=(path as NSString).deletingLastPathComponent
    guard !parent.isEmpty,parent != path else{return path}
    let leaf=(path as NSString).lastPathComponent
    return (kernelPath(parent) as NSString).appendingPathComponent(leaf)
}
// Seatbelt is path-based: an existing hardlink can alias an external inode.
// Refuse writable workspaces we cannot verify quickly, instead of silently
// promising path isolation. Read-only work never pays this scan cost.
func writableDirectoryIssue(_ root:URL)->String? {
    let deadline=ProcessInfo.processInfo.systemUptime+2
    var inaccessible=false,count=0
    guard let files=fm.enumerator(at:root,includingPropertiesForKeys:nil,options:[],errorHandler:{_,_ in inaccessible=true;return false}) else{
        return "无法检查可写项目目录，未启动伙伴。"
    }
    for case let item as URL in files {
        count+=1
        if count>150000 || ProcessInfo.processInfo.systemUptime>deadline {
            return "项目范围过大，无法完成安全预检。请选择较小的项目目录或使用只读任务。"
        }
        var info=stat()
        guard lstat(item.path,&info)==0 else{return "项目在安全预检时发生变化，请稍后重试。"}
        if (info.st_mode & S_IFMT)==S_IFREG,info.st_nlink>1 {
            return "项目含硬链接，可能改动项目外文件。请使用独立副本或只读任务。"
        }
    }
    return inaccessible ? "部分项目文件无法检查，请使用可访问的独立目录或只读任务。":nil
}
// Known credential/configuration stores, not a claim that every secret lives
// at these paths. Do not inspect their contents. Resolve existing aliases to
// their kernel paths so a sibling provider cannot bypass this deny via a symlink.
enum ProviderReadBoundary {
    static let roots:[String:[String]]=[
        "codex":[".codex",".config/codex","Library/Application Support/Codex"],
        "agy":[".gemini",".config/gemini",".config/antigravity",".config/gcloud","Library/Application Support/Antigravity","Library/Application Support/Google/Antigravity"],
        "kimi":[".kimi-code",".kimi",".config/kimi",".config/kimi-code","Library/Application Support/Kimi"],
        "mcode":[".minimax",".mcode",".config/minimax","Library/Application Support/MiniMax"],
        "claude":[".claude",".claude.json",".config/claude","Library/Application Support/Claude"],
        "codebuddy":[".codebuddy",".config/codebuddy","Library/Application Support/CodeBuddy"]
    ]
    static let common=[".ssh",".gnupg",".aws",".azure",".kube",".docker/config.json",
        ".config/gh",".git-credentials",".netrc",".npmrc",".pypirc","Library/Keychains"]
    static let appHistory=["Library/Application Support/Focisive",".Trash"]
    static func protected(agent:String?,home canonicalHome:String)->[String]{
        let names=common+roots.keys.sorted().filter{$0 != agent}.flatMap{roots[$0] ?? []}
        var seen=Set<String>()
        return names.flatMap{relative in
            let lexical=(canonicalHome as NSString).appendingPathComponent(relative)
            return [lexical,kernelPath(lexical)]
        }.filter{seen.insert($0).inserted}
    }
    static func historyPaths(home canonicalHome:String)->[String]{
        Array(Set(appHistory.flatMap{relative in
            let path=(canonicalHome as NSString).appendingPathComponent(relative)
            return [path,kernelPath(path)]
        })).sorted()
    }
}

struct LaunchIsolation {
    let temp:URL
    let arguments:[String]
    private static let cacheDirectories:[String:[String]]=[
        "agy":[".gemini/cache",".gemini/history",".gemini/tasks",".gemini/tmp",".gemini/antigravity-cli/cache",".gemini/antigravity-cli/log",".gemini/antigravity-cli/daemon",".gemini/antigravity-cli/brain",".gemini/antigravity-cli/conversations",".gemini/antigravity-cli/annotations",".gemini/antigravity-cli/crashes",".gemini/antigravity-cli/media_cas",".gemini/antigravity-cli/implicit",".cache/antigravity","Library/Caches/antigravity","Library/Caches/com.google.antigravity"],
        "kimi":[".kimi-code/cache",".kimi-code/database",".kimi-code/logs",".kimi-code/locks",".kimi-code/file-history",".kimi-code/files",".kimi-code/file",".kimi-code/search-index",".kimi-code/sessions",".kimi-code/telemetry",".kimi-code/user-history",".kimi-code/image-upload-cache",".kimi-code/video-upload-cache","Library/Caches/kimi-code"],
        "mcode":[".minimax/cache",".minimax/run",".minimax/sessions",".minimax/plans",".minimax/background-tasks",".minimax/memory",".minimax/memories",".cache/minimax-pptx"],
        "claude":[".claude/debug",".claude/projects",".claude/sessions",".claude/session-env",".claude/file-history",".claude/paste-cache",".claude/state",".claude/plans",".claude/jobs",".claude/shell-snapshots","Library/Caches/claude-cli-nodejs","Library/Caches/statsig-cache"],
        "codebuddy":[".codebuddy/debug",".codebuddy/projects",".codebuddy/sessions",".codebuddy/logs",".codebuddy/local_storage",".codebuddy/file-history",".codebuddy/tasks",".codebuddy/traces",".codebuddy/shell-snapshots",".codebuddy/diagnostics"]
    ]
    private static let stateFiles:[String:[String]]=[
        "agy":[".gemini/state.json",".gemini/projects.json",".gemini/installation_id",".gemini/antigravity-cli/cli.log",".gemini/antigravity-cli/history.jsonl",".gemini/antigravity-cli/conversation_summaries.db",".gemini/antigravity-cli/conversation_summaries.db-shm",".gemini/antigravity-cli/conversation_summaries.db-wal",".gemini/antigravity-cli/last_check.timestamp",".gemini/antigravity-cli/installation_id",".gemini/antigravity-cli/antigravity_state.pbtxt"],
        // Kimi uses proper-lockfile: exact empty directory for mkdir/mtime/rmdir, never its parent.
        "kimi":[".kimi-code/device_id",".kimi-code/projects.json",".kimi-code/workspaces.json",".kimi-code/.projects-write-lock",".kimi-code/.projects-write-lock.lock",".kimi-code/oauth/kimi-code",".kimi-code/oauth/kimi-code.lock",".kimi-code/session_index.jsonl",".kimi-code/feedback-survey-state.json"],
        // MCode 0.9.2 legacy state and exact regional auth; v2 is scoped below.
        "mcode":[".minimax/.config-state.json",".minimax/model-cache.json",".minimax/business-telemetry.identity.json",".minimax/auth/auth.lock",".minimax/auth/auth.lock.lock",".minimax/auth/prod/cn/mcode-public/auth.lock",".minimax/auth/prod/cn/mcode-public/auth.lock.lock",".minimax/auth/auth-state.json",".minimax/auth/prod/cn/mcode-public/auth-state.json",".minimax/auth/prod/cn/mcode-public/auth.json",".minimax/auth/prod/cn/mcode-public/refresh/auth.json"],
        "claude":[".claude/history.jsonl",".claude/stats-cache.json",".claude/.last-cleanup",".claude/.last-update-result.json"],
        "codebuddy":[".codebuddy/history.jsonl",".codebuddy/user-state.json",".codebuddy/storage.json",".codebuddy/device-id",".codebuddy/device-id.machine"]
    ]
    init(agent:String,project:URL?,readOnly:Bool,privateRoot:URL,image:URL?=nil,wrapper:URL?=nil,providerHome:URL=home,blockedEntrypoints:[String]=[]) throws {
        let base=fm.temporaryDirectory.resolvingSymlinksInPath().standardizedFileURL
        let temporary=base.appendingPathComponent("focisive-"+UUID().uuidString)
        try directory(temporary)
        guard temporary.resolvingSymlinksInPath().path==temporary.path else{throw CocoaError(.fileWriteUnknown)}
        temp=temporary
        var args=[String](),allow=["(literal \"/dev/null\")","#PTY#"],n=0
        func param(_ path:String)->String {
            let key="P"+String(n);n+=1;args += ["-D",key+"="+path]
            return "(param \""+key+"\")"
        }
        allow.append("(subpath "+param(kernelPath(temporary.path))+")")
        let canonicalHome=kernelPath(providerHome.path)
        func providerRule(_ relative:String,_ subtree:Bool){
            let path=(canonicalHome as NSString).appendingPathComponent(relative)
            // Never follow a cache symlink into a different project or directory.
            guard path.hasPrefix(canonicalHome+"/"),kernelPath(path)==path else{return}
            if agent=="mcode",relative.hasPrefix(".minimax/auth/") {
                // Exact native runtime state files and OAuth coordination locks
                // only. Own, fixed regional refresh transaction is authorized; no alias paths.
                let wantsDirectory=relative.hasSuffix("/auth.lock.lock")
                var info=stat()
                if lstat(path,&info)==0 {
                    if wantsDirectory {
                        guard (info.st_mode & S_IFMT)==S_IFDIR else{return}
                    } else {
                        guard (info.st_mode & S_IFMT)==S_IFREG,info.st_nlink==1 else{return}
                    }
                }
            }
            allow.append("("+(subtree ? "subpath":"literal")+" "+param(path)+")")
        }
        for path in Self.cacheDirectories[agent] ?? [] {providerRule(path,true)}
        for path in Self.stateFiles[agent] ?? [] {providerRule(path,false)}
        // Kimi's real registry writer creates projects.json.tmp.<pid>.<8hex>
        // then renames it over the existing projects.json. Do not grant root
        // directory writes or any credential/configuration wildcard.
        var modeOnly=[String](),createOnly=[String](),linkOnly=[String]()
        func exactDirectory(_ relative:String)->String? {
            let path=(canonicalHome as NSString).appendingPathComponent(relative)
            guard kernelPath(path)==path else{return nil}
            var info=stat()
            if lstat(path,&info)==0,(info.st_mode & S_IFMT) != S_IFDIR{return nil}
            return path
        }
        func pathRegex(_ root:String,_ suffix:String)->String {
            let pattern="^"+NSRegularExpression.escapedPattern(for:root+"/")+suffix+"$"
            let escaped=pattern.replacingOccurrences(of:"\\",with:"\\\\").replacingOccurrences(of:"\"",with:"\\\"")
            return "(regex \""+escaped+"\")"
        }
        func checkManaged(_ root:String,_ components:[String],_ leafPattern:String) throws {
            guard fm.fileExists(atPath:root) else{return}
            guard let names=try? fm.contentsOfDirectory(atPath:root) else{throw CocoaError(.fileWriteNoPermission)}
            let pattern=components.first ?? leafPattern
            for leaf in names where leaf.range(of:"^"+pattern+"$",options:[.regularExpression,.caseInsensitive]) != nil {
                let path=(root as NSString).appendingPathComponent(leaf)
                var info=stat()
                guard lstat(path,&info)==0,kernelPath(path)==path else{throw CocoaError(.fileWriteNoPermission)}
                if components.isEmpty {
                    guard (info.st_mode & S_IFMT)==S_IFREG,info.st_nlink==1 else{throw CocoaError(.fileWriteNoPermission)}
                } else {
                    guard (info.st_mode & S_IFMT)==S_IFDIR else{throw CocoaError(.fileWriteNoPermission)}
                    try checkManaged(path,Array(components.dropFirst()),leafPattern)
                }
            }
        }
        // Own runtime state is a named scope, never the full provider
        // home or arbitrary configuration. Check metadata only, with a
        // bounded scan; links/special files or incomplete checks fail closed.
        let runtimeDeadline=ProcessInfo.processInfo.systemUptime+2
        var runtimeEntries=0
        func checkRuntimeTree(_ path:String) throws {
            guard fm.fileExists(atPath:path) else{return}
            var inaccessible=false
            guard let entries=fm.enumerator(at:URL(fileURLWithPath:path),includingPropertiesForKeys:nil,options:[],errorHandler:{_,_ in inaccessible=true;return false}) else{throw CocoaError(.fileWriteNoPermission)}
            for case let item as URL in entries {
                runtimeEntries+=1
                guard runtimeEntries<=150000,ProcessInfo.processInfo.systemUptime<runtimeDeadline else{throw CocoaError(.fileWriteNoPermission)}
                var info=stat()
                guard lstat(item.path,&info)==0 else{throw CocoaError(.fileWriteNoPermission)}
                let kind=info.st_mode & S_IFMT
                guard kind==S_IFDIR || (kind==S_IFREG && info.st_nlink==1) else{throw CocoaError(.fileWriteNoPermission)}
            }
            guard !inaccessible else{throw CocoaError(.fileWriteNoPermission)}
        }
        if agent=="kimi" {
            let root=(canonicalHome as NSString).appendingPathComponent(".kimi-code")
            if kernelPath(root)==root {
                let leafPattern=#"^projects\.json\.tmp\.[0-9]+\.[0-9a-f]{8}$"#
                // The kernel sandbox matches paths, not inode identities.
                // Fail closed on preexisting aliases before authorizing the
                // tiny filename family. No account data or file content read.
                if fm.fileExists(atPath:root) {
                    guard let names=try? fm.contentsOfDirectory(atPath:root) else {
                        try? fm.removeItem(at:temporary);throw CocoaError(.fileWriteNoPermission)
                    }
                    for leaf in names where leaf.range(of:leafPattern,options:[.regularExpression,.caseInsensitive]) != nil {
                        let path=(root as NSString).appendingPathComponent(leaf)
                        var info=stat()
                        if lstat(path,&info) != 0 || (info.st_mode & S_IFMT)==S_IFLNK ||
                           ((info.st_mode & S_IFMT)==S_IFREG && info.st_nlink>1) {
                            try? fm.removeItem(at:temporary);throw CocoaError(.fileWriteNoPermission)
                        }
                    }
                }
                let exact=NSRegularExpression.escapedPattern(for:root+"/projects.json.tmp.")
                let pattern="^"+exact+"[0-9]+\\."+String(repeating:"[0-9a-f]",count:8)+"$"
                // Escape the regular expression for the seatbelt string literal.
                let escaped=pattern.replacingOccurrences(of:"\\",with:"\\\\").replacingOccurrences(of:"\"",with:"\\\"")
                allow.append("(regex \""+escaped+"\")")
            }
        }
        if agent=="kimi" {
            do {
                // Official FileTokenStorage only writes its own Plan token:
                // fixed name, private directory chmod, tmp.<pid>.<8hex>,
                // fsync then rename. Never authorize other credential files.
                guard let credentials=exactDirectory(".kimi-code/credentials"),
                      let sessions=exactDirectory(".kimi-code/locks/sessions") else{throw CocoaError(.fileWriteNoPermission)}
                try checkManaged(credentials,[],"kimi-code[.]json")
                let ownCredential="(literal "+param((credentials as NSString).appendingPathComponent("kimi-code.json"))+")"
                allow.append(ownCredential)
                let temporaryCredential="kimi-code[.]json[.]tmp[.][0-9]+[.]"+String(repeating:"[0-9a-f]",count:8)
                try checkManaged(credentials,[],temporaryCredential)
                allow.append(pathRegex(credentials,temporaryCredential))
                let credentialsDir="(literal "+param(credentials)+")"
                modeOnly.append(credentialsDir);createOnly.append(credentialsDir)
                // Kimi 2.11.1 SessionLockService uses linkSync for the initial
                // claim and reclaim guard. The source and target must BOTH be
                // exact own session lock paths. Other links remain denied.
                let uuid=[8,4,4,4,12].map{String(repeating:"[0-9a-f]",count:$0)}.joined(separator:"-")
                let lock="session_"+uuid+"[.]lock"
                for leaf in [lock,lock+"[.]reclaim"] {
                    for pattern in [leaf,leaf+"[.]tmp-[0-9]+-"+uuid] {
                        try checkManaged(sessions,[],pattern)
                        let rule=pathRegex(sessions,pattern)
                        allow.append(rule);linkOnly.append(rule)
                    }
                }
            } catch {
                try? fm.removeItem(at:temporary);throw error
            }
        }
        // MiniMax 0.9.2 declares v2 its managed native runtime root, including
        // session history, SQLite, migration, caches and observability. Treat
        // that canonical scope as one contract rather than chasing filenames.
        // Keep user-managed prompt/dev/import data and unrelated CLI settings
        // out; authentication is separately bounded to the official namespace.
        var runtimeExcluded=[String]()
        if agent=="mcode" {
            do {
                guard let v2=exactDirectory(".minimax/v2"),
                      let bunny=exactDirectory(".minimax/bunny/data"),
                      let ownHome=exactDirectory(".minimax"),
                      let shims=exactDirectory(".minimax/shims") else{throw CocoaError(.fileWriteNoPermission)}
                for directory in [v2,bunny] {
                    try checkRuntimeTree(directory)
                    allow.append("(subpath "+param(directory)+")")
                }
                for relative in [".minimax/v2/prompts",".minimax/v2/plugin-dev",".minimax/v2/plugin-import"] {
                    let path=(canonicalHome as NSString).appendingPathComponent(relative)
                    runtimeExcluded.append(path)
                }
                if let parent=exactDirectory(".minimax/bunny"){createOnly.append("(literal "+param(parent)+")")}
                // Two-end file-link is required by the official publish
                // implementation for session history (including its probe).
                // Do not authorize links in the entire v2 tree.
                if let sessions=exactDirectory(".minimax/v2/sessions"){linkOnly.append("(subpath "+param(sessions)+")")}
                if let root=exactDirectory(".minimax/v2/migration/manifests") {
                    let uuid=[8,4,4,4,12].map{String(repeating:"[0-9a-f]",count:$0)}.joined(separator:"-")
                    for name in ["legacy-custom-agent-identity-reconcile-v1","legacy-agent-bootstrap-import-v1"] {
                        let leaf=name+"[.]json"
                        let staged="[.]"+leaf+"[.][0-9]+[.]"+uuid+"[.]publish"
                        let finalRule="(literal "+param((root as NSString).appendingPathComponent(name+".json"))+")"
                        linkOnly.append(finalRule);linkOnly.append(pathRegex(root,staged))
                    }
                }
                // Original CLI's own provider config and MCP runtime name
                // registry (official atomic writers). Focisive never writes
                // these itself or changes the user's route or account.
                for file in ["config.yaml","mcp-runtime-names.json"] {
                    try checkManaged(ownHome,[],NSRegularExpression.escapedPattern(for:file))
                    allow.append("(literal "+param((ownHome as NSString).appendingPathComponent(file))+")")
                    guard let lock=exactDirectory(".minimax/"+file+".lock") else{throw CocoaError(.fileWriteNoPermission)}
                    allow.append("(literal "+param(lock)+")")
                }
                let configTemp="[.]config-tmp-"+String(repeating:"[0-9a-f]",count:12)
                try checkManaged(ownHome,[],configTemp)
                allow.append(pathRegex(ownHome,configTemp))
                let mcpTemp="mcp-runtime-names[.]json[.]tmp-"+String(repeating:"[A-Za-z0-9]",count:6)
                try checkManaged(ownHome,[mcpTemp],"state[.]json")
                allow.append(pathRegex(ownHome,mcpTemp))
                allow.append(pathRegex(ownHome,mcpTemp+"/state[.]json"))
                // The shipped rm shim is maintained by the CLI. Only chmod
                // that known helper, not its executable data or adjacent files.
                try checkManaged(shims,[],"rm")
                modeOnly.append("(literal "+param((shims as NSString).appendingPathComponent("rm"))+")")
                if let path=exactDirectory(".minimax/integrations/mcode-tools/cn"){modeOnly.append("(literal "+param(path)+")")}
                // Current official OAuth refresh transaction only: fixed names
                // + private temp format, never the whole auth tree.
                let authRoot=".minimax/auth"
                let namespace=authRoot+"/prod/cn/mcode-public"
                for relative in [authRoot,authRoot+"/prod",authRoot+"/prod/cn",namespace,namespace+"/refresh"] {
                    if let dir=exactDirectory(relative) {
                        let literal="(literal "+param(dir)+")"
                        modeOnly.append(literal);createOnly.append(literal)
                    } else {throw CocoaError(.fileWriteNoPermission)}
                }
                let authTemp="[.]"+String(repeating:"[0-9a-f]",count:8)+"[.]tmp"
                for (relative,files) in [(authRoot,["auth-state"]), (namespace,["auth-state","auth"]), (namespace+"/refresh",["auth"])] {
                    guard let root=exactDirectory(relative) else{throw CocoaError(.fileWriteNoPermission)}
                    for name in files {
                        let leafPattern=name+"[.]json"+authTemp
                        try checkManaged(root,[],leafPattern)
                        allow.append(pathRegex(root,leafPattern))
                    }
                }
            } catch {
                try? fm.removeItem(at:temporary);throw error
            }
        }
        let scope=project.map{kernelPath($0.path)}
        let scopeParam=scope.map{param($0)}
        if !readOnly,let path=scopeParam {allow.append("(subpath "+path+")")}
        let historyRoots=Array(Set([kernelPath(privateRoot.path)]+ProviderReadBoundary.historyPaths(home:canonicalHome))).sorted()
        let pty=#"(regex "^/dev/(tty|ptmx|ttys[0-9]+)$")"#
        var profile="(version 1)(allow default)(deny appleevent-send)(deny file-link)(deny file-write*)(allow file-write* "+allow.joined(separator:" ").replacingOccurrences(of:"#PTY#",with:pty)+")"
        if !modeOnly.isEmpty {profile+="(allow file-write-mode "+modeOnly.joined(separator:" ")+")"}
        if !createOnly.isEmpty {profile+="(allow file-write-create "+createOnly.joined(separator:" ")+")"}
        if !linkOnly.isEmpty {profile+="(allow file-link "+linkOnly.joined(separator:" ")+")"}
        for path in runtimeExcluded {profile+="(deny file-write* file-link (subpath "+param(path)+"))"}
        if readOnly,let path=scopeParam {profile+="(deny file-write* file-link (subpath "+path+"))"}
        for history in historyRoots {
            profile+="(deny file-read-data file-write* file-link (subpath "+param(history)+"))"
        }
        // Only this app's conversation folder and this exact provided image may
        // override the history rule. Previously any selected workspace could.
        if let scope=scope,let path=scopeParam,
           scope.hasPrefix(kernelPath(privateRoot.path)+"/对话文件/") {
            profile+="(allow file-read-data"+(readOnly ? "":" file-write*")+" (subpath "+path+"))"
        }
        if let image=image {profile+="(allow file-read-data (literal "+param(kernelPath(image.path))+"))"}
        // A locally configured mcode launcher has a narrow read-only exception.
        if let wrapper=wrapper,agent=="mcode" {profile+="(allow file-read-data (subpath "+param(kernelPath(wrapper.deletingLastPathComponent().path))+"))"}
        // The credential rule comes LAST: an attachment or project overlapping a
        // known foreign provider/common credential store cannot grant access.
        // A provider-owned store can contain its own necessary auth/configuration.
        let sensitive=ProviderReadBoundary.protected(agent:agent,home:canonicalHome)
        for path in sensitive {
            profile+="(deny file-read-data file-write* file-link (subpath "+param(path)+"))"
        }
        // Agy 1.6.4 uses the standard shared macOS login Keychain for its
        // native account. Genuine usage-only verification returned "sign in"
        // when all Keychain reads were denied. Narrow literal reads of only the
        // directory itself and standard login files restored actual usage.
        // Never permit Keychain writes, other Keychain files or a symlink
        // redirected to a foreign/common credential root. The OS still owns
        // access control for individual Keychain items; not provider isolation.
        if agent=="agy" {
            let keychain=(canonicalHome as NSString).appendingPathComponent("Library/Keychains")
            let foreignOrCommon=sensitive.filter{$0 != keychain}
            if kernelPath(keychain)==keychain {
                let loginFiles=["","/login.keychain","/login.keychain-db","/login.keychain-db-wal","/login.keychain-db-shm","/login.keychain-db-journal"]
                for suffix in loginFiles {
                    let path=keychain+suffix
                    guard kernelPath(path)==path,
                          !foreignOrCommon.contains(where:{path==$0 || path.hasPrefix($0+"/") || $0.hasPrefix(path+"/")})
                    else {continue}
                    profile+="(allow file-read-data (literal "+param(path)+"))"
                }
            }
        }
        // Restrict direct use of known other CLI executables and reading their
        // actual entrypoint as a script. This is not a process/network allowlist:
        // arbitrary interpreters, alternative copies and HTTP remain possible.
        for path in Array(Set(blockedEntrypoints.filter{$0.hasPrefix("/") && !$0.utf8.contains(0)})).sorted() {
            profile+="(deny process-exec file-read-data (literal "+param(path)+"))"
        }
        arguments=args+["-p",profile]
    }
    func cleanup(){try? fm.removeItem(at:temp)}
}

private final class DispatchGroupFlag {var own=false}
final class Runner {
    var tools:LocalTools?
    private(set) var jobs=[String:Process]()
    private var timers=[String:DispatchSourceTimer]()
    var onResult: (String,Bool,String,Fields)->Void = {_,_,_,_ in}
    // Native lifecycle evidence only; no stdout or private model internals.
    var onProgress: (String,String,Int64)->Void = {_,_,_ in}
    private var lastProgress=[String:TimeInterval]()
    // Native ID leases are opt-in and remain private/in-memory. Nothing here
    // enables Codex persistence or forwards a provider conversation ID to JS.
    private let sessions=ProviderSessionRegistry()
    private var billingProofs=[String:BillingRouteProof]()

    private func progress(_ key:String,_ phase:String) {
        guard key != "!quota" else{return}
        onProgress(key,phase,Int64(Date().timeIntervalSince1970*1000))
    }
    private var cancelling=[String:String]()
    private var groups=Set<String>()
    private var drained:(()->Void)?
    private(set) var closing=false
    func stop(_ key:String,reason:String="已停止") {
        guard let job=jobs[key],cancelling[key]==nil else{return}
        timers.removeValue(forKey:key)?.cancel()
        cancelling[key]=reason
        guard job.isRunning else{return}
        let pid=job.processIdentifier
        guard pid>1 else{return}
        let group=groups.contains(key)
        if kill(group ? -pid:pid,SIGTERM)==0 {progress(key,"stopping")}
        DispatchQueue.main.asyncAfter(deadline:.now()+1) { [weak self,weak job] in
            guard let s=self,let p=job,s.jobs[key] === p,p.isRunning else{return}
            kill(group && getpgid(pid)==pid ? -pid:pid,SIGKILL)
        }
    }
    func cancelAll(){ for id in Array(jobs.keys){stop(id)} }
    func shutdown(_ finished:@escaping ()->Void) {
        closing=true
        if jobs.isEmpty {drained=nil;finished();return}
        drained=finished;cancelAll()
    }
    // Cancelling the window quit is not cancellation of already-stopping
    // subprocesses. Keep their jobs/locks until their real termination,
    // but do not leave this live window permanently rejecting new work.
    func resumeAfterCancelledShutdown() {
        drained=nil
        closing=false
    }
    private func completeQuota(_ job:Process,result:Fields,reply:(Fields)->Void) {
        let key="!quota"
        guard jobs[key]===job else{return}
        jobs.removeValue(forKey:key);groups.remove(key)
        timers.removeValue(forKey:key)?.cancel()
        let issue=cancelling.removeValue(forKey:key)
        let report:Fields
        if let issue=issue {
            if issue=="额度查询超时" {report=["error":"timeout"]}
            else if issue=="额度查询输出超过上限" {report=["error":"overflow"]}
            else {report=["error":"cancel"]}
        } else {report=result}
        // Even during a quit barrier, the renderer must see the correlated
        // terminal quota result. Quit can be cancelled by a storage failure.
        reply(report)
        if jobs.isEmpty {let callback=drained;drained=nil;callback?()}
    }
    #if TESTING
    // Host integration fixture only: track a real local OS process through
    // the same quota completion/cancel path (never substitute a provider).
    func trackLocalQuotaLifecycle(_ job:Process,reply:@escaping (Fields)->Void) throws {
        let key="!quota"
        guard !closing,jobs[key]==nil else{throw CocoaError(.fileWriteUnknown)}
        let recorded=DispatchSemaphore(value:0)
        job.terminationHandler={ [weak self] p in
            recorded.wait()
            DispatchQueue.main.async{self?.completeQuota(p,result:["error":"ended"],reply:reply)}
        }
        jobs[key]=job
        do {try job.run()}
        catch {jobs.removeValue(forKey:key);recorded.signal();throw error}
        if getpgid(job.processIdentifier)==job.processIdentifier {groups.insert(key)}
        recorded.signal()
    }
    #endif
    func run(_ key:String,_ agent:String,_ prompt:String,_ folder:URL,image:URL?=nil,readOnly:Bool=true,minutes:Int=5,model:String="",effort:String="",privateRoot:URL=support,continuity:ProviderSessionScope?=nil,expectResume:Bool=false,billingToken:String="",billingConsent:Bool=false){
        let duration=([5,30,60].contains(minutes) ? minutes : 5)*60
        let limit="\(duration-10)s"
        func reject(_ message:String){onResult(key,false,message,["started":false])}
        guard jobs[key]==nil else{return}
        guard !closing,jobs.count<6 else{reject("正在退出或已达到本机的并发上限。");return}
        guard agentIDs.contains(agent),valid(key),!prompt.isEmpty,prompt.utf8.count<90000,!prompt.utf8.contains(0) else{
            reject("这条内容过长或请求无效，请缩短再试。");return
        }
        guard model.isEmpty || cleanModel(model),effort.isEmpty || effortOptions[agent]?.contains(effort)==true else{
            reject("不支持该模型 ID 或思考强度，请调整伙伴设置。");return
        }
        guard let tools=tools, var exe=tools.entries[agent],fm.isExecutableFile(atPath:exe.path) else {
            reject("未找到可执行的 "+agent+"。请在终端确认后重新检测成员。");return
        }
        // Dispatch uses the installed CLI and its user's existing local configuration.
        // A quota read is advisory, not an admission token. Never synthesize a
        // different authentication mode or provider endpoint when it is unavailable.
        let originalEnv=ProcessInfo.processInfo.environment
        if agent=="codex",let custom=originalEnv["CODEX_HOME"],!custom.isEmpty,URL(fileURLWithPath:custom).standardizedFileURL.path != home.appendingPathComponent(".codex").path {
            reject("检测到自定义 CODEX_HOME。定焦尚未核实该独立账号路径，不会静默改用默认账号。");return
        }
        // Optional quota evidence must not gate the user's direct dispatch.
        // isolatedEnvironment below still scopes inherited variables to this CLI.
        // The custom CODEX_HOME guard above still prevents accidental identity substitution.
        var args=[String]()
        let options=(model.isEmpty ? []:["--model",model])+(effort.isEmpty ? []:["--effort",effort])
        switch agent {
        case "codex":
            args=["exec","--ephemeral","--skip-git-repo-check","-s",readOnly ? "read-only":"workspace-write",
                  "-c","approval_policy=\"never\"","-c","sandbox_workspace_write.writable_roots=[]",
                  "-c","sandbox_workspace_write.exclude_slash_tmp=true","-c","sandbox_workspace_write.network_access=false",
                  "--color","never","--json"]+options
            if let image=image {args+=["--image",image.path,"--"]}
            args.append(prompt)
        case "agy":
            args=options+["--print-timeout",limit,"--output-format","json","-p",prompt]
        case "kimi":
            args=options+["-p",prompt,"--output-format","stream-json"]
        case "mcode":
            if let fix=tools.wrapper,let node=tools.entries["node"] {
                exe=node
                args=["--preserve-symlinks","--preserve-symlinks-main",fix.path]
            }
            args += ["exec"]+options+["--timeout",limit,"--output-format","json",prompt]
        default:
            args=options+["-p",prompt,"--output-format","json","--no-session-persistence","--strict-mcp-config","--tools",readOnly ? "Read,Glob,Grep":"Read,Glob,Grep,Write,Edit"]
        }
        let job=Process()
        guard fm.isReadableFile(atPath:folder.path),(try? folder.resourceValues(forKeys:[.isDirectoryKey]).isDirectory)==true,
              folder.resolvingSymlinksInPath().standardizedFileURL.path==folder.standardizedFileURL.path else {
            reject("项目目录不可用，请检查原位置。没有改用其他文件夹。");return
        }
        if !readOnly,let issue=writableDirectoryIssue(folder){reject(issue);return}
        let isolation:LaunchIsolation
        do {
            isolation=try LaunchIsolation(agent:agent,project:folder,readOnly:readOnly,privateRoot:privateRoot,image:image,wrapper:agent=="mcode" ? tools.wrapper:nil,blockedEntrypoints:tools.blockedProviderEntrypoints(agent))
        } catch {reject("无法建立本机隔离目录，未启动伙伴。");return}
        let providerExe=exe
        let environment=isolatedEnvironment(ProcessInfo.processInfo.environment,agent:agent,paths:tools.environmentPath(agent),temp:isolation.temp)
        let launch:ProviderSessionLaunch?
        if let scope=continuity,agent=="agy" {
            guard scope.agent==agent,scope.readOnly==readOnly,
                  scope.model==model,scope.effort==effort,
                  scope.project==folder.resolvingSymlinksInPath().standardizedFileURL.path,
                  let ticket=sessions.begin(scope:scope,executable:providerExe,environment:environment,providerHome:home) else {
                isolation.cleanup()
                onResult(key,false,"原生会话预览范围无效或同一步正在执行，没有启动。",["started":false,"reason":"session","continuityMode":"native-unverified","sessionReady":false]);return
            }
            // Renderer and native must agree about the same prior observed lease.
            // A restart, expiry, config change, or lost receipt cannot silently
            // become a fresh request (nor unexpectedly reuse an old one).
            guard expectResume == (ticket.resumeID != nil) else {
                sessions.abandon(ticket);isolation.cleanup()
                onResult(key,false,"原生会话预览租约缺失、过期或与当前授权不一致，没有启动。请核对后明确选择便携续接。",["started":false,"reason":"session","continuityMode":"native-unverified","sessionReady":false]);return
            }
            launch=ticket;args=ticket.agyArguments(args)
        } else {
            guard !expectResume else {
                isolation.cleanup()
                onResult(key,false,"当前适配没有可验证的原生续接，没有启动。",["started":false,"reason":"session","continuityMode":"native-unverified","sessionReady":false]);return
            }
            launch=nil
        }
        // Codex installs its own native sandbox for model tool execution.
        // macOS cannot reliably layer this custom seatbelt policy around it.
        // Never disable Codex's native -s mode to make nesting appear to work.
        if agent != "codex" {
            args=isolation.arguments+[exe.path]+args
            exe=URL(fileURLWithPath:"/usr/bin/sandbox-exec")
        }
        let warning="CLI 输出超过上限，已停止。请缩小任务后重试。"
        let overflow={ [weak self,weak job] in
            DispatchQueue.main.async { [weak self,weak job] in
                guard let s=self,let p=job,s.jobs[key] === p else{return}
                s.stop(key,reason:warning)
            }
        }
        let activeOutput={ [weak self,weak job] in
            DispatchQueue.main.async { [weak self,weak job] in
                guard let s=self,let p=job,s.jobs[key] === p,p.isRunning,s.cancelling[key]==nil else{return}
                let now=ProcessInfo.processInfo.systemUptime
                guard now-(s.lastProgress[key] ?? -.infinity)>=1 else{return}
                s.lastProgress[key]=now;s.progress(key,"activity")
            }
        }
        let out=OutputCapture(4*1024*1024,activity:activeOutput,overflow:overflow),
            err=OutputCapture(1024*1024,activity:activeOutput,overflow:overflow)
        do {
            try out.start();try err.start()
            job.standardInput=FileHandle.nullDevice;job.standardOutput=out.pipe;job.standardError=err.pipe
            job.executableURL=exe; job.arguments=args
            job.currentDirectoryURL=folder
            job.environment=environment
            let recorded=DispatchSemaphore(value:0)
            let ownedGroup=DispatchGroupFlag()
            job.terminationHandler = { [weak self] p in
                // A group may survive the leader. Clean it before releasing a project lock.
                let pid=p.processIdentifier
                recorded.wait()
                if ownedGroup.own && pid>1 && pid != getpgrp() && kill(-pid,0)==0 {
                    kill(-pid,SIGKILL)
                }
                let stdout=out.finish(),stderr=err.finish()
                isolation.cleanup()
                let decoded=Reply.parse(stdout ?? Data(),agent)
                let text=clippedBody(decoded.body)
                let error=String(decoding:(stderr ?? Data()).suffix(4096),as:UTF8.self).trimmingCharacters(in:.whitespacesAndNewlines)
                let cliFailed=decoded.failed || p.terminationStatus != 0
                let quota=stdout != nil && stderr != nil && quotaFailure(text,error,failed:cliFailed,machineError:decoded.stats["quotaError"] as? Bool==true)
                let cliOK=stdout != nil && stderr != nil && !cliFailed && !text.isEmpty
                var msg=cliOK ? text : String(text.suffix(420))
                if !cliOK {
                    if genericCLIReplyFailure(text) || (!error.isEmpty && p.terminationStatus != 0 && !decoded.failed) {
                        msg=safeCLIExitDiagnostic(error,exitCode:p.terminationStatus)
                    }
                    if quota {msg="额度不足或被限流，已暂停。恢复后可继续。"}
                }
                let rawResult=(stdout==nil || stderr==nil) ? warning:msg
                DispatchQueue.main.async {
                    guard let s=self, s.jobs[key] === p else {return}
                    s.jobs.removeValue(forKey:key);s.groups.remove(key);s.lastProgress.removeValue(forKey:key)
                    s.timers.removeValue(forKey:key)?.cancel()
                    let reason=s.cancelling.removeValue(forKey:key)
                    var meta=decoded.stats
                    meta["started"]=true
                    let observation=launch.map {
                        s.sessions.finish($0,output:stdout,succeeded:cliOK && reason==nil,executable:providerExe,environment:environment,providerHome:home)
                    } ?? ProviderSessionObservation(mode:.portable,ready:false)
                    meta["continuityMode"]=observation.mode.rawValue
                    meta["sessionReady"]=observation.ready
                    // When a native resume was actually requested, a missing
                    // or different returned provider ID cannot be called a
                    // success or silently replayed as a fresh payable request.
                    let unverifiedResume=cliOK && reason==nil && observation.mode == .nativeUnverified
                    let ok=cliOK && !unverifiedResume
                    let result=unverifiedResume ? "原生会话预览没有得到相同会话 ID 的确认；命令可能已经执行。请先核对项目和结果，不会自动重试。\n\nCLI 返回（未经会话确认）：\n"+clippedBody(text):rawResult
                    if reason != nil {meta["reason"]="cancelled"}
                    else if quota {meta["reason"]="quota"}
                    else if unverifiedResume {meta["reason"]="session"}
                    else if !ok {meta["reason"]="cli"}
                    s.onResult(key,ok && reason==nil,reason ?? result,meta)
                    if s.jobs.isEmpty {let callback=s.drained;s.drained=nil;callback?()}
                }
            }
            jobs[key]=job
            try job.run()
            if getpgid(job.processIdentifier)==job.processIdentifier {groups.insert(key);ownedGroup.own=true}
            recorded.signal()
            progress(key,"started")
            let timer=DispatchSource.makeTimerSource(flags:.strict, queue:.main)
            timers[key]=timer
            timer.schedule(deadline:.now()+Double(duration), leeway:.milliseconds(80))
            timer.setEventHandler { [weak self,weak job] in
                guard let s=self,let active=job,s.jobs[key] === active else{return}
                s.stop(key,reason:"等了 \(duration/60) 分钟没有收到结果，请先检查进度再继续。")
            }
            timer.resume()
        } catch {
            jobs.removeValue(forKey:key);lastProgress.removeValue(forKey:key)
            if let launch=launch {sessions.abandon(launch)}
            _=out.finish();_=err.finish();isolation.cleanup()
            reject("启动失败。"+error.localizedDescription)
        }
    }
}

// Account queries share the regular cancellation/quit barrier, never the prompt path.
extension Runner {
    func queryQuota(_ agent:String,privateRoot:URL=support,reply:@escaping (Fields)->Void) {
        let key="!quota"
        guard !closing,jobs[key]==nil,jobs.count<6 else{reply(["error":"busy"]);return}
        guard agentIDs.contains(agent),agent != "codebuddy" else{reply(["error":"unsupported"]);return}
        billingProofs.removeValue(forKey:agent)
        if agent=="codex",let custom=ProcessInfo.processInfo.environment["CODEX_HOME"],!custom.isEmpty,URL(fileURLWithPath:custom).standardizedFileURL.path != home.appendingPathComponent(".codex").path {
            reply(["error":"config"]);return
        }
        guard let tools=tools, let exe=tools.entries[agent],let script=Bundle.main.url(forResource:"quota",withExtension:"py"),
              fm.isExecutableFile(atPath:"/usr/bin/python3") else{reply(["error":"missing"]);return}
        let isolation:LaunchIsolation
        do {isolation=try LaunchIsolation(agent:agent,project:nil,readOnly:true,privateRoot:privateRoot,wrapper:agent=="mcode" ? tools.wrapper:nil,blockedEntrypoints:tools.blockedProviderEntrypoints(agent))}
        catch {reply(["error":"missing"]);return}
        let job=Process()
        var args=["-IB",script.path,agent,exe.path]
        if agent=="mcode",let wrapper=tools.wrapper,let node=tools.entries["node"]{
            args=["-IB",script.path,agent,node.path,wrapper.path]
        }
        job.executableURL=URL(fileURLWithPath:"/usr/bin/sandbox-exec")
        job.arguments=isolation.arguments+["/usr/bin/python3"]+args
        var quotaEnvironment=isolatedEnvironment(ProcessInfo.processInfo.environment,agent:agent,paths:tools.environmentPath(agent),temp:isolation.temp)
        // A quota display reached through a different API/account route cannot
        // authorize an included-allowance task. Unknown/manual remains explicit.
        guard !BillingRouteBoundary.hasExplicitRoute(quotaEnvironment,agent),
              let initialRoute=BillingRouteBoundary.stamp(agent,exe:exe,environment:quotaEnvironment) else {
            isolation.cleanup();reply(["error":"config"]);return
        }
        if let version=Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String {
            quotaEnvironment["FOCISIVE_APP_VERSION"]=version
        }
        if agent=="codex" {
            let sqlite=isolation.temp.appendingPathComponent("sqlite")
            let logs=isolation.temp.appendingPathComponent("logs")
            let quotaHome=isolation.temp.appendingPathComponent("codex-home")
            do {try directory(sqlite);try directory(logs);try directory(quotaHome)}
            catch {isolation.cleanup();reply(["error":"missing"]);return}
            // Installed Codex supports a separate SQLite runtime home and
            // app-server --log-dir. Keep existing account files in original HOME,
            // where the outer policy only permits reading them.
            quotaEnvironment["CODEX_SQLITE_HOME"]=sqlite.path
            quotaEnvironment["FOCISIVE_CODEX_QUOTA_HOME"]=quotaHome.path
        }
        job.environment=quotaEnvironment
        // A quota check does not need any project or its local hooks.
        // Never auto-confirm a provider's trust prompt for this scratch folder.
        job.currentDirectoryURL=isolation.temp
        let out=OutputCapture(64*1024){ [weak self,weak job] in
            DispatchQueue.main.async {guard let s=self,let p=job,s.jobs[key]===p else{return};s.stop(key,reason:"额度查询输出超过上限")}
        }
        job.standardInput=FileHandle.nullDevice;job.standardOutput=out.pipe;job.standardError=FileHandle.nullDevice
        let recorded=DispatchSemaphore(value:0),ownedGroup=DispatchGroupFlag()
        job.terminationHandler={ [weak self] p in
            let pid=p.processIdentifier
            recorded.wait()
            if ownedGroup.own && pid>1 && pid != getpgrp() && kill(-pid,0)==0 {kill(-pid,SIGKILL)}
            let data=out.finish() ?? Data()
            isolation.cleanup()
            let result=(try? JSONSerialization.jsonObject(with:data)) as? Fields ?? ["error":"unknown"]
            DispatchQueue.main.async {
                guard let s=self else{return}
                var report=result
                if report["error"]==nil,let rows=report["rows"] as? [Fields],!rows.isEmpty,
                   BillingRouteBoundary.stamp(agent,exe:exe,environment:quotaEnvironment)==initialRoute,
                   s.cancelling[key]==nil {
                    let token=UUID().uuidString
                    s.billingProofs[agent]=BillingRouteProof(token:token,stamp:initialRoute,expires:ProcessInfo.processInfo.systemUptime+300)
                    report["binding"]=token
                } else if report["error"]==nil {
                    report=["error":"config"]
                }
                s.completeQuota(p,result:report,reply:reply)
            }
        }
        do {
            try out.start()
            jobs[key]=job
            try job.run()
            if getpgid(job.processIdentifier)==job.processIdentifier {groups.insert(key);ownedGroup.own=true}
            recorded.signal()
            let timer=DispatchSource.makeTimerSource(queue:.main)
            timers[key]=timer
            timer.schedule(deadline:.now()+23)
            timer.setEventHandler { [weak self,weak job] in
                guard let s=self,let active=job,s.jobs[key]===active else{return}
                s.stop(key,reason:"额度查询超时")
            }
            timer.resume()
        }catch {
            jobs.removeValue(forKey:key)
            _=out.finish();isolation.cleanup();reply(["error":"missing"])
        }
    }
}
