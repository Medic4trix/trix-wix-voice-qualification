import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../public/trixVoiceLifecycle.js',import.meta.url),'utf8');
const {createTrixVoiceLifecycle}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
// All adapters below are fake. No browser, microphone, provider or database.
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function fixture(overrides={}){
 const events=[],states=[],timers=[];
 let controller,ended;
 const track={kind:'audio',readyState:'live',stops:0,
  stop(){this.stops++;this.readyState='ended';},
  addEventListener(name,fn){if(name==='ended')ended=fn;},
 };
 const stream={getTracks:()=>[track]};
 const transport={closes:0,async close(){this.closes++;return {closed:true};}};
 const admission={privateMarker:'never-render-this'};
 const args={
  authorize:async()=>{events.push('authorize');return {allowed:true,handle:admission};},
  acquireMicrophone:async()=>{events.push('microphone');return stream;},
  connect:async value=>{events.push('connect');assert.equal(value.admission,admission);return transport;},
  schedule:(fn,ms)=>{const t={fn,ms,cancelled:false};timers.push(t);return t;},
  cancel:t=>{t.cancelled=true;},
  onState:s=>states.push(s),
  ...overrides,
 };
 controller=createTrixVoiceLifecycle(args);
 return {controller,events,states,timers,track,stream,transport,admission,ended:()=>ended?.()};
}
test('voice requires explicit click and serializes concurrent starts',async()=>{
 const wait=deferred(),f=fixture({authorize:()=>wait.promise});
 assert.equal(await f.controller.start(),false);
 const first=f.controller.start({explicit:true});
 assert.equal(await f.controller.start({explicit:true}),false);
 assert.equal(f.controller.snapshot().phase,'AUTHORIZING');
 wait.resolve({allowed:false});assert.equal(await first,false);
 assert.equal(f.controller.snapshot().phase,'STOPPED');
 assert.equal(f.events.length,0);
});
test('denied admission never requests microphone or transport',async()=>{
 const f=fixture({authorize:async()=>({allowed:false})});
 assert.equal(await f.controller.start({explicit:true}),false);
 assert.deepEqual(f.events,[]);assert.equal(f.controller.snapshot().restartAllowed,true);
});
test('truthy or incomplete admission is rejected',async()=>{
 for(const result of [{allowed:1,handle:{}},{allowed:true},{allowed:true,handle:'x'},null]){
  const f=fixture({authorize:async()=>result});
  assert.equal(await f.controller.start({explicit:true}),false);
  assert.deepEqual(f.events,[]);
 }
});
test('admission exception exposes no raw diagnostics in state',async()=>{
 const f=fixture({authorize:async()=>{throw Error('PRIVATE_PROVIDER_DIAGNOSTIC');}});
 assert.equal(await f.controller.start({explicit:true}),false);
 assert.equal(JSON.stringify(f.states).includes('PRIVATE_PROVIDER_DIAGNOSTIC'),false);
 assert.equal(f.controller.snapshot().phase,'STOPPED');
});
test('ordering is admission then microphone then connect; state has no capability',async()=>{
 const f=fixture();
 assert.equal(await f.controller.start({explicit:true}),true);
 assert.deepEqual(f.events,['authorize','microphone','connect']);
 assert.equal(f.controller.snapshot().phase,'ACTIVE');
 assert.equal(JSON.stringify(f.states).includes('privateMarker'),false);
 assert.equal(JSON.stringify(f.states).includes('never-render-this'),false);
 assert.equal(f.timers[0].cancelled,true);
 await f.controller.stop();
});
test('stop during admission suppresses late permission without microphone',async()=>{
 const wait=deferred(),f=fixture({authorize:()=>wait.promise});
 const started=f.controller.start({explicit:true});
 assert.equal(await f.controller.stop('LOGOUT'),false);
 assert.equal(f.controller.snapshot().restartAllowed,false);
 wait.resolve({allowed:true,handle:{}});
 assert.equal(await started,false);assert.deepEqual(f.events,[]);
 assert.equal(f.controller.snapshot().phase,'STOPPED');
});
test('late microphone after stop is released and never connected',async()=>{
 const wait=deferred(),f=fixture({acquireMicrophone:()=>wait.promise});
 const started=f.controller.start({explicit:true});await flush();
 await f.controller.stop('CONSENT_WITHDRAWN');
 assert.equal(f.controller.snapshot().phase,'STOPPING');
 assert.equal(await f.controller.start({explicit:true}),false);
 wait.resolve(f.stream);assert.equal(await started,false);
 assert.equal(f.track.readyState,'ended');
 assert.equal(f.events.includes('connect'),false);
 assert.equal(f.controller.snapshot().restartAllowed,true);
});
test('late transport is closed after cancellation; microphone stops immediately',async()=>{
 const wait=deferred(),f=fixture({connect:()=>wait.promise});
 const started=f.controller.start({explicit:true});await flush();
 await f.controller.stop('LOGOUT');
 assert.equal(f.track.readyState,'ended');
 wait.resolve(f.transport);assert.equal(await started,false);
 assert.equal(f.transport.closes,1);
 assert.equal(f.controller.snapshot().phase,'STOPPED');
});
test('startup deadline invalidates pending admission and aborts its signal',async()=>{
 const wait=deferred();let signal;
 const f=fixture({authorize:args=>{signal=args.signal;return wait.promise;}});
 const started=f.controller.start({explicit:true});
 f.timers[0].fn();await flush();
 assert.equal(signal.aborted,true);
 assert.equal(f.controller.snapshot().phase,'STOPPING');
 wait.resolve({allowed:true,handle:{}});
 assert.equal(await started,false);assert.deepEqual(f.events,[]);
});
test('queued startup timer cannot terminate an already active transport',async()=>{
 const f=fixture();await f.controller.start({explicit:true});
 f.timers[0].fn();await flush();
 assert.equal(f.controller.snapshot().phase,'ACTIVE');
 await f.controller.stop();
});
test('simultaneous stop waits for one local transport close',async()=>{
 const wait=deferred();let closes=0;
 const f=fixture({connect:async()=>({close:()=>{closes++;return wait.promise;}})});
 await f.controller.start({explicit:true});
 const a=f.controller.stop('LOGOUT'),b=f.controller.stop('PAGEHIDE');await flush();
 assert.equal(closes,1);assert.equal(f.track.readyState,'ended');
 assert.equal(f.controller.snapshot().restartAllowed,false);
 wait.resolve({closed:true});assert.equal(await a,true);assert.equal(await b,true);
});
test('failed close blocks restart and can be retried without acquiring new resources',async()=>{
 let closes=0;
 const f=fixture({connect:async()=>({async close(){if(++closes===1)throw Error('private');return {closed:true};}})});
 await f.controller.start({explicit:true});
 assert.equal(await f.controller.stop(),false);
 assert.equal(f.controller.snapshot().phase,'CLEANUP_BLOCKED');
 assert.equal(await f.controller.start({explicit:true}),false);
 assert.equal(await f.controller.stop(),true);assert.equal(closes,2);
});
test('unconfirmed local transport close cannot unlock restart',async()=>{
 const f=fixture({connect:async()=>({async close(){return {closed:false};}})});
 await f.controller.start({explicit:true});
 assert.equal(await f.controller.stop(),false);
 assert.equal(f.controller.snapshot().phase,'CLEANUP_BLOCKED');
 assert.equal(f.controller.snapshot().restartAllowed,false);
});
test('track stop failure keeps cleanup blocked until track actually ends',async()=>{
 const f=fixture();f.track.stop=()=>{};
 await f.controller.start({explicit:true});
 assert.equal(await f.controller.stop(),false);
 assert.equal(f.controller.snapshot().restartAllowed,false);
 f.track.readyState='ended';assert.equal(await f.controller.stop(),true);
});
test('transport and microphone termination both release local resources',async()=>{
 for(const kind of ['transport','microphone']){
  let notify;
  const f=fixture({connect:async args=>{notify=args.onTerminated;return {async close(){return {closed:true};}}}});
  await f.controller.start({explicit:true});
  if(kind==='transport')notify();else f.ended();
  await flush();
  assert.equal(f.track.readyState,'ended');
  assert.equal(f.controller.snapshot().phase,'STOPPED');
 }
});
test('callbacks from a prior generation cannot stop a new run',async()=>{
 const callbacks=[];
 const f=fixture({connect:async args=>{callbacks.push(args.onTerminated);return {async close(){return {closed:true};}}}});
 await f.controller.start({explicit:true});await f.controller.stop();
 f.track.readyState='live';
 assert.equal(await f.controller.start({explicit:true}),true);
 callbacks[0]();await flush();assert.equal(f.controller.snapshot().phase,'ACTIVE');
 await f.controller.stop();
});
test('dispose invalidates late resources and permanently rejects new start',async()=>{
 const wait=deferred(),f=fixture({acquireMicrophone:()=>wait.promise});
 const started=f.controller.start({explicit:true});await flush();
 await f.controller.dispose();wait.resolve(f.stream);
 assert.equal(await started,false);assert.equal(f.track.readyState,'ended');
 assert.equal(f.controller.snapshot().phase,'DISPOSED');
 assert.equal(await f.controller.start({explicit:true}),false);
});
test('render failure cannot prevent local teardown',async()=>{
 const f=fixture({onState:()=>{throw Error('broken view');}});
 assert.equal(await f.controller.start({explicit:true}),true);
 assert.equal(await f.controller.stop(),true);
 assert.equal(f.track.readyState,'ended');
});
test('microphone rejection never calls connect and does not restart automatically',async()=>{
 const f=fixture({acquireMicrophone:async()=>{throw Error('NotAllowedError');}});
 assert.equal(await f.controller.start({explicit:true}),false);
 assert.equal(f.events.includes('connect'),false);
 assert.equal(f.controller.snapshot().phase,'STOPPED');
 await flush();assert.deepEqual(f.events,['authorize']);
});
test('transport failure releases captured microphone without provider retry',async()=>{
 let calls=0;
 const f=fixture({connect:async()=>{calls++;throw Error('private transport error');}});
 assert.equal(await f.controller.start({explicit:true}),false);
 assert.equal(f.track.readyState,'ended');
 assert.equal(calls,1);assert.equal(f.controller.snapshot().phase,'STOPPED');
});
test('context stop reasons are inert codes and never reflect arbitrary text',async()=>{
 const f=fixture();await f.controller.start({explicit:true});
 await f.controller.stop('PRIVATE_SECRET_TEXT');
 assert.equal(f.controller.snapshot().reason,'MANUAL_STOP');
 assert.equal(JSON.stringify(f.states).includes('PRIVATE_SECRET_TEXT'),false);
});
