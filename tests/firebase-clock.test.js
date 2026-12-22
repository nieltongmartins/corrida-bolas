import test from 'node:test';
import assert from 'node:assert/strict';
import {readServerOffset} from '../studio-firebase.js';
test('relógio Firebase usa escuta única do nó virtual, sem GET remoto',async()=>{
 const client={db:{},ref:(_db,path)=>path,get:()=>{throw Error('GET indevido')},onValue:(path,ok,err,opts)=>{assert.equal(path,'.info/serverTimeOffset');assert.equal(opts.onlyOnce,true);ok({val:()=>123})}};
 assert.equal(await readServerOffset(client),123);
});
test('falhas de leitura do relógio são propagadas',async()=>{
 const client={db:{},ref:(_db,path)=>path,onValue:(_path,_ok,err)=>err(Error('offline'))};
 await assert.rejects(readServerOffset(client),/offline/);
});
