import {BELT_SPEED,BELT_STYLES,beltStyle,nearestBeltSources} from './belts.js';
// One Web Audio mixer per output. No physics clock or RNG is changed.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export const AUDIO_DEFAULTS=Object.freeze({enabled:true,master:75,impacts:75,crowd:18,cues:55,rolling:15,belt:24,crowdEnabled:true,rollingEnabled:true,beltEnabled:true,spatial:true});
export function audioSettings(raw={}){
 const p=raw&&typeof raw==='object'?raw:{};
 return {...Object.fromEntries(['master','impacts','crowd','cues','rolling','belt'].map(k=>[k,typeof p[k]==='number'&&Number.isFinite(p[k])?clamp(p[k],0,100):AUDIO_DEFAULTS[k]])),enabled:p.enabled!==false,spatial:p.spatial!==false,crowdEnabled:p.crowdEnabled!==false,rollingEnabled:p.rollingEnabled!==false,beltEnabled:p.beltEnabled!==false};
}
export const AUDIO_FILES={ball:Array.from({length:6},(_,i)=>'collision-'+(i+1)),wall:Array.from({length:4},(_,i)=>'wall-'+(i+1)),landing:Array.from({length:4},(_,i)=>'landing-'+(i+1)),crowd:['crowd'],rolling:['rolling-table'],cue:['buzzer']};
export const audioPosition=(position,eye,target,enabled=true)=>{
 if(!enabled||!position||!eye||!target)return {gain:1,pan:0};
 const d=position.map((v,i)=>v-eye[i]),distance=Math.hypot(...d),dx=target[0]-eye[0],dz=target[2]-eye[2],l=Math.hypot(dx,dz)||1;
 return {gain:1/(1+(distance/12)**1.7),pan:clamp((d[0]*-dz+d[2]*dx)/l/Math.max(5,distance),-1,1)};
};
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
// A virtual microphone at the actual camera. Distance is continuous even
// outside the viewport; direction gently attenuates sources behind the lens.
export function rollingPosition(ball,eye,target){
 const silent={gain:0,pan:0,rate:1};
 if(!ball?.position||!eye||!target||ball.covered||!Number.isFinite(ball.speed)||ball.speed<=.15)return silent;
 const d=ball.position.map((v,i)=>v-eye[i]),dist=Math.hypot(...d);
 const f=target.map((v,i)=>v-eye[i]),len=Math.hypot(...f)||1;
 if(!Number.isFinite(dist)||dist>=48)return silent;
 const cosine=d.reduce((n,v,i)=>n+v*f[i],0)/(Math.max(.001,dist)*len);
 const direction=.48+.52*smooth(-.8,.8,cosine);
 const proximity=1/(1+(dist/8)**1.8)*(1-smooth(25,48,dist));
 const motion=smooth(.15,3,ball.speed)*(.55+.45*smooth(3,19,ball.speed));
 const pan=audioPosition(ball.position,eye,target,true).pan;
 return {gain:proximity*direction*motion,pan,rate:clamp(.68+ball.speed*.035,.7,1.30)};
}
export function rollingMix(balls,eye,target,volume,spatial=true){
 const sources=(balls||[]).map(b=>({id:b.id,...rollingPosition(b,eye,target)})).filter(b=>b.gain>.0005);
 // A pack is louder than one marble, but does not grow to an overwhelming
 // wall of sound. Individual source gains, phases and panning remain separate.
 const total=sources.reduce((n,b)=>n+b.gain,0),scale=clamp(volume/100,0,1)*.75/Math.max(1,total/1.65);
 return sources.map(b=>({...b,gain:b.gain*scale,pan:spatial?b.pan:0}));
}
// Mechanical motor sound is sourced from the ramp itself, not the selected
// marble. Independent from crowd/rolling volume; continuously attenuated in 3D.
export function beltSoundMix(track,eye,target,volume=24,spatial=true){
 if(!eye||!target||!volume)return {gain:0,pan:0};
 let total=0,weighted=0;
 for(const {position,distance} of nearestBeltSources(track,eye)){
  const gain=1/(1+(distance/9)**1.65)*(1-smooth(26,48,distance));
  if(gain<=0)continue;total+=gain;weighted+=gain*audioPosition(position,eye,target).pan;
 }
 return {gain:clamp(volume/100,0,1)*.66*Math.min(1,total),pan:spatial&&total?weighted/total:0};
}
// Original, loop-safe, non-musical motor/drive noise. Each material has its
// own clatter cadence tied to transport pitch, a restrained hum and grit.
export function beltLoopSamples(style,sampleRate){
 const chosen=beltStyle(style),pitch=BELT_STYLES[chosen].pitch,seconds=2,n=Math.round(sampleRate*seconds),data=new Float32Array(n),hz=BELT_SPEED/pitch;
 const clack=chosen==='metal'?.23:chosen==='rollers'?.16:chosen==='rubber'?.065:.045;
 let seed=72813,noise=0;
 for(let i=0;i<n;i++){
  const t=i/sampleRate,cycle=(t*hz)%1;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise=noise*.82+(seed/4294967296*2-1)*.18;
  const rumble=.09*Math.sin(t*2*Math.PI*58)+.035*Math.sin(t*2*Math.PI*116);
  const texture=noise*(.14+clack*Math.exp(-cycle*13)) + clack*Math.exp(-cycle*18)*Math.sin(t*2*Math.PI*(chosen==='metal'?313:226));
  const fade=Math.min(1,i/Math.max(1,sampleRate*.008),(n-1-i)/Math.max(1,sampleRate*.008));
  data[i]=clamp((rumble+texture)*fade,-.5,.5);
 }
 return data;
}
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
 constructor(){this.context=null;this.buffers=new Map();this.loops=new Map();this.voices=0;this.seen=new Set();this.key=null;this.time=null;this.count=null;this.state=null;this.lastUpdate=0;this.lastTone=0;this.lastSample=new Map();this.lastShot=null;this.lastImpactAudio=new Map();this.contactVoices=new Set();this.rollingVoices=new Map();this.beltBuffers=new Map();this.beltVoice=null;this.beltClock=null}
 async unlock(){
  try{
   if(!this.context){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)return false;
    const c=this.context=new Context();this.master=c.createGain();this.master.gain.value=0;
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=5;this.master.connect(limiter);limiter.connect(c.destination);
    this.impactFilter=c.createBiquadFilter();this.impactFilter.type='lowpass';this.impactFilter.frequency.value=2900;this.impactFilter.Q.value=.55;this.impactFilter.connect(this.master);
    this.rollingFilter=c.createBiquadFilter();this.rollingFilter.type='lowpass';this.rollingFilter.frequency.value=2400;this.rollingFilter.Q.value=.45;this.rollingFilter.connect(this.master);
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
 stopRolling(fade=.035){
  if(!this.ready)return;
  for(const [id,v] of this.rollingVoices)this.releaseRolling(id,v,fade);
 }
 releaseRolling(id,v,fade=.10){
  const t=this.context.currentTime;this.rollingVoices.delete(id);
  v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,fade/4);
  try{v.s.stop(t+fade)}catch{}
 }
 updateRolling(frame,eye,target,settings){
  if(!this.ready||!settings.rollingEnabled||!settings.rolling){this.stopRolling();return}
  const c=this.context,buffer=this.buffers.get('rolling-table');
  if(!buffer)return;
  const sources=rollingMix(frame?.rolling,eye,target,settings.rolling,settings.spatial);
  const active=new Set();
  for(const b of sources){
   if(b.gain<.0003)continue;
   active.add(b.id);let v=this.rollingVoices.get(b.id);
   if(!v){
    const s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner?.();s.buffer=buffer;s.loop=true;s.playbackRate.value=b.rate;g.gain.value=0;
    s.connect(g);if(p){g.connect(p);p.pan.value=b.pan;p.connect(this.rollingFilter)}else g.connect(this.rollingFilter);
    v={s,g,p};this.rollingVoices.set(b.id,v);
    s.onended=()=>{s.disconnect();g.disconnect();p?.disconnect()};
    s.start(0,((Number(b.id)||0)*.6180339887%1)*buffer.duration);
   }
   this.level(v.g,b.gain,.12);v.s.playbackRate.setTargetAtTime(b.rate,c.currentTime,.16);
   v.p?.pan.setTargetAtTime(b.pan,c.currentTime,.12);
  }
  for(const [id,v] of this.rollingVoices)if(!active.has(id))this.releaseRolling(id,v);
 }
 stopBelt(){
  this.beltClock=null;
  const v=this.beltVoice;if(!v)return;this.beltVoice=null;
  const now=this.context.currentTime;v.g.gain.cancelScheduledValues(now);this.level(v.g,0,.018);
  try{v.s.stop(now+.075)}catch{}
 }
 updateBelt(view,track,renderer,settings,shotChanged){
  const {gain,pan}=settings.beltEnabled?beltSoundMix(track,renderer?.eye,renderer?.target,settings.belt,settings.spatial):{gain:0,pan:0};
  if(gain<.001||!this.context.createBuffer){this.stopBelt();return}
  const c=this.context,now=c.currentTime,style=beltStyle(renderer?.beltStyle);
  if(shotChanged||this.beltVoice&&this.beltVoice.style!==style)this.stopBelt();
  let v=this.beltVoice;
  if(!v){
   if(!this.beltBuffers.has(style)){const pcm=beltLoopSamples(style,c.sampleRate),buffer=c.createBuffer(1,pcm.length,c.sampleRate);buffer.getChannelData(0).set(pcm);this.beltBuffers.set(style,buffer)}
   const s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner?.();
   s.buffer=this.beltBuffers.get(style);s.loop=true;g.gain.value=0;
   s.connect(g);if(p){g.connect(p);p.pan.value=pan;p.connect(this.master)}else g.connect(this.master);
   v=this.beltVoice={s,g,p,style};s.onended=()=>{s.disconnect();g.disconnect();p?.disconnect()};s.start(0,Math.max(0,view.time)%s.buffer.duration);
  }
  const prev=this.beltClock;
  // Track the displayed simulation clock (including slow motion replay).
  if(prev&&now>prev.now&&view.time>=prev.time){const rate=clamp((view.time-prev.time)/(now-prev.now),.4,3);v.s.playbackRate.setTargetAtTime(rate,now,.15)}
  this.beltClock={now,time:view.time};this.level(v.g,gain,.12);v.p?.pan.setTargetAtTime(pan,now,.10);
 }
 stopContacts(){if(!this.ready)return;const t=this.context.currentTime;for(const voice of this.contactVoices){voice.gain.gain.cancelScheduledValues(t);voice.gain.gain.setTargetAtTime(0,t,.008);try{voice.source.stop(t+.035)}catch{}}this.contactVoices.clear()}
 // Ruído filtrado compartilhado, com no máximo duas fontes simultâneas.
 weatherMix(events,eye,target,settings){
  const c=this.context;
  this.weatherVoices??=[];
  for(let i=0;i<2;i++){
   const e=events?.[i];
   let voice=this.weatherVoices[i];
   if(!e||!e.power){if(voice)this.level(voice.g,0,.045);continue}
   if(!voice){
    if(!this.weatherNoise){
     const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate),data=buffer.getChannelData(0);
     let seed=43;
     for(let j=0;j<data.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      data[j]=seed/2147483648-1;
     }
     this.weatherNoise=buffer;
    }
    const source=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner?.();
    g.gain.value=0;source.buffer=this.weatherNoise;source.loop=true;
    source.connect(filter);filter.connect(g);g.connect(pan||this.master);pan?.connect(this.master);source.start();
    voice=this.weatherVoices[i]={source,filter,g,pan};
   }
   const {gain,pan}=audioPosition(e.pos,eye,target,settings.spatial);
   const thunder=e.id==='rain'&&e.age>3.35&&e.age<4.8;
   const hz=thunder?180:({rain:4800,snow:940,wind:620,quake:115,eruption:300,moon:1450,heavy:155,tsunami:1100,whirl:730,solar:2600})[e.id]||510;
   voice.filter.type=hz<400?'lowpass':'bandpass';
   voice.filter.frequency.setTargetAtTime(hz*(1+.17*Math.sin(e.age*4)),c.currentTime,.06);
   voice.pan?.pan.setTargetAtTime(pan,c.currentTime,.08);
   this.level(voice.g,(settings.cues/100)*e.power*(.15+.85*gain)*(thunder?1.7:hz<400?.94:.19));
  }
 }
 silence(){if(!this.ready)return;this.weatherMix([]);this.stopContacts();this.stopRolling();this.stopBelt();this.level(this.master,0,.04);for(const l of this.loops.values())this.level(l.g,0,.06)}
 update(view,track,renderer,settings,{key=view?.serial,replay=false,muted=false,paused=false}={}){
  if(!this.ready||!view||!track||!settings.enabled||muted){this.silence();this.time=null;return}
  const c=this.context,now=c.currentTime;if(now-this.lastUpdate<.025)return;this.lastUpdate=now;
  this.level(this.master,settings.master/100);
  const changed=key!==this.key||this.time!==null&&view.time<this.time-.1;
  if(changed){this.stopContacts();this.stopRolling();this.stopBelt();this.key=key;this.seen.clear();this.count=null;this.state=null;this.lastShot=null;this.lastImpactAudio.clear()}
  const prev=this.time;this.time=view.time;
  const running=view.state==='running'&&!paused,finished=view.state==='finished'&&!replay;
  const eye=renderer?.eye,target=renderer?.target,frame=renderer?.audioFrame;
  this.weatherMix(running&&frame?.serial===view.serial&&frame.time===view.time?frame.weather:[],eye,target,settings);
  const atmosphere=paused||view.state==='paused'?0:finished ? .55 : view.state==='running' ? (replay ? .08 : .22) : view.state==='countdown' ? .2 : 0;
  this.loop('crowd',settings.crowdEnabled===false?0:settings.crowd/100*atmosphere);
  if(!replay&&view.state==='countdown'&&!paused){const n=Math.ceil(view.countdown);if(n!==this.count&&n>=1&&n<=3){this.sample('cue',settings.cues/100*.22,0,1.22);this.count=n}}
  if(!replay&&running&&this.state==='countdown')this.sample('cue',settings.cues/100*.35,0,.84);
  this.state=view.state;
  if(!running){this.stopContacts();this.stopRolling();this.stopBelt();return}
  // A shot change discards pending contacts from the old view. At most 180 ms
  // of simulation history is eligible; the displayed frame is authoritative.
  if(!frame||frame.serial!==view.serial||Math.abs(frame.time-view.time)>1e-6){this.stopRolling();this.stopBelt();return;}
  const shotChanged=this.lastShot!==frame.shot;this.lastShot=frame.shot;
  if(shotChanged)this.stopRolling();
  this.updateRolling(frame,eye,target,settings);
  this.updateBelt(view,track,renderer,settings,shotChanged);
  if(changed||prev===null)return;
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
