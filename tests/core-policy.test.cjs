
'use strict';
// Actual application source, pure input/output policy tests only.
// No native bridge invocation, fake provider process, model completion or quota request.
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), {webcrypto}=require('node:crypto')
const raw=fs.readFileSync(path.join(__dirname,'../candidate/src/chat.js'),'utf8')
function policy(){
 const box=vm.createContext({window:{},crypto:webcrypto})
 vm.runInContext(raw,box)
 const run=code=>vm.runInContext(code,box)
 run("ids.push(...adapters);db={chats:[],active:'',profiles:{}}")
 const api=run("({intent,buildRound,canWrite,writeDenied,collaborationFor,instructionText,inspectHandoff,parseHandoff,dispatchId,quotaGate,promptFor,handoffChoices,retryProfileChanged,isDraining,recover,replacements,utf8Size,clipBytes,clearDraftAuthorization,rememberQuotaReport,rememberProviderQuota,quotaPositive,classifyResult,setQuotaPaused,retryQuotaGate,needsStartCheckpoint,addRow,manualQuotaInterface,manualQuotaEligibility,quotaAttemptMatches,knownApiBilling,billingRisk,rememberBillingReport,apiBillingRequirements,hasApiConsent,applyApiApprovals,apiRetryRequirements,authorizedRecipients,shareApproved,containsUnapprovedRaw,continuityAuthority,receiptPayloads,rememberSessionBillingChecks,sessionBillingConfirmed})")
 return {...api,run}
}
function chat(extra={}){return {id:'local-test',lead:'codex',rows:[],...extra}}
const list=x=>Array.from(x)
const wrap=(nonce,to='kimi',task='check',before='')=>(before?before+'\n':'')+'[[FOCISIVE_HANDOFF:'+nonce+']]\n'+JSON.stringify({to,task})+'\n[[/FOCISIVE_HANDOFF]]'
for(const s of ['请修复这个 bug','写入文件','删除文件会发生什么？','创建文件需要哪些权限？','例句：'+String.fromCharCode(96)+'演示，删除 README.md'+String.fromCharCode(96),'Do not modify any files. Only explain.']){
 test('default read only: '+s,()=>assert.equal(policy().buildRound(chat(),s).writable,false))
}
for(const s of ['只读；核对项目','不要修改文件','禁止对项目做任何修改','Do not modify any files. Only explain.','Don\'t write anything','Only explain']){
 test('explicit write toggle overridden by prohibition: '+s,()=>assert.equal(policy().buildRound(chat({access:'write'}),s).writable,false))
}
test('only explicit confirmed write toggle grants write for this turn',()=>{const z=policy();assert.equal(z.buildRound(chat({access:'write'}),'请修复这个 bug').writable,true);assert.equal(z.buildRound(chat(),'请修复这个 bug').writable,false)})
for(const [s,want] of [
 ['@Kimi @Claude 分别检查','kimi,claude'],['＠Kimi Code','kimi'],['@Kimi 不要修改文件','kimi'],['@Kimi 不要联系 Claude','kimi'],['@Kimi 不要参与',''],['不要找任何人。然后解释 @Kimi 这个名字',''],['只找 @Kimi。@Claude 是另一个产品的例子','kimi'],['找 Kimi 和 Claude 做分析',''],['我自己找合适的伙伴一起做',''],["帮我翻译 '你自己找合适的伙伴一起做'，'@Kimi'",""],['@all','agy,kimi,mcode,claude,codebuddy'],['不要让其他人参与，@all',''],['@all，不要找 Kimi 和 Claude','agy,mcode,codebuddy'],['@Kimi @Claude 分别检查；例句“让 Kimi 去找 Claude”','kimi,claude'],['你觉得 @Kimi 会怎么做？',''],['邮箱 hank@kimi.net 和 https://x.org/@Kimi',''],['~~~json\n@Kimi',''],['@Kimi @Kimi','kimi']]){
 test('text suggestion only; never recipient authorization: '+s,()=>{const z=policy();assert.equal(list(z.intent(s,'codex').targets).join(','),want);assert.equal(z.buildRound(chat(),s).targets.length,0)})
}
test('dynamic roster not inferred from plain user instruction',()=>{const z=policy();assert.equal(z.buildRound(chat(),'你自己找合适的伙伴一起做').allowed.length,0);assert.equal(z.buildRound(chat({collaborate:true}),'请找伙伴').allowed.length,0)})
test('explicit dynamic subset grants no other enrolled model',()=>{const r=policy().buildRound(chat({collaborate:true,roster:['kimi','claude','bad','kimi']}),'自然组织伙伴');assert.deepEqual(list(r.allowed),['codex','kimi','claude'])})
test('global/no-helper text vetoes explicit roster',()=>{const r=policy().buildRound(chat({collaborate:true,roster:['kimi','claude']}),'不要找任何人');assert.equal(r.allowed.length,0)})
test('named scope restricts chosen roster',()=>{const r=policy().buildRound(chat({collaborate:true,roster:['kimi','claude']}),'只找 Kimi。@Claude 是另一个产品的例子');assert.deepEqual(list(r.allowed),['codex','kimi']);assert.equal(r.targets.length,0)})
test('specific exclusions narrow, not broaden, chosen roster',()=>{const r=policy().buildRound(chat({collaborate:true,roster:['kimi','claude','agy']}),'请协作，不要找 Kimi 和 Claude');assert.deepEqual(list(r.allowed),['codex','agy'])})
test('nonparticipating roster excluded without blocking structured task constraints',()=>{const r=policy().buildRound(chat({recipients:['kimi'],collaborate:true,roster:['kimi','claude']}),'@Kimi 不要联系 Claude');assert.deepEqual(list(r.targets),['kimi']);assert.deepEqual(list(r.allowed),['codex','kimi'])})
test('WebCrypto dispatch capability random and one use',()=>{const z=policy(),a=z.dispatchId(),b=z.dispatchId();assert.equal(a.secure,true);assert.equal(b.secure,true);assert.notEqual(a.key,b.key);assert.match(a.key,/^[0-9a-z]+_[a-f0-9]{32}$/)})
test('valid terminal handshake allows escaped JSON task and either key order',()=>{const z=policy(),s=wrap('n','kimi','check "quoted" and line\nend');assert.equal(z.inspectHandoff(s,'n').kind,'valid');assert.equal(z.parseHandoff(s,'n').task,'check "quoted" and line\nend');const rev='[[FOCISIVE_HANDOFF:n]]\n{"task":"x","to":"claude"}\n[[/FOCISIVE_HANDOFF]]';assert.equal(z.parseHandoff(rev,'n').to,'claude')})
for(const [name,body,want] of [
 ['stale nonce',wrap('stale'),'none'],['plain at','@Kimi assess','none'],
 ['backtick unclosed',wrap('n','kimi','x','示例\n'+String.fromCharCode(96).repeat(3)+'json'),'example'],
 ['tilde unclosed',wrap('n','kimi','x','示例\n~~~json'),'example'],
 ['narrative not request',wrap('n','kimi','x','以下是示例，不是请求。'),'example'],
 ['invalid JSON','[[FOCISIVE_HANDOFF:n]]\n{bad}\n[[/FOCISIVE_HANDOFF]]','malformed'],
 ['duplicated keys','[[FOCISIVE_HANDOFF:n]]\n{"to":"claude","to":"kimi","task":"x"}\n[[/FOCISIVE_HANDOFF]]','malformed'],
 ['extra keys','[[FOCISIVE_HANDOFF:n]]\n{"to":"kimi","task":"x","write":true}\n[[/FOCISIVE_HANDOFF]]','malformed'],
 ['unknown recipient',wrap('n','unregistered'),'malformed'],
 ['missing terminal end','[[FOCISIVE_HANDOFF:n]]\n{"to":"kimi","task":"x"}','malformed'],
 ['trailing arbitrary text',wrap('n')+'\nextra','malformed'],
 ['empty work',wrap('n','kimi',' '),'malformed'],
 ['overlong handoff work',wrap('n','kimi','x'.repeat(3001)),'malformed']]){
 test('strict action parser: '+name,()=>assert.equal(policy().inspectHandoff(body,'n').kind,want))
}
function past(){return [{id:'old-user',turn:'old',by:'me',kind:'user',body:'PRIVATE_OLD_USER',state:'ok'},{id:'old-reply',turn:'old',by:'codex',kind:'reply',body:'PRIVATE_OLD_REPLY',state:'ok'}]}
test('ordinary private chat may use first-party earlier context',()=>{const z=policy(),c=chat({rows:past()}),r=z.buildRound(c,'NEW_ROOT');assert.match(r.context,/PRIVATE_OLD/);assert.equal(r.privacyIsolated,false)})
test('collaborative main agent does not get private history; dynamic child sees only task',()=>{
 const z=policy(),c=chat({rows:past(),attachment:{name:'file',text:'ATTACH_ONLY'},collaborate:true,roster:['kimi','claude']}),r=z.buildRound(c,'ROOT_CURRENT_PRIVATE')
 assert.equal(r.privacyIsolated,true);assert.equal(r.context,'')
 const root=z.promptFor(c,r,'','reply','codex','me',{id:'p',by:'codex',kind:'reply'},'n')
 assert.match(root,/ROOT_CURRENT_PRIVATE/);assert.match(root,/ATTACH_ONLY/);assert.doesNotMatch(root,/PRIVATE_OLD/)
 const child=z.promptFor(c,r,'SCOPED_TASK','delegation','kimi','codex',{id:'c',by:'kimi',kind:'delegation'},'n2')
 assert.match(child,/SCOPED_TASK/);assert.doesNotMatch(child,/ROOT_CURRENT_PRIVATE|ATTACH_ONLY|PRIVATE_OLD/)
})
test('direct explicit recipient cannot see user input or unshared attachment unless independently scoped',()=>{
 const z=policy(),c=chat({rows:past(),attachment:{text:'ATTACH_ONLY'},recipients:['kimi'],recipientTasks:{kimi:'SCOPED_TASK'}}),r=z.buildRound(c,'@Kimi check CURRENT')
 const child=z.promptFor(c,r,'SCOPED_TASK','help','kimi','codex');assert.match(child,/SCOPED_TASK/);assert.doesNotMatch(child,/CURRENT|ATTACH_ONLY|PRIVATE_OLD/);assert.equal(r.needsRecipientTask.length,0)
})
test('explicit round sharing allows current excerpt to selected recipient, never private history',()=>{
 const z=policy(),c=chat({rows:past(),attachment:{text:'ATTACH_ONLY'},collaborate:true,roster:['kimi'],shareRound:true,shareRoster:['kimi']}),r=z.buildRound(c,'ROOT_CURRENT')
 const child=z.promptFor(c,r,'SCOPED','delegation','kimi','codex');assert.match(child,/ROOT_CURRENT/);assert.match(child,/ATTACH_ONLY/);assert.doesNotMatch(child,/PRIVATE_OLD/)
})
test('old implicit grant recovered read-only and no auto-delegation/old history',()=>{
 const z=policy(),c=chat({rows:[{id:'old',turn:'t',by:'me',kind:'user',body:'找Kimi 修改文件',route:{targets:['kimi'],allowed:['codex','kimi'],writable:true,historyIds:[]}}]})
 const r=z.recover(c,'t');assert.equal(r.writable,false);assert.equal(r.allowed.length,0);assert.equal(r.targets.length,0);assert.equal(r.context,'')
})
test('retry profile change includes unfinished child and no completed child',()=>{
 const z=policy(),c=chat({rows:[{id:'c',by:'kimi',state:'fail',config:{model:'old',effort:''}}]})
 z.run("db.profiles.kimi={model:'new',effort:''}")
 assert.equal(z.retryProfileChanged(c,{id:'p',by:'codex',config:{model:'',effort:''},waitingChild:'c'}),true)
 c.rows[0].state='ok';assert.equal(z.retryProfileChanged(c,{id:'p',by:'codex',config:{model:'',effort:''},waitingChild:'c'}),false)
})
test('replacements restricted to consented roster',()=>{
 const z=policy(),c=chat({rows:[{turn:'t',kind:'user',route:{targets:['kimi'],allowed:['codex','claude'],revoked:[],shareRound:true,shareRoster:['claude']}},{turn:'t',kind:'help',by:'kimi'}]})
 assert.deepEqual(list(z.replacements(c,{turn:'t'})),['claude'])
})
test('draining state cannot be retried until native exit removes active job',()=>{
 const z=policy();z.run("active.set('job',{turn:'t'})");assert.equal(z.isDraining('t'),true);z.run("active.delete('job')");assert.equal(z.isDraining('t'),false)
})
test('quota fresh zero and future reset blocks; unknown, stale or reset does not',()=>{
 const z=policy(),now=1000000;z.run("quotas.set('codex',{at:999900,rows:[{name:'5 小时',left:0,reset:1000500},{name:'每周',left:84,reset:1009999}]})")
 assert.equal(z.quotaGate('codex',{},now).blocked,true);assert.equal(z.quotaGate('codex',{},1000500).blocked,false)
 assert.equal(z.quotaGate('codex',{},1300001).blocked,false)
 z.run("quotas.set('codex',{at:999900,error:'api'})");assert.equal(z.quotaGate('codex',{},now).blocked,false)
})
test('model-specific quota does not block unrelated model group',()=>{
 const z=policy(),now=1000000
 z.run("quotas.set('agy',{at:999900,rows:[{name:'5 小时',group:'Gemini',left:0,reset:1000500}]})")
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now).blocked,true)
 assert.equal(z.quotaGate('agy',{model:'claude-opus'},now).blocked,false)
 assert.equal(z.quotaGate('agy',{model:'unknown'},now).blocked,true)
 z.run("quotas.set('claude',{at:999900,rows:[{name:'Sonnet 每周',left:0,reset:1000500}]})")
 assert.equal(z.quotaGate('claude',{model:'sonnet'},now).blocked,true);assert.equal(z.quotaGate('claude',{model:'opus'},now).blocked,false)
})
test('prompt under native 90K UTF-8 cap with large scoped data',()=>{
 const z=policy(),c=chat({attachment:{text:'材'.repeat(12000)},access:'write',collaborate:true,roster:['kimi'],shareRound:true})
 const r=z.buildRound(c,'问'.repeat(9000),'large')
 c.rows.push({id:'q',turn:r.id,kind:'user',notes:Array.from({length:8},()=>({text:'补'.repeat(3000)}))})
 const p=z.promptFor(c,r,'任'.repeat(3000),'reply','codex','me',{id:'p',by:'codex',kind:'reply'},'testnonce')
 assert.ok(z.utf8Size(p)<90000);assert.match(p,/FOCISIVE_HANDOFF:testnonce/)
})


test('discarded or local-command draft cannot retain stale next-message permissions',()=>{const z=policy(),c=chat({access:'write',collaborate:true,roster:['kimi'],shareRound:true});z.clearDraftAuthorization(c);const r=z.buildRound(c,'@Kimi next');assert.equal(r.writable,false);assert.equal(r.allowed.length,0);assert.equal(r.shareRound,false)})

test('confirmed zero survives stale display and reported reset until matching positive query',()=>{
 const z=policy(),old=1000000
 z.rememberQuotaReport('codex',[{name:'5 小时',left:0,reset:1000500},{name:'每周',left:84,reset:1999999}],old)
 assert.equal(z.quotaGate('codex',{model:'gpt-5'},1000600).blocked,true)
 assert.match(z.quotaGate('codex',{model:'any-codex-model'},1500000).message,/尚未刷新确认/)
 z.rememberQuotaReport('codex',[{name:'每周',left:90,reset:1999999}],1500001)
 assert.equal(z.quotaGate('codex',{},1500002).blocked,true)
 z.rememberQuotaReport('codex',[{name:'5 小时',left:10,reset:2000000}],1500003)
 assert.equal(z.quotaGate('codex',{},1500004).blocked,false)
})
test('failed/unknown refresh does not erase durable confirmed zero; persisted negative metadata survives restart',()=>{
 const z=policy();z.rememberQuotaReport('codex',[{name:'5 小时',left:0,reset:2000000}],1000000)
 const state=z.run('JSON.stringify(db.quotaBlocks)')
 const w=policy();w.run('db.quotaBlocks='+state);w.run("quotas.set('codex',{at:1000010,error:'timeout'})")
 assert.equal(w.quotaGate('codex',{},1000020).blocked,true)
 assert.doesNotMatch(state,/token|credits|account|text/i)
 assert.equal(w.quotaGate('kimi',{},1000020).blocked,false)
})
test('durable Agy group quota only blocks the verified group, unrelated positive refresh cannot lift it',()=>{
 const z=policy(),now=1000000
 z.rememberQuotaReport('agy',[{name:'5 小时',left:0,reset:2000000,group:'Gemini'},{name:'5 小时',left:65,reset:2000000,group:'Claude / GPT'}],now)
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now+1).blocked,true)
 assert.equal(z.quotaGate('agy',{model:'claude-opus'},now+1).blocked,false)
 z.rememberQuotaReport('agy',[{name:'5 小时',left:80,reset:2000000,group:'Claude / GPT'}],now+2)
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now+3).blocked,true)
 z.rememberQuotaReport('agy',[{name:'5 小时',left:50,reset:2000000,group:'Gemini'}],now+4)
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now+5).blocked,false)
})
test('real provider quota-error hold is scoped and cleared only by successful newer positive report',()=>{
 const z=policy(),now=1000000
 z.rememberProviderQuota('agy',{model:'gemini-high'},now)
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now+1).blocked,true)
 assert.equal(z.quotaGate('agy',{model:'claude-opus'},now+1).blocked,false)
 z.rememberQuotaReport('agy',[{name:'5 小时',left:80,reset:2000000,group:'Claude / GPT'}],now+2)
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now+3).blocked,true)
 z.rememberQuotaReport('agy',[{name:'5 小时',left:50,reset:2000000,group:'Gemini'}],now+4)
 assert.equal(z.quotaGate('agy',{model:'gemini-high'},now+5).blocked,false)
})
test('server error without trusted reset pauses distinctly from unrelated CLI/storage failure',()=>{
 const z=policy()
 assert.equal(z.classifyResult({ok:false,reason:'quota',text:'真实额度不足'}),'paused')
 assert.equal(z.classifyResult({ok:false,reason:'cli',text:'额度不足或被限流，已暂停。恢复后可继续。'}),'paused')
 assert.equal(z.classifyResult({ok:false,reason:'cli',text:'429 Too Many Requests'}),'paused')
 assert.equal(z.classifyResult({ok:false,reason:'storage',text:'本地额度记录写入失败'}),'fail')
 assert.equal(z.classifyResult({ok:false,reason:'cli',text:'额度查询失败，请检查日志'}),'fail')
 assert.equal(z.classifyResult({ok:true,text:'关于 429 额度的报告'}),'ok')
})
test('known-zero pause checkpoint records original step as paused and never falsely started',()=>{
 const z=policy(),row={kind:'start',by:'codex',started:1001},observedAt=1000000
 z.setQuotaPaused(row,{agent:'codex',reset:2000000,observedAt,message:'Codex confirmed 0'},false)
 assert.equal(row.state,'paused');assert.equal(row.reason,'quota');assert.equal(row.quotaAgent,'codex');assert.equal(row.quotaReset,2000000)
 assert.equal(row.launched,false);assert.equal(row.started,undefined)
 const real={by:'codex',started:1001};z.setQuotaPaused(real,{agent:'codex',reset:null,observedAt,message:'actual CLI 429'},true)
 assert.equal(real.launched,true);assert.equal(real.started,1001)
})
test('quota-paused task cannot retry after clock reset alone; requires fresh positive report after pause',()=>{
 const z=policy(),now=1000000,c=chat(),row={by:'codex',kind:'start',state:'paused',reason:'quota',quotaReset:now+100,quotaObservedAt:now,ts:now}
 const r={profiles:{codex:{model:'gpt-any'}}}
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+101).blocked,true)
 z.run("quotas.set('codex',{at:999999,rows:[{name:'5 小时',left:25,reset:2000000}]})")
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+101).blocked,true)
 z.run("quotas.set('codex',{at:1000200,rows:[{name:'5 小时',left:25,reset:2000000}]})")
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+201).blocked,false)
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+350000).blocked,true)
})
test('retry checks failing nested leaf and leaves independent/reassigned provider available',()=>{
 const z=policy(),now=1000000,c=chat({rows:[{id:'b',by:'kimi',waitingChild:'c',state:'paused',reason:'quota'},{id:'c',by:'claude',state:'paused',reason:'quota',quotaObservedAt:now,quotaReset:now+10000}]})
 const row={id:'a',by:'codex',state:'paused',reason:'quota',waitingChild:'b'}
 const r={profiles:{claude:{model:'sonnet'}}}
 z.rememberQuotaReport('claude',[{name:'Sonnet 每周',left:0,reset:2000000}],now)
 const gate=z.retryQuotaGate(c,r,row,null,false,now+100);assert.equal(gate.blocked,true);assert.equal(gate.agent,'claude')
 assert.equal(z.quotaGate('codex',{},now+100).blocked,false)
 assert.equal(z.quotaGate('kimi',{},now+100).blocked,false)
 assert.equal(z.retryQuotaGate(c,r,row,'agy',false,now+100).blocked,false)
})
test('positive refresh of unrelated model group does not verify recovery of paused task',()=>{
 const z=policy(),now=1000000,c=chat({lead:'agy'}),row={by:'agy',state:'paused',reason:'quota',quotaObservedAt:now,quotaReset:now+100}
 const r={profiles:{agy:{model:'gemini-high'}}}
 z.run("quotas.set('agy',{at:1000200,rows:[{name:'5 小时',group:'Claude / GPT',left:90,reset:2000000}]})")
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+201).blocked,true)
 z.run("quotas.set('agy',{at:1000250,rows:[{name:'5 小时',group:'Gemini',left:90,reset:2000000}]})")
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+251).blocked,false)
})


test('a positive display reporting a window whose reset already passed cannot remove the known zero hold',()=>{
 const z=policy(),now=1000000
 z.rememberQuotaReport('codex',[{name:'5 小时',left:0,reset:now+100}],now)
 z.rememberQuotaReport('codex',[{name:'5 小时',left:50,reset:now+100}],now+200)
 assert.equal(z.quotaGate('codex',{},now+201).blocked,true)
 z.rememberQuotaReport('codex',[{name:'5 小时',left:50,reset:now+1000}],now+300)
 assert.equal(z.quotaGate('codex',{},now+301).blocked,false)
})
test('provider quota error cannot be unlocked by a stale positive window',()=>{
 const z=policy(),now=1000000
 z.rememberProviderQuota('codex',{},now)
 z.rememberQuotaReport('codex',[{name:'5 小时',left:50,reset:now+100}],now+200)
 assert.equal(z.quotaGate('codex',{},now+201).blocked,true)
 z.rememberQuotaReport('codex',[{name:'5 小时',left:50,reset:now+1000}],now+300)
 assert.equal(z.quotaGate('codex',{},now+301).blocked,false)
})
test('start checkpoint is retired only when actual successor exists in same snapshot',()=>{
 const z=policy(),first={id:'q',turn:'t',kind:'user',by:'me'},step={id:'s',turn:'t',kind:'start',state:'paused',by:'codex'}
 const c=chat({rows:[first,step]}),r={id:'t',pass:1,passes:1}
 assert.equal(z.needsStartCheckpoint(c,first),false);assert.equal(step.obsolete,undefined)
 const successor=z.addRow(c,r,'codex','','queued','reply','me',step)
 assert.equal(step.obsolete,true);assert.equal(c.rows.includes(successor),true)
 assert.equal(z.needsStartCheckpoint(c,first),false)
})
test('crash recovery repairs obsolete-only legacy start but does not revive explicitly archived task',()=>{
 const z=policy(),first={turn:'t',kind:'user',by:'me'}
 assert.equal(z.needsStartCheckpoint(chat({rows:[first]}),first),true)
 const old={turn:'t',kind:'start',obsolete:true,state:'paused'}
 assert.equal(z.needsStartCheckpoint(chat({rows:[first,old]}),first),true)
 assert.equal(z.needsStartCheckpoint(chat({rows:[first,{...old,archived:true}]}),first),false)
 assert.equal(z.needsStartCheckpoint(chat({rows:[first,{...old,obsolete:false}]}),first),false)
 assert.equal(z.needsStartCheckpoint(chat({rows:[first,old,{turn:'t',kind:'reply',state:'ok'}]}),first),false)
})

test('unknown Agy provider hold is not cleared by a positive report from only another group',()=>{
 const z=policy(),now=1000000
 z.rememberProviderQuota('agy',{},now)
 z.rememberQuotaReport('agy',[{name:'5 小时',left:60,group:'Claude/GPT',reset:2000000}],now+1)
 assert.equal(z.quotaGate('agy',{},now+2).blocked,true)
 assert.equal(z.quotaGate('agy',{model:'claude-opus'},now+2).blocked,true)
 z.rememberQuotaReport('agy',[{name:'5 小时',left:40,group:'Gemini',reset:2000000},{name:'5 小时',left:60,group:'Claude/GPT',reset:2000000}],now+3)
 assert.equal(z.quotaGate('agy',{},now+4).blocked,false)
})
test('legacy quota-paused row without reason cannot resume without fresh positive evidence',()=>{
 const z=policy(),now=1000000,c=chat(),row={by:'codex',kind:'reply',state:'paused',ts:now},r={profiles:{codex:{model:'gpt-any'}}}
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+1).blocked,true)
 z.run("quotas.set('codex',{at:1000100,rows:[{name:'5 小时',left:40,reset:2000000}]})")
 assert.equal(z.retryQuotaGate(c,r,row,null,false,now+101).blocked,false)
})
test('manual eligibility vetoes durable real zero even with later unknown/API interface status and past estimated reset',()=>{
 const z=policy(),now=1000000,c=chat(),row={id:'s',turn:'t',by:'codex',kind:'start',state:'paused',reason:'quota',ts:now}
 z.rememberQuotaReport('codex',[{name:'5 小时',left:0,reset:now+100}],now)
 z.run("quotas.set('codex',{error:'api',at:1000200})")
 assert.equal(z.manualQuotaEligibility(c,row,false,now+201).allowed,false)
 z.run("quotas.set('codex',{error:'unknown',at:1000200})")
 assert.equal(z.manualQuotaEligibility(c,row,false,now+201).allowed,false)
})
test('CodeBuddy unsupported quota interface permits explicit manual-check dialog for quota pause only',()=>{
 const z=policy(),now=1000000,c=chat({lead:'codebuddy'}),row={id:'s',turn:'t',by:'codebuddy',kind:'reply',state:'paused',reason:'quota',ts:now}
 z.rememberProviderQuota('codebuddy',{},now)
 let permit=z.manualQuotaEligibility(c,row,false,now+1)
 assert.equal(permit.allowed,true);assert.equal(permit.mode,'unsupported');assert.match(permit.message,/可能产生费用|承担本次费用/)
 assert.equal(z.quotaGate('codebuddy',{},now+1).blocked,true)
 assert.equal(z.manualQuotaEligibility(c,{...row,state:'ok'},false,now+1).allowed,false)
})
test('manual-check API accounting explicitly warns of possible charges; unknown/stale/missing distinction',()=>{
 const z=policy(),now=1000000,c=chat(),row={id:'s',turn:'t',by:'codex',kind:'reply',state:'paused',reason:'quota',ts:now}
 assert.equal(z.manualQuotaEligibility(c,row,false,now+1).allowed,false)
 z.run("quotas.set('codex',{error:'api',at:1000001})")
 let a=z.manualQuotaEligibility(c,row,false,now+2);assert.equal(a.allowed,true);assert.equal(a.mode,'api');assert.match(a.message,/API 计费.*可能产生 API 费用/)
 assert.equal(z.manualQuotaEligibility(c,row,false,now+400000).allowed,false)
 z.run("quotas.set('codex',{error:'timeout',at:1000001})");assert.equal(z.manualQuotaEligibility(c,row,false,now+2).allowed,false)
 z.run("quotas.set('codex',{error:'trust',at:1000001})");assert.equal(z.manualQuotaEligibility(c,row,false,now+2).allowed,true)
})
test('manual retry identifies the actual blocked descendant and not the main agent',()=>{
 const z=policy(),now=1000000,c=chat({rows:[{id:'b',turn:'t',by:'codebuddy',kind:'delegation',state:'paused',reason:'quota',ts:now}]})
 const root={id:'a',turn:'t',by:'codex',kind:'reply',state:'paused',reason:'quota',waitingChild:'b'}
 z.rememberProviderQuota('codebuddy',{},now)
 let a=z.manualQuotaEligibility(c,root,false,now+1);assert.equal(a.allowed,true);assert.equal(a.agent,'codebuddy');assert.equal(a.rowId,'b')
})
test('one-shot token matches one failed leaf, not sibling/root or consumed token; start token only exact lead step',()=>{
 const z=policy(),token={rowId:'child',agent:'kimi',scope:'*',start:false,consumed:false}
 assert.equal(z.quotaAttemptMatches(token,{id:'child',by:'kimi',kind:'delegation'},{},'codex'),true)
 assert.equal(z.quotaAttemptMatches(token,{id:'sibling',by:'kimi',kind:'help'},{},'codex'),false)
 assert.equal(z.quotaAttemptMatches({...token,consumed:true},{id:'child',by:'kimi',kind:'delegation'},{},'codex'),false)
 const start={rowId:'p',agent:'codex',scope:'*',start:true,consumed:false}
 assert.equal(z.quotaAttemptMatches(start,{id:'new',by:'codex',kind:'reply'},{},'codex'),true)
 assert.equal(z.quotaAttemptMatches(start,{id:'helper',by:'kimi',kind:'help'},{},'codex'),false)
})
test('manual interface check is invalidated when real matching zero arrives before launch',()=>{
 const z=policy(),now=1000000,c=chat(),row={id:'a',turn:'t',by:'codex',state:'paused',reason:'quota',ts:now}
 z.run("quotas.set('codex',{error:'unknown',at:1000001})")
 assert.equal(z.manualQuotaEligibility(c,row,false,now+2).allowed,true)
 z.rememberQuotaReport('codex',[{name:'5 小时',left:0,reset:2000000}],now+3)
 assert.equal(z.manualQuotaEligibility(c,row,false,now+4).allowed,false)
 assert.equal(z.manualQuotaInterface('codex',{},now+4).allowed,false)
})


test('unknown billing and model name alone never infer API or free subscription',()=>{
 const z=policy(),c=chat({collaborate:true,roster:['kimi']})
 z.run("db.profiles.kimi={model:'vendor/api-looking-name',effort:''}")
 const r=z.buildRound(c,'work');assert.deepEqual(list(z.apiBillingRequirements(c,r)).map(x=>x.mode),['unknown','unknown']);assert.equal(z.knownApiBilling('kimi'),null)
})
test('known API main/direct/dynamic recipients each require explicit scoped fee consent',()=>{
 const z=policy(),c=chat({recipients:['kimi'],shareRound:true,shareRoster:['kimi'],collaborate:true,roster:['claude','agy']}),now=1000000
 z.rememberBillingReport('codex','api',[],now);z.rememberBillingReport('kimi','api',[],now)
 z.rememberBillingReport('claude','api',[],now)
 const r=z.buildRound(c,'@Kimi investigate')
 assert.deepEqual(list(z.apiBillingRequirements(c,r)).map(x=>x.agent),['codex','kimi','claude','agy']);assert.equal(z.apiBillingRequirements(c,r).at(-1).mode,'unknown')
 assert.equal(z.knownApiBilling('agy'),null)
})
test('new task keeps recipient and write authority, not stale fee permissions',()=>{
 const z=policy(),c=chat({collaborate:true,roster:['kimi'],apiConsent:[{agent:'kimi',epoch:'old'}]})
 const r=z.buildRound(c,'work')
 assert.equal(r.apiConsent,undefined);assert.deepEqual(list(r.allowed),['codex','kimi']);assert.equal(r.writable,false)
 z.clearDraftAuthorization(c);assert.equal(c.apiConsent,undefined);assert.equal(z.buildRound(c,'next').allowed.length,0)
})
test('changing quota observations do not alter native continuation authority',()=>{
 const z=policy(),c=chat({lead:'agy'}),row={by:'agy',kind:'reply'},settings={model:'gemini-high',effort:'low'}
 const r=z.buildRound({...c,nativeContinuity:true},'work'),before=z.continuityAuthority(r,row,settings,true)
 z.run("quotas.set('agy',{error:'unknown',at:Date.now()})")
 assert.equal(z.continuityAuthority(r,row,settings,true),before)
 z.run("quotas.set('agy',{rows:[{name:'5 小时',group:'Gemini',left:0}],at:Date.now()})")
 assert.equal(z.continuityAuthority(r,row,settings,true),before)
})
test('last confirmed API mode is not silently cleared by failed/unknown result or unrecognized response',()=>{
 const z=policy()
 z.rememberBillingReport('codex','api',[],1000);const old=z.knownApiBilling('codex')
 z.rememberBillingReport('codex','unknown',[],2000)
 assert.equal(z.knownApiBilling('codex').epoch,old.epoch)
 z.rememberBillingReport('codex','',[{name:'unrecognized',left:99}],3000)
 assert.equal(z.knownApiBilling('codex').epoch,old.epoch)
 z.rememberBillingReport('codex','',[{name:'5 小时',left:60,reset:6000}],4000)
 assert.equal(z.knownApiBilling('codex'),null)
})
test('fee approval rejects stale epoch and no-scope provider even if supplied to apply function',()=>{
 const z=policy();z.rememberBillingReport('kimi','api',[],1000);z.rememberBillingReport('claude','api',[],1000)
 const route={},k=z.knownApiBilling('kimi'),cl=z.knownApiBilling('claude')
 z.applyApiApprovals(route,['kimi'],[{agent:'kimi',epoch:'stale'},{agent:'claude',epoch:cl.epoch}])
 assert.equal(route.apiConsent.length,0)
 z.applyApiApprovals(route,['kimi'],[{agent:'kimi',epoch:k.epoch}])
 assert.equal(z.hasApiConsent(route,'kimi'),true);assert.equal(z.hasApiConsent(route,'claude'),false)
})
test('known zero retry does not ask to approve fees just to remain paused',()=>{
 const z=policy(),now=Date.now(),r={profiles:{codex:{}},targets:[],allowed:[]},row={id:'p',turn:'t',by:'codex',kind:'start',state:'paused',reason:'quota'}
 const c=chat({rows:[{turn:'t',kind:'user',route:r},row]})
 z.rememberQuotaReport('codex',[{name:'5 小时',left:0,reset:now+300000}],now)
 z.rememberBillingReport('codex','api',[],now+1)
 assert.equal(z.apiRetryRequirements(c,row).length,0)
})
test('retry fee requirement identifies failing descendant, not unrelated API agents',()=>{
 const z=policy(),now=Date.now(),row={id:'p',turn:'t',by:'codex',kind:'reply',state:'fail',reason:'billing',waitingChild:'d'},d={id:'d',turn:'t',by:'kimi',kind:'delegation',state:'fail',reason:'billing'}
 const c=chat({rows:[{turn:'t',kind:'user',route:{targets:[],allowed:['codex','kimi','claude'],profiles:{}}},row,d]})
 z.rememberBillingReport('kimi','api',[],now);z.rememberBillingReport('claude','api',[],now);z.rememberBillingReport('codex','api',[],now)
 assert.deepEqual(list(z.apiRetryRequirements(c,row)).map(x=>x.agent),['kimi'])
})
test('manual quota eligibility reports API fees when previously confirmed API and latest query unknown',()=>{
 const z=policy(),now=1000000,c=chat(),row={turn:'t',id:'r',by:'codex',kind:'reply',state:'paused',reason:'quota',ts:now}
 z.rememberBillingReport('codex','api',[],now)
 z.run("quotas.set('codex',{error:'unknown',at:1000001})")
 const e=z.manualQuotaEligibility(c,row,false,now+2);assert.equal(e.allowed,true);assert.equal(e.mode,'api');assert.match(e.message,/API 费用/)
})

for(const [input,agent] of [
 ['不要把这份合同发给 @Kimi，请你自己分析。','kimi'],
 ['请不要将这条消息转发给 @Kimi。','kimi'],
 ["Don't send this to @Kimi; analyze the issue.",'kimi'],
 ['Do not share the following with @Claude: confidential example','claude'],
 ['未经允许不要把我的信息告诉 @Claude。','claude'],
 ['Privacy: never disclose this information to @Kimi','kimi']
]){
 test('privacy red-team explicit denial never dispatches even if mistakenly selected: '+input,()=>{
  const z=policy(),c=chat({recipients:[agent],shareRound:true,shareRoster:[agent],collaborate:true,roster:[agent]})
  const r=z.buildRound(c,input);assert.equal(r.targets.length,0);assert.equal(r.allowed.length,0)
  assert.equal(z.buildRound(chat(),input).targets.length,0)
 })
}
test('one click structured selection scopes actual sharing to only selected recipient',()=>{
 const z=policy(),c=chat({recipients:['kimi'],shareRound:true,shareRoster:['kimi'],collaborate:true,roster:['claude'],attachment:{text:'ATTACHMENT_PRIVATE_MARKER'}})
 const r=z.buildRound(c,'CURRENT_PRIVATE_MARKER');assert.deepEqual(list(r.targets),['kimi']);assert.deepEqual(list(r.shareRoster),['kimi'])
 assert.match(z.promptFor(c,r,'','help','kimi','codex'),/CURRENT_PRIVATE_MARKER/);assert.match(z.promptFor(c,r,'','help','kimi','codex'),/ATTACHMENT_PRIVATE_MARKER/)
 assert.doesNotMatch(z.promptFor(c,r,'SCOPED_HELP','delegation','claude','codex'),/CURRENT_PRIVATE_MARKER|ATTACHMENT_PRIVATE_MARKER/)
})
test('adding another recipient cannot silently share old consent; requires explicit task or per-recipient grant',()=>{
 const z=policy(),c=chat({recipients:['kimi','claude'],shareRound:true,shareRoster:['kimi']})
 let r=z.buildRound(c,'private');assert.deepEqual(list(r.needsRecipientTask),['claude'])
 r=z.buildRound({...c,recipientTasks:{claude:'SEPARATE_TASK'}},'private');assert.equal(r.needsRecipientTask.length,0)
 assert.doesNotMatch(z.promptFor(c,r,'SEPARATE_TASK','help','claude','codex'),/【用户本轮原话】|private/)
 z.clearDraftAuthorization(c);assert.equal(z.buildRound(c,'@Kimi').targets.length,0)
})
test('v2 text-derived delegation is revoked on resume, but a v2 single-lead explicit write remains',()=>{
 const z=policy(),c=chat({rows:[{id:'u',turn:'t',by:'me',kind:'user',body:'@Kimi private',route:{authVersion:2,targets:['kimi'],allowed:['codex','kimi'],shareRound:true,writable:true}}]})
 let r=z.recover(c,'t');assert.equal(r.route.authVersion,3);assert.equal(r.route.legacyRecipientsRevoked,true);assert.equal(r.targets.length,0);assert.equal(r.allowed.length,0);assert.equal(r.writable,false);assert.equal(r.shareRound,false)
 const safe=chat({rows:[{id:'u',turn:'t',by:'me',kind:'user',body:'existing main task',route:{authVersion:2,targets:[],allowed:[],writable:true}}]})
 r=z.recover(safe,'t');assert.equal(r.writable,true);assert.equal(r.route.authVersion,3)
})
test('all Agy groups exhausted or unresolved model alias must fail closed',()=>{
 const z=policy(),now=1000000;z.rememberQuotaReport('agy',[{name:'5 小时',group:'Gemini',left:0,reset:2000000},{name:'5 小时',group:'Claude / GPT',left:0,reset:2000000}],now)
 for(const model of ['','unknown','gemini-high','claude-opus'])assert.equal(z.quotaGate('agy',{model},now+1).blocked,true)
})
test('an unknown or zero allowance never changes selected task model or effort',()=>{
 const z=policy(),c=chat({lead:'agy'})
 z.run("db.profiles.agy={model:'gemini-high',effort:'low'}")
 for(const value of [{error:'unknown'},{error:'unsupported'},{rows:[{name:'5 小时',group:'Gemini',left:0}]}]){
  z.run("quotas.set('agy',"+JSON.stringify(value)+")")
  const r=z.buildRound(c,'work')
  assert.equal(r.profiles.agy.model,'gemini-high');assert.equal(r.profiles.agy.effort,'low');assert.equal(r.apiConsent,undefined)
 }
})
test('dynamic model-generated task cannot repeat whole unshared original or attachment verbatim',()=>{
 const z=policy(),c=chat({collaborate:true,roster:['kimi'],attachment:{text:'ATTACH_MARKER_FULL_PRIVATE'}}),r=z.buildRound(c,'ORIGINAL_USER_FULL_PRIVATE')
 assert.equal(z.containsUnapprovedRaw(r,'kimi','Please work on ORIGINAL_USER_FULL_PRIVATE now'),true)
 assert.equal(z.containsUnapprovedRaw(r,'kimi','ATTACH_MARKER_FULL_PRIVATE'),true)
 assert.equal(z.containsUnapprovedRaw(r,'kimi','Read repository and give general suggestions'),false)
 const shared=z.buildRound({...c,shareRound:true,shareRoster:['kimi']},'ORIGINAL_USER_FULL_PRIVATE')
 assert.equal(z.containsUnapprovedRaw(shared,'kimi','ORIGINAL_USER_FULL_PRIVATE'),false)
})
test('session-scoped user billing check never applies to changed model, expiry or confirmed API',()=>{
 const z=policy(),now=Date.now(),c=chat()
 const risk=z.billingRisk('codex',{},now);z.rememberSessionBillingChecks([risk],now)
 assert.equal(z.sessionBillingConfirmed(risk,now+1),true);assert.equal(z.sessionBillingConfirmed(risk,now+31*60000),false)
 const r=z.buildRound(c,'work');assert.equal(z.apiBillingRequirements(c,r).length,1)
 z.run("db.profiles.codex={model:'gpt-other'}");assert.equal(z.apiBillingRequirements(c,z.buildRound(c,'work')).length,1)
 z.rememberBillingReport('codex','api',[],now+1)
 assert.equal(z.apiBillingRequirements(c,z.buildRound(c,'work'))[0].mode,'api')
})
test('native continuity is a per-turn opt-in, authority varies with sharing, billing and write scope',()=>{
 const z=policy(),c=chat({lead:'agy'}),row={by:'agy',kind:'reply'},settings={model:'gemini-high',effort:'low'}
 assert.equal(z.buildRound(c,'task').route.nativeContinuity,false)
 c.nativeContinuity=true;let r=z.buildRound(c,'task');assert.equal(r.route.nativeContinuity,true)
 const a=z.continuityAuthority(r,row,settings,true)
 assert.notEqual(a,z.continuityAuthority(r,row,settings,false))
 assert.notEqual(a,z.continuityAuthority({...r,shareRoster:['kimi']},row,settings,true))
 assert.notEqual(a,z.continuityAuthority(r,row,{...settings,model:'gemini-other'},true))
 z.clearDraftAuthorization(c);assert.equal(z.buildRound(c,'next').route.nativeContinuity,false)
})
test('receipt payload carries actual child row ID and clipped child body in caller prompt, not invented ack',()=>{
 const z=policy(),c=chat({collaborate:true,roster:['kimi']}),r=z.buildRound(c,'main','t')
 const child={id:'child-real-id',turn:'t',by:'kimi',kind:'delegation',state:'ok',body:'CHILD_ACTUAL_RESULT'}
 c.rows.push(child);const p={id:'p',turn:'t',by:'codex',kind:'reply',chain:[{child:child.id,before:'requested help'}]}
 const payload=z.receiptPayloads(c,r,p)[0].payload
 assert.match(payload,/child-real-id.*CHILD_ACTUAL_RESULT/);assert.ok(z.promptFor(c,r,'','reply','codex','me',p,'nonce').includes(payload))
 assert.equal(child.mail,undefined)
})


test('write lease excludes other turns across parent and child project paths even between process calls',()=>{
 const z=policy()
 z.run("runs.set('a',{});writeLeases.set('a','/tmp/project')")
 assert.match(z.run("queueReason({turn:'b',agent:'agy',path:'/tmp/project/sub',readOnly:true},0)"),/写任务/)
 assert.equal(z.run("queueReason({turn:'a',agent:'agy',path:'/tmp/project',readOnly:true},0)"),'')
 assert.equal(z.run("queueReason({turn:'b',agent:'agy',path:'/tmp/other',readOnly:true},0)"),'')
 z.run("releaseWriteLease('a')")
 assert.equal(z.run("writeLeases.size"),1)
 z.run("runs.delete('a');releaseWriteLease('a')")
 assert.equal(z.run("writeLeases.size"),0)
})
test('lease owner resumes ahead of a conflicting queued outsider without self deadlock',()=>{
 const z=policy()
 z.run("runs.set('a',{});writeLeases.set('a','/tmp/project');waiting.push({turn:'b',agent:'kimi',path:'/tmp/project',readOnly:false})")
 assert.equal(z.run("queueReason({turn:'a',agent:'agy',path:'/tmp/project',readOnly:true,turnWrite:true},1)"),'')
 assert.match(z.run("queueReason(waiting[0],0)"),/写任务/)
 z.run("active.set('process',{turn:'a',agent:'codex',path:'/tmp/project',readOnly:true})")
 assert.match(z.run("queueReason({turn:'a',agent:'agy',path:'/tmp/project',readOnly:false},1)"),/读写/)
})
test('provider calls and quota query share one slot per provider but different providers remain concurrent',()=>{
 const z=policy()
 z.run("active.set('same',{turn:'a',agent:'codex',path:'/tmp/one',readOnly:true})")
 assert.match(z.run("queueReason({turn:'b',agent:'codex',path:'/tmp/two',readOnly:true},0)"),/伙伴/)
 assert.equal(z.run("queueReason({turn:'b',agent:'agy',path:'/tmp/two',readOnly:true},0)"),'')
 z.run("quotaJob={id:'q',agent:'agy'}")
 assert.match(z.run("queueReason({turn:'b',agent:'agy',path:'/tmp/two',readOnly:true},0)"),/伙伴/)
})
test('write lease stays until stopped native process really exits',()=>{
 const z=policy()
 z.run("writeLeases.set('a','/tmp/project');active.set('same',{turn:'a',agent:'codex',path:'/tmp/project',readOnly:false});releaseWriteLease('a')")
 assert.equal(z.run("writeLeases.has('a')"),true)
 z.run("active.delete('same');releaseWriteLease('a')")
 assert.equal(z.run("writeLeases.has('a')"),false)
})
test('uncertain or previously launched failed write requires an explicit review; preflight-only and read-only do not',()=>{
 const z=policy(),fn=z.run("writeRetryNeedsReview")
 const row={id:'r',turn:'t'}
 assert.equal(fn({rows:[{turn:'t',readOnly:false,launched:true,state:'fail'}]},row),true)
 assert.equal(fn({rows:[{turn:'t',readOnly:false,launched:false,state:'fail'}]},row),false)
 assert.equal(fn({rows:[{turn:'t',uncertainWrite:true}]},row),true)
 assert.equal(fn({rows:[{turn:'t',readOnly:true,launched:true,state:'fail'}]},row),false)
 assert.equal(fn({rows:[{turn:'different',uncertainWrite:true}]},row),false)
})
test('remembered unknown billing observation does not authorize a new turn',()=>{
 const z=policy(),now=Date.now(),risk=z.billingRisk('codex',{},now)
 z.rememberSessionBillingChecks([risk],now)
 assert.equal(z.sessionBillingConfirmed(risk,now+1),true)
 assert.equal(z.hasApiConsent({profiles:{codex:{}}},'codex',{}),false)
})


// Renderer boundary tests only: capture outgoing bridge envelopes and supply
// labelled result fixtures. No process/model is mocked or claimed as E2E.
function advisoryHarness(lead='codebuddy'){
 const envelopes=[],toasts=[]
 const box=vm.createContext({window:{webkit:{messageHandlers:{desk:{postMessage:m=>envelopes.push(JSON.parse(JSON.stringify(m)))}}}},crypto:webcrypto,render(){},beginTurn(){},toast:m=>toasts.push(m)})
 vm.runInContext(raw,box)
 const run=code=>vm.runInContext(code,box)
 run("ids.push(...adapters);db={chats:[],active:'',profiles:{}};loaded=true;openLead("+JSON.stringify(lead)+")")
 const send=value=>run("submit("+JSON.stringify(value)+")")
 const requests=()=>envelopes.filter(x=>x.op==='run')
 const result=(m)=>run("window.receive("+JSON.stringify({op:'result',id:requests().at(-1).id,started:true,...m})+")")
 return {run,send,requests,result,envelopes,toasts}
}
for(const [agent,report] of [
 ['codebuddy',null],['kimi',{error:'permission'}],['mcode',{error:'unknown'}],
 ['claude',{error:'trust'}],['agy',{error:'api'}],['codex',{at:1,rows:[{name:'5 小时',left:0,reset:2}]}],
 ['codex',{at:Date.now(),rows:[{name:'5 小时',left:0,reset:Date.now()+100000}]}]
]){
 test('advisory bridge dispatch '+agent+' '+(report?.error||'missing/zero'),async()=>{
  const h=advisoryHarness(agent)
  if(report)h.run("quotas.set("+JSON.stringify(agent)+","+JSON.stringify(report)+")")
  const done=h.send('unit task')
  assert.equal(h.requests().length,1);assert.equal(h.requests()[0].agent,agent)
  assert.equal(h.requests()[0].readOnly,true)
  assert.equal(h.requests()[0].billingConsent,undefined);assert.equal(h.requests()[0].billingToken,undefined)
  assert.equal(h.requests()[0].model,'');assert.equal(h.requests()[0].effort,'')
  assert.equal(h.envelopes.some(x=>x.op==='quota'),false)
  h.result({ok:true,text:'fixture terminal response'});await done
 })
}
test('actual-result quota classifier pauses, no automatic retry, explicit retry of same CLI needs no lookup',async()=>{
 const h=advisoryHarness('codebuddy'),first=h.send('unit task')
 h.result({ok:false,reason:'quota',text:'HTTP 429'});await first
 assert.equal(h.requests().length,1);assert.equal(h.run("current().rows.at(-1).state"),'paused')
 assert.match(h.run("current().rows.at(-1).body"),/不会自动重试/)
 assert.equal(h.envelopes.some(x=>x.op==='quota'),false)
 const row=h.run("current().rows.at(-1).id");const retry=h.run("retry("+JSON.stringify(row)+")")
 assert.equal(h.requests().length,2);assert.equal(h.requests()[1].agent,'codebuddy')
 assert.equal(h.requests()[0].model,h.requests()[1].model)
 h.result({ok:true,text:'fixture recovery'});await retry
 assert.equal(h.run("current().rows.at(-1).state"),'ok')
})
test('write failure remains uncertain and direct retry blocked until explicit review',async()=>{
 const h=advisoryHarness('kimi');h.run("current().access='write'")
 const first=h.send('unit task');assert.equal(h.requests()[0].readOnly,false)
 h.result({ok:false,reason:'quota',text:'HTTP 429'});await first
 const row=h.run("current().rows.at(-1).id")
 await h.run("retry("+JSON.stringify(row)+")")
 assert.equal(h.requests().length,1);assert.match(h.toasts.at(-1),/写入结果未确认/)
})
test('independent providers dispatch concurrently without quota lookup',async()=>{
 const h=advisoryHarness('kimi'),first=h.send('first independent')
 h.run("openLead('mcode')");const second=h.send('second independent')
 assert.deepEqual(h.requests().map(x=>x.agent),['kimi','mcode'])
 assert.equal(h.envelopes.some(x=>x.op==='quota'),false)
 for(const x of h.requests())h.run("window.receive("+JSON.stringify({op:'result',id:x.id,started:true,ok:true,text:'fixture result'})+")")
 await Promise.all([first,second])
})

// Deterministic coverage of every directed pair using production authorization,
// handoff parser/choices, actual prompt construction and receipt construction.
// This is not 30 provider calls and never substitutes for live process acceptance.
const directedProviders=['codex','agy','kimi','mcode','claude','codebuddy']
for(const lead of directedProviders) for(const partner of directedProviders) if(lead!==partner){
 test('directed production route '+lead+' -> '+partner,()=>{
  const z=policy(),rootMessage='ORIGINAL_PRIVATE_MARKER',attachment='ATTACHMENT_PRIVATE_MARKER',task='SCOPED_CHILD_TASK',result='CHILD_RESULT_MARKER'
  const c=chat({lead,collaborate:true,roster:[partner],attachment:{text:attachment},rows:past()})
  const r=z.buildRound(c,rootMessage,'route-turn')
  const parent={id:'parent',turn:r.id,by:lead,kind:'reply',state:'run'}
  assert.deepEqual(list(r.allowed),[lead,partner])
  assert.deepEqual(list(r.targets),[])
  assert.equal(r.writable,false)
  assert.deepEqual(list(z.handoffChoices(c,r,parent)),[partner])
  const action=z.parseHandoff(wrap('pair-nonce',partner,task),'pair-nonce')
  assert.equal(action.to,partner);assert.equal(action.task,task)
  assert.equal(z.inspectHandoff(wrap('stale-nonce',partner,task),'pair-nonce').kind,'none')
  c.rows.push(parent)
  const child={id:'child',turn:r.id,by:partner,kind:'delegation',parentId:parent.id,state:'ok',body:result}
  c.rows.push(child)
  assert.deepEqual(list(z.handoffChoices(c,r,child)),[],'ancestor is never an allowed loop-back dispatch')
  const childPrompt=z.promptFor(c,r,task,'delegation',partner,lead,child,'child-nonce')
  assert.match(childPrompt,/SCOPED_CHILD_TASK/)
  assert.doesNotMatch(childPrompt,/ORIGINAL_PRIVATE_MARKER|ATTACHMENT_PRIVATE_MARKER|PRIVATE_OLD/)
  parent.chain=[{child:child.id,before:'requested help'}]
  const receipt=z.receiptPayloads(c,r,parent)
  assert.equal(receipt.length,1);assert.equal(receipt[0].child.id,child.id)
  assert.match(receipt[0].payload,/child.*CHILD_RESULT_MARKER/)
  assert.ok(z.promptFor(c,r,'','reply',lead,'me',parent,'new-nonce').includes(receipt[0].payload))
  const absent=z.buildRound(chat({lead,collaborate:true,roster:[]}),rootMessage)
  assert.deepEqual(list(z.handoffChoices(c,absent,parent)),[])
  const forbidden=z.buildRound(c,'不要找任何人')
  assert.deepEqual(list(z.handoffChoices(c,forbidden,parent)),[])
  const direct=chat({lead,recipients:[partner],recipientTasks:{[partner]:task},attachment:{text:attachment}})
  const d=z.buildRound(direct,rootMessage)
  assert.deepEqual(list(d.targets),[partner]);assert.deepEqual(list(d.needsRecipientTask),[])
  const dPrompt=z.promptFor(direct,d,task,'help',partner,lead)
  assert.match(dPrompt,/SCOPED_CHILD_TASK/);assert.doesNotMatch(dPrompt,/ORIGINAL_PRIVATE_MARKER|ATTACHMENT_PRIVATE_MARKER/)
 })
}
