import {Renderer} from './renderer.js';
import {makeTrack} from './physics.js';
import {POWERS} from './battle.js';
import {FORMATS,updateFacade,studioSettings} from './studio-state.js';
import {joinStudio} from './studio-client.js';
const $=id=>document.getElementById(id);
let renderer,track,key='',frame=null,sequence=-1,lastSignal=-Infinity,lastRender=performance.now(),lastHud=0,facade={},remote=false,previous=null,received=0,interval=200,connected=false,trackRevision=-1,pendingFrame=null;
function signal(t){$('signal').textContent=t;$('signal').hidden=false}
try{renderer=new Renderer($('scene'),$('labels'))}catch(e){signal('Renderização 3D indisponível: '+e.message)}
function descriptor(d){const k=JSON.stringify(d);if(k===key)return;track=makeTrack(d.config,d.seed,d.quantity,d.advanced,d.level,d.mix);renderer?.setTrack(track);key=k;previous=null;facade={}}
function accept(data){
 if(!data?.frame?.balls?.length||!Number.isFinite(data.seq)||data.seq<=sequence)return;
 if(data.descriptor)descriptor(data.descriptor);
 if(remote&&data.trackRevision!==trackRevision){pendingFrame=data;return}
 if(!track)return;
 const now=performance.now();interval=Math.max(32,Math.min(350,now-received));received=now;previous=frame?.serial===data.frame.serial&&frame?.replay===data.frame.replay?frame:null;frame=data.frame;sequence=data.seq;lastSignal=now;$('signal').hidden=true;
}
function hud(f){
 const s=studioSettings(f.settings),b=f.balls.find(b=>b.id===f.camera.selected)||f.balls[0],p=$('program'),h=$('hud'),[w,hh]=FORMATS[s.format];
 p.style.setProperty('--ratio',w/hh);p.style.setProperty('--aspect',w+'/'+hh);h.style.setProperty('--opacity',s.opacity);h.style.setProperty('--scale',s.scale);h.style.setProperty('--margin',s.margin+'%');
 h.dataset.model=s.model;h.dataset.map=String(s.map);h.hidden=s.clean;$('replay').hidden=!f.replay||s.clean;
 $('position').textContent='P'+f.hud.position;$('name').textContent=b.name;$('ball').style.background=b.extra?.length?'conic-gradient('+[b.color,...b.extra,b.color].join(',')+')':b.color;
 $('lap').textContent='V '+Math.min(f.laps,b.laps+1)+'/'+f.laps;$('ahead').textContent=f.hud.ahead;$('behind').textContent=f.hud.behind;$('speed').textContent=Math.round(Math.max(0,b.v)*3.6)+' km/h';$('sector').textContent='S'+f.hud.sector;
 const inv=b.battle?.inventory||[];$('powers').replaceChildren(...(b.battle?[0,1].map(i=>{const e=document.createElement('i'),power=POWERS[inv[i]];e.textContent=power?.icon||'·';e.title=power?.name||'Vazio';e.style.color=power?.color||'#718096';return e}):[]));
 if(s.map&&['C','D'].includes(s.model))drawMap(f);
}
function drawMap(f){const c=$('minimap'),g=c.getContext('2d'),sample=track.samples;
 // Use track coordinates, not the unscaled editor values.
 const stride=Math.max(1,Math.ceil(sample.length/450)),pts=sample.filter((_,i)=>i%stride===0);const xx=pts.map(p=>p.x),zz=pts.map(p=>p.z),left=Math.min(...xx),top=Math.min(...zz),scale=Math.min(128/Math.max(1,Math.max(...xx)-left),68/Math.max(1,Math.max(...zz)-top));
 const xy=p=>[6+(p.x-left)*scale,6+(p.z-top)*scale];
 g.clearRect(0,0,c.width,c.height);g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...xy(p)):g.moveTo(...xy(p)));g.closePath();g.strokeStyle='#8ca1ae';g.lineWidth=2;g.stroke();for(const b of f.balls){if(b.status!=='active')continue;g.beginPath();g.arc(...xy(track.at(b.s)),b.id===f.camera.selected?3:1.7,0,2*Math.PI);g.fillStyle=b.color;g.fill()}
}
const params=new URLSearchParams(location.hash.slice(1)),local=params.get('local');
if(local&&/^[a-f0-9]{32}$/.test(local)&&typeof BroadcastChannel==='function'){
 const ch=new BroadcastChannel('marble-tv-'+local);ch.onmessage=e=>{if(e.data?.type==='frame')accept(e.data)};ch.postMessage({type:'hello'});setInterval(()=>ch.postMessage({type:'tick'}),40);
}else if(params.has('room')){
 remote=true;joinStudio('tv',{status:(s,ok)=>{connected=ok;if(!ok)signal(s)},onTrack:d=>{descriptor(d.descriptor);trackRevision=d.revision;if(pendingFrame?.trackRevision===trackRevision){const p=pendingFrame;pendingFrame=null;accept(p)}},onFrame:accept}).catch(e=>signal(e.message));
}else signal('Abra esta janela pelo Estúdio TV.');
function render(now){
 const dt=Math.min(.2,Math.max(0,(now-lastRender)/1000));lastRender=now;
 if(frame&&track&&renderer){
  if(now-lastSignal>3500){signal('Sinal interrompido · aguardando a corrida');$('hud').hidden=true}
  else{
   const f=frame,c=f.camera;let view=f;
   if(remote&&previous&&f.time>=previous.time){const a=Math.min(1,(now-received)/interval);view={...f,time:previous.time+(f.time-previous.time)*a,balls:f.balls.map(b=>{const old=previous.balls.find(x=>x.id===b.id);if(!old||old.status!==b.status||old.fallPos||b.fallPos)return b;return {...b,s:old.s+(b.s-old.s)*a,x:old.x+(b.x-old.x)*a,h:old.h+(b.h-old.h)*a}})}}
   updateFacade(facade,view);renderer.aerialZoom=c.zoom;renderer.onboardRear=c.rear;renderer.aerialPan=c.pan.slice();
   try{renderer.render(facade,f.replay?'replay':c.mode,c.selected,c.manual,dt,f.settings.labels);if(now-lastHud>100){hud(f);lastHud=now}}catch(e){signal('Não foi possível exibir o quadro: '+e.message)}
  }
 }
 requestAnimationFrame(render)
}
requestAnimationFrame(render);
