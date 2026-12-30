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
  if(fastest)this.fastest=fastest.lapTime;
  const eliminated=events.find(e=>e.kind==='elimination');
  if(eliminated)this.queue('event',eliminated,now,4);
  else if(fastest)this.queue('fastest',fastest,now,3);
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

// Tempos de exibição em segundos reais, independentes da velocidade da simulação.
export const TV_TIMING=Object.freeze({battle:14,leader:10,qual:12,angle:11,confirm:1.2,aftermath:5,leaderMinimum:8,incident:3.5,winner:4,arrival:2.5});
// Longer single-subject takes, measured in actual viewing seconds.
export const SUBJECT_TIMING=Object.freeze({min:15,max:21,manualMin:26,manualMax:32});
export const automaticSubjectMode=mode=>mode==='cinema'||mode==='fixed';
export class SubjectDirector{
 constructor(random=Math.random){this.random=random;this.reset()}
 reset(){this.race=null;this.serial=null;this.mode=null;this.id=null;this.remaining=0;this.held=false;this.seen=new Set()}
 duration(manual=false){const {min,max,manualMin,manualMax}=SUBJECT_TIMING;return (manual?manualMin:min)+this.random()*((manual?manualMax:max)-(manual?manualMin:min))}
 sync(race,mode){
  if(this.race!==race||this.serial!==race.serial||this.mode!==mode){
   this.reset();this.race=race;this.serial=race.serial;this.mode=mode;
  }
 }
 select(race,mode,id){
  if(!automaticSubjectMode(mode))return;
  this.sync(race,mode);this.id=id;this.remaining=this.duration(true);this.held=true;this.seen.add(id)
 }
 update(race,mode,selected,dt,station=-1){
  this.sync(race,mode);
  if(!automaticSubjectMode(mode)||mode==='fixed'&&station>=0)return {id:selected,held:false};
  const order=race.standings(),active=order.filter(b=>b.status==='active'||b.status==='falling');
  if(race.state!=='running'||race.mode==='test')return {id:this.id??selected,held:this.held};
  if(!active.length)return {id:order[0]?.id??selected,held:false};
  const exists=active.some(b=>b.id===this.id);
  if(exists)this.remaining-=limit(dt,0,.5);
  if(exists&&this.remaining>0)return {id:this.id,held:this.held};
  if(active.every(b=>this.seen.has(b.id)))this.seen.clear();
  const options=active.filter(b=>b.id!==this.id),unseen=options.filter(b=>!this.seen.has(b.id)),pool=unseen.length?unseen:options;
  const battleIds=detectBattles(order).flatMap(b=>b.ids),choice=battleIds.map(id=>pool.find(b=>b.id===id)).find(Boolean)||pool[0]||active[0];
  const initial=this.id===null&&active.find(b=>b.id===selected),next=initial||choice;
  this.id=next.id;this.seen.add(this.id);this.remaining=this.duration();this.held=false;
  return {id:this.id,held:false};
 }
}
export function arrivalSubjects(race,balls=race.balls||[]){
 const length=race.track?.length;
 if(!length||race.mode!=='race'||race.combat)return {approaching:[],recent:[]};
 const approaching=balls.filter(b=>{
  if(b.status!=='active'||b.laps<race.laps-1&&!(race.firstFinish!==null&&race.finishGrace>0))return false;
  const left=(b.laps+1)*length-b.s;
  return left>=-.1&&left<=Math.max(12,Math.min(34,Math.max(0,b.v)*1.55));
 });
 const recent=balls.filter(b=>b.status==='finished'&&!b.finishReason&&race.time-b.finish<=2.8);
 return {approaching,recent};
}
export function arrivalWindow(race){const {approaching,recent}=arrivalSubjects(race);return approaching.length>0||recent.length>0}
export class BroadcastDirector{
 reset(){
  this.race=null;this.serial=-1;this.current=null;this.elapsed=0;this.angleElapsed=0;this.shot=0;
  this.candidate=null;this.separation=0;this.seenFinish=new Set();this.seenIncident=new Set();this.arrival=null;
 }
 constructor(){this.reset()}
 canInterrupt(priority=0){
  // Replay automático é uma decisão editorial; não interrompe um lance ao vivo.
  return !this.current||(!['battle','follow','incident','finish','grid'].includes(this.current.kind)&&this.elapsed>=TV_TIMING.leader)||
   (priority>=5&&this.current.kind==='leader'&&this.elapsed>=TV_TIMING.leaderMinimum);
 }
 update(race,dt){
  if(this.race!==race||this.serial!==race.serial){this.reset();this.race=race;this.serial=race.serial}
  if(race.state==='paused'&&this.current)return this.current;
  const step=limit(dt,0,.5),order=race.standings(),active=order.filter(b=>b.status==='active');
  const phase=race.state==='paused'?race.previousState:race.state,live=phase==='running';
  const make=(kind,b)=>({kind,ids:b?[b.id]:[],positions:b?[order.indexOf(b)+1]:[],key:kind+':'+(b?.id??0)});
  const cut=choice=>{this.elapsed=0;this.angleElapsed=0;this.shot=0;this.separation=0;this.candidate=null;this.current={...choice,shot:0};return this.current};
  const keep=choice=>{
   this.angleElapsed+=step;
   if(live&&this.angleElapsed>=TV_TIMING.angle&&!['incident','finish','grid'].includes(choice.kind)){
    this.angleElapsed=0;this.shot=(this.shot+1)%4;
   }
   this.current={...choice,shot:this.shot};return this.current;
  };
  if(this.current)this.elapsed+=step;
  if(!['running','finished'].includes(phase)){
   const goal=make('grid',order[0]);return this.current?.key===goal.key?keep(goal):cut(goal);
  }
  if(race.mode==='test'){const goal=make('test',active[0]||order[0]);return this.current?.key===goal.key?keep(goal):cut(goal)}
  if(race.mode==='qual'){
   const old=active.find(b=>b.id===this.current?.ids[0]),b=old?(this.elapsed>=TV_TIMING.qual&&active.length>1?active[(active.indexOf(old)+1)%active.length]:old):active[0]||order[0];
   const goal=make('qual',b);return this.current?.key===goal.key?keep(goal):cut(goal);
  }
  const arrivals=order.filter(b=>b.status==='finished'&&Number.isFinite(b.finish)&&!this.seenFinish.has(b.id)&&race.time>=b.finish);
  for(const b of arrivals)this.seenFinish.add(b.id);
  // A vitória tem prioridade sobre qualquer corte. As chegadas seguintes não
  // interrompem tomadas existentes e só entram se houver espaço editorial.
  // A fixed wide arrival take precedes each actual checkered-line crossing.
  // Keep the camera for the whole nearby group, not a cut per marble.
  const length=race.track?.length;
  if(length&&!race.combat){
   const {approaching,recent}=arrivalSubjects(race,order);
   if(approaching.length||recent.length||!live&&order.some(b=>b.status==='finished'&&!b.finishReason)){
    const group=order.filter(b=>approaching.includes(b)||recent.includes(b));
    const ids=(group.length?group:[order[0]]).map(b=>b.id);
    const goal={kind:'finish',ids,positions:ids.map(id=>order.findIndex(b=>b.id===id)+1),key:'finish-line',finishLine:0};
    return this.current?.key===goal.key?keep(goal):cut(goal);
   }
  }
  const winner=arrivals.find(b=>order[0]===b);
  if(winner){this.arrival=winner.id;return cut(make('finish',winner))}
  if(this.current?.kind==='finish'&&this.arrival!==null){
   const arrival=order.find(b=>b.id===this.arrival);
   if(arrival&&this.elapsed<(order[0]===arrival?TV_TIMING.winner:TV_TIMING.arrival))return keep(make('finish',arrival));
   this.arrival=null;
  }
  const falling=order.find(b=>b.status==='falling'&&!this.seenIncident.has(b.id));
  if(this.current?.kind==='incident'){
   const b=order.find(b=>b.id===this.current.ids[0]);
   if(b&&(b.status==='falling'||this.elapsed<TV_TIMING.incident))return keep(make('incident',b));
  }
  if(falling){this.seenIncident.add(falling.id);return cut(make('incident',falling))}
  if(!live||!active.length){const goal=make('finish',order[0]);return this.current?.key===goal.key?keep(goal):cut(goal)}
  const current=this.current,held=current?.kind==='battle'||current?.kind==='follow';
  const battles=detectBattles(order,held?(current.pair||current.ids):[]),best=battles[0];
  if(best&&best.key!==current?.key){
   if(this.candidate?.key===best.key)this.candidate.age+=step;
   else this.candidate={key:best.key,age:step};
  }else this.candidate=null;
  const confirmed=this.candidate?.age>=TV_TIMING.confirm;
  if(held){
   const ids=current.pair||current.ids,match=battles.find(b=>b.key==='battle:'+pairKey(ids));
   const participants=order.filter(b=>ids.includes(b.id)&&b.status==='active');
   const position=participants.length?order.indexOf(participants[0])+1:Infinity;
   if(match)this.separation=0;else this.separation+=step;
   if(confirmed&&this.elapsed>=TV_TIMING.battle&&best.positions[0]<position)return cut(best);
   if(participants.length&& (match||this.elapsed<TV_TIMING.battle||this.separation<TV_TIMING.aftermath)){
    if(match)return keep(match);
    // No desfecho siga o protagonista, sem afastar a câmera para reunir esferas distantes.
    const gap=participants.length===2?participants[0].s-participants[1].s:Infinity;
    if(gap<=14)return keep({kind:'battle',ids:participants.map(b=>b.id),positions:participants.map(b=>order.indexOf(b)+1),gap,key:current.key,pair:ids,resolving:true});
    return keep({...make('follow',participants[0]),key:current.key,pair:ids,resolving:true});
   }
   if(best)return cut(best);
   return cut(make('leader',active[0]));
  }
  if(!current||!['leader'].includes(current.kind))return cut(best||make('leader',active[0]));
  if(best&&confirmed&&this.elapsed>=TV_TIMING.leaderMinimum)return cut(best);
  const subject=active.find(b=>b.id===current.ids[0]);
  if(arrivals.length&&this.elapsed>=TV_TIMING.leader&&!best){this.arrival=arrivals[0].id;return cut(make('finish',arrivals[0]))}
  if(subject&&this.elapsed<TV_TIMING.leader)return keep(make('leader',subject));
  const goal=make('leader',active[0]);return current.key===goal.key?keep(goal):cut(goal);
 }
}

// Cortina de transmissão: conserva o último quadro até a tela estar coberta.
// Não altera a corrida; o chamador usa hold para não avançar a reprodução.
export const WIPE_DURATION=820,WIPE_SWITCH=360;
export const CLIP_FADE_DURATION=440,CLIP_FADE_SWITCH=220;
export class ReplayWipe{
 constructor(){this.displayed=false;this.displayedClip=null;this.transition=null}
 update(wanted,now,reduced=false,clip=null){
  wanted=!!wanted;clip=wanted?clip:null;
  const differs=()=>this.displayed!==wanted||this.displayedClip!==clip;
  if(reduced){const changed=differs();this.displayed=wanted;this.displayedClip=clip;this.transition=null;return {hold:false,active:false,changed}}
  let started=false,changed=false;
  if(this.transition&&(this.transition.target!==wanted||this.transition.clip!==clip)){
   // A second selection during the closing fade can replace its destination.
   if(this.transition.clipFade&&wanted&&this.displayedClip!==this.transition.clip)this.transition.clip=clip;
   else this.transition=null;
  }
  if(!this.transition&&differs()){
   this.transition={target:wanted,clip,start:now,clipFade:this.displayed&&wanted};started=true;
  }
  if(!this.transition)return {hold:false,active:false,started,changed};
  const {clipFade,start}=this.transition,elapsed=Math.max(0,now-start);
  const duration=clipFade?CLIP_FADE_DURATION:WIPE_DURATION,cut=clipFade?CLIP_FADE_SWITCH:WIPE_SWITCH;
  if(elapsed>=cut&&differs()){this.displayed=wanted;this.displayedClip=clip;changed=true}
  if(elapsed>=duration){this.transition=null;return {hold:false,active:false,started,changed}}
  // Smooth dip through a neutral dark frame: no second 3D render or video buffer.
  const t=elapsed<cut?elapsed/cut:(duration-elapsed)/(duration-cut);
  return {hold:elapsed<cut,active:true,started,changed,target:wanted,clipFade,opacity:clipFade?t*t*(3-2*t):undefined};
 }
}

// Relógio da volta do líder: a largada real ocorre no sensor da linha,
// e cruzar a chegada final congela a última volta em vez de mostrar zero.
export function lapClockState(ball,time,length){
 const complete=ball?.status==='finished',stopped=complete||['retired','eliminated','falling'].includes(ball?.status);
 const measured=Number.isFinite(ball?.lapStart);
 const elapsed=stopped?(Number.isFinite(ball?.last)?ball.last:Infinity):measured&&Number.isFinite(time)?Math.max(0,time-ball.lapStart):Infinity;
 const progress=complete?1:measured&&Number.isFinite(ball?.s)&&length>0?Math.max(0,Math.min(1,((ball.s%length)+length)%length/length)):0;
 return {elapsed,progress,completed:stopped,lap:complete?ball.laps:Math.max(1,(ball?.laps||0)+1)};
}

// Comparação acumulada no ponto de cada setor com a melhor volta COMPLETA
// anterior da mesma esfera; não mistura melhores setores de voltas diferentes.
export function sectorComparison(ball,now){
 const completed=['finished','eliminated','retired','falling'].includes(ball?.status);
 const showLast=!!ball?.laps&&(completed||Number.isFinite(ball.lapStart)&&now-ball.lapStart<3);
 return {lap:showLast?ball.laps:Math.max(1,(ball?.laps||0)+1),last:showLast,
  times:(showLast?ball?.lastLapSplits:ball?.lapSplits)||[null,null,null],
  deltas:(showLast?ball?.lastLapDelta:ball?.lapDelta)||[null,null,null]};
}
