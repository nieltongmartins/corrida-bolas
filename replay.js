import {interpolateBattle} from './battle.js';
// Replays de estados imutáveis. A reprodução nunca chama Race.step nem escreve nas esferas.
const SAMPLE=1/24,HISTORY=16,CLIP=4.4;
export const MAX_HIGHLIGHTS=96,MAX_FLAG_CLIPS=120;
const PRE=2.6,POST=2.6,PACK_GAP=1.7,PACK_SPAN=6,ARRIVAL_GAP=2.6,ARRIVAL_SPAN=10;
const lerp=(a,b,t)=>a+(b-a)*t;
const battleSnapshot=race=>race.battle?{settings:{visual:race.battle.settings.visual,reveal:race.battle.settings.reveal},capsules:race.battle.capsules.map(c=>({...c})),traps:race.battle.traps.map(({hitIds,...tr})=>({...tr})),projectiles:(race.battle.projectiles||[]).map(({hitIds,...pr})=>({...pr})),bursts:(race.battle.bursts||[]).map(p=>({...p})),discardPool:[...(race.battle.discardPool||[])],drops:(race.battle.drops||[]).map(p=>({...p})),portals:(race.battle.portals||[]).map(p=>({...p}))}:null;
const snapshot=(race)=>({time:race.time,soundEvents:(race.soundEvents||[]).filter(e=>e.time>=race.time-.55).slice(-32),battle:battleSnapshot(race),order:race.standings().map(b=>b.id),balls:race.balls.map(b=>({
 battle:b.battle?{inventory:b.battle.inventory.slice(),effects:Object.fromEntries(Object.entries(b.battle.effects).map(([k,e])=>[k,{...e}])),personality:b.battle.personality,last:b.battle.last}:null,
 id:b.id,name:b.name,color:b.color,extra:b.extra?.slice(),routeId:b.routeId??null,powerWarp:b.powerWarp||0,s:b.s,x:b.x,h:b.h||0,air:b.air,v:b.v,vx:b.vx,q:[...b.q],
 fallPos:b.fallPos?.slice(),retireReason:b.retireReason,status:b.status,laps:b.laps,lapStart:b.lapStart,finish:b.finish,best:b.best,last:b.last,lapSplits:b.lapSplits?.slice(),lapDelta:b.lapDelta?.slice(),lastLapSplits:b.lastLapSplits?.slice(),lastLapDelta:b.lastLapDelta?.slice(),stranded:b.stranded,eliminatedLap:b.eliminatedLap,finishReason:b.finishReason,finishMotion:b.finishMotion?{...b.finishMotion,q:b.finishMotion.q.slice()}:null
}))});
const copyMotion=m=>m?{...m,q:m.q.slice()}:null;
export function interpolate(a,b,t){
 if(!b||a===b)return {...a,time:t,order:a.order.slice(),balls:a.balls.map(x=>({...x,q:x.q.slice(),extra:x.extra?.slice(),fallPos:x.fallPos?.slice(),finishMotion:copyMotion(x.finishMotion)}))};
 const k=Math.max(0,Math.min(1,(t-a.time)/(b.time-a.time||1)));
 return {time:t,soundEvents:a.soundEvents||[],battle:interpolateBattle(a.battle,b.battle,k),order:(k<.5?a.order:b.order).slice(),balls:a.balls.map(x=>{
  const y=b.balls.find(p=>p.id===x.id);if(!y)return x;if(x.routeId!==y.routeId||x.powerWarp!==y.powerWarp)return k<.5?x:y;
  const q=x.q.map((v,i)=>lerp(v,y.q[i]*(x.q.reduce((sum,n,j)=>sum+n*y.q[j],0)<0?-1:1),k)),l=Math.hypot(...q)||1;
  return {...(k<.5?x:y),finishMotion:copyMotion((k<.5?x:y).finishMotion),extra:(k<.5?x:y).extra?.slice(),fallPos:(k<.5?x:y).fallPos?.slice(),s:lerp(x.s,y.s,k),x:lerp(x.x,y.x,k),h:lerp(x.h,y.h,k),...(x.fallPos&&y.fallPos?{fallPos:x.fallPos.map((v,i)=>lerp(v,y.fallPos[i],k))}:{}),v:lerp(x.v,y.v,k),vx:lerp(x.vx||0,y.vx||0,k),q:q.map(v=>v/l)};
 })};
}
// Coleção independente do replay ao vivo: detecta cruzamentos de posição em todo o
// pelotão, só confirma após separação sustentada, e mantém clipes de memória limitada.
export class HighlightArchive{
 constructor(limit=MAX_HIGHLIGHTS){this.limit=limit;this.reset()}
 reset(){this.clips=[];this.previous=null;this.candidates=new Map();this.recent=new Map();this.queue=[];this.confirmed=0;this.serial=0;this.finishSeen=new Set();this.discarded=0}
 add(clip){
  if(clip.frames.length<2)return;
  const stored={...clip,key:clip.key||'highlight-'+(++this.serial)};this.clips.push(stored);
  if(this.clips.length>this.limit){
   const counts=new Map();
   for(const c of this.clips)for(const id of c.ids)counts.set(id,(counts.get(id)||0)+1);
   // Proteger vitória e lances únicos de participantes antes de repetir disputas.
   const value=c=>(c.type==='finish'?100:c.priority*4)+Math.max(...c.ids.map(id=>counts.get(id)===1?25:5/counts.get(id)));
   let weakest=0;for(let i=1;i<this.clips.length;i++)if(value(this.clips[i])<value(this.clips[weakest]))weakest=i;
   this.clips.splice(weakest,1);this.discarded++;
  }
  this.clips.sort((a,b)=>a.time-b.time||b.priority-a.priority);return this.clips.includes(stored)?stored:null;
 }
 select(driver=0,type='all'){
  return this.clips.filter(c=>(!driver||c.ids.includes(Number(driver)))&&(type==='all'||(type==='overtake'?c.type==='overtake':c.type===type)));
 }
 queuePass(c,byId){
  const close=g=>g.type==='overtake'&&g.lap===c.lap&&c.time-g.lastTime<=PACK_GAP&&c.time-g.time<=PACK_SPAN&&
   (g.ids.some(id=>c.ids.includes(id))||g.ids.some(id=>c.ids.some(other=>Math.abs((byId.get(id)?.s??Infinity)-(byId.get(other)?.s??-Infinity))<=8)));
  const group=this.queue.find(close);
  if(!group){this.queue.push({...c,lastTime:c.time,passes:1});return}
  group.ids=[...new Set([...group.ids,...c.ids])];group.lastTime=Math.max(group.lastTime,c.time);group.time=Math.min(group.time,c.time);
  group.position=Math.min(group.position,c.position);group.priority=Math.max(group.priority,c.priority);group.passes++;
  group.label='Disputa pela P'+group.position+' · '+group.passes+' ultrapassagens';
 }
 queueArrival(b,laps,finishLine){
  const t=b.finish,group=this.queue.find(g=>g.type==='finish'&&g.finishLine===finishLine&&t-g.lastTime<=ARRIVAL_GAP&&t-g.time<=ARRIVAL_SPAN);
  if(group){group.ids.push(b.id);group.lastTime=Math.max(group.lastTime,t);group.label='Chegada · '+group.ids.length+' esferas';return}
  this.queue.push({type:'finish',ids:[b.id],time:t,lastTime:t,lap:b.laps||laps,finishLine,position:1,priority:6,label:'Chegada · '+b.name});
 }
 observe(frame,events,history,laps,finished=false,track=null){
  const byId=new Map(frame.balls.map(b=>[b.id,b])),ranks=new Map(frame.order.map((id,i)=>[id,i+1])),previous=this.previous,ready=[];
  if(previous){
   const old=new Map(previous.balls.map(b=>[b.id,b])),oldRanks=new Map(previous.order.map((id,i)=>[id,i+1]));
   const active=frame.balls.filter(b=>b.status==='active'&&old.get(b.id)?.status==='active');
   // Observe every active pair. Discard positional changes due to retirement, arrival
   // or grid ordering; a physical pass must cross at a small longitudinal separation.
   if(frame.time>=.5)for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
    let a=active[i],b=active[j],pa=old.get(a.id),pb=old.get(b.id);
    if((oldRanks.get(a.id)<oldRanks.get(b.id))===(ranks.get(a.id)<ranks.get(b.id)))continue;
    if(Math.abs(pa.s-pb.s)>4||Math.abs(a.s-b.s)>4)continue;
    if(ranks.get(a.id)>ranks.get(b.id)){[a,b]=[b,a];[pa,pb]=[pb,pa]}
    if(a.s<b.s)continue;
    const key=[a.id,b.id].sort((x,y)=>x-y).join(':');
    if(this.candidates.has(key)){this.candidates.delete(key);continue}
    const before=pb.s-pa.s,after=a.s-b.s,time=previous.time+(frame.time-previous.time)*Math.max(0,Math.min(1,before/(before+after||1)));
    const position=ranks.get(a.id),from=oldRanks.get(a.id);
    this.candidates.set(key,{type:'overtake',ids:[a.id,b.id],time,since:frame.time,lap:Math.min(laps,(a.laps||0)+1),from,position,priority:position===1?5:position<=3?4:3,label:position===1?'Mudança de liderança':'Ultrapassagem pela P'+position});
   }
   for(const [key,c] of this.candidates){
    const [a,b]=c.ids.map(id=>byId.get(id));
    if(a?.status!=='active'||b?.status!=='active'||a.s<b.s||frame.time-c.since>1.8){this.candidates.delete(key);continue}
    if(frame.time-c.since<.45||a.s-b.s<.38)continue;
    this.candidates.delete(key);
    this.confirmed++;
    // Rapid reversals still count, but don't create nearly identical archive clips.
    if(frame.time-(this.recent.get(key)??-Infinity)<3.2)continue;
    this.recent.set(key,frame.time);this.queuePass(c,byId);
   }
  }
  this.previous=frame;
  // Every official crossing gets one archive entry, grouped when arrivals
  // share the shot. Wide gaps start another clip (no minutes of empty track).
  for(const b of frame.balls.filter(b=>b.status==='finished'&&Number.isFinite(b.finish)&&(!b.finishReason||track&&b.laps>0&&Math.abs(b.s-b.laps*track.length)<.35)&&!this.finishSeen.has(b.id)).sort((a,b)=>a.finish-b.finish||a.id-b.id)){
   // Real sensor crossing; tests/imported snapshots may omit sensor metadata.
   this.finishSeen.add(b.id);this.queueArrival(b,laps,track?0:null);
  }
  const pending=[];
  for(const c of this.queue){
   const last=c.lastTime??c.time,post=c.type==='finish'?ARRIVAL_GAP:POST;
   if(!finished&&frame.time<last+post){pending.push(c);continue}
   let frames=history.filter(f=>f.time>=c.time-PRE-.05&&f.time<=last+post+.05);
   if(finished&&c.type==='finish'&&frame.balls.some(b=>c.ids.includes(b.id)&&b.finishMotion&&frame.time-b.finishMotion.at<post)){
    // A short presentation-only tail after the final official sensor. No new
    // simulation step, lap, collision or race time is invented.
    const tailEnd=Math.max(frame.time,last+post);
    if(tailEnd>frame.time+.02)frames=[...frames,{...frame,time:tailEnd,soundEvents:[]}];
   }
   if(frames.length<2)continue;
   const compact=frames.filter((f,i)=>i%2===0||i===frames.length-1);
   const stored=this.add({...c,frames:compact,end:compact.at(-1).time});if(stored)ready.push(stored);
  }
  this.queue=pending;
  if(finished)this.candidates.clear();
  return ready;
 }
}
export class ReplayDirector{
 constructor(){this.playCount=0;this.reset()}
 reset(race=null){
  this.film?.reset();this.race=race;this.serial=race?.serial;this.frames=[];this.next=0;this.seen=0;this.pending=null;this.playing=null;
  this.latest=null;this.photo=null;this.flagClips=new Map();this.flagPending=new Map();this.flagSeen=0;this.incidentClips=[];this.incidentPending=new Map();this.lastTrigger=-Infinity;this.highlights=new HighlightArchive();
 }
 sync(race){if(this.race!==race||this.serial!==race.serial)this.reset(race)}
 capture(race){
  this.sync(race);
  if(race.mode!=='race'||!['running','finished'].includes(race.state)||(race.state!=='finished'&&race.time+1e-8<this.next))return;
  if(this.frames.at(-1)?.time===race.time)return;
  this.next=race.time+SAMPLE-1e-7;
  const frame=snapshot(race);this.frames.push(frame);
  while(this.frames.length>1&&this.frames[0].time<race.time-HISTORY)this.frames.shift();
  for(const inc of race.incidents||[]){
   if(this.incidentClips.some(c=>c.incidentId===inc.id))continue;
   if(!this.incidentPending.has(inc.id)){
    this.incidentPending.set(inc.id,{frames:this.frames.filter(f=>f.time>=inc.time-2.8),last:frame.time});
   }
   const pending=this.incidentPending.get(inc.id);
   if(frame.time>pending.last+1e-6){pending.frames.push(frame);pending.last=frame.time}
   if(inc.end!==null&&(race.time>=inc.end+.65||race.state==='finished')){
    const clip={type:'incident',incidentId:inc.id,label:inc.name+' · '+inc.reason,ids:[inc.id],time:inc.time,frames:pending.frames.slice(),end:pending.frames.at(-1).time,priority:4,kind:inc.kind};
    this.incidentClips.push(clip);this.incidentPending.delete(inc.id);
    this.highlights.add({...clip,lap:Math.min(race.laps,((clip.frames.find(f=>f.time>=inc.time)?.balls.find(b=>b.id===inc.id)?.laps)||0)+1),frames:clip.frames.filter((f,i)=>i%2===0||i===clip.frames.length-1)});
    if(race.time-this.lastTrigger>14){this.latest=clip;this.lastTrigger=race.time}
   }
  }
  // Arquivo de bandeiras separado dos melhores momentos: impactos, escapadas e
  // quedas podem ser consultados mesmo quando o replay automático estiver desligado.
  const flags=race.yellowFlags||[];
  while(this.flagSeen<flags.length){
   const flag=flags[this.flagSeen++];this.flagPending.set(flag.id,flag);
  }
  for(const [id,flag] of this.flagPending){
   if(race.state!=='finished'&&race.time<flag.time+2.1)continue;
   const frames=this.frames.filter(f=>f.time>=flag.time-PRE-.05&&f.time<=flag.time+2.1+.05);
   if(frames.length>=2){
    const compact=frames.filter((f,i)=>i%2===0||i===frames.length-1);
    this.flagClips.set(id,{type:'flag',key:'flag:'+id,flagId:id,label:'Amarela S'+flag.sector+' · '+flag.name+' · '+flag.reason,ids:[flag.driverId],time:flag.time,lap:flag.lap,end:compact.at(-1).time,frames:compact,priority:4});
    if(this.flagClips.size>MAX_FLAG_CLIPS)this.flagClips.delete(this.flagClips.keys().next().value);
   }
   this.flagPending.delete(id);
  }
  const order=race.standings(),newEvents=race.events.filter(e=>e.seq>this.seen);
  if(newEvents.length)this.seen=Math.max(this.seen,...newEvents.map(e=>e.seq));
  const ready=this.highlights.observe(frame,newEvents,this.frames,race.laps,race.state==='finished',race.track);
  this.film?.record(frame,race,ready);
  race.overtakes=this.highlights.confirmed;
  const arrivals=ready.filter(c=>c.type==='finish'),pass=ready.filter(c=>c.type==='overtake').sort((a,b)=>a.position-b.position)[0];
  // The archive and the live replay are the same clip, not duplicate recordings.
  const live=arrivals.at(-1)||(race.time-this.lastTrigger>=14?pass:null);
  if(live){this.latest=live;this.lastTrigger=race.time;this.pending=null}
  if(race.time>2.5){
   for(const e of newEvents){
    if(e.kind==='impact'&&e.power>5.4&&e.id&&!this.highlights.queue.some(c=>c.type==='overtake'&&c.ids.includes(e.id))&&!live)
     this.offer({type:'impact',label:'Impacto · '+(order.find(b=>b.id===e.id)?.name||''),ids:[e.id],time:e.time,priority:2},race.time);
    if(e.kind==='finish'&&e.id&&race.finishOrder.length>=2){
     const a=order[0],b=order[1];
     if(e.id===b.id&&!a.finishReason&&!b.finishReason&&a.laps===b.laps&&Number.isFinite(a.finish)&&Number.isFinite(b.finish)&&b.finish-a.finish<=.45){
      const closest=this.frames.reduce((best,f)=>Math.abs(f.time-a.finish)<Math.abs(best.time-a.finish)?f:best,this.frames[0]);
      this.photo={frame:closest,ids:[a.id,b.id]};
     }
    }
   }
  }
  if(this.pending&&this.highlights.queue.some(c=>c.type==='overtake'&&c.ids.some(id=>this.pending.ids.includes(id))&&Math.abs(c.time-this.pending.time)<3))this.pending=null;
  if(this.pending&&(race.time>=this.pending.time+.75||race.state==='finished')){
   const event=this.pending,start=Math.max(this.frames[0].time,event.time-3.6);
   const frames=this.frames.filter(f=>f.time>=start-.06);
   if(frames.length>=2){this.latest={...event,frames:[...frames],end:frames.at(-1).time};this.lastTrigger=race.time}
   this.pending=null;
  }
 }
 offer(event,now){
  if(now-this.lastTrigger<14&&event.priority<5)return;
  if(event.time<2||this.frames.length<12)return;
  if(!this.pending||event.priority>this.pending.priority)this.pending=event;
 }
 canAuto(){return !!(this.latest&&!this.latest.shown&&this.race.time-this.latest.end<=3)}
 start(auto=false){
  if(this.playing)return false;
  let clip=this.latest;
  if(!clip&&!auto&&this.frames.length>10){
   const end=this.frames.at(-1).time,frames=this.frames.filter(f=>f.time>=end-CLIP),leader=frames.at(-1).order[0];
   clip={type:'recent',label:'Últimos segundos',ids:[leader],frames,end};
  }
  if(!clip||clip.frames.length<2)return false;
  if(auto&&clip.shown)return false;
  clip.shown=true;this.playing={clip,playId:++this.playCount,cursor:clip.frames[0].time,elapsed:0,index:0};return true;
 }
 flagClip(flag){
  const incident=this.incidentClips.find(c=>c.incidentId===flag.driverId&&Math.abs(c.time-flag.time)<.5);
  return incident||this.flagClips.get(flag.id);
 }
 // Reprodução curta de um lance já arquivado, sem iniciar o modo pós-prova.
 startArchived(clip){
  if(!this.highlights.clips.includes(clip)&&clip!==this.latest&&!this.incidentClips.includes(clip))return false;
  if(clip.frames.length<2)return false;
  clip.shown=true;this.playing={clip,playId:++this.playCount,cursor:clip.frames[0].time,elapsed:0,index:0};return true;
 }
 startFlag(flag){
  const clip=this.flagClip(flag);
  if(!clip||clip.frames.length<2)return false;
  this.playing={clip,playId:++this.playCount,cursor:clip.frames[0].time,elapsed:0,index:0};return true;
 }
 startIncident(id){
  const clip=this.incidentClips.find(c=>c.incidentId===id);
  if(!clip||clip.frames.length<2)return false;
  clip.shown=true;this.playing={clip,playId:++this.playCount,cursor:clip.frames[0].time,elapsed:0,index:0};return true;
 }
 startHighlight(clip,speed=1){
  if(!this.highlights.clips.includes(clip)||clip.frames.length<2)return false;
  this.playing={clip,playId:++this.playCount,cursor:clip.frames[0].time,elapsed:0,index:0,review:true,speed,paused:false,ended:false,autoEnd:false};return true;
 }
 seekHighlight(fraction){
  const p=this.playing;if(!p?.review)return;
  p.cursor=lerp(p.clip.frames[0].time,p.clip.end,Math.max(0,Math.min(1,fraction)));p.index=0;p.ended=p.cursor>=p.clip.end;p.paused=true;p.autoEnd=false;
 }
 photoView(live){
  if(!this.photo)return null;
  const {frame:f,ids}=this.photo;
  return {serial:live.serial,mode:'race',state:'running',time:f.time,laps:live.laps,battle:f.battle,balls:f.balls,soundEvents:f.soundEvents||[],
   standings:()=>f.order.map(id=>f.balls.find(b=>b.id===id)).filter(Boolean),
   replayPlan:{kind:'replay',ids,positions:[1,2],finishLine:0,shot:2,key:'photo-finish'}};
 }
 stop(){this.playing=null}
 tick(dt,live){
  const p=this.playing;if(!p)return null;
  const delta=Math.min(.25,Math.max(0,dt));
  if(p.review){
   if(!p.paused){p.cursor=Math.min(p.clip.end,p.cursor+delta*p.speed);if(p.cursor>=p.clip.end){p.ended=true;p.paused=true;p.autoEnd=true}}
  }else{
   p.elapsed+=delta;p.cursor=Math.min(p.clip.end,p.cursor+dt*.76);
   if(p.elapsed>Math.max(p.clip.type==='incident'?18:7,(p.clip.end-p.clip.frames[0].time)/.76+.5)||p.cursor>=p.clip.end&&p.elapsed>1.1){this.stop();return null}
  }
  const frames=p.clip.frames;
  while(p.index+1<frames.length&&frames[p.index+1].time<=p.cursor)p.index++;
  const f=interpolate(frames[p.index],frames[p.index+1],p.cursor),ids=p.clip.ids;
  return {serial:live.serial,mode:live.mode,state:'running',time:f.time,laps:live.laps,battle:f.battle,balls:f.balls,soundEvents:f.soundEvents||[],audioPaused:!!p.paused,
   standings:()=>f.order.map(id=>f.balls.find(b=>b.id===id)).filter(Boolean),
   replayPlan:{kind:'replay',ids,positions:ids.map(id=>f.order.indexOf(id)+1),finishLine:p.clip.finishLine,shot:p.clip.type==='finish'?2:0,key:'replay:'+p.playId}};
 }
}
