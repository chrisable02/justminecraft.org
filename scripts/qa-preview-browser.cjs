const {chromium}=require('playwright');
const pages=['','server-info/','rules/','world/','events/','shopping/','stats/','store/','gallery/','staff/'];
const widths=[390,768,1366,3440];
const base='https://justminecraft.org/preview/shopping-7c2e/';
const fs=require('node:fs'),pathLib=require('node:path');
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox']});
 const results=[];
 for(const w of widths) {
  const context=await browser.newContext({viewport:{width:w,height:w<=390?844:1000},ignoreHTTPSErrors:true});
  // Use production-preview origin for valid API CORS, serve branch HTML/CSS/JS locally.
  await context.route('https://justminecraft.org/**',async route=>{const u=new URL(route.request().url());let file=u.pathname.replace(/^\//,'');if(file.endsWith('/'))file+='index.html';if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:file.endsWith('.mjs')||file.endsWith('.js')?'text/javascript':undefined});return route.continue()});
  await context.route('https://auth.justminecraft.org/**', async route=>{if(!['GET','HEAD'].includes(route.request().method()))return route.abort();return route.continue()});
  for(const path of pages) {
   const page=await context.newPage();
   const errs=[];page.on('pageerror',e=>errs.push(e.message));
   try {
    await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:15000});
    await page.waitForTimeout(2500);
    const snapshot=await page.evaluate(()=>{
     const shadow=document.querySelector('#eventsRoot')?.shadowRoot;
     const root=shadow||document;
     const header=root.querySelector('.jmc-page-intro');
     const rail=root.querySelector('.jmc-rail,.rules-index,.info-jump');
     const layout=root.querySelector('.jmc-rail-layout');
     const width=document.documentElement.clientWidth;
     const overflow=document.documentElement.scrollWidth-width;
     const row=root.querySelector('.overall-table tbody tr');
     const wraps=row?[...row.cells].map((c,i)=>({i,text:c.innerText,h:c.getBoundingClientRect().height,ws:getComputedStyle(c).whiteSpace,sw:c.scrollWidth,cw:c.clientWidth})):null;
     return {width,overflow,header:header&&Math.round(header.getBoundingClientRect().height),rail:rail&&Math.round(rail.getBoundingClientRect().width),columns:layout&&getComputedStyle(layout).gridTemplateColumns,nav:document.querySelector('.nav-inner')?.getBoundingClientRect().width,wraps};
    });
    console.log(JSON.stringify({w,path:path||'home',...snapshot,errs}));
    results.push({w,path,...snapshot,errs});
   }catch(e){console.log(JSON.stringify({w,path,error:e.message}))}finally{await page.close()}
  }
  await context.close();
 }

 const fixtures=[
  {kind:'guest',id:null,roles:[],canPost:false,market:false,event:false,staff:false},
  {kind:'player',id:'111111111111111111',roles:['Whitelisted'],canPost:true,market:false,event:false,staff:false},
  {kind:'council',id:'222222222222222222',roles:['Whitelisted','Shopping Council'],canPost:true,market:true,event:false,staff:false},
  {kind:'event',id:'333333333333333333',roles:['Whitelisted','Event Team'],canPost:true,market:false,event:true,staff:false},
  {kind:'moderator',id:'444444444444444444',roles:['Whitelisted','Moderator'],canPost:true,market:false,event:false,staff:true}
 ];
 for(const f of fixtures){
  const ctx=await browser.newContext({viewport:{width:1366,height:900}});
  await ctx.route('https://justminecraft.org/**',async route=>{const u=new URL(route.request().url());let file=u.pathname.replace(/^\//,'');if(file.endsWith('/'))file+='index.html';if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:file.endsWith('.mjs')||file.endsWith('.js')?'text/javascript':undefined});return route.continue()});
  await ctx.route('https://auth.justminecraft.org/**',async route=>{
   if(!['GET','HEAD'].includes(route.request().method()))return route.abort();
   const p=new URL(route.request().url()).pathname;let body={};
   const account=f.id?{id:f.id,name:'DemoPlayer',canPost:f.canPost,isStaff:f.staff,canManage:f.market,canManageOthers:false,canManageEvents:f.event,canVote:true,canAttend:true,canReport:true}:null;
   if(p==='/me')body={authenticated:!!f.id,user:f.id?{id:f.id,username:'DemoPlayer',nickname:'DemoPlayer',in_jmc_discord:true,roles:f.roles.map((x,i)=>({id:String(i),name:x,color:0,position:0})),timed_out:false,pending:false}:null};
   else if(p.endsWith('/applications/access'))body={canApply:f.canPost,staffAdmin:f.staff,eventTeamAdmin:f.event,eventContactEnabled:true,counts:{}};
   else if(p.includes('/shopping-7c2e/api/state'))body={account,shops:[],requests:[],archivedShops:[],updates:[],shoppingRules:{body:'',revision:0},shoppingAnnouncements:[],wanted:[],preference:false,restockPreference:false,deliveryEnabled:false};
   else if(p.includes('/events-api/state'))body={account,events:[],competition:null,rsvp:{},reports:[],history:[],archive:[],serverNow:Date.now()};
   else if(p.includes('/applications/'))body={applications:[]};
   else if(p.includes('/public/members'))body={members:[]};
   else if(p.includes('/stats/podium'))body={poses:[],accounts:[]};
   return route.fulfill({status:200,json:body,headers:{'Access-Control-Allow-Origin':'https://justminecraft.org','Access-Control-Allow-Credentials':'true'}})
  });
  const result={kind:f.kind};
  for(const pagePath of ['shopping/','events/','staff/']){
   const page=await ctx.newPage();
   try{
    await page.goto(base+pagePath,{waitUntil:'domcontentloaded',timeout:15000});
    if(pagePath==='shopping/') await page.getByRole('heading',{name:'All Shops',exact:true}).waitFor({state:'visible',timeout:8000});
    if(pagePath==='events/') await page.getByRole('heading',{name:'Upcoming Events',exact:true}).waitFor({state:'visible',timeout:8000}).catch(()=>{});
    if(pagePath==='staff/') await page.waitForTimeout(1500);
    result[pagePath]={manage:await page.getByRole('button',{name:'Manage',exact:true}).count()||await page.getByRole('link',{name:'Manage',exact:true}).count(),manageVisible:await page.getByRole('button',{name:'Manage',exact:true}).first().isVisible().catch(()=>false)||await page.getByRole('link',{name:'Manage',exact:true}).first().isVisible().catch(()=>false),staffMain:await page.locator('#staffMain').isVisible().catch(()=>false),staffNav:await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('link',{name:'Staff',exact:true}).isVisible().catch(()=>false)};
   }catch(e){result[pagePath]={error:e.message}}finally{await page.close()}
  }
  console.log('ROLE '+JSON.stringify(result));await ctx.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});