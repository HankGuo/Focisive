import AppKit
import ImageIO
import PDFKit
import Darwin

private let maxBytes = 6 * 1024 * 1024
private struct InvalidFile: LocalizedError {
    let reason:String
    init(_ reason:String){ self.reason=reason }
    var errorDescription:String? { reason }
}

extension Desk {
    // Images live outside the shared worktree. A restored message can reference only
    // a generated filename from its own conversation, never a path supplied by a model.
    func photo(_ thread:String, _ key:String) throws -> URL {
        guard valid(thread), key.range(of:#"\A[A-F0-9-]{36}\.(jpg|png)\z"#,options:.regularExpression) != nil else {
            throw InvalidFile("图片引用无效，请重新添加。")
        }
        let dir=root.appendingPathComponent("附件").appendingPathComponent(thread).standardizedFileURL
        let url=dir.appendingPathComponent(key)
        guard dir.resolvingSymlinksInPath().path==dir.path,
              url.resolvingSymlinksInPath().path==url.standardizedFileURL.path else {throw InvalidFile("图片目录异常。")}
        try directory(dir)
        guard dir.resolvingSymlinksInPath().path==dir.path,
              url.resolvingSymlinksInPath().path==url.standardizedFileURL.path else {throw InvalidFile("图片目录异常。")}
        return url
    }
    func receiveFile(_ m:[String:Any], _ thread:String) {
        guard valid(thread) else{return}
        guard fileImports.count<3,!fileImports.contains(thread) else{
            send(["op":"file","thread":thread,"error":"正在处理附件，请稍后重试。"]);return
        }
        fileImports.insert(thread)
        let finish:(URL?)->Void = { url in
            let raw=m["data"] as? String
            let lead=m["lead"] as? String
            let name=url?.lastPathComponent ?? (m["name"] as? String ?? "")
            DispatchQueue.global(qos:.userInitiated).async {
                let result:[String:Any]
                do {
                    let data:Data
                    if let url=url {
                        // Verify the *opened* file, not its earlier path metadata.
                        // Non-blocking/no-follow prevents a raced FIFO or symlink.
                        let fd=Darwin.open(url.path,O_RDONLY|O_NOFOLLOW|O_NONBLOCK)
                        guard fd>=0 else {throw InvalidFile("请选择普通文件，不能使用符号链接。")}
                        let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:true)
                        defer{try? handle.close()}
                        var info=stat()
                        guard fstat(fd,&info)==0,(info.st_mode & S_IFMT)==S_IFREG,
                              info.st_size>0,info.st_size<=maxBytes else {throw InvalidFile("请选择 6 MB 以内的普通文件。")}
                        // Bounded at the actual read, even if a file grows afterwards.
                        data=try handle.read(upToCount:maxBytes+1) ?? Data()
                    } else if let raw=raw,raw.utf8.count<=(maxBytes*4/3),let bytes=Data(base64Encoded:raw) {
                        data=bytes
                    } else {throw InvalidFile("无法读取附件，文件上限为 6 MB。")}
                    guard !data.isEmpty,data.count<=maxBytes else {throw InvalidFile("文件为空或超过 6 MB。")}
                    let item=try self.parse(data,name,thread,lead=="codex")
                    result=["op":"file","thread":thread,"item":item]
                } catch {result=["op":"file","thread":thread,"error":error.localizedDescription]}
                DispatchQueue.main.async {self.fileImports.remove(thread);self.send(result)}
            }
        }
        if m["op"] as? String=="pickFile" {
            let panel=NSOpenPanel()
            panel.canChooseDirectories=false
            panel.allowsMultipleSelection=false
            panel.prompt="添加附件"
            panel.message="每条消息可带 1 份文字或 PDF 摘录。与 Codex 单聊还可发送 PNG 或 JPG。"
            panel.beginSheetModal(for:window){ response in
                if response == .OK, let url=panel.url {finish(url)}
                else {self.fileImports.remove(thread);self.send(["op":"file","thread":thread])}
            }
        } else {finish(nil)}
    }
    private func parse(_ data:Data,_ filename:String,_ thread:String,_ canSee:Bool) throws -> [String:Any] {
        let name=String((filename as NSString).lastPathComponent.prefix(120)).components(separatedBy:.controlCharacters).joined()
        let ext=(name as NSString).pathExtension.lowercased()
        if ["png","jpg","jpeg"].contains(ext){
            guard canSee else {throw InvalidFile("原图仅支持 Codex 单聊。请切换后重新添加。")}
            guard let src=CGImageSourceCreateWithData(data as CFData,nil),
                  let type=CGImageSourceGetType(src) as String?,["public.jpeg","public.png"].contains(type),
                  CGImageSourceGetCount(src)==1,
                  let meta=CGImageSourceCopyPropertiesAtIndex(src,0,nil) as? [CFString:Any],
                  let w=meta[kCGImagePropertyPixelWidth] as? Int, let h=meta[kCGImagePropertyPixelHeight] as? Int,
                  w>0,h>0,w<=12000,h<=12000,w*h<=24000000,
                  CGImageSourceCreateImageAtIndex(src,0,nil) != nil, CGImageSourceGetStatusAtIndex(src,0) == .statusComplete else {
                throw InvalidFile("请使用完整的 JPG 或 PNG 静态图，最多 2400 万像素。")
            }
            let key=UUID().uuidString+(type=="public.png" ? ".png":".jpg")
            try data.write(to:photo(thread,key),options:.withoutOverwriting)
            return ["name":name,"image":key]
        }
        var content="", partial=false
        if ext=="pdf" {
            guard let doc=PDFDocument(data:data), !doc.isLocked,doc.allowsCopying,doc.pageCount>0,doc.pageCount<=500 else {throw InvalidFile("PDF 损坏、加密、禁止复制或超过 500 页。")}
            var pages=0,budget=4001
            while pages<min(20,doc.pageCount),budget>0 {
                if let text=doc.page(at:pages)?.string {
                    let slice=String(text.unicodeScalars.prefix(budget))
                    if slice.utf8.count<text.utf8.count{partial=true}
                    content+=slice
                    budget-=slice.unicodeScalars.count
                    if budget>0 {content+="\n";budget-=1}
                }
                pages+=1
            }
            partial=partial || pages<doc.pageCount
        } else {
            guard ["txt","md","markdown","csv","tsv","json","log","yaml","yml","xml","html","js","ts","py","swift","css","toml"].contains(ext),
                  !name.hasPrefix("."),let text=String(data:data,encoding:.utf8),!text.utf8.contains(0) else {
                throw InvalidFile("支持 UTF-8 文本、文字 PDF。Codex 单聊还支持 JPG 和 PNG。")
            }
            content=text
        }
        let clean=content.replacingOccurrences(of:"\0",with:"").trimmingCharacters(in:.whitespacesAndNewlines)
        guard !clean.isEmpty else {throw InvalidFile("未提取到文字。扫描件请转为图片后发给 Codex。")}
        let excerpt=String(clean.unicodeScalars.prefix(4000))
        return ["name":name,"text":excerpt,"partial":partial || clean.utf8.count>excerpt.utf8.count]
    }
}
