(()=>{'use strict';const AUTH='https://auth.justminecraft.org';const box=document.getElementById('jmcAuth');if(!box)return;const staffRoles=new Set(['Admin','Moderator','Helper']);const displayRoles=new Set(['Admin','Moderator','Helper','Founder','Event Team','Shopping Council','Community Figure','Guide','Server Booster','Booster','ALT','Whitelisted','Supporter','Patron','Sponsor','Legend']);const join=document.getElementById('jmcJoinCta');const navJoin=document.querySelectorAll('.join-nav-link');const staffLinks=document.querySelectorAll('.staff-nav-link');const applyNav=(inGuild,staff)=>{navJoin.forEach(el=>el.style.display=inGuild?'none':'');staffLinks.forEach(el=>el.hidden=!staff);if(join){join.classList.toggle('jmc-join-hidden',inGuild);join.classList.add('jmc-join-ready')}};try{const cached=JSON.parse(sessionStorage.getItem('jmcHeaderState')||'null');if(cached)applyNav(!!cached.inGuild,false)}catch{}const btn=document.getElementById('jmcUserBtn'),menu=document.getElementById('jmcAccountMenu');btn?.addEventListener('click',e=>{e.stopPropagation();const open=menu.classList.toggle('open');btn.setAttribute('aria-expanded',String(open))});document.addEventListener('click',e=>{if(!box.contains(e.target)){menu?.classList.remove('open');btn?.setAttribute('aria-expanded','false')}});(async()=>{let lastError;for(let attempt=0;attempt<3;attempt++){try{const response=await fetch(AUTH+'/me',{credentials:'include',cache:'no-store'});if(!response.ok)throw Error('Auth temporarily unavailable ('+response.status+')');return await response.json()}catch(error){lastError=error;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,650*(attempt+1)))}}throw lastError})().then(d=>{window.jmcStatsIdentity=d.authenticated&&d.user?{uuid:d.user.minecraft_uuid||null,name:d.user.minecraft_username||d.user.minecraft_name||d.user.nickname||null}:null;window.jmcMascotIdentity=d.authenticated&&d.user?{uuid:d.user.minecraft_uuid||d.user.minecraftUuid||null,name:d.user.minecraft_username||d.user.minecraft_name||d.user.minecraftName||d.user.minecraftUsername||null,discordId:d.user.id||null,nickname:d.user.nickname||null,inGuild:!!d.user.in_jmc_discord}:null;document.dispatchEvent(new Event('jmc:stats-auth'));window.jmcPresenceUser=d.authenticated&&d.user?.in_jmc_discord===true?String(d.user.id):null;document.dispatchEvent(new Event('jmc:presence-auth'));if(!d.authenticated||!d.user){applyNav(false,false);try{sessionStorage.removeItem('jmcHeaderState')}catch{}return}const u=d.user;const eligible=!!u.id&&(u.roles||[]).some(r=>staffRoles.has(r.name));
const roleNames=(u.roles||[]).map(r=>String(r.name||r).trim().toLowerCase().replace(/[\s_-]+/g,''));
window.jmcEventAccount={id:String(u.id||''),name:u.minecraft_username||u.minecraft_name||u.nickname||u.username,canPost:!!u.id&&roleNames.includes('whitelisted')&&!roleNames.includes('timeout')&&!roleNames.includes('timedout')};
const pref='jmc-staff-view:'+String(u.id);
const inGuild=!!u.in_jmc_discord||eligible;
const readView=()=>{if(!eligible)return false;try{return localStorage.getItem(pref)!=='off'}catch{return true}};
let control,track,knob;
function showView(staff){
 staff=eligible&&staff;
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
 const notifications=document.createElement('a');notifications.href='/events/#notifications';notifications.id='jmcNotificationsLink';notifications.textContent='Notifications';notifications.style.cssText='display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 4px;border-top:1px solid #ffffff20;color:#eef6eb;font:inherit;font-weight:700;text-decoration:none';const arrow=document.createElement('span');arrow.textContent='›';arrow.setAttribute('aria-hidden','true');notifications.appendChild(arrow);menu.insertBefore(notifications,menu.querySelector('.logout'));notifications.addEventListener('click',()=>{menu.classList.remove('open');btn?.setAttribute('aria-expanded','false')});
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
if(eligible&&menu){
 ({control,track,knob}=accountSwitch('jmcStaffViewSwitch','Staff view'));
 control.addEventListener('click',()=>{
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
