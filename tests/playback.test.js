import test from 'node:test';import assert from 'node:assert/strict';import {advancePlayback,DEFAULT_PACE,sanitizePace} from '../playback.js';import {STEP} from '../physics.js';
const fake=(state='running')=>({state,time:0,step(dt){this.time+=dt}});
function run(r,frames,dt,mult=1,pace=DEFAULT_PACE){let carry=0;for(let i=0;i<frames;i++)carry=advancePlayback(r,dt,mult,pace,carry);return carry}
test('1× recalibrado acelera tempo de exibição em 65% sem mudar o passo físico',()=>{
 let r=fake(),dts=[];r.step=dt=>{r.time+=dt;dts.push(dt)};run(r,600,1/60);assert(Math.abs(r.time-16.5)<STEP*2);assert(dts.every(dt=>dt===STEP));
 let original=fake();run(original,600,1/60,1,1);assert(Math.abs(original.time-10)<STEP*2);
});
test('quadros lentos de celular recuperam passos sem diminuir o ritmo de 1×',()=>{
 const slow=fake(),fast=fake();run(slow,40,.25);run(fast,600,1/60);assert(Math.abs(slow.time-fast.time)<STEP*2);
});
test('largada e intervalo de grid conservam tempo real mesmo em 8×',()=>{
 for(let state of ['countdown','intermission']){let r=fake(state);run(r,100,.03,8);assert(Math.abs(r.time-3)<1e-9)}
});
test('pausa descarta saldo e passo elevado recebe limite de trabalho',()=>{
 const paused=fake('paused');assert.equal(advancePlayback(paused,1,8,2,3),0);assert.equal(paused.time,0);
 const fast=fake();let carry=advancePlayback(fast,.5,8,2,0);assert(fast.time<=144*STEP+1e-9);assert(carry<=4);assert(carry>0);assert.equal(sanitizePace(11),DEFAULT_PACE)
});
