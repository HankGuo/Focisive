// This file is appended only inside an isolated -D TESTING executable.
// The production bridge and real Process/Sandbox/CLI parser must do all routing.
const hqaWait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hqaLog=(text,done=false)=>bridge({op:'test',text,done});
const hqaAssert=(name,condition)=>{if(!condition)throw Error(name);hqaLog('PASS '+name)};
const hqaTurn=(chat,marker)=>chat.rows.find(x=>x.kind==='user'&&x.body.includes(marker))?.turn;
const hqaRows=(chat,id)=>chat.rows.filter(x=>x.turn===id&&x.kind!=='user');
async function runHandoffNativeQA(){
  for(let i=0;i<150&&(!loaded||discovering);i++)await hqaWait(50);
  const chat=current();
  hqaAssert('test fixture loaded from isolated dev-state',loaded&&chat?.id==='nativeqa'&&chat.project===handoffQARoot+'/project');
  hqaAssert('safe discovered roster; all six adapters are fake executables',!discovering&&ids.length===6&&ids.every(id=>localEntries?.[id]===handoffQARoot+'/home/bin/'+id));
  // Separate synthetic completed private history; only lead may receive this.
  const historic='hqaprivate';
  const t=Date.now()-200;
  chat.rows.push({id:'hqaprivuser',turn:historic,by:'me',body:'FQ_PRIVATE_DO_NOT_SHARE',state:'ok',kind:'user',source:'me',ts:t},{id:'hqaprivanswer',turn:historic,by:'codex',body:'PRIVATE_HISTORY_FIXTURE',state:'ok',kind:'reply',source:'me',ts:t+1});
  save();
  for(const id of ['codex','kimi','claude'])hqaAssert('old profile '+id,setProfile(id,'qa-old-'+id,id==='kimi'?'':'high','NATIVEQA_ROLE_OLD_'+id));
  const chain=submit('FQ_CHAIN 你自己找合适的伙伴一起做，请分析共享项目。');
  const chainId=hqaTurn(chat,'FQ_CHAIN');
  hqaAssert('root task launched asynchronously',!!chainId&&runs.has(chainId)&&active.size===1);
  // Change profiles before the first helper starts: every dynamic member must
  // retain the snapshot that belonged to this root turn.
  for(const id of ['codex','kimi','claude'])hqaAssert('change future profile '+id,setProfile(id,'qa-new-'+id,id==='kimi'?'':'medium','NATIVEQA_ROLE_NEW_'+id));
  await chain;
  const rows=hqaRows(chat,chainId),root=rows.find(x=>x.kind==='reply'),b=rows.find(x=>x.by==='kimi'),c=rows.find(x=>x.by==='claude');
  hqaAssert('true chained return A<-B<-C',rows.length===3&&root?.state==='ok'&&b?.state==='ok'&&c?.state==='ok'&&root.body==='A_FINAL_NATIVE_B_RETURN_NATIVE_C_PROOF_NATIVE_CHILD');
  hqaAssert('distinct real delegation rows and parent linkage',b.kind==='delegation'&&c.kind==='delegation'&&b.parentId===root.id&&c.parentId===b.id&&b.source==='codex'&&c.source==='kimi');
  hqaAssert('children read-only and both handled',b.readOnly&&c.readOnly&&b.handled&&c.handled&&!root.waitingChild&&!b.waitingChild);
  hqaAssert('dispatch slots drained after chain',!runs.has(chainId)&&!active.size&&!pending.size);
  const slow=submit('FQ_PARALLEL_A 独立慢任务，只读。');
  const first=hqaTurn(chat,'FQ_PARALLEL_A');
  const fast=submit('FQ_PARALLEL_B 独立快任务，只读。');
  const second=hqaTurn(chat,'FQ_PARALLEL_B');
  hqaAssert('two concurrent tasks same lead',first!==second&&runs.has(first)&&runs.has(second)&&active.size===2);
  await fast;
  hqaAssert('fast result returned while slow work in flight',runs.has(first)&&!runs.has(second)&&hqaRows(chat,second).at(-1)?.body==='PARALLEL_NATIVE_B');
  await slow;
  hqaAssert('no cross-task replies',hqaRows(chat,first).at(-1)?.body==='PARALLEL_NATIVE_A'&&hqaRows(chat,second).at(-1)?.body==='PARALLEL_NATIVE_B');
  chat.collaborate=true;
  await submit('FQ_ORDINARY 自己找伙伴协作来解释普通文本。');
  const ordinary=hqaRows(chat,hqaTurn(chat,'FQ_ORDINARY'));
  hqaAssert('ordinary mention and fenced valid nonce never dispatch',ordinary.length===1&&ordinary[0].state==='ok'&&ordinary[0].body.includes('ORDINARY_NATIVE @Claude'));
  chat.collaborate=true;
  await submit('FQ_DENY 自己找合适的伙伴协作，不要找 Claude。');
  const deny=hqaRows(chat,hqaTurn(chat,'FQ_DENY'));
  hqaAssert('explicitly excluded member cannot be launched',deny.length===1&&deny[0].state==='fail'&&deny[0].body.includes('协作请求未执行'));
  hqaAssert('all native run and queue state drained',!active.size&&!pending.size&&!runs.size&&!waiting.length);
  hqaLog('FINISH HANDOFF NATIVE',true);
}
runHandoffNativeQA().catch(e=>hqaLog('FAIL '+String(e.message||e)+' '+(e.stack||''),true));
