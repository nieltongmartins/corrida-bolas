import {beltStyle} from './belts.js';
import {RaceAudio,audioSettings} from './audio.js';
import {trackForBall} from './routes.js';
import {Renderer} from './renderer.js';
import {makeTrack,formatTime} from './physics.js';
import {POWERS} from './battle.js';
import {FORMATS,updateFacade,studioSettings,towerPage} from './studio-state.js';
import {ReplayWipe} from './broadcast.js';
import {ProgramFrameBuffer,ProgramRateMeter,LOCAL_INTERVAL} from './studio-motion.js';
import {TimingEditorial,passagePage} from './studio-timing.js';
import {joinStudio} from './studio-client.js';
const $=id=>document.getElementById(id);
const tvAudio=new RaceAudio();let tvSound=false;
let audioTogglePending=false;
async function toggleProgramAudio(){
 if(audioTogglePending)return;audioTogglePending=true;
 try{if(tvSound){tvSound=false;tvAudio.silence()}else tvSound=await tvAudio.unlock();
 $('program').dataset.audioEnabled=String(tvSound);
 }finally{audioTogglePending=false}
}
// Preserve the clean broadcast image: the scene itself is the audio gesture.
$('program').addEventListener('click',toggleProgramAudio);
document.addEventListener('keydown',e=>{if(!e.repeat&&e.key.toLowerCase()==='m')toggleProgramAudio()});
let renderer,track,key='',frame=null,sequence=-1,lastSignal=-Infinity,lastRender=performance.now(),lastHud=0,facade={},remote=false,connected=false,trackRevision=-1,pendingFrame=null,localChannel=null,lastTick=-Infinity;
let motion=new ProgramFrameBuffer();const meter=new ProgramRateMeter(performance.now()),editorial=new TimingEditorial();
const wipe=new ReplayWipe(),reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');let displayedFrame=null,lastReport='',reportEpoch=0,reportSerial=-1,lastTower='',towerEpoch=performance.now(),towerSerial=-1;
function signal(t){$('signal').textContent=t;$('signal').hidden=false}
try{renderer=new Renderer($('scene'),$('labels'),{program:true})}catch(e){signal('Renderização 3D indisponível: '+e.message)}
function descriptor(d){const k=JSON.stringify(d);if(k===key)return;track=makeTrack(d.config,d.seed,d.quantity,d.advanced,d.level,d.mix);renderer?.setTrack(track);key=k;motion.reset();facade={}}
function accept(data){
 if(!data?.frame?.balls?.length||!Number.isFinite(data.seq)||data.seq<=sequence)return;
 if(data.descriptor&&(!track||data.trackRevision===undefined||data.trackRevision!==trackRevision)){descriptor(data.descriptor);if(!remote&&data.trackRevision!==undefined)trackRevision=data.trackRevision}
 if(data.trackRevision!==undefined&&data.trackRevision!==trackRevision){pendingFrame=data;return}
 if(!track)return;
 const now=performance.now(),sent=data.sentAt-performance.timeOrigin,stamp=!remote&&Number.isFinite(sent)&&Math.abs(sent-now)<1000?sent:now;
 frame=data.frame;motion.push(frame,stamp);meter.packet();sequence=data.seq;lastSignal=now;$('signal').hidden=true;
}
const ballPaint=b=>b.extra?.length?'conic-gradient('+[b.color,...b.extra,b.color].join(',')+')':b.color;
const show=(id,visible)=>$(id).hidden=!visible;
const gapText=x=>String(x||'—').replace(/ s$/,'');
const stateText={ready:'PRÉ-LARGADA',countdown:'LARGADA',running:'AO VIVO',paused:'PAUSA',intermission:'GRID',finished:'FINAL'};
function hideGraphics(){for(const id of ['hud','raceHeader','timingTower','replay','programWipe','resultReport'])show(id,false)}
function renderTower(f,visible,now){
 const kind=editorial.update(f,now,studioSettings(f.settings).towerMode);
 show('timingTower',visible&&!!kind);if(!visible||!kind)return;
 const passages=kind==='passages',timing=passages?{column:'VOLTA',rows:f.crossings.rows}:f.timing;if(!timing?.rows?.length){show('timingTower',false);return}
 if(towerSerial!==f.serial){towerSerial=f.serial;towerEpoch=now;lastTower=''}
 // Reserve actual space for the header and lower third, including user safe
 // margins, footer scaling, alert wraps and every aspect ratio.
 const tower=$('timingTower'),programRect=$('program').getBoundingClientRect(),font=parseFloat(getComputedStyle(tower).fontSize)||10,gap=Math.max(4,font*.5);
 const headerBottom=$('raceHeader').getBoundingClientRect().bottom;
 const hudTop=$('hud').getBoundingClientRect().top,contextTop=$('focusContext').hidden?hudTop:$('focusContext').getBoundingClientRect().top;
 const top=headerBottom+gap;tower.style.top=(top-programRect.top)+'px';
 const overhead=tower.querySelector('.tower-title').getBoundingClientRect().height+tower.querySelector('.tower-columns').getBoundingClientRect().height+font*1.5;
 const rowHeight=Math.max(font*1.55,$('towerRows').firstElementChild?.getBoundingClientRect().height||0);
 const capacity=Math.min(5,Math.floor((Math.min(hudTop,contextTop)-top-gap-overhead)/rowHeight));
 if(capacity<2){show('timingTower',false);return}
 const page=passages?passagePage(f.crossings,capacity):towerPage(timing.rows,(now-towerEpoch)/1000,capacity),selected=f.camera.selected;
 const names=new Map(f.balls.map(b=>[b.id,b]));
 const signature=JSON.stringify([kind,f.crossings?.lap,f.mode,f.state,timing.column,selected,page, page.rows.map(row=>names.get(row.id)?.name)]);
 if(signature===lastTower)return;lastTower=signature;
 $('towerTitle').textContent=passages?'PASSAGENS · V'+f.crossings.lap:f.mode==='qual'?'CLASSIFICAÇÃO · TEMPOS':f.state==='finished'?'RESULTADO FINAL':'CLASSIFICAÇÃO';
 $('towerTotal').textContent=passages?timing.rows.length+'/'+f.crossings.total:timing.rows.length+' ESFERAS';$('timingColumn').textContent=timing.column;
 const rows=page.rows.map(row=>{
  const b=names.get(row.id),pos=passages?row.rank:f.order.indexOf(row.id)+1,el=document.createElement('div');
  el.className='tower-row';el.dataset.selected=String(selected===row.id);el.dataset.out=String(['DNF','ELIM','SAÍDA'].includes(row.status));el.dataset.rank=pos;
  const rank=document.createElement('span');rank.className='tr-rank';rank.textContent=pos;
  const driver=document.createElement('span');driver.className='tr-name';const dot=document.createElement('i');dot.className='tr-ball';dot.style.background=b?ballPaint(b):'#748aa0';
  const name=document.createElement('strong');name.textContent=b?.name||'Esfera '+row.id;driver.append(dot,name);
  const metric=document.createElement('span');metric.className='tr-time';metric.textContent=['DNF','ELIM','SAÍDA'].includes(row.status)?row.status:row.time;
  const int=document.createElement('span');int.className='tr-interval';int.textContent=pos===1?'—':gapText(row.interval);
  const lead=document.createElement('span');lead.className='tr-leader';lead.textContent=pos===1?'—':gapText(row.leader);
  el.append(rank,driver,metric,int,lead);return el;
 });
 $('timingTower').dataset.kind=kind;$('towerRows').replaceChildren(...rows);
 $('towerPage').hidden=page.pages<=1;$('towerPage').textContent='P'+page.first+'–P'+page.last+' / '+timing.rows.length;
}
function report(f,now,visible){
 show('resultReport',visible);
 if(!visible){lastReport='';return}
 const r=f.result;if(!r?.rows?.length){show('resultReport',false);return}
 if(reportSerial!==f.serial){reportSerial=f.serial;reportEpoch=now}
 const el=$('resultReport'),names=new Map(f.balls.map(b=>[b.id,b]));
 $('reportTitle').textContent=r.title;$('reportTrack').textContent=f.trackName+' · '+Math.max(1,f.laps)+' voltas';
 $('reportTotalHead').textContent=r.column;
 const makeDriver=b=>{const d=document.createElement('span'),dot=document.createElement('i'),label=document.createElement('strong');d.className='report-driver';dot.className='tr-ball';dot.style.background=b?ballPaint(b):'#748aa0';label.textContent=b?.name||'Esfera';d.append(dot,label);return d};
 const podium=r.rows.filter(x=>x.status==='finished'||x.status==='eliminated').slice(0,3);
 const podiumKey=JSON.stringify(podium);
 if(el.dataset.podium!==podiumKey){el.dataset.podium=podiumKey;$('reportPodium').replaceChildren(...podium.map(x=>{const card=document.createElement('div'),rank=document.createElement('b'),time=document.createElement('small');rank.textContent='P'+x.rank;time.textContent=x.survivor?'Sobrevivente':x.total;card.append(rank,makeDriver(names.get(x.id)),time);return card}))}
 const table=$('reportRows'),font=parseFloat(getComputedStyle(el).fontSize)||12;
 const space=el.getBoundingClientRect().bottom-table.getBoundingClientRect().top-el.querySelector('footer').getBoundingClientRect().height-font*1.5;
 const capacity=Math.max(3,Math.min(12,Math.floor(space/(font*2.05))));
 const pages=Math.ceil(r.rows.length/capacity),page=Math.floor(Math.max(0,now-reportEpoch)/7000)%pages,rows=r.rows.slice(page*capacity,(page+1)*capacity);
 const signature=JSON.stringify([f.serial,page,rows,capacity]);
 if(signature===lastReport)return;lastReport=signature;
 table.replaceChildren(...rows.map(x=>{const row=document.createElement('div');row.className='report-row';const pos=document.createElement('b');pos.textContent=x.rank;row.append(pos,makeDriver(names.get(x.id)));for(const v of [x.best,x.total,gapText(x.gap)]){const span=document.createElement('span');span.textContent=v;row.append(span)}return row}));
 $('reportPhoto').textContent=r.photo===null?'':(r.photo<=.45?'Chegada apertada · ':'P1 / P2 · ')+r.photo.toFixed(3)+' s';
 $('reportPage').textContent='P'+(page*capacity+1)+'–P'+Math.min(r.rows.length,(page+1)*capacity)+' / '+r.rows.length;
}
function hud(f,now){
 const s=studioSettings(f.settings),b=f.balls.find(b=>b.id===f.camera.selected)||f.balls[0],leader=f.balls.find(b=>b.id===f.order[0])||b,p=$('program'),h=$('hud'),[w,hh]=FORMATS[s.format];
 p.style.setProperty('--ratio',w/hh);p.style.setProperty('--aspect',w+'/'+hh);p.style.setProperty('--opacity',s.opacity);p.style.setProperty('--scale',s.scale);p.style.setProperty('--margin',s.margin+'%');p.dataset.wide=String(w>hh);
 h.dataset.model=s.model;h.dataset.map=String(s.map);h.hidden=s.clean;
 const graphics=!s.clean,final=graphics&&!f.replay&&f.state==='finished'&&!!f.result,full=graphics&&!final&&!f.replay&&['B','C','D'].includes(s.model);
 report(f,now,final);if(final){h.hidden=true;show('raceHeader',false);show('timingTower',false);show('replay',false);return;}
 show('raceHeader',full);show('replay',f.replay&&graphics);$('replayClock').textContent=formatTime(f.time);
 const status=f.state==='countdown'?'LARGADA '+Math.max(1,Math.ceil(f.countdown||1)):stateText[f.state]||'AO VIVO';
 $('raceState').dataset.state=f.state;$('raceState').textContent=status;
 $('trackName').textContent=f.trackName||'Marble Ball';$('raceClock').textContent=formatTime(f.time);
 const total=f.mode==='qual'?f.qualLaps||f.laps:f.laps,lap=Math.min(total,(leader.laps||0)+(f.state==='finished'?0:1));
 $('raceLap').textContent=(f.mode==='qual'?'CLASSIF. ':'VOLTA ')+Math.max(1,lap)+'/'+total;
 const flags=false; // Incident alerts are operator-only; selected clips use the replay wipe.
 p.dataset.flag=String(!!flags);show('flagAlert',!!flags);
 $('flagSector').textContent=flags?f.flags.sectors.map(x=>'S'+x).join(' · '):'';
 $('flagReason').textContent=flags?f.flags.latest?.reason||'Atenção no setor':'';
 const context=f.plan?.kind==='battle'&&f.plan.positions?.length===2?'DISPUTA · '+f.plan.positions.map(x=>'P'+x).join(' × '):f.plan?.kind==='finish'&&b.status==='finished'?(f.hud.position===1?'VENCEDOR':'CHEGADA · P'+f.hud.position):f.plan?.kind==='incident'?'OCORRÊNCIA · P'+f.hud.position:'';
 $('focusContext').textContent=context;show('focusContext',full&&!!context);
 $('position').textContent='P'+f.hud.position;$('name').textContent=b.name;$('ball').style.background=ballPaint(b);
 $('lap').textContent='V '+Math.min(total,b.laps+1)+'/'+total;$('ahead').textContent=f.hud.ahead;$('behind').textContent=f.hud.behind;$('speed').textContent=Math.round(Math.max(0,b.v)*3.6)+' km/h';$('sector').textContent=b.routeId?'RAMAL '+b.routeId:'S'+f.hud.sector;
 const inv=b.battle?.inventory||[];$('powers').replaceChildren(...(b.battle?[0,1].map(i=>{const e=document.createElement('i'),power=POWERS[inv[i]];e.textContent=power?.icon||'·';e.title=power?.name||'Vazio';e.style.color=power?.color||'#718096';return e}):[]));
 if(graphics&&s.map&&['C','D'].includes(s.model))drawMap(f);
 renderTower(f,full&&s.tower,now);
}
function syncProgramWipe(now){
 const el=$('programWipe'),clean=studioSettings(frame.settings).clean;
 if(!displayedFrame){wipe.displayed=!!frame.replay;wipe.displayedClip=frame.replay?(frame.plan?.key??null):null;displayedFrame=frame}
 const state=wipe.update(!!frame.replay,now,clean||reduceMotion.matches,frame.plan?.key??null);
 if(state.clipFade){
  el.classList.remove('wipe-enter','wipe-exit');el.classList.add('wipe-clip');
  el.dataset.direction='clip';el.style.opacity=state.opacity;el.hidden=false;
 }else if(state.started){
  el.hidden=true;el.classList.remove('wipe-enter','wipe-exit','wipe-clip');el.style.removeProperty('opacity');
  el.dataset.direction=state.target?'replay':'live';
  $('wipeLabel').textContent=state.target?'REPLAY':frame.state==='finished'?'RESULTADO':frame.state==='paused'?'PAUSA':'AO VIVO';
  el.hidden=false;void el.offsetWidth;el.classList.add(state.target?'wipe-enter':'wipe-exit');
 }else if(!state.active){el.hidden=true;el.classList.remove('wipe-enter','wipe-exit','wipe-clip');el.style.removeProperty('opacity')}
 if(!state.hold)displayedFrame=frame;
 return state;
}
function drawMap(f){const c=$('minimap'),g=c.getContext('2d'),sample=track.samples;
 // Use track coordinates, not the unscaled editor values.
 const stride=Math.max(1,Math.ceil(sample.length/450)),pts=sample.filter((_,i)=>i%stride===0);const bounds=[...pts,...(track.routes||[]).flatMap(r=>r.points)].reduce((a,p)=>[Math.min(a[0],p.x),Math.max(a[1],p.x),Math.min(a[2],p.z),Math.max(a[3],p.z)],[Infinity,-Infinity,Infinity,-Infinity]),[left,right,top,bottom]=bounds,scale=Math.min(128/Math.max(1,right-left),68/Math.max(1,bottom-top));
 const xy=p=>[6+(p.x-left)*scale,6+(p.z-top)*scale];
 g.clearRect(0,0,c.width,c.height);g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...xy(p)):g.moveTo(...xy(p)));g.closePath();g.strokeStyle='#8ca1ae';g.lineWidth=2;g.stroke();for(const r of track.routes||[]){g.beginPath();r.points.forEach((p,i)=>i?g.lineTo(...xy(p)):g.moveTo(...xy(p)));g.strokeStyle=r.delta<0?'#35dfb2':'#ffc35f';g.lineWidth=1;g.stroke()}for(const b of f.balls){if(b.status!=='active')continue;g.beginPath();g.arc(...xy(trackForBall(track,b).at(b.s)),b.id===f.camera.selected?3:1.7,0,2*Math.PI);g.fillStyle=b.color;g.fill()}
}
const params=new URLSearchParams(location.hash.slice(1)),local=params.get('local');
if(local&&/^[a-f0-9]{32}$/.test(local)&&typeof BroadcastChannel==='function'){
 localChannel=new BroadcastChannel('marble-tv-'+local);localChannel.onmessage=e=>{if(e.data?.type==='frame')accept(e.data)};localChannel.postMessage({type:'hello'});
}else if(params.has('room')){
 remote=true;motion=new ProgramFrameBuffer(true);joinStudio('tv',{status:(s,ok)=>{connected=ok;if(!ok)signal(s)},onTrack:d=>{descriptor(d.descriptor);trackRevision=d.revision;if(pendingFrame?.trackRevision===trackRevision){const p=pendingFrame;pendingFrame=null;accept(p)}},onFrame:accept}).catch(e=>signal(e.message));
}else signal('Abra esta janela pelo Estúdio TV.');
function render(now){
 if(localChannel&&now-lastTick>=LOCAL_INTERVAL){
  lastTick=now;const rate=meter.read(now);
  localChannel.postMessage({type:'tick',audioReady:tvSound&&tvAudio.ready,...(rate?{metrics:{...rate,width:renderer?.canvas.width||0,height:renderer?.canvas.height||0}}:{})});
 }
 const dt=Math.min(.2,Math.max(0,(now-lastRender)/1000));lastRender=now;
 if(frame&&track&&renderer){
  if(now-lastSignal>3500){tvAudio.silence();signal('Sinal interrompido · aguardando a corrida');hideGraphics();displayedFrame=null;wipe.transition=null;motion.reset()}
  else{
   const transition=syncProgramWipe(now),f=displayedFrame;
   if(transition.hold){tvAudio.silence();requestAnimationFrame(render);return}
   const sample=motion.sample(now),view=sample&&sample.serial===f.serial&&sample.replay===f.replay&&(!f.replay||sample.plan?.key===f.plan?.key)?sample:f,c=view.camera;
   updateFacade(facade,view);renderer.graphics=f.graphics;renderer.beltStyle=beltStyle(view.beltStyle);renderer.aerialZoom=c.zoom;renderer.onboardRear=c.rear;renderer.aerialPan=c.pan.slice();
   try{renderer.render(facade,f.replay?'replay':c.mode,c.selected,c.manual,dt,f.settings.labels);meter.draw();tvAudio.update({...facade,soundEvents:view.soundEvents||[],countdown:view.countdown},track,renderer,{...audioSettings(f.audio),battle:f.audio?.battle},{key:f.serial+':'+(f.replay?f.plan?.key:'live'),replay:f.replay,paused:!!f.audioPaused,muted:!tvSound});if(transition.changed||now-lastHud>125){hud(f,now);lastHud=now}}catch(e){signal('Não foi possível exibir o quadro: '+e.message)}
  }
 }
 requestAnimationFrame(render)
}
requestAnimationFrame(render);
