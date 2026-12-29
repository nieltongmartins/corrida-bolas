import {formatGap,formatTime} from './physics.js';
// Official order and gaps at the same completed lap, rather than live estimates.
export function lapCrossings(race,order){
 const lap=order[0]?.laps,n=race.track?.sensorCount;
 if(race.mode!=='race'||!lap||!n)return null;
 const passed=order.filter(b=>Number.isFinite(b.sensorTimes?.[lap*n]))
  .map(b=>({id:b.id,at:b.sensorTimes[lap*n],time:formatTime(b.lapTimes?.[lap-1]??Infinity),status:''})).sort((a,b)=>a.at-b.at);
 if(!passed.length)return null;
 return {lap,total:order.length,last:passed.at(-1).at,rows:passed.map((r,i)=>({...r,rank:i+1,interval:i?formatGap({seconds:r.at-passed[i-1].at}):'—',leader:i?formatGap({seconds:r.at-passed[0].at}):'—'}))};
}
export class TimingEditorial{
 constructor(){this.serial=null;this.reset()}
 reset(){this.key='';this.until=0;this.kind='';this.next=0;this.state=''}
 update(f,now,mode='auto'){
  if(this.serial!==f.serial){this.serial=f.serial;this.reset()}
  if(f.replay)return null
  const c=f.crossings,key=c?c.lap+':'+c.rows.length+':'+c.last:'';
  if(key!==this.key){
   this.key=key;
   if(c&&f.time-c.last<=6){this.kind='passages';this.until=now+6000;this.next=now+25000}
  }
  const broad=['fixed','overview','broadcast'].includes(f.camera?.mode)&&!['battle','incident','finish'].includes(f.plan?.kind);
  if(this.state!==f.state){
   if(mode==='auto'&&['ready','countdown','finished'].includes(f.state)&&!(this.kind==='passages'&&now<this.until)){
    this.kind='summary';this.until=now+5000;
   }
   this.state=f.state;this.next=Math.max(this.next,now+18000);
  }
  if(this.kind==='passages'&&now<this.until&&c)return 'passages';
  if(mode==='always')return 'summary';
  if(mode==='passages')return null;
  if(f.state==='running'&&broad&&now>=this.next){this.kind='summary';this.until=now+4500;this.next=now+26000}
  return this.kind==='summary'&&now<this.until&&(f.state!=='running'||broad)?'summary':null;
 }
}
export function passagePage(c,capacity){
 const rows=c.rows.length<=capacity?c.rows:[c.rows[0],...c.rows.slice(-(capacity-1))];
 return {rows,first:rows[0].rank,last:rows.at(-1).rank,pages:1,page:1};
}


// Passages board for every live camera on the main race stage. The sensor owns the order, never the
// render position. Final arrivals include lapped finishers with their official
// time/lap deficit. A long gap hides the board, then the next crossing reopens it.
export const PASSAGE_HOLD=3600,PASSAGE_IDLE=9000;
export function regularPassages(race){
 if(race.mode!=='race'||!race.track?.sensorCount||!['running','finished','paused'].includes(race.state))return null;
 const balls=race.standings(),n=race.track.sensorCount,arrived=b=>b.status==='finished'&&Number.isFinite(b.finish)&&!b.finishReason,final=!race.combat&&balls.some(arrived);
 // If a lapped marble crosses an older lap, present that lap's own sensor
 // order rather than silently dropping the crossing.
 const latest=balls.filter(b=>b.laps>0&&Number.isFinite(b.sensorTimes?.[Math.min(race.laps,b.laps)*n])).map(b=>({lap:Math.min(race.laps,b.laps),at:b.sensorTimes[Math.min(race.laps,b.laps)*n]})).sort((a,b)=>b.at-a.at||b.lap-a.lap)[0];
 const lap=latest?.lap||0;
 if(!lap&&!final)return null;
 const passed=final?balls.filter(arrived).map(b=>({b,at:b.finish})):
  balls.filter(b=>Number.isFinite(b.sensorTimes?.[lap*n])).map(b=>({b,at:b.sensorTimes[lap*n]})).sort((a,b)=>a.at-b.at||a.b.id-b.b.id);
 if(!passed.length)return null;
 const ids=new Set(passed.map(r=>r.b.id)),pending=balls.filter(b=>!ids.has(b.id)&&['active','grid','waiting','falling'].includes(b.status)&&(!race.combat||b.status!=='falling')).length;
 const leader=passed[0],rows=passed.map(({b,at},i)=>({id:b.id,name:b.name,color:b.color,extra:b.extra,rank:i+1,at,
  value:i===0?formatTime(final?at:b.lapTimes?.[lap-1]??Infinity):final&&leader.b.laps>b.laps?'+'+(leader.b.laps-b.laps)+' V':formatGap({seconds:Math.max(0,at-leader.at)})}));
 return {key:final?'finish':'lap:'+lap,lap,final,total:rows.length+pending,pending,rows,last:Math.max(...passed.map(r=>r.at))};
}
export class RegularPassageEditorial{
 constructor(){this.reset()}
 reset(){this.race=null;this.serial=null;this.signature='';this.until=0}
 update(race,now,enabled=true){
  if(this.race!==race||this.serial!==race.serial){this.reset();this.race=race;this.serial=race.serial}
  const c=regularPassages(race),signature=c?c.key+':'+c.rows.map(r=>r.id+'@'+r.at).join(',')+':'+c.pending:'';
  if(signature!==this.signature){
   this.signature=signature;
   // Never resurrect a stale lap merely by switching cameras.
   if(c&&(race.time-c.last<=9||c.pending===0&&race.state==='finished'))this.until=now+(c.pending?PASSAGE_IDLE:PASSAGE_HOLD);
   else this.until=0;
  }
  return enabled&&c&&now<this.until?c:null;
 }
}
