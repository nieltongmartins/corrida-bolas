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
 await page.locator('#driverCount').selectOption('6');assert.equal(await page.locator('#leaderboard tr').count(),6);
 assert.equal(await page.locator('#selectedDriver option').count(),6);
 await page.locator('#settingsBtn').click();assert.equal(await page.locator('#driverConfig tr:visible').count(),6);
 const originalColor=await page.locator('#driverConfig tr').first().locator('input[type=color]').inputValue();
 await page.locator('#randomizeBtn').click();assert.notEqual(await page.locator('#driverConfig tr').first().locator('input[type=color]').inputValue(),originalColor);
 await page.locator('#driverConfig tr').first().locator('input[type=text]').fill('Piloto X');
 await page.locator('#qualLaps').fill('1');await page.locator('#settingsForm button[type=submit]').click();
 await page.locator('#startRace').click();await page.locator('#speed').selectOption('8');
 await page.waitForFunction(()=>document.querySelector('#statusText').textContent==='EM PROVA',{},{timeout:20000});
 assert.equal(await page.locator('.timing-panel').isVisible(),false);
 await page.locator('#tvGraphic').waitFor({state:'visible',timeout:20000});await page.screenshot({path:'screenshots/tv-overlay.png'});
 await page.locator('#tvGraphic').waitFor({state:'hidden',timeout:20000});
 for(let mode of ['broadcast','fixed','onboard','chase','cinema','overview']){await page.locator('[data-mode='+mode+']').click();await page.waitForTimeout(250);assert(await page.locator('#cameraCaption').textContent());}
 await page.locator('[data-mode=onboard]').click();await page.locator('#graphicsMode').selectOption('clean');await page.waitForTimeout(350);assert.equal(await page.locator('#tvGraphic').isVisible(),false);await page.screenshot({path:'screenshots/onboard.png'});
 await page.locator('#graphicsMode').selectOption('panel');assert.equal(await page.locator('.timing-panel').isVisible(),true);
 await page.locator('#pauseBtn').click();let clock=await page.locator('#clock').textContent();await page.waitForTimeout(400);assert.equal(await page.locator('#clock').textContent(),clock);
 await page.locator('#resetBtn').click();await page.locator('#trackSelect').selectOption('canyon');await page.locator('[data-mode=overview]').click();
 await page.reload();await page.waitForFunction(()=>document.querySelector('#selectedName').textContent.includes('Piloto X'));
 assert.equal(await page.locator('#trackName').textContent(),'Cânion Rubro');assert.equal(await page.locator('#driverCount').inputValue(),'6');assert.equal(await page.locator('#leaderboard tr').count(),6);
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'screenshots/mobile.png',fullPage:true});
 // Uma classificação solo deve passar automaticamente para a corrida, sem ação do operador.
 await page.locator('#driverCount').selectOption('1');await page.locator('#laps').fill('1');await page.locator('#laps').dispatchEvent('change');await page.locator('#graphicsMode').selectOption('auto');
 await page.locator('#speed').selectOption('8');await page.locator('#startQual').click();
 await page.waitForFunction(()=>document.querySelector('#statusText').textContent==='GRID DEFINIDO',{},{timeout:120000});
 assert.equal(await page.locator('#tvGraphic').isVisible(),true);
 await page.waitForFunction(()=>document.querySelector('#sessionText').textContent==='CORRIDA',{},{timeout:30000});
 assert.deepEqual(errors,[]);console.log('OK: WebGL, 6 câmeras, gráficos temporários, 1–22 esferas, aleatoriedade, sessão automática, pausa, persistência e layout móvel');
}finally{await browser?.close();server.close()}
