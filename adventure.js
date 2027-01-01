// Vale das Encruzilhadas: layouts reproduzíveis por semente, nunca sorteados
// no renderer nem no receptor TV. Cada geração usa a geometria do editor.
import {CROSSROADS,featureIssue,validateCircuit} from './circuits.js';
import {makeTrack,resizeObstacleMix} from './physics.js';
import {buildRoute,routeIssue} from './routes.js';
export const ADVENTURE_ID=CROSSROADS.id;
const limit=2147483646;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rounded=v=>Math.round(v*1000)/1000;
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
// Incremento persistido pelo chamador: não se repete até esgotar o espaço.
// A primeira semente pode ser aleatória. A permutação muda bastante a planta.
export function nextAdventureSeed(previous,random=Math.random){
 return Number.isInteger(previous)&&previous>=1&&previous<=limit?1+((previous-1+104729)%limit):1+Math.floor(clamp(random(),0,.999999999)*limit);
}
const families=[
 {name:'Oval e chicanes',points:[[0,-120],[180,-120],[260,-40],[260,100],[170,160],[60,105],[-90,165],[-240,105],[-260,-40],[-180,-120]]},
 {name:'Serpente das montanhas',points:[[0,-160],[220,-160],[290,-75],[230,-5],[95,-5],[95,85],[260,85],[260,220],[-40,230],[-40,100],[-220,100],[-265,-40],[-180,-160]]},
 {name:'Cânion das curvas',points:[[0,-150],[210,-150],[280,-30],[180,25],[290,130],[175,200],[15,135],[-130,215],[-260,145],[-200,0],[-285,-80],[-170,-150]]},
 {name:'Espiral dupla',spiral:true}
];
function spiralPoints(r){
 const turns=[1,1.22,2,3,4,5][Math.floor(r()*6)],count=Math.ceil(turns*9),pitch=turns>2?70:105,outer=110+pitch*turns,inner=outer-pitch*turns;
 const points=[];
 for(let i=0;i<=count;i++){const u=i/count,a=u*Math.PI*2*turns,rad=outer-(outer-inner)*u;points.push([rad*Math.cos(a),rad*Math.sin(a)])}
 for(let i=count;i>=0;i--){const u=i/count,a=u*Math.PI*2*turns,rad=outer-(outer-inner)*u+pitch*.48;points.push([rad*Math.cos(a),rad*Math.sin(a)])}
 // A reta que liga as duas voltas externas é a região da chegada.
 return points;
}
function geometry(random,familyIndex,attempt,chaos){
 const r=random,choice=families[familyIndex],src=choice.spiral?spiralPoints(r):choice.points,scale=(.76+r()*.55)*(1+attempt*.06),ratio=.87+r()*.3,flip=r()<.5?-1:1,angle=r()*Math.PI*2,co=Math.cos(angle),si=Math.sin(angle);
 const points=src.map(([x,z],i)=>{
  const wiggle=choice.spiral?2.8:13;
  let a=x*scale*flip+(r()-.5)*wiggle,b=z*scale*ratio+(r()-.5)*wiggle;
  return [rounded(a*co-b*si),rounded(a*si+b*co)];
 });
 const width=rounded(9+r()*3),height=rounded((choice.spiral?100:64)+r()*(choice.spiral?18:51));
 return {...CROSSROADS,tag:'Aventura procedural · '+choice.name,theme:['mountain','desert','city'][Math.floor(r()*3)],points,roadWidth:width,height,liftStart:.79+r()*.045,
  pointProfiles:points.map((_,i)=>({width:i%3===1?rounded(8.6-chaos*.52):i%3===2?12:width,radius:rounded((choice.spiral?25:30)+r()*27)})),features:[],cameras:Array.from({length:22},(_,i)=>(i+.4)/22)};
}
function allocate(config,r){
 // Each segment is placed using the same geometric constraints as the editor.
 let base=makeTrack(config,0,0,true),L=base.length,features=[];
 const seg=(type,start,end,extra={})=>({type,start,end,...extra});
 const allowed=f=>!featureIssue(base,f,features);
 // A curved lift in the central part of the lap, followed by a natural descent.
 const curves=base.samples.filter(p=>p.t>.28&&p.t<.52&&Math.abs(p.curve)>.009&&Math.abs(p.curve)<.065);
 for(let j=0;j<35&&curves.length;j++){const p=curves[Math.floor(r()*curves.length)],span=(42+r()*32)/L;const f=seg('lift',p.t-span/2,p.t+span/2,{rise:14+r()*8,returnSpan:(32+r()*20)/L});if(allowed(f)){features.push(f);base=makeTrack({...config,features},0,0,true);break}}
 if(!features.some(f=>f.type==='lift'))throw Error('Sem espaço para a esteira em curva');
 // Real alternate paths. Sample the available portions of track, trying the
 // inside/outside of curves until both a shorter and a longer route exist.
 // Reserva uma galeria longa antes de distribuir os ramais.
 for(let i=0;i<30;i++){
  const start=.045+r()*.55,end=start+(65+r()*65)/L;
  const tunnel=seg('tunnel',start,end);
  if(end<config.liftStart-.04&&allowed(tunnel)&&!features.some(g=>start<g.end+g.returnSpan+.015&&end>g.start-.015)){features.push(tunnel);break}
 }
 const desired=3+Math.floor(r()*4),kinds=['chute','boost','plain','plain','boost','chute'];
 for(let i=0;i<desired;i++){
  const kind=kinds[i],wantShort=i%2===0;let best=null,bestScore=-Infinity;
  for(let j=0;j<95;j++){
   const start=.055+r()*(config.liftStart-.19),span=(85+r()*Math.min(110,L*.085))/L,end=start+span;
   if(end>config.liftStart-.035)continue;
   const p=base.at((start+end)*L/2),side=j%3===0?(r()<.5?-1:1):(Math.sign(p.curve)||1)*(wantShort?1:-1);
   const separation=16+r()*13,depth=kind==='chute'?-(7+r()*9):wantShort?-(r()*2):2+r()*8;
   const f=seg('shortcut',start,end,{side,separation,rise:depth,style:kind,junctionProfile:'separated',...(kind==='boost'||kind==='chute'?{targetSpeed:kind==='chute'?13+r()*3:16+r()*5}:{})});
   if(!allowed(f))continue;
   const route=buildRoute(base,f),score=(wantShort?-route.delta:route.delta)+(r()-.5)*1.5;
   if((wantShort?route.delta<-.8:route.delta>.8)&&score>bestScore){best=f;bestScore=score;if(j>10)break}
  }
  if(best)features.push(best);
 }
 if(features.filter(f=>f.type==='shortcut').length<2||!features.some(f=>f.style==='chute')||!features.some(f=>f.style==='boost'))throw Error('Ramais insuficientes');
 // Fast sectors, tunnel and variable grip on unused track; no obstacles on lifts.
 for(const type of ['speed','speed','grip','polished','escape']){
  for(let j=0;j<55;j++){
   const start=.05+r()*(config.liftStart-.16),span=(type==='tunnel'?65+r()*75:type==='speed'?38+r()*65:20+r()*30)/L,end=start+span;
   if(end>=config.liftStart-.025||features.some(f=>f.end&&start<f.end+.012&&end>f.start-.012))continue;
   const f=seg(type,start,end,type==='speed'?{targetSpeed:15+r()*6}:{});
   if(allowed(f)){features.push(f);break}
  }
 }
 // Longer safe ramals may consume the random candidates. Reserve a shorter
 // free speed sector if needed rather than accepting a layout without one.
 if(!features.some(f=>f.type==='speed')){
  for(let start=.05;start<config.liftStart-.04;start+=5/L){
   const end=start+20/L;
   if(end>=config.liftStart-.025||features.some(f=>f.end&&start<(f.type==='lift'?f.end+(f.returnSpan||.06):f.end)+.006&&end>f.start-.006))continue;
   const f=seg('speed',start,end,{targetSpeed:16});
   if(allowed(f)){features.push(f);break}
  }
 }
 if(!features.some(f=>f.type==='speed'))throw Error('Sem espaço para setor acelerado');
 base=makeTrack({...config,features},0,0,true);
 const types=['fork','jump','boost','brake','moving','gate','rotor','bumpers','chicane','sweeper'];
 const fixed=4+Math.floor(r()*3);
 for(let i=0;i<fixed;i++)for(let j=0;j<80;j++){
  const type=types[(i+Math.floor(r()*types.length))%types.length],start=.035+r()*(config.liftStart-.065),f={type,start,side:r()<.5?-1:1,power:.7+r()*.85};
  if(features.some(g=>g.type==='shortcut'&&start>g.start-.016&&start<g.end+.016||g.type==='lift'&&start>g.start-.011&&start<g.end+(g.returnSpan||.06)+.011))continue;
  if(allowed(f)){features.push(f);break}
 }
 return features.map(f=>({...f,start:Math.round(f.start*1e6)/1e6,...(f.end?{end:Math.round(f.end*1e6)/1e6}:{})}));
}
export function generateAdventure(seed,{obstacles=8,advanced=true,level='custom',mix=null,chaos=2}={}){
 if(!Number.isInteger(seed)||seed<1||seed>limit)throw Error('Semente inválida');
 chaos=clamp(Math.round(Number(chaos))||2,1,4);
 const random=rng(seed),first=Math.floor(random()*families.length);let error;
 for(let attempt=0;attempt<14;attempt++){
  // Try a different family if a random design cannot satisfy safety rules.
  const family=(first+Math.floor(attempt/3))%families.length;
  try{
   const raw=geometry(random,family,attempt,chaos);raw.features=allocate(raw,random);
   const {config}=validateCircuit(raw,{obstacles:0,seed});
   const finished={...config,id:ADVENTURE_ID,name:CROSSROADS.name,tag:raw.tag+' · '+['','Moderada','Aventura','Caótica','Insana'][chaos],chaos,adventureSeed:seed,randomObstacles:obstacles};
   const t=makeTrack(finished,seed,obstacles,advanced,level,resizeObstacleMix(mix,obstacles));
   if(t.routes.some(r=>routeIssue(t,r.feature,finished.features)))throw Error('Ramais interferem na geometria final');
   if(!t.routes.some(x=>x.delta<-.8)||!t.routes.some(x=>x.delta>.8))throw Error('Faltam trajetos curtos e longos');
   return t;
  }catch(e){error=e}
 }
 throw Error('Não foi possível gerar um Vale válido: '+error?.message);
}
