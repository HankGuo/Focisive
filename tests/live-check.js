// Opt-in test only. Only a synthetic project and the fixed question are sent.
async function live() {
 const log=(text,done=false)=>bridge({op:'test',text,done})
 try {
   const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
   for(let i=0;i<140&&(!loaded||discovering);i++)await wait(80)
   const c=current()
   if(!c||c.id!=='lab2'||c.rows.length||!c.project?.endsWith('联调 样本')||ids.some(x=>!localEntries?.[x]))throw Error('preflight')
   log('PREFLIGHT '+Object.keys(localEntries).length+' '+document.querySelector('#dir').textContent)
   box.value='@Kimi @Antigravity @mcode @Claude @CodeBuddy 请各自只读当前目录 TASK.md，只回属于自己名字的一行，原样含校验码。主持人 Codex 也独立读同一文件，收尾时先写自己的那行，再列实际到场的其他成员。仅验证读文件，不写入，不另外邀请。'
   draft()
   if(intent(box.value,c.lead).targets.length!==5||intent(box.value,c.lead).plan||go.disabled)throw Error('targets')
   for(const id of ids){
     const config=hints[id]
     if(!config||!config.model)throw Error(id+' missing local model hint')
     inspector(id)
     if(id==='codex'){$('#modelChoice').value=config.model;$('#modelChoice').onchange();$('#effortChoice').value='low'}
     if(id==='kimi'||id==='mcode')$('#modelChoice').value=config.model
     $('[data-do=saveProfile]').click()
     if(sheet.open)throw Error(id+' profile did not save')
   }
   $('#roles').click()
   if(document.querySelectorAll('[data-role]').length!==6)throw Error('role count')
   for(const el of document.querySelectorAll('[data-role]')){el.value='custom!';el.onchange();$('#role_'+el.dataset.role).value='校验员，专注核对本人对应的代号。'}
   $('[data-do=saveRoles]').click()
   go.click()
   for(let i=0;i<1400&&runs.size;i++)await wait(500)
   if(runs.size)stopTurn(c)
   for(const row of c.rows.filter(x=>x.by!=='me'))log(JSON.stringify({by:row.by,state:row.state,body:row.body.slice(0,350),kind:row.kind,temporary:!!row.config?.role,explicitModel:!!row.config?.model,effort:row.config?.effort}))
   log('RETURN '+c.rows.filter(x=>x.state==='ok'&&x.by!=='me').length,true)
 }catch(e){log('FAIL '+String(e),true)}
}
live()
