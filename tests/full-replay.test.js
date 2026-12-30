import test from 'node:test';
import assert from 'node:assert/strict';
import {RaceFilm} from '../full-replay.js';
import {ReplayDirector} from '../replay.js';
import {Race,makeTrack,TRACKS,defaultDrivers} from '../physics.js';

test('prova completa em memória mantém largada, último quadro e busca em blocos sem modificar o resultado',async()=>{
 const race=new Race(makeTrack(TRACKS[0],2026,0,true),defaultDrivers(),{driverCount:4,laps:1,battle:{enabled:true}});
 const replay=new ReplayDirector(),film=replay.film=new RaceFilm();
 race.state='running';race.balls.forEach(b=>b.status='active');
 for(let i=0;i<=480;i++){
  race.time=i/24;
  for(const b of race.balls)b.s=10+race.time*4-b.id;
  if(i===60)race.emit('power','Ataque',race.balls[2],{action:'use'});
  if(i===480){race.state='finished';race.balls.forEach(b=>{b.finish=20;b.status='finished'})}
  replay.capture(race);
 }
 assert(film.done);assert(replay.frames[0].time>0);
 const result=JSON.stringify(race.balls);
 for(const t of [0,19.9,2,2.01,1.99,12.5,20,0]){
  const f=await film.sample(t);assert.equal(f.balls.length,4);
  assert(Math.abs(f.balls[1].s-(8+t*4))<1e-6);assert.equal(f.time,t);
  assert(f.battle);assert(film.cache.size<=3);
 }
 assert.equal((await film.sample(20)).balls[0].status,'finished');
 assert.equal(film.markers.filter(e=>e.label==='Ataque').length,1);
 assert.equal(JSON.stringify(race.balls),result);
 replay.reset();assert(!film.done);assert.equal(film.blocks.length,0);assert.equal(film.cache.size,0);
});
test('classificação e teste de volta não geram gravação completa',()=>{
 const d=new ReplayDirector(),film=d.film=new RaceFilm();
 for(const mode of ['qual','test'])d.capture({mode,state:'finished',serial:1});
 assert.equal(film.blocks.length,0);assert.equal(film.done,false);
});
