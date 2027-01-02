/* Unified design preview. Public and authorized read data can be displayed.
   Only the isolated Marketplace preview API can accept real writes. */
(()=>{
  'use strict';
  const host='https://auth.justminecraft.org';
  const marketplace='/preview/shopping-7c2e/api/';
  const fetchOriginal=window.fetch.bind(window);
  window.fetch=(input,options)=>{
    const method=String(options?.method||input?.method||'GET').toUpperCase();
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
    if(!['GET','HEAD','OPTIONS'].includes(method)&&!(url.origin===host&&url.pathname.startsWith(marketplace))){
      return Promise.resolve(new Response(JSON.stringify({error:'This is a visual preview. Live changes and checkout are disabled.',message:'This is a visual preview. Live changes and checkout are disabled.'}),{status:403,headers:{'Content-Type':'application/json'}}));
    }
    return fetchOriginal(input,options);
  };
})();

/* A reload opens at the top; normal navigation, deep links and Back/Forward
   retain their default behavior. Stop correcting as soon as the player interacts. */
(()=>{
  const navigation=performance.getEntriesByType?.('navigation')?.[0];
  const reload=navigation ? navigation.type==='reload' : performance.navigation?.type===1;
  if(!reload)return;
  window.jmcPreviewReload=true;
  const previous=history.scrollRestoration;
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  let cancelled=false,finished=false;
  const top=()=>{if(!cancelled)window.scrollTo({top:0,left:0,behavior:'instant'});};
  const events=['wheel','touchstart','pointerdown','keydown'];
  const cancel=()=>{cancelled=true;};
  for(const event of events)window.addEventListener(event,cancel,{passive:true,once:true});
  top();
  document.addEventListener('DOMContentLoaded',top,{once:true});
  window.addEventListener('load',top,{once:true});
  window.addEventListener('pageshow',()=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(finished)return;
      top();finished=true;
      if('scrollRestoration' in history)history.scrollRestoration=previous||'auto';
      for(const event of events)window.removeEventListener(event,cancel);
    }));
  },{once:true});
})();

/* Canonical labels for every preview header, including shared injected menus. */
(()=>{
  const root='/preview/shopping-7c2e/';
  const labels={'':'Home','server-info/':'Info','rules/':'Rules','world/':'World Guide','events/':'Events','shopping/':'Marketplace','stats/':'Leaderboards','store/':'Store','staff/':'Staff'};
  const rank=Object.values(labels);
  const normalize=()=>{
    for(const a of document.querySelectorAll('header.nav .nav-links>a,.mobile-drawer a')){
      const u=new URL(a.href,location.href);
      if(u.origin!==location.origin||a.classList.contains('join-nav-link'))continue;
      let path=u.pathname.startsWith(root)?u.pathname.slice(root.length):u.pathname.replace(/^\//,'');
      path=path.replace(/index\.html$/,'');
      if(path&&!path.endsWith('/'))path+='/';
      if(path==='gallery/'&&a.textContent.trim()==='Gallery')path='shopping/';
      if(!Object.hasOwn(labels,path))continue;
      if(a.textContent.trim()!==labels[path])a.textContent=labels[path];
      if(u.pathname!==root+path)a.href=root+path+u.search+u.hash;
    }
    for(const nav of document.querySelectorAll('header.nav .nav-links,.mobile-drawer')){
      const links=[...nav.children].filter(a=>a.matches('a')&&!a.classList.contains('join-nav-link')&&rank.includes(a.textContent.trim()));
      const sorted=[...links].sort((a,b)=>rank.indexOf(a.textContent.trim())-rank.indexOf(b.textContent.trim()));
      if(links.some((a,i)=>a!==sorted[i])){
        const anchor=nav.querySelector('.join-nav-link,.header-indicator');
        for(const link of sorted)nav.insertBefore(link,anchor);
      }
    }
  };
  const start=()=>{
    normalize();
    for(const el of document.querySelectorAll('header.nav .nav-links,.mobile-drawer')){
      new MutationObserver(normalize).observe(el,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href']});
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
