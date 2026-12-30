import {interpolateBattle} from './battle.js';
// Program rendering runs at display cadence, independent of the transport.
export const LOCAL_INTERVAL=12;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function quaternion(a,b,t){
 if(!a||!b)return b||a;
 const sign=a.reduce((sum,v,i)=>sum+v*b[i],0)<0?-1:1;
 const q=a.map((v,i)=>mix(v,b[i]*sign,t)),n=Math.hypot(...q)||1;
 return q.map(v=>v/n);
}
export class ProgramFrameBuffer{
 constructor(remote=false){this.remote=remote;this.reset()}
 reset(){this.samples=[];this.interval=this.remote?200:1000/60;this.target=-Infinity}
 push(frame,stamp){
  let last=this.samples.at(-1);
  if(last&&(last.frame.serial!==frame.serial||last.frame.replay!==frame.replay||(frame.replay&&last.frame.plan?.key!==frame.plan?.key)||last.frame.state!==frame.state||frame.time<last.frame.time||stamp-last.stamp>1000)){this.reset();last=null}
  if(last){stamp=Math.max(last.stamp+.01,stamp);const dt=stamp-last.stamp;if(dt>=4)this.interval=this.interval*.85+clamp(dt,4,350)*.15}
  this.samples.push({frame,stamp});if(this.samples.length>32)this.samples.shift();
 }
 sample(now){
  if(!this.samples.length)return null;
  const delay=this.remote?clamp(this.interval*1.45,240,450):clamp(this.interval*1.65,32,110);
  this.target=Math.max(this.target,now-delay);
  while(this.samples.length>2&&this.samples[1].stamp<=this.target)this.samples.shift();
  const [a,b]=this.samples;if(!b||this.target<=a.stamp)return a.frame;if(this.target>=b.stamp)return b.frame;
  const t=clamp((this.target-a.stamp)/(b.stamp-a.stamp),0,1),old=new Map(a.frame.balls.map(v=>[v.id,v]));
  // Never predict collisions, wraps or jumps; distance is unwrapped in Race.
  return {...a.frame,battle:interpolateBattle(a.frame.battle,b.frame.battle,t),time:mix(a.frame.time,b.frame.time,t),presentationTime:mix(a.frame.presentationTime??a.frame.time,b.frame.presentationTime??b.frame.time,t),balls:b.frame.balls.map(v=>{
   const p=old.get(v.id);if(p&&p.powerWarp!==v.powerWarp)return t<.5?p:v;if(!p||p.status!==v.status||p.routeId!==v.routeId||!!p.fallPos!==!!v.fallPos)return p||v;
   return {...p,s:mix(p.s,v.s,t),x:mix(p.x,v.x,t),h:mix(p.h,v.h,t),v:mix(p.v,v.v,t),vx:mix(p.vx||0,v.vx||0,t),air:t<.5?p.air:v.air,q:quaternion(p.q,v.q,t),fallPos:p.fallPos&&v.fallPos?p.fallPos.map((x,i)=>mix(x,v.fallPos[i],t)):null};
  })};
 }
}
export class ProgramRateMeter{
 constructor(now=0){this.start=now;this.packets=0;this.draws=0}
 packet(){this.packets++}
 draw(){this.draws++}
 read(now){
  const dt=now-this.start;if(dt<1000)return null;
  const result={fps:Math.round(this.draws*1000/dt),signal:Math.round(this.packets*1000/dt)};
  this.start=now;this.draws=this.packets=0;return result;
 }
}
