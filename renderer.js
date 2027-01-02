import {MEGA,CHAOS_ZONES,mechanismTime,eventsAt,eventPower,EVENTS,destinyIndex} from './physics.js';
import {BELT_STYLES,BELT_DEFAULT,beltStyle,beltTravel,beltZones,planTrackSupports} from './belts.js';
import {soundPointVisible} from './audio.js';
import {trackForBall,junctionOpen,ROUTE_WIDTH,routeDeckClip,separatedRoute,routeSupportClear} from './routes.js';
import {POWERS,rotatingPowerId} from './battle.js';
import {forkFastSide,obstaclePosts,obstacleBeams,obstacleWalls,POST_HEIGHT,ballCenter,finishPose,gridSlot,WIDTH,RADIUS,WALL_HEIGHT} from './physics.js';
import {BroadcastDirector} from './broadcast.js';
const PI=Math.PI,TAU=PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function perspective(fovy,aspect,near,far){let f=1/Math.tan(fovy/2);return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]}
function look(eye,target){let z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function mul(a,b){let m=[];for(let j=0;j<4;j++)for(let i=0;i<4;i++)m[j*4+i]=a[i]*b[j*4]+a[i+4]*b[j*4+1]+a[i+8]*b[j*4+2]+a[i+12]*b[j*4+3];return m}
function transform(m,p){return [0,1,2,3].map(i=>m[i]*p[0]+m[i+4]*p[1]+m[i+8]*p[2]+m[i+12])}
// O relógio da prova também governa partículas, pulsos e transições no replay.
function atmosphere(ctx,w,h,r,events,fx,time,detail,marks){
 const frac=v=>v-Math.floor(v),rain=fx.rain||0,snow=fx.snow||0,wind=(fx.wind||0)+(fx.whirl||0);
 const dust=(fx.quake||0)+(fx.eruption||0);
 ctx.save();
 function wash(color,value){
  if(!value)return;
  ctx.globalAlpha=Math.min(.36,value);ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
 }
 wash('#14273d',rain*.22);wash('#e2f4ff',snow*.18);wash('#4852cc',(fx.moon||0)*.24);
 wash('#f94b17',(fx.eruption||0)*.14);wash('#ffb11a',(fx.solar||0)*(.12+.08*Math.cos(time*4)));
 wash('#248bcb',(fx.tsunami||0)*.19);wash('#582153',(fx.heavy||0)*.21);
 const lightning=events.some(e=>e.id==='rain'&&e.age>3&&e.age<3.22);
 if(lightning)wash('#ffffff',rain*.23);
 for(const [kind,power,color] of [['rain',rain,'#c5e8ff'],['snow',snow,'#fff'],['wind',wind,'#daefff'],['dust',dust,'#ffbb70'],['moon',fx.moon,'#9ce9ff']]){
  if(!power)continue;
  ctx.globalAlpha=Math.min(.85,power*(kind==='snow'?.8:.46));
  ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=r;ctx.beginPath();
  for(let i=0;i<detail*power;i++){
   const k=frac(i*.618),v=time*(.7+.6*k),fall=kind==='rain'?1.3:kind==='snow'?.19:kind==='wind'?.012:-.21;
   const y=h*frac(i*.38193+fall*v),x=w*frac(i*.73179+(kind==='wind'?v*.96:kind==='rain'?-v*.15:.033*Math.sin(v*2+i)));
   if(kind==='rain'||kind==='wind'){
    ctx.moveTo(x,y);ctx.lineTo(x+(kind==='rain'?-3:24)*r,y+(kind==='rain'?15:1)*r);
   }else{const radius=r*(.65+1.6*k);ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,TAU)}
  }
  if(kind==='rain'||kind==='wind')ctx.stroke();else ctx.fill();
 }
 for(const m of marks){
  const {x,y,size,wet}=m;
  if(wet){
   ctx.fillStyle='#def7ff';ctx.globalAlpha=.65*wet;
   for(let i=0;i<6;i++){
    const u=frac(time*4+i*.163);
    ctx.fillRect(x+size*(i%2?1:-1)*(.6+u),y+size*(.8-2*u*(1-u)),2*r,1.6*r);
   }
  }
 }
 ctx.restore();
 // Avisos compactos, alinhados à direita, sem ocupar o centro da tomada.
 ctx.save();ctx.textAlign='right';ctx.textBaseline='middle';ctx.font='500 '+Math.round(11*r)+'px system-ui';
 events.forEach((e,i)=>{
  const label=EVENTS[e.id][0]+(e.sector?' · S'+e.sector:'')+' · '+Math.ceil(e.left)+'s';
  const width=(ctx.measureText(label)?.width||110*r)+14*r,y=10*r+i*21*r;
  ctx.globalAlpha=.85;ctx.fillStyle='#081727ac';ctx.fillRect(w-width-10*r,y,width,18*r);
  ctx.fillStyle='#e4f3fa';ctx.fillText(label,w-17*r,y+9*r);
 });
 ctx.restore();
}
class Mesh{
 constructor(chunkSize=0){this.a=[];this.chunkSize=chunkSize;this.chunks=new Map()}
 tri(a,b,c,color,normals){let n=norm(cross(sub(b,a),sub(c,a))),arr=this.a;
  if(this.chunkSize){const x=Math.floor((a[0]+b[0]+c[0])/3/this.chunkSize),z=Math.floor((a[2]+b[2]+c[2])/3/this.chunkSize),key=x+':'+z;
   if(!this.chunks.has(key))this.chunks.set(key,{a:[],x:(x+.5)*this.chunkSize,z:(z+.5)*this.chunkSize});arr=this.chunks.get(key).a}
  for(let i=0;i<3;i++)arr.push(...[a,b,c][i],...(normals?.[i]||n),...(Array.isArray(color[0])?color[i]:color))}
 quad(a,b,c,d,color){const per=Array.isArray(color[0]);this.tri(a,b,c,per?color.slice(0,3):color);this.tri(a,c,d,per?[color[0],color[2],color[3]]:color)}
 box(center,size,color,angle=0){let [x,y,z]=center,[w,h,l]=size.map(v=>v/2),co=Math.cos(angle),si=Math.sin(angle);let p=(a,b,c)=>[x+a*co+c*si,y+b,z-a*si+c*co];
 let v=[p(-w,-h,-l),p(w,-h,-l),p(w,h,-l),p(-w,h,-l),p(-w,-h,l),p(w,-h,l),p(w,h,l),p(-w,h,l)];
 for(let f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])this.quad(...f.map(i=>v[i]),color)}
 // Low-poly steel beams between actual 3D attachment points.
 beamBetween(a,b,width,depth,color){
  const f=norm(sub(b,a)),side=norm(cross(f,Math.abs(f[1])>.9?[0,0,1]:[0,1,0])),up=norm(cross(f,side));
  const v=(q,x,y)=>q.map((p,i)=>p+side[i]*x*width/2+up[i]*y*depth/2);
  const corners=[v(a,-1,-1),v(a,1,-1),v(a,1,1),v(a,-1,1),v(b,-1,-1),v(b,1,-1),v(b,1,1),v(b,-1,1)];
  for(const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])this.quad(...f.map(i=>corners[i]),color);
 }
 axialCylinder(a,b,r,color,n=10){
  const axis=norm(sub(b,a)),side=norm(cross(axis,Math.abs(axis[1])>.9?[0,0,1]:[0,1,0])),up=norm(cross(axis,side));
  const pt=(q,k)=>q.map((p,i)=>p+r*(Math.cos(k*TAU/n)*side[i]+Math.sin(k*TAU/n)*up[i]));
  for(let i=0;i<n;i++){const a0=pt(a,i),a1=pt(a,i+1),b0=pt(b,i),b1=pt(b,i+1);this.quad(a0,a1,b1,b0,color);this.tri(a,a1,a0,color);this.tri(b,b0,b1,color)}
 }
 cylinder(center,r,h,color,n=12,r2=r){let [x,y,z]=center;for(let i=0;i<n;i++){let a=i/n*TAU,b=(i+1)/n*TAU,pt=(q,R,Y)=>[x+Math.cos(q)*R,Y,z+Math.sin(q)*R];
 this.quad(pt(a,r,y),pt(a,r2,y+h),pt(b,r2,y+h),pt(b,r,y),color);this.tri([x,y+h,z],pt(b,r2,y+h),pt(a,r2,y+h),color)}}
}
// Turn the same HUD character into a little depth-tested 3D sign, with no
// external assets or overlay shining through bridges. Merge raster runs.
function powerGlyph(symbol){
 const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.font='bold 25px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText(symbol,16,16);
 const rgba=ctx.getImageData(0,0,32,32).data,m=new Mesh();
 for(let y=0;y<32;y++)for(let x=0;x<32;){
  if(rgba[(y*32+x)*4+3]<92){x++;continue}
  const start=x;while(x<32&&rgba[(y*32+x)*4+3]>=92)x++;
  const a=(start-16)/25,b=(x-16)/25,top=(16-y)/25,bottom=(15-y)/25;
  m.quad([a,bottom,0],[b,bottom,0],[b,top,0],[a,top,0],[1,1,1]);
 }
 return m;
}
const VERT=`attribute vec3 aPos;attribute vec3 aNorm;attribute vec3 aCol;uniform mat4 uVP;uniform vec3 uOffset;uniform vec3 uScale;uniform float uAngle;uniform float uSpin;uniform float uStatic;uniform vec4 uQuat;varying vec3 vWorld;varying vec3 vN;varying vec3 vCol;varying vec3 vLocal;

uniform vec4 uPlatform;
attribute vec4 aPin;
attribute vec3 aPaint;
uniform float uBatch;
float heightAt(float d,float x){
 float k=uPlatform.x,a=uPlatform.y,load=uPlatform.z,w=cos(d*.157079633);
 w*=w;
 if(k<1.5)return (1.2+1.15*sin(a))*smoothstep(0.,5.,10.-abs(d));
 if(k<2.5)return w*1.25*(1.-smoothstep(0.,1.,(sin(a)+.45)*2.)*smoothstep(0.,1.,x*uPlatform.w+.5));
 if(k<3.5)return w*(1.4+1.15*cos(d*1.1));
 if(k<4.5)return 2.6*smoothstep(0.,7.,d+10.)*(1.-smoothstep(1.,2.6,d));
 if(k<5.5)return w*(.62+.56*sin(d-a));
 if(k<6.5)return w*(1.1-.105*load*d);
 if(k<7.5)return w*(.75+x*.09*(sin(a)*.35-load*.65));
 return w*x*x*.075;
}
void main(){
 if(uPlatform.x>.5){
  vWorld=aPos;vWorld.y+=aNorm.z*heightAt(aNorm.x,aNorm.y);
  vN=vec3(0.,1.,0.);vCol=aCol;vLocal=aPos;gl_Position=uVP*vec4(vWorld,1.);return;
 }
 if(uBatch>.5){
  vWorld=aPin.xyz+aPos*vec3(aPin.w,1.,aPin.w);vN=aNorm;vCol=aCol*aPaint;
  vLocal=aPos;gl_Position=uVP*vec4(vWorld,1.);return;
 }
 if(uStatic>.5){vWorld=aPos;vN=aNorm;vCol=aCol;vLocal=aPos;gl_Position=uVP*vec4(aPos,1.);return;}float c=cos(uAngle),s=sin(uAngle),q=cos(uSpin),r=sin(uSpin);vec3 p=aPos*uScale;vec3 n=aNorm;
p=vec3(p.x,p.y*q-p.z*r,p.y*r+p.z*q);n=vec3(n.x,n.y*q-n.z*r,n.y*r+n.z*q);
p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
p=p+2.*cross(uQuat.xyz,cross(uQuat.xyz,p)+uQuat.w*p);n=n+2.*cross(uQuat.xyz,cross(uQuat.xyz,n)+uQuat.w*n);
vWorld=p+uOffset;vN=n;vCol=aCol;vLocal=aPos;gl_Position=uVP*vec4(vWorld,1.);}`;
const FRAG=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vWorld;varying vec3 vN;varying vec3 vCol;varying vec3 vLocal;uniform vec3 uEye;uniform vec3 uTint,uSecond,uThird,uFourth;uniform float uStops;uniform vec3 uFog,uClimate,uLight,uSun;uniform float uNight,uQuality,uFinish;uniform vec2 uFogRange;uniform float uBall;uniform float uUnlit,uOpacity;uniform float uBeltStyle,uBeltPhase,uBeltDetail;
// Per-vertex belt coordinates encode longitudinal metres, normalized side and
// entry/exit blend. One batched ribbon replaces hundreds of moving draw calls.
vec3 beltMaterial(vec3 uv){
 float s=uv.x,x=uv.y,edge=abs(x),moving=s-uBeltPhase;
 float detail=(1.-smoothstep(24.,90.,length(vWorld-uEye)))*uBeltDetail;
 float border=smoothstep(.975,.99,edge);
 vec3 mat=vec3(.12,.14,.15);
 if(uBeltStyle<1.5){
  float p=fract(moving/.7),rib=1.-smoothstep(.07,.16,abs(p-.5));
  float tread=step(.5,fract(x*25.+floor(moving*14.)*.5))*step(.56,fract(moving*14.));
  mat=mix(vec3(.105,.12,.13),vec3(.205,.225,.23),rib*.9);
  mat+=vec3(.027)*tread*detail;
 }else if(uBeltStyle<2.5){
  float p=fract(moving/.75),seam=1.-smoothstep(.025,.07,min(p,1.-p));
  float bevel=smoothstep(.05,.12,p)*(1.-smoothstep(.15,.22,p));
  float brush=fract(x*86.+p*4.)*.025*detail;
  mat=vec3(.27,.30,.325)+vec3(brush+bevel*.15);
  mat=mix(mat,vec3(.065,.075,.08),seam);
  float bolt=(1.-smoothstep(.012,.032,abs(edge-.93)))*(1.-smoothstep(.025,.08,abs(p-.20)));
  mat=mix(mat,vec3(.66,.69,.70),bolt*detail);
 }else if(uBeltStyle<3.5){
  // Fixed roller axles; the tread/turning highlight moves at the belt speed.
  float p=fract(s/.42),turn=fract(moving/.42);
  float roundness=sin(3.14159265*p),gap=1.-smoothstep(.018,.065,min(p,1.-p));
  float highlight=pow(max(0.,1.-abs(p-.37)*3.3),2.);
  mat=vec3(.18,.205,.23)+vec3(roundness*.23+highlight*.28);
  mat+=vec3(.035)*sin(turn*6.283185)*detail;
  mat=mix(mat,vec3(.045,.055,.065),gap);
 }else{
  float p=fract(moving/1.5+edge*.40),arrow=(1.-smoothstep(.035,.09,abs(p-.58)))*(1.-smoothstep(.73,.92,edge));
  mat=mix(vec3(.105,.13,.145),vec3(.32,.39,.40),arrow);
  float light=smoothstep(.943,.958,edge)*(1.-smoothstep(.975,.99,edge));
  mat=mix(mat,vec3(.045,.93,.71),light);
  mat+=vec3(.013)*fract(x*66.+moving*11.)*detail;
 }
 mat=mix(mat,vec3(.30,.34,.36),border);
 // Reduce tiny contrast at long distance to avoid flicker in aerial shots.
 mat=mix(mat,uBeltStyle>1.5&&uBeltStyle<3.5?vec3(.27,.30,.32):vec3(.15,.18,.19),smoothstep(65.,160.,length(vWorld-uEye))*.65);
 return mix(vec3(.22,.245,.265),mat,uv.z);
}
void main(){vec3 n=normalize(vN);vec3 l=normalize(uSun);vec3 view=normalize(uEye-vWorld);float diff=max(dot(n,l),0.);vec3 base=uBeltStyle>.5?beltMaterial(vCol):vCol*uTint;
if(uBall>.5){
 float g=clamp(.5+.49*vLocal.y+.18*sin(3.*vLocal.x+vLocal.z*2.),0.,1.)*uStops;
 base=mix(base,uSecond,smoothstep(0.,1.,g));
 base=mix(base,uThird,smoothstep(1.,2.,g));
 base=mix(base,uFourth,smoothstep(2.,3.,g));
 float stripe=smoothstep(.25,.37,abs(vLocal.x+.24*sin(vLocal.z*5.)));base=mix(base,base*.34+vec3(.12),stripe*.38);float ring=1.-smoothstep(.045,.085,abs(vLocal.x));base=mix(base,vec3(.94),ring*.27);float swirl=1.-smoothstep(.035,.09,abs(vLocal.z+.28*sin(vLocal.y*5.)));base=mix(base,base*.5+vec3(.25),swirl*.65);}
float spec=pow(max(dot(reflect(-l,n),view),0.),uBall>.5?36.:16.)*(uBall>.5?.85:uBeltStyle>1.5&&uBeltStyle<3.5?.18:.06);vec3 col=base*(.54+.55*diff)+spec;if(uBeltStyle>3.5&&abs(vCol.y)>.943&&abs(vCol.y)<.98)col=mix(col,base,.55);if(uBall>.5)col+=.12*pow(1.-max(dot(n,view),0.),2.);if(uBall<.5 && uBeltStyle<.5 && n.y>.6){
 float wet=uClimate.x, snow=uClimate.y;
 col=mix(col,col*.59+vec3(.13,.22,.30)*pow(1.-abs(dot(n,view)),2.)+vec3(spec*3.),wet);
 col=mix(col,vec3(.82,.9,.99)*(.65+.35*diff),snow*.78);
}
if(uBall< -1.5){
 vec3 dir=-view;
 float h=smoothstep(-.04,.55,dir.y);
 vec3 top=mix(uFog*vec3(.35,.61,.92),vec3(.012,.025,.085),uNight);
 vec3 sky=mix(uFog,top,h);
 float sun=max(dot(dir,l),0.);
 sky+=uLight*(pow(sun,64.)*.28+pow(sun,980.)*.84);
 gl_FragColor=vec4(sky,1.);return;
}
if(uBall<-.5){
 float a=1.-smoothstep(.22,1.,length(vLocal.xz));
 gl_FragColor=vec4(.018,.023,.036,a*uOpacity);return;
}
if(uQuality<.5 && uNight>.5 && uBall<.5)col*=vec3(.58,.69,.85);
if(uQuality>.5){
 vec3 light=uLight;
 float night=uNight;
 float edge=pow(1.-max(0.,dot(n,view)),3.);
 if(uBall>.5){
  // Refletor hemisférico analítico, com horizonte, luz principal e rebatedores.
  vec3 ray=reflect(-view,n);
  float band=smoothstep(-.08,.14,ray.y);
  vec3 env=mix(vec3(.10,.13,.15),uFog,band);
  float key=pow(max(dot(ray,l),0.),96.);
  float strip=smoothstep(.96,.995,abs(ray.x))*.38;
  env+=light*(key+strip)+vec3(.25)*smoothstep(.86,.99,ray.y);
  vec3 pigment=base*(.5+.6*diff);
  if(uFinish<.5){
   float caustic=pow(max(0.,dot(-n,l)),4.);
   col=mix(pigment+base*caustic*.5,env,.13+.62*edge)+vec3(key*.82);
  }else if(uFinish<1.5){
   col=mix(base*.55,base*(env*1.45+.25),.82)+.24*env+key*.45;
  }else if(uFinish<2.5){
   col=pigment+spec*.44+edge*.1;
  }else{
   col=base*(.64+.42*diff)+pow(max(dot(ray,l),0.),9.)*.17;
  }
  col*=mix(vec3(1.),light,.23);
 }else{
  if(uQuality>1.5 && uBeltStyle<.5 && distance(vWorld,uEye)<85.){
   vec2 tile=floor(vWorld.xz*24.);
   vec3 p3=fract(vec3(tile.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   float grain=fract((p3.x+p3.y)*p3.z)-.5;
   col*=1.+grain*.135*(1.-smoothstep(18.,80.,distance(vWorld,uEye)));
   if(n.y<.45)col+=.085*pow(max(dot(reflect(-l,n),view),0.),12.);
  }
  col*=mix(vec3(1.),light,.48)*(1.-night*.38);
  if(night>.5 && max(max(base.r,base.g),base.b)>.68)col+=base*.39;
  if(uClimate.x>.0 && n.y>.6)col+=uClimate.x*edge*uFog*.24;
 }
}
col=mix(col,base,uUnlit);float fog=smoothstep(uFogRange.x,uFogRange.y,length(vWorld-uEye));gl_FragColor=vec4(mix(col,uFog,fog),uOpacity);}`;
function sphereMesh(rows=20,cols=28){let m=new Mesh(),p=(a,b)=>[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)],white=[1,1,1];
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=i/rows*PI,b=(i+1)/rows*PI,c=j/cols*TAU,d=(j+1)/cols*TAU;let v=[p(a,c),p(b,c),p(b,d),p(a,d)];m.tri(v[0],v[2],v[1],white,[v[0],v[2],v[1]]);m.tri(v[0],v[3],v[2],white,[v[0],v[3],v[2]])}return m}
function discMesh(){let m=new Mesh();for(let i=0;i<28;i++){let a=i/28*TAU,b=(i+1)/28*TAU;m.tri([0,0,0],[Math.cos(b),0,Math.sin(b)],[Math.cos(a),0,Math.sin(a)],[1,1,1])}return m}
function ringMesh(){let m=new Mesh();for(let i=0;i<32;i++){let a=i/32*TAU,b=(i+1)/32*TAU,pt=(q,r)=>[Math.cos(q)*r,0,Math.sin(q)*r];m.quad(pt(a,1),pt(a,.79),pt(b,.79),pt(b,1),[1,1,1])}return m}
function upQuat(up){const v=cross([0,1,0],up),q=[...v,1+up[1]],d=Math.hypot(...q)||1;return q.map(x=>x/d)}
function terrain(track,program=false){
 let m=new Mesh(),theme=track.config.theme,grass=theme==='desert'?[.52,.38,.23]:theme==='city'?[.21,.30,.29]:[.17,.33,.20],asphalt=[.22,.245,.265],wall=[.24,.27,.29],white=[.92,.94,.93],red=[.83,.10,.12];
 // miniature board, landscaped flat base and support pillars
 const custom=track.config.id?.startsWith('custom-'),fitted=custom||!!track.config.speedway||track.routes?.length||track.config.series==='gp2025'&&track.config.coordinateScale===1,bounds=[...track.samples,...(track.routes||[]).flatMap(r=>r.points)].reduce((b,p)=>[Math.min(b[0],p.x),Math.min(b[1],p.z),Math.max(b[2],p.x),Math.max(b[3],p.z)],[Infinity,Infinity,-Infinity,-Infinity]);
 const cx=(bounds[0]+bounds[2])/2,cz=(bounds[1]+bounds[3])/2,bw=bounds[2]-bounds[0]+42,bh=bounds[3]-bounds[1]+42;
 m.box([cx,-.7,cz],[bw+420,1.4,bh+420],grass);
 m.chunkSize=track.length>1800?80:48;
 let t=track,n=Math.min(t.samples.length,10000),step=t.length/n;
 const belts=new Mesh(64),zones=beltZones(t);m.beltMesh=belts;m.forkMeshes=[];
 // Consulta local para apoios, inclusive com traçados extensos e várias passagens em níveis diferentes.
 const cells=new Map(),key=(x,z)=>Math.floor(x/10)+':'+Math.floor(z/10);
 for(let i=0;i<t.samples.length;i+=5){const p=t.samples[i],k=key(p.x,p.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p)}
 const local=(x,z)=>{const a=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)a.push(...(cells.get(key(x+i*10,z+j*10))||[]));return a};
 let point=(i,x,y=0)=>t.point(i*step,x,y);
 let strip=(i,x1,x2,y,c)=>{let lo=Math.min(x1,x2),hi=Math.max(x1,x2),q=t.widthAt((i+1)*step)/t.widthAt(i*step);m.quad(point(i,lo,y),point(i,hi,y),point(i+1,hi*q,y),point(i+1,lo*q,y),c)};
 for(let i=0;i<n;i++){
  let p=t.at(i*step),material=t.surface(i*step,0),deck=material==='grip'?[.29,.30,.32]:material==='polished'?[.17,.22,.27]:asphalt;
  const section=t.sectionAt?.(i*step);
  if(section){
   const d=i*step-section.s;
   deck=section.color.map(v=>v*(Math.abs(d)>9||Math.abs(d%3)<.32?1:.58));
   if(section.type==='conveyor')strip(i,0,p.width/2,.018,[.71,.28,.08]);
  }else if(t.config.chaos&&t.tunnelAt(i*step))deck=[.045,.054,.083];
  const W=p.width,W2=t.widthAt((i+1)*step);
  // Long powered sectors use the existing road mesh, with a smooth teal
  // material transition. No additional collision geometry or per-frame mesh.
  if(p.boost>0)deck=deck.map((v,j)=>mix(v,[.055,.34,.30][j],p.boost));
  if(section?.type==='rift'||t.sectionAt?.((i+1)*step)?.type==='rift'){
   for(const sign of [-1,1]){
    const x=sign*.001;
    strip(i,sign*W/2,x,0,sign===section?.fast?[.05,.72,.62]:deck);
    m.quad(point(i,x),point(i+1,x),point(i+1,x,.7),point(i,x,.7),[.98,.48,.08]);
   }
  }else strip(i,-W/2,W/2,0,deck);
  let alt=(Math.floor(i*step/1.15)%2===0)?red:white;
  for(let side of [-1,1]){
   let edge=W/2*side,edge2=W2/2*side;
   const joined=t.routes?.some(r=>separatedRoute(r.feature)&&r.feature.side===side&&i*step>=r.start-1&&(i+1)*step<=r.end+1)&&junctionOpen(t,(i+.5)*step,side);
   if(!joined)strip(i,edge-side*.34,edge,.025,alt);
   // White edge line, raised deck fascia and underside.
   if(!joined)strip(i,edge-side*.50,edge-side*.43,.028,white);
   if(!joined)m.quad(point(i,edge,0),point(i,edge,-.43),point(i+1,edge2,-.43),point(i+1,edge2,0),[.12,.14,.16]);
   const bound=t.boundary(i*step),next=t.boundary((i+1)*step),e1=side*bound.width,e2=side*next.width;
   if(bound.open>0||next.open>0){
    const g1=edge+side*.85*bound.open,g2=edge2+side*.85*next.open;
    m.quad(point(i,edge,-.02),point(i,g1,-.02),point(i+1,g2,-.02),point(i+1,edge2,-.02),[.20,.43,.32]);
    m.quad(point(i,g1,-.025),point(i,e1,-.025),point(i+1,e2,-.025),point(i+1,g2,-.025),i%4===0?[.67,.59,.45]:[.60,.52,.39]);
    m.quad(point(i,e1,-.025),point(i,e1,-.43),point(i+1,e2,-.43),point(i+1,e2,-.025),[.24,.22,.18]);
   }
   // Paredes têm a mesma borda que wallContact(); trechos largos permanecem abertos.
   if((!bound.escape||bound.open<.94)&&!junctionOpen(t,i*step,side)&&!junctionOpen(t,(i+1)*step,side)){
    let h=WALL_HEIGHT;
    m.quad(point(i,e1,.03),point(i+1,e2,.03),point(i+1,e2,h),point(i,e1,h),wall);
    m.quad(point(i,e1+side*.15,.03),point(i,e1+side*.15,h),point(i+1,e2+side*.15,h),point(i+1,e2+side*.15,.03),[.15,.18,.2]);
    m.quad(point(i,e1,h),point(i+1,e2,h),point(i+1,e2+side*.15,h),point(i,e1+side*.15,h),[.58,.61,.63]);
    if(i%13===0){let q=point(i,e1+side*.15,.30);m.box(q,[.24,.7,.24],[.10,.12,.14])}
    if(i%21===0&&Math.abs(p.curve)>.025&&!p.lift&&!bound.escape){
     let q=point(i,e1+side*.48,0);m.cylinder(q,.34,.48,[.08,.09,.10],12);m.cylinder([q[0],q[1]+.48,q[2]],.34,.24,[.10,.11,.12],12);m.cylinder([q[0],q[1]+.72,q[2]],.16,.018,[.045,.05,.06],12);
    }
   }
  }
  // Exact belt limits and the same banked road profile as the physics.
  const s=i*step,e=(i+1)*step;
  let onBelt=false;
  for(const [a,b] of zones){const lo=Math.max(a,s),hi=Math.min(b,e);if(hi<=lo+1e-6)continue;onBelt=true;
   const half=v=>Math.max(.3,t.widthAt(v)/2-.51),blend=v=>clamp(Math.min(v-a,b-v)/Math.min(1.2,(b-a)*.25),0,1);
   const uv=(v,x)=>[v-a,x,blend(v)];
   belts.quad(t.point(lo,-half(lo),.014),t.point(lo,half(lo),.014),t.point(hi,half(hi),.014),t.point(hi,-half(hi),.014),[uv(lo,-1),uv(lo,1),uv(hi,1),uv(hi,-1)]);
   for(const side of [-1,1]){
    const f=side*(half(lo)+.1),g=side*(half(hi)+.1);
    // Belt guides and the deeper chassis are entirely below the road surface.
    m.quad(t.point(lo,f,-.07),t.point(hi,g,-.07),t.point(hi,g,-.58),t.point(lo,f,-.58),[.20,.24,.28]);
   }
  }
  if(!onBelt&&!p.boost&&i%11<5)strip(i,-.055,.055,.024,[.70,.73,.75]);
 }
 // Directional chevrons on the real banked surface. Three lanes of static
 // markings per row; sparse enough to remain legible from the broadcast camera.
 for(const [a,b] of t.speedZones||[]){
  for(let s=a+9;s<b-5;s+=8){
   const half=t.widthAt(s)/2;
   for(const lane of [-1,0,1]){
    const x=lane*half*.60,w=half*.22;
    for(const side of [-1,1])m.quad(t.point(s-.7,x+side*w,.037),t.point(s+.75,x,.037),t.point(s+1.08,x,.037),t.point(s-.37,x+side*w,.037),[.58,.94,.78]);
   }
  }
 }
 // Reinforced portals on the lifts and selected elevated curves; retain
 // simple piers elsewhere. Each column has a footing and a cap below the deck.
 const steel=[.24,.30,.35],flange=[.39,.44,.48],base=[.35,.37,.38];
 for(const support of planTrackSupports(t)){
  const {s,kind,columns}=support,p=t.at(s),ang=Math.atan2(-p.nz,p.nx);
  if(MEGA.includes(t.sectionAt?.(s)?.type))continue;
  for(const q of columns){
   const h=q[1],w=kind==='portal'?.50:.84;
   m.box([q[0],.15,q[2]],[w+.55,.30,w+.62],base,ang);
   m.box([q[0],.35,q[2]],[w+.22,.10,w+.22],flange,ang);
   m.box([q[0],(.4+h)/2,q[2]],[w,Math.max(.1,h-.4),w],steel,ang);
   m.box([q[0],h-.08,q[2]],[w+.23,.16,w+.23],flange,ang);
  }
  if(kind==='portal'){
   const [a,b]=columns;
   m.beamBetween(a,b,.67,.34,steel);
   const q=t.point(s,0,-.64),height=Math.min(1.65,Math.min(a[1],b[1])*.34);
   for(const col of columns){const aa=[col[0],col[1]-height,col[2]],bb=col.map((v,j)=>mix(v,q[j],.60));m.beamBetween(aa,bb,.25,.24,flange)}
  }else{
   const q=columns[0];m.beamBetween(t.point(s,-p.width*.40,-.51),t.point(s,p.width*.40,-.51),.75,.27,steel);
  }
 }
 // Drive/return drums are anchored under the surface, with flush approaches.
 for(const [a,b] of zones)for(const s of [a,b]){
  const width=t.widthAt(s)/2-.23;
  m.axialCylinder(t.point(s,-width,-.32),t.point(s,width,-.32),.27,[.38,.42,.46]);
  for(const sign of [-1,1]){const q=t.point(s,sign*width,-.34);m.box(q,[.32,.43,.45],steel,Math.atan2(-t.at(s).nz,t.at(s).nx))}
 }
 // Checkerboard timing line and start grid markings
 for(let row=0;row<2;row++)for(let col=0;col<12;col++){
  let s=(row-1)*.50,W=t.widthAt(s),x=-W/2+col*W/12;
  m.quad(t.point(s,x,.045),t.point(s,x+W/12,.045),t.point(s+.5,x+W/12,.045),t.point(s+.5,x,.045),(row+col)%2?white:[.075,.08,.09]);
 }
 for(let i=0;i<22;i++){let {s,x}=gridSlot(i);
  m.quad(t.point(s-.9,x-.55,.037),t.point(s-.82,x-.55,.037),t.point(s-.82,x+.55,.037),t.point(s-.9,x+.55,.037),white);
 }
 let p=t.at(0),ang=Math.atan2(-p.nz,p.nx);
 for(let sign of [-1,1])m.box(t.point(0,sign*(t.widthAt(0)/2+.40),2.25),[.30,4.5,.30],[.13,.16,.19]);
 m.box(t.point(0,0,4.35),[t.widthAt(0)+1.1,.65,.65],[.10,.13,.16],ang);
 for(let i=0;i<5;i++)m.box(t.point(0,(i-2)*.64,3.94),[.35,.18,.36],[.95,.12,.12],ang);
 // Original scenery. Avoid anything inside the actual road footprint.
 let seed=123,rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const safe=(x,z,min)=>!local(x,z).some(p=>Math.hypot(p.x-x,p.z-z)<min);
 for(let i=0;i<(t.length>700?380:100);i++){let x=(fitted?cx:0)+(rand()-.5)*(fitted?bw-20:t.length>700?315:132),z=(fitted?cz:0)+(rand()-.5)*(fitted?bh-20:t.length>700?185:100);if(!safe(x,z,7.8))continue;
  if(theme==='city'){let h=2.3+rand()*5.5,w=2+rand()*3;m.box([x,h/2,z],[w,h,w*.8],[.25+rand()*.2,.32,.36]);for(let f=1;f<h;f+=.95)m.box([x,f,z+w*.4+.015],[w*.73,.20,.04],[.70,.80,.82]);}
  else if(theme==='desert'){let h=1.2+rand()*4;m.cylinder([x,0,z],1.2+rand()*1.1,h,[.58,.33,.20],6,.65);}
  else {let h=2.5+rand()*3.5;m.cylinder([x,0,z],.18,h*.5,[.35,.23,.12],7);const green=.29+rand()*.13;
   for(let j=0;j<3;j++)m.cylinder([x,h*(.22+j*.18),z],1.05-j*.21,h*.46,[.085+j*.024,green+j*.035,.16],7,.04);}}
 // Horizonte fora do retângulo ocupado por pista e ramais.
 for(let layer=0;layer<3;layer++){
  const count=180,offset=layer*47;
  const ridge=i=>{
   const a=i*TAU/count,dx=Math.cos(a),dz=Math.sin(a);
   const r=1/Math.sqrt((dx/(bw*.73+65+offset))**2+(dz/(bh*.73+65+offset))**2);
   const height=14+layer*13+6*Math.sin(a*9+layer)+4*Math.sin(a*21)+3*Math.cos(i*2.199);
   const point=(dist,h)=>[cx+dx*(r+dist),h,cz+dz*(r+dist)];
   return [point(-42,-.3),point(-19+5*Math.sin(a*17),height*.58),point(0,height)];
  };
  for(let i=0;i<count;i++){
   const a=ridge(i),b=ridge(i+1),shade=.8+.13*Math.cos(i*.81);
   const tint=(theme==='desert'?[.58,.32,.17]:[.21,.36,.36]).map((v,j)=>v*shade+layer*[.085,.07,.09][j]);
   if(theme==='city'){
    const [x,h,z]=a[2];
    m.box([x,h*.5,z],[9,h,11],[.19,.25,.34]);
    for(let j=3;j<h;j+=5)m.box([x,j,z],[9.1,.58,11.1],[.84,.71,.47]);
   }else{
    for(let j=0;j<2;j++)m.quad(a[j],b[j],b[j+1],a[j+1],tint);
   }
  }
 }
 // Galeria curva com iluminação longitudinal e pórticos.
 for(const zone of t.tunnels){
  const [a,b]=zone.map(u=>u*t.length);
  for(let s=a;s<b;s+=.75){
   const dark=t.config.chaos>0,e=Math.min(b,s+.75),rib=Math.floor((s-a)/.75)%9===0;
   const q=t.widthAt(s)/WIDTH,r=t.widthAt(e)/WIDTH;const face=(x,h,y,k,c)=>m.quad(t.point(s,x*q,h),t.point(e,x*r,h),t.point(e,y*r,k),t.point(s,y*q,k),c);
   face(-4,5,4,5,dark?[.025,.03,.06]:rib?[.36,.41,.49]:[.18,.22,.29]);
   for(const j of [-1,1]){
    face(j*4,0,j*4,5,dark?[.04,.05,.09]:rib?[.5,.57,.64]:[.24,.29,.37]);
    face(j*3.95,1,j*3.95,1.18,[1,.58,.09]);
    if(!dark||rib)face(j*2.7,4.94,j*2.98,4.94,[.8,.97,1]);
    if(rib)m.box(t.point(s,j*3.89*q,2.5),[.24,5,.24],[.66,.73,.8]);
   }
  }
 }
 // Instalações decorativas: fora da pista, em plataformas apoiadas no solo.
 for(const f of t.config.features||[]){
  if(!['stand','boxes','camera'].includes(f.type))continue;
  const s=f.start*t.length,p=t.at(s),side=f.side||1,edge=t.widthAt(s)/2,a=Math.atan2(-p.nz,p.nx);
  if(f.type==='camera'){
   const q=t.point(s,side*(edge+.48),f.cameraStyle==='high'?3.8:1.1);
   m.box(q,[.45,.35,.65],[.12,.16,.20],a);m.box(t.point(s,side*(edge+.48),.6),[.13,1.2,.13],[.42,.47,.50]);continue;
  }
  const height=p.y-.3,q=t.point(s,side*(edge+7),-.3);
  m.box(q,[11,.65,22],[.25,.28,.31],a);
  for(const d of [-7,7]){let c=t.point(s+d,side*(edge+7),-.3);m.box([c[0],height/2,c[2]],[1.2,height,1.2],[.37,.40,.43])}
  if(f.type==='stand'){
   for(let row=0;row<5;row++){const x=side*(edge+3+row*1.7),h=.65+row*.64;let q=t.point(s,x,h/2);
    m.box(q,[1.8,h,21],[.39,.44,.48],a);
    for(let j=-9;j<=9;j++)m.box(t.point(s+j,x,h+.17),[.66,.34,.62],j%5===0?[.95,.68,.21]:row%2?[.16,.53,.72]:[.88,.90,.92],a);
   }
   m.box(t.point(s,side*(edge+7),4.8),[9,.27,23],[.17,.27,.34],a);
   for(const d of [-10,10])m.box(t.point(s+d,side*(edge+10),2.4),[.28,4.8,.28],[.46,.50,.54]);
  }else{
   for(let j=-2;j<=2;j++){const d=j*4.1,x=side*(edge+7);m.box(t.point(s+d,x,1.55),[8,3.1,3.9],[.34,.40,.45],a);
    m.box(t.point(s+d,side*(edge+2.95),1.1),[.15,2.2,3.1],[.095,.13,.18],a);
    m.box(t.point(s+d,side*(edge+2.86),2.85),[.17,.45,3.1],j%2?[.13,.58,.48]:[.22,.40,.75],a);}
   m.box(t.point(s,side*(edge+7),3.25),[9,.3,21],[.13,.19,.24],a);
  }
 }
 // Ilhas zebradas e defletores usam os mesmos vértices do motor.
 for(const o of t.obstacles){
  if(['moving','pin','rotor','gate','bumpers','sweeper'].includes(o.type)){
   if(o.type==='moving')for(let i=-6;i<=6;i++){
    const x=i*.24;
    m.quad(t.point(o.s-.08,x,.047),t.point(o.s+.08,x,.047),t.point(o.s+.08,x+.15,.047),t.point(o.s-.08,x+.15,.047),[.91,.56,.98]);
   }
   if(['rotor','gate','sweeper','bumpers'].includes(o.type)){
    const c=o.type==='rotor'?[.93,.54,.12]:o.type==='bumpers'?[.8,.44,.96]:o.type==='sweeper'?[.96,.34,.29]:[.35,.80,.97];
    for(let j=-8;j<8;j++){
     const x=j*.4;
     m.quad(t.point(o.s-.1,x,.035),t.point(o.s+.1,x,.035),t.point(o.s+.1,x+.19,.035),t.point(o.s-.1,x+.19,.035),c);
    }
   }
   continue;
  }
  if(['boost','brake'].includes(o.type)){
   const paint=o.type==='boost'?[.04,.63,.39]:[.87,.31,.09],rp=(s,x,h=0)=>t.point(s,x,.035+t.ramp(s,x)+h);
   for(let j=-12;j<12;j++){
    const a=o.s+j*o.span/12,b=o.s+(j+1)*o.span/12,la=t.widthAt(a)/2-.14,lb=t.widthAt(b)/2-.14;
    m.quad(rp(a,-la),rp(a,la),rp(b,lb),rp(b,-lb),paint);
   }
   for(const d of [-.72,0,.72])for(const side of [-1,1]){
    const sign=o.type==='boost'?1:-1,a=o.s+d,edge=t.widthAt(a)/2-.35;
    m.quad(rp(a-.18*sign,side*edge,.017),rp(a+.2*sign,0,.017),rp(a+.4*sign,0,.017),rp(a+.02*sign,side*edge,.017),white);
   }
   continue;
  }
  if(o.type==='jump'){
   const side=o.fast,rp=(s,x,h=0)=>{x=Math.sign(x)*Math.min(Math.abs(x),t.widthAt(s)/2-.1);return t.point(s,x,.035+h+t.ramp(s,x))};
   for(let j=-24;j<24;j++){
    const a=o.s+j*o.span/24,b=o.s+(j+1)*o.span/24;
    for(let i=0;i<12;i++){
     const l=(.48+i*.25)*side,r=(.48+(i+1)*.25)*side;
     m.quad(rp(a,l),rp(a,r),rp(b,r),rp(b,l),[.13,.32+.15*(o.power??1),.71]);
    }
   }
   for(let k=-2;k<3;k++){const s=o.s+k*.9;
    for(const j of [-1,1])m.quad(rp(s,(1.85+j*.72)*side,.02),rp(s+.5,1.85*side,.02),rp(s+.72,1.85*side,.02),rp(s+.22,(1.85+j*.72)*side,.02),white);
   }
   const lip=o.s+.12*o.span;
   m.quad(rp(lip,.65*side,.03),rp(lip,3.3*side,.03),rp(lip+.12,3.3*side,.03),rp(lip+.12,.65*side,.03),[1,.79,.11]);
   continue;
  }
  if(o.type==='fork'){
   // Rampas com relevo compartilhado com a altura das esferas.
   const rampPoint=(s,x,h=0)=>{x=Math.sign(x)*Math.min(Math.abs(x),t.widthAt(s)/2-.15);return t.point(s,x,.04+h+t.ramp(s,x))};
   const variants=[];
   for(const fastSide of [-1,1]){
   const forkMesh=new Mesh();
   for(const side of [-1,1]){
    const fast=fastSide===side,paint=fast?[.02,.36+.13*(o.power??1),.34]:[.52+.14*(o.power??1),.16,.08];
    for(let j=-16;j<16;j++){
     const a=o.s+j*o.span/16,b=a+o.span/16;
     for(let i=0;i<18;i++){const l=i*3.45/18,r=(i+1)*3.45/18;
      forkMesh.quad(rampPoint(a,l*side),rampPoint(a,r*side),rampPoint(b,r*side),rampPoint(b,l*side),paint);
     }
    }
    for(let j=-2;j<=2;j++){
     const s=o.s+j*1.47,mid=1.8*side;
     for(const k of [-1,1]){
      const a=mid+k*.77,b=s+(fast?.51:-.51);
      forkMesh.quad(rampPoint(s,a,.035),rampPoint(b,mid,.035),rampPoint(b+.2,mid,.035),rampPoint(s+.2,a,.035),white);
     }
    }
   }
   variants.push(forkMesh);
   }
   m.forkMeshes.push({o,variants});
  }
  // Contorno e altura vêm da geometria física compartilhada.
  for(const shape of obstacleWalls(t,o)){
   const edge=(row,key,top)=>t.point(row.s,row[key],top?t.ramp(row.s,row[key])+shape.height:0);
   for(let j=0;j<shape.rows.length-1;j++){
    const a=shape.rows[j],b=shape.rows[j+1],color=Math.floor(j/2)%2===0?(o.type==='chicane'?[.97,.22,.16]:[1,.62,.03]):[.10,.13,.16];
    m.quad(edge(a,'left',true),edge(a,'right',true),edge(b,'right',true),edge(b,'left',true),color);
    for(const key of ['left','right'])m.quad(edge(a,key,false),edge(a,key,true),edge(b,key,true),edge(b,key,false),color);
   }
  }
 }
 if(t.config.id==='monaco'){
  m.box([25,.02,57],[149,.08,48],[.04,.35,.51]);
  for(let i=0;i<9;i++){
   const x=-30+i*14,z=51+(i%2)*9;
   m.box([x,.4,z],[3,.7,10],white);m.box([x,1,z],[2.6,.65,5],[.6,.78,.85]);
   m.box([x,3,z],[.13,6,.13],white);
  }
 }
 // Grandstands adjacent to the miniature circuit.
 for(let k=0;k<5;k++){let x=-20+k*10,z=-49;
  if(safe(x,z,6)){for(let r=0;r<5;r++){m.box([x,.45+r*.40,z-r*.65],[9,.9+r*.8,.73],[.35,.39,.42]);for(let j=0;j<12;j++)m.box([x-4.1+j*.73,.98+r*.8,z-r*.65],[.47,.18,.49],(j+r)%3?[.65,.69,.71]:[.17,.48,.62])}}}
 // Ramais são malhas separadas; a faixa verde/âmbar mostra a distância
 // medida, não um bônus artificial. A geometria converge nas junções.
 for(const route of track.routes||[]){
  const rt=route.track,half=ROUTE_WIDTH/2,accent=route.delta<0?[.22,.80,.63]:[.96,.67,.24];
  const points=route.points,chute=route.feature.style==='chute',powered=route.feature.style==='boost';
  const tubeColor=[.79,.41,.19];
  for(let k=0;k<points.length-1;k++){
   const a=points[k],b=points[k+1],s=a.s,u=b.s;
   const pt=(v,x,y=0)=>rt.point(v,x,y+.038);
   const [sl,sh]=routeDeckClip(track,route,s),[ul,uh]=routeDeckClip(track,route,u);
   const strip=(lo,hi,y,color)=>{
    const a=clamp(lo,sl,sh),b=clamp(hi,sl,sh),c=clamp(lo,ul,uh),d=clamp(hi,ul,uh);
    if(b-a<.001&&d-c<.001)return;
    m.quad(pt(s,a,y),pt(s,b,y),pt(u,d,y),pt(u,c,y),color);
   };
   strip(-half,half,0,chute?[.20,.12,.09]:powered?[.075,.32,.29]:[.16,.24,.28]);
   // The chute is a real lowered channel with open roof ribs and a mouth:
   // spheres keep their position and roll continuously to the rejoin.
   const separate=!junctionOpen(track,s,route.feature.side)&&!junctionOpen(track,u,route.feature.side);
   if(chute&&track.config.chaos&&separate&&rt.tunnelAt(s)){
    for(const side of [-1,1]){
     const x=half*side;
     m.quad(pt(s,x,.76),pt(u,x,.76),pt(u,x,4.8),pt(s,x,4.8),[.06,.09,.13]);
     m.quad(pt(s,x*.99,1),pt(u,x*.99,1),pt(u,x*.99,1.12),pt(s,x*.99,1.12),[.94,.46,.08]);
    }
    m.quad(pt(s,-half,4.8),pt(u,-half,4.8),pt(u,half,4.8),pt(s,half,4.8),k%15?[.035,.045,.09]:[.38,.62,.79]);
   }
   if(chute&&!separatedRoute(route.feature)&&separate&&k%9===0&&s<route.start+route.span*.76){
    const end=Math.min(u,route.end);
    for(const side of [-1,1]){
     const x=side*half;
     m.quad(pt(s,x,.75),pt(end,x,.75),pt(end,x,2.1),pt(s,x,2.1),tubeColor);
     m.quad(pt(s,x,2.1),pt(end,x,2.1),pt(end,side*half*.62,2.8),pt(s,side*half*.62,2.8),tubeColor);
    }
    m.quad(pt(s,-half*.62,2.8),pt(end,-half*.62,2.8),pt(end,half*.62,2.8),pt(s,half*.62,2.8),tubeColor);
   }
   if(powered&&separate&&k%12===0){
    for(const side of [-1,1])m.quad(pt(s-.65,side*1.35,.04),pt(s+.55,0,.04),pt(s+.85,0,.04),pt(s-.35,side*1.35,.04),[.56,.96,.78]);
   }
   for(const side of [-1,1]){
    const edge=side*half;
    strip(edge-side*.24,edge,.015,accent);
    const separated=separate;
    if(separated||side===route.feature.side){
     m.quad(pt(s,edge,0),pt(u,edge,0),pt(u,edge,WALL_HEIGHT),pt(s,edge,WALL_HEIGHT),[.19,.25,.29]);
     m.quad(pt(s,edge,WALL_HEIGHT),pt(u,edge,WALL_HEIGHT),pt(u,edge+side*.13,WALL_HEIGHT),pt(s,edge+side*.13,WALL_HEIGHT),accent);
     m.quad(pt(s,edge,0),pt(s,edge,-.35),pt(u,edge,-.35),pt(u,edge,0),[.12,.16,.19]);
    }
   }
   if(k%10<5)strip(-.05,.05,.018,[.72,.80,.83]);
   if(k%18===0&&a.y>1.4&&!junctionOpen(track,s,route.feature.side)&&(!separatedRoute(route.feature)||routeSupportClear(track,route,a)))m.box([a.x,a.y*.5-.15,a.z],[.72,Math.max(.5,a.y-.35),.72],[.29,.35,.39]);
  }
 }
 return m;
}
// Enquadramento óptico calculado para as duas esferas, inclusive no celular em retrato.
const add=(a,b)=>a.map((v,i)=>v+b[i]),scaleVec=(a,k)=>a.map(v=>v*k);
function shotAxes(direction){
 const right=norm(cross([0,1,0],direction)),up=norm(cross(direction,right));
 return {right,up};
}
function fitDistance(points,target,direction,fov,aspect){
 const {right,up}=shotAxes(direction),tan=Math.tan(fov*PI/360);
 let distance=0;
 for(const point of points){
  const delta=sub(point,target),depth=dot(delta,direction);
  // Margem para o raio da esfera e para os números opcionais.
  distance=Math.max(distance,depth+RADIUS+.3+
   Math.max((Math.abs(dot(delta,right))+RADIUS+.20)/(tan*aspect*.82),
            (Math.abs(dot(delta,up))+RADIUS+.20)/(tan*.80)));
 }
 return distance;
}
function tunnelView(t,balls,points,target,aspect){
 const a=balls[0],b=balls.at(-1),candidates=[
  t.point(b.s-5.5,b.x*.15,3.45),
  t.point(a.s+5.5,a.x*.15,3.45),
  t.point(b.s-8,0,3.6),
  t.point(a.s+8,0,3.6)
 ];
 // No túnel a câmera fica sob a cobertura. Escolhe a tomada longitudinal que
 // exige o menor campo de visão, mantendo a dupla dentro da imagem.
 let best;
 for(const eye of candidates){
  const direction=norm(sub(eye,target)),{right,up}=shotAxes(direction);
  let needed=0;
  for(const point of points){
   const rel=sub(point,eye),depth=-dot(rel,direction)-RADIUS-.2;
   if(depth<=.2){needed=Infinity;break}
   needed=Math.max(needed,(Math.abs(dot(rel,right))+RADIUS+.12)/(depth*aspect*.89),
     (Math.abs(dot(rel,up))+RADIUS+.12)/(depth*.86));
  }
  const fov=Math.max(51,2*Math.atan(needed)*180/PI);
  if(!best||fov<best.fov)best={eye,direction,fov};
 }
 return {...best,fov:Math.min(105,best.fov)};
}
// Controles de câmera não alteram a posição ou orientação física da esfera.
export const AERIAL_ZOOM_MIN=.1,AERIAL_ZOOM_MAX=4;
export function aerialBounds(track){
 const bounds=[...track.samples,...(track.routes||[]).flatMap(r=>r.points)].reduce((a,p)=>[Math.min(a[0],p.x),Math.min(a[1],p.y),Math.min(a[2],p.z),Math.max(a[3],p.x),Math.max(a[4],p.y),Math.max(a[5],p.z)],[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
 const center=bounds.slice(0,3).map((v,i)=>(v+bounds[i+3])/2);
 const radius=Math.hypot(...bounds.slice(0,3).map((v,i)=>(bounds[i+3]-v)/2))+Math.max(8,track.widthAt(0)/2+5);
 return {center,radius};
}
export function aerialView(track,b,zoom=1,aspect=1,bounds=null){
 const z=clamp(Number(zoom)||1,AERIAL_ZOOM_MIN,AERIAL_ZOOM_MAX),center=ballCenter(track,b),routeTrack=trackForBall(track,b);
 const follow={eye:[center[0]-5/z,center[1]+19/z,center[2]+7/z],target:routeTrack.point(b.s+2,b.x*.5,.6),fov:43};
 if(z>=.35)return follow;
 // Ao reduzir o zoom, deixe de seguir a esfera gradualmente e enquadre o
 // circuito inteiro. A esfera envolvente considera a razão de aspecto móvel.
 const {center:target,radius}=bounds||aerialBounds(track),angle=Math.atan(Math.tan(43*PI/360)*Math.min(1,Math.max(.2,aspect)));
 const dist=Math.max(210,1.12*radius/Math.sin(angle)),direction=norm([-.13,1,.16]),eye=target.map((v,i)=>v+direction[i]*dist);
 const blend=clamp((.35-z)/(.35-AERIAL_ZOOM_MIN),0,1);
 return {eye:follow.eye.map((v,i)=>mix(v,eye[i],blend)),target:follow.target.map((v,i)=>mix(v,target[i],blend)),fov:43};
}
// Converte deslocamento em pixels da tela em translação no plano XZ.
// O eixo horizontal usa a orientação real da câmera, inclusive em túneis.
export function aerialPanDelta(eye,target,dx,dy,height,fov=43){
 const back=sub(eye,target),distance=Math.hypot(...back),flat=Math.hypot(back[0],back[2]);
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||!(height>0)||!(distance>0)||!(flat>1e-6))return [0,0,0];
 const right=[back[2]/flat,0,-back[0]/flat],forward=[-back[0]/flat,0,-back[2]/flat];
 const scale=2*distance*Math.tan(fov*PI/360)/height,vertical=scale/Math.max(.25,Math.abs(back[1])/distance);
 return [right[0]*dx*scale-forward[0]*dy*vertical,0,right[2]*dx*scale-forward[2]*dy*vertical];
}
export function cameraRange(mode,eye,target){
 const distance=Math.hypot(...sub(eye,target)),wide=mode==='overview';
 // Ajustar a profundidade, os objetos distantes e a névoa juntos. Uma
 // câmera alta não deve apagar a pista nem perder partes do cenário.
 const visibility=wide?Math.max(530,distance*2.8):530;
 return {near:wide?Math.max(.2,distance*.002):.2,far:Math.max(650,visibility*1.3),visibility,fogStart:wide?Math.max(130,distance*1.65):130,fogEnd:wide?Math.max(420,distance*3):420};
}
export function onboardView(track,b,rear=false,tunnel=false){
 track=trackForBall(track,b);
 const sign=rear?-1:1,center=ballCenter(track,b),p=track.at(b.s);
 // O olhar reverso segue o sentido longitudinal da pista, inclusive em túneis.
 const eye=tunnel?track.point(b.s+sign*.4,b.x*.62,1.7):[center[0]+p.tx*.22*sign,center[1]+.98,center[2]+p.tz*.22*sign];
 const target=track.point(b.s+sign*(tunnel?7:12),b.x*(tunnel?.5:1),tunnel?1:1.1);
 return {eye,target,fov:70};
}
export function televisionView(t,race,plan,aspect=1,previousDirection=null,dt=0){
 const balls=plan.ids.map(id=>race.balls.find(b=>b.id===id)).filter(Boolean).map(b=>finishPose(t,b,race.presentationTime??race.time));
 const front=balls[0]||race.balls[0],rear=balls.at(-1)||front;
 const battle=plan.kind==='battle'||plan.kind==='replay'&&balls.length>1,points=balls.map(b=>ballCenter(t,b));
 if(plan.kind==='grid'){
  return {eye:t.point(-12,7,9),target:t.point(-2,0,1),direction:null,fov:43,zone:'grid',name:'Grid'};
 }
 if(Number.isFinite(plan.finishLine)){
  const s=plan.finishLine,target=t.point(s+1,0,.8),fov=54,p=t.at(s),side=Math.max(13,t.widthAt(s)*1.65,12/Math.max(.48,aspect)),eye=t.point(s+3,side,Math.max(7,side*.50));
  return {eye,target,direction:null,fov,zone:'finish',name:plan.kind==='replay'?'Replay · Linha de chegada':'Linha de chegada'};
 }
 const target=points.length?points.reduce((acc,p)=>add(acc,scaleVec(p,1/points.length)),[0,0,0]):ballCenter(t,front);
 const name=plan.kind==='replay'?'Replay · '+front.name+(rear.id!==front.id?' / '+rear.name:''):battle?'Disputa P'+plan.positions[0]+'–P'+plan.positions[1]+' · '+front.name+' / '+rear.name:
  (plan.kind==='qual'?'Classificação':plan.kind==='test'?'Teste de volta':plan.kind==='finish'?'Chegada':'TV · P'+plan.positions[0])+' · '+front.name;
 if(front.fallPos||front.status==='falling'){
  const center=ballCenter(t,front);return {eye:[center[0]+10,center[1]+5,center[2]+11],target:center,direction:null,fov:53,zone:'incident',name:'Incidente · '+front.name};
 }
 if(plan.kind==='finish'&&!front.finishReason){
  const s=front.laps*t.length,eye=t.point(s+3,t.widthAt(s)/2+6,4.5);
  return {eye,target:t.point(s,front.x||0,.8),direction:null,fov:53,zone:'finish',name:'Bandeirada · '+front.name};
 }
 if(balls.some(b=>trackForBall(t,b).tunnelAt(b.s,7))){
  const inside=balls.find(b=>trackForBall(t,b).tunnelAt(b.s,7));
  if(inside.routeId){
   const rt=trackForBall(t,inside),focus=ballCenter(rt,inside);
   return {...tunnelView(rt,[inside],[focus],focus,aspect),target:focus,zone:'tunnel',name:'Galeria · '+inside.name};
  }
  const view=tunnelView(t,balls,points,target,aspect);
  return {...view,target,zone:'tunnel',name:'Túnel · '+name};
 }
 if(!front.routeId&&!battle&&plan.kind==='leader'&&plan.shot%4===2&&t.obstacleAt(front.s+4)){
  const b=t.obstacleAt(front.s+4),s=b.s,eye=t.point(s+1,(b.fast===1?-1:1)*(t.widthAt(s)/2-.42),.66);
  return {eye,target:ballCenter(t,front),direction:null,fov:72,zone:'obstacle',name:'Ao nível da zebra · '+front.name};
 }
 const p=trackForBall(t,front).at(front.routeId?front.s:(front.s+rear.s)/2),shot=plan.shot||0;
 const final=race.mode==='race'&&front.laps===race.laps-1&&p.t>.965;
 // Tomadas alternadas: lateral elevada, perseguição, baixa, aérea. A linha
 // de chegada recebe uma tomada de chegada enquanto os líderes se aproximam.
 const backwards=[3,6.5,-5,1][shot%4],side=[-5,1,7,-3][shot%4],height=[5,3.4,3.0,15][shot%4];
 let offset=[-p.tx*backwards+p.nx*side,height,-p.tz*backwards+p.nz*side];
 if(final){const q=t.point((front.laps+1)*t.length+1,7,4.5);offset=sub(q,target)}
 // Se a tomada baixa cruzaria a barreira externa de uma curva muito fechada,
 // levante o ponto de vista antes de tentar enquadrar o duelo.
 if(Math.abs(p.curve)>.09&&offset[1]<5)offset[1]=5.8;
 const direction=norm(offset),alpha=1-Math.exp(-Math.max(dt,0)*10);
 const smooth=previousDirection&&previousDirection[1]>.20&&!final?norm(direction.map((v,i)=>mix(previousDirection[i],v,alpha))):direction;
 const fov=shot%4===3?48:51,dist=Math.max(Math.hypot(...offset),fitDistance(points,target,smooth,fov,aspect));
 return {eye:add(target,scaleVec(smooth,dist)),target,direction:smooth,fov,zone:'outdoor',name};
}
export function fixedShot(track,b,previous,dt,manual=-1,serial=0){
 if(b.routeId&&manual<0)track=trackForBall(track,b);
 const cams=track.cameraStations,L=track.length,u=((b.s%L)+L)%L;
 const delta=s=>((u-s+L/2)%L+L)%L-L/2;
 const distance=s=>Math.abs(delta(s)),speed=Math.max(1,b.v||1);
 const routeId=b.routeId??null,same=previous?.serial===serial&&previous?.id===b.id&&(previous.routeId??null)===routeId;
 let idx=manual,elapsed=same?previous.elapsed+dt:0;
 let virtual=null;
 // On long procedural roads, anchor a stationary camera near the subject
 // if an installed station would be too far away.
 if(manual<0&&track.config.adventureSeed){
  const old=same?previous.virtual:null;
  if(old&&delta(old.s)<Math.min(17,4+speed*.75)&&delta(old.s)>-38)virtual=old;
  else {
   const r=track.routeGeometry,valid=cams.filter(c=>!r||c.s>=r.start&&c.s<=r.end);
   const nearby=valid.some(c=>distance(c.s)<30&&delta(c.s)<9);
   if(!nearby){let s=u+Math.min(24,Math.max(12,speed*1.2));
    if(r)s=clamp(s,r.start+.05,r.end-.05);else s=((s%L)+L)%L;
    virtual={s,kind:'sector',side:track.at(s).curve>.01?-1:1,name:'Câmera de passagem'};
   }
  }
 }
 if(manual<0){
  const old=same?cams[previous.idx]:null;
  // Conserva a mesma câmera até a esfera passar e sair da tomada, com margem proporcional à velocidade.
  if(old&&delta(old.s)<Math.min(17,4+speed*.75)&&delta(old.s)>-36)idx=previous.idx;
  else {
   const near=cams.map((c,i)=>({i,d:delta(c.s),dist:distance(c.s)})).filter(c=>c.d<5&&c.dist<38);
   idx=near.length?near.sort((a,b)=>a.dist-b.dist)[0].i:cams.reduce((best,c,i)=>distance(c.s)<distance(cams[best].s)?i:best,0);
  }
 }
 idx=clamp(idx,0,cams.length-1);const c=virtual||cams[idx],s=c.s,low=['low','obstacle'].includes(c.kind);
 const width=track.widthAt(s),inside=track.tunnelAt(s),eye=inside?track.point(s-4,-2.6,3.25):low?track.point(s+1,c.side*(width/2-.40),.55):track.point(s-5,c.side*(width/2+(c.kind==='high'?13:8)),c.kind==='high'?13:7);
 const target=inside?track.point(s+6,0,.65):low?track.point(s-6,0,.85):track.point(s+1,0,1);
 // Panning from the stationary eye follows the passage, then holds the trailing view.
 return {idx,serial,id:b.id,routeId,virtual,elapsed:idx===previous?.idx?elapsed:0,eye,target:manual<0?ballCenter(track,b):target,fov:low?70:55,name:c.name,low};
}
function meshBounds(m){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<m.a.length;i+=9)for(let j=0;j<3;j++){min[j]=Math.min(min[j],m.a[i+j]);max[j]=Math.max(max[j],m.a[i+j])}
 return {center:min.map((v,i)=>(v+max[i])*.5),half:min.map((v,i)=>(max[i]-v)*.5)};
}
function frustumPlanes(vp){
 return [0,1,2].flatMap(i=>[-1,1].map(sign=>[vp[3]+sign*vp[i],vp[7]+sign*vp[i+4],vp[11]+sign*vp[i+8],vp[15]+sign*vp[i+12]]));
}
function inFrustum(bounds,planes){
 return !bounds||planes.every(p=>p[3]+p[0]*bounds.center[0]+p[1]*bounds.center[1]+p[2]*bounds.center[2]+Math.abs(p[0])*bounds.half[0]+Math.abs(p[1])*bounds.half[1]+Math.abs(p[2])*bounds.half[2]>=0);
}
// Coordenadas locais em aNorm para deformar a malha sem reconstruí-la.
// A ordem corresponde às funções de altura de platformHeight em physics.js.
const platformKinds=['elevator','trap','coaster','drop','wave','seesaw','suspension','vortex'];
function platformMesh(t,z,steps){
 const m=new Mesh(),cols=['trap','vortex'].includes(z.type)?10:2;
 const vertex=(i,j,h=.045)=>{
  const d=20*i/steps-10,s=z.s+d,x=(j/cols-.5)*t.widthAt(s);
  return [t.point(s,x,h),[d,x,h<0?0:1]];
 };
 function face(v,color){m.quad(...v.map(a=>a[0]),color,v.map(a=>a[1]))}
 for(let i=0;i<steps;i++){
  for(let j=0;j<cols;j++)face([vertex(i,j),vertex(i,j+1),vertex(i+1,j+1),vertex(i+1,j)],z.color.map(k=>k*(i%6? .68:1)));
  for(const j of [0,cols]){
   face([vertex(i,j),vertex(i+1,j),vertex(i+1,j,.875),vertex(i,j,.875)],i%4<2?[.9,.32,.12]:[.87,.9,.93]);
   face([vertex(i,j),vertex(i+1,j),vertex(i+1,j,-.1),vertex(i,j,-.1)],[.15,.19,.23]);
  }
 }
 return m;
}
export function adaptScale(scale,ms){
 if(ms>28.57)return Math.max(.55,scale*.77);
 if(ms>22.22)return Math.max(.55,scale*.88);
 if(ms>18.18)return Math.min(scale,Math.max(.68,scale*.95));
 return ms<17.2?Math.min(1,scale+.04):scale;
}
const qualityNames=['eco','normal','high','ultra','cinema'];
export function graphicSettings(raw={}){
 const pick=(key,list,def)=>list.includes(raw?.[key])?raw[key]:def;
 return {quality:pick('quality',qualityNames,'auto'),time:pick('time',['dawn','sunset','night'],'day'),
  finish:pick('finish',['glass','metal','plastic','ceramic','mixed'],'glass'),
  blur:raw?.blur===true,focus:raw?.focus===true};
}
const lighting={
 day:[[.45,.67,.84],[-.45,.85,.34],[1,.98,.94]],
 dawn:[[.72,.63,.74],[.83,.39,.26],[1,.84,.76]],
 sunset:[[.93,.54,.36],[-.91,.29,.15],[1,.69,.44]],
 night:[[.055,.095,.19],[.3,.68,-.51],[.54,.72,1]]
};
// Passe opcional em resolução adaptativa. Os rótulos são desenhados depois,
// em outro canvas, para preservar a nitidez dos números e do placar.
const LENS_VERT=`attribute vec2 corner;
varying vec2 uv;
void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}`;
const LENS_FRAG=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D imageMap,depthMap;
uniform vec4 optics;
uniform vec2 pixel;
void main(){
 float depth=texture2D(depthMap,uv).r;
 float z=optics.x/(1.-depth*(1.-optics.x/optics.y));
 float farBlur=smoothstep(1.45,3.5,z/max(1.,optics.z));
 vec2 delta=uv-.5;
 vec2 motion=delta*dot(delta,delta)*optics.w;
 vec2 radius=pixel*farBlur*2.4;
 vec3 c=texture2D(imageMap,uv).rgb*2.;
 c+=texture2D(imageMap,uv+motion+radius).rgb;
 c+=texture2D(imageMap,uv-motion-radius).rgb;
 c+=texture2D(imageMap,uv+motion*.45+vec2(radius.x,-radius.y)).rgb;
 c+=texture2D(imageMap,uv-motion*.45+vec2(-radius.x,radius.y)).rgb;
 gl_FragColor=vec4(c/6.,1.);
}`;
class Lens{
 constructor(gl,compile){
  this.gl=gl;
  const p=this.p=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,LENS_VERT],[gl.FRAGMENT_SHADER,LENS_FRAG]]){
   const shader=compile(kind,src);gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Lente indisponível');
  this.loc=gl.getAttribLocation(p,'corner');
  for(const k of ['imageMap','depthMap','optics','pixel'])this[k]=gl.getUniformLocation(p,k);
  this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  this.fb=gl.createFramebuffer();this.textures=[gl.createTexture(),gl.createTexture()];
 }
 begin(w,h){
  const gl=this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);
  if(this.w===w&&this.h===h)return true;
  this.w=w;this.h=h;
  this.textures.forEach((texture,i)=>{
   const format=i?gl.DEPTH_COMPONENT:gl.RGBA;
   gl.bindTexture(gl.TEXTURE_2D,texture);
   for(const key of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,i?gl.NEAREST:gl.LINEAR);
   for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format,i?gl.UNSIGNED_SHORT:gl.UNSIGNED_BYTE,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,i?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  });
  gl.bindTexture(gl.TEXTURE_2D,null);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)return true;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);return false;
 }
 show(renderer,range,focus,speed){
  const gl=this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(this.p);
  this.textures.forEach((tex,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)});
  gl.uniform1i(this.imageMap,0);gl.uniform1i(this.depthMap,1);
  gl.uniform4fv(this.optics,[range.near,range.far,focus,speed]);
  gl.uniform2f(this.pixel,1/this.w,1/this.h);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(this.loc);
  gl.vertexAttribPointer(this.loc,2,gl.FLOAT,false,0,0);
  gl.drawArrays(gl.TRIANGLES,0,3);renderer.drawCount++;
  if(!renderer.attribs.includes(this.loc))gl.disableVertexAttribArray(this.loc);
  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.enable(gl.DEPTH_TEST);gl.useProgram(renderer.program);renderer.boundMesh=null;
 }
 dispose(){
  const gl=this.gl;
  gl.deleteBuffer(this.buffer);gl.deleteProgram(this.p);gl.deleteFramebuffer(this.fb);
  for(const tex of this.textures)gl.deleteTexture(tex);
 }
}
export class Renderer{
 constructor(canvas,labels,{program=false}={}){this.canvas=canvas;this.labels=labels;this.programPerformance=program;this.beltStyle=BELT_DEFAULT;let gl=this.gl=canvas.getContext('webgl',{antialias:!program,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});if(!gl)throw Error('WebGL indisponível neste navegador.');
 const compile=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 this.compile=compile;
 let p=this.program=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,VERT));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 this.a={};this.u={};for(let x of ['aPos','aNorm','aCol'])this.a[x]=gl.getAttribLocation(p,x);for(let x of ['uFinish','uLight','uSun','uNight','uQuality','uBatch','uPlatform','uClimate','uVP','uOffset','uScale','uAngle','uSpin','uStatic','uQuat','uEye','uTint','uSecond','uThird','uFourth','uStops','uFog','uFogRange','uBall','uUnlit','uOpacity','uBeltStyle','uBeltPhase','uBeltDetail'])this.u[x]=gl.getUniformLocation(p,x);
 const ext=gl.getExtension?.('ANGLE_instanced_arrays');
 this.instancing=ext?.drawArraysInstancedANGLE?ext:null;
 this.pinLoc=gl.getAttribLocation(p,'aPin');this.paintLoc=gl.getAttribLocation(p,'aPaint');
 this.attribs=Object.values(this.a);for(const loc of this.attribs)gl.enableVertexAttribArray(loc);
 gl.enable(gl.DEPTH_TEST);gl.uniform1f(this.u.uOpacity,1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);this.sphere=this.buffer(sphereMesh());this.smallSphere=this.buffer(sphereMesh(8,12));
 const post=new Mesh();
 for(const [y,h,r,v] of [[0,.15,1,.28],[.15,.52,1,1],[.67,.17,1,.32],[.84,.28,1,1],[1.12,POST_HEIGHT-1.12,1,.72]])
  post.cylinder([0,y,0],r,h,[v,v,v],20);
 this.post=this.buffer(post);const beam=new Mesh();beam.box([0,0,0],[1,1,1],[1,1,1]);this.beam=this.buffer(beam);this.disc=this.buffer(discMesh());this.ring=this.buffer(ringMesh());this.powerGlyphs=new Map();this.eye=null;this.target=null;this.aerialPan=[0,0,0];this.director=new BroadcastDirector();this.tvDirection=null;
 }
 buffer(m){this.boundMesh=null;let gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.STATIC_DRAW);return {b,n:m.a.length/9}}
 setTrack(t){this.track=t;this.aerialBounds=aerialBounds(t);for(const b of [...(this.platforms||[]).flatMap(p=>[p.near,p.far]),...(this.static||[]),...(this.beltBuffers||[]),...(this.forkBuffers||[]).flatMap(f=>f.variants)])this.gl.deleteBuffer(b.b);
  this.platforms=(t.platforms||[]).map(z=>{
   const mesh=platformMesh(t,z,48),bounds=meshBounds(mesh);
   bounds.half[1]+=5;
   return {z,bounds,kind:platformKinds.indexOf(z.type)+1,near:this.buffer(mesh),far:this.buffer(platformMesh(t,z,16))};
  });
  this.pieces=[...t.obstacles,...(t.devices||[])];
  const mesh=terrain(t,this.programPerformance);this.static=[this.buffer(mesh),...[...mesh.chunks.values()].map(m=>({...this.buffer(m),x:m.x,z:m.z,bounds:meshBounds(m)}))];
  this.forkBuffers=mesh.forkMeshes.map(({o,variants})=>{const p=t.at(o.s);return {o,x:p.x,z:p.z,variants:variants.map(m=>({...this.buffer(m),bounds:meshBounds(m)}))}});
  this.beltBuffers=[...mesh.beltMesh.chunks.values()].map(m=>({...this.buffer(m),x:m.x,z:m.z,bounds:meshBounds(m)}));
  this.eye=null;this.target=null;this.aerialPan=[0,0,0];this.fixedState=null;this.director.reset();this.tvDirection=null}
 dispose(){this.lens?.dispose();for(const b of [...(this.platforms||[]).flatMap(p=>[p.near,p.far]),...(this.static||[]),...(this.beltBuffers||[]),...(this.forkBuffers||[]).flatMap(f=>f.variants),this.smallSphere,this.sphere,this.post,this.beam,this.disc,this.ring,...this.powerGlyphs.values()])if(b)this.gl.deleteBuffer(b.b);if(this.pinBuffer)this.gl.deleteBuffer(this.pinBuffer);this.gl.deleteProgram(this.program)}
 draw(mesh,offset=[0,0,0],scale=[1,1,1],tint=[1,1,1],angle=0,spin=0,ball=0,unlit=0,quat=[0,0,0,1]){let gl=this.gl,u=this.u;if(this.boundMesh!==mesh.b){this.boundMesh=mesh.b;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);this.attribs.forEach((loc,i)=>gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12));}
 gl.uniform3fv(u.uOffset,offset);gl.uniform3fv(u.uScale,scale);gl.uniform3fv(u.uTint,tint);gl.uniform1f(u.uAngle,angle);gl.uniform1f(u.uSpin,spin);gl.uniform4fv(u.uQuat,quat);gl.uniform1f(u.uBall,ball);gl.uniform1f(u.uUnlit,unlit);this.drawCount++;if(this.instances)this.instancing.drawArraysInstancedANGLE(gl.TRIANGLES,0,mesh.n,this.instances);else gl.drawArrays(gl.TRIANGLES,0,mesh.n)}
 drawPosts(data){
  if(!data.length)return;
  const gl=this.gl,ext=this.instancing;
  if(!ext){
   for(let i=0;i<data.length;i+=7)this.draw(this.post,data.slice(i,i+3),[data[i+3],1,data[i+3]],data.slice(i+4,i+7),0,0,0,.45);
   return;
  }
  this.pinBuffer??=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,this.pinBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);
  for(const [loc,size,offset] of [[this.pinLoc,4,0],[this.paintLoc,3,16]]){
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,28,offset);ext.vertexAttribDivisorANGLE(loc,1);
  }
  gl.uniform1f(this.u.uBatch,1);
  this.instances=data.length/7;
  this.draw(this.post,[0,0,0],[1,1,1],[1,1,1],0,0,0,.45);
  this.instances=0;
  gl.uniform1f(this.u.uBatch,0);
  for(const loc of [this.pinLoc,this.paintLoc]){ext.vertexAttribDivisorANGLE(loc,0);gl.disableVertexAttribArray(loc)}
 }
 drawPowerGlyph(symbol,pos,size,tint){
  let glyph=this.powerGlyphs.get(symbol);if(!glyph){glyph=this.buffer(powerGlyph(symbol));this.powerGlyphs.set(symbol,glyph)}
  const d=sub(this.eye,pos),angle=Math.atan2(d[0],d[2]),spin=-Math.atan2(d[1],Math.hypot(d[0],d[2]));
  this.draw(glyph,pos,[size,size,size],tint,angle,spin,0,1);
 }
 // Desloca olho e alvo pelo mesmo vetor horizontal: não muda altura,
 // inclinação, distância ao alvo nem campo de visão.
 panAerial(dx,dy,height){
  if(this.cameraMode!=='overview'||!this.eye||!this.target)return false;
  const previous=this.aerialPan,delta=aerialPanDelta(this.eye,this.target,dx,dy,height,this.aerialFov);
  const next=previous.map((v,i)=>v+delta[i]),length=Math.hypot(...next),limit=Math.max(40,this.aerialBounds.radius*2);
  this.aerialPan=length<1e-8?[0,0,0]:length>limit?next.map(v=>v*limit/length):next;
  const shift=this.aerialPan.map((v,i)=>v-previous[i]);
  this.eye=this.eye.map((v,i)=>v+shift[i]);this.target=this.target.map((v,i)=>v+shift[i]);
  return shift.some(v=>v!==0);
 }
 resetAerialPan(){
  if(this.cameraMode==='overview'&&this.eye&&this.target){
   this.eye=sub(this.eye,this.aerialPan);this.target=sub(this.target,this.aerialPan);
  }
  this.aerialPan=[0,0,0];
 }
 camera(race,mode,selected,manual,dt,aspect=1){
  if(mode!=='overview'&&this.cameraMode==='overview')this.resetAerialPan();
  this.cameraMode=mode;
  if(!['broadcast','replay'].includes(mode)&&this.tvPlan){this.tvPlan=null;this.director.reset();this.tvDirection=null}
  let b=finishPose(this.track,race.balls.find(b=>b.id===selected)||race.standings()[0],race.presentationTime??race.time),t=mode==='preview'||mode==='overview'||mode==='fixed'&&manual>=0?this.track:trackForBall(this.track,b),p=t.at(b.s),center=ballCenter(t,b),d=[p.tx,0,p.tz],side=[p.nx,0,p.nz],eye,target,name;
  if(mode==='preview'){
   const s=(this.previewFocus||0)*t.length,q=t.at(s),a=this.previewAngle||.8,dist=t.length>1800?42:Math.min(95,Math.max(32,t.length*.09));
   target=t.point(s,0,.4);eye=[q.x+Math.cos(a)*dist,q.y+dist*.85,q.z+Math.sin(a)*dist];name='Prévia 3D';
  }
  else if(mode==='broadcast'||mode==='replay')return this.broadcastCamera(race,dt,aspect);
  else if(mode!=='overview'&&(b.status==='falling'||b.fallPos&&mode==='cinema')){
   eye=[center[0]+9,center[1]+4,center[2]+9];target=center;name='Incidente · '+b.name;
  }
  else if(mode==='overview'){
   ({eye,target}=aerialView(t,b,this.aerialZoom,aspect,this.aerialBounds));name=(this.aerialZoom??1)<=.1?'Aérea · circuito inteiro':'Aérea móvel'
  }
  else if(mode==='onboard'){({eye,target}=onboardView(t,b,this.onboardRear));name='Onboard · '+(this.onboardRear?'Trás · ':'Frente · ')+b.name}
  else if(mode==='cinema'){
   // Hold the selected marble in a calm orbit at real viewing speed.
   const key=race.serial+':'+b.id;if(this.cinemaKey!==key){this.cinemaKey=key;this.cinemaAngle=Math.atan2(p.tz,p.tx)+1.2}
   if(race.state==='running')this.cinemaAngle+=Math.max(0,Math.min(.2,dt))*.12;
   const a=this.cinemaAngle,dist=13+(b.id%3)*1.5;
   eye=[center[0]+Math.cos(a)*dist,center[1]+7.4+(b.id%3),center[2]+Math.sin(a)*dist];target=[center[0]+d[0]*1.5,center[1],center[2]+d[2]*1.5];name='Cinematográfica · '+b.name;
  }
  else if(mode==='chase'){
   const line=((b.s%t.length)+t.length)%t.length;
   const rise=5*clamp(1-Math.abs(line-6)/9,0,1);
   eye=[center[0]-d[0]*9+side[0]*3,center[1]+6+rise,center[2]-d[2]*9+side[2]*3];
   target=t.point(b.s+3.5,b.x,.8);name='Perseguição · '+b.name}
  else {
   const shot=fixedShot(t,b,this.fixedState,dt,manual,race.serial);
   this.fixedState=shot;this.eye=shot.eye;this.target=shot.target;this.camName=shot.name+' · '+b.name;return shot.fov;
  }
  const inside=!(mode==='overview'&&(this.aerialZoom??1)<.35)&&t.tunnelAt(b.s,10);
  if(inside&&mode!=='preview'&&b.status!=='falling'&&!b.fallPos){
   const onboard=mode==='onboard';
   if(onboard){({eye,target}=onboardView(t,b,this.onboardRear,true));name='Túnel · Onboard '+(this.onboardRear?'Trás':'Frente')+' · '+b.name}
   else{eye=t.point(b.s-4,b.x*.62,2.65);target=t.center(b.s,b.x);name='Túnel · '+b.id;}
  }
  if(mode==='overview'){eye=eye.map((v,i)=>v+this.aerialPan[i]);target=target.map((v,i)=>v+this.aerialPan[i])}
  let key=String(!!inside)+mode+':'+(mode==='broadcast'?name:mode==='fixed'?name:selected)+(mode==='onboard'?':'+!!this.onboardRear:'');
  if(!this.eye||this.camKey!==key){this.eye=eye;this.target=target}else{let f=1-Math.exp(-dt*12);this.eye=this.eye.map((v,i)=>mix(v,eye[i],f));this.target=this.target.map((v,i)=>mix(v,target[i],f))}
  this.camKey=key;this.camName=name;
  if(mode==='overview'){this.aerialFov=inside?clamp(43/(this.aerialZoom||1),30,72):43;return this.aerialFov}
  return mode==='onboard'?70:51;
 }
 broadcastCamera(race,dt,aspect){
  const plan=race.replayPlan||this.director.update(race,dt),key=plan.key+':'+plan.shot;
  this.tvPlan=plan;
  const same=this.camKey?.startsWith('tv:'+key+':');
  const view=televisionView(this.track,race,plan,aspect,same&&this.camKey.endsWith(':outdoor')?this.tvDirection:null,dt);
  // O centro acompanha o duelo em tempo real. Suavizamos o ângulo, sem deixar a câmera
  // atrasar em relação às esferas em 4×/8×. O tamanho do plano é recalculado a cada quadro.
  this.eye=view.eye;this.target=view.target;this.tvDirection=view.direction;
  this.camKey='tv:'+key+':'+view.zone;this.camName=view.name;
  return view.fov;
 }
 render(race,mode,selected,manual,dt,showLabels=true){
  this.track.syncPlatforms?.(race.time,race.balls);
  let gl=this.gl,canvas=this.canvas;
  const graphics=graphicSettings(this.graphics);
  const mobile=window.matchMedia('(max-width: 760px), (pointer: coarse)').matches,requested=graphics.quality==='auto'?(mobile?2:3):qualityNames.indexOf(graphics.quality);
  const targetRatio=Math.min(window.devicePixelRatio||1,this.previewPriority?.8:[.85,1,1.25,1.6,2][requested]);
  this.frameEMA=this.frameEMA===undefined?dt:this.frameEMA*.94+dt*.06;
  if(this.resolutionScale===undefined){this.resolutionScale=1;this.scaleCheck=performance.now()}
  this.drawCount=0;
  const clock=performance.now();
  if(clock-this.scaleCheck>900){
   if(!this.previewPriority)this.resolutionScale=adaptScale(this.resolutionScale,this.frameEMA*1000);
   this.scaleCheck=clock;this.displayFPS=Math.round(1/Math.max(.001,this.frameEMA));
  }
  const level=Math.max(0,requested-(this.resolutionScale<.7?3:this.resolutionScale<.85?2:this.resolutionScale<.96?1:0));
  const ratio=Math.max(.5,Math.min(targetRatio,Math.sqrt([1152000,2073600,3100000,4900000,8300000][requested]/Math.max(1,canvas.clientWidth*canvas.clientHeight)))*this.resolutionScale),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}if(this.labels.width!==w||this.labels.height!==h){this.labels.width=w;this.labels.height=h}let ctx=this.labels.getContext('2d');ctx.clearRect(0,0,w,h);
  const t=this.track,events=mode==='preview'?[]:eventsAt(t,race.time).filter(e=>e.id!=='rainItems'||race.battle);
  const focusBall=race.balls.find(b=>b.id===selected)||race.balls[0];
  const quality=t.obstacleMix?.challenge?.quality,detail=level===0?48:level===1?78:quality==='low'?65:quality==='high'?380:mobile||this.resolutionScale<.85?95:230;
  let useLens=false;
  if(level>=3&&!this.lensFailed&&!this.previewPriority&&mode!=='overview'&&mode!=='preview'&&(graphics.blur||graphics.focus)){
   try{
    if(!this.lens){
     if(!gl.getExtension('WEBGL_depth_texture'))throw Error('Sem textura de profundidade');
     this.lens=new Lens(gl,this.compile);
    }
    useLens=this.lens.begin(w,h);
    if(!useLens)this.lensFailed=true;
   }catch{gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.lensFailed=true}
  }
  gl.viewport(0,0,w,h);const [sky,sun,light]=lighting[graphics.time];
  gl.uniform3fv(this.u.uSun,sun);gl.uniform3fv(this.u.uLight,light);
  gl.uniform1f(this.u.uQuality,level);gl.uniform1f(this.u.uNight,graphics.time==='night'?1:0);
  gl.clearColor(...sky,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  let fov=this.camera(race,mode,selected,manual,dt,w/h);
  const focus=race.balls.find(b=>b.id===this.tvPlan?.ids?.[0])||focusBall;
  const fx={},sources=[],marks=[];
  for(const e of events){
   const s=focus?.s||0,road=focus?trackForBall(t,focus):t;
   const covered=road.tunnelAt(s)&&['rain','wind','snow'].includes(e.id);
   const power=eventPower(e,s,t.length);
   fx[e.id]=covered?0:power;
   const source=e.id==='eruption'?Math.round(s/45)*45:s+4;
   sources.push({...e,power:covered?power*.16:power,pos:road.point(source,0,1)});
  }
  const rain=Math.min(1,fx.rain||0),snow=Math.min(1,fx.snow||0);
  gl.uniform3fv(this.u.uClimate,[rain,snow,0]);
  const shake=(fx.quake||0)*.075;
  const aim=this.target.map((v,i)=>v+shake*Math.sin(race.time*(29+i*7)));
  let range=cameraRange(mode,this.eye,this.target),vp=mul(perspective(fov/180*PI,w/h,range.near,range.far),look(this.eye,aim));
  // Visibility for sound comes from the actual rendered shot, not the director's
  // selected ball alone. Small distant points are intentionally inaudible.
  const audioFrame={serial:race.serial,time:race.time,shot:mode+':'+this.camKey+':'+this.camName,matrix:vp,height:canvas.clientHeight,diameterScale:canvas.clientHeight*RADIUS/Math.tan(fov/180*PI/2),visibleIds:new Set(),rolling:[],weather:sources};
  gl.uniformMatrix4fv(this.u.uVP,false,new Float32Array(vp));gl.uniform3fv(this.u.uEye,this.eye);gl.uniform3fv(this.u.uFog,sky);gl.uniform2f(this.u.uFogRange,range.fogStart*(1-.65*snow),range.fogEnd*(1-.52*snow-.18*rain));const planes=frustumPlanes(vp);
  if(level>0){
   gl.depthMask(false);
   this.draw(this.smallSphere,this.eye,[20,20,20],[1,1,1],0,0,-2);
   gl.depthMask(true);
  }
  gl.uniform1f(this.u.uStatic,1);for(const m of this.static)if((m.x===undefined||Math.hypot(m.x-this.eye[0],m.z-this.eye[2])<range.visibility)&&(!planes||inFrustum(m.bounds,planes)))this.draw(m);gl.uniform1f(this.u.uStatic,0);
  // Static mesh + moving shader phase: one draw per nearby chunk, no moving
  // furniture or allocation per plate. Race/replay clocks also freeze on pause.
  const inView=(center,radius)=>inFrustum({center,half:[radius,radius,radius]},planes);
  const beltPlanes=planes;
  gl.uniform1f(this.u.uBeltStyle,BELT_STYLES[beltStyle(this.beltStyle)].id);
  gl.uniform1f(this.u.uBeltPhase,beltTravel(race.time));
  gl.uniform1f(this.u.uBeltDetail,mobile||this.resolutionScale<.8?.5:1);
  gl.uniform1f(this.u.uStatic,1);
  for(const m of this.beltBuffers)if(Math.hypot(m.x-this.eye[0],m.z-this.eye[2])<range.visibility+46&&inFrustum(m.bounds,beltPlanes))this.draw(m);
  gl.uniform1f(this.u.uBeltStyle,0);
  for(const f of this.forkBuffers){
   const m=f.variants[forkFastSide(f.o,race.time)===1?1:0];
   if(Math.hypot(f.x-this.eye[0],f.z-this.eye[2])<range.visibility+12&&inFrustum(m.bounds,beltPlanes))this.draw(m);
  }
  gl.uniform1f(this.u.uStatic,0);
  for(const z of t.sections||[]){
   if(!inView(t.point(z.s),20))continue;
   const p=t.at(z.s),a=z.phase+race.time*z.rate;
   if(Math.hypot(p.x-this.eye[0],p.z-this.eye[2])>range.visibility+20)continue;
   if(CHAOS_ZONES[z.type]){
    for(let lane=-2;lane<=2;lane++)for(const d of [-6,0,6]){
     const x=lane*p.width/5,[speed,force]=CHAOS_ZONES[z.type][2](x,d/10,a,0);
     this.draw(this.disc,t.point(z.s+d,x+.25*Math.sign(force),.07),[.32,1,.58],speed>15?[.12,1,.65]:speed<9?[1,.15,.08]:[1,.72,.15]);
    }
   }
   if(z.type==='destiny'){
    const colors=[[.09,.94,.43],[.1,.48,1],[1,.8,.08],[1,.15,.12],[.75,.14,.95]];
    for(let i=0;i<5;i++)for(const d of [-5,0,5]){
     const x=(i-2)*t.widthAt(z.s+d)/5;
     this.draw(this.disc,t.point(z.s+d,x,.08),[p.width*.085,1,.7],colors[destinyIndex(z,race.time,i)],0,0,0,.9,upQuat(t.frame(z.s+d,x).up));
    }
   }
   if(z.type==='turntable'){
    this.draw(this.disc,t.point(z.s,0,.07),[3,1,3],z.color,0,0,0,.2,upQuat(t.frame(z.s).up));
    for(let k=0;k<4;k++){
     const angle=z.fast*a+k*PI/2;
     this.draw(this.disc,t.point(z.s+2.35*Math.cos(angle),2.35*Math.sin(angle),.12),[.24,1,.24],[1,.82,.38]);
    }
   }
   if(z.type==='fan'||z.type==='magnet'){
    for(const side of [-1,1]){
     const pos=t.point(z.s,side*(p.width/2+.65),1.18);
     this.draw(this.beam,pos,[.7,1.9,.7],side===1?[.97,.32,.26]:[.2,.52,.94]);
     if(z.type==='fan')for(const k of [0,PI/2])this.draw(this.beam,[pos[0],pos[1]+1,pos[2]],[2.1,.23,.2],[.85,.9,.95],0,0,0,.12,[0,0,Math.sin(3*a+k/2),Math.cos(3*a+k/2)]);
    }
   }
  }
  for(const {z,bounds,kind,near,far} of this.platforms){
   if(!inFrustum(bounds,planes))continue;
   const distance=Math.hypot(...sub(bounds.center,this.eye));
   gl.uniform4fv(this.u.uPlatform,[kind,z.angle||0,z.load||0,z.fast]);
   this.draw(distance>75*this.resolutionScale?far:near);
  }
  gl.uniform4fv(this.u.uPlatform,[0,0,0,0]);
  const pins=[];
  for(const o of this.pieces){
   if(!inView(t.point(o.s),20))continue;
   const posts=obstaclePosts(o,mechanismTime(t,race.time));
   const tint=o.color|| (o.type==='moving'?[1,.31,.93]:o.type==='rotor'?[.98,.45,.08]:o.type==='gate'?[.16,.68,1]:o.type==='bumpers'?[.72,.32,.94]:o.type==='sweeper'?[.98,.22,.19]:[1,.72,.12]);
   for(const beam of obstacleBeams(o,posts)){
    const h=(beam.top+beam.bottom)/2,p=t.point(beam.a.s,beam.a.x,h),q=t.point(beam.b.s,beam.b.x,h),delta=sub(q,p),length=Math.hypot(...delta),dir=norm(delta);
    // Orientação tridimensional da barra, inclusive sobre pista inclinada.
    const raw=[0,-dir[2],dir[1],1+dir[0]],len=Math.hypot(...raw),quat=len>1e-6?raw.map(v=>v/len):[0,1,0,0];
    this.draw(this.beam,p.map((v,i)=>(v+q[i])/2),[length,beam.top-beam.bottom,beam.r*2],tint,0,0,0,.12,quat);
   }
   for(const p of posts){
    if(o.type==='avalanche')this.draw(this.sphere,t.point(p.s,p.x,p.r+p.y),[p.r,p.r,p.r],tint);
    else pins.push(...t.point(p.s,p.x,.018+(p.y||0)),p.r,...tint);
   }
  }
  this.drawPosts(pins);
  if(race.battle){
   for(const c of [...race.battle.capsules,...(race.battle.drops||[])]){
    if(c.readyAt>race.time||c.until!==undefined&&c.until<=race.time||c.empty||race.battle.settings?.reveal===true&&!c.powerId)continue;
    const road=trackForBall(t,c),pos=road.point(c.s,c.x,1.05),a=race.time*1.8+c.id*.17;
    if(Math.hypot(pos[0]-this.eye[0],pos[2]-this.eye[2])>range.visibility)continue;
    if(!inView(pos,3))continue;
    const def=race.battle.settings?.reveal!==false?POWERS[rotatingPowerId(c,race.time,race.battle.discardPool)]:null,tint=def?rgb(def.color):[.10,.83,1];
    this.draw(this.ring,road.point(c.s,c.x,.05),[.75,1,.75],tint,0,0,0,1,upQuat(road.frame(c.s,c.x).up));
    if(c.kind==='discard')this.draw(this.ring,road.point(c.s,c.x,.10),[1.08,1,1.08],tint,0,0,0,.65+.35*Math.sin(race.time*12)**2,upQuat(road.frame(c.s,c.x).up));
    if(def)this.drawPowerGlyph(def.icon,pos,1.4,tint);
    else{this.draw(this.beam,pos,[.85,.85,.85],tint,a,0,0,.7);this.draw(this.sphere,pos,[.29,.29,.29],[.85,1,1],0,0,0,.9)}
   }
   // Portals have visible direction in the world, independent of mystery
   // pickups. The ring is vertical with a glowing direction symbol.
   for(const p of race.battle.portals||[]){
    if(p.spent||p.until<=race.time)continue;
    const road=trackForBall(t,p),pos=road.point(p.s,p.x,1.1),tint=p.direction>0?[.24,1,.72]:[.85,.4,1],frame=road.frame(p.s,p.x);
    if(Math.hypot(pos[0]-this.eye[0],pos[2]-this.eye[2])>range.visibility)continue;
    const angle=Math.atan2(frame.forward[0],frame.forward[2]);
    this.draw(this.ring,pos,[1.3,1,1.3],tint,angle,PI/2,0,1);
    this.draw(this.ring,road.point(p.s,p.x,.08),[1.6,1,1.6],tint,0,0,0,1,upQuat(frame.up));
    this.drawPowerGlyph(p.direction>0?'↠':'↞',pos,1.45,tint);
   }
   if(race.battle.settings?.visual!==false)for(const tr of race.battle.traps||[]){
    if(tr.until<=race.time)continue;
    const size=tr.id==='vortex'||tr.id==='smoke'?2.4:.85;
    const bt=trackForBall(t,tr);this.draw(this.ring,bt.point(tr.s,tr.x,.12),[size,1,size],rgb(POWERS[tr.id].color),0,0,0,.95,upQuat(bt.frame(tr.s,tr.x).up));
    if(tr.id==='smoke'){gl.enable(gl.BLEND);gl.uniform1f(this.u.uOpacity,.35);for(let i=0;i<6;i++){const a=i*TAU/6+race.time*.5,p=bt.point(tr.s+Math.cos(a)*1.4,tr.x+Math.sin(a)*1.1,.5+i*.17);this.draw(this.sphere,p,[.82,.6,.82],[.66,.73,.79],0,0,0,.6)}gl.uniform1f(this.u.uOpacity,1);gl.disable(gl.BLEND)}
   }
   if(race.battle.settings?.visual!==false){
    for(const pr of race.battle.projectiles||[]){
     if(pr.readyAt>race.time)continue;
     const road=trackForBall(t,pr),tint=rgb(POWERS[pr.id]?.color||'#ffffff'),pos=road.point(pr.s,pr.x,.58+pr.h);
     if(Math.hypot(pos[0]-this.eye[0],pos[2]-this.eye[2])>range.visibility)continue;
     // Trail follows the road's curvature and height, not a straight beam
     // cutting across ramps or walls. The core stays bright in every camera.
     for(let i=1;i<=5;i++){
      const d=Math.min(pr.travel,i*.48),at=pr.s-(pr.direction||1)*d/Math.max(.5,road.at(pr.s).metric||1);
      if(pr.routeId!=null&&(at<road.routeGeometry.start+Math.floor(pr.s/t.length)*t.length||at>=road.routeGeometry.end+Math.floor(pr.s/t.length)*t.length))continue;
      const tail=road.point(at,pr.x,.58+pr.h),size=.25-i*.035;
      this.draw(this.sphere,tail,[size,size,size],tint,0,0,0,.95);
     }
     if(pr.id==='twister'){
      for(let i=0;i<5;i++){
       const r=.35+i*.24,angle=race.time*13+i*1.4;
       this.draw(this.ring,[pos[0]+Math.cos(angle)*.15,pos[1]+i*.42,pos[2]+Math.sin(angle)*.15],[r,1,r],tint,angle,0,0,.98);
      }
     }else{
      this.draw(this.sphere,pos,[.39,.39,.39],tint,0,0,0,1);
      this.draw(this.ring,pos,[.62,1,.62],tint,race.time*9,0,0,.98,upQuat(road.frame(pr.s,pr.x).up));
      if(['missile','leaderHunter','triple','steal','rearShock','rivalSwap'].includes(pr.id))this.drawPowerGlyph(POWERS[pr.id].icon,[pos[0],pos[1]+.65,pos[2]],.9,tint);
     }
    }
    for(const fx of race.battle.bursts||[]){
     if(fx.until<=race.time||fx.at>race.time)continue;
     const road=trackForBall(t,fx),p=road.point(fx.s,fx.x,.5+fx.h),k=(race.time-fx.at)/.65,tint=rgb(POWERS[fx.id]?.color||'#fff');
     if(Math.hypot(p[0]-this.eye[0],p[2]-this.eye[2])>range.visibility)continue;
     for(let i=0;i<2;i++){const r=.5+k*(1.8+i*.4);this.draw(this.ring,[p[0],p[1]+i*.35,p[2]],[r,1,r],tint,0,0,0,1,upQuat(road.frame(fx.s,fx.x).up))}
    }
   }
  }
  // Frentes de onda e fissuras ancoradas à pista, com teste de profundidade.
  for(const e of events){
   if(!['quake','tsunami','field','polarity','implosion','boost','whirl'].includes(e.id))continue;
   const color={quake:[.16,.08,.04],tsunami:[.04,.64,1],field:[.52,.28,1],polarity:[1,.25,.35],implosion:[.92,.18,.82],boost:[.16,1,.58],whirl:[.4,.86,1]}[e.id];
   const spacing=detail<100?6:3;
   for(let s=spacing;s<t.length;s+=spacing){
    const p=t.at(s);
    if(p.lift||t.tunnelAt(s)||MEGA.includes(t.sectionAt(s)?.type)||Math.hypot(p.x-this.eye[0],p.z-this.eye[2])>54)continue;
    const k=eventPower(e,s,t.length);
    if(k<.03)continue;
    const a=race.time*3-s*.09,phase=(race.time*1.6+s*.22)%1;
    if(e.id==='tsunami'&&Math.sin(-a)<.45)continue;
    for(const side of [-1,1]){
     const x=side*p.width*.4*(e.id==='polarity'?phase:1-phase);
     const d=e.id==='boost'?phase*spacing:0;
     const lane=e.id==='whirl'?side*2*Math.cos(a):x;
     const crack=e.id==='quake',wave=e.id==='tsunami';
     const lateral=crack?side*p.width*.23:wave?side*p.width*.25:lane;
     const y=t.ramp(s+d,lateral)+.08;
     this.draw(this.disc,t.point(s+d,lateral,y),[wave?p.width*.25:crack?p.width*.24:.32*k,1,wave?.6*k:crack?.09:.38*k],color,-Math.atan2(p.nz,p.nx)+(crack?side*.25:0),0,0,.8,upQuat(t.frame(s,lateral).up));
    }
   }
  }
  const eruption=events.find(e=>e.id==='eruption');
  if(eruption)for(let s=45;s<t.length;s+=45){
   const k=eventPower(eruption,s,t.length),p=t.at(s);
   if(!k||p.lift||t.tunnelAt(s)||MEGA.includes(t.sectionAt(s)?.type)||Math.hypot(p.x-this.eye[0],p.z-this.eye[2])>65)continue;
   for(let j=0;j<7;j++){
    const x=(j-3)*p.width/8,h=k*(1.2+.7*Math.sin(race.time*14+j+s));
    this.draw(this.sphere,t.point(s,x,h/2),[.24,h/2,.24],[1,.22+.08*(j%4),.03],0,0,0,1);
    this.draw(this.sphere,t.point(s,x,h+.55),[.12,.12,.12],[1,.78,.18],0,0,0,1);
   }
  }
  const markers=[];
  for(const original of race.balls){
   let b=finishPose(t,original,race.presentationTime??race.time);
   if(b.status==='waiting'||b.status==='eliminated'||b.status==='finished'&&(b.coastOpacity===0||b.coastOpacity===undefined&&!race.replayPlan?.ids.includes(b.id)&&!(mode==='broadcast'&&this.tvPlan?.kind==='finish'&&this.tvPlan.ids.includes(b.id))))continue;
   const fading=b.coastOpacity!==undefined&&b.coastOpacity<1;if(fading){gl.enable(gl.BLEND);gl.uniform1f(this.u.uOpacity,b.coastOpacity)}
   let bt=trackForBall(t,b),p=bt.at(b.s),pos=ballCenter(t,b),surface=bt.frame(b.s,b.x),tilt=upQuat(surface.up);
   if(!b.fallPos){
    const height=Math.max(0,b.h||0),size=.84+Math.min(.68,height*.14);
    gl.enable(gl.BLEND);gl.depthMask(false);gl.uniform1f(this.u.uOpacity,.68/(1+height));
    this.draw(this.disc,bt.point(b.s,b.x,.055+bt.ramp(b.s,b.x)),[size,1,size*.91],[1,1,1],0,0,-1,0,tilt);
    gl.uniform1f(this.u.uOpacity,1);gl.depthMask(true);gl.disable(gl.BLEND);
   }
   gl.uniform1f(this.u.uFinish,graphics.finish==='mixed'?(b.id-1)%4:['glass','metal','plastic','ceramic'].indexOf(graphics.finish));
   const stops=b.extra||[];
   gl.uniform1f(this.u.uStops,stops.length);
   gl.uniform3fv(this.u.uSecond,rgb(stops[0]||b.color));
   gl.uniform3fv(this.u.uThird,rgb(stops[1]||b.color));
   gl.uniform3fv(this.u.uFourth,rgb(stops[2]||b.color));
   const phantom=race.battle?.settings?.visual!==false&&b.battle?.effects?.phantomSpeed?.until>race.time&&b.status==='active';
   if(phantom){gl.enable(gl.BLEND);gl.uniform1f(this.u.uOpacity,.45+.12*Math.sin(race.time*13))}
   const diameter=h*RADIUS/(Math.tan(fov*PI/360)*Math.max(1,Math.hypot(...sub(pos,this.eye))));
   this.draw(diameter<[60,42,30,23,18][level]?this.smallSphere:this.sphere,pos,[RADIUS,RADIUS,RADIUS],rgb(b.color),0,0,1,0,b.q);
   if(phantom){gl.uniform1f(this.u.uOpacity,1);gl.disable(gl.BLEND);
    for(let i=1;i<=4;i++){
     const trail=bt.point(b.s-i*.7,b.x,RADIUS+(b.h||0)),size=RADIUS*(.78-i*.13);
     if(b.routeId!=null&&b.s-i*.7<bt.routeGeometry.start+Math.floor(b.s/t.length)*t.length)continue;
     this.draw(this.sphere,trail,[size,size,size],[.25,1,.84],0,0,0,.95);
    }
   }
   if(fading){gl.uniform1f(this.u.uOpacity,1);gl.disable(gl.BLEND)}
   // Be conservative around covered tunnels: an exterior shot cannot hear a
   // contact behind the roof, even when it projects within screen bounds.
   const onScreen=soundPointVisible(pos,audioFrame,5);
   const nearby=(b.status==='active'||b.coastOpacity>0&&b.v>.15)&&!b.air&&!b.fallPos&&Math.hypot(...sub(pos,this.eye))<48;
   if(onScreen&&!b.air&&!bt.tunnelAt(b.s)&&(rain||snow)){
    const v=transform(vp,pos),size=h*RADIUS/(2*v[3]*Math.tan(fov*PI/360));
    if(v[3]>0&&size>3)marks.push({x:w*(1+v[0]/v[3])/2,y:h*(1-v[1]/v[3])/2,size,wet:Math.min(1,Math.abs(b.v)/9)*(rain+snow)});
   }
   if(onScreen||nearby){
    const tunnel=bt.tunnelAt(b.s),center=bt.point(b.s,0,0),rel=sub(this.eye,center);
    const inside=!tunnel||(Math.abs(dot(rel,surface.side))<=p.width/2+.3&&dot(rel,surface.up)>=-.2&&dot(rel,surface.up)<5&&Math.abs(dot(rel,surface.forward))<35);
    if(onScreen&&inside)audioFrame.visibleIds.add(b.id);
    if(nearby)audioFrame.rolling.push({id:b.id,position:pos,speed:Math.hypot(b.v||0,b.vx||0),covered:!inside});
   }
   if(race.battle?.settings?.visual!==false&&b.battle&&b.status==='active'){
    const entries=Object.entries(b.battle.effects).filter(([,e])=>e.until>race.time);
    for(const [i,[key]] of entries.slice(0,3).entries()){
     const tint=rgb(POWERS[key]?.color||'#fffefe'),radius=.83+i*.12+.05*Math.sin(race.time*9);
     this.draw(this.ring,[pos[0],pos[1]-.15+i*.25,pos[2]],[radius,1,radius],tint,0,0,0,.95,tilt);
    }
   }
   if(showLabels&&!fading&&mode!=='onboard'&&(b.id===selected||mode==='overview'||mode==='broadcast'||mode==='replay')){
    let v=transform(vp,[pos[0],pos[1]+1.1,pos[2]]);if(v[3]<=0)continue;let x=(v[0]/v[3]+1)*w/2,y=(1-v[1]/v[3])*h/2;if(x<0||x>w||y<0||y>h)continue;
    const focus=['broadcast','replay'].includes(mode)?this.tvPlan?.ids.includes(b.id):b.id===selected;
    let r=(focus?13:9)*ratio;markers.push({x,y,r,id:b.id,selected:focus});
   }
  }
  if(useLens){
   const focal=graphics.focus?Math.hypot(...sub(this.eye,focus?ballCenter(t,focus):this.target)):range.far;
   const speed=graphics.blur&&['onboard','chase','cinema'].includes(mode)?clamp(((focus?.v||0)-8)/17,0,1)*.038:0;
   this.lens.show(this,range,focal,speed);
  }
  // Em tomadas distantes, números se ocultam quando não há espaço. A esfera selecionada tem prioridade.
  const visible=[];markers.sort((a,b)=>Number(b.selected)-Number(a.selected)||a.id-b.id);
  for(const m of markers){if(visible.some(q=>Math.hypot(q.x-m.x,q.y-m.y)<q.r+m.r+3*ratio))continue;visible.push(m);ctx.fillStyle=m.selected?'#f8fbff':'#0b1423da';ctx.beginPath();ctx.arc(m.x,m.y,m.r,0,TAU);ctx.fill();ctx.font='700 '+Math.round((m.selected?12:10)*ratio)+'px system-ui';ctx.fillStyle=m.selected?'#0b1423':'#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(m.id,m.x,m.y+.5)}
  if(fx.blackout&&focus&&trackForBall(t,focus).tunnelAt(focus.s)){
   ctx.fillStyle='rgba(2,7,23,'+.6*fx.blackout+')';ctx.fillRect(0,0,w,h);
  }
  if(events.length)atmosphere(ctx,w,h,ratio,events,fx,race.time,detail,marks);
  if(this.monitor){
   ctx.save();ctx.textAlign='right';ctx.font=Math.round(11*ratio)+'px monospace';
   ctx.fillStyle='#07111fcc';ctx.fillRect(w-196*ratio,h-31*ratio,186*ratio,20*ratio);
   ctx.fillStyle='#93ffcf';ctx.fillText((this.displayFPS||'…')+' FPS · '+w+'×'+h+' · '+this.drawCount,w-16*ratio,h-17*ratio);ctx.restore();
  }
  this.audioFrame=audioFrame;
  return this.camName;
 }
}
