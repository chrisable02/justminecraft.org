/* One account verification per page, shared by the header, Store, Stats and Staff. */
(()=>{
 'use strict';
 let pending=null, cached=null, checked=0;
 window.jmcSession=()=>{
  if(pending)return pending;
  if(cached&&Date.now()-checked<15000)return Promise.resolve(cached);
  pending=(async()=>{
   let error;
   for(let attempt=0;attempt<3;attempt++){
    try{
     const r=await fetch('https://auth.justminecraft.org/me',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(8000)});
     if([401,403].includes(r.status))return {authenticated:false,user:null};
     if(!r.ok)throw Error('Auth temporarily unavailable ('+r.status+')');
     return await r.json();
    }catch(e){error=e;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,650*(attempt+1)))}
   }
   throw error;
  })().then(d=>{cached=d;checked=Date.now();return d}).finally(()=>{pending=null});
  return pending;
 };
 window.jmcSessionInvalidate=()=>{cached=null;checked=0};
 window.jmcMembershipStatus=d=>{
  if(!d?.authenticated||!d.user)return {allowed:false,message:'Log in with Discord to continue.',login:true,join:true};
  const u=d.user,roles=(u.roles||[]).map(r=>String(r.name||r).trim().toLowerCase().replace(/[\s_-]+/g,''));
  if(u.in_jmc_discord!==true)return {allowed:false,message:'Join the JMC Discord and complete the whitelist application first.',join:true};
  if(u.timed_out===true||roles.includes('timeout')||roles.includes('timedout'))return {allowed:false,message:'Your account is currently timed out. You can use this feature when your timeout ends.'};
  if(u.pending===true||!roles.includes('whitelisted'))return {allowed:false,message:'You need to complete the JMC whitelist application before using this feature.',join:true};
  return {allowed:true};
 };
 window.jmcMembershipPrompt=async(container,buttonClass='btn btn-secondary')=>{
  container.replaceChildren();const msg=document.createElement('p');msg.setAttribute('role','status');msg.textContent='Checking your Discord account…';container.append(msg);
  try{const gate=window.jmcMembershipStatus(await window.jmcSession());if(!container.isConnected)return;msg.textContent=gate.allowed?'Your account is eligible. Please refresh and try again.':gate.message;
   for(const [show,label,url] of [[gate.login,'Log In with Discord','https://auth.justminecraft.org/login'],[gate.join,'Join JMC Discord','https://discord.gg/SxK7QYqeD7']])if(show){const link=document.createElement('a');link.className=buttonClass;link.textContent=label;link.href=url;container.append(link,document.createTextNode(' '))}
  }catch{msg.textContent='Discord account verification is temporarily unavailable. Please try again.'}
 };
 window.jmcStaffEligible=d=>Boolean(d?.authenticated&&d.user?.id&&d.user.in_jmc_discord===true&&d.user.timed_out!==true&&d.user.pending!==true&&(d.user.roles||[]).some(r=>['Admin','Moderator','Helper'].includes(r.name))&&!(d.user.roles||[]).some(r=>['timeout','timedout'].includes(String(r.name).trim().toLowerCase().replace(/[\s_-]+/g,''))));
})();
(()=>{'use strict';const AUTH='https://auth.justminecraft.org';const box=document.getElementById('jmcAuth');if(!box)return;const staffRoles=new Set(['Admin','Moderator','Helper']);const displayRoles=new Set(['Admin','Moderator','Helper','Founder','Event Team','Shopping Council','Community Figure','Guide','Server Booster','Booster','ALT','Whitelisted','Supporter','Patron','Sponsor','Legend']);const join=document.getElementById('jmcJoinCta');const navJoin=document.querySelectorAll('.join-nav-link');const staffLinks=document.querySelectorAll('.staff-nav-link');const applyNav=(inGuild,staff)=>{navJoin.forEach(el=>el.style.display=inGuild?'none':'');staffLinks.forEach(el=>el.hidden=!staff);if(join){join.classList.toggle('jmc-join-hidden',inGuild);join.classList.add('jmc-join-ready')}};try{const cached=JSON.parse(sessionStorage.getItem('jmcHeaderState')||'null');if(cached)applyNav(!!cached.inGuild,false)}catch{}const btn=document.getElementById('jmcUserBtn'),menu=document.getElementById('jmcAccountMenu');btn?.addEventListener('click',e=>{e.stopPropagation();const open=menu.classList.toggle('open');btn.setAttribute('aria-expanded',String(open))});document.addEventListener('click',e=>{if(!box.contains(e.target)){menu?.classList.remove('open');btn?.setAttribute('aria-expanded','false')}});const notificationHash=()=>['/','/index.html','/marketplace/'].includes(location.pathname)&&location.hash==='#notifications';
const takeNotificationHash=()=>{if(notificationHash()){history.replaceState(history.state,'',location.pathname+location.search);return true}return false};
const notificationIntentKey='jmc-open-notifications-after-login';
function createNotificationDialog(){
   const dialog=document.createElement('dialog');dialog.id='jmcNotificationsDialog';dialog.setAttribute('aria-labelledby','jmcNotificationsTitle');
   dialog.innerHTML='<div class="notificationHeader"><h2 id="jmcNotificationsTitle">Notifications</h2><button type="button" class="notificationClose" aria-label="Close notifications"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></button></div><div class="notificationContent" aria-live="polite"></div>';
   const css=document.createElement('style');css.textContent=`
   #jmcNotificationsDialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(1000px,calc(100vw - 28px));max-width:100%;max-height:calc(100dvh - 32px);padding:22px;background:#101a15;color:#f1f6f0;border:1px solid #ffffff29;border-radius:17px;box-shadow:0 18px 70px #0009;font:15px/1.5 Inter,system-ui,sans-serif;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#79cf2d #0b1712;z-index:100000;color-scheme:dark}
   #jmcNotificationsDialog::backdrop{background:#000a}
   #jmcNotificationsDialog *{box-sizing:border-box}
   #jmcNotificationsDialog .notificationHeader{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px}
   #jmcNotificationsDialog h2{margin:0;font-size:23px;line-height:1.2;color:#f5f7f1;letter-spacing:-.02em;text-transform:none}
   #jmcNotificationsDialog h3{font-size:16px;line-height:1.3;margin:20px 0 6px;color:#f5f7f1;text-transform:none}
   #jmcNotificationsDialog p{margin:6px 0 11px;color:#b7c6bc;font-size:14px;line-height:1.5}
   #jmcNotificationsDialog .notificationClose{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:1px solid #ffffff25;padding:0;line-height:1;background:#1b2920;color:#eff6eb;cursor:pointer;flex:none}
   #jmcNotificationsDialog .notificationClose svg{display:block;pointer-events:none}
   #jmcNotificationsDialog .notificationSwitch{display:flex;align-items:center;justify-content:space-between;width:100%;gap:12px;padding:11px 12px;background:#12231a;color:#f1f6f0;border:1px solid #354a38;border-radius:9px;font:inherit;font-weight:700;text-align:left;cursor:pointer}
   #jmcNotificationsDialog .notificationSwitch>span:first-child{overflow-wrap:anywhere;min-width:0}
   #jmcNotificationsDialog .notificationTrack{width:36px;height:20px;background:#43554c;border-radius:12px;position:relative;flex:none}
   #jmcNotificationsDialog .notificationTrack:after{content:'';width:14px;height:14px;background:#f1f5ef;position:absolute;left:3px;top:3px;border-radius:50%;transition:transform .15s}
   #jmcNotificationsDialog [aria-checked=true] .notificationTrack{background:#92e840}
   #jmcNotificationsDialog [aria-checked=true] .notificationTrack:after{transform:translateX(16px);background:#07100d}
   #jmcNotificationsDialog .notificationSwitch+.notificationSwitch{margin-top:7px}
   #jmcNotificationsDialog .notificationDate{display:block;font-size:12px;color:#a8b9ad;margin:3px 4px 10px}
   #jmcNotificationsDialog .notificationAction{border:1px solid #63784d;background:#17251a;color:#b8f579;padding:9px 13px;border-radius:9px;font:inherit;font-weight:700;cursor:pointer}
   #jmcNotificationsDialog button:focus-visible{outline:2px solid #a1ee57;outline-offset:3px}
   #jmcNotificationsDialog button:disabled{cursor:wait;opacity:.7}
   #jmcNotificationsDialog .notificationError{color:#f5c9a9}
   #jmcNotificationsDialog .notificationGrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin-top:16px}
   #jmcNotificationsDialog .notificationGroup{grid-column:span 2;min-width:0;background:#0c1711;border:1px solid #ffffff18;border-radius:12px;padding:13px;display:flex;flex-direction:column;gap:7px}
   #jmcNotificationsDialog .notificationGroupWide{grid-column:span 3}
   #jmcNotificationsDialog .notificationGroupFull{grid-column:1/-1}
   #jmcNotificationsDialog .notificationGroup h3{margin:0 0 3px;font-size:15px}
   #jmcNotificationsDialog .notificationGroup p{margin:-2px 2px 3px;font-size:12px;line-height:1.45}
   #jmcNotificationsDialog .notificationGroup .notificationSwitch{padding:9px 10px;min-height:44px;font-size:13px;line-height:1.3}
   #jmcNotificationsDialog .notificationGroup .notificationSwitch+.notificationSwitch{margin:0}
   #jmcNotificationsDialog .notificationFooter{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:14px}
   #jmcNotificationsDialog .notificationFooter p{margin:0;font-size:12px}
   #jmcNotificationsDialog .notificationIntro{margin-bottom:0}
   @media(max-width:850px){#jmcNotificationsDialog .notificationGrid{grid-template-columns:repeat(2,minmax(0,1fr))}#jmcNotificationsDialog .notificationGroup{grid-column:span 1}#jmcNotificationsDialog .notificationGroupFull{grid-column:1/-1}}
   @media(max-width:560px){#jmcNotificationsDialog{padding:16px}#jmcNotificationsDialog .notificationGrid{grid-template-columns:minmax(0,1fr);gap:9px}#jmcNotificationsDialog .notificationGroup{padding:11px}#jmcNotificationsDialog .notificationFooter{align-items:flex-start}}

   `;if(!document.getElementById('jmcNotificationsDialogStyle')){css.id='jmcNotificationsDialogStyle';document.head.append(css)}document.body.append(dialog);
   dialog.querySelector('.notificationClose').onclick=()=>dialog.close();
   let outside=false;
   const isOutside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
   dialog.addEventListener('pointerdown',e=>{outside=e.isPrimary&&e.button===0&&e.target===dialog&&isOutside(e)});
   dialog.addEventListener('pointercancel',()=>{outside=false});
   dialog.addEventListener('click',e=>{if(outside&&e.target===dialog&&isOutside(e))dialog.close();outside=false});
   return dialog;
}
function openGuestNotifications(){
 takeNotificationHash();
 if(document.getElementById('jmcNotificationsDialog')?.open)return;
 const dialog=createNotificationDialog(),body=dialog.querySelector('.notificationContent');
 const p=document.createElement('p');p.textContent='Log in with Discord to manage your notifications.';
 const login=document.createElement('a');login.className='notificationAction';login.href=AUTH+'/login';login.textContent='Log In with Discord';login.addEventListener('click',()=>{try{sessionStorage.setItem(notificationIntentKey,String(Date.now()))}catch{}});
 const joinLink=document.createElement('a');joinLink.className='notificationAction';joinLink.href='https://discord.gg/SxK7QYqeD7';joinLink.textContent='Join JMC Discord';body.append(p,login,joinLink);dialog.addEventListener('close',()=>{dialog.remove();box.querySelector('.jmc-login')?.focus()},{once:true});dialog.showModal();
}
window.jmcSession().then(d=>{window.jmcStatsIdentity=d.authenticated&&d.user?{uuid:d.user.minecraft_uuid||null,name:d.user.minecraft_username||d.user.minecraft_name||d.user.nickname||null}:null;window.jmcMascotIdentity=d.authenticated&&d.user?{uuid:d.user.minecraft_uuid||d.user.minecraftUuid||null,name:d.user.minecraft_username||d.user.minecraft_name||d.user.minecraftName||d.user.minecraftUsername||null,discordId:d.user.id||null,nickname:d.user.nickname||null,inGuild:!!d.user.in_jmc_discord}:null;document.dispatchEvent(new Event('jmc:stats-auth'));window.jmcPresenceUser=d.authenticated&&d.user?.in_jmc_discord===true?String(d.user.id):null;document.dispatchEvent(new Event('jmc:presence-auth'));if(!d.authenticated||!d.user){applyNav(false,false);try{sessionStorage.removeItem('jmcHeaderState')}catch{}if(notificationHash())openGuestNotifications();window.addEventListener('hashchange',()=>{if(notificationHash())openGuestNotifications()});return}const u=d.user;const eligible=window.jmcStaffEligible(d);
const roleNames=(u.roles||[]).map(r=>String(r.name||r).trim().toLowerCase().replace(/[\s_-]+/g,''));
window.jmcEventAccount={id:String(u.id||''),name:u.minecraft_username||u.minecraft_name||u.nickname||u.username,canPost:!!u.id&&u.in_jmc_discord===true&&u.timed_out!==true&&u.pending!==true&&roleNames.includes('whitelisted')&&!roleNames.includes('timeout')&&!roleNames.includes('timedout')};
const pref='jmc-staff-view:'+String(u.id);
const inGuild=!!u.in_jmc_discord||eligible;
const readView=()=>{if(!eligible)return false;try{return localStorage.getItem(pref)!=='off'}catch{return true}};
let control,track,knob;
function showView(staff){
 staff=eligible&&staff&&!window.jmcStaffAccessRevoked;
 applyNav(inGuild,staff);
 try{sessionStorage.setItem('jmcHeaderState',JSON.stringify({inGuild,staff}))}catch{}
 if(control){
  control.setAttribute('aria-checked',String(staff));
  track.style.background=staff?'#92e840':'#43554c';
  knob.style.transform=staff?'translateX(16px)':'none';
 }
 const roles=(u.roles||[]).filter(r=>staff||!staffRoles.has(r.name)).filter(r=>displayRoles.has(r.name)||['supporter','patron','sponsor','legend','alt','booster'].includes(String(r.name).trim().toLowerCase())).sort((a,b)=>b.position-a.position);const top=roles.find(r=>Number(r.color)>0);document.getElementById('jmcUserName').style.removeProperty('color');if(top){document.getElementById('jmcUserName').style.setProperty('color','#'+Number(top.color).toString(16).padStart(6,'0'),'important')}const holder=document.getElementById('jmcAccountRoles');if(holder){holder.replaceChildren();for(const r of roles){const badge=document.createElement('span');badge.className='jmc-role-badge';badge.textContent=r.name.toUpperCase();const hex=r.color?'#'+Number(r.color).toString(16).padStart(6,'0'):'#9daaa1';badge.style.color=hex;badge.style.borderColor=hex+'88';badge.style.backgroundColor=hex+'18';holder.appendChild(badge)}}
 window.jmcStaffView=staff;
 document.dispatchEvent(new CustomEvent('jmc:staff-view',{detail:{active:staff}}));
 if(!staff&&eligible&&document.getElementById('staffMain')){
  document.getElementById('staffMain').style.setProperty('display','none','important');
  location.replace('/');
 }
}
function accountSwitch(id,label){
 const control=document.createElement('button');
 control.type='button';control.id=id;
 control.setAttribute('role','switch');
 control.style.cssText='display:flex;align-items:center;justify-content:space-between;width:100%;gap:14px;padding:12px 4px;background:transparent;color:#eef6eb;border:0;border-top:1px solid #ffffff20;font:inherit;font-weight:700;cursor:pointer';
 control.textContent=label;
 const track=document.createElement('span');track.setAttribute('aria-hidden','true');
 track.style.cssText='width:36px;height:20px;padding:3px;box-sizing:border-box;border-radius:12px';
 const knob=document.createElement('span');knob.style.cssText='display:block;width:14px;height:14px;background:#07100d;border-radius:50%';
 track.appendChild(knob);control.appendChild(track);menu.insertBefore(control,menu.querySelector('.logout'));

 return {control,track,knob};
}
if(menu){
 const notifications=document.createElement('button');
 notifications.type='button';notifications.id='jmcNotificationsLink';notifications.textContent='Notifications';notifications.setAttribute('aria-haspopup','dialog');
 notifications.style.cssText='display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 4px;border:0;border-top:1px solid #ffffff20;background:none;color:#eef6eb;font:inherit;font-weight:700;cursor:pointer;text-align:left';
 const arrow=document.createElement('span');arrow.textContent='›';arrow.setAttribute('aria-hidden','true');notifications.appendChild(arrow);menu.insertBefore(notifications,menu.querySelector('.logout'));
 let notificationDialog,notificationBusy=false,notificationRequest=0;
 const reminderAPI=AUTH+'/preview/road-to-end-8f42c7/events-api/';
 const durationLabel=n=>n%1440===0?n/1440+' day'+(n===1440?'':'s'):n%60===0?n/60+' hour'+(n===60?'':'s'):n+' minutes';
 async function reminderRequest(action){
  // Production uses the existing live Events state and independent Marketplace state.
  // Never copy preview browser preferences into either database.
  const shopTargets=new Set(['shop-updates','restock-updates']);
  const marketAPI=AUTH+'/marketplace-api/';
  async function call(root, change, market){
   const response=await fetch(root+(change?'action':'state'),{credentials:'include',cache:'no-store',method:change?'POST':'GET',
    ...(change?{headers:{'Content-Type':'application/json'},body:JSON.stringify({action:market?'preference':'reminder.preference',...change})}:{}),
    signal:AbortSignal.timeout(20000)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(typeof result.error==='string'?result.error:'Notification preferences are temporarily unavailable.');
   const state=result.state||result;
   if(String(state.account?.id||'')!==String(u.id))throw Error('Sign in again to manage your notifications.');
   if(!market&&!state.reminders)throw Error('Server and Event preferences are unavailable.');
   return state;
  }
  const all=action?.target==='all',isShop=shopTargets.has(action?.target);
  // "All" is a deliberate opt-out of BOTH systems. Independently attempt both writes,
  // even if the other is unavailable; never claim success on a partial result.
  const eventChange=action&&(!isShop||all)?action:null,marketChange=action&&(isShop||all)?action:null;
  const [eventsResult,marketResult]=await Promise.allSettled([
   call(reminderAPI,eventChange,false),call(marketAPI,marketChange,true)
  ]);
  if((eventChange&&eventsResult.status==='rejected')||(marketChange&&marketResult.status==='rejected')){
   if(all){const failed=[eventsResult.status==='rejected'?'Server & Events':null,marketResult.status==='rejected'?'Marketplace':null].filter(Boolean);throw Error('Could not turn off '+failed.join(' and ')+' notifications. Try Turn Off All Notifications again.')}
   throw (isShop?marketResult.reason:eventsResult.reason);
  }
  if(eventsResult.status==='rejected'&&marketResult.status==='rejected')throw Error('Notification preferences are unavailable. Try again.');
  const events=eventsResult.status==='fulfilled'?eventsResult.value:null,market=marketResult.status==='fulfilled'?marketResult.value:null;
  const reminders=events?.reminders||{categoriesVersion:2,targets:[],enabled:false,configured:false};
  const targets=new Set(reminders.targets||[]);
  if(market?.preference)targets.add('shop-updates');
  if(market?.restockPreference)targets.add('restock-updates');
  return {...events,account:u,reminders:{...reminders,targets:[...targets]},marketAvailable:!!market,eventAvailable:!!events,marketEnabled:market?.deliveryEnabled===true};
 }
 function openNotifications(){
  menu.classList.remove('open');btn?.setAttribute('aria-expanded','false');
  if(!notificationDialog){
   notificationDialog=createNotificationDialog();
   notificationDialog.addEventListener('close',()=>{notificationRequest++;btn?.focus()});
   window.addEventListener('pagehide',()=>{if(notificationDialog.open)notificationDialog.close()});
  }
  if(!notificationDialog.open)notificationDialog.showModal();
  loadNotifications();
 }
 function renderNotifications(state){
  const body=notificationDialog.querySelector('.notificationContent'),r=state.reminders,targets=new Set(r.targets||[]);
  body.replaceChildren();
  let container=body;
  function append(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;container.append(n);return n}
  const events=(state.events||[]).filter(e=>!e.cancel&&e.start>(state.serverNow||Date.now())&&(state.rsvp?.[e.id]||targets.has(e.id))).sort((a,b)=>a.start-b.start);
  function toggle(target,label){
   const on=targets.has(target),b=document.createElement('button');b.type='button';b.className='notificationSwitch';b.setAttribute('role','switch');b.setAttribute('aria-checked',String(on));
   const name=document.createElement('span');name.textContent=label;const track=document.createElement('span');track.className='notificationTrack';track.setAttribute('aria-hidden','true');b.append(name,track);container.append(b);b.onclick=()=>saveNotification(target,!on,b);return b;
  }
  append('p','Choose which private Discord notifications you receive. Everything is optional.','notificationIntro');
  if(!state.eventAvailable)append('p','Server & Events preferences are unavailable. Try again shortly.','notificationError');
  else if(!r.enabled||!r.configured)append('p','Server & Events delivery is paused. You can still save your preferences.','notificationError');
  const grid=document.createElement('div');grid.className='notificationGrid';body.append(grid);
  function group(title,cls=''){container=document.createElement('section');container.className='notificationGroup'+(cls?' '+cls:'');grid.append(container);append('h3',title)}
  if(state.eventAvailable){
  if(r.categoriesVersion>=2){
   group('Server Updates');
   toggle('major-updates','Major Server Updates');
   toggle('changelogs','Server Changelogs');
   group('Official JMC Events');
   toggle('official-announcements','Official Event Announcements');
   toggle('official','Official Voting Reminders');
   group('Community Events');
   toggle('community-announcements','Community Event Announcements');
   toggle('community-voting','Community Voting Reminders');
   append('p','Voting reminders arrive '+durationLabel(r.votingMinutes)+' before voting closes, only if you haven’t voted.');
   group('My Events & Results', 'notificationGroupWide');
   toggle('my-events','My Event Reminders');
   append('p','Reminders '+durationLabel(r.longMinutes)+' and '+durationLabel(r.shortMinutes)+' before events you RSVP to.');
   toggle('results','Competition Results');
   append('p','Results for competitions you entered or voted in.');
   if(!targets.has('my-events')&&events.length){
    group('Individual Event Reminders', 'notificationGroupFull');append('p','Or choose just the events you want reminders for.');
    for(const e of events){toggle(e.id,e.name);append('small',new Date(e.start).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),'notificationDate')}
   }
  }else{
   group('Official JMC Events');append('p','Remind me '+durationLabel(r.votingMinutes)+' before scheduled official voting closes if I haven’t voted.');
   toggle('official','Official Voting Reminders');
   group('My Event Reminders');append('p','Remind me '+durationLabel(r.longMinutes)+' and '+durationLabel(r.shortMinutes)+' before events I choose.');
   if(!events.length)append('p','No upcoming events you have RSVP’d to.');
   for(const e of events){toggle(e.id,e.name);append('small',new Date(e.start).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),'notificationDate')}
  }
  }
  group('Marketplace', 'notificationGroupWide');
  if(!state.marketAvailable)append('p','Marketplace preferences are unavailable. Try again shortly.','notificationError');
  else{if(!state.marketEnabled)append('p','Marketplace delivery is paused. You can still save your preferences.','notificationError');
  toggle('shop-updates','Shop Updates');append('p','Out of stock reports, custom/bulk orders and status changes for your shops. Each owner chooses their own preferences.');
  toggle('restock-updates','Restock Alerts');append('p','When an item you reported out of stock is restocked.');}
  container=document.createElement('div');container.className='notificationFooter';body.append(container);
  if(targets.size||!state.eventAvailable||!state.marketAvailable){const off=append('button','Turn Off All Notifications','notificationAction');off.type='button';off.onclick=()=>saveNotification('all',false,off)}
  append('p','You can turn notifications off at any time.','notificationDate');
 }
 async function loadNotifications(){
  const request=++notificationRequest,body=notificationDialog.querySelector('.notificationContent');
  body.textContent='Loading preferences…';
  try{const state=await reminderRequest();if(notificationDialog.open&&request===notificationRequest)renderNotifications(state)}
  catch(e){if(notificationDialog.open&&request===notificationRequest){body.textContent=e.message||'Could not load notification preferences.';const retry=document.createElement('button');retry.type='button';retry.className='notificationAction';retry.textContent='Retry';retry.onclick=loadNotifications;body.append(document.createElement('br'),retry)}}
 }
 async function saveNotification(target,enabled,button){
  if(enabled&&!window.jmcMembershipStatus(await window.jmcSession().catch(()=>null)).allowed){const notice=document.createElement('div');notice.className='notificationError';button.after(notice);await window.jmcMembershipPrompt(notice,'notificationAction');return}if(notificationBusy)return;notificationBusy=true;const request=++notificationRequest,body=notificationDialog.querySelector('.notificationContent');
  body.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{const state=await reminderRequest({target,enabled});document.dispatchEvent(new Event('jmc:reminder-change'));if(notificationDialog.open&&request===notificationRequest){renderNotifications(state);const next=[...body.querySelectorAll('button')].find(b=>b.textContent===button.textContent);next?.focus()}}
  catch(e){if(notificationDialog.open&&request===notificationRequest){const message=document.createElement('p');message.className='notificationError';message.setAttribute('role','alert');message.textContent=e.message||'Could not save preference.';body.querySelector('.notificationError[role="alert"]')?.remove();button.after(message)}}
  finally{notificationBusy=false;body.querySelectorAll('button').forEach(b=>b.disabled=false);if(notificationDialog.open&&request!==notificationRequest)loadNotifications()}
 }
 notifications.addEventListener('click',openNotifications);
 const openNotificationLink=()=>{if(takeNotificationHash())openNotifications()};
 window.addEventListener('hashchange',openNotificationLink);
 document.addEventListener('jmc:open-notifications',openNotifications);
 let pendingNotification=false;try{const t=Number(sessionStorage.getItem(notificationIntentKey));pendingNotification=t>0&&Date.now()-t>=0&&Date.now()-t<600000;sessionStorage.removeItem(notificationIntentKey)}catch{}
 if(notificationHash()){openNotificationLink()}else if(pendingNotification){openNotifications()}

 if(document.body.classList.contains('jmc-home-preview')){
 const mini=accountSwitch('jmcMiniMeSwitch','Mini Me');
 const syncMini=()=>{
  let on=false;try{on=localStorage.getItem('jmc-mascot-visible')==='yes'}catch{}
  mini.control.setAttribute('aria-checked',String(on));
  mini.track.style.background=on?'#92e840':'#43554c';
  mini.knob.style.transform=on?'translateX(16px)':'none';
 };
 mini.control.addEventListener('click',()=>{
  try{localStorage.setItem('jmc-mascot-visible',mini.control.getAttribute('aria-checked')==='true'?'no':'yes')}catch{return}
  syncMini();window.dispatchEvent(new Event('jmc:mini-change'));
 });
 window.addEventListener('storage',syncMini);window.addEventListener('pageshow',syncMini);syncMini();
 }
}
if(eligible&&menu){
 ({control,track,knob}=accountSwitch('jmcStaffViewSwitch','Staff view'));
 control.addEventListener('click',()=>{
  if(window.jmcStaffAccessRevoked)return;
  const next=control.getAttribute('aria-checked')!=='true';
  try{localStorage.setItem(pref,next?'on':'off')}catch{}
  showView(next);
 });
 const sync=()=>{const next=readView();if(next!==window.jmcStaffView)showView(next)};
 window.addEventListener('storage',e=>{if(!e.key||e.key===pref)sync()});
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
}
const name=u.nickname||u.global_name||u.username;for(const id of ['jmcUserAvatar','jmcMenuAvatar']){const el=document.getElementById(id);if(el&&u.avatar_url)el.src=u.avatar_url}document.getElementById('jmcUserName').textContent=name;document.getElementById('jmcMenuName').textContent=name;document.getElementById('jmcMenuUsername').textContent='@'+u.username;
showView(readView());
box.classList.add('logged-in')}).catch(()=>{const login=box.querySelector('.jmc-login');if(login){login.textContent='Account unavailable';login.title='Discord verification is temporarily unavailable. Refresh to try again.';login.setAttribute('aria-label','Discord account verification temporarily unavailable')}if(join)join.classList.add('jmc-join-ready')}).finally(()=>{box.classList.add('auth-ready');if(window.jmcStaffView===undefined){window.jmcStaffView=false;document.dispatchEvent(new CustomEvent('jmc:staff-view',{detail:{active:false}}))}});})();


