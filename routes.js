import {surfaceGradient} from './surface.js';
// Ramais físicos contínuos: s é o progresso comum; metric converte avanço
// no circuito em distância horizontal realmente percorrida pelo ramal.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mod=(s,l)=>((s%l)+l)%l;
const mix=(a,b,t)=>a+(b-a)*t;
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const NONE=Object.freeze([]);
const spatialCache=new WeakMap();
function spatial(track){if(spatialCache.has(track))return spatialCache.get(track);const cells=new Map(),size=20,stride=Math.max(1,Math.round(3/track.ds));for(let j=0;j<track.samples.length;j+=stride){const q=track.samples[j],key=Math.floor(q.x/size)+':'+Math.floor(q.z/size);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(q)}spatialCache.set(track,cells);return cells}
export const ROUTE_WIDTH=4.6;
export const MAX_ROUTES=12;
export const ROUTE_COLOR='#4bd9d1';
const bump=u=>Math.sin(Math.PI*clamp(u,0,1))**2;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
export const separatedRoute=f=>f.junctionProfile==='separated';
// Keep both decks coplanar while their footprints overlap. Height changes
// only after there is room for both walls and a marble.
export function routeSeparation(track,f,s){
 const u=(s-f.start*track.length)/((f.end-f.start)*track.length);
 return (f.separation||14)*bump(u)
}
function elevationBlend(track,f,s){
 const u=(s-f.start*track.length)/((f.end-f.start)*track.length);
 if(!separatedRoute(f))return bump(u);
 const separation=routeSeparation(track,f,s),limit=ROUTE_WIDTH+2;
 return smooth((separation-limit)/Math.max(1,(f.separation||14)-limit));
}
export function routeDeckClip(track,r,s){
 const half=ROUTE_WIDTH/2;
 if(!separatedRoute(r.feature))return [-half,half];
 const f=r.feature,offset=routeOffset(track,f,s),edge=f.side*track.widthAt(s)/2-offset;
 return f.side===1?[clamp(edge,-half,half),half]:[-half,clamp(edge,-half,half)];
}
export function routeOffset(track,feature,s){
 const u=(s-feature.start*track.length)/((feature.end-feature.start)*track.length);
 return feature.side*(Math.max(0,(track.widthAt(s)-ROUTE_WIDTH)/2)+(feature.separation||14)*bump(u));
}
export function buildRoute(track,feature,id=1){
 const start=feature.start*track.length,end=feature.end*track.length,span=end-start;
 if(!Number.isFinite(span)||span<45||span>1500)throw Error('O ramal precisa ter entre 45 e 1.500 m.');
 const count=Math.max(40,Math.ceil(span/.55)),step=span/count,points=[];
 const position=s=>{
  const p=track.at(s),x=routeOffset(track,feature,s),y=(feature.rise||0)*elevationBlend(track,feature,s);
  return track.point(s,x,y);
 };
 let length=0;
 for(let i=0;i<=count;i++){
  const s=start+i*step,[x,y,z]=position(s),a=position(s-.08),b=position(s+.08),dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz)||1e-8;
  if(i)length+=Math.hypot(x-points.at(-1).x,y-points.at(-1).y,z-points.at(-1).z);
  points.push({s,x,y,z,tx:dx/d,tz:dz/d,nx:-dz/d,nz:dx/d,metric:d/.16,slope:(b[1]-a[1])/d,width:ROUTE_WIDTH,t:s/track.length,lift:false,escape:false});
 }
 for(let i=0;i<points.length;i++){
  const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(count,i+1)],d=Math.hypot(a.x-b.x,a.z-b.z)||1e-8;
  p.curve=((b.tx-a.tx)*p.nx+(b.tz-a.tz)*p.nz)/d;
  const main=track.at(p.s),f=bump((p.s-start)/span);
  const separation=routeSeparation(track,feature,p.s);
  const blend=separatedRoute(feature)?smooth((separation-ROUTE_WIDTH-1.7)/3):Math.min(1,f*4);
  p.bank=mix(main.bank,clamp(p.curve*2.35,-.28,.28),blend);
  if(separatedRoute(feature)){
   // Align the common cross-section to the main road exactly.
   const n=unit([mix(main.nx,p.nx,blend),mix(main.nz,p.nz,blend)]);
   p.nx=n[0];p.nz=n[1];
  }
 }
 let mainLength=0;
 for(let i=1;i<points.length;i++){
  const a=track.at(points[i-1].s),b=track.at(points[i].s);mainLength+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 }
 const route={id,feature,start,end,span,length,mainLength,delta:length-mainLength,points};
 function at(s){
  const wrapped=mod(s,track.length),u=clamp((wrapped-start)/step,0,count),i=Math.min(count-1,Math.floor(u)),a=points[i],b=points[i+1],f=u-i;
  if(wrapped<start||wrapped>end){
   const p=track.at(s),offset=feature.side*Math.max(0,(p.width-ROUTE_WIDTH)/2),[x,y,z]=track.point(s,offset);
   return {...p,x,y,z,width:ROUTE_WIDTH,metric:Math.max(.35,1-p.curve*offset),escape:false,lift:false};
  }
  const p={width:ROUTE_WIDTH,t:wrapped/track.length,lift:false,escape:false};
  if(['boost','chute'].includes(feature.style)){const q=(wrapped-start)/span;p.boost=bump(q);p.targetSpeed=feature.targetSpeed??16;}
  for(const k of ['x','y','z','tx','tz','nx','nz','metric','slope','curve','bank'])p[k]=mix(a[k],b[k],f);
  p.bankRate=(b.bank-a.bank)/step;p.heightRate=(b.y-a.y)/step;
  return p;
 }
 function point(s,x=0,y=0){const p=at(s);return [p.x+p.nx*x,p.y-p.bank*x+y,p.z+p.nz*x]}
 const ramp=()=>0;
 function gradient(s,x=0,p=at(s)){return surfaceGradient(at,ramp,s,x,p)}
 function frame(s,x=0,p=at(s)){const {grade,cross:crossSlope}=gradient(s,x,p),forward=unit([p.tx,grade,p.tz]),side0=unit([p.nx,crossSlope,p.nz]),up=unit(cross(side0,forward)),side=unit(cross(forward,up));return {forward,side,up}}
 function center(s,x=0,h=0){const pos=point(s,x,h),up=frame(s,x).up;return pos.map((v,i)=>v+up[i]*.6)}
 route.track={...track,at,point,gradient,frame,center,widthAt:()=>ROUTE_WIDTH,boundary:()=>({width:ROUTE_WIDTH/2,escape:false,open:0}),obstacleAt:()=>null,contactAt:()=>NONE,ramp:()=>0,tunnelAt:(s,pad=0)=>{
  if(!track.config.chaos||feature.style!=='chute')return;
  const q=mod(s,track.length);
  if(q>=start+span*.36-pad&&q<=start+span*.64+pad)return [(start+span*.36)/track.length,(start+span*.64)/track.length];
 },surface:()=>feature.rise<0||feature.style==='boost'?'polished':'asphalt',metric:s=>at(s).metric,obstacles:NONE,belts:NONE,routeGeometry:route,baseTrack:track};
 return route;
}
export function routeIssue(track,f,others=[]){
 if((f.end-f.start)*track.length<45)return 'Ramal curto demais (mínimo 45 m).';
 if((f.end-f.start)*track.length>1500)return 'Ramal longo demais (máximo 1.500 m por ramal).';
 if(f.start*track.length<25||f.end*track.length>track.config.liftStart*track.length-12)return 'Reserve espaço antes da esteira e depois da largada.';
 if(others.some(g=>g!==f&&g.type==='shortcut'&&f.start<g.end+.012&&g.start<f.end+.012))return 'Ramais sobrepostos; deixe espaço entre as entradas e saídas.';
 if(others.some(g=>g!==f&&['lift','tunnel','escape'].includes(g.type)&&f.start<g.end&&g.start<f.end))return 'Ramal sobre túnel, área de escape ou esteira.';
 const r=buildRoute(track,f);
 if(r.points.some(p=>p.metric<.33||Math.abs(p.curve)*ROUTE_WIDTH/2>.68||Math.abs(p.slope)>1.1||p.y<1.4))return 'Curva, rampa ou separação excessiva: alongue o ramal ou reduza o deslocamento/altura.';
 if(!r.points.some(p=>Math.hypot(p.x-track.at(p.s).x,p.z-track.at(p.s).z)>track.widthAt(p.s)/2+ROUTE_WIDTH/2+1))return 'O ramal precisa se separar fisicamente da pista principal.';
 // Detecta cruzamentos com outros trechos (as junções com o próprio
 // segmento são intencionais). A separação vertical evita pontes falsas.
 const cells=spatial(track);
 for(let i=0;i<r.points.length;i+=4){
  const p=r.points[i],x=Math.floor(p.x/20),z=Math.floor(p.z/20);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const q of cells.get((x+dx)+':'+(z+dz))||[]){
   const delta=Math.abs(p.s-q.s);
   if(separatedRoute(f)){
    const sharing=routeSeparation(track,f,p.s)<ROUTE_WIDTH+2.1;
    const near=Math.min(delta,track.length-delta)<Math.max(11,Math.abs(routeOffset(track,f,p.s))*.85);
    if(sharing&&near)continue;
    if(!sharing&&near&&Math.hypot(p.x-q.x,p.z-q.z)>=(q.width+ROUTE_WIDTH)/2+.65)continue;
   }else if(Math.min(delta,track.length-delta)<Math.max(22,Math.abs(routeOffset(track,f,p.s))*1.7))continue;
   if(Math.hypot(p.x-q.x,p.z-q.z)<(q.width+ROUTE_WIDTH)/2+.65&&Math.abs(p.y-q.y)<6.5)return 'O ramal invade outro trecho sem altura suficiente.';
  }
 }
 // Ramais diferentes também não podem atravessar a mesma área em
 // alturas incompatíveis, mesmo quando suas posições percentuais diferem.
 for(const g of others){
  if(g===f||g.type!=='shortcut'||(g.end-g.start)*track.length<45||(g.end-g.start)*track.length>1500)continue;
  let other;try{other=buildRoute(track,g)}catch{continue}
  const cells=new Map();
  for(let i=0;i<other.points.length;i+=4){const p=other.points[i],key=Math.floor(p.x/12)+':'+Math.floor(p.z/12);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(p)}
  for(let i=0;i<r.points.length;i+=4){const p=r.points[i],x=Math.floor(p.x/12),z=Math.floor(p.z/12);
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const q of cells.get((x+dx)+':'+(z+dz))||[])
    if(Math.hypot(p.x-q.x,p.z-q.z)<ROUTE_WIDTH+.55&&Math.abs(p.y-q.y)<6.5)return 'Dois ramais se cruzam sem desnível suficiente.';
  }
 }
 return '';
}
export function attachRoutes(track,features){
 const routes=features.filter(f=>f.type==='shortcut').map((f,i)=>buildRoute(track,f,i+1));
 track.routes=routes;track.routeById=new Map(routes.map(r=>[r.id,r]));
 return track;
}
// A high branch must not have a post piercing a lower road or chute.
export function routeSupportClear(track,route,p,radius=.65){
 const cells=spatial(track),x=Math.floor(p.x/20),z=Math.floor(p.z/20),blocked=q=>
  q.y-Math.abs(q.bank||0)*(q.width/2)-.5<p.y-.45&&Math.hypot(p.x-q.x,p.z-q.z)<q.width/2+radius+1;
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const q of cells.get((x+dx)+':'+(z+dz))||[])if(blocked(q))return false;
 for(const other of track.routes||[])for(let i=0;i<other.points.length;i+=3){
  const q=other.points[i];if(other===route&&Math.abs(q.s-p.s)<12)continue;
  if(blocked(q))return false;
 }
 return true;
}
export function trackForBall(track,b){
 if(track.routeGeometry&&b.routeId===track.routeGeometry.id)return track;
 return (track.baseTrack||track).routeById?.get(b.routeId)?.track||track.baseTrack||track;
}
export function routeTransition(track,b,oldS){
 if(!track.routes?.length)return null;
 const L=track.length;
 if(b.routeId!=null){
  const r=track.routeById.get(b.routeId);if(!r){b.routeId=null;return null}
  // Ramais nunca atravessam a emenda da volta, inclusive ao recuar.
  const u=mod(b.s,L);
  if(u>=r.start&&u<r.end)return null;
  const lane=r.feature.side*Math.max(0,(track.widthAt(b.s)-ROUTE_WIDTH)/2);
  b.x+=lane;b.routeId=null;b.routeExits=(b.routeExits||0)+1;return {kind:'exit',route:r};
 }
 if(b.s<=oldS||b.air||b.s<0||Math.floor(oldS/L)!==Math.floor(b.s/L))return null;
 const a=mod(oldS,L),z=mod(b.s,L);
 for(const r of track.routes)if(a<r.start&&z>=r.start&&z<r.end){
  const lane=r.feature.side*Math.max(0,(track.widthAt(r.start)-ROUTE_WIDTH)/2);
  if(Math.abs(b.x-lane)>ROUTE_WIDTH/2-.56)continue;
  b.x-=lane;b.routeId=r.id;b.routeVisits=(b.routeVisits||0)+1;return {kind:'enter',route:r};
 }
 return null;
}
// Junções têm abertura no muro externo. No interior do trecho, os muros
// voltam quando existe espaço real entre a pista principal e o ramal.
export function junctionOpen(track,s,side){
 const u=mod(s,track.length);
 return track.routes?.some(r=>{
  if(r.feature.side!==side||u<r.start-1||u>r.end+1)return false;
  const offset=Math.abs(routeOffset(track,r.feature,u));
  return offset<track.widthAt(u)/2+ROUTE_WIDTH/2+(separatedRoute(r.feature)?1.8:.8);
 })||false;
}

// Entrada guiada suave apenas no modo assistido: cada esfera pode apontar
// para uma faixa, mas é a sua posição física no cruzamento que decide.
// Não há mudança instantânea de faixa nem garantia de vitória pelo ramal.
export function guideRoute(track,b,dt,seed=0){
 if(b.routeId||!track.routes?.length||b.v<1||b.air)return;
 const s=mod(b.s,track.length),reach=Math.min(32,Math.max(14,b.v*2.3));
 const route=track.routes.find(r=>r.start>s&&r.start-s<reach);
 if(!route)return;
 const lap=Math.floor(b.s/track.length),key=lap+':'+route.id;
 const lane=route.feature.side*Math.max(0,(track.widthAt(route.start)-ROUTE_WIDTH)/2);
 if(b.routeChoiceKey!==key){
  let hash=Math.imul((seed|0)+101,0x9e3779b1)^Math.imul(b.id+31,0x85ebca6b)^Math.imul(route.id+lap*17+7,0xc2b2ae35);
  hash=Math.imul(hash^(hash>>>16),0x7feb352d);hash=Math.imul(hash^(hash>>>15),0x846ca68b);hash=(hash^(hash>>>16))>>>0;
  b.routeChoiceKey=key;b.routeChoice=hash/4294967296<(Math.abs(b.x-lane)<2?.68:.43);
 }
 if(b.routeChoice)b.vx+=clamp((lane-b.x)*2.8-b.vx*1.35,-8,8)*dt;
}
