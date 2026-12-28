import Foundation
import Darwin
@main struct Resources {
    static let runner=Runner()
    static let dir=home.appendingPathComponent("workspace")
    static var results=[String:(Bool,String,Fields)]()
    static func check(_ b:Bool,_ s:String){if !b{print("FAIL",s);fflush(stdout);exit(1)};print("PASS",s);fflush(stdout)}
    static func awaitCondition(_ what:String,_ f:()->Bool) {
        let deadline=Date().addingTimeInterval(8)
        while !f() && Date()<deadline {_=RunLoop.current.run(mode:.default,before:Date().addingTimeInterval(0.015))}
        check(f(),what)
    }
    static func pid(_ file:String)->Int32{
        Int32(((try? String(contentsOf:dir.appendingPathComponent(file),encoding:.utf8)) ?? "0").trimmingCharacters(in:.whitespacesAndNewlines)) ?? 0
    }
    static func gone(_ file:String)->Bool {let id=pid(file);return id>1 && kill(id,0) != 0 && errno==ESRCH}
    static func fdCount()->Int {(try? fm.contentsOfDirectory(atPath:"/dev/fd").count) ?? 0}
    static func main()throws{
        try directory(dir)
        let bin=home.appendingPathComponent("bin")
        try directory(bin)
        let fix=bin.appendingPathComponent("fixture")
        let script=#"""
        #!/bin/bash
        reply() {
          printf '{"type":"item.completed","item":{"type":"agent_message","text":"%s"}}\n{"type":"turn.completed"}\n' "$1"
        }
        case "$*" in
          *parent*|*closing*|*early*)
            id=${!#}
            echo $$ > "$id.pid"
            /bin/bash -c 'trap "" TERM HUP; echo $$ > "$1.child"; exec /bin/sleep 24' _ "$id" &
            if [[ "$id" == early ]]; then while [[ ! -s early.child ]];do sleep 0.01;done;reply ok; exit 0;fi
            if [[ "$id" == closing ]]; then trap "" TERM;fi
            wait;;
          *huge*) exec /usr/bin/yes xxxxxxxxxx;;
          *noisy*) exec /usr/bin/yes xxxxxxx >&2;;
          *die*) exit 42;;
          *hold*) /bin/sleep 0.25; reply ok;;
          *args-*)
            model= effort= previous=
            for arg in "$@"; do
              [[ "$previous" == --model ]] && model="$arg"
              [[ "$previous" == --effort ]] && effort="$arg"
              previous="$arg"
            done
            text="$model|$effort"
            case "$*" in
              *args-codex*) reply "$text";;
              *args-kimi*) printf '{"role":"assistant","content":"%s"}\n{"role":"meta","type":"session.resume_hint","session_id":"fixture"}\n' "$text";;
              *args-mcode*) printf '{"type":"exec.result","status":"succeeded","schemaVersion":1,"runId":"r","sessionId":"s","turnId":"t","durationMs":1,"output":"%s"}\n' "$text";;
              *) printf '{"type":"result","result":"%s"}\n' "$text";;
            esac;;
          *jsoncase*) printf '%s\n' '{"type":"item.completed","item":{"type":"agent_message","text":"final"}}' '{"type":"turn.completed","usage":{"input_tokens":10,"cached_input_tokens":8,"output_tokens":3}}';;
          *) reply ok;;
        esac
        """#
        try script.write(to:fix,atomically:true,encoding:.utf8)
        try fm.setAttributes([.posixPermissions:0o700],ofItemAtPath:fix.path)
        for id in agentIDs {try fm.createSymbolicLink(at:bin.appendingPathComponent(id),withDestinationURL:fix)}
        runner.tools=LocalTools(terminal:bin.path,inherited:"/usr/bin:/bin",root:home,system:false)
        runner.onResult={id,ok,text,meta in
            if results[id] != nil {check(false,"only one completion for "+id)}
            results[id]=(ok,text,meta)
        }
        func call(_ id:String,_ p:String){runner.run(id,"codex",p,dir,readOnly:!["early","parent","closing"].contains(p))}
        func done(_ id:String){awaitCondition("returned "+id){results[id] != nil}}
        call("normal","jsoncase");done("normal")
        check(results["normal"]?.1=="final" && results["normal"]?.2["tokens"]==nil,"JSONL, no per-message token ledger")
        for id in agentIDs {
            let effort=id=="kimi" ? "":"high"
            runner.run(id,id,"args-"+id,dir,model:"unit-test/model",effort:effort)
            done(id)
            let args=results[id]?.1 ?? ""
            check(results[id]?.0==true && args=="unit-test/model|"+effort,"per-run arguments "+id)
        }
        runner.run("unsafe","codex","args",dir,model:"--bad")
        runner.run("effort","kimi","args",dir,effort:"high")
        check(results["unsafe"]?.0==false && results["effort"]?.0==false,"reject injected flags and unsupported effort")
        call("crash","die");done("crash")
        check(results["crash"]?.0==false,"CLI nonzero")
        for name in ["huge","noisy"] {
            call(name,name);done(name)
            check(results[name]?.0==false && results[name]?.1.contains("上限")==true,"bound "+name)
        }
        for i in 0...6 {call("held\(i)","hold")}
        check(runner.jobs.count==6 && results["held6"]?.2["started"] as? Bool==false,"native six-process cap")
        awaitCondition("no held tasks"){runner.jobs.isEmpty}
        for key in ["parent","early"] {
            call(key,key)
            awaitCondition("spawned child "+key){pid(key+".child")>1}
            if key=="parent"{runner.stop(key);runner.stop(key)}
            done(key)
            awaitCondition("no leader or stubborn grandchild "+key){gone(key+".pid") && gone(key+".child")}
            check(results[key]?.0==(key=="early"),"exit status "+key)
        }
        let baseline=fdCount()
        for i in 0..<36 {
            call("cycle\(i)","ok")
            if i%6==5 {awaitCondition("six fresh jobs through \(i+1)"){runner.jobs.isEmpty}}
        }
        check((0..<36).allSatisfy{results["cycle\($0)"]?.0==true},"36 consecutive launch/exit callbacks")
        print("FD before",baseline,"after",fdCount())
        check(fdCount()<=baseline+3,"descriptors return to baseline + 3")
        call("q","closing")
        awaitCondition("stubborn leader and descendant started"){pid("closing.child")>1}
        var closed=false
        runner.shutdown{closed=true}
        call("after","ok")
        check(!closed && results["after"]?.0==false,"quit refuses new work and waits")
        awaitCondition("drained quit"){closed && runner.jobs.isEmpty}
        awaitCondition("no leader or grandchild after quit"){gone("closing.pid") && gone("closing.child")}
        check(results["q"]?.1=="已停止","escalation after ignored TERM")
        let leftovers=try fm.contentsOfDirectory(atPath:fm.temporaryDirectory.path).filter{$0.hasPrefix("focisive-")}
        check(leftovers.isEmpty,"no temporary process output files")
    }
}
