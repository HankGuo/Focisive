'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const Mail=require('../candidate/src/mail-receipt.js')
const parent={id:'p1',turn:'t1',by:'codex'}
const child={id:'child1',parentId:'p1',turn:'t1',by:'agy'}
const fresh=()=>Mail.create(child,parent,1)
const sent=()=>Mail.sent(fresh(),'native-child-1',1)
const stored=()=>Mail.reply(sent(),'native-child-1',1,'ok')
const submitted=()=>Mail.submit(stored(),'native-parent-1',1,true)
const acked=()=>Mail.ack(submitted(),'native-parent-1',1,true)
test('record anchored to one actual child row and parent turn, no second task',()=>{
 const m=fresh();assert.deepEqual(m,{v:1,id:child.id,parentId:parent.id,turn:'t1',from:'codex',to:'agy',sequence:1,generation:0,state:'queued',childKey:'',parentKey:''})
 assert.equal(Mail.isValid(JSON.parse(JSON.stringify(m))),true)
})
test('ordered sibling sequence survives JSON persistence',()=>{
 const m=Mail.create({...child,id:'child2'},parent,2);assert.equal(m.sequence,2);assert.equal(m.parentId,'p1')
})
test('cross-turn, self-message, missing/wrong parent and malformed ids rejected',()=>{
 for(const c of [
  {...child,turn:'t2'},{...child,by:'codex'},{...child,parentId:'p2'},
  {...child,id:parent.id},{...child,id:'bad id'},{...child,id:'__ x'}
 ])assert.equal(Mail.create(c,parent,1),null)
 assert.equal(Mail.create(child,parent,0),null)
 assert.equal(Mail.create(child,parent,-1),null)
 assert.equal(Mail.create(child,parent,1.1),null)
})
test('sent binds exact unique child attempt and does not mutate the queued object',()=>{
 const m=fresh(),out=Mail.sent(m,'k1',1);assert.equal(m.state,'queued');assert.equal(out.state,'sent');assert.equal(out.childKey,'k1');assert.equal(out.generation,1)
})
test('the same child invocation is idempotent; concurrent or skipped generations rejected',()=>{
 const m=sent();assert.strictEqual(Mail.sent(m,m.childKey,1),m);assert.strictEqual(Mail.sent(m,'k2',2),m);assert.strictEqual(Mail.sent(fresh(),'k2',2).state,'queued')
})
test('only a matching actual invocation can store the reply',()=>{
 const m=sent();assert.strictEqual(Mail.reply(m,'wrong',1,'ok'),m);assert.strictEqual(Mail.reply(m,m.childKey,2,'ok'),m)
 assert.strictEqual(Mail.reply(m,m.childKey,1,'fabricated'),m)
 assert.equal(Mail.reply(m,m.childKey,1,'ok').state,'stored')
})
test('reply storage is idempotent and not a parent submission or ack',()=>{
 const m=stored();assert.strictEqual(Mail.reply(m,m.childKey,1,'ok'),m);assert.strictEqual(Mail.ack(m,'parent',1,true),m);assert.equal(m.parentKey,'')
})
test('failed or paused or stopped child remains retryable with a strictly newer generation',()=>{
 for(const status of ['failed','paused','stopped']){
  const m=Mail.reply(sent(),'native-child-1',1,status);assert.equal(m.state,status)
  assert.strictEqual(Mail.sent(m,'native-child-1',2),m)
  assert.strictEqual(Mail.sent(m,'new',1),m)
  const n=Mail.sent(m,'new',2);assert.equal(n.state,'sent');assert.equal(n.generation,2)
  assert.strictEqual(Mail.reply(n,'native-child-1',1,'ok'),n)
 }
})
test('actual child result can be submitted only with explicit prompt inclusion proof',()=>{
 const m=stored();assert.strictEqual(Mail.submit(m,'p-run',1,false),m)
 assert.strictEqual(Mail.submit(m,'p-run',1,'true'),m);assert.strictEqual(Mail.submit(m,'p-run',2,true),m)
 assert.strictEqual(Mail.submit(m,m.childKey,1,true),m)
 assert.equal(Mail.submit(m,'p-run',1,true).state,'submitted')
})
test('pre-dispatch and failed child cannot be submitted',()=>{
 const failed=Mail.reply(sent(),'native-child-1',1,'failed')
 for(const m of [fresh(),sent(),failed]) assert.strictEqual(Mail.submit(m,'p-run',m.generation,true),m)
})
test('in-flight parent id must stay fixed and repeated submit never advances',()=>{
 const m=submitted();assert.strictEqual(Mail.submit(m,'native-parent-1',1,true),m)
 assert.strictEqual(Mail.submit(m,'native-parent-2',1,true),m);assert.equal(m.state,'submitted')
})
test('ack requires exact parent invocation and matching child generation, actual boolean success',()=>{
 const m=submitted();assert.strictEqual(Mail.ack(m,'native-parent-2',1,true),m)
 assert.strictEqual(Mail.ack(m,m.parentKey,2,true),m)
 assert.strictEqual(Mail.ack(m,m.parentKey,1,'ok'),m)
 assert.equal(Mail.ack(m,m.parentKey,1,true).state,'acknowledged')
})
test('successful parent return is idempotent and never downgraded by late failures',()=>{
 const m=acked();assert.strictEqual(Mail.ack(m,m.parentKey,1,true),m)
 assert.strictEqual(Mail.ack(m,m.parentKey,1,false),m);assert.strictEqual(Mail.recover(m),m)
 assert.strictEqual(Mail.sent(m,'unexpected-child',2),m)
})
test('failed parent leaves child result stored, can transfer same result on retry',()=>{
 const m=submitted(),n=Mail.ack(m,m.parentKey,1,false)
 assert.equal(n.state,'stored');assert.equal(n.parentKey,'');assert.equal(n.generation,1)
 const next=Mail.submit(n,'p-retry',1,true);assert.equal(next.state,'submitted')
 assert.strictEqual(Mail.ack(next,m.parentKey,1,true),next)
 assert.equal(Mail.ack(next,'p-retry',1,true).state,'acknowledged')
})
test('restart cannot manufacture replies or acknowledgments; interrupted attempts fence late results',()=>{
 const active=sent(),interrupted=Mail.recover(active)
 assert.equal(interrupted.state,'stopped')
 assert.strictEqual(Mail.reply(interrupted,active.childKey,1,'ok'),interrupted)
 const next=Mail.sent(interrupted,'fresh-attempt',2)
 assert.equal(next.generation,2);assert.strictEqual(Mail.reply(next,active.childKey,1,'ok'),next)
 const inParent=submitted(),returned=Mail.recover(inParent)
 assert.equal(returned.state,'stored');assert.equal(returned.parentKey,'')
 assert.strictEqual(Mail.ack(returned,inParent.parentKey,1,true),returned)
 assert.strictEqual(Mail.recover(stored()).state,'stored')
})
test('forged inconsistent persisted status not recognized by pure contract',()=>{
 for(const m of [
  {...fresh(),state:'acknowledged'},{...sent(),parentKey:'unexpected'},
  {...acked(),parentKey:''},{...stored(),generation:-1},{...fresh(),to:parent.by},
  {...acked(),v:99}
 ]){assert.equal(Mail.isValid(m),false);assert.strictEqual(Mail.ack(m,m.parentKey,m.generation,true),m)}
})
test('nested child collaboration is interim, not a final stored reply; continuation starts a newer attempt',()=>{
 const m=Mail.reply(sent(),'native-child-1',1,'waiting')
 assert.equal(m.state,'waiting')
 assert.strictEqual(Mail.submit(m,'p-run',1,true),m)
 const n=Mail.sent(m,'native-child-2',2)
 assert.equal(n.state,'sent');assert.equal(n.generation,2)
 assert.strictEqual(Mail.reply(n,'native-child-1',1,'ok'),n)
 assert.equal(Mail.reply(n,'native-child-2',2,'ok').state,'stored')
})
