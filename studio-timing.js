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
