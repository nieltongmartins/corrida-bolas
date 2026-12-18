// A direção gráfica usa tempo real, independente da velocidade de simulação.
// As informações são apresentadas por alguns segundos e depois liberam a tela.
export class BroadcastGraphics {
 constructor(){this.reset(-1,0)}
 reset(serial,now){this.serial=serial;this.seen=0;this.current=null;this.nextAt=now+2700;this.cycle=0;this.lastEventAt=-Infinity}
 update(race,now,selected){
  if(race.serial!==this.serial)this.reset(race.serial,now);
  if(race.state==='intermission')return {type:'grid',until:now+1000};
  if(race.state==='paused')return null;
  if(race.state==='countdown')return null;
  if(race.state!=='running'){this.current=null;return null}
  const order=race.standings(),leader=order[0],events=race.events.filter(e=>e.seq>this.seen);
  if(events.length)this.seen=Math.max(this.seen,...events.map(e=>e.seq));
  const special=events.find(e=>e.kind==='lap'&&(e.id===leader?.id||e.id===selected))
   ||events.find(e=>e.kind==='yellow'&&e.message.includes('abandonou'))
   ||events.find(e=>e.kind==='impact'&&e.id===selected)
   ||events.find(e=>e.kind==='info'&&e.id===selected);
  if(this.current&&now>=this.current.until){this.current=null;this.nextAt=Math.max(this.nextAt,now+2500)}
  if(special&&!this.current&&now-this.lastEventAt>=3500){
   this.lastEventAt=now;this.current={type:special.kind==='lap'?'lap':'event',event:special,until:now+4500};return this.current;
  }
  if(!this.current&&now>=this.nextAt){
   const sequence=['positions','laps','selected','intervals'];
   this.current={type:sequence[this.cycle++%sequence.length],until:now+5200};this.nextAt=now+12500;
  }
  return this.current;
 }
}
