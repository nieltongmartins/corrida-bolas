import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,defaultDrivers,makeTrack,ALL_TRACKS,TRACKS,STEP,RADIUS,competitionRules,cornerSpeed,pieceIssue} from '../physics.js';
import {VIADUCT,defaultFeatures} from '../circuits.js';
import {summarizeRace,archiveResult,emptyArchive} from '../championship.js';
const base=TRACKS[0];
test('Arcade é padrão inclusive para preferências anteriores; os três níveis aplicam regras coerentes',()=>{
 assert.deepEqual(competitionRules(),{competitionLevel:'arcade',assistance:true,retire:false,realisticEscape:false});
 assert.deepEqual(competitionRules({retire:true,assistance:false,realisticEscape:true}),competitionRules());
 assert.deepEqual(competitionRules({competitionLevel:'competitive'}),{competitionLevel:'competitive',assistance:true,retire:true,realisticEscape:true});
 assert.deepEqual(competitionRules({competitionLevel:'extreme'}),{competitionLevel:'extreme',assistance:false,retire:true,realisticEscape:true});
 assert.deepEqual(competitionRules({competitionLevel:'custom',retire:false,assistance:false,realisticEscape:true}),{competitionLevel:'custom',assistance:false,retire:false,realisticEscape:true});
 const t=makeTrack(base,2026,8,true),a=new Race(t,defaultDrivers(),{competitionLevel:'arcade',retire:true,assistance:false,realisticEscape:true});
 assert.equal(a.retire,false);assert.equal(a.strictEscape,false);assert.equal(a.natural,false);
 const c=new Race(t,defaultDrivers(),{competitionLevel:'competitive'}),e=new Race(t,defaultDrivers(),{competitionLevel:'extreme'});
 assert(c.competitive&&c.strictEscape&&!c.natural);assert(e.natural&&e.strictEscape&&!e.competitive);
 e.reset('qual');assert.equal(e.natural,false);assert.equal(e.strictEscape,false);
});
test('o sorteio competitivo conserva corredores, respeita o teto e preserva todas as peças manuais',()=>{
 for(const config of [...ALL_TRACKS,VIADUCT]){
  const t=makeTrack(config,19,25,true,'competitive'),repeat=makeTrack(config,19,25,true,'competitive');
  assert.deepEqual(t.obstacles,repeat.obstacles,config.id);assert(t.placedRandomCount<=25&&t.placedRandomCount>=1,config.id);assert.equal(t.randomCount,25);
  for(const o of t.obstacles.filter(o=>!o.manual)){
   assert.equal(pieceIssue(t,{start:o.s/t.length,type:o.type}),'',config.id);
   assert(!['rotor','chicane','sweeper'].includes(o.type),config.id);
   for(const other of t.obstacles.filter(p=>p!==o))assert(Math.abs(o.s-other.s)>=o.span+other.span+3-1e-6,config.id);
  }
 }
 const original=makeTrack(base,2026,8,true),chosen=original.obstacles.find(o=>o.type==='pin');
 const custom={...base,features:[...defaultFeatures(base),{type:'pin',start:chosen.s/original.length,side:1,power:1}]};
 const t=makeTrack(custom,2026,25,true,'competitive');
 assert.equal(t.obstacles.filter(o=>o.manual).length,1);
 assert.equal(t.obstacles.find(o=>o.manual).type,'pin');
 assert.equal(makeTrack(base,19,25,true,'arcade').obstacles.length,25);
});
test('competitivo aguarda tentativa natural antes do mecanismo de recuperação; extremo não recebe impulso',()=>{
 const t=makeTrack(base,2026,0,true,'competitive'),p=t.samples.find(p=>p.t>.94&&Math.abs(p.curve)<.001&&Math.abs(p.slope)<.001);
 assert(p);
 for(const level of ['competitive','extreme','arcade']){
  const r=new Race(t,defaultDrivers(),{competitionLevel:level,driverCount:1,flags:false,finishGrace:45});
  r.state='running';const b=r.balls[0];Object.assign(b,{status:'active',s:p.s,x:0,v:0,vx:0,progressMark:p.s,nextSensor:Math.ceil(p.s/t.length*t.sensorCount)});
  for(let i=0;i<5/STEP;i++)r.step();
  if(level==='arcade')assert(b.assists>=1);else assert.equal(b.assists,0);
  for(let i=0;i<6/STEP;i++)r.step();
  if(level==='extreme'){assert.equal(b.assists,0);assert(b.stranded);assert(Math.abs(b.s-p.s)<.1)}
  else {assert(b.assists>=1);assert(b.s>p.s+.85)}
 }
});
test('competitivo protege contatos normais com a borda mas mantém queda real em transposição violenta',()=>{
 const t=makeTrack(base,2026,0,true,'competitive'),p=t.samples.find(p=>t.boundary(p.s).open>.75&&Math.abs(p.curve)>.025),edge=p.width/2-RADIUS,sign=Math.sign(-p.curve),bound=t.boundary(p.s),safe=cornerSpeed(p,.5);
 assert(p);
 const r=new Race(t,defaultDrivers(),{competitionLevel:'competitive',driverCount:2}),b=r.balls[0];
 Object.assign(b,{status:'active',s:p.s,x:sign*(edge+.03),v:safe*.7,vx:sign*.8});
 r.wallContact(b,p.s,{s:p.s,x:sign*(edge-.04),h:0});assert.equal(b.status,'active');assert(Math.abs(b.x)<=edge+.01);
 Object.assign(b,{x:sign*(bound.width+.1),v:2,vx:sign*.5,runoffOverspeed:false});r.wallContact(b);assert.equal(b.status,'active');assert(b.vx*sign<0);
 Object.assign(b,{x:sign*(edge+.05),v:23,vx:sign*8,mass:15});r.wallContact(b,p.s,{s:p.s,x:sign*(edge-.04),h:0});assert(b.runoffOverspeed);assert(Math.abs(b.x)>edge);
 Object.assign(b,{x:sign*(bound.width+.1),v:23,vx:sign*8});r.wallContact(b);assert.equal(b.status,'falling');assert.equal(b.fallKind,'overspeed');
 for(let i=0;i<8/STEP&&b.status==='falling';i++)r.stepFall(b,STEP);assert.equal(b.status,'retired');
 const a=new Race(t,defaultDrivers(),{competitionLevel:'arcade',driverCount:1}),ball=a.balls[0];
 Object.assign(ball,{status:'active',s:p.s,x:sign*(bound.width+.1),v:23,vx:sign*8});a.wallContact(ball);assert.equal(ball.status,'active');
});
test('corridas competitivas reais concluem sem classificação artificial nas pistas de maior preocupação',()=>{
 const drivers=defaultDrivers();for(let i=0;i<4;i++){drivers[i].mass=[3,5,9,15][i];drivers[i].grip=[.42,.50,.63,.72][i]}
 for(const config of TRACKS.filter(c=>['serra','monaco','interlagos','spa'].includes(c.id))){
  const t=makeTrack(config,2026,8,true,'competitive'),r=new Race(t,drivers,{competitionLevel:'competitive',driverCount:4,laps:1,finishGrace:45});
  r.start();for(let i=0;i<Math.max(360,t.length/2+150)/STEP&&r.state!=='finished';i++)r.step();
  assert.equal(r.state,'finished',config.id);assert.equal(r.finishOrder.length,4,config.id);assert(r.balls.every(b=>b.laps>=1&&Number.isFinite(b.finish)&&!b.finishReason),config.id);
 }
});
test('recordes e histórico não misturam regulamentos diferentes',()=>{
 const t=makeTrack(base,2026,0,true),store=emptyArchive();
 for(const level of ['arcade','competitive','extreme']){
  const r=new Race(t,defaultDrivers(),{competitionLevel:level,driverCount:1}),b=r.balls[0];b.best=45;b.laps=1;r.finishBall(b,46);
  const result=summarizeRace(r,{date:level,seed:2026});
  assert.equal(result.competitionLevel,level);archiveResult(store,result);
 }
 assert.equal(store.records.length,3);assert.equal(new Set(store.records.map(r=>r.competitionLevel)).size,3);
});
