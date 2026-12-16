import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrixPageController} from '../public/trixPageController.js';
const credentials={cpf:'52998224725',password:'Synthetic-only-password-2026!'};
const writeResult={ok:true,body:{schema_version:'native.conversation.consent.v1',status:'WITHDRAWN',revision:2}};
function setup({write,readAfter,textReply}={}){
 const states=[],calls=[];let reads=0,id=0;
 const bridge={
  login:async()=>({authenticated:true}),close:()=>{},
  logout:async()=>({revocationConfirmed:true}),
  request:async(kind,args)=>{
   calls.push({kind,args});
   if(kind==='bootstrap')return {ok:true,body:{session:{session_id:'s'},conversation:{session_id:'s',conversation_id:'c'}}};
   if(kind==='consentRead'){
    if(++reads===1)return {ok:true,body:{schema_version:'native.conversation.consent.read.v1',current:{status:'ACCEPTED',revision:1,active:true}}};
    return readAfter?readAfter():{ok:true,body:{schema_version:'native.conversation.consent.read.v1',current:{status:'WITHDRAWN',revision:2,active:false}}};
   }
   if(kind==='consentWrite')return write?write(args):writeResult;
   if(kind==='text')return textReply(args);
  },
 };
 const controller=createTrixPageController({configured:true,createBridge:()=>bridge,randomId:()=>String(++id),render:s=>states.push(s)});
 return {controller,calls,states,get last(){return states.at(-1)}};
}
test('withdrawal requires explicit confirmation and current authenticated context',async()=>{
 const s=setup();
 assert.equal(await s.controller.withdrawConsent({confirmed:true}),false);
 await s.controller.login(credentials);
 assert.equal(await s.controller.withdrawConsent(),false);
 assert.equal(s.calls.some(c=>c.kind==='consentWrite'),false);
});
test('withdrawal blocks sends immediately and confirms only after server readback',async()=>{
 let release;const s=setup({write:()=>new Promise(resolve=>{release=resolve})});
 await s.controller.login(credentials);
 const pending=s.controller.withdrawConsent({confirmed:true});
 assert.equal(s.last.withdrawalStatus,'PENDING');
 assert.equal(await s.controller.send('Olá'),false);
 assert.deepEqual(s.calls.find(c=>c.kind==='consentWrite').args,{body:{action:'WITHDRAW',expected_revision:1}});
 release(writeResult);
 assert.equal(await pending,true);
 assert.equal(s.last.phase,'CONSENT_WITHDRAWN');
 assert.equal(s.last.withdrawalStatus,'CONFIRMED');
 assert.equal(await s.controller.send('Outra'),false);
 assert.equal(await s.controller.acceptConsent({checked:true,noticeReviewed:true}),false);
});
for(const mode of ['network','server']){
 test('unconfirmed withdrawal '+mode+' never restores ready state or claims success',async()=>{
  const s=setup({write:async()=>{if(mode==='network')throw Error('network');return {ok:false,status:503}}});
  await s.controller.login(credentials);
  assert.equal(await s.controller.withdrawConsent({confirmed:true}),false);
  assert.equal(s.last.phase,'CONSENT_UNCONFIRMED');
  assert.equal(s.last.withdrawalStatus,'UNCONFIRMED');
  assert.equal(await s.controller.send('Olá'),false);
  assert.equal(s.calls.filter(c=>c.kind==='consentWrite').length,1);
 });
}
test('server write alone is insufficient when readback revision diverges',async()=>{
 const s=setup({readAfter:async()=>({ok:true,body:{schema_version:'native.conversation.consent.read.v1',current:{status:'WITHDRAWN',revision:3,active:false}}})});
 await s.controller.login(credentials);
 assert.equal(await s.controller.withdrawConsent({confirmed:true}),false);
 assert.equal(s.last.withdrawalStatus,'UNCONFIRMED');
});
test('withdrawal suppresses late text reply already in flight',async()=>{
 let release;const s=setup({textReply:args=>new Promise(resolve=>{release=()=>resolve({ok:true,body:{
  schema_version:'native.text.turn.response.v1',status:'processed',response_class:'NONCLINICAL',
  text:'Late reply',interaction_id:args.body.interaction_id,
 }})})});
 await s.controller.login(credentials);
 const pending=s.controller.send('Olá');
 assert.equal(await s.controller.withdrawConsent({confirmed:true}),true);
 release();
 assert.equal(await pending,false);
 assert.deepEqual(s.last.history,[]);
 assert.equal(s.last.phase,'CONSENT_WITHDRAWN');
});
test('logout during withdrawal prevents stale consent state from replacing signed-out view',async()=>{
 let release;const s=setup({write:()=>new Promise(resolve=>{release=resolve})});
 await s.controller.login(credentials);
 const pending=s.controller.withdrawConsent({confirmed:true});
 await s.controller.logout();release(writeResult);
 assert.equal(await pending,false);
 assert.equal(s.last.phase,'SIGNED_OUT');
 assert.equal(s.last.withdrawalStatus,'NONE');
});
test('second click while withdrawal is pending sends no duplicate transition',async()=>{
 let release;const s=setup({write:()=>new Promise(resolve=>{release=resolve})});
 await s.controller.login(credentials);
 const pending=s.controller.withdrawConsent({confirmed:true});
 assert.equal(await s.controller.withdrawConsent({confirmed:true}),false);
 assert.equal(s.calls.filter(c=>c.kind==='consentWrite').length,1);
 release(writeResult);await pending;
});
