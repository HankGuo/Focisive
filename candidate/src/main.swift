import AppKit
import WebKit
import CoreFoundation

let app=NSApplication.shared
final class Desk: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    let runner=Runner()
    let historyStore=HistoryStore()
    private var historyLoaded=false
    private var quitting=false
    private var quitGeneration=0
    func flushHistoryForRun(_ id:String)->Bool {
        guard !quitting,historyLoaded,historyStore.flush() else {
            runner.onResult(id,false,quitting ? "应用正在退出，未启动命令。":"本地记录尚未可靠保存，未启动命令。请排查存储后再试。",["started":false,"reason":"storage"])
            return false
        }
        return true
    }
    var window:NSWindow!
    var web:WKWebView!
    var root=support
    var projects=[String:String]()
    var allowed=Set<String>()
    var scanning=false
    var fileImports=Set<String>()
    func scan(){
        guard !scanning else{return}
        scanning=true
        DispatchQueue.global(qos:.userInitiated).async {
            let tools=LocalTools.discover()
            let hints=modelHints(home,Array(tools.entries.keys))
            DispatchQueue.main.async {
                self.scanning=false
                self.runner.tools=tools
                self.send(["op":"members","hints":hints,"entries":tools.entries.filter{agentIDs.contains($0.key)}.mapValues{$0.path}])
            }
        }
    }
    func bind(_ thread:String,_ url:URL) {
        guard projects[thread]==nil else{return}
        let path=url.resolvingSymlinksInPath().standardizedFileURL.path
        projects[thread]=path
        send(["op":"project","thread":thread,"path":path])
    }
    // A selected workspace is a real canonical project, never the entire home,
    // app-private storage, or a CLI's own account/configuration directory.
    func approvedDirectory(_ path:String)->URL? {
        guard path.hasPrefix("/"), !path.utf8.contains(0) else{return nil}
        let url=URL(fileURLWithPath:path).standardizedFileURL
        guard url.path==path,url.resolvingSymlinksInPath().path==path,
              fm.isReadableFile(atPath:path),
              (try? url.resourceValues(forKeys:[.isDirectoryKey]).isDirectory)==true else{return nil}
        let personal=home.resolvingSymlinksInPath().path
        let privateRoots = [kernelPath(root.path)] + ProviderReadBoundary.historyPaths(home:kernelPath(personal))
            + ProviderReadBoundary.protected(agent:nil,home:kernelPath(personal))
        let comparison=kernelPath(path)
        if path=="/" || path==personal || personal.hasPrefix(path+"/") ||
            privateRoots.contains(where:{comparison==$0 || comparison.hasPrefix($0+"/") || $0.hasPrefix(comparison+"/")}) {return nil}
        if ["/System","/Library","/Applications","/usr","/bin","/sbin","/dev","/etc","/private/etc","/private/var/db"].contains(where:{path==$0 || path.hasPrefix($0+"/")}) {return nil}
        return url
    }
    func chooseDirectory(_ raw:String) {
        let expanded=(raw as NSString).expandingTildeInPath
        guard expanded.hasPrefix("/"),!raw.utf8.contains(0) else{
            send(["op":"badPath","text":"请使用绝对路径，或以 ~/ 开头。"]);return
        }
        let url=URL(fileURLWithPath:expanded).resolvingSymlinksInPath().standardizedFileURL
        let path=url.path
        guard approvedDirectory(path) != nil else{
            send(["op":"badPath","text":"请选择已有且可读的项目目录，不能使用系统、整个个人目录或应用私有目录。"]);return
        }
        allowed.insert(path)
        send(["op":"library","path":path])
    }
    func selectProject() {
        NSApp.activate(ignoringOtherApps:true)
        window.makeKeyAndOrderFront(nil)
        let panel=NSOpenPanel()
        panel.canChooseFiles=false
        panel.resolvesAliases=true
        panel.canChooseDirectories=true
        panel.allowsMultipleSelection=false
        panel.prompt="选择目录"
        panel.message="选择伙伴共用的项目目录。你可以在设置中切回原空间。"
        panel.beginSheetModal(for:window) { result in
            if result == .OK,let url=panel.url {
                self.chooseDirectory(url.path)
            }
        }
    }
    func workspace(_ thread:String, _ expected:String?) throws -> URL {
        if valid(thread),let path=expected,projects[thread]==nil,allowed.contains(path),approvedDirectory(path) != nil {projects[thread]=path}
        guard valid(thread),projects[thread]==expected else {throw CocoaError(.fileReadUnknown)}
        if let path=projects[thread] {
            guard let dir=approvedDirectory(path) else{throw CocoaError(.fileReadNoSuchFile)}
            return dir
        }
        let dir=root.appendingPathComponent("对话文件").appendingPathComponent(thread).standardizedFileURL
        guard dir.resolvingSymlinksInPath().path==dir.path else{throw CocoaError(.fileReadUnknown)}
        try directory(dir)
        guard dir.resolvingSymlinksInPath().path==dir.path else{throw CocoaError(.fileReadUnknown)}
        return dir
    }
    var test=false
    var history:URL {root.appendingPathComponent("聊天记录.json")}
    func inspect(_ folder:URL) {
        DispatchQueue.global(qos:.userInitiated).async {
            let proc=Process(),file=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            defer{try? fm.removeItem(at:file)}
            var summary="没有可用的 Git 仓库。请从文件夹检查当前产物。"
            do {
                try Data().write(to:file,options:.withoutOverwriting)
                let handle=try FileHandle(forWritingTo:file)
                defer{try? handle.close()}
                proc.currentDirectoryURL=folder
                proc.executableURL=URL(fileURLWithPath:"/usr/bin/git")
                proc.arguments=["--no-optional-locks","-c","core.fsmonitor=false","-c","core.quotePath=false","status","--porcelain=v1","--untracked-files=normal","--ignore-submodules=all","--","."]
                proc.standardOutput=handle;proc.standardError=FileHandle.nullDevice;proc.standardInput=FileHandle.nullDevice
                let end=DispatchSemaphore(value:0)
                proc.terminationHandler={_ in end.signal()}
                try proc.run()
                if end.wait(timeout:.now()+5) == .timedOut {proc.terminate();summary="检查超时，请直接打开文件夹核对。"}
                else if proc.terminationStatus==0 {
                    let text=line(file)
                    summary=text.isEmpty ? "Git 未检测到改动。" : String(text.prefix(9000))+(text.count>9000 ? "…（已截断）":"")
                }
            }catch {}
            let value=summary
            DispatchQueue.main.async{self.send(["op":"changes","text":value,"path":folder.path])}
        }
    }
    func send(_ body:[String:Any]) {
        guard let data=try? JSONSerialization.data(withJSONObject:body),
              let s=String(data:data,encoding:.utf8) else{return}
        web.evaluateJavaScript("window.receive(\(s))"){ _,error in
            if let error=error {NSLog("UI %@",error.localizedDescription)}
        }
    }
    func applicationDidFinishLaunching(_ notification:Notification){
        historyStore.onError={ [weak self] in self?.send(["op":"error","text":"保存失败，未写入最新记录。退出前请先保留需要的内容。"])}
        #if TESTING
        test=true;root=Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("dev-state")
        #endif
        #if !TESTING
        if let identifier=Bundle.main.bundleIdentifier,
           let previous=NSRunningApplication.runningApplications(withBundleIdentifier:identifier).first(where:{$0.processIdentifier != ProcessInfo.processInfo.processIdentifier && !$0.isTerminated}) {
            let alert=NSAlert()
            alert.messageText="另一个定焦窗口已打开"
            alert.informativeText="同一应用已有窗口打开。请返回原窗口，以免同时写入本地记录。"
            alert.addButton(withTitle:"返回原窗口")
            alert.runModal()
            previous.activate(options:[])
            app.terminate(nil);return
        }
        #endif
        do {try directory(root)} catch {NSApp.presentError(error);app.terminate(nil);return}
        let menu=NSMenu()
        func sub(_ label:String,_ items:[(String,String,String)]) {
            let child=NSMenu(title:label)
            menu.addItem(withTitle:label,action:nil,keyEquivalent:"").submenu=child
            for (title,selector,key) in items {
                child.addItem(withTitle:title,action:Selector(selector),keyEquivalent:key)
            }
        }
        sub("定焦 Focisive",[("隐藏定焦","hide:","h"),("退出定焦","terminate:","q")])
        sub("对话",[("协作设置…","preferences:",","),("关闭窗口","performClose:","w")])
        sub("编辑",[("撤销","undo:","z"),("重做","redo:","Z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")])
        sub("窗口",[("最小化","performMiniaturize:","m"),("缩放","performZoom:","")])
        app.mainMenu=menu
        let conf=WKWebViewConfiguration()
        conf.userContentController.add(self,name:"desk")
        conf.websiteDataStore = .nonPersistent()
        web=WKWebView(frame:.zero, configuration:conf)
        web.navigationDelegate=self
        let frame=NSRect(x:0,y:0,width:1090,height:735)
        window=NSWindow(contentRect:frame,styleMask:[.titled,.resizable,.closable,.miniaturizable],backing:.buffered,defer:false)
        let buildVersion=Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? ""
        window.title="定焦 · Focisive"+(buildVersion.isEmpty ? "":" "+buildVersion)
        window.titlebarAppearsTransparent=true; window.minSize=NSSize(width:790,height:585)
        window.contentView=web;window.center()
        if !test {window.setFrameAutosaveName("FocisiveMain")}
        window.isReleasedWhenClosed=false;window.delegate=self
        runner.onResult={ [weak self] key,ok,text,meta in self?.send(["op":"result","id":key,"ok":ok,"text":text,"actual":meta["actual"] as? String ?? "","reason":meta["reason"] as? String ?? "","started":meta["started"] as? Bool ?? true,"continuityMode":meta["continuityMode"] as? String ?? "portable","sessionReady":meta["sessionReady"] as? Bool ?? false]) }
        runner.onProgress={ [weak self] key,phase,at in self?.send(["op":"progress","id":key,"phase":phase,"at":at]) }

        guard let folder=Bundle.main.resourceURL else {app.terminate(nil);return}
        web.loadFileURL(folder.appendingPathComponent("index.html"),allowingReadAccessTo:folder)
        if !test {
            window.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true)
        } else {window.orderBack(nil)}
    }
    func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        let bundled=Bundle.main.resourceURL?.appendingPathComponent("index.html").resolvingSymlinksInPath()
        let requested=navigationAction.request.url?.isFileURL==true ? navigationAction.request.url?.resolvingSymlinksInPath() : nil
        decisionHandler(requested != nil && requested==bundled && navigationAction.navigationType != .linkActivated ? .allow : .cancel)
    }
    @objc func preferences(_ sender:Any?){send(["op":"settings"])}
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {
        // The early duplicate-instance/error path has no loaded WebKit history.
        if !historyLoaded && runner.jobs.isEmpty {return .terminateNow}
        if quitting {return .terminateLater}
        quitting=true;quitGeneration+=1
        let generation=quitGeneration
        let prepare={ [weak self] in
            DispatchQueue.main.async {self?.requestQuitSnapshot(generation)}
        }
        // Close admission even when idle: WebKit may send a queued quota
        // or task while the final history snapshot is being acknowledged.
        runner.shutdown(prepare)
        return .terminateLater
    }
    private func requestQuitSnapshot(_ generation:Int){
        guard quitting,quitGeneration==generation else{return}
        // Send an explicit final snapshot including any pending debounce/draft,
        // then the same ordered bridge reports readiness. Do not quit merely
        // because JavaScript evaluation completed before the save reached us.
        web.evaluateJavaScript("if(typeof save==='function')save();window.webkit.messageHandlers.desk.postMessage({op:'quitReady',generation:\(generation)});") { [weak self] _,error in
            if error != nil {self?.cancelQuit(generation)}
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+3){ [weak self] in self?.cancelQuit(generation) }
    }
    private func cancelQuit(_ generation:Int){
        guard quitting,quitGeneration==generation else{return}
        quitting=false
        runner.resumeAfterCancelledShutdown()
        send(["op":"error","text":"暂未确认聊天记录完整写入，窗口已保留，请重试退出。"])
        NSApp.reply(toApplicationShouldTerminate:false)
    }
    private func completeQuit(_ generation:Int){
        guard quitting,quitGeneration==generation else{return}
        guard historyStore.flush() else {cancelQuit(generation);return}
        quitting=false
        NSApp.reply(toApplicationShouldTerminate:true)
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame,
              let page=message.frameInfo.request.url, page.isFileURL,
              page.resolvingSymlinksInPath()==Bundle.main.resourceURL?.appendingPathComponent("index.html").resolvingSymlinksInPath(),
              let m=message.body as? [String:Any],let op=m["op"] as? String else{return}
        let id=m["id"] as? String ?? ""
        let thread=m["thread"] as? String ?? ""
        let expected=m["project"] as? String
        switch op {
        case "scan": scan()
        case "quota":
            if let agent=m["agent"] as? String,valid(id),agentIDs.contains(agent){
                runner.queryQuota(agent,privateRoot:root) { [weak self] report in
                    self?.send(["op":"quota","agent":agent,"id":id,"report":report])
                }
            }
        case "creditPage":
            if let address=URL(string:"https://www.codebuddy.cn/profile/"){NSWorkspace.shared.open(address)}
        case "checkPath":
            if let value=m["path"] as? String {chooseDirectory(value)}
        case "select": selectProject()
        case "pickFile","fileData":receiveFile(m,thread)
        case "discardImage":
            if let key=m["key"] as? String,let url=try? photo(thread,key) {try? fm.removeItem(at:url)}
        case "load":
            var state:[String:Any]=[:]
            do {
                guard historyStore.flush() else {throw CocoaError(.fileWriteUnknown)}
                historyLoaded=false
                if fm.fileExists(atPath:history.path) {
                    let data=try Data(contentsOf:history)
                    guard let decoded=try JSONSerialization.jsonObject(with:data) as? [String:Any] else{throw CocoaError(.fileReadCorruptFile)}
                    state=decoded
                }
                for chat in state["chats"] as? [[String:Any]] ?? [] {
                    if let key=chat["id"] as? String,valid(key),let path=chat["project"] as? String,let approved=approvedDirectory(path) { projects[key]=approved.path;allowed.insert(approved.path) }
                }
                for lib in state["libraries"] as? [[String:Any]] ?? [] {
                    if let path=lib["path"] as? String,let approved=approvedDirectory(path) {allowed.insert(approved.path)}
                }
                let hasMembers=(state["members"] as? [String])?.contains(where:agentIDs.contains) ?? false
                historyLoaded=true
                send(["op":"init","state":state,"scanning":hasMembers,"waitForExit":true])
                if hasMembers {scan()}
            } catch {send(["op":"fatal","text":"本机聊天记录未能读取，已停止写入，避免覆盖。"])}
        case "save":
            guard historyLoaded,let state=m["state"] as? [String:Any] else{return}
            historyStore.enqueue(state,to:history)
        case "quitReady":
            if let generation=m["generation"] as? Int {completeQuit(generation)}
        case "run":
            guard valid(id),valid(thread),let agent=m["agent"] as? String,let prompt=m["prompt"] as? String,
                  let permission=m["readOnly"] as? NSNumber,CFGetTypeID(permission)==CFBooleanGetTypeID() else{
                if valid(id){runner.onResult(id,false,"请求权限不明确或参数无效；没有启动任何伙伴。",["started":false])}
                return
            }
            let readOnly=permission.boolValue
            do {
                    var image:URL?
                    if let key=m["image"] as? String {
                        let url=try? photo(thread,key)
                        guard agent=="codex",let url=url,fm.isReadableFile(atPath:url.path),
                              (try? url.resourceValues(forKeys:[.isRegularFileKey]).isRegularFile)==true else {
                            runner.onResult(id,false,"原图不可用。请重新添加后发送。",["started":false]);return
                        }
                        image=url
                    }
                    let folder=try workspace(thread,expected)
                    let model=m["model"] as? String ?? "",effort=m["effort"] as? String ?? ""
                    var continuity:ProviderSessionScope?
                    var expectResume=false
                    if agent=="agy",let raw=m["continuity"] {
                        guard let spec=raw as? Fields,
                              let opt=spec["enabled"] as? NSNumber,CFGetTypeID(opt)==CFBooleanGetTypeID() else {
                            runner.onResult(id,false,"原生会话预览权限不明确，没有启动。",["started":false]);return
                        }
                        if opt.boolValue {
                            guard let turn=spec["turn"] as? String,let step=spec["step"] as? String,
                                  let authority=spec["authority"] as? String,
                                  let expectedLease=spec["expectResume"] as? NSNumber,CFGetTypeID(expectedLease)==CFBooleanGetTypeID(),
                                  let scope=ProviderSessionScope(thread:thread,turn:turn,step:step,agent:agent,project:folder.resolvingSymlinksInPath().standardizedFileURL.path,readOnly:readOnly,model:model,effort:effort,authority:authority) else {
                                runner.onResult(id,false,"原生会话预览范围有误，没有启动。",["started":false,"reason":"session","continuityMode":"native-unverified","sessionReady":false]);return
                            }
                            continuity=scope;expectResume=expectedLease.boolValue
                        }
                    }
                    guard flushHistoryForRun(id) else{return}
                    let explicitBilling=m["billingConsent"] as? NSNumber
                    let billingConsent=explicitBilling.map{CFGetTypeID($0)==CFBooleanGetTypeID() && $0.boolValue} ?? false
                    runner.run(id,agent,prompt,folder,image:image,readOnly:readOnly,minutes:m["minutes"] as? Int ?? 5,model:model,effort:effort,privateRoot:root,continuity:continuity,expectResume:expectResume,billingToken:m["billingToken"] as? String ?? "",billingConsent:billingConsent)
            } catch {runner.onResult(id,false,"项目目录不可用，请检查原位置。没有改用其他文件夹。",["started":false])}
        case "inspect":
            do {
                let folder=try workspace(thread,expected)
                self.inspect(folder)
            } catch {send(["op":"error","text":"目录不可用"])}
        case "stop":runner.stop(id)
        case "copy":
            if let text=m["text"] as? String {NSPasteboard.general.clearContents();NSPasteboard.general.setString(text,forType:.string)}
        case "folder":
            guard valid(thread) else{return}
            do{ NSWorkspace.shared.open(try workspace(thread,expected)) }catch{send(["op":"error","text":"无法打开对话文件夹。"])}
        #if TESTING
        case "testBind":
            guard valid(thread),let name=m["name"] as? String,["项目 A","项目 B","缺失"].contains(name) else{return}
            bind(thread,home.appendingPathComponent(name))
        case "shot":
            guard valid(id) else{return}
            let config=WKSnapshotConfiguration()
            config.snapshotWidth=1090
            web.takeSnapshot(with:config){ image,err in
                guard let data=image?.tiffRepresentation,let png=NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:]) else {return}
                try? png.write(to:self.root.deletingLastPathComponent().appendingPathComponent("proof/"+id+".png"))
            }
        case "test":
            let report = root.deletingLastPathComponent().appendingPathComponent("finder.log")
            var log = (try? String(contentsOf:report,encoding:.utf8)) ?? ""
            log += (m["text"] as? String ?? "")+"\n"
            try? log.write(to:report,atomically:true,encoding:.utf8)
            print(m["text"] ?? "");fflush(stdout)
            if (m["done"] as? Bool) == true {app.terminate(nil)}
        #endif
        default:break
        }
    }
}
let delegate=Desk()
app.setActivationPolicy(.regular)
app.delegate=delegate
app.run()

