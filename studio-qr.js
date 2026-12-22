import qrcode from './qrcode-vendor.js';

// A four-module quiet zone and integer pixel edges make a QR readable by phones.
export function drawPairingQR(canvas,link){
 if(typeof link!=='string'||!link)throw new Error('Link de pareamento inexistente.');
 const qr=qrcode(0,'M');
 qr.addData(link,'Byte');
 qr.make();
 const n=qr.getModuleCount(),scale=5,quiet=4,size=(n+quiet*2)*scale;
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw new Error('Canvas indisponível.');
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size,size);
 ctx.fillStyle='#000000';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);
 return n;
}

export function clearPairingQR(panel,canvas){
 panel.hidden=true;
 // Resizing resets the entire bitmap, including the old private room URL.
 canvas.width=canvas.height=0;
}

export function showPairingQR(panel,canvas,hint,link){
 panel.hidden=false;
 try{
  drawPairingQR(canvas,link);canvas.hidden=false;
  hint.textContent='Escaneie com a câmera do celular e autorize o controle neste computador.';
  return true;
 }catch{
  canvas.hidden=true;canvas.width=canvas.height=0;
  hint.textContent='Não foi possível gerar o QR Code. Use o botão Copiar link do controle.';
  return false;
 }
}
