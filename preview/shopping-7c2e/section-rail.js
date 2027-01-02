/* Shared preview section navigation: keep explicit anchor choices until manual scrolling resumes. */
(() => {
 for (const rail of document.querySelectorAll('[data-jmc-scrollspy]')) {
  const entries = [...rail.querySelectorAll('a[href^="#"]')].map(link => ({link, target: document.getElementById(link.hash.slice(1))})).filter(item => item.target);
  let frame=0, chosen=null, manualScroll=false;
  const setActive=active=>{
   for(const entry of entries){if(entry===active)entry.link.setAttribute('aria-current','location');else entry.link.removeAttribute('aria-current')}
  };
  const update=()=>{
   frame=0;
   const shown=entries.filter(({link,target})=>{const visible=!target.hidden&&target.getClientRects().length>0;link.hidden=!visible;return visible});
   if(!shown.length)return;
   if(chosen&&shown.includes(chosen)){setActive(chosen);return}
   chosen=null;
   const header=document.querySelector('header.nav');
   const rootPadding=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
   const top=Math.max(105,(header?.getBoundingClientRect().bottom||0)+22);
   let active=shown[0];
   for(const entry of shown) if(entry.target.getBoundingClientRect().top<=Math.max(top,rootPadding+(parseFloat(getComputedStyle(entry.target).scrollMarginTop)||0)+3))active=entry;
   const root=document.scrollingElement;
   if(root&&root.scrollTop>0&&root.scrollTop+root.clientHeight>=root.scrollHeight-4)active=shown.at(-1);
   setActive(active);
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(update)};
  const select=entry=>{chosen=entry;manualScroll=false;setActive(entry);queue()};
  const signalManual=()=>{manualScroll=true};
  for(const entry of entries){
   entry.link.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button>0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    if(entry.target instanceof HTMLDetailsElement)entry.target.open=true;
    select(entry);
   });
   new MutationObserver(queue).observe(entry.target,{attributes:true,attributeFilter:['hidden','style','open']});
  }
  addEventListener('scroll',()=>{if(manualScroll){chosen=null;manualScroll=false}queue()},{passive:true});
  for(const event of ['wheel','touchmove'])addEventListener(event,e=>{if(!rail.contains(e.target))signalManual()},{passive:true});
  addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable],button'))return;
   if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))signalManual();
  });
  addEventListener('pointerdown',e=>{
   if(e.button===1||(e.target===document.documentElement&&!rail.contains(e.target)))signalManual();
  },{passive:true});
  addEventListener('hashchange',()=>{
   const match=entries.find(entry=>entry.link.hash===location.hash);
   if(match)select(match);else{chosen=null;queue()}
  });
  for(const event of ['resize','pageshow','load'])addEventListener(event,queue,{passive:true});
  update();
 }
})();
