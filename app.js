import {MEGA,CHAOS_ZONES,MODULES,EVENTS,challengeSettings} from './physics.js';
import {BELT_STYLES,BELT_DEFAULT,beltPreference,beltStyle} from './belts.js';
import {RaceAudio,audioSettings,AUDIO_DEFAULTS} from './audio.js';
import {mountStudio} from './studio-host.js';
import {POWERS,battleSettings} from './battle.js';
import {TRACKS,ALL_TRACKS,GP_TRACKS,makeTrack,Race,defaultDrivers,sanitizeDrivers,randomizeDrivers,countDrivers,formatTime,formatGap,STEP,MAX_DRIVERS,PIECE_SPANS,combatLaps,COMPETITION_LEVELS,competitionRules,OBSTACLE_TYPES,obstacleMix,resizeObstacleMix} from './physics.js';
import {graphicSettings,Renderer,AERIAL_ZOOM_MIN,AERIAL_ZOOM_MAX} from './renderer.js';
import {BroadcastGraphics,ReplayWipe,lapClockState,sectorComparison,arrivalWindow,SubjectDirector,automaticSubjectMode} from './broadcast.js';
import {advancePlayback,sanitizePace} from './playback.js';
import {createUpdateController} from './updates.js';
import {RaceFilm} from './full-replay.js';
import {ReplayDirector} from './replay.js';
import {RegularPassageEditorial} from './studio-timing.js';
import {trackForBall} from './routes.js';
import {VIADUCT,CROSSROADS,SPEEDWAYS,generateCircuitFromSketch,validateCircuit,draftConfig,defaultFeatures,worldPoints,ELEMENTS,EDITOR_LIMITS,inspectFeatures,suggestPlacement,autoPieces} from './circuits.js';
import {ADVENTURE_ID,generateAdventure,nextAdventureSeed} from './adventure.js';
import {GP_METADATA,trackGroups,trackLabel,directionLabel} from './grand-prix.js';
import {DEFAULT_POINTS,MAX_ROUNDS,parsePoints,makeSeason,summarizeRace,scoreRound,seasonStandings,emptyArchive,archiveResult,refreshPendingGPLayouts} from './championship.js';
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), STORAGE='arena-marble-racing-v1';
const CUSTOM_KEY='arena-marble-tracks-v1',ARCHIVE_KEY='arena-marble-archive-v1';
function readJSON(key,fallback){try{const x=JSON.parse(localStorage.getItem(key)||'null');return x??fallback}catch{return fallback}}
function writeJSON(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
let customTracks=[];
for(const config of (Array.isArray(readJSON(CUSTOM_KEY,[]))?readJSON(CUSTOM_KEY,[]):[]).slice(0,16)){
 try{if(/^custom-/.test(config?.id))customTracks.push({...validateCircuit(config,{id:config.id,obstacles:0}).config,randomObstacles:config.randomObstacles})}catch{}
}
const catalog=()=>[...ALL_TRACKS,VIADUCT,CROSSROADS,...SPEEDWAYS,...customTracks];
let archive=readJSON(ARCHIVE_KEY,emptyArchive());
if(!archive||!Array.isArray(archive.history)||!Array.isArray(archive.records)||!Array.isArray(archive.previous))archive=emptyArchive();
const persistArchive=()=>writeJSON(ARCHIVE_KEY,archive);
if(refreshPendingGPLayouts(archive.season,GP_TRACKS))persistArchive();
const replay=new ReplayDirector(),passageEditorial=new RegularPassageEditorial();
replay.film=new RaceFilm();
const COMPETITION_LABELS={arcade:'Arcade',competitive:'Competitivo',extreme:'Simulação extrema',custom:'Personalizado'};
const COMPETITION_HELP={
 arcade:'Prioriza corridas completas: assistência automática ligada e abandonos por saída de pista desativados.',
 competitive:'Colisões e saídas graves são possíveis. Curvas e áreas de escape são mais tolerantes; as peças aleatórias priorizam passagem livre. Recuperação mecânica leve só após 7,5 s sem progresso.',
 extreme:'Sem assistência nem empurrões automáticos. Impactos, quedas e imobilizações podem provocar abandonos em massa.',
 custom:'Ajuste individualmente assistência, abandonos e risco de saída de pista. Usa o motor sem calibração competitiva.'
};
function readPrefs(){try{return JSON.parse(localStorage.getItem(STORAGE)||'{}')}catch{return {}}}
function settingsFrom(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const obstacles=Number.isInteger(raw.obstacles)?clamp(raw.obstacles,0,25):8;
 return {graphics:graphicSettings(raw.graphics),audio:audioSettings(raw.audio),beltStyle:beltPreference(raw.beltStyle),obstacles,obstacleMix:resizeObstacleMix(raw.obstacleMix,obstacles),battle:battleSettings(raw.battle),track:catalog().some(t=>t.id===raw.track)?raw.track:TRACKS[0].id,advanced:raw.advanced!==false,flags:raw.flags!==false,replays:raw.replays!==false,laps:clamp(Math.floor(+raw.laps)||5,1,30),qualLaps:clamp(Math.floor(+raw.qualLaps)||2,1,5),seed:clamp(Math.floor(+raw.seed)||2026,1,2147483647),...competitionRules(raw),finishGrace:clamp(Math.round(Number(raw.finishGrace)||45),15,120),raceFormat:raw.raceFormat==='combat'?'combat':'classic',driverCount:Math.max(raw.raceFormat==='combat'?2:1,countDrivers(raw.driverCount)),autoRace:raw.autoRace!==false,wallRestitution:clamp(Number(raw.wallRestitution)||.64,.15,.95),ballRestitution:clamp(Number(raw.ballRestitution)||.72,.15,.95),wallFriction:clamp(Number(raw.wallFriction)||.18,.03,.6),graphicsMode:['auto','clean','panel'].includes(raw.graphicsMode)?raw.graphicsMode:'auto',basePace:sanitizePace(raw.basePace),showMap:raw.showMap!==false,showLabels:raw.showLabels===true,drivers:sanitizeDrivers(raw.drivers)};
}
const ADVENTURE_KEY='arena-marble-adventure-seed-v1';
let previousAdventure=readJSON(ADVENTURE_KEY,null);
function freshAdventure(p){
 const seed=nextAdventureSeed(previousAdventure);
 const next=generateAdventure(seed,{chaos:Math.min(4,p.obstacleMix.challenge?.level||readJSON('marble-vale-chaos-v1',2)),obstacles:p.obstacles,advanced:p.advanced,level:p.competitionLevel,mix:p.obstacleMix});
 previousAdventure=seed;writeJSON(ADVENTURE_KEY,seed);return next;
}
function buildSelected(id,p,current=null,fresh=false,config=catalog().find(t=>t.id===id)){
 if(id===ADVENTURE_ID){
  if(fresh||current?.config.id!==id||!current.config.adventureSeed)return freshAdventure(p);
  return makeTrack(current.config,current.layoutSeed,p.obstacles,p.advanced,p.competitionLevel,p.obstacleMix);
 }
 return makeTrack(config,p.seed,p.obstacles,p.advanced,p.competitionLevel,p.obstacleMix)
}
let prefs=settingsFrom(readPrefs()),track;
try{track=buildSelected(prefs.track,prefs)}
catch{prefs.track=TRACKS[0].id;track=makeTrack(TRACKS[0],prefs.seed,prefs.obstacles,prefs.advanced,prefs.competitionLevel,prefs.obstacleMix)}
let race=new Race(track,prefs.drivers,prefs),renderer=null,mode='broadcast',selected=1,manual=-1,accum=0,last=performance.now(),lastUI=0,lastMap=0,shownResults=false,toastTimer,formBase=null;
let beltRace=null,beltSerial=-1,randomBelt=BELT_DEFAULT;
function activeBeltStyle(){
 if(prefs.beltStyle!=='random')return beltStyle(prefs.beltStyle);
 if(beltRace!==race||beltSerial!==race.serial){
  beltRace=race;beltSerial=race.serial;const keys=Object.keys(BELT_STYLES);
  // Visual-only randomness, never the seeded simulation RNG.
  randomBelt=keys[Math.floor(Math.random()*keys.length)];
 }
 return randomBelt;
}
const subjectDirector=new SubjectDirector();
let lastPowerHud='',rank=0,incidentSignature='',resultReplay=false,finishAt=0;
let filmPlayer=null;
let reviewOpen=false,reviewList=[],reviewIndex=-1,reviewEndedAt=0;
let aerialZoom=1,onboardRear=false,aerialDragEnabled=true,aerialDrag=null;const wipe=new ReplayWipe(),reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
$('shuffle').onclick=()=>{
 const previous=prefs.seed;prefs.seed=1+Math.floor(Math.random()*2147483646);
 if(setTrack(prefs.track,true))toast(track.obstacles.length+' obstáculos · Semente '+track.layoutSeed);else prefs.seed=previous
};
function holdSelected(){
 if(!automaticSubjectMode(mode))return;
 rank=0;$('byRank').checked=false;if(mode==='fixed'){manual=-1;$('fixedCam').value=-1}
 subjectDirector.select(race,mode,selected);
}
$('byRank').onchange=()=>{rank=$('byRank').checked?race.standings().findIndex(b=>b.id===selected)+1:0};
$('picks').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;
 const i=Number(btn.dataset.index);
 rank=$('byRank').checked?i+1:0;selected=race.standings()[i].id;
 if(mode==='broadcast')buttonMode('chase');
 holdSelected();updateUI()
};
function paintBall(el,b){
 el.style.setProperty('--ball',b.color);
 el.style.setProperty('--paint',[b.color,...(b.extra||[]),...(b.extra?.length?[]:[b.color])].join(','));
}
function updatePicks(order){

 if(rank>order.length)rank=1;
 if(rank)selected=order[rank-1].id;
 $('selectedDriver').value=selected;
 paintPicks($('picks'),order,selected);
}
function paintPicks(list,order,focus){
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
  btn.setAttribute('aria-pressed',b.id===focus)
 })
}
const graphics=new BroadcastGraphics();let mapCache=null;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(prefs));return true}catch{return false}}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800)}
const addOption=(el,value,label)=>{let option=document.createElement('option');option.value=value;option.textContent=label;el.append(option)};
function groupedTracks(select,tracks=catalog(),allLabel=''){
 select.replaceChildren();if(allLabel)addOption(select,'',allLabel);
 for(const g of trackGroups(tracks)){if(!g.tracks.length)continue;const group=document.createElement('optgroup');group.label=g.label;group.dataset.group=g.id;
  for(const c of g.tracks)addOption(group,c.id,trackLabel(c));
  select.append(group)
 }
}
function refreshTrackOptions(){const select=$('trackSelect');groupedTracks(select);select.value=prefs.track}
refreshTrackOptions();
for(let n=1;n<=MAX_DRIVERS;n++){addOption($('driverCount'),n,n);addOption($('configCount'),n,n)}
$('obstacles').onchange=e=>{
 const previous=prefs;prefs=settingsFrom({...prefs,obstacles:clamp(Math.round(Number(e.target.value)||0),0,25)});
 if(!setTrack(prefs.track)){prefs=previous;updateOptions()}
};
function updateOptions(){
 $('obstacles').value=prefs.obstacles;$('powerRowsQuick').value=prefs.battle.rows;$('powerRowsLabel').hidden=!prefs.battle.enabled;$('shufflePowers').hidden=!prefs.battle.enabled;$('battleQuick').value=prefs.battle.enabled?'battle':'classic';
 $('trackSelect').value=prefs.track;$('competitionQuick').value=prefs.competitionLevel;$('raceFormat').value=prefs.raceFormat;$('laps').value=prefs.raceFormat==='combat'?combatLaps(prefs.driverCount):prefs.laps;$('driverCount').value=prefs.driverCount;$('graphicsMode').value=prefs.graphicsMode;$('mapToggle').checked=prefs.showMap;$('labelsToggle').checked=prefs.showLabels;applyMapVisibility();if(selected>prefs.driverCount)selected=1;
 $('selectedDriver').replaceChildren();for(let d of prefs.drivers.slice(0,prefs.driverCount))addOption($('selectedDriver'),d.id,String(d.id).padStart(2,'0')+' · '+d.name);$('selectedDriver').value=selected;
 $('fixedCam').replaceChildren();addOption($('fixedCam'),-1,'Automática · passagem');track.cameraStations.forEach((c,i)=>addOption($('fixedCam'),i,c.name));$('fixedCam').value=manual;
 const counts=track.obstacles.reduce((m,o)=>{m[o.type]=(m[o.type]||0)+1;return m},{});
 $('courseInfo').textContent=track.obstacles.length?
  Object.entries({boost:'rampas aceleradoras',brake:'rampas desaceleradoras',pin:'pinos fixos',moving:'móveis',deflector:'defletores',fork:'bifurcações',jump:'rampas de salto',rotor:'giradores',gate:'portões',chicane:'chicanes',bumpers:'duplas elásticas',sweeper:'braços oscilantes'}).filter(([k])=>counts[k]).map(([k,label])=>counts[k]+' '+label).join(' · '):'Pista livre';
 if(track.speedZones?.length)$('courseInfo').textContent=track.speedZones.length+' rampas longas de aceleração · '+Math.round(track.speedZones.reduce((n,[a,b])=>n+b-a,0))+' m · '+(track.obstacles.length?$('courseInfo').textContent:'sem obstáculos');
 $('routeKey').hidden=!track.obstacles.length&&!track.routes?.length;$('shortcutKey').hidden=!track.routes?.length;
 $('obstacleTypesBtn').textContent='Obstáculos e desafios'+(track.sections.length?' · '+track.sections.length+' setores':'');
 $('trackName').textContent=track.config.name;const gp=GP_METADATA[track.config.id];$('trackFlag').hidden=!gp;$('trackFlag').textContent=gp?.flag||'';$('trackMeta').textContent=track.config.tag+' · '+Math.round(track.length)+' m · '+(track.belts.length+' '+(track.belts.length===1?'esteira mecânica':'esteiras mecânicas'))+' · '+prefs.driverCount+' esferas · '+track.obstacles.length+' obstáculos'+(track.placedRandomCount<track.randomCount?' ('+track.placedRandomCount+' de '+track.randomCount+' aleatórios solicitados; limite seguro)':'')+(track.obstacles.some(o=>o.manual)?' ('+track.obstacles.filter(o=>o.manual).length+' fixados no editor)':'');if(track.config.adventureSeed){$('trackMeta').textContent+=' · Traçado '+track.config.adventureSeed+' · '+track.routes.length+' caminhos alternativos';$('courseInfo').textContent+=' · '+track.routes.filter(r=>r.feature.style==='chute').length+' tobogã(s) · '+track.routes.filter(r=>r.feature.style==='boost').length+' ramal(is) acelerado(s)'}$('entryCount').textContent=prefs.driverCount+' inscrições';if(race.battle)$('trackMeta').textContent+=' · '+race.battle.capsules.length/3+' pontos de poder'+(race.battle.capsules.length/3<prefs.battle.rows&&prefs.battle.automatic?' (limite seguro)':'');
}
function applyMapVisibility(){$('miniMap').hidden=!prefs.showMap;$('transmissionFooter').classList.toggle('map-off',!prefs.showMap)}
function createRace(keepGrid=false){subjectDirector.reset();stopAerialDrag();if(reviewOpen)closeHighlights(false);setReplayPanel();incidentSignature='';resultReplay=false;let grid=keepGrid?race.grid:[];race=new Race(track,prefs.drivers,prefs);race.grid=grid;race.reset('race');replay.reset(race);accum=0;shownResults=false;finishAt=0;graphics.reset(-1,performance.now());updateOptions();updateUI();}
function setTrack(id,fresh=false){
 let next;
 try{next=buildSelected(id,prefs,track,fresh)}
 catch(e){$('trackSelect').value=prefs.track;toast('Não foi possível montar este traçado com os obstáculos atuais.');return false}
 prefs.track=id;track=next;manual=-1;renderer?.setTrack(track);createRace();save();return true
}
try{renderer=new Renderer($('scene'),$('labels'));renderer.monitor=readJSON('marble-fps',false);renderer.setTrack(track)}catch(e){$('renderError').textContent='Renderização 3D indisponível: '+e.message+'. A classificação ainda pode ser simulada.';$('renderError').hidden=false;console.error(e)}
updateOptions();
function buttonMode(next){if(reviewOpen)return;replay.stop();if(next!==mode){subjectDirector.reset();stopAerialDrag();renderer?.resetAerialPan()}mode=next;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));$('fixedCam').disabled=mode!=='fixed';if(renderer)renderer.eye=null;updateCameraTools()}
buttonMode(mode);
$('cameraButtons').addEventListener('click',e=>{let b=e.target.closest('button[data-mode]');if(b)buttonMode(b.dataset.mode)});
$('fixedCam').addEventListener('change',e=>{manual=+e.target.value;subjectDirector.reset();if(renderer)renderer.eye=null});
$('selectedDriver').addEventListener('change',e=>{selected=+e.target.value;holdSelected();updateUI()});
function chooseTrack(id){
 const previous=prefs,config=catalog().find(t=>t.id===id);
 if(!config)return false;
 if((config.id.startsWith('custom-')||config.speedway)&&Number.isInteger(config.randomObstacles))prefs=settingsFrom({...prefs,obstacles:config.randomObstacles});
 if(!setTrack(id,true)){prefs=previous;updateOptions();return false}return true;
}
$('trackSelect').addEventListener('change',e=>chooseTrack(e.target.value));
$('competitionQuick').onchange=e=>{
 const previous=prefs;prefs=settingsFrom({...prefs,competitionLevel:e.target.value});
 if(!setTrack(prefs.track)){prefs=previous;updateOptions();return}
 toast('Nível '+COMPETITION_LABELS[prefs.competitionLevel]+' aplicado.');
};
// Galeria leve com a planta da pista calculada pelo mesmo motor do jogo.
const catalogPreviews=new WeakMap();let catalogGroup='all';
const normalizeQuery=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
function trackPreview(c){
 if(catalogPreviews.has(c))return catalogPreviews.get(c);
 const t=makeTrack(c,0,0,true),samples=t.samples.filter((p,i)=>i%Math.max(1,Math.ceil(t.samples.length/850))===0);
 const bounds=[...samples,...(t.routes||[]).flatMap(r=>r.points)].reduce((b,p)=>[Math.min(b[0],p.x),Math.max(b[1],p.x),Math.min(b[2],p.z),Math.max(b[3],p.z)],[Infinity,-Infinity,Infinity,-Infinity]);
 const scale=Math.min(206/Math.max(1,bounds[1]-bounds[0]),91/Math.max(1,bounds[3]-bounds[2]));
 const points=samples.map(p=>[110+(p.x-(bounds[0]+bounds[1])/2)*scale,55+(p.z-(bounds[2]+bounds[3])/2)*scale]);
 const start=t.at(0),arrow=t.at(t.length*.035);
 const result={points,speedZones:t.speedZones.map(([a,b])=>{const n=Math.ceil((b-a)/3);return Array.from({length:n+1},(_,i)=>{const p=t.at(a+(b-a)*i/n);return [110+(p.x-(bounds[0]+bounds[1])/2)*scale,55+(p.z-(bounds[2]+bounds[3])/2)*scale]})}),routes:(t.routes||[]).map(r=>({delta:r.delta,points:r.points.map(p=>[110+(p.x-(bounds[0]+bounds[1])/2)*scale,55+(p.z-(bounds[2]+bounds[3])/2)*scale])})),length:Math.round(t.length),tunnel:t.tunnels.length>0,start:[points[0][0],points[0][1],start.tx,start.tz],arrow:[110+(arrow.x-(bounds[0]+bounds[1])/2)*scale,55+(arrow.z-(bounds[2]+bounds[3])/2)*scale,arrow.tx,arrow.tz]};catalogPreviews.set(c,result);return result;
}
// Bandeirada e seta usam a tangente real do motor; nunca uma direção estimada pela imagem.
function courseMarker(ctx,x,y,tx,tz,arrow=false){
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(tz,tx));
 if(arrow){ctx.fillStyle='#35dfb2';ctx.strokeStyle='#0c1725';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(-4,-4.2);ctx.lineTo(-1,0);ctx.lineTo(-4,4.2);ctx.closePath();ctx.stroke();ctx.fill()}
 else {for(let col=0;col<2;col++)for(let row=0;row<4;row++){ctx.fillStyle=(col+row)%2?'#152338':'#fff';ctx.fillRect(-2+col*2,-4+row*2,2,2)}}
 ctx.restore()
}
function previewCanvas(c,data){
 const el=document.createElement('canvas');el.width=440;el.height=220;el.setAttribute('aria-hidden','true');const ctx=el.getContext('2d');
 if(!ctx||!data)return el;ctx.scale(2,2);ctx.beginPath();data.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.lineJoin='round';ctx.lineCap='round';
 ctx.strokeStyle='#43596a';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#d8e6ed';ctx.lineWidth=2.5;ctx.stroke();
 for(const zone of data.speedZones||[]){ctx.beginPath();zone.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle='#35dfb2';ctx.lineWidth=2.5;ctx.stroke()}
 for(const r of data.routes||[]){ctx.beginPath();r.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=r.delta<0?'#35dfb2':'#ffc35f';ctx.lineWidth=1.8;ctx.stroke()}
 courseMarker(ctx,...data.start);courseMarker(ctx,...data.arrow,true);return el;
}
function renderTrackCatalog(){
 const root=$('catalogGroups'),query=normalizeQuery($('catalogSearch').value),groups=trackGroups(catalog());root.replaceChildren();let total=0;
 for(const g of groups){
  if(catalogGroup!=='all'&&g.id!==catalogGroup)continue;
  const items=g.tracks.filter(c=>{const m=GP_METADATA[c.id];return normalizeQuery([c.name,c.id,c.tag,m?.country,m?.grandPrix,m?.aliases].filter(Boolean).join(' ')).includes(query)});
  if(!items.length)continue;
  total+=items.length;const section=document.createElement('section'),title=document.createElement('h3'),grid=document.createElement('div');section.className='catalog-section';title.textContent=g.label+' ('+items.length+')';grid.className='catalog-grid';
  for(const c of items){
   const m=GP_METADATA[c.id],btn=document.createElement('button');btn.type='button';btn.className='catalog-card';btn.dataset.track=c.id;if(c.direction)btn.dataset.direction=c.direction;btn.setAttribute('aria-pressed',c.id===track.config.id);
   let data;try{data=trackPreview(c)}catch{}
   const head=document.createElement('span'),flag=document.createElement('span'),label=document.createElement('strong'),detail=document.createElement('small');
   head.className='catalog-card-head';flag.className='catalog-flag';flag.textContent=m?.flag||'◈';flag.setAttribute('aria-hidden','true');label.textContent=c.name;head.append(flag,label);
   detail.textContent=(m?String(m.round).padStart(2,'0')+' · '+m.country:c.id.startsWith('custom-')?'Personalizado':c.speedway?'Peralte '+c.speedway.bankDegrees+'°':'Arena original')+(data?' · '+data.length+' m':'')+(m&&directionLabel(c)?' · '+directionLabel(c)+' · '+c.turns.length+' curvas':'');
   btn.append(head,previewCanvas(c,data),detail);btn.onclick=()=>{if(chooseTrack(c.id))$('trackCatalog').close();else $('catalogStatus').textContent='Não foi possível carregar esta pista com a configuração atual.'};grid.append(btn)
  }
  section.append(title,grid);root.append(section)
 }
 $('catalogStatus').textContent=total?total+' circuito'+(total===1?'':'s')+' encontrado'+(total===1?'':'s'):'Nenhum circuito nesta categoria ou busca.';
}
$('trackCatalogBtn').onclick=()=>{catalogGroup='all';$('catalogSearch').value='';for(const b of $('catalogTabs').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.group==='all');renderTrackCatalog();$('trackCatalog').showModal()};
$('closeTrackCatalog').onclick=()=>$('trackCatalog').close();$('catalogSearch').oninput=renderTrackCatalog;
$('catalogTabs').onclick=e=>{const b=e.target.closest('button[data-group]');if(!b)return;catalogGroup=b.dataset.group;for(const tab of $('catalogTabs').querySelectorAll('button'))tab.setAttribute('aria-pressed',tab===b);renderTrackCatalog()};
$('driverCount').addEventListener('change',e=>{prefs.driverCount=Math.max(prefs.raceFormat==='combat'?2:1,countDrivers(e.target.value));createRace();save()});
$('graphicsMode').addEventListener('change',e=>{prefs.graphicsMode=e.target.value;graphics.reset(-1,performance.now());save();updateUI()});
$('mapToggle').onchange=e=>{prefs.showMap=e.target.checked;applyMapVisibility();save();if(prefs.showMap)drawMap()};
$('labelsToggle').onchange=e=>{prefs.showLabels=e.target.checked;save()};
function applyPowerLayout(changes){
 prefs.battle=battleSettings({...prefs.battle,...changes});createRace();save();
 if(race.battle){const count=race.battle.capsules.length/3;toast(count+' pontos de coleta'+(prefs.battle.automatic&&count<prefs.battle.rows?' de '+prefs.battle.rows+' solicitados · limite seguro':''))}
}
$('powerRowsQuick').onchange=e=>applyPowerLayout({rows:Math.round(Number(e.target.value)||0),automatic:true});
$('shufflePowers').onclick=()=>applyPowerLayout({distribution:'random',layoutSeed:1+Math.floor(Math.random()*2147483645),automatic:true});
$('battleQuick').onchange=e=>{prefs.battle=battleSettings({...prefs.battle,enabled:e.target.value==='battle'});createRace();save();toast(prefs.battle.enabled?'Marble Battle ativado · '+race.battle.capsules.length/3+' pontos de coleta':'Marble Classic ativado')};
$('raceFormat').onchange=e=>{prefs.raceFormat=e.target.value;if(prefs.raceFormat==='combat'){prefs.driverCount=Math.max(2,prefs.driverCount)}createRace();save();if(prefs.raceFormat==='combat')toast('Combate: '+combatLaps(prefs.driverCount)+' voltas · eliminação na chegada da penúltima')};
$('laps').addEventListener('change',e=>{if(prefs.raceFormat==='combat'){e.target.value=combatLaps(prefs.driverCount);return}prefs.laps=clamp(Math.floor(+e.target.value)||5,1,30);e.target.value=prefs.laps;race.laps=prefs.laps;save();updateUI()});
function canStartSession(){return !filmPlayer&&!reviewOpen&&!replay.playing&&['ready','finished'].includes(race.state)}
function startSession(which){
 if(!canStartSession())return false;
 // The qualifying grid belongs to this exact geometry; independent races
 // after a finish receive a new adventure, never each lap or TV refresh.
 if(track.config.id===ADVENTURE_ID&&race.state==='finished'&&!(race.mode==='qual'&&which==='race'&&race.grid.length)&&!race.roundToken){
  if(!setTrack(ADVENTURE_ID,true))return false;
 }
 setReplayPanel();incidentSignature='';resultReplay=false;race.laps=prefs.raceFormat==='combat'?combatLaps(prefs.driverCount):prefs.laps;race.qualLaps=prefs.qualLaps;if(which==='test'){rank=0;$('byRank').checked=false;race.openLap(selected)}else race.reset(which);replay.reset(race);accum=0;shownResults=false;finishAt=0;graphics.reset(-1,performance.now());race.start();updateUI();return true;
}
$('solo').onclick=()=>startSession('test');
$('startQual').onclick=()=>startSession('qual');
$('startRace').onclick=()=>startSession('race');
$('pauseBtn').onclick=()=>{replay.stop();if(race.state==='paused'){race.start();accum=0}else race.pause();updateUI()};
$('resetBtn').onclick=()=>{if(reviewOpen)return;setReplayPanel();incidentSignature='';resultReplay=false;if(race.roundToken){delete race.roundToken;toast('Etapa interrompida. Reinicie pelo campeonato.')}if(track.config.id===ADVENTURE_ID){setTrack(ADVENTURE_ID,true);return}replay.reset();race.reset(race.mode==="test"?"race":race.mode);accum=0;shownResults=false;finishAt=0;graphics.reset(-1,performance.now());updateUI()};
$('skipReplay').onclick=()=>{replay.stop();accum=0;updateUI()};
let flagSignature='',librarySignature='';
function panelOpen(){return !$('flagPanel').hidden||!$('replayLibrary').hidden||!$('lapHistoryPanel').hidden}
function setReplayPanel(which='none'){
 if(reviewOpen&&which!=='none')return;
 $('flagPanel').hidden=which!=='flags';$('replayLibrary').hidden=which!=='replays';$('lapHistoryPanel').hidden=which!=='laps';$('tvLapClockButton').setAttribute('aria-expanded',String(which==='laps'));
 $('yellowFlagsBtn').setAttribute('aria-expanded',String(which==='flags'));
 $('sectorFlag').setAttribute('aria-expanded',String(which==='flags'));
 $('lastReplay').setAttribute('aria-expanded',String(which==='replays'));
 if(which==='flags'){flagSignature='';renderFlags()}
 if(which==='replays'){librarySignature='';renderReplayLibrary()}
 if(which==='laps')renderLapHistory(timingSubject());
 // Em tela cheia, apenas um painel inferior pode estar expandido por vez.
 if(which!=='none'&&document.documentElement.classList.contains('immersive')){
  document.documentElement.classList.remove('show-cams');$('toggleCameras').setAttribute('aria-expanded','false');
 }
}
$('lastReplay').onclick=()=>setReplayPanel($('replayLibrary').hidden?'replays':'none');
$('yellowFlagsBtn').onclick=()=>setReplayPanel($('flagPanel').hidden?'flags':'none');
$('sectorFlag').onclick=()=>setReplayPanel('flags');
$('closeFlagPanel').onclick=()=>{setReplayPanel();$('yellowFlagsBtn').focus({preventScroll:true})};
$('closeReplayLibrary').onclick=()=>{setReplayPanel();$('lastReplay').focus({preventScroll:true})};
$('tvLapClockButton').onclick=()=>setReplayPanel($('lapHistoryPanel').hidden?'laps':'none');
$('closeLapHistory').onclick=()=>{setReplayPanel();$('tvLapClockButton').focus({preventScroll:true})};
function renderLapHistory(leader){
 if($('lapHistoryPanel').hidden||!leader)return;
 const times=leader.lapTimes||[],clock=lapClockState(leader,race.time,track.length),list=$('lapHistoryList');
 $('lapHistoryDriver').textContent='P'+(race.standings().findIndex(b=>b.id===leader.id)+1)+' · '+leader.name+' · '+times.length+' volta'+(times.length===1?'':'s')+' concluída'+(times.length===1?'':'s');
 const signature=[race.serial,leader.id,times.join(','),clock.completed,clock.lap].join('|');
 if(list.dataset.signature!==signature){
  list.dataset.signature=signature;list.replaceChildren();
  const best=times.length?Math.min(...times):Infinity;
  for(const [i,time] of times.entries()){
   const item=document.createElement('div'),label=document.createElement('small'),value=document.createElement('strong');item.className='lap-history-item';
   label.textContent='VOLTA '+(i+1);value.textContent=formatTime(time);if(Math.abs(time-best)<.000001){item.classList.add('lap-best');label.textContent+=' · MELHOR'}
   item.append(label,value);list.append(item);
  }
  if(!clock.completed){
   const item=document.createElement('div'),label=document.createElement('small'),value=document.createElement('strong');item.className='lap-history-item lap-current';label.textContent='VOLTA '+clock.lap+' · EM CURSO';item.append(label,value);list.append(item);
  }
 }
 const current=list.querySelector('.lap-current strong');if(current)current.textContent=formatTime(clock.elapsed);
}
function timingSubject(){
 const leader=race.standings()[0];
 if(mode==='broadcast'&&race.state==='running')return race.balls.find(b=>b.id===renderer?.tvPlan?.ids?.[0])||leader;
 if(mode==='broadcast'||mode==='overview')return leader;
 return race.balls.find(b=>b.id===selected)||leader;
}
function updateTVClocks(){
 const p=replay.playing,frame=p?.clip?.frames?.[p.index],recorded=frame?.balls?.find(b=>b.id===p.clip.ids?.[0])||frame?.balls?.find(b=>b.id===frame.order[0]);
 const subject=recorded||timingSubject(),now=recorded?p.cursor:race.time,clock=lapClockState(subject,now,track.length),splits=sectorComparison(subject,now);
 const order=recorded?frame.order:race.standings().map(b=>b.id),pos=order.indexOf(subject.id)+1;
 $('tvTimingDriver').textContent='P'+pos+' · '+subject.name;
 $('tvTimingDriver').style.setProperty('--timing-color',subject.color);
 $('tvClock').textContent=formatTime(subject.best);
 $('tvLapClock').textContent=formatTime(clock.elapsed);
 $('tvLapClockLabel').textContent=clock.completed?'ÚLTIMA VOLTA':'VOLTA '+clock.lap;
 $('tvLapClockButton').disabled=!!p||reviewOpen;
 $('tvLapProgress').style.transform='scaleX('+clock.progress+')';
 $('tvLapProgress').parentElement.classList.toggle('lap-complete',clock.completed);
 $('tvSectorLap').textContent=(splits.last?'ÚLTIMA V':'PARCIAIS V')+splits.lap;
 const cells=$('tvSectorCells');if(cells.children.length!==3){
  for(let i=0;i<3;i++){const tile=document.createElement('div'),label=document.createElement('span'),value=document.createElement('b'),time=document.createElement('small');label.textContent='S'+(i+1);tile.append(label,value,time);cells.append(tile)}
 }
 [...cells.children].forEach((tile,i)=>{const d=splits.deltas[i],t=splits.times[i];tile.dataset.delta=!Number.isFinite(d)?'none':d<-.0005?'gain':d>.0005?'loss':'equal';tile.children[1].textContent=Number.isFinite(d)?(d<0?'−':'+')+Math.abs(d).toFixed(3):'—';tile.children[2].textContent=Number.isFinite(t)?formatTime(t):'—';tile.title='Setor '+(i+1)+' · diferença acumulada para a melhor volta pessoal'});
 renderLapHistory(timingSubject());
}
$('resultFlags').onclick=()=>{$('results').close();setReplayPanel('flags');$('stage').scrollIntoView({block:'start',behavior:'smooth'})};
function showInlineReplay(){
 resultReplay=false;accum=0;updateUI();$('stage').scrollIntoView({block:'start',behavior:'smooth'});
}
$('playLatest').onclick=()=>{replay.stop();if(replay.start(false))showInlineReplay()};
$('replayFilter').onchange=()=>{librarySignature='';renderReplayLibrary()};
function renderReplayLibrary(){
 if($('replayLibrary').hidden)return;
 const latest=replay.latest,all=[...replay.highlights.clips,...replay.incidentClips,...(latest?[latest]:[])];
 const unique=new Map();
 for(const c of all){
  const key=c.type+':'+Math.round((c.time??c.end)*10)+':'+[...c.ids].sort((a,b)=>a-b).join(',');
  if(!unique.has(key)||unique.get(key).frames.length<c.frames.length)unique.set(key,c);
 }
 const clips=[...unique.entries()].sort((a,b)=>(b[1].time??b[1].end)-(a[1].time??a[1].end));
 const filtered=clips.filter(([,c])=>$('replayFilter').value==='all'||c.type===$('replayFilter').value);
 const ready=!!latest||replay.frames.length>10;
 $('playLatest').disabled=!ready;
 $('playLatest').textContent=latest?'▶ Último replay':'▶ Últimos segundos';
 $('replayLibraryStatus').textContent=clips.length+' lances registrados'+(replay.playing?' · Em reprodução':'');
 const signature=[race.serial,$('replayFilter').value,filtered.map(([k,c])=>k+':'+c.frames.length+':'+(c===replay.playing?.clip)).join('|')].join('/');
 if(signature===librarySignature)return;
 librarySignature=signature;
 const list=$('replayList'),focus=list.contains(document.activeElement)?document.activeElement.dataset.clipKey:null,fragment=document.createDocumentFragment();
 if(!filtered.length){const p=document.createElement('p');p.className='muted';p.textContent=clips.length?'Nenhum lance neste filtro.':'Os lances serão registrados durante a corrida. Use Últimos segundos quando disponível.';fragment.append(p)}
 for(const [key,c] of filtered){
  const card=document.createElement('button');card.type='button';card.className='replay-list-card';card.dataset.clipKey=key;card.dataset.type=c.type;
  card.setAttribute('aria-current',String(c===replay.playing?.clip));
  const icon=document.createElement('span');icon.className='clip-play';icon.textContent='▶';
  const copy=document.createElement('span'),name=document.createElement('strong'),meta=document.createElement('small');
  name.textContent=c.label;meta.textContent=(c.lap?'Volta '+c.lap+' · ':'')+formatTime(c.time??c.end)+' · '+clipNames(c).join(' / ');
  copy.append(name,meta);card.append(icon,copy);card.onclick=()=>{if(replay.startArchived(c))showInlineReplay()};fragment.append(card);
 }
 list.replaceChildren(fragment);
 if(focus)[...list.children].find(el=>el.dataset.clipKey===focus)?.focus({preventScroll:true});
}
function canPanAerial(){return !filmPlayer&&!!renderer&&mode==='overview'&&!reviewOpen&&!replay.playing&&!wipe.transition}
function stopAerialDrag(){
 if(!aerialDrag)return;
 const id=aerialDrag.id;aerialDrag=null;
 const scene=$('scene');scene.classList.remove('aerial-dragging');
 if(scene.hasPointerCapture(id))scene.releasePointerCapture(id);
}
function updateCameraTools(){
 const active=!reviewOpen&&!replay.playing&&(mode==='overview'||mode==='onboard');
 $('liveCameraTools').hidden=!active;$('aerialControls').hidden=mode!=='overview';$('onboardControls').hidden=mode!=='onboard';
 const canPan=canPanAerial(),drag=canPan&&aerialDragEnabled;
 $('aerialDragToggle').setAttribute('aria-pressed',String(aerialDragEnabled));
 $('aerialDragToggle').disabled=!canPan;
 $('scene').classList.toggle('aerial-draggable',drag);
 for(const b of $('aerialMove').querySelectorAll('[data-pan]'))b.disabled=!canPan;
 $('aerialRecenter').disabled=!canPan||!renderer.aerialPan.some(v=>Math.abs(v)>1e-8);
 if(!drag)stopAerialDrag();
}
function resetAerialPosition(){stopAerialDrag();renderer?.resetAerialPan();updateCameraTools()}
function panAerial(dx,dy){
 if(!canPanAerial())return;
 renderer.panAerial(dx,dy,$('scene').clientHeight);updateCameraTools();
}
$('aerialDragToggle').onclick=()=>{aerialDragEnabled=!aerialDragEnabled;updateCameraTools()};
$('aerialRecenter').onclick=resetAerialPosition;
$('aerialMove').addEventListener('click',e=>{
 const b=e.target.closest('[data-pan]');if(!b)return;
 const [x,y]=b.dataset.pan.split(',').map(Number),step=$('scene').clientHeight*.12;
 panAerial(x*step,y*step);
});
$('scene').addEventListener('pointerdown',e=>{
 if(!e.isPrimary){stopAerialDrag();return}
 if(!canPanAerial()||!aerialDragEnabled||e.button!==0)return;
 const scene=e.currentTarget;
 aerialDrag={id:e.pointerId,x:e.clientX,y:e.clientY};scene.setPointerCapture(e.pointerId);scene.classList.add('aerial-dragging');
});
$('scene').addEventListener('pointermove',e=>{
 if(!aerialDrag||e.pointerId!==aerialDrag.id)return;
 if(!canPanAerial()||!aerialDragEnabled){stopAerialDrag();return}
 // Arrastar o cenário para a direita desloca a câmera para a esquerda.
 const dx=e.clientX-aerialDrag.x,dy=e.clientY-aerialDrag.y;
 aerialDrag.x=e.clientX;aerialDrag.y=e.clientY;panAerial(-dx,-dy);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('scene').addEventListener(event,e=>{
 if(aerialDrag?.id===e.pointerId)stopAerialDrag();
});
window.addEventListener('blur',stopAerialDrag);

function setAerialZoom(value){
 aerialZoom=Math.round(clamp(Number(value)||1,AERIAL_ZOOM_MIN,AERIAL_ZOOM_MAX)*10)/10;
 $('aerialZoom').value=aerialZoom;$('aerialZoom').setAttribute('aria-valuetext',aerialZoom.toFixed(1).replace('.',',')+' vezes');
 $('aerialZoomReset').textContent=aerialZoom.toFixed(1).replace('.',',')+'×';$('aerialZoomOut').disabled=aerialZoom<=AERIAL_ZOOM_MIN;$('aerialZoomIn').disabled=aerialZoom>=AERIAL_ZOOM_MAX;$('aerialFit').setAttribute('aria-pressed',String(aerialZoom===AERIAL_ZOOM_MIN));
 if(renderer)renderer.aerialZoom=aerialZoom;
}
$('aerialZoom').oninput=e=>setAerialZoom(e.target.value);
$('aerialZoomOut').onclick=()=>setAerialZoom(aerialZoom-.2);$('aerialZoomIn').onclick=()=>setAerialZoom(aerialZoom+.2);$('aerialZoomReset').onclick=()=>setAerialZoom(1);$('aerialFit').onclick=()=>{resetAerialPosition();setAerialZoom(AERIAL_ZOOM_MIN)};
function setOnboardRear(rear){
 onboardRear=!!rear;$('onboardFront').setAttribute('aria-pressed',String(!rear));$('onboardRear').setAttribute('aria-pressed',String(rear));
 if(renderer){renderer.onboardRear=rear;renderer.eye=null}
}
$('onboardFront').onclick=()=>setOnboardRear(false);$('onboardRear').onclick=()=>setOnboardRear(true);
setAerialZoom(1);setOnboardRear(false);
$('flagFilter').onchange=$('flagSector').onchange=()=>{flagSignature='';renderFlags()};
function renderFlags(){
 const items=race.yellowFlags||[],running=['running','paused'].includes(race.state),active=f=>running&&f.until>race.time;
 const live=items.filter(active),count=items.length,flagBtn=$('yellowFlagsBtn');
 flagBtn.classList.toggle('flag-active',live.length>0);flagBtn.setAttribute('aria-label','Bandeiras amarelas: '+count+' ocorrências, '+live.length+' em vigor');
 $('yellowCount').hidden=!count;$('yellowCount').textContent=count;
 flagBtn.disabled=reviewOpen;
 if($('flagPanel').hidden)return;
 const filter=$('flagFilter').value,sector=$('flagSector').value;
 const visible=items.filter(f=>(filter==='all'||(filter==='active'?active(f):!active(f)))&&(sector==='all'||+sector===f.sector)).slice().reverse();
 const signature=[race.serial,filter,sector,running,items.map(f=>[f.id,f.count,active(f),!!replay.flagClip(f),replay.flagPending.has(f.id)].join(':')).join(','),race.flagsEnabled].join('|');
 if(signature===flagSignature)return;flagSignature=signature;
 $('flagStatus').textContent=!race.flagsEnabled||!track.advanced?'Bandeiras desativadas nesta configuração.':live.length?('Amarela em '+[...new Set(live.map(f=>'S'+f.sector))].sort().join(' · ')+' · redução de velocidade no setor.'):count?'Pista liberada · '+count+' ocorrências nesta prova.':'Nenhuma bandeira amarela registrada nesta prova.';
 const list=$('flagList'),focusKey=list.contains(document.activeElement)?document.activeElement.dataset.flagId:null;
 const fragment=document.createDocumentFragment();
 if(!visible.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=count?'Nenhuma ocorrência com este filtro.':'Quando houver uma colisão forte, saída de pista ou abandono, o motivo e o replay aparecerão aqui.';fragment.append(empty)}
 for(const f of visible){
  const card=document.createElement('article');card.className='flag-card';card.classList.toggle('is-active',active(f));
  const dot=document.createElement('span');dot.className='ball-dot';paintBall(dot,f);
  const copy=document.createElement('div'),head=document.createElement('strong'),why=document.createElement('p'),meta=document.createElement('small'),tag=document.createElement('span');
  head.textContent='S'+f.sector+' · '+String(f.driverId).padStart(2,'0')+' '+f.name;why.textContent=f.reason;
  meta.textContent='Volta '+f.lap+' · '+formatTime(f.time)+(f.count>1?' · '+f.count+' registros':'');
  tag.className='flag-state';tag.textContent=active(f)?'EM VIGOR':'ENCERRADA';
  const clip=replay.flagClip(f),button=document.createElement('button');button.type='button';button.dataset.flagId=f.id;
  button.textContent=clip?'▶ Ver replay':replay.flagPending.has(f.id)||active(f)?'Preparando…':'Sem clipe';button.disabled=!clip;
  button.setAttribute('aria-label','Replay: '+head.textContent+' · '+f.reason);
  button.onclick=()=>{
   if(!replay.startFlag(f))return;
   showInlineReplay();
  };
  copy.append(head,why,meta);card.append(dot,copy,tag,button);fragment.append(card);
 }
 list.replaceChildren(fragment);
 if(focusKey)list.querySelector('[data-flag-id="'+focusKey+'"]')?.focus({preventScroll:true});
}
const root=document.documentElement;
function setCameraDeck(open){
 if(open&&root.classList.contains('immersive'))setReplayPanel();
 $('cameraDeck').hidden=!open;$('toggleCameras').setAttribute('aria-expanded',String(open));
 root.classList.toggle('show-cams',open&&root.classList.contains('immersive'));
}
$('toggleCameras').onclick=()=>setCameraDeck(root.classList.contains('immersive')?!root.classList.contains('show-cams'):$('cameraDeck').hidden);
$('toggleManagement').onclick=()=>{
 const show=$('managementTools').hidden;$('managementTools').hidden=!show;$('toggleManagement').setAttribute('aria-expanded',String(show));
};
// Cada painel mantém seu próprio estado ao atualizar a corrida, o grid ou os incidentes.
for(const toggle of document.querySelectorAll('.panel-disclosure')){
 const body=$(toggle.getAttribute('aria-controls')),panel=toggle.closest('.collapsible-panel');
 toggle.onclick=()=>{
  const open=body.hidden;
  body.hidden=!open;panel.classList.toggle('is-collapsed',!open);
  toggle.setAttribute('aria-expanded',String(open));
  const label=(open?'Recolher ':'Expandir ')+toggle.dataset.panelName;
  toggle.setAttribute('aria-label',label);toggle.title=label;
  if(toggle.id==='toggleRaceControl')$('toggleManagement').hidden=!open;
 };
}

$('immersiveBtn').onclick=()=>root.classList.contains('immersive')?leaveScreen():$('fullscreenBtn').click();
function leaveScreen(){
 root.classList.remove('immersive','show-cams');$('immersiveBtn').setAttribute('aria-pressed','false');$('toggleCameras').setAttribute('aria-expanded',String(!$('cameraDeck').hidden));
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
}
$('fullscreenBtn').onclick=async()=>{
 root.classList.add('immersive');$('immersiveBtn').setAttribute('aria-pressed','true');$('toggleCameras').setAttribute('aria-expanded','false');
 try{await root.requestFullscreen?.()}catch{/* manter visualização expandida no iOS */}
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)leaveScreen()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))leaveScreen()});
$('screenExit').onclick=leaveScreen;
$('screenCams').onclick=()=>setCameraDeck(!root.classList.contains('show-cams'));
$('screenPlay').onclick=()=>{if(!reviewOpen&&race.state==='ready')startSession('race')};
function td(row,value,cls){let t=document.createElement('td');if(cls)t.className=cls;if(value instanceof Node)t.append(value);else t.textContent=value;row.append(t);return t}
function driverCell(b){let el=document.createElement('div');el.className='driver-cell';let icon=document.createElement('span');icon.className='ball-dot';paintBall(icon,b);let name=document.createElement('span');name.textContent=String(b.id).padStart(2,'0')+' '+b.name;el.append(icon,name);return el}
function gapToLeader(order,b){
 if(b.status==='eliminated')return 'ELIM · V'+b.eliminatedLap;
 if(['retired','falling'].includes(b.status))return b.status==='falling'?'SAÍDA':'DNF';
 if(b.stranded)return 'PARADA';
 const leader=order[0];if(race.mode==='qual'&&!Number.isFinite(b.best))return '—';
 if(b.id===leader.id)return 'LÍDER';
 return formatGap(race.gap(leader,b));
}
function standingsTable(order){let tbody=$('leaderboard'),fragment=document.createDocumentFragment(),leader=order[0],L=track.length;
 for(let i=0;i<order.length;i++){let b=order[i],row=document.createElement('tr');row.dataset.id=b.id;row.className=[i===0?'leader':'',b.id===selected?'selected':'',['retired','eliminated'].includes(b.status)?'retired':''].join(' ');row.tabIndex=0;row.setAttribute('aria-label','Selecionar '+b.name);
 td(row,String(i+1).padStart(2,'0'),'position');td(row,driverCell(b));
 let gap=gapToLeader(order,b);
 td(row,formatTime(b.best));td(row,gap);td(row,b.status==='eliminated'?'ELIM':b.status==='retired'?'DNF':b.status==='falling'?'SAÍDA':b.status==='finished'?'FIN':b.stranded?'PARADA':b.laps+'/'+(race.mode==='qual'?race.qualLaps:race.laps));fragment.append(row)}
 tbody.replaceChildren(fragment);
}
function selectRow(e){let tr=e.target.closest('tr[data-id]');if(tr){rank=0;$('byRank').checked=false;selected=+tr.dataset.id;$('selectedDriver').value=selected;holdSelected();updateUI()}}
$('leaderboard').onclick=selectRow;$('leaderboard').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectRow(e)}};
function updateUI(){
 updatePicks(race.standings());
 let busy=reviewOpen||['running','countdown','paused','intermission'].includes(race.state)||!!replay.playing,order=race.standings(),leader=order[0],b=race.balls.find(x=>x.id===selected)||leader,best=Math.min(...race.balls.map(b=>b.best)),qual=race.mode==='qual';
 let status={ready:'PRÉ-LARGADA',countdown:'LARGADA',running:race.catchup?'APURANDO RESULTADOS':'EM PROVA',paused:'PAUSADO',intermission:'GRID DEFINIDO',finished:'FINALIZADA'}[race.state];
 $('statusText').textContent=status;$('statusDot').className='status-dot '+race.state;$('sessionText').textContent=qual?'CLASSIFICAÇÃO':race.battle?'MARBLE BATTLE':race.combat?'COMBATE':'CORRIDA';$('lapText').textContent=Math.min((qual?race.qualLaps:race.laps),leader.laps+(race.state==='ready'||race.state==='finished'?0:1))+' / '+(qual?race.qualLaps:race.laps);$('clock').textContent=formatTime(race.time);
 $('activeCount').textContent=race.balls.filter(b=>!['retired','finished','eliminated','falling'].includes(b.status)).length+' / '+race.driverCount;$('bestTime').textContent=formatTime(best);
 $('champBtn').disabled=busy||!!replay.playing;$('editorBtn').disabled=busy||!!replay.playing;$('historyBtn').disabled=busy||!!replay.playing;$('lastReplay').disabled=reviewOpen;updateCameraTools();renderReplayLibrary();
 $('trackSelect').disabled=busy;$('trackCatalogBtn').disabled=busy;$('raceFormat').disabled=busy;$('battleQuick').disabled=busy;$('powerRowsQuick').disabled=busy;$('shufflePowers').disabled=busy||!prefs.battle.rows;$('obstacleTypesBtn').disabled=busy;$('competitionQuick').disabled=busy;$('laps').disabled=busy||prefs.raceFormat==='combat';$('driverCount').disabled=busy;$('settingsBtn').disabled=busy;$('shuffle').disabled=busy;$('solo').disabled=busy;$('obstacles').disabled=busy;$('screenPlay').hidden=busy||race.state!=='ready';$('startQual').disabled=busy;$('startRace').disabled=busy;$('pauseBtn').disabled=!busy||reviewOpen;$('resetBtn').disabled=reviewOpen;$('pauseBtn').textContent=race.state==='paused'?'▶ Retomar':'Ⅱ Pausar';
 $('startQual').textContent=prefs.autoRace?'Classificar + corrida':'Classificar';$('startRace').textContent=race.grid.length?'▶ Corrida (grid)':'▶ Iniciar corrida';$('liveText').textContent={running:race.catchup?'APURANDO':'AO VIVO',paused:'PAUSA',ready:'PRÉ-LARGADA',countdown:'LARGADA',intermission:'GRID',finished:'FINAL'}[race.state];$('liveBadge').dataset.state=race.state;
 $('timingMetric').textContent='DIF. P1';$('timingMode').textContent=qual?'TEMPO':'POSIÇÃO';$('gridStatus').textContent=race.grid.length?'Grid da classificação definido':qual?'Melhor volta define o grid':'Grid inicial por numeração';
 $('countdown').hidden=race.state!=='countdown';$('countdown').textContent=String(Math.max(1,Math.ceil(race.countdown)));
 if(!busy||prefs.graphicsMode==='panel')standingsTable(order);
 paintBall($('selectedBall'),b);$('selectedName').textContent=String(b.id).padStart(2,'0')+' · '+b.name;$('selectedSpeed').textContent=(b.status==='active'?Math.abs(b.v)*3.6:0).toFixed(1);
 if(!busy||prefs.graphicsMode==='panel'){
 $('telemetryName').textContent=b.name+' · Nº '+String(b.id).padStart(2,'0');$('driverStatus').textContent={active:b.stranded?'IMOBILIZADA':b.routeId?'RAMAL '+b.routeId:track.at(b.s).lift?'ESTEIRA':Math.abs(b.x)>track.widthAt(b.s)/2-.6?'ESCAPE':'EM PISTA',finished:'CONCLUÍDA',retired:'ABANDONO',eliminated:'ELIMINADA',falling:'SAÍDA DE PISTA',waiting:'AGUARDANDO',grid:'GRID'}[b.status];$('lastLap').textContent=formatTime(b.last??Infinity);$('driverBest').textContent=formatTime(b.best);$('driverMass').textContent=b.mass.toFixed(1)+' g';$('driverSector').textContent='S'+(Math.floor(track.at(b.s).t*3)+1);$('driverGrip').textContent=Math.round(b.grip*100)+'%';$('driverDistance').textContent=Math.max(0,Math.floor(b.s))+' m';
 $('driverJumps').textContent=(b.jumps||0)+' / '+(b.landings||0);$('driverContacts').textContent=(b.ballHits||0)+' / '+(b.wallHits||0)+' / '+(b.obstacleHits||0);
 $('driverSurface').textContent=b.air?'NO AR':({asphalt:'Asfalto',grip:'Alta aderência',polished:'Polida',gravel:'Brita'}[track.surface(b.s,b.x)]||'—');
 $('driverSplits').textContent=(b.lastSector||[]).map(x=>x===null?'—':x.toFixed(2)+'s').join(' · ');
 let log=$('eventLog');log.replaceChildren();if(!race.events.length){let li=document.createElement('li');li.className='muted';li.textContent='Aguardando a largada.';log.append(li)}else for(let event of race.events.slice(0,14)){let li=document.createElement('li'),time=document.createElement('time'),msg=document.createElement('span');time.textContent=formatTime(event.time);msg.textContent=event.message;msg.className=event.kind;li.append(time,msg);log.append(li)}
 }
 $('main').classList.toggle('tv-clean',busy&&prefs.graphicsMode!=='panel');
 $('tvLap').textContent=race.state==='intermission'?'GRID DE LARGADA':qual?'CLASSIF. '+Math.min(race.qualLaps,leader.laps+1)+'/'+race.qualLaps:race.state==='ready'?'PRÉ-LARGADA':race.catchup?'APURAÇÃO FINAL':race.combat&&race.state==='finished'?'COMBATE · FINAL':race.combat?'COMBATE '+Math.min(race.laps,race.combatRound+1)+'/'+race.laps:'VOLTA '+Math.min(race.laps,leader.laps+1)+'/'+race.laps;
 updateTVClocks();updatePowerHud(b);
 const flags=(race.yellowUntil||[]).map((end,i)=>end>race.time?'S'+(i+1):null).filter(Boolean);
 $('sectorFlag').hidden=!flags.length||race.state!=='running'||!!replay.playing;
 $('sectorFlag').textContent=flags.length?'⚑ AMARELA '+flags.join(' / '):'';renderFlags();
 $('seasonStatus').textContent=archive.season?archive.season.name+' · '+archive.season.results.length+'/'+archive.season.rounds.length+' etapas':'';
 $('replayBadge').hidden=!replay.playing||reviewOpen;$('replayDetail').hidden=!replay.playing;
 if(replay.playing){$('liveText').textContent='REPLAY';$('liveBadge').dataset.state='replay';const p=replay.playing;
  $('replayDetail').textContent=reviewOpen?p.clip.label:p.clip.label+' · prova temporariamente suspensa';
  $('tvLap').textContent=reviewOpen?'REPLAY · VOLTA '+p.clip.lap+'/'+race.laps:'REPLAY';

 }

 const tvSubject=mode==='broadcast'&&race.state==='running'&&!replay.playing?renderer?.tvPlan:null;
 const focused=prefs.graphicsMode!=='clean'&&tvSubject&&race.balls.find(x=>x.id===tvSubject.ids[0]);
 $('focusLabel').textContent=focused?(tvSubject.kind==='incident'?'INCIDENTE':tvSubject.kind==='follow'?'FIM DA DISPUTA':'EM DESTAQUE'):'ESFERA SELECIONADA';
 if(focused){paintBall($('selectedBall'),focused);$('selectedName').textContent='P'+(order.indexOf(focused)+1)+' · '+focused.name;$('selectedSpeed').textContent=(focused.status==='active'?Math.abs(focused.v)*3.6:0).toFixed(1)}
 $('onScreen').classList.toggle('tv-focus',!!focused);
 const battle=mode==='broadcast' &&race.state==='running'&&prefs.graphicsMode!=='clean'&&renderer?.tvPlan?.kind==='battle'?renderer.tvPlan:null;
 $('tvLeader').hidden=race.state!=='running'||prefs.graphicsMode==='clean'||!!battle||!!focused;
 $('tvBattle').hidden=!battle;
 if(battle){
  $('tvBattleTitle').textContent=(battle.resolving?'Desfecho pela P':'Disputa pela P')+battle.positions[0]+' · '+battle.gap.toFixed(1).replace('.',',')+' m';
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
  $('clock').textContent=formatTime(b.last??(b.lapStart===null?0:race.time-b.lapStart));
 }
 updateIncidents();finishTicker(order);renderPassages(performance.now());
 if(replay.playing||reviewOpen){$('tvGraphic').hidden=true;$('tvIdle').hidden=true}else renderGraphics(order,b,performance.now());
 if(reviewOpen)updateHighlightPlayback();
 if(race.state!=='finished')finishAt=0;else if(!shownResults&&!replay.playing&&!wipe.transition&&!wipe.displayed){if(!finishAt)finishAt=performance.now();if(race.mode!=='race'||performance.now()-finishAt>=4000){shownResults=true;showResults(!panelOpen())}}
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
 if(race.mode==='test'||race.catchup||!card||prefs.graphicsMode!=='auto'){box.hidden=true;$('tvIdle').hidden=false;return}
 box.hidden=false;$('tvIdle').hidden=$('tvBattle').hidden;box.dataset.type=card.type;$('tvRound').textContent=race.mode==='qual'?'CLASSIFICAÇÃO':'VOLTA '+Math.min(race.laps,order[0].laps+1)+'/'+race.laps;
 const titles={positions:'Posições · diferença para P1',intervals:'Intervalos para o líder',laps:'Tempos de volta',selected:'Telemetria',lap:'Última volta',fastest:'★ Volta mais rápida',overtake:'Troca de liderança',event:'Controle de prova',grid:'Grid de largada'};
 $('tvKicker').textContent=card.type==='grid'?'PRÓXIMA SESSÃO':'ARENA MARBLE RACING';$('tvTitle').textContent=titles[card.type];body.replaceChildren();
 const add=(name,val)=>{const row=document.createElement('div');row.className='tv-row tv-metric';const l=document.createElement('span'),v=document.createElement('b');l.textContent=name;v.textContent=val;row.append(l,v);body.append(row)};
 if(card.type==='grid'){
  $('tvTitle').textContent='Largada em '+Math.ceil(race.intermission)+' s';order.slice(0,4).forEach((b,i)=>graphicRow(body,'P'+(i+1),b,formatTime(b.best)));
 }else if(card.type==='positions'||card.type==='intervals'){
  order.slice(0,5).forEach((b,i)=>graphicRow(body,'P'+(i+1),b,race.mode==='qual'?formatTime(b.best)+' · '+gapToLeader(order,b):gapToLeader(order,b)));
  if(card.type==='intervals'){let i=order.findIndex(b=>b.id===selected);if(i>=5)graphicRow(body,'P'+(i+1),chosen,gapToLeader(order,chosen))}
 }else if(card.type==='laps'){
  const ranked=order.filter(b=>b.last!==null).slice(0,4);
  if(!ranked.length){add('Primeira volta','Em andamento');order.slice(0,3).forEach((b,i)=>graphicRow(body,'P'+(i+1),b,formatTime(b.lapStart===null?Infinity:race.time-b.lapStart)))}
  else ranked.forEach(b=>graphicRow(body,'P'+(order.indexOf(b)+1),b,formatTime(b.last)));
 }else if(card.type==='selected'){
  graphicPrimary(body,chosen,(chosen.status==='active'?Math.abs(chosen.v)*3.6:0).toFixed(1)+' km/h',chosen.name);
  add('Última volta',formatTime(chosen.last??Infinity));add('Melhor volta',formatTime(chosen.best));const i=order.indexOf(chosen);add('Diferença para P1',gapToLeader(order,chosen));
 }else if(card.type==='lap'||card.type==='fastest'){
  const b=race.balls.find(b=>b.id===card.event.id)||chosen;graphicPrimary(body,b,formatTime(card.event.lapTime),b.name+' · volta '+card.event.lap);add('Melhor volta',formatTime(card.event.best));
  const i=order.indexOf(b);if(i>0)add('Diferença para P1',gapToLeader(order,b));
 }else if(card.type==='overtake'){
  const b=race.balls.find(b=>b.id===card.event.id)||chosen,former=race.balls.find(b=>b.id===card.event.former);graphicPrimary(body,b,'P1 · Novo líder',b.name);if(former)add('Posição anterior',former.name);add('Diferença',formatGap(race.gap(b,former)));
 }else if(card.type==='event'){const msg=document.createElement('div');msg.className='tv-event';msg.textContent=card.event.message;body.append(msg)}
 body.style.setProperty('--tiles',Math.min(6,Math.max(1,body.children.length+(body.querySelector('.tv-primary')?1:0))));
 $('tvMeter').style.transform='scaleX('+clamp(card.type==='grid'?race.intermission/8:(card.until-now)/5200,0,1)+')';
}
function incidentCards(container,items){
 container.replaceChildren();
 for(const inc of items){
  const card=document.createElement('button');card.type='button';card.className='incident-card';
  const dot=document.createElement('span');dot.className='driver-ball';paintBall(dot,inc);
  const content=document.createElement('span'),title=document.createElement('strong'),detail=document.createElement('small'),time=document.createElement('span');
  title.textContent=inc.name;detail.textContent=inc.reason;time.textContent=formatTime(inc.time);
  const clip=replay.incidentClips.find(c=>c.incidentId===inc.id);
  content.append(title,detail);card.append(dot,content,time);
  const tag=document.createElement('span');tag.className='incident-play';tag.textContent=clip?'▶ Replay':inc.end===null?'Em curso…':'A preparar…';card.append(tag);
  card.disabled=!clip;card.onclick=()=>{
   if(reviewOpen)return;
   const inResult=$('results').open;resultReplay=inResult||race.state==='finished';
   if(inResult)$('results').close();
   replay.startIncident(inc.id);accum=0;updateUI();$('stage').scrollIntoView({block:'start',behavior:'smooth'});
  };
  container.append(card);
 }
}
function updateIncidents(){
 const items=race.incidents||[],signature=race.serial+':'+items.map(i=>i.id+'-'+i.end).join(',')+':'+replay.incidentClips.length;
 $('incidentPanel').hidden=!items.length;$('incidentCount').textContent=items.length+' ocorrência'+(items.length===1?'':'s');
 if(signature!==incidentSignature){incidentSignature=signature;incidentCards($('incidentCards'),items);incidentCards($('resultIncidents'),items)}
 $('resultIncidentPanel').hidden=!items.length;$('main').classList.toggle('has-incidents',!!items.length);
 $('reopenResults').hidden=race.state!=='finished'||!shownResults||!!replay.playing||reviewOpen;
 const available=race.mode==='race'&&race.state==='finished'&&shownResults;
 $('openHighlights').hidden=!available||reviewOpen||!!replay.playing;
 $('resultHighlights').hidden=!available;
 $('resultFull').hidden=$('openFull').hidden=!available||!replay.film.done||!renderer;
 const highlightLabel='▶ Melhores momentos ('+replay.highlights.clips.length+')';
 if($('openHighlights').textContent!==highlightLabel){$('openHighlights').textContent=highlightLabel;$('resultHighlights').textContent=highlightLabel}

}
// Corridas usam o placar temporário dentro da imagem em todas as câmeras.
// O ticker antigo fica reservado à classificação para não duplicar chegadas.
function finishTicker(order){
 const bar=$('finishTicker'),finished=order.filter(b=>b.status==='finished');
 bar.hidden=mode==='broadcast'||prefs.graphicsMode==='clean'||reviewOpen||race.mode!=='qual'||!['running','finished'].includes(race.state)||!finished.length||!!replay.playing;
 if(bar.hidden)return;
 const leader=finished[0];const items=[leader,...finished.slice(1).slice(-2)];
 bar.replaceChildren(...items.map(b=>{
  const el=document.createElement('span'),name=document.createElement('strong'),value=document.createElement('small');
  name.textContent='P'+(order.indexOf(b)+1)+' '+b.name;
  value.textContent=race.mode==='qual'?formatTime(b.best)+' · '+gapToLeader(order,b):formatTime(b.finish)+(b!==leader?' · '+formatGap(race.gap(leader,b)):(b.finishReason?' · Vencedor por sobrevivência':' · Vencedor'));
  el.append(name,value);return el;
 }));
}
// Compact timing belongs to the live stage, not the selected camera.
// Keep the same crossing data and editorial timer during camera changes.
let passageSignature='';
function renderPassages(now){
 const box=$('regularPassages'),list=$('regularPassageRows');
 const data=passageEditorial.update(race,now,prefs.graphicsMode!=='clean'&&!reviewOpen&&!replay.playing&&!wipe.transition&&(!race.catchup||arrivalWindow(race)));
 box.hidden=!data;if(!data)return;
 const key=race.serial+':'+data.key+':'+data.rows.map(r=>r.id+'@'+r.at).join(',')+':'+data.total;
 if(key===passageSignature)return;passageSignature=key;
 $('regularPassageTitle').textContent=data.final?'CHEGADA':'PASSAGENS · V'+data.lap;
 $('regularPassageCount').textContent=data.rows.length+'/'+data.total;
 const fragment=document.createDocumentFragment();
 for(const r of data.rows){
  const row=document.createElement('div'),rank=document.createElement('span'),name=document.createElement('span'),dot=document.createElement('i'),label=document.createElement('span'),value=document.createElement('b');
  row.className='passage-row';row.dataset.driver=r.id;rank.className='passage-rank';rank.textContent='P'+r.rank;
  dot.className='ball-dot';paintBall(dot,r);label.textContent=r.name;name.className='passage-name';name.append(dot,label);
  value.textContent=r.value;row.append(rank,name,value);fragment.append(row);
 }
 list.replaceChildren(fragment);list.scrollTop=list.scrollHeight;
}
// Revisão pós-prova usa o próprio palco 3D, sem avançar o motor ou alterar o resultado.
function openHighlights(){
 if(race.mode!=='race'||race.state!=='finished'||!shownResults)return;
 resultReplay=false;replay.stop();setReplayPanel();reviewOpen=true;reviewEndedAt=0;
 if($('results').open)$('results').close();
 $('main').classList.add('review-active');$('highlightPanel').hidden=false;
 $('highlightDriver').replaceChildren();addOption($('highlightDriver'),0,'Todos os participantes');
 for(const b of [...race.balls].sort((a,b)=>a.id-b.id))addOption($('highlightDriver'),b.id,String(b.id).padStart(2,'0')+' · '+b.name);
 $('highlightType').value='all';
 const all=replay.highlights.clips,n=all.filter(c=>c.type==='overtake').reduce((sum,c)=>sum+(c.passes||1),0);
 $('highlightSummary').textContent=all.length+' lances gravados · '+n+' ultrapassagens'+(replay.highlights.discarded?' · seleção dos mais relevantes':'');
 filterHighlights();updateUI();$('stage').scrollIntoView({block:'start',behavior:'instant'});
}
function closeHighlights(showResult=true){
 if(!reviewOpen)return;
 reviewOpen=false;reviewList=[];reviewIndex=-1;reviewEndedAt=0;replay.stop();accum=0;
 $('highlightPanel').hidden=true;$('main').classList.remove('review-active');$('highlightList').replaceChildren();
 if(renderer)renderer.eye=null;
 if(showResult){leaveScreen();updateUI();if(!$('results').open)$('results').showModal()}
}
function clipNames(c){return c.ids.map(id=>race.balls.find(b=>b.id===id)?.name||'Esfera '+id)}
function clipMeta(c){return 'Volta '+c.lap+' · '+formatTime(c.time)+(c.type==='overtake'?(c.passes>1?' · '+c.passes+' ultrapassagens':' · P'+c.from+' → P'+c.position):'')}
function highlightCards(){
 const list=$('highlightList');list.replaceChildren();
 for(const [i,c] of reviewList.entries()){
  const card=document.createElement('button');card.type='button';card.className='highlight-card';card.dataset.type=c.type;card.dataset.index=i;
  const meta=document.createElement('small'),name=document.createElement('strong'),detail=document.createElement('span');
  meta.textContent=clipMeta(c);name.textContent=c.label;detail.textContent=clipNames(c).join(c.type==='overtake'&&!(c.passes>1)?' ultrapassa ':' / ');
  card.append(meta,name,detail);card.onclick=()=>playHighlight(i);list.append(card);
 }
 $('highlightFiltered').textContent=reviewList.length+' de '+replay.highlights.clips.length+' lances';
 if(!reviewList.length){const empty=document.createElement('p');empty.className='highlight-empty';empty.textContent=replay.highlights.clips.length?'Nenhum lance neste filtro. Selecione outro participante ou tipo.':'Nenhum lance foi registrado nesta corrida.';list.append(empty)}
}
function filterHighlights(){
 if(!reviewOpen)return;
 reviewList=replay.highlights.select(+$('highlightDriver').value,$('highlightType').value);reviewIndex=-1;replay.stop();
 highlightCards();playHighlight(0);
}
function playHighlight(i){
 if(!reviewOpen)return;
 const c=reviewList[i];reviewEndedAt=0;
 if(!c){reviewIndex=-1;replay.stop();$('highlightTitle').textContent='Sem lances para reproduzir';$('highlightIndex').textContent='';$('highlightMeta').textContent='';$('highlightDrivers').replaceChildren();updateHighlightPlayback();return}
 reviewIndex=i;replay.startHighlight(c,+$('highlightSpeed').value);accum=0;
 $('highlightIndex').textContent=(i+1)+' / '+reviewList.length;$('highlightTitle').textContent=c.label;$('highlightMeta').textContent=clipMeta(c);
 const drivers=$('highlightDrivers');drivers.replaceChildren(...c.ids.map(id=>{const b=race.balls.find(x=>x.id===id);return b?driverCell(b):document.createTextNode('Esfera '+id)}));
 for(const [j,el] of [...$('highlightList').querySelectorAll('.highlight-card')].entries()){el.setAttribute('aria-current',j===i?'true':'false')}
 const card=$('highlightList').querySelector('[aria-current=true]'),list=$('highlightList');if(card){if(card.offsetLeft<list.scrollLeft||card.offsetLeft+card.offsetWidth>list.scrollLeft+list.clientWidth)list.scrollLeft=card.offsetLeft}
 if(renderer)renderer.eye=null;
 updateHighlightPlayback();
}
function toggleHighlight(){
 const p=replay.playing;if(!p?.review)return;
 if(p.ended){playHighlight(reviewIndex);return}
 p.paused=!p.paused;updateHighlightPlayback();
}
function updateHighlightPlayback(){
 if(!reviewOpen)return;
 const p=replay.playing,clip=p?.clip,valid=!!p?.review;
 $('highlightPrev').disabled=reviewIndex<=0;$('highlightNext').disabled=reviewIndex<0||reviewIndex>=reviewList.length-1;
 $('highlightPlay').disabled=!valid;$('highlightSeek').disabled=!valid;
 const label=valid?(p.ended?'↻ Repetir':p.paused?'▶ Reproduzir':'Ⅱ Pausar'):'▶ Reproduzir';
 if($('highlightPlay').textContent!==label){$('highlightPlay').textContent=label;$('highlightPlay').setAttribute('aria-label',label)}
 $('highlightSeek').value=valid?Math.round(1000*(p.cursor-clip.frames[0].time)/Math.max(.001,clip.end-clip.frames[0].time)):0;
 const time=valid?formatTime(p.cursor-clip.frames[0].time).slice(0,-4)+' / '+formatTime(clip.end-clip.frames[0].time).slice(0,-4):'0:00 / 0:00';if($('highlightTime').textContent!==time)$('highlightTime').textContent=time;
}
$('openHighlights').onclick=openHighlights;$('resultHighlights').onclick=openHighlights;$('highlightExit').onclick=()=>closeHighlights();
$('highlightDriver').onchange=filterHighlights;$('highlightType').onchange=filterHighlights;
$('highlightPrev').onclick=()=>playHighlight(reviewIndex-1);$('highlightNext').onclick=()=>playHighlight(reviewIndex+1);$('highlightPlay').onclick=toggleHighlight;
$('highlightSpeed').onchange=()=>{if(replay.playing?.review)replay.playing.speed=+$('highlightSpeed').value};
$('highlightSeek').oninput=()=>{replay.seekHighlight(+$('highlightSeek').value/1000);reviewEndedAt=0;updateHighlightPlayback()};
function renderResultLaps(){
 const id=+$('resultLapDriver').value,b=race.balls.find(x=>x.id===id),leader=race.standings()[0],target=$('resultLapTimes');target.replaceChildren();
 $('resultLapSummary').textContent=b?'Melhor volta: '+formatTime(b.best)+' · Tempo total: '+formatTime(b.finish)+(b.eliminatedLap?' · Eliminada na V'+b.eliminatedLap+' às '+formatTime(b.eliminatedAt):b.retireReason?' · '+b.retireReason:''):'';
 if(b?.battle){const st=b.battle.stats;$('resultLapSummary').textContent+=' · Poderes: '+st.collected+' coletados / '+st.used+' usados · '+(st.discarded??0)+' descartados · '+(st.recovered??0)+' reaproveitados · '+st.hits+' acertos · '+st.received+' sofridos · '+st.defended+' defesas · '+st.passes+' ultrapassagens sob efeito · '+st.lost.toFixed(1)+' s sob ataque'}
 if(!b?.lapTimes.length){target.textContent=b?.retireReason||'Nenhuma volta registrada.';return}
 b.lapTimes.forEach((time,i)=>{const item=document.createElement('div'),name=document.createElement('span'),value=document.createElement('b'),delta=document.createElement('small');
  name.textContent='V'+(i+1);value.textContent=formatTime(time);const ref=b.best;delta.textContent=Number.isFinite(ref)?(time-ref>=0?'+':'−')+Math.abs(time-ref).toFixed(3)+' s vs. melhor':'—';
  const sector=b.sectorTimes.filter(v=>v.lap===i+1);if(sector.length){const note=document.createElement('small');note.textContent=sector.map(v=>'S'+v.sector+' '+formatTime(v.time)).join(' · ');item.append(note)}
  if(Math.abs(time-b.best)<.0001)item.className='best-lap';item.prepend(name,value,delta);target.append(item)
 });
}
$('resultLapDriver').onchange=renderResultLaps;
$('reopenResults').onclick=()=>{if(race.state==='finished'){incidentCards($('resultIncidents'),race.incidents||[]);$('results').showModal()}};
function showResults(showDialog=true){
 let solo=race.mode==='test',qual=race.mode==='qual',order=race.standings(),podium=$('podium'),rows=$('resultRows');podium.replaceChildren();rows.replaceChildren();
 const token=race.roundToken,result=summarizeRace(race,{seed:track.layoutSeed,seasonId:token?.id??null,round:token?.index??null,revision:document.querySelector('meta[name=app-version]').content});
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

 $('resultSub').textContent=(qual?'GRID DE LARGADA':'RESULTADO OFICIAL')+(race.battle?' · MARBLE BATTLE':'')+' · '+COMPETITION_LABELS[race.competitionLevel];$('resultTitle').textContent=qual?'Classificação concluída':race.combat?'Combate concluído':race.winBySurvival?'Vitória por sobrevivência':'Bandeirada final';
 for(let [i,b] of order.filter(b=>b.status==='finished'||race.combat&&b.status==='eliminated').slice(0,3).entries()){let card=document.createElement('div'),ball=document.createElement('span'),name=document.createElement('b'),sub=document.createElement('small');ball.className='driver-ball';paintBall(ball,b);name.textContent=(i+1)+'º · '+b.name;sub.textContent=b.eliminatedLap?'Eliminada · V'+b.eliminatedLap:b.finishReason?'Sobrevivente':formatTime(qual||solo?b.best:b.finish);card.append(ball,name,sub);podium.append(card)}
 $('resultTotalHead').textContent=qual?'GRID':'TEMPO TOTAL';$('resultLapDriver').replaceChildren();
 for(let [i,b] of order.entries()){let tr=document.createElement('tr');td(tr,i+1);td(tr,driverCell(b));td(tr,formatTime(b.best));td(tr,b.status==='eliminated'?formatTime(b.eliminatedAt)+' · ELIM':b.status==='retired'?'DNF':solo?formatTime(b.best):qual?'P'+(i+1):formatTime(b.finish));td(tr,gapToLeader(order,b));rows.append(tr);addOption($('resultLapDriver'),b.id,'P'+(i+1)+' · '+b.name);tr.onclick=()=>{$('resultLapDriver').value=b.id;renderResultLaps()}}
 renderResultLaps();incidentCards($('resultIncidents'),race.incidents||[]);$('resultIncidentPanel').hidden=!(race.incidents||[]).length;
 $('resultFull').hidden=qual||solo||!replay.film.done||!renderer;
 $('resultHighlights').hidden=qual||solo;$('resultHighlights').textContent='▶ Melhores momentos ('+replay.highlights.clips.length+')';
 $('resultAction').textContent=qual?'Iniciar corrida com este grid':scored?'Ver campeonato':'Fechar resultado';$('resultAction').dataset.season=scored?'yes':'no';if(solo){$('resultTitle').textContent='Teste de volta';$('resultSub').textContent=track.config.name} if(showDialog)$('results').showModal();
}
$('results').addEventListener('close',()=>{if(race.mode==='test'&&!resultReplay)$('resetBtn').click()});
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
function updateCompetitionForm(level,applyPreset=true){
 $('competitionSelect').value=level;
 $('competitionHelp').textContent=COMPETITION_HELP[level];
 if(applyPreset&&COMPETITION_LEVELS[level]){
  const rules=COMPETITION_LEVELS[level];
  $('retireToggle').checked=rules.retire;$('assistanceToggle').checked=rules.assistance;$('escapeRiskToggle').checked=rules.realisticEscape;
 }
}
$('competitionSelect').onchange=e=>updateCompetitionForm(e.target.value);
for(const id of ['retireToggle','assistanceToggle','escapeRiskToggle'])$(id).onchange=()=>updateCompetitionForm('custom',false);
function updateBeltPreview(){
 const selected=$('beltStyle').value,style=beltStyle(selected);
 $('beltPreview').dataset.style=selected;
 $('beltDescription').textContent=selected==='random'?'Sorteia um dos quatro acabamentos ao iniciar cada prova; a transmissão acompanha a escolha.':BELT_STYLES[style].description;
}
$('beltStyle').addEventListener('change',updateBeltPreview);
function applyForm(p){formBase=p;
 for(const [k,v] of Object.entries(graphicSettings(p.graphics)))$('gfx-'+k)[typeof v==='boolean'?'checked':'value']=v;
 $('fpsMonitor').checked=!!renderer?.monitor;$('beltStyle').value=p.beltStyle;updateBeltPreview();for(const k of ['enabled','spatial','crowdEnabled','rollingEnabled','beltEnabled'])$('audio-'+k).checked=p.audio[k];for(const k of ['master','impacts','crowd','cues','rolling','belt'])$('audio-'+k).value=p.audio[k];fillBattleForm(p.battle);updateCompetitionForm(p.competitionLevel,false);$('advancedToggle').checked=p.advanced;$('flagsToggle').checked=p.flags;$('autoReplayToggle').checked=p.replays;$('configCount').value=p.driverCount;$('qualLaps').value=p.qualLaps;$('seed').value=p.seed;$('retireToggle').checked=p.retire;$('assistanceToggle').checked=p.assistance;$('escapeRiskToggle').checked=p.realisticEscape;$('finishGrace').value=p.finishGrace;$('autoRace').checked=p.autoRace;$('wallRestitution').value=Math.round(p.wallRestitution*100);$('ballRestitution').value=Math.round(p.ballRestitution*100);$('wallFriction').value=Math.round(p.wallFriction*100);$('basePace').value=p.basePace;fillDriverConfig(p.drivers)}
function formSettings(){let drivers=Array.from($('driverConfig').rows).map((tr,i)=>{const name=tr.querySelector('input[type=text]'),[mass,grip]=tr.querySelectorAll('input[type=number]');
 const [color,...colors]=tr.querySelectorAll('input[type=color]:not([hidden])');
 return{id:i+1,extra:colors.map(el=>el.value),name:name.value,color:color.value,mass:+mass.value,grip:+grip.value/100}});return settingsFrom({...prefs,...formBase,graphics:Object.fromEntries(Object.keys(graphicSettings()).map(k=>{
 const input=$('gfx-'+k);return [k,input.type==='checkbox'?input.checked:input.value];
 })),beltStyle:$('beltStyle').value,audio:readAudioForm(),battle:readBattleForm(),advanced:$('advancedToggle').checked,flags:$('flagsToggle').checked,replays:$('autoReplayToggle').checked,qualLaps:$('qualLaps').value,seed:$('seed').value,competitionLevel:$('competitionSelect').value,retire:$('retireToggle').checked,assistance:$('assistanceToggle').checked,realisticEscape:$('escapeRiskToggle').checked,finishGrace:$('finishGrace').value,driverCount:$('configCount').value,autoRace:$('autoRace').checked,wallRestitution:+$('wallRestitution').value/100,ballRestitution:+$('ballRestitution').value/100,wallFriction:+$('wallFriction').value/100,basePace:$('basePace').value,drivers})}
$('settingsNav').onclick=e=>{
 const button=e.target.closest('[data-section]');if(!button)return;
 const section=$(button.dataset.section);
 for(const item of $('settingsNav').children)item.setAttribute('aria-current',String(item===button));
 if(section.tagName==='DETAILS')section.open=true;
 section.scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});
};
$('settingsBtn').onclick=()=>{applyForm(prefs);$('settingsNote').textContent='Aplicar inicia uma nova sessão e limpa o grid e o replay temporário.';$('settings').showModal();$('settings').scrollTop=0;for(const item of $('settingsNav').children)item.setAttribute('aria-current',String(item.dataset.section==='rulesGroup'))};
$('closeSettings').onclick=()=>$('settings').close();$('defaultsBtn').onclick=()=>applyForm(settingsFrom({...prefs,graphics:graphicSettings(),audio:AUDIO_DEFAULTS,beltStyle:BELT_DEFAULT,drivers:defaultDrivers(),qualLaps:2,seed:2026,competitionLevel:'arcade',battle:battleSettings(),obstacleMix:obstacleMix(),finishGrace:45,autoRace:true,wallRestitution:.64,ballRestitution:.72,wallFriction:.18,basePace:1.65}));
$('randomizeBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let draft=formSettings(),seed=Math.floor(Math.random()*2147483646)+1;draft.drivers=randomizeDrivers(draft.drivers,seed,draft.driverCount,{colors:$('randomColors').checked});draft.seed=seed;applyForm(draft);$('settingsNote').textContent='Esferas ativas e obstáculos sorteados. Salve para aplicar.'};
$('settingsForm').onsubmit=e=>{e.preventDefault();const draft=formSettings();let next=track;
 try{if(track.config.id!==draft.track||(draft.track!==ADVENTURE_ID&&track.layoutSeed!==draft.seed)||track.randomCount!==draft.obstacles||track.advanced!==draft.advanced||track.competitionLevel!==draft.competitionLevel||JSON.stringify(track.obstacleMix)!==JSON.stringify(draft.obstacleMix))next=buildSelected(draft.track,draft,track)}
 catch{$('settingsNote').textContent='O circuito não comporta esta configuração de obstáculos.';return}
 if(renderer){renderer.monitor=$('fpsMonitor').checked;try{localStorage.setItem('marble-fps',JSON.stringify(renderer.monitor))}catch{}}
 prefs=draft;updateAudioButton();if(prefs.audio.enabled)raceAudio.unlock();if(track!==next){track=next;manual=-1;renderer?.setTrack(track)}let saved=save();createRace();$('settings').close();toast(saved?'Configurações salvas neste navegador.':'Configurações aplicadas; armazenamento indisponível.')};
$('exportBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let blob=new Blob([JSON.stringify({version:4,...formSettings()},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='arena-marble-config.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('importFile').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{if(file.size>100000)throw Error('Arquivo muito grande.');let raw=JSON.parse(await file.text());if(!Array.isArray(raw.drivers)||raw.drivers.length<1||raw.drivers.length>MAX_DRIVERS)throw Error('Esperadas de 1 a 22 esferas.');if(raw.driverCount===undefined&&raw.drivers.length<MAX_DRIVERS)raw.driverCount=raw.drivers.length;let p=settingsFrom(raw);applyForm(p);$('settingsNote').textContent='Configuração importada. Clique em Salvar para aplicar pista, regulamento e esferas.'}catch(err){$('settingsNote').textContent='Não foi possível importar: '+err.message}finally{e.target.value=''}};
const modeField=$('challengeMode'),levelField=$('chaosLevel');
const terrainTypes=[...MEGA,'seesaw','wave','elevator','suspension','trap','vortex','drop','coaster'];
function infoTip(parent,name,description){
 const btn=document.createElement('button'),tip=document.createElement('span');
 btn.type='button';btn.className='infoTip';btn.textContent='i';btn.setAttribute('aria-label','Sobre '+name);
 tip.className='tipText';tip.hidden=true;tip.textContent=description;
 btn.onclick=e=>{e.preventDefault();tip.hidden=!tip.hidden;btn.setAttribute('aria-expanded',String(!tip.hidden))};
 parent.append(btn,tip);
}
function addGroup(root,name,ids,defs){
 const box=document.createElement('details'),title=document.createElement('summary'),list=document.createElement('div');
 box.open=!root.children.length;title.textContent=name;box.append(title);root.append(box);
 const all=document.createElement('button');all.type='button';all.className='button secondary';all.textContent='Marcar / limpar grupo';
 all.onclick=()=>{const items=[...list.querySelectorAll('input:not(:disabled)')],value=items.some(i=>!i.checked);items.forEach(i=>i.checked=value);refreshChallenges()};
 box.append(all,list);list.className='module-grid';
 for(const id of ids){
  const row=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.value=id;label.append(input,defs[id][0]);row.append(label);infoTip(row,...defs[id]);list.append(row);
 }
}
addGroup($('moduleList'),'Megaestruturas · Extreme',MEGA,MODULES);
addGroup($('moduleList'),'Mecanismos',['pendulum','crusher','piston','hammers','rollers','pinball','avalanche','paddle','doors'],MODULES);
addGroup($('moduleList'),'Velocidade e trajetórias',['spring','catapult','cannon','conveyor','turntable','destiny','pins','maze'],MODULES);
addGroup($('moduleList'),'Piso e forças',['ice','rubber','fan','magnet','ricochet'],MODULES);
addGroup($('moduleList'),'Zonas de caos',Object.keys(CHAOS_ZONES),MODULES);
addGroup($('eventList'),'Catástrofes',['solar','implosion','polarity','tsunami'],EVENTS);
addGroup($('moduleList'),'Estruturas · Extreme',terrainTypes.filter(id=>!MEGA.includes(id)),MODULES);
addGroup($('eventList'),'Clima e forças',['wind','quake','rain','snow','moon','heavy','field','whirl','blackout'],EVENTS);
addGroup($('eventList'),'Ações coletivas',['boost','reverse','eruption','rush','rainItems'],EVENTS);
const selectedItems=id=>[...$(id).querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value);
function originalEvents(){return modeField.value==='original'?[...$('eventList').querySelectorAll('input:checked')].map(x=>x.value):selectedItems('eventList')}
function changePane(id){
 for(const btn of $('obstacleForm').querySelectorAll('[data-pane]')){
  const active=btn.dataset.pane===id;btn.setAttribute('aria-pressed',String(active));$(btn.dataset.pane).hidden=!active;
 }
}
for(const btn of $('obstacleForm').querySelectorAll('[data-pane]'))btn.onclick=()=>changePane(btn.dataset.pane);
function refreshChallenges(){
 const original=modeField.value==='original';
 levelField.disabled=original;
 $('challengeHint').textContent=original?'Somente obstáculos tradicionais. Os módulos e eventos ficam desligados.':(modeField.value==='extreme'?'Inclui estruturas que alteram o piso. ':'Mantém o relevo original. ')+'O número indica o máximo de setores, conforme espaço livre.'+(!prefs.advanced?' Ative a física avançada para saltos.':'');
 for(const btn of $('obstacleForm').querySelectorAll('[data-pane]'))btn.disabled=original&&btn.dataset.pane!=='classicPane';
 if(original)changePane('classicPane');
 for(const item of $('moduleList').querySelectorAll('input'))item.disabled=original||(terrainTypes.includes(item.value)&&modeField.value!=='extreme')||(!prefs.advanced&&['catapult','spring'].includes(item.value));
 for(const item of $('eventList').querySelectorAll('input'))item.disabled=original||(item.value==='rainItems'&&!prefs.battle.enabled)||(!prefs.advanced&&['moon','heavy','eruption'].includes(item.value))||(item.value==='reverse'&&!selectedItems('moduleList').includes('conveyor'));
 for(const item of $('eventList').querySelectorAll('input')){
  const label=item.parentElement;
  label.lastChild.textContent=EVENTS[item.value][0]+(!original&&item.disabled?(item.value==='reverse'?' · requer esteiras':item.value==='rainItems'?' · requer Battle':' · requer física avançada'):'');
 }
 $('challengeSummary').textContent=($('obstacleTotal').value||0)+' obstáculos · '+selectedItems('moduleList').length+' tipos de módulo · '+selectedItems('eventList').length+' eventos';
}
$('obstacleForm').addEventListener('change',refreshChallenges);
infoTip(modeField.parentElement,'Perfil','Original preserva as peças fixas. Desafios adiciona mecanismos e forças. Extreme também permite plataformas móveis.');
infoTip(levelField.parentElement,'Intensidade','A intensidade limita a quantidade e muda a velocidade dos mecanismos. Não altera o nível de competição.');

// Composição de obstáculos: o total é separado dos tipos, mantendo a escolha exata.
for(const type of OBSTACLE_TYPES){
 const label=document.createElement('label'),input=document.createElement('input');input.type='number';input.min=0;input.max=25;input.step=1;input.id='obstacleCount-'+type;input.required=true;input.value=0;label.textContent=ELEMENTS[type].name;label.append(input);infoTip(label,ELEMENTS[type].name,({boost:'Aumenta a velocidade.',brake:'Reduz a velocidade.',pin:'Desvia em um ponto fixo.',moving:'Cruza a pista lateralmente.',rotor:'Barra que gira no centro.',gate:'Abre e fecha uma passagem.',deflector:'Cunha que desvia a trajetória.',jump:'Permite saltar com física avançada.',fork:'Dois lados alternam entre acelerar e frear.',chicane:'Desvios alternados em sequência.',bumpers:'Dois pinos com rebote forte.',sweeper:'Martelo com passagem pelas laterais.'})[type]);$('obstacleCounts').append(label);input.oninput=updateObstacleDraft;
}
function updateObstacleDraft(){
 const custom=$('obstacleMode').value==='custom',total=Number($('obstacleTotal').value),sum=OBSTACLE_TYPES.reduce((n,k)=>n+Number($('obstacleCount-'+k).value||0),0);
 $('obstacleCustom').hidden=!custom;$('obstacleTotal').readOnly=custom;
 if(custom)$('obstacleTotal').value=sum;
 $('obstacleCountStatus').textContent=sum+' / 25 selecionados';$('obstacleCountStatus').dataset.invalid=String(custom&&sum>25);$('applyObstacleTypes').disabled=custom&&sum>25;
 $('obstacleNote').textContent=custom&&sum>25?'Retire '+(sum-25)+' peças para voltar ao limite.':'';
 refreshChallenges();
}
function fillObstacleCounts(counts){for(const k of OBSTACLE_TYPES)$('obstacleCount-'+k).value=counts[k]||0;updateObstacleDraft()}
$('obstacleTypesBtn').onclick=()=>{
 const c=challengeSettings(prefs.obstacleMix.challenge??{mode:track.config.adventureSeed?'extreme':'original',level:track.config.chaos});
 $('varyWeather').checked=c.vary;$('combineWeather').checked=c.combine;$('localWeather').checked=c.local;$('weatherQuality').value=c.quality;
 modeField.value=c.mode;levelField.value=c.level;
 for(const [root,ids] of [['moduleList',c.modules],['eventList',c.events]])for(const i of $(root).querySelectorAll('input'))i.checked=ids.includes(i.value);
 changePane('classicPane');
 $('obstacleTotal').value=prefs.obstacles;$('obstacleMode').value=prefs.obstacleMix.mode;$('obstacleDistribution').value=prefs.obstacleMix.distribution;
 fillObstacleCounts(prefs.obstacleMix.counts);$('obstacleNote').textContent='';$('obstacleDialog').showModal();
};
$('obstacleMode').onchange=updateObstacleDraft;$('obstacleTotal').oninput=updateObstacleDraft;
for(const [id,kind] of [['onlyBoost','boost'],['onlyBrake','brake']])$(id).onclick=()=>fillObstacleCounts({[kind]:clamp(Math.round(+$('obstacleTotal').value)||0,0,25)});
$('mixObstacles').onclick=()=>{const n=clamp(Math.round(+$('obstacleTotal').value)||0,0,25);fillObstacleCounts(Object.fromEntries(OBSTACLE_TYPES.map((k,i)=>[k,Math.floor(n/OBSTACLE_TYPES.length)+Number(i<n%OBSTACLE_TYPES.length)])))};
$('clearObstacles').onclick=()=>fillObstacleCounts({});
$('closeObstacleTypes').onclick=$('cancelObstacleTypes').onclick=()=>$('obstacleDialog').close();
$('obstacleForm').onsubmit=e=>{
 e.preventDefault();const count=clamp(Math.round(+$('obstacleTotal').value)||0,0,25),counts=Object.fromEntries(OBSTACLE_TYPES.map(k=>[k,Number($('obstacleCount-'+k).value)]));
 if($('obstacleMode').value==='custom'&&Object.values(counts).reduce((a,b)=>a+b,0)!==count)return;
 const previous=prefs;prefs=settingsFrom({...prefs,obstacles:count,obstacleMix:{challenge:{mode:modeField.value,level:+levelField.value,modules:[...$('moduleList').querySelectorAll('input:checked')].map(x=>x.value),events:originalEvents(),vary:$('varyWeather').checked,combine:$('combineWeather').checked,local:$('localWeather').checked,quality:$('weatherQuality').value},mode:$('obstacleMode').value,distribution:$('obstacleDistribution').value,counts}});
 if(!setTrack(prefs.track)){prefs=previous;updateOptions();$('obstacleNote').textContent='Não foi possível distribuir nesta pista.';return}
 $('obstacleDialog').close();toast(track.sections.length+' setores especiais · '+track.placedRandomCount+' de '+count+' obstáculos posicionados'+(track.placedRandomCount<count?' · limite de espaço seguro':''));
};
for(const preset of ['apocalypsePreset','megaPreset']){
 $(preset).onclick=()=>{
  const all=preset==='apocalypsePreset';
  $('varyWeather').checked=$('combineWeather').checked=all;$('localWeather').checked=false;
  modeField.value='extreme';levelField.value=all?'7':'2';
  for(const item of $('moduleList').querySelectorAll('input'))item.checked=all||MEGA.includes(item.value);
  for(const item of $('eventList').querySelectorAll('input'))item.checked=all;
  $('obstacleMode').value='mixed';$('obstacleTotal').value=all?'4':'0';
  updateObstacleDraft();changePane('modulePane');
  $('moduleList').firstElementChild.open=true;
  $('challengeHint').textContent=all?'Todos os tipos e eventos compatíveis. Até 80 setores e 4 obstáculos tradicionais.':'Até 8 megaestruturas, sem eventos ou obstáculos aleatórios tradicionais.';
 };
}
$('enablePowers').onclick=()=>{
 $('battleEnabled').checked=true;
 for(const [id,p] of Object.entries(POWERS)){
  $('power-'+id+'-enabled').checked=true;
  if(+$('power-'+id+'-weight').value===0)$('power-'+id+'-weight').value=p.weight;
 }
};
$('findPower').oninput=()=>{
 const clean=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 for(const row of $('powerConfig').children)row.style.display=clean(row.firstChild.textContent).includes(clean($('findPower').value))?'':'none';
};
function fillBattleForm(raw){
 $('findPower').value='';
 const p=battleSettings(raw);$('battleEnabled').checked=p.enabled;$('battleAutomatic').checked=p.automatic;$('battleRows').value=p.rows;$('battleDistribution').value=p.distribution;$('battleRespawn').value=p.respawn;$('battleCooldown').value=p.cooldown;$('battleStrategy').value=Math.round(p.strategy*100);$('battleBalanced').checked=p.balanced;$('battleDiscard').checked=p.discard;$('battleVisual').checked=p.visual;$('battleReveal').checked=p.reveal;$('battlePortalSeconds').value=p.portalSeconds;$('battleSound').checked=p.sound;
 const root=$('powerConfig');root.replaceChildren();
 for(const [id,def] of Object.entries(POWERS)){
  const row=document.createElement('div');row.className='power-config-row';const toggle=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=p.powers[id].enabled;check.id='power-'+id+'-enabled';toggle.className='toggle';toggle.append(check,def.icon+' '+def.name);row.append(toggle);
  for(const [key,title,min,max,step] of [['duration','Duração (s)',.3,id==='freeze'?1.5:12,'any'],['strength','Força',.5,1.5,'any'],['weight','Peso',0,30,'any']]){
   const label=document.createElement('label'),input=document.createElement('input');input.type='number';input.id='power-'+id+'-'+key;input.min=min;input.max=max;input.step=step;input.value=p.powers[id][key];input.required=true;label.textContent=title;label.append(input);row.append(label);
  }
  root.append(row);
 }
}
function readBattleForm(){
 const powers=Object.fromEntries(Object.keys(POWERS).map(id=>[id,{enabled:$('power-'+id+'-enabled').checked,duration:+$('power-'+id+'-duration').value,strength:+$('power-'+id+'-strength').value,weight:+$('power-'+id+'-weight').value}]));
 return battleSettings({enabled:$('battleEnabled').checked,automatic:$('battleAutomatic').checked,rows:+$('battleRows').value,distribution:$('battleDistribution').value,layoutSeed:formBase?.battle?.layoutSeed??prefs.battle.layoutSeed,respawn:+$('battleRespawn').value,cooldown:+$('battleCooldown').value,strategy:+$('battleStrategy').value/100,balanced:$('battleBalanced').checked,discard:$('battleDiscard').checked,visual:$('battleVisual').checked,reveal:$('battleReveal').checked,portalSeconds:+$('battlePortalSeconds').value,sound:$('battleSound').checked,powers});
}
function updatePowerHud(b){
 const frame=replay.playing?.clip?.frames?.[replay.playing.index],subject=frame?frame.balls.find(x=>x.id===b.id):b,st=subject?.battle;
 $('powerHud').hidden=!race.battle||!st||prefs.graphicsMode==='clean';if($('powerHud').hidden)return;
 const effects=Object.keys(st.effects).filter(k=>st.effects[k].until>(frame?.time??race.time)),status=effects.length?'Ativo: '+effects.map(k=>POWERS[k]?.name||k).join(' · '):st.last;
 const signature=JSON.stringify([b.id,st.inventory,status,st.personality]);if(signature===lastPowerHud)return;lastPowerHud=signature;
 $('powerHudName').textContent=b.name+' · '+st.inventory.length+'/2 · '+st.personality;$('powerHudStatus').textContent=status;
 paintSlots($('powerSlots'),st);
}
function paintSlots(list,st){
 list.replaceChildren();for(let i=0;i<2;i++){const def=POWERS[st.inventory[i]],slot=document.createElement('div'),icon=document.createElement('b'),name=document.createElement('span');slot.className='power-slot';slot.style.setProperty('--power-color',def?.color||'#526477');icon.textContent=def?.icon||'—';name.textContent=def?.name||'Vazio';slot.title=name.textContent;slot.append(icon,name);list.append(slot)}
}
const raceAudio=new RaceAudio();let audioPreviewUntil=0;
function readAudioForm(){return audioSettings(Object.fromEntries(['enabled','spatial','crowdEnabled','rollingEnabled','beltEnabled','master','impacts','crowd','cues','rolling','belt'].map(k=>[k,['enabled','spatial','crowdEnabled','rollingEnabled','beltEnabled'].includes(k)?$('audio-'+k).checked:Number($('audio-'+k).value)])))}
function unlockAudio(){if(prefs.audio.enabled)raceAudio.unlock()}
document.addEventListener('pointerdown',unlockAudio,{passive:true});
document.addEventListener('keydown',unlockAudio,{passive:true});
$('audioPreview').onclick=async()=>{if(!await raceAudio.unlock())return;await raceAudio.loading;const p=readAudioForm();audioPreviewUntil=performance.now()+400;raceAudio.level(raceAudio.master,p.master/100,.01);raceAudio.sample('ball',p.impacts/100*.65);};
$('audioMute').onclick=async()=>{prefs.audio.enabled=!prefs.audio.enabled;save();if(prefs.audio.enabled)await raceAudio.unlock();else raceAudio.silence();updateAudioButton()};
function updateAudioButton(){$('audioMute').textContent=prefs.audio.enabled?'🔊 Som':'🔇 Som';$('audioMute').setAttribute('aria-pressed',String(prefs.audio.enabled))}
updateAudioButton();
let lastSoundRace=null,soundSession=0;
function updateRaceAudio(picture,transition){
 if(performance.now()<audioPreviewUntil)return;
 if(lastSoundRace!==race){lastSoundRace=race;soundSession++}
 const view=picture||race;
 raceAudio.update(view,track,renderer,{...prefs.audio,battle:prefs.battle.sound},{key:soundSession+':'+race.serial+':'+(picture?picture.replayPlan.key:'live'),replay:!!picture,paused:transition.hold||!!replay.playing?.paused,muted:studio.audioActive()||document.hidden||$('trackEditor').open||(!picture&&race.catchup&&!arrivalWindow(race))});
}
function drawMap(picture=race){
 if(!prefs.showMap)return;
 const cv=$('map'),w=240,h=168;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const ctx=cv.getContext('2d');
 if(mapCache?.track!==track){
  const samples=track.samples,bounds=[...samples,...(track.routes||[]).flatMap(r=>r.points)].reduce((a,p)=>[Math.min(a[0],p.x),Math.max(a[1],p.x),Math.min(a[2],p.z),Math.max(a[3],p.z)],[Infinity,-Infinity,Infinity,-Infinity]),[minX,maxX,minZ,maxZ]=bounds;
  const scale=Math.min((w-24)/(maxX-minX),(h-24)/(maxZ-minZ)),x=p=>w/2+(p.x-(minX+maxX)/2)*scale,y=p=>h/2+(p.z-(minZ+maxZ)/2)*scale;
  const bg=document.createElement('canvas');bg.width=w;bg.height=h;const g=bg.getContext('2d');g.beginPath();samples.forEach((p,i)=>i?g.lineTo(x(p),y(p)):g.moveTo(x(p),y(p)));g.closePath();g.strokeStyle='#d9e5ee';g.lineWidth=8;g.lineJoin='round';g.stroke();g.strokeStyle='#526477';g.lineWidth=4;g.stroke();
  for(const r of track.routes||[]){g.beginPath();r.points.forEach((p,i)=>i?g.lineTo(x(p),y(p)):g.moveTo(x(p),y(p)));g.strokeStyle=r.delta<0?'#35dfb2':'#ffc35f';g.lineWidth=2.5;g.stroke()}
  for(let i=0;i<samples.length;i+=3){let p=samples[i];if(p.lift||p.boost>0){g.fillStyle=p.lift?'#ffcf62':'#35dfb2';g.fillRect(x(p)-1,y(p)-1,2,2)}}
  for(const o of track.obstacles){
   const fork=track.at(o.s);g.fillStyle=ELEMENTS[o.type]?.color||'#35dfb2';const size=['fork','jump','chicane'].includes(o.type)?5:3;g.fillRect(x(fork)-size/2,y(fork)-size/2,size,size);
  }
  const p=track.at(0),a=track.at(track.length*.035);courseMarker(g,x(p),y(p),p.tx,p.tz);courseMarker(g,x(a),y(a),a.tx,a.tz,true);mapCache={track,bg,x,y};
 }
 ctx.clearRect(0,0,w,h);ctx.drawImage(mapCache.bg,0,0);
 const {x,y}=mapCache;
 for(const c of picture.battle?.capsules||[]){const p=track.at(c.s);ctx.fillStyle=c.readyAt<=picture.time?'#64e8ff':'#526477';ctx.fillRect(x(p)-2,y(p)-2,4,4)}
 const leader=picture.standings()[0],active=picture.balls.filter(b=>!['waiting','retired','finished','eliminated'].includes(b.status));
 // Mapa considera a posição lateral real, com líder e esfera escolhida destacados.
 const ordered=active.sort((a,b)=>Number(a.id===selected||a.id===leader.id)-Number(b.id===selected||b.id===leader.id));
 for(let b of ordered){const world=trackForBall(track,b).point(b.s,b.x),p={x:world[0],z:world[2]},chosen=b.id===selected,first=b.id===leader.id;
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
  n.textContent=String(i+1).padStart(2,'0');const config=catalog().find(c=>c.id===id);name.textContent=config?trackLabel(config):id;
  remove.type='button';remove.textContent='Remover';remove.onclick=()=>{roundDraft.splice(i,1);renderDraftRounds()};li.append(n,name,remove);list.append(li);
 });
 $('addRound').disabled=roundDraft.length>=MAX_ROUNDS;
}
function draftSeason(){
 $('champOverview').hidden=true;$('seasonForm').hidden=false;$('seasonError').textContent='';
 $('seasonLaps').value=prefs.laps;$('seasonQual').value=1;$('seasonObstacles').value=prefs.obstacles;$('seasonPoints').value=DEFAULT_POINTS.join(',');
 groupedTracks($('roundTrack'));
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
  n.textContent=String(i+1).padStart(2,'0');name.textContent=trackLabel(c);status.textContent=result?(result.rows[0]?.status==='finished'?result.rows[0].name:'Sem vencedor'):i===season.results.length?'Próxima':'A disputar';li.append(n,name,status);calendar.append(li)
 });
 rank.drivers.forEach((d,i)=>{const row=document.createElement('tr');td(row,i+1);td(row,driverCell(d));td(row,d.points);td(row,d.wins);td(row,d.podiums);td(row,d.dnf);drows.append(row)});
 rank.teams.forEach((team,i)=>{const row=document.createElement('tr');td(row,i+1);td(row,team.name);td(row,team.points);td(row,team.wins);trows.append(row)});
 $('nextRound').disabled=complete;$('nextRound').textContent=complete?'Temporada concluída':'Iniciar etapa '+(season.results.length+1)+' · classificação';
}
function openChamp(){renderChamp();reveal($('championship'))}
$('champBtn').onclick=openChamp;$('closeChamp').onclick=()=>$('championship').close();
$('newSeason').onclick=draftSeason;$('cancelSeason').onclick=()=>archive.season?renderChamp():$('championship').close();
$('gpCalendarPreset').onclick=()=>{roundDraft=GP_TRACKS.map(t=>t.id);renderDraftRounds()};
$('originalCalendarPreset').onclick=()=>{roundDraft=trackGroups(catalog()).find(g=>g.id==='original').tracks.map(t=>t.id);renderDraftRounds()};
$('addRound').onclick=()=>{if(roundDraft.length<MAX_ROUNDS){roundDraft.push($('roundTrack').value);renderDraftRounds()}};
$('seasonForm').onsubmit=e=>{
 e.preventDefault();try{
  const rounds=roundDraft.map(id=>catalog().find(t=>t.id===id));
  if(rounds.some(t=>!t))throw Error('Um circuito não está disponível.');
  const laps=clamp(Math.floor(+$('seasonLaps').value)||1,1,30),qualLaps=clamp(Math.floor(+$('seasonQual').value)||1,1,5),obstacles=clamp(Math.floor(+$('seasonObstacles').value)||0,0,25);
  const rules={...prefs,laps,qualLaps,obstacles,obstacleMix:resizeObstacleMix(prefs.obstacleMix,obstacles),autoRace:true,raceFormat:'classic'};delete rules.drivers;delete rules.track;
  for(let i=0;i<rounds.length;i++)makeTrack(rounds[i],1+((prefs.seed-1+i*7919)%2147483646),obstacles,prefs.advanced,prefs.competitionLevel,prefs.obstacleMix);
  const season=makeSeason({name:$('seasonName').value,rounds,drivers:prefs.drivers.slice(0,prefs.driverCount),rules,points:parsePoints($('seasonPoints').value),teams:[...$('teamFields').querySelectorAll('input')].map(el=>el.value),fastestBonus:$('seasonBonus').checked});
  if(archive.season){archive.previous.unshift(archive.season);archive.previous.length=Math.min(6,archive.previous.length)}
  archive.season=season;const saved=persistArchive();renderChamp();toast(saved?'Temporada criada.':'Temporada criada apenas nesta sessão.');
 }catch(error){$('seasonError').textContent=error.message}
};
$('nextRound').onclick=()=>{
 const season=archive.season,index=season.results.length,config=season.rounds[index];if(!config)return;
 const seed=1+((season.rules.seed-1+index*7919)%2147483646);
 const nextPrefs=settingsFrom({...prefs,...season.rules,battle:season.rules.battle??battleSettings(),obstacleMix:season.rules.obstacleMix??obstacleMix(),competitionLevel:season.rules.competitionLevel??'custom',seed,track:config.id,drivers:season.roster,driverCount:season.roster.length,autoRace:true,raceFormat:'classic'});
 let next;try{next=buildSelected(config.id,nextPrefs,null,true,config)}catch(err){toast('Não foi possível montar a etapa.');return}
 prefs=nextPrefs;track=next;manual=-1;renderer?.setTrack(track);createRace();save();
 race.roundToken={id:season.id,index};$('championship').close();buttonMode('broadcast');startSession('qual');
};
function renderRecords(){
 const body=$('recordRows'),filter=$('recordFilter').value;body.replaceChildren();
 const rows=archive.records.filter(r=>!filter||r.trackId===filter).sort((a,b)=>a.trackName.localeCompare(b.trackName)||a.best-b.best);
 if(!rows.length){const tr=document.createElement('tr');td(tr,'Nenhum tempo registrado').colSpan=4;body.append(tr)}
 rows.forEach(r=>{const tr=document.createElement('tr');td(tr,trackLabel({id:r.trackId,name:r.trackName}));td(tr,r.name);td(tr,formatTime(r.best));td(tr,r.obstacles+' peças · '+r.seed+(r.competitionLevel?' · '+(COMPETITION_LABELS[r.competitionLevel]||'Personalizado'):'')+(r.advanced?' · 3D':' · Clássica')+(r.revision||r.key?.split('|')[0]?' · V'+(r.revision||r.key.split('|')[0]):''));body.append(tr)})
}
function openHistory(){
 const s=$('historyStats'),body=$('historyRows'),previous=$('seasonArchive'),filter=$('recordFilter');s.replaceChildren();body.replaceChildren();previous.replaceChildren();filter.replaceChildren();
 metric(s,'Sessões registradas',archive.history.length);metric(s,'Recordes de layout',archive.records.length);metric(s,'Temporadas',archive.previous.length+(archive.season?1:0));
 groupedTracks(filter,[...new Map(archive.records.map(r=>[r.trackId,{id:r.trackId,name:r.trackName}])).values()],'Todos os circuitos');renderRecords();
 for(const result of archive.history){
  const row=document.createElement('tr'),winner=result.rows[0],modeName=result.battleEnabled?'Marble Battle':result.raceFormat==='combat'?'Combate':({race:'Corrida',qual:'Classificação',test:'Teste'}[result.mode]||'Prova');
  td(row,trackLabel({id:result.trackId,name:result.trackName})+' · '+modeName+(result.competitionLevel?' · '+(COMPETITION_LABELS[result.competitionLevel]||'Personalizado'):''));td(row,winner?.status==='finished'?winner.name:'—');td(row,formatTime(result.quickest?.best??Infinity));td(row,result.rows.filter(r=>r.status==='finished').length+'/'+result.rows.length+' · '+formatTime(result.duration));body.append(row);
 }
 if(!archive.history.length){const row=document.createElement('tr');td(row,'Ainda não há sessões concluídas.').colSpan=4;body.append(row)}
 for(const season of archive.previous){const row=document.createElement('div'),rank=seasonStandings(season);row.textContent=season.name+' · '+season.results.length+'/'+season.rounds.length+' etapas · '+(season.results.length?rank.drivers[0].name+' ('+rank.drivers[0].points+' pts)':'Sem resultados');previous.append(row)}
 if(!archive.previous.length)previous.textContent='Nenhuma temporada arquivada.';
 reveal($('history'))
}
$('historyBtn').onclick=openHistory;$('closeHistory').onclick=()=>$('history').close();$('recordFilter').onchange=renderRecords;
$('backupArchive').onclick=()=>downloadJSON({version:1,...archive},'arena-marble-resultados.json');

// Studio: coordenadas em metros independentes do zoom, peças ancoradas ao progresso da volta.
let editorSketch=false,sketchOrder=[];
let editorPoints=[],editorFeatures=[],editorValidated=null,editorGeometry=null,editorBaseMidLift,editorBaseMidLiftProfile,editorSpeedway,selectedElement=-1,editorTool='draw',pendingStart=null,historyEditor=[],editorProfiles=[],editorIssues=[],selectedPoint=-1,placingElement=false,movingElement=false,previewRenderer=null,previewTrack=null,previewTimer=null,previewAngle=.8;
const editor=$('editorCanvas'),ec=editor.getContext('2d'),EW=editor.width,EH=editor.height;
const view={x:0,z:0,zoom:2};let gesture=null,touches=new Map();
const zoomLimit=v=>clamp(v,.018,16),toScreen=([x,z])=>[EW/2+(x-view.x)*view.zoom,EH/2+(z-view.z)*view.zoom];
const fromScreen=(x,y)=>[view.x+(x-EW/2)/view.zoom,view.z+(y-EH/2)/view.zoom].map(v=>Math.round(v*1000)/1000);
const note=m=>$('editorNote').textContent=m;
const clone=v=>JSON.parse(JSON.stringify(v));
function snapshot(){historyEditor.push({points:clone(editorPoints),profiles:clone(editorProfiles),features:clone(editorFeatures),midLift:editorBaseMidLift,midLiftProfile:editorBaseMidLiftProfile,speedway:editorSpeedway,width:$('editorWidth').value,sketch:editorSketch,order:sketchOrder.slice(),height:$('editorHeight').value,lift:$('editorLiftStart').value,name:$('editorName').value,theme:$('editorTheme').value,obstacles:$('editorObstacles').value});if(historyEditor.length>50)historyEditor.shift()}
function editorInput(){return {name:$('editorName').value,points:editorPoints,pointProfiles:editorProfiles,roadWidth:+$('editorWidth').value,coordinateScale:1,height:+$('editorHeight').value,theme:$('editorTheme').value,liftStart:+$('editorLiftStart').value/100,midLift:editorBaseMidLift,midLiftProfile:editorBaseMidLiftProfile,speedway:editorSpeedway,features:editorFeatures,randomObstacles:clamp(Math.round(+$('editorObstacles').value)||0,0,25)}}
function buildGeometry(){
 editorValidated=null;
 if(editorSketch){editorGeometry=null;editorIssues=[];return}
 try{const result=inspectFeatures({...editorInput(),name:$('editorName').value||'Rascunho'});editorGeometry=result.track;editorIssues=result.issues}
 catch(e){editorGeometry=null;editorIssues=editorFeatures.map(()=> 'Ajuste primeiro o traçado.')}
}
function changed(msg='Projeto alterado. Valide antes de salvar.',geometry=true){
 buildGeometry();pendingStart=null;note(msg);drawEditor();renderElements();pointFields();queuePreview();
}
function queuePreview(){
 clearTimeout(previewTimer);if($('previewPanel').hidden||!$('trackEditor').open)return;
 previewTimer=setTimeout(renderPreview,260);
}
function renderPreview(){
 if($('previewPanel').hidden||!$('trackEditor').open)return;
 try{
  if(!editorGeometry)throw Error('Desenhe um traçado válido para visualizar.');
  if(!previewRenderer)previewRenderer=new Renderer($('editorScene'),$('editorLabels'));
  if(previewTrack!==editorGeometry){
   const raw=editorInput(),features=raw.features.filter((f,i)=>!editorIssues[i]);
   // A prévia omite as peças sinalizadas; a geometria é a mesma do motor.
   const config=draftConfig({...raw,features,name:raw.name||'Prévia'});
   let t;try{t=makeTrack(config,prefs.seed,raw.randomObstacles,true)}catch{t=makeTrack(config,prefs.seed,0,true)}
   previewRenderer.setTrack(t);previewTrack=editorGeometry;
  }
  const t=previewRenderer.track,b={...prefs.drivers[0],status:'grid',s:(+$('previewFocus').value/100)*t.length,x:0,h:0,q:[0,0,0,1]},r={balls:[b],standings:()=>[b],time:0,state:'ready',mode:'test',serial:0,laps:1};
  previewRenderer.graphics=prefs.graphics;previewRenderer.beltStyle=activeBeltStyle();previewRenderer.previewFocus=+$('previewFocus').value/100;previewRenderer.previewAngle=previewAngle;previewRenderer.eye=null;
  previewRenderer.render(r,'preview',b.id,-1,.016,false);
  $('previewNote').textContent=editorIssues.some(Boolean)?'Prévia sem os elementos em vermelho. Corrija-os antes de salvar.':'Arraste o seletor para visitar diferentes trechos.';
 }catch(e){$('previewNote').textContent=e.message}
}
function pointFields(){
 const p=editorPoints[selectedPoint],profile=editorProfiles[selectedPoint]||{};
 $('pointInspector').hidden=!p;$('smoothPoint').disabled=editorSketch;
 if(!p)return;
 $('pointTitle').textContent='Ponto '+(selectedPoint+1)+' de '+editorPoints.length;
 $('pointX').value=+p[0].toFixed(2);$('pointZ').value=+p[1].toFixed(2);
 $('pointHeight').value=profile.height??'';$('pointWidth').value=profile.width??'';$('pointRadius').max=editorSpeedway?120:60;$('pointRadius').value=profile.radius??'';
}
function selectPoint(i){selectedPoint=i;pointFields();drawEditor()}
function hitElement(x,y){
 const t=editorGeometry;if(!t)return -1;let best=-1,d=24;
 editorFeatures.forEach((f,i)=>{const p=t.at(f.start*t.length),[a,b]=toScreen([p.x,p.z]),v=Math.hypot(a-x,b-y);if(v<d){d=v;best=i}});
 return best;
}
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
 const t=editorValidated?.track||editorGeometry,road=Math.max(3,(+$('editorWidth').value||7.2)*view.zoom);
 const path=editorSketch?sketchOrder.map(i=>editorPoints[i]).filter(Boolean):t?t.samples.filter((_,i)=>i%Math.max(1,Math.floor(1/(t.ds*view.zoom)))===0).map(p=>[p.x,p.z]):editorPoints;
 if(path.length>1){pathScreen(path,editorSketch?path.length===editorPoints.length:path.length>2);ec.strokeStyle=editorValidated?'#96bbc9':'#7d90a4';ec.lineWidth=editorSketch?2:road+3;ec.stroke();ec.strokeStyle='#304355';ec.lineWidth=editorSketch?1:road;ec.stroke();
  ec.strokeStyle='#dce7eb';ec.lineWidth=1;ec.setLineDash([5,6]);ec.stroke();ec.setLineDash([])}
 if(t){
  if(editorProfiles.some(p=>p?.width!=null)){
   const stride=Math.max(1,Math.floor(2/(t.ds*view.zoom))),samples=t.samples.filter((_,i)=>i%stride===0);
   const edges=[...samples.map(p=>[p.x+p.nx*p.width/2,p.z+p.nz*p.width/2]),...samples.slice().reverse().map(p=>[p.x-p.nx*p.width/2,p.z-p.nz*p.width/2])];
   pathScreen(edges,true);ec.fillStyle='#334a58';ec.fill();ec.strokeStyle='#b4c5cf';ec.lineWidth=1.5;ec.stroke();
  }
  pathScreen(zonePath(t,t.config.liftStart,.94));ec.strokeStyle='#ffc35f';ec.lineWidth=Math.max(3,road*.62);ec.stroke();
  for(const r of t.routes||[]){
   pathScreen(r.points.map(p=>[p.x,p.z]));ec.strokeStyle=r.delta<0?'#35dfb2':'#ffc35f';ec.lineWidth=Math.max(2.5,4.6*view.zoom);ec.stroke();
  }
  editorFeatures.forEach((f,i)=>{
   const meta=ELEMENTS[f.type],chosen=i===selectedElement,color=editorIssues[i]?'#ff5b6c':meta.color;
   if(meta.segment&&f.type!=='shortcut'){
    pathScreen(zonePath(t,f.start,f.end));ec.strokeStyle=color;ec.lineWidth=Math.max(chosen?9:4,road*(chosen?.93:.67));ec.globalAlpha=chosen?1:.82;ec.stroke();ec.globalAlpha=1;
   }
   const p=t.at(f.start*t.length),[x,y]=toScreen([p.x,p.z]);if(x<-20||y<-20||x>EW+20||y>EH+20)return;
   ec.fillStyle=color;ec.beginPath();ec.arc(x,y,chosen?9:6,0,Math.PI*2);ec.fill();if(chosen){ec.lineWidth=2;ec.strokeStyle='#fff';ec.stroke()}
   if((view.zoom>.45&&editorFeatures.length<50)||editorIssues[i]){ec.fillStyle='#09121c';ec.font='bold 9px system-ui';ec.textAlign='center';ec.textBaseline='middle';ec.fillText(editorIssues[i]?'!':i+1,x,y)}
  });
  if(pendingStart!==null){const p=t.at(pendingStart*t.length),[x,y]=toScreen([p.x,p.z]);ec.strokeStyle='#fff';ec.lineWidth=2;ec.beginPath();ec.arc(x,y,12,0,Math.PI*2);ec.stroke()}
  const p=t.at(0),[x,y]=toScreen([p.x,p.z]);ec.strokeStyle='#35dfb2';ec.lineWidth=3;
  ec.beginPath();ec.moveTo(x-p.nx*(road/2+5),y-p.nz*(road/2+5));ec.lineTo(x+p.nx*(road/2+5),y+p.nz*(road/2+5));ec.stroke()
 }
 // Controles menores quando se afasta a planta, sem poluir o mapa.
 editorPoints.forEach((p,i)=>{const [x,y]=toScreen(p);if(x<-10||y<-10||x>EW+10||y>EH+10)return;const r=editorTool==='elements'?3:editorPoints.length>60?4:6;
  ec.beginPath();ec.arc(x,y,i===0?7:r,0,Math.PI*2);ec.fillStyle=i===selectedPoint?'#ffd166':i===0?'#35dfb2':editorTool==='elements'?'#8299ac':'#d0e1eb';ec.fill();
  if(editorTool!=='elements'&&editorPoints.length<=60){ec.fillStyle='#09121c';ec.font='bold 9px system-ui';ec.textAlign='center';ec.textBaseline='middle';ec.fillText(editorSketch&&sketchOrder.includes(i)?sketchOrder.indexOf(i)+1:editorSketch?'•':i+1,x,y)}
 });
 ec.fillStyle='#a4b9ca';ec.font='12px system-ui';ec.textAlign='left';ec.textBaseline='alphabetic';ec.fillText(spacing+' m por quadrícula',12,EH-12);
 $('editorStats').textContent=(t?Math.round(t.length).toLocaleString('pt-BR')+' m · ':'')+editorPoints.length+' pontos · '+editorFeatures.length+' elementos manuais · '+Math.round(view.zoom*50)+'%';
 $('undoPoint').disabled=!historyEditor.length;$('connectSketch').disabled=!editorSketch||editorPoints.length<3;$('generateSketch').disabled=!editorSketch||editorPoints.length<3;for(const id of ['addElement','pickElement','autoPieces','suggestElement','validateTrack','saveTrack','exportTrack'])$(id).disabled=editorSketch;
 $('sketchStatus').textContent=editorSketch?(sketchOrder.length?sketchOrder.length+'/'+editorPoints.length+' pontos conectados':'Planta livre · '+editorPoints.length+' pontos isolados'):'Pista 3D · traçado conectado';
}
function setEditorTool(tool){
 editorTool=tool;pendingStart=null;placingElement=false;movingElement=false;editor.style.cursor=tool==='pan'?'grab':tool==='delete'?'not-allowed':'crosshair';
 document.querySelectorAll('[data-editor-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.editorTool===tool);b.setAttribute('aria-pressed',String(b.dataset.editorTool===tool))});
 $('editorHelp').textContent={draw:editorSketch?'Toque em qualquer local vazio para adicionar um ponto isolado.':'Toque para adicionar ao final do traçado; arraste um ponto para ajustar. O circuito fecha automaticamente.',connect:'Toque nos pontos na ordem em que a esfera deverá percorrer o circuito. A primeira marca será a largada.',select:'Toque ou arraste um ponto; ajuste altura, largura e raio no painel.',insert:'Toque perto de uma ligação para inserir um ponto entre os existentes.',delete:'Toque em um ponto de controle para removê-lo.',pan:'Arraste a planta para explorar. Use +/−, a roda do mouse ou dois dedos para zoom.',elements:'Toque num marcador para editar ou arraste para reposicionar. Use Marcar na planta para criar um novo.'}[tool];drawEditor()
}
function canvasPosition(e){
 const rect=editor.getBoundingClientRect(),scale=Math.min(rect.width/EW,rect.height/EH);
 return [(e.clientX-rect.left-(rect.width-EW*scale)/2)/scale,(e.clientY-rect.top-(rect.height-EH*scale)/2)/scale]
}
const hitPoint=(x,y)=>{let best=-1,d=24;editorPoints.forEach((p,i)=>{const [a,b]=toScreen(p),v=Math.hypot(a-x,b-y);if(v<d){best=i;d=v}});return best};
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
 const meta=ELEMENTS[$('elementType').value];$('elementEndLabel').hidden=!meta.segment;$('elementSideLabel').hidden=meta.segment&&$('elementType').value!=='shortcut'||!['shortcut','pin','deflector','gate','jump','fork','stand','boxes','camera','chicane','bumpers','sweeper'].includes($('elementType').value);const shortcut=$('elementType').value==='shortcut';$('elementRiseLabel').hidden=!shortcut&&$('elementType').value!=='lift';$('elementRise').min=shortcut?-18:0;$('elementRise').max=shortcut?25:30;$('elementSeparationLabel').hidden=!shortcut;$('elementPowerLabel').hidden=!['boost','brake','jump','fork','moving','rotor','gate','sweeper','bumpers','chicane'].includes($('elementType').value);$('elementCameraLabel').hidden=$('elementType').value!=='camera';
}
function selectElement(i){
 selectedElement=i;const f=editorFeatures[i];
 if(f){$('elementType').value=f.type;$('elementStart').value=(f.start*100).toFixed(2);$('elementEnd').value=((f.end??Math.min(.99,f.start+.08))*100).toFixed(2);$('elementSide').value=f.side===1?'1':'-1';$('elementRise').value=f.rise??8;$('elementSeparation').value=f.separation??14;$('elementPower').value=String([.65,1,1.35,1.65].reduce((a,b)=>Math.abs(b-(f.power??1))<Math.abs(a-(f.power??1))?b:a,1));$('elementCamera').value=f.cameraStyle||'low';elementFields()}
 renderElements();drawEditor()
}
function renderElements(){
 const list=$('elementList');list.replaceChildren();
 editorFeatures.forEach((f,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(i===selectedElement));const a=document.createElement('span'),name=document.createElement('strong'),c=document.createElement('span');
  name.style.color=editorIssues[i]?'#ff7888':ELEMENTS[f.type].color;name.textContent=(i+1)+'. '+ELEMENTS[f.type].name;
  a.append(name);if(editorIssues[i]){const err=document.createElement('small');err.textContent=editorIssues[i];err.className='element-issue';a.append(err);b.classList.add('invalid-element')}
  const r=f.type==='shortcut'?editorGeometry?.routes?.find(r=>Math.abs(r.feature.start-f.start)<.00001):null;c.textContent=r?(r.delta<0?'−':'+')+Math.abs(r.delta).toFixed(1)+' m':(f.start*100).toFixed(1)+'%'+(f.end!==undefined?'–'+(f.end*100).toFixed(1)+'%':'');if(r)b.title='Comprimento real '+r.length.toFixed(1)+' m; trecho principal '+r.mainLength.toFixed(1)+' m';b.append(a,c);b.onclick=()=>selectElement(i);list.append(b)
 });
 $('updateElement').disabled=selectedElement<0;$('removeElement').disabled=selectedElement<0;$('moveElement').disabled=selectedElement<0;
 const count=editorIssues.filter(Boolean).length;
 $('placementStatus').textContent=selectedElement>=0&&editorIssues[selectedElement]?'⚠ '+editorIssues[selectedElement]+' Use Posição segura ou reposicione.':count?count+' elemento(s) em vermelho. Corrija antes de salvar.':editorGeometry?'✓ Elementos em posições válidas.':'Desenhe o circuito para conferir posições.';
 $('placementStatus').classList.toggle('invalid',count>0);
}
function formElement(start=null,end=null){
 const type=$('elementType').value,meta=ELEMENTS[type],a=start??Number($('elementStart').value)/100,b=end??Number($('elementEnd').value)/100;
 return {type,start:a,...(type==='shortcut'?{side:+$('elementSide').value,separation:clamp(Number($('elementSeparation').value)||14,9,45),rise:clamp(Number($('elementRise').value)||0,-18,25)}:{}),...(meta.segment?{end:b,...(type==='lift'?{rise:clamp(Number($('elementRise').value)||0,0,30)}:{})}:{side:+$('elementSide').value,...(PIECE_SPANS[type]?{power:+$('elementPower').value||1}:{}),...(type==='camera'?{cameraStyle:$('elementCamera').value}:{})})};
}
function putElement(update=false,start=null,end=null){
 if(editorSketch){note('Gere a pista 3D antes de adicionar elementos.');return}
 const type=$('elementType').value,meta=ELEMENTS[type],a=start??Number($('elementStart').value)/100,b=end??Number($('elementEnd').value)/100;
 if(!(a>0&&a<1)||meta.segment&&!(b>a&&b<1)){note('Defina uma posição válida ou um início anterior ao fim (sem cruzar a largada).');return}
 if(!update&&editorFeatures.length>=EDITOR_LIMITS.features){note('Limite de '+EDITOR_LIMITS.features+' elementos atingido.');return}
 snapshot();const f=formElement(a,b);
 if(update){if(selectedElement<0)return;const old=editorFeatures[selectedElement];editorFeatures[selectedElement]=old.type===f.type?{...old,...f}:f}else{editorFeatures.push(f);selectedElement=editorFeatures.length-1}
 changed('Elemento registrado. Confira a cor e o motivo, se houver.',false);selectElement(selectedElement)
}
function pickAt(x,y){
 if(!placingElement&&!movingElement){const i=hitElement(x,y);if(i>=0){selectElement(i);return}}
 const u=nearestProgress(x,y);if(u===null){note('Toque mais perto do eixo da pista. Primeiro desenhe um traçado com pelo menos três pontos.');return}
 if(movingElement&&selectedElement>=0){const f=editorFeatures[selectedElement],len=f.end===undefined?0:f.end-f.start;if(u+len>=1){note('O trecho não pode cruzar a largada.');return}snapshot();editorFeatures[selectedElement]={...f,start:u,...(len?{end:u+len}:{})};movingElement=false;changed('Elemento reposicionado.');selectElement(selectedElement);return}
 const meta=ELEMENTS[$('elementType').value];
 if(!meta.segment){putElement(false,u);return}
 if(pendingStart===null){pendingStart=u;$('elementStart').value=(100*u).toFixed(2);note('Agora marque o fim do trecho no sentido da corrida.');drawEditor();return}
 const a=pendingStart;pendingStart=null;
 if(u<=a){note('O fim deve vir depois do início. Marque novamente o trecho.');drawEditor();return}
 putElement(false,a,u)
}
function validateDraft(){
 if(editorSketch)throw Error('Conclua o esboço em Gerar pista 3D antes de validar ou salvar.');
 const v=validateCircuit(editorInput(),{seed:prefs.seed,obstacles:editorInput().randomObstacles});
 editorValidated=v;editorGeometry=v.track;editorIssues=editorFeatures.map(()=>'');renderElements();queuePreview();
 drawEditor();note('Traçado válido · '+Math.round(v.track.length).toLocaleString('pt-BR')+' m · '+v.track.routes.length+' ramal(is) · '+v.track.obstacles.filter(o=>o.manual).length+' peças fixadas · '+v.track.randomCount+' aleatórias · '+v.track.tunnels.length+' túnel(is).');return v
}
function safeValidate(){try{return validateDraft()}catch(e){editorValidated=null;drawEditor();note(e.message);return null}}
function loadEditor(config,copyName=true){
 editorSketch=false;sketchOrder=[];
 editorPoints=worldPoints(config);editorProfiles=editorPoints.map((_,i)=>({...config.pointProfiles?.[i]}));selectedPoint=-1;editorFeatures=defaultFeatures(config);editorBaseMidLift=config.midLift;editorBaseMidLiftProfile=config.midLiftProfile;editorSpeedway=config.speedway;selectedElement=-1;historyEditor=[];pendingStart=null;
 $('editorName').value=(config.name+(copyName?' (cópia)':'')).slice(0,36);$('editorWidth').value=config.roadWidth??7.2;$('editorHeight').value=config.height;$('editorTheme').value=config.theme;$('editorLiftStart').value=(config.liftStart??.83)*100;
 $('editorObstacles').value=config.randomObstacles??prefs.obstacles;buildGeometry();setEditorTool('draw');fitEditor();renderElements();pointFields();queuePreview();note('Edite o traçado e os elementos. Valide antes de salvar.')
}
function openEditor(){
 groupedTracks($('editorPreset'));
 $('editorPreset').value=track.config.id;loadEditor(track.config);reveal($('trackEditor'))
}
$('elementType').replaceChildren();Object.entries(ELEMENTS).forEach(([v,e])=>addOption($('elementType'),v,e.name));for(const v of OBSTACLE_TYPES)addOption($('editorAutoType'),v,ELEMENTS[v].name);addOption($('editorAutoType'),'capsule',ELEMENTS.capsule.name);elementFields();
$('elementType').onchange=()=>{pendingStart=null;elementFields();drawEditor()};
$('editorBtn').onclick=openEditor;$('closeEditor').onclick=()=>$('trackEditor').close();
$('loadTemplate').onclick=()=>loadEditor(catalog().find(c=>c.id===$('editorPreset').value));
document.querySelectorAll('[data-editor-tool]').forEach(b=>b.onclick=()=>setEditorTool(b.dataset.editorTool));
$('pickElement').onclick=()=>{setEditorTool('elements');placingElement=true;note('Marque o novo elemento no mapa.');editor.scrollIntoView({block:'nearest',behavior:'smooth'})};
$('addElement').onclick=()=>putElement();$('updateElement').onclick=()=>putElement(true);$('removeElement').onclick=()=>{if(selectedElement<0)return;snapshot();editorFeatures.splice(selectedElement,1);selectedElement=-1;changed('Elemento removido.',false)};
$('togglePreview').onclick=()=>{$('previewPanel').hidden=!$('previewPanel').hidden;$('togglePreview').textContent=$('previewPanel').hidden?'Prévia 3D ao vivo':'Ocultar prévia 3D';if(!$('previewPanel').hidden)renderPreview()};
$('previewFocus').oninput=queuePreview;$('previewRotate').onclick=()=>{previewAngle+=Math.PI/4;renderPreview()};
$('trackEditor').addEventListener('close',()=>{clearTimeout(previewTimer);$('previewPanel').hidden=true;$('togglePreview').textContent='Prévia 3D ao vivo';previewRenderer?.dispose();previewRenderer=null;previewTrack=null;touches.clear();gesture=null});
$('prevPoint').onclick=()=>{if(editorPoints.length)selectPoint((selectedPoint-1+editorPoints.length)%editorPoints.length)};
$('nextPoint').onclick=()=>{if(editorPoints.length)selectPoint((selectedPoint+1)%editorPoints.length)};
$('applyPoint').onclick=()=>{
 if(selectedPoint<0)return;const x=Number($('pointX').value),z=Number($('pointZ').value);
 if(!Number.isFinite(x)||!Number.isFinite(z))return;
 snapshot();editorPoints[selectedPoint]=[x,z];const p={};
 for(const [id,k,min,max] of [['pointHeight','height',2,160],['pointWidth','width',6.5,12],['pointRadius','radius',5,editorSpeedway?120:60]]){const v=$(id).value;if(v!==''&&Number.isFinite(+v))p[k]=clamp(+v,min,max)}
 editorProfiles[selectedPoint]=p;changed('Ponto atualizado.');
};
$('smoothPoint').onclick=()=>{
 if(selectedPoint<0||editorPoints.length<3)return;snapshot();const i=selectedPoint,N=editorPoints.length,a=editorPoints[(i+N-1)%N],b=editorPoints[(i+1)%N],p=editorPoints[i];
 editorPoints[i]=p.map((v,j)=>v*.82+(a[j]+b[j])*.09);editorProfiles[i]={...editorProfiles[i],radius:Math.min(editorSpeedway?120:60,Math.max(18,(editorProfiles[i]?.radius??13)*1.25))};changed('Curva suavizada. Confira o novo traçado.');
};
$('deletePoint').onclick=()=>{if(selectedPoint<0)return;snapshot();editorPoints.splice(selectedPoint,1);editorProfiles.splice(selectedPoint,1);sketchOrder=[];selectedPoint=-1;changed('Ponto removido.')};
$('moveElement').onclick=()=>{if(selectedElement<0)return;setEditorTool('elements');movingElement=true;note('Toque na nova posição. O comprimento do trecho será mantido.');editor.scrollIntoView({block:'nearest',behavior:'smooth'})};
$('suggestElement').onclick=()=>{
 try{
  if(editorSketch){note('Gere a pista 3D antes de buscar posições.');return}
  const existing=selectedElement>=0&&editorFeatures[selectedElement].type===$('elementType').value,feature=existing?editorFeatures[selectedElement]:formElement();
  const candidate=suggestPlacement(editorInput(),existing?selectedElement:-1,feature);
  if(!candidate){note('Não encontrei uma posição livre. Reduza o trecho ou altere o traçado.');return}
  if(existing){snapshot();editorFeatures[selectedElement]=candidate;changed('Elemento movido para uma posição segura.');selectElement(selectedElement)}
  else {$('elementStart').value=(candidate.start*100).toFixed(3);if(candidate.end)$('elementEnd').value=(candidate.end*100).toFixed(3);note('Posição segura preenchida. Clique em Adicionar.')}
 }catch(e){note(e.message)}
};
$('autoPieces').onclick=()=>{
 try{const result=autoPieces(editorInput(),+$('autoCount').value,$('editorAutoType').value);if(!result.added){note('Não há espaço livre para novas peças.');return}
 snapshot();editorFeatures=result.features;selectedElement=editorFeatures.length-1;changed(result.added+' obstáculos distribuídos automaticamente.');selectElement(selectedElement)
 }catch(e){note(e.message)}
};
$('autoFixAll').onclick=()=>{
 if(!editorIssues.some(Boolean)){note('Nenhum elemento para corrigir.');return}
 snapshot();let count=0;
 for(let i=0;i<editorFeatures.length;i++)if(editorIssues[i])try{const f=suggestPlacement(editorInput(),i);if(f){editorFeatures[i]=f;count++}}catch{}
 changed(count+' elemento(s) reposicionado(s). Os que ainda tiverem problemas ficam vermelhos.');
};
$('zoomIn').onclick=()=>zoomEditor(1.4);$('zoomOut').onclick=()=>zoomEditor(1/1.4);$('fitTrack').onclick=fitEditor;
editor.onwheel=e=>{e.preventDefault();zoomEditor(e.deltaY<0?1.15:1/1.15,...canvasPosition(e))};
editor.onpointerdown=e=>{
 if(e.button!==0&&e.pointerType!=='touch')return;const [x,y]=canvasPosition(e);
 if(x<0||x>EW||y<0||y>EH)return;
 editor.setPointerCapture(e.pointerId);touches.set(e.pointerId,[x,y]);
 if(touches.size===2){const [a,b]=[...touches.values()];gesture={kind:'pinch',distance:Math.hypot(a[0]-b[0],a[1]-b[1]),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}
 if(touches.size>2)return;
 // Ação de toque só é confirmada ao soltar: um gesto de pinça não cria pontos acidentais.
 gesture={kind:editorTool==='pan'?'pan':'tap',point:hitPoint(x,y),element:editorTool==='elements'&&!placingElement?hitElement(x,y):-1,last:[x,y],start:[x,y],pointer:e.pointerId};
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
  if(['draw','select'].includes(editorTool)&&gesture.point>=0){snapshot();selectedPoint=gesture.point;gesture.kind='point';editorGeometry=null;editorValidated=null}else if(gesture.element>=0){snapshot();selectedElement=gesture.element;gesture.kind='element'}else gesture.kind='pan'
 }
 if(gesture.kind==='point'){editorPoints[gesture.point]=fromScreen(x,y);drawEditor()}
 else if(gesture.kind==='element'){const u=nearestProgress(x,y),f=editorFeatures[gesture.element],len=f.end===undefined?0:f.end-f.start;if(u!==null&&u+len<1){editorFeatures[gesture.element]={...f,start:u,...(len?{end:u+len}:{})};editorValidated=null;drawEditor()}}
 else if(gesture.kind==='pan'){view.x-=(x-gesture.last[0])/view.zoom;view.z-=(y-gesture.last[1])/view.zoom;drawEditor()}
 gesture.last=pos
};
function pointerEnd(e,cancel=false){
 touches.delete(e.pointerId);if(!gesture)return;
 if(gesture.kind==='pinch'){if(!touches.size)gesture=null;return}
 if(gesture.pointer!==e.pointerId)return;
 const g=gesture;gesture=null;if(g.kind==='point'){changed();return}if(g.kind==='element'){changed('Elemento reposicionado.');selectElement(selectedElement);return}
 if(cancel||g.kind!=='tap')return;const [x,y]=canvasPosition(e),i=hitPoint(x,y);
 if(editorTool==='connect'){
  if(i<0){note('Toque em um ponto isolado existente.');return}
  if(sketchOrder.includes(i)){note('Esse ponto já foi conectado. Use Desfazer ou refaça a ordem.');return}
  snapshot();sketchOrder.push(i);drawEditor();note(sketchOrder.length===editorPoints.length?'Todos os pontos conectados. Escolha a altura e clique em Gerar pista 3D.':'Selecione o próximo ponto.');return
 }
 if(editorTool==='elements'){if(editorSketch){note('Gere a pista 3D antes de posicionar elementos.');return}pickAt(x,y);return}
 if(editorTool==='delete'){if(i>=0){snapshot();editorPoints.splice(i,1);editorProfiles.splice(i,1);sketchOrder=[];selectedPoint=-1;changed()}return}
 if(editorTool==='insert'){if(editorSketch){note('Use Desenhar para colocar pontos livres.');return}const segment=nearestSegment(x,y);if(segment>=0&&editorPoints.length<EDITOR_LIMITS.points){snapshot();editorPoints.splice(segment+1,0,fromScreen(x,y));editorProfiles.splice(segment+1,0,{});selectedPoint=segment+1;changed()}else note('Toque perto de uma ligação existente.');return}
 if(['draw','select'].includes(editorTool)&&i>=0){selectPoint(i);return}
 if(editorTool==='draw'&&i<0){if(editorPoints.length>=EDITOR_LIMITS.points){note('Limite de pontos atingido.');return}snapshot();editorPoints.push(fromScreen(x,y));editorProfiles.push({});if(editorSketch)sketchOrder=[];selectedPoint=editorPoints.length-1;changed()}
}
editor.onpointerup=e=>pointerEnd(e);editor.onpointercancel=e=>pointerEnd(e,true);
$('undoPoint').onclick=()=>{const v=historyEditor.pop();if(!v)return;editorSketch=!!v.sketch;sketchOrder=v.order||[];if(v.height)$('editorHeight').value=v.height;if(v.lift)$('editorLiftStart').value=v.lift;if(v.name)$('editorName').value=v.name;if(v.theme)$('editorTheme').value=v.theme;if(v.obstacles!==undefined)$('editorObstacles').value=v.obstacles;editorPoints=v.points;editorProfiles=v.profiles||editorPoints.map(()=>({}));$('editorWidth').value=v.width||7.2;selectedPoint=-1;editorFeatures=v.features;editorBaseMidLift=v.midLift;editorBaseMidLiftProfile=v.midLiftProfile;editorSpeedway=v.speedway;selectedElement=-1;if(!editorSketch&&editorTool==='connect')setEditorTool('draw');changed('Última alteração desfeita.')};
function newSketch(){
 snapshot();editorSketch=true;sketchOrder=[];editorPoints=[];editorProfiles=[];selectedPoint=-1;editorFeatures=[];selectedElement=-1;editorBaseMidLift=undefined;editorBaseMidLiftProfile=undefined;editorSpeedway=undefined;
 $('editorName').value='Meu circuito';$('editorObstacles').value=0;
 setEditorTool('draw');changed('Planta livre. Marque os pontos onde deseja passar e escolha a altura.');fitEditor();
}
$('clearPoints').onclick=newSketch;$('newSketch').onclick=newSketch;
$('connectSketch').onclick=()=>{if(!editorSketch)return;snapshot();sketchOrder=[];setEditorTool('connect');note('Selecione a largada e os demais pontos na ordem do percurso.')};
$('generateSketch').onclick=()=>{
 try{
  if(!editorSketch)return;
  const v=generateCircuitFromSketch(editorInput(),sketchOrder.length?sketchOrder:null);
  snapshot();editorSketch=false;sketchOrder=[];editorPoints=v.config.points;editorProfiles=v.config.pointProfiles;editorFeatures=v.config.features;selectedPoint=-1;selectedElement=-1;
  $('editorLiftStart').value=+(v.config.liftStart*100).toFixed(3);
  buildGeometry();editorValidated=v;editorGeometry=v.track;setEditorTool('draw');fitEditor();renderElements();pointFields();
  const msg='Pista gerada · '+Math.round(v.track.length)+' m · altura '+v.config.height+' m · inclinação máxima '+Math.round(v.maxSlope*100)+'%'+(v.scale!==1?' · planta ampliada '+v.scale+'× mantendo proporções':'')+'.';
  note(msg);$('previewPanel').hidden=false;$('togglePreview').textContent='Ocultar prévia 3D';queuePreview();
 }catch(e){note(e.message)}
};
$('scaleTrack').onclick=()=>{const f=Number($('editorScale').value);if(!Number.isFinite(f)||f<.1||f>20||!editorPoints.length){note('Informe um multiplicador entre 0,1 e 20.');return}snapshot();const x=editorPoints.reduce((s,p)=>s+p[0],0)/editorPoints.length,z=editorPoints.reduce((s,p)=>s+p[1],0)/editorPoints.length;editorPoints=editorPoints.map(p=>[x+(p[0]-x)*f,z+(p[1]-z)*f]);changed('Dimensões alteradas. Os elementos mantêm suas posições relativas.');fitEditor()};
$('validateTrack').onclick=safeValidate;
for(const id of ['editorHeight','editorWidth','editorTheme','editorLiftStart','editorObstacles','editorName'])$(id).onchange=()=>changed('Configuração alterada. Valide antes de salvar.');
$('exportTrack').onclick=()=>{const v=safeValidate();if(v)downloadJSON({version:3,...v.config,obstacles:v.track.randomCount},'arena-circuito.json')};
$('importTrack').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;try{if(f.size>300000)throw Error('Arquivo muito grande.');const raw=JSON.parse(await f.text()),v=validateCircuit(raw,{seed:prefs.seed,obstacles:clamp(Math.round(+(raw.randomObstacles??raw.obstacles))||0,0,25)});
 loadEditor(v.config,false);safeValidate()
 }catch(err){note('Importação rejeitada: '+err.message)}finally{e.target.value=''}
};
$('saveTrack').onclick=()=>{
 if(customTracks.length>=16){note('Limite de 16 pistas locais. Exporte o traçado para preservar o projeto.');return}
 const v=safeValidate();if(!v)return;customTracks.push(v.config);
 const saved=writeJSON(CUSTOM_KEY,customTracks);prefs.obstacles=v.track.randomCount;prefs.obstacleMix=obstacleMix();prefs.advanced=true;prefs.track=v.config.id;track=v.track;manual=-1;
 refreshTrackOptions();renderer?.setTrack(track);createRace();save();$('trackEditor').close();toast(saved?'Circuito criado e salvo.':'Circuito criado para esta sessão.');
};

// Suspensão de aba não causa saltos de cronômetro. Frames lentos recuperam passos no acumulador.
document.addEventListener('visibilitychange',()=>{last=performance.now();accum=0});
function syncWipe(now){
 const state=wipe.update(!!replay.playing,now,reduceMotion.matches,replay.playing?.playId),el=$('tvWipe');
 if(state.clipFade){
  el.classList.remove('wipe-enter','wipe-exit');el.classList.add('wipe-clip');
  el.dataset.direction='clip';el.style.opacity=state.opacity;el.hidden=false;
 }else if(state.started){
  el.hidden=true;el.classList.remove('wipe-enter','wipe-exit','wipe-clip');el.style.removeProperty('opacity');
  el.dataset.direction=state.target?'replay':'live';
  $('tvWipeLabel').textContent=state.target?'REPLAY':race.state==='finished'?'RESULTADO':race.state==='paused'?'PAUSA':'AO VIVO';
  el.hidden=false;void el.offsetWidth;el.classList.add(state.target?'wipe-enter':'wipe-exit');
 }else if(!state.active){el.hidden=true;el.classList.remove('wipe-enter','wipe-exit','wipe-clip');el.style.removeProperty('opacity')}
 return state;
}
function canStartRemoteRace(){return canStartSession()&&![...document.querySelectorAll('dialog[open]')].some(d=>!['studioDialog','results'].includes(d.id))}
const studio=mountStudio({
 audio:()=>({...prefs.audio,battle:prefs.battle.sound}),
 graphics:()=>prefs.graphics,
 beltStyle:()=>activeBeltStyle(),
 camera:()=>({mode,selected,rank,manual,zoom:aerialZoom,rear:onboardRear,pan:renderer?.aerialPan||[0,0,0]}),
 track:()=>track,count:()=>race.balls.length,
 canStart:canStartRemoteRace,
 startRace:()=>{if(!canStartRemoteRace())return false;if($('results').open)$('results').close();return startSession('race')},
 tick:now=>frame(now,true),
 apply:(c,reason)=>{if(reviewOpen)return;buttonMode(c.mode);rank=Math.min(c.rank,race.balls.length);selected=rank?race.standings()[rank-1].id:c.selected;$('byRank').checked=!!rank;manual=c.manual;$('fixedCam').value=manual;setAerialZoom(c.zoom);setOnboardRear(c.rear);if(renderer)renderer.aerialPan=c.pan.slice();if(reason==='position')holdSelected();updateUI()},
 flagAvailable:id=>{const flag=(race.yellowFlags||[]).find(f=>f.id===id);return !!(flag&&replay.flagClip(flag))},
 flagReplay:id=>{if(reviewOpen||replay.playing)return false;const flag=(race.yellowFlags||[]).find(f=>f.id===id);if(!flag||!replay.startFlag(flag))return false;showInlineReplay();return true},
 replay:type=>{if(reviewOpen)return false;if(type==='live'){replay.stop();return true}return !!replay.start(false)}
});
let lastPreview=-Infinity;
// Reuse the existing WebGL context and track. The official Race remains untouched.
function filmOptions(){
 const id=filmPlayer.focus;
 const events=replay.film.markers.filter(e=>!e.ids.length||e.ids.includes(id)).sort((a,b)=>a.time-b.time);
 $('filmEvent').replaceChildren(new Option('Largada e eventos',''),new Option('Largada','0'),
  ...events.map(e=>new Option(formatTime(e.time).split('.')[0]+' · '+e.label,String(Math.max(0,e.time-2)))));
}
function filmCut(){
 if(!filmPlayer)return;
 const camera=filmPlayer.cam,onboard=camera==='rear'||camera==='onboard';
 for(const button of $('filmCameras').children){
  const active=button.dataset.camera===(onboard?'onboard':camera);
  button.classList.toggle('active',active);button.setAttribute('aria-pressed',active);
 }
 for(const button of $('filmDirection').children)button.setAttribute('aria-pressed',button.dataset.camera===camera);
 $('filmDirection').hidden=!onboard;$('filmStation').hidden=camera!=='fixed';
 $('filmAerial').hidden=camera!=='overview';
 renderer.onboardRear=camera==='rear';renderer.aerialZoom=+$('filmZoom').value;
 renderer.eye=null;renderer.fixedState=null;renderer.director.reset();renderer.tvDirection=null;
 filmPlayer.dirty=true;
}
function filmSeek(t){
 const p=filmPlayer;if(!p)return;
 p.time=clamp(t,0,replay.film.end);p.revision++;filmCut();
}
function openFilm(){
 if(!renderer||!replay.film.done||race.state!=='finished'||filmPlayer)return;
 replay.stop();stopAerialDrag();leaveScreen();
 const view={serial:race.serial,mode:'race',state:'running',track,laps:race.laps,combat:race.combat,firstFinish:null,finishGrace:race.finishGrace};
 view.standings=()=>view.order.map(id=>view.balls.find(b=>b.id===id));
 filmPlayer={view,time:0,revision:0,paused:false,dirty:true,pan:renderer.aerialPan.slice(),serial:race.serial};
 renderer.resetAerialPan();
 $('filmTitle').textContent=track.config.name;
 filmPlayer.focus=race.balls.some(b=>b.id===selected)?selected:race.balls[0].id;
 filmPlayer.cam='chase';filmPlayer.rank=0;
 $('filmByRank').checked=false;$('filmPower').hidden=true;$('filmPicks').replaceChildren();
 $('filmFixed').replaceChildren(...Array.from($('fixedCam').options,o=>new Option(o.text,o.value)));
 $('filmFixed').value='-1';
 $('filmSpeed').value='1';$('filmSeek').max=replay.film.end;$('filmSeek').value=0;
 $('filmEnd').textContent=formatTime(replay.film.end).split('.')[0];
 $('filmTime').textContent='0:00';$('filmInfo').textContent='Preparando replay…';
 $('filmScreen').append($('scene'),$('labels'));$('film').showModal();
 filmOptions();filmCut();
}
$('openFull').onclick=$('resultFull').onclick=openFilm;
$('filmClose').onclick=()=>$('film').close();
$('film').onclose=()=>{
 const p=filmPlayer;if(!p)return;
 filmPlayer=null;raceAudio.silence();$('stage').prepend($('scene'),$('labels'));
 renderer.aerialPan=p.pan;renderer.aerialZoom=aerialZoom;renderer.onboardRear=onboardRear;
 renderer.eye=null;renderer.fixedState=null;renderer.director.reset();renderer.tvDirection=null;
 replay.film.cache.clear();last=performance.now();updateUI();
};
$('filmPlay').onclick=()=>{
 const p=filmPlayer;if(p.time>=replay.film.end){filmSeek(0);p.paused=false}else p.paused=!p.paused;
 p.dirty=true;
};
$('filmBack').onclick=()=>filmSeek(filmPlayer.time-10);
$('filmNext').onclick=()=>filmSeek(filmPlayer.time+10);
$('filmSeek').oninput=e=>{filmPlayer.paused=true;filmSeek(+e.target.value)};
$('filmEvent').onchange=e=>{if(e.target.value!==''){filmSeek(+e.target.value);e.target.value=''}};
for(const source of $('cameraButtons').children){
 const button=document.createElement('button');
 button.textContent=source.textContent;button.dataset.camera=source.dataset.mode;
 $('filmCameras').append(button);
}
$('filmDirection').onclick=$('filmCameras').onclick=e=>{
 const button=e.target.closest('[data-camera]');if(!button)return;
 filmPlayer.cam=button.dataset.camera;
 if(filmPlayer.cam==='broadcast'){filmPlayer.rank=0;$('filmByRank').checked=false}
 filmCut();
};
$('filmFixed').onchange=filmCut;
function followFilm(id,position){
 const p=filmPlayer;
 p.focus=id;p.rank=$('filmByRank').checked?position:0;
 if(p.cam==='broadcast')p.cam='chase';
 if(p.cam==='fixed')$('filmFixed').value='-1';
 filmOptions();filmCut();
}
$('filmPicks').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;
 const i=Number(btn.dataset.index);followFilm(filmPlayer.view.order[i],i+1);
};
$('filmByRank').onchange=()=>{
 const p=filmPlayer;followFilm(p.focus,(p.view.order?.indexOf(p.focus)??0)+1);
};
function filmDashboard(p,f,b){
 const key=f.order.join(',')+'/'+b.id;
 if(p.orderKey!==key){paintPicks($('filmPicks'),p.view.standings(),b.id);p.orderKey=key}
 if(p.focus!==b.id){p.focus=b.id;filmOptions()}
 const st=b.battle;
 $('filmPower').hidden=!st;
 if(!st)return;
 const slots=st.inventory.join(',');
 if(p.slots!==slots){paintSlots($('filmSlots'),st);p.slots=slots}
 const active=Object.entries(st.effects).filter(([,e])=>e.until>f.time).map(([id,e])=>{
  const def=POWERS[id];return (def?def.icon+' '+def.name:id)+' '+(e.until-f.time).toFixed(1).replace('.',',')+' s';
 });
 const status=active.length?active.join(' · '):st.last;
 if(p.status!==status){$('filmStatus').textContent=status;p.status=status}
}
$('filmZoom').oninput=filmCut;
$('filmScreen').onpointerdown=e=>{
 if(filmPlayer.cam!=='overview')return;
 e.currentTarget.setPointerCapture(e.pointerId);filmPlayer.drag=[e.clientX,e.clientY];
};
$('filmScreen').onpointermove=e=>{
 if(!filmPlayer?.drag||!e.currentTarget.hasPointerCapture(e.pointerId))return;
 const [x,y]=filmPlayer.drag;renderer.panAerial(x-e.clientX,y-e.clientY,$('scene').clientHeight);
 filmPlayer.drag=[e.clientX,e.clientY];filmPlayer.dirty=true;
};
window.addEventListener('resize',()=>{if(filmPlayer)filmPlayer.dirty=true});
async function renderFilm(p,dt){
 if(p.serial!==race.serial||!replay.film.done){$('film').close();return}
 if(p.loading||p.paused&&!p.dirty)return;
 p.loading=true;p.dirty=false;
 const revision=p.revision;
 try{
  if(!p.paused)p.time=Math.min(replay.film.end,p.time+dt*Number($('filmSpeed').value));
  if(p.time>=replay.film.end)p.paused=true;
  const f=await replay.film.sample(p.time);
  if(p!==filmPlayer||revision!==p.revision)return;
  const cam=p.cam,id=p.rank?f.order[p.rank-1]:p.focus;
  if(p.rank&&id!==p.focus){renderer.eye=null;renderer.fixedState=null}
  Object.assign(p.view,f,{state:p.paused?'paused':'running',previousState:'running',firstFinish:f.balls.find(b=>b.status==='finished')?.finish??null});
  renderer.render(p.view,cam==='rear'?'onboard':cam,id,cam==='fixed'?+$('filmFixed').value:-1,p.paused?0:dt,prefs.showLabels);
  const focus=cam==='broadcast'?renderer.tvPlan?.ids[0]??id:id;
  const b=f.balls.find(b=>b.id===focus)||f.balls[0];
  filmDashboard(p,f,b);
  $('filmInfo').textContent='P'+(f.order.indexOf(b.id)+1)+' · '+b.name+' · Volta '+Math.min(race.laps,b.laps+1)+'/'+race.laps+' · '+Math.round(b.v*3.6)+' km/h';
  $('filmTime').textContent=formatTime(p.time).split('.')[0];$('filmSeek').value=p.time;
  $('filmPlay').textContent=p.time>=replay.film.end?'Rever':p.paused?'Continuar':'Pausar';
  raceAudio.update(p.view,track,renderer,{...prefs.audio,battle:prefs.battle.sound},{key:'film-'+p.serial+'-'+revision,replay:true,paused:p.paused,muted:document.hidden});
 }catch(error){
  if(p===filmPlayer){p.paused=true;$('filmInfo').textContent='Falha ao reproduzir este trecho. Selecione outro instante.';console.error(error)}
 }finally{p.loading=false}
}

function frame(now,external=false){
 if(external&&!document.hidden)return;
 if(!external&&document.hidden&&(studio.active()||studio.remoteActive())){requestAnimationFrame(frame);return}

 const real=Math.max(0,Math.min((now-last)/1000,.5));last=now;
 if(filmPlayer){
  if(!document.hidden)renderFilm(filmPlayer,real);else raceAudio.silence();
  if(!external)requestAnimationFrame(frame);return;
 }
 replay.sync(race);
 let transition=syncWipe(now),picture=null;
 const refreshTransition=()=>{const changed=transition.changed;transition=syncWipe(now);transition.changed||=changed};
 if((!document.hidden||studio.active()||studio.remoteActive())&&!transition.hold){
  if(!replay.playing&&!reviewOpen){
   const speed=Number($('speed').value);
   if(race.state==='running'&&race.time===0)replay.capture(race);
   accum=advancePlayback(race,transition.changed?0:real,speed,prefs.basePace,accum,r=>replay.capture(r));
   if(!race.catchup&&!(race.state==='finished'&&race.catchupAt!==null)&&prefs.replays&&mode==='broadcast'&&speed<=2&&replay.canAuto()&&!wipe.transition&&!panelOpen()&&renderer?.director.canInterrupt(replay.latest?.priority)&&['running','finished'].includes(race.state)){
    replay.start(true);accum=0;
   }
  }
  refreshTransition();
  if(replay.playing&&!transition.hold){picture=replay.tick(transition.changed?0:real,race);accum=0;
   if(reviewOpen&&replay.playing?.review){
    if(replay.playing.ended&&replay.playing.autoEnd){if(!reviewEndedAt)reviewEndedAt=now;if($('highlightAuto').checked&&reviewIndex<reviewList.length-1&&now-reviewEndedAt>250){playHighlight(reviewIndex+1);refreshTransition();if(!transition.hold)picture=replay.tick(0,race)}}else reviewEndedAt=0;
    updateHighlightPlayback();
   }
  }
  refreshTransition();
  if(!replay.playing&&!transition.active&&resultReplay&&race.state==='finished'){resultReplay=false;if(!$('results').open)$('results').showModal()}
 }
 if(!picture&&!transition.hold&&automaticSubjectMode(mode)&&!(mode==='fixed'&&manual>=0)){
  const focus=subjectDirector.update(race,mode,selected,real,manual);
  if(focus.id!==selected){selected=focus.id;rank=0;$('byRank').checked=false;updatePicks(race.standings())}
  if(!focus.held&&race.state==='running'){rank=0;$('byRank').checked=false}
 }
 // O canvas mantém o último quadro enquanto a cortina se fecha; o primeiro
 // quadro do outro modo é desenhado quando a cortina cobre toda a imagem.
 if(!document.hidden&&!transition.hold&&renderer&&!$('trackEditor').open&&(!race.catchup||arrivalWindow(race)||race.state==='finished'||picture)&&(!studio.active()||transition.changed||now-lastPreview>=(document.hasFocus()?38:75))){
  const previewDT=Math.min(.2,Math.max(0,(now-lastPreview)/1000));lastPreview=now;renderer.graphics=prefs.graphics;renderer.previewPriority=studio.active();renderer.beltStyle=activeBeltStyle();
  let caption=renderer.render(picture||race,picture?'replay':mode,selected,manual,previewDT,prefs.showLabels),el=$('cameraCaption');
  if(el.textContent!==caption)el.textContent=caption;
  const plan=picture||mode==='broadcast'?renderer.tvPlan:null;
  const kind=plan?.kind||mode,focus=plan?.ids.join(',')||(automaticSubjectMode(mode)?String(selected):''),positions=plan?.positions.join(',')||'';
  if(el.dataset.kind!==kind)el.dataset.kind=kind;
  if(el.dataset.focus!==focus)el.dataset.focus=focus;
  if(el.dataset.positions!==positions)el.dataset.positions=positions;
 }
 updateRaceAudio(picture,transition);
 if(now-lastUI>200){updateUI();lastUI=now}
 studio.publish(race,track,picture,now,real,transition.hold);
 if(!document.hidden&&!transition.hold&&prefs.showMap&&now-lastMap>140&&(!race.catchup||arrivalWindow(race)||race.state==='finished'||picture)){drawMap(picture||race);lastMap=now}
 if(!external)requestAnimationFrame(frame);
}
// Check the deployed manifest when opening/returning to the page and once per minute.
// Never reload a running, paused or qualified session, or discard edits in an open dialog.
const currentRelease={version:document.querySelector('meta[name="app-version"]').content,revision:document.querySelector('meta[name="app-revision"]').content};
$('footerVersion').textContent='V'+currentRelease.version;
const updater=createUpdateController({
 current:currentRelease,
 load:async()=>{
  const url=new URL('./release.json',location.href);url.searchParams.set('check',Date.now());
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw Error('Manifesto indisponível');return response.json();
 },
 canReload:()=>!document.hidden&&!replay.playing&&race.state==='ready'&&!race.grid.length&&!document.querySelector('dialog[open]')&&!panelOpen()&&!document.activeElement?.matches('input,select,textarea'),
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
setInterval(()=>{if(document.hidden&&studio.remoteActive()&&!studio.active())frame(performance.now(),true)},33);
