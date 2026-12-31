from pathlib import Path
import re
p=Path('baseline/events.html')
s=p.read_text()
def rep(a,b):
 global s
 if a not in s: raise ValueError(a[:180])
 s=s.replace(a,b,1)
def block(a,b,content):
 global s
 i=s.index(a); j=s.index(b,i)
 s=s[:i]+content.rstrip()+'\n'+s[j:]
rep(",key='jmc-events-preview-3'", "")
block("const pics=", "function notify(", r'''
const API='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/';
const cats=['PvP','Minigames','Competitions','Building','Community','Social'];
const day=86400000;let me='You',accountId='',canPost=false,canVote=false,canAttend=false,canReport=false,isStaff=false,verified=false;
let s={events:[],rsvp:{},reports:[],competition:null,archive:[],history:[]},timer,route,id,draft=[],draftKey='',draftRevision=0,draftClean=[],month=new Date(),filter='',selectedDay='',search='',view='List';
let loading=true,unavailable='',saving=false,requestVersion=0,clockAnchor=null,lastFetch=0,refreshing=false,pendingRefresh=false;
const staffQuery=()=>window.jmcStaffView===true?'?staff=1':'';
async function api(path,body,method='GET',type='application/json'){
 const response=await fetch(API+path+staffQuery(),{credentials:'include',cache:'no-store',method,headers:body?{'Content-Type':type}:undefined,body,signal:AbortSignal.timeout(20000)});
 let data;try{data=await response.json()}catch{throw Error('The Events service is unavailable. Please try again.')}
 if(!response.ok){const error=Error(typeof data?.error==='string'?data.error:'Unable to complete your request. Please try again.');error.status=response.status;throw error;}
 return data;
}
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
function normalCompetition(q){
 if(!q||!validId(q.id))return null;
 const entries=(q.entries||[]).filter(e=>validId(e.id)).map(e=>({...e,photos:Array.isArray(e.photos)?e.photos:[]}));
 const ids=new Set(entries.map(e=>e.id));
 let order=[...new Set((q.order||[]).filter(x=>ids.has(x)))];for(const e of entries)if(!order.includes(e.id))order.push(e.id);
 return {...q,entries,order,votes:(q.votes||[]).filter(x=>ids.has(x)),points:q.points||null};
}
function importState(data){
 if(!data||!Array.isArray(data.events)||!Object.hasOwn(data,'competition'))throw Error('Events service returned an invalid response.');
 const was=accountId,a=data.account;
 accountId=String(a?.id||'');me=a?.name||'You';
 canPost=!!a?.canPost;canVote=!!(a?.canVote??a?.canPost);canAttend=!!(a?.canAttend??a?.canPost);canReport=!!(a?.canReport??a?.canPost);
 isStaff=!!a?.isStaff&&window.jmcStaffView===true;verified=true;
 if(Number.isFinite(data.serverNow))clockAnchor={server:data.serverNow,mono:performance.now()};
 s={...data,events:data.events.filter(e=>validId(e.id)).map(e=>({...e,guests:e.guests||[],updates:e.updates||[],competition:normalCompetition(e.competition)})),rsvp:data.rsvp||{},reports:isStaff?(data.reports||[]):[],archive:data.archive||[],history:isStaff?(data.history||[]):[],competition:normalCompetition(data.competition)};
 if(was!==accountId){draft=[];draftClean=[];draftRevision=0;draftKey='';pop.close()}
 loading=false;unavailable='';
}
function activeEdit(){
 return pop.open||['create','edit'].includes(route)||!!eventsRootNode.querySelector('.mgrTop details[open],.customCompetitionSettings[open]')||!!eventsRootNode.activeElement?.closest?.('input,textarea,select');
}
function clearPrivate(){
 isStaff=false;s.reports=[];s.history=[];
 for(const q of [s.competition,...s.events.map(e=>e.competition)].filter(Boolean))if(phase(q)!=='results'){q.points=null;q.ballotCount=null}
}
function stateSignature(data){
 const {serverNow,...rest}=data;return JSON.stringify(rest)
}
let lastSignature='';
async function refresh({quiet=false}={}){
 if(saving){pendingRefresh=true;return}
 if(quiet&&refreshing)return;
 if(!quiet&&refreshing)++requestVersion;
 const token=++requestVersion,startedAccount=accountId;
 refreshing=true;lastFetch=Date.now();
 if(!quiet&&!loading){loading=true;render()}
 try{
  const data=await api('state');
  if(token!==requestVersion||saving)return;
  const nextSignature=stateSignature(data),incoming=String(data.account?.id||'');
  // Background polling should not reset a draft, remove a focused form, or replace an editor.
  const newAccess=incoming!==startedAccount||!!data.account?.canPost!==canPost||!!data.account?.canVote!==canVote||!!data.account?.canAttend!==canAttend||!!data.account?.canReport!==canReport||!!(data.account?.isStaff&&window.jmcStaffView===true)!==isStaff;
  if(quiet&&!loading&&!newAccess&&activeEdit()){return}
  if(newAccess&&!loading)pop.close();
  if(quiet&&!loading&&!newAccess&&nextSignature===lastSignature){
    if(Number.isFinite(data.serverNow))clockAnchor={server:data.serverNow,mono:performance.now()};
    return
  }
  importState(data);lastSignature=nextSignature;render();
 }catch(error){
  if(token!==requestVersion||saving)return;
  if(error.status!==401&&error.status!==403&&quiet&&!loading&&activeEdit()){
   // Don't lose unsaved work during a transient outage. The next write still rechecks permissions server-side.
   notify('Could not refresh the Events service. Your unsaved changes are still here.');
   return
  }
  loading=false;unavailable=error.message;verified=false;canPost=canVote=canAttend=canReport=isStaff=false;s={events:[],rsvp:{},reports:[],competition:null,archive:[],history:[]};draft=[];draftClean=[];draftRevision=0;draftKey='';pop.close();render()
 }finally{if(token===requestVersion)refreshing=false}
}
async function commit(action,payload={}){
 if(saving)throw Error('Another change is being saved.');
 saving=true;refreshing=false;++requestVersion;
 const staffAtStart=window.jmcStaffView===true;
 try{
  const data=await api('action',JSON.stringify({action,...payload}),'POST');
  importState(data.state||data);lastSignature=stateSignature(data.state||data);
  if(staffAtStart!==(window.jmcStaffView===true)){clearPrivate();pendingRefresh=true}
  return data;
 }finally{saving=false;if(pendingRefresh){pendingRefresh=false;setTimeout(()=>refresh(),0)}}
}
async function act(action,payload={},after=()=>{pop.close();render()}){
 const started=location.hash;
 try{await commit(action,payload);if(location.hash===started)after();else render()}
 catch(e){mutationError(e)}
}
function mutationError(error,target){
 const msg=error?.message||'Could not save your changes. Please retry.';
 notify(msg,target);
 if(error?.status===409||error?.status===403||error?.status===401){
  const root=pop.open?pop:app,note=root.querySelector('.feedback');
  if(note){const reload=document.createElement('button');reload.type='button';reload.textContent='Reload latest';reload.className='btn';reload.onclick=()=>{pop.close();draftKey='';refresh()};note.append(' ',reload)}
 }
}
function compressed(file){
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>25*1024*1024)throw Error('Choose a JPG, PNG or WebP image up to 25 MB.');
 return (async()=>{
  const bitmap=await createImageBitmap(file);
  try{
   if(!bitmap.width||!bitmap.height||bitmap.width>16384||bitmap.height>16384)throw Error('Image dimensions are too large.');
   let scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
   for(let attempt=0;attempt<5;attempt++){
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [.88,.76,.64,.50]){
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
     if(blob&&blob.size<=1000000&&/^image\/(jpeg|png|webp)$/.test(blob.type))return blob
    }
    scale*=.7
   }
   throw Error('Unable to compress this picture below 1 MB.');
  }finally{bitmap.close()}
 })()
}
async function upload(file){let blob=await compressed(file);const result=await api('media',blob,'POST',blob.type);if(typeof result?.url!=='string'||src(result.url)===asset+'logo.png')throw Error('Invalid media response.');return result.url}
''')
rep("const now=()=>Date.now(),", "const now=()=>clockAnchor?clockAnchor.server+(performance.now()-clockAnchor.mono):Date.now(),")
rep("((e.owner?e.owner===accountId:e.host===me)||e.co.split(',').map(x=>x.trim()).includes(me))","(String(e.owner||'')===accountId)")
rep("function src(p){return typeof p==='number'?asset+pics[p]:/^data:image\\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(p)?p:asset+pics[0]}",r'''function src(p){
 try{const u=new URL(p,API);const origin=new URL(API);if(u.origin===origin.origin&&!u.search&&!u.hash&&u.pathname.startsWith(origin.pathname+'media/')&&/^[A-Za-z0-9_./-]+$/.test(u.pathname))return esc(u.href)}catch{}
 return asset+'logo.png'
}''')
# href and IDs: backend-generated valid IDs only
block("function hero(){","function overview()",r'''
function hero(){
 const q=s.competition;if(!q)return '<div class="panel"><h2>No active competition</h2><p>New competitions will appear here when announced.</p></div>';
 const p=phase(q);
 return '<div class="hero"><div class="tag">Season 7 · Official JMC Event</div><img src="'+art+'" alt="Road to the End"><h2>'+esc(q.title)+'</h2><p>Help choose the hub we’ll build together in Survival.</p>'+link(p==='results'?'See results':p==='scheduled'&&canPost?(q.entries.some(owns)?'My entry':'Submit entry'):p!=='open'?'View competition':q.votes.length?'View my ballot':'Vote now','voting','btn primary')+'</div>'
}
''')
block("function rsvp(k){","async function copy",r'''
async function rsvp(k){
 const e=eventBy(id);if(!canAttend||!e||past(e)||e.cancel)return;
 const status=s.rsvp[id]===k?'Leave':k;
 await act('rsvp',{id:e.id,status},()=>{render()});
}
''')
rep("if(!e||(!reporting&&(!canPost||!manage(e))))return;", "if(!e||(reporting?!canReport:!canPost||!manage(e)))return;")
block(" form.onsubmit=ev=>{","function ask(",r'''
 form.onsubmit=async ev=>{
  ev.preventDefault();const t=input.value.trim();if(!t){notify('Please write a message.',input);return}
  const submit=form.querySelector('.primary');submit.disabled=true;
  try{
   await commit(reporting?'report.create':'event.update',reporting?{id:e.id,message:t,reason:form.elements.reason.value}:{id:e.id,message:t});
   pop.close();render();notify(reporting?'Report submitted':'Update posted');
  }catch(error){notify(error.message,input);submit.disabled=false}
 }
}
''')
rep("()=>{e.cancel=true;save();render()}", "()=>act('event.cancel',{id:k})")
rep("(!past(e)&&!e.cancel?btn(s.rsvp", "(!past(e)&&!e.cancel&&canAttend?btn(s.rsvp")
rep("(sample.some(item=>item.id===id)?btn('Copy link','copy(location.origin+location.pathname+location.hash,this)'):'')+btn('Report','messageBox(true,this)')", "btn('Copy link','copy(location.origin+location.pathname+location.hash,this)')+(canReport?btn('Report','messageBox(true,this)'):'')")
rep("now()<e.voteStart?'View entries':now()<e.voteEnd?'Vote now':'View submissions'", "phase(e.competition)==='results'?'View results':phase(e.competition)==='open'?'Vote now':'View submissions'")

rep("field('Participants (comma separated)','attendees',e.guests.join(', '))+", "'<label>Participants (verified RSVPs)<input readonly value=\"'+esc(e.guests.join(', '))+'\"></label>'+")
rep("area('Host updates (one per line)','announcements',e.updates.join('\\n'))+", "'<label>Host updates (read only)<textarea readonly>'+esc(e.updates.join('\\n'))+'</textarea></label>'+")
rep(" o.guests=[...new Set(o.attendees.split(',').map(x=>x.trim()).filter(Boolean))];", "")
rep("o.recap=o.recap.trim();o.updates=lines(o.announcements);", "o.recap=o.recap.trim();")
rep("(staffEdit?o.guests.length:old?old.guests.length:0)", "(old?old.guests.length:0)")
rep("field('Co-hosts, comma separated','co',e.co)", "field('Co-hosts (display names only, comma separated)','co',e.co)")
# avoid misleading example data for images
rep("field('Cover image (optional, up to 1 MB)'", "field('Cover image (optional, auto-compressed)'")
# replace read and savePost tail
rep("function read(f){return new Promise((ok,fail)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(f)})}\n","")
rep("if(!old&&up().filter(e=>e.host===me).length+n>3)", "if(!old&&up().filter(e=>String(e.owner)===accountId).length+n>3)")
block("if(o.image&&o.image.size>1000000)", "const phases=",r'''
submit.disabled=true;submit.textContent='Saving…';
try{
 const photo=o.image&&o.image.size?await upload(o.image):staffEdit&&o.clearCover?null:old?old.photo:null;
 delete o.image;delete o.clearCover;delete o.date;
 if(!f.isConnected)return;
 const event={...o,photo,start:+t,cap:+o.cap,duration:+o.duration};
 const response=await commit('event.save',{id:old?.id,event});
 const created=response.savedEventId||response.eventId||response.createdId||s.events.find(e=>e.owner===accountId&&e.start===event.start&&e.name===event.name)?.id;
 if(old||created)go('event/'+(old?.id||created));else go('mine');
}catch(error){fail(error.message||'Could not save the event. Please retry.')}
finally{submit.disabled=false;submit.textContent='Save event'}
}
''')
block("function hasVote(","const votingModes=",r'''
function hasVote(e){return e&&!e.cancel&&!!e.competition}
function contest(){return route==='voting'&&id?eventBy(id)?.competition||null:s.competition}
function owns(e){return !!accountId&&(e?.mine===true||String(e?.owner||'')===accountId)}
function byEntry(q,k){return q?.entries.find(e=>e.id===k)}
function editable(k){
 const q=contest();if(!q||!accountId)return false;
 const entry=byEntry(q,k);if(entry&&isStaff)return true;
 if(!canPost||phase(q)!=='scheduled')return false;
 return entry?owns(entry):!k&&!q.entries.some(owns)
}
function submissionActions(){
 const q=contest();if(!q||phase(q)!=='scheduled')return '';
 if(q.entries.some(owns))return '<b>✓ Entry submitted</b>';
 return editable(null)?btn('Submit entry','entry(null)','primary'):'<small>'+(accountId?'Submissions require Whitelisted status and no timeout.':'Sign in to submit an entry.')+'</small>'
}
function phase(q=contest()){
 if(!q)return 'closed';
 if(q.phase==='Auto')return now()<q.base?'scheduled':now()<q.end?'open':'closed';
 return ['scheduled','open','closed','results'].includes(q.effectivePhase)?q.effectivePhase:q.phase
}
const actionId=k=>JSON.stringify(k).replace(/"/g,'&quot;');
function choose(k){if(!canVote||phase()!=='open'||!byEntry(contest(),k))return;if(draft.includes(k))draft.splice(draft.indexOf(k),1);else if(draft.length<3)draft.push(k);else return notify('Remove a choice before adding another');pop.close();render()}
function pick(k){
 if(phase()!=='open'||!canVote)return '';
 let rank=draft.indexOf(k);if(rank<0&&draft.length===3)return '<small>Ballot full</small>';
 return btn(rank<0?'Rank #'+Math.min(3,draft.length+1):'✓ #'+(rank+1)+' · Remove','choose('+actionId(k)+')',rank>=0?'active':'')
}
function photo(k,j=0){
 const q=contest(),e=byEntry(q,k);if(!e||!e.photos.length)return;
 const a=e.photos,prev=q.order[(q.order.indexOf(k)+q.order.length-1)%q.order.length],next=q.order[(q.order.indexOf(k)+1)%q.order.length];
 modal(e.name,'<img alt="Build photo" src="'+src(a[j])+'"><p>'+esc(e.desc)+'</p><div class="row spread">'+(a.length>1?btn('Previous photo','photo('+actionId(k)+','+((j+a.length-1)%a.length)+')')+(j+1)+' / '+a.length+btn('Next photo','photo('+actionId(k)+','+((j+1)%a.length)+')'):'')+btn('Previous build','photo('+actionId(prev)+')')+pick(k)+btn('Next build','photo('+actionId(next)+')')+'</div>')
}
function review(){const q=contest();if(!q||!canVote)return;modal('Confirm your ballot',draft.map((k,i)=>'<p><b>#'+(i+1)+'</b> '+esc(byEntry(q,k)?.name)+' · '+(3-i)+' points</p>').join('')+btn('Confirm vote','confirmBallot()','primary'))}
async function confirmBallot(){
 const q=contest();if(!q||!canVote||!draft.length||phase(q)!=='open'||draft.some(k=>!byEntry(q,k)))return;
 try{await commit('ballot.save',{competitionId:q.id,choices:draft.slice()});draft=contest()?.votes.slice()||[];pop.close();render();notify('Your private ballot was saved.')}
 catch(error){notify(error.message)}
}
function swap(i){[draft[i-1],draft[i]]=[draft[i],draft[i-1]];render()}
function points(q,k){return Number(q.points?.[k]||0)}
function rankings(q){return q.order.slice().sort((a,b)=>points(q,b)-points(q,a)||a.localeCompare(b))}
function standingsMarkup(q){
 if(!q.points)return '<p>No standings available.</p>';
 const order=rankings(q);
 return '<p>'+Number(q.ballotCount||0)+' ballots</p>'+(!order.length?'<p>No entries.</p>':order.map(k=>'<p>#'+(order.findIndex(n=>points(q,n)===points(q,k))+1)+' · '+esc(byEntry(q,k)?.name)+' · '+points(q,k)+' points</p>').join(''))
}
function vote(){
 const q=contest();if(!q)return '<p>Competition unavailable.</p>';
 const p=phase(q),result=p==='results'&&!!q.points,order=result?rankings(q):q.order.slice();app.dataset.phase=p;
 const card=k=>{const e=byEntry(q,k),rank=result?order.findIndex(n=>points(q,n)===points(q,k))+1:0;
 return '<article class="'+((result?rank===1:draft.includes(k))?'picked':'')+'"><button class="cover" '+(e.photos.length?'onclick="photo('+actionId(k)+')"':'disabled')+'><img loading="lazy" src="'+src(e.photos[0])+'" alt="'+esc(e.name)+'">'+(e.photos.length?'<span>View photos ↗</span>':'')+'</button><div class="body"><h3>'+(result?(['','🥇 ','🥈 ','🥉 '][rank]||'#'+rank+' '):'')+esc(e.name)+'</h3><p>'+esc(e.desc)+'</p><div>'+resultNames(e.host)+'</div>'+(result?'<b>'+points(q,k)+' points</b>':'<div class="row spread">'+pick(k)+'</div>')+(editable(k)?btn(owns(e)?'Edit my entry':'Edit entry','entry('+actionId(k)+')'):'')+(owns(e)&&canPost&&p==='scheduled'?btn('Withdraw entry','withdraw('+actionId(k)+')'):'')+'</div></article>'};
 const customManage=id&&isStaff?'<details class="panel customCompetitionSettings"><summary>Manage this competition</summary><form onsubmit="settings(event)">'+field('Competition name','title',q.title,'text','required')+'<div class="pair">'+field('Opens','base',local(q.base),'datetime-local','required')+field('Closes','end',local(q.end),'datetime-local','required')+'</div>'+votingModeField(q)+'<button class="primary">Save settings</button></form>'+(q.points&&p!=='results'?'<h3>Staff-only standings preview</h3>'+standingsMarkup(q):'')+'</details>':'';
 const help={scheduled:q.phase==='Auto'?'Voting opens '+fmt(q.base):'Accepting submissions',open:'Choose up to three builds in order. First earns 3 points, second earns 2 and third earns 1. You can vote for your own build.',closed:'Voting is closed. Staff are reviewing the results.',results:'Results published'};
 return '<div class="hero">'+(id?'':'<img src="'+art+'" alt="Road to the End">')+'<h2>'+esc(q.title)+'</h2><p>'+esc(help[p])+'</p>'+(p==='open'&&q.phase==='Auto'?'<b>Closes '+fmt(q.end)+' · '+countdown(q.end)+'</b>':'')+(q.ballotCount!=null?'<p>'+Number(q.ballotCount)+' ballots</p>':'')+submissionActions()+'</div>'+customManage+'<div class="row spread"><h2>'+(result?'Final standings':id?'Entries':'All designs')+'</h2><small>'+(result?'Builders and points':'Select a photo to view the build')+'</small></div><div class="grid">'+(order.length?order.map(card).join(''):'<p>No entries have been submitted.</p>')+'</div>'+(p==='open'?(canVote?'<div class="ballot row spread"><b>'+(q.votes.length&&String(q.votes)===String(draft)?'✓ Saved':'Your ballot')+'</b>'+draft.map((k,i)=>'<span>'+(i+1)+'. '+esc(byEntry(q,k)?.name)+(i?btn('↑','swap('+i+')'):'')+'</span>').join('')+(draft.length?btn('Review vote','review()','primary'):'Select your favorite first')+'</div>':'<p>Sign in with an eligible JMC account to vote.</p>'):'')+(id?'':'<p>Visit Creative using '+btn('Copy /plot world nether',"copy('/plot world nether',this)")+'</p>')
}
''')
# staff panel uses s legacy; replace entire block to avoid mixed state
block("function votingModeField(){", "function pastRows()",r'''
function votingModeField(q){
 return '<label>Voting state<select name="phase" aria-describedby="modeExplanation" onchange="this.form.querySelector(\'#modeExplanation\').textContent=votingModes[this.value][1]">'+['Auto',...phases].map(k=>'<option value="'+k+'"'+(k===q.phase?' selected':'')+'>'+votingModes[k][0]+'</option>').join('')+'</select></label><p id="modeExplanation" aria-live="polite">'+votingModes[q.phase][1]+'</p>';
}
function staff(){
 const items=sorted(),section=['events','reports','history'].includes(id)?id:'contest',q=s.competition;
 const tabs='<div class="mgrNav">'+[['contest','Competition',q?.entries.length||0],['events','Events',items.length],['reports','Reports',s.reports.length],['history','History',s.history.length]].map(([key,label,count])=>'<a href="#staff/'+key+'" '+(key===section?'aria-current="page"':'')+'>'+label+' <span>'+count+'</span></a>').join('')+'</div>';
 if(section==='reports')return tabs+(s.reports.map(r=>'<div class="panel"><b>'+esc(r.reason||'Report')+'</b> · '+esc(r.by||'Player')+' '+(r.at?fmt(r.at):'')+'<p class="lines">'+esc(r.t??r.message)+'</p>'+(validId(r.eventId||r.event_id)?link('View','event/'+(r.eventId||r.event_id)):'')+(validId(r.id)?' '+btn('Resolve','resolveReport('+actionId(r.id)+')'):'')+'</div>').join('')||'<div class="panel">No open reports</div>');
 if(section==='history')return tabs+(s.history.map(r=>'<div class="panel"><b>'+esc(r.action)+'</b> · '+esc(r.by??r.name??r.actor??'Staff')+' '+((r.at||r.createdAt||r.created)?fmt(r.at||r.createdAt||r.created):'')+'<p class="lines">'+esc(typeof r.detail==='object'?JSON.stringify(r.detail):r.detail??r.target??'')+'</p></div>').join('')||'<div class="panel">No moderation history</div>');
 if(section==='events')return tabs+(items.map(e=>'<div class="panel mgrEvent"><img width="88" height="62" alt="" loading="lazy" src="'+src(e.photo)+'"><div><strong>'+esc(e.name)+'</strong><small>'+fmt(e.start)+(e.featured?' · Featured':'')+'</small></div><div class="row">'+link('Edit','edit/'+e.id)+btn(e.featured?'Unfeature':'Feature','feature('+actionId(e.id)+')')+btn('Remove','removeEvent('+actionId(e.id)+')')+'</div></div>').join('')||'<div class="panel">No events</div>');
 if(!q)return tabs+'<div class="panel">No active competition. '+btn('New competition','newContest()')+'</div>';
 return tabs+'<div class="panel mgrTop"><div class="row spread"><div><span class="tag">'+votingModes[phase(q)][0]+'</span><h2>'+esc(q.title)+'</h2><small>'+fmt(q.base)+' - '+fmt(q.end)+'</small></div>'+link('View competition','voting')+'</div><details><summary>Competition settings</summary><form class="panel" onsubmit="settings(event)">'+field('Competition name','title',q.title,'text','required')+'<div class="pair">'+field(jmcZone?'Opens':'Opens (EST)','base',local(q.base),'datetime-local','required')+field(jmcZone?'Closes':'Closes (EST)','end',local(q.end),'datetime-local','required')+'</div>'+votingModeField(q)+'<button class="primary">Save settings</button> '+(phase(q)==='results'?btn('Archive results','archive()'):'')+'</form></details></div>'+(q.points&&phase(q)!=='results'?'<details class="panel"><summary>Staff-only standings preview</summary>'+standingsMarkup(q)+'</details>':'')+(q.points&&phase(q)==='results'?'<details class="panel"><summary>Published standings</summary>'+standingsMarkup(q)+'</details>':'')+'<div class="row spread"><h2>Entries</h2></div><div class="mgrGrid">'+(q.entries.map(e=>'<button type="button" class="mgrTile" onclick="entry('+actionId(e.id)+')"><img width="320" height="160" style="max-width:100%;object-fit:cover" alt="" loading="lazy" src="'+src(e.photos[0])+'"><span><strong>'+esc(e.name)+'</strong><small>'+esc(e.host)+'</small></span><b>Edit</b></button>').join('')||'<p>No entries yet</p>')+'</div>'
}
function resolveReport(k){if(isStaff)act('report.resolve',{id:k})}
function archive(){if(!isStaff)return;const q=s.competition;if(q?.phase!=='results')return notify('Select Results Published and save before archiving.');act('competition.archive',{competitionId:q.id},()=>go('past'))}
function newContest(){if(!isStaff)return;ask('Replace the active contest?','Archive published results first if you want to keep them.','Replace',()=>act('competition.new',{},()=>{draft=[];draftKey='';render()}))}
async function settings(ev){
 ev.preventDefault();if(!isStaff)return;
 let f=new FormData(ev.target),a=parseInput(f.get('base')),b=parseInput(f.get('end'));
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>=b)return notify('Closing time must follow opening time');
 await act('competition.settings',{competitionId:contest()?.id,base:a,end:b,phase:f.get('phase'),title:f.get('title')},()=>{render();const d=eventsRootNode.querySelector('.mgrTop details,.customCompetitionSettings');if(d){d.open=true;acknowledge(d.querySelector('.primary'),'Saved')}})
}
function entry(k){
 if(!editable(k))return;
 const e=byEntry(contest(),k);
 modal(e?'Edit entry':'Submit entry','<form onsubmit="saveEntry(event,'+actionId(k)+')">'+field('Entry name','name',e?.name,'text','required maxlength="90"')+field('Builders (Minecraft names, separated by commas)','host',e?.host||me,'text','required maxlength="240"')+area('Description','desc',e?.desc||'',1000)+(e?'<div class="row">'+e.photos.map(p=>'<img alt="" style="width:64px;height:48px;object-fit:cover" src="'+src(p)+'">').join('')+'</div>':'')+field(e?'Replace photos (leave empty to keep current photos)':'Photos','images','','file','multiple accept="image/png,image/jpeg,image/webp" '+(e?'':'required'))+'<small>Up to 6 photos, each automatically compressed to 1 MB or less. First photo is the cover.</small><p role="alert"></p><div class="row">'+btn('Cancel','pop.close()')+'<button class="primary">'+(e?'Save changes':'Submit entry')+'</button></div></form>',false)
}
async function saveEntry(ev,k){
 ev.preventDefault();const form=ev.target,q=contest(),before=byEntry(q,k),button=form.querySelector('.primary');
 if(button.disabled||!editable(k))return;
 const f=new FormData(form),files=f.getAll('images').filter(x=>x.size),name=f.get('name').trim(),host=f.get('host').trim();
 const fail=t=>{form.querySelector('[role=alert]').textContent=t;button.disabled=false};
 if(!name||!host)return fail('Enter a name and at least one builder.');
 if(!files.length&&!before)return fail('Add a cover photo.');
 if(files.length>6||files.some(x=>!/^image\/(jpeg|png|webp)$/.test(x.type)||x.size>25*1024*1024))return fail('Choose up to 6 JPG, PNG or WebP images of up to 25 MB each.');
 button.disabled=true;button.textContent='Saving…';
 try{
 const photos=files.length?[]:before.photos;
 for(const f of files)photos.push(await upload(f));
 if(!pop.open||!pop.contains(form))return;
 if(contest()?.id!==q.id||!editable(k))return fail('Access or voting status changed. Reopen the entry.');
 await commit('entry.save',{competitionId:q.id,id:k||undefined,name,host,desc:f.get('desc').trim(),photos});
 pop.close();render()
 }catch(error){fail(error.message||'Could not save your entry. Please retry.')}
 finally{button.textContent=before?'Save changes':'Submit entry'}
}
function withdraw(k){const q=contest(),e=byEntry(q,k);if(!e||!owns(e)||!canPost||phase(q)!=='scheduled')return;ask('Withdraw submission?',e.name,'Withdraw',()=>act('entry.withdraw',{competitionId:q.id,id:k}))}
function feature(k){if(isStaff)act('event.feature',{id:k})}
function removeEvent(k){if(!isStaff)return;ask('Remove event?',eventBy(k).name,'Remove',()=>act('event.remove',{id:k}))}
document.addEventListener('jmc:staff-view',()=>{if(window.jmcStaffView!==true){clearPrivate();if(verified)render()}if(saving){pendingRefresh=true;return}pop.close();refresh()});
function archiveMarkup(a){
 const winners=Array.isArray(a.winners)?a.winners:[];
 if(winners.length)return '<div class="panel"><h3>'+esc(a.title)+'</h3><p>Announced winners (order and vote totals not available)</p>'+winners.map(w=>'<p>'+resultNames(typeof w==='string'?w:w.name||w.host||'')+'</p>').join('')+'</div>';
 const q=normalCompetition(a);return '<div class="panel"><h3>'+esc(a.title)+'</h3>'+(q?.points?standingsMarkup(q):'<p>Detailed standings unavailable.</p>')+'</div>'
}
''')
# fix legacy render
rep("if(!verified&&['staff','edit','create'].includes(route)){app.textContent='Checking access…';return}",r'''
if(loading||unavailable){$('newEvent').hidden=true;renderTabs();app.innerHTML=loading?'<div class="panel" role="status">Loading shared events…</div>':'<div class="panel" role="alert"><h2>Events temporarily unavailable</h2><p>'+esc(unavailable)+'</p>'+btn('Retry','refresh()','primary')+'</div>';return}
if(!verified&&['staff','edit','create'].includes(route)){app.textContent='Checking access…';return}
''')
rep("if(!draft||old!==route||oldId!==id){draft=contest()?.votes.slice()||[];}",r'''const q=contest(),nextKey=route==='voting'&&q?q.id:'';if(draftKey!==nextKey||old!==route||oldId!==id){draft=q?.votes.slice()||[];draftKey=nextKey;}else if(q){draft=draft.filter(k=>!!byEntry(q,k))}''')
i=s.index("+(s.archive||[]).map(a=>")
j=s.index(":overview();",i)
s=s[:i]+"+(s.archive||[]).map(archiveMarkup).join('')"+s[j:]
rep("window.onhashchange=()=>{pop.close();render();window.scrollTo(0,0)};setInterval(()=>{if(route==='voting'&&contest()?.phase==='Auto'&&app.dataset.phase!==phase()){pop.close();render()}else tick()},10000);render()",r'''
window.onhashchange=()=>{pop.close();render();window.scrollTo(0,0);if(route==='voting'||route==='staff')refreshSoon()};
function refreshSoon(){if(!saving&&!refreshing)refresh({quiet:true})}
setInterval(()=>{if(route==='voting'&&contest()?.phase==='Auto'&&app.dataset.phase!==phase()&&!activeEdit()){render();refreshSoon()}else tick();if(!document.hidden&&Date.now()-lastFetch>60000)refreshSoon()},10000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSoon()});render();refresh({quiet:true})
''')
# role in modal event manage and avoid HTML injection

rep("area('Final standings (one entry per line, in finishing order)','standingText',(e.standings||[]).join('\\n'))+", "(!e.competition?area('Final standings (one entry per line, in finishing order)','standingText',(e.standings||[]).join('\\n')):'<p>Standings are calculated automatically from ballots. Manage publication in the Voting page.</p>')+")
rep("e.guests.map(n=>'<img class=\"face\" src=\"https://mc-heads.net/avatar/'+encodeURIComponent(n)+'/32\" alt=\"\"> '+esc(n))", "e.guests.map(n=>(/^[A-Za-z0-9_]{1,16}$/.test(n)?'<img class=\"face\" loading=\"lazy\" src=\"https://mc-heads.net/avatar/'+n+'/32\" alt=\"\"> ':'')+esc(n))")
# Audit polish: linked categories within the same route, current calendar, semantics, stable focus.
rep('''if(route==='community'&&old!==route){filter=cats[id]||'';search='';selectedDay=''}''', '''if(route==='community'&&(old!==route||oldId!==id)){filter=cats[id]||'';search='';selectedDay=''}''')
rep('''const anchor=target||eventsRootNode.activeElement;''', '''const anchor=target||eventsRootNode.activeElement;''')
rep('''const root=pop.open?pop:app;''', '''const root=pop.open?pop:app;''')
rep('''clearTimeout(timer);timer=setTimeout(()=>note.remove(),5500)''', '''clearTimeout(timer);timer=setTimeout(()=>{if(!note.querySelector('button'))note.remove()},8000)''')
rep('''function link(label,path,cls='btn'){return '<a class="'+cls+'" href="#'+path+'">'+label+'</a>'}''', '''function link(label,path,cls='btn'){return '<a class="'+esc(cls)+'" href="#'+esc(path)+'" '+(cls==='on'?'aria-current="page"':'')+'>'+label+'</a>'}''')
rep('<nav id="tabs"></nav>', '<nav id="tabs" aria-label="Events sections"></nav>')
rep('\'<button type="button" data-iso="\'+iso+\'" aria-label="\'+iso+\'"', '\'<button type="button" data-iso="\'+iso+\'" aria-label="\'+esc(d.toLocaleDateString(\'en-US\',{weekday:\'long\',month:\'long\',day:\'numeric\',year:\'numeric\',timeZone:\'UTC\'}))+\'"')
rep('''function selectDay(iso){selected=iso;cursor=new Date(iso.slice(0,7)+'-01T00:00Z');paint();$('days').querySelector('[aria-pressed=true]').focus({preventScroll:true})}''', '''function selectDay(iso){selected=iso;cursor=new Date(iso.slice(0,7)+'-01T00:00Z');paint();$('days').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}''')
rep('''function apply(v){input.value=v;input.dispatchEvent(new Event('change',{bubbles:true}));syncDates(form);pop.close();button.focus({preventScroll:true})}''', '''function apply(v){if(!form.isConnected){pop.close();return}input.value=v;input.dispatchEvent(new Event('change',{bubbles:true}));syncDates(form);pop.close();button.focus({preventScroll:true})}''')
# Important: hide private state immediately if user toggles Staff view off; no stale data returned to UI.
# Keep form snapshots for concurrency; don't replace existing recap unless actually edited.
rep('''o.standings=lines(o.standingText);o.recap=o.recap.trim();''', '''if(!old.competition&&typeof o.standingText==='string'&&o.standingText!==(old.standings||[]).join('\\n'))o.standings=lines(o.standingText);if(o.recap.trim()===(old.recap||'').trim())delete o.recap;else o.recap=o.recap.trim();''')
rep(''' const event={...o,photo,start:+t,cap:+o.cap,duration:+o.duration};''', ''' const event={...o,photo,start:+t,cap:+o.cap,duration:+o.duration,...(old&&Number.isInteger(old.revision)?{revision:old.revision}:{})};''')
rep('''const response=await commit('event.save',{id:old?.id,event});''', '''const started=location.hash;const response=await commit('event.save',{id:old?.id,event});if(location.hash!==started){render();return}''')
rep("if(!canPost||!manage(e))return;ask('Cancel event?'", "if(!e||!canPost||!manage(e))return;ask('Cancel event?'")
rep('''if(!isStaff)return;ask('Remove event?',eventBy(k).name''', '''if(!isStaff||!eventBy(k))return;ask('Remove event?',eventBy(k).name''')
rep('''pop.className='compact';$('accept').onclick=()=>{pop.close();accepted()}''', '''pop.className='compact';$('accept').onclick=()=>{const button=$('accept');if(button.disabled)return;button.disabled=true;pop.close();accepted()}''')
rep('''}catch(error){notify(error.message,input);submit.disabled=false}''', '''}catch(error){mutationError(error,input);submit.disabled=false}''')
rep('''catch(error){fail(error.message||'Could not save the event. Please retry.')}''', '''catch(error){mutationError(error,submit)}''')
rep('''function standingsMarkup(q){''', '''function standingsMarkup(q){''')
# Publishing a zero-ballot contest must not pretend everyone is a winner.
rep("return '<p>'+Number(q.ballotCount||0)+' ballots</p>'+(!order.length?'<p>No entries.</p>':order.map(k=>'<p>#'", "return '<p>'+Number(q.ballotCount||0)+' ballots</p>'+(!order.length?'<p>No entries.</p>':!q.ballotCount?'<p>No ballots were cast; no winner has been determined.</p>':order.map(k=>'<p>#'")
rep('''const p=phase(q),result=p==='results'&&!!q.points,order=result?rankings(q):q.order.slice();''', '''const p=phase(q),result=p==='results'&&!!q.points,ranked=result&&Number(q.ballotCount)>0,order=result?rankings(q):q.order.slice();''')
rep('''rank=result?order.findIndex(n=>points(q,n)===points(q,k))+1:0;''', '''rank=ranked?order.findIndex(n=>points(q,n)===points(q,k))+1:0;''')
rep('''(result?rank===1:draft.includes(k))''', '''(ranked?rank===1:!result&&draft.includes(k))''')
rep('''(result?(['','🥇 ','🥈 ','🥉 '][rank]||'#'+rank+' '):'')''', '''(ranked?(['','🥇 ','🥈 ','🥉 '][rank]||'#'+rank+' '):'')''')
rep('''results:'Results published'};''', '''results:ranked?'Results published':!result?'Results temporarily unavailable.':'Results published. No ballots were cast; no winner has been determined.'};''')
# avoid implying generic new official contest is always Nether Hub
rep('\'<div class="hero"><div class="tag">Season 7 · Official JMC Event</div><img src="\'+art+\'" alt="Road to the End"><h2>\'+esc(q.title)+\'</h2><p>Help choose the hub we’ll build together in Survival.</p>\'', '\'<div class="hero"><div class="tag">Season 7 · Official JMC Event</div>\'+(q.id===\'nether-hub\'?\'<img src="\'+art+\'" alt="Road to the End">\':\'\')+\'<h2>\'+esc(q.title)+\'</h2><p>\'+(q.id===\'nether-hub\'?\'Help choose the hub we’ll build together in Survival.\':\'Take part in an official JMC competition.\')+\'</p>\'')
rep('''(id?'':'<img src="'+art+'" alt="Road to the End">')''', '''(q.id==='nether-hub'?'<img src="'+art+'" alt="Road to the End">':'')''')
rep('''(id?'':'<p>Visit Creative using '+btn('Copy /plot world nether',"copy('/plot world nether',this)")+'</p>')''', '''(q.id==='nether-hub'?'<p>Visit Creative using '+btn('Copy /plot world nether',"copy('/plot world nether',this)")+'</p>':'')''')
# Server ballot revision, preserve unsaved choice across refresh but detect stale external ballot.
rep('''const q=contest(),nextKey=route==='voting'&&q?q.id:'';if(draftKey!==nextKey||old!==route||oldId!==id){draft=q?.votes.slice()||[];draftKey=nextKey;}else if(q){draft=draft.filter(k=>!!byEntry(q,k))}''', '''const q=contest(),nextKey=route==='voting'&&q?q.id:'';if(draftKey!==nextKey||old!==route||oldId!==id||(String(draft)===String(draftClean)&&q)){draft=q?.votes.slice()||[];draftClean=draft.slice();draftRevision=Number(q?.ballotRevision||0);draftKey=nextKey;}else if(q){draft=draft.filter(k=>!!byEntry(q,k))}''')
rep('''await commit('ballot.save',{competitionId:q.id,choices:draft.slice()});draft=contest()?.votes.slice()||[];pop.close();render();notify('Your private ballot was saved.')''', '''const started=location.hash;await commit('ballot.save',{competitionId:q.id,choices:draft.slice(),expectedRevision:draftRevision});if(location.hash!==started){render();return}draft=contest()?.votes.slice()||[];draftClean=draft.slice();draftRevision=Number(contest()?.ballotRevision||0);pop.close();render();notify('Your private ballot was saved.')''')
rep(''' catch(error){notify(error.message)}''', ''' catch(error){mutationError(error)}''')
rep('''function swap(i){[draft[i-1],draft[i]]=[draft[i],draft[i-1]];render()}''', '''function swap(i){if(i<=0||i>=draft.length)return;const k=draft[i];[draft[i-1],draft[i]]=[draft[i],draft[i-1]];render();eventsRootNode.querySelector('[data-ballot-key="'+k+'"]')?.focus({preventScroll:true})}''')
rep('''pop.close();render()}\nfunction pick(k)''', '''pop.close();render();eventsRootNode.querySelector('[data-ballot-key="'+k+'"]')?.focus({preventScroll:true})}\nfunction pick(k)''')
# data-key is from sanitized id only. Announce pressed state to screen readers.
rep('''return btn(rank<0?'Rank #'+Math.min(3,draft.length+1):'✓ #'+(rank+1)+' · Remove','choose('+actionId(k)+')',rank>=0?'active':'')''', '''return btn(rank<0?'Rank #'+Math.min(3,draft.length+1):'✓ #'+(rank+1)+' · Remove','choose('+actionId(k)+')',rank>=0?'active':'').replace('<button ','<button data-ballot-key="'+k+'" aria-pressed="'+(rank>=0)+'" ')''')
# Competition revision from the displayed form; do not preserve old mutable title after archive.
rep('''competitionId:contest()?.id,base:a,end:b''', '''competitionId:contest()?.id,revision:contest()?.revision,base:a,end:b''')
rep('''const q=s.competition;if(q?.phase''', '''const q=s.competition;if(q?.phase''')
rep('''Archive published results first if you want to keep them.''', '''Archive the current published competition before creating another.''')
rep('''if(!isStaff)return;ask('Replace the active contest?','Archive the current published competition before creating another.','Replace',''', '''if(!isStaff)return;if(s.competition)return notify('Archive the current published competition before creating another.');ask('Create a new competition?','The new competition will have its own submissions and votes.','Create',''')
rep('''await commit('entry.save',{competitionId:q.id,id:k||undefined,name,host,desc:f.get('desc').trim(),photos});''', '''await commit('entry.save',{competitionId:q.id,id:k||undefined,revision:before?.revision,name,host,desc:f.get('desc').trim(),photos});''')
rep('''}catch(error){fail(error.message||'Could not save your entry. Please retry.')}''', '''}catch(error){fail(error.message||'Could not save your entry. Please retry.');mutationError(error,button)}''')
rep('''{competitionId:q.id,id:k}))}''', '''{competitionId:q.id,id:k,revision:e.revision}))}''')
# Better support mobile: larger touch hit regions for nav and time picker without layout overflow.
rep("</style></template>", """#tabs a{min-height:44px;display:inline-flex;align-items:center}.row.rsvps button,.ballot button,.pickerActions button,.pickTime{min-height:44px}.body{overflow-wrap:anywhere}.event h3{overflow-wrap:anywhere}.feedback button{margin-top:6px}.calendar button:focus-visible,#tabs a:focus-visible{outline:2px solid var(--g);outline-offset:2px}@media(pointer:coarse){.days button{min-height:40px}.mgrNav a{min-height:44px;padding:12px 0}}</style></template>""")
# Write standalone stage
Path('frontend/events.html').write_text(s)
road=Path('baseline/road.html').read_text()
start=road.index("function syncVoteButton(){")
end=road.index("\n})();",start)
road=road[:start]+r'''
const api='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/roadmap';
let busy=false;
async function previewEvents(){
 if(busy||document.hidden)return;busy=true;
 const link=document.getElementById('testVoteLink'),box=document.getElementById('eventDemoCards');
 try{
  const response=await fetch(api,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error();
  const s=await response.json();if(!Array.isArray(s.events))throw Error();const q=s.competition;
  box.textContent='';
  s.events.filter(e=>!e.cancel&&e.start+60000*e.duration>(s.serverNow||Date.now())).sort((a,b)=>a.start-b.start).slice(0,3).forEach(e=>{
   if(!/^[A-Za-z0-9_-]{1,100}$/.test(e.id))return;
   const a=document.createElement('a'),b=document.createElement('strong'),t=document.createElement('small');a.href='./events/#event/'+encodeURIComponent(e.id);a.style.cssText='display:grid;gap:6px;border:1px solid #314639;padding:20px;border-radius:14px;background:#0c1914;color:white;overflow-wrap:anywhere';b.textContent=e.name;t.style.color='#a1ee57';t.textContent=jmcShow(e.start,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'},true);a.append(b,t);box.append(a)
  });
  if(!box.children.length)box.textContent='No upcoming community events.';
  const official=q&&q.id==='nether-hub';
  const phase=official?(q.effectivePhase||(q.phase==='Auto'?(s.serverNow||Date.now())<q.base?'scheduled':(s.serverNow||Date.now())<q.end?'open':'closed':q.phase)):null;
  document.dispatchEvent(new CustomEvent('jmc:road-voting',{detail:official?{phase,base:q.base,end:q.end,mode:q.phase}:null}));
  link.hidden=!official;link.style.display=official?'inline-flex':'none';
  if(official)link.textContent=phase==='open'?(q.hasBallot?'✓ View my ballot':'Vote now'):phase==='results'?'View results':phase==='scheduled'?'View competition':'Voting closed · View competition';
 }catch{box.textContent='Community events are temporarily unavailable.';document.dispatchEvent(new CustomEvent('jmc:road-voting',{detail:null}));link.hidden=true;link.style.display='none'}
 finally{busy=false}
}
previewEvents();window.addEventListener('pageshow',previewEvents);document.addEventListener('visibilitychange',previewEvents);setInterval(previewEvents,60000);
'''+road[end:]

road=road.replace("let selected=null,previewIndex=null,displayIndex=0;", "let selected=null,previewIndex=null,displayIndex=0,votingState=null;const baselineVoting=[ends[0],starts[1],ends[1]];\n document.addEventListener('jmc:road-voting',e=>{votingState=e.detail;if(votingState&&Number.isFinite(votingState.base)&&Number.isFinite(votingState.end)){ends[0]=starts[1]=votingState.base;ends[1]=votingState.end;}else{ends[0]=baselineVoting[0];starts[1]=baselineVoting[1];ends[1]=baselineVoting[2];}refresh()});",1)
road=road.replace("const active=starts.findIndex", "let active=starts.findIndex",1)
road=road.replace("const upcoming=starts.findIndex", "let upcoming=starts.findIndex",1)
road=road.replace("return {done,active,upcoming,seg};",r'''
   if(votingState){
    if(votingState.phase==='scheduled'){done[0]=false;done[1]=false;active=0;upcoming=1;}
    else if(votingState.phase==='open'){done[0]=true;done[1]=false;active=1;upcoming=2;}
    else if(votingState.phase==='closed'||votingState.phase==='results'){done[0]=true;done[1]=true;if(active===0||active===1)active=-1;if(upcoming===0||upcoming===1)upcoming=2;}
   }
   return {done,active,upcoming,seg};''',1)
road=road.replace("const statusText=i===last?'FIGHT DAY':'IN PROGRESS'", "const statusText=i===1&&votingState?'VOTING '+({'scheduled':'SCHEDULED','open':'OPEN','closed':'CLOSED','results':'RESULTS PUBLISHED'}[votingState.phase]||'STATUS'):i===last?'FIGHT DAY':'IN PROGRESS'",1)
road=road.replace("if(nextLabel.textContent!==next)nextLabel.textContent=next;",r'''
   if(viewed===1&&votingState){
    if(votingState.phase==='closed'){next='';value='Staff reviewing results'}
    else if(votingState.phase==='results'){next='';value='Results published'}
    else if(votingState.phase==='open'&&votingState.mode!=='Auto'){next='';value='Voting is open'}
    else if(votingState.phase==='scheduled'&&votingState.mode!=='Auto'){next='';value='Accepting submissions'}
   }else if(viewed<=1&&!votingState){next='';value='Voting status unavailable'}
   if(nextLabel.textContent!==next)nextLabel.textContent=next;''',1)
Path('frontend/road.html').write_text(road)
