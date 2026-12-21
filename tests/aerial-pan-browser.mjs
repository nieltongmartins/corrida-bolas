// Integração do gesto real (mouse e touchscreen) e dos controles em tela cheia.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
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
 const errors=[];
 async function start(options){
  const page=await browser.newPage(options);page.on('pageerror',e=>errors.push(e.message));await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#scene').width>300);
  assert.equal(await page.locator('#renderError').isVisible(),false);
  // Instrumentação somente no teste: captura os dados da câmera renderizada.
  await page.evaluate(async revision=>{
   const {Renderer}=await import('./renderer.js?v='+revision),camera=Renderer.prototype.camera;
   Renderer.prototype.camera=function(...args){
    const fov=camera.apply(this,args);
    window.__aerialCamera={mode:args[1],eye:[...this.eye],target:[...this.target],pan:[...this.aerialPan],zoom:this.aerialZoom,fov};
    return fov;
   };
  },release.revision);
  await page.locator('[data-mode=overview]').click();
  await page.waitForFunction(()=>window.__aerialCamera?.mode==='overview');
  await page.waitForFunction(()=>document.querySelector('#scene').classList.contains('aerial-draggable'));
  return page;
 }
 const snapshot=page=>page.evaluate(()=>window.__aerialCamera);
 const moved=page=>page.waitForFunction(()=>window.__aerialCamera?.pan.some(v=>Math.abs(v)>1e-6));
 const centered=page=>page.waitForFunction(()=>window.__aerialCamera?.pan.every(v=>v===0));
 const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
 function invariants(before,after){
  assert.equal(after.zoom,before.zoom);assert.equal(after.fov,before.fov);
  near(after.eye[1],before.eye[1]);near(after.target[1],before.target[1]);
  for(let i=0;i<3;i++)near(after.eye[i]-after.target[i],before.eye[i]-before.target[i]);
 }
 const desktop=await start({viewport:{width:1440,height:960}});
 const before=await snapshot(desktop);
 await desktop.getByRole('button',{name:'Mover câmera para a direita'}).click();await moved(desktop);
 const afterArrow=await snapshot(desktop);invariants(before,afterArrow);
 await desktop.getByRole('button',{name:'Mover câmera para a esquerda'}).click();await centered(desktop);
 await desktop.getByRole('button',{name:'Mover câmera para frente'}).click();await moved(desktop);invariants(before,await snapshot(desktop));
 await desktop.getByRole('button',{name:'Mover câmera para trás'}).click();await centered(desktop);
 await desktop.locator('#scene').scrollIntoViewIfNeeded();
 const d=await desktop.locator('#scene').boundingBox();
 await desktop.mouse.move(d.x+d.width*.5,d.y+d.height*.5);await desktop.mouse.down();await desktop.mouse.move(d.x+d.width*.65,d.y+d.height*.6,{steps:5});await desktop.mouse.up();
 await moved(desktop);invariants(before,await snapshot(desktop));
 await desktop.locator('#aerialRecenter').click();await centered(desktop);invariants(before,await snapshot(desktop));
 await desktop.locator('#aerialZoomIn').click();await desktop.waitForFunction(()=>window.__aerialCamera.zoom===1.2);
 await desktop.getByRole('button',{name:'Mover câmera para a direita'}).click();await moved(desktop);
 await desktop.locator('[data-mode=chase]').click();await desktop.waitForFunction(()=>window.__aerialCamera.mode==='chase');await centered(desktop);
 assert.equal(await desktop.locator('#aerialControls').isVisible(),false);assert.equal(await desktop.locator('#scene').evaluate(el=>getComputedStyle(el).touchAction),'auto');
 await desktop.locator('[data-mode=overview]').click();await desktop.waitForFunction(()=>window.__aerialCamera.mode==='overview');await centered(desktop);assert.equal((await snapshot(desktop)).zoom,1.2);
 await desktop.close();

 const mobile=await start({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const session=await mobile.context().newCDPSession(mobile);
 await mobile.locator('#scene').scrollIntoViewIfNeeded();
 const rect=await mobile.locator('#scene').boundingBox(),x=Math.round(rect.x+rect.width*.5),y=Math.round(rect.y+rect.height*.5);
 const initial=await snapshot(mobile),scroll=await mobile.evaluate(()=>window.scrollY);
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 for(let i=1;i<=5;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+10*i,y:y+6*i,id:1}]});
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await moved(mobile);invariants(initial,await snapshot(mobile));near(await mobile.evaluate(()=>window.scrollY),scroll);
 await mobile.locator('#aerialRecenter').tap();await centered(mobile);
 await mobile.locator('#aerialDragToggle').tap();assert.equal(await mobile.locator('#scene').evaluate(el=>getComputedStyle(el).touchAction),'auto');
 await mobile.locator('#aerialDragToggle').tap();assert.equal(await mobile.locator('#scene').evaluate(el=>getComputedStyle(el).touchAction),'none');
 await mobile.locator('#fullscreenBtn').tap();await mobile.locator('#screenExit').waitFor({state:'visible'});
 assert(await mobile.locator('#aerialMove').isVisible());assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mobile.getByRole('button',{name:'Mover câmera para frente'}).tap();await moved(mobile);
 await mobile.locator('#aerialFit').tap();await centered(mobile);assert.equal(await mobile.locator('#aerialZoom').inputValue(),'0.1');
 await mobile.setViewportSize({width:844,height:390});assert(await mobile.locator('#aerialMove').isVisible());assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mobile.close();
 assert.deepEqual(errors,[]);
 console.log('Câmera aérea: mouse, toque, setas, recentralização, troca de modo e tela cheia aprovados.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
