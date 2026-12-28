// Opt-in test only. Only a synthetic project and the fixed question are sent.
async function live() {
 const log=(text,done=false)=>bridge({op:'test',text,done})
 try {
   const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
   for(let i=0;i<140&&(!loaded||discovering);i++)await wait(80)
   const c=current()
   if(!c||c.id!=='lab2'||c.rows.length||!c.project?.endsWith('联调 样本')||ids.some(x=>!localEntries?.[x]))throw Error('preflight')
   log('PREFLIGHT '+Object.keys(localEntries).length+' '+document.querySelector('#dir').textContent)
   box.value='你去找 Codex 讨论两轮。仅核对 TASK.md，只读。每次发言都先输出自己在文件里的那一行，然后仅用一句话说如何防止重复派发，主控复核给出一个追问，第二轮回应追问。全程不写文件。'
   draft()
   if(discussCount(box.value)!==2||intent(box.value,c.lead).targets.length!==1||intent(box.value,c.lead).plan||go.disabled)throw Error('targets')
   go.click()
   for(let i=0;i<1400&&runs.size;i++)await wait(500)
   if(runs.size)stopTurn(c)
   for(const row of c.rows.filter(x=>x.by!=='me'))log(JSON.stringify({by:row.by,state:row.state,body:row.body.slice(0,350),kind:row.kind}))
   log('RETURN '+c.rows.filter(x=>x.state==='ok'&&x.by!=='me').length,true)
 }catch(e){log('FAIL '+String(e),true)}
}
live()
