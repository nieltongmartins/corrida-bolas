import {TRACKS,makeTrack,Race,defaultDrivers,sanitizeDrivers,formatTime,STEP} from './physics.js';
import {Renderer} from './renderer.js';
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), STORAGE='arena-marble-racing-v1';
function readPrefs(){try{return JSON.parse(localStorage.getItem(STORAGE)||'{}')}catch{return {}}}
function settingsFrom(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 return {track:TRACKS.some(t=>t.id===raw.track)?raw.track:TRACKS[0].id,laps:clamp(Math.floor(+raw.laps)||5,1,30),qualLaps:clamp(Math.floor(+raw.qualLaps)||2,1,5),seed:clamp(Math.floor(+raw.seed)||2026,1,2147483647),retire:raw.retire!==false,drivers:sanitizeDrivers(raw.drivers)};
}
let prefs=settingsFrom(readPrefs()), track=makeTrack(TRACKS.find(t=>t.id===prefs.track)),race=new Race(track,prefs.drivers,prefs),renderer=null,mode='overview',selected=1,manual=0,accum=0,last=performance.now(),lastUI=0,shownResults=false,toastTimer,formBase=null;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(prefs));return true}catch{return false}}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800)}
const addOption=(el,value,label)=>{let option=document.createElement('option');option.value=value;option.textContent=label;el.append(option)};
for(let t of TRACKS)addOption($('trackSelect'),t.id,t.name);
function updateOptions(){
 $('trackSelect').value=prefs.track;$('laps').value=prefs.laps;
 $('selectedDriver').replaceChildren();for(let d of prefs.drivers)addOption($('selectedDriver'),d.id,String(d.id).padStart(2,'0')+' · '+d.name);$('selectedDriver').value=selected;
 $('fixedCam').replaceChildren();track.config.cameras.forEach((_,i)=>addOption($('fixedCam'),i,'Câmera '+String(i+1).padStart(2,'0')));$('fixedCam').value=manual;
 $('trackName').textContent=track.config.name;$('trackMeta').textContent=track.config.tag+' · '+Math.round(track.length)+' m · '+(track.config.midLift?'2 esteiras mecânicas':'1 esteira mecânica')+' · 22 esferas';
}
function createRace(keepGrid=false){let grid=keepGrid?race.grid:[];race=new Race(track,prefs.drivers,prefs);race.grid=grid;race.reset('race');accum=0;shownResults=false;updateOptions();updateUI();}
function setTrack(id){prefs.track=id;track=makeTrack(TRACKS.find(t=>t.id===id));manual=0;renderer?.setTrack(track);createRace();save()}
try{renderer=new Renderer($('scene'),$('labels'));renderer.setTrack(track)}catch(e){$('renderError').textContent='Renderização 3D indisponível: '+e.message+'. A classificação ainda pode ser simulada.';$('renderError').hidden=false;console.error(e)}
updateOptions();
function buttonMode(next){mode=next;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));$('fixedCam').disabled=mode!=='fixed';if(renderer)renderer.eye=null}
buttonMode(mode);
$('cameraButtons').addEventListener('click',e=>{let b=e.target.closest('button[data-mode]');if(b)buttonMode(b.dataset.mode)});
$('fixedCam').addEventListener('change',e=>{manual=+e.target.value;if(renderer)renderer.eye=null});
$('selectedDriver').addEventListener('change',e=>{selected=+e.target.value;updateUI()});
$('trackSelect').addEventListener('change',e=>setTrack(e.target.value));
$('laps').addEventListener('change',e=>{prefs.laps=clamp(Math.floor(+e.target.value)||5,1,30);e.target.value=prefs.laps;race.laps=prefs.laps;save();updateUI()});
function startSession(which){
 if(['running','countdown','paused'].includes(race.state))return;
 race.laps=prefs.laps;race.qualLaps=prefs.qualLaps;race.reset(which);accum=0;shownResults=false;race.start();updateUI();
}
$('startQual').onclick=()=>startSession('qual');
$('startRace').onclick=()=>startSession('race');
$('pauseBtn').onclick=()=>{if(race.state==='paused'){race.start();accum=0}else race.pause();updateUI()};
$('resetBtn').onclick=()=>{race.reset(race.mode);accum=0;shownResults=false;updateUI()};
$('fullscreenBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('Tela cheia não disponível neste navegador.')}catch{toast('Tela cheia não disponível neste navegador.')}};
function td(row,value,cls){let t=document.createElement('td');if(cls)t.className=cls;if(value instanceof Node)t.append(value);else t.textContent=value;row.append(t);return t}
function driverCell(b){let el=document.createElement('div');el.className='driver-cell';let icon=document.createElement('span');icon.className='ball-dot';icon.style.setProperty('--ball',b.color);let name=document.createElement('span');name.textContent=String(b.id).padStart(2,'0')+' '+b.name;el.append(icon,name);return el}
function standingsTable(order){let tbody=$('leaderboard'),fragment=document.createDocumentFragment(),leader=order[0],L=track.length;
 for(let i=0;i<order.length;i++){let b=order[i],row=document.createElement('tr');row.dataset.id=b.id;row.className=[i===0?'leader':'',b.id===selected?'selected':'',b.status==='retired'?'retired':''].join(' ');row.tabIndex=0;row.setAttribute('aria-label','Selecionar '+b.name);
 td(row,String(i+1).padStart(2,'0'),'position');td(row,driverCell(b));
 let gap=i===0?'LÍDER':b.status==='retired'?'DNF':b.finish!==null&&leader.finish!==null?'+'+(b.finish-leader.finish).toFixed(2)+'s':leader.s-b.s>=L?'+'+Math.floor((leader.s-b.s)/L)+' V':'+'+Math.max(0,leader.s-b.s).toFixed(1)+'m';
 td(row,race.mode==='qual'?formatTime(b.best):gap);td(row,b.status==='retired'?'DNF':b.status==='finished'?'FIN':b.laps+'/'+(race.mode==='qual'?race.qualLaps:race.laps));fragment.append(row)}
 tbody.replaceChildren(fragment);
}
function selectRow(e){let tr=e.target.closest('tr[data-id]');if(tr){selected=+tr.dataset.id;$('selectedDriver').value=selected;updateUI()}}
$('leaderboard').onclick=selectRow;$('leaderboard').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectRow(e)}};
function updateUI(){
 let busy=['running','countdown','paused'].includes(race.state),order=race.standings(),leader=order[0],b=race.balls.find(x=>x.id===selected)||leader,best=Math.min(...race.balls.map(b=>b.best)),qual=race.mode==='qual';
 let status={ready:'PRÉ-LARGADA',countdown:'LARGADA',running:'EM PROVA',paused:'PAUSADO',finished:'FINALIZADA'}[race.state];
 $('statusText').textContent=status;$('statusDot').className='status-dot '+race.state;$('sessionText').textContent=qual?'CLASSIFICAÇÃO':'CORRIDA';$('lapText').textContent=Math.min((qual?race.qualLaps:race.laps),leader.laps+(race.state==='ready'||race.state==='finished'?0:1))+' / '+(qual?race.qualLaps:race.laps);$('clock').textContent=formatTime(race.time);
 $('activeCount').textContent=race.balls.filter(b=>!['retired','finished'].includes(b.status)).length+' / 22';$('bestTime').textContent=formatTime(best);
 $('trackSelect').disabled=busy;$('laps').disabled=busy;$('settingsBtn').disabled=busy;$('startQual').disabled=busy;$('startRace').disabled=busy;$('pauseBtn').disabled=!busy;$('pauseBtn').textContent=race.state==='paused'?'▶ Retomar':'Ⅱ Pausar';
 $('startRace').textContent=race.grid.length?'▶ Corrida (grid)':'▶ Iniciar corrida';$('liveText').textContent=race.state==='running'?'AO VIVO':status;
 $('timingMetric').textContent=qual?'MELHOR':'DIF.';$('timingMode').textContent=qual?'TEMPO':'POSIÇÃO';$('gridStatus').textContent=race.grid.length?'Grid da classificação definido':qual?'Melhor volta define o grid':'Grid inicial por numeração';
 $('countdown').hidden=race.state!=='countdown';$('countdown').textContent=String(Math.max(1,Math.ceil(race.countdown)));
 standingsTable(order);
 $('selectedBall').style.setProperty('--ball',b.color);$('selectedName').textContent=String(b.id).padStart(2,'0')+' · '+b.name;$('selectedSpeed').textContent=(b.status==='active'?b.v*3.6:0).toFixed(1);
 $('telemetryName').textContent=b.name+' · Nº '+String(b.id).padStart(2,'0');$('driverStatus').textContent={active:track.at(b.s).lift?'ESTEIRA':Math.abs(b.x)>3.2?'ESCAPE':'EM PISTA',finished:'CONCLUÍDA',retired:'ABANDONO',waiting:'AGUARDANDO',grid:'GRID'}[b.status];$('lastLap').textContent=formatTime(b.last??Infinity);$('driverBest').textContent=formatTime(b.best);$('driverMass').textContent=b.mass.toFixed(1)+' g';$('driverSector').textContent='S'+(Math.floor(track.at(b.s).t*3)+1);$('driverGrip').textContent=Math.round(b.grip*100)+'%';$('driverDistance').textContent=Math.max(0,Math.floor(b.s))+' m';
 let log=$('eventLog');log.replaceChildren();if(!race.events.length){let li=document.createElement('li');li.className='muted';li.textContent='Aguardando a largada.';log.append(li)}else for(let event of race.events.slice(0,14)){let li=document.createElement('li'),time=document.createElement('time'),msg=document.createElement('span');time.textContent=formatTime(event.time);msg.textContent=event.message;msg.className=event.kind;li.append(time,msg);log.append(li)}
 if(race.state==='finished'&&!shownResults){shownResults=true;showResults();}
}
function showResults(){
 let qual=race.mode==='qual',order=race.standings(),podium=$('podium'),rows=$('resultRows');podium.replaceChildren();rows.replaceChildren();
 $('resultSub').textContent=qual?'GRID DE LARGADA':'RESULTADO OFICIAL';$('resultTitle').textContent=qual?'Classificação concluída':'Bandeirada final';
 for(let [i,b] of order.filter(b=>b.status==='finished').slice(0,3).entries()){let card=document.createElement('div'),ball=document.createElement('span'),name=document.createElement('b'),sub=document.createElement('small');ball.className='driver-ball';ball.style.setProperty('--ball',b.color);name.textContent=(i+1)+'º · '+b.name;sub.textContent=formatTime(qual?b.best:b.finish);card.append(ball,name,sub);podium.append(card)}
 for(let [i,b] of order.entries()){let tr=document.createElement('tr');td(tr,i+1);td(tr,driverCell(b));td(tr,formatTime(b.best));td(tr,b.status==='retired'?'DNF':qual?'Grid '+(i+1):formatTime(b.finish));rows.append(tr)}
 $('resultAction').textContent=qual?'Iniciar corrida com este grid':'Fechar resultado';$('results').showModal();
}
$('closeResults').onclick=()=>$('results').close();$('resultAction').onclick=()=>{$('results').close();if(race.mode==='qual')startSession('race')};
function fillDriverConfig(drivers){let tbody=$('driverConfig');tbody.replaceChildren();for(let d of drivers){let tr=document.createElement('tr');td(tr,d.id);
 for(let [type,v,min,max,step] of [['text',d.name],['color',d.color],['number',d.mass,3,15,.1],['number',Math.round(d.grip*100),15,95,1]]){
  let input=document.createElement('input');input.type=type;input.value=v;input.required=true;input.setAttribute('aria-label',({text:'Nome',color:'Cor',number:min===3?'Massa':'Aderência'})[type]+' esfera '+d.id);
  if(type==='number'){input.min=min;input.max=max;input.step=step}if(type==='text')input.maxLength=24;td(tr,input);
 }tbody.append(tr)}}
function applyForm(p){formBase=p;$('qualLaps').value=p.qualLaps;$('seed').value=p.seed;$('retireToggle').checked=p.retire;fillDriverConfig(p.drivers)}
function formSettings(){let drivers=Array.from($('driverConfig').rows).map((tr,i)=>{let [name,color,mass,grip]=tr.querySelectorAll('input');return{id:i+1,name:name.value,color:color.value,mass:+mass.value,grip:+grip.value/100}});return settingsFrom({...prefs,...formBase,qualLaps:$('qualLaps').value,seed:$('seed').value,retire:$('retireToggle').checked,drivers})}
$('settingsBtn').onclick=()=>{applyForm(prefs);$('settingsNote').textContent='As alterações serão aplicadas a uma nova sessão e invalidarão o grid anterior.';$('settings').showModal()};
$('closeSettings').onclick=()=>$('settings').close();$('defaultsBtn').onclick=()=>applyForm(settingsFrom({...prefs,drivers:defaultDrivers(),qualLaps:2,seed:2026,retire:true}));
$('settingsForm').onsubmit=e=>{e.preventDefault();prefs=formSettings();let saved=save();if(track.config.id!==prefs.track){track=makeTrack(TRACKS.find(t=>t.id===prefs.track));manual=0;renderer?.setTrack(track)}createRace();$('settings').close();toast(saved?'Configurações salvas neste navegador.':'Configurações aplicadas; armazenamento indisponível.')};
$('exportBtn').onclick=()=>{if(!$('settingsForm').reportValidity())return;let blob=new Blob([JSON.stringify({version:1,...formSettings()},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='arena-marble-config.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('importFile').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{if(file.size>100000)throw Error('Arquivo muito grande.');let raw=JSON.parse(await file.text());if(!Array.isArray(raw.drivers)||raw.drivers.length!==22)throw Error('Esperadas 22 esferas.');let p=settingsFrom(raw);applyForm(p);$('settingsNote').textContent='Configuração importada. Clique em Salvar para aplicar pista, regulamento e esferas.'}catch(err){$('settingsNote').textContent='Não foi possível importar: '+err.message}finally{e.target.value=''}};
function drawMap(){
 let cv=$('map'),w=240,h=168;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}let ctx=cv.getContext('2d');ctx.clearRect(0,0,w,h);
 let samples=track.samples,minX=Math.min(...samples.map(p=>p.x)),maxX=Math.max(...samples.map(p=>p.x)),minZ=Math.min(...samples.map(p=>p.z)),maxZ=Math.max(...samples.map(p=>p.z));let scale=Math.min((w-22)/(maxX-minX),(h-22)/(maxZ-minZ)),x=p=>w/2+(p.x-(minX+maxX)/2)*scale,y=p=>h/2+(p.z-(minZ+maxZ)/2)*scale;
 ctx.beginPath();samples.forEach((p,i)=>i?ctx.lineTo(x(p),y(p)):ctx.moveTo(x(p),y(p)));ctx.closePath();ctx.strokeStyle='#d9e5ee';ctx.lineWidth=8;ctx.lineJoin='round';ctx.stroke();ctx.strokeStyle='#697c90';ctx.lineWidth=4;ctx.stroke();
 for(let i=0;i<samples.length;i+=3){let p=samples[i];if(p.lift){ctx.fillStyle='#ffcf62';ctx.fillRect(x(p)-1,y(p)-1,2,2)}}
 let p=track.at(0);ctx.fillStyle='#fff';ctx.fillRect(x(p)-4,y(p)-4,8,8);
 for(let b of race.balls){if(['waiting','retired','finished'].includes(b.status))continue;let p=track.at(b.s);ctx.beginPath();ctx.arc(x(p),y(p),b.id===selected?5.5:3.5,0,Math.PI*2);ctx.fillStyle=b.color;ctx.fill();if(b.id===selected){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()}}
}
function frame(now){
 let real=Math.min((now-last)/1000,.10);last=now;
 if(['running','countdown'].includes(race.state)){accum+=real*Number($('speed').value);while(accum>=STEP){race.step(STEP);accum-=STEP}}
 if(renderer){$('cameraCaption').textContent=renderer.render(race,mode,selected,manual,real,$('labelsToggle').checked)}
 if(now-lastUI>170){updateUI();drawMap();lastUI=now}
 requestAnimationFrame(frame);
}
updateUI();requestAnimationFrame(frame);
