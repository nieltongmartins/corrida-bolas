// Validação da câmera de chegada e placar temporário na transmissão normal.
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


 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.waitForFunction(()=>document.querySelector('#scene').width>200);
 assert.equal(await page.locator('#renderError').isVisible(),false);
 await page.locator('#trackSelect').selectOption('serra');
 await page.locator('#driverCount').selectOption('4');
 await page.locator('#laps').fill('1');await page.locator('#laps').dispatchEvent('change');
 await page.locator('#graphicsMode').selectOption('auto');
 await page.locator('[data-mode=broadcast]').click();
 await page.evaluate(async revision=>{
  const {Race,finishPose}=await import('./physics.js?v='+revision),{Renderer}=await import('./renderer.js?v='+revision);
  const step=Race.prototype.step,render=Renderer.prototype.render;
  // Only the test controls the approach: the production sensor, finish state,
  // rendering, clocks, camera and panel still execute their original code.
  Race.prototype.step=function(dt=1/120){
   if(this.state!=='running'||this.mode!=='race')return step.call(this,dt);
   const length=this.track.length,n=this.track.sensorCount;
   if(!this.__approach){this.__approach=true;this.balls.forEach((b,i)=>Object.assign(b,{status:'active',s:length-24*(i+1),x:(i%2?1:-1),v:12,vx:0,nextSensor:n,lapStart:0,progressMark:length-24*(i+1)}))}
   this.time+=dt;
   for(const b of this.balls)if(b.status==='active'){const old=b.s;b.s+=b.v*dt;this.recordCrossings(b,old,dt)}
   this.processRaceRules();
   if(this.balls.every(b=>b.status==='finished'))this.state='finished';
  };
  Renderer.prototype.render=function(r,...args){
   const result=render.call(this,r,...args);
   if(r.mode==='race'&&!r.replayPlan){
    const first=r.balls.find(b=>b.status==='finished');
    if(first){const pose=finishPose(this.track,first,r.presentationTime??r.time);
     if(pose.s>first.s+.35&&pose.coastOpacity>0&&this.audioFrame.visibleIds.has(first.id))window.__runoutSeen=true;
    }
    window.__finishGL=this.gl.getError();
   }
   return result;
  };
 },release.revision);
 await page.locator('#startRace').click();
 const board=page.locator('#regularPassages'),rows=board.locator('.passage-row');
 await board.waitFor({state:'visible',timeout:30000});
 assert.match(await page.locator('#regularPassageTitle').textContent(),/CHEGADA/);
 await page.waitForFunction(()=>document.querySelectorAll('#regularPassageRows .passage-row').length>=2,null,{timeout:22000});
 assert.match(await rows.nth(1).locator('b').textContent(),/^\+\d+\.\d{3} s$/);
 await page.waitForFunction(()=>window.__runoutSeen===true,null,{timeout:15000});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const stage=await page.locator('#stage').boundingBox(),rect=await board.boundingBox();assert(rect.width<stage.width*.48&&rect.height<stage.height*.65);
 await mkdir('screenshots',{recursive:true});await page.locator('#stage').screenshot({path:'screenshots/normal-tv-arrivals-mobile.png'});
 await page.waitForFunction(()=>document.querySelectorAll('#regularPassageRows .passage-row').length===4,null,{timeout:30000});
 assert.equal(await page.locator('#regularPassageCount').textContent(),'4/4');
 await board.waitFor({state:'hidden',timeout:12000});
 assert.equal(await page.evaluate(()=>window.__finishGL),0);
 assert.deepEqual(errors,[]);
 console.log('Chegada: todos os sensores, diferenças reais, esfera em movimento após chegada, placar discreto e ocultação automática.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
