import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrixPageController} from '../public/trixPageController.js';
const credentials={cpf:'52998224725',password:'Synthetic-only-password-2026!'};
function setup({accepted=false,reply,login,logout,createBridge}={}){
 const states=[],calls=[];let consent=accepted,revision=accepted?1:0,id=0,closed=false;
 const bridge={
  login:login|| (async()=>({authenticated:true})),
  close:()=>{closed=true},
  logout:logout|| (async()=>({revocationConfirmed:true})),
  request:async(kind,args)=>{
   calls.push({kind,args});
   if(kind==='consentRead')return {ok:true,body:{current:{status:consent?'ACCEPTED':'NOT_ACCEPTED',revision}}};
   if(kind==='consentWrite'){consent=true;revision++;return {ok:true,body:{status:'ACCEPTED',revision}}}
   if(kind==='bootstrap')return {ok:true,body:{session:{session_id:'s'},conversation:{session_id:'s',conversation_id:'c'}}};
   if(kind==='text')return reply?reply(args):{ok:true,body:{schema_version:'native.text.turn.response.v1',
    response_class:'NONCLINICAL',text:'Olá!',status:'processed',interaction_id:args.body.interaction_id}};
  },
 };
 const controller=createTrixPageController({
  configured:true,createBridge:createBridge||(()=>bridge),
  randomId:()=>String(++id),render:state=>states.push(state),
 });
 return {controller,calls,states,get last(){return states.at(-1)},get closed(){return closed}};
}
test('unconfigured page never creates bridge',async()=>{
 const states=[];const c=createTrixPageController({render:s=>states.push(s),createBridge:()=>{throw Error('must not run')}});
 assert.equal(await c.login(credentials),false);
 assert.equal(states.at(-1).phase,'UNCONFIGURED');
});
test('login requires consent without issuing session or exposing credentials',async()=>{
 const s=setup();assert.equal(await s.controller.login(credentials),true);
 assert.equal(s.last.phase,'CONSENT_REQUIRED');
 assert.equal(s.calls.some(c=>c.kind==='bootstrap'),false);
 assert.equal(JSON.stringify(s.states).includes(credentials.cpf),false);
 assert.equal(JSON.stringify(s.states).includes(credentials.password),false);
 assert.equal(s.last.voiceEnabled,false);
});
test('unchecked or unread consent never sends acceptance',async()=>{
 const s=setup();await s.controller.login(credentials);
 assert.equal(await s.controller.acceptConsent({checked:false,noticeReviewed:true}),false);
 assert.equal(await s.controller.acceptConsent({checked:true,noticeReviewed:false}),false);
 assert.equal(s.calls.some(c=>c.kind==='consentWrite'),false);
});
test('explicit consent waits for server confirmation then bootstraps',async()=>{
 const s=setup();await s.controller.login(credentials);
 assert.equal(await s.controller.acceptConsent({checked:true,noticeReviewed:true}),true);
 assert.equal(s.last.phase,'READY');
 assert.deepEqual(s.calls.map(c=>c.kind),['consentRead','consentWrite','consentRead','bootstrap']);
});
test('current consent permits session and nonclinical response rendering',async()=>{
 const s=setup({accepted:true});await s.controller.login(credentials);
 assert.equal(await s.controller.send('Olá'),true);
 assert.deepEqual(s.last.history,[{role:'user',text:'Olá'},{role:'assistant',text:'Olá!'}]);
});
test('clinical material is never rendered',async()=>{
 const s=setup({accepted:true,reply:async args=>({ok:true,body:{
  schema_version:'native.text.turn.response.v1',response_class:'CLINICAL_RELEASED',
  text:'Must not display',status:'processed',interaction_id:args.body.interaction_id,
 }})});await s.controller.login(credentials);
 assert.equal(await s.controller.send('Olá'),false);
 assert.deepEqual(s.last.history,[]);
});
test('ambiguous send reuses exact identity and blocks changed text',async()=>{
 let attempts=0;const s=setup({accepted:true,reply:async args=>{
  if(++attempts===1)throw Error('network');
  return {ok:true,body:{schema_version:'native.text.turn.response.v1',response_class:'NONCLINICAL',
   text:'Olá!',status:'replayed',interaction_id:args.body.interaction_id}};
 }});
 await s.controller.login(credentials);
 assert.equal(await s.controller.send('Olá'),false);
 assert.equal(await s.controller.send('Changed'),false);
 assert.equal(attempts,1);
 assert.equal(await s.controller.send('Olá'),true);
 const texts=s.calls.filter(c=>c.kind==='text');
 assert.deepEqual(texts[0].args,texts[1].args);
 assert.equal(s.last.history.length,2);
});
test('logout while login is pending prevents late ready state',async()=>{
 let release;const s=setup({login:()=>new Promise(resolve=>{release=resolve})});
 const pending=s.controller.login(credentials);
 await s.controller.logout();
 release({authenticated:true});
 assert.equal(await pending,false);
 assert.equal(s.last.phase,'SIGNED_OUT');
 assert.equal(s.calls.length,0);
});
test('consent rejection blocks subsequent sends',async()=>{
 const s=setup({accepted:true,reply:async()=>({ok:false,status:403})});
 await s.controller.login(credentials);
 assert.equal(await s.controller.send('Olá'),false);
 assert.equal(s.last.phase,'CONSENT_REQUIRED');
 assert.equal(await s.controller.send('Outra'),false);
});
test('401 clears local conversation and requires login',async()=>{
 const s=setup({accepted:true,reply:async()=>({ok:false,status:401})});
 await s.controller.login(credentials);
 await s.controller.send('Olá');
 assert.equal(s.last.phase,'SIGNED_OUT');assert.deepEqual(s.last.history,[]);
 assert.equal(s.closed,true);
});
test('logout failure clears displayed history without claiming revocation',async()=>{
 const s=setup({accepted:true,logout:async()=>{throw Error('network')}});
 await s.controller.login(credentials);await s.controller.send('Olá');
 assert.equal(await s.controller.logout(),false);
 assert.equal(s.last.phase,'SIGNED_OUT');
 assert.deepEqual(s.last.history,[]);
 assert.match(s.last.message,/não foi confirmada/);
});
test('bridge setup failure restores usable signed-out state',async()=>{
 const s=setup({createBridge:()=>{throw Error('setup')}});
 assert.equal(await s.controller.login(credentials),false);
 assert.equal(s.last.phase,'SIGNED_OUT');assert.equal(s.last.busy,false);
});
