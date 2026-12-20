import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TRACKS,ALL_TRACKS,GP_TRACKS,makeTrack,Race,defaultDrivers,STEP} from '../physics.js';
import {GP_CALENDAR,GP_LAYOUTS,trackGroups,trackLabel} from '../grand-prix.js';
import {VIADUCT,validateCircuit,worldPoints,defaultFeatures} from '../circuits.js';
import {makeSeason,MAX_ROUNDS,refreshPendingGPLayouts} from '../championship.js';
import {televisionView} from '../renderer.js';

const advance=(r,seconds)=>{for(let i=0;i<seconds/STEP&&r.state!=='finished';i++)r.step()};
test('calendário de 2025 tem 24 circuitos sem duplicações e preserva IDs antigos',()=>{
 assert.equal(GP_CALENDAR.length,24);assert.equal(GP_LAYOUTS.length,24);assert.equal(ALL_TRACKS.length,27);
 assert.deepEqual(GP_TRACKS.map(c=>c.id),GP_CALENDAR.map(c=>c.id));assert.equal(new Set(ALL_TRACKS.map(c=>c.id)).size,27);
 assert.deepEqual(TRACKS.map(c=>c.id),['serra','porto','canyon','monaco','interlagos','spa']);
 for(const t of GP_TRACKS){assert(t.country&&t.flag&&t.grandPrix);assert(trackLabel(t).includes(t.flag));assert.equal(t.series,'gp2025')}
 const groups=trackGroups([...ALL_TRACKS,VIADUCT,{id:'custom-teste',name:'Minha pista'}]);
 assert.deepEqual(groups.map(g=>g.tracks.length),[24,4,1]);
 assert.equal(groups[0].tracks[0].id,'melbourne');assert.equal(groups[0].tracks.at(-1).id,'yas-marina');
 assert.equal(GP_TRACKS.find(c=>c.id==='interlagos').flag,'🇧🇷');
 assert(GP_TRACKS.find(c=>c.id==='monaco').tunnel);
 assert.equal(makeTrack(GP_TRACKS.find(c=>c.id==='monaco')).tunnels.length,1);
});
test('todos os modelos validam no estúdio, sem dobras ou cruzamentos próximos sem desnível',()=>{
 for(const c of GP_TRACKS){
  const t=makeTrack(c,2026,25,true);
  assert(t.length>650&&t.length<3400,c.id);assert.equal(t.obstacles.length,25,c.id);assert(t.samples.some(p=>p.escape),c.id);
  const {track:copy}=validateCircuit({...c,points:worldPoints(c),coordinateScale:1,features:defaultFeatures(c)},{obstacles:0});
  assert(Math.abs(copy.length-t.length)<.01,c.id);
  assert.deepEqual(copy.tunnels,t.tunnels,c.id);
  for(const u of [.05,.16,.20,.5,.87])assert(Math.abs(copy.at(copy.length*u).y-t.at(t.length*u).y)<.001,c.id+' altitude da cópia');
  for(const p of t.samples)for(const side of [-1,1]){
   const a=t.point(p.s,side*(t.boundary(p.s).width+.15)),b=t.point(p.s+t.ds,side*(t.boundary(p.s+t.ds).width+.15));
   assert((b[0]-a[0])*p.tx+(b[2]-a[2])*p.tz>.015,c.id+' '+p.s)
  }
 }
});
test('Suzuka passa por baixo após Degner e por cima na aproximação da 130R, com mais de 8 m de folga',()=>{
 const c=GP_TRACKS.find(c=>c.id==='suzuka'),t=makeTrack(c);assert.equal(c.overpass,true);
 let crossings=0;
 for(let i=0;i<t.samples.length;i+=5)for(let j=i+75;j<t.samples.length;j+=5){
  const a=t.samples[i],b=t.samples[j];if(Math.min(b.s-a.s,t.length-b.s+a.s)<23||Math.hypot(a.x-b.x,a.z-b.z)>7.5)continue;
  crossings++;assert(b.y-a.y>8,'a segunda passagem (130R) deve passar por cima da primeira (Degner)');
 }assert(crossings>0);
});
const reference=JSON.parse(readFileSync(new URL('./fixtures/gp2025-reference.json',import.meta.url),'utf8'));
test('24 percursos: linha de cronometragem, sentido e curvas conferidos com coordenadas geográficas ordenadas',()=>{
 for(const ref of reference){
  const c=GP_TRACKS.find(t=>t.id===ref.id),t=makeTrack(c),samples=t.samples,n=samples.length;
  assert.equal(c.direction,ref.direction);assert.equal(c.referenceSession,ref.session);
  assert.equal(c.turns.length,ref.turns.length);
  const nearest=(point,fraction)=>{
   const i=Math.floor(fraction*n),span=Math.ceil(n*.045);let best=Infinity,phase=0;
   for(let j=-span;j<=span;j++){const idx=(i+j+n)%n,p=samples[idx],d=Math.hypot(p.x-point[0],p.z-point[1]);if(d<best){best=d;phase=p.t}}
   return {best,phase}
  };
  const start=t.at(0),[x,z]=ref.points[0],next=ref.points[1],dx=next[0]-x,dz=next[1]-z;
  assert(Math.hypot(start.x-x,start.z-z)<3.5,c.id+' linha');
  assert((start.tx*dx+start.tz*dz)/Math.hypot(dx,dz)>.82,c.id+' sentido na largada');
  let max=0,prev=-1;
  for(let i=0;i<ref.points.length;i++){const f=i/ref.points.length,p=nearest(ref.points[i],f);max=Math.max(max,p.best);const delta=Math.abs(p.phase-f);assert(Math.min(delta,1-delta)<.018,c.id+' sequência '+i)}
  assert(max<=ref.maxError,c.id+' contorno '+max.toFixed(2)+'m');
  for(const turn of ref.turns){
   const p=nearest(turn.point,turn.fraction);assert(p.best<=ref.maxError+.8,c.id+' curva '+turn.number);
   assert(p.phase>prev,c.id+' curva fora de ordem '+turn.number);prev=p.phase;
  }
  const area=samples.reduce((sum,p,i)=>{const q=samples[(i+1)%n];return sum+p.x*q.z-p.z*q.x},0);
  assert.equal(area>0?'CW':'CCW',ref.direction,c.id);
 }
 const m=GP_TRACKS.find(c=>c.id==='monaco');assert(m.tunnel[0]>m.turns[7].fraction&&m.tunnel[1]<m.turns[9].fraction);
 assert(m.tunnel[0]<m.turns[8].fraction&&m.tunnel[1]>m.turns[8].fraction);
});
test('atualização de GPs pendentes preserva etapas concluídas, originais e regras',()=>{
 const old={id:'sakhir',points:[[0,0],[1,1],[2,0]]},custom={id:'custom-teste',points:[[0,0],[2,2],[1,0]]};
 const season={rounds:[old,old,custom,TRACKS[0]],results:[{rows:[{points:25}]}],rules:{laps:5}};
 const finished=JSON.stringify(season.results);
 assert(refreshPendingGPLayouts(season,GP_TRACKS));assert.deepEqual(season.rounds[0],old);assert.equal(season.rounds[1].geometryRevision,'gp2025-geo-1');
 assert.deepEqual(season.rounds[2],custom);assert.deepEqual(season.rounds[3],TRACKS[0]);assert.equal(JSON.stringify(season.results),finished);
 assert.deepEqual(season.rules,{laps:5});assert.equal(refreshPendingGPLayouts(season,GP_TRACKS),false);
});
test('25 obstáculos avançados em todos os circuitos revisados com cinco sementes, sem zonas protegidas',()=>{
 for(const c of GP_LAYOUTS)for(const seed of [1,2026,7919,987654,2147483647]){
  const t=makeTrack(c,seed,25,true);assert.equal(t.obstacles.length,25,c.id);assert(t.obstacles.some(o=>o.type==='jump'),c.id);
  for(const o of t.obstacles){
   for(const other of t.obstacles)if(o!==other)assert(Math.abs(o.s-other.s)>o.span+other.span+1.4,c.id);
   for(let s=o.s-o.span;s<=o.s+o.span;s+=.3)assert(!t.at(s).lift&&!t.boundary(s).escape&&!t.tunnelAt(s),c.id)
  }
 }
});
test('todos os 24 circuitos revisados completam qualificação e corrida de 22 esferas com 25 obstáculos',()=>{
 for(const config of GP_LAYOUTS){
  const t=makeTrack(config,2026,25,true);
  const r=new Race(t,defaultDrivers(),{driverCount:22,laps:1,qualLaps:1,retire:false,autoRace:false});
  // Qualificação com 22 partidas escalonadas, uma volta oficial.
  r.reset('qual');r.start();advance(r,660);assert.equal(r.state,'finished',config.id+' classificação');
  assert.equal(r.grid.length,22,config.id);assert(r.balls.every(b=>Number.isFinite(b.best)),config.id);
  const grid=r.grid.slice();r.reset('race');assert.deepEqual(r.balls.map(b=>b.id),grid);r.start();advance(r,660);
  assert.equal(r.state,'finished',config.id+' corrida');assert.equal(r.finishOrder.length,22,config.id);assert(r.balls.every(b=>b.laps===1&&Number.isFinite(b.s+b.v+b.h)),config.id);
 }
});
test('câmera de TV enquadra lances de cada circuito revisado',()=>{
 for(const c of GP_LAYOUTS){
  const t=makeTrack(c,2026,25,true),r=new Race(t,defaultDrivers(),{driverCount:2});
  for(const u of [.05,.23,.42,.65,.83,.96]){
   Object.assign(r.balls[0],{s:u*t.length,x:1,status:'active'});Object.assign(r.balls[1],{s:u*t.length-6,x:-1,status:'active'});
   const plan={kind:'battle',ids:[1,2],positions:[1,2],shot:2};
   for(const aspect of [.6,1.6,2.4]){const v=televisionView(t,r,plan,aspect);assert(v.eye.every(Number.isFinite)&&v.target.every(Number.isFinite)&&v.fov>0,c.id)}
  }
 }
});
test('campeonato pode congelar as 24 etapas e mantém limite seguro',()=>{
 const season=makeSeason({name:'GP 2025',rounds:GP_TRACKS,drivers:defaultDrivers().slice(0,2),rules:{laps:1}});
 assert.equal(season.rounds.length,24);assert.equal(season.rounds[20].id,'interlagos');assert.equal(season.rounds[20].flag,'🇧🇷');
 assert.equal(MAX_ROUNDS,32);assert.throws(()=>makeSeason({name:'Longo',rounds:Array(33).fill(GP_TRACKS[0]),drivers:defaultDrivers().slice(0,2),rules:{}}),/32 etapas/);
});
