(()=> {
 const pending=new WeakMap();
 function manualCopy(value,button){
   const dialog=document.createElement('dialog');
   dialog.className='jmc-copy-dialog';dialog.setAttribute('aria-label','Copy manually');
   const label=document.createElement('label');label.textContent='Select and copy the text below.';
   const field=document.createElement('input');field.type='text';field.readOnly=true;field.value=value;
   label.append(field);
   const close=document.createElement('button');close.type='button';close.textContent='Done';
   close.addEventListener('click',()=>dialog.close());
   dialog.append(label,close);document.body.append(dialog);
   dialog.addEventListener('close',()=>{dialog.remove();button.focus()},{once:true});
   dialog.addEventListener('click',e=>{
     if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}
   });
   dialog.showModal();field.focus();field.select();
 }
 for(const btn of document.querySelectorAll('.mini-copy,#copyBtn')){
   const label=btn.textContent;
   btn.addEventListener('click',async()=>{
     const value=btn.dataset.copy||document.getElementById('serverIp')?.textContent||'';
     if(!value)return;
     clearTimeout(pending.get(btn));
     const target=btn.id==='copyBtn'?btn.closest('.ip'):btn;
     try{
       await navigator.clipboard.writeText(value);
       btn.textContent='✓ Copied!';target?.classList.remove('copied');
       if(target){void target.offsetWidth;target.classList.add('copied')}
       pending.set(btn,setTimeout(()=>{btn.textContent=label;target?.classList.remove('copied')},1200));
     }catch{
       btn.textContent=label;target?.classList.remove('copied');manualCopy(value,btn);
     }
   });
 }
})();
