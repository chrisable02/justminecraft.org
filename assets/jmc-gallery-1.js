/* Gallery navigation, accessible photo viewer and keyboard controls. */
const ps=[...document.querySelectorAll('.photo')],bs=[...document.querySelectorAll('.filters button')],m=document.getElementById('modal'),closeButton=document.getElementById('galleryClose');
let lastPhoto=null;
function closePhoto(){m.classList.remove('open');lastPhoto?.focus();lastPhoto=null;}
bs.forEach(b=>{
  b.setAttribute('aria-pressed',String(b.classList.contains('active')));
  b.onclick=()=>{
    bs.forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});
    ps.forEach(p=>p.style.display=b.dataset.f==='all'||p.dataset.cat===b.dataset.f?'':'none');
  };
});
ps.forEach(p=>{
  p.tabIndex=0;p.setAttribute('role','button');p.setAttribute('aria-label','View '+p.dataset.title);
  p.onclick=()=>{
    lastPhoto=p;
    document.getElementById('big').src=p.querySelector('img').dataset.fullSrc||p.querySelector('img').src;
    document.getElementById('big').alt=p.dataset.title;
    document.getElementById('title').textContent=p.dataset.title;
    document.getElementById('credit').textContent='Screenshot by '+p.dataset.credit;
    document.getElementById('seasonMeta').textContent=(p.dataset.cat||'').replace('season','Season ');
    m.classList.add('open');closeButton?.focus();
  };
  p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();p.click();}});
});
closeButton?.addEventListener('click',closePhoto);
document.addEventListener('keydown',e=>{
  if(!m.classList.contains('open'))return;
  if(e.key==='Escape'){e.preventDefault();closePhoto();}
  if(e.key==='Tab'&&closeButton){e.preventDefault();closeButton.focus();}
});
m.onclick=e=>{if(e.target===m)closePhoto();};
