import {features} from './model.js';
import {initial,migrate,addLabel,recordRestore,markMistake} from './state.js';
import {isColor} from './theme.js';
let queue=Promise.resolve();
function serialize(task){const result=queue.then(task);queue=result.catch(()=>{});return result;}
async function read(){return migrate((await chrome.storage.local.get('workspace')).workspace);}
async function write(s){await chrome.storage.local.set({workspace:s});}
function eligible(t){return !t.incognito&&/^https?:\/\//.test(t.url||'')&&Number.isInteger(t.id);}
function update(s,tab,access=false){
 if(!eligible(tab)){delete s.items[tab.id];return;}
 const old=s.items[tab.id],same=old&&old.url===tab.url;
 const i=same?old:{id:tab.id,url:tab.url,title:tab.title||tab.url,priority:.5,visits:1,restores:0,created:Date.now(),lastAccess:Date.now(),workspaceId:s.activeWorkspace};
 if(same&&access){i.lastAccess=Date.now();i.visits++;}
 Object.assign(i,{title:tab.title||i.title,pinned:!!tab.pinned,active:!!tab.active,audible:!!tab.audible,discardable:tab.autoDiscardable!==false});s.items[tab.id]=i;
}
async function sync(s){const tabs=await chrome.tabs.query({}),ids=new Set();for(const t of tabs)if(eligible(t)){ids.add(String(t.id));update(s,t);}for(const id of Object.keys(s.items))if(!ids.has(id))delete s.items[id];}
function validWorkspace(s,id){if(!s.workspaces.some(w=>w.id===id))throw Error('Workspace not found');}
async function handle(msg){
 let s=await read();
 if(msg.type==='START'){s.tracking=true;await sync(s);}
 else if(msg.type==='PAUSE')s.tracking=false;
 else if(msg.type==='THEME'){
  if(!isColor(msg.accent)||!isColor(msg.background))throw Error('Use six-digit hex colors');s.theme={accent:msg.accent,background:msg.background};
 }
 else if(msg.type==='CREATE_WORKSPACE'){
  const name=String(msg.name||'').trim();if(!name||name.length>40)throw Error('Workspace name must be 1–40 characters');
  if(s.workspaces.length>=20)throw Error('Limit: 20 workspaces');
  if(s.workspaces.some(w=>w.name.toLowerCase()===name.toLowerCase()))throw Error('That workspace already exists');
  const id='task-'+s.nextWorkspace++;s.workspaces.push({id,name});s.activeWorkspace=id;
 }
 else if(msg.type==='SWITCH_WORKSPACE'){validWorkspace(s,msg.id);s.activeWorkspace=msg.id;}
 else if(msg.type==='RESET_MODEL'){
  s.labels=s.labels.filter(l=>l.workspaceId!==s.activeWorkspace);for(const a of s.archives)if(a.workspaceId===s.activeWorkspace)a.labelId=null;
 }
 else if(msg.type==='CLEAR'){await chrome.storage.local.remove('workspace');return {ok:true,state:initial()};}
 else if(msg.type==='RESTORE'){
  const a=s.archives.find(a=>a.id===msg.id);if(!a||!/^https?:\/\//.test(a.url))throw Error('Archived item not found');
  const tab=await chrome.tabs.create({url:a.url,active:true});
  if(msg.mistake===true)markMistake(s,a);
  recordRestore(s,a);
  if(s.tracking){update(s,tab);Object.assign(s.items[tab.id],{priority:a.priority,restores:(a.restores||0)+1,workspaceId:a.workspaceId,keepUntil:Date.now()+86400000});}
  s.archives=s.archives.filter(x=>x.id!==a.id);
 }
 else if(['NEEDED','KEEP','ARCHIVE','PRIORITY','ASSIGN'].includes(msg.type)){
  if(!s.tracking)throw Error('Start tracking first');
  const tab=await chrome.tabs.get(Number(msg.id)),prior=s.items[msg.id];
  if(!prior||tab.url!==prior.url||!eligible(tab))throw Error('Tab changed; refresh the panel');
  update(s,tab);const i=s.items[msg.id];
  if(msg.type==='ASSIGN'){validWorkspace(s,msg.workspaceId);i.workspaceId=msg.workspaceId;}
  else if(msg.type==='PRIORITY'){if(![.1,.5,.9].includes(msg.value))throw Error('Invalid priority');i.priority=msg.value;}
  else if(msg.type==='NEEDED'||msg.type==='KEEP'){addLabel(s,i,features(i),0,'needed-soon');i.keepUntil=Date.now()+86400000;}
  else{
   if(i.workspaceId!==s.activeWorkspace)throw Error('Switch to this tab’s workspace before archiving');
   if(i.pinned||i.active||i.audible||!i.discardable)throw Error('This tab is protected; choose another tab');
   if(s.archives.length>=300)throw Error('Archive full; restore items before archiving more');
   const x=features(i),a={id:s.nextArchive++,url:i.url,title:i.title,priority:i.priority,restores:i.restores,workspaceId:i.workspaceId,archivedAt:Date.now(),features:x,pending:true};
   s.archives.unshift(a);await write(s);
   try{await chrome.tabs.remove(tab.id);}catch(e){s.archives=s.archives.filter(v=>v.id!==a.id);await write(s);throw e;}
   a.pending=false;a.labelId=addLabel(s,i,x,1,'done-for-now',a.id);delete s.items[msg.id];
  }
 }
 else if(msg.type!=='GET')throw Error('Unknown request');
 if(s.tracking)await sync(s);await write(s);return {ok:true,state:s};
}
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{if(sender.id!==chrome.runtime.id)return;serialize(()=>handle(msg)).then(respond,e=>respond({ok:false,error:e.message}));return true;});
function event(task){serialize(async()=>{const s=await read();if(!s.tracking)return;await task(s);await write(s);}).catch(console.error);}
chrome.tabs.onActivated.addListener(({tabId})=>event(async s=>{const tab=await chrome.tabs.get(tabId);update(s,tab,true);}));
chrome.tabs.onUpdated.addListener((id,change,tab)=>event(async s=>update(s,tab)));
chrome.tabs.onRemoved.addListener(id=>event(async s=>{delete s.items[id];}));
chrome.runtime.onInstalled.addListener(()=>chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}));
chrome.runtime.onStartup.addListener(()=>chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}));
