const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const folder=__dirname;const events=fs.readFileSync(folder+'/events.html','utf8'),road=fs.readFileSync(folder+'/road.html','utf8');
const ORIGIN='https://justminecraft.org/preview/road-to-end-8f42c7';
const API='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/';
const fixture=()=>({account:{id:'fixture-user',name:'FixtureUser',isStaff:true,canPost:true,canVote:true,canAttend:true,canReport:true},events:[{id:'fixture-event',revision:2,name:'Fixture event',owner:'fixture-user',host:'FixtureUser',desc:'Fixture activity',cat:['Building'],server:'Survival',dim:'Any',co:'',coords:'',rules:'',prize:'',photo:null,start:Date.now()+300000,duration:60,cap:5,guests:[],updates:[]}],rsvp:{},reports:[{id:'fixture-report',eventId:'fixture-event',reason:'Other',message:'Fixture report',by:'FixtureUser',at:Date.now()}],history:[{action:'entry.save',by:'FixtureUser',at:Date.now(),detail:'Fixture'}],competition:{id:'nether-hub',revision:3,ballotRevision:0,title:'Nether Hub Design Contest',base:Date.now()-60000,end:Date.now()+3600000,phase:'open',effectivePhase:'open',entries:[{id:'fixture-1',revision:4,name:'My entry',owner:'fixture-user',host:'FixtureUser',desc:'Fixture design',photos:[]},{id:'fixture-2',revision:5,name:'Other entry',owner:'fixture-other',host:'OtherUser',desc:'Fixture design',photos:[]}],order:['fixture-1','fixture-2'],votes:[],points:{'fixture-1':0,'fixture-2':0},ballotCount:0},archive:[{id:'fixture-archive',title:'Historical fixture',winners:['One','Two','Three']}],serverNow:Date.now()});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox']});let count=0;
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const context=await browser.newContext({viewport,ignoreHTTPSErrors:true});
 let state=fixture(),outage=false,staff=true,lastAction,errors=[];
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{let req=route.request(),url=req.url();
 if(url.startsWith(API)){
  if(outage)return route.fulfill({status:503,headers:{'access-control-allow-origin':'https://justminecraft.org','access-control-allow-credentials':'true'},contentType:'application/json',body:'{"error":"Fixture outage"}'});
  const headers={'access-control-allow-origin':'https://justminecraft.org','access-control-allow-credentials':'true','access-control-allow-headers':'content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(req.method()==='POST'){
    lastAction=req.postDataJSON();
    if(lastAction.action==='ballot.save'){assert.equal(lastAction.expectedRevision,state.competition.ballotRevision);state.competition.votes=lastAction.choices;state.competition.ballotRevision++}
    if(lastAction.action==='rsvp'){state.rsvp[lastAction.id]=lastAction.status;state.events[0].guests=['FixtureUser']}
    if(lastAction.action==='entry.withdraw'){state.competition.entries=state.competition.entries.filter(e=>e.id!==lastAction.id);state.competition.order=state.competition.order.filter(id=>id!==lastAction.id)}
    if(lastAction.action==='competition.settings'){Object.assign(state.competition,lastAction,{effectivePhase:lastAction.phase})}
    if(lastAction.action==='report.resolve')state.reports=[];
  }
  let body=structuredClone(state);
  if(!url.includes('staff=1')){body.reports=[];body.history=[];if(body.competition.phase!=='results')delete body.competition.points}
  if(url.includes('roadmap'))body={competition:{...state.competition,hasBallot:state.competition.votes.length>0},events:state.events,serverNow:state.serverNow};
  return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)})
 }
 if(url===ORIGIN+'/events/')return route.fulfill({status:200,contentType:'text/html',body:events});
 if(url===ORIGIN+'/')return route.fulfill({status:200,contentType:'text/html',body:road});
 if(url.includes('/assets/jmc-auth.js'))return route.fulfill({status:200,contentType:'application/javascript',body:'window.jmcStaffView='+staff+';document.dispatchEvent(new Event("jmc:staff-view"));'});
 if(req.resourceType()==='script')return route.fulfill({status:200,contentType:'application/javascript',body:''});
 return route.fulfill({status:200,body:''})
 });
 const app=()=>page.locator('#eventsRoot').locator('#app');
 const go=async hash=>{await page.evaluate(h=>{location.hash=h},hash);await page.waitForTimeout(300)};
 await page.goto(ORIGIN+'/events/');await app().getByText('Fixture event',{exact:true}).first().waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await go('#voting');await app().getByText('My entry',{exact:true}).waitFor();
 await app().getByRole('button',{name:'Rank #1'}).first().click();await app().getByRole('button',{name:'Review vote'}).click();await page.locator('#eventsRoot').getByRole('button',{name:'Confirm vote'}).click();await app().getByText('✓ Saved').waitFor();
 assert.deepEqual(lastAction.choices,['fixture-1']);count++;
 await app().getByRole('button',{name:'Rank #2'}).click();await app().getByRole('button',{name:'Review vote'}).click();await page.locator('#eventsRoot').getByRole('button',{name:'Confirm vote'}).click();await app().getByText('✓ Saved').waitFor();
 assert.deepEqual(lastAction.choices,['fixture-1','fixture-2']);count++;
 await go('#staff');await app().getByText('Staff-only standings preview').waitFor();count++;
 await app().getByText('Competition settings').click();await app().locator('select[name=phase]').selectOption('scheduled');
 await app().getByRole('button',{name:'Save settings'}).click();await page.waitForTimeout(500);assert.equal(lastAction.phase,'scheduled');assert.equal(lastAction.revision,3);count++;
 await go('#voting');await app().getByRole('button',{name:'Withdraw entry'}).click();await page.locator('#eventsRoot').getByRole('button',{name:'Withdraw',exact:true}).click();await app().getByRole('button',{name:'Submit entry'}).waitFor();assert.equal(lastAction.id,'fixture-1');assert.equal(lastAction.revision,4);count++;
 await go('#event/fixture-event');await app().getByRole('button',{name:'Going',exact:true}).click();await app().getByRole('button',{name:'✓ Going'}).waitFor();count++;
 await go('#staff/reports');await app().getByRole('button',{name:'Resolve'}).click();await app().getByText('No open reports').waitFor();count++;
 await go('#staff/history');await app().getByText('entry.save',{exact:true}).waitFor();count++;
 await go('#past');await app().getByText('Announced winners (order and vote totals not available)').waitFor();count++;
 for(const mode of ['Auto','open','closed','results']){
  state.competition.phase=mode;state.competition.effectivePhase=mode==='Auto'?'open':mode;
  await page.reload();await app().locator('h2').first().waitFor();
  await go('#voting');assert.equal(await app().getAttribute('data-phase'),mode==='Auto'?'open':mode);count++;
 }
 // regular player receives no private standings on closed mode
 staff=false;state.competition.phase='closed';state.competition.effectivePhase='closed';
 await page.reload();await app().locator('h2').first().waitFor();await go('#staff');assert.equal(await page.evaluate(()=>location.hash),'#overview');count++;
 // outage fail closed, no sample events or synthetic counts
 outage=true;await page.reload();await app().getByText('Events temporarily unavailable').waitFor();assert(!await app().getByText('Fixture event',{exact:true}).count());count++;
 outage=false;state.competition.phase='open';state.competition.effectivePhase='open';
 await page.goto(ORIGIN+'/');await page.locator('#testVoteLink').waitFor({state:'visible'});assert((await page.locator('#testVoteLink').textContent()).match(/ballot|Vote now/));await page.getByText('Fixture event',{exact:true}).waitFor();count++;
 console.log('Viewport',viewport.width,'Checks',count,'page errors',errors);
 if(errors.length)throw Error(errors.join('\n'));
 await context.close();
}
await browser.close();console.log('PASS '+count+' fixture checks');
})().catch(e=>{console.error(e);process.exit(1)});
