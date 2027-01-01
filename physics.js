import {surfaceGradient,surfaceGravity} from './surface.js';
export {surfaceGravity} from './surface.js';
import {BELT_SPEED} from './belts.js';
import {MarbleBattle,battleSettings,hasPowerEffect,phasesObstacles} from './battle.js';
import {attachRoutes,trackForBall,routeTransition,guideRoute} from './routes.js';
import {GP_LAYOUTS,GP_CALENDAR} from './grand-prix.js';
// Motor de corrida em coordenadas curvilíneas (metros, segundos, gramas).
export const RADIUS=.60, WIDTH=7.2, STEP=1/120, WALL_HEIGHT=.82, MAX_DRIVERS=22;
// IDs históricos: originais preservados e os três GPs usam geometria revisada.
export const TRACKS=[
 {id:'serra',name:'Serra do Vento',tag:'Montanha · 8 curvas',theme:'mountain',points:[[0,-34],[39,-35],[53,-14],[39,7],[7,0],[-10,13],[23,30],[-32,35],[-51,15],[-47,-21]],height:21,liftStart:.83,escape:[[.18,.29],[.58,.70]],cameras:[.025,.17,.30,.49,.66,.84]},
 {id:'porto',name:'Porto Aurora',tag:'Urbano · 10 curvas',theme:'city',points:[[-36,-30],[12,-30],[46,-28],[51,-3],[25,5],[34,25],[3,36],[-4,12],[-29,16],[-52,30],[-59,-4]],height:18,liftStart:.80,escape:[[.14,.22],[.40,.49],[.65,.73]],cameras:[.025,.16,.33,.47,.68,.84]},
 {id:'canyon',name:'Cânion Rubro',tag:'Deserto · 9 curvas',theme:'desert',points:[[-40,-29],[2,-39],[42,-26],[53,-3],[32,16],[3,7],[-15,25],[8,37],[-40,40],[-56,14],[-53,-9]],height:25,liftStart:.82,midLift:[.46,.53],escape:[[.16,.27],[.52,.62],[.72,.79]],cameras:[.025,.20,.36,.52,.69,.86]},
 ...['monaco','interlagos','spa'].map(id=>GP_LAYOUTS.find(c=>c.id===id))
];
export const ALL_TRACKS=[...TRACKS,...GP_LAYOUTS.filter(c=>!TRACKS.some(t=>t.id===c.id))];
export const GP_TRACKS=GP_CALENDAR.map(c=>ALL_TRACKS.find(t=>t.id===c.id));
const mod=(x,n)=>((x%n)+n)%n, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
export const PIECE_SPANS={boost:1.45,brake:1.45,fork:5.1,deflector:3.9,jump:4.5,rotor:2.15,gate:1.45,pin:1.15,moving:1.15,chicane:4.2,bumpers:2.65,sweeper:2.45};
export const POST_HEIGHT=1.18, BEAM_RADIUS=.14, BEAM_BOTTOM=.39, BEAM_TOP=.83, ISLAND_HEIGHT=.88;
export const OBSTACLE_TYPES=['boost','brake','pin','moving','rotor','gate','deflector','jump','fork','chicane','bumpers','sweeper'];
export const MODULES={
 ice:['Gelo','Reduz o controle lateral.'],rubber:['Borracha','Freia as esferas rápidas.'],fan:['Ventilador','Rajadas alternam o lado do empurrão.'],magnet:['Ímã','Atrai as esferas para uma faixa móvel.'],turntable:['Disco giratório','Desvia conforme a posição de entrada.'],spring:['Mola','Impulsiona para cima e para a frente com física avançada.'],conveyor:['Esteiras','Um lado acelera, o outro reduz a velocidade.'],ricochet:['Ricochete','Aumenta o rebote nas paredes.'],pins:['Arena de pinos','Fileiras intercaladas desviam o pelotão.'],maze:['Labirinto','Pinos agrupados alternam a passagem.'],doors:['Portas móveis','Duas fileiras deslizam em sentidos alternados.'],paddle:['Hélice','Quatro pás giram perto do centro.'],wave:['Ondulações','Ondas percorrem a superfície.'],seesaw:['Gangorra','O peso de cada lado inclina o piso.'],suspension:['Ponte suspensa','Oscila lateralmente conforme a carga.'],vortex:['Vórtice','Calha curva com força lateral oscilante.'],elevator:['Elevador','A plataforma sobe e desce sem fila de embarque.'],trap:['Alçapão','Metade do piso se rebaixa em ciclos.'],coaster:['Montanha-russa','Subidas e descidas em sequência.'],drop:['Queda','Rampa íngreme com salto na física avançada.'],
 pendulum:['Pêndulo','A massa cruza a pista e sobe nas extremidades.'],crusher:['Esmagadores','Dois cilindros descem em fases opostas.'],piston:['Pistões','Empurram a partir das laterais.'],hammers:['Martelos duplos','Dois braços oscilam fora de fase.'],rollers:['Cilindros','Dois pares giram em sentidos opostos.'],pinball:['Pinball','Rebatedores giram rapidamente e devolvem o impacto.'],avalanche:['Avalanche','Uma esfera grande vem na contramão e se recolhe.'],catapult:['Catapulta','Arremessa a esfera na direção da corrida. Requer física avançada.'],cannon:['Canhão de ar','Um jato impulsiona a esfera na saída.'],destiny:['Setor do destino','Cinco faixas trocam de efeito a cada 5 s. Verde acelera, azul mantém, amarelo desvia, vermelho freia e roxo lança.']
};
export const MEGA=['infernoLoop','helix','rift','skyArch'];
export const CHAOS_ZONES={
 plasma:['Plasma','Acelera no centro e freia nas bordas.',(x,u,a)=>[Math.abs(x)<1?21:6,0]],
 scissors:['Tesoura','Empurra para fora e depois fecha.',(x,u)=>[13,-Math.sign(x||1)*u*24]],
 quakeGrid:['Falha sísmica','Sacode em faixas transversais.',(x,u)=>[11,18*Math.sin(15*u)]],
 roulette:['Roleta russa','Alterna disparo e frenagem.',(x,u,a)=>[Math.cos(3*a)>0?23:4,0]],
 slingshot:['Estilingue','Comprime na entrada e dispara na saída.',(x,u)=>[u<0?6:23,-4*x]],
 laser:['Fenda laser','Siga o corredor que oscila.',(x,u,a)=>[Math.abs(x-2*Math.sin(a))<1?22:7,0]],
 dunes:['Dunas de cinza','Três ondas de aceleração.',(x,u)=>[13+9*Math.cos(3*Math.PI*u),0]],
 cyclone:['Ciclone','Desvia por lado e fase.',(x,u,a)=>[14,13*Math.cos(a+x)]],
 wallRide:['Parede nuclear','As bordas aceleram.',x=>[6+Math.min(16,6*Math.abs(x)),0]],
 prism:['Prisma','Separa em três corredores.',x=>[15,8*(Math.round(x/2)*2-x)]],
 acid:['Ácido','A faixa corrosiva avança na contramão.',(x,u,a)=>[Math.sin(5*u+a)>0?5:16,-x]],
 guillotine:['Guilhotina','Janela central de frenagem intermitente.',(x,u,a)=>[Math.abs(u)<.35&&Math.sin(a)>0?3:17,0]],
 crossfire:['Fogo cruzado','Jatos opostos varrem as diagonais.',(x,u,a)=>[12,15*Math.sin(5*u+x+a)]],
 redline:['Linha vermelha','Limita a entrada e libera a velocidade aos poucos.',(x,u)=>[14+9*u,0]],
 orbit:['Órbita','Atrai para uma linha móvel.',(x,u,a)=>[16,6*(2*Math.sin(a)-x)]],
 chaosGate:['Portão do caos','Troca o lado rápido na metade do setor.',(x,u)=>[x*u>0?22:6,6*Math.sign(u)]],
 echo:['Eco de impacto','Devolve a deriva lateral como impulso.',(x,u,a,vx)=>[10+Math.min(12,Math.abs(vx)*4),-5*vx]]
};
Object.assign(MODULES,{
 infernoLoop:['Looping infernal','Volta vertical com deslocamento lateral e trilho magnético.'],
 helix:['Espiral orbital','Sobe em hélice e gira a pista de cabeça para baixo.'],
 rift:['Abismo duplo','Dois caminhos se separam. O elevado recebe propulsão extra.'],
 skyArch:['Arco celeste','Subida íngreme e mergulho de dez metros.']
},Object.fromEntries(Object.entries(CHAOS_ZONES).map(([id,v])=>[id,v.slice(0,2)])));

// Coordenadas de trilho. A distância de prova continua em s, enquanto a
// velocidade percorre o comprimento real da curva espacial.
function magneticRail(t){
 if(!t.sections.some(z=>MEGA.includes(z.type)))return t;
 const {point,center,frame}=t;
 const rail=s=>{const z=t.sectionAt(s);return z&&MEGA.includes(z.type)?z:null};
 function deck(s,x){
  const z=rail(s);
  if(!z)return point(s,x);
  const p=t.at(s),u=(mod(s,t.length)-z.s+10)/20,a=2*Math.PI*u,
   h=Math.sin(a/2)**2,w=Math.sin(a),side=x<0?-1:1;
  let along=0,lateral=x,rise=0;
  switch(z.type){
   case 'infernoLoop':
    along=6*w;rise=12*h;lateral+=z.fast*(p.width*.65+1)*w**3;break;
   case 'helix':{
    const angle=a-w;
    lateral=x*Math.cos(angle)+5*Math.sin(angle);
    rise=6*(1-Math.cos(angle))+x*Math.sin(angle)+3*h;break;
   }
   case 'rift': lateral+=side*3*h;rise=(side===z.fast?6:1)*h;break;
   case 'skyArch':rise=10*h;break;
  }
  const q=point(s,lateral);
  return [q[0]+p.tx*along,q[1]+rise,q[2]+p.tz*along];
 }
 t.frame=(s,x=0,p)=>{
  if(!rail(s))return frame(s,x,p);
  const step=sub3(deck(s+.01,x),deck(s-.01,x)),forward=unit(step);
  const dx=x<0?-.01:.01,side0=scale3(sub3(deck(s,x+dx),deck(s,x)),1/dx);
  const up=unit(cross3(side0,forward));
  return {forward,up,side:unit(cross3(forward,up)),distance:Math.hypot(...step)/.02};
 };
 t.point=(s,x=0,y=0)=>!rail(s)?point(s,x,y):y?add3(deck(s,x),scale3(t.frame(s,x).up,y)):deck(s,x);
 t.center=(s,x=0,h=0)=>rail(s)?t.point(s,x,RADIUS+h):center(s,x,h);
 return t;
}
export const EVENTS={wind:['Tempestade','Rajadas laterais por 10 s.'],quake:['Terremoto','Impulsos laterais rápidos por 7 s.'],rain:['Chuva','Reduz a aderência por 12 s.'],snow:['Nevasca','Piso escorregadio por 15 s.'],moon:['Gravidade lunar','Prolonga os saltos por 12 s.'],heavy:['Supergravidade','Acelera a queda durante 8 s.'],field:['Campo magnético','Atrai para o centro por 10 s.'],boost:['Velocidade máxima','Acelera o pelotão por 8 s.'],reverse:['Inversão','Troca as faixas das esteiras especiais por 6 s.'],eruption:['Erupção','Jatos na pista lançam as esferas durante 7 s.'],whirl:['Redemoinho','Desvia as esferas em ondas durante 9 s.'],blackout:['Apagão','Escurece a imagem nos túneis por 8 s.'],rush:['Mecanismos em dobro','Duplica a velocidade dos mecanismos móveis por 10 s.'],rainItems:['Chuva de cápsulas','Repõe as cápsulas coletadas por 5 s no Marble Battle.']};
Object.assign(EVENTS,{
 solar:['Supernova','Rajadas de aceleração sincronizadas.'],
 implosion:['Implosão','Puxa todos ao centro e reduz a velocidade.'],
 polarity:['Inversão polar','Pares e ímpares são empurrados em sentidos opostos.'],
 tsunami:['Tsunami','Uma onda de frenagem percorre a pista.']
});
export const LIMITS=[0,4,8,12,16,30,50,80];
export function challengeSettings(raw){
 const mode=['original','challenge','extreme'].includes(raw?.mode)?raw.mode:'original';
 const pick=(catalog,list)=>Object.keys(catalog).filter(k=>!Array.isArray(list)||list.includes(k));
 return {mode,vary:raw?.vary===true,local:raw?.local===true,combine:raw?.combine===true,quality:['low','high'].includes(raw?.quality)?raw.quality:'auto',level:clamp(Math.round(+raw?.level)||2,1,7),modules:pick(MODULES,raw?.modules),events:pick(EVENTS,raw?.events??[])};
}
const durations=[10,7,12,15,12,8,10,8,6,7,9,8,10,5,9,7,8,10];
const globalOnly=['rush','reverse','rainItems','blackout'];
const schedules=new WeakMap();
function schedule(track,slot){
 const c=track.obstacleMix.challenge,n=c.events.length;
 const cached=schedules.get(track);
 if(cached?.slot===slot&&cached.c===c)return cached.list;
 const seed=track.layoutSeed>>>0,draw=rng(seed^Math.imul(slot+1,176821));
 const list=[];
 for(let i=0;i<(c.combine&&n>1?2:1);i++){
  const offset=i?1+Math.floor(draw()*(n-1)):0;
  const id=c.events[(slot+seed+offset)%n],special=globalOnly.includes(id);
  if(i&&(!list.length||special||list.some(e=>globalOnly.includes(e.id)||(['rain','snow'].includes(e.id)&&['rain','snow'].includes(id))||(['moon','heavy'].includes(e.id)&&['moon','heavy'].includes(id)))))continue;
  if(id==='reverse'&&!track.sections.some(z=>z.type==='conveyor')||!track.advanced&&['moon','heavy','eruption'].includes(id)||id==='blackout'&&!track.tunnels.length&&!track.routes.some(r=>track.config.chaos&&r.feature.style==='chute'))continue;
  const base=durations[Object.keys(EVENTS).indexOf(id)];
  const duration=c.vary&&id!=='rush'?Math.round(base*(.82+draw()*.45)):base;
  const strength=c.vary&&!special ? .7+.6*draw() : 1;
  const sector=c.local&&!special?1+Math.floor(draw()*3):0;
  list.push({id,sector,duration,strength,start:10+24*slot+4*i});
 }
 schedules.set(track,{slot,c,list});return list;
}
export function eventsAt(track,time){
 const c=track.obstacleMix?.challenge;
 if(!c||c.mode==='original'||!c.events.length||time<10)return [];
 const events=[];
 for(const e of schedule(track,Math.floor((time-10)/24))){
  const age=time-e.start,left=e.duration-age;
  if(age>=0&&left>0)events.push({...e,age,left,power:e.strength*smooth(clamp(Math.min(age,left)/1.25,0,1))});
 }
 return events;
}
export function eventAt(track,time){return eventsAt(track,time)[0]?.id||''}
export function eventPower(e,s,length){
 if(!e.sector)return e.power;
 const d=mod(s,length)-(e.sector-1)*length/3;
 return e.power*smooth(clamp(Math.min(d,length/3-d)/5,0,1));
}
function forces(events,s,length){
 const f={};
 for(const e of events)f[e.id]=eventPower(e,s,length);
 return f;
}
const EMPTY_FX=Object.freeze({});
const gravityScale=f=>1-.62*Math.min(1,f.moon||0)+.8*(f.heavy||0);
// Integra os intervalos em dobro, inclusive ao voltar no replay.
export function mechanismTime(track,time){
 const c=track.obstacleMix?.challenge;
 if(!c||c.mode==='original'||!c.events.includes('rush'))return time;
 const n=c.events.length,first=(c.events.indexOf('rush')+n-(track.layoutSeed>>>0)%n)%n;
 const elapsed=Math.max(0,time-10-first*24);
 return time+10*Math.floor(elapsed/(24*n))+Math.min(10,elapsed%(24*n));
}
export const destinyIndex=(z,time,lane)=>(lane+Math.floor((time+z.phase)/5))%5;
export function obstacleMix(raw){
 const options=raw?.challenge?{challenge:challengeSettings(raw.challenge)}:{};
 if(!raw||typeof raw!=='object'||raw.mode!=='custom')return {...options,mode:'mixed',distribution:'random',counts:{}};
 let remains=25;const counts={};
 for(const type of OBSTACLE_TYPES){const n=clamp(Math.round(Number(raw.counts?.[type])||0),0,remains);counts[type]=n;remains-=n;}
 return {...options,mode:'custom',distribution:raw.distribution==='uniform'?'uniform':'random',counts};
}
export function resizeObstacleMix(raw,total){
 const mix=obstacleMix(raw);if(mix.mode!=='custom')return mix;
 total=clamp(Math.round(Number(total)||0),0,25);const sum=Object.values(mix.counts).reduce((a,b)=>a+b,0);
 if(!sum){mix.counts.boost=total;return mix}
 const quotas=OBSTACLE_TYPES.map(type=>({type,value:mix.counts[type]*total/sum}));let rest=total;
 for(const q of quotas){mix.counts[q.type]=Math.floor(q.value);rest-=mix.counts[q.type]}
 for(const q of quotas.sort((a,b)=>(b.value%1)-(a.value%1)).slice(0,rest))mix.counts[q.type]++;
 return mix;
}
export const MIXED_PIECES=['fork','moving','pin','deflector','jump','rotor','gate','bumpers','chicane','sweeper'];
// Presets determinísticos. Personalizado mantém os controles independentes.
export const COMPETITION_LEVELS=Object.freeze({
 arcade:Object.freeze({assistance:true,retire:false,realisticEscape:false}),
 competitive:Object.freeze({assistance:true,retire:true,realisticEscape:true}),
 extreme:Object.freeze({assistance:false,retire:true,realisticEscape:true})
});
export function competitionLevel(value){return ['arcade','competitive','extreme','custom'].includes(value)?value:'arcade'}
export function competitionRules(raw={}){
 const level=competitionLevel(raw.competitionLevel);
 return {competitionLevel:level,...(COMPETITION_LEVELS[level]||{assistance:raw.assistance!==false,retire:raw.retire!==false,realisticEscape:raw.realisticEscape!==false})};
}
export function pieceIssue(t,f,others=[]){
 const span=PIECE_SPANS[f.type];if(!span)return '';
 const s=f.start*t.length;
 for(let d=-span-.35;d<=span+.35;d+=.30){
  const pos=s+d,p=t.at(pos);
  if(pos<14||pos>t.length-24)return 'Muito perto da largada/grid.';
  if(p.lift)return 'Sobre uma esteira.';
  if(p.boost>0)return 'Sobre uma rampa longa de alta velocidade.';
  if(p.escape)return 'Sobre uma área de escape.';
  if(t.tunnelAt(pos))return 'Dentro de um túnel.';
  if(Math.abs(p.curve)>.137||Math.abs(p.curve)*t.widthAt(pos)/2>.57)return 'Curva fechada: procure uma reta.';
 }
 if(others.some(g=>g!==f&&(PIECE_SPANS[g.type]||g.type==='capsule')&&Math.abs(g.start*t.length-s)<span+(PIECE_SPANS[g.type]??1.5)+1.45))return 'Muito perto de outro obstáculo.';
 return '';
}
function level(t,c){
 const end=.94, H=c.height, low=c.speedway?7:2.2;
 if(t>=end)return H;
 if(t>=c.liftStart)return low+(H-low)*smooth((t-c.liftStart)/(end-c.liftStart));
 if(c.midLift){
  let [a,b]=c.midLift;const [bottom,top]=c.midLiftProfile||[.37,.62];
  if(t<a)return H-H*(1-bottom)*t/a;
  if(t<b)return H*(bottom+(top-bottom)*smooth((t-a)/(b-a)));
  return H*top-(H*top-low)*(t-b)/(c.liftStart-b);
 }
 return H-(H-low)*(c.speedway?smooth(t/c.liftStart):.80*t/c.liftStart+.20*smooth(t/c.liftStart));
}
export function makeTrack(config,layoutSeed=0,quantity=null,advanced=false,profileLevel='custom',obstacleSelection=null){
 const competitiveLayout=profileLevel==='competitive';
 // Arcos tangentes cabem entre as duas retas vizinhas, sem inverter a borda interna.
 const scale=config.coordinateScale===1?1:config.points.length<=12?1.22:1.09;
 const pts=config.points.map(([x,z])=>[x*scale,z*scale]),count=pts.length,raw=[],knots=[];
 let length=0;
 const legs=pts.map(([x,z],i)=>{
  const [u,v]=pts[(i+1)%count],len=Math.hypot(u-x,v-z);
  return {x:(u-x)/len,z:(v-z)/len,len};
 });
 const turns=legs.map((out,i)=>{
  const inc=legs[mod(i-1,count)],angle=Math.atan2(inc.x*out.z-inc.z*out.x,inc.x*out.x+inc.z*out.z);
  return {inc,out,angle,k:Math.tan(Math.abs(angle)/2)};
 });
 function push(x,z){
  const prev=raw.at(-1);
  if(prev){const d=Math.hypot(x-prev.x,z-prev.z);if(d<1e-7)return;length+=d}
  raw.push({x,z,s:length});
 }
 turns.forEach(({inc,out,angle,k},i)=>{
  const [x,z]=pts[i],r=Math.min(config.pointProfiles?.[i]?.radius??13,.987*inc.len/(k+turns[mod(i-1,count)].k),.987*out.len/(k+turns[(i+1)%count].k));
  const sign=Math.sign(angle),cx=x-inc.x*k*r-sign*inc.z*r,cz=z-inc.z*k*r+sign*inc.x*r;
  const steps=Math.max(1,Math.ceil(Math.abs(angle)*r/.12));
  for(let j=0;j<=steps;j++){
   const a=angle*j/steps,c=Math.cos(a),sn=Math.sin(a);
   push(cx+sign*r*(inc.z*c+inc.x*sn),cz+sign*r*(inc.z*sn-inc.x*c));if(j===Math.floor(steps/2))knots[i]=length;
  }
 });
 push(raw[0].x,raw[0].z);
 if(!Number.isFinite(length)||length<1||length>12000)throw Error('Comprimento fora do limite de segurança (12 km).');
 const features=config.features||[],zones=type=>features.filter(f=>f.type===type).map(f=>[f.start,f.end]);
 const tunnels=config.features?zones('tunnel'):config.tunnel?[config.tunnel]:[];
 const belts=[[config.liftStart,.94],...(config.features?zones('lift'):config.midLift?[config.midLift]:[])];
 // Recorte antes de calcular os ombros: uma área de escape que começa
 // dentro de um túnel deve abrir gradualmente somente depois da saída.
 // Sem isto, a borda saltaria vários metros de uma amostra para outra.
 let escapes=(config.features?zones('escape'):config.escape||[]).map(z=>[...z]);
 for(const [a,b] of [...belts,...tunnels])escapes=escapes.flatMap(([start,end])=>end<=a||start>=b?[[start,end]]:[[start,Math.min(a,end)],[Math.max(b,start),end]].filter(([x,y])=>y-x>1e-6));
 const inZone=(ranges,u,pad=0)=>ranges.find(([a,b])=>u>=a-pad&&u<b+pad);
 const tunnelAt=(s,pad=0)=>inZone(tunnels,mod(s,length)/length,pad/length);
 const n=Math.min(30000,Math.ceil(length/.32)), ds=length/n, samples=[];let j=0;
 const profiles=config.pointProfiles||[],hasProfiles=profiles.some(p=>p&&(p.width!=null||p.height!=null));
 const profileKnots=knots.map((s,i)=>({s,width:profiles[i]?.width??config.roadWidth??WIDTH,offset:profiles[i]?.height==null?0:profiles[i].height-level(s/length,config)}));
 const profile=(s,key)=>{if(!hasProfiles)return key==='width'?(config.roadWidth??WIDTH):0;
  let lo=0,hi=profileKnots.length;while(lo<hi){const m=(lo+hi)>>1;if(profileKnots[m].s<=s)lo=m+1;else hi=m}
  const a=profileKnots[mod(lo-1,count)],b=profileKnots[lo%count],as=lo===0?a.s-length:a.s,bs=lo===count?b.s+length:b.s;
  const f=smooth(clamp((s-as)/(bs-as||1),0,1));return a[key]+(b[key]-a[key])*f;
 };
 const extraLift=config.features?features.filter(f=>f.type==='lift'&&f.rise>0):[];
 const elevation=t=>{
  let h=level(t,config);
  for(const f of extraLift){
   // Elevação contínua: subida na esteira e retorno suave ao perfil básico antes da próxima subida principal.
   const end=Math.min(config.liftStart,f.end+(f.returnSpan??Math.max(.06,(f.end-f.start)*2)));
   if(t>=f.start&&t<f.end)h+=f.rise*smooth((t-f.start)/(f.end-f.start));
   else if(t>=f.end&&t<end)h+=f.rise*(1-smooth((t-f.end)/(end-f.end)));
  }
  return Math.max(1.4,h+profile(t*length,'offset'));
 };
 for(let i=0;i<n;i++){
  let s=i*ds;while(raw[j+1].s<s)j++;let a=raw[j],b=raw[j+1],f=(s-a.s)/(b.s-a.s||1);
  let t=s/length;samples.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:elevation(t),width:profile(s,'width'),s,t});
 }
 for(let i=0;i<n;i++){
  let a=samples[mod(i-2,n)],b=samples[mod(i+2,n)],p=samples[i],d=Math.hypot(b.x-a.x,b.z-a.z);
  p.tx=(b.x-a.x)/d;p.tz=(b.z-a.z)/d;p.nx=-p.tz;p.nz=p.tx;p.slope=(b.y-a.y)/(4*ds);
 }
 for(let i=0;i<n;i++){
  let a=samples[mod(i-3,n)],b=samples[mod(i+3,n)],p=samples[i];
  p.curve=((b.tx-a.tx)*p.nx+(b.tz-a.tz)*p.nz)/(6*ds);
  p.bank=advanced?clamp(p.curve*2.35,-.28,.28):clamp(p.curve*1.55,-.19,.19);p.lift=!!inZone(belts,p.t);
  p.escape=!!inZone(escapes,p.t);
 }
 // Speedways: peralte físico, com transições de ~24 m. As rampas de
 // aceleração acompanham toda a curva e suas aproximações, sem degrau ou
 // peça de colisão. Uma faixa contínua cobre os pequenos trechos tangentes
 // entre os dois arcos que formam cada semicircunferência.
 const speedZones=[];
 if(config.speedway){
  const {radius,bankDegrees}=config.speedway,bank=Math.tan(bankDegrees*Math.PI/180);
  const reach=Math.max(1,Math.round(12/ds)),rawBanks=samples.map(p=>clamp(p.curve*radius*bank,-bank,bank));
  let sum=0;for(let j=-reach;j<=reach;j++)sum+=rawBanks[mod(j,n)];
  for(let i=0;i<n;i++){
   samples[i].bank=sum/(2*reach+1);
   sum+=rawBanks[mod(i+reach+1,n)]-rawBanks[mod(i-reach,n)];
  }
  const runs=[];
  for(const p of samples){
   if(Math.abs(p.curve)<.005)continue;
   const last=runs.at(-1);
   if(last&&p.s-last[1]<=18)last[1]=p.s;
   else runs.push([p.s,p.s]);
  }
  for(const [a,b] of runs){
   // A reta final conserva a esteira lenta e uma área de grid livre.
   const start=Math.max(15,a-45),end=Math.min(config.liftStart*length-2,b+32);
   if(end-start<15)continue;
   const last=speedZones.at(-1);
   if(last&&start<=last[1])last[1]=Math.max(last[1],end);
   else speedZones.push([start,end]);
  }
  for(const p of samples){
   const zone=speedZones.find(([a,b])=>p.s>=a&&p.s<=b);
   p.boost=zone&&!p.lift?smooth(clamp(Math.min(p.s-zone[0],zone[1]-p.s)/8,0,1)):0;
  }
 }
 // Manual powered sectors (only explicit speed features; the other tracks
 // retain their existing physics and procedural obstacle rules).
 const powered=features.filter(f=>f.type==='speed').map(f=>[f.start*length,f.end*length,clamp(Number(f.targetSpeed)||18,12,23)]);
 for(const [a,b,target] of powered)speedZones.push([a,b]);
 if(powered.length)for(const p of samples){
  const zone=powered.find(([a,b])=>p.s>=a&&p.s<=b);
  if(zone&&!p.lift){p.boost=smooth(clamp(Math.min(p.s-zone[0],zone[1]-p.s)/6,0,1));p.targetSpeed=zone[2]}
  else {p.boost??=0;p.targetSpeed??=18}
 }
 // Limitar a extensão da brita pelo raio local, suavizando os dois ombros.
 for(let i=0;i<n;i++){
  let room=3.65;
  for(let j=-25;j<=25;j++){
   const curvature=Math.abs(samples[mod(i+j,n)].curve);
   room=Math.min(room,.78/Math.max(.001,curvature)-samples[i].width/2+Math.abs(j)*ds*.48);
  }
  samples[i].room=clamp(room,0,3.65);
 }
 function at(s){
  let u=mod(s,length)/ds,i=Math.floor(u),f=u-i,a=samples[i],b=samples[(i+1)%n],p={lift:a.lift,escape:a.escape};
  for(const k of ['x','y','z','tx','tz','nx','nz','slope','curve','bank','width'])p[k]=a[k]+(b[k]-a[k])*f;
  p.bankRate=(b.bank-a.bank)/ds;p.heightRate=(b.y-a.y)/ds;
  if(config.speedway||powered.length){p.boost=(a.boost||0)+((b.boost||0)-(a.boost||0))*f;p.targetSpeed=a.targetSpeed??b.targetSpeed;}
  p.t=mod(s,length)/length;return p;
 }
 function widthAt(s){return at(s).width}
 function point(s,lateral=0,yOffset=0){let p=at(s);return [p.x+p.nx*lateral,p.y-p.bank*lateral+yOffset,p.z+p.nz*lateral]}
 // Uma abertura de escape possui ombros afunilados. A mesma borda é usada no render e na física.
 function boundary(s){
  const u=mod(s,length)/length;
  if(inZone(belts,u)||inZone(tunnels,u))return {escape:false,width:widthAt(s)/2,open:0};
  let zone=inZone(escapes,u);
  if(!zone)return {escape:false,width:widthAt(s)/2,open:0};
  const dist=Math.min((u-zone[0])*length,(zone[1]-u)*length);
  const idx=u*n,i=Math.floor(idx),f=idx-i;
  const clearance=samples[i].room*(1-f)+samples[(i+1)%n].room*f;
  let open=smooth(clamp(dist/5.5,0,1))*clearance/3.65;
  return {escape:true,width:widthAt(s)/2+3.65*open,open};
 }
 function gradient(s,x=0,p=at(s)){return surfaceGradient(at,ramp,s,x,p)}
 function frame(s,x=0,p=at(s)){const {grade,cross}=gradient(s,x,p),forward=unit([p.tx,grade,p.tz]),side0=unit([p.nx,cross,p.nz]),up=unit(cross3(side0,forward)),side=unit(cross3(forward,up));return {forward,side,up}}
 function center(s,x=0,h=0){let p=at(s),up=frame(s,x,p).up;return [p.x+p.nx*x+up[0]*RADIUS,p.y-p.bank*x+ramp(s,x)+up[1]*RADIUS+h,p.z+p.nz*x+up[2]*RADIUS]}
 // Ilhas com duas passagens e defletores laterais. Um mesmo sorteio vale para todas as voltas.
 const obstacles=[],random=rng(layoutSeed);
 const total=quantity==null?(layoutSeed?Math.min(25,Math.round(length/120)):0):clamp(Math.round(quantity)||0,0,25);
 // Espaçar as peças pelo comprimento real e reservar as passagens livres.
 const slots=[],junctions=features.filter(f=>f.type==='shortcut').flatMap(f=>[f.start*length,f.end*length]);
 const reservedRoad=features.filter(f=>f.type==='shortcut'&&f.junctionProfile==='separated'||config.adventureSeed&&f.type==='lift'&&f.returnSpan).map(f=>[f.start*length-12,(f.end+(f.returnSpan||0))*length+12]);
 for(let i=0;i<n;i++){
  const p=samples[i],s=p.s;
  if(s<14||s>length-24||junctions.some(j=>Math.abs(s-j)<12)||reservedRoad.some(([a,b])=>s>a&&s<b)||p.lift||p.escape||p.boost>0||(Math.abs(p.curve)>(competitiveLayout?.078:.137)||Math.abs(p.curve)*p.width/2>(competitiveLayout?.38:.57))||
   (competitiveLayout&&(p.width<6.5||p.slope>.025))||
   inZone(tunnels,p.t))continue;
  slots.push(i);
 }
 const free=new Set(slots);
 const candidates=slots.filter(i=>n<10000||i%Math.ceil(n/10000)===0).map(i=>{
  let reach=0;
  
  while(reach<20&&free.has(i+reach)&&free.has(i-reach))reach++;
  return {s:i*ds,space:(reach-1)*ds,key:random(),bend:samples[(i+Math.round(6/ds))%n].curve};
 }).filter(c=>c.space>=1.55);
 // As ilhas precisam de mais espaço. Em alta densidade, reservar também posições para pinos.
 const spans=PIECE_SPANS;
 const fixedFeatures=features.filter(f=>Object.hasOwn(spans,f.type));
 const fixed=fixedFeatures.map((f,i)=>{
  const s=f.start*length,span=spans[f.type],fast=f.side===-1?-1:1;
  const issue=pieceIssue({length,at,tunnelAt,widthAt},f,fixedFeatures);
  if(issue)throw Error('Obstáculo '+(i+1)+' fora de um trecho seguro: '+issue+(issue.includes('outro obstáculo')?' Obstáculos manuais muito próximos.':''));
  return {type:f.type,s,span,fast,halfWidth:widthAt(s)/2,x:f.type==='pin'?fast*1.55:f.type==='deflector'?fast*widthAt(s)/2:f.type==='fork'?fast*.28:0,
   radius:f.type==='fork'?.54:f.type==='deflector'?1.65:f.type==='rotor'?.33:.36,phase:(i*2.399)%6.283,rate:1.65*(f.power??1),power:f.power??1,manual:true};
 });
 const mix=resizeObstacleMix(obstacleSelection,total);
 const reserved=features.filter(f=>f.type==='capsule').map(f=>({s:f.start*length,span:1.5}));
 const planned=[],buffer=competitiveLayout?3:1.45,fits=(s,span)=>reserved.every(o=>Math.abs(o.s-s)>=span+o.span+2.2)&&fixed.every(o=>Math.abs(o.s-s)>=span+o.span+buffer)&&planned.every(o=>Math.abs(o.s-s)>=span+o.span+buffer);
 function place(type,span){
  let best,score=-Infinity;
  for(const c of candidates){
   if(c.space<span+.33||!fits(c.s,span))continue;
   const distance=planned.reduce((d,o)=>Math.min(d,Math.abs(c.s-o.s)),length);
   const merit=(mix.mode==='custom'&&mix.distribution==='uniform'?.05*c.key:c.key)+Math.min(1,distance*total/length)*1.4+(competitiveLayout?-Math.min(.8,Math.abs(c.bend)*7):type==='pin'?Math.min(.4,Math.abs(c.bend)*4):0);
   if(merit>score){if(competitiveLayout&&pieceIssue({length,at,tunnelAt,widthAt},{type,start:c.s/length}))continue;score=merit;best=c}
  }
  if(best)planned.push({...best,span,type});
 }
 // No competitivo, preferir peças de passagem ampla; as peças manuais permanecem intactas.
 const types=competitiveLayout?(advanced?['fork','moving','pin','deflector','jump','pin','moving','bumpers','pin','gate']:['fork','moving','pin','deflector','pin']):advanced?MIXED_PIECES:['fork','moving','pin','deflector','pin'];
 if(mix.mode==='custom'){
  for(const type of [...OBSTACLE_TYPES].sort((a,b)=>spans[b]-spans[a]))for(let i=0;i<mix.counts[type];i++)place(type,spans[type]);
 }else for(let i=0;i<total;i++){
  const type=types[i%types.length];place(type,spans[type]);
 }
 if(mix.mode==='custom'){
  // Nunca substituir o tipo escolhido; a quantidade efetiva é informada no painel.
 }else if(competitiveLayout){
  // Completar com peças compactas apenas onde existe corredor suficiente.
  // A quantidade solicitada é um teto: não sacrificar a segurança da passagem.
  while(planned.length<total){
   const count=planned.length;place(count%3?'pin':'moving',spans.pin);
   if(planned.length===count)break;
  }
 }else if(planned.length<total){
  // Liberar os últimos espaços grandes até caber a quantidade solicitada.
  while(planned.length<total){
   const compact=[];
   for(const c of candidates){
    if(!fits(c.s,1.15)||compact.length&&c.s-compact.at(-1).s<3.75)continue;
    compact.push({...c,span:1.15,type:compact.length%3?'pin':'moving'});
   }
   if(planned.length+compact.length>=total){planned.push(...compact.slice(0,total-planned.length));break}
   if(!planned.length)throw Error('Circuito sem espaço para os obstáculos');
   planned.pop();
  }
 }
 obstacles.push(...fixed);
 for(const {s,span,type,bend} of planned){
  const sign=random()<.5?-1:1,draw=random()<.5?-1:1,fast=type==='deflector'?sign:draw;
  const x=type==='deflector'?sign*widthAt(s)/2:type==='fork'?(advanced?fast*.28:0):['moving','jump','rotor','gate','bumpers','chicane','sweeper'].includes(type)?0:
   (Math.abs(bend)>.02?-Math.sign(bend):sign)*(.45+random()*1.1);
  obstacles.push({type,s,x,span,fast,halfWidth:widthAt(s)/2,radius:type==='fork'?.54:type==='deflector'?1.45+random()*.45:type==='rotor'?.33:.36,
    phase:random()*Math.PI*2,rate:1.3+random()*.85,power:.75+((Math.floor(s*37+layoutSeed)%101)/100)*.65});
 }
 // Cada bifurcação recebe um relógio próprio, independente do sorteio das esferas.
 for(const [i,o] of obstacles.entries())if(o.type==='fork')o.forkSeed=((o.manual?0:layoutSeed)^Math.imul(i+1,0x9e3779b1)^Math.round(o.s*1000))>>>0;
 // Sorteio independente, depois da reserva dos obstáculos e das junções.
 const sections=[],devices=[],sectionIndex=new Map();
 const sectionAt=s=>{
  if(!sections.length)return;
  const u=mod(s,length),z=sectionIndex.get(Math.floor(u/ds));
  return z&&Math.abs(u-z.s)<=z.span?z:undefined;
 };
 const choice=mix.challenge;
 if(choice?choice.mode!=='original':config.adventureSeed&&config.chaos){
  const draw=rng((config.adventureSeed||layoutSeed)^0x5271),intensity=choice?.level??clamp(config.chaos,1,4);
  const types=['ice','rubber','fan','magnet','turntable','spring','conveyor','ricochet','pins','maze','doors','paddle','wave','seesaw','suspension','vortex','elevator','trap','coaster','drop'];
  const colors=[[.42,.78,.92],[.47,.15,.09],[.10,.45,.54],[.45,.12,.59],[.14,.43,.35],[.88,.42,.08],[.10,.37,.29],[.59,.18,.36],[.29,.18,.42],[.45,.33,.12],[.13,.32,.59],[.58,.26,.09],[.08,.39,.49],[.48,.32,.22],[.36,.25,.16],[.31,.17,.52],[.14,.56,.74],[.86,.33,.10],[.32,.55,.87],[.75,.21,.34]];
  types.push(...Object.keys(MODULES).slice(types.length));
  const candidates=[];
  for(let i=30;i<length*((config.liftStart??.8)-.02);i+=4){
   if(features.some(f=>i>f.start*length-16&&i<(f.end||f.start)*length+16+(f.returnSpan||0)*length))continue;
   if(obstacles.some(o=>Math.abs(i-o.s)<o.span+15)||reserved.some(o=>Math.abs(i-o.s)<16))continue;
   if([-12,-6,0,6,12].some(d=>Math.abs(at(i+d).curve)>.035||at(i+d).lift||at(i+d).escape||at(i+d).boost>0||tunnelAt(i+d)))continue;
   candidates.push({s:i,key:draw()});
  }
  const bag=types.map((type,i)=>({type,color:colors[i]||[.92,.36,.14],key:draw()})).filter(({type})=>
   (!choice||choice.modules.includes(type))&&
   (!MEGA.includes(type)||choice?.mode==='extreme')&&
   (choice||!CHAOS_ZONES[type])&&
   (choice?.mode!=='challenge'||!['wave','seesaw','suspension','vortex','elevator','trap','coaster','drop'].includes(type))&&
   (advanced||!choice||!['spring','catapult'].includes(type))).sort((a,b)=>a.key-b.key);
  // Garante uma estrutura já no primeiro trecho livre do perfil máximo.
  if(intensity===7&&choice?.mode==='extreme'){
   const first=bag.findIndex(o=>MEGA.includes(o.type));
   if(first>0)bag.unshift(...bag.splice(first,1));
  }
  for(const {s} of candidates.sort((a,b)=>a.key-b.key)){
   if(!bag.length||sections.length>=LIMITS[intensity])break;
   if(sections.some(z=>Math.abs(z.s-s)<27))continue;
   const z={...bag[sections.length%bag.length],s,span:10,phase:draw()*Math.PI*2,rate:1+intensity*.25,fast:draw()<.5?-1:1,x:0,halfWidth:widthAt(s)/2};
   if(CHAOS_ZONES[z.type]||MEGA.includes(z.type)){
    z.color=MEGA.includes(z.type)?[.95,.12,.36]:[.48,.18,.96];
   }
   sections.push(z);
   if(['pins','maze','doors','paddle','pendulum','crusher','piston','avalanche','hammers','rollers','pinball'].includes(z.type)){z.device=true;devices.push(z)}
   for(let j=Math.floor((s-10)/ds);j<=Math.floor((s+10)/ds);j++)sectionIndex.set(j,z);
  }
 }
 // O mesmo perfil alimenta gravidade, contato, malha e replay.
 const platforms=sections.filter(z=>['wave','seesaw','suspension','elevator','coaster','trap','vortex','drop'].includes(z.type));
 function syncPlatforms(time,balls=[]){
  for(const z of platforms){
   z.angle=z.phase+time*z.rate;
   z.load=0;
   if(z.type==='seesaw'||z.type==='suspension')for(const b of balls){
    if(!b.routeId&&!b.air&&sectionAt(b.s)===z)
     z.load+=((b.mass||5)/5)*(z.type==='seesaw'?(mod(b.s,length)-z.s)/5:b.x/3);
   }
   z.load=Math.tanh(z.load);
  }
 }
 syncPlatforms(0);
 function platformHeight(z,d,x){
  const a=z.angle,u=d/10,w=Math.cos(Math.PI*clamp(u,-1,1)/2)**2;
  switch(z.type){
   case 'elevator':return (1.2+1.15*Math.sin(a))*smooth(clamp((10-Math.abs(d))/5,0,1));
   case 'trap':return w*1.25*(1-smooth(clamp((Math.sin(a)+.45)*2,0,1))*smooth(clamp(x*z.fast+.5,0,1)));
   case 'coaster':return w*(1.4+1.15*Math.cos(d*1.1));
   case 'drop':return 2.6*smooth(clamp((d+10)/7,0,1))*(1-smooth(clamp((d-1)/1.6,0,1)));
   case 'wave':return w*(.62+.56*Math.sin(d-a));
   case 'seesaw':return w*(1.1-.105*z.load*d);
   case 'suspension':return w*(.75+x*.09*(Math.sin(a)*.35-z.load*.65));
   case 'vortex':return w*x*x*.075;
   default:return 0;
  }
 }
 const nearby=Array(n).fill(null),contacts=Array(n).fill(null);
 for(const o of obstacles)for(let i=Math.floor((o.s-o.span-.1)/ds);i<=Math.ceil((o.s+o.span+.1)/ds);i++)nearby[i]=o;
 for(const o of [...obstacles,...devices]){
  if(['jump','boost','brake'].includes(o.type))continue;
  for(let i=Math.max(0,Math.floor((o.s-o.span-1.6)/ds));i<=Math.min(n-1,Math.ceil((o.s+o.span+1.6)/ds));i++){
   (contacts[i]??=[]).push(o);
  }
 }
 const NO_CONTACTS=Object.freeze([]);
 function obstacleAt(s){return nearby[Math.floor(mod(s,length)/ds)]}
 function contactAt(s){return contacts[Math.floor(mod(s,length)/ds)]||NO_CONTACTS}
 function ramp(s,x){
  if(platforms.length){
   const z=sectionAt(s);
   if(z)return platformHeight(z,mod(s,length)-z.s,x);
  }
  const o=obstacleAt(s);
  const d=o?(mod(s,length)-o.s)/o.span:0;
  if(o?.type==='jump'){
   // Uma passagem é uma rampa com crista e descenso. A outra permanece livre.
   const lane=clamp((x*o.fast-.48)*2,0,1)*clamp((Math.min(3.5,widthAt(s)/2-.1)-Math.abs(x))*2,0,1);
   if(d<=-1||d>=1)return 0;
   const h=d<.12?(d+1)/1.12:Math.max(0,1-(d-.12)/.88);
   return .78*(o.power??1)*lane*h;
  }
  if(['boost','brake'].includes(o?.type))return Math.abs(d)<1?.11*Math.cos(d*Math.PI/2)**2:0;
  if(o?.type!=='fork')return 0;
  // O relevo permanece imóvel: somente a função motorizada de cada lado alterna.
  const h=advanced?.405:.19;
  return Math.abs(d)<1?h*Math.cos(d*Math.PI/2)**2*clamp((Math.min(3.45,widthAt(s)/2-.15)-Math.abs(x))*2,0,1):0;
 }
 const zonesGrip=zones('grip'),zonesPolished=zones('polished');
 function surface(s,x){
  if(!advanced)return 'asphalt';
  if(Math.abs(x)>widthAt(s)/2-RADIUS&&boundary(s).escape)return 'gravel';
  const u=mod(s,length)/length;
  if(config.features){if(inZone(zonesGrip,u))return 'grip';if(inZone(zonesPolished,u))return 'polished';return 'asphalt'}
  if(u>.32&&u<.38)return 'grip';
  if(u>.66&&u<.71)return 'polished';
  return 'asphalt';
 }
 const cameraStations=[...config.cameras.map((u,i)=>({s:u*length,side:i%2?1:-1,kind:'sector',name:'Câmera '+String(i+1).padStart(2,'0')})),
  ...features.filter(f=>f.type==='camera').map((f,i)=>({s:f.start*length,side:f.side,kind:f.cameraStyle||'low',name:'Personalizada '+(i+1)})),
  ...obstacles.map((o,i)=>({s:o.s,side:o.fast===1?-1:1,kind:'obstacle',name:'Obstáculo '+(i+1)}))].sort((a,b)=>a.s-b.s);
 return magneticRail(attachRoutes({syncPlatforms,platforms,sections,devices,sectionAt,layoutSeed,advanced,competitionLevel:profileLevel,speedZones,obstacles,widthAt,knots,cameraStations,randomCount:total,placedRandomCount:planned.length,obstacleMix:mix,tunnels,tunnelAt,belts,obstacleAt,contactAt,ramp,surface,config,length,ds,samples,at,point,boundary,gradient,frame,center,sensorCount:Math.ceil(length/7.5)},features));
}
const COLORS=['#ed414c','#1b83f3','#f4d33d','#23bd82','#ff8d38','#9d72f9','#eef1f5','#e746a5','#20c8cd','#3369da','#a3d844','#fa6646','#c5a365','#a8b3c7','#ffbce0','#19a29b','#f9f0a7','#724be3','#b1426c','#7cc4fc','#784826','#b8ffef'];
const NAMES=['Rubro','Azul Nitro','Falcão','Esmeralda','Solar','Violeta','Ártico','Rosa Flash','Ciano','Atlântico','Lima','Coral','Ouro','Titânio','Aurora','Índigo','Lunar','Íris','Granada','Celeste','Bronze','Jade'];
export function defaultDrivers(){return COLORS.map((color,i)=>({id:i+1,name:NAMES[i],color,extra:[],mass:5,grip:.50}))}
export function sanitizeDrivers(data){
 const defaults=defaultDrivers();
 if(!Array.isArray(data))return defaults;
 return defaults.map((d,i)=>{let x=data[i]||{};return {...d,extra:Array.isArray(x.extra)?x.extra.filter(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)).slice(0,3):[],name:typeof x.name==='string'&&x.name.trim()?x.name.trim().slice(0,24):d.name,color:/^#[0-9a-f]{6}$/i.test(x.color)?x.color:d.color,mass:Number.isFinite(+x.mass)?clamp(+x.mass,3,15):d.mass,grip:Number.isFinite(+x.grip)?clamp(+x.grip,.15,.95):d.grip}});
}
// Vetores e quatérnions em coordenadas do mundo (X, Y, Z).
const add3=(a,b)=>a.map((v,i)=>v+b[i]),sub3=(a,b)=>a.map((v,i)=>v-b[i]),scale3=(a,k)=>a.map(v=>v*k);
const dot3=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>scale3(a,1/(Math.hypot(...a)||1));
export function multiplyQuat(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]}
export function integrateOrientation(q,omega,dt){let speed=Math.hypot(...omega);if(speed<1e-8)return q;let half=speed*dt*.5,k=Math.sin(half)/speed;return unit(multiplyQuat([omega[0]*k,omega[1]*k,omega[2]*k,Math.cos(half)],q))}
function rng(seed){let x=seed>>>0;return ()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}}
export function countDrivers(n){return n===undefined||n===null||n===''||!Number.isFinite(Number(n))?MAX_DRIVERS:clamp(Math.floor(Number(n)),1,MAX_DRIVERS)}
// Mantém nomes e IDs estáveis; sorteia características e uma paleta distribuída no espectro.
export function randomizeDrivers(drivers,seed=Date.now(),count=MAX_DRIVERS,{colors=true,physics=true}={}){
 let valid=sanitizeDrivers(drivers),r=rng(seed),h=r()*360;
 const hueToHex=(h,s,l)=>{let a=s*Math.min(l,1-l),f=n=>{let k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
 for(let i=0;i<countDrivers(count);i++){let d=valid[i];if(physics){d.mass=+(4+r()*7).toFixed(1);d.grip=+(0.28+r()*.48).toFixed(2)}if(colors){h=(h+137.508)%360;d.color=hueToHex(h,.65+r()*.18,.44+r()*.18)}}
 return valid;
}
const planarVelocity=(b,f)=>add3(scale3(f.forward,b.v),scale3(f.side,b.vx));
const inertiaInv=b=>1/(.4*b.mass*RADIUS*RADIUS);
function impulseBody(b,f,impulse,contact){
 const vel=add3(planarVelocity(b,f),scale3(impulse,1/b.mass));
 b.v=clamp(dot3(vel,f.forward),-7,25);b.vx=clamp(dot3(vel,f.side),-13,13);
 b.omega=add3(b.omega,scale3(cross3(contact,impulse),inertiaInv(b)));
}
// Relógio de simulação: intervalos independentes de 4 a 10 s. O histórico
// determinístico permite consultar qualquer instante (inclusive replay/TV),
// sem consumir o RNG da corrida nem depender da taxa de quadros.
const forkClocks=new WeakMap();
export function forkFastSide(o,time=0){
 if(!Number.isFinite(time)||time<=0)return o.fast;
 let clock=forkClocks.get(o);
 if(!clock){
  const random=rng(o.forkSeed??(Math.round(o.s*1000)^0x7feb352d));
  clock={random,changes:[4+6*random()]};forkClocks.set(o,clock);
 }
 const changes=clock.changes;
 while(changes.at(-1)<=time)changes.push(changes.at(-1)+4+6*clock.random());
 let lo=0,hi=changes.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(changes[mid]<=time)lo=mid+1;else hi=mid}
 return lo%2?-o.fast:o.fast;
}
export function movingPin(o,time){
 const a=o.phase+time*o.rate;
 return {x:1.36*Math.sin(a),vx:1.36*o.rate*Math.cos(a)};
}
// Os mesmos centros e velocidades alimentam a colisão e a malha das peças móveis.
export function obstaclePosts(o,time){
 if(o.device){
  const a=o.phase+time*o.rate,w=o.halfWidth;
  const post=(s,x,r,v=0,vx=0,y=0)=>({s:o.s+s,x,r,v,vx,y});
  if(o.type==='pendulum')return [post(0,(w-.9)*Math.sin(a),.65,0,(w-.9)*o.rate*Math.cos(a),1.8*(1-Math.cos(a)))];
  if(o.type==='crusher')return [-1,1].map(k=>post(k*2,k*.8,.88,0,0,1.35*(1+k*Math.sin(a))));
  if(o.type==='piston')return [-1,1].map(k=>post(k*2,k*(w-1.35)+.79*Math.sin(a),.52,0,.79*o.rate*Math.cos(a)));
  if(o.type==='avalanche'){
   const u=mod(time+o.phase,4)/4;
   return [post(8-16*u,o.fast*.6,.95,-4,0,Math.max(0,Math.abs(u-.5)-.34)*19)];
  }
  if(['hammers','rollers','pinball'].includes(o.type))return [-1,1].flatMap(k=>{
   const swing=o.type==='hammers',rate=o.rate*(o.type==='pinball'?2:1),q=time*rate+o.phase+k;
   const angle=swing?1.1*Math.sin(q):q,da=swing?1.1*rate*Math.cos(q):rate;
   const x=k*(w-2),d=k*3,r=1.12;
   return [post(d,x,.31),post(d+r*Math.sin(angle),x-k*r*Math.cos(angle),.39,r*da*Math.cos(angle),k*r*da*Math.sin(angle))];
  });
 }

 if(o.type==='pins'||o.type==='maze'){
  const posts=[];
  for(let i=-2;i<=2;i++){
   const side=i%2?1:-1;
   for(const x of o.type==='pins'?(i%2?[-1.48,1.48]:[0]):[side*.55,side*1.24])
    posts.push({s:o.s+i*3.2,x,v:0,vx:0,r:.32});
  }
  return posts;
 }
 if(o.type==='doors'){
  const a=o.phase+time*o.rate;
  return [-1,1].flatMap(k=>[0,1,2].map(j=>({s:o.s+k*3,x:k*(1.45+j*.43)+.58*Math.sin(a),v:0,vx:.58*o.rate*Math.cos(a),r:.32})));
 }
 if(o.type==='paddle'){
  const a=o.phase+time*o.rate;
  return Array.from({length:4},(_,j)=>{
   const angle=a+j*Math.PI/2,x=1.12*Math.sin(angle),d=1.12*Math.cos(angle);
   return {s:o.s+d,x,v:-x*o.rate,vx:d*o.rate,r:.29};
  });
 }

 if(o.type==='pin'||o.type==='moving'){
  const p=o.type==='moving'?movingPin(o,time):{x:o.x,vx:0};
  return [{s:o.s,x:p.x,v:0,vx:p.vx,r:o.radius}];
 }
 if(o.type==='rotor'){
  const a=o.phase+time*o.rate,r=1.08,sa=Math.sin(a),ca=Math.cos(a);
  return [{s:o.s,x:0,v:0,vx:0,r:.34},...[-1,1].map(k=>({s:o.s+k*r*ca,x:k*r*sa,v:-k*r*sa*o.rate,vx:k*r*ca*o.rate,r:o.radius}))];
 }
 if(o.type==='gate'){
  const a=o.phase+time*o.rate*.62,span=.77*(1+Math.sin(a)),vx=.77*Math.cos(a)*o.rate*.62;
  return [0,1,2].map(i=>({s:o.s,x:o.fast*((o.halfWidth??WIDTH/2)-.37-span-i*.31),v:0,vx:-o.fast*vx,r:.35}));
 }
 // Somente os pinos externos: a faixa central não tem mais uma terceira colisão.
 if(o.type==='bumpers')return [-1,1].map(k=>({s:o.s+k*1.85,x:o.fast*k*1.42,v:0,vx:0,r:.48}));
 if(o.type==='sweeper'){
  // Eixo afastado do muro: ambos os lados têm passagem para uma esfera,
  // mesmo com o martelo totalmente estendido.
  const a=.85*Math.sin(o.phase+time*o.rate*.68),da=.85*Math.cos(o.phase+time*o.rate*.68)*o.rate*.68,arm=1.95,x=o.fast*Math.min(1.15,(o.halfWidth??WIDTH/2)*.28);
  return [{s:o.s,x,v:0,vx:0,r:.38},{s:o.s+arm*Math.sin(a),x:x-o.fast*arm*Math.cos(a),v:arm*Math.cos(a)*da,vx:o.fast*arm*Math.sin(a)*da,r:.42}];
 }
 return [];
}
// Barras são sólidos completos, não apenas os pinos nas extremidades.
export function obstacleBeams(o,posts){
 if(['hammers','rollers','pinball'].includes(o.type))return [0,2].map(i=>({a:posts[i],b:posts[i+1],r:BEAM_RADIUS,bottom:BEAM_BOTTOM,top:BEAM_TOP}));
 if(o.type==='paddle')return [[0,2],[1,3]].map(([i,j])=>({a:posts[i],b:posts[j],r:BEAM_RADIUS,bottom:BEAM_BOTTOM,top:BEAM_TOP}));
 const pair=o.type==='rotor'?[posts[1],posts[2]]:o.type==='gate'?[posts[0],posts[2]]:o.type==='sweeper'?[posts[0],posts[1]]:null;
 return pair?.every(Boolean)?[{a:pair[0],b:pair[1],r:BEAM_RADIUS,bottom:BEAM_BOTTOM,top:BEAM_TOP}]:[];
}
// Contornos da ilha central e das cunhas laterais: também usados pela malha 3D.
export function obstacleWalls(t,o){
 const make=(s,span,side,depth,center)=>{
  const rows=[];
  for(let j=-12;j<=12;j++){
   const q=s+j*span/12,w=depth*(1-Math.abs(j)/12),edge=side*t.widthAt(q)/2;
   rows.push({s:q,left:center==null?Math.min(edge,edge-side*w):center-w,right:center==null?Math.max(edge,edge-side*w):center+w});
  }
  return {rows,height:ISLAND_HEIGHT,side:center==null?side:0};
 };
 if(o.type==='fork')return [make(o.s,o.span,0,o.radius,o.x)];
 if(o.type==='deflector')return [make(o.s,o.span,o.fast,o.radius,null)];
 if(o.type==='chicane')return [make(o.s-2.05,1.85,o.fast,1.75*clamp(o.power??1,.8,1.2),null),make(o.s+2.05,1.85,-o.fast,1.75*clamp(o.power??1,.8,1.2),null)];
 return [];
}
const wallCache=new WeakMap();
function worldWalls(t,o){
 let map=wallCache.get(t);if(!map){map=new Map();wallCache.set(t,map)}
 if(map.has(o))return map.get(o);
 const walls=obstacleWalls(t,o).map(w=>{
  const edge=(row,x)=>{const v=t.point(row.s,x);return [v[0],v[2],v[1],v[1]+t.ramp(row.s,x)+w.height]};
  const vertices=[...w.rows.map(row=>edge(row,row.left)),...w.rows.slice().reverse().map(row=>edge(row,row.right))];
  const bounds=vertices.reduce((b,v)=>[Math.min(b[0],v[0]),Math.min(b[1],v[1]),Math.max(b[2],v[0]),Math.max(b[3],v[1])],[Infinity,Infinity,-Infinity,-Infinity]);
  return {vertices,bounds,side:w.side,rowCount:w.rows.length};
 });map.set(o,walls);return walls;
}
function closestSegment(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],k=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 const px=a[0]+dx*k,pz=a[1]+dz*k;return {k,px,pz,d:Math.hypot(x-px,z-pz)};
}
function polygonContact(w,x,z){
 const {vertices:v,bounds:b,side,rowCount}=w;if(x<b[0]-RADIUS||x>b[2]+RADIUS||z<b[1]-RADIUS||z>b[3]+RADIUS)return null;
 let inside=false,nearest=null,area=0;
 for(let i=0;i<v.length;i++){
  const a=v[i],c=v[(i+1)%v.length];area+=a[0]*c[1]-a[1]*c[0];
  if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])inside=!inside;
  // A face mergulhada na parede externa não oferece passagem. Resolva
  // pela face interna/diagonal, nunca empurrando a esfera para dentro do muro.
  if(side===-1&&i<rowCount-1||side===1&&i>=rowCount&&i<v.length-1)continue;
  if(Math.abs(a[0]-c[0])+Math.abs(a[1]-c[1])<1e-8)continue;
  const q=closestSegment(x,z,a,c);if(!nearest||q.d<nearest.d)nearest={...q,a,c};
 }
 const {px,pz,d,k,a,c}=nearest;let normal;
 if(d>1e-7)normal=inside?[(px-x)/d,(pz-z)/d]:[(x-px)/d,(z-pz)/d];
 else {const dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz)||1,sign=Math.sign(area)||1;normal=[sign*dz/len,-sign*dx/len]}
 return {kind:'island',distance:inside?-d:d,normal,bottom:a[2]+(c[2]-a[2])*k,top:a[3]+(c[3]-a[3])*k,v:[0,0,0]};
}
function worldPost(t,p){
 const point=t.point(p.s,p.x,.018+(p.y||0)),f=t.at(p.s),k=1-f.curve*p.x;
 return {center:point,vel:[f.tx*k*p.v+f.nx*p.vx,f.slope*p.v-f.bank*p.vx,f.tz*k*p.v+f.nz*p.vx],r:p.r};
}
function cylinderContact(x,z,p,preferred){
 const dx=x-p.center[0],dz=z-p.center[2],d=Math.hypot(dx,dz);
 return {kind:'post',distance:d-p.r,normal:d>1e-7?[dx/d,dz/d]:preferred,bottom:p.center[1],top:p.center[1]+POST_HEIGHT,v:p.vel};
}
function barContact(x,z,beam,a,b,preferred){
 const q=closestSegment(x,z,[a.center[0],a.center[2]],[b.center[0],b.center[2]]),y=a.center[1]+(b.center[1]-a.center[1])*q.k-.018;
 return {kind:'beam',distance:q.d-beam.r,normal:q.d>1e-7?[(x-q.px)/q.d,(z-q.pz)/q.d]:preferred,bottom:y+beam.bottom,top:y+beam.top,v:a.vel.map((v,i)=>v+(b.vel[i]-v)*q.k)};
}
// Retorna as penetrações físicas em coordenadas do mundo. Um teste usa esta
// mesma consulta para validar contatos em todas as poses dos mecanismos.
const poseCache=new WeakMap();
function pose(t,o,time){
 let map=poseCache.get(t);if(!map){map=new Map();poseCache.set(t,map)}
 const animated=o.device||['doors','paddle','moving','rotor','gate','sweeper'].includes(o.type),key=animated?time:0;
 let cached=map.get(o);
 if(cached?.time===key)return cached;
 const posts=obstaclePosts(o,mechanismTime(t,time)),world=posts.map(p=>worldPost(t,p));
 if(eventAt(t,time)==='rush')for(const p of world)p.vel=p.vel.map(v=>2*v);
 cached={time:key,world,bars:obstacleBeams(o,posts).map(beam=>({beam,a:world[posts.indexOf(beam.a)],b:world[posts.indexOf(beam.b)]})),walls:worldWalls(t,o)};
 map.set(o,cached);return cached;
}
export function obstacleContacts(t,b,o,time){
 const [x,y,z]=ballCenter(t,b),p=t.at(b.s),side=Math.sign(b.x-o.x)||(b.id%2?1:-1),preferred=[p.nx*side,p.nz*side],contacts=[];
 const push=c=>{
  if(!c)return;
  const vertical=Math.max(c.bottom-y,y-c.top,0);
  if(vertical>=RADIUS)return;
  const radius=Math.sqrt(Math.max(0,RADIUS*RADIUS-vertical*vertical));
  const depth=radius-c.distance;
  if(depth>1e-5)contacts.push({...c,depth,object:o});
 };
 const {world,bars,walls}=pose(t,o,time);
 for(const p of world)push(cylinderContact(x,z,p,preferred));
 for(const {beam,a,b} of bars)push(barContact(x,z,beam,a,b,preferred));
 for(const w of walls)push(polygonContact(w,x,z));
 return contacts;
}
function nearestPiece(t,b){
 const u=mod(b.s,t.length);
 return t.contactAt(b.s).reduce((best,o)=>!best||Math.abs(u-o.s)+(u>o.s+o.span?5:0)<Math.abs(u-best.s)+(u>best.s+best.span?5:0)?o:best,null);
}
function clearLane(t,o,b,time){
 const edge=t.widthAt(b.s)/2-RADIUS-.25,sign=b.x>=o.x?1:-1;
 if(o.type==='gate'||o.type==='deflector')return -o.fast*edge*.75;
 if(o.type==='sweeper')return (Math.sign(b.x)||-o.fast)*edge;
 if(o.type==='chicane')return (mod(b.s,t.length)<o.s?-o.fast:o.fast)*edge*.75;
 if(o.type==='pin'){
  const side=Math.sign(b.x-o.x)||sign;
  const same=side*edge;
  return Math.abs(same-o.x)>o.radius+RADIUS+.12?same:-same;
 }
 if(o.type==='moving')return -Math.sign(movingPin(o,time).x||sign)*edge*.78;
 if(o.type==='bumpers')return 0;
 return sign*edge*.8;
}
export function ballCenter(track,b){return b.fallPos||trackForBall(track,b).center(b.s,b.x,b.h||0)}
// Run-out exclusively for presentation. Official position, sensors, ranking,
// collisions and finish times remain frozen at the timing line.
export const FINISH_RUNOUT=4.6;
export function finishPose(track,b,time){
 const m=b.finishMotion;if(b.status!=='finished'||!m)return b;
 const age=clamp((Number.isFinite(time)?time:m.at)-m.at,0,FINISH_RUNOUT),duration=4.1;
 const u=Math.min(1,age/duration),distance=m.v*duration*(u-u*u/2);
 const t=trackForBall(track,b),start=t.at(m.s),s=m.s+distance/Math.max(.6,(start.metric||1)*Math.sqrt(1+(start.slope||0)**2));
 const edge=Math.max(.15,t.widthAt(s)/2-RADIUS),x=clamp(m.x+m.vx*.35*(1-Math.exp(-age/.35)),-edge,edge),f=t.frame(s,x);
 const q=integrateOrientation(m.q,scale3(unit(cross3(f.up,f.forward)),distance/RADIUS),1);
 return {...b,s,x,h:m.h*Math.exp(-age*3),q,v:m.v*(1-u),vx:m.vx*Math.exp(-age/.35),air:!!m.air&&age<.16,coastOpacity:1-clamp((age-3.5)/(FINISH_RUNOUT-3.5),0,1)};
}

export function gridSlot(i){return {s:-1-i*.88,x:i%2?1.48:-1.48}}
// Velocidade admissível na curva, em m/s: raio local, inclinação e aderência.
export function cornerSpeed(p,grip=.5){
 const curvature=Math.max(.006,Math.abs(p.curve||0));
 return clamp(Math.sqrt((9.81*(.52+.48*grip+Math.abs(p.bank||0))+4.2)/curvature),5,23);
}
export const combatLaps=count=>Math.max(1,countDrivers(count)-1);
export class Race{
 constructor(track,drivers,{laps=5,qualLaps=2,seed=2026,retire=true,driverCount=MAX_DRIVERS,autoRace=false,wallRestitution=.64,ballRestitution=.72,wallFriction=.18,flags=true,assistance=true,realisticEscape=false,raceFormat='classic',finishGrace=0,competitionLevel:level='custom',battle=null}={}){
  // Chamadores históricos sem preset conservam o comportamento anterior.
  if(Object.hasOwn(COMPETITION_LEVELS,level))({assistance,retire,realisticEscape}=COMPETITION_LEVELS[level]);
  this.battleSettings=battleSettings(battle);
  this.competitionLevel=Object.hasOwn(COMPETITION_LEVELS,level)?level:'custom';
  this.raceFormat=raceFormat==='combat'?'combat':'classic';this.assistance=assistance!==false;this.realisticEscape=realisticEscape===true;this.finishGrace=clamp(Number(finishGrace)||0,0,120);this.track=track;this.flagsEnabled=flags!==false;this.driverCount=Math.max(this.raceFormat==='combat'?2:1,countDrivers(driverCount));this.drivers=sanitizeDrivers(drivers).slice(0,this.driverCount);this.laps=this.raceFormat==='combat'?combatLaps(this.driverCount):clamp(Math.floor(+laps)||5,1,30);this.qualLaps=clamp(Math.floor(+qualLaps)||2,1,5);this.seed=seed;this.retire=retire;this.autoRace=autoRace===true;this.wallRestitution=clamp(+wallRestitution||.64,.15,.95);this.ballRestitution=clamp(+ballRestitution||.72,.15,.95);this.wallFriction=clamp(+wallFriction||.18,.03,.6);this.grid=[];this.serial=0;this.reset('race');
 }
 reset(mode='race'){
  this.serial++;this.mode=mode;if(this.raceFormat==='combat')this.laps=combatLaps(this.driverCount);this.combatRound=0;this.presentationTime=null;this.exitOrder=[];this.winnerId=null;this.winBySurvival=false;this.firstFinish=null;this.catchup=false;this.catchupAt=null;this.allQuietSince=null;this.time=0;this.countdown=3;this.state='ready';this.events=[];this.eventSequence=0;this.soundEvents=[];this.soundSequence=0;this.soundContactTimes=new Map();this.random=rng(this.seed+(mode==='qual'?81:0));this.finishOrder=[];this.incidents=[];this.intermission=0;this.qualifiedResults=null;this.yellowUntil=[0,0,0];this.yellowFlags=[];this.flagSequence=0;this.overtakes=0;
  if(mode==='qual')this.grid=[];
  const order=this.grid.length===this.driverCount&&mode==='race'&&this.grid.every(id=>this.drivers.some(d=>d.id===id))?this.grid:this.drivers.map(d=>d.id);
  this.balls=order.map((id,i)=>{
   let d=this.drivers.find(d=>d.id===id),s=mode==='qual'?0:gridSlot(i).s;
   return {...d,s,routeId:null,routeVisits:0,routeExits:0,h:0,vy:0,air:false,jumps:0,landings:0,sectorTimes:[],personalBestSectors:[null,null,null],lapReference:[null,null,null],lapSplits:[null,null,null],lapDelta:[null,null,null],splitLap:0,lastSector:[null,null,null],bestSector:[Infinity,Infinity,Infinity],sectorStart:null,x:mode==='qual'?0:gridSlot(i).x,v:0,vx:0,q:[0,0,0,1],omega:[0,0,0],laps:0,lapStart:null,best:Infinity,last:null,finish:null,status:mode==='qual'?'waiting':'grid',release:mode==='qual'?i*4:0,escapeTime:0,stranded:false,immobileSince:null,retiredAt:null,eliminatedLap:null,lastEscape:-999,stuck:0,progressMark:s,assist:0,assists:0,impact:0,impactKind:'',lastImpact:-999,wallHits:0,ballHits:0,obstacleHits:0,nextSensor:0,sensorTimes:[],lapTimes:[]};
  });
  this.battle=mode==='race'&&this.battleSettings.enabled?new MarbleBattle(this,this.battleSettings):null;
 }
 openLap(id){
  if(!this.drivers.some(d=>d.id===id))throw Error('Esfera inválida');
  this.reset('test');
  this.balls=this.balls.filter(b=>b.id===id);
  Object.assign(this.balls[0],{x:0,s:-12,progressMark:-12});
  this.start();
 }
 start(){if(this.state==='ready'){this.state='countdown';this.countdown=3;}else if(this.state==='paused')this.state=this.previousState||'running'}
 pause(){if(['running','countdown','intermission'].includes(this.state)){this.previousState=this.state;this.state='paused'}}
 sound(kind,b,power,key=kind+':'+b.id,details={}){
  const previous=this.soundContactTimes.get(key)??-Infinity;
  if(this.time-previous<.105)return;
  this.soundContactTimes.set(key,this.time);
  this.soundEvents.push({seq:++this.soundSequence,time:this.time,kind,power,position:ballCenter(this.track,b).slice(),ballIds:[b.id],...details});
  if(this.soundEvents.length>64)this.soundEvents.shift();
 }
 emit(kind,message,ball,details={}){if(kind==='power'&&ball&&['use','hit','defend','collect'].includes(details.action))this.sound('power',ball,1,'power:'+ball.id+':'+details.action,{action:details.action});this.events.unshift({seq:++this.eventSequence,kind,message,id:ball?.id,time:this.time,...details});this.events.length=Math.min(48,this.events.length)}
 get natural(){return this.mode==='race'&&!this.assistance}
 get competitive(){return this.mode==='race'&&this.competitionLevel==='competitive'}
 get strictEscape(){return this.mode==='race'&&this.retire&&this.realisticEscape}
 get combat(){return this.mode==='race'&&this.raceFormat==='combat'}
 sector(s){return Math.min(2,Math.floor(this.track.at(s).t*3))}
 caution(b,duration=5,reason='Perigo na pista',kind='hazard'){
  if(!this.track.advanced||!this.flagsEnabled||this.mode!=='race')return;
  const sector=this.sector(b.s),until=this.time+duration;
  this.yellowUntil[sector]=Math.max(this.yellowUntil[sector],until);
  // Agrupar somente a mesma causa, esfera e setor enquanto o alerta estiver ativo.
  const previous=this.yellowFlags.findLast(f=>f.driverId===b.id&&f.sector===sector+1&&f.kind===kind&&f.reason===reason&&f.until>this.time);
  if(previous){previous.until=Math.max(previous.until,until);previous.count++;return previous}
  const flag={id:++this.flagSequence,driverId:b.id,name:b.name,color:b.color,extra:b.extra?.slice(),sector:sector+1,lap:Math.min(this.laps,b.laps+1),time:this.time,until,kind,reason,count:1};
  this.yellowFlags.push(flag);return flag;
 }
 retireBall(b,why,kind='stuck'){
  if(['retired','finished','eliminated'].includes(b.status))return;
  if(!this.exitOrder.includes(b.id))this.exitOrder.push(b.id);b.retiredAt=this.time;
  this.caution(b,7,why,kind);b.status='retired';b.v=0;b.vx=0;b.retireReason=why;
  const incident=this.incidents.find(i=>i.id===b.id);
  if(incident){incident.end=this.time;incident.reason=why}
  else this.incidents.push({id:b.id,name:b.name,color:b.color,extra:b.extra,kind,reason:why,time:this.time,end:this.time,s:b.s});
  this.emit('yellow',b.name+' abandonou: '+why,b,{incident:kind,reason:why});
 }
 beginFall(b,kind){
  if(b.status!=='active')return;
  const t=trackForBall(this.track,b),p=t.at(b.s),f=t.frame(b.s,b.x),why=kind==='jumped'?'saltou para fora da pista':kind==='overspeed'?'excedeu a velocidade segura e saiu pela área de escape':'caiu pelo bordo elevado da pista';
  if(!this.exitOrder.includes(b.id))this.exitOrder.push(b.id);
  const pos=ballCenter(t,b).slice(),vel=planarVelocity(b,f);
  b.fallPos=pos;b.fallVelocity=[vel[0],b.air?b.vy:vel[1],vel[2]];b.fallKind=kind;b.retireReason=why;b.status='falling';b.fallTime=0;
  this.caution(b,8,why,kind);this.incidents.push({id:b.id,name:b.name,color:b.color,extra:b.extra,kind,reason:why,time:this.time,end:null,s:b.s});
  this.emit('incident',b.name+' '+why,b,{incident:kind,reason:why});
 }
 stepFall(b,dt){
  b.fallTime+=dt;b.fallVelocity[1]-=9.81*dt;b.fallPos=b.fallPos.map((x,i)=>x+b.fallVelocity[i]*dt);
  b.q=integrateOrientation(b.q,b.omega,dt);
  if(b.fallPos[1]<=RADIUS||b.fallTime>8){b.fallPos[1]=RADIUS;this.sound('fall',b,Math.abs(b.fallVelocity[1]));this.retireBall(b,b.retireReason,b.fallKind)}
 }

 impact(b,power,kind){
  if(kind!=='ball')this.sound(kind,b,power);
  b.impact=Math.max(b.impact||0,clamp(power/7,.1,1));b.impactKind=kind;
  if(kind==='wall')b.wallHits=(b.wallHits||0)+1;else if(kind==='ball')b.ballHits=(b.ballHits||0)+1;
  if(power>2.8&&this.time-(b.lastImpact??-999)>2.8){if(power>5.8)this.caution(b,3.5,kind==='wall'?'Impacto forte na barreira':kind==='obstacle'?'Impacto forte em obstáculo':'Colisão forte entre esferas','impact:'+kind);b.lastImpact=this.time;this.emit('impact',b.name+(kind==='wall'?' tocou a barreira':kind==='obstacle'?' colidiu com um obstáculo':' sofreu uma colisão'),b,{power,contact:kind})}
 }
 // Barreira de largura compartilhada com a malha 3D; restituição normal e atrito tangencial.
 obstacleContact(b,time=this.time,previous=null){
  const t=trackForBall(this.track,b);
  if(phasesObstacles(b,time))return false;
  // If the timer expired inside a solid piece, allow a brief exit only
  // while there is an actual overlap. Never disable road walls or gravity.
  if(b.battle?.phaseExitUntil>time){
   if(t.contactAt(b.s).some(o=>obstacleContacts(t,b,o,time).length))return false;
   delete b.battle.phaseExitUntil;
  }
  let pieces=t.contactAt(b.s);
  if(!pieces.length&&(!previous||!t.contactAt(previous.s).length&&!t.contactAt((b.s+previous.s)/2).length))return false;
  const find=body=>t.contactAt(body.s).flatMap(o=>obstacleContacts(t,body,o,time));
  let list=pieces.length?find(b):[];
  // Só pesquisar o meio da trajetória quando o destino está livre. Não
  // rebobinar uma esfera que já está saindo de uma peça em movimento.
  if(!list.length&&previous&&Math.hypot(b.s-previous.s,b.x-previous.x)>.12){
   const end={s:b.s,x:b.x,h:b.h},start=previous;
   const count=Math.min(20,Math.ceil(Math.hypot(end.s-start.s,end.x-start.x)/.12));
   if(count>1&&!find({...b,...start}).length)for(let i=1;i<count;i++){
    const k=i/count,sample={...b,s:start.s+(end.s-start.s)*k,x:start.x+(end.x-start.x)*k,h:(start.h||0)+((end.h||0)-(start.h||0))*k};
    const intermediate=find(sample);
    if(intermediate.some(c=>c.depth>.009)){b.s=sample.s;b.x=sample.x;b.h=sample.h;list=intermediate;break}
   }
  }
  if(!list.length)return false;
  b.mass??=5;b.omega??=[0,0,0];let hit=false;
  for(let iteration=0;iteration<5;iteration++){
   if(iteration)list=find(b);
   if(!list.length)break;
   const c=list.reduce((a,b)=>a.depth>=b.depth?a:b),p=t.at(b.s),f=t.frame(b.s,b.x,p);
   if(b.air&&previous&&b.vy<0&&c.distance<=0&&ballCenter(t,{...b,...previous})[1]-RADIUS>=c.top-.035){
    b.h+=Math.max(0,c.top+RADIUS-ballCenter(t,b)[1])+.002;b.vy=Math.max(.2,-b.vy*.25);b.obstacleHits=(b.obstacleHits||0)+1;hit=true;continue;
   }
   const [nx,nz]=c.normal,n=[nx,0,nz],velocity=planarVelocity(b,f),relative=sub3(velocity,c.v),vn=dot3(relative,n);
   // Desfaz a penetração pela normal do contorno real em metros de mundo.
   const d=c.depth+.0015,k=Math.max(.45,1-p.curve*b.x);
   b.s+=(nx*p.tx+nz*p.tz)*d/k;b.x+=(nx*p.nx+nz*p.nz)*d;
   if(vn<-.01){
    const elasticity=c.object.type==='bumpers'?clamp(.78+.075*(c.object.power??1),.82,.92):c.object.type==='fork'||c.object.type==='deflector'||c.object.type==='chicane'?this.wallRestitution*.58:this.wallRestitution*.68;
    const e=-vn<.55?.08:elasticity,j=-(1+e)*vn*b.mass;
    const tangent=[-nz,0,nx],arm=scale3(n,-RADIUS),slip=dot3(add3(relative,cross3(b.omega,arm)),tangent);
    const jt=clamp(-slip/(1/b.mass+RADIUS*RADIUS*inertiaInv(b)),-.16*j,.16*j);
    impulseBody(b,f,add3(scale3(n,j),scale3(tangent,jt)),arm);
    // Uma batida quase perfeitamente frontal não repete indefinidamente no
    // mesmo eixo: o ressalto tangencial segue o lado de entrada.
    if(!this.natural&&dot3(n,f.forward)<-.85&&Math.abs(b.vx)<1.9){
     const side=Math.sign(b.x-c.object.x)||(b.id%2?1:-1);
     b.vx+=side*Math.min(1.9,-vn*.22+.35);
    }
    b.obstacleHits=(b.obstacleHits||0)+1;hit=true;
    if(-vn>.5)this.impact(b,-vn,'obstacle');
   }
  }
  return hit;
 }
 wallContact(b,oldS=b.s,previous=null){
  this.obstacleContact(b,this.time,previous);
  const t=trackForBall(this.track,b),p=t.at(b.s),edge=p.width/2-RADIUS;
  // Em curvas inclinadas, o centro visível da esfera é deslocado pela
  // normal da pista. Use seu raio no espaço mundo, não só a coordenada x.
  if(Math.abs(b.x)<=edge-.36)return;
  const bound=t.boundary(b.s),sign=Math.sign(b.x)||1;
  const strict=this.strictEscape;
  // Zebras delimitam a pista, mas não são muros infinitamente resistentes.
  // Uma curva tolera velocidades normais; energia lateral e excesso de velocidade
  // permitem transpor a zebra para a brita. A área de escape usa a largura real.
  if(strict&&bound.escape&&bound.open>.14&&!b.air){
   const lateral=sign*b.vx,fromRoad=previous?Math.abs(previous.x)<=edge+.035:Math.abs(b.x)<=edge+.16;
   const safe=cornerSpeed(p,b.grip),energy=Math.max(0,lateral)*Math.sqrt(b.mass/5);
   const overspeed=this.competitive?(Math.abs(b.v)>safe*1.32&&lateral>2||energy>6.5):(Math.abs(b.v)>safe*1.18&&lateral>1.1||energy>4.6);
   if(fromRoad&&Math.abs(b.x)>edge&&lateral>0&&!overspeed){
    b.x=sign*edge;b.vx=-sign*lateral*.25;b.v*=.96;return;
   }
   if(Math.abs(b.x)>edge&&overspeed)b.runoffOverspeed=true;
  }
  const widthSlope=(t.boundary(b.s+.16).width-t.boundary(b.s-.16).width)/.32;
  const taper=widthSlope/Math.max(.45,1-p.curve*sign*bound.width),frame=t.frame(b.s,b.x,p);
  const shift=RADIUS*(frame.up[0]*p.nx+frame.up[2]*p.nz),forwardShift=RADIUS*(frame.up[0]*p.tx+frame.up[2]*p.tz);
  const drift=sign*shift-taper*forwardShift;
  const limit=Math.max(.25,bound.width-RADIUS*Math.hypot(1,taper)-Math.max(0,sign*shift,drift));
  if(Math.abs(b.x)<=limit+1e-6)return;
  const open=bound.escape&&bound.open>=(strict?.18:.94);
  const clears=this.track.advanced&&b.air&&ballCenter(t,b)[1]-RADIUS>=t.point(b.s,sign*bound.width,t.tunnelAt(b.s)?5:WALL_HEIGHT)[1]-.002;
  if(open||clears){
   if(this.retire&&this.mode==='race'){
    if(this.competitive){
     const safe=cornerSpeed(p,b.grip),outward=sign*b.vx,energy=Math.max(0,outward)*Math.sqrt(b.mass/5);
     // A brita tem uma contenção externa: apenas energia residual alta ou um
     // salto realmente violento transpõe a proteção. Não confundir tocar a
     // borda em baixa velocidade com uma queda.
     const severe=clears?(energy>5.2||outward>2.5&&Math.abs(b.v)>safe*1.12):
      bound.open>.48&&b.runoffOverspeed&&outward>2.5&&(energy>5.5||Math.abs(b.v)>safe*1.02);
     if(!severe){b.x=sign*limit;b.vx=-sign*Math.max(.7,Math.abs(b.vx)*.38);b.v*=.86;return}
    }
    if(strict&&open&&!clears){
     const outward=sign*b.vx;if(outward<1.2&&Math.abs(b.v)<cornerSpeed(p,b.grip)*.8){b.x=sign*limit;b.vx=0;b.v*=.72;return}
    }
    if(Math.abs(b.x)+sign*shift>=bound.width-RADIUS*.22)this.beginFall(b,clears?'jumped':strict&&b.runoffOverspeed?'overspeed':'fell');return
   }
   b.x=sign*limit;b.vx=-sign*Math.max(1.5,Math.abs(b.vx)*.45);b.v*=.88;return;
  }
  b.x=sign*limit;
  const f=t.frame(b.s,b.x),slope=taper;
  // A normal aponta para dentro, inclusive nos afunilamentos da área de escape.
  const n=unit(add3(scale3(f.forward,slope),scale3(f.side,-sign)));
  const vel=planarVelocity(b,f),vn=dot3(vel,n);if(vn>=0)return;
  const contact=scale3(n,-RADIUS),tangent=unit(sub3(f.forward,scale3(n,dot3(f.forward,n))));
  let e=t.sectionAt?.(b.s)?.type==='ricochet'?.98:this.wallRestitution;if(-vn<.55)e=.12;
  const j=-(1+e)*vn*b.mass;
  const slip=dot3(add3(vel,cross3(b.omega,contact)),tangent);
  const jt=clamp(-slip/(1/b.mass+RADIUS*RADIUS*inertiaInv(b)),-this.wallFriction*j,this.wallFriction*j);
  impulseBody(b,f,add3(scale3(n,j),scale3(tangent,jt)),contact);
  if(-vn>.45)this.impact(b,-vn,'wall');
 }
 // Teleportation is an explicit combat rule, not a physics shortcut.
 // Destination remains in the current completed-lap interval; no warp can
 // grant a finish, erase a completed lap or tunnel into a wall/solid piece.
 powerDestination(b,desired,preferredX=b.x,ignore=[b.id]){
  if(b.status!=='active'||b.s<0||!Number.isFinite(desired))return null;
  const t=this.track,L=t.length,lo=b.laps*L+.75,hi=(b.laps+1)*L-.75;
  if(hi<=lo)return null;
  const center=clamp(desired,lo,hi),offsets=[0];for(let d=.5;d<=22;d+=.5)offsets.push(d,-d);
  for(const d of offsets){
   const s=center+d;if(s<lo||s>hi)continue;
   // Always land on the main road. In a branch, choose a real safe main
   // road location outside the junction itself.
   const u=mod(s,L);
   if(t.routes?.some(r=>Math.abs(u-r.start)<3||Math.abs(u-r.end)<3))continue;
   const limit=t.widthAt(s)/2-RADIUS-.18;
   if(limit<=.1)continue;
   const lanes=[clamp(preferredX,-limit,limit),0,-limit*.65,limit*.65];
   for(const x of lanes){
    const candidate={...b,s,x,h:0,air:false,routeId:null};
    if(t.contactAt(s).some(o=>obstacleContacts(t,candidate,o,this.time).some(c=>c.depth>.001)))continue;
    const pos=ballCenter(t,candidate);
    if(this.balls.some(a=>a.status==='active'&&!ignore.includes(a.id)&&Math.abs(mod(a.s-s+L/2,L)-L/2)<6&&Math.hypot(...sub3(ballCenter(t,a),pos))<RADIUS*2+.13))continue;
    return {s,x,routeId:null};
   }
  }
  return null;
 }
 moveByPower(b,destination){
  const L=this.track.length,N=this.track.sensorCount,spacing=L/N;
  const previous=b.s;
  Object.assign(b,{s:destination.s,x:destination.x,routeId:destination.routeId??null,h:0,air:false,vy:0,vx:0,assist:0,stuck:0,progressMark:destination.s,escapeTime:0,runoffOverspeed:false,stranded:false,immobileSince:null,powerWarp:(b.powerWarp||0)+1,powerLapInvalid:true});
  b.v=clamp(b.v,3,14);
  // Skipped sectors have no fabricated crossing timestamps; on a return
  // discard any now-invalid partial sensors of this lap. Keep completed laps.
  const next=Math.max(b.laps*N+1,Math.floor((b.s+1e-8)/spacing)+1);
  if(b.s<previous)b.sensorTimes.length=Math.min(b.sensorTimes.length,next);
  b.nextSensor=next;b.lapSplits=[null,null,null];b.lapDelta=[null,null,null];b.sectorStart=null;
 }
 // Sensores virtuais absolutos (inclusive linha de chegada); cada passagem é registrada apenas uma vez.
 recordCrossings(b,old,dt){
  const L=this.track.length,N=this.track.sensorCount,spacing=L/N;
  if(b.s<=old||b.status!=='active')return;
  while(b.nextSensor*spacing<=b.s+1e-9){
   const idx=b.nextSensor++,target=idx*spacing;
   const crossing=this.time-dt+dt*clamp((target-old)/(b.s-old),0,1);
   b.sensorTimes[idx]=crossing;
   if(idx===0){b.lapStart=crossing;b.sectorStart=crossing;b.lapReference=b.personalBestSectors.slice();b.splitLap=1;continue}
   const within=idx%N,split=within===Math.round(N/3)?0:within===Math.round(2*N/3)?1:within===0?2:-1;
   if(split>=0){
    const t0=b.sectorStart??b.lapStart;
    if(Number.isFinite(t0)&&!b.powerLapInvalid){
     const value=crossing-t0;b.lastSector[split]=value;b.bestSector[split]=Math.min(value,b.bestSector[split]);b.sectorTimes.push({lap:Math.ceil(idx/N),sector:split+1,time:value});
     b.splitLap=Math.ceil(idx/N);b.lapSplits[split]=value;
     const ref=b.lapReference.slice(0,split+1),measured=b.lapSplits.slice(0,split+1);
     b.lapDelta[split]=ref.every(Number.isFinite)&&measured.every(Number.isFinite)?measured.reduce((a,v)=>a+v,0)-ref.reduce((a,v)=>a+v,0):null;
    }
    b.sectorStart=crossing;
   }
   if(idx%N!==0)continue;
   const lap=idx/N,elapsed=crossing-(b.lapStart??crossing);
   b.laps=lap;b.last=elapsed;
   if(!b.powerLapInvalid&&elapsed<b.best){b.best=elapsed;b.personalBestSectors=b.lapSplits.slice()}
   b.lastLapSplits=b.lapSplits.slice();b.lastLapDelta=b.lapDelta.slice();b.lapTimes.push(elapsed);b.lapStart=crossing;
   b.lapReference=b.personalBestSectors.slice();b.lapSplits=[null,null,null];b.lapDelta=[null,null,null];b.powerLapInvalid=false;
   this.emit('lap',b.name+' completou a volta '+lap,b,{lap,lapTime:elapsed,best:b.best});
   if(!this.combat&&lap>=(this.mode==='test'?1:this.mode==='qual'?this.qualLaps:this.laps)){
    this.finishBall(b,crossing);break
   }
   if(!this.combat&&this.mode==='race'&&this.finishGrace>0&&this.firstFinish!==null&&crossing>=this.firstFinish){
    this.finishBall(b,crossing);break
   }
  }
 }
 finishBall(b,time=this.time,reason=null){
  if(b.status==='finished')return;
  if(b.status==='active'&&b.v>0&&!b.fallPos)b.finishMotion={at:this.time,s:b.s,x:b.x,h:b.h||0,v:b.v,vx:b.vx||0,q:b.q.slice(),air:!!b.air};
  b.status='finished';b.finish=time;b.v=0;b.vx=0;b.stranded=false;
  if(reason)b.finishReason=reason;
  this.finishOrder.push(b.id);
  if(this.mode==='race'&&(this.firstFinish===null||time<this.firstFinish)){this.firstFinish=time;this.winnerId=b.id}
  this.emit('finish',b.name+(reason?' venceu por sobrevivência':' concluiu a '+(this.mode==='qual'?'classificação':'corrida')),b,{reason});
 }
 eliminate(b,lap){
  if(b.status!=='active')return;
  b.status='eliminated';b.eliminatedLap=lap;b.eliminatedAt=this.time;b.v=0;b.vx=0;b.stranded=false;
  this.exitOrder.push(b.id);this.emit('elimination',b.name+' eliminado na volta '+lap,b,{lap});
 }
 processRaceRules(){
  if(this.mode!=='race'||!this.combat&&this.finishGrace<=0)return;
  let active=this.balls.filter(b=>b.status==='active');
  const falling=this.balls.filter(b=>b.status==='falling');
  if(this.combat){
   // A eliminação da volta N só é decidida quando todas as esferas em
   // prova, menos uma, completarem N. A passagem do líder não é o gatilho.
   while(active.length>1){
    const lap=this.combatRound+1,pending=active.filter(b=>b.laps<lap);
    if(pending.length>1)break;
    // Os sensores de todas as esferas já foram registrados neste passo.
    // Se ambas cruzaram no mesmo passo, desempate pelo instante interpolado
    // da passagem, independentemente da ordem do array ou posição pós-linha.
    const sensor=lap*this.track.sensorCount;
    const last=pending[0]||active.reduce((a,b)=>{
     const ta=a.sensorTimes[sensor],tb=b.sensorTimes[sensor];
     if(Number.isFinite(ta)&&Number.isFinite(tb)&&ta!==tb)return tb>ta?b:a;
     return b.s<a.s||b.s===a.s&&b.id>a.id?b:a;
    });
    this.combatRound=lap;this.eliminate(last,lap);
    active=active.filter(b=>b!==last);
   }
  }
  const survival=this.combat||this.finishGrace>0;
  if(survival&&this.balls.length>1&&!this.finishOrder.length&&active.length<=1&&this.balls.every(b=>['active','retired','falling','eliminated'].includes(b.status))){
   if(active.length===1){
    this.winBySurvival=true;this.finishBall(active[0],this.time,this.combat?'sobrevivente do combate':'última esfera em prova');
   }else if(!falling.length&&this.exitOrder.length){
    const last=this.balls.find(b=>b.id===this.exitOrder.at(-1));
    if(last){this.winBySurvival=true;this.finishBall(last,this.time,'última sobrevivente')}
   }
  }
  if(this.finishGrace<=0&&!this.combat)return;
  active=this.balls.filter(b=>b.status==='active');
  // Regra de segurança: sem progresso de qualquer competidor não há
  // espera infinita. Esferas em movimento continuam com a física integral.
  const quiet=active.length>0&&active.every(b=>b.stuck>12||b.stranded&&Math.hypot(b.v,b.vx)<.45);
  this.allQuietSince=quiet?(this.allQuietSince??this.time):null;
  const limit=this.finishGrace||45;
  if(this.allQuietSince!==null&&this.time-this.allQuietSince>=limit&&!falling.length){
   const ordered=active.slice().sort((a,b)=>a.s-b.s||b.id-a.id);
   for(const b of ordered)this.retireBall(b,b.escapeTime>0?'imobilizada na área de escape':'imobilizada em pista sem resgate natural','stuck');
   if(survival&&this.balls.length>1&&!this.finishOrder.length&&ordered.length){this.winBySurvival=true;this.finishBall(ordered.at(-1),this.time,'última sobrevivente')}
   return;
  }
  if(this.firstFinish!==null&&active.length&&this.finishGrace>0&&!this.combat&&this.time-this.firstFinish>=this.finishGrace){
   if(!this.catchup){this.catchup=true;this.catchupAt=this.time;this.emit('info','Encerrando retardatários com simulação acelerada')}
   // Até uma volta real adicional em ritmo lento, com limite absoluto.
   const budget=clamp(this.track.length/3,60,600);
   if(this.time-this.catchupAt>=budget)for(const b of active)this.retireBall(b,b.stranded?'imobilizada sem resgate até o encerramento':'não concluiu dentro do limite de encerramento','stuck');
  }
 }
 gap(ahead,behind){
  if(!ahead||!behind||['retired','falling','eliminated'].includes(behind.status))return null;
  if(this.mode==='qual')return Number.isFinite(ahead.best)&&Number.isFinite(behind.best)?{seconds:Math.max(0,behind.best-ahead.best)}:null;
  if(ahead.finish!==null&&behind.finish!==null)return ahead.laps>behind.laps?{laps:ahead.laps-behind.laps}:{seconds:Math.max(0,behind.finish-ahead.finish),sensor:'finish'};
  if(ahead.s-behind.s>=this.track.length)return {laps:Math.floor((ahead.s-behind.s)/this.track.length)};
  const idx=Math.min(ahead.nextSensor,behind.nextSensor)-1;
  if(idx<0)return null;
  const a=ahead.sensorTimes[idx],b=behind.sensorTimes[idx];
  if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return null;
  return {seconds:b-a,sensor:idx};
 }
 // Movimento balístico: altura absoluta e velocidade vertical em gravidade real.
 // A posição no plano acompanha a coordenada da pista, com componente centrífuga
 // no referencial curvilíneo e sem aderência enquanto a esfera estiver no ar.
 stepAir(b,dt,p,scale=1){
  const t=trackForBall(this.track,b),oldHeight=t.center(b.s,b.x)[1]+b.h;
  const effective=Math.max(.5,1-p.curve*b.x);
  b.v*=Math.exp(-.018*dt);
  b.vx=clamp(b.vx-p.curve*(b.v/effective)**2*dt,-11,11);
  b.s+=b.v*dt/(effective*(p.metric||1));b.x+=b.vx*dt;
  b.vy-=9.81*dt*scale;
  const ground=t.center(b.s,b.x)[1],height=oldHeight+b.vy*dt-ground;
  if(height>0){b.h=height;return}
  const surfaceRate=(ground-t.center(b.s-b.v*dt/(effective*(p.metric||1)),b.x-b.vx*dt)[1])/dt;
  const impact=Math.max(0,surfaceRate-b.vy);
  b.h=0;b.landings++;b.v*=Math.max(.74,1-impact*.024);
  b.vx*=.82;
  if(impact>1.3){b.vy=surfaceRate+impact*.28;b.h=.004;b.air=true}
  else{b.air=false;b.vy=0}
  if(impact>.45)this.sound('landing',b,impact);
  if(impact>3.2)this.emit('landing',b.name+' aterrissou após um salto',b,{power:impact});
 }
 step(dt=STEP){
  if(this.state==='intermission'){
   this.intermission-=dt;if(this.intermission<=0){let results=this.qualifiedResults;this.reset('race');this.qualifiedResults=results;this.start()}return;
  }
  if(this.state==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.state='running';this.emit('green',this.mode==='qual'?'Pista liberada para classificação':'Largada autorizada!');}return}
  if(this.state!=='running')return;
  if(dt>STEP+1e-8){const n=Math.ceil(dt/STEP);for(let i=0;i<n&&this.state==='running';i++)this.step(dt/n);return}
  this.time+=dt;
  const base=this.track,previous=new Map(),events=eventsAt(base,this.time),weather=events[0]?.id;
  if(weather==='rainItems'&&this.battle)for(const c of this.battle.capsules)if(c.readyAt>this.time)c.readyAt=this.time;
  base.syncPlatforms?.(this.time,this.balls);
  this.battle?.update(this,dt);
  for(let b of this.balls){
   if(b.status==='waiting'||b.status==='grid'){
    if(this.time<b.release)continue;
    b.status='active';b.v=7.4+this.random()*1.8;b.vx=(this.random()-.5)*.3;
    if(this.mode==='qual'){b.lapStart=this.time;b.sectorStart=this.time;b.sensorTimes[0]=this.time;b.nextSensor=1}
   }
   if(b.status==='falling'){this.stepFall(b,dt);continue}
   if(b.status!=='active')continue;
   const t=trackForBall(base,b);
   previous.set(b.id,b.s);b.impact=Math.max(0,b.impact-dt*3.5);
   const p=t.at(b.s),edge=t.widthAt(b.s)/2-RADIUS,runoff=Math.abs(b.x)>edge&&t.boundary(b.s).escape;
   const priorS=b.s,priorX=b.x,priorH=b.h,oldGround=t.advanced?t.center(b.s,b.x)[1]:0;
   let downhillDrift=false;
   const fx=events.length?forces(events,b.s,base.length):EMPTY_FX,scale=gravityScale(fx);
   const rail=!b.routeId&&t.sectionAt?.(b.s);
   const magnetic=rail&&MEGA.includes(rail.type);
   if(t.advanced&&b.air&&!p.lift&&!magnetic){this.stepAir(b,dt,p,scale)}
   else {
   b.air=false;b.h=0;b.vy=0;
   const material=t.surface(b.s,b.x),gripFactor=(1-.98*Math.min(1,fx.snow||0)-.66*Math.min(1,fx.rain||0))*(t.sectionAt?.(b.s)?.type==='ice'?.02:material==='grip'?1.3:material==='polished'?.56:1);
   const gradient=t.gradient(b.s,b.x,p),gravity=surfaceGravity(gradient);
   gravity.forward*=scale;gravity.side*=scale;
   const grav=gravity.forward,drag=(.045+.0045*b.v*b.v)*(5/b.mass),roll=(.045+.09*b.grip)*(material==='grip'?1.25:material==='polished'?.64:1);
   // Let a slow sphere seek the low side or roll backwards before guides act.
   const lowSpeed=Math.abs(b.v)<2,sideFall=Math.abs(gravity.side)>.12&&Math.abs(b.x)<edge-.18;
   const naturalRecovery=lowSpeed&&(sideFall||Math.abs(grav)>.12);
   const waitingForGravity=Math.abs(b.v)<.2&&b.stuck<(this.competitive?7.5:3.8);
   const allowGuide=b.assist>0||(!naturalRecovery&&!waitingForGravity);
   if(p.lift){b.v+=(BELT_SPEED-b.v)*dt*5;b.vx*=Math.exp(-dt*4);b.vx+=-b.x*dt*.45}
   else {
    // Vácuo de uma esfera próxima à frente.
    const draft=this.mode==='race'&&!runoff&&b.v>2&&this.balls.some(a=>a.status==='active'&&a.routeId===b.routeId&&a.s>b.s&&a.s-b.s<5&&Math.abs(a.x-b.x)<1.15);
    let resistance=drag*(draft?.32:1)+roll+(runoff?1.5:0);let next=b.v+(grav+(!this.natural&&!runoff&&t.config.id==="monaco"&&b.v<8&&allowGuide?1.1:0)+(draft?.55:0)-Math.sign(b.v)*resistance)*dt;
    if(Math.sign(next)!==Math.sign(b.v)&&Math.abs(grav)<resistance)next=0;if(this.natural&&Math.abs(b.v)<.06&&Math.abs(grav)<resistance)next=0;b.v=next;
    // Retomada progressiva após perda de embalo em circuitos equipados.
    if(!this.natural&&t.obstacles.length&&!runoff&&b.v<5&&allowGuide&&(!this.competitive||!t.contactAt(b.s).length||b.assist>0))b.v+=Math.min(3,(5-b.v)*.85)*dt;
    // Atrito progressivo da curva, antecipando a entrada sem teletransportar
    // nem limitar instantaneamente a velocidade. Esferas pesadas ainda podem
    // exceder a tolerância em impactos e rampas.
    if(this.competitive&&!runoff&&b.v>7){
     const ahead=t.at(b.s+Math.min(8,Math.max(2,b.v*.5)));
     const safe=Math.min(cornerSpeed(p,b.grip),cornerSpeed(ahead,b.grip))*1.03;
     b.v-=Math.min(7.5,Math.max(0,b.v-safe)*2.4)*dt;
    }
    const gate=t.obstacleAt(b.s);
    if(!phasesObstacles(b,this.time)&&gate?.type==='fork'&&Math.abs(p.t*t.length-gate.s)<gate.span*.75&&b.v>0){
     const fast=(b.x-gate.x)*forkFastSide(gate,this.time)>0;
     b.v+=dt*(fast?Math.max(0,(12+3*(gate.power??1))-b.v)*1.8*(gate.power??1):-Math.max(0,b.v-(5.5-1.5*(gate.power??1)))*.85*(gate.power??1));
     b.route=fast?'boost':'brake';
    }
    if(['boost','brake'].includes(gate?.type)&&Math.abs(p.t*t.length-gate.s)<gate.span&&b.v>0){
     const power=gate.power??1,target=gate.type==='boost'?19:4.5;
     if(gate.type==='boost')b.v+=Math.min(9,Math.max(0,target-b.v)*2.1)*power*dt;
     else if(!phasesObstacles(b,this.time))b.v-=Math.min(15,Math.max(0,b.v-target)*3.5)*power*dt;
    }
    if(p.boost>0&&b.v>=0&&!runoff){
     const target=p.targetSpeed??t.config.speedway?.targetSpeed??18;
     b.v+=p.boost*clamp((target-b.v)*2.6+resistance-grav-(draft?.55:0),0,8)*dt;
    }
    const effective=Math.max(.45,1-p.curve*b.x),outward=-p.curve*(b.v/effective)**2;
    // Keep racing-speed damping, but reduce artificial resistance at low speed.
    const lateralDamping=(1.1+b.grip*2.6*gripFactor)*(.38+.62*clamp(Math.abs(b.v)/5,0,1));
    const lateralNoise=this.natural?0:(this.random()-.5)*.65*clamp(Math.abs(b.v)/3,0,1);
    b.vx+=(outward+gravity.side-b.vx*lateralDamping+lateralNoise)*dt;
    downhillDrift=lowSpeed&&((sideFall&&b.vx*gravity.side>.025)||(grav<-.12&&b.v<-.18));
    if(runoff){
     if(this.competitive){
      // Ombro de retorno inclinado: perde embalo na brita e tende a voltar
      // à pista, em vez de ficar parado por toda a prova.
      b.v*=Math.exp(-dt*.42);b.vx+=-Math.sign(b.x)*dt*4.6;b.vx*=Math.exp(-dt*2.2);
     }else{
      if(!this.natural&&!this.strictEscape)b.vx+=-Math.sign(b.x)*dt*7;
      b.vx*=Math.exp(-dt*(this.strictEscape?3.2:1.3));if(this.strictEscape){b.v*=Math.exp(-dt*.85);if(Math.abs(b.v)<.15)b.v=0;if(Math.abs(b.vx)<.12&&Math.abs(gravity.side)<.12)b.vx=0}
     }
    }
   }
   // Reboque suave quando uma esfera fica parada, recua ou permanece bloqueada.
   if(!this.natural&&!(this.strictEscape&&runoff&&!this.competitive)&&b.assist>0){
    b.assist-=dt;
    const piece=nearestPiece(t,b),lane=piece?clearLane(t,piece,b,this.time):0;
    const reverse=b.assists>1&&piece&&b.assist>2.1;
    b.v+=((reverse?-1.8:Math.max(4.5,b.v))-b.v)*dt*(reverse?8:5);
    // O mecanismo de resgate primeiro permite ajustar a faixa; não empurra
    // a esfera continuamente contra a peça que bloqueou a sua passagem.
    if(!reverse&&piece&&Math.abs(lane-b.x)>.75&&Math.abs(mod(b.s,t.length)-piece.s)<piece.span+1.4)b.v+=(.65-b.v)*dt*7;
    b.vx+=((lane-b.x)*2.6-b.vx)*dt*4;
   }
   // O portão deixa uma faixa permanentemente livre; em baixa velocidade o
   // guia de recuperação encaminha a esfera para essa abertura.
   if(!this.natural&&!(this.strictEscape&&runoff&&!this.competitive)&&t.advanced&&!phasesObstacles(b,this.time)&&b.v<4.8&&allowGuide&&(!this.competitive||b.assist>0)){
    const piece=t.obstacleAt(b.s);
    if(['gate','sweeper','deflector','chicane'].includes(piece?.type)&&mod(b.s,t.length)<piece.s+.25){
     b.vx+=((clearLane(t,piece,b,this.time)-b.x)*1.9-b.vx)*dt*4;
    }else if(piece?.type==='rotor'&&Math.abs(b.x)<2.15){
     const side=Math.sign(b.x)||(b.id%2?1:-1);
     b.vx+=(side*2.5-b.vx)*dt*4;
    }
   }
   if(!this.natural&&!runoff&&allowGuide)guideRoute(base,b,dt,this.seed);
   if(t.advanced&&this.mode==='race'&&this.flagsEnabled&&this.yellowUntil[this.sector(b.s)]>this.time&&b.v>12)b.v-=(b.v-12)*dt*1.5;
   if(weather&&!runoff&&!p.lift){
    const a=this.time;
    if(fx.solar&&Math.cos(4*a)>0)b.v+=dt*fx.solar*2*Math.max(0,22-b.v);
    if(fx.implosion){b.vx-=dt*fx.implosion*6*b.x;b.v-=dt*fx.implosion*Math.max(0,b.v-7)}
    if(fx.polarity)b.vx+=dt*fx.polarity*(b.id%2?7:-7)*Math.cos(a);
    if(fx.tsunami&&Math.sin(b.s*.09-a*3)>.45)b.v-=dt*fx.tsunami*3*Math.max(0,b.v-4);
    if(fx.wind)b.vx+=dt*fx.wind*7*Math.sin(2*a);
    if(fx.quake){
     b.vx+=dt*fx.quake*21*Math.sin(17*a);
     b.v+=dt*fx.quake*7*Math.sin(12*a-b.s*.7);
     if(!magnetic&&t.advanced&&!t.tunnelAt(b.s)&&Math.floor(a*2)!==Math.floor((a-dt)*2)){
      b.air=true;b.h=.01;b.vy=1.45*fx.quake;b.jumps++;
     }
    }
    if(fx.field)b.vx-=dt*fx.field*3*b.x;
    if(fx.whirl)b.vx+=dt*fx.whirl*9*Math.sin(3*a+b.s*.18);
    if(fx.boost)b.v+=dt*fx.boost*Math.max(0,20-b.v);
    if(fx.eruption&&!magnetic&&t.advanced&&!t.tunnelAt(b.s)&&b.v>2&&mod(b.s,45)+dt*b.v>=45){b.air=true;b.h=.02;b.vy=5*fx.eruption;b.jumps++}
   }
   const z=!b.routeId&&t.sectionAt?.(b.s);
   if(z){
    const d=mod(b.s,t.length)-z.s,u=d/z.span,weight=Math.max(0,1-u*u),a=z.phase+this.time*z.rate;
    const push=dt*weight;
    if(CHAOS_ZONES[z.type]){
     const [speed,force]=CHAOS_ZONES[z.type][2](b.x,u,a,b.vx);
     b.v+=push*2*(speed-b.v);b.vx+=push*force;
    }
    if(magnetic){
     const target=z.type==='rift'?(b.x*z.fast>0?22:11):18;
     b.v+=dt*(4*(target-b.v)-9.81*scale*t.frame(b.s,b.x).forward[1]);
     if(z.type==='rift'&&Math.abs(b.x)<RADIUS){
      b.x=(Math.sign(b.x)||z.fast)*RADIUS;b.vx=0;
     }
    }
    switch(z.type){
     case 'destiny': {
      const lane=clamp(Math.floor((b.x/p.width+.5)*5),0,4),effect=destinyIndex(z,this.time,lane);
      if(effect===0)b.v+=push*Math.max(0,21-b.v)*3;
      if(effect===2)b.vx+=push*9*Math.sin(a);
      if(effect===3&&b.v>4)b.v-=push*(b.v-4)*2;
      if(effect===4&&d<0&&d+b.v*dt>=0){b.v+=4;if(t.advanced){b.air=true;b.h=.02;b.vy=4;b.jumps++}}
      break;
     }
     case 'cannon': b.v+=push*Math.max(0,23-b.v)*5;break;
     case 'catapult': if(t.advanced&&d<0&&d+b.v*dt>=0){b.air=true;b.h=.02;b.vy=6;b.v=Math.min(20,b.v+6);b.jumps++}break;
     case 'fan': b.vx+=push*8*Math.sin(a);break;
     case 'magnet': b.vx+=push*clamp((Math.sin(a)*2-b.x)*4,-9,9);break;
     case 'turntable': b.vx+=push*d*z.fast;b.v-=push*b.x*z.fast;break;
     case 'vortex': b.vx+=push*(7*Math.sin(a*2)-3*b.x);b.v+=push*(6-b.v);break;
     case 'conveyor': b.v+=push*((b.x*z.fast*(weather==='reverse'?-1:1)>0?19:4)-b.v)*2;b.vx+=push*3*z.fast;break;
     case 'rubber': if(b.v>4)b.v+=push*(4-b.v)*1.6;break;
     case 'drop':case 'coaster':case 'elevator':case 'trap':
      if(b.v<7)b.v+=dt*(7-b.v)*2.5;
      if(z.type==='drop'&&t.advanced&&d<1&&d+b.v*dt>=1){b.air=true;b.h=.015;b.vy=.1;b.jumps++}
      break;
     case 'wave': b.v+=push*2*Math.cos(d-a);break;
     case 'seesaw': {
      const load=this.balls.reduce((n,q)=>q.status==='active'&&!q.routeId&&t.sectionAt(q.s)===z?n+q.mass*(mod(q.s,t.length)-z.s):n,0);
      b.v+=push*clamp(load*.08,-2,2);break;
     }
     case 'suspension': b.vx+=push*4*Math.sin(a*2);break;
     case 'spring': if(t.advanced&&d<0&&d+b.v*dt>=0&&b.v>1){
      b.air=true;b.h=.02;b.vy=3.8;b.jumps++;b.v=Math.min(18,b.v+3);
     }break;
    }
   }
   const maxSpeed=this.battle?this.battle.motion(this,b,dt):23;
   b.v=clamp(b.v,-7,maxSpeed);b.vx=clamp(b.vx,-11,11);
   const grade=Math.hypot(1,gradient.grade);
   const metric=magnetic?Math.max(.5,t.frame(b.s,b.x).distance):Math.max(.50,1-p.curve*b.x)*grade*(p.metric||1);
   b.s+=b.v*dt/metric;b.x+=b.vx*dt;
   if(rail?.type==='rift'&&Math.abs(b.x)<RADIUS){b.x=(Math.sign(priorX)||rail.fast)*RADIUS;b.vx=0}
   const jump=t.advanced?t.obstacleAt(priorS):null;
   if(jump?.type==='jump'&&b.v>5&&priorX*jump.fast>1&&Math.abs(priorX)<Math.min(3.05,t.widthAt(priorS)/2-.55)){
    const lip=jump.s+.12*jump.span,L=t.length;
    if(mod(priorS,L)<lip&&mod(b.s,L)>=lip){
     const rampRise=.78*(jump.power??1)/(jump.span*1.12);
     b.air=true;b.jumps++;b.vy=b.v*(p.slope+rampRise);
     if(base.config.adventureSeed){const g=t.gradient(priorS,priorX,p);b.vy=b.v*g.grade/Math.hypot(1,g.grade)+b.vx*g.cross;}
     b.h=Math.max(.006,oldGround-t.center(b.s,b.x)[1]+b.vy*dt);
     this.emit('jump',b.name+' saltou na rampa',b);
    }
   }
   }
   const routeEvent=routeTransition(base,b,priorS);
   if(routeEvent?.kind==='enter')this.emit('route',b.name+' entrou no ramal '+routeEvent.route.id,b,{routeId:routeEvent.route.id,delta:routeEvent.route.delta});
   this.wallContact(b,priorS,routeEvent?null:{s:priorS,x:priorX,h:priorH});if(b.status!=='active')continue;
   if(!routeEvent)this.battle?.collect(this,b,priorS,priorX);
   if(runoff&&b.escapeTime===0&&this.time-b.lastEscape>6){this.caution(b,5,'Esfera na área de escape','runoff');this.emit('yellow',b.name+' na área de escape',b);b.lastEscape=this.time}
   b.escapeTime=runoff?b.escapeTime+dt:0;
   if(b.s>b.progressMark+.85){b.progressMark=b.s;b.stuck=0;}else b.stuck+=dt;
   const inGravel=Math.abs(b.x)>edge&&t.boundary(b.s).escape;
   if(!inGravel)b.runoffOverspeed=false;
   const naturalStop=this.natural||(this.strictEscape&&inGravel&&!this.competitive);
   if(naturalStop){
    if((b.stuck>3.8&&Math.hypot(b.v,b.vx)<.55||b.stuck>10)&&!b.stranded){
     b.stranded=true;b.immobileSince=this.time;
     this.caution(b,6,inGravel?'Esfera imobilizada na área de escape':'Esfera bloqueada na pista','stuck');
     this.emit('yellow',b.name+(inGravel?' parada na área de escape':' bloqueada na pista'),b);
    }
    if(b.stranded&&b.stuck===0&&Math.hypot(b.v,b.vx)>.65){b.stranded=false;b.immobileSince=null;this.emit('info',b.name+' retomou a corrida naturalmente',b)}
    if(this.flagsEnabled&&t.advanced&&b.stranded&&this.time-(b.immobileSince??this.time)>6)this.yellowUntil[this.sector(b.s)]=Math.max(this.yellowUntil[this.sector(b.s)],this.time+1);
   }else if(b.stuck>(this.competitive?7.5:3.8)+(downhillDrift?3:0)&&b.assist<=0){
    if(this.retire&&this.mode==='race'&&!this.competitive&&b.assists>=2&&Math.abs(b.x)>edge){this.retireBall(b,'imobilizada na área de escape');continue}
    b.assist=b.assists?2.8:1.8;b.assists++;b.stuck=0;b.progressMark=b.s;
    if(this.competitive){
     // Primeiro buscar a passagem livre; a assistência atua como mecanismo
     // de pista temporário, mantendo colisões, posição e cronometragem.
     b.assist=3.4;b.v=Math.max(b.v,.85);
     const piece=nearestPiece(t,b),lane=piece?clearLane(t,piece,b,this.time):0;
     b.vx=clamp((lane-b.x)*.6,-1.6,1.6);
    }else{b.v=Math.max(b.v,1.8);b.vx=-b.x*.5;}
    this.emit('info',b.name+' recebeu assistência mecânica automática',b);
   }
  }
  if(this.mode==='race')this.collide();
  for(let b of this.balls){if(b.status!=='active'||!previous.has(b.id))continue;
   const f=trackForBall(base,b).frame(b.s,b.x),vel=planarVelocity(b,f),rolling=scale3(cross3(f.up,vel),1/RADIUS),twist=dot3(b.omega,f.up)*Math.exp(-dt*(.85+b.grip));
   const desired=add3(rolling,scale3(f.up,twist)),blend=1-Math.exp(-dt*(4+10*b.grip));
   if(!b.air)b.omega=b.omega.map((w,i)=>w+(desired[i]-w)*blend);
   b.q=integrateOrientation(b.q,b.omega,dt);this.recordCrossings(b,previous.get(b.id),dt);
  }
  this.battle?.resolvePortals(this);
  this.processRaceRules();
  if(this.battle?.drops.length)this.battle.syncDiscards(this);
  if(this.finishOrder.length>1)this.finishOrder.sort((a,b)=>this.balls.find(x=>x.id===a).finish-this.balls.find(x=>x.id===b).finish);
  if(this.balls.every(b=>['finished','retired','eliminated'].includes(b.status))){
   this.state='finished';this.catchup=false;if(this.mode==='qual'){
    this.grid=this.standings().map(b=>b.id);this.qualifiedResults=this.standings().map(b=>({id:b.id,name:b.name,color:b.color,best:b.best}));
    if(this.autoRace){this.state='intermission';this.intermission=8;this.emit('finish','Grid definido · largada automática em instantes');return}
   }
   this.emit('finish',this.mode==='qual'?'Grid definido pela melhor volta':'Bandeirada final');
  }
 }
 collide(){
  const active=this.balls.filter(b=>b.status==='active'),t=this.track,L=t.length,diam=RADIUS*2;
  // Múltiplas iterações resolvem o pelotão comprimido, inclusive em curvas e na emenda do circuito.
  for(let iteration=0;iteration<3;iteration++){
   const displaced=new Set();
   for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
    const a=active[i],b=active[j];if(a.status!=='active'||b.status!=='active'||hasPowerEffect(a,this.time,'ghost')||hasPowerEffect(b,this.time,'ghost')||phasesObstacles(a,this.time)||phasesObstacles(b,this.time))continue;
    const ds=mod(b.s-a.s+L/2,L)-L/2;if(Math.abs(ds)>(t.routes?.length?5.5:3.6)||(!t.routes?.length&&Math.abs(b.x-a.x)>2))continue;
    const pa=ballCenter(t,a),pb=ballCenter(t,b),delta=sub3(pb,pa);let d=Math.hypot(...delta);if(d>=diam)continue;
    displaced.add(a);displaced.add(b);
    const ta=trackForBall(t,a),tb=trackForBall(t,b),fa=ta.frame(a.s,a.x),fb=tb.frame(b.s,b.x),n=d>1e-7?scale3(delta,1/d):fa.forward;d=Math.max(d,1e-7);
    const ia=1/a.mass,ib=1/b.mass,sum=ia+ib,overlap=Math.max(0,diam-d-.002)*.74/sum;
    // Corrige posição longitudinal e lateral de acordo com a massa, sem teleporte de volta.
    a.s-=dot3(n,fa.forward)*overlap*ia/(Math.max(.5,1-ta.at(a.s).curve*a.x)*(ta.at(a.s).metric||1));a.x-=dot3(n,fa.side)*overlap*ia;
    b.s+=dot3(n,fb.forward)*overlap*ib/(Math.max(.5,1-tb.at(b.s).curve*b.x)*(tb.at(b.s).metric||1));b.x+=dot3(n,fb.side)*overlap*ib;
    if(a.air)a.h=Math.max(0,a.h-n[1]*overlap*ia);if(b.air)b.h=Math.max(0,b.h+n[1]*overlap*ib);
    const ra=scale3(n,RADIUS),rb=scale3(n,-RADIUS);
    const va=add3(a.air?[...planarVelocity(a,fa).slice(0,1),a.vy,planarVelocity(a,fa)[2]]:planarVelocity(a,fa),cross3(a.omega,ra)),vb=add3(b.air?[...planarVelocity(b,fb).slice(0,1),b.vy,planarVelocity(b,fb)[2]]:planarVelocity(b,fb),cross3(b.omega,rb)),rel=sub3(vb,va),vn=dot3(rel,n);
    if(vn<0){
     const e=vn>-.45?.12:this.ballRestitution,j=-(1+e)*vn/sum;
     let tangent=sub3(rel,scale3(n,vn));tangent=sub3(tangent,scale3(fa.up,dot3(tangent,fa.up)));tangent=sub3(tangent,scale3(n,dot3(tangent,n)));const speed=Math.hypot(...tangent),dir=unit(tangent);
     const mu=.08+.12*(a.grip+b.grip)/2;
     const jt=Math.min(mu*j,speed/(sum+RADIUS*RADIUS*(inertiaInv(a)+inertiaInv(b))));
     const impulse=sub3(scale3(n,j),scale3(dir,jt));
     impulseBody(a,fa,scale3(impulse,-1),ra);impulseBody(b,fb,impulse,rb);if(a.air)a.vy-=impulse[1]*ia;if(b.air)b.vy+=impulse[1]*ib;
     if(-vn>.40){this.sound('ball',a,-vn,'ball:'+Math.min(a.id,b.id)+':'+Math.max(a.id,b.id),{ballIds:[a.id,b.id],position:pa.map((v,i)=>(v+pb[i])/2)});this.impact(a,-vn,'ball');this.impact(b,-vn,'ball')}
    }
   }
   for(let b of displaced)if(b.status==='active'){if(b.routeId)routeTransition(t,b,b.s);this.wallContact(b)}
   if(!displaced.size)break;
  }
 }
 standings(){
  if(this.mode==='qual')return [...this.balls].sort((a,b)=>a.best-b.best||b.s-a.s||a.id-b.id);
  return [...this.balls].sort((a,b)=>{
   const out=b=>['retired','falling','eliminated'].includes(b.status);
   if(out(a)!==out(b))return out(a)?1:-1;
   if(out(a)&&out(b)&&this.combat)return this.exitOrder.lastIndexOf(b.id)-this.exitOrder.lastIndexOf(a.id)||b.s-a.s||a.id-b.id;
   if(a.finish!==null||b.finish!==null){
    if(a.finish!==null&&b.finish!==null&&this.finishGrace>0&&!this.combat&&a.laps!==b.laps)return b.laps-a.laps;
    return (a.finish??Infinity)-(b.finish??Infinity)
   }
   return b.s-a.s||a.id-b.id;
  });
 }
}
export const formatTime=s=>{if(!Number.isFinite(s))return '—';let ms=Math.max(0,Math.round(s*1000));return Math.floor(ms/60000)+':'+(Math.floor(ms%60000/1000)).toString().padStart(2,'0')+'.'+(ms%1000).toString().padStart(3,'0')};
export function formatGap(g){return g?.laps?'+'+g.laps+' V':Number.isFinite(g?.seconds)?'+'+g.seconds.toFixed(3)+' s':'—'}
