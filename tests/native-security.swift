import Foundation
import Darwin
let base = URL(fileURLWithPath:CommandLine.arguments[1]).resolvingSymlinksInPath()
let project=base.appendingPathComponent("project")
let elsewhere=base.appendingPathComponent("outside")
let secret=base.appendingPathComponent("private")
let provider=base.appendingPathComponent("provider")
let cache=provider.appendingPathComponent(".gemini/cache")
let other=provider.appendingPathComponent(".claude/debug")
for u in [project,elsewhere,secret,cache,other] {try directory(u)}
let privateFile=secret.appendingPathComponent("chat.txt"), image=secret.appendingPathComponent("allowed.png")
let external=elsewhere.appendingPathComponent("external.txt")
for (u,t) in [(privateFile,"private synthetic"),(image,"image synthetic"),(external,"original synthetic")] {try Data(t.utf8).write(to:u)}
try fm.createSymbolicLink(at:project.appendingPathComponent("escape"),withDestinationURL:elsewhere)
let hardalias=project.appendingPathComponent("hardalias")
try fm.linkItem(at:external,to:hardalias)
let w=try LaunchIsolation(agent:"agy",project:project,readOnly:false,privateRoot:secret,image:image,providerHome:provider)
let ro=try LaunchIsolation(agent:"agy",project:project,readOnly:true,privateRoot:secret,providerHome:provider)
let nested=try LaunchIsolation(agent:"agy",project:cache,readOnly:true,privateRoot:secret,providerHome:provider)
let inside=secret.appendingPathComponent("对话文件/thread")
try directory(inside)
let visible=inside.appendingPathComponent("known.txt");try Data("thread-only".utf8).write(to:visible)
let personal=try LaunchIsolation(agent:"agy",project:inside,readOnly:true,privateRoot:secret,providerHome:provider)
let quota=try LaunchIsolation(agent:"codex",project:nil,readOnly:true,privateRoot:secret,providerHome:provider)
defer{for p in [w,ro,nested,personal,quota] {p.cleanup()}}
var passed=0,failed=0
func check(_ name:String,_ ok:Bool){if ok {passed+=1;print("PASS "+name)}else{failed+=1;print("FAIL "+name)}}
func execute(_ policy:LaunchIsolation,_ command:[String])->Bool{
    let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/bin/sandbox-exec");p.arguments=policy.arguments+command
    p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice;p.standardInput=FileHandle.nullDevice
    p.environment=isolatedEnvironment(["OTHER_SERVICE_SECRET":"sentinel","OPENAI_API_KEY":"synthetic","ANTHROPIC_API_KEY":"other synthetic"],agent:"codex",paths:"/usr/bin:/bin",temp:policy.temp)
    do{try p.run();p.waitUntilExit();return p.terminationStatus==0}catch{return false}
}
func write(_ policy:LaunchIsolation,_ url:URL)->Bool{execute(policy,["/bin/sh","-c","printf test > \"$1\"","sh",url.path])}
func readable(_ policy:LaunchIsolation,_ url:URL)->Bool{execute(policy,["/bin/cat",url.path])}
check("preflight rejects preexisting hardlink",writableDirectoryIssue(project) != nil)
try fm.removeItem(at:hardalias)
check("preflight accepts clean project",writableDirectoryIssue(project) == nil)
check("write project",write(w,project.appendingPathComponent("good")))
check("write private temp",write(w,w.temp.appendingPathComponent("good")))
check("write own cache",write(w,cache.appendingPathComponent("good")))
let originalCodex=provider.appendingPathComponent(".codex")
try directory(originalCodex)
check("Codex quota original DB unavailable for writes",!write(quota,originalCodex.appendingPathComponent("goals_1.sqlite")))
check("Codex quota own scratch writable",write(quota,quota.temp.appendingPathComponent("isolated.sqlite")))
let syntheticAuth=originalCodex.appendingPathComponent("auth.json")
try Data("synthetic credential marker".utf8).write(to:syntheticAuth)
let authRef=quota.temp.appendingPathComponent("auth-ref.json")
check("Codex quota scratch auth symlink can be created",execute(quota,["/bin/ln","-s",syntheticAuth.path,authRef.path]))
check("Codex quota original auth reference can be read",readable(quota,authRef))
check("Codex quota auth reference cannot write target",!write(quota,authRef))
check("Codex quota original auth marker unchanged",(try? String(contentsOf:syntheticAuth,encoding:.utf8))=="synthetic credential marker")
check("deny other provider cache",!write(w,other.appendingPathComponent("bad")))
check("deny provider config",!write(w,provider.appendingPathComponent(".gemini/settings.json")))
check("deny external ordinary file",!write(w,elsewhere.appendingPathComponent("bad")))
check("deny symlink escape",!write(w,project.appendingPathComponent("escape/bad")))
check("readonly project denied",!write(ro,project.appendingPathComponent("ro")))
check("readonly external denied",!write(ro,elsewhere.appendingPathComponent("ro")))
check("readonly provider-overlap denied",!write(nested,cache.appendingPathComponent("ro")))
check("deny private app history read",!readable(w,privateFile))
check("allow exact authorized image read",readable(w,image))
check("deny unprovided image read",!readable(ro,image))
check("allow conversation own file read",readable(personal,visible))
check("deny sibling private history read",!readable(personal,privateFile))
check("common external file read permitted by design",readable(ro,external))
// Real macOS process tests, all synthetic. No installed provider or credential
// data is opened, copied, disclosed, mutated or used as an auth source.
let ownAuth=provider.appendingPathComponent(".gemini/auth.json")
let siblingAuth=provider.appendingPathComponent(".claude/auth.json")
let sshKey=provider.appendingPathComponent(".ssh/id_test")
let trashedChat=provider.appendingPathComponent(".Trash/ArchivedApp/聊天记录.json")
let actualAppChat=provider.appendingPathComponent("Library/Application Support/Focisive/聊天记录.json")
let aliasTarget=elsewhere.appendingPathComponent("alias-provider")
for u in [sshKey,trashedChat,actualAppChat,aliasTarget.appendingPathComponent("credential.txt")] {
    try directory(u.deletingLastPathComponent())
    try Data("credential marker, fixture only".utf8).write(to:u)
}
try Data("own fixture".utf8).write(to:ownAuth)
try Data("foreign fixture".utf8).write(to:siblingAuth)
try Data("foreign cache fixture".utf8).write(to:other.appendingPathComponent("fixture.txt"))
try fm.createSymbolicLink(at:provider.appendingPathComponent(".codebuddy"),withDestinationURL:aliasTarget)
try fm.createSymbolicLink(at:project.appendingPathComponent("external-auth-link"),withDestinationURL:siblingAuth)
let launch=try LaunchIsolation(agent:"agy",project:project,readOnly:false,privateRoot:secret,providerHome:provider)
let overlap=try LaunchIsolation(agent:"agy",project:other,readOnly:false,privateRoot:secret,image:siblingAuth,providerHome:provider)
defer{launch.cleanup();overlap.cleanup()}
check("own provider credential remains readable",readable(launch,ownAuth))
check("foreign provider credential read denied",!readable(launch,siblingAuth))
check("foreign provider cache cannot be read",!readable(launch,other.appendingPathComponent("fixture.txt")))
check("foreign provider credential symlink escape denied",!readable(launch,project.appendingPathComponent("external-auth-link")))
check("known foreign provider symlink target canonical path denied",!readable(launch,aliasTarget.appendingPathComponent("credential.txt")))
check("known common private key read denied",!readable(launch,sshKey))
check("Trash history read denied",!readable(launch,trashedChat))
check("production app history read denied even from fixture's own privateRoot",!readable(launch,actualAppChat))
check("foreign credential explicit image exception remains denied",!readable(overlap,siblingAuth))
check("foreign provider directory overlap cannot grant write",!write(overlap,other.appendingPathComponent("unsafe")))
check("ordinary non-secret external file still readable (not full data isolation)",readable(launch,external))
let standardKeychain=provider.appendingPathComponent("Library/Keychains/login.keychain-db")
let otherKeychain=provider.appendingPathComponent("Library/Keychains/other.keychain-db")
for keychain in [standardKeychain,otherKeychain] {
    try directory(keychain.deletingLastPathComponent())
    try Data("synthetic keychain contents, fixture only".utf8).write(to:keychain)
}
let agyKeychain=try LaunchIsolation(agent:"agy",project:project,readOnly:false,privateRoot:secret,providerHome:provider)
check("Agy narrow system login Keychain read permitted",readable(agyKeychain,standardKeychain))
check("Agy other arbitrary Keychain file read denied",!readable(agyKeychain,otherKeychain))
check("Agy standard system login Keychain write denied",!write(agyKeychain,standardKeychain))
check("Agy arbitrary Keychain write denied",!write(agyKeychain,otherKeychain))
check("other outer provider cannot read Agy Keychain exception",!readable(quota,standardKeychain))
agyKeychain.cleanup()
let matrix:[String:URL]=[
    "codex":syntheticAuth,"agy":ownAuth,"claude":siblingAuth,
    "kimi":provider.appendingPathComponent(".kimi-code/auth-fixture"),
    "mcode":provider.appendingPathComponent(".minimax/auth-fixture"),
    "codebuddy":provider.appendingPathComponent(".codebuddy/credential.txt")
]
for id in ["kimi","mcode"] {
    let f=matrix[id]!;try directory(f.deletingLastPathComponent());try Data("other auth fixture".utf8).write(to:f)
}
for id in agentIDs {
    let policy=try LaunchIsolation(agent:id,project:project,readOnly:true,privateRoot:secret,providerHome:provider)
    for target in agentIDs {
        // This is the OUTER policy, including Codex quota mode, not Codex inference.
        check("outer credential read matrix "+id+" -> "+target+" (fixture)",readable(policy,matrix[target]!) == (id==target))
    }
    policy.cleanup()
}
let historyOverlap=try LaunchIsolation(agent:"agy",project:trashedChat.deletingLastPathComponent(),readOnly:false,privateRoot:secret,providerHome:provider)
check("explicit project overlap cannot grant Trash history write",!write(historyOverlap,trashedChat));historyOverlap.cleanup()
let writablePersonal=try LaunchIsolation(agent:"agy",project:inside,readOnly:false,privateRoot:secret,providerHome:provider)
check("explicit own conversation workspace write still permitted",write(writablePersonal,inside.appendingPathComponent("own-write.txt")))
check("own conversation write does not grant sibling history write",!write(writablePersonal,privateFile));writablePersonal.cleanup()
let bin=provider.appendingPathComponent(".local/bin");try directory(bin)
let selfCLI=bin.appendingPathComponent("agy"),foreignCLI=bin.appendingPathComponent("codex"),
    sharedCLI=bin.appendingPathComponent("codebuddy")
let content=Data("#!/bin/sh\nexit 0\n".utf8)
for path in [selfCLI,foreignCLI] {
    try content.write(to:path);chmod(path.path,0o700)
}
try fm.createSymbolicLink(at:sharedCLI,withDestinationURL:URL(fileURLWithPath:"/bin/sh"))
let tools=LocalTools(terminal:bin.path,inherited:"/usr/bin:/bin",root:provider,system:false)
let denied=tools.blockedProviderEntrypoints("agy")
let entryPolicy=try LaunchIsolation(agent:"agy",project:project,readOnly:true,privateRoot:secret,providerHome:provider,blockedEntrypoints:denied)
defer{entryPolicy.cleanup()}
check("known distinct foreign entrypoint discovered",denied.contains(kernelPath(foreignCLI.path)))
check("own entrypoint remains executable",execute(entryPolicy,[selfCLI.path]))
check("foreign direct entrypoint cannot execute",!execute(entryPolicy,[foreignCLI.path]))
let binAlias=project.appendingPathComponent("foreign-entry-symlink")
try fm.createSymbolicLink(at:binAlias,withDestinationURL:foreignCLI)
check("foreign direct entrypoint symlink cannot execute",!execute(entryPolicy,[binAlias.path]))
check("foreign entrypoint cannot be shell-interpreted by known path",!execute(entryPolicy,["/bin/sh",foreignCLI.path]))
check("common shared interpreter never denied by alias",!denied.contains(kernelPath("/bin/sh")) && execute(entryPolicy,["/bin/sh","-c","exit 0"]))
check("deny new hardlink to outside",!execute(w,["/bin/ln",external.path,project.appendingPathComponent("newhard").path]))
check("PTY quota startup",execute(ro,["/usr/bin/python3","-IB","-c","import pty,os; a,b=pty.openpty(); os.close(a); os.close(b)"]))
check("nested weaker profile cannot execute under outer sandbox",!execute(w,["/usr/bin/sandbox-exec","-p","(version 1)(allow default)","/bin/sh","-c","printf test > \"$1\"","sh",elsewhere.appendingPathComponent("nested").path]))
let env=isolatedEnvironment(["OPENAI_API_KEY":"mine","ANTHROPIC_API_KEY":"other","SECRET":"bad","CODEX_CI":"bad","HTTP_PROXY":"proxy","PATH":"bad"],agent:"codex",paths:"/usr/bin",temp:w.temp)
check("provider environment only",env["OPENAI_API_KEY"]=="mine" && env["ANTHROPIC_API_KEY"]==nil && env["SECRET"]==nil && env["CODEX_CI"]==nil && env["PATH"]=="/usr/bin" && env["HTTP_PROXY"]=="proxy")
// No provider calls: pure route binding observes metadata, never reads auth bytes.
check("explicit API credential blocks subscription proof",BillingRouteBoundary.hasExplicitRoute(["OPENAI_API_KEY":"synthetic"],"codex"))
check("custom endpoint blocks subscription proof",BillingRouteBoundary.hasExplicitRoute(["OPENAI_BASE_URL":"https://example.invalid"],"codex"))
check("no credentials no explicit route",!BillingRouteBoundary.hasExplicitRoute(["HOME":provider.path,"PATH":"/usr/bin"],"codex"))
check("unconfigured project has no provider route override",!BillingRouteBoundary.hasProjectRouteConfig("codex",folder:project,providerHome:provider))
let projectConfig=project.appendingPathComponent(".codex/config.toml")
try directory(projectConfig.deletingLastPathComponent())
try Data("synthetic configuration".utf8).write(to:projectConfig)
check("project-specific route cannot consume an unrelated account quota proof",BillingRouteBoundary.hasProjectRouteConfig("codex",folder:project,providerHome:provider))
let subProject=project.appendingPathComponent("nested-project")
try directory(subProject)
check("ancestor-specific route is detected",BillingRouteBoundary.hasProjectRouteConfig("codex",folder:subProject,providerHome:provider))

let account=provider.appendingPathComponent(".codex/auth.json")
try directory(account.deletingLastPathComponent())
try Data("synthetic-a".utf8).write(to:account)
let bindingA=BillingRouteBoundary.stamp("codex",exe:selfCLI,environment:["HOME":provider.path,"TMPDIR":"/tmp/a"],providerHome:provider)
let bindingB=BillingRouteBoundary.stamp("codex",exe:selfCLI,environment:["HOME":provider.path,"TMPDIR":"/tmp/b"],providerHome:provider)
check("quota and run stamps ignore volatile scratch directory",bindingA != nil && bindingA==bindingB)
try Data("synthetic-b-longer".utf8).write(to:account)
let bindingC=BillingRouteBoundary.stamp("codex",exe:selfCLI,environment:["HOME":provider.path,"TMPDIR":"/tmp/a"],providerHome:provider)
check("observable account metadata change invalidates native proof",bindingC != nil && bindingC != bindingA)
check("environment route change invalidates native proof",BillingRouteBoundary.stamp("codex",exe:selfCLI,environment:["HOME":provider.path,"HTTP_PROXY":"changed"],providerHome:provider) != bindingC)
check("Codex plain stdout cannot count as completed model response",Reply.parse(Data("Welcome!".utf8),"codex").failed)
check("Agy partial/non-JSON stdout fails closed",Reply.parse(Data("{broken".utf8),"agy").failed)
check("Agy final structured response accepted",!Reply.parse(Data(#"{"response":"ok"}"#.utf8),"agy").failed)
check("Kimi login banner cannot count as model response",Reply.parse(Data("Please sign in".utf8),"kimi").failed)
// OS boundary only: seatbelt is path-based. The product preflight above
// is essential. This disposable probe is reported separately, not a PASS.
try fm.linkItem(at:external,to:hardalias)
if write(w,hardalias) {print("LIMITATION preexisting hardlink aliases external inode; app preflight rejects it")}
else {print("NOTE current OS denied preexisting hardlink even without preflight")}
print("TOTAL",passed,"PASS",failed,"FAIL")
if failed>0 {exit(1)}
