import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrack,TRACKS,defaultDrivers,Race,STEP,RADIUS,ballCenter} from '../physics.js';
import {validateCircuit,inspectFeatures,suggestPlacement,autoPieces} from '../circuits.js';
import {fixedShot,televisionView} from '../renderer.js';
import {ReplayDirector} from '../replay.js';

const draft=()=>({name:'Autódromo de teste',coordinateScale:1,points:Array.from({length:24},(_,i)=>[350*Math.cos(i*Math.PI/12),350*Math.sin(i*Math.PI/12)]),height:38,roadWidth:8,liftStart:.82,features:[{type:'tunnel',start:.20,end:.24}]});
test('diagnóstico preserva o obstáculo inválido e sugere posição próxima segura',()=>{
 const raw=draft();raw.features.push({type:'pin',start:.22,side:1});
 const r=inspectFeatures(raw);assert.match(r.issues[1],/túnel/i);
 const f=suggestPlacement(raw,1);assert(f);assert(Math.abs(f.start-.22)<.06);raw.features[1]=f;
 assert.deepEqual(inspectFeatures(raw).issues,['','']);assert.doesNotThrow(()=>validateCircuit(raw,{obstacles:0}));
 const auto=autoPieces(raw,12);assert.equal(auto.added,12);assert(auto.features.some(f=>f.power===1.5));
 assert(inspectFeatures({...raw,features:auto.features}).issues.every(x=>!x));
});
test('perfis de curva, largura e instalações são incorporados à geometria 3D',()=>{
 const raw=draft();raw.pointProfiles=raw.points.map((_,i)=>i===4?{height:48,width:10,radius:35}:{});
 raw.features.push({type:'camera',start:.35,side:1,cameraStyle:'low'},{type:'stand',start:.44,side:1},{type:'boxes',start:.58,side:-1});
 const {config,track}=validateCircuit(raw,{obstacles:0});
 assert(Math.abs(track.widthAt(track.knots[4])-10)<.15);
 assert(Math.abs(track.at(track.knots[4]).y-48)<.5);
 assert.equal(config.pointProfiles[4].radius,35);assert.equal(config.features.at(-1).type,'boxes');
 const s=track.cameraStations.find(c=>c.kind==='low'&&Math.abs(c.s/track.length-.35)<.001);assert(s);
});
test('câmera estática mantém a tomada depois da passagem',()=>{
 const t=makeTrack(TRACKS[0],0,0,true),c=t.cameraStations[3],b={id:1,s:c.s-2,v:13,x:0};
 let shot=fixedShot(t,b,null,.016,3,1);b.s=c.s+7;
 const follow=fixedShot(t,b,shot,.6,-1,1);assert.equal(follow.idx,shot.idx);assert.deepEqual(follow.eye,shot.eye);
 assert.notDeepEqual(follow.target,shot.target);
});
test('queda 3D mantém esfera visível e arquiva replay com motivo; abandono imobilizado também',()=>{
 const t=makeTrack(TRACKS[0]),race=new Race(t,defaultDrivers(),{driverCount:3,retire:true}),replay=new ReplayDirector();
 race.state='running';const [a,b,c]=race.balls;Object.assign(a,{s:.23*t.length,x:t.boundary(.23*t.length).width+.15,v:3,vx:1,status:'active'});
 b.status='active';c.status='active';replay.capture(race);race.step();assert.equal(a.status,'falling');
 const y=ballCenter(t,a)[1];for(let i=0;i<5/STEP;i++){race.step();replay.capture(race)}
 assert.equal(a.status,'retired');assert.equal(ballCenter(t,a)[1],RADIUS);assert(y>RADIUS);
 race.retireBall(b,'imobilizada na área de escape');for(let i=0;i<2/STEP;i++){race.step();replay.capture(race)}
 assert.equal(race.incidents.length,2);assert.equal(replay.incidentClips.length,2);
 const clip=replay.incidentClips[0];assert(clip.frames.some(f=>f.balls[0].status==='falling'));assert(clip.frames.some(f=>f.balls[0].status==='retired'));
 assert(replay.startIncident(a.id));const view=replay.tick(.5,race);assert(view);assert(replay.startIncident(b.id));
 const plan={kind:'replay',ids:[a.id],positions:[1],shot:2};assert(televisionView(t,race,plan,1.7).eye.every(Number.isFinite));
});
test('todos os controles DOM usados pelo aplicativo existem no HTML',async()=>{
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 for(const m of app.matchAll(/\$\('([^']+)'\)/g))assert(ids.has(m[1]),'Controle ausente: '+m[1]);
});
