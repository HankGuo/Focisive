import Foundation
import CryptoKit
import Darwin

// The user-facing notion of a task is not a vendor conversation. Narrow
// adapters borrow the explicit-session/capability pattern from ACP/T3 Code.
// See https://agentclientprotocol.com/protocol/v1/overview,
// https://t3.codes/docs/portable-handoffs, and the vendor headless guides.
// Never infer another provider's native session from a textual answer or use
// --last/--continue in an app with independent concurrent tasks.
enum ProviderContinuity: String {
    case portable
    case nativeNew = "native-new"
    case nativeResumed = "native-resume"
    case nativeUnverified = "native-unverified"
}

struct ProviderSessionCapabilities {
    let explicitNativeResume: Bool
    let enabled: Bool
    let eventFormat: String
    let note: String

    static func forAgent(_ agent:String)->Self {
        switch agent {
        case "agy":
            // Installed Agy 1.6.4 --help and its headless JSON contract.
            return .init(explicitNativeResume:true,enabled:true,eventFormat:"json",note:"同一运行中任务的同一步；只有观察到真实成功 conversation_id 才能尝试原生续接，不能保证供应商服务端状态。")
        case "codex":
            // Installed Codex 0.180.0 exposes an explicit session ID resume,
            // but Focisive deliberately runs it with --ephemeral.
            return .init(explicitNativeResume:true,enabled:false,eventFormat:"jsonl",note:"当前使用 --ephemeral；保持可审计的上下文续接，未启用原生会话持久化。")
        default:
            return .init(explicitNativeResume:false,enabled:false,eventFormat:"portable",note:"该适配尚未核实原生续接；使用本任务受限上下文。")
        }
    }
}

struct ProviderSessionScope: Equatable {
    fileprivate var key: String { [thread,turn,step].joined(separator:":") }
    let thread,turn,step,agent,project,model,effort,authority: String
    let readOnly: Bool

    // All IDs are Focisive-generated row identifiers, never provider IDs.
    // The authority stamp is supplied by trusted bundled JS and binds
    // recipients, share scope, role, and billing/permission decisions.
    init?(thread:String,turn:String,step:String,agent:String,project:String,readOnly:Bool,
          model:String,effort:String,authority:String) {
        let ids=[thread,turn,step]
        guard ids.allSatisfy({
            !$0.isEmpty && $0.utf8.count < 100 &&
            $0.range(of:#"\A[a-zA-Z0-9_-]+\z"#,options:.regularExpression) != nil
        }), ProviderSessionCapabilities.forAgent(agent).enabled,
        project.hasPrefix("/"), !project.utf8.contains(0),
        authority.utf8.count<=4096, !authority.isEmpty,!authority.utf8.contains(0),
        (try? JSONSerialization.jsonObject(with:Data(authority.utf8))) is [String:Any] else {return nil}
        let resolved=URL(fileURLWithPath:project).resolvingSymlinksInPath().standardizedFileURL.path
        guard resolved==project else{return nil}
        self.thread=thread; self.turn=turn; self.step=step; self.agent=agent
        self.project=project; self.readOnly=readOnly; self.model=model; self.effort=effort
        self.authority=authority
    }
}

enum ProviderSessionOutput {
    private static func nativeUUID(_ value:Any?)->UUID? {
        guard let s=value as? String, s.utf8.count==36,
              let id=UUID(uuidString:s), id.uuidString.lowercased()==s.lowercased(),
              s != "00000000-0000-0000-0000-000000000000" else{return nil}
        return id
    }

    // Parse only the provider's documented structured machine metadata, never
    // a UUID from agent_response/text_delta/result text, child handoff, or cmd.
    static func successfulID(agent:String,output:Data)->UUID? {
        guard !output.isEmpty,output.count<=4*1024*1024 else{return nil}
        if agent=="agy" {
            guard let object=(try? JSONSerialization.jsonObject(with:output)) as? [String:Any],
                  (object["status"] as? String)?.uppercased()=="SUCCESS",
                  object["response"] is String,
                  object["error"]==nil || object["error"] is NSNull || (object["error"] as? String)==""
            else{return nil}
            return nativeUUID(object["conversation_id"])
        }
        if agent=="codex" {
            var native:UUID?, count=0, complete=false, failed=false
            for row in output.split(separator:10) {
                guard let event=(try? JSONSerialization.jsonObject(with:Data(row))) as? [String:Any],
                      let type=event["type"] as? String else{return nil}
                switch type {
                case "thread.started":
                    count += 1
                    guard count==1,let id=nativeUUID(event["thread_id"]) else{return nil}
                    native=id
                case "turn.completed": complete=true
                case "turn.failed","error":failed=true
                default:break
                }
            }
            // Recognized capability only; Codex's ephemeral path is disabled below.
            return complete && !failed ? native:nil
        }
        return nil
    }
}

// This is an in-process config seal, NOT an account-identity proof. Never
// fetch/read auth files or Keychain. Metadata detects observed executable and
// provider config changes; environment already supplied to this launch is
// hashed in memory and never emitted/persisted. A keychain login swap outside
// this process is not attested, so no lease crosses app restart and TTL is short.
private enum ProviderLaunchSeal {
    static func metadata(_ path:String)->String? {
        let canonical=URL(fileURLWithPath:path).resolvingSymlinksInPath().standardizedFileURL.path
        var s=stat()
        if Darwin.lstat(canonical,&s) != 0 {
            return errno==ENOENT || errno==ENOTDIR ? "missing|"+canonical : nil
        }
        return [canonical,String(s.st_dev),String(s.st_ino),String(s.st_size),
                String(s.st_mtimespec.tv_sec),String(s.st_mtimespec.tv_nsec),
                String(s.st_ctimespec.tv_sec),String(s.st_ctimespec.tv_nsec)].joined(separator:"|")
    }
    static func stamp(scope:ProviderSessionScope, executable:URL, environment:[String:String],providerHome:URL)->Data? {
        guard scope.agent=="agy" else{return nil}
        let config = [
            ".gemini/antigravity-cli/settings.json", ".gemini/config/config.json",
            ".gemini/config/hooks.json", ".gemini/antigravity-cli/mcp_config.json"
        ].map { providerHome.appendingPathComponent($0).path }
        let local = [".agents/hooks.json",".agents/settings.json",".gemini/settings.json",".mcp.json"].map {
            URL(fileURLWithPath:scope.project).appendingPathComponent($0).path
        }
        let paths=[executable.path]+config+local
        let stamps=paths.compactMap{metadata($0)}
        guard stamps.count==paths.count else{return nil}
        // Exclude only volatile per-call TMPDIR. No values are read from disk.
        let stable=environment.filter{$0.key != "TMPDIR"}
        guard let encoded=try? JSONSerialization.data(withJSONObject:["paths":stamps,"env":stable],options:[.sortedKeys]) else{return nil}
        return Data(SHA256.hash(data:encoded))
    }
}

struct ProviderSessionLaunch {
    fileprivate let token:UUID
    fileprivate let scope:ProviderSessionScope
    fileprivate let seal:Data?
    let resumeID:UUID?
    // Insert only a validated provider-issued UUID, as a separate CLI arg.
    // Existing print/model/permissions arguments remain exactly unchanged.
    func agyArguments(_ existing:[String])->[String] {
        guard scope.agent=="agy",let id=resumeID else{return existing}
        return ["--conversation",id.uuidString.lowercased()]+existing
    }
}

struct ProviderSessionObservation {
    let mode:ProviderContinuity
    let ready:Bool
}

// Native Runner owns this object (all begin/finish calls on the main queue).
// We store only a bounded short-lived mapping from a scope to observed IDs;
// no transcript, token, API key, or provider UUID ever crosses the renderer.
final class ProviderSessionRegistry {
    private struct Lease {
        let scope:ProviderSessionScope,id:UUID,seal:Data
        let expires:TimeInterval
    }
    private var leases:[String:Lease]=[:]
    private var active:[String:UUID]=[:]
    private let ttl:TimeInterval=600
    private let maxLeases=256
    func begin(scope:ProviderSessionScope,executable:URL,environment:[String:String],providerHome:URL,
               now:TimeInterval=ProcessInfo.processInfo.systemUptime)->ProviderSessionLaunch? {
        // A second outstanding invocation for an identical step is not a
        // legitimate continuation; reject, do not run a second native session.
        guard active[scope.key]==nil else{return nil}
        leases=leases.filter{$0.value.expires>now}
        let seal=ProviderLaunchSeal.stamp(scope:scope,executable:executable,environment:environment,providerHome:providerHome)
        let prior=leases.removeValue(forKey:scope.key)
        let id:UUID?
        if let prior=prior,let seal=seal,prior.scope==scope,prior.seal==seal {id=prior.id}
        else{id=nil}
        let token=UUID()
        active[scope.key]=token
        return .init(token:token,scope:scope,seal:seal,resumeID:id)
    }

    func finish(_ launch:ProviderSessionLaunch, output:Data?, succeeded:Bool,
                executable:URL,environment:[String:String],providerHome:URL,
                now:TimeInterval=ProcessInfo.processInfo.systemUptime)->ProviderSessionObservation {
        guard active[launch.scope.key]==launch.token else {
            return .init(mode:launch.resumeID==nil ? .portable:.nativeUnverified,ready:false)
        }
        active.removeValue(forKey:launch.scope.key)
        leases.removeValue(forKey:launch.scope.key)
        let unmatched=launch.resumeID==nil ? ProviderContinuity.portable:.nativeUnverified
        guard succeeded,let output=output,
              let found=ProviderSessionOutput.successfulID(agent:launch.scope.agent,output:output),
              launch.resumeID==nil || launch.resumeID==found else {
            return .init(mode:unmatched,ready:false)
        }
        let mode:ProviderContinuity=launch.resumeID==found ? .nativeResumed:.portable
        // Do not bless a lease if an observed settings / route / executable
        // changed during the run; a later call starts portable instead.
        guard let seal=launch.seal,
              seal==ProviderLaunchSeal.stamp(scope:launch.scope,executable:executable,environment:environment,providerHome:providerHome) else {
            return .init(mode:mode,ready:false)
        }
        leases[launch.scope.key] = .init(scope:launch.scope,id:found,seal:seal,expires:now+ttl)
        if leases.count>maxLeases,let oldest=leases.min(by:{$0.value.expires<$1.value.expires})?.key {leases.removeValue(forKey:oldest)}
        return .init(mode:mode == .portable ? .nativeNew:mode,ready:true)
    }

    // Call this when a queued launch is abandoned before Process.run succeeds.
    // Failure/cancel always revokes prior native continuation for that step.
    func abandon(_ launch:ProviderSessionLaunch) {
        guard active[launch.scope.key]==launch.token else{return}
        active.removeValue(forKey:launch.scope.key)
        leases.removeValue(forKey:launch.scope.key)
    }
}
