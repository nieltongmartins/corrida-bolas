import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,statSync} from 'node:fs';
import {AUDIO_FILES,audioSettings,audioPosition,impactGain,recentSoundEvents} from '../audio.js';
import {Race,makeTrack,TRACKS,defaultDrivers,RADIUS} from '../physics.js';
import {makeProgramFrame,cameraState,studioSettings} from '../studio-state.js';
test('assets localizados e preferências limitadas inclusive volume zero',()=>{
 assert.equal(audioSettings({master:0,impacts:101,crowd:-3,enabled:false}).master,0);
 assert.equal(audioSettings({impacts:101}).impacts,100);assert.equal(audioSettings({crowd:-3}).crowd,0);
 assert.equal(audioSettings({enabled:false}).enabled,false);assert.equal(audioSettings().spatial,true);
 const files=Object.values(AUDIO_FILES).flat();assert.equal(files.length,17);
 for(const f of files){const u=new URL('../audio/'+f+'.mp3',import.meta.url);assert(existsSync(u));assert(statSync(u).size>1000)}
});
test('intensidade e distância alteram ganho sem interferir com a física',()=>{
 assert(impactGain(4)>impactGain(.5));assert.equal(impactGain(100),1);
 const near=audioPosition([0,0,3],[0,0,0],[0,0,1]),far=audioPosition([0,0,60],[0,0,0],[0,0,1]);
 assert(near.gain>far.gain);assert.equal(audioPosition([0,0,60],[0,0,0],[0,0,1],false).gain,1);
});
test('choque real entre duas esferas produz um só evento de áudio',()=>{
 const track=makeTrack(TRACKS[0],1,0,false),race=new Race(track,defaultDrivers(),{driverCount:2});
 const [a,b]=race.balls;race.state='running';race.time=2;
 Object.assign(a,{status:'active',s:20,x:0,v:10,vx:0});Object.assign(b,{status:'active',s:20+RADIUS*1.5,x:0,v:1,vx:0});
 race.collide();assert.equal(race.soundEvents.filter(e=>e.kind==='ball').length,1);
 const event=race.soundEvents.find(e=>e.kind==='ball');assert(event.power>.4);assert.equal(event.position.length,3);
 const frame=makeProgramFrame(race,null,cameraState({}),studioSettings({}),null,1,audioSettings());
 assert(frame.soundEvents.some(e=>e.seq===event.seq));assert.equal(frame.audio.master,75);
});
test('contatos repetidos são limitados e eventos antigos não são enviados',()=>{
 const race=new Race(makeTrack(TRACKS[0],1,0,false),defaultDrivers(),{driverCount:1}),b=race.balls[0];
 race.sound('wall',b,1);race.sound('wall',b,2);assert.equal(race.soundEvents.length,1);
 race.time=.2;race.sound('wall',b,2);assert.equal(race.soundEvents.length,2);
 for(let i=0;i<100;i++){race.time+=.2;race.sound('wall',b,1)}
 assert.equal(race.soundEvents.length,64);assert(recentSoundEvents(race).length<=3);
 race.reset();assert.equal(race.soundEvents.length,0);
});
