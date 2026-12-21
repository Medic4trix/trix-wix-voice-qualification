/* Browser adapter for an explicitly injected Wix admin web method. No Google credentials. */
import {HOSTED_SCOPED_CONSENT_ORIGIN,SCOPED_CONSENT_SCOPES,scopedConsentPath} from './trixScopedConsent.js';
const ORIGIN = HOSTED_SCOPED_CONSENT_ORIGIN;
const scopedRoutes = new Set(SCOPED_CONSENT_SCOPES.flatMap(scope =>
 ['GET','POST'].map(method=>method+' '+scopedConsentPath(scope))));
const routes = new Set([
 'POST /v1/independent/authentication/password',
 'GET /v1/independent/authentication/session',
 'POST /v1/independent/authentication/logout',
 'GET /v1/independent/access',
 'GET /v1/native/conversation-consent',
 'POST /v1/native/conversation-consent',
 'POST /v1/native/bootstrap',
 'POST /v1/native/text-turns',
]);

export function createTrixWixBackendFetch({invoke,hostedScopedConsentQualificationEnabled=false} = {}) {
 if(typeof invoke !== 'function'||typeof hostedScopedConsentQualificationEnabled!=='boolean')throw Error('TRIX_WIX_INVOKER_REQUIRED');
 return async (url,options = {}) => {
  const fail = () => {throw Error('TRIX_WIX_TRANSPORT_UNAVAILABLE')};
  let target;
  try{target = new URL(url)}catch{fail()}
  if(target.origin !== ORIGIN || target.href !== url || target.search || target.hash ||
     !(routes.has(options.method+' '+target.pathname)||
        (hostedScopedConsentQualificationEnabled&&scopedRoutes.has(options.method+' '+target.pathname)))||
     options.signal?.aborted)fail();
  const headers = options.headers ?? {};
  if(!headers || typeof headers !== 'object' || Array.isArray(headers) ||
     Object.keys(headers).some(k=>!['Authorization','Content-Type','Idempotency-Key'].includes(k)))fail();
  let response;
  try {
   response = await invoke({method:options.method,path:target.pathname,headers,
    ...(options.body === undefined ? {} : {body:options.body})});
  }catch{fail()}
  if(options.signal?.aborted || !response || !Number.isInteger(response.status) ||
     response.status < 100 || response.status > 599)fail();
  const status = response.status;
  const body = status === 200 ? response.body : null;
  if(status === 200 && (!body || typeof body !== 'object' || Array.isArray(body)))fail();
  return Object.freeze({
   status,url,redirected:false,
   headers:Object.freeze({get:name=>String(name).toLowerCase() === 'content-type' ? 'application/json' : null}),
   json:async()=>body,
  });
 };
}
