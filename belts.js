// Visual/audio transport model. Geometry and marble contacts still belong to physics.js.
export const BELT_SPEED=10.5;
export const BELT_STYLES=Object.freeze({
 rubber:{id:1,label:'A · Emborrachada',pitch:.7,description:'Borracha antiderrapante com nervuras discretas.'},
 metal:{id:2,label:'B · Articulada',pitch:.75,description:'Placas de aço escovado, juntas e fixadores.'},
 rollers:{id:3,label:'C · Roletes motorizados',pitch:.42,description:'Roletes transversais com rotação aparente, sem vãos físicos.'},
 sport:{id:4,label:'D · Esportiva',pitch:1.5,description:'Fita contínua, chevrons e filetes de luz turquesa.'}
});
export const BELT_DEFAULT='metal';
export const beltStyle=value=>Object.hasOwn(BELT_STYLES,value)?value:BELT_DEFAULT;
export const beltPreference=value=>value==='random'?'random':beltStyle(value);
export const beltTravel=time=>((Math.max(0,Number(time)||0)*BELT_SPEED)%210+210)%210;
export function beltZones(track){
 const spans=(track?.belts||[]).map(([a,b])=>[Math.max(0,a*track.length),Math.min(track.length,b*track.length)])
  .filter(([a,b])=>Number.isFinite(a+b)&&b>a).sort((a,b)=>a[0]-b[0]),merged=[];
 for(const span of spans){const last=merged.at(-1);if(last&&span[0]<=last[1])last[1]=Math.max(last[1],span[1]);else merged.push(span)}
 return merged;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=(v,l)=>((v%l)+l)%l;
const cache=new WeakMap();
// Closest point on each continuous ramp polyline. Cache the geometry once,
// not a sample at each frame; volume changes along the full ramp, not its centre.
export function nearestBeltSources(track,eye){
 if(!track||!Array.isArray(eye)||!track.point||!track.length)return [];
 let paths=cache.get(track);
 if(!paths){paths=beltZones(track).map(([start,end])=>{
  const count=Math.max(1,Math.ceil((end-start)/3));
  return Array.from({length:count+1},(_,i)=>track.point(start+(end-start)*i/count,0,-.16));
 });cache.set(track,paths)}
 return paths.map(path=>{
  let nearest=null,distance=Infinity;
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],v=b.map((p,j)=>p-a[j]),d=v.reduce((n,p,j)=>n+p*(eye[j]-a[j]),0),len=v.reduce((n,p)=>n+p*p,0);
   const f=clamp(d/(len||1),0,1),q=a.map((p,j)=>p+v[j]*f),dist=Math.hypot(...q.map((p,j)=>p-eye[j]));
   if(dist<distance){distance=dist;nearest=q}
  }
  return {position:nearest,distance};
 }).filter(v=>v.position);
}
// Sparse, safe, deterministic steel portals. Reject a column if any other
// lower passage (main road, escape shoulder or shortcut) occupies its footprint.
export function planTrackSupports(track){
 const L=track.length,zones=beltZones(track),cells=new Map(),size=12,key=(x,z)=>Math.floor(x/size)+':'+Math.floor(z/size);
 const add=(q,route=false)=>{const k=key(q.x,q.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({...q,route})};
 const stride=Math.max(1,Math.floor(1.6/track.ds));
 for(let i=0;i<track.samples.length;i+=stride)add(track.samples[i]);
 for(const r of track.routes||[])for(let i=0;i<r.points.length;i+=2)add(r.points[i],true);
 const safe=(s,p)=>{
  if(p[1]<.65)return false;
  const kx=Math.floor(p[0]/size),kz=Math.floor(p[2]/size);
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)for(const q of cells.get((kx+x)+':'+(kz+z))||[]){
   const d=Math.abs(q.s-wrap(s,L));if(!q.route&&Math.min(d,L-d)<Math.max(12,track.widthAt(s)*1.5))continue;
   const width=q.width/2+(q.escape?(q.room||0):0)+1.05;
   if(q.y-width*Math.max(.28,Math.abs(q.bank||0))-.55<p[1]&&Math.hypot(q.x-p[0],q.z-p[2])<width)return false;
  }
  return true;
 };
 const out=[];let lastPortal=-Infinity;
 for(let s=4;s<L-3;){
  const p=track.at(s),lift=zones.some(([a,b])=>s>=a&&s<=b),curved=(Math.abs(p.curve)>.022||track.config.speedway&&Math.abs(p.bank)>.16)&&p.y>4.4;
  const offset=Math.max(.65,p.width*.34),columns=[track.point(s,-offset,-.64),track.point(s,offset,-.64)];
  const portal=(lift||curved&&s-lastPortal>=28)&&!track.tunnelAt(s)&&columns.every(q=>safe(s,q));
  if(portal){out.push({s,kind:'portal',lift,columns});lastPortal=s}
  else{const q=track.point(s,0,-.5);if(!track.tunnelAt(s)&&safe(s,q))out.push({s,kind:'single',lift,columns:[q]})}
  s+=lift?9:16;
 }
 return out;
}
