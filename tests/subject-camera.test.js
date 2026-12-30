import test from 'node:test';
import assert from 'node:assert/strict';
import {SubjectDirector,SUBJECT_TIMING,TV_TIMING} from '../broadcast.js';
const balls=Array.from({length:5},(_,i)=>({id:i+1,status:'active',s:190-i*4,v:10}));
function race(){return {serial:1,state:'running',mode:'race',standings:()=>balls.map(b=>({...b}))}}
function run(d,r,mode,selected,seconds,station=-1){
 let result;for(let i=0;i<seconds*4;i++)result=d.update(r,mode,selected,.25,station);return result;
}
for(const mode of ['fixed','cinema'])test(mode+' holds one marble, then cycles and returns to automatic after manual selection',()=>{
 const r=race(),d=new SubjectDirector(()=>.5);
 assert(SUBJECT_TIMING.min>Math.max(TV_TIMING.leader,TV_TIMING.battle,TV_TIMING.qual));
 assert.equal(run(d,r,mode,1,17).id,1);
 assert.notEqual(run(d,r,mode,1,2).id,1);
 d.select(r,mode,1);
 assert.equal(run(d,r,mode,1,20).id,1);
 assert.equal(d.held,true);
 r.state='paused';assert.equal(run(d,r,mode,1,30).id,1);
 r.state='running';assert.equal(run(d,r,mode,1,8).id,1);
 assert.notEqual(run(d,r,mode,1,2).id,1);
 assert.equal(d.held,false);
 const ids=new Set();
 for(let i=0;i<6;i++)ids.add(run(d,r,mode,1,23).id);
 assert(ids.size>=4);
 r.serial++;assert.equal(run(d,r,mode,4,.25).id,4);
});
test('duration varies, repeated marble selection renews the hold, and fixed station is still respected',()=>{
 const r=race(),d=new SubjectDirector(()=>0);
 d.select(r,'cinema',3);run(d,r,'cinema',3,21);
 d.select(r,'cinema',3);assert.equal(run(d,r,'cinema',3,22).id,3);
 assert.equal(d.held,true);
 assert.equal(run(d,r,'fixed',4,25,3).id,4);
 assert.equal(d.duration(),SUBJECT_TIMING.min);
 const slow=new SubjectDirector(()=>1);assert.equal(slow.duration(),SUBJECT_TIMING.max);
 assert.equal(slow.duration(true),SUBJECT_TIMING.manualMax);
});
