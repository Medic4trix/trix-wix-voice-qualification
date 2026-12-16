/* Local Velo view only. Server notice parser is supplied by the page. */
export function createTrixConsentView($w,{prepareNotice}={}){
 if(typeof prepareNotice!=='function')throw Error('TRIX_NOTICE_PARSER_REQUIRED');
 const ids=['txtTrixConsentTitle','txtTrixConsentNotice','txtTrixWithdrawPrompt',
  'btnTrixConfirmWithdraw','btnTrixCancelWithdraw'];
 const e={};
 for(const id of ids){
  let item;try{item=$w('#'+id)}catch{}
  if(!item||item.id!==id)throw Error('TRIX_CONSENT_ELEMENT_REQUIRED:'+id);
  if(!['show','hide','expand','collapse'].every(name=>typeof item[name]==='function'))
   throw Error('TRIX_CONSENT_ELEMENT_UNSUPPORTED:'+id);
  e[id]=item;
 }
 for(const id of ['btnTrixConfirmWithdraw','btnTrixCancelWithdraw']){
  if(typeof e[id].onClick!=='function')throw Error('TRIX_CONSENT_ELEMENT_UNSUPPORTED:'+id);
 }
 let notice=null,pending=null,epoch=0;
 let visibility=Promise.resolve();
 const display=(ids,yes)=>{
  const task=visibility.catch(()=>{}).then(async()=>{
  for(const id of ids){
   if(yes){await e[id].expand();await e[id].show()}
   else{await e[id].hide();await e[id].collapse()}
  }
  });visibility=task;return task;
 };
 const promptIds=ids.slice(2);
 const finish=value=>{
  const resolve=pending;pending=null;
  void display(promptIds,false).catch(()=>{});
  if(resolve)resolve(value);
 };
 e.btnTrixConfirmWithdraw.label='Retirar consentimento';
 e.btnTrixCancelWithdraw.label='Cancelar';
 e.txtTrixWithdrawPrompt.text='Deseja retirar o consentimento para esta conversa? Novas mensagens serão bloqueadas.';
 e.btnTrixConfirmWithdraw.onClick(()=>finish(true));
 e.btnTrixCancelWithdraw.onClick(()=>finish(false));
 const reset=async()=>{
  ++epoch;notice=null;finish(false);
  e.txtTrixConsentTitle.text='';e.txtTrixConsentNotice.text='';
  await display(ids,false);
 };
 const present=async response=>{
  const seq=++epoch;notice=null;finish(false);
  await display(ids.slice(0,2),false);
  const prepared=prepareNotice(response);
  if(seq!==epoch)return false;
  e.txtTrixConsentTitle.text=prepared.title;e.txtTrixConsentNotice.text=prepared.text;
  await display(ids.slice(0,2),true);
  if(seq!==epoch)return false;
  notice=prepared;return true;
 };
 const confirmConsentWithdrawal=async()=>{
  if(pending||!notice||notice.withdrawalSupported!==true)return false;
  const seq=epoch;
  const result=new Promise(resolve=>{pending=resolve});
  try{await display(promptIds,true)}catch{finish(false)}
  if(seq!==epoch)finish(false);
  return result;
 };
 // Initialization is explicit so callers can await visibility operations.
 return Object.freeze({reset,present,confirmConsentWithdrawal,
  isCurrentNoticePresented:()=>notice!==null&&notice.serverCollectionEnabled===true,
 });
}
