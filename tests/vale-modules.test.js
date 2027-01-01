import test from 'node:test';
import assert from 'node:assert/strict';
import {generateAdventure} from '../adventure.js';
import {makeTrack,Race,defaultDrivers,STEP} from '../physics.js';
for(const chaos of [1,2,3,4])test('Vale nível '+chaos,()=>{
 const t=generateAdventure(999*chaos,{chaos});
 const copy=makeTrack(JSON.parse(JSON.stringify(t.config)),t.layoutSeed,8,true);
 assert.deepEqual(copy.sections,t.sections);
 assert(t.tunnels.length);assert(t.sections.length>0);
 assert(t.sections.length<=chaos*4);
 console.log(t.config.tag,t.sections.map(s=>s.type),t.length);
 for(const z of t.sections){
  assert(!t.obstacles.some(o=>Math.abs(o.s-z.s)<o.span+14));
  const race=new Race(t,defaultDrivers(),{driverCount:1,laps:1,retire:false});
  race.state='running';const b=race.balls[0];
  Object.assign(b,{s:z.s-11,progressMark:z.s-11,x:0,v:10,status:'active'});
  for(let j=0;j<20/STEP&&b.s<z.s+11;j++)race.step();
  assert(Number.isFinite(b.s+b.x+b.v+b.h)&&b.s>=z.s+11,z.type+' '+(b.s-z.s));
 }
});
