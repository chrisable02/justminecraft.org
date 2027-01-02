// Render Minecraft skin atlases as posed, orthographic block models.
(()=>{"use strict";
const TAU=Math.PI/180,rotX=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)],rotY=([x,y,z],a)=>[x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)],rotZ=([x,y,z],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const pose=[
 {yaw:16,head:[0,-8,-3],arms:[[-12,0,-145],[-14,0,145]],legs:[[8,0,-8],[-9,0,8]]},
 {yaw:28,head:[-3,0,4],arms:[[-8,0,-9],[-4,0,148]],legs:[[4,0,-5],[-5,0,5]]},
 {yaw:-25,head:[-4,8,-5],arms:[[-62,0,-13],[5,0,16]],legs:[[6,0,-6],[-4,0,8]]}
];
const extraPoses=[
{yaw:18,head:[0,0,0],arms:[[0,0,-7],[0,0,7]],legs:[[0,0,-4],[0,0,4]]},
{yaw:25,head:[-8,0,-5],arms:[[-85,0,-12],[0,0,10]],legs:[[8,0,-6],[-8,0,6]]},
{yaw:-20,head:[0,8,0],arms:[[-15,0,-115],[-15,0,115]],legs:[[12,0,-12],[-12,0,12]]},
{yaw:12,head:[-12,0,4],arms:[[-110,0,-20],[-110,0,20]],legs:[[0,0,-8],[0,0,8]]},
{yaw:32,head:[8,-12,0],arms:[[-35,0,-30],[12,0,12]],legs:[[-20,0,-6],[20,0,6]]},
{yaw:-28,head:[0,10,-10],arms:[[0,0,-90],[0,0,90]],legs:[[0,0,-8],[0,0,8]]},
{yaw:18,head:[-10,-8,-5],arms:[[0,0,-165],[-8,0,12]],legs:[[5,0,-8],[-5,0,8]]}
,
{yaw:12,head:[22,-35,-20],arms:[[-65,0,65],[0,0,120]],legs:[[0,0,-10],[0,0,10]]},
{yaw:25,head:[12,-15,8],arms:[[-145,0,15],[0,0,8]],legs:[[0,0,-5],[0,0,5]]},
{yaw:15,head:[-5,0,0],arms:[[0,0,-25],[0,0,25]],legs:[[0,0,-12],[0,0,12]]},
{yaw:22,head:[25,0,8],arms:[[-155,0,22],[0,0,8]],legs:[[0,0,-5],[0,0,5]]},
{yaw:12,head:[-12,0,0],arms:[[0,0,-175],[0,0,175]],legs:[[0,0,-8],[0,0,8]]},
{yaw:30,head:[0,0,0],arms:[[-90,0,0],[-90,0,0]],legs:[[12,0,-4],[-12,0,4]]},
{yaw:35,head:[-8,0,0],arms:[[-65,0,-8],[55,0,8]],legs:[[55,0,-5],[-65,0,5]]},
{yaw:10,head:[0,0,15],arms:[[-20,0,-65],[-20,0,65]],legs:[[0,0,-5],[0,0,5]]},
{yaw:25,body:35,head:[20,0,0],arms:[[0,0,-5],[0,0,5]],legs:[[0,0,-3],[0,0,3]]},
{yaw:-20,head:[-8,0,10],arms:[[0,0,-155],[-35,0,25]],legs:[[12,0,-15],[-12,0,15]]},
{yaw:10,head:[-5,0,0],arms:[[-30,0,-125],[-30,0,125]],legs:[[0,0,-12],[0,0,12]]},
{yaw:35,body:25,head:[-20,0,0],arms:[[-20,0,-8],[-20,0,8]],legs:[[-25,0,-5],[-25,0,5]]},
{yaw:0,head:[0,-25,0],arms:[[0,0,-90],[0,0,8]],legs:[[0,0,-5],[0,0,5]]},
{yaw:20,head:[0,0,0],arms:[[-20,0,-8],[-20,0,8]],legs:[[-90,0,0],[-90,0,0]]},
null, // Retired Meditation; preserve all remaining pose IDs.
{yaw:-20,head:[-15,0,12],arms:[[-30,0,-135],[-65,0,125]],legs:[[-45,0,-25],[35,0,25]]},
{yaw:42,head:[-7,-12,-7],arms:[[-12,0,-52],[12,0,62]],legs:[[-82,0,-8],[8,0,5]]},
{yaw:8,head:[3,0,-7],arms:[[0,0,-22],[0,0,22]],legs:[[0,0,-84],[0,0,84]]}
];const podiumRequests=new Map();
async function skinFor(player){
 const name=String(player.name||''),id=String(player.uuid||'').replace(/-/g,'');
 const key=/^[a-f0-9]{12}4[a-f0-9]{3}[89ab][a-f0-9]{15}$/i.test(id)?id:/^[a-z0-9_]{1,16}$/i.test(name)?name:'';
 if(!key||/^(unknown|anonymous|mhf_steve)$/i.test(name))return null;
 if(podiumRequests.has(key))return podiumRequests.get(key);
 const task=(async()=>{
  try{const skin=await window.jmcSkinTexture(name,player.uuid);if(skin)return skin}catch{}
  // Use the head provider's full texture only for failed podium lookups.
  return new Promise(resolve=>{
   const im=new Image();
   function finish(result){clearTimeout(timeout);im.onload=im.onerror=null;resolve(result)}
   const timeout=setTimeout(()=>finish(null),6000);
   im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';
   im.onload=()=>finish(im.naturalWidth===64&&[32,64].includes(im.naturalHeight)?im:null);
   im.onerror=()=>finish(null);
   im.src='https://crafthead.net/skin/'+encodeURIComponent(key);
  })
 })();
 podiumRequests.set(key,task);
 const result=await task;
 if(!result)podiumRequests.delete(key);
 return result;
}

// The relay is a CORS transport, not an authority: verify Mojang's original signed property.
const officialTextureKeys=["MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAylB4B6m5lz7jwrcFz6Fd/fnfUhcvlxsTSn5kIK/2aGG1C3kMy4VjhwlxF6BFUSnfxhNswPjh3ZitkBxEAFY25uzkJFRwHwVA9mdwjashXILtR6OqdLXXFVyUPIURLOSWqGNBtb08EN5fMnG8iFLgEJIBMxs9BvF3s3/FhuHyPKiVTZmXY0WY4ZyYqvoKR+XjaTRPPvBsDa4WI2u1zxXMeHlodT3lnCzVvyOYBLXL6CJgByuOxccJ8hnXfF9yY4F0aeL080Jz/3+EBNG8RO4ByhtBf4Ny8NQ6stWsjfeUIvH7bU/4zCYcYOq4WrInXHqS8qruDmIl7P5XXGcabuzQstPf/h2CRAUpP/PlHXcMlvewjmGU6MfDK+lifScNYwjPxRo4nKTGFZf/0aqHCh/EAsQyLKrOIYRE0lDG3bzBh8ogIMLAugsAfBb6M3mqCqKaTMAf/VAjh5FFJnjS+7bE+bZEV0qwax1CEoPPJL1fIQjOS8zj086gjpGRCtSy9+bTPTfTR/SJ+VUB5G2IeCItkNHpJX2ygojFZ9n5Fnj7R9ZnOM+L8nyIjPu3aePvtcrXlyLhH/hvOfIOjPxOlqW+O5QwSFP4OEcyLAUgDdUgyW36Z5mB285uKW/ighzZsOTevVUG2QwDItObIV6i8RCxFbN2oDHyPaO5j1tTaBNyVt8CAwEAAQ==","MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAra4Y2wu3rWEW7cDTDRRd4IvUD140Y12SaG3k4V3UwT/pDnnX5itOcYiZA0qf4VCpJDp2PifOL+Pr/ph/G9/6ZoIxkBeGENo+S7i9BqizJy9cmZocpyx+RkZaw9+frCGNLuYLrxziNWiXFACJSg2mHACR7+6NkGN8d/16/3PxMnvGSyLT7JKGUgqj1Q3oW7k+NLXR9sw6oRELOcnUvZVa2bcglv8vlcyPqqnBhydLfHI85Z5WnIYZviZ3Bb4dv5Fme726BGOtEY7kz40RfiwjT3xYKYKPJUS3/crPX6eugmWyrWdddKaePrW88bp17Z5NIStlJ5KJJk4coha8O+P7onDqmbHwLqPTeR51njkgZ+DJWT6fz8ku9OWQn6I/FxqN14iYIghDJijmKvEwsI7FJ5X2ttPXEvBYLmpj2j0lQQcUIqH7hkiZ+mCW0GYawJgbAeNAraM9sP+76MyAGITtAsXv1IQmah+7OeDJOToG2Kb1Dl0Va+HiP9MPpcnO7kbn6dqAyhNvRNmHnsUOiEcLhW9Rk7xz87IBV/cGKbUDgxu8cYY0P512DWt5+Jmr8W10FDFdLmkJt1taWxNxApM2CiFPCimk02koyLZDW9nqpWNw6qS/TOYPdz438qEuamtYUJ+u6WhBjK8xAJEAt5k3gDKX+nlTiG3N6se09D62fS8CAwEAAQ=="];
const capeCache=new Map(),CAPES_TTL=300000,CAPES_MAX=24;
const toKeyBytes=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
let capeVerificationKeys;
function keyImports(){
 if(!capeVerificationKeys)capeVerificationKeys=Promise.all(officialTextureKeys.map(key=>crypto.subtle.importKey("spki",toKeyBytes(key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-1"},false,["verify"])));
 return capeVerificationKeys;
}
async function verifiedCapeUrl(profile,id){
 const raw=profile?.raw;
 if(String(raw?.id||"").replace(/-/g,"").toLowerCase()!==id)return null;
 const property=raw.properties?.find(p=>p.name==="textures");
 if(!property||typeof property.signature!=="string"||typeof property.value!=="string"||property.value.length>24000||property.signature.length>4000)return null;
 const bytes=new TextEncoder().encode(property.value),signature=toKeyBytes(property.signature);
 const keys=await keyImports();
 if(!(await Promise.all(keys.map(key=>crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,signature,bytes)))).some(Boolean))return null;
 const payload=JSON.parse(new TextDecoder().decode(toKeyBytes(property.value)));
 const now=Date.now();
 if(String(payload.profileId||"").replace(/-/g,"").toLowerCase()!==id||!Number.isFinite(payload.timestamp)||payload.timestamp>now+300000||now-payload.timestamp>3600000)return null;
 const url=payload.textures?.CAPE?.url;
 if(typeof url!=="string"||!/^https?:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]{32,64}$/i.test(url))return null;
 return url.replace(/^http:/,"https:");
}
async function capeImage(url){
 const r=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(6500)});
 if(!r.ok)return null;
 const b=await r.blob();if(b.type!=="image/png"||b.size>262144)return null;
 return new Promise(resolve=>{
  const im=new Image(),src=URL.createObjectURL(b);
  let timer;const finish=result=>{clearTimeout(timer);URL.revokeObjectURL(src);im.onload=im.onerror=null;resolve(result)};
  timer=setTimeout(()=>finish(null),6000);
  im.onload=()=>finish(im.naturalWidth>=64&&im.naturalWidth<=1024&&im.naturalWidth===2*im.naturalHeight&&im.naturalWidth%64===0?im:null);
  im.onerror=()=>finish(null);im.src=src;
 });
}
async function capeFor(player){
 const id=String(player.uuid||"").replace(/-/g,"").toLowerCase();
 if(!/^[a-f0-9]{12}4[a-f0-9]{3}[89ab][a-f0-9]{15}$/.test(id)||!crypto?.subtle)return null;
 const old=capeCache.get(id);if(old&&Date.now()-old.at<CAPES_TTL)return old.task;
 const task=(async()=>{
  try{
   const r=await fetch("https://api.minetools.eu/profile/"+id,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(7500)});
   if(!r.ok)return null;
   const url=await verifiedCapeUrl(await r.json(),id);
   return url?await capeImage(url):null;
  }catch{return null}
 })();
 capeCache.set(id,{at:Date.now(),task});
 while(capeCache.size>CAPES_MAX)capeCache.delete(capeCache.keys().next().value);
 return task;
}

const sampleCache=new Map(),slimCache=new WeakMap(),tileCache=new WeakMap();
function sampleSkin(seed){
 if(sampleCache.has(seed))return sampleCache.get(seed);
 const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");
 const palettes=[["#bd8761","#45302b","#5d874a","#30435c"],["#e2b48b","#a75d37","#46799d","#34395b"],["#8d6148","#302d35","#a96543","#46504d"],["#c49877","#5a4237","#745d96","#394759"]];
 const [skin,hair,shirt,pants]=palettes[Math.abs(seed)%palettes.length];
 const fill=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 fill(0,0,32,16,skin);fill(8,0,16,8,hair);fill(0,8,8,4,hair);fill(8,8,8,2,hair);fill(16,8,16,4,hair);fill(24,8,8,8,hair);
 fill(9,11,2,1,"#f5f1f1");fill(13,11,2,1,"#f5f1f1");fill(10,11,1,1,"#30343c");fill(13,11,1,1,"#30343c");fill(11,14,2,1,"#805746");
 fill(16,16,24,16,shirt);fill(20,20,8,1,"#ffffff25");fill(23,21,2,3,"#ffffff25");
 for(const [x,y] of [[40,16],[32,48]]){fill(x,y,16,16,skin);fill(x,y,16,8,shirt)}
 for(const [x,y] of [[0,16],[16,48]]){fill(x,y,16,16,pants);fill(x,y+14,16,2,"#242831")}
 sampleCache.set(seed,c);return c;
}
function isSlim(image){
 if(slimCache.has(image))return slimCache.get(image);
 let slim=false;if(image.height===image.width)try{const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");g.drawImage(image,0,0,64,64);slim=g.getImageData(54,20,1,12).data.every((n,i)=>i%4!==3||n===0)}catch{}slimCache.set(image,slim);return slim;
}
function draw(canvas,skin,position,choice=0,preview=false,highRes=false,viewYaw=null,cape=null){
 const ctx=canvas.getContext("2d"),p=viewYaw!==null?{yaw:viewYaw,head:[0,0,0],arms:[[0,0,0],[0,0,0]],legs:[[0,0,0],[0,0,0]]}:choice===22?pose[position]||pose[0]:choice?extraPoses[(choice===9?11:choice)-1]||pose[position]:pose[position]||pose[0],legacy=skin.height*2===skin.width,arm=isSlim(skin)?3:4,ratio=skin.width/64,faces=[];
 ctx.clearRect(0,0,canvas.width,canvas.height);
 // Podium canvases share one orthographic scale, safe for every classic/slim and legacy/current pose.
 const podiumScale=Math.min((canvas.width-16)/33.967,(canvas.height-12)/35.546);
 const tilt=12*TAU,scale=canvas.classList?.contains('podium-skin')?podiumScale:highRes?Infinity:preview?5.8:9;
 const project=point=>{const [x,y,z]=rotY(point,p.yaw*TAU);return [x,-y*Math.cos(tilt)+z*Math.sin(tilt),y*Math.sin(tilt)+z*Math.cos(tilt)]};
 // UV order: right side, front, left side, back, top and bottom.
 function box(w,h,d,x,y,pivot,angles,u,v,inflate=0,mirror=false,texture=skin){
  const [rx,ry,rz]=angles.map(a=>a*TAU),a=w/2+inflate,b=d/2+inflate,t=y+inflate,bot=y-h-inflate;
  const transform=pt=>{let q=add(rotZ(rotY(rotX(pt,rx),ry),rz),pivot);if(p.body&&pivot[1]>12)q=add(rotX(add(q,[0,-12,0]),p.body*TAU),[0,12,0]);return project(q)};
  const corners=[[-a,t,b],[a,t,b],[a,bot,b],[-a,bot,b],[-a,t,-b],[a,t,-b],[a,bot,-b],[-a,bot,-b]].map(pt=>transform(add(pt,[x,0,0])));
  const uv=[
   [u,v+d,d,h],[u+d,v+d,w,h],[u+d+w,v+d,d,h],[u+2*d+w,v+d,w,h],[u+d,v,w,d],[u+d+w,v,w,d]
  ];
  const specs=[[[4,0,3,7],.74],[[0,1,2,3],1],[[1,5,6,2],.79],[[5,4,7,6],.7],[[4,5,1,0],1],[[3,2,6,7],.66]];
  specs.forEach(([ids,shade],i)=>{
   const pts=ids.map(j=>corners[j]);const [a,b,c]=pts;
   if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=0)return;
   const r=uv[mirror&&i===0?2:mirror&&i===2?0:i];
   faces.push({pts,uv:r,shade,mirror,texture,depth:pts.reduce((s,v)=>s+v[2],0)/4});
  });
 }
 function part(w,h,d,pivot,angles,uv,layer,inflate,mirror=false,top=0){
  box(w,h,d,0,top,pivot,angles,...uv,0,mirror);
  if(layer)box(w,h,d,0,top,pivot,angles,...layer,inflate,false);
 }
 part(8,8,8,[0,24,0],p.head,[0,0],[32,0],.45,false,8);
 part(8,12,4,[0,24,0],[0,0,0],[16,16],legacy?null:[16,32],.26);
 const shoulder=4+arm/2;
 part(arm,12,4,[-shoulder,23,0],p.arms[0],[40,16],legacy?null:[40,32],.26,false,1);
 part(arm,12,4,[shoulder,23,0],p.arms[1],legacy?[40,16]:[32,48],legacy?null:[48,48],.26,legacy,1);
 part(4,12,4,[-2,12,0],p.legs[0],[0,16],legacy?null:[0,32],.26);
 part(4,12,4,[2,12,0],p.legs[1],legacy?[0,16]:[16,48],legacy?null:[0,48],.26,legacy);
 // Vanilla cape geometry: a ten-pixel-wide, sixteen-pixel-long cloth at the back.
 // The outside of a Minecraft cape is UV (1,1)–(11,17); inner face is (12,1)–(22,17).
 // Rotate the cuboid around its shoulders rather than mirroring or guessing a texture.
 if(cape&&viewYaw!==null)box(10,16,1,0,0,[0,24,-2.65],[-7,180,0],0,0,0,false,cape);
 const pts=faces.flatMap(f=>f.pts),minX=Math.min(...pts.map(pt=>pt[0])),maxX=Math.max(...pts.map(pt=>pt[0])),minY=Math.min(...pts.map(pt=>pt[1])),maxY=Math.max(...pts.map(pt=>pt[1]));
 const size=Math.min(scale,(canvas.width-16)/(maxX-minX),(canvas.height-12)/(maxY-minY));
 const offsetX=canvas.width/2-(minX+maxX)*size/2,offsetY=canvas.height-6-maxY*size;
 faces.sort((a,b)=>a.depth-b.depth);
 ctx.imageSmoothingEnabled=false;
 // Paint each visible face through an affine map from its UV rectangle.
 for(const f of faces){
  const texture=f.texture||skin,textureRatio=texture.width/64;
  let tiles=tileCache.get(texture);if(!tiles){tiles=new Map();tileCache.set(texture,tiles);}
  const [a,b,,d]=f.pts.map(q=>[q[0]*size+offsetX,q[1]*size+offsetY]),[sx,sy,w,h]=f.uv;
  ctx.save();ctx.setTransform((b[0]-a[0])/w,(b[1]-a[1])/w,(d[0]-a[0])/h,(d[1]-a[1])/h,a[0],a[1]);
  if(f.mirror){ctx.translate(w,0);ctx.scale(-1,1)}
  if(f.shade<1){
   const key=[sx,sy,w,h,f.shade].join(':');let tile=tiles.get(key);
   if(!tile){tile=document.createElement('canvas');tile.width=w*textureRatio;tile.height=h*textureRatio;const tg=tile.getContext('2d');tg.drawImage(texture,sx*textureRatio,sy*textureRatio,w*textureRatio,h*textureRatio,0,0,tile.width,tile.height);tg.globalCompositeOperation='source-atop';tg.fillStyle='rgba(0,0,0,'+(1-f.shade)+')';tg.fillRect(0,0,tile.width,tile.height);tiles.set(key,tile);}
   ctx.drawImage(tile,0,0,w,h);
  }else ctx.drawImage(texture,sx*textureRatio,sy*textureRatio,w*textureRatio,h*textureRatio,0,0,w,h);
  ctx.restore();
 }
}
window.jmcStatsSkin=function(canvas,player,position,choice=0){
 const seed=0;
 draw(canvas,sampleSkin(seed),position,choice);
 const request=Symbol();canvas.jmcRequest=request;
 async function paint(retry){
 const skin=await skinFor(player);
 if(canvas.jmcRequest!==request)return;
 if(skin){draw(canvas,skin,position,choice);canvas.setAttribute("aria-label",player.name+"'s Minecraft skin")}else{canvas.setAttribute('aria-label','Skin unavailable; showing a placeholder');if(retry)setTimeout(()=>{if(canvas.isConnected&&canvas.jmcRequest===request)paint(false)},12500)}
 }
 paint(true);
};
window.jmcStatsSkinGallery=async function(figures,player,position,isCurrent){
 const skin=await skinFor(player);
 if(!isCurrent())return false;
 const seed=0;
 const preview=skin||sampleSkin(seed);
 for(const {canvas,choice,highRes} of figures)draw(canvas,preview,position,choice,true,highRes);
 return Boolean(skin);
};

// Interactive profile view: share the same verified texture/cache and renderer.
window.jmcStatsProfileSkin=function(canvas,player,onReady){
 const req=Symbol();canvas.jmcRequest=req;
 let yaw=18,skin=null,cape=null,frame=0,drag=null;
 const paint=()=>{
  frame=0;if(!canvas.isConnected||canvas.jmcRequest!==req||!skin)return;
  draw(canvas,skin,0,0,false,true,yaw,cape);
  canvas.dataset.cape=cape?"equipped":"none";
  canvas.dataset.viewAngle=String(Math.round((yaw%360+360)%360));
 };
 const queue=()=>{if(!frame)frame=requestAnimationFrame(paint)};
 const rotate=n=>{if(!Number.isFinite(n))return;yaw=(yaw+n)%360;queue()};
 const reset=()=>{yaw=18;queue()};
 canvas.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0)return;drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId);canvas.classList.add("is-dragging")});
 canvas.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const x=e.clientX;rotate((x-drag.x)*1.3);drag.x=x});
 const stop=e=>{if(drag?.id!==e.pointerId)return;drag=null;canvas.classList.remove("is-dragging")};
 canvas.addEventListener("pointerup",stop);canvas.addEventListener("pointercancel",stop);canvas.addEventListener("lostpointercapture",stop);
 canvas.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();rotate(e.key==="ArrowLeft"?-30:30)}else if(e.key==="Home"){e.preventDefault();reset()}});
 capeFor(player).then(result=>{if(canvas.jmcRequest===req&&canvas.isConnected&&result){cape=result;queue()}});
 skinFor(player).then(result=>{
  if(canvas.jmcRequest!==req||!canvas.isConnected)return;
  if(!result){onReady?.(false);return}
  skin=result;paint();onReady?.(true);
 }).catch(()=>{if(canvas.jmcRequest===req&&canvas.isConnected)onReady?.(false)});
 return {rotate,reset};
};
})();
