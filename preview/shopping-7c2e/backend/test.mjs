import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('./migrations/0001_shopping.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0002_services_activity.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0003_photos_stock_units.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0004_structured_shop_details.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0005_listing_types.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0006_shop_coowners.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0007_shop_drafts.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0008_listing_order.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0009_wanted_listings.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0010_trade_currency.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0011_wanted_services.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0012_restock_notifications.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0013_shopping_council.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0014_shop_archives.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0015_wanted_custom_items.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0016_management_history.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0017_restock_age.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0018_wanted_moderation.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0019_council_enquiries.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0020_community_applications.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0021_marketplace_notification_templates.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0022_event_team_contact.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0023_community_vouches.sql',import.meta.url),'utf8'));
const db={prepare(query){return {bind(...params){return {async first(){return sql.prepare(query).get(...params)||null},async run(){return {meta:{changes:Number(sql.prepare(query).run(...params).changes)}}},async all(){return {results:sql.prepare(query).all(...params)}}}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts){try{out.push(await s.all())}catch(e){throw e} // SQLite all supports mutations, but report changes separately below
 }sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
// Accurate D1 batch metadata, even for INSERT/UPDATE without RETURNING.
db.batch=async stmts=>{sql.exec('BEGIN');try{const out=[];for(const s of stmts){const r=await s.all();out.push({...r,meta:{changes:sql.prepare('SELECT changes() AS n').get().n}})}sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}};
const A='111111111111111111',B='222222222222222222',C='333333333333333333',OWNER='439974580665188363';
const users={a:{id:A,nickname:'Shop Owner',roles:[{name:'Whitelisted'}]},b:{id:B,nickname:'Shopper',roles:[{name:'Whitelisted'}]},c:{id:C,nickname:'Other',roles:[{name:'Whitelisted'},{name:'Moderator'}]},owner:{id:OWNER,nickname:'Chrisable',roles:[{name:'Whitelisted'},{name:'Admin'}]},timeout:{id:B,nickname:'Timeout',roles:[{name:'Whitelisted'}],timed_out:true}};
let botCalls=0;
const env={SHOP_DB:db,DELIVERY_ENABLED:'false',JMC_REMINDER_BOT_TOKEN:'test-only',JMC_REMINDER_GUILD_ID:'544551059993919497',AUTH:{async fetch(req){const token=req.headers.get('Cookie')?.split('=')[1],u=users[token];return Response.json({authenticated:!!u,user:u?{...u,in_jmc_discord:true}:null})}}};
const realFetch=globalThis.fetch;globalThis.fetch=async url=>{botCalls++;if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);if(url.endsWith('/members/'+A))return Response.json({user:{id:A,username:'VerifiedOwner'},nick:'Shop Owner',roles:['wl']});if(url.endsWith('/members/'+B))return Response.json({user:{id:B,username:'VerifiedShopper'},nick:'Shopper',roles:['wl']});if(url.endsWith('/members/'+C))return Response.json({user:{id:C,username:'VerifiedOther'},nick:'Other',roles:['wl']});throw Error('Unexpected external fetch')};
const root='https://auth.justminecraft.org/preview/shopping-7c2e/api/';
async function call(who,action,data={},expected=200,origin='https://justminecraft.org'){
 const r=await worker.fetch(new Request(root+(action?'action':'state'),{method:action?'POST':'GET',headers:{Origin:origin,...(who?{Cookie:'jmc_session='+who}:{}),...(action?{'Content-Type':'application/json'}:{})},body:action?JSON.stringify({action,...data}):undefined}),env);
 const x=await r.json();assert.equal(r.status,expected,JSON.stringify(x));return x;
}
const shop={name:'Lumber Yard',description:'Logs',location_details:{mode:'physical',x:1,y:64,z:2,landmark:'Shopping District'},categories:['Blocks','Materials'],bulk:true,custom:true,items:[{name:'Oak Log',listing_kind:'vanilla',item_id:'oak_log',price:1,quantity:64,stock:'out'}]};
await call(null,'shop.save',shop,401);await call('timeout','shop.save',shop,403);await call('a','shop.save',shop,403,'https://example.com');
let s=await call('a','shop.save',shop);const listing=s.shops[0],item=listing.items[0];assert.equal(listing.owner,A);assert.equal(item.name,'Oak Log');assert.equal(item.stock,'unknown');assert.deepEqual(listing.categories,['Blocks','Materials']);assert.equal(listing.location,'Shopping District · X: 1, Y: 64, Z: 2');assert.equal(listing.location_details.y,64);
for(const categories of [[],['Blocks','Blocks'],['Invalid']])await call('a','shop.save',{...shop,categories},400);
for(const location_details of [{mode:'physical',dimension:'overworld',x:1.5,z:2},{mode:'physical',dimension:'bad',x:1,z:2},{mode:'physical',dimension:'overworld',x:null,z:2},{mode:'physical',dimension:'nether',x:1,y:256,z:2}])await call('a','shop.save',{...shop,location_details},400);
assert.equal(item.listing_kind,'vanilla');assert.equal(item.icon_id,'oak_log');
await call('a','shop.save',{...shop,items:[{...shop.items[0],item_id:'not_real'}]},400);
await call('a','shop.save',{...shop,items:[{...shop.items[0],listing_kind:'custom',icon_id:'not_real'}]},400);
await call('a','shop.save',{...shop,items:[{...shop.items[0],listing_kind:'service',icon_id:'not_real',unit:'Quote'}]},400);
await call('b','shop.save',{...shop,id:listing.id,revision:1},403);
await call('c','shop.save',{...shop,owner_id:A},403);
await call('a','request.create',{shop_id:listing.id,item_id:item.id,kind:'restock'},403);
await call('a','preference',{enabled:true});
s=await call('b','request.create',{shop_id:listing.id,item_id:item.id,kind:'restock'});let req=s.requests[0];assert.equal(req.status,'open');assert.equal(s.shops[0].items[0].stock,'out');
await call('b','request.create',{shop_id:listing.id,item_id:item.id,kind:'restock'},409);
assert.equal((await call('c',null)).requests.length,0);assert.equal((await call(null,null)).requests.length,0);assert.equal((await call('timeout',null)).requests.length,0);
await call('c','request.status',{id:req.id,status:'completed'},403);
await call('b','request.status',{id:req.id,status:'completed'},409);
s=await call('a','request.status',{id:req.id,status:'completed'});assert.equal(s.requests[0].status,'completed');assert.equal(s.shops[0].items[0].stock,'in');
await call('b','request.create',{shop_id:listing.id,item_id:item.id,kind:'bulk',quantity:128,note:'Logs please'});
await call('b','request.create',{shop_id:listing.id,kind:'custom',item_name:'Tools',quantity:3,note:'Silk touch'});
s=await call('a','shop.save',{...shop,id:listing.id,revision:3,items:[{...shop.items[0],id:item.id,stock:'out',price:4,quantity:1728,quantity_unit:1728}]});assert.equal(s.shops[0].revision,4);assert.equal(s.shops[0].items[0].stock,'in');assert.equal(s.shops[0].items[0].quantity_unit,1728);assert.ok(s.updates.some(x=>x.summary.includes('pricing updated')));
await call('a','shop.save',{...shop,id:listing.id,revision:1},409);
s=await call('owner','shop.save',{...shop,name:'Second Shop',owner_id:A});const assigned=s.shops.find(x=>x.name==='Second Shop');assert.equal(assigned.owner,A);assert.equal(assigned.owner_name,'Shop Owner');assert.equal(sql.prepare('SELECT count(*) AS n FROM moderation').get().n,1);
s=await call('a','shop.save',{...shop,name:'Player Edited',categories:['Food & Farming','Potions'],location_details:{mode:'physical',dimension:'nether',x:-300,y:null,z:452},id:assigned.id,revision:1,items:[{...shop.items[0],id:assigned.items[0].id}]});assert.equal(s.shops.find(x=>x.id===assigned.id).name,'Player Edited');assert.deepEqual(s.shops.find(x=>x.id===assigned.id).categories,['Food & Farming','Potions']);assert.equal(s.shops.find(x=>x.id===assigned.id).location,'X: -300, Z: 452');
await call('c','shop.remove',{id:assigned.id,revision:2},403);
await call('owner','shop.remove',{id:assigned.id,revision:2});
assert.equal((await call(null,null)).shops.length,1);assert.equal(sql.prepare('SELECT count(*) AS n FROM deliveries').get().n,0);assert.equal(botCalls,2);
const big={...shop,name:'Large Catalog',categories:['Blocks','Services'],location_details:{mode:'arrangement'},items:Array.from({length:110},(_,k)=>({name:'Item '+k,listing_kind:'custom',icon_id:'oak_log',item_id:'',price:2,quantity:64,stock:'in'})).concat([{name:'Terraforming',listing_kind:'service',icon_id:'grass_block',type:'service',unit:'Quote',item_id:'',price:0,quantity:1,stock:'in'}])};
s=await call('a','shop.save',big);const large=s.shops.find(x=>x.name==='Large Catalog');assert.equal(large.items.length,111);assert.equal(large.location,'By Arrangement');assert.deepEqual(large.categories,['Blocks','Services']);assert.ok(s.updates.some(x=>x.kind==='new'&&x.shop_id===large.id));
const service=large.items.find(x=>x.type==='service');assert.equal(service.unit,'Quote');assert.equal(service.icon_id,'grass_block');assert.equal(service.item_id,'');assert.equal(large.items.find(x=>x.name==='Item 0').listing_kind,'custom');await call('b','request.create',{shop_id:large.id,item_id:service.id,kind:'restock'},400);await call('b','request.create',{shop_id:large.id,item_id:service.id,kind:'bulk',quantity:1,note:'Terraform my island'});
s=await call('a','shop.save',{...big,id:large.id,revision:1,items:large.items.map(i=>({...i,stock:i.id===service.id?'out':i.stock}))});assert.equal(s.shops.find(x=>x.id===large.id).items.length,111);assert.ok(s.updates.some(x=>x.kind==='stock'&&x.summary.includes('Terraforming')));
assert.equal(s.shops.find(x=>x.id===large.id).created,large.created);
s=await call('a','shop.save',{...shop,name:'New 26.4 items',items:[{...shop.items[0],name:'Forged name',item_id:'poplar_log'},{...shop.items[0],listing_kind:'custom',name:'Mending',icon_id:'enchanted_book',item_id:''}]});
const newShop=s.shops.find(x=>x.name==='New 26.4 items');assert.equal(newShop.items.find(x=>x.name==='Poplar Log').icon_id,'poplar_log');assert.equal(newShop.items.find(x=>x.name==='Mending').icon_id,'enchanted_book');
s=await call('a','shop.save',{...shop,name:'Group Shop',coowner_ids:[B]});let group=s.shops.find(x=>x.name==='Group Shop');assert.deepEqual(group.coowners,[{id:B,name:'Shopper'}]);
assert.ok((await call('b',null)).shops.find(x=>x.id===group.id).coowners.some(x=>x.id===B));
await call('b','shop.save',{...shop,id:group.id,revision:1,coowner_ids:[]},403);
await call('b','shop.remove',{id:group.id,revision:1},403);
await call('b','request.create',{shop_id:group.id,item_id:group.items[0].id,kind:'restock'},403);
await call('b','preference',{enabled:true});await call('a','preference',{enabled:false});
env.DELIVERY_ENABLED='true'; // queue only; no scheduled delivery and no real DMs.
s=await call('c','request.create',{shop_id:group.id,item_id:group.items[0].id,kind:'restock'});const groupReq=s.requests.find(x=>x.shop_id===group.id);
assert.deepEqual(sql.prepare('SELECT account_id FROM deliveries WHERE request_id=?').all(groupReq.id).map(x=>x.account_id),[B]);
assert.ok((await call('b',null)).requests.some(x=>x.id===groupReq.id));
assert.ok((await call('a',null)).requests.some(x=>x.id===groupReq.id));
await call('b','request.status',{id:groupReq.id,status:'completed'});group=(await call('a',null)).shops.find(x=>x.id===group.id);assert.equal(group.items[0].stock,'in');
await call('a','preference',{enabled:true});
s=await call('c','request.create',{shop_id:group.id,item_id:group.items[0].id,kind:'bulk',quantity:64});const second=s.requests.find(x=>x.shop_id===group.id&&x.kind==='bulk');
assert.deepEqual(sql.prepare('SELECT account_id FROM deliveries WHERE request_id=? ORDER BY account_id').all(second.id).map(x=>x.account_id),[A,B]);
s=await call('b','shop.save',{...shop,name:'Group Edited',id:group.id,revision:group.revision,items:group.items});group=s.shops.find(x=>x.id===group.id);assert.equal(group.name,'Group Edited');assert.equal(group.coowners.length,1);
s=await call('a','shop.save',{...shop,id:group.id,revision:group.revision,items:group.items,coowner_ids:[]});assert.equal(s.shops.find(x=>x.id===group.id).coowners.length,0);
assert.ok(!(await call('b',null)).requests.some(x=>x.shop_id===group.id));await call('b','request.status',{id:second.id,status:'accepted'},403);
env.DELIVERY_ENABLED='false';

const incomplete={...shop,name:'',description:'',draft:true,categories:[],location_details:{mode:'physical',x:null,z:null,landmark:'Shopping District'},items:[{listing_kind:'vanilla',item_id:'',price:1,quantity:64}],coowner_ids:[B]};
const photo='11111111-1111-4111-8111-111111111111';sql.prepare('INSERT INTO shop_photos(id,uploader,created) VALUES(?,?,?)').run(photo,A,Date.now());
env.SHOP_IMAGES={async get(k){if(k==='shops/'+photo)return {body:new Uint8Array([1,2,3])};return null}};
s=await call('a','shop.save',{...incomplete,photos:[photo]});
let draft=s.shops.find(x=>x.draft);assert.ok(draft);assert.equal(draft.name,'');assert.equal(draft.items[0].name,'');assert.equal(draft.location_details.x,null);assert.equal(draft.photos[0],photo);
assert.ok((await call('b',null)).shops.some(x=>x.id===draft.id));
assert.ok((await call('owner',null)).shops.some(x=>x.id===draft.id));
for(const who of [null,'c','timeout']){const v=await call(who,null);assert.ok(!v.shops.some(x=>x.id===draft.id));assert.ok(!v.updates.some(x=>x.shop_id===draft.id))}
const photoResponse=who=>worker.fetch(new Request(root+'photo/'+photo,{headers:who?{Cookie:'jmc_session='+who}:{}}),env);
for(const who of [null,'c','timeout'])assert.equal((await photoResponse(who)).status,404);
for(const who of ['a','b','owner'])assert.equal((await photoResponse(who)).status,200);
await call('c','request.create',{shop_id:draft.id,kind:'custom',item_name:'Hidden',quantity:1},404);
await call('b','item.restock',{shop_id:draft.id,item_id:draft.items[0].id},404);
await call('c','shop.save',{...shop,id:draft.id,revision:draft.revision},403);
await call('b','shop.remove',{id:draft.id,revision:draft.revision},403);
await call('a','shop.save',{...incomplete,draft:false,id:draft.id,revision:draft.revision,items:draft.items},400);
s=await call('b','shop.save',{...shop,name:'Ready for Business',draft:true,id:draft.id,revision:draft.revision,items:draft.items.map(i=>({...i,item_id:'poplar_log'}))});
draft=s.shops.find(x=>x.id===draft.id);assert.equal(draft.name,'Ready for Business');assert.ok(draft.draft);
assert.ok(!s.updates.some(x=>x.shop_id===draft.id));
s=await call('a','shop.save',{...shop,name:draft.name,draft:false,id:draft.id,revision:draft.revision,items:draft.items});let published=s.shops.find(x=>x.id===draft.id);assert.equal(published.draft,false);
assert.equal((await call(null,null)).shops.find(x=>x.id===draft.id).name,'Ready for Business');assert.ok(s.updates.some(x=>x.shop_id===draft.id&&x.kind==='new'));assert.equal((await photoResponse(null)).status,200);
await call('a','shop.save',{...shop,draft:true,id:published.id,revision:published.revision,items:published.items},409);
s=await call('a','shop.save',{...incomplete,items:[],coowner_ids:[]});draft=s.shops.find(x=>x.draft);await call('a','shop.remove',{id:draft.id,revision:draft.revision});assert.ok(!(await call('a',null)).shops.some(x=>x.id===draft.id));

// Management-only transfer works on published shops and private drafts.
let transfer=await call('a','shop.save',{...shop,name:'Transfer test',coowner_ids:[B]});
let target=transfer.shops.find(x=>x.name==='Transfer test');
await call('a','shop.transfer',{id:target.id,revision:target.revision,owner_id:B},403);
await call('c','shop.transfer',{id:target.id,revision:target.revision,owner_id:B},403);
await call('owner','shop.transfer',{id:target.id,revision:target.revision+1,owner_id:B},409);
transfer=await call('owner','shop.transfer',{id:target.id,revision:target.revision,owner_id:B});
target=transfer.shops.find(x=>x.id===target.id);assert.equal(target.owner,B);assert.equal(target.coowners.length,0);
await call('a','shop.save',{...shop,id:target.id,revision:target.revision,items:target.items},403);
await call('b','shop.save',{...shop,id:target.id,revision:target.revision,items:target.items,owner_id:A},403);
transfer=await call('a','shop.save',{...incomplete,items:[],coowner_ids:[],name:'Transfer draft'});
target=transfer.shops.find(x=>x.name==='Transfer draft');
await call('owner','shop.transfer',{id:target.id,revision:target.revision,owner_id:B});
assert.ok(!(await call('a',null)).shops.some(x=>x.id===target.id));
assert.equal((await call('b',null)).shops.find(x=>x.id===target.id).owner,B);
assert.ok(!(await call(null,null)).shops.some(x=>x.id===target.id));
console.log('Management-only ownership transfer passed');
globalThis.fetch=realFetch;
console.log('Passed ownership, delegated listings, role gates, origin, request deduplication, private history, inventory revisions, moderation and preview delivery checks.');

// Listing order persists for public shops and changing only order does not create a stock update.
let orderState=await call('a',null);let reorderShop=orderState.shops.find(x=>x.name==='Large Catalog');const reordered=[...reorderShop.items].reverse();const priorUpdates=orderState.updates.length;
orderState=await call('a','shop.save',{...big,id:reorderShop.id,revision:reorderShop.revision,items:reordered});
assert.deepEqual(orderState.shops.find(x=>x.id===reorderShop.id).items.map(x=>x.id),reordered.map(x=>x.id));
assert.deepEqual((await call(null,null)).shops.find(x=>x.id===reorderShop.id).items.map(x=>x.id),reordered.map(x=>x.id));
assert.equal(orderState.updates.length,priorUpdates);
console.log('Listing order persistence passed');

// Wanted listings: limits, identity, privacy, expiration, offer and closure.
const wanted={item_id:'green_dye',quantity:1728,quantity_unit:1728,price:20,note:'For my build'};
await call(null,'wanted.create',wanted,401);
await call('timeout','wanted.create',wanted,403);
await call('a','wanted.create',{...wanted,item_id:'fake'},400);
await call('a','wanted.create',{...wanted,quantity:65,quantity_unit:64},400);
let w=(await call('a','wanted.create',wanted)).wanted[0];assert.equal(w.name,'Green Dye');assert.equal(w.mine,1);assert.equal(w.price,20);assert.equal(w.expires-w.created,7*86400000);
assert.equal((await call(null,null)).wanted[0].mine,0);assert.equal((await call(null,null)).wanted[0].requester,undefined);
await call('a','wanted.create',wanted,409);
await call('a','wanted.offer',{id:w.id,enabled:true},409);
await call('b','wanted.offer',{id:w.id,enabled:true});
assert.equal((await call('a',null)).wanted.find(x=>x.id===w.id).offers[0].account_name,'Shopper');
assert.equal((await call('c',null)).wanted.find(x=>x.id===w.id).offers.length,0);
await call('b','wanted.offer',{id:w.id,enabled:false});
assert.equal((await call('a',null)).wanted.find(x=>x.id===w.id).offers.length,0);
await call('b','wanted.close',{id:w.id,status:'fulfilled'},409);
await call('a','wanted.create',{...wanted,item_id:'red_dye'});
await call('a','wanted.create',{...wanted,item_id:'blue_dye'});
await call('a','wanted.create',{...wanted,item_id:'white_dye'},409);
await call('a','wanted.close',{id:w.id,status:'fulfilled'});
assert.ok(!(await call(null,null)).wanted.some(x=>x.id===w.id));
assert.equal((await call('a',null)).wanted.find(x=>x.id===w.id).status,'fulfilled');
let expired=(await call('a','wanted.create',{...wanted,item_id:'white_dye'})).wanted.find(x=>x.item_id==='white_dye');
sql.prepare('UPDATE wanted_listings SET expires=0 WHERE id=?').run(expired.id);
assert.ok(!(await call(null,null)).wanted.some(x=>x.id===expired.id));
await call('b','wanted.offer',{id:expired.id,enabled:true},409);
await call('a','wanted.create',{...wanted,item_id:'white_dye'});
console.log('Wanted listings permission, limits, expiration, private offers and lifecycle passed');

// Item-based barter: default and validated alternatives, change feed, and order offers.
assert.equal((await call(null,null)).shops.find(x=>x.id===listing.id)?.items[0]?.currency_id??'diamond','diamond');
await call('a','shop.save',{...shop,items:[{...shop.items[0],currency_id:'not_real'}]},400);
let barter=await call('a','shop.save',{...shop,name:'Barter Shop',items:[{...shop.items[0],currency_id:'gold_ingot'},{...shop.items[0],item_id:'spruce_log',currency_id:'iron_block'},{...shop.items[0],item_id:'birch_log',currency_id:'wither_skeleton_skull'},{...shop.items[0],item_id:'jungle_log',currency_id:'beacon'}]});
let bs=barter.shops.find(x=>x.name==='Barter Shop');assert.deepEqual(bs.items.map(x=>x.currency_id),['gold_ingot','iron_block','wither_skeleton_skull','beacon']);
barter=await call('a','shop.save',{...shop,id:bs.id,revision:bs.revision,name:bs.name,items:bs.items.map((x,k)=>({...x,currency_id:k===0?'emerald':x.currency_id}))});
assert.ok(barter.updates.some(x=>x.shop_id===bs.id&&x.summary.includes('pricing updated')));
await call('b','request.create',{shop_id:bs.id,kind:'custom',item_name:'Logs',quantity:64,quantity_unit:64,offer_price:2,currency_id:'beacon',note:''});
assert.ok((await call('a',null)).requests.some(x=>x.shop_id===bs.id&&x.offer_price===2&&x.currency_id==='beacon'));
await call('b','wanted.create',{...wanted,currency_id:'invalid'},400);
let bw=(await call('b','wanted.create',{...wanted,currency_id:'iron_block'})).wanted.find(x=>x.mine);assert.equal(bw.currency_id,'iron_block');
assert.equal((await call(null,null)).wanted.find(x=>x.id===bw.id).currency_id,'iron_block');
console.log('Payment item defaults, validation, barter and order offer persistence passed');

const serviceWanted={kind:'service',title:'Custom Trees',item_id:'oak_sapling',price:3,currency_id:'gold_block',note:'Build several custom trees at my base.'};
await call('c','wanted.create',{...serviceWanted,note:''},400);
let sw=(await call('c','wanted.create',serviceWanted)).wanted.find(x=>x.mine);assert.equal(sw.name,'Custom Trees');assert.equal(sw.kind,'service');assert.equal(sw.quantity,1);
await call('c','wanted.create',{...serviceWanted,title:'custom trees'},409);
await call('c','wanted.create',{...serviceWanted,title:'Dig a Hole',item_id:'diamond_shovel'});
await call('c','wanted.create',{...serviceWanted,title:'Redstone Help',item_id:'redstone'});
await call('c','wanted.create',{...serviceWanted,title:'Fourth service'},409);
await call('b','wanted.offer',{id:sw.id,enabled:true});
assert.equal((await call('c',null)).wanted.find(x=>x.id===sw.id).offers[0].account_name,'Shopper');
await call('c','wanted.close',{id:sw.id,status:'fulfilled'});
console.log('Wanted service requests share limits, offer privacy and lifecycle');

// A rolling daily posting cap applies even after fulfilment, cancellation, or expiry.
let d=(await call('c','wanted.create',{...serviceWanted,title:'Fourth daily request'})).wanted.find(x=>x.title==='Fourth daily request');
await call('c','wanted.close',{id:d.id,status:'cancelled'});
d=(await call('c','wanted.create',{...serviceWanted,title:'Fifth daily request'})).wanted.find(x=>x.title==='Fifth daily request');
await call('c','wanted.close',{id:d.id,status:'cancelled'});
await call('c','wanted.create',{...serviceWanted,title:'Sixth daily request'},429);
sql.prepare('UPDATE wanted_listings SET created=created-86400001 WHERE requester=?').run(C);
await call('c','wanted.create',{...serviceWanted,title:'Next day request'});
console.log('Five per rolling 24 hours enforced independently of active limit');

// Restock request alerts: separate customer subscription, exact recipients, dismissal and idempotence.
sql.exec('DELETE FROM deliveries; DELETE FROM requests;');
const sent=[];let scheduled;
env.JMC_REMINDER_BOT_ID='1556488723028385914';
env.DELIVERY_ENABLED='true';
globalThis.fetch=async (url,init)=>{
 const body=init?.body?JSON.parse(init.body):null;
 if(url.endsWith('/users/@me'))return Response.json({id:env.JMC_REMINDER_BOT_ID,bot:true});
 if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);
 if(url.includes('/members/'))return Response.json({user:{id:url.split('/').pop(),username:'Verified'},roles:['wl']});
 if(url.endsWith('/users/@me/channels'))return Response.json({id:body.recipient_id,type:1,recipients:[{id:body.recipient_id}]});
 if(url.endsWith('/messages')){sent.push({recipient:url.split('/').at(-2),...body});return Response.json({id:'123456789012345678'});}
 throw Error('Unexpected external fetch');
};
const tick=async()=>{await worker.scheduled(null,env,{waitUntil(p){scheduled=p}});await scheduled;};
try{
 for(const user of ['a','b','c'])await call(user,'preference',{target:'all',enabled:false});
 await call('a','preference',{target:'shop-updates',enabled:true});
 await call('b','preference',{target:'restock-updates',enabled:true});
 await call('c','preference',{target:'restock-updates',enabled:true});
 assert.equal((await call('b',null)).preference,false);
 assert.equal((await call('b',null)).restockPreference,true);
 const fixture=(await call('a','shop.save',{...shop,name:'Restock Alerts Fixture',items:['oak_log','spruce_log','birch_log'].map(item_id=>({...shop.items[0],item_id}))})).shops.find(x=>x.name==='Restock Alerts Fixture');
 const [firstItem,secondItem,thirdItem]=fixture.items;
 const report=async(who,item)=>(await call(who,'request.create',{shop_id:fixture.id,item_id:item.id,kind:'restock'})).requests.find(x=>x.shop_id===fixture.id&&x.item_id===item.id&&x.requester===users[who].id);
 const rb=await report('b',firstItem);
 await call('c','request.create',{shop_id:fixture.id,item_id:firstItem.id,kind:'restock'},409);
 await call('b','request.create',{shop_id:fixture.id,item_id:firstItem.id,kind:'restock'},409);
 assert.equal(sql.prepare("SELECT count(*) n FROM requests WHERE shop_id=? AND item_id=? AND kind='restock'").get(fixture.id,firstItem.id).n,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM management_history WHERE target_id=? AND action='Out of Stock Reported'").get(fixture.id).n,1);
 assert.ok((await call('a',null)).requests.some(x=>x.id===rb.id&&x.status==='open'));
 await tick(); assert.equal(sent.length,1);assert.ok(sent.every(m=>m.recipient===A&&m.content.includes('Out of stock report')&&m.content.includes('tab=incoming')&&m.allowed_mentions.parse.length===0));
 await call('a','request.status',{id:rb.id,status:'completed'});
 assert.equal((await call('b',null)).requests.find(x=>x.id===rb.id).status,'completed');
 await tick(); assert.equal(sent.length,2);assert.equal(sent[1].recipient,B);assert.ok(sent[1].content.includes('has restocked')&&sent[1].content.includes('tab=requests'));
 await call('a','item.restock',{shop_id:fixture.id,item_id:firstItem.id});await tick();
 assert.equal(sent.length,2);assert.equal(sql.prepare("SELECT count(*) n FROM shop_updates WHERE shop_id=? AND summary=?").get(fixture.id,firstItem.name+' restocked by owner.').n,1);
 const rc2=await report('c',secondItem);await call('c','preference',{target:'restock-updates',enabled:false});
 await call('a','request.status',{id:rc2.id,status:'completed'});assert.equal(sql.prepare("SELECT count(*) n FROM deliveries WHERE request_id=? AND event='restocked'").get(rc2.id).n,0);
 const rb2=await report('b',thirdItem);await call('a','request.status',{id:rb2.id,status:'completed'});
 await call('b','preference',{target:'restock-updates',enabled:false});await tick();
 assert.equal(sent.length,2);
 assert.ok((await call(null,null)).updates.some(x=>x.shop_id===fixture.id&&x.summary.includes('restocked')));
 const next=await report('c',firstItem);await call('a','request.status',{id:next.id,status:'declined'});
 await call('b','request.create',{shop_id:fixture.id,item_id:firstItem.id,kind:'restock'},409);
 await call('a','item.restock',{shop_id:fixture.id,item_id:firstItem.id});
 const again=await report('b',firstItem);assert.notEqual(again.id,rb.id);assert.equal(again.status,'open');
 console.log('Global restock lock, one report and audit entry, dismissal keeps lock, owner restock reopens passed');
 console.log('Restock owner and customer opt-ins, dismissal, exact DM recipients, opt-out recheck, duplicate prevention and public updates passed');
}finally{globalThis.fetch=realFetch;env.DELIVERY_ENABLED='false';}

// Shopping Council is independent of ordinary staff access.
const COUNCIL='444444444444444444',ROLE='999999999999999999';
users.council={id:COUNCIL,nickname:'Test Council',roles:[{name:'Whitelisted'},{name:'Shopping Council',id:ROLE}]};
users.councilTimeout={...users.council,timed_out:true};
users.councilNoWhitelist={...users.council,roles:[{name:'Shopping Council',id:ROLE}]};
users.councilSimilar={...users.council,roles:[{name:'Whitelisted'},{name:'shopping council'}]};
users.admin={id:C,nickname:'Other Admin',roles:[{name:'Whitelisted'},{name:'Admin'}]};
assert.equal((await call('council',null)).account.canManage,true);
assert.equal((await call('council',null)).account.isStaff,false);
for(const who of ['a','c','admin','councilTimeout','councilNoWhitelist','councilSimilar'])assert.equal((await call(who,null)).account.canManage,false);
env.JMC_SHOPPING_COUNCIL_ROLE_ID=ROLE;
assert.equal((await call('council',null)).account.canManage,true);
users.councilSpoof={...users.council,roles:[{name:'Whitelisted'},{name:'Shopping Council',id:'888888888888888888'}]};
assert.equal((await call('councilSpoof',null)).account.canManage,false);
delete env.JMC_SHOPPING_COUNCIL_ROLE_ID;
assert.equal((await call(null,null)).shoppingRules.revision,0);
for(const who of ['a','c','admin','councilTimeout','councilNoWhitelist','councilSimilar'])await call(who,'council.rules.save',{body:'Unauthorized',revision:0},403);
await call(null,'council.rules.save',{body:'Unauthorized',revision:0},401);
let cs=await call('council','council.rules.save',{body:'Council test rules.\nNew line.',revision:0});
assert.equal(cs.shoppingRules.body,'Council test rules.\nNew line.');
assert.equal(cs.shoppingRules.revision,1);
assert.equal((await call(null,null)).shoppingRules.author_name,'Test Council');
await call('council','council.rules.save',{body:'Stale',revision:0},409);
await call('council','council.rules.save',{body:'x'.repeat(32001),revision:1},400);
const longRules='Long rule. '.repeat(1800).trim();cs=await call('owner','council.rules.save',{body:longRules,revision:1});assert.equal(cs.shoppingRules.revision,2);assert.equal(cs.shoppingRules.body,longRules);assert.equal((await call(null,null)).shoppingRules.body,longRules);
await call('council','council.announcement.save',{title:'',body:'Invalid'},400);
await call('c','council.announcement.save',{title:'Unauthorized',body:'Unauthorized'},403);
cs=await call('council','council.announcement.save',{title:'Shopping District Test',body:'Test only.'});
let announcement=cs.shoppingAnnouncements[0];assert.equal(announcement.title,'Shopping District Test');assert.equal(announcement.author_name,'Test Council');assert.equal((await call(null,null)).shoppingAnnouncements[0].id,announcement.id);
await call('a','council.announcement.remove',{id:announcement.id,revision:1},403);
await call('council','council.announcement.save',{id:announcement.id,title:'Revised Test',body:'Revised test.',revision:2},409);
cs=await call('council','council.announcement.save',{id:announcement.id,title:'Revised Test',body:'Revised test.',revision:1});
assert.equal(cs.shoppingAnnouncements[0].revision,2);assert.equal(cs.shoppingAnnouncements[0].created,announcement.created);
await call('council','council.announcement.remove',{id:announcement.id,revision:2});
assert.equal((await call(null,null)).shoppingAnnouncements.length,0);
assert.equal(sql.prepare('SELECT count(*) n FROM moderation WHERE action LIKE ?').get('council.%').n,5);

const incomingNotifications=[];
env.DELIVERY_ENABLED='true';
globalThis.fetch=async (url,init)=>{
 const body=init?.body?JSON.parse(init.body):null;
 if(url.endsWith('/users/@me'))return Response.json({id:env.JMC_REMINDER_BOT_ID,bot:true});
 if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);
 if(url.includes('/members/'))return Response.json({user:{id:url.split('/').pop(),username:'Verified'},roles:['wl']});
 if(url.endsWith('/users/@me/channels'))return Response.json({id:body.recipient_id,type:1,recipients:[{id:body.recipient_id}]});
 if(url.endsWith('/messages')){incomingNotifications.push({recipient:url.split('/').at(-2),...body});return Response.json({id:'123456789012345678'});}
 throw Error('Unexpected external fetch');
};
try{
 sql.exec('DELETE FROM deliveries;');
 for(const user of ['a','b','c'])await call(user,'preference',{target:'all',enabled:false});
 await call('a','preference',{target:'shop-updates',enabled:true});
 const fixture=(await call('a','shop.save',{...shop,name:'Council Inactive Fixture',coowner_ids:[B]})).shops.find(x=>x.name==='Council Inactive Fixture');
 const original=sql.prepare('SELECT * FROM shops WHERE id=?').get(fixture.id);
 assert.equal(fixture.inactive,false);
 const mark=(who,inactive,rev,expected=200)=>call(who,'council.shop.inactive',{shop_id:fixture.id,inactive,revision:rev},expected);
 await mark('a',true,0,403);await mark('c',true,0,403);
 cs=await mark('council',true,0);
 let f=cs.shops.find(x=>x.id===fixture.id);assert.equal(f.inactive,true);assert.equal(f.inactive_revision,1);
 const changed=sql.prepare('SELECT * FROM shops WHERE id=?').get(fixture.id);
 for(const k of Object.keys(original).filter(k=>!k.startsWith('inactive')))assert.equal(changed[k],original[k],k+' changed');
 assert.deepEqual(f.items,fixture.items);assert.equal((await call(null,null)).shops.find(x=>x.id===fixture.id).inactive,true);
 assert.deepEqual(sql.prepare('SELECT account_id FROM council_deliveries WHERE shop_id=?').all(fixture.id).map(x=>x.account_id),[A]);
 await mark('council',true,1);assert.equal(sql.prepare('SELECT count(*) n FROM council_deliveries').get().n,1);
 await mark('council',false,0,409);
 await tick();assert.equal(incomingNotifications.length,1);assert.equal(incomingNotifications[0].recipient,A);assert.match(incomingNotifications[0].content,/temporarily labelled Council Inactive Fixture as inactive/);
 await tick();assert.equal(incomingNotifications.length,1);
 await mark('council',false,1);
 await mark('council',true,2);
 await call('a','preference',{target:'shop-updates',enabled:false});await tick();assert.equal(incomingNotifications.length,1);
 await mark('council',false,3);await call('a','preference',{target:'shop-updates',enabled:true});await mark('council',true,4);await mark('council',false,5);await tick();assert.equal(incomingNotifications.length,1,'reactivated before delivery');
 env.DELIVERY_ENABLED='false';await mark('council',true,6);assert.equal(sql.prepare('SELECT count(*) n FROM council_deliveries').get().n,3);
 // An inactive shop still accepts regular requests and is unchanged except badge fields.
 cs=await call('c','request.create',{shop_id:fixture.id,item_id:fixture.items[0].id,kind:'restock'});
 assert.ok(cs.requests.some(r=>r.shop_id===fixture.id&&r.status==='open'));
 // Only configured Shopping Council leadership inherits privileged cross-owner edits.
 await call('council','shop.save',{...shop,name:'Unauthorized delegated shop',owner_id:C},403);
 env.JMC_SHOPPING_LEADER_ID=COUNCIL;
 cs=await call('council','shop.save',{...shop,name:'Council delegated shop',owner_id:C});
 let delegated=cs.shops.find(x=>x.name==='Council delegated shop');assert.equal(delegated.owner,C);
 await call('council','shop.transfer',{id:delegated.id,revision:delegated.revision,owner_id:B});
 assert.equal((await call('b',null)).shops.find(x=>x.id===delegated.id).owner,B);
 delete env.JMC_SHOPPING_LEADER_ID;
 console.log('Shopping Council permissions, editorial revision checks, audit history, inactive badge preservation and owner-only opt-in delivery passed');
}finally{globalThis.fetch=realFetch;env.DELIVERY_ENABLED='false';}

// Archived shops are administration-only, with no hidden listings/photos/requests for ordinary players.
const LEADER='555555555555555555';
users.leader={id:LEADER,nickname:'Leader Test',roles:[{name:'Whitelisted'},{name:'Shopping Council'}]};
users.nameSpoof={...users.council,nickname:'spookip'};
assert.equal((await call('leader',null)).account.canManageOthers,false);
assert.equal((await call('nameSpoof',null)).account.canManageOthers,false);
env.JMC_SHOPPING_LEADER_ID=LEADER;
assert.equal((await call('leader',null)).account.canManageOthers,true);
assert.equal((await call('owner',null)).account.canManageOthers,true);
assert.equal((await call('council',null)).account.canManageOthers,false);
assert.equal((await call('nameSpoof',null)).account.canManageOthers,false);
const photoArchive='22222222-2222-4222-8222-222222222222';
sql.prepare('INSERT INTO shop_photos(id,uploader,created) VALUES(?,?,?)').run(photoArchive,A,Date.now());
env.SHOP_IMAGES={async get(k){if(k==='shops/'+photoArchive)return {body:new Uint8Array([1,2,3])};return null}};
env.DELIVERY_ENABLED='false';
globalThis.fetch=async url=>{if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);if(url.includes('/members/'))return Response.json({user:{id:url.split('/').pop(),username:'Verified'},roles:['wl']});throw Error('Unexpected external fetch')};
try{
 const fixture=(await call('a','shop.save',{...shop,name:'Archive Fixture',photos:[photoArchive],coowner_ids:[B]})).shops.find(s=>s.name==='Archive Fixture');
 const update={...shop,id:fixture.id,revision:fixture.revision,items:fixture.items,photos:fixture.photos,name:fixture.name};
 await call('council','shop.save',update,403);
 await call('council','shop.save',{...update,coowner_ids:[]},403);
 await call('council','shop.remove',{id:fixture.id,revision:fixture.revision},403);
 await call('council','shop.transfer',{id:fixture.id,revision:fixture.revision,owner_id:C},403);
 const changed=(await call('leader','shop.save',{...update,name:'Archive Fixture Edited'})).shops.find(s=>s.id===fixture.id);
 assert.equal(changed.name,'Archive Fixture Edited');
 const archive=(who,archived,revision,expected=200)=>call(who,'council.shop.archive',{shop_id:fixture.id,archived,revision},expected);
 const req=(await call('c','request.create',{shop_id:fixture.id,item_id:fixture.items[0].id,kind:'restock'})).requests.find(r=>r.shop_id===fixture.id&&r.requester===C);
 let original=sql.prepare('SELECT * FROM shops WHERE id=?').get(fixture.id);
 let originalReq=sql.prepare('SELECT * FROM requests WHERE id=?').get(req.id);
 let originalItems=sql.prepare('SELECT * FROM items WHERE shop_id=?').all(fixture.id);
 let before=await worker.fetch(new Request(root+'photo/'+photoArchive),env);assert.equal(before.status,200);assert.equal(before.headers.get('cache-control'),'private,no-store');
 await archive('a',true,0,403);await archive('c',true,0,403);
 let ar=await archive('council',true,0);
 assert.equal(ar.shops.some(s=>s.id===fixture.id),false);assert.equal(ar.archivedShops.find(s=>s.id===fixture.id).archived,true);assert.equal(ar.archivedShops.find(s=>s.id===fixture.id).archived_revision,1);
 for(const who of [null,'a','b','c','admin','nameSpoof']){
  const x=await call(who,null);
  assert.ok(!x.shops.some(s=>s.id===fixture.id));
  // nameSpoof remains an ordinary Council member, but identity spoof cannot grant leadership.
  if(who!=='nameSpoof')assert.equal(x.archivedShops.length,0);
  assert.ok(!x.requests.some(r=>r.shop_id===fixture.id));assert.ok(!x.updates.some(u=>u.shop_id===fixture.id));
  const photoRes=await worker.fetch(new Request(root+'photo/'+photoArchive,{headers:who?{Cookie:'jmc_session='+who}:{}}),env);assert.equal(photoRes.status,who==='nameSpoof'?200:404);
 }
 assert.equal((await worker.fetch(new Request(root+'photo/'+photoArchive,{headers:{Cookie:'jmc_session=council'}}),env)).status,200);
 const after=sql.prepare('SELECT * FROM shops WHERE id=?').get(fixture.id);
 for(const k of Object.keys(original).filter(k=>!k.startsWith('archived')))assert.equal(after[k],original[k],k+' changed');
 assert.deepEqual(sql.prepare('SELECT * FROM items WHERE shop_id=?').all(fixture.id),originalItems);
 assert.deepEqual(sql.prepare('SELECT * FROM requests WHERE id=?').get(req.id),originalReq);
 await call('a','shop.save',{...update,revision:after.revision},404);
 await call('a','shop.remove',{id:fixture.id,revision:after.revision},404);
 await call('c','request.create',{shop_id:fixture.id,item_id:fixture.items[0].id,kind:'restock'},404);
 await call('a','item.restock',{shop_id:fixture.id,item_id:fixture.items[0].id},404);
 await call('c','request.status',{id:req.id,status:'cancelled'},404);
 await archive('council',false,0,409);
 await archive('council',true,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM moderation WHERE target=? AND action='council.shop_archived'").get(fixture.id).n,1);
 ar=await archive('council',false,1);
 assert.equal(ar.archivedShops.some(s=>s.id===fixture.id),false);assert.equal(ar.shops.find(s=>s.id===fixture.id).archived,false);
 assert.ok((await call('a',null)).requests.some(r=>r.id===req.id));assert.ok((await call(null,null)).shops.some(s=>s.id===fixture.id));
 assert.equal((await worker.fetch(new Request(root+'photo/'+photoArchive),env)).status,200);
 assert.equal(sql.prepare('SELECT count(*) n FROM council_deliveries WHERE shop_id=?').get(fixture.id).n,0);
 console.log('Archive reversibility, private photo/request/update visibility, unchanged shop data and leader-only ownership actions passed');
}finally{delete env.JMC_SHOPPING_LEADER_ID;globalThis.fetch=realFetch;env.DELIVERY_ENABLED='false';}

// Replacing an item under the editor's old ID retires the identity and cancels pending requests.
const X='777777777777777777',Y='888888888888888888';
users.x={id:X,nickname:'Regression shop owner',roles:[{name:'Whitelisted'}]};
users.y={id:Y,nickname:'Regression shopper',roles:[{name:'Whitelisted'}]};
let replacement=(await call('x','shop.save',{...shop,name:'Item ID replacement fixture'})).shops.find(x=>x.name==='Item ID replacement fixture');
const oldItem=replacement.items[0];
await call('x','preference',{target:'shop-updates',enabled:true});
await call('y','preference',{target:'restock-updates',enabled:true});
env.DELIVERY_ENABLED='true';
let current=(await call('y','request.create',{shop_id:replacement.id,item_id:oldItem.id,kind:'restock'}));
const oldReq=current.requests.find(r=>r.item_id===oldItem.id);
replacement=(await call('x',null)).shops.find(s=>s.id===replacement.id);
assert.equal(replacement.items[0].stock,'out');
const changedIdentity=await call('x','shop.save',{...shop,id:replacement.id,name:replacement.name,revision:replacement.revision,items:[{...oldItem,item_id:'diamond'}]});
replacement=changedIdentity.shops.find(s=>s.id===replacement.id);const newItem=replacement.items[0];
assert.equal(newItem.name,'Diamond');assert.notEqual(newItem.id,oldItem.id);assert.equal(newItem.stock,'unknown');
assert.equal(changedIdentity.requests.find(r=>r.id===oldReq.id).status,'cancelled');
assert.ok(changedIdentity.updates.some(u=>u.summary.includes('Diamond added')&&u.summary.includes('Oak Log removed')));
await call('x','request.status',{id:oldReq.id,status:'completed'},409);
assert.equal((await call('x',null)).shops.find(s=>s.id===replacement.id).items[0].stock,'unknown');

// An opt-out followed by opt-in never resurrects earlier queued messages in any category.
current=await call('y','request.create',{shop_id:replacement.id,item_id:newItem.id,kind:'restock'});
const freshReq=current.requests.find(r=>r.item_id===newItem.id);
assert.equal(sql.prepare("SELECT status FROM deliveries WHERE request_id=? AND event='incoming'").get(freshReq.id).status,'pending');
await call('x','preference',{target:'shop-updates',enabled:false});
await call('x','preference',{target:'shop-updates',enabled:true});
assert.equal(sql.prepare("SELECT status FROM deliveries WHERE request_id=? AND event='incoming'").get(freshReq.id).status,'failed');
await call('x','request.status',{id:freshReq.id,status:'completed'});
assert.equal(sql.prepare("SELECT status FROM deliveries WHERE request_id=? AND event='restocked'").get(freshReq.id).status,'pending');
await call('y','preference',{target:'restock-updates',enabled:false});
await call('y','preference',{target:'restock-updates',enabled:true});
assert.equal(sql.prepare("SELECT status FROM deliveries WHERE request_id=? AND event='restocked'").get(freshReq.id).status,'failed');
await call('council','council.shop.inactive',{shop_id:replacement.id,inactive:true,revision:0});
assert.equal(sql.prepare("SELECT status FROM council_deliveries WHERE shop_id=? AND account_id=?").get(replacement.id,X).status,'pending');
await call('x','preference',{target:'all',enabled:false});
await call('x','preference',{target:'shop-updates',enabled:true});
assert.equal(sql.prepare("SELECT status FROM council_deliveries WHERE shop_id=? AND account_id=?").get(replacement.id,X).status,'failed');
env.DELIVERY_ENABLED='false';
console.log('Listing replacement identity safety and opt-out queue cancellation passed');

// Ordinary Council cannot inspect private draft data or photos, unlike leadership.
const hiddenPhoto='33333333-3333-4333-8333-333333333333';
sql.prepare('INSERT INTO shop_photos(id,uploader,created) VALUES(?,?,?)').run(hiddenPhoto,X,Date.now());
env.SHOP_IMAGES={async get(k){if(k==='shops/'+hiddenPhoto)return {body:new Uint8Array([1,2,3])};return null}};
const hiddenDraft=(await call('x','shop.save',{...shop,name:'Private draft visibility fixture',draft:true,photos:[hiddenPhoto]})).shops.find(s=>s.name==='Private draft visibility fixture');
env.JMC_SHOPPING_LEADER_ID=LEADER;
for(const who of [null,'y','council','leader','owner','x']){
 const expected=['leader','owner','x'].includes(who);
 assert.equal((await call(who,null)).shops.some(s=>s.id===hiddenDraft.id),expected);
 const image=await worker.fetch(new Request(root+'photo/'+hiddenPhoto,{headers:who?{Cookie:'jmc_session='+who}:{}}),env);
 assert.equal(image.status,expected?200:404);
}
delete env.JMC_SHOPPING_LEADER_ID;
console.log('Private draft and photo access restricted to owners and leadership');

// Custom wanted items retain quantities, custom names and representative icons.
const customWanted={kind:'custom',title:'Swift Sneak III Book',item_id:'enchanted_book',quantity:2,quantity_unit:1,price:4,currency_id:'diamond',note:''};
await call('owner','wanted.create',{...customWanted,title:''},400);
await call('owner','wanted.create',{...customWanted,item_id:'invalid'},400);
const customRow=(await call('owner','wanted.create',customWanted)).wanted.find(x=>x.title===customWanted.title);
assert.equal(customRow.name,'Swift Sneak III Book');assert.equal(customRow.item_id,'enchanted_book');assert.equal(customRow.quantity,2);assert.equal(customRow.kind,'custom');
await call('owner','wanted.create',{...customWanted,title:'swift sneak iii book'},409);
await call('owner','wanted.create',{...customWanted,title:'Mending Book'});
assert.equal((await call(null,null)).wanted.find(x=>x.id===customRow.id).name,'Swift Sneak III Book');
await call('b','wanted.offer',{id:customRow.id,enabled:true});
assert.equal((await call('owner',null)).wanted.find(x=>x.id===customRow.id).offers[0].account_name,'Shopper');
await call('owner','wanted.close',{id:customRow.id,status:'fulfilled'});
console.log('Custom wanted items: names, icons, quantity, duplicate checks and lifecycle passed');



// Management history is private, append-only, and includes actual actors and changes.
async function history(who,query='',expected=200){
 const r=await worker.fetch(new Request(root+'history'+query,{headers:who?{Cookie:'jmc_session='+who}:{}}),env);
 const h=await r.json();assert.equal(r.status,expected,JSON.stringify(h));return h;
}
for(const who of [null,'a','b','c','timeout','councilNoWhitelist','councilTimeout'])await history(who,'',who?403:401);
globalThis.fetch=async url=>{if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);if(url.endsWith('/members/'+B))return Response.json({user:{id:B,username:'VerifiedShopper'},nick:'Shopper',roles:['wl']});throw Error('Unexpected external fetch')};
const histShop=(await call('a','shop.save',{...shop,name:'Friendly Name',coowner_ids:[B]})).shops.find(s=>s.name==='Friendly Name');
const edit={...shop,id:histShop.id,revision:histShop.revision,name:'Changed Name',items:histShop.items};
await call('b','shop.save',edit);
const h=await history('council','?shop='+histShop.id);
const entry=h.entries.find(e=>e.action==='Shop Edited');assert.equal(entry.actor_id,B);assert.equal(entry.actor_name,'Shopper');assert.equal(entry.target_name,'Changed Name');
assert.deepEqual(entry.changes.find(c=>c.field==='Shop Name'),{field:'Shop Name',before:'Friendly Name',after:'Changed Name'});
await call('b','shop.save',edit,409);assert.equal((await history('council','?shop='+histShop.id)).entries.length,h.entries.length);
assert.equal((await history('council','?shop='+hiddenDraft.id)).entries.length,0);
assert.ok((await history('owner','?shop='+hiddenDraft.id)).entries.some(x=>x.action==='Draft Saved'));
await call('a','shop.remove',{id:histShop.id,revision:2});assert.ok((await history('council','?shop='+histShop.id)).entries.some(x=>x.action==='Shop Deleted'));
const page=await history('owner');assert.equal(page.entries.length,20);assert.equal(page.more,true);
const last=page.entries.at(-1),following=await history('owner','?before='+last.created+'&cursor='+last.id);assert.ok(following.entries.length);assert.ok(following.entries.every(e=>!page.entries.some(x=>x.id===e.id)));
assert.equal((await call(null,null)).history,undefined);
console.log('Management history: real actor, before/after, rejected stale edits, deleted shops, permissions, private drafts and pagination passed');

globalThis.fetch=realFetch;

async function stockReview(who,expected=200){
 const r=await worker.fetch(new Request(root+'out-of-stock',{headers:who?{Cookie:'jmc_session='+who}:{}}),env);
 const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;
}
for(const who of [null,'a','b','c','timeout','councilNoWhitelist','councilTimeout'])await stockReview(who,who?403:401);
const reviewShop=(await call('a','shop.save',{...shop,name:'Review Stock Fixture'})).shops.find(s=>s.name==='Review Stock Fixture');
const reviewItem=reviewShop.items[0];
await call('b','request.create',{shop_id:reviewShop.id,item_id:reviewItem.id,kind:'restock'});
let review=(await stockReview('council')).entries.find(x=>x.item_id===reviewItem.id);assert.equal(review.days,0);assert.equal(review.shop_name,'Review Stock Fixture');
sql.prepare('UPDATE items SET out_since=? WHERE id=?').run(Date.now()-30*86400000-1000,reviewItem.id);
review=(await stockReview('council')).entries.find(x=>x.item_id===reviewItem.id);assert.equal(review.days,30);assert.ok((await stockReview('council')).overdue>=1);
const latest=(await call('a',null)).shops.find(s=>s.id===reviewShop.id);
await call('a','shop.save',{...shop,id:reviewShop.id,revision:latest.revision,items:latest.items.map(i=>({...i,price:2}))});
assert.equal((await stockReview('council')).entries.find(x=>x.item_id===reviewItem.id).days,30);
await call('a','item.restock',{shop_id:reviewShop.id,item_id:reviewItem.id});assert.ok(!(await stockReview('council')).entries.some(x=>x.item_id===reviewItem.id));
await call('c','request.create',{shop_id:reviewShop.id,item_id:reviewItem.id,kind:'restock'});
assert.equal((await stockReview('council')).entries.find(x=>x.item_id===reviewItem.id).days,0);
await call('council','council.shop.archive',{shop_id:reviewShop.id,archived:true,revision:0});
assert.ok(!(await stockReview('council')).entries.some(x=>x.item_id===reviewItem.id));
console.log('Council stock review: 30-day flag, age preserved by edits, new cycle, archive exclusion and server-side permissions passed');

// Wanted history records original content, state transitions, and real actors.
const modFixture={kind:'custom',title:'Moderation Test',item_id:'paper',quantity:1,quantity_unit:1,price:2,currency_id:'diamond',note:'Original wording for audit'};
const fixture=(await call('owner','wanted.create',modFixture)).wanted.find(x=>x.title===modFixture.title);
let wh=await history('council','?shop='+fixture.id);
assert.equal(wh.entries.length,1);
assert.equal(wh.entries[0].action,'Wanted Request Posted');
assert.equal(wh.entries[0].actor_id,OWNER);
assert.equal(wh.entries[0].changes.find(x=>x.field==='Details').after,modFixture.note);
await call('owner','wanted.create',modFixture,409);
assert.equal((await history('council','?shop='+fixture.id)).entries.length,1);
await call('b','wanted.offer',{id:fixture.id,enabled:true});
await call('b','wanted.offer',{id:fixture.id,enabled:true},409);
await call('b','wanted.offer',{id:fixture.id,enabled:false});
await call('b','wanted.offer',{id:fixture.id,enabled:false});
wh=await history('council','?shop='+fixture.id);
assert.equal(wh.entries.length,3);
assert.equal(wh.entries.find(x=>x.action==='Wanted Offer Made').actor_id,B);
assert.equal(wh.entries.find(x=>x.action==='Wanted Offer Withdrawn').actor_id,B);
assert.equal((await call(null,null)).wanted.find(x=>x.id===fixture.id).offers.length,0);
for(const who of [null,'a','b','c','timeout','councilNoWhitelist','councilTimeout'])await call(who,'wanted.moderate',{id:fixture.id,reason:'Test'},who?403:401);
await call('council','wanted.moderate',{id:fixture.id,reason:' '},400);
await call('council','wanted.moderate',{id:fixture.id,reason:'Test moderation'});
assert.ok(!(await call(null,null)).wanted.some(x=>x.id===fixture.id));
const removed=(await call('owner',null)).wanted.find(x=>x.id===fixture.id);assert.equal(removed.moderated,1);assert.equal(removed.status,'cancelled');assert.equal(removed.note,modFixture.note);
await call('council','wanted.moderate',{id:fixture.id,reason:'Again'},409);
await call('b','wanted.offer',{id:fixture.id,enabled:true},409);
wh=await history('council','?shop='+fixture.id);assert.equal(wh.entries.length,4);
const modEntry=wh.entries.find(x=>x.action==='Wanted Request Removed');assert.equal(modEntry.actor_id,COUNCIL);
assert.equal(modEntry.changes.find(x=>x.field==='Moderation Reason').after,'Test moderation');
assert.equal(modEntry.changes.find(x=>x.field==='Details').after,modFixture.note);
assert.ok((await history('council','?shop='+customRow.id)).entries.some(x=>x.action==='Wanted Request Fulfilled'));
assert.equal((await call(null,null)).history,undefined);
console.log('Wanted moderation: original evidence, offer audit, permissions, duplicate prevention, removal and retained records passed');
const cancelled=(await call('owner','wanted.create',{...modFixture,title:'Cancelled Evidence'})).wanted.find(w=>w.title==='Cancelled Evidence');
await call('owner','wanted.close',{id:cancelled.id,status:'cancelled'});
const cancelledLog=(await history('council','?shop='+cancelled.id)).entries.find(x=>x.action==='Wanted Request Cancelled');
assert.equal(cancelledLog.actor_id,OWNER);
assert.equal(cancelledLog.changes.find(x=>x.field==='Details').after,modFixture.note);
assert.ok(!(await call(null,null)).wanted.some(w=>w.id===cancelled.id));
console.log('Wanted cancellation retains original wording after removal from public view');

// QA: editor attribution and draft photo access after uploader loses permissions.
const newAnn=(await call('council','council.announcement.save',{title:'QA attribution',body:'Original'})).shoppingAnnouncements.find(x=>x.title==='QA attribution');
const editedAnn=(await call('owner','council.announcement.save',{id:newAnn.id,title:'QA attribution',body:'Updated',revision:newAnn.revision})).shoppingAnnouncements.find(x=>x.id===newAnn.id);
const attributionOK=editedAnn.author_name==='Chrisable';
users.xTimedOut={...users.x,timed_out:true};
const lostAccess=await worker.fetch(new Request(root+'photo/'+hiddenPhoto,{headers:{Cookie:'jmc_session=xTimedOut'}}),env);
const timeoutOK=lostAccess.status===404;
const photoFormer='44444444-4444-4444-8444-444444444444';
sql.prepare('INSERT INTO shop_photos(id,uploader,created) VALUES(?,?,?)').run(photoFormer,Y,Date.now());
const priorStorage=env.SHOP_IMAGES;
env.SHOP_IMAGES={async get(k){return k==='shops/'+photoFormer?{body:new Uint8Array([1,2,3])}:priorStorage.get(k)}};
sql.prepare('UPDATE shops SET photos=? WHERE id=?').run(JSON.stringify([photoFormer]),hiddenDraft.id);
const former=await worker.fetch(new Request(root+'photo/'+photoFormer,{headers:{Cookie:'jmc_session=y'}}),env);
const formerOK=former.status===404;
console.log('QA editor attribution:',editedAnn.author_name,'draft photo timed-out status:',lostAccess.status,'former uploader status:',former.status);
assert.ok(attributionOK&&timeoutOK&&formerOK,'QA privacy / attribution regression');

await call('y','shop.save',{...shop,name:'Unauthorized photo reuse',photos:[photoFormer]},403);
console.log('QA: former uploader cannot republish another shop’s private photo');


// Council contact: eligible players only, separate inbox, reply privacy and audited revision guards.
const enquiry={subject:'application',message:'I would like to join the Council.'};
const beforeQueries=sql.prepare('SELECT COUNT(*) AS n FROM deliveries').get().n;
const beforeCouncil=sql.prepare('SELECT COUNT(*) AS n FROM council_deliveries').get().n;
for(const who of [null,'timeout','councilNoWhitelist','councilTimeout'])await call(who,'enquiry.create',enquiry,who?403:401);
await call('b','enquiry.create',{...enquiry,subject:'arbitrary'},400);
await call('b','enquiry.create',{...enquiry,message:' '},400);
await call('b','enquiry.create',{...enquiry,message:'x'.repeat(2001)},400);
const packet=await call('b','enquiry.create',{...enquiry,sender_id:A,sender_name:'Forged'});
const q=packet.enquiries[0];
assert.equal(q.message,enquiry.message);assert.equal(q.sender_name,'Shopper');assert.equal(q.status,'new');assert.equal(q.revision,1);
assert.equal(q.sender_id,undefined);assert.equal(packet.councilEnquiries.length,0);
for(const who of [null,'a','c','timeout','councilNoWhitelist','councilTimeout']){
 const visible=await call(who,null);assert.equal(visible.enquiries.length,0);assert.equal(visible.councilEnquiries.length,0);
 await call(who,'enquiry.update',{id:q.id,revision:1,status:'resolved',reply:'Unauthorized'},who?403:401);
}
await call('b','enquiry.update',{id:q.id,revision:1,status:'resolved'},403);
const councilInbox=await call('council',null);assert.equal(councilInbox.councilEnquiries[0].sender_id,B);
await call('council','enquiry.update',{id:q.id,revision:1,status:'bad'},400);
await call('council','enquiry.update',{id:q.id,revision:1,status:'in_progress',reply:'x'.repeat(2001)},400);
const councilReply=await call('council','enquiry.update',{id:q.id,revision:1,status:'in_progress',reply:'Thanks, we will review your application.'});
assert.equal(councilReply.councilEnquiries[0].revision,2);
let mine=(await call('b',null)).enquiries[0];assert.equal(mine.status,'in_progress');assert.equal(mine.reply,'Thanks, we will review your application.');assert.equal(mine.reply_author_name,'Test Council');
assert.equal((await call('a',null)).enquiries.length,0);
await call('council','enquiry.update',{id:q.id,revision:1,status:'resolved'},409);
await call('owner','enquiry.update',{id:q.id,revision:2,status:'resolved'});
mine=(await call('b',null)).enquiries[0];assert.equal(mine.status,'resolved');assert.equal(mine.revision,3);assert.equal(mine.reply_author_name,'Test Council');
const auditEnquiry=(await history('council','?shop='+q.id)).entries;
assert.equal(auditEnquiry.length,3);assert.ok(auditEnquiry.some(x=>x.actor_id===B&&x.action==='Council Enquiry Submitted'));assert.ok(auditEnquiry.some(x=>x.actor_id===COUNCIL&&x.action==='Council Enquiry Updated'));
assert.ok(!JSON.stringify(auditEnquiry).includes(enquiry.message));assert.ok(!JSON.stringify(auditEnquiry).includes(mine.reply));
await history('b','?shop='+q.id,403);
for(const subject of ['shop_question','concern','rules_claims','other'])await call('b','enquiry.create',{subject,message:'Test'});
await call('b','enquiry.create',{subject:'other',message:'Over limit'},429);
sql.prepare('UPDATE council_enquiries SET created=? WHERE id=?').run(Date.now()-86400000-1000,q.id);
await call('b','enquiry.create',{subject:'other',message:'After limit expired'});
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM deliveries').get().n,beforeQueries);
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM council_deliveries').get().n,beforeCouncil);
console.log('Council enquiries: all subjects, private visibility, whitelist/timeout gates, sender authenticity, rate limits, revisions, replies, Council audit and no notification jobs passed');

// Applications: separate Staff/Guide and Event Team queues, no applicant impersonation.
const TEAM='555555555555555555',EVENT_ROLE='666666666666666666';
users.eventTeam={id:TEAM,nickname:'Event Member',roles:[{name:'Whitelisted'},{name:'Event Team',id:EVENT_ROLE}]};
users.eventTimeout={...users.eventTeam,timed_out:true};
users.eventSpoof={...users.eventTeam,roles:[{name:'Whitelisted'},{name:'Event Team',id:'777777777777777777'}]};
env.JMC_EVENT_TEAM_ROLE_ID=EVENT_ROLE;
async function application(who,route,data,expected=200,origin='https://justminecraft.org'){
 const r=await worker.fetch(new Request(root+'applications/'+route,{method:data?'POST':'GET',headers:{Origin:origin,...(who?{Cookie:'jmc_session='+who}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined}),env);
 const x=await r.json();assert.equal(r.status,expected,JSON.stringify(x));return x;
}
for(const who of ['a','c','council','eventTeam','owner','eventTimeout','eventSpoof',null]){
 const a=await application(who,'access');
 assert.equal(a.staffAdmin,['c','owner'].includes(who));assert.equal(a.eventTeamAdmin,['eventTeam','owner'].includes(who));
}
const input={message:'I would like to help the community and contribute to improving JMC.',applicant_id:OWNER,applicant_name:'Forgery'};
await application(null,'submit',{kind:'staff',...input},401);
await application('timeout','submit',{kind:'staff',...input},403);
await application('a','submit',{kind:'staff',message:'Short'},400);
await application('a','submit',{kind:'staff',...input},403,'https://example.com');
const staffApp=await application('a','submit',{kind:'staff',...input},201);
const guideApp=await application('a','submit',{kind:'guide',...input},201);
// Older clients may supply an availability field; it is ignored for all new submissions.
const oldClientInput={...input,availability:'Do not save this obsolete answer'};
const eventApp=await application('a','submit',{kind:'event-team',...oldClientInput},201);
assert.equal((await application('a','mine')).applications.find(x=>x.id===eventApp.id).availability,'');
// Existing availability must remain readable; no destructive migration.
sql.prepare('UPDATE community_applications SET availability=? WHERE id=?').run('Weekends',staffApp.id);
assert.equal((await application('c','inbox?kind=staff')).applications[0].availability,'Weekends');
await application('a','submit',{kind:'staff',...input},409);
assert.equal((await application('a','mine')).applications.length,3);
assert.equal((await application('b','mine')).applications.length,0);
assert.equal((await application('c','inbox?kind=staff')).applications[0].applicant_name,'Shop Owner');
assert.equal((await application('c','inbox?kind=guide')).applications[0].id,guideApp.id);
assert.equal((await application('eventTeam','inbox?kind=event-team')).applications[0].id,eventApp.id);
assert.deepEqual((await application('c','access')).counts,{staff:1,guide:1});
assert.deepEqual((await application('eventTeam','access')).counts,{'event-team':1});
assert.deepEqual((await application('owner','access')).counts,{staff:1,guide:1,'event-team':1});
for(const who of ['a','council','eventTimeout','eventSpoof',null])assert.deepEqual((await application(who,'access')).counts,{});

for(const kind of ['staff','guide','event-team']){
 for(const who of ['a','council','eventTimeout','eventSpoof'])await application(who,'inbox?kind='+kind,undefined,403);
 await application(null,'inbox?kind='+kind,undefined,401);
}
for(const kind of ['staff','guide'])await application('eventTeam','inbox?kind='+kind,undefined,403);
await application('c','inbox?kind=event-team',undefined,403);
await application('c','review',{kind:'event-team',id:eventApp.id,revision:1,status:'closed',reply:'Invalid'},403);
await application('eventTeam','review',{kind:'staff',id:staffApp.id,revision:1,status:'closed'},403);
await application('eventTeam','review',{kind:'event-team',id:staffApp.id,revision:1,status:'closed'},404);
await application('eventTeam','review',{kind:'event-team',id:eventApp.id,revision:1,status:'in_review',reply:'Thanks for applying.'});
await application('eventTeam','review',{kind:'event-team',id:eventApp.id,revision:1,status:'closed'},409);
assert.equal((await application('a','mine')).applications.find(x=>x.id===eventApp.id).reply,'Thanks for applying.');
await application('owner','review',{kind:'event-team',id:eventApp.id,revision:2,status:'closed',reply:'Reviewed.'});
assert.equal((await application('eventTeam','inbox?kind=event-team')).applications.length,0);
assert.deepEqual((await application('eventTeam','access')).counts,{'event-team':0});
assert.deepEqual((await application('c','access')).counts,{staff:1,guide:1});
assert.equal((await application('eventTeam','inbox?kind=event-team&status=closed')).applications[0].status,'closed');
await application('a','submit',{kind:'event-team',...input},429);
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM deliveries').get().n,beforeQueries);
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM council_deliveries').get().n,beforeCouncil);
console.log('Application queues: private, independent role gates, exact actor, validation, duplicated submissions, revision locks, replies and no notifications passed');



assert.equal((await application('eventTeam','access')).eventContactEnabled,true);
assert.equal((await application('a','mine')).applications.find(x=>x.id===eventApp.id).subject,'application');
await application('b','submit',{kind:'event-team',subject:'made_up',...input},400);
await application('b','submit',{kind:'staff',subject:'event_idea',...input},400);
await application('timeout','submit',{kind:'event-team',subject:'event_idea',...input},403);
const idea=await application('b','submit',{kind:'event-team',subject:'event_idea',...input},201);
const question=await application('b','submit',{kind:'event-team',subject:'event_question',...input},201);
await application('b','submit',{kind:'event-team',subject:'event_idea',...input},409);
assert.deepEqual((await application('b','mine')).applications.map(x=>x.subject).sort(),['event_idea','event_question']);
assert.deepEqual((await application('eventTeam','inbox?kind=event-team')).applications.map(x=>x.subject).sort(),['event_idea','event_question']);
await application('c','inbox?kind=event-team',undefined,403);
await application('c','review',{kind:'event-team',id:idea.id,revision:1,status:'closed'},403);
await application('eventTeam','review',{kind:'event-team',id:idea.id,revision:1,status:'closed',reply:'Thanks for the suggestion.'});
assert.equal((await application('b','mine')).applications.find(x=>x.id===idea.id).reply,'Thanks for the suggestion.');
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM deliveries').get().n,beforeQueries);
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM council_deliveries').get().n,beforeCouncil);
console.log('Event Team contact: subjects, legacy application default, isolation, duplicate prevention, replies and no notifications passed');

// Marketplace notification administration is strictly Chrisable-only.
async function notificationTemplates(who,payload,expected=200,origin='https://justminecraft.org'){
 const r=await worker.fetch(new Request(root+'notification-templates',{method:payload?'POST':'GET',headers:{Origin:origin,...(who?{Cookie:'jmc_session='+who}:{}),...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})}),env);
 const v=await r.json();assert.equal(r.status,expected,JSON.stringify(v));return v;
}
for(const who of [null,'b','c','admin','council','timeout'])await notificationTemplates(who,null,who?403:401);
const defaults=await notificationTemplates('owner');
assert.equal(defaults.templates.length,4);assert.equal(defaults.deliveryEnabled,false);assert.equal(defaults.privateTestEnabled,false);
assert.ok(defaults.templates.every(t=>t.preview.includes('Manage notifications:')&&t.revision===0));
const category='restock-report',body='**Please restock** {item} at {shop}.';
const changeTemplate={action:'save',category,body,revision:0};
for(const who of ['b','c','council','admin'])await notificationTemplates(who,changeTemplate,403);
await notificationTemplates('owner',changeTemplate,403,'https://other.example');
await notificationTemplates('owner',{...changeTemplate,body:'Unknown {owner}'},400);
await notificationTemplates('owner',{...changeTemplate,body:'{item}'.repeat(100)},400);
await notificationTemplates('owner',{...changeTemplate,body:'x'.repeat(1001)},400);
const saved=await notificationTemplates('owner',changeTemplate);
assert.equal(saved.templates.find(t=>t.category===category).body,body);assert.equal(saved.templates.find(t=>t.category===category).revision,1);
await notificationTemplates('owner',changeTemplate,409);
const probe=await notificationTemplates('owner',{action:'preview',category,body:'Sample {shop}: {item}'});
assert.equal(probe.sent,false);assert.ok(probe.preview.includes('Sample Example Lumberyard: Oak Log'));assert.ok(probe.preview.includes('Manage notifications:'));
assert.equal((await notificationTemplates('owner')).templates.find(t=>t.category===category).body,body);
let actualFetch=0;const beforeFetch=globalThis.fetch;globalThis.fetch=async()=>{actualFetch++;throw Error('No Discord calls allowed')};
try{await notificationTemplates('owner',{action:'preview',category,body:'Test {item}'});await tick();assert.equal(actualFetch,0)}finally{globalThis.fetch=beforeFetch;}
assert.equal((await call(null,null)).templates,undefined);
const {marketplaceMessage,marketplacePreview}=await import('./marketplace-notification-templates.mjs');
assert.ok((await marketplaceMessage(env,category,{shop:'@everyone',item:'**Oak Log**'})).includes('Please restock** Oak Log at everyone.'));
assert.equal(marketplacePreview('order-request','{quantity}').includes('2 stacks'),true);
assert.equal(marketplacePreview('shop-inactive','{item}'),null);
console.log('Marketplace templates: owner-only, draft preview, validation, revisions, safe runtime substitution and no preview Discord delivery passed');

// Community vouches: one per member/month, anonymous to other players, staff-only tally.
globalThis.fetch=async (url,init)=>{assert.equal(init.method,'GET');if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);if(url.endsWith('/members/'+A))return Response.json({user:{id:A,username:'VerifiedOwner'},nick:'Shop Owner',roles:['wl']});if(url.endsWith('/members/'+B))return Response.json({user:{id:B,username:'VerifiedShopper'},nick:'Shopper',roles:['wl']});if(url.endsWith('/members/'+C))return Response.json({user:{id:C,username:'VerifiedOther'},nick:'Other',roles:['wl']});throw Error('Unexpected external fetch')};
const realNow=Date.now;const fixed=Date.parse('2027-01-15T12:00:00Z');Date.now=()=>fixed;
async function vouch(who,route,payload,expected=200,origin='https://justminecraft.org'){
 const r=await worker.fetch(new Request(root+'vouches/'+route,{method:payload?'POST':'GET',headers:{Origin:origin,...(who?{Cookie:'jmc_session='+who}:{}),...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})}),env);const x=await r.json();assert.equal(r.status,expected,JSON.stringify(x));return x;
}
try{
 const v={month:'2027-01',nominee:B,reason:'Helped our community build and welcome new players.'};
 await vouch(null,'mine',null,401);await vouch('timeout','mine',null,403);
 await vouch('a','inbox',null,403);await vouch('council','inbox',null,403);await vouch('eventTeam','inbox',null,403);
 await vouch('a','submit',{...v,nominee:A},400);
 await vouch('a','submit',{...v,month:'2026-12'},409);
 await vouch('a','submit',v,403,'https://example.com');
 await vouch('a','submit',{...v,reason:' '},400);
 await vouch('a','submit',v,201);
 await vouch('a','submit',{...v,nominee:C},409);
 assert.equal((await vouch('a','mine')).vouch.nominee_name,'Shopper');
 assert.equal((await vouch('b','mine')).vouch,null);
 await vouch('b','submit',{...v,nominee:A},201);
 await vouch('c','submit',v,201);
 const inbox=await vouch('owner','inbox');
 assert.equal(inbox.vouches.length,3);assert.equal(inbox.vouches.filter(x=>x.nominee_id===B).length,2);
 assert.ok(inbox.vouches.every(x=>x.voter_name&&x.reason));
 await vouch('owner','finalize',{month:'2027-01',nominees:[A,B]},409);
 Date.now=()=>Date.parse('2027-02-01T04:59:59Z');assert.equal((await vouch('a','mine')).month,'2027-01');
 Date.now=()=>Date.parse('2027-02-01T05:00:00Z');assert.equal((await vouch('a','mine')).month,'2027-02');assert.equal((await vouch('a','mine')).vouch,null);
 await vouch('a','submit',{...v,month:'2027-02'},201);
 await vouch('a','finalize',{month:'2027-01',nominees:[A,B]},403);
 await vouch('owner','finalize',{month:'2027-01',nominees:[A,A]},400);
 await vouch('owner','finalize',{month:'2027-01',nominees:[A,C]},400);
 await vouch('owner','finalize',{month:'2027-01',nominees:[A,B]});
 await vouch('owner','finalize',{month:'2027-01',nominees:[A,B]},409);
 const past=await vouch('c','inbox?month=2027-01');assert.equal(past.result.first_name,'Shop Owner');assert.equal(past.result.second_name,'Shopper');assert.equal(past.result.reviewer_name,'Chrisable');
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM deliveries').get().n,beforeQueries);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM council_deliveries').get().n,beforeCouncil);
 console.log('Community vouches: monthly Eastern rollover, one per player, privacy, no self-vouch, staff selections, immutable results, no DM delivery passed');
}finally{Date.now=realNow;globalThis.fetch=realFetch}

await call('timeout','preference',{target:'shop-updates',enabled:true},403);
await call('timeout','preference',{target:'shop-updates',enabled:false},200);
console.log('Timeout blocks notification opt-in; opt-out remains available');
