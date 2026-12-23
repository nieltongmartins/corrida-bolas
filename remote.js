import {joinStudio} from './studio-client.js';
const $=id=>document.getElementById(id);let client,state=null,starting=false;
const send=(type,value)=>client?.send(type,value);
const startLabel={ready:'▶ Iniciar corrida',finished:'▶ Iniciar corrida',countdown:'Largada…',running:'Corrida em andamento',paused:'Corrida pausada',intermission:'Grid em preparação'};
function updateStart(){
 $('remoteStartRace').disabled=starting||state?.canStart!==true;
 $('remoteStartRace').textContent=startLabel[state?.raceState]||'▶ Iniciar corrida';
}
function updatePicks(s){
 const list=$('position'),count=Math.max(0,Math.min(100,Math.floor(s.count)||0));
 if(list.children.length!==count)list.replaceChildren(...Array.from({length:count},(_,i)=>{
  const btn=document.createElement('button');btn.type='button';btn.dataset.position=i+1;
  const ball=document.createElement('span');ball.className='driver-ball';btn.append(ball,document.createElement('small'));return btn;
 }));
 for(let i=0;i<count;i++){
  const b=s.picks?.[i],btn=list.children[i],ball=btn.firstChild;
  ball.style.setProperty('--ball',b?.color||'#53677e');
  ball.style.setProperty('--paint',[b?.color||'#53677e',...(b?.extra||[]),...(b?.extra?.length?[]:[b?.color||'#53677e'])].join(','));
  ball.textContent=b?.id??'–';btn.lastChild.textContent='P'+(i+1);
  btn.title=btn.ariaLabel='P'+(i+1)+(b?.name?' · '+b.name:'');
  btn.setAttribute('aria-pressed',String(i+1===s.position));
 }
}
let flagsOpen=false,flagSignature='';
function updateFlags(flags){
 const btn=$('remoteFlags'),panel=$('remoteFlagPanel');
 btn.hidden=flags?.enabled!==true;
 if(btn.hidden)flagsOpen=false;
 btn.dataset.active=String(!!flags?.sectors?.length);
 btn.textContent=flags?.sectors?.length?'⚑ Amarela · '+flags.sectors.map(x=>'S'+x).join(' / '):'⚑ Bandeiras'+(flags?.total?' · '+flags.total:'');
 btn.setAttribute('aria-expanded',String(flagsOpen));panel.hidden=!flagsOpen;
 if(!flagsOpen)return;
 const signature=JSON.stringify([state?.replaySerial,flags]);
 if(signature===flagSignature)return;flagSignature=signature;
 $('remoteFlagSummary').textContent=flags.sectors?.length?'Amarela em '+flags.sectors.map(x=>'S'+x).join(' / '):flags.total?'Pista liberada · '+flags.total+' ocorrências':'Nenhuma ocorrência registrada.';
 const items=flags.history||[],list=$('remoteFlagList');
 list.replaceChildren(...items.map(f=>{
  const card=document.createElement('article');card.dataset.active=String(f.active);
  const head=document.createElement('strong');head.textContent='S'+f.sector+' · '+f.name;
  const p=document.createElement('p');p.textContent=f.reason;
  const meta=document.createElement('small');meta.textContent='V'+f.lap+' · '+f.time+' · '+(f.active?'EM VIGOR':'ENCERRADA')+(f.count>1?' · '+f.count+' registros':'');
  const play=document.createElement('button');play.type='button';play.dataset.flagId=f.id;play.disabled=!f.replayReady;
  play.textContent=f.replayReady?'▶ Enviar replay à TV':'Replay indisponível ou preparando…';
  play.onclick=()=>send('flagReplay',String(state.replaySerial)+':'+f.id);
  card.append(head,p,meta,play);return card;
 }));
 if(flags.total>items.length){const note=document.createElement('small');note.textContent='Últimas '+items.length+' de '+flags.total+' ocorrências.';list.append(note)}
}
$('remoteFlags').onclick=()=>{flagsOpen=!flagsOpen;flagSignature='';updateFlags(state?.flags)};
joinStudio('control',{status:(s,ok)=>{$('remoteStatus').textContent=s;$('commands').disabled=!ok;if(!ok){starting=false;flagsOpen=false;updateFlags(null)}else updateFlags(state?.flags);updateStart()},onState:s=>{
 state=s;if(s.canStart!==true)starting=false;updateStart();
 $('remoteInfo').textContent='P'+s.position+' / '+s.count+' · '+s.mode;
 updatePicks(s);updateFlags(s.flags);
 for(const k of ['model','format'])if(document.activeElement!==$(k))$(k).value=s[k];
 $('clean').checked=s.clean;
},onAck:s=>{
 $('remoteAck').textContent=s;
 if(s!=='Enviando…'&&s!=='Comando aplicado.'){starting=false;updateStart()}
}}).then(c=>client=c).catch(e=>{$('remoteStatus').textContent=e.message;$('commands').disabled=true});
$('remoteStartRace').onclick=async()=>{
 if(starting||state?.canStart!==true)return;starting=true;updateStart();
 if(!await send('startRace',true)){starting=false;updateStart()}
};
$('position').onclick=e=>{const btn=e.target.closest('button[data-position]');if(btn)send('position',+btn.dataset.position)};
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>send('camera',b.dataset.camera));
for(const k of ['zoom','format','model','clean'])$(k).onchange=e=>send(k,k==='clean'?e.target.checked:k==='zoom'?+e.target.value:e.target.value);
$('front').onclick=()=>send('rear',false);$('rear').onclick=()=>send('rear',true);$('replay').onclick=()=>send('replay',true);$('live').onclick=()=>send('live',true);
