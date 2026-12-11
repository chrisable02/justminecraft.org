(()=>{'use strict';
const A='https://auth.justminecraft.org';
const INTERVAL=5*60*1000;
let lastBeat=0,inFlight=false;
const beat=async()=>{
  const user=window.jmcPresenceUser;if(!user)return;
  const key='jmc:lastHeartbeat:'+user;
  if(document.hidden||inFlight||Date.now()-lastBeat<INTERVAL)return;
  try{if(Date.now()-Number(localStorage.getItem(key)||0)<INTERVAL)return;}catch{}
  lastBeat=Date.now();
  inFlight=true;
  try{
    const response=await fetch(A+'/heartbeat',{method:'POST',credentials:'include',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({page:location.pathname})});
    if(response.ok)try{localStorage.setItem(key,String(Date.now()))}catch{}
  }catch{}finally{inFlight=false}
};
document.addEventListener('jmc:presence-auth',beat);
beat();
setInterval(beat,INTERVAL);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)beat()});
})();