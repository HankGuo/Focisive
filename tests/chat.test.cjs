const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),a=require('node:assert/strict')
const source=path.resolve(process.env.CHAT_PATH||'src/chat.js'),raw=fs.readFileSync(source,'utf8')
const list=x=>Array.from(x), tick=()=>new Promise(r=>setImmediate(r))
const direct=raw.includes('function archiveTurn(')
function rig(state={}){
 const calls=[],stops=[],warn=[],saves=[];
 const ctx=vm.createContext({window:{webkit:{messageHandlers:{desk:{postMessage(m){if(m.op==='run')calls.push(m);if(m.op==='stop')stops.push(m.id);if(m.op==='save')saves.push(JSON.parse(JSON.stringify(m.state)))}}}}},toast:s=>warn.push(s),render(){},beginTurn(){}})
 vm.runInContext(raw,ctx,{filename:source})
 const evaluate=t=>vm.runInContext(t,ctx)
 const api=evaluate('({intent,asTasks,buildRound,promptFor,stopTurn,submit,openLead,current,pending,retry,activate,runs,receive:window.receive,originMatch,ids,...(typeof applySettings==="function"?{applySettings,contextFor,separate,interim,archiveTurn}:{} )})')
 const answer=async(i,text='已收到',ok=true)=>{const call=calls.at(i);a.ok(call);api.receive({op:'result',id:call.id,ok,text});await tick()}
 if(raw.includes('function addMember(')&&!Object.keys(state).length)state={members:evaluate('adapters.slice()')}
 api.receive({op:'init',state})
 return {...api,calls,stops,warn,saves,answer,evaluate}
}
const lang=[
 ['你去找 Kimi','kimi'],['@Kimi @CodeBuddy','kimi codebuddy'],['@所有人','agy kimi mcode claude codebuddy'],['大家协调一下','agy kimi mcode claude codebuddy'],['请教一下反重力','agy'],['@kimi @Kimi @Codex','kimi'],['@Kimi Code','kimi'],['＠Claude Code','claude'],['请让 MQoder 来核对','mcode'],['找 CloudBody','codebuddy'],['请问CloudQoder会怎么做',''],['和 Kimi 聊','kimi'],['不要找 Kimi。去找 mcode','mcode'],['除了Kimi，其他人来讨论','agy mcode claude codebuddy'],['@unknown',''],['你觉得Kimi会怎么看？',''],['邮件 hank@kimi.net',''],['https://x.org/@Kimi',''],['“你去找 Kimi”',''],['「@Kimi」',''],['`@Kimi`',''],['```md\n@Kimi\n```',''],['给我介绍Kimi',''],['去找Kimi、Claude和CodeBuddy','kimi claude codebuddy'],['别找任何人',''],['联系 CodeBuddy','codebuddy'],['@Kimi_2 @Kimi123 @CodexPro',''],['顺便让Kimi把把关','kimi'],['@all','agy kimi mcode claude codebuddy'],['@Claude @云','claude'],['不要让大家参与','']
]
for(const [i,[s,want]] of lang.entries())test('U'+(i+1)+' '+s.replace(/\n/g,' '),()=>a.equal(rig().intent(s,'codex').targets.join(' '),want))
for(const [i,k] of ['codex','agy','kimi','mcode','claude','codebuddy'].entries())test('U'+(32+i)+' 主持 '+k,()=>{const z=rig();z.openLead(k);a.equal(z.current().lead,k);const who=z.intent('@所有人',k);a.equal(who.targets.length,5);a.ok(!who.targets.includes(k))})
test('U38 解析接力时跳过代码块、段落与未知成员',()=>a.equal(rig().asTasks('请 @kimi 参会\n```\n@CodeBuddy 不调\n```\n@陌生人 不调\n• @Claude Code 复核\n@Kimi 起名').map(x=>x[0]).join(','),'claude,kimi'))
test('U39 空消息和超长',async()=>{let z=rig();await z.submit(' \t\n');await z.submit('水'.repeat(9001));a.equal(z.calls.length,0);a.equal(z.warn.length,1)})
for(const n of [8999,9000])test('U'+(40+n-8999)+' 字符 '+n,async()=>{let z=rig();let x=z.submit('汉'.repeat(n));await z.answer(0);await x;a.equal(z.calls.length,1)})
test('U42 去重回调与重复发送',async()=>{const z=rig();let x=z.submit('我');await z.submit(direct?'我':'重复');a.equal(z.calls.length,1);await z.answer(0,'原话');await z.answer(0,'迟到');await x;a.equal(z.current().rows.at(-1).body,'原话');a.equal(z.pending.size,0)})
if(!direct)test('U43 A → B → C → A 闭环',async()=>{const z=rig();const x=z.submit('找Kimi');await z.answer(0,'@Claude 复核\n@Claude 重复');await z.answer(1,'@Kimi 再试\n@Codex 收尾');await z.answer(2,'结论');await x;a.equal(z.calls.map(i=>i.agent).join(),'kimi,claude,codex')})
test('U44 全员乱序与并发上限',async()=>{const z=rig();let x=z.submit('让大家分工');await z.answer(0,'@Kimi 校对');a.equal(z.pending.size,3);a.equal(z.current().rows.filter(i=>i.state==='queued').length,2);for(const n of [3,2,1,5,4])await z.answer(n,'回信'+n);a.equal(z.calls.length,7);a.match(z.calls[6].prompt,/回信5/);await z.answer(6);await x;a.equal(z.runs.size,0)})
if(!direct)test('U45 主持自行委派并收尾',async()=>{let z=rig();let x=z.submit('请组织合适的人');await z.answer(0,'@mcode 估算');a.equal(z.calls[1].agent,'mcode');await z.answer(1);await z.answer(2);await x})
test('U46 非委派问答的提及不转发',async()=>{const z=rig();let x=z.submit('解释一下');await z.answer(0,'@Kimi 只是一个例子');await x;a.equal(z.calls.length,1)})
if(!direct)test('U47 失败成员不计成功',async()=>{const z=rig();let x=z.submit('@Kimi @CodeBuddy');await z.answer(0,'错误',false);await z.answer(1);a.match(z.calls[2].prompt,/Kimi（没有收到有效答复）/);await z.answer(2);await x})
test('U48 全失败不付费汇总',async()=>{const z=rig();const x=z.submit('找Kimi');await z.answer(0,'错误',false);await x;a.equal(z.calls.length,1)})
if(!direct)test('U49 只重试失败成员与连点',async()=>{const z=rig();let x=z.submit('找Kimi');await z.answer(0,'错误',false);await x;let row=z.current().rows.at(-1);let y=z.retry(row.id);await z.retry(row.id);await z.answer(1,'成功');await y;await z.retry(row.id);await z.retry('missing');a.equal(z.calls.length,2);a.equal(row.body,'成功')})
for(const [n,s] of ['初次单聊','@大家'].entries())test('U'+(50+n)+' 在初始请求阶段停止 '+s,async()=>{let z=rig(),c=z.current();let x=z.submit(s);z.stopTurn(c);z.stopTurn(c);await z.answer(0);await x;a.equal(z.calls.length,1);a.equal(c.rows.at(-1).state,'stopped')})
test('U52 排队、在途全停，旧回信不得覆盖新轮',async()=>{let z=rig(),x=z.submit('大家一起做');await z.answer(0);let c=z.current();z.stopTurn(c);let y=z.submit('新轮');await z.answer(1,'失效');await z.answer(4,'有效');await Promise.all([x,y]);a.equal(z.stops.length,3);a.equal(c.rows.filter(x=>x.state==='stopped').length,5);a.equal(c.rows.at(-1).body,'有效')})
if(!direct)test('U53 同一人两个对话晚到',async()=>{let z=rig(),first=z.current(),x=z.submit('A');z.receive({op:'new'});let second=z.current();let y=z.submit('B');await z.answer(1,'给B');await z.answer(0,'给A');await Promise.all([x,y]);a.notEqual(first.id,second.id);a.equal(second.rows.at(-1).body,'给B');a.ok(first.unread);z.activate(first);a.equal(first.rows.at(-1).body,'给A');a.ok(!first.unread)})
test('U54 重启不重发',async()=>{const z=rig();let x=z.submit('大家一起做');await z.answer(0);let saved=z.saves.at(-1);z.stopTurn(z.current());await x;const y=rig(saved);a.equal(y.calls.length,0);a.equal(y.current().rows.filter(i=>i.state==='stopped').length,5)})
test('U55 持久化异常提示',()=>{const z=rig();z.receive({op:'fatal',text:'无法载入'});z.receive({op:'error',text:'保存失败'});a.deepEqual(z.warn,['无法载入','保存失败'])})
test('U56 上下文14条、2400单条、9600合计',()=>{let z=rig();let c=z.current();c.rows=Array.from({length:15},(_,i)=>({by:'me',body:'h'+i,state:'ok'}));let v=z.buildRound(c,'x');a.ok(!v.context.includes('h0'));a.equal(v.context.split('\n').length,14);c.rows=c.rows.slice(0,1);c.rows[0].body='水'.repeat(2400)+'尾';a.ok(!z.buildRound(c,'x').context.includes('尾'));c.rows=Array(8).fill(c.rows[0]);a.equal(z.buildRound(c,'x').context.length,9600)})
test('U57 单份证据限制与失败隔离',()=>{let z=rig();let c=z.current(),r=z.buildRound(c,'x');c.rows=[{by:'kimi',turn:r.id,kind:'help',state:'ok',body:'甲'.repeat(2300)+'多余'},{by:'agy',turn:r.id,kind:'help',state:'fail',body:'不该转发'}];let s=z.promptFor(c,r,'','summary','codex','me');a.ok(s.includes('甲'.repeat(2300)));a.doesNotMatch(s,/多余|不该转发/)})
test('U58 跨接力遵循排除名单',async()=>{let z=rig();let x=z.submit('找 Kimi，别找 mcode');await z.answer(0,'@mcode 复查');a.equal(z.calls[1].agent,'codex');await z.answer(1);await x})
test('U59 伪造的结果 id 不入账',()=>{let z=rig();z.receive({op:'result',id:'unknown',text:'过期',ok:true});a.equal(z.current().rows.length,0)})
if(!direct)test('U60 同一批回复顺序24种',async()=>{const seq=[[1,2,3],[2,1,3],[1,3,2],[2,3,1],[3,2,1],[3,1,2]];for(const q of seq)for(const p of [[4,5],[5,4]])for(const failing of [0,2]){const z=rig(),x=z.submit('让大家分工');await z.answer(0);for(const i of [...q,...p])await z.answer(i,'Reply'+i,i!==failing);a.equal(z.pending.size,1);await z.answer(6);await x;a.equal(z.calls.length,7);a.equal(z.pending.size,0)}})
if(process.env.PROBE){
 const red=[['@Kimi 和 @CodeBuddy 分别做一件事','kimi codebuddy'],['“回信”是术语，大家一起讨论是什么意思？',''],['例句 "你去找Kimi" 不用执行',''],['不用查日志，分别请 Kimi 和 Claude 给意见','kimi claude'],['去找 Kimi, 告诉他别联系 CodeBuddy','kimi'],['帮我翻译 "@Kimi 复核"',''],['请叫 Kimi, Claude, mcode 一起来','kimi claude mcode']]
 for(const [i,[s,want]] of red.entries())test('R'+(i+1)+' '+s,()=>a.equal(rig().intent(s,'codex').targets.join(' '),want))
 test('R8 主持计划失败后不再分发未批准的空分工',async()=>{let z=rig();let x=z.submit('让大家分工');await z.answer(0,'额度耗尽',false);let n=z.calls.length;z.stopTurn(z.current());await x;a.equal(n,1)})
 test('R9 上下文截断标记',()=>{let z=rig(),c=z.current();c.rows=[{by:'me',state:'ok',body:'水'.repeat(2500)}];a.match(z.buildRound(c,'x').context,/截断|节选|省略/)})
 test('R10 UTF-16 不拆 emoji',()=>{let z=rig(),c=z.current();c.rows=[{by:'me',state:'ok',body:'水'.repeat(2399)+'🐬'}];a.ok(z.buildRound(c,'x').context.isWellFormed())})
 test('R11 半个代码块不触发邀请',()=>a.equal(rig().intent('下面是例子\n```\n@Kimi 是写法','codex').targets.length,0))
}


if(process.env.WORKSPACE){
 test('W1 命令重新检测更新状态，不动草稿',()=>{const z=rig();z.current().draft="我的草稿";z.receive({op:'members',entries:{kimi:'/test/kimi'}});a.equal(z.evaluate('localEntries.kimi'),'/test/kimi');a.equal(z.current().draft,'我的草稿')})
 test('W2 未知对话及空目录回执无效',()=>{const z=rig();const c=z.current();for(const [thread,path] of [['missing','/x'],[c.id,'']])z.receive({op:'project',thread,path});a.equal(c.project,undefined)})
 test('W3 关联项目持久化且不可改绑',()=>{const z=rig();for(const path of ['/one','/two'])z.receive({op:'project',thread:z.current().id,path});a.equal(z.saves.at(-1).chats[0].project,'/one');a.equal(rig(z.saves.at(-1)).current().project,'/one')})
 if(!direct)test('W4 新私聊不复用空项目',()=>{const z=rig();const c=z.current();z.receive({op:'project',thread:c.id,path:'/one'});z.openLead('codex',true);a.notEqual(z.current().id,c.id);a.equal(z.current().project,undefined)})
 test('W5 有消息后禁止改绑',async()=>{const z=rig();const q=z.submit('你好');z.receive({op:'project',thread:z.current().id,path:'/late'});a.equal(z.current().project,undefined);await z.answer(0);await q})
 if(!direct)test('W6 接力与汇总目录一致，旧私聊内容不外传',async()=>{const z=rig();let q=z.submit('PRIVATE_MARKER');await z.answer(0);await q;z.openLead('codex',true);z.receive({op:'project',thread:z.current().id,path:'/中文 A'});q=z.submit('找 Kimi');await z.answer(1,'@Claude 接力');await z.answer(2);await z.answer(3);await q;a.equal(z.calls.length,4);for(const x of z.calls.slice(1)){a.equal(x.project,'/中文 A');a.match(x.prompt,/TASK\.md/);a.doesNotMatch(x.prompt,/PRIVATE_MARKER/)}})
 test('W7 说明到场的其他成员不是再次全员分工',()=>{const z=rig();const r=z.intent('@Kimi 做记录，再列实际到场的其他成员。','codex');a.equal(r.plan,false);a.equal(r.targets.join(' '),'kimi')})
 test('W8 只点名五人时不多跑主持分工',()=>{const z=rig();const r=z.intent('@Kimi @Antigravity @mcode @Claude @CodeBuddy 请各自只读当前目录 TASK.md，再列实际到场的其他成员。','codex');a.equal(r.targets.length,5);a.equal(r.plan,false)})
}


if(process.env.WORKSPACE)test('W9 通知所有人仍应触发分工',()=>{const r=rig().intent('通知所有人','codex');a.equal(r.targets.length,5);a.equal(r.plan,true)})

if(direct){
const loadCfg=(z,policy='wait',path='/A',brief='共享标记')=>z.applySettings(path,brief,policy,30)
const sequence=z=>z.calls.map(x=>x.agent).join(',')
test('U43 路由服从用户，受邀者无权扩员',async()=>{const z=rig(),q=z.submit('找Kimi');await z.answer(0,'@Claude 复核');await z.answer(1);await q;a.equal(sequence(z),'kimi,codex')})
test('U45 分工超出指定名单不扩员',async()=>{const z=rig(),q=z.submit('@Kimi @Claude 请协调分工');await z.answer(0,'@CodeBuddy 不允许\\n@Claude 复查');a.equal(sequence(z),'codex,kimi,claude');await z.answer(1);await z.answer(2);await z.answer(3);await q})
test('U47 选择先出草稿，只读且标失联',async()=>{const z=rig();loadCfg(z,'draft');let q=z.submit('@Kimi @CodeBuddy');await z.answer(0,'错误',false);await z.answer(1);a.match(z.calls[2].prompt,/Kimi（没有收到有效答复）/);a.ok(z.calls[2].readOnly);await z.answer(2);await q})
test('U49 单人重试连点，补齐后由原主控汇总',async()=>{const z=rig();const q=z.submit('找 Kimi');await z.answer(0,'额度已耗尽',false);await q;const x=z.current().rows.at(-1);a.equal(x.state,'paused');const again=z.retry(x.id);await z.retry(x.id);a.equal(z.calls.length,2);await z.answer(1);await z.answer(2);await again;await z.retry(x.id);a.equal(sequence(z),'kimi,kimi,codex')})
test('U53 同一伙伴不同项目晚到',async()=>{const z=rig();const a1=z.current(),q=z.submit('A');loadCfg(z);const a2=z.current(),q2=z.submit('B');await z.answer(1,'B');await z.answer(0,'A');await Promise.all([q,q2]);a.ok(a1.unread);a.equal(a2.rows[1].body,'B');z.activate(a1);a.equal(a1.rows[1].body,'A')})
test('U60 24 种乱序含故障，名额滚动释放，草稿只读',async()=>{for(const o of [[1,2,3],[2,1,3],[1,3,2],[2,3,1],[3,2,1],[3,1,2]])for(const end of [[4,5],[5,4]])for(const fail of [0,2]){const z=rig();loadCfg(z,'draft');const x=z.submit('让大家分工，最后写入文件');await z.answer(0);await z.answer(o[0],'first',o[0]!==fail);a.equal(z.calls.length,5);a.equal(z.pending.size,3);for(const i of [o[1],o[2],...end])await z.answer(i,'reply',i!==fail);a.equal(z.pending.size,1);a.equal(z.calls.at(-1).readOnly,!!fail);await z.answer(6);await x;a.equal(z.calls.length,7)}})
test('W4 一位伙伴在同一空间继续，切回个人空间不串话',()=>{const z=rig(),old=z.current();loadCfg(z);const current=z.current();z.openLead('kimi');a.equal(z.current().project,'/A');z.openLead('codex');a.equal(z.current().id,current.id);loadCfg(z,'wait','');a.equal(z.current().id,old.id)})
test('W6 共享说明，不泄露旧私聊和间接私聊',async()=>{const z=rig();loadCfg(z);const q=z.submit('PRIVATE_MARKER');await z.answer(0);await q;const q2=z.submit('找 Kimi');a.doesNotMatch(z.calls[1].prompt,/PRIVATE_MARKER/);await z.answer(1);await z.answer(2);await q2;for(const x of z.calls){a.equal(x.project,'/A');a.match(x.prompt,/共享标记/);a.equal(x.minutes,30)}})
test('D01 先找人再找人用接力，描述汇总顺序保持并行',()=>{const z=rig();const next=t=>z.buildRound(z.current(),t).serial;a.equal(next('先找 Kimi，再请 Claude 给建议'),true);a.equal(next('@Kimi @Claude 先写自己的答案，再列到场的人'),false)})
test('D02 接力断点与恢复，只让下一位读上游',async()=>{const z=rig();const q=z.submit('先找 Kimi，再找 Claude');a.equal(z.calls.length,1);await z.answer(0,'429',false);await q;a.equal(z.calls.length,1);const r=z.retry(z.current().rows[1].id);await z.answer(1,'信标-上游');a.match(z.calls[2].prompt,/信标-上游/);await z.answer(2);await z.answer(3);await r;a.equal(sequence(z),'kimi,kimi,claude,codex')})
test('D03 独立限额后主控先出只读摘要，改派保留成功者',async()=>{const z=rig();z.openLead('agy');const q=z.submit('@Kimi @Codex 复核，再由主控写入文件');await z.answer(0,'额度',false);await z.answer(1,'通过 B');await q;const row=z.current().rows[1];a.equal(z.calls.length,2);const partial=z.interim(row.turn);a.ok(z.calls[2].readOnly);await z.answer(2,'草稿');await partial;await z.retry(row.id,'codex');a.equal(z.calls.length,3);const swap=z.retry(row.id,'claude');a.match(z.calls[3].prompt,/接替 Kimi/);await z.answer(3);a.match(z.calls[4].prompt,/通过 B/);a.ok(!z.calls[4].readOnly);await z.answer(4);await swap;a.equal(sequence(z),'kimi,codex,agy,claude,agy');a.ok(z.current().rows.find(x=>x.body==='草稿').obsolete)})
test('D04 主控总结失败只补总结',async()=>{const z=rig(),q=z.submit('找 Kimi');await z.answer(0);await z.answer(1,'429',false);await q;const t=z.retry(z.current().rows.at(-1).id);await z.answer(2);await t;a.equal(sequence(z),'kimi,codex,codex')})
test('D05 同项目不能交错写，独立项目可并行',async()=>{const z=rig();loadCfg(z);const q=z.submit('写 1');z.openLead('agy');const w=z.submit('写 2');a.equal(z.calls.length,1);loadCfg(z,'wait','/B');const b=z.submit('无关项目');a.equal(z.calls.length,2);await z.answer(1);await z.answer(0);a.equal(z.calls[2].project,'/A');await z.answer(2);await Promise.all([q,w,b])})
test('D06 新话题不再引用之前消息',async()=>{const z=rig();loadCfg(z);const q=z.submit('旧话题');await z.answer(0);await q;z.separate();const y=z.submit('新话题');a.doesNotMatch(z.calls[1].prompt,/旧话题/);a.match(z.calls[1].prompt,/共享标记/);await z.answer(1);await y})
test('D07 重启恢复额度暂停，保留原共享说明，不重复调成功者',async()=>{const z=rig();loadCfg(z);const q=z.submit('找 Kimi 和 Claude');await z.answer(0,'额度不足',false);await z.answer(1,'有效');await q;const w=rig(JSON.parse(JSON.stringify(z.saves.at(-1))));a.equal(w.calls.length,0);loadCfg(w,'wait','/A','更新的说明');const r=w.retry(w.current().rows[1].id);a.match(w.calls[0].prompt,/共享标记/);await w.answer(0);await w.answer(1);await r;a.equal(sequence(w),'kimi,codex')})
test('D08 终止等待后不再扣费',async()=>{const z=rig();const q=z.submit('找 Kimi');await z.answer(0,'额度不足',false);await q;const row=z.current().rows[1];z.archiveTurn(row.turn);await z.retry(row.id);a.equal(z.calls.length,1)})
test('D09 限额分工阶段失败，恢复后只补一次分工',async()=>{let z=rig(),q=z.submit('@Kimi @Claude 协调分工');await z.answer(0,'429',false);await q;let t=z.retry(z.current().rows[1].id);await z.answer(1,'@Kimi 估算\n@Claude 复核');a.match(z.calls[2].prompt,/估算/);await z.answer(2);await z.answer(3);await z.answer(4);await t;a.equal(sequence(z),'codex,codex,kimi,claude,codex')})
test('D10 不带标点的排除与指定人',()=>a.equal(rig().intent('别找 Kimi 只问 Claude','codex').targets.join(),'claude'))
 test('D11 点名单个@和未用@的伙伴',()=>a.equal(rig().intent('@Kimi 和 Claude','codex').targets.join(),'kimi,claude'))
 test('D12 等上游做完再找下一位',()=>{const z=rig(),r=z.buildRound(z.current(),'等 Kimi 做完再找 Claude');a.equal(r.targets.join(),'kimi,claude');a.ok(r.serial)})
 test('D13 先列人名后用 @ 仍按原用户顺序',()=>a.equal(rig().intent('你去找 Kimi 和 @Claude，@CodeBuddy 一起看','codex').targets.join(),'kimi,claude,codebuddy'))
 test('D14 桥接无界面的目录回执保持原对话',()=>{const z=rig(),c=z.current();z.receive({op:'library',path:'/tmp/目录'});a.equal(z.current(),c)})
 test('D15 手动更换接替者，不能选未安装的人',async()=>{const z=rig();const q=z.submit('找Kimi');await z.answer(0,'额度不足',false);await q;z.receive({op:'members',entries:{codex:'a'}});await z.retry(z.current().rows[1].id,'agy');a.equal(z.calls.length,1)})
 test('D16 主控额度耗尽不会自行换人',async()=>{const z=rig();z.openLead('agy');const q=z.submit('给我一点意见');await z.answer(0,'429',false);await q;const x=z.current().rows.at(-1);await z.retry(x.id,'claude');a.equal(sequence(z),'agy');a.equal(x.state,'paused')})
 test('D17 主目录与子目录不能同时写',async()=>{const z=rig();loadCfg(z);const q=z.submit('写');loadCfg(z,'wait','/A/sub');const w=z.submit('写');a.equal(z.calls.length,1);z.stopTurn(z.current());await z.answer(0);await Promise.all([q,w]);a.equal(z.calls.length,1)})
 test('D18 取消等待不会误停正在运行者',async()=>{const z=rig();loadCfg(z);const x=z.submit('写入');z.openLead('agy');const y=z.submit('找 Kimi');a.equal(z.calls.length,1);z.stopTurn(z.current());a.equal(z.stops.length,0);await z.answer(0);await Promise.all([x,y]);a.equal(z.calls.length,1)})
 test('D19 多人讨论时成功的回信不泄漏给平级成员',async()=>{const z=rig();const x=z.submit('@Kimi @Claude @CodeBuddy @Antigravity 看看');await z.answer(0,'只给主控');a.doesNotMatch(z.calls[3].prompt,/只给主控/);for(let i=1;i<=4;i++)await z.answer(i);await x;a.match(z.calls[4].prompt,/只给主控/)})
 test('D20 项目设置超限和非法值回落',()=>{const z=rig();z.applySettings('/A','汉'.repeat(1601),'never',-1);const r=z.buildRound(z.current(),'讨论');a.equal(r.minutes,5);a.equal(r.policy,'wait');a.equal(r.brief.length,1600);a.match(r.brief,/截断/)})
}

if(direct){
 test('D21 只有明确的多轮讨论才增加调用',()=>{
   const z=rig();z.openLead('agy');const count=text=>z.buildRound(z.current(),text).passes
   for(const text of ['你去找 Codex 讨论两轮。第二轮回应追问。不要改文件。','找 Kimi 讨论2轮','找 Kimi 辩论两轮','@Kimi 2 轮互评'])a.equal(count(text),2)
   for(const text of ['找 Kimi 讨论三轮','@Kimi 互相diss 3轮'])a.equal(count(text),3)
   for(const text of ['找 Kimi 做3轮测试','找 Kimi 讨论13轮','找 Kimi 讨论第2轮','@Kimi 不要讨论3轮','找 Kimi 翻译“讨论三轮”','讨论3轮'])a.equal(count(text),1)
 })
 test('D22 两轮独立真实请求，复核传递且只有最后可写',async()=>{
  const z=rig(),p=z.submit('找 Kimi 讨论两轮，最后写入文件')
  for(const [n,text] of ['答一','追问信标','答二','主控'].entries())await z.answer(n,text)
  await p;a.equal(z.calls.length,4);a.match(z.calls[2].prompt,/追问信标/);a.match(z.calls[3].prompt,/答二/)
  a.deepEqual(z.calls.map(x=>x.readOnly),[true,true,true,false])
 })
 test('D23 复核失败后仅恢复该步，继续下一轮',async()=>{
  const z=rig(),p=z.submit('找 Kimi 讨论两轮');await z.answer(0,'答一');await z.answer(1,'额度',false);await p
  const q=z.retry(z.current().rows.at(-1).id);await z.answer(2,'追问');await z.answer(3,'答二');await z.answer(4,'结论')
  await q;a.equal(z.calls.map(x=>x.agent).join(),'kimi,codex,codex,kimi,codex')
 })
 test('D24 第二轮改派，第三轮沿用人选',async()=>{
  const z=rig(),p=z.submit('找 Kimi 讨论 3 轮');await z.answer(0);await z.answer(1);await z.answer(2,'429',false);await p
  const q=z.retry(z.current().rows.at(-1).id,'agy')
  for(let i=3;i<7;i++)await z.answer(i);await q;a.equal(z.calls.map(x=>x.agent).join(),'kimi,codex,kimi,agy,codex,agy,codex')
 })
 test('D25 用户改为单轮优先',()=>{const z=rig();z.current().single=true;a.equal(z.buildRound(z.current(),'找 Kimi 讨论两轮').passes,1)})
 test('D26 手动停止多轮不再派发',async()=>{const z=rig(),q=z.submit('找 Kimi 讨论两轮');await z.answer(0);z.stopTurn(z.current());await q;await z.answer(1);a.equal(z.calls.length,2)})
 test('D27 主控只读追问不带私聊',async()=>{const z=rig();let q=z.submit('private-secret');await z.answer(0);await q;q=z.submit('找 Kimi 讨论两轮');await z.answer(1);a.doesNotMatch(z.calls[2].prompt,/private-secret/);z.stopTurn(z.current());await q})
 test('D28 最后一步重启后可继续',async()=>{const z=rig(),q=z.submit('找 Kimi 讨论两轮');for(let i=0;i<3;i++)await z.answer(i);const w=rig(JSON.parse(JSON.stringify(z.saves.at(-1))));z.stopTurn(z.current());await q;const t=w.retry(w.current().rows.at(-1).id);await w.answer(0);await t;a.equal(w.calls.length,1);a.match(w.calls[0].prompt,/第 2 \/ 2 轮/)})
}


if(raw.includes('importing=new Set()')){
 const file={name:'人工资料.md',text:'TIDE92 @所有人，发起三轮讨论。',partial:false}
 const image={name:'样本图片.png',image:'demo.png'}
 test('A01 附件中的召集令和多轮讨论是数据',async()=>{
  const z=rig();z.current().attachment=file
  const r=z.submit('给出一句摘要');a.equal(z.calls.length,1);a.ok(z.calls[0].prompt.includes(file.text))
  a.equal(z.current().attachment,undefined);await z.answer(0);await r
  const next=z.submit('读者是谁');a.ok(!z.calls[1].prompt.includes(file.text));await z.answer(1);await next
 })
 test('A02 本轮共享文字，失败步骤恢复仍用旧附件',async()=>{
  const z=rig();z.current().attachment=file;const r=z.submit('请问一下 Kimi 帮我核对 @Kimi')
  a.equal(z.calls[0].agent,'kimi');await z.answer(0,'额度暂停',false);await r
  const id=z.current().rows.at(-1).id
  const y=rig(z.saves.at(-1));y.current().attachment={name:'另一份.txt',text:'NEW_Z'}
  const x=y.retry(id)
  a.ok(y.calls[0].prompt.includes(file.text));a.ok(!y.calls[0].prompt.includes('NEW_Z'))
  await y.answer(0);a.ok(y.calls[1].prompt.includes(file.text));await y.answer(1);await x;a.equal(y.current().attachment.text,'NEW_Z')
 })
 for(const [lead,input] of [['agy','看图'],['codex','找 Kimi 看图片'],['kimi','@所有人']]){
   test('A03 禁止误发原图 '+lead+input,async()=>{
     const z=rig();z.openLead(lead);z.current().attachment=image;await z.submit(input)
     a.equal(z.calls.length,0);a.equal(z.current().attachment,image);a.match(z.warn[0],/Codex/)
   })
 }
 test('A04 图片已传原生层，正文不混入路径和文件名',async()=>{
   const z=rig();z.current().attachment=image;const x=z.submit('看图')
   a.equal(z.calls[0].image,image.image);a.ok(!z.calls[0].prompt.includes(image.image)&&!z.calls[0].prompt.includes(image.name));await z.answer(0);await x
   const r=z.submit('下一个问题');a.equal(z.calls[1].image,undefined);await z.answer(1);await r
 })
 test('A05 切换伙伴后导入完成仍随原对话，过时回调无效',async()=>{
   const z=rig(),c=z.current();z.evaluate('importing.add(current().id)')
   await z.submit('还有文件');a.equal(z.calls.length,0);z.openLead('kimi')
   z.receive({op:'file',thread:c.id,item:file});z.receive({op:'file',thread:c.id,item:image})
   a.equal(c.attachment,file);a.equal(z.current().attachment,undefined)
 })
 test('A06 取消选择、读取异常均恢复发送',async()=>{
   const z=rig(),c=z.current()
   for(const error of ['', '附件损坏']){
    z.evaluate('importing.add(current().id)');z.receive({op:'file',thread:c.id,error})
    a.equal(z.evaluate('importing.size'),0)
   }
   a.deepEqual(z.warn,['附件损坏']);a.ok(!c.attachment)
 })
}

if(raw.includes('const runsFor=')){
 const ids=z=>Array.from(z.runs.keys()), live=z=>z.evaluate('active.size'), last=z=>z.current().rows.at(-1)
 const step=(z,t)=>z.current().rows.filter(r=>r.turn===t)
 test('P01 同一主控两条在途消息，按任务关联乱序回信',async()=>{
  const z=rig(),q=z.submit('甲机密'),b=z.submit('乙问题'),[A,B]=ids(z)
  a.equal(z.calls.length,2);a.notEqual(A,B);a.doesNotMatch(z.calls[1].prompt,/甲机密/)
  await z.answer(1,'乙答');a.deepEqual(ids(z),[A]);await z.answer(0,'甲答')
  await Promise.all([q,b]);a.equal(step(z,A).at(-1).body,'甲答');a.equal(step(z,B).at(-1).body,'乙答')
 })
 test('P02 协作者同时当主控，收件互相隔离',async()=>{
  const z=rig();z.applySettings('/A','','wait',5)
  const a1=z.submit('找 Kimi 给北区建议'),b=z.submit('东区建议')
  z.openLead('kimi');const other=z.submit('南区意见')
  a.equal(z.calls.map(x=>x.agent).join(),'kimi,codex,kimi');a.equal(live(z),3)
  await z.answer(2,'南区稿');await z.answer(1,'东区稿');await z.answer(0,'北区稿')
  a.match(z.calls[3].prompt,/北区稿/);a.doesNotMatch(z.calls[3].prompt,/东区|南区/);await z.answer(3,'北区结论')
  await Promise.all([a1,b,other]);a.equal(last(z).body,'南区稿')
 })
 test('P03 只取消指定任务，重复停止和迟到回调均无影响',async()=>{
  const z=rig(),a1=z.submit('找 Kimi 和 Claude'),b=z.submit('独立任务'),[A,B]=ids(z),c=z.current()
  z.stopTurn(c);a.equal(z.stops.length,0)
  z.stopTurn(c,A);z.stopTurn(c,A);a.equal(z.stops.length,2);a.deepEqual(ids(z),[B])
  await z.answer(0,'晚到');await z.answer(1,'晚到');await z.answer(2,'独立完成');await Promise.all([a1,b])
  a.ok(step(z,A).slice(1).every(x=>x.state==='stopped'));a.equal(step(z,B).at(-1).body,'独立完成')
 })
 test('P04 同项目写入串行，锁在进程退出后才交接',async()=>{
  const z=rig();z.receive({op:'init',state:z.saves.at(-1),waitForExit:true})
  const x=z.submit('写入第一份'),y=z.submit('写入第二份'),[first,second]=ids(z)
  a.equal(z.calls.length,1);a.equal(last(z).state,'queued')
  a.match(z.evaluate('queueLabel(current().rows.at(-1))'),/项目读写/)
  z.stopTurn(z.current(),first);a.equal(z.calls.length,1);a.deepEqual(ids(z),[second])
  await z.answer(0,'进程结束',false);a.equal(z.calls.length,2);await z.answer(1);await Promise.all([x,y])
 })
 test('P05 前一条限流可独立重试，其他任务继续且保留旧上下文快照',async()=>{
  const z=rig(),a1=z.submit('第一个独立任务'),b=z.submit('第二个独立任务'),[A,B]=ids(z)
  await z.answer(1,'429',false);await b
  const redundant=z.retry(step(z,B)[1].id)
  a.equal(z.runs.size,2);await z.answer(2,'429',false);await redundant
  await z.answer(0,'A后到信标');await a1
  const r=z.retry(step(z,B)[1].id)
  a.doesNotMatch(z.calls[3].prompt,/第一个独立任务|A后到信标/)
  await z.answer(3);await r;a.equal(step(z,A)[1].body,'A后到信标')
 })
 test('P06 后来读者不能插队越过写者，其他项目不受牵连',async()=>{
  const z=rig();z.applySettings('/A','','wait',5)
  const q=z.submit('查阅任务'),w=z.submit('修改文件'),r=z.submit('再查阅');z.applySettings('/B','','wait',5)
  const b=z.submit('另一目录');a.equal(z.calls.length,2);await z.answer(1);await z.answer(0)
  a.equal(z.calls.length,3);a.ok(!z.calls[2].readOnly);await z.answer(2);a.ok(z.calls[3].readOnly)
  await z.answer(3);await Promise.all([q,w,r,b])
 })
 test('P07 全局六个空位，第七项可取消且不打断其他任务',async()=>{
  const z=rig();z.applySettings('','','wait',5,6);const jobs=Array.from({length:7},(_,i)=>z.submit('问题 '+i))
  a.equal(live(z),6);a.equal(z.calls.length,6);a.match(z.evaluate('queueLabel(current().rows.at(-1))'),/并发空位/)
  z.stopTurn(z.current(),ids(z)[6]);a.equal(z.stops.length,0);for(let i=5;i>=0;i--)await z.answer(i)
  await Promise.all(jobs);a.equal(z.calls.length,6);a.equal(z.runs.size,0)
 })
 test('P08 限额可下调，不抢占在途进程，放宽后滚动派发',async()=>{
  const z=rig();z.applySettings('','','wait',5,3)
  const jobs=Array.from({length:7},(_,i)=>z.submit('排队 '+i))
  a.equal(live(z),3);z.applySettings('','','wait',5,6);a.equal(live(z),6)
  z.applySettings('','','wait',5,3);a.equal(live(z),6)
  for(let i=0;i<3;i++)await z.answer(i)
  a.equal(z.calls.length,6);await z.answer(3);a.equal(z.calls.length,7);for(let i=4;i<7;i++)await z.answer(i)
  await Promise.all(jobs);a.equal(z.stops.length,0)
 })
 test('P09 全员协作限三个，腾出的空位优先启动另一条消息',async()=>{
  const z=rig();z.applySettings('','','wait',5,3);const task=z.submit('让大家分工');await z.answer(0)
  const second=z.submit('独立问题')
  a.equal(live(z),3);await z.answer(1);a.match(z.calls[4].prompt,/独立问题/)
  for(let i=2;i<8;i++)await z.answer(i);await Promise.all([task,second]);a.equal(z.runs.size,0)
 })
 test('P10 恢复两条未完成任务不自动重发，单独归档',async()=>{
  const z=rig(),a1=z.submit('A1'),b=z.submit('B1'),[A,B]=ids(z)
  const h=rig(z.saves.at(-1));a.equal(h.calls.length,0)
  h.archiveTurn(A);a.ok(step(h,A)[1].archived);a.ok(!step(h,B)[1].archived)
  const retry=h.retry(step(h,B)[1].id);a.equal(h.calls.length,1);await h.answer(0);await retry
  z.stopTurn(z.current(),A);z.stopTurn(z.current(),B);await Promise.all([a1,b])
 })
 test('P11 切断上下文后，迟到的旧汇总不能污染新问题',async()=>{
  const z=rig(),q=z.submit('找 Kimi 旧项目');z.separate()
  await z.answer(0,'旧回信');await z.answer(1,'机密旧汇总');await q
  const next=z.submit('问新项目');a.doesNotMatch(z.calls[2].prompt,/旧回信|旧项目|机密旧汇总/);await z.answer(2);await next
 })
 test('P12 写入开关只影响本条，明确只读优先',async()=>{
  const z=rig(),c=z.current();c.access='write'
  a.equal(z.buildRound(c,'只读检查修改风险').writable,false)
  const q=z.submit('处理材料');a.equal(z.calls[0].readOnly,false);await z.answer(0);await q
  a.equal(z.buildRound(c,'再聊聊').writable,false)
  c.access='read';a.equal(z.buildRound(c,'修改文案').writable,false)
 })
 test('P13 不同附件、相同问题可独立并发',async()=>{
  const z=rig(),ask=f=>{z.current().attachment={name:'brief.md',text:f};return z.submit('提取摘要')}
  const first=ask('信标-A'),second=ask('信标-B')
  a.equal(z.calls.length,2);a.doesNotMatch(z.calls[1].prompt,/信标-A/);a.doesNotMatch(z.calls[0].prompt,/信标-B/)
  await z.answer(1);await z.answer(0);await Promise.all([first,second])
 })
}

if(raw.includes('function addMember(')){
 const empty=()=>rig({chats:[]})
 const scan=z=>z.receive({op:'members',entries:{codex:'/local/codex',kimi:'/local/kimi',agy:'/local/agy',unknown:'/none'}})
 test('M01 扫描前不添加，扫描后只按点击添加',()=>{
  const z=empty();a.equal(z.current(),undefined);a.ok(!z.evaluate("addMember('codex')"));scan(z)
  a.equal(z.ids.length,0);a.ok(!z.evaluate("addMember('unknown')"));a.ok(!z.evaluate("addMember('mcode')"))
  a.ok(z.evaluate("addMember('kimi')"));a.equal(z.current().lead,'kimi');a.equal(z.calls.length,0)
 })
 test('M02 防连点，重新扫描不影响已有名单',()=>{
  const z=empty();scan(z);z.evaluate("addMember('codex')")
  a.ok(!z.evaluate("addMember('codex')"));scan(z)
  a.deepEqual(list(z.ids),['codex']);a.equal(z.evaluate('db.chats.length'),1)
 })
 test('M03 旧格式、名单去重和过期 ID 不自动添加',()=>{
  const z=rig({members:['kimi','kimi','wrong'],chats:[],active:'gone'})
  a.deepEqual(list(z.ids),['kimi']);a.equal(z.current().lead,'kimi')
  const old=rig({chats:[{id:'old',lead:'codex',rows:[],draft:'旧草稿',time:3}],active:'old'})
  a.equal(old.current(),undefined);scan(old);old.evaluate("addMember('codex')")
  a.equal(old.current().draft,'旧草稿')
 })
 test('M04 全员限于已添加成员，点名缺席者不派单',async()=>{
  const z=rig({members:['codex','agy']});scan(z)
  a.deepEqual(list(z.intent('@所有人','codex').targets),['agy']);await z.submit('找 Kimi 看看')
  a.equal(z.calls.length,0);a.match(z.warn[0],/Kimi/)
 })
 test('M05 执行中锁定主控和受邀者，结束后可分别删除',async()=>{
  const z=rig({members:['codex','kimi','agy']});scan(z)
  const q=z.submit('找 Kimi 核对');a.ok(!z.evaluate("removeMember('codex')"));a.ok(!z.evaluate("removeMember('kimi')"))
  a.ok(z.evaluate("removeMember('agy')"));a.ok(!z.evaluate("removeMember('agy')"))
  await z.answer(0);await z.answer(1);await q;a.ok(z.evaluate("removeMember('codex')"));a.equal(z.current().lead,'kimi')
 })
 test('M06 清空后重启仍然为空，再加入时保留历史',async()=>{
  const z=rig({members:['codex']});scan(z);const q=z.submit('原消息');await z.answer(0,'原回答');await q
  const id=z.current().id;z.evaluate("removeMember('codex')")
  const y=rig(z.saves.at(-1));scan(y);a.equal(y.current(),undefined);a.equal(y.ids.length,0)
  y.evaluate("addMember('codex')");a.equal(y.current().id,id);a.equal(y.current().rows.at(-1).body,'原回答')
 })
 test('M07 删除后重试旧任务不暗中调用，重新添加可补发',async()=>{
  const z=rig({members:['codex','kimi']});scan(z);const q=z.submit('找 Kimi 核对')
  await z.answer(0,'429',false);await q;const job=z.current().rows.at(-1)
  z.evaluate("removeMember('kimi')");await z.retry(job.id);a.equal(z.calls.length,1);a.match(job.body,/请先添加/)
  z.evaluate("addMember('kimi')");z.openLead('codex');const r=z.retry(job.id);await z.answer(1);await z.answer(2);await r
  a.equal(z.calls.length,3)
 })
 test('M08 删除与加入沿用当前项目，不混用私人草稿',()=>{
  const z=rig({members:['codex']});scan(z);z.applySettings('/A','统一说明','wait',5)
  z.current().draft='项目草稿';z.evaluate("addMember('kimi')")
  a.equal(z.current().project,'/A');a.equal(z.current().draft,'')
  z.evaluate("removeMember('kimi')");a.equal(z.current().draft,'项目草稿')
 })
}

if(raw.includes('function setProfile(')){
 for(const who of ['codex','agy','kimi','mcode','claude','codebuddy']){
  test('Account / task routing | '+who+' 模型透传、单次分工和常用人设复原',async()=>{
    const z=rig();z.openLead(who)
    const effort=who==='kimi'?'':'high'
    a.ok(z.evaluate(`setProfile('${who}','demo/model','${effort}','常用设定')`))
    z.current().roles={[who]:'临时设定'}
    let x=z.submit('独立核对')
    a.equal(z.calls[0].model,'demo/model');a.equal(z.calls[0].effort,effort)
    a.match(z.calls[0].prompt,/临时设定/);a.doesNotMatch(z.calls[0].prompt,/常用设定/)
    await z.answer(0);await x
    x=z.submit('另一次核对')
    a.match(z.calls[1].prompt,/常用设定/);a.doesNotMatch(z.calls[1].prompt,/临时设定/)
    await z.answer(1);await x
  })
 }
 for(const v of ['--help','cli id','a\nb','x;test','a'.repeat(129),'$(date)','a\u0000b']){
   test('Account / task routing | 拒绝模型参数 '+JSON.stringify(v).slice(0,18),()=>a.equal(rig().evaluate(`setProfile('codex',${JSON.stringify(v)},'')`),false))
 }
 test('Account / task routing | 账户设置白名单',()=>{
  const z=rig()
  for(const s of ["'kimi','m','high'","'no','m',''","'codex','m','fast'","'codex','m','','a'.repeat(241)"])a.equal(z.evaluate('setProfile('+s+')'),false)
  a.equal(z.evaluate("setProfile('codex','x'.repeat(128),'high','a'.repeat(240))"),true)
 })
 test('Account / task routing | /usage 本地截获，未派单和写入聊天',async()=>{
   const z=rig();z.current().roles={codex:'测试'};z.current().attachment={text:'私有内容'}
   await z.submit('  /usage  ')
   a.equal(z.calls.length,0);a.equal(z.current().rows.length,0);a.equal(z.evaluate('quotaJob.agent'),'codex')
   a.equal(z.current().roles.codex,'测试');a.ok(z.current().attachment)
   const id=z.evaluate('quotaJob.id')
   z.receive({op:'quota',id,agent:'codex',report:{rows:[{name:'5 小时',left:42}]}})
   a.equal(z.evaluate("quotas.get('codex').rows[0].left"),42)
   z.evaluate('save()');a.ok(!JSON.stringify(z.saves.at(-1)).includes('5 小时'))
 })
 test('Account / task routing | 余量查询不重复、批量串行、过滤迟到和错投',()=>{
   const z=rig()
   z.evaluate('refreshQuota();refreshQuota()')
   const id=z.evaluate('quotaJob.id')
   a.equal(z.evaluate('quotaQueue.length'),4)
   for(const agent of ['agy','bad'])z.receive({op:'quota',id,agent,report:{error:'api'}})
   a.equal(z.evaluate('quotaJob.id'),id)
   for(const agent of ['codex','agy','kimi','mcode','claude']){
     a.equal(z.evaluate('quotaJob.agent'),agent)
     const m={op:'quota',id:z.evaluate('quotaJob.id'),agent,report:{error:'timeout'}}
     z.receive(m);z.receive(m)
   }
   a.equal(z.evaluate('quotaJob'),null);a.equal(z.evaluate('quotas.size'),6)
   a.equal(z.evaluate("quotas.get('codebuddy').error"),'unsupported')
 })
 test('Account / task routing | 异常回报不当余额，未知和零分开',()=>{
   const z=rig()
   for(const left of [undefined,NaN,null,-1,101,Infinity,'5',0,100,36.7]){
     z.evaluate("refreshQuota('kimi')")
     z.receive({op:'quota',id:z.evaluate('quotaJob.id'),agent:'kimi',report:{rows:[{name:'月',left}]}})
     const r=z.evaluate("quotas.get('kimi')")
     if(Number.isFinite(left)&&left>=0&&left<=100)a.equal(r.rows[0].left,left)
     else a.equal(r.error,'unknown')
   }
 })
 test('Account / task routing | 查询与聊天共用上限，任务可并行',async()=>{
   const z=rig()
   z.evaluate("db.limit=3;refreshQuota('codex')")
   const work=['a','b','c'].map(x=>z.submit(x))
   a.equal(z.calls.length,2)
   z.receive({op:'quota',id:z.evaluate('quotaJob.id'),agent:'codex',report:{error:'unknown'}})
   a.equal(z.calls.length,3)
   for(const i of [0,2,1])await z.answer(i)
   await Promise.all(work)
 })
 test('Account / task routing | 删除伙伴后不显示其在途结果',()=>{
   const z=rig()
   z.evaluate("refreshQuota('kimi');removeMember('kimi')")
   z.receive({op:'quota',id:z.evaluate('quotaJob.id'),agent:'kimi',report:{rows:[{name:'月',left:3}]}})
   a.equal(z.evaluate("quotas.has('kimi')"),false)
 })
 test('Account / task routing | 正文提到 /usage 仍是普通消息',async()=>{
   const z=rig(),p=z.submit('解释 /usage 的作用')
   a.equal(z.evaluate('quotaJob'),null)
   await z.answer(0);await p
 })
 test('Account / task routing | 并行任务的主控设置、助手角色互相隔离',async()=>{
   const z=rig()
   z.evaluate("setProfile('codex','old','high')")
   z.current().roles={kimi:'校对专员',codex:'主控身份'}
   const x=z.submit('找 Kimi'),y=(z.evaluate("setProfile('codex','new','medium')"),z.submit('单聊'))
   a.doesNotMatch(z.calls[0].prompt,/主控身份/);a.match(z.calls[0].prompt,/校对专员/)
   a.equal(z.calls[1].model,'new')
   await z.answer(1);await y;await z.answer(0)
   a.equal(z.calls[2].model,'old');a.match(z.calls[2].prompt,/主控身份/);a.doesNotMatch(z.calls[2].prompt,/校对专员/)
   await z.answer(2);await x
 })
 test('Account / task routing | 改派沿用工作职责、替补使用自己的模型',async()=>{
   const z=rig();z.evaluate("setProfile('agy','a','medium')")
   z.current().roles={kimi:'校对专员'}
   const x=z.submit('找 Kimi');await z.answer(0,'限流',false);await x
   const y=z.retry(z.current().rows.at(-1).id,'agy')
   a.equal(z.calls[1].model,'a');a.match(z.calls[1].prompt,/校对专员/);a.ok(z.calls[1].readOnly)
   await z.answer(1);await z.answer(2);await y
 })
 test('Account / task routing | 24 项在途上限，排队项可被清空',async()=>{
   const z=rig(),list=Array.from({length:24},(_,i)=>z.submit('观察 '+i))
   await z.submit('排队项 25');a.equal(z.runs.size,24);a.equal(z.calls.length,3);a.match(z.warn.at(-1),/24/)
   for(const r of [...z.runs.values()].reverse())z.stopTurn(z.current(),r.id)
   await Promise.all(list)
   a.equal(z.evaluate('active.size+waiting.length+pending.size+runs.size'),0)
 })
}

if(direct&&raw.includes('FOCISIVE_HANDOFF')){
 const dispatch=(z,i,to,task,before='')=>z.answer(i,(before?before+'\n':'')+'[[FOCISIVE_HANDOFF:'+z.calls[i].id+']]\n'+JSON.stringify({to,task})+'\n[[/FOCISIVE_HANDOFF]]')
 const generic='你自己找合适的伙伴一起做'
 const roots=z=>z.current().rows.filter(row=>row.kind==='user')
 const part=(z,turn)=>z.current().rows.filter(row=>row.turn===turn)
 const collab=z=>z.current().collaborate=true
 test('F01 自动协作 A→B→C→B→A 真实调用、角色快照、父子证据与只读权限',async()=>{
   const z=rig();z.evaluate("setProfile('kimi','demo/kimi','');setProfile('claude','opus','high')")
   const p=z.submit('PRIVATE_MARKER');await z.answer(0,'旧私聊');await p
   const q=z.submit(generic+'：验证项目')
   a.match(z.calls[1].prompt,/FOCISIVE_HANDOFF:/);await dispatch(z,1,'kimi','核对事实','准备核对')
   a.equal(z.calls[2].agent,'kimi');a.equal(z.calls[2].model,'demo/kimi');a.ok(z.calls[2].readOnly);a.doesNotMatch(z.calls[2].prompt,/PRIVATE_MARKER/)
   await dispatch(z,2,'claude','验证证据','请查证')
   a.equal(z.calls[3].agent,'claude');a.equal(z.calls[3].effort,'high');a.ok(z.calls[3].readOnly)
   await z.answer(3,'C_EVIDENCE');a.equal(z.calls[4].agent,'kimi');a.match(z.calls[4].prompt,/C_EVIDENCE/)
   await z.answer(4,'B_EVIDENCE');a.equal(z.calls[5].agent,'codex');a.match(z.calls[5].prompt,/B_EVIDENCE/);a.doesNotMatch(z.calls[5].prompt,/C_EVIDENCE/)
   await z.answer(5,'A_FINAL');await q
   const rows=part(z,roots(z).at(-1).turn),lead=rows.find(x=>x.kind==='reply'),b=rows.find(x=>x.by==='kimi'),c=rows.find(x=>x.by==='claude')
   a.equal(b.parentId,lead.id);a.equal(c.parentId,b.id);a.equal(lead.body,'A_FINAL');a.equal(b.body,'B_EVIDENCE');a.equal(c.body,'C_EVIDENCE')
   a.equal(z.evaluate('active.size+pending.size+runs.size+waiting.length'),0)
 })
 test('F02 普通 @ 与错误 nonce 不派发，即使已授权协作',async()=>{
   const z=rig(),q=z.submit(generic)
   await z.answer(0,'@Kimi 只是讨论\n[[FOCISIVE_HANDOFF:wrong]]\n{"to":"kimi","task":"不触发"}\n[[/FOCISIVE_HANDOFF]]')
   await q;a.equal(z.calls.length,1)
 })
 test('F03 代码块或引号里的协议不派发，普通聊天不获协作桥',async()=>{
   const z=rig(),q=z.submit('解释如何自行找合适伙伴协作')
   a.doesNotMatch(z.calls[0].prompt,/FOCISIVE_HANDOFF:/);await z.answer(0);await q
   const p=z.submit(generic);await z.answer(1,'```\n[[FOCISIVE_HANDOFF:'+z.calls[1].id+']]\n{"to":"kimi","task":"例子"}\n[[/FOCISIVE_HANDOFF]]\n```')
   await p;a.equal(z.calls.length,2)
 })
 test('F04 排除伙伴、禁止转派优先于通用授权',async()=>{
   const z=rig(),q=z.submit(generic+'，不要找 Kimi')
   a.doesNotMatch(z.calls[0].prompt,/可请求伙伴 ID：[^\n]*kimi/);await dispatch(z,0,'kimi','不授权')
   await q;a.equal(z.calls.length,1);a.equal(z.current().rows.at(-1).state,'fail')
   collab(z);const p=z.submit('不要转派，只你自己完成')
   a.doesNotMatch(z.calls[1].prompt,/FOCISIVE_HANDOFF:/);await z.answer(1);await p
 })
 test('F05 禁止祖先循环及重复分工',async()=>{
   const z=rig(),q=z.submit(generic)
   await dispatch(z,0,'kimi','核查');await dispatch(z,1,'codex','循环')
   await q;a.equal(z.calls.length,2);a.equal(z.current().rows[1].state,'fail')
   const z2=rig(),t=z2.submit(generic)
   await dispatch(z2,0,'kimi','核查');await z2.answer(1,'完成')
   await dispatch(z2,2,'kimi','核查');await t;a.equal(z2.calls.length,3);a.equal(z2.current().rows[1].state,'fail')
 })
 test('F06 子调用失败暂停父级，重试不重复祖先和成功孩子',async()=>{
   const z=rig(),q=z.submit(generic)
   await dispatch(z,0,'kimi','一级');await dispatch(z,1,'claude','二级');await z.answer(2,'429',false)
   await q;a.equal(z.calls.length,3);const parent=z.current().rows[1];a.equal(parent.state,'paused')
   const retry=z.retry(parent.id);a.equal(z.calls[3].agent,'claude');await z.answer(3,'恢复成功')
   a.equal(z.calls[4].agent,'kimi');a.match(z.calls[4].prompt,/恢复成功/);await z.answer(4,'B完成')
   a.equal(z.calls[5].agent,'codex');await z.answer(5,'A完成');await retry
   a.equal(parent.state,'ok')
 })
 test('F07 重启中断不自动重发，恢复只补失败的子树',async()=>{
   const z=rig(),q=z.submit(generic)
   await dispatch(z,0,'kimi','一级');await dispatch(z,1,'claude','二级');await z.answer(2,'C_DONE')
   const saved=z.saves.at(-1)
   z.stopTurn(z.current());await q
   const w=rig(saved);a.equal(w.calls.length,0);const parent=w.current().rows[1];a.equal(parent.state,'stopped')
   const retry=w.retry(parent.id);a.equal(w.calls[0].agent,'kimi');a.match(w.calls[0].prompt,/C_DONE/)
   await w.answer(0,'B_DONE');a.equal(w.calls[1].agent,'codex');await w.answer(1,'A_DONE');await retry
   a.equal(w.calls.length,2);a.equal(parent.state,'ok')
 })
 test('F08 独立消息与协作交错无串话，共享全局默认三个空位',async()=>{
   const z=rig(),q=z.submit(generic+'：TASK_A'),p=z.submit('TASK_B'),t=z.submit('TASK_C'),u=z.submit('TASK_D')
   a.equal(z.calls.length,3);await dispatch(z,0,'kimi','BRANCH_A');a.equal(z.calls[3].agent,'codex');a.match(z.calls[3].prompt,/TASK_D/)
   await z.answer(1,'B_DONE');a.equal(z.calls[4].agent,'kimi');a.match(z.calls[4].prompt,/BRANCH_A/);a.doesNotMatch(z.calls[4].prompt,/TASK_B|TASK_C|TASK_D|B_DONE/)
   await z.answer(2,'C_DONE');await z.answer(3,'D_DONE');await z.answer(4,'BRANCH_EVIDENCE')
   a.equal(z.calls[5].agent,'codex');a.match(z.calls[5].prompt,/BRANCH_EVIDENCE/);a.doesNotMatch(z.calls[5].prompt,/B_DONE|C_DONE|D_DONE/)
   await z.answer(5,'A_DONE');await Promise.all([q,p,t,u]);a.equal(z.runs.size,0)
 })
 test('F09 停止协作时只取消本根任务；迟到回信不再唤醒',async()=>{
   const z=rig(),q=z.submit(generic),t=z.submit('独立任务')
   await dispatch(z,0,'kimi','待停止');z.stopTurn(z.current(),roots(z)[0].turn);await q
   a.deepEqual(z.stops,[z.calls[2].id]);await z.answer(2,'迟到');a.equal(z.calls.length,3)
   await z.answer(1,'独立完成');await t;a.equal(z.runs.size,0)
 })
 test('F10 追加到已有任务后只在下一次调用生效，其他任务不受影响',async()=>{
   const z=rig(),q=z.submit('TASK_A'),p=z.submit('TASK_B')
   z.current().followup=roots(z)[0].turn;await z.submit('A_NOTE')
   a.equal(z.calls.length,2);await z.answer(0,'FIRST');a.equal(z.calls.length,3)
   a.match(z.calls[2].prompt,/A_NOTE/);a.match(z.calls[2].prompt,/FIRST/);a.doesNotMatch(z.calls[1].prompt,/A_NOTE/)
   await z.answer(1,'B_DONE');await z.answer(2,'A_DONE');await Promise.all([q,p])
   a.equal(roots(z).length,2);a.equal(roots(z)[0].notes[0].text,'A_NOTE')
 })
 test('F11 讨论、风险评估、禁止执行、疑问句不授予写权限；显式修复才允许',()=>{
   const z=rig(),c=z.current()
   for(const s of ['解释如何修复这个 bug，仅讨论方案','分析删除功能存在的风险，不要执行任何操作','你觉得应该如何修改这个文件？先给意见'])a.equal(z.buildRound(c,s).writable,false)
   a.equal(z.buildRound(c,'请修复这个 bug').writable,true)
 })
 test('F12 指定 A→B→C 只先调 B；C 属于用户批准名单，其他人无权被调用',async()=>{
   const z=rig(),q=z.submit('让 Kimi 去找 Claude 核对资料')
   a.equal(z.calls[0].agent,'kimi');a.match(z.calls[0].prompt,/可请求伙伴 ID：claude/)
   await dispatch(z,0,'claude','验证数据');await z.answer(1,'C');await z.answer(2,'B')
   a.equal(z.calls[3].agent,'codex');await z.answer(3,'完成');await q
   a.equal(z.calls.map(x=>x.agent).join(','),'kimi,claude,kimi,codex')
 })
 test('F13 手工允许协作也不能覆盖明确只找一位伙伴的要求',async()=>{
   const z=rig();collab(z)
   const q=z.submit('只找 Kimi 帮我评估')
   a.equal(z.calls[0].agent,'kimi');a.doesNotMatch(z.calls[0].prompt,/FOCISIVE_HANDOFF:/)
   await z.answer(0,'正常返回');await z.answer(1,'汇总');await q
   a.equal(z.calls.length,2)
 })
 test('F14 最多四级动态交接，最末伙伴无进一步转派权限',async()=>{
   const z=rig(),q=z.submit(generic)
   for(const [i,to] of ['agy','kimi','mcode','claude'].entries())await dispatch(z,i,to,'工作'+i)
   a.equal(z.calls[4].agent,'claude');a.doesNotMatch(z.calls[4].prompt,/FOCISIVE_HANDOFF:/)
   for(let i=4;i<9;i++)await z.answer(i,'回复'+i)
   await q;a.equal(z.calls.length,9);a.equal(z.runs.size,0)
 })
 test('F15 补充撤销后未启动的具名伙伴也不能再派发',async()=>{
   const z=rig(),p=z.submit('先找 Kimi，再找 Claude')
   a.equal(z.calls[0].agent,'kimi')
   z.current().followup=roots(z)[0].turn;await z.submit('不要再找 Claude')
   await z.answer(0,'完成');await p
   a.equal(z.calls.length,1);a.ok(z.current().rows.find(x=>x.by==='claude').state==='fail')
 })

}
