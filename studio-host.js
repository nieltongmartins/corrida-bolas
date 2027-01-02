import {LOCAL_INTERVAL} from './studio-motion.js';
import {BroadcastDirector,SubjectDirector,automaticSubjectMode} from './broadcast.js';
import {studioSettings,cameraState,makeProgramFrame,makeControlState,trackDescriptor,pairToken,shareURL,sanitizeCommand} from './studio-state.js';
import {showPairingQR,clearPairingQR} from './studio-qr.js';
import {parseFirebaseConfig,connectFirebase,connectionError,createRemoteRoom} from './studio-firebase.js';
const $=id=>document.getElementById(id);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const STATUS='studioStatus';
export function mountStudio(api){
 const token=pairToken(),channel=typeof BroadcastChannel==='function'?new BroadcastChannel('marble-tv-'+token):null;
 let audioViewer=-Infinity;
 let settings=studioSettings(load('marble-studio',{})),program=cameraState(api.camera()),lastViewer=-Infinity,lastLocal=-Infinity,lastRemote=-Infinity,previousRace,previousTrack,previousSerial,serial=0,descriptor,frame,seq=0,remote=null,connecting=false,offset=0,expires=0,off=[],publishing=false,lastAck='',clockBusy=false,trackPending=false,trackRevision=0,localRevision=-1,lastTick=-Infinity,frameStamp=0,lastDescriptor=-Infinity;
 const director=new BroadcastDirector(),subjectDirector=new SubjectDirector();
 const status=t=>$(STATUS).textContent=t;
 const active=()=>performance.now()-lastViewer<2500;
 const path=k=>remote.client.ref(remote.client.db,'marbleRooms/'+remote.room+(k?'/'+k:''));
 function drawFields(){
  for(const k of ['format','model','opacity','scale','margin','towerMode'])$('studio-'+k).value=settings[k];
  for(const k of ['clean','tower','map','labels','director'])$('studio-'+k).checked=settings[k];
  $('studioSend').disabled=!settings.director;
 }
 function setting(k,v){const before=settings;settings=studioSettings({...settings,[k]:v,...(k==='format'?{model:v==='16:9'?'D':'B'}:{})});if(k==='director'&&settings.director&&!before.director)program=cameraState(api.camera());save('marble-studio',settings);drawFields()}
 for(const k of ['format','model','opacity','scale','margin','towerMode','clean','tower','map','labels','director'])$('studio-'+k).onchange=e=>setting(k,e.target.type==='checkbox'?e.target.checked:e.target.value);
 $('studioSend').onclick=()=>{program=cameraState(api.camera());subjectDirector.reset();if(previousRace)subjectDirector.select(previousRace,program.mode,program.selected);status('Câmera da prévia enviada ao vivo.')};
 $('studioBtn').onclick=()=>{$('studioDialog').showModal();drawFields()};
 $('studioClose').onclick=()=>$('studioDialog').close();
 $('studioOpen').onclick=()=>{
  if(!channel){status('Este navegador não oferece comunicação entre abas. Use o modo Firebase.');return}
  const url=new URL('tv.html',location.href);url.hash='local='+token;
  const w=window.open(url.href,'marble-program-'+token,'popup,width=560,height=900');
  if(!w)status('Pop-up bloqueado. Abra o link da transmissão em outra aba.');else status('Transmissão aberta. Pode mudar de câmera nesta janela.');
  $('studioLocalLink').href=url.href;$('studioLocalLink').hidden=false;
 };
 function localFrame(force=false){
  if(!frame||!channel)return;
  const now=performance.now(),sendTrack=force||localRevision!==trackRevision||now-lastDescriptor>2000;
  channel.postMessage({type:'frame',seq,trackRevision,sentAt:frameStamp,...(sendTrack?{descriptor}:{}),frame});
  if(sendTrack){localRevision=trackRevision;lastDescriptor=now}
 }
 function tickHidden(now){if(document.hidden&&!clockBusy&&now-lastTick>=8){lastTick=now;clockBusy=true;try{api.tick(now)}finally{clockBusy=false}}}
 const performanceStatus=$('studioPerformance');
 function reportRate(m){
  if(!m||!Number.isFinite(m.fps)||!Number.isFinite(m.signal))return;
  performanceStatus.textContent='TV: '+m.fps+' FPS renderizados · sinal '+m.signal+' quadros/s · '+m.width+' × '+m.height+(m.fps<45?' · abaixo da meta de 45 FPS':' · fluidez dentro da meta');
  performanceStatus.dataset.low=String(m.fps<45);
 }
 setInterval(()=>{if(!active()){
  performanceStatus.textContent='TV: aguardando janela local para medir FPS.';
  delete performanceStatus.dataset.low;
  if(remote)tickHidden(performance.now());
 }},1000);
 if(channel)channel.onmessage=e=>{if(!['hello','tick'].includes(e.data?.type))return;lastViewer=performance.now();if(e.data.type==='tick'&&e.data.audioReady)audioViewer=lastViewer;else if(e.data.type==='tick')audioViewer=-Infinity;if(e.data.type==='hello')localFrame(true);reportRate(e.data.metrics);tickHidden(performance.now())};
 function remoteCommand(raw){
  const cmd=sanitizeCommand(raw);if(!cmd)return false;
  if(cmd.type==='startRace')return api.startRace();
  if(cmd.type==='flagReplay'){const [session,id]=cmd.value.split(':').map(Number);return session===serial&&api.flagReplay(id)}
  if(['clean','format','model'].includes(cmd.type)){setting(cmd.type,cmd.value);return true}
  // Remote changes always go directly to program, never silently change a staged preview.
  if(!settings.director)program=cameraState(api.camera());
  if(cmd.type==='replay'||cmd.type==='live')return api.replay(cmd.type);
  if(cmd.type==='position'&&cmd.value>api.count())return false;
  if(cmd.type==='camera')program=cameraState({...program,mode:cmd.value,pan:[0,0,0]});
  if(cmd.type==='position'){
   program=cameraState({...program,rank:cmd.value,mode:program.mode==='broadcast'?'chase':program.mode,...(program.mode==='fixed'?{manual:-1}:{})});
   if(settings.director&&previousRace&&automaticSubjectMode(program.mode)){
    const subject=previousRace.standings()[cmd.value-1];
    if(subject){program=cameraState({...program,selected:subject.id,rank:0});subjectDirector.select(previousRace,program.mode,subject.id)}
   }
  }
  if(cmd.type==='zoom')program=cameraState({...program,zoom:cmd.value});
  if(cmd.type==='rear')program=cameraState({...program,rear:cmd.value});
  if(!settings.director)api.apply(program,cmd.type);
  return true;
 }
 async function stop(){
  const old=remote;remote=null;trackPending=false;for(const f of off)f();off=[];publishing=false;lastAck='';$('studioRemoteStart').disabled=false;$('studioRemoteStop').disabled=true;$('studioRemoteLink').value='';$('studioViewerLink').value='';$('studioRequests').replaceChildren();clearPairingQR($('studioPairingQR'),$('studioQRCanvas'));
  if(old)try{await old.client.remove(old.client.ref(old.client.db,'marbleRooms/'+old.room))}catch{}
  status('Sala remota encerrada. A transmissão local continua.');
 }
 $('studioRemoteStop').onclick=stop;
 $('studioFirebase').value=JSON.stringify(load('marble-firebase',{"apiKey": "AIzaSyCv2JO6jY4dJlSfAahRCRzroz_0mJh7hd0", "authDomain": "marble-ball-cb45c.firebaseapp.com", "databaseURL": "https://marble-ball-cb45c-default-rtdb.firebaseio.com", "projectId": "marble-ball-cb45c", "appId": "1:790267713769:web:ab2c70fba656ecc7c8b878"}),null,2);
 $('studioRemoteStart').onclick=async()=>{
  if(remote||connecting)return;connecting=true;$('studioRemoteStart').disabled=true;status('Conectando ao Firebase…');
  try{
   const config=parseFirebaseConfig($('studioFirebase').value);save('marble-firebase',config);
   const client=await connectFirebase(config),room=pairToken();
   const initialized=await createRemoteRoom(client,room);
   offset=initialized.offset;expires=initialized.expires;
   // The render loop must never publish or expire a room before creation is acknowledged.
   remote={config,client,room,viewer:false,controller:false};
   $('studioRemoteLink').value=shareURL('remote.html',room,config);$('studioViewerLink').value=shareURL('tv.html',room,config);
   $('studioRemoteStop').disabled=false;
   showPairingQR($('studioPairingQR'),$('studioQRCanvas'),$('studioQRHint'),$('studioRemoteLink').value);
   status('Escaneie o QR Code ou abra o link do controle e autorize a solicitação.');
   off.push(client.onValue(client.ref(client.db,'.info/connected'),async s=>{if(!remote||remote.room!==room)return;try{if(s.val()){await client.onDisconnect(path('online')).set(false);await client.set(path('online'),true)}else status('Firebase desconectado; controles locais permanecem ativos.')}catch(e){status(connectionError(e))}}));
   off.push(client.onValue(path('join'),s=>{if(!remote)return;const el=$('studioRequests');el.replaceChildren();for(const [uid,role] of Object.entries(s.val()||{})){
    if((role==='tv'&&remote.viewer)||(role==='control'&&remote.controller))continue;
    const b=document.createElement('button');b.textContent='Autorizar '+(role==='tv'?'TV':'controle')+' · '+uid.slice(-6);b.onclick=async()=>{try{await client.set(path('approved/'+uid),role);if(role==='tv'){remote.viewer=true;trackPending=true;try{await client.set(path('track'),JSON.stringify({revision:trackRevision,descriptor:descriptor||trackDescriptor(api.track())}))}finally{trackPending=false}}else remote.controller=true;b.remove();status('Dispositivo autorizado.')}catch(e){status(connectionError(e))}};el.append(b)
   }}));
   off.push(client.onValue(path('inbox'),async s=>{const c=s.val();if(!remote||!c||c.id===lastAck)return;lastAck=c.id;const valid=typeof c.sentAt==='number'&&Math.abs(Date.now()+offset-c.sentAt)<10000;const ok=valid&&remoteCommand(c);try{await client.update(path(''),{inbox:null,ack:{id:c.id,ok:!!ok}})}catch(e){status(connectionError(e))}}));
   off.push(client.onValue(client.ref(client.db,'.info/serverTimeOffset'),s=>offset=Number(s.val())||0));
  }catch(e){await stop();status(connectionError(e))}finally{connecting=false}
 };
 for(const [button,input] of [['studioCopyRemote','studioRemoteLink'],['studioCopyViewer','studioViewerLink']])$(button).onclick=async()=>{const el=$(input);if(!el.value)return;try{await navigator.clipboard.writeText(el.value);status('Link copiado.')}catch{el.select();status('Selecione e copie o link.')}};
 function publish(race,track,picture,now,dt,hold){
  if(!settings.director)program=cameraState(api.camera());
  if(previousRace!==race||race.serial!==previousSerial){serial++;previousRace=race;previousSerial=race.serial}
  if(track!==previousTrack){previousTrack=track;descriptor=trackDescriptor(track);trackRevision++;if(remote?.viewer){const current=remote;trackPending=true;remote.client.set(path('track'),JSON.stringify({revision:trackRevision,descriptor})).catch(e=>status(connectionError(e))).finally(()=>{if(remote===current)trackPending=false})}}
  if(!active()&&!remote)return;
  if(hold)return;
  if(settings.director&&!picture&&automaticSubjectMode(program.mode)&&!(program.mode==='fixed'&&program.manual>=0)){
   const focus=subjectDirector.update(race,program.mode,program.selected,dt,program.manual);
   program=cameraState({...program,selected:focus.id,rank:0});
  }
  const plan=program.mode==='broadcast'?director.update(race,dt):null;
  if(now-lastLocal>=(active()?LOCAL_INTERVAL:100)){frame=makeProgramFrame(race,picture,program,settings,plan,serial,api.audio?.()||null,api.beltStyle?.());frame.graphics=api.graphics?.();seq++;lastLocal=now;frameStamp=performance.timeOrigin+now;if(active())localFrame()}
  if(remote&&Date.now()+offset>=expires){stop();return}
  if(remote&&frame&&!publishing&&!trackPending&&now-lastRemote>=(remote.viewer?200:1000)){
   lastRemote=now;publishing=true;const current=remote;
   const data={state:{heartbeat:remote.client.serverTimestamp(),...makeControlState(race,frame,program,settings,api.canStart(),api.flagAvailable)},...(remote.viewer?{frame:JSON.stringify({seq,frame,trackRevision})}:{})};
   remote.client.update(path(''),data).catch(e=>status(connectionError(e))).finally(()=>{if(remote===current)publishing=false});
  }
 }
 return {publish,active,audioActive:()=>active()&&performance.now()-audioViewer<2500,remoteActive:()=>!!remote};
}
