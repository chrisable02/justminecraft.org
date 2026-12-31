const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {Miniflare}=require(process.env.MINIFLARE_MODULE||'miniflare');
const API='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/';
const SITE='https://justminecraft.org';
const testAuth=`export default {fetch(req){const k=(req.headers.get('Cookie')||'').split('=')[1];const u={one:{id:'111111111111111111',username:'Fixture One',in_jmc_discord:true,roles:[{name:'Whitelisted'}]},two:{id:'222222222222222222',username:'Fixture Two',in_jmc_discord:true,roles:[{name:'Whitelisted'}]},staff:{id:'333333333333333333',username:'Fixture Staff',in_jmc_discord:true,roles:[{name:'Admin'}]}}[k];return Response.json(u?{authenticated:true,user:u}:{authenticated:false})}}`;
test('Cloudflare workerd local D1 and R2 implementation',async()=>{
 const mf=new Miniflare({workers:[{name:'events',modules:true,scriptPath:path.join(__dirname,'../backend/worker.mjs'),compatibilityDate:'2026-07-30',d1Databases:{EVENTS_DB:'events-runtime-test'},r2Buckets:{EVENT_IMAGES:'events-images-test'},serviceBindings:{AUTH:'authfixture'}},{name:'authfixture',modules:true,script:testAuth,compatibilityDate:'2026-07-30'}]});
 try{
  const DB=await mf.getD1Database('EVENTS_DB','events');
  const migration=fs.readFileSync(path.join(__dirname,'../backend/migrations/0001_events.sql'),'utf8').split('\n').filter(l=>!l.startsWith('--')).join('\n');
  // D1 exec handles one complete statement per line; prepare/batch each statement to mimic migration transaction.
  await DB.batch(migration.split(/;(?=(?:[^']*'[^']*')*[^']*$)/).map(x=>x.trim()).filter(Boolean).filter(x=>!x.startsWith('PRAGMA')).map(x=>DB.prepare(x)));
  const request=(route,token,method='GET',body,type='application/json')=>mf.dispatchFetch(API+route,{method,headers:{Origin:SITE,...(token?{Cookie:'jmc_session='+token}:{}),...(body?{'Content-Type':type}:{})},...(body?{body}:{})});
  const req=async(route,token,method,body,type)=>{const r=await request(route,token,method,body,type);assert.ok(r.ok,r.status+' '+await r.clone().text());return r.json()};
  const action=(token,action,payload)=>req('action?staff=1',token,'POST',JSON.stringify({action,...payload}));
  const state=await req('state');assert.deepEqual(state.events,[]);assert.equal(state.competition.id,'nether-hub');assert.equal(state.competition.phase,'Auto');
  const setting=(phase)=>action('staff','competition.settings',{competitionId:'nether-hub',title:'Nether Hub Design Contest',phase,base:Date.now()+60000,end:Date.now()+120000});
  await setting('scheduled');
  const png=fs.readFileSync(path.join(__dirname,'assets/logo.png'));
  const upload=await req('media','one','POST',png,'image/png');
  const joined=await action('one','entry.save',{competitionId:'nether-hub',name:'Fixture entry',host:'Fixture One',desc:'Local only',photos:[upload.url]});
  const eid=joined.competition.entries[0].id;
  const photo=await request(upload.url.slice(API.length));assert.equal(photo.status,200);assert.deepEqual(Buffer.from(await photo.arrayBuffer()),png);
  await setting('open');
  await action('one','ballot.save',{competitionId:'nether-hub',choices:[eid]});
  await action('one','ballot.save',{competitionId:'nether-hub',choices:[eid]});
  assert.equal((await DB.prepare('SELECT count(*) AS n FROM ballots').first()).n,1);
  const open=await req('state','two');assert.equal(open.competition.points,undefined);assert.deepEqual(open.competition.votes,[]);
  await setting('closed');assert.equal((await req('state','two')).competition.points,undefined);
  assert.equal((await req('state?staff=1','staff')).competition.points[eid],3);
  await setting('results');assert.equal((await req('state','two')).competition.points[eid],3);
 }finally{await mf.dispose()}
});
