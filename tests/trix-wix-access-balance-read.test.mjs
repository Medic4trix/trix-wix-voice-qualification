import test from 'node:test';
import assert from 'node:assert/strict';
import {createIndependentIdentityOfflineBridge} from '../qualification/trix-wix-independent-identity-offline.mjs';
import {createTrixPageController} from '../public/trixPageController.js';
import {bindTrixPage} from '../public/trixPageBinding.js';
const credentials={cpf:'52998224725',password:'Synthetic-only-password-2026!'};
function response(amount='100.00000000'){
 return {ok:true,status:200,body:{schema_version:'independent.access.read.v1',
 commercial:{plan:'BASIC',premium_eligible:false,reason:'synthetic-only'},
 balance:{currency:'BRL',status:amount===null?'UNAVAILABLE':'AVAILABLE',amount}}};
}
function page(read=async()=>response(),accepted=true){
 const states=[],calls=[];let id=0;
 const bridge={login:async()=>{},close(){calls.push('close')},
 logout:async()=>({revocationConfirmed:true}),readAccess:async()=>{calls.push('read');return read()},
 request:async kind=>{
 calls.push(kind);
 if(kind==='consentRead')return {ok:true,body:{current:{status:accepted?'ACCEPTED':'NOT_ACCEPTED',revision:accepted?1:0}}};
 if(kind==='bootstrap')return {ok:true,body:{session:{session_id:'s'},conversation:{session_id:'s',conversation_id:'c'}}};
 }};
 const options={configured:true,createBridge:()=>bridge,randomId:()=>String(++id)};
 const controller=createTrixPageController({...options,render:s=>states.push(s)});
 return {controller,calls,options,get last(){return states.at(-1)}};
}
test('bridge reads fixed access route with private bearer only',async()=>{
 const calls=[];const bridge=createIndependentIdentityOfflineBridge({ports:{syntheticOnly:true,dispatch:async req=>{
 calls.push(req);return req.path.endsWith('/password')?
 {status:200,body:{token_type:'Bearer',session_token:'A'.repeat(43),expires_in:43200}}:response();
 }}});
 await bridge.login(credentials);assert.equal((await bridge.readAccess()).ok,true);
 assert.equal(calls[1].method,'GET');assert.equal(calls[1].path,'/v1/independent/access');
 assert.deepEqual(calls[1].headers,{Authorization:'Bearer '+'A'.repeat(43)});
 assert.equal(calls[1].body,undefined);
});
test('bridge rejects further access after read returns 401',async()=>{
 const bridge=createIndependentIdentityOfflineBridge({ports:{syntheticOnly:true,dispatch:async req=>req.path.endsWith('/password')?
 {status:200,body:{token_type:'Bearer',session_token:'A'.repeat(43),expires_in:43200}}:{status:401,body:{}}}});
 await bridge.login(credentials);assert.equal((await bridge.readAccess()).status,401);
 await assert.rejects(bridge.readAccess(),/SESSION_REQUIRED/);
});
test('controller retains exact eight decimal balances as strings',async()=>{
 for(const amount of ['100.00000000','0.00000000','99.99999999','0.00000001']){
 const s=page(async()=>response(amount));await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),true);
 assert.equal(s.last.access.balanceAmount,amount);assert.equal(Object.isFrozen(s.last.access),true);
 }
});
test('missing balance remains unavailable rather than zero',async()=>{
 const s=page(async()=>response(null));await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),true);
 assert.equal(s.last.access.balanceAvailable,false);assert.equal(s.last.access.balanceAmount,null);
});
test('malformed or inconsistent access material never produces confirmed display',async()=>{
 for(const mutate of [
 r=>r.body.balance.amount='0.001',r=>r.body.balance.amount=100,
 r=>r.body.balance.currency='USD',r=>r.body.commercial.premium_eligible=true,
 ]){
 const value=response();mutate(value);
 const s=page(async()=>value);await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),false);
 assert.equal(s.last.access,null);assert.equal(s.last.accessStatus,'UNAVAILABLE');
 }
});
test('unavailable read keeps authenticated state without fabricating balance',async()=>{
 const s=page(async()=>{throw Error('network')});await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),false);
 assert.equal(s.last.phase,'READY');assert.equal(s.last.access,null);
 assert.equal(s.last.accessLoading,false);
});
test('401 clears local authentication and readout',async()=>{
 const s=page(async()=>({ok:false,status:401,body:{}}));await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),false);
 assert.equal(s.last.phase,'SIGNED_OUT');assert.equal(s.last.access,null);
});
test('signed out refresh sends no query',async()=>{
 const s=page();assert.equal(await s.controller.refreshAccess(),false);assert.deepEqual(s.calls,[]);
});
test('late successful read cannot restore values after logout',async()=>{
 let release;const s=page(()=>new Promise(resolve=>{release=resolve}));
 await s.controller.login(credentials);const pending=s.controller.refreshAccess();
 await s.controller.logout();release(response());assert.equal(await pending,false);
 assert.equal(s.last.phase,'SIGNED_OUT');assert.equal(s.last.access,null);
});
test('duplicate refresh while query is pending sends no second request',async()=>{
 let release;const s=page(()=>new Promise(resolve=>{release=resolve}));
 await s.controller.login(credentials);const pending=s.controller.refreshAccess();
 assert.equal(await s.controller.refreshAccess(),false);
 assert.equal(s.calls.filter(x=>x==='read').length,1);release(response());await pending;
});
class Element{
 constructor(id){this.id=id;this.value='';this.text='';this.checked=false;this.events={}}
 enable(){this.enabled=true}disable(){this.enabled=false}
 show(){}hide(){}expand(){}collapse(){}
 onClick(fn){this.events.click=fn}onChange(fn){this.events.change=fn}
 onCustomValidation(){}resetValidityIndication(){}
}
function binding(read,configured=true){
 const source=page(read),e={};
 const $w=s=>e[s.slice(1)]||(e[s.slice(1)]=new Element(s.slice(1)));
 const controller=bindTrixPage($w,{...source.options,configured,createController:createTrixPageController});
 return {controller,e};
}
test('optional balance button renders exact values as plain text without rounding',async()=>{
 for(const [amount,text] of [['100.00000000','Saldo: R$ 100,00'],['99.99999999','Saldo: R$ 99,99999999'],['0.00000000','Saldo: R$ 0,00'],[null,'Saldo indisponível.']]){
 const s=binding(async()=>response(amount));await s.controller.login(credentials);
 await s.e.btnTrixBalance.events.click();assert.equal(s.e.txtTrixBalance.text,text);
 assert.equal(s.e.txtTrixBalance.html,undefined);
 assert.equal(s.e.txtTrixAccess.text,'Plano informado pelo servidor: Básico.');
 }
});
test('positive displayed balance cannot grant missing consent or bootstrap',async()=>{
 const s=page(async()=>response(),false);await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),true);
 assert.equal(s.last.phase,'CONSENT_REQUIRED');
 assert.equal(s.calls.includes('bootstrap'),false);
});
test('unconfigured page disables access and balance buttons',()=>{
 const s=binding(async()=>response(),false);
 assert.equal(s.e.btnTrixAccess.enabled,false);assert.equal(s.e.btnTrixBalance.enabled,false);
});

function fundsResponse({total='40.00000000',reserved='7.00000000',available='33.00000000',frozen=false}={}){
 const r=response(total);r.body.funds={currency:'BRL',status:total===null?'UNAVAILABLE':'AVAILABLE',
 total_amount:total,reserved_amount:reserved,available_amount:available,frozen};return r;
}
test('funds display preserves reserved and available precision',async()=>{
 const r=fundsResponse({total:'39.99999999',available:'32.99999999'});
 const s=binding(async()=>r);await s.controller.login(credentials);await s.controller.refreshAccess();
 assert.equal(s.e.txtTrixBalance.text,'Disponível: R$ 32,99999999\nReservado: R$ 7,00\nTotal: R$ 39,99999999');
});
test('refund freeze displays zero available and the server freeze',async()=>{
 const s=binding(async()=>fundsResponse({available:'0.00000000',frozen:true}));
 await s.controller.login(credentials);await s.controller.refreshAccess();
 assert.match(s.e.txtTrixBalance.text,/Disponível: R\$ 0,00/);
 assert.match(s.e.txtTrixBalance.text,/bloqueado para revisão de reembolso/);
});
test('unavailable funds never fabricate zero',async()=>{
 const s=page(async()=>fundsResponse({total:null,reserved:null,available:null,frozen:null}));
 await s.controller.login(credentials);assert.equal(await s.controller.refreshAccess(),true);
 assert.equal(s.last.access.funds.availableAmount,null);
});
test('inconsistent funds fail closed',async()=>{
 for(const change of [
 {available_amount:'34.00000000'},{reserved_amount:'41.00000000'},
 {total_amount:'41.00000000'},{available_amount:33},{frozen:'false'},
 {currency:'USD'},{status:'UNAVAILABLE'},{available_amount:'33.000'},
 {available_amount:'33.00000001'},{frozen:true},
 ]){
 const r=fundsResponse();Object.assign(r.body.funds,change);
 const s=page(async()=>r);await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),false);assert.equal(s.last.access,null);
 }
});
test('funds remain read only and cannot grant consent',async()=>{
 const s=page(async()=>fundsResponse(),false);await s.controller.login(credentials);
 assert.equal(await s.controller.refreshAccess(),true);assert.equal(s.last.phase,'CONSENT_REQUIRED');
 assert.equal(Object.isFrozen(s.last.access.funds),true);assert.equal(s.calls.includes('bootstrap'),false);
});
