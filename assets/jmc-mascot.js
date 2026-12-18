/* JMC's little wandering skin companion. No WebGL or additional dependencies. */
(()=>{
'use strict';
if(window.top!==window.self||document.getElementById('jmc-mascot'))return;
const STEVE='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAdVBMVEUAAAD///+3g2sAzMyzeV4KvLyqclkAr68ApKSbY0mUYD4ElZWPXj6QWT8FiIiBUzkAf38Denp2SzNVVVV3QjVSPYlqQDBKSkpGOqUAaGhBNZs/Pz86MYk3Nzc/KhVJJRAoKCg0JRIzJBFCHQorHg0mGgokGAjoejraAAAAAXRSTlMAQObYZgAAAtFJREFUeNrtlm132jAMhelKFWuOHdr1hYYkZcbz//+Ju5LjsXRwEujHcSNsOefc50gmEK+KYgyIEJtRq0sVw4AQwBN0DQBmudyTyl0OgDvgcz0g5iZcbuFyQAggxGFoXAO5+nKA7AFUN/m6GAB3BCM29QfU1MuN4kwyDhAIWASZgmZxye7HlEJAwC9XEhxikPvDot6jDLz+tib+qeshBC0D1FmAVpxiZFqviYjVldvQRuYB+vhxorsX4pc7Suz0VkgKCku+/5AYInp9JWIoaf0pCSTOAlJMjuvmu6s/np8PSJqaHW4KIC4BNA5+FuPh44Dv32HBTh7HX9DCX2UH9f1+X9b3xMDSfTeq3K+qyjARnQTs933/B8AO4pMAAvxsBbOABwDmKzjfgpEWPlfQtl273W47TG2L2UKVIWYyVc4NRlgrZJg2kCyOgO4I2ELWe1tVlgij5pDa1Q/A+/sG6REwGtsC8I+P3sAiA3IlWAm1G6sALE4DEI9QMUluxIXPZtQ7JPMEIG0IoYPE5I0C/AiwAmFmJ5cKi2kFCLgVJGV7YxQwtqAFERETY4CboCkAKrOHrJSNbSi5LJkyQgGII6CdAiw8Xso2xkquACMAlTYyqaBTo2CQQdZbhNEiNEMCv2diBUBTwNtbN+pNBZcyYLQiccPvCYBCmAD6HVw/xLqTdJe/DNTjYZMEHSHZZgBnAP8N6PudGHc9hBEA7Wnbep/3BSyMTPDmLVDE6qb/Ug9ZlYEqJKubbvqk2ZetvJOIiCW/5sChAMdEX6jgoSLoKxUYx4taKOeFti0v3Q1UXu2ieUBxdgBB+jpXgo7LAJ0A2iPAZjNiaQUFgKycB4rG/4OiI/DcecGJWC6Vm68AZkgrkJxhzUeDrMtagASgdqUwLd9ESABOASqdFjxE5UlABmnvap8BnDsvFL/YZwCnzwsK4ALgGcCJ8wLnTUCQTP/8Hn4DsAh5tPm8HxQAAAAASUVORK5CYII=';
const ALEX='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAZlBMVEUAAAD////v2r/r0LDvu7HfxKLUt4/zqFiUyJKMvorrmD+GuYTljT97snjegS5xq26UlmuAglpvb29lZWV8Vz51UDhYWFhyTjZPT09sRi5kQSwjYiQrVChcOyc/Pz82NjYYOBYoKCgm8xoJAAAAAXRSTlMAQObYZgAAAwZJREFUeNrtlu1W6jAQRWtjWiaZtCC9/YgC8v4vec9Mg6Uur6b8ve6S0Lo8O2NYmClusOMGF7Nr8HKu2IoDTYPk44K6lvBciePNAm7mlTGz3G2voAaYZg9vFzCCjtnZqoHjAYHDJjAM1tqqgmR7Bahf9tFaA6zND6JwXRpxxosZIkz4uQzOWFmTrJPOUgdjOP1hzu7flmNrJe4wtCBoMgR1LVE1mNIYNbAurpafN5N5Xto8vZbl65PhWg0aRiU/C2Rpa0x5w/LHnjQwZVTgGk755+eyNMbWXDeukQIwMjaRm6qyJjmMtTAi1ziHF0OQQwsul+u1SJBnZsTbRJEgIqzxD8H1erksAt80MLTtCawFpvpScDqtKzhUYpA8yKgAv7Wq4GCripmT4PsKPFGIQxdjbFsPCPiDsbY6tAvBU2K+KRZiCHHquimC0ylGCoH8vjSmVEG4xb0Mmb2MYmGYpgH5boBA7iAIPuxL5CUtT0Q72u0wy6SDioVOosh3k5ggQIZgQB4iDITlOqwoFiaJwzJAcMJARhOShUCX3AGjWMWYYqHv+zghHntwPPaoWQJh58mLRe5FUSpQ6BenWDgi1B81rCAki0oIgiDvQRRlMkh+JdDgi2b78zieEUKEWglRG4gQp+8EEupTeOz78f39/U32n1oKb3iAQ642CWQfPlWAUAr3MtoQ2jck4XmTe7wL7ykPrFkJRkm9HCUuopF8CN6TXsGTEAjvt2+7Gu4Fl/N5xN+PMs6XCwZJLv4BER480MzHFsyfwi9ZpDNSYH7IIKcDPKB4iHSwPk7tVo974ZDYZ1VQ/PKfg9Nsddg6ouWfyCMNh2OqzBbBCdxXUDMq2Cq4r6CmDRVEoRvm4z4Q8OwowdmCbgDThEq8Jwg8pb4gSzANU5cY4l1ngCtDMM0NR4yYwfS5LzgoewXPXwuQ1bZDsIJJ2OJHPvcL49wQJEyGQI+5pV/o9Sj8IKcCSd31C5sFEhrv+gVrzAbBul9QINiwB+t+QdHWLBmyPgXtF8CtX5CO4LsK/gL4WlU0/HKH/gAAAABJRU5ErkJggg==';
const AUTH='https://auth.justminecraft.org';
const PREF='jmc-mascot-visible', GUEST='jmc-mascot-guest';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const get=(store,key)=>{try{return store().getItem(key)}catch{return null}};
const put=(store,key,value)=>{try{store().setItem(key,value)}catch{}};
const local=()=>localStorage,session=()=>sessionStorage;
const guestOptions=['steve','alex','herobrine'];
let guest=get(session,GUEST);
if(!guestOptions.includes(guest)){
 const roll=Math.random();guest=roll<.46?'steve':roll<.92?'alex':'herobrine';put(session,GUEST,guest);
}
let enabled=get(local,PREF)==='yes'||(get(local,PREF)!=='no'&&!motion.matches);
const el=document.createElement('div');el.id='jmc-mascot';el.setAttribute('aria-hidden','true');
const canvas=document.createElement('canvas');canvas.width=112;canvas.height=128;el.appendChild(canvas);
document.body.appendChild(el);
const ctx=canvas.getContext('2d');
if(!ctx){el.remove();return}
const footer=document.querySelector('.jmc-footer-links');
const toggle=document.createElement('button');toggle.type='button';toggle.className='jmc-mascot-toggle';
if(footer)footer.appendChild(toggle);
const setToggle=()=>{toggle.textContent=enabled?'Hide Character':'Show Character';toggle.setAttribute('aria-pressed',String(enabled));el.hidden=!enabled};
setToggle();

function image(url,cors=false){
 return new Promise((resolve,reject)=>{
  const img=new Image();
  if(cors)img.crossOrigin='anonymous';
  const timeout=setTimeout(()=>{img.onload=img.onerror=null;reject(Error('Skin request timed out'))},5000);
  img.onload=()=>{clearTimeout(timeout);resolve(img)};
  img.onerror=()=>{clearTimeout(timeout);reject(Error('Skin unavailable'))};
  img.src=url;
 });
}
function normalizeSkin(img){
 const width=img.naturalWidth||img.width,height=img.naturalHeight||img.height;
 if(width<64||width%64!==0||!(height===width||height===width/2))throw Error('Not a skin atlas');
 const c=document.createElement('canvas');c.width=64;c.height=height===width?64:32;
 const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(img,0,0,c.width,c.height);
 return c;
}
function slimSkin(atlas){
 if(atlas.height!==64)return false;
 try{const p=atlas.getContext('2d').getImageData(54,20,1,12).data;for(let i=3;i<p.length;i+=4)if(p[i])return false;return true}catch{return false}
}
let atlas=null,slim=false,skinKey='',identityToken=0;
const frames=new Map();
function applySkin(next,nextSlim,key){atlas=next;slim=nextSlim;skinKey=key;frames.clear();lastFrame='';el.dataset.skin=key;renderCurrent();}
async function guestSkin(){
 const g=normalizeSkin(await image(guest==='alex'?ALEX:STEVE));
 if(guest==='herobrine'){
  // A rare white-eyed variant of the existing Steve texture.
  const paint=g.getContext('2d');paint.fillStyle='#ffffff';
  paint.fillRect(9,12,2,1);paint.fillRect(13,12,2,1);
 }
 return g;
}

const nameValid=v=>/^[a-z0-9_]{1,16}$/i.test(String(v||''));
const uuidValid=v=>/^[a-f0-9]{32}$/i.test(String(v||'').replace(/-/g,''));
async function resolveIdentity(identity){
 if(!identity)return null;
 if(uuidValid(identity.uuid)||nameValid(identity.name))return {uuid:identity.uuid,name:identity.name};
 // Existing account service doesn't always include the Minecraft fields.
 let members;
 try{
  members=typeof window.jmcPublicMembers==='function'?await window.jmcPublicMembers():
   await fetch(AUTH+'/public/members',{credentials:'omit',signal:AbortSignal.timeout(6000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>d.members);
 }catch{return null}
 if(!Array.isArray(members))return null;
 const getId=m=>m.discord_id??m.discord_user_id??m.discordId??m.discordUserId??m.user_id??m.id;
 const idMatch=identity.discordId&&members.find(m=>String(getId(m)||'')===String(identity.discordId));
 const nickMatches=identity.inGuild&&nameValid(identity.nickname)?members.filter(m=>String(m.minecraft_name||'').toLowerCase()===identity.nickname.toLowerCase()):[];
 const member=idMatch||(nickMatches.length===1?nickMatches[0]:null);
 if(!member)return null;
 const name=member.minecraft_name,uuid=member.minecraft_uuid||member.uuid;
 return uuidValid(uuid)||nameValid(name)?{name,uuid}:null;
}
async function personalSkin(identity){
 const token=++identityToken;
 if(!identity||!enabled)return;
 const linked=await resolveIdentity(identity);
 if(!linked||token!==identityToken||!enabled)return;
 const id=uuidValid(linked.uuid)?String(linked.uuid).replace(/-/g,''):linked.name;
 const key=encodeURIComponent(id);
 // Use the same skin services as the JMC stats/404 pages. No Discord IDs leave JMC.
 const urls=['https://mc-heads.net/skin/'+key,'https://minotar.net/skin/'+key];
 for(const url of urls){
  try{
   let img;try{img=await image(url,true)}catch{img=await image(url,false)}
   const next=normalizeSkin(img);
   if(token!==identityToken||!enabled)return;
   applySkin(next,slimSkin(next),'personal');return;
  }catch{}
 }
}

const RAD=Math.PI/180;
const rotateX=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
const rotateY=([x,y,z],a)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
const rotateZ=([x,y,z],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const cycle=Math.PI*2;
const count={idle:8,walk:12,run:12,wave:12,jump:14};
function pose(kind,n,dir){
 const t=n/(count[kind]-1),a=t*cycle,step=Math.sin(n/count[kind]*cycle),sway=Math.sin(a);
 let arms=[[0,0,-5],[0,0,5]],legs=[[0,0,0],[0,0,0]],head=[0,0,0],lean=0,yaw=dir*18;
 if(kind==='walk'||kind==='run'){
  const run=kind==='run',amp=run?50:29; yaw=dir*(run?55:46);lean=run?9:3;
  arms=[[step*amp*.8,0,-4],[-step*amp*.8,0,4]];
  legs=[[-step*amp,0,0],[step*amp,0,0]];
  head=[-lean,0,Math.sin(a)*2];
 }else if(kind==='wave'){
  arms=[[0,0,-(118+20*Math.sin(a*2))],[0,0,7]];
  head=[-4,0,-5];
 }else if(kind==='jump'){
  yaw=dir*30;const rise=Math.sin(t*Math.PI);
  arms=[[-20*rise,0,-(5+120*rise)],[-20*rise,0,5+115*rise]];
  legs=[[-35*rise,0,-3],[24*rise,0,3]];
  head=[-5*rise,0,0];
 }else{
  arms=[[2*sway,0,-5],[-2*sway,0,5]];
  head=[0,Math.sin(a)*8,0];
 }
 return {yaw,arms,legs,head,lean};
}
function makeFrame(kind,n,dir){
 const p=pose(kind,n,dir),faces=[],legacy=atlas.height===32,aw=slim?3:4,tilt=10*RAD;
 const project=pt=>{
  const q=p.lean?add(rotateX(add(pt,[0,-12,0]),p.lean*RAD),[0,12,0]):pt;
  const [x,y,z]=rotateY(q,p.yaw*RAD);
  return [x,-y*Math.cos(tilt)+z*Math.sin(tilt),y*Math.sin(tilt)+z*Math.cos(tilt)];
 };
 function box(w,h,d,pivot,angles,u,v,top=0,inflate=0,mirror=false){
  const [rx,ry,rz]=angles.map(x=>x*RAD),x=w/2+inflate,z=d/2+inflate,hi=top+inflate,lo=top-h-inflate;
  const corners=[[-x,hi,z],[x,hi,z],[x,lo,z],[-x,lo,z],[-x,hi,-z],[x,hi,-z],[x,lo,-z],[-x,lo,-z]].map(q=>project(add(rotateZ(rotateY(rotateX(q,rx),ry),rz),pivot)));
  const uv=[[u,v+d,d,h],[u+d,v+d,w,h],[u+d+w,v+d,d,h],[u+2*d+w,v+d,w,h],[u+d,v,w,d],[u+d+w,v,w,d]];
  const spec=[[[4,0,3,7],.74],[[0,1,2,3],1],[[1,5,6,2],.83],[[5,4,7,6],.70],[[4,5,1,0],1],[[3,2,6,7],.65]];
  spec.forEach(([indices,shade],i)=>{
   const pts=indices.map(k=>corners[k]),[a,b,c]=pts;
   if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=.0001)return;
   faces.push({pts,uv:uv[mirror&&i===0?2:mirror&&i===2?0:i],shade,mirror,depth:pts.reduce((s,v)=>s+v[2],0)/4});
  });
 }
 function part(w,h,d,pivot,angles,uv,outer,inflate,top=0,mirror=false){
  box(w,h,d,pivot,angles,...uv,top,0,mirror);
  if(outer)box(w,h,d,pivot,angles,...outer,top,inflate);
 }
 part(8,8,8,[0,24,0],p.head,[0,0],[32,0],.45,8);
 part(8,12,4,[0,24,0],[0,0,0],[16,16],legacy?null:[16,32],.25);
 const shoulder=4+aw/2;
 part(aw,12,4,[-shoulder,23,0],p.arms[0],[40,16],legacy?null:[40,32],.25,1);
 part(aw,12,4,[shoulder,23,0],p.arms[1],legacy?[40,16]:[32,48],legacy?null:[48,48],.25,1,legacy);
 part(4,12,4,[-2,12,0],p.legs[0],[0,16],legacy?null:[0,32],.25);
 part(4,12,4,[2,12,0],p.legs[1],legacy?[0,16]:[16,48],legacy?null:[0,48],.25,0,legacy);
 const points=faces.flatMap(f=>f.pts),bottom=Math.max(...points.map(q=>q[1]));
 const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;
 const g=c.getContext('2d'),size=2.6,ox=c.width/2,oy=c.height-3-bottom*size;
 const tile=document.createElement('canvas'),tg=tile.getContext('2d');
 g.imageSmoothingEnabled=false;
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){
  const [a,b,,d]=f.pts.map(q=>[q[0]*size+ox,q[1]*size+oy]),[sx,sy,w,h]=f.uv;
  g.save();g.setTransform((b[0]-a[0])/w,(b[1]-a[1])/w,(d[0]-a[0])/h,(d[1]-a[1])/h,a[0],a[1]);
  if(f.mirror){g.translate(w,0);g.scale(-1,1)}
  if(f.shade<1){
   tile.width=w;tile.height=h;tg.imageSmoothingEnabled=false;tg.drawImage(atlas,sx,sy,w,h,0,0,w,h);
   tg.globalCompositeOperation='source-atop';tg.fillStyle='rgba(0,0,0,'+(1-f.shade)+')';tg.fillRect(0,0,w,h);
   g.drawImage(tile,0,0,w,h);
  }else g.drawImage(atlas,sx,sy,w,h,0,0,w,h);
  g.restore();
 }
 return c;
}

let width=window.innerWidth,x=width*.32,dir=Math.random()<.5?-1:1,kind='walk',age=0,until=3.5;
let raf=0,lastTime=0,lastFrame='',nextPaint=0;
const random=(min,max)=>min+Math.random()*(max-min);
const bounds=()=>{const half=(el.offsetWidth||84)/2;return [half+3,Math.max(half+3,width-half-3)]};
function nextActivity(){
 const pick=Math.random();
 if(kind==='walk'||kind==='run'){
  kind=pick<.55?'idle':pick<.80?'jump':'wave';
 }else if(kind==='idle'){kind=pick<.24?'wave':pick<.45?'jump':pick<.73?'walk':'run';if(pick>.75)dir*=-1}
 else{kind=pick<.35?'idle':pick<.7?'walk':'run';if(pick<.18)dir*=-1}
 age=0;until=kind==='jump'?.85:kind==='wave'?1.5:kind==='idle'?random(1.2,3.8):random(3.8,8);
}
function renderCurrent(){
 if(!atlas||!enabled)return;
 const total=count[kind];
 const progression=motion.matches?0:kind==='jump'||kind==='wave'?Math.min(1,age/until):age*(kind==='run'?2.25:kind==='walk'?1.55:.55)%1;
 const frame=Math.min(total-1,Math.floor(progression*total));
 const key=kind+':'+frame+':'+dir;
 if(lastFrame!==key){
  if(!frames.has(key))frames.set(key,makeFrame(kind,frame,dir));
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;ctx.drawImage(frames.get(key),0,0);lastFrame=key;
 }
 const jump=kind==='jump'&&!motion.matches?Math.sin(Math.PI*Math.min(1,age/until))*24:0;
 const bob=kind==='run'&&!motion.matches?Math.abs(Math.sin(progression*cycle))*2:0;
 el.style.transform='translate3d('+Math.round(x-(el.offsetWidth||84)/2)+'px,'+(-Math.round(jump+bob))+'px,0)';
 el.dataset.activity=kind;
}
function loop(now){
 raf=0;if(!enabled||document.hidden||motion.matches)return;
 const dt=lastTime?Math.min(.08,(now-lastTime)/1000):0;lastTime=now;age+=dt;
 if(age>=until)nextActivity();
 if(kind==='walk'||kind==='run'||kind==='jump'){
  x+=dir*(kind==='run'?102:kind==='jump'?30:47)*dt;
 }
 const [left,right]=bounds();
 if(x<left||x>right){x=Math.max(left,Math.min(right,x));dir=x<=left?1:-1;if(kind==='walk'||kind==='run'){kind='idle';age=0;until=.6}}
 if(now>=nextPaint){renderCurrent();nextPaint=now+1000/30}
 raf=requestAnimationFrame(loop);
}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;lastTime=0}
function resume(){
 stop();if(!enabled||document.hidden)return;
 if(motion.matches){kind='idle';age=0;renderCurrent();return}
 renderCurrent();raf=requestAnimationFrame(loop);
}
toggle.addEventListener('click',()=>{
 enabled=!enabled;put(local,PREF,enabled?'yes':'no');setToggle();
 if(enabled){resume();personalSkin(window.jmcMascotIdentity)}else{identityToken++;stop()}
});
document.addEventListener('visibilitychange',resume);
window.addEventListener('resize',()=>{width=window.innerWidth;const [left,right]=bounds();x=Math.max(left,Math.min(right,x));renderCurrent()},{passive:true});
motion.addEventListener('change',()=>{if(get(local,PREF)===null){enabled=!motion.matches;setToggle()}resume()});
document.addEventListener('jmc:stats-auth',()=>personalSkin(window.jmcMascotIdentity));
guestSkin().then(g=>{if(!atlas)applySkin(g,guest==='alex',guest);resume()}).catch(()=>{});
if(window.jmcMascotIdentity)personalSkin(window.jmcMascotIdentity);
})();
