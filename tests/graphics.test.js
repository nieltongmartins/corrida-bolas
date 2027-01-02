import test from 'node:test';
import assert from 'node:assert/strict';
import {Renderer,graphicSettings,adaptScale} from '../renderer.js';
import {ALL_TRACKS,makeTrack,Race,defaultDrivers} from '../physics.js';

test('Qualidade reduz carga em quadros lentos e retoma aos poucos',()=>{
 assert.equal(adaptScale(1,16),1);
 assert(adaptScale(1,32)<adaptScale(1,24));
 assert.equal(adaptScale(.55,40),.55);
 assert.equal(adaptScale(.8,17.9),.8);
 assert(adaptScale(.8,16)>.8);
 assert.equal(graphicSettings(null).quality,'auto');
 assert.equal(graphicSettings({quality:'unknown'}).quality,'auto');
 assert.equal(graphicSettings().blur,false);
});

test('Plataformas usam malhas persistentes e renderizar não avança a corrida',()=>{
 const before=globalThis.window;
 globalThis.window={matchMedia:()=>({matches:false}),devicePixelRatio:1};
 try{
  let uploads=0,instances=0;
  const ext={drawArraysInstancedANGLE(){instances++},vertexAttribDivisorANGLE(){}};
  const gl=new Proxy({getExtension:name=>name==='ANGLE_instanced_arrays'?ext:null,bufferData(_,v){uploads++;assert(v.every(Number.isFinite))}},{get:(o,k)=>o[k]||(()=>true)});
  const canvas={clientWidth:960,clientHeight:540,getContext:()=>gl};
  const t=makeTrack(ALL_TRACKS[0],42,0,true,'arcade',{challenge:{mode:'extreme',modules:['wave','elevator'],events:['snow']}});
  const race=new Race(t,defaultDrivers(),{driverCount:22});
  const r=new Renderer(canvas,canvas);
  r.setTrack(t);assert(r.platforms.length>0);
  race.time=12;const pos=race.balls.map(b=>b.s);
  uploads=0;
  for(const time of ['day','night','dawn','sunset']){
   r.graphics={time,quality:'ultra',focus:true};
   r.render(race,'chase',1,-1,.016,false);
  }
  assert.equal(uploads,0);assert.equal(race.time,12);assert.deepEqual(race.balls.map(b=>b.s),pos);
  r.drawPosts([0,0,0,1,1,1,1]);assert.equal(instances,1);
  r.dispose();
 }finally{globalThis.window=before}
});
