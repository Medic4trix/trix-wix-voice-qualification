/* Presentation only: no legal text authored here, network, storage or consent write. */
const fields=Object.freeze([
 'ai_participation','scope','limits','human_help','withdrawal','material_change',
]);
const nonempty=value=>typeof value==='string'&&!!value.trim();
const reject=()=>{throw Error('TRIX_CONSENT_NOTICE_INVALID')};

export function prepareTrixConsentNotice(response){
 if(response?.schema_version!=='native.conversation.consent.read.v1')reject();
 const notice=response.notice,current=response.current;
 if(notice?.artifact_id!=='P0A-NATIVE-ORDINARY-CONVERSATION-NOTICE'||
    notice.version!=='1.0'||notice.consent_version!=='NATIVE-ORDINARY-CONVERSATION-v1'||
    notice.purpose!=='ORDINARY_NATIVE_CONVERSATION'||notice.locale!=='pt-BR'||
    !nonempty(notice.title)||!fields.every(name=>nonempty(notice.notice?.[name]))||
    !['ACCEPTED','WITHDRAWN','NOT_ACCEPTED','NOT_CURRENT'].includes(current?.status)||
    !Number.isInteger(current.revision)||current.revision<0)reject();
 return Object.freeze({
  noticeKey:notice.artifact_id+':'+notice.version+':'+notice.consent_version,
  title:notice.title,
  text:fields.map(name=>notice.notice[name]).join('\n\n'),
  consentStatus:current.status,
  expectedRevision:current.revision,
  // Displaying the notice is not an activation decision.
  serverCollectionEnabled:notice.activation?.collection_endpoint_enabled===true&&
   notice.activation?.user_interface_enabled===true,
  serverRuntimeEnabled:notice.activation?.runtime_gate_enabled===true,
  withdrawalSupported:notice.rules?.withdrawal_supported===true,
 });
}
