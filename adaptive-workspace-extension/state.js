import {freshModel,learn} from './model.js';
import {PRESETS,isColor} from './theme.js';
export function initial(){return {version:2,tracking:false,items:{},archives:[],labels:[],nextArchive:1,nextWorkspace:1,workspaces:[{id:'inbox',name:'Inbox'}],activeWorkspace:'inbox',theme:{...PRESETS.forest},outcomes:[]};}
export function migrate(input){
 if(!input)return initial();
 const s={...initial(),...input,version:2};
 s.workspaces=input.workspaces?.length?input.workspaces:[{id:'inbox',name:'Inbox'}];
 if(!s.workspaces.some(w=>w.id===s.activeWorkspace))s.activeWorkspace='inbox';
 s.theme=isColor(input.theme?.accent)&&isColor(input.theme?.background)?input.theme:{...PRESETS.forest};
 for(const i of Object.values(s.items))i.workspaceId ||= 'inbox';
 for(const a of s.archives)a.workspaceId ||= 'inbox';
 for(const l of s.labels)l.workspaceId ||= 'inbox';
 delete s.model;return s;
}
export function addLabel(s,item,x,label,source,archiveId=null){
 const now=Date.now();
 // Avoid accidental repeated clicks being treated as independent examples.
 if(s.labels.some(l=>l.itemKey===item.url&&l.workspaceId===item.workspaceId&&l.label===label&&now-l.time<600000))return null;
 const id=s.labels.length?s.labels.at(-1).id+1:1;
 s.labels.push({id,x,label,source,workspaceId:item.workspaceId,itemKey:item.url,archiveId,time:now});
 if(s.labels.length>500)s.labels.shift();return id;
}
export function recordRestore(s,a,now=Date.now()){
 const hours=Math.max(0,now-a.archivedAt)/3600000;
 const result={archiveId:a.id,workspaceId:a.workspaceId,kind:'restored',delayHours:hours,time:now};
 s.outcomes.push(result);if(s.outcomes.length>500)s.outcomes.shift();
 // Restoration alone is NOT a label: reopening a useful archive can be a success.
 return result;
}
export function markMistake(s,a){
 const l=s.labels.find(l=>l.id===a.labelId);
 if(l){l.label=0;l.source='wrong-suggestion';}
 else if(a.features)addLabel(s,{url:a.url,workspaceId:a.workspaceId},a.features,0,'wrong-suggestion',a.id);
 s.outcomes.push({archiveId:a.id,workspaceId:a.workspaceId,kind:'explicit-mistake',time:Date.now()});
 if(s.outcomes.length>500)s.outcomes.shift();
}
export function compareFeedback(labels,workspaceId){
 const data=labels.filter(l=>l.workspaceId===workspaceId);let m=freshModel();
 const result={count:data.length,baseline:{decisions:0,wrong:0,falseArchive:0},decay:{decisions:0,wrong:0,falseArchive:0},learned:{decisions:0,wrong:0,falseArchive:0},review:0};
 for(const l of data){
  const baseline=l.x[1]>=24/72?1:0,decay=l.x[2]>.82?1:0;
  for(const [name,p]of [['baseline',baseline],['decay',decay]]){result[name].decisions++;result[name].wrong+=p!==l.label;result[name].falseArchive+=p===1&&l.label===0;}
  if(m.samples>=8&&m.positive>=2&&m.negative>=2){const z=m.weights.reduce((s,w,i)=>s+w*l.x[i],0),p=1/(1+Math.exp(-z));if(p>=.7||p<=.3){const y=p>=.7?1:0;result.learned.decisions++;result.learned.wrong+=y!==l.label;result.learned.falseArchive+=y===1&&l.label===0;}else result.review++;}
  m=learn(m,l.x,l.label);
 }
 return result;
}
