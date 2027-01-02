#!/usr/bin/env python3
"""Prepare a LOCAL release candidate from the current unified preview; never pushes or deploys."""
import argparse, hashlib, pathlib, re, shutil, subprocess
from html.parser import HTMLParser

P = pathlib.Path
BASE = '/preview/shopping-7c2e/'
MARKET_API = '/marketplace-api/'
DEST_ASSETS = '/assets/jmc-refresh/'
PAGES = {'index.html':'index.html','server-info/index.html':'server-info/index.html',
 'rules/index.html':'rules/index.html','world/index.html':'world/index.html',
 'events/index.html':'events/index.html','shopping/index.html':'marketplace/index.html',
 'stats/index.html':'stats/index.html','store/index.html':'store/index.html','staff/index.html':'staff/index.html',
 'gallery/index.html':'gallery/index.html','news/index.html':'news/index.html','404.html':'404.html'}
ROUTES = [k[:-10] for k in PAGES if k.endswith('/index.html')]
COUNCIL='693516201799712899'
EVENT_TEAM='1532448692467011836'

def replace_one(s, old, new):
    if s.count(old)!=1: raise ValueError(f'Expected exactly one {old[:120]!r}, found {s.count(old)}')
    return s.replace(old,new,1)

def sub_one(pattern, replacement, s):
    s,n=re.subn(pattern,replacement,s,flags=re.S)
    if n!=1:raise ValueError(f'Expected exactly one {pattern[:100]!r}, found {n}')
    return s

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()[:12]

def source_text(p):
    return p.read_text(encoding='utf-8')

REMINDER_REQUEST = ''' async function reminderRequest(action){
  // Production uses the existing live Events state and independent Marketplace state.
  // Never copy preview browser preferences into either database.
  const shopTargets=new Set(['shop-updates','restock-updates']);
  const marketAPI=AUTH+'/marketplace-api/';
  async function call(root, change, market){
   const response=await fetch(root+(change?'action':'state'),{credentials:'include',cache:'no-store',method:change?'POST':'GET',
    ...(change?{headers:{'Content-Type':'application/json'},body:JSON.stringify({action:market?'preference':'reminder.preference',...change})}:{}),
    signal:AbortSignal.timeout(20000)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(typeof result.error==='string'?result.error:'Notification preferences are temporarily unavailable.');
   const state=result.state||result;
   if(String(state.account?.id||'')!==String(u.id))throw Error('Sign in again to manage your notifications.');
   if(!market&&!state.reminders)throw Error('Server and Event preferences are unavailable.');
   return state;
  }
  const all=action?.target==='all',isShop=shopTargets.has(action?.target);
  // "All" is a deliberate opt-out of BOTH systems. Independently attempt both writes,
  // even if the other is unavailable; never claim success on a partial result.
  const eventChange=action&&(!isShop||all)?action:null,marketChange=action&&(isShop||all)?action:null;
  const [eventsResult,marketResult]=await Promise.allSettled([
   call(reminderAPI,eventChange,false),call(marketAPI,marketChange,true)
  ]);
  if((eventChange&&eventsResult.status==='rejected')||(marketChange&&marketResult.status==='rejected')){
   if(all){const failed=[eventsResult.status==='rejected'?'Server & Events':null,marketResult.status==='rejected'?'Marketplace':null].filter(Boolean);throw Error('Could not turn off '+failed.join(' and ')+' notifications. Try Turn Off All Notifications again.')}
   throw (isShop?marketResult.reason:eventsResult.reason);
  }
  if(eventsResult.status==='rejected'&&marketResult.status==='rejected')throw Error('Notification preferences are unavailable. Try again.');
  const events=eventsResult.status==='fulfilled'?eventsResult.value:null,market=marketResult.status==='fulfilled'?marketResult.value:null;
  const reminders=events?.reminders||{categoriesVersion:2,targets:[],enabled:false,configured:false};
  const targets=new Set(reminders.targets||[]);
  if(market?.preference)targets.add('shop-updates');
  if(market?.restockPreference)targets.add('restock-updates');
  return {...events,account:u,reminders:{...reminders,targets:[...targets]},marketAvailable:!!market,eventAvailable:!!events,marketEnabled:market?.deliveryEnabled===true};
 }
'''

def production_auth(s):
    s = sub_one(r' async function reminderRequest\(action\)\{.*?\n \}\n function openNotifications\(',REMINDER_REQUEST+' function openNotifications(',s)
    s = replace_one(s,"if(!r.enabled||!r.configured)append('p','Delivery is paused. You can still save your preferences.','notificationError');",
      "if(!state.eventAvailable)append('p','Server & Events preferences are unavailable. Try again shortly.','notificationError');\n  else if(!r.enabled||!r.configured)append('p','Server & Events delivery is paused. You can still save your preferences.','notificationError');")
    s = replace_one(s,"  if(r.categoriesVersion>=2){","  if(state.eventAvailable){\n  if(r.categoriesVersion>=2){")
    s = replace_one(s,"  group('Marketplace', 'notificationGroupWide');toggle('shop-updates','Shop Updates');append('p','Out of stock reports, custom/bulk orders and status changes for your shops. Each owner chooses their own preferences.');toggle('restock-updates','Restock Alerts');append('p','When an item you reported out of stock is restocked.');if(window.jmcShoppingLive!==true)append('p','Preview settings only. No real notifications are sent.','notificationDate');",
    """  }
  group('Marketplace', 'notificationGroupWide');
  if(!state.marketAvailable)append('p','Marketplace preferences are unavailable. Try again shortly.','notificationError');
  else{if(!state.marketEnabled)append('p','Marketplace delivery is paused. You can still save your preferences.','notificationError');
  toggle('shop-updates','Shop Updates');append('p','Out of stock reports, custom/bulk orders and status changes for your shops. Each owner chooses their own preferences.');
  toggle('restock-updates','Restock Alerts');append('p','When an item you reported out of stock is restocked.');}""")
    s=s.replace("if(targets.size){const off=", "if(targets.size||!state.eventAvailable||!state.marketAvailable){const off=")
    return s

def rewrite_refs(s):
    # Separate API from static route rewriting; preserve existing Events backend URL exactly.
    s=s.replace(BASE+'api/',MARKET_API)
    # Stats JS/CSS lives in its preview page folder; distinguish the named assets from the route.
    s=re.sub(r'/preview/shopping-7c2e/stats/([A-Za-z0-9_.-]+\.(?:js|css))',r'/assets/jmc-refresh/stats/\1',s)
    for route in ROUTES:
        s=s.replace(BASE+route, '/marketplace/' if route=='shopping/' else '/'+route)
    s=s.replace(BASE+'index.html','/index.html')
    # Remaining prefix points at static assets rather than pages.
    s=s.replace(BASE+'#','/#')
    # Bare path string is canonical root (and browser state predicates).
    s=s.replace("'"+BASE+"'","'/'").replace('"'+BASE+'"','"/"')
    s=s.replace(BASE,DEST_ASSETS)
    # Homepage gallery descriptors use paths without the initial slash.
    s=s.replace(BASE.lstrip('/')+'photos/',DEST_ASSETS.lstrip('/')+'photos/')
    return s

def cache_ref(s, out):
    # Fresh immutable content digests, including new .mjs files; canonical pages untouched by this.
    root=out/'assets/jmc-refresh'
    pat = re.compile(r'(/assets/jmc-refresh/[A-Za-z0-9_./-]+\.(?:js|mjs|css|webp|svg|png))(?:\?v=[A-Za-z0-9_-]+)?')
    def ref(m):
        p=out/m[1].lstrip('/')
        if not p.is_file():raise ValueError(f'Unresolved asset: {m[1]}')
        return m[1]+'?v='+digest(p)
    return pat.sub(ref,s)

def promote(root,out,backend):
    preview=root/BASE.strip('/')
    if out.exists() or backend.exists(): raise ValueError('Use new empty output and backend paths; refusing overwrite')
    # Full copy retains shared assets and canonical compatibility paths, original preview remains intact.
    shutil.copytree(root,out,ignore=shutil.ignore_patterns('.git','prepare-jmc-release.py','test-release-browser.py','test-release-notifications.cjs'))
    assets=out/DEST_ASSETS.strip('/')
    assets.mkdir(parents=True)
    top_specific={'visual-preview-guard.js','frontend-test.cjs','staff-marketplace-notifications.js'}
    for p in preview.iterdir():
        if p.name in top_specific or p.is_dir() or p.suffix not in ('.js','.mjs','.css','.png','.webp'):continue
        if p.suffix in ('.webp','.png'): shutil.copy2(p,assets/p.name);continue
        s=source_text(p)
        if p.name=='auth-preview.js':s=production_auth(s)
        if p.name=='shopping.css':s=s.replace('../item-catalog-26.4.webp','./item-catalog-26.4.webp')
        if p.name=='shopping.js':
            s=replace_one(s,'const live=window.jmcShoppingLive===true;','const live=true;')
            s=s.replace("'../demo-heads/neutral.svg'","'/assets/jmc-refresh/demo-heads/neutral.svg'")
        if p.name=='staff-news-preview.js':
            s=replace_one(s,"const previewMode=location.pathname.startsWith('/preview/shopping-7c2e/');","const previewMode=false;")
        if p.name=='website-activity-preview.js':
            s=replace_one(s,"'/store/':'Store'","'/store/':'Store','/marketplace/':'Marketplace','/shopping/':'Marketplace'")
        if p.name=='applications.js':
            s=s.replace('Applications are not enabled on this preview yet.','Applications are temporarily unavailable.')
            s=s.replace('Event Team messaging is awaiting the preview backend update.','Event Team messaging is temporarily unavailable.')
        (assets/p.name).write_text(rewrite_refs(s),encoding='utf-8')
    # Keep the good reload behavior and shared nav normalization; remove preview fetch monkeypatch only.
    guard=source_text(preview/'visual-preview-guard.js')
    guard=guard[guard.index('/* A reload opens at the top;'):]
    guard=rewrite_refs(guard).replace("'shopping/':'Marketplace'","'marketplace/':'Marketplace'").replace("path='shopping/'","path='marketplace/'")
    (assets/'site-runtime.js').write_text(guard,encoding='utf-8')
    for name in ['photos','demo-heads']:
        shutil.copytree(preview/name,assets/name)
    (assets/'backend').mkdir()
    for name in ['item-catalog.mjs','shop-fields.mjs']:
        shutil.copy2(preview/'backend'/name,assets/'backend'/name)
    (assets/'stats').mkdir()
    for p in (preview/'stats').iterdir():
        if p.suffix in ('.js','.css'):
            (assets/'stats'/p.name).write_text(rewrite_refs(source_text(p)),encoding='utf-8')
    # Rewrite relative UI assets in Marketplace HTML before the page is moved.
    for src,dst in PAGES.items():
        s=source_text(preview/src)
        s=sub_one(r'<script src="/preview/shopping-7c2e/visual-preview-guard\.js(?:\?v=[^"]+)?"\s*></script>',
          '<script src="/assets/jmc-refresh/site-runtime.js"></script>',s)
        if dst!='staff/index.html' and dst!='404.html':s=re.sub(r'<meta name="robots" content="noindex,nofollow">','',s)
        if src=='shopping/index.html':
            s=re.sub(r'(?<=[="\'])\.\./(?=(?:shopping\.css|shopping\.js|auth-preview\.js|preview-nav\.js))',DEST_ASSETS,s)
        if src=='store/index.html':
            s=sub_one(r"<script>\s*\(\(\)=>\{'use strict';\s*const status=document\.getElementById\('owned-rank-status'\),cards=.*?\}\)\(\);\s*</script>",'<script src="/assets/jmc-store-ranks.js"></script>',s)
            s=sub_one(r'<p class="funding-example" id="funding-example" hidden>.*?</p>','',s)
            s=sub_one(r'if\(location\.pathname\.startsWith\("/preview/shopping-7c2e/"\).*?return;\}', '',s)
            s=s.replace(',example=document.getElementById("funding-example")','')
        s=rewrite_refs(s)
        # Production auth no longer relies on optional page-specific initialization. Presence restores original behavior.
        auth_script=r'(<script\b[^>]*src="/assets/jmc-refresh/auth-preview\.js(?:\?v=[^"]+)?"[^>]*></script>)'
        if dst!='404.html':
            s=sub_one(auth_script,r'\1<script defer src="/assets/jmc-presence.js"></script>',s)
        # Do not load legacy preview navigation helper in canonical pages: runtime normalizer replaces it.
        s=re.sub(r'<script\b[^>]*src="/assets/jmc-refresh/preview-nav\.js(?:\?v=[^"]+)?"[^>]*></script>','',s)
        # Private Staff and error page keep noindex, production content pages get a canonical URL.
        if dst not in ('staff/index.html','404.html') and not re.search(r'rel="canonical"',s):
            url='https://justminecraft.org/'+('' if dst=='index.html' else dst[:-10])
            s=s.replace('</head>',f'<link rel="canonical" href="{url}"></head>',1) if '</head>' in s else s.replace('<body ',f'<link rel="canonical" href="{url}"><body ',1)
        f=out/dst;f.parent.mkdir(parents=True,exist_ok=True);f.write_text(cache_ref(s,out),encoding='utf-8')
    # Preserve any old shared /shopping/ URLs without moving players to a preview.
    redirect=out/'shopping/index.html';redirect.parent.mkdir(exist_ok=True)
    redirect.write_text('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><link rel="canonical" href="https://justminecraft.org/marketplace/"><title>JMC Marketplace</title><script>location.replace('/marketplace/'+location.search+location.hash);</script></head><body><a href="/marketplace/">Open Marketplace</a></body></html>''',encoding='utf-8')
    checker=out/'scripts/check-shared-layout.py'
    checker_source=source_text(checker)
    checker_source=checker_source.replace('standalone_pages = {','standalone_pages = {"shopping/index.html",')
    checker.write_text(checker_source,encoding='utf-8')
    sitemap=out/'sitemap.xml'
    s=source_text(sitemap)
    if '/marketplace/' not in s:s=s.replace('</urlset>','  <url><loc>https://justminecraft.org/marketplace/</loc></url>\n</urlset>')
    sitemap.write_text(s,encoding='utf-8')
    # Marketplace: keep exact same Worker and physical DB/bucket; new route aliases existing state.
    shutil.copytree(preview/'backend',backend)
    w=backend/'worker.mjs'
    s=source_text(w)
    s=replace_one(s,"PREFIX='/preview/shopping-7c2e/api/'","PREFIXES=['/marketplace-api/','/preview/shopping-7c2e/api/']")
    s=replace_one(s,"check(url.hostname===HOST&&url.pathname.startsWith(PREFIX),'Not found.',404);const route=url.pathname.slice(PREFIX.length)","const prefix=PREFIXES.find(p=>url.pathname.startsWith(p));check(url.hostname===HOST&&prefix,'Not found.',404);const route=url.pathname.slice(prefix.length)")
    s=replace_one(s,"   if(request.method==='OPTIONS'){","   if(prefix==='/preview/shopping-7c2e/api/'&&request.method==='POST'&&env.PREVIEW_WRITES_ENABLED!=='true')throw new Failure(403,'This preview is read-only after launch. Open the Marketplace on the main site.');\n   if(request.method==='OPTIONS'){")
    w.write_text(s,encoding='utf-8')
    p=backend/'marketplace-notification-templates.mjs'
    s=source_text(p).replace("ROOT=SITE+'/preview/shopping-7c2e/'","ROOT=SITE+'/'").replace("ROOT+'shopping/?tab='","ROOT+'marketplace/?tab='")
    p.write_text(s,encoding='utf-8')
    # Test canonical route as primary; existing preview route will be tested independently via alias.
    p=backend/'test.mjs'
    s=source_text(p)
    s=replace_one(s,"const root='https://auth.justminecraft.org/preview/shopping-7c2e/api/';","const root='https://auth.justminecraft.org/marketplace-api/';")
    s=s.replace("async function call(who,action,data={},expected=200,origin='https://justminecraft.org'){",
    """const alias=await worker.fetch(new Request('https://auth.justminecraft.org/preview/shopping-7c2e/api/state'),env);assert.equal(alias.status,200);
const oldAlias=await alias.json();assert.deepEqual(oldAlias.shops,[]);
const blockedPreview=await worker.fetch(new Request('https://auth.justminecraft.org/preview/shopping-7c2e/api/action',{method:'POST',headers:{Origin:'https://justminecraft.org','Content-Type':'application/json'},body:'{}'}),env);assert.equal(blockedPreview.status,403);
const unrelated=await worker.fetch(new Request('https://auth.justminecraft.org/marketplace-api-invalid/state'),env);assert.equal(unrelated.status,404);
console.log('Old preview alias and unrelated route rejection: passed');
async function call(who,action,data={},expected=200,origin='https://justminecraft.org'){""")
    p.write_text(s,encoding='utf-8')
    conf = f'''# Existing Marketplace resources retained; no new DB/bucket, no secret embedded.
name = "jmc-shopping-preview"
main = "worker.mjs"
compatibility_date = "2026-12-01"
workers_dev = false
preview_urls = false
[vars]
DELIVERY_ENABLED = "false"
PREVIEW_WRITES_ENABLED = "false"
JMC_SHOPPING_LEADER_ID = "617270029892845568"
JMC_SHOPPING_COUNCIL_ROLE_ID = "{COUNCIL}"
JMC_EVENT_TEAM_ROLE_ID = "{EVENT_TEAM}"
JMC_REMINDER_BOT_ID = "1556488723028385914"
JMC_REMINDER_GUILD_ID = "544551059993919497"
[[d1_databases]]
binding = "SHOP_DB"
database_name = "jmc-shopping-preview"
database_id = "a9046640-cacf-4475-8bf6-9d4b2a906998"
migrations_dir = "migrations"
[[r2_buckets]]
binding = "SHOP_IMAGES"
bucket_name = "jmc-shopping-preview-images"
[[services]]
binding = "AUTH"
service = "jmc-auth"
[[routes]]
pattern = "auth.justminecraft.org/preview/shopping-7c2e/api/*"
zone_name = "justminecraft.org"
[[routes]]
pattern = "auth.justminecraft.org/marketplace-api/*"
zone_name = "justminecraft.org"
# Deliberately no cron: Marketplace delivery stays off through launch QA.
'''
    (backend/'wrangler.release.toml').write_text(conf,encoding='utf-8')
    # No extra public source for backend Worker or tests; UI imports only two catalog modules.
    verify(root,out,backend)

class LocalHTML(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.references=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k in ('src','href') and v and (v.startswith('/') or v.startswith('../')): self.references.append((tag,k,v.split('?')[0].split('#')[0]))
def verify(root,out,backend):
    errors=[]
    for dst in PAGES.values():
        p=out/dst;s=source_text(p)
        if BASE in s or 'visual-preview-guard.js' in s:errors.append(f'{dst}: preview path or write guard remained')
        if dst not in ('staff/index.html','404.html') and 'noindex,nofollow' in s:errors.append(f'{dst}: still noindex')
        if dst not in ('staff/index.html','404.html') and 'rel="canonical"' not in s:errors.append(f'{dst}: canonical missing')
        html=LocalHTML();html.feed(s)
        for tag,k,v in html.references:
            if v.startswith('//'):continue
            test=(out/v.lstrip('/')) if v.startswith('/') else (p.parent/v).resolve()
            if test.is_dir():test=test/'index.html'
            if not test.exists():errors.append(f'{dst}: missing local {k}: {v}')
    # Source preview unchanged byte for byte, including its safety guards.
    for p in (root/BASE.strip('/')).rglob('*'):
        if p.is_file() and p.read_bytes()!=(out/p.relative_to(root)).read_bytes():errors.append(f'Preview modified: {p}')
    a=source_text(out/'assets/jmc-refresh/auth-preview.js')
    if 'localStorage.getItem(preferenceKey)' in a or 'shopMode=' in a:errors.append('Demo preference backend still present')
    s=source_text(out/'store/index.html')
    if 'Buy Now (Preview)' in s or 'funding-example" id=' in s or 'over-goal' in s:errors.append('Store demo still present')
    if 'jmc-store-ranks.js' not in s:errors.append('Checkout missing')
    if 'window.fetch=' in source_text(out/'assets/jmc-refresh/site-runtime.js'):errors.append('Preview write interceptor remained')
    if errors:raise ValueError('\n'.join(errors))
    print('Local canonical navigation, links, asset paths, metadata, checkout and preview isolation checks passed.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('repo',type=P)
    p.add_argument('site_output',type=P)
    p.add_argument('worker_output',type=P)
    args=p.parse_args()
    promote(args.repo.resolve(),args.site_output.resolve(),args.worker_output.resolve())
