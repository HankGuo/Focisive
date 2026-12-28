// Real native WKWebView UI clicks and directory validation; no model requests.
// Synthetic completed/paused rows are declared below ONLY to check UI layout.
;(async()=>{
 const pause=ms=>new Promise(r=>setTimeout(r,ms)),log=(text,done=false)=>bridge({op:'test',text,done})
 const assert=(check,label)=>{if(!check)throw Error(label);log('PASS '+label)}
 const until=async(fn,what)=>{for(let n=0;n<200;n++){if(fn())return;await pause(40)}throw Error('timeout '+what)}
 const click=sel=>{const e=$(sel);if(!e||e.disabled||e.hidden||e.closest('[hidden]'))throw Error('unavailable '+sel);e.click()}
 const type=text=>{box.value=text;box.dispatchEvent(new Event('input',{bubbles:true}))}
 const round=()=>buildRound(current(),box.value)
 const shot=async id=>{await pause(300);bridge({op:'shot',id});await pause(300)}
 const same=(actual,expected)=>[...actual].sort().join(',')===[...expected].sort().join(',')
 window.addEventListener('error',e=>log('BROWSER ERROR '+(e.error?.stack||e.message)))
 const actualReceive=window.receive;window.receive=m=>{try{return actualReceive(m)}catch(e){log('BROWSER RECEIVE ERROR '+m.op+' '+(e.stack||String(e)));throw e}}
 try{
  await until(()=>loaded,'initial app')
  assert(!current()&&!$('#first').hidden,'actual first-run empty app')
  click('.firstAdd');await until(()=>localEntries&&!discovering,'real CLI discovery')
  const usable=Object.keys(localEntries).filter(id=>adapters.includes(id)&&localEntries[id].startsWith('/'))
  assert(usable.length>=3,'discover at least three actual installed commands')
  const lead=usable.includes('agy')?'agy':usable[0],helper=usable.find(x=>x!==lead),third=usable.find(x=>x!==lead&&x!==helper)
  click('[data-do=pickProvider][data-id='+lead+']')
  click('#addPartner');await until(()=>!discovering,'second picker');click('[data-do=pickProvider][data-id='+helper+']')
  click('#addPartner');await until(()=>!discovering,'third picker');click('[data-do=pickProvider][data-id='+third+']')
  click('[data-do=contact][data-id='+lead+']')
  assert(current().lead===lead&&!$('#globalTasks').hidden,'first partner selected and global task rail visible')
  type('请删除文件')
  assert(!round().writable&&$('#access').textContent.includes('只读'),'imperative text not write permission')
  click('#access')
  assert(sheet.open&&$('#sheetTitle').textContent==='本次授权'&&$('#sheetBody').textContent.includes('停止任务也不会撤销'),'single authorization surface')
  click('#authorizeWrite');click('[data-do=close]');assert(!round().writable,'cancel does not authorize')
  click('#access');click('#authorizeWrite');click('[data-do=applyAuthorization]');assert(round().writable,'explicit per-task write grant')
  click('#access');click('#authorizeWrite');click('[data-do=applyAuthorization]');assert(!round().writable,'write authorization can be revoked')
  type('不要修改任何文件')
  click('#access');assert($('#authorizeWrite').disabled,'explicit negative veto in unified panel');click('[data-do=close]')
  type('请查看 @'+nameOf(helper)+' 的观点')
  assert(!round().targets.length,'manually typed mention alone never authorizes')
  type('请你协作讨论')
  click('#access');click('[data-roster='+third+']');click('[data-do=applyAuthorization]')
  assert(round().allowed.includes(third)&&!round().shareRoster.length,'dynamic roster separate from original text consent')
  click('#invite');assert(!menu.hidden,'real explicit recipient picker opens')
  const pick=$('#menu [data-id='+helper+']')
  assert(pick&&pick.textContent.includes('加入并分享')&&menu.textContent.includes('授权分享本轮原文'),'recipient picker clearly says it shares text')
  click('#menu [data-id='+helper+']')
  assert(same(round().targets,[helper])&&same(round().shareRoster,[helper])&&round().allowed.includes(third),'explicit recipient selected and share confined to that member')
  assert($('#inviting').textContent.includes(nameOf(helper))&&!$('#inviting').hidden,'visible removable recipient chip')
  click('#access')
  assert($('[data-share-person='+helper+']').checked&&!$('[data-share-person='+third+']').checked,'unified panel discloses exact per-person share scope')
  const advanced=$('.advancedAuthorization')
  advanced.open=true
  const footer=$('#sheetBottom'),scroll=$('#sheetBody')
  const inDialog=()=>{
    const r=footer.getBoundingClientRect(),bounds=sheet.getBoundingClientRect()
    return r.top>bounds.top&&r.bottom<=bounds.bottom+1&&r.bottom<=innerHeight
  }
  assert(inDialog(),'authorization buttons visible with advanced options expanded')
  scroll.scrollTop=scroll.scrollHeight
  assert(inDialog()&&scroll.scrollTop>0,'permission details scroll independently of actions')
  advanced.open=false;scroll.scrollTop=0
  await shot('unified_authorization')
  click('[data-share-person='+third+']');click('[data-do=close]')
  assert(same(round().shareRoster,[helper]),'cancel leaves prior exact share scope')
  click('#access');click('[data-share-person='+helper+']');click('[data-do=applyAuthorization]')
  assert(round().needsRecipientTask?.includes(helper)&&$('#go').disabled&&$('#routeWarning').textContent.includes(nameOf(helper)),'cannot send direct member without authorized content')
  click('#access');click('[data-share-person='+helper+']');click('[data-do=applyAuthorization]')
  assert(!round().needsRecipientTask?.length,'explicitly granting per-person content restores route')
  await shot('recipient_chip')
  click('[data-do=removeRecipient][data-id='+helper+']')
  assert(!round().targets.length&&!round().shareRoster.includes(helper)&&round().allowed.includes(third),'remove chip revokes direct recipient without changing unrelated roster')
  type('')
  assert(!round().allowed.length&&!round().shareRoster.length&&!round().targets.length&&!round().writable,'clearing draft revokes all permissions')
  if(lead==='agy'){
   type('检查同任务会话模式')
   click('#access');click('.advancedAuthorization summary')
   assert(!$('#authorizeNativeContinuity').checked&&!$('#authorizeNativeContinuity').disabled,'Agy native continuation preview is opt-in and default-off')
   click('#authorizeNativeContinuity');click('[data-do=applyAuthorization]')
   assert(current().nativeContinuity===true,'Agy preview explicitly enabled for current draft')
   type('')
   assert(!current().nativeContinuity,'clearing draft also revokes native continuity')
  }
  click('[data-do=profile][data-id='+lead+']')
  assert(!!$('#modelChoice')&&!!$('#effortChoice')&&!$('#persona'),'only model and thinking strength are editable')
  assert($('#sheetBody').textContent.includes('账号余量（可选）')&&!$('[data-do=creditPage]'),'quota information is optional and no website jump')
  click('[data-do=close]')
  type('【界面测试】仅检查发送控件，不触发真实模型')
  for(const report of [{error:'unsupported'},{error:'unknown'},{error:'permission'},{at:Date.now(),rows:[{name:'5 小时',left:0,group:'Gemini'}]}]){
    quotas.set(lead,report);updateBox()
    assert(!go.disabled&&go.title==='发送'&&!go.classList.contains('quotaHold')&&!sheet.open,'advisory quota never changes send availability')
  }
  quotas.delete(lead);type('')
  click('#book');click('[data-do=manual]');$('#directory').value=focusQAProject;click('[data-do=checkPath]')
  await until(()=>$('#pathText')?.textContent===focusQAProject,'native project validation')
  click('[data-do=apply]');await until(()=>current().project===focusQAProject,'project applied')
  const first=current(),tt=Date.now(),turn='qa-final-turn'
  const uncertainTurn='qa-uncertain-write'
  first.rows=[{id:'qa-write-question',turn:uncertainTurn,by:'me',kind:'user',state:'ok',body:'【合成界面样本】写任务',ts:tt-2,route:{authVersion:3,profiles:{[lead]:{model:'',effort:''}}}},
    {id:'qa-write-result',turn:uncertainTurn,by:lead,kind:'reply',state:'fail',body:'【合成界面样本】写入未确认',ts:tt-1,readOnly:false,launched:true,uncertainWrite:true,config:{model:'',effort:''}}]
  save();render()
  click('[data-do=retry][data-id=qa-write-result]')
  assert(sheet.open&&$('#sheetTitle').textContent==='上次写入结果未确认'&&$('[data-do=confirmWriteRetry]').disabled,'uncertain write retry requires explicit review before any new invocation')
  click('#writeReviewChecked');assert(!$('[data-do=confirmWriteRetry]').disabled,'review acknowledgement enables retry')
  click('[data-do=close]');assert(!runs.size&&!active.size,'cancel write review launches no work')
  // Synthetic local UI-only history; never interpreted as actual provider responses.
  const user={id:'qa-question',turn,by:'me',kind:'user',state:'ok',body:'【合成界面样本】比较两个方案',ts:tt}
  const final={id:'qa-final',turn,by:lead,kind:'reply',state:'ok',body:'【合成界面样本】主控建议先做 A。',ts:tt+2,chain:[{child:'qa-child'}]}
  const child={id:'qa-child',turn,by:helper,kind:'delegation',state:'ok',body:'【合成界面样本】伙伴观点 B。',task:'独立评估',parentId:'qa-final',ts:tt+1}
  first.rows=[user,child,final];save();render()
  assert($('#messages .finalCaption')?.textContent==='主控结论','successful collaborative result gives final output priority')
  const visible=$('#messages .historyTurn')
  assert(visible.querySelector('[data-row="qa-final"]')&&visible.querySelector('details.exchange [data-row="qa-child"]')&&!visible.querySelector('details.exchange').open,'all child results remain inspectable but collapsed')
  await shot('final_first')
  const synthChat=fresh(third)
  const pauseTurn='qa-other-project-turn'
  synthChat.rows=[{id:'qa-other-question',turn:pauseTurn,by:'me',kind:'user',state:'ok',body:'【合成界面样本】另一个项目待处理',ts:tt+3},{id:'qa-other-paused',turn:pauseTurn,by:third,kind:'reply',state:'paused',reason:'quota',body:'【合成界面样本】待处理，不是真实余额',ts:tt+4}]
  db.chats.push(synthChat);save();render()
  const card=$('#globalTaskList [data-id="'+synthChat.id+'|qa-other-paused"]')
  assert(card&&card.textContent.includes('待我处理')&&card.textContent.includes('个人空间'),'global task rail exposes another project and attention state')
  await shot('global_tasks')
  click('#globalTaskList [data-id="'+synthChat.id+'|qa-other-paused"]')
  assert(current().id===synthChat.id&&$('#messages [data-row="qa-other-paused"]'),'global card navigates straight to original conversation and task')
  // Browser FileReader -> real Swift parser -> WKWebView. No personal files.
  const loadFile=async(name,body)=>{
    attachFiles([new File([body],name)])
    await until(()=>!importing.has(current().id),'file response '+name)
    return current().attachment
  }
  for(const [name,data] of [['empty.txt',''],['space.txt','  '],['.private.txt','hidden'],
      ['bad.txt','A\0B'],['raw.txt',new Uint8Array([255])],['fake.pdf','invalid'],
      ['binary.exe','data'],['large.txt','x'.repeat(6*1024*1024+1)]]){
    assert(!await loadFile(name,data),'attachment refused '+name)
  }
  for(const n of [3999,4000,4001,6*1024*1024]){
    const input=n>4001?'a':'🌲'
    const file=await loadFile('tree.md',input.repeat(n))
    assert(file?.text===input.repeat(Math.min(n,4000))&&file.partial===(n>4000),'attachment scalar and byte limits '+n)
    click('[data-do=detach]')
  }
  const canvas=document.createElement('canvas')
  canvas.width=4;canvas.height=4
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!ids.includes('codex')&&localEntries.codex)addMember('codex')
  if(ids.includes('codex')){
    openLead('codex')
    assert(!await loadFile('broken.png','not an image'),'reject broken PNG')
    assert((await loadFile('sample.png',png))?.image?.endsWith('.png'),'single Codex image saved')
    click('[data-do=detach]')
    openLead(ids.find(id=>id!=='codex'))
    assert(!await loadFile('sample.png',png),'reject images for another lead')
  }
  assert(!runs.size&&!active.size&&!quotaJob&&!quotaQueue.length,'no model or quota execution requested')
  log('PASS FINISH REAL NATIVE FOCUS UI',true)
 }catch(e){log('FAIL '+String(e),true)}
})()
