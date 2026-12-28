import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,statSync} from 'node:fs';
import {AUDIO_FILES,audioSettings,audioPosition,impactGain,recentSoundEvents,soundPointVisible,visibleSoundEvent,RaceAudio} from '../audio.js';
import {Race,makeTrack,TRACKS,defaultDrivers,RADIUS} from '../physics.js';
import {makeProgramFrame,cameraState,studioSettings} from '../studio-state.js';
test('assets localizados e preferências limitadas inclusive volume zero',()=>{
 assert.equal(audioSettings({master:0,impacts:101,crowd:-3,enabled:false}).master,0);
 assert.equal(audioSettings({impacts:101}).impacts,100);assert.equal(audioSettings({crowd:-3}).crowd,0);
 assert.equal(audioSettings({enabled:false}).enabled,false);assert.equal(audioSettings().spatial,true);
 const files=Object.values(AUDIO_FILES).flat();assert.equal(files.length,16);assert(!files.includes('rolling'));assert(!Object.hasOwn(audioSettings({rolling:100}),'rolling'));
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
 const event=race.soundEvents.find(e=>e.kind==='ball');assert(event.power>.4);assert.equal(event.position.length,3);assert.deepEqual(new Set(event.ballIds),new Set([a.id,b.id]));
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

const projection={matrix:[1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-.2,0],height:720,diameterScale:300,visibleIds:new Set([1,2]),serial:1,time:1,shot:'a'};
test('som usa a projeção real: fora do quadro, atrás da câmera e partículas minúsculas não são audíveis',()=>{
 assert(soundPointVisible([0,0,-4],projection,5));
 assert(!soundPointVisible([8,0,-4],projection,5));
 assert(!soundPointVisible([0,8,-4],projection,5));
 assert(!soundPointVisible([0,0,4],projection,5));
 assert(!soundPointVisible([0,0,-100],projection,5));
});
test('colisão exige as duas esferas na imagem; parede exige a esfera e o impacto visíveis',()=>{
 const ball={kind:'ball',ballIds:[1,2],position:[0,0,-4]};
 assert(visibleSoundEvent(ball,projection));
 const single={...projection,visibleIds:new Set([1])};
 assert(!visibleSoundEvent(ball,single));
 assert(!visibleSoundEvent({...ball,position:[9,0,-4]},projection));
 assert(visibleSoundEvent({kind:'wall',ballIds:[1],position:[0,0,-4]},single));
 assert(!visibleSoundEvent({kind:'wall',ballIds:[2],position:[0,0,-4]},single));
 assert(!visibleSoundEvent({kind:'ball',ballIds:[1],position:[0,0,-4]},single));
});
test('mixer não toca rolamento, impactos invisíveis, eventos antigos ou contatos após mudança de câmera',()=>{
 const mixer=new RaceAudio(),played=[],loops=[];
 mixer.context={state:'running',currentTime:1};mixer.sample=(...args)=>played.push(args);mixer.loop=(...args)=>loops.push(args);
 mixer.level=()=>{};mixer.stopContacts=()=>{};
 const renderer={audioFrame:{...projection},eye:[0,0,0],target:[0,0,-4]},prefs=audioSettings({spatial:false});
 const run=(time,events,visibleIds=new Set([1,2]),shot='a')=>{
  mixer.context.currentTime+=.1;renderer.audioFrame={...projection,time,visibleIds,shot};
  mixer.update({serial:1,state:'running',time,soundEvents:events}, {},renderer,prefs);
 };
 const event=(seq,time,ids=[1,2],position=[0,0,-4],power=3)=>({seq,time,kind:'ball',ballIds:ids,position,power});
 run(1,[]);run(1.03,[]);run(1.08,[event(1,1.07)],new Set([1]));assert.equal(played.length,0);
 run(1.11,[event(1,1.07),event(2,1.10,[1,2],[9,0,-4])]);assert.equal(played.length,0);
 run(1.15,[event(3,1.14)]);assert.equal(played.length,1);
 run(1.19,[event(4,1.18)],new Set([1,2]),'b');assert.equal(played.length,1);
 run(1.40,[event(5,1.15)] ,new Set([1,2]),'b');assert.equal(played.length,1);
 assert(loops.every(([name])=>name==='crowd'));
});
