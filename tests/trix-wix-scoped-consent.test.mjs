import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrixHttpSessionBridge} from '../public/trixHttpSessionBridge.js';
import {createTrixPageController} from '../public/trixPageController.js';
import {bindTrixPage} from '../public/trixPageBinding.js';
import {prepareScopedConsent,SCOPED_CONSENT_ORIGIN} from '../public/trixScopedConsent.js';

const H='health-memory',T='international-transfer',token='A'.repeat(43);
const credentials={cpf:'52998224725',password:'Synthetic-only-password!'};
const digest=scope=>(scope===H?'a':'b').repeat(64);
const purpose=scope=>scope===H?'HEALTH_DATA_AND_CLINICAL_MEMORY':'INTERNATIONAL_DATA_TRANSFER';
const version=scope=>scope===H?'TRIX-V1-HEALTH-MEMORY-v1':'TRIX-V1-INTERNATIONAL-TRANSFER-v1';
const notice=scope=>({
 artifact_id:'TRIX-V1-CONSENT-UNIFIED-001',scope,purpose:purpose(scope),
 consent_version:version(scope),notice_sha256:digest(scope),locale:'pt-BR',
 title:'Consentimento '+scope,notice:'Texto sintético '+scope,acceptance_label:'Confirmo o aceite '+scope,
 rights:'Direito de revogar',contact:'medicatrix2025@gmail.com',
 privacy_policy_url:'https://www.medicatrixnaturae.com.br/pol%C3%ADtica-de-privacidade',
 qualification_only:true,clinical_processing_enabled:false,international_transfer_enabled:false,preselected:false,
});
const current=(status,revision)=>({status,revision,active:status==='ACCEPTED',
 context_reference:revision?'synthetic:'+revision:null});
const read=(scope,record=current('NOT_ACCEPTED',0))=>({schema_version:'trix.scoped.consent.read.v1',
 notice:notice(scope),current:record});
const receipt=(scope,record)=>({schema_version:'trix.scoped.consent.write.v1',qualification_only:true,
 scope,purpose:purpose(scope),consent_version:version(scope),notice_sha256:digest(scope),...record});
const response=(body,status=200)=>({status,headers:{get:()=> 'application/json'},json:async()=>body});
const scopedUrl='/v1/independent/scoped-consent/';
function harness({ordinary='NOT_ACCEPTED',onRead,onWrite,flag=true}={}){
 const records={[H]:current('NOT_ACCEPTED',0),[T]:current('NOT_ACCEPTED',0)},calls=[];
 const fetchImpl=async(url,options)=>{
  const path=new URL(url).pathname,body=options.body===undefined?null:JSON.parse(options.body);
  calls.push({path,method:options.method,body,headers:options.headers});
  if(path.endsWith('/password'))return response({token_type:'Bearer',session_token:token,expires_in:3600});
  assert.equal(options.headers.Authorization,'Bearer '+token);
  if(path.endsWith('/logout'))return response({status:'logged_out'});
  if(path==='/v1/native/conversation-consent')return response({
   schema_version:'native.conversation.consent.read.v1',current:current(ordinary,ordinary==='NOT_ACCEPTED'?0:1),
  });
  if(path==='/v1/native/bootstrap')return response({
   session:{schema_version:'native.session.binding.v1',session_id:'s'},
   conversation:{schema_version:'native.conversation.binding.v1',session_id:'s',conversation_id:'c'},
  });
  if(path.startsWith(scopedUrl)){
   const scope=path.slice(scopedUrl.length);assert.ok([H,T].includes(scope));
   if(options.method==='GET'){
    const result=read(scope,records[scope]);
    return onRead?onRead(scope,result):response(result);
   }
   assert.deepEqual(Object.keys(body).sort(),['action','expected_notice_sha256','expected_revision']);
   assert.equal(body.expected_notice_sha256,digest(scope));
   if(onWrite)return onWrite(scope,body,records);
   const prior=records[scope];
   if(prior.revision!==body.expected_revision||prior.status==='WITHDRAWN')return response(null,409);
   const next=current(body.action==='ACCEPT'?'ACCEPTED':'WITHDRAWN',prior.revision+1);
   records[scope]=next;
   return response(receipt(scope,next));
  }
  throw Error('unexpected route');
 };
 const bridge=createTrixHttpSessionBridge({apiOrigin:SCOPED_CONSENT_ORIGIN,fetchImpl,
  scopedConsentQualificationEnabled:flag});
 return {bridge,records,calls};
}
function controller(s){
 const states=[];
 const c=createTrixPageController({configured:true,createBridge:()=>s.bridge,
  scopedConsentQualificationEnabled:true,randomId:()=> 'synthetic',render:v=>states.push(v)});
 return {c,states};
}

test('scope endpoints are disabled by default, and real origin opt-in is rejected',async()=>{
 const s=harness({flag:false});await s.bridge.login(credentials);
 await assert.rejects(s.bridge.readScopedConsent(H),/DISABLED/);
 await assert.rejects(s.bridge.writeScopedConsent(H,{action:'ACCEPT',expected_revision:0,
  expected_notice_sha256:digest(H)}),/DISABLED/);
 assert.equal(s.calls.length,1);
 assert.throws(()=>createTrixHttpSessionBridge({apiOrigin:'https://trix-api-staging-szj4l7qc5q-rj.a.run.app',
  fetchImpl:()=>{throw Error('must not fetch')},scopedConsentQualificationEnabled:true}),/CONFIGURATION/);
});
test('independent consent flow without ordinary acceptance, balance or bootstrap',async()=>{
 const s=harness(),{c,states}=controller(s);assert.equal(await c.login(credentials),true);
 assert.equal(states.at(-1).phase,'CONSENT_REQUIRED');
 assert.equal(await c.refreshScopedConsents(),true);
 assert.equal(states.at(-1).scopedConsents[H].active,false);
 assert.equal(await c.transitionScopedConsent(H,{action:'ACCEPT',confirmed:false,noticeSha256:digest(H)}),false);
 assert.equal(await c.transitionScopedConsent(H,{action:'ACCEPT',confirmed:true,noticeSha256:digest(T)}),false);
 assert.equal(await c.transitionScopedConsent(H,{action:'ACCEPT',confirmed:true,noticeSha256:digest(H)}),true);
 assert.equal(states.at(-1).scopedConsents[T].status,'NOT_ACCEPTED');
 assert.equal(await c.transitionScopedConsent(T,{action:'ACCEPT',confirmed:true,noticeSha256:digest(T)}),true);
 assert.equal(await c.transitionScopedConsent(H,{action:'WITHDRAW',confirmed:true,noticeSha256:digest(H)}),true);
 assert.equal(states.at(-1).scopedConsents[T].active,true);
 assert.equal(states.at(-1).scopedConsents[H].status,'WITHDRAWN');
 assert.equal(await c.transitionScopedConsent(H,{action:'ACCEPT',confirmed:true,noticeSha256:digest(H)}),false);
 assert.equal(s.calls.filter(c=>c.path.startsWith(scopedUrl)&&c.method==='POST').length,3);
 assert.equal(s.calls.some(c=>c.path.endsWith('/bootstrap')||c.path.endsWith('/access')||c.path.endsWith('/text-turns')),false);
 assert.equal(JSON.stringify(states).includes(token),false);
 await c.logout();assert.equal(states.at(-1).scopedConsents,null);
});
test('withdrawal remains available even after ordinary consent was withdrawn',async()=>{
 const s=harness({ordinary:'WITHDRAWN'}),{c,states}=controller(s);
 s.records[T]=current('ACCEPTED',1);await c.login(credentials);assert.equal(await c.refreshScopedConsents(),true);
 assert.equal(await c.transitionScopedConsent(T,{action:'WITHDRAW',confirmed:true,noticeSha256:digest(T)}),true);
 assert.equal(states.at(-1).scopedConsents[T].status,'WITHDRAWN');
});
test('malformed or unsafe notice never becomes presentable',()=>{
 for(const change of [{scope:T},{purpose:purpose(T)},{consent_version:version(T)},{qualification_only:false},
  {clinical_processing_enabled:true},{international_transfer_enabled:true},{preselected:true},{notice_sha256:'bad'},
  {privacy_policy_url:'https://unexpected.invalid'},{acceptance_label:''}]){
  const result=read(H);Object.assign(result.notice,change);
  assert.throws(()=>prepareScopedConsent(H,result),/INVALID/);
 }
 for(const change of [{revision:1},{active:true},{context_reference:'forged'}]){
  const result=read(H);Object.assign(result.current,change);
  assert.throws(()=>prepareScopedConsent(H,result),/INVALID/);
 }
});
test('strict scope and action validation cannot send forged request',async()=>{
 const s=harness();await s.bridge.login(credentials);
 const payload={action:'ACCEPT',expected_revision:0,expected_notice_sha256:digest(H)};
 for(const body of [{...payload,person_reference:'other'},{...payload,expected_revision:true},
  {...payload,expected_revision:1},{...payload,expected_notice_sha256:'bad'}])
  await assert.rejects(s.bridge.writeScopedConsent(H,body),/INVALID/);
 await assert.rejects(s.bridge.readScopedConsent('../access'),/INVALID/);
 assert.equal(s.calls.length,1);
});
test('mismatched receipt and stale readback are not reported as accepted',async()=>{
 for(const bad of ['receipt','readback']){
  const s=harness({onWrite:(scope,body,records)=>{
   const next=current('ACCEPTED',1);
   if(bad==='readback')records[scope]={...next,context_reference:'other'};
   const result=receipt(scope,next);if(bad==='receipt')result.notice_sha256=digest(T);
   return response(result);
  }}),{c,states}=controller(s);
  await c.login(credentials);await c.refreshScopedConsents();
  assert.equal(await c.transitionScopedConsent(H,{action:'ACCEPT',confirmed:true,noticeSha256:digest(H)}),false);
  assert.equal(states.at(-1).scopedStatus,'UNAVAILABLE');assert.equal(states.at(-1).scopedConsents,null);
 }
});
test('late scoped read after logout never restores the panel',async()=>{
 let release;
 const s=harness({onRead:(scope,result)=>new Promise(resolve=>{release=()=>resolve(response(result))})}),
  {c,states}=controller(s);
 await c.login(credentials);const pending=c.refreshScopedConsents();await c.logout();release();
 assert.equal(await pending,false);assert.equal(states.at(-1).phase,'SIGNED_OUT');
 assert.equal(states.at(-1).scopedConsents,null);
});
test('401 during specific consent read signs out and clears the panel',async()=>{
 const s=harness({onRead:()=>response(null,401)}),{c,states}=controller(s);
 await c.login(credentials);assert.equal(await c.refreshScopedConsents(),false);
 assert.equal(states.at(-1).phase,'SIGNED_OUT');assert.equal(states.at(-1).scopedConsents,null);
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
test('existing Velo binding presents separate unchecked choices and confirms server readback',async()=>{
 const s=harness(),e={},$w=selector=>e[selector.slice(1)]||(e[selector.slice(1)]=new Element(selector.slice(1)));
 bindTrixPage($w,{configured:true,createBridge:()=>s.bridge,randomId:()=> 'synthetic',
  createController:createTrixPageController,scopedConsentQualificationEnabled:true});
 await settled();assert.equal(e.btnTrixHealthConsent.visible,false);
 e.inputTrixCpf.value=credentials.cpf;e.inputTrixPassword.value=credentials.password;
 await e.btnTrixLogin.events.click();await settled();
 assert.equal(e.btnTrixScopedConsentRefresh.enabled,true);
 await e.btnTrixScopedConsentRefresh.events.click();await settled();
 assert.equal(e.checkTrixHealthConsent.checked,false);assert.equal(e.checkTrixTransferConsent.checked,false);
 assert.equal(e.btnTrixHealthConsent.enabled,false);assert.equal(e.btnTrixTransferConsent.enabled,false);
 assert.match(e.txtTrixHealthConsent.text,/Texto sintético health-memory/);
 await e.btnTrixHealthConsent.events.click();
 assert.equal(s.calls.filter(c=>c.path.startsWith(scopedUrl)&&c.method==='POST').length,0);
 e.checkTrixHealthConsent.checked=true;e.checkTrixHealthConsent.events.change();
 assert.equal(e.btnTrixHealthConsent.enabled,true);assert.equal(e.btnTrixTransferConsent.enabled,false);
 await e.btnTrixHealthConsent.events.click();await settled();
 assert.match(e.txtTrixHealthConsent.text,/Autorizado/);
 assert.equal(e.checkTrixHealthConsent.checked,false);
 e.checkTrixHealthConsent.checked=true;e.checkTrixHealthConsent.events.change();
 await e.btnTrixHealthConsent.events.click();await settled();
 assert.match(e.txtTrixHealthConsent.text,/Retirado/);assert.equal(e.btnTrixHealthConsent.visible,false);
 await e.btnTrixLogout.events.click();await settled();
 assert.equal(e.txtTrixHealthConsent.text,'');assert.equal(e.txtTrixTransferConsent.visible,false);
 assert.equal(e.checkTrixTransferConsent.checked,false);
});
test('duplicate transition and late response after logout cannot enable a consent panel',async()=>{
 let release;
 const s=harness({onWrite:(scope,body)=>new Promise(resolve=>{
  release=()=>resolve(response(receipt(scope,current('ACCEPTED',1))));
 })}),{c,states}=controller(s);
 await c.login(credentials);await c.refreshScopedConsents();
 const selection={action:'ACCEPT',confirmed:true,noticeSha256:digest(H)};
 const pending=c.transitionScopedConsent(H,selection);
 assert.equal(await c.transitionScopedConsent(H,selection),false);
 await c.logout();release();
 assert.equal(await pending,false);
 assert.equal(states.at(-1).phase,'SIGNED_OUT');assert.equal(states.at(-1).scopedConsents,null);
 assert.equal(s.calls.filter(c=>c.path.startsWith(scopedUrl)&&c.method==='POST').length,1);
});
