// Store independent chunks in RAM only. Adjacent chunks share a boundary
// sample so seeking never needs to decode the rest of the race.
import {interpolate} from './replay.js';
export class RaceFilm {
 constructor(){this.reset()}
 reset(){
  this.blocks=[];this.pending=[];this.cache=new Map();this.markers=[];
  this.end=0;this.done=false;this.seen=0;
 }
 record(frame,race,clips=[]){
  if(this.done)return;
  this.pending.push(frame);this.end=frame.time;
  for(const e of race.events||[]){
   if(e.seq<=this.seen||!['lap','finish','elimination','power','incident','yellow','retire','impact'].includes(e.kind))continue;
   if(e.kind==='power'&&!['use','hit'].includes(e.action))continue;
   this.markers.push({time:e.time,label:e.message,ids:e.id?[e.id]:[]});
  }
  this.seen=race.eventSequence??this.seen;
  for(const c of clips)if(c.type==='overtake')this.markers.push({time:c.time,label:c.label,ids:c.ids});
  this.done=race.state==='finished';
  if(this.pending.length<49&&!this.done)return;
  const frames=this.pending;
  this.pending=this.done?[]:[frame];
  const block={start:frames[0].time,end:frame.time};
  this.blocks.push(block);
  if(typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined'){
   block.frames=frames;return;
  }
  // Compression is asynchronous and never blocks the physics loop on IO.
  block.data=pack(frames).catch(()=>{block.frames=frames;return null});
 }
 async read(i){
  const b=this.blocks[i];
  if(b.frames)return b.frames;
  if(!this.cache.has(i)){
   this.cache.set(i,b.data.then(async data=>{
    if(!data)return b.frames;
    const stream=data.stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
   }));
  }
  return this.cache.get(i);
 }
 async sample(time){
  const t=Math.max(0,Math.min(this.end,time));
  const i=this.blocks.findIndex(b=>b.end>=t);
  if(i<0)throw Error('Replay incompleto');
  for(const key of this.cache.keys())if(Math.abs(key-i)>1)this.cache.delete(key);
  if(i+1<this.blocks.length)this.read(i+1).catch(()=>{});
  const frames=await this.read(i),j=frames.findIndex(f=>f.time>=t);
  if(j<=0)return interpolate(frames[0],null,t);
  return interpolate(frames[j-1],frames[j],t);
 }
}
async function pack(frames){
 const raw=new Blob([JSON.stringify(frames)]);
 return new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
