import {beltStyle as sanitizeBeltStyle} from './belts.js';
// Read-only program frames. The operator owns the sole Race instance.
import {formatGap,formatTime} from './physics.js';
import {lapCrossings} from './studio-timing.js';
export const CAMERAS=['broadcast','overview','fixed','onboard','chase','cinema'];
export const FORMATS={'9:16':[1080,1920],'16:9':[1920,1080],'4:5':[1080,1350],'1:1':[1080,1080]};
const bounded=(v,d,min,max)=>v!==null&&v!==''&&Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):d;
export function studioSettings(raw={}){
 return {format:Object.hasOwn(FORMATS,raw.format)?raw.format:'9:16',model:['A','B','C','D','E'].includes(raw.model)?raw.model:raw.format==='16:9'?'D':'B',opacity:bounded(raw.opacity,.82,.1,1),scale:bounded(raw.scale,1,.7,1.4),margin:bounded(raw.margin,4,1,12),clean:raw.clean===true,tower:raw.tower!==false,towerMode:['auto','passages','always'].includes(raw.towerMode)?raw.towerMode:'auto',map:raw.map!==false,labels:raw.labels===true,director:raw.director===true};
}
export function cameraState(raw={}){
 return {mode:CAMERAS.includes(raw.mode)?raw.mode:'broadcast',selected:Math.round(bounded(raw.selected,1,1,100)),rank:Math.round(bounded(raw.rank,0,0,100)),manual:Math.round(bounded(raw.manual,-1,-1,1000)),zoom:bounded(raw.zoom,1,.1,10),rear:raw.rear===true,pan:Array.isArray(raw.pan)&&raw.pan.length===3?raw.pan.map(v=>bounded(v,0,-10000,10000)):[0,0,0]};
}
export function sanitizeCommand(c){
 if(!c||typeof c!=='object')return null;
 const {type,value}=c;
 if(type==='camera'&&CAMERAS.includes(value))return {type,value};
 if(type==='position'&&Number.isInteger(value)&&value>=1&&value<=100)return {type,value};
 if(type==='zoom'&&typeof value==='number'&&value>=.1&&value<=10)return {type,value};
 if(type==='rear'&&typeof value==='boolean'||type==='clean'&&typeof value==='boolean')return {type,value};
 if(type==='model'&&['A','B','C','D','E'].includes(value))return {type,value};
 if(type==='format'&&Object.hasOwn(FORMATS,value))return {type,value};
 if(type==='flagReplay'&&typeof value==='string'&&/^\d{1,8}:\d{1,8}$/.test(value))return {type,value};
 if(['replay','live','startRace'].includes(type)&&value===true)return {type,value};
 return null;
}
export const trackDescriptor=t=>({config:t.config,seed:t.layoutSeed,quantity:t.randomCount,advanced:t.advanced,level:t.competitionLevel,mix:t.obstacleMix});
const copyBall=b=>({air:!!b.air,id:b.id,name:b.name,color:b.color,extra:b.extra||[],routeId:b.routeId??null,powerWarp:b.powerWarp||0,s:b.s,x:b.x,h:b.h||0,v:b.v,vx:b.vx||0,q:b.q,fallPos:b.fallPos||null,status:b.status,laps:b.laps,best:Number.isFinite(b.best)?b.best:null,finish:b.finish??null,finishMotion:b.finishMotion??null,battle:b.battle?{inventory:b.battle.inventory,effects:b.battle.effects}:null});
// Timing uses real sensor crossings, last completed laps and official finish times.
export function timingSnapshot(race,order=race.standings()){
 const qual=race.mode==='qual',final=race.state==='finished',out=b=>['retired','falling','eliminated'].includes(b.status);
 return {column:qual?'MELHOR':final?'TEMPO':'ÚLT. V',rows:order.map((b,i)=>{
  const status=b.status==='retired'?'DNF':b.status==='eliminated'?'ELIM':b.status==='falling'?'SAÍDA':b.status==='finished'?'FIN':'';
  const measured=qual?b.best:final?b.finish:b.last;
  return {id:b.id,time:formatTime(measured===null?Infinity:measured),interval:i&&!out(b)&&!out(order[i-1])?formatGap(race.gap(order[i-1],b)):'—',leader:i&&!out(b)?formatGap(race.gap(order[0],b)):'—',status};
 })};
}
// Keep three leaders pinned; page the other positions instead of covering the circuit.
export function towerPage(rows,seconds,pageSize=8){
 if(rows.length<=pageSize)return {rows,first:1,last:rows.length,pages:1,page:1};
 const pinned=Math.min(3,Math.max(0,pageSize-1)),size=Math.max(1,pageSize-pinned),pages=Math.ceil((rows.length-pinned)/size),page=Math.floor(Math.max(0,seconds)/8)%pages,start=pinned+page*size,end=Math.min(rows.length,start+size);
 return {rows:[...rows.slice(0,pinned),...rows.slice(start,end)],first:start+1,last:end,pages,page:page+1};
}
// The TV receives only currently active sectors; the authorized controller gets
// a bounded recent history. No live warnings are superimposed on archived replay.
export function flagSnapshot(race,history=false){
 const enabled=race.flagsEnabled===true&&race.track?.advanced===true&&race.mode==='race';
 const running=['running','paused'].includes(race.state),items=enabled?(race.yellowFlags||[]):[];
 const sectors=enabled&&running?(race.yellowUntil||[]).flatMap((t,i)=>t>race.time?[i+1]:[]):[];
 const active=f=>running&&f.until>race.time;
 const brief=f=>({id:f.id,driverId:f.driverId,name:f.name,color:f.color,sector:f.sector,lap:f.lap,time:formatTime(f.time),reason:f.reason,count:f.count,active:active(f)});
 const latest=items.findLast(active);
 return {enabled,sectors,total:items.length,activeCount:items.filter(active).length,latest:latest?brief(latest):null,...(history?{history:items.slice(-30).reverse().map(brief)}:{})};
}
export function resultSnapshot(race,order=race.standings()){
 if(race.state!=='finished')return null;
 const qual=race.mode==='qual',solo=race.mode==='test';
 return {title:qual?'Classificação concluída':solo?'Teste de volta':race.combat?'Combate concluído':race.winBySurvival?'Vitória por sobrevivência':'Bandeirada final',
  column:qual?'GRID':'TEMPO TOTAL',rows:order.map((b,i)=>({id:b.id,rank:i+1,status:b.status,lap:b.laps,best:formatTime(b.best),total:b.status==='eliminated'?formatTime(b.eliminatedAt)+' · ELIM':b.status==='retired'?'DNF':solo?formatTime(b.best):qual?'P'+(i+1):formatTime(b.finish??Infinity),gap:i?formatGap(race.gap(order[0],b)):'—',survivor:!!b.finishReason})),
  photo:!qual&&!solo&&Number.isFinite(order[0]?.finish)&&Number.isFinite(order[1]?.finish)?Math.max(0,order[1].finish-order[0].finish):null};
}
export function makeProgramFrame(race,picture,camera,settings,plan,serial,audio=null,beltStyle=null){
 const source=picture||race,order=source.standings(),focus=picture?.replayPlan?.ids?.[0]||(camera.mode==='broadcast'?plan?.ids?.[0]:null)||(camera.rank?order[camera.rank-1]?.id:camera.selected),selected=order.find(b=>b.id===focus)||order[0],i=order.indexOf(selected);
 const battle=source.battle?{settings:{visual:source.battle.settings.visual,reveal:source.battle.settings.reveal},capsules:source.battle.capsules.map(c=>({...c})),traps:source.battle.traps.map(({hitIds,...t})=>t),projectiles:(source.battle.projectiles||[]).map(({hitIds,...p})=>({...p})),bursts:(source.battle.bursts||[]).map(p=>({...p})),discardPool:[...(source.battle.discardPool||[])],drops:(source.battle.drops||[]).map(p=>({...p})),portals:(source.battle.portals||[]).map(p=>({...p}))}:null;
 // Sensor gaps are valid for live standings only. Do not display live gaps in a replay.
 const gap=(a,b)=>picture?'—':formatGap(race.gap(a,b));
 return {serial,audio,beltStyle:sanitizeBeltStyle(beltStyle),audioPaused:picture?!!picture.audioPaused:!!race.catchup,soundEvents:(source.soundEvents||[]).filter(e=>e.time<=source.time+1e-6&&e.time>=source.time-.55).slice(-32),time:source.time,presentationTime:source.presentationTime??source.time,state:source.state,trackName:race.track?.config?.name||'',countdown:picture?null:race.countdown,qualLaps:race.qualLaps,
 timing:picture?null:timingSnapshot(race,order),crossings:picture?null:lapCrossings(race,order),result:picture?null:resultSnapshot(race,order),flags:picture?null:flagSnapshot(race),previousState:source.previousState||null,mode:source.mode,laps:source.laps,balls:source.balls.map(copyBall),order:order.map(b=>b.id),battle,
 camera:{...camera,selected:selected.id},settings,plan:picture?.replayPlan||(camera.mode==='broadcast'?plan:null),replay:!!picture,
 hud:{position:i+1,count:order.length,ahead:i>0?gap(order[i-1],selected):'—',behind:i<order.length-1?gap(selected,order[i+1]):'—',sector:race.sector(selected.s)+1}};
}
// Keep renderer's race identity stable; update only the read-only facade.
export function updateFacade(target,frame){
 Object.assign(target,{soundEvents:frame.soundEvents||[],countdown:frame.countdown,serial:frame.serial,time:frame.time,presentationTime:frame.presentationTime??frame.time,state:frame.state,previousState:frame.previousState,mode:frame.mode,laps:frame.laps,balls:frame.balls,battle:frame.battle,replayPlan:frame.plan});
 target.standings=()=>frame.order.map(id=>target.balls.find(b=>b.id===id)).filter(Boolean);
 return target;
}
export function pairToken(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')}
export function shareURL(page,room,config){
 const url=new URL(page,location.href);url.search='';url.hash=new URLSearchParams({room,config:JSON.stringify(config)}).toString();return url.href;
}
export function readPair(hash){
 try{const p=new URLSearchParams(hash.replace(/^#/,'')),room=p.get('room');return /^[a-f0-9]{32}$/.test(room)?{room,config:JSON.parse(p.get('config'))}:null}catch{return null}
}

// Publish only compact, live position metadata to the phone, never replay order.
export function makeControlState(race,frame,program,settings,canStart,flagAvailable=()=>false){
 const order=race.standings();
 const position=program.rank>0?Math.min(program.rank,order.length):Math.max(1,order.findIndex(b=>b.id===(frame?.camera?.selected??program.selected))+1);
 const flags=flagSnapshot(race,true);flags.history=flags.history.map(f=>({...f,replayReady:!!flagAvailable(f.id)}));
 return {position,count:order.length,replaySerial:frame?.serial??0,mode:program.mode,clean:settings.clean,format:settings.format,model:settings.model,time:race.time,raceState:race.state,canStart:canStart===true,flags,
  picks:order.map(b=>({id:b.id,name:b.name,color:b.color,extra:b.extra||[]}))};
}
