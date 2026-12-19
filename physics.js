// Motor de corrida em coordenadas curvilíneas (metros, segundos, gramas).
export const RADIUS=.60, WIDTH=7.2, STEP=1/120, WALL_HEIGHT=.82, MAX_DRIVERS=22;
export const TRACKS=[
 {id:'serra',name:'Serra do Vento',tag:'Montanha · 8 curvas',theme:'mountain',points:[[0,-34],[39,-35],[53,-14],[39,7],[7,0],[-10,13],[23,30],[-32,35],[-51,15],[-47,-21]],height:21,liftStart:.83,escape:[[.18,.29],[.58,.70]],cameras:[.025,.17,.30,.49,.66,.84]},
 {id:'porto',name:'Porto Aurora',tag:'Urbano · 10 curvas',theme:'city',points:[[-36,-30],[12,-30],[46,-28],[51,-3],[25,5],[34,25],[3,36],[-4,12],[-29,16],[-52,30],[-59,-4]],height:18,liftStart:.80,escape:[[.14,.22],[.40,.49],[.65,.73]],cameras:[.025,.16,.33,.47,.68,.84]},
 {id:'canyon',name:'Cânion Rubro',tag:'Deserto · 9 curvas',theme:'desert',points:[[-40,-29],[2,-39],[42,-26],[53,-3],[32,16],[3,7],[-15,25],[8,37],[-40,40],[-56,14],[-53,-9]],height:25,liftStart:.82,midLift:[.46,.53],escape:[[.16,.27],[.52,.62],[.72,.79]],cameras:[.025,.20,.36,.52,.69,.86]},
 {id:'monaco',name:'Mônaco',tag:'Porto · 19 curvas',theme:'city',
 points:[[193,136],[235,103],[270,127],[363,185],[410,209],[462,235],[487,216],[500,172],[575,155],[610,155],[585,204],[582,222],[600,219],[620,195],[641,209],[569,260],[497,272],[430,255],[370,217],[341,225],[320,196],[244,143],[196,178],[192,201],[169,231],[147,234],[135,294],[140,337],[98,300],[112,238],[155,174]].map(([x,z])=>[(x-364)*.51,(z-218)*.51]),
 tunnel:[.43,.535],height:34,liftStart:.84,midLift:[.19,.25],escape:[[.11,.16],[.51,.56],[.74,.78]],cameras:Array.from({length:24},(_,i)=>(i+.3)/24)},
 {id:'interlagos',name:'Interlagos',tag:'Brasil · 1990',theme:'mountain',
 points:[[414,380],[510,330],[541,302],[534,285],[509,269],[514,213],[485,168],[429,155],[159,155],[132,166],[137,231],[169,263],[318,324],[337,353],[321,392],[254,422],[251,375],[227,359],[188,409],[139,431],[166,359],[148,315],[55,283],[38,338],[80,423],[133,452],[267,449],[314,433]].map(([x,z])=>[(x-288)*.44,(z-303)*.44]),
 height:39,liftStart:.83,midLift:[.39,.45],escape:[[.12,.16],[.32,.37],[.68,.73]],cameras:Array.from({length:20},(_,i)=>(i+.5)/20)},
 {id:'spa',name:'Spa-Francorchamps',tag:'Bélgica · Ardenas',theme:'mountain',
 points:[[104,256],[10,316],[15,280],[43,235],[97,181],[124,150],[159,138],[230,87],[433,10],[459,24],[495,15],[552,77],[557,96],[538,101],[505,67],[444,86],[369,111],[369,168],[479,211],[485,258],[547,300],[517,346],[429,307],[365,233],[285,205],[218,235],[145,250],[136,230]].map(([x,z])=>[(x-280)*.46,(z-178)*.46]),
 height:46,liftStart:.85,midLift:[.13,.19],escape:[[.24,.3],[.44,.50],[.69,.74]],cameras:Array.from({length:24},(_,i)=>(i+.5)/24)}
];
const mod=(x,n)=>((x%n)+n)%n, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
function level(t,c){
 const end=.94, H=c.height, low=2.2;
 if(t>=end)return H;
 if(t>=c.liftStart)return low+(H-low)*smooth((t-c.liftStart)/(end-c.liftStart));
 if(c.midLift){
  let [a,b]=c.midLift;
  if(t<a)return H-(H*.63)*t/a;
  if(t<b)return H*.37+H*.25*smooth((t-a)/(b-a));
  return H*.62-(H*.62-low)*(t-b)/(c.liftStart-b);
 }
 return H-(H-low)*(.80*t/c.liftStart+.20*smooth(t/c.liftStart));
}
export function makeTrack(config,layoutSeed=0,quantity=null){
 // Arcos tangentes cabem entre as duas retas vizinhas, sem inverter a borda interna.
 const scale=config.points.length<=12?1.22:1.09;
 const pts=config.points.map(([x,z])=>[x*scale,z*scale]),count=pts.length,raw=[];
 let length=0;
 const legs=pts.map(([x,z],i)=>{
  const [u,v]=pts[(i+1)%count],len=Math.hypot(u-x,v-z);
  return {x:(u-x)/len,z:(v-z)/len,len};
 });
 const turns=legs.map((out,i)=>{
  const inc=legs[mod(i-1,count)],angle=Math.atan2(inc.x*out.z-inc.z*out.x,inc.x*out.x+inc.z*out.z);
  return {inc,out,angle,k:Math.tan(Math.abs(angle)/2)};
 });
 function push(x,z){
  const prev=raw.at(-1);
  if(prev){const d=Math.hypot(x-prev.x,z-prev.z);if(d<1e-7)return;length+=d}
  raw.push({x,z,s:length});
 }
 turns.forEach(({inc,out,angle,k},i)=>{
  const [x,z]=pts[i],r=Math.min(13,.987*inc.len/(k+turns[mod(i-1,count)].k),.987*out.len/(k+turns[(i+1)%count].k));
  const sign=Math.sign(angle),cx=x-inc.x*k*r-sign*inc.z*r,cz=z-inc.z*k*r+sign*inc.x*r;
  const steps=Math.max(1,Math.ceil(Math.abs(angle)*r/.12));
  for(let j=0;j<=steps;j++){
   const a=angle*j/steps,c=Math.cos(a),sn=Math.sin(a);
   push(cx+sign*r*(inc.z*c+inc.x*sn),cz+sign*r*(inc.z*sn-inc.x*c));
  }
 });
 push(raw[0].x,raw[0].z);
 const n=Math.ceil(length/.32), ds=length/n, samples=[];let j=0;
 for(let i=0;i<n;i++){
  let s=i*ds;while(raw[j+1].s<s)j++;let a=raw[j],b=raw[j+1],f=(s-a.s)/(b.s-a.s||1);
  let t=s/length;samples.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:level(t,config),s,t});
 }
 for(let i=0;i<n;i++){
  let a=samples[mod(i-2,n)],b=samples[mod(i+2,n)],p=samples[i],d=Math.hypot(b.x-a.x,b.z-a.z);
  p.tx=(b.x-a.x)/d;p.tz=(b.z-a.z)/d;p.nx=-p.tz;p.nz=p.tx;p.slope=(b.y-a.y)/(4*ds);
 }
 for(let i=0;i<n;i++){
  let a=samples[mod(i-3,n)],b=samples[mod(i+3,n)],p=samples[i];
  p.curve=((b.tx-a.tx)*p.nx+(b.tz-a.tz)*p.nz)/(6*ds);
  p.bank=clamp(p.curve*1.55,-.19,.19);p.lift=(p.t>=config.liftStart&&p.t<.94)||(config.midLift&&p.t>=config.midLift[0]&&p.t<config.midLift[1]);
  p.escape=config.escape.some(([a,b])=>p.t>=a&&p.t<b);
 }
 // Limitar a extensão da brita pelo raio local, suavizando os dois ombros.
 for(let i=0;i<n;i++){
  let room=3.65;
  for(let j=-25;j<=25;j++){
   const curvature=Math.abs(samples[mod(i+j,n)].curve);
   room=Math.min(room,.78/Math.max(.001,curvature)-WIDTH/2+Math.abs(j)*ds*.48);
  }
  samples[i].room=clamp(room,0,3.65);
 }
 function at(s){
  let u=mod(s,length)/ds,i=Math.floor(u),f=u-i,a=samples[i],b=samples[(i+1)%n],p={lift:a.lift,escape:a.escape};
  for(const k of ['x','y','z','tx','tz','nx','nz','slope','curve','bank'])p[k]=a[k]+(b[k]-a[k])*f;
  p.t=mod(s,length)/length;return p;
 }
 function point(s,lateral=0,yOffset=0){let p=at(s);return [p.x+p.nx*lateral,p.y-p.bank*lateral+yOffset,p.z+p.nz*lateral]}
 // Uma abertura de escape possui ombros afunilados. A mesma borda é usada no render e na física.
 function boundary(s){
  const u=mod(s,length)/length;
  if((u>=config.liftStart&&u<.94)||(config.midLift&&u>=config.midLift[0]&&u<config.midLift[1]))return {escape:false,width:WIDTH/2,open:0};
  let zone=config.escape.find(([a,b])=>u>=a&&u<b);
  if(!zone)return {escape:false,width:WIDTH/2,open:0};
  const dist=Math.min((u-zone[0])*length,(zone[1]-u)*length);
  const idx=u*n,i=Math.floor(idx),f=idx-i;
  const clearance=samples[i].room*(1-f)+samples[(i+1)%n].room*f;
  let open=smooth(clamp(dist/5.5,0,1))*clearance/3.65;
  return {escape:true,width:WIDTH/2+3.65*open,open};
 }
 function frame(s,x=0,p=at(s)){const k=Math.max(.45,1-p.curve*x),forward=unit([p.tx*k,p.slope,p.tz*k]),side0=unit([p.nx,-p.bank,p.nz]),up=unit(cross3(side0,forward)),side=unit(cross3(forward,up));return {forward,side,up}}
 function center(s,x=0){let p=at(s),up=frame(s,x,p).up;return [p.x+p.nx*x+up[0]*RADIUS,p.y-p.bank*x+ramp(s,x)+up[1]*RADIUS,p.z+p.nz*x+up[2]*RADIUS]}
 // Ilhas com duas passagens e defletores laterais. Um mesmo sorteio vale para todas as voltas.
 const obstacles=[],random=rng(layoutSeed);
 const total=quantity==null?(layoutSeed?Math.round(length/120):0):clamp(Math.round(quantity)||0,0,25);
 // Espaçar as peças pelo comprimento real e reservar as passagens livres.
 const slots=[];
 for(let i=0;i<n;i++){
  const p=samples[i],s=p.s;
  if(s<14||s>length-24||p.lift||p.escape||Math.abs(p.curve)>.137||
   (config.tunnel&&p.t>=config.tunnel[0]&&p.t<=config.tunnel[1]))continue;
  slots.push(i);
 }
 const free=new Set(slots);
 const candidates=slots.map(i=>{
  let reach=0;
  
  while(reach<20&&free.has(i+reach)&&free.has(i-reach))reach++;
  return {s:i*ds,space:(reach-1)*ds,key:random(),bend:samples[(i+Math.round(6/ds))%n].curve};
 }).filter(c=>c.space>=1.55);
 // As ilhas precisam de mais espaço. Em alta densidade, reservar também posições para pinos.
 const planned=[],fits=(s,span)=>planned.every(o=>Math.abs(o.s-s)>=span+o.span+1.45);
 function place(type,span){
  let best,score=-Infinity;
  for(const c of candidates){
   if(c.space<span+.33||!fits(c.s,span))continue;
   const distance=planned.reduce((d,o)=>Math.min(d,Math.abs(c.s-o.s)),length);
   const merit=c.key+Math.min(1,distance*total/length)*1.4+(type==='pin'?Math.min(.4,Math.abs(c.bend)*4):0);
   if(merit>score){score=merit;best=c}
  }
  if(best)planned.push({...best,span,type});
 }
 const types=['fork','moving','pin','deflector','pin'];
 for(let i=0;i<total;i++){
  const type=types[i%types.length];
  place(type,type==='fork'?5.1:type==='deflector'?3.9:1.15);
 }
 if(planned.length<total){
  // Liberar os últimos espaços grandes até caber a quantidade solicitada.
  while(planned.length<total){
   const compact=[];
   for(const c of candidates){
    if(!fits(c.s,1.15)||compact.length&&c.s-compact.at(-1).s<3.75)continue;
    compact.push({...c,span:1.15,type:compact.length%3?'pin':'moving'});
   }
   if(planned.length+compact.length>=total){planned.push(...compact.slice(0,total-planned.length));break}
   if(!planned.length)throw Error('Circuito sem espaço para os obstáculos');
   planned.pop();
  }
 }
 for(const {s,span,type,bend} of planned){
  const sign=random()<.5?-1:1,fast=random()<.5?-1:1;
  const x=type==='deflector'?sign*WIDTH/2:type==='fork'?0:type==='moving'?0:
   (Math.abs(bend)>.02?-Math.sign(bend):sign)*(.45+random()*1.1);
  obstacles.push({type,s,x,span,fast,radius:type==='fork'?.54:type==='deflector'?1.45+random()*.45:.36,
    phase:random()*Math.PI*2,rate:1.3+random()*.85});
 }
 const nearby=Array(n).fill(null);
 for(const o of obstacles)for(let i=Math.floor((o.s-o.span-.1)/ds);i<=Math.ceil((o.s+o.span+.1)/ds);i++)nearby[i]=o;
 function obstacleAt(s){return nearby[Math.floor(mod(s,length)/ds)]}
 function ramp(s,x){
  const o=obstacleAt(s);
  if(o?.type!=='fork')return 0;
  const d=Math.abs(mod(s,length)-o.s)/o.span;
  return d<1?.19*Math.cos(d*Math.PI/2)**2*clamp((3.45-Math.abs(x))*2,0,1):0;
 }
 return {layoutSeed,obstacles,obstacleAt,ramp,config,length,ds,samples,at,point,boundary,frame,center,sensorCount:Math.ceil(length/7.5)};
}
const COLORS=['#ed414c','#1b83f3','#f4d33d','#23bd82','#ff8d38','#9d72f9','#eef1f5','#e746a5','#20c8cd','#3369da','#a3d844','#fa6646','#c5a365','#a8b3c7','#ffbce0','#19a29b','#f9f0a7','#724be3','#b1426c','#7cc4fc','#784826','#b8ffef'];
const NAMES=['Rubro','Azul Nitro','Falcão','Esmeralda','Solar','Violeta','Ártico','Rosa Flash','Ciano','Atlântico','Lima','Coral','Ouro','Titânio','Aurora','Índigo','Lunar','Íris','Granada','Celeste','Bronze','Jade'];
export function defaultDrivers(){return COLORS.map((color,i)=>({id:i+1,name:NAMES[i],color,extra:[],mass:5,grip:.50}))}
export function sanitizeDrivers(data){
 const defaults=defaultDrivers();
 if(!Array.isArray(data))return defaults;
 return defaults.map((d,i)=>{let x=data[i]||{};return {...d,extra:Array.isArray(x.extra)?x.extra.filter(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)).slice(0,3):[],name:typeof x.name==='string'&&x.name.trim()?x.name.trim().slice(0,24):d.name,color:/^#[0-9a-f]{6}$/i.test(x.color)?x.color:d.color,mass:Number.isFinite(+x.mass)?clamp(+x.mass,3,15):d.mass,grip:Number.isFinite(+x.grip)?clamp(+x.grip,.15,.95):d.grip}});
}
// Vetores e quatérnions em coordenadas do mundo (X, Y, Z).
const add3=(a,b)=>a.map((v,i)=>v+b[i]),sub3=(a,b)=>a.map((v,i)=>v-b[i]),scale3=(a,k)=>a.map(v=>v*k);
const dot3=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>scale3(a,1/(Math.hypot(...a)||1));
export function multiplyQuat(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]}
export function integrateOrientation(q,omega,dt){let speed=Math.hypot(...omega);if(speed<1e-8)return q;let half=speed*dt*.5,k=Math.sin(half)/speed;return unit(multiplyQuat([omega[0]*k,omega[1]*k,omega[2]*k,Math.cos(half)],q))}
function rng(seed){let x=seed>>>0;return ()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}}
export function countDrivers(n){return n===undefined||n===null||n===''||!Number.isFinite(Number(n))?MAX_DRIVERS:clamp(Math.floor(Number(n)),1,MAX_DRIVERS)}
// Mantém nomes e IDs estáveis; sorteia características e uma paleta distribuída no espectro.
export function randomizeDrivers(drivers,seed=Date.now(),count=MAX_DRIVERS,{colors=true,physics=true}={}){
 let valid=sanitizeDrivers(drivers),r=rng(seed),h=r()*360;
 const hueToHex=(h,s,l)=>{let a=s*Math.min(l,1-l),f=n=>{let k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
 for(let i=0;i<countDrivers(count);i++){let d=valid[i];if(physics){d.mass=+(4+r()*7).toFixed(1);d.grip=+(0.28+r()*.48).toFixed(2)}if(colors){h=(h+137.508)%360;d.color=hueToHex(h,.65+r()*.18,.44+r()*.18)}}
 return valid;
}
const planarVelocity=(b,f)=>add3(scale3(f.forward,b.v),scale3(f.side,b.vx));
const inertiaInv=b=>1/(.4*b.mass*RADIUS*RADIUS);
function impulseBody(b,f,impulse,contact){
 const vel=add3(planarVelocity(b,f),scale3(impulse,1/b.mass));
 b.v=clamp(dot3(vel,f.forward),-7,25);b.vx=clamp(dot3(vel,f.side),-13,13);
 b.omega=add3(b.omega,scale3(cross3(contact,impulse),inertiaInv(b)));
}
export function movingPin(o,time){
 const a=o.phase+time*o.rate;
 return {x:1.36*Math.sin(a),vx:1.36*o.rate*Math.cos(a)};
}
export function gridSlot(i){return {s:-1-i*.88,x:i%2?1.48:-1.48}}
export class Race{
 constructor(track,drivers,{laps=5,qualLaps=2,seed=2026,retire=true,driverCount=MAX_DRIVERS,autoRace=false,wallRestitution=.64,ballRestitution=.72,wallFriction=.18}={}){
  this.track=track;this.driverCount=countDrivers(driverCount);this.drivers=sanitizeDrivers(drivers).slice(0,this.driverCount);this.laps=clamp(Math.floor(+laps)||5,1,30);this.qualLaps=clamp(Math.floor(+qualLaps)||2,1,5);this.seed=seed;this.retire=retire;this.autoRace=autoRace===true;this.wallRestitution=clamp(+wallRestitution||.64,.15,.95);this.ballRestitution=clamp(+ballRestitution||.72,.15,.95);this.wallFriction=clamp(+wallFriction||.18,.03,.6);this.grid=[];this.serial=0;this.reset('race');
 }
 reset(mode='race'){
  this.serial++;this.mode=mode;this.time=0;this.countdown=3;this.state='ready';this.events=[];this.eventSequence=0;this.random=rng(this.seed+(mode==='qual'?81:0));this.finishOrder=[];this.intermission=0;this.qualifiedResults=null;
  if(mode==='qual')this.grid=[];
  const order=this.grid.length===this.driverCount&&mode==='race'&&this.grid.every(id=>this.drivers.some(d=>d.id===id))?this.grid:this.drivers.map(d=>d.id);
  this.balls=order.map((id,i)=>{
   let d=this.drivers.find(d=>d.id===id),s=mode==='qual'?0:gridSlot(i).s;
   return {...d,s,x:mode==='qual'?0:gridSlot(i).x,v:0,vx:0,q:[0,0,0,1],omega:[0,0,0],laps:0,lapStart:null,best:Infinity,last:null,finish:null,status:mode==='qual'?'waiting':'grid',release:mode==='qual'?i*4:0,escapeTime:0,lastEscape:-999,stuck:0,progressMark:s,assist:0,assists:0,impact:0,impactKind:'',lastImpact:-999,wallHits:0,ballHits:0,nextSensor:0,sensorTimes:[],lapTimes:[]};
  });
 }
 openLap(id){
  if(!this.drivers.some(d=>d.id===id))throw Error('Esfera inválida');
  this.reset('test');
  this.balls=this.balls.filter(b=>b.id===id);
  Object.assign(this.balls[0],{x:0,s:-12,progressMark:-12});
  this.start();
 }
 start(){if(this.state==='ready'){this.state='countdown';this.countdown=3;}else if(this.state==='paused')this.state=this.previousState||'running'}
 pause(){if(['running','countdown','intermission'].includes(this.state)){this.previousState=this.state;this.state='paused'}}
 emit(kind,message,ball,details={}){this.events.unshift({seq:++this.eventSequence,kind,message,id:ball?.id,time:this.time,...details});this.events.length=Math.min(48,this.events.length)}
 retireBall(b,why){if(b.status==='retired')return;b.status='retired';b.v=0;b.vx=0;this.emit('yellow',b.name+' abandonou: '+why,b)}
 impact(b,power,kind){
  b.impact=Math.max(b.impact,clamp(power/7,.1,1));b.impactKind=kind;
  if(kind==='wall')b.wallHits++;else b.ballHits++;
  if(power>2.8&&this.time-b.lastImpact>2.8){b.lastImpact=this.time;this.emit('impact',b.name+(kind==='wall'?' tocou a barreira':' sofreu uma colisão'),b,{power,contact:kind})}
 }
 // Barreira de largura compartilhada com a malha 3D; restituição normal e atrito tangencial.
 obstacleContact(b){
  const u=mod(b.s,this.track.length);
  const o=this.track.obstacleAt(u);
  if(!o)return;
  if(o.type==='moving'||o.type==='pin'){
   const pin=o.type==='moving'?movingPin(o,this.time):{x:o.x,vx:0};
   const ds=u-o.s,dx=b.x-pin.x,dist=Math.hypot(ds,dx),radius=o.radius+RADIUS;
   if(dist>=radius)return;
   const ns=dist?ds/dist:0,nx=dist?dx/dist:1;
   b.s+=ns*(radius-dist);b.x+=nx*(radius-dist);
   const vn=b.v*ns+(b.vx-pin.vx)*nx;
   if(vn<0){
    const kick=-(1+this.wallRestitution*.55)*vn;
    b.v+=kick*ns;b.vx+=kick*nx;
    if(ns<-.8)b.vx+=(Math.sign(nx)||(b.id%2?1:-1))*Math.min(4,-vn*.5+1.8);
    b.obstacleHits=(b.obstacleHits||0)+1;
   }
   return;
  }
  {
   const d=(u-o.s)/o.span;
   if(Math.abs(d)>=1)return;
   const side=Math.abs(o.x)>3?-Math.sign(o.x):Math.sign(b.x-o.x)||(b.id%2?1:-1);
   const width=(o.radius+RADIUS)*(1-Math.abs(d));
   if((b.x-o.x)*side>=width)return;
   b.x=o.x+side*width;
   const slope=-Math.sign(d)*(o.radius+RADIUS)/o.span;
   const incoming=b.v*slope-side*b.vx;
   if(incoming>0){
    const impulse=(1+this.wallRestitution)*incoming/(1+slope*slope);
    b.v-=impulse*slope;b.vx+=side*impulse;
    b.obstacleHits=(b.obstacleHits||0)+1;
   }
  }
 }
 wallContact(b,oldS=b.s){
  this.obstacleContact(b);
  const t=this.track,edge=WIDTH/2-RADIUS;if(Math.abs(b.x)<=edge+1e-6)return;const bound=t.boundary(b.s),sign=Math.sign(b.x)||1;
  let limit=bound.width-RADIUS;
  if(Math.abs(b.x)<=limit+1e-6)return;
  if(bound.escape&&bound.open>.94&&Math.abs(b.x)>limit){
   if(this.retire&&this.mode==='race'){this.retireBall(b,'saída de pista');return}
   b.x=sign*limit;b.vx=-sign*Math.max(1.5,Math.abs(b.vx)*.45);b.v*=.88;return;
  }
  b.x=sign*limit;
  const f=t.frame(b.s,b.x),slope=(t.boundary(b.s+.16).width-t.boundary(b.s-.16).width)/.32;
  // A normal aponta para dentro, inclusive nos afunilamentos da área de escape.
  const n=unit(add3(scale3(f.forward,slope),scale3(f.side,-sign)));
  const vel=planarVelocity(b,f),vn=dot3(vel,n);if(vn>=0)return;
  const contact=scale3(n,-RADIUS),tangent=unit(sub3(f.forward,scale3(n,dot3(f.forward,n))));
  let e=this.wallRestitution;if(-vn<.55)e=.12;
  const j=-(1+e)*vn*b.mass;
  const slip=dot3(add3(vel,cross3(b.omega,contact)),tangent);
  const jt=clamp(-slip/(1/b.mass+RADIUS*RADIUS*inertiaInv(b)),-this.wallFriction*j,this.wallFriction*j);
  impulseBody(b,f,add3(scale3(n,j),scale3(tangent,jt)),contact);
  if(-vn>.45)this.impact(b,-vn,'wall');
 }
 // Sensores virtuais absolutos (inclusive linha de chegada); cada passagem é registrada apenas uma vez.
 recordCrossings(b,old,dt){
  const L=this.track.length,N=this.track.sensorCount,spacing=L/N;
  if(b.s<=old||b.status!=='active')return;
  while(b.nextSensor*spacing<=b.s+1e-9){
   const idx=b.nextSensor++,target=idx*spacing;
   const crossing=this.time-dt+dt*clamp((target-old)/(b.s-old),0,1);
   b.sensorTimes[idx]=crossing;
   if(idx===0){b.lapStart=crossing;continue}
   if(idx%N!==0)continue;
   const lap=idx/N,elapsed=crossing-(b.lapStart??crossing);
   b.laps=lap;b.last=elapsed;b.best=Math.min(b.best,elapsed);b.lapTimes.push(elapsed);b.lapStart=crossing;
   this.emit('lap',b.name+' completou a volta '+lap,b,{lap,lapTime:elapsed,best:b.best});
   if(lap>=(this.mode==='test'?1:this.mode==='qual'?this.qualLaps:this.laps)){b.status='finished';b.finish=crossing;this.finishOrder.push(b.id);this.emit('finish',b.name+' concluiu a '+(this.mode==='qual'?'classificação':'corrida'),b);break}
  }
 }
 gap(ahead,behind){
  if(!ahead||!behind||behind.status==='retired')return null;
  if(ahead.finish!==null&&behind.finish!==null)return {seconds:Math.max(0,behind.finish-ahead.finish),sensor:'finish'};
  if(ahead.s-behind.s>=this.track.length)return {laps:Math.floor((ahead.s-behind.s)/this.track.length)};
  const idx=Math.min(ahead.nextSensor,behind.nextSensor)-1;
  if(idx<0)return null;
  const a=ahead.sensorTimes[idx],b=behind.sensorTimes[idx];
  if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return null;
  return {seconds:b-a,sensor:idx};
 }
 step(dt=STEP){
  if(this.state==='intermission'){
   this.intermission-=dt;if(this.intermission<=0){let results=this.qualifiedResults;this.reset('race');this.qualifiedResults=results;this.start()}return;
  }
  if(this.state==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.state='running';this.emit('green',this.mode==='qual'?'Pista liberada para classificação':'Largada autorizada!');}return}
  if(this.state!=='running')return;
  this.time+=dt;
  const t=this.track,previous=new Map();
  for(let b of this.balls){
   if(b.status==='waiting'||b.status==='grid'){
    if(this.time<b.release)continue;
    b.status='active';b.v=7.4+this.random()*1.8;b.vx=(this.random()-.5)*.3;
    if(this.mode==='qual'){b.lapStart=this.time;b.sensorTimes[0]=this.time;b.nextSensor=1}
   }
   if(b.status!=='active')continue;
   previous.set(b.id,b.s);b.impact=Math.max(0,b.impact-dt*3.5);
   const p=t.at(b.s),edge=WIDTH/2-RADIUS,runoff=Math.abs(b.x)>edge&&t.boundary(b.s).escape;
   const grav=-9.81*p.slope/1.4,drag=(.045+.0045*b.v*b.v)*(5/b.mass),roll=.045+.09*b.grip;
   if(p.lift){b.v+=(10.5-b.v)*dt*5;b.vx*=Math.exp(-dt*4);b.vx+=-b.x*dt*.45}
   else {
    // Vácuo de uma esfera próxima à frente.
    const draft=this.mode==='race'&&this.balls.some(a=>a.status==='active'&&a.s>b.s&&a.s-b.s<5&&Math.abs(a.x-b.x)<1.15);
    let resistance=drag*(draft?.32:1)+roll+(runoff?1.5:0);let next=b.v+(grav+(t.config.id==="monaco"&&b.v<8?1.1:0)+(draft?.55:0)-Math.sign(b.v)*resistance)*dt;
    if(Math.sign(next)!==Math.sign(b.v)&&Math.abs(grav)<resistance)next=0;b.v=next;
    // Retomada progressiva após perda de embalo em circuitos equipados.
    if(t.obstacles.length&&!runoff&&b.v<5)b.v+=Math.min(3,(5-b.v)*.85)*dt;
    const gate=t.obstacleAt(b.s);
    if(gate?.type==='fork'&&Math.abs(p.t*t.length-gate.s)<gate.span*.75&&b.v>0){
     const fast=b.x*gate.fast>0;
     b.v+=dt*(fast?Math.max(0,15-b.v)*1.8:-Math.max(0,b.v-4)*.85);
     b.route=fast?'boost':'brake';
    }
    const effective=Math.max(.45,1-p.curve*b.x),outward=-p.curve*(b.v/effective)**2;
    b.vx+=(outward+9.81*p.bank-b.vx*(1.1+b.grip*2.6)+(this.random()-.5)*.65)*dt;
    if(runoff){b.vx+=-Math.sign(b.x)*dt*7;b.vx*=Math.exp(-dt*1.3);}
   }
   // Reboque suave quando uma esfera fica parada, recua ou permanece bloqueada.
   if(b.assist>0){b.assist-=dt;b.v+=(Math.max(3.6,b.v)-b.v)*dt*5;b.vx+=(-b.x*.9-b.vx)*dt*3}
   b.v=clamp(b.v,-7,23);b.vx=clamp(b.vx,-11,11);
   b.s+=b.v*dt/Math.max(.50,1-p.curve*b.x);b.x+=b.vx*dt;
   this.wallContact(b,previous.get(b.id));if(b.status!=='active')continue;
   if(runoff&&b.escapeTime===0&&this.time-b.lastEscape>6){this.emit('yellow',b.name+' na área de escape',b);b.lastEscape=this.time}
   b.escapeTime=runoff?b.escapeTime+dt:0;
   if(b.s>b.progressMark+.85){b.progressMark=b.s;b.stuck=0;}else b.stuck+=dt;
   if(b.stuck>3.8&&b.assist<=0){
    if(this.retire&&this.mode==='race'&&b.assists>=2&&Math.abs(b.x)>edge){this.retireBall(b,'imobilizada na área de escape');continue}
    b.assist=1.8;b.assists++;b.stuck=0;b.progressMark=b.s;b.v=Math.max(b.v,1.8);b.vx=-b.x*.5;
    this.emit('info',b.name+' recebeu assistência mecânica automática',b);
   }
  }
  if(this.mode==='race')this.collide();
  for(let b of this.balls){if(b.status!=='active'||!previous.has(b.id))continue;
   const f=t.frame(b.s,b.x),vel=planarVelocity(b,f),rolling=scale3(cross3(f.up,vel),1/RADIUS),twist=dot3(b.omega,f.up)*Math.exp(-dt*(.85+b.grip));
   const desired=add3(rolling,scale3(f.up,twist)),blend=1-Math.exp(-dt*(4+10*b.grip));
   b.omega=b.omega.map((w,i)=>w+(desired[i]-w)*blend);
   b.q=integrateOrientation(b.q,b.omega,dt);this.recordCrossings(b,previous.get(b.id),dt);
  }
  if(this.finishOrder.length>1)this.finishOrder.sort((a,b)=>this.balls.find(x=>x.id===a).finish-this.balls.find(x=>x.id===b).finish);
  if(this.balls.every(b=>['finished','retired'].includes(b.status))){
   this.state='finished';if(this.mode==='qual'){
    this.grid=this.standings().map(b=>b.id);this.qualifiedResults=this.standings().map(b=>({id:b.id,name:b.name,color:b.color,best:b.best}));
    if(this.autoRace){this.state='intermission';this.intermission=8;this.emit('finish','Grid definido · largada automática em instantes');return}
   }
   this.emit('finish',this.mode==='qual'?'Grid definido pela melhor volta':'Bandeirada final');
  }
 }
 collide(){
  const active=this.balls.filter(b=>b.status==='active'),t=this.track,L=t.length,diam=RADIUS*2;
  // Múltiplas iterações resolvem o pelotão comprimido, inclusive em curvas e na emenda do circuito.
  for(let iteration=0;iteration<3;iteration++){
   for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
    const a=active[i],b=active[j];if(a.status!=='active'||b.status!=='active')continue;
    const ds=mod(b.s-a.s+L/2,L)-L/2;if(Math.abs(ds)>3.6||Math.abs(b.x-a.x)>2)continue;
    const pa=t.center(a.s,a.x),pb=t.center(b.s,b.x),delta=sub3(pb,pa);let d=Math.hypot(...delta);if(d>=diam)continue;
    const fa=t.frame(a.s,a.x),fb=t.frame(b.s,b.x),n=d>1e-7?scale3(delta,1/d):fa.forward;d=Math.max(d,1e-7);
    const ia=1/a.mass,ib=1/b.mass,sum=ia+ib,overlap=Math.max(0,diam-d-.002)*.74/sum;
    // Corrige posição longitudinal e lateral de acordo com a massa, sem teleporte de volta.
    a.s-=dot3(n,fa.forward)*overlap*ia/Math.max(.5,1-t.at(a.s).curve*a.x);a.x-=dot3(n,fa.side)*overlap*ia;
    b.s+=dot3(n,fb.forward)*overlap*ib/Math.max(.5,1-t.at(b.s).curve*b.x);b.x+=dot3(n,fb.side)*overlap*ib;
    const ra=scale3(n,RADIUS),rb=scale3(n,-RADIUS);
    const va=add3(planarVelocity(a,fa),cross3(a.omega,ra)),vb=add3(planarVelocity(b,fb),cross3(b.omega,rb)),rel=sub3(vb,va),vn=dot3(rel,n);
    if(vn<0){
     const e=vn>-.45?.12:this.ballRestitution,j=-(1+e)*vn/sum;
     let tangent=sub3(rel,scale3(n,vn));tangent=sub3(tangent,scale3(fa.up,dot3(tangent,fa.up)));tangent=sub3(tangent,scale3(n,dot3(tangent,n)));const speed=Math.hypot(...tangent),dir=unit(tangent);
     const mu=.08+.12*(a.grip+b.grip)/2;
     const jt=Math.min(mu*j,speed/(sum+RADIUS*RADIUS*(inertiaInv(a)+inertiaInv(b))));
     const impulse=sub3(scale3(n,j),scale3(dir,jt));
     impulseBody(a,fa,scale3(impulse,-1),ra);impulseBody(b,fb,impulse,rb);
     if(-vn>.40){this.impact(a,-vn,'ball');this.impact(b,-vn,'ball')}
    }
   }
   for(let b of active)if(b.status==='active')this.wallContact(b);
  }
 }
 standings(){
  if(this.mode==='qual')return [...this.balls].sort((a,b)=>a.best-b.best||b.s-a.s||a.id-b.id);
  return [...this.balls].sort((a,b)=>{
   if(a.status==='retired'&&b.status!=='retired')return 1;if(b.status==='retired'&&a.status!=='retired')return -1;
   if(a.finish!==null||b.finish!==null)return (a.finish??Infinity)-(b.finish??Infinity);
   return b.s-a.s||a.id-b.id;
  });
 }
}
export const formatTime=s=>{if(!Number.isFinite(s))return '—';let ms=Math.max(0,Math.round(s*1000));return Math.floor(ms/60000)+':'+(Math.floor(ms%60000/1000)).toString().padStart(2,'0')+'.'+(ms%1000).toString().padStart(3,'0')};
export function formatGap(g){return g?.laps?'+'+g.laps+' V':Number.isFinite(g?.seconds)?'+'+g.seconds.toFixed(3)+' s':'—'}
