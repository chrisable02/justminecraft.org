import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('./migrations/0001_shopping.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0002_services_activity.sql',import.meta.url),'utf8')+readFileSync(new URL('./migrations/0003_photos_stock_units.sql',import.meta.url),'utf8'));
const db={prepare(query){return {bind(...params){return {async first(){return sql.prepare(query).get(...params)||null},async run(){return {meta:{changes:Number(sql.prepare(query).run(...params).changes)}}},async all(){return {results:sql.prepare(query).all(...params)}}}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts){try{out.push(await s.all())}catch(e){throw e} // SQLite all supports mutations, but report changes separately below
 }sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
// Accurate D1 batch metadata, even for INSERT/UPDATE without RETURNING.
db.batch=async stmts=>{sql.exec('BEGIN');try{const out=[];for(const s of stmts){const r=await s.all();out.push({...r,meta:{changes:sql.prepare('SELECT changes() AS n').get().n}})}sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}};
const A='111111111111111111',B='222222222222222222',C='333333333333333333',OWNER='439974580665188363';
const users={a:{id:A,nickname:'Shop Owner',roles:[{name:'Whitelisted'}]},b:{id:B,nickname:'Shopper',roles:[{name:'Whitelisted'}]},c:{id:C,nickname:'Other',roles:[{name:'Whitelisted'},{name:'Moderator'}]},owner:{id:OWNER,nickname:'Chrisable',roles:[{name:'Whitelisted'},{name:'Admin'}]},timeout:{id:B,nickname:'Timeout',roles:[{name:'Whitelisted'}],timed_out:true}};
let botCalls=0;
const env={SHOP_DB:db,DELIVERY_ENABLED:'false',JMC_REMINDER_BOT_TOKEN:'test-only',JMC_REMINDER_GUILD_ID:'544551059993919497',AUTH:{async fetch(req){const token=req.headers.get('Cookie')?.split('=')[1],u=users[token];return Response.json({authenticated:!!u,user:u?{...u,in_jmc_discord:true}:null})}}};
const realFetch=globalThis.fetch;globalThis.fetch=async url=>{botCalls++;if(url.endsWith('/roles'))return Response.json([{id:'wl',name:'Whitelisted'}]);if(url.endsWith('/members/'+A))return Response.json({user:{id:A,username:'VerifiedOwner'},nick:'Shop Owner',roles:['wl']});throw Error('Unexpected external fetch')};
const root='https://auth.justminecraft.org/preview/shopping-7c2e/api/';
async function call(who,action,data={},expected=200,origin='https://justminecraft.org'){
 const r=await worker.fetch(new Request(root+(action?'action':'state'),{method:action?'POST':'GET',headers:{Origin:origin,...(who?{Cookie:'jmc_session='+who}:{}),...(action?{'Content-Type':'application/json'}:{})},body:action?JSON.stringify({action,...data}):undefined}),env);
 const x=await r.json();assert.equal(r.status,expected,JSON.stringify(x));return x;
}
const shop={name:'Lumber Yard',description:'Logs',location:'X: 1 Z: 2',category:'Blocks',bulk:true,custom:true,items:[{name:'Oak Logs',item_id:'oak_log',price:1,quantity:64,stock:'out'}]};
await call(null,'shop.save',shop,401);await call('timeout','shop.save',shop,403);await call('a','shop.save',shop,403,'https://example.com');
let s=await call('a','shop.save',shop);const listing=s.shops[0],item=listing.items[0];assert.equal(listing.owner,A);assert.equal(item.name,'Oak Logs');assert.equal(item.stock,'unknown');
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
s=await call('a','shop.save',{...shop,name:'Player Edited',id:assigned.id,revision:1,items:[{...shop.items[0],id:assigned.items[0].id}]});assert.equal(s.shops.find(x=>x.id===assigned.id).name,'Player Edited');
await call('c','shop.remove',{id:assigned.id,revision:2},403);
await call('owner','shop.remove',{id:assigned.id,revision:2});
assert.equal((await call(null,null)).shops.length,1);assert.equal(sql.prepare('SELECT count(*) AS n FROM deliveries').get().n,0);assert.equal(botCalls,2);
const big={...shop,name:'Large Catalog',items:Array.from({length:110},(_,k)=>({name:'Item '+k,item_id:'oak_log',price:2,quantity:64,stock:'in'})).concat([{name:'Terraforming',type:'service',unit:'Quote',item_id:'',price:0,quantity:1,stock:'in'}])};
s=await call('a','shop.save',big);const large=s.shops.find(x=>x.name==='Large Catalog');assert.equal(large.items.length,111);assert.ok(s.updates.some(x=>x.kind==='new'&&x.shop_id===large.id));
const service=large.items.find(x=>x.type==='service');assert.equal(service.unit,'Quote');await call('b','request.create',{shop_id:large.id,item_id:service.id,kind:'restock'},400);await call('b','request.create',{shop_id:large.id,item_id:service.id,kind:'bulk',quantity:1,note:'Terraform my island'});
s=await call('a','shop.save',{...big,id:large.id,revision:1,items:large.items.map(i=>({...i,stock:i.id===service.id?'out':i.stock}))});assert.equal(s.shops.find(x=>x.id===large.id).items.length,111);assert.ok(s.updates.some(x=>x.kind==='stock'&&x.summary.includes('Terraforming')));
assert.equal(s.shops.find(x=>x.id===large.id).created,large.created);
globalThis.fetch=realFetch;
console.log('Passed ownership, delegated listings, role gates, origin, request deduplication, private history, inventory revisions, moderation and preview delivery checks.');
