import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrixHttpDispatch} from '../public/trixHttpDispatch.js';
const origin='https://api.synthetic.invalid',token='A'.repeat(43);
const req={method:'GET',path:'/v1/independent/access',headers:{Authorization:'Bearer '+token}};
const ok=(body={status:'synthetic'})=>({status:200,headers:{get:()=> 'application/json; charset=utf-8'},json:async()=>body});
test('configuration rejects ambiguous insecure and missing origins',()=>{
 for(const apiOrigin of [undefined,'http://api.synthetic.invalid',origin+'/',origin+'/path',origin+'?x=1','https://user:pass@api.synthetic.invalid','https://localhost','https://127.0.0.1','https://[::1]','https://*.synthetic.invalid'])
  assert.throws(()=>createTrixHttpDispatch({apiOrigin,fetchImpl:async()=>ok()}),/CONFIGURATION/);
 assert.throws(()=>createTrixHttpDispatch({apiOrigin:origin}),/CONFIGURATION/);
});
test('fixed HTTPS read sends bearer only with cookies and redirects disabled',async()=>{
 const calls=[];const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async(...a)=>{calls.push(a);return ok()}});
 assert.equal((await t.dispatch(req)).status,200);
 assert.equal(calls.length,1);const [url,options]=calls[0];
 assert.equal(url,origin+req.path);assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
 assert.equal(options.redirect,'error');assert.equal(options.referrerPolicy,'no-referrer');
 assert.deepEqual(options.headers,req.headers);assert.equal(options.body,undefined);t.close();
});
test('rejects foreign routes query methods and untrusted headers before fetch',async()=>{
 let calls=0;const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async()=>{calls++;return ok()}});
 for(const r of [{...req,path:origin+req.path},{...req,path:req.path+'?account=x'},
 {...req,method:'DELETE'},{...req,body:{}},{...req,headers:{Authorization:'Bearer bad'}},
 {...req,headers:{...req.headers,Cookie:'x'}},{...req,headers:{...req.headers,'X-Tenant':'other'}}])
  await assert.rejects(t.dispatch(r),/REQUEST_INVALID/);
 assert.equal(calls,0);
});
test('login JSON is sent only to fixed password route without bearer',async()=>{
 let sent;const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async(u,o)=>{sent={u,o};return ok()}});
 const body={cpf:'52998224725',password:'synthetic-password-only'};
 await t.dispatch({path:'/v1/independent/authentication/password',method:'POST',body});
 assert.equal(sent.o.body,JSON.stringify(body));assert.deepEqual(sent.o.headers,{'Content-Type':'application/json'});
});
test('never retries and sanitizes network diagnostics',async()=>{
 let calls=0;const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async()=>{calls++;throw Error(token)}});
 await assert.rejects(t.dispatch(req),e=>e.message==='TRIX_HTTP_UNAVAILABLE'&&!e.message.includes(token));
 assert.equal(calls,1);
});
test('error response body is never read or reflected',async()=>{
 const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async()=>({status:401,json:()=>{throw Error('must not read')}})});
 assert.deepEqual(await t.dispatch(req),{status:401,body:null});
});
test('rejects redirects mismatched response URL malformed JSON and non-object bodies',async()=>{
 for(const response of [{...ok(),redirected:true},{...ok(),url:'https://other.invalid'},
 {...ok(),headers:{get:()=> 'text/html'}},{...ok(),json:async()=>{throw Error(token)}},ok([]),ok(null)]){
 const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async()=>response});
 await assert.rejects(t.dispatch(req),/UNAVAILABLE/);
 }
});
test('timeout aborts an unresolved fetch without retry',async()=>{
 let signal,calls=0;const t=createTrixHttpDispatch({apiOrigin:origin,timeoutMs:10,
 fetchImpl:async(u,o)=>{calls++;signal=o.signal;return new Promise(()=>{})}});
 await assert.rejects(t.dispatch(req),/UNAVAILABLE/);assert.equal(signal.aborted,true);assert.equal(calls,1);
});
test('close invalidates late success and blocks subsequent calls',async()=>{
 let release,signal;const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async(u,o)=>{signal=o.signal;return new Promise(r=>release=r)}});
 const pending=t.dispatch(req);t.close();release(ok());
 await assert.rejects(pending,/CLOSED/);assert.equal(signal.aborted,true);
 await assert.rejects(t.dispatch(req),/CLOSED/);
});
test('POST retains exact idempotency identity and serializes once',async()=>{
 let sent;const t=createTrixHttpDispatch({apiOrigin:origin,fetchImpl:async(u,o)=>{sent=o;return ok()}});
 await t.dispatch({method:'POST',path:'/v1/native/text-turns',headers:{...req.headers,'Idempotency-Key':'synthetic-turn'},body:{idempotency_key:'synthetic-turn'}});
 assert.equal(sent.headers['Idempotency-Key'],'synthetic-turn');
 assert.equal(sent.body,'{"idempotency_key":"synthetic-turn"}');
});
