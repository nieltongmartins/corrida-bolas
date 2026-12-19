// A revision is tied to the entire module graph, not just the displayed version.
const valid=r=>r&&typeof r.version==='string'&&/^\d+\.\d+\.\d+$/.test(r.version)&&
 typeof r.revision==='string'&&/^[\w.-]{1,80}$/.test(r.revision);
export function isNewRelease(current,remote){
 if(!valid(current)||!valid(remote)||current.revision===remote.revision)return false;
 const a=current.version.split('.').map(Number),b=remote.version.split('.').map(Number);
 for(let i=0;i<3;i++){if(b[i]!==a[i])return b[i]>a[i]}
 return true;
}
export function createUpdateController({current,load,canReload,notify,reload}){
 let pending=null,inFlight=null,attempted=false;
 function applyIfSafe(){
  if(!pending||attempted||!canReload())return false;
  attempted=reload(pending)!==false;
  return attempted;
 }
 async function check(){
  if(inFlight)return inFlight;
  inFlight=(async()=>{
   try{
    const remote=await load();
    if(!isNewRelease(current,remote))return;
    const changed=pending?.revision!==remote.revision;
    pending=remote;
    if(!applyIfSafe()&&changed)notify(remote);
   }catch{/* Offline, incomplete deployment or invalid manifest: keep the game running. */}
  })();
  try{await inFlight}finally{inFlight=null}
 }
 return {check,applyIfSafe};
}
