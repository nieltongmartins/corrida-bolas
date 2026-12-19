import {TRACKS,makeTrack,Race,defaultDrivers,sanitizeDrivers,randomizeDrivers,countDrivers,formatTime,formatGap,STEP,MAX_DRIVERS} from './physics.js';
import {Renderer} from './renderer.js';
import {BroadcastGraphics} from './broadcast.js';
import {advancePlayback,sanitizePace} from './playback.js';
import {createUpdateController} from './updates.js';
import {ReplayDirector} from './replay.js';
import {VIADUCT,validateCircuit,draftConfig,defaultFeatures,worldPoints,ELEMENTS,EDITOR_LIMITS} from './circuits.js';
import {DEFAULT_POINTS,parsePoints,makeSeason,summarizeRace,scoreRound,seasonStandings,emptyArchive,archiveResult} from './championship.js';
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), STORAGE='arena-marble-racing-v1';
const CUSTOM_KEY='arena-marble-tracks-v1',ARCHIVE_KEY='arena-marble-archive-v1';
function readJSON(key,fallback){try{const x=JSON.parse(localStorage.getItem(key)||'null');return x??fallback}catch{return fallback}}
function writeJSON(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
let customTracks=[];
for(const config of (Array.isArray(readJSON(CUSTOM_KEY,[]))?readJSON(CUSTOM_KEY,[]):[]).slice(0,16)){
 try{if(/^custom-/.test(config?.id))customTracks.push({...validateCircuit(config,{id:config.id,obstacles:0}).config,randomObstacles:config.randomObstacles})}catch{}
}
const catalog=()=>[...TRACKS,VIADUCT,...customTracks];
let archive=readJSON(ARCHIVE_KEY,emptyArchive());
if(!archive||!Array.isArray(archive.history)||!Array.isArray(archive.records)||!Array.isArray(archive.previous))archive=emptyArchive();
const persistArchive=()=>writeJSON(ARCHIVE_KEY,archive);
const replay=new ReplayDirector();
function readPrefs(){try{return JSON.parse(localStorage.getItem(STORAGE)||'{}')}catch{return {}}}
function settingsFrom(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 return {obstacles:Number.isInteger(raw.obstacles)?clamp(raw.obstacles,0,25):8,track:catalog().some(t=>t.id===raw.track)?raw.track:TRACKS[0].id,advanced:raw.advanced!==false,flags:raw.flags!==false,replays:raw.replays!==false,laps:clamp(Math.floor(+raw.laps)||5,1,30),qualLaps:clamp(Math.floor(+raw.qualLaps)||2,1,5),seed:clamp(Math.floor(+raw.seed)||2026,1,2147483647),retire:raw.retire!==false,driverCount:countDrivers(raw.driverCount),autoRace:raw.autoRace!==false,wallRestitution:clamp(Number(raw.wallRestitution)||.64,.15,.95),ballRestitution:clamp(Number(raw.ballRestitution)||.72,.15,.95),wallFriction:clamp(Number(raw.wallFriction)||.18,.03,.6),graphicsMode:['auto','clean','panel'].includes(raw.graphicsMode)?raw.graphicsMode:'auto',basePace:sanitizePace(raw.basePace),showMap:raw.showMap!==false,showLabels:raw.showLabels===true,drivers:sanitizeDrivers(raw.drivers)};
}
let prefs=settingsFrom(readPrefs()),track;
try{track=makeTrack(catalog().find(t=>t.id===prefs.track),prefs.seed,prefs.obstacles,prefs.advanced)}
catch{prefs.track=TRACKS[0].id;track=makeTrack(TRACKS[0],prefs.seed,prefs.obstacles,prefs.advanced)}
let race=new Race(track,prefs.drivers,prefs),renderer=null,mode='broadcast',selected=1,manual=-1,accum=0,last=performance.now(),lastUI=0,lastMap=0,shownResults=false,toastTimer,formBase=null;
let rank=0;
$('shuffle').onclick=()=>{
 const previous=prefs.seed;prefs.seed=1+Math.floor(Math.random()*2147483646);
 if(setTrack(prefs.track))toast(track.obstacles.length+' obstáculos · Semente '+prefs.seed);else prefs.seed=previous
};
$('byRank').onchange=()=>{rank=$('byRank').checked?race.standings().findIndex(b=>b.id===selected)+1:0};
$('picks').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;
 const i=Number(btn.dataset.index);
 rank=$('byRank').checked?i+1:0;selected=race.standings()[i].id;
 if(mode==='broadcast'||mode==='fixed'&&manual>=0)buttonMode('chase');
 updateUI()
};
function paintBall(el,b){
 el.style.setProperty('--ball',b.color);
 el.style.setProperty('--paint',[b.color,...(b.extra||[]),...(b.extra?.length?[]:[b.color])].join(','));
}
function updatePicks(order){
 const list=$('picks');
 if(rank>order.length)rank=1;
 if(rank)selected=order[rank-1].id;
 $('selectedDriver').value=selected;
 if(list.children.length!==order.length){
  list.replaceChildren(...order.map((b,i)=>{
   const btn=document.createElement('button');btn.dataset.index=i;
   const ball=document.createElement('span');ball.className='driver-ball';
   btn.append(ball,document.createElement('small'));return btn
  }))
 }
 order.forEach((b,i)=>{
  const btn=list.children[i];paintBall(btn.firstChild,b);
  btn.firstChild.textContent=b.id;btn.lastChild.textContent='P'+(i+1);
  btn.title=btn.ariaLabel='P'+(i+1)+' · '+b.name;
  btn.setAttribute('aria-pressed',b.id===selected)
 })
}
const graphics=new BroadcastGraphics();let mapCache=null;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(prefs));return true}catch{return false}}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800)}
const addOption=(el,value,label)=>{let option=document.createElement('option');option.value=value;option.textContent=label;el.append(option)};
function refreshTrackOptions(){const select=$('trackSelect');select.replaceChildren();for(const t of catalog())addOption(select,t.id,t.name);select.value=prefs.track}
refreshTrackOptions();
for(let n=1;n<=MAX_DRIVERS;n++){addOption($('driverCount'),n,n);addOption($('configCount'),n,n)}
$('obstacles').onchange=e=>{
 prefs.obstacles=clamp(Math.round(Number(e.target.value)||0),0,25);
 if(!setTrack(prefs.track)){prefs.obstacles=track.randomCount;$('obstacles').value=prefs.obstacles}
};
function updateOptions(){
 $('obstacles').value=prefs.obstacles;
 $('trackSelect').value=prefs.track;$('laps').value=prefs.laps;$('driverCount').value=prefs.driverCount;$('graphicsMode').value=prefs.graphicsMode;$('mapToggle').checked=prefs.showMap;$('labelsToggle').checked=prefs.showLabels;applyMapVisibility();if(selected>prefs.driverCount)selected=1;
 $('selectedDriver').replaceChildren();for(let d of prefs.drivers.slice(0,prefs.driverCount))addOption($('selectedDriver'),d.id,String(d.id).padStart(2,'0')+' · '+d.name);$('selectedDriver').value=selected;
 $('fixedCam').replaceChildren();addOption($('fixedCam'),-1,'Por setor');track.config.cameras.forEach((_,i)=>addOption($('fixedCam'),i,'Câmera '+String(i+1).padStart(2,'0')));$('fixedCam').value=manual;
 const counts=track.obstacles.reduce((m,o)=>{m[o.type]=(m[o.type]||0)+1;return m},{});
 $('courseInfo').textContent=track.obstacles.length?
  Object.entries({pin:'pinos fixos',moving:'móveis',deflector:'defletores',fork:'bifurcações',jump:'rampas de salto',rotor:'giradores',gate:'portões'}).filter(([k])=>counts[k]).map(([k,label])=>counts[k]+' '+label).join(' · '):'Pista livre';
 $('routeKey').hidden=!track.obstacles.length;
 $('trackName').textContent=track.config.name;$('trackMeta').textContent=track.config.tag+' · '+Math.round(track.length)+' m · '+(track.belts.length+' '+(track.belts.length===1?'esteira mecânica':'esteiras mecânicas'))+' · '+prefs.driverCount+' esferas · '+track.obstacles.length+' obstáculos'+(track.obstacles.some(o=>o.manual)?' ('+track.obstacles.filter(o=>o.manual).length+' fixados no editor)':'');$('entryCount').textContent=prefs.driverCount+' inscrições';
}
function applyMapVisibility(){$('miniMap').hidden=!prefs.showMap;$('transmissionFooter').classList.toggle('map-off',!prefs.showMap)}
function createRace(keepGrid=false){let grid=keepGrid?race.grid:[];race=new Race(track,prefs.drivers,prefs);race.grid=grid;race.reset('race');replay.reset(race);accum=0;shownResults=false;graphics.reset(-1,performance.now());updateOptions();updateUI();}
function setTrack(id){
 let next;
 try{next=makeTrack(catalog().find(t=>t.id===id),prefs.seed,prefs.obstacles,prefs.advanced)}
 catch(e){$('trackSelect').value=prefs.track;toast('Não foi possível montar este traçado com os obstáculos atuais.');return false}
 prefs.track=id;track=next;manual=-1;renderer?.setTrack(track);createRace();save();return true
}
try{renderer=new Renderer($('scene'),$('labels'));renderer.setTrack(track)}catch(e){$('renderError').textContent='Renderização 3D indisponível: '+e.message+'. A classificação ainda pode ser simulada.';$('renderError').hidden=false;console.error(e)}
updateOptions();
function buttonMode(next){replay.stop();mode=next;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));$('fixedCam').disabled=mode!=='fixed';if(renderer)renderer.eye=null}
buttonMode(mode);
$('cameraButtons').addEventListener('click',e=>{let b=e.target.closest('button[data-mode]');if(b)buttonMode(b.dataset.mode)});
$('fixedCam').addEventListener('change',e=>{manual=+e.target.value;if(renderer)renderer.eye=null});
$('selectedDriver').addEventListener('change',e=>{selected=+e.target.value;updateUI()});
$('trackSelect').addEventListener('change',e=>{
 const previous=prefs.obstacles,config=catalog().find(t=>t.id===e.target.value);
 if(config?.id.startsWith('custom-')&&Number.isInteger(config.randomObstacles))prefs.obstacles=config.randomObstacles;
 if(!setTrack(e.target.value))prefs.obstacles=previous;
});
$('driverCount').addEventListener('change',e=>{prefs.driverCount=countDrivers(e.target.value);createRace();save()});
$('graphicsMode').addEventListener('change',e=>{prefs.graphicsMode=e.target.value;graphics.reset(-1,performance.now());save();updateUI()});
$('mapToggle').onchange=e=>{prefs.showMap=e.target.checked;applyMapVisibility();save();if(prefs.showMap)drawMap()};
$('labelsToggle').onchange=e=>{prefs.showLabels=e.target.checked;save()};
$('laps').addEventListener('change',e=>{prefs.laps=clamp(Math.floor(+e.target.value)||5,1,30);e.target.value=prefs.laps;race.laps=prefs.laps;save();updateUI()});
function startSession(which){
 if(['running','countdown','paused','intermission'].includes(race.state))return;
 race.laps=prefs.laps;race.qualLaps=prefs.qualLaps;if(which==='test'){rank=0;$('byRank').checked=false;race.openLap(selected)}else race.reset(which);replay.reset(race);accum=0;shownResults=false;graphics.reset(-1,performance.now());race.start();updateUI();
}
$('solo').onclick=()=>startSession('test');
$('startQual').onclick=()=>startSession('qual');
$('startRace').onclick=()=>startSession('race');
$('pauseBtn').onclick=()=>{replay.stop();if(race.state==='paused'){race.start();accum=0}else race.pause();updateUI()};
$('resetBtn').onclick=()=>{if(race.roundToken){delete race.roundToken;toast('Etapa interrompida. Reinicie pelo campeonato.')}replay.reset();race.reset(race.mode==="test"?"race":race.mode);accum=0;shownResults=false;graphics.reset(-1,performance.now());updateUI()};
$('skipReplay').onclick=()=>{replay.stop();accum=0;updateUI()};
$('lastReplay').onclick=()=>{if(replay.playing)replay.stop();else replay.start(false);accum=0;updateUI()};
const root=document.documentElement;
function leaveScreen(){
 root.classList.remove('immersive','show-cams');
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
}
$('fullscreenBtn').onclick=async()=>{
 root.classList.add('immersive');
 try{await root.requestFullscreen?.()}catch{/* manter visualização expandida no iOS */}
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)leaveScreen()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))leaveScreen()});
$('screenExit').onclick=leaveScreen;
$('screenCams').onclick=()=>root.classList.toggle('show-cams');
$('screenPlay').onclick=()=>{if($('pauseBtn').disabled)startSession('race');else $('pauseBtn').click()};
function td(row,value,cls){let t=document.createElement('td');if(cls)t.className=cls;if(value instanceof Node)t.append(value);else t.textContent=value;row.append(t);return t}
function driverCell(b){let el=document.createElement('div');el.className='driver-cell';let icon=document.createElement('span');icon.className='ball-dot';paintBall(icon,b);let name=document.createElement('span');name.textContent=String(b.id).padStart(2,'0')+' '+b.name;el.append(icon,name);return el}
function standingsTable(order){let tbody=$('leaderboard'),fragment=document.createDocumentFragment(),leader=order[0],L=track.length;
 for(let i=0;i<order.length;i++){let b=order[i],row=document.createElement('tr');row.dataset.id=b.id;row.className=[i===0?'leader':'',b.id===selected?'selected':'',b.status==='retired'?'retired':''].join(' ');row.tabIndex=0;row.setAttribute('aria-label','Selecionar '+b.name);
 td(row,String(i+1).padStart(2,'0'),'position');td(row,driverCell(b));
 let gap=i===0?'LÍDER':b.status==='retired'?'DNF':formatGap(race.gap(order[i-1],b));
 td(row,race.mode==='qual'?formatTime(b.best):gap);td(row,b.status==='retired'?'DNF':b.status==='finished'?'FIN':b.laps+'/'+(race.mode==='qual'?race.qualLaps:race.laps));fragment.append(row)}
 tbody.replaceChildren(fragment);
}
function selectRow(e){let tr=e.target.closest('tr[data-id]');if(tr){rank=0;$('byRank').checked=false;selected=+tr.dataset.id;$('selectedDriver').value=selected;updateUI()}}
$('leaderboard').onclick=selectRow;$('leaderboard').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectRow(e)}};
function updateUI(){
 updatePicks(race.standings());
 let busy=['running','countdown','paused','intermission'].includes(race.state)||!!replay.playing,order=race.standings(),leader=order[0],b=race.balls.find(x=>x.id===selected)||leader,best=Math.min(...race.balls.map(b=>b.best)),qual=race.mode==='qual';
 let status={ready:'PRÉ-LARGADA',countdown:'LARGADA',running:'EM PROVA',paused:'PAUSADO',intermission:'GRID DEFINIDO',finished:'FINALIZADA'}[race.state];
 $('statusText').textContent=status;$('statusDot').className='status-dot '+race.state;$('sessionText').textContent=qual?'CLASSIFICAÇÃO':'CORRIDA';$('lapText').textContent=Math.min((qual?race.qualLaps:race.laps),leader.laps+(race.state==='ready'||race.state==='finished'?0:1))+' / '+(qual?race.qualLaps:race.laps);$('clock').textContent=formatTime(race.time);
 $('activeCount').textContent=race.balls.filter(b=>!['retired','finished'].includes(b.status)).length+' / '+race.driverCount;$('bestTime').textContent=formatTime(best);
 $('champBtn').disabled=busy||!!replay.playing;$('editorBtn').disabled=busy||!!replay.playing;$('historyBtn').disabled=busy||!!replay.playing;$('lastReplay').disabled=!replay.playing&&!replay.latest&&replay.frames.length<11;
 $('trackSelect').disabled=busy;$('laps').disabled=busy;$('driverCount').disabled=busy;$('settingsBtn').disabled=busy;$('shuffle').disabled=busy;$('solo').disabled=busy;$('obstacles').disabled=busy;$('screenPlay').textContent=busy?(race.state==='paused'?'Retomar':'Pausar'):'Iniciar';$('startQual').disabled=busy;$('startRace').disabled=busy;$('pauseBtn').disabled=!busy;$('pauseBtn').textContent=race.state==='paused'?'▶ Retomar':'Ⅱ Pausar';
 $('startQual').textContent=prefs.autoRace?'Classificar + corrida':'Classificar';$('startRace').textContent=race.grid.length?'▶ Corrida (grid)':'▶ Iniciar corrida';$('liveText').textContent={running:'AO VIVO',paused:'PAUSA',ready:'PRÉ-LARGADA',countdown:'LARGADA',intermission:'GRID',finished:'FINAL'}[race.state];$('liveBadge').dataset.state=race.state;
 $('timingMetric').textContent=qual?'MELHOR':'DIF. ANT.';$('timingMode').textContent=qual?'TEMPO':'POSIÇÃO';$('gridStatus').textContent=race.grid.length?'Grid da classificação definido':qual?'Melhor volta define o grid':'Grid inicial por numeração';
 $('countdown').hidden=race.state!=='countdown';$('countdown').textContent=String(Math.max(1,Math.ceil(race.countdown)));
 if(!busy||prefs.graphicsMode==='panel')standingsTable(order);
 paintBall($('selectedBall'),b);$('selectedName').textContent=String(b.id).padStart(2,'0')+' · '+b.name;$('selectedSpeed').textContent=(b.status==='active'?Math.abs(b.v)*3.6:0).toFixed(1);
 if(!busy||prefs.graphicsMode==='panel'){
 $('telemetryName').textContent=b.name+' · Nº '+String(b.id).padStart(2,'0');$('driverStatus').textContent={active:track.at(b.s).lift?'ESTEIRA':Math.abs(b.x)>3.2?'ESCAPE':'EM PISTA',finished:'CONCLUÍDA',retired:'ABANDONO',waiting:'AGUARDANDO',grid:'GRID'}[b.status];$('lastLap').textContent=formatTime(b.last??Infinity);$('driverBest').textContent=formatTime(b.best);$('driverMass').textContent=b.mass.toFixed(1)+' g';$('driverSector').textContent='S'+(Math.floor(track.at(b.s).t*3)+1);$('driverGrip').textContent=Math.round(b.grip*100)+'%';$('driverDistance').textContent=Math.max(0,Math.floor(b.s))+' m';
 $('driverJumps').textContent=(b.jumps||0)+' / '+(b.landings||0);
 $('driverSurface').textContent=b.air?'NO AR':({asphalt:'Asfalto',grip:'Alta aderência',polished:'Polida',gravel:'Brita'}[track.surface(b.s,b.x)]||'—');
 $('driverSplits').textContent=(b.lastSector||[]).map(x=>x===null?'—':x.toFixed(2)+'s').join(' · ');
 let log=$('eventLog');log.replaceChildren();if(!race.events.length){let li=document.createElement('li');li.className='muted';li.textContent='Aguardando a largada.';log.append(li)}else for(let event of race.events.slice(0,14)){let li=document.createElement('li'),time=document.createElement('time'),msg=document.createElement('span');time.textContent=formatTime(event.time);msg.textContent=event.message;msg.className=event.kind;li.append(time,msg);log.append(li)}
 }
 $('main').classList.toggle('tv-clean',busy&&prefs.graphicsMode!=='panel');
 $('tvLap').textContent=race.state==='intermission'?'GRID DE LARGADA':qual?'CLASSIF. '+Math.min(race.qualLaps,leader.laps+1)+'/'+race.qualLaps:race.state==='ready'?'PRÉ-LARGADA':'VOLTA '+Math.min(race.laps,leader.laps+1)+'/'+race.laps;
 $('tvClock').textContent=formatTime(race.time);
 const flags=(race.yellowUntil||[]).map((end,i)=>end>race.time?'S'+(i+1):null).filter(Boolean);
 $('sectorFlag').hidden=!flags.length||race.state!=='running'||!!replay.playing;
 $('sectorFlag').textContent=flags.length?'⚑ AMARELA '+flags.join(' / '):'';
 $('seasonStatus').textContent=archive.season?archive.season.name+' · '+archive.season.results.length+'/'+archive.season.rounds.length+' etapas':'';
 $('replayBadge').hidden=!replay.playing;$('replayDetail').hidden=!replay.playing;
 if(replay.playing){$('liveText').textContent='REPLAY';$('liveBadge').dataset.state='replay';$('replayDetail').textContent=replay.playing.clip.label+' · prova temporariamente suspensa';$('tvLap').textContent='REPLAY';}

 const battle=mode==='broadcast'&&race.state==='running'&&prefs.graphicsMode!=='clean'&&renderer?.tvPlan?.kind==='battle'?renderer.tvPlan:null;
 $('tvLeader').hidden=race.state!=='running'||prefs.graphicsMode==='clean'||!!battle;
 $('tvBattle').hidden=!battle;
 if(battle){
  $('tvBattleTitle').textContent='Disputa pela P'+battle.positions[0]+' · '+battle.gap.toFixed(1).replace('.',',')+' m';
  const list=$('tvBattleDrivers');list.replaceChildren();
  battle.ids.forEach((id,i)=>{
   const b=race.balls.find(b=>b.id===id);if(!b)return;
   const item=document.createElement('span'),dot=document.createElement('span'),label=document.createElement('span');
   dot.className='ball-dot';paintBall(dot,b);label.className='battle-name';label.textContent='P'+battle.positions[i]+' '+b.name;
   item.append(dot,label);list.append(item);
  });
 }
 paintBall($('tvLeaderBall'),leader);$('tvLeaderName').textContent='P1 · '+leader.name;

 if(race.mode==='test'){
  const phase=b.lapStart===null?'ABRINDO VOLTA':'VOLTA RÁPIDA';
  $('sessionText').textContent='TESTE';$('lapText').textContent='1 / 1';
  $('activeCount').textContent=(b.status==='finished'?0:1)+' / 1';
  $('tvLap').textContent=phase+' · '+b.name;
  $('tvClock').textContent=$('clock').textContent=formatTime(b.last??(b.lapStart===null?0:race.time-b.lapStart));
 }
 if(replay.playing){$('tvGraphic').hidden=true;$('tvIdle').hidden=true}else renderGraphics(order,b,performance.now());
 if(race.state==='finished'&&!shownResults&&!replay.playing){shownResults=true;showResults();}
}
function graphicRow(container,pos,b,value){
 const row=document.createElement('div');row.className='tv-row';const rank=document.createElement('span');rank.className='tv-pos';rank.textContent=pos;const metric=document.createElement('b');metric.textContent=value;const cell=driverCell(b);cell.lastChild.textContent=b.name;row.append(rank,cell,metric);container.append(row);
}
function graphicPrimary(container,b,headline,caption){
 const row=document.createElement('div');row.className='tv-primary';const ball=document.createElement('span');ball.className='driver-ball';paintBall(ball,b);const text=document.createElement('div'),small=document.createElement('small'),strong=document.createElement('strong');small.textContent=caption;strong.textContent=headline;text.append(small,strong);row.append(ball,text);container.append(row);
}
function renderGraphics(order,chosen,now){
 const box=$('tvGraphic'),body=$('tvBody'),card=graphics.update(race,now,selected);
 // Um grid automático ainda é anunciado em modo TV, mas a opção tela limpa respeita o operador.
 if(race.mode==='test'||!card||prefs.graphicsMode!=='auto'){box.hidden=true;$('tvIdle').hidden=false;return}
 box.hidden=false;$('tvIdle').hidden=true;box.dataset.type=card.type;$('tvRound').textContent=race.mode==='qual'?'CLASSIFICAÇÃO':'VOLTA '+Math.min(race.laps,order[0].laps+1)+'/'+race.laps;
 const titles={positions:'Posições · diferença anterior',intervals:'Intervalos entre posições',laps:'Tempos de volta',selected:'Telemetria',lap:'Última volta',fastest:'★ Volta mais rápida',overtake:'Troca de liderança',event:'Controle de prova',grid:'Grid de largada'};
 $('tvKicker').textContent=card.type==='grid'?'PRÓXIMA SESSÃO':'ARENA MARBLE RACING';$('tvTitle').textContent=titles[card.type];body.replaceChildren();
 const add=(name,val)=>{const row=document.createElement('div');row.className='tv-row tv-metric';const l=document.createElement('span'),v=document.createElement('b');l.textContent=name;v.textContent=val;row.append(l,v);body.append(row)};
 if(card.type==='grid'){
  $('tvTitle').textContent='Largada em '+Math.ceil(race.intermission)+' s';order.slice(0,4).forEach((b,i)=>graphicRow(body,'P'+(i+1),b,formatTime(b.best)));
 }else if(card.type==='positions'||card.type==='intervals'){
  order.slice(0,5).forEach((b,i)=>graphicRow(body,'P'+(i+1),b,race.mode==='qual'?formatTime(b.best):i===0?'LÍDER':b.status==='retired'?'DNF':formatGap(race.gap(order[i-1],b))));
  if(card.type==='intervals'){let i=order.findIndex(b=>b.id===selected);if(i>=5)graphicRow(body,'P'+(i+1),chosen,formatGap(race.gap(order[i-1],chosen)))}
 }else if(card.type==='laps'){
  const ranked=order.filter(b=>b.last!==null).slice(0,4);
  if(!ranked.length){add('Primeira volta','Em andamento');order.slice(0,3).forEach((b,i)=>graphicRow(body,'P'+(i+1),b,formatTime(b.lapStart===null?Infinity:race.time-b.lapStart)))}
  else ranked.forEach(b=>graphicRow(body,'P'+(order.indexOf(b)+1),b,formatTime(b.last)));
 }else if(card.type==='selected'){
  graphicPrimary(body,chosen,(chosen.status==='active'?Math.abs(chosen.v)*3.6:0).toFixed(1)+' km/h',chosen.name);
  add('Última volta',formatTime(chosen.last??Infinity));add('Melhor volta',formatTime(chosen.best));const i=order.indexOf(chosen);add('Intervalo para P'+Math.max(1,i),i?formatGap(race.gap(order[i-1],chosen)):'LÍDER');
 }else if(card.type==='lap'||card.type==='fastest'){
  const b=race.balls.find(b=>b.id===card.event.id)||chosen;graphicPrimary(body,b,formatTime(card.event.lapTime),b.name+' · volta '+card.event.lap);add('Melhor volta',formatTime(card.event.best));
  const i=order.indexOf(b);if(i>0&&race.mode==='race')add('Intervalo para P'+i,formatGap(race.gap(order[i-1],b)));
 }else if(card.type==='overtake'){
  const b=race.balls.find(b=>b.id===card.event.id)||chosen,former=race.balls.find(b=>b.id===card.event.former);graphicPrimary(body,b,'P1 · Novo líder',b.name);if(former)add('Posição anterior',former.name);add('Diferença',formatGap(race.gap(b,former)));
 }else if(card.type==='event'){const msg=document.createElement('div');msg.className='tv-event';msg.textContent=card.event.message;body.append(msg)}
 body.style.setProperty('--tiles',Math.min(6,Math.max(1,body.children.length+(body.querySelector('.tv-primary')?1:0))));
 $('tvMeter').style.transform='scaleX('+clamp(card.type==='grid'?race.intermission/8:(card.until-now)/5200,0,1)+')';
}
function showResults(){
 let solo=race.mode==='test',qual=race.mode==='qual',order=race.standings(),podium=$('podium'),rows=$('resultRows');podium.replaceChildren();rows.replaceChildren();
 const token=race.roundToken,result=summarizeRace(race,{seed:track.layoutSeed,seasonId:token?.id??null,round:token?.index??null});
 archiveResult(archive,result);
 const scored=!!(token&&archive.season&&scoreRound(archive.season,result,token.index));
 if(scored)delete race.roundToken;
 if(!persistArchive())toast('Resultado somente nesta sessão: armazenamento indisponível.');
 $('photoFinish').hidden=result.photo===null;
 if(result.photo!==null)$('photoFinish').textContent=(result.photo<=.45?'Chegada apertada · ':'Diferença P1/P2 · ')+result.photo.toFixed(3).replace('.',',')+' s';
 $('photoImage').hidden=true;$('photoImage').removeAttribute('src');
 if(renderer&&result.photo!==null&&result.photo<=.45){
  const imageView=replay.photoView(race);
  if(imageView)try{renderer.render(imageView,'replay',imageView.replayPlan.ids[0],-1,0,true);$('photoImage').src=$('scene').toDataURL('image/jpeg',.84);$('photoImage').hidden=false}catch{}
 }

 $('resultSub').textContent=qual?'GRID DE LARGADA':'RESULTADO OFICIAL';$('resultTitle').textContent=qual?'Classificação concluída':'Bandeirada final';
 for(let [i,b] of order.filter(b=>b.status==='finished').slice(0,3).entries()){let card=document.createElement('div'),ball=document.createElement('span'),name=document.createElement('b'),sub=document.createElement('small');ball.className='driver-ball';paintBall(ball,b);name.textContent=(i+1)+'º · '+b.name;sub.textContent=formatTime(qual||solo?b.best:b.finish);card.append(ball,name,sub);podium.append(card)}
 for(let [i,b] of order.entries()){let tr=document.createElement('tr');td(tr,i+1);td(tr,driverCell(b));td(tr,formatTime(b.best));td(tr,b.status==='retired'?'DNF':solo?formatTime(b.best):qual?'Grid '+(i+1):formatTime(b.finish));rows.append(tr)}
 $('resultAction').textContent=qual?'Iniciar corrida com este grid':scored?'Ver campeonato':'Fechar resultado';$('resultAction').dataset.season=scored?'yes':'no';if(solo){$('resultTitle').textContent='Teste de volta';$('resultSub').textContent=track.config.name} $('results').showModal();
}
$('results').addEventListener('close',()=>{if(race.mode==='test')$('resetBtn').click()});
$('closeResults').onclick=()=>$('results').close();$('resultAction').onclick=()=>{$('results').close();if(race.mode==='qual')startSession('race');else if($('resultAction').dataset.season==='yes')openChamp()};
function updateConfigCount(){let n=countDrivers($('configCount').value);Array.from($('driverConfig').rows).forEach((row,i)=>row.hidden=i>=n);$('configActive').textContent=n+' de '+MAX_DRIVERS+' esferas ativas';}
$('configCount').onchange=updateConfigCount;
function fillDriverConfig(drivers){let tbody=$('driverConfig');tbody.replaceChildren();for(let d of drivers){let tr=document.createElement('tr');td(tr,d.id);
 for(let [type,v,min,max,step] of [['text',d.name],['color',d.color],['number',d.mass,3,15,.1],['number',Math.round(d.grip*100),15,95,1]]){
  let input=document.createElement('input');input.type=type;input.value=v;input.required=true;input.setAttribute('aria-label',({text:'Nome',color:'Cor',number:min===3?'Massa':'Aderência'})[type]+' esfera '+d.id);
  if(type==='number'){input.min=min;input.max=max;input.step=step}if(type==='text')input.maxLength=24;td(tr,input);
 }
 const cell=tr.cells[2],count=document.createElement('select');
 count.setAttribute('aria-label','Quantidade de cores da esfera '+d.id);
 for(let n=1;n<=4;n++)addOption(count,n,n);
 count.value=1+(d.extra?.length||0);cell.prepend(count);
 const paint=document.createElement('div');paint.className='paint';cell.append(paint);
 paint.append(cell.querySelector('input'));
 for(let i=0;i<3;i++){
  const input=document.createElement('input');input.type='color';input.value=d.extra?.[i]||['#ffffff','#21dacc','#223578'][i];
  input.setAttribute('aria-label','Cor '+(i+2)+' da esfera '+d.id);paint.append(input);
 }
 count.onchange=()=>Array.from(paint.children).forEach((el,i)=>el.hidden=i>=Number(count.value));
 count.onchange();tbody.append(tr)}updateConfigCount()}
function applyForm(p){formBase=p;$('advancedToggle').checked=p.advanced;$('flagsToggle').checked=p.flags;$('autoReplayToggle').checked=p.replays;$('configCount').value=p.driverCount;$('qualLaps').value=p.qualLaps;$('seed').value=p.seed;$('retireToggle').checked=p.retire;$('autoRace').checked=p.autoRace;$('wallRestitution').value=Math.round(p.wallRestitution*100);$('ballRestitution').value=Math.round(p.ballRestitution*100);$('wallFriction').value=Math.round(p.wallFriction*100);$('basePace').value=p.basePace;fillDriverConfig(p.drivers)}
function formSettings(){let drivers=Array.from($('driverConfig').rows).map((tr,i)=>{const name=tr.querySelector('input[type=text]'),[mass,grip]=tr.querySelectorAll('input[type=number]');
 const [color,...colors]=tr.querySelectorAll('input[type=color]:not([hidden])');
 return{id:i+1,extra:colors.map(el=>el.value),name:name.value,color:color.value,mass:+mass.value,grip:+grip.value/100}});return settingsFrom({...prefs,...formBase,advanced:$('advancedToggle').checked,flags:$('flagsToggle').checked,replays:$('autoReplayToggle').checked,qualLaps:$('qualLaps').value,seed:$('seed').value,retire:$('retireToggle').checked,driverCount:$('configCount').value,autoRace:$('autoRace').checked,wallRestitution:+$('wallRestitution').value/100,ballRestitution:+$('ballRestitution').value/100,wallFriction:+$('wallFriction').value/100,basePace:$('basePace').value,drivers})}
$('settingsBtn').onclick=()=>{applyForm(prefs);$('settingsNote').textContent='As alterações serão aplicadas a uma nova sessão e invalidarão o grid anterior.';$('settings').showModal()};
$('closeSettings').onclick=()=>$('settings').close();$('defaultsBtn').onclick=()=>applyForm(settingsFrom({...prefs,drivers:defaultDrivers(),qualLaps:2,seed:2026,retire:true,autoRace:true,wallRestitution:.64,ballRestitution:.72,wallFriction:.18,basePace:1.65}));
$('randomizeBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let draft=formSettings(),seed=Math.floor(Math.random()*2147483646)+1;draft.drivers=randomizeDrivers(draft.drivers,seed,draft.driverCount,{colors:$('randomColors').checked});draft.seed=seed;applyForm(draft);$('settingsNote').textContent='Esferas ativas e obstáculos sorteados. Salve para aplicar.'};
$('settingsForm').onsubmit=e=>{e.preventDefault();const draft=formSettings();let next=track;
 try{if(track.config.id!==draft.track||track.layoutSeed!==draft.seed||track.randomCount!==draft.obstacles||track.advanced!==draft.advanced)next=makeTrack(catalog().find(t=>t.id===draft.track),draft.seed,draft.obstacles,draft.advanced)}
 catch{$('settingsNote').textContent='O circuito não comporta esta configuração de obstáculos.';return}
 prefs=draft;if(track!==next){track=next;manual=-1;renderer?.setTrack(track)}let saved=save();createRace();$('settings').close();toast(saved?'Configurações salvas neste navegador.':'Configurações aplicadas; armazenamento indisponível.')};
$('exportBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let blob=new Blob([JSON.stringify({version:3,...formSettings()},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='arena-marble-config.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('importFile').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{if(file.size>100000)throw Error('Arquivo muito grande.');let raw=JSON.parse(await file.text());if(!Array.isArray(raw.drivers)||raw.drivers.length<1||raw.drivers.length>MAX_DRIVERS)throw Error('Esperadas de 1 a 22 esferas.');if(raw.driverCount===undefined&&raw.drivers.length<MAX_DRIVERS)raw.driverCount=raw.drivers.length;let p=settingsFrom(raw);applyForm(p);$('settingsNote').textContent='Configuração importada. Clique em Salvar para aplicar pista, regulamento e esferas.'}catch(err){$('settingsNote').textContent='Não foi possível importar: '+err.message}finally{e.target.value=''}};
function drawMap(picture=race){
 if(!prefs.showMap)return;
 const cv=$('map'),w=240,h=168;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const ctx=cv.getContext('2d');
 if(mapCache?.track!==track){
  const samples=track.samples,minX=Math.min(...samples.map(p=>p.x)),maxX=Math.max(...samples.map(p=>p.x)),minZ=Math.min(...samples.map(p=>p.z)),maxZ=Math.max(...samples.map(p=>p.z));
  const scale=Math.min((w-24)/(maxX-minX),(h-24)/(maxZ-minZ)),x=p=>w/2+(p.x-(minX+maxX)/2)*scale,y=p=>h/2+(p.z-(minZ+maxZ)/2)*scale;
  const bg=document.createElement('canvas');bg.width=w;bg.height=h;const g=bg.getContext('2d');g.beginPath();samples.forEach((p,i)=>i?g.lineTo(x(p),y(p)):g.moveTo(x(p),y(p)));g.closePath();g.strokeStyle='#d9e5ee';g.lineWidth=8;g.lineJoin='round';g.stroke();g.strokeStyle='#526477';g.lineWidth=4;g.stroke();
  for(let i=0;i<samples.length;i+=3){let p=samples[i];if(p.lift){g.fillStyle='#ffcf62';g.fillRect(x(p)-1,y(p)-1,2,2)}}
  for(const o of track.obstacles)if(o.type==='fork'||o.type==='jump'){
   const fork=track.at(o.s);g.fillStyle='#35dfb2';g.fillRect(x(fork)-3,y(fork)-3,6,6);
  }
  const p=track.at(0);g.fillStyle='#fff';g.fillRect(x(p)-3.5,y(p)-3.5,7,7);mapCache={track,bg,x,y};
 }
 ctx.clearRect(0,0,w,h);ctx.drawImage(mapCache.bg,0,0);
 const {x,y}=mapCache,leader=picture.standings()[0],active=picture.balls.filter(b=>!['waiting','retired','finished'].includes(b.status));
 // Mapa considera a posição lateral real, com líder e esfera escolhida destacados.
 const ordered=active.sort((a,b)=>Number(a.id===selected||a.id===leader.id)-Number(b.id===selected||b.id===leader.id));
 for(let b of ordered){const world=track.point(b.s,b.x),p={x:world[0],z:world[2]},chosen=b.id===selected,first=b.id===leader.id;
  ctx.beginPath();ctx.arc(x(p),y(p),chosen||first?5:3.5,0,Math.PI*2);ctx.fillStyle=b.color;ctx.fill();
  if(chosen||first){ctx.strokeStyle=first?'#f9de80':'#fff';ctx.lineWidth=2;ctx.stroke()}
 }
}
// Gestão esportiva. Somente a etapa iniciada pelo campeonato atribui pontos.
const reveal=dialog=>{if(!dialog.open)dialog.showModal()};
function metric(parent,label,value){
 const box=document.createElement('div'),small=document.createElement('small'),strong=document.createElement('strong');
 small.textContent=label;strong.textContent=value;box.append(small,strong);parent.append(box)
}
function downloadJSON(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
let roundDraft=[];
function renderDraftRounds(){
 const list=$('draftRounds');list.replaceChildren();
 roundDraft.forEach((id,i)=>{
  const li=document.createElement('li'),n=document.createElement('span'),name=document.createElement('span'),remove=document.createElement('button');
  n.textContent=String(i+1).padStart(2,'0');name.textContent=catalog().find(c=>c.id===id)?.name||id;
  remove.type='button';remove.textContent='Remover';remove.onclick=()=>{roundDraft.splice(i,1);renderDraftRounds()};li.append(n,name,remove);list.append(li);
 });
 $('addRound').disabled=roundDraft.length>=18;
}
function draftSeason(){
 $('champOverview').hidden=true;$('seasonForm').hidden=false;$('seasonError').textContent='';
 $('seasonLaps').value=prefs.laps;$('seasonQual').value=1;$('seasonObstacles').value=prefs.obstacles;$('seasonPoints').value=DEFAULT_POINTS.join(',');
 $('roundTrack').replaceChildren();for(const t of catalog())addOption($('roundTrack'),t.id,t.name);
 roundDraft=TRACKS.map(t=>t.id).concat(VIADUCT.id);renderDraftRounds();
 const parent=$('teamFields');parent.replaceChildren();
 for(let i=0;i<prefs.driverCount;i+=2){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=prefs.drivers.slice(i,i+2).filter((_,j)=>i+j<prefs.driverCount).map(d=>d.name).join(' / ');
  input.value='Equipe '+(i/2+1);input.maxLength=28;input.required=true;label.append(input);parent.append(label);
 }
}
function renderChamp(){
 const season=archive.season;if(!season){draftSeason();return}
 $('champOverview').hidden=false;$('seasonForm').hidden=true;
 const summary=$('champSummary'),calendar=$('seasonCalendar'),drows=$('seasonDrivers'),trows=$('seasonTeams');
 summary.replaceChildren();calendar.replaceChildren();drows.replaceChildren();trows.replaceChildren();
 const rank=seasonStandings(season),complete=season.results.length>=season.rounds.length;
 metric(summary,'Temporada',season.name);metric(summary,'Etapas',season.results.length+' / '+season.rounds.length);metric(summary,complete?'Campeão':'Líder',season.results.length?rank.drivers[0]?.name||'—':'A definir');
 season.rounds.forEach((c,i)=>{
  const li=document.createElement('li'),n=document.createElement('span'),name=document.createElement('span'),status=document.createElement('span'),result=season.results[i];
  n.textContent=String(i+1).padStart(2,'0');name.textContent=c.name;status.textContent=result?(result.rows[0]?.status==='finished'?result.rows[0].name:'Sem vencedor'):i===season.results.length?'Próxima':'A disputar';li.append(n,name,status);calendar.append(li)
 });
 rank.drivers.forEach((d,i)=>{const row=document.createElement('tr');td(row,i+1);td(row,driverCell(d));td(row,d.points);td(row,d.wins);td(row,d.podiums);td(row,d.dnf);drows.append(row)});
 rank.teams.forEach((team,i)=>{const row=document.createElement('tr');td(row,i+1);td(row,team.name);td(row,team.points);td(row,team.wins);trows.append(row)});
 $('nextRound').disabled=complete;$('nextRound').textContent=complete?'Temporada concluída':'Iniciar etapa '+(season.results.length+1)+' · classificação';
}
function openChamp(){renderChamp();reveal($('championship'))}
$('champBtn').onclick=openChamp;$('closeChamp').onclick=()=>$('championship').close();
$('newSeason').onclick=draftSeason;$('cancelSeason').onclick=()=>archive.season?renderChamp():$('championship').close();
$('addRound').onclick=()=>{if(roundDraft.length<18){roundDraft.push($('roundTrack').value);renderDraftRounds()}};
$('seasonForm').onsubmit=e=>{
 e.preventDefault();try{
  const rounds=roundDraft.map(id=>catalog().find(t=>t.id===id));
  if(rounds.some(t=>!t))throw Error('Um circuito não está disponível.');
  const laps=clamp(Math.floor(+$('seasonLaps').value)||1,1,30),qualLaps=clamp(Math.floor(+$('seasonQual').value)||1,1,5),obstacles=clamp(Math.floor(+$('seasonObstacles').value)||0,0,25);
  const rules={...prefs,laps,qualLaps,obstacles,autoRace:true};delete rules.drivers;delete rules.track;
  for(let i=0;i<rounds.length;i++)makeTrack(rounds[i],1+((prefs.seed-1+i*7919)%2147483646),obstacles,prefs.advanced);
  const season=makeSeason({name:$('seasonName').value,rounds,drivers:prefs.drivers.slice(0,prefs.driverCount),rules,points:parsePoints($('seasonPoints').value),teams:[...$('teamFields').querySelectorAll('input')].map(el=>el.value),fastestBonus:$('seasonBonus').checked});
  if(archive.season){archive.previous.unshift(archive.season);archive.previous.length=Math.min(6,archive.previous.length)}
  archive.season=season;const saved=persistArchive();renderChamp();toast(saved?'Temporada criada.':'Temporada criada apenas nesta sessão.');
 }catch(error){$('seasonError').textContent=error.message}
};
$('nextRound').onclick=()=>{
 const season=archive.season,index=season.results.length,config=season.rounds[index];if(!config)return;
 const seed=1+((season.rules.seed-1+index*7919)%2147483646);
 const nextPrefs=settingsFrom({...prefs,...season.rules,seed,track:config.id,drivers:season.roster,driverCount:season.roster.length,autoRace:true});
 let next;try{next=makeTrack(config,seed,nextPrefs.obstacles,nextPrefs.advanced)}catch(err){toast('Não foi possível montar a etapa.');return}
 prefs=nextPrefs;track=next;manual=-1;renderer?.setTrack(track);createRace();save();
 race.roundToken={id:season.id,index};$('championship').close();buttonMode('broadcast');startSession('qual');
};
function renderRecords(){
 const body=$('recordRows'),filter=$('recordFilter').value;body.replaceChildren();
 const rows=archive.records.filter(r=>!filter||r.trackId===filter).sort((a,b)=>a.trackName.localeCompare(b.trackName)||a.best-b.best);
 if(!rows.length){const tr=document.createElement('tr');td(tr,'Nenhum tempo registrado').colSpan=4;body.append(tr)}
 rows.forEach(r=>{const tr=document.createElement('tr');td(tr,r.trackName);td(tr,r.name);td(tr,formatTime(r.best));td(tr,r.obstacles+' peças · '+r.seed+(r.advanced?' · 3D':' · Clássica'));body.append(tr)})
}
function openHistory(){
 const s=$('historyStats'),body=$('historyRows'),previous=$('seasonArchive'),filter=$('recordFilter');s.replaceChildren();body.replaceChildren();previous.replaceChildren();filter.replaceChildren();
 metric(s,'Sessões registradas',archive.history.length);metric(s,'Recordes de layout',archive.records.length);metric(s,'Temporadas',archive.previous.length+(archive.season?1:0));
 addOption(filter,'','Todos os circuitos');for(const r of new Map(archive.records.map(r=>[r.trackId,r])).values())addOption(filter,r.trackId,r.trackName);renderRecords();
 for(const result of archive.history){
  const row=document.createElement('tr'),winner=result.rows[0],modeName={race:'Corrida',qual:'Classificação',test:'Teste'}[result.mode]||'Prova';
  td(row,result.trackName+' · '+modeName);td(row,winner?.status==='finished'?winner.name:'—');td(row,formatTime(result.quickest?.best??Infinity));td(row,result.rows.filter(r=>r.status==='finished').length+'/'+result.rows.length+' · '+formatTime(result.duration));body.append(row);
 }
 if(!archive.history.length){const row=document.createElement('tr');td(row,'Ainda não há sessões concluídas.').colSpan=4;body.append(row)}
 for(const season of archive.previous){const row=document.createElement('div'),rank=seasonStandings(season);row.textContent=season.name+' · '+season.results.length+'/'+season.rounds.length+' etapas · '+(season.results.length?rank.drivers[0].name+' ('+rank.drivers[0].points+' pts)':'Sem resultados');previous.append(row)}
 if(!archive.previous.length)previous.textContent='Nenhuma temporada arquivada.';
 reveal($('history'))
}
$('historyBtn').onclick=openHistory;$('closeHistory').onclick=()=>$('history').close();$('recordFilter').onchange=renderRecords;
$('backupArchive').onclick=()=>downloadJSON({version:1,...archive},'arena-marble-resultados.json');

// Studio: coordenadas em metros independentes do zoom, peças ancoradas ao progresso da volta.
let editorPoints=[],editorFeatures=[],editorValidated=null,editorGeometry=null,editorBaseMidLift,selectedElement=-1,editorTool='draw',pendingStart=null,historyEditor=[];
const editor=$('editorCanvas'),ec=editor.getContext('2d'),EW=editor.width,EH=editor.height;
const view={x:0,z:0,zoom:2};let gesture=null,touches=new Map();
const zoomLimit=v=>clamp(v,.018,16),toScreen=([x,z])=>[EW/2+(x-view.x)*view.zoom,EH/2+(z-view.z)*view.zoom];
const fromScreen=(x,y)=>[view.x+(x-EW/2)/view.zoom,view.z+(y-EH/2)/view.zoom].map(v=>Math.round(v*1000)/1000);
const note=m=>$('editorNote').textContent=m;
const clone=v=>JSON.parse(JSON.stringify(v));
function snapshot(){historyEditor.push({points:clone(editorPoints),features:clone(editorFeatures),midLift:editorBaseMidLift});if(historyEditor.length>50)historyEditor.shift()}
function editorInput(){return {name:$('editorName').value,points:editorPoints,coordinateScale:1,height:+$('editorHeight').value,theme:$('editorTheme').value,liftStart:+$('editorLiftStart').value/100,midLift:editorBaseMidLift,features:editorFeatures,randomObstacles:clamp(Math.round(+$('editorObstacles').value)||0,0,25)}}
function buildGeometry(){editorValidated=null;try{editorGeometry=makeTrack({...draftConfig({...editorInput(),name:$('editorName').value||'Rascunho',features:[]}),features:[]},0,0,true)}catch{editorGeometry=null}}
function changed(msg='Projeto alterado. Valide antes de salvar.',geometry=true){if(geometry)buildGeometry();else editorValidated=null;pendingStart=null;note(msg);drawEditor();renderElements()}
function fitEditor(){
 if(!editorPoints.length){Object.assign(view,{x:0,z:0,zoom:2});drawEditor();return}
 let xs=editorPoints.map(p=>p[0]),zs=editorPoints.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);
 view.x=(a+b)/2;view.z=(c+d)/2;view.zoom=zoomLimit(Math.min((EW-100)/Math.max(40,b-a),(EH-100)/Math.max(40,d-c)));drawEditor();
}
function zoomEditor(f,x=EW/2,y=EH/2){
 const anchor=fromScreen(x,y);view.zoom=zoomLimit(view.zoom*f);view.x=anchor[0]-(x-EW/2)/view.zoom;view.z=anchor[1]-(y-EH/2)/view.zoom;drawEditor()
}
function pathScreen(path,close=false){
 ec.beginPath();for(let i=0;i<path.length;i++){const [x,y]=toScreen(path[i]);i?ec.lineTo(x,y):ec.moveTo(x,y)}if(close)ec.closePath()
}
function zonePath(t,start,end){
 const points=[],count=Math.max(2,Math.min(1000,Math.ceil((end-start)*t.length/Math.max(1,3/view.zoom))));
 for(let i=0;i<=count;i++){const p=t.at((start+(end-start)*i/count)*t.length);points.push([p.x,p.z])}
 return points
}
function drawEditor(){
 ec.fillStyle='#0b1724';ec.fillRect(0,0,EW,EH);ec.lineJoin='round';ec.lineCap='round';
 const raw=45/view.zoom,base=10**Math.floor(Math.log10(raw)),spacing=base*([1,2,5,10].find(v=>v*base>=raw)||10),px=view.zoom*spacing;
 const x0=((EW/2-view.x*view.zoom)%px+px)%px,y0=((EH/2-view.z*view.zoom)%px+px)%px;
 ec.strokeStyle='#203449';ec.lineWidth=1;for(let x=x0;x<EW;x+=px){ec.beginPath();ec.moveTo(x,0);ec.lineTo(x,EH);ec.stroke()}for(let y=y0;y<EH;y+=px){ec.beginPath();ec.moveTo(0,y);ec.lineTo(EW,y);ec.stroke()}
 const t=editorValidated?.track||editorGeometry,road=Math.max(3,7.2*view.zoom);
 const path=t?t.samples.filter((_,i)=>i%Math.max(1,Math.floor(1/(t.ds*view.zoom)))===0).map(p=>[p.x,p.z]):editorPoints;
 if(path.length>1){pathScreen(path,path.length>2);ec.strokeStyle=editorValidated?'#96bbc9':'#7d90a4';ec.lineWidth=road+3;ec.stroke();ec.strokeStyle='#304355';ec.lineWidth=road;ec.stroke();
  ec.strokeStyle='#dce7eb';ec.lineWidth=1;ec.setLineDash([5,6]);ec.stroke();ec.setLineDash([])}
 if(t){
  pathScreen(zonePath(t,t.config.liftStart,.94));ec.strokeStyle='#ffc35f';ec.lineWidth=Math.max(3,road*.62);ec.stroke();
  editorFeatures.forEach((f,i)=>{
   const meta=ELEMENTS[f.type],chosen=i===selectedElement;
   if(meta.segment){
    pathScreen(zonePath(t,f.start,f.end));ec.strokeStyle=meta.color;ec.lineWidth=Math.max(chosen?9:4,road*(chosen?.93:.67));ec.globalAlpha=chosen?1:.82;ec.stroke();ec.globalAlpha=1;
   }
   const p=t.at(f.start*t.length),[x,y]=toScreen([p.x,p.z]);if(x<-20||y<-20||x>EW+20||y>EH+20)return;
   ec.fillStyle=meta.color;ec.beginPath();ec.arc(x,y,chosen?9:6,0,Math.PI*2);ec.fill();if(chosen){ec.lineWidth=2;ec.strokeStyle='#fff';ec.stroke()}
   if(view.zoom>.45&&editorFeatures.length<50){ec.fillStyle='#09121c';ec.font='bold 9px system-ui';ec.textAlign='center';ec.textBaseline='middle';ec.fillText(i+1,x,y)}
  });
  if(pendingStart!==null){const p=t.at(pendingStart*t.length),[x,y]=toScreen([p.x,p.z]);ec.strokeStyle='#fff';ec.lineWidth=2;ec.beginPath();ec.arc(x,y,12,0,Math.PI*2);ec.stroke()}
  const p=t.at(0),[x,y]=toScreen([p.x,p.z]);ec.strokeStyle='#35dfb2';ec.lineWidth=3;
  ec.beginPath();ec.moveTo(x-p.nx*(road/2+5),y-p.nz*(road/2+5));ec.lineTo(x+p.nx*(road/2+5),y+p.nz*(road/2+5));ec.stroke()
 }
 // Controles menores quando se afasta a planta, sem poluir o mapa.
 editorPoints.forEach((p,i)=>{const [x,y]=toScreen(p);if(x<-10||y<-10||x>EW+10||y>EH+10)return;const r=editorTool==='elements'?3:editorPoints.length>60?4:6;
  ec.beginPath();ec.arc(x,y,i===0?7:r,0,Math.PI*2);ec.fillStyle=i===0?'#35dfb2':editorTool==='elements'?'#8299ac':'#d0e1eb';ec.fill();
  if(editorTool!=='elements'&&editorPoints.length<=60){ec.fillStyle='#09121c';ec.font='bold 9px system-ui';ec.textAlign='center';ec.textBaseline='middle';ec.fillText(i+1,x,y)}
 });
 ec.fillStyle='#a4b9ca';ec.font='12px system-ui';ec.textAlign='left';ec.textBaseline='alphabetic';ec.fillText(spacing+' m por quadrícula',12,EH-12);
 $('editorStats').textContent=(t?Math.round(t.length).toLocaleString('pt-BR')+' m · ':'')+editorPoints.length+' pontos · '+editorFeatures.length+' elementos manuais · '+Math.round(view.zoom*50)+'%';
 $('undoPoint').disabled=!historyEditor.length;
}
function setEditorTool(tool){
 editorTool=tool;pendingStart=null;editor.style.cursor=tool==='pan'?'grab':tool==='delete'?'not-allowed':'crosshair';
 document.querySelectorAll('[data-editor-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.editorTool===tool);b.setAttribute('aria-pressed',String(b.dataset.editorTool===tool))});
 $('editorHelp').textContent={draw:'Toque para adicionar ao final do traçado; arraste um ponto para ajustar. O circuito fecha automaticamente.',insert:'Toque perto de uma ligação para inserir um ponto entre os existentes.',delete:'Toque em um ponto de controle para removê-lo.',pan:'Arraste a planta para explorar. Use +/−, a roda do mouse ou dois dedos para zoom.',elements:'Escolha o elemento no painel e toque na pista. Para trechos, marque o início e depois o fim no sentido da corrida.'}[tool];drawEditor()
}
function canvasPosition(e){
 const rect=editor.getBoundingClientRect(),scale=Math.min(rect.width/EW,rect.height/EH);
 return [(e.clientX-rect.left-(rect.width-EW*scale)/2)/scale,(e.clientY-rect.top-(rect.height-EH*scale)/2)/scale]
}
const hitPoint=(x,y)=>{let best=-1,d=16;editorPoints.forEach((p,i)=>{const [a,b]=toScreen(p),v=Math.hypot(a-x,b-y);if(v<d){best=i;d=v}});return best};
function nearestSegment(x,y){
 let index=-1,best=Infinity;
 editorPoints.forEach((p,i)=>{const [a,b]=toScreen(p),[c,d]=toScreen(editorPoints[(i+1)%editorPoints.length]);let f=clamp(((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2||1),0,1),dist=Math.hypot(x-a-(c-a)*f,y-b-(d-b)*f);if(dist<best){best=dist;index=i}});
 return best<35?index:-1
}
function nearestProgress(x,y){
 const t=editorValidated?.track||editorGeometry;if(!t)return null;const [wx,wz]=fromScreen(x,y);let best=Infinity,s=0;
 for(const p of t.samples){const d=(p.x-wx)**2+(p.z-wz)**2;if(d<best){best=d;s=p.s}}
 return Math.sqrt(best)*view.zoom<=Math.max(26,5*view.zoom)?clamp(s/t.length,.0001,.9999):null
}
function elementFields(){
 const meta=ELEMENTS[$('elementType').value];$('elementEndLabel').hidden=!meta.segment;$('elementSideLabel').hidden=meta.segment||!['pin','deflector','gate','jump','fork'].includes($('elementType').value);$('elementRiseLabel').hidden=$('elementType').value!=='lift';
}
function selectElement(i){
 selectedElement=i;const f=editorFeatures[i];
 if(f){$('elementType').value=f.type;$('elementStart').value=(f.start*100).toFixed(2);$('elementEnd').value=((f.end??Math.min(.99,f.start+.08))*100).toFixed(2);$('elementSide').value=f.side===1?'1':'-1';$('elementRise').value=f.rise??8;elementFields()}
 renderElements();drawEditor()
}
function renderElements(){
 const list=$('elementList');list.replaceChildren();
 editorFeatures.forEach((f,i)=>{let b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(i===selectedElement));const a=document.createElement('span'),c=document.createElement('span');a.style.color=ELEMENTS[f.type].color;a.textContent=(i+1)+'. '+ELEMENTS[f.type].name;c.textContent=(f.start*100).toFixed(1)+'%'+(f.end!==undefined?'–'+(f.end*100).toFixed(1)+'%':'');b.append(a,c);b.onclick=()=>selectElement(i);list.append(b)});
 $('updateElement').disabled=selectedElement<0;$('removeElement').disabled=selectedElement<0
}
function putElement(update=false,start=null,end=null){
 const type=$('elementType').value,meta=ELEMENTS[type],a=start??Number($('elementStart').value)/100,b=end??Number($('elementEnd').value)/100;
 if(!(a>0&&a<1)||meta.segment&&!(b>a&&b<1)){note('Defina uma posição válida ou um início anterior ao fim (sem cruzar a largada).');return}
 if(!update&&editorFeatures.length>=EDITOR_LIMITS.features){note('Limite de '+EDITOR_LIMITS.features+' elementos atingido.');return}
 snapshot();const f={type,start:a,...(meta.segment?{end:b,...(type==='lift'?{rise:clamp(Number($('elementRise').value)||0,0,30)}:{})}:{side:+$('elementSide').value})};
 if(update){if(selectedElement<0)return;editorFeatures[selectedElement]=f}else{editorFeatures.push(f);selectedElement=editorFeatures.length-1}
 changed('Elemento registrado. Valide para conferir a passagem das esferas.',false);selectElement(selectedElement)
}
function pickAt(x,y){
 const u=nearestProgress(x,y);if(u===null){note('Toque mais perto do eixo da pista. Primeiro desenhe um traçado com pelo menos três pontos.');return}
 const meta=ELEMENTS[$('elementType').value];
 if(!meta.segment){putElement(false,u);return}
 if(pendingStart===null){pendingStart=u;$('elementStart').value=(100*u).toFixed(2);note('Agora marque o fim do trecho no sentido da corrida.');drawEditor();return}
 const a=pendingStart;pendingStart=null;
 if(u<=a){note('O fim deve vir depois do início. Marque novamente o trecho.');drawEditor();return}
 putElement(false,a,u)
}
function validateDraft(){
 const v=validateCircuit(editorInput(),{seed:prefs.seed,obstacles:editorInput().randomObstacles});
 editorValidated=v;editorGeometry=v.track;
 drawEditor();note('Traçado válido · '+Math.round(v.track.length).toLocaleString('pt-BR')+' m · '+v.track.obstacles.filter(o=>o.manual).length+' peças fixadas · '+v.track.randomCount+' aleatórias · '+v.track.tunnels.length+' túnel(is).');return v
}
function safeValidate(){try{return validateDraft()}catch(e){editorValidated=null;drawEditor();note(e.message);return null}}
function loadEditor(config,copyName=true){
 editorPoints=worldPoints(config);editorFeatures=defaultFeatures(config);editorBaseMidLift=config.midLift;selectedElement=-1;historyEditor=[];pendingStart=null;
 $('editorName').value=(config.name+(copyName?' (cópia)':'')).slice(0,36);$('editorHeight').value=config.height;$('editorTheme').value=config.theme;$('editorLiftStart').value=(config.liftStart??.83)*100;
 $('editorObstacles').value=config.randomObstacles??prefs.obstacles;buildGeometry();setEditorTool('draw');fitEditor();renderElements();note('Edite o traçado e os elementos. Valide antes de salvar.')
}
function openEditor(){
 $('editorPreset').replaceChildren();for(const config of catalog())addOption($('editorPreset'),config.id,config.name);
 $('editorPreset').value=track.config.id;loadEditor(track.config);reveal($('trackEditor'))
}
$('elementType').replaceChildren();Object.entries(ELEMENTS).forEach(([v,e])=>addOption($('elementType'),v,e.name));elementFields();
$('elementType').onchange=()=>{pendingStart=null;elementFields();drawEditor()};
$('editorBtn').onclick=openEditor;$('closeEditor').onclick=()=>$('trackEditor').close();
$('loadTemplate').onclick=()=>loadEditor(catalog().find(c=>c.id===$('editorPreset').value));
document.querySelectorAll('[data-editor-tool]').forEach(b=>b.onclick=()=>setEditorTool(b.dataset.editorTool));
$('pickElement').onclick=()=>{setEditorTool('elements');editor.scrollIntoView({block:'nearest',behavior:'smooth'})};
$('addElement').onclick=()=>putElement();$('updateElement').onclick=()=>putElement(true);$('removeElement').onclick=()=>{if(selectedElement<0)return;snapshot();editorFeatures.splice(selectedElement,1);selectedElement=-1;changed('Elemento removido.',false)};
$('zoomIn').onclick=()=>zoomEditor(1.4);$('zoomOut').onclick=()=>zoomEditor(1/1.4);$('fitTrack').onclick=fitEditor;
editor.onwheel=e=>{e.preventDefault();zoomEditor(e.deltaY<0?1.15:1/1.15,...canvasPosition(e))};
editor.onpointerdown=e=>{
 if(e.button!==0&&e.pointerType!=='touch')return;const [x,y]=canvasPosition(e);
 if(x<0||x>EW||y<0||y>EH)return;
 editor.setPointerCapture(e.pointerId);touches.set(e.pointerId,[x,y]);
 if(touches.size===2){const [a,b]=[...touches.values()];gesture={kind:'pinch',distance:Math.hypot(a[0]-b[0],a[1]-b[1]),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}
 if(touches.size>2)return;
 // Ação de toque só é confirmada ao soltar: um gesto de pinça não cria pontos acidentais.
 gesture={kind:editorTool==='pan'?'pan':'tap',point:hitPoint(x,y),last:[x,y],start:[x,y],pointer:e.pointerId};
};
editor.onpointermove=e=>{
 if(!touches.has(e.pointerId)||!gesture)return;
 const pos=canvasPosition(e);touches.set(e.pointerId,pos);
 if(gesture.kind==='pinch'&&touches.size===2){
  const [a,b]=[...touches.values()],distance=Math.hypot(a[0]-b[0],a[1]-b[1]),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  view.x-=(mid[0]-gesture.mid[0])/view.zoom;view.z-=(mid[1]-gesture.mid[1])/view.zoom;zoomEditor(distance/Math.max(1,gesture.distance),...mid);gesture.distance=distance;gesture.mid=mid;return
 }
 if(gesture.pointer!==e.pointerId)return;
 const [x,y]=pos;
 if(gesture.kind==='tap'&&Math.hypot(x-gesture.start[0],y-gesture.start[1])>4){
  if(editorTool==='draw'&&gesture.point>=0){snapshot();gesture.kind='point';editorGeometry=null;editorValidated=null}else gesture.kind='pan'
 }
 if(gesture.kind==='point'){editorPoints[gesture.point]=fromScreen(x,y);drawEditor()}
 else if(gesture.kind==='pan'){view.x-=(x-gesture.last[0])/view.zoom;view.z-=(y-gesture.last[1])/view.zoom;drawEditor()}
 gesture.last=pos
};
function pointerEnd(e,cancel=false){
 touches.delete(e.pointerId);if(!gesture)return;
 if(gesture.kind==='pinch'){if(!touches.size)gesture=null;return}
 if(gesture.pointer!==e.pointerId)return;
 const g=gesture;gesture=null;if(g.kind==='point'){changed();return}
 if(cancel||g.kind!=='tap')return;const [x,y]=canvasPosition(e),i=hitPoint(x,y);
 if(editorTool==='elements'){pickAt(x,y);return}
 if(editorTool==='delete'){if(i>=0){snapshot();editorPoints.splice(i,1);changed()}return}
 if(editorTool==='insert'){const segment=nearestSegment(x,y);if(segment>=0&&editorPoints.length<EDITOR_LIMITS.points){snapshot();editorPoints.splice(segment+1,0,fromScreen(x,y));changed()}else note('Toque perto de uma ligação existente.');return}
 if(editorTool==='draw'&&i<0){if(editorPoints.length>=EDITOR_LIMITS.points){note('Limite de pontos atingido.');return}snapshot();editorPoints.push(fromScreen(x,y));changed()}
}
editor.onpointerup=e=>pointerEnd(e);editor.onpointercancel=e=>pointerEnd(e,true);
$('undoPoint').onclick=()=>{const v=historyEditor.pop();if(!v)return;editorPoints=v.points;editorFeatures=v.features;editorBaseMidLift=v.midLift;selectedElement=-1;changed('Última alteração desfeita.')};
$('clearPoints').onclick=()=>{snapshot();editorPoints=[];editorFeatures=[];selectedElement=-1;editorBaseMidLift=undefined;changed('Planta limpa. Toque para construir um novo circuito.');setEditorTool('draw');fitEditor()};
$('scaleTrack').onclick=()=>{const f=Number($('editorScale').value);if(!Number.isFinite(f)||f<.1||f>20||!editorPoints.length){note('Informe um multiplicador entre 0,1 e 20.');return}snapshot();const x=editorPoints.reduce((s,p)=>s+p[0],0)/editorPoints.length,z=editorPoints.reduce((s,p)=>s+p[1],0)/editorPoints.length;editorPoints=editorPoints.map(p=>[x+(p[0]-x)*f,z+(p[1]-z)*f]);changed('Dimensões alteradas. Os elementos mantêm suas posições relativas.');fitEditor()};
$('validateTrack').onclick=safeValidate;
for(const id of ['editorHeight','editorTheme','editorLiftStart','editorObstacles','editorName'])$(id).oninput=()=>{editorValidated=null;note('Configuração alterada. Valide antes de salvar.');if(id==='editorLiftStart')buildGeometry();drawEditor()};
$('exportTrack').onclick=()=>{const v=safeValidate();if(v)downloadJSON({version:2,...v.config,obstacles:v.track.randomCount},'arena-circuito.json')};
$('importTrack').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;try{if(f.size>300000)throw Error('Arquivo muito grande.');const raw=JSON.parse(await f.text()),v=validateCircuit(raw,{seed:prefs.seed,obstacles:clamp(Math.round(+(raw.randomObstacles??raw.obstacles))||0,0,25)});
 loadEditor(v.config,false);safeValidate()
 }catch(err){note('Importação rejeitada: '+err.message)}finally{e.target.value=''}
};
$('saveTrack').onclick=()=>{
 if(customTracks.length>=16){note('Limite de 16 pistas locais. Exporte o traçado para preservar o projeto.');return}
 const v=safeValidate();if(!v)return;customTracks.push(v.config);
 const saved=writeJSON(CUSTOM_KEY,customTracks);prefs.obstacles=v.track.randomCount;prefs.advanced=true;prefs.track=v.config.id;track=v.track;manual=-1;
 refreshTrackOptions();renderer?.setTrack(track);createRace();save();$('trackEditor').close();toast(saved?'Circuito criado e salvo.':'Circuito criado para esta sessão.');
};

// Suspensão de aba não causa saltos de cronômetro. Frames lentos recuperam passos no acumulador.
document.addEventListener('visibilitychange',()=>{last=performance.now();accum=0});
function frame(now){
 const real=Math.max(0,Math.min((now-last)/1000,.5));last=now;
 replay.sync(race);
 let picture=null;
 if(!document.hidden){
  if(!replay.playing){
   const speed=Number($('speed').value);
   accum=advancePlayback(race,real,speed,prefs.basePace,accum,r=>replay.capture(r));
   if(prefs.replays&&mode==='broadcast'&&speed<=2&&replay.canAuto()&&['running','finished'].includes(race.state)){
    replay.start(true);accum=0;
   }
  }
  if(replay.playing){picture=replay.tick(real,race);accum=0}
 }
 if(renderer){
  let caption=renderer.render(picture||race,picture?'replay':mode,selected,manual,real,prefs.showLabels),el=$('cameraCaption');
  if(el.textContent!==caption)el.textContent=caption;
  const plan=picture||mode==='broadcast'?renderer.tvPlan:null;
  const kind=plan?.kind||mode,focus=plan?.ids.join(',')||'',positions=plan?.positions.join(',')||'';
  if(el.dataset.kind!==kind)el.dataset.kind=kind;
  if(el.dataset.focus!==focus)el.dataset.focus=focus;
  if(el.dataset.positions!==positions)el.dataset.positions=positions;
 }
 if(now-lastUI>200){updateUI();lastUI=now}
 if(prefs.showMap&&now-lastMap>140){drawMap(picture||race);lastMap=now}
 requestAnimationFrame(frame);
}
// Check the deployed manifest when opening/returning to the page and once per minute.
// Never reload a running, paused or qualified session, or discard edits in an open dialog.
const currentRelease={version:document.querySelector('meta[name="app-version"]').content,revision:document.querySelector('meta[name="app-revision"]').content};
const updater=createUpdateController({
 current:currentRelease,
 load:async()=>{
  const url=new URL('./release.json',location.href);url.searchParams.set('check',Date.now());
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw Error('Manifesto indisponível');return response.json();
 },
 canReload:()=>!document.hidden&&!replay.playing&&race.state==='ready'&&!race.grid.length&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,select,textarea'),
 notify:remote=>toast('Versão '+remote.version+' disponível. Atualização automática quando não houver prova ou grid em andamento.'),
 reload:remote=>{
  const url=new URL(location.href),key='arena-update-attempt-'+remote.revision;
  // Prevent a reload loop if the CDN has published the manifest before the HTML.
  try{const previous=Number(sessionStorage.getItem(key)||0);if(Date.now()-previous<120000)return false;sessionStorage.setItem(key,String(Date.now()))}
  catch{if(url.searchParams.get('v')===remote.revision)return false}
  if(url.searchParams.get('v')===remote.revision)url.searchParams.set('refresh',Date.now());
  save();url.searchParams.set('v',remote.revision);
  location.replace(url.href);
 }
});
function checkRelease(){if(!document.hidden)updater.check()}
window.addEventListener('focus',checkRelease);
document.addEventListener('visibilitychange',checkRelease);
setInterval(checkRelease,60000);
setInterval(()=>updater.applyIfSafe(),1000);
updateUI();drawMap();requestAnimationFrame(frame);checkRelease();
