/* Scheduling only; no token, password, storage, fetch or automatic login. */
export function createTrixAccessMonitor(controller,{
 schedule,cancel,intervalMs=15000,
}={}){
 if(typeof controller?.checkAccess!=='function'||typeof schedule!=='function'||
    typeof cancel!=='function'||!Number.isInteger(intervalMs)||intervalMs<5000||intervalMs>60000)
  throw Error('TRIX_ACCESS_MONITOR_CONFIGURATION_INVALID');
 let running=false,timer=null,generation=0;
 const stop=()=>{
  running=false;generation++;
  if(timer!==null){cancel(timer);timer=null}
 };
 const queue=seq=>{timer=schedule(()=>tick(seq),intervalMs)};
 const tick=async seq=>{
  if(!running||seq!==generation)return;
  timer=null;
  try{await controller.checkAccess()}catch{stop();return}
  if(running&&seq===generation)queue(seq);
 };
 const start=()=>{
  if(running)return;
  running=true;queue(++generation);
 };
 return Object.freeze({start,stop});
}
