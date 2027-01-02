const {readFileSync}=require('fs'), assert=require('assert/strict');
const source=readFileSync(__dirname+'/shopping.js','utf8');
class El{
 constructor(tag,cls='',text=''){this.tagName=tag;this.className=cls;this.children=[];this.attrs={};this.hidden=false;this.style={};this._text=String(text??'');}
 setAttribute(k,v){this.attrs[k]=v}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=[...children]}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('')}
 set textContent(s){this._text=String(s);this.children=[]}
 querySelectorAll(cls){let found=[];for(const c of this.children){if(!(c instanceof El))continue;if(cls.startsWith('.')?c.className===cls.slice(1):c.tagName===cls)found.push(c);found.push(...c.querySelectorAll(cls))}return found}
 querySelector(cls){return this.querySelectorAll(cls)[0]}
 focus(){}
 dispatchEvent(){return true}
 addEventListener(type,fn){this["on"+type]=fn}
 checkValidity(){return true}
 closest(){return this}
 removeAttribute(k){delete this.attrs[k]}
}
const node=(...args)=>new El(...args), document={createTextNode:s=>s};
const helpers=source.slice(source.indexOf('function normalizeCouncilRules('),source.indexOf('function councilPanel('));
const render=Function('node','document',helpers+';return councilRulesDocument')(node,document);
let result=render('**Testing heading**\n1. First rule\n2. **Second** with <script> demo & **bold**.\n\nA note.');
assert.deepEqual(result.querySelectorAll('h4').map(x=>x.textContent),['Testing heading']);
assert.deepEqual(result.querySelectorAll('.council-rule-number').map(x=>x.textContent),['1.','2.']);
assert.equal(result.querySelectorAll('script').length,0);assert.ok(result.textContent.includes('<script>'));
assert.deepEqual(result.querySelectorAll('strong').map(x=>x.textContent),['Second','bold']);
result=render('**Testing heading**\n3. **A numbered heading**\n4a) Rule one  4b) Rule two\n**Extra** details following\n[Link](https://example.com)');
assert.deepEqual(result.querySelectorAll('h4').map(x=>x.textContent),['Testing heading','3. A numbered heading']);
assert.deepEqual(result.querySelectorAll('.council-rule-number').map(x=>x.textContent),['4a)','4b)']);
assert.ok(result.textContent.includes('Extra details following'));assert.ok(result.textContent.includes('Link'));
const m=source.match(/function filter\(\)\{const term=normalized\(q\.value\),words=.*?;\}results\.replaceChildren/s);
assert.ok(m);const q={value:'oak fence'};
const normalized=s=>String(s||'').toLowerCase().replace(/[_-]/g,' ').trim();
const catalogEntries=[['dark_oak_fence','Dark Oak Fence'],['dark_oak_fence_gate','Dark Oak Fence Gate'],['oak_fence','Oak Fence'],['oak_fence_gate','Oak Fence Gate'],['pale_oak_fence','Pale Oak Fence']];
const order=Function('normalized','catalogEntries','q',m[0].replace('results.replaceChildren','return found}')+';return filter()')(normalized,catalogEntries,q);
assert.deepEqual(order.map(x=>x[0]),['oak_fence','oak_fence_gate','dark_oak_fence','dark_oak_fence_gate','pale_oak_fence']);
const initial=source.match(/const oldListings=new Map[\s\S]*?const shop=\{/)[0].replace('  const shop={','return items;');
let seq=0;const local={requests:[{shop_id:'s',item_id:'a',status:'open'},{shop_id:'s',item_id:'b',status:'accepted'},{shop_id:'s',item_id:'c',status:'completed'},{shop_id:'s',item_id:'d',status:'open'},{shop_id:'s2',item_id:'d',status:'open'}]};
const old={id:'s',items:[{id:'a',item_id:'oak_fence',name:'Oak Fence',listing_kind:'vanilla',stock:'in'},{id:'b',item_id:'',name:'Custom A',listing_kind:'custom',stock:'out'},{id:'c',item_id:'',name:'Retired',listing_kind:'custom',stock:'unknown'},{id:'d',item_id:'',name:'Deleted',listing_kind:'custom',stock:'out'}]};
const data={items:[{id:'a',item_id:'oak_fence',name:'Oak Fence',listing_kind:'vanilla',price:1},{id:'b',item_id:'',name:'Custom B',listing_kind:'custom'},{id:'c',item_id:'oak_fence',name:'Oak Fence',listing_kind:'vanilla'}]};
const items=Function('old','data','local','listingKind','marketId',initial)(old,data,local,i=>i.listing_kind,()=>String(++seq));
assert.equal(items[0].id,'a');assert.equal(items[0].stock,'in');assert.notEqual(items[1].id,'b');assert.equal(items[1].stock,'unknown');assert.notEqual(items[2].id,'c');assert.deepEqual(local.requests.map(x=>x.status),['open','cancelled','completed','cancelled','open']);
console.log('Rules markup, escaped script, standard and Discord list formatting, picker exact match ordering, demo item identity/stock/request retirement: passed');

const cleanSource=source.slice(source.indexOf('function seed()'),source.indexOf('let local=seed()'));
const clean=Function('unitFor',cleanSource+';return {seed,cleanPreviewData}')(i=>i.quantity_unit||1);
assert.deepEqual(clean.seed().shops,[]);
const oldData={shops:[{id:'example-wood',owner:'preview-owner',owner_name:'Oakbound',items:[]},{id:'qa',owner:'preview-shopper',items:[]},{id:'real-draft',owner:'preview-import-rapa81',owner_name:'Rapa81',draft:true,items:[],coowners:[]},{id:'real-shop',owner:'439974580665188363',owner_name:'Chrisable',items:[],coowners:[{id:'preview-owner',name:'Oakbound'}]}],requests:[{shop_id:'example-wood',requester:'439974580665188363'},{shop_id:'real-shop',requester:'preview-other'},{shop_id:'real-shop',requester:'439974580665188363'}],updates:[{shop_id:'example-wood',id:'seed-update'},{shop_id:'real-shop',id:'real-update'}],prefs:{'preview-shopper':true,'439974580665188363':true},wanted:[{id:'demo-wanted-dye',requester:'preview-builder'},{id:'real-wanted',requester:'439974580665188363',offers:[{account_id:'preview-owner'},{account_id:'617270029892845568'}]}],shoppingRules:{body:'Actual rules',author_name:'spookip'},shoppingAnnouncements:[{id:'example-council-update'},{id:'real-announcement',author_name:'spookip'}]};
const cleanData=clean.cleanPreviewData(oldData);
assert.deepEqual(cleanData.shops.map(s=>s.id),['real-draft','real-shop']);assert.equal(cleanData.shops[1].coowners.length,0);assert.equal(cleanData.requests.length,1);assert.equal(cleanData.updates.length,1);assert.equal(cleanData.wanted.length,1);assert.equal(cleanData.wanted[0].offers.length,1);assert.deepEqual(cleanData.prefs,{'439974580665188363':true});assert.equal(cleanData.shoppingRules.body,'Actual rules');assert.equal(cleanData.shoppingAnnouncements.length,1);
assert.equal(clean.cleanPreviewData({...clean.seed(),shoppingRules:{body:'These are example rules for the preview. The Shopping Council can add the actual Shopping District rules here.'}}).shoppingRules.body,'');
const playerLabel=Function('node','window','seasonMemberUUIDs',source.slice(source.indexOf('function playerLabel('),source.indexOf('function ownersLabel('))+';return playerLabel')(node,{jmcSkin:(img,name,size)=>{img.actualName=name;img.actualSize=size}},new Map());
assert.equal(playerLabel('Rapa81','preview-import-rapa81').children[0].actualName,'Rapa81');
assert.equal(playerLabel('Chrisable','439974580665188363').children[0].actualSize,20);
assert.equal(playerLabel('Unknown Player','N/A').children[0].actualName,undefined);
assert.ok(!source.includes('QA_ROLE'));
console.log('Clean launch, legacy test data cleanup, preservation of real drafts and records, shared player head renderer: passed');

const directorySource=source.slice(source.indexOf('function previewDirectoryMembers('),source.indexOf('function seasonPlayerIndex('));
const directory=Function(directorySource+';return previewDirectoryMembers')();
const eligible=directory([{minecraft_name:'FlyNCry',roles:[{name:'Whitelisted'}]},{minecraft_name:'Rapa81',roles:['Whitelisted']},{minecraft_name:'NotWhitelisted',roles:['Member']},{minecraft_name:'Restricted',roles:['Whitelisted','Timed Out']},{minecraft_name:'bad name',roles:['Whitelisted']}],[{id:'existing',name:'Rapa81'}]);
assert.deepEqual(eligible,[{id:'preview-import-flyncry',name:'FlyNCry'},{id:'existing',name:'Rapa81'}]);
assert.ok(source.includes('await findMembers(term)'));
console.log('Preview directory eligibility, stable identities, existing owner preservation: passed');

const councilUi=source.slice(source.indexOf('function councilSummary('),source.indexOf('function editRules('));
assert.ok(councilUi.includes("btn('View Rules',showCouncilRules"));
assert.ok(councilUi.includes("open('Shopping Rules')"));
assert.ok(councilUi.includes("open('Shopping Announcements')"));
assert.ok(!source.includes("tab='council'"));
assert.ok(!source.includes("tab==='council'"));
console.log('Council rules and announcements open existing dialog; obsolete council page removed: passed');

const seasonHelpers=source.slice(source.indexOf('function seasonPlayerIndex('),source.indexOf('async function findMembers('));
const season=Function(seasonHelpers+';return {seasonPlayerIndex,inSeason}')();
const index=season.seasonPlayerIndex({players:[{name:'FlyNCry',uuid:'aabbccdd-1122-4455-8899-aabbccddeeff'},{name:'invalid',uuid:'not-an-id'}]});
assert.equal(index.get('flyncry'),'aabbccdd112244558899aabbccddeeff');
assert.deepEqual(season.inSeason([{name:'FlyNCry'},{name:'NeverJoined'},{name:'FLYNCRY'}],index),[{name:'FlyNCry'},{name:'FLYNCRY'}]);
assert.ok(!index.has('invalid'));
console.log('Season 7 Stats filter excludes players who have not joined; case-insensitive matches: passed');

const coownerSource=source.slice(source.indexOf('function coownerFields('),source.indexOf('async function importDiscordShopDrafts('));
const makeCoowner=Function('node','field','btn','playerLabel',coownerSource+';return coownerFields')(node,()=>[node('label'),Object.assign(node('input'),{value:''})],(text,fn,cls)=>Object.assign(node('button',cls,text),{onclick:fn}),playerLabel);
const coowner=makeCoowner({coowners:[{id:'b',name:'BaconBro_22'}]},()=> 'a');
const chip=coowner.box.querySelector('.coowner-chip');assert.equal(chip.tagName,'span');assert.equal(chip.children[0].textContent,'BaconBro_22');const remove=chip.querySelector('.coowner-remove');assert.equal(remove.attrs['aria-label'],'Remove BaconBro_22');assert.ok(remove.innerHTML.includes('<svg'));remove.onclick();assert.deepEqual(coowner.ids(),[]);
console.log('Co-owner pill and separate accessible remove button: passed');

assert.ok(source.includes("cancel,remove,node('span','editor-action-spacer'),saveDraft,submit"));assert.ok(!source.includes('actions.prepend(del)'));console.log('Cancel precedes Delete Draft; Save and Publish stay last: passed');

const marketplacePage=readFileSync(__dirname+'/shopping/index.html','utf8');assert.ok(marketplacePage.includes('<h1>Marketplace</h1>'));assert.ok(marketplacePage.includes('JMC Economy'));assert.ok(marketplacePage.includes('Season 7 · Shopping District · spookip'));assert.equal(marketplacePage.split('>Marketplace</a>').length,3);console.log('Marketplace branding preserves Shopping District identity: passed');

const marketCss=readFileSync(__dirname+'/shopping.css','utf8');assert.ok(marketCss.includes('button:not(.close-button):not(.photo-thumb):not(.coowner-remove)'));assert.ok(marketCss.includes('min-height:26px!important;min-width:26px!important'));assert.ok(marketCss.includes('padding:0!important;margin:0!important;background:transparent!important;border:0!important'));console.log('Co-owner control is excluded from shared button styling and fixed to a square: passed');

assert.ok(source.includes("['custom','Custom Item'],['service','Service']"));assert.ok(source.includes("e.g. Swift Sneak III Book"));assert.ok(source.includes("name:['service','custom'].includes(data.kind)?data.title.trim():itemNameFor(data.item_id)"));console.log('Wanted custom item option, title and local persistence: passed');

const wantedSource=source.slice(source.indexOf('function wantedForm(){'),source.indexOf('function renderRequests('));
const wantedInputs={},wantedPickers={},wantedBody=node('div');let wantedPayload,wantedProtected;
const makeWanted=Function('node','add','field','itemPicker','quantityFields','canAct','open','body','search','catalogEntries','normalized','matchingShops','state','listingKind','btn','dialog','shopSection','itemNameFor','itemName','quantityLabel','paymentText','playerLabel','dateLabel','account','busy','request','render','message','close',wantedSource+';return wantedForm')(
 node,(el,...children)=>{el.append(...children.filter(Boolean));return el},(label,type,value,attrs)=>{const wrap=node('label');wrap.firstChild={textContent:label};const el=Object.assign(node(type),{value,...attrs});wantedInputs[label]=el;wrap.append(el);return [wrap,el]},(label,value)=>{const picker={box:node('div'),value,close(){},focus(){}};wantedPickers[label]=picker;return picker},()=>[node('div'),Object.assign(node('input'),{value:2}),Object.assign(node('input'),{value:64})],()=>true,(_title,protect)=>{wantedProtected=protect},wantedBody,'',[],normalized,()=>[],{shops:[]},()=>'',()=>node('button'),{classList:{add(){}}},(title,...children)=>{const el=node('section','',title);el.append(...children);return el},id=>id,x=>node('span','',x.name),()=>'',()=>'',()=>node('span'),()=>'',{id:'a',name:'Test'},false,async(action,payload)=>{wantedPayload={action,...payload}},()=>{},()=>{},()=>{});
makeWanted();assert.equal(wantedProtected,true);wantedInputs['Request Type'].value='custom';wantedInputs['Request Type'].onchange();
assert.equal(wantedInputs['Request Name'].disabled,false);assert.equal(wantedInputs['Request Name'].required,true);assert.equal(wantedPickers['Item/Block'].box.hidden,true);assert.equal(wantedPickers['Listing Icon'].box.hidden,false);
wantedInputs['Request Name'].value='Swift Sneak III Book';wantedPickers['Listing Icon'].value='enchanted_book';wantedBody.children[0].onsubmit({preventDefault(){}}).then(()=>{assert.equal(wantedPayload.kind,'custom');assert.equal(wantedPayload.title,'Swift Sneak III Book');assert.equal(wantedPayload.item_id,'enchanted_book');assert.equal(wantedPayload.quantity,128);assert.equal(wantedPayload.quantity_unit,64);assert.equal(wantedPayload.currency_id,'diamond');console.log('Custom wanted form selection and submit payload: passed')});

const dialogHandlers={},mockCloseButton={};let closeCount=0;
const fakeDialog={dataset:{protected:'true'},querySelector:()=>mockCloseButton,addEventListener:(event,cb)=>{dialogHandlers[event]=cb},getBoundingClientRect:()=>({left:10,right:100,top:10,bottom:100})};
const dialogProtection=source.split('\n').find(l=>l.startsWith("dialog.querySelector('.close-button').onclick="));
Function('dialog','close',dialogProtection)(fakeDialog,()=>closeCount++);
mockCloseButton.onclick();let prevented=false;dialogHandlers.cancel({preventDefault(){prevented=true}});dialogHandlers.click({target:fakeDialog,clientX:1,clientY:1});assert.equal(closeCount,0);assert.equal(prevented,true);
fakeDialog.dataset.protected='false';dialogHandlers.click({target:fakeDialog,clientX:1,clientY:1});assert.equal(closeCount,1);assert.ok(marketCss.includes('#market-dialog .close-button[hidden]{display:none!important}'));console.log('Protected wanted request blocks backdrop and Escape, hides X, leaves other dialogs dismissible: passed');

const categoryModule=readFileSync(__dirname+'/backend/shop-fields.mjs','utf8');const categoryHelpers=Function(categoryModule.replaceAll('export ','')+';return {categories,validateCategories,shopCategories}')();assert.ok(categoryHelpers.categories.includes('Potions'));assert.ok(!categoryHelpers.categories.includes('Other'));assert.deepEqual(categoryHelpers.validateCategories(['Potions']),['Potions']);assert.deepEqual(categoryHelpers.shopCategories({category:'Other'}),['Other']);assert.ok(source.includes("else if(s.draft)cover.append(node('span','cover-label','Draft'))"));assert.ok(!source.includes("tags[0]||'Shop'"));for(const name of categoryHelpers.categories)assert.ok(marketCss.includes('data-category="'+name+'"'));console.log('Approved category colors and Potions, no duplicate cover tags, legacy category preserved: passed');

const ownerRenderer=source.split('\n').find(l=>l.startsWith('function ownersLabel(s)'));assert.ok(!ownerRenderer.includes("'By'"));assert.ok(ownerRenderer.includes('playerLabel(s.owner_name,s.owner)'));assert.ok(ownerRenderer.includes('s.coowners'));console.log('Shop owner heads and names without redundant By label: passed');

const payloadSource=source.slice(source.indexOf('function previewImportPayload('),source.indexOf('function importLocalPreview('));const toShared=Function('shopCategories','shopCategoryOptions','legacyLocation','listingKind','unitFor',payloadSource+';return previewImportPayload')(s=>s.categories,['Blocks'],s=>s.location_details,i=>i.listing_kind,i=>i.quantity_unit);const fixtureShop={name:'Test Store',description:'Actual description',categories:['Blocks'],location_details:{mode:'physical',x:20,z:50},draft:false,items:[{id:'local-only',listing_kind:'vanilla',name:'Oak Log',item_id:'oak_log',quantity:64,quantity_unit:64,price:1,stock:'unknown'}]};const payload=toShared(fixtureShop,'verified-owner',[],['photo-uuid']);assert.equal(payload.owner_id,'verified-owner');assert.equal(payload.draft,false);assert.equal(payload.items[0].id,undefined);assert.equal(payload.items[0].quantity,64);assert.deepEqual(payload.photos,['photo-uuid']);assert.ok(source.includes('Existing shared shops will not be overwritten'));console.log('Local backup import preserves shop fields, publication status and photo order without stale listing IDs: passed');

const historySource=source.slice(source.indexOf('function historyValue('),source.indexOf('async function showManagementHistory('));
const historyRender=Function('node','add','playerLabel',historySource+';return historyRow')(node,(p,...children)=>{p.append(...children);return p},(name)=>node('span','',name));
const audit=historyRender({action:'Shop Edited',target_name:'Changed Name',actor_name:'CoOwner',actor_id:'222222222222222222',created:1798820000000,changes:[{field:'Shop Name',before:'Friendly Name',after:'<script>bad</script>'}]});
assert.equal(audit.tagName,'details');assert.ok(audit.textContent.includes('CoOwner'));assert.ok(audit.textContent.includes('Friendly Name'));assert.ok(audit.textContent.includes('<script>bad</script>'));assert.ok(source.includes("showManagementHistory(undefined,undefined,panel)"));const manageRender=source.slice(source.indexOf('function render(){'),source.indexOf('function councilSummary(){'));assert.ok(!manageRender.includes("btn('Download Backup'"));assert.ok(!manageRender.includes("btn('Import Existing Shops'"));assert.ok(!manageRender.includes("btn('Import Shop Drafts'"));console.log('Management history UI: original and updated values, actor, text-safe display and no migration buttons passed');
assert.ok(source.includes("const existing=i.stock==='out';"));assert.ok(source.includes("btn(existing?'Already Reported':'Report Out of Stock'"));assert.ok(source.includes('b.disabled=existing'));assert.ok(source.includes("if(!canAct()||i.stock==='out')return"));console.log('Global report button lock uses shared stock, independent of requester: passed');

const stockReviewSource=source.slice(source.indexOf('function stockReviewRow('),source.indexOf('async function showStockReview('));
const stockReviewRender=Function('node','add','playerLabel','itemIcon','btn','showShop',stockReviewSource+';return stockReviewRow')(node,(p,...cs)=>{p.append(...cs.filter(Boolean));return p},name=>node('span','',name),()=>node('span'),text=>node('button','',text),()=>{});
const reviewFixture={item_name:'Oak Log',shop_name:'Shop',owner_name:'Owner',days:30,out_since:1798820000000};
assert.ok(stockReviewRender(reviewFixture).textContent.includes('Review Needed'));assert.ok(stockReviewRender({...reviewFixture,days:29}).textContent.includes('29 Days Out of Stock'));assert.ok(stockReviewRender({...reviewFixture,days:null,out_since:null}).textContent.includes('Report Date Unknown'));console.log('Stock review UI: 30-day flag, normal age and unknown date passed');
