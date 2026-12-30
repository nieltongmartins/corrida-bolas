import {trackForBall} from './routes.js';
// Marble Battle: regras originais, sem dependência de rede; todos os tempos são simulados.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mod=(n,d)=>((n%d)+d)%d;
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
 super:{name:'Superesfera',icon:'★',group:3,color:'#f4f3ff',duration:3,strength:1,weight:2}
});
const personalities=['Agressiva','Defensiva','Velocista','Estrategista','Oportunista','Equilibrada'];
const number=(v,def,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?clamp(Number(v),min,max):def;
export function battleSettings(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const powers=Object.fromEntries(Object.entries(POWERS).map(([id,p])=>{
  const v=raw.powers?.[id];return [id,{enabled:v?.enabled!==false,duration:number(v?.duration,p.duration,.3,id==='freeze'?1.5:12),strength:number(v?.strength,1,.5,1.5),weight:number(v?.weight,p.weight,0,30)}];
 }));
 return {enabled:raw.enabled===true,rows:Math.round(number(raw.rows,5,0,24)),distribution:raw.distribution==='uniform'?'uniform':'random',layoutSeed:Math.round(number(raw.layoutSeed,0,0,2147483646)),automatic:raw.automatic!==false,respawn:number(raw.respawn,5,1,30),cooldown:number(raw.cooldown,3,1,10),balanced:raw.balanced!==false,strategy:number(raw.strategy,.75,0,1),visual:raw.visual!==false,sound:raw.sound===true,powers};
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
const projectiles={freeze:{range:32,speed:32,radius:.9},shock:{range:42,speed:34,radius:1.05},twister:{range:48,speed:29,radius:2.3,multi:3},brakeOrb:{range:36,speed:33,radius:1.1}};
const attackIds=['freeze','shock','wave','mine','vortex','time','twister','brakeOrb'];
const effectStrength=(b,time,key)=>active(b,time,key)?b.battle.effects[key].strength:0;
function stats(){return {collected:0,used:0,hits:0,received:0,defended:0,passes:0,lost:0}}
export class MarbleBattle{
 constructor(race,settings){
  this.settings=settings;this.capsules=capsuleRows(race.track,settings.automatic?settings.rows:0,settings.distribution,(race.track.layoutSeed??race.seed)^settings.layoutSeed);this.traps=[];this.projectiles=[];this.bursts=[];this.projectileId=0;this.nextDecision=0;this.random=seeded(race.seed);
  this.previousProgress=new Map();
  for(const b of race.balls)b.battle={inventory:[],effects:{},immuneUntil:0,nextUse:0,baseMass:b.mass,personality:personalities[Math.floor(this.random()*personalities.length)],stats:stats(),last:'Aguardando cápsula'};
 }
 drawPower(rank,count,gap=0){
  // Rank measures relative position among the surviving racers; gap adds
  // extra help when the field is stretched. No item is guaranteed.
  const position=count>1?clamp((rank-1)/(count-1),0,1):0;
  const comeback=this.settings.balanced?clamp(position*.72+clamp(gap/65,0,1)*.45,0,1):0;
  const groups=this.settings.balanced?[20+25*comeback,25+5*comeback,49-39*comeback,6+21*comeback]:[25,25,25,25];
  const recovery=new Set(['turbo','superturbo','magnet','phantomSpeed','super']);
  const weighted=Object.entries(POWERS).map(([id,p])=>[id,p.group,this.settings.powers[id].enabled?this.settings.powers[id].weight*(this.settings.balanced&&recovery.has(id)?1+comeback*(id==='phantomSpeed'?4:1.8):1):0]);
  const totals=groups.map((_,i)=>weighted.reduce((sum,[,g,w])=>sum+(g===i?w:0),0));
  const pool=weighted.map(([id,g,w])=>[id,totals[g]?groups[g]*w/totals[g]:0]);
  let n=this.random()*pool.reduce((s,[,w])=>s+w,0);
  for(const [id,w] of pool)if(w>0&&(n-=w)<0)return id;
  return null;
 }
 collect(race,b,priorS,priorX=b.x){
  if(b.battle.inventory.length>=2||b.s<=priorS||b.status!=='active'||b.h>1.1)return;
  const L=race.track.length;
  if(b.s<0)return;
  const start=mod(priorS,L),advance=b.s-priorS;
  const eligible=this.capsules.filter(c=>c.readyAt<=race.time&&mod(c.s-start,L)<=advance+1e-6);
  const c=eligible.sort((a,c)=>Math.abs(a.x-b.x)-Math.abs(c.x-b.x)).find(c=>{
   const fraction=clamp(mod(c.s-start,L)/advance,0,1),x=priorX+(b.x-priorX)*fraction;
   return Math.abs(c.x-x)<=1.25;
  });
  if(!c)return;
  const running=race.standings().filter(a=>a.status==='active');const id=this.drawPower(running.indexOf(b)+1,running.length,Math.max(0,(running[0]?.s??b.s)-b.s));if(!id)return;
  b.battle.inventory.push(id);b.battle.stats.collected++;c.readyAt=race.time+this.settings.respawn;b.battle.last='Coletou '+POWERS[id].name;
  race.emit('power',b.name+' coletou '+POWERS[id].name,b,{powerId:id,action:'collect'});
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
  st.immuneUntil=time+duration+2.5;st.stats.received++;if(source?.battle)source.battle.stats.hits++;
  this.apply(target,key,time,duration,strength);
  if(key==='freeze')target.battle.resumeSpeed=Math.max(3,target.v*.78);
  if(key==='twister')target.vx=clamp(target.vx+(target.id%2?1:-1)*1.25*strength,-3,3);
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
  const targets=group.filter(a=>a!==b&&(a.routeId??null)===(b.routeId??null)&&a.s>b.s&&a.s-b.s<48&&Math.floor(a.s/race.track.length)<=Math.floor(b.s/race.track.length)+1&&Math.abs((a.h||0)-(b.h||0))<2).sort((a,c)=>a.s-c.s);
  const incoming=this.projectiles.some(p=>p.owner!==b.id&&p.routeId===(b.routeId??null)&&b.s>=p.s&&b.s-p.s<18);
  const obstacle=[0,3,6,10,15].some(d=>t.contactAt(b.s+d).length||t.obstacleAt(b.s+d)?.type==='brake');
  const gap=Math.max(0,...group.map(a=>a.s-b.s)),catchup=gap>12||group.filter(a=>a.s>b.s).length>=Math.max(1,group.length*.6);
  return {ahead,behind,rivals,close,safe,threat:threat||incoming,targets,obstacle,catchup,grounded:!b.air&&!p.lift&&!p.escape&&b.v>=0,finish:b.laps>=race.laps-1&&mod(b.s,t.length)>t.length-60};
 }
 score(b,id,c,time){
  if(active(b,time,'freeze')||active(b,time,id))return -1;
  let n=0;const forward=c.ahead[0],backward=c.behind[0];
  switch(id){
   case 'turbo':case 'superturbo':case 'light': n=c.safe?(c.finish?.99:forward?.93:.78):0;break;
   case 'magnet': n=c.safe&&forward&&forward.s-b.s>2?.92:0;break;
   case 'freeze':case 'shock':case 'brakeOrb':case 'twister': {
    const aim=(c.targets||c.ahead).find(a=>a.s-b.s<projectiles[id].range*.75&&a.battle.immuneUntil<=time);
    n=aim?(id==='twister'?.97:.93):0;break;
   }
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
 use(race,b,id,c){
  const st=b.battle,i=st.inventory.indexOf(id),p=this.settings.powers[id],time=race.time;if(i<0||!p||st.nextUse>time)return false;
  const {duration,strength}=p;
  if(projectiles[id]){
   const target=(c.targets||c.ahead).find(a=>a.status==='active'&&a.s>b.s&&a.s-b.s<projectiles[id].range*.78&&a.battle.immuneUntil<=time);
   if(!target)return false;
   if(this.projectiles.length>=64)return false;
   this.projectiles.push({uid:++this.projectileId,id,owner:b.id,target:target.id,launchS:b.s,routeId:b.routeId??null,s:b.s,x:b.x,h:Math.max(.12,b.h||0),speed:projectiles[id].speed,range:projectiles[id].range,travel:0,until:time+3.8,duration,strength,hitIds:[]});
   race.emit('power',b.name+' lançou '+POWERS[id].name+' em direção a '+target.name,b,{powerId:id,action:'launch',targetId:target.id});
  }
  else if(id==='wave'||id==='time'){const targets=id==='wave'?c.close:c.rivals.filter(a=>Math.abs(a.s-b.s)<10);if(!targets.length)return false;for(const a of targets)this.hit(race,b,a,id,duration,strength)}
  else if(id==='mine'||id==='vortex'){
   this.traps.push({id,owner:b.id,routeId:b.routeId??null,s:b.s-1.6,x:b.x,readyAt:time+.25,until:time+9,duration,strength,hitIds:[]});if(this.traps.length>44)this.traps.shift();
  }else {
   if(id==='phantomSpeed')for(const key of attackIds){delete st.effects[key]}
   this.apply(b,id,time,duration,strength);
  }
  st.inventory.splice(i,1);st.stats.used++;st.nextUse=time+this.settings.cooldown;st.last='Usou '+POWERS[id].name;
  race.emit('power',b.name+' ativou '+POWERS[id].name,b,{powerId:id,action:'use'});return true;
 }
 update(race,dt){
  const time=race.time,group=race.balls.filter(b=>b.status==='active'),decide=time>=this.nextDecision;
  if(decide)this.nextDecision=time+.18;
  for(const b of race.balls){
   const st=b.battle;if(!st)continue;
   for(const [key,e] of Object.entries(st.effects))if(e.until<=time){
    delete st.effects[key];if(key==='phantomSpeed')st.phaseExitUntil=time+.65;if(key==='freeze'&&b.status==='active'){b.v=Math.max(b.v,st.resumeSpeed||3);delete st.resumeSpeed}
   }
   b.mass=st.baseMass*(1-.29*effectStrength(b,time,'light')+.65*effectStrength(b,time,'heavy')+.25*effectStrength(b,time,'super'));
   if(b.status!=='active'){st.effects={};b.mass=st.baseMass;continue}
   if(attackIds.some(k=>active(b,time,k))&&st.immuneUntil>time)st.stats.lost+=dt;
  }
  // Preparação defensiva antes de ataques, sem dependência da ordem de largada.
  if(decide){
   const entries=group.filter(b=>b.battle.inventory.length&&b.battle.nextUse<=time).map(b=>{
    const c=this.context(race,b,group),best=b.battle.inventory.map(id=>({id,score:this.score(b,id,c,time)})).sort((a,c)=>c.score-a.score)[0];return {b,c,...best};
   }).sort((a,b)=>Number(POWERS[b.id].group===2)-Number(POWERS[a.id].group===2)||b.score-a.score||a.b.id-b.b.id);
   for(const {b,c,id,score} of entries){
    const threshold=.64+this.settings.strategy*.14+(b.battle.personality==='Estrategista'?.05:0)-(b.battle.inventory.length===2?.12:0);
    if(score>=threshold)this.use(race,b,id,c);else b.battle.last='Guardando poder para a melhor oportunidade';
   }
   for(const b of group)if(['turbo','superturbo','super','magnet','ghost','light','phantomSpeed'].some(k=>active(b,time,k))){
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
   if(p.until<=time)continue;
   const def=projectiles[p.id],owner=race.balls.find(a=>a.id===p.owner),road=trackForBall(race.track,p),old=p.s,oldX=p.x,oldH=p.h;
   if(!owner||owner.status!=='active'){p.until=time;continue}
   const valid=a=>a.id!==p.owner&&(a.routeId??null)===p.routeId&&a.s>p.launchS&&a.s>=old-.8&&!p.hitIds.includes(a.id);
   const aim=group.find(a=>a.id===p.target&&valid(a))||group.filter(valid).sort((a,b)=>a.s-b.s)[0];if(aim)p.target=aim.id;
   if(aim){p.x+=clamp(aim.x-p.x,-8*dt,8*dt);p.h+=clamp((aim.h||0)-p.h,-5*dt,5*dt)}
   const q=road.at(old),step=p.speed*dt/Math.max(.5,(1-q.curve*p.x)*(q.metric||1));
   p.s+=step;p.travel+=p.speed*dt;
   p.x=clamp(p.x,-road.widthAt(p.s)/2+.25,road.widthAt(p.s)/2-.25);
   // A projectile follows its own physical lane. It cannot jump between
   // overlaid paths or hit the same sphere on another lap.
   if(p.routeId!=null){const r=race.track.routeById.get(p.routeId),u=mod(p.s,L);if(!r||u<r.start||u>=r.end){p.until=time;continue}}
   const candidates=group.filter(a=>a.id!==p.owner&&(a.routeId??null)===p.routeId&&!p.hitIds.includes(a.id)&&a.s>p.launchS&&a.s>=old-def.radius&&a.s<=p.s+def.radius).sort((a,b)=>a.s-b.s);
   for(const a of candidates){
    const k=clamp((a.s-old)/(p.s-old||1),0,1),x=oldX+(p.x-oldX)*k,h=oldH+(p.h-oldH)*k;
    if(Math.hypot(a.s-(old+(p.s-old)*k),a.x-x,(a.h||0)-h)>def.radius)continue;
    p.hitIds.push(a.id);
    this.hit(race,owner,a,p.id,p.duration,p.strength);
    this.bursts.push({id:p.id,s:a.s,x:a.x,h:a.h||0,routeId:a.routeId??null,at:time,until:time+.65});
    if(this.bursts.length>48)this.bursts.shift();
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
   const boost=phantom*9+s('turbo')*4.3+s('superturbo')*8+s('super')*5+s('light')*1.5+magnet;
   b.v+=dt*boost*(safe?1:.3);
   // Keep the floor and side walls physical; the phase only bypasses
   // solid obstacle collisions and other balls. Stabilise on bends.
   if(phantom){b.vx+=clamp(-b.x*.6,-2,2)*dt;b.vx*=Math.exp(-dt*1.5);}

   if(target&&safe)b.vx+=clamp((target.x-b.x)*.55,-1,1)*dt;

  }
  const slow=Math.max(s('shock')*.58,s('wave')*.40,s('mine')*.64,s('vortex')*.55,s('time')*.42,s('brakeOrb')*.57,s('twister')*.52);
  if(s('twister'))b.vx+=Math.sin(time*12+b.id)*dt*3*s('twister');
  if(slow)b.v+=(Math.max(2.2,b.v*(1-slow))-b.v)*Math.min(1,dt*3.5);
  if(s('freeze')){b.v=Math.max(0,Math.min(b.v,.18));b.vx*=Math.exp(-dt*10)}
  return s('freeze')?.22: s('phantomSpeed')?28:s('superturbo')||s('super')?26:23;
 }
}

// Shared by the replay recorder and the TV frame buffer; no simulation or
// effect application on receivers. The projectile identifiers are race-local.
export function interpolateBattle(a,b,k){
 if(!a||!b)return k<.5?a:b;
 const view=k<.5?a:b,old=new Map((a.projectiles||[]).map(p=>[p.uid,p])),now=new Map((b.projectiles||[]).map(p=>[p.uid,p]));
 const projectiles=(view.projectiles||[]).map(p=>{
  const x=old.get(p.uid),y=now.get(p.uid);if(!x||!y||x.routeId!==y.routeId)return p;
  return {...p,s:x.s+(y.s-x.s)*k,x:x.x+(y.x-x.x)*k,h:x.h+(y.h-x.h)*k,travel:x.travel+(y.travel-x.travel)*k};
 });
 return {...view,projectiles};
}
