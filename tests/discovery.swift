import Foundation
@main struct DiscoveryChecks {
    static func check(_ label:String,_ value:Bool) {
        guard value else {fatalError("FAIL "+label)}
        print("PASS "+label)
    }
    static func main() throws {
        let dir=home.appendingPathComponent("测试 目录")
        func fake(_ path:String, executable:Bool=true) throws{
            let file=dir.appendingPathComponent(path)
            try directory(file.deletingLastPathComponent())
            try Data("#!/bin/sh\nexit 0\n".utf8).write(to:file)
            if executable {try fm.setAttributes([.posixPermissions:0o700],ofItemAtPath:file.path)}
        }
        if CommandLine.arguments.contains("--local"){
            let local=LocalTools.discover()
            for id in agentIDs {
                guard let url=local.entries[id] else{print("MISS "+id);continue}
                print("FOUND "+id+" "+url.path.replacingOccurrences(of:home.path,with:"~"))
            }
            print("mcode shim",local.wrapper != nil)
            return
        }
        guard home.path.contains("/.work/discovery_"),home.path==ProcessInfo.processInfo.environment["ZDOTDIR"],!fm.fileExists(atPath:home.appendingPathComponent(".zshrc").path) else {fatalError("temporary home required")}
        try directory(dir)
        try fake("目录 一/codex")
        try fake("目录 二/codex")
        try fake("目录 一/kimi",executable:false)
        try fake(".kimi-code/bin/kimi")
        try fake(".nvm/versions/node/v9.1/bin/claude")
        try fake(".nvm/versions/node/v25.0/bin/claude")
        try fake(".nvm/versions/node/v25.0/bin/node")
        try fake(".local/bin/agy")
        try directory(dir.appendingPathComponent("目录 一/mcode"))
        try fm.createSymbolicLink(atPath:dir.path+"/目录 一/codebuddy",withDestinationPath:"absent")
        let a=dir.path+"/目录 一", b=dir.path+"/目录 二"
        let t=LocalTools(terminal:":.:\(a):\(a)",inherited:b,root:dir,system:false)
        check("terminal before inherited + Unicode and spaces",t.entries["codex"]?.path==a+"/codex")
        check("ignore relative paths and duplicates",t.paths.first==a && t.paths.filter{$0==a}.count==1)
        check("nvm numeric fallback",t.entries["claude"]?.path.contains("v25.0") == true)
        check("node path paired",t.environmentPath("claude").hasPrefix(dir.path+"/.nvm/versions/node/v25.0/bin:"))
        check("skip directory",t.entries["mcode"]==nil)
        check("skip broken symlink",t.entries["codebuddy"]==nil)
        check("skip non-executable",t.entries["kimi"]?.path.hasSuffix(".kimi-code/bin/kimi")==true)
        check("dot local",t.entries["agy"]?.path.hasSuffix(".local/bin/agy")==true)
        try fake("目录 二/codebuddy")
        try fm.createSymbolicLink(atPath:dir.path+"/目录 二/mcode",withDestinationPath:"codex")
        let t2=LocalTools(terminal:b,inherited:a,root:dir,system:false)
        check("rescan after installation",t2.entries["codebuddy"]?.path==b+"/codebuddy")
        check("terminal switches",t2.entries["codex"]?.path==b+"/codex")
        check("preserve symlink entry",t2.entries["mcode"]?.path==b+"/mcode")
        check("plain mcode without shim",t2.wrapper==nil)
        let rc=home.appendingPathComponent(".zshrc")
        try Data("echo greetings\nexport PATH='/中文 空格:/usr/bin:/bin'\n".utf8).write(to:rc)
        check("shell banner ignored",LocalTools.terminalPath("/bin/zsh")=="/中文 空格:/usr/bin:/bin")
        try Data("while true;do :;done\n".utf8).write(to:rc)
        let start=Date()
        check("bounded shell startup",LocalTools.terminalPath("/bin/zsh",limit:0.25)=="" && Date().timeIntervalSince(start)<1.5)
    }
}
