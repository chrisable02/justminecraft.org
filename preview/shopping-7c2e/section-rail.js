/* Highlight the currently visible section, without changing the page's routing. */
(() => {
 for (const rail of document.querySelectorAll('[data-jmc-scrollspy]')) {
  const entries = [...rail.querySelectorAll('a[href^="#"]')].map(link => ({link, target: document.getElementById(link.hash.slice(1))})).filter(item => item.target);
  let frame=0;
  const update=()=>{
   frame=0;
   const shown=entries.filter(({link,target})=>{const visible=!target.hidden&&target.getClientRects().length>0;link.hidden=!visible;return visible});
   if(!shown.length)return;
   const header=document.querySelector('header.nav');
   const rootPadding=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
   const top=Math.max(105,(header?.getBoundingClientRect().bottom||0)+22);
   let active=shown[0];
   for(const entry of shown) if(entry.target.getBoundingClientRect().top<=Math.max(top,rootPadding+(parseFloat(getComputedStyle(entry.target).scrollMarginTop)||0)+3))active=entry;
   const root=document.scrollingElement;
   if(root&&root.scrollTop>0&&root.scrollTop+root.clientHeight>=root.scrollHeight-4)active=shown.at(-1);
   for(const entry of entries){if(entry===active)entry.link.setAttribute('aria-current','location');else entry.link.removeAttribute('aria-current')}
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(update)};
  for(const {link,target} of entries){
   link.addEventListener('click',()=>{if(target instanceof HTMLDetailsElement)target.open=true;queue()});
   new MutationObserver(queue).observe(target,{attributes:true,attributeFilter:['hidden','style','open']});
  }
  for(const event of ['scroll','resize','hashchange','pageshow','load'])addEventListener(event,queue,{passive:true});
  update();
 }
})();
