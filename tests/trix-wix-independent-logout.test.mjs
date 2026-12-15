import test from 'node:test';
import assert from 'node:assert/strict';
import {createIndependentIdentityOfflineBridge} from '../qualification/trix-wix-independent-identity-offline.mjs';
const credentials={cpf:'52998224725',password:'Synthetic-only-password-2026!'};
const token='A'.repeat(43);
const login={status:200,body:{session_token:token,token_type:'Bearer',expires_in:43200}};
const bootstrap={status:200,body:{session:{schema_version:'native.session.binding.v1',session_id:'s'},conversation:{schema_version:'native.conversation.binding.v1',session_id:'s'}}};
const make=dispatch=>createIndependentIdentityOfflineBridge({ports:{syntheticOnly:true,dispatch}});
test('logout sends only closure token and blocks new requests before revocation completes',async()=>{
 let release;const calls=[];
 const bridge=make(async r=>{calls.push(r);if(calls.length===1)return login;return new Promise(resolve=>{release=resolve})});
 await bridge.login(credentials);
 const pending=bridge.logout();
 await assert.rejects(bridge.request('bootstrap'),/SESSION_REQUIRED/);
 assert.equal(calls.length,2);
 assert.equal(calls[1].path,'/v1/independent/authentication/logout');
 assert.equal(calls[1].method,'POST');
 assert.deepEqual(calls[1].headers,{Authorization:'Bearer '+token});
 assert.equal(calls[1].body,undefined);
 release({status:200,body:{status:'logged_out'}});
 assert.deepEqual(await pending,{authenticated:false,revocationConfirmed:true});
});
for(const failure of ['network','server','malformed']){
 test('logout '+failure+' cannot restore local authentication or claim revocation',async()=>{
  let calls=0;const bridge=make(async()=>{if(++calls===1)return login;if(failure==='network')throw Error('private detail');return failure==='server'?{status:503}:{status:200,body:{status:'wrong'}}});
  await bridge.login(credentials);
  await assert.rejects(bridge.logout(),/INDEPENDENT_LOGOUT_/);
  await assert.rejects(bridge.request('bootstrap'),/SESSION_REQUIRED/);
  assert.equal(calls,2);
 });
}
test('logout invalidates a pending login without claiming server revocation',async()=>{
 let release;const bridge=make(()=>new Promise(resolve=>{release=resolve}));
 const pending=bridge.login(credentials);
 assert.deepEqual(await bridge.logout(),{authenticated:false,revocationConfirmed:false});
 release(login);
 await assert.rejects(pending,/STALE/);
 await assert.rejects(bridge.request('bootstrap'),/SESSION_REQUIRED/);
});
test('logout rejects late conversation responses',async()=>{
 let release;let calls=0;
 const bridge=make(async r=>{calls++;if(calls===1)return login;if(r.path.endsWith('/logout'))return {status:200,body:{status:'logged_out'}};return new Promise(resolve=>{release=resolve})});
 await bridge.login(credentials);
 const pending=bridge.request('bootstrap');
 await bridge.logout();
 release(bootstrap);
 await assert.rejects(pending,/STALE/);
});
test('logout without a token sends nothing and closed bridge stays closed',async()=>{
 let calls=0;const bridge=make(async()=>{calls++;return login});
 assert.deepEqual(await bridge.logout(),{authenticated:false,revocationConfirmed:false});
 assert.equal(calls,0);
 bridge.close();
 await assert.rejects(bridge.logout(),/CLOSED/);
 assert.equal(calls,0);
});
