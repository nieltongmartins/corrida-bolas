import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,makeTrack,defaultDrivers,TRACKS,STEP,surfaceGravity} from '../physics.js';
import {SPEEDWAYS,CROSSROADS,validateCircuit} from '../circuits.js';
const start=(t,p,{level='extreme',x=0,v=0,routeId=null}={})=>{
 const r=new Race(t,defaultDrivers(),{driverCount:1,competitionLevel:level,flags:false,laps:2});
 r.state='running';const b=r.balls[0];Object.assign(b,{status:'active',s:p.s,x,v,vx:0,routeId,progressMark:p.s,nextSensor:Math.ceil(p.s/t.length*t.sensorCount)});return [r,b];
};
const advance=(r,seconds)=>{for(let i=0;i<Math.round(seconds/STEP);i++)r.step()};
test('gravidade projetada: plano, subida, descida, peralte e diagonal',()=>{
 assert.equal(Math.abs(surfaceGravity({grade:0,cross:0}).forward),0);
 assert.equal(Math.abs(surfaceGravity({grade:0,cross:0}).side),0);
 assert(surfaceGravity({grade:.2,cross:-.3}).forward<0);
 assert(surfaceGravity({grade:.2,cross:-.3}).side>0);
 assert(surfaceGravity({grade:-.2,cross:.3}).forward>0);
 assert(surfaceGravity({grade:-.2,cross:.3}).side<0);
 const angle=Math.PI/6,g=surfaceGravity({grade:0,cross:Math.tan(angle)});
 assert(Math.abs(g.side+9.81/1.4*Math.sin(angle)*Math.cos(angle))<1e-9);
});
test('esfera parada e lenta rola para a parte baixa de curvas de ambos os sinais, antes de assistência',()=>{
 const t=makeTrack(TRACKS[0],0,0,true);
 for(const sign of [-1,1])for(const level of ['arcade','competitive','extreme'])for(const v of [0,.25]){
  const p=t.samples.find(p=>p.bank*sign>.18&&!p.lift&&!p.escape&&Math.abs(p.slope)<.12&&t.at(p.s+1).bank*sign>.12);assert(p);
  const [r,b]=start(t,p,{level,v});advance(r,.7);
  assert(b.x*sign>.15,`${level} / ${sign} / ${v}: ${b.x}`);assert.equal(b.assists,0);
  assert(t.point(p.s,sign)[1]<t.point(p.s,-sign)[1]);
 }
});
test('gradiente corresponde ao piso renderizado, incluindo mudança de peralte, rampas e ramais personalizados',()=>{
 const t=makeTrack(TRACKS[0],2026,25,true),oval=makeTrack(SPEEDWAYS[0],0,0,true),custom=validateCircuit(CROSSROADS,{obstacles:8}).track;
 const compare=(track,s,x)=>{
  const d=.001,at=track.at(s),g=track.gradient(s,x,at),height=(s,x)=>track.point(s,x,track.ramp(s,x))[1];
  const a=track.point(s-d,x),b=track.point(s+d,x),horizontal=Math.hypot(b[0]-a[0],b[2]-a[2]);
  assert(Math.abs(g.cross-(height(s,x+d)-height(s,x-d))/(2*d))<.13);
  assert(Math.abs(g.grade-(height(s+d,x)-height(s-d,x))/horizontal)<.16);
 };
 const ramp=t.obstacles.find(o=>o.type==='jump');assert(ramp);compare(t,ramp.s-.31,ramp.fast*.72);
 assert(Math.abs(t.gradient(ramp.s-.31,ramp.fast*.72).cross+t.at(ramp.s-.31).bank)>.1);
 const bank=oval.samples.find(p=>Math.abs(p.bank)>.15&&Math.abs(oval.at(p.s+1).bank-p.bank)>.015);assert(bank);compare(oval,bank.s+.07,1.5);
 for(const route of custom.routes)compare(route.track,(route.start+route.end)/2+.13,.8);
});
test('em rampa transversal, a esfera inicialmente parada adquire velocidade lateral pelo relevo',()=>{
 const t=makeTrack(TRACKS[0],2026,25,true),o=t.obstacles.find(o=>o.type==='jump'),s=o.s-.31,x=o.fast*.72;
 const [r,b]=start(t,{s},{x});const expected=surfaceGravity(t.gradient(s,x)).side;assert(Math.abs(expected)>.4);
 r.step();assert(b.vx*expected>0);assert.equal(b.assists,0);
});
