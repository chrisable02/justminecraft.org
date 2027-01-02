(()=>{
'use strict';
const owner='439974580665188363',api='https://auth.justminecraft.org/preview/shopping-7c2e/api/';
const main=document.getElementById('staffMain'),panel=document.getElementById('staffNotificationsPanel'),button=document.getElementById('staffNotificationsBtn');
if(!main||!panel||!button)return;
const card=document.createElement('section');card.className='notification-card notification-wide';card.id='marketplaceNotifications';card.hidden=true;
card.innerHTML='<h3>Marketplace Message Templates</h3><p>These templates are used only for players who have opted into Shop Updates or Restock Alerts. Preview delivery remains paused.</p><p id="mpNotifCounts"></p><p id="mpNotifStatus" role="status" aria-live="polite"></p><form id="mpNotifForm" hidden><label for="mpNotifCategory">Notification Type</label><select id="mpNotifCategory"></select><div class="template-fields"><div><label for="mpNotifBody">Message</label><textarea id="mpNotifBody" maxlength="1000" required></textarea><small id="mpNotifLength"></small><div class="notification-row" id="mpNotifTokens" aria-label="Insert placeholders"></div><p>Use Discord Markdown. The request and notification settings links are always included.</p></div><div><label for="mpNotifPreview">Preview with Sample Data</label><div id="mpNotifPreview" class="template-preview" role="region" aria-label="Marketplace notification preview"></div></div></div><div class="notification-row"><button type="submit" class="primary" id="mpNotifSave">Save Template</button><button type="button" id="mpNotifReset">Restore Default Text</button><button type="button" id="mpNotifRefresh">Refresh</button><button type="button" id="mpNotifTest">Preview Private Test</button></div><p>Private test previews use example data only. No Discord message is sent.</p></form>';
// Keep independent of the existing Events API so Marketplace remains usable even if Events fails.
panel.append(card);
const $=id=>card.querySelector('#'+id);
let auth=false,epoch=0,templates=[],current=null,busy=false,loading=false;
const el=(tag,value)=>{const x=document.createElement(tag);x.textContent=value;return x};
function status(message,error=false){$('mpNotifStatus').textContent=message;$('mpNotifStatus').dataset.error=String(error)}
function visible(){return auth&&!main.hidden&&!panel.hidden}
function clear(){epoch++;auth=false;busy=false;loading=false;templates=[];current=null;card.hidden=true;$('mpNotifForm').hidden=true;$('mpNotifBody').value='';$('mpNotifPreview').replaceChildren();$('mpNotifCounts').textContent='';$('mpNotifTokens').replaceChildren();$('mpNotifCategory').replaceChildren();status('')}
async function request(path,payload){
 const generation=epoch;const r=await fetch(api+path,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(10000),...(payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
 const data=await r.json().catch(()=>({}));if(generation!==epoch||!auth)throw Error('Authorization changed.');
 if(r.status===401||r.status===403){clear();throw Error('Notification management is owner-only.')}
 if(!r.ok)throw Error(data.error||'Marketplace notification service unavailable.');return data;
}
function renderText(message){
 const out=$('mpNotifPreview');out.replaceChildren();
 for(const part of message.split(/(\*\*[^*\n]+\*\*)/g)){if(part.startsWith('**')&&part.endsWith('**'))out.append(el('strong',part.slice(2,-2)));else out.append(document.createTextNode(part))}
}
const dirty=()=>!!current&&current.body!==$('mpNotifBody').value;
function updatePreview(){
 if(!current)return;const body=$('mpNotifBody').value,base=current.preview,split=base.indexOf('\n'),tail=base.lastIndexOf('\nView ');
 let value=body.replace(/\{([a-z-]+)\}/g,(all,key)=>current.tokens.includes(key)?current.sample[key]??all:all);
 const message=base.slice(0,split)+'\n'+value+base.slice(tail);renderText(message);$('mpNotifLength').textContent=body.length+' / 1000';$('mpNotifSave').disabled=busy||!dirty();
}
function select(key){current=templates.find(t=>t.category===key)||null;if(!current)return;$('mpNotifCategory').value=current.category;$('mpNotifBody').value=current.body;
 $('mpNotifTokens').replaceChildren(...current.tokens.map(key=>{const b=el('button','{'+key+'}');b.className='template-token';b.type='button';b.onclick=()=>{const input=$('mpNotifBody');if(input.readOnly)return;input.setRangeText('{'+key+'}',input.selectionStart,input.selectionEnd,'end');input.focus();updatePreview()};return b}));updatePreview();}
function apply(data,key){templates=data.templates||[];if(!templates.length)throw Error('No templates available.');
 $('mpNotifCategory').replaceChildren(...templates.map(t=>{const o=el('option',t.label);o.value=t.category;return o}));select(key||templates[0].category);
 $('mpNotifCounts').textContent='Shop Updates: '+Number(data.counts?.['shop-updates']||0)+' opt-ins · Restock Alerts: '+Number(data.counts?.['restock-updates']||0)+' opt-ins. '+(data.deliveryEnabled?'Delivery enabled.':'Delivery paused.');
 $('mpNotifForm').hidden=false;}
async function load(){if(!visible()||loading)return;loading=true;card.hidden=false;status('Loading Marketplace templates…');
 try{const data=await request('notification-templates');if(visible()){apply(data,current?.category);status('')}}catch(e){if(auth){status(e.message+' Deploy the Marketplace template update first.',true);$('mpNotifForm').hidden=true}}finally{loading=false}}
function authorize(){window.jmcSession?.().then(d=>{if(!main.hidden&&d?.user?.id===owner&&d.user.in_jmc_discord===true&&window.jmcStaffEligible(d)){auth=true;if(!panel.hidden)load()}else clear()}).catch(clear)}
document.addEventListener('jmc:staff-authorized',authorize);document.addEventListener('jmc:staff-clear',clear);
button.addEventListener('click',()=>{if(auth)load()});
if(!main.hidden)authorize();
$('mpNotifCategory').onchange=e=>{if(dirty()&&!confirm('Discard unsaved Marketplace template changes?')){e.target.value=current.category;return}select(e.target.value)};
$('mpNotifBody').oninput=updatePreview;$('mpNotifReset').onclick=()=>{if(current){$('mpNotifBody').value=current.defaultBody;updatePreview()}};
$('mpNotifRefresh').onclick=()=>{if(!dirty()||confirm('Discard unsaved Marketplace template changes?'))load()};
async function act(fn){if(!visible()||busy||!current)return;busy=true;$('mpNotifBody').readOnly=true;$('mpNotifCategory').disabled=true;for(const b of $('mpNotifForm').querySelectorAll('button'))b.disabled=true;status('Working…');try{await fn()}catch(e){if(auth)status(e.message,true)}finally{busy=false;$('mpNotifBody').readOnly=false;$('mpNotifCategory').disabled=false;for(const b of $('mpNotifForm').querySelectorAll('button'))b.disabled=false;updatePreview()}}
$('mpNotifForm').onsubmit=e=>{e.preventDefault();act(async()=>{const key=current.category;apply(await request('notification-templates',{action:'save',category:key,body:$('mpNotifBody').value,revision:current.revision}),key);status('Template saved. Future Marketplace notifications use this wording.')})};
$('mpNotifTest').onclick=()=>act(async()=>{const result=await request('notification-templates',{action:'preview',category:current.category,body:$('mpNotifBody').value});renderText(result.preview);status('Private test preview created. No Discord message sent.')});
})();
