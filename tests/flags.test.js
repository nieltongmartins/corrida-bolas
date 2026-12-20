import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,TRACKS,makeTrack,defaultDrivers} from '../physics.js';
import {ReplayDirector} from '../replay.js';
function fixture(){
 const track=makeTrack(TRACKS[0],2026,8,true),r=new Race(track,defaultDrivers(),{driverCount:3,laps:3});
 r.state='running';for(const b of r.balls){b.status='active';b.s=track.length*.42-b.id;b.v=10}
 return {r,track,d:new ReplayDirector()};
}
test('motivos independentes da mesma amarela, agrupamento e expiração por setor',()=>{
 const {r,track}=fixture(),[a,b]=r.balls;
 r.time=5;r.caution(a,4,'Impacto forte na barreira','impact:wall');r.time=6;r.caution(a,4,'Impacto forte na barreira','impact:wall');
 assert.equal(r.yellowFlags.length,1);assert.equal(r.yellowFlags[0].count,2);assert.equal(r.yellowFlags[0].time,5);assert.equal(r.yellowFlags[0].until,10);
 r.caution(b,5,'Esfera na área de escape','runoff');assert.equal(r.yellowFlags.length,2);assert.equal(r.yellowUntil[1],11);
 r.time=12;r.caution(a,4,'Impacto forte na barreira','impact:wall');assert.equal(r.yellowFlags.length,3);assert.equal(r.yellowFlags[2].lap,1);
 r.flagsEnabled=false;r.caution(b,5);assert.equal(r.yellowFlags.length,3);
 r.reset('qual');assert.equal(r.yellowFlags.length,0);r.flagsEnabled=true;r.caution(r.balls[0]);assert.equal(r.yellowFlags.length,0);
});
test('replay específico de cada motivo sem alterar estado da corrida, mesmo sem abandono',()=>{
 const {r,d}=fixture();let first,second;
 for(let i=0;i<=180;i++){
  r.time=i*.05;
  if(i===60)first=r.caution(r.balls[0],4,'Colisão forte entre esferas','impact:ball');
  if(i===100)second=r.caution(r.balls[1],5,'Esfera na área de escape','runoff');
  d.capture(r);
 }
 assert.equal(d.flagClips.size,2);const c=d.flagClip(first);assert.equal(c.ids[0],first.driverId);assert(c.frames[0].time<first.time);assert(c.end>first.time+1.9);
 assert.equal(d.flagClip(second).ids[0],second.driverId);
 const before=JSON.stringify(r.balls),clock=r.time;
 assert(d.startFlag(second));const picture=d.tick(.1,r);assert.equal(picture.replayPlan.ids[0],second.driverId);picture.balls[0].s=-999;
 assert.equal(JSON.stringify(r.balls),before);assert.equal(r.time,clock);
 r.reset();d.sync(r);assert.equal(d.flagClips.size,0);assert.equal(d.playing,null);
});
test('queda e abandono registram motivo físico e setor, sem confundir com o log limitado',()=>{
 const {r}=fixture(),b=r.balls[0];r.time=5;r.beginFall(b,'jumped');
 assert.match(r.yellowFlags[0].reason,/saltou/);
 for(let i=0;i<70;i++)r.emit('info','Registro auxiliar',b);
 assert.equal(r.events.length,48);assert.equal(r.yellowFlags.length,1);
 r.time=6;r.retireBall(b,b.retireReason,b.fallKind);assert.equal(r.yellowFlags.length,1);assert.equal(r.yellowFlags[0].count,2);
});
