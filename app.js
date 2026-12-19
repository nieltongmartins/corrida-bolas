import {TRACKS,makeTrack,Race,defaultDrivers,sanitizeDrivers,randomizeDrivers,countDrivers,formatTime,formatGap,STEP,MAX_DRIVERS} from './physics.js';
import {Renderer} from './renderer.js';
import {BroadcastGraphics} from './broadcast.js';
import {advancePlayback,sanitizePace} from './playback.js';
import {createUpdateController} from './updates.js';
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), STORAGE='arena-marble-racing-v1';
function readPrefs(){try{return JSON.parse(localStorage.getItem(STORAGE)||'{}')}catch{return {}}}
function settingsFrom(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 return {obstacles:Number.isInteger(raw.obstacles)?clamp(raw.obstacles,0,25):8,track:TRACKS.some(t=>t.id===raw.track)?raw.track:TRACKS[0].id,laps:clamp(Math.floor(+raw.laps)||5,1,30),qualLaps:clamp(Math.floor(+raw.qualLaps)||2,1,5),seed:clamp(Math.floor(+raw.seed)||2026,1,2147483647),retire:raw.retire!==false,driverCount:countDrivers(raw.driverCount),autoRace:raw.autoRace!==false,wallRestitution:clamp(Number(raw.wallRestitution)||.64,.15,.95),ballRestitution:clamp(Number(raw.ballRestitution)||.72,.15,.95),wallFriction:clamp(Number(raw.wallFriction)||.18,.03,.6),graphicsMode:['auto','clean','panel'].includes(raw.graphicsMode)?raw.graphicsMode:'auto',basePace:sanitizePace(raw.basePace),showMap:raw.showMap!==false,showLabels:raw.showLabels===true,drivers:sanitizeDrivers(raw.drivers)};
}
let prefs=settingsFrom(readPrefs()), track=makeTrack(TRACKS.find(t=>t.id===prefs.track),prefs.seed,prefs.obstacles),race=new Race(track,prefs.drivers,prefs),renderer=null,mode='broadcast',selected=1,manual=-1,accum=0,last=performance.now(),lastUI=0,lastMap=0,shownResults=false,toastTimer,formBase=null;
let rank=0;
$('shuffle').onclick=()=>{
 prefs.seed=1+Math.floor(Math.random()*2147483646);
 setTrack(prefs.track);toast(track.obstacles.length+' obstáculos · Semente '+prefs.seed)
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
for(let t of TRACKS)addOption($('trackSelect'),t.id,t.name);
for(let n=1;n<=MAX_DRIVERS;n++){addOption($('driverCount'),n,n);addOption($('configCount'),n,n)}
$('obstacles').onchange=e=>{
 prefs.obstacles=clamp(Math.round(Number(e.target.value)||0),0,25);
 setTrack(prefs.track);
};
function updateOptions(){
 $('obstacles').value=prefs.obstacles;
 $('trackSelect').value=prefs.track;$('laps').value=prefs.laps;$('driverCount').value=prefs.driverCount;$('graphicsMode').value=prefs.graphicsMode;$('mapToggle').checked=prefs.showMap;$('labelsToggle').checked=prefs.showLabels;applyMapVisibility();if(selected>prefs.driverCount)selected=1;
 $('selectedDriver').replaceChildren();for(let d of prefs.drivers.slice(0,prefs.driverCount))addOption($('selectedDriver'),d.id,String(d.id).padStart(2,'0')+' · '+d.name);$('selectedDriver').value=selected;
 $('fixedCam').replaceChildren();addOption($('fixedCam'),-1,'Por setor');track.config.cameras.forEach((_,i)=>addOption($('fixedCam'),i,'Câmera '+String(i+1).padStart(2,'0')));$('fixedCam').value=manual;
 const counts=track.obstacles.reduce((m,o)=>{m[o.type]++;return m},{pin:0,moving:0,deflector:0,fork:0});
 $('courseInfo').textContent=track.obstacles.length?
  [counts.pin+' pinos fixos',counts.moving+' móveis',counts.deflector+' defletores',counts.fork+' bifurcações'].join(' · '):'Pista livre';
 $('routeKey').hidden=!track.obstacles.length;
 $('trackName').textContent=track.config.name;$('trackMeta').textContent=track.config.tag+' · '+Math.round(track.length)+' m · '+(track.config.midLift?'2 esteiras mecânicas':'1 esteira mecânica')+' · '+prefs.driverCount+' esferas · '+track.obstacles.length+' obstáculos';$('entryCount').textContent=prefs.driverCount+' inscrições';
}
function applyMapVisibility(){$('miniMap').hidden=!prefs.showMap;$('transmissionFooter').classList.toggle('map-off',!prefs.showMap)}
function createRace(keepGrid=false){let grid=keepGrid?race.grid:[];race=new Race(track,prefs.drivers,prefs);race.grid=grid;race.reset('race');accum=0;shownResults=false;graphics.reset(-1,performance.now());updateOptions();updateUI();}
function setTrack(id){prefs.track=id;track=makeTrack(TRACKS.find(t=>t.id===id),prefs.seed,prefs.obstacles);manual=-1;renderer?.setTrack(track);createRace();save()}
try{renderer=new Renderer($('scene'),$('labels'));renderer.setTrack(track)}catch(e){$('renderError').textContent='Renderização 3D indisponível: '+e.message+'. A classificação ainda pode ser simulada.';$('renderError').hidden=false;console.error(e)}
updateOptions();
function buttonMode(next){mode=next;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));$('fixedCam').disabled=mode!=='fixed';if(renderer)renderer.eye=null}
buttonMode(mode);
$('cameraButtons').addEventListener('click',e=>{let b=e.target.closest('button[data-mode]');if(b)buttonMode(b.dataset.mode)});
$('fixedCam').addEventListener('change',e=>{manual=+e.target.value;if(renderer)renderer.eye=null});
$('selectedDriver').addEventListener('change',e=>{selected=+e.target.value;updateUI()});
$('trackSelect').addEventListener('change',e=>setTrack(e.target.value));
$('driverCount').addEventListener('change',e=>{prefs.driverCount=countDrivers(e.target.value);createRace();save()});
$('graphicsMode').addEventListener('change',e=>{prefs.graphicsMode=e.target.value;graphics.reset(-1,performance.now());save();updateUI()});
$('mapToggle').onchange=e=>{prefs.showMap=e.target.checked;applyMapVisibility();save();if(prefs.showMap)drawMap()};
$('labelsToggle').onchange=e=>{prefs.showLabels=e.target.checked;save()};
$('laps').addEventListener('change',e=>{prefs.laps=clamp(Math.floor(+e.target.value)||5,1,30);e.target.value=prefs.laps;race.laps=prefs.laps;save();updateUI()});
function startSession(which){
 if(['running','countdown','paused','intermission'].includes(race.state))return;
 race.laps=prefs.laps;race.qualLaps=prefs.qualLaps;if(which==='test'){rank=0;$('byRank').checked=false;race.openLap(selected)}else race.reset(which);accum=0;shownResults=false;graphics.reset(-1,performance.now());race.start();updateUI();
}
$('solo').onclick=()=>startSession('test');
$('startQual').onclick=()=>startSession('qual');
$('startRace').onclick=()=>startSession('race');
$('pauseBtn').onclick=()=>{if(race.state==='paused'){race.start();accum=0}else race.pause();updateUI()};
$('resetBtn').onclick=()=>{race.reset(race.mode==="test"?"race":race.mode);accum=0;shownResults=false;graphics.reset(-1,performance.now());updateUI()};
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
 let busy=['running','countdown','paused','intermission'].includes(race.state),order=race.standings(),leader=order[0],b=race.balls.find(x=>x.id===selected)||leader,best=Math.min(...race.balls.map(b=>b.best)),qual=race.mode==='qual';
 let status={ready:'PRÉ-LARGADA',countdown:'LARGADA',running:'EM PROVA',paused:'PAUSADO',intermission:'GRID DEFINIDO',finished:'FINALIZADA'}[race.state];
 $('statusText').textContent=status;$('statusDot').className='status-dot '+race.state;$('sessionText').textContent=qual?'CLASSIFICAÇÃO':'CORRIDA';$('lapText').textContent=Math.min((qual?race.qualLaps:race.laps),leader.laps+(race.state==='ready'||race.state==='finished'?0:1))+' / '+(qual?race.qualLaps:race.laps);$('clock').textContent=formatTime(race.time);
 $('activeCount').textContent=race.balls.filter(b=>!['retired','finished'].includes(b.status)).length+' / '+race.driverCount;$('bestTime').textContent=formatTime(best);
 $('trackSelect').disabled=busy;$('laps').disabled=busy;$('driverCount').disabled=busy;$('settingsBtn').disabled=busy;$('shuffle').disabled=busy;$('solo').disabled=busy;$('obstacles').disabled=busy;$('screenPlay').textContent=busy?(race.state==='paused'?'Retomar':'Pausar'):'Iniciar';$('startQual').disabled=busy;$('startRace').disabled=busy;$('pauseBtn').disabled=!busy;$('pauseBtn').textContent=race.state==='paused'?'▶ Retomar':'Ⅱ Pausar';
 $('startQual').textContent=prefs.autoRace?'Classificar + corrida':'Classificar';$('startRace').textContent=race.grid.length?'▶ Corrida (grid)':'▶ Iniciar corrida';$('liveText').textContent={running:'AO VIVO',paused:'PAUSA',ready:'PRÉ-LARGADA',countdown:'LARGADA',intermission:'GRID',finished:'FINAL'}[race.state];$('liveBadge').dataset.state=race.state;
 $('timingMetric').textContent=qual?'MELHOR':'DIF. ANT.';$('timingMode').textContent=qual?'TEMPO':'POSIÇÃO';$('gridStatus').textContent=race.grid.length?'Grid da classificação definido':qual?'Melhor volta define o grid':'Grid inicial por numeração';
 $('countdown').hidden=race.state!=='countdown';$('countdown').textContent=String(Math.max(1,Math.ceil(race.countdown)));
 if(!busy||prefs.graphicsMode==='panel')standingsTable(order);
 paintBall($('selectedBall'),b);$('selectedName').textContent=String(b.id).padStart(2,'0')+' · '+b.name;$('selectedSpeed').textContent=(b.status==='active'?Math.abs(b.v)*3.6:0).toFixed(1);
 if(!busy||prefs.graphicsMode==='panel'){
 $('telemetryName').textContent=b.name+' · Nº '+String(b.id).padStart(2,'0');$('driverStatus').textContent={active:track.at(b.s).lift?'ESTEIRA':Math.abs(b.x)>3.2?'ESCAPE':'EM PISTA',finished:'CONCLUÍDA',retired:'ABANDONO',waiting:'AGUARDANDO',grid:'GRID'}[b.status];$('lastLap').textContent=formatTime(b.last??Infinity);$('driverBest').textContent=formatTime(b.best);$('driverMass').textContent=b.mass.toFixed(1)+' g';$('driverSector').textContent='S'+(Math.floor(track.at(b.s).t*3)+1);$('driverGrip').textContent=Math.round(b.grip*100)+'%';$('driverDistance').textContent=Math.max(0,Math.floor(b.s))+' m';
 let log=$('eventLog');log.replaceChildren();if(!race.events.length){let li=document.createElement('li');li.className='muted';li.textContent='Aguardando a largada.';log.append(li)}else for(let event of race.events.slice(0,14)){let li=document.createElement('li'),time=document.createElement('time'),msg=document.createElement('span');time.textContent=formatTime(event.time);msg.textContent=event.message;msg.className=event.kind;li.append(time,msg);log.append(li)}
 }
 $('main').classList.toggle('tv-clean',busy&&prefs.graphicsMode!=='panel');
 $('tvLap').textContent=race.state==='intermission'?'GRID DE LARGADA':qual?'CLASSIF. '+Math.min(race.qualLaps,leader.laps+1)+'/'+race.qualLaps:race.state==='ready'?'PRÉ-LARGADA':'VOLTA '+Math.min(race.laps,leader.laps+1)+'/'+race.laps;
 $('tvClock').textContent=formatTime(race.time);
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
 renderGraphics(order,b,performance.now());
 if(race.state==='finished'&&!shownResults){shownResults=true;showResults();}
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
 $('resultSub').textContent=qual?'GRID DE LARGADA':'RESULTADO OFICIAL';$('resultTitle').textContent=qual?'Classificação concluída':'Bandeirada final';
 for(let [i,b] of order.filter(b=>b.status==='finished').slice(0,3).entries()){let card=document.createElement('div'),ball=document.createElement('span'),name=document.createElement('b'),sub=document.createElement('small');ball.className='driver-ball';paintBall(ball,b);name.textContent=(i+1)+'º · '+b.name;sub.textContent=formatTime(qual||solo?b.best:b.finish);card.append(ball,name,sub);podium.append(card)}
 for(let [i,b] of order.entries()){let tr=document.createElement('tr');td(tr,i+1);td(tr,driverCell(b));td(tr,formatTime(b.best));td(tr,b.status==='retired'?'DNF':solo?formatTime(b.best):qual?'Grid '+(i+1):formatTime(b.finish));rows.append(tr)}
 $('resultAction').textContent=qual?'Iniciar corrida com este grid':'Fechar resultado';if(solo){$('resultTitle').textContent='Teste de volta';$('resultSub').textContent=track.config.name} $('results').showModal();
}
$('results').addEventListener('close',()=>{if(race.mode==='test')$('resetBtn').click()});
$('closeResults').onclick=()=>$('results').close();$('resultAction').onclick=()=>{$('results').close();if(race.mode==='qual')startSession('race')};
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
function applyForm(p){formBase=p;$('configCount').value=p.driverCount;$('qualLaps').value=p.qualLaps;$('seed').value=p.seed;$('retireToggle').checked=p.retire;$('autoRace').checked=p.autoRace;$('wallRestitution').value=Math.round(p.wallRestitution*100);$('ballRestitution').value=Math.round(p.ballRestitution*100);$('wallFriction').value=Math.round(p.wallFriction*100);$('basePace').value=p.basePace;fillDriverConfig(p.drivers)}
function formSettings(){let drivers=Array.from($('driverConfig').rows).map((tr,i)=>{const name=tr.querySelector('input[type=text]'),[mass,grip]=tr.querySelectorAll('input[type=number]');
 const [color,...colors]=tr.querySelectorAll('input[type=color]:not([hidden])');
 return{id:i+1,extra:colors.map(el=>el.value),name:name.value,color:color.value,mass:+mass.value,grip:+grip.value/100}});return settingsFrom({...prefs,...formBase,qualLaps:$('qualLaps').value,seed:$('seed').value,retire:$('retireToggle').checked,driverCount:$('configCount').value,autoRace:$('autoRace').checked,wallRestitution:+$('wallRestitution').value/100,ballRestitution:+$('ballRestitution').value/100,wallFriction:+$('wallFriction').value/100,basePace:$('basePace').value,drivers})}
$('settingsBtn').onclick=()=>{applyForm(prefs);$('settingsNote').textContent='As alterações serão aplicadas a uma nova sessão e invalidarão o grid anterior.';$('settings').showModal()};
$('closeSettings').onclick=()=>$('settings').close();$('defaultsBtn').onclick=()=>applyForm(settingsFrom({...prefs,drivers:defaultDrivers(),qualLaps:2,seed:2026,retire:true,autoRace:true,wallRestitution:.64,ballRestitution:.72,wallFriction:.18,basePace:1.65}));
$('randomizeBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let draft=formSettings(),seed=Math.floor(Math.random()*2147483646)+1;draft.drivers=randomizeDrivers(draft.drivers,seed,draft.driverCount,{colors:$('randomColors').checked});draft.seed=seed;applyForm(draft);$('settingsNote').textContent='Esferas ativas e obstáculos sorteados. Salve para aplicar.'};
$('settingsForm').onsubmit=e=>{e.preventDefault();prefs=formSettings();let saved=save();if(track.config.id!==prefs.track||track.layoutSeed!==prefs.seed||track.obstacles.length!==prefs.obstacles){track=makeTrack(TRACKS.find(t=>t.id===prefs.track),prefs.seed,prefs.obstacles);manual=-1;renderer?.setTrack(track)}createRace();$('settings').close();toast(saved?'Configurações salvas neste navegador.':'Configurações aplicadas; armazenamento indisponível.')};
$('exportBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let blob=new Blob([JSON.stringify({version:3,...formSettings()},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='arena-marble-config.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('importFile').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{if(file.size>100000)throw Error('Arquivo muito grande.');let raw=JSON.parse(await file.text());if(!Array.isArray(raw.drivers)||raw.drivers.length<1||raw.drivers.length>MAX_DRIVERS)throw Error('Esperadas de 1 a 22 esferas.');if(raw.driverCount===undefined&&raw.drivers.length<MAX_DRIVERS)raw.driverCount=raw.drivers.length;let p=settingsFrom(raw);applyForm(p);$('settingsNote').textContent='Configuração importada. Clique em Salvar para aplicar pista, regulamento e esferas.'}catch(err){$('settingsNote').textContent='Não foi possível importar: '+err.message}finally{e.target.value=''}};
function drawMap(){
 if(!prefs.showMap)return;
 const cv=$('map'),w=240,h=168;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const ctx=cv.getContext('2d');
 if(mapCache?.track!==track){
  const samples=track.samples,minX=Math.min(...samples.map(p=>p.x)),maxX=Math.max(...samples.map(p=>p.x)),minZ=Math.min(...samples.map(p=>p.z)),maxZ=Math.max(...samples.map(p=>p.z));
  const scale=Math.min((w-24)/(maxX-minX),(h-24)/(maxZ-minZ)),x=p=>w/2+(p.x-(minX+maxX)/2)*scale,y=p=>h/2+(p.z-(minZ+maxZ)/2)*scale;
  const bg=document.createElement('canvas');bg.width=w;bg.height=h;const g=bg.getContext('2d');g.beginPath();samples.forEach((p,i)=>i?g.lineTo(x(p),y(p)):g.moveTo(x(p),y(p)));g.closePath();g.strokeStyle='#d9e5ee';g.lineWidth=8;g.lineJoin='round';g.stroke();g.strokeStyle='#526477';g.lineWidth=4;g.stroke();
  for(let i=0;i<samples.length;i+=3){let p=samples[i];if(p.lift){g.fillStyle='#ffcf62';g.fillRect(x(p)-1,y(p)-1,2,2)}}
  for(const o of track.obstacles)if(o.type==='fork'){
   const fork=track.at(o.s);g.fillStyle='#35dfb2';g.fillRect(x(fork)-3,y(fork)-3,6,6);
  }
  const p=track.at(0);g.fillStyle='#fff';g.fillRect(x(p)-3.5,y(p)-3.5,7,7);mapCache={track,bg,x,y};
 }
 ctx.clearRect(0,0,w,h);ctx.drawImage(mapCache.bg,0,0);
 const {x,y}=mapCache,leader=race.standings()[0],active=race.balls.filter(b=>!['waiting','retired','finished'].includes(b.status));
 // Mapa considera a posição lateral real, com líder e esfera escolhida destacados.
 const ordered=active.sort((a,b)=>Number(a.id===selected||a.id===leader.id)-Number(b.id===selected||b.id===leader.id));
 for(let b of ordered){const world=track.point(b.s,b.x),p={x:world[0],z:world[2]},chosen=b.id===selected,first=b.id===leader.id;
  ctx.beginPath();ctx.arc(x(p),y(p),chosen||first?5:3.5,0,Math.PI*2);ctx.fillStyle=b.color;ctx.fill();
  if(chosen||first){ctx.strokeStyle=first?'#f9de80':'#fff';ctx.lineWidth=2;ctx.stroke()}
 }
}
// Suspensão de aba não causa saltos de cronômetro. Frames lentos recuperam passos no acumulador.
document.addEventListener('visibilitychange',()=>{last=performance.now();accum=0});
function frame(now){
 const real=Math.max(0,Math.min((now-last)/1000,.5));last=now;
 if(!document.hidden)accum=advancePlayback(race,real,Number($('speed').value),prefs.basePace,accum);
 if(renderer){
  let caption=renderer.render(race,mode,selected,manual,real,prefs.showLabels),el=$('cameraCaption');
  if(el.textContent!==caption)el.textContent=caption;
  const plan=mode==='broadcast'?renderer.tvPlan:null;
  const kind=plan?.kind||mode,focus=plan?.ids.join(',')||'',positions=plan?.positions.join(',')||'';
  if(el.dataset.kind!==kind)el.dataset.kind=kind;
  if(el.dataset.focus!==focus)el.dataset.focus=focus;
  if(el.dataset.positions!==positions)el.dataset.positions=positions;
 }
 if(now-lastUI>200){updateUI();lastUI=now}
 if(prefs.showMap&&now-lastMap>140){drawMap();lastMap=now}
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
 canReload:()=>!document.hidden&&race.state==='ready'&&!race.grid.length&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,select,textarea'),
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
