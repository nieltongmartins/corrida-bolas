// Read-only program frames. The operator owns the sole Race instance.
import {formatGap} from './physics.js';
export const CAMERAS=['broadcast','overview','fixed','onboard','chase','cinema'];
export const FORMATS={'9:16':[1080,1920],'16:9':[1920,1080],'4:5':[1080,1350],'1:1':[1080,1080]};
const bounded=(v,d,min,max)=>v!==null&&v!==''&&Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):d;
export function studioSettings(raw={}){
 return {format:Object.hasOwn(FORMATS,raw.format)?raw.format:'9:16',model:['A','B','C','D','E'].includes(raw.model)?raw.model:raw.format==='16:9'?'D':'B',opacity:bounded(raw.opacity,.82,.1,1),scale:bounded(raw.scale,1,.7,1.4),margin:bounded(raw.margin,4,1,12),clean:raw.clean===true,map:raw.map!==false,labels:raw.labels===true,director:raw.director===true};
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
 if(['replay','live','startRace'].includes(type)&&value===true)return {type,value};
 return null;
}
export const trackDescriptor=t=>({config:t.config,seed:t.layoutSeed,quantity:t.randomCount,advanced:t.advanced,level:t.competitionLevel,mix:t.obstacleMix});
const copyBall=b=>({id:b.id,name:b.name,color:b.color,extra:b.extra||[],s:b.s,x:b.x,h:b.h||0,v:b.v,q:b.q,fallPos:b.fallPos||null,status:b.status,laps:b.laps,best:Number.isFinite(b.best)?b.best:null,finish:b.finish??null,battle:b.battle?{inventory:b.battle.inventory,effects:b.battle.effects}:null});
export function makeProgramFrame(race,picture,camera,settings,plan,serial){
 const source=picture||race,order=source.standings(),focus=picture?.replayPlan?.ids?.[0]||(camera.mode==='broadcast'?plan?.ids?.[0]:null)||(camera.rank?order[camera.rank-1]?.id:camera.selected),selected=order.find(b=>b.id===focus)||order[0],i=order.indexOf(selected);
 const battle=source.battle?{settings:{visual:source.battle.settings.visual},capsules:source.battle.capsules,traps:source.battle.traps.map(({hitIds,...t})=>t)}:null;
 // Sensor gaps are valid for live standings only. Do not display live gaps in a replay.
 const gap=(a,b)=>picture?'—':formatGap(race.gap(a,b));
 return {serial,time:source.time,state:source.state,previousState:source.previousState||null,mode:source.mode,laps:source.laps,balls:source.balls.map(copyBall),order:order.map(b=>b.id),battle,
 camera:{...camera,selected:selected.id},settings,plan:picture?.replayPlan||(camera.mode==='broadcast'?plan:null),replay:!!picture,
 hud:{position:i+1,count:order.length,ahead:i>0?gap(order[i-1],selected):'—',behind:i<order.length-1?gap(selected,order[i+1]):'—',sector:race.sector(selected.s)+1}};
}
// Keep renderer's race identity stable; update only the read-only facade.
export function updateFacade(target,frame){
 Object.assign(target,{serial:frame.serial,time:frame.time,state:frame.state,previousState:frame.previousState,mode:frame.mode,laps:frame.laps,balls:frame.balls,battle:frame.battle,replayPlan:frame.plan});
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
export function makeControlState(race,frame,program,settings,canStart){
 const order=race.standings();
 const position=program.rank>0?Math.min(program.rank,order.length):Math.max(1,order.findIndex(b=>b.id===(frame?.camera?.selected??program.selected))+1);
 return {position,count:order.length,mode:program.mode,clean:settings.clean,format:settings.format,model:settings.model,time:race.time,raceState:race.state,canStart:canStart===true,
  picks:order.map(b=>({id:b.id,name:b.name,color:b.color,extra:b.extra||[]}))};
}
