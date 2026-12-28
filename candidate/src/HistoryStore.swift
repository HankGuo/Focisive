import Foundation

// The UI sends immutable snapshots over its local WebKit bridge. Keep at most
// one queued snapshot in addition to the write in progress; encode and atomically
// replace the file off the main thread. No older write can overtake a newer one.
// A caller must flush before launching external work and at orderly quit.
final class HistoryStore {
    // Refuse corrupt containers before enabling saves or handing them to
    // WebKit. Keep unrecognised fields and allow older records without routes.
    static func decode(_ data:Data) throws -> [String:Any] {
        let invalid=CocoaError(.fileReadCorruptFile)
        guard let state=try JSONSerialization.jsonObject(with:data) as? [String:Any],
              state["members"] == nil || state["members"] is [String],
              state["libraries"] == nil || state["libraries"] is [[String:Any]],
              state["profiles"] == nil || state["profiles"] is [String:Any],
              let chats=(state["chats"] ?? []) as? [[String:Any]] else {throw invalid}
        var ids=Set<String>()
        for chat in chats {
            guard let id=chat["id"] as? String,!id.isEmpty,ids.insert(id).inserted,
                  chat["lead"] is String,let rows=chat["rows"] as? [[String:Any]] else {throw invalid}
            var seen=Set<String>()
            for row in rows {
                if let key=row["id"] as? String,!seen.insert(key).inserted {throw invalid}
                if let value=row["route"] {
                    guard let route=value as? [String:Any] else {throw invalid}
                    for field in ["targets","allowed","revoked","shareRoster","historyIds"] {
                        if let list=route[field],!(list is [String]) {throw invalid}
                    }
                }
                if let notes=row["notes"],!(notes is [[String:Any]]) {throw invalid}
            }
        }
        return state
    }

    private struct Snapshot {
        let state: [String:Any]
        let url: URL
    }
    private let queue=DispatchQueue(label:"org.focisive.history",qos:.utility)
    private let lock=NSLock()
    private var pending:Snapshot?
    private var running=false
    private var writeOK=true // accessed only on queue
    var onError: (()->Void)?

    func enqueue(_ state:[String:Any],to url:URL){
        lock.lock()
        pending=Snapshot(state:state,url:url)
        if !running {
            running=true
            queue.async { [weak self] in self?.drain() }
        }
        lock.unlock()
    }
    private func drain(){
        while true {
            lock.lock()
            guard let next=pending else {running=false;lock.unlock();return}
            pending=nil;lock.unlock()
            let success=autoreleasepool { ()->Bool in
                do {
                    try JSONSerialization.data(withJSONObject:next.state).write(to:next.url,options:.atomic)
                    return true
                } catch {return false}
            }
            if !success && writeOK {DispatchQueue.main.async { [weak self] in self?.onError?() }}
            writeOK=success
        }
    }
    /// Called only by the main/native bridge thread after its latest enqueue.
    /// Serial queue order means the newest queued revision has reached disk.
    func flush()->Bool {queue.sync {writeOK}}
}
