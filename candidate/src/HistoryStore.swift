import Foundation

// The UI sends immutable snapshots over its local WebKit bridge. Keep at most
// one queued snapshot in addition to the write in progress; encode and atomically
// replace the file off the main thread. No older write can overtake a newer one.
// A caller must flush before launching external work and at orderly quit.
final class HistoryStore {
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
