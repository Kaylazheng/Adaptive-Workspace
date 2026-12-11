import {recommendation,ready,modelFor} from './model.js';
import {compareFeedback} from './state.js';
import {PRESETS,themeVars} from './theme.js';
const $=id=>document.getElementById(id);let state,view='active',busy=false;
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn,cls){const b=el('button',text,cls);b.addEventListener('click',fn);return b;}
function applyTheme(theme){for(const [k,v]of Object.entries(themeVars(theme)))document.documentElement.style.setProperty(k,v);}
async function send(type,data={}){
 if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);$('status').textContent='';
 try{const res=await chrome.runtime.sendMessage({type,...data});if(!res?.ok)throw Error(res?.error||'Extension unavailable');state=res.state;render();}
 catch(e){$('status').textContent=e.message;}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}
}
function selectOptions(select,options,value){select.replaceChildren();for(const [id,name]of options){const o=el('option',name);o.value=id;o.selected=String(value)===String(id);select.append(o);}}
function renderEvaluation(){
 const e=compareFeedback(state.labels,state.activeWorkspace),root=$('evaluation');root.replaceChildren();
 if(!e.count){root.append(el('p','No feedback yet. Comparisons appear as you label tabs.','detail'));return;}
 const table=el('table'),row=el('tr');for(const t of ['Method','Decisions','Disagreements','Wrong archive'])row.append(el('th',t));const thead=el('thead');thead.append(row);table.append(thead);const body=el('tbody');
 for(const [key,name]of [['baseline','24h inactivity'],['decay','Priority decay'],['learned','Personal model']]){const r=el('tr');for(const v of [name,e[key].decisions,e[key].wrong,e[key].falseArchive])r.append(el('td',v));body.append(r);}table.append(body);root.append(table,el('p',`Model abstained on ${e.review} mixed-evidence examples after warm-up. Methods have different decision counts; compare coverage as well as errors.`,'detail'));
 const outcomes=state.outcomes.filter(o=>o.workspaceId===state.activeWorkspace),restores=outcomes.filter(o=>o.kind==='restored');
 root.append(el('p',`${restores.length} restores · ${restores.filter(o=>o.delayHours<1).length} within 1 hour · ${restores.filter(o=>o.delayHours>=24).length} after 24 hours · ${outcomes.filter(o=>o.kind==='explicit-mistake').length} explicitly marked mistakes. Restoring alone is not a mistake.`,'detail'));
}
function render(){
 applyTheme(state.theme);$('accent').value=state.theme.accent;$('background').value=state.theme.background;
 for(const p of $('presets').children)p.setAttribute('aria-pressed',p.dataset.accent===state.theme.accent&&p.dataset.background===state.theme.background);
 selectOptions($('workspace'),state.workspaces.map(w=>[w.id,w.name]),state.activeWorkspace);
 $('tracking').textContent=state.tracking?'Pause tracking':'Start tracking';
 const m=modelFor(state,state.activeWorkspace);$('badge').textContent=ready(m)?'Personal model':'Starting out';
 $('modelText').textContent=`${m.samples} labels · ${m.negative} Needed · ${m.positive} Done. `+(ready(m)?'Learning from this task only. Mixed evidence gets a review label, not an archive suggestion.':'Using decay until there are 8 labels, including 2 Needed and 2 Done. Restoring alone does not change a training label.');
 renderEvaluation();
 const task=state.activeWorkspace,all=$('allTasks').checked;
 let active=Object.values(state.items).filter(i=>all||i.workspaceId===task),archives=state.archives.filter(i=>all||i.workspaceId===task);
 $('activeCount').textContent=active.length;$('archiveCount').textContent=archives.length;
 $('activeView').setAttribute('aria-pressed',view==='active');$('archiveView').setAttribute('aria-pressed',view==='archive');
 const root=$('items');root.replaceChildren();const q=$('search').value.toLowerCase();
 let items=(view==='active'?active:archives).filter(i=>(i.title+' '+i.url).toLowerCase().includes(q));
 const rec=i=>recommendation(i,modelFor(state,i.workspaceId),Date.now(),task);
 if(view==='active')items.sort((a,b)=>$('sort').value==='recent'?b.lastAccess-a.lastAccess:Number(rec(b).action==='archive')-Number(rec(a).action==='archive')||a.lastAccess-b.lastAccess);
 if(!items.length){root.append(el('p',!state.tracking?'Start tracking to add open web tabs.':view==='archive'?'No archived tabs for this task.':all?'No matching tabs.':'No tabs in this task yet. Enable All tasks to move existing tabs here, or open a new web tab.','empty'));return;}
 for(const i of items){
  const card=el('article',undefined,'card');card.append(el('h3',i.title),el('div',new URL(i.url).hostname+' · '+(state.workspaces.find(w=>w.id===i.workspaceId)?.name||'Inbox'),'domain'));
  if(view==='archive'){
   card.append(el('p',`Saved ${new Date(i.archivedAt).toLocaleString()}. Restore reopens the URL, not page state.`,'detail'));
   const a=el('div',undefined,'actions');a.append(button('Restore',()=>send('RESTORE',{id:i.id})),button('Wrong suggestion · restore',()=>send('RESTORE',{id:i.id,mistake:true}),'secondary'));card.append(a);root.append(card);continue;
  }
  const r=rec(i),meter=el('div',undefined,'meter'),fill=el('i');fill.style.width=`${Math.round(r.strength*100)}%`;meter.append(fill);
  const labels={archive:'Archive suggested',protected:'Protected',keep:'Keep visible',review:'Review · mixed evidence','other-task':'Other task'};
  card.append(meter,el('div',`${Math.round(r.strength*100)}% activation · ${labels[r.action]}`,'detail'),el('p',r.reason,'detail'));
  const assignment=el('div',undefined,'assignment');
  for(const [title,options,value,fn]of [
   ['Priority',[[.1,'Low'],[.5,'Normal'],[.9,'High']],i.priority,v=>send('PRIORITY',{id:i.id,value:Number(v)})],
   ['Task',state.workspaces.map(w=>[w.id,w.name]),i.workspaceId,v=>send('ASSIGN',{id:i.id,workspaceId:v})]
  ]){const l=el('label',title),select=el('select');select.setAttribute('aria-label',`${title} for ${i.title}`);selectOptions(select,options,value);select.disabled=!state.tracking;select.onchange=()=>fn(select.value);l.append(select);assignment.append(l);}card.append(assignment);
  const a=el('div',undefined,'actions');a.append(button('Open',async()=>{try{await chrome.tabs.update(i.id,{active:true});await send('GET');}catch(e){$('status').textContent=e.message;}},'secondary'));
  if(state.tracking&&i.workspaceId===task){a.append(button('Needed soon',()=>send('NEEDED',{id:i.id}),'secondary'));if(r.action!=='protected')a.append(button('Done for now…',()=>{if(confirm(`Save “${i.title}” and close the tab? Unsaved work is not preserved. This teaches that you are done for now, not that the page is unimportant.`))send('ARCHIVE',{id:i.id});}));}
  card.append(a);root.append(card);
 }
}
for(const [name,t]of Object.entries(PRESETS)){const b=button('',()=>send('THEME',t),'preset');b.title=name;b.setAttribute('aria-label',`${name} colors`);b.dataset.accent=t.accent;b.dataset.background=t.background;b.style.background=t.accent;$('presets').append(b);}
for(const id of ['accent','background'])$(id).oninput=()=>applyTheme({accent:$('accent').value,background:$('background').value});
$('saveTheme').onclick=()=>send('THEME',{accent:$('accent').value,background:$('background').value});
$('tracking').onclick=()=>send(state?.tracking?'PAUSE':'START');$('refresh').onclick=()=>send('GET');
$('newWorkspace').onclick=()=>{const name=prompt('Name this task (for example, Job applications):');if(name!==null)send('CREATE_WORKSPACE',{name});};
$('workspace').onchange=()=>send('SWITCH_WORKSPACE',{id:$('workspace').value});
$('activeView').onclick=()=>{view='active';render();};$('archiveView').onclick=()=>{view='archive';render();};
for(const id of ['search','sort','allTasks'])$(id).addEventListener(id==='search'?'input':'change',()=>state&&render());
$('reset').onclick=()=>{if(confirm('Reset learning for this task? Saved tabs and other workspaces remain.'))send('RESET_MODEL');};
$('clear').onclick=()=>{if(confirm('Delete saved URLs, tasks, feedback, colors, and model? Open tabs remain.'))send('CLEAR');};
send('GET');
// Do not interrupt the user's appearance editing or open menus with automatic re-renders.
setInterval(()=>{if(!busy&&!document.querySelector('.settings[open]')&&!['SELECT','INPUT'].includes(document.activeElement?.tagName))send('GET');},30000);
