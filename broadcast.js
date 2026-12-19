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

// Direção editorial independente do renderizador e das forças da corrida.
// O progresso é acumulado: um retardatário à mesma altura na pista não é rival pela posição.
const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
const pairKey=ids=>[...ids].sort((a,b)=>a-b).join(':');
export function detectBattles(order,previous=[]){
 const old=pairKey(previous),battles=[];
 for(let i=0;i<order.length-1;i++){
  const a=order[i],b=order[i+1];
  if(a.status!=='active'||b.status!=='active')continue;
  const gap=a.s-b.s,pace=(Math.max(0,a.v)+Math.max(0,b.v))/2;
  const entry=limit(2.8+pace*.38,3.2,9);
  const key=pairKey([a.id,b.id]),closing=limit((b.v-a.v)*.30,0,1.5);
  // A margem de saída mantém a tomada durante a ultrapassagem e evita alternâncias no limite.
  const threshold=key===old?entry+2:Math.min(10,entry+closing);
  if(gap>=0&&gap<=threshold)battles.push({kind:'battle',ids:[a.id,b.id],positions:[i+1,i+2],gap,key:'battle:'+key});
 }
 return battles; // ordem de classificação, da disputa mais à frente para trás
}

export class BroadcastDirector{
 reset(){this.race=null;this.serial=-1;this.current=null;this.elapsed=0;this.shot=0;this.seenFinish=new Set();this.finishHold=null}
 constructor(){this.reset()}
 update(race,dt){
  if(this.race!==race||this.serial!==race.serial){
   this.reset();this.race=race;this.serial=race.serial;
  }
  if(race.state==='paused'&&this.current)return this.current;
  const order=race.standings(),active=order.filter(b=>b.status==='active');
  const phase=race.state==='paused'?race.previousState:race.state;
  let choice;
  if(race.mode==='race'&&['running','finished'].includes(phase)){
   const arrivals=order.filter(b=>b.status==='finished'&&Number.isFinite(b.finish)&&!this.seenFinish.has(b.id)&&race.time>=b.finish&&race.time-b.finish<2);
   for(const b of arrivals)this.seenFinish.add(b.id);
   if(arrivals.length&&(!this.finishHold||arrivals[0].id===order[0].id))this.finishHold={id:arrivals[0].id,remaining:1.05};
   const falling=order.find(b=>b.status==='falling');
   if(this.finishHold&&this.finishHold.remaining>0){
    const b=order.find(b=>b.id===this.finishHold.id);
    if(b){choice={kind:'finish',ids:[b.id],positions:[order.indexOf(b)+1],key:'finish:'+b.id};this.finishHold.remaining-=limit(dt,0,.5)}
   }else this.finishHold=null;
   if(!choice&&falling)choice={kind:'incident',ids:[falling.id],positions:[order.indexOf(falling)+1],key:'incident:'+falling.id};
   if(!choice&&phase==='running')choice=detectBattles(order,this.current?.kind==='battle'?this.current.ids:[])[0];
  }
  if(!choice){
   let b=active[0]||order[0],kind='leader';
   if(race.mode==='qual'){
    kind='qual';
    const old=active.find(b=>b.id===this.current?.ids[0]);
    if(old&&this.current.kind==='qual'&&this.elapsed<5.5)b=old;
    else if(old&&active.length>1)b=active[(active.indexOf(old)+1)%active.length];
   }else if(race.mode==='test')kind='test';
   else if(phase==='ready'||phase==='countdown'||phase==='intermission')kind='grid';
   else if(!active.length)kind='finish';
   choice={kind,ids:b?[b.id]:[],positions:b?[order.indexOf(b)+1]:[],key:kind+':'+(b?.id??0)};
  }
  if(this.current?.key!==choice.key){this.elapsed=0;this.shot=0}
  else if(phase==='running'){
   this.elapsed+=limit(dt,0,.5);
   // Planos longos durante a disputa; a troca de prioridade sempre vence o temporizador.
   if(this.elapsed>=(choice.kind==='battle'?6.5:5.5)&&choice.kind!=='qual'){
    this.elapsed=0;this.shot=(this.shot+1)%4;
   }
  }
  this.current={...choice,shot:this.shot};return this.current;
 }
}
