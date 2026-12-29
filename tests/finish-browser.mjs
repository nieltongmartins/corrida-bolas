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
 // Replay behavior is covered separately; keep this test on live shots.
 await page.addInitScript(()=>localStorage.setItem('arena-marble-racing-v1',JSON.stringify({replays:false})));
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
   if(window.__holdPassages)return;
   const length=this.track.length,n=this.track.sensorCount;
   if(!this.__approach){this.__approach=true;this.balls.forEach((b,i)=>Object.assign(b,{status:'active',s:length-24*(i+1),x:(i%2?1:-1),v:12,vx:0,nextSensor:n,lapStart:0,progressMark:length-24*(i+1)}))}
   this.time+=dt;
   for(const b of this.balls)if(b.status==='active'){const old=b.s;b.s+=b.v*dt;this.recordCrossings(b,old,dt)}
   this.processRaceRules();
   if(this.finishOrder.length===2&&!window.__didHoldPassages){window.__didHoldPassages=true;window.__holdPassages=true}
   if(this.balls.every(b=>b.status==='finished'))this.state='finished';
  };
  Renderer.prototype.render=function(r,...args){
   const result=render.call(this,r,...args);
   if(r.mode==='race'&&!r.replayPlan){
    const first=r.balls.find(b=>b.status==='finished');
    if(first){const pose=finishPose(this.track,first,r.presentationTime??r.time);
     if(pose.s>first.s+.35&&pose.coastOpacity>0&&this.audioFrame.visibleIds.has(first.id))window.__runoutSeen=true;
    }
    window.__finishGL=this.gl.getError();window.__liveCameraMode=args[0];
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
 // Freeze only the test approach while changing real camera controls. The
 // editorial clock is not frozen or restarted, so the same active panel must
 // survive each switch (and remain temporarily hidden in clean mode).
 const shots=await page.evaluate(async()=>{
  window.__holdPassages=true;
  const board=document.querySelector('#regularPassages'),ticker=document.querySelector('#finishTicker');
  const rows=()=>Array.from(document.querySelectorAll('#regularPassageRows .passage-row'),r=>[r.dataset.driver,r.textContent]);
  const before=JSON.stringify(rows()),out=[];
  const settle=async(mode)=>{
   const end=performance.now()+1100;
   while(window.__liveCameraMode!==mode&&performance.now()<end)await new Promise(r=>requestAnimationFrame(r));
   await new Promise(r=>setTimeout(r,240));
  };
  for(const mode of ['overview','fixed','onboard','chase','broadcast','cinema']){
   document.querySelector('[data-mode='+mode+']').click();await settle(mode);
   out.push({mode,actual:window.__liveCameraMode,visible:!board.hidden,same:JSON.stringify(rows())===before,unique:ticker.hidden});
  }
  const graphics=document.querySelector('#graphicsMode');
  graphics.value='clean';graphics.dispatchEvent(new Event('change'));const clean=board.hidden;
  graphics.value='auto';graphics.dispatchEvent(new Event('change'));const restored=!board.hidden&&JSON.stringify(rows())===before;
  window.__holdPassages=false;
  return {out,clean,restored};
 });
 for(const shot of shots.out){
  assert.equal(shot.actual,shot.mode,shot.mode);
  assert(shot.visible&&shot.same&&shot.unique,JSON.stringify(shot));
 }
 assert(shots.clean&&shots.restored);
 await page.waitForFunction(()=>document.querySelectorAll('#regularPassageRows .passage-row').length===4,null,{timeout:30000});
 assert.equal(await page.locator('#regularPassageCount').textContent(),'4/4');
 await board.waitFor({state:'hidden',timeout:12000});
 // A later camera change must not bring an expired classification back.
 await page.evaluate(()=>document.querySelector('[data-mode=overview]').click());
 await page.waitForTimeout(300);
 assert.equal(await board.isVisible(),false);assert.equal(await page.locator('#finishTicker').isVisible(),false);
 assert.equal(await page.evaluate(()=>window.__finishGL),0);
 assert.deepEqual(errors,[]);
 console.log('Chegada: todos os sensores, diferenças reais, esfera em movimento após chegada, placar discreto nas seis câmeras, tela limpa e ocultação automática.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
