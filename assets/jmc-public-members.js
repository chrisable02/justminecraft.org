(()=>{let pending=null,expires=0;window.jmcPublicMembers=()=>{if(pending&&Date.now()<expires)return pending;expires=Date.now()+60000;pending=fetch('https://auth.justminecraft.org/public/members',{credentials:'omit',signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('Directory unavailable');return r.json()}).then(d=>{if(!Array.isArray(d.members))throw Error('Invalid directory');return d.members.filter(m=>typeof m.minecraft_name==='string'&&m.minecraft_name.trim().length>0&&Array.isArray(m.roles))}).catch(e=>{pending=null;throw e});return pending};})();

/* Shared player textures. Only verified successes enter the persistent cache. */
(()=>{
"use strict";
const DAY=86400000,MAX=160,KEY="jmc-skin-cache-v2",pending=new Map(),heads=new WeakMap(),failures=new Map();
const uuid=v=>{const s=String(v||"").replace(/-/g,"").toLowerCase();return /^[a-f0-9]{12}4[a-f0-9]{3}[89ab][a-f0-9]{15}$/.test(s)?s:""};
const username=v=>/^[a-z0-9_]{1,16}$/i.test(String(v||""))?String(v).toLowerCase():"";
let saved={};try{const data=JSON.parse(localStorage.getItem(KEY)||"{}");if(data&&typeof data==="object"&&!Array.isArray(data))saved=data}catch{}
const get=k=>{const x=saved[k];return x&&typeof x.at==="number"&&Date.now()-x.at<30*DAY&&/^data:image\/png;base64,/.test(x.src||"")?x:null};
function save(key,src){saved[key]={src,at:Date.now()};const keys=Object.keys(saved).sort((a,b)=>saved[b].at-saved[a].at);for(const k of keys.slice(MAX))delete saved[k];try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}document.dispatchEvent(new Event("jmc:skin-cached"))}
const queue=[];let running=0;function drain(){while(running<5&&queue.length){running++;const [fn,resolve,reject]=queue.shift();Promise.resolve().then(fn).then(resolve,reject).finally(()=>{running--;drain()})}}
const limited=fn=>new Promise((resolve,reject)=>{queue.push([fn,resolve,reject]);drain()});
const request=url=>fetch(url,{credentials:"omit",signal:AbortSignal.timeout(6000)});
function image(src){return new Promise((resolve,reject)=>{const im=new Image(),t=setTimeout(()=>{im.onload=im.onerror=null;reject(Error("Image timeout"))},6000);im.onload=()=>{clearTimeout(t);resolve(im)};im.onerror=()=>{clearTimeout(t);reject(Error("Invalid image"))};im.src=src})}
async function png(url){
 const r=await request(url);
 if(!r.ok||r.headers.get("X-Skin-Fallback")||/^(none|user error|server error)$/i.test(r.headers.get("X-Storage-Type")||""))throw Error("Skin unavailable");
 const b=await r.blob();if(!/^image\/png(?:$|;)/i.test(b.type)||b.size>262144)throw Error("Invalid skin response");
 const src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(b)});
 const im=await image(src);if(im.naturalWidth!==64||![32,64].includes(im.naturalHeight))throw Error("Invalid skin dimensions");
 return src;
}
async function lookup(name){const r=await request("https://playerdb.co/api/player/minecraft/"+encodeURIComponent(name));if(!r.ok)throw Error("Profile unavailable");const p=(await r.json()).data?.player,id=uuid(p?.id||p?.raw_id);if(!id||username(p?.username)!==name)throw Error("Profile mismatch");return id}
async function download(id,name){
 const key=id||name;if(!key)throw Error("No player");
 try{return await png("https://skinrender.dev/render/"+encodeURIComponent(key)+"/skin?size=64&default=none")}catch{}
 // Crafatar is UUID-only; check HTTP status because its error body may be a Steve image.
 let actual=id;if(!actual&&name)try{actual=await lookup(name)}catch{}
 if(actual)try{return await png("https://crafatar.com/skins/"+actual)}catch{}
 throw Error("No verified texture");
}
async function texture(name,provided){
 const id=uuid(provided),n=username(name),key=id||n;
 if(!key||/^(mhf_steve|anonymous|unknown)$/.test(n)&&!id)return null;
 const previous=get(key);if(previous&&Date.now()-previous.at<DAY)return previous.src;
 if(failures.get(key)>Date.now())return previous?.src||null;
 if(pending.has(key))return pending.get(key);
 const task=limited(async()=>{try{const src=await download(id,n);save(key,src);failures.delete(key);return src}catch{failures.set(key,Date.now()+120000);return previous?.src||null}}).finally(()=>pending.delete(key));pending.set(key,task);return task;
}
window.jmcSkinTexture=async(name,id)=>{const src=await texture(name,id);return src?image(src).catch(()=>null):null};
const pixels=new Map();
async function face(src){if(pixels.has(src))return pixels.get(src);const task=image(src).then(im=>{const c=document.createElement("canvas");c.width=c.height=64;const ctx=c.getContext("2d");ctx.imageSmoothingEnabled=false;ctx.drawImage(im,8,8,8,8,0,0,64,64);ctx.drawImage(im,40,8,8,8,0,0,64,64);return c.toDataURL("image/png")});pixels.set(src,task);if(pixels.size>MAX)pixels.delete(pixels.keys().next().value);return task}
// Read only already-cached verified textures for private staff views. Never call texture/download here.
window.jmcCachedSkinFace=async(name,provided)=>{
 const n=username(name),id=uuid(provided);
 if(!n||/^(mhf_steve|anonymous|unknown)$/.test(n))return null;
 const src=(id?get(id):null)?.src||get(n)?.src;
 if(!src)return null;
 try{return await face(src)}catch{return null}
};
const fallback="/assets/jmc-refresh/demo-heads/neutral.svg";
window.jmcSkin=async(img,name,size=48,provided="",override="")=>{
 const mark={};heads.set(img,mark);img.onerror=null;const n=username(name),id=uuid(provided);
 const apply=src=>{if(heads.get(img)===mark){img.src=src;img.onerror=()=>{if(heads.get(img)===mark){img.onerror=null;img.src=fallback}}}};
 if(!n&& !id||n==="mhf_steve"||n==="anonymous"||n==="unknown"){apply(fallback);return}
 if(override&&/^\/(?!\/)/.test(override)){apply(override);return}
 try{const src=await texture(n,id);if(src){apply(await face(src));return}}catch{}
 // Last-resort display is deliberately not saved as a verified texture.
 if(heads.get(img)===mark){img.onerror=()=>{if(heads.get(img)===mark){img.onerror=null;img.src=fallback}};img.src="https://crafthead.net/helm/"+encodeURIComponent(id||n)+"/64";setTimeout(()=>{if(heads.get(img)===mark&&img.isConnected&&!document.hidden)window.jmcSkin(img,n,size,id)},130000)}
};
function staticFaces(){document.querySelectorAll(".voter-rank img[alt],.community-person[data-player] img").forEach(img=>{const name=img.closest(".community-person")?.dataset.player||img.alt;if(name)window.jmcSkin(img,name,64,"",img.getAttribute("src")||"")})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",staticFaces,{once:true});else staticFaces();
})();

/* MCStatus combines the status sample (including MOTD hover text) with Query names.
 * Prefer unformatted Query entries (empty UUID); only accept online-mode UUIDs
 * from the status sample as a fallback. Never treat generated hover UUIDs as players.
 */
window.jmcStatusPlayers = data => {
  if (!data?.online || Number(data.players?.online) === 0 || !Array.isArray(data.players?.list)) return [];
  const validName = /^[a-z0-9_]{1,16}$/i;
  const onlineUuid = value => {
    const id = String(value || '').replace(/-/g, '');
    return /^[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}$/i.test(id) ? id : '';
  };
  const query = new Map(), sample = new Map();
  for (const row of data.players.list) {
    if (!row || typeof row !== 'object') continue;
    const raw = String(row.name_raw ?? row.name_clean ?? '');
    const name = String(row.name_clean ?? raw);
    if (!validName.test(name) || raw !== name) continue;
    const key = name.toLowerCase();
    if (row.uuid === '') query.set(key, {name_clean:name, name_raw:name, uuid:''});
    else {
      const uuid = onlineUuid(row.uuid);
      if (uuid) sample.set(key, {name_clean:name, name_raw:name, uuid});
    }
  }
  if (!query.size) return [...sample.values()];
  return [...query].map(([key, player]) => ({...player, uuid:sample.get(key)?.uuid || ''}));
};
