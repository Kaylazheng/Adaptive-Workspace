import test from 'node:test';
import assert from 'node:assert/strict';
import {activation,features,freshModel,learn,predict,ready,recommendation} from '../model.js';
const now=1000000000;
const item={lastAccess:now,priority:0,visits:1,restores:0,pinned:false,active:false,audible:false,discardable:true};
test('decay half-life and feature bounds',()=>{
 assert.ok(Math.abs(activation(item,now+6*3600000)-.5)<1e-10);
 assert.equal(activation(item,now-100),1);
 assert.ok(features({...item,visits:1000},now+1e12).every(x=>x>=0&&x<=1));
});
test('online model learns opposing explicit feedback',()=>{
 let m=freshModel(); const old=[1,1,1,.1,.1,0],needed=[1,0,0,.9,1,1];
 for(let n=0;n<60;n++){m=learn(m,old,1);m=learn(m,needed,0);}
 assert.ok(ready(m));assert.ok(predict(m,old)>.8);assert.ok(predict(m,needed)<.2);
 assert.equal(m.samples,120);assert.equal(m.positive,60);assert.equal(m.negative,60);
 assert.throws(()=>learn(m,[1],1));
});
test('cold start requires both classes and protects selected/pinned tabs',()=>{
 let m=freshModel();for(let i=0;i<8;i++)m=learn(m,features(item),1);
 assert.equal(ready(m),false);
 const old={...item,lastAccess:now-100*3600000};
 assert.equal(recommendation(old,m,now).action,'archive');
 for(const key of ['pinned','active','audible'])assert.equal(recommendation({...old,[key]:true},m,now).action,'protected');
 assert.equal(recommendation({...old,discardable:false},m,now).action,'protected');
 assert.equal(recommendation({...old,keepUntil:now+1000},m,now).action,'keep');
});
