import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ReplayWipe,WIPE_SWITCH,WIPE_DURATION} from '../broadcast.js';
import {aerialView,onboardView} from '../renderer.js';
import {ALL_TRACKS,makeTrack,Race,defaultDrivers} from '../physics.js';
import {ReplayDirector} from '../replay.js';

test('cortina encobre a troca real e devolve a imagem ao vivo naturalmente',()=>{
 const wipe=new ReplayWipe();
 assert.equal(wipe.update(false,0).active,false);
 const into=wipe.update(true,100);assert(into.started&&into.hold);assert.equal(wipe.displayed,false);
 assert(wipe.update(true,100+WIPE_SWITCH-1).hold);
 const swap=wipe.update(true,100+WIPE_SWITCH);assert(swap.changed&&!swap.hold&&swap.active);assert.equal(wipe.displayed,true);
 assert.equal(wipe.update(true,100+WIPE_DURATION).active,false);
 const back=wipe.update(false,900);assert(back.started&&back.hold);assert.equal(back.target,false);
 assert(wipe.update(false,900+WIPE_SWITCH).changed);assert.equal(wipe.displayed,false);
 assert.equal(wipe.update(false,900+WIPE_DURATION).active,false);
});
test('cancelamento de replay antes da troca e preferência de movimento reduzido',()=>{
 const wipe=new ReplayWipe();
 wipe.update(true,100);assert.equal(wipe.update(false,110).active,false);
 assert.equal(wipe.displayed,false);assert.equal(wipe.update(true,120,true).hold,false);
 assert.equal(wipe.displayed,true);assert.equal(wipe.update(false,130,true).active,false);
});
test('zoom aéreo aproxima e afasta fisicamente a câmera, limitado ao intervalo seguro',()=>{
 const t=makeTrack(ALL_TRACKS[0],2026,0,true),b={s:t.length*.35,x:1,h:0};
 const near=aerialView(t,b,2.4),normal=aerialView(t,b,1),wide=aerialView(t,b,.6);
 assert(near.eye[1]<normal.eye[1]&&normal.eye[1]<wide.eye[1]);
 assert.deepEqual(near.target,wide.target);
 assert.deepEqual(aerialView(t,b,40),near);assert.deepEqual(aerialView(t,b,.001),wide);
});
test('onboard traseiro efetivamente olha na direção oposta, com enquadramento válido nos túneis',()=>{
 const configs=[ALL_TRACKS[0],ALL_TRACKS.find(t=>t.id==='monaco')];
 const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
 for(const c of configs){
  const t=makeTrack(c,2026,0,true);
  const candidates=Array.from({length:200},(_,i)=>i*t.length/200);
  const s=candidates.reduce((best,s)=>Math.abs(t.at(s).curve)<Math.abs(t.at(best).curve)?s:best,candidates[0]);
  const b={s,x:0,h:0},forward=t.frame(s).forward;
  for(const rear of [false,true]){
   const v=onboardView(t,b,rear),direction=v.target.map((x,i)=>x-v.eye[i]);
   assert(dot(direction,forward)*(rear?-1:1)>0,c.id);
   assert(v.eye.every(Number.isFinite)&&v.target.every(Number.isFinite));
  }
  for(const s of candidates.filter(s=>t.tunnelAt(s))){
   const b={s,x:0,h:0},front=onboardView(t,b,false,true),back=onboardView(t,b,true,true);
   assert(front.eye.every(Number.isFinite)&&back.target.every(Number.isFinite));
   assert.notDeepEqual(front.target,back.target);
  }
 }
});
test('replay escolhido da lista ao vivo não ativa o modo de revisão nem muda a corrida',()=>{
 const t=makeTrack(ALL_TRACKS[0],2026,0,true),r=new Race(t,defaultDrivers(),{driverCount:2,laps:2});
 r.state='running';const [a,b]=r.balls;for(const p of r.balls){p.status='active';p.v=10}
 const d=new ReplayDirector();
 for(let i=0;i<=160;i++){r.time=i*.05;a.s=10+r.time*10;b.s=a.s+(r.time<3?-1:1);d.capture(r)}
 const c=d.highlights.clips.find(c=>c.type==='overtake');assert(c);
 const state=JSON.stringify(r.balls),clock=r.time;
 assert(d.startArchived(c));assert.equal(!!d.playing.review,false);
 const view=d.tick(.1,r);assert(view.time<clock);assert.equal(JSON.stringify(r.balls),state);assert.equal(r.time,clock);
 assert.equal(d.startArchived({...c}),false);
 for(let i=0;i<90&&d.playing;i++)d.tick(.1,r);
 assert.equal(d.playing,null);
});

test('controles de zoom da transmissão e editor têm IDs independentes',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ['aerialZoomIn','aerialZoomOut','aerialZoomReset','zoomIn','zoomOut'])assert(ids.includes(id),id);
});
