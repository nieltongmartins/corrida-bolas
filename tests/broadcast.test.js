import test from 'node:test';import assert from 'node:assert/strict';import {BroadcastGraphics} from '../broadcast.js';
const race=()=>({serial:1,state:'running',mode:'race',time:0,events:[],standings:()=>[{id:1},{id:2}]});
test('informações da TV alternam com intervalos de imagem limpa e não dependem do tempo da simulação',()=>{
 let r=race(),g=new BroadcastGraphics();assert.equal(g.update(r,0,1),null);assert.equal(g.update(r,2701,1).type,'positions');assert.equal(g.update(r,8000,1),null);assert.equal(g.update(r,16000,1).type,'laps');assert.equal(g.update(r,22000,1),null);
});
test('volta mais rápida ativa gráfico temporário; evento não se repete',()=>{
 let r=race(),g=new BroadcastGraphics();g.update(r,0,1);r.events=[{seq:1,kind:'lap',id:1,lap:1,lapTime:62.3}];assert.equal(g.update(r,1000,1).type,'fastest');assert.equal(g.update(r,5700,1),null);assert.equal(g.update(r,8300,1).type,'positions');
});
test('melhor volta durante outro gráfico fica pendente, respeitando intervalo limpo',()=>{
 let r=race(),g=new BroadcastGraphics();g.update(r,0,1);assert.equal(g.update(r,2800,1).type,'positions');r.events=[{seq:1,kind:'lap',id:2,lap:1,lapTime:61.7}];
 assert.equal(g.update(r,5000,1).type,'positions');assert.equal(g.update(r,8100,1),null);assert.equal(g.update(r,9700,1).type,'fastest');
});
test('nova liderança requer confirmação: não anuncia oscilação rápida nem abandono',()=>{
 let r=race(),g=new BroadcastGraphics(),a={id:1,status:'active',s:10},b={id:2,status:'active',s:9};r.standings=()=>[a,b].sort((a,b)=>b.s-a.s);r.time=5;g.update(r,0,1);
 b.s=11;r.time=6;assert.equal(g.update(r,200,1),null);a.s=11.2;r.time=6.3;assert.equal(g.update(r,400,1),null);
 b.s=13;r.time=7;assert.equal(g.update(r,600,1),null);r.time=8.2;assert.equal(g.update(r,1000,1).type,'overtake');
});
test('intermissão exibe grid; pausa e largada não escondem a pista com placares',()=>{
 let r=race(),g=new BroadcastGraphics();r.state='intermission';assert.equal(g.update(r,0,1).type,'grid');r.state='paused';assert.equal(g.update(r,100,1),null);r.state='countdown';assert.equal(g.update(r,200,1),null);
});
