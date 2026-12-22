import {Renderer} from './renderer.js';
import {makeTrack,formatTime} from './physics.js';
import {POWERS} from './battle.js';
import {FORMATS,updateFacade,studioSettings,towerPage} from './studio-state.js';
import {ReplayWipe} from './broadcast.js';
import {joinStudio} from './studio-client.js';
const $=id=>document.getElementById(id);
let renderer,track,key='',frame=null,sequence=-1,lastSignal=-Infinity,lastRender=performance.now(),lastHud=0,facade={},remote=false,previous=null,received=0,interval=200,connected=false,trackRevision=-1,pendingFrame=null;
const wipe=new ReplayWipe(),reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');let displayedFrame=null,lastTower='',towerEpoch=performance.now(),towerSerial=-1;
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
const ballPaint=b=>b.extra?.length?'conic-gradient('+[b.color,...b.extra,b.color].join(',')+')':b.color;
const show=(id,visible)=>$(id).hidden=!visible;
const gapText=x=>String(x||'—').replace(/ s$/,'');
const stateText={ready:'PRÉ-LARGADA',countdown:'LARGADA',running:'AO VIVO',paused:'PAUSA',intermission:'GRID',finished:'FINAL'};
function hideGraphics(){for(const id of ['hud','raceHeader','timingTower','replay','programWipe'])show(id,false)}
function renderTower(f,visible,now){
 show('timingTower',visible);if(!visible)return;
 const timing=f.timing;if(!timing?.rows?.length){show('timingTower',false);return}
 if(towerSerial!==f.serial){towerSerial=f.serial;towerEpoch=now;lastTower=''}
 // Reserve actual space for the header and lower third, including user safe
 // margins, footer scaling, alert wraps and every aspect ratio.
 const tower=$('timingTower'),programRect=$('program').getBoundingClientRect(),font=parseFloat(getComputedStyle(tower).fontSize)||10,gap=Math.max(4,font*.5);
 const headerBottom=$('raceHeader').getBoundingClientRect().bottom;
 const hudTop=$('hud').getBoundingClientRect().top,contextTop=$('focusContext').hidden?hudTop:$('focusContext').getBoundingClientRect().top;
 const top=headerBottom+gap;tower.style.top=(top-programRect.top)+'px';
 const overhead=tower.querySelector('.tower-title').getBoundingClientRect().height+tower.querySelector('.tower-columns').getBoundingClientRect().height+font*1.5;
 const rowHeight=Math.max(font*1.82,$('towerRows').firstElementChild?.getBoundingClientRect().height||0);
 const capacity=Math.min(8,Math.floor((Math.min(hudTop,contextTop)-top-gap-overhead)/rowHeight));
 if(capacity<2){show('timingTower',false);return}
 const page=towerPage(timing.rows,(now-towerEpoch)/1000,capacity),selected=f.camera.selected;
 const names=new Map(f.balls.map(b=>[b.id,b]));
 const signature=JSON.stringify([f.mode,f.state,timing.column,selected,page, page.rows.map(row=>names.get(row.id)?.name)]);
 if(signature===lastTower)return;lastTower=signature;
 $('towerTitle').textContent=f.mode==='qual'?'CLASSIFICAÇÃO · TEMPOS':f.state==='finished'?'RESULTADO FINAL':'CLASSIFICAÇÃO';
 $('towerTotal').textContent=timing.rows.length+' ESFERAS';$('timingColumn').textContent=timing.column;
 const rows=page.rows.map(row=>{
  const b=names.get(row.id),pos=f.order.indexOf(row.id)+1,el=document.createElement('div');
  el.className='tower-row';el.dataset.selected=String(selected===row.id);el.dataset.out=String(['DNF','ELIM','SAÍDA'].includes(row.status));el.dataset.rank=pos;
  const rank=document.createElement('span');rank.className='tr-rank';rank.textContent=pos;
  const driver=document.createElement('span');driver.className='tr-name';const dot=document.createElement('i');dot.className='tr-ball';dot.style.background=b?ballPaint(b):'#748aa0';
  const name=document.createElement('strong');name.textContent=b?.name||'Esfera '+row.id;driver.append(dot,name);
  const metric=document.createElement('span');metric.className='tr-time';metric.textContent=['DNF','ELIM','SAÍDA'].includes(row.status)?row.status:row.time;
  const int=document.createElement('span');int.className='tr-interval';int.textContent=pos===1?'—':gapText(row.interval);
  const lead=document.createElement('span');lead.className='tr-leader';lead.textContent=pos===1?'—':gapText(row.leader);
  el.append(rank,driver,metric,int,lead);return el;
 });
 $('towerRows').replaceChildren(...rows);
 $('towerPage').hidden=page.pages<=1;$('towerPage').textContent='P'+page.first+'–P'+page.last+' / '+timing.rows.length;
}
function hud(f,now){
 const s=studioSettings(f.settings),b=f.balls.find(b=>b.id===f.camera.selected)||f.balls[0],leader=f.balls.find(b=>b.id===f.order[0])||b,p=$('program'),h=$('hud'),[w,hh]=FORMATS[s.format];
 p.style.setProperty('--ratio',w/hh);p.style.setProperty('--aspect',w+'/'+hh);p.style.setProperty('--opacity',s.opacity);p.style.setProperty('--scale',s.scale);p.style.setProperty('--margin',s.margin+'%');p.dataset.wide=String(w>hh);
 h.dataset.model=s.model;h.dataset.map=String(s.map);h.hidden=s.clean;
 const graphics=!s.clean,full=graphics&&!f.replay&&['B','C','D'].includes(s.model);
 show('raceHeader',full);show('replay',f.replay&&graphics);$('replayClock').textContent=formatTime(f.time);
 const status=f.state==='countdown'?'LARGADA '+Math.max(1,Math.ceil(f.countdown||1)):stateText[f.state]||'AO VIVO';
 $('raceState').dataset.state=f.state;$('raceState').textContent=status;
 $('trackName').textContent=f.trackName||'Marble Ball';$('raceClock').textContent=formatTime(f.time);
 const total=f.mode==='qual'?f.qualLaps||f.laps:f.laps,lap=Math.min(total,(leader.laps||0)+(f.state==='finished'?0:1));
 $('raceLap').textContent=(f.mode==='qual'?'CLASSIF. ':'VOLTA ')+Math.max(1,lap)+'/'+total;
 const flags=full&&f.flags?.enabled&&f.flags.sectors?.length>0;
 p.dataset.flag=String(!!flags);show('flagAlert',!!flags);
 $('flagSector').textContent=flags?f.flags.sectors.map(x=>'S'+x).join(' · '):'';
 $('flagReason').textContent=flags?f.flags.latest?.reason||'Atenção no setor':'';
 const context=f.plan?.kind==='battle'&&f.plan.positions?.length===2?'DISPUTA · '+f.plan.positions.map(x=>'P'+x).join(' × '):f.plan?.kind==='finish'&&b.status==='finished'?(f.hud.position===1?'VENCEDOR':'CHEGADA · P'+f.hud.position):f.plan?.kind==='incident'?'OCORRÊNCIA · P'+f.hud.position:'';
 $('focusContext').textContent=context;show('focusContext',full&&!!context);
 $('position').textContent='P'+f.hud.position;$('name').textContent=b.name;$('ball').style.background=ballPaint(b);
 $('lap').textContent='V '+Math.min(total,b.laps+1)+'/'+total;$('ahead').textContent=f.hud.ahead;$('behind').textContent=f.hud.behind;$('speed').textContent=Math.round(Math.max(0,b.v)*3.6)+' km/h';$('sector').textContent='S'+f.hud.sector;
 const inv=b.battle?.inventory||[];$('powers').replaceChildren(...(b.battle?[0,1].map(i=>{const e=document.createElement('i'),power=POWERS[inv[i]];e.textContent=power?.icon||'·';e.title=power?.name||'Vazio';e.style.color=power?.color||'#718096';return e}):[]));
 if(graphics&&s.map&&['C','D'].includes(s.model))drawMap(f);
 renderTower(f,full&&s.tower,now);
}
function syncProgramWipe(now){
 const el=$('programWipe'),clean=studioSettings(frame.settings).clean;
 if(!displayedFrame){wipe.displayed=!!frame.replay;displayedFrame=frame}
 const state=wipe.update(!!frame.replay,now,clean||reduceMotion.matches);
 if(state.started){
  el.hidden=true;el.classList.remove('wipe-enter','wipe-exit');
  el.dataset.direction=state.target?'replay':'live';
  $('wipeLabel').textContent=state.target?'REPLAY':frame.state==='finished'?'RESULTADO':frame.state==='paused'?'PAUSA':'AO VIVO';
  el.hidden=false;void el.offsetWidth;el.classList.add(state.target?'wipe-enter':'wipe-exit');
 }else if(!state.active){el.hidden=true;el.classList.remove('wipe-enter','wipe-exit')}
 if(!state.hold)displayedFrame=frame;
 return state;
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
  if(now-lastSignal>3500){signal('Sinal interrompido · aguardando a corrida');hideGraphics();displayedFrame=null;wipe.transition=null}
  else{
   const transition=syncProgramWipe(now),f=displayedFrame,c=f.camera;let view=f;
   if(transition.hold){requestAnimationFrame(render);return}
   if(remote&&previous&&f.time>=previous.time){const a=Math.min(1,(now-received)/interval);view={...f,time:previous.time+(f.time-previous.time)*a,balls:f.balls.map(b=>{const old=previous.balls.find(x=>x.id===b.id);if(!old||old.status!==b.status||old.fallPos||b.fallPos)return b;return {...b,s:old.s+(b.s-old.s)*a,x:old.x+(b.x-old.x)*a,h:old.h+(b.h-old.h)*a}})}}
   updateFacade(facade,view);renderer.aerialZoom=c.zoom;renderer.onboardRear=c.rear;renderer.aerialPan=c.pan.slice();
   try{renderer.render(facade,f.replay?'replay':c.mode,c.selected,c.manual,dt,f.settings.labels);if(transition.changed||now-lastHud>100){hud(f,now);lastHud=now}}catch(e){signal('Não foi possível exibir o quadro: '+e.message)}
  }
 }
 requestAnimationFrame(render)
}
requestAnimationFrame(render);
