// Native production DOM interaction only: no submit/go click, quota button, fake callbacks, or stub vendor process.
;(async()=>{
 const pause=ms=>new Promise(r=>setTimeout(r,ms)),log=(text,done=false)=>bridge({op:'test',text,done})
 const assert=(check,label)=>{if(!check)throw Error(label);log('PASS '+label)}
 const until=async(fn,what)=>{for(let n=0;n<200;n++){if(fn())return;await pause(40)}throw Error('timeout '+what)}
 const click=sel=>{const el=$(sel);if(!el||el.disabled)throw Error('unavailable '+sel+' sheet='+sheet.open+' discover='+discovering+' providers='+($('#providers')?.textContent||'n/a')+' members='+ids.join(','));el.click()}
 const type=text=>{box.value=text;box.dispatchEvent(new Event('input',{bubbles:true}))}
 const round=()=>buildRound(current(),box.value)
 const shot=async(id)=>{await pause(250);bridge({op:'shot',id});await pause(250)}
 const close=()=>click('[data-do=close]')
 window.addEventListener('error',e=>log('BROWSER ERROR '+(e.error?.stack||e.message)))
 const actualReceive=window.receive;window.receive=m=>{try{return actualReceive(m)}catch(e){log('BROWSER RECEIVE ERROR '+m.op+' '+(e.stack||String(e)));throw e}}
 try{
  await until(()=>loaded,'initial app')
  assert(!current()&&!$('#first').hidden,'blank first-run actual native state')
  click('.firstAdd');await until(()=>localEntries&&!discovering,'real CLI discovery')
  const usable=ids.length===0&&Object.keys(localEntries).filter(id=>adapters.includes(id)&&localEntries[id].startsWith('/'))
  assert(usable.length>=2,'actual picker discovers at least two existing native CLIs')
  const lead=usable.includes('agy')?'agy':usable[0],helper=usable.includes('kimi')&&lead!=='kimi'?'kimi':usable.find(x=>x!==lead)
  click('[data-do=pickProvider][data-id='+lead+']')
  assert(current().lead===lead&&!$('#bottom').hidden&&$('#title').textContent.includes(nameOf(lead)),'first partner click actually renders chat')
  click('#addPartner');await until(()=>!discovering,'second picker')
  click('[data-do=pickProvider][data-id='+helper+']');assert(ids.includes(helper),'second real partner added')
  const third=usable.find(x=>x!==lead&&x!==helper);if(third){click('#addPartner');await until(()=>!discovering,'third picker');click('[data-do=pickProvider][data-id='+third+']');assert(ids.includes(third),'third real partner added to verify whitelist narrowing')}
  click('[data-do=contact][data-id='+lead+']');assert(current().lead===lead,'select any existing partner as main')
  type('请删除当前文件');assert(!round().writable&&$('#access').textContent==='只读','imperative text does not auto-authorize write')
  click('#access');assert(sheet.open&&$('#sheetTitle').textContent.includes('授权')&&$('#sheetBody').textContent.includes('停止任务也不会撤销'),'write consent sheet warns before granting')
  await shot('write_consent');close();assert(!round().writable,'closing prompt leaves read-only')
  click('#access');click('[data-do=allowWrite]');assert(round().writable&&$('#access').getAttribute('aria-pressed')==='true','explicit one-message write grant works')
  click('#access');assert(!round().writable&&$('#access').textContent==='只读','write switch revokes same draft permission')
  type('不要修改任何文件');assert(!round().writable&&$('#access').disabled,'explicit read-only text vetoes consent')
  type('你自己找合适的伙伴讨论');assert(round().allowed.length<=1&&$('#collaborate').textContent==='不转派','free collaboration text alone no auto-expansion')
  click('#collaborate');assert(sheet.open&&document.querySelectorAll('[data-roster]').length===ids.length-1,'scope sheet contains only selected local members')
  assert(!$('#shareRound').checked&&$('#shareRound').disabled,'round sharing disabled until named participants')
  click('[data-roster='+helper+']');assert($('#shareRound').disabled===false,'explicit roster enables separate privacy option')
  await shot('roster_privacy');click('[data-do=applyCollaboration]');assert(round().allowed.includes(helper)&&round().allowed.every(id=>id===lead||id===helper)&&!round().shareRound,'explicit selected roster, no full-round sharing')
  assert($('#policyNotice').textContent.includes(nameOf(helper))&&$('#policyNotice').textContent.includes('不会自动拼接此前一对一私聊'),'draft describes actual recipient and isolation')
  await shot('scope_disclosure');click('#collaborate');click('#shareRound');click('[data-do=applyCollaboration]')
  assert(round().shareRound&&$('#policyNotice').textContent.includes('本轮原文及文字附件摘录'),'optional round-text/attachment sharing is explicit and visible')
  click('#collaborate');click('[data-roster='+helper+']');click('[data-do=applyCollaboration]');assert(round().allowed.length<=1&&!round().shareRound,'unselecting last helper revokes dynamic and sharing')
  type('');click('#invite');assert(!menu.hidden,'mention button opens real roster menu');click('#menu [data-do=pick][data-id='+helper+']');assert(box.value.includes('@'+nameOf(helper)),'pick adds an explicit mention to input');type(box.value+'请给意见');assert(round().targets.includes(helper)&&round().allowed.length<=1,'explicit @ directs one participant without dynamic expansion')
  click('#collaborate');assert($('#sheetBody').textContent.includes(nameOf(helper))&&!$('#shareRound').disabled,'explicit @ can separately opt in to the text attachment sharing')
  close();assert(!round().shareRound,'closing privacy prompt leaves original scope unchanged')
  click('#roles');assert(document.querySelectorAll('[data-role]').length===2,'per-task role panel lists only authorized members');const assignment=$('[data-role='+helper+']');assignment.value='独立评审';assignment.onchange();click('[data-do=saveRoles]');assert(current().roles[helper]==='独立评审','role choice applies only to this draft')
  click('[data-do=profile][data-id='+lead+']');assert($('#sheetBody').textContent.includes('服务端已验证')&&$('#metrics').textContent.includes('未确认'),'model and quota UI disclaim actual verification')
  $('#modelChoice').value='custom!';$('#modelChoice').onchange();$('#modelInput').value='qa-model-only-local';$('#modelInput').oninput();const preset=[...$('#effortChoice').options].find(x=>x.value);if(preset)$('#effortChoice').value=preset.value;click('[data-do=saveProfile]');assert(profile(lead).model==='qa-model-only-local'&&(!preset||profile(lead).effort===preset.value),'model and effort selection persist as local request settings only')
  click('#book');click('[data-do=manual]');$('#directory').value=policyQAProject;click('[data-do=checkPath]');await until(()=>$('#pathText')?.textContent===policyQAProject,'real native path validation')
  click('[data-do=apply]');await until(()=>current().project===policyQAProject,'isolated project apply');assert(current().project===policyQAProject,'shared-project selection is validated by real Swift bridge')
  type('请修改项目');click('#access');assert($('#sheetBody').textContent.includes(policyQAProject),'write dialog discloses real chosen directory');close()
  click('[data-do=contact][data-id='+helper+']');assert(current().lead===helper&&!round().writable,'authority isolated per lead and conversation')
  // CodeBuddy is genuinely discoverable, but its adapter explicitly reports unsupported quota without native invocation.
  assert(usable.includes('codebuddy'),'real CodeBuddy executable available for local-only usage command')
  if(!ids.includes('codebuddy')){click('#addPartner');await until(()=>!discovering,'CodeBuddy picker');click('[data-do=pickProvider][data-id=codebuddy]')}else click('[data-do=contact][data-id=codebuddy]')
  assert(current().lead==='codebuddy','open real CodeBuddy UI for no-provider usage branch')
  const cbHelper=ids.find(x=>x!=='codebuddy')
  type('请确认');click('#access');click('[data-do=allowWrite]');click('#collaborate');click('[data-roster='+cbHelper+']');click('#shareRound');click('[data-do=applyCollaboration]')
  assert(round().writable&&round().allowed.includes(cbHelper)&&round().shareRound,'draft has explicit grants before local usage action')
  type('/usage');click('#go');await until(()=>sheet.open&&$('#metrics')&&quotas.get('codebuddy')?.error==='unsupported','actual local usage command')
  assert(current().access!== 'write'&&!current().collaborate&&!current().roster&&!current().shareRound,'local usage clears all write, dynamic roster, and round-sharing grants');close()
  type('下一条任务');assert(!round().writable&&round().allowed.length<=1&&!round().shareRound&&$('#access').textContent==='只读'&&$('#collaborate').textContent==='不转派','next actual draft defaults to read-only, no dynamic scope')
  type('');assert(!runs.size&&!active.size&&!quotaJob&&!quotaQueue.length&&!db.chats.some(x=>x.rows.length),'no model or quota execution requested')
  log('PASS FINISH REAL NATIVE POLICY UI',true)
 }catch(e){log('FAIL '+String(e),true)}
})()
