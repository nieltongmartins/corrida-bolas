import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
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
 assert(await q('powerRowsQuick').isVisible());
 await q('powerRowsQuick').fill('15');await q('powerRowsQuick').press('Tab');
 assert.equal(await q('powerRowsQuick').inputValue(),'15');
 await q('shufflePowers').click();
 assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('arena-marble-racing-v1')).battle.layoutSeed>0));
 await q('settingsBtn').click();await page.locator('#battleSettingsPanel summary').click();
 assert.equal(await page.locator('.power-config-row').count(),51);assert(await q('battleReveal').isChecked());assert(await q('battleDiscard').isChecked());await q('battleDiscard').uncheck();await q('battleReveal').uncheck();await q('battlePortalSeconds').fill('7');await q('battleRows').fill('6');await q('battleRespawn').fill('4');await q('power-freeze-enabled').uncheck();
 assert(await page.locator('#settingsForm').evaluate(el=>el.checkValidity()));await page.locator('#settingsForm button[type=submit]').click();await q('settings').waitFor({state:'hidden'});
 await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 assert.equal(await q('battleQuick').inputValue(),'battle');assert.equal(await q('courseInfo').innerText(),'25 rampas aceleradoras');
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('arena-marble-racing-v1')));
 assert.equal(stored.battle.discard,false);assert.equal(stored.battle.rows,6);assert.equal(stored.battle.reveal,false);assert.equal(stored.battle.portalSeconds,7);assert.equal(stored.battle.respawn,4);assert.equal(stored.battle.powers.freeze.enabled,false);
 // Exercise actual WebGL projectile, impact and phantom rendering with a
 // deterministic scene; normal random races cannot guarantee all three.
 const rendered=await page.evaluate(async()=>{
  const {Race,makeTrack,TRACKS,defaultDrivers,STEP}=await import('./physics.js');
  const {Renderer}=await import('./renderer.js');
  const {POWERS,rotatingPowerId}=await import('./battle.js');
  const track=makeTrack(TRACKS[0],2026,0,true,'arcade');
  const race=new Race(track,defaultDrivers(),{driverCount:4,competitionLevel:'arcade',battle:{enabled:true}});
  race.state='running';race.time=1;
  const [a,b,c,d]=race.balls;race.balls.forEach((x,i)=>Object.assign(x,{status:'active',s:54-i*6,x:0,v:8}));
  const sys=race.battle;b.battle.inventory=['twister'];sys.use(race,b,'twister',sys.context(race,b,race.balls));
  c.battle.inventory=['freeze'];sys.use(race,c,'freeze',sys.context(race,c,race.balls));
  sys.apply(d,'phantomSpeed',race.time,4,1);
  for(let i=0;i<9;i++){race.time+=STEP;sys.advanceProjectiles(race,STEP,race.balls)}
  sys.portals.push({id:9,s:c.s+3,x:c.x,routeId:null,direction:1,readyAt:race.time,until:race.time+12,seconds:5});
  sys.drops.push({id:10099,powerId:'steal',s:c.s+1,x:1.5,routeId:null,readyAt:race.time,until:race.time+18,absolute:true});
  c.battle.inventory=['shield'];if(!sys.discardSlots(race,c,[0]))throw Error('Descarte não criado');
  const discarded=sys.drops.find(d=>d.kind==='discard'),discardPos=track.point(discarded.s,discarded.x,1.05),seen=[];
  sys.bursts.push({id:'freeze',s:a.s,x:a.x,h:0,routeId:null,at:race.time,until:race.time+.65});
  const canvas=document.createElement('canvas'),labels=document.createElement('canvas');
  canvas.id='battlePreview';Object.assign(canvas.style,{position:'fixed',left:'0',top:'0',width:'800px',height:'450px',zIndex:'9999'});
  document.body.append(canvas,labels);Object.assign(labels.style,{position:'fixed',left:'0',top:'0',width:'800px',height:'450px',pointerEvents:'none',zIndex:'10000'});
  const renderer=new Renderer(canvas,labels),draw=renderer.draw.bind(renderer),counts={twister:0,freeze:0,phantom:0};
  renderer.draw=(mesh,pos,scale,tint,...args)=>{if(tint?.length===3){
   const similar=(r,g,b)=>Math.abs(tint[0]-r)+Math.abs(tint[1]-g)+Math.abs(tint[2]-b)<.02;
   if(similar(210/255,166/255,1))counts.twister++;
   if(similar(136/255,232/255,1))counts.freeze++;
   if(similar(.25,1,.84))counts.phantom++;
  }return draw(mesh,pos,scale,tint,...args)};
  renderer.setTrack(track);
  let glyphCalls=0;const glyph=renderer.drawPowerGlyph.bind(renderer);renderer.drawPowerGlyph=(...args)=>{glyphCalls++;if(Math.hypot(...args[1].map((v,i)=>v-discardPos[i]))<.01)seen.push(args[0]);return glyph(...args)};
  renderer.render(race,'chase',c.id,-1,1/60,true);
  const shown=glyphCalls,first=seen.at(-1),expectedFirst=POWERS[rotatingPowerId(discarded,race.time,sys.discardPool)].icon;race.time+=.5;sys.syncDiscards(race);renderer.render(race,'chase',c.id,-1,1/60,true);const second=seen.at(-1),expectedSecond=POWERS[rotatingPowerId(discarded,race.time,sys.discardPool)].icon;race.battle.settings.reveal=false;glyphCalls=0;renderer.render(race,'chase',c.id,-1,1/60,true);
  const hidden=glyphCalls;race.battle.settings.reveal=true;renderer.render(race,'chase',c.id,-1,1/60,true);
  window.removeBattlePreview=()=>{renderer.dispose();canvas.remove();labels.remove();delete window.removeBattlePreview};
  return {first,second,expectedFirst,expectedSecond,counts,error:renderer.gl.getError(),projectiles:sys.projectiles.length,shown,hidden,glyphs:[...renderer.powerGlyphs.keys()]};
 });
 assert.equal(rendered.first,rendered.expectedFirst);assert.equal(rendered.second,rendered.expectedSecond);assert.notEqual(rendered.first,rendered.second);assert.equal(rendered.error,0);assert(rendered.glyphs.includes('↠'));assert(rendered.shown>rendered.hidden);assert(rendered.glyphs.length>=3);assert.equal(rendered.projectiles,2);assert(rendered.counts.twister>=5);assert(rendered.counts.freeze>=2);assert(rendered.counts.phantom>=1);
 await mkdir('screenshots',{recursive:true});await page.locator('#battlePreview').screenshot({path:'screenshots/battle-projectiles.png'});
 await page.evaluate(()=>window.removeBattlePreview());
 await page.setViewportSize({width:390,height:844});await q('powerHud').waitFor({state:'visible'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await q('driverCount').selectOption('4');await q('laps').fill('1');await q('laps').press('Tab');await q('startRace').click();
 await page.waitForFunction(()=>document.querySelector('#statusDot').classList.contains('running'),null,{timeout:15000});
 assert(await q('powerRowsQuick').isDisabled());assert(await q('shufflePowers').isDisabled());assert(await q('obstacleTypesBtn').isDisabled());assert(await q('battleQuick').isDisabled());assert(!await q('renderError').isVisible());
 await q('speed').selectOption('8');
 await q('results').waitFor({state:'visible',timeout:150000});
 await q('resultFull').click();await q('filmPower').waitFor({state:'visible'});
 assert.equal(await page.locator('#filmSlots .power-slot').count(),2);
 assert.equal(await page.locator('#filmPicks button').count(),4);
 assert.equal(await page.locator('#filmCameras button').count(),6);
 assert(await q('film').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await q('filmSeek').evaluate(el=>{el.value=0;el.dispatchEvent(new Event('input'))});
 await page.waitForFunction(()=>document.querySelector('#filmPlay').textContent==='Continuar');
 await page.locator('#filmPicks button').nth(2).click();
 await page.waitForFunction(()=>document.querySelector('#filmInfo').textContent.startsWith('P3 ·'));
 await page.screenshot({path:'screenshots/replay-mobile.png'});
 await q('filmClose').click();
 assert.deepEqual(errors,[]);console.log('Marble Battle: desktop/celular, WebGL, composição, 51 poderes, HUD, persistência e início da corrida OK');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
