import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKS,makeTrack,Race,defaultDrivers,forkFastSide,STEP,obstacleWalls} from '../physics.js';

const track=()=>makeTrack(TRACKS[1],2026,25,true,'arcade',{mode:'custom',counts:{fork:25}});
const switches=o=>{
 const times=[];let prev=forkFastSide(o,0);
 for(let i=1;i<=12000;i++){const time=i/100,side=forkFastSide(o,time);if(side!==prev){times.push(time);prev=side}}
 return times;
};
test('bifurcações alternam em intervalos próprios variáveis de 4 a 10 segundos',()=>{
 const t=track(),forks=t.obstacles.filter(o=>o.type==='fork');
 assert(forks.length>=3);
 const schedules=forks.map(switches);
 for(const times of schedules){
  assert(times.length>=12);
  const intervals=times.map((v,i)=>v-(times[i-1]??0));
  assert(intervals.every(v=>v>=3.99&&v<=10.01));
  assert(new Set(intervals.map(v=>v.toFixed(1))).size>4);
 }
 assert.equal(new Set(schedules.map(v=>JSON.stringify(v))).size,forks.length);
});
test('TV, replay regressivo e reinício reproduzem o mesmo lado sem depender de sorteios ou FPS',()=>{
 const a=track(),b=track();
 for(let i=0;i<a.obstacles.length;i++){
  const o=a.obstacles[i],other=b.obstacles[i];
  assert.equal(forkFastSide(o,0),o.fast);
  for(const time of [100,2,37,0,99,4,21,37,100])assert.equal(forkFastSide(o,time),forkFastSide(other,time));
 }
 const r=new Race(a,defaultDrivers(),{driverCount:1});r.state='running';r.time=9.4;r.pause();
 const before=a.obstacles.map(o=>forkFastSide(o,r.time));
 r.step(10);assert.deepEqual(a.obstacles.map(o=>forkFastSide(o,r.time)),before);
 r.reset();assert.equal(r.time,0);assert(a.obstacles.every(o=>forkFastSide(o,r.time)===o.fast));
});
test('mesma faixa acelera antes da troca e freia depois, sem mover o piso ou os muros',()=>{
 const t=track(),o=t.obstacles[0],time=switches(o)[0]+.1;
 const geometry=()=>({walls:obstacleWalls(t,o),points:[-1.6,1.6].map(x=>t.center(o.s,x)),ramp:[-1.6,1.6].map(x=>t.ramp(o.s,x))});
 const initial=geometry();
 const speed=(side,at)=>{
  const r=new Race(t,defaultDrivers(),{driverCount:1,retire:false,assistance:false});r.state='running';r.time=at;
  const b=r.balls[0];Object.assign(b,{status:'active',s:o.s,x:side*1.6,v:9,vx:0});
  r.step(STEP);return {v:b.v,route:b.route};
 };
 for(const [at,fast] of [[0,o.fast],[time,-o.fast]]){
  const a=speed(fast,at),b=speed(-fast,at);
  assert.equal(a.route,'boost');assert.equal(b.route,'brake');assert(a.v>9&&b.v<9);
 }
 assert.deepEqual(geometry(),initial);assert.equal(initial.ramp[0],initial.ramp[1]);
});
