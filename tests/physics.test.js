import test from 'node:test';import assert from 'node:assert/strict';import {movingPin,TRACKS,makeTrack,Race,defaultDrivers,sanitizeDrivers,randomizeDrivers,STEP,WIDTH,RADIUS} from '../physics.js';
const advance=(r,seconds)=>{for(let i=0;i<seconds/STEP&&r.state!=='finished';i++)r.step()};
test('seis circuitos fechados, esteiras e áreas de escape',()=>{for(let c of TRACKS){let t=makeTrack(c);assert(t.length>250);assert.deepEqual(t.point(0),t.point(t.length));assert(t.samples.some(p=>p.lift));assert(t.samples.some(p=>p.escape));assert(t.samples.every(p=>Number.isFinite(p.curve)));}});
test('22 esferas, IDs estáveis e valores seguros',()=>{let ds=sanitizeDrivers([{name:'TESTE',color:'#112233',mass:99,grip:-1}]);assert.equal(ds.length,22);assert.equal(ds[0].mass,15);assert.equal(ds[0].grip,.15);assert.equal(ds[0].color,'#112233');assert.equal(ds[21].id,22)});
for(let config of TRACKS)test(config.name+': classificação e corrida terminam e preservam o grid',()=>{let r=new Race(makeTrack(config,2026),defaultDrivers(),{laps:2,qualLaps:1,retire:false});r.reset('qual');r.start();advance(r,420);assert.equal(r.state,'finished');assert.equal(r.grid.length,22);let best=r.standings().map(b=>b.best);assert(best.every(Number.isFinite));assert.deepEqual(best,[...best].sort((a,b)=>a-b));let grid=[...r.grid];r.reset('race');assert.deepEqual(r.balls.map(b=>b.id),grid);r.start();advance(r,550);assert.equal(r.state,'finished');assert.equal(r.finishOrder.length,22);assert(r.balls.every(b=>b.laps===2));});
test('pausa congela tempo e posição; retomada continua',()=>{let r=new Race(makeTrack(TRACKS[0]),defaultDrivers());r.start();advance(r,5);r.pause();let t=r.time,p=r.balls[0].s;advance(r,2);assert.equal(r.time,t);assert.equal(r.balls[0].s,p);r.start();advance(r,1);assert(r.time>t)});
test('massa afeta velocidade por arrasto sem alterar gravidade',()=>{let ds=defaultDrivers();ds[0].mass=3;ds[1].mass=15;let r=new Race(makeTrack(TRACKS[0]),ds);r.reset('qual');r.start();advance(r,17);assert(r.balls[1].v>r.balls[0].v)});
test('saída de pista pode recuperar ou gerar abandono',()=>{let t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers(),{retire:true});r.state='running';let b=r.balls[0];b.status='active';b.s=.23*t.length;b.x=t.boundary(b.s).width+.15;b.v=4;b.vx=1;r.step();assert.equal(b.status,'falling');const from=b.fallPos[1];advance(r,5);assert.equal(b.status,'retired');assert(b.fallPos[1]<from);assert.equal(b.fallPos[1],RADIUS);assert.equal(r.incidents[0].kind,'fell');let r2=new Race(t,defaultDrivers(),{retire:false});r2.state='running';b=r2.balls[0];b.status='active';b.s=.23*t.length;b.x=t.boundary(b.s).width+.15;b.v=4;b.vx=1;r2.step();assert.equal(b.status,'active');assert(b.vx<0)});
test('esteira acelera a esfera e recupera altura',()=>{let t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers());let b=r.balls[0];r.state='running';b.s=.85*t.length;b.status='active';b.v=0;for(let i=0;i<120;i++)r.step();assert(b.v>4);assert(t.at(b.s).y>t.at(.85*t.length).y)});
test('colisão entre esferas transfere velocidade',()=>{let r=new Race(makeTrack(TRACKS[0]),defaultDrivers());let a=r.balls[0],b=r.balls[1];Object.assign(a,{status:'active',s:20,x:0,v:8,vx:0});Object.assign(b,{status:'active',s:20+RADIUS,x:0,v:2,vx:0});r.collide();assert(a.v<8);assert(b.v>2)});

test('rolagem 3D: quatérnion normalizado e rotação nos três eixos em curva inclinada',()=>{
 const t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers(),{driverCount:1,retire:false});r.state='running';const b=r.balls[0];
 Object.assign(b,{s:.19*t.length,x:1,v:8,vx:2,status:'active'});
 const initial=[...b.q];for(let i=0;i<90;i++)r.step();
 assert.notDeepEqual(b.q,initial);assert(Math.abs(Math.hypot(...b.q)-1)<1e-9);assert(b.q.slice(0,3).every(v=>Math.abs(v)>.001),JSON.stringify(b.q));
 assert(b.omega.every(Number.isFinite));
});
test('parede: esfera não atravessa, rebate, perde componente tangencial e adquire rotação',()=>{
 const t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers(),{driverCount:1,wallRestitution:.7,wallFriction:.3});
 const b=r.balls[0];Object.assign(b,{s:.1*t.length,x:WIDTH/2-RADIUS+.2,v:6,vx:4,status:'active'});
 r.wallContact(b);assert(b.x<=WIDTH/2-RADIUS+.000001);assert(b.vx<0);assert(Math.abs(b.vx+2.8)<.15);assert(b.v<6);assert(b.wallHits===1);assert(Math.hypot(...b.omega)>0);
 const velocity=b.vx;r.wallContact(b);assert.equal(b.vx,velocity);
});
test('colisão: resolve penetração longitudinal, transfere momento e gera atrito/impulso',()=>{
 const t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers(),{driverCount:2,ballRestitution:.8});
 const [a,b]=r.balls;Object.assign(a,{status:'active',s:20,x:0,v:8,vx:.8});Object.assign(b,{status:'active',s:20+.65,x:.08,v:2,vx:-.4});
 const before=(a.mass*a.v+b.mass*b.v);r.collide();const after=(a.mass*a.v+b.mass*b.v);
 assert(a.v<8&&b.v>2);assert(Math.abs(after-before)<1.2);assert(Math.hypot(...t.center(a.s,a.x).map((v,i)=>v-t.center(b.s,b.x)[i]))>1.17);assert(a.ballHits>0&&b.ballHits>0);assert(Math.hypot(...a.omega)>0);
});
test('quantidade configurável, inclusive treino solo e manutenção das configurações inativas',()=>{
 const t=makeTrack(TRACKS[0]);for(let n of [1,5,12,22]){const r=new Race(t,defaultDrivers(),{driverCount:n});assert.equal(r.balls.length,n);r.reset('qual');assert.equal(r.balls.length,n)} 
});
test('sensores dão intervalos em tempo real medido, não distância estimada; cada sensor conta uma vez',()=>{
 const t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers(),{driverCount:2}),[a,b]=r.balls,spacing=t.length/t.sensorCount;
 for(let x of [a,b]){x.status='active';x.s=spacing+.1}
 r.time=3;r.recordCrossings(a,-.01,1);r.time=4.25;r.recordCrossings(b,-.01,1);
 assert.equal(a.nextSensor,2);assert.equal(b.nextSensor,2);assert(Math.abs(r.gap(a,b).seconds-1.25)<1e-8);const recorded=b.sensorTimes[1];
 b.s=spacing-.2;r.recordCrossings(b,spacing+.1,1);b.s=spacing+.2;r.recordCrossings(b,spacing-.2,1);assert.equal(b.sensorTimes[1],recorded);assert.equal(b.nextSensor,2);
});
test('classificação -> grid -> corrida automática sem clique e com pausa no intervalo',()=>{
 const t=makeTrack(TRACKS[2]),r=new Race(t,defaultDrivers(),{driverCount:3,qualLaps:1,laps:1,autoRace:true,retire:false});
 r.reset('qual');r.start();for(let i=0;i<240/STEP&&r.state!=='intermission';i++)r.step();
 assert.equal(r.state,'intermission');const grid=[...r.grid];assert.equal(grid.length,3);r.pause();const wait=r.intermission;r.step(2);assert.equal(r.intermission,wait);r.start();r.step(9);assert.equal(r.mode,'race');assert.equal(r.state,'countdown');assert.deepEqual(r.balls.map(x=>x.id),grid);advance(r,220);assert.equal(r.state,'finished');
});
test('esfera bloqueada recebe assistência automática, sem alterar a contagem de voltas',()=>{
 const t=makeTrack(TRACKS[0]),r=new Race(t,defaultDrivers(),{driverCount:1,retire:false});r.state='running';const b=r.balls[0];Object.assign(b,{status:'active',s:t.length*.96,v:0,vx:0,progressMark:t.length*.96,stuck:3.9});
 r.step();assert(b.assist>0);assert(b.assists===1);assert(b.v>0);assert.equal(b.laps,0);
});
test('randomização reproduzível e segura: apenas participantes ativos',()=>{
 const initial=defaultDrivers(),a=randomizeDrivers(initial,555,4),b=randomizeDrivers(initial,555,4);assert.deepEqual(a,b);assert.notDeepEqual(a.slice(0,4),initial.slice(0,4));assert.deepEqual(a.slice(4),initial.slice(4));assert(a.slice(0,4).every((d,i)=>d.id===initial[i].id&&d.name===initial[i].name&&d.mass>=3&&d.mass<=15&&d.grip>=.15&&d.grip<=.95&&/^#[0-9a-f]{6}$/.test(d.color)));assert.equal(randomizeDrivers(initial,555,4,{colors:false})[0].color,initial[0].color);
});
test('Sorteio reproduzível e desvio físico pelos dois lados da ilha',()=>{
 for(const c of TRACKS){
  const t=makeTrack(c,2026),r=new Race(t,defaultDrivers());
  assert.deepEqual(t.obstacles,makeTrack(c,2026).obstacles);
  assert.notDeepEqual(t.obstacles,makeTrack(c,19).obstacles);
  const o=t.obstacles[0];
  for(const side of [-1,1]){
   const b={s:o.s-o.span/2,x:o.x+side*.45,v:9,vx:0};
   r.obstacleContact(b);assert(b.vx*side>0&&b.v<9);
  }
 }
});
test('Grid alternado, pole isolada e quatro segundos entre classificandos',()=>{
 const r=new Race(makeTrack(TRACKS[0]),defaultDrivers());
 assert.equal(new Set(r.balls.map(b=>b.s)).size,22);
 assert(r.balls[0].s-r.balls[4].s>3);
 r.reset('qual');assert.equal(r.balls[21].release,84);
 r.start();advance(r,6);assert.equal(r.balls[1].status,'waiting');
});
test('Teste solo abre na linha e preserva o grid da prova',()=>{
 const r=new Race(makeTrack(TRACKS[0]),defaultDrivers(),{driverCount:5});
 r.grid=[3,1,2,4,5];r.openLap(4);
 assert.deepEqual(r.balls.map(b=>b.id),[4]);advance(r,150);
 const b=r.balls[0];assert.equal(r.state,'finished');assert.equal(b.laps,1);
 assert(b.best>0&&b.finish>b.best);r.reset('race');assert.deepEqual(r.balls.map(b=>b.id),[3,1,2,4,5]);
});
test('Contagem exata de obstáculos inclusive zero e túnel livre',()=>{
 for(const c of TRACKS)for(let i=0;i<=25;i++){
  const t=makeTrack(c,500+i,i);assert.equal(t.obstacles.length,i);
  if(c.tunnel)for(const o of t.obstacles)assert(o.s+o.span<c.tunnel[0]*t.length||o.s-o.span>c.tunnel[1]*t.length)
 }
});
test('Paleta aceita até quatro cores válidas e mantém a cor base',()=>{
 const d=sanitizeDrivers([{color:'#ffaa22',extra:['invalid','#ffffff','#ff0000','#00ff00','#000000']}])[0];
 assert.equal(d.color,'#ffaa22');assert.deepEqual(d.extra,['#ffffff','#ff0000','#00ff00']);
});
test('Bordas internas, externas e áreas de escape avançam sem dobras',()=>{
 for(const c of TRACKS){
  const t=makeTrack(c);
  for(const p of t.samples)for(const side of [-1,1]){
   for(const outer of [false,true]){
    const edge=s=>t.point(s,side*(outer?t.boundary(s).width+.15:WIDTH/2));
    const a=edge(p.s),b=edge(p.s+t.ds);
    assert((b[0]-a[0])*p.tx+(b[2]-a[2])*p.tz>0,c.id+' '+p.s);
   }
  }
 }
});
test('25 obstáculos em todas as pistas, separados e sem ocupar trecho protegido',()=>{
 for(const c of TRACKS)for(const seed of [1,2026,7919,987654,2147483647]){
  const t=makeTrack(c,seed,25);
  assert.equal(t.obstacles.length,25);
  assert.equal(new Set(t.obstacles.map(o=>o.type)).size,4);
  for(const o of t.obstacles){
   for(const other of t.obstacles)if(o!==other)assert(Math.abs(o.s-other.s)>o.span+other.span+1.4);
   for(let s=o.s-o.span;s<=o.s+o.span;s+=.15){
    assert.equal(t.obstacleAt(s),o);assert(!t.at(s).lift&&!t.boundary(s).escape);
   }
  }
 }
});
test('Pinos fixos e móveis desviam e a pausa congela a fase',()=>{
 const t=makeTrack(TRACKS[0],2026,25),r=new Race(t,defaultDrivers());
 for(const type of ['pin','moving']){
  const o=t.obstacles.find(o=>o.type===type);
  const x=type==='pin'?o.x:movingPin(o,r.time).x;
  const b={id:1,s:o.s-.77,x:x+.26,v:9,vx:0};
  r.obstacleContact(b);assert(b.v<9&&b.vx>0);assert(Math.hypot(b.x-x,b.s-o.s)>=RADIUS+o.radius-1e-6);
 }
 const o=t.obstacles.find(o=>o.type==='moving');r.state='running';r.pause();r.step();
 assert.deepEqual(movingPin(o,r.time),movingPin(o,0));assert.notEqual(movingPin(o,0).x,movingPin(o,.3).x);
});
test('Ramificações com relevo e aceleração oposta para a mesma entrada',()=>{
 const t=makeTrack(TRACKS[1],2026,25),fork=t.obstacles.find(o=>o.type==='fork');
 function speed(side){
  const r=new Race(t,defaultDrivers(),{driverCount:1,retire:false});
  const b=r.balls[0];r.state='running';Object.assign(b,{status:'active',s:fork.s,x:side*1.6,v:9});
  r.step();return b.v
 }
 assert(t.ramp(fork.s,1.6)>.15);assert(speed(fork.fast)>9);assert(speed(-fork.fast)<9);
});
