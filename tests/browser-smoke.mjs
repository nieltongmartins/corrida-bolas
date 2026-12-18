// Teste de integração executado no Chromium do GitHub Actions.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(), mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return}const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+'/')){res.writeHead(403);res.end();return}res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>document.querySelector('#scene').width>300);
 assert.equal(await page.locator('#renderError').isVisible(),false);
 assert.equal(await page.locator('#leaderboard tr').count(),22);
 await mkdir('screenshots',{recursive:true});await page.screenshot({path:'screenshots/desktop.png'});
 await page.locator('#startRace').click();await page.locator('#speed').selectOption('8');
 await page.waitForFunction(()=>document.querySelector('#statusText').textContent==='EM PROVA',{},{timeout:20000});
 for(let mode of ['broadcast','fixed','onboard','chase','cinema','overview']){await page.locator('[data-mode='+mode+']').click();await page.waitForTimeout(250);assert(await page.locator('#cameraCaption').textContent());}
 await page.locator('[data-mode=onboard]').click();await page.waitForTimeout(350);await page.screenshot({path:'screenshots/onboard.png'});
 await page.locator('#pauseBtn').click();let clock=await page.locator('#clock').textContent();await page.waitForTimeout(400);assert.equal(await page.locator('#clock').textContent(),clock);
 await page.locator('#resetBtn').click();await page.locator('#trackSelect').selectOption('canyon');await page.locator('[data-mode=overview]').click();
 await page.locator('#settingsBtn').click();await page.locator('#driverConfig tr').first().locator('input[type=text]').fill('Piloto X');await page.locator('#settingsForm button[type=submit]').click();
 await page.reload();await page.waitForFunction(()=>document.querySelector('#selectedName').textContent.includes('Piloto X'));
 assert.equal(await page.locator('#trackName').textContent(),'Cânion Rubro');
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'screenshots/mobile.png',fullPage:true});assert.deepEqual(errors,[]);console.log('OK: WebGL, seis câmeras, pausa, persistência e layout móvel');
}finally{await browser?.close();server.close()}
