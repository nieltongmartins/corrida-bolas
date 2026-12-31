import {routeIssue,MAX_ROUTES} from './routes.js';
import {capsuleIssue} from './battle.js';
import {makeTrack,WIDTH,PIECE_SPANS,pieceIssue,MIXED_PIECES} from './physics.js';
export const VIADUCT={
 id:'viaduto',name:'Viaduto das Águias',tag:'Montanha · cruzamento em desnível',theme:'mountain',overpass:true,
 points:[[-62,-32],[-30,-34],[30,34],[62,32],[73,0],[62,-32],[30,-34],[-30,34],[-62,32],[-73,0]],
 height:42,liftStart:.84,escape:[[.27,.32],[.67,.72]],cameras:Array.from({length:12},(_,i)=>(i+.4)/12)
};
// Circuito largo e original: quatro curvas amplas com ramais independentes.
export const CROSSROADS={
 id:'encruzilhada',name:'Vale das Encruzilhadas',tag:'Aventura procedural · nova pista a cada prova',theme:'mountain',coordinateScale:1,
 points:[[-125,-110],[70,-110],[160,-55],[160,85],[85,155],[-45,155],[-100,85],[-210,85],[-240,-30],[-210,-110]],
 roadWidth:12,height:78,liftStart:.82,pointProfiles:Array.from({length:10},()=>({radius:42})),
 features:[
  {type:'shortcut',start:.1345,end:.2095,side:1,separation:14,rise:-1},
  {type:'shortcut',start:.224,end:.304,side:-1,separation:16,rise:5},
  {type:'shortcut',start:.345,end:.425,side:1,separation:20,rise:1},
  {type:'shortcut',start:.438,end:.512,side:-1,separation:15,rise:8},
  {type:'shortcut',start:.537,end:.637,side:1,separation:18,rise:-3},
  {type:'shortcut',start:.7135,end:.7965,side:1,separation:19,rise:3},
  ...[
   ['boost',.065,1,1.3],['jump',.103,-1,1],['brake',.323,1,1.1],
   ['boost',.414,-1,1.4],['jump',.456,1,.85],['brake',.525,-1,1.15],
   ['boost',.686,1,1.4],['jump',.700,-1,1.1]
  ].map(([type,start,side,power])=>({type,start,side,power}))
 ],cameras:Array.from({length:18},(_,i)=>(i+.4)/18),overpass:true
};
// Três ovais de velocidade originais: duas curvas semicirculares e duas
// retas. A largada e a esteira de retorno ficam na mesma reta.
function oval({id,name,theme,half,radius,start,height,width,bankDegrees,targetSpeed}){
 const z=radius+2;
 return {id,name,theme,series:'speedway',tag:'Oval de alta velocidade · peralte '+bankDegrees+'°',coordinateScale:1,
  points:[[start,-z],[half,-z],[half,z],[-half,z],[-half,-z]],pointProfiles:Array.from({length:5},()=>({radius})),
  roadWidth:width,height,liftStart:.86,escape:[],features:[],randomObstacles:0,
  speedway:{bankDegrees,radius,targetSpeed},cameras:Array.from({length:16},(_,i)=>(i+.4)/16)};
}
export const SPEEDWAYS=[
 oval({id:'oval-sprint',name:'Oval Sprint',theme:'mountain',half:140,radius:57,start:28,height:30,width:10,bankDegrees:27,targetSpeed:16.8}),
 oval({id:'oval-thunder',name:'Oval Thunder',theme:'city',half:210,radius:75,start:25,height:45,width:11,bankDegrees:30,targetSpeed:20.3}),
 oval({id:'oval-hyper',name:'Superoval Hyper',theme:'desert',half:295,radius:92,start:35,height:62,width:12,bankDegrees:32,targetSpeed:22.5})
];
export const EDITOR_LIMITS={points:384,features:160,length:12000,coordinate:12000};
export const ELEMENTS={
 shortcut:{name:'Ramal alternativo (atalho / desvio)',color:'#4bd9d1',segment:true},
 tunnel:{name:'Túnel iluminado',color:'#a8b6fe',segment:true},
 lift:{name:'Esteira / subida',color:'#ffc35f',segment:true},
 escape:{name:'Área de escape',color:'#bca476',segment:true},
 grip:{name:'Piso aderente',color:'#7ed99b',segment:true},
 polished:{name:'Piso polido',color:'#7bc9ea',segment:true},
 speed:{name:'Faixa de velocidade',color:'#35dfb2',segment:true},
 pin:{name:'Pino fixo',color:'#ffd15c'},
 moving:{name:'Pino móvel',color:'#f08cdf'},
 rotor:{name:'Obstáculo giratório',color:'#ff994c'},
 gate:{name:'Portão móvel',color:'#62cfff'},
 deflector:{name:'Defletor lateral',color:'#f4e1a1'},
 boost:{name:'Rampa aceleradora',color:'#35dfb2'},
 brake:{name:'Rampa desaceleradora',color:'#ff8f51'},
 capsule:{name:'Ponto de poderes (3 cápsulas)',color:'#65e6ff'},
 jump:{name:'Rampa de salto',color:'#4b9fff'},
 fork:{name:'Bifurcação rápida / lenta',color:'#35dfb2'},
 chicane:{name:'Chicane alternada',color:'#f77f70'},
 bumpers:{name:'Dupla de amortecedores elásticos',color:'#ad86f5'},
 sweeper:{name:'Braço oscilante',color:'#ee6d5b'},
 stand:{name:'Arquibancada',color:'#c1a7f4'},
 boxes:{name:'Boxes e paddock',color:'#dfad84'},
 camera:{name:'Câmera de transmissão',color:'#e4eef5'}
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
  if(!segment)return {type:f.type,start,side:f.side===-1?-1:1,...(PIECE_SPANS[f.type]?{power:clamp(Number(f.power)||1,.55,1.7)}:{}),...(f.type==='camera'?{cameraStyle:['low','high','sector'].includes(f.cameraStyle)?f.cameraStyle:'low'}:{})};
  if(typeof f.end!=='number'||!Number.isFinite(f.end)||f.end<=f.start||f.end>=1)throw Error('Selecione início e fim do trecho em ordem, sem cruzar a largada.');
  return {type:f.type,start,end:round(f.end),...(f.type==='lift'?{rise:clamp(Number(f.rise)||0,0,30),...(Number.isFinite(f.returnSpan)?{returnSpan:clamp(f.returnSpan,.006,.12)}:{})}:{}),...(f.type==='shortcut'?{side:f.side===-1?-1:1,separation:clamp(Number(f.separation)||14,9,45),rise:clamp(Number(f.rise)||0,-18,25),...(['boost','chute','plain'].includes(f.style)?{style:f.style}:{}),...(f.junctionProfile==='separated'?{junctionProfile:f.junctionProfile}:{}),...(Number.isFinite(f.targetSpeed)?{targetSpeed:clamp(f.targetSpeed,12,23)}:{})}:{}),...(f.type==='speed'?{targetSpeed:clamp(Number(f.targetSpeed)||18,12,23)}:{})};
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
 const speedway=raw.speedway&&['bankDegrees','radius','targetSpeed'].every(k=>Number.isFinite(raw.speedway[k]))?{
  bankDegrees:clamp(raw.speedway.bankDegrees,10,35),radius:clamp(raw.speedway.radius,30,120),targetSpeed:clamp(raw.speedway.targetSpeed,12,23)
 }:undefined;
 const pointProfiles=Array.isArray(raw.pointProfiles)?points.map((_,i)=>{
  const p=raw.pointProfiles[i]||{};
  return {...(Number.isFinite(p.height)?{height:clamp(p.height,2,160)}:{}),...(Number.isFinite(p.width)?{width:clamp(p.width,6.5,12)}:{}),...(Number.isFinite(p.radius)?{radius:clamp(p.radius,5,speedway?120:60)}:{})};
 }):undefined;
 const roadWidth=clamp(Number(raw.roadWidth)||WIDTH,6.5,12);
 const height=clamp(+raw.height||28,16,120),theme=['mountain','city','desert'].includes(raw.theme)?raw.theme:'mountain';
 const liftStart=clamp(Number(raw.liftStart)||.83,.65,.89);
 const features=normalizeFeatures(defaultFeatures({...raw,escape:raw.escape??[[.22,.28],[.61,.67]]}));
 if(features.filter(f=>f.type==='shortcut').length>MAX_ROUTES)throw Error('Máximo de '+MAX_ROUTES+' ramais por circuito.');
 const midLift=Array.isArray(raw.midLift)&&raw.midLift.length===2&&raw.midLift.every(Number.isFinite)&&raw.midLift[0]>0&&raw.midLift[1]>raw.midLift[0]&&raw.midLift[1]<liftStart&&features.some(f=>f.type==='lift'&&Math.abs(f.start-raw.midLift[0])<1e-6&&Math.abs(f.end-raw.midLift[1])<1e-6)?raw.midLift:undefined;
 const midLiftProfile=midLift&&Array.isArray(raw.midLiftProfile)&&raw.midLiftProfile.length===2&&raw.midLiftProfile.every(Number.isFinite)&&raw.midLiftProfile[0]>=.2&&raw.midLiftProfile[0]<raw.midLiftProfile[1]&&raw.midLiftProfile[1]<=1?[...raw.midLiftProfile]:undefined;
 return {id:typeof id==='string'&&/^custom-[a-z0-9-]{1,52}$/.test(id)?id:'custom-'+Date.now().toString(36),name,tag:'Circuito personalizado',theme,points,roadWidth,...(speedway?{speedway}:{}),...(pointProfiles?{pointProfiles}:{}),height,liftStart,...(midLift?{midLift}:{}),...(midLiftProfile?{midLiftProfile}:{}),coordinateScale:raw.coordinateScale===1?1:undefined,escape:[],features,cameras:Array.from({length:Math.min(96,Math.max(12,Math.ceil(points.length/2)))},(_,i)=>(i+.4)/Math.min(96,Math.max(12,Math.ceil(points.length/2)))),overpass:true,randomObstacles:clamp(Math.round(Number(raw.randomObstacles??raw.obstacles)||0),0,25)};
}
// A mesma regra usada no editor e na validação definitiva, com motivo individual.
function sectionIssue(t,f,others){
 const L=t.length;
 if(t.speedZones?.some(([a,b])=>f.start*L<b&&f.end*L>a)&&['shortcut','lift','escape','tunnel'].includes(f.type))return 'Trecho reservado à rampa de alta velocidade.';
 if(f.type==='shortcut')return routeIssue(t,f,others);
 if(f.type==='speed'&&others.some(g=>g!==f&&g.end&&['shortcut','lift','tunnel','escape','speed'].includes(g.type)&&f.start<g.end&&g.start<f.end))return 'Faixa de velocidade sobre trecho incompatível.';
 if((f.end-f.start)*L<(f.type==='lift'?12:5))return 'trecho curto demais.';
 if(f.start*L<12||f.end*L>L-24)return 'muito perto da largada/grid.';
 if(['lift','escape','tunnel'].includes(f.type)&&f.start<.94&&f.end>t.config.liftStart)return 'Sobre a esteira principal.';
 if(f.type==='lift'&&f.end>=t.config.liftStart-.01&&f.rise)return 'Deixe espaço antes da esteira principal.';
 if(f.type==='lift'&&f.rise>Math.min(30,(f.end-f.start)*L*.45))return 'Subida muito íngreme: alongue ou diminua a altura.';
 if(['lift','escape','tunnel'].includes(f.type)&&others.some(g=>g!==f&&g.type==='shortcut'&&f.start<g.end&&g.start<f.end))return 'Trecho sobre um ramal alternativo.';
 const overlap=others.find(g=>g!==f&&ELEMENTS[g.type]?.segment&&f.start<g.end&&g.start<f.end&&((['lift','escape','tunnel'].includes(f.type)&&['lift','escape','tunnel'].includes(g.type))||(['grip','polished'].includes(f.type)&&['grip','polished'].includes(g.type))));
 return overlap?'trechos incompatíveis sobrepostos: '+ELEMENTS[overlap.type].name+'.':'';
}
export function featureIssue(t,f,others=[]){
 if(ELEMENTS[f.type]?.segment)return sectionIssue(t,f,others);
 if(PIECE_SPANS[f.type])return pieceIssue(t,f,others);
 if(f.type==='camera')return '';
 if(f.type==='capsule')return capsuleIssue(t,f.start*t.length,others.filter(g=>g!==f&&(PIECE_SPANS[g.type]||g.type==='capsule')).map(g=>({s:g.start*t.length,span:PIECE_SPANS[g.type]??1.5})));
 const s=f.start*t.length,p=t.at(s);
 if(t.tunnelAt(s)||p.lift)return 'Dentro de túnel ou esteira.';
 if(Math.abs(p.curve)>.06)return 'Instalação precisa de uma reta.';
 if(s<18||s>t.length-25)return 'muito perto da largada/grid.';
 const center=t.point(s,(f.side||1)*(t.widthAt(s)/2+7),0);
 for(let i=0;i<t.samples.length;i+=Math.max(1,Math.round(2/t.ds))){const q=t.samples[i],d=Math.abs(q.s-s);if(Math.min(d,t.length-d)<19)continue;if(Math.hypot(center[0]-q.x,center[2]-q.z)<t.widthAt(q.s)/2+7&&Math.abs(q.y-center[1])<10)return 'Instalação invadiria outro trecho.'}
 if(others.some(g=>g!==f&&['stand','boxes'].includes(g.type)&&(g.side||1)===(f.side||1)&&Math.abs(g.start-f.start)*t.length<24))return 'Instalações muito próximas.';
 return '';
}
export function inspectFeatures(raw){
 const config=draftConfig(raw),features=config.features;
 // Constrói a geometria com trechos válidos, sem obstáculos, para permitir editar um projeto inválido.
 const base=makeTrack({...config,features:[]},0,0,true);
 const issues=features.map(f=>ELEMENTS[f.type].segment?sectionIssue(base,f,features):'');
 const validSections=features.filter((f,i)=>ELEMENTS[f.type].segment&&!issues[i]);
 const track=makeTrack({...config,features:validSections},0,0,true);
 features.forEach((f,i)=>{if(!ELEMENTS[f.type].segment)issues[i]=featureIssue(track,f,features)});
 return {config,track,issues};
}
export function suggestPlacement(raw,index,feature=raw.features?.[index]){
 if(!feature)return null;
 const others=(raw.features||[]).filter((_,i)=>i!==index);
 const {track:t}=inspectFeatures({...raw,features:others});
 const L=t.length,dist=ELEMENTS[feature.type].segment?Math.max((feature.end-feature.start)*L,feature.type==='shortcut'?45:feature.type==='lift'?Math.max(12,(feature.rise||0)/.45):5):0;
 const step=feature.type==='shortcut'?Math.max(5,L/120):Math.max(1,L/2400),target=feature.start*L;
 if(!Number.isFinite(dist)||dist>L-40)return null;
 for(let d=0;d<L;d+=step)for(const sign of d===0?[1]:[1,-1]){
  const s=target+d*sign;if(s<.01||s+dist>=L)continue;
  const candidate={...feature,start:s/L,...(dist?{end:(s+dist)/L}:{})};
  if(!featureIssue(t,candidate,others)){
   // Um novo trecho não pode invadir peças manuais que já estejam válidas.
   if(ELEMENTS[candidate.type].segment&&['lift','tunnel','escape'].includes(candidate.type)&&others.some(g=>(PIECE_SPANS[g.type]||g.type==='capsule')&&g.start*L+(PIECE_SPANS[g.type]??1.5)+.5>=s&&g.start*L-(PIECE_SPANS[g.type]??1.5)-.5<=s+dist))continue;
   return candidate;
  }
 }
 return null;
}
export function autoPieces(raw,count=4,type='mixed'){
 const features=[...(raw.features||[])],types=['pin','jump','gate','fork','moving','rotor','deflector',...MIXED_PIECES.filter(t=>['bumpers','chicane','sweeper'].includes(t))];
 const {track:t}=inspectFeatures(raw);
 let added=0;count=clamp(Math.round(count)||1,1,25);
 for(let i=0;i<count&&features.length<EDITOR_LIMITS.features;i++){
  const f={type:type==='mixed'?types[i%types.length]:type,start:.08+.72*(i+.5)/count,side:i%2?-1:1,power:[.72,1.05,1.5][i%3]};
  // Busca usando geometria já montada, somente reservas atualizadas.
  let choice=null,step=Math.max(1,t.length/2400);
  for(let d=0;d<t.length&&!choice;d+=step)for(const sign of d===0?[1]:[1,-1]){
   const u=f.start+d*sign/t.length;if(u<=0||u>=1)continue;const g={...f,start:u};
   if(!featureIssue(t,g,features)){choice=g;break}
  }
  if(choice){features.push(choice);added++}
 }
 return {features,added};
}
export function validateCircuit(raw,{id=raw?.id,seed=2026,obstacles=raw?.randomObstacles??raw?.obstacles??25}={}){
 const config=draftConfig(raw,id);config.randomObstacles=clamp(Math.round(Number(obstacles)||0),0,25);
 const analysis=inspectFeatures(config),L=analysis.track.length;
 if(L<120||L>EDITOR_LIMITS.length)throw Error('O circuito precisa ter entre 120 m e 12 km.');
 const bad=analysis.issues.findIndex(Boolean);
 if(bad>=0){
  const f=config.features[bad],msg=analysis.issues[bad];
  throw Error(ELEMENTS[f.type].name+': '+(PIECE_SPANS[f.type]?'fora de um trecho seguro: ':'')+msg+(msg.includes('outro obstáculo')?' Obstáculos manuais muito próximos.':''));
 }
 let t;
 try{t=makeTrack(config,seed,config.randomObstacles,true)}catch(e){throw Error(e.message==='Circuito sem espaço para os obstáculos'?'O traçado não tem espaço para os obstáculos aleatórios. Reduza a quantidade.':e.message)}
 for(const p of t.samples){
  if(!Number.isFinite(p.curve)||!Number.isFinite(p.y)||Math.abs(p.slope)>1.5)throw Error('Curva ou inclinação inválida. Ajuste os pontos ou a altura.');
  for(const side of [-1,1]){
   const a=t.point(p.s,side*(t.boundary(p.s).width+.15)),b=t.point(p.s+t.ds,side*(t.boundary(p.s+t.ds).width+.15));
   if((b[0]-a[0])*p.tx+(b[2]-a[2])*p.tz<.015)throw Error('Uma curva está fechada demais para a largura da pista, perto de '+Math.round(p.t*100)+'% da volta.');
  }
 }
 // Índice espacial: evita comparar todos os pares em circuitos quilométricos.
 const cells=new Map(),size=18;
 for(let i=0;i<t.samples.length;i+=Math.max(1,Math.round(1.5/t.ds))){
  const a=t.samples[i],x=Math.floor(a.x/size),z=Math.floor(a.z/size);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const b of cells.get((x+dx)+':'+(z+dz))||[]){
   const ds=Math.min(a.s-b.s,t.length-a.s+b.s);
   if(ds<23)continue;
   if(Math.hypot(a.x-b.x,a.z-b.z)<(a.width+b.width)/2+1.5&&Math.abs(a.y-b.y)<(t.tunnelAt(a.s)||t.tunnelAt(b.s)?8:6.5))throw Error('Trechos se cruzam sem altura suficiente. Afaste-os ou aumente o desnível.');
  }
  const key=x+':'+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(a);
 }
 return {config,track:t};
}

// O esboço só contém coordenadas planas; nenhum ponto é secretamente movido.
// Caso seja necessário, a planta inteira é ampliada mantendo proporções e
// o desnível solicitado. As junções fechadas e cruzamentos passam na mesma
// validação usada por pistas importadas e pelo jogo.
export function generateCircuitFromSketch(raw,order=null){
 if(!Array.isArray(raw?.points)||raw.points.length<3)throw Error('Coloque no mínimo três pontos livres.');
 const n=raw.points.length;
 if(order!==null&&(!Array.isArray(order)||order.length!==n||new Set(order).size!==n||order.some(i=>!Number.isInteger(i)||i<0||i>=n)))throw Error('Conecte todos os pontos, sem repetir nenhum, ou use a ordem de criação.');
 const ids=order||raw.points.map((_,i)=>i),points=ids.map(i=>raw.points[i]),height=Number(raw.height);
 if(!Number.isFinite(height)||height<16||height>120)throw Error('Escolha um desnível entre 16 e 120 m.');
 if(points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Pontos inválidos.');
 const center=[0,1].map(k=>points.reduce((sum,p)=>sum+p[k],0)/n);
 const shortest=Math.min(...points.map((a,i)=>Math.hypot(a[0]-points[(i+1)%n][0],a[1]-points[(i+1)%n][1])));
 if(shortest<.1)throw Error('Há pontos coincidentes. Afaste-os antes de gerar.');
 let error='Não foi possível gerar o traçado.';
 for(const factor of [1,1.25,1.6,2,2.5,3.2,4,5,6.4,8]){
  if(shortest*factor<8)continue;
  const scaled=points.map(p=>p.map((v,k)=>center[k]+(v-center[k])*factor));
  const profiles=scaled.map((p,i)=>{
   const a=scaled[(i+n-1)%n],b=scaled[(i+1)%n],leg=Math.min(Math.hypot(p[0]-a[0],p[1]-a[1]),Math.hypot(p[0]-b[0],p[1]-b[1]));
   return {radius:clamp(leg*.42,13,60)};
  });
  // Primeiro mede o eixo arredondado; em seguida reserva esteira suficiente
  // para a altura escolhida. Não desfaz o desnível para tornar o mapa válido.
  const candidate={...raw,points:scaled,pointProfiles:profiles,features:[],midLift:undefined,midLiftProfile:undefined,coordinateScale:1,height,randomObstacles:0};
  try{
   const base=draftConfig(candidate),t=makeTrack(base,0,0,true);
   const desired=clamp(Number(raw.liftStart)||.83,.65,.89);
   const liftStart=Math.min(desired,.94-1.5*(height-2.2)/(t.length*.65));
   if(liftStart<.65||t.length<120){error='Traçado curto para o desnível selecionado.';continue}
   const v=validateCircuit({...candidate,liftStart},{obstacles:0});
   let min=Infinity,max=-Infinity,slope=0;
   for(const p of v.track.samples){min=Math.min(min,p.y);max=Math.max(max,p.y);slope=Math.max(slope,Math.abs(p.slope))}
   return {...v,scale:factor,altitude:[min,max],maxSlope:slope};
  }catch(e){error=e.message}
 }
 throw Error('Não foi possível gerar uma pista segura com a altura escolhida. '+error+' Revise a ordem dos pontos, o espaço entre curvas ou a altura.');
}
