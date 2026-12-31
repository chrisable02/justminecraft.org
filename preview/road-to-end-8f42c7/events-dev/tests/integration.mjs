import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
import worker from '../backend/worker.mjs';
import { makeTestEnv } from './backend-env.mjs';

const site='https://justminecraft.org';
const path='/preview/road-to-end-8f42c7/';
const auth='https://auth.justminecraft.org';
const api=auth+path+'events-api/';
const users={
 one:{id:'111111111111111111',username:'FixtureOne',nickname:'FixtureOne',in_jmc_discord:true,roles:[{name:'Whitelisted'}]},
 two:{id:'222222222222222222',username:'FixtureTwo',nickname:'FixtureTwo',in_jmc_discord:true,roles:[{name:'Whitelisted'}]},
 helper:{id:'333333333333333333',username:'FixtureHelper',nickname:'FixtureHelper',in_jmc_discord:true,roles:[{name:'Helper'}]},
 mod:{id:'444444444444444444',username:'FixtureMod',nickname:'FixtureMod',in_jmc_discord:true,roles:[{name:'Moderator'},{name:'Whitelisted'}]},
 admin:{id:'555555555555555555',username:'FixtureAdmin',nickname:'FixtureAdmin',in_jmc_discord:true,roles:[{name:'Admin'},{name:'Whitelisted'}]},
 timeout:{id:'666666666666666666',username:'FixtureTimeout',nickname:'FixtureTimeout',in_jmc_discord:true,roles:[{name:'Whitelisted'},{name:'Timeout'},{name:'Admin'}]}
};
const {env,conn}=makeTestEnv(users);
const bodyFor=(action,payload={})=>JSON.stringify({action,...payload});
async function call(token,action,payload={}){
 const res=await worker.fetch(new Request(api+'action?staff=1',{method:'POST',headers:{Origin:site,'Content-Type':'application/json',Cookie:'jmc_session='+token},body:bodyFor(action,payload)}),env);
 assert.ok(res.ok,action+': '+res.status+' '+await res.clone().text()); return res.json();
}
const imageBytes=readFileSync(new URL('assets/logo.png',import.meta.url));
const read=(name)=>readFileSync(new URL(name,import.meta.url));
const mime=(p)=>p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.png')?'image/png':'application/octet-stream';
async function prepare(context,token){
 const u=users[token];
 if(u)await context.addCookies([{name:'jmc_session',value:token,url:auth,httpOnly:true,secure:true,sameSite:'None'}]);
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url()), req=route.request();
  if(url.origin===site){
   if(url.pathname===path+'events/'||url.pathname===path){
    const filename=url.pathname===path?'road.html':'events.html';
    return route.fulfill({status:200,contentType:'text/html',body:read('../frontend/'+filename)});
   }
   if(url.pathname.startsWith('/assets/')){
    const f=new URL('assets/'+url.pathname.split('/').at(-1),import.meta.url);
    if(existsSync(f))return route.fulfill({status:200,contentType:mime(url.pathname),body:readFileSync(f)});
   }
   return route.fulfill({status:200,contentType:'application/json',body:'{}'});
  }
  if(url.origin===auth&&url.pathname.startsWith(path+'events-api/')){
   const hdr=await req.allHeaders(); if(u)hdr.cookie='jmc_session='+token;hdr.origin=site;
   const fetchReq=new Request(req.url(),{method:req.method(),headers:hdr,...(req.postDataBuffer()?{body:req.postDataBuffer()}: {})});
   const res=await worker.fetch(fetchReq,env);
   return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())});
  }
  if(url.origin===auth&&url.pathname==='/me')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true','Content-Type':'application/json'},body:JSON.stringify(u?{authenticated:true,user:u}:{authenticated:false})});
  if(url.origin===auth)return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Content-Type':'application/json'},body:'{}'});
  // No real network access in test contexts; use a tiny test image for otherwise unrelated third-party assets.
  if(req.resourceType()==='image')return route.fulfill({status:200,contentType:'image/png',body:imageBytes});
  return route.fulfill({status:200,contentType:'application/json',body:'{}'});
 });
 return context.newPage();
}
function app(page){return page.locator('#eventsRoot').locator('#app')}
async function load(page,hash='voting'){const start=Date.now();await page.goto(site+path+'events/#'+hash,{waitUntil:'domcontentloaded'});await app(page).getByRole('heading',{name:'Nether Hub Design Contest'}).first().waitFor({timeout:12000});return Date.now()-start}
async function mode(phase){return call('admin','competition.settings',{competitionId:'nether-hub',title:'Nether Hub Design Contest',base:Date.now()+3600000,end:Date.now()+7200000,phase})}
function bodyWidth(page){return page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}))}

test('desktop/mobile via actual frontend and Worker on separate isolated accounts',async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
  const desktop=await browser.newContext({viewport:{width:1440,height:900}});
  const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
  const staffCtx=await browser.newContext({viewport:{width:1440,height:900}});
  const guestCtx=await browser.newContext({viewport:{width:390,height:844}});
  const p=await prepare(desktop,'one'),q=await prepare(mobile,'two'),staff=await prepare(staffCtx,'helper'),guest=await prepare(guestCtx,null);
  let pageErrors=[];for(const page of [p,q,staff,guest])page.on('pageerror',e=>pageErrors.push(String(e)));
  await mode('scheduled');
  let desktopMs=await load(p),mobileMs=await load(q);
  assert.ok(await app(p).getByText('No entries yet.',{exact:false}).count()||await app(p).getByText('No entries',{exact:false}).count());
  console.log('Empty competition DOM ready desktop',desktopMs,'ms mobile',mobileMs,'ms');
  await app(p).getByRole('button',{name:'Submit entry'}).click();
  const form=p.locator('#eventsRoot').locator('dialog form');
  await form.locator('input[name=name]').fill('Fixture Build A');
  await form.locator('textarea[name=desc]').fill('Isolated test only.');
  await form.locator('input[name=images]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:imageBytes});
  await form.getByRole('button',{name:'Submit entry'}).click();
  await app(p).getByText('Fixture Build A',{exact:true}).waitFor({timeout:15000}).catch(async e=>{console.log('FORM',await p.locator('#eventsRoot').locator('dialog').innerText().catch(()=>''),'ERRORS',pageErrors);throw e});
  assert.equal(conn.prepare('SELECT count(*) AS n FROM entries').get().n,1);
  await q.reload(); await app(q).getByText('Fixture Build A',{exact:true}).waitFor();
  await app(q).getByRole('button',{name:'Submit entry'}).click();
  const f=q.locator('#eventsRoot').locator('dialog form');
  await f.locator('input[name=name]').fill('Fixture Build B');
  await f.locator('textarea[name=desc]').fill('Another isolated test.');
  await f.locator('input[name=images]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:imageBytes});
  await f.getByRole('button',{name:'Submit entry'}).click();
  await app(q).getByText('Fixture Build B',{exact:true}).waitFor({timeout:15000});
  assert.equal(conn.prepare('SELECT count(*) AS n FROM entries').get().n,2);
  await mode('open');await p.reload();await q.reload();await guest.goto(site+path+'events/#voting');
  await app(p).getByRole('button',{name:'Rank #1'}).first().waitFor();
  const cardA=app(p).locator('article').filter({hasText:'Fixture Build A'});
  const cardB=app(p).locator('article').filter({hasText:'Fixture Build B'});
  await cardA.getByRole('button',{name:'Rank #1'}).click();
  await cardB.getByRole('button',{name:'Rank #2'}).click();
  await app(p).getByRole('button',{name:'Review vote'}).click();
  await p.locator('#eventsRoot').locator('dialog').getByRole('button',{name:'Confirm vote'}).click();
  await app(p).getByText('Fixture Build A',{exact:true}).waitFor();
  await p.waitForFunction(()=>document.querySelector('#eventsRoot').shadowRoot.querySelector('#app').innerText.includes('Saved'));
  assert.equal(conn.prepare('SELECT count(*) AS n FROM ballots').get().n,1);
  assert.equal(conn.prepare('SELECT json_array_length(choices) AS n FROM ballots').get().n,2);
  await p.reload();
  await app(p).getByRole('button',{name:/#1.*Remove/}).waitFor();
  await app(p).getByRole('button',{name:/#1.*Remove/}).click();
  await app(p).getByRole('button',{name:'Review vote'}).click();
  await p.locator('#eventsRoot').locator('dialog').getByRole('button',{name:'Confirm vote'}).click();
  await p.waitForFunction(()=>document.querySelector('#eventsRoot').shadowRoot.querySelector('#app').innerText.includes('Saved'));
  assert.equal(conn.prepare('SELECT count(*) AS n FROM ballots').get().n,1);
  assert.equal(conn.prepare('SELECT json_array_length(choices) AS n FROM ballots').get().n,1);
  await app(guest).getByRole('heading',{name:'Nether Hub Design Contest'}).waitFor();
  assert.equal(await app(guest).getByRole('button',{name:/Rank #/}).count(),0);
  assert.equal(await app(guest).getByText('Final standings').count(),0);
  await mode('closed');await staff.goto(site+path+'events/#staff');await staff.locator('#eventsRoot').getByText('Nether Hub Design Contest',{exact:true}).first().waitFor();
  await guest.reload();await app(guest).getByText('Voting is closed. Staff are reviewing the results.').waitFor();
  assert.equal(await app(guest).getByText('Final standings').count(),0);
  await mode('results');await guest.reload();await app(guest).getByText('Final standings').waitFor();
  assert.ok(await app(guest).getByText('3 points',{exact:false}).count());
  await p.goto(site+path);await p.locator('#testVoteLink').waitFor({state:'visible',timeout:12000});
  assert.ok((await p.locator('#testVoteLink').innerText()).includes('results')||(await p.locator('#testVoteLink').innerText()).includes('Results'));
  const m=await bodyWidth(q);assert.ok(m.scroll<=m.viewport+2,JSON.stringify(m));
  assert.equal(pageErrors.filter(x=>!x.includes('Unexpected token')).length,0,pageErrors.join('\n'));
 }finally{await browser.close()}
});
