import {makeTrack,WIDTH} from './physics.js';
export const VIADUCT={
 id:'viaduto',name:'Viaduto das Águias',tag:'Montanha · cruzamento em desnível',theme:'mountain',overpass:true,
 points:[[-62,-32],[-30,-34],[30,34],[62,32],[73,0],[62,-32],[30,-34],[-30,34],[-62,32],[-73,0]],
 height:42,liftStart:.84,escape:[[.27,.32],[.67,.72]],cameras:Array.from({length:12},(_,i)=>(i+.4)/12)
};
export const EDITOR_LIMITS={points:384,features:160,length:12000,coordinate:12000};
export const ELEMENTS={
 tunnel:{name:'Túnel iluminado',color:'#a8b6fe',segment:true},
 lift:{name:'Esteira / subida',color:'#ffc35f',segment:true},
 escape:{name:'Área de escape',color:'#bca476',segment:true},
 grip:{name:'Piso aderente',color:'#7ed99b',segment:true},
 polished:{name:'Piso polido',color:'#7bc9ea',segment:true},
 pin:{name:'Pino fixo',color:'#ffd15c'},
 moving:{name:'Pino móvel',color:'#f08cdf'},
 rotor:{name:'Obstáculo giratório',color:'#ff994c'},
 gate:{name:'Portão móvel',color:'#62cfff'},
 deflector:{name:'Defletor lateral',color:'#f4e1a1'},
 jump:{name:'Rampa de salto',color:'#4b9fff'},
 fork:{name:'Bifurcação rápida / lenta',color:'#35dfb2'}
};
const safeName=value=>String(value??'').trim().slice(0,36);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const round=v=>Math.round(v*1e6)/1e6;
export function defaultFeatures(c){
 if(Array.isArray(c.features))return c.features.map(f=>({...f}));
 const restricted=[...(c.tunnel?[c.tunnel]:[]),...(c.midLift?[c.midLift]:[]),[c.liftStart??.83,.94]];
 let escapes=(c.escape||[]).map(a=>[...a]);
 for(const [a,b] of restricted)escapes=escapes.flatMap(([start,end])=>end<=a||start>=b?[[start,end]]:[[start,Math.min(end,a)],[Math.max(start,b),end]].filter(([x,y])=>y-x>.012));
 return [
  ...(c.tunnel?[{type:'tunnel',start:c.tunnel[0],end:c.tunnel[1]}]:[]),
  ...(c.midLift?[{type:'lift',start:c.midLift[0],end:c.midLift[1],rise:0}]:[]),
  ...escapes.map(([start,end])=>({type:'escape',start,end})),
  {type:'grip',start:.32,end:.38},{type:'polished',start:.66,end:.71}
 ];
}
export function worldPoints(c){
 const scale=c.coordinateScale===1?1:c.points.length<=12?1.22:1.09;
 return c.points.map(([x,z])=>[Math.round(x*scale*1000)/1000,Math.round(z*scale*1000)/1000]);
}
function normalizeFeatures(raw){
 if(!Array.isArray(raw)||raw.length>EDITOR_LIMITS.features)throw Error('Máximo de '+EDITOR_LIMITS.features+' elementos por circuito.');
 return raw.map(f=>{
  if(!f||!Object.hasOwn(ELEMENTS,f.type)||typeof f.start!=='number'||!Number.isFinite(f.start)||f.start<=0||f.start>=1)throw Error('Elemento com tipo ou posição inválida.');
  const segment=ELEMENTS[f.type].segment,start=round(f.start);
  if(!segment)return {type:f.type,start,side:f.side===-1?-1:1};
  if(typeof f.end!=='number'||!Number.isFinite(f.end)||f.end<=f.start||f.end>=1)throw Error('Selecione início e fim do trecho em ordem, sem cruzar a largada.');
  return {type:f.type,start,end:round(f.end),...(f.type==='lift'?{rise:clamp(Number(f.rise)||0,0,30)}:{})};
 });
}
export function draftConfig(raw,id=raw?.id){
 if(!raw||!Array.isArray(raw.points)||raw.points.length<3||raw.points.length>EDITOR_LIMITS.points)throw Error('O traçado precisa de 3 a '+EDITOR_LIMITS.points+' pontos.');
 const name=safeName(raw.name);if(!name)throw Error('Informe o nome do circuito.');
 const points=raw.points.map(p=>{
  if(!Array.isArray(p)||p.length!==2||!p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=EDITOR_LIMITS.coordinate))throw Error('Coordenadas fora dos limites de segurança.');
  return p.map(v=>Math.round(v*1000)/1000);
 });
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(a[0]-b[0],a[1]-b[1])<8)throw Error('Afaste os pontos consecutivos pelo menos 8 m, inclusive o primeiro e o último.');
 }
 const height=clamp(+raw.height||28,16,120),theme=['mountain','city','desert'].includes(raw.theme)?raw.theme:'mountain';
 const liftStart=clamp(Number(raw.liftStart)||.83,.65,.89);
 const features=normalizeFeatures(defaultFeatures({...raw,escape:raw.escape??[[.22,.28],[.61,.67]]}));
 const midLift=Array.isArray(raw.midLift)&&raw.midLift.length===2&&raw.midLift.every(Number.isFinite)&&raw.midLift[0]>0&&raw.midLift[1]>raw.midLift[0]&&raw.midLift[1]<liftStart&&features.some(f=>f.type==='lift'&&Math.abs(f.start-raw.midLift[0])<1e-6&&Math.abs(f.end-raw.midLift[1])<1e-6)?raw.midLift:undefined;
 return {id:typeof id==='string'&&/^custom-[a-z0-9-]{1,52}$/.test(id)?id:'custom-'+Date.now().toString(36),name,tag:'Circuito personalizado',theme,points,height,liftStart,...(midLift?{midLift}:{}),coordinateScale:raw.coordinateScale===1?1:undefined,escape:[],features,cameras:Array.from({length:Math.min(96,Math.max(12,Math.ceil(points.length/2)))},(_,i)=>(i+.4)/Math.min(96,Math.max(12,Math.ceil(points.length/2)))),overpass:true,randomObstacles:clamp(Math.round(Number(raw.randomObstacles??raw.obstacles)||0),0,25)};
}
export function validateCircuit(raw,{id=raw?.id,seed=2026,obstacles=raw?.randomObstacles??raw?.obstacles??25}={}){
 const config=draftConfig(raw,id);config.randomObstacles=clamp(Math.round(Number(obstacles)||0),0,25);
 // Primeiro monta só a geometria, para validar todos os trechos antes de gerar as peças.
 const geometry=makeTrack({...config,features:[]},seed,0,true),L=geometry.length;
 if(L<120||L>EDITOR_LIMITS.length)throw Error('O circuito precisa ter entre 120 m e 12 km.');
 const sections=config.features.filter(f=>ELEMENTS[f.type].segment);
 for(const f of sections){
  if((f.end-f.start)*L<(f.type==='lift'?12:5))throw Error(ELEMENTS[f.type].name+': trecho curto demais.');
  if(f.start*L<12||f.end*L>L-24)throw Error(ELEMENTS[f.type].name+': mantenha a área de largada livre.');
  if(['lift','escape','tunnel'].includes(f.type)&&f.start<.94&&f.end>config.liftStart)throw Error(ELEMENTS[f.type].name+': não sobreponha a esteira principal.');
  if(f.type==='lift'&&f.end>=config.liftStart-.01&&f.rise)throw Error('Deixe espaço para terminar a subida antes da esteira principal.');
  if(f.type==='lift'&&f.rise>Math.min(30,(f.end-f.start)*L*.45))throw Error('Subida muito íngreme: diminua a elevação ou alongue a esteira.');
 }
 for(let i=0;i<sections.length;i++)for(let j=0;j<i;j++){
  const a=sections[i],b=sections[j];
  if(a.start<b.end&&b.start<a.end&&((['lift','escape','tunnel'].includes(a.type)&&['lift','escape','tunnel'].includes(b.type))||(['grip','polished'].includes(a.type)&&['grip','polished'].includes(b.type))))throw Error('Trechos incompatíveis sobrepostos: '+ELEMENTS[a.type].name+' e '+ELEMENTS[b.type].name+'.');
 }
 let t;
 try{t=makeTrack(config,seed,config.randomObstacles,true)}catch(e){throw Error(e.message==='Circuito sem espaço para os obstáculos'?'O traçado não tem espaço para os obstáculos aleatórios. Reduza a quantidade.':e.message)}
 for(const p of t.samples){
  if(!Number.isFinite(p.curve)||!Number.isFinite(p.y)||Math.abs(p.slope)>1.5)throw Error('Curva ou inclinação inválida. Ajuste os pontos ou a altura.');
  for(const side of [-1,1]){
   const a=t.point(p.s,side*(t.boundary(p.s).width+.15)),b=t.point(p.s+t.ds,side*(t.boundary(p.s+t.ds).width+.15));
   if((b[0]-a[0])*p.tx+(b[2]-a[2])*p.tz<.015)throw Error('Uma curva está fechada demais para a largura da pista.');
  }
 }
 // Índice espacial: evita comparar todos os pares em circuitos quilométricos.
 const cells=new Map(),size=14;
 for(let i=0;i<t.samples.length;i+=Math.max(1,Math.round(1.5/t.ds))){
  const a=t.samples[i],x=Math.floor(a.x/size),z=Math.floor(a.z/size);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const b of cells.get((x+dx)+':'+(z+dz))||[]){
   const ds=Math.min(a.s-b.s,t.length-a.s+b.s);
   if(ds<23)continue;
   if(Math.hypot(a.x-b.x,a.z-b.z)<WIDTH+1.5&&Math.abs(a.y-b.y)<(t.tunnelAt(a.s)||t.tunnelAt(b.s)?8:6.5))throw Error('Trechos se cruzam sem altura suficiente. Afaste-os ou aumente o desnível.');
  }
  const key=x+':'+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(a);
 }
 return {config,track:t};
}
