import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,statSync} from 'node:fs';
import {AUDIO_FILES,audioSettings,audioPosition,rollingPosition,rollingMix,impactGain,recentSoundEvents,soundPointVisible,visibleSoundEvent,RaceAudio} from '../audio.js';
import {Race,makeTrack,TRACKS,defaultDrivers,RADIUS} from '../physics.js';
import {makeProgramFrame,cameraState,studioSettings} from '../studio-state.js';
test('assets localizados e preferências limitadas inclusive volume zero',()=>{
 assert.equal(audioSettings({master:0,impacts:101,crowd:-3,enabled:false}).master,0);
 assert.equal(audioSettings({impacts:101}).impacts,100);assert.equal(audioSettings({crowd:-3}).crowd,0);
 assert.equal(audioSettings({enabled:false}).enabled,false);assert.equal(audioSettings().spatial,true);
 const files=Object.values(AUDIO_FILES).flat();assert.equal(files.length,17);assert(files.includes('rolling-table'));assert.equal(audioSettings().rolling,15);assert.equal(audioSettings({rolling:120}).rolling,100);assert.equal(audioSettings({crowdEnabled:false,rollingEnabled:false}).crowdEnabled,false);assert.equal(audioSettings({rollingEnabled:false}).rollingEnabled,false);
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
test('mixer mantém impactos invisíveis, antigos e de outra câmera em silêncio',()=>{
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


test('rolagem continua fora do quadro e cresce até a passagem por câmera fixa',()=>{
 const eye=[0,0,0],target=[0,0,-5],ball={id:1,speed:12};
 const pass=x=>rollingPosition({...ball,position:[x,0,-5]},eye,target);
 const values=[-40,-20,-8,0,8,20,40].map(x=>pass(x).gain);
 assert(values[0]>0&&values[0]<values[1]&&values[1]<values[2]&&values[2]<values[3]);
 assert(values[3]>values[4]&&values[4]>values[5]&&values[5]>values[6]);
 assert(pass(-8).pan<0&&pass(8).pan>0);
 const behind=z=>rollingPosition({...ball,position:[0,0,z]},eye,target).gain;
 assert(behind(4)>behind(15));assert(behind(4)>0);assert.equal(behind(60),0);
 assert.equal(rollingPosition({...ball,position:[0,0,-4],speed:0},eye,target).gain,0);
 assert.equal(rollingPosition({...ball,position:[0,0,-4],covered:true},eye,target).gain,0);
 assert(rollingPosition({...ball,position:[0,0,-4],speed:18},eye,target).rate>rollingPosition({...ball,position:[0,0,-4],speed:3},eye,target).rate);
});
test('mix individual mantém todas as esferas próximas, limita o conjunto e mantém atenuação mesmo sem estéreo',()=>{
 const balls=Array.from({length:22},(_,id)=>({id,position:[1,0,-3],speed:12}));
 const mix=rollingMix(balls,[0,0,0],[0,0,-5],15,false);
 assert.equal(mix.length,22);assert(mix.every(b=>b.gain>0&&b.pan===0));
 assert(mix.reduce((n,b)=>n+b.gain,0)<=.15*.75*1.65+1e-8);
 assert(rollingMix([{...balls[0],position:[30,0,-3]}],[0,0,0],[0,0,-5],15)[0].gain<mix[0].gain);
});
test('vozes de rolamento individuais preservam fase, são liberadas ao sair, pausar ou cortar e a torcida pode ser desativada',()=>{
 const mixer=new RaceAudio(),start=[],stops=[],params=()=>({value:0,setTargetAtTime(v){this.value=v},cancelScheduledValues(){}}),
 node=()=>({connect(){},disconnect(){}});
 mixer.context={state:'running',currentTime:1,createBufferSource:()=>({...node(),playbackRate:params(),start:(t,o)=>start.push(o),stop:t=>stops.push(t)}),createGain:()=>({...node(),gain:params()}),createStereoPanner:()=>({...node(),pan:params()})};
 mixer.rollingFilter=node();mixer.buffers.set('rolling-table',{duration:6});
 const eye=[0,0,0],target=[0,0,-5],settings=audioSettings(),a={id:1,position:[0,0,-3],speed:10},b={id:2,position:[1,0,-3],speed:9};
 mixer.updateRolling({rolling:[a,b]},eye,target,settings);assert.equal(mixer.rollingVoices.size,2);assert.notEqual(start[0],start[1]);
 mixer.updateRolling({rolling:[a,b]},eye,target,settings);assert.equal(start.length,2);
 mixer.updateRolling({rolling:[b]},eye,target,settings);assert.equal(mixer.rollingVoices.size,1);assert.equal(stops.length,1);
 mixer.updateRolling({rolling:[b]},eye,target,{...settings,rollingEnabled:false});assert.equal(mixer.rollingVoices.size,0);assert.equal(stops.length,2);
 const calls=[];mixer.loop=(...args)=>calls.push(args);mixer.level=()=>{};
 mixer.update({serial:1,time:1,state:'running'}, {},{eye,target,audioFrame:{serial:1,time:1,rolling:[a],shot:'x'}},{...settings,crowdEnabled:false});
 assert.deepEqual(calls[0],['crowd',0]);assert.equal(mixer.rollingVoices.size,1);
 mixer.context.currentTime+=.1;mixer.update({serial:1,time:1,state:'paused'}, {},{eye,target},settings);assert.equal(mixer.rollingVoices.size,0);
});
