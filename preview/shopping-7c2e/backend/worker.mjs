import {marketplaceNotificationAdmin,marketplaceMessage,marketplacePreview,saveMarketplaceTemplate} from './marketplace-notification-templates.mjs';
import {itemNameFor} from './item-catalog.mjs';
const SITE='https://justminecraft.org',HOST='auth.justminecraft.org',PREFIX='/preview/shopping-7c2e/api/';
import {validateCategories,validateLocation,formatLocation,shopCategories} from './shop-fields.mjs';
const stocks=['in','low','out','unknown'];
const currency=x=>{const value=x===undefined?'diamond':x;check(typeof value==='string'&&!!itemNameFor(value),'Select a valid payment item.');return value};
const qtyUnit=x=>option(x??1,[1,64,1728]);
function qty(x,u){const n=int(x,1,172800000);check(n%u===0&&n/u<=100000,'Invalid quantity for selected unit.');return n}
const qtyLabel=(n,u=1)=>String(n/u)+' '+(u===1728?'shulker':u===64?'stack':'item')+(n/u===1?'':'s');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const snow=/^\d{15,22}$/;
const OWNER='439974580665188363';
const enquirySubjects={application:'Council Application',shop_question:'Shop Question',concern:'Report a Concern',rules_claims:'Rules & Claims',other:'Other'};
const enquiryFields='id,sender_name,subject,message,status,reply,reply_author_name,replied,created,updated,revision';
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
 const roleId=env.JMC_SHOPPING_COUNCIL_ROLE_ID;
 const council=roleId?snow.test(roleId)&&u.roles.some(r=>typeof r==='object'&&r.id===roleId):roles.includes('Shopping Council');
 const allowedToManage=active&&roles.map(norm).includes('whitelisted')&&(council||u.id===OWNER&&roles.includes('Admin'));
 const allowedToManageOthers=allowedToManage&&(u.id===OWNER&&roles.includes('Admin')||council&&snow.test(env.JMC_SHOPPING_LEADER_ID||'')&&u.id===env.JMC_SHOPPING_LEADER_ID);
 const eventRoleId=env.JMC_EVENT_TEAM_ROLE_ID;
 const eventTeam=eventRoleId?snow.test(eventRoleId)&&u.roles.some(r=>typeof r==='object'&&r.id===eventRoleId):roles.includes('Event Team');
 const canManageEventApplications=active&&roles.map(norm).includes('whitelisted')&&(u.id===OWNER||eventTeam);
 return {id:u.id,name:String(u.minecraft_username||u.minecraft_name||u.nickname||u.username||'Member').slice(0,100),canPost:active&&roles.map(norm).includes('whitelisted'),isStaff:active&&roles.some(r=>['Admin','Moderator','Helper'].includes(r)),canManage:allowedToManage,canManageOthers:!!allowedToManageOthers,canManageEventApplications};
}
const requirePost=a=>check(a?.canPost,'Active Whitelisted membership required.',a?403:401);
const requireAccount=a=>check(a,'Log in first.',401);
const requireCouncil=a=>{requirePost(a);check(a.canManage,'Shopping Council access required.',403)};
async function getShop(env,x,allowArchived=false){const s=await first(env,'SELECT * FROM shops WHERE id=? AND removed=0 AND (archived=0 OR ?=1)',id(x),+allowArchived);check(s,'Shop not found.',404);return s}
const ownership=(alias='s')=>`(${alias}.owner=? OR EXISTS(SELECT 1 FROM shop_coowners co WHERE co.shop_id=${alias}.id AND co.account_id=?))`;
async function isOwner(env,s,account){return s.owner===account||!!await first(env,'SELECT 1 AS ok FROM shop_coowners WHERE shop_id=? AND account_id=?',s.id,account)}
async function state(env,a){
 // Read public inventory and only the requester's or shop owner's request history.
 const authorized=a?.canPost?a.id:'',manager=+(!!a?.canPost&&a.canManage);
 const visible=`(s.archived=0 AND (s.draft=0 OR (?<>'' AND (?=1 OR ${ownership()}))) OR s.archived=1 AND ?=1)`;
 const vis=[authorized,+(!!a?.canPost&&a.canManageOthers),authorized,authorized,manager];
 const rs=await env.SHOP_DB.batch([
  db(env,'SELECT id,owner,owner_name,name,description,location,category,categories,location_details,bulk,custom,revision,updated,created,photos,draft,inactive,inactive_updated,inactive_revision,archived,archived_updated,archived_revision FROM shops s WHERE removed=0 AND '+visible+' ORDER BY updated DESC,id LIMIT 300',...vis),
  db(env,'SELECT i.id,i.shop_id,i.name,i.item_id,i.price,i.currency_id,i.quantity,i.quantity_unit,i.stock,i.type,i.unit,i.listing_kind,i.icon_id FROM items i JOIN shops s ON s.id=i.shop_id WHERE i.removed=0 AND s.removed=0 AND '+visible+' ORDER BY i.sort_order,i.name,i.id',...vis),
  db(env,`SELECT r.* FROM requests r JOIN shops s ON s.id=r.shop_id WHERE s.archived=0 AND ?<>'' AND (r.requester=? OR ${ownership()}) ORDER BY (r.status IN ('open','accepted')) DESC,r.created DESC LIMIT 300`,a?.canPost?a.id:'',a?.id||'',a?.id||'',a?.id||''),
  db(env,'SELECT enabled,restock_enabled FROM preferences WHERE account_id=?',a?.id||''),
  db(env,'SELECT u.id,u.shop_id,u.kind,u.summary,u.created FROM shop_updates u JOIN shops s ON s.id=u.shop_id WHERE s.removed=0 AND s.draft=0 AND s.archived=0 ORDER BY u.created DESC,u.id LIMIT 5'),db(env,'SELECT co.* FROM shop_coowners co JOIN shops s ON s.id=co.shop_id WHERE s.removed=0 AND '+visible+' ORDER BY co.account_name,co.account_id',...vis),
  db(env,"SELECT id,requester_name,item_id,kind,title,quantity,quantity_unit,price,currency_id,note,status,moderated,created,expires,requester=? AS mine FROM wanted_listings WHERE (status='open' AND expires>?) OR (?<>'' AND requester=?) ORDER BY (status='open' AND expires>?) DESC,created DESC,id LIMIT 400",authorized,now(),authorized,authorized,now()),
  db(env,"SELECT o.listing_id,o.account_name,o.account_id=? AS mine FROM wanted_offers o JOIN wanted_listings w ON w.id=o.listing_id WHERE w.status='open' AND w.expires>? AND ?<>'' AND (w.requester=? OR o.account_id=?) ORDER BY o.created",authorized,now(),authorized,authorized,authorized),
  db(env,'SELECT body,revision,updated,author_name FROM shopping_rules WHERE id=1'),
  db(env,'SELECT id,title,body,author_name,created,updated,revision FROM shopping_announcements WHERE removed=0 ORDER BY created DESC,id LIMIT 100'),
  db(env,'SELECT '+enquiryFields+" FROM council_enquiries WHERE ?<>'' AND sender_id=? ORDER BY created DESC,id DESC LIMIT 100",authorized,authorized),
  db(env,'SELECT sender_id,'+enquiryFields+" FROM council_enquiries WHERE ?=1 ORDER BY (status='resolved'),created DESC,id DESC LIMIT 200",manager)
 ]);
 const [shops,items,requests,prefs,updates,coowners,wanted,offers,rules,announcements,enquiries,councilEnquiries]=rs.map(x=>x.results||[]);const map=new Map(shops.map(s=>[s.id,{...s,draft:!!s.draft,inactive:!!s.inactive,archived:!!s.archived,bulk:!!s.bulk,custom:!!s.custom,photos:JSON.parse(s.photos),categories:shopCategories({...s,categories:JSON.parse(s.categories)}),location_details:JSON.parse(s.location_details),coowners:[],items:[]}]));
 for(const co of coowners){const shop=map.get(co.shop_id);if(shop)shop.coowners.push({id:co.account_id,name:co.account_name})}
 for(const item of items){const s=map.get(item.shop_id);if(s){const {shop_id,...rest}=item;s.items.push(rest)}}
 return {account:a,shops:[...map.values()].filter(s=>!s.archived),archivedShops:[...map.values()].filter(s=>s.archived),requests,updates,shoppingRules:rules[0]||{body:'',revision:0,updated:null,author_name:null},shoppingAnnouncements:announcements,enquiries,councilEnquiries,wanted:wanted.map(w=>({...w,name:w.kind!=='item'?w.title:itemNameFor(w.item_id),offers:offers.filter(o=>o.listing_id===w.id).map(({account_name,mine})=>({account_name,mine:!!mine}))})),preference:!!prefs[0]?.enabled,restockPreference:!!prefs[0]?.restock_enabled,deliveryEnabled:env.DELIVERY_ENABLED==='true'};
}
async function eligibleMember(env,member,roles){
 const allowed=roles.find(r=>norm(r.name)==='whitelisted'),timeoutIds=roles.filter(r=>['timeout','timedout'].includes(norm(r.name))).map(r=>r.id);
 return member?.user&&snow.test(member.user.id)&&!member.user.bot&&!member.pending&&!(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>now())&&allowed&&Array.isArray(member.roles)&&member.roles.includes(allowed.id)&&!member.roles.some(r=>timeoutIds.includes(r));
}
async function searchMembers(env,a,url){
 requirePost(a);
 const q=text(url.searchParams.get('q'),80,2);
 check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);
 const prefix='/guilds/'+env.JMC_REMINDER_GUILD_ID;
 const [members,roles]=await Promise.all([discord(env,prefix+'/members/search?query='+encodeURIComponent(q)+'&limit=20'),discord(env,prefix+'/roles')]);
 const matches=[];for(const m of members)if(await eligibleMember(env,m,roles))matches.push({id:m.user.id,name:String(m.nick||m.user.global_name||m.user.username||'Member').slice(0,100),username:m.user.username});
 return json({members:matches});
}
function validateDraftLocation(value){const l=validateLocation({...value,x:value.x??0,z:value.z??0});return {...l,x:value.x??null,z:value.z??null}}
// Append-only history is written in the same DB batch as its guarded mutation.
const change=(field,before,after)=>({field,before,after});
const snapshotChanges=(before,after)=>Object.keys(after).filter(k=>JSON.stringify(before?.[k]??null)!==JSON.stringify(after[k]??null)).map(k=>change(k,before?.[k]??null,after[k]??null));
function historyRecord(env,a,action,targetId,targetName,privateDraft,changes,t,guard,args){
 return db(env,'INSERT INTO management_history(id,actor_id,actor_name,action,target_id,target_name,private_draft,changes,created) SELECT ?,?,?,?,?,?,?,?,? WHERE '+guard,crypto.randomUUID(),a.id,a.name,action,targetId,targetName,+!!privateDraft,JSON.stringify(changes),t,...args);
}
async function historyPage(env,a,url){
 requireCouncil(a);
 const target=url.searchParams.get('shop');
 if(target)id(target);
 const before=url.searchParams.get('before'),cursorId=url.searchParams.get('cursor');
 check(!before&&!cursorId||before&&cursorId,'Invalid history cursor.');
 const cursor=before?int(Number(before),0,Number.MAX_SAFE_INTEGER):null;
 if(cursorId)id(cursorId);
 const rows=await all(env,'SELECT id,actor_id,actor_name,action,target_id,target_name,changes,created FROM management_history WHERE (private_draft=0 OR ?=1) AND (? IS NULL OR target_id=?) AND (? IS NULL OR created<? OR (created=? AND id<?)) ORDER BY created DESC,id DESC LIMIT 21',+a.canManageOthers,target,target,cursor,cursor,cursor,cursorId);
 const more=rows.length>20;return json({entries:rows.slice(0,20).map(r=>({...r,changes:JSON.parse(r.changes)})),more});
}
async function outOfStockPage(env,a,url){
 requireCouncil(a);
 const offset=int(Number(url.searchParams.get('offset')||0),0,60000),t=now();
 const rows=await all(env,"SELECT i.id AS item_id,i.name AS item_name,i.icon_id,i.item_id AS minecraft_id,i.out_since,s.id AS shop_id,s.name AS shop_name,s.owner_name,s.inactive FROM items i JOIN shops s ON s.id=i.shop_id WHERE i.type='item' AND i.stock='out' AND i.removed=0 AND s.removed=0 AND s.draft=0 AND s.archived=0 ORDER BY i.out_since IS NULL,i.out_since,s.id,i.id LIMIT 51 OFFSET ?",offset);
 const totals=await first(env,"SELECT COUNT(*) AS total,COALESCE(SUM(i.out_since IS NOT NULL AND i.out_since<=?),0) AS overdue FROM items i JOIN shops s ON s.id=i.shop_id WHERE i.type='item' AND i.stock='out' AND i.removed=0 AND s.removed=0 AND s.draft=0 AND s.archived=0",t-30*86400000);
 return json({entries:rows.slice(0,50).map(r=>({...r,days:r.out_since==null?null:Math.floor((t-r.out_since)/86400000)})),more:rows.length>50,...totals});
}
async function saveShop(env,a,b){
 requirePost(a);const old=b.id?await getShop(env,b.id,a.canManageOthers):null;
 if(old){check(await isOwner(env,old,a.id)||a.canManageOthers,'Only the shop owner or Shopping Council leadership may edit it.',403);check(int(b.revision,1,1e9)===old.revision,'Shop changed. Refresh and try again.',409)}
 if(b.owner_id!==undefined)check(!old&&a.canManageOthers,'Ownership can only be assigned through Manage.',403);
 let assigned={id:old?.owner||a.id,name:old?.owner_name||a.name};
 if(!old&&b.owner_id&&b.owner_id!==a.id){
  check(a.canManageOthers,'Only Shopping Council leadership can list shops for other players.',403);
  check(typeof b.owner_id==='string'&&snow.test(b.owner_id),'Use the player’s verified Discord account ID.');
  check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);
  const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+b.owner_id);
  const guildRoles=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles');
  const allowed=guildRoles.find(r=>norm(r.name)==='whitelisted'),timeoutIds=guildRoles.filter(r=>['timeout','timedout'].includes(norm(r.name))).map(r=>r.id);
  check(member.user?.id===b.owner_id&&!member.user.bot&&!member.pending&&!(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>now())&&allowed&&member.roles.includes(allowed.id)&&!member.roles.some(r=>timeoutIds.includes(r)),'Player must be an active whitelisted JMC member.',403);
  assigned={id:b.owner_id,name:String(member.nick||member.user.global_name||member.user.username||'Member').slice(0,100)};
 }
 const existingOwners=old?await all(env,'SELECT account_id AS id,account_name AS name FROM shop_coowners WHERE shop_id=? ORDER BY account_id',old.id):[];
 let coowners=existingOwners;
 if(b.coowner_ids!==undefined){
  check(!old||old.owner===a.id||a.canManageOthers,'Only the primary owner or Shopping Council leadership can change co-owners.',403);
  check(Array.isArray(b.coowner_ids)&&b.coowner_ids.length<=10&&new Set(b.coowner_ids).size===b.coowner_ids.length&&b.coowner_ids.every(x=>typeof x==='string'&&snow.test(x)&&x!==assigned.id),'Select up to 10 unique verified co-owners.');
  const needs=b.coowner_ids.filter(x=>!existingOwners.some(y=>y.id===x));let roles=[];
  if(needs.length){check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);roles=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles')}
  coowners=[];for(const x of b.coowner_ids){const existing=existingOwners.find(y=>y.id===x);if(existing){coowners.push(existing);continue}
   const m=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+x);check(m.user?.id===x&&await eligibleMember(env,m,roles),'Co-owner must be an active Whitelisted player.',403);coowners.push({id:x,name:String(m.nick||m.user.global_name||m.user.username||'Member').slice(0,100)})}
 }
 const shopId=old?.id||crypto.randomUUID(),revision=(old?.revision||0)+1,t=now(),mutation=crypto.randomUUID();
 const draft=b.draft===undefined?(old?.draft||0):bool(b.draft);check(!draft||!old||old.draft,'Published shops cannot be converted into drafts.',409);
 const name=text(b.name,70,draft?0:1),description=text(b.description,500,draft?0:1),bulk=bool(b.bulk||b.custom),custom=bulk;
 let categories,location_details;try{categories=draft&&Array.isArray(b.categories)&&!b.categories.length?[]:validateCategories(b.categories);location_details=draft&&b.location_details?.mode==='physical'&&(b.location_details.x==null||b.location_details.z==null)?validateDraftLocation(b.location_details):validateLocation(b.location_details)}catch(e){throw new Failure(400,e.message)}
 const category=categories[0]||'',location=location_details.mode==='physical'&&(location_details.x==null||location_details.z==null)?'':formatLocation(location_details);
 check(Array.isArray(b.items)&&b.items.length>=(draft?0:1)&&b.items.length<=200,'Add between 1 and 200 listings.');
 const photos=b.photos??(old?JSON.parse(old.photos):[]);check(Array.isArray(photos)&&photos.length<=4&&new Set(photos).size===photos.length,'Use up to four unique shop photos.');
 const oldPhotos=old?JSON.parse(old.photos):[];for(const key of photos){id(key);if(!oldPhotos.includes(key)){const record=await first(env,'SELECT uploader FROM shop_photos WHERE id=?',key);check(record?.uploader===a.id,'Invalid photo ownership.',403);const attached=await first(env,'SELECT 1 AS ok FROM shops s,json_each(s.photos) p WHERE s.removed=0 AND s.id<>? AND p.value=? LIMIT 1',shopId,key);check(!attached,'Photo already belongs to another shop.',403)}}
 const existing=old?await all(env,'SELECT id,name,item_id,stock,type,price,currency_id,quantity,quantity_unit,unit,listing_kind,icon_id FROM items WHERE shop_id=? AND removed=0 ORDER BY sort_order,id',shopId):[],valid=new Set(existing.map(i=>i.id)),seen=new Set(),items=[];
 for(const i of b.items){
  const submittedId=i.id?id(i.id):crypto.randomUUID();check(!i.id||valid.has(submittedId),'Invalid item ID.');check(!seen.has(submittedId),'Duplicate item ID.');seen.add(submittedId);
  const listing_kind=option(i.listing_kind,['vanilla','custom','service']),type=listing_kind==='service'?'service':'item';
  const minecraft=listing_kind==='vanilla'?text(i.item_id,100,draft?0:1):'',icon_id=listing_kind==='vanilla'?minecraft:text(i.icon_id,100,draft?0:1);
  check(draft&&!icon_id||itemNameFor(icon_id),'Select a Minecraft 26.4 item or icon.');
  const name=listing_kind==='vanilla'?(itemNameFor(minecraft)||''):text(i.name,90,draft?0:1);
  const unit=type==='service'?option(i.unit,['Quote','Fixed Price','per hour','per trip','per visit','per project']):'';
  const prior=existing.find(x=>x.id===submittedId);
  // A published listing's identity is immutable. A replacement gets a new ID, so
  // outstanding requests and stock cannot silently be transferred to a different item.
  const identityChanged=old&&!old.draft&&prior&&(prior.listing_kind!==listing_kind||prior.type!==type||(listing_kind==='vanilla'?prior.item_id!==minecraft:prior.name!==name));
  const itemId=identityChanged?crypto.randomUUID():submittedId;
  items.push({id:itemId,name,item_id:minecraft,icon_id,listing_kind,price:type==='service'&&unit==='Quote'?0:int(i.price,0,100000),currency_id:currency(i.currency_id),quantity:type==='service'?1:qty(i.quantity,qtyUnit(i.quantity_unit)),quantity_unit:type==='service'?1:qtyUnit(i.quantity_unit),stock:type==='service'?option(i.stock,stocks):(!identityChanged&&prior?.type==='item'?prior.stock:'unknown'),type,unit})
 }
 const statements=[];
 const created=old&&!old.draft?old.created:t;
 // Recheck photo exclusivity atomically with the shop mutation.
 const newPhotos=photos.filter(k=>!oldPhotos.includes(k));
 const photoGuard=" AND NOT EXISTS(SELECT 1 FROM shops s,json_each(s.photos) p WHERE s.removed=0 AND s.id<>? AND p.value IN (SELECT value FROM json_each(?)))";
 const photoArgs=[shopId,JSON.stringify(newPhotos)];
 if(old){
  statements.push(db(env,'UPDATE shops SET name=?,description=?,location=?,category=?,categories=?,location_details=?,bulk=?,custom=?,owner_name=?,revision=?,mutation=?,updated=?,photos=?,draft=?,created=? WHERE id=? AND owner=? AND removed=0 AND revision=? AND (archived=0 OR ?=1)'+photoGuard,name,description,location,category,JSON.stringify(categories),JSON.stringify(location_details),bulk,custom,assigned.name,revision,mutation,t,JSON.stringify(photos),draft,created,shopId,assigned.id,old.revision,+a.canManageOthers,...photoArgs));
 }else{
  statements.push(db(env,'INSERT INTO shops(id,owner,owner_name,name,description,location,category,categories,location_details,bulk,custom,revision,mutation,updated,created,photos,draft) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM shops WHERE owner=? AND removed=0)<10 AND (SELECT COUNT(*) FROM shops WHERE removed=0)<300'+photoGuard,shopId,assigned.id,assigned.name,name,description,location,category,JSON.stringify(categories),JSON.stringify(location_details),bulk,custom,revision,mutation,t,t,JSON.stringify(photos),draft,assigned.id,...photoArgs));
 }
 // Only the mutation that successfully changed the shop can write its items.
 const guard='EXISTS(SELECT 1 FROM shops WHERE id=? AND owner=? AND revision=? AND mutation=? AND removed=0)';
 const args=[shopId,assigned.id,revision,mutation];
 if(b.coowner_ids!==undefined){
  statements.push(db(env,'DELETE FROM shop_coowners WHERE shop_id=? AND '+guard,shopId,...args));
  statements.push(db(env,`INSERT INTO shop_coowners(shop_id,account_id,account_name) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.name') FROM json_each(?) WHERE ${guard}`,shopId,JSON.stringify(coowners),...args));
  if(JSON.stringify(existingOwners.map(x=>x.id).sort())!==JSON.stringify(coowners.map(x=>x.id).sort()))statements.push(db(env,'INSERT INTO moderation(id,actor,action,target,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),a.id,'shop.coowners_changed',shopId,t,...args));
 }

 statements.push(db(env,'UPDATE items SET removed=1 WHERE shop_id=? AND '+guard,shopId,...args));
 // A single set-based upsert keeps large catalogs well below D1 statement/binding limits.
 statements.push(db(env,`INSERT INTO items(id,shop_id,name,item_id,price,currency_id,quantity,quantity_unit,stock,type,unit,listing_kind,icon_id,sort_order,removed)
 SELECT json_extract(value,'$.id'),?,json_extract(value,'$.name'),json_extract(value,'$.item_id'),json_extract(value,'$.price'),json_extract(value,'$.currency_id'),json_extract(value,'$.quantity'),json_extract(value,'$.quantity_unit'),json_extract(value,'$.stock'),json_extract(value,'$.type'),json_extract(value,'$.unit'),json_extract(value,'$.listing_kind'),json_extract(value,'$.icon_id'),CAST(key AS INTEGER),0
 FROM json_each(?) WHERE ${guard}
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,item_id=excluded.item_id,price=excluded.price,currency_id=excluded.currency_id,quantity=excluded.quantity,quantity_unit=excluded.quantity_unit,stock=excluded.stock,type=excluded.type,unit=excluded.unit,listing_kind=excluded.listing_kind,icon_id=excluded.icon_id,sort_order=excluded.sort_order,removed=0 WHERE items.shop_id=excluded.shop_id`,shopId,JSON.stringify(items),...args));
 const prior=new Map(existing.map(i=>[i.id,i])),bits=[];
 for(const i of items){const prev=prior.get(i.id);if(!prev)bits.push(i.name+' added');else{if(prev.name!==i.name||prev.listing_kind!==i.listing_kind||prev.icon_id!==i.icon_id)bits.push(i.name+' listing updated');if(prev.price!==i.price||prev.currency_id!==i.currency_id||prev.quantity!==i.quantity||prev.quantity_unit!==i.quantity_unit||prev.unit!==i.unit)bits.push(i.name+' pricing updated');if(i.type==='service'&&prev.stock!==i.stock)bits.push(i.name+' availability updated')}}
 const retained=new Set(items.map(i=>i.id));for(const i of existing)if(!retained.has(i.id))bits.push(i.name+' removed');
 const summary=old&&!old.draft?bits.slice(0,3).concat(bits.length>3?[(bits.length-3)+' more changes']:[]).join(' · '):'New shop listed.';
 if(summary&&!draft)statements.push(db(env,'INSERT INTO shop_updates(id,shop_id,kind,summary,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),shopId,old&&!old.draft?'stock':'new',summary,t,...args));
 statements.push(db(env,"UPDATE requests SET status='cancelled',updated=? WHERE shop_id=? AND status IN('open','accepted') AND item_id IN(SELECT id FROM items WHERE shop_id=? AND removed=1) AND "+guard,t,shopId,shopId,...args));
 if(a.canManageOthers&&assigned.id!==a.id)statements.push(db(env,'INSERT INTO moderation(id,actor,action,target,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),a.id,old?'shop.edit_for_member':'shop.create_for_member',shopId,t,...args));
 const before=old&&(!old.draft||draft)?{'Shop Name':old.name,Description:old.description,Location:old.location,Categories:JSON.parse(old.categories),'Custom / Bulk Orders':!!old.bulk,'Photos':JSON.parse(old.photos),'Co-owners':existingOwners.map(x=>x.name+' ('+x.id+')').sort()}:null;
 const after={'Shop Name':name,Description:description,Location:location,Categories:categories,'Custom / Bulk Orders':!!bulk,'Photos':photos,'Co-owners':coowners.map(x=>x.name+' ('+x.id+')').sort()};
 const changes=snapshotChanges(before,after);
 const details=i=>({Name:i.name,Type:i.listing_kind,Item:i.item_id,Icon:i.icon_id,Price:i.price,Currency:i.currency_id,Quantity:i.quantity,Unit:i.quantity_unit,Service:i.unit,Stock:i.type==='service'?i.stock:null});
 for(const i of items){const previous=old&&(!old.draft||draft)?prior.get(i.id):null;
  if(!previous)changes.push(change('Listing Added',null,details(i)));
  else{for(const c of snapshotChanges(details(previous),details(i)))changes.push(change(i.name+' · '+c.field,c.before,c.after));}
 }
 if(old&&(!old.draft||draft)){for(const i of existing)if(!retained.has(i.id))changes.push(change('Listing Removed',details(i),null));
  const oldOrder=existing.map(i=>i.id).filter(x=>retained.has(x)),newOrder=items.map(i=>i.id).filter(x=>prior.has(x));if(JSON.stringify(oldOrder)!==JSON.stringify(newOrder))changes.push(change('Listing Order',existing.filter(i=>retained.has(i.id)).map(i=>i.name),items.filter(i=>prior.has(i.id)).map(i=>i.name)));
 }
 // Draft saves are private to leadership; publication does not expose prior draft revisions.
 if(changes.length||!old||old.draft!==draft)statements.push(historyRecord(env,a,draft?'Draft Saved':old&&!old.draft?'Shop Edited':'Shop Published',shopId,name||'Untitled Shop',draft,changes,t,guard,args));
 const r=await env.SHOP_DB.batch(statements);check(r[0].meta.changes===1,old?'Shop changed. Refresh and try again.':'Shop limit reached.',409)
}
async function transferShop(env,a,b){
 requirePost(a);check(a.canManageOthers,'Not authorized.',403);
 const shop=await getShop(env,b.id,true),revision=int(b.revision,1,1e9);
 check(shop.revision===revision,'Shop changed. Refresh and try again.',409);
 check(typeof b.owner_id==='string'&&snow.test(b.owner_id)&&shop.owner!==b.owner_id,'Choose a different owner.');
 check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);
 const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+b.owner_id),roles=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles');
 check(member.user?.id===b.owner_id&&await eligibleMember(env,member,roles),'Player must be an active whitelisted JMC member.',403);
 const name=String(member.nick||member.user.global_name||member.user.username||'Member').slice(0,100),t=now(),mutation=crypto.randomUUID();
 const guard='EXISTS(SELECT 1 FROM shops WHERE id=? AND owner=? AND revision=? AND mutation=? AND removed=0)',args=[shop.id,b.owner_id,revision+1,mutation];
 const r=await env.SHOP_DB.batch([
  db(env,'UPDATE shops SET owner=?,owner_name=?,revision=revision+1,mutation=?,updated=? WHERE id=? AND owner=? AND revision=? AND removed=0 AND (SELECT COUNT(*) FROM shops WHERE owner=? AND removed=0)<10',b.owner_id,name,mutation,t,shop.id,shop.owner,revision,b.owner_id),
  db(env,'DELETE FROM shop_coowners WHERE shop_id=? AND account_id=? AND '+guard,shop.id,b.owner_id,...args),
  db(env,'INSERT INTO moderation(id,actor,action,target,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),a.id,'shop.owner_changed',shop.id,t,...args),
  historyRecord(env,a,'Owner Changed',shop.id,shop.name,shop.draft,[change('Owner',shop.owner_name+' ('+shop.owner+')',name+' ('+b.owner_id+')')],t,guard,args)
 ]);
 check(r[0].meta.changes===1,'Shop changed or new owner has reached the shop limit.',409);
}
async function removeShop(env,a,b){
 requirePost(a);const s=await getShop(env,b.id,a.canManageOthers);check(s.owner===a.id||a.canManageOthers,'Only the owner or Shopping Council leadership may remove a shop.',403);check(int(b.revision,1,1e9)===s.revision,'Shop changed.',409);
 const t=now(),mutation=crypto.randomUUID(),guard='EXISTS(SELECT 1 FROM shops WHERE id=? AND mutation=? AND removed=1)',args=[s.id,mutation];
 const r=await env.SHOP_DB.batch([db(env,'UPDATE shops SET removed=1,revision=revision+1,updated=?,mutation=? WHERE id=? AND revision=? AND removed=0 AND (archived=0 OR ?=1)',t,mutation,s.id,s.revision,+a.canManageOthers),db(env,"UPDATE requests SET status='cancelled',updated=? WHERE shop_id=? AND status IN('open','accepted') AND "+guard,t,s.id,...args),db(env,"INSERT INTO moderation(id,actor,action,target,created) SELECT ?,?,?,?,? WHERE "+guard,crypto.randomUUID(),a.id,'shop.remove',s.id,t,...args),historyRecord(env,a,s.draft?'Draft Deleted':'Shop Deleted',s.id,s.name||'Untitled Shop',s.draft,[change('Shop Name',s.name,null)],t,guard,args)]);
 check(r[0].meta.changes===1,'Shop changed.',409)
}
async function createRequest(env,a,b){
 requirePost(a);const s=await getShop(env,b.shop_id);check(!s.draft,'Shop not found.',404);check(!await isOwner(env,s,a.id),'You cannot request items from your own shop.',403);
 const kind=option(b.kind,['restock','bulk','custom']);check(kind==='restock'||s.bulk||s.custom,'Custom / bulk orders are disabled.');
 let item=null,itemName;if(kind!=='custom'){item=await first(env,'SELECT * FROM items WHERE id=? AND shop_id=? AND removed=0',id(b.item_id),s.id);check(item,'Item not found.',404);check(kind!=='restock'||item.type!=='service','Services cannot be restocked.');check(kind!=='restock'||item.stock!=='out','This item is already reported out of stock.',409);itemName=item.name}else itemName=text(b.item_name,90,1);
 const quantity_unit=kind==='restock'||item?.type==='service'?1:qtyUnit(b.quantity_unit),quantity=kind==='restock'?0:qty(b.quantity,quantity_unit),note=kind==='restock'?'':text(b.note,600),offer=kind==='restock'?0:int(b.offer_price??0,0,100000),payment=kind==='restock'?'diamond':currency(b.currency_id),requestId=crypto.randomUUID(),t=now();
 // Limit duplicate restocks and order spam atomically at insertion. Ownership and visibility are rechecked.
 const sql="INSERT OR IGNORE INTO requests(id,shop_id,item_id,item_name,shop_name,requester,requester_name,kind,quantity,quantity_unit,note,currency_id,offer_price,status,created,updated) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,'open',?,? WHERE EXISTS(SELECT 1 FROM shops WHERE id=? AND owner<>? AND NOT EXISTS(SELECT 1 FROM shop_coowners WHERE shop_id=shops.id AND account_id=?) AND removed=0 AND draft=0 AND archived=0 AND (?='restock' OR bulk=1 OR custom=1) AND (?='restock' OR bulk=1 OR custom=1)) AND (? IS NULL OR EXISTS(SELECT 1 FROM items WHERE id=? AND shop_id=? AND removed=0 AND (?<>'restock' OR (type='item' AND stock<>'out')))) AND (SELECT COUNT(*) FROM requests WHERE requester=? AND created>?)<20 AND (SELECT COUNT(*) FROM requests WHERE requester=? AND shop_id=? AND status IN('open','accepted'))<10";
 const results=await env.SHOP_DB.batch([db(env,sql,requestId,s.id,item?.id||null,itemName,s.name,a.id,a.name,kind,quantity,quantity_unit,note,payment,offer,t,t,s.id,a.id,a.id,kind,kind,item?.id||null,item?.id||null,s.id,kind,a.id,t-86400000,a.id,s.id),
 db(env,"INSERT INTO deliveries(request_id,account_id,created,updated) SELECT ?,p.account_id,?,? FROM preferences p JOIN requests r ON r.id=? JOIN shops s ON s.id=r.shop_id WHERE ?=1 AND p.enabled=1 AND (p.account_id=s.owner OR EXISTS(SELECT 1 FROM shop_coowners co WHERE co.shop_id=s.id AND co.account_id=p.account_id))",requestId,t,t,requestId,+(env.DELIVERY_ENABLED==='true')),
 ...(kind==='restock'?[db(env,"INSERT INTO management_history(id,actor_id,actor_name,action,target_id,target_name,private_draft,changes,created) SELECT ?,?,?,'Out of Stock Reported',?,?,0,json_array(json_object('field',i.name||' · Stock','before',i.stock,'after','out')),? FROM items i WHERE i.id=? AND i.removed=0 AND EXISTS(SELECT 1 FROM requests WHERE id=?)",crypto.randomUUID(),a.id,a.name,s.id,s.name,t,item.id,requestId),db(env,"INSERT INTO shop_updates(id,shop_id,kind,summary,created) SELECT ?,?,'stock',?,? WHERE EXISTS(SELECT 1 FROM requests WHERE id=?) AND EXISTS(SELECT 1 FROM items WHERE id=? AND stock<>'out' AND removed=0)",crypto.randomUUID(),s.id,item.name+' reported out of stock.',t,requestId,item.id),db(env,"UPDATE shops SET revision=revision+1 WHERE id=? AND EXISTS(SELECT 1 FROM requests WHERE id=?) AND EXISTS(SELECT 1 FROM items WHERE id=? AND stock<>'out' AND removed=0)",s.id,requestId,item.id),db(env,"UPDATE items SET stock='out',out_since=? WHERE id=? AND shop_id=? AND removed=0 AND EXISTS(SELECT 1 FROM requests WHERE id=?)",t,item.id,s.id,requestId)]:[])]);
 check(results[0].meta.changes===1,'Item already reported, request already pending, shop changed, or request limit reached.',409)
}
async function restockItem(env,a,b){
 requirePost(a);const s=await getShop(env,b.shop_id);check(!s.draft,'Shop not found.',404);check(await isOwner(env,s,a.id),'Only a shop owner can confirm a restock.',403);const i=await first(env,"SELECT id,name,stock FROM items WHERE id=? AND shop_id=? AND type='item' AND removed=0",id(b.item_id),s.id);check(i,'Item not found.',404);const t=now();
 const guard="EXISTS(SELECT 1 FROM items i JOIN shops s ON s.id=i.shop_id WHERE i.id=? AND i.shop_id=? AND i.removed=0 AND i.type='item' AND s.removed=0 AND s.draft=0 AND s.archived=0 AND (s.owner=? OR EXISTS(SELECT 1 FROM shop_coowners co WHERE co.shop_id=s.id AND co.account_id=?)))";const args=[i.id,s.id,a.id,a.id];
 await env.SHOP_DB.batch([db(env,"INSERT INTO management_history(id,actor_id,actor_name,action,target_id,target_name,private_draft,changes,created) SELECT ?,?,?,'Restock Confirmed',?,?,0,json_array(json_object('field',i.name||' · Stock','before',i.stock,'after','in')),? FROM items i WHERE i.id=? AND i.stock<>'in' AND "+guard,crypto.randomUUID(),a.id,a.name,s.id,s.name,t,i.id,...args),db(env,"INSERT INTO shop_updates(id,shop_id,kind,summary,created) SELECT ?,?,'stock',?,? WHERE "+guard+" AND EXISTS(SELECT 1 FROM items WHERE id=? AND stock<>'in')",crypto.randomUUID(),s.id,i.name+' restocked by owner.',t,...args,i.id),db(env,"UPDATE shops SET revision=revision+1 WHERE id=? AND "+guard+" AND EXISTS(SELECT 1 FROM items WHERE id=? AND stock<>'in')",s.id,...args,i.id),db(env,"INSERT OR IGNORE INTO deliveries(request_id,account_id,created,updated,event) SELECT r.id,r.requester,?,?,'restocked' FROM requests r JOIN preferences p ON p.account_id=r.requester WHERE ?=1 AND p.restock_enabled=1 AND r.shop_id=? AND r.item_id=? AND r.kind='restock' AND r.status IN('open','accepted') AND "+guard,t,t,+(env.DELIVERY_ENABLED==='true'),s.id,i.id,...args),db(env,"UPDATE requests SET status='completed',updated=? WHERE shop_id=? AND item_id=? AND kind='restock' AND status IN('open','accepted') AND "+guard,t,s.id,i.id,...args),db(env,"UPDATE items SET stock='in',out_since=NULL WHERE id=? AND "+guard,i.id,...args)]);
}
async function requestStatus(env,a,b){
 requirePost(a);const rid=id(b.id),status=option(b.status,['accepted','completed','declined','cancelled']);
 const r=await first(env,'SELECT r.*,s.owner FROM requests r JOIN shops s ON s.id=r.shop_id WHERE r.id=? AND s.archived=0',rid);check(r,'Request not found.',404);
 const own=await isOwner(env,{id:r.shop_id,owner:r.owner},a.id),from=r.requester===a.id;check(own||from,'Request permission denied.',403);
 check(status==='cancelled'?from&&r.status==='open':own&&(['open','accepted'].includes(r.status))&&(status!=='accepted'||r.status==='open'&&r.kind!=='restock'),'Invalid status change.',409);
 if(r.kind==='restock'&&status==='completed'){await restockItem(env,a,{shop_id:r.shop_id,item_id:r.item_id});return}
 const rr=await run(env,`UPDATE requests SET status=?,updated=? WHERE id=? AND status=? AND EXISTS(SELECT 1 FROM shops WHERE id=requests.shop_id AND archived=0) AND (?='cancelled' AND requester=? OR ?<>'cancelled' AND EXISTS(SELECT 1 FROM shops s WHERE s.id=requests.shop_id AND s.removed=0 AND ${ownership()}))`,status,now(),rid,r.status,status,a.id,status,a.id,a.id);check(rr.meta.changes===1,'Request changed.',409)
}
const wantedName=w=>w.kind==='item'?itemNameFor(w.item_id):w.title;
function wantedSnapshot(w){
 return {'Requester':w.requester_name+' ('+w.requester+')','Listing Type':({item:'Item/Block',custom:'Custom Item',service:'Service'})[w.kind],'Name':wantedName(w),'Item / Icon':w.item_id,'Quantity':w.kind==='service'?null:qtyLabel(w.quantity,w.quantity_unit),'Offer':w.price===0?'Negotiable':w.price+' '+itemNameFor(w.currency_id),'Details':w.note};
}
async function wantedAction(env,a,b){
 requirePost(a);const t=now();
 if(b.action==='wanted.create'){
  const kind=option(b.kind??'item',['item','custom','service']),item=text(b.item_id,100,1);check(itemNameFor(item),'Select a Minecraft item or icon.');const title=kind!=='item'?text(b.title,90,1):'';
  const unit=kind==='service'?1:qtyUnit(b.quantity_unit),quantity=kind==='service'?1:qty(b.quantity,unit),price=int(b.price,0,100000),payment=currency(b.currency_id),note=text(b.note,600,kind==='service'?1:0);
  const key=crypto.randomUUID(),w={requester:a.id,requester_name:a.name,kind,item_id:item,title,quantity,quantity_unit:unit,price,currency_id:payment,note};
  const [r]=await env.SHOP_DB.batch([db(env,`INSERT INTO wanted_listings(id,requester,requester_name,item_id,kind,title,quantity,quantity_unit,price,currency_id,note,created,expires)
   SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM wanted_listings WHERE requester=? AND status='open' AND expires>?)<3
   AND (SELECT COUNT(*) FROM wanted_listings WHERE requester=? AND created>?)<5
   AND NOT EXISTS(SELECT 1 FROM wanted_listings WHERE requester=? AND kind=? AND ((kind='item' AND item_id=?) OR (kind IN('service','custom') AND lower(title)=lower(?))) AND status='open' AND expires>?)
   AND (SELECT COUNT(*) FROM wanted_listings WHERE status='open' AND expires>?)<300`,
   key,a.id,a.name,item,kind,title,quantity,unit,price,payment,note,t,t+7*86400000,a.id,t,a.id,t-86400000,a.id,kind,item,title,t,t),
   historyRecord(env,a,'Wanted Request Posted',key,wantedName(w),false,snapshotChanges(null,wantedSnapshot(w)),t,'EXISTS(SELECT 1 FROM wanted_listings WHERE id=?)',[key])]);
  if(r.meta.changes!==1){
   const recent=await first(env,'SELECT COUNT(*) AS n FROM wanted_listings WHERE requester=? AND created>?',a.id,t-86400000);
   check(recent.n<5,'You can post up to five requests in 24 hours. Try again later.',429);
   const active=await first(env,"SELECT COUNT(*) AS n FROM wanted_listings WHERE requester=? AND status='open' AND expires>?",a.id,t);
   check(active.n<3,'You can have up to three active requests at a time.',409);
   throw new Failure(409,'An active duplicate request exists or the community request limit has been reached.');
  }
 }else if(b.action==='wanted.close'||b.action==='wanted.moderate'){
  const moderate=b.action==='wanted.moderate';
  if(moderate)requireCouncil(a);
  const status=moderate?'cancelled':option(b.status,['fulfilled','cancelled']),reason=moderate?text(b.reason,300,1):null,key=id(b.id);
  const w=await first(env,"SELECT * FROM wanted_listings WHERE id=? AND status='open' AND expires>?",key,t);
  check(w&&(moderate||w.requester===a.id),'Only the requester or Shopping Council can close an active listing.',409);
  const changes=[change('Status','Open',moderate?'Removed by Council':status==='fulfilled'?'Fulfilled':'Cancelled'),...snapshotChanges(null,wantedSnapshot(w))];
  if(moderate)changes.push(change('Moderation Reason',null,reason));
  const guard="EXISTS(SELECT 1 FROM wanted_listings WHERE id=? AND status='open' AND expires>? AND (?=1 OR requester=?))",args=[key,t,+moderate,a.id];
  const result=await env.SHOP_DB.batch([
   historyRecord(env,a,moderate?'Wanted Request Removed':status==='fulfilled'?'Wanted Request Fulfilled':'Wanted Request Cancelled',key,wantedName(w),false,changes,t,guard,args),
   db(env,"UPDATE wanted_listings SET status=?,moderated=? WHERE id=? AND status='open' AND expires>? AND (?=1 OR requester=?)",status,+moderate,...args)
  ]);
  check(result[1].meta.changes===1,'The request is no longer active.',409);
 }else if(b.action==='wanted.offer'){
  check(typeof b.enabled==='boolean','Invalid setting.');
  const key=id(b.id),listing=await first(env,"SELECT * FROM wanted_listings WHERE id=? AND status='open' AND expires>?",key,t);
  check(listing&&listing.requester!==a.id,'Choose another player’s active request.',409);
  const active="EXISTS(SELECT 1 FROM wanted_listings WHERE id=? AND requester<>? AND status='open' AND expires>?)";
  const changes=[change('Offer',b.enabled?'Not Offered':'Offered',b.enabled?'Offered':'Withdrawn'),change('Requester',null,listing.requester_name+' ('+listing.requester+')')];
  if(!b.enabled){
   const guard=active+' AND EXISTS(SELECT 1 FROM wanted_offers WHERE listing_id=? AND account_id=?)',args=[key,a.id,t,key,a.id];
   await env.SHOP_DB.batch([historyRecord(env,a,'Wanted Offer Withdrawn',key,wantedName(listing),false,changes,t,guard,args),db(env,'DELETE FROM wanted_offers WHERE listing_id=? AND account_id=? AND '+active,key,a.id,key,a.id,t)]);
   return;
  }
  const guard=active+` AND (SELECT COUNT(*) FROM wanted_offers WHERE listing_id=?)<20
   AND (SELECT COUNT(*) FROM wanted_offers o JOIN wanted_listings w ON w.id=o.listing_id WHERE o.account_id=? AND w.status='open' AND w.expires>?)<10
   AND NOT EXISTS(SELECT 1 FROM wanted_offers WHERE listing_id=? AND account_id=?)`,args=[key,a.id,t,key,a.id,t,key,a.id];
  const result=await env.SHOP_DB.batch([historyRecord(env,a,'Wanted Offer Made',key,wantedName(listing),false,changes,t,guard,args),db(env,'INSERT INTO wanted_offers(listing_id,account_id,account_name,created) SELECT ?,?,?,? WHERE '+guard,key,a.id,a.name,t,...args)]);
  check(result[1].meta.changes===1,'Already offered or active offer limit reached.',409);
 }else throw new Failure(400,'Unknown action.');
}
// An enquiry is private correspondence, never a broadcast or a notification job.
async function enquiryAction(env,a,b){
 requirePost(a);const t=now(),key=b.id===undefined?crypto.randomUUID():id(b.id),mutation=crypto.randomUUID();
 if(b.action==='enquiry.create'){
  const subject=option(b.subject,Object.keys(enquirySubjects)),message=text(b.message,2000,1);
  const guard='EXISTS(SELECT 1 FROM council_enquiries WHERE id=? AND mutation=?)',args=[key,mutation];
  const result=await env.SHOP_DB.batch([
   db(env,'INSERT INTO council_enquiries(id,sender_id,sender_name,subject,message,created,updated,mutation) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM council_enquiries WHERE sender_id=? AND created>?)<5',key,a.id,a.name,subject,message,t,t,mutation,a.id,t-86400000),
   historyRecord(env,a,'Council Enquiry Submitted',key,enquirySubjects[subject],false,[change('Status',null,'new')],t,guard,args)
  ]);
  check(result[0].meta.changes===1,'You can send up to five enquiries in 24 hours. Try again later.',429);return;
 }
 requireCouncil(a);
 const revision=int(b.revision,1,1e9),status=option(b.status,['new','in_progress','resolved']);
 const previous=await first(env,'SELECT * FROM council_enquiries WHERE id=?',key);check(previous,'Enquiry not found.',404);
 check(previous.revision===revision,'Enquiry changed. Refresh and try again.',409);
 const reply=b.reply===undefined?previous.reply:text(b.reply,2000),changed=reply!==previous.reply;
 if(!changed&&status===previous.status)return;
 const guard='EXISTS(SELECT 1 FROM council_enquiries WHERE id=? AND mutation=?)',args=[key,mutation],changes=[];
 if(status!==previous.status)changes.push(change('Status',previous.status,status));
 // Record that a reply was changed without duplicating private message text into the general audit.
 if(changed)changes.push(change('Reply',previous.reply?'Existing reply':null,reply?'Reply updated':'Reply removed'));
 const result=await env.SHOP_DB.batch([
  db(env,'UPDATE council_enquiries SET status=?,reply=?,reply_author_id=?,reply_author_name=?,replied=?,updated=?,revision=revision+1,mutation=? WHERE id=? AND revision=?',status,reply,changed?(reply?a.id:null):previous.reply_author_id,changed?(reply?a.name:null):previous.reply_author_name,changed?(reply?t:null):previous.replied,t,mutation,key,revision),
  historyRecord(env,a,'Council Enquiry Updated',key,enquirySubjects[previous.subject],false,changes,t,guard,args)
 ]);
 check(result[0].meta.changes===1,'Enquiry changed. Refresh and try again.',409);
}
// Council writes are authenticated and use mutation guards for atomic audit entries.
async function councilAction(env,a,b){
 requireCouncil(a);
 const t=now(),mutation=crypto.randomUUID();
 const audit=(action,target,guard,args)=>db(env,'INSERT INTO moderation(id,actor,action,target,created) SELECT ?,?,?,?,? WHERE '+guard,crypto.randomUUID(),a.id,action,target,t,...args);
 if(b.action==='council.rules.save'){
  const body=text(b.body,32000),rev=int(b.revision,0,1e9),previous=await first(env,'SELECT body FROM shopping_rules WHERE id=1');
  const guard='EXISTS(SELECT 1 FROM shopping_rules WHERE id=1 AND mutation=?)',args=[mutation];
  const result=await env.SHOP_DB.batch([db(env,'UPDATE shopping_rules SET body=?,revision=revision+1,updated=?,author_name=?,mutation=? WHERE id=1 AND revision=?',body,t,a.name,mutation,rev),audit('council.rules_saved','shopping_rules',guard,args),historyRecord(env,a,'Rules Updated','shopping_rules','Shopping Rules',false,[change('Rules',previous?.body||'',body)],t,guard,args)]);
  check(result[0].meta.changes===1,'Shopping rules changed. Refresh and try again.',409);return;
 }
 if(b.action==='council.announcement.save'||b.action==='council.announcement.remove'){
  const key=b.id?id(b.id):crypto.randomUUID(),guard='EXISTS(SELECT 1 FROM shopping_announcements WHERE id=? AND mutation=?)',args=[key,mutation];
  let operation,activity;const previous=b.id?await first(env,'SELECT title,body FROM shopping_announcements WHERE id=?',key):null;let next=null;
  if(b.action==='council.announcement.remove'){
   check(b.id,'Announcement ID required.');
   operation=db(env,'UPDATE shopping_announcements SET removed=1,revision=revision+1,updated=?,mutation=? WHERE id=? AND revision=? AND removed=0',t,mutation,key,int(b.revision,1,1e9));activity='council.announcement_removed';
  }else{
   const title=text(b.title,120,1),body=text(b.body,5000,1);next={title,body};
   if(b.id){operation=db(env,'UPDATE shopping_announcements SET title=?,body=?,updated=?,author_name=?,revision=revision+1,mutation=? WHERE id=? AND revision=? AND removed=0',title,body,t,a.name,mutation,key,int(b.revision,1,1e9));activity='council.announcement_edited'}
   else{operation=db(env,'INSERT INTO shopping_announcements(id,title,body,author_name,created,updated,mutation) VALUES(?,?,?,?,?,?,?)',key,title,body,a.name,t,t,mutation);activity='council.announcement_created'}
  }
  const result=await env.SHOP_DB.batch([operation,audit(activity,key,guard,args),historyRecord(env,a,next?(previous?'Announcement Edited':'Announcement Published'):'Announcement Deleted',key,next?.title||previous?.title||'Announcement',false,[change('Title',previous?.title??null,next?.title??null),change('Announcement',previous?.body??null,next?.body??null)],t,guard,args)]);
  check(result[0].meta.changes===1,'Announcement changed. Refresh and try again.',409);return;
 }
 if(b.action==='council.shop.archive'){
  const shop=await getShop(env,b.shop_id,true),archived=bool(b.archived),rev=int(b.revision,0,1e9);
  check(!shop.draft,'Only published shops can be archived.',409);
  check(shop.archived_revision===rev,'Shop archive status changed. Refresh and try again.',409);
  if(shop.archived===archived)return;
  const guard='EXISTS(SELECT 1 FROM shops WHERE id=? AND archived_mutation=? AND removed=0 AND draft=0)',args=[shop.id,mutation];
  const statements=[
   db(env,'UPDATE shops SET archived=?,archived_updated=?,archived_revision=archived_revision+1,archived_mutation=? WHERE id=? AND archived_revision=? AND removed=0 AND draft=0',archived,t,mutation,shop.id,rev),
   audit(archived?'council.shop_archived':'council.shop_unarchived',shop.id,guard,args),historyRecord(env,a,archived?'Shop Archived':'Shop Restored',shop.id,shop.name,false,[change('Archived',!!shop.archived,!!archived)],t,guard,args)
  ];
  // Do not replay pre-archive pending notifications if the shop is later restored.
  if(archived){
   statements.push(db(env,"UPDATE deliveries SET status='failed',updated=? WHERE status='pending' AND request_id IN(SELECT id FROM requests WHERE shop_id=?) AND "+guard,t,shop.id,...args));
   statements.push(db(env,"UPDATE council_deliveries SET status='failed',updated=? WHERE status='pending' AND shop_id=? AND "+guard,t,shop.id,...args));
  }
  const result=await env.SHOP_DB.batch(statements);check(result[0].meta.changes===1,'Shop archive status changed. Refresh and try again.',409);return;
 }
 if(b.action==='council.shop.inactive'){
  const shop=await getShop(env,b.shop_id,true),inactive=bool(b.inactive),rev=int(b.revision,0,1e9);
  check(!shop.draft,'Only published shops can be marked inactive.',409);
  check(shop.inactive_revision===rev,'Shop status changed. Refresh and try again.',409);
  if(shop.inactive===inactive)return;
  const guard='EXISTS(SELECT 1 FROM shops WHERE id=? AND inactive_mutation=? AND removed=0 AND draft=0)',args=[shop.id,mutation];
  const statements=[
   db(env,'UPDATE shops SET inactive=?,inactive_updated=?,inactive_revision=inactive_revision+1,inactive_mutation=? WHERE id=? AND inactive_revision=? AND removed=0 AND draft=0',inactive,t,mutation,shop.id,rev),
   audit(inactive?'council.shop_inactive':'council.shop_active',shop.id,guard,args),historyRecord(env,a,inactive?'Shop Marked Inactive':'Shop Marked Active',shop.id,shop.name,false,[change('Inactive',!!shop.inactive,!!inactive)],t,guard,args)
  ];
  // Never queue notifications in preview mode. The badge changes no listed item, stock, date or request.
  if(inactive&&!shop.archived&&env.DELIVERY_ENABLED==='true')statements.push(db(env,'INSERT OR IGNORE INTO council_deliveries(shop_id,status_revision,account_id,created,updated) SELECT s.id,s.inactive_revision,p.account_id,?,? FROM shops s JOIN preferences p ON p.enabled=1 AND (p.account_id=s.owner OR EXISTS(SELECT 1 FROM shop_coowners co WHERE co.shop_id=s.id AND co.account_id=p.account_id)) WHERE s.id=? AND s.inactive_mutation=? AND s.inactive=1 AND s.removed=0 AND s.draft=0 AND s.archived=0',t,t,shop.id,mutation));
  const result=await env.SHOP_DB.batch(statements);check(result[0].meta.changes===1,'Shop status changed. Refresh and try again.',409);return;
 }
 throw new Failure(400,'Unknown action.');
}
async function action(request,env,a){
 const raw=await request.text();check(raw.length<=196608,'Request too large.',413);let b;try{b=JSON.parse(raw)}catch{throw new Failure(400,'Invalid JSON.')}check(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request.');
 switch(b.action){
  case 'enquiry.create':case 'enquiry.update':await enquiryAction(env,a,b);break;
 case 'council.rules.save':case 'council.announcement.save':case 'council.announcement.remove':case 'council.shop.inactive':case 'council.shop.archive':await councilAction(env,a,b);break;
 case 'wanted.create':case 'wanted.close':case 'wanted.offer':case 'wanted.moderate':await wantedAction(env,a,b);break;
 case 'shop.save':await saveShop(env,a,b);break;
 case 'shop.transfer':await transferShop(env,a,b);break;
 case 'shop.remove':await removeShop(env,a,b);break;
 case 'request.create':await createRequest(env,a,b);break;
 case 'item.restock':await restockItem(env,a,b);break;
 case 'request.status':await requestStatus(env,a,b);break;
 case 'preference':{
  requireAccount(a);const target=option(b.target??'shop-updates',['shop-updates','restock-updates','all']),enabled=bool(b.enabled),t=now();
  if(enabled)requirePost(a); // Opt-outs remain available to any authenticated account.
  const statements=[];
  if(target==='all'){check(!enabled,'All notifications can only be turned off.');statements.push(db(env,'INSERT INTO preferences(account_id,enabled,restock_enabled,updated) VALUES(?,0,0,?) ON CONFLICT(account_id) DO UPDATE SET enabled=0,restock_enabled=0,updated=excluded.updated',a.id,t))}
  else {const column=target==='shop-updates'?'enabled':'restock_enabled';statements.push(db(env,'INSERT INTO preferences(account_id,enabled,restock_enabled,updated) VALUES(?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET '+column+'=excluded.'+column+',updated=excluded.updated',a.id,target==='shop-updates'?enabled:0,target==='restock-updates'?enabled:0,t))}
  // Opting back in must not revive alerts that were queued before opting out.
  // Mark in-flight claimed jobs as failed too; the sender checks status just before DM.
  if(!enabled){
   if(target==='all'||target==='shop-updates'){
    statements.push(db(env,"UPDATE deliveries SET status='failed',updated=? WHERE account_id=? AND event='incoming' AND status IN('pending','claimed')",t,a.id));
    statements.push(db(env,"UPDATE council_deliveries SET status='failed',updated=? WHERE account_id=? AND status IN('pending','claimed')",t,a.id));
   }
   if(target==='all'||target==='restock-updates')statements.push(db(env,"UPDATE deliveries SET status='failed',updated=? WHERE account_id=? AND event='restocked' AND status IN('pending','claimed')",t,a.id));
  }
  await env.SHOP_DB.batch(statements);
  break;
 }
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
 // Do not backfill old requests. Each event has its own at-most-once delivery.
 const eligible="s.removed=0 AND s.draft=0 AND s.archived=0 AND ((d.event='incoming' AND p.enabled=1 AND r.status='open' AND (s.owner=d.account_id OR EXISTS(SELECT 1 FROM shop_coowners co WHERE co.shop_id=s.id AND co.account_id=d.account_id))) OR (d.event='restocked' AND p.restock_enabled=1 AND r.kind='restock' AND r.status='completed' AND r.requester=d.account_id))";
 const joins=" FROM deliveries d JOIN requests r ON r.id=d.request_id JOIN shops s ON s.id=r.shop_id JOIN preferences p ON p.account_id=d.account_id ";
 const jobs=await all(env,"SELECT d.request_id,d.account_id,d.event,r.kind,r.item_name,r.shop_name,r.quantity,r.quantity_unit"+joins+"WHERE d.status='pending' AND d.created>? AND "+eligible+" ORDER BY d.created LIMIT 8",now()-86400000);
 const councilJoins=" FROM council_deliveries d JOIN shops s ON s.id=d.shop_id JOIN preferences p ON p.account_id=d.account_id ";
 const councilEligible="s.removed=0 AND s.draft=0 AND s.archived=0 AND s.inactive=1 AND s.inactive_revision=d.status_revision AND p.enabled=1 AND (s.owner=d.account_id OR EXISTS(SELECT 1 FROM shop_coowners co WHERE co.shop_id=s.id AND co.account_id=d.account_id))";
 const councilJobs=await all(env,"SELECT d.shop_id,d.status_revision,d.account_id,s.name"+councilJoins+"WHERE d.status='pending' AND d.created>? AND "+councilEligible+" ORDER BY d.created LIMIT 8",now()-86400000);
 const roles=jobs.length||councilJobs.length?await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles'):[];
 for(const j of jobs){
  const claimed=await run(env,"UPDATE deliveries SET status='claimed',updated=? WHERE request_id=? AND account_id=? AND event=? AND status='pending' AND EXISTS(SELECT 1 FROM preferences WHERE account_id=? AND CASE WHEN deliveries.event='restocked' THEN restock_enabled ELSE enabled END=1)",now(),j.request_id,j.account_id,j.event,j.account_id);if(claimed.meta.changes!==1)continue;
  let outcome='failed';
  try{
   const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+j.account_id);if(member.user?.id!==j.account_id||!await eligibleMember(env,member,roles))throw Error('Ineligible member');
   const current=()=>first(env,"SELECT 1 AS ok"+joins+"WHERE d.request_id=? AND d.account_id=? AND d.event=? AND d.status='claimed' AND "+eligible,j.request_id,j.account_id,j.event);
   if(!await current())throw Error('No longer eligible');
   const dm=await discord(env,'/users/@me/channels',{recipient_id:j.account_id});if(dm.type!==1||!snow.test(dm.id)||dm.recipients?.length!==1||dm.recipients[0]?.id!==j.account_id)throw Error('Wrong recipient');
   if(!await current())throw Error('No longer eligible');
   const category=j.event==='restocked'?'restock-completed':j.kind==='restock'?'restock-report':'order-request';
   const content=await marketplaceMessage(env,category,{shop:j.shop_name,item:j.item_name,quantity:qtyLabel(j.quantity,j.quantity_unit)});
   if(!await current())throw Error('No longer eligible');
   await discord(env,'/channels/'+dm.id+'/messages',{content,allowed_mentions:{parse:[]},nonce:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(j.request_id+':'+j.account_id+':'+j.event))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,24),enforce_nonce:true});outcome='sent'
  }catch{}
  await run(env,"UPDATE deliveries SET status=?,updated=? WHERE request_id=? AND account_id=? AND event=? AND status='claimed'",outcome,now(),j.request_id,j.account_id,j.event)
 }
 for(const j of councilJobs){
  const claimed=await run(env,"UPDATE council_deliveries SET status='claimed',updated=? WHERE shop_id=? AND status_revision=? AND account_id=? AND status='pending' AND EXISTS(SELECT 1 FROM preferences WHERE account_id=? AND enabled=1)",now(),j.shop_id,j.status_revision,j.account_id,j.account_id);if(claimed.meta.changes!==1)continue;
  let outcome='failed';
  try{
   const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+j.account_id);if(member.user?.id!==j.account_id||!await eligibleMember(env,member,roles))throw Error('Ineligible member');
   const current=()=>first(env,"SELECT 1 AS ok"+councilJoins+"WHERE d.shop_id=? AND d.status_revision=? AND d.account_id=? AND d.status='claimed' AND "+councilEligible,j.shop_id,j.status_revision,j.account_id);
   if(!await current())throw Error('No longer eligible');
   const dm=await discord(env,'/users/@me/channels',{recipient_id:j.account_id});if(dm.type!==1||!snow.test(dm.id)||dm.recipients?.length!==1||dm.recipients[0]?.id!==j.account_id||!await current())throw Error('Wrong recipient or no longer eligible');
   const content=await marketplaceMessage(env,'shop-inactive',{shop:j.name});
   if(!await current())throw Error('No longer eligible');
   await discord(env,'/channels/'+dm.id+'/messages',{content,allowed_mentions:{parse:[]},nonce:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('inactive:'+j.shop_id+':'+j.status_revision+':'+j.account_id))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,24),enforce_nonce:true});outcome='sent'
  }catch{}
  await run(env,"UPDATE council_deliveries SET status=?,updated=? WHERE shop_id=? AND status_revision=? AND account_id=? AND status='claimed'",outcome,now(),j.shop_id,j.status_revision,j.account_id)
 }
}
async function uploadPhoto(request,env,a){
 requirePost(a);check(env.SHOP_IMAGES,'Photo storage not configured.',503);check(request.headers.get('Content-Type')==='image/webp','WebP required.',415);
 check(Number(request.headers.get('Content-Length')||0)<=160000,'Photo too large.',413);
 const buffer=await request.arrayBuffer(),b=new Uint8Array(buffer);
 check(b.length>=30&&b.length<=160000&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP'&&new DataView(buffer).getUint32(4,true)===b.length-8,'Invalid WebP photo.');
 const t=now(),k=crypto.randomUUID();
 const r=await run(env,'INSERT INTO shop_photos(id,uploader,created) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM shop_photos WHERE uploader=? AND created>?)<24',k,a.id,t,a.id,t-86400000);check(r.meta.changes===1,'Daily photo upload limit reached.',429);
 await env.SHOP_IMAGES.put('shops/'+k,buffer,{httpMetadata:{contentType:'image/webp'}});return json({key:k});
}
async function getPhoto(env,request,k){
 id(k);check(env.SHOP_IMAGES,'Photo storage not configured.',503);
 const visible=await first(env,'SELECT 1 AS ok FROM shops s,json_each(s.photos) p WHERE s.removed=0 AND s.draft=0 AND s.archived=0 AND p.value=? LIMIT 1',k);
 if(!visible){
  const a=await session(request,env);
  const archived=await first(env,'SELECT 1 AS ok FROM shops s,json_each(s.photos) p WHERE s.removed=0 AND s.archived=1 AND p.value=? LIMIT 1',k);
  if(archived){check(a?.canPost&&a.canManage,'Photo not found.',404)}
  else{
   const p=await first(env,'SELECT uploader FROM shop_photos WHERE id=?',k);
   const privateShop=a?.canPost&&await first(env,`SELECT 1 AS ok FROM shops s,json_each(s.photos) p WHERE s.removed=0 AND s.archived=0 AND s.draft=1 AND p.value=? AND (?=1 OR ${ownership()}) LIMIT 1`,k,+a.canManageOthers,a.id,a.id);
   const attachedDraft=await first(env,'SELECT 1 AS ok FROM shops s,json_each(s.photos) p WHERE s.removed=0 AND s.archived=0 AND s.draft=1 AND p.value=? LIMIT 1',k);
   check(privateShop||!attachedDraft&&a?.canPost&&p&&p.uploader===a.id,'Photo not found.',404)
  }
 }
 const o=await env.SHOP_IMAGES.get('shops/'+k);check(o,'Photo not found.',404);
 // Archive is a visibility change; avoid letting a shared cache serve previously public images.
 return new Response(o.body,{headers:{...headers,'Content-Type':'image/webp','Cache-Control':'private,no-store','Cross-Origin-Resource-Policy':'cross-origin'}})
}

// Community recognition uses the JMC Eastern calendar, not Discord messages.
const communityMonth=t=>{const parts=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',timeZone:'America/New_York'}).formatToParts(t);return parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value};
const validMonth=m=>{check(typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m),'Invalid month.');return m};
async function vouchMember(env,memberId){
 check(typeof memberId==='string'&&snow.test(memberId),'Choose a valid member.');
 check(env.JMC_REMINDER_BOT_TOKEN&&snow.test(env.JMC_REMINDER_GUILD_ID||''),'Member verification not configured.',503);
 const prefix='/guilds/'+env.JMC_REMINDER_GUILD_ID;
 const [member,roles]=await Promise.all([discord(env,prefix+'/members/'+memberId),discord(env,prefix+'/roles')]);
 check(member.user?.id===memberId&&await eligibleMember(env,member,roles),'Choose an active Whitelisted JMC member.',403);
 return String(member.nick||member.user.global_name||member.user.username||'Member').slice(0,100);
}
async function communityVouchesRoute(request,env,a,route,url){
 requirePost(a);
 const current=communityMonth(now());
 if(request.method==='GET'&&route==='vouches/mine'){
  const row=await first(env,'SELECT month,nominee_name,reason,created FROM community_vouches WHERE month=? AND voter_id=?',current,a.id);
  return json({month:current,vouch:row});
 }
 if(request.method==='GET'&&route==='vouches/inbox'){
  check(a.isStaff,'Staff access required.',403);
  const month=validMonth(url.searchParams.get('month')||current);
  check(month<=current,'Invalid month.');
  const months=await all(env,'SELECT DISTINCT month FROM community_vouches ORDER BY month DESC');
  const vouches=await all(env,'SELECT nominee_id,nominee_name,voter_name,reason,created FROM community_vouches WHERE month=? ORDER BY created DESC,voter_id',month);
  const result=await first(env,'SELECT first_id,second_id,first_name,second_name,reviewer_name,created FROM community_vouch_results WHERE month=?',month);
  return json({month,current,months:[...new Set([current,...months.map(x=>x.month)])],vouches,result});
 }
 check(request.method==='POST','Not found.',404);
 check(request.headers.get('Origin')===SITE,'Forbidden origin.',403);
 check(request.headers.get('Content-Type')?.split(';')[0]==='application/json','JSON required.',415);
 check(Number(request.headers.get('Content-Length')||0)<=5000,'Request too large.',413);
 const raw=await request.text();check(raw.length<=5000,'Request too large.',413);
 let b;try{b=JSON.parse(raw)}catch{throw new Failure(400,'Invalid JSON.')}
 check(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request.');
 const month=validMonth(b.month);
 if(route==='vouches/submit'){
  check(month===current,'This month has ended. Reopen the form.',409);
  check(typeof b.nominee==='string'&&snow.test(b.nominee)&&b.nominee!==a.id,'Choose another JMC member.');
  const reason=text(b.reason,1000,10);
  check(!await first(env,'SELECT 1 AS ok FROM community_vouches WHERE month=? AND voter_id=?',month,a.id),'You have already vouched this month.',409);
  const name=await vouchMember(env,b.nominee);
  check(communityMonth(now())===month,'This month has ended. Reopen the form.',409);
  const changed=await run(env,'INSERT OR IGNORE INTO community_vouches(month,voter_id,voter_name,nominee_id,nominee_name,reason,created) VALUES(?,?,?,?,?,?,?)',month,a.id,a.name,b.nominee,name,reason,now());
  check(changed.meta.changes===1,'You have already vouched this month.',409);
  return json({submitted:true},201);
 }
 if(route==='vouches/finalize'){
  check(a.isStaff,'Staff access required.',403);
  check(month<current,'Selections open after the month ends.',409);
  check(Array.isArray(b.nominees)&&b.nominees.length===2&&new Set(b.nominees).size===2&&b.nominees.every(x=>typeof x==='string'&&snow.test(x)),'Choose two different nominees.');
  const [one,two]=b.nominees;
  check(!b.nominees.includes(a.id),'A different staff member must review a selection that includes you.',403);
  check(!await first(env,'SELECT 1 AS ok FROM community_vouch_results WHERE month=?',month),'This month has already been finalized.',409);
  const nominated=await all(env,'SELECT DISTINCT nominee_id FROM community_vouches WHERE month=? AND nominee_id IN (?,?)',month,one,two);
  check(nominated.length===2,'Select two nominated members.');
  const [firstName,secondName]=await Promise.all([vouchMember(env,one),vouchMember(env,two)]);
  const changed=await run(env,'INSERT OR IGNORE INTO community_vouch_results(month,first_id,second_id,first_name,second_name,reviewer_id,reviewer_name,created) VALUES(?,?,?,?,?,?,?,?)',month,one,two,firstName,secondName,a.id,a.name,now());
  check(changed.meta.changes===1,'This month has already been finalized.',409);
  return json({finalized:true});
 }
 throw new Failure(404,'Not found.');
}

const applicationKinds=['staff','guide','event-team'];
const eventContactSubjects=['application','event_idea','event_question','competition','concern','other'];
const applicationAccess=a=>({canApply:!!a?.canPost,staffAdmin:!!a?.isStaff,eventTeamAdmin:!!a?.canManageEventApplications,eventContactEnabled:true});
const applicationQueue=(a,kind)=>kind==='event-team'?!!a?.canManageEventApplications:!!a?.isStaff;
const applicationColumns='id,kind,subject,applicant_name,message,availability,status,created,updated,reviewer_name,reply,revision';
async function applicationsRoute(request,env,a,route,url){
 const access=applicationAccess(a);
 if(request.method==='GET'&&route==='applications/access'){
  // Counts contain no application text or applicant data, and only the caller's authorized queues.
  const kinds=applicationKinds.filter(kind=>applicationQueue(a,kind));
  const counts=Object.fromEntries(kinds.map(kind=>[kind,0]));
  if(kinds.length){
   const rows=await all(env,"SELECT kind,COUNT(*) AS n FROM community_applications WHERE status IN ('new','in_review') AND kind IN ("+kinds.map(()=>"?").join(",")+") GROUP BY kind",...kinds);
   for(const row of rows)if(Object.hasOwn(counts,row.kind))counts[row.kind]=Number(row.n);
  }
  return json({...access,counts});
 }
 requireAccount(a);
 if(request.method==='GET'&&route==='applications/mine'){
  requirePost(a);
  const rows=await all(env,'SELECT '+applicationColumns+' FROM community_applications WHERE applicant_id=? ORDER BY created DESC LIMIT 50',a.id);
  return json({applications:rows});
 }
 if(request.method==='GET'&&route==='applications/inbox'){
  const kind=option(url.searchParams.get('kind'),applicationKinds);
  check(applicationQueue(a,kind),'Not authorized to view this application queue.',403);
  const status=option(url.searchParams.get('status')||'open',['open','closed']);
  const before=url.searchParams.has('before')?int(Number(url.searchParams.get('before')),1,Number.MAX_SAFE_INTEGER):Number.MAX_SAFE_INTEGER;
  const beforeId=url.searchParams.has('beforeId')?id(url.searchParams.get('beforeId')):'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const rows=await all(env,'SELECT '+applicationColumns+' FROM community_applications WHERE kind=? AND (created<? OR (created=? AND id<?)) AND '+(status==='open'?"status<>'closed'":"status='closed'")+' ORDER BY created DESC,id DESC LIMIT 51',kind,before,before,beforeId);
  return json({applications:rows.slice(0,50),next:rows.length>50?{before:rows[49].created,beforeId:rows[49].id}:null});
 }
 if(request.method==='POST'){
  check(request.headers.get('Origin')===SITE,'Forbidden origin.',403);
  check(request.headers.get('Content-Type')?.split(';')[0]==='application/json','JSON required.',415);
  check(Number(request.headers.get('Content-Length')||0)<=16000,'Request too large.',413);
  const raw=await request.text();check(raw.length<=16000,'Request too large.',413);
  let b;try{b=JSON.parse(raw)}catch{throw new Failure(400,'Invalid JSON.')}
  check(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request.');
  const kind=option(b.kind,applicationKinds),t=now();
  if(route==='applications/submit'){
   requirePost(a);const subject=kind==='event-team'?option(b.subject??'application',eventContactSubjects):'application';
   check(kind==='event-team'||b.subject===undefined||b.subject==='application','Invalid subject.');
   const message=text(b.message,2000,20),key=crypto.randomUUID();
   const result=await run(env,"INSERT OR IGNORE INTO community_applications(id,kind,subject,applicant_id,applicant_name,message,created,updated) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM community_applications WHERE applicant_id=? AND created>?)<3",key,kind,subject,a.id,a.name,message,t,t,a.id,t-86400000);
   if(!result.meta.changes){
    const existing=await first(env,"SELECT 1 AS ok FROM community_applications WHERE applicant_id=? AND kind=? AND subject=? AND status<>'closed'",a.id,kind,subject);
    check(!existing,kind==='event-team'?'You already have an open message with this subject.':'You already have an open application for this team.',409);
    throw new Failure(429,'Daily submission limit reached. Try again later.');
   }
   return json({id:key,status:'new'},201);
  }
  if(route==='applications/review'){
   check(applicationQueue(a,kind),'Not authorized to review this application queue.',403);
   const key=id(b.id),revision=int(b.revision,1,1e9),status=option(b.status,['new','in_review','closed']),reply=text(b.reply,2000);
   const previous=await first(env,'SELECT id,applicant_id,status,reply,revision FROM community_applications WHERE id=? AND kind=?',key,kind);
   check(previous,'Application not found.',404);
   check(previous.applicant_id!==a.id,'You cannot review your own application.',403);
   check(previous.revision===revision,'Application changed. Refresh and try again.',409);
   if(previous.status===status&&previous.reply===reply)return json({updated:false});
   const changed=await run(env,'UPDATE community_applications SET status=?,reply=?,reviewer_id=?,reviewer_name=?,updated=?,revision=revision+1 WHERE id=? AND kind=? AND revision=?',status,reply,a.id,a.name,t,key,kind,revision);
   check(changed.meta.changes===1,'Application changed. Refresh and try again.',409);
   return json({updated:true});
  }
 }
 throw new Failure(404,'Not found.');
}

// Owner-only template management. This route cannot queue or send a Discord message.
async function notificationTemplatesRoute(request,env,a){
 requirePost(a);check(a.id===OWNER&&a.canManageOthers&&a.isStaff,'Notification management is owner-only.',403);
 if(request.method==='GET')return json(await marketplaceNotificationAdmin(env));
 check(request.method==='POST','Not found.',404);
 check(request.headers.get('Origin')===SITE,'Forbidden origin.',403);
 check(request.headers.get('Content-Type')?.split(';')[0]==='application/json','JSON required.',415);
 check(Number(request.headers.get('Content-Length')||0)<=5000,'Request too large.',413);
 const raw=await request.text();check(raw.length<=5000,'Request too large.',413);
 let b;try{b=JSON.parse(raw)}catch{throw new Failure(400,'Invalid JSON.')}
 check(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request.');
 const action=option(b.action,['save','preview']),category=text(b.category,40,1),body=text(b.body,1000,1);
 if(action==='preview'){const preview=marketplacePreview(category,body);check(preview,'Use only the displayed placeholders and keep the message within its length limit.');return json({preview,sent:false})}
 const saved=await saveMarketplaceTemplate(env,category,body,b.revision,a.id);
 check(saved!==null,'Use valid placeholders, message length and revision.');
 check(saved,'Template changed. Refresh and try again.',409);
 return json(await marketplaceNotificationAdmin(env))
}
export default {
 async fetch(request,env){
  try{const url=new URL(request.url);check(url.hostname===HOST&&url.pathname.startsWith(PREFIX),'Not found.',404);const route=url.pathname.slice(PREFIX.length),origin=request.headers.get('Origin');check(!origin||origin===SITE,'Forbidden origin.',403);
   if(request.method==='OPTIONS'){check(origin===SITE,'Forbidden origin.',403);return new Response(null,{status:204,headers})}
   if(request.method==='GET'&&route.startsWith('photo/'))return await getPhoto(env,request,route.slice(6));
   if(request.method==='POST'&&route==='photo'){check(origin===SITE,'Forbidden origin.',403);return await uploadPhoto(request,env,await session(request,env))}
   if(route==='notification-templates')return await notificationTemplatesRoute(request,env,await session(request,env));
   if(route.startsWith('vouches/'))return await communityVouchesRoute(request,env,await session(request,env),route,url);
   if(route.startsWith('applications/'))return await applicationsRoute(request,env,await session(request,env),route,url);
   if(request.method==='GET'&&route==='state')return json(await state(env,await session(request,env)));
   if(request.method==='GET'&&route==='out-of-stock')return await outOfStockPage(env,await session(request,env),url);
   if(request.method==='GET'&&route==='history')return await historyPage(env,await session(request,env),url);
   if(request.method==='GET'&&route==='members')return await searchMembers(env,await session(request,env),url);
   if(request.method==='POST'&&route==='action'){check(origin===SITE,'Forbidden origin.',403);check(request.headers.get('Content-Type')?.split(';')[0]==='application/json','JSON required.',415);check(Number(request.headers.get('Content-Length')||0)<=196608,'Request too large.',413);return await action(request,env,await session(request,env))}
   throw new Failure(404,'Not found.');
  }catch(e){if(e instanceof Failure)return json({error:e.message},e.status);console.error('Shopping API error',e?.name);return json({error:'Shopping is temporarily unavailable.'},503)}
 },
 async scheduled(_event,env,ctx){ctx.waitUntil(deliver(env))}
};

