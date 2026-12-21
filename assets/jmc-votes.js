(() => {
  "use strict";
  const section = document.getElementById("jmc-top-voters");
  if (!section) return;
  const podium = section.querySelector(".voter-podium");
  const label = section.querySelector(".monthly-label");
  const note = section.querySelector(".monthly-note");
  const zone = "America/New_York";
  const monthFormat = new Intl.DateTimeFormat("en-US", {year:"numeric",month:"2-digit",timeZone:zone});
  const monthLabel = new Intl.DateTimeFormat("en-US", {year:"numeric",month:"long",timeZone:zone});
  const currentMonth = () => {
    const parts = Object.fromEntries(monthFormat.formatToParts(new Date()).map(p=>[p.type,p.value]));
    return parts.year + "-" + parts.month;
  };
  let displayedMonth = section.dataset.month, lastSignature = "", busy = false;
  let timer;
  function displayMonth(month) {
    const [year,m] = month.split("-").map(Number);
    label.textContent = monthLabel.format(new Date(Date.UTC(year,m-1,15))).toUpperCase();
    section.dataset.month = displayedMonth = month;
  }
  function make(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function render(players) {
    const seen = new Set();
    const sorted = players.filter(p => p && typeof p.name === "string" && /^[A-Za-z0-9_]{1,16}$/.test(p.name) && p.name.toLowerCase() !== "pmc" && Number.isSafeInteger(p.votes) && p.votes > 0)
      .sort((a,b)=>b.votes-a.votes || a.name.localeCompare(b.name,"en",{sensitivity:"base"}))
      .filter(p=>{const key=p.name.toLowerCase();if(seen.has(key))return false;seen.add(key);return true;});
    let rank=0, previous=-1;
    const top = [];
    sorted.forEach((p,i)=>{
      if(p.votes!==previous){rank=i+1;previous=p.votes;}
      if(rank<=3) top.push({...p,rank});
    });
    const signature = JSON.stringify([displayedMonth,top]);
    if(signature===lastSignature)return;
    lastSignature=signature;
    podium.replaceChildren(...(top.length?top.map(p=>{
      const card=make("div","voter-rank");
      const head=make("img");head.alt="";head.width=38;head.height=38;head.loading="lazy";head.decoding="async";
      head.src="https://mc-heads.net/avatar/"+encodeURIComponent(p.name)+"/44";
      const detail=make("div");
      detail.append(make("strong",null,p.name),make("span",null,p.votes+(p.votes===1?" vote":" votes")));
      card.append(make("span","place",String(p.rank)),head,detail);
      return card;
    }):[make("p","monthly-note","No votes recorded this month yet.")]));
  }
  function checkMonth(){
    const month=currentMonth();
    if(displayedMonth!==month){
      displayMonth(month);
      lastSignature="";
      podium.replaceChildren(make("p","monthly-note","Waiting for this month's vote totals."));
      note.textContent="Combined across all 3 voting sites · Awaiting live sync";
    }
    return month;
  }
  async function refresh(){
    if(document.hidden||busy)return;
    const month=checkMonth();
    busy=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch("https://stats.justminecraft.org/api/votes",{credentials:"omit",cache:"no-cache",signal:controller.signal});
      if(!response.ok)throw Error("Vote API unavailable");
      const data=await response.json();
      if(data.month!==currentMonth()||!Array.isArray(data.players)||data.month!==month)throw Error("Invalid vote summary");
      render(data.players);
      note.textContent="Combined across all 3 voting sites";
      note.title="Automatically refreshes every minute";
    } catch {
      note.textContent="Combined across all 3 voting sites · Live sync unavailable";
      note.title="Showing last known totals until the server connection returns.";
    } finally {
      clearTimeout(timeout);
      busy=false;
    }
  }
  function start(){if(timer)return;refresh();timer=setInterval(refresh,60000);}
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
  checkMonth();
  // Initial request only when the section is near the viewport.
  if("IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();start();}
    },{rootMargin:"300px"});
    observer.observe(section);
  }else start();
})();
