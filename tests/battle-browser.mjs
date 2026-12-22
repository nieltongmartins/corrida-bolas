import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/favicon.ico'){res.writeHead(204).end();return}
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+'/')){res.writeHead(403).end();return}
  res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
 const q=id=>page.locator('#'+id);
 await page.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 assert.equal(await q('battleQuick').inputValue(),'classic');assert.equal(await q('competitionQuick').inputValue(),'arcade');assert(!await q('powerHud').isVisible());
 await q('obstacleTypesBtn').click();await q('obstacleTotal').fill('25');await q('obstacleMode').selectOption('custom');await q('onlyBoost').click();
 assert.equal(await q('obstacleCount-boost').inputValue(),'25');assert.equal(await q('obstacleCountStatus').innerText(),'25 / 25 selecionados');
 await q('applyObstacleTypes').click();await q('obstacleDialog').waitFor({state:'hidden'});
 assert.equal(await q('courseInfo').innerText(),'25 rampas aceleradoras');
 await q('battleQuick').selectOption('battle');await q('powerHud').waitFor({state:'visible'});assert.equal(await page.locator('.power-slot').count(),2);
 await q('settingsBtn').click();await page.locator('#battleSettingsPanel summary').click();
 assert.equal(await page.locator('.power-config-row').count(),16);await q('battleRows').fill('6');await q('battleRespawn').fill('4');await q('power-freeze-enabled').uncheck();
 assert(await page.locator('#settingsForm').evaluate(el=>el.checkValidity()));await page.locator('#settingsForm button[type=submit]').click();await q('settings').waitFor({state:'hidden'});
 await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 assert.equal(await q('battleQuick').inputValue(),'battle');assert.equal(await q('courseInfo').innerText(),'25 rampas aceleradoras');
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('arena-marble-racing-v1')));
 assert.equal(stored.battle.rows,6);assert.equal(stored.battle.respawn,4);assert.equal(stored.battle.powers.freeze.enabled,false);
 await page.setViewportSize({width:390,height:844});await q('powerHud').waitFor({state:'visible'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await q('driverCount').selectOption('4');await q('laps').fill('1');await q('laps').press('Tab');await q('startRace').click();
 await page.waitForFunction(()=>document.querySelector('#statusDot').classList.contains('running'),null,{timeout:15000});
 assert(await q('obstacleTypesBtn').isDisabled());assert(await q('battleQuick').isDisabled());assert(!await q('renderError').isVisible());
 assert.deepEqual(errors,[]);console.log('Marble Battle: desktop/celular, WebGL, composição, 16 poderes, HUD, persistência e início da corrida OK');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
