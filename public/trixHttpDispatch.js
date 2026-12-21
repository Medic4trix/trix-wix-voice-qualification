/* HTTP dispatch preparation. No automatic activation, ambient fetch or session storage. */
import {SCOPED_CONSENT_ORIGIN,HOSTED_SCOPED_CONSENT_ORIGIN,SCOPED_CONSENT_SCOPES,scopedConsentPath} from './trixScopedConsent.js';
const routes=Object.freeze({
 '/v1/independent/authentication/password':'POST',
 '/v1/independent/authentication/session':'GET',
 '/v1/independent/authentication/logout':'POST',
 '/v1/independent/access':'GET',
 '/v1/native/bootstrap':'POST',
 '/v1/native/conversation-consent':['GET','POST'],
 '/v1/native/text-turns':'POST',
});
export function createTrixHttpDispatch({apiOrigin,fetchImpl,timeoutMs=15000,scopedConsentQualificationEnabled=false,hostedScopedConsentQualificationEnabled=false}={}){
 const fail=()=>{throw Error('TRIX_HTTP_CONFIGURATION_INVALID')};
 if(typeof scopedConsentQualificationEnabled!=='boolean'||typeof hostedScopedConsentQualificationEnabled!=='boolean'||
    (scopedConsentQualificationEnabled&&apiOrigin!==SCOPED_CONSENT_ORIGIN)||
    (hostedScopedConsentQualificationEnabled&&apiOrigin!==HOSTED_SCOPED_CONSENT_ORIGIN)||
    (scopedConsentQualificationEnabled&&hostedScopedConsentQualificationEnabled))fail();
 const scopedEnabled=scopedConsentQualificationEnabled||hostedScopedConsentQualificationEnabled;
 if(typeof apiOrigin!=='string'||typeof fetchImpl!=='function'||
    !Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000)fail();
 let base;
 try{base=new URL(apiOrigin)}catch{fail()}
 if(base.protocol!=='https:'||base.origin!==apiOrigin||base.username||base.password||
    base.hostname==='localhost'||base.hostname.endsWith('.localhost')||
    base.hostname==='[::1]'||/^[0-9.]+$/.test(base.hostname)||base.hostname.includes('*'))fail();
 let closed=false;
 const pending=new Set();
 const close=()=>{closed=true;for(const c of pending)c.abort();pending.clear()};
 const dispatch=async request=>{
  if(closed)throw Error('TRIX_HTTP_CLOSED');
  const {path,method,body}=request||{};
  const scoped=scopedEnabled&&SCOPED_CONSENT_SCOPES.some(scope=>scopedConsentPath(scope)===path);
  if(scoped?!['GET','POST'].includes(method):(!Object.hasOwn(routes,path)||![routes[path]].flat().includes(method)))
   throw Error('TRIX_HTTP_REQUEST_INVALID');
  const headers=request.headers||{};
  const login=path==='/v1/independent/authentication/password';
  const allowed=login?['Content-Type']:['Authorization','Content-Type','Idempotency-Key'];
  if(Object.keys(headers).some(k=>!allowed.includes(k))||
     Object.values(headers).some(v=>typeof v!=='string'||/[\r\n]/.test(v))||
     (!login&&!/^Bearer [A-Za-z0-9_-]{43}$/.test(headers.Authorization))||
     (method==='GET'&&body!==undefined)||
     (headers['Content-Type']!==undefined&&headers['Content-Type']!=='application/json')||
     (headers['Idempotency-Key']!==undefined&&path!=='/v1/native/text-turns'))
   throw Error('TRIX_HTTP_REQUEST_INVALID');
  let serialized;
  try{serialized=body===undefined?undefined:JSON.stringify(body)}catch{throw Error('TRIX_HTTP_REQUEST_INVALID')}
  const controller=new AbortController();pending.add(controller);
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('TRIX_HTTP_UNAVAILABLE'))},timeoutMs)});
  try{
   const operation=(async()=>{
    const response=await fetchImpl(apiOrigin+path,{
     method,headers:{...headers,...(serialized===undefined?{}:{'Content-Type':'application/json'})},
     body:serialized,credentials:'omit',cache:'no-store',redirect:'error',
     referrerPolicy:'no-referrer',mode:'cors',signal:controller.signal,
    });
    if(closed||controller.signal.aborted)throw Error('TRIX_HTTP_UNAVAILABLE');
    if(!response||!Number.isInteger(response.status)||response.status<100||response.status>599||
       response.redirected||(response.url&&response.url!==apiOrigin+path))throw Error('TRIX_HTTP_UNAVAILABLE');
    // Error material is deliberately discarded; never reflect arbitrary server diagnostics.
    if(response.status!==200)return Object.freeze({status:response.status,body:null});
    const type=response.headers?.get('content-type')||'';
    if(!/^application\/json(?:\s*;|$)/i.test(type))throw Error('TRIX_HTTP_UNAVAILABLE');
    const value=await response.json();
    if(closed||controller.signal.aborted||!value||typeof value!=='object'||Array.isArray(value))
     throw Error('TRIX_HTTP_UNAVAILABLE');
    return Object.freeze({status:200,body:value});
   })();
   const result=await Promise.race([operation,timeout]);
   if(closed||controller.signal.aborted)throw Error('TRIX_HTTP_UNAVAILABLE');
   return result;
  }catch{throw Error(closed?'TRIX_HTTP_CLOSED':'TRIX_HTTP_UNAVAILABLE')}
  finally{clearTimeout(timer);pending.delete(controller)}
 };
 return Object.freeze({dispatch,close});
}
