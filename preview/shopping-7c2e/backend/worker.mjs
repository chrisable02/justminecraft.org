const SITE='https://justminecraft.org',HOST='auth.justminecraft.org',PREFIX='/preview/shopping-7c2e/api/';
const cats=['Blocks','Food & Farming','Redstone','Tools & Armor','Enchantments','Materials','Decorations','Other','Services'];
const stocks=['in','low','out','unknown'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const snow=/^\d{15,22}$/;
const OWNER='439974580665188363';
class Failure extends Error{constructor(status,message){super(message);this.status=status}}
function check(x,m='Invalid request.',s=400){if(!x)throw new Failure(s,m)}
const db=(env,sql,...args)=>env.SHOP_DB.prepare(sql).bind(...args);
const first=(env,sql,...args)=>db(env,sql,...args).first();
const all=async(env,sql,...args)=>(await db(env,sql,...args).all()).results;
const run=(env,sql,...args)=>db(env,sql,...args).run();
const id=x=>{check(typeof x==='string'&&uuid.test(x),'Invalid ID.');return x};
const text=(x,max,min=0)=>{check(typeof x==='string'||x==null&&min===0,'Invalid text.');const v=String(x??'').trim();check(v.length>=min&&v.length<=max,'Invalid text length.');return v};
const int=(x,min,max)=>{check(Number.isSafeInteger(x)&&x>=min&&x<=max,'Invalid number.');return x};
const bool=x=>{check(typeof x==='boolean','Invalid setting.');return +x};
const option=(x,a)=>{check(a.includes(x),'Invalid option.');return x};
const now=()=>Date.now();
const headers={'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow'};
const json=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const norm=x=>String(x).trim().toLowerCase().replace(/[\s_-]+/g,'');
async function session(request,env){
 const cookies=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('jmc_session='));
 if(!cookies.length)return null;
 check(cookies.length===1&&cookies[0].length<4096,'Invalid session.',401);
 let result;try{result=await env.AUTH.fetch(new Request('https://'+HOST+'/me',{headers:{Cookie:cookies[0],Origin:SITE,'Cache-Control':'no-store'}}))}catch{throw new Failure(503,'Account verification unavailable.')}
 check(result.ok,'Account verification unavailable.',503);const data=await result.json().catch(()=>null);check(typeof data?.authenticated==='boolean','Account verification unavailable.',503);if(!data.authenticated)return null;
 const u=data.user;check(u&&snow.test(u.id)&&Array.isArray(u.roles)&&u.roles.every(r=>typeof r?.name==='string'||typeof r==='string'),'Account verification unavailable.',503);
 const roles=u.roles.map(r=>r.name||r),active=u.in_jmc_discord===true&&u.pending!==true&&u.timed_out!==true&&!roles.map(norm).some(r=>['timeout','timedout'].includes(r));
 return {id:u.id,name:String(u.minecraft_username||u.minecraft_name||u.nickname||u.username||'Member').slice(0,100),canPost:active&&roles.map(norm).includes('whitelisted'),isStaff:active&&roles.some(r=>['Admin','Moderator','Helper'].includes(r)),canManage:active&&u.id===OWNER&&roles.includes('Admin')};
}
const requirePost=a=>check(a?.canPost,'Active Whitelisted membership required.',a?403:401);
const requireAccount=a=>check(a,'Log in first.',401);
async function getShop(env,x){const s=await first(env,'SELECT * FROM shops WHERE id=? AND removed=0',id(x));check(s,'Shop not found.',404);return s}
async function state(env,a){
 // Read public inventory and only the requester's or shop owner's request history.
 const rs=await env.SHOP_DB.batch([
  db(env,'SELECT id,owner,owner_name,name,description,location,category,bulk,custom,revision,updated,created FROM shops WHERE removed=0 ORDER BY updated DESC,id LIMIT 300'),
  db(env,'SELECT i.id,i.shop_id,i.name,i.item_id,i.price,i.quantity,i.stock,i.type,i.unit FROM items i JOIN shops s ON s.id=i.shop_id WHERE i.removed=0 AND s.removed=0 ORDER BY i.name,i.id'),
  db(env,'SELECT r.* FROM requests r JOIN shops s ON s.id=r.shop_id WHERE ?<>\'\' AND (r.requester=? OR s.owner=?) ORDER BY r.created DESC LIMIT 300',a?.canPost?a.id:'',a?.id||'',a?.id||''),
  db(env,'SELECT enabled FROM preferences WHERE account_id=?',a?.id||''),
  db(env,'SELECT u.id,u.shop_id,u.kind,u.summary,u.created FROM shop_updates u JOIN shops s ON s.id=u.shop_id WHERE s.removed=0 ORDER BY u.created DESC,u.id LIMIT 5')
 ]);
 const [shops,items,requests,prefs,updates]=rs.map(x=>x.results||[]);const map=new Map(shops.map(s=>[s.id,{...s,bulk:!!s.bulk,custom:!!s.custom,items:[]}]));
 for(const item of items){const s=map.get(item.shop_id);if(s){const {shop_id,...rest}=item;s.items.push(rest)}}
 return {account:a,shops:[...map.values()],requests,updates,preference:!!prefs[0]?.enabled,deliveryEnabled:env.DELIVERY_ENABLED==='true'};
}
async function eligibleMember(env,member,roles){
 const allowed=roles.find(r=>norm(r.name)==='whitelisted'),timeoutIds=roles.filter(r=>['timeout','timedout'].includes(norm(r.name))).map(r=>r.id);
 return member?.user&&snow.test(member.user.id)&&!member.user.bot&&!member.pending&&!(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>now())&&allowed&&Array.isArray(member.roles)&&member.roles.includes(allowed.id)&&!member.roles.some(r=>timeoutIds.includes(r));
}
async function searchMembers(env,a,url){
 check(a?.canManage,'Only Chrisable may look up shop owners.',403);
 const q=text(url.searchParams.get('q'),80,2);
 check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);
 const prefix='/guilds/'+env.JMC_REMINDER_GUILD_ID;
 const [members,roles]=await Promise.all([discord(env,prefix+'/members/search?query='+encodeURIComponent(q)+'&limit=20'),discord(env,prefix+'/roles')]);
 const matches=[];for(const m of members)if(await eligibleMember(env,m,roles))matches.push({id:m.user.id,name:String(m.nick||m.user.global_name||m.user.username||'Member').slice(0,100),username:m.user.username});
 return json({members:matches});
}
async function saveShop(env,a,b){
 requirePost(a);const old=b.id?await getShop(env,b.id):null;
 if(old){check(old.owner===a.id||a.canManage,'Only the shop owner or Chrisable may edit it.',403);check(int(b.revision,1,1e9)===old.revision,'Shop changed. Refresh and try again.',409)}
 let assigned={id:old?.owner||a.id,name:old?.owner_name||a.name};
 if(!old&&b.owner_id&&b.owner_id!==a.id){
  check(a.canManage,'Only Chrisable can list shops for other players.',403);
  check(typeof b.owner_id==='string'&&snow.test(b.owner_id),'Use the player’s verified Discord account ID.');
  check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);
  const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+b.owner_id);
  const guildRoles=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles');
  const allowed=guildRoles.find(r=>norm(r.name)==='whitelisted'),timeoutIds=guildRoles.filter(r=>['timeout','timedout'].includes(norm(r.name))).map(r=>r.id);
  check(member.user?.id===b.owner_id&&!member.user.bot&&!member.pending&&!(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>now())&&allowed&&member.roles.includes(allowed.id)&&!member.roles.some(r=>timeoutIds.includes(r)),'Player must be an active whitelisted JMC member.',403);
  assigned={id:b.owner_id,name:String(member.nick||member.user.global_name||member.user.username||'Member').slice(0,100)};
 }
 const shopId=old?.id||crypto.randomUUID(),revision=(old?.revision||0)+1,t=now(),mutation=crypto.randomUUID();
 const name=text(b.name,70,1),description=text(b.description,500,1),location=text(b.location,120,1),category=option(b.category,cats),bulk=bool(b.bulk||b.custom),custom=bulk;
 check(Array.isArray(b.items)&&b.items.length>=1&&b.items.length<=200,'Add between 1 and 200 listings.');
 const existing=old?await all(env,'SELECT id,name,stock,type FROM items WHERE shop_id=? AND removed=0',shopId):[],valid=new Set(existing.map(i=>i.id)),seen=new Set(),items=[];
 for(const i of b.items){
  const itemId=i.id?id(i.id):crypto.randomUUID();check(!i.id||valid.has(itemId),'Invalid item ID.');check(!seen.has(itemId),'Duplicate item ID.');seen.add(itemId);
  const minecraft=text(i.item_id,100);check(!minecraft||/^[a-z0-9_]+$/.test(minecraft),'Invalid Minecraft item ID.');
  const type=option(i.type||'item',['item','service']),unit=type==='service'?option(i.unit,['Quote','Fixed Price','per hour','per trip','per visit','per project']):'';
  items.push({id:itemId,name:text(i.name,90,1),item_id:type==='service'?'':minecraft,price:type==='service'&&unit==='Quote'?0:int(i.price,0,100000),quantity:type==='service'?1:int(i.quantity,1,100000),stock:option(i.stock,stocks),type,unit})
 }
 const statements=[];
 if(old){
  statements.push(db(env,'UPDATE shops SET name=?,description=?,location=?,category=?,bulk=?,custom=?,owner_name=?,revision=?,mutation=?,updated=? WHERE id=? AND owner=? AND removed=0 AND revision=?',name,description,location,category,bulk,custom,assigned.name,revision,mutation,t,shopId,assigned.id,old.revision));
 }else{
  statements.push(db(env,'INSERT INTO shops(id,owner,owner_name,name,description,location,category,bulk,custom,revision,mutation,updated,created) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM shops WHERE owner=? AND removed=0)<10 AND (SELECT COUNT(*) FROM shops WHERE removed=0)<300',shopId,assigned.id,assigned.name,name,description,location,category,bulk,custom,revision,mutation,t,t,assigned.id));
 }
 // Only the mutation that successfully changed the shop can write its items.
 const guard='EXISTS(SELECT 1 FROM shops WHERE id=? AND owner=? AND revision=? AND mutation=? AND removed=0)';
 const args=[shopId,assigned.id,revision,mutation];
 statements.push(db(env,'UPDATE items SET removed=1 WHERE shop_id=? AND '+guard,shopId,...args));
 // A single set-based upsert keeps large catalogs well below D1 statement/binding limits.
 statements.push(db(env,`INSERT INTO items(id,shop_id,name,item_id,price,quantity,stock,type,unit,removed)
 SELECT json_extract(value,'$.id'),?,json_extract(value,'$.name'),json_extract(value,'$.item_id'),json_extract(value,'$.price'),json_extract(value,'$.quantity'),json_extract(value,'$.stock'),json_extract(value,'$.type'),json_extract(value,'$.unit'),0
 FROM json_each(?) WHERE ${guard}
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,item_id=excluded.item_id,price=excluded.price,quantity=excluded.quantity,stock=excluded.stock,type=excluded.type,unit=excluded.unit,removed=0 WHERE items.shop_id=excluded.shop_id`,shopId,JSON.stringify(items),...args));
 const prior=new Map(existing.map(i=>[i.id,i])),changed=items.filter(i=>prior.has(i.id)&&prior.get(i.id).stock!==i.stock),added=items.filter(i=>!prior.has(i.id)).length,removed=existing.filter(i=>!seen.has(i.id)).length;
 const summary=old?[...changed.slice(0,3).map(i=>i.name+' – '+(i.type==='service'?{in:'available',low:'limited',out:'unavailable',unknown:'not checked'}:{in:'in stock',low:'low stock',out:'out of stock',unknown:'not checked'})[i.stock]),...(changed.length>3?[(changed.length-3)+' more stock changes']:[]),...(added?[added+' new listing'+(added===1?'':'s')]:[]),...(removed?[removed+' removed']:[])].join(' · '):'New shop listed.';
 if(summary)statements.push(db(env,'INSERT INTO shop_updates(id,shop_id,kind,summary,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),shopId,old?'stock':'new',summary,t,...args));
 statements.push(db(env,"UPDATE requests SET status='cancelled',updated=? WHERE shop_id=? AND status IN('open','accepted') AND item_id IN(SELECT id FROM items WHERE shop_id=? AND removed=1) AND "+guard,t,shopId,shopId,...args));
 if(a.canManage&&assigned.id!==a.id)statements.push(db(env,'INSERT INTO moderation(id,actor,action,target,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),a.id,old?'shop.edit_for_member':'shop.create_for_member',shopId,t,...args));
 const r=await env.SHOP_DB.batch(statements);check(r[0].meta.changes===1,old?'Shop changed. Refresh and try again.':'Shop limit reached.',409)
}
async function removeShop(env,a,b){
 requirePost(a);const s=await getShop(env,b.id);check(s.owner===a.id||a.canManage,'Only the owner or Chrisable may remove a shop.',403);check(int(b.revision,1,1e9)===s.revision,'Shop changed.',409);
 const t=now(),r=await env.SHOP_DB.batch([db(env,'UPDATE shops SET removed=1,revision=revision+1,updated=? WHERE id=? AND revision=? AND removed=0',t,s.id,s.revision),db(env,"UPDATE requests SET status='cancelled',updated=? WHERE shop_id=? AND status IN('open','accepted') AND EXISTS(SELECT 1 FROM shops WHERE id=? AND removed=1)",t,s.id,s.id),db(env,"INSERT INTO moderation(id,actor,action,target,created) VALUES(?,?,?,?,?)",crypto.randomUUID(),a.id,'shop.remove',s.id,t)]);
 check(r[0].meta.changes===1,'Shop changed.',409)
}
async function createRequest(env,a,b){
 requirePost(a);const s=await getShop(env,b.shop_id);check(s.owner!==a.id,'You cannot request items from your own shop.',403);
 const kind=option(b.kind,['restock','bulk','custom']);check(kind==='restock'||s.bulk||s.custom,'Custom / bulk orders are disabled.');
 let item=null,itemName;if(kind!=='custom'){item=await first(env,'SELECT * FROM items WHERE id=? AND shop_id=? AND removed=0',id(b.item_id),s.id);check(item,'Item not found.',404);check(kind!=='restock'||item.type!=='service','Services cannot be restocked.');itemName=item.name}else itemName=text(b.item_name,90,1);
 const quantity=kind==='restock'?0:int(b.quantity,1,100000),note=kind==='restock'?'':text(b.note,600),requestId=crypto.randomUUID(),t=now();
 // Limit duplicate restocks and order spam atomically at insertion. Ownership and visibility are rechecked.
 const sql="INSERT OR IGNORE INTO requests(id,shop_id,item_id,item_name,shop_name,requester,requester_name,kind,quantity,note,status,created,updated) SELECT ?,?,?,?,?,?,?,?,?,?,'open',?,? WHERE EXISTS(SELECT 1 FROM shops WHERE id=? AND owner<>? AND removed=0 AND (?='restock' OR bulk=1 OR custom=1) AND (?='restock' OR bulk=1 OR custom=1)) AND (? IS NULL OR EXISTS(SELECT 1 FROM items WHERE id=? AND shop_id=? AND removed=0)) AND (SELECT COUNT(*) FROM requests WHERE requester=? AND created>?)<20 AND (SELECT COUNT(*) FROM requests WHERE requester=? AND shop_id=? AND status IN('open','accepted'))<10";
 const results=await env.SHOP_DB.batch([db(env,sql,requestId,s.id,item?.id||null,itemName,s.name,a.id,a.name,kind,quantity,note,t,t,s.id,a.id,kind,kind,item?.id||null,item?.id||null,s.id,a.id,t-86400000,a.id,s.id),
 db(env,"INSERT INTO deliveries(request_id,account_id,created,updated) SELECT ?,?,?,? WHERE ?=1 AND EXISTS(SELECT 1 FROM requests WHERE id=?) AND EXISTS(SELECT 1 FROM preferences WHERE account_id=? AND enabled=1)",requestId,s.owner,t,t,+(env.DELIVERY_ENABLED==='true'),requestId,s.owner)]);
 check(results[0].meta.changes===1,'Request already pending, shop changed, or request limit reached.',409)
}
async function requestStatus(env,a,b){
 requirePost(a);const rid=id(b.id),status=option(b.status,['accepted','completed','declined','cancelled']);
 const r=await first(env,'SELECT r.*,s.owner FROM requests r JOIN shops s ON s.id=r.shop_id WHERE r.id=?',rid);check(r,'Request not found.',404);
 const own=r.owner===a.id,from=r.requester===a.id;check(own||from,'Request permission denied.',403);
 check(status==='cancelled'?from&&r.status==='open':own&&(['open','accepted'].includes(r.status))&&(status!=='accepted'||r.status==='open'&&r.kind!=='restock'),'Invalid status change.',409);
 const rr=await run(env,'UPDATE requests SET status=?,updated=? WHERE id=? AND status=?',status,now(),rid,r.status);check(rr.meta.changes===1,'Request changed.',409)
}
async function action(request,env,a){
 const raw=await request.text();check(raw.length<=196608,'Request too large.',413);let b;try{b=JSON.parse(raw)}catch{throw new Failure(400,'Invalid JSON.')}check(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request.');
 switch(b.action){
 case 'shop.save':await saveShop(env,a,b);break;
 case 'shop.remove':await removeShop(env,a,b);break;
 case 'request.create':await createRequest(env,a,b);break;
 case 'request.status':await requestStatus(env,a,b);break;
 case 'preference':requireAccount(a);await run(env,'INSERT INTO preferences(account_id,enabled,updated) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled,updated=excluded.updated',a.id,bool(b.enabled),now());break;
 default:throw new Failure(400,'Unknown action.');
 }
 return json(await state(env,a))
}
async function discord(env,path,body){
 const r=await fetch('https://discord.com/api/v10'+path,{method:body?'POST':'GET',headers:{Authorization:'Bot '+env.JMC_REMINDER_BOT_TOKEN,'Content-Type':'application/json','User-Agent':'DiscordBot (https://justminecraft.org, 1.0)'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw new Error('Discord request failed '+r.status);
 return r.json()
}
async function deliver(env){
 // Preview cannot send DMs without explicit configuration; production integration requires review.
 if(env.DELIVERY_ENABLED!=='true'||!env.JMC_REMINDER_BOT_TOKEN||!snow.test(env.JMC_REMINDER_BOT_ID||'')||!snow.test(env.JMC_REMINDER_GUILD_ID||''))return;
 const bot=await discord(env,'/users/@me');if(bot.id!==env.JMC_REMINDER_BOT_ID||!bot.bot)return;
 // Never send old preview requests. At-most-once claim, recheck opt-in and shop ownership.
 const jobs=await all(env,"SELECT d.request_id,d.account_id,r.kind,r.item_name,r.shop_name,r.quantity,r.requester_name FROM deliveries d JOIN requests r ON r.id=d.request_id JOIN shops s ON s.id=r.shop_id JOIN preferences p ON p.account_id=d.account_id WHERE d.status='pending' AND d.created>? AND p.enabled=1 AND s.removed=0 AND s.owner=d.account_id AND r.status='open' ORDER BY d.created LIMIT 8",now()-86400000);
 for(const j of jobs){
  const claimed=await run(env,"UPDATE deliveries SET status='claimed',updated=? WHERE request_id=? AND status='pending' AND EXISTS(SELECT 1 FROM preferences WHERE account_id=? AND enabled=1)",now(),j.request_id,j.account_id);if(claimed.meta.changes!==1)continue;
  let outcome='failed';
  try{
   const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+j.account_id);if(member.user?.id!==j.account_id||member.pending||member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>now())throw Error('Ineligible member');
   const pref=await first(env,'SELECT enabled FROM preferences WHERE account_id=?',j.account_id);if(!pref?.enabled)throw Error('Opted out');
   const dm=await discord(env,'/users/@me/channels',{recipient_id:j.account_id});if(dm.type!==1||!snow.test(dm.id)||dm.recipients?.length!==1||dm.recipients[0]?.id!==j.account_id)throw Error('Wrong recipient');
   const current=await first(env,"SELECT r.status,p.enabled FROM requests r JOIN preferences p ON p.account_id=? JOIN shops s ON s.id=r.shop_id WHERE r.id=? AND s.removed=0 AND s.owner=?",j.account_id,j.request_id,j.account_id);if(!current?.enabled||current.status!=='open')throw Error('No longer eligible');
   const kind=j.kind==='restock'?'Restock request':'Custom / bulk order request';
   // Neutralize mentions and markdown from player text; no private order note in Discord.
   const clean=s=>String(s).replace(/[\x00-\x1f\x7f]/g,' ').replace(/[@<>*_`~|\\]/g,'');
   await discord(env,'/channels/'+dm.id+'/messages',{content:'**JMC Shop Updates**\n'+kind+' for '+clean(j.shop_name)+': '+clean(j.item_name)+(j.quantity?' × '+j.quantity:'')+'.\nView your requests: '+SITE+'/preview/shopping-7c2e/shopping/?tab=mine\nManage notifications: '+SITE+'/preview/shopping-7c2e/#notifications',allowed_mentions:{parse:[]},nonce:j.request_id.replace(/-/g,'').slice(0,24),enforce_nonce:true});outcome='sent'
  }catch{}
  await run(env,'UPDATE deliveries SET status=?,updated=? WHERE request_id=? AND status=\'claimed\'',outcome,now(),j.request_id)
 }
}
export default {
 async fetch(request,env){
  try{const url=new URL(request.url);check(url.hostname===HOST&&url.pathname.startsWith(PREFIX),'Not found.',404);const route=url.pathname.slice(PREFIX.length),origin=request.headers.get('Origin');check(!origin||origin===SITE,'Forbidden origin.',403);
   if(request.method==='OPTIONS'){check(origin===SITE,'Forbidden origin.',403);return new Response(null,{status:204,headers})}
   if(request.method==='GET'&&route==='state')return json(await state(env,await session(request,env)));
   if(request.method==='GET'&&route==='members')return await searchMembers(env,await session(request,env),url);
   if(request.method==='POST'&&route==='action'){check(origin===SITE,'Forbidden origin.',403);check(request.headers.get('Content-Type')?.split(';')[0]==='application/json','JSON required.',415);check(Number(request.headers.get('Content-Length')||0)<=196608,'Request too large.',413);return await action(request,env,await session(request,env))}
   throw new Failure(404,'Not found.');
  }catch(e){if(e instanceof Failure)return json({error:e.message},e.status);console.error('Shopping API error',e?.name);return json({error:'Shopping is temporarily unavailable.'},503)}
 },
 async scheduled(_event,env,ctx){ctx.waitUntil(deliver(env))}
};
