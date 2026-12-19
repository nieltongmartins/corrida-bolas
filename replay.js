// Replays de estados imutáveis. A reprodução nunca chama Race.step nem escreve nas esferas.
const SAMPLE=1/24,HISTORY=10,CLIP=4.4;
const lerp=(a,b,t)=>a+(b-a)*t;
const snapshot=(race)=>({time:race.time,order:race.standings().map(b=>b.id),balls:race.balls.map(b=>({
 id:b.id,name:b.name,color:b.color,extra:b.extra,s:b.s,x:b.x,h:b.h||0,air:b.air,v:b.v,vx:b.vx,q:[...b.q],
 fallPos:b.fallPos?.slice(),retireReason:b.retireReason,status:b.status,laps:b.laps,finish:b.finish,best:b.best,last:b.last
}))});
function interpolate(a,b,t){
 if(!b||a===b)return a;
 const k=Math.max(0,Math.min(1,(t-a.time)/(b.time-a.time||1)));
 return {time:t,order:k<.5?a.order:b.order,balls:a.balls.map(x=>{
  const y=b.balls.find(p=>p.id===x.id);if(!y)return x;
  const q=x.q.map((v,i)=>lerp(v,y.q[i]*(x.q.reduce((sum,n,j)=>sum+n*y.q[j],0)<0?-1:1),k)),l=Math.hypot(...q)||1;
  return {...(k<.5?x:y),s:lerp(x.s,y.s,k),x:lerp(x.x,y.x,k),h:lerp(x.h,y.h,k),...(x.fallPos&&y.fallPos?{fallPos:x.fallPos.map((v,i)=>lerp(v,y.fallPos[i],k))}:{}),v:lerp(x.v,y.v,k),q:q.map(v=>v/l)};
 })};
}
export class ReplayDirector{
 constructor(){this.reset()}
 reset(race=null){
  this.race=race;this.serial=race?.serial;this.frames=[];this.next=0;this.seen=0;this.pending=null;this.playing=null;
  this.latest=null;this.photo=null;this.incidentClips=[];this.incidentPending=new Map();this.lastTrigger=-Infinity;this.prior=[];this.pass=null;this.confirmed=0;
 }
 sync(race){if(this.race!==race||this.serial!==race.serial)this.reset(race)}
 capture(race){
  this.sync(race);
  if(race.mode!=='race'||!['running','finished'].includes(race.state)||(race.state!=='finished'&&race.time+1e-8<this.next))return;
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
    if(race.time-this.lastTrigger>14){this.latest=clip;this.lastTrigger=race.time}
   }
  }
  const order=race.standings(),newEvents=race.events.filter(e=>e.seq>this.seen);
  if(newEvents.length)this.seen=Math.max(this.seen,...newEvents.map(e=>e.seq));
  if(race.time>2.5){
   const pass=this.pass;
   if(pass){
    const a=order.find(b=>b.id===pass.ids[0]),b=order.find(b=>b.id===pass.ids[1]);
    if(a?.status!=='active'||b?.status!=='active'||a.s<b.s)this.pass=null;
    else if(race.time-pass.since>=.55&&a.s-b.s>.38){
     this.confirmed++;race.overtakes=this.confirmed;
     this.offer({type:'overtake',label:'Ultrapassagem pela P'+(order.indexOf(a)+1),ids:pass.ids,time:pass.since,priority:3},race.time);this.pass=null;
    }
   }
   if(!this.pass&&this.prior.length===order.length){
    for(let i=0;i<Math.min(order.length-1,8);i++){
     const a=order[i],b=order[i+1];
     if(a.status==='active'&&b.status==='active'&&this.prior.indexOf(a.id)>this.prior.indexOf(b.id)){
      this.pass={ids:[a.id,b.id],since:race.time};break;
     }
    }
   }
   for(const e of newEvents){
    if(e.kind==='impact'&&e.power>5.4&&e.id)this.offer({type:'impact',label:'Impacto · '+(order.find(b=>b.id===e.id)?.name||''),ids:[e.id],time:e.time,priority:2},race.time);
    
    if(e.kind==='finish'&&e.id&&race.finishOrder.length>=2){
     const a=order[0],b=order[1];
     if(e.id===b.id&&Number.isFinite(a.finish)&&Number.isFinite(b.finish)&&b.finish-a.finish<=.45){
      this.offer({type:'finish',label:'Chegada · '+(b.finish-a.finish).toFixed(3)+' s',ids:[a.id,b.id],time:e.time,priority:5},race.time);
      const closest=this.frames.reduce((best,f)=>Math.abs(f.time-a.finish)<Math.abs(best.time-a.finish)?f:best,this.frames[0]);
      this.photo={frame:closest,ids:[a.id,b.id]};
     }
    }
   }
  }
  this.prior=order.map(b=>b.id);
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
  clip.shown=true;this.playing={clip,cursor:clip.frames[0].time,elapsed:0,index:0};return true;
 }
 startIncident(id){
  const clip=this.incidentClips.find(c=>c.incidentId===id);
  if(!clip||clip.frames.length<2)return false;
  clip.shown=true;this.playing={clip,cursor:clip.frames[0].time,elapsed:0,index:0};return true;
 }
 photoView(live){
  if(!this.photo)return null;
  const {frame:f,ids}=this.photo;
  return {serial:live.serial,mode:'race',state:'running',time:f.time,laps:live.laps,balls:f.balls,
   standings:()=>f.order.map(id=>f.balls.find(b=>b.id===id)).filter(Boolean),
   replayPlan:{kind:'replay',ids,positions:[1,2],shot:2,key:'photo-finish'}};
 }
 stop(){this.playing=null}
 tick(dt,live){
  const p=this.playing;if(!p)return null;
  p.elapsed+=Math.min(.25,Math.max(0,dt));p.cursor=Math.min(p.clip.end,p.cursor+dt*.76);
  if(p.elapsed>(p.clip.type==='incident'?18:7)||p.cursor>=p.clip.end&&p.elapsed>1.1){this.stop();return null}
  const frames=p.clip.frames;
  while(p.index+1<frames.length&&frames[p.index+1].time<=p.cursor)p.index++;
  const f=interpolate(frames[p.index],frames[p.index+1],p.cursor),ids=p.clip.ids;
  return {serial:live.serial,mode:live.mode,state:'running',time:f.time,laps:live.laps,balls:f.balls,
   standings:()=>f.order.map(id=>f.balls.find(b=>b.id===id)).filter(Boolean),
   replayPlan:{kind:'replay',ids,positions:ids.map(id=>f.order.indexOf(id)+1),shot:p.clip.type==='finish'?2:0,key:'replay:'+p.clip.time}};
 }
}
