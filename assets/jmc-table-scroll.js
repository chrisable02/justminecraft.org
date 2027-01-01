(()=> {
 const regions=[...document.querySelectorAll('.jmc-table-scroll')];
 if(!regions.length)return;
 function sync(region){
   const overflow=region.scrollWidth>region.clientWidth+1||region.scrollHeight>region.clientHeight+1;
   if(overflow&&region.tabIndex!==0)region.tabIndex=0;else if(!overflow&&region.hasAttribute('tabindex'))region.removeAttribute('tabindex');
   document.getElementById(region.dataset.cue)?.classList.toggle('visible',overflow);
 }
 const observer=new ResizeObserver(()=>regions.forEach(sync));
 const content=new MutationObserver(()=>regions.forEach(sync));
 for(const region of regions){
   observer.observe(region);
   const table=region.querySelector('table');
   if(table)observer.observe(table);
   content.observe(region,{childList:true,subtree:true,attributes:true,attributeFilter:['tabindex','class']});
   sync(region);
 }
})();
