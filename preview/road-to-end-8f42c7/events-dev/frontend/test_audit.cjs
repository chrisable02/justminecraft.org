const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const events=fs.readFileSync(__dirname+'/events.html','utf8'),road=fs.readFileSync(__dirname+'/road.html','utf8');
const ORIGIN='https://justminecraft.org/preview/road-to-end-8f42c7',API='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/';
const inject='<img src=x onerror=window.pwned=1>';
const fixture=()=>{
 const event=(id,name,cat)=>({id,name,host:'Fixture',owner:'111111111111111111',desc:inject,cat:[cat],server:'Survival',dim:'Any',co:'',coords:'',rules:'',prize:'',photo:'javascript:window.pwned=1',start:Date.now()+86400000,duration:60,cap:0,guests:['Fixture',inject],updates:[inject],revision:5,standings:['Earlier champion'],recap:'Earlier recap'});
 return {account:{id:'111111111111111111',name:'Fixture',canPost:true,isStaff:true,canVote:true,canAttend:true,canReport:true},events:[event('a','Building '+inject,'Building'),event('b','PvP fixture','PvP')],rsvp:{},reports:[{id:'report-1',eventId:'a',reason:'Other',message:inject,by:'Fixture',at:Date.now()}],history:[],competition:{id:'nether-hub',title:'Renamed Nether Hub',phase:'open',effectivePhase:'open',revision:6,ballotRevision:2,base:Date.now()-60000,end:Date.now()+86400000,entries:[{id:'entry-1',name:'First '+inject,host:'Fixture',owner:'111111111111111111',desc:inject,photos:['https://evil.test/uploads/a.png'],revision:4},{id:'entry-2',name:'Second',host:'Second',owner:'222222222222222222',desc:'Fixture',photos:[],revision:1}],order:['entry-1','entry-2'],votes:['entry-1'],points:{'entry-1':0,'entry-2':0},ballotCount:0},archive:[{id:'history-name',title:inject,winners:[inject]}],serverNow:Date.now()}
};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox']});let count=0;
for(const viewport of [{width:1440,height:900},{width:320,height:720}]){
 const context=await browser.newContext({viewport,ignoreHTTPSErrors:true,hasTouch:viewport.width===320,isMobile:viewport.width===320});
 let state=fixture(),lastAction,errors=[],outage=false,actionDelay=0,apiFetches=0,authStaff=true;
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=req.url();
  if(url.startsWith(API)){
   const headers={'access-control-allow-origin':'https://justminecraft.org','access-control-allow-credentials':'true','access-control-allow-headers':'content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(outage)return route.fulfill({status:503,headers,contentType:'application/json',body:'{"error":"Temporary fixture outage"}'});
   if(req.method()==='POST'){
    lastAction=req.postDataJSON();
    if(actionDelay)await new Promise(r=>setTimeout(r,actionDelay));
    if(lastAction.action==='ballot.save'){
     if(lastAction.expectedRevision!==state.competition.ballotRevision)return route.fulfill({status:409,headers,contentType:'application/json',body:'{"error":"Ballot changed in another session."}'});
     state.competition.votes=lastAction.choices;state.competition.ballotRevision++;
    }
    if(lastAction.action==='event.save'){
     const e=state.events.find(e=>e.id===lastAction.id);
     Object.assign(e,lastAction.event);e.revision++; 
    }
    if(lastAction.action==='report.resolve')state.reports=[];
   }else apiFetches++;
   let body=structuredClone(state);body.serverNow=Date.now();
   if(!url.includes('staff=1')){body.reports=[];body.history=[];if(body.competition.phase!=='results')delete body.competition.points}
   if(url.includes('roadmap'))body={competition:{...state.competition,hasBallot:state.competition.votes.length>0},events:state.events,serverNow:Date.now()};
   return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)})
  }
  if(url===ORIGIN+'/events/')return route.fulfill({status:200,contentType:'text/html',body:events});
  if(url===ORIGIN+'/')return route.fulfill({status:200,contentType:'text/html',body:road});
  if(url.includes('/assets/jmc-auth.js'))return route.fulfill({status:200,contentType:'application/javascript',body:'window.jmcStaffView='+authStaff+';document.dispatchEvent(new Event("jmc:staff-view"));'});
  if(req.resourceType()==='script')return route.fulfill({status:200,contentType:'application/javascript',body:''});
  return route.fulfill({status:200,body:''})
 });
 const root=()=>page.locator('#eventsRoot'),app=()=>root().locator('#app');
 const go=async hash=>{await page.evaluate(h=>{location.hash=h},hash);await page.waitForTimeout(300)};
 const stable=async()=>{await page.waitForTimeout(350)};
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.goto(ORIGIN+'/events/');await app().getByText('Renamed Nether Hub',{exact:true}).waitFor();
 // Untrusted event/entry/report/archive text remains literal; no user-defined HTML or media origin.
 assert.equal(await page.evaluate(()=>window.pwned),undefined);
 assert.equal(await root().locator('[onerror*="window.pwned"]').count(),0);
 await go('#voting');assert.equal(await app().locator('img[src*="evil.test"]').count(),0);
 assert.equal(await root().locator('[onerror*="window.pwned"]').count(),0);await noOverflow();count++;
 await go('#event/a');assert.equal(await root().locator('[onerror*="window.pwned"]').count(),0);
 assert.equal(await app().locator('img[src*="javascript"]').count(),0);assert.equal(await root().locator('img[src*="mc-heads.net/avatar/"]').count(),1);count++;
 // Category navigation must update within the same community route.
 await go('#community/3');await app().getByText('Building '+inject,{exact:true}).waitFor();assert.equal(await app().getByText('PvP fixture',{exact:true}).count(),0);
 await go('#community/0');await app().getByText('PvP fixture',{exact:true}).waitFor();assert.equal(await app().getByText('Building '+inject,{exact:true}).count(),0);count++;
 // An unchanged refresh does not destroy the focused editor/search field or its text.
 const search=app().getByRole('textbox',{name:'Search'});await search.fill('PvP');await search.focus();
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await stable();
 assert.equal(await search.inputValue(),'PvP');assert.equal(await search.evaluate(e=>e.getRootNode().activeElement===e),true);count++;
 // Concurrent ballot change must preserve stale draft's original revision and reject the save.
 await go('#voting');await app().getByRole('button',{name:'Rank #2'}).click();
 assert.equal(await app().getByRole('button',{name:'✓ #2 · Remove'}).getAttribute('aria-pressed'),'true'); 
 state.competition.ballotRevision=3;state.competition.votes=['entry-2']; 
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await stable();
 await app().getByRole('button',{name:'Review vote'}).click();await root().getByRole('button',{name:'Confirm vote'}).click();
 await root().getByText('Ballot changed in another session.').waitFor();assert.equal(lastAction.expectedRevision,2);
 await root().getByRole('button',{name:'Reload latest'}).click();await app().getByText('✓ Saved').waitFor();
 assert.equal(await app().getByRole('button',{name:'✓ #1 · Remove'}).count(),1);count++;
 // Zero ballots must not give fictional trophies and ordinary user sees actual zero count only if published.
 state.competition.phase=state.competition.effectivePhase='results';state.competition.ballotCount=0;state.competition.points={'entry-1':0,'entry-2':0};
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await app().getByText(/No ballots were cast/).waitFor();
 assert.equal(await app().getByText(/🥇/).count(),0);count++;
 // Staff edits preserve hidden/unchanged metadata and carry revision.
 const event=state.events[0];event.photo=null;
 await go('#edit/a');await app().locator('#eventForm').waitFor();
 const name=app().locator('input[name=name]');await name.fill('Revised event');
 // wait for a quiet refresh while the form is focused; it must remain intact.
 await name.focus();state.events[0].revision=5;
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await stable();assert.equal(await name.inputValue(),'Revised event');
 await app().getByRole('button',{name:'Save event'}).click();await app().getByText('Revised event',{exact:true}).waitFor({timeout:3000});
 assert.equal(lastAction.event.revision,5);assert(!Object.hasOwn(lastAction.event,'standings'));assert(!Object.hasOwn(lastAction.event,'recap'));count++;
 // Show no private report content after Staff View toggled off even during mutation.
 await go('#staff/reports');await app().getByText(inject,{exact:true}).waitFor();actionDelay=600;
 await app().getByRole('button',{name:'Resolve'}).click();await page.evaluate(()=>{window.jmcStaffView=false;document.dispatchEvent(new Event('jmc:staff-view'))});
 await page.waitForTimeout(800);assert.equal(await root().getByRole('link',{name:'Manage'}).count(),0);assert.equal(await app().getByText('No open reports').count(),0);count++;
 // Role loss is a fail-closed transition; no stale create link or form after refresh.
 state.account={...state.account,isStaff:false,canPost:false,canVote:false,canAttend:false,canReport:false};
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await stable();assert.equal(await root().getByRole('link',{name:/Create event/}).count(),0);count++;
 // Stable official route remains linked even after admin renames the title.
 await page.goto(ORIGIN+'/');await page.locator('#testVoteLink').waitFor({state:'visible'});assert.equal(await page.locator('#testVoteLink').textContent(),'View results');count++;
 assert.equal(await page.evaluate(()=>window.pwned),undefined);await noOverflow();
 console.log('Viewport',viewport.width,'audit checks',count,'page errors',errors,'api fetches',apiFetches);
 assert.deepEqual(errors,[]);
 await context.close();
}
await browser.close();console.log('PASS '+count+' audit checks');
})().catch(e=>{console.error(e);process.exit(1)});
