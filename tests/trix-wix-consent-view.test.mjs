import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrixConsentView} from '../public/trixConsentView.js';
const ids=['txtTrixConsentTitle','txtTrixConsentNotice','txtTrixWithdrawPrompt','btnTrixConfirmWithdraw','btnTrixCancelWithdraw'];
function setup({enabled=false,missing}={}){
 const e={};
 for(const id of ids)if(id!==missing)e[id]={id,text:'',visible:true,collapsed:false,
 async show(){this.visible=true},async hide(){this.visible=false},
 async expand(){this.collapsed=false},async collapse(){this.collapsed=true},
 onClick(fn){this.click=fn}};
 const view=createTrixConsentView(s=>e[s.slice(1)],{prepareNotice:r=>{
 if(!r.valid)throw Error('invalid');
 return {title:'Aviso sintético',text:'<b>Texto sintético</b>',serverCollectionEnabled:enabled,withdrawalSupported:true};
 }});
 return {view,e};
}
test('reset hides all elements and no notice means no confirmation',async()=>{
 const {view,e}=setup();await view.reset();
 assert.equal(await view.confirmConsentWithdrawal(),false);
 assert.ok(Object.values(e).every(x=>!x.visible&&x.collapsed));
});
test('plain text presentation cannot activate disabled canonical UI',async()=>{
 const {view,e}=setup();await view.reset();await view.present({valid:true});
 assert.equal(e.txtTrixConsentNotice.text,'<b>Texto sintético</b>');
 assert.equal(e.txtTrixConsentNotice.html,undefined);
 assert.equal(view.isCurrentNoticePresented(),false);
});
test('enabled notice is ready after rendering',async()=>{
 const {view}=setup({enabled:true});await view.reset();
 assert.equal(view.isCurrentNoticePresented(),false);
 await view.present({valid:true});assert.equal(view.isCurrentNoticePresented(),true);
});
test('invalid replacement clears prior readiness',async()=>{
 const {view}=setup({enabled:true});await view.present({valid:true});
 await assert.rejects(view.present({valid:false}),/invalid/);
 assert.equal(view.isCurrentNoticePresented(),false);
});
test('explicit confirmation resolves true and duplicate open is rejected',async()=>{
 const {view,e}=setup();await view.present({valid:true});
 const pending=view.confirmConsentWithdrawal();
 assert.equal(await view.confirmConsentWithdrawal(),false);
 e.btnTrixConfirmWithdraw.click();assert.equal(await pending,true);
});
test('cancel resolves false',async()=>{
 const {view,e}=setup();await view.present({valid:true});
 const pending=view.confirmConsentWithdrawal();e.btnTrixCancelWithdraw.click();
 assert.equal(await pending,false);
});
test('reset cancels confirmation and late click has no effect',async()=>{
 const {view,e}=setup();await view.present({valid:true});
 const pending=view.confirmConsentWithdrawal();await view.reset();
 e.btnTrixConfirmWithdraw.click();assert.equal(await pending,false);
 assert.equal(view.isCurrentNoticePresented(),false);
 assert.ok(Object.values(e).every(x=>!x.visible));
});
test('missing required element identifies its ID',()=>{
 assert.throws(()=>setup({missing:'txtTrixConsentNotice'}),/TRIX_CONSENT_ELEMENT_REQUIRED:txtTrixConsentNotice/);
});
