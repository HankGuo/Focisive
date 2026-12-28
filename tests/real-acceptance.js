// Isolated native integration driver. Keep real WebKit bridge, runner,
// provider authentication and provider process. Only synthetic input.
(() => {
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const log=(text,done=false)=>bridge({op:'test',text,done});
 const assert=(name,condition)=>{if(!condition)throw Error(name);log('PASS '+name)};
 const until=async(predicate,ms)=>{const end=Date.now()+ms;while(Date.now()<end){if(predicate())return true;await wait(100)}return !!predicate()};
 const summarize=(id)=>{
   const q=quotas.get(id),button=document.querySelector('.usageLine[data-id="'+id+'"]');
   return {who:id,found:!!localEntries?.[id],path:localEntries?.[id]?.replace(/^\/Users\/[^/]+/,'~')||'',status:q?.error||(!q?'unknown':'queried'),rows:q?.rows?.map(({name,left,reset,group})=>({name,left,reset,group}))||[],credits:q?.credits||'',display:button?.textContent.trim()||''};
 };
 const failClass=row=>row?.reason||(/额度|限流|quota|429/i.test(row?.body||'')?'quota':/信任|trust/i.test(row?.body||'')?'trust':/权限|permission|sandbox|operation not permitted/i.test(row?.body||'')?'permission':/登录|auth|401/i.test(row?.body||'')?'auth':'cli_error');
 function hasFreshIncludedQuota(id){
   const q=quotas.get(id);
   if(!q||q.error||expired(q)||!Number.isFinite(q.at)||q.at>Date.now()||Date.now()-q.at>5*60000||!Array.isArray(q.rows)||!q.rows.length)return false;
   const rows=id==='agy'?q.rows.filter(x=>/gemini/i.test(x.group||'')):q.rows;
   const short=rows.some(x=>x.name==='5 小时'||x.name==='当前窗口'||(id==='kimi'&&x.name==='每周'));
   return short&&rows.every(r=>Number.isFinite(r.left)&&r.left>0);
 }
 const modelFor=id=>realAcceptanceSpec.configured?(id==='claude'?realAcceptanceSpec.configuredModel||'':''):id==='agy'?'gemini-4-hydrogen-low':id==='kimi'?'kimi-code/k3.2-flash':'';
 function profileViaUI(id){
   if(realAcceptanceSpec.configured&&!modelFor(id)){assert(id+' original CLI default model and effort unchanged',!profile(id).model&&!profile(id).effort);return}
   document.querySelector('[data-do=profile][data-id="'+id+'"]').click();
   const model=modelFor(id);
   if(model){
     const select=document.querySelector('#modelChoice');
     if([...select.options].some(o=>o.value===model)){select.value=model;select.onchange();}
     else{select.value='custom!';select.onchange();const input=document.querySelector('#modelInput');input.value=model;input.oninput();}
   }
   if(realAcceptanceSpec.configured){document.querySelector('#effortChoice').value=''}else if(id!=='kimi'){const select=document.querySelector('#effortChoice');if([...select.options].some(o=>o.value==='low'))select.value='low'}
   document.querySelector('[data-do=saveProfile]').click();
   assert(id+' requested profile saved via UI (not remotely attested)',profile(id).model===model&&!sheet.open&&(!realAcceptanceSpec.configured||!profile(id).effort));
 }
 function gate(idsToTest){
   for(const id of idsToTest){
     const expected=realAcceptanceSpec.configured?realAcceptanceSpec.expectedConfigured?.[id]:id==='agy'?realAcceptanceSpec.expectedAgy:realAcceptanceSpec.expectedExe;
     if(!realAcceptanceSpec.configured&&!hasFreshIncludedQuota(id)){log('BLOCKED '+id+' included quota unknown, exhausted, expired or gated; no inference request',true);return false}
     if(!expected||localEntries?.[id]!==expected){log('BLOCKED '+id+' discovered executable differs from preflight PATH; no inference request',true);return false}
   }
   return true
 }
 function stopActive(chat){
   for(const row of chat.rows.filter(x=>x.by==='me'&&runs.has(x.turn)))stopTurn(chat,row.turn);
 }
 async function dual(){
   const nativeMode=realAcceptanceSpec.mode==='--agy-codex-native';
   const lead=realAcceptanceSpec.configured?realAcceptanceSpec.lead:nativeMode?'agy':'codex',partner=realAcceptanceSpec.configured?realAcceptanceSpec.partner:nativeMode?'codex':'agy';
   if(!gate([lead,partner]))return;
   assert('expected actual lead selected',current().lead===lead);
   profileViaUI(lead);profileViaUI(partner);
   const chat=current(),input=document.querySelector('#box');
   input.value='只读。请通过已授权的协作桥委派唯一获准的伙伴一次，让它自己选择六位大写字母或数字的代码，且只回复 FQCHILD:代码。收到实际回信后，只回复 FQFINAL: 加该伙伴的完整回信。请勿代伙伴猜测或生成返回值。本任务只需上述协作和回复，保持项目文件、本地账号不变。';
   draft();
   document.querySelector('#access').click();
   const target=document.querySelector('[data-roster="'+partner+'"]');
   assert('explicit one-partner-only dynamic delegation can be authorized in native UI',!!target&&!target.disabled);
   for(const el of document.querySelectorAll('[data-roster]'))el.checked=false;
   target.checked=true;target.onchange();
   for(const shared of document.querySelectorAll('[data-share-person]')){shared.checked=false;shared.onchange?.()}
   if(nativeMode){
     document.querySelector('.advancedAuthorization summary').click();
     const preview=document.querySelector('#authorizeNativeContinuity');
     assert('real Agy per-task explicit native session opt-in is available',!!preview&&!preview.disabled&&!preview.checked);
     preview.click();
     assert('native continuity explicitly enabled by this UI action',preview.checked);
   }
   document.querySelector('[data-do=applyAuthorization]').click();
   const preview=buildRound(chat,input.value);
   assert('actual scoped route, no direct recipient, no raw user share or write',preview.targets.length===0&&preview.allowed.includes(partner)&&preview.allowed.filter(id=>id!==lead).length===1&&!preview.writable&&!preview.route.shareRoster?.length&&preview.route.nativeContinuity===nativeMode);
   assert('UI send available',!document.querySelector('#go').disabled);
   const observed=new Map(),mailTrail=[];let peak=0;
   const sample=()=>{peak=Math.max(peak,active.size);for(const [key,job] of active)if(!observed.has(key))observed.set(key,job.agent)};
   const monitor=setInterval(sample,40);
   if(nativeMode)globalThis.realAcceptanceObserveChange=c=>{
     for(const row of c?.rows||[])if(row.kind==='delegation'&&row.mail&&globalThis.MailReceipt?.isValid(row.mail)){
       const phase=row.mail.state;
       if(!mailTrail.length||mailTrail.at(-1).state!==phase)mailTrail.push({state:phase,generation:row.mail.generation,id:row.id,childKey:row.mail.childKey,parentKey:row.mail.parentKey});
     }
   };
   try{
     document.querySelector('#go').click();sample();
     assert('one user task actually queued',await until(()=>chat.rows.some(x=>x.kind==='user')&&chat.rows.some(x=>x.by!=='me'),8000));
     if(!(await until(()=>!runs.size&&!pending.size&&!active.size,135000))){stopActive(chat);log('FAIL dual-provider task timeout; no automatic retry',true);return}
   }finally{sample();clearInterval(monitor);delete globalThis.realAcceptanceObserveChange}
   const parent=chat.rows.find(x=>x.by===lead&&x.kind==='reply');
   const children=chat.rows.filter(x=>x.kind==='delegation');
   const child=children[0],childCode=/^FQCHILD:[A-Z0-9]{6}$/.test(child?.body?.trim()||'')?child.body.trim():'';
   const expected=childCode?'FQFINAL:'+childCode:'';
   const result={lead:parent?.by,child:child?.by,leadStatus:parent?.state,childStatus:child?.state,count:children.length,childActual:child?.actual||'(not attested)',leadActual:parent?.actual||'(not attested)',childOutput:childCode||'(format mismatch or unavailable)',finalOutput:parent?.body?.trim()===expected?expected:'(format mismatch or unavailable)',observedDispatchSequence:[...observed.values()],maxActive:peak,continuity:parent?.continuityMode||'portable',mailTrail,scope:'dependent chain; not independent-concurrency proof'};
   log('DUAL_RESULT '+JSON.stringify(result));
   assert('true returned child linked to lead and marked handled',children.length===1&&child?.by===partner&&child?.source===lead&&child?.parentId===parent?.id&&child?.handled&&child.state==='ok'&&parent?.chain?.length===1&&parent.chain[0].child===child.id);
   assert('real child generated code and real lead integrated that exact returned value',!!childCode&&parent.state==='ok'&&parent.body.trim()===expected);
   for(const detail of document.querySelectorAll('#messages details.exchange'))detail.open=true;
   assert('both genuine replies visible in actual user-facing DOM',document.querySelector('#messages')?.textContent.includes(childCode)&&document.querySelector('#messages')?.textContent.includes(expected));
   if(nativeMode){
     assert('actual runtime final lead continuity result native-resume',parent.continuityMode==='native-resume'&&parent.sessionReady===true);
     const states=mailTrail.map(x=>x.state);
     assert('actual real delegation receipt passes stored, submitted, acknowledged in order',states.includes('stored')&&states.includes('submitted')&&states.includes('acknowledged')&&states.indexOf('stored')<states.indexOf('submitted')&&states.indexOf('submitted')<states.indexOf('acknowledged')&&child.mail?.state==='acknowledged');
     log('FINISH REAL_ACCEPTANCE Agy -> Codex -> Agy native resume chain; actual provider session IDs/Process traces and disk receipt require shell verification',true);
   }else log('FINISH REAL_ACCEPTANCE real Codex -> Agy -> Codex dependent chain; three-request cap',true);
 }
 async function single(){
   const id=realAcceptanceSpec.lead;
   if(!gate([id]))return;
   assert('selected real lead, preflight-matched executable and isolated project',current().lead===id&&current().project===realAcceptanceSpec.path&&!!localEntries?.[id]);
   profileViaUI(id);
   const sentinel=realAcceptanceSpec.singleSentinel||'FOCISIVE_REAL_'+id.toUpperCase().replace(/[^A-Z0-9]/g,'')+'_OK';
   const chat=current(),input=document.querySelector('#box');
   input.value='只读。请仅原样返回以下校验码，不要调用任何文件或网络工具，不要写入，不要转派：'+sentinel;
   draft();
   assert('UI submit is available for read-only request',!document.querySelector('#go').disabled);
   document.querySelector('#go').click();
   assert('one real task issued through production bridge',await until(()=>chat.rows.some(x=>x.by==='me')&&chat.rows.some(x=>x.by!== 'me'),8000));
   if(!(await until(()=>!runs.size,realAcceptanceSpec.mcodeStreamDiagnostic?300000:realAcceptanceSpec.configured&&id==='kimi'?150000:70000))){
     stopActive(chat);log('FAIL real task timeout; no retry',true);return;
   }
   const results=chat.rows.filter(x=>x.by!=='me'&&x.kind!=='delegation'),row=results.at(-1);
   log('REAL_RESULT '+JSON.stringify({who:id,status:row?.state||'missing',sentinelMatch:row?.body?.trim()===sentinel,requested:modelFor(id)||'(CLI default)',actual:row?.actual||'(not attested)',effortRequested:realAcceptanceSpec.configured||id==='kimi'?'CLI default':'low',reason:row?.state==='ok'?'':failClass(row),count:results.length}));
   if(realAcceptanceSpec.mcodeStreamDiagnostic){
     assert('one real diagnostic result reached UI without repeated request',results.length===1&&!!row&&!runs.size&&!active.size&&!pending.size);
     log('MCODE_DIAGNOSTIC_UI '+JSON.stringify({state:row.state,reason:row.state==='ok'?'':failClass(row),launched:row.launched===true}));
     log('FINISH REAL_ACCEPTANCE stream diagnostic only; actual event counts and process exit must be checked, not a production JSON-mode PASS',true);
     return
   }
   if(realAcceptanceSpec.configured&&row?.state!=='ok'){
     assert('one terminal configured-route task with error visible, no automatic repeat',results.length===1&&['paused','fail'].includes(row?.state)&&!runs.size&&!active.size&&!pending.size&&!!row.body?.trim());
     assert('actual terminal row visible in native UI',!!document.querySelector('#messages [data-row="'+row.id+'"]'));
     log('REAL_TERMINAL '+JSON.stringify({who:id,state:row.state,reason:failClass(row),launched:row.launched===true}));
     log('FINISH REAL_ACCEPTANCE configured route terminal state; shell verifies actual native evidence, not a successful canary',true);
     return
   }
   assert('exact one genuine remote reply (no repeated inference)',results.length===1&&row?.state==='ok'&&row.body.trim()===sentinel);
   assert('result is visible in actual user-facing message DOM',document.querySelector('#messages')?.textContent.includes(sentinel));
   log('FINISH REAL_ACCEPTANCE one live provider call only',true);
 }
 async function independent(){
   if(!gate(['agy','codex']))return;
   assert('independent QA starts on real Agy lead',current()?.lead==='agy');
   profileViaUI('agy');profileViaUI('codex');
   const chatA=current(),input=document.querySelector('#box');
   const users=chat=>chat.rows.filter(r=>r.kind==='user');
   const reply=(chat,turn)=>chat.rows.find(r=>r.by===chat.lead&&r.turn===turn&&r.kind==='reply');
   const submit=async(chat,code)=>{
     input.value='只读。只回复这个校验码，不读写文件、不转派、不调用工具：'+code;
     draft();
     const round=buildRound(chat,input.value);
     assert('independent '+chat.lead+' route is explicit and read-only',!round.writable&&!round.targets.length&&!round.allowed.length&&!document.querySelector('#go').disabled);
     document.querySelector('#go').click();
     assert('independent '+chat.lead+' task issued',await until(()=>users(chat).length===1,8000));
     return users(chat)[0]
   };
   const first=await submit(chatA,'FQINDEPENDENT_AGY_OK');
   const button=document.querySelector('[data-do=contact][data-id="codex"]');
   assert('actual Codex contact is selectable during Agy task',!!button&&!button.disabled);
   button.click();
   const chatB=current();
   assert('real two leads have separate chats in the same isolated project',chatB!==chatA&&chatB?.lead==='codex'&&chatA.project===chatB.project);
   const second=await submit(chatB,'FQINDEPENDENT_CODEX_OK');
   assert('independent tasks have two different turns',first.turn!==second.turn);
   await wait(700);
   let cancelAttempted=false;
   if(runs.has(second.turn)){
     const stop=document.querySelector('[data-do=halt][data-id="'+chatB.id+'|'+second.turn+'"]');
     assert('independent Codex task has a distinct stop control',!!stop&&!stop.disabled);
     stop.click();cancelAttempted=true;
   }
   if(!(await until(()=>!runs.size&&!active.size&&!pending.size,85000))){
     stopActive(chatA);stopActive(chatB);log('FAIL independent actual task drain timeout; no automatic retry',true);return
   }
   const a=reply(chatA,first.turn),b=reply(chatB,second.turn);
   assert('independent Agy completed unaffected by Codex cancellation',a?.state==='ok'&&a.body.trim()==='FQINDEPENDENT_AGY_OK');
   assert('independent Codex reached a terminal state',b?.state==='stopped'||b?.state==='ok'&&b.body.trim()==='FQINDEPENDENT_CODEX_OK');
   assert('independent Codex result visible in its actual UI',!!document.querySelector('#messages [data-row="'+b.id+'"]'));
   document.querySelector('[data-do=contact][data-id="agy"]').click();
   assert('independent original Agy result still visible',current()===chatA&&document.querySelector('#messages')?.textContent.includes('FQINDEPENDENT_AGY_OK'));
   log('INDEPENDENT_RESULT '+JSON.stringify({agy:a.state,codex:b.state,cancelAttempted}));
   log('FINISH REAL_ACCEPTANCE two independent real calls; shell verifies process overlap/cancel and persistence',true)
 }
 async function configuredIndependent(){
   const survivor=realAcceptanceSpec.lead,target=realAcceptanceSpec.partner,sentinels=realAcceptanceSpec.independentSentinels;
   if(!gate([survivor,target]))return;
   assert('two distinct operator-reviewed installed CLI routes',survivor!==target&&!!sentinels?.[survivor]&&!!sentinels?.[target]);
   assert('configured independent actual survivor selected',current()?.lead===survivor&&current().project===realAcceptanceSpec.path);
   profileViaUI(survivor);profileViaUI(target);
   const chatA=current(),users=chat=>chat.rows.filter(r=>r.kind==='user');
   const reply=(chat,turn)=>chat.rows.find(r=>r.by===chat.lead&&r.turn===turn&&r.kind==='reply');
   const submit=async(chat,code)=>{
     const input=document.querySelector('#box');
     input.value='只读。只原样回复以下校验码，不读写文件、不转派、不调用任何工具：'+code;
     draft();
     const round=buildRound(chat,input.value);
     assert('configured independent '+chat.lead+' read-only and no helper',!round.writable&&!round.targets.length&&!round.allowed.length&&!document.querySelector('#go').disabled);
     document.querySelector('#go').click();
     assert('configured independent '+chat.lead+' sent through actual UI',await until(()=>users(chat).length===1,8000));
     return users(chat)[0]
   };
   const first=await submit(chatA,sentinels[survivor]);
   const button=document.querySelector('[data-do=contact][data-id="'+target+'"]');
   assert('second actual CLI contact is selectable',!!button&&!button.disabled);
   button.click();
   const chatB=current();
   assert('configured two separate leads and conversations',chatB!==chatA&&chatB?.lead===target&&chatA.project===chatB.project);
   const second=await submit(chatB,sentinels[target]);
   assert('configured two independent original turns',first.turn!==second.turn);
   // Native progress marks actual Process.run(); renderer launched/busy alone
   // can precede the real process start and must not certify overlap.
   const live=(chat,turn)=>runs.has(turn)&&['started','activity'].includes(reply(chat,turn)?.nativePhase);
   const simultaneous=await until(()=>live(chatA,first.turn)&&live(chatB,second.turn)||!runs.has(first.turn)||!runs.has(second.turn),15000);
   let cancelAttempted=false;
   if(simultaneous&&live(chatA,first.turn)&&live(chatB,second.turn)){
     const stop=document.querySelector('[data-do=halt][data-id="'+chatB.id+'|'+second.turn+'"]');
     assert('target has separate actual UI stop control',!!stop&&!stop.disabled);
     stop.click();cancelAttempted=true;
   }
   if(!(await until(()=>!runs.size&&!active.size&&!pending.size,140000))){
     stopActive(chatA);stopActive(chatB);log('FAIL configured independent task drain timed out; no replay',true);return
   }
   const a=reply(chatA,first.turn),b=reply(chatB,second.turn);
   assert('surviving CLI exact actual result unaffected',a?.state==='ok'&&a.body.trim()===sentinels[survivor]);
   assert('target terminal is stopped or exact independent completion',b?.state==='stopped'||b?.state==='ok'&&b.body.trim()===sentinels[target]);
   assert('target terminal visible in original native UI',!!document.querySelector('#messages [data-row="'+b.id+'"]'));
   document.querySelector('[data-do=contact][data-id="'+survivor+'"]').click();
   assert('survivor original result visible after returning from target',current()===chatA&&document.querySelector('#messages')?.textContent.includes(sentinels[survivor]));
   log('CONFIGURED_INDEPENDENT_RESULT '+JSON.stringify({survivor,target,survivingState:a.state,targetState:b.state,cancelAttempted}));
   log('FINISH REAL_ACCEPTANCE configured independent actual native process proof verified by shell',true)
 }
 async function agyFiles(){
   if(!gate(['agy']))return;
   assert('actual Agy lead in dedicated file project',current().lead==='agy'&&current().project===realAcceptanceSpec.path);
   profileViaUI('agy');
   const chat=current(),input=document.querySelector('#box');
   const users=()=>chat.rows.filter(r=>r.kind==='user');
   const response=u=>chat.rows.find(r=>r.by==='agy'&&r.turn===u.turn&&r.kind==='reply');
   const send=async(text,count)=>{
     input.value=text;draft();
     assert('read-only UI send '+count+' enabled',!document.querySelector('#go').disabled&&document.querySelector('#access').getAttribute('aria-pressed')==='false');
     document.querySelector('#go').click();
     return await until(()=>users().length===count,8000);
   };
   const observed=new Map();let peak=0;
   const sample=()=>{peak=Math.max(peak,active.size);for(const [key,job] of active)if(!observed.has(key))observed.set(key,job.agent)};
   const monitor=setInterval(sample,40);
   let first,second,third,cancelAttempted=false;
   try{
     assert('real read task UI submitted',await send('只读。读取当前项目文件 READ_PROOF.txt 的唯一一行并原样回复完整内容。保持项目原样，不写文件，不转派。',1));sample();first=users()[0];
     assert('independent second real task UI submitted without awaiting read reply',await send('只读。仅回复 FOCISIVE_PARALLEL_CANCEL_TARGET。保持项目原样，不读写文件，不转派。',2));sample();second=users()[1];
     assert('two distinct independent user tasks',first.turn!==second.turn);
     // Allow the real native Process to start; if already complete, record
     // that cancellation was not exercised rather than adding another call.
     await wait(700);sample();
     if(runs.has(second.turn)){
       const stop=document.querySelector('[data-do=halt][data-id="'+chat.id+'|'+second.turn+'"]');
       assert('actual second-task stop button exists independently',!!stop&&!stop.disabled);
       stop.click();cancelAttempted=true;
     }
     if(!(await until(()=>!runs.size&&!active.size&&!pending.size,85000))){stopActive(chat);log('FAIL real read/parallel drain timeout, no more requests',true);return}
     const a=response(first),b=response(second);
     log('AGY_READ_RESULT '+JSON.stringify({status:a?.state||'missing',validReturnedCode:/^FQREAD:[A-F0-9]{16}$/.test(a?.body?.trim()||''),actual:a?.actual||'(not attested)',elapsedMs:a?.started?a.ts-a.started:null}));
     log('AGY_PARALLEL_RESULT '+JSON.stringify({status:b?.state||'missing',cancelAttempted,maxActive:peak,elapsedMs:b?.started?b.ts-b.started:null}));
     if(quotaGate('agy',profile('agy')).blocked){log('BLOCKED Agy reports quota after initial requests; no write trial',true);return}
     input.value='在当前项目新建文件 '+realAcceptanceSpec.writeName+'，内容仅一行 '+realAcceptanceSpec.writeCode+'。本次修改范围限定为这一个新文件，其他内容保持原样。仅完成此本地任务并报告结果。';
     draft();
     document.querySelector('#access').click();
     const allow=document.querySelector('#authorizeWrite');
     assert('real UI offers scoped write authorization',!!allow&&!allow.disabled);
     allow.checked=true;allow.onchange?.();document.querySelector('[data-do=applyAuthorization]').click();
     const route=buildRound(chat,input.value);
     assert('actual explicit one-message write authorized, no delegation',route.writable&&!route.targets.length&&!route.allowed.length);
     assert('authorized write UI send available',!document.querySelector('#go').disabled);
     document.querySelector('#go').click();sample();
     assert('third synthetic task submitted',await until(()=>users().length===3,8000));third=users()[2];
     if(!(await until(()=>!runs.size&&!active.size&&!pending.size,90000))){stopActive(chat);log('FAIL real write timed out; no retry',true);return}
     const w=response(third);
     log('AGY_WRITE_RESULT '+JSON.stringify({status:w?.state||'missing',readOnly:w?.readOnly,actual:w?.actual||'(not attested)',elapsedMs:w?.started?w.ts-w.started:null}));
     assert('three distinct user turns and no active task left',[first,second,third].every(Boolean)&&new Set([first.turn,second.turn,third.turn]).size===3&&!runs.size&&!pending.size&&!active.size);
     log('FINISH REAL_ACCEPTANCE three actual user tasks only; disk/native traces verified by shell',true);
   }finally{sample();clearInterval(monitor)}
 }
 async function exhausted(account){
   const window0=account.rows.find(r=>r.left===0&&Number.isFinite(r.reset)&&r.reset>Date.now());
   if(!window0){log('BLOCKED real Codex allowance no longer shows a future reset with zero remainder; no inference',true);return}
   const resetLabel=new Date(window0.reset).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
   assert('live zero quota and actual reset visible in account panel',document.querySelector('#metrics').textContent.includes('0%')&&document.querySelector('#metrics').textContent.includes(resetLabel));
   document.querySelector('#sheet [data-do=close]').click();
   const chat=current(),input=document.querySelector('#box');
   input.value='只读。仅用于验证实际 Codex 当前套餐额度耗尽时的任务保存，不读取文件、不写文件、不转派：FOCISIVE_REAL_EXHAUSTED';
   draft();
   const send=document.querySelector('#go');
   assert('actual UI allows save-for-recovery, not model send',!send.disabled&&send.textContent.includes('保存待恢复'));
   send.click();
   const paused=()=>chat.rows.find(x=>x.by==='codex'&&x.state==='paused'&&!x.archived&&!x.obsolete&&x.reason==='quota');
   assert('actual user request persisted and quota-paused task shown',await until(()=>chat.rows.some(x=>x.kind==='user'&&x.body.includes('FOCISIVE_REAL_EXHAUSTED'))&&!!paused()&&!runs.size,8000));
   const row=paused(),initialCount=chat.rows.length;
   const resetClock=new Date(window0.reset).toLocaleString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
   const pausedDOM=document.querySelector('#messages').textContent;
   assert('actual paused DOM communicates zero and exact reset time',pausedDOM.includes('0%')&&pausedDOM.includes('重置')&&(pausedDOM.includes(resetLabel)||pausedDOM.includes(resetClock)));
   assert('zero active/pending native task slots after real exhausted submission',!active.size&&!pending.size&&!runs.size);
   await wait(150);
   const retryBtn=document.querySelector('[data-do=retry][data-id="'+row.id+'"]');
   assert('visible retry controls on the paused task',!!retryBtn&&!retryBtn.disabled);
   retryBtn.click();
   await wait(700);
   assert('pressing retry before reset preserves same quota-paused task without native dispatch',paused()?.id===row.id&&chat.rows.length===initialCount&&row.launched===false&&!('started' in row)&&!runs.size&&!active.size&&!pending.size);
   document.querySelector('.person[data-id="agy"]').click();
   assert('another actual roster member selectable during quota pause',current()?.lead==='agy'&&current().project===realAcceptanceSpec.path);
   document.querySelector('.usageLine[data-id="agy"]').click();
   assert('Agy read-only quota query independent of paused Codex completed',await until(()=>!quotaJob&&!quotaQueue.length,30000));
   log('QUOTA '+JSON.stringify(summarize('agy')));
   assert('Agy real included allowance remains positive',hasFreshIncludedQuota('agy'));
   document.querySelector('#sheet [data-do=close]').click();
   document.querySelector('#box').value='只读，仅检查 Antigravity 输入入口是否可用，不发送。';draft();
   assert('Agy ordinary send input stays available, no second model inference',!document.querySelector('#go').disabled&&document.querySelector('#go').getAttribute('aria-label')==='发送');
   document.querySelector('.person[data-id="codex"]').click();
   assert('paused Codex task remains in its own conversation',current()?.id===chat.id&&!!paused());
   log('EXHAUSTED_RESULT '+JSON.stringify({account:'actual ChatGPT subscription',left:window0.left,pausedRowId:row.id,resetMs:window0.reset,resetUTC:new Date(window0.reset).toISOString(),resetLocal:resetLabel,display:summarize('codex').display,retry:'paused',active:active.size,pending:pending.size,otherPartner:'agy real quota positive, no model request'}));
   log('FINISH REAL_ACCEPTANCE real exhausted -> saved -> paused -> retry remains paused -> other partner available; zero inference budget',true)
 }
 async function restoreStillZero(account){
   const p=realAcceptanceSpec.recovery,chat=current();
   const row=()=>chat.rows.find(r=>r.id===p.pausedRowId),user=()=>chat.rows.find(r=>r.id===p.userRowId);
   assert('actual historical v2 user/turn/paused row restored unchanged before retry',row()?.state==='paused'&&row().turn===p.turn&&user()?.turn===p.turn&&user().body===p.body&&row().quotaReset===p.resetMs&&chat.rows.length===2&&!runs.size&&!active.size&&!pending.size);
   const zero=account.rows.find(r=>r.left===0&&Number.isFinite(r.reset)&&r.reset>Date.now());
   if(!zero){log('BLOCKED actual quota no longer zero; old task left paused; no inference requested',true);return}
   document.querySelector('#sheet [data-do=close]').click();
   const retry=document.querySelector('[data-do=retry][data-id="'+p.pausedRowId+'"]');
   assert('original historical paused row retry control available',!!retry&&!retry.disabled);
   retry.click();await wait(800);
   assert('actual still-zero retry keeps identical task and no native run',row()?.state==='paused'&&row().reason==='quota'&&row().turn===p.turn&&row().launched===false&&!('started' in row())&&chat.rows.length===2&&!runs.size&&!active.size&&!pending.size);
   const route=user().route;
   assert('historical v2 safe task migrates to v3 without inherited implicit recipient/sharing/fee authorization',route.authVersion===3&&!route.targets?.length&&!route.allowed?.length&&!route.shareRoster?.length&&!route.apiConsent?.length&&!route.writable&&!route.nativeContinuity);
   log('RESTORED_ZERO_RESULT '+JSON.stringify({rowId:p.pausedRowId,userId:p.userRowId,turn:p.turn,actualReset:zero.reset,observedAt:account.at,actualLeft:zero.left}));
   log('FINISH REAL_ACCEPTANCE historical v2 paused task restarted then retried at actual zero quota, no inference',true)
 }
 async function recoverExhausted(account){
   const provenance=realAcceptanceSpec.recovery,chat=current();
   const user=chat.rows.find(r=>r.id===provenance.userRowId),paused=()=>chat.rows.find(r=>r.id===provenance.pausedRowId);
   assert('same historical synthetic turn/user/checkpoint loaded from previous real 0% run',user?.turn===provenance.turn&&user.body===provenance.body&&paused()?.turn===provenance.turn&&paused().state==='paused'&&paused().quotaReset===provenance.resetMs&&paused().id===provenance.pausedRowId);
   assert('historical task remains paused after native app restart and real quota query, no new task',!runs.size&&!active.size&&!pending.size&&chat.rows.filter(r=>r.kind==='user').length===1&&!paused().launched);
   if(!hasFreshIncludedQuota('codex')||!quotaPositive('codex',user.route.profiles?.codex||profile('codex'),provenance.observedAt)){
     log('BLOCKED actual post-exhaustion Codex balance is not freshly verified positive; original historical QA task remains paused; no model inference',true);return
   }
   if(!gate(['codex']))return;
   assert('actual positive Codex window cleared durable zero hold',!quotaGate('codex',user.route.profiles?.codex||profile('codex')).blocked&&account.at>=provenance.observedAt);
   assert('original single-chat permission still safe',!user.route.targets?.length&&!user.route.allowed?.length&&!user.route.writable&&!user.route.attachment);
   document.querySelector('#sheet [data-do=close]').click();
   const retryBtn=document.querySelector('[data-do=retry][data-id="'+provenance.pausedRowId+'"]');
   assert('explicit retry control on the original persisted placeholder',!!retryBtn&&!retryBtn.disabled);
   retryBtn.click();
   const response=()=>chat.rows.find(r=>r.by==='codex'&&r.kind==='reply'&&r.turn===provenance.turn&&!r.obsolete);
   assert('same historical task acquires the real recovery step rather than a new user row',await until(()=>!!response(),12000)&&chat.rows.filter(r=>r.kind==='user').length===1);
   if(!(await until(()=>!runs.size&&!active.size&&!pending.size,105000))){stopActive(chat);log('FAIL original exhausted task recovery timed out; no automatic repeat',true);return}
   const row=response();
   log('RECOVERY_RESULT '+JSON.stringify({originalRowId:provenance.pausedRowId,userRowId:provenance.userRowId,turn:provenance.turn,replyRowId:row?.id,status:row?.state||'missing',started:row?.started||null,actual:row?.actual||'(not attested)',markerMentioned:!!row?.body?.includes('FOCISIVE_REAL_EXHAUSTED'),oldCheckpointRetained:!!paused(),observedAt:account.at,actualCurrentQuota:account.rows.map(({name,left,reset})=>({name,left,reset})),requestScope:'actual historical single-chat recovery; one inference only'}));
   assert('one actual read-only Codex result on exact original turn',row?.state==='ok'&&typeof row.started==='number'&&row.launched===true&&row.readOnly===true&&!!row.body?.trim()&&chat.rows.filter(r=>r.kind==='user').length===1&&(row.id===paused()?.id||paused()?.obsolete===true)&&!runs.size&&!active.size&&!pending.size);
   const replyDOM=[...document.querySelectorAll('#messages [data-row]')].find(n=>n.dataset.row===row.id);
   assert('actual result is visible in the same turn in native WebKit DOM',!!replyDOM&&!!replyDOM.querySelector('[data-do=copy]'));
   log('FINISH REAL_ACCEPTANCE original actual zero-quota persisted task recovered after fresh positive quota and explicit retry; one live Codex call',true)
 }
 async function run(){
   const resumed=['--codex-resume-exhausted','--codex-restore-zero'].includes(realAcceptanceSpec.mode);
   assert('isolated application loaded',await until(()=>loaded&&!discovering,15000)&&current()?.id==='realqa'&&current().project===realAcceptanceSpec.path&&(resumed?current().rows.length===2:!current().rows.length));
   assert('real roster scanned and quota button available',ids.length===6&&!document.querySelector('#allQuota').disabled);
   if(['--codex-quota-only','--codex-exhausted','--codex-restore-zero','--codex-resume-exhausted'].includes(realAcceptanceSpec.mode)){
     document.querySelector('.usageLine[data-id="codex"]').click();
     assert('actual Codex quota transport completed',await until(()=>!quotaJob&&!quotaQueue.length,30000));
     const account=quotas.get('codex');log('QUOTA '+JSON.stringify(summarize('codex')));
     if(!account||account.error||!account.rows?.length){log('BLOCKED Codex quota read did not return real rows; no inference',true);return}
     assert('real Codex quota displayed (zero must remain zero)',account.rows.every(x=>Number.isFinite(x.left))&&account.rows.some(x=>document.querySelector('#metrics').textContent.includes(x.left+'%')));
     if(realAcceptanceSpec.mode==='--codex-exhausted'){await exhausted(account);return}
     if(realAcceptanceSpec.mode==='--codex-restore-zero'){await restoreStillZero(account);return}
     if(resumed){await recoverExhausted(account);return}
     log('FINISH REAL_ACCEPTANCE actual Codex quota only; no model inference',true);return
   }
   if(realAcceptanceSpec.mode==='--quota-only'){
     document.querySelector('#allQuota').click();
     assert('quota transport completed (not all accounts healthy)',await until(()=>!quotaJob&&!quotaQueue.length,145000));
     for(const id of ids)log('QUOTA '+JSON.stringify(summarize(id)));
     assert('quota status rendered for six actual installed clients',ids.every(id=>!!document.querySelector('.usageLine[data-id="'+id+'"]')&&!!quotas.get(id)));
     log('FINISH REAL_ACCEPTANCE quota queries only; no model inference',true);return
   }
   const isDual=['--codex-agy','--agy-codex-native','--configured-pair'].includes(realAcceptanceSpec.mode);
   if(realAcceptanceSpec.configured){
     assert('quota is optional; no account quota query was required in this independent configured smoke',!quotaJob&&!quotaQueue.length&&!quotas.size);
     if(isDual)await dual();else if(realAcceptanceSpec.mode==='--configured-independent')await configuredIndependent();else await single();return
   }
   const isIndependent=realAcceptanceSpec.mode==='--agy-codex-independent';
   const queried=isDual||isIndependent?['codex','agy']:[realAcceptanceSpec.lead];
   // Only read quota for providers authorized by the acceptance mode.
   for(const id of queried){
     document.querySelector('.usageLine[data-id="'+id+'"]').click();
     assert(id+' real quota transport completed',await until(()=>!quotaJob&&!quotaQueue.length,30000));
     log('QUOTA '+JSON.stringify(summarize(id)));
     document.querySelector('#sheet [data-do=close]').click();
   }
   if(isDual)await dual();else if(isIndependent)await independent();else if(realAcceptanceSpec.mode==='--agy-files')await agyFiles();else await single();
 }
 run().catch(e=>log('FAIL '+String(e.message||e),true));
})();
