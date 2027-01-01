import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('./migrations/0001_shopping.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0002_services_activity.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0003_photos_stock_units.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0004_structured_shop_details.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0005_listing_types.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0006_shop_coowners.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0007_shop_drafts.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0008_listing_order.sql',import.meta.url),'utf8'));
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
s=await call('a','shop.save',{...shop,name:'Player Edited',categories:['Food & Farming','Other'],location_details:{mode:'physical',dimension:'nether',x:-300,y:null,z:452},id:assigned.id,revision:1,items:[{...shop.items[0],id:assigned.items[0].id}]});assert.equal(s.shops.find(x=>x.id===assigned.id).name,'Player Edited');assert.deepEqual(s.shops.find(x=>x.id===assigned.id).categories,['Food & Farming','Other']);assert.equal(s.shops.find(x=>x.id===assigned.id).location,'X: -300, Z: 452');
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

globalThis.fetch=realFetch;
console.log('Passed ownership, delegated listings, role gates, origin, request deduplication, private history, inventory revisions, moderation and preview delivery checks.');

// Listing order persists for public shops and changing only order does not create a stock update.
let orderState=await call('a',null);let reorderShop=orderState.shops.find(x=>x.name==='Large Catalog');const reordered=[...reorderShop.items].reverse();const priorUpdates=orderState.updates.length;
orderState=await call('a','shop.save',{...big,id:reorderShop.id,revision:reorderShop.revision,items:reordered});
assert.deepEqual(orderState.shops.find(x=>x.id===reorderShop.id).items.map(x=>x.id),reordered.map(x=>x.id));
assert.deepEqual((await call(null,null)).shops.find(x=>x.id===reorderShop.id).items.map(x=>x.id),reordered.map(x=>x.id));
assert.equal(orderState.updates.length,priorUpdates);
console.log('Listing order persistence passed');
