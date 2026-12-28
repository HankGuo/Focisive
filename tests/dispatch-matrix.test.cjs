'use strict'
// Real chat.js + mail-receipt.js, deterministic in-process replacement for the
// WebKit transport only. No account, native executable or external endpoint.
const test=require('node:test'), a=require('node:assert/strict'), vm=require('node:vm')
const fs=require('node:fs'), path=require('node:path'), {webcrypto}=require('node:crypto')
const sources=['mail-receipt.js','chat.js'].map(file=>new vm.Script(
  fs.readFileSync(path.join(__dirname,'../candidate/src',file),'utf8'),{filename:file}))
const agents=['codex','agy','kimi','mcode','claude','codebuddy']
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const copy=value=>JSON.parse(JSON.stringify(value))
function desk(state={},snapshot=false){
  const calls=[],other=[],saves=[],alerts=[]
  const postMessage=m=>{
    if(m.op==='save'){if(snapshot)saves.push(copy(m.state));return}
    ;(m.op==='run'?calls:other).push(m)
  }
  const box=vm.createContext({window:{webkit:{messageHandlers:{desk:{postMessage}}}},
    crypto:webcrypto,render(){},beginTurn(){},toast:s=>alerts.push(s)})
  sources.forEach(script=>script.runInContext(box))
  const api=vm.runInContext('({current,submit,buildRound,stopTurn,openLead,separate,applySettings,active,pending,waiting,runs,writeLeases,receive:window.receive,retry,interim,replacements,archiveTurn,setProfile,strengths,removeMember,addMember,profile})',box)
  api.receive({op:'init',waitForExit:true,state:{members:[...agents],...state}})
  const answer=async(i,text='OK',reason='',extra={})=>{
    const call=calls.at(i)
    a.ok(call,'missing dispatch '+i)
    api.receive({op:'result',id:call.id,ok:!reason,started:true,text,reason,...extra})
    await tick()
  }
  function invite(...targets){
    Object.assign(api.current(),{recipients:targets,shareRound:true,shareRoster:targets})
  }
  function idle(){
    a.deepEqual([api.active.size,api.pending.size,api.waiting.length,api.runs.size,api.writeLeases.size],[0,0,0,0,0])
  }
  return {...api,calls,saves,other,alerts,answer,invite,idle}
}
const handoff=(call,to,task)=>'[[FOCISIVE_HANDOFF:'+call.id+']]\n'+JSON.stringify({to,task})+'\n[[/FOCISIVE_HANDOFF]]'
const primary=(state,kind)=>state.chats[0].rows.find(x=>x.kind===kind&&!x.obsolete)
const checkpoint=(d,predicate)=>{
  const state=d.saves.find(s=>predicate(s))
  a.ok(state,'no matching durable state')
  const restored=desk(copy(state),true)
  a.equal(restored.calls.length,0,'restart must not auto-run')
  return restored
}
test('a quota command in follow-up mode never becomes another model prompt',async()=>{
  const d=desk(),c=d.current()
  const task=d.submit('review')
  c.followup=c.rows[0].turn
  await d.submit(' /USAGE ')
  a.equal(c.rows[0].notes?.length||0,0)
  await d.answer(0)
  a.equal(d.calls.length,1)
  a.equal(d.other.filter(m=>m.op==='quota').length,1)
  await task;d.idle()
})
test('partial summary cannot replay a failed write, including while the process drains',async()=>{
  for(const stop of [true,false]){
    const d=desk(),c=d.current()
    d.invite('kimi');c.access='write'
    const p=d.submit('update')
    await d.answer(0)
    const row=c.rows.at(-1)
    a.equal(row.kind,'summary');a.equal(d.calls[1].readOnly,false)
    if(stop){
      d.stopTurn(c);d.interim(row.turn)
      a.equal(d.waiting.length,0);a.equal(d.runs.size,0)
      await d.answer(1,'late')
    }else await d.answer(1,'timeout','timeout')
    await p
    d.interim(row.turn);d.retry(row.id)
    a.equal(d.calls.length,2)
    const retry=d.retry(row.id,null,false,false,[],false,true)
    a.equal(d.calls.length,3);await d.answer(2);await retry;d.idle()
  }
})
test('restart at durable handoff boundaries resumes just the missing stage once',async()=>{
  for(const mode of ['plan','serial','summary','review','nextPass']){
    const d=desk({},true),c=d.current()
    d.invite('kimi','claude')
    if(mode==='serial')c.order='serial'
    const twoPass=['review','nextPass'].includes(mode)
    d.submit(mode==='plan'?'@Kimi @Claude 分工':twoPass?'讨论两轮':'review')
    if(mode==='plan')await d.answer(0,'@Kimi one\n@Claude two')
    else{
      await d.answer(0,'proof-1')
      if(mode!=='serial')await d.answer(1,'proof-2')
      if(mode==='nextPass')await d.answer(2,'reviewed')
    }
    const r=checkpoint(d,s=>{
      const rows=s.chats[0].rows,helpers=rows.filter(x=>x.kind==='help')
      if(mode==='plan')return primary(s,'plan')?.state==='ok'&&!helpers.length
      if(mode==='serial')return helpers[0]?.state==='ok'&&helpers[1]?.state==='blocked'
      if(mode==='nextPass')return primary(s,'review')?.state==='ok'&&helpers.length===2
      return helpers.length===2&&helpers.every(x=>x.state==='ok')&&!primary(s,'review')&&!primary(s,'summary')
    })
    const again=desk(copy(r.saves.at(-1)))
    const resumable=again.current().rows.filter(x=>x.state==='stopped'&&!x.obsolete)
    a.equal(resumable.length,1,mode)
    const step=again.retry(resumable[0].id)
    await tick()
    const expected={plan:['kimi','claude','codex'],serial:['claude','codex'],summary:['codex'],
      review:['codex','kimi','claude','codex'],nextPass:['kimi','claude','codex']}[mode]
    for(const [i,agent] of expected.entries()){
      a.equal(again.calls[i]?.agent,agent,mode)
      await again.answer(i)
    }
    await step;a.equal(again.calls.length,expected.length);again.idle()
    a.equal(again.current().rows.at(-1).kind,'summary')
  }
})
test('handoff cannot copy unshared user text, notes or attachment inside a longer task',async()=>{
  for(const raw of ['短口令','附注内的口令为红色','附件的说明']){
    const d=desk(),c=d.current()
    Object.assign(c,{collaborate:true,roster:['kimi'],attachment:{text:'附件的说明'}})
    d.submit('短口令')
    c.followup=c.rows[0].turn
    await d.submit('附注内的口令为红色')
    await d.answer(0,handoff(d.calls[0],'kimi','请检查「'+raw+'」是否合适'))
    a.equal(d.calls.length,1,raw);a.equal(c.rows.at(-1).state,'fail');d.idle()
  }
})
test('a replacement never inherits a pending child chain, its messages or native session',async()=>{
  const d=desk(),c=d.current()
  d.invite('kimi')
  Object.assign(c,{collaborate:true,roster:['agy','claude'],shareRoster:['kimi','agy']})
  const task=d.submit('investigate')
  await d.answer(0,handoff(d.calls[0],'claude','original private assignment'))
  await d.answer(1,'timeout','timeout')
  await task
  const parent=c.rows[1]
  a.equal(parent.state,'fail')
  a.deepEqual(Array.from(d.replacements(c,parent)),[])
  await d.retry(parent.id,'agy');a.equal(d.calls.length,2);d.idle()
})

function* permutations(items){
  if(!items.length){yield [];return}
  for(const item of items){
    for(const rest of permutations(items.filter(x=>x!==item)))yield [item,...rest]
  }
}
test('196608 authorization combinations: all leads × direct × delegate × share masks',()=>{
  const d=desk()
  let count=0
  for(const lead of agents){
    const peers=agents.filter(id=>id!==lead)
    const masks=Array.from({length:32},(_,m)=>peers.filter((_,i)=>m&(1<<i)))
    const c={lead,rows:[],collaborate:true,shareRound:true}
    for(const direct of masks)for(const allowed of masks)for(const shared of masks){
      Object.assign(c,{recipients:[lead,...direct,...direct],roster:[lead,...allowed,...allowed],shareRoster:[lead,...shared,...shared]})
      const r=d.buildRound(c,'inspect','turn')
      a.equal(r.targets.join(),direct.join())
      a.equal(r.allowed.join(),allowed.length?[lead,...allowed].join():'')
      a.equal(r.shareRoster.join(),shared.filter(x=>direct.includes(x)||allowed.includes(x)).join())
      a.equal(r.needsRecipientTask.join(),direct.filter(x=>!shared.includes(x)).join())
      a.equal(r.privacyIsolated,!!(direct.length||allowed.length))
      a.equal(r.writable,false)
      count++
    }
  }
  a.equal(count,196608)
})
test('720 completion orders of six simultaneous tasks: result identity and duplicate events',async()=>{
  let count=0
  for(const order of permutations(agents)){
    const d=desk({limit:6}),tasks=[],chats=[]
    for(const agent of agents){
      d.openLead(agent);chats.push(d.current());tasks.push(d.submit('inspect '+agent))
    }
    a.equal(d.active.size,6)
    for(const agent of order){
      const i=agents.indexOf(agent)
      await d.answer(i,'reply-'+agent)
      await d.answer(i,'duplicate','quota')
      a.equal(chats[i].rows.at(-1).body,'reply-'+agent)
    }
    a.equal(d.calls.length,6);d.idle();await Promise.all(tasks);count++
  }
  a.equal(count,720)
})
test('30 directed dynamic handoffs × shared/unshared × write/no write × five child outcomes',async()=>{
  let count=0
  for(const lead of agents)for(const child of agents.filter(id=>id!==lead))
    for(const share of [true,false])for(const write of [true,false])
      for(const reason of ['','quota','timeout','cli','session']){
        const d=desk()
        d.openLead(lead)
        const c=d.current()
        Object.assign(c,{access:write?'write':'read',collaborate:true,roster:[child],shareRound:share,
          shareRoster:[child],attachment:{text:'attachment-marker'}})
        const p=d.submit('private-message')
        a.equal(d.calls[0].readOnly,!write)
        await d.answer(0,handoff(d.calls[0],child,'inspect file'))
        const job=d.calls[1]
        a.equal(job.agent,child);a.ok(job.readOnly)
        for(const marker of ['private-message','attachment-marker'])a.equal(job.prompt.includes(marker),share)
        await d.answer(1,'child-result',reason)
        if(!reason){
          a.equal(d.calls[2].agent,lead);a.equal(d.calls[2].readOnly,!write)
          a.match(d.calls[2].prompt,/child-result/)
          await d.answer(2,'final')
          a.equal(c.rows[1].body,'final')
        }else{
          a.equal(d.calls.length,2)
          a.equal(c.rows[1].state,reason==='quota'?'paused':'fail')
        }
        d.idle();await p;count++
      }
  a.equal(count,600)
})
test('all ordered lead + two helpers × serial/parallel × wait/draft × 16 outcome pairs',async()=>{
  const states=['','quota','timeout','cli']
  let count=0
  for(const lead of agents)for(const x of agents.filter(v=>v!==lead))for(const y of agents.filter(v=>v!==lead&&v!==x))
    for(const serial of [true,false])for(const policy of ['wait','draft'])
      for(const first of states)for(const second of states){
        const d=desk({policy})
        d.openLead(lead);d.invite(x,y)
        const c=d.current()
        Object.assign(c,{order:serial?'serial':'parallel',access:'write'})
        const p=d.submit('check answers')
        a.equal(d.calls.length,serial?1:2)
        a.equal(d.calls[0].agent,x);a.ok(d.calls[0].readOnly)
        await d.answer(0,'X',first)
        const blocked=serial&&!!first
        if(!blocked){
          a.equal(d.calls[1].agent,y);a.ok(d.calls[1].readOnly)
          await d.answer(1,'Y',second)
        }else a.equal(c.rows[2].state,'blocked')
        const complete=!first&&!second
        const hasSummary=complete||(!blocked&&policy==='draft'&&(!first||!second))
        a.equal(d.calls.length,(blocked?1:2)+Number(hasSummary))
        if(hasSummary){
          a.equal(d.calls[2].agent,lead);a.equal(d.calls[2].readOnly,!complete)
          await d.answer(2,'final')
        }
        d.idle();await p;count++
      }
  a.equal(count,7680)
})
test('all adapters × write toggle × veto, model/effort/role and size boundaries',async()=>{
  for(const agent of agents){
    const d=desk();d.openLead(agent)
    for(const name of ['-x','bad model','x\nprompt','a'.repeat(129),'../model',null]){
      a.equal(d.setProfile(agent,name,''),false)
    }
    const model='m'.repeat(128),role='r'.repeat(240)
    for(const effort of ['',...d.strengths(agent,model)])a.equal(d.setProfile(agent,model,effort,role),true)
    for(const value of ['invalid',null,undefined,0,{}])a.equal(d.setProfile(agent,model,value),false)
    a.equal(d.setProfile(agent,model,'',role+'a'),false)
    await d.submit('z'.repeat(9001));await d.submit('  ');a.equal(d.calls.length,0)
    for(const grant of [false,true])for(const veto of ['','只读','do not modify']){
      d.current().access=grant?'write':'read'
      const p=d.submit(veto||'a'.repeat(9000))
      a.equal(d.calls.at(-1).readOnly,!grant||!!veto)
      a.equal(d.calls.at(-1).model,model)
      a.ok(d.calls.at(-1).prompt.includes(role))
      await d.answer(-1);await p;d.idle()
    }
  }
})

test('all 64 membership subsets × all six lead choices: missing, repeated and unknown members',()=>{
  let count=0
  for(let mask=0;mask<64;mask++){
    const members=agents.filter((_,i)=>mask&(1<<i))
    const d=desk({members:[...members,'unknown',...members]})
    a.equal(d.current()?.lead,members[0])
    for(const lead of agents){
      const r=d.buildRound({lead,rows:[],recipients:agents,collaborate:true,roster:agents,shareRound:true,shareRoster:agents},'read')
      a.equal(r.targets.join(),members.filter(x=>x!==lead).join())
      a.equal(r.unresolved.length,agents.filter(x=>x!==lead&&!members.includes(x)).length)
      a.equal(r.shareRoster.join(),r.targets.join());count++
    }
  }
  a.equal(count,384)
})
test('all 720 lead and helper dispatch orders: per-task cap and serial dependency order',async()=>{
  let count=0
  for(const [lead,...rest] of permutations(agents)){
    for(const serial of [true,false]){
      const d=desk({limit:6})
      d.openLead(lead);d.invite(...rest);d.current().order=serial?'serial':'parallel'
      const p=d.submit('inspect')
      for(const [i,who] of rest.entries()){
        a.equal(d.active.size,Math.min(serial?1:3,5-i))
        a.equal(d.calls[i].agent,who)
        if(i)a.equal(d.calls[i].prompt.includes('evidence-'+(i-1)),serial)
        await d.answer(i,'evidence-'+i)
      }
      a.equal(d.calls[5].agent,lead)
      for(let i=0;i<5;i++)a.ok(d.calls[5].prompt.includes('evidence-'+i))
      await d.answer(5);d.idle();await p;count++
    }
  }
  a.equal(count,1440)
})
test('all parallel limits × targeted cancellations, delayed exits and slot reuse',async()=>{
  for(const limit of [3,4,6])for(const victim of agents){
    const d=desk({limit}),chats=[],jobs=[]
    for(const agent of agents){
      d.openLead(agent);chats.push(d.current());jobs.push(d.submit('request '+agent))
    }
    a.equal(d.active.size,limit)
    const i=agents.indexOf(victim),c=chats[i],row=c.rows[1]
    d.stopTurn(c);d.stopTurn(c)
    a.equal(d.other.filter(m=>m.op==='stop').length,Number(i<limit))
    a.equal(row.state,'stopped')
    if(i<limit){
      d.retry(row.id);a.equal(d.calls.length,limit)
      await d.answer(i,'stale')
      a.equal(row.state,'stopped')
    }
    const visited=new Set()
    while(d.active.size){
      a.ok(d.active.size<=limit)
      const key=d.active.keys().next().value
      a.ok(!visited.has(key));visited.add(key)
      await d.answer(d.calls.findIndex(x=>x.id===key))
    }
    d.idle();await Promise.all(jobs)
    a.equal(chats.filter(c=>c.rows[1].state==='ok').length,5)
  }
})
test('24-turn ceiling, duplicate coalescing, queue drain and next submission',async()=>{
  const d=desk(),c=d.current()
  const jobs=Array.from({length:24},(_,i)=>d.submit('inspect '+i))
  a.equal(d.runs.size,24);a.equal(d.waiting.length,23)
  await d.submit('over capacity');a.equal(c.rows.length,48)
  for(const row of c.rows.filter(x=>x.kind==='user'))d.stopTurn(c,row.turn)
  await d.answer(0);d.idle();await Promise.all(jobs)
  const next=d.submit('next')
  await d.submit('next');a.equal(d.calls.length,2)
  await d.answer(1);await next;d.idle()
})
test('project conflicts: 4 read/write pairs × equal, nested, sibling, case and Unicode paths',async()=>{
  const pairs=[['/work/A','/work/A',true],['/work/A','/work/A/sub',true],
    ['/work/A/sub','/work/A',true],['/work/A','/work/AA',false],
    ['/work/A','/work/a',true],['/work/é','/work/e\u0301',true]]
  for(const [p,q,overlap] of pairs)for(const one of [false,true])for(const two of [false,true]){
    const d=desk()
    d.openLead('codex',p);if(one)d.current().access='write'
    const x=d.submit('one')
    d.openLead('kimi',q);if(two)d.current().access='write'
    const y=d.submit('two')
    a.equal(d.calls.length,overlap&&(one||two)?1:2)
    await d.answer(0);await d.answer(1);d.idle();await Promise.all([x,y])
  }
})
test('quota pause + retry only the missing helper, replacing a read-only interim exactly once',async()=>{
  for(const policy of ['draft','wait']){
    const d=desk({policy});d.invite('kimi','claude')
    const c=d.current();c.access='write'
    const p=d.submit('review')
    await d.answer(0,'first');await d.answer(1,'quota','quota')
    const interim=policy==='wait'?d.interim(c.rows[0].turn):null
    a.equal(d.calls[2].readOnly,true);await d.answer(2,'incomplete');await Promise.all([p,interim])
    await d.interim(c.rows[0].turn);a.equal(d.calls.length,3)
    const retry=d.retry(c.rows[2].id)
    a.equal(d.calls[3].agent,'claude');await d.answer(3,'second')
    a.equal(d.calls[4].readOnly,false);await d.answer(4,'complete')
    await retry;d.idle()
    a.equal(c.rows.filter(r=>r.kind==='summary'&&!r.obsolete).length,1)
  }
})
test('a direct replacement with its own share grant is allowed before any child exists',async()=>{
  const d=desk(),c=d.current()
  d.invite('kimi')
  Object.assign(c,{collaborate:true,roster:['agy','claude'],shareRoster:['kimi','agy']})
  const p=d.submit('review')
  await d.answer(0,'failed','cli');await p
  a.deepEqual(Array.from(d.replacements(c,c.rows[1])),['agy'])
  const retry=d.retry(c.rows[1].id,'agy')
  a.equal(d.calls[1].agent,'agy');a.ok(d.calls[1].readOnly)
  await d.answer(1);await d.answer(2);await retry;d.idle()
})
test('multi-pass review failure never turns into a premature summary',async()=>{
  for(const passes of [2,3]){
    const d=desk();d.invite('kimi','claude')
    const c=d.current();c.access='write'
    const p=d.submit('讨论'+passes+'轮')
    await d.answer(0);await d.answer(1);await d.answer(2,'timeout','timeout');await p
    const review=c.rows.at(-1)
    a.equal(review.kind,'review')
    await d.interim(review.turn);a.equal(d.calls.length,3)
    const resumed=d.retry(review.id)
    for(let i=3;i<=3*passes;i++){
      a.equal(d.calls[i].readOnly,i!==3*passes)
      await d.answer(i)
    }
    await resumed;d.idle()
    a.equal(c.rows.filter(x=>x.kind==='summary').length,1)
    a.equal(c.rows.at(-1).pass,passes)
  }
})

test('every lead × optional image × direct × delegation: originals stay in Codex solo',async()=>{
  for(const lead of agents)for(const image of [true,false])for(const direct of [true,false])for(const dynamic of [true,false]){
    const d=desk();d.openLead(lead)
    const peer=agents.find(id=>id!==lead)
    if(direct)d.invite(peer)
    if(dynamic)Object.assign(d.current(),{collaborate:true,roster:[peer]})
    d.current().attachment=image?{image:'fixture.png'}:{text:'example'}
    const p=d.submit('describe')
    if(image&&(lead!=='codex'||direct||dynamic)){
      a.equal(d.calls.length,0)
      a.equal(d.current().attachment.image,'fixture.png')
    }else{
      a.equal(d.calls[0].image,image?'fixture.png':undefined)
      await d.answer(0)
      if(direct)await d.answer(1)
    }
    await p;d.idle()
  }
})
test('advisory quota snapshots, stale reports, coalescing and no surprise retry',async()=>{
  for(const id of agents){
    const d=desk()
    d.openLead(id)
    await d.submit('/usage')
    await d.submit('/usage')
    a.equal(d.calls.length,0)
    const query=d.other.filter(x=>x.op==='quota')
    a.equal(query.length,id==='codebuddy'?0:1)
    const p=d.submit('question')
    if(query.length){
      const m={...query[0],report:{rows:[{name:'5h',left:0}]}}
      d.receive({...m,id:'stale'})
      a.equal(d.calls.length,0)
      d.receive(m)
    }
    a.equal(d.calls.length,1)
    await d.answer(0,'busy','quota')
    await p;d.idle()
    a.equal(d.current().rows.at(-1).state,'paused')
    await d.submit('/usage')
    if(query.length)d.receive({...d.other.at(-1),report:{rows:[{name:'5h',left:100}]}})
    a.equal(d.calls.length,1);a.equal(d.current().rows.at(-1).state,'paused')
  }
})
test('revoked queued grant never reaches the CLI and cannot disturb the original job',async()=>{
  const d=desk(),c=d.current(),one=d.submit('one')
  c.access='write'
  const two=d.submit('two')
  c.followup=c.rows[2].turn
  await d.submit('只读，禁止写入')
  a.equal(c.rows[2].route.writable,false)
  a.equal(d.calls.length,1)
  await d.answer(0);await Promise.all([one,two])
  a.equal(d.calls.length,1);a.equal(c.rows[1].state,'ok');a.equal(c.rows[3].state,'fail');d.idle()
})
test('nested retry, nonce freshness, stale child result and depth limit',async()=>{
  const d=desk(),c=d.current()
  Object.assign(c,{collaborate:true,roster:agents})
  const p=d.submit('inspect scope')
  for(let i=0;i<4;i++){
    a.ok(d.calls[i].prompt.includes('FOCISIVE_HANDOFF:'))
    await d.answer(i,handoff(d.calls[i],agents[i+1],'inspect file '+i))
  }
  a.equal(d.calls[4].prompt.includes('FOCISIVE_HANDOFF:'),false)
  await d.answer(4,'failed','cli');await p
  const redo=d.retry(c.rows[1].id)
  a.equal(d.calls[5].agent,agents[4]);a.notEqual(d.calls[4].id,d.calls[5].id)
  await d.answer(4,'stale');a.equal(d.calls.length,6)
  for(let i=5;i<=9;i++)await d.answer(i,'proof-'+i)
  await redo;d.idle()
  a.equal(c.rows[1].state,'ok')
  a.ok(d.calls.slice(6).every(x=>!x.prompt.includes('stale')))
})
test('brand source, sidebar and fixture icon stay synchronized',()=>{
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file))
  const svg=read('assets/Focisive.svg').toString().trim().replace(/>\s+</g,'><')
  const mark=svg.replace('<svg ','<svg width="28" height="28" id="brandMark" ')
  a.ok(read('candidate/src/index.html').toString().includes(mark))
  a.ok(read('assets/Focisive.icns').equals(read('src/Desk.icns')))
  const png=read('assets/Focisive.png')
  a.equal(png.readUInt32BE(16),1024);a.equal(png.readUInt32BE(20),1024)
})

test('late summaries stay behind the context cut and old private chats never reach helpers',async()=>{
  const d=desk()
  const first=d.submit('private-marker')
  await d.answer(0,'private-answer');await first
  d.invite('kimi')
  const group=d.submit('first-task')
  a.doesNotMatch(d.calls[1].prompt,/private-/)
  d.separate()
  await d.answer(1,'helper-old')
  a.doesNotMatch(d.calls[2].prompt,/private-/)
  await d.answer(2,'summary-old');await group
  const next=d.submit('second-task')
  a.doesNotMatch(d.calls[3].prompt,/first-task|helper-old|summary-old|private-/)
  await d.answer(3);await next;d.idle()
})
test('same CLI queues two identical questions with different files and preserves original retry settings',async()=>{
  for(const latest of [true,false]){
    const d=desk(),c=d.current()
    d.setProfile('codex','model-a','low')
    c.attachment={text:'file-one'}
    const first=d.submit('review')
    d.setProfile('codex','model-b','high')
    c.attachment={text:'file-two'}
    const second=d.submit('review')
    a.equal(d.calls.length,1);a.equal(d.waiting.length,1)
    await d.answer(0,'429','quota');await first
    a.match(d.calls[1].prompt,/file-two/);a.doesNotMatch(d.calls[1].prompt,/file-one/)
    await d.answer(1,'second-answer');await second
    const retry=d.retry(c.rows[1].id,null,latest)
    a.equal(d.calls[2].model,latest?'model-b':'model-a')
    a.equal(d.calls[2].effort,latest?'high':'low')
    a.match(d.calls[2].prompt,/file-one/)
    a.doesNotMatch(d.calls[2].prompt,/file-two|second-answer/)
    await d.answer(2);await retry;d.idle()
  }
})
test('all 9 changes of global concurrency limit, no preemption or lost queued turns',async()=>{
  for(const start of [3,4,6])for(const target of [3,4,6]){
    const d=desk({limit:start}),jobs=[]
    for(const id of agents){d.openLead(id);jobs.push(d.submit('work'))}
    d.applySettings('','','wait',5,target)
    a.equal(d.active.size,Math.max(start,target))
    for(let i=0;i<6;i++){
      await d.answer(i)
      a.equal(d.active.size,Math.min(5-i,Math.max(start-i-1,target)))
    }
    a.equal(d.other.length,0)
    d.idle();await Promise.all(jobs)
  }
})
test('a queued writer has priority over a later reader while another project stays independent',async()=>{
  const d=desk({limit:6}),jobs=[]
  for(const [lead,project,access] of [['kimi','/a','read'],['codex','/a/sub','write'],['agy','/a','read'],['claude','/b','read']]){
    d.openLead(lead,project);d.current().access=access;jobs.push(d.submit('work'))
  }
  a.deepEqual(d.calls.map(x=>x.agent),['kimi','claude'])
  await d.answer(0);a.equal(d.calls[2].agent,'codex')
  await d.answer(2);a.equal(d.calls[3].agent,'agy')
  await d.answer(1);await d.answer(3);await Promise.all(jobs);d.idle()
})
