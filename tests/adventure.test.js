import test from 'node:test';
import assert from 'node:assert/strict';
import {ADVENTURE_ID,generateAdventure,nextAdventureSeed} from '../adventure.js';
import {makeTrack,Race,defaultDrivers,STEP} from '../physics.js';
import {inspectFeatures,CROSSROADS} from '../circuits.js';
import {trackDescriptor} from '../studio-state.js';
import {routeTransition,trackForBall,routeDeckClip,routeOffset,routeSeparation,junctionOpen,ROUTE_WIDTH} from '../routes.js';
const make=seed=>generateAdventure(seed,{obstacles:4,level:'arcade'});
test('Vale procedural varia extensão, geometria, altura, zonas e caminhos sem repetir sementes',()=>{
 const seeds=[1,104730,987654,123456789,2026,555,99999,4308491],layouts=seeds.map(make);
 assert.equal(new Set(layouts.map(t=>JSON.stringify(t.config.points))).size,seeds.length);
 assert(new Set(layouts.map(t=>t.config.tag)).size>=3);
 assert(layouts.some(t=>t.config.tag.includes('Espiral')));
 assert(Math.max(...layouts.map(t=>t.length))>1.6*Math.min(...layouts.map(t=>t.length)));
 for(const t of layouts){
  assert.equal(t.config.id,ADVENTURE_ID);assert(t.config.adventureSeed>0);
  assert(t.routes.some(r=>r.delta<-.8));assert(t.routes.some(r=>r.delta>.8));
  const chute=t.routes.find(r=>r.feature.style==='chute'),fast=t.routes.find(r=>r.feature.style==='boost');
  assert(chute&&fast);assert(chute.feature.rise<=-7);
  const mid=(fast.start+fast.end)/2;assert(fast.track.at(mid).boost>.9);
  assert(fast.track.at(mid).targetSpeed>=12);
  assert(t.belts.length>=2);assert(t.speedZones.length>=1);
  for(const s of t.samples)assert(Number.isFinite(s.y)&&Number.isFinite(s.slope));
  assert(inspectFeatures(t.config).issues.every(x=>!x));
  for(const r of t.routes){
   assert.equal(r.feature.junctionProfile,'separated');
   for(const p of r.points){
    if(routeSeparation(t,r.feature,p.s)<=ROUTE_WIDTH+1.65){
     const offset=routeOffset(t,r.feature,p.s);
     for(const x of [-ROUTE_WIDTH/2,0,ROUTE_WIDTH/2]){
      const actual=r.track.point(p.s,x),shared=t.point(p.s,offset+x);
      assert(Math.hypot(...actual.map((v,i)=>v-shared[i]))<.005,'junction floor must be exactly shared');
     }
     assert(junctionOpen(t,p.s,r.feature.side),'no wall across the shared deck');
    }
    const [lo,hi]=routeDeckClip(t,r,p.s);
    assert(lo>=-ROUTE_WIDTH/2&&hi<=ROUTE_WIDTH/2&&lo<=hi);
   }
   assert(t.obstacles.every(o=>o.s+o.span<r.start||o.s-o.span>r.end));
  }
  for(const r of t.routes){
   const lane=r.feature.side*(t.widthAt(r.start)-r.track.widthAt(r.start))/2;
   const b={s:r.start+.001,x:lane,routeId:null,v:8,h:0};
   assert.equal(routeTransition(t,b,r.start-.001).kind,'enter');
   assert.equal(b.routeId,r.id);
   b.s=(r.start+r.end)/2;assert(trackForBall(t,b).at(b.s).metric>.33);
   b.s=r.end+.001;assert.equal(routeTransition(t,b,r.end-.001).kind,'exit');assert.equal(b.routeId,null);
  }
 }
 let seed=1;const visited=new Set();for(let i=0;i<10000;i++){assert(!visited.has(seed));visited.add(seed);seed=nextAdventureSeed(seed)}
 assert.equal(nextAdventureSeed(1),104730);
});
test('A transmissão reconstrói exatamente o traçado; a mesma semente reproduz o Vale',()=>{
 const t=make(104730),again=make(104730),d=JSON.parse(JSON.stringify(trackDescriptor(t)));
 assert.deepEqual(again.config,t.config);
 const clone=makeTrack(d.config,d.seed,d.quantity,d.advanced,d.level,d.mix);
 assert.equal(clone.length,t.length);assert.deepEqual(clone.routes.map(r=>r.points),t.routes.map(r=>r.points));
 assert.deepEqual(clone.obstacles,t.obstacles);assert.deepEqual(clone.speedZones,t.speedZones);
 assert.equal(CROSSROADS.features.length,14);
});
test('Corrida real no Vale: esferas completam os ramais sem saltar progresso ou produzir NaN',()=>{
 const t=make(1),race=new Race(t,defaultDrivers(),{laps:1,driverCount:6,seed:14,competitionLevel:'arcade'});
 race.start();const used=new Set();
 for(let i=0;i<600/STEP&&race.state!=='finished';i++){
  race.step();for(const b of race.balls){assert(Number.isFinite(b.s)&&Number.isFinite(b.x)&&Number.isFinite(b.v));if(b.routeId)used.add(b.routeId)}
 }
 assert.equal(race.state,'finished');assert(used.size>0);
 assert(race.balls.every(b=>b.status==='finished'&&b.laps===1&&b.routeVisits===b.routeExits));
});
