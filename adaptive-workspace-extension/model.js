export const MIN_LABELS = 8;
export function freshModel() { return {weights: [0,0,0,0,0,0], samples: 0, positive: 0, negative: 0}; }
export function activation(item, now=Date.now()) {
 return Math.exp(-Math.LN2*Math.max(0,now-item.lastAccess)/3600000/(6+24*item.priority));
}
export function features(item, now=Date.now()) {
 return [1,Math.min(Math.max(0,now-item.lastAccess)/3600000/72,1),1-activation(item,now),item.priority,Math.min(Math.log1p(item.visits)/Math.log(21),1),Math.min((item.restores||0)/3,1)];
}
export function predict(model,x) {const z=model.weights.reduce((s,w,i)=>s+w*x[i],0);return 1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));}
export function learn(model,x,label) {
 if(x.length!==6||x.some(v=>!Number.isFinite(v))||![0,1].includes(label))throw Error('Invalid training example');
 const p=predict(model,x);
 return {weights:model.weights.map((w,i)=>w+.3*((label-p)*x[i]-(i?.01*w:0))),samples:model.samples+1,positive:model.positive+label,negative:model.negative+1-label};
}
export function ready(m){return m.samples>=MIN_LABELS&&m.positive>=2&&m.negative>=2;}
export function modelFor(state,id){let m=freshModel();for(const l of state.labels)if(l.workspaceId===id)m=learn(m,l.x,l.label);return m;}
export function recommendation(item,model,now=Date.now(),activeWorkspace=null) {
 const strength=activation(item,now),x=features(item,now),score=ready(model)?predict(model,x):null;
 const facts=`${Math.floor(Math.max(0,now-item.lastAccess)/3600000)}h since selection · ${item.visits} selections · ${item.priority<.3?'low':item.priority>.7?'high':'normal'} priority.`;
 if(item.pinned||item.active||item.audible||item.discardable===false)return {action:'protected',strength,score,reason:'Pinned, selected, playing audio, or marked non-discardable by Chrome.'};
 if(activeWorkspace&&item.workspaceId!==activeWorkspace)return {action:'other-task',strength,score,reason:'This tab belongs to another task. Switch workspaces to review it.'};
 if(item.keepUntil>now)return {action:'keep',strength,score,reason:'You marked this as needed soon; protected for 24 hours.'};
 if(score!==null){
  return {action:score>=.7?'archive':score<=.3?'keep':'review',strength,score,
   reason:facts+(score>.3&&score<.7?' Mixed evidence: not enough confidence to recommend archiving.':' Based on feedback from this workspace; relevance is not guaranteed.')};
 }
 return {action:strength<.18?'archive':'keep',strength,score:null,reason:facts+' Decay rule: this workspace needs 8 labels, including 2 Needed and 2 Done, before learning is used.'};
}
