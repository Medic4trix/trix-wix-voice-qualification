import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const source=(await readFile(new URL('../backend/trixGoogleStagingAuth.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'').replace('export async function getGoogleStagingBearer','async function getGoogleStagingBearer')+'\nreturn getGoogleStagingBearer;';
const valid={type:'service_account',project_id:'aerial-valor-456218-n9',client_email:'trix-wix-staging@aerial-valor-456218-n9.iam.gserviceaccount.com',private_key_id:'aaa719402f55ab8042062c37c6006284ad2a10c5',token_uri:'https://oauth2.googleapis.com/token',private_key:'-----BEGIN PRIVATE KEY-----synthetic-not-a-key'};
function setup(credential){
 let clients=0,exchanges=0;
 class StubJWT{
  constructor(options){clients++;assert.equal(options.email,valid.client_email);assert.equal(options.keyId,valid.private_key_id);this.transporter={defaults:{}}}
  async fetchIdToken(audience){assert.equal(audience,'https://trix-api-staging-szj4l7qc5q-rj.a.run.app');const result=await this.transporter.defaults.adapter({url:'https://oauth2.googleapis.com/token',method:'POST',data:{grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:'synthetic-assertion'}});return result.data.id_token}
 }
 const get=new Function('fetch','secrets','elevate','JWT',source)(async(url,options)=>{
  exchanges++;assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(options.redirect,'error');
  const form=new URLSearchParams(options.body);assert.equal(form.get('assertion'),'synthetic-assertion');
  return{url,status:200,json:async()=>({id_token:'Google.token.signature'})};
 },{getSecretValue:async name=>{assert.equal(name,'TRIX_GOOGLE_STAGING_CREDENTIALS');return{value:JSON.stringify(credential)}}},f=>f,StubJWT);
 return{get,get clients(){return clients},get exchanges(){return exchanges}};
}
test('private provider uses official library injection and fixed Wix token endpoint',async()=>{
 const f=setup(valid);assert.equal(await f.get(),'Bearer Google.token.signature');assert.equal(f.clients,1);assert.equal(f.exchanges,1);
});
for(const [field,value] of [['client_email','other@example.invalid'],['private_key_id','different-key'],['token_uri','https://evil.invalid/token']])test('credential '+field+' mismatch cannot reach library or token endpoint',async()=>{
 const f=setup({...valid,[field]:value});await assert.rejects(f.get(),/SCOPE_REJECTED/);assert.equal(f.clients,0);assert.equal(f.exchanges,0);
});
