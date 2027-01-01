"""Render JMC's inventory icons deterministically from the Minecraft client.
Usage: python render-catalog.py client.jar special-render-directory
Special render directory holds transparent existing inventory renders (webisso/minecraft-item-icons) for engine-only entity models. Copper chests and statues use client geometry and textures.
"""
import functools, io, json, math, pathlib, re, sys, zipfile
from collections import Counter
import numpy as np
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parent.parent
z=zipfile.ZipFile(sys.argv[1]); names=set(z.namelist())
specials=pathlib.Path(sys.argv[2])
catalog=json.loads(re.search(r'Object.freeze\((\{.*?\})\)',(ROOT/'backend/item-catalog.mjs').read_text()).group(1))
N=64; TILE=32; COLS=48
def asset(path):return json.loads(z.read('assets/minecraft/'+path+'.json'))
@functools.cache
def model(n):
 path='assets/minecraft/models/'+n.split(':')[-1]+'.json'
 if path not in names:return {}
 x=json.loads(z.read(path)); p=model(x['parent']) if 'parent' in x else {}
 return {**p,**x,'textures':{**p.get('textures',{}),**x.get('textures',{})},'display':{**p.get('display',{}),**x.get('display',{})}}
def default(d):
 t=d['type'].split(':')[-1]
 if t in ('model','special','composite'):return d
 for k in ('fallback','on_false'):
  if k in d:return default(d[k])
 if 'entries' in d:return default(d['entries'][0]['model'])
 if 'cases' in d:return default(d['cases'][0]['model'])
 raise ValueError(d)
@functools.cache
def texture(n):
 p='assets/minecraft/textures/'+n.split(':')[-1]+'.png'
 im=Image.open(io.BytesIO(z.read(p))).convert('RGBA')
 if p+'.mcmeta' in names:
  a=json.loads(z.read(p+'.mcmeta')).get('animation')
  if a is not None:
   w=a.get('width',im.width); h=a.get('height',w); im=im.crop((0,0,w,h))
 return im
def resolve(m,n):
 for _ in range(20):
  if isinstance(n,dict):n=n['sprite']
  if not n.startswith('#'):
   
   if n in m['textures']:n=m['textures'][n];continue
   return n
  n=m['textures'][n[1:]]
 raise ValueError(n)
def tint(t):
 if not t:return (255,255,255)
 typ=t['type'].split(':')[-1]
 if typ=='grass':
  temp=t.get('temperature',.5);rain=t.get('downfall',1)*temp
  return texture('colormap/grass').getpixel((int((1-temp)*255),int((1-rain)*255)))[:3]
 c=t.get('value',t.get('default',-1))&0xffffff
 return (c>>16,(c>>8)&255,c&255)
def tinted(im,c):
 a=np.array(im);a[:,:,:3]=(a[:,:,:3].astype(np.uint16)*np.array(c,dtype=np.uint16)//255).astype(np.uint8)
 return Image.fromarray(a)
def sprite(d,m):
 out=Image.new('RGBA',(N,N));ts=d.get('tints',[])
 for index in range(20):
  k='layer'+str(index)
  if k not in m['textures']:break
  im=texture(resolve(m,m['textures'][k]))
  im=tinted(im,tint(ts[index] if index<len(ts) else None))
  out.alpha_composite(im.resize((N,N),Image.Resampling.NEAREST))
 return out
def rot(axis,angle):
 t=math.radians(angle);c=math.cos(t);s=math.sin(t)
 return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[axis])
def quat(q):
 x,y,z,w=q
 return np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])
normals={'north':(0,0,-1),'south':(0,0,1),'east':(1,0,0),'west':(-1,0,0),'up':(0,1,0),'down':(0,-1,0)}
def corners(a,b,k):
 x,y,z=a;X,Y,Z=b
 return {'north':[(X,Y,z),(x,Y,z),(x,y,z),(X,y,z)],'south':[(x,Y,Z),(X,Y,Z),(X,y,Z),(x,y,Z)],'east':[(X,Y,Z),(X,Y,z),(X,y,z),(X,y,Z)],'west':[(x,Y,z),(x,Y,Z),(x,y,Z),(x,y,z)],'up':[(x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)],'down':[(x,y,Z),(X,y,Z),(X,y,z),(x,y,z)]}[k]
def uv_default(a,b,k):
 x,y,z=a;X,Y,Z=b
 return {'north':(16-X,16-Y,16-x,16-y),'south':(x,16-Y,X,16-y),'east':(16-Z,16-Y,16-z,16-y),'west':(z,16-Y,Z,16-y),'up':(x,z,X,Z),'down':(x,16-Z,X,16-z)}[k]
def collect(d,m,gui=None):
 gui=gui or m.get('display',{}).get('gui',{})
 angles=gui.get('rotation',[0,0,0]);R=rot('x',angles[0])@rot('y',angles[1])@rot('z',angles[2]); S=np.array(gui.get('scale',[1,1,1]));T=np.array(gui.get('translation',[0,0,0]))
 ts=d.get('tints',[]);out=[]; trans=d.get('transformation')
 for e in m['elements']:
  a=e['from'];b=e['to'];er=e.get('rotation'); ER=rot(er['axis'],er['angle']) if er else np.eye(3)
  for k,f in e['faces'].items():
   v=np.array(corners(a,b,k),float);normal=np.array(normals[k],float)
   if er:
    origin=np.array(er['origin']);v=(v-origin)@ER.T
    if er.get('rescale'):
     factors=np.ones(3);factors[[j for j in range(3) if 'xyz'[j]!=er['axis']]]=1/max(.001,abs(math.cos(math.radians(er['angle']))));v*=factors
    v+=origin;normal=ER@normal
   if trans:
    R1=quat(trans.get('left_rotation',[0,0,0,1]));R2=quat(trans.get('right_rotation',[0,0,0,1]));sc=np.array(trans.get('scale',[1,1,1]));v=((v/16)@R2.T*sc)@R1.T*16+np.array(trans.get('translation',[0,0,0]))*16;normal=R1@(sc*(R2@normal))
   normal=R@normal
   if normal[2]<1e-6:continue
   v=((v-8)*S)@R.T+T
   tex=texture(resolve(m,f['texture'])); index=f.get('tintindex',-1);col=tint(ts[index] if 0<=index<len(ts) else None)
   # Directional GUI lighting, preserving unshaded model surfaces.
   shade=1 if not e.get('shade',True) or m.get('gui_light')=='front' else .62+.38*max(0,float(normal[1]))+.1*max(0,float(-normal[0]))
   col=tuple(min(255,round(c*shade)) for c in col)
   u0,v0,u1,v1=f.get('uv',uv_default(a,b,k));uv=np.array([(u0,v0),(u1,v0),(u1,v1),(u0,v1)])
   uv=np.roll(uv,-(f.get('rotation',0)//90),axis=0)
   out.append((v,uv,tinted(tex,col)))
 return out
def raster(faces,fit=False):
 if not faces:raise ValueError('no visible faces')
 allv=np.concatenate([f[0] for f in faces]); center=np.zeros(2); scale=N/16
 if fit or max(np.ptp(allv[:,:2],axis=0))*scale>N-2 or np.max(np.abs(allv[:,:2]))*scale>N/2-2:
  center=(allv[:,:2].max(0)+allv[:,:2].min(0))/2;scale=min(scale,(N-4)/max(np.ptp(allv[:,:2],axis=0)))
 layers=[]
 for v,uv,tex in faces:
  p=(v[:,:2]-center)*np.array([scale,-scale])+N/2
  a=p[1]-p[0];b=p[3]-p[0];mat=np.column_stack([a,b]);det=np.linalg.det(mat)
  if abs(det)<1e-7:continue
  x0,y0=np.maximum(0,np.floor(p.min(0)).astype(int));x1,y1=np.minimum(N,np.ceil(p.max(0)).astype(int)); 
  if x1<=x0 or y1<=y0:continue
  yy,xx=np.mgrid[y0:y1,x0:x1];ab=(np.stack([xx+.5,yy+.5],axis=-1)-p[0])@np.linalg.inv(mat).T
  s,t=ab[:,:,0],ab[:,:,1]; mask=(s>=-1e-6)&(t>=-1e-6)&(s<=1+1e-6)&(t<=1+1e-6)
  coords=uv[0]+s[:,:,None]*(uv[1]-uv[0])+t[:,:,None]*(uv[3]-uv[0]);arr=np.asarray(tex)
  pix=arr[np.clip((coords[:,:,1]*tex.height/16).astype(int),0,tex.height-1),np.clip((coords[:,:,0]*tex.width/16).astype(int),0,tex.width-1)].copy()
  depth=v[0,2]+s*(v[1,2]-v[0,2])+t*(v[3,2]-v[0,2]);pix[~mask]=0
  full=np.zeros((N,N,4),np.uint8);full[y0:y1,x0:x1]=pix; dep=np.full((N,N),-np.inf);dep[y0:y1,x0:x1]=np.where(mask & (pix[:,:,3]>0),depth,-np.inf);layers.append((dep,full))
 if not layers:raise ValueError('no rasterized faces')
 # Per-pixel depth order, including transparent overlays.
 dep=np.stack([x[0] for x in layers]);colors=np.stack([x[1] for x in layers]); order=np.argsort(dep,axis=0,kind='stable');colors=np.take_along_axis(colors,order[:,:,:,None],axis=0)
 out=Image.new('RGBA',(N,N))
 for a in colors:out.alpha_composite(Image.fromarray(a))
 return out
def fit_special(im):
 box=im.getbbox()
 if not box:raise ValueError('blank special')
 im=im.crop(box);im.thumbnail((30,30),Image.Resampling.NEAREST)
 out=Image.new('RGBA',(TILE,TILE));out.alpha_composite(im,((TILE-im.width)//2,(TILE-im.height)//2));return out
def entity_box(a, size, uv, tex, rotation, flip=False):
 # Standard Minecraft entity cuboid UV layout, in 64px texture coordinates.
 x,y,z=a; w,h,d=size; u,v=uv
 b=(x+w,y+h,z+d)
 mapping={'west':(u,v+d,u+d,v+d+h),'north':(u+d,v+d,u+d+w,v+d+h),'east':(u+d+w,v+d,u+2*d+w,v+d+h),'south':(u+2*d+w,v+d,u+2*d+2*w,v+d+h),'up':(u+d,v,u+d+w,v+d),'down':(u+d+w,v,u+d+2*w,v+d)}
 out=[]
 F=np.diag([1,-1,-1]) if flip else np.eye(3)
 for k,coords in mapping.items():
  normal=rotation@F@np.array(normals[k])
  if normal[2]<1e-6:continue
  verts=np.array(corners(a,b,k))@F.T@rotation.T
  U,V,U1,V1=coords
  uv4=np.array([(U,V),(U1,V),(U1,V1),(U,V1)])*16/64
  if not flip:
   if k in ('up','down'):
    U,V,U1,V1=mapping['down' if k=='up' else 'up'];uv4=np.array([(U,V),(U1,V),(U1,V1),(U,V1)])*16/64
   uv4=uv4[[3,2,1,0]]
  shade=.63+.37*max(0,float(normal[1]))+.1*max(0,float(-normal[0]))
  out.append((verts,uv4,tinted(tex,(min(255,round(shade*255)),)*3)))
 return out
def copper_entity(d):
 spec=d['model'];kind=spec['type'].split(':')[-1]
 R=rot('x',30)@rot('y',45)
 if kind=='chest':
  tex=texture('entity/chest/'+spec['texture'].split(':')[-1])
  boxes=[((1,0,1),(14,10,14),(0,19)),((1,9,1),(14,5,14),(0,0)),((7,7,15),(2,4,1),(0,0))]
  faces=[f for a,size,uv in boxes for f in entity_box(a,size,uv,tex,R)]
 else:
  tex=texture(spec['texture'].split(':')[-1].removeprefix('textures/').removesuffix('.png'))
  # Standing statue geometry taken from the 26.4 client model.
  boxes=[((-4,-11,-3),(8,6,6),(0,15)),((-4,-16,-5),(8,5,10),(0,0)),((-1,-13,-6),(2,3,2),(56,0)),((-1,-20,-1),(2,4,2),(37,8)),((-2,-24,-2),(4,4,4),(37,0)),((-7,-12,-2),(3,10,4),(36,16)),((4,-12,-2),(3,10,4),(50,16)),((-4,-5,-2),(4,5,4),(0,27)),((0,-5,-2),(4,5,4),(16,27))]
  faces=[f for a,size,uv in boxes for f in entity_box(a,size,uv,tex,R,True)]
 return raster(faces,True).resize((TILE,TILE),Image.Resampling.NEAREST)
def render(id):
 d=default(asset('items/'+id)['model']);t=d['type'].split(':')[-1]
 if t=='special':
  if 'copper_chest' in id or 'copper_golem_statue' in id:return copper_entity(d),'special model'
  return fit_special(Image.open(specials/(id+'.png')).convert('RGBA')),'special imported'
 if t=='composite':
  faces=[]
  for sub in d['models']:
   m=model(sub['model']);faces+=collect(sub,m,{'rotation':[30,225,0],'scale':[.625]*3})
  return raster(faces,True).resize((TILE,TILE),Image.Resampling.NEAREST),'composite'
 m=model(d['model'])
 if m.get('elements'):
  return raster(collect(d,m)).resize((TILE,TILE),Image.Resampling.NEAREST),'model'
 if 'layer0' in m['textures']:
  im=sprite(d,m).resize((TILE,TILE),Image.Resampling.NEAREST)
  if im.getchannel('A').getextrema()[0]!=0:
   out=Image.new('RGBA',(TILE,TILE));out.alpha_composite(im.resize((TILE-4,TILE-4),Image.Resampling.NEAREST),(2,2));im=out
  return im,'sprite'
 raise ValueError('unsupported model')
atlas=Image.new('RGBA',(COLS*TILE,math.ceil(len(catalog)/COLS)*TILE));positions={};counts=Counter();errors=[]; stats={}
for j,id in enumerate(sorted(catalog)):
 try:
  im,kind=render(id);alpha=im.getchannel('A')
  if alpha.getextrema()[0]!=0 or not alpha.getbbox():raise ValueError('opaque or empty')
  x=(j%COLS)*TILE;y=(j//COLS)*TILE;atlas.paste(im,(x,y));positions[id]=[x,y];counts[kind]+=1;stats[id]=kind
 except Exception as e:errors.append((id,repr(e)))
print(counts,'errors',len(errors),errors,flush=True)
if errors:sys.exit(1)
atlas.save('/tmp/catalog-atlas.png',optimize=True)
atlas.save('/tmp/catalog-atlas.webp',lossless=True,method=6)
pathlib.Path('/tmp/catalog-positions.mjs').write_text('export const localIcons='+json.dumps(positions,separators=(',',':'))+';\n')
pathlib.Path('/tmp/catalog-types.json').write_text(json.dumps(stats))
