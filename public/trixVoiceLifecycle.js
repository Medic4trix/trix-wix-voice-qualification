/*
 * Local browser-resource lifecycle candidate. No network, credential creation,
 * identity/consent/economic authority or provider termination is implemented here.
 * authorize must be supplied by a trusted server-backed composition; a UI flag
 * is not authorization. No live adapter or page activation is supplied.
 * connect.close must release local peer/channel/audio resources and return
 * {closed:true} only after verifying local closure. This is not settlement.
 */
export function createTrixVoiceLifecycle({
 authorize, acquireMicrophone, connect, onState=()=>{},
 schedule=(fn,ms)=>setTimeout(fn,ms), cancel=handle=>clearTimeout(handle),
 startupTimeoutMs=15000,
}={}) {
 if (![authorize,acquireMicrophone,connect,onState,schedule,cancel].every(fn=>typeof fn==='function') ||
     !Number.isInteger(startupTimeoutMs) || startupTimeoutMs<1 || startupTimeoutMs>60000)
  throw Error('TRIX_VOICE_CONFIGURATION_INVALID');
 let current=null,disposed=false,phase='IDLE',reason='NONE';
 const emit=(next,why)=>{
  phase=next;reason=why;
  try{onState(Object.freeze({phase,reason,restartAllowed:!disposed&&current===null}));}catch{}
 };
 const clearTimer=run=>{
  if(run.timer!==null){try{cancel(run.timer);}catch{}run.timer=null;}
 };
 const tracks=run=>{
  if(!run.stream)return [];
  const result=run.stream.getTracks();
  if(!Array.isArray(result)||result.length===0)throw Error('TRIX_VOICE_TRACKS_INVALID');
  return result;
 };
 const stopTracks=run=>{
  try{
   const all=tracks(run);
   for(const track of all){try{track.stop();}catch{}}
   return all.every(track=>track.readyState==='ended');
  }catch{return false;}
 };
 const finish=run=>{
  if(run.cleanup)return run.cleanup;
  // Defer execution until cleanup is installed, including synchronous callbacks.
  const cleanup=Promise.resolve().then(async()=>{
   clearTimer(run);
   let closed=stopTracks(run);
   if(run.transport){
    try{
     const result=await run.transport.close();
     if(result?.closed===true)run.transport=null;
     else closed=false;
    }catch{closed=false;}
   }
   // Recheck tracks after awaiting local transport cleanup.
   closed=stopTracks(run)&&closed&&run.transport===null;
   if(current!==run)return false;
   if(closed){
    run.stream=null;run.admission=null;current=null;
    emit(disposed?'DISPOSED':'STOPPED',run.reason);
    return true;
   }
   emit('CLEANUP_BLOCKED',run.reason);
   return false;
  });
  run.cleanup=cleanup;
  cleanup.finally(()=>{if(run.cleanup===cleanup)run.cleanup=null;}).catch(()=>{});
  return cleanup;
 };
 const stop=async(why='MANUAL_STOP')=>{
  const permitted=['MANUAL_STOP','LOGOUT','CONSENT_WITHDRAWN','SESSION_UNCONFIRMED',
   'PAGE_HIDDEN','PAGEHIDE','START_TIMEOUT','START_FAILED','ADMISSION_REJECTED',
   'TRANSPORT_ENDED','MICROPHONE_ENDED','DISPOSE'];
  if(!permitted.includes(why))why='MANUAL_STOP';
  const run=current;
  if(!run){emit(disposed?'DISPOSED':'STOPPED',why);return true;}
  if(!run.stopped){
   run.stopped=true;run.reason=why;clearTimer(run);
   try{run.abort.abort();}catch{}
   emit('STOPPING',why);
  }
  stopTracks(run);
  // A non-cancellable browser/adapter promise can still deliver resources.
  // Hold the generation until it settles and its late resources are released.
  if(run.inflight)return false;
  return finish(run);
 };
 const start=async({explicit=false}={})=>{
  if(explicit!==true||disposed||current!==null)return false;
  const run={abort:new AbortController(),stopped:false,reason:'NONE',
   timer:null,startupComplete:false,admission:null,stream:null,transport:null,inflight:true,cleanup:null};
  current=run;
  const live=()=>current===run&&!run.stopped&&!disposed;
  const ended=why=>{if(current===run)void stop(why);};
  try{
   emit('AUTHORIZING','EXPLICIT_START');
   if(!live())return false;
   run.timer=schedule(()=>{if(!run.startupComplete)ended('START_TIMEOUT');},startupTimeoutMs);
   if(!live())return false;
   const admission=await authorize({signal:run.abort.signal});
   if(!live())return false;
   // This validates an adapter contract, never authenticates its claims.
   if(admission?.allowed!==true||!admission.handle||
      typeof admission.handle!=='object'){
    void stop('ADMISSION_REJECTED');return false;
   }
   run.admission=admission.handle;
   emit('REQUESTING_MICROPHONE','ADMISSION_ADAPTER_ACCEPTED');
   if(!live())return false;
   run.stream=await acquireMicrophone({signal:run.abort.signal});
   if(!live())return false;
   const all=tracks(run);
   if(!all.every(track=>track.kind==='audio'&&track.readyState==='live'&&
       typeof track.stop==='function'&&typeof track.addEventListener==='function'))
    throw Error('TRIX_VOICE_TRACKS_INVALID');
   for(const track of all)track.addEventListener('ended',()=>ended('MICROPHONE_ENDED'),{once:true});
   emit('CONNECTING','MICROPHONE_ACQUIRED');
   if(!live())return false;
   run.transport=await connect({
    admission:run.admission,stream:run.stream,signal:run.abort.signal,
    onTerminated:()=>ended('TRANSPORT_ENDED'),
   });
   if(!run.transport||typeof run.transport.close!=='function')
    throw Error('TRIX_VOICE_TRANSPORT_INVALID');
   if(!live())return false;
   run.startupComplete=true;clearTimer(run);
   emit('ACTIVE','LOCAL_TRANSPORT_READY');
   return live();
  }catch{
   if(current===run&&!run.stopped)void stop('START_FAILED');
   return false;
  }finally{
   run.inflight=false;
   if(run.stopped||disposed)await finish(run);
  }
 };
 const dispose=async()=>{
  disposed=true;
  return stop('DISPOSE');
 };
 emit('IDLE','NONE');
 return Object.freeze({
  start,stop,dispose,
  snapshot:()=>Object.freeze({phase,reason,restartAllowed:!disposed&&current===null}),
 });
}
