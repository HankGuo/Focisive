// Focisive's independently implemented delivery receipt; not a second task store.
// One child row owns one record. A model may request authorized delegation; only
// trusted runtime transitions construct or acknowledge this receipt.
// Design reference (no copied source): Orca, Lovecast Inc., MIT,
// https://github.com/stablyai/orca/blob/654c4e347eb0df5a0ed387786b5068835d2f1ccb/src/main/runtime/orchestration/db/messages/mailbox-delivery-finalization.ts
// https://github.com/stablyai/orca/blob/654c4e347eb0df5a0ed387786b5068835d2f1ccb/src/main/runtime/rpc/methods/orchestration/messaging/mailbox-message-receipt.ts
// License: https://github.com/stablyai/orca/blob/654c4e347eb0df5a0ed387786b5068835d2f1ccb/LICENSE
// "submitted" is verified inclusion in the parent's outgoing prompt, not remote read.
// "acknowledged" means that very parent invocation returned success; never proof of understanding.
;(function(root){
  'use strict'
  const phases=new Set(['queued','sent','waiting','stored','submitted','acknowledged','failed','paused','stopped'])
  const retryable=new Set(['queued','waiting','failed','paused','stopped'])
  const id=x=>typeof x==='string'&&x.length>0&&x.length<=256&&/^[A-Za-z0-9_.:@-]+$/.test(x)
  const positive=x=>Number.isSafeInteger(x)&&x>0
  const valid=m=>!!m&&m.v===1&&id(m.id)&&id(m.parentId)&&m.id!==m.parentId&&id(m.turn)&&id(m.from)&&id(m.to)&&m.from!==m.to&&positive(m.sequence)&&Number.isSafeInteger(m.generation)&&m.generation>=0&&phases.has(m.state)&&(
    m.state==='queued'?m.generation===0&&m.childKey===''&&m.parentKey==='':
    positive(m.generation)&&id(m.childKey)&&(
      ['submitted','acknowledged'].includes(m.state)?id(m.parentKey)&&m.parentKey!==m.childKey:m.parentKey===''
    )
  )
  function create(child,parent,sequence){
    if(!child||!parent||!id(child.id)||!id(parent.id)||child.id===parent.id||
       !id(child.turn)||child.turn!==parent.turn||!id(child.by)||!id(parent.by)||child.by===parent.by||
       child.parentId!==parent.id||!positive(sequence))return null
    return {v:1,id:child.id,parentId:parent.id,turn:child.turn,from:parent.by,to:child.by,sequence,
      generation:0,state:'queued',childKey:'',parentKey:''}
  }
  function sent(m,key,generation){
    if(!valid(m)||!id(key)||!positive(generation))return m
    if(m.generation===generation&&m.childKey===key)return m
    if(!retryable.has(m.state)||generation!==m.generation+1||m.childKey===key)return m
    return {...m,generation,state:'sent',childKey:key,parentKey:''}
  }
  function reply(m,key,generation,outcome){
    if(!valid(m)||m.state!=='sent'||m.childKey!==key||m.generation!==generation||
       !['ok','waiting','failed','paused','stopped'].includes(outcome))return m
    return {...m,state:outcome==='ok'?'stored':outcome}
  }
  function submit(m,parentKey,generation,verifiedIncluded){
    if(!valid(m)||m.state!=='stored'||m.generation!==generation||!id(parentKey)||
       parentKey===m.childKey||verifiedIncluded!==true)return m
    return {...m,state:'submitted',parentKey}
  }
  function ack(m,parentKey,generation,success){
    if(!valid(m)||m.state!=='submitted'||m.generation!==generation||m.parentKey!==parentKey||
       typeof success!=='boolean')return m
    return success?{...m,state:'acknowledged'}:{...m,state:'stored',parentKey:''}
  }
  function recover(m){
    if(!valid(m))return m
    if(m.state==='sent')return {...m,state:'stopped'}
    if(m.state==='submitted')return {...m,state:'stored',parentKey:''}
    return m
  }
  const contract=Object.freeze({create,sent,reply,submit,ack,recover,isValid:valid})
  if(typeof module==='object'&&module.exports)module.exports=contract
  else root.MailReceipt=contract
})(globalThis)
