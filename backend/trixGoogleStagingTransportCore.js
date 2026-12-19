/* Administrative staging transport. No provider, storage, cookies or arbitrary URLs. */
export const STAGING_ORIGIN = 'https://trix-api-staging-szj4l7qc5q-rj.a.run.app';
const allowed = new Set([
 'POST /v1/independent/authentication/password',
 'GET /v1/independent/authentication/session',
 'POST /v1/independent/authentication/logout',
 'GET /v1/independent/access',
 'GET /v1/native/conversation-consent',
 'POST /v1/native/conversation-consent',
]);
const disabled = new Set(['POST /v1/native/bootstrap','POST /v1/native/text-turns']);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const result = (status, body = null) => ({status, body});

export function createGoogleStagingTransport({getGoogleBearer,fetchImpl} = {}) {
 if(typeof getGoogleBearer !== 'function' || typeof fetchImpl !== 'function')
  throw Error('TRIX_STAGING_TRANSPORT_CONFIGURATION');

 return async request => {
  if(!object(request) || Object.keys(request).some(k=>!['method','path','headers','body'].includes(k)))
   return result(400);
  const {method,path,body} = request;
  const route = method + ' ' + path;
  if(disabled.has(route))return result(503);
  if(!allowed.has(route))return result(400);
  const headers = request.headers ?? {};
  if(!object(headers) || Object.keys(headers).some(k=>!['Authorization','Content-Type'].includes(k)) ||
     Object.values(headers).some(v=>typeof v !== 'string' || /[\r\n]/.test(v)) ||
     (headers['Content-Type'] !== undefined && headers['Content-Type'] !== 'application/json'))
   return result(400);
  const login = path === '/v1/independent/authentication/password';
  if(login && headers.Authorization !== undefined)return result(400);
  if(!login && !/^Bearer [A-Za-z0-9_-]{43}$/.test(headers.Authorization ?? ''))return result(401);
  if(body !== undefined && (typeof body !== 'string' || body.length > 4096))return result(400);
  if(method === 'GET' && body !== undefined)return result(400);
  if(path.endsWith('/logout') && body !== undefined)return result(400);
  if(login || (method === 'POST' && path.endsWith('/conversation-consent'))) {
   let parsed;
   try{parsed = JSON.parse(body)}catch{return result(400)}
   if(!object(parsed))return result(400);
   if(login) {
    if(Object.keys(parsed).length !== 2 || Object.keys(parsed).some(k=>!['cpf','password'].includes(k)) || typeof parsed.cpf !== 'string' ||
       !/^[0-9]{11}$/.test(parsed.cpf) || typeof parsed.password !== 'string' ||
       parsed.password.length < 15 || parsed.password.length > 128)return result(400);
   } else if(Object.keys(parsed).length !== 2 || Object.keys(parsed).some(k=>!['action','expected_revision'].includes(k)) || !['ACCEPT','WITHDRAW'].includes(parsed.action) ||
       !Number.isSafeInteger(parsed.expected_revision) || parsed.expected_revision < 0 ||
       (parsed.action === 'WITHDRAW' && parsed.expected_revision === 0))return result(400);
  }

  try {
   const google = await getGoogleBearer();
   if(typeof google !== 'string' || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(google))
    throw Error('TRIX_GOOGLE_TOKEN_INVALID');
   const url = STAGING_ORIGIN + path;
   const response = await fetchImpl(url,{
    method:method.toLowerCase(),redirect:'error',
    headers:{...headers,'Cache-Control':'no-store','X-Serverless-Authorization':google},
    ...(body === undefined ? {} : {body}),
   });
   if(response.url !== url || !Number.isInteger(response.status) || response.status < 100 || response.status > 599)
    throw Error('TRIX_STAGING_RESPONSE_INVALID');
   // Error bodies and all response headers remain on the backend.
   if(response.status !== 200)return result(response.status);
   const value = await response.json();
   if(!object(value) || JSON.stringify(value).includes(google.slice(7)))
    throw Error('TRIX_STAGING_RESPONSE_REJECTED');
   return result(200,value);
  } catch {
   throw Error('TRIX_STAGING_TRANSPORT_UNAVAILABLE');
  }
 };
}
