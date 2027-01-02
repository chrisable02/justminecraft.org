(()=>{
'use strict';
const root=document.getElementById('staffNewsApp');if(!root)return;
const API='https://auth.justminecraft.org';
// Preview-only writes stay in memory. The same component retains real CRUD when moved to canonical Staff.
const previewMode=location.pathname.startsWith('/preview/shopping-7c2e/');
let posts=[],previewImageUrl=null,previewSeq=0;
const objectUrls=new Set();
const date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})};
const categories=['Announcement','Server Update','Event','Maintenance','Community'];
let editing=null,editingRevision=null,uploadedKey=null,generation=0,uploadController=null,uploadPending=false,savePending=false,revoked=false,refreshEpoch=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const status=el('p','news-status','Checking publishing permissions…');
const form=el('form','news-editor');
const field=(name,node)=>{const label=el('label','',name);label.append(node);return label};
const title=el('input');title.required=true;title.maxLength=140;title.placeholder='Announcement title';
const category=el('select');categories.forEach(x=>{const o=el('option','',x);o.value=x;category.append(o)});
const body=el('textarea');body.required=true;body.maxLength=10000;body.rows=10;body.placeholder='Write your announcement using the formatting toolbar…';
const toolbar=el('div','news-toolbar-editor');
const tools=[['Bold','**','**','bold text'],['Italic','*','*','italic text'],['Heading','# ','','Heading'],['List','- ','','List item'],['Link','[','](https://example.com)','link text']];
tools.forEach(([label,before,after,placeholder])=>{const b=el('button','',label);b.type='button';b.onclick=()=>{const start=body.selectionStart,end=body.selectionEnd;const chosen=body.value.slice(start,end)||placeholder;body.setRangeText(before+chosen+after,start,end,'select');body.focus();renderPreview()};toolbar.append(b)});
const preview=el('div','news-preview');const previewLabel=el('h3','','Live Preview');
const imageLabel=el('label','','Cover image (optional)');const imageInput=el('input');imageInput.type='file';imageInput.accept='image/png,image/jpeg,image/webp,image/gif';const imageStatus=el('p','news-status','PNG, JPEG, WebP or GIF · up to 5 MB');const imagePreview=el('img','news-editor-cover');imagePreview.hidden=true;imageLabel.append(imageInput);
const pin=el('input');pin.type='checkbox';const pinLabel=el('label','news-checkline');pinLabel.append(pin,document.createTextNode('Pin this announcement'));
const actions=el('div','news-editor-actions');const saveDraft=el('button','news-secondary','Save Draft');saveDraft.type='button';const publish=el('button','','Publish Announcement');publish.type='submit';const cancel=el('button','news-secondary','Cancel Editing');cancel.type='button';cancel.hidden=true;actions.append(cancel,saveDraft,publish);
const list=el('div','news-admin-list'),listRows=el('div','news-admin-rows');
const listTitle=el('h3','','Manage Announcements'),listFilter=el('select'),listSearch=el('input'),count=el('small','news-status');
listSearch.type='search';listSearch.placeholder='Search announcements';listSearch.setAttribute('aria-label','Search announcements');listFilter.setAttribute('aria-label','Filter announcements');for(const [v,l] of [['all','All Posts'],['published','Published'],['draft','Drafts']]){const o=el('option','',l);o.value=v;listFilter.append(o)}
const filters=el('div','news-manage-filters');filters.append(listSearch,listFilter);
list.append(listTitle,filters,count,listRows);
const left=el('div','news-editor-inputs'),right=el('section','news-editor-preview'),split=el('div','news-editor-split');
const meta=el('div','news-editor-meta');meta.append(field('Title',title),field('Category',category));
const messageLabel=field('Message (Markdown)',body);messageLabel.insertBefore(toolbar,body);
const editorIntro=el('h3','','New Announcement');status.setAttribute('role','status');
left.append(editorIntro,meta,messageLabel,imageLabel,imageStatus,pinLabel);right.append(previewLabel,preview);imagePreview.hidden=true;
split.append(left,right);form.append(split,actions);
const request=async(path,options={})=>{const response=await fetch(API+path,{credentials:'include',cache:'no-store',...options});if([401,403].includes(response.status)){window.jmcStaffDenied?.();throw Error('Staff authorization required.')}const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Request failed ('+response.status+')');return data};
const updateControls=()=>{publish.disabled=saveDraft.disabled=uploadPending||savePending||revoked;imageInput.disabled=savePending||revoked;for(const e of form.querySelectorAll('input:not([type=file]),select,textarea,.news-toolbar-editor button'))e.disabled=savePending||revoked;cancel.disabled=savePending||revoked;for(const e of list.querySelectorAll('button'))e.disabled=savePending||revoked};
const invalidateUpload=()=>{generation++;uploadController?.abort();uploadController=null;uploadPending=false;imageInput.value='';updateControls()};
const renderPreview=()=>{preview.replaceChildren();const card=el('article','news-card');if(previewImageUrl||uploadedKey){const image=el('img','news-cover');image.alt='';image.src=previewImageUrl||API+'/news/images/'+encodeURIComponent(uploadedKey);card.append(image)}card.append(el('span','news-tag',category.value||'Announcement'));if(pin.checked){const tag=el('span','news-tag','Pinned');tag.style.marginLeft='8px';card.append(tag)}const heading=el('h3','',title.value||'Announcement Title');const text=el('div','news-body');if(window.JmcNewsRender)window.JmcNewsRender(text,body.value||'Your announcement will appear here.');else text.textContent=body.value||'Your announcement will appear here.';card.append(heading,text,el('div','news-meta','JMC Staff · '+date(Date.now())));preview.append(card)};
for(const control of [title,body,category,pin])control.addEventListener('input',renderPreview);
const reset=()=>{invalidateUpload();form.reset();editing=null;editingRevision=null;uploadedKey=null;previewImageUrl=null;imageStatus.textContent='PNG, JPEG, WebP or GIF · up to 5 MB';editorIntro.textContent='New Announcement';publish.textContent='Publish Announcement';cancel.hidden=true;renderPreview()};
cancel.onclick=()=>{if(!savePending)reset()};
imageInput.onchange=async()=>{
 const file=imageInput.files?.[0];if(!file||savePending||revoked)return;
 invalidateUpload();const seq=generation;
 if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>5*1024*1024||!file.size){imageStatus.textContent='Choose a supported image under 5 MB.';return}
 if(previewMode){previewImageUrl=URL.createObjectURL(file);objectUrls.add(previewImageUrl);uploadedKey=null;imageStatus.textContent='Cover selected for this preview.';renderPreview();return}
 uploadPending=true;uploadController=new AbortController();updateControls();imageStatus.textContent='Uploading image…';
 try{const data=await request('/news/images',{method:'POST',headers:{'Content-Type':file.type},body:file,signal:uploadController.signal});if(seq!==generation||revoked)return;uploadedKey=data.key;imagePreview.src=API+'/news/images/'+encodeURIComponent(data.key);imagePreview.hidden=false;imageStatus.textContent='Image uploaded.';renderPreview()}catch(e){if(seq===generation&&!revoked)imageStatus.textContent='Upload unavailable: '+e.message+' (previous cover retained)'}finally{if(seq===generation){uploadController=null;uploadPending=false;updateControls()}}
};
function renderList(){
 listRows.replaceChildren();const type=listFilter.value,term=listSearch.value.trim().toLowerCase();
 const filtered=posts.filter(p=>(type==='all'||(type==='published'&&!!Number(p.published))||(type==='draft'&&!Number(p.published)))&&(!term||String(p.title||'').toLowerCase().includes(term))).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||new Date(b.updated_at||b.created_at)-new Date(a.updated_at||a.created_at));
 count.textContent=filtered.length+' of '+posts.length+' Posts';if(!filtered.length){listRows.append(el('p','news-status',posts.length?'No matching posts.':'No posts yet.'));return}
 for(const p of filtered){
  const row=el('article','news-manage-row'),summary=el('div','news-manage-summary'),name=el('strong','',p.title||'Untitled'),details=el('small','news-manage-meta',[p.category||'Announcement',date(p.updated_at||p.created_at)].filter(Boolean).join(' · ')),badges=el('div','news-manage-badges');
  badges.append(el('span',Number(p.published)?'news-post-state published':'news-post-state draft',Number(p.published)?'Published':'Draft'));if(p.pinned)badges.append(el('span','news-post-state pinned','Pinned'));if(p.previewOnly)badges.append(el('span','news-post-state','Preview Only'));summary.append(name,details,badges);
  const edit=el('button','news-secondary','Edit');edit.type='button';edit.onclick=()=>{if(savePending||revoked)return;invalidateUpload();editing=p.id;editingRevision=Number.isSafeInteger(p.revision)?p.revision:null;title.value=p.title;category.value=p.category;body.value=p.body||'';pin.checked=!!p.pinned;uploadedKey=p.image_key||null;previewImageUrl=p.previewImageUrl||null;imageStatus.textContent=uploadedKey||previewImageUrl?'Existing Cover Image':'PNG, JPEG, WebP or GIF · up to 5 MB';editorIntro.textContent='Edit Announcement';publish.textContent='Publish / Update';cancel.hidden=false;renderPreview();title.focus();form.scrollIntoView({behavior:'smooth',block:'start'})};
  const del=el('button','danger','Delete');del.type='button';del.onclick=async()=>{if(savePending||revoked)return;if(!confirm(previewMode?'Remove this announcement from your temporary preview?':'Permanently delete this announcement?'))return;try{if(previewMode){posts=posts.filter(o=>o.id!==p.id);if(editing===p.id)reset();renderList();status.textContent='Removed from preview.';return}await request('/news/'+p.id+(Number.isSafeInteger(p.revision)?'?expected_revision='+p.revision:''),{method:'DELETE'});if(revoked)return;if(editing===p.id)reset();await refresh();status.textContent='Announcement deleted.'}catch(e){status.textContent=e.message}};
  const rowActions=el('div','news-manage-actions');rowActions.append(edit,del);row.append(summary,rowActions);listRows.append(row);
 }updateControls()
}
listSearch.addEventListener('input',renderList);listFilter.addEventListener('change',renderList);
const refresh=async()=>{const seq=++refreshEpoch;const data=await request('/news/manage');if(seq!==refreshEpoch||revoked)return;posts=data.posts||[];renderList()};
const save=async(published)=>{if(uploadPending||savePending||revoked)return;if(!title.value.trim()||!body.value.trim()){status.textContent='Please enter a title and message.';return}if(previewMode){const previous=posts.find(p=>p.id===editing),p={...previous,id:editing||'preview-'+(++previewSeq),title:title.value.trim(),body:body.value.trim(),category:category.value,pinned:pin.checked,published:!!published,image_key:uploadedKey,previewImageUrl,previewOnly:true,created_at:previous?.created_at||new Date().toISOString(),updated_at:new Date().toISOString()};posts=[p,...posts.filter(x=>x.id!==p.id)];reset();renderList();status.textContent=published?'Preview updated. No live announcement published.':'Draft saved for this preview only.';return}savePending=true;updateControls();status.textContent=published?'Publishing…':'Saving draft…';try{await request(editing?'/news/'+editing:'/news',{method:editing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:title.value.trim(),body:body.value.trim(),category:category.value,pinned:pin.checked,published,image_key:uploadedKey,body_format:'markdown',...(editingRevision!==null?{expected_revision:editingRevision}:{})})});if(revoked)return;reset();await refresh();if(revoked)return;status.textContent=published?'Announcement published.':'Draft saved.'}catch(e){if(!revoked){status.textContent='Could not save: '+e.message;if(/Post changed/.test(e.message))await refresh().catch(()=>{})}}finally{savePending=false;updateControls()}};
form.onsubmit=e=>{e.preventDefault();save(true)};saveDraft.onclick=()=>save(false);
root.replaceChildren(status);
let initialized=false;
async function init(){
 if(initialized||revoked)return;initialized=true;
 savePending=true;root.replaceChildren(status,form,list);renderPreview();updateControls();
 try{await refresh();if(!revoked)status.textContent=previewMode?'Preview only. Edits stay on this page until refreshed; no live announcements are changed.':'Create, edit and save drafts.'}catch(e){if(!revoked)status.textContent='News editor unavailable: '+e.message}
 finally{savePending=false;updateControls()}
}
document.addEventListener('jmc:staff-clear',()=>{revoked=true;refreshEpoch++;reset();posts=[];for(const href of objectUrls)URL.revokeObjectURL(href);objectUrls.clear();listRows.replaceChildren();root.replaceChildren(status);status.textContent='Staff authorization required.'});
document.addEventListener('jmc:staff-authorized',init);
if(!document.getElementById('staffMain')?.hidden)init();
})();
