import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKS,makeTrack,Race,defaultDrivers,STEP} from '../physics.js';
import {ReplayDirector,HighlightArchive,MAX_HIGHLIGHTS} from '../replay.js';
const setup=(count=12,options={})=>{
 const t=makeTrack(TRACKS[0],2026,12,true),r=new Race(t,defaultDrivers(),{driverCount:count,laps:1,retire:false,...options});
 r.state='running';for(const b of r.balls)Object.assign(b,{status:'active',v:10,laps:0});
 return [r,new ReplayDirector()];
};
function series(r,d,end,movement){
 for(let i=0;i<=Math.round(end/.05);i++){
  r.time=i*.05;for(const [j,b] of r.balls.entries()){b.s=200-j*3+r.time*10;b.x=j%2?1:-1}
  movement(r.time,r.balls);d.capture(r)
 }
}
test('captura ultrapassagens fora do top 8 e múltiplas simultâneas sem depender do replay ao vivo',()=>{
 const [r,d]=setup();
 series(r,d,8,(t,b)=>{if(t>=3){b[9].s=b[8].s+1;b[11].s=b[10].s+1;b[1].s=b[0].s+1}});
 const clips=d.highlights.select(0,'overtake');
 assert.equal(clips.length,2);assert(clips.some(c=>c.position===1));
 const group=clips.find(c=>c.position===9);assert(group);assert.equal(group.passes,2);
 assert.deepEqual(new Set(group.ids),new Set([9,10,11,12]));
 assert.equal(r.overtakes,3);assert.equal(d.highlights.select(10,'overtake')[0],group);assert.equal(d.highlights.select(12,'overtake')[0],group);
 for(const c of clips){assert(c.frames[0].time<c.time-2);assert(c.end>c.time+1.9);assert.equal(c.lap,1)}
});
test('não grava inversões rápidas nem ganho de posição por abandono ou chegada',()=>{
 const [r,d]=setup(4);
 series(r,d,8,(t,b)=>{
  if(t>=2&&t<2.2)b[1].s=b[0].s+1;
  if(t>=4)b[0].status='retired';
  if(t>=6){b[1].status='finished';b[1].finish=6}
 });
 assert.equal(d.highlights.select(0,'overtake').length,0);
});
test('clipe de vitória é preservado no último quadro sem disputar espaço com o replay automático',()=>{
 const [r,d]=setup(2);
 series(r,d,5,()=>{});
 r.time=5.02;const [a,b]=r.balls;a.status='finished';a.finish=5.01;b.status='finished';b.finish=5.02;
 r.finishOrder=[a.id,b.id];r.emit('finish','Chegada',a);r.emit('finish','Chegada',b);r.state='finished';d.capture(r);
 const clips=d.highlights.select(0,'finish');assert.equal(clips.length,1);assert.deepEqual(clips[0].ids,[a.id,b.id]);assert(clips[0].frames.length>12);assert.equal(clips[0].end,5.02);
});
test('controle de pausa, velocidade, salto no tempo, fim e reinício preserva estados e resultado original',()=>{
 const [r,d]=setup(2);
 series(r,d,7,(t,b)=>{if(t>=3)b[1].s=b[0].s+1});
 const c=d.highlights.clips[0],original=JSON.stringify(c.frames),live=JSON.stringify(r.balls),time=r.time;
 assert(d.startHighlight(c,.5));const p=d.playing,start=p.cursor;
 d.tick(.2,r);assert(Math.abs(p.cursor-start-.1)<1e-8);
 p.paused=true;const paused=p.cursor;d.tick(.25,r);assert.equal(p.cursor,paused);
 d.seekHighlight(.75);const view=d.tick(.1,r);assert.equal(view.time,p.cursor);assert.equal(p.paused,true);
 d.seekHighlight(1);const end=d.tick(.1,r);end.balls[0].q[0]=99;end.balls[0].s=-999;
 assert.equal(p.ended,true);assert.equal(p.autoEnd,false);assert.equal(JSON.stringify(c.frames),original);assert.equal(JSON.stringify(r.balls),live);assert.equal(r.time,time);
 assert(d.startHighlight(c,2));for(let i=0;i<100;i++)d.tick(.1,r);assert(d.playing.ended);assert(d.playing.paused);assert(d.playing.autoEnd);
 r.reset('race');d.sync(r);assert.equal(d.highlights.clips.length,0);assert.equal(d.playing,null);
});
test('limite de memória conserva vitória, lances de participantes raros e ordem cronológica',()=>{
 const a=new HighlightArchive(),frames=[{time:0},{time:1}];let n=0;
 for(let i=0;i<MAX_HIGHLIGHTS+20;i++)a.add({type:'overtake',priority:3,ids:[1,2],time:n++,frames});
 a.add({type:'overtake',priority:3,ids:[19,20],time:n++,frames});
 a.add({type:'finish',priority:6,ids:[1],time:n++,frames});
 assert.equal(a.clips.length,MAX_HIGHLIGHTS);assert.equal(a.select(20).length,1);assert.equal(a.select(1,'finish').length,1);assert(a.discarded>0);
 assert(a.clips.every((c,i)=>!i||c.time>=a.clips[i-1].time));
});
test('corrida real com 22 esferas grava ultrapassagens de diferentes participantes e vencedor',()=>{
 const [r,d]=setup(22);r.reset('race');r.start();
 for(let i=0;i<360/STEP&&r.state!=='finished';i++){r.step();d.capture(r)}
 assert.equal(r.state,'finished');assert.equal(r.finishOrder.length,22);
 const clips=d.highlights.select(0,'overtake');assert(clips.length>15);assert(clips.some(c=>c.position>8));assert(new Set(clips.flatMap(c=>c.ids)).size>10);
 assert.equal(d.highlights.select(0,'finish')[0].ids[0],r.finishOrder[0]);assert.deepEqual(new Set(d.highlights.select(0,'finish').flatMap(c=>c.ids)),new Set(r.finishOrder));assert(d.highlights.clips.length<=MAX_HIGHLIGHTS);
});
