(()=>{
'use strict';
const root=document.getElementById('staffNewsApp');if(!root)return;
const API='https://auth.justminecraft.org';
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
const preview=el('div','news-preview');const previewLabel=el('strong','','Live preview');
const imageLabel=el('label','','Cover image (optional)');const imageInput=el('input');imageInput.type='file';imageInput.accept='image/png,image/jpeg,image/webp,image/gif';const imageStatus=el('p','news-status','PNG, JPEG, WebP or GIF · up to 5 MB');const imagePreview=el('img','news-editor-cover');imagePreview.hidden=true;imageLabel.append(imageInput);
const pin=el('input');pin.type='checkbox';const pinLabel=el('label','news-checkline');pinLabel.append(pin,document.createTextNode('Pin this announcement'));
const actions=el('div','news-editor-actions');const saveDraft=el('button','news-secondary','Save draft');saveDraft.type='button';const publish=el('button','','Publish announcement');publish.type='submit';const cancel=el('button','news-secondary','Cancel editing');cancel.type='button';cancel.hidden=true;actions.append(saveDraft,publish,cancel);
const list=el('div','news-admin-list');
form.append(field('Title',title),field('Category',category),imageLabel,imageStatus,imagePreview,field('Message (Markdown)',toolbar),body,previewLabel,preview,pinLabel,actions);
const request=async(path,options={})=>{const response=await fetch(API+path,{credentials:'include',cache:'no-store',...options});if([401,403].includes(response.status)){window.jmcStaffDenied?.();throw Error('Staff authorization required.')}const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Request failed ('+response.status+')');return data};
const updateControls=()=>{publish.disabled=saveDraft.disabled=uploadPending||savePending||revoked;imageInput.disabled=savePending||revoked;for(const e of form.querySelectorAll('input:not([type=file]),select,textarea,.news-toolbar-editor button'))e.disabled=savePending||revoked;cancel.disabled=savePending||revoked;for(const e of list.querySelectorAll('button'))e.disabled=savePending||revoked};
const invalidateUpload=()=>{generation++;uploadController?.abort();uploadController=null;uploadPending=false;imageInput.value='';updateControls()};
const renderPreview=()=>{preview.replaceChildren();const card=el('div','news-card');const heading=el('h3','',title.value||'Announcement title');const text=el('div','news-body');if(window.JmcNewsRender)window.JmcNewsRender(text,body.value);else text.textContent=body.value;card.append(heading,text);preview.append(card)};
title.addEventListener('input',renderPreview);body.addEventListener('input',renderPreview);
const reset=()=>{invalidateUpload();form.reset();editing=null;editingRevision=null;uploadedKey=null;imagePreview.hidden=true;imagePreview.removeAttribute('src');imageStatus.textContent='PNG, JPEG, WebP or GIF · up to 5 MB';publish.textContent='Publish announcement';cancel.hidden=true;renderPreview()};
cancel.onclick=()=>{if(!savePending)reset()};
imageInput.onchange=async()=>{
 const file=imageInput.files?.[0];if(!file||savePending||revoked)return;
 invalidateUpload();const seq=generation;
 if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>5*1024*1024||!file.size){imageStatus.textContent='Choose a supported image under 5 MB.';return}
 uploadPending=true;uploadController=new AbortController();updateControls();imageStatus.textContent='Uploading image…';
 try{const data=await request('/news/images',{method:'POST',headers:{'Content-Type':file.type},body:file,signal:uploadController.signal});if(seq!==generation||revoked)return;uploadedKey=data.key;imagePreview.src=API+'/news/images/'+encodeURIComponent(data.key);imagePreview.hidden=false;imageStatus.textContent='Image uploaded.'}catch(e){if(seq===generation&&!revoked)imageStatus.textContent='Upload unavailable: '+e.message+' (previous cover retained)'}finally{if(seq===generation){uploadController=null;uploadPending=false;updateControls()}}
};
const refresh=async()=>{const seq=++refreshEpoch;const data=await request('/news/manage');if(seq!==refreshEpoch||revoked)return;list.replaceChildren();const posts=data.posts||[];const heading=el('h3','','Published posts & drafts');list.append(heading);if(!posts.length)list.append(el('p','news-status','No posts yet.'));posts.forEach(p=>{const row=el('div','news-manage-row');const name=el('span','',p.title+' · '+(p.published?'Published':'Draft'));const edit=el('button','news-secondary','Edit');edit.type='button';edit.onclick=()=>{if(savePending||revoked)return;invalidateUpload();editing=p.id;editingRevision=Number.isSafeInteger(p.revision)?p.revision:null;title.value=p.title;category.value=p.category;body.value=p.body||'';pin.checked=!!p.pinned;uploadedKey=p.image_key||null;imagePreview.hidden=!uploadedKey;if(uploadedKey)imagePreview.src=API+'/news/images/'+encodeURIComponent(uploadedKey);else imagePreview.removeAttribute('src');imageStatus.textContent=uploadedKey?'Existing cover image.':'PNG, JPEG, WebP or GIF · up to 5 MB';publish.textContent='Publish / Update';cancel.hidden=false;renderPreview();title.focus();form.scrollIntoView({behavior:'smooth',block:'start'})};const del=el('button','danger','Delete');del.type='button';del.onclick=async()=>{if(savePending||revoked)return;if(!confirm('Permanently delete this announcement?'))return;try{await request('/news/'+p.id+(Number.isSafeInteger(p.revision)?'?expected_revision='+p.revision:''),{method:'DELETE'});if(revoked)return;if(editing===p.id)reset();await refresh();status.textContent='Announcement deleted.'}catch(e){status.textContent=e.message}};row.append(name,edit,del);list.append(row)});updateControls()};
const save=async(published)=>{if(uploadPending||savePending||revoked)return;if(!title.value.trim()||!body.value.trim()){status.textContent='Please enter a title and message.';return}savePending=true;updateControls();status.textContent=published?'Publishing…':'Saving draft…';try{await request(editing?'/news/'+editing:'/news',{method:editing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:title.value.trim(),body:body.value.trim(),category:category.value,pinned:pin.checked,published,image_key:uploadedKey,body_format:'markdown',...(editingRevision!==null?{expected_revision:editingRevision}:{})})});if(revoked)return;reset();await refresh();if(revoked)return;status.textContent=published?'Announcement published.':'Draft saved.'}catch(e){if(!revoked){status.textContent='Could not save: '+e.message;if(/Post changed/.test(e.message))await refresh().catch(()=>{})}}finally{savePending=false;updateControls()}};
form.onsubmit=e=>{e.preventDefault();save(true)};saveDraft.onclick=()=>save(false);
root.replaceChildren(status);
let initialized=false;
async function init(){
 if(initialized||revoked)return;initialized=true;
 root.replaceChildren(status,form,list);renderPreview();
 try{await refresh();if(!revoked)status.textContent='Create, edit, and save drafts.'}catch(e){if(!revoked)status.textContent='News editor unavailable: '+e.message}
}
document.addEventListener('jmc:staff-clear',()=>{revoked=true;refreshEpoch++;reset();list.replaceChildren();root.replaceChildren(status);status.textContent='Staff authorization required.'});
document.addEventListener('jmc:staff-authorized',init);
if(!document.getElementById('staffMain')?.hidden)init();
})();
