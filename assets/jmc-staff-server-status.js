(()=>{
  let pending=false,signature='';
  function publishOnline(names,players=[]){
    window.jmcStaffOnlineNames=names;
    window.jmcStaffOnlineSkinIds=new Map(players.map(p=>[p.name_clean.toLowerCase(),p.uuid]));
    document.dispatchEvent(new Event('jmc:staff-online'));
  }
  async function refresh(){
    const main=document.getElementById('staffMain'),overview=document.getElementById('staffOverview'),ledger=document.getElementById('staffLedgerPanel');if(pending||!main||main.hidden||document.hidden||(overview?.hidden&&ledger?.hidden))return;pending=true;
    try{
      const r=await fetch('https://api.mcstatus.io/v2/status/java/play.justminecraft.org?query=true&ts='+Date.now(),{cache:'no-store'});
      if(!r.ok)throw Error('Status unavailable');const d=await r.json();if(main.hidden||document.hidden)return;
      document.getElementById('staffStatusDot')?.classList.toggle('online',!!d.online);
      const pc=document.getElementById('staffPlayerCount');if(pc)pc.textContent=d.online?(d.players?.online||0)+' online':'Server offline';
      const players=window.jmcStatusPlayers(d);
      publishOnline(players.map(p=>p.name_clean),players);
      const box=document.getElementById('staffOnlinePlayers');
      const nextSignature=JSON.stringify([d.online,d.players?.online||0,players]);
      if(box&&nextSignature!==signature){
        signature=nextSignature;
        box.replaceChildren();
        players.forEach(p=>{
          const n=p.name_clean,x=document.createElement('div');x.className='online-chip';
          const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';
          if(typeof window.jmcSkin==='function')window.jmcSkin(img,n,58,p.uuid);
          const label=document.createElement('span');label.textContent=n;x.append(img,label);box.appendChild(x);
        });
        const total=d.players?.online||0;
        if(d.online&&players.length<total){const note=document.createElement('div');note.className='online-chip';note.textContent=players.length?'Showing '+players.length+' of '+total+' online':'Player names temporarily unavailable';box.appendChild(note);}
      }
    }catch{
      signature='';document.getElementById('staffOnlinePlayers')?.replaceChildren();
      publishOnline([]);const p=document.getElementById('staffPlayerCount');if(p)p.textContent='Status unavailable';
      document.getElementById('staffStatusDot')?.classList.remove('online');
    }finally{pending=false;}
  }
  document.addEventListener('jmc:staff-authorized',refresh);
  refresh();
  // Reuse the same status request instead of polling the server separately for Ledger.
  setInterval(()=>{const main=document.getElementById('staffMain'),ledger=document.getElementById('staffLedgerPanel'),overview=document.getElementById('staffOverview');if(!document.hidden&&main&&!main.hidden&&((ledger&&!ledger.hidden)||(overview&&!overview.hidden)))refresh();},60000);
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.dataset.copy));
})();
