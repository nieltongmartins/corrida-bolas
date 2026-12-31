import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrack,Race,TRACKS,defaultDrivers,STEP,RADIUS,WALL_HEIGHT,PIECE_SPANS,MIXED_PIECES,obstaclePosts,obstacleBeams,obstacleWalls,obstacleContacts} from '../physics.js';
import {ELEMENTS,validateCircuit,autoPieces,inspectFeatures} from '../circuits.js';

const custom=(width=7.2)=>({
 name:'Laboratório de contatos',coordinateScale:1,roadWidth:width,points:Array.from({length:32},(_,i)=>[410*Math.cos(i*Math.PI/16),410*Math.sin(i*Math.PI/16)]),
 height:42,liftStart:.84,features:MIXED_PIECES.map((type,i)=>({type,start:.055+i*.074,side:i%2?1:-1,power:1}))
});
const create=(width=7.2)=>{const t=validateCircuit(custom(width),{obstacles:0}).track,r=new Race(t,defaultDrivers(),{driverCount:1,laps:1,retire:false});r.state='running';return {t,r,b:r.balls[0]}};
const set=(b,s,x,v=18,h=0,vx=0)=>Object.assign(b,{status:'active',s,x,v,vx,h,air:h>0,vy:0,omega:[0,0,0]});
const depth=(t,b,o,time)=>Math.max(0,...obstacleContacts(t,b,o,time).map(c=>c.depth));

test('os dez tipos existem no sorteio/editor e as três peças novas persistem nos projetos',()=>{
 for(const type of MIXED_PIECES){assert(PIECE_SPANS[type]>0);assert(ELEMENTS[type])}
 const raw=custom(),{config,track}=validateCircuit(raw,{obstacles:0});
 assert.equal(track.obstacles.length,10);
 assert.deepEqual(validateCircuit(JSON.parse(JSON.stringify(config)),{obstacles:0}).track.obstacles,track.obstacles);
 const auto=autoPieces({...raw,features:[]},10);
 assert.equal(auto.added,10);assert(auto.features.some(f=>f.type==='chicane'));assert(auto.features.some(f=>f.type==='bumpers'));assert(auto.features.some(f=>f.type==='sweeper'));
 assert(inspectFeatures({...raw,features:auto.features}).issues.every(x=>!x));
});

test('raio do pino e altura do obstáculo são considerados, inclusive em salto',()=>{
 const {t,r,b}=create();
 for(const type of ['pin','moving','rotor','gate','bumpers','sweeper']){
  const o=t.obstacles.find(o=>o.type===type);
  for(const time of [0,.35,1.1,4.2]){
   const p=obstaclePosts(o,time)[0];r.time=time;
   set(b,p.s-p.r-RADIUS+.12,p.x,18,.18);
   assert(depth(t,b,o,time)>.005,type);
   r.obstacleContact(b,time);
   assert(depth(t,b,o,time)<.008,type+' penetração');if(type==='pin'||type==='bumpers')assert(b.v<18,type);else assert(Number.isFinite(b.v+b.vx),type);
   set(b,p.s,p.x,18,2.5);assert.equal(depth(t,b,o,time),0,type+' acima da peça');
  }
 }
});

test('braço articulado tem colisão na barra entre os pinos, não apenas nas extremidades',()=>{
 const {t,r,b}=create(),o=t.obstacles.find(o=>o.type==='sweeper');
 let checked=0;
 for(const time of [0,.55,1.1,1.65,2.2,2.75]){
  const posts=obstaclePosts(o,time),[{a,b:tip}]=obstacleBeams(o,posts);
  const ds=tip.s-a.s,dx=tip.x-a.x,len=Math.hypot(ds,dx),s=(a.s+tip.s)/2,x=(a.x+tip.x)/2;
  for(const side of [-1,1]){
   set(b,s-side*dx/len*.57,x+side*ds/len*.57,14);
   const hits=obstacleContacts(t,b,o,time);
   if(!hits.some(c=>c.kind==='beam')||hits.some(c=>c.kind==='post'))continue;
   checked++;r.obstacleContact(b,time);assert(depth(t,b,o,time)<.009);
  }
 }
 assert(checked>=4,'testar trechos de barra sem tocar em um pino');
});

test('pontas e faces chanfradas da bifurcação/defletor/chicane são sólidas em toda a largura',()=>{
 for(const width of [6.5,9,12]){
  const {t,r,b}=create(width);
  for(const type of ['fork','deflector','chicane']){
   const o=t.obstacles.find(o=>o.type===type);
   for(const w of obstacleWalls(t,o)){
    const front=w.rows[0],middle=w.rows[12],x=type==='fork'?(front.left+front.right)/2:(middle.left+middle.right)/2;
    const s=type==='fork'?front.s-.21:middle.s;
    set(b,s,x,20);assert(depth(t,b,o,0)>.02,type+' ponta/lateral');
    r.wallContact(b);assert(depth(t,b,o,0)<.02,type+' não atravessa nem prende dentro do muro');
    assert(Math.abs(b.x)<=t.widthAt(b.s)/2-RADIUS+.002,type+' dentro da pista');
    // A ilha não bloqueia uma esfera que passa por cima com folga.
    set(b,middle.s,x,20,2.5);assert.equal(depth(t,b,o,0),0,type);
   }
  }
 }
});

test('passo alongado é subdividido, sem atravessar pino a alta velocidade',()=>{
 const {t,r,b}=create();const o=t.obstacles.find(o=>o.type==='pin'),p=obstaclePosts(o,0)[0];
 set(b,p.s-2,p.x+.1,23);r.step(.14);
 assert(b.obstacleHits>0);assert(b.s<o.s+.4);assert(depth(t,b,o,r.time)<.02);
});

test('barreira lateral impede travessia baixa, mas salto suficientemente alto pode sair da pista',()=>{
 const t=makeTrack(TRACKS[0],0,0,true),r=new Race(t,defaultDrivers(),{retire:true,driverCount:1});r.state='running';const b=r.balls[0],s=t.length*.10;
 set(b,s,t.widthAt(s)/2+.21,10,.3,5);r.wallContact(b);
 assert.equal(b.status,'active');assert(b.x<=t.widthAt(s)/2-RADIUS+.001);assert(b.vx<0);
 set(b,s,t.widthAt(s)/2+.3,10,2,5);r.wallContact(b);assert.equal(b.status,'falling');assert.equal(r.incidents[0].kind,'jumped');
});

test('pelotão de 12 esferas com 25 obstáculos permanece fora dos sólidos a cada amostra',()=>{
 const t=makeTrack(TRACKS[0],2026,25,true),r=new Race(t,defaultDrivers(),{driverCount:12,laps:1,retire:false});r.start();let max=0;
 for(let i=0;i<240/STEP&&r.state!=='finished';i++){
  r.step();if(i%8)continue;
  for(const b of r.balls)if(b.status==='active')for(const o of t.contactAt(b.s))max=Math.max(max,depth(t,b,o,r.time));
 }
 assert.equal(r.state,'finished');assert.equal(r.finishOrder.length,12);assert(max<.06,'penetração residual: '+max);
});
test('parede em curva peraltada considera o centro real, incluindo o deslocamento da normal',()=>{
 const t=makeTrack(TRACKS[0],0,0,true),r=new Race(t,defaultDrivers(),{retire:false,driverCount:1}),b=r.balls[0];
 let count=0;
 for(const p of t.samples){
  if(Math.abs(p.bank)<.18||t.boundary(p.s).escape||p.lift)continue;
  for(const side of [-1,1]){
   set(b,p.s,side*(p.width/2-RADIUS+.15),10,0,side*4);r.wallContact(b);
   const c=t.center(b.s,b.x),q=t.at(b.s),lateral=(c[0]-q.x)*q.nx+(c[2]-q.z)*q.nz;
   assert(Math.abs(lateral)+RADIUS<=t.boundary(b.s).width+.012,'centro invade a parede peraltada');
   count++;
  }
 }
 assert(count>20);
});
test('a área de escape abre gradualmente depois do túnel de Mônaco, sem salto da parede ou inversão de faixa',()=>{
 const t=makeTrack(TRACKS.find(c=>c.id==='monaco'),0,0,true),s=t.tunnels[0][1]*t.length;
 assert(t.boundary(s-.05).width<=t.widthAt(s)/2+.0001);
 assert(t.boundary(s+.05).width<t.widthAt(s)/2+.025);
 const r=new Race(t,defaultDrivers(),{driverCount:1,retire:false}),b=r.balls[0];
 for(let d=-2;d<8;d+=.05){
  const q=s+d;
  assert(Math.abs(t.boundary(q+.05).width-t.boundary(q-.05).width)<.15,'a largura não deve saltar');
  set(b,q,-t.widthAt(q)/2-.1,12,0,-3);r.wallContact(b);assert(b.x<0);
 }
});

test('dupla elástica mantém os dois pinos externos e libera a passagem central',()=>{
 for(const width of [6.5,7.2,12]){
  const {t,b}=create(width),o=t.obstacles.find(o=>o.type==='bumpers');
  const posts=obstaclePosts(o,0);
  assert.equal(posts.length,2);
  assert.equal(posts[0].s,o.s-1.85);
  assert.equal(posts[1].s,o.s+1.85);
  assert(posts[0].x*posts[1].x<0);
  for(let ds=-o.span;ds<=o.span;ds+=.10){
   set(b,o.s+ds,0);
   assert.equal(depth(t,b,o,0),0,'faixa central livre');
  }
 }
});

test('martelo deixa corredor livre junto a ambas as paredes durante toda a oscilação',()=>{
 for(const width of [6.5,7.2,9,12]){
  const {t,b}=create(width),original=t.obstacles.find(o=>o.type==='sweeper');
  for(const fast of [-1,1]){
   const o={...original,fast};
   const period=2*Math.PI/(o.rate*.68);
   for(let phase=0;phase<32;phase++){
    const time=period*phase/32;
    const posts=obstaclePosts(o,time);
    assert.equal(posts.length,2);
    assert.equal(obstacleBeams(o,posts).length,1);
    for(let ds=-o.span;ds<=o.span;ds+=.16){
     const s=o.s+ds;
     for(const side of [-1,1]){
      set(b,s,side*(t.widthAt(s)/2-RADIUS-.14),3);
      assert.equal(depth(t,b,o,time),0,'corredor lateral bloqueado: '+width+' / '+phase+' / '+side);
     }
    }
   }
  }
 }
});

test('esferas ultrapassam o martelo junto aos muros sem assistência mecânica',()=>{
 const raw={...custom(6.5),features:[{type:'sweeper',start:.6,side:1,power:1}]};
 const t=validateCircuit(raw,{obstacles:0}).track,o=t.obstacles[0];
 for(const side of [-1,1])for(let i=0;i<12;i++){
  const r=new Race(t,defaultDrivers(),{driverCount:1,laps:1,retire:false,assistance:false,flags:false});
  r.state='running';r.time=i/12*2*Math.PI/(o.rate*.68);
  const b=r.balls[0],s=o.s-3;
  set(b,s,side*(t.widthAt(s)/2-RADIUS-.14),4);
  b.progressMark=s;
  for(let j=0;j<8/STEP&&b.s<o.s+3;j++)r.step();
  assert(b.s>=o.s+3,'esfera presa junto ao martelo: '+side+' / '+i);
  assert.equal(b.assists,0);
 }
});
