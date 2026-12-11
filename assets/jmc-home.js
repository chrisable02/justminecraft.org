
// Pick 3 different Season 6 photos on each page load.
const season6Featured=[
  {title:"Gaming District",credit:"Lamplad",src:"assets/gaming-district.webp"},
  {title:"The Court Room",credit:"glxy14colourse",src:"assets/court-room.webp"},
  {title:"Community Hat Hall",credit:"glxy14colourse",src:"assets/community-hat-hall.webp"},
  {title:"Shopping Council Meeting",credit:"glxy14colourse",src:"assets/shopping-council-meeting.png"},
  {title:"The Hobbits",credit:"Lamplad",src:"assets/the-hobbits.png"},
  {title:"BEE WHO YOU ARE",credit:"spookip",src:"assets/bee-who-you-are.png"},
  {title:"The End.",credit:"glxy14colourse",src:"assets/the-end.png"},
  {title:"The Guild Hall",credit:"Mr_Whalter",src:"assets/the-guild-hall.png"}
];
for(let i=season6Featured.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[season6Featured[i],season6Featured[j]]=[season6Featured[j],season6Featured[i]]}
const featuredGallery=document.getElementById("featuredGallery");
season6Featured.slice(0,4).forEach(p=>{const card=document.createElement("article");card.className="card";card.dataset.title=p.title;card.dataset.category="season6";card.dataset.credit=p.credit;const img=document.createElement('img');img.className='gallery-img';img.loading='lazy';img.decoding='async';img.src='/assets/thumbs/'+p.src.split('/').pop()+'.webp';img.dataset.fullSrc=p.src;img.alt=p.title;const label=document.createElement('div');label.className='card-label';label.textContent=p.title;card.append(img,label);featuredGallery.appendChild(card)});

// Lightweight JMC motion effects
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if(!reducedMotion){
  const pf=document.getElementById("particleField");
  for(let i=0;i<16;i++){const p=document.createElement("i");p.className="pixel-particle";p.style.left=`${4+Math.random()*92}%`;p.style.setProperty("--size",`${3+Math.random()*5}px`);p.style.setProperty("--duration",`${7+Math.random()*8}s`);p.style.setProperty("--delay",`${-Math.random()*12}s`);p.style.setProperty("--drift",`${-45+Math.random()*90}px`);pf.appendChild(p)}
  const revealEls=document.querySelectorAll(".feature,.gallery-head,.gallery-toolbar,.card,.info-card,.rule-group,.rule-side,.step,.ip");revealEls.forEach(el=>el.classList.add("reveal"));const ro=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in-view");ro.unobserve(e.target)}}),{threshold:.08,rootMargin:"0px 0px -35px"});revealEls.forEach(el=>ro.observe(el));
  document.querySelectorAll(".gallery .card").forEach(card=>{card.classList.add("motion-tilt");card.addEventListener("mousemove",e=>{const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.transform=`translateY(-5px) perspective(850px) rotateX(${-y*3}deg) rotateY(${x*4}deg)`});card.addEventListener("mouseleave",()=>card.style.transform="")});
}

const modal=document.getElementById('modal'), modalTitle=document.getElementById('modalTitle'), modalCredit=document.getElementById('modalCredit'), modalArt=document.getElementById('modalArt');
document.querySelectorAll('.gallery-filter').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.gallery-filter').forEach(b=>b.classList.remove('active'));btn.classList.add('active');const filter=btn.dataset.filter;document.querySelectorAll('.gallery .card').forEach(card=>card.style.display=(filter==='all'||card.dataset.category===filter)?'':'none');}));
document.querySelectorAll('.card').forEach(card=>card.addEventListener('click',()=>{ modalTitle.textContent=card.dataset.title; modalCredit.textContent=`Screenshot by ${card.dataset.credit || 'JMC community'}`; const img=card.querySelector('.gallery-img'); modalArt.replaceChildren();if(img){const full=document.createElement('img');full.src=img.dataset.fullSrc||img.src;full.alt=card.dataset.title||'';modalArt.append(full)}else{modalArt.textContent=(card.dataset.title||'').toUpperCase()} modal.classList.add('open'); }));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))modal.classList.remove('open')});
modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open')});
document.querySelectorAll('.mini-copy').forEach(btn=>btn.addEventListener('click',async()=>{const old=btn.textContent;try{await navigator.clipboard.writeText(btn.dataset.copy);btn.textContent='✓ Copied!';btn.classList.remove('copied');void btn.offsetWidth;btn.classList.add('copied');setTimeout(()=>{btn.textContent=old;btn.classList.remove('copied')},1200)}catch(e){btn.textContent='Copy manually'}}));
document.getElementById('copyBtn').addEventListener('click',async()=>{const btn=document.getElementById('copyBtn'); try{await navigator.clipboard.writeText(document.getElementById('serverIp').textContent);btn.textContent='✓ Copied!';const box=btn.closest('.ip');box.classList.remove('copied');void box.offsetWidth;box.classList.add('copied');setTimeout(()=>{btn.textContent='Copy Server IP';box.classList.remove('copied')},1200)}catch(e){btn.textContent='Select & Copy';}});

async function refreshJmcPlayers(){try{const r=await fetch('https://api.mcstatus.io/v2/status/java/play.justminecraft.org?query=true&ts='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error();const d=await r.json(),dot=document.getElementById('statusDot'),st=document.getElementById('statusText'),pt=document.getElementById('playerText'),count=document.getElementById('onlinePlayerCount'),grid=document.getElementById('onlinePlayerGrid');if(d.online){dot.classList.remove('offline');dot.classList.add('online');st.textContent='Server Online';const online=d.players?.online??0,max=d.players?.max??40;pt.textContent=online+' / '+max+' players';count.textContent=online+' / '+max+' ONLINE';const verifiedPlayerUuids={
rynorunner:'7223b8d6f3b04eb18a1b75f7022a71c0',thorandan:'49a0f5769c46456081d5cc1e6599f47c',chrisable:'9e1ad53ceede44f5a9c074bc0d1af57c',jessdtv:'908453c10a1f491692ad7e9f5055c295',jhchrono:'79598c6979b146a7a9eb7aa4dc4cc93e',spookip:'712b6d3b43c445a287eaa15bac0ff875',konignova:'eb75b9076e7e404a99ecbe556b241deb',deathrady:'76326cd273e54fbaa56bc451b6f0dff7',lamplad:'e57f8093006d400c92a16fdabece5d69',scottradish:'eef69763af9d4ce6bef7cd9bc839004c',rapa81:'d2a4a5f2dc0c4d4d8553a44f24b5c052',glxy14colourse:'b38b6deb86ff46828e5bd82917ec2c6c',thepianomann:'b5dc20532b7442ea983ebea710d180d3',littlemissrobyn:'9ad54129cecf4da8a3207c88f07e5acf',shewhobuilds:'c6f0ab3c2ca1428983dc72a981c4c337',pumkiepie:'417d296efdd34b55aac7e64c988ee611',tymer774:'c40e644e45234255984a4c8a637c2418',ashlynn14:'2d4c94f40ecc46d5872ee00dd0480a9a',inushibaa:'e93e5206dc4d421db8e2f7a06df90fd2',pinto_bean:'b7a9c7fe33c44677a242c0e056b31442',rumgie:'b1a103e1ad24458fa08023e645de4232',jonassn1:'680defc17a04403586e4c933d66d24c2',dixibelle:'da86a9ec6daa49989a5f3fcf78793c92'
};
const list=(d.players?.list||[]).slice().sort((a,b)=>{const anon=x=>{const n=(x.name_clean||x.name_raw||'').trim().toLowerCase();return !n||n==='anonymous player'||n==='anonymous'||n==='unknown'};return Number(anon(a))-Number(anon(b))});if(list.length){grid.innerHTML='';list.forEach((p,i)=>{const rawName=(p.name_clean||p.name_raw||'').trim(),isAnon=!rawName||rawName.toLowerCase()==='anonymous player'||rawName.toLowerCase()==='anonymous'||rawName.toLowerCase()==='unknown',name=isAnon?'Anonymous Player':rawName,uuid=(p.uuid||'').replace(/-/g,'');const chip=document.createElement('div');chip.className='player-chip';const img=document.createElement('img');img.className='player-head';img.alt=name;img.loading='lazy';const verifiedUuid=verifiedPlayerUuids?.[name.toLowerCase()],forceCrafatar=name.toLowerCase()==='thorandan';if(forceCrafatar&&verifiedUuid){img.src='https://crafatar.com/avatars/'+encodeURIComponent(verifiedUuid)+'?size=58&overlay';img.onerror=()=>{img.onerror=null;img.src='https://mc-heads.net/avatar/'+encodeURIComponent(verifiedUuid)+'/58'}}else{img.src='https://mc-heads.net/avatar/'+encodeURIComponent(name)+'/58';img.onerror=()=>{if(!isAnon&&verifiedUuid){img.onerror=null;img.src='https://crafatar.com/avatars/'+encodeURIComponent(verifiedUuid)+'?size=58&overlay'}else if(!isAnon&&uuid){img.onerror=null;img.src='https://mc-heads.net/avatar/'+encodeURIComponent(uuid)+'/58'}}};const label=document.createElement('span');label.className='player-name';if(isAnon){label.innerHTML='Anonymous<br>Player';label.classList.add('anonymous-player-name')}else{label.textContent=name;}
const roles={
  chrisable:['Admin','Server Booster'],
  glxy14colourse:['Admin'],
  shewhobuilds:['Admin'],
  littlemissrobyn:['Maintainer'],
  jessdtv:['Moderator','Event Council','Shopping Council'],
  jhchrono:['Moderator','Event Council','Shopping Council'],
  rapa81:['Moderator','Event Council','Server Booster'],
  thepianomann:['Moderator'],
  thorandan:['Helper'],
  rynorunner:['Helper','Shopping Council'],
  konignova:['Helper'],
  mrwacko:['Founder'],
  scottradish:['Founder','Server Booster'],
  tymer774:['Event Council','Shopping Council'],
  lamplad:['Shopping Council'],
  spookip:['Shopping Council'],
  pumkiepie:['Guide'],
  deathrady:['Server Booster']
};const communityFigures=["_tonex_","ashlynn14","boxofturtles","chrisable","dennse","dixibelle","glxy14colourse","inushibaa","izzzilla","jonassn1","joolicious","konignova","lamplad","littlemissrobyn","noah_massart","mrwacko","patchysunset","pinto_bean","rapa81","rumgie","rynorunner","scottradish","shewhobuilds","spookip","thepianomann","zaius2"];const playerRoles=[...(roles[name.toLowerCase()]||[]),...(communityFigures.includes(name.toLowerCase())?['Community Figure']:[]),'Whitelisted'];
if(playerRoles.length){const tip=document.createElement('div');tip.className='player-role-tip';const tipName=document.createElement('strong');tipName.textContent=name;tip.append(tipName);const badges=document.createElement('div');badges.style.display='flex';badges.style.flexWrap='wrap';badges.style.gap='5px';playerRoles.forEach(role=>{const badge=document.createElement('span');const roleClass=role.toLowerCase().replace(/\s+/g,'-');badge.className='role-badge role-'+roleClass;badge.textContent=role.toUpperCase();badges.appendChild(badge)});tip.append(badges);chip.append(tip)}
chip.append(img,label);grid.appendChild(chip)})}else{const empty=document.createElement('div');empty.className='player-empty';empty.textContent=online?'JMC is reporting '+online+' online, but their usernames are hidden by the server.':'Nobody is online right now.';grid.replaceChildren(empty)}}else{dot.classList.remove('online');dot.classList.add('offline');st.textContent='Server Offline';pt.textContent='play.justminecraft.org';count.textContent='OFFLINE';grid.innerHTML='<div class="player-empty">The server is currently offline.</div>'}playerAge=0;document.getElementById('playerUpdated').textContent='Updated just now';}catch(e){document.getElementById('statusText').textContent='Server Status';document.getElementById('playerText').textContent='play.justminecraft.org';document.getElementById('onlinePlayerCount').textContent='UNAVAILABLE';document.getElementById('onlinePlayerGrid').innerHTML='<div class="player-empty">Could not load the player list.</div>'}}refreshJmcPlayers();setInterval(()=>{if(!document.hidden)refreshJmcPlayers()},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshJmcPlayers()});let playerAge=0;setInterval(()=>{if(document.hidden)return;playerAge++;const el=document.getElementById('playerUpdated');if(el)el.textContent=playerAge<60?'Updated '+playerAge+'s ago':'Updated about '+Math.floor(playerAge/60)+'m ago'},1000);
