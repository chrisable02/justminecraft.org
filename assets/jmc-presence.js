(()=>{'use strict';
const A='https://auth.justminecraft.org';
const INTERVAL=5*60*1000;
let lastBeat=0,inFlight=false,retryAt=0,failures=0,retryTimer=0;
const beat=async()=>{
  const user=window.jmcPresenceUser;if(!user)return;
  const key='jmc:lastHeartbeat:'+user;
  if(document.hidden||inFlight||Date.now()<retryAt||Date.now()-lastBeat<INTERVAL)return;
  try{if(Date.now()-Number(localStorage.getItem(key)||0)<INTERVAL)return;}catch{}
  clearTimeout(retryTimer);inFlight=true;
  try{
    const response=await fetch(A+'/heartbeat',{method:'POST',credentials:'include',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({page:location.pathname}),signal:AbortSignal.timeout(10000)});
    if(response.ok){lastBeat=Date.now();failures=0;retryAt=0;try{localStorage.setItem(key,String(lastBeat))}catch{}}
    else if([401,403].includes(response.status)){window.jmcPresenceUser=null;retryAt=Date.now()+INTERVAL}
    else if(response.status===429){
      const raw=response.headers.get('Retry-After'),seconds=Number(raw),date=Date.parse(raw);
      const wait=raw?(Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-Date.now():INTERVAL):INTERVAL;
      retryAt=Date.now()+Math.max(INTERVAL,wait);
    }else throw Error('Heartbeat unavailable');
  }catch{failures=Math.min(failures+1,5);retryAt=Date.now()+Math.min(INTERVAL,15000*2**(failures-1));}finally{inFlight=false;if(retryAt>Date.now()&&!document.hidden&&window.jmcPresenceUser&&retryAt-Date.now()<2147483647)retryTimer=setTimeout(beat,retryAt-Date.now()+25)}
};
document.addEventListener('jmc:presence-auth',beat);
beat();
setInterval(beat,INTERVAL);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)beat()});
})();