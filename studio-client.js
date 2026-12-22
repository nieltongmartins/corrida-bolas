import {connectFirebase,connectionError} from './studio-firebase.js';
import {pairToken,readPair,sanitizeCommand} from './studio-state.js';
export async function joinStudio(role,{status,onState=()=>{},onFrame=()=>{},onTrack=()=>{},onAck=()=>{}}){
 const pair=readPair(location.hash);if(!pair)throw Error('Abra o link de pareamento gerado no Estúdio TV.');
 const client=await connectFirebase(pair.config,role),base='marbleRooms/'+pair.room,ref=k=>client.ref(client.db,base+'/'+k);
 let approved=false,online=false,hostOnline=false,heartbeat=0,offset=0,pending=null,closed=false,off=[];
 const ready=()=>approved&&online&&hostOnline&&Math.abs(Date.now()+offset-heartbeat)<8000&&!closed;
 const update=()=>status(!online?'Conectando ao Firebase…':!approved?'Aguardando autorização no Estúdio TV.':ready()?'Conectado':'Aguardando sinal da corrida.',ready());
 const own=ref('join/'+client.uid);
 if(!(await client.get(own)).exists())await client.set(own,role);
 off.push(client.onValue(client.ref(client.db,'.info/connected'),v=>{online=v.val()===true;update()}));
 off.push(client.onValue(client.ref(client.db,'.info/serverTimeOffset'),v=>{offset=Number(v.val())||0}));
 off.push(client.onValue(ref('approved/'+client.uid),v=>{
  if(v.val()!==role){approved=false;update();return}if(approved)return;approved=true;
  off.push(client.onValue(ref('online'),s=>{hostOnline=s.val()===true;update()},()=>{hostOnline=false;update()}));
  off.push(client.onValue(ref('state'),s=>{const v=s.val();heartbeat=v?.heartbeat||0;if(v)onState(v);update()},()=>{heartbeat=0;update()}));
  if(role==='tv'){
   off.push(client.onValue(ref('track'),s=>{if(typeof s.val()==='string')try{onTrack(JSON.parse(s.val()))}catch(e){status(connectionError(e),false)}}));
   off.push(client.onValue(ref('frame'),s=>{if(typeof s.val()==='string')try{onFrame(JSON.parse(s.val()))}catch(e){status(connectionError(e),false)}}));
  }else off.push(client.onValue(ref('ack'),s=>{const a=s.val();if(a&&pending?.id===a.id){pending=null;onAck(a.ok?'Comando aplicado.':'Comando recusado.');update()}}));
 },()=>{approved=false;update()}));
 const timer=setInterval(()=>{if(pending&&Date.now()-pending.at>12000){pending=null;onAck('Sem confirmação. Confira o estado antes de repetir.')}update()},1000);
 return {close(){closed=true;clearInterval(timer);off.forEach(f=>f());update()},async send(type,value){
  if(role!=='control'||!ready()||pending)return false;
  const c=sanitizeCommand({type,value});if(!c)return false;const id=pairToken();pending={id,at:Date.now()};onAck('Enviando…');
  try{await client.set(ref('inbox'),{...c,id,sentAt:Math.round(Date.now()+offset)});return true}catch(e){pending=null;onAck(connectionError(e));return false}
 }};
}
