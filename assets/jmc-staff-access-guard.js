
(async()=>{
  const main=document.getElementById('staffMain');
  const allowed=new Set(['Admin','Moderator','Helper']);
  const notice=document.createElement('div');
  notice.id='staffAccessNotice';
  notice.className='container';
  notice.style.cssText='padding:32px 0;color:#c4ff70;min-height:180px';
  main.before(notice);
  const message=(text,login=false)=>{
    notice.replaceChildren(document.createTextNode(text));
    if(login){
      const link=document.createElement('a');
      link.href='https://auth.justminecraft.org/login';
      link.textContent=' Log In with Discord';
      link.style.cssText='color:#8bea35;text-decoration:underline';
      notice.append(link);
    }
  };
  message('Verifying Discord staff access…');
  for(let attempt=0;attempt<3;attempt++){
    try{
      const response=await fetch('https://auth.justminecraft.org/me',{credentials:'include',cache:'no-store'});
      if(!response.ok)throw Error('Verification temporarily unavailable');
      const data=await response.json();
      if(!data.authenticated||!data.user){message('Please sign in with an authorized JMC staff account.',true);return}
      if(!(data.user.roles||[]).some(role=>allowed.has(role.name))){
        message('Staff access could not be verified. If you have a staff role, wait briefly and refresh.');return;
      }
      try{if(localStorage.getItem('jmc-staff-view:'+data.user.id)==='off'){location.replace('/');return}}catch{}
      main.hidden=false;
      main.style.setProperty('display','block','important');
      main.style.setProperty('visibility','visible','important');
      notice.remove();
      return;
    }catch(error){
      if(attempt<2)await new Promise(resolve=>setTimeout(resolve,(attempt+1)*700));
    }
  }
  message('Discord verification is temporarily unavailable. Please try again shortly.');
})();
