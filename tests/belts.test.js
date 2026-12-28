import test from 'node:test';
import assert from 'node:assert/strict';
import {BELT_SPEED,BELT_STYLES,BELT_DEFAULT,beltStyle,beltPreference,beltTravel,beltZones,nearestBeltSources,planTrackSupports} from '../belts.js';
import {audioSettings,beltSoundMix,beltLoopSamples,RaceAudio} from '../audio.js';
import {TRACKS,ALL_TRACKS,makeTrack,Race,defaultDrivers} from '../physics.js';
import {makeProgramFrame,cameraState,studioSettings} from '../studio-state.js';

test('quatro acabamentos e preferência aleatória são independentes da física',()=>{
 assert.equal(Object.keys(BELT_STYLES).length,4);assert.equal(beltStyle('random'),BELT_DEFAULT);assert.equal(beltStyle('toString'),BELT_DEFAULT);
 assert.equal(beltPreference('random'),'random');assert.equal(beltPreference('bad'),BELT_DEFAULT);assert.equal(BELT_SPEED,10.5);
 assert.equal(beltTravel(1),10.5);assert.equal(beltTravel(21),10.5);assert.equal(beltTravel(0),0);
 for(const {pitch} of Object.values(BELT_STYLES))assert(Math.abs(210/pitch-Math.round(210/pitch))<1e-8);
 const t=makeTrack(TRACKS[0],2026,0,true),a=new Race(t,defaultDrivers(),{driverCount:2,beltStyle:'rubber'}),b=new Race(t,defaultDrivers(),{driverCount:2,beltStyle:'rollers'});
 a.start();b.start();for(let i=0;i<600;i++){a.step(1/120);b.step(1/120)}
 assert.deepEqual(a.balls,b.balls);
 assert.equal(makeProgramFrame(a,null,cameraState({}),studioSettings({}),null,1,audioSettings(),'sport').beltStyle,'sport');
});
test('zonas preservam limites e unem sobreposições, sem degraus na transição física',()=>{
 assert.deepEqual(beltZones({length:100,belts:[[.8,.94],[.2,.4],[.3,.5]]}),[[20,50],[80,94]]);
 for(const config of TRACKS){
  const t=makeTrack(config,2026,0,true);
  for(const s of beltZones(t).flat()){
   const a=t.point(s-.005,0),b=t.point(s+.005,0);assert(Math.hypot(...a.map((v,i)=>v-b[i]))<.04,config.id);
  }
 }
});
test('pórticos reforçam rampas e curvas, pilares não invadem o espaço acima do piso',()=>{
 let ramps=0,curves=0,simple=0;
 for(const config of ALL_TRACKS){
  const t=makeTrack(config,2026,0,true);const p=planTrackSupports(t);assert(p.length>0,config.id);
  for(const q of p){
   const a=t.at(q.s);assert(q.columns.every(c=>c.every(Number.isFinite)&&c[1]>.65),config.id);
   for(const c of q.columns){const l=(c[0]-a.x)*a.nx+(c[2]-a.z)*a.nz;assert(c[1]<t.point(q.s,l)[1],config.id)}
   if(q.kind==='portal'){assert.equal(q.columns.length,2);if(q.lift)ramps++;else{curves++;assert(Math.abs(a.curve)>.022)}}
   else simple++;
  }
 }
 assert(ramps>20&&curves>10&&simple>20);
});
test('planejador exclui colunas que cruzariam um ramal inferior',()=>{
 const t=makeTrack(TRACKS[0],2026,0,true),p=planTrackSupports(t).find(p=>p.kind==='portal'&&p.columns.every(q=>q[1]>7));
 assert(p);
 const [a,b]=p.columns;t.routes=[{points:[{s:p.s,x:a[0],y:a[1]-4,z:a[2],width:7},{s:p.s,x:b[0],y:b[1]-4,z:b[2],width:7}]}];
 const after=planTrackSupports(t);assert(!after.some(q=>q.s===p.s&&q.kind==='portal'));
});
test('motor da esteira aproxima, afasta e pan funciona independente da posição da esfera',()=>{
 const t=makeTrack(TRACKS[0],2026,0,true),[a,b]=beltZones(t)[0],q=t.point((a+b)/2,0),eye=q.map((v,i)=>v+(i===1?2:0)),target=q.map((v,i)=>v+(i===2?8:0));
 assert(nearestBeltSources(t,eye)[0].distance<3);
 const near=beltSoundMix(t,eye,target,100),far=beltSoundMix(t,[eye[0],eye[1]+15,eye[2]],target,100),distant=beltSoundMix(t,[eye[0],eye[1]+80,eye[2]],target,100);
 assert(near.gain>far.gain&&far.gain>distant.gain&&distant.gain===0);
 assert.equal(beltSoundMix(t,eye,target,0).gain,0);assert.equal(beltSoundMix(t,eye,target,100,false).pan,0);
 assert.equal(audioSettings({beltEnabled:false,belt:0}).beltEnabled,false);assert.equal(audioSettings({belt:110}).belt,100);
 const samples=Object.keys(BELT_STYLES).map(s=>beltLoopSamples(s,24000));
 for(const pcm of samples){assert.equal(pcm.length,48000);assert.equal(Math.abs(pcm[0]),0);assert.equal(Math.abs(pcm.at(-1)),0);assert(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<=.5));assert(pcm.some(v=>Math.abs(v)>.06))}
 assert.notDeepEqual(samples[0],samples[1]);
});
test('voz mecânica é criada só perto da esteira; mute e corte limpam a voz',()=>{
 const t=makeTrack(TRACKS[0],2026,0,true),[a,b]=beltZones(t)[0],q=t.point((a+b)/2,0),eye=q.map((v,i)=>v+(i===1?2:0));
 const target=q.map((v,i)=>v+(i===2?8:0)),stops=[],started=[];
 const param=()=>({value:0,setTargetAtTime(v){this.value=v},cancelScheduledValues(){}});
 const node=()=>({connect(){},disconnect(){}});
 const mixer=new RaceAudio();mixer.context={state:'running',currentTime:1,sampleRate:24000,createBuffer:(n,l,r)=>({duration:l/r,getChannelData:()=>new Float32Array(l)}),createGain:()=>({...node(),gain:param()}),createStereoPanner:()=>({...node(),pan:param()}),createBufferSource:()=>({...node(),playbackRate:param(),start:(...args)=>started.push(args),stop:(...args)=>stops.push(args)})};
 mixer.master={};const settings=audioSettings({belt:30});
 mixer.updateBelt({time:1},t,{eye,target,beltStyle:'metal'},settings,false);assert.equal(mixer.beltVoice.style,'metal');assert.equal(started.length,1);
 mixer.context.currentTime+=.1;mixer.updateBelt({time:1.15},t,{eye,target,beltStyle:'metal'},settings,false);assert.equal(started.length,1);
 mixer.updateBelt({time:1.15},t,{eye,target,beltStyle:'sport'},settings,true);assert.equal(mixer.beltVoice.style,'sport');assert.equal(stops.length,1);
 mixer.updateBelt({time:1.2},t,{eye,target,beltStyle:'sport'},{...settings,beltEnabled:false},false);assert.equal(mixer.beltVoice,null);assert.equal(stops.length,2);
});
