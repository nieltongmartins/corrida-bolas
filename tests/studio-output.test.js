import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Race,makeTrack,TRACKS,defaultDrivers} from '../physics.js';
import {studioSettings,cameraState,sanitizeCommand,trackDescriptor,makeProgramFrame,updateFacade,readPair} from '../studio-state.js';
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
