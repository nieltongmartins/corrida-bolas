// Chromium verifies the mobile catalog and the physical/rendered bank of every oval.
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
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>document.querySelector('#scene').width>200);
 await page.locator('#trackCatalogBtn').click();
 await page.locator('#catalogTabs button[data-group=oval]').click();
 assert.equal(await page.locator('#catalogGroups .catalog-card').count(),3);
 await mkdir('screenshots',{recursive:true});
 await page.locator('#trackCatalog').screenshot({path:'screenshots/speedways-catalog.png'});
 for(const id of ['oval-sprint','oval-thunder','oval-hyper']){
  await page.locator('#catalogGroups .catalog-card[data-track='+id+']').click();
  assert.equal(await page.locator('#trackSelect').inputValue(),id);
  assert.equal(await page.locator('#obstacles').inputValue(),'0');
  assert.match(await page.locator('#courseInfo').textContent(),/2 rampas longas/);
  assert.equal(await page.locator('#renderError').isVisible(),false);
  await page.locator('#trackCatalogBtn').click();await page.locator('#catalogTabs button[data-group=oval]').click();
 }
 await page.locator('#closeTrackCatalog').click();
 await page.reload();assert.equal(await page.locator('#trackSelect').inputValue(),'oval-hyper');
 const shots=await page.evaluate(async revision=>{
  const {Renderer}=await import('./renderer.js?v='+revision),{SPEEDWAYS}=await import('./circuits.js?v='+revision),{makeTrack,Race,defaultDrivers}=await import('./physics.js?v='+revision);
  const canvas=document.createElement('canvas'),labels=document.createElement('canvas');
  canvas.style.cssText='width:620px;height:420px;display:block';document.body.append(canvas);
  const renderer=new Renderer(canvas,labels,{program:true}),out=[];
  for(const c of SPEEDWAYS){
   const t=makeTrack(c,2026,0,true),race=new Race(t,defaultDrivers(),{driverCount:1}),b=race.balls[0];
   const p=t.samples.find(p=>p.boost>.99&&p.bank>.95*Math.tan(c.speedway.bankDegrees*Math.PI/180));
   Object.assign(b,{status:'active',s:p.s+30,x:-.9,v:15});renderer.setTrack(t);
   renderer.camera=function(){this.eye=t.point(b.s-12,-t.widthAt(b.s)*.8,10);this.target=t.point(b.s+10,0,.1);this.camName='Oval';this.camKey='test';return 52};
   renderer.render(race,'chase',1,-1,1/60,false);
   const gl=renderer.gl,pixels=new Uint8Array(canvas.width*canvas.height*4);
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let teal=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i+1]>pixels[i]*1.8&&pixels[i+2]>pixels[i]*1.5&&pixels[i+1]>pixels[i+2]*1.03)teal++;
   out.push({id:c.id,error:gl.getError(),teal,uri:canvas.toDataURL('image/png')});
  }
  renderer.dispose();canvas.remove();return out;
 },release.revision);
 for(const shot of shots){
  assert.equal(shot.error,0,shot.id);assert(shot.teal>100,shot.id+' has a visible teal speed ramp');
  await writeFile('screenshots/'+shot.id+'.png',Buffer.from(shot.uri.split(',')[1],'base64'));
 }
 assert.deepEqual(errors,[]);
 console.log('Ovais: seleção móvel/persistência, peralte e setores aceleradores WebGL aprovados.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
