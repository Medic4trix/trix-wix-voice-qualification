import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const source=(await readFile(new URL('../velo/conversation-page-google-staging.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'');
for(const mode of ['Site','Preview'])test('page '+mode+' preserves preview-only administrative gate',async()=>{
 let initialize,configuration,monitors=0,started=0,resets=0,invoked=0;
 const logs=[];
 const fakeW={$w:true,onReady:fn=>{initialize=fn}};
 new Function('$w','wixWindowFrontend','createTrixPageController','bindTrixPage','prepareTrixConsentNotice','createTrixConsentView','createTrixAccessMonitor','createTrixWixBackendFetch','createTrixHttpSessionBridge','dispatchGoogleStaging','console',source)(
  fakeW,{viewMode:mode},()=>{},(_w,options)=>{configuration=options;return{}},()=>{},
  ()=>({reset:async()=>{resets++}}),()=>{monitors++;return{start:()=>{started++},stop:()=>{}}},
  ()=>()=>{},()=>({}),()=>{invoked++}, {log:s=>logs.push(s),error:s=>{throw Error(s)}},
 );
 await initialize();
 assert.equal(configuration.configured,mode==='Preview');
 assert.equal(typeof configuration.createBridge,mode==='Preview'?'function':'undefined');
 assert.equal(monitors,mode==='Preview'?1:0);assert.equal(started,monitors);
 assert.equal(resets,1);assert.equal(invoked,0);assert.equal(logs.includes('TRIX_INIT_OK'),true);
});
