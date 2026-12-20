/* Optional panel on the existing Velo page, never a new page or live collection flag. */
const groups=Object.freeze({
 'health-memory':['txtTrixHealthConsent','checkTrixHealthConsent','btnTrixHealthConsent'],
 'international-transfer':['txtTrixTransferConsent','checkTrixTransferConsent','btnTrixTransferConsent'],
});
const statusId='txtTrixScopedConsentStatus',refreshId='btnTrixScopedConsentRefresh';
const statuses={NOT_ACCEPTED:'Não autorizado',ACCEPTED:'Autorizado (teste)',
 NOT_CURRENT:'Não vigente',WITHDRAWN:'Retirado'};
export function createTrixScopedConsentView($w,{refresh,transition}={}){
 if(typeof refresh!=='function'||typeof transition!=='function')throw Error('TRIX_SCOPED_VIEW_CONFIGURATION');
 const ids=[statusId,refreshId,...Object.values(groups).flat()],e={};
 for(const id of ids){
  let element;try{element=$w('#'+id)}catch{}
  if(!element||element.id!==id||!['show','hide','expand','collapse'].every(k=>typeof element[k]==='function'))
   throw Error('TRIX_SCOPED_ELEMENT_REQUIRED:'+id);
  e[id]=element;
 }
 for(const id of [refreshId,...Object.values(groups).flatMap(g=>g.slice(1))]){
  if(!['enable','disable'].every(k=>typeof e[id][k]==='function'))throw Error('TRIX_SCOPED_CONTROL_REQUIRED:'+id);
 }
 if(typeof e[refreshId].onClick!=='function')throw Error('TRIX_SCOPED_CONTROL_REQUIRED:'+refreshId);
 let state=null,epoch=0,queue=Promise.resolve(),presented={};
 const signedIn=()=>state&&!['SIGNED_OUT','UNCONFIGURED'].includes(state.phase);
 const canAct=()=>signedIn()&&!state.busy&&state.scopedStatus==='CONFIRMED';
 const enable=(scope)=>{
  const [,check,button]=groups[scope];
  if(canAct()&&presented[scope]&&e[check].checked===true)e[button].enable();else e[button].disable();
 };
 e[refreshId].disable();e[refreshId].label='Consultar consentimentos específicos';
 e[refreshId].onClick(async()=>{if(signedIn()&&!state.busy)await refresh()});
 for(const [scope,[text,check,button]] of Object.entries(groups)){
  if(typeof e[check].onChange!=='function'||typeof e[button].onClick!=='function')
   throw Error('TRIX_SCOPED_CONTROL_REQUIRED:'+scope);
  e[text].text='';e[check].checked=false;e[check].disable();e[button].disable();
  e[check].onChange(()=>enable(scope));
  e[button].onClick(async()=>{
   const record=presented[scope];
   if(!canAct()||!record||e[check].checked!==true)return false;
   const action=record.status==='NOT_ACCEPTED'?'ACCEPT':'WITHDRAW';
   e[button].disable();e[check].checked=false;e[check].disable();
   return transition(scope,{action,confirmed:true,noticeSha256:record.noticeSha256});
  });
 }
 const visibility=async(id,yes)=>{
  if(yes){await e[id].expand();await e[id].show()}
  else{await e[id].hide();await e[id].collapse()}
 };
 const render=value=>{
  const seq=++epoch;state=value;presented={};e[refreshId].disable();
  for(const [text,check,button] of Object.values(groups)){
   e[text].text='';e[check].checked=false;e[check].disable();e[button].disable();
  }
  if(!signedIn())e[statusId].text='';
  queue=queue.catch(()=>{}).then(async()=>{
   if(seq!==epoch)return;
   const signed=signedIn();
   await visibility(statusId,signed);await visibility(refreshId,signed);
   if(seq!==epoch)return;
   e[statusId].text=signed?('Homologação sintética — sem autorização clínica. '+({
    NOT_QUERIED:'Consulte os consentimentos.',LOADING:'Consultando ou registrando...',
    CONFIRMED:'Situação confirmada pelo servidor.',UNAVAILABLE:'Situação não confirmada. Consulte novamente.',
   }[value.scopedStatus]||'')):'';
   for(const [scope,[text,check,button]] of Object.entries(groups)){
    if(seq!==epoch)return;
    const record=signed&&value.scopedStatus==='CONFIRMED'?value.scopedConsents?.[scope]:null;
    const actionable=!!record&&['NOT_ACCEPTED','ACCEPTED','NOT_CURRENT'].includes(record.status);
    if(record){
     e[text].text=record.title+'\n\n'+record.text+'\n\nSituação: '+statuses[record.status];
     e[check].label=record.status==='NOT_ACCEPTED'?record.acceptanceLabel:'Confirmo a retirada deste consentimento.';
     e[button].label=record.status==='NOT_ACCEPTED'?'Autorizar (teste)':'Retirar consentimento (teste)';
    }
    await visibility(text,!!record);await visibility(check,actionable);await visibility(button,actionable);
    if(seq!==epoch)return;
    if(actionable&&!value.busy){presented[scope]=record;e[check].enable();enable(scope)}
   }
   if(seq===epoch&&signed&&!value.busy)e[refreshId].enable();
  }).catch(()=>{
   if(seq===epoch){
    presented={};e[statusId].text='Não foi possível apresentar as autorizações.';
    e[refreshId].disable();
    for(const [,check,button] of Object.values(groups)){e[check].checked=false;e[check].disable();e[button].disable()}
   }
  });
  return queue;
 };
 return Object.freeze({render});
}
