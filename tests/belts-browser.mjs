// WebGL real: quatro superfícies, animação pelo relógio da simulação e preferências.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));
  if(!path.startsWith(root+'/')){res.writeHead(403).end();return}
  res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const release=JSON.parse(await readFile('release.json','utf8')),url='http://127.0.0.1:'+server.address().port;

 const page=await browser.newPage({viewport:{width:1200,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.waitForFunction(()=>document.querySelector('#scene').width>300);
 assert.equal(await page.locator('#renderError').isVisible(),false);
 await page.locator('#settingsBtn').click();
 assert.deepEqual(await page.locator('#beltStyle option').evaluateAll(options=>options.map(o=>o.value)),['rubber','metal','rollers','sport','random']);
 await page.locator('#beltStyle').selectOption('sport');
 assert.equal(await page.locator('#beltPreview').getAttribute('data-style'),'sport');
 await page.locator('summary').filter({hasText:'Estúdio de áudio'}).click();
 await page.locator('#audio-beltEnabled').uncheck();
 await page.locator('#audio-belt').fill('37');
 await page.getByRole('button',{name:'Salvar configurações'}).click();
 await page.reload();
 await page.locator('#settingsBtn').click();
 assert.equal(await page.locator('#beltStyle').inputValue(),'sport');
 assert.equal(await page.locator('#audio-beltEnabled').isChecked(),false);
 assert.equal(await page.locator('#audio-belt').inputValue(),'37');
 await page.locator('#closeSettings').click();
 const result=await page.evaluate(async revision=>{
  const {Renderer}=await import('./renderer.js?v='+revision),{TRACKS,makeTrack,Race,defaultDrivers}=await import('./physics.js?v='+revision),{BELT_STYLES,beltZones}=await import('./belts.js?v='+revision);
  const canvas=document.createElement('canvas'),labels=document.createElement('canvas');
  canvas.style.cssText='width:640px;height:420px;display:block';document.body.append(canvas);
  const t=makeTrack(TRACKS[0],2026,0,true),race=new Race(t,defaultDrivers(),{driverCount:1}),r=new Renderer(canvas,labels,{program:true});
  r.setTrack(t);
  const [a,b]=beltZones(t).reduce((best,q)=>q[1]-q[0]>best[1]-best[0]?q:best),mid=(a+b)/2;
  r.camera=function(){this.eye=t.point(mid-8,4,6);this.target=t.point(mid+4,0,.1);this.camKey='belt-test';this.camName='Esteira';return 48};
  const buffers=r.beltBuffers.map(m=>m.b),images={},hashes={},motion={};
  let draws=0,baseDraw=r.draw;r.draw=function(m,...args){if(buffers.includes(m.b))draws++;return baseDraw.call(this,m,...args)};
  const shot=()=>{draws=0;r.render(race,'chase',1,-1,1/60,false);const gl=r.gl,pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let hash=2166136261;for(const value of pixels)hash=Math.imul(hash^value,16777619);return {hash,error:gl.getError(),draws}};
  for(const style of Object.keys(BELT_STYLES)){
   r.beltStyle=style;race.time=0;hashes[style]=shot();images[style]=canvas.toDataURL('image/png');
   const same=shot();if(same.hash!==hashes[style].hash)throw Error('A esteira se moveu sem mudança do relógio: '+style);
   race.time=.13;motion[style]=shot();
  }
  const reused=r.beltBuffers.every((m,i)=>m.b===buffers[i]);r.dispose();canvas.remove();
  return {hashes,motion,reused,images,bufferCount:buffers.length};
 },release.revision);
 assert(result.reused&&result.bufferCount>0);
 assert.equal(new Set(Object.values(result.hashes).map(s=>s.hash)).size,4,'Quatro materiais visualmente distintos');
 for(const [style,s] of Object.entries(result.hashes)){
  assert.equal(s.error,0,style);assert.equal(result.motion[style].error,0,style);
  assert(s.draws>0&&s.draws<=result.bufferCount,style);
  assert.notEqual(s.hash,result.motion[style].hash,'Animação '+style);
 }
 await mkdir('screenshots',{recursive:true});
 for(const [style,uri] of Object.entries(result.images))await writeFile('screenshots/belt-'+style+'.png',Buffer.from(uri.split(',')[1],'base64'));
 // Bifurcações também usam o relógio da cena e buffers pré-construídos.
 const forks=await page.evaluate(async revision=>{
  const {Renderer}=await import('./renderer.js?v='+revision),{TRACKS,makeTrack,Race,defaultDrivers,forkFastSide}=await import('./physics.js?v='+revision);
  const canvas=document.createElement('canvas'),labels=document.createElement('canvas');
  canvas.style.cssText='width:640px;height:420px;display:block';document.body.append(canvas);
  const t=makeTrack(TRACKS[1],2026,25,true,'arcade',{mode:'custom',counts:{fork:25}}),race=new Race(t,defaultDrivers(),{driverCount:1}),r=new Renderer(canvas,labels,{program:true});
  r.setTrack(t);
  const f=r.forkBuffers[0],o=f.o,initial=forkFastSide(o,0);
  let after=4;while(forkFastSide(o,after)===initial&&after<11)after+=.01;
  r.camera=function(){this.eye=t.point(o.s-9,3,7);this.target=t.point(o.s,0,.1);this.camKey='fork-test';this.camName='Bifurcação';return 55};
  let drawn=[],baseDraw=r.draw;r.draw=function(m,...args){const index=f.variants.indexOf(m);if(index>=0)drawn.push(index);return baseDraw.call(this,m,...args)};
  const capture=time=>{
   race.time=time;drawn=[];r.render(race,'chase',1,-1,1/60,false);
   const gl=r.gl,pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let hash=2166136261;for(const value of pixels)hash=Math.imul(hash^value,16777619);
   return {drawn:drawn.slice(),hash,error:gl.getError()};
  };
  const first=capture(0),changed=capture(after),replay=capture(0);
  const reused=r.forkBuffers[0]===f;r.dispose();canvas.remove();
  return {first,changed,replay,reused,expected:initial===1?1:0};
 },release.revision);
 assert.deepEqual(forks.first.drawn,[forks.expected]);
 assert.deepEqual(forks.changed.drawn,[1-forks.expected]);
 assert.deepEqual(forks.replay.drawn,forks.first.drawn);
 assert.notEqual(forks.first.hash,forks.changed.hash);
 assert.equal(forks.replay.hash,forks.first.hash);
 assert(forks.reused);
 assert.equal(forks.first.error+forks.changed.error+forks.replay.error,0);
 assert.deepEqual(errors,[]);
 console.log('Esteiras: seleção persistente, quatro materiais WebGL, animação, pausa e reutilização de buffers aprovados.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
