import test from 'node:test';
import assert from 'node:assert/strict';
import {bindTrixPage} from '../public/trixPageBinding.js';
import {createTrixPageController} from '../public/trixPageController.js';
import {createTrixConsentView} from '../public/trixConsentView.js';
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
class Element{
 constructor(id){this.id=id;this.value='';this.text='';this.checked=false;this.visible=true;this.events={}}
 enable(){this.enabled=true}disable(){this.enabled=false}
 async show(){this.visible=true}async hide(){this.visible=false}
 async expand(){}async collapse(){}
 onClick(fn){this.events.click=fn}onChange(fn){this.events.change=fn}
 onCustomValidation(){}resetValidityIndication(){}
}
async function setup({accepted=false,enabled=false,invalid=false}={}){
 const e={};const $w=s=>e[s.slice(1)]||(e[s.slice(1)]=new Element(s.slice(1)));
 const view=createTrixConsentView($w,{prepareNotice:prepareTrixConsentNotice});await view.reset();
 let status=accepted?'ACCEPTED':'NOT_ACCEPTED',revision=accepted?1:0;
 const calls=[];
 const bridge={login:async()=>{},close(){},logout:async()=>({revocationConfirmed:true}),
 request:async(kind,args)=>{
 calls.push({kind,args});
 if(kind==='consentRead'){
 const body=payload();body.current={status,revision,active:status==='ACCEPTED'};
 body.notice.activation.user_interface_enabled=enabled;
 if(invalid)delete body.notice.notice.scope;
 return {ok:true,body};
 }
 if(kind==='bootstrap')return {ok:true,body:{session:{session_id:'s'},conversation:{session_id:'s',conversation_id:'c'}}};
 if(kind==='consentWrite'){status=args.body.action==='ACCEPT'?'ACCEPTED':'WITHDRAWN';revision++;
 return {ok:true,body:{schema_version:'native.conversation.consent.v1',status,revision}};}
 }};
 const controller=bindTrixPage($w,{createController:createTrixPageController,configured:true,
 createBridge:()=>bridge,randomId:()=> 'test',consentView:view});
 const login=async()=>{
 e.inputTrixCpf.value='52998224725';e.inputTrixPassword.value='Synthetic-only-password-2026!';
 await e.btnTrixLogin.events.click();
 };
 return {e,view,controller,calls,login};
}
test('authenticated notice is displayed but disabled canonical UI cannot accept',async()=>{
 const s=await setup();await s.login();
 assert.equal(s.e.txtTrixConsentTitle.text,'Aviso sintético de teste');
 s.e.checkTrixConsent.checked=true;s.e.checkTrixConsent.events.change();
 assert.equal(s.e.btnTrixConsent.enabled,false);
 await s.e.btnTrixConsent.events.click();
 assert.equal(s.calls.some(c=>c.kind==='consentWrite'),false);
});
test('explicit synthetic UI flag and checked notice allow confirmed acceptance',async()=>{
 const s=await setup({enabled:true});await s.login();
 s.e.checkTrixConsent.checked=true;s.e.checkTrixConsent.events.change();
 assert.equal(s.e.btnTrixConsent.enabled,true);
 await s.e.btnTrixConsent.events.click();
 assert.equal(s.e.btnTrixSend.enabled,true);
 assert.equal(s.calls.filter(c=>c.kind==='bootstrap').length,1);
});
test('malformed notice blocks ready state even with accepted server consent',async()=>{
 const s=await setup({accepted:true,invalid:true});await s.login();
 assert.equal(s.e.btnTrixSend.enabled,false);
 assert.equal(s.calls.some(c=>c.kind==='bootstrap'),false);
 assert.equal(s.view.isCurrentNoticePresented(),false);
});
test('logout clears displayed notice and readiness',async()=>{
 const s=await setup({accepted:true,enabled:true});await s.login();
 assert.equal(s.view.isCurrentNoticePresented(),true);
 await s.e.btnTrixLogout.events.click();await s.view.reset();
 assert.equal(s.e.txtTrixConsentNotice.text,'');
 assert.equal(s.view.isCurrentNoticePresented(),false);
});
test('real panel confirmation delegates withdrawal and requires matching readback',async()=>{
 const s=await setup({accepted:true});await s.login();
 const pending=s.e.btnTrixWithdrawConsent.events.click();
 s.e.btnTrixConfirmWithdraw.events.click();await pending;
 assert.match(s.e.txtTrixStatus.text,/Consentimento retirado/);
 assert.equal(s.e.btnTrixSend.enabled,false);
 assert.equal(s.calls.filter(c=>c.kind==='consentWrite').length,1);
});
test('logout cancels pending panel confirmation without withdrawal request',async()=>{
 const s=await setup({accepted:true});await s.login();
 const pending=s.e.btnTrixWithdrawConsent.events.click();
 await s.e.btnTrixLogout.events.click();await pending;
 assert.equal(s.calls.some(c=>c.kind==='consentWrite'),false);
 assert.equal(s.e.txtTrixConsentNotice.text,'');
});
