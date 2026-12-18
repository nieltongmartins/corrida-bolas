import test from 'node:test';import assert from 'node:assert/strict';import {BroadcastGraphics} from '../broadcast.js';
const race=()=>({serial:1,state:'running',events:[],standings:()=>[{id:1},{id:2}]});
test('informações da TV alternam com intervalos de imagem limpa e não dependem do tempo da simulação',()=>{
 let r=race(),g=new BroadcastGraphics();assert.equal(g.update(r,0,1),null);assert.equal(g.update(r,2701,1).type,'positions');assert.equal(g.update(r,8000,1),null);assert.equal(g.update(r,16000,1).type,'laps');assert.equal(g.update(r,22000,1),null);
});
test('volta do líder ativa gráfico temporário; evento não se repete',()=>{
 let r=race(),g=new BroadcastGraphics();g.update(r,0,1);r.events=[{seq:1,kind:'lap',id:1,lap:1,lapTime:62.3}];assert.equal(g.update(r,1000,1).type,'lap');assert.equal(g.update(r,5600,1),null);assert.equal(g.update(r,8200,1).type,'positions');
});
test('intermissão exibe grid; pausa e largada não escondem a pista com placares',()=>{
 let r=race(),g=new BroadcastGraphics();r.state='intermission';assert.equal(g.update(r,0,1).type,'grid');r.state='paused';assert.equal(g.update(r,100,1),null);r.state='countdown';assert.equal(g.update(r,200,1),null);
});
