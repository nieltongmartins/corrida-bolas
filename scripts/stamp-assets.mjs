// Generates a new URL revision whenever a deployed game asset changes.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=name=>readFileSync(resolve(root,name),'utf8');
const write=(name,value)=>writeFileSync(resolve(root,name),value);
const {version}=JSON.parse(read('package.json'));
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Versão inválida no package.json');
const modules=['app.js','physics.js','renderer.js','broadcast.js','playback.js','updates.js','replay.js','championship.js','circuits.js','grand-prix.js','battle.js'];
const files=['style.css',...modules];
const html=read('index.html');
const begin='<!-- release:begin -->',end='<!-- release:end -->';
const block=/<!-- release:begin -->[\s\S]*?<!-- release:end -->/;
const entry=/<script type="module" src="app\.js(?:\?v=[^"]+)?"><\/script>/;
const badge=/<span class="build">V[^<]+<\/span>/;
if(!block.test(html)||!entry.test(html)||!badge.test(html))throw Error('Marcadores da versão ausentes no HTML');
const normalized=html.replace(block,begin+end).replace(entry,'<script type="module" src="app.js"></script>').replace(badge,'<span class="build"></span>');
const hash=createHash('sha256').update(version).update(normalized);
for(const file of files)hash.update('\0'+file+'\0'+read(file));
const revision=version+'-'+hash.digest('hex').slice(0,12);
const imports=Object.fromEntries(modules.map(file=>['./'+file,'./'+file+'?v='+revision]));
const stampedBlock=[begin,
 `<meta name="app-version" content="${version}">`,
 `<meta name="app-revision" content="${revision}">`,
 `<link rel="stylesheet" href="style.css?v=${revision}">`,
 `<script type="importmap">${JSON.stringify({imports})}</script>`,
 end].join('\n');
const expected={
 'index.html':html.replace(block,stampedBlock).replace(entry,`<script type="module" src="app.js?v=${revision}"></script>`).replace(badge,`<span class="build">V${version}</span>`),
 'release.json':JSON.stringify({version,revision},null,2)+'\n'
};
let stale=false;
for(const [name,value] of Object.entries(expected)){
 if(process.argv.includes('--check')){
  let actual;try{actual=read(name)}catch{}
  if(actual!==value){console.error(name+' desatualizado. Execute npm run release:assets.');stale=true}
 }else write(name,value)
}
if(stale)process.exitCode=1;
else console.log('Revisão dos arquivos: '+revision);
