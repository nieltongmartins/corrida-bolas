import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrack,ALL_TRACKS,MODULES,EVENTS,mechanismTime,eventAt,obstaclePosts,obstacleMix,Race,defaultDrivers} from '../physics.js';
import {SPEEDWAYS} from '../circuits.js';
import {trackDescriptor} from '../studio-state.js';
const preset={mode:'extreme',level:7,events:Object.keys(EVENTS)};
test('Perfis e TV em todos os circuitos',()=>{
 const seen=new Set();
 for(const c of [...ALL_TRACKS,...SPEEDWAYS]){
  const t=makeTrack(c,2026,0,true,'arcade',{challenge:preset});
  assert(t.sections.length,c.id);
  const d=JSON.parse(JSON.stringify(trackDescriptor(t))),copy=makeTrack(d.config,d.seed,d.quantity,d.advanced,d.level,d.mix);
  assert.deepEqual(copy.sections,t.sections);
  for(const z of t.sections){
   seen.add(z.type);
   for(const p of obstaclePosts(z,3))assert(Number.isFinite(p.x+p.s+p.v+p.vx));
   assert(!t.tunnelAt(z.s)&&!t.at(z.s).lift);
  }
 }
 assert.equal(seen.size,Object.keys(MODULES).length);
});
test('Seleção manual, limites e eventos',()=>{
 const build=opt=>makeTrack(ALL_TRACKS[0],7,0,true,'arcade',{challenge:{...preset,...opt}});
 assert.equal(build({mode:'original'}).sections.length,0);
 assert.equal(build({modules:[]}).sections.length,0);
 assert.equal(build({mode:'challenge',modules:['wave']}).sections.length,0);
 const t=build({modules:['destiny'],level:1,events:['wind']});
 assert(t.sections.length&&t.sections.length<=4&&t.sections.every(z=>z.type==='destiny'));
 assert.equal(eventAt(t,11),'wind');assert.equal(eventAt(t,22),'');
 assert.deepEqual(obstacleMix(t.obstacleMix),t.obstacleMix);
});
test('Mecanismos em movimento com esferas',()=>{
 for(const type of Object.keys(MODULES).slice(20)){
  const t=makeTrack(ALL_TRACKS[0],7,0,true,'arcade',{challenge:{...preset,modules:[type]}});
  const r=new Race(t,defaultDrivers(),{driverCount:1,competitionLevel:'arcade'}),b=r.balls[0],s=t.sections[0].s;
  Object.assign(b,{s:s-12,progressMark:s-12,v:10,status:'active'});r.state='running';
  for(let i=0;i<3600&&b.s<s+11;i++)r.step();
  assert(Number.isFinite(b.s+b.x+b.v)&&b.s>s+10,type+' '+(b.s-s));
 }
});

test('Relógio dos mecanismos permanece contínuo inclusive em buscas do replay',()=>{
 const t=makeTrack(ALL_TRACKS[0],7,0,true,'arcade',{challenge:{...preset,events:['rush']}});
 assert.deepEqual([9,10,15,20,21,34,35,15].map(s=>mechanismTime(t,s)),[9,10,20,30,31,44,46,20]);
});

import {eventsAt,eventPower} from '../physics.js';
test('Clima segue o tempo de replay e setor na TV',()=>{
 const t=makeTrack(ALL_TRACKS[0],0,0,true,'arcade',{challenge:{...preset,events:['rain','quake'],combine:true,vary:true,local:true,quality:'low'}});
 const d=JSON.parse(JSON.stringify(trackDescriptor(t)));
 const copy=makeTrack(d.config,d.seed,d.quantity,d.advanced,d.level,d.mix);
 assert.equal(eventsAt(t,16).length,2);
 for(const time of [9,10,11,16,34,39,78,16]){
  assert.deepEqual(eventsAt(t,time),eventsAt(copy,time));
  for(const e of eventsAt(t,time)){
   assert(e.sector>=1&&e.sector<=3);
   assert.equal(eventPower(e,(e.sector-.5)*t.length/3,t.length),e.power);
   assert.equal(eventPower(e,(e.sector+.5)*t.length/3,t.length),0);
  }
 }
 assert.equal(eventsAt(t,10)[0].power,0);
});
test('Chuva, neve e gravidade alteram o movimento',()=>{
 const run=(id,air=false)=>{
  const t=makeTrack(ALL_TRACKS[0],0,0,true,'arcade',{challenge:{...preset,modules:[],events:[id]}});
  const r=new Race(t,defaultDrivers(),{driverCount:1}),b=r.balls[0];
  r.time=13;r.state='running';Object.assign(b,{status:'active',s:21,v:8,vx:1,x:0,air,h:air?2:0,vy:0});
  r.step();return b;
 };
 assert(run('snow').vx>run('rain').vx&&run('rain').vx>run('').vx);
 assert(run('moon',true).vy>run('',true).vy);
 assert(run('moon').v!==run('').v);
});
