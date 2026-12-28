(()=>{
  let pending=false;
  const anonymous=p=>/^(anonymous(?: player)?|unknown)?$/i.test(String(p.name_clean||p.name_raw||'').trim());
  function publishOnline(names){
    window.jmcStaffOnlineNames=names;
    document.dispatchEvent(new Event('jmc:staff-online'));
  }
  async function refresh(){
    if(pending)return;pending=true;
    try{
      const r=await fetch('https://api.mcstatus.io/v2/status/java/play.justminecraft.org?query=true&ts='+Date.now(),{cache:'no-store'});
      if(!r.ok)throw Error('Status unavailable');const d=await r.json();
      document.getElementById('staffStatusDot')?.classList.toggle('online',!!d.online);
      const pc=document.getElementById('staffPlayerCount');if(pc)pc.textContent=d.online?(d.players?.online||0)+' online':'Server offline';
      const players=d.online&&Array.isArray(d.players?.list)?d.players.list:[];
      publishOnline([...new Set(players.filter(p=>!anonymous(p)).map(p=>String(p.name_clean||p.name_raw||'').trim()).filter(n=>/^[a-zA-Z0-9_]{1,16}$/.test(n)))]);
      const box=document.getElementById('staffOnlinePlayers');
      if(box){
        box.replaceChildren();
        players.slice().sort((a,b)=>Number(anonymous(a))-Number(anonymous(b))).slice(0,20).forEach(p=>{
          const n=String(p.name_clean||p.name_raw||'Player'),x=document.createElement('div');x.className='online-chip';
          const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';
          if(typeof window.jmcSkin==='function')window.jmcSkin(img,anonymous(p)?'MHF_Steve':n.trim(),58,anonymous(p)?'':p.uuid);
          const label=document.createElement('span');label.textContent=n;x.append(img,label);box.appendChild(x);
        });
      }
    }catch{
      publishOnline([]);const p=document.getElementById('staffPlayerCount');if(p)p.textContent='Status unavailable';
      document.getElementById('staffStatusDot')?.classList.remove('online');
    }finally{pending=false;}
  }
  refresh();
  // Reuse the same status request instead of polling the server separately for Ledger.
  setInterval(()=>{const main=document.getElementById('staffMain'),ledger=document.getElementById('staffLedgerPanel'),overview=document.getElementById('staffOverview');if(!document.hidden&&main&&!main.hidden&&((ledger&&!ledger.hidden)||(overview&&!overview.hidden)))refresh();},60000);
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.dataset.copy));
})();
