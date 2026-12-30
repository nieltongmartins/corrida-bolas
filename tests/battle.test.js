import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrack,TRACKS,Race,defaultDrivers,STEP,resizeObstacleMix,obstaclePosts,obstacleContacts,RADIUS} from '../physics.js';
import {POWERS,battleSettings,capsuleRows,capsuleIssue,hasPowerEffect,interpolateBattle} from '../battle.js';
import {ReplayDirector} from '../replay.js';
import {makeProgramFrame} from '../studio-state.js';
import {summarizeRace} from '../championship.js';
const base=TRACKS[0];
function make(settings={},count=3){
 const t=makeTrack(base,2026,0,true,'arcade');
 const r=new Race(t,defaultDrivers(),{laps:1,driverCount:count,competitionLevel:'arcade',battle:{enabled:true,...settings}});
 r.state='running';r.time=1;r.balls.forEach((b,i)=>Object.assign(b,{status:'active',s:34-i*2,x:0,v:8}));return r;
}
test('19 poderes; padrões compatíveis, sorteio determinístico e ajustes sanitizados',()=>{
 assert.equal(Object.keys(POWERS).length,19);assert.equal(battleSettings().enabled,false);
 const r=make(),other=make();assert.deepEqual(Array.from({length:50},()=>r.battle.drawPower(3,3)),Array.from({length:50},()=>other.battle.drawPower(3,3)));
 const config=battleSettings({rows:88,respawn:0,powers:{freeze:{duration:999}}});
 assert.equal(config.rows,24);assert.equal(config.respawn,1);assert.equal(config.powers.freeze.duration,1.5);
 const only=make({powers:Object.fromEntries(Object.keys(POWERS).map(id=>[id,{enabled:id==='turbo'}]))});
 for(let i=0;i<20;i++)assert.equal(only.battle.drawPower(1,3),'turbo');
});
test('três cápsulas por ponto, coleta no cruzamento, reposição e limite de dois',()=>{
 const r=make(),b=r.balls[0],sys=r.battle,c=sys.capsules[0];
 assert.equal(sys.capsules.length,15);assert.equal(sys.capsules[1].s,c.s);assert.equal(sys.capsules[2].s,c.s);
 assert.equal(capsuleIssue(r.track,c.s,r.track.obstacles),'');
 b.s=c.s+.2;b.x=c.x;sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory.length,1);assert.equal(c.readyAt,6);
 sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory.length,1);
 r.time=6;sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory.length,2);assert.equal(c.readyAt,11);
 r.time=12;sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory.length,2);assert.equal(c.readyAt,11);
 r.pause();r.step(3);assert.equal(r.time,12);r.reset('race');assert.equal(r.battle.capsules[0].readyAt,0);assert.equal(r.balls[0].battle.inventory.length,0);
 r.reset('qual');assert.equal(r.battle,null);r.reset('test');assert.equal(r.battle,null);
});
test('todos os 19 poderes são utilizáveis e consomem exatamente um espaço',()=>{
 for(const id of Object.keys(POWERS)){
  const r=make(),b=r.balls[1],sys=r.battle;b.battle.inventory=[id,'turbo'];
  assert(sys.use(r,b,id,sys.context(r,b,r.balls)),id);
  assert.equal(b.battle.inventory.length,1,id);assert.equal(b.battle.stats.used,1,id);assert.equal(b.battle.nextUse,4,id);
  assert.equal(sys.use(r,b,'turbo',sys.context(r,b,r.balls)),false);
 }
});
test('IA usa ataque em alcance, guarda turbo em curva, usa em reta e escudo quando ameaçada',()=>{
 const r=make(),sys=r.battle,[a,b]=r.balls;b.battle.inventory=['freeze'];sys.update(r,STEP);
 assert.equal(b.battle.inventory.length,0);assert.equal(sys.projectiles.length,1);assert(!hasPowerEffect(a,r.time,'freeze'));
 for(let i=0;i<40&&!hasPowerEffect(a,r.time,'freeze');i++){r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls)}
 assert(hasPowerEffect(a,r.time,'freeze'));assert.equal(sys.projectiles.length,0);assert.equal(b.battle.stats.hits,1);
 const c={ahead:[],behind:[],close:[],rivals:[],safe:false,threat:false,finish:false};
 assert.equal(sys.score(b,'turbo',c,r.time),0);assert(sys.score(b,'turbo',{...c,safe:true},r.time)>.6);
 assert(sys.score(b,'shield',{...c,threat:true},r.time)>.9);
});
test('escudo e reflexão bloqueiam, efeito expira, imunidade impede ataques encadeados',()=>{
 const r=make(),sys=r.battle,[a,b]=r.balls;
 sys.apply(b,'shield',r.time,5,1);assert.equal(sys.hit(r,a,b,'freeze',1,1),false);assert.equal(b.battle.stats.defended,1);
 sys.apply(b,'reflect',r.time,5,1);assert.equal(sys.hit(r,a,b,'freeze',1,1),false);assert(hasPowerEffect(a,r.time,'freeze'));
 assert.equal(sys.hit(r,b,a,'shock',3,1),false);
 sys.motion(r,a,STEP);assert(a.v<=.18);
 r.time=2.1;sys.update(r,STEP);assert(!hasPowerEffect(a,r.time,'freeze'));assert(a.v>=3);assert.equal(sys.hit(r,b,a,'shock',2,1),false);
 r.time=5;assert(sys.hit(r,b,a,'shock',2,1));
});
test('massa retorna ao original; fantasma não colide com esferas',()=>{
 const r=make(),sys=r.battle,[a,b]=r.balls;const mass=a.mass;
 sys.apply(a,'heavy',r.time,1,1);sys.update(r,STEP);assert(a.mass>mass);
 r.time+=2;sys.update(r,STEP);assert.equal(a.mass,mass);
 r.balls[2].status='retired';a.s=b.s+.5;a.x=b.x;sys.apply(a,'ghost',r.time,2,1);let positions=[a.s,b.s];r.collide();assert.deepEqual([a.s,b.s],positions);
});
test('composição de obstáculos não substitui tipos: 25 rampas, mistura e pista curta',()=>{
 const t=makeTrack(base,2026,25,true,'arcade',{mode:'custom',counts:{boost:25}});
 assert.equal(t.obstacles.length,25);assert(t.obstacles.every(o=>o.type==='boost'));
 const mixed=makeTrack(base,2026,10,true,'arcade',{mode:'custom',distribution:'uniform',counts:{boost:6,brake:4}});
 assert.equal(mixed.obstacles.filter(o=>o.type==='boost').length,6);assert.equal(mixed.obstacles.filter(o=>o.type==='brake').length,4);
 assert.deepEqual(resizeObstacleMix({mode:'custom',counts:{boost:20,brake:5}},10).counts.brake,2);
 const short=makeTrack(TRACKS[2],2026,25,true,'arcade',{mode:'custom',counts:{brake:25}});
 assert(short.obstacles.every(o=>o.type==='brake'));assert(short.placedRandomCount<=25);
 const a=makeTrack(base,2026,0,true,'arcade'),cfg={...base,features:[{type:'capsule',start:capsuleRows(a,1)[0].s/a.length}]};
 const manual=makeTrack(cfg,2026,10,true,'arcade',{mode:'custom',counts:{boost:10}});
 assert.equal(capsuleRows(manual,0).length,3);
 assert.equal(capsuleIssue(manual,capsuleRows(manual,0)[0].s,manual.obstacles),'');
});
test('rampas aceleram/desaceleram efetivamente sem contatos sólidos',()=>{
 function run(type){
  const t=makeTrack(base,2026,1,true,'arcade',{mode:'custom',counts:{[type]:1}});
  const r=new Race(t,defaultDrivers(),{driverCount:1,competitionLevel:'arcade'});
  const b=r.balls[0],o=t.obstacles[0];Object.assign(b,{status:'active',s:o.s-.25,x:0,v:10});r.state='running';
  for(let i=0;i<15;i++)r.step(STEP);
  assert.equal(b.obstacleHits,0);return b.v;
 }
 assert(run('boost')>run('brake')+1);
});
test('corrida real Arcade com poderes termina sem fabricar chegadas',()=>{
 const t=makeTrack(base,2026,8,true,'arcade'),r=new Race(t,defaultDrivers(),{laps:1,driverCount:8,competitionLevel:'arcade',battle:{enabled:true},finishGrace:45});
 r.start();for(let i=0;i<120*240&&r.state!=='finished';i++)r.step(STEP);
 assert.equal(r.state,'finished');assert(r.balls.every(b=>b.status==='finished'&&Number.isFinite(b.finish)));
 assert(r.balls.reduce((n,b)=>n+b.battle.stats.collected,0)>5);assert(r.balls.reduce((n,b)=>n+b.battle.stats.used,0)>3);
 const result=summarizeRace(r);assert(result.battleEnabled);assert(result.rows.every(b=>b.powerStats));
});

test('ataque percorre pista, não acerta atrás, em outro ramal/volta, e redemoinho afeta até três alvos',()=>{
 const r=make({},6),sys=r.battle,[a,b,c,d,e,f]=r.balls;
 Object.assign(a,{s:44});Object.assign(b,{s:40});Object.assign(c,{s:36});Object.assign(d,{s:31});Object.assign(e,{s:40,routeId:'ramal'});Object.assign(f,{s:40+r.track.length});
 d.battle.inventory=['twister'];assert(sys.use(r,d,'twister',sys.context(r,d,r.balls)));
 assert(!hasPowerEffect(a,r.time,'twister'));assert.equal(sys.projectiles.length,1);
 const recorder=new ReplayDirector();recorder.capture(r);
 const first=recorder.frames[0].battle.projectiles[0];assert.equal(first.s,31);
 for(let i=0;i<360&&sys.projectiles.length;i++){r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls)}
 assert.equal(d.battle.stats.hits,3);assert.equal(e.battle.stats.received,0);assert.equal(f.battle.stats.received,0);
 assert.equal(sys.bursts.length>=1,true);assert.equal(first.s,31);
});
test('sorteio dá vantagens de recuperação para retardatários e mantém desativados fora do sorteio',()=>{
 const a=make(),b=make(),c=make({balanced:false});
 const sample=(sys,rank,gap)=>{let n=0;for(let i=0;i<8000;i++)if(['phantomSpeed','super','superturbo','turbo','magnet'].includes(sys.drawPower(rank,12,gap)))n++;return n};
 const front=sample(a.battle,1,0),back=sample(b.battle,12,100);
 assert(back>front*1.7,[front,back]);assert.equal(sample(c.battle,1,0)>0,true);
 assert.equal(battleSettings({rows:0}).rows,0);
 const t=a.track,rows=capsuleRows(t,15,'random',123),other=capsuleRows(t,15,'random',324);
 assert.equal(rows.length,45);assert.equal(capsuleRows(t,10,'random',123).length,30);assert.equal(capsuleRows(t,0).length,0);
 assert.notDeepEqual(rows,other);assert.deepEqual(rows,capsuleRows(t,15,'random',123));
 for(const row of rows.filter((_,i)=>i%3===0))assert.equal(capsuleIssue(t,row.s,t.obstacles),'');
});
test('velocidade fantasma atravessa obstáculo/esfera, retém paredes e volta à física normal',()=>{
 const t=makeTrack(base,2026,1,true,'arcade',{mode:'custom',counts:{pin:1}});
 const r=new Race(t,defaultDrivers(),{driverCount:2,competitionLevel:'arcade',battle:{enabled:true}}),sys=r.battle,[a,b]=r.balls;
 const o=t.obstacles[0],pin=obstaclePosts(o,0)[0];r.time=1;
 Object.assign(a,{status:'active',s:pin.s,x:pin.x,v:8});
 Object.assign(b,{status:'active',s:pin.s,x:pin.x,v:8});
 sys.apply(a,'phantomSpeed',r.time,1,1);assert(obstacleContacts(t,a,o,r.time).length);
 const pos=[a.s,a.x];assert.equal(r.obstacleContact(a),false);assert.deepEqual([a.s,a.x],pos);
 const before=a.v;assert.equal(sys.motion(r,a,.1),28);assert(a.v>before);
 const v=a.v; r.collide();assert.equal(a.v,v);
 a.x=t.widthAt(a.s)/2+1;a.vx=4;r.wallContact(a);assert(a.x<t.widthAt(a.s)/2);
 r.time=3;sys.update(r,STEP);r.time=4;
 Object.assign(a,{s:pin.s,x:pin.x,v:8});r.obstacleContact(a);
 assert(!hasPowerEffect(a,r.time,'phantomSpeed'));assert(obstacleContacts(t,a,o,r.time).every(k=>k.depth<.01));
});
test('projéteis são serializados para TV/replay e interpolados sem tocar na corrida',()=>{
 const r=make(),sys=r.battle,[target,source]=r.balls;source.battle.inventory=['brakeOrb'];
 assert(sys.use(r,source,'brakeOrb',sys.context(r,source,r.balls)));
 const f=()=>makeProgramFrame(r,null,{mode:'follow',selected:source.id},{},null,1);
 const a=f().battle;r.time+=.01;sys.advanceProjectiles(r,.01,r.balls);const b=f().battle;
 assert.notEqual(a.projectiles[0].s,b.projectiles[0].s);
 const middle=interpolateBattle(a,b,.5).projectiles[0];assert(middle.s>a.projectiles[0].s&&middle.s<b.projectiles[0].s);
 assert(!('hitIds' in a.projectiles[0]));
});
