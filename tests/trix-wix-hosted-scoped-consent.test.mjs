import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createGoogleStagingTransport,STAGING_ORIGIN} from '../backend/trixGoogleStagingTransportCore.js';
import {createTrixWixBackendFetch} from '../public/trixWixBackendFetch.js';
import {createTrixHttpSessionBridge} from '../public/trixHttpSessionBridge.js';
import {createTrixPageController} from '../public/trixPageController.js';
import {bindTrixPage} from '../public/trixPageBinding.js';

const H='health-memory',T='international-transfer';
const prefix='/v1/independent/scoped-consent/';
const human='S'.repeat(43),google='Bearer Synthetic.google.token';
const headers={Authorization:'Bearer '+human};
const digest=scope=>(scope===H?'a':'b').repeat(64);
const purpose=scope=>scope===H?'HEALTH_DATA_AND_CLINICAL_MEMORY':'INTERNATIONAL_DATA_TRANSFER';
const version=scope=>scope===H?'TRIX-V1-HEALTH-MEMORY-v1':'TRIX-V1-INTERNATIONAL-TRANSFER-v1';
const body=(scope,action='ACCEPT',revision=0)=>JSON.stringify({
 action,expected_revision:revision,expected_notice_sha256:digest(scope),
});
const request=(path=prefix+H,method='GET',extra={})=>({path,method,headers,...extra});
const notice=scope=>({
 artifact_id:'TRIX-V1-CONSENT-UNIFIED-001',scope,purpose:purpose(scope),
 consent_version:version(scope),notice_sha256:digest(scope),locale:'pt-BR',
 title:'Consentimento '+scope,notice:'Texto sintético '+scope,acceptance_label:'Confirmo o aceite',
 rights:'Direito de retirar',contact:'medicatrix2025@gmail.com',
 privacy_policy_url:'https://www.medicatrixnaturae.com.br/pol%C3%ADtica-de-privacidade',
 qualification_only:true,clinical_processing_enabled:false,international_transfer_enabled:false,preselected:false,
});
const current=(status,revision)=>({status,revision,active:status==='ACCEPTED',
 context_reference:revision?'synthetic:'+revision:null});
const read=(scope,record)=>({schema_version:'trix.scoped.consent.read.v1',notice:notice(scope),current:record});
const receipt=(scope,record)=>({schema_version:'trix.scoped.consent.write.v1',qualification_only:true,
 scope,purpose:purpose(scope),consent_version:version(scope),notice_sha256:digest(scope),...record});

function harness({flag=true,override}={}){
 let credentials=0,logged=false;
 const records={[H]:current('NOT_ACCEPTED',0),[T]:current('NOT_ACCEPTED',0)},calls=[];
 const transport=createGoogleStagingTransport({
  hostedScopedConsentQualificationEnabled:flag,
  getGoogleBearer:async()=>{credentials++;return google},
  fetchImpl:async(url,options)=>{
   const path=new URL(url).pathname;calls.push({path,options});
   assert.equal(options.headers['X-Serverless-Authorization'],google);
   let status=200,value;
   if(path.endsWith('/password')){logged=true;value={token_type:'Bearer',session_token:human,expires_in:43200}}
   else if(!logged){status=401;value={}}
   else if(path.endsWith('/session'))value={status:'authenticated'};
   else if(path.endsWith('/logout')){logged=false;value={status:'logged_out'}}
   else if(path.endsWith('/conversation-consent'))value={schema_version:'native.conversation.consent.read.v1',current:current('WITHDRAWN',2)};
   else if(path.startsWith(prefix)){
    const scope=path.slice(prefix.length);assert.ok([H,T].includes(scope));
    if(options.method==='get')value=read(scope,records[scope]);
    else{
     const payload=JSON.parse(options.body),record=records[scope];
     if(payload.expected_revision!==record.revision||payload.expected_notice_sha256!==digest(scope)||record.status==='WITHDRAWN'){
      status=409;value={error:'synthetic conflict'};
     }else{
      const next=current(payload.action==='ACCEPT'?'ACCEPTED':'WITHDRAWN',record.revision+1);
      records[scope]=next;value=receipt(scope,next);
     }
    }
   }else throw Error('Unexpected route');
   if(override&&path.startsWith(prefix)&&status===200)value=override(value);
   return {status,url,json:async()=>value};
  },
 });
 return {transport,calls,records,get credentials(){return credentials}};
}

test('scope routes are disabled by default at both transport boundaries',async()=>{
 const f=harness({flag:false});assert.equal((await f.transport(request())).status,400);
 assert.equal((await f.transport(request(prefix+H,'POST',{body:body(H)}))).status,400);
 assert.equal(f.credentials,0);
 let invoked=0;
 const fetch=createTrixWixBackendFetch({invoke:async()=>{invoked++}});
 await assert.rejects(fetch(STAGING_ORIGIN+prefix+H,{method:'GET',headers}));
 assert.equal(invoked,0);
});

test('hosted scope bridge cannot use other destinations or local opt-in',()=>{
 const fetchImpl=()=>{throw Error('No I/O')};
 for(const opts of [
  {apiOrigin:'https://api.synthetic.invalid',hostedScopedConsentQualificationEnabled:true},
  {apiOrigin:'https://other.invalid',hostedScopedConsentQualificationEnabled:true},
  {apiOrigin:STAGING_ORIGIN,scopedConsentQualificationEnabled:true},
  {apiOrigin:STAGING_ORIGIN,scopedConsentQualificationEnabled:true,hostedScopedConsentQualificationEnabled:true},
  {apiOrigin:STAGING_ORIGIN,hostedScopedConsentQualificationEnabled:'true'},
 ])assert.throws(()=>createTrixHttpSessionBridge({...opts,fetchImpl}),/CONFIGURATION/);
});

for(const [label,req,status] of [
 ['missing human bearer',request(prefix+H,'GET',{headers:{}}),401],
 ['unknown scope',request(prefix+'ordinary'),400],
 ['scope query',request(prefix+H+'?person_reference=other'),400],
 ['unknown method',request(prefix+H,'DELETE'),400],
 ['GET body',request(prefix+H,'GET',{body:'{}'}),400],
 ['malformed POST',request(prefix+H,'POST',{body:'{'}),400],
 ['forged person',request(prefix+H,'POST',{body:JSON.stringify({...JSON.parse(body(H)),person_reference:'other'})}),400],
 ['invalid digest',request(prefix+H,'POST',{body:JSON.stringify({...JSON.parse(body(H)),expected_notice_sha256:'bad'})}),400],
 ['boolean revision',request(prefix+H,'POST',{body:JSON.stringify({...JSON.parse(body(H)),expected_revision:true})}),400],
 ['stale acceptance shape',request(prefix+H,'POST',{body:body(H,'ACCEPT',1)}),400],
 ['withdrawal with no acceptance',request(prefix+H,'POST',{body:body(H,'WITHDRAW',0)}),400],
 ['Google header injection',request(prefix+H,'GET',{headers:{...headers,'X-Serverless-Authorization':google}}),400],
 ['bootstrap',request('/v1/native/bootstrap','POST'),503],
 ['text',request('/v1/native/text-turns','POST'),503],
 ['OTP',request('/v1/independent/authentication/otp/issue','POST'),400],
])test(label+' fails before credentials or upstream access',async()=>{
 const f=harness();assert.equal((await f.transport(req)).status,status);
 assert.equal(f.credentials,0);assert.equal(f.calls.length,0);
});

test('wrong qualification flag in upstream notice is rejected',async()=>{
 const f=harness({override:value=>({...value,notice:{...value.notice,qualification_only:false}})});
 await f.transport(request('/v1/independent/authentication/password','POST',{
  headers:{},body:JSON.stringify({cpf:'52998224725',password:'Synthetic-password-only!'})}));
 await assert.rejects(f.transport(request()),/UNAVAILABLE/);
});

class Element{
 constructor(id){this.id=id;this.value='';this.text='';this.checked=true;this.visible=true;this.events={}}
 enable(){this.enabled=true}disable(){this.enabled=false}
 async show(){this.visible=true}async hide(){this.visible=false}
 async expand(){}async collapse(){}
 onClick(fn){this.events.click=fn}onChange(fn){this.events.change=fn}
 onCustomValidation(){}resetValidityIndication(){}
}
const settled=()=>new Promise(resolve=>setImmediate(resolve));

test('mocked complete administrative Wix transport, with ordinary withdrawal preserved',async()=>{
 const f=harness();let bridge;
 const fetchImpl=createTrixWixBackendFetch({invoke:f.transport,hostedScopedConsentQualificationEnabled:true});
 const elements={},$w=selector=>elements[selector.slice(1)]||(elements[selector.slice(1)]=new Element(selector.slice(1)));
 bindTrixPage($w,{configured:true,createBridge:()=>bridge=createTrixHttpSessionBridge({
  apiOrigin:STAGING_ORIGIN,fetchImpl,hostedScopedConsentQualificationEnabled:true}),
  randomId:()=> 'synthetic',createController:createTrixPageController,scopedConsentQualificationEnabled:true});
 const e=elements;await settled();
 e.inputTrixCpf.value='52998224725';e.inputTrixPassword.value='Synthetic-password-only!';
 await e.btnTrixLogin.events.click();await settled();
 assert.equal(e.btnTrixScopedConsentRefresh.enabled,true);
 await e.btnTrixScopedConsentRefresh.events.click();await settled();
 for(const name of ['Health','Transfer']){
  assert.equal(e['checkTrix'+name+'Consent'].checked,false);
  assert.equal(e['btnTrix'+name+'Consent'].enabled,false);
 }
 const choose=async name=>{
  const check=e['checkTrix'+name+'Consent'],button=e['btnTrix'+name+'Consent'];
  check.checked=true;check.events.change();assert.equal(button.enabled,true);
  await button.events.click();await settled();assert.equal(check.checked,false);
 };
 await choose('Health');assert.equal(f.records[H].status,'ACCEPTED');
 assert.equal(f.records[T].status,'NOT_ACCEPTED');
 await choose('Transfer');assert.equal(f.records[T].status,'ACCEPTED');
 await choose('Health');assert.equal(f.records[H].status,'WITHDRAWN');
 assert.equal(f.records[T].status,'ACCEPTED');assert.match(e.txtTrixHealthConsent.text,/Retirado/);
 assert.equal((await bridge.request('consentRead')).body.current.status,'WITHDRAWN');
 await choose('Transfer');assert.equal(f.records[T].status,'WITHDRAWN');
 assert.equal((await bridge.writeScopedConsent(H,{action:'ACCEPT',expected_revision:0,expected_notice_sha256:digest(H)})).status,409);
 await e.btnTrixLogout.events.click();await settled();
 assert.equal(e.txtTrixHealthConsent.text,'');assert.equal(e.txtTrixTransferConsent.visible,false);
 assert.equal(f.calls.some(c=>c.path.endsWith('/bootstrap')||c.path.endsWith('/text-turns')),false);
 assert.equal(JSON.stringify(elements).includes(google),false);
});

const wrapper=await readFile(new URL('../backend/trixGoogleStagingTransport.web.js',import.meta.url),'utf8');
test('existing and new web-method wrappers stay admin only in the candidate source',()=>{
 assert.match(wrapper,/dispatchGoogleStaging\s*=\s*webMethod\(\s*Permissions\.Admin/);
 assert.match(wrapper,/dispatchGoogleScopedConsentStaging\s*=\s*webMethod\(\s*Permissions\.Admin/);
 assert.doesNotMatch(wrapper,/Permissions\.Anyone|Permissions\.SiteMember/);
});

const page=(await readFile(new URL('../velo/conversation-page-google-scoped-consent-qualification.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'');
for(const mode of ['Site','Preview'])test('candidate page only opts into hosted scope in '+mode,async()=>{
 let initialize,configuration,bridgeOptions,fetchOptions,invoked=0;
 const old=()=>{invoked++},scoped=()=>{invoked++};
 new Function('$w','wixWindowFrontend','createTrixPageController','bindTrixPage','prepareTrixConsentNotice','createTrixConsentView','createTrixAccessMonitor','createTrixWixBackendFetch','createTrixHttpSessionBridge','dispatchGoogleStaging','dispatchGoogleScopedConsentStaging','console',page)(
  {onReady:fn=>{initialize=fn}},{viewMode:mode},()=>{},(_w,options)=>{configuration=options;return{}},()=>{},
  ()=>({reset:async()=>{}}),()=>({start:()=>{},stop:()=>{}}),
  options=>{fetchOptions=options;return()=>{}},options=>{bridgeOptions=options;return{}},old,scoped,
  {log:()=>{},error:msg=>{throw Error(msg)}},
 );
 await initialize();const preview=mode==='Preview';
 assert.equal(configuration.configured,preview);
 assert.equal(configuration.scopedConsentQualificationEnabled,preview);
 assert.equal(fetchOptions.hostedScopedConsentQualificationEnabled,preview);
 assert.equal(fetchOptions.invoke,preview?scoped:old);
 assert.equal(typeof configuration.createBridge,preview?'function':'undefined');
 if(preview){configuration.createBridge();assert.equal(bridgeOptions.hostedScopedConsentQualificationEnabled,true)}
 assert.equal(invoked,0);
});
