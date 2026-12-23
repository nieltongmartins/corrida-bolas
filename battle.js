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
 super:{name:'Superesfera',icon:'★',group:3,color:'#f4f3ff',duration:3,strength:1,weight:2}
});
const personalities=['Agressiva','Defensiva','Velocista','Estrategista','Oportunista','Equilibrada'];
const number=(v,def,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?clamp(Number(v),min,max):def;
export function battleSettings(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const powers=Object.fromEntries(Object.entries(POWERS).map(([id,p])=>{
  const v=raw.powers?.[id];return [id,{enabled:v?.enabled!==false,duration:number(v?.duration,p.duration,.3,id==='freeze'?1.5:12),strength:number(v?.strength,1,.5,1.5),weight:number(v?.weight,p.weight,0,30)}];
 }));
 return {enabled:raw.enabled===true,rows:Math.round(number(raw.rows,5,1,24)),automatic:raw.automatic!==false,respawn:number(raw.respawn,5,1,30),cooldown:number(raw.cooldown,3,1,10),balanced:raw.balanced!==false,strategy:number(raw.strategy,.75,0,1),visual:raw.visual!==false,sound:raw.sound===true,powers};
}
export function capsuleIssue(t,s,others=[]){
 for(const d of [-1.5,0,1.5]){
  const p=t.at(s+d);
  if(s+d<14||s+d>t.length-24)return 'Muito perto da largada/grid.';
  if(p.lift||p.escape||t.tunnelAt(s+d))return 'Sobre esteira, escape ou túnel.';
  if(Math.abs(p.curve)>.10||p.width<6.1)return 'Escolha um trecho mais reto e largo.';
 }
 if(others.some(o=>Math.abs(o.s-s)<(o.span??1.5)+2.2))return 'Muito perto de outro elemento.';
 return '';
}
export function capsuleRows(t,count){
 const rows=[],fixed=t.config.features?.filter(f=>f.type==='capsule')||[];
 const add=s=>{if(capsuleIssue(t,s,[...t.obstacles,...rows]))return false;rows.push({s,span:1.5});return true};
 for(const f of fixed)add(f.start*t.length);
 const requested=Math.max(count,rows.length);
 for(let i=0;i<count&&rows.length<requested;i++){
  const target=t.length*(.08+.74*(i+.5)/count);
  for(let d=0;d<t.length&&!rows.some(r=>r.slot===i);d+=Math.max(1,t.ds)) {
   let found=false;
   for(const sign of d===0?[1]:[1,-1])if(add(target+sign*d)){rows.at(-1).slot=i;found=true;break}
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
const effectStrength=(b,time,key)=>active(b,time,key)?b.battle.effects[key].strength:0;
function stats(){return {collected:0,used:0,hits:0,received:0,defended:0,passes:0,lost:0}}
export class MarbleBattle{
 constructor(race,settings){
  this.settings=settings;this.capsules=capsuleRows(race.track,settings.automatic?settings.rows:0);this.traps=[];this.nextDecision=0;this.random=seeded(race.seed);
  this.previousProgress=new Map();
  for(const b of race.balls)b.battle={inventory:[],effects:{},immuneUntil:0,nextUse:0,baseMass:b.mass,personality:personalities[Math.floor(this.random()*personalities.length)],stats:stats(),last:'Aguardando cápsula'};
 }
 drawPower(rank,count){
  const groups=this.settings.balanced?(rank/count<=.25?[20,25,50,5]:rank/count>.68?[45,25,10,20]:[35,35,20,10]):[25,25,25,25];
  const groupWeight=groups.map((_,i)=>Object.entries(POWERS).reduce((sum,[id,p])=>sum+(p.group===i&&this.settings.powers[id].enabled?this.settings.powers[id].weight:0),0));
  const pool=Object.entries(POWERS).map(([id,p])=>[id,this.settings.powers[id].enabled&&groupWeight[p.group]?groups[p.group]*this.settings.powers[id].weight/groupWeight[p.group]:0]);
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
  const id=this.drawPower(race.standings().indexOf(b)+1,race.balls.length);if(!id)return;
  b.battle.inventory.push(id);b.battle.stats.collected++;c.readyAt=race.time+this.settings.respawn;b.battle.last='Coletou '+POWERS[id].name;
  race.emit('power',b.name+' coletou '+POWERS[id].name,b,{powerId:id,action:'collect'});
 }
 apply(b,key,time,duration,strength){b.battle.effects[key]={until:time+duration,strength};}
 hit(race,source,target,key,duration,strength,reflectable=true){
  if(!target?.battle||target.status!=='active'||target===source)return false;
  const time=race.time,st=target.battle;
  if(active(target,time,'super')||active(target,time,'shield')||active(target,time,'reflect')){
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
  return {ahead,behind,rivals,close,safe,threat,finish:b.laps>=race.laps-1&&mod(b.s,t.length)>t.length-60};
 }
 score(b,id,c,time){
  if(active(b,time,'freeze')||active(b,time,id))return -1;
  let n=0;const forward=c.ahead[0],backward=c.behind[0];
  switch(id){
   case 'turbo':case 'superturbo':case 'light': n=c.safe?(c.finish?.99:forward?.93:.78):0;break;
   case 'magnet': n=c.safe&&forward&&forward.s-b.s>2?.92:0;break;
   case 'freeze':case 'shock': n=forward&&forward.s-b.s<12&&forward.battle.immuneUntil<=time?.91:0;break;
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
  const {duration,strength}=p,forward=c.ahead[0];
  if(id==='freeze'||id==='shock'){if(!forward||forward.s-b.s>=12)return false;this.hit(race,b,forward,id,duration,strength)}
  else if(id==='wave'||id==='time'){const targets=id==='wave'?c.close:c.rivals.filter(a=>Math.abs(a.s-b.s)<10);if(!targets.length)return false;for(const a of targets)this.hit(race,b,a,id,duration,strength)}
  else if(id==='mine'||id==='vortex'){
   this.traps.push({id,owner:b.id,routeId:b.routeId??null,s:b.s-1.6,x:b.x,readyAt:time+.25,until:time+9,duration,strength,hitIds:[]});if(this.traps.length>44)this.traps.shift();
  }else this.apply(b,id,time,duration,strength);
  st.inventory.splice(i,1);st.stats.used++;st.nextUse=time+this.settings.cooldown;st.last='Usou '+POWERS[id].name;
  race.emit('power',b.name+' ativou '+POWERS[id].name,b,{powerId:id,action:'use'});return true;
 }
 update(race,dt){
  const time=race.time,group=race.balls.filter(b=>b.status==='active'),decide=time>=this.nextDecision;
  if(decide)this.nextDecision=time+.18;
  for(const b of race.balls){
   const st=b.battle;if(!st)continue;
   for(const [key,e] of Object.entries(st.effects))if(e.until<=time){
    delete st.effects[key];if(key==='freeze'&&b.status==='active'){b.v=Math.max(b.v,st.resumeSpeed||3);delete st.resumeSpeed}
   }
   b.mass=st.baseMass*(1-.29*effectStrength(b,time,'light')+.65*effectStrength(b,time,'heavy')+.25*effectStrength(b,time,'super'));
   if(b.status!=='active'){st.effects={};b.mass=st.baseMass;continue}
   if(['freeze','shock','wave','mine','vortex','time'].some(k=>active(b,time,k))&&st.immuneUntil>time)st.stats.lost+=dt;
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
   for(const b of group)if(['turbo','superturbo','super','magnet','ghost','light'].some(k=>active(b,time,k))){
    const prev=this.previousProgress.get(b.id);if(prev===undefined)continue;
    for(const a of group)if(a!==b&&this.previousProgress.get(a.id)>prev&&b.s>a.s&&b.s-a.s<10)b.battle.stats.passes++;
   }
   this.previousProgress=new Map(group.map(b=>[b.id,b.s]));
  }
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
 motion(race,b,dt){
  const time=race.time,t=race.track,p=t.at(b.s);
  const s=k=>effectStrength(b,time,k);
  if(!p.lift&&!p.escape&&!b.air){
   const safe=Math.abs(p.curve)<.09&&Math.abs(t.at(b.s+5).curve)<.10;
   const target=s('magnet')&&race.balls.filter(a=>a.status==='active'&&(a.routeId??null)===(b.routeId??null)&&a.s>b.s&&a.s-b.s<18).sort((a,c)=>a.s-c.s)[0];
   const magnet=target?s('magnet')*clamp((target.s-b.s)*.45,1,5):0;
   const boost=s('turbo')*4.3+s('superturbo')*8+s('super')*5+s('light')*1.5+magnet;
   b.v+=dt*boost*(safe?1:.3);
   if(target&&safe)b.vx+=clamp((target.x-b.x)*.55,-1,1)*dt;

  }
  const slow=Math.max(s('shock')*.58,s('wave')*.40,s('mine')*.64,s('vortex')*.55,s('time')*.42);
  if(slow)b.v+=(Math.max(2.2,b.v*(1-slow))-b.v)*Math.min(1,dt*3.5);
  if(s('freeze')){b.v=Math.max(0,Math.min(b.v,.18));b.vx*=Math.exp(-dt*10)}
  return s('freeze')?.22: s('superturbo')||s('super')?26:23;
 }
}
