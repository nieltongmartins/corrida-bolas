import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Race,makeTrack,TRACKS,defaultDrivers} from '../physics.js';
import {studioSettings,cameraState,sanitizeCommand,trackDescriptor,makeProgramFrame,makeControlState,timingSnapshot,towerPage,flagSnapshot,updateFacade,readPair} from '../studio-state.js';
import {parseFirebaseConfig,firebaseConfig} from '../studio-firebase.js';
test('formatos, modelos e limites do programa',()=>{
 assert.equal(studioSettings({}).model,'B');assert.equal(studioSettings({format:'16:9'}).model,'D');assert.equal(studioSettings({opacity:3,scale:0,margin:100}).opacity,1);assert.equal(studioSettings({scale:0}).scale,.7);assert.equal(cameraState({mode:'bad'}).mode,'broadcast');
 for(const c of [{type:'camera',value:'bad'},{type:'position',value:0},{type:'reset',value:true},{type:'clean',value:'true'}])assert.equal(sanitizeCommand(c),null);
 assert.deepEqual(sanitizeCommand({type:'position',value:2}),{type:'position',value:2});
});
test('TV recebe somente quadros da corrida, classificação real e descritor reproduzível',()=>{
 const t=makeTrack(TRACKS[0],2026,8,true,'arcade'),r=new Race(t,defaultDrivers(),{driverCount:4,laps:2,battle:{enabled:true}});
 const d=trackDescriptor(t),t2=makeTrack(d.config,d.seed,d.quantity,d.advanced,d.level,d.mix);assert.equal(t2.length,t.length);assert.deepEqual(t2.obstacles,t.obstacles);
 const frame=makeProgramFrame(r,null,cameraState({mode:'chase',rank:2}),studioSettings({}),null,1),copy=JSON.parse(JSON.stringify(frame)),facade=updateFacade({},copy);
 assert.equal(copy.hud.position,2);assert.deepEqual(facade.standings().map(b=>b.id),r.standings().map(b=>b.id));assert.equal(copy.balls.length,4);assert.notEqual(facade.balls,r.balls);assert.equal(typeof facade.step,'undefined');
});
test('Firebase configuração pública, regras fechadas, sala e comandos autorizados',()=>{
 const c={apiKey:'a',authDomain:'demo.firebaseapp.com',databaseURL:'https://demo.firebaseio.com',projectId:'demo',appId:'1:2:web:3'};
 assert.deepEqual(parseFirebaseConfig('const firebaseConfig = { '+Object.entries(c).map(([k,v])=>k+': "'+v+'"').join(',')+' };'),c);
 assert.throws(()=>firebaseConfig({...c,databaseURL:'https://example.com'}));assert.equal(readPair('#room=abc'),null);
 const rules=JSON.parse(readFileSync(new URL('../database.rules.json',import.meta.url),'utf8')).rules;
 assert.equal(rules['.read'],false);assert.equal(rules['.write'],false);assert.match(rules.marbleRooms.$room.inbox['.write'],/approved.*control/);assert.match(rules.marbleRooms.$room.frame['.read'],/approved.*tv/);
});

test('controle remoto: largada estritamente booleana e classificação ao vivo com cores',()=>{
 assert.deepEqual(sanitizeCommand({type:'startRace',value:true}),{type:'startRace',value:true});
 for(const value of [false,1,'true',null])assert.equal(sanitizeCommand({type:'startRace',value}),null);
 const balls=[{id:7,name:'Azul',color:'#1144ff',extra:['#ffffff']},{id:2,name:'Verde',color:'#00ff00',extra:[]}];
 const race={state:'ready',time:0,standings:()=>balls};
 const settings=studioSettings({}),program=cameraState({mode:'chase',rank:2});
 const state=makeControlState(race,{camera:{selected:7}},program,settings,true);
 assert.equal(state.position,2);assert.equal(state.canStart,true);assert.deepEqual(state.picks,balls);
 balls.reverse();race.state='running';race.time=3;
 const next=makeControlState(race,{camera:{selected:7}},program,settings,false);
 assert.equal(next.position,2);assert.equal(next.picks[1].id,7);assert.equal(next.canStart,false);assert.equal(next.raceState,'running');
 const rules=JSON.parse(readFileSync(new URL('../database.rules.json',import.meta.url),'utf8')).rules.marbleRooms.$room.inbox;
 assert.match(rules['.validate'],/type'\)\.val\(\) === 'startRace'\) && newData.child\('value'\)\.val\(\) === true/);
});

test('torre usa tempos medidos, diferença anterior e líder; nunca inventa intervalos',()=>{
 const r=new Race(makeTrack(TRACKS[0],1,0,true),defaultDrivers(),{driverCount:4,laps:2});
 const [a,b,c,d]=r.balls;r.state='running';r.time=35;
 for(const [i,ball] of r.balls.entries()){ball.status='active';ball.s=100-i*5;ball.nextSensor=1;ball.sensorTimes=[10+i*.5]}
 a.last=20.123;b.last=21.25;c.last=null;d.status='retired';
 let snap=timingSnapshot(r);
 assert.equal(snap.column,'ÚLT. V');assert.equal(snap.rows[0].time,'0:20.123');assert.equal(snap.rows[2].time,'—');
 assert.equal(snap.rows[2].interval,'+0.500 s');assert.equal(snap.rows[2].leader,'+1.000 s');assert.equal(snap.rows[3].status,'DNF');assert.equal(snap.rows[3].interval,'—');
 r.mode='qual';a.best=20;b.best=21;assert.equal(timingSnapshot(r).column,'MELHOR');assert.equal(timingSnapshot(r).rows[0].time,'0:20.000');
 r.mode='race';r.state='finished';a.finish=42;b.finish=43;a.status=b.status='finished';a.laps=b.laps=2;
 snap=timingSnapshot(r);assert.equal(snap.column,'TEMPO');assert.equal(snap.rows[0].time,'0:42.000');assert.equal(snap.rows[1].interval,'+1.000 s');
});
test('paginação preserva três líderes e percorre todas as posições sem duplicação',()=>{
 const rows=Array.from({length:22},(_,i)=>({id:i+1}));
 assert.deepEqual(towerPage(rows,0).rows.map(r=>r.id),[1,2,3,4,5,6,7,8]);
 assert.deepEqual(towerPage(rows,8).rows.map(r=>r.id),[1,2,3,9,10,11,12,13]);
 const pages=[0,8,16,24].map(t=>towerPage(rows,t));
 assert.equal(new Set(pages.flatMap(p=>p.rows.map(r=>r.id))).size,22);
 assert.deepEqual(towerPage(rows,32).rows,pages[0].rows);assert.deepEqual(towerPage(rows,8,5).rows.map(r=>r.id),[1,2,3,6,7]);assert.equal(towerPage(rows,0,2).rows.length,2);assert.equal(pages.at(-1).last,22);
});
test('bandeiras repassam somente condição real, histórico limitado e nenhum alerta ao vivo no replay',()=>{
 const r=new Race(makeTrack(TRACKS[0],1,0,true),defaultDrivers(),{driverCount:3,flags:true});
 r.state='running';r.time=10;r.caution(r.balls[0],5,'Colisão forte','impact');
 const f=flagSnapshot(r,true);assert.equal(f.enabled,true);assert.equal(f.total,1);assert.equal(f.history[0].active,true);assert.equal(f.latest.reason,'Colisão forte');assert.equal(f.sectors.length,1);
 assert.equal(flagSnapshot(r).history,undefined);
 r.time=16;assert.equal(flagSnapshot(r,true).history[0].active,false);assert.deepEqual(flagSnapshot(r).sectors,[]);
 r.flagsEnabled=false;assert.equal(flagSnapshot(r,true).enabled,false);
 r.flagsEnabled=true;
 const picture={...r,standings:()=>r.standings(),replayPlan:{ids:[r.balls[0].id]}};
 const frame=makeProgramFrame(r,picture,cameraState({}),studioSettings({}),null,1);
 assert.equal(frame.replay,true);assert.equal(frame.flags,null);assert.equal(frame.timing,null);
 const control=makeControlState(r,frame,cameraState({}),studioSettings({}),false);assert.equal(control.flags.total,1);
 assert.equal(studioSettings({}).tower,true);assert.equal(studioSettings({tower:false}).tower,false);
});

test('passagens: ordem oficial na linha, tempo da volta e diferenças reais',async()=>{
 const {lapCrossings,TimingEditorial,passagePage}=await import('../studio-timing.js');
 const order=[{id:7,laps:2,sensorTimes:{20:71},lapTimes:[36,35]},{id:4,laps:2,sensorTimes:{20:70},lapTimes:[34,36]},{id:3,laps:1,sensorTimes:{10:38},lapTimes:[38]}];
 const race={mode:'race',track:{sensorCount:10}};
 const crossings=lapCrossings(race,order);
 assert.deepEqual(crossings.rows.map(r=>r.id),[4,7]);assert.equal(crossings.rows[1].leader,'+1.000 s');assert.equal(crossings.total,3);
 const editorial=new TimingEditorial(),f={serial:1,state:'running',time:71,camera:{mode:'chase'},crossings};
 assert.equal(editorial.update(f,0),'passages');
 assert.equal(editorial.update(f,6100),null);
 order[2].sensorTimes[20]=79;order[2].lapTimes.push(41);
 f.crossings=lapCrossings(race,order);f.time=79;
 assert.equal(editorial.update(f,8000),'passages');
 assert.deepEqual(passagePage(f.crossings,2).rows.map(r=>r.id),[4,3]);
 assert.equal(editorial.update({...f,replay:true},8500),null);
 assert.equal(editorial.update(f,15000,'passages'),null);
 assert.equal(editorial.update(f,15000,'always'),'summary');
 assert.equal(new TimingEditorial().update({...f,time:100},0),null);
 const auto=new TimingEditorial(),live={serial:2,state:'running',time:3,camera:{mode:'overview'}};
 assert.equal(auto.update(live,0),null);assert.equal(auto.update(live,19000),'summary');
 assert.equal(auto.update({...live,camera:{mode:'onboard'}},19050),null);assert.equal(auto.update(live,24000),null);
});
test('buffer de vídeo interpola movimento e rotação, não mistura replay, reinício ou mudança de estado',async()=>{
 const {ProgramFrameBuffer,ProgramRateMeter}=await import('../studio-motion.js');
 const b=new ProgramFrameBuffer(),sample=(s,serial=1,replay=false)=>({serial,replay,state:'running',time:s/10,balls:[{id:1,s,x:s,h:0,v:10,status:'active',q:s?[0,0,1,0]:[0,0,0,1]}]});
 b.push(sample(0),0);b.push(sample(10),20);b.push(sample(20),40);
 const mid=b.sample(62);assert(mid.balls[0].s>10&&mid.balls[0].s<20);
 assert(Math.abs(Math.hypot(...mid.balls[0].q)-1)<1e-9);
 b.push(sample(30,1,true),65);assert.equal(b.sample(65).balls[0].s,30);
 b.push(sample(0,2),80);assert.equal(b.sample(80).balls[0].s,0);
 const m=new ProgramRateMeter(0);for(let i=0;i<60;i++){m.draw();m.packet()}
 assert.deepEqual(m.read(1000),{fps:60,signal:60});
});

test('a TV não mistura esferas de dois clipes mesmo com relógio crescente',async()=>{
 const {ProgramFrameBuffer}=await import('../studio-motion.js');
 const buffer=new ProgramFrameBuffer();
 const frame=(key,time,s)=>({serial:1,replay:true,plan:{key},state:'running',time,balls:[{id:1,s,x:0,h:0,v:10,status:'active'}]});
 buffer.push(frame('a',1,10),0);buffer.push(frame('a',2,20),20);
 buffer.push(frame('b',8,800),40);
 assert.equal(buffer.sample(40).plan.key,'b');assert.equal(buffer.sample(40).balls[0].s,800);
});
test('relatório oficial e solicitação de replay de bandeira vinculada à sessão',async()=>{
 const {resultSnapshot}=await import('../studio-state.js');
 const r=new Race(makeTrack(TRACKS[0],1,0,true),defaultDrivers(),{driverCount:3,flags:true});
 r.state='running';r.time=1;r.caution(r.balls[0],5,'Impacto','impact');
 const flag=r.yellowFlags[0];assert(flag);
 const c=makeControlState(r,{serial:6},cameraState({}),studioSettings({}),false,id=>id===flag.id);
 assert.equal(c.flags.history[0].replayReady,true);assert.equal(c.replaySerial,6);
 assert.deepEqual(sanitizeCommand({type:'flagReplay',value:'6:1'}),{type:'flagReplay',value:'6:1'});
 for(const value of [1,'-1:2','x:2','1:2:3','1:123456789'])assert.equal(sanitizeCommand({type:'flagReplay',value}),null);
 const rules=JSON.parse(readFileSync(new URL('../database.rules.json',import.meta.url),'utf8')).rules.marbleRooms.$room.inbox;
 assert.match(rules['.validate'],/flagReplay/);
 assert.equal(resultSnapshot(r),null);r.state='finished';r.time=60;
 for(const [i,b] of r.balls.entries()){b.status=i===2?'retired':'finished';b.finish=i===2?null:50+i;b.best=22+i;b.laps=2}
 const result=resultSnapshot(r);assert.equal(result.rows.length,3);assert.equal(result.rows[0].total,'0:50.000');assert.equal(result.rows[2].total,'DNF');assert.equal(result.photo,1);
});
