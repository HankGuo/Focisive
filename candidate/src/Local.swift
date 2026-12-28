import Foundation
import Darwin

// Resolve a fixed roster, never a command from a chat message.
// Discovery order inspired by CC Switch (farion1231/cc-switch v4.0.54).
struct LocalTools {
    let paths:[String]
    let entries:[String:URL]
    let wrapper:URL?
    static func terminalPath(_ shell:String, limit:Double = 3) -> String {
        guard ["/bin/zsh","/bin/bash"].contains(shell) else {return ""}
        let p=Process(), out=Pipe(), end=DispatchSemaphore(value:0)
        p.executableURL=URL(fileURLWithPath:shell)
        p.currentDirectoryURL=home
        p.arguments=["-ilc",#"printf '\nZC_PATH=%s\n' "$PATH""#]
        p.standardInput=FileHandle.nullDevice
        p.standardOutput=out
        p.standardError=FileHandle.nullDevice
        p.terminationHandler={ _ in end.signal() }
        defer {try? out.fileHandleForReading.close()}
        do { try p.run() } catch {return ""}
        guard end.wait(timeout:.now()+limit) == .success else {
            if p.isRunning { kill(p.processIdentifier,SIGKILL) }
            return ""
        }
        // Do not wait for EOF from a background process launched by .zshrc.
        let fd=out.fileHandleForReading.fileDescriptor
        guard fcntl(fd,F_SETFL,O_NONBLOCK) != -1 else {return ""}
        var buffer=[UInt8](repeating:0,count:65536)
        let n=read(fd,&buffer,buffer.count)
        guard n>0,let row=String(decoding:buffer[..<n],as:UTF8.self).split(separator:"\n").last(where:{$0.hasPrefix("ZC_PATH=")}) else{return ""}
        return String(row.dropFirst(8))
    }
    static func discover()->LocalTools {
        let env=ProcessInfo.processInfo.environment
        // Discovery must not re-execute .zshrc/.zprofile or other arbitrary
        // login-shell scripts. Use the app's PATH plus known install directories.
        return LocalTools(terminal:"", inherited:env["PATH"] ?? "", root:home)
    }
    init(terminal:String,inherited:String,root:URL,system:Bool=true){
        let nvm=root.appendingPathComponent(".nvm/versions/node")
        let versions=((try? fm.contentsOfDirectory(atPath:nvm.path)) ?? [])
            .filter{$0.hasPrefix("v")}.sorted{$0.compare($1,options:.numeric) == .orderedDescending}
        var dirs=(terminal+":"+inherited).split(separator:":").map(String.init)
        dirs += [".local/bin",".kimi-code/bin",".gemini/antigravity-cli/bin",".minimax/bin",".codebuddy/bin",".volta/bin",".npm-global/bin",".bun/bin"].map{root.appendingPathComponent($0).path}
        if system {dirs += ["/opt/homebrew/bin","/usr/local/bin","/usr/bin","/bin","/usr/sbin","/sbin"]}
        dirs += versions.map{nvm.appendingPathComponent($0+"/bin").path}
        var seen=Set<String>()
        let clean=dirs.filter{$0.hasPrefix("/") && !$0.contains(":") && seen.insert($0).inserted}
        paths=clean
        var found=[String:URL]()
        for tool in agentIDs+["node"] {
            for dir in clean {
                let url=URL(fileURLWithPath:dir).appendingPathComponent(tool)
                if fm.isExecutableFile(atPath:url.path),
                   (try? url.resolvingSymlinksInPath().resourceValues(forKeys:[.isRegularFileKey]).isRegularFile)==true {
                    found[tool]=url;break
                }
            }
        }
        entries=found
        // Recognize a previously configured local mcode launcher only if it
        // resolves to the executable already selected by PATH. No shim is
        // installed/copied and no legacy chat data is read.
        let launchers = ["Library/Application Support/Focisive/Runtime/mcode/cli.js",
                         "Library/Application Support/在场/Runtime/mcode/cli.js"]
        if let active=found["mcode"], found["node"] != nil {
            wrapper=launchers.map{root.appendingPathComponent($0)}.first{
                fm.fileExists(atPath:$0.path) &&
                active.resolvingSymlinksInPath().path == $0.resolvingSymlinksInPath().path
            }
        } else {wrapper=nil}
    }
    // Deny all distinct, discovered entrypoint files of other provider CLIs,
    // including extra PATH occurrences. A shared interpreter and the current
    // executable itself must remain usable; aliases that resolve to them are
    // not an OS-level executable identity boundary.
    func blockedProviderEntrypoints(_ agent:String)->[String] {
        let interpreters=["node","python","python3","sh","bash","zsh","env","bun","deno","ruby","perl"]
        var shared=Set([entries[agent],entries["node"]].compactMap{$0}.map{kernelPath($0.path)})
        if agent=="mcode",let wrapper=wrapper {shared.insert(kernelPath(wrapper.path))}
        for path in ["/bin/sh","/bin/bash","/bin/zsh","/usr/bin/env","/usr/bin/python3","/usr/bin/ruby","/usr/bin/perl"] {
            shared.insert(kernelPath(path))
        }
        for path in paths {
            for name in interpreters {
                let candidate=(path as NSString).appendingPathComponent(name)
                if fm.isExecutableFile(atPath:candidate) {shared.insert(kernelPath(candidate))}
            }
        }
        var denied=Set<String>()
        for other in agentIDs where other != agent {
            for path in paths {
                let candidate=(path as NSString).appendingPathComponent(other)
                guard fm.isExecutableFile(atPath:candidate) else{continue}
                let resolved=kernelPath(candidate)
                guard !shared.contains(resolved) else{continue}
                denied.insert(candidate);denied.insert(resolved)
            }
        }
        return denied.sorted()
    }
    func environmentPath(_ agent:String)->String {
        guard let dir=entries[agent]?.deletingLastPathComponent().path else{return paths.joined(separator:":")}
        return ([dir]+paths.filter{$0 != dir}).joined(separator:":")
    }
}


// Only non-secret model and effort fields cross the bridge. No clients are
// started for discovery of preferences. These hints are not a billing source.
func modelHints(_ root:URL,_ agents:[String])->[String:Fields] {
    func file(_ path:String)->Data {
        let u=root.appendingPathComponent(path)
        guard (try? u.resourceValues(forKeys:[.isRegularFileKey]).isRegularFile)==true,
              let h=try? FileHandle(forReadingFrom:u) else{return Data()}
        defer{try? h.close()}
        return (try? h.read(upToCount:4*1024*1024)) ?? Data()
    }
    func json(_ path:String)->Fields {(try? JSONSerialization.jsonObject(with:file(path))) as? Fields ?? [:]}
    func config(_ path:String)->[String] {String(decoding:file(path),as:UTF8.self).components(separatedBy:.newlines)}
    func setting(_ lines:[String],_ key:String)->String {
        for row in lines {
            let pair=row.split(maxSplits:1,omittingEmptySubsequences:false,whereSeparator:{$0=="=" || $0==":"})
            if pair.count==2 && pair[0].trimmingCharacters(in:.whitespaces)==key {
                return pair[1].prefix(while:{$0 != "#"}).trimmingCharacters(in:CharacterSet(charactersIn:" \t\"'"))
            }
        }
        return ""
    }
    var result=[String:Fields]()
    for id in agents {
        var model="",effort="",choices=[String](),levels=[String:[String]]()
        switch id {
        case "codex":
            let rows=Array(config(".codex/config.toml").prefix(while:{!$0.hasPrefix("[")}))
            model=setting(rows,"model");effort=setting(rows,"model_reasoning_effort")
            for entry in json(".codex/models_cache.json")["models"] as? [Fields] ?? [] {
                guard entry["visibility"] as? String=="list",let name=entry["slug"] as? String,cleanModel(name) else{continue}
                choices.append(name)
                levels[name]=(entry["supported_reasoning_levels"] as? [Fields] ?? []).compactMap{$0["effort"] as? String}.filter{effortOptions[id]?.contains($0)==true}
            }
        case "kimi":
            let rows=config(".kimi-code/config.toml")
            model=setting(Array(rows.prefix(while:{!$0.hasPrefix("[")})),"default_model")
            if let start=rows.firstIndex(of:"[thinking]"){
                effort=setting(Array(rows.dropFirst(start+1).prefix(while:{!$0.hasPrefix("[")})),"effort")
            }
            choices=rows.filter{$0.hasPrefix("[models.") && $0.hasSuffix("]")}.map{String($0.dropFirst(8).dropLast()).trimmingCharacters(in:CharacterSet(charactersIn:"\"'"))}
        case "mcode":
            let rows=config(".minimax/config.yaml")
            model=setting(rows.filter{!$0.hasPrefix(" ")},"defaultModel")
            if let start=rows.firstIndex(of:"defaultModelThinking:") {
                effort=setting(Array(rows.dropFirst(start+1).prefix(while:{$0.hasPrefix("  ")})),"effort")
            }
            var provider="",catalog=false,inProviders=false
            for row in rows where !row.isEmpty {
                let key=row.trimmingCharacters(in:.whitespaces)
                if !row.hasPrefix(" ") {inProviders=key=="provider:";catalog=false;continue}
                if !inProviders {continue}
                if !row.hasPrefix("    "){provider=String(key.dropLast());catalog=false}
                else if !row.hasPrefix("      ") {catalog=key=="models:"}
                else if catalog && !row.hasPrefix("       ") && key.hasSuffix(":") && cleanModel(provider) {
                    choices.append(provider+"/"+String(key.dropLast()))
                }
            }
        case "agy":
            let settings=json(".gemini/antigravity-cli/settings.json")
            model=settings["model"] as? String ?? ""
            effort=settings["effort"] as? String ?? ""
            for e in effortOptions[id] ?? [] where model.lowercased().hasSuffix("("+e+")") {
                if effort.isEmpty {effort=e}
            }
        case "claude":
            let settings=json(".claude/settings.json")
            let env=settings["env"] as? Fields ?? [:]
            model=settings["model"] as? String ?? env["ANTHROPIC_MODEL"] as? String ?? ""
            effort=settings["effortLevel"] as? String ?? ""
            choices=["OPUS","SONNET","HAIKU","FABLE"].compactMap{env["ANTHROPIC_DEFAULT_"+$0+"_MODEL"] as? String}
        case "codebuddy":
            let settings=json(".codebuddy/settings.json")
            model=settings["model"] as? String ?? "";effort=settings["reasoningEffort"] as? String ?? ""
            choices=((try? JSONSerialization.jsonObject(with:file(".codebuddy/models.json"))) as? [Fields] ?? []).compactMap{
                guard let name=$0["id"] as? String else{return nil}
                return name.hasPrefix("custom-local:") ? name:"custom-local:"+name
            }
        default:continue
        }
        if !cleanModel(model) && !(id=="agy" && model.range(of:#"\A[A-Za-z0-9 ()_.+-]{1,80}\z"#,options:.regularExpression) != nil){model=""}
        if !(effortOptions[id] ?? ["low","medium","high","max"]).contains(effort){effort=""}
        result[id]=["model":model,"effort":effort,"choices":Array(([model]+choices).filter(cleanModel).prefix(80)),"levels":levels,"efforts":effortOptions[id] ?? []]
    }
    return result
}
