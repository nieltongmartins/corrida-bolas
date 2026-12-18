// Motor de corrida em coordenadas curvilíneas (metros, segundos, gramas).
export const RADIUS=.60, WIDTH=7.2, STEP=1/120;
export const TRACKS=[
 {id:'serra',name:'Serra do Vento',tag:'Montanha · 8 curvas',theme:'mountain',points:[[0,-34],[39,-35],[53,-14],[39,7],[7,0],[-10,13],[23,30],[-32,35],[-51,15],[-47,-21]],height:21,liftStart:.83,escape:[[.18,.29],[.58,.70]],cameras:[.025,.17,.30,.49,.66,.84]},
 {id:'porto',name:'Porto Aurora',tag:'Urbano · 10 curvas',theme:'city',points:[[-36,-30],[12,-30],[46,-28],[51,-3],[25,5],[34,25],[3,36],[-4,12],[-29,16],[-52,30],[-59,-4]],height:18,liftStart:.80,escape:[[.14,.22],[.40,.49],[.65,.73]],cameras:[.025,.16,.33,.47,.68,.84]},
 {id:'canyon',name:'Cânion Rubro',tag:'Deserto · 9 curvas',theme:'desert',points:[[-40,-29],[2,-39],[42,-26],[53,-3],[32,16],[3,7],[-15,25],[8,37],[-40,40],[-56,14],[-53,-9]],height:25,liftStart:.82,midLift:[.46,.53],escape:[[.16,.27],[.52,.62],[.72,.79]],cameras:[.025,.20,.36,.52,.69,.86]}
];
const mod=(x,n)=>((x%n)+n)%n, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
function cat(a,b,c,d,t){return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)}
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
export function makeTrack(config){
 const N=config.points.length*80, raw=[]; let length=0;
 for(let i=0;i<=N;i++){
  let u=i/N*config.points.length,j=Math.floor(u),t=u-j,p=k=>config.points[mod(k,config.points.length)];
  let x=cat(p(j-1)[0],p(j)[0],p(j+1)[0],p(j+2)[0],t),z=cat(p(j-1)[1],p(j)[1],p(j+1)[1],p(j+2)[1],t);
  if(i)length+=Math.hypot(x-raw[i-1].x,z-raw[i-1].z);
  raw.push({x,z,s:length});
 }
 const n=Math.ceil(length/.40), ds=length/n, samples=[];let j=0;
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
 function at(s){
  let u=mod(s,length)/ds,i=Math.floor(u),f=u-i,a=samples[i],b=samples[(i+1)%n],p={...a};
  for(const k of ['x','y','z','tx','tz','nx','nz','slope','curve','bank'])p[k]=a[k]+(b[k]-a[k])*f;
  p.t=mod(s,length)/length;return p;
 }
 function point(s,lateral=0,yOffset=0){let p=at(s);return [p.x+p.nx*lateral,p.y-p.bank*lateral+yOffset,p.z+p.nz*lateral]}
 return {config,length,ds,samples,at,point};
}
const COLORS=['#ed414c','#1b83f3','#f4d33d','#23bd82','#ff8d38','#9d72f9','#eef1f5','#e746a5','#20c8cd','#3369da','#a3d844','#fa6646','#c5a365','#a8b3c7','#ffbce0','#19a29b','#f9f0a7','#724be3','#b1426c','#7cc4fc','#784826','#b8ffef'];
const NAMES=['Rubro','Azul Nitro','Falcão','Esmeralda','Solar','Violeta','Ártico','Rosa Flash','Ciano','Atlântico','Lima','Coral','Ouro','Titânio','Aurora','Índigo','Lunar','Íris','Granada','Celeste','Bronze','Jade'];
export function defaultDrivers(){return COLORS.map((color,i)=>({id:i+1,name:NAMES[i],color,mass:5,grip:.50}))}
export function sanitizeDrivers(data){
 const defaults=defaultDrivers();
 if(!Array.isArray(data))return defaults;
 return defaults.map((d,i)=>{let x=data[i]||{};return {...d,name:typeof x.name==='string'&&x.name.trim()?x.name.trim().slice(0,24):d.name,color:/^#[0-9a-f]{6}$/i.test(x.color)?x.color:d.color,mass:Number.isFinite(+x.mass)?clamp(+x.mass,3,15):d.mass,grip:Number.isFinite(+x.grip)?clamp(+x.grip,.15,.95):d.grip}});
}
function rng(seed){let x=seed>>>0;return ()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}}
export class Race{
 constructor(track,drivers,{laps=5,qualLaps=2,seed=2026,retire=true}={}){
  this.track=track;this.drivers=sanitizeDrivers(drivers);this.laps=clamp(Math.floor(+laps)||5,1,30);this.qualLaps=clamp(Math.floor(+qualLaps)||2,1,5);this.seed=seed;this.retire=retire;this.grid=[];this.reset('race');
 }
 reset(mode='race'){
  this.mode=mode;this.time=0;this.countdown=3;this.state='ready';this.events=[];this.random=rng(this.seed+(mode==='qual'?81:0));this.finishOrder=[];
  const order=this.grid.length&&mode==='race'?this.grid:this.drivers.map(d=>d.id);
  this.balls=order.map((id,i)=>{
   let d=this.drivers.find(d=>d.id===id);
   return {...d,s:mode==='qual'?0:-1.0-Math.floor(i/4)*1.55,
    x:mode==='qual'?0:(i%4-1.5)*1.52,v:0,vx:0,angle:0,laps:0,lapStart:null,best:Infinity,last:null,finish:null,status:mode==='qual'?'waiting':'grid',release:mode==='qual'?i*.8:0,escapeTime:0,lastEscape:-999,stuck:0,previous:0,impulse:0};
  });
 }
 start(){if(this.state==='ready'){this.state='countdown';this.countdown=3;}else if(this.state==='paused')this.state=this.previousState||'running'}
 pause(){if(['running','countdown'].includes(this.state)){this.previousState=this.state;this.state='paused'}}
 emit(kind,message,ball){this.events.unshift({kind,message,id:ball?.id,time:this.time});this.events.length=Math.min(30,this.events.length)}
 retireBall(b,why){b.status='retired';this.emit('yellow',b.name+' abandonou: '+why,b)}
 step(dt=STEP){
  if(this.state==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.state='running';this.emit('green',this.mode==='qual'?'Pista liberada para classificação':'Largada autorizada!');}return}
  if(this.state!=='running')return;
  this.time+=dt;
  let t=this.track,L=t.length;
  for(let b of this.balls){
   if(b.status==='waiting'||b.status==='grid'){
    if(this.time<b.release)continue;
    b.status='active';b.v=3.3+this.random()*.15;b.vx=(this.random()-.5)*.3;if(this.mode==='qual')b.lapStart=this.time;
   }
   if(b.status!=='active')continue;
   let p=t.at(b.s),inside=Math.abs(b.x)<=WIDTH/2-RADIUS*.7,runoff=!inside&&p.escape;
   // Força de gravidade e resistência de rolamento/aerodinâmica. Massa altera arrasto e colisões.
   let grav=-9.81*p.slope/1.4, drag=(.045+.0045*b.v*b.v)*(5/b.mass),roll=.045+.09*b.grip;
   let old=b.s;
   if(p.lift){b.v+=(5.8-b.v)*dt*5;b.vx*=Math.exp(-dt*4);b.vx+=-b.x*dt*.45}
   else {
    b.v=Math.max(0,b.v+(grav-drag-roll-(runoff?1.9:0))*dt);
    let effective=Math.max(.45,1-p.curve*b.x);
    let outward=-p.curve*(b.v/effective)**2;
    b.vx+=(outward+9.81*p.bank-b.vx*(1.4+b.grip*2.8)+(this.random()-.5)*.8)*dt;
    if(runoff){b.vx+=-Math.sign(b.x)*dt*7;b.vx*=Math.exp(-dt*1.5);}
   }
   b.v=clamp(b.v,0,23);b.vx=clamp(b.vx,-11,11);
   b.s+=b.v*dt/Math.max(.50,1-p.curve*b.x);b.x+=b.vx*dt;b.angle+=b.v*dt/RADIUS;
   const edge=WIDTH/2-RADIUS*.7;
   if(Math.abs(b.x)>edge){
    if(!p.escape||p.lift){b.x=Math.sign(b.x)*edge;b.vx*=-.38;b.v*=Math.exp(-dt*1.2)}
    else if(Math.abs(b.x)>WIDTH/2+3.1){
     if(this.retire&&this.mode==='race'){this.retireBall(b,'saída de pista');continue}
     b.x=Math.sign(b.x)*(WIDTH/2+3.0);b.vx=-Math.sign(b.x)*2.0;
    }
   }
   if(runoff&&b.escapeTime===0&&this.time-b.lastEscape>6){this.emit('yellow',b.name+' na área de escape',b);b.lastEscape=this.time;}
   b.escapeTime=runoff?b.escapeTime+dt:0;
   if(b.v<.32&&!p.lift)b.stuck+=dt;else b.stuck=0;
   if(b.stuck>4){
    if(this.retire&&this.mode==='race'&&Math.abs(b.x)>edge){this.retireBall(b,'imobilizada');continue}
    // Assistência mecânica de baixa velocidade evita bloqueio da prova.
    b.v=2.7;b.vx=-b.x*.6;b.stuck=0;this.emit('info',b.name+' recebeu assistência de pista',b);
   }
   // Cruzamento dirigido da linha por progresso absoluto; nunca conta volta ao retornar lateralmente.
   if(old<0&&b.s>=0)b.lapStart=this.time;
   let lap=Math.floor(b.s/L);
   if(lap>b.laps){
    let crossing=this.time-dt+dt*clamp((lap*L-old)/(b.s-old||1),0,1);
    let elapsed=crossing-(b.lapStart??0);b.laps=lap;b.last=elapsed;b.best=Math.min(b.best,elapsed);b.lapStart=crossing;
    if(b.laps>=(this.mode==='qual'?this.qualLaps:this.laps)){b.status='finished';b.finish=crossing;this.finishOrder.push(b.id);this.emit('finish',b.name+' concluiu a '+(this.mode==='qual'?'classificação':'corrida'),b)}
   }
  }
  if(this.mode==='race')this.collide();
  if(this.balls.every(b=>['finished','retired'].includes(b.status))){
   this.state='finished';if(this.mode==='qual')this.grid=this.standings().map(b=>b.id);
   this.emit('finish',this.mode==='qual'?'Grid definido pela melhor volta':'Bandeirada final');
  }
 }
 collide(){
  let active=this.balls.filter(b=>b.status==='active'),L=this.track.length,diam=RADIUS*2;
  for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
   let a=active[i],b=active[j],ds=mod(b.s-a.s+L/2,L)-L/2,dx=b.x-a.x,d=Math.hypot(ds,dx);
   if(d>=diam)continue;
   if(d<1e-5){dx=.001;d=.001}
   let ns=ds/d,nx=dx/d,ia=1/a.mass,ib=1/b.mass,sep=(diam-d)*.51/(ia+ib);
   // Não altera progresso longitudinal para evitar falsos cruzamentos de sensores.
   a.x-=nx*sep*ia;b.x+=nx*sep*ib;
   let rel=(b.v-a.v)*ns+(b.vx-a.vx)*nx;
   if(rel<0){let impulse=-(1+.55)*rel/(ia+ib);a.v=Math.max(0,a.v-impulse*ns*ia);b.v=Math.max(0,b.v+impulse*ns*ib);a.vx-=impulse*nx*ia;b.vx+=impulse*nx*ib;}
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
export const formatTime=s=>Number.isFinite(s)?Math.floor(s/60)+':'+(s%60).toFixed(3).padStart(6,'0'):'—';
