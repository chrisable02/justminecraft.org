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
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});