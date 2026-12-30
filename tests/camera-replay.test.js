import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ReplayWipe,WIPE_SWITCH,WIPE_DURATION,CLIP_FADE_SWITCH,CLIP_FADE_DURATION,lapClockState} from '../broadcast.js';
import {Renderer,aerialPanDelta,aerialView,onboardView,aerialBounds,cameraRange,AERIAL_ZOOM_MIN,AERIAL_ZOOM_MAX} from '../renderer.js';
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
test('fade entre clipes mantém o quadro anterior, troca no escuro e abre sem vinheta',()=>{
 const wipe=new ReplayWipe();
 wipe.update(true,0,true,'a');
 const start=wipe.update(true,100,false,'b');assert(start.started&&start.clipFade&&start.hold);assert.equal(start.opacity,0);
 const close=wipe.update(true,100+CLIP_FADE_SWITCH/2,false,'b');assert.equal(close.opacity,.5);assert.equal(wipe.displayedClip,'a');
 const swap=wipe.update(true,100+CLIP_FADE_SWITCH,false,'b');assert(swap.changed&&!swap.hold);assert.equal(swap.opacity,1);assert.equal(wipe.displayedClip,'b');
 const open=wipe.update(true,100+CLIP_FADE_SWITCH*1.5,false,'b');assert.equal(open.opacity,.5);assert(!open.changed);
 assert.equal(wipe.update(true,100+CLIP_FADE_DURATION,false,'b').active,false);
 assert.equal(wipe.update(true,100+CLIP_FADE_DURATION+1,false,'b').active,false);
});
test('seleções rápidas substituem o destino do fade e movimento reduzido evita a espera',()=>{
 const wipe=new ReplayWipe();wipe.update(true,0,true,1);
 wipe.update(true,100,false,2);
 const redirected=wipe.update(true,200,false,3);assert(redirected.clipFade&&redirected.hold&&!redirected.started);
 assert(wipe.update(true,100+CLIP_FADE_SWITCH,false,3).changed);assert.equal(wipe.displayedClip,3);
 assert.equal(wipe.update(true,400,true,4).active,false);assert.equal(wipe.displayedClip,4);
 assert.equal(wipe.update(false,500).clipFade,false);
});
test('zoom aéreo aproxima e afasta fisicamente a câmera, limitado ao intervalo seguro',()=>{
 const t=makeTrack(ALL_TRACKS[0],2026,0,true),b={s:t.length*.35,x:1,h:0};
 const near=aerialView(t,b,AERIAL_ZOOM_MAX),normal=aerialView(t,b,1),wide=aerialView(t,b,.6),full=aerialView(t,b,AERIAL_ZOOM_MIN);
 assert(near.eye[1]<normal.eye[1]&&normal.eye[1]<wide.eye[1]);
 assert.deepEqual(near.target,wide.target);
 assert.deepEqual(aerialView(t,b,40),near);assert.deepEqual(aerialView(t,b,.001),full);
 assert(full.eye[1]-full.target[1]>190);assert(full.eye[1]>wide.eye[1]*4);
});
test('deslocamento aéreo acompanha os eixos da tela sem componente vertical',()=>{
 const eye=[-5,19,7],target=[0,0,0],right=aerialPanDelta(eye,target,60,0,400),up=aerialPanDelta(eye,target,0,-60,400);
 assert.equal(right[1],0);assert.equal(up[1],0);
 assert(right[0]>0&&right[2]>0);assert(up[0]>0&&up[2]<0);
 assert(Math.abs(right[0]*up[0]+right[2]*up[2])<1e-9);
 assert.deepEqual(aerialPanDelta(eye,target,-60,0,400).map(v=>Math.abs(v)),right.map(v=>Math.abs(v)));
 assert(Math.hypot(...aerialPanDelta(eye.map(v=>v*2),target,60,0,400))>Math.hypot(...right));
});
test('câmera aérea translada olho e alvo juntos, respeita limites e reseta ao trocar de câmera',()=>{
 const t=makeTrack(ALL_TRACKS[0],2026,0,true),r=new Race(t,defaultDrivers(),{driverCount:2,laps:2});
 const cam=Object.assign(Object.create(Renderer.prototype),{track:t,aerialBounds:aerialBounds(t),aerialZoom:1.7,aerialPan:[0,0,0]});
 const fov=cam.camera(r,'overview',1,-1,.016);
 const eye=[...cam.eye],target=[...cam.target];
 assert(cam.panAerial(50,-40,500));
 const shift=cam.aerialPan;
 assert.notDeepEqual(shift,[0,0,0]);assert.equal(shift[1],0);
 assert.equal(cam.aerialZoom,1.7);assert.equal(cam.aerialFov,fov);
 for(let i=0;i<3;i++){assert(Math.abs(cam.eye[i]-eye[i]-shift[i])<1e-9);assert(Math.abs(cam.target[i]-target[i]-shift[i])<1e-9)}
 cam.camera(r,'overview',1,-1,.016);assert.deepEqual(cam.aerialPan,shift);
 cam.resetAerialPan();assert.deepEqual(cam.aerialPan,[0,0,0]);assert(cam.eye.every((v,i)=>Math.abs(v-eye[i])<1e-9));
 cam.panAerial(1e6,-1e6,500);assert(Math.hypot(...cam.aerialPan)<=cam.aerialBounds.radius*2+1e-8);
 cam.camera(r,'chase',1,-1,.016);assert.deepEqual(cam.aerialPan,[0,0,0]);assert.equal(cam.panAerial(10,0,500),false);
 cam.camera(r,'overview',1,-1,.016);assert.equal(cam.aerialZoom,1.7);assert.deepEqual(cam.eye,eye);assert.deepEqual(cam.target,target);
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
 const oldKey=view.replayPlan.key;
 assert(d.startArchived(c));assert.notEqual(d.tick(0,r).replayPlan.key,oldKey);assert.equal(d.playing.cursor,c.frames[0].time);
 for(let i=0;i<90&&d.playing;i++)d.tick(.1,r);
 assert.equal(d.playing,null);
});

test('controles de zoom da transmissão e editor têm IDs independentes',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ['aerialZoomIn','aerialZoomOut','aerialZoomReset','zoomIn','zoomOut'])assert(ids.includes(id),id);
});

test('visão geral enquadra o circuito e mantém a geometria visível em retrato e paisagem',()=>{
 const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),norm=a=>a.map(v=>v/Math.hypot(...a));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const config of ALL_TRACKS){
  const t=makeTrack(config,2026,0,true),bounds=aerialBounds(t),ball={s:t.length*.73,x:0,h:0};
  for(const aspect of [.45,1.78]){
   const v=aerialView(t,ball,.1,aspect,bounds),range=cameraRange('overview',v.eye,v.target),front=norm(sub(v.target,v.eye)),right=norm(cross(front,[0,1,0])),up=cross(right,front),tan=Math.tan(v.fov*Math.PI/360);
   for(let i=0;i<t.samples.length;i+=Math.max(1,Math.floor(t.samples.length/90))){
    const q=t.samples[i],delta=sub([q.x,q.y,q.z],v.eye),depth=dot(delta,front);
    assert(depth>range.near&&depth<range.far,config.id);
    assert(Math.abs(dot(delta,right))<depth*tan*aspect,config.id+' largura');
    assert(Math.abs(dot(delta,up))<depth*tan,config.id+' altura');
    assert(Math.hypot(...delta)<range.fogStart,config.id+' névoa');
   }
  }
 }
});
test('relógio da volta inicia no sensor, zera na próxima passagem e congela o tempo final',()=>{
 const b={status:'grid',s:-2,laps:0,lapStart:null,last:null};
 assert.equal(lapClockState(b,9,100).elapsed,Infinity);assert.equal(lapClockState(b,9,100).progress,0);
 Object.assign(b,{status:'active',s:40,lapStart:2.5});
 assert.equal(lapClockState(b,17.5,100).elapsed,15);assert.equal(lapClockState(b,17.5,100).progress,.4);
 Object.assign(b,{s:100,laps:1,lapStart:25,last:22.5});
 assert.equal(lapClockState(b,25,100).elapsed,0);assert.equal(lapClockState(b,26,100).lap,2);
 Object.assign(b,{status:'finished',s:200,laps:2,lapStart:49,last:24});
 const final=lapClockState(b,90,100);assert.equal(final.elapsed,24);assert.equal(final.progress,1);assert.equal(final.lap,2);assert(final.completed);
});
test('replay preserva a passagem que iniciou a volta de cada esfera',()=>{
 const t=makeTrack(ALL_TRACKS[0],2026,0,true),r=new Race(t,defaultDrivers(),{driverCount:1,laps:2}),d=new ReplayDirector();
 r.state='running';const b=r.balls[0];b.status='active';b.lapStart=.25;
 for(let i=1;i<=80;i++){r.time=i*.05;b.s=10+r.time*10;d.capture(r)}
 assert(d.start(false));const picture=d.tick(.1,r);
 assert.equal(picture.balls[0].lapStart,.25);
 assert.equal(lapClockState(picture.balls[0],picture.time,t.length).elapsed,Math.max(0,picture.time-.25));
});
