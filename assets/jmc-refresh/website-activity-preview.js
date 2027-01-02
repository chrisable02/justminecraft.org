(()=>{
 'use strict';
 const main=document.getElementById('staffMain'),overview=document.getElementById('staffOverview');
 const box=document.getElementById('websiteOnlineUsers'),count=document.getElementById('websiteOnlineCount');
 if(!main||!overview||!box||!count)return;
 const A='https://auth.justminecraft.org',names={'/':'Homepage','/gallery/':'World Gallery','/rules/':'Server Rules','/world/':'World Guide','/community/':'Community','/staff/':'Staff Dashboard','/events/':'Events','/news/':'News','/store/':'Store','/marketplace/':'Marketplace','/shopping/':'Marketplace','/stats/':'Leaderboards','/server-info/':'Server Info'};
 const ago=t=>{const s=Math.max(0,Math.floor((Date.now()-t)/1000));return s<10?'Now':s<60?s+'s ago':Math.floor(s/60)+'m ago'};
 const active=()=>!main.hidden&&!overview.hidden&&!document.hidden;
 let busy=false,epoch=0,last=0;
 function clear(text='Unavailable'){epoch++;box.replaceChildren();count.textContent=text}
 async function load(){
  if(!active()||busy||Date.now()-last<30000)return;
  busy=true;last=Date.now();const seq=epoch;
  try{
   const r=await fetch(A+'/staff/online',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(10000)});
   if([401,403].includes(r.status)){clear();window.jmcStaffDenied?.();return}
   if(!r.ok)throw Error('Unavailable');
   const d=await r.json();if(seq!==epoch||!active())return;
   count.textContent=d.count+' online';box.replaceChildren();
   for(const u of d.users||[]){
    const row=document.createElement('div');row.className='website-user';
    const avatar=document.createElement('img');avatar.alt='';
    try{const url=new URL(u.avatar_url);if(url.protocol==='https:')avatar.src=url.href}catch{}
    const info=document.createElement('div'),name=document.createElement('strong'),page=document.createElement('span'),time=document.createElement('time');
    name.textContent=u.name;page.className='page';const path=String(u.page||'').replace(/^\/preview\/shopping-7c2e(?=\/)/,'');page.textContent=names[path]||path;time.textContent=ago(u.last_seen);info.append(name,page);row.append(avatar,info,time);box.appendChild(row);
   }
  }catch{if(seq===epoch)clear()}finally{busy=false;if(!active())last=0}
 }
 function onVisibility(){if(!active()){epoch++;last=0}else load()}
 document.addEventListener('jmc:staff-clear',()=>clear());
 document.addEventListener('jmc:staff-authorized',load);
 document.addEventListener('visibilitychange',onVisibility);
 const obs=new MutationObserver(onVisibility);for(const el of [main,overview])obs.observe(el,{attributes:true,attributeFilter:['hidden']});
 setInterval(load,30000);load();
})();
