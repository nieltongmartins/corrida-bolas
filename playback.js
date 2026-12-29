import {STEP,FINISH_RUNOUT} from './physics.js';
import {arrivalWindow} from './broadcast.js';
export const DEFAULT_PACE=1.65;
const PACE_VALUES=[1,1.35,1.65,2];
export function sanitizePace(value){return PACE_VALUES.includes(Number(value))?Number(value):DEFAULT_PACE}
// Tempo de reprodução separado do integrador físico: mantém os mesmos resultados e tempos de volta.
// O orçamento limitado de subpassos preserva responsividade; acumulador permite recuperar frames lentos.
export function advancePlayback(race,elapsed,multiplier=1,pace=DEFAULT_PACE,carry=0,onStep=null){
 const real=Math.max(0,Math.min(Number(elapsed)||0,.5));
 if(race.state==='countdown'||race.state==='intermission'){
  race.step(real);return 0;
 }
 if(race.state==='finished'){race.presentationTime=Math.min(race.time+FINISH_RUNOUT,(race.presentationTime??race.time)+real*sanitizePace(pace));return 0}
 if(race.state!=='running')return 0;
 // Encerramento em bastidores: não muda o seletor de velocidade nem os passos físicos.
 const showArrival=race.catchup&&arrivalWindow(race);
 const fastCatchup=race.catchup&&!showArrival;
 const rate=fastCatchup?10:showArrival?sanitizePace(pace):Math.max(.25,Math.min(8,Number(multiplier)||1))*sanitizePace(pace);
 let acc=Math.min(4,Math.max(0,carry)+real*rate);
 let steps=0;
 while(acc+1e-10>=STEP&&steps++<144&&race.state==='running'){race.step(STEP);onStep?.(race);acc=Math.max(0,acc-STEP);if(fastCatchup&&arrivalWindow(race)){acc=0;break}}
 return race.state==='running'?acc:0;
}
