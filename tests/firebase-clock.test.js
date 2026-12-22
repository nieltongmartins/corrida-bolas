import test from 'node:test';
import assert from 'node:assert/strict';
import {readServerOffset,createRemoteRoom} from '../studio-firebase.js';
test('relógio Firebase usa escuta única do nó virtual, sem GET remoto',async()=>{
 const client={db:{},ref:(_db,path)=>path,get:()=>{throw Error('GET indevido')},onValue:(path,ok,err,opts)=>{assert.equal(path,'.info/serverTimeOffset');assert.equal(opts.onlyOnce,true);ok({val:()=>123})}};
 assert.equal(await readServerOffset(client),123);
});
test('falhas de leitura do relógio são propagadas',async()=>{
 const client={db:{},ref:(_db,path)=>path,onValue:(_path,_ok,err)=>err(Error('offline'))};
 await assert.rejects(readServerOffset(client),/offline/);
});

test('sala só está pronta após confirmação de gravação inicial',async()=>{
 let release,done=false;
 const client={uid:'owner',db:{},ref:(_db,path)=>path,onValue:(_path,ok)=>ok({val:()=>200}),set:(path,data)=>{
  assert.equal(path,'marbleRooms/test');assert.deepEqual(data,{owner:'owner',expires:1000+200+8*3600000-30000,online:false});
  return new Promise(resolve=>release=resolve);
 }};
 const pending=createRemoteRoom(client,'test',()=>1000).then(r=>{done=true;return r});
 await Promise.resolve();assert.equal(done,false);release();
 assert.deepEqual(await pending,{offset:200,expires:1000+200+8*3600000-30000});
});
