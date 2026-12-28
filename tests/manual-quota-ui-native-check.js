// Real UI clicks and actual local CodeBuddy unsupported quota branch only.
// The CodeBuddy paused history is synthetic, while Codex zero is prior genuine evidence.
;(async()=>{
 const pause=ms=>new Promise(r=>setTimeout(r,ms)),log=(text,done=false)=>bridge({op:'test',text,done})
 const assert=(check,label)=>{if(!check)throw Error(label);log('PASS '+label)}
 const until=async(fn,what)=>{for(let n=0;n<250;n++){if(fn())return;await pause(40)}throw Error('timeout '+what)}
 const click=sel=>{const el=$(sel);if(!el||el.disabled)throw Error('unavailable '+sel);el.click()}
 const close=()=>click('#sheet [data-do=close]')
 const manualButton=id=>`[data-do=manualQuota][data-id="${id}"]`
 const confirm=()=>$('#sheet [data-do=manualQuotaConfirm]')
 const shot=async(id)=>{if(sheet.open){for(const a of sheet.getAnimations())try{a.finish()}catch{};sheet.style.animation='none';void sheet.offsetWidth}await pause(300);bridge({op:'shot',id});await pause(300)}
 window.addEventListener('error',e=>log('BROWSER ERROR '+(e.error?.stack||e.message)))
 const actualReceive=window.receive;window.receive=m=>{try{return actualReceive(m)}catch(e){log('BROWSER RECEIVE ERROR '+m.op+' '+(e.stack||String(e)));throw e}}
 try{
   await until(()=>loaded&&!discovering,'actual app load')
   assert(current()?.id==='manualqa'&&!!localEntries.codebuddy&&!!localEntries.codex,'actual native UI with both real executable paths')
   assert($('#messages').textContent.includes('用户人工核对，非额度验真'),'synthetic historical manual-attempt badge explicitly not attested quota')
   click('[data-do=checkQuota][data-id=codebuddy]');assert(quotas.get('codebuddy')?.error==='unsupported'&&!quotaJob&&!quotaQueue.length,'real local unsupported CodeBuddy quota route; no provider request');close()
   const c=current(),paused=c.rows.find(r=>r.id==='manual-paused'),initial=JSON.stringify(paused),count=c.rows.length
   assert(manualQuotaEligibility(c,paused,false).allowed&&!!$(manualButton(paused.id)),'unsupported paused fixture has narrowly eligible manual recovery action')
   click(manualButton(paused.id));assert(sheet.open&&$('#sheetTitle').textContent==='人工核对后恢复'&&$('#sheetBody').textContent.includes('CodeBuddy')&&$('#sheetBody').textContent.includes('实际 CLI 可能消耗额度或计费'),'manual modal discloses provider and actual billing risk')
   assert(confirm().disabled&&!$('#manualQuotaBalance').checked&&!$('#manualQuotaBilling').checked,'manual confirmation disabled by default; both checkboxes unchecked')
   click('#manualQuotaBalance');assert(confirm().disabled,'official balance acknowledgement alone cannot continue')
   click('#manualQuotaBilling');assert(!confirm().disabled,'both independent user acknowledgements are required')
   await shot('manual_quota_two_acknowledgements')
   // Never click final approval: no permission from the actual user to consume model/fee here.
   close();assert(!sheet.open&&JSON.stringify(paused)===initial&&c.rows.length===count,'cancel preserves original paused task without a dispatch or manual-attempt flag')
   click(manualButton(paused.id));assert(confirm().disabled&&!$('#manualQuotaBalance').checked&&!$('#manualQuotaBilling').checked,'reopening is a new unconfirmed one-time decision');close()
   click('[data-do=contact][data-id=codex]');assert(current().id===manualQASpec.codexChat&&quotaGate('codex').blocked&&quotaGate('codex').reset===manualQASpec.zeroReset,'restore prior genuine observed Codex zero hold without rereading quota')
   const zero=current().rows.find(r=>r.id===manualQASpec.zeroId)
   assert(zero?.state==='paused'&&!manualQuotaEligibility(current(),zero,false).allowed&&!$(manualButton(zero.id)),'known real zero has no human override action')
   box.value='【合成UI夹具】测试已知零配额入口，不发送。';box.dispatchEvent(new Event('input',{bubbles:true}))
   assert(!go.disabled&&go.textContent.includes('保存待恢复')&&$('#routeWarning').textContent.includes('不发起模型调用'),'known zero remains save-only, no bypass')
   await shot('real_zero_no_manual_override')
   // Genuine prior zero hold + explicitly synthetic known API partner: queueing must not demand money or launch a model.
   click('#collaborate');click('[data-roster=kimi]');click('[data-do=applyCollaboration]');const zeroChat=current(),before=zeroChat.rows.length
   assert(apiBillingRequirements(zeroChat,buildRound(zeroChat,box.value)).some(x=>x.agent==='kimi'),'synthetic known API candidate is in scope while real lead remains exhausted')
   click('#go');await until(()=>zeroChat.rows.length===before+2&&!runs.size,'actual zero save with known API candidate')
   assert(!sheet.open&&zeroChat.rows.at(-1).state==='paused'&&zeroChat.rows.at(-1).reason==='quota'&&!zeroChat.rows.find(x=>x.turn===zeroChat.rows.at(-1).turn&&x.kind==='user').route.apiConsent.length,'known zero saves paused task without payment prompt or fee authorization')
   // The following API records are explicitly synthetic last-confirmed billing fixtures. No actual account billing is inferred.
   click('[data-do=contact][data-id=kimi]');assert($('#messages').textContent.includes('本轮 API 费用已授权 · 实际扣费未核实'),'synthetic attempted API fee badge does not claim actual charge')
   const apiChat=current(),apiCount=apiChat.rows.length
   const type=t=>{box.value=t;box.dispatchEvent(new Event('input',{bubbles:true}))}
   const fee=()=>$('#sheet [data-do=apiBillingConfirm]'),names=()=>[...document.querySelectorAll('.apiBillingList li b')].map(x=>x.textContent.trim())
   type('【合成计费UI夹具】仅查发送确认，不执行。');assert($('#policyNotice').textContent.includes('API 计费：Kimi'),'known API lead is visibly disclosed before submit')
   click('#go');assert(sheet.open&&$('#sheetTitle').textContent==='确认本轮 API 费用'&&names().join(',')==='Kimi'&&$('#sheetBody').textContent.includes('不是已验真套餐或免费额度'),'button requires explicit fee approval for known API lead only')
   assert(fee().disabled&&!$('#apiBillingAgree').checked,'fee confirmation unchecked and disabled by default');click('#apiBillingAgree');assert(!fee().disabled,'explicit fee acknowledgement enables only the confirmation button');await shot('known_api_fee_modal');close()
   assert(!apiChat.apiConsent&&apiChat.rows.length===apiCount,'cancel does not grant fees or send task')
   box.focus();box.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert(sheet.open&&!$('#apiBillingAgree').checked&&names().join(',')==='Kimi','Enter uses the same fee prompt and new unchecked approval');close()
   click('#collaborate');click('[data-roster=agy]');click('[data-do=applyCollaboration]');click('#go')
   assert(sheet.open&&names().sort().join(',')===[nameOf('agy'),nameOf('kimi')].sort().join(','),'known API dynamic roster fee prompt contains exactly selected known participants');close()
   type('');click('[data-do=retry][data-id=api-paused]');assert(sheet.open&&names().join(',')==='Kimi'&&fee().disabled,'billing-blocked task retry uses the same explicit provider fee prompt');close()
   assert(apiChat.rows.length===apiCount&&apiChat.rows.find(r=>r.id==='api-paused')?.reason==='billing','cancelled fee retry leaves original task checkpoint unchanged')
   click('[data-do=contact][data-id=mcode]');type('【合成计费UI夹具】未知账户，不发送。');assert(!knownApiBilling('mcode')&&!$('#policyNotice').textContent.includes('免费')&&!$('#go').disabled&&$('#go').getAttribute('aria-label')==='发送','unknown provider is not falsely marked as free and ordinary submit remains available without dispatch')
   type('@'+nameOf('agy')+' 合成计费UI夹具');click('#go');assert(sheet.open&&names().join(',')===nameOf('agy'),'direct known-API helper in an otherwise unknown lead requires only that helper fee approval');close()
   assert(!runs.size&&!active.size&&!pending.size&&!quotaJob&&!quotaQueue.length,'no native provider dispatch, no pending or actual quota process')
   log('FINISH MANUAL NATIVE UI',true)
 }catch(e){log('FAIL '+String(e),true)}
})()
