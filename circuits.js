import {makeTrack,WIDTH} from './physics.js';
export const VIADUCT={
 id:'viaduto',name:'Viaduto das Águias',tag:'Montanha · cruzamento em desnível',theme:'mountain',overpass:true,
 points:[[-62,-32],[-30,-34],[30,34],[62,32],[73,0],[62,-32],[30,-34],[-30,34],[-62,32],[-73,0]],
 height:42,liftStart:.84,escape:[[.27,.32],[.67,.72]],cameras:Array.from({length:12},(_,i)=>(i+.4)/12)
};
const safeName=value=>String(value??'').trim().slice(0,36);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function validateCircuit(raw,{id=raw?.id,seed=2026,obstacles=25}={}){
 if(!raw||!Array.isArray(raw.points)||raw.points.length<6||raw.points.length>32)throw Error('O traçado precisa de 6 a 32 pontos.');
 const name=safeName(raw.name);if(!name)throw Error('Informe o nome do circuito.');
 const points=raw.points.map(p=>{
  if(!Array.isArray(p)||p.length!==2||!p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=160))throw Error('Coordenadas fora dos limites da arena.');
  return p.map(v=>Math.round(v*10)/10);
 });
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(a[0]-b[0],a[1]-b[1])<13)throw Error('Afaste os pontos consecutivos pelo menos 13 m, inclusive o primeiro e o último.');
 }
 const height=clamp(+raw.height||28,16,58),theme=['mountain','city','desert'].includes(raw.theme)?raw.theme:'mountain';
 const config={id:typeof id==='string'&&/^custom-[a-z0-9-]{1,52}$/.test(id)?id:'custom-'+Date.now().toString(36),name,tag:'Circuito personalizado',theme,points,height,liftStart:.83,escape:[[.22,.28],[.61,.67]],cameras:Array.from({length:12},(_,i)=>(i+.4)/12),overpass:true};
 let t;
 try{t=makeTrack(config,seed,obstacles,true)}catch{throw Error('O traçado não tem espaço suficiente para essa quantidade de obstáculos. Aumente o circuito ou reduza os obstáculos.')}
 if(t.length<260||t.length>1700||!Number.isFinite(t.length))throw Error('O circuito precisa ter entre 260 e 1700 m.');
 for(const p of t.samples){
  if(!Number.isFinite(p.curve)||!Number.isFinite(p.y))throw Error('Curva inválida. Reposicione os pontos.');
  for(const side of [-1,1]){
   const a=t.point(p.s,side*(t.boundary(p.s).width+.15)),b=t.point(p.s+t.ds,side*(t.boundary(p.s+t.ds).width+.15));
   if((b[0]-a[0])*p.tx+(b[2]-a[2])*p.tz<.015)throw Error('Uma curva está fechada demais para a largura da pista.');
  }
 }
 // Não sobrepor dois trechos próximos, salvo quando o cruzamento tiver altura livre.
 const sample=t.samples.filter((_,i)=>i%5===0);
 for(let i=0;i<sample.length;i++)for(let j=i+1;j<sample.length;j++){
  const a=sample[i],b=sample[j],ds=Math.min(b.s-a.s,t.length-b.s+a.s);
  if(ds<23)continue;
  if(Math.hypot(a.x-b.x,a.z-b.z)<WIDTH+1.5&&Math.abs(a.y-b.y)<6.5)throw Error('Trechos se cruzam sem altura suficiente. Afaste-os ou aumente o desnível.');
 }
 return {config,track:t};
}
