import test from 'node:test';
import assert from 'node:assert/strict';
import {createUpdateController,isNewRelease} from '../updates.js';
const current={version:'0.3.1',revision:'0.3.1-aaa'};
const remote={version:'0.3.2',revision:'0.3.2-bbb'};
test('reconhece revisão de conteúdo ou nova versão, rejeita versões anteriores e manifestos inválidos',()=>{
 assert(isNewRelease(current,remote));
 assert(isNewRelease(current,{...current,revision:'0.3.1-bbb'}));
 assert(!isNewRelease(current,current));
 assert(!isNewRelease(current,{version:'0.3.0',revision:'0.3.0-ccc'}));
 assert(!isNewRelease(current,{version:'0.3.2',revision:'https://example.com'}));
 assert(!isNewRelease(current,null));
});
test('atualiza automaticamente uma única vez em pré-largada livre',async()=>{
 let loaded=0,notified=0;
 const u=createUpdateController({current,load:async()=>remote,canReload:()=>true,notify:()=>notified++,reload:r=>{assert.deepEqual(r,remote);loaded++}});
 await u.check();await u.check();u.applyIfSafe();
 assert.equal(loaded,1);assert.equal(notified,0);
});
test('preserva sessão em andamento ou configuração aberta; aplica assim que liberar',async()=>{
 let safe=false,loaded=0,notified=0;
 const u=createUpdateController({current,load:async()=>remote,canReload:()=>safe,notify:()=>notified++,reload:()=>loaded++});
 await u.check();await u.check();
 assert.equal(notified,1);assert.equal(loaded,0);assert(!u.applyIfSafe());
 safe=true;assert(u.applyIfSafe());assert.equal(loaded,1);
});
test('falha de rede não bloqueia a partida; descobre atualização em nova verificação',async()=>{
 let offline=true,loaded=0;
 const u=createUpdateController({current,load:async()=>{if(offline)throw Error('offline');return remote},canReload:()=>true,notify:()=>{},reload:()=>loaded++});
 await u.check();assert.equal(loaded,0);
 offline=false;await u.check();assert.equal(loaded,1);
});
test('permite nova tentativa quando a publicação ainda está sendo propagada',async()=>{
 let allow=false,loaded=0;
 const u=createUpdateController({current,load:async()=>remote,canReload:()=>true,notify:()=>{},reload:()=>{if(!allow)return false;loaded++;return true}});
 await u.check();assert(!u.applyIfSafe());allow=true;assert(u.applyIfSafe());assert.equal(loaded,1);
});
