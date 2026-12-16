import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareTrixConsentNotice} from '../public/trixConsentNotice.js';
function payload(){
 return {
  schema_version:'native.conversation.consent.read.v1',
  notice:{
   artifact_id:'P0A-NATIVE-ORDINARY-CONVERSATION-NOTICE',version:'1.0',
   consent_version:'NATIVE-ORDINARY-CONVERSATION-v1',purpose:'ORDINARY_NATIVE_CONVERSATION',
   title:'Aviso sintético de teste',locale:'pt-BR',
   notice:{
    ai_participation:'Participação IA: texto fictício.',
    scope:'Escopo fictício.',
    limits:'Limites fictícios, sem concessão de autoridade.',
    human_help:'Ajuda humana fictícia.',
    withdrawal:'Retirada fictícia.',
    material_change:'Mudança de versão fictícia.',
   },
   activation:{collection_endpoint_enabled:true,user_interface_enabled:false,runtime_gate_enabled:false},
   rules:{withdrawal_supported:true},
  },
  current:{status:'NOT_ACCEPTED',revision:0,active:false,context_reference:null},
 };
}
test('all server notice fields are displayed exactly in canonical order without mutating input',()=>{
 const input=payload(),original=structuredClone(input);
 const result=prepareTrixConsentNotice(input);
 assert.equal(result.title,input.notice.title);
 assert.equal(result.text,Object.values(input.notice.notice).join('\n\n'));
 assert.equal(result.expectedRevision,0);
 assert.deepEqual(input,original);
 assert.equal(Object.isFrozen(result),true);
});
test('presenting notice does not turn on canonical UI or runtime gates',()=>{
 const result=prepareTrixConsentNotice(payload());
 assert.equal(result.serverCollectionEnabled,false);
 assert.equal(result.serverRuntimeEnabled,false);
 assert.equal(result.withdrawalSupported,true);
});
for(const status of ['ACCEPTED','WITHDRAWN','NOT_ACCEPTED','NOT_CURRENT']){
 test('preserves current server consent state '+status,()=>{
  const input=payload();input.current.status=status;input.current.revision=3;
  const result=prepareTrixConsentNotice(input);
  assert.equal(result.consentStatus,status);assert.equal(result.expectedRevision,3);
 });
}
for(const field of ['schema','version','purpose','missing_text','boolean_revision','negative_revision']){
 test('rejects invalid notice material '+field,()=>{
  const input=payload();
  if(field==='schema')input.schema_version='wrong';
  if(field==='version')input.notice.version='2.0';
  if(field==='purpose')input.notice.purpose='ENROLLMENT';
  if(field==='missing_text')delete input.notice.notice.limits;
  if(field==='boolean_revision')input.current.revision=true;
  if(field==='negative_revision')input.current.revision=-1;
  assert.throws(()=>prepareTrixConsentNotice(input),/TRIX_CONSENT_NOTICE_INVALID/);
 });
}
