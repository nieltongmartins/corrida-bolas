import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,makeTrack,TRACKS,defaultDrivers,finishPose,FINISH_RUNOUT} from '../physics.js';
import {ReplayDirector} from '../replay.js';
import {advancePlayback} from '../playback.js';
import {BroadcastDirector} from '../broadcast.js';
import {televisionView} from '../renderer.js';
import {regularPassages,RegularPassageEditorial,PASSAGE_HOLD,PASSAGE_IDLE} from '../studio-timing.js';
import {makeProgramFrame,studioSettings,cameraState,updateFacade} from '../studio-state.js';
const t=makeTrack(TRACKS[0],2026,0,true),N=t.sensorCount,L=t.length;
function race(count=4,laps=3){
 const r=new Race(t,defaultDrivers(),{driverCount:count,laps,retire:false});
 r.state='running';r.balls.forEach((b,i)=>Object.assign(b,{status:'active',s:L-4*i-1,v:10,vx:0,lapStart:0,nextSensor:N}));
 return r;
}
function cross(r,b,lap,time){
 r.time=time;b.nextSensor=lap*N;b.s=lap*L+.01;b.lapStart=time-20;r.recordCrossings(b,lap*L-.01,.02);
}
test('run-out moves, rolls and fades without changing the timing, position or collision status',()=>{
 const r=race(2,1),[a,b]=r.balls;cross(r,a,1,20);assert.equal(a.status,'finished');const before=JSON.stringify(a),time=r.time;
 const p0=finishPose(t,a,r.time),p1=finishPose(t,a,r.time+1),p2=finishPose(t,a,r.time+3.8),p3=finishPose(t,a,r.time+FINISH_RUNOUT);
 assert(p1.s>p0.s&&p2.s>p1.s);assert(p1.v>p2.v&&p3.v===0);assert.notDeepEqual(p1.q,p0.q);assert.equal(p1.coastOpacity,1);assert(p2.coastOpacity>0&&p2.coastOpacity<1);assert.equal(p3.coastOpacity,0);
 assert.equal(JSON.stringify(a),before);assert.equal(a.v,0);assert.equal(b.status,'active');assert.equal(r.time,time);
 cross(r,b,1,21);r.state='finished';const official=r.time;
 for(let i=0;i<12;i++)advancePlayback(r,.25,1,1.65);
 assert(r.presentationTime>official);assert.equal(r.time,official);assert(Math.abs(a.finish-19.99)<1e-8);assert.equal(r.finishOrder.length,2);
 const frame=makeProgramFrame(r,null,cameraState({}),studioSettings({}),null,1);
 const facade=updateFacade({},frame);assert.equal(facade.presentationTime,r.presentationTime);assert.deepEqual(facade.balls[0].finishMotion,a.finishMotion);
});
test('every finish is archived exactly once; nearby arrivals share one longer fixed-line replay',()=>{
 const r=race(4,1),d=new ReplayDirector(),[a,b,c,e]=r.balls;
 for(let i=0;i<=400;i++){
  r.time=i*.05;for(const q of r.balls)if(q.status==='active')q.s=L-10;
  for(const [q,when] of [[a,5],[b,5.45],[c,6.1],[e,13]])if(Math.abs(r.time-when)<1e-7)cross(r,q,1,r.time);
  if(r.finishOrder.length===4)r.state='finished';
  d.capture(r);if(r.state==='finished')break;
 }
 const clips=d.highlights.select(0,'finish');assert.equal(clips.length,2);
 assert.deepEqual(clips[0].ids,[a.id,b.id,c.id]);assert.deepEqual(clips[1].ids,[e.id]);
 assert(clips[0].end>6.1+2);assert(clips[1].end>r.time);
 assert.equal(d.latest,clips[1]);assert.equal(clips[0].finishLine,0);
 assert(d.startHighlight(clips[1],1));d.seekHighlight(1);const v=d.tick(0,r);
 assert.equal(v.replayPlan.finishLine,0);assert(finishPose(t,v.balls.find(b=>b.id===e.id),v.time).s>e.s);
 assert.equal(r.time,13);
});
test('final approach shows a fixed arrival shot for the winner and later groups',()=>{
 const r=race(4,1),[a,b,c,e]=r.balls,d=new BroadcastDirector();
 r.time=10;a.s=L-4;b.s=L-8;c.s=L-80;e.s=L-100;
 const first=d.update(r,.1);assert.equal(first.kind,'finish');assert.deepEqual(first.ids,[a.id,b.id]);
 cross(r,a,1,11);const same=d.update(r,.1);assert.equal(same.key,first.key);
 cross(r,b,1,12);r.time=16;c.s=L-8;e.s=L-12;
 const next=d.update(r,.1);assert.equal(next.key,first.key);assert(next.ids.includes(c.id)&&next.ids.includes(e.id));
 const v1=televisionView(t,r,first,.6),v2=televisionView(t,r,next,.6);assert.deepEqual(v1.eye,v2.eye);assert.deepEqual(v1.target,v2.target);
});
test('regular TV order grows at each sensor, shows gaps and hides after the last passage',()=>{
 const r=race(4),[a,b,c,e]=r.balls,ed=new RegularPassageEditorial();
 assert.equal(ed.update(r,0),null);
 cross(r,a,1,20);let p=ed.update(r,100);assert.equal(p.rows.length,1);assert.equal(p.total,4);
 cross(r,c,1,21);p=ed.update(r,1100);assert.deepEqual(p.rows.map(x=>x.id),[a.id,c.id]);assert.equal(p.rows[1].value,'+1.000 s');
 r.retireBall(e,'teste');cross(r,b,1,22);p=ed.update(r,2100);assert.equal(p.pending,0);assert.equal(p.total,3);assert.deepEqual(p.rows.map(x=>x.id),[a.id,c.id,b.id]);assert.equal(p.rows[2].value,'+2.000 s');
 assert(ed.update(r,2100+PASSAGE_HOLD-1));assert.equal(ed.update(r,2100+PASSAGE_HOLD+1),null);
 cross(r,a,2,43);p=ed.update(r,25000);assert.equal(p.lap,2);assert.equal(p.rows.length,1);
 assert.equal(ed.update(r,25000+PASSAGE_IDLE+1),null);cross(r,b,2,58);assert.equal(ed.update(r,35000,false),null);assert(ed.update(r,35010,true));
});
test('final board includes every official arrival, including a lapped finisher',()=>{
 const r=race(3,2),[a,b,c]=r.balls;cross(r,a,2,40);cross(r,c,2,41);
 r.finishGrace=45;cross(r,b,1,43);
 const p=regularPassages(r);assert.equal(p.final,true);assert.equal(p.pending,0);assert.deepEqual(p.rows.map(x=>x.id),[a.id,c.id,b.id]);assert.equal(p.rows[1].value,'+1.000 s');assert.equal(p.rows[2].value,'+1 V');
});
test('catch-up returns to normal rendering pace before a late arrival and keeps the official sensor',()=>{
 const r=race(2,2),[a,b]=r.balls;cross(r,a,2,40);r.finishGrace=45;r.catchup=true;
 r.time=85;b.s=L-60;b.laps=0;b.v=10;b.nextSensor=N;
 // Stub only movement for an exact controlled approach; actual playback policy is used.
 r.step=function(dt){this.time+=dt;b.s+=10*dt;};
 for(let i=0;i<8&&b.s<L-16;i++)advancePlayback(r,.5,1,1,0);
 // The accelerated budget is interrupted as soon as the arrival camera can frame b.
 assert(b.s<L-10&&b.s>=L-16);const before=r.time;
 advancePlayback(r,.25,8,1,0);assert(Math.abs(r.time-before-.25)<.02);
});
