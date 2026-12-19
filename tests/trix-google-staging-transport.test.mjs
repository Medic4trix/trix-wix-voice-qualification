import test from 'node:test';
import assert from 'node:assert/strict';
import {createGoogleStagingTransport,STAGING_ORIGIN} from '../backend/trixGoogleStagingTransportCore.js';
import {createTrixWixBackendFetch} from '../public/trixWixBackendFetch.js';
import {createTrixHttpSessionBridge} from '../public/trixHttpSessionBridge.js';
import {createTrixPageController} from '../public/trixPageController.js';

const human='H'.repeat(43),google='Bearer Google.token.signature';
const password='Synthetic-password-for-test-only!';
const headers={Authorization:'Bearer '+human};
const request=(path='/v1/independent/access',method='GET',extra={})=>({path,method,headers,...extra});
function setup(handler=()=>({schema_version:'test'})){
 let credentials=0;const calls=[];
 const transport=createGoogleStagingTransport({
  getGoogleBearer:async()=>{credentials++;return google},
  fetchImpl:async(url,options)=>{
   calls.push({url,options});
   const supplied=await handler(url,options);
   return {url,status:supplied.status??200,json:async()=>supplied.body??supplied};
  },
 });
 return {transport,calls,get credentials(){return credentials}};
}
test('only fixed endpoint receives separate Google and TRIX identities',async()=>{
 const f=setup();const result=await f.transport(request());
 assert.equal(result.status,200);assert.equal(f.credentials,1);
 assert.equal(f.calls[0].url,STAGING_ORIGIN+'/v1/independent/access');
 assert.equal(f.calls[0].options.headers.Authorization,'Bearer '+human);
 assert.equal(f.calls[0].options.headers['X-Serverless-Authorization'],google);
 assert.equal(JSON.stringify(result).includes(google.slice(7)),false);
});
for(const [label,value,status] of [
 ['foreign URL',request('https://evil.invalid'),400],
 ['query account substitution',request('/v1/independent/access?account_id=other'),400],
 ['unknown operation',request('/ready'),400],
 ['missing TRIX bearer',request(undefined,undefined,{headers:{}}),401],
 ['Google header injection',request(undefined,undefined,{headers:{...headers,'X-Serverless-Authorization':'foreign'}}),400],
 ['header newline',request(undefined,undefined,{headers:{Authorization:'Bearer a\r\nb'}}),400],
 ['extra top-level authority',request(undefined,undefined,{account_id:'other'}),400],
 ['GET body',request(undefined,undefined,{body:'{}'}),400],
 ['bootstrap',request('/v1/native/bootstrap','POST'),503],
 ['text',request('/v1/native/text-turns','POST'),503],
 ['login with unknown account field',request('/v1/independent/authentication/password','POST',{headers:{},body:JSON.stringify({cpf:'52998224725',password,account_id:'other'})}),400],
 ['consent extra authority',request('/v1/native/conversation-consent','POST',{body:JSON.stringify({action:'ACCEPT',expected_revision:2,person_reference:'other'})}),400],
 ['consent negative revision',request('/v1/native/conversation-consent','POST',{body:JSON.stringify({action:'ACCEPT',expected_revision:-1})}),400],
 ['oversized body',request('/v1/native/conversation-consent','POST',{body:'x'.repeat(4097)}),400],
])test(label+' rejected before credential access or fetch',async()=>{
 const f=setup();assert.equal((await f.transport(value)).status,status);
 assert.equal(f.credentials,0);assert.equal(f.calls.length,0);
});
test('canonical password payload is forwarded without a caller bearer',async()=>{
 const f=setup();const body=JSON.stringify({cpf:'52998224725',password});
 await f.transport(request('/v1/independent/authentication/password','POST',{headers:{'Content-Type':'application/json'},body}));
 assert.equal(f.calls[0].options.body,body);assert.equal(f.calls[0].options.headers.Authorization,undefined);
});
test('non-200 response body and backend diagnostics never reach browser',async()=>{
 const f=setup(()=>({status:403,body:{secret:'sensitive'}}));
 assert.deepEqual(await f.transport(request()),{status:403,body:null});
});
test('unexpected Google bearer in success body is rejected',async()=>{
 const f=setup(()=>({token:google.slice(7)}));
 await assert.rejects(f.transport(request()),/^Error: TRIX_STAGING_TRANSPORT_UNAVAILABLE$/);
});
test('credential error is sanitized without fetch',async()=>{
 let fetched=false;
 const transport=createGoogleStagingTransport({getGoogleBearer:async()=>{throw Error('private-key-diagnostic')},fetchImpl:async()=>{fetched=true}});
 await assert.rejects(transport(request()),/^Error: TRIX_STAGING_TRANSPORT_UNAVAILABLE$/);assert.equal(fetched,false);
});
test('aborted and foreign frontend destinations invoke no backend method',async()=>{
 let calls=0;const fetch=createTrixWixBackendFetch({invoke:async()=>{calls++}});
 await assert.rejects(fetch('https://evil.invalid/v1/independent/access',{method:'GET'}));
 const c=new AbortController();c.abort();
 await assert.rejects(fetch(STAGING_ORIGIN+'/v1/independent/access',{method:'GET',signal:c.signal}));
 assert.equal(calls,0);
});
test('late web-method response after abort cannot be returned as success',async()=>{
 let resolve;const fetch=createTrixWixBackendFetch({invoke:()=>new Promise(r=>{resolve=r})});
 const c=new AbortController();const pending=fetch(STAGING_ORIGIN+'/v1/independent/access',{method:'GET',headers,signal:c.signal});
 c.abort();resolve({status:200,body:{ok:true}});await assert.rejects(pending);
});
test('unchanged bridge and controller compose login withdrawn consent exact funds and logout',async()=>{
 let revoked=false,state;const seen=[];
 const f=setup((url,options)=>{
  const path=new URL(url).pathname;seen.push(path);
  if(path.endsWith('/password'))return {token_type:'Bearer',session_token:human,expires_in:43200};
  if(path.endsWith('/session'))return revoked?{status:401}:{body:{status:'authenticated'}};
  if(path.endsWith('/logout')){revoked=true;return {body:{status:'logged_out'}}}
  if(path.endsWith('/conversation-consent'))return options.method==='post'?{status:409}:{schema_version:'native.conversation.consent.read.v1',current:{status:'WITHDRAWN',revision:2,active:false}};
  if(path.endsWith('/access'))return {schema_version:'independent.access.read.v1',commercial:{plan:'BASIC',premium_eligible:false},balance:{currency:'BRL',status:'AVAILABLE',amount:'40.00000000'},funds:{currency:'BRL',status:'AVAILABLE',total_amount:'40.00000000',reserved_amount:'7.00000000',available_amount:'33.00000000',frozen:false}};
  throw Error('unexpected route');
 });
 const fetchImpl=createTrixWixBackendFetch({invoke:f.transport});
 const controller=createTrixPageController({configured:true,createBridge:()=>createTrixHttpSessionBridge({apiOrigin:STAGING_ORIGIN,fetchImpl}),render:s=>{state=s},randomId:()=>{throw Error('text disabled')}});
 assert.equal(await controller.login({cpf:'52998224725',password}),true);
 assert.equal(state.phase,'CONSENT_REQUIRED');assert.equal(await controller.checkAccess(),true);
 assert.equal(await controller.refreshAccess(),true);assert.equal(state.access.funds.availableAmount,'33.00000000');
 assert.equal(await controller.acceptConsent({checked:true,noticeReviewed:true}),false);assert.equal(state.phase,'CONSENT_REQUIRED');
 assert.equal(await controller.logout(),true);assert.equal(revoked,true);assert.equal(state.access,null);assert.equal(state.phase,'SIGNED_OUT');
 assert.equal(seen.some(path=>path.endsWith('/bootstrap')||path.endsWith('/text-turns')),false);
 assert.equal(JSON.stringify(state).includes(password),false);assert.equal(JSON.stringify(state).includes(human),false);
});
