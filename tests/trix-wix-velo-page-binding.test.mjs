import test from 'node:test';
import assert from 'node:assert/strict';
import {bindTrixPage} from '../public/trixPageBinding.js';
import {createTrixPageController} from '../public/trixPageController.js';
class Element{
 constructor(){this.value='';this.text='';this.checked=false;this.enabled=true;this.visible=true;this.collapsed=false;this.events={}}
 enable(){this.enabled=true} disable(){this.enabled=false}
 show(){this.visible=true} hide(){this.visible=false}
 expand(){this.collapsed=false} collapse(){this.collapsed=true}
 onClick(fn){this.events.click=fn} onChange(fn){this.events.change=fn}
 onCustomValidation(fn){this.validate=fn} resetValidityIndication(){}
}
function setup({configured=true,accepted=true,missing=[],reviewed=false,missingAsObject=false,confirm=async()=>false}={}){
 const elements={};for(const id of [
  'inputTrixCpf','inputTrixPassword','txtTrixStatus','btnTrixLogin','btnTrixCadastro',
  'btnTrixLogout','btnTrixVoice','btnTrixSend','btnTrixEnd','btnTrixConsent',
  'btnTrixWithdrawConsent','checkTrixConsent','inputTrixMessage','txtTrixConversation','txtTrixAccess','txtTrixBalance','btnTrixPlans',
 ])if(!missing.includes(id)){elements[id]=new Element();elements[id].id=id}
 elements.btnTrixPlans.link='/existing-plans';
 elements.btnTrixCadastro.link='/existing-signup';
 const calls=[];let id=0;
 const bridge={
  login:async credentials=>{calls.push(['login',{...credentials}]);return {authenticated:true}},
  close:()=>{},
  logout:async()=>{calls.push(['logout']);return {revocationConfirmed:true}},
  request:async(kind,args)=>{
   calls.push([kind,args]);
   if(kind==='consentRead')return {ok:true,body:{current:{status:accepted?'ACCEPTED':'NOT_ACCEPTED',revision:accepted?1:0}}};
   if(kind==='bootstrap')return {ok:true,body:{session:{session_id:'s'},conversation:{session_id:'s',conversation_id:'c'}}};
   if(kind==='text')return {ok:true,body:{schema_version:'native.text.turn.response.v1',status:'processed',
    interaction_id:args.body.interaction_id,response_class:'NONCLINICAL',text:'<b>Olá</b>'}};
  },
 };
 const controller=bindTrixPage(selector=>{const value=elements[selector.slice(1)];if(!value){if(missingAsObject)return {};throw Error('missing')}return value},{
  createController:createTrixPageController,configured,
  createBridge:()=>{calls.push(['create']);return bridge},
  randomId:()=>String(++id),isCurrentNoticePresented:()=>reviewed,confirmConsentWithdrawal:confirm,
 });
 const login=async()=>{
  elements.inputTrixCpf.value='52998224725';
  elements.inputTrixPassword.value='Synthetic-only-password-2026!';
  await elements.btnTrixLogin.events.click();
 };
 return {elements,calls,controller,login};
}
test('unconfigured binding keeps access disabled and existing navigation links',()=>{
 const s=setup({configured:false});
 assert.equal(s.elements.btnTrixLogin.enabled,false);
 assert.equal(s.elements.btnTrixVoice.enabled,false);
 assert.equal(s.elements.btnTrixSend.enabled,false);
 assert.equal(s.elements.btnTrixLogout.collapsed,true);
 assert.equal(s.elements.btnTrixPlans.link,'/existing-plans');
 assert.equal(s.elements.btnTrixCadastro.link,'/existing-signup');
 assert.deepEqual(s.calls,[]);
});
test('login passes credentials once clears password and changes visible controls',async()=>{
 const s=setup();await s.login();
 assert.equal(s.elements.inputTrixPassword.value,'');
 assert.equal(s.elements.inputTrixCpf.collapsed,true);
 assert.equal(s.elements.btnTrixLogout.collapsed,false);
 assert.equal(s.elements.btnTrixVoice.enabled,false);
 assert.equal(s.elements.btnTrixSend.enabled,true);
 assert.equal(s.calls.filter(c=>c[0]==='login').length,1);
});
test('missing message field is tolerated and keeps send disabled',async()=>{
 const s=setup({missing:['inputTrixMessage']});await s.login();
 assert.equal(s.elements.btnTrixSend.enabled,false);
 await s.elements.btnTrixSend.events.click();
 assert.equal(s.calls.some(c=>c[0]==='text'),false);
});
test('checkbox does not enable acceptance without current notice presentation',async()=>{
 const s=setup({accepted:false});await s.login();
 assert.equal(s.elements.checkTrixConsent.collapsed,false);
 s.elements.checkTrixConsent.checked=true;s.elements.checkTrixConsent.events.change();
 assert.equal(s.elements.btnTrixConsent.enabled,false);
 await s.elements.btnTrixConsent.events.click();
 assert.equal(s.calls.some(c=>c[0]==='consentWrite'),false);
 assert.equal(s.calls.some(c=>c[0]==='bootstrap'),false);
});
test('message response uses plain text property and clears successful input',async()=>{
 const s=setup();await s.login();s.elements.inputTrixMessage.value='Olá';
 await s.elements.btnTrixSend.events.click();
 assert.equal(s.elements.inputTrixMessage.value,'');
 assert.equal(s.elements.txtTrixConversation.text,'Você: Olá\n\nDr. TRIX: <b>Olá</b>');
 assert.equal(s.elements.txtTrixConversation.html,undefined);
});
test('end button signs out clears fields and history',async()=>{
 const s=setup();await s.login();s.elements.inputTrixMessage.value='Olá';
 await s.elements.btnTrixSend.events.click();
 await s.elements.btnTrixEnd.events.click();
 assert.equal(s.elements.inputTrixCpf.value,'');
 assert.equal(s.elements.inputTrixPassword.value,'');
 assert.equal(s.elements.txtTrixConversation.text,'');
 assert.equal(s.elements.btnTrixLogin.collapsed,false);
 assert.equal(s.elements.btnTrixSend.enabled,false);
 assert.equal(s.calls.filter(c=>c[0]==='logout').length,1);
});

test('missing optional Wix selection object does not receive element methods',async()=>{
 const s=setup({missing:['btnTrixLogout','btnTrixVoice','inputTrixMessage','checkTrixConsent'],missingAsObject:true});
 await s.login();
 assert.equal(s.elements.btnTrixSend.enabled,false);
});
test('missing required selection object reports exact ID',()=>{
 assert.throws(()=>setup({missing:['btnTrixLogin'],missingAsObject:true}),/TRIX_ELEMENT_REQUIRED:btnTrixLogin/);
});

test('withdrawal button is hidden before login and default confirmation sends nothing',async()=>{
 const s=setup();assert.equal(s.elements.btnTrixWithdrawConsent.collapsed,true);
 await s.login();assert.equal(s.elements.btnTrixWithdrawConsent.collapsed,false);
 await s.elements.btnTrixWithdrawConsent.events.click();
 assert.equal(s.calls.some(c=>c[0]==='consentWrite'),false);
});
test('confirmed withdrawal uses controller and leaves unconfirmed server response blocked',async()=>{
 const s=setup({confirm:async()=>true});await s.login();
 await s.elements.btnTrixWithdrawConsent.events.click();
 assert.deepEqual(s.calls.find(c=>c[0]==='consentWrite')[1],{body:{action:'WITHDRAW',expected_revision:1}});
 assert.equal(s.elements.btnTrixSend.enabled,false);
 assert.match(s.elements.txtTrixStatus.text,/ainda não foi confirmada/);
});
test('logout during confirmation prevents stale withdrawal request',async()=>{
 let release;const s=setup({confirm:()=>new Promise(resolve=>{release=resolve})});
 await s.login();const pending=s.elements.btnTrixWithdrawConsent.events.click();
 await s.elements.btnTrixLogout.events.click();release(true);await pending;
 assert.equal(s.calls.some(c=>c[0]==='consentWrite'),false);
});
test('duplicate click while confirmation is open creates one confirmation',async()=>{
 let release,count=0;const s=setup({confirm:()=>{count++;return new Promise(resolve=>{release=resolve})}});
 await s.login();const pending=s.elements.btnTrixWithdrawConsent.events.click();
 await s.elements.btnTrixWithdrawConsent.events.click();assert.equal(count,1);
 release(false);await pending;assert.equal(s.calls.some(c=>c[0]==='consentWrite'),false);
});
