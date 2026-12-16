/* Offline contract composition only. Native conversation routes remain simulated;
 * no claim that their deployed backend accepts independent authentication.
 * No fetch, storage, browser session or real provider access.
 */
import {createSyntheticHttpTransport} from './trix-wix-app-bridge-008-http.mjs';

export function createIndependentIdentityOfflineBridge({ports}) {
  if(ports?.syntheticOnly!==true || typeof ports.dispatch!=='function')
    throw Error('INDEPENDENT_SYNTHETIC_REQUIRED');
  const transport=createSyntheticHttpTransport({ports});
  let token=null, closed=false, generation=0;
  const close=()=>{closed=true;generation++;token=null;transport.close()};
  const login=async({cpf,password}={})=>{
    if(closed || typeof cpf!=='string' || !cpf.trim() ||
       typeof password!=='string' || password.length<15 || password.length>128)
      throw Error('INDEPENDENT_LOGIN_REJECTED');
    token=null;
    const seq=++generation;
    let response;
    try {
      response=await ports.dispatch(Object.freeze({
        method:'POST',path:'/v1/independent/authentication/password',
        headers:Object.freeze({'Content-Type':'application/json'}),
        body:Object.freeze({cpf,password}),
      }));
    } catch {throw Error('INDEPENDENT_LOGIN_UNAVAILABLE')}
    if(closed || seq!==generation) throw Error('INDEPENDENT_LOGIN_STALE');
    const body=response?.body;
    if(response?.status!==200 || body?.token_type!=='Bearer' ||
       typeof body.session_token!=='string' ||
       !/^[A-Za-z0-9_-]{43}$/.test(body.session_token) ||
       !Number.isInteger(body.expires_in) || body.expires_in<=0)
      throw Error('INDEPENDENT_LOGIN_REJECTED');
    token=body.session_token;
    return Object.freeze({authenticated:true});
  };
  const request=async(kind,args={})=>{
    if(closed || !token || Object.hasOwn(args,'bearer'))
      throw Error('INDEPENDENT_SESSION_REQUIRED');
    const seq=generation;
    const response=await transport.request(kind,{...args,bearer:token});
    if(closed || seq!==generation)throw Error('INDEPENDENT_RESPONSE_STALE');
    if(!response.ok && response.status===401) {token=null;generation++}
    return response;
  };
  const readAccess=async()=>{
    if(closed||!token)throw Error('INDEPENDENT_SESSION_REQUIRED');
    const seq=generation;
    const response=await ports.dispatch(Object.freeze({
      method:'GET',path:'/v1/independent/access',
      headers:Object.freeze({Authorization:'Bearer '+token}),
    }));
    if(closed||seq!==generation)throw Error('INDEPENDENT_RESPONSE_STALE');
    if(response?.status===401){token=null;generation++}
    return Object.freeze({ok:response?.status===200,status:response?.status,body:response?.body});
  };
  const checkSession=async()=>{
    if(closed||!token)throw Error('INDEPENDENT_SESSION_REQUIRED');
    const seq=generation,previous=token;
    const response=await ports.dispatch(Object.freeze({
      method:'GET',path:'/v1/independent/authentication/session',
      headers:Object.freeze({Authorization:'Bearer '+previous}),
    }));
    if(closed||seq!==generation)throw Error('INDEPENDENT_RESPONSE_STALE');
    if(response?.status===401){token=null;generation++;return Object.freeze({authenticated:false})}
    if(response?.status!==200||response.body?.status!=='authenticated')
      throw Error('INDEPENDENT_SESSION_UNCONFIRMED');
    return Object.freeze({authenticated:true});
  };
  const logout=async()=>{
    if(closed) throw Error('INDEPENDENT_SESSION_CLOSED');
    const previous=token;
    token=null;
    generation++;
    if(!previous) return Object.freeze({authenticated:false,revocationConfirmed:false});
    let response;
    try {
      response=await ports.dispatch(Object.freeze({
        method:'POST',path:'/v1/independent/authentication/logout',
        headers:Object.freeze({Authorization:'Bearer '+previous}),
      }));
    } catch {throw Error('INDEPENDENT_LOGOUT_UNAVAILABLE')}
    if(response?.status!==200 || response?.body?.status!=='logged_out')
      throw Error('INDEPENDENT_LOGOUT_UNCONFIRMED');
    return Object.freeze({authenticated:false,revocationConfirmed:true});
  };
  return Object.freeze({login,request,readAccess,checkSession,logout,close});
}
