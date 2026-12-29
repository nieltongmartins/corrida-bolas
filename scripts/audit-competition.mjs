// Auditoria reproduzível do motor, sem renderização ou aceleração do passo físico.
// Ex.: node scripts/audit-competition.mjs competitive 8 4 2026 serra,monaco,spa
import {Race,makeTrack,defaultDrivers,ALL_TRACKS,STEP,competitionLevel} from '../physics.js';
import {VIADUCT,SPEEDWAYS} from '../circuits.js';
const [level='competitive',pieces='8',count='4',seeds='2026',selection='all',laps='1']=process.argv.slice(2);
const profiles=[...ALL_TRACKS,VIADUCT,...SPEEDWAYS].filter(c=>selection==='all'||selection.split(',').includes(c.id));
const drivers=defaultDrivers();for(let i=0;i<drivers.length;i++){drivers[i].mass=[3,5,9,15][i%4];drivers[i].grip=[.42,.50,.63,.72][i%4]}
const totals={races:0,completed:0,participants:0,crossed:0,dnf:0,survival:0,assists:0,timeouts:0};
for(const seed of seeds.split(',').map(Number))for(const config of profiles){
 const t=makeTrack(config,seed,+pieces,true,competitionLevel(level)),r=new Race(t,drivers,{competitionLevel:level,seed,driverCount:+count,laps:+laps,finishGrace:45});
 r.start();const limit=Math.min(3600,Math.max(180,t.length/2*+laps+150));
 for(let i=0;i<limit/STEP&&r.state!=='finished';i++)r.step();
 const crossed=r.balls.filter(b=>b.laps>=+laps).length,dnf=r.balls.filter(b=>b.status==='retired').length,survival=r.balls.filter(b=>b.finishReason).length;
 totals.races++;totals.completed+=+(r.state==='finished');totals.participants+=r.balls.length;totals.crossed+=crossed;totals.dnf+=dnf;totals.survival+=survival;totals.assists+=r.balls.reduce((a,b)=>a+b.assists,0);totals.timeouts+=+(r.state!=='finished');
 console.log(JSON.stringify({track:config.id,level,seed,pieces:t.obstacles.length,time:Math.round(r.time),state:r.state,crossed,dnf,survival,assists:r.balls.map(b=>b.assists),issues:r.balls.filter(b=>b.retireReason||b.finishReason||b.status==='active').map(b=>({id:b.id,reason:b.retireReason||b.finishReason||'still running',s:Math.round(b.s),x:+b.x.toFixed(2),v:+b.v.toFixed(2),piece:t.obstacleAt(b.s)?.type}))}));
}
console.log(JSON.stringify(totals));
