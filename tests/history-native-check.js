// Appended only to an isolated -D TESTING WKWebView. Synthetic local history,
// no fake or real provider calls and no bridge monkey-patching.
const historyTestPause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const historyTestStats=values=>{const sorted=values.slice().sort((a,b)=>a-b);const round=x=>Math.round(x*10)/10;return {n:sorted.length,median_ms:round(sorted[Math.floor(sorted.length/2)]||0),p95_ms:round(sorted[Math.ceil(.95*sorted.length)-1]||0),max_ms:round(sorted.at(-1)||0),total_ms:round(values.reduce((a,b)=>a+b,0))}}
const historyTestLog=(text,done=false)=>bridge({op:'test',text:JSON.stringify(text),done})
const historyTestCheck=(check,name)=>{if(!check)throw Error(name)}
async function runHistoryNative(){
 for(let i=0;i<200&&(!loaded||discovering);i++)await historyTestPause(50)
 const c=current(),fixtures=c?.rows.length,optimized=typeof paintHistory==='function'
 historyTestCheck(loaded&&!discovering&&c?.id==='histqa'&&ids.length===1&&c.rows.every(x=>String(x.body).startsWith('SYNTHETIC_')),'isolated synthetic fixture')
 const nodesStart=$('#messages').querySelectorAll('[data-row]').length
 historyTestCheck(!optimized||nodesStart<=160,'bounded initial rows')
 if(optimized&&fixtures>160){
   const oldest=c.rows[0].id
   historyTestCheck(![...$('#messages').querySelectorAll('[data-row]')].some(x=>x.dataset.row===oldest),'old messages not pre-rendered')
   locateHistoryRow(c,oldest)
   historyTestCheck([...$('#messages').querySelectorAll('[data-row]')].some(x=>x.dataset.row===oldest),'history search locates old row')
   navigateHistory('newer')
   historyTestCheck(![...$('#messages').querySelectorAll('[data-row]')].some(x=>x.dataset.row===oldest),'newer page advances')
   navigateHistory('latest')
   historyTestCheck([...$('#messages').querySelectorAll('[data-row]')].some(x=>x.dataset.row===c.rows.at(-1).id),'latest page restores tail')
   historyTestCheck(Math.abs(feed.scrollHeight-feed.clientHeight-feed.scrollTop)<4,'latest page scrolls to tail')
   // Synthetic in-memory earlier active state, without process/bridge runs.
   // Verify that pagination never hides the request, waiting parent and child.
   const user=c.rows[0],reply=c.rows[1],oldState=reply.state,oldBody=reply.body
   const child={id:'pinchild',turn:user.turn,by:'codex',body:'SYNTHETIC_PINNED_CHILD',kind:'delegation',source:'codex',parentId:reply.id,state:'ok',ts:Date.now()}
   reply.chain=[{child:child.id,before:''}];reply.state='waiting';reply.waitingChild=child.id
   c.rows.push(child);runs.set(user.turn,{id:user.turn,thread:c.id,pass:1,passes:1,keys:new Set()})
   render(false,c.id)
   const visibleIds=new Set([...$('#messages').querySelectorAll('[data-row]')].map(x=>x.dataset.row))
   historyTestCheck([user.id,reply.id,child.id].every(id=>visibleIds.has(id)),'complete earlier running turn and child pinned')
   runs.delete(user.turn);c.rows.pop();reply.state=oldState;reply.body=oldBody;delete reply.chain;delete reply.waitingChild
   navigateHistory('latest')
   historyTestCheck(![...$('#messages').querySelectorAll('[data-row]')].some(x=>x.dataset.row===oldest),'completed older turn becomes paged again')
 }
 await historyTestPause(100)
 const durations=[],wholeStart=performance.now();let idx=0
 const change=()=>{const t=performance.now();save();render(false,c.id);durations.push(performance.now()-t)}
 for(let i=0;i<12;i++){
   const turn='bench'+i,ts=Date.now()
   const user={id:turn+'u',turn,by:'me',body:'SYNTHETIC_USER_'+i,kind:'user',source:'me',state:'ok',ts}
   const row={id:turn+'r',turn,by:'codex',body:'',kind:'reply',source:'me',state:'queued',ts:ts+1}
   c.rows.push(user,row);change()
   row.state='busy';row.started=Date.now();change()
   row.state='ok';row.body='SYNTHETIC_RESULT_'+i+' x'.repeat(2000);change()
 }
 // Nine more actual state mutations and snapshots. They alter one recent turn,
 // rather than creating another 9 tasks. This isolates rendering/save overhead.
 const latest=c.rows.at(-2)
 for(let i=0;i<9;i++){latest.notes=[{text:'SYNTHETIC_NOTE_'+i,ts:Date.now()}];change()}
 const elapsed=performance.now()-wholeStart,finalNodes=$('#messages').querySelectorAll('[data-row]').length
 historyTestCheck(durations.length===45&&c.rows.length===fixtures+24,'45 changes and 12 synthetic turns preserved')
 historyTestCheck(!optimized||finalNodes<=160,'bounded after mutations')
 historyTestCheck([...$('#messages').querySelectorAll('[data-row]')].some(x=>x.dataset.row==='bench11r'),'latest synthetic turn visible')
 const result={success:true,optimized,initial_rows:fixtures,initial_dom_rows:nodesStart,final_dom_rows:finalNodes,final_history_rows:c.rows.length,local_mutations:45,render_and_submit_ms:historyTestStats(durations),loop_ms:Math.round(elapsed),state_chars:JSON.stringify(db).length}
 // The new native quit handshake must capture a latest draft that has not yet
 // crossed the bridge. The baseline comparison does not use this extra check.
 if(optimized)c.draft='SYNTHETIC_QUIT_FLUSH_PROBE'
 historyTestLog(result,true)
}
runHistoryNative().catch(e=>historyTestLog({success:false,error:String(e.message||e)+" "+String(e.stack||"")},true))
