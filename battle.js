import {trackForBall,routeTransition} from './routes.js';
// Marble Battle: regras originais, sem dependência de rede; todos os tempos são simulados.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mod=(n,d)=>((n%d)+d)%d;
// Efeitos contínuos no relógio da simulação. Os ataques usam hit para
// respeitar escudos, reflexão, imunidade e a contagem de acertos.
const chaosPowers={
 pulseDrive:['Pulsar','✺',0,(b,k,t)=>{b.v+=k*(5+5*Math.cos(9*t))}],
 railDrive:['Trilho magnético','║',0,(b,k)=>{b.vx-=k*(4*b.x+3*b.vx);if(Math.abs(b.x)<1)b.v+=8*k}],
 phoenix:['Fênix','♨',0,(b,k)=>{b.v+=k*Math.max(0,16-b.v)*3}],
 edgeDrive:['Surf de muro','◩',0,(b,k)=>{b.v+=k*Math.min(10,3*Math.abs(b.x))}],
 slalomDrive:['Serpente','∿',0,(b,k,t)=>{b.vx+=k*(10*Math.sin(5*t)-2*b.vx);b.v+=4*k}],
 ramjet:['Estatorreator','➠',0,(b,k)=>{b.v+=k*Math.min(9,1+Math.abs(b.v)*.45)}],
 tangent:['Tangente','∢',0,(b,k,t,p)=>{b.v+=k*Math.min(12,1+200*Math.abs(p.curve));b.vx-=k*4*b.vx}],
 climb:['Alpinista','▲',0,(b,k,t,p)=>{b.v+=k*(2+Math.min(14,60*Math.max(0,p.heightRate||0)))}],
 keel:['Quilha','⚓',2,(b,k)=>{b.vx*=Math.exp(-10*k);b.v+=k*Math.max(0,8-b.v)}],
 rebound:['Repulsor de borda','↔',2,(b,k,t,p)=>{if(Math.abs(b.x)>p.width*.24)b.vx-=k*Math.sign(b.x)*18;else b.v+=2*k}],
 purifier:['Purificador','✚',2,(b,k)=>{for(const id of attackIds)delete b.battle.effects[id];b.v+=k*2}],
 inertia:['Conversor de derrapagem','⟳',2,(b,k)=>{b.v+=k*Math.abs(b.vx)*3;b.vx*=Math.exp(-3*k)}],
 siphon:['Sanguessuga','♠',1,(b,k)=>{b.v-=k*Math.max(0,b.v-4)*.8}],
 pendulumHex:['Maldição do pêndulo','☯',1,(b,k,t)=>{b.vx+=k*15*Math.sin(t*4)}],
 repulse:['Exílio','⇔',1,(b,k)=>{b.vx+=k*(b.x>=0?5:-5);b.v-=k*Math.max(0,b.v-8)*.4}],
 singularity:['Singularidade','⊛',1,(b,k)=>{b.vx-=k*(9*b.x+2*b.vx);if(Math.abs(b.x)<1)b.v-=k*Math.max(0,b.v-3)*2}],
 strobe:['Freio pulsante','▥',1,(b,k,t)=>{if(Math.sin(8*t)>0)b.v-=k*Math.max(0,b.v-2)*2}],
 curveHex:['Curva maldita','↝',1,(b,k,t,p)=>{b.vx+=k*Math.max(-10,Math.min(10,250*p.curve));b.v-=k*Math.max(0,b.v-6)*.3}],
 tar:['Piche','▣',1,(b,k)=>{b.vx*=Math.exp(-6*k);b.v-=k*Math.max(0,b.v-5)}],
 ionStorm:['Tempestade iônica','☄',1,(b,k,t)=>{b.vx+=k*12*Math.cos(t*7);b.v-=k*Math.abs(b.vx)*1.5}],
 overload:['Sobrecarga','☢',1,(b,k,t)=>{b.battle.nextUse=Math.max(b.battle.nextUse,t+.2);b.v-=k*Math.max(0,b.v-10)}],
 eclipseHex:['Eclipse','◐',1,(b,k,t)=>{for(const id of ['turbo','superturbo','progressiveTurbo','magnet'])delete b.battle.effects[id];b.v-=k*Math.max(0,b.v-5)*(1+Math.cos(t*3))}]
};
const chaosCatalog=Object.fromEntries(Object.entries(chaosPowers).map(([id,[name,icon,group]])=>
 [id,{name,icon,group,color:['#45edff','#ff526d','#86ffc5'][group],duration:3,strength:1,weight:4}]));
export const POWERS=Object.freeze({
 turbo:{name:'Turbo',icon:'⚡',group:0,color:'#57d5ff',duration:3,strength:1,weight:10},
 superturbo:{name:'Superturbo',icon:'»',group:0,color:'#a890ff',duration:1.8,strength:1,weight:4},
 magnet:{name:'Ímã de aproximação',icon:'⊂',group:0,color:'#ff7691',duration:2.5,strength:1,weight:7},
 light:{name:'Leveza',icon:'↑',group:0,color:'#8aeaaf',duration:3.5,strength:1,weight:7},
 freeze:{name:'Congelamento',icon:'❄',group:1,color:'#88e8ff',duration:1.05,strength:1,weight:7},
 shock:{name:'Descarga elétrica',icon:'ϟ',group:1,color:'#ffd75b',duration:2.8,strength:1,weight:10},
 wave:{name:'Onda de impacto',icon:'◎',group:1,color:'#ffab65',duration:1.6,strength:1,weight:6},
 mine:{name:'Mina energética',icon:'✦',group:1,color:'#ff716d',duration:2.4,strength:1,weight:8},
 vortex:{name:'Vórtice gravitacional',icon:'◉',group:1,color:'#c194ff',duration:2.6,strength:1,weight:6},
 touch:{name:'Campo paralisante',icon:'Ⅱ',group:1,color:'#fdb9ff',duration:3,strength:1,weight:6},
 shield:{name:'Escudo protetor',icon:'⬡',group:2,color:'#ffd376',duration:7,strength:1,weight:10},
 heavy:{name:'Esfera pesada',icon:'◆',group:2,color:'#b9c8dd',duration:4,strength:1,weight:7},
 ghost:{name:'Esfera fantasma',icon:'◌',group:2,color:'#c8f4fa',duration:3.2,strength:1,weight:6},
 reflect:{name:'Reflexão',icon:'↩',group:2,color:'#89aeff',duration:6,strength:1,weight:5},
 time:{name:'Distorção temporal',icon:'◷',group:3,color:'#f8ca7e',duration:2,strength:1,weight:5},
 phantomSpeed:{name:'Velocidade fantasma',icon:'⧉',group:3,color:'#68ffdc',duration:4.5,strength:1,weight:9},
 twister:{name:'Redemoinho',icon:'≋',group:1,color:'#d2a6ff',duration:2.1,strength:1,weight:6},
 brakeOrb:{name:'Orbe de frenagem',icon:'●',group:1,color:'#ff805a',duration:3.2,strength:1,weight:7},
 missile:{name:'Míssil perseguidor',icon:'➤',group:1,color:'#fb537e',duration:2.5,strength:1,weight:6},
 leaderHunter:{name:'Caçador do líder',icon:'⚑',group:3,color:'#ffcb55',duration:3.4,strength:1,weight:3},
 triple:{name:'Ataque triplo',icon:'≡',group:1,color:'#f99a4f',duration:1.8,strength:1,weight:5},
 steal:{name:'Roubo de poder',icon:'◇',group:1,color:'#f078e9',duration:.6,strength:1,weight:6},
 superMagnet:{name:'Superímã',icon:'∩',group:2,color:'#5dd9d0',duration:7,strength:1,weight:6},
 smoke:{name:'Nuvem de fumaça',icon:'☁',group:1,color:'#b1c2cc',duration:3,strength:1,weight:7},
 rearShock:{name:'Onda de choque traseira',icon:'«',group:1,color:'#ffbb83',duration:2.4,strength:1,weight:6},
 progressiveTurbo:{name:'Turbo progressivo',icon:'⇑',group:0,color:'#5af28e',duration:5,strength:1,weight:8},
 rivalSwap:{name:'Inversor de posições',icon:'⇄',group:3,color:'#ff759d',duration:1.3,strength:1,weight:1},
 portal:{name:'Portal de transporte',icon:'⊙',group:3,color:'#b18aff',duration:12,strength:1,weight:3},
 ...chaosCatalog,
 super:{name:'Superesfera',icon:'★',group:3,color:'#f4f3ff',duration:3,strength:1,weight:2}
});
const personalities=['Agressiva','Defensiva','Velocista','Estrategista','Oportunista','Equilibrada'];
const number=(v,def,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?clamp(Number(v),min,max):def;
export function battleSettings(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const powers=Object.fromEntries(Object.entries(POWERS).map(([id,p])=>{
  const v=raw.powers?.[id];return [id,{enabled:v?.enabled!==false,duration:number(v?.duration,p.duration,.3,id==='freeze'?1.5:12),strength:number(v?.strength,1,.5,1.5),weight:number(v?.weight,p.weight,0,30)}];
 }));
 return {enabled:raw.enabled===true,rows:Math.round(number(raw.rows,5,0,24)),distribution:raw.distribution==='uniform'?'uniform':'random',layoutSeed:Math.round(number(raw.layoutSeed,0,0,2147483646)),automatic:raw.automatic!==false,respawn:number(raw.respawn,5,1,30),cooldown:number(raw.cooldown,3,1,10),balanced:raw.balanced!==false,discard:raw.discard!==false,strategy:number(raw.strategy,.75,0,1),visual:raw.visual!==false,reveal:raw.reveal!==false,portalSeconds:number(raw.portalSeconds,5,1,10),sound:raw.sound===true,powers};
}
export function capsuleIssue(t,s,others=[]){
 for(const d of [-1.5,0,1.5]){
  const p=t.at(s+d);
  if(s+d<14||s+d>t.length-24)return 'Muito perto da largada/grid.';
  if(p.lift||p.escape||t.tunnelAt(s+d)||t.routes?.some(r=>Math.abs(s+d-r.start)<4||Math.abs(s+d-r.end)<4))return 'Sobre esteira, escape, túnel ou junção de ramal.';
  if(Math.abs(p.curve)>.10||p.width<6.1)return 'Escolha um trecho mais reto e largo.';
 }
 if(others.some(o=>Math.abs(o.s-s)<(o.span??1.5)+2.2))return 'Muito perto de outro elemento.';
 return '';
}
export function capsuleRows(t,count,distribution='uniform',seed=0){
 const rows=[],fixed=t.config.features?.filter(f=>f.type==='capsule')||[];
 const add=s=>{if(capsuleIssue(t,s,[...t.obstacles,...rows]))return false;rows.push({s,span:1.5});return true};
 for(const f of fixed)add(f.start*t.length);
 const requested=Math.max(count,rows.length),random=seeded(seed);
 // Score each safe candidate against its desired sector. Jitter in random
 // mode spreads points along the whole lap instead of crowding a single bend.
 for(let i=0;i<count&&rows.length<requested;i++){
  const target=t.length*(.06+.84*(i+(distribution==='random'?.15+random()*.7:.5))/count);
  for(let d=0;d<t.length;d+=Math.max(1,t.ds)){
   let found=false;
   for(const sign of d===0?[1]:[1,-1])if(add(target+sign*d)){found=true;break}
   if(found)break;
  }
 }
 return rows.sort((a,b)=>a.s-b.s).flatMap(({s},i)=>[-1,0,1].map((lane,j)=>({id:i*3+j,s,x:lane*t.widthAt(s)*.28,readyAt:0})));
}
function seeded(seed){
 let a=(seed^0x9e3779b9)>>>0;return ()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296};
}
const active=(b,time,key)=>!!(b.battle?.effects[key]?.until>time);
export const hasPowerEffect=active;
export const phasesObstacles=(b,time)=>active(b,time,'phantomSpeed');
const projectiles={freeze:{range:32,speed:32,radius:.9},shock:{range:42,speed:34,radius:1.05},twister:{range:48,speed:29,radius:2.3,multi:3},brakeOrb:{range:36,speed:33,radius:1.1},
 missile:{range:85,speed:42,radius:1.35,homing:15},leaderHunter:{range:120,speed:48,radius:1.65,homing:18,locked:true},
 triple:{range:48,speed:38,radius:1.15,homing:11},steal:{range:35,speed:37,radius:1.2,homing:12,locked:true},
 rearShock:{range:26,speed:32,radius:2.5,multi:3,direction:-1},rivalSwap:{range:95,speed:47,radius:1.5,homing:18,locked:true}};
// Budget for the complete flight, including extra distance travelled by
// a moving target. Longer shots get speed and range, not extra damage.
function flightBudget(def,gap,targetSpeed){
 if(def.direction===-1)return {range:def.range,speed:def.speed};
 const speed=Math.min(120,Math.max(def.speed,38,30+gap*.32));
 const closing=Math.max(10,speed-Math.max(28,targetSpeed||0));
 const range=Math.max(def.range*1.5,(gap+12)*speed/closing*1.65+20);
 return {range,speed};
}
function forwardRoad(track,source,target){
 const from=source.routeId??null,to=target.routeId??null;
 if(from===to)return true;
 if(!track)return false;
 const branch=from!=null?track.routeById?.get(from):null,destination=to!=null?track.routeById?.get(to):null,L=track.length;
 if(from!=null&&!branch||to!=null&&!destination)return false;
 const exit=branch?Math.floor(source.s/L)*L+branch.end:source.s;
 const entry=destination?Math.floor(target.s/L)*L+destination.start:target.s;
 // A route can only be reached at its physical junction, not through the wall.
 return exit<=entry;
}
const attackIds=[...Object.keys(chaosCatalog).filter(k=>chaosCatalog[k].group===1),'freeze','shock','wave','mine','vortex','time','twister','brakeOrb','missile','leaderHunter','triple','smoke','rearShock'];
const effectStrength=(b,time,key)=>active(b,time,key)?b.battle.effects[key].strength:0;
function stats(){return {collected:0,used:0,hits:0,received:0,defended:0,passes:0,lost:0,discarded:0,recovered:0}}
// The roulette uses simulated time, including in TV and replay. Only enabled,
// positive-weight powers participate; the original item is shown first.
export function rotatingPowerId(drop,time,pool=[]){
 if(drop.kind!=='discard'||!pool.length)return drop.powerId;
 return pool[mod(drop.rotationOffset+Math.floor(Math.max(0,time-drop.rotationStart+1e-8)/.5),pool.length)];
}
const availableDrop=(d,b,time)=>d.kind==='discard'?d.ownerId!==b.id:d.until>time&&!(d.blockedId===b.id&&d.blockedUntil>time);
export class MarbleBattle{
 constructor(race,settings){
  this.settings=settings;this.capsules=capsuleRows(race.track,settings.automatic?settings.rows:0,settings.distribution,(race.track.layoutSeed??race.seed)^settings.layoutSeed);this.traps=[];this.projectiles=[];this.bursts=[];this.drops=[];this.portals=[];this.pendingPortals=[];this.pickupId=0;this.projectileId=0;this.nextDecision=0;this.random=seeded(race.seed);
  this.previousProgress=new Map();
  this.discardPool=Object.keys(POWERS).filter(id=>settings.powers[id].enabled&&settings.powers[id].weight>0);
  const roulette=seeded(race.seed^0x6821b37d);
  for(let i=this.discardPool.length-1;i>0;i--){const j=Math.floor(roulette()*(i+1));[this.discardPool[i],this.discardPool[j]]=[this.discardPool[j],this.discardPool[i]]}
  for(const b of race.balls)b.battle={inventory:[],effects:{},immuneUntil:0,nextUse:0,nextDiscard:0,noticeUntil:0,baseMass:b.mass,personality:personalities[Math.floor(this.random()*personalities.length)],stats:stats(),last:'Aguardando cápsula'};
  if(settings.reveal)this.refreshCapsules(race);
 }
 drawPower(rank,count,gap=0){
  // Rank measures relative position among the surviving racers; gap adds
  // extra help when the field is stretched. No item is guaranteed.
  const position=count>1?clamp((rank-1)/(count-1),0,1):0;
  const comeback=this.settings.balanced?clamp(position*.72+clamp(gap/65,0,1)*.45,0,1):0;
  const groups=this.settings.balanced?[20+25*comeback,25+5*comeback,49-39*comeback,6+21*comeback]:[25,25,25,25];
  const recovery=new Set(['turbo','superturbo','magnet','phantomSpeed','super','progressiveTurbo','leaderHunter','rivalSwap','portal']);
  const weighted=Object.entries(POWERS).map(([id,p])=>[id,p.group,this.settings.powers[id].enabled?this.settings.powers[id].weight*(this.settings.balanced&&recovery.has(id)?1+comeback*(id==='phantomSpeed'?4:1.8):1):0]);
  const totals=groups.map((_,i)=>weighted.reduce((sum,[,g,w])=>sum+(g===i?w:0),0));
  const pool=weighted.map(([id,g,w])=>[id,totals[g]?groups[g]*w/totals[g]:0]);
  let n=this.random()*pool.reduce((s,[,w])=>s+w,0);
  for(const [id,w] of pool)if(w>0&&(n-=w)<0)return id;
  return null;
 }
 // Revealed items have an immutable identity until collected. At spawn
 // use the next approaching racer for each lane (or lane/grid rank initially).
 refreshCapsules(race){
  if(!this.settings.reveal)return;
  const group=race.standings().filter(b=>['active','grid'].includes(b.status)),L=race.track.length;
  for(const c of this.capsules){
   if(c.readyAt>race.time||c.powerId!=null||c.empty)continue;
   const eligible=group.filter(b=>!b.routeId&&b.battle.inventory.length<2);
   const estimated=eligible.filter(b=>b.status==='active').map(b=>({b,cost:mod(c.s-b.s,L)/Math.max(4,b.v)+Math.abs(c.x-b.x)*.9})).sort((a,b)=>a.cost-b.cost)[0]?.b;
   const rank=estimated?group.indexOf(estimated)+1:Math.max(1,Math.round(1+(group.length-1)*(c.id%3)*.5));
   c.powerId=this.drawPower(rank,group.length,estimated?Math.max(0,(group[0]?.s??estimated.s)-estimated.s):0);c.empty=!c.powerId;
  }
 }
 burst(race,id,b){this.bursts.push({id,s:b.s,x:b.x,h:b.h||0,routeId:b.routeId??null,at:race.time,until:race.time+.65});if(this.bursts.length>64)this.bursts.shift()}
 collect(race,b,priorS,priorX=b.x){
  if(b.s<=priorS||b.status!=='active'||b.h>1.1||b.s<0)return;
  const L=race.track.length,advance=b.s-priorS,routeId=b.routeId??null,time=race.time,start=mod(priorS,L);
  const delta=c=>mod(c.s-start,L);
  const crosses=c=>delta(c)>=-1e-6&&delta(c)<=advance+1e-6;
  const laneAt=c=>priorX+(b.x-priorX)*clamp(delta(c)/advance,0,1);
  // Portals are independent of inventory and have a single crossing trigger.
  const portal=this.portals.find(p=>!p.spent&&p.until>time&&p.readyAt<=time&&p.routeId===routeId&&crosses(p)&&Math.abs(p.x-laneAt(p))<=p.radius);
  if(portal){portal.spent=true;this.pendingPortals.push({portal,b});}
  if(b.battle.inventory.length>=2)return;
  const reach=active(b,time,'superMagnet')?Math.max(1.25,2.8*effectStrength(b,time,'superMagnet')):1.25;
  if(this.settings.reveal&&!routeId&&this.capsules.some(c=>c.readyAt<=time&&c.powerId==null&&!c.empty&&crosses(c)))this.refreshCapsules(race);
  const items=[...(!routeId?this.capsules.filter(c=>crosses(c)):[]),...this.drops.filter(c=>c.routeId===routeId&&availableDrop(c,b,time)&&crosses(c))];
  const c=items.filter(c=>c.readyAt<=time&&crosses(c)&&(!this.settings.reveal||c.powerId)).sort((a,d)=>Math.abs(a.x-laneAt(a))-Math.abs(d.x-laneAt(d))).find(c=>Math.abs(c.x-laneAt(c))<=reach);
  if(!c)return;
  const running=race.standings().filter(a=>a.status==='active');
  const id=c.absolute?rotatingPowerId(c,time,this.discardPool):this.settings.reveal?c.powerId:this.drawPower(running.indexOf(b)+1,running.length,Math.max(0,(running[0]?.s??b.s)-b.s));if(!id)return;
  b.battle.inventory.push(id);b.battle.stats.collected++;b.battle.last='Coletou '+POWERS[id].name;
  if(c.absolute){this.drops=this.drops.filter(d=>d!==c);if(c.kind==='discard')b.battle.stats.recovered++;}
  else{c.readyAt=time+this.settings.respawn;c.powerId=null;}
  this.markRefill(b);
  race.emit('power',b.name+' coletou '+POWERS[id].name,b,{powerId:id,action:'collect',recovered:c.kind==='discard'});
 }
 resolvePortals(race){
  for(const {portal,b} of this.pendingPortals.splice(0)){
   if(b.status!=='active')continue;
   const destination=race.powerDestination(b,b.s+portal.direction*portal.seconds*clamp(Math.abs(b.v),4,23),b.x,[b.id]);
   if(!destination||portal.direction*(destination.s-b.s)<1)continue;
   this.burst(race,'portal',b);race.moveByPower(b,destination);this.burst(race,'portal',b);
   this.apply(b,'portal',race.time,.7,1);
   race.emit('power',b.name+' atravessou portal '+(portal.direction>0?'de avanço':'de retorno')+' ('+portal.seconds+' s)',b,{powerId:'portal',action:'hit',direction:portal.direction,seconds:portal.seconds});
  }
  this.portals=this.portals.filter(p=>!p.spent&&p.until>race.time);
 }
 dropPower(race,target){
  const powerId=target.battle.inventory.shift();if(!powerId)return false;
  const road=trackForBall(race.track,target),x=clamp(target.x,-road.widthAt(target.s)/2+.7,road.widthAt(target.s)/2-.7);
  this.drops.push({id:10000+ ++this.pickupId,powerId,absolute:true,routeId:target.routeId??null,s:target.s,x,readyAt:race.time+.12,until:race.time+18,blockedId:target.id,blockedUntil:race.time+2.5});
  const stolen=this.drops.filter(d=>d.kind!=='discard');if(stolen.length>48)this.drops=this.drops.filter(d=>d!==stolen[0]);
  race.emit('power',target.name+' perdeu '+POWERS[powerId].name+' na pista',target,{powerId,action:'drop'});return true;
 }
 // A discard is tied to its original owner. Refill is sticky and a use
 // before the refill does not count. Pickups by other balls consume one item.
 markRefill(b){
  if(b.battle.inventory.length===2)for(const d of this.drops)if(d.kind==='discard'&&d.ownerId===b.id)d.refilled=true;
 }
 syncDiscards(race){
  if(!this.drops.length)return;
  const time=race.time,owners=new Map(race.balls.map(b=>[b.id,b]));
  this.drops=this.drops.filter(d=>{
   if(d.kind!=='discard')return d.until>time;
   const owner=owners.get(d.ownerId);
   if(!owner||owner.status!=='active')return false;
   if(owner.battle.inventory.length===2)d.refilled=true;
   d.powerId=rotatingPowerId(d,time,this.discardPool);return true;
  });
 }
 discardSlots(race,b,slots){
  const st=b.battle,time=race.time,road=trackForBall(race.track,b);
  if(!this.settings.discard||!this.discardPool.length||b.status!=='active'||b.air||b.h>1.1||b.s<0||st.nextDiscard>time||road.at(b.s).lift||road.at(b.s).escape)return false;
  const outstanding=this.drops.filter(d=>d.kind==='discard'&&d.ownerId===b.id).length;
  const indices=[...new Set(slots)].filter(i=>Number.isInteger(i)&&i>=0&&i<st.inventory.length).sort((a,c)=>c-a).slice(0,Math.max(0,2-outstanding));
  if(!indices.length)return false;
  // Preserve the refill milestone of any earlier drops before opening slots.
  this.markRefill(b);
  for(const [j,i] of indices.entries()){
   const [id]=st.inventory.splice(i,1),branch=race.track.routeById?.get(b.routeId),floor=branch?Math.floor(b.s/race.track.length)*race.track.length+branch.start:0;
   const s=Math.max(floor,b.s-.7-j*1.5),width=road.widthAt(s),x=clamp(b.x,-width/2+.7,width/2-.7);
   const rotationOffset=Math.max(0,this.discardPool.indexOf(id));
   this.drops.push({id:10000+ ++this.pickupId,kind:'discard',powerId:this.discardPool[rotationOffset],absolute:true,ownerId:b.id,routeId:b.routeId??null,s,x,readyAt:time,rotationStart:time,rotationOffset,refilled:false});
   st.stats.discarded++;race.emit('power',b.name+' descartou '+POWERS[id].name+' · item rotativo na pista',b,{powerId:id,action:'discard'});
  }
  st.nextDiscard=time+3;st.noticeUntil=time+1.5;st.last=indices.length===2?'Descartou os dois poderes':'Descartou um poder para buscar outro';return true;
 }
 // Retention gives rare comeback items, protection and situational attacks
 // some future value even when they are not usable in the current instant.
 retention(b,id,c,time,inventory){
  const g=POWERS[id].group;
  const base=[.48,.30,.55,.66][g]+(c.catchup&&(g===0||g===3)?.12:0)+(c.threat&&g===2?.1:0);
  const duplicate=inventory.filter(p=>p===id).length>1?.18:0;
  return Math.max(base,this.score(b,id,c,time))-(active(b,time,id)?.26:0)-duplicate;
 }
 tryDiscard(race,b,c){
  const st=b.battle,time=race.time,L=race.track.length;
  if(!this.settings.discard||st.inventory.length!==2||st.nextDiscard>time||!c.grounded||c.finish||b.v<2||active(b,time,'freeze'))return false;
  const horizon=Math.min(30,Math.max(8,b.v*2.8)),reach=active(b,time,'superMagnet')?Math.max(1.25,2.8*effectStrength(b,time,'superMagnet')):1.25;
  const items=[...(!b.routeId?this.capsules:[]),...this.drops.filter(d=>d.routeId===(b.routeId??null)&&availableDrop(d,b,time))];
  const rows=[];
  for(const item of items){
   const distance=mod(item.s-b.s,L),eta=distance/Math.max(2,b.v);
   if(distance<1||distance>horizon||item.readyAt>time+eta||item.empty||Math.abs(item.x-(b.x+b.vx*Math.min(.35,eta)))>reach||item.until!==undefined&&item.until<=time+eta)continue;
   const id=this.settings.reveal?(item.absolute?rotatingPowerId(item,time+eta,this.discardPool):item.powerId):null;
   // Mystery items are judged by expected value, not by peeking at their draw.
   const utility=id?this.retention(b,id,c,time,[]):this.discardPool.length?this.discardPool.reduce((n,p)=>n+this.retention(b,p,c,time,[]),0)/this.discardPool.length:0;
   const row=rows.find(r=>Math.abs(r.distance-distance)<1.5);
   if(row)row.utility=Math.max(row.utility,utility);else rows.push({distance,utility});
  }
  rows.sort((a,d)=>d.utility-a.utility);
  const held=st.inventory.map((id,i)=>({i,value:this.retention(b,id,c,time,st.inventory)})).sort((a,d)=>a.value-d.value);
  const margin=.16+this.settings.strategy*.08+(st.personality==='Estrategista'?.04:0);
  const slots=held.filter((h,i)=>rows[i]&&rows[i].utility>h.value+margin).map(h=>h.i);
  return slots.length>0&&this.discardSlots(race,b,slots);
 }
 apply(b,key,time,duration,strength){b.battle.effects[key]={until:time+duration,strength};}
 hit(race,source,target,key,duration,strength,reflectable=true){
  if(!target?.battle||target.status!=='active'||target===source)return false;
  const time=race.time,st=target.battle;
  if(active(target,time,'super')||active(target,time,'shield')||active(target,time,'reflect')||active(target,time,'phantomSpeed')){
   const reflected=active(target,time,'reflect')&&reflectable;
   delete st.effects.shield;delete st.effects.reflect;st.stats.defended++;
   if(reflected)this.hit(race,target,source,key,duration,strength,false);
   race.emit('power',target.name+(reflected?' refletiu':' bloqueou')+' o ataque',target,{powerId:reflected?'reflect':'shield',action:'defend'});
   return false;
  }
  if(st.immuneUntil>time)return false;
  if(key==='steal'&&!this.dropPower(race,target))return false;
  if(key==='rivalSwap'){
   if(!source||source.status!=='active'||source.s>=target.s||source.laps!==target.laps)return false;
   const ignore=[source.id,target.id],a=race.powerDestination(source,target.s,target.x,ignore),b=race.powerDestination(target,source.s,source.x,ignore);
   if(!a||!b||a.s<=b.s+1.3)return false;
   this.burst(race,key,source);this.burst(race,key,target);race.moveByPower(source,a);race.moveByPower(target,b);this.burst(race,key,source);this.burst(race,key,target);
   this.apply(source,key,time,1.2,1);
  }
  st.immuneUntil=time+duration+2.5;st.stats.received++;if(source?.battle)source.battle.stats.hits++;
  this.apply(target,key,time,duration,strength);
  if(key==='freeze')target.battle.resumeSpeed=Math.max(3,target.v*.78);
  if(key==='twister')target.vx=clamp(target.vx+(target.id%2?1:-1)*1.25*strength,-3,3);
  if(key==='rearShock'){target.v*=.76;target.vx=clamp(target.vx+(target.id%2?1:-1)*1.4*strength,-3,3)}
  if(key==='wave'){target.v*=.78;target.vx=clamp(target.vx+(target.x>source.x?1:-1)*1.8*strength,-4,4)}
  target.battle.last='Atingida por '+(source?.name||'armadilha');race.emit('power',target.name+' sofreu '+(POWERS[key]?.name||'um ataque'),target,{powerId:key,action:'hit'});
  return true;
 }
 context(race,b,group){
  const rivals=group.filter(a=>a!==b&&(a.routeId??null)===(b.routeId??null)&&Math.abs(a.s-b.s)<18&&Math.abs((a.h||0)-(b.h||0))<1.4);
  const ahead=rivals.filter(a=>a.s>b.s).sort((a,c)=>a.s-c.s),behind=rivals.filter(a=>a.s<b.s).sort((a,c)=>c.s-a.s);
  const t=trackForBall(race.track,b),p=t.at(b.s),safe=!p.lift&&!p.escape&&!b.air&&[0,4,9,15].every(d=>{const q=t.at(b.s+d);return Math.abs(q.curve)<.075&&!q.lift&&!q.escape&&!t.obstacleAt(b.s+d)})&&b.v>3;
  const close=rivals.filter(a=>Math.abs(a.s-b.s)<5&&Math.abs(a.x-b.x)<4);
  const threat=rivals.some(a=>Math.abs(a.s-b.s)<12&&a.battle.inventory.some(id=>POWERS[id].group===1||id==='time'));
  const incoming=this.projectiles.some(p=>p.owner!==b.id&&p.routeId===(b.routeId??null)&&(b.s-p.s)*(p.direction||1)>=0&&Math.abs(b.s-p.s)<Math.max(18,p.speed*.75));
  const obstacle=[0,3,6,10,15].some(d=>t.contactAt(b.s+d).length||t.obstacleAt(b.s+d)?.type==='brake');
  const pickupAhead=this.capsules.some(c=>c.readyAt<=race.time&&mod(c.s-b.s,race.track.length)<Math.max(12,b.v*5))||this.drops.some(c=>c.routeId===(b.routeId??null)&&availableDrop(c,b,race.time)&&mod(c.s-b.s,race.track.length)<Math.max(12,b.v*5));
  const gap=Math.max(0,...group.map(a=>a.s-b.s)),catchup=gap>12||group.filter(a=>a.s>b.s).length>=Math.max(1,group.length*.6);
  return {group,track:race.track,trackLength:race.track.length,ahead,behind,rivals,close,safe,threat:threat||incoming,obstacle,catchup,pickupAhead,grounded:!b.air&&!p.lift&&!p.escape&&b.v>=0,finish:b.laps>=race.laps-1&&mod(b.s,t.length)>t.length-60};
 }
 score(b,id,c,time){
  if(active(b,time,'freeze')||active(b,time,id))return -1;
  let n=0;const forward=c.ahead[0],backward=c.behind[0];
  if(chaosCatalog[id])return POWERS[id].group===1?((forward||backward) ? .94 : 0):c.grounded?.91:0;
  switch(id){
   case 'turbo':case 'superturbo':case 'light': n=c.safe?(c.finish?.99:forward?.93:.78):0;break;
   case 'magnet': n=c.safe&&forward&&forward.s-b.s>2?.92:0;break;
   case 'freeze':case 'shock':case 'brakeOrb':case 'twister': {
    const aim=this.aim(b,id,c,time);
    n=aim?(id==='twister'?.97:.93):0;break;
   }
   case 'missile':case 'leaderHunter':case 'triple':case 'steal':case 'rearShock':case 'rivalSwap':
    n=this.aim(b,id,c,time)?(id==='rivalSwap'&&c.catchup?1:.94):0;break;
   case 'superMagnet':n=c.grounded&&c.pickupAhead?.97:0;break;
   case 'smoke':n=backward?.95:0;break;
   case 'progressiveTurbo':n=c.grounded&&(c.catchup||c.safe)?(c.catchup?1:.87):0;break;
   case 'portal':n=c.grounded&&c.group?.length>1&&(c.catchup||backward||c.safe)?.93:0;break;
   case 'phantomSpeed':n=c.grounded&&(c.obstacle||c.catchup||c.safe)?(c.obstacle||c.catchup?1:.86):0;break;
   case 'wave': n=c.close.length>=2?.95:c.close.length?.74:0;break;
   case 'mine':case 'vortex': n=backward&&b.s-backward.s<12?.92:0;break;
   case 'touch':n=c.close.length?.9:0;break;
   case 'shield':case 'reflect':n=c.threat?.98:c.close.length?.68:0;break;
   case 'heavy':n=c.close.length?.85:0;break;
   case 'ghost':n=c.close.some(a=>a.s>b.s&&Math.abs(a.x-b.x)<2)?.98:c.close.length>=2?.78:0;break;
   case 'time':n=c.close.length>=2?.98:c.ahead.length?.83:0;break;
   case 'super':n=c.safe?(c.finish?1:.93):c.threat?.85:0;break;
  }
  const p=b.battle.personality,g=POWERS[id].group;
  if(n>0)n+=p==='Agressiva'&&g===1||p==='Defensiva'&&g===2||p==='Velocista'&&g===0?.09:p==='Oportunista'&&c.close.length?.06:0;
  return n;
 }
 aimPool(b,id,c,time){
  const def=projectiles[id],group=c.group||[...(c.ahead||[]),...(c.behind||[])];
  if(!def)return null;
  const direction=def.direction||1,ranked=group.filter(a=>a!==b&&a.status==='active'&&(a.s-b.s)*direction>0&&a.battle.immuneUntil<=time);
  return ranked.filter(a=>{
   if(direction<0)return (a.routeId??null)===(b.routeId??null)&&b.s-a.s<def.range*.78&&Math.abs((a.h||0)-(b.h||0))<2;
   if(id==='rivalSwap'&&(a.laps!==b.laps||a.s-b.s<1.5))return false;
   if(id==='steal'&&!a.battle.inventory.length)return false;
   return forwardRoad(c.track,b,a);
  });
 }
 aim(b,id,c,time){
  const pool=this.aimPool(b,id,c,time);
  if(!pool?.length)return null;
  if(id==='leaderHunter'){const leader=(c.group||c.ahead).filter(a=>a.status==='active').sort((a,d)=>d.s-a.s)[0];return pool.includes(leader)?leader:null}
  if(id==='rivalSwap')return pool.sort((a,d)=>d.s-a.s)[0];
  return pool.sort((a,d)=>(a.s-d.s)*(projectiles[id].direction||1))[0];
 }
 launch(race,b,id,target,duration,strength,delay=0){
  const def=projectiles[id],time=race.time,{range,speed}=flightBudget(def,Math.abs(target.s-b.s),target.v);
  const ttl=Math.max(3.8,range/speed*1.1+1);
  this.projectiles.push({uid:++this.projectileId,id,owner:b.id,target:target.id,launchS:b.s,routeId:b.routeId??null,s:b.s,x:b.x,h:Math.max(.12,b.h||0),speed,range,travel:0,direction:def.direction||1,readyAt:time+delay,until:time+ttl+delay,duration,strength,hitIds:[]});
 }
 use(race,b,id,c){
  const st=b.battle,i=st.inventory.indexOf(id),p=this.settings.powers[id],time=race.time;if(i<0||!p||st.nextUse>time||b.status!=='active')return false;
  const {duration,strength}=p;
  if(chaosCatalog[id]?.group===1){
   const target=c.ahead[0]||c.behind[0];
   if(!target||target.battle.immuneUntil>time)return false;
   this.hit(race,b,target,id,duration,strength);
  }else if(projectiles[id]){
   const target=this.aim(b,id,c,time);
   if(!target||this.projectiles.length+(id==='triple'?3:1)>64)return false;
   if(id==='triple'){
    const targets=[target,...this.aimPool(b,id,c,time).filter(a=>a!==target).sort((a,d)=>a.s-d.s)];
    for(let j=0;j<3;j++)this.launch(race,b,id,targets[j%targets.length],duration,strength,j*.24);
   }else this.launch(race,b,id,target,duration,strength);
   race.emit('power',b.name+' lançou '+POWERS[id].name+' em direção a '+target.name,b,{powerId:id,action:'launch',targetId:target.id});
  }
  else if(id==='wave'||id==='time'){const targets=id==='wave'?c.close:c.rivals.filter(a=>Math.abs(a.s-b.s)<10);if(!targets.length)return false;for(const a of targets)this.hit(race,b,a,id,duration,strength)}
  else if(id==='mine'||id==='vortex'||id==='smoke'){
   this.traps.push({id,owner:b.id,routeId:b.routeId??null,s:b.s-1.6,x:b.x,readyAt:time+.25,until:time+9,duration,strength,hitIds:[]});if(this.traps.length>44)this.traps.shift();
  }else if(id==='portal'){
   const direction=this.random()<.5?1:-1,desired=b.s+(direction>0?5:-3);
   const dest=race.powerDestination(b,desired,b.x,[b.id]);
   if(!dest||Math.abs(dest.s-b.s)<1||Math.sign(dest.s-b.s)!==direction)return false;
   this.portals.push({id:++this.pickupId,s:dest.s,x:dest.x,routeId:dest.routeId??null,absolute:true,radius:1.6,direction,seconds:this.settings.portalSeconds,readyAt:time+.15,until:time+duration,spent:false});
   if(this.portals.length>24)this.portals.shift();
  }else {
   if(id==='phantomSpeed')for(const key of attackIds){delete st.effects[key]}
   this.apply(b,id,time,duration,strength);
  }
  this.markRefill(b);
  st.inventory.splice(i,1);this.drops=this.drops.filter(d=>!(d.kind==='discard'&&d.ownerId===b.id&&d.refilled));st.stats.used++;st.nextUse=time+this.settings.cooldown;st.last='Usou '+POWERS[id].name;
  race.emit('power',b.name+' ativou '+POWERS[id].name,b,{powerId:id,action:'use'});return true;
 }
 update(race,dt){
  const time=race.time,group=race.balls.filter(b=>b.status==='active'),decide=time>=this.nextDecision;
  if(decide){this.nextDecision=time+.18;this.refreshCapsules(race)}
  this.syncDiscards(race);this.portals=this.portals.filter(p=>!p.spent&&p.until>time);
  for(const b of race.balls){
   const st=b.battle;if(!st)continue;
   for(const [key,e] of Object.entries(st.effects))if(e.until<=time){
    delete st.effects[key];if(key==='phantomSpeed')st.phaseExitUntil=time+.65;if(key==='freeze'&&b.status==='active'){b.v=Math.max(b.v,st.resumeSpeed||3);delete st.resumeSpeed}
   }
   b.mass=st.baseMass*(1-.29*effectStrength(b,time,'light')+.65*effectStrength(b,time,'heavy')+.25*effectStrength(b,time,'super'));
   if(b.status!=='active'){st.effects={};b.mass=st.baseMass;continue}
   if(!active(b,time,'freeze')&&!b.air){
    for(const [id,e] of Object.entries(st.effects)){
     if(!chaosCatalog[id]||!st.effects[id])continue;
     const p=trackForBall(race.track,b).at(b.s);
     if(p.lift)continue;
     chaosPowers[id][3](b,dt*e.strength,time,p);
     b.v=clamp(b.v,-20,35);b.vx=clamp(b.vx,-8,8);
    }
   }
   if(attackIds.some(k=>active(b,time,k))&&st.immuneUntil>time)st.stats.lost+=dt;
  }
  // Preparação defensiva antes de ataques, sem dependência da ordem de largada.
  if(decide){
   const entries=group.filter(b=>b.battle.inventory.length&&(b.battle.nextUse<=time||this.settings.discard&&b.battle.inventory.length===2)).map(b=>{
    const c=this.context(race,b,group),best=b.battle.inventory.map(id=>({id,score:this.score(b,id,c,time)})).sort((a,c)=>c.score-a.score)[0];return {b,c,...best};
   }).sort((a,b)=>Number(POWERS[b.id].group===2)-Number(POWERS[a.id].group===2)||b.score-a.score||a.b.id-b.b.id);
   for(const {b,c,id,score} of entries){
    const threshold=.64+this.settings.strategy*.14+(b.battle.personality==='Estrategista'?.05:0)-(b.battle.inventory.length===2?.12:0);
    if(b.battle.nextUse<=time&&score>=threshold&&this.use(race,b,id,c))continue;
    if(this.tryDiscard(race,b,c))continue;
    if(b.battle.noticeUntil<=time)b.battle.last='Guardando poder para a melhor oportunidade';
   }
   for(const b of group)if(['turbo','superturbo','super','magnet','ghost','light','phantomSpeed','progressiveTurbo'].some(k=>active(b,time,k))){
    const prev=this.previousProgress.get(b.id);if(prev===undefined)continue;
    for(const a of group)if(a!==b&&this.previousProgress.get(a.id)>prev&&b.s>a.s&&b.s-a.s<10)b.battle.stats.passes++;
   }
   this.previousProgress=new Map(group.map(b=>[b.id,b.s]));
  }
  this.advanceProjectiles(race,dt,group);
  this.traps=this.traps.filter(tr=>tr.until>time);
  for(const tr of this.traps){
   if(time<tr.readyAt)continue;
   const owner=race.balls.find(b=>b.id===tr.owner);
   for(const b of group){
    if((b.routeId??null)!==(tr.routeId??null)||b.id===tr.owner||tr.hitIds.includes(b.id)||Math.abs(mod(b.s-tr.s+race.track.length/2,race.track.length)-race.track.length/2)>(tr.id==='mine'?1.15:2.7)||Math.abs(b.x-tr.x)>(tr.id==='mine'?1.3:2.6)||b.h>1)continue;
    tr.hitIds.push(b.id);this.hit(race,owner,b,tr.id,tr.duration,tr.strength);
    if(tr.id==='mine'){tr.until=time;break}
   }
  }
  for(const a of group)if(active(a,time,'touch')){
   const e=a.battle.effects.touch;
   for(const b of group)if(b!==a&&Math.hypot(a.s-b.s,a.x-b.x,(a.h||0)-(b.h||0))<1.3)this.hit(race,a,b,'freeze',Math.min(1.05,this.settings.powers.freeze.duration),e.strength);
  }
 }
 advanceProjectiles(race,dt,group){
  const time=race.time,L=race.track.length;
  this.bursts=this.bursts.filter(p=>p.until>time);
  for(const p of this.projectiles){
   if(p.until<=time||p.readyAt>time)continue;
   const def=projectiles[p.id],owner=race.balls.find(a=>a.id===p.owner),direction=p.direction||1;
   if(!owner||owner.status!=='active'){p.until=time;continue}
   if(p.travel===0&&p.readyAt>0&&time-p.readyAt<=dt*1.01){
    p.s=owner.s;p.x=owner.x;p.h=owner.h||0;p.launchS=owner.s;p.routeId=owner.routeId??null;
    const target=group.find(a=>a.id===p.target&&a.status==='active');
    if(target){const budget=flightBudget(def,Math.abs(target.s-owner.s),target.v);p.range=budget.range;p.speed=budget.speed;p.until=time+Math.max(3.8,p.range/p.speed*1.1+1)}
   }
   let road=trackForBall(race.track,p);const old=p.s,oldX=p.x,oldH=p.h,oldRoute=p.routeId;
   const valid=a=>a.id!==p.owner&&a.status==='active'&&(a.s-p.launchS)*direction>0&&(a.s-old)*direction>=-.8&&!p.hitIds.includes(a.id);
   let aim=group.find(a=>a.id===p.target&&valid(a));
   if(aim&&direction>0&&!forwardRoad(race.track,p,aim))aim=null;
   if(!aim&&!def.locked)aim=group.filter(a=>valid(a)&&(direction>0?forwardRoad(race.track,p,a):(a.routeId??null)===p.routeId)).sort((a,b)=>(a.s-b.s)*direction)[0];
   if(!aim&&def.locked){p.until=time;continue}
   if(aim){
    p.target=aim.id;
    let desired=aim.x;
    if((aim.routeId??null)!==p.routeId&&p.routeId==null&&direction>0&&Math.floor(aim.s/L)===Math.floor(p.s/L)){const r=race.track.routeById?.get(aim.routeId);desired=r?r.feature.side*Math.max(0,(race.track.widthAt(p.s)-r.track.widthAt(p.s))/2):0}
    const steering=(def.homing||8)*Math.max(1,p.speed/def.speed);
    p.x+=clamp(desired-p.x,-steering*dt,steering*dt);p.h+=clamp((aim.h||0)-p.h,-5*dt,5*dt);
   }
   const q=road.at(old),step=direction*p.speed*dt/Math.max(.5,(1-q.curve*p.x)*(q.metric||1));
   p.s+=step;p.travel+=p.speed*dt;
   p.x=clamp(p.x,-road.widthAt(p.s)/2+.25,road.widthAt(p.s)/2-.25);
   // Follow the road, including its real entry/exit junctions. No
   // collision across separated decks or different laps.
   if(direction>0&&race.track.routes?.length){
    const branch=aim?.routeId!=null?race.track.routeById?.get(aim.routeId):null;
    if(p.routeId!=null||branch&&Math.floor(aim.s/L)===Math.floor(p.s/L)&&mod(old,L)<branch.start&&mod(p.s,L)>=branch.start)routeTransition(race.track,p,old);
   }else if(p.routeId!=null){const r=race.track.routeById?.get(p.routeId),u=mod(p.s,L);if(!r||u<r.start||u>=r.end){p.until=time;continue}}
   const changed=oldRoute!==p.routeId;
   const candidates=group.filter(a=>valid(a)&&(a.routeId??null)===p.routeId&&(!def.locked||a.id===p.target)&&(a.s-p.s)*direction<=def.radius&&(a.s-old)*direction>=-def.radius).sort((a,b)=>(a.s-b.s)*direction);
   if(!changed)for(const a of candidates){
    const k=clamp((a.s-old)/(p.s-old||1),0,1),x=oldX+(p.x-oldX)*k,h=oldH+(p.h-oldH)*k;
    if(Math.hypot(a.s-(old+(p.s-old)*k),a.x-x,(a.h||0)-h)>def.radius)continue;
    p.hitIds.push(a.id);this.burst(race,p.id,a);this.hit(race,owner,a,p.id,p.duration,p.strength);
    if(!def.multi||p.hitIds.length>=def.multi){p.until=time;break}
   }
   if(p.travel>=p.range)p.until=time;
  }
  this.projectiles=this.projectiles.filter(p=>p.until>time);
 }
 motion(race,b,dt){
  const time=race.time,t=trackForBall(race.track,b),p=t.at(b.s);
  const s=k=>effectStrength(b,time,k);
  if(!p.lift&&!p.escape&&!b.air){
   const safe=Math.abs(p.curve)<.09&&Math.abs(t.at(b.s+5).curve)<.10;
   const target=s('magnet')&&race.balls.filter(a=>a.status==='active'&&(a.routeId??null)===(b.routeId??null)&&a.s>b.s&&a.s-b.s<18).sort((a,c)=>a.s-c.s)[0];
   const magnet=target?s('magnet')*clamp((target.s-b.s)*.45,1,5):0;
   const phantom=s('phantomSpeed');
   const strength=s('progressiveTurbo'),gap=strength?Math.max(0,...race.balls.filter(a=>a.status==='active').map(a=>a.s-b.s)):0;
   const progressive=strength*(3+8*clamp(gap/75,0,1));
   const boost=progressive+phantom*9+s('turbo')*4.3+s('superturbo')*8+s('super')*5+s('light')*1.5+magnet;
   b.v+=dt*boost*(safe?1:.3);
   // Keep the floor and side walls physical; the phase only bypasses
   // solid obstacle collisions and other balls. Stabilise on bends.
   if(phantom){b.vx+=clamp(-b.x*.6,-2,2)*dt;b.vx*=Math.exp(-dt*1.5);}

   if(target&&safe)b.vx+=clamp((target.x-b.x)*.55,-1,1)*dt;

  }
  const slow=Math.max(s('shock')*.58,s('wave')*.40,s('mine')*.64,s('vortex')*.55,s('time')*.42,s('brakeOrb')*.57,s('twister')*.52,s('missile')*.63,s('leaderHunter')*.70,s('triple')*.48,s('smoke')*.44,s('rearShock')*.49);
  if(s('smoke'))b.vx+=Math.sin(time*5+b.id)*dt*1.7*s('smoke');
  if(s('twister'))b.vx+=Math.sin(time*12+b.id)*dt*3*s('twister');
  if(slow)b.v+=(Math.max(2.2,b.v*(1-slow))-b.v)*Math.min(1,dt*3.5);
  if(s('freeze')){b.v=Math.max(0,Math.min(b.v,.18));b.vx*=Math.exp(-dt*10)}
  return s('freeze')?.22: s('phantomSpeed')?28:s('superturbo')||s('super')||s('progressiveTurbo')?26:23;
 }
}

// Shared by the replay recorder and the TV frame buffer; no simulation or
// effect application on receivers. The projectile identifiers are race-local.
export function interpolateBattle(a,b,k){
 if(!a||!b)return k<.5?a:b;
 const view=k<.5?a:b,old=new Map((a.projectiles||[]).map(p=>[p.uid,p])),now=new Map((b.projectiles||[]).map(p=>[p.uid,p]));
 const projectiles=(view.projectiles||[]).map(p=>{
  const x=old.get(p.uid),y=now.get(p.uid);if(!x||!y||x.routeId!==y.routeId||x.travel===0&&y.travel>0&&Math.hypot(y.s-x.s,y.x-x.x)>5)return p;
  return {...p,s:x.s+(y.s-x.s)*k,x:x.x+(y.x-x.x)*k,h:x.h+(y.h-x.h)*k,travel:x.travel+(y.travel-x.travel)*k};
 });
 return {...view,projectiles};
}
