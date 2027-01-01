(()=> {
 let loading=false;
 function syncCharacter(){
  try{if(localStorage.getItem('jmc-mascot-visible')!=='yes')return}catch{return}
  if(loading||document.getElementById('jmc-mascot'))return;
  loading=true;
  const script=document.createElement('script');
  script.src='/assets/jmc-mascot.js?v=1fd68dd2973a';
  script.onerror=()=>{loading=false;script.remove()};
  document.head.appendChild(script);
 }
 for(const change of ['storage','pageshow','jmc:mini-change'])window.addEventListener(change,syncCharacter);
 syncCharacter();
})();
