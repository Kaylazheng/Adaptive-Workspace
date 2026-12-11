import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,migrate,addLabel,recordRestore,markMistake,compareFeedback} from '../state.js';
import {freshModel,modelFor,recommendation} from '../model.js';
import {PRESETS,themeVars,contrast,isColor} from '../theme.js';
test('upgrade keeps old tabs and archives, and moves labels into Inbox',()=>{
 const s=migrate({version:1,tracking:true,items:{1:{id:1,url:'https://a.org'}},archives:[{id:1,url:'https://b.org'}],labels:[{id:1,x:[1,1,1,0,0,0],label:1}],model:freshModel()});
 assert.equal(s.version,2);assert.equal(s.items[1].workspaceId,'inbox');assert.equal(s.archives[0].workspaceId,'inbox');assert.equal(modelFor(s,'inbox').positive,1);assert.equal(s.model,undefined);
});
test('restore records elapsed time without treating retrieval as an error',()=>{
 const s=initial(),i={url:'https://a.org',workspaceId:'inbox'},x=[1,1,1,0,0,0];const id=addLabel(s,i,x,1,'done');
 const a={id:5,url:i.url,workspaceId:'inbox',archivedAt:1000,features:x,labelId:id};
 recordRestore(s,a,1000+48*3600000);assert.equal(s.outcomes[0].delayHours,48);assert.equal(s.labels[0].label,1);
 markMistake(s,a);assert.equal(s.labels[0].label,0);assert.equal(s.labels[0].source,'wrong-suggestion');
});
test('model isolation and mixed-evidence abstention',()=>{
 const s=initial();for(let i=0;i<12;i++)s.labels.push({id:i,workspaceId:'a',x:[1,0,0,0,0,0],label:i%2,time:i});
 assert.equal(modelFor(s,'inbox').samples,0);
 const item={lastAccess:Date.now(),priority:.5,visits:1,restores:0,workspaceId:'b'};
 assert.equal(recommendation(item,modelFor(s,'a'),Date.now(),'a').action,'other-task');
 assert.equal(recommendation({...item,workspaceId:'a'},modelFor(s,'a')).action,'review');
});
test('feedback replay compares each example before model update',()=>{
 const x=[1,1,1,.1,.1,0],labels=Array.from({length:20},(_,i)=>({workspaceId:'a',x,label:i%2}));
 const result=compareFeedback(labels,'a');assert.equal(result.count,20);assert.equal(result.baseline.decisions,20);assert.equal(result.baseline.falseArchive,10);assert.equal(result.decay.falseArchive,10);
 assert.equal(result.learned.decisions+result.review,12);assert.equal(compareFeedback(labels,'b').count,0);
});
test('preset and extreme custom colors have readable body and button ink',()=>{
 for(const t of [...Object.values(PRESETS),{accent:'#ffffff',background:'#000000'},{accent:'#000000',background:'#ffffff'},{accent:'#ff00ff',background:'#00ff00'}]){
  const v=themeVars(t);assert.ok(contrast(v['--accent'],v['--button-ink'])>=4.5);assert.ok(contrast(v['--bg'],v['--ink'])>=4.5);
 }
 assert.equal(isColor('url(x)'),false);assert.equal(isColor('#aabbcc'),true);
});
