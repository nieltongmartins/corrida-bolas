// One Web Audio mixer per output. No physics clock or RNG is changed.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export const AUDIO_DEFAULTS=Object.freeze({enabled:true,master:75,impacts:75,crowd:18,cues:55,spatial:true});
export function audioSettings(raw={}){
 const p=raw&&typeof raw==='object'?raw:{};
 return {...Object.fromEntries(['master','impacts','crowd','cues'].map(k=>[k,typeof p[k]==='number'&&Number.isFinite(p[k])?clamp(p[k],0,100):AUDIO_DEFAULTS[k]])),enabled:p.enabled!==false,spatial:p.spatial!==false};
}
export const AUDIO_FILES={ball:Array.from({length:6},(_,i)=>'collision-'+(i+1)),wall:Array.from({length:4},(_,i)=>'wall-'+(i+1)),landing:Array.from({length:4},(_,i)=>'landing-'+(i+1)),crowd:['crowd'],cue:['buzzer']};
export const audioPosition=(position,eye,target,enabled=true)=>{
 if(!enabled||!position||!eye||!target)return {gain:1,pan:0};
 const d=position.map((v,i)=>v-eye[i]),distance=Math.hypot(...d),dx=target[0]-eye[0],dz=target[2]-eye[2],l=Math.hypot(dx,dz)||1;
 return {gain:1/(1+(distance/12)**1.7),pan:clamp((d[0]*-dz+d[2]*dx)/l/Math.max(5,distance),-1,1)};
};
export function impactGain(power){return clamp((Math.max(0,power)/6)**.7,0,1)}
// The render pass uses the very same matrix that draws the scene. No audio for
// events behind the camera, outside the viewport, or involving undrawn marbles.
export function soundPointVisible(position,frame,minPixels=0){
 if(!position||!frame?.matrix||!frame.height)return false;
 const m=frame.matrix,[x,y,z]=position;
 const [cx,cy,cz,w]=[0,1,2,3].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12]);
 return Number.isFinite(w)&&w>0&&Math.abs(cx)<=w&&Math.abs(cy)<=w&&Math.abs(cz)<=w&&
  (!minPixels||frame.diameterScale/w>=minPixels);
}
export function visibleSoundEvent(event,frame){
 const ids=event.ballIds;
 if(!frame||!Array.isArray(ids)||ids.length!==(event.kind==='ball'?2:1)||new Set(ids).size!==ids.length||
    !ids.every(id=>frame.visibleIds?.has(id)))return false;
 return soundPointVisible(event.position,frame,5);
}
export function recentSoundEvents(race,window=.55){return (race.soundEvents||[]).filter(e=>e.time<=race.time+1e-6&&e.time>=race.time-window).slice(-48)}
export class RaceAudio{
 constructor(){this.context=null;this.buffers=new Map();this.loops=new Map();this.voices=0;this.seen=new Set();this.key=null;this.time=null;this.count=null;this.state=null;this.lastUpdate=0;this.lastTone=0;this.lastSample=new Map();this.lastShot=null;this.lastImpactAudio=new Map();this.contactVoices=new Set()}
 async unlock(){
  try{
   if(!this.context){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)return false;
    const c=this.context=new Context();this.master=c.createGain();this.master.gain.value=0;
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=5;this.master.connect(limiter);limiter.connect(c.destination);
    this.impactFilter=c.createBiquadFilter();this.impactFilter.type='lowpass';this.impactFilter.frequency.value=2900;this.impactFilter.Q.value=.55;this.impactFilter.connect(this.master);
    const revision=import.meta.url.split('?')[1]||'';
    const names=[...new Set(Object.values(AUDIO_FILES).flat())];
    this.loading=Promise.allSettled(names.map(async name=>{const res=await fetch(new URL('audio/'+name+'.mp3'+(revision?'?'+revision:''),import.meta.url));if(!res.ok)throw Error(name);this.buffers.set(name,await c.decodeAudioData(await res.arrayBuffer()))}));
   }
   if(this.context.state!=='running')await this.context.resume();
   return this.context.state==='running';
  }catch{return false}
 }
 get ready(){return this.context?.state==='running'}
 level(node,value,t=.07){if(!node)return;node.gain.setTargetAtTime(value,this.context.currentTime,t)}
 sample(kind,volume,pan=0,rate=1){
  if(!this.ready||volume<.008||this.voices>=6)return;
  const group=AUDIO_FILES[kind]||[],available=group.filter(n=>this.buffers.has(n));if(!available.length)return;
  const alternate=available.filter(n=>n!==this.lastSample.get(kind)),pool=alternate.length?alternate:available;
  const name=pool[Math.floor(Math.random()*pool.length)];this.lastSample.set(kind,name);
  const c=this.context,s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner?.();
  s.buffer=this.buffers.get(name);s.playbackRate.value=rate;g.gain.value=volume;
  const contact=['ball','wall','landing'].includes(kind),destination=contact?this.impactFilter:this.master;
  s.connect(g);if(p){g.connect(p);p.pan.value=pan;p.connect(destination)}else g.connect(destination);
  const voice={source:s,gain:g};if(contact)this.contactVoices.add(voice);
  this.voices++;s.onended=()=>{this.voices--;this.contactVoices.delete(voice);s.disconnect();g.disconnect();p?.disconnect()};s.start();
 }
 tone(action,volume){
  if(!this.ready||volume<.01||this.voices>=6)return;
  const c=this.context,now=c.currentTime;if(now-this.lastTone<.09)return;this.lastTone=now;
  const osc=c.createOscillator(),gain=c.createGain();osc.type=action==='hit'?'triangle':'sine';
  osc.frequency.setValueAtTime(action==='hit'?180:action==='collect'?620:420,now);osc.frequency.exponentialRampToValueAtTime(action==='hit'?85:820,now+.14);
  gain.gain.setValueAtTime(volume*.17,now);gain.gain.exponentialRampToValueAtTime(.001,now+.17);osc.connect(gain);gain.connect(this.master);const voice={source:osc,gain};this.contactVoices.add(voice);this.voices++;osc.onended=()=>{this.voices--;this.contactVoices.delete(voice);osc.disconnect();gain.disconnect()};osc.start();osc.stop(now+.18);
 }
 loop(name,volume,rate=1){
  if(!this.ready)return;
  let l=this.loops.get(name);
  if(!l&&volume>.005&&this.buffers.has(name)){const c=this.context,s=c.createBufferSource(),g=c.createGain();s.buffer=this.buffers.get(name);s.loop=true;g.gain.value=0;s.connect(g);g.connect(this.master);s.start();l={s,g};this.loops.set(name,l)}
  if(!l)return;
  this.level(l.g,volume,.17);l.s.playbackRate.setTargetAtTime(rate,this.context.currentTime,.2);
 }
 stopContacts(){if(!this.ready)return;const t=this.context.currentTime;for(const voice of this.contactVoices){voice.gain.gain.cancelScheduledValues(t);voice.gain.gain.setTargetAtTime(0,t,.008);try{voice.source.stop(t+.035)}catch{}}this.contactVoices.clear()}
 silence(){if(!this.ready)return;this.stopContacts();this.level(this.master,0,.04);for(const l of this.loops.values())this.level(l.g,0,.06)}
 update(view,track,renderer,settings,{key=view?.serial,replay=false,muted=false,paused=false}={}){
  if(!this.ready||!view||!track||!settings.enabled||muted){this.silence();this.time=null;return}
  const c=this.context,now=c.currentTime;if(now-this.lastUpdate<.025)return;this.lastUpdate=now;
  this.level(this.master,settings.master/100);
  const changed=key!==this.key||this.time!==null&&view.time<this.time-.1;
  if(changed){this.stopContacts();this.key=key;this.seen.clear();this.count=null;this.state=null;this.lastShot=null;this.lastImpactAudio.clear()}
  const prev=this.time;this.time=view.time;
  const running=view.state==='running'&&!paused,finished=view.state==='finished'&&!replay;
  const eye=renderer?.eye,target=renderer?.target,frame=renderer?.audioFrame;
  const atmosphere=paused||view.state==='paused'?0:finished ? .55 : view.state==='running' ? (replay ? .08 : .22) : view.state==='countdown' ? .2 : 0;
  this.loop('crowd',settings.crowd/100*atmosphere);
  if(!replay&&view.state==='countdown'&&!paused){const n=Math.ceil(view.countdown);if(n!==this.count&&n>=1&&n<=3){this.sample('cue',settings.cues/100*.22,0,1.22);this.count=n}}
  if(!replay&&running&&this.state==='countdown')this.sample('cue',settings.cues/100*.35,0,.84);
  this.state=view.state;
  if(!running){this.stopContacts();return}
  if(changed||prev===null)return;
  // A shot change discards pending contacts from the old view. At most 180 ms
  // of simulation history is eligible; the displayed frame is authoritative.
  if(!frame||frame.serial!==view.serial||Math.abs(frame.time-view.time)>1e-6)return;
  const shotChanged=this.lastShot!==frame.shot;this.lastShot=frame.shot;
  const events=(view.soundEvents||[]).filter(e=>e.time<=view.time+1e-6&&e.time>=Math.max(view.time-.18,prev-.035)&&!this.seen.has(e.seq));
  if(shotChanged){this.stopContacts();for(const e of events)this.seen.add(e.seq);return;}
  const candidates=[];
  for(const e of events){this.seen.add(e.seq);
   if(!visibleSoundEvent(e,frame))continue;
   const {gain,pan}=audioPosition(e.position,eye,target,settings.spatial);
   if(e.kind==='power'){if(settings.battle!==false)this.tone(e.action,settings.cues/100*gain);continue}
   const threshold=e.kind==='ball'?.65:e.kind==='wall'||e.kind==='obstacle'?1.15:1.5;
   if(!Number.isFinite(e.power)||e.power<threshold)continue;
   const kind=e.kind==='obstacle'?'wall':e.kind==='fall'?'landing':e.kind;
   if(!['ball','wall','landing'].includes(kind))continue;
   const contact=kind+':'+[...e.ballIds].sort((a,b)=>a-b).join(':');
   if(now-(this.lastImpactAudio.get(contact)??-Infinity)<.19)continue;
   const volume=settings.impacts/100*gain*impactGain(e.power)*(kind==='ball'?.52:.34);
   candidates.push({kind,contact,volume,pan,rate:.84+Math.random()*.12});
  }
  if(this.seen.size>512)this.seen=new Set([...this.seen].slice(-128));
  candidates.sort((a,b)=>b.volume-a.volume).slice(0,3).forEach(e=>{this.lastImpactAudio.set(e.contact,now);this.sample(e.kind,e.volume,e.pan,e.rate)});
 }
}
