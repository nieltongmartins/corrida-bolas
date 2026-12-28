import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,defaultDrivers,makeTrack,ALL_TRACKS,TRACKS,STEP,RADIUS,cornerSpeed,combatLaps} from '../physics.js';
import {sectorComparison} from '../broadcast.js';
import {advancePlayback} from '../playback.js';
import {summarizeRace} from '../championship.js';
const track=makeTrack(TRACKS[0],2026,0,true);
function setup(options={}){
 const r=new Race(track,defaultDrivers(),{driverCount:5,retire:true,finishGrace:45,...options});
 r.state='running';r.balls.forEach((b,i)=>Object.assign(b,{status:'active',s:30-i*3,v:8,vx:0,progressMark:30-i*3}));
 return r;
}
function cross(r,b,index,time){
 const distance=index*r.track.length/r.track.sensorCount;
 r.time=time;b.s=distance+.001;r.recordCrossings(b,distance-.001,.002);
}
test('parciais comparam a volta inteira mais rápida pessoal e preservam S3 na passagem',()=>{
 const r=setup({driverCount:1,laps:4}),b=r.balls[0],N=track.sensorCount;
 for(let lap=0;lap<3;lap++){
  const start=[0,60,120][lap],splits=[[20,20,20],[18,24,18],[17,19,20]][lap];
  let time=start;
  if(lap===0)cross(r,b,0,0);
  for(let n=1;n<=N;n++){
   const sector=n<=Math.round(N/3)?0:n<=Math.round(2*N/3)?1:2;
   const from=[0,Math.round(N/3),Math.round(2*N/3)][sector],to=[Math.round(N/3),Math.round(2*N/3),N][sector];
   time=start+splits.slice(0,sector).reduce((a,x)=>a+x,0)+splits[sector]*(n-from)/(to-from);
   cross(r,b,lap*N+n,time);
  }
  if(lap===0){assert.deepEqual(b.lastLapDelta,[null,null,null]);assert.equal(b.personalBestSectors.length,3)}
  if(lap===1){const compared=sectorComparison(b,r.time);assert.equal(compared.lap,2);assert(Math.abs(compared.deltas[0]+2)<.01);assert(Math.abs(compared.deltas[1]-2)<.01);assert(Math.abs(compared.deltas[2])<.01)}
  if(lap===2){assert(Math.abs(b.best-56)<.01);assert(Math.abs(b.personalBestSectors[0]-17)<.01)}
 }
 assert.deepEqual(b.lapDelta,[null,null,null]);assert.equal(sectorComparison(b,r.time+4).lap,4);
});
test('combate elimina uma por volta, obriga N−1 voltas e mantém classificação de saída',()=>{
 const r=setup({raceFormat:'combat',laps:20,driverCount:5});
 assert.equal(combatLaps(5),4);assert.equal(r.laps,4);assert.equal(new Race(track,defaultDrivers(),{raceFormat:'combat',driverCount:1}).driverCount,2);
 for(let lap=1;lap<=4;lap++){
  const active=r.balls.filter(b=>b.status==='active');
  for(let i=0;i<active.length-1;i++){
   const b=active[i];b.nextSensor=lap*track.sensorCount;cross(r,b,b.nextSensor,lap*50+i);r.processRaceRules();
   const decisive=i===active.length-2;
   assert.equal(r.balls.filter(b=>b.status==='eliminated').length,lap-(decisive?0:1));
   assert.equal(r.combatRound,lap-(decisive?0:1));
   if(!decisive)assert(active.every(b=>b.status==='active'));
   r.processRaceRules();assert.equal(r.combatRound,lap-(decisive?0:1));
  }
 }
 assert.equal(r.balls[0].status,'finished');assert.equal(r.winnerId,1);assert.deepEqual(r.standings().map(b=>b.id),[1,2,3,4,5]);
 assert.deepEqual(r.standings().slice(1).map(b=>b.eliminatedLap),[4,3,2,1]);
 const result=summarizeRace(r);assert.equal(result.raceFormat,'combat');assert.equal(result.photo,null);assert.equal(result.rows[1].status,'eliminated');
});
test('última pode ultrapassar a penúltima antes da chegada e sobreviver',()=>{
 const r=setup({raceFormat:'combat'}),[a,b,c,d,e]=r.balls,L=track.length,N=track.sensorCount;
 for(let i=0;i<3;i++){const ball=[a,b,c][i];ball.nextSensor=N;cross(r,ball,N,50+i);r.processRaceRules()}
 Object.assign(d,{s:L-2,nextSensor:N});Object.assign(e,{s:L-3,nextSensor:N});
 assert.equal(r.combatRound,0);assert.equal(e.status,'active');
 // O quinto ganha a disputa: cruza em quarto, antes de d.
 e.s=L-.001;d.s=L-.15;r.processRaceRules();assert.equal(d.status,'active');
 cross(r,e,N,53);r.processRaceRules();
 assert.equal(r.combatRound,1);assert.equal(d.status,'eliminated');assert.equal(e.status,'active');
 assert.deepEqual(r.exitOrder,[d.id]);assert.equal(d.eliminatedLap,1);
});
test('cruzamentos no mesmo passo são decididos pelo sensor, não pela ordem ou distância após a linha',()=>{
 const r=setup({raceFormat:'combat'}),[a,b,c,d,e]=r.balls,L=track.length,N=track.sensorCount;
 for(let i=0;i<3;i++){const ball=[a,b,c][i];ball.nextSensor=N;cross(r,ball,N,50+i);r.processRaceRules()}
 r.time=54;d.nextSensor=N;e.nextSensor=N;
 // e termina o passo mais à frente, mas cruzou depois de d.
 e.s=L+.004;r.recordCrossings(e,L-.010,.02);
 d.s=L+.002;r.recordCrossings(d,L-.002,.02);
 assert(d.sensorTimes[N]<e.sensorTimes[N]);assert(e.s>d.s);
 r.processRaceRules();assert.equal(e.status,'eliminated');assert.equal(d.status,'active');
 assert.equal(r.combatRound,1);r.processRaceRules();assert.equal(r.combatRound,1);
});
test('líder com voltas de vantagem não antecipa eliminações seguintes',()=>{
 const r=setup({raceFormat:'combat'}),[a,b,c,d,e]=r.balls,N=track.sensorCount;
 for(let lap=1;lap<=3;lap++){a.nextSensor=lap*N;cross(r,a,lap*N,50*lap);r.processRaceRules();assert.equal(r.combatRound,0)}
 for(let i=0;i<3;i++){const ball=[b,c,d][i];ball.nextSensor=N;cross(r,ball,N,160+i);r.processRaceRules();assert.equal(r.combatRound,i===2?1:0)}
 assert.equal(e.status,'eliminated');assert.equal(d.status,'active');
 b.nextSensor=2*N;cross(r,b,2*N,170);r.processRaceRules();assert.equal(r.combatRound,1);
 c.nextSensor=2*N;cross(r,c,2*N,171);r.processRaceRules();assert.equal(r.combatRound,2);assert.equal(d.status,'eliminated');
});
test('abandono recalcula o número de chegadas necessárias sem contar quem saiu',()=>{
 const r=setup({raceFormat:'combat'}),[a,b,c,d,e]=r.balls,N=track.sensorCount;
 for(let i=0;i<3;i++){const ball=[a,b,c][i];ball.nextSensor=N;cross(r,ball,N,50+i);r.processRaceRules()}
 r.retireBall(a,'teste');r.processRaceRules();assert.equal(r.combatRound,0);
 r.retireBall(d,'teste');r.processRaceRules();assert.equal(r.combatRound,1);
 assert.equal(e.status,'eliminated');assert.equal(b.status,'active');assert.equal(c.status,'active');
});
test('combate executa corrida real até a eliminação final',()=>{
 const r=new Race(track,defaultDrivers(),{raceFormat:'combat',driverCount:5,retire:false,finishGrace:45});
 r.start();for(let i=0;i<600/STEP&&r.state!=='finished';i++)r.step();
 assert.equal(r.state,'finished');assert.equal(r.combatRound,4);assert.equal(r.balls.filter(b=>b.status==='eliminated').length,4);assert.equal(r.balls.filter(b=>b.status==='finished').length,1);
});
test('abandono determina vitória imediata da última sobrevivente sem inventar volta',()=>{
 const r=setup({raceFormat:'combat',driverCount:3});r.retireBall(r.balls[2],'teste');r.retireBall(r.balls[1],'teste');r.processRaceRules();
 assert.equal(r.balls[0].status,'finished');assert.equal(r.balls[0].laps,0);assert(r.winBySurvival);assert.equal(r.standings()[0].id,1);
});
test('sem assistência, uma esfera imóvel permanece no local até receber impulso real',()=>{
 const r=setup({driverCount:2,assistance:false,flags:false,retire:false}),[a,b]=r.balls;
 const p=track.samples.find(p=>p.t>.94&&Math.abs(p.curve)<.001&&Math.abs(p.slope)<.001);
 assert(p);Object.assign(a,{s:p.s,x:0,v:0,vx:0,progressMark:p.s,stuck:4});Object.assign(b,{s:p.s-20,status:'waiting',release:999});
 for(let i=0;i<2/STEP;i++)r.step();
 assert.equal(a.assists,0);assert.equal(a.assist,0);assert(a.stranded);assert(Math.abs(a.s-p.s)<.1);
 Object.assign(b,{s:a.s-1,x:0,v:8,vx:0,status:'active'});r.collide();assert(a.v>1);
 for(let i=0;i<2/STEP;i++)r.step();assert(a.s>p.s+.85);assert(!a.stranded);
});
test('curva aceita velocidade normal e impacto forte permite transpor zebra; escape pode terminar em queda',()=>{
 const r=setup({driverCount:2,realisticEscape:true,assistance:false}),b=r.balls[0];
 const p=track.samples.find(p=>track.boundary(p.s).open>.5&&Math.abs(p.curve)>.035);
 assert(p);const edge=p.width/2-RADIUS,sign=Math.sign(-p.curve),safe=cornerSpeed(p,b.grip);
 Object.assign(b,{s:p.s,x:sign*(edge+.04),v:safe*.75,vx:sign*.9});r.wallContact(b,b.s,{s:b.s,x:sign*(edge-.02),h:0});
 assert(Math.abs(b.x)<=edge+.01);assert(b.vx*sign<0);assert.equal(b.status,'active');
 Object.assign(b,{x:sign*(edge+.08),v:Math.min(23,safe*1.4),vx:sign*5});r.wallContact(b,b.s,{s:b.s,x:sign*(edge-.02),h:0});
 assert(Math.abs(b.x)>edge);assert(b.runoffOverspeed);
 b.x=sign*(track.boundary(b.s).width+.1);r.wallContact(b);assert.equal(b.status,'falling');assert.equal(b.fallKind,'overspeed');
 for(let i=0;i<8/STEP&&b.status==='falling';i++)r.stepFall(b,STEP);
 assert.equal(b.status,'retired');assert.match(b.retireReason,/velocidade segura/);
});
test('todas as pistas possuem limites de curva finitos e passagem segura em velocidades toleráveis',()=>{
 for(const c of ALL_TRACKS){const t=makeTrack(c,1,0,true),r=new Race(t,defaultDrivers(),{driverCount:1,retire:true,realisticEscape:true}),b=r.balls[0];
  for(const p of t.samples.filter((_,i)=>i%27===0)){const safe=cornerSpeed(p,b.grip);assert(safe>=5&&safe<=23,c.id);if(t.boundary(p.s).open<.18)continue;
   const edge=p.width/2-RADIUS;Object.assign(b,{status:'active',s:p.s,x:edge+.02,v:safe*.65,vx:.65,air:false,h:0});r.wallContact(b,p.s,{s:p.s,x:edge-.02,h:0});
   assert.equal(b.status,'active',c.id);assert(b.x<=edge+.1,c.id);
  }
 }
});
test('prazo de 45s inicia processamento acelerado; tempo final vem do sensor e conserva volta de atraso',()=>{
 const r=setup({driverCount:2,laps:3}),[a,b]=r.balls;r.time=100;a.laps=3;r.finishBall(a,100);
 r.time=144.9;r.processRaceRules();assert.equal(r.catchup,false);
 r.time=145;r.processRaceRules();assert.equal(r.catchup,true);
 b.laps=1;b.nextSensor=2*track.sensorCount;b.lapStart=110;
 cross(r,b,b.nextSensor,146);assert.equal(b.status,'finished');assert.equal(b.laps,2);assert(Math.abs(b.finish-146)<.01);assert.deepEqual(r.gap(a,b),{laps:1});
 const clock={state:'running',catchup:true,time:0,step(dt){this.time+=dt}};
 advancePlayback(clock,.1,1,1,0);assert(Math.abs(clock.time-1)<.001);
});
test('imobilizadas sem resgate abandonam no encerramento; sem vencedor fabricado por tempo estimado',()=>{
 const r=setup({driverCount:2,assistance:false}),[a,b]=r.balls;r.time=90;a.laps=5;r.finishBall(a,90);
 b.stranded=true;b.stuck=20;b.v=0;b.vx=0;r.time=91;r.processRaceRules();r.time=136;r.processRaceRules();
 assert.equal(b.status,'retired');assert.equal(b.finish,null);assert.match(b.retireReason,/imobilizada/);
});
