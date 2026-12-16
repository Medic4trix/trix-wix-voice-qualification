import test from 'node:test';
import assert from 'node:assert/strict';
import {createIndependentIdentityOfflineBridge} from '../qualification/trix-wix-independent-identity-offline.mjs';
import {createTrixPageController} from '../public/trixPageController.js';
import {createTrixAccessMonitor} from '../public/trixAccessMonitor.js';
const credentials={cpf:'52998224725',password:'Synthetic-only-password-2026!'};
function bridgeSetup(check){
 const calls=[];
 const bridge=createIndependentIdentityOfflineBridge({ports:{syntheticOnly:true,dispatch:async request=>{
 calls.push(request);
 if(request.path.endsWith('/password'))return {status:200,body:{token_type:'Bearer',session_token:'A'.repeat(43),expires_in:43200}};
 if(request.path.endsWith('/logout'))return {status:200,body:{status:'logged_out'}};
 return check(request);
 }}});
 return {bridge,calls};
}
test('bridge checks existing session without exposing token in result',async()=>{
 const s=bridgeSetup(async()=>({status:200,body:{status:'authenticated'}}));
 await s.bridge.login(credentials);
 assert.deepEqual(await s.bridge.checkSession(),{authenticated:true});
 assert.equal(s.calls[1].method,'GET');
 assert.equal(s.calls[1].path,'/v1/independent/authentication/session');
 assert.deepEqual(s.calls[1].headers,{Authorization:'Bearer '+'A'.repeat(43)});
});
test('bridge 401 clears private bearer and blocks subsequent requests',async()=>{
 const s=bridgeSetup(async()=>({status:401,body:{}}));await s.bridge.login(credentials);
 assert.deepEqual(await s.bridge.checkSession(),{authenticated:false});
 await assert.rejects(s.bridge.request('bootstrap'),/SESSION_REQUIRED/);
});
test('bridge never treats unavailable server as authenticated',async()=>{
 const s=bridgeSetup(async()=>({status:503,body:{}}));await s.bridge.login(credentials);
 await assert.rejects(s.bridge.checkSession(),/SESSION_UNCONFIRMED/);
});
test('late session check after logout is stale',async()=>{
 let release;const s=bridgeSetup(()=>new Promise(resolve=>{release=resolve}));
 await s.bridge.login(credentials);const pending=s.bridge.checkSession();
 await s.bridge.logout();release({status:200,body:{status:'authenticated'}});
 await assert.rejects(pending,/RESPONSE_STALE/);
});
function pageSetup(check){
 const states=[];let textRelease;
 const bridge={login:async()=>{},close(){},logout:async()=>({revocationConfirmed:true}),checkSession:check,
 request:async(kind,args)=>{
 if(kind==='consentRead')return {ok:true,body:{current:{status:'ACCEPTED',revision:1}}};
 if(kind==='bootstrap')return {ok:true,body:{session:{session_id:'s'},conversation:{session_id:'s',conversation_id:'c'}}};
 if(kind==='text')return new Promise(resolve=>{textRelease=()=>resolve({ok:true,body:{
 schema_version:'native.text.turn.response.v1',status:'processed',response_class:'NONCLINICAL',
 interaction_id:args.body.interaction_id,text:'Late reply',
 }})});
 }};
 const controller=createTrixPageController({configured:true,createBridge:()=>bridge,render:s=>states.push(s),randomId:()=> 'test'});
 return {controller,states,get last(){return states.at(-1)},releaseText:()=>textRelease()};
}
test('signed out page never checks the server',async()=>{
 let calls=0;const s=pageSetup(async()=>{calls++;return {authenticated:true}});
 assert.equal(await s.controller.checkAccess(),false);assert.equal(calls,0);
});
test('valid check preserves ready state',async()=>{
 const s=pageSetup(async()=>({authenticated:true}));await s.controller.login(credentials);
 assert.equal(await s.controller.checkAccess(),true);assert.equal(s.last.phase,'READY');
});
test('revocation invalidates pending reply and clears displayed access',async()=>{
 const s=pageSetup(async()=>({authenticated:false}));await s.controller.login(credentials);
 const pending=s.controller.send('Olá');
 assert.equal(await s.controller.checkAccess(),false);s.releaseText();
 assert.equal(await pending,false);assert.equal(s.last.phase,'SIGNED_OUT');
 assert.deepEqual(s.last.history,[]);assert.equal(await s.controller.send('Outra'),false);
});
test('network failure clears local access without claiming revocation',async()=>{
 const s=pageSetup(async()=>{throw Error('network')});await s.controller.login(credentials);
 assert.equal(await s.controller.checkAccess(),false);
 assert.equal(s.last.phase,'SIGNED_OUT');assert.match(s.last.message,/Não foi possível confirmar/);
});
test('logout prevents late check from restoring the signed out page',async()=>{
 let release;const s=pageSetup(()=>new Promise(resolve=>{release=resolve}));
 await s.controller.login(credentials);const pending=s.controller.checkAccess();
 await s.controller.logout();release({authenticated:true});
 assert.equal(await pending,false);assert.equal(s.last.phase,'SIGNED_OUT');
});
function scheduler(){
 let id=0;const jobs=new Map();
 return {jobs,schedule:(fn,delay)=>{jobs.set(++id,{fn,delay});return id},cancel:key=>jobs.delete(key)};
}
test('monitor starts once at fifteen seconds and stop removes timer',()=>{
 const s=scheduler();const monitor=createTrixAccessMonitor({checkAccess:async()=>true},s);
 monitor.start();monitor.start();assert.equal(s.jobs.size,1);
 assert.equal([...s.jobs.values()][0].delay,15000);
 monitor.stop();assert.equal(s.jobs.size,0);
});
test('monitor waits for one check and stop during check prevents rescheduling',async()=>{
 let release,calls=0;const s=scheduler();
 const monitor=createTrixAccessMonitor({checkAccess:()=>{calls++;return new Promise(resolve=>{release=resolve})}},s);
 monitor.start();const [id,job]=[...s.jobs.entries()][0];s.jobs.delete(id);
 const pending=job.fn();assert.equal(calls,1);assert.equal(s.jobs.size,0);
 monitor.stop();release(true);await pending;assert.equal(s.jobs.size,0);
});
test('monitor rejects invalid interval without scheduling',()=>{
 const s=scheduler();assert.throws(()=>createTrixAccessMonitor({checkAccess:async()=>true},{...s,intervalMs:0}),/CONFIGURATION_INVALID/);
 assert.equal(s.jobs.size,0);
});
