(()=>{
'use strict';
const owner='439974580665188363',api='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/',main=document.getElementById('staffMain'),btn=document.getElementById('staffNotificationsBtn'),panel=document.getElementById('staffNotificationsPanel');
if(!main||!btn||!panel)return;
const $=id=>panel.querySelector('#'+id);
let auth=false,epoch=0,loading=false,saving=false,templates=[],current=null,state=null,dirty=false,newsLoaded=false;
const names={'major-updates':'Major Server Updates','changelogs':'Server Changelogs','official-announcements':'Official Event Announcements','official':'Official Voting Reminders','community-announcements':'Community Event Announcements','community-voting':'Community Voting Reminders','my-events':'My Event Reminders','results':'Competition Results'};
const visible=()=>auth&&!main.hidden&&!panel.hidden;
function status(msg,error=false){$('notifStatus').textContent=msg;$('notifStatus').dataset.error=String(error)}
function text(tag,value,cls=''){const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n}
function options(select,items){select.replaceChildren();for(const [value,label] of items){const o=text('option',label);o.value=value;select.append(o)}}
function clear(){epoch++;auth=false;btn.hidden=true;panel.hidden=true;btn.setAttribute('aria-pressed','false');templates=[];current=null;state=null;dirty=false;newsLoaded=false;loading=false;saving=false;$('notifBody').value='';$('notifPreview').textContent='';$('notifNews').replaceChildren();$('notifCounts').replaceChildren();$('notifDeliveryCounts').replaceChildren();$('notifCategory').replaceChildren();$('notifTokens').replaceChildren();status('')}
async function request(path,payload=null){
 const gen=epoch;const r=await fetch(api+path,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(20000),...(payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
 const data=await r.json().catch(()=>({}));
 if(gen!==epoch||!auth)throw Error('Authorization changed.');if(r.status===401||r.status===403){clear();throw Error('Notification management is owner-only.')}
 if(!r.ok)throw Error(data.error||'Notification service unavailable.');return data;
}
function authorized(){window.jmcSession?.().then(async d=>{if(!main.hidden&&d?.user?.id===owner&&d.user.in_jmc_discord===true&&window.jmcStaffEligible(d)){auth=true;try{const result=await request('notification-templates');if(!auth||!Array.isArray(result.templates))return;btn.hidden=false;if(location.hash==='#notifications')btn.click()}catch{clear()}}else clear()}).catch(clear)}
document.addEventListener('jmc:staff-authorized',authorized);document.addEventListener('jmc:staff-clear',clear);
function setBusy(b){saving=b;panel.querySelectorAll('[data-notif-action]').forEach(e=>e.disabled=b);$('notifCategory').disabled=b;$('notifBody').readOnly=b;if(!b){$('notifTest').disabled=!state?.configured||!state?.enabled;$('notifScheduleTest').disabled=!state?.configured||!state?.enabled||['queued','sending'].includes(state?.admin?.scheduledTest?.status)}}
function isDirty(){return current&&$('notifBody').value!==current.body}
function preview(){
 const body=$('notifBody').value,category=current?.category;
 const now=new Date(Date.now()+3600000).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
 const sample={title:['major-updates','changelogs'].includes(category)?'Example server update':'Example JMC event',host:'ExamplePlayer',server:'Survival',start:now,deadline:now,relative:'in an hour',link:'https://justminecraft.org/'+(['major-updates','changelogs'].includes(category)?'news/':'events/')};
 let message=body.replace(/\{([a-z-]+)\}/g,(m,k)=>sample[k]??m);
 if(!body.includes('{link}'))message+='\n'+sample.link;
 const out=$('notifPreview');out.replaceChildren();for(const part of (message+'\nManage notifications: https://justminecraft.org/events/#notifications').split(/(\*\*[^*\n]+\*\*)/g)){if(part.startsWith('**')&&part.endsWith('**'))out.append(text('strong',part.slice(2,-2)));else out.append(document.createTextNode(part))}
 $('notifLength').textContent=body.length+' / 1000';
 $('notifSave').disabled=saving||!isDirty();dirty=!!isDirty();
}
function select(category){
 current=templates.find(t=>t.category===category)||null;if(!current)return;
 $('notifCategory').value=current.category;$('notifBody').value=current.body;
 $('notifTokens').replaceChildren(...current.tokens.map(key=>{const b=text('button','{'+key+'}','template-token');b.type='button';b.onclick=()=>{const f=$('notifBody');if(f.readOnly)return;f.setRangeText('{'+key+'}',f.selectionStart,f.selectionEnd,'end');f.focus();preview()};return b}));preview();
}
function applyTemplates(data,category){
 templates=data.templates||[];options($('notifCategory'),templates.map(t=>[t.category,t.label]));select(category||templates[0]?.category);
}
function applyState(d){
 state=d.reminders;const r=state;
 $('notifEnabled').checked=r.enabled;$('notifEnabled').disabled=!r.configured;
 $('notifLong').value=r.longMinutes;$('notifShort').value=r.shortMinutes;$('notifVote').value=r.votingMinutes;
 $('notifRuntime').textContent=(r.configured?'Bot configured':'Bot not configured')+' · '+(r.admin?.lastStatus||'Unknown')+(r.admin?.lastRun?' · Last check '+new Date(r.admin.lastRun).toLocaleString():'');
 $('notifTest').disabled=!r.configured||!r.enabled;$('notifScheduleTest').disabled=!r.configured||!r.enabled||['queued','sending'].includes(r.admin?.scheduledTest?.status);
 $('notifScheduled').textContent=r.admin?.scheduledTest?'Scheduled test: '+r.admin.scheduledTest.status:'No scheduled test yet.';
 function countRows(el,rows){el.replaceChildren();for(const [label,total] of rows)el.append(text('span',label),text('strong',String(total)))}
 const counts=new Map(d.preferences.map(x=>[x.target,x.total]));countRows($('notifCounts'),Object.entries(names).map(([k,v])=>[v,counts.get(k)||0]));
 const deliveries=new Map();for(const x of d.deliveries)deliveries.set(x.status,(deliveries.get(x.status)||0)+x.total);
 countRows($('notifDeliveryCounts'),['sent','retry','blocked','failed','skipped','claimed'].map(k=>[({sent:'Delivered',retry:'Retry pending',blocked:'DM blocked',failed:'Failed',skipped:'Skipped',claimed:'Claimed'})[k],deliveries.get(k)||0]));
}
async function load(){
 if(loading||!visible())return;loading=true;status('Loading notification settings…');
 try{const [d,t]=await Promise.all([request('notification-admin'),request('notification-templates')]);if(!visible())return;applyState(d);applyTemplates(t,current?.category);$('notifContent').hidden=false;status('')}
 catch(e){if(auth){$('notifContent').hidden=true;status(e.message+' If the new Worker has not been deployed yet, use Events → Manage.',true)}}finally{loading=false}
}
btn.onclick=()=>{if(!auth||main.hidden)return;for(const p of main.querySelectorAll('[data-staff-view]'))p.hidden=p!==panel;for(const b of main.querySelectorAll('.staff-view-nav button[id]'))b.setAttribute('aria-pressed',String(b===btn));history.replaceState(null,'','#notifications');if(!state||!templates.length)load()};
for(const other of main.querySelectorAll('.staff-view-nav button[id]'))if(other!==btn)other.addEventListener('click',()=>{if(location.hash==='#notifications')history.replaceState(null,'',location.pathname+location.search)});
$('notifCategory').onchange=e=>{if(isDirty()&&!confirm('Discard unsaved template changes?')){e.target.value=current.category;return}select(e.target.value)};
$('notifBody').oninput=preview;
$('notifReset').onclick=()=>{if(current){$('notifBody').value=current.defaultBody;preview()}};
$('notifRefresh').onclick=()=>{if(!dirty||confirm('Discard unsaved template changes?')){state=null;load()}};
async function act(fn){if(!visible()||saving)return;setBusy(true);status('Working…');try{await fn();}catch(e){if(auth)status(e.message,true)}finally{setBusy(false);if(current)preview()}}
$('notifTemplateForm').onsubmit=e=>{e.preventDefault();if(!current)return;act(async()=>{let category=current.category;applyTemplates(await request('action',{action:'notification.template.save',category,body:$('notifBody').value,revision:current.revision}),category);status('Template saved. Future notifications use this wording.')})};
$('notifTest').onclick=()=>{if(current&&confirm('Send this template with sample data only to your own Discord account?'))act(async()=>{await request('action',{action:'reminder.test',category:current.category,body:$('notifBody').value});status('Private template test sent. Check your Discord DMs.')})};
$('notifScheduleTest').onclick=()=>{if(confirm('Schedule one private diagnostic DM to your account only?'))act(async()=>{const x=await request('action',{action:'reminder.test.schedule'});$('notifScheduled').textContent='Scheduled test: '+x.test.status;status('Private scheduler test queued.')})};
$('notifCheckTest').onclick=()=>act(async()=>{const x=await request('reminder-test-status');$('notifScheduled').textContent='Scheduled test: '+(x.test?.status||'None');status('Status checked.')});
$('notifSettingsForm').onsubmit=e=>{e.preventDefault();if(!state)return;act(async()=>{await request('action',{action:'reminder.settings',revision:state.admin.revision,enabled:$('notifEnabled').checked,longMinutes:Number($('notifLong').value),shortMinutes:Number($('notifShort').value),votingMinutes:Number($('notifVote').value)});applyState(await request('notification-admin'));status('Delivery settings saved.')})};
async function loadNews(){
 const {posts}=await request('notification-news');const box=$('notifNews');box.replaceChildren();
 for(const p of posts){const row=document.createElement('div');row.className='notification-card';row.append(text('strong',p.title),text('p',p.category));if(p.queued){row.append(text('p','Already queued: '+(names[p.queued]||p.queued)));}else{
 const select=document.createElement('select');select.setAttribute('aria-label','Notification category for '+p.title);options(select,Object.entries(names).filter(([k])=>['major-updates','changelogs','official-announcements'].includes(k)));
 const send=text('button','Queue Notification','primary');send.type='button';send.onclick=()=>{const category=select.value;if(confirm('Queue "'+p.title+'" for existing '+names[category]+' subscribers? This post can only be queued once.'))act(async()=>{await request('action',{action:'reminder.news',id:p.id,category});status('Notification queued for opted-in players.');await loadNews()})};row.append(select,send)
 }box.append(row)}if(!posts.length)box.append(text('p','No published news posts.'));newsLoaded=true;
}
$('notifLoadNews').onclick=()=>act(async()=>{await loadNews();status('Published posts loaded.')});
})();
