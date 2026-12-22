import {joinStudio} from './studio-client.js';
const $=id=>document.getElementById(id);let client;
const send=(type,value)=>client?.send(type,value);
joinStudio('control',{status:(s,ok)=>{$('remoteStatus').textContent=s;$('commands').disabled=!ok},onState:s=>{
 $('remoteInfo').textContent='P'+s.position+' / '+s.count+' · '+s.mode;
 if($('position').options.length!==s.count){$('position').replaceChildren(...Array.from({length:s.count},(_,i)=>new Option('P'+(i+1),i+1)))}
 for(const k of ['position','model','format'])if(document.activeElement!==$(k))$(k).value=s[k];
 $('clean').checked=s.clean;
},onAck:s=>$('remoteAck').textContent=s}).then(c=>client=c).catch(e=>$('remoteStatus').textContent=e.message);
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>send('camera',b.dataset.camera));
for(const k of ['position','zoom','format','model','clean'])$(k).onchange=e=>send(k,k==='clean'?e.target.checked:['zoom','position'].includes(k)?+e.target.value:e.target.value);
$('front').onclick=()=>send('rear',false);$('rear').onclick=()=>send('rear',true);$('replay').onclick=()=>send('replay',true);$('live').onclick=()=>send('live',true);
