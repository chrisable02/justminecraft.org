/* JMC's interactive wandering skin companion. No WebGL or additional dependencies. */
(()=>{
'use strict';
if(window.top!==window.self||!document.body.classList.contains('jmc-home-preview')||document.getElementById('jmc-mascot'))return;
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
let enabled=get(local,PREF)==='yes',exiting=false,exitSpeed=102;
const el=document.createElement('div');el.id='jmc-mascot';el.setAttribute('role','group');el.setAttribute('aria-label','Minecraft character');
const canvas=document.createElement('canvas');canvas.width=112;canvas.height=128;canvas.setAttribute('aria-hidden','true');el.appendChild(canvas);
const hitArea=document.createElement('div');hitArea.className='jmc-mascot-hit-area';hitArea.hidden=true;el.appendChild(hitArea);
for(const [action,label] of [['pet','Pet Character'],['smack','Smack Character'],['trip','Trip Character']]){
 const button=document.createElement('button');button.type='button';button.className='jmc-mascot-hit';
 button.dataset.action=action;button.setAttribute('aria-label',label);hitArea.appendChild(button);
}
const effects=document.createElement('div');effects.id='jmc-mascot-effects';effects.setAttribute('aria-hidden','true');
const clearing=document.getElementById('clearing') && window.jmcClearing;
if(clearing)enabled=true;
if(!clearing){document.body.appendChild(el);document.body.appendChild(effects)}
const ctx=canvas.getContext('2d');
if(!ctx){el.remove();effects.remove();return}
const setToggle=()=>{el.hidden=!(enabled||exiting);effects.hidden=!(enabled||exiting);if(!enabled&&!exiting)effects.replaceChildren()};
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
const frames=new Map(),shadedTiles=new Map();
let warmHandle=0,warmQueue=[];
const idleRequest=window.requestIdleCallback?.bind(window),idleCancel=window.cancelIdleCallback?.bind(window);
function stopWarm(){if(warmHandle){idleCancel?.(warmHandle);warmHandle=0;}}
function warmFrames(){if(!idleRequest||warmHandle||!warmQueue.length||!enabled||document.hidden||motion.matches)return;
 warmHandle=idleRequest(deadline=>{warmHandle=0;if(!enabled||document.hidden||!atlas)return;
  if(!grab?.active&&!flight&&performanceTier===0){let budget=2;while(budget--&&warmQueue.length&&deadline.timeRemaining()>4){const [action,n,d]=warmQueue.shift();const key=action+':'+n+':'+d;if(!frames.has(key))cachedFrame(action,n,d);}}
  if(warmQueue.length&&performanceTier===0&&!grab?.active&&!flight)warmFrames();
 });}
function queueWarm(){stopWarm();warmQueue=[];if(clearing)return;for(const action of ['walk','idle','run','flail','jump','pet','smack','wave','trip','fallForward','fallBack'])for(const d of [1,-1])for(let n=0;n<count[action];n+=action==='idle'?1:action==='walk'||action==='run'?2:4)warmQueue.push([action,n,d]);warmFrames();}
function cachedFrame(action,index,direction){
 const key=action+':'+index+':'+direction;
 let sprite=frames.get(key);
 if(sprite){frames.delete(key);frames.set(key,sprite);return sprite;}
 sprite=makeFrame(action,index,direction);frames.set(key,sprite);
 if(frames.size>240)frames.delete(frames.keys().next().value);
 return sprite;
}
function applySkin(next,nextSlim,key){atlas=next;slim=nextSlim;skinKey=key;frames.clear();shadedTiles.clear();lastFrame='';el.dataset.skin=key;if(!clearing){renderCurrent();queueWarm();}}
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
let activeSkinId='';
const skinCacheKey='jmc-mascot-skin-v1',skinCacheTTL=15*60*1000;
async function personalSkin(identity){
 const token=++identityToken;
 if(!identity||!enabled)return;
 const linked=await resolveIdentity(identity);
 if(!linked||token!==identityToken||!enabled)return;
 const id=uuidValid(linked.uuid)?String(linked.uuid).replace(/-/g,''):linked.name;
 const key=encodeURIComponent(id);
 if(activeSkinId===key&&skinKey==='personal')return;
 try{const cached=JSON.parse(get(session,skinCacheKey)||'null');if(cached?.id===key&&Date.now()-cached.at<skinCacheTTL&&/^data:image\/png;base64,/.test(cached.png)){const next=normalizeSkin(await image(cached.png));if(token!==identityToken||!enabled)return;activeSkinId=key;applySkin(next,!!cached.slim,'personal');return;}}catch{}
 // Use the same skin services as the JMC stats/404 pages. No Discord IDs leave JMC.
 const urls=['https://mc-heads.net/skin/'+key,'https://minotar.net/skin/'+key];
 for(const url of urls){
  try{
   let img;try{img=await image(url,true)}catch{img=await image(url,false)}
   const next=normalizeSkin(img);
   if(token!==identityToken||!enabled)return;
   const nextSlim=slimSkin(next);activeSkinId=key;
   try{put(session,skinCacheKey,JSON.stringify({id:key,at:Date.now(),slim:nextSlim,png:next.toDataURL('image/png')}))}catch{}
   applySkin(next,nextSlim,'personal');return;
  }catch{}
 }
}

const RAD=Math.PI/180;
const rotateX=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
const rotateY=([x,y,z],a)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
const rotateZ=([x,y,z],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const cycle=Math.PI*2;
const count={flail:24,mine:18,sword:18,warm:12,idle:8,walk:12,run:12,wave:12,jump:14,pet:12,smack:12,trip:40,fallForward:40,fallBack:40};
const reactions=new Set(['pet','smack','trip','fallForward','fallBack']);
function pose(kind,n,dir){
 const t=n/(count[kind]-1),a=t*cycle,step=Math.sin(n/count[kind]*cycle),sway=Math.sin(a);
 let arms=[[0,0,-5],[0,0,5]],legs=[[0,0,0],[0,0,0]],head=[0,0,0],lean=0,roll=0,yaw=dir*18;
 if(kind==='flail'){
  yaw=dir*22;arms=[[-35+65*Math.sin(a*2),0,-65-35*Math.cos(a*2)],[-35+65*Math.cos(a*2),0,65+35*Math.sin(a*2)]];
  legs=[[45*Math.sin(a*2),0,-18-12*Math.cos(a*2)],[-45*Math.sin(a*2),0,18+12*Math.sin(a*2)]];head=[-8,0,8*Math.sin(a)];
 }else if(kind==='walk'||kind==='run'){
  const run=kind==='run',amp=run?50:29; yaw=dir*(run?55:46);lean=run?9:3;
  arms=[[step*amp*.8,0,-4],[-step*amp*.8,0,4]];
  legs=[[-step*amp,0,0],[step*amp,0,0]];
  head=[-lean,0,Math.sin(a)*2];
 }else if(kind==='mine'||kind==='sword'){
  const strike=t<.36?t/.36:Math.max(0,1-(t-.36)/.64);
  const power=strike*strike*(3-2*strike);
  yaw=dir*(55+15*power);lean=power*9;head=[kind==='mine'?16:2,0,0];
  arms[dir===1?0:1]=[-132+power*(kind==='mine'?100:72),0,-dir*4];
  legs=[[0,0,-8],[0,0,8]];
 }else if(kind==='warm'){
  arms=[[-54+4*sway,0,-6],[-54+4*sway,0,6]];head=[17,0,0];yaw=dir*50;
 }else if(kind==='wave'){
  arms=[[0,0,-(118+20*Math.sin(a*2))],[0,0,7]];
  head=[-4,0,-5];
 }else if(kind==='jump'){
  yaw=dir*30;const rise=Math.sin(t*Math.PI);
  arms=[[-20*rise,0,-(5+120*rise)],[-20*rise,0,5+115*rise]];
  legs=[[-35*rise,0,-3],[24*rise,0,3]];
  head=[-5*rise,0,0];
 }else if(kind==='pet'){
  const happy=Math.sin(Math.PI*t);
  yaw=dir*8;arms=[[-18*happy,0,-(5+65*happy)],[-18*happy,0,5+65*happy]];
  head=[-13*happy,0,-4*Math.sin(a)];
 }else if(kind==='smack'){
  const recoil=Math.max(0,1-t)*Math.sin(Math.PI*Math.min(1,t*2.6));
  yaw=dir*28;roll=-dir*22*recoil;lean=-12*recoil;
  arms=[[-55*recoil,0,-(5+45*recoil)],[30*recoil,0,5+52*recoil]];
  legs=[[30*recoil,0,-6],[-35*recoil,0,6]];head=[10*recoil,0,4*recoil];
 }else if(kind==='trip'||kind==='fallForward'||kind==='fallBack'){
  const back=kind==='fallBack',trip=kind==='trip',sign=back?-1:1;
  const keys=[
   [0,0,0,0,0,0,0],
   [.10,trip?12:30,trip?-30:-75,trip?-65:-95,45,-35,0],
   [.22,trip?52:72,back?-125:-105,back?-145:-120,-35,55,0],
   [.30,90,back?-115:-18,back?-130:-12,back?12:0,back?-8:0,0],
   [.39,back?84:90,back?-90:-3,back?-100:-5,back?5:0,back?-5:0,0],
   [.48,90,back?-45:0,back?-55:0,0,0,0],
   [.61,90,back?-35:-5,back?-45:-5,0,0,0],
   [.73,back?55:65,back?-70:-95,back?-80:-95,-55,-35,0],
   [.86,25,-45,-55,-38,20,0],
   [1,0,0,0,0,0,0]
  ];
  let i=1;while(i<keys.length-1&&t>keys[i][0])i++;
  const k=keys[i-1],j=keys[i],u=(t-k[0])/(j[0]-k[0]),e=u*u*(3-2*u);
  const v=k.map((a,h)=>a+(j[h]-a)*e);
  yaw=dir*72;lean=sign*v[1];
  arms=[[v[2],0,-5-(back?20:8)*Math.sin(Math.PI*t)],[v[3],0,5+(back?25:8)*Math.sin(Math.PI*t)]];
  legs=[[v[4],0,-3],[v[5],0,3]];
  head=[back?12*Math.sin(Math.PI*t):-12*Math.sin(Math.PI*t)*Math.min(1,Math.abs(t-.46)/.22),0,0];
 }else{
  arms=[[2*sway,0,-5],[-2*sway,0,5]];
  head=[0,Math.sin(a)*8,0];
 }
 return {yaw,arms,legs,head,lean,roll};
}
function makeFrame(kind,n,dir){
 const p=pose(kind,n,dir),faces=[],legacy=atlas.height===32,aw=slim?3:4,tilt=10*RAD;
 const project=pt=>{
  const q=p.lean?add(rotateX(add(pt,[0,-12,0]),p.lean*RAD),[0,12,0]):pt;
  const [x,y,z]=rotateY(q,p.yaw*RAD);
  const sy=-y*Math.cos(tilt)+z*Math.sin(tilt),depth=y*Math.sin(tilt)+z*Math.cos(tilt);
  if(!p.roll)return [x,sy,depth];
  const a=p.roll*RAD,cy=-16*Math.cos(tilt);
  return [x*Math.cos(a)-(sy-cy)*Math.sin(a),x*Math.sin(a)+(sy-cy)*Math.cos(a)+cy,depth];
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
 // Frame-aware hit regions stay close to the actual character, not the empty canvas.
 const minX=Math.max(0,Math.min(...points.map(q=>q[0]))*size+ox-2);
 const maxX=Math.min(c.width,Math.max(...points.map(q=>q[0]))*size+ox+2);
 const minY=Math.max(0,Math.min(...points.map(q=>q[1]))*size+oy-2);
 const maxY=Math.min(c.height,bottom*size+oy+2);
 c.hitBounds=[minX/c.width*100,minY/c.height*100,(maxX-minX)/c.width*100,(maxY-minY)/c.height*100];
 g.imageSmoothingEnabled=false;
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){
  const [a,b,,d]=f.pts.map(q=>[q[0]*size+ox,q[1]*size+oy]),[sx,sy,w,h]=f.uv;
  g.save();g.setTransform((b[0]-a[0])/w,(b[1]-a[1])/w,(d[0]-a[0])/h,(d[1]-a[1])/h,a[0],a[1]);
  if(f.mirror){g.translate(w,0);g.scale(-1,1)}
  if(f.shade<1){
   const tileKey=[sx,sy,w,h,f.shade].join(':');
   let tile=shadedTiles.get(tileKey);
   if(!tile){tile=document.createElement('canvas');tile.width=w;tile.height=h;const tg=tile.getContext('2d');tg.imageSmoothingEnabled=false;tg.drawImage(atlas,sx,sy,w,h,0,0,w,h);tg.globalCompositeOperation='source-atop';tg.fillStyle='rgba(0,0,0,'+(1-f.shade)+')';tg.fillRect(0,0,w,h);shadedTiles.set(tileKey,tile);}
   g.drawImage(tile,0,0,w,h);
  }else g.drawImage(atlas,sx,sy,w,h,0,0,w,h);
  g.restore();
 }
 if(kind==='smack'&&n<6){
  g.save();g.globalCompositeOperation='source-atop';g.fillStyle='rgba(233,42,42,'+(.68*(1-n/6))+')';g.fillRect(0,0,c.width,c.height);g.restore();
 }
 if(kind==='mine'||kind==='sword'){
  const i=dir===1?0:1;
  const hand=project(add(rotateZ(rotateX([0,-9,0],p.arms[i][0]*RAD),p.arms[i][2]*RAD),[-dir*shoulder,23,0]));
  c.grip=[ox+hand[0]*size,oy+hand[1]*size,p.arms[i][0]+90];
 }
 return c;
}

let width=window.innerWidth,x=width*.32,dir=1,kind='walk',age=0,until=3.5,entering=false;
let raf=0,loopTimer=0,lastTime=0,lastFrame='',nextPaint=0,hovered=false,reducedReset=0,lastInteraction=-Infinity;
let performanceTier=0,slowFrames=0,fastFrames=0,renderedKind='',renderedDir=0,nextSpritePaint=0;
function spriteRate(){return kind==='idle'?10:performanceTier===2?15:performanceTier===1?20:30;}
function samplePerformance(ms){if(ms>27&&ms<150){slowFrames++;fastFrames=0;}else if(ms<20){fastFrames++;slowFrames=Math.max(0,slowFrames-1);}else{slowFrames=Math.max(0,slowFrames-1);fastFrames=0;}
 if(slowFrames>=30&&performanceTier<2){performanceTier++;slowFrames=fastFrames=0;stopWarm();}else if(fastFrames>=150&&performanceTier>0){performanceTier--;fastFrames=slowFrames=0;if(performanceTier===0)warmFrames();}}
function wakeLoop(){if(loopTimer){clearTimeout(loopTimer);loopTimer=0;}if(!raf&&(enabled||exiting)&&!document.hidden&&!motion.matches&&atlas)raf=requestAnimationFrame(loop);}
function scheduleLoop(){if((!enabled&&!exiting)||document.hidden||motion.matches||raf||loopTimer)return;if(kind==='idle'&&!grab&&!flight){loopTimer=setTimeout(()=>{loopTimer=0;wakeLoop()},65)}else wakeLoop();}
const random=(min,max)=>min+Math.random()*(max-min);
let mascotWidth=84,mascotHeight=96,lastTransform='';
function measureMascot(){mascotWidth=el.offsetWidth||mascotWidth;mascotHeight=el.offsetHeight||mascotHeight;}
const bounds=()=>{const half=mascotWidth/2;return [half+3,Math.max(half+3,width-half-3)]};
if(clearing){
 const frame=(action,t,direction)=>{
  if(!atlas)return null;
  const index=Math.min(count[action]-1,Math.floor(t*count[action]));
  return cachedFrame(action,index,direction);
 };
 clearing(frame);
 document.addEventListener('jmc:stats-auth',()=>personalSkin(window.jmcMascotIdentity));
 guestSkin().then(g=>{if(!atlas)applySkin(g,guest==='alex',guest)}).catch(()=>{});
 if(window.jmcMascotIdentity)personalSkin(window.jmcMascotIdentity);
 return;
}
function nextActivity(){
 if(reactions.has(kind)){
  const was=kind;landingSlide=0;
  kind=was==='smack'?'run':'idle';if(was==='smack')dir*=-1;
  age=0;until=was==='smack'?random(1.5,2.7):random(.8,1.5);return;
 }
 const pick=Math.random();
 if(kind==='walk'||kind==='run'){
  kind=pick<.55?'idle':pick<.80?'jump':'wave';
 }else if(kind==='idle'){kind=pick<.24?'wave':pick<.45?'jump':pick<.73?'walk':'run';if(pick>.75)dir*=-1}
 else{kind=pick<.35?'idle':pick<.7?'walk':'run';if(pick<.18)dir*=-1}
 age=0;until=kind==='jump'?.85:kind==='wave'?1.5:kind==='idle'?random(1.2,3.8):random(3.8,8);
}
const throwable=location.pathname==='/'||location.pathname==='/index.html';
let grab=null,flight=null,lift=0,spin=0,suppressClick=0,landingSlide=0;
function ceiling(){return Math.max(0,innerHeight-mascotHeight-6)}
function clampX(v){const [a,b]=bounds();return Math.max(a,Math.min(b,v))}
const entranceTarget=()=>Math.min(bounds()[1],bounds()[0]+Math.min(90,width*.12));
const exitTarget=()=>dir<0?-mascotWidth/2-4:width+mascotWidth/2+4;
function finishExit(){exiting=false;entering=false;stop();setToggle();}
function beginExit(){entering=false;stop();clearTimeout(reducedReset);if(motion.matches||document.hidden||!atlas||el.hidden){finishExit();return;}exiting=true;dir=x<=width/2?-1:1;kind='run';age=0;until=Infinity;exitSpeed=Math.max(150,Math.abs(exitTarget()-x)/2.8);setToggle();renderCurrent();wakeLoop();}
function beginEntrance(){width=window.innerWidth;measureMascot();entering=!motion.matches;dir=1;kind=entering?'walk':'idle';age=0;until=entering?Infinity:1;x=entering?-mascotWidth/2-4:entranceTarget();}

function resetThrow(){grab=null;flight=null;lift=0;spin=0;el.style.zIndex='';hitArea.style.cursor='';}
function renderCurrent(force=true){
 if(!atlas||(!enabled&&!exiting))return;
 const total=count[kind];
 const progression=motion.matches?0:kind==='jump'||kind==='wave'||reactions.has(kind)?Math.min(1,age/until):age*(kind==='flail'?1.6:kind==='run'?2.25:kind==='walk'?1.55:.55)%1;
 const frame=Math.min(total-1,Math.floor(progression*total));
 const key=kind+':'+frame+':'+dir;
 const now=performance.now(),newActivity=kind!==renderedKind||dir!==renderedDir;
 if(lastFrame!==key&&(force||newActivity||now>=nextSpritePaint)){
  renderedKind=kind;renderedDir=dir;nextSpritePaint=now+1000/spriteRate();
  const sprite=cachedFrame(kind,frame,dir);
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,0,0);lastFrame=key;
  if(sprite.hitBounds){
   const [left,top,w,h]=sprite.hitBounds;Object.assign(hitArea.style,{left:left+'%',top:top+'%',width:w+'%',height:h+'%'});hitArea.hidden=false;
  }
 }
 const jump=kind==='jump'&&!motion.matches?Math.sin(Math.PI*Math.min(1,age/until))*24:0;
 const bob=motion.matches?0:kind==='run'?Math.abs(Math.sin(progression*cycle))*2:kind==='pet'?Math.max(0,Math.sin(Math.PI*progression*2))*5:kind==='smack'?Math.max(0,Math.sin(Math.PI*Math.min(1,progression*2)))*5:0;
 const transform='translate3d('+Math.round(x-mascotWidth/2)+'px,'+(-Math.round(lift+jump+bob))+'px,0) rotate('+spin+'deg)';
 if(transform!==lastTransform){el.style.transform=transform;lastTransform=transform;}
 if(el.dataset.activity!==kind)el.dataset.activity=kind;
}
function loop(now){
 raf=0;if((!enabled&&!exiting)||document.hidden||motion.matches)return;
 const elapsed=lastTime?now-lastTime:0;if(lastTime&&kind!=='idle'&&renderedKind!=='idle')samplePerformance(elapsed);
 const dt=Math.min(kind==='idle'?.15:.08,elapsed/1000);lastTime=now;
 if(exiting){age+=dt;const target=exitTarget();x=dir<0?Math.max(target,x-exitSpeed*dt):Math.min(target,x+exitSpeed*dt);if(x===target){renderCurrent(false);finishExit();return;}if(now>=nextPaint||kind!==renderedKind||dir!==renderedDir){renderCurrent(false);nextPaint=now+1000/30;}scheduleLoop();return;}
 if(entering){age+=dt;x=Math.min(entranceTarget(),x+47*dt);if(x>=entranceTarget()){entering=false;until=age+3.5;}if(now>=nextPaint||kind!==renderedKind||dir!==renderedDir){renderCurrent(false);nextPaint=now+1000/30;}scheduleLoop();return;}
 if(grab?.active||flight){kind='flail';age+=dt*3;if(flight){flight.vy-=1100*dt;x+=flight.vx*dt;lift+=flight.vy*dt;spin+=flight.omega*dt;const [a,b]=bounds();if(x<a||x>b){x=clampX(x);edgeDust(x===a?'left':'right');flight.vx*=-.65;flight.travel=Math.sign(flight.vx);}if(lift>ceiling()){lift=ceiling();edgeDust('top');flight.vy=-Math.abs(flight.vy)*.55;}if(lift<=0){lift=0;edgeDust('bottom');if(Math.abs(flight.vy)>180&&flight.bounces<2){flight.vy=Math.abs(flight.vy)*.35;flight.vx*=.65;flight.bounces++;}else{const travel=flight.travel||dir;const backward=travel!==dir;const slide=Math.max(-260,Math.min(260,flight.vx*.7));resetThrow();kind=backward?'fallBack':'fallForward';landingSlide=slide;until=1.8;age=until*.22;tripDust=true;renderCurrent();}}}renderCurrent(false);scheduleLoop();return;}age+=dt;
 if(age>=until){
  if(hovered&&!reactions.has(kind)&&kind==='idle'){age=0;until=1}
  else nextActivity();
 }
 if(kind==='walk'||kind==='run'||kind==='jump'){
  x+=dir*(kind==='run'?102:kind==='jump'?30:47)*dt;
 }else if(kind==='smack'&&age<.32){x-=dir*(1-age/.32)*140*dt}
 else if(kind==='trip'||kind==='fallForward'||kind==='fallBack'){
  // Preserve momentum through the prone pose and ease to a stop during recovery.
  const friction=3.1,decay=Math.exp(-friction*dt);
  x+=landingSlide*(1-decay)/friction;landingSlide*=decay;
 }
 const [left,right]=bounds();
 if(x<left||x>right){x=Math.max(left,Math.min(right,x));if(!reactions.has(kind))dir=x<=left?1:-1;if(kind==='walk'||kind==='run'){kind='idle';age=0;until=.6}}
 if(now>=nextPaint||kind!==renderedKind||dir!==renderedDir){renderCurrent(false);nextPaint=now+1000/(kind==='idle'?10:30);if(kind==='run'&&now-lastDust>220){lastDust=now;burst('run')}if(kind==='trip'&&!tripDust&&age>=until*.30){tripDust=true;burst('trip')}}
 if(kind==='idle')warmFrames();scheduleLoop();
}
const particleStyle=document.createElement('style');particleStyle.textContent=`
#jmc-mascot-effects .jmc-mascot-particle{background-image:url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAAAYCAMAAAAF1QXXAAAAYFBMVEV4dnV6eHaCgH38/PyEgoGBfnu0tbVubGuurq6PFg3KMTenGhV1HBB3IxiyMja1PEPILSmWDRSJJBmEJySqDxGtGiWoISO/v8G/wb7Awr/Ew8bf///7XGf6YGn/dHsAAAA+AAcpAAAAIHRSTlMA////////////////////////////////////////AL+YQvsAAAGSSURBVHja7VXZcoMwDJSEDyBJm953//8zKx/YkiFlWto+dLIDxCsR70o2AHDGIhCbgGX8riA2VEVsRgkYYsh/GE2/oa8EEVXELhsokkQ0M2TMV+WFAzxlwJbZpSRR68BEaEO4rj8JtgHELJ85aQNZXXQo5m1jSC2y8rdmgH8ILR/FEDuwfFLO8xiJRMdCLpy6IVQdoBFZAI++qbg1wLCSh3qi5MT1ksWcaDr3hohEC8K9okGeEebga+bhBi/9sDyFcDXk45Fv8NEB4PIenm9yaGhW9D7TZKkYgOSmGMRWYS6on+tErQrofcjSVT+1ZKpXzq8DoATbKWeBFfipvMlQtRPfi3VFqoU/fTUDnr9P/xfjEeA4ns539Vov8FKHG3H5/jaO98ONVoxTu85F7ngUBn3XK+4S32rgdby7GoaDrDnN/8QGHpOPqOR44DJ3gm/ExXi72w3DXoSmylkoOnmIvIu8K/nKtzoI+gPMOxAq7EUHetEByTfjWtcv90Ba82defb0nFN+Ow/6z7PJT0P3UU/ABUfUJ/qn0OigAAAAASUVORK5CYII=);background-color:transparent; background-repeat:no-repeat;clip-path:none;box-shadow:none;width:16px;height:16px;background-size:256px 48px}
#jmc-mascot-effects .jmc-mascot-heart{background-position:0 -32px}
#jmc-mascot-effects .jmc-mascot-heart::after{content:none}
#jmc-mascot-effects .jmc-mascot-hurt{background-position:-32px -32px}
#jmc-mascot-effects .jmc-mascot-dust{width:24px;height:24px;background-size:192px 36px;background-position:0 0}
#jmc-mascot-effects .jmc-mascot-dust:not(.jmc-mascot-particle-still){animation:jmc-mascot-particle-float .82s steps(16,end) var(--delay,0ms) both,jmc-mascot-dust-sheet .525s steps(7,end) var(--delay,0ms) both}
#jmc-mascot-effects .jmc-mascot-hurt:not(.jmc-mascot-particle-still){animation:jmc-mascot-particle-float .82s steps(16,end) var(--delay,0ms) both,jmc-mascot-hurt-sheet .375s steps(5,end) var(--delay,0ms) both}
@keyframes jmc-mascot-dust-sheet{from{background-position:0 0}to{background-position:-168px 0}}
@keyframes jmc-mascot-hurt-sheet{from{background-position:-32px -32px}to{background-position:-112px -32px}}
`;document.head.appendChild(particleStyle);
let lastDust=0,tripDust=false;
const particlePool=[],activeParticles=new Map(),maxParticles=48;
function recycleParticle(p){if(!activeParticles.delete(p))return;p.remove();if(particlePool.length<maxParticles)particlePool.push(p);}
function acquireParticle(className){const now=performance.now();for(const [p,expires] of activeParticles)if(now>expires)recycleParticle(p);
 if(activeParticles.size>=maxParticles)return null;const p=particlePool.pop()||document.createElement('span');p.className='jmc-mascot-particle '+className;p.removeAttribute('style');activeParticles.set(p,now+1500);return p;}
effects.addEventListener('animationend',e=>{if(e.animationName==='jmc-mascot-particle-float'||e.animationName==='jmc-mascot-particle-fade')recycleParticle(e.target);});
function clearParticles(){for(const p of activeParticles.keys())recycleParticle(p);}
let edgeTimes={};
function edgeDust(edge){
 const now=performance.now();if(now-(edgeTimes[edge]??-Infinity)<100)return;edgeTimes[edge]=now;
 const rect=el.getBoundingClientRect(),px=edge==='left'?3:edge==='right'?innerWidth-3:Math.max(3,Math.min(innerWidth-3,x)),py=edge==='top'?3:edge==='bottom'?innerHeight-4:Math.max(3,Math.min(innerHeight-3,rect.top+rect.height/2));
 for(let i=0;i<(performanceTier===2?3:5);i++){const p=acquireParticle('jmc-mascot-dust');if(!p)break;p.style.left=px+'px';p.style.top=py+'px';p.style.setProperty('--dx',(edge==='left'?random(12,35):edge==='right'?random(-35,-12):random(-24,24))+'px');p.style.setProperty('--dy',(edge==='top'?random(12,35):edge==='bottom'?random(-35,-12):random(-22,22))+'px');effects.appendChild(p);}
}
function burst(action){
 const rect=hitArea.getBoundingClientRect(),amount=action==='pet'?5:action==='smack'?4:action==='run'?1:5;
 for(let i=0;i<amount;i++){
  const particle=acquireParticle(action==='pet'?'jmc-mascot-heart':action==='smack'?'jmc-mascot-hurt':'jmc-mascot-dust');if(!particle)break;
  const px=rect.left+rect.width/2,py=action==='trip'||action==='run'?rect.bottom-4:action==='smack'?rect.top+rect.height*.45:rect.top+7;
  const slight=(i-(amount-1)/2)*8;
  particle.style.left=Math.round(px+slight*.45)+'px';particle.style.top=Math.round(py)+'px';
  particle.style.setProperty('--dx',Math.round(slight*1.7+random(-7,7))+'px');
  particle.style.setProperty('--dy',action==='pet'?Math.round(random(-36,-60))+'px':(action==='trip'||action==='run')?Math.round(random(-8,-20))+'px':Math.round(random(-10,-30))+'px');
  particle.style.setProperty('--delay',Math.round(i*(action==='pet'?63:22))+'ms');
  if(motion.matches)particle.classList.add('jmc-mascot-particle-still');
  if(action==='run')particle.style.setProperty('--dx',(-dir*random(12,25))+'px');effects.appendChild(particle);
 }
}
function interact(action){
 if(entering||!enabled||!atlas||!reactions.has(action))return;
 const now=performance.now();
 if(now-lastInteraction<180||((kind==='trip'||kind==='fallForward'||kind==='fallBack')&&age<until*.8)||(kind==='smack'&&age<.22))return;
 lastInteraction=now;clearTimeout(reducedReset);
 kind=action;age=0;until=action==='pet'?1.05:action==='smack'?.66:1.8;
 landingSlide=action==='trip'?dir*105:0;
 tripDust=false;if(action!=='trip'||motion.matches)burst(action);renderCurrent();wakeLoop();
 if(motion.matches){reducedReset=setTimeout(()=>{kind='idle';age=0;renderCurrent()},650)}
}
if(throwable){
 hitArea.querySelectorAll('button').forEach(b=>{b.style.touchAction='none';b.style.cursor='grab';});
 hitArea.addEventListener('pointerdown',e=>{if(entering||e.button!==0||!enabled||!atlas||motion.matches||grab)return;const b=e.target.closest('button');if(!b)return;grab={id:e.pointerId,b,sx:e.clientX,sy:e.clientY,x0:x,y0:lift,px:e.clientX,py:e.clientY,at:performance.now(),vx:0,vy:0,active:false};b.setPointerCapture(e.pointerId);});
 hitArea.addEventListener('pointermove',e=>{if(!grab||grab.id!==e.pointerId)return;const q=grab,now=performance.now();if(!q.active&&Math.hypot(e.clientX-q.sx,e.clientY-q.sy)<6)return;if(!q.active){q.active=true;flight=null;kind='flail';age=0;until=1;spin=0;el.style.zIndex='30';}const dt=Math.max(.008,(now-q.at)/1000);q.vx=.35*q.vx+.65*(e.clientX-q.px)/dt;q.vy=.35*q.vy-.65*(e.clientY-q.py)/dt;q.px=e.clientX;q.py=e.clientY;q.at=now;x=clampX(q.x0+e.clientX-q.sx);lift=Math.max(0,Math.min(ceiling(),q.y0+q.sy-e.clientY));const [lo,hi]=bounds();if(q.x0+e.clientX-q.sx<lo)edgeDust('left');if(q.x0+e.clientX-q.sx>hi)edgeDust('right');if(q.y0+q.sy-e.clientY>ceiling())edgeDust('top');if(q.y0+q.sy-e.clientY<0)edgeDust('bottom');spin=Math.max(-18,Math.min(18,q.vx*.025));renderCurrent(false);wakeLoop();e.preventDefault();});
 function release(e,cancel=false){if(!grab||grab.id!==e.pointerId)return;const q=grab;grab=null;if(!q.active)return;suppressClick=performance.now()+400;const fresh=!cancel&&performance.now()-q.at<110;const cap=v=>Math.max(-1600,Math.min(1600,v));flight={vx:fresh?cap(q.vx):0,vy:fresh?cap(q.vy):0,omega:fresh?Math.max(-420,Math.min(420,q.vx*.3)):0,bounces:0,travel:fresh&&Math.abs(q.vx)>35?Math.sign(q.vx):dir};hovered=false;wakeLoop();}
 hitArea.addEventListener('pointerup',e=>release(e));hitArea.addEventListener('pointercancel',e=>release(e,true));hitArea.addEventListener('lostpointercapture',e=>release(e,true));
}
hitArea.addEventListener('click',event=>{
 if(performance.now()<suppressClick){event.preventDefault();event.stopPropagation();return;}
 const button=event.target.closest('button[data-action]');if(!button)return;
 event.stopPropagation();interact(event.shiftKey?'trip':event.altKey?'smack':button.dataset.action);
});
hitArea.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();interact('smack')});
hitArea.addEventListener('pointerenter',event=>{
 if(entering||exiting||!enabled||event.pointerType==='touch')return;hovered=true;
 if(kind==='walk'||kind==='run'){kind='idle';age=0;until=1;renderCurrent()}
});
hitArea.addEventListener('pointerleave',()=>{hovered=false;if(kind==='idle'){age=0;until=.65}});
hitArea.addEventListener('focusin',()=>{if(entering||exiting||!enabled)return;hovered=true;if(kind==='walk'||kind==='run'){kind='idle';age=0;until=1;renderCurrent()}});
hitArea.addEventListener('focusout',event=>{if(!hitArea.contains(event.relatedTarget))hovered=false});
function stop(){resetThrow();if(raf)cancelAnimationFrame(raf);clearTimeout(loopTimer);raf=loopTimer=0;lastTime=0;hovered=false;stopWarm();clearParticles();}
function resume(){
 stop();if(exiting){if(document.hidden||motion.matches){finishExit();return;}measureMascot();renderCurrent();wakeLoop();return;}if(!enabled||document.hidden)return;
 measureMascot();if(!atlas){startMascot();return;}
 if(motion.matches){if(entering){entering=false;x=entranceTarget();}kind='idle';age=0;renderCurrent();return}
 renderCurrent();warmFrames();wakeLoop();
}
window.addEventListener('jmc:mini-change',syncPreference);
document.addEventListener('visibilitychange',resume);
window.addEventListener('resize',()=>{width=window.innerWidth;measureMascot();if(!entering&&!exiting)x=clampX(x);renderCurrent()},{passive:true});
motion.addEventListener('change',resume);
function syncPreference(){
 if(clearing)return;
 const next=get(local,PREF)==='yes';
 if(next===enabled)return;
 enabled=next;
 if(enabled){const wasExiting=exiting;exiting=false;setToggle();if(wasExiting&&atlas){dir=x<=width/2?1:-1;kind='walk';age=0;until=3.5;x=clampX(x);}else if(started&&atlas)beginEntrance();resume();personalSkin(window.jmcMascotIdentity)}
 else{identityToken++;beginExit()}
}
window.addEventListener('storage',event=>{if(event.key===PREF||event.key===null)syncPreference()});
window.addEventListener('pageshow',syncPreference);
let started=false,starting=false;
function startMascot(){if(started||starting||!enabled||document.hidden)return;starting=true;guestSkin().then(g=>{beginEntrance();if(!atlas)applySkin(g,guest==='alex',guest);started=true;starting=false;resume();if(window.jmcMascotIdentity)personalSkin(window.jmcMascotIdentity)}).catch(()=>{starting=false});}
document.addEventListener('jmc:stats-auth',()=>{if(started)personalSkin(window.jmcMascotIdentity)});
// Let the primary page paint first; avoid skin decoding or frame generation when hidden.
requestAnimationFrame(()=>{if(idleRequest)idleRequest(startMascot,{timeout:700});else setTimeout(startMascot,100)});
})();
