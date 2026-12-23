import test from 'node:test';
import assert from 'node:assert/strict';
import {CROSSROADS,validateCircuit,generateCircuitFromSketch,inspectFeatures} from '../circuits.js';
import {Race,makeTrack,defaultDrivers,STEP,ballCenter} from '../physics.js';
import {trackForBall,routeTransition,routeIssue,ROUTE_WIDTH} from '../routes.js';
import {makeProgramFrame,cameraState,studioSettings,trackDescriptor} from '../studio-state.js';
import {ProgramFrameBuffer} from '../studio-motion.js';
import {onboardView,aerialView,televisionView} from '../renderer.js';
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('Vale das Encruzilhadas possui seis ramais físicos, distâncias e rampas de risco variadas',()=>{
 const {track:t}=validateCircuit(CROSSROADS,{obstacles:25});
 assert(t.length>1100);assert.equal(t.routes.length,6);assert.equal(t.obstacles.filter(o=>o.manual).length,8);
 assert(t.routes.filter(r=>r.delta<0).length>=3);assert(t.routes.filter(r=>r.delta>0).length>=2);
 for(const r of t.routes){
  const lane=r.feature.side*(t.widthAt(r.start)-ROUTE_WIDTH)/2;
  assert(dist(r.track.point(r.start),t.point(r.start,lane))<.03);
  assert(dist(r.track.point(r.end),t.point(r.end,lane))<.03);
  assert(r.points.some(p=>dist([p.x,p.y,p.z],t.point(p.s))>12));
  assert(r.points.every(p=>Number.isFinite(p.metric)&&p.metric>.33));
  assert(r.points.some(p=>Math.abs(p.metric-1)>.05));
 }
 assert.equal(inspectFeatures(CROSSROADS).issues.filter(Boolean).length,0);
 const clone=makeTrack(JSON.parse(JSON.stringify(trackDescriptor(t).config)),0,0,true);
 assert.deepEqual(clone.routes.map(r=>Math.round(r.delta)),t.routes.map(r=>Math.round(r.delta)));
});
test('entrada e retorno preservam posição de mundo e não concedem avanço instantâneo',()=>{
 const t=makeTrack(CROSSROADS,0,0,true);
 for(const r of t.routes){
  const b={id:1,s:r.start+.01,x:r.feature.side*(t.widthAt(r.start)-ROUTE_WIDTH)/2,routeId:null,v:9,h:0};
  const start=b.s,world=ballCenter(t,b);assert.equal(routeTransition(t,b,r.start-.01).kind,'enter');
  assert.equal(b.routeId,r.id);assert.equal(b.s,start);assert(dist(world,ballCenter(t,b))<.06);
  b.s=(r.start+r.end)/2;const p=trackForBall(t,b).at(b.s);assert(dist(ballCenter(t,b),t.center(b.s,b.x))>5);assert(p.metric>0);
  assert(onboardView(t,b).eye.every(Number.isFinite));assert(aerialView(t,b).target.every(Number.isFinite));
  b.s=r.end+.01;const end=b.s,exit=ballCenter(t,b);assert.equal(routeTransition(t,b,r.end-.01).kind,'exit');
  assert.equal(b.routeId,null);assert.equal(b.s,end);assert(dist(exit,ballCenter(t,b))<.06);
 }
 const first=t.routes[0],plain={id:2,s:first.start+.01,x:-first.feature.side*3,routeId:null,v:9};
 assert.equal(routeTransition(t,plain,first.start-.01),null);
});
test('corrida determinística percorre todos os ramais, completa a volta e registra sensores uma vez',()=>{
 const t=makeTrack(CROSSROADS,2026,8,true,'arcade');
 const r=new Race(t,defaultDrivers(),{laps:1,driverCount:12,seed:2026,competitionLevel:'arcade'});
 const used=new Set();r.start();
 for(let i=0;i<420/STEP&&r.state!=='finished';i++){r.step();for(const b of r.balls)if(b.routeId)used.add(b.routeId)}
 assert.equal(r.state,'finished');assert.equal(used.size,6);assert(r.balls.every(b=>b.status==='finished'&&b.laps===1&&b.routeVisits===b.routeExits&&b.routeId===null));
 assert(r.balls.every(b=>b.sensorTimes.every((v,i,a)=>i===0||v>=a[i-1])));
 assert(new Set(r.balls.map(b=>b.finish)).size>1);
});
test('ramal inválido tem diagnóstico e esboço gera relevo escolhido mantendo proporções',()=>{
 const raw={name:'Meu esboço',points:[[0,0],[60,60],[60,0],[0,60]],height:35,roadWidth:9,liftStart:.83};
 const generated=generateCircuitFromSketch(raw,[0,2,1,3]);assert.equal(generated.config.height,35);assert(generated.track.length>=120);
 assert(generated.scale>=1);assert(generated.maxSlope<=.66);
 assert(generated.altitude[1]>34.9);assert(generated.altitude[0]<3);
 assert.equal(generated.config.points.length,4);assert.throws(()=>generateCircuitFromSketch(raw,[0,2,2,3]),/Conecte todos/);
 const t=makeTrack(CROSSROADS,0,0,true);assert.match(routeIssue(t,{type:'shortcut',start:.5,end:.51,side:1}),/curto/);
 const overlapping={...CROSSROADS.features[0],start:.15,end:.23};
 assert.match(routeIssue(t,overlapping,CROSSROADS.features),/sobrepostos/);
});
test('a TV mantém a identificação do ramal; a interpolação não mistura coordenadas laterais incompatíveis',()=>{
 const t=makeTrack(CROSSROADS,0,0,true),r=new Race(t,defaultDrivers(),{driverCount:3});r.state='running';
 const b=r.balls[0],route=t.routes[0];b.status='active';b.s=route.start-.1;b.x=3.7;
 const a=makeProgramFrame(r,null,cameraState({selected:b.id}),studioSettings({}),null,1);
 b.s=route.start+.01;routeTransition(t,b,route.start-.1);r.time+=.02;
 const c=makeProgramFrame(r,null,cameraState({selected:b.id}),studioSettings({}),null,1);
 assert.equal(c.balls[0].routeId,route.id);
 const buf=new ProgramFrameBuffer();buf.push(a,0);buf.push(c,20);const mid=buf.sample(42);
 assert.equal(mid.balls[0].x,a.balls[0].x);assert.equal(mid.balls[0].routeId,null);
 const view=televisionView(t,r,{kind:'leader',ids:[b.id],positions:[1],shot:0},1.7);assert(view.target.every(Number.isFinite));
});
