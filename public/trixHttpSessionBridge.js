/* Explicit HTTP session candidate. No ambient fetch, persistence, OTP or page activation. */
import {createTrixHttpDispatch} from './trixHttpDispatch.js';
import {scopedConsentPath,prepareScopedConsent,validateScopedTransition,validateScopedReceipt} from './trixScopedConsent.js';
const routes=Object.freeze({
 bootstrap:['POST','/v1/native/bootstrap'],
 consentRead:['GET','/v1/native/conversation-consent'],
 consentWrite:['POST','/v1/native/conversation-consent'],
 text:['POST','/v1/native/text-turns'],
});
export function createTrixHttpSessionBridge({apiOrigin,fetchImpl,timeoutMs,now=Date.now,scopedConsentQualificationEnabled=false,hostedScopedConsentQualificationEnabled=false}={}){
 if(typeof now!=='function')throw Error('TRIX_SESSION_CONFIGURATION_INVALID');
 const http=createTrixHttpDispatch({apiOrigin,fetchImpl,timeoutMs,scopedConsentQualificationEnabled,hostedScopedConsentQualificationEnabled});
 const scopedEnabled=scopedConsentQualificationEnabled||hostedScopedConsentQualificationEnabled;
 let token=null,deadline=0,epoch=0,closed=false,loggingIn=false;
 const clear=()=>{token=null;deadline=0;epoch++};
 const close=()=>{closed=true;clear();http.close()};
 const currentToken=()=>{
  if(closed||!token)throw Error('TRIX_SESSION_REQUIRED');
  const time=now();
  if(!Number.isFinite(time)||time>=deadline){clear();throw Error('TRIX_SESSION_REQUIRED')}
  return token;
 };
 const login=async({cpf,password}={})=>{
  if(closed||loggingIn||typeof cpf!=='string'||!/^[0-9]{11}$/.test(cpf)||
     typeof password!=='string'||password.length<15||password.length>128)
   throw Error('TRIX_LOGIN_REJECTED');
  clear();loggingIn=true;const seq=epoch,started=now();
  try{
   if(!Number.isFinite(started))throw Error('TRIX_LOGIN_REJECTED');
   const result=await http.dispatch({method:'POST',path:'/v1/independent/authentication/password',body:{cpf,password}});
   const b=result.body;
   if(closed||seq!==epoch||result.status!==200||b?.token_type!=='Bearer'||
      typeof b.session_token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.session_token)||
      !Number.isSafeInteger(b.expires_in)||b.expires_in<1||b.expires_in>43200)
    throw Error('TRIX_LOGIN_REJECTED');
   const time=now(),expires=started+b.expires_in*1000;
   if(!Number.isFinite(time)||time<started||time>=expires)throw Error('TRIX_LOGIN_REJECTED');
   token=b.session_token;deadline=expires;return Object.freeze({authenticated:true});
  }catch{throw Error('TRIX_LOGIN_REJECTED')}
  finally{loggingIn=false}
 };
 const authenticated=async(method,path,body,idempotencyKey)=>{
  const bearer=currentToken(),seq=epoch;
  const headers={Authorization:'Bearer '+bearer};
  if(idempotencyKey!==undefined)headers['Idempotency-Key']=idempotencyKey;
  const result=await http.dispatch({method,path,headers,body});
  if(closed||seq!==epoch)throw Error('TRIX_RESPONSE_STALE');
  currentToken();
  if(result.status===401)clear();
  return Object.freeze({ok:result.status===200,status:result.status,body:result.body});
 };
 const checkSession=async()=>{
  const result=await authenticated('GET','/v1/independent/authentication/session');
  if(result.status===401)return Object.freeze({authenticated:false});
  if(!result.ok||result.body?.status!=='authenticated')throw Error('TRIX_SESSION_UNCONFIRMED');
  return Object.freeze({authenticated:true});
 };
 const readAccess=()=>authenticated('GET','/v1/independent/access');
 const request=async(kind,args={})=>{
  if(!Object.hasOwn(routes,kind)||Object.keys(args).some(k=>!['body','idempotencyKey'].includes(k)))
   throw Error('TRIX_REQUEST_REJECTED');
  const {body,idempotencyKey}=args;
  if(kind==='consentWrite'&&(!body||!['ACCEPT','WITHDRAW'].includes(body.action)||
     !Number.isSafeInteger(body.expected_revision)||body.expected_revision<0||
     (body.action==='WITHDRAW'&&body.expected_revision===0)))throw Error('TRIX_REQUEST_REJECTED');
  if(kind==='text'&&(!body||body.schema_version!=='native.text.turn.v1'||
     typeof idempotencyKey!=='string'||!idempotencyKey.trim()||body.idempotency_key!==idempotencyKey||
     typeof body.text!=='string'||!body.text.trim()||
     !['message_id','interaction_id','session_id','conversation_id'].every(k=>typeof body[k]==='string'&&body[k].trim())||
     body.message_id===body.interaction_id))throw Error('TRIX_REQUEST_REJECTED');
  const [method,path]=routes[kind];
  const result=await authenticated(method,path,body,idempotencyKey);
  if(!result.ok)return result;
  const b=result.body;
  if(kind==='consentRead'&&(b?.schema_version!=='native.conversation.consent.read.v1'||
     !['ACCEPTED','WITHDRAWN','NOT_ACCEPTED','NOT_CURRENT'].includes(b.current?.status)))throw Error('TRIX_RESPONSE_REJECTED');
  if(kind==='consentWrite'&&(b?.schema_version!=='native.conversation.consent.v1'||
     b.status!==(body.action==='ACCEPT'?'ACCEPTED':'WITHDRAWN')||b.revision!==body.expected_revision+1))throw Error('TRIX_RESPONSE_REJECTED');
  if(kind==='bootstrap'&&(b?.session?.schema_version!=='native.session.binding.v1'||
     b?.conversation?.schema_version!=='native.conversation.binding.v1'||
     b.session.session_id!==b.conversation.session_id))throw Error('TRIX_RESPONSE_REJECTED');
  if(kind==='text'&&(!['native.text.turn.response.v1','native.text.turn.accepted.v1'].includes(b?.schema_version)||
     b.interaction_id!==body.interaction_id||!['processed','replayed'].includes(b.status)||
     (b.schema_version==='native.text.turn.response.v1'&&(b.response_class!=='NONCLINICAL'||
       typeof b.text!=='string'||!b.text.trim()))))throw Error('TRIX_RESPONSE_REJECTED');
  return result;
 };
 const readScopedConsent=async scope=>{
  if(!scopedEnabled)throw Error('TRIX_SCOPED_CONSENT_DISABLED');
  const result=await authenticated('GET',scopedConsentPath(scope));
  if(result.ok)prepareScopedConsent(scope,result.body);
  return result;
 };
 const writeScopedConsent=async(scope,body)=>{
  if(!scopedEnabled)throw Error('TRIX_SCOPED_CONSENT_DISABLED');
  validateScopedTransition(scope,body);
  const result=await authenticated('POST',scopedConsentPath(scope),body);
  if(result.ok)validateScopedReceipt(scope,body,result.body);
  return result;
 };
 const logout=async()=>{
  if(closed)throw Error('TRIX_SESSION_CLOSED');
  const previous=token;clear();
  if(!previous)return Object.freeze({authenticated:false,revocationConfirmed:false});
  try{
   const result=await http.dispatch({method:'POST',path:'/v1/independent/authentication/logout',
    headers:{Authorization:'Bearer '+previous}});
   if(result.status!==200||result.body?.status!=='logged_out')throw Error('TRIX_LOGOUT_UNCONFIRMED');
   return Object.freeze({authenticated:false,revocationConfirmed:true});
  }catch{throw Error('TRIX_LOGOUT_UNCONFIRMED')}
 };
 return Object.freeze({login,request,readAccess,checkSession,logout,close,readScopedConsent,writeScopedConsent});
}
