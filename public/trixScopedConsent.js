/* Canonical server notice projection for local synthetic qualification only. */
export const SCOPED_CONSENT_ORIGIN='https://api.synthetic.invalid';
export const HOSTED_SCOPED_CONSENT_ORIGIN='https://trix-api-staging-szj4l7qc5q-rj.a.run.app';
export const SCOPED_CONSENT_SCOPES=Object.freeze(['health-memory','international-transfer']);
const identities=Object.freeze({
 'health-memory':Object.freeze(['HEALTH_DATA_AND_CLINICAL_MEMORY','TRIX-V1-HEALTH-MEMORY-v1']),
 'international-transfer':Object.freeze(['INTERNATIONAL_DATA_TRANSFER','TRIX-V1-INTERNATIONAL-TRANSFER-v1']),
});
const fail=()=>{throw Error('TRIX_SCOPED_CONSENT_INVALID')};
const nonempty=v=>typeof v==='string'&&!!v.trim();
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const identity=scope=>{if(!Object.hasOwn(identities,scope))fail();return identities[scope]};
export function scopedConsentPath(scope){
 identity(scope);return '/v1/independent/scoped-consent/'+scope;
}
export function prepareScopedConsent(scope,response){
 const [purpose,version]=identity(scope);
 const n=response?.notice,c=response?.current;
 if(response?.schema_version!=='trix.scoped.consent.read.v1'||
    n?.artifact_id!=='TRIX-V1-CONSENT-UNIFIED-001'||n.scope!==scope||
    n.purpose!==purpose||n.consent_version!==version||n.locale!=='pt-BR'||
    n.qualification_only!==true||n.clinical_processing_enabled!==false||
    n.international_transfer_enabled!==false||n.preselected!==false||
    !digest(n.notice_sha256)||!['title','notice','acceptance_label','rights','contact'].every(k=>nonempty(n[k]))||
    n.privacy_policy_url!=='https://www.medicatrixnaturae.com.br/pol%C3%ADtica-de-privacidade'||
    !['NOT_ACCEPTED','ACCEPTED','NOT_CURRENT','WITHDRAWN'].includes(c?.status)||
    !Number.isSafeInteger(c.revision)||c.revision<0||
    (c.status==='NOT_ACCEPTED')!==(c.revision===0)||
    c.active!==(c.status==='ACCEPTED')||
    (c.revision===0?c.context_reference!==null:!nonempty(c.context_reference)))fail();
 return Object.freeze({scope,purpose,version,noticeSha256:n.notice_sha256,
  title:n.title,text:[n.notice,n.rights,'Contato: '+n.contact,'Política de Privacidade: '+n.privacy_policy_url].join('\n\n'),
  acceptanceLabel:n.acceptance_label,status:c.status,revision:c.revision,active:c.active});
}
export function validateScopedTransition(scope,body){
 identity(scope);
 if(!body||typeof body!=='object'||Array.isArray(body)||
    Object.keys(body).sort().join(',')!=='action,expected_notice_sha256,expected_revision'||
    !['ACCEPT','WITHDRAW'].includes(body.action)||!digest(body.expected_notice_sha256)||
    !Number.isSafeInteger(body.expected_revision)||body.expected_revision<0||
    (body.action==='ACCEPT')!==(body.expected_revision===0))fail();
}
export function validateScopedReceipt(scope,body,response){
 const [purpose,version]=identity(scope);
 const accepted=body.action==='ACCEPT';
 if(response?.schema_version!=='trix.scoped.consent.write.v1'||
    response.scope!==scope||response.purpose!==purpose||response.consent_version!==version||
    response.notice_sha256!==body.expected_notice_sha256||response.qualification_only!==true||
    response.revision!==body.expected_revision+1||
    response.status!==(accepted?'ACCEPTED':'WITHDRAWN')||
    response.active!==accepted||!nonempty(response.context_reference))fail();
}
