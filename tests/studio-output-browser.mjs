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
 await tv.close();
 // Test the actual mobile controller at phone width with a deterministic transport double.
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 phone.on('pageerror',e=>errors.push(e.message));
 await phone.route('**/studio-client.js*',r=>r.fulfill({contentType:'text/javascript',body:`
 export async function joinStudio(role,cb){
  window.testState=(s)=>cb.onState(s);window.testStatus=cb.status;window.sent=[];
  return {send:async(type,value)=>{window.sent.push({type,value});cb.onAck('Enviando…');cb.onAck('Comando aplicado.');return true}};
 }`}));
 await phone.goto('http://127.0.0.1:'+server.address().port+'/remote.html');
 await phone.waitForFunction(()=>typeof window.testState==='function');
 assert.equal(await phone.locator('#remoteStartRace').isEnabled(),false);
 const state={count:4,position:1,mode:'broadcast',clean:false,format:'9:16',model:'B',canStart:true,raceState:'ready',picks:[{id:3,name:'Verde',color:'#00ff00',extra:[]},{id:1,name:'Azul',color:'#0000ff',extra:['#ffffff']},{id:4,name:'Rosa',color:'#ff00ff'},{id:2,name:'Vermelha',color:'#ff0000'}]};
 await phone.evaluate(s=>{window.testState(s);window.testStatus('Conectado',true)},state);
 assert.equal(await phone.locator('#position button').count(),4);
 assert.equal(await phone.locator('#position button').first().getAttribute('aria-label'),'P1 · Verde');
 assert.equal(await phone.locator('#position .driver-ball').nth(1).textContent(),'1');
 await phone.locator('#position button').nth(1).click();
 await phone.locator('#remoteStartRace').click();
 assert.deepEqual(await phone.evaluate(()=>window.sent),[{type:'position',value:2},{type:'startRace',value:true}]);
 assert.equal(await phone.locator('#remoteStartRace').isEnabled(),false);
 await phone.evaluate(s=>window.testState({...s,position:2,raceState:'running',canStart:false,picks:[s.picks[1],s.picks[0],...s.picks.slice(2)]}),state);
 assert.equal(await phone.locator('#position button').nth(1).getAttribute('aria-pressed'),'true');
 assert.equal(await phone.locator('#position .driver-ball').nth(1).textContent(),'3');
 assert.equal(await phone.locator('#remoteStartRace').textContent(),'Corrida em andamento');
 await phone.evaluate(s=>window.testState({...s,raceState:'finished',canStart:true}),state);
 assert.equal(await phone.locator('#remoteStartRace').isEnabled(),true);
 await phone.evaluate(()=>window.testStatus('Desconectado',false));
 assert.equal(await phone.locator('#remoteStartRace').isEnabled(),false);
 assert.deepEqual(errors,[]);await phone.close();console.log('Studio: janela sem controles, proporções, limpeza, seleção de câmera e corrida sincronizada OK');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
