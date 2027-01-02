(() => {
  'use strict';
  const main=document.getElementById('staffMain');
  if(!main)return;
  const notice=document.createElement('div');
  notice.id='staffAccessNotice';
  notice.className='container';
  notice.style.cssText='padding:32px 0;color:#c4ff70;min-height:180px';
  main.before(notice);
  let epoch=0,pending=false,lastCheck=0,denied=false,accountId=null;
  function message(text,login=false){
    notice.replaceChildren(document.createTextNode(text));
    if(login){
      const link=document.createElement('a');
      link.href='https://auth.justminecraft.org/login';
      link.textContent=' Log In with Discord';
      link.style.cssText='color:#8bea35;text-decoration:underline';
      notice.append(link);
    }
    notice.hidden=false;
  }
  function deny(text='Staff access is no longer verified. Please refresh or sign in again.',login=false){
    epoch++;denied=true;window.jmcStaffAccessRevoked=true;window.jmcSessionInvalidate?.();
    main.hidden=true;
    main.style.setProperty('display','none','important');
    main.style.setProperty('visibility','hidden','important');
    // Remove embedded private tool sessions immediately, rather than only hiding them.
    for(const id of ['staffAmpFrame','staffSeedFrame'])document.getElementById(id)?.removeAttribute('src');
    document.querySelectorAll('.staff-nav-link').forEach(e=>e.hidden=true);
    const control=document.getElementById('jmcStaffViewSwitch');if(control){control.disabled=true;control.setAttribute('aria-checked','false')}
    if(window.jmcStaffView!==false){
      window.jmcStaffView=false;
      document.dispatchEvent(new CustomEvent('jmc:staff-view',{detail:{active:false}}));
    }
    message(text,login);
    document.dispatchEvent(new Event('jmc:staff-clear'));
  }
  window.jmcStaffDenied=()=>deny();
  message('Verifying Discord staff access…');
  async function check(){
    if(pending||document.hidden||denied)return;
    pending=true;const seq=epoch;lastCheck=Date.now();
    try{
      const d=await window.jmcSession();
      if(seq!==epoch)return;
      if(!d.authenticated||!d.user){deny('Please sign in with an authorized JMC staff account.',true);return}
      if(!window.jmcStaffEligible(d)||accountId&&accountId!==String(d.user.id)){deny('Staff access could not be verified. If you have a staff role, wait briefly and refresh.');return}
      accountId=String(d.user.id);
      try{if(localStorage.getItem('jmc-staff-view:'+accountId)==='off'){deny();location.replace('/preview/shopping-7c2e/');return}}catch{}
      if(main.hidden){
        main.hidden=false;
        main.style.setProperty('display','block','important');
        main.style.setProperty('visibility','visible','important');
        notice.hidden=true;
        document.dispatchEvent(new Event('jmc:staff-authorized'));
      }
    }catch{
      if(seq===epoch)deny('Discord verification is temporarily unavailable. Please refresh to try again.');
    }finally{pending=false;}
  }
  document.addEventListener('jmc:staff-view',e=>{if(!main.hidden&&e.detail?.active===false&&!denied)deny()});
  // The header script is at the end of the page, after this guard.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',check,{once:true});else check();
  setInterval(check,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastCheck>15000)check()});
  document.querySelector('.jmc-account-menu .logout')?.addEventListener('click',()=>deny('Signing out…'));
  window.addEventListener('pagehide',e=>{if(e.persisted)deny()});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
