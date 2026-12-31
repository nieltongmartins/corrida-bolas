// Teste de integração executado no Chromium do GitHub Actions.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import {VIADUCT,worldPoints} from '../circuits.js';
import {makeTrack} from '../physics.js';
// O gráfico é temporário: medir todos os retângulos no mesmo quadro visível
// evita que o temporizador encerre a tarja entre três chamadas assíncronas.
async function tvGeometry(page){
 const handle=await page.waitForFunction(()=>{
  const rect=id=>{const r=document.querySelector('#'+id).getBoundingClientRect();return {y:r.y,height:r.height,width:r.width}};
  const stage=rect('stage'),graphic=rect('tvGraphic'),map=rect('miniMap');
  return stage.height>0&&graphic.height>0&&map.height>0?{stage,graphic,map}:null;
 },null,{timeout:20000});
 const geometry=await handle.jsonValue();await handle.dispose();return geometry;
}
// Clipes de impacto podem durar pouco. Observar a transição desde o início
// evita tentar clicar em um botão que desapareceu porque o replay acabou.
async function observeLiveWipe(page){
 await page.evaluate(()=>{
  window.__smokeLiveWipe=false;window.__smokeWipeObserver?.disconnect();
  const el=document.querySelector('#tvWipe'),observe=()=>{if(!el.hidden&&el.dataset.direction==='live')window.__smokeLiveWipe=true};
  window.__smokeWipeObserver=new MutationObserver(observe);window.__smokeWipeObserver.observe(el,{attributes:true});
 });
}
async function returnFromReplay(page){
 const button=page.locator('#skipReplay');
 if(await button.isVisible()){
  try{await button.click({timeout:1200})}catch(err){if(await button.isVisible())throw err}
 }
 await page.waitForFunction(()=>window.__smokeLiveWipe===true,null,{timeout:8000});
 await page.locator('#replayBadge').waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').dataset.kind!=='replay');
}
const root=process.cwd(), mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return}const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+'/')){res.writeHead(403);res.end();return}res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
 const assets=new Map();
 page.on('request',req=>{const u=new URL(req.url());if(/\.(js|css)$/.test(u.pathname))assets.set(u.pathname,u.searchParams.get('v'))});
 page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>document.querySelector('#scene').width>300);
 assert.equal(await page.locator('#renderError').isVisible(),false);
 const release=JSON.parse(await readFile('release.json','utf8'));
 assert.equal(await page.locator('.build').textContent(),'V'+release.version);
 for(const path of ['style.css','app.js','physics.js','renderer.js','broadcast.js','playback.js','updates.js','replay.js','championship.js','circuits.js','grand-prix.js','routes.js'])assert.equal(assets.get('/'+path),release.revision,path);
 assert.equal(await page.locator('#leaderboard tr').count(),22);
 await mkdir('screenshots',{recursive:true});await page.screenshot({path:'screenshots/desktop.png'});
 assert.equal(await page.locator('#trackSelect optgroup[data-group=gp] option').count(),24);
 assert.equal(await page.locator('#trackSelect optgroup[data-group=original] option').count(),5);
 assert.equal(await page.locator('#trackSelect optgroup[data-group=oval] option').count(),3);
 assert.match(await page.locator('#trackSelect option[value=interlagos]').textContent(),/🇧🇷.*Brasil/);
 await page.locator('#trackCatalogBtn').click();assert.equal(await page.locator('#catalogGroups .catalog-card').count(),32);assert.equal(await page.locator('#catalogGroups .catalog-card[data-track=sakhir]').getAttribute('data-direction'),'CW');assert.match(await page.locator('#catalogGroups .catalog-card[data-track=sakhir]').textContent(),/Horário · 15 curvas/);assert.match(await page.locator('#catalogGroups .catalog-card[data-track=interlagos]').textContent(),/Anti-horário · 15 curvas/);
 await page.locator('#trackCatalog').screenshot({path:'screenshots/catalog-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.locator('#catalogSearch').fill('Monte Carlo');assert.equal(await page.locator('#catalogGroups .catalog-card[data-track=monaco]').count(),1);await page.locator('#catalogSearch').fill('japao');assert.equal(await page.locator('#catalogGroups .catalog-card').count(),1);
 await page.locator('#trackCatalog').screenshot({path:'screenshots/catalog-mobile.png'});
 await page.locator('#catalogGroups .catalog-card[data-track=suzuka]').click();
 assert.equal(await page.locator('#trackSelect').inputValue(),'suzuka');assert.equal(await page.locator('#trackFlag').textContent(),'🇯🇵');assert.equal(await page.locator('#renderError').isVisible(),false);
 await page.locator('#obstacles').fill('25');await page.locator('#obstacles').dispatchEvent('change');assert.match(await page.locator('#trackMeta').textContent(),/25 obstáculos/);
 await page.locator('#stage').screenshot({path:'screenshots/suzuka.png'});
 await page.locator('#trackCatalogBtn').click();await page.locator('#catalogTabs button[data-group=original]').click();assert.equal(await page.locator('#catalogGroups .catalog-card').count(),5);
 await page.locator('#catalogTabs button[data-group=custom]').click();assert.equal(await page.locator('#catalogGroups .catalog-card').count(),0);await page.locator('#closeTrackCatalog').click();
 await page.setViewportSize({width:1440,height:960});await page.locator('#trackSelect').selectOption('serra');
 await page.locator('#driverCount').selectOption('6');assert.equal(await page.locator('#leaderboard tr').count(),6);
 await page.locator('#raceFormat').selectOption('combat');assert.equal(await page.locator('#laps').inputValue(),'5');assert(await page.locator('#laps').isDisabled());
 await page.locator('#driverCount').selectOption('5');assert.equal(await page.locator('#laps').inputValue(),'4');
 await page.locator('#driverCount').selectOption('1');assert.equal(await page.locator('#driverCount').inputValue(),'2');assert.equal(await page.locator('#laps').inputValue(),'1');
 await page.locator('#raceFormat').selectOption('classic');assert.equal(await page.locator('#laps').isDisabled(),false);await page.locator('#driverCount').selectOption('6');
 assert.equal(await page.locator('#selectedDriver option').count(),6);
 for(const circuit of ['interlagos','spa','monaco']){
  await page.locator('#trackSelect').selectOption(circuit);
  await page.locator('#obstacles').fill('25');await page.locator('#obstacles').dispatchEvent('change');
  assert.match(await page.locator('#trackMeta').textContent(),/25 obstáculos/);
 }
 await page.locator('#yellowFlagsBtn').click();
 await page.locator('#flagPanel').waitFor({state:'visible'});
 assert.match(await page.locator('#flagStatus').textContent(),/Nenhuma bandeira/);
 await page.locator('#closeFlagPanel').click();
 await page.locator('#toggleCameras').click();assert.equal(await page.locator('#cameraDeck').isVisible(),false);
 await page.locator('#toggleCameras').click();assert.equal(await page.locator('#cameraDeck').isVisible(),true);
 await page.locator('#toggleManagement').click();assert.equal(await page.locator('#managementTools').isVisible(),false);
 await page.locator('#toggleManagement').click();assert.equal(await page.locator('#managementTools').isVisible(),true);
 await page.locator('#fullscreenBtn').click();
 await page.locator('#screenExit').waitFor({state:'visible'});
 await page.locator('#screenExit').click();
 await page.locator('#screenExit').waitFor({state:'hidden'});
 await page.locator('#solo').click();
 assert.equal(await page.locator('#picks button').count(),1);
 await page.locator('#speed').selectOption('8');
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').textContent.includes('Túnel'),null,{timeout:90000});
 await page.locator('#stage').screenshot({path:'screenshots/tunnel.png'});
 await page.locator('#resetBtn').click();assert.equal(await page.locator('#picks button').count(),6);
 await page.locator('#speed').selectOption('1');
 await page.locator('#shuffle').click();
 assert.equal(await page.locator('#picks button').count(),6);
 await page.locator('#byRank').check();
 await page.locator('#picks button').nth(1).click();
 assert.equal(await page.locator('#selectedDriver').inputValue(),'2');
 await page.locator('[data-mode=fixed]').click();
 assert.equal(await page.locator('#fixedCam option').count(),50); // 24 câmeras de setor, 25 de obstáculos e modo automático
 assert.equal(await page.locator('#fixedCam option').filter({hasText:'Obstáculo'}).count(),25);
 await page.locator('#fixedCam').selectOption('5');
 await page.locator('#fixedCam').selectOption('-1');
 await page.locator('#byRank').uncheck();
 await page.locator('#picks button').first().click();
 await page.locator('[data-mode=broadcast]').click();
 await page.locator('#trackSelect').selectOption('serra');
 await page.locator('#settingsBtn').click();assert.equal(await page.locator('#driverConfig tr:visible').count(),6);
 await page.locator('#driverConfig tr').first().locator('select').selectOption('4');
 assert.equal(await page.locator('#driverConfig tr').first().locator('input[type=color]:visible').count(),4);
 const originalColor=await page.locator('#driverConfig tr').first().locator('input[type=color]').first().inputValue();
 await page.locator('#randomizeBtn').click();assert.notEqual(await page.locator('#driverConfig tr').first().locator('input[type=color]').first().inputValue(),originalColor);
 await page.locator('#driverConfig tr').first().locator('input[type=text]').fill('Piloto X');
 // Sorteio foi validado acima. Fixar massa, aderência e semente para a prova
 // de câmera/replay evita que a situação editorial dependa de sorte.
 await page.locator('#seed').fill('2026');
 for(const row of await page.locator('#driverConfig tr:visible').all()){await row.locator('input[type=number]').nth(0).fill('5');await row.locator('input[type=number]').nth(1).fill('50');}
 assert.equal(await page.locator('#basePace').inputValue(),'1.65');assert(await page.locator('#assistanceToggle').isChecked());assert.equal(await page.locator('#escapeRiskToggle').isChecked(),false);assert.equal(await page.locator('#competitionSelect').inputValue(),'arcade');assert.equal(await page.locator('#finishGrace').inputValue(),'45');await page.locator('#qualLaps').fill('1');await page.locator('#autoReplayToggle').uncheck();await page.locator('#settingsForm button[type=submit]').click();
 await page.locator('#startRace').click();await page.locator('#speed').selectOption('1');
 await page.waitForFunction(()=>document.querySelector('#statusText').textContent==='EM PROVA',{},{timeout:20000});
 // No pelotão inicial, as duas primeiras esferas devem disputar a liderança.
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').dataset.kind==='battle'&&document.querySelector('#cameraCaption').dataset.positions==='1,2',null,{timeout:10000});
 assert.equal((await page.locator('#cameraCaption').getAttribute('data-focus')).split(',').length,2);
 await page.locator('#tvBattle').waitFor({state:'visible',timeout:10000});
 await page.locator('.broadcast').screenshot({path:'screenshots/battle-tv.png'});

 assert.equal(await page.locator('.timing-panel').isVisible(),false);
 assert.equal(await page.locator('#miniMap').isVisible(),true);
 assert.equal(await page.locator('#stage #cameraCaption').count(),0);
 assert((await page.locator('#liveBadge').boundingBox()).height<22);
 await page.locator('#tvGraphic').waitFor({state:'visible',timeout:20000});
 await page.locator('#lastReplay').click();
 await page.locator('#replayLibrary').waitFor({state:'visible'});
 assert(await page.evaluate(()=>document.querySelector('#replayLibrary').getBoundingClientRect().top>=document.querySelector('#stage').getBoundingClientRect().bottom));
 assert.equal(await page.locator('dialog[open]').count(),0);
 await observeLiveWipe(page);await page.locator('#playLatest').click();
 await page.locator('#tvWipe[data-direction=replay]').waitFor({state:'visible',timeout:5000});
 await page.locator('#replayBadge').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').dataset.kind==='replay');

 let frozen=await page.locator('#clock').textContent();await page.waitForTimeout(450);assert.equal(await page.locator('#clock').textContent(),frozen);
 assert.equal(await page.locator('#cameraCaption').getAttribute('data-kind'),'replay');
 await page.locator('#stage').screenshot({path:'screenshots/replay.png'});
 await returnFromReplay(page);
 await page.locator('#closeReplayLibrary').click();

 await page.locator('#tvGraphic').waitFor({state:'visible',timeout:20000});
 const {stage,graphic,map}=await tvGeometry(page);
 assert(graphic.y>=stage.y+stage.height-1);assert(map.y>=stage.y+stage.height-1);
 await page.locator('.broadcast').screenshot({path:'screenshots/tv-footer-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.locator('#tvGraphic').waitFor({state:'visible',timeout:20000});
 const {stage:smStage,graphic:smGraphic,map:smMap}=await tvGeometry(page);
 assert(smGraphic.y>=smStage.y+smStage.height-1);assert(smMap.y>=smStage.y+smStage.height-1);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // O rodapé troca os elementos a cada atualização. Consulta e medição no
 // mesmo quadro visível evitam medir um nó que acabou de ser removido.
 await page.waitForFunction(()=>{
  const graphic=document.querySelector('#tvGraphic'),el=graphic?.querySelector('#tvBody .tv-row b');
  return !graphic?.hidden&&el?.isConnected&&el.getBoundingClientRect().height>0&&parseFloat(getComputedStyle(el).fontSize)>=11;
 },null,{timeout:20000});
 await page.locator('.broadcast').screenshot({path:'screenshots/tv-footer-mobile.png'});
 const clocks=await page.evaluate(()=>({total:document.querySelector('#tvClock').getBoundingClientRect().top,lap:document.querySelector('#tvLapClock').getBoundingClientRect().top}));assert(clocks.lap>clocks.total);assert.equal(await page.locator('#tvSectorCells>div').count(),3);assert.match(await page.locator('#tvTimingDriver').textContent(),/^P\d+ · /);
 assert.match(await page.locator('#tvLapClock').textContent(),/^\d+:\d{2}\.\d{3}$/);
 await page.locator('#tvLapClockButton').click();
 const history=page.locator('#lapHistoryPanel');await history.waitFor({state:'visible'});
 assert(await history.locator('.lap-history-item').count()>0);
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.locator('#closeLapHistory').click();
 await page.setViewportSize({width:844,height:390});assert.equal(await page.locator('#miniMap').isVisible(),true);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('.broadcast').screenshot({path:'screenshots/tv-landscape.png'});
 await page.setViewportSize({width:1440,height:960});
 await page.locator('#mapToggle').uncheck();assert.equal(await page.locator('#miniMap').isVisible(),false);await page.locator('#mapToggle').check();assert.equal(await page.locator('#miniMap').isVisible(),true);
 // Injetar um evento determinístico pelo próprio motor, sem depender de uma colisão
 // aleatória no ambiente de renderização. O teste unitário cobre os motivos físicos.
 await page.evaluate(async(revision)=>{
  const {Race}=await import('./physics.js?v='+revision),step=Race.prototype.step;
  Race.prototype.step=function(...args){
   const result=step.apply(this,args),b=this.balls.find(b=>b.status==='active');
   if(b&&this.state==='running'){this.caution(b,8,'Impacto de validação da bandeira','impact:wall');Race.prototype.step=step}
   return result;
  };
 },release.revision);
 await page.locator('#yellowFlagsBtn').click();
 await page.locator('#flagList .flag-card').filter({hasText:'Impacto de validação da bandeira'}).waitFor({state:'visible',timeout:15000});
 const liveAt=await page.locator('#clock').textContent();await page.waitForTimeout(800);assert.notEqual(await page.locator('#clock').textContent(),liveAt);
 const flagCard=page.locator('#flagList .flag-card').filter({hasText:'Impacto de validação da bandeira'});
 await flagCard.locator('button:not([disabled])').waitFor({state:'visible',timeout:15000});
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await page.locator('dialog[open]').count(),0);
 assert(await page.evaluate(()=>document.querySelector('#flagPanel').getBoundingClientRect().top>=document.querySelector('#stage').getBoundingClientRect().bottom));
 await page.locator('#flagPanel').screenshot({path:'screenshots/flags-mobile.png'});
 await observeLiveWipe(page);await flagCard.locator('button').click();
 await page.locator('#replayBadge').waitFor({state:'visible'});
 assert.match(await page.locator('#replayDetail').textContent(),/Impacto de validação da bandeira/);
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').dataset.kind==='replay');
 await returnFromReplay(page);
 await page.locator('#closeFlagPanel').click();
 await page.setViewportSize({width:1440,height:960});
 await page.locator('#speed').selectOption('8');
 await page.locator('#tvGraphic').waitFor({state:'hidden',timeout:20000});assert.equal(await page.locator('#miniMap').isVisible(),true);
 // A click in either mode stays in that mode and focuses the selected marble.
 for(const camera of ['cinema','fixed']){
  await page.locator('[data-mode='+camera+']').click();
  await page.locator('#picks button').first().click();
  await page.waitForFunction(mode=>document.querySelector('#cameraCaption').dataset.kind===mode&&document.querySelector('#cameraCaption').dataset.focus===document.querySelector('#selectedDriver').value,camera);
  assert.equal(await page.locator('[data-mode='+camera+']').getAttribute('class'),'active');
 }
 for(let mode of ['broadcast','fixed','onboard','chase','cinema','overview']){await page.locator('[data-mode='+mode+']').click();await page.waitForTimeout(250);assert(await page.locator('#cameraCaption').textContent());}
 await page.locator('#speed').selectOption('1');
 await page.locator('[data-mode=overview]').click();await page.locator('#aerialControls').waitFor({state:'visible'});
 await page.locator('#aerialZoomIn').click();assert.equal(await page.locator('#aerialZoom').inputValue(),'1.2');
 await page.locator('#aerialZoom').fill('4');assert.equal(await page.locator('#aerialZoomIn').isDisabled(),true);
 await page.locator('#stage').screenshot({path:'screenshots/aerial-near.png'});
 await page.locator('#aerialZoom').fill('0.1');assert.equal(await page.locator('#aerialZoomOut').isDisabled(),true);
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').textContent.includes('circuito inteiro'));
 await page.waitForTimeout(500);await page.locator('#stage').screenshot({path:'screenshots/aerial-wide.png'});
 await page.locator('#aerialZoomReset').click();await page.locator('#aerialFit').click();assert.equal(await page.locator('#aerialZoom').inputValue(),'0.1');
 await page.locator('#fullscreenBtn').click();await page.locator('#screenExit').waitFor({state:'visible'});
 assert.equal(await page.locator('#aerialControls').isVisible(),true);assert.equal(await page.locator('#screenPlay').isVisible(),false);await page.locator('#aerialZoomReset').click();
 assert.equal(await page.locator('#aerialZoom').inputValue(),'1');await page.locator('#screenExit').click();await page.locator('#screenExit').waitFor({state:'hidden'});
 await page.locator('[data-mode=onboard]').click();await page.locator('#onboardControls').waitFor({state:'visible'});
 await page.locator('#onboardRear').click();assert.equal(await page.locator('#onboardRear').getAttribute('aria-pressed'),'true');
 await page.waitForFunction(()=>document.querySelector('#cameraCaption').textContent.includes('Trás'));
 await page.locator('#stage').screenshot({path:'screenshots/onboard-rear.png'});
 await page.locator('#onboardFront').click();await page.waitForFunction(()=>document.querySelector('#cameraCaption').textContent.includes('Frente'));
 await page.locator('#graphicsMode').selectOption('clean');await page.waitForTimeout(350);assert.equal(await page.locator('#tvGraphic').isVisible(),false);await page.screenshot({path:'screenshots/onboard.png'});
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
 await page.close();
 // Central de melhores momentos: corrida real e revisão em celular e desktop.
 const highlightPage=await browser.newPage({viewport:{width:390,height:844}});
 highlightPage.on('pageerror',e=>errors.push(e.message));
 await highlightPage.goto('http://127.0.0.1:'+server.address().port);
 await highlightPage.locator('#driverCount').selectOption('12');await highlightPage.locator('#laps').fill('1');await highlightPage.locator('#laps').dispatchEvent('change');
 await highlightPage.locator('#obstacles').fill('12');await highlightPage.locator('#obstacles').dispatchEvent('change');
 await highlightPage.locator('#settingsBtn').click();await highlightPage.locator('#autoReplayToggle').uncheck();await highlightPage.locator('#retireToggle').uncheck();await highlightPage.locator('#settingsForm button[type=submit]').click();
 await highlightPage.locator('#speed').selectOption('8');await highlightPage.locator('#startRace').click();
 await highlightPage.locator('#results').waitFor({state:'visible',timeout:120000});
 const official=await highlightPage.locator('#resultRows').textContent(),officialClock=await highlightPage.locator('#clock').textContent();
 const finisherIds=await highlightPage.locator('#resultRows tr').evaluateAll(rows=>rows.filter(r=>/^\d+:\d{2}\.\d{3}$/.test(r.cells[3].textContent.trim())).map(r=>String(Number(r.querySelector('.driver-cell').textContent.trim().split(' ')[0]))));assert(finisherIds.length>0);
 await highlightPage.locator('#resultFull').click();
 await highlightPage.waitForFunction(()=>document.querySelector('#filmInfo').textContent.includes('Volta'));
 await highlightPage.locator('#filmSeek').evaluate(el=>{el.value=el.max*.6;el.dispatchEvent(new Event('input'))});
 await highlightPage.waitForFunction(()=>document.querySelector('#filmPlay').textContent==='Continuar');
 for(const cam of ['onboard','rear','overview','fixed','cinema','broadcast','chase']){
  await highlightPage.locator((cam==='rear'?'#filmDirection':'#filmCameras')+' [data-camera='+cam+']').click();
  await highlightPage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  assert.match(await highlightPage.locator('#filmInfo').textContent(),/Volta/);
 }
 assert.equal(await highlightPage.locator('#filmPicks button').count(),12);
 assert(await highlightPage.locator('#filmPower').isHidden());
 await highlightPage.locator('#filmByRank').check();
 await highlightPage.locator('#filmPicks button').nth(1).click();
 await highlightPage.waitForFunction(()=>document.querySelector('#filmInfo').textContent.startsWith('P2 ·'));
 assert.equal(await highlightPage.locator('#filmPicks [aria-pressed=true] small').textContent(),'P2');
 await highlightPage.locator('#filmEvent').selectOption('0');
 await highlightPage.waitForFunction(()=>document.querySelector('#filmTime').textContent==='0:00');
 assert.match(await highlightPage.locator('#filmInfo').textContent(),/^P2 ·/);
 await highlightPage.locator('#filmClose').click();
 await highlightPage.locator('#stage #scene').waitFor();
 assert.equal(await highlightPage.locator('#resultRows').textContent(),official);
 assert.equal(await highlightPage.locator('#clock').textContent(),officialClock);
 await highlightPage.locator('#resultHighlights').click();await highlightPage.locator('#highlightPanel').waitFor({state:'visible'});
 assert.equal(await highlightPage.locator('#results').isVisible(),false);
 assert(await highlightPage.locator('#highlightList .highlight-card[data-type=overtake]').count()>3);
 assert(await highlightPage.locator('#highlightList .highlight-card[data-type=finish]').count()>=1);
 await highlightPage.locator('#tvWipe').waitFor({state:'hidden'});await highlightPage.locator('#highlightAuto').uncheck();await highlightPage.locator('#highlightSeek').fill('350');
 assert.match(await highlightPage.locator('#highlightPlay').textContent(),/Reproduzir/);
 const frozenReplay=await highlightPage.locator('#highlightSeek').inputValue();await highlightPage.waitForTimeout(300);assert.equal(await highlightPage.locator('#highlightSeek').inputValue(),frozenReplay);
 await highlightPage.locator('#highlightNext').click();assert.match(await highlightPage.locator('#highlightIndex').textContent(),/^2 \/ /);
 await highlightPage.locator('#tvWipe.wipe-clip').waitFor({state:'visible'});
 assert.equal(await highlightPage.locator('#tvWipe .tv-wipe-mark').isVisible(),false);
 await highlightPage.locator('#tvWipe').waitFor({state:'hidden'});
 await highlightPage.locator('#highlightPrev').click();assert.match(await highlightPage.locator('#highlightIndex').textContent(),/^1 \/ /);
 await highlightPage.locator('#highlightAuto').check();await highlightPage.locator('#highlightSeek').fill('950');await highlightPage.locator('#highlightPlay').click();
 await highlightPage.waitForFunction(()=>document.querySelector('#highlightIndex').textContent.startsWith('2 / '),null,{timeout:12000});
 await highlightPage.locator('#highlightAuto').uncheck();
 await highlightPage.locator('#highlightType').selectOption('overtake');
 await highlightPage.locator('#highlightDriver').selectOption('10');assert(await highlightPage.locator('#highlightList .highlight-card').count()>0);
 assert(await highlightPage.locator('#highlightDrivers').textContent().then(s=>s.includes('10 ')));
 await highlightPage.locator('#highlightSpeed').selectOption('0.5');
 await highlightPage.locator('#highlightSeek').fill('500');assert.match(await highlightPage.locator('#highlightPlay').textContent(),/Reproduzir/);
 assert.equal(await highlightPage.locator('#clock').textContent(),officialClock);
 assert(await highlightPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await highlightPage.locator('.broadcast').screenshot({path:'screenshots/highlights-mobile.png'});
 await highlightPage.setViewportSize({width:1440,height:960});await highlightPage.locator('.broadcast').screenshot({path:'screenshots/highlights-desktop.png'});
 await highlightPage.locator('#highlightDriver').selectOption('0');await highlightPage.locator('#highlightType').selectOption('finish');const finishClips=await highlightPage.locator('#highlightList .highlight-card').count();assert(finishClips>=1);
 assert.equal(await highlightPage.locator('#highlightNext').isDisabled(),finishClips===1);
 // All real finishers have exactly one arrival clip, even if the field spread out.
 for(const id of finisherIds){await highlightPage.locator('#highlightDriver').selectOption(id);assert.equal(await highlightPage.locator('#highlightList .highlight-card').count(),1,'Chegada da esfera '+id);}
 await highlightPage.locator('#highlightDriver').selectOption('0');
 await highlightPage.locator('#highlightExit').click();await highlightPage.locator('#results').waitFor({state:'visible'});
 assert.equal(await highlightPage.locator('#resultRows').textContent(),official);
 await highlightPage.locator('#closeResults').click();await highlightPage.locator('#openHighlights').click();await highlightPage.locator('#highlightExit').click();await highlightPage.locator('#closeResults').click();
 await highlightPage.locator('#resetBtn').click();assert.equal(await highlightPage.locator('#openHighlights').isVisible(),false);
 await highlightPage.close();
 // Novo circuito, editor e campeonato de ponta a ponta.
 const eventPage=await browser.newPage({viewport:{width:390,height:844}});
 eventPage.on('pageerror',e=>errors.push(e.message));
 await eventPage.goto('http://127.0.0.1:'+server.address().port);
 await eventPage.locator('#driverCount').selectOption('2');
 await eventPage.locator('#editorBtn').click();assert.equal(await eventPage.locator('#editorPreset optgroup[data-group=gp] option').count(),24);
 await eventPage.locator('#editorPreset').selectOption('viaduto');await eventPage.locator('#loadTemplate').click();
 await eventPage.locator('#editorName').fill('Circuito de Teste');await eventPage.locator('#editorObstacles').fill('8');
 // Amplia a planta para um circuito além dos antigos 1,7 km e insere elementos por coordenada e por toque.
 await eventPage.locator('#editorScale').fill('4.5');await eventPage.locator('#scaleTrack').click();
 const p=worldPoints(VIADUCT).map(([x,z])=>[x*4.5,z*4.5]),t=makeTrack({...VIADUCT,points:p,coordinateScale:1},0,0,true);
 assert(t.length>1700);
 const canvas=eventPage.locator('#editorCanvas');
 await eventPage.locator('#zoomIn').click();await eventPage.locator('#zoomOut').click();await eventPage.locator('#fitTrack').click();
 await eventPage.locator('#elementType').selectOption('tunnel');await eventPage.locator('#pickElement').click();
 await canvas.scrollIntoViewIfNeeded();
 const rect=await canvas.boundingBox(),xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);
 const cx=(Math.max(...xs)+Math.min(...xs))/2,cz=(Math.max(...zs)+Math.min(...zs))/2,zoom=Math.min(800/(Math.max(...xs)-Math.min(...xs)),460/(Math.max(...zs)-Math.min(...zs))),ratio=Math.min(rect.width/900,rect.height/560);
 for(const u of [.10,.14]){const q=t.at(t.length*u);await canvas.click({position:{x:(rect.width-900*ratio)/2+(450+(q.x-cx)*zoom)*ratio,y:(rect.height-560*ratio)/2+(280+(q.z-cz)*zoom)*ratio}})}
 await eventPage.locator('#elementType').selectOption('tunnel');await eventPage.locator('#elementStart').fill('42');await eventPage.locator('#elementEnd').fill('46');await eventPage.locator('#addElement').click();
 await eventPage.locator('#elementType').selectOption('pin');await eventPage.locator('#elementStart').fill('18');await eventPage.locator('#addElement').click();
 assert.equal(await eventPage.locator('#elementList button').count(),7);
 await eventPage.locator('#elementType').selectOption('gate');await eventPage.locator('#elementStart').fill('38');await eventPage.locator('#addElement').click();await eventPage.locator('#undoPoint').click();
 assert.equal(await eventPage.locator('#elementList button').count(),7);
 await eventPage.locator('#elementList button').last().click();await eventPage.locator('#elementSide').selectOption('1');await eventPage.locator('#updateElement').click();
 // Invalid obstacles remain editable, reveal a reason and can be repaired automatically.
 await eventPage.locator('#elementType').selectOption('pin');await eventPage.locator('#elementStart').fill('43');await eventPage.locator('#addElement').click();
 assert.match(await eventPage.locator('#elementList .invalid-element').last().textContent(),/túnel/i);
 await eventPage.locator('#suggestElement').click();assert.equal(await eventPage.locator('#elementList .invalid-element').count(),0);
 await eventPage.locator('#removeElement').click();assert.equal(await eventPage.locator('#elementList button').count(),7);
 await eventPage.locator('#autoCount').fill('2');await eventPage.locator('#autoPieces').click();assert.equal(await eventPage.locator('#elementList button').count(),9);
 await eventPage.locator('#undoPoint').click();assert.equal(await eventPage.locator('#elementList button').count(),7);
 await eventPage.locator('#togglePreview').click();await eventPage.waitForFunction(()=>document.querySelector('#previewNote').textContent.includes('Arraste o seletor'));
 await eventPage.locator('#previewPanel').screenshot({path:'screenshots/studio-preview.png'});await eventPage.locator('#togglePreview').click();
 assert.equal(await eventPage.locator('#elementType option[value=chicane]').count(),1);
 assert.equal(await eventPage.locator('#elementType option[value=bumpers]').count(),1);
 await eventPage.locator('#elementType').selectOption('sweeper');await eventPage.locator('#elementStart').fill('62');await eventPage.locator('#suggestElement').click();await eventPage.locator('#addElement').click();
 assert.equal(await eventPage.locator('#elementList button').count(),8);assert.equal(await eventPage.locator('#elementList .invalid-element').count(),0);
 await eventPage.locator('#undoPoint').click();assert.equal(await eventPage.locator('#elementList button').count(),7);
 await eventPage.locator('#validateTrack').click();assert.match(await eventPage.locator('#editorNote').textContent(),/Traçado válido/);
 await eventPage.locator('#trackEditor').evaluate(el=>el.scrollTop=0);await eventPage.locator('#trackEditor').screenshot({path:'screenshots/editor-mobile.png'});
 await eventPage.locator('#elementList').scrollIntoViewIfNeeded();await eventPage.locator('.editor-panel').screenshot({path:'screenshots/editor-elements-mobile.png'});
 await eventPage.locator('#saveTrack').click();assert.equal(await eventPage.locator('#trackName').textContent(),'Circuito de Teste');
 assert.match(await eventPage.locator('#trackMeta').textContent(),/9 obstáculos/);
 await eventPage.locator('#shuffle').click();assert.match(await eventPage.locator('#trackMeta').textContent(),/1 fixados/);
 await eventPage.reload();await eventPage.waitForFunction(()=>document.querySelector('#trackName').textContent==='Circuito de Teste');
 const savedTrack=await eventPage.evaluate(()=>JSON.parse(localStorage.getItem('arena-marble-tracks-v1')).at(-1));
 assert.equal(savedTrack.features.filter(f=>f.type==='tunnel').length,2);assert.equal(savedTrack.features.find(f=>f.type==='pin').side,1);
 assert.equal(await eventPage.locator('#renderError').isVisible(),false);
 await eventPage.locator('#editorBtn').click();assert.equal(await eventPage.locator('#elementList button').count(),7);await eventPage.locator('#closeEditor').click();
 await eventPage.locator('#champBtn').click();
 assert.equal(await eventPage.locator('#roundTrack optgroup[data-group=gp] option').count(),24);await eventPage.locator('#gpCalendarPreset').click();
 assert.equal(await eventPage.locator('#draftRounds li').count(),24);assert.match(await eventPage.locator('#draftRounds li').first().textContent(),/🇦🇺/);assert.match(await eventPage.locator('#draftRounds li').last().textContent(),/🇦🇪/);
 await eventPage.locator('#originalCalendarPreset').click();assert.equal(await eventPage.locator('#draftRounds li').count(),5);assert.match(await eventPage.locator('#draftRounds li').last().textContent(),/Vale das Encruzilhadas/);
 while(await eventPage.locator('#draftRounds li').count())await eventPage.locator('#draftRounds li button').first().click();
 await eventPage.locator('#roundTrack').selectOption('canyon');await eventPage.locator('#addRound').click();
 await eventPage.locator('#seasonLaps').fill('1');await eventPage.locator('#seasonQual').fill('1');await eventPage.locator('#seasonObstacles').fill('0');
 await eventPage.locator('#seasonForm button[type=submit]').click();await eventPage.locator('#nextRound').waitFor({state:'visible'});
 await eventPage.locator('#championship').screenshot({path:'screenshots/championship-mobile.png'});
 await eventPage.locator('#nextRound').click();await eventPage.locator('#speed').selectOption('8');
 await eventPage.locator('#results').waitFor({state:'visible',timeout:180000});
 assert.match(await eventPage.locator('#resultTitle').textContent(),/Bandeirada/);assert.equal(await eventPage.locator('#resultLapDriver option').count(),2);assert.equal(await eventPage.locator('#resultLapTimes b').count(),1);
 await eventPage.locator('#resultAction').click();await eventPage.locator('#champOverview').waitFor({state:'visible'});
 assert.match(await eventPage.locator('#champSummary').textContent(),/1 \/ 1/);
 assert.equal(await eventPage.locator('#seasonDrivers tr').count(),2);assert.equal(await eventPage.locator('#seasonTeams tr').count(),1);
 assert.equal(await eventPage.locator('#nextRound').isDisabled(),true);
 await eventPage.locator('#championship').screenshot({path:'screenshots/championship-result.png'});
 await eventPage.locator('#closeChamp').click();await eventPage.reload();
 await eventPage.locator('#champBtn').click();assert.match(await eventPage.locator('#champSummary').textContent(),/1 \/ 1/);await eventPage.locator('#closeChamp').click();
 await eventPage.locator('#historyBtn').click();assert.equal(await eventPage.locator('#historyRows tr').count(),1);assert.equal(await eventPage.locator('#recordRows tr').count(),1);await eventPage.locator('#history').screenshot({path:'screenshots/history-mobile.png'});
 assert(await eventPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await eventPage.close();
 // In a separate page, simulate a publication and confirm that open settings prevent auto reload.
 const updatePage=await browser.newPage({viewport:{width:1100,height:800}});
 const origin='http://127.0.0.1:'+server.address().port;
 await updatePage.goto(origin);await updatePage.waitForFunction(()=>document.querySelectorAll('#picks button').length===22);
 await updatePage.locator('#driverCount').selectOption('5');
 await updatePage.locator('#settingsBtn').click();await updatePage.locator('#assistanceToggle').uncheck();await updatePage.locator('#finishGrace').fill('60');await updatePage.locator('#settingsForm button[type=submit]').click();
 await updatePage.locator('#raceFormat').selectOption('combat');await updatePage.reload();await updatePage.waitForFunction(()=>document.querySelector('#raceFormat').value==='combat');assert.equal(await updatePage.locator('#laps').inputValue(),'4');
 await updatePage.locator('#settingsBtn').click();assert.equal(await updatePage.locator('#assistanceToggle').isChecked(),false);assert.equal(await updatePage.locator('#finishGrace').inputValue(),'60');
 const fake={version:release.version,revision:release.version+'-test-new-release'};
 await updatePage.route('**/release.json?*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fake)}));
 await updatePage.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await updatePage.locator('#toast').filter({hasText:'Versão '+fake.version}).waitFor({state:'visible'});
 assert.equal(new URL(updatePage.url()).searchParams.get('v'),null);
 await updatePage.locator('#closeSettings').click();
 await updatePage.waitForURL('**/?v='+fake.revision,{timeout:15000});
 await updatePage.waitForFunction(()=>document.querySelectorAll('#picks button').length===5);
 assert.equal(await updatePage.locator('#driverCount').inputValue(),'5');
 await updatePage.close();
 assert.deepEqual(errors,[]);console.log('OK: rodapé fora da imagem, minimapa permanente, 1×, gráficos temporários, WebGL, 6 câmeras, 1–22 esferas, sessão automática, pausa, persistência e layout móvel');
}finally{await browser?.close();server.close()}
