// Estado de temporada independente do motor. As regras e inscrições são congeladas no calendário.
export const MAX_ROUNDS=32;
export const DEFAULT_POINTS=[25,18,15,12,10,8,6,4,2,1];
const copy=value=>JSON.parse(JSON.stringify(value));
const finite=v=>Number.isFinite(v)?v:null;
export function parsePoints(value){
 const parts=String(value).split(',').map(x=>x.trim());
 if(!parts.length||parts.length>22||parts.some(x=>!/^\d{1,3}$/.test(x)))throw Error('Informe de 1 a 22 pontuações inteiras separadas por vírgulas.');
 const points=parts.map(Number);if(points[0]<=0||points.some((n,i)=>i&&n>points[i-1]))throw Error('A pontuação deve ser decrescente e a vitória deve valer pontos.');
 return points;
}
export function makeSeason({name,rounds,drivers,rules,points=DEFAULT_POINTS,teams=[],fastestBonus=false,id=Date.now().toString(36)}){
 if(!String(name).trim()||!Array.isArray(rounds)||!rounds.length||rounds.length>MAX_ROUNDS)throw Error('Informe um nome e de 1 a '+MAX_ROUNDS+' etapas.');
 if(drivers.length<2||drivers.length>22)throw Error('Campeonatos precisam de pelo menos duas esferas.');
 points=parsePoints(points.join(','));
 const roster=copy(drivers).map((d,i)=>({...d,team:Math.floor(i/2)}));
 const constructors=Array.from({length:Math.ceil(roster.length/2)},(_,i)=>String(teams[i]||'Equipe '+(i+1)).trim().slice(0,28)||'Equipe '+(i+1));
 return {id,name:String(name).trim().slice(0,48),rounds:copy(rounds),roster,rules:copy(rules),points,teams:constructors,fastestBonus:!!fastestBonus,results:[]};
}
// Atualiza somente etapas ainda não disputadas de GPs oficiais. Pontos,
 // resultados, regras, circuitos originais/personalizados e temporadas encerradas ficam intactos.
export function refreshPendingGPLayouts(season,gps){
 if(!Array.isArray(season?.rounds)||!Array.isArray(season.results))return false;
 const byId=new Map(gps.filter(c=>c.geometryRevision).map(c=>[c.id,c]));let changed=false;
 season.rounds=season.rounds.map((c,i)=>{
  const next=byId.get(c?.id);
  if(i<season.results.length||!next||c.geometryRevision===next.geometryRevision)return c;
  changed=true;return copy(next)
 });
 return changed;
}
export function summarizeRace(race,{seed=0,seasonId=null,round=null,date=new Date().toISOString(),revision='1.2.0'}={}){
 const rows=race.standings().map((b,i)=>({id:b.id,name:b.name,color:b.color,position:i+1,status:b.status,laps:b.laps,
  best:finite(b.best),finish:finite(b.finish),lapTimes:(b.lapTimes||[]).map(finite),retireReason:b.retireReason||null,finishReason:b.finishReason||null,eliminatedLap:b.eliminatedLap??null,eliminatedAt:finite(b.eliminatedAt),retiredAt:finite(b.retiredAt),sectorTimes:(b.sectorTimes||[]).map(x=>({...x})),personalBestSectors:b.personalBestSectors?.map(finite)||[],sectors:b.bestSector?.map(finite)||[],jumps:b.jumps||0,impacts:(b.wallHits||0)+(b.ballHits||0),assists:b.assists||0,...(b.battle?{powerStats:{...b.battle.stats}}:{})}));
 const measured=[...rows,...(race.qualifiedResults||[]).map(b=>({id:b.id,name:b.name,best:finite(b.best)}))].filter(b=>b.best!==null&&Number.isFinite(b.best)).sort((a,b)=>a.best-b.best);
 const quickest=rows.filter(b=>b.best!==null).sort((a,b)=>a.best-b.best)[0]||null;
 const a=rows[0],b=rows[1],photo=race.mode==='race'&&!race.winBySurvival&&a?.laps===b?.laps&&a?.finish!==null&&b?.finish!==null&&Number.isFinite(a?.finish)&&Number.isFinite(b?.finish)?Math.max(0,b.finish-a.finish):null;
 return {key:date+'-'+race.serial,revision,date,seasonId,round,trackId:race.track.config.id,trackName:race.track.config.name,seed,obstacles:race.track.obstacles.length,advanced:race.track.advanced,
  ruleKey:[race.wallRestitution,race.ballRestitution,race.wallFriction,race.flagsEnabled,race.retire,race.assistance,race.realisticEscape,race.raceFormat,race.finishGrace,race.competitionLevel||'custom',...(race.battle?[JSON.stringify(race.battle.settings)]:[]),...(race.track.obstacleMix?.mode==='custom'?[JSON.stringify(race.track.obstacleMix)]:[])].join('/'),mode:race.mode,battleEnabled:!!race.battle,raceFormat:race.raceFormat||'classic',competitionLevel:race.competitionLevel||'custom',winnerId:race.winnerId??null,winBySurvival:!!race.winBySurvival,catchupAt:finite(race.catchupAt),laps:race.mode==='test'?1:race.mode==='qual'?race.qualLaps:race.laps,
  incidents:(race.incidents||[]).map(i=>({...i})),duration:race.time,pole:race.mode==='race'&&race.grid.length?race.grid[0]:null,rows,quickest,record:measured[0]||null,photo,overtakes:race.overtakes||0};
}
export function scoreRound(season,result,index=season.results.length){
 if(index!==season.results.length||index>=season.rounds.length||result.mode!=='race'||result.seasonId!==season.id||result.round!==index)return false;
 if(result.rows.length!==season.roster.length||!season.roster.every(d=>result.rows.some(r=>r.id===d.id)))return false;
 const fastest=result.rows.filter(r=>r.status==='finished'&&r.best!==null).sort((a,b)=>a.best-b.best)[0];
 const rows=result.rows.map(r=>({...r,points:r.status==='finished'?(season.points[r.position-1]||0)+(season.fastestBonus&&r.id===fastest?.id?1:0):0}));
 season.results.push({...copy(result),rows});return true;
}
export function seasonStandings(season){
 const drivers=season.roster.map(d=>({...d,points:0,wins:0,podiums:0,poles:0,dnf:0,best:Infinity,finishes:Array(22).fill(0)}));
 const byId=new Map(drivers.map(d=>[d.id,d]));
 for(const result of season.results)for(const row of result.rows){
  const d=byId.get(row.id);if(!d)continue;
  d.points+=row.points||0;if(result.pole===row.id)d.poles++;
  if(row.status==='finished'){d.finishes[row.position-1]++;d.wins+=Number(row.position===1);d.podiums+=Number(row.position<=3);if(row.best!==null)d.best=Math.min(d.best,row.best)}
  if(row.status==='retired')d.dnf++;
 }
 const compare=(a,b)=>{if(a.points!==b.points)return b.points-a.points;for(let i=0;i<22;i++)if(a.finishes[i]!==b.finishes[i])return b.finishes[i]-a.finishes[i];return a.id-b.id};
 drivers.sort(compare);
 const teams=season.teams.map((name,id)=>{
  const members=drivers.filter(d=>d.team===id);
  return {id,name,members,points:members.reduce((n,d)=>n+d.points,0),wins:members.reduce((n,d)=>n+d.wins,0),finishes:Array.from({length:22},(_,i)=>members.reduce((n,d)=>n+d.finishes[i],0))};
 }).sort(compare);
 return {drivers,teams};
}
export function emptyArchive(){return {season:null,previous:[],history:[],records:[]}}
export function archiveResult(store,result){
 if(store.history.some(r=>r.key===result.key))return;
 store.history.unshift(copy(result));store.history.length=Math.min(store.history.length,100);
 if(result.record&&Number.isFinite(result.record.best)){
  const key=[result.revision,result.trackId,result.seed,result.obstacles,result.advanced,result.ruleKey].join('|');
  const old=store.records.findIndex(x=>x.key===key);
  if(old<0||result.record.best<store.records[old].best){
   const entry={key,revision:result.revision,trackId:result.trackId,trackName:result.trackName,seed:result.seed,obstacles:result.obstacles,advanced:result.advanced,competitionLevel:result.competitionLevel,name:result.record.name,best:result.record.best,date:result.date};
   if(old<0)store.records.unshift(entry);else store.records[old]=entry;
   store.records.length=Math.min(500,store.records.length);
  }
 }
}
