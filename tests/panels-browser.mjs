// Teste focado dos menus recolhíveis em desktop e celular.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/favicon.ico'){res.writeHead(204).end();return}
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')){res.writeHead(403).end();return}
  res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 assert.equal(await page.locator('#renderError').isVisible(),false);
 // Migração para Arcade e persistência da escolha entre configuração e atalho.
 await page.evaluate(()=>localStorage.setItem('arena-marble-racing-v1',JSON.stringify({driverCount:22,retire:true,assistance:false,realisticEscape:true,seed:2026})));
 await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 assert.equal(await page.locator('#competitionQuick').inputValue(),'arcade');
 await page.locator('#settingsBtn').click();
 const preset=page.locator('#competitionSelect'),assistance=page.locator('#assistanceToggle'),retire=page.locator('#retireToggle'),escape=page.locator('#escapeRiskToggle');
 assert.equal(await preset.inputValue(),'arcade');assert(await assistance.isChecked());assert.equal(await retire.isChecked(),false);assert.equal(await escape.isChecked(),false);
 await preset.selectOption('competitive');assert(await assistance.isChecked());assert(await retire.isChecked());assert(await escape.isChecked());assert.match(await page.locator('#competitionHelp').textContent(),/7,5/);
 await page.locator('#settingsForm button[type=submit]').click();assert.equal(await page.locator('#competitionQuick').inputValue(),'competitive');
 await page.reload();await page.waitForFunction(()=>document.querySelector('#competitionQuick').value==='competitive');
 await page.locator('#competitionQuick').selectOption('extreme');
 await page.locator('#settingsBtn').click();assert.equal(await preset.inputValue(),'extreme');assert.equal(await assistance.isChecked(),false);assert(await retire.isChecked());assert(await escape.isChecked());
 await assistance.check();assert.equal(await preset.inputValue(),'custom');
 await preset.selectOption('arcade');assert(await assistance.isChecked());assert.equal(await retire.isChecked(),false);assert.equal(await escape.isChecked(),false);
 await page.locator('#settingsForm button[type=submit]').click();assert.equal(await page.locator('#competitionQuick').inputValue(),'arcade');

 const panels=['toggleTiming','toggleRaceControl','toggleTelemetry','toggleEvents'];
 const target=async id=>'#'+await page.locator('#'+id).getAttribute('aria-controls');
 async function expectState(id,expanded){
  const button=page.locator('#'+id);
  assert.equal(await button.isVisible(),true,id+' cabeçalho');
  assert.equal(await button.getAttribute('aria-expanded'),String(expanded),id+' aria-expanded');
  assert.equal(await page.locator(await target(id)).isVisible(),expanded,id+' conteúdo');
 }
 await mkdir('screenshots',{recursive:true});
 for(const [width,height] of [[1440,960],[390,844]]){
  await page.setViewportSize({width,height});
  const before=await page.evaluate(()=>document.documentElement.scrollHeight);
  // A gestão mantém sua escolha anterior quando o controle principal é recolhido.
  await page.locator('#toggleManagement').click();
  for(const id of panels){
   await expectState(id,true);
   await page.locator('#'+id).click();await expectState(id,false);
   assert.match(await page.locator('#'+id).getAttribute('aria-label'),/^Expandir /);
  }
  assert.equal(await page.locator('#toggleManagement').isVisible(),false);
  assert.equal(await page.locator('#scene').isVisible(),true);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width===390){
   assert(await page.evaluate(()=>document.documentElement.scrollHeight)<before-250);
   await page.screenshot({path:'screenshots/panels-collapsed-mobile.png',fullPage:true});
  }
  // Alterar o grid enquanto fechado não perde a escolha de visualização.
  await page.locator('#toggleRaceControl').click();await expectState('toggleRaceControl',true);
  assert.equal(await page.locator('#managementTools').isVisible(),false);
  await page.locator('#toggleManagement').click();
  await page.locator('#driverCount').selectOption(width===390?'6':'8');
  await expectState('toggleTiming',false);
  assert.equal(await page.locator('#leaderboard tr').count(),width===390?6:8);
  await page.locator('#toggleTiming').focus();await page.keyboard.press('Enter');await expectState('toggleTiming',true);
  for(const id of ['toggleTelemetry','toggleEvents']){await page.locator('#'+id).click();await expectState(id,true)}
 }
 // Controles antigos continuam funcionando.
 for(const id of ['toggleCameras','toggleManagement','lastReplay','yellowFlagsBtn']){
  const initial=(await page.locator('#'+id).getAttribute('aria-expanded'))==='true';
  await page.locator('#'+id).click();await expectState(id,!initial);
  await page.locator('#'+id).click();await expectState(id,initial);
 }
 await page.locator('#graphicsMode').selectOption('panel');
 await page.locator('#settingsBtn').click();await page.locator('#autoReplayToggle').uncheck();
 await page.locator('#settingsForm button[type=submit]').click();
 await page.locator('#startRace').click();
 await page.waitForFunction(()=>document.querySelector('#statusText').textContent==='EM PROVA',null,{timeout:20000});
 // Um incidente controlado pelo motor testa a interface sem esperar um abandono aleatório.
 const {revision}=JSON.parse(await readFile('release.json','utf8'));
 await page.evaluate(async rev=>{
  const {Race}=await import('./physics.js?v='+rev),step=Race.prototype.step;
  Race.prototype.step=function(...args){
   const r=step.apply(this,args),b=this.balls.findLast(b=>b.status==='active');
   if(b&&this.state==='running'){this.retireBall(b,'Incidente de validação','stuck');Race.prototype.step=step}
   return r;
  };
 },revision);
 await page.locator('#incidentCards .incident-card').filter({hasText:'Incidente de validação'}).waitFor({state:'visible',timeout:15000});
 await page.locator('#toggleIncidents').click();await expectState('toggleIncidents',false);
 const clock=await page.locator('#clock').textContent();
 await page.locator('#toggleTelemetry').click();await expectState('toggleTelemetry',false);
 await page.locator('#toggleEvents').click();await expectState('toggleEvents',false);
 await page.waitForFunction(time=>document.querySelector('#clock').textContent!==time,clock,{timeout:10000});
 await expectState('toggleIncidents',false);await expectState('toggleTelemetry',false);await expectState('toggleEvents',false);
 await page.locator('#toggleIncidents').click();await expectState('toggleIncidents',true);
 assert.equal(await page.locator('#incidentCards .incident-card').filter({hasText:'Incidente de validação'}).count(),1);
 await page.locator('#resetBtn').click();
 await expectState('toggleTelemetry',false);await expectState('toggleEvents',false);
 assert.equal(await page.locator('#incidentPanel').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('Painéis recolhíveis aprovados: desktop, celular, teclado, gestão, grid, prova ao vivo, incidentes e reinício.');
}finally{await browser?.close();server.close()}
