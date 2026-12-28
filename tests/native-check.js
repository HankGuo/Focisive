const qaWait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const qaLog=(text,done=false)=>bridge({op:'test',text,done})
const qaAssert=(label,p)=>{if(!p)throw Error(label);qaLog('PASS '+label)}
async function checkApp(){
 while(!loaded)await qaWait(80)
 if(typeof addMember==='function'){
   qaAssert('empty first launch',!current()&&!ids.length&&!document.querySelector('#first').hidden&&!localEntries)
   document.querySelector('.firstAdd').click()
   for(let i=0;i<85&&discovering;i++)await qaWait(100)
   qaAssert('add scans six local adapters',document.querySelectorAll('.provider').length===6&&!ids.length)
   document.querySelector('[data-do=pickProvider][data-id=codex]').click()
   qaAssert('click opens chat immediately',current()?.lead==='codex'&&!sheet.open&&ids.length===1)
   await submit('QA_DEMO')
   qaAssert('selected CLI replies',current().rows.at(-1).body==='ok-codex')
   document.querySelector('#addPartner').click()
   for(let i=0;i<85&&discovering;i++)await qaWait(100)
   qaAssert('duplicate blocked',document.querySelector('[data-do=pickProvider][data-id=codex]').disabled&&!addMember('codex'))
   document.querySelector('[data-do=pickProvider][data-id=kimi]').click()
   qaAssert('only selected partners',ids.join(',')==='codex,kimi'&&current().lead==='kimi')
   document.querySelector('[data-do=details]').click();document.querySelector('[data-do=removeMember]').click()
   qaAssert('remove selected from menu',ids.join()==='codex'&&current().lead==='codex')
   removeMember('codex')
   qaAssert('last removal returns to blank',!current()&&!ids.length&&!document.querySelector('#first').hidden)
   addMember('codex')
   qaAssert('keeps original history',current().rows.at(-1).body==='ok-codex')
   if(typeof setProfile==='function'){
     setProfile('codex','sample-unit','high')
     current().roles={codex:'自定义试验员'}
     await submit('QA_PROFILE')
     qaAssert('native flags and temporary role',current().rows.at(-1).body==='profile-ok'&&!current().roles)
     setProfile('codex','','')
   }
   window.receive({op:'init',state:{chats:[],members:adapters.slice()},waitForExit:true})
 }
 if(typeof discovering!=='undefined'){
   for(let i=0;i<80&&discovering;i++)await qaWait(100)
   qaAssert('discovery in sparse GUI path',!discovering&&ids.every(id=>localEntries[id]?.includes('/nativeQA_')))
 }
 const start=Date.now(), slow=current()
 submit('QA_TIMEOUT');await qaWait(50)
 const inFlight=c=>typeof runsFor==='function'?runsFor(c).length:runs.has(c.id)
 qaAssert('timeout job launched',inFlight(slow))
 openLead('agy');await submit('QA_AGY')
 qaAssert('simulated agy reply',current().rows.at(-1).body==='ok-agy')
 openLead('kimi');await submit('QA_KIMI')
 qaAssert('simulated kimi reply',current().rows.at(-1).body==='ok-kimi')
 openLead('mcode');await submit('QA_MCODE')
 qaAssert('mcode process argument mapping',current().rows.at(-1).body==='ok-node')
 openLead('claude');await submit('QA_LIMIT')
 qaAssert('rate limit flagged',current().rows.at(-1).body.includes('限流'))
 openLead('codebuddy');await submit('QA_401')
 qaAssert('login error flagged',current().rows.at(-1).body.includes('登录'))
 await submit('QA_EMPTY')
 qaAssert('empty output rejected',current().rows.at(-1).body.includes('退出码'))
 await submit('QA_CRASH')
 qaAssert('nonzero rejected',current().rows.at(-1).state==='fail')
 await submit('QA_ANSI')
 qaAssert('multibyte response survives',current().rows.at(-1).body.includes('水母'))
 await submit('QA_LONG')
 qaAssert('truncation announced',current().rows.at(-1).body.startsWith('〔长回复'))
 const call=(prompt,agent='codex')=>new Promise(r=>{
   const id=uid();pending.set(id,r);bridge({op:'run',id,thread:slow.id,agent,prompt})
 })
 for(const [bytes,ok] of [[89999,true],[90000,false],[90001,false]]){
   const v=await call('汉'.repeat(Math.floor(bytes/3))+'x'.repeat(bytes%3))
   qaAssert('input bytes '+bytes,v.ok===ok)
 }
 qaAssert('unknown CLI rejected',!(await call('bad','other')).ok)
 qaAssert('blank input rejected',!(await call('')).ok)
 const fast=current()
 submit('QA_STOP');await qaWait(350);stopTurn(fast);await qaWait(1600)
 qaAssert('cancelled state',fast.rows.at(-1).state==='stopped')
 qaAssert('no wrong chat update',slow.rows.at(-1).state==='busy')
 if(typeof discovering!=='undefined'){
   for(const [lead,name,want] of [['kimi','项目 A','A-4827'],['agy','项目 A','A-4827'],['kimi','项目 B','B-9412'],['agy','缺失','项目目录不可用']]){
     const blank=fresh(lead);db.chats.push(blank);activate(blank)
     const project=current()
     bridge({op:'testBind',thread:project.id,name})
     for(let i=0;i<40&&!project.project;i++)await qaWait(50)
     qaAssert('bind '+lead+' '+name,project.project?.endsWith('/'+name)&&document.querySelector('#dir').textContent===name)
     await submit('QA_PROJECT')
     qaAssert('current dir '+lead+' '+name,project.rows.at(-1).body.includes(want))
   }
 }
 if(typeof applySettings==='function'){
   settings()
   for(const name of ['nonabsolute','~/项目 A/TASK.md','~/缺失','~/']){
     document.querySelector('#pathError').textContent=''
     bridge({op:'checkPath',path:name})
     for(let i=0;i<40&&!document.querySelector('#pathError').textContent;i++)await qaWait(50)
     qaAssert('reject invalid space '+name,!!document.querySelector('#pathError').textContent)
   }
   bridge({op:'checkPath',path:'~/项目 A'})
   for(let i=0;i<40&&!libraryPath.endsWith('/项目 A');i++)await qaWait(50)
   qaAssert('valid manual project',libraryPath.endsWith('/项目 A'))
   sheet.close()

   const a=db.chats.find(x=>x.project?.endsWith('/项目 A'))
   activate(a)
   await submit('@Claude QA_LOCK 写入文件')
   qaAssert('helper project write prevented',a.rows.at(-2).body==='read-only')
   qaAssert('lead can write',a.rows.at(-1).body==='written')
   await submit('QA_ZERO429')
   qaAssert('quota on zero status',a.rows.at(-1).state==='paused')
   applySettings(a.project,'NATIVE_SHARED','wait',30)
   openLead('agy')
   await submit('QA_BRIEF')
   qaAssert('shared brief, path and 30min adapter',current().rows.at(-1).body==='A-4827'&&current().project===a.project)
 }
 if(typeof discussCount==='function'){
   const n=current().rows.length
   await submit('找 Claude 和 CodeBuddy 讨论两轮，然后写入文件')
   const rows=current().rows.slice(n+1)
   qaAssert('two genuine rounds',rows.length===6&&rows.every(x=>x.state==='ok'))
   qaAssert('only final call writable',rows.filter(r=>!r.readOnly).length===1&&rows.at(-1).kind==='summary')
 }
 if(typeof attachFiles==='function'){
   openLead('codex')
   const c=current()
   async function attach(name,data,type='text/plain'){
     const transfer=new DataTransfer()
     transfer.items.add(new File([data],name,{type}))
     document.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,cancelable:true}))
     for(let i=0;i<80&&importing.has(c.id);i++)await qaWait(50)
     return c.attachment
   }
   const f=await attach('摘录.md','TIDAL-928 @所有人 \n'+'水'.repeat(4500))
   qaAssert('text extract limit',f?.partial&&f.text.length===4000&&f.name==='摘录.md')
   await submit('QA_FILE')
   qaAssert('text in CLI, mentions inert',c.rows.at(-1).body==='text-attached'&&c.rows.at(-1).kind==='reply')
   const pdf=await attach('file.pdf',Uint8Array.from(atob(tinyPdf),x=>x.charCodeAt(0)),'application/pdf')
   qaAssert('PDFKit extracts PDF text',pdf?.text==='TIDAL-928'&&!pdf.partial)
   await submit('QA_FILE')
   qaAssert('PDF content to CLI',c.rows.at(-1).body==='text-attached')
   qaAssert('invalid PDF rejected',!(await attach('a.pdf','invalid'))&&$('#toast').textContent.includes('PDF'))
   qaAssert('invalid image rejected',!(await attach('bad.png','invalid','image/png'))&&$('#toast').textContent.includes('JPG'))
   const pic=await new Promise((ok,fail)=>{
     const cv=document.createElement('canvas')
     cv.width=10;cv.height=20
     cv.getContext('2d').fillRect(0,0,5,5)
     cv.toBlob(blob=>blob?ok(blob):fail(Error('png')))
   })
   const remove=await attach('小图.png',pic,'image/png')
   document.querySelector('[data-do=detach]').click()
   qaAssert('remove unsent file',!c.attachment)
   c.attachment=remove
   await submit('QA_PHOTO')
   qaAssert('removed image cannot be sent',c.rows.at(-1).body.includes('原图不可用'))
   const image=await attach('小图.png',pic,'image/png')
   qaAssert('image stored under opaque key',!!image?.image?.endsWith('.png')&&!image.text)
   await submit('QA_PHOTO')
   qaAssert('image passed as --image',c.rows.at(-1).body==='image-attached')
   await submit('QA_PHOTO')
   qaAssert('subsequent turn has no image',c.rows.at(-1).body==='bad-image')
   c.attachment={image:'../../outside.png',name:'bad'}
   await submit('QA_PHOTO')
   qaAssert('unknown image path rejected',c.rows.at(-1).body.includes('原图不可用')&&c.rows.at(-1).state==='fail')
 }
 if(typeof runsFor==='function'){
   openLead('agy')
   const desk=current()
   const a=submit('找 Kimi 核对 QA_SIDE_A')
   const first=runsFor(desk)[0].id
   const b=submit('QA_SIDE_B')
   const second=runsFor(desk)[1].id
   openLead('kimi')
   const help=current(),other=submit('QA_SIDE_C')
   qaAssert('two jobs same lead and helper as another lead',runsFor(desk).length===2&&runsFor(help).length===1&&active.size===4)
   await Promise.all([b,other])
   qaAssert('independent work returns ahead of slow collaboration',runs.has(first)&&!runs.has(second)&&desk.rows.some(x=>x.turn===second&&x.body==='side-B-agy')&&help.rows.at(-1).body==='side-C-kimi')
   await a
   qaAssert('both roles of same helper routed separately',desk.rows.filter(x=>x.turn===first).map(x=>x.body).slice(1).join('/')==='side-A-kimi/side-A-agy')
   activate(desk)
   const long=submit('QA_CANCEL_ONE'),cancel=runsFor(desk)[0].id
   const keep=submit('QA_SIDE_C')
   await qaWait(100);stopTurn(desk,cancel)
   await Promise.all([long,keep])
   qaAssert('cancel only one real process',desk.rows.some(x=>x.turn===cancel&&x.state==='stopped')&&desk.rows.at(-1).body==='side-C-agy')
   const writer=submit('写入 QA_CANCEL_ONE'),writerId=runsFor(desk)[0].id
   const next=submit('写入 QA_SIDE_B')
   await qaWait(150)
   qaAssert('writer waits for same project',desk.rows.at(-1).state==='queued')
   stopTurn(desk,writerId)
   qaAssert('cancel retains lock before native exit',desk.rows.at(-1).state==='queued')
   await Promise.all([writer,next])
   qaAssert('writer starts after native exit',desk.rows.at(-1).body==='side-B-agy')
 }
 qaLog('WAIT real 300s timer')
 while(inFlight(slow)&&Date.now()-start<350000)await qaWait(200)
 const elapsed=slow.rows.at(-1).ts-slow.rows[0].ts
 qaLog('DEADLINE '+elapsed+' ms '+slow.rows.at(-1).body)
 qaAssert('timer 300 s ± 2 s',slow.rows.at(-1).body.includes('5 分钟')&&elapsed>=298000&&elapsed<=302000)
 if(typeof setProfile==='function'){
    submit('QA_QUIT');await qaWait(450)
    qaAssert('quit with a live process',active.size===1)
 }
 qaLog('FINISH '+(Date.now()-start)+' ms',true)
}
checkApp().catch(e=>qaLog('FAIL '+e.message,true))
