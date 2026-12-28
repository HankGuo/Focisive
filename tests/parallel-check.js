// Only a throwaway project containing three random codes is visible in this test.
async function parallelCheck(){
 const log=(text,done=false)=>bridge({op:'test',text,done})
 const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
 try{
   for(let i=0;i<200&&(!loaded||discovering);i++)await wait(100)
   const c=current()
   if(c.id!=='sample'||c.lead!=='codex'||c.rows.length||!c.project?.endsWith('并行样本')||!localEntries?.codex||!localEntries?.kimi)throw Error('preflight')
   const send=text=>{
     box.value=text;draft()
     if(go.disabled||canWrite(current(),text))throw Error('composer')
     go.click()
     return current().rows.at(-1).turn
   }
   const question=k=>'只读本项目 TASK.md。仅回答代号 '+k+' 对应的那一行。不要列出其他行，不要修改文件。'
   const A=send('请找 Kimi 一起核对。'+question('A'))
   const B=send(question('B'))
   openLead('kimi')
   const C=send(question('C')), count=runs.size
   const tags=new Map([[A,'A'],[B,'B'],[C,'C']])
   if(count!==3||active.size!==3||tags.size!==3)throw Error('not concurrent')
   log('CONCURRENT '+active.size)
   for(let i=0;i<1260&&runs.size;i++)await wait(500)
   for(const thread of db.chats)for(const r of runsFor(thread))stopTurn(thread,r.id)
   for(const chat of db.chats)for(const row of chat.rows.filter(x=>x.by!=='me')){
     log(JSON.stringify({task:tags.get(row.turn),lead:chat.lead,by:row.by,kind:row.kind,started:row.started,ended:row.ts,state:row.state,body:row.body.slice(0,180)}))
   }
   log('FINISH',true)
 } catch(e){log('FAIL '+String(e),true)}
}
parallelCheck()
