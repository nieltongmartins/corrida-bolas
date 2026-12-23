import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/favicon.ico'){res.writeHead(204).end();return}const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+'/')){res.writeHead(403).end();return}res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1280,height:900}}),host=await context.newPage(),errors=[];host.on('pageerror',e=>errors.push(e.message));await host.goto('http://127.0.0.1:'+server.address().port);
 await host.waitForFunction(()=>document.querySelectorAll('#leaderboard tr').length===22);
 await host.locator('#driverCount').selectOption('4');await host.locator('#studioBtn').click();await host.locator('#studio-towerMode').selectOption('always');
 assert.equal(await host.locator('#studioPairingQR').isVisible(),false);
 const [tv]=await Promise.all([host.waitForEvent('popup'),host.locator('#studioOpen').click()]);tv.on('pageerror',e=>errors.push(e.message));await tv.setViewportSize({width:560,height:900});
 await tv.locator('#hud').waitFor({state:'visible',timeout:20000});
 assert.equal(await tv.locator('#hud').getAttribute('data-model'),'B');
 await tv.locator('#timingTower').waitFor({state:'visible'});
 assert.equal(await tv.locator('#towerRows .tower-row').count(),4);
 assert.equal(await tv.locator('#raceHeader').isVisible(),true);
 await host.locator('#studio-tower').uncheck();await tv.locator('#timingTower').waitFor({state:'hidden'});await host.locator('#studio-tower').check();
 await tv.locator('#timingTower').waitFor({state:'visible'});
 await mkdir('screenshots',{recursive:true});await tv.screenshot({path:'screenshots/studio-vertical.png'});
 assert.equal(await tv.locator('button').count(),0);assert.equal(await tv.locator('#studioPairingQR').count(),0);
 await host.locator('#studio-format').selectOption('16:9');await tv.waitForFunction(()=>document.querySelector('#hud').dataset.model==='D');

 await host.locator('#studio-clean').check();await tv.locator('#hud').waitFor({state:'hidden'});
 assert.equal(await tv.locator('#raceHeader').isVisible(),false);assert.equal(await tv.locator('#timingTower').isVisible(),false);
 await host.locator('#studio-clean').uncheck();
 await host.locator('#studioClose').click();await host.locator('[data-mode="chase"]').click();await host.locator('#picks button').nth(1).click();await tv.waitForFunction(()=>document.querySelector('#position').textContent==='P2');
 await host.locator('#startRace').click();await tv.bringToFront();await host.waitForFunction(()=>document.querySelector('#statusDot').classList.contains('running'),null,{timeout:35000});
 await tv.waitForFunction(()=>document.querySelector('#speed').textContent!=='0 km/h',null,{timeout:30000});
 assert.equal(await tv.locator('#signal').isVisible(),false);assert.deepEqual(errors,[]);
 await tv.close();
 // Drive a second TV with real simulation frames and explicit replay boundaries.
 const token='0'.repeat(32),fixture=await host.context().newPage();await fixture.setViewportSize({width:560,height:900});
 fixture.on('pageerror',e=>errors.push(e.message));
 await fixture.goto('http://127.0.0.1:'+server.address().port+'/tv.html#local='+token);
 const release=JSON.parse(await readFile('release.json','utf8'));
 await host.evaluate(async({token,rev})=>{
  const {Race,makeTrack,TRACKS,defaultDrivers}=await import('./physics.js?v='+rev);
  const {makeProgramFrame,studioSettings,cameraState,trackDescriptor}=await import('./studio-state.js?v='+rev);
  const t=makeTrack(TRACKS[0],1,0,true),r=new Race(t,defaultDrivers(),{driverCount:22,laps:5,flags:true});
  r.state='running';r.time=40;for(const [i,b] of r.balls.entries()){b.status='active';b.s=100-i*2;b.nextSensor=1;b.sensorTimes=[10+i*.2];b.last=20+i*.1}
  r.caution(r.balls[0],5,'Impacto de teste','impact');
  const ch=new BroadcastChannel('marble-tv-'+token),descriptor=trackDescriptor(t);let seq=0,last=0,current=[false,'9:16',false,1,4];
  window.studioFixture=(replay,format='9:16',clean=false,scale=1,margin=4)=>{current=[replay,format,clean,scale,margin];last=performance.now();const picture=replay?{...r,standings:()=>r.standings(),replayPlan:{kind:'replay',ids:[r.balls[0].id],positions:[1],shot:0,key:'test'}}:null;
   ch.postMessage({type:'frame',seq:++seq,descriptor,frame:makeProgramFrame(r,picture,cameraState({mode:'chase',rank:2}),studioSettings({format,clean,scale,margin,towerMode:'always'}),null,1)});
  };
  ch.onmessage=e=>{if(e.data.type==='hello'||e.data.type==='tick'&&performance.now()-last>150)window.studioFixture(...current)};
  window.studioFinish=()=>{
   r.state='finished';r.time=100;
   for(const [i,b] of r.balls.entries()){b.status='finished';b.laps=5;b.finish=80+i*.7;b.best=14+i*.1}
   window.studioFixture(false,'16:9');
  };
  window.studioFixture(false);
 },{token,rev:release.revision});
 await fixture.locator('#timingTower').waitFor({state:'visible'});
 assert.equal(await fixture.locator('.tower-row').count(),5);
 assert.equal(await fixture.locator('.tower-row[data-rank="2"] .tr-interval').textContent(),'+0.200');
 assert.equal(await fixture.locator('#flagAlert').isVisible(),false);
 assert(await fixture.evaluate(()=>{const a=document.querySelector('#raceHeader').getBoundingClientRect(),b=document.querySelector('#timingTower').getBoundingClientRect(),h=document.querySelector('#hud').getBoundingClientRect();return a.bottom<=b.top&&b.bottom<h.top}));
 await fixture.screenshot({path:'screenshots/studio-timing-vertical.png'});
 await host.evaluate(()=>window.studioFixture(false,'16:9'));
 await fixture.setViewportSize({width:1280,height:720});
 await fixture.waitForFunction(()=>document.querySelector('#program').dataset.wide==='true');
 assert.equal(await fixture.locator('.tr-leader').first().isVisible(),true);
 await fixture.screenshot({path:'screenshots/studio-timing-horizontal.png'});
 for(const [format,width,height] of [['16:9',1280,720],['1:1',560,560],['4:5',560,720],['9:16',390,844]]){
  await fixture.setViewportSize({width,height});await host.evaluate(format=>window.studioFixture(false,format,false,1.4,12),format);
  await fixture.waitForFunction(()=>document.querySelector('#program').style.getPropertyValue('--scale')==='1.4');
  await fixture.waitForFunction(()=>{const a=document.querySelector('#raceHeader').getBoundingClientRect(),b=document.querySelector('#timingTower').getBoundingClientRect(),h=document.querySelector('#hud').getBoundingClientRect(),tower=document.querySelector('#timingTower');return !tower.hidden&&a.bottom<=b.top&&b.bottom<h.top});
 }
 await fixture.setViewportSize({width:1280,height:720});await host.evaluate(()=>window.studioFixture(false,'16:9'));
 await fixture.waitForFunction(()=>document.querySelector('#program').style.getPropertyValue('--scale')==='1');
 await host.evaluate(()=>window.studioFixture(true,'16:9'));
 await fixture.locator('#programWipe[data-direction=replay]').waitFor({state:'visible',timeout:5000});
 await fixture.locator('#replay').waitFor({state:'visible'});
 assert.equal(await fixture.locator('#timingTower').isVisible(),false);assert.equal(await fixture.locator('#flagAlert').isVisible(),false);
 await fixture.locator('#programWipe').waitFor({state:'hidden'});
 await host.evaluate(()=>window.studioFixture(false,'16:9'));
 await fixture.locator('#programWipe[data-direction=live]').waitFor({state:'visible',timeout:5000});
 await fixture.locator('#timingTower').waitFor({state:'visible'});
 await fixture.locator('#programWipe').waitFor({state:'hidden'});
 await host.evaluate(()=>window.studioFixture(true,'16:9',true));
 await fixture.locator('#hud').waitFor({state:'hidden'});assert.equal(await fixture.locator('#programWipe').isVisible(),false);
 await host.evaluate(()=>window.studioFinish());
 await fixture.locator('#resultReport').waitFor({state:'visible'});
 assert.match(await fixture.locator('#reportTitle').textContent(),/Bandeirada final/);
 assert.equal(await fixture.locator('#reportPodium>div').count(),3);
 assert(await fixture.locator('#reportRows .report-row').count()>=3);
 assert.equal(await fixture.locator('#hud').isVisible(),false);
 await fixture.screenshot({path:'screenshots/studio-final-report.png'});
 await host.evaluate(()=>window.studioFixture(true,'16:9'));
 await fixture.locator('#replay').waitFor({state:'visible'});
 assert.equal(await fixture.locator('#resultReport').isVisible(),false);
 await host.evaluate(()=>window.studioFixture(false,'16:9'));
 await fixture.locator('#resultReport').waitFor({state:'visible'});
 await fixture.close();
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
 await phone.evaluate(s=>{window.testStatus('Conectado',true);window.testState({...s,replaySerial:7,flags:{enabled:true,total:1,sectors:[2],history:[{id:1,replayReady:true,name:'Verde',sector:2,lap:1,time:'0:12.300',reason:'Choque de teste',count:1,active:true}]}})},state);
 await phone.locator('#remoteFlags').click();
 assert.match(await phone.locator('#remoteFlagList').textContent(),/Choque de teste/);
 assert.equal(await phone.locator('#remoteFlags').getAttribute('data-active'),'true');
 await phone.locator('#remoteFlagList button').click();
 assert.deepEqual(await phone.evaluate(()=>window.sent.at(-1)),{type:'flagReplay',value:'7:1'});
 await phone.evaluate(s=>window.testState({...s,flags:{enabled:false}}),state);
 assert.equal(await phone.locator('#remoteFlags').isVisible(),false);assert.equal(await phone.locator('#remoteFlagPanel').isVisible(),false);
 assert.deepEqual(errors,[]);await phone.close();console.log('Studio: janela sem controles, proporções, limpeza, seleção de câmera e corrida sincronizada OK');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
