/* Page state only. No fetch, storage, credentials in view state, or voice activation. */
import {SCOPED_CONSENT_SCOPES,prepareScopedConsent,validateScopedReceipt} from './trixScopedConsent.js';
export function createTrixPageController({configured=false,createBridge,render,randomId,onConsentNotice=async()=>{},clearConsentNotice=()=>{},scopedConsentQualificationEnabled=false}={}) {
 if(typeof scopedConsentQualificationEnabled!=='boolean')throw Error('TRIX_SCOPED_CONSENT_CONFIGURATION');
 if(typeof onConsentNotice!=='function'||typeof clearConsentNotice!=='function')throw Error('TRIX_NOTICE_CALLBACK_REQUIRED');
 if(typeof render!=='function')throw Error('TRIX_VIEW_REQUIRED');
 if(configured!==false&&configured!==true)throw Error('TRIX_CONFIGURATION_INVALID');
 if(configured&&(typeof createBridge!=='function'||typeof randomId!=='function'))
  throw Error('TRIX_CONFIGURATION_INVALID');
 let access=null,accessStatus='NOT_QUERIED',accessLoading=false;
 let bridge=null,binding=null,pending=null,history=[],revision=0,epoch=0,busy=false;
 let scopedConsents=null,scopedStatus='NOT_QUERIED';
 const clearScoped=()=>{scopedConsents=null;scopedStatus='NOT_QUERIED'};
 let phase=configured?'SIGNED_OUT':'UNCONFIGURED',message='',withdrawalStatus='NONE';
 const emit=()=>render(Object.freeze({
  phase,busy,message,pending:pending!==null,voiceEnabled:false,withdrawalStatus,
  access,accessStatus,accessLoading,
  ...(scopedConsentQualificationEnabled?{scopedConsents,scopedStatus}:{}),
  history:Object.freeze(history.map(item=>Object.freeze({...item}))),
 }));
 const reset=()=>{clearScoped();access=null;accessStatus='NOT_QUERIED';accessLoading=false;binding=null;pending=null;history=[];revision=0;withdrawalStatus='NONE';try{Promise.resolve(clearConsentNotice()).catch(()=>{})}catch{}};
 const readyBinding=async()=>{
  const result=await bridge.request('bootstrap');
  if(!result?.ok)throw Error('TRIX_BOOTSTRAP_REJECTED');
  const data=result.body;
  if(typeof data?.session?.session_id!=='string'||!data.session.session_id||
     typeof data?.conversation?.conversation_id!=='string'||!data.conversation.conversation_id||
     data.session.session_id!==data.conversation.session_id)throw Error('TRIX_BINDING_REJECTED');
  return {sessionId:data.session.session_id,conversationId:data.conversation.conversation_id};
 };
 const login=async({cpf,password}={})=>{
  if(!configured||busy||phase!=='SIGNED_OUT')return false;
  if(typeof cpf!=='string'||!/^[0-9]{11}$/.test(cpf)||typeof password!=='string'||password.length<15||password.length>128){
   message='Confira o CPF e a senha.';emit();return false;
  }
  const seq=++epoch;busy=true;message='Entrando...';emit();
  let current=null;
  try{
   current=createBridge();bridge=current;
   await current.login({cpf,password});
   if(seq!==epoch)return false;
   const result=await current.request('consentRead');
   if(seq!==epoch)return false;
   const consent=result?.body?.current;
   if(!result?.ok||!['ACCEPTED','WITHDRAWN','NOT_ACCEPTED','NOT_CURRENT'].includes(consent?.status)||
      !Number.isInteger(consent.revision)||consent.revision<0)throw Error('TRIX_CONSENT_REJECTED');
   await onConsentNotice(result.body);
   if(seq!==epoch)return false;
   revision=consent.revision;
   if(consent.status==='ACCEPTED'){
    const resolved=await readyBinding();
    if(seq!==epoch)return false;
    binding=resolved;phase='READY';message='';
   }else{phase='CONSENT_REQUIRED';message='Leia as informações de consentimento para continuar.'}
   return true;
  }catch{
   if(seq===epoch){if(current)current.close();bridge=null;reset();phase='SIGNED_OUT';message='Não foi possível entrar. Confira seus dados ou tente novamente.'}
   return false;
  }finally{if(seq===epoch){busy=false;emit()}}
 };
 const acceptConsent=async({checked=false,noticeReviewed=false}={})=>{
  if(phase!=='CONSENT_REQUIRED'||busy||checked!==true||noticeReviewed!==true)return false;
  const seq=epoch;busy=true;message='Registrando consentimento...';emit();
  try{
   const result=await bridge.request('consentWrite',{body:{action:'ACCEPT',expected_revision:revision}});
   if(seq!==epoch)return false;
   if(!result?.ok||result.body?.status!=='ACCEPTED'||result.body.revision!==revision+1)throw Error('TRIX_CONSENT_REJECTED');
   revision=result.body.revision;
   const read=await bridge.request('consentRead');
   if(seq!==epoch)return false;
   if(!read?.ok||read.body?.current?.status!=='ACCEPTED'||read.body.current.revision!==revision)
    throw Error('TRIX_CONSENT_REJECTED');
   await onConsentNotice(read.body);
   if(seq!==epoch)return false;
   const resolved=await readyBinding();
   if(seq!==epoch)return false;
   binding=resolved;phase='READY';message='';return true;
  }catch{
   if(seq===epoch){binding=null;phase='CONSENT_REQUIRED';message='Não foi possível confirmar o consentimento. Entre novamente para atualizar a situação.'}
   return false;
  }finally{if(seq===epoch){busy=false;emit()}}
 };
 const send=async(text)=>{
  if(phase!=='READY'||busy||typeof text!=='string'||!text.trim())return false;
  if(pending&&pending.text!==text){message='Confirme o envio anterior antes de enviar outra mensagem.';emit();return false}
  if(!pending)pending={
   schema_version:'native.text.turn.v1',message_id:randomId(),interaction_id:randomId(),
   conversation_id:binding.conversationId,session_id:binding.sessionId,
   idempotency_key:randomId(),text,
  };
  const seq=epoch,turn=pending;busy=true;message='Enviando...';emit();
  try{
   const result=await bridge.request('text',{body:{...turn},idempotencyKey:turn.idempotency_key});
   if(seq!==epoch)return false;
   if(!result?.ok){
    if(result?.status===401){bridge.close();bridge=null;reset();phase='SIGNED_OUT';message='Entre novamente para continuar.';return false}
    if(result?.status===403){binding=null;pending=null;phase='CONSENT_REQUIRED';message='O consentimento precisa ser conferido novamente.';return false}
    throw Error('TRIX_SEND_REJECTED');
   }
   const body=result.body;
   if(body?.schema_version==='native.text.turn.response.v1'&&
      body.response_class==='NONCLINICAL'&&typeof body.text==='string'&&body.text.trim()&&
      body.interaction_id===turn.interaction_id&&['processed','replayed'].includes(body.status)){
    history.push({role:'user',text:turn.text},{role:'assistant',text:body.text});
    pending=null;message='';return true;
   }
   // Receipts and clinical material are never rendered as an assistant reply.
   throw Error('TRIX_RESPONSE_NOT_DISPLAYABLE');
  }catch{
   if(seq===epoch)message='Não foi possível confirmar a resposta. Tente novamente com a mesma mensagem.';
   return false;
  }finally{if(seq===epoch){busy=false;emit()}}
 };
 const withdrawConsent=async({confirmed=false}={})=>{
  if(confirmed!==true||!bridge||revision<1||
     !['READY','CONSENT_REQUIRED'].includes(phase)||(busy&&phase!=='READY'))return false;
  const current=bridge,targetRevision=revision,seq=++epoch;
  // Stop display/delivery locally before waiting for the server transition.
  clearScoped();binding=null;pending=null;phase='CONSENT_UNCONFIRMED';
  withdrawalStatus='PENDING';busy=true;message='Solicitando retirada do consentimento...';emit();
  try{
   const result=await current.request('consentWrite',{
    body:{action:'WITHDRAW',expected_revision:targetRevision},
   });
   if(seq!==epoch)return false;
   if(!result?.ok||result.body?.schema_version!=='native.conversation.consent.v1'||
      result.body.status!=='WITHDRAWN'||result.body.revision!==targetRevision+1)
    throw Error('TRIX_WITHDRAWAL_UNCONFIRMED');
   const read=await current.request('consentRead');
   if(seq!==epoch)return false;
   if(!read?.ok||read.body?.schema_version!=='native.conversation.consent.read.v1'||
      read.body.current?.status!=='WITHDRAWN'||read.body.current.revision!==result.body.revision||
      read.body.current.active!==false)throw Error('TRIX_WITHDRAWAL_UNCONFIRMED');
   revision=result.body.revision;phase='CONSENT_WITHDRAWN';withdrawalStatus='CONFIRMED';
   message='Consentimento retirado. Novas mensagens estão bloqueadas.';return true;
  }catch{
   if(seq===epoch){
    phase='CONSENT_UNCONFIRMED';withdrawalStatus='UNCONFIRMED';
    message='Novas mensagens foram bloqueadas nesta página. A retirada no servidor ainda não foi confirmada.';
   }
   return false;
  }finally{if(seq===epoch){busy=false;emit()}}
 };
 const refreshAccess=async()=>{
  if(!bridge||accessLoading||busy||['SIGNED_OUT','UNCONFIGURED'].includes(phase))return false;
  const current=bridge,seq=epoch;access=null;accessStatus='LOADING';accessLoading=true;emit();
  try{
   const result=await current.readAccess();
   if(seq!==epoch||bridge!==current)return false;
   if(result?.status===401){
    ++epoch;bridge=null;reset();busy=false;phase='SIGNED_OUT';current.close();
    message='Seu acesso foi encerrado. Entre novamente.';emit();return false;
   }
   const body=result?.body,commercial=body?.commercial,balance=body?.balance;
   if(!result?.ok||body?.schema_version!=='independent.access.read.v1'||
      !['BASIC','PREMIUM'].includes(commercial?.plan)||typeof commercial.premium_eligible!=='boolean'||
      (commercial.plan==='PREMIUM')!==commercial.premium_eligible||
      balance?.currency!=='BRL'||!['AVAILABLE','UNAVAILABLE'].includes(balance.status)||
      (balance.status==='UNAVAILABLE'?balance.amount!==null:
       typeof balance.amount!=='string'||!/^(0|[1-9][0-9]{0,11})\.[0-9]{8}$/.test(balance.amount)))
    throw Error('TRIX_ACCESS_READ_UNCONFIRMED');
   let funds=null;
   if(body.funds!==undefined){
    const f=body.funds;
    const exact=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,11})\.[0-9]{8}$/.test(v);
    const units=v=>BigInt(v.replace('.',''));
    if(!f||f.currency!=='BRL'||f.status!==balance.status)throw Error('TRIX_FUNDS_UNCONFIRMED');
    if(f.status==='UNAVAILABLE'){
     if([f.total_amount,f.reserved_amount,f.available_amount,f.frozen].some(v=>v!==null))
      throw Error('TRIX_FUNDS_UNCONFIRMED');
    }else{
     if(![f.total_amount,f.reserved_amount,f.available_amount].every(exact)||
        typeof f.frozen!=='boolean'||f.total_amount!==balance.amount)
      throw Error('TRIX_FUNDS_UNCONFIRMED');
     const total=units(f.total_amount),reserved=units(f.reserved_amount),available=units(f.available_amount);
     if(reserved>total||available!==(f.frozen?0n:total-reserved))throw Error('TRIX_FUNDS_UNCONFIRMED');
    }
    funds=Object.freeze({status:f.status,totalAmount:f.total_amount,reservedAmount:f.reserved_amount,
     availableAmount:f.available_amount,frozen:f.frozen});
   }
   access=Object.freeze({funds,plan:commercial.plan,premiumEligible:commercial.premium_eligible,
    balanceAvailable:balance.status==='AVAILABLE',balanceAmount:balance.amount});
   accessStatus='CONFIRMED';return true;
  }catch{
   if(seq===epoch&&bridge===current){access=null;accessStatus='UNAVAILABLE'}
   return false;
  }finally{if(seq===epoch&&bridge===current){accessLoading=false;emit()}}
 };
 const scopedAvailable=()=>scopedConsentQualificationEnabled===true&&!!bridge&&!busy&&
  !['SIGNED_OUT','UNCONFIGURED'].includes(phase);
 const scopedRejected=()=>{const prior=bridge;++epoch;bridge=null;reset();busy=false;phase='SIGNED_OUT';
  try{prior?.close()}catch{} message='Seu acesso foi encerrado. Entre novamente.';emit()};
 const refreshScopedConsents=async()=>{
  if(!scopedAvailable())return false;
  const current=bridge,seq=epoch;busy=true;scopedConsents=null;scopedStatus='LOADING';emit();
  try{
   const found={};
   for(const scope of SCOPED_CONSENT_SCOPES){
    const result=await current.readScopedConsent(scope);
    if(seq!==epoch||bridge!==current)return false;
    if(result?.status===401){scopedRejected();return false}
    if(!result?.ok)throw Error('TRIX_SCOPED_CONSENT_UNCONFIRMED');
    found[scope]=prepareScopedConsent(scope,result.body);
   }
   scopedConsents=Object.freeze(found);scopedStatus='CONFIRMED';return true;
  }catch{
   if(seq===epoch&&bridge===current){scopedConsents=null;scopedStatus='UNAVAILABLE'}
   return false;
  }finally{if(seq===epoch&&bridge===current){busy=false;emit()}}
 };
 const transitionScopedConsent=async(scope,{action,confirmed=false,noticeSha256}={})=>{
  if(!scopedAvailable()||confirmed!==true||!SCOPED_CONSENT_SCOPES.includes(scope)||
     scopedStatus!=='CONFIRMED'||!scopedConsents)return false;
  const previous=scopedConsents[scope];
  if(!previous||noticeSha256!==previous.noticeSha256||
     (action==='ACCEPT'?previous.status!=='NOT_ACCEPTED':
      action!=='WITHDRAW'||!['ACCEPTED','NOT_CURRENT'].includes(previous.status)))return false;
  const current=bridge,seq=epoch,others=scopedConsents;
  const body={action,expected_revision:previous.revision,expected_notice_sha256:previous.noticeSha256};
  busy=true;scopedConsents=null;scopedStatus='LOADING';emit();
  try{
   const result=await current.writeScopedConsent(scope,body);
   if(seq!==epoch||bridge!==current)return false;
   if(result?.status===401){scopedRejected();return false}
   if(!result?.ok)throw Error('TRIX_SCOPED_CONSENT_UNCONFIRMED');
   validateScopedReceipt(scope,body,result.body);
   const read=await current.readScopedConsent(scope);
   if(seq!==epoch||bridge!==current)return false;
   if(read?.status===401){scopedRejected();return false}
   if(!read?.ok)throw Error('TRIX_SCOPED_CONSENT_UNCONFIRMED');
   const record=prepareScopedConsent(scope,read.body);
   if(record.noticeSha256!==body.expected_notice_sha256||record.revision!==result.body.revision||
      record.status!==result.body.status||record.active!==result.body.active||
      read.body.current.context_reference!==result.body.context_reference)
    throw Error('TRIX_SCOPED_CONSENT_UNCONFIRMED');
   scopedConsents=Object.freeze({...others,[scope]:record});scopedStatus='CONFIRMED';return true;
  }catch{
   if(seq===epoch&&bridge===current){scopedConsents=null;scopedStatus='UNAVAILABLE'}
   return false;
  }finally{if(seq===epoch&&bridge===current){busy=false;emit()}}
 };
 let checkingAccess=false;
 const checkAccess=async()=>{
  if(checkingAccess||!bridge||!['READY','CONSENT_REQUIRED'].includes(phase))return false;
  const current=bridge,seq=epoch;checkingAccess=true;
  let confirmed=false,rejected=false;
  try{
   const result=await current.checkSession();
   if(seq!==epoch||bridge!==current)return false;
   confirmed=result?.authenticated===true;
   rejected=result?.authenticated===false;
   if(confirmed)return true;
  }catch{
   if(seq!==epoch||bridge!==current)return false;
  }finally{checkingAccess=false}
  if(seq!==epoch||bridge!==current)return false;
  ++epoch;bridge=null;reset();busy=false;phase='SIGNED_OUT';
  current.close();
  message=rejected?'Seu acesso foi encerrado. Entre novamente.':
   'Não foi possível confirmar seu acesso. Entre novamente para continuar.';
  emit();return false;
 };
 const logout=async()=>{
  const current=bridge;const seq=++epoch;bridge=null;reset();busy=false;
  phase=configured?'SIGNED_OUT':'UNCONFIGURED';message='';emit();
  if(!current)return true;
  try{
   const result=await current.logout();
   if(result?.revocationConfirmed!==true){if(seq===epoch){message='Acesso local encerrado. A saída no servidor não foi confirmada.';emit()}return false}
   return true;
  }catch{if(seq===epoch){message='Acesso local encerrado. A saída no servidor não foi confirmada.';emit()}return false}
  finally{current.close()}
 };
 emit();
 return Object.freeze({login,acceptConsent,withdrawConsent,send,refreshAccess,checkAccess,logout,refreshScopedConsents,transitionScopedConsent});
}
