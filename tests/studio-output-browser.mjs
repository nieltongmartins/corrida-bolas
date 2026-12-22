import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/favicon.ico'){res.writeHead(204).end();return}const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+'/')){res.writeHead(403).end();return}res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const host=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];host.on('pageerror',e=>errors.push(e.message));await host.goto('http://127.0.0.1:'+server.address().port);
 await host.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 await host.locator('#driverCount').selectOption('4');await host.locator('#studioBtn').click();
 assert.equal(await host.locator('#studioPairingQR').isVisible(),false);
 const [tv]=await Promise.all([host.waitForEvent('popup'),host.locator('#studioOpen').click()]);tv.on('pageerror',e=>errors.push(e.message));await tv.setViewportSize({width:560,height:900});
 await tv.locator('#hud').waitFor({state:'visible',timeout:20000});
 assert.equal(await tv.locator('#hud').getAttribute('data-model'),'B');assert.equal(await tv.locator('button').count(),0);assert.equal(await tv.locator('#studioPairingQR').count(),0);
 await host.locator('#studio-format').selectOption('16:9');await tv.waitForFunction(()=>document.querySelector('#hud').dataset.model==='D');
 await host.locator('#studio-clean').check();await tv.locator('#hud').waitFor({state:'hidden'});await host.locator('#studio-clean').uncheck();
 await host.locator('#studioClose').click();await host.locator('[data-mode="chase"]').click();await host.locator('#picks button').nth(1).click();await tv.waitForFunction(()=>document.querySelector('#position').textContent==='P2');
 await host.locator('#startRace').click();await tv.bringToFront();await host.waitForFunction(()=>document.querySelector('#statusDot').classList.contains('running'),null,{timeout:35000});
 await tv.waitForFunction(()=>document.querySelector('#speed').textContent!=='0 km/h',null,{timeout:30000});
 assert.equal(await tv.locator('#signal').isVisible(),false);assert.deepEqual(errors,[]);
 await tv.close();console.log('Studio: janela sem controles, proporções, limpeza, seleção de câmera e corrida sincronizada OK');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
