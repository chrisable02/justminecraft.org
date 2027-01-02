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
