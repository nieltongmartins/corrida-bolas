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

import {BroadcastDirector,detectBattles,TV_TIMING} from '../broadcast.js';
import {TRACKS,makeTrack,RADIUS,Race,defaultDrivers} from '../physics.js';
import {televisionView} from '../renderer.js';
function pack(entries){
 const balls=entries.map(([id,s,v=10,status='active',x=0])=>({id,s,v,status,x,name:'Esfera '+id,finish:status==='finished'?30:null}));
 return {serial:1,mode:'race',state:'running',time:10,balls,
  standings:()=>[...balls].sort((a,b)=>Number(b.status==='finished')-Number(a.status==='finished')||b.s-a.s)};
}
function advance(d,r,seconds){for(let i=0;i<Math.round(seconds*10);i++)d.update(r,.1);return d.current}
test('TV prioriza a disputa mais à frente e conserva o lance secundário antes de mudar',()=>{
 const r=pack([[1,110],[2,94],[3,82],[4,81]]),d=new BroadcastDirector();
 assert.deepEqual(d.update(r,.1).ids,[3,4]);
 r.balls[1].s=104;
 assert.deepEqual(advance(d,r,3).ids,[3,4]);
 assert.deepEqual(advance(d,r,11.2).ids,[1,2]);
});
test('conserva o duelo após troca de posições e segue o desfecho sem enquadrar esferas distantes',()=>{
 const r=pack([[1,110],[2,105],[3,70]]),d=new BroadcastDirector();
 const first=d.update(r,.1);r.balls[1].s=111;
 const pass=d.update(r,.1);assert.equal(pass.key,first.key);assert.equal(pass.shot,first.shot);assert.deepEqual(pass.ids,[2,1]);
 r.balls[1].s=118;assert.equal(d.update(r,.1).kind,'battle');
 advance(d,r,9);r.balls[1].s=130;
 assert.equal(d.update(r,.1).kind,'follow');assert.deepEqual(d.current.ids,[2]);assert.equal(d.current.key,first.key);
 assert.equal(advance(d,r,2).kind,'follow');assert.equal(advance(d,r,3.5).kind,'leader');
});
test('disputa fugaz não interrompe líder e replay automático não invade o duelo',()=>{
 const r=pack([[1,100],[2,80],[3,60]]),d=new BroadcastDirector();
 d.update(r,.1);advance(d,r,8);r.balls[1].s=96;advance(d,r,.7);r.balls[1].s=80;
 assert.equal(d.update(r,.1).kind,'leader');r.balls[1].s=96;advance(d,r,1.4);
 assert.equal(d.current.kind,'battle');assert.equal(d.canInterrupt(5),false);
});
test('exclui retardatários e abandonos; mantém continuidade na classificação',()=>{
 const r=pack([[1,420,10,'finished'],[2,408],[3,405,10,'retired'],[4,401],[5,41]]);
 assert.equal(detectBattles(r.standings()).length,0);
 const d=new BroadcastDirector();assert.deepEqual(d.update(r,.1).ids,[2]);
 r.balls[2].status='active';assert.deepEqual(advance(d,r,8.2).positions,[2,3]);
 r.mode='qual';r.serial++;assert.equal(d.update(r,.1).kind,'qual');
 const id=d.current.ids[0];advance(d,r,11);assert.equal(d.current.ids[0],id);advance(d,r,1.2);assert.notEqual(d.current.ids[0],id);
 r.mode='test';r.serial++;assert.equal(d.update(r,.1).kind,'test');
});
test('usa tempo real, congela na pausa e espaça mudanças de ângulo',()=>{
 const r=pack([[1,100],[2,96]]),d=new BroadcastDirector();
 const first=d.update(r,.1);
 for(let i=0;i<10;i++){r.time+=4;d.update(r,.4)}
 assert.equal(d.current.shot,first.shot);
 r.state='paused';advance(d,r,20);assert.equal(d.current.shot,first.shot);
 r.state='running';advance(d,r,6.8);assert.equal(d.current.shot,first.shot);advance(d,r,.4);assert.notEqual(d.current.shot,first.shot);
 const next=pack([[7,40],[8,20]]);assert.deepEqual(d.update(next,.1).ids,[7]);assert.equal(d.current.shot,0);
});
test('um duelo atravessando a linha de chegada é reconhecido pelo progresso acumulado',()=>{
 assert.deepEqual(detectBattles(pack([[1,401],[2,399],[3,1]]).standings())[0].ids,[1,2]);
});
function checkProjection(view,p,aspect){
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0),unit=a=>a.map(v=>v/Math.hypot(...a));
 const z=unit(sub(view.eye,view.target)),x=unit([z[2],0,-z[0]]);
 const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 const r=sub(p,view.eye),depth=-dot(r,z),tan=Math.tan(view.fov*Math.PI/360);
 assert(depth>RADIUS,'alvo atrás da câmera');
 assert((Math.abs(dot(r,x))+RADIUS)/(depth-RADIUS)/tan/aspect<1,'esfera fora da largura');
 assert((Math.abs(dot(r,y))+RADIUS)/(depth-RADIUS)/tan<1,'esfera fora da altura');
}
test('enquadramento contém as duas esferas nas seis pistas, em retrato, paisagem e túnel',()=>{
 for(const config of TRACKS){
  const t=makeTrack(config,2026,25);
  for(let k=0;k<80;k++){
   const u=k/80,s=u*t.length,r=pack([[1,s+4,10,'active',2],[2,s-4,10,'active',-2]]);
   const plan={kind:'battle',ids:[1,2],positions:[1,2],shot:k%3};
   for(const aspect of [.65,1.25,2.5]){
    const view=televisionView(t,r,plan,aspect);
    for(const b of r.balls)try{checkProjection(view,t.center(b.s,b.x),aspect)}catch(e){throw Error(config.id+' '+u+' '+aspect+' '+view.zone+' '+e.message)}
   }
  }
 }
});
test('TV acompanha a queda e segura a bandeirada do vencedor por quatro segundos',()=>{
 const r=pack([[1,110],[2,104],[3,82],[4,81]]),d=new BroadcastDirector();
 r.balls[2].status='falling';assert.equal(d.update(r,.1).kind,'incident');
 r.balls[2].status='retired';assert.equal(advance(d,r,2).kind,'incident');assert.equal(advance(d,r,1.6).kind,'battle');
 r.balls[0].status='finished';r.balls[0].finish=r.time;
 assert.equal(d.update(r,.1).kind,'finish');assert.equal(advance(d,r,3.8).ids[0],1);
 assert.notEqual(advance(d,r,.4).kind,'finish');
});
test('TV não troca o líder ou corta para disputa confirmada antes da duração mínima',()=>{
 const r=pack([[1,100],[2,80],[3,60]]),d=new BroadcastDirector();
 d.update(r,.1);
 r.balls[1].s=96;
 assert.equal(advance(d,r,TV_TIMING.leaderMinimum-.5).kind,'leader');
 assert.equal(d.canInterrupt(5),false);
 assert.equal(advance(d,r,.7).kind,'battle');
});
