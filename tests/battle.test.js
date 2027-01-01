import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrack,TRACKS,Race,defaultDrivers,STEP,resizeObstacleMix,obstaclePosts,obstacleContacts,RADIUS} from '../physics.js';
import {CROSSROADS} from '../circuits.js';
import {POWERS,battleSettings,capsuleRows,capsuleIssue,hasPowerEffect,interpolateBattle,rotatingPowerId} from '../battle.js';
import {ReplayDirector} from '../replay.js';
import {ProgramFrameBuffer} from '../studio-motion.js';
import {makeProgramFrame} from '../studio-state.js';
import {summarizeRace} from '../championship.js';
const base=TRACKS[0];
function make(settings={},count=3){
 const t=makeTrack(base,2026,0,true,'arcade');
 const r=new Race(t,defaultDrivers(),{laps:1,driverCount:count,competitionLevel:'arcade',battle:{enabled:true,...settings}});
 r.state='running';r.time=1;r.balls.forEach((b,i)=>Object.assign(b,{status:'active',s:34-i*2,x:0,v:8}));return r;
}
test('51 poderes; padrões compatíveis, sorteio determinístico e ajustes sanitizados',()=>{
 assert.equal(Object.keys(POWERS).length,51);assert.equal(battleSettings().enabled,false);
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
test('todos os 51 poderes são utilizáveis e consomem exatamente um espaço',()=>{
 for(const id of Object.keys(POWERS)){
  const r=make(),b=r.balls[1],sys=r.battle;b.battle.inventory=[id,'turbo'];r.balls[0].battle.inventory=['shield'];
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
 const sample=(sys,rank,gap)=>{let n=0;for(let i=0;i<8000;i++)if(['phantomSpeed','super','superturbo','turbo','magnet','progressiveTurbo','leaderHunter','portal','rivalSwap'].includes(sys.drawPower(rank,12,gap)))n++;return n};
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

test('símbolos revelam o item real, permanecem estáveis e modo surpresa preserva sorteio individual',()=>{
 const r=make(),b=r.balls[0],sys=r.battle,c=sys.capsules[0],power=c.powerId;
 assert(POWERS[power]);assert(battleSettings().reveal);assert.equal(battleSettings({reveal:false}).reveal,false);
 r.balls.reverse();sys.refreshCapsules(r);assert.equal(c.powerId,power);
 b.s=c.s+.2;b.x=c.x;sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory[0],power);assert.equal(c.powerId,null);
 r.time=c.readyAt;sys.refreshCapsules(r);assert(POWERS[c.powerId]);
 const mystery=make({reveal:false});assert.equal(mystery.battle.capsules[0].powerId,undefined);
 const capsule=mystery.battle.capsules[0],a=mystery.balls[0];a.s=capsule.s+.3;a.x=capsule.x;
 mystery.battle.drawPower=()=> 'progressiveTurbo';mystery.battle.collect(mystery,a,capsule.s-.1,a.x);assert.equal(a.battle.inventory[0],'progressiveTurbo');
});
test('roubo deixa exatamente o item perdido no chão para outra esfera e não duplica inventário',()=>{
 const r=make(),[a,b,c]=r.balls,sys=r.battle;
 a.battle.inventory=['super','shield'];b.battle.inventory=['steal'];assert(sys.use(r,b,'steal',sys.context(r,b,r.balls)));
 for(let i=0;i<100&&sys.projectiles.length;i++){r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls)}
 assert.deepEqual(a.battle.inventory,['shield']);assert.equal(sys.drops.length,1);assert.equal(sys.drops[0].powerId,'super');assert.equal(b.battle.inventory.length,0);
 const d=sys.drops[0];r.time=d.readyAt;a.s=d.s+.2;a.x=d.x;sys.collect(r,a,d.s-.2,d.x);assert.equal(sys.drops.length,1);
 c.s=d.s+.2;c.x=d.x;sys.collect(r,c,d.s-.2,d.x);assert.deepEqual(c.battle.inventory,['super']);assert.equal(sys.drops.length,0);
});
test('caçador mira o líder, ataque triplo agenda três tiros e onda traseira anda para trás',()=>{
 const r=make({},4),sys=r.battle,[a,b,c,d]=r.balls;Object.assign(a,{s:120});Object.assign(b,{s:36});Object.assign(c,{s:32});Object.assign(d,{s:29});
 c.battle.inventory=['leaderHunter'];assert(sys.use(r,c,'leaderHunter',sys.context(r,c,r.balls)));assert.equal(sys.projectiles[0].target,a.id);
 b.battle.inventory=['rearShock'];assert(sys.use(r,b,'rearShock',sys.context(r,b,r.balls)));const rear=sys.projectiles.find(p=>p.id==='rearShock'),start=rear.s;
 r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls);assert(rear.s<start);
 d.battle.inventory=['triple'];assert(sys.use(r,d,'triple',sys.context(r,d,r.balls)));const triple=sys.projectiles.filter(p=>p.id==='triple');
 assert.equal(triple.length,3);assert(triple[2].readyAt>triple[1].readyAt&&triple[1].readyAt>triple[0].readyAt);
 for(let i=0;i<600&&sys.projectiles.length;i++){r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls)}
 assert(a.battle.stats.received>0);
});
test('superímã aumenta alcance real de coleta, turbo progressivo cresce com a distância ao líder',()=>{
 const r=make(),sys=r.battle,[a,b]=r.balls,c=sys.capsules.find(c=>c.x<0);
 b.s=c.s+.2;b.x=c.x+1.9;sys.capsules=[c];sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory.length,0);
 sys.apply(b,'superMagnet',r.time,6,1);sys.collect(r,b,c.s-.2,b.x);assert.equal(b.battle.inventory.length,1);
 b.s=50;b.x=0;b.v=8;sys.apply(b,'progressiveTurbo',r.time,5,1);a.s=b.s+2;sys.motion(r,b,.1);const close=b.v-8;
 b.v=8;a.s=b.s+95;sys.motion(r,b,.1);assert(b.v-8>close);
});
test('inversor troca a vantagem sem cruzar sensores de chegada, portal usa deslocamento configurável e volta fica inválida para recorde',()=>{
 const r=make(),sys=r.battle,[a,b,c]=r.balls;Object.assign(a,{s:100,lapStart:0,nextSensor:8});Object.assign(b,{s:35,lapStart:0,nextSensor:4});c.status='retired';
 const originalA=a.s,originalB=b.s;
 assert(sys.hit(r,b,a,'rivalSwap',1.3,1));assert(b.s>a.s);assert(Math.abs(b.s-originalA)<3);assert(Math.abs(a.s-originalB)<3);
 assert.equal(a.laps,0);assert.equal(b.laps,0);assert(b.powerLapInvalid&&a.powerLapInvalid);assert.equal(b.powerWarp,1);
 const original=b.s;const portal={id:1,s:original+.1,x:b.x,routeId:null,absolute:true,radius:2,direction:1,seconds:5,readyAt:r.time,until:r.time+10};
 sys.portals=[portal];b.s+=.2;sys.collect(r,b,original,b.x);assert.equal(sys.pendingPortals.length,1);sys.resolvePortals(r);assert(b.s>original);assert.equal(b.powerWarp,2);assert.equal(sys.portals.length,0);assert.equal(b.laps,0);
 const far=r.powerDestination(b,r.track.length+200,b.x,[b.id]);assert(far.s<r.track.length);
 const start=r.powerDestination(b,-100,b.x,[b.id]);assert(start.s>0);
 const otherLap={...a,laps:1};assert.equal(sys.hit(r,b,otherLap,'rivalSwap',1,1),false);
 // Restore near the line and record a legitimate physical finish; warped lap is not a record.
 r.moveByPower(b,far);const old=b.s;b.s=r.track.length+.1;r.time=30;r.recordCrossings(b,old,STEP);assert.equal(b.laps,1);assert.equal(b.best,Infinity);assert.equal(b.status,'finished');
});
test('portal de retorno respeita a volta; defesa impede o inversor',()=>{
 const r=make({portalSeconds:7}),sys=r.battle,[a,b,c]=r.balls;
 a.s=125;b.s=65;c.status='retired';sys.apply(a,'shield',r.time,5,1);
 assert.equal(sys.hit(r,b,a,'rivalSwap',1,1),false);assert.equal(a.s,125);assert.equal(b.s,65);
 const portal={s:65.1,x:b.x,routeId:null,absolute:true,radius:2,direction:-1,seconds:sys.settings.portalSeconds,readyAt:r.time,until:r.time+12};
 sys.portals=[portal];b.s=65.2;sys.collect(r,b,65,b.x);sys.resolvePortals(r);assert(b.s<65&&b.s>0);assert.equal(b.laps,0);assert.equal(b.powerWarp,1);
});

test('TV/replay mantêm portais, itens e saltos de posição sem interpolar através do cenário',()=>{
 const r=make(),sys=r.battle,[a,b]=r.balls;sys.drops.push({id:10001,powerId:'turbo',s:40,x:0,absolute:true,routeId:null,readyAt:1,until:19});
 sys.portals.push({id:1,s:34,x:0,absolute:true,routeId:null,direction:1,radius:1.6,seconds:5,readyAt:1,until:13});
 const f=()=>makeProgramFrame(r,null,{mode:'chase',selected:b.id},{},null,1),before=f();
 assert.equal(before.battle.drops[0].powerId,'turbo');assert.equal(before.battle.portals[0].direction,1);
 const recorder=new ReplayDirector();recorder.capture(r);const capture=recorder.frames[0];
 const dest=r.powerDestination(b,95,0,[b.id]);r.moveByPower(b,dest);r.time+=.2;sys.drops[0].powerId='shield';sys.portals[0].spent=true;
 const after=f();assert.equal(before.battle.drops[0].powerId,'turbo');assert.equal(capture.battle.drops[0].powerId,'turbo');assert.equal(before.battle.portals[0].spent,undefined);
 const frames=new ProgramFrameBuffer(false);frames.push(before,0);frames.push(after,100);const mid=frames.sample(110).balls.find(a=>a.id===b.id);
 assert([before.balls.find(a=>a.id===b.id).s,dest.s].includes(mid.s));
});

test('descarte de dois: rotação determinística a cada 0,5 s, somente poderes elegíveis, sem prazo fixo',()=>{
 const powers=Object.fromEntries(Object.keys(POWERS).map(id=>[id,{enabled:['turbo','shield','super','freeze'].includes(id),weight:id==='freeze'?0:5}]));
 const r=make({powers}),sys=r.battle,[a,b]=r.balls;
 a.battle.inventory=['turbo','shield'];assert(sys.discardSlots(r,a,[0,1]));assert.equal(a.battle.stats.discarded,2);
 assert.deepEqual(a.battle.inventory,[]);assert.equal(sys.drops.length,2);assert.equal(sys.discardPool.length,3);
 const d=sys.drops[0],start=d.powerId,pool=sys.discardPool;
 assert.equal(rotatingPowerId(d,1.499,pool),start);
 assert.notEqual(rotatingPowerId(d,1.5,pool),start);
 assert.notEqual(rotatingPowerId(d,2,pool),rotatingPowerId(d,1.5,pool));
 assert.equal(rotatingPowerId(d,2.5,pool),start);
 r.time=91;sys.syncDiscards(r);assert.equal(sys.drops.length,2);assert.equal(d.powerId,rotatingPowerId(d,91,pool));
 sys.capsules=[];a.s=d.s+.1;a.x=d.x;sys.collect(r,a,d.s-.1,d.x);assert.equal(a.battle.inventory.length,0);
 b.s=d.s+.1;b.x=d.x;sys.collect(r,b,d.s-.1,d.x);assert.deepEqual(b.battle.inventory,[d.powerId]);assert.equal(b.battle.stats.recovered,1);assert.equal(sys.drops.length,1);
 assert.equal(b.battle.stats.collected,1);
});
test('descarte persiste após uso anterior à reposição; expira só no primeiro uso depois de completar dois slots',()=>{
 const r=make({rows:0}),sys=r.battle,[a,b]=r.balls;
 a.battle.inventory=['shield','turbo'];assert(sys.discardSlots(r,a,[0]));const d=sys.drops[0];
 assert(!d.refilled);assert(sys.use(r,a,'turbo',sys.context(r,a,r.balls)));assert(sys.drops.includes(d));
 const collect=(id,s)=>{sys.capsules=[{id:1,s,x:0,powerId:id,readyAt:0}];a.s=s+.1;a.x=0;sys.collect(r,a,s-.1,0)};
 r.time=5;collect('shield',50);assert(!d.refilled);
 collect('turbo',52);assert(d.refilled);assert(sys.drops.includes(d));
 // Stolen after refill still counts as refill, but does not count as use.
 assert(sys.dropPower(r,a));assert(sys.drops.includes(d));
 assert(sys.use(r,a,'turbo',sys.context(r,a,r.balls)));assert(!sys.drops.includes(d));
 assert.equal(sys.drops.length,1);assert.equal(sys.drops[0].powerId,'shield');
});
test('IA preserva poderes valiosos e descarta quando há coleta melhor; uma ou duas vagas e opção desligada',()=>{
 const r=make({rows:0}),sys=r.battle,[a]=r.balls;
 const ctx={...sys.context(r,a,[a]),safe:false,catchup:true,finish:false,grounded:true,close:[],ahead:[],behind:[],targets:[],rivals:[],group:[a],threat:false,obstacle:true};
 a.battle.inventory=['mine','vortex'];a.battle.nextUse=100;
 sys.capsules=[];assert(!sys.tryDiscard(r,a,ctx));assert.equal(a.battle.inventory.length,2);
 sys.capsules=[{id:1,s:a.s+5,x:a.x,powerId:'phantomSpeed',readyAt:0}];
 assert(sys.tryDiscard(r,a,ctx));assert.equal(a.battle.inventory.length,1);assert.equal(sys.drops.length,1);
 assert(!sys.tryDiscard(r,a,ctx));
 const q=make({rows:0}),t=q.battle,[b]=q.balls;
 b.battle.inventory=['mine','vortex'];b.battle.nextUse=100;
 t.capsules=[{id:1,s:b.s+5,x:b.x,powerId:'phantomSpeed',readyAt:0},{id:2,s:b.s+11,x:b.x,powerId:'progressiveTurbo',readyAt:0}];
 assert(t.tryDiscard(q,b,ctx));assert.equal(b.battle.inventory.length,0);
 q.time+=5;b.battle.inventory=['mine','vortex'];assert(!t.discardSlots(q,b,[0,1]));assert.equal(t.drops.length,2);
 b.status='finished';t.syncDiscards(q);assert.equal(t.drops.length,0);
 const v=make({discard:false}),w=v.balls[0];w.battle.inventory=['mine','vortex'];assert(!v.battle.discardSlots(v,w,[0,1]));assert.equal(w.battle.inventory.length,2);
 const y=make(),z=y.balls[0];z.battle.inventory=['super','phantomSpeed'];y.battle.capsules=[{id:1,s:z.s+5,x:z.x,readyAt:0,powerId:'mine'}];assert(!y.battle.tryDiscard(y,z,ctx));
});
test('decisão automática descarta durante intervalo de uso; TV e replay preservam a roleta e coleta em modo surpresa',()=>{
 const r=make({rows:0}),sys=r.battle,[a,b]=r.balls;
 a.battle.inventory=['mine','mine'];a.battle.nextUse=100;
 sys.capsules=[{id:1,s:a.s+5,x:a.x,powerId:'super',readyAt:0}];
 const original=sys.context.bind(sys);sys.context=(race,ball,group)=>ball===a?{...original(race,ball,group),grounded:true,catchup:true,finish:false,safe:false,behind:[],close:[],threat:false}:original(race,ball,group);
 sys.update(r,STEP);assert.equal(a.battle.inventory.length,1);
 const d=sys.drops[0],f=makeProgramFrame(r,null,{mode:'chase',selected:a.id},{},null,1),rec=new ReplayDirector();rec.capture(r);
 assert.deepEqual(f.battle.discardPool,sys.discardPool);assert.equal(rec.frames[0].battle.drops[0].ownerId,a.id);
 r.time+=.5;sys.syncDiscards(r);assert.notEqual(f.battle.drops[0].powerId,d.powerId);assert.equal(rotatingPowerId(f.battle.drops[0],r.time,f.battle.discardPool),d.powerId);
 sys.settings.reveal=false;sys.capsules=[];b.s=d.s+.1;b.x=d.x;sys.collect(r,b,d.s-.1,d.x);assert.deepEqual(b.battle.inventory,[d.powerId]);
 assert(!sys.drops.includes(d));
});

test('alcance adaptativo: cada projétil frontal pode mirar a centenas de metros e alcançar adversário em movimento',()=>{
 for(const id of ['freeze','shock','brakeOrb','twister','missile','leaderHunter','triple','steal']){
  const r=make({},2),sys=r.battle,[target,source]=r.balls;
  source.s=34;source.battle.inventory=[id];target.s=source.s+350;target.v=23;target.battle.inventory=['turbo'];
  const ctx=sys.context(r,source,r.balls);
  assert.equal(sys.aim(source,id,ctx,r.time),target,id);
  assert(sys.score(source,id,ctx,r.time)>.6,id);
  assert(sys.use(r,source,id,ctx),id);
  const p=sys.projectiles[0];assert(p.range>350,id);assert(p.speed>60,id);assert.equal(source.battle.stats.hits,0,id);
  for(let i=0;i<20/STEP&&!source.battle.stats.hits&&sys.projectiles.length;i++){
   r.time+=STEP;
   const q=r.track.at(target.s);target.s+=target.v*STEP/Math.max(.5,(q.metric||1));
   sys.advanceProjectiles(r,STEP,r.balls);
  }
  assert(source.battle.stats.hits>0,id);assert(target.battle.stats.received>0,id);
 }
});
test('alcance e velocidade aumentam com a desvantagem; mira respeita direção, invulnerabilidade e alvo',()=>{
 const sample=gap=>{
  const r=make({},2),sys=r.battle,[target,source]=r.balls;
  source.s=30;source.battle.inventory=['freeze'];target.s=30+gap;
  assert(sys.use(r,source,'freeze',sys.context(r,source,r.balls)));
  return sys.projectiles[0];
 };
 const close=sample(8),medium=sample(100),far=sample(800);
 assert(close.range<medium.range&&medium.range<far.range);
 assert(close.speed<medium.speed&&medium.speed<far.speed);assert(far.range>800);
 const r=make({},4),sys=r.battle,[a,b,c,d]=r.balls;
 a.s=560;b.s=300;c.s=30;d.s=10;b.battle.immuneUntil=r.time+10;
 const ctx=sys.context(r,c,r.balls);
 assert.equal(sys.aim(c,'shock',ctx,r.time),a);
 assert.equal(sys.aim(c,'leaderHunter',ctx,r.time),a);
 assert.equal(sys.aim(c,'rearShock',ctx,r.time),d);
 d.s=1;assert.equal(sys.aim(c,'rearShock',sys.context(r,c,r.balls),r.time),null);
});
test('um ataque distante continua interceptável e não aplica dano antes de chegar',()=>{
 const r=make({},2),sys=r.battle,[target,source]=r.balls;
 source.s=30;target.s=230;source.battle.inventory=['missile'];
 assert(sys.use(r,source,'missile',sys.context(r,source,r.balls)));
 sys.apply(target,'shield',r.time,10,1);
 r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls);
 assert.equal(target.battle.stats.defended,0);
 for(let i=0;i<10/STEP&&sys.projectiles.length;i++){r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls)}
 assert.equal(target.battle.stats.defended,1);assert.equal(source.battle.stats.hits,0);
});

test('projétil de longo alcance percorre a entrada física de um ramal e não atravessa a separação lateral',()=>{
 const t=makeTrack(CROSSROADS,0,0,true),r=new Race(t,defaultDrivers(),{driverCount:2,battle:{enabled:true},laps:2});
 r.state='running';r.time=1;
 const [target,source]=r.balls,branch=t.routes[0],sys=r.battle;
 Object.assign(target,{status:'active',s:(branch.start+branch.end)/2,x:0,routeId:branch.id,v:0});
 Object.assign(source,{status:'active',s:branch.start+5,x:0,routeId:null,v:8});
 assert.equal(sys.aim(source,'freeze',sys.context(r,source,r.balls),r.time),null);
 source.s=branch.start-35;source.battle.inventory=['freeze'];
 assert(sys.use(r,source,'freeze',sys.context(r,source,r.balls)));
 let entered=false;
 for(let i=0;i<15/STEP&&sys.projectiles.length;i++){
  r.time+=STEP;sys.advanceProjectiles(r,STEP,r.balls);
  if(sys.projectiles[0]?.routeId===branch.id)entered=true;
 }
 assert(entered);assert.equal(source.battle.stats.hits,1);
});
test('inversor busca adversário distante, mas conserva a regra da mesma volta',()=>{
 const r=make({},2),sys=r.battle,[a,b]=r.balls;
 a.s=250;b.s=34;b.battle.inventory=['rivalSwap'];
 a.laps=1;assert.equal(sys.aim(b,'rivalSwap',sys.context(r,b,r.balls),r.time),null);
 a.laps=0;assert(sys.use(r,b,'rivalSwap',sys.context(r,b,r.balls)));assert(sys.projectiles[0].range>216);
});

test('Pelotão em trilhos Extreme mantém coordenadas válidas e sai pelo outro lado',()=>{
 for(const type of ['infernoLoop','helix','skyArch','rift']){
  const t=makeTrack(base,7,0,true,'arcade',{challenge:{mode:'extreme',modules:[type]}});
  const s=t.sections[0].s;
  const r=new Race(t,defaultDrivers(),{driverCount:6,competitionLevel:'arcade'});
  r.state='running';
  r.balls.forEach((b,i)=>Object.assign(b,{s:s-11-2*Math.floor(i/2),x:i%2?1:-1,v:12,status:'active',progressMark:s-15}));
  for(let i=0;i<1800&&r.balls.some(b=>b.s<s+11);i++){
   r.step();
   for(const b of r.balls)assert(t.center(b.s,b.x).every(Number.isFinite),type);
  }
  for(const b of r.balls)assert(b.s>s+10,type+' '+(b.s-s));
 }
});
