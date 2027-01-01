(()=> {
  const btn=document.getElementById('mobileMenuBtn'),drawer=document.getElementById('mobileDrawer');
  if(!btn||!drawer)return;
  const desktop=matchMedia('(min-width:1191px)');
  function setOpen(open,restore=false){
    drawer.classList.toggle('open',open);
    btn.setAttribute('aria-expanded',String(open));
    btn.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    btn.textContent=open?'×':'☰';
    if(!open&&restore&&btn.getClientRects().length)btn.focus();
  }
  btn.addEventListener('click',()=>setOpen(!drawer.classList.contains('open')));
  drawer.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&drawer.classList.contains('open')){
      e.preventDefault();setOpen(false,true);
    }
  });
  document.addEventListener('click',e=>{
    if(drawer.classList.contains('open')&&!drawer.contains(e.target)&&!btn.contains(e.target))
      setOpen(false,drawer.contains(document.activeElement));
  });
  desktop.addEventListener('change',e=>{if(e.matches)setOpen(false)});
  window.addEventListener('pageshow',()=>setOpen(false));
  setOpen(false);
})();
