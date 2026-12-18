// Gráficos temporários em tempo de exibição real, separados do relógio da prova.
export class BroadcastGraphics {
 constructor(){this.reset(-1,0)}
 reset(serial,now){this.serial=serial;this.seen=0;this.current=null;this.nextAt=now+2700;this.cycle=0;this.lastEventAt=-Infinity;this.quietUntil=now;this.pending=null;this.fastest=Infinity;this.leaderId=null;this.candidate=null}
 queue(type,event,now,priority){
  if(!this.pending||this.pending.expires<now||priority>=this.pending.priority)this.pending={type,event,priority,expires:now+7000};
 }
 update(race,now,selected){
  if(race.serial!==this.serial)this.reset(race.serial,now);
  if(race.state==='intermission')return {type:'grid',until:now+1000};
  if(race.state==='paused'||race.state==='countdown')return null;
  if(race.state!=='running'){this.current=null;return null}
  const order=race.standings(),leader=order[0],events=race.events.filter(e=>e.seq>this.seen);
  if(events.length)this.seen=Math.max(this.seen,...events.map(e=>e.seq));
  // Uma nova volta rápida recebe prioridade, inclusive quando já há um gráfico no rodapé.
  const fastest=events.filter(e=>e.kind==='lap'&&Number.isFinite(e.lapTime)&&e.lapTime<this.fastest-.001).sort((a,b)=>a.lapTime-b.lapTime)[0];
  if(fastest){this.fastest=fastest.lapTime;this.queue('fastest',fastest,now,3)}
  else{
   const special=events.find(e=>e.kind==='lap'&&(e.id===leader?.id||e.id===selected))||events.find(e=>e.kind==='yellow'&&e.message.includes('abandonou'))||events.find(e=>e.kind==='impact'&&e.id===selected)||events.find(e=>e.kind==='info'&&e.id===selected);
   if(special)this.queue(special.kind==='lap'?'lap':'event',special,now,special.kind==='lap'?2:1);
  }
  // Confirma troca de liderança por pelo menos um segundo simulado em vez de piscar a cada colisão.
  if(race.mode==='race'&&leader?.status==='active'){
   if(this.leaderId===null){this.leaderId=leader.id;this.candidate=null}
   else if(leader.id===this.leaderId)this.candidate=null;
   else{
    const former=order.find(b=>b.id===this.leaderId);
    if(!former||former.status!=='active'||race.time<4){this.leaderId=leader.id;this.candidate=null}
    else if(!this.candidate||this.candidate.id!==leader.id)this.candidate={id:leader.id,since:race.time};
    else if(race.time-this.candidate.since>=1&&leader.s-former.s>.65){
     this.leaderId=leader.id;this.candidate=null;this.queue('overtake',{id:leader.id,former:former.id},now,2);
    }
   }
  }
  if(this.current&&now>=this.current.until){this.current=null;this.quietUntil=now+1500;this.nextAt=Math.max(this.nextAt,now+2500)}
  if(this.pending&&this.pending.expires<now)this.pending=null;
  if(this.pending&&!this.current&&now>=this.quietUntil&&now-this.lastEventAt>=3500){
   this.lastEventAt=now;this.current={type:this.pending.type,event:this.pending.event,until:now+4600};this.pending=null;return this.current;
  }
  if(!this.current&&now>=this.nextAt&&now>=this.quietUntil){
   const sequence=['positions','laps','selected','intervals'];
   this.current={type:sequence[this.cycle++%sequence.length],until:now+5200};this.nextAt=now+12500;
  }
  return this.current;
 }
}
