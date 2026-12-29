import test from 'node:test';
import assert from 'node:assert/strict';
import {SPEEDWAYS,validateCircuit} from '../circuits.js';
import {ALL_TRACKS,makeTrack,Race,defaultDrivers,STEP,pieceIssue} from '../physics.js';
import {trackGroups} from '../grand-prix.js';
import {planTrackSupports} from '../belts.js';

test('os três ovais são fechados, distintos e agrupados separadamente dos GPs e originais',()=>{
 const group=trackGroups([...ALL_TRACKS,...SPEEDWAYS]).find(g=>g.id==='oval');
 assert.deepEqual(group.tracks.map(c=>c.id),SPEEDWAYS.map(c=>c.id));
 assert.equal(SPEEDWAYS.length,3);
 let last=0;
 for(const c of SPEEDWAYS){
  const t=makeTrack(c,2026,0,true),max=Math.tan(c.speedway.bankDegrees*Math.PI/180);
  assert(t.length>last+200);last=t.length;
  assert.deepEqual(t.point(0),t.point(t.length));
  assert.equal(t.speedZones.length,2);assert(t.speedZones.every(([a,b])=>b-a>200&&b<t.belts[0][0]*t.length));
  assert(t.samples.some(p=>p.bank>max*.99));assert(t.samples.every(p=>Math.abs(p.bank)<=max+1e-8&&p.y-p.width/2*Math.abs(p.bank)>2));
  for(let i=0;i<t.samples.length;i++){
   const p=t.samples[i],q=t.samples[(i+1)%t.samples.length];
   assert(Math.abs(p.bank-q.bank)<.025,'transição de peralte suave');
   assert(Math.abs(p.boost-q.boost)<.09,'transição da aceleração suave');
   if(Math.abs(p.curve)>.007&&p.t<c.liftStart)assert(p.boost>.65);
   if(p.lift)assert.equal(p.boost,0);
  }
  const p=t.samples.find(p=>p.bank>max*.95);
  const outer=t.point(p.s,-p.width/2),inner=t.point(p.s,p.width/2);
  assert(outer[1]>inner[1]+3);
  assert(planTrackSupports(t).some(s=>s.kind==='portal'&&Math.abs(t.at(s.s).bank)>.16));
  const copy=validateCircuit(c,{obstacles:0}).track;
  assert.deepEqual(copy.config.speedway,c.speedway);assert(Math.abs(copy.length-t.length)<.01);
  assert.deepEqual(copy.speedZones,t.speedZones);
 }
});

test('rampas de velocidade reservadas, mas os 25 obstáculos podem ser adicionados fora delas',()=>{
 for(const c of SPEEDWAYS){
  const t=makeTrack(c,2026,25,true,'arcade');
  assert.equal(t.obstacles.length,25,c.id);
  assert(t.obstacles.every(o=>!t.speedZones.some(([a,b])=>o.s-o.span<b&&o.s+o.span>a)),c.id);
  const [a,b]=t.speedZones[0];
  assert.match(pieceIssue(t,{type:'pin',start:(a+b)/2/t.length}),/rampa longa/);
 }
});

test('rampas aceleram progressivamente no peralte, inclusive sem assistência',()=>{
 for(const c of SPEEDWAYS){
  const t=makeTrack(c,2026,0,true,'extreme'),p=t.samples.find(p=>p.boost>.99&&p.bank>.25);
  const r=new Race(t,defaultDrivers(),{driverCount:1,competitionLevel:'extreme',flags:false,laps:2});
  r.state='running';const b=r.balls[0];Object.assign(b,{status:'active',s:p.s,x:0,v:7,vx:0,nextSensor:Math.ceil(p.s/t.length*t.sensorCount)});
  let peak=0;
  for(let i=0;i<4/STEP;i++){r.step();peak=Math.max(peak,b.v)}
  assert(peak>c.speedway.targetSpeed-2.5,c.id+': '+peak);
  assert.equal(b.status,'active');assert.equal(b.assists,0);
 }
});

test('corrida competitiva completa em cada oval com cruzamentos reais e velocidades elevadas',()=>{
 for(const c of SPEEDWAYS){
  const t=makeTrack(c,2026,0,true,'competitive'),r=new Race(t,defaultDrivers(),{driverCount:4,competitionLevel:'competitive',flags:false,laps:1});
  r.start();let peak=0;
  for(let i=0;i<180/STEP&&r.state!=='finished';i++){
   r.step();for(const b of r.balls)if(b.status==='active'&&t.at(b.s).boost>.9)peak=Math.max(peak,b.v);
  }
  assert.equal(r.state,'finished',c.id);assert.equal(r.finishOrder.length,4,c.id);
  assert(r.balls.every(b=>Number.isFinite(b.finish)&&b.laps===1&&!b.finishReason),c.id);
  assert(peak>=c.speedway.targetSpeed-1,c.id);
 }
});
