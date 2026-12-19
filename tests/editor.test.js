import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKS,makeTrack,Race,STEP,defaultDrivers} from '../physics.js';
import {VIADUCT,EDITOR_LIMITS,validateCircuit,worldPoints,defaultFeatures} from '../circuits.js';
import {televisionView} from '../renderer.js';
const circle=(radius=180,count=48)=>Array.from({length:count},(_,i)=>[radius*Math.cos(i*2*Math.PI/count),radius*Math.sin(i*2*Math.PI/count)]);
const elements=[
 {type:'tunnel',start:.08,end:.12},{type:'tunnel',start:.20,end:.25},
 {type:'lift',start:.37,end:.40,rise:8},{type:'escape',start:.52,end:.56},
 {type:'grip',start:.27,end:.29},{type:'polished',start:.59,end:.62},
 ...['pin','moving','rotor','gate','deflector','jump','fork'].map((type,i)=>({type,start:.64+i*.023,side:i%2?1:-1}))
];
const draft=(radius=250)=>({name:'Projeto livre',coordinateScale:1,points:circle(radius,48),height:40,liftStart:.85,features:elements});
test('editor aceita traçado quilométrico e mais de 32 pontos sem depender da escala da tela',()=>{
 const raw={...draft(1350),points:circle(1350,64)};
 const {config,track:t}=validateCircuit(raw,{obstacles:25});
 assert(t.length>8400&&t.length<8500);assert.equal(config.points.length,64);
 assert.equal(t.randomCount,25);assert.equal(t.obstacles.length,32);
 const moved={...raw,points:raw.points.map(([x,z])=>[x+3500,z-1500])};
 const translated=validateCircuit(moved,{obstacles:25}).track;assert(Math.abs(translated.length-t.length)<.01);
 const scaled=validateCircuit({...raw,points:raw.points.map(([x,z])=>[x*.5,z*.5])},{obstacles:0}).track;
 assert(Math.abs(scaled.length/t.length-.5)<.002);
 assert.throws(()=>validateCircuit({...raw,points:circle(3000,64)},{obstacles:0}),/12 km/);
 assert(EDITOR_LIMITS.points>64);
});
test('elementos persistem após JSON e sorteios; obstáculos manuais não mudam com semente',()=>{
 const {config,track:t}=validateCircuit(draft(500),{obstacles:12});
 const roundTrip=JSON.parse(JSON.stringify(config)),other=validateCircuit(roundTrip,{obstacles:25,seed:66}).track;
 assert.deepEqual(t.obstacles.filter(o=>o.manual),other.obstacles.filter(o=>o.manual));
 assert.notDeepEqual(t.obstacles.filter(o=>!o.manual),other.obstacles.filter(o=>!o.manual));
 assert.equal(other.obstacles.length,32);
 assert.equal(other.tunnels.length,2);assert.equal(other.belts.length,2);
 assert(other.boundary(other.length*.54).escape);
 assert.equal(other.surface(other.length*.28,0),'grip');
 assert.equal(other.surface(other.length*.60,0),'polished');
 const lift=other.at(other.length*.385),baseline=makeTrack({...config,features:config.features.filter(f=>f.type!=='lift')},66,0,true);
 assert(lift.lift);assert(lift.y>baseline.at(other.length*.385).y+3);
 assert(other.ramp(other.obstacles.find(o=>o.type==='jump'&&o.manual).s,1.8*(other.obstacles.find(o=>o.type==='jump'&&o.manual).fast))>.2);
});
test('cópias preservam escalas, túneis e esteiras dos sete modelos originais',()=>{
 for(const c of [...TRACKS,VIADUCT]){
  const t=makeTrack(c,2026,0,true),{track:copy}=validateCircuit({...c,points:worldPoints(c),coordinateScale:1,features:defaultFeatures(c)},{obstacles:0});
  assert(Math.abs(copy.length-t.length)<.01,c.id);assert.deepEqual(copy.tunnels,t.tunnels);assert.equal(copy.belts.length,t.belts.length);
 }
});
test('rejeita peças sobrepostas, largada, túneis, subidas inseguras e cruzamentos sem altura',()=>{
 const raw=draft(500);
 assert.throws(()=>validateCircuit({...raw,features:[...elements,{type:'pin',start:.10,side:1}]},{obstacles:0}),/trecho seguro/);
 assert.throws(()=>validateCircuit({...raw,features:[...elements,{type:'rotor',start:.64,side:1}]},{obstacles:0}),/muito próximos/);
 assert.throws(()=>validateCircuit({...raw,features:[...elements,{type:'escape',start:.10,end:.11}]},{obstacles:0}),/sobrepostos/);
 assert.throws(()=>validateCircuit({...raw,features:[{type:'tunnel',start:.001,end:.02}]},{obstacles:0}),/largada/);
 assert.throws(()=>validateCircuit({...raw,features:[{type:'lift',start:.5,end:.503,rise:30}]},{obstacles:0}),/curto demais/);
 const crossing={name:'Cruzamento',coordinateScale:1,points:[[-150,-150],[150,150],[150,-150],[-150,150],[-220,0],[0,-220],[200,-200]],height:16,features:[]};
 assert.throws(()=>validateCircuit(crossing,{obstacles:0}),/cruzam|curva/);
});
test('TV reconhece mais de um túnel e prova física completa o circuito personalizado',()=>{
 const {track:t}=validateCircuit(draft(200),{obstacles:5}),race=new Race(t,defaultDrivers(),{driverCount:4,retire:false,laps:1});
 const b=race.balls[0];
 for(const u of [.10,.22]){b.s=t.length*u;const plan={kind:'leader',ids:[b.id],positions:[1],shot:0};assert.equal(televisionView(t,race,plan,1.7).zone,'tunnel')}
 race.reset('race');race.start();
 for(let i=0;i<600/STEP&&race.state!=='finished';i++)race.step();
 assert.equal(race.state,'finished');assert.equal(race.finishOrder.length,4);
});
