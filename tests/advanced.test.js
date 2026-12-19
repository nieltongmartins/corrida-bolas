import test from 'node:test';import assert from 'node:assert/strict';
import {TRACKS,makeTrack,Race,defaultDrivers,obstaclePosts,STEP,WIDTH} from '../physics.js';
import {VIADUCT,validateCircuit} from '../circuits.js';
import {ReplayDirector} from '../replay.js';
import {makeSeason,parsePoints,scoreRound,seasonStandings,archiveResult,emptyArchive,summarizeRace} from '../championship.js';
const setup=(id='serra',opts={})=>{const t=makeTrack(TRACKS.find(c=>c.id===id)||VIADUCT,2026,25,true);return [t,new Race(t,defaultDrivers(),{driverCount:2,retire:false,laps:1,...opts})]};
test('saltos têm altura variável, gravidade, aterrissagem e contato distinto no eixo vertical',()=>{
 const [t,r]=setup(),o=t.obstacles.find(x=>x.type==='jump'),b=r.balls[0];
 r.state='running';r.balls[1].status='retired';
 Object.assign(b,{status:'active',s:o.s+.12*o.span-.19,x:o.fast*1.8,v:12,vx:0});
 let max=0;for(let i=0;i<240;i++){r.step();max=Math.max(max,b.h)}
 assert(b.jumps>=1);assert(max>.07);assert(b.landings>=1);assert.equal(b.air,false);
 const a=r.balls[1];Object.assign(a,{status:'active',s:b.s,x:b.x,h:2.4,air:true,v:0,vy:0});const hits=b.ballHits;r.collide();assert.equal(b.ballHits,hits);
});
test('obstáculos dinâmicos usam centros e velocidades coerentes, sem bloquear toda a largura',()=>{
 const [t]=setup();
 for(const type of ['rotor','gate']){
  const o=t.obstacles.find(o=>o.type===type);assert(o);
  for(let time=0;time<10;time+=.5){
   const a=obstaclePosts(o,time),b=obstaclePosts(o,time+1e-5);
   assert(a.length>=3);a.forEach((p,i)=>{
    assert(Math.abs((b[i].x-p.x)/1e-5-p.vx)<.001);
    assert(Math.abs((b[i].s-p.s)/1e-5-p.v)<.001);
   });
   if(type==='gate')assert(a.every(p=>p.x*o.fast>.7));
  }
 }
 assert.equal(t.surface(t.length*.34,0),'grip');assert.equal(t.surface(t.length*.68,0),'polished');
});
test('bandeira de setor expira no relógio simulado e pode ser desativada',()=>{
 const [t,r]=setup();let b=r.balls[0];b.s=t.length*.4;r.time=5;r.caution(b,4);assert.deepEqual(r.yellowUntil,[0,9,0]);r.flagsEnabled=false;r.caution(b,15);assert.equal(r.yellowUntil[1],9);
});
test('viaduto cruza com altura livre e editor valida circuito original, rejeita pontos próximos',()=>{
 const t=makeTrack(VIADUCT,2026,25,true);let crossing=0;
 for(let i=0;i<t.samples.length;i+=5)for(let j=i+1;j<t.samples.length;j+=5){
  const a=t.samples[i],b=t.samples[j],ds=Math.min(b.s-a.s,t.length-b.s+a.s);
  if(ds>23&&Math.hypot(a.x-b.x,a.z-b.z)<WIDTH+1.5){crossing++;assert(Math.abs(a.y-b.y)>6.5)}
 }
 assert(crossing>0);
 const {config,track}=validateCircuit({...VIADUCT,name:'Meu traçado'},{obstacles:25});assert.match(config.id,/^custom-/);assert.equal(track.obstacles.length,25);
 assert.throws(()=>validateCircuit({name:'Curto',points:[[0,0],[1,1],[2,2],[3,3],[4,4],[5,5]]}),/Afaste/);
});
test('22 esferas terminam com 25 peças avançadas nos sete circuitos, sem NaN',()=>{
 for(const config of [...TRACKS,VIADUCT]){
  const t=makeTrack(config,2026,25,true),r=new Race(t,defaultDrivers(),{retire:false,laps:1});
  assert.equal(t.obstacles.length,25);assert(t.obstacles.some(o=>o.type==='jump'));r.start();
  for(let i=0;i<360/STEP&&r.state!=='finished';i++)r.step();
  assert.equal(r.state,'finished',config.id);assert.equal(r.finishOrder.length,22,config.id);
  assert(r.balls.every(b=>Number.isFinite(b.s+b.h+b.v)&&b.laps===1),config.id);
  assert(r.balls.every(b=>b.bestSector.every(Number.isFinite)),config.id);
 }
});
test('replay confirma ultrapassagem, conserva estados, não move prova e conclui reprodução',()=>{
 const [t,r]=setup();r.state='running';const [a,b]=r.balls;for(const p of r.balls){p.status='active';p.v=10}
 const director=new ReplayDirector();
 for(let i=0;i<=140;i++){r.time=i*.05;a.s=10+r.time*10;b.s=a.s+(r.time<4?-1:1);a.x=-1;b.x=1;director.capture(r)}
 assert(director.latest);assert.equal(director.latest.type,'overtake');assert.equal(director.latest.ids[0],b.id);
 const live=[r.time,a.s,b.s,a.q.slice()];assert(director.start(false));let picture=director.tick(.1,r);
 assert(picture.time<r.time);assert(picture.replayPlan.ids.includes(b.id));picture.balls[0].s=-99;assert.deepEqual([r.time,a.s,b.s,a.q.slice()],live);
 for(let i=0;i<80;i++)director.tick(.1,r);assert.equal(director.playing,null);
 r.reset('race');director.sync(r);assert.equal(director.latest,null);
});
test('campeonato pontua somente etapa oficial, desempata por melhores chegadas, DNF não pontua',()=>{
 const drivers=defaultDrivers().slice(0,4),season=makeSeason({id:'s',name:'Teste',rounds:[TRACKS[0],TRACKS[1]],drivers,rules:{laps:1},points:parsePoints('10,6,4,2'),teams:['A','B'],fastestBonus:true});
 const row=(id,position,status,best)=>({id,position,status,best,name:drivers[id-1].name,color:drivers[id-1].color});
 const res=(round,ids)=>({key:'round'+round,mode:'race',seasonId:'s',round,pole:ids[0],rows:ids.map((id,i)=>row(id,i+1,i===3?'retired':'finished',20+i))});
 assert(scoreRound(season,res(0,[1,3,2,4]),0));assert(!scoreRound(season,res(0,[1,3,2,4]),0));assert(scoreRound(season,res(1,[3,1,4,2]),1));
 const rank=seasonStandings(season);assert.equal(rank.drivers[0].points,17);assert.equal(rank.drivers[1].points,17);assert.equal(rank.drivers[0].id,1);assert.equal(rank.teams[0].points,21);assert.equal(rank.drivers.find(d=>d.id===4).dnf,1);
 assert.equal(season.results[0].rows[3].points,0);assert.throws(()=>parsePoints('10,20'));
});
test('arquivo de resultados preserva melhor volta e mede diferença exata de chegada',()=>{
 const [t,r]=setup();r.balls.forEach((b,i)=>Object.assign(b,{status:'finished',finish:42+i*.043,best:40+i,laps:1}));r.state='finished';r.time=43;
 const result=summarizeRace(r,{seed:2026,date:'x'});
 assert(Math.abs(result.photo-.043)<1e-8);const store=emptyArchive();archiveResult(store,result);archiveResult(store,result);assert.equal(store.history.length,1);assert.equal(store.records[0].best,40);
 const slower={...result,key:'y',record:{...result.record,best:45}};archiveResult(store,slower);assert.equal(store.records[0].best,40);
});
