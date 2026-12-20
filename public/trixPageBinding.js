/* Velo view binding. Controller supplied by page import; no network/storage here. */
import {createTrixScopedConsentView} from "./trixScopedConsentView.js";
export function bindTrixPage($w,{
 createController,configured=false,createBridge,randomId,consentView,
 isCurrentNoticePresented=()=>false,confirmConsentWithdrawal=async()=>false,scopedConsentQualificationEnabled=false,
}={}){
 if(typeof scopedConsentQualificationEnabled!=='boolean')throw Error('TRIX_SCOPED_CONSENT_CONFIGURATION');
 if(typeof createController!=='function')throw Error('TRIX_CONTROLLER_REQUIRED');
 const ids=['inputTrixCpf','inputTrixPassword','txtTrixStatus','btnTrixLogin',
  'btnTrixCadastro','btnTrixLogout','btnTrixVoice','btnTrixSend','btnTrixEnd',
  'btnTrixConsent','checkTrixConsent','inputTrixMessage','txtTrixConversation',
  'txtTrixAccess','txtTrixBalance','btnTrixWithdrawConsent','btnTrixAccess','btnTrixBalance'];
 const elements={};
 for(const id of ids){
  try{
   const candidate=$w('#'+id);
   // A missing selection may return an object instead of throwing.
   elements[id]=candidate&&candidate.id===id?candidate:null;
  }catch{elements[id]=null}
 }
 for(const id of ['inputTrixCpf','inputTrixPassword','txtTrixStatus','btnTrixLogin']){
  if(!elements[id])throw Error('TRIX_ELEMENT_REQUIRED:'+id);
 }
 const cpf=elements.inputTrixCpf,password=elements.inputTrixPassword;
 if(typeof cpf.onCustomValidation!=='function'||typeof password.onCustomValidation!=='function')
  throw Error('TRIX_TEXT_INPUT_REQUIRED');
 cpf.inputType='text';cpf.placeholder='Insira os 11 números do CPF';cpf.maxLength=11;cpf.required=true;cpf.readOnly=false;cpf.enable();
 cpf.onCustomValidation((value,reject)=>{if(!/^[0-9]{11}$/.test(value))reject('Digite os 11 números do CPF, sem pontos ou traço.')});
 password.inputType='password';password.placeholder='Digite sua senha';password.maxLength=128;password.required=true;password.readOnly=false;password.enable();
 cpf.value='';password.value='';cpf.resetValidityIndication();password.resetValidityIndication();
 if(elements.checkTrixConsent)elements.checkTrixConsent.checked=false;
 let state=null,previousPhase=null;
 const scopedView=scopedConsentQualificationEnabled?createTrixScopedConsentView($w,{
  refresh:()=>controller.refreshScopedConsents(),
  transition:(scope,args)=>controller.transitionScopedConsent(scope,args),
 }):null;
 const visible=(id,yes)=>{
  const element=elements[id];if(!element)return;
  if(!['expand','show','hide','collapse'].every(name=>typeof element[name]==='function'))
   throw Error('TRIX_ELEMENT_VISIBILITY_UNSUPPORTED:'+id);
  if(yes){element.expand();element.show()}else{element.hide();element.collapse()}
 };
 const enabled=(id,yes)=>{
  const element=elements[id];if(!element)return;
  if(typeof element.enable!=='function'||typeof element.disable!=='function')
   throw Error('TRIX_ELEMENT_ENABLE_UNSUPPORTED:'+id);
  if(yes)element.enable();else element.disable();
 };
 const text=(id,value)=>{if(elements[id])elements[id].text=value};
 const noticeReady=()=>consentView?consentView.isCurrentNoticePresented()===true:isCurrentNoticePresented()===true;
 const consentButton=()=>enabled('btnTrixConsent',
  state?.phase==='CONSENT_REQUIRED'&&!state.busy&&elements.checkTrixConsent?.checked===true&&noticeReady());
 const render=value=>{
  state=value;
  const entry=['SIGNED_OUT','UNCONFIGURED'].includes(value.phase);
  const consent=value.phase==='CONSENT_REQUIRED',ready=value.phase==='READY';
  if(previousPhase!==value.phase&&elements.checkTrixConsent)elements.checkTrixConsent.checked=false;
  previousPhase=value.phase;
  for(const id of ['inputTrixCpf','inputTrixPassword','btnTrixLogin','btnTrixCadastro'])visible(id,entry);
  visible('btnTrixLogout',!entry);
  visible('btnTrixWithdrawConsent',ready||value.withdrawalStatus==='PENDING');
  enabled('btnTrixWithdrawConsent',ready&&value.withdrawalStatus==='NONE');
  if(elements.btnTrixWithdrawConsent)elements.btnTrixWithdrawConsent.label='Retirar consentimento';
  visible('btnTrixConsent',consent);visible('checkTrixConsent',consent);
  visible('inputTrixMessage',ready);visible('txtTrixConversation',ready);
  visible('btnTrixSend',ready);visible('btnTrixEnd',ready);visible('btnTrixVoice',ready);
  enabled('btnTrixLogin',value.phase==='SIGNED_OUT'&&!value.busy);
  // Logout remains available while a request is pending.
  enabled('btnTrixLogout',!entry);enabled('btnTrixEnd',ready);
  enabled('btnTrixVoice',false);
  enabled('btnTrixSend',ready&&!value.busy&&!!elements.inputTrixMessage&&!!elements.txtTrixConversation);
  enabled('btnTrixAccess',!entry&&!value.busy&&!value.accessLoading);
  enabled('btnTrixBalance',!entry&&!value.busy&&!value.accessLoading);
  cpf.readOnly=value.busy;password.readOnly=value.busy;
  if(elements.inputTrixMessage)elements.inputTrixMessage.readOnly=value.busy||value.pending;
  if(elements.btnTrixConsent)elements.btnTrixConsent.label='Aceitar e continuar';
  if(elements.btnTrixLogin)elements.btnTrixLogin.label='Entrar';
  if(elements.btnTrixLogout)elements.btnTrixLogout.label='Sair';
  if(elements.btnTrixEnd)elements.btnTrixEnd.label='Encerrar e sair';
  text('txtTrixStatus',value.message||(value.phase==='UNCONFIGURED'?
   'A conversa ainda está em preparação.':entry?'Entre para acessar sua conversa.':
   consent?'Leia as informações de consentimento para continuar.':'Sessão pronta para mensagens.'));
  const consulted=value.accessStatus==='CONFIRMED'&&value.access;
  text('txtTrixAccess',value.accessLoading?'Consultando situação...':consulted?
   'Plano informado pelo servidor: '+(value.access.plan==='PREMIUM'?'Premium.':'Básico.'):
   value.accessStatus==='UNAVAILABLE'?'Não foi possível consultar a situação.':'Situação comercial ainda não consultada.');
  let balanceText='Saldo ainda não consultado.';
  if(value.accessLoading)balanceText='Consultando saldo...';
  else if(value.accessStatus==='UNAVAILABLE')balanceText='Não foi possível consultar o saldo.';
  else if(consulted){
   if(!value.access.balanceAvailable)balanceText='Saldo indisponível.';
   else{
    const [whole,fraction]=value.access.balanceAmount.split('.');
    balanceText='Saldo: R$ '+whole+','+fraction.replace(/0+$/,'').padEnd(2,'0');
   }
  }
  if(consulted&&value.access.funds){
   const f=value.access.funds;
   const money=v=>{const [whole,fraction]=v.split('.');return 'R$ '+whole+','+fraction.replace(/0+$/,'').padEnd(2,'0')};
   balanceText=f.status==='UNAVAILABLE'?'Saldo indisponível.':
    'Disponível: '+money(f.availableAmount)+'\nReservado: '+money(f.reservedAmount)+'\nTotal: '+money(f.totalAmount)+
    (f.frozen?'\nSaldo bloqueado para revisão de reembolso.':'');
  }
  text('txtTrixBalance',balanceText);
  // Plain text only: never place conversation material into raw HTML.
  text('txtTrixConversation',value.history.map(item=>(item.role==='user'?'Você: ':'Dr. TRIX: ')+item.text).join('\n\n'));
  consentButton();
  if(scopedView)void scopedView.render(value);
 };
 const controller=createController({configured,createBridge,randomId,render,scopedConsentQualificationEnabled,
  ...(consentView?{onConsentNotice:consentView.present,clearConsentNotice:consentView.reset}:{}),
 });
 elements.btnTrixLogin.onClick(async()=>{
  const credentials={cpf:cpf.value,password:password.value};
  password.value='';
  await controller.login(credentials);
 });
 const leave=async()=>{
  cpf.value='';password.value='';
  if(elements.inputTrixMessage)elements.inputTrixMessage.value='';
  await controller.logout();
 };
 if(elements.btnTrixLogout)elements.btnTrixLogout.onClick(leave);
 if(elements.btnTrixEnd)elements.btnTrixEnd.onClick(leave);
 if(elements.checkTrixConsent)elements.checkTrixConsent.onChange(consentButton);
 if(elements.btnTrixConsent)elements.btnTrixConsent.onClick(async()=>{
  await controller.acceptConsent({
   checked:elements.checkTrixConsent?.checked===true,noticeReviewed:noticeReady(),
  });
 });
 if(elements.btnTrixSend)elements.btnTrixSend.onClick(async()=>{
  if(!elements.inputTrixMessage||!elements.txtTrixConversation)return;
  const success=await controller.send(elements.inputTrixMessage.value);
  if(success)elements.inputTrixMessage.value='';
 });
 let confirmingWithdrawal=false;
 if(elements.btnTrixWithdrawConsent)elements.btnTrixWithdrawConsent.onClick(async()=>{
  if(confirmingWithdrawal||state?.phase!=='READY')return;
  const before=state;confirmingWithdrawal=true;
  try{
   const confirmed=await (consentView?consentView.confirmConsentWithdrawal():confirmConsentWithdrawal());
   if(confirmed!==true||state!==before)return;
   await controller.withdrawConsent({confirmed:true});
  }catch{
   // A failed or dismissed confirmation never requests withdrawal.
  }finally{confirmingWithdrawal=false}
 });
 for(const id of ['btnTrixAccess','btnTrixBalance']){
  if(elements[id])elements[id].onClick(async()=>{await controller.refreshAccess()});
 }
 // No handlers or links added to existing plan/signup navigation.
 return controller;
}
