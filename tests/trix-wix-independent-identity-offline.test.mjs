import test from 'node:test';
import assert from 'node:assert/strict';
import {createIndependentIdentityOfflineBridge} from '../qualification/trix-wix-independent-identity-offline.mjs';
const credentials={cpf:'52998224725',password:'Synthetic-only-password-2026!'};
const token='A'.repeat(43);
const login={status:200,body:{session_token:token,token_type:'Bearer',expires_in:43200}};
const bootstrap={status:200,body:{session:{schema_version:'native.session.binding.v1',session_id:'s'},conversation:{schema_version:'native.conversation.binding.v1',session_id:'s'}}};
const make=dispatch=>createIndependentIdentityOfflineBridge({ports:{syntheticOnly:true,dispatch}});

test('independent login supplies existing simulated bootstrap bearer',async()=>{
 const calls=[];
 const bridge=make(async r=>{calls.push(r);return calls.length===1?login:bootstrap});
 assert.deepEqual(await bridge.login(credentials),{authenticated:true});
 assert.equal((await bridge.request('bootstrap')).ok,true);
 assert.equal(calls[0].path,'/v1/independent/authentication/password');
 assert.equal(calls[1].path,'/v1/native/bootstrap');
 assert.equal(calls[1].headers.Authorization,'Bearer '+token);
});
test('missing login or caller-provided bearer rejected',async()=>{
 const bridge=make(async()=>login);
 await assert.rejects(bridge.request('bootstrap'));
 await bridge.login(credentials);
 await assert.rejects(bridge.request('bootstrap',{bearer:'foreign'}));
});
test('failed login cannot authorize subsequent request',async()=>{
 const bridge=make(async()=>({status:401}));
 await assert.rejects(bridge.login(credentials));
 await assert.rejects(bridge.request('bootstrap'));
});
test('malformed login token rejected',async()=>{
 const bridge=make(async()=>({status:200,body:{...login.body,session_token:'bad'}}));
 await assert.rejects(bridge.login(credentials));
 await assert.rejects(bridge.request('bootstrap'));
});
test('401 clears authenticated state',async()=>{
 let calls=0;const bridge=make(async()=>++calls===1?login:{status:401});
 await bridge.login(credentials);
 assert.equal((await bridge.request('bootstrap')).ok,false);
 await assert.rejects(bridge.request('bootstrap'));
 assert.equal(calls,2);
});
test('closing during login prevents late authentication',async()=>{
 let release;const bridge=make(()=>new Promise(resolve=>{release=resolve}));
 const pending=bridge.login(credentials);bridge.close();release(login);
 await assert.rejects(pending,/STALE/);
 await assert.rejects(bridge.request('bootstrap'));
});
test('closing after login blocks requests and live ports are rejected',async()=>{
 const bridge=make(async()=>login);await bridge.login(credentials);bridge.close();
 await assert.rejects(bridge.request('bootstrap'));
 assert.throws(()=>createIndependentIdentityOfflineBridge({ports:{dispatch:async()=>login}}));
});
