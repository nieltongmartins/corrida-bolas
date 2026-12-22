import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Race,makeTrack,TRACKS,defaultDrivers} from '../physics.js';
import {studioSettings,cameraState,sanitizeCommand,trackDescriptor,makeProgramFrame,makeControlState,updateFacade,readPair} from '../studio-state.js';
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
