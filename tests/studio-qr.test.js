import test from 'node:test';
import assert from 'node:assert/strict';
import {drawPairingQR,clearPairingQR,showPairingQR} from '../studio-qr.js';
import {shareURL,readPair} from '../studio-state.js';

const config={apiKey:'AIzaSyDemo0123456789ABCDEFGHIJKLMN',authDomain:'marble-demo.firebaseapp.com',databaseURL:'https://marble-demo-default-rtdb.firebaseio.com',projectId:'marble-demo',appId:'1:123456789012:web:1234567890123456789012'};
const room='0123456789abcdef0123456789abcdef';
function fixture(){
 const rects=[],ctx={fillStyle:'',fillRect(x,y,w,h){rects.push([x,y,w,h,this.fillStyle])}};
 return {rects,canvas:{width:0,height:0,getContext:()=>ctx},panel:{hidden:true},hint:{textContent:''}};
}
function link(){
 // shareURL uses the real application URL and fragment format.
 const old=Object.getOwnPropertyDescriptor(globalThis,'location');
 Object.defineProperty(globalThis,'location',{configurable:true,value:{href:'https://nieltongmartins.github.io/corrida-bolas/'}});
 try{return shareURL('remote.html',room,config)}finally{if(old)Object.defineProperty(globalThis,'location',old);else delete globalThis.location}
}
test('QR usa o link completo de controle, com área branca de quatro módulos e pixels inteiros',()=>{
 const url=link(),pair=readPair(new URL(url).hash);
 assert.equal(pair.room,room);assert.deepEqual(pair.config,config);assert.match(url,/remote\.html#/);
 const {rects,canvas}=fixture(),n=drawPairingQR(canvas,url),size=(n+8)*5;
 assert.equal(canvas.width,size);assert.equal(canvas.height,size);
 assert.deepEqual(rects[0],[0,0,size,size,'#ffffff']);
 assert.ok(rects.length>1000);
 for(const [x,y,w,h,c] of rects.slice(1)){
  assert.ok(x>=20&&y>=20&&x+w<=size-20&&y+h<=size-20);
  assert.equal(x%5,0);assert.equal(y%5,0);assert.equal(w,5);assert.equal(h,5);assert.equal(c,'#000000');
 }
});
test('QR é ocultado e apagado ao encerrar sala; nova sessão gera novo código',()=>{
 const {rects,canvas,panel,hint}=fixture();
 assert.equal(showPairingQR(panel,canvas,hint,link()),true);
 assert.equal(panel.hidden,false);assert.equal(canvas.hidden,false);assert.match(hint.textContent,/Escaneie/);
 const first=JSON.stringify(rects);
 clearPairingQR(panel,canvas);assert.equal(panel.hidden,true);assert.equal(canvas.width,0);assert.equal(canvas.height,0);
 rects.length=0;
 assert.equal(showPairingQR(panel,canvas,hint,link().replace(room,'fedcba9876543210fedcba9876543210')),true);
 assert.notEqual(JSON.stringify(rects),first);
});
test('falha na geração do QR preserva alternativa de copiar o link',()=>{
 const {canvas,panel,hint}=fixture();canvas.getContext=()=>null;
 assert.equal(showPairingQR(panel,canvas,hint,link()),false);
 assert.equal(panel.hidden,false);assert.equal(canvas.hidden,true);assert.match(hint.textContent,/Copiar link/);
});
