import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrixHttpSessionBridge} from '../public/trixHttpSessionBridge.js';
import {createTrixPageController} from '../public/trixPageController.js';
const credentials={cpf:'52998224725',password:'Synthetic-only-password!'};
const token='A'.repeat(43),apiOrigin='https://api.synthetic.invalid';
const response=(body,status=200)=>({status,headers:{get:()=> 'application/json'},json:async()=>body});
const loginBody={token_type:'Bearer',session_token:token,expires_in:43200};
function setup(handler,now=()=>1000){
 const calls=[];const bridge=createTrixHttpSessionBridge({apiOrigin,now,fetchImpl:async(url,options)=>{
 calls.push({url,options});return url.endsWith('/password')?response(loginBody):handler(url,options);
 }});return {bridge,calls};
}
test('password login keeps token private and session check sends fixed bearer',async()=>{
 const s=setup(async()=>response({status:'authenticated'}));
 assert.deepEqual(await s.bridge.login(credentials),{authenticated:true});
 assert.deepEqual(await s.bridge.checkSession(),{authenticated:true});
 assert.equal(s.calls[1].options.headers.Authorization,'Bearer '+token);
 assert.equal(JSON.stringify(s.bridge).includes(token),false);
});
test('missing and expired sessions send no protected request',async()=>{
 let time=1000;const s=setup(async()=>response({}),()=>time);
 await assert.rejects(s.bridge.readAccess(),/SESSION_REQUIRED/);
 await s.bridge.login(credentials);time+=43200000;
 await assert.rejects(s.bridge.readAccess(),/SESSION_REQUIRED/);assert.equal(s.calls.length,1);
});
test('401 clears token and prevents subsequent dispatch',async()=>{
 const s=setup(async()=>response(null,401));await s.bridge.login(credentials);
 assert.deepEqual(await s.bridge.checkSession(),{authenticated:false});
 await assert.rejects(s.bridge.readAccess(),/SESSION_REQUIRED/);assert.equal(s.calls.length,2);
});
test('unconfirmed session is never authenticated',async()=>{
 const s=setup(async()=>response({status:'unknown'}));await s.bridge.login(credentials);
 await assert.rejects(s.bridge.checkSession(),/UNCONFIRMED/);
});
test('logout clears locally even when server revocation cannot be confirmed',async()=>{
 const s=setup(async()=>{throw Error(token)});await s.bridge.login(credentials);
 await assert.rejects(s.bridge.logout(),e=>e.message==='TRIX_LOGOUT_UNCONFIRMED');
 await assert.rejects(s.bridge.readAccess(),/SESSION_REQUIRED/);
});
test('confirmed logout reports revocation only after server result',async()=>{
 const s=setup(async()=>response({status:'logged_out'}));await s.bridge.login(credentials);
 assert.deepEqual(await s.bridge.logout(),{authenticated:false,revocationConfirmed:true});
});
test('late login cannot restore session after logout',async()=>{
 let release;const b=createTrixHttpSessionBridge({apiOrigin,fetchImpl:()=>new Promise(r=>release=r)});
 const pending=b.login(credentials);await b.logout();release(response(loginBody));
 await assert.rejects(pending,/LOGIN_REJECTED/);await assert.rejects(b.readAccess(),/SESSION_REQUIRED/);
});
test('late read cannot restore session after close',async()=>{
 let release;const s=setup(()=>new Promise(r=>release=r));await s.bridge.login(credentials);
 const pending=s.bridge.readAccess();s.bridge.close();release(response({}));
 await assert.rejects(pending);await assert.rejects(s.bridge.checkSession(),/SESSION_REQUIRED/);
});
test('caller cannot substitute bearer account routes or malformed consent',async()=>{
 const s=setup(async()=>response({}));await s.bridge.login(credentials);
 for(const [kind,args] of [['access',{bearer:'other'}],['consentRead',{bearer:'other'}],
 ['consentWrite',{body:{action:'WITHDRAW',expected_revision:0}}]])
 await assert.rejects(s.bridge.request(kind,args),/REQUEST_REJECTED/);
 assert.equal(s.calls.length,1);
});
test('invalid login response never establishes session',async()=>{
 for(const body of [{...loginBody,session_token:'bad'},{...loginBody,expires_in:43201},{...loginBody,expires_in:0}]){
 const b=createTrixHttpSessionBridge({apiOrigin,fetchImpl:async()=>response(body)});
 await assert.rejects(b.login(credentials),/LOGIN_REJECTED/);await assert.rejects(b.readAccess(),/SESSION_REQUIRED/);
 }
});
test('controller composes consent-required login funds read and logout without bootstrap',async()=>{
 const states=[];const s=setup(async url=>{
 if(url.endsWith('/conversation-consent'))return response({schema_version:'native.conversation.consent.read.v1',current:{status:'NOT_ACCEPTED',revision:0}});
 if(url.endsWith('/access'))return response({schema_version:'independent.access.read.v1',
 commercial:{plan:'BASIC',premium_eligible:false},balance:{currency:'BRL',status:'AVAILABLE',amount:'40.00000000'},
 funds:{currency:'BRL',status:'AVAILABLE',total_amount:'40.00000000',reserved_amount:'7.00000000',available_amount:'33.00000000',frozen:false}});
 if(url.endsWith('/logout'))return response({status:'logged_out'});throw Error('Unexpected');
 });
 const c=createTrixPageController({configured:true,createBridge:()=>s.bridge,randomId:()=> 'synthetic',render:v=>states.push(v)});
 assert.equal(await c.login(credentials),true);assert.equal(states.at(-1).phase,'CONSENT_REQUIRED');
 assert.equal(await c.refreshAccess(),true);assert.equal(states.at(-1).access.funds.availableAmount,'33.00000000');
 assert.equal(await c.logout(),true);assert.equal(states.at(-1).access,null);
 assert.equal(s.calls.some(c=>c.url.endsWith('/bootstrap')),false);
 assert.equal(JSON.stringify(states).includes(token),false);assert.equal(JSON.stringify(states).includes(credentials.password),false);
});
test('clinical or mismatched text cannot become a bridge response',async()=>{
 const s=setup(async()=>response({schema_version:'native.text.turn.response.v1',response_class:'CLINICAL_RELEASED',interaction_id:'i',status:'processed',text:'must not render'}));
 await s.bridge.login(credentials);
 await assert.rejects(s.bridge.request('text',{idempotencyKey:'key',body:{
 schema_version:'native.text.turn.v1',message_id:'m',interaction_id:'i',session_id:'s',conversation_id:'c',idempotency_key:'key',text:'synthetic'}}),/RESPONSE_REJECTED/);
});
