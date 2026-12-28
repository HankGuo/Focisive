const $=sel=>document.querySelector(sel);
const box=$('#box'),feed=$('#feed'),menu=$('#menu'),go=$('#go');
const safe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const paths={
 tune:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 check:'M5 12l4 4L19 6',plus:'M12 5v14M5 12h14',
 clip:'M21 10 10 21a6 6 0 1 1-8-9L12 2a4.3 4.3 0 0 1 6 6L8 18a2.2 2.2 0 0 1-3-3l9-9',
 write:'M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M17 3l4 4m-1-5a1.5 1.5 0 0 1 2 2L11 15l-5 2 2-5L18 2z',
 folder:'M3 7V5a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 2h18',
 at:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm0-4v6a2.5 2.5 0 0 0 5 0v-2a9 9 0 1 0-4 7.5',
 send:'M12 20V4m-7 7 7-7 7 7',
 people:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2m10-13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Zm4-3a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1',
 copy:'M8 10a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM4 16a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2',
 retry:'M3 6v6h6M3 12a9 9 0 1 1 2 6'
}
function icon(id,w=17){return `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`}

Object.assign(paths,{
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M13 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 book:'M5 19V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12M9 7h6',
 more:'M5 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0m7.7 0a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0m7.7 0a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0',
 search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 close:'M6 6l12 12m0-12L6 18',right:'M9 5l7 7-7 7',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2'
})
$('#inviting').insertAdjacentHTML('beforebegin','<div id="followPanel" hidden></div>')
document.querySelectorAll('[data-i]').forEach(x=>x.innerHTML=icon(x.dataset.i,18))
let toastId,saveTimer;
function toast(t,keep=false){
 const n=$('#toast');clearTimeout(toastId);n.textContent=t;n.hidden=false;if(!keep)toastId=setTimeout(()=>n.hidden=true,2600)
}
function messageText(t){
 return t.split('```').map((part,idx)=>{
    if(idx%2)return '<pre><code>'+safe(part.replace(/^[a-zA-Z0-9+#-]*\n/,'').trimEnd())+'</code></pre>';
    return safe(part).replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/(^|\n)#{1,5} ([^\n]+)/g,'$1<b>$2</b>').replace(/@(Antigravity|Codex|Kimi|mcode|Claude Code|CodeBuddy)/gi,'<mark>@$1</mark>')
 }).join('')
}
function time(ts){return new Date(ts).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})}
const avatar=id=>`<span class="avatar ${id}" aria-hidden="true"><img src="marks/${id}.png" alt=""></span>`
const sheet=$('#sheet'),short=path=>path?.split('/').pop()||'个人空间'
const spinner='<span class="spin"></span>'
const brief=s=>String(s||'').replace(/[\n\r\t*#`]+/g,' ').trim().slice(0,66)
const vendor={codex:'OpenAI',agy:'Google',kimi:'Moonshot AI',claude:'Anthropic',mcode:'MiniMax',codebuddy:'腾讯'}
const need=t=>t.rows.some(x=>outstanding(x)&&!x.obsolete)
function tasks(openOnly=false){
 const list=[]
 for(const c of db.chats){
   if(!ids.includes(c.lead))continue
   const relevant=openOnly?new Set(c.rows.filter(row=>row.turn&&(runs.has(row.turn)||isDraining(row.turn)||(outstanding(row)&&!row.obsolete&&row.state!=='blocked'))).map(row=>row.turn)):null
   const groups=new Map()
   for(const row of c.rows){
     if(relevant&&!relevant.has(row.turn))continue
     if(!groups.has(row.turn))groups.set(row.turn,[])
     groups.get(row.turn).push(row)
   }
   for(const [id,rows] of groups){
     const question=rows[0],r=runs.get(id)
     if(!id||question.by!=='me')continue
     const issue=rows.find(x=>outstanding(x)&&!x.obsolete&&x.state!=='blocked')
     const status=isDraining(id)?'working':r?rows.some(x=>x.state==='busy')?'working':'queued':issue?'attention':rows.some(x=>x.archived)?'archived':'done'
     list.push({c,id,question,rows,status,ts:rows.reduce((t,x)=>Math.max(t,x.ts||0),0)})
   }
 }
 return list.sort((a,b)=>b.ts-a.ts)
}
const label=x=>x.reason==='billing'?'需确认费用':({busy:'正在执行',queued:'排队中',paused:'额度暂停',blocked:'等待上一步',waiting:'等待伙伴回信',fail:'需要处理',stopped:'已中断',ok:'已回复'}[x.state]||'')
function finalRow(rows){return [...rows].reverse().find(x=>['reply','summary'].includes(x.kind)&&x.state==='ok'&&!x.obsolete&&!x.partial)}
function taskStatus(rows,id){
 if(isDraining(id))return '正在停止 · 等待进程退出'
 const r=runs.get(id)
 if(r){
   const now=rows.filter(x=>x.state==='busy')
   const waiting=rows.find(x=>x.state==='queued')
   if(!now.length&&waiting)return queueLabel(waiting)
   if(now.some(x=>x.kind==='summary'))return '主控正在汇总'
   if(now.some(x=>x.kind==='review'))return '主控正在复核'
   if(now.some(x=>x.kind==='plan'))return '正在分工'
   const helpers=rows.filter(x=>['help','delegation'].includes(x.kind)&&x.pass===r.pass)
   if(helpers.length)return (r.passes>1?'第 '+r.pass+' / '+r.passes+' 轮 · ':'')+helpers.filter(x=>x.state==='ok').length+' / '+helpers.length+' 已回复'
   return '正在执行'
 }
 const issue=rows.find(x=>outstanding(x)&&!x.obsolete&&x.state!=='blocked')
 return issue?nameOf(issue.by)+' · '+label(issue):rows.some(x=>x.archived)?'已结束等待':'已完成'
}
function activity(t){
 if(!t)return ''
 const currentRuns=runsFor(t)
 if(currentRuns.length>1)return currentRuns.length+' 项任务进行中'
 if(currentRuns.length)return taskStatus(group(t,currentRuns[0]),currentRuns[0].id)
 const issue=t.rows.find(x=>outstanding(x)&&!x.obsolete&&x.state!=='blocked')
 return issue?nameOf(issue.by)+' · '+label(issue):''
}
function paintTasks(list=tasks()){
 const holder=$('#taskList')
 if(!holder)return
 const categories=[['working','执行中'],['queued','排队中'],['attention','待处理'],['done','最近完成']]
 holder.innerHTML=categories.map(([status,title])=>{
   const items=list.filter(t=>t.status===status).slice(0,status==='done'?5:Infinity)
   if(!items.length)return ''
   return '<div class="taskGroup">'+title+' · '+items.length+'</div>'+items.map(({c,id,rows,question})=>{
     const text=safe(brief(question.body))
     const detail=safe([nameOf(c.lead),short(c.project),taskStatus(rows,id)].join(' · '))
     const action=runs.has(id)?btn('halt','停止',c.id+'|'+id,'halt'):''
     return '<div class="taskItem">'+btn('recent',avatar(c.lead)+'<span><b>'+text+'</b><small>'+detail+'</small></span>',c.id+'|'+question.id,'result')+action+'</div>'
   }).join('')
 }).join('')||'<p class="muted">当前没有任务</p>'
}
// A compact, always-visible cross-project view. Only open tasks plus two recent
// completions are surfaced here; the complete list and history remain available.
function recentFinished(open,limit=2){
 const exclude=new Set(open.map(x=>x.id)),found=[]
 for(const c of db.chats){
  if(!ids.includes(c.lead))continue
  const seen=new Set(exclude)
  for(let i=c.rows.length-1,n=0;i>=0&&n<limit;i--){
   const row=c.rows[i]
   if(!row.turn||seen.has(row.turn)||!['reply','summary'].includes(row.kind)||row.state!=='ok'||row.obsolete||row.partial)continue
   seen.add(row.turn)
   const rows=c.rows.filter(x=>x.turn===row.turn),question=rows.find(x=>x.by==='me')
   if(!question||!finalRow(rows)||rows.some(x=>outstanding(x)&&!x.obsolete&&x.state!=='blocked'))continue
   found.push({c,id:row.turn,question,rows,status:'done',ts:row.ts||0});n++
  }
 }
 return found.sort((a,b)=>b.ts-a.ts).slice(0,limit)
}
function paintQuickTasks(work){
 const open=work.filter(x=>['working','queued','attention'].includes(x.status))
 const priority={attention:0,working:1,queued:2}
 const ordered=[...open].sort((a,b)=>priority[a.status]-priority[b.status]||b.ts-a.ts)
 const items=ordered.slice(0,3)
 if(items.length<3)items.push(...recentFinished(open,3-items.length))
 const holder=$('#globalTaskList')
 const html=items.map(({c,id,question,rows,status})=>{
  const last=status==='done'?finalRow(rows):rows.find(x=>outstanding(x)&&!x.obsolete&&x.state!=='blocked')
  const info=status==='attention'?'待我处理':status==='working'?'执行中':status==='queued'?'排队':'完成'
  const detail=[nameOf(c.lead),short(c.project),taskStatus(rows,id)].join(' · ')
  return '<button class="quickTask" data-do="recent" data-id="'+safe(c.id+'|'+(last?.id||question.id))+'" title="'+safe(question.body+'\n'+detail)+'"><i class="quickDot '+status+'"></i><span><b>'+safe(brief(question.body)||'未命名任务')+'</b><small>'+safe(nameOf(c.lead)+' · '+short(c.project))+'</small></span><small class="quickStatus">'+info+'</small></button>'
 }).join('')||'<small class="emptyTasks">暂无任务</small>'
 if(holder._renderHTML!==html){holder.innerHTML=html;holder._renderHTML=html}
}
const levelNames={none:'关闭',minimal:'最低',low:'低',medium:'中',high:'高',xhigh:'极高',max:'最大',ultra:'Ultra',persistent:'持续'}
const levelName=e=>levelNames[e]||'默认'
const modelName=p=>p.label||'CLI 默认'
const quotaErrors={
 unsupported:'此版本没有账号额度命令，请到 CodeBuddy 个人主页查看可用积分。',
 api:'当前为 API 计费，CLI 没有返回套餐余量。请向实际计费的服务商查询。',
 trust:'CLI 需要确认工作区信任。请在终端确认后刷新。',
 missing:'未找到客户端或本机查询组件。',unconfirmed:'未识别内置 /usage，已停止。请在终端检查版本。',
 timeout:'查询超时，请稍后重试。',account:'无法获取当前账号的额度，请检查 CLI 登录与计费方式。',
 busy:'本机正在工作，稍后可重新查询。',permission:'本机安全策略阻止了额度查询所需的运行资源，余量未确认。请在原 CLI 核对。',config:'无法确认官方默认 ChatGPT 账号配置，未读取额度。',migration:'原 CLI 的本地运行状态迁移被安全策略阻止。请先在原 CLI 检查或完成迁移，再刷新额度。',ended:'CLI 提前退出，未收到额度数据；不等于 0%。请在终端核对。',overflow:'额度查询输出过多，已停止，余量未确认。',cancel:'额度查询已取消，余量未确认。',unknown:'CLI 未回报账号额度，请在终端核对。'
}
function quotaSummary(id){
 const data=quotas.get(id)
 if(id==='codebuddy')return '在官网查看积分 ↗'
 if(querying(id))return quotaJob?.agent===id?'正在查询账号额度…':'等待查询…'
 const held=quotaGate(id)
 if(held.blocked){if(held.kind!=='zero')return 'CLI 限额 · 待刷新确认';return (data&&!data.error&&!expired(data)?'已确认 0%':'先前确认 0%')+(held.reset&&held.reset<=Date.now()?' · 待刷新确认':held.reset?' · 待重置':' · 未知重置时间')}
 if(typeof knownApiBilling==='function'&&knownApiBilling(id))return data?.error==='api'?'API 计费 · 无套餐数据':'先前已确认 API 计费'
 if(!data)return '账号未核实 · 查询'
 if(data.error)return data.error==='api'?'API 计费 · 无套餐数据':data.error==='ended'?'CLI 已退出 · 余量未确认':data.error==='permission'?'权限阻止 · 余量未确认':data.error==='config'?'账号配置未确认':data.error==='migration'?'需检查 CLI 迁移 · 余量未确认':'未查到余量 · 重试'
 if(expired(data))return '余量已过期 · 刷新'
 let rows=data.rows
 if(id==='agy'){
   const label=modelName(profile(id))
   const group=/gemini|orchestrator/i.test(label)?/gemini/i:/claude|gpt/i.test(label)?/claude|gpt/i:null
   if(!group)return '查看各模型组余量'
   rows=rows.filter(r=>group.test(r.group))
   if(!rows.length)return '查看各模型组余量'
 }
 const short={'5 小时':'5h','每周':'周','每月':'月','每日':'日','当前窗口':'当前'}
 return rows.length?'余 '+rows.slice(0,2).map(r=>(short[r.name]||r.name)+' '+r.left+'%').join(' · '):'余 '+data.credits+' 积分'
}
function expired(q){return q?.rows?.some(x=>x.reset&&x.reset<=Date.now())||Date.now()-q?.at>5*60000}
function metricsFor(id){
 const q=quotas.get(id),working=querying(id)
 const action=id==='codebuddy'?btn('creditPage','去个人主页 ↗'):`<button data-do="quota" data-id="${id}" ${working?'disabled':''}>${working?'查询中…':'刷新额度'}</button>`
 const held=quotaGate(id),holdNotice=held.blocked?'<p class="quotaHoldNotice">'+safe(held.message)+'</p>':''
 const apiNotice=typeof knownApiBilling==='function'&&knownApiBilling(id)&&q?.error!=='api'?'<small>先前已确认该 CLI 为 API 计费，当前没有新的可信套餐凭据；本轮使用须明确确认费用。</small>':''
 const header=`<div class="quotaHead"><b>账号余量</b>${action}</div>`+holdNotice+apiNotice
 if(id==='codebuddy')return header+'<small>'+quotaErrors.unsupported+'</small>'
 if(working)return header+'<small>'+safe(quotaSummary(id))+'</small>'
 if(!q)return header+'<small>尚未查询，额度与计费方式未确认。可按需读取本机 CLI 登录账号，也可发送 /usage。</small>'
 if(q.error)return header+'<small>'+safe(quotaErrors[q.error]||quotaErrors.unknown)+'</small>'
 if(expired(q))return header+'<small>'+(held.blocked?'上次查询已过期，但此前确认的限额暂停仍保留；重置时间到后也须刷新并确认正余额才能继续。':'上次结果已过期，刷新后查看当前余量。')+'</small>'
 const groups=[...new Set(q.rows.map(r=>r.group||''))]
 function bar(r){
   const reset=r.reset?new Date(r.reset).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):''
   return `<div class="quotaBar"><span>${safe(r.name)}</span><b>${r.left}%</b><progress max="100" value="${r.left}" aria-label="${safe(r.name)}剩余比例"></progress><small>${reset?(['kimi','mcode'].includes(id)?'约 ':'')+safe(reset)+' 重置':'未给出重置时间'}</small></div>`
 }
 return header+groups.map(g=>(g?'<small class="bucket">'+safe(g)+'</small>':'')+q.rows.filter(r=>(r.group||'')===g).map(bar).join('')).join('')+
   (q.credits?'<p class="creditLeft">剩余积分　<b>'+safe(q.credits)+'</b></p>':'')+
   '<small>'+safe(time(q.at))+' 更新 · 本机 CLI 当前账号 · 5 分钟后需刷新</small>'
}
function contactRow(id,c,sub,busy,missing,unread,activeText){
 const p=profile(id)
 const label=modelName(p).replace(/\s+\((?:Low|High|XHigh|Medium|Max)\)$/i,'')
 const title=[nameOf(id),sub,localEntries?.[id],(p.model?'请求模型（未验真） ':'CLI 本机配置 ')+modelName(p),'请求思考强度 '+levelName(p.level)+' · 非服务端实测',p.role?'角色 '+p.role:''].filter(Boolean).join('\n')
 return `<div class="contactRow"><button class="person ${id===c?.lead?'selected':''}" aria-pressed="${id===c?.lead}" data-do="contact" data-id="${id}" title="${safe(title)}">${avatar(id)}<span class="preview">
 <span class="nameLine"><strong>${nameOf(id)}</strong>${busy?spinner:unread?'<i class="unread"></i>':''}<small class="${busy?'highlight':'warn'}">${safe(missing?'':activeText)}</small></span>
 <span class="choiceLine">${missing?'<span class="warn">未找到本机命令</span>':'<span>'+safe(label)+'</span><span title="本机设置，非服务端验证">设定 '+safe(levelName(p.level))+'</span>'}</span>
 <small class="spacerLine" aria-hidden="true"></small></span></button>
 <button class="usageLine" data-do="${id==='codebuddy'?'creditPage':'checkQuota'}" data-id="${id}" title="查看 ${nameOf(id)} 账号余量和重置时间">${safe(quotaSummary(id))}</button>
 <button class="profileAction" data-do="profile" data-id="${id}" aria-label="${nameOf(id)} 模型、人设和额度" title="模型、人设和额度">${icon('tune',15)}</button></div>`
}
function inspector(id){
 if(!ids.includes(id))return
 const p=profile(id),h=hints[id]||{}
 // Only user-entered model IDs and hints actually found in this CLI's local catalog are listed.
 // Neither a catalog entry nor a saved request is proof of current account entitlement.
 const choices=[...new Set([p.model,...(db.profiles?.[id]?.recent||[]),...(h.choices||[])].filter(validModel))]
 const option=x=>`<option value="${safe(x)}">${safe(x)}</option>`
 show(nameOf(id)+' · 伙伴设置',`<div class="form profileForm" data-profile="${id}">
 <div class="field"><label for="modelChoice">模型</label><select id="modelChoice"><option value="">跟随 CLI${h.model?' · '+safe(h.model):''}</option>${choices.map(option).join('')}<option value="custom!">输入其他模型 ID…</option></select></div>
 <input id="modelInput" hidden aria-label="模型 ID" maxlength="128" spellcheck="false" placeholder="填写该 CLI 接受的模型 ID">
 <div class="field"><label for="effortChoice">思考强度</label><select id="effortChoice"></select></div>
 <small>${id==='kimi'?'Kimi 的思考强度由本机配置决定。':''}这是请求设置，不代表服务端已验证支持该模型或执行了相应思考强度。候选以实际 CLI 支持为准；只影响定焦的新任务。</small>
 <label for="persona">常用人设 <span>可留空，沿用原有设定</span></label>
 <textarea id="persona" rows="2" maxlength="240" placeholder="例如，作为测试工程师，优先检查边界与异常路径。"></textarea>
 <small class="warn" role="alert" id="profileError"></small>
 <div class="usageBlock"><div id="metrics">${metricsFor(id)}</div></div>
 </div>`,btn('close','取消')+btn('saveProfile','保存设置',id,'primary'))
 const select=$('#modelChoice'),custom=$('#modelInput'),effort=$('#effortChoice')
 select.value=p.model;$('#persona').value=p.role
 function levels(value){
   const list=strengths(id,select.value==='custom!'?custom.value.trim():select.value)
   effort.innerHTML=`<option value="">跟随 CLI${h.effort?' · '+levelName(h.effort):''}</option>`+list.map(x=>`<option value="${safe(x)}">${safe(levelName(x))} · ${safe(x)}</option>`).join('')
   effort.disabled=list.length===0;effort.value=list.includes(value)?value:''
 }
 select.onchange=()=>{custom.hidden=select.value!=='custom!';if(!custom.hidden)custom.focus();levels('')}
 custom.oninput=()=>levels(effort.value)
 levels(p.effort)
}
function commitProfile(id){
 const v=$('#modelChoice').value,model=v==='custom!'?$('#modelInput').value.trim():v
 if((v==='custom!'&&!model)||!setProfile(id,model,$('#effortChoice').value,$('#persona').value)){
   $('#profileError').textContent='请填写有效模型 ID，不能带空格或命令参数。';return
 }
 if(current()){delete current().apiConsent;save()}
 sheet.close();render();box.focus();toast('已保存，新任务生效')
}
function rolePanel(){
 const c=current(),r=buildRound({...c,rows:[]},box.value),members=[...new Set([c.lead,...r.targets,...r.allowed])]
 const row=id=>`<div class="assignment"><label for="role_${id}">${avatar(id)}${nameOf(id)} <small>${id===c.lead?'主控':'协助'}</small></label>
 <select aria-label="${nameOf(id)} 本次人设" data-role="${id}"><option value="inherit">沿用常用人设</option><option value="">仅用 CLI 原设定</option><option>产品策划</option><option>架构师</option><option>实现工程师</option><option>测试工程师</option><option>独立评审</option><option value="custom!">自定义…</option></select>
 <textarea rows="2" maxlength="240" id="role_${id}" aria-label="${nameOf(id)} 自定义角色" placeholder="自定义本任务的职责与关注点"></textarea></div>`
 show('本次分工',`<small>仅这条消息生效，重试沿用。点名伙伴或允许自由协作后，就能为本次参与者设置角色。角色不改变项目读写权限。</small>${members.map(row).join('')}`,btn('close','取消')+btn('saveRoles','应用到这条消息','','primary'))
 for(const el of document.querySelectorAll('[data-role]')){
   const id=el.dataset.role,t=$('#role_'+id),v=c.roles?.[id]
   const prior=db.profiles?.[id]?.role
   if(prior)el.options[0].textContent='沿用 · '+brief(prior)
   el.value=v===undefined?'inherit':[...el.options].some(x=>x.value===v)?v:'custom!'
   t.value=v??'';t.hidden=el.value!=='custom!'
   el.onchange=()=>{t.hidden=el.value!=='custom!';if(!t.hidden)t.focus()}
 }
}
function applyRoles(){
 const c=current(),chosen={}
 for(const el of document.querySelectorAll('[data-role]')){
   const id=el.dataset.role
   if(el.value!=='inherit')chosen[id]=el.value==='custom!'?$('#role_'+id).value.trim():el.value
 }
 c.roles=chosen;delete c.apiConsent;save();sheet.close();updateBox();box.focus()
}
function runInfo(row){
 if(!row.config)return ''
 const p=row.config,model=row.actual?'已回报模型 '+row.actual:'请求模型 '+modelName(p)+'（未验真）',effort='请求思考 '+levelName(p.level)+'（未验真）',text=[model,effort,p.role?brief(p.role):''].filter(Boolean).join(' · ')
 const mode=({['native-new']:'原生会话启动', ['native-resume']:'原生续接', ['native-unverified']:'原生会话未确认', ['native-failed']:'原生续接失败'}[row.continuityMode]);return `<small class="runInfo" title="${safe(text+(mode?' · '+mode:''))}">${safe(text+(mode?' · '+mode:''))}</small>`
}

function rail(c){
 $('#addPartner').hidden=!c
 $('#allQuota').hidden=!c
 $('#allQuota').disabled=!!quotaJob||!!quotaQueue.length||discovering
 $('#allQuota').textContent=quotaJob||quotaQueue.length?'查询中…':'刷新额度'
 $('#library').disabled=!c
 $('.workspace [aria-label="协作设置"]').disabled=!c
 // Historical completed tasks are only needed when the task panel is opened.
 const taskPanel=sheet.open&&!!$('#taskList'),work=tasks(!taskPanel)
 const contacts=ids.map(id=>{
  const t=recent(id),last=t?.rows.at(-1),draining=work.some(x=>x.c===t&&isDraining(x.id)),busy=runsFor(t).length>0||draining
  const missing=localEntries&&!localEntries[id],doing=draining?'正在停止 · 等待进程退出':activity(t)
  const assisting=[...active.values()].filter(job=>job.agent===id&&['help','delegation'].includes(job.row.kind)).length
  const sub=missing?'未找到本机命令':doing+(assisting?(doing?' · ':'')+'协助 '+assisting+' 项':'')|| (t?.draft?'草稿 · '+brief(t.draft):brief(last?.body)) || (discovering?'检测中…':vendor[id])
  return contactRow(id,c,sub,busy||!!assisting,missing,t?.unread,(doing.startsWith(nameOf(id)+' · ')?doing.slice(nameOf(id).length+3):doing)||(assisting?'协助中':t?.draft?'草稿':''))
 }).join('')
 const holder=$('#contacts')
 if(holder._renderHTML!==contacts){holder.innerHTML=contacts;holder._renderHTML=contacts}
 const count=status=>work.filter(t=>t.status===status).length
 const working=count('working'),queued=count('queued'),problems=count('attention')
 $('#globalTasks').hidden=!c
 $('#ongoing').innerHTML=icon('clock')+'<b>任务</b><span class="space"></span><small>'+safe([problems?'待处理 '+problems:'',working?'执行 '+working:'',queued?'排队 '+queued:''].filter(Boolean).join(' · ')||'全部')+'</small>'+icon('right',13)
 if(c)paintQuickTasks(work)
 if(sheet.open){
   if(taskPanel)paintTasks(work)
   if($('#metrics'))$('#metrics').innerHTML=metricsFor($('.profileForm').dataset.profile)
 }
 $('#libName').innerHTML='<b>'+safe(short(c?.project))+'</b><small>上下文与协作设置</small>'
 $('#library').title=c?.project||'设置共享目录和项目说明'
}
function needIf(t){return t&&need(t)}
function processStatus(row){if(!row.nativePhase)return '';const state=row.nativePhase==='stopping'?'正在停止':row.nativePhase==='activity'?'最近进程活动':'本机进程已启动';return '<small class="progressEvent">'+safe(state+(row.nativeAt?' · '+time(row.nativeAt):''))+'</small>'}
function mailStatus(row){if(typeof MailReceipt==='undefined'||!MailReceipt.isValid(row.mail))return '';const state=({stored:'伙伴已回信 · 等待交接',submitted:'已纳入主控请求 · 等待返回',acknowledged:'主控实际调用已返回'}[row.mail?.state]);return state?'<small class="progressEvent">'+safe(state)+'</small>':''}
function message(row,c){
 if(row.by==='me'){
   const active=runs.has(row.turn),draining=isDraining(row.turn)
   const notes=(row.notes||[]).map(n=>'<div class="requestNote"><small>补充</small><br>'+safe(n.text)+'</div>').join('')
   const route=row.route,scope=route&&[...new Set([c.lead,...(route.targets||[]),...(route.allowed||[])])].filter(id=>!(route.revoked||[]).includes(id)),policy=route&&(route.writable||scope.length>1||route.revoked?.length)?'<div class="requestPolicy">'+safe((route.writable?'主控写入授权':'后续全员只读')+(scope.length>1?' · 允许参与：'+scope.map(nameOf).join('、'):'')+(route.revoked?.length?' · 已撤销：'+route.revoked.map(nameOf).join('、'):''))+'</div>':''
   return `<div class="row mine" data-row="${safe(row.id)}">${active?btn('follow','补充',row.turn,'halt')+btn('halt','停止',c.id+'|'+row.turn,'halt'):draining?'<span class="drainingMark">等待进程退出</span>':''}<div class="bubble text">${row.route?.attachment?fileCard(row.route.attachment,row.id):''}${safe(row.body)}${notes}${policy}</div></div>`
 }
 const tag=row.archived?'已结束等待':row.obsolete?'此前结果':row.kind==='review'?'主控复核':row.kind==='plan'?'分工':row.kind==='summary'?(row.partial?'阶段汇总':'主控汇总'):row.kind==='help'?(row.from?'接替 '+nameOf(row.from):'协作'):row.kind==='delegation'?'协助 '+nameOf(row.source):''
 const id=safe(row.id),draining=isDraining(row.turn),dis=runs.has(row.turn)||draining?'disabled':''
 const manual=row.state==='paused'&&row.reason==='quota'&&typeof manualQuotaEligibility==='function'?manualQuotaEligibility(c,row,false):null
 let body=''
 if(row.state==='ok')body='<div class="text">'+messageText(row.body)+'</div>'
 else if(row.archived)body='<small>未继续此步骤</small>'
 else if(['busy','queued','blocked','waiting'].includes(row.state))body=`<div class="waiting">${row.state==='busy'?spinner:''}${row.state==='queued'?queueLabel(row):label(row)}${row.state==='busy'?'<span data-ts="'+Number(row.started)+'"></span>':''}</div>`+processStatus(row)
 else body=`<div class="problem">${safe(row.body)}</div>${draining?'<small class="drainingMark">正在停止，等待命令真实退出；期间不能重试。停止不会撤销已完成的写入。</small>':''}${row.obsolete||row.archived||row.handled||row.kind==='delegation'?'':`<div class="recover"><button class="retry" data-do="${row.continuityMode==='native-unverified'?'portableRetry':'retry'}" data-id="${id}" ${dis}>${icon('retry',14)}${draining?'等待退出':row.continuityMode==='native-unverified'?'核对并便携重试':row.reason==='billing'?'确认计费后继续':row.state==='paused'?'恢复后继续':'重试'}</button>${row.state==='paused'&&row.reason==='quota'?`<button data-do="checkQuota" data-id="${safe(row.quotaAgent||row.by)}" ${dis}>刷新${row.quotaAgent&&row.quotaAgent!==row.by?' '+safe(nameOf(row.quotaAgent))+' ':''}额度</button>`:''}${manual?.allowed?`<button class="manualQuotaButton" data-do="manualQuota" data-id="${id}" title="官方余额与计费方式需本人确认，仅一次手动恢复" ${dis}>人工核对后恢复</button>`:''}${row.kind==='help'&&replacements(c,row).length?`<button data-do="swap" data-id="${id}" ${dis}>改派</button>`:''}</div>`}`
 return `<div class="row ${row.kind} ${row.obsolete?'obsolete':''}" data-row="${id}">${avatar(row.by)}<div class="content"><div class="meta">${nameOf(row.by)}<small>${row.passes>1?'第 '+row.pass+' 轮 · ':''}${tag}</small>${runInfo(row)}<time>${time(row.ts)}</time>${row.state==='ok'?`<button title="复制回复" aria-label="复制回复" class="copy" data-do="copy" data-id="${id}">${icon('copy',14)}</button>`:''}</div>${body}${mailStatus(row)}${row.manualQuotaAttempt?'<small class="manualQuotaBadge">用户人工核对，非额度验真 · 单次手动尝试</small>':''}${row.apiFeeAuthorized?'<small class="manualQuotaBadge">本轮 API 费用已授权 · 实际扣费未核实</small>':''}</div></div>`
}
// Viewport-only history. Keep complete state for search, retry, context and persistence.
// Window by whole turns so a user's request, delegated replies and final answer never split.
const HISTORY_TURNS=40,HISTORY_ROWS=160,HISTORY_CHARS=320000,historyWindows=new Map()
function historyState(key){
 if(!historyWindows.has(key))historyWindows.set(key,{end:null,start:0,lastEnd:0,total:0,opened:new Set()})
 return historyWindows.get(key)
}
function groupedHistory(c){
 const groups=new Map(),keys=new Map();let legacy=''
 for(const [i,row] of c.rows.entries()){
   const turn=row.turn
   if(!turn&&(!legacy||row.by==='me'))legacy='legacy:'+String(row.id||i)
   if(turn)legacy=''
   const key=turn?'turn:'+turn:legacy
   if(!groups.has(key))groups.set(key,{key,turn,rows:[],chars:0})
   const g=groups.get(key);g.rows.push(row);g.chars+=String(row.body||'').length+String(row.task||'').length+(row.notes||[]).reduce((n,x)=>n+String(x.text||'').length,0)
   keys.set(row.id,key)
 }
 const cuts=new Set();let tailCut=false
 // A prior turn can append a late summary between a cut and the next question.
 for(const i of c.cuts||[]){const next=c.rows.slice(i).find(x=>x.by==='me');if(next)cuts.add(keys.get(next.id));else tailCut=true}
 return {items:[...groups.values()],cuts,tailCut,keys}
}
function pageBounds(items,end){
 let start=end,rows=0,chars=0
 while(start>0&&end-start<HISTORY_TURNS){const item=items[start-1];if(start<end&&(rows+item.rows.length>HISTORY_ROWS||chars+item.chars>HISTORY_CHARS))break;rows+=item.rows.length;chars+=item.chars;start--}
 return {start,end}
}
function nextHistoryEnd(items,start){
 let end=start,rows=0,chars=0
 while(end<items.length&&end-start<HISTORY_TURNS){const item=items[end];if(end>start&&(rows+item.rows.length>HISTORY_ROWS||chars+item.chars>HISTORY_CHARS))break;rows+=item.rows.length;chars+=item.chars;end++}
 return end
}
function rememberExchanges(messages){
 const key=messages.dataset.historyChat
 if(!key||!historyWindows.has(key))return
 const opened=historyState(key).opened
 for(const node of messages.querySelectorAll('details.exchange[data-turn]')){if(node.open)opened.add(node.dataset.turn);else opened.delete(node.dataset.turn)}
}
const cutLine='<div class="cut">以下消息不引用上文</div>'
function turnHTML(c,turn,rows,opened,cut){
 let out=cut?cutLine:''
 const question=rows.find(x=>x.by==='me'),helpers=rows.filter(x=>['help','delegation'].includes(x.kind)&&!x.obsolete),hits=helpers.filter(x=>x.state==='ok').length
 const final=finalRow(rows)
 const renderRows=(arr,skip)=>{
   const index=new Map(rows.map(x=>[x.id,x]))
   function draw(row,seen=new Set()){
     if(seen.has(row.id))return ''
     seen=new Set(seen);seen.add(row.id)
     const edges=(row.chain||[]).map(link=>{
       const child=index.get(link.child)
       if(!child)return ''
       return '<div class="handoffLine">'+safe(nameOf(row.by)+' → '+nameOf(child.by))+'<small>'+safe(child.task||'协作')+'</small></div>'+draw(child,seen)
     }).join('')
     return edges+(row.id===skip?'':message(row,c))
   }
   return arr.filter(row=>!row.parentId).map(row=>draw(row)).join('')
 }
 // Successful collaboration leads with the final answer; child results and
 // intermediate decision records are never discarded and can be expanded.
 const complete=question&&helpers.length&&final&&!runs.has(turn)&&!isDraining(turn)&&helpers.every(x=>x.state==='ok'||x.handled||x.archived)&&!rows.some(x=>outstanding(x)&&!x.obsolete&&x.state!=='blocked')
 if(complete){
   const participants=[...new Set(helpers.map(x=>x.by))]
   const label=hits===helpers.length?hits+' 份伙伴回复':'已收到 '+hits+' / '+helpers.length+' 份伙伴回复'
   out+=message(question,c)+'<div class="finalCaption">主控结论</div>'+message(final,c)+`<details class="exchange" data-turn="${safe(turn)}" ${opened.has(turn)?'open':''}><summary><span class="stack">${participants.map(avatar).join('')}</span><strong>协作记录 · ${safe(label)}</strong>${icon('right',14)}</summary>${renderRows(rows.filter(x=>x.by!=='me'),final.id)}</details>`
 }else{
   out+=renderRows(rows)
   if(!runs.has(turn)&&!isDraining(turn)&&hits>0&&hits!==helpers.length&&!final&&rows.some(outstanding))out+=`<div class="partial">已收到 ${hits} / ${helpers.length} 份回复<button data-do="interim" data-id="${safe(turn)}">先看阶段汇总</button></div>`
   if(!runs.has(turn)&&!isDraining(turn)&&rows.some(x=>outstanding(x)&&!x.obsolete))out+=btn('archive','结束等待',turn,'archive')
 }
 return out
}
function paintHistory(c,messages){
 const data=groupedHistory(c),{items,cuts,tailCut}=data,view=historyState(c.id)
 const end=view.end===null?items.length:Math.max(1,Math.min(view.end,items.length))
 const page=pageBounds(items,end)
 view.start=page.start;view.lastEnd=page.end;view.total=items.length
 const wanted=[]
 if(page.start>0)wanted.push({key:'older',control:true,html:`<span>显示第 ${page.start+1}–${page.end} 轮，共 ${items.length} 轮</span>${btn('historyOlder','更早的对话','','historyPageButton')}`})
 const visible=items.slice(page.start,page.end)
 // A long-running earlier task may outlive dozens of newer quick questions.
 // Pin its complete turn at the tail rather than hiding cancellation or its
 // delegation chain. Pages stay bounded except for these ongoing work groups.
 if(view.end===null&&page.start>0){
   const pinned=items.slice(0,page.start).filter(x=>x.turn&&(runs.has(x.turn)||isDraining(x.turn)))
   if(pinned.length)wanted.push({key:'pinnedHeader',control:true,html:`<span>还有 ${pinned.length} 项较早的任务正在进行（完整显示）</span>`})
   visible.unshift(...pinned)
 }
 for(const item of visible)wanted.push({key:item.key,html:turnHTML(c,item.turn,item.rows,view.opened,cuts.has(item.key))})
 if(page.end===items.length&&tailCut)wanted.push({key:'tailCut',html:cutLine})
 if(page.end<items.length)wanted.push({key:'newer',control:true,html:`<span>还有 ${items.length-page.end} 轮更新的对话</span>${btn('historyNewer','较新的对话','','historyPageButton')}${btn('historyLatest','回到最新','','historyPageButton')}`})
 // Keep unchanged turn nodes, media, selection and open details in place.
 if(messages.dataset.historyChat!==c.id){messages.replaceChildren();messages.dataset.historyChat=c.id}
 const existing=new Map([...messages.children].map(node=>[node.dataset.historyKey,node]))
 let cursor=messages.firstElementChild
 for(const entry of wanted){
   const node=existing.get(entry.key)||document.createElement('div')
   if(!node.dataset.historyKey){node.dataset.historyKey=entry.key;node.className=entry.control?'historyWindow':'historyTurn'}
   if(node._renderHTML!==entry.html){node.innerHTML=entry.html;node._renderHTML=entry.html}
   if(node===cursor)cursor=cursor.nextElementSibling;else messages.insertBefore(node,cursor)
   existing.delete(entry.key)
 }
 for(const node of existing.values())node.remove()
}
function navigateHistory(direction){
 const c=current();if(!c)return
 const view=historyState(c.id),{items}=groupedHistory(c)
 if(direction==='older')view.end=Math.max(1,view.start)
 else if(direction==='newer'){const end=nextHistoryEnd(items,view.lastEnd);view.end=end>=items.length?null:end}
 else view.end=null
 render(false,c.id)
 feed.scrollTop=direction==='newer'&&view.end!==null?0:feed.scrollHeight
}
function locateHistoryRow(c,id){
 if(!id)return
 let node=[...$('#messages').querySelectorAll('[data-row]')].find(x=>x.dataset.row===id)
 if(!node){
   const {items,keys}=groupedHistory(c),key=keys.get(id),i=items.findIndex(x=>x.key===key)
   if(i<0)return
   historyState(c.id).end=i===items.length-1?null:i+1;render(false,c.id)
   node=[...$('#messages').querySelectorAll('[data-row]')].find(x=>x.dataset.row===id)
 }
 if(node){const fold=node.closest('details');if(fold)fold.open=true;node.scrollIntoView({block:'center'});node.classList.add('locate')}
}
function taskFinished(c,r){
 if(c!==current())return
 const q=group(c,r)[0]
 if(!q||[...c.rows].reverse().find(x=>x.by==='me')===q)return
 const arrival=$('#arrival')
 arrival.dataset.id=c.id+'|'+q.id
 arrival.textContent=taskStatus(group(c,r),r.id)+' · '+brief(q.body)
 arrival.hidden=false
}
// Reconcile the bounded window synchronously so explicit navigation and the composer remain responsive.
function render(switching=false,changedId){
 const c=current(),messages=$('#messages')
 rail(c)
 for(const el of [$('header'),feed,$('#bottom')])el.hidden=!c
 $('#first').hidden=!!c
 if(!c){
   rememberExchanges(messages);delete messages.dataset.historyChat
   $('.firstArt').innerHTML=$('#brandMark').outerHTML.replace('id="brandMark"','').replace('width="28"','width="60"').replace('height="28"','height="60"')
   messages.innerHTML='';box.value='';hidePicker();return
 }
 if(changedId&&changedId!==c.id)return
 rememberExchanges(messages)
 if(switching)historyState(c.id).end=null
 const atEnd=feed.scrollHeight-feed.clientHeight-feed.scrollTop<95
 const top=feed.getBoundingClientRect().top
 const anchor=!switching&&!atEnd&&[...feed.querySelectorAll('[data-row]')].find(node=>node.getBoundingClientRect().bottom>top)
 const anchorId=anchor?.dataset?.row,offset=anchor&&anchor.getBoundingClientRect().top
 const name=nameOf(c.lead)
 const title=avatar(c.lead)+`<span>${safe(name)}</span><small>主控</small>`
 if($('#title')._renderHTML!==title){$('#title').innerHTML=title;$('#title')._renderHTML=title}
 $('#dir').textContent=c.project?short(c.project):'对话文件'
 $('#folder').title=c.project||'在 Finder 中打开本对话的文件夹'
 messages.classList.toggle('empty',!c.rows.length)
 if(c.rows.length)paintHistory(c,messages)
 else{messages.dataset.historyChat=c.id;messages.innerHTML=`<div class="welcome">${avatar(c.lead)}<h1>和 ${safe(name)} 聊聊</h1><p>${ids.length>1?'直接发任务；用 @ 明确选择本轮参与者。':'直接发消息，或从左侧继续添加伙伴。'}</p></div>`}
 if(switching){$('#arrival').hidden=true;box.value=c.draft||'';box.placeholder='给 '+name+' 发消息';hidePicker();if(!sheet.open)box.focus()}
 updateBox()
 if(switching||atEnd)feed.scrollTop=feed.scrollHeight
 else if(anchorId){
   const node=[...feed.querySelectorAll('[data-row]')].find(x=>x.dataset.row===anchorId)
   if(node&&node.getBoundingClientRect().height)feed.scrollTop+=node.getBoundingClientRect().top-offset
 }
}
function beginTurn(){const c=current();if(c)historyState(c.id).end=null;$('#arrival').hidden=true;box.value='';hidePicker();box.focus();feed.scrollTop=feed.scrollHeight}
function fileCard(file,id=''){
 const label=file.image?'原图 · 仅 Codex':(file.partial?'仅发送开头摘录':'文字')+' · '+Array.from(file.text).length+' 字'
 const info=`<b>${safe(file.name)}</b><small>${label}</small>`
 const remove=id?'':`<button data-do="detach" title="移除附件" aria-label="移除附件">${icon('close',14)}</button>`
 return `<div class="fileCard">${icon('clip',16)}${file.image?'<span>'+info+'</span>':'<button data-do="excerpt" data-id="'+safe(id)+'" title="查看将发送的文字">'+info+'</button>'}${remove}</div>`
}
function routeRecipients(c,r){return [...new Set([c.lead,...(r.targets||[]),...(r.allowed||[])])]}
function selectedDirect(c){return [...new Set(Array.isArray(c.recipients)?c.recipients:[])].filter(id=>ids.includes(id)&&id!==c.lead)}
function selectedShares(c){return [...new Set(Array.isArray(c.shareRoster)?c.shareRoster:[])].filter(id=>ids.includes(id)&&id!==c.lead)}
function setShares(c,list){c.shareRoster=[...new Set(list)].filter(id=>ids.includes(id)&&id!==c.lead);c.shareRound=c.shareRoster.length>0;delete c.apiConsent}
function policyHTML(c,r,recipients){
 const direct=(r.targets||[]).filter(id=>id!==c.lead),roster=(r.allowed||[]).filter(id=>id!==c.lead)
 const project=c.project||'独立对话文件夹'
 const api=typeof knownApiBilling==='function'?recipients.filter(id=>knownApiBilling(id)):[]
 const shares=(r.shareRoster||[]).filter(id=>recipients.includes(id)&&id!==c.lead)
 const text=[r.writable?'可写：'+project:'',direct.length?'点名：'+direct.map(nameOf).join('、'):'',roster.length?'可转派：'+roster.map(nameOf).join('、'):'',shares.length?'原文共享：'+shares.map(nameOf).join('、'):'',api.length?'API 计费：'+api.map(nameOf).join('、'):''].filter(Boolean).join('；')
 return '<span title="'+safe(project)+'">'+safe(text)+'</span>'
}
function accessPanel(){
 const c=current();if(!c||c.followup)return
 const r=buildRound(c,box.value),direct=selectedDirect(c),all=ids.filter(id=>id!==c.lead)
 const permitted=buildRound({...c,collaborate:true,roster:all},box.value).allowed||[]
 const canAuthorize=canWrite({...c,access:'write'},box.value)
 const initialShares=new Set(selectedShares(c))
 const directHTML=direct.length?'<div class="authorizationSummary">直接参与：'+safe(direct.map(nameOf).join('、'))+'</div>':'<small>未点名其他伙伴。可在下方允许主控自主选择协助。</small>'
 const roster=all.map(id=>`<label class="policyCheck"><input type="checkbox" data-roster="${id}" ${(r.allowed||[]).includes(id)?'checked':''} ${permitted.includes(id)?'':'disabled'}><span>${avatar(id)} ${safe(nameOf(id))}</span></label>`).join('')
 const share=all.map(id=>`<label class="policyCheck" data-share-label="${id}"><input type="checkbox" data-share-person="${id}" ${initialShares.has(id)?'checked':''}><span>${avatar(id)} ${safe(nameOf(id))}</span></label>`).join('')
 show('本次授权',`<div class="policyDialog authorizationPanel"><p>主控 <b>${safe(nameOf(c.lead))}</b> · ${safe(short(c.project))}</p><label class="policyCheck"><input id="authorizeWrite" type="checkbox" ${r.writable?'checked':''} ${canAuthorize?'':'disabled'}><span>允许主控修改这个项目</span></label><code class="policyPath">${safe(c.project||'独立对话文件夹')}</code><small>默认只读；其他伙伴始终只读。停止任务也不会撤销已写入内容。</small><div class="policyDivider"></div>${directHTML}<b>可自主转派给</b><div class="policyRoster">${roster||'<small>暂无其他伙伴</small>'}</div><b id="shareHeading">本轮原文与文字附件摘录发给</b><div class="policyRoster" id="shareList">${share}</div><small>未勾选分享的转派伙伴仅收任务交接、共享说明及协作结果；交接文本由模型生成，可能引用部分内容。此前私聊不会自动共享。已知其它 CLI 入口与凭证有额外防护；普通外部读取、网络仍可能可用。</small><details class="advancedAuthorization"><summary>高级 · 分工与协作顺序</summary><div class="field"><label for="authorizeOrder">协作顺序</label><select id="authorizeOrder"><option value="">自动</option><option value="parallel">并行</option><option value="serial">依次接力</option></select></div><label class="policyCheck"><input id="authorizeSingle" type="checkbox" ${c.single?'checked':''}><span>仅执行一轮</span></label><label class="policyCheck" id="nativeContinuityOption"><input id="authorizeNativeContinuity" type="checkbox" ${c.nativeContinuity===true?'checked':''}><span>保留同任务原生会话（Agy 预览）</span></label><small id="nativeContinuityHelp">仅 Agy 同一任务、同一步与相同权限生效；不跨任务或伙伴。尚未真实模型验收。</small><button data-do="applyAuthorizationRoles" class="secondary">保存本次授权并设置分工</button></details></div>`,btn('close','取消')+btn('applyAuthorization','确认本次授权','','primary'))
 if($('#authorizeOrder'))$('#authorizeOrder').value=c.order||''
 const refresh=()=>{
   const enabled=new Set([...direct,...Array.from(document.querySelectorAll('[data-roster]:checked:not(:disabled)'),x=>x.dataset.roster)])
   for(const el of document.querySelectorAll('[data-share-person]')){
     const valid=enabled.has(el.dataset.sharePerson);el.disabled=!valid;el.closest('[data-share-label]').hidden=!valid
     if(!valid)el.checked=false
   }
   $('#shareHeading').hidden=!enabled.size;$('#shareList').hidden=!enabled.size
   const nativeAllowed=c.lead==='agy'||enabled.has('agy');$('#nativeContinuityOption').hidden=!nativeAllowed;$('#nativeContinuityHelp').hidden=!nativeAllowed;$('#authorizeNativeContinuity').disabled=!nativeAllowed;if(!nativeAllowed)$('#authorizeNativeContinuity').checked=false
 }
 for(const el of document.querySelectorAll('[data-roster]'))el.onchange=refresh
 refresh()
}
function applyAuthorization(next){
 const c=current();if(!c)return
 c.access=$('#authorizeWrite')?.checked&&canWrite({...c,access:'write'},box.value)?'write':'read'
 c.roster=[...document.querySelectorAll('[data-roster]:checked:not(:disabled)')].map(x=>x.dataset.roster)
 c.collaborate=c.roster.length>0
 setShares(c,[...document.querySelectorAll('[data-share-person]:checked:not(:disabled)')].map(x=>x.dataset.sharePerson))
 const order=$('#authorizeOrder')?.value;if(order)c.order=order;else delete c.order
 if($('#authorizeSingle')?.checked)c.single=true;else delete c.single
 if($('#authorizeNativeContinuity')?.checked&&!$('#authorizeNativeContinuity').disabled)c.nativeContinuity=true;else delete c.nativeContinuity
 save();sheet.close();updateBox();box.focus()
 if(next==='roles')rolePanel()
}
function updateBox(){
 const c=current();if(!c)return
 box.style.height='auto';box.style.height=Math.min(144,Math.max(48,box.scrollHeight))+'px'
 const r=buildRound({...c,rows:[]},box.value)
 const follow=c.followup&&c.rows.find(x=>x.turn===c.followup&&x.kind==='user'),following=!!follow,followActive=following&&runs.has(c.followup)
 const waitingForFile=importing.has(c.id), imageConflict=c.attachment?.image&&(r.targets.length>0||r.allowed.length>1)
 $('#attach').disabled=following||!!c.attachment||waitingForFile
 $('#attachment').hidden=!c.attachment&&!waitingForFile
 $('#attachment').innerHTML=waitingForFile?'正在读取附件…':c.attachment?fileCard(c.attachment)+(imageConflict?'<small>原图仅支持 Codex 单聊，请移除点名或图片。</small>':''):''
 const working=runsFor(c).length,missing=localEntries&&!localEntries[c.lead],n=box.value.length
 const quotaCommand=/^\/usage$/i.test(box.value.trim()),gate=quotaGate(c.lead,r.profiles[c.lead]),blocked=!following&&!quotaCommand&&gate.blocked
 const quotaWarnings=!following&&!quotaCommand?routeRecipients(c,r).map(id=>({id,gate:quotaGate(id)})).filter(x=>x.gate.blocked).map(x=>x.gate.message):[]
 const needsShare=r.needsRecipientTask||[]
 const warnings=[...(r.unresolved||[]).map(x=>'尚未添加 '+x+'，请先添加或修改点名。'),...quotaWarnings,...(needsShare.length?['请在本次授权中允许 '+needsShare.map(nameOf).join('、')+' 接收本轮原文。']:[]),...(blocked?['发送只保存为待恢复任务，不发起模型调用。']:[])]
 $('#routeWarning').hidden=following||!warnings.length
 $('#routeWarning').textContent=warnings.join(' ')
 go.disabled=!!((!following&&(r.unresolved?.length||needsShare.length))||waitingForFile||imageConflict||(discovering&&!localEntries)||missing||!box.value.trim()||n>(following?3000:9000)||(following&&(!followActive||!!c.attachment)))
 go.title=blocked?'保存待恢复（不调用模型）':'发送';go.setAttribute('aria-label',go.title)
 go.classList.toggle('quotaHold',blocked)
 go.innerHTML=blocked?icon('clock',15)+'<span>保存待恢复</span>':icon('send',20)
 box.placeholder=following?'补充当前任务…':working?'可继续发消息，每条独立执行':'给 '+nameOf(c.lead)+' 发消息'
 $('#hint').textContent=following?'补充原任务':discovering?'检测中':missing?'未找到主控':blocked?(gate.kind==='zero'?'额度耗尽':'额度暂停'):n>9000?'超出 '+(n-9000)+' 字':n>7000?n+' / 9000':working?'另发一条':'⇧ Enter 换行'
 const access=$('#access')
 const rosterCount=(r.allowed||[]).filter(id=>id!==c.lead).length
 $('#authorityText').textContent=following?'沿用原权限':('权限 · '+(r.writable?'可写':'只读'))+(rosterCount?' · 转派 '+rosterCount:'')
 access.title='本次授权：写入、转派和内容分享'
 access.classList.toggle('writing',r.writable)
 access.setAttribute('aria-pressed',String(r.writable))
 access.disabled=following
 const recipients=routeRecipients(c,r),notice=$('#policyNotice')
 notice.hidden=following||!(r.writable||recipients.length>1||(typeof knownApiBilling==='function'&&recipients.some(id=>knownApiBilling(id))))
 notice.innerHTML=notice.hidden?'':policyHTML(c,r,recipients)
 const panel=$('#followPanel')
 panel.hidden=!following
 panel.innerHTML=following?'<span>'+safe((followActive?'补充给原任务：':'原任务已结束：')+brief(follow.body))+'<small>'+(followActive?'补充只收紧旧权限，在下一次调用生效；要停止正在运行的命令请点停止。':'取消补充后可另发新任务。')+'</small></span>'+btn('cancelFollow','取消','','halt'):''
 const info=contextFor(scope(c))
 $('#book').classList.toggle('highlight',!!info||!!c.project)
 $('#bookText').textContent=info?'共享说明已启用':'上下文'
 const direct=selectedDirect(c)
 $('#inviting').hidden=following||!direct.length
 $('#inviting').innerHTML='<span>参与者</span>'+direct.map(id=>`<span class="recipientChip ${r.targets.includes(id)?'':'excluded'}">${avatar(id)}${safe(nameOf(id))}<button data-do="removeRecipient" data-id="${id}" title="移除 ${safe(nameOf(id))} 的本轮授权" aria-label="移除 ${safe(nameOf(id))}">${icon('close',12)}</button></span>`).join('')

}

function draft(){
 if(!current())return;
 delete current().apiConsent
 if(!box.value.trim()){delete current().access;delete current().order;delete current().single;delete current().collaborate;delete current().roster;delete current().shareRound;delete current().shareRoster;delete current().recipients;delete current().recipientTasks;delete current().nativeContinuity}
 else if(current().access==='write'&&!canWrite({...current(),access:'write'},box.value))current().access='read'
 current().draft=box.value;clearTimeout(saveTimer);saveTimer=setTimeout(save,150);updateBox()
}
let picks=[],cursor=-1,queryStart=-1;
function showPicker(part=''){
 const c=current();if(!c||c.followup){hidePicker();return}
 const selected=selectedDirect(c)
 picks=ids.filter(x=>x!==c.lead&&!selected.includes(x)&&(nameOf(x)+' '+x).toLowerCase().includes(part.toLowerCase()))
 if(!part&&picks.length>1)picks.push('all')
 if(!picks.length){hidePicker();return}
 menu.hidden=false;cursor=-1;menu.innerHTML='<small class="pickerHint">选择并授权分享本轮原文／文字附件给该伙伴</small>'+picks.map(a=>`<button data-do="pick" data-id="${a}" title="授权本轮内容分享给${a==='all'?'所有未选伙伴':safe(nameOf(a))}">${a==='all'?icon('people',24)+'其余 '+(picks.length-1)+' 位伙伴':avatar(a)+safe(nameOf(a))}<small>加入并分享</small></button>`).join('')
}
function hidePicker(){menu.hidden=true;queryStart=-1;picks=[];cursor=-1}
function selectRecipient(id){
 const c=current();if(!c||c.followup)return
 const next=id==='all'?picks.filter(x=>x!=='all'):picks.includes(id)?[id]:[]
 if(!next.length){hidePicker();return}
 // This is the sole quick path to a grant. The button visibly says the
 // original round text and text attachment go to the selected recipient.
 c.recipients=[...new Set([...selectedDirect(c),...next])]
 setShares(c,[...selectedShares(c),...next])
 if(queryStart>=0){
  const label=next.map(x=>'@'+nameOf(x)).join(' ')+' '
  box.setRangeText(label,queryStart,box.selectionEnd,'end')
 }
 c.draft=box.value;hidePicker();save();updateBox();box.focus()
}
function removeRecipient(id){
 const c=current();if(!c)return
 c.recipients=selectedDirect(c).filter(x=>x!==id)
 c.roster=(c.roster||[]).filter(x=>x!==id);c.collaborate=c.roster.length>0
 setShares(c,selectedShares(c).filter(x=>x!==id))
 if(c.recipientTasks)delete c.recipientTasks[id]
 save();updateBox();box.focus()
}
function attachFiles(files){
 const c=current()
 if(!c||sheet.open){toast('请先返回对话。文件未上传。');return}
 if(importing.has(c.id)||c.attachment){toast('每条消息限一个附件，请先移除已有附件。');return}
 if(files&&files.length!==1){toast('请选择一个文件，未上传。');return}
 const file=files?.[0]
 if(file&&(!file.size||file.size>6*1024*1024)){toast('文件为空或超过 6 MB，未上传。');return}
 delete c.apiConsent;importing.add(c.id);updateBox()
 const msg={thread:c.id,lead:c.lead}
 if(!file){bridge({op:'pickFile',...msg});return}
 const reader=new FileReader()
 reader.onload=()=>bridge({op:'fileData',...msg,name:file.name,data:String(reader.result).split(',')[1]||''})
 reader.onerror=reader.onabort=()=>window.receive({op:'file',...msg,error:'无法读取附件，未上传。'})
 reader.readAsDataURL(file)
}
box.addEventListener('paste',event=>{
 if(event.clipboardData?.files?.length){event.preventDefault();attachFiles(event.clipboardData.files)}
})
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{e.preventDefault();attachFiles(e.dataTransfer?.files||[])})
box.oninput=()=>{
 draft()
 const m=box.value.slice(0,box.selectionStart).match(/[@＠]([\p{L}\p{N}\p{M}_·.-]{0,24})$/u)
 if(m&&!/[\w.]/.test(box.value[box.selectionStart-m[0].length-1]||'')){queryStart=box.selectionStart-m[0].length;showPicker(m[1])}else hidePicker()
}
box.onkeydown=e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(!menu.hidden){
    if(e.key==='Escape'){hidePicker();return}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();cursor=cursor<0?(e.key==='ArrowUp'?picks.length-1:0):(cursor+(e.key==='ArrowUp'?-1:1)+picks.length)%picks.length;
      [...menu.querySelectorAll('button')].forEach((x,i)=>x.classList.toggle('focus',i===cursor));return
    }
    if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(cursor>=0)menu.querySelectorAll('button')[cursor].click();else hidePicker();return}
 }
 if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!go.disabled&&!e.repeat)submitBox()}
}
document.addEventListener('mousedown',e=>{if(!e.target.closest('#menu,#invite'))hidePicker()})
const btn=(action,text,id='',cls='')=>`<button class="${cls}" data-do="${action}" data-id="${safe(id)}">${text}</button>`
function show(title,body,footer=''){
 hidePicker()
 $('#sheetTitle').textContent=title;$('#sheetBody').innerHTML=body;$('#sheetBottom').innerHTML=footer
 if(!sheet.open)sheet.showModal()
 $('#sheetBody').scrollTop=0
}
let libraryPath='',editNotes=new Map()
function settings(){
 if(!current()){chooseProvider();return}
 libraryPath=scope(current());editNotes=new Map()
 const paths=[...new Set(['',...(db.libraries||[]).map(x=>x.path),...db.chats.map(scope)])]
 const options=paths.map(p=>`<option value="${safe(p)}">${safe(short(p))}</option>`).join('')
 show('上下文与协作',`<div class="form">
 <label for="path">共享项目目录</label>
 <div class="field"><select id="path">${options}</select>${btn('select','选择目录…')}</div><div class="pathInfo"><small id="pathText"></small><button data-do="manual">粘贴路径</button></div>
 <div id="manual" hidden><div class="field"><input id="directory" aria-label="目录路径" placeholder="~/Documents/项目"><button data-do="checkPath">确认目录</button></div></div>
 <small id="pathError" role="alert" class="warn"></small>
 <label for="notes">共享说明 <span>选填 · 最多 1,600 字</span></label>
 <textarea id="notes" maxlength="1600" rows="4" placeholder="比如，本周只做 Mac 版。先读 TASK.md，所有结论注明依据。"></textarea>
 <small>该项目内仅本轮参与的伙伴收到共享说明。发起协作后，本轮消息、文字附件摘录、参与伙伴的工作结果可能交给其他获授权的模型服务；历史不会直接附上，但模型可能在其生成的分工或回复里复述敏感内容。权限不是自动脱敏，请勿输入不愿发送至厂商或可被其读取的资料。</small>
 <div class="field"><label for="policy">缺少回复时</label><select id="policy"><option value="wait">等齐再汇总</option><option value="draft">先出阶段汇总</option></select></div>
 <div class="field"><label for="limit">同时运行的命令上限</label><select id="limit"><option value="3">3 个</option><option value="4">4 个</option><option value="6">6 个</option></select></div>
 <div class="field"><label for="minutes">单次调用时限</label><select id="minutes"><option value="5">5 分钟</option><option value="30">30 分钟</option><option value="60">60 分钟</option></select></div>
 <small>默认项目只读，只有当条消息的主控可显式获准写入；协作者保持项目只读。同项目写任务独占至本轮结束，同厂商调用排队；停止不会撤回文件修改。Codex 使用原生沙箱（项目外读取、临时目录依其规则）；其他客户端限制项目写入、已知其它 CLI 入口与凭证目录，但仍可使用自身运行目录及临时空间，普通外部读取和网络仍可能可用。不是企业级数据隔离。</small></div>`,btn('close','取消')+btn('apply','保存设置','','primary'))
 $('#limit').value=String(parallelLimit())
 $('#minutes').value=String(db.minutes||5);$('#policy').value=db.policy||'wait'
 $('#directory').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('[data-do=checkPath]').click()}}
 $('#path').onchange=()=>chooseLibrary($('#path').value)
 setLibrary()
}
function setLibrary(){
 $('#path').value=libraryPath
 $('#pathError').textContent='';$('#manual').hidden=true;$('#directory').value=''
 $('#sheetBottom .primary').disabled=false
 $('#pathText').textContent=libraryPath||'各自使用独立的对话文件夹。选择项目后，已添加的伙伴共用同一目录。'
 $('#notes').value=editNotes.get(libraryPath)??contextFor(libraryPath)
}
function chooseLibrary(path){
 if(!sheet.open||!$('#path'))return
 editNotes.set(libraryPath,$('#notes').value)
 if(![...$('#path').options].some(x=>x.value===path))$('#path').add(new Option(short(path),path))
 libraryPath=path;setLibrary()
}
function historyPanel(work=false){
 if(work){
   show('任务进度','<div id="taskList"></div>')
   paintTasks()
   return
 }
 const entries=db.chats.filter(x=>ids.includes(x.lead)&&x.rows.length).sort(byTime)
 const paint=()=>{
   const term=$('#filter').value.toLowerCase().trim()
   $('#list').innerHTML=entries.flatMap(c=>{
     const row=term?[...c.rows].reverse().find(x=>x.body.toLowerCase().includes(term)):null
     if(term&&!row&&!nameOf(c.lead).toLowerCase().includes(term)&&!short(c.project).toLowerCase().includes(term))return []
     return [btn('recent',avatar(c.lead)+'<span>'+nameOf(c.lead)+' · '+safe(short(c.project))+'<small>'+safe(brief(row?.body||c.rows.at(-1)?.body))+'</small></span>'+icon('right',15),c.id+'|'+(row?.id||''),'result')]
   }).join('')||'<p class="muted">没有匹配的记录</p>'
 }
 show('历史记录','<input id="filter" type="search" placeholder="搜索消息、伙伴或项目" aria-label="搜索历史"><div id="list"></div>')
 $('#filter').oninput=paint;$('#filter').focus();paint()
}
function inspect(c){
 show('当前项目改动','<p id="changes">正在读取 Git 状态…</p>',btn('folder','打开文件夹')+btn('close','完成','','primary'))
 bridge({op:'inspect',thread:c.id,project:c.project})
}
function showChanges(m){
 if(!$('#changes'))return
 $('#sheetBody').innerHTML=`<small>${safe(m.path)}</small><pre>${safe(m.text)}</pre><small>包含尚未提交的所有改动，含本轮前已有的内容。不会自动合并、回滚或提交。</small>`
}
function details(c){
 show(nameOf(c.lead)+' · 对话选项',`<div class="choices">${btn('settings',icon('settings')+'上下文与协作设置')}${btn('inspect',icon('folder')+'查看项目改动')}${btn('progress',icon('clock')+'任务进度')}${btn('history',icon('search')+'查找历史消息')}${btn('cut',icon('write')+'从这里隔开上下文')}</div><small>隔开后保留消息和共享说明，后续请求不再引用之前的私聊。</small><div class="deleteMember">${btn('removeMember','删除伙伴',c.lead)}<small>${memberBusy(c.lead)?'任务结束后可删除':'保留本机聊天记录'}</small></div>`)
 $('[data-do="cut"]').disabled=!c.rows.slice(c.cuts?.at(-1)||0).some(x=>x.by==='me')
}
let apiBillingPrompt=null,manualQuotaPrompt=null
function approvalsOf(requirements){return requirements.map(x=>({agent:x.agent,epoch:x.epoch,mode:x.mode||'api'})).sort((a,b)=>a.agent.localeCompare(b.agent))}
function billingApprovalPanel(c,requirements,request){
 const shown=approvalsOf(requirements)
 apiBillingPrompt={chat:c.id,text:box.value,shown,...request}
 const providers=shown.map(x=>`<li>${avatar(x.agent)}<b>${safe(nameOf(x.agent))}</b><span>${x.mode==='unknown'?'计费未核实':'API 计费'}</span></li>`).join('')
 show('确认本轮计费',`<div class="policyDialog"><p>以下成员没有已确认的可用套餐额度。本轮可能产生费用（包括协作及续接）。</p><ul class="apiBillingList">${providers}</ul><label class="policyCheck"><input type="checkbox" id="apiBillingAgree"><span>我已核对所列账号及计费方式，同意本轮可能产生的费用。</span></label><small>API 按轮确认；未核实计费的确认仅限本轮；换任务、刷新或换模型须重新确认。不会主动切换计费方式，也不代表账号已验真。</small></div>`,btn('close','取消')+btn('apiBillingConfirm','确认本轮潜在费用','','primary'))
 const ask=$('#apiBillingAgree'),confirm=$('[data-do=apiBillingConfirm]');confirm.disabled=true;ask.onchange=()=>{confirm.disabled=!ask.checked}
}
function mergeBillingApprovals(prior,shown){return [...new Map([...(Array.isArray(prior)?prior:[]),...shown].map(x=>[x.agent,x])).values()]}
function submitBox(){
 if(go.disabled)return
 const c=current(),input=box.value;if(!c)return
 if(!c.followup&&!/^\/usage$/i.test(input.trim())&&typeof apiBillingRequirements==='function'){
   const r=buildRound(c,input)
   if(!quotaGate(c.lead,r.profiles[c.lead]).blocked){
     const needs=apiBillingRequirements(c,r)
     if(needs.length){billingApprovalPanel(c,needs,{kind:'send'});return}
   }
 }
 submit(input)
}
let uncertainWriteReview=null
function retryWithBilling(c,row,replacement=null,latest=false,portableOnly=false,writeReviewed=false){
 if(row&&writeRetryNeedsReview(c,row)&&!writeReviewed){
   uncertainWriteReview={chat:c.id,row:row.id,replacement,latest,portableOnly}
   show('上次写入结果未确认','<p>命令可能已经改过文件或产生外部影响。请先核对已有产物或打开项目，确认再次执行不会覆盖、重复修改。</p><label class="policyCheck"><input type="checkbox" id="writeReviewChecked"><span>已核对实际产物，明确同意重新执行本步骤。</span></label>',btn('inspect','查看项目改动')+btn('close','取消')+btn('confirmWriteRetry','确认重试',row.id,'primary'))
   const confirm=$('[data-do=confirmWriteRetry]'),ack=$('#writeReviewChecked');confirm.disabled=true;ack.onchange=()=>confirm.disabled=!ack.checked
   return
 }
 if(!row||isDraining(row.turn)||runs.has(row.turn)){toast('请先等旧进程退出。');return}
 const needs=typeof apiRetryRequirements==='function'?apiRetryRequirements(c,row,replacement,latest):[]
 if(needs.length){billingApprovalPanel(c,needs,{kind:'retry',rowId:row.id,replacement,latest,portableOnly,writeReviewed});return}
 retry(row.id,replacement,latest,false,[],portableOnly,writeReviewed)
}
function confirmBilling(c){
 const p=apiBillingPrompt
 if(!p||p.chat!==c?.id||!$('#apiBillingAgree')?.checked){sheet.close();apiBillingPrompt=null;toast('未确认 API 费用，未发出请求。');return}
 if(p.kind==='send'){
   if(box.value!==p.text){sheet.close();apiBillingPrompt=null;toast('本条消息已变化，请重新确认费用。');return}
   const r=buildRound(c,box.value),needs=apiBillingRequirements(c,r)
   if(quotaGate(c.lead,r.profiles[c.lead]).blocked){sheet.close();apiBillingPrompt=null;submitBox();return}
   if(JSON.stringify(approvalsOf(needs))!==JSON.stringify(p.shown)){sheet.close();apiBillingPrompt=null;toast('已知计费范围发生变化，请重新发送并确认。');return}
   c.apiConsent=mergeBillingApprovals(c.apiConsent,p.shown);if(typeof rememberSessionBillingChecks==='function')rememberSessionBillingChecks(p.shown);save();sheet.close();apiBillingPrompt=null;submitBox();return
 }
 const row=c.rows.find(x=>x.id===p.rowId),needs=row?apiRetryRequirements(c,row,p.replacement,p.latest):[]
 if(!row||isDraining(row.turn)||runs.has(row.turn)||JSON.stringify(approvalsOf(needs))!==JSON.stringify(p.shown)){sheet.close();apiBillingPrompt=null;toast('任务或计费状态已变化，未发出请求；请重新检查。');return}
 if(typeof rememberSessionBillingChecks==='function')rememberSessionBillingChecks(p.shown);sheet.close();apiBillingPrompt=null;retry(row.id,p.replacement,p.latest,false,p.shown,!!p.portableOnly,p.writeReviewed===true)
}
function manualQuotaPanel(c,row){
 const eligible=row&&manualQuotaEligibility(c,row,false)
 if(!eligible?.allowed||isDraining(row.turn)||runs.has(row.turn)){toast('当前不能人工恢复；请刷新额度并核对任务状态。');return}
 const api=eligible.mode==='api'
 const needsWriteReview=writeRetryNeedsReview(c,row)
 manualQuotaPrompt={chat:c.id,row:row.id,agent:eligible.agent,mode:eligible.mode,epoch:typeof knownApiBilling==='function'?knownApiBilling(eligible.agent)?.epoch:null,needsWriteReview}
 show('人工核对后恢复',`<div class="policyDialog"><p><b>${safe(nameOf(eligible.agent))}</b> 的额度查询未取得可验证余额，且没有明确冻结的 0% 窗口。只有本人到该厂商官方账户/CLI 确认后才能继续。</p><small>${safe(eligible.message||'余额未知，尚未验真。')}</small><label class="policyCheck"><input type="checkbox" id="manualQuotaBalance"><span>我已在厂商官方渠道核对，当前账户或可用额度确实可用。</span></label><label class="policyCheck"><input type="checkbox" id="manualQuotaBilling"><span>${api?'我已核对该 CLI 使用 API 计费，明确同意本次可能产生 API 费用。':'我已核对该 CLI 当前账号和实际计费方式，确认愿意承担本次消耗，不会误用另付费 API。'}</span></label>${needsWriteReview?'<label class="policyCheck"><input type="checkbox" id="manualWriteReviewed"><span>已核对已有产物并同意重新执行写任务。</span></label>':''}<small>仅按原任务设置重试这一步一次，不清除其他额度挂起，不把余额标为已验真，也不会自动重试或主动切换计费来源。实际 CLI 可能消耗额度或计费。${api?'这是 API 计费，不是已核验的套餐额度。':''}</small></div>`,btn('close','取消')+btn('manualQuotaConfirm','我已核对并同意本次手动重试',row.id,'primary'))
 const refresh=()=>{$('[data-do=manualQuotaConfirm]').disabled=!$('#manualQuotaBalance').checked||!$('#manualQuotaBilling').checked||(needsWriteReview&&!$('#manualWriteReviewed')?.checked)}
 $('#manualQuotaBalance').onchange=refresh;$('#manualQuotaBilling').onchange=refresh;if(needsWriteReview)$('#manualWriteReviewed').onchange=refresh;refresh()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]');if(!b||b.disabled||!loaded)return
 const c=current(),id=b.dataset.id,row=c?.rows.find(x=>x.id===id)
 switch(b.dataset.do){
 case 'quota':refreshQuota(id);break
 case 'checkQuota':inspector(id);refreshQuota(id);break
 case 'allQuota':refreshQuota();break
 case 'creditPage':bridge({op:'creditPage'});break
 case 'profile':inspector(id);break
 case 'saveProfile':commitProfile(id);break
 case 'roles':rolePanel();break
 case 'saveRoles':applyRoles();break
 case 'contact':openLead(id);break
 case 'jump':
 case 'recent':{
    const [key,msg]=id.split('|')
    const target=db.chats.find(x=>x.id===key);if(!target)break
    sheet.close();activate(target);locateHistoryRow(target,msg)
    break
 }
 case 'historyOlder':navigateHistory('older');break
 case 'historyNewer':navigateHistory('newer');break
 case 'historyLatest':navigateHistory('latest');break
 case 'attach':attachFiles();break
 case 'excerpt':{
   const f=id?row?.route?.attachment:c.attachment
   if(f?.text)show(f.name,'<div class="text">'+safe(f.text)+'</div>')
   break
 }
 case 'detach':
   if(c.attachment?.image)bridge({op:'discardImage',thread:c.id,key:c.attachment.image})
   delete c.attachment;delete c.apiConsent;save();updateBox();box.focus();break
 case 'access':accessPanel();break
 case 'applyAuthorization':applyAuthorization();break
 case 'applyAuthorizationRoles':applyAuthorization('roles');break
 case 'removeRecipient':removeRecipient(id);break
 case 'follow':
   if(runs.has(id)){c.followup=id;save();updateBox();box.focus()}
   break
 case 'cancelFollow':delete c.followup;save();updateBox();box.focus();break
 case 'halt':{
   const [thread,turn]=id.split('|'),target=db.chats.find(t=>t.id===thread)
   if(target&&turn)stopTurn(target,turn)
   break
 }
 case 'go':submitBox();break
 case 'scan':scanAgain();break
 case 'add':chooseProvider();break
 case 'pickProvider':
   if(addMember(id)){sheet.close();box.focus();$('.person.selected')?.scrollIntoView({block:'nearest'})}
   break
 case 'removeMember':
   if(memberBusy(id)){sheet.close();toast('伙伴正在工作，任务结束后即可删除。');break}
   if(removeMember(id)){sheet.close();toast('已从伙伴列表删除，聊天记录留在本机。')}
   break
 case 'settings':settings();break
 case 'details':details(c);break
 case 'history':historyPanel();break
 case 'progress':historyPanel(true);break
 case 'manual':{
   const panel=$('#manual');panel.hidden=!panel.hidden
   $('#sheetBottom .primary').disabled=!panel.hidden
   $('#pathError').textContent=''
   if(!panel.hidden)$('#directory').focus()
   break
 }
 case 'checkPath':bridge({op:'checkPath',path:$('#directory').value.trim()});break
 case 'select':bridge({op:'select',thread:c.id});break
 case 'apply':applySettings(libraryPath,$('#notes').value,$('#policy').value,Number($('#minutes').value),Number($('#limit').value));sheet.close();box.focus();toast('设置已保存');break
 case 'close':sheet.close();break
 case 'cut':separate();sheet.close();box.focus();break
 case 'inspect':inspect(c);break
 case 'folder':bridge({op:'folder',thread:c.id,...(c.project?{project:c.project}:{})});break
 case 'copy':bridge({op:'copy',text:row.body});toast('已复制回复');break
 case 'passes':c.single=!c.single;delete c.apiConsent;save();updateBox();box.focus();break
 case 'order':c.order=buildRound(c,box.value).serial?'parallel':'serial';delete c.apiConsent;save();updateBox();box.focus();break
 case 'archive':archiveTurn(id);break
 case 'interim':interim(id);break
 case 'confirmWriteRetry':{
   const p=uncertainWriteReview
   if(!p||!row||p.chat!==c.id||p.row!==row.id||!$('#writeReviewChecked')?.checked||isDraining(row.turn)||runs.has(row.turn)){sheet.close();uncertainWriteReview=null;toast('写入核对或任务状态发生变化，未发出请求。');break}
   sheet.close();uncertainWriteReview=null;retryWithBilling(c,row,p.replacement,p.latest,p.portableOnly,true);break
 }
 case 'apiBillingConfirm':confirmBilling(c);break
 case 'manualQuota':manualQuotaPanel(c,row);break
 case 'manualQuotaConfirm':{
   const eligible=row&&manualQuotaEligibility(c,row,false),p=manualQuotaPrompt,epoch=eligible&&typeof knownApiBilling==='function'?knownApiBilling(eligible.agent)?.epoch:null
   if(!row||!p||p.chat!==c.id||p.row!==row.id||!$('#manualQuotaBalance')?.checked||!$('#manualQuotaBilling')?.checked||!eligible?.allowed||p.agent!==eligible.agent||p.mode!==eligible.mode||p.epoch!==epoch||(writeRetryNeedsReview(c,row)&&!$('#manualWriteReviewed')?.checked)){sheet.close();manualQuotaPrompt=null;toast('人工恢复或计费条件已变化，未发出任何请求。');break}
   const reviewed=$('#manualWriteReviewed')?.checked===true;sheet.close();manualQuotaPrompt=null;retry(row.id,null,false,true,[],false,reviewed);break
 }
 case 'portableRetry':
   if(row&&!isDraining(row.turn))show('原生会话未确认','<p>没有取得匹配的原生续接回执，不会自动重发。你可以改用便携上下文重新尝试本步骤。</p>'+(!row.readOnly?'<small>上次可能已经写入文件。请先查看已有改动；重试不会撤销旧操作。</small>':''),btn('close','取消')+(!row.readOnly?btn('inspect','查看项目改动'):'')+btn('confirmPortable','改用便携上下文重试',id,'primary'));break
 case 'confirmPortable':
   if(row&&!isDraining(row.turn)){sheet.close();retryWithBilling(c,row,null,false,true)}break
 case 'retry':
   if(!row||isDraining(row.turn)){toast('正在停止，请等实际进程退出后再试');break}
   if(retryProfileChanged(c,row)){
     show('重试 · '+nameOf(row.by),'<p>至少一位未完成的参与伙伴的模型或思考设置已变更。'+(row.readOnly?'':'上次可能已写入文件，停止不会撤销；请先核对已有产物。')+'</p><small>沿用原设置只重试必要的失败链路；选择新设置会更新未完成步骤的模型请求。不会修改全局配置。</small>',btn('resume','沿用原设置',id)+btn('latest','用新设置重试',id,'primary'))
   }else retryWithBilling(c,row)
   break
 case 'latest':if(row&&!isDraining(row.turn)){sheet.close();retryWithBilling(c,row,null,true)}else toast('请等旧进程退出');break
 case 'resume':if(row&&!isDraining(row.turn)){sheet.close();retryWithBilling(c,row)}else toast('请等旧进程退出');break
 case 'swap':show('接替 '+nameOf(row.by),'<p>只交接原任务和本轮所需说明。其他伙伴的成功回复会保留。</p><div class="choices">'+replacements(c,row).map(x=>btn('replace',avatar(x)+nameOf(x),id+'|'+x)).join('')+'</div>');break
 case 'replace':{const [rid,replacement]=id.split('|'),target=c.rows.find(x=>x.id===rid);sheet.close();retryWithBilling(c,target,replacement);break}
 case 'mention':if(ids.length<2){chooseProvider();break}if(menu.hidden){box.focus();queryStart=-1;showPicker()}else hidePicker();break
 case 'pick':selectRecipient(id);break
 }
})
document.addEventListener('keydown',e=>{
 if(e.metaKey&&e.key.toLowerCase()==='f'&&!sheet.open){e.preventDefault();historyPanel()}
})
setInterval(()=>document.querySelectorAll('[data-ts]').forEach(node=>node.textContent=Math.floor((Date.now()-Number(node.dataset.ts))/1000)+' 秒'),1000)
setInterval(()=>{
 for(const button of document.querySelectorAll('.usageLine'))button.textContent=quotaSummary(button.dataset.id)
 const panel=$('.profileForm')
 if(panel&&sheet.open&&expired(quotas.get(panel.dataset.profile)))$('#metrics').innerHTML=metricsFor(panel.dataset.profile)
},15000)
bridge({op:'load'})

function scanAgain(){
 if(!discovering){discovering=true;bridge({op:'scan'})}
 refreshChoices()
}
function chooseProvider(){
 show('添加伙伴','<div class="scanIntro"><span id="scanText" role="status"></span>'+btn('scan','重新扫描','','scanAgain')+'</div><div id="providers"></div>')
 scanAgain()
}
function refreshChoices(){
 if(!sheet.open||!$('#providers'))return
 const found=adapters.filter(id=>localEntries?.[id])
 $('.scanAgain').disabled=discovering
 $('#scanText').textContent=discovering?'正在扫描这台 Mac…':'发现 '+found.length+' 个 CLI，账号需单独核实'
 $('#providers').innerHTML=discovering?'<div class="looking">'+spinner+' 正在查找终端命令</div>':found.length?found.map(id=>{
   const added=ids.includes(id)
   return `<button class="provider" data-do="pickProvider" data-id="${id}" title="${safe(localEntries[id])}" ${added?'disabled':''}>${avatar(id)}<span><strong>${nameOf(id)}</strong><small>${added?'已添加':vendor[id]+' · 账号未核实'}</small></span>${added?icon('check',16):icon('plus',16)}</button>`
 }).join(''):'<div class="looking">暂未找到支持的命令，请确认本机已安装对应 CLI，再重新扫描。</div>'
}
