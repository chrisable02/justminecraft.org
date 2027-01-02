import {categories as shopCategoryOptions, validateCategories, validateLocation, formatLocation, shopCategories, legacyLocation} from './backend/shop-fields.mjs?v=8';
import {itemCatalog,itemNameFor} from './backend/item-catalog.mjs?v=5';
import {localIcons} from './item-icon-positions.mjs?v=12';
import {discordShopImports,draftShopPayload} from './discord-shop-import.mjs?v=1';
const catalogEntries=Object.entries(itemCatalog).sort((a,b)=>a[1].localeCompare(b[1]));
const $=s=>document.querySelector(s);
const api='https://auth.justminecraft.org/marketplace-api/';
const live=true;
const categories=['All',...shopCategoryOptions];
const stockLabels={in:'Restocked',out:'Reported Out of Stock',unknown:'Not Reported'};
const units=[['1','Items (1)'],['64','Stacks (64)'],['1728','Shulkers (1,728)']];
const unitFor=i=>Number(i.quantity_unit)||([1728,64].find(u=>i.quantity%u===0)||1);
function quantityLabel(n,u=1){u=Number(u)||1;const count=n/u;return count.toLocaleString()+' '+(u===1728?'Shulker':u===64?'Stack':'Item')+(count===1?'':'s')}
function quantityFields(label,item={quantity:1,quantity_unit:1}){const unit=unitFor(item),[qw,q]=field(label,'number',item.quantity/unit||1,{required:true,min:1,max:100000}),[uw,u]=field('Unit','select',String(unit),{options:units});return [add(node('div','quantity-fields'),qw,uw),q,u]}
const photoURL=p=>p?.startsWith('data:image/webp;base64,')?p:api+'photo/'+encodeURIComponent(p);
function photoImg(p,cls='',alt='Shop photo'){let img=node('img',cls);img.src=photoURL(p);img.alt=alt;img.loading='lazy';return img}
const statusLabels={open:'Pending',accepted:'Accepted',completed:'Completed',declined:'Declined',cancelled:'Cancelled'};
const key='jmc-shopping-demo-v3';
const MAX_ITEMS=200, PAGE_SIZE=20;
// Preview starts empty, and cleans up the old fictional QA data once per browser.
const demoMembers=[];
function seed(){return {shops:[],requests:[],prefs:{},updates:[],wanted:[],shoppingRules:{body:'',revision:0,updated:null,author_name:null},shoppingAnnouncements:[]}}
const fictionalId=id=>typeof id==='string'&&id.startsWith('preview-')&&!id.startsWith('preview-import-');
function cleanPreviewData(data){
 const fakeNames=new Set(['Example Shopkeeper','Example Shopper','Example Merchant','Oakbound','MossyVale','RuneCrafter','SkywardAsh','BirchBard','StoneWarden','Chrisable (Preview)','Council Member (Preview)','spookip (Preview)','Shopping Council (Preview)']);
 const fake=(id,name)=>fictionalId(id)||(!/^\d{17,20}$/.test(String(id||''))&&!String(id||'').startsWith('preview-import-')&&fakeNames.has(name));
 data.shops=data.shops.filter(s=>!String(s.id).startsWith('example-')&&!fake(s.owner,s.owner_name));
 const kept=new Set(data.shops.map(s=>s.id));
 for(const s of data.shops){s.photos??=[];s.coowners=(s.coowners||[]).filter(c=>!fake(c.id,c.name));for(const i of s.items){i.quantity_unit??=unitFor(i);if(i.type!=='service'&&i.stock==='low')i.stock='unknown'}}
 data.requests=data.requests.filter(r=>kept.has(r.shop_id)&&!fake(r.requester,r.requester_name));for(const r of data.requests)r.quantity_unit??=unitFor(r);
 data.updates=(data.updates||[]).filter(u=>kept.has(u.shop_id)&&!String(u.id).startsWith('seed-')&&!String(u.summary||'').includes('running low'));
 data.wanted=(data.wanted||[]).filter(w=>!String(w.id).startsWith('demo-wanted-')&&!fake(w.requester,w.requester_name));for(const w of data.wanted)w.offers=(w.offers||[]).filter(o=>!fake(o.account_id,o.account_name));
 data.prefs=Object.fromEntries(Object.entries(data.prefs||{}).filter(([id])=>!fictionalId(id)));
 data.shoppingRules??=seed().shoppingRules;
 if(data.shoppingRules.body==='These are example rules for the preview. The Shopping Council can add the actual Shopping District rules here.'||fakeNames.has(data.shoppingRules.author_name))data.shoppingRules=seed().shoppingRules;
 data.shoppingAnnouncements=(data.shoppingAnnouncements||[]).filter(p=>p.id!=='example-council-update'&&!fakeNames.has(p.author_name));
 return data;
}
let local=seed();
if(!live){
 try{local=JSON.parse(localStorage.getItem(key))||JSON.parse(localStorage.getItem('jmc-shopping-demo-v2'))||seed();if(!Array.isArray(local.shops)||!Array.isArray(local.requests))local=seed();local=cleanPreviewData(local);try{localStorage.setItem(key,JSON.stringify(local))}catch{}}catch{local=seed()}
}
let wantedExpanded=false,loaded=false;
let manageView='inbox',manageShopFilter='published',manageShopQuery='',inboxFilter='open',inboxQuery='';
const enquirySubjects={application:'Council Application',shop_question:'Shop Question',concern:'Report a Concern',rules_claims:'Rules & Claims',other:'Other'};
const enquiryStatuses={new:'New',in_progress:'In Progress',resolved:'Resolved'};
let previewIdentity=null,account=null,serverAccount=null,state={shops:[],requests:[]},tab=['mine','incoming','requests','manage'].includes(new URLSearchParams(location.search).get('tab'))?new URLSearchParams(location.search).get('tab'):'browse',category='All',search='',busy=false,viewed=null;
const content=$('#market-content'),dialog=$('#market-dialog'),body=$('#dialog-body'),status=$('#market-status');
const marketId=()=>crypto.randomUUID();
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n}
function add(p,...cs){p.append(...cs.filter(Boolean));return p}
function btn(text,fn,cls='market-button'){const b=node('button',cls,text);b.type='button';b.onclick=fn;return b}
function badge(s,type='item'){const labels=type==='service'?{in:'Available',low:'Limited Availability',out:'Unavailable',unknown:'Ask Owner'}:stockLabels;if(type!=='service'&&s==='unknown')return null;return node('span','badge '+(s==='low'?'low':s==='out'?'out':''),labels[s]||labels.unknown)}
const paymentText=(amount,currency='diamond')=>currency==='diamond'?amount+' Diamond'+(amount===1?'':'s'):amount+' × '+(itemNameFor(currency)||'Diamond');
function price(i){if(i.type==='service'&&i.unit==='Quote')return 'Request Quote';return (i.price===0?'Free':paymentText(i.price,i.currency_id))+(i.type==='service'?(i.unit&&i.unit!=='Fixed Price'?' '+i.unit.replace(/\b\w/g,c=>c.toUpperCase()):''):' / '+quantityLabel(i.quantity,unitFor(i)))}
function primaryOwner(s){return !!account?.canPost&&!!s&&s.owner===account.id}
function owner(s){return !!account?.canPost&&!!s&&(primaryOwner(s)||(s.coowners||[]).some(x=>x.id===account.id))}
function ownerNames(s){return [s.owner_name,...(s.coowners||[]).map(x=>x.name)].join(', ')}
function playerLabel(name,id){const label=node('span','market-player'),im=node('img','market-player-head');im.alt='';im.width=20;im.height=20;im.loading='lazy';im.referrerPolicy='no-referrer';im.src='/assets/jmc-refresh/demo-heads/neutral.svg';label.append(im,node('span','',name||'Unknown Player'));if(/^[a-z0-9_]{1,16}$/i.test(String(name||''))){if(typeof window.jmcSkin==='function')window.jmcSkin(im,name,20,seasonMemberUUIDs.get(name.toLowerCase())||'');else{im.onerror=()=>{im.onerror=null;im.src='/assets/jmc-refresh/demo-heads/neutral.svg'};im.src='https://crafthead.net/helm/'+encodeURIComponent(name)+'/64'}}return label}
function ownersLabel(s){return add(node('span','shop-meta market-owners'),playerLabel(s.owner_name,s.owner),...(s.coowners||[]).map(c=>playerLabel(c.name,c.id)))}

function canAct(title='JMC Membership Required'){if(account?.canPost)return true;open(title);const prompt=node('div','help-note');body.append(prompt);if(window.jmcMembershipPrompt)window.jmcMembershipPrompt(prompt,'market-button');else prompt.textContent='Active Whitelisted JMC membership required.';return false}
function message(s,error=false){status.textContent=s;status.className=error?'error':'market-status-sr'}
function save(){try{localStorage.setItem(key,JSON.stringify(local))}catch{message('Browser storage is unavailable. Changes will last until you close this page.',true)}}
const shoppingAccount=a=>{if(!a)return null;const manage=!!a.canPost&&!!a.canManage&&(!a.isStaff||window.jmcStaffView===true);return {...a,canManage:manage,canManageOthers:manage&&!!a.canManageOthers}};
// Imported draft owners are preview-only identities, not Discord account IDs.
// Real owner binding is resolved by the server-side member lookup after deployment.
// The public JMC directory contains Minecraft names and roles, not Discord IDs.
 // In the local-only preview, use stable name-based placeholder IDs; the deployed
 // Worker continues to resolve actual Discord identities through its protected endpoint.
function previewDirectoryMembers(rows,existing=[]){
 const result=new Map();
 for(const member of rows||[]){
  const name=String(member.minecraft_name||'').trim();
  const roles=(member.roles||[]).map(r=>String(r.name||r).trim().toLowerCase().replace(/[\s_-]+/g,''));
  if(!/^[a-z0-9_]{1,16}$/i.test(name)||!roles.includes('whitelisted')||roles.some(r=>['timeout','timedout'].includes(r)))continue;
  const prior=existing.find(m=>m.name.toLowerCase()===name.toLowerCase());
  result.set(name.toLowerCase(),prior||{id:'preview-import-'+name.toLowerCase(),name});
 }
 return [...result.values()];
}
// Season 7 is the current Stats dataset. Cache the name index briefly so
// searching does not download the full stats snapshot on every keystroke.
function seasonPlayerIndex(data){
 if(!Array.isArray(data?.players))throw Error('Season 7 player list is unavailable.');
 const players=new Map();
 for(const p of data.players){
  const name=String(p.name||'').trim(),uuid=String(p.uuid||'').replace(/-/g,'').toLowerCase();
  if(/^[a-z0-9_]{1,16}$/i.test(name)&&/^[a-f0-9]{12}4[a-f0-9]{3}[89ab][a-f0-9]{15}$/.test(uuid))players.set(name.toLowerCase(),uuid);
 }
 return players;
}
let seasonMembersPending=null,seasonMembersUntil=0,seasonMemberUUIDs=new Map();
function seasonMembers(){
 if(seasonMembersPending&&Date.now()<seasonMembersUntil)return seasonMembersPending;
 seasonMembersUntil=Date.now()+60000;
 seasonMembersPending=fetch('https://stats.justminecraft.org/api/stats',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error('Season 7 player list is unavailable.');return r.json()}).then(data=>{seasonMemberUUIDs=seasonPlayerIndex(data);return seasonMemberUUIDs}).catch(e=>{seasonMembersPending=null;throw e});
 return seasonMembersPending;
}
function inSeason(members,season){return members.filter(m=>season.has(String(m.name||'').toLowerCase()))}
async function findMembers(term){
 if(live){
  const [response,season]=await Promise.all([fetch(api+'members?q='+encodeURIComponent(term),{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(12000)}),seasonMembers()]);
  const data=await response.json();if(!response.ok)throw Error(data.error||'Player lookup unavailable.');return inSeason(data.members||[],season);
 }
 if(typeof window.jmcPublicMembers!=='function')throw Error('Player directory unavailable. Refresh and try again.');
 const [directory,season]=await Promise.all([window.jmcPublicMembers(),seasonMembers()]);
 const known=[...demoMembers,...local.shops.flatMap(s=>[{id:s.owner,name:s.owner_name},...(s.coowners||[])])].filter(m=>m.id&&m.name).sort((a,b)=>Number(/^\d{17,20}$/.test(b.id))-Number(/^\d{17,20}$/.test(a.id)));
 const members=inSeason(previewDirectoryMembers(directory,known),season);
 for(const m of members)if(!demoMembers.some(x=>x.id===m.id))demoMembers.push(m);
 const q=normalized(term);return members.filter(m=>normalized(m.name).includes(q)).slice(0,30);
}
function seedDiscordShopDrafts(){
 for(const source of discordShopImports){
  const ownerId='preview-import-'+source.ownerName.toLowerCase();
  if(!demoMembers.some(m=>m.id===ownerId))demoMembers.push({id:ownerId,name:source.ownerName});
  if(local.importedDiscordShopsV1)continue;
  const exists=local.shops.some(s=>normalized(s.owner_name)===normalized(source.ownerName)&&normalized(s.name)===normalized(source.name));
  if(exists)continue;
  const draft=draftShopPayload(source,ownerId);
  local.shops.push({...draft,id:marketId(),owner:ownerId,owner_name:source.ownerName,created:Date.now(),updated:Date.now(),revision:1,coowners:[],items:draft.items.map(i=>({...i,id:marketId(),name:itemNameFor(i.item_id)}))});
 }
 if(!local.importedDiscordShopsV1){local.importedDiscordShopsV1=true;save()}
}
function demoState(){account=shoppingAccount(previewIdentity);state={shops:local.shops.filter(s=>!s.archived&&(!s.draft||owner(s)||account?.canManageOthers)),archivedShops:account?.canManage?local.shops.filter(s=>s.archived):[],requests:account?local.requests.filter(r=>local.shops.some(s=>s.id===r.shop_id&&!s.archived)&&(r.requester===account.id||owner(local.shops.find(s=>s.id===r.shop_id)))):[],updates:(local.updates||[]).filter(u=>local.shops.some(s=>s.id===u.shop_id&&!s.draft&&!s.archived)),wanted:local.wanted.filter(w=>wantedActive(w)||w.requester===account?.id).map(w=>({...w,mine:w.requester===account?.id,offers:(wantedActive(w)?w.offers||[]:[]).filter(o=>w.requester===account?.id||o.account_id===account?.id).map(o=>({account_name:o.account_name,mine:o.account_id===account?.id}))})),preference:!!local.prefs?.[account?.id],shoppingRules:local.shoppingRules,shoppingAnnouncements:[...local.shoppingAnnouncements].sort((a,b)=>b.created-a.created)};return state}
async function request(action,data={}){if(!live){
 if(!account?.canPost)throw Error('Sign in first.');
 if(action==='shop.save'){
  const old=local.shops.find(s=>s.id===data.id);if(old&&(!owner(old)||old.archived)&&!account.canManageOthers)throw Error('You do not own this shop.');
  if(data.coowner_ids!==undefined&&old&&!primaryOwner(old)&&!account.canManageOthers)throw Error('Only the primary owner can manage co-owners.');
  if(data.owner_id&&(!account.canManageOthers||old))throw Error('Ownership can only be assigned through Manage.');
  if(data.draft&&old&&!old.draft)throw Error('Published shops cannot be converted into drafts.');
  const oldListings=new Map((old?.items||[]).map(i=>[i.id,i]));
  const items=data.items.map(i=>{const previous=oldListings.get(i.id),same=previous&&listingKind(previous)===listingKind(i)&&(listingKind(i)==='vanilla'?previous.item_id===i.item_id:previous.name===i.name);return {...i,id:same?previous.id:marketId(),stock:i.type==='service'?i.stock:same?(previous.stock||'unknown'):'unknown'}});
  if(old){const valid=new Set(items.map(i=>i.id));for(const r of local.requests)if(r.shop_id===old.id&&r.item_id&&!valid.has(r.item_id)&&['open','accepted'].includes(r.status)){r.status='cancelled';r.updated=Date.now()}}
  const shop={...data,archived:!!old?.archived,archived_revision:old?.archived_revision||0,archived_updated:old?.archived_updated||null,inactive:!!old?.inactive,inactive_revision:old?.inactive_revision||0,inactive_updated:old?.inactive_updated||null,id:old?.id||marketId(),owner:old?.owner||data.owner_id||account.id,owner_name:old?.owner_name||demoMembers.find(m=>m.id===data.owner_id)?.name||account.name,coowners:data.coowner_ids===undefined?(old?.coowners||[]):data.coowner_ids.map(x=>demoMembers.find(m=>m.id===x)).filter(Boolean),created:old&&!old.draft?old.created:Date.now(),updated:Date.now(),revision:(old?.revision||0)+1,items};
  if(old){const changes=stockChanges(old.items,shop.items);local.shops=local.shops.map(s=>s.id===old.id?shop:s);if(changes&&!shop.draft&&!old.draft)local.updates.unshift({id:marketId(),shop_id:shop.id,kind:'stock',summary:changes,created:Date.now()});}
  else{local.shops.unshift(shop);if(!shop.draft)local.updates.unshift({id:marketId(),shop_id:shop.id,kind:'new',summary:'New shop listed.',created:Date.now()});}if(old?.draft&&!shop.draft)local.updates.unshift({id:marketId(),shop_id:shop.id,kind:'new',summary:'New shop listed.',created:Date.now()});local.updates=local.updates.slice(0,100);
 }else if(action.startsWith('council.')){
  if(!account.canManage)throw Error('Shopping Council permissions required.');
  const t=Date.now();
  if(action==='council.rules.save'){
   if(data.revision!==local.shoppingRules.revision)throw Error('Rules changed. Refresh and try again.');
   if(String(data.body||'').length>32000)throw Error('Rules are too long.');
   local.shoppingRules={body:String(data.body||'').trim(),revision:local.shoppingRules.revision+1,updated:t,author_name:account.name};
  }else if(action==='council.announcement.save'){
   const old=local.shoppingAnnouncements.find(x=>x.id===data.id);
   if(data.id&&(!old||old.revision!==data.revision))throw Error('Announcement changed.');
   if(!String(data.title||'').trim()||!String(data.body||'').trim()||data.title.length>120||data.body.length>5000)throw Error('Enter a title and announcement.');
   const post={id:old?.id||marketId(),title:data.title.trim(),body:data.body.trim(),author_name:old?.author_name||account.name,created:old?.created||t,updated:t,revision:(old?.revision||0)+1};
   if(old)local.shoppingAnnouncements=local.shoppingAnnouncements.map(x=>x.id===old.id?post:x);else local.shoppingAnnouncements.unshift(post);
  }else if(action==='council.announcement.remove'){
   const post=local.shoppingAnnouncements.find(x=>x.id===data.id);if(!post||post.revision!==data.revision)throw Error('Announcement changed.');local.shoppingAnnouncements=local.shoppingAnnouncements.filter(x=>x.id!==post.id);
  }else if(action==='council.shop.archive'){
   const shop=local.shops.find(x=>x.id===data.shop_id);if(!shop||shop.draft||(shop.archived_revision||0)!==data.revision)throw Error('Shop archive status changed. Refresh and try again.');
   if(!!shop.archived!==data.archived){shop.archived=data.archived;shop.archived_revision=(shop.archived_revision||0)+1;shop.archived_updated=t;}
  }else if(action==='council.shop.inactive'){
   const shop=local.shops.find(x=>x.id===data.shop_id);if(!shop||shop.draft||(shop.inactive_revision||0)!==data.revision)throw Error('Shop status changed. Refresh and try again.');
   if(!!shop.inactive!==data.inactive){shop.inactive=data.inactive;shop.inactive_revision=(shop.inactive_revision||0)+1;shop.inactive_updated=t;}
  }else throw Error('Unknown action');
 }else if(action==='shop.transfer'){
  if(!account.canManageOthers)throw Error('Not authorized.');
  const s=local.shops.find(s=>s.id===data.id),member=demoMembers.find(m=>m.id===data.owner_id);
  if(!s||s.revision!==data.revision||!member||s.owner===member.id)throw Error('Choose a different owner.');
  s.owner=member.id;s.owner_name=member.name;s.coowners=(s.coowners||[]).filter(x=>x.id!==member.id);s.revision++;s.updated=Date.now();
 }else if(action==='shop.remove'){
  const s=local.shops.find(s=>s.id===data.id);if(!s||(!primaryOwner(s)||s.archived)&&!account.canManageOthers)throw Error('Only the primary owner can remove this shop.');
  local.shops=local.shops.filter(s=>s.id!==data.id);local.requests=local.requests.filter(r=>r.shop_id!==data.id);
 }else if(action==='request.create'){
  const s=local.shops.find(s=>s.id===data.shop_id);if(!s||s.draft||s.archived||owner(s))throw Error('Choose another player’s shop.');
  if(data.kind==='restock'&&!s.items.some(i=>i.id===data.item_id&&i.type!=='service'))throw Error('Choose an item.');
  if((data.kind==='bulk'||data.kind==='custom')&&!s.bulk&&!s.custom)throw Error('This shop does not accept that type of request.');
  if(data.kind==='restock'&&s.items.find(i=>i.id===data.item_id)?.stock==='out')throw Error('This item is already reported out of stock.');
  const item=s.items.find(i=>i.id===data.item_id);local.requests.unshift({...data,id:marketId(),requester:account.id,requester_name:account.name,shop_name:s.name,item_name:item?.name||data.item_name||'',status:'open',created:Date.now()});
  if(data.kind==='restock'&&item.stock!=='out'){item.stock='out';s.revision++;local.updates.unshift({id:marketId(),shop_id:s.id,kind:'stock',summary:item.name+' reported out of stock.',created:Date.now()})}
 }else if(action==='item.restock'){
  const s=local.shops.find(s=>s.id===data.shop_id),i=s?.items.find(i=>i.id===data.item_id&&i.type!=='service');if(!s||s.draft||s.archived||!owner(s)||!i)throw Error('Only the shop owner can confirm a restock.');i.stock='in';s.revision++;for(const r of local.requests)if(r.shop_id===s.id&&r.item_id===i.id&&r.kind==='restock'&&['open','accepted'].includes(r.status))r.status='completed';local.updates.unshift({id:marketId(),shop_id:s.id,kind:'stock',summary:i.name+' restocked by owner.',created:Date.now()});
 }else if(action==='request.status'){
  const r=local.requests.find(r=>r.id===data.id),s=local.shops.find(s=>s.id===r?.shop_id);if(!r||!s||s.archived)throw Error('Request no longer exists.');
  if(data.status==='cancelled'&&r.requester===account.id&&r.status==='open'||owner(s)&&((r.status==='open'&&['accepted','completed','declined'].includes(data.status))||(r.status==='accepted'&&['completed','declined'].includes(data.status))))r.status=data.status;else throw Error('This request cannot be updated.');
  if(r.kind==='restock'&&data.status==='completed'){const item=s.items.find(i=>i.id===r.item_id);if(item){item.stock='in';s.revision++;for(const x of local.requests)if(x.kind==='restock'&&x.shop_id===s.id&&x.item_id===item.id&&['open','accepted'].includes(x.status))x.status='completed';local.updates.unshift({id:marketId(),shop_id:s.id,kind:'stock',summary:item.name+' restocked by owner.',created:Date.now()})}}
  }else if(action==='wanted.create'){
  const t=Date.now(),active=local.wanted.filter(w=>wantedActive(w)&&w.requester===account.id);
  if(local.wanted.filter(w=>w.requester===account.id&&w.created>t-86400000).length>=5)throw Error('You can post up to five requests in 24 hours. Try again later.');
  if(active.length>=3)throw Error('You can have up to three active requests at a time.');
  if(active.some(w=>(w.kind||'item')===(data.kind||'item')&&((data.kind==='service'||data.kind==='custom')?String(w.title||'').trim().toLowerCase()===String(data.title||'').trim().toLowerCase():w.item_id===data.item_id))||local.wanted.filter(wantedActive).length>=300)throw Error('Limit reached or an active request for this item already exists.');
  if(!['item','custom','service'].includes(data.kind||'item')||!itemNameFor(data.item_id)||![1,64,1728].includes(data.quantity_unit)||!Number.isSafeInteger(data.quantity)||data.quantity<=0||data.quantity%data.quantity_unit||data.quantity/data.quantity_unit>100000||!itemNameFor(data.currency_id||'diamond')||!Number.isSafeInteger(data.price)||data.price<0||data.price>100000||String(data.note||'').length>600||(['service','custom'].includes(data.kind)&&(!String(data.title||'').trim()||String(data.title).length>90))||data.kind==='service'&&!String(data.note||'').trim())throw Error('Check the item, quantity and price.');
  local.wanted.unshift({...data,id:marketId(),name:['service','custom'].includes(data.kind)?data.title.trim():itemNameFor(data.item_id),requester:account.id,requester_name:account.name,status:'open',created:t,expires:t+7*86400000,offers:[]});
 }else if(action==='wanted.close'){
  const w=local.wanted.find(w=>w.id===data.id);if(!w||!wantedActive(w)||w.requester!==account.id||!['fulfilled','cancelled'].includes(data.status))throw Error('Only the requester can close an active listing.');w.status=data.status;
 }else if(action==='wanted.offer'){
  const w=local.wanted.find(w=>w.id===data.id);if(!w||!wantedActive(w)||w.requester===account.id)throw Error('Choose another player’s active request.');
  w.offers??=[];if(data.enabled){if(w.offers.some(o=>o.account_id===account.id)||w.offers.length>=20||local.wanted.filter(w=>wantedActive(w)&&w.offers?.some(o=>o.account_id===account.id)).length>=10)throw Error('Already offered or active offer limit reached.');w.offers.push({account_id:account.id,account_name:account.name})}else w.offers=w.offers.filter(o=>o.account_id!==account.id);
 }else if(action==='preference'){local.prefs[account.id]=!!data.enabled;}
 else throw Error('Unknown action');
 save();demoState();return state
 }
 const result=await fetch(api+'action',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(15000)});
 const json=await result.json();if(!result.ok)throw Error(json.error||'Request failed.');state=json;serverAccount=state.account;account=shoppingAccount(serverAccount);return state;
}
async function load(){
 if(live){const r=await fetch(api+'state',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Marketplace is unavailable. Please retry.');state=await r.json();serverAccount=state.account;account=shoppingAccount(serverAccount)}
 else demoState();
 loaded=true;render()
}
function itemIcon(i){const el=node('span','item-icon');el.setAttribute('aria-hidden','true');const id=i.icon_id||i.item_id||'';const local=Object.hasOwn(localIcons,id)?localIcons[id]:null;if(local){const sprite=node('span','item-sprite');sprite.style.backgroundPosition=(-local[0]*.75)+'px '+(-local[1]*.75)+'px';el.append(sprite)}else el.textContent=i.type==='service'?'⚒':'◇';return el}
function itemName(i){return add(node('span','item-name'),itemIcon(i),node('span','',i.name))}
const normalized=s=>String(s||'').toLowerCase().replace(/[_-]/g,' ').trim();
function matches(s){const words=normalized(search).split(/\s+/).filter(Boolean);const match=i=>words.every(w=>normalized(i.name+' '+i.item_id+' '+(i.type==='service'?'service':'')+' '+(i.unit||'')).includes(w));const shopMatch=words.every(w=>normalized(s.name+' '+ownerNames(s)+' '+s.description+' '+shopCategories(s).join(' ')).includes(w));return {ok:!words.length||shopMatch||s.items.some(match),items:words.length&&!shopMatch?s.items.filter(match):s.items}}
function categoryButtons(){const box=$('#categories');box.replaceChildren(...categories.map(c=>{const b=btn(c,()=>{category=c;tab='browse';render()},c===category?'active':'');b.setAttribute('aria-pressed',String(c===category));return b}))}
function section(title,sub,action){return add(node('div','section-head'),node('h2','',title),action||(sub?node('small','',sub):null))}
function empty(title,desc,action){return add(node('div','empty-market'),node('h3','',title),node('p','',desc),action)}
function stockChanges(before,after){const old=new Map(before.map(i=>[i.id,i]));const bits=[];for(const i of after){const prev=old.get(i.id);if(!prev)bits.push(i.name+' added');else{if(prev.price!==i.price||(prev.currency_id||'diamond')!==(i.currency_id||'diamond')||prev.quantity!==i.quantity||unitFor(prev)!==unitFor(i)||prev.unit!==i.unit)bits.push(i.name+' pricing updated');if(i.type==='service'&&prev.stock!==i.stock)bits.push(i.name+' availability updated')}}for(const i of before)if(!after.some(j=>j.id===i.id))bits.push(i.name+' removed');return bits.slice(0,3).concat(bits.length>3?[(bits.length-3)+' more changes']:[]).join(' · ')}
function dateLabel(t){return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(t||Date.now())}
function fillHighlightSlots(panel,count,emptyMessage){for(let i=count;i<3;i++){const message=i===0?emptyMessage:'';const slot=node('div','highlight-row highlight-empty',message);if(!message)slot.setAttribute('aria-hidden','true');panel.append(slot)}}
function highlights(){const wrap=node('section','market-highlights');const latest=state.shops.filter(s=>!s.draft).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,3);const newest=node('div','highlight-panel'),feed=node('div','highlight-panel');newest.append(section('New Shops','Latest 3'));for(const s of latest){const b=btn('',()=>showShop(s.id),'highlight-row');add(b,itemIcon(s.items[0]||{}),add(node('span','highlight-title'),add(node('strong','highlight-shop-name'),node('span','',s.name),s.inactive?node('span','badge inactive','Inactive'):null),add(node('small','market-highlight-meta'),ownersLabel(s),node('span','',' · '+s.items.length+' Listing'+(s.items.length===1?'':'s')))),node('span','highlight-date',dateLabel(s.created)));newest.append(b)}fillHighlightSlots(newest,latest.length,'New shops will appear here.');
 feed.append(section('Shop Updates','Recent Activity'));const updates=(state.updates||[]).filter(u=>state.shops.some(s=>s.id===u.shop_id&&!s.draft&&!s.archived)).slice(0,3);for(const u of updates){const s=state.shops.find(s=>s.id===u.shop_id);if(!s)continue;const b=btn('',()=>showShop(s.id),'highlight-row');add(b,node('span','update-dot',u.kind==='new'?'+':'↻'),add(node('span','highlight-title'),node('strong','',s.name),node('small','',u.summary)),node('span','highlight-date',dateLabel(u.created)));feed.append(b)}fillHighlightSlots(feed,updates.length,'Stock and catalog changes will appear here.');return add(wrap,newest,feed)}
function displayLocation(s){if(s.draft&&!s.location)return 'Location Not Set';if(s.location_details)return formatLocation(s.location_details);try{return formatLocation(validateLocation(legacyLocation(s)))}catch{return s.location}}
function categoryTags(s){return add(node('div','shop-category-tags'),...shopCategories(s).map(c=>{const tag=node('span','shop-category-tag',c);tag.dataset.category=c;return tag}))}
function card(s,items,readOnly=false){
 const el=node('article','shop-card'),cover=node('div','cover');
 if(s.photos?.length)cover.append(photoImg(s.photos[0],'cover-photo',s.name));else for(const i of s.items.slice(0,3)){const icon=itemIcon(i);icon.classList.add('shop-icon-wrap');cover.append(icon)}
 if(s.archived)cover.append(node('span','badge shop-archived-cover','Archived'));else if(s.inactive&&!s.draft)cover.append(node('span','badge shop-inactive-cover','Inactive'));else if(s.draft)cover.append(node('span','cover-label','Draft'));
 const b=node('div','card-body');add(b,node('h3','',s.name||'Untitled Shop'),ownersLabel(s),categoryTags(s),node('p','description',s.description),node('div','shop-meta',displayLocation(s)));
 const its=node('div','shop-items');for(const i of items.slice(0,3))its.append(add(node('div','item-mini'),itemName(i),node('span','price',price(i)),badge(i.stock,i.type)));if(items.length>3)its.append(node('small','muted','+'+(items.length-3)+' More Listings'));b.append(its);
 if(readOnly)return add(el,cover,b);
 const actions=node('div','card-actions');if(s.draft){if(owner(s)||account?.canManageOthers)actions.append(btn('Continue Editing',()=>editShop(s.id),'market-button primary'))}else{
  el.classList.add('shop-card-clickable');
  const hit=btn('',()=>showShop(s.id,tab==='browse'?search:''),'shop-card-hit');hit.setAttribute('aria-label','Open '+(s.name||'shop'));el.append(hit);
  const title=b.querySelector('h3'),arrow=node('span','shop-card-arrow','›');arrow.setAttribute('aria-hidden','true');title.append(arrow);
  if((!s.archived&&owner(s))||(tab==='manage'&&account?.canManageOthers))actions.append(btn('Edit Shop',()=>editShop(s.id)));
 }if(actions.childNodes.length)b.append(actions);
 return add(el,cover,b)
}
function render(){
 categoryButtons();
 const incomingTab=document.querySelector('[data-tab=incoming]');incomingTab.hidden=!account?.canPost||!state.shops.some(s=>owner(s)&&!s.draft);if(tab==='incoming'&&incomingTab.hidden)tab='browse';
 document.querySelector('[data-tab=manage]').hidden=!account?.canManage;if(loaded&&tab==='manage'&&!account?.canManage)tab='browse';
 $('#contact-council').hidden=tab!=='browse';
 $('#new-shop').hidden=tab==='manage';
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab))});
 $('.search-panel').hidden=tab!=='browse';
 content.replaceChildren();
 if(live&&!loaded){const loading=node('p','help-note','Loading Marketplace…');loading.setAttribute('role','status');content.append(loading);return}
 if(tab==='manage'){renderManage();return}
 if(tab==='browse'||tab==='mine'){
  let shops=state.shops.filter(s=>(!s.draft||owner(s)||account?.canManage)&&(tab!=='browse'||!s.draft)&&(tab!=='mine'||owner(s))&&(tab!=='browse'||category==='All'||shopCategories(s).includes(category)||category==='Services'&&s.items.some(i=>i.type==='service'))).map(s=>({s,...(tab!=='browse'?{ok:true,items:s.items}:matches(s))})).filter(x=>x.ok);
  const title=tab==='mine'?'My Shops':search.trim()?'Search Results':'All Shops';
  if(tab==='browse'&&!search.trim()&&category==='All'){content.append(councilSummary(),highlights());}
  content.append(section(title,shops.length+' Shop'+(shops.length===1?'':'s')));
  if(!shops.length)content.append(empty(tab==='mine'?'No Shops Listed Yet':tab==='browse'&&!search.trim()&&category==='All'?'No Shops Listed Yet':'No Shops Found',tab==='mine'?'List your first shop and add the items you sell.':tab==='browse'&&!search.trim()&&category==='All'?'Player-run shops will appear here once they are published.':'Try a different item, shop name or category.',tab==='mine'&&account?.canPost?btn('List a Shop',()=>editShop(), 'market-button primary'):undefined));
  else{const draft=shops.filter(x=>x.s.draft),published=shops.filter(x=>!x.s.draft);if(draft.length){content.append(section('Drafts',draft.length+' Private'));const grid=node('div','shop-grid');grid.append(...draft.map(x=>card(x.s,x.items)));content.append(grid)}if(published.length){if(draft.length)content.append(section('Published Shops',published.length+' Listed'));const grid=node('div','shop-grid');grid.append(...published.map(x=>card(x.s,x.items)));content.append(grid)}}

  if(tab==='browse'&&(category==='All'||category==='Services'||search.trim()))content.append(wantedSection(false));
 }else if(tab==='incoming'){
  const incoming=state.requests.filter(r=>state.shops.some(s=>s.id===r.shop_id&&owner(s)));
  const active=incoming.filter(r=>['open','accepted'].includes(r.status)),history=incoming.filter(r=>!['open','accepted'].includes(r.status)&&!(r.kind==='restock'&&r.status==='declined'));
  content.append(section('Incoming Requests',active.length+' Pending'));renderRequests(active,true);
  if(history.length){content.append(section('Request History',history.length+' Resolved'));renderRequests(history,true)}
 }else{
  const outgoing=state.requests.filter(r=>r.requester===account?.id);content.append(section('My Requests',outgoing.length+' Request'+(outgoing.length===1?'':'s')));renderRequests(outgoing,false);if(account?.canPost){content.append(myEnquiries(),wantedSection(true))}
 }
 content.append(node('p','help-note','Stock reflects customer reports and owner-confirmed restocks, not live inventory. Purchases and payments take place in-game.'));
}
function councilSummary(){
 const wrap=node('section','council-summary'),rules=state.shoppingRules||{},posts=[...(state.shoppingAnnouncements||[])].sort((a,b)=>(b.updated||b.created)-(a.updated||a.created)).slice(0,2);
 const head=add(node('div','council-summary-head'),node('h2','','Shopping District'));
 const grid=node('div','council-summary-grid');
 const excerpt=(value)=>String(value||'').replace(/&#x20;|&#32;|&nbsp;/gi,' ').replace(/\*\*/g,'').trim().replace(/\s+/g,' ');
 const author=(name)=>name?playerLabel(name):null;
 const footer=(link,name)=>add(node('div','council-summary-footer'),link,author(name));
 const rulesCard=add(node('div','council-summary-card'),add(node('div','council-summary-label'),node('h3','','Shopping Rules'),rules.updated?node('small','muted','Updated '+dateLabel(rules.updated)):null),node('p','council-summary-excerpt',excerpt(rules.body)||'No rules published yet.'),footer(btn('View Rules',showCouncilRules,'council-summary-link'),rules.author_name));
 const announcements=add(node('div','council-summary-card'),node('h3','','Announcements'));
 if(!posts.length)announcements.append(node('p','council-summary-excerpt','No announcements yet.'));
 for(const [index,post] of posts.entries()){const row=add(node('div','council-summary-post'),add(node('div','council-summary-label'),btn(post.title,()=>showCouncilAnnouncements(post.id),'council-summary-link'),node('small','muted',post.updated>post.created?'Updated '+dateLabel(post.updated):dateLabel(post.created))),node('p','council-summary-excerpt',excerpt(post.body)));if(index<posts.length-1&&post.author_name)row.append(add(node('div','council-summary-footer council-summary-post-author'),author(post.author_name)));announcements.append(row)}
 announcements.append(footer(btn('View All Announcements',()=>showCouncilAnnouncements(),'council-summary-link'),posts.at(-1)?.author_name));
 return add(wrap,head,add(grid,rulesCard,announcements));
}
function normalizeCouncilRules(value){
 // Keep the saved source intact; normalize copied Discord spacing at render time.
 return String(value||'').replace(/&#x20;|&#32;|&nbsp;/gi,' ').replace(/\r\n?/g,'\n')
 .replace(/\[([^\]\n]+)\]\(https?:\/\/[^)\s]+\)/g,'$1')
 // Recover inline list markers from pasted Discord text with two or more spaces.
 .replace(/[ \t]{2,}(\d+[a-z]?[.)])(?=[ \t]+\S)/gi,(_m,number)=>'\n'+number)
 .replace(/\n{3,}/g,'\n\n').trim();
}
function ruleInline(parent,source){
 const parts=String(source).split(/(\*\*[^*\n]+\*\*)/g);
 for(const part of parts){if(!part)continue;if(part.startsWith('**')&&part.endsWith('**'))parent.append(node('strong','',part.slice(2,-2).trim()));else parent.append(document.createTextNode(part))}
 return parent;
}
function councilRulesDocument(value){
 const out=node('div','council-rules-document'),normalized=normalizeCouncilRules(value);let list=null;
 if(!normalized){out.append(node('p','','The Shopping Council has not published rules here yet.'));return out}
 for(const raw of normalized.split('\n')){
  const line=raw.trim();if(!line){list=null;continue}
  // A complete bold-only line is a section heading. Numbered lines with further
  // text remain rules, even where their first words are bold.
  const numberedHeading=line.match(/^(\d+\.)[ \t]*\*\*([^*]+)\*\*$/);
  const heading=line.match(/^\*\*([^*]+)\*\*$/)||line.match(/^#{1,4}\s+(.+)$/);
  if(numberedHeading||heading){list=null;out.append(node('h4','',numberedHeading?numberedHeading[1]+' '+numberedHeading[2].trim():heading[1].trim()));continue}
  const rule=line.match(/^(\d+[a-z]?[.)])(?:[ \t]+|$)(.*)$/i);
  if(rule){if(!list){list=node('div','council-rules-list');list.setAttribute('role','list');out.append(list)}const row=node('div','council-rule-row');row.setAttribute('role','listitem');row.append(node('span','council-rule-number',rule[1]),ruleInline(node('div',''),rule[2]));list.append(row);continue}
  list=null;out.append(ruleInline(node('p',''),line));
 }
 return out;
}
// Public council information is shown in the existing Shopping dialog.
function councilRuleContent(rules){
 const wrap=node('div','council-rule-content');
 wrap.append(councilRulesDocument(rules.body));
 if(rules.updated)wrap.append(add(node('small','muted market-owners'),node('span','','Updated '+dateLabel(rules.updated)),rules.author_name?playerLabel(rules.author_name,rules.author_id):null));
 return wrap;
}
function councilAnnouncementCard(post,manage=false){
 const article=add(node('article','council-paper'),add(node('div','council-paper-header'),node('h3','',post.title),node('small','muted',dateLabel(post.created))),add(node('small','muted market-owners'),post.author_name?playerLabel(post.author_name,post.author_id):node('span','','Shopping Council')),node('p','council-body',post.body));
 if(post.updated>post.created)article.append(node('small','muted','Updated '+dateLabel(post.updated)));
 if(manage)article.append(add(node('div','council-post-actions'),btn('Edit',()=>editAnnouncement(post)),btn('Remove',()=>removeAnnouncement(post),'market-button danger')));
 return article;
}
function showCouncilRules(){
 open('Shopping Rules');body.append(councilRuleContent(state.shoppingRules||{}));
}
function showCouncilAnnouncements(postId){
 open('Shopping Announcements');
 const posts=[...(state.shoppingAnnouncements||[])].sort((a,b)=>(b.updated||b.created)-(a.updated||a.created));
 const selected=posts.find(p=>p.id===postId);
 if(selected){body.append(councilAnnouncementCard(selected),btn('View All Announcements',()=>showCouncilAnnouncements(),'market-button'));return}
 const list=node('div','council-posts');
 if(!posts.length)list.append(empty('No Announcements Yet','Updates from the Shopping Council will appear here.'));
 else list.append(...posts.map(p=>councilAnnouncementCard(p)));
 body.append(list);
}
function enquiryAvailable(){return live&&Array.isArray(state.enquiries)}
function enquiryBadge(e){return node('span','badge enquiry-badge '+(e.status==='new'?'new':e.status==='in_progress'?'progress':'resolved'),enquiryStatuses[e.status]||'Unknown')}
function enquiryTitle(e){return enquirySubjects[e.subject]||'Other'}
function contactCouncil(){
 if(!canAct('Contact Shopping Council'))return;
 if(!enquiryAvailable()){open('Contact Shopping Council');body.append(node('p','muted','Council messages are temporarily unavailable. Please try again later.'));return}
 open('Contact Shopping Council',true);
 const f=node('form','enquiry-form'),[sw,subject]=field('Subject','select','',{required:true,options:[['','Choose a Subject'],...Object.entries(enquirySubjects)]}),[mw,msg]=field('Message','textarea','',{required:true,maxLength:2000,rows:7,placeholder:'Tell the Council what you need help with…'}),count=node('small','muted','0 / 2,000 Characters');
 msg.addEventListener('input',()=>{count.textContent=msg.value.length.toLocaleString()+' / 2,000 Characters'});
 mw.append(count);
 f.append(node('p','muted','Your message is private to you and the Shopping Council. Check My Requests for a reply.'),sw,mw);
 formActions(f,'Send Message',async()=>{if(!msg.value.trim())throw Error('Write a message first.');await mutate('enquiry.create',{subject:subject.value,message:msg.value.trim()},'Message sent to the Shopping Council.',()=>{open('Message Sent');body.append(node('p','','The Shopping Council has received your message. You can check its status and any response in My Requests.'),add(node('div','form-actions'),btn('Done',close),btn('View My Requests',()=>{close();tab='requests';render()},'market-button primary')))})});
 body.append(f);
}
function enquiryRow(e,council=false){
 const row=node('article','enquiry-row'),title=add(node('div','enquiry-row-title'),node('h3','',enquiryTitle(e)),enquiryBadge(e));
 const meta=add(node('div','enquiry-meta'),council?playerLabel(e.sender_name,e.sender_id):null,node('small','muted',new Date(e.created).toLocaleString()));
 const info=add(node('div','enquiry-row-info'),title,meta,node('p','enquiry-excerpt',e.message));
 if(!council&&e.reply)info.append(node('small','enquiry-replied','Council Response Available'));
 return add(row,info,btn(council?'Open Message':'View Message',()=>showEnquiry(e.id,council),'market-button'));
}
function showEnquiry(id,council=false){
 if(council&&!account?.canManage||!council&&!account?.canPost)return;
 const e=(council?state.councilEnquiries:state.enquiries)?.find(x=>x.id===id);if(!e)return;
 open(enquiryTitle(e),council);
 body.append(add(node('div','enquiry-dialog-meta'),enquiryBadge(e),playerLabel(e.sender_name,e.sender_id),node('small','muted',new Date(e.created).toLocaleString())),add(node('article','council-paper'),node('h3','','Message'),node('p','council-body',e.message)));
 if(!council){
  if(e.reply)body.append(add(node('article','council-paper enquiry-response'),node('h3','','Council Response'),e.reply_author_name?playerLabel(e.reply_author_name):null,node('p','council-body',e.reply)));
  else body.append(node('p','muted','No response from the Council yet.'));
  return;
 }
 const f=node('form','enquiry-form'),[sw,st]=field('Status','select',e.status,{options:Object.entries(enquiryStatuses)}),[rw,reply]=field('Response to Player','textarea',e.reply||'',{maxLength:2000,rows:6,placeholder:'Write your response (optional)…'});
 f.append(sw,rw,node('p','muted','The sender can read your response in My Requests. No Discord message is sent.'));
 if(e.reply_author_name)f.append(add(node('small','muted market-owners'),node('span','','Last Response By'),playerLabel(e.reply_author_name)));
 formActions(f,'Save Changes',()=>mutate('enquiry.update',{id:e.id,revision:e.revision,status:st.value,reply:reply.value.trim()},'Message updated.'),close);
 body.append(f);
}
function myEnquiries(){
 const list=state.enquiries||[],wrap=node('section','my-enquiries');
 wrap.append(section('Council Messages','',btn('Contact Shopping Council',contactCouncil,'market-button')));
 if(!enquiryAvailable())wrap.append(node('p','muted','Council messages are temporarily unavailable. Please try again later.'));
 else if(!list.length)wrap.append(empty('No Council Messages','Messages you send to the Shopping Council will appear here.'));
 else wrap.append(add(node('div','enquiry-list'),...list.map(e=>enquiryRow(e))));
 if(list.length>=100)wrap.append(node('p','muted','Showing your 100 most recent messages.'));
 return wrap;
}
const manageSections=[['inbox','Council Inbox'],['shops','Shops'],['stock','Stock Review'],['wanted','Wanted Listings'],['editorial','Rules & Announcements'],['history','Management History']];
function renderManage(){
 if(!account?.canManage)return;
 const waiting=(state.councilEnquiries||[]).filter(e=>e.status!=='resolved').length;
 const heading=add(node('div','manage-heading jmc-management-heading'),add(node('div'),node('h2','','Shopping Council Management'),node('p','muted','Manage shops, respond to players and maintain the Shopping District.')),btn('Refresh',()=>load().catch(e=>message(e.message,true))));
 const nav=node('nav','manage-nav jmc-management-nav');nav.setAttribute('aria-label','Council management sections');
 for(const [id,label] of manageSections){
  const b=btn(label,()=>{manageView=id;render()},'manage-nav-button');b.setAttribute('aria-pressed',String(manageView===id));if(id===manageView)b.classList.add('active');if(id==='inbox'&&waiting)b.append(node('span','manage-count jmc-management-count',waiting+(state.councilEnquiries.length>=200?'+':'')));nav.append(b)
 }
 const panel=node('section','manage-workspace jmc-management-workspace');content.append(heading,nav,panel);
 if(manageView==='inbox')renderCouncilInbox(panel);
 else if(manageView==='shops')renderManageShops(panel);
 else if(manageView==='editorial')panel.append(councilPanel());
 else if(manageView==='stock'){panel.append(section('Stock Review',''));showStockReview(panel)}
 else if(manageView==='wanted'){panel.append(section('Wanted Listings',''));showWantedModeration(panel)}
 else if(manageView==='history'){panel.append(section('Management History',''));showManagementHistory(undefined,undefined,panel)}
 content.append(node('p','help-note','Council controls apply only to the Marketplace.'));
}
function renderCouncilInbox(panel){
 const list=state.councilEnquiries;
 panel.append(section('Council Inbox',Array.isArray(list)?list.filter(e=>e.status!=='resolved').length+' Open':''),node('p','muted','Private messages from players, including council applications, questions and concerns.'));
 if(!Array.isArray(list)){panel.append(empty('Inbox Unavailable','Messages are temporarily unavailable. Please try again later.'));return}
 const [fw,filter]=field('Status','select',inboxFilter,{options:[['open','Open Messages'],['new','New'],['in_progress','In Progress'],['resolved','Resolved'],['all','All Messages']]}),[sw,searchInput]=field('Search Messages','search',inboxQuery,{placeholder:'Player, subject or message'});
 const rows=node('div','enquiry-list');
 function refresh(){
  inboxFilter=filter.value;inboxQuery=searchInput.value;
  const q=normalized(inboxQuery);const filtered=list.filter(e=>(inboxFilter==='all'||(inboxFilter==='open'?e.status!=='resolved':e.status===inboxFilter))&&normalized(enquiryTitle(e)+' '+e.sender_name+' '+e.message).includes(q));
  rows.replaceChildren(...(filtered.length?filtered.map(e=>enquiryRow(e,true)):[empty('No Matching Messages',inboxFilter==='open'?'New player messages will appear here.':'Try another status or search.')]));
 }
 filter.onchange=searchInput.oninput=refresh;
 panel.append(add(node('div','manage-filters'),fw,sw),rows);if(list.length>=200)panel.append(node('p','muted','Showing up to 200 messages, with open messages first.'));refresh();
}
function renderManageShops(panel){
 const all=[...state.shops,...(state.archivedShops||[])].filter(s=>!s.draft||owner(s)||account.canManageOthers);
 const [fw,filter]=field('Shop Status','select',manageShopFilter,{options:[['published','Published Shops'],['active','Active'],['inactive','Inactive'],['archived','Archived'],['draft','Drafts'],['all','All Shops']]}),[sw,q]=field('Search Shops','search',manageShopQuery,{placeholder:'Shop name or owner'});
 panel.append(section('Manage Shops','',account.canManageOthers?btn('List for a Player',()=>chooseOwner(),'market-button primary'):null),node('p','muted','Inactive shops stay visible to players. Archived shops are hidden but can be restored.'),add(node('div','manage-filters'),fw,sw));
 const rows=node('div','manage-shop-list');panel.append(rows);
 function refresh(){
  manageShopFilter=filter.value;manageShopQuery=q.value;const query=normalized(manageShopQuery);
  const shops=all.filter(s=>(manageShopFilter==='all'||(manageShopFilter==='published'?!s.draft&&!s.archived:manageShopFilter==='draft'?s.draft:manageShopFilter==='archived'?s.archived:!s.archived&&!s.draft&&(manageShopFilter==='inactive'?s.inactive:!s.inactive)))&&normalized(s.name+' '+ownerNames(s)).includes(query));
  rows.replaceChildren(...(shops.length?shops.map(manageShopRow):[empty('No Matching Shops','Try another status or search.')]));
 }
 filter.onchange=q.oninput=refresh;refresh();
}
function manageShopRow(s){
 const label=s.draft?'Draft':s.archived?'Archived':s.inactive?'Inactive':'Active',tag=node('span','badge '+(s.inactive||s.archived?'inactive':''),label);
 const thumb=s.photos?.length?photoImg(s.photos[0],'manage-shop-thumb',s.name):add(node('div','manage-shop-thumb manage-shop-placeholder'),itemIcon(s.items[0]||{}));
 const info=add(node('div','manage-shop-info'),add(node('div','manage-shop-title'),node('h3','',s.name||'Untitled Shop'),tag),ownersLabel(s),node('small','muted',s.items.length+' '+(s.items.length===1?'Listing':'Listings')));
 const actions=node('div','manage-shop-actions');
 if(!s.draft)actions.append(btn('View Shop',()=>showShop(s.id)));
 if((!s.archived&&owner(s))||account.canManageOthers)actions.append(btn(s.draft?'Edit Draft':'Edit Shop',()=>editShop(s.id)));
 if(account.canManageOthers)actions.append(btn('Change Owner',()=>chooseOwner(s)));
 if(!s.draft){if(!s.archived)actions.append(btn(s.inactive?'Mark Active':'Mark Inactive',()=>changeInactive(s)));actions.append(btn(s.archived?'Restore Shop':'Archive Shop',()=>changeArchived(s)))}
 actions.append(btn('History',()=>showManagementHistory(s.id,s.name)));
 return add(node('article','manage-shop-row'),thumb,info,actions)
}

function councilPanel(){
 const wrap=node('section','council-panel'),rules=state.shoppingRules||{body:'',revision:0},announcements=state.shoppingAnnouncements||[];
 wrap.append(section('Rules & Announcements','',btn('New Announcement',()=>editAnnouncement(),'market-button primary')));
 wrap.append(node('p','muted','Publish rules and announcements for players. No Discord notifications are sent.'));
 const rulesBox=add(node('article','council-paper'),add(node('div','council-paper-header'),node('h3','','Shopping Rules'),btn('Edit Rules',()=>editRules(),'market-button')),councilRuleContent(rules));
 wrap.append(rulesBox);
 const posts=add(node('div','council-posts'),section('Shopping Announcements',announcements.length+' '+(announcements.length===1?'Post':'Posts')));
 if(!announcements.length)posts.append(empty('No Announcements Yet','Updates from the Shopping Council will appear here.'));
 else posts.append(...announcements.map(p=>councilAnnouncementCard(p,true)));
 wrap.append(posts);return wrap;
}

function stockReviewRow(entry){
 const status=entry.days===null?'Report Date Unknown':entry.days===0?'Reported Today':entry.days+' Day'+(entry.days===1?'':'s')+' Out of Stock';
 const info=add(node('div','stock-review-info'),add(node('strong','',entry.item_name),entry.inactive?node('span','badge inactive','Inactive Shop'):null),add(node('span','muted'),node('span','',entry.shop_name+' · '),playerLabel(entry.owner_name)));
 const date=entry.out_since===null?'':new Date(entry.out_since).toLocaleDateString();
 const age=add(node('div','stock-review-age'),node('span',entry.days>=30?'stock-review-overdue':'muted',status),entry.days>=30?node('span','badge low','Review Needed'):null,date?node('small','muted',date):null);
 return add(node('article','stock-review-row'),itemIcon({icon_id:entry.icon_id,item_id:entry.minecraft_id}),info,age,btn('View Shop',()=>showShop(entry.shop_id),'market-button'));
}
async function showStockReview(panel){
 if(!account?.canManage)return;
 if(!panel)open('Out of Stock');const target=panel||body;
 const summary=node('p','muted','Loading current reports…'),list=node('div','history-list'),feedback=node('p','muted'),more=btn('Load More',()=>loadPage(),'market-button');
 more.hidden=true;target.append(summary,node('p','muted','Items out of stock for 30 days or longer are highlighted for Council review. No shops are automatically marked inactive.'),list,add(node('div','history-actions'),feedback,more));
 let offset=0,loading=false;
 async function loadPage(){
  if(loading||(!panel&&!dialog.open)||!list.isConnected||!account?.canManage)return;loading=true;more.disabled=true;
  try{
   if(!live)throw Error('Stock review is temporarily unavailable.');
   const r=await fetch(api+'out-of-stock?offset='+offset,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(r.status===404)throw Error('Stock review is temporarily unavailable. Please try again later.');
   if(!r.ok)throw Error('Could not load stock reports. Please try again.');
   const data=await r.json();if(!list.isConnected||(!panel&&!dialog.open)||!account?.canManage)return;
   summary.textContent=data.total+' Out of Stock · '+data.overdue+' Need Review (30+ Days)';
   for(const entry of data.entries)list.append(stockReviewRow(entry));
   offset+=data.entries.length;feedback.textContent=offset?'':'No items are currently reported out of stock.';more.hidden=!data.more;more.textContent='Load More';
  }catch(e){if(!list.isConnected)return;summary.textContent='';feedback.textContent=e.message;more.hidden=false;more.textContent='Retry'}
  finally{loading=false;more.disabled=false}
 }
 await loadPage();
}
function historyValue(value,field=''){
 const key=field.split(' · ').at(-1);
 const labels=key==='Status'?{...statusLabels,...enquiryStatuses,open:'Open',fulfilled:'Fulfilled'}:key==='Stock'?{in:'Restocked / Available',out:'Out of Stock / Unavailable',low:'Limited Availability',unknown:'Not Reported / Ask Owner'}:key==='Type'?{vanilla:'Item/Block',custom:'Custom Item',service:'Service'}:null;
 if(typeof value==='string'&&labels&&Object.hasOwn(labels,value))return labels[value];
 if(value===null||value===undefined)return '—';
 if(typeof value==='boolean')return value?'Yes':'No';
 if(Array.isArray(value))return value.length?value.map(v=>historyValue(v,field)).join(', '):'None';
 if(typeof value==='object')return Object.entries(value).filter(([,v])=>v!==null&&v!=='').map(([k,v])=>k+': '+historyValue(v,k)).join(' · ');
 return String(value);
}
function historyRow(entry){
 const details=node('details','history-entry'),summary=node('summary','history-summary');
 const heading=add(node('span','history-heading'),node('strong','',String(entry.action||'Change').replace('Council Enquiry','Council Message')),node('small','muted',entry.target_name||'Untitled Shop'));
 const player=playerLabel(entry.actor_name,entry.actor_id);player.classList.add('jmc-history-player');const time=node('time','muted',new Date(entry.created).toLocaleString('en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}));const actor=add(node('span','history-actor'),player,time);
 summary.append(heading,actor);
 const changes=node('div','history-changes');
 if(!entry.changes?.length)changes.append(node('p','muted','No field changes.'));
 for(const c of entry.changes||[]){
  const before=add(node('div','history-value history-before'),node('small','muted','Before'),node('p','',historyValue(c.before,c.field)));
  const after=add(node('div','history-value history-after'),node('small','muted','After'),node('p','',historyValue(c.after,c.field)));
  changes.append(add(node('div','history-change'),node('strong','',c.field),add(node('div','history-comparison'),before,after)));
 }
 return add(details,summary,changes);
}
async function showManagementHistory(shopId,shopName,panel){
 if(!account?.canManage)return;
 if(!panel)open(shopName?'History · '+shopName:'Management History');const target=panel||body;
 const intro=node('p','muted jmc-history-intro','Review recorded shop, listing, request and moderation changes.');
 const list=node('div','history-list jmc-history-list'),feedback=node('p','muted','Loading history…'),more=btn('Load More',()=>loadPage(),'market-button');more.hidden=true;
 const searchBox=node('input');searchBox.type='search';searchBox.placeholder='Search History';searchBox.setAttribute('aria-label','Search loaded history');
 const actionFilter=node('select');actionFilter.setAttribute('aria-label','Filter history by action');actionFilter.append(new Option('All Actions',''));
 const count=node('p','jmc-history-count');const entries=[];let hasMore=false;
 function renderRows(){const q=searchBox.value.trim().toLowerCase(),action=actionFilter.value;const rows=entries.filter(e=>(!action||e.action===action)&&(!q||[e.action,e.target_name,e.actor_name,JSON.stringify(e.changes)].join(' ').toLowerCase().includes(q)));list.replaceChildren(...rows.map(historyRow));count.textContent=rows.length+' '+(rows.length===1?'Record':'Records')+(hasMore?' · Showing loaded records; load more to search older history':'');if(!rows.length&&entries.length)list.append(node('p','muted','No matching history records.'));}
 searchBox.addEventListener('input',renderRows);actionFilter.addEventListener('change',renderRows);
 const actions=add(node('div','history-actions'),feedback,more);
 target.append(intro,add(node('div','jmc-history-filters'),searchBox,actionFilter),count,list,actions);
 let cursor=null,loading=false;
 async function loadPage(){
  if(loading||!account?.canManage||(!panel&&!dialog.open)||!list.isConnected)return;
  loading=true;more.disabled=true;
  try{
   const query=new URLSearchParams();if(shopId)query.set('shop',shopId);if(cursor){query.set('before',String(cursor.created));query.set('cursor',cursor.id)}
   if(!live)throw Error('Management history is temporarily unavailable.');
   const r=await fetch(api+'history?'+query,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(r.status===404)throw Error('Management history is temporarily unavailable. Please try again later.');
   if(!r.ok)throw Error('Could not load history. Please try again.');
   const data=await r.json();if(!list.isConnected||(!panel&&!dialog.open)||!account?.canManage)return;
   entries.push(...data.entries);hasMore=!!data.more;const selected=actionFilter.value;actionFilter.replaceChildren(new Option('All Actions',''),...[...new Set(entries.map(e=>e.action))].sort().map(a=>new Option(String(a).replace('Council Enquiry','Council Message'),a)));actionFilter.value=selected;renderRows();
   if(data.entries.length)cursor=data.entries.at(-1);
   feedback.textContent=cursor?'':'No changes recorded yet.';
   more.hidden=!data.more;more.textContent='Load More';
  }catch(e){if(!list.isConnected)return;feedback.textContent=e.message;more.hidden=false;more.textContent='Retry'}
  finally{loading=false;more.disabled=false}
 }
 await loadPage();
}

function editRules(){
 if(!account?.canManage)return;const r=state.shoppingRules||{body:'',revision:0};open('Edit Shopping Rules',true);dialog.classList.add('rules-editor-dialog');
 const f=node('form','rules-editor-form'),[w,v]=field('Shopping Rules','textarea',r.body,{maxLength:32000,rows:22,placeholder:'Paste or write the Shopping District rules'});
 const preview=node('section','rules-editor-preview'),count=node('small','muted');
 const refresh=()=>{count.textContent=v.value.length.toLocaleString()+' / 32,000 Characters';preview.replaceChildren(node('h3','','Preview'),councilRulesDocument(v.value))};
 v.addEventListener('input',refresh);refresh();
 w.append(count);
 f.append(node('p','muted','Use **Heading** for section headings and numbered lines for rules. Existing Discord formatting is supported.'),add(node('div','rules-editor-layout'),w,preview));
 formActions(f,'Publish Rules',()=>mutate('council.rules.save',{body:v.value,revision:r.revision},'Shopping rules updated.'));body.append(f);
}
function editAnnouncement(post){
 if(!account?.canManage)return;open(post?'Edit Announcement':'New Announcement',true);
 const f=node('form'),[tw,t]=field('Title','text',post?.title||'',{required:true,maxLength:120}),[bw,b]=field('Announcement','textarea',post?.body||'',{required:true,maxLength:5000,rows:8});
 f.append(node('p','muted','This announcement will be published on the Marketplace. No Discord notification is sent.'),tw,bw);
 formActions(f,post?'Save Changes':'Publish Announcement',()=>mutate('council.announcement.save',{id:post?.id,revision:post?.revision,title:t.value.trim(),body:b.value.trim()},'Announcement saved.'));body.append(f);
}
function removeAnnouncement(post){
 if(!account?.canManage)return;open('Remove Announcement');body.append(node('p','','Remove “'+post.title+'” from Shopping Announcements?'));
 const f=node('form');formActions(f,'Remove Announcement',()=>mutate('council.announcement.remove',{id:post.id,revision:post.revision},'Announcement removed.'));body.append(f);
}
function changeInactive(shop){
 if(!account?.canManage||shop.draft)return;const inactive=!shop.inactive;open(inactive?'Mark Shop Inactive':'Mark Shop Active');
 body.append(node('p','',inactive?'Mark '+shop.name+' as inactive? The shop remains listed and its details, stock and requests stay unchanged.'+(state.deliveryEnabled?' Opted-in owners will receive a friendly notification.':' No Discord notifications will be sent.'):'Remove the Inactive badge from '+shop.name+'? Its listings and requests will remain unchanged.'));
 const f=node('form');formActions(f,inactive?'Mark Inactive':'Mark Active',()=>mutate('council.shop.inactive',{shop_id:shop.id,inactive,revision:shop.inactive_revision||0},inactive?'Shop marked inactive.':'Shop marked active.'));body.append(f);
}
function changeArchived(shop){
 if(!account?.canManage||shop.draft)return;const archived=!shop.archived;open(archived?'Archive Shop':'Restore Shop');
 body.append(node('p','',archived?'Archive '+shop.name+'? It will be hidden from players and visible only in Manage. Its listings, photos, stock and requests are kept so it can be restored later.':'Restore '+shop.name+' to the Marketplace? Its previous details and requests will become visible again.'));
 const f=node('form');formActions(f,archived?'Archive Shop':'Restore Shop',()=>mutate('council.shop.archive',{shop_id:shop.id,archived,revision:shop.archived_revision||0},archived?'Shop archived.':'Shop restored.'));body.append(f);
}
function showWantedModeration(panel){
 if(!account?.canManage)return;
 if(!panel)open('Manage Wanted Listings');const target=panel||body;
 const active=(state.wanted||[]).filter(wantedActive).sort((a,b)=>b.created-a.created);
 target.append(node('p','muted',active.length+' Active Request'+(active.length===1?'':'s')+' · Removed requests remain in Management History.'));
 const list=node('div','wanted-list');
 for(const w of active){
  const details=add(node('div','wanted-detail'),itemName(w),playerLabel(w.requester_name),node('small','muted',(w.kind==='service'?'Service':quantityLabel(w.quantity,w.quantity_unit))+' · '+(w.price?paymentText(w.price,w.currency_id):'Negotiable')));
  if(w.note)details.append(node('p','wanted-note',w.note));
  details.append(node('small','muted','Expires '+dateLabel(w.expires)));
  list.append(add(node('article','wanted-row'),details,add(node('div','wanted-actions'),btn('History',()=>showManagementHistory(w.id,w.name),'market-button'),btn('Remove',()=>moderateWanted(w),'market-button danger'))));
 }
 if(!active.length)list.append(empty('No Active Requests','New wanted listings will appear here.'));
 target.append(list);
}
function moderateWanted(w){
 if(!account?.canManage||!wantedActive(w))return;
 open('Remove Wanted Listing');
 body.append(node('p','','Remove '+w.name+' requested by '+w.requester_name+'? It will no longer appear publicly. Its original details and your reason will be kept in History.'));
 const f=node('form'),[wrap,reason]=field('Reason','textarea','',{required:true,maxLength:300,rows:4});
 f.append(wrap);formActions(f,'Remove Request',()=>mutate('wanted.moderate',{id:w.id,reason:reason.value.trim()},'Wanted listing removed.',close),close);body.append(f);
}
function wantedActive(w){return w.status==='open'&&w.expires>Date.now()}
function matchingShops(item){if(!item)return [];return state.shops.filter(s=>!s.draft&&s.items.some(i=>i.item_id===item&&i.stock!=='out'))}
function wantedSection(mine){
 const wrap=node('section','wanted-section'),all=(state.wanted||[]).filter(w=>mine?w.mine:wantedActive(w)&&(category!=='Services'||w.kind==='service')&&normalized(search).split(/\s+/).filter(Boolean).every(q=>normalized(w.name+' '+w.item_id).includes(q)));
 const action=btn('Post a Request',()=>wantedForm(),'market-button');
 wrap.append(section(mine?'My Wanted Listings':'Wanted Listings','',action),node('p','muted',mine?'Your community requests.':'Can’t find what you need in a shop? Ask the community.'));
 const rows=node('div','wanted-list'),sorted=all.slice().sort((a,b)=>Number(wantedActive(b))-Number(wantedActive(a))||b.created-a.created);
 for(const w of sorted.slice(0,mine||wantedExpanded?sorted.length:3)){
  const open=wantedActive(w),status=open?'Open':w.status==='open'?'Expired':w.status==='fulfilled'?'Fulfilled':w.moderated?'Removed by Council':'Cancelled';
  const card=node('article','wanted-row'),details=add(node('div','wanted-detail'),itemName(w),node('small','muted',(w.kind==='service'?'Service':quantityLabel(w.quantity,w.quantity_unit))+' · '+(w.price? paymentText(w.price,w.currency_id):'Negotiable')),playerLabel(w.requester_name,w.requester));
  if(w.note)details.append(node('p','wanted-note',w.note));
  if(open)details.append(node('small','muted','Expires '+dateLabel(w.expires)));else details.append(node('small','muted',status));
  if(w.mine&&open&&w.offers?.length)details.append(add(node('small','wanted-offers market-owners'),node('span','','Interested:'),...w.offers.map(o=>playerLabel(o.account_name,o.account_id)),node('span','','· Arrange the trade in-game.')));
  const actions=node('div','wanted-actions');
  if(account?.canPost&&open){
   if(w.mine){actions.append(btn('Mark Fulfilled',()=>mutate('wanted.close',{id:w.id,status:'fulfilled'},'Request marked fulfilled.')),btn('Cancel',()=>mutate('wanted.close',{id:w.id,status:'cancelled'},'Request cancelled.')))}
   else{const offered=w.offers?.some(o=>o.mine);actions.append(btn(offered?'Withdraw Interest':'Interested',()=>mutate('wanted.offer',{id:w.id,enabled:!offered},offered?'Interest withdrawn.':'Interest registered. Arrange the trade with '+w.requester_name+' in-game.')))}
  }
  rows.append(add(card,details,actions));
 }
 if(sorted.length)wrap.append(rows);else wrap.append(node('p','wanted-empty muted',mine?'You have no wanted listings yet.':search.trim()?'No matching requests.':'No active requests.'));
 if(!mine&&all.length>3)wrap.append(btn(wantedExpanded?'Show Less':'View All '+all.length+' Requests',()=>{wantedExpanded=!wantedExpanded;render()},'market-button wanted-more'));
 return wrap;
}
function wantedForm(){
 if(!canAct())return;open('Post a Request',true);dialog.classList.add('shop-edit-dialog');const f=node('form','wanted-editor-form'),suggest=node('div','wanted-suggestions');
 const [kw,k]=field('Request Type','select','item',{options:[['item','Item/Block'],['custom','Custom Item'],['service','Service']]}),[tw,t]=field('Request Name','text','',{maxLength:90,placeholder:'e.g. Swift Sneak III Book'}),picker=itemPicker('Item/Block','',recommend),icon=itemPicker('Listing Icon','paper'),[qw,q,qu]=quantityFields('Quantity'),[pw,p]=field('Total Offer','number','0',{required:true,min:0,max:100000,step:1}),payment=itemPicker('Payment Item','diamond'),[nw,n]=field('Details','textarea','',{maxLength:600,placeholder:'Any details or trade preferences'});
 function recommend(){suggest.replaceChildren();const standard=k.value==='item',term=normalized(t.value);const shops=standard?matchingShops(picker.value):state.shops.filter(s=>!s.draft&&s.items.some(i=>listingKind(i)===k.value&&i.stock!=='out'&&term.length>2&&normalized(i.name).includes(term)));if(shops.length){suggest.append(node('strong','','Try These Shops First'),node('p','muted','They already offer what you need. Availability may vary.'));for(const s of shops.slice(0,5))suggest.append(btn(s.name+(s.inactive?' · Inactive':''),()=>confirmLeave(()=>showShop(s.id)),'market-button'))}}
 if(search.trim()){const found=catalogEntries.find(([id,name])=>normalized(name)===normalized(search)||normalized(id)===normalized(search));if(found)picker.value=found[0]}
 function switchKind(){const service=k.value==='service',standard=k.value==='item';picker.box.hidden=!standard;icon.box.hidden=standard;tw.hidden=standard;t.disabled=standard;t.required=!standard;tw.firstChild.textContent=service?'Service Name':'Item Name';t.placeholder=service?'e.g. Custom Trees or Redstone Help':'e.g. Swift Sneak III Book';qw.hidden=service;q.disabled=qu.disabled=service;q.required=!service;n.required=service;n.placeholder=service?'Describe the work, location and any requirements':'Any details or trade preferences (optional)';recommend()}k.onchange=()=>{picker.close();icon.close();if(k.value==='service'&&(!icon.value||icon.value==='paper'))icon.value='grass_block';if(k.value==='custom'&&(!icon.value||icon.value==='grass_block'))icon.value='paper';switchKind()};t.oninput=recommend;
 add(f,node('p','muted','Requests expire after 7 days. A zero offer means the price is negotiable.'),shopSection('Request Details',kw,picker.box,tw,icon.box,suggest,qw,nw),shopSection('Offer',add(node('div','payment-fields'),pw,payment.box)));switchKind();
 const previewBox=shopSection('Request Preview'),previewContent=node('div','wanted-editor-preview');previewBox.append(previewContent);f.append(previewBox);
 const saveStatus=node('span','editor-save-status'),error=node('p','editor-error-summary');saveStatus.setAttribute('role','status');error.hidden=true;error.setAttribute('role','alert');
 const cancel=btn('Cancel',()=>confirmLeave(close)),submit=node('button','primary','Post Request');submit.type='submit';
 const actions=add(node('div','editor-action-buttons'),cancel,node('span','editor-action-spacer'),submit),footer=add(node('div','shop-editor-actions'),add(node('div','editor-footer-status'),saveStatus,error),actions);f.append(footer);f.noValidate=true;
 const snapshot=()=>JSON.stringify([k.value,t.value,picker.value,icon.value,q.value,qu.value,p.value,payment.value,n.value]),initial=snapshot();let invalid=null,saving=false;
 function jump(target){const top=target.getBoundingClientRect().top-dialog.getBoundingClientRect().top+dialog.scrollTop-dialog.querySelector('.dialog-top').offsetHeight-18;dialog.scrollTop=Math.max(0,top)}
 function clearIssue(){invalid?.removeAttribute('aria-invalid');invalid=null;error.hidden=true;error.textContent=''}
 function issue(msg,target){clearIssue();error.textContent=msg;error.hidden=false;if(target){invalid=target;invalid.setAttribute('aria-invalid','true');jump(target.closest('label,.item-picker')||target);target.focus({preventScroll:true})}}
 function confirmLeave(next){if(saving||busy||footer.querySelector('.editor-confirmation'))return;if(snapshot()===initial){next();return}const box=add(node('div','editor-confirmation'),node('strong','','Discard unsaved changes?'),node('p','muted','Your request will not be posted.'));const keep=btn('Keep Editing',()=>{box.remove();actions.hidden=false;cancel.focus()}),discard=btn('Discard Changes',next,'market-button destructive-action');box.append(add(node('div','editor-confirm-buttons'),keep,discard));actions.hidden=true;footer.append(box);keep.focus({preventScroll:true})}
 function data(){const standard=k.value==='item',service=k.value==='service';return {kind:k.value,title:standard?'':t.value.trim(),item_id:standard?picker.value:icon.value,quantity:service?1:Number(q.value)*Number(qu.value),quantity_unit:service?1:Number(qu.value),price:Number(p.value),currency_id:payment.value,note:n.value}}
 function refresh(){clearIssue();saveStatus.textContent=snapshot()===initial?'No Unsaved Changes':'Unsaved Changes';const w=data(),name=w.kind==='item'?itemNameFor(w.item_id):w.title;previewBox.hidden=!name;if(previewBox.hidden){previewContent.replaceChildren();return}const details=add(node('div','wanted-detail'),itemName({...w,name}),node('small','muted',(w.kind==='service'?'Service':quantityLabel(w.quantity,w.quantity_unit))+' · '+(w.price?paymentText(w.price,w.currency_id):'Negotiable')),playerLabel(account.name,account.id));if(w.note)details.append(node('p','wanted-note',w.note));details.append(node('small','muted','Expires '+dateLabel(Date.now()+7*86400000)));previewContent.replaceChildren(add(node('article','wanted-row'),details))}
 f.addEventListener('input',refresh);f.addEventListener('change',refresh);
 f.addEventListener('submit',async e=>{e.preventDefault();if(busy||saving||footer.querySelector('.editor-confirmation'))return;clearIssue();const w=data(),standard=w.kind==='item',service=w.kind==='service',choice=standard?picker:icon;if(!choice.value)return issue(standard?'Choose an item or block.':'Choose a representative icon.',choice.box.querySelector('.picker-selection'));if(!standard&&!t.value.trim())return issue('Enter a request name.',t);if(service&&!n.value.trim())return issue('Describe the service you need.',n);if(!service&&!q.checkValidity())return issue('Enter a whole-number quantity from 1 to 100,000.',q);if(!p.checkValidity())return issue('Enter a whole-number offer from 0 to 100,000.',p);if(!payment.value)return issue('Choose a payment item.',payment.box.querySelector('.picker-selection'));busy=saving=true;submit.disabled=cancel.disabled=true;try{await request('wanted.create',w);render();message('Wanted listing posted.');close()}catch(e){issue(e.message)}finally{busy=saving=false;submit.disabled=cancel.disabled=false}});
 body.append(f);refresh();
}
function renderRequests(reqs,incoming){
 if(!reqs.length){content.append(empty('No Requests Yet',incoming?'Out-of-stock reports and order requests for your shops will appear here.':'Requests you send to shops will appear here.'));return}
 const list=node('div','request-list');for(const r of reqs){
  const c=node('article','request-card'),name=r.kind==='restock'?'Out of Stock Report':'Custom/Bulk Order';
  add(c,add(node('div','row'),node('h3','',name+' · '+(r.item_name||'Custom Item')),node('span','badge '+(r.status==='declined'?'out':r.status==='open'?'low':''),(r.kind==='restock'&&r.status==='declined'?'Dismissed':r.kind==='restock'&&r.status==='completed'?'Restocked':statusLabels[r.status]||r.status))),add(node('div','shop-meta market-owners'),node('span','',r.shop_name),incoming?node('span','','· From'):null,incoming?playerLabel(r.requester_name,r.requester):null),r.quantity?node('div','description','Quantity: '+quantityLabel(r.quantity,r.quantity_unit)):null,r.offer_price?node('div','description','Offer: '+paymentText(r.offer_price,r.currency_id)):null,r.note?node('p','description',r.note):null);
  const row=node('div','row');
  if(incoming&&['open','accepted'].includes(r.status)){if(r.status==='open'&&r.kind!=='restock')row.append(btn('Accept',()=>changeStatus(r,'accepted')));row.append(btn(r.kind==='restock'?'Mark Restocked':'Mark Completed',()=>changeStatus(r,'completed'),'market-button primary'),btn(r.kind==='restock'?'Dismiss Report':'Decline',()=>changeStatus(r,'declined')))}
  if(!incoming&&r.status==='open')row.append(btn('Cancel Request',()=>changeStatus(r,'cancelled')));
  if(row.childNodes.length)c.append(row);list.append(c)
 }content.append(list)
}
async function changeStatus(r,s){await mutate('request.status',{id:r.id,status:s},r.kind==='restock'&&s==='completed'?'Item marked restocked.':r.kind==='restock'&&s==='declined'?'Report dismissed.':'Request updated.')}
function open(title,protect=false){dialog.classList.remove('rules-editor-dialog','shop-detail-dialog','shop-edit-dialog');dialog.querySelector('.shop-editor-nav')?.remove();dialog.dataset.protected=String(protect);dialog.querySelector('.close-button').hidden=protect;$('#dialog-title').textContent=title;body.replaceChildren();if(!dialog.open)dialog.showModal();if(protect){const h=$('#dialog-title');h.tabIndex=-1;h.focus({preventScroll:true})}dialog.scrollTop=0}
function close(){if(dialog.open)dialog.close()}
dialog.querySelector('.close-button').onclick=()=>{if(dialog.dataset.protected!=='true')close()};dialog.addEventListener('cancel',e=>{if(dialog.dataset.protected==='true')e.preventDefault()});dialog.addEventListener('click',e=>{if(dialog.dataset.protected!=='true'&&e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
function showShop(id,initialSearch=''){
 const s=state.shops.find(x=>x.id===id)||(tab==='manage'&&account?.canManage?(state.archivedShops||[]).find(x=>x.id===id):null);if(!s)return;if(s.draft){editShop(id);return}viewed=id;open(s.name);dialog.classList.add('shop-detail-dialog');
 if(s.archived)body.append(add(node('div','inactive-notice archived-notice'),node('span','badge archived','Archived'),node('p','','Only the Shopping Council can view this shop. Restore it to make it available again.')));else if(s.inactive)body.append(add(node('div','inactive-notice'),node('span','badge inactive','Inactive'),node('p','','This shop may not receive stock updates or respond to requests until its owner returns.')));
 const overview=node('div','shop-detail-overview'),info=node('div','shop-detail-info');
 const facts=add(node('div','shop-detail-facts'),node('span','shop-detail-caption',(s.coowners||[]).length?'Owners':'Owner'),ownersLabel(s),categoryTags(s));
 info.append(facts);
 if(s.description)info.append(node('p','description shop-detail-description',s.description));
 const location=add(node('div','shop-detail-location'),node('span','shop-detail-caption','Location'),node('div','',displayLocation(s)));
 info.append(location);
 const actions=node('div','catalog-actions');
 if((!s.archived&&owner(s))||(tab==='manage'&&account?.canManageOthers))actions.append(btn('Edit Shop',()=>editShop(id),'market-button primary'));
 else if(!s.archived&&(s.bulk||s.custom))actions.append(btn('Request Custom/Bulk Order',()=>orderForm(s),'market-button primary'));
 if(actions.childNodes.length)info.append(actions);
 if(s.photos?.length){const gallery=node('div','shop-detail-gallery'),stage=photoImg(s.photos[0],'shop-photo-stage',s.name+' · Photo 1 of '+s.photos.length),strip=node('div','photo-strip'),counter=node('span','shop-photo-count','1 / '+s.photos.length);
  const buttons=s.photos.map((p,k)=>{const b=btn('',()=>{stage.src=photoURL(p);stage.alt=s.name+' · Photo '+(k+1)+' of '+s.photos.length;counter.textContent=(k+1)+' / '+s.photos.length;buttons.forEach((x,j)=>x.setAttribute('aria-pressed',String(k===j)))},'photo-thumb');b.append(photoImg(p,'','Photo '+(k+1)));b.setAttribute('aria-label','View photo '+(k+1));b.setAttribute('aria-pressed',String(k===0));return b});
  gallery.append(add(node('div','shop-photo-frame'),stage,s.photos.length>1?counter:null));
  if(s.photos.length>1){strip.append(...buttons);gallery.append(strip)}
  overview.append(gallery);
 }else overview.classList.add('no-photos');
 overview.append(info);body.append(overview);
 const catalog=add(node('div','shop-detail-catalog'),add(node('div','shop-detail-heading'),node('h3','','Items & Services'),node('span','muted',s.items.length+' Listing'+(s.items.length===1?'':'s'))));
 body.append(catalog);
 const controls=node('div','catalog-controls'),[sw,query]=field('Search This Shop','search',(s.items.length>6&&s.items.some(i=>normalized(i.name+' '+i.item_id).includes(normalized(initialSearch)))?initialSearch:''),{placeholder:'Search items or services'}),[fw,filter]=field('Filter Listings','select','all',{options:[['all','All Listings'],['item','Items & Blocks'],['custom','Custom Items'],['service','Services'],['in','Restocked / Available'],['out','Reported Out of Stock / Unavailable']]});if(s.items.length>6)catalog.append(add(controls,sw,fw));
 const list=node('div','detail-table'),pageControls=node('div','pagination'),pageTop=node('div','pagination pagination-top');if(s.items.length>PAGE_SIZE)catalog.append(pageTop);catalog.append(list,pageControls);
 let page=0;
 function movePage(delta){page+=delta;rows();const target=pageTop.isConnected?pageTop:controls;const top=target.getBoundingClientRect().top-dialog.getBoundingClientRect().top+dialog.scrollTop-dialog.querySelector('.dialog-top').offsetHeight-18;dialog.scrollTop=Math.max(0,top);target.querySelector('button:not([disabled])')?.focus({preventScroll:true})}
 function rows(){const q=normalized(query.value);const filtered=s.items.filter(i=>normalized(i.name+' '+i.item_id).includes(q)&&(filter.value==='all'||filter.value==='item'&&listingKind(i)==='vanilla'||filter.value==='custom'&&listingKind(i)==='custom'||filter.value==='service'&&i.type==='service'||i.stock===filter.value));const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));page=Math.min(page,pages-1);list.replaceChildren();
  for(const i of filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)){const row=add(node('div','detail-item'),add(node('div','detail-item-info'),itemName(i),badge(i.stock,i.type)),node('span','price',price(i)));
  const existing=i.stock==='out';
  if(!s.archived&&!owner(s)&&i.type!=='service'){const b=btn(existing?'Already Reported':'Report Out of Stock',()=>restock(s,i));b.disabled=existing;row.append(b)}else if(!s.archived&&owner(s)&&i.type!=='service'&&i.stock!=='in'){row.append(btn('Mark Restocked',()=>mutate('item.restock',{shop_id:s.id,item_id:i.id},i.name+' marked restocked.',()=>showShop(id))));}list.append(row)}
  if(!filtered.length)list.append(node('p','muted','No matching listings.'));const renderPagination=box=>{box.replaceChildren();box.hidden=pages===1;if(pages===1)return;const prev=btn('Previous',()=>movePage(-1)),next=btn('Next',()=>movePage(1)),label=node('small','muted',filtered.length+' Listing'+(filtered.length===1?'':'s')+' · Page '+(page+1)+' of '+pages);label.setAttribute('role','status');prev.disabled=page===0;next.disabled=page===pages-1;box.append(prev,label,next)};if(s.items.length>6){renderPagination(pageControls);if(pageTop.isConnected)renderPagination(pageTop)}
 }
 query.oninput=filter.onchange=()=>{page=0;rows()};rows();
 if(!account)catalog.append(node('p','muted shop-detail-login','Log in to request items or services.'));
}
function field(label,type,value='',attrs={}){const wrap=node('label','',label),el=node(type==='textarea'?'textarea':type==='select'?'select':'input');if(!['textarea','select'].includes(type))el.type=type;const {options,...properties}=attrs;Object.assign(el,properties);if(type==='select'){for(const [k,v] of attrs.options||[])el.append(new Option(v,k));el.value=value}else if(type==='checkbox')el.checked=!!value;else el.value=value;wrap.append(el);if(type!=='number')return [wrap,el];
 const outer=add(node('div','jmc-number-field'),wrap),steps=node('div','jmc-number-steps');
 for(const [direction,step] of [['increase',1],['decrease',-1]]){const b=btn('',()=>{if(el.disabled||el.readOnly)return;const before=el.value;try{if(step>0)el.stepUp();else el.stepDown()}catch{return}if(el.value!==before){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}},'jmc-number-step');b.setAttribute('aria-label',(step>0?'Increase ':'Decrease ')+label);b.classList.add(direction);steps.append(b)}
 outer.append(steps);return [outer,el]}
function formError(f,s){let p=f.querySelector('.error');if(!p){p=node('p','error');p.setAttribute('role','alert');f.prepend(p)}p.textContent=s}
function formActions(form,label,callback,back=close){const cancel=btn('Cancel',back);const submit=node('button','primary',label);submit.type='submit';form.append(add(node('div','form-actions'),cancel,submit));form.onsubmit=async e=>{e.preventDefault();if(busy)return;submit.disabled=true;try{await callback()}catch(e){formError(form,e.message)}finally{submit.disabled=false}}}
async function mutate(action,data,success,after){if(busy)return;busy=true;try{await request(action,data);render();message(success);if(after)after();else close()}catch(e){message(e.message,true);if(dialog.open){const p=node('p','error',e.message);p.setAttribute('role','alert');body.prepend(p)}}finally{busy=false}}
function restock(s,i){if(!canAct()||i.stock==='out')return;open('Report Out of Stock');body.append(node('p','','Report that '+i.name+' is out of stock. '+ownerNames(s)+' can confirm when it is restocked.'));if(s.inactive)body.append(node('p','muted','This shop is inactive, so the owner may not respond right away.'));const f=node('form');formActions(f,'Report Out of Stock',()=>mutate('request.create',{shop_id:s.id,item_id:i.id,kind:'restock',quantity:0,note:''},'Out of stock report sent.',()=>showShop(s.id)),()=>showShop(s.id));body.append(f)}
function orderForm(s){
 if(!canAct())return;open('Request Custom/Bulk Order');body.append(node('p','','Send a request to '+ownerNames(s)+'. Arrange the details and payment in-game.'));if(s.inactive)body.append(node('p','muted','This shop is inactive, so the owner may not respond right away.'));
 const f=node('form'),[iw,i]=field('Item or Service','select','custom',{options:[['custom','Something Else (Custom Request)'],...s.items.map(x=>[x.id,x.name])]}),[tw,t]=field('What Do You Need?','text','',{required:true,maxLength:90,placeholder:'Item, service or custom work'}),[qw,q,qu]=quantityFields('Quantity'),[pw,p]=field('Total Offer (Optional)','number','0',{min:0,max:100000,step:1}),payment=itemPicker('Payment Item','diamond'),[nw,n]=field('Order Details','textarea','',{maxLength:600,placeholder:'Special requirements, delivery, quantities or project details'});
 function change(){tw.hidden=i.value!=='custom';t.required=i.value==='custom';const selected=s.items.find(x=>x.id===i.value);q.value=selected?.type==='service'?1:(selected?.quantity||1)/(selected?unitFor(selected):1);qu.value=String(selected?.type==='service'?1:selected?unitFor(selected):1);qu.disabled=selected?.type==='service';payment.value=selected?.currency_id||'diamond'}i.onchange=change;change();
 add(f,iw,tw,qw,add(node('div','payment-fields'),pw,payment.box),node('small','muted','Leave the offer at 0 to arrange payment with the shop owner.'),nw);formActions(f,'Send Request',()=>mutate('request.create',{shop_id:s.id,kind:i.value==='custom'?'custom':'bulk',item_id:i.value==='custom'?null:i.value,item_name:i.value==='custom'?t.value:'',quantity:Number(q.value)*Number(qu.value),quantity_unit:Number(qu.value),offer_price:Number(p.value),currency_id:payment.value,note:n.value},'Order request sent.'),()=>showShop(s.id));body.append(f)
}
async function compressPhoto(file){if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Choose a PNG, JPEG or WebP under 20 MB.');const bitmap=await createImageBitmap(file);try{const c=document.createElement('canvas');let scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));for(let attempt=0;attempt<7;attempt++){c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);const url=c.toDataURL('image/webp',Math.max(.55,.82-attempt*.05));if(url.startsWith('data:image/webp;base64,')&&url.length<=210000)return url;scale*=.8}throw Error('This photo could not be compressed. Try a smaller image.')}finally{bitmap.close()}}
function locationFields(old){
 const initial=legacyLocation(old),box=node('fieldset','shop-form-section');box.append(node('legend','','Location'),node('p','muted','Use your in-game coordinates (F3). If you provide a service without a fixed shop, choose By Arrangement.'));
 const [mw,m]=field('Location Type','select',initial.mode,{options:[['physical','Physical Shop'],['arrangement','By Arrangement']]});
 const coord=(label,value,min,max)=>field(label,'number',value??'',{step:1,min,max,placeholder:'e.g. '+(label==='Y (Optional)'?'64':'-120')});
 const [xw,x]=coord('X',initial.x,-30000000,30000000),[yw,y]=coord('Y (Optional)',initial.y,-64,319),[zw,z]=coord('Z',initial.z,-30000000,30000000),[lw,l]=field('Landmark / District (Optional)','text',old?(initial.landmark||''):'Shopping District',{maxLength:40,placeholder:'e.g. Shopping District'});
 const physical=add(node('div','location-physical'),add(node('div','coordinate-fields'),xw,yw,zw),lw),preview=node('p','location-preview');
 const raw=()=>({mode:m.value,x:x.value===''?null:Number(x.value),y:y.value===''?null:Number(y.value),z:z.value===''?null:Number(z.value),landmark:l.value});const read=()=>validateLocation(raw());
 function refresh(){const active=m.value==='physical';physical.hidden=!active;for(const el of [x,y,z,l])el.disabled=!active;x.required=z.required=active;try{preview.textContent='Displayed as: '+formatLocation(read())}catch{preview.textContent='Enter the coordinates to preview the location.'}}
 for(const el of [m,x,y,z,l])el.addEventListener('input',refresh);for(const el of [m])el.addEventListener('change',refresh);refresh();add(box,mw,physical,preview);
 return {box,raw,values(draft=false){const v=raw();const location_details=draft&&v.mode==='physical'&&(v.x==null||v.z==null)?{...validateLocation({...v,x:v.x??0,z:v.z??0}),x:v.x,z:v.z}:read();return {location_details,location:location_details.mode==='physical'&&(location_details.x==null||location_details.z==null)?'':formatLocation(location_details)}}};
}
function categoryFields(old){
 const box=node('fieldset','shop-form-section'),options=node('div','category-choices'),chosen=shopCategories(old),inputs=[];box.append(node('legend','','Categories'),node('p','muted','Select all categories that apply to your shop.'));
 for(const category of shopCategoryOptions){const label=node('label','category-choice'),input=node('input');input.type='checkbox';input.value=category;input.checked=chosen.includes(category);label.append(input,node('span','',category));options.append(label);inputs.push(input)}
 const refresh=()=>{inputs[0].setCustomValidity(inputs.some(i=>i.checked)?'':'Select at least one category.');for(const i of inputs)i.closest('label').classList.toggle('selected',i.checked)};
 for(const i of inputs)i.onchange=refresh;refresh();box.append(options);
 return {box,selected:()=>inputs.filter(i=>i.checked).map(i=>i.value),values(draft=false){const selected=inputs.filter(i=>i.checked).map(i=>i.value);const categories=draft&&!selected.length?[]:validateCategories(selected);return {categories,category:categories[0]||''}}};
}
function listingKind(i){return i.type==='service'?'service':i.listing_kind==='vanilla'||i.listing_kind==='custom'?i.listing_kind:!i.id||itemNameFor(i.item_id)===i.name?'vanilla':'custom'}
function itemPicker(title,initial,onChange){
 const w=node('div','item-picker'),caption=node('span','picker-label',title),select=btn('','', 'picker-selection'),panel=node('div','picker-panel'),[sw,q]=field('Search Minecraft Items','search','',{placeholder:'Search by item or block name',autocomplete:'off'}),results=node('div','picker-results'),count=node('small','muted');
 select.setAttribute('aria-expanded','false');panel.hidden=true;let value=itemNameFor(initial)?initial:'';
 const chosen=()=>{select.replaceChildren(...[value?itemIcon({item_id:value}):null,node('span','',itemNameFor(value)||'Choose an Item'),node('span','picker-chevron','▾')].filter(Boolean));select.setAttribute('aria-label',title+': '+(itemNameFor(value)||'Choose an Item'))};
 function close(){panel.hidden=true;select.setAttribute('aria-expanded','false')}
 function filter(){const term=normalized(q.value),words=term.split(/\s+/).filter(Boolean),found=catalogEntries.filter(([id,name])=>words.every(x=>normalized(id+' '+name).includes(x)));if(term){const rank=([id,name])=>[normalized(name),normalized(id)].includes(term)?0:normalized(name).startsWith(term)||normalized(id).startsWith(term)?1:2;found.sort((a,b)=>rank(a)-rank(b));}results.replaceChildren(...found.slice(0,40).map(([id,name])=>{const b=btn('',()=>{value=id;chosen();close();onChange?.();w.dispatchEvent(new Event('change',{bubbles:true}));select.focus()},'picker-option');b.append(itemIcon({item_id:id}),node('span','',name));b.setAttribute('aria-label',name);return b}));count.textContent=found.length>40?'Showing 40 of '+found.length+' matches. Keep typing to narrow results.':found.length+' Result'+(found.length===1?'':'s');if(!found.length)results.append(node('p','muted','No matching items or blocks.'))}
 select.onclick=()=>{if(!panel.hidden){close();return}panel.hidden=false;select.setAttribute('aria-expanded','true');q.value='';filter();q.focus()};q.oninput=filter;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const first=results.querySelector('button');first?.click()}if(e.key==='Escape'){e.stopPropagation();close();select.focus()}};add(panel,sw,count,results);add(w,caption,select,panel);chosen();
 return {box:w,get value(){return value},set value(v){value=itemNameFor(v)?v:'';chosen()},close,focus:()=>select.focus()};
}
function coownerFields(old,primary){
 const box=node('fieldset','shop-form-section'),selected=node('div','coowner-chips'),results=node('div','coowner-results'),[sw,q]=field('Add a Co-owner','search','',{placeholder:'Search Season 7 players',autocomplete:'off',maxLength:80});let chosen=[...(old?.coowners||[])],generation=0;
 box.append(node('legend','','Co-owners (Optional)'),node('p','muted','Co-owners can edit listings, confirm restocks and manage orders.'),selected,sw,results);
 function refresh(){chosen=chosen.filter(x=>x.id!==primary());selected.replaceChildren(...chosen.map(x=>{const chip=node('span','coowner-chip'),b=btn('',()=>{chosen=chosen.filter(y=>y.id!==x.id);refresh();search();box.dispatchEvent(new Event('change',{bubbles:true}))},'coowner-remove');b.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';b.setAttribute('aria-label','Remove '+x.name);b.title='Remove '+x.name;chip.append(playerLabel(x.name,x.id),b);return chip}));if(!chosen.length)selected.append(node('span','muted','No co-owners added.'));q.disabled=chosen.length>=10}
 function display(members){results.replaceChildren();const matches=members.filter(x=>x.id!==primary()&&!chosen.some(y=>y.id===x.id));for(const x of matches){const b=btn('',()=>{if(chosen.length>=10)return;chosen.push({id:x.id,name:x.name});q.value='';generation++;results.replaceChildren();refresh();box.dispatchEvent(new Event('change',{bubbles:true}))});b.append(playerLabel(x.name,x.id));results.append(b)}if(!matches.length)results.append(node('span','muted','No eligible players found.'))}
 function search(){const token=++generation,term=q.value.trim();results.replaceChildren();if(term.length<2)return;setTimeout(async()=>{if(token!==generation)return;try{const members=await findMembers(term);if(token===generation)display(members)}catch(e){if(token===generation)results.replaceChildren(node('p','error',e.message))}},350)}
 q.oninput=search;refresh();return {box,refresh,members:()=>chosen.filter(x=>x.id!==primary()),ids:()=>chosen.filter(x=>x.id!==primary()).map(x=>x.id)};
}
function savedPreviewData(){
 try{const raw=localStorage.getItem(key)||localStorage.getItem('jmc-shopping-demo-v2');if(!raw)return null;const data=JSON.parse(raw);if(!Array.isArray(data.shops)||!Array.isArray(data.requests))return null;return cleanPreviewData(data)}catch{return null}
}
function downloadPreviewBackup(){
 if(!account?.canManageOthers)return;const data=live?savedPreviewData():local;if(!data){message('No local marketplace data found.',true);return}
 const file=new Blob([JSON.stringify({format:'jmc-marketplace-preview-v1',savedAt:new Date().toISOString(),data},null,2)],{type:'application/json'}),url=URL.createObjectURL(file),a=node('a');a.href=url;a.download='JMC-Marketplace-Backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Marketplace backup downloaded.');
}
async function resolveImportMember(name,id){
 if(id===account.id)return account;
 const matches=await findMembers(name);const exact=matches.filter(m=>m.name?.toLowerCase()===String(name).toLowerCase());
 if(/^\d{17,20}$/.test(String(id||''))){const m=exact.find(x=>x.id===id);if(!m)throw Error('Could not verify '+name+' against the saved account ID.');return m}
 if(exact.length!==1)throw Error('Could not uniquely verify '+name+'.');return exact[0]
}
function previewImportPayload(s,owner_id,coowner_ids,photos){
 const cats=shopCategories(s);
 if(cats.some(c=>!shopCategoryOptions.includes(c)))throw Error('Choose a current category in the local shop before importing.');
 return {owner_id,coowner_ids,photos,draft:!!s.draft,name:s.name||'',description:s.description||'',categories:cats,location_details:legacyLocation(s),bulk:!!(s.bulk||s.custom),custom:!!(s.bulk||s.custom),items:s.items.map(i=>{const kind=listingKind(i);return {listing_kind:kind,type:kind==='service'?'service':'item',name:i.name||'',item_id:i.item_id||'',icon_id:i.icon_id||i.item_id||'',quantity:Number(i.quantity)||1,quantity_unit:unitFor(i),price:Number(i.price)||0,currency_id:i.currency_id||'diamond',unit:kind==='service'?(i.unit||'Quote'):'',stock:i.stock||'unknown'}})}
}
function importLocalPreview(){
 if(!live||!account?.canManageOthers||busy)return;
 const saved=savedPreviewData();if(!saved){message('No local marketplace data found.',true);return}
 open('Import Existing Shops',true);
 const f=node('form'),results=node('div','council-posts'),summary=node('p','muted','Import '+saved.shops.length+' saved shop'+(saved.shops.length===1?'':'s')+', photos, listings, ownership and draft status. Published shops will be visible on this preview. Existing shared shops will not be overwritten. No Discord messages will be sent. Requests, notification preferences and old activity stay in your backup.');
 f.append(summary);for(const s of saved.shops)f.append(node('p','',s.name+' · '+s.owner_name+(s.draft?' · Draft':'')));
 f.append(btn('Download Backup',downloadPreviewBackup,'market-button'),results);
 const rules=saved.shoppingRules?.body,posts=saved.shoppingAnnouncements||[];
 if(rules||posts.length)f.append(node('p','muted','Saved council rules and announcements will also be imported if not already present.'));
 formActions(f,'Import Shops',async()=>{
  busy=true;const actions=f.querySelector('.form-actions'),cancel=actions?.querySelector('button');if(cancel)cancel.disabled=true;
  try{
   for(const s of saved.shops){
    try{
     const who=await resolveImportMember(s.owner_name,s.owner),coowners=[];
     for(const c of s.coowners||[])coowners.push((await resolveImportMember(c.name,c.id)).id);
     const duplicate=state.shops.concat(state.archivedShops||[]).find(x=>x.owner===who.id&&normalized(x.name)===normalized(s.name));
     if(duplicate){results.append(node('p','muted',s.name+': already exists; not overwritten.'));continue}
     const payload=previewImportPayload(s,who.id,coowners,[]);
     for(const p of [...new Set(s.photos||[])]){
      if(!p.startsWith('data:image/webp;base64,')||p.length>215000)throw Error('Unrecognized local photo.');
      const photo=await fetch(api+'photo',{method:'POST',credentials:'include',headers:{'Content-Type':'image/webp'},body:await (await fetch(p)).blob(),signal:AbortSignal.timeout(15000)}),data=await photo.json();if(!photo.ok)throw Error(data.error||'Photo upload failed.');payload.photos.push(data.key)
     }
     await request('shop.save',payload);const imported=state.shops.find(x=>x.owner===who.id&&normalized(x.name)===normalized(s.name));
     if(imported&&!s.draft){if(s.inactive)await request('council.shop.inactive',{shop_id:imported.id,inactive:true,revision:imported.inactive_revision||0});if(s.archived)await request('council.shop.archive',{shop_id:imported.id,archived:true,revision:imported.archived_revision||0})}
     results.append(node('p','',s.name+': imported.'));
    }catch(e){results.append(node('p','error',s.name+': '+e.message))}
   }
   if(rules&&!state.shoppingRules?.body){try{await request('council.rules.save',{body:rules,revision:state.shoppingRules?.revision||0});results.append(node('p','','Shopping rules imported.'))}catch(e){results.append(node('p','error','Rules: '+e.message))}}
   for(const post of posts){if(state.shoppingAnnouncements?.some(p=>p.title===post.title&&p.body===post.body))continue;try{await request('council.announcement.save',{title:post.title,body:post.body});results.append(node('p','','Announcement imported: '+post.title))}catch(e){results.append(node('p','error','Announcement: '+e.message))}}
   render();summary.textContent='Import finished. Review the results below. Your local backup has been kept.';
  }finally{busy=false;if(cancel)cancel.disabled=false}
 });body.append(f)
}
async function importDiscordShopDrafts(){
 if(!live||!account?.canManageOthers||busy)return;
 open('Import Shop Drafts');
 const pending=discordShopImports.filter(source=>!state.shops.concat(state.archivedShops||[]).some(shop=>normalized(shop.owner_name)===normalized(source.ownerName)&&normalized(shop.name)===normalized(source.name)));
 const form=node('form');form.append(node('p','','Create private drafts for '+pending.length+' shop'+(pending.length===1?'':'s')+' from the supplied Discord posts. Owners must match verified whitelisted members. No photos, coordinates, unconfirmed prices or notifications will be added.'));
 for(const source of pending)form.append(node('p','',source.name+' · '+source.ownerName));
 formActions(form,'Import Drafts',async()=>{
  busy=true;const results=[];
  try{
   for(const source of pending){
    const duplicate=state.shops.concat(state.archivedShops||[]).some(shop=>normalized(shop.owner_name)===normalized(source.ownerName)&&normalized(shop.name)===normalized(source.name));
    if(duplicate){results.push(source.name+': already exists');continue}
    try{
     const response=await fetch(api+'members?q='+encodeURIComponent(source.ownerName),{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(12000)}),data=await response.json();
     if(!response.ok)throw Error(data.error||'Member lookup failed');
     const exact=(data.members||[]).filter(m=>m.name?.toLowerCase()===source.ownerName.toLowerCase());
     if(exact.length!==1)throw Error('Could not uniquely verify the owner');
     await request('shop.save',draftShopPayload(source,exact[0].id));results.push(source.name+': draft saved');
    }catch(e){results.push(source.name+': '+e.message)}
   }
   render();body.replaceChildren(...results.map(result=>node('p','',result)),btn('Done',close,'market-button primary'));
  }finally{busy=false}
 });body.append(form)
}
function chooseOwner(shop){
 if(!account?.canManageOthers)return;
 open(shop?'Change Shop Owner':'List for a Player');
 const f=node('form'),[sw,q]=field('Find a Player','search','',{placeholder:'Search Season 7 players',autocomplete:'off',maxLength:80}),results=node('div','owner-results'),selection=node('p','owner-selection','No Player Selected');let chosen=null,generation=0;
 const submitLabel=shop?'Change Owner':'Continue';
 if(shop)f.append(node('p','','Current owner: '+shop.owner_name+'. The new owner will manage the shop. The previous owner will lose access unless added as a co-owner.'));
 f.append(sw,results,selection);
 function display(members){results.replaceChildren();for(const m of members.filter(m=>m.id!==shop?.owner)){results.append(add(btn('',()=>{chosen=m;selection.replaceChildren(node('span','','Selected: '),playerLabel(m.name,m.id));results.replaceChildren();q.value='';generation++;f.querySelector('button[type=submit]').disabled=false}),playerLabel(m.name,m.id),m.username?node('span','',' (@'+m.username+')'):null))}if(!results.children.length)results.append(node('p','muted','No matching players.'))}
 q.oninput=()=>{const g=++generation,term=q.value.trim();chosen=null;selection.textContent='No Player Selected';f.querySelector('button[type=submit]').disabled=true;results.replaceChildren();if(term.length<2)return;setTimeout(async()=>{if(g!==generation)return;try{const members=await findMembers(term);if(g===generation)display(members)}catch(e){if(g===generation)results.replaceChildren(node('p','error',e.message))}},350)};
 formActions(f,submitLabel,()=>{if(!chosen)throw Error('Choose a player.');if(shop)return mutate('shop.transfer',{id:shop.id,revision:shop.revision,owner_id:chosen.id},'Shop owner changed.');editShop(undefined,chosen)});f.querySelector('button[type=submit]').disabled=true;body.append(f)
}
function shopSection(title,...children){const box=node('fieldset','shop-form-section');return add(box,node('legend','',title),...children)}
function editShop(id,assigned=null){
 if(!canAct())return;const old=state.shops.find(s=>s.id===id)||(tab==='manage'&&account?.canManage?(state.archivedShops||[]).find(s=>s.id===id):null);if(id&&!old||old?.archived&&!account.canManageOthers)return;if(old&&!owner(old)&&!account.canManageOthers||assigned&&!account.canManageOthers)return;open(old?.draft?'Edit Draft':old?'Edit Shop':'List a Shop',true);dialog.classList.add('shop-edit-dialog');
 const f=node('form','shop-editor-form'),[nw,n]=field('Shop Name','text',old?.name||'',{required:true,maxLength:70,placeholder:'Your shop name'}),[dw,d]=field('Description','textarea',old?.description||'',{required:true,maxLength:500,placeholder:'Tell players about your shop'}),[bw,b]=field('Accept Custom/Bulk Orders','checkbox',old?.bulk||old?.custom||false);
 bw.classList.add('shop-checkbox');
 const coownerEditor=(!old||primaryOwner(old)||account.canManageOthers)?coownerFields(old,()=>old?.owner||assigned?.id||account.id):null;
 const locationEditor=locationFields(old),categoryEditor=categoryFields(old);
 const detailsSection=shopSection('Shop Details',nw,dw);add(f,detailsSection,categoryEditor.box,locationEditor.box,shopSection('Orders',bw),coownerEditor?.box);const photos=[...(old?.photos||[])];const photoBox=node('div','photo-editor'),[photoW,photoInput]=field('Add Photos (Optional)','file','',{accept:'image/png,image/jpeg,image/webp',multiple:true});const photoStatus=node('p','muted','Add up to 4 photos. The first is your cover photo.');const photosSection=shopSection('Photos',photoW,photoStatus,photoBox);f.append(photosSection);let photoBusy=false,editorChanged=()=>{};
 function renderPhotos(){photoBox.replaceChildren(...photos.map((p,k)=>{const tile=node('div');tile.append(photoImg(p),k===0?node('span','photo-cover-label','✓ Cover Photo'):btn('Set as Cover',()=>{photos.splice(k,1);photos.unshift(p);renderPhotos()}),btn('Remove',()=>{photos.splice(k,1);renderPhotos()}));return tile}));photoInput.disabled=photos.length>=4||photoBusy;photoStatus.textContent=photoBusy?'Uploading photos…':photos.length+' / 4 Photos · The first is your cover photo.';editorChanged()}
 photoInput.onchange=async()=>{const files=[...photoInput.files];photoInput.value='';if(files.length+photos.length>4){showIssue('You can upload up to 4 shop photos.',photoInput);return}photoBusy=true;renderPhotos();try{for(const file of files){const encoded=await compressPhoto(file);if(live){const r=await fetch(api+'photo',{method:'POST',credentials:'include',headers:{'Content-Type':'image/webp'},body:await (await fetch(encoded)).blob()});const data=await r.json();if(!r.ok)throw Error(data.error||'Photo upload failed.');photos.push(data.key)}else photos.push(encoded)}}catch(e){photoBusy=false;renderPhotos();showIssue(e.message,photoInput);return}finally{if(photoBusy){photoBusy=false;renderPhotos()}}};renderPhotos();
 const listingsSection=shopSection('Items & Services',node('p','muted','Add items or services, then drag the handles to reorder them.'));f.append(listingsSection);
 const list=node('div','editor-list'),editors=[],toolbar=node('div','catalog-controls'),[ew,eSearch]=field('Find a Listing','search','',{placeholder:'Filter your catalog'}),count=node('small','muted'),sortStatus=node('span','sort-status');sortStatus.setAttribute('role','status');const collapseBtn=btn('Collapse All',()=>{for(const x of editors)x.row.open=false;collapseBtn.disabled=true});const addListing=btn('+ Add Listing',()=>{eSearch.value='';const obj=addItem();refreshEditors();if(obj)jumpTo(obj.row,true);editorChanged()},'market-button');const toolsBar=add(node('div','listing-editor-tools'),collapseBtn,addListing);add(toolbar,ew,count);listingsSection.append(toolbar,toolsBar,list,sortStatus);
 function refreshEditors(){const q=normalized(eSearch.value);let shown=0;for(const x of editors){x.row.hidden=!!q&&!normalized(x.name()).includes(q);if(!x.row.hidden)shown++;x.handle.disabled=!!q||editors.length<2;x.handle.title=q?'Clear the filter to reorder listings':'Drag to reorder; use Up or Down arrow keys when focused';}count.textContent=(q?shown+' of ':'')+editors.length+' / '+MAX_ITEMS+' Listings';collapseBtn.disabled=!editors.some(x=>x.row.open);addListing.disabled=editors.length>=MAX_ITEMS}
 function moveListing(obj,index){const from=editors.indexOf(obj);if(from<0||index===from||index<0||index>=editors.length)return false;editors.splice(from,1);editors.splice(index,0,obj);list.insertBefore(obj.row,editors[index+1]?.row||null);editorChanged();return true}
 function announceOrder(obj){sortStatus.textContent=(obj.name()||'New Listing')+' moved to position '+(editors.indexOf(obj)+1)+' of '+editors.length+'.'}
 let dragging=null;
 function dragFrame(){if(!dragging?.active)return;const {obj,y}=dragging,bounds=dialog.getBoundingClientRect(),top=Math.max(bounds.top,dialog.querySelector('.dialog-top').getBoundingClientRect().bottom),bottom=Math.min(bounds.bottom,f.querySelector('.shop-editor-actions')?.getBoundingClientRect().top||bounds.bottom);const edge=56;
  if(y<top+edge)dialog.scrollTop-=Math.min(24,Math.ceil((top+edge-y)/3));else if(y>bottom-edge)dialog.scrollTop+=Math.min(24,Math.ceil((y-bottom+edge)/3));
  const index=editors.indexOf(obj);let next=index;
  for(let k=0;k<editors.length;k++){if(k===index)continue;const r=editors[k].row.getBoundingClientRect();if(k<index&&y<r.top+r.height/2){next=k;break}if(k>index&&y>r.top+r.height/2)next=k}
  if(next!==index)moveListing(obj,next);dragging.frame=requestAnimationFrame(dragFrame)
 }
 function endDrag(e){if(!dragging||e.pointerId!==dragging.pointerId)return;const {obj,frame,start,pointerId,opened,active}=dragging;dragging=null;cancelAnimationFrame(frame);obj.row.classList.remove('listing-dragging');list.classList.remove('sorting');if(list.hasPointerCapture(pointerId))list.releasePointerCapture(pointerId);if(e.type==='pointercancel'){moveListing(obj,start)}else if(editors.indexOf(obj)!==start)announceOrder(obj);if(active)for(const x of opened)x.row.open=true;obj.handle.focus({preventScroll:true})}
 list.addEventListener('pointermove',e=>{if(dragging?.pointerId!==e.pointerId)return;dragging.y=e.clientY;if(!dragging.active&&Math.abs(e.clientY-dragging.startY)>=5){dragging.active=true;dragging.opened=editors.filter(x=>x.row.open);for(const x of dragging.opened)x.row.open=false;dragging.obj.row.classList.add('listing-dragging');list.classList.add('sorting');dragging.frame=requestAnimationFrame(dragFrame)}});list.addEventListener('pointerup',endDrag);list.addEventListener('pointercancel',endDrag);list.addEventListener('lostpointercapture',endDrag);
 function bindReorder(obj){const h=obj.handle;h.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});h.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)||h.disabled)return;e.preventDefault();e.stopPropagation();const from=editors.indexOf(obj),to=e.key==='Home'?0:e.key==='End'?editors.length-1:from+(e.key==='ArrowUp'?-1:1);if(moveListing(obj,to)){h.focus();announceOrder(obj)}});h.addEventListener('pointerdown',e=>{if(h.disabled||!e.isPrimary||e.button!==0||dragging)return;e.preventDefault();e.stopPropagation();h.focus({preventScroll:true});list.setPointerCapture(e.pointerId);dragging={obj,pointerId:e.pointerId,y:e.clientY,startY:e.clientY,start:editors.indexOf(obj),frame:0,active:false,opened:[]}})}

 function addItem(item={},expanded=true){if(editors.length>=MAX_ITEMS){formError(f,'Maximum '+MAX_ITEMS+' listings.');return;}const row=node('details','order-editor'),summary=node('summary','item-summary'),label=node('strong','',item.name||'New Listing'),summaryIcon=node('span','summary-icon'),summaryPrice=node('small','muted',item.name?price(item):'');const handle=btn('',null,'listing-drag-handle');handle.innerHTML='<svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true" fill="currentColor"><circle cx="4" cy="4" r="1.5"/><circle cx="10" cy="4" r="1.5"/><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="4" cy="16" r="1.5"/><circle cx="10" cy="16" r="1.5"/></svg>';handle.setAttribute('aria-label','Reorder '+(item.name||'New Listing'));add(summary,label,summaryIcon,summaryPrice,handle);row.open=expanded;
 const [typeW,type]=field('Listing Type','select',listingKind(item),{options:[['vanilla','Item/Block'],['custom','Custom Item'],['service','Service']]}),[iw,i]=field('Listing Name','text',item.name||'',{maxLength:90,placeholder:'e.g. Mending or Terraforming'}),[pw,p]=field('Price','number',item.price??1,{required:true,min:0,max:100000}),[qw,q,qu]=quantityFields('Quantity per Sale',{quantity:item.quantity??64,quantity_unit:item.quantity_unit}),[uw,u]=field('Pricing','select',item.unit||'Quote',{options:[['Quote','Request Quote'],['Fixed Price','Fixed Price'],['per hour','Per Hour'],['per trip','Per Trip'],['per visit','Per Visit'],['per project','Per Project']]}),[sw,s]=field('Availability','select',item.stock||'unknown',{options:[['in','Available'],['low','Limited Availability'],['out','Unavailable'],['unknown','Ask Owner']]});
 const vanilla=itemPicker('Listing Name',item.item_id,()=>{typeChange();if(eSearch.value&&!normalized(obj.name()).includes(normalized(eSearch.value)))eSearch.value='';refreshEditors()}),icon=itemPicker('Listing Icon',item.icon_id||item.item_id||(type.value==='service'?'grass_block':'paper'),()=>typeChange());
 const payment=itemPicker('Payment Item',item.currency_id||'diamond',()=>typeChange());
 const paymentFields=add(node('div','payment-fields'),pw,payment.box);
 const obj={item,i,p,q,qu,s,type,u,row,handle,vanilla,icon,payment,name:()=>type.value==='vanilla'?itemNameFor(vanilla.value)||'':i.value};row.addEventListener('toggle',()=>{collapseBtn.disabled=!editors.some(x=>x.row.open)});editors.push(obj);bindReorder(obj);
 function typeChange(){const service=type.value==='service',standard=type.value==='vanilla';vanilla.box.hidden=!standard;icon.box.hidden=standard;iw.hidden=standard;i.disabled=standard;i.required=!standard;qw.hidden=service;qw.querySelectorAll('input,select').forEach(el=>el.disabled=service);qu.disabled=service;uw.hidden=!service;paymentFields.hidden=service&&u.value==='Quote';p.disabled=paymentFields.hidden;p.required=!paymentFields.hidden;q.required=!service;sw.hidden=!service;label.textContent=obj.name()||'New Listing';handle.setAttribute('aria-label','Reorder '+label.textContent);const selected=standard?vanilla.value:icon.value;summaryIcon.replaceChildren(...(selected?[itemIcon({item_id:selected})]:[]));summaryPrice.textContent=price({type:service?'service':'item',unit:u.value,price:Number(p.value),currency_id:payment.value,quantity:Number(q.value)*Number(qu.value),quantity_unit:Number(qu.value)})}
 type.onchange=()=>{vanilla.close();icon.close();if(type.value==='service'&&(!icon.value||icon.value==='paper'))icon.value='grass_block';if(type.value==='custom'&&!icon.value)icon.value='paper';typeChange()};u.onchange=i.oninput=p.oninput=q.oninput=qu.onchange=typeChange;
 add(row,summary,add(node('div','editor-fields'),typeW,vanilla.box,iw,icon.box,qw,uw,paymentFields,sw,add(node('div','listing-row-actions'),btn('Duplicate Listing',()=>{if(editors.length>=MAX_ITEMS){showIssue('Maximum '+MAX_ITEMS+' listings.',addListing);return}const copy=readItem(obj,true);delete copy.id;if(copy.type!=='service')copy.stock='unknown';const duplicate=addItem(copy);for(const key of ['p','q','qu','i','u'])duplicate[key].value=obj[key].value;duplicate.row.querySelector('.item-summary strong').textContent=duplicate.name()||'New Listing';duplicate.p.dispatchEvent(new Event('input',{bubbles:true}));moveListing(duplicate,editors.indexOf(obj)+1);eSearch.value='';refreshEditors();jumpTo(duplicate.row,true);editorChanged()}),btn('Remove Listing',()=>{if(editors.length<=1&&old&&!old.draft){showIssue('A shop needs at least one listing.',row.querySelector('summary'));return}editors.splice(editors.indexOf(obj),1);row.remove();refreshEditors();editorChanged()},'market-button listing-remove'))));list.append(row);typeChange();return obj}
 (old?.items||[{}]).forEach((i,k,a)=>addItem(i,a.length<=3));refreshEditors();eSearch.oninput=refreshEditors;
 // Keep editing and previewing in the same dialog. Nothing is published by preview.
 const previewSection=shopSection('Shop Preview',node('p','muted','This is how your shop will appear to other players. Changes here are not published.'));
 const previewContent=node('div','shop-editor-preview-content');previewSection.append(previewContent);previewSection.hidden=true;f.append(previewSection);
 const nav=node('nav','shop-editor-nav');nav.setAttribute('aria-label','Shop editor sections');
 function jumpTo(target,focus=false){const top=target.getBoundingClientRect().top-dialog.getBoundingClientRect().top+dialog.scrollTop-dialog.querySelector('.dialog-top').offsetHeight-18;dialog.scrollTop=Math.max(0,top);if(focus){const el=target.querySelector('summary,button,input,textarea,select');el?.focus({preventScroll:true})}}
 for(const [label,target] of [['Shop Details',detailsSection],['Photos',photosSection],['Items & Services',listingsSection]])nav.append(btn(label,()=>jumpTo(target),'editor-jump'));
 const previewBtn=btn('Preview Shop',()=>{previewSection.hidden=false;refreshPreview();jumpTo(previewSection)},'editor-jump');nav.append(previewBtn);dialog.querySelector('.dialog-top').append(nav);
 function readItem(o,draft=false){const {item,i,p,q,qu,s,type,u,vanilla,icon,payment}=o,service=type.value==='service',standard=type.value==='vanilla',choice=standard?vanilla:icon;return {id:item.id,name:o.name(),listing_kind:type.value,type:service?'service':'item',unit:service?u.value:'',item_id:standard?vanilla.value:'',icon_id:choice.value,price:service&&u.value==='Quote'?0:Number(p.value),currency_id:payment.value||'diamond',quantity:service?1:(Number(q.value)||(draft?1:0))*Number(qu.value),quantity_unit:service?1:Number(qu.value),stock:service?(s.value||'unknown'):(item.stock||'unknown')}}
 function snapshot(){return JSON.stringify([n.value,d.value,locationEditor.raw(),categoryEditor.selected(),b.checked,coownerEditor?.ids(),photos,editors.map(o=>[o.item.id,o.type.value,o.i.value,o.vanilla.value,o.icon.value,o.p.value,o.q.value,o.qu.value,o.s.value,o.u.value,o.payment.value])])}
 function refreshPreview(){if(previewSection.hidden)return;const location=(()=>{try{return locationEditor.values(true)}catch{return {location:'Location Not Set'}}})();const items=editors.map(o=>{const x=readItem(o,true);return {...x,name:x.name||'New Listing',stock:x.type==='service'?x.stock:((o.item.id&&o.item.item_id===x.item_id&&o.item.name===x.name)?o.item.stock:'unknown')}});const shop={...location,name:n.value.trim()||'Untitled Shop',description:d.value,owner:old?.owner||assigned?.id||account.id,owner_name:old?.owner_name||assigned?.name||account.name,coowners:coownerEditor?.members()||old?.coowners||[],categories:categoryEditor.selected(),photos:[...photos],items};
  if(!location.location)shop.location='Location Not Set';
  const sample=card(shop,items,true);sample.classList.add('editor-preview-card');const catalog=add(node('div','editor-preview-catalog'),node('h3','','Items & Services'),node('p','muted',items.length+' Listing'+(items.length===1?'':'s')));
  const rows=node('div','detail-table');for(const i of items){rows.append(add(node('div','detail-item'),add(node('div','detail-item-info'),itemName(i),badge(i.stock,i.type)),node('span','price',price(i))))}if(!items.length)rows.append(node('p','muted','No listings yet.'));catalog.append(rows);
  const overview=add(node('div','editor-preview-overview'),sample,catalog);if(photos.length>1)overview.append(add(node('div','photo-strip'),...photos.map((p,k)=>photoImg(p,'','Photo '+(k+1)))));previewContent.replaceChildren(overview)
 }
 const errorSummary=node('p','editor-error-summary');errorSummary.hidden=true;errorSummary.setAttribute('role','alert');
 const saveStatus=node('span','editor-save-status');saveStatus.setAttribute('role','status');
 const footer=add(node('div','shop-editor-actions'),add(node('div','editor-footer-status'),saveStatus,errorSummary));
 const cancel=btn('Cancel',()=>confirmExit(false)),submit=node('button','primary',old&&!old.draft?'Save Changes':'Publish Shop');submit.type='submit';
 const saveDraft=(!old||old.draft)?btn('Save Draft',()=>saveEditor(true)):null;
 const remove=old&&(primaryOwner(old)||account.canManageOthers)?btn(old.draft?'Delete Draft':'Remove Shop',()=>confirmExit(true),'market-button destructive-action'):null;
 const actions=add(node('div','editor-action-buttons'),cancel,remove,node('span','editor-action-spacer'),saveDraft,submit);footer.append(actions);f.append(footer);f.noValidate=true;
 if(saveDraft)f.prepend(node('p','editor-intro','Save a draft and publish when your shop is ready.'));
 const initial=snapshot();let previewTimer=0,invalidTarget=null,saving=false;
 function clearIssue(){if(invalidTarget){invalidTarget.removeAttribute('aria-invalid');invalidTarget=null}errorSummary.hidden=true;errorSummary.textContent=''}
 function showIssue(message,target=null){clearIssue();errorSummary.textContent=message;errorSummary.hidden=false;if(target){invalidTarget=target;target.setAttribute('aria-invalid','true');const row=target.closest('details');if(row){eSearch.value='';refreshEditors();row.open=true}jumpTo(row||target.closest('label,.item-picker,fieldset')||target);target.focus({preventScroll:true})}}
 editorChanged=()=>{if(!f.isConnected)return;clearIssue();saveStatus.textContent=saving?'Saving…':photoBusy?'Uploading Photos…':snapshot()===initial?'No Unsaved Changes':'Unsaved Changes';submit.disabled=saving||photoBusy;if(saveDraft)saveDraft.disabled=saving||photoBusy;cancel.disabled=saving||photoBusy;if(remove)remove.disabled=saving||photoBusy;clearTimeout(previewTimer);if(!previewSection.hidden)previewTimer=setTimeout(refreshPreview,120)};
 f.addEventListener('input',e=>{if(!e.target.closest('.picker-panel')&&e.target!==eSearch&&!e.target.closest('.coowner-results'))editorChanged()});f.addEventListener('change',editorChanged);f.addEventListener('submit',e=>{e.preventDefault();saveEditor(false)});
 function confirmExit(deleting){if(saving||photoBusy||busy||footer.querySelector('.editor-confirmation'))return;if(!deleting&&snapshot()===initial){close();return}const box=add(node('div','editor-confirmation'),node('strong','',deleting?(old.draft?'Delete this draft?':'Remove this shop?'):'Discard unsaved changes?'),node('p','muted',deleting?'This cannot be undone.': 'Your changes will be lost if you leave without saving.'));const keep=btn('Keep Editing',()=>{box.remove();actions.hidden=false;cancel.focus()});const discard=btn(deleting?(old.draft?'Delete Draft':'Remove Shop'):'Discard Changes',async()=>{if(!deleting){close();return}if(busy)return;busy=true;discard.disabled=true;keep.disabled=true;try{await request('shop.remove',{id:old.id,revision:old.revision});render();message(old.draft?'Draft deleted.':'Shop removed.');close()}catch(e){showIssue(e.message);discard.disabled=false;keep.disabled=false}finally{busy=false}},'market-button destructive-action');box.append(add(node('div','editor-confirm-buttons'),keep,discard));actions.hidden=true;footer.append(box);keep.focus({preventScroll:true})}
 function validate(draft){const fail=(msg,target)=>{showIssue(msg,target);return false};
  if(!draft&&!n.value.trim())return fail('Enter a shop name.',n);if(!draft&&!d.value.trim())return fail('Enter a description.',d);
  if(!draft&&!categoryEditor.selected().length)return fail('Choose at least one category.',categoryEditor.box.querySelector('input'));
  for(const control of locationEditor.box.querySelectorAll('input,select')){if(control.disabled)continue;if(draft&&control.value===''&&control.required)continue;if(!control.checkValidity())return fail('Location: '+control.closest('label').firstChild.textContent+': '+control.validationMessage,control)}
  if(!draft&&!editors.length)return fail('Add at least one listing before publishing.',addListing);
  for(const [idx,o] of editors.entries()){const prefix='Listing '+(idx+1)+(o.name()?' ('+o.name()+')':'')+': ',service=o.type.value==='service',standard=o.type.value==='vanilla',choice=standard?o.vanilla:o.icon;
   if(!draft&&!choice.value)return fail(prefix+(standard?'Choose a Minecraft item or block.':'Choose a listing icon.'),choice.box.querySelector('.picker-selection'));
   if(!draft&&!standard&&!o.i.value.trim())return fail(prefix+'Enter a listing name.',o.i);
   if(!service||o.u.value!=='Quote'){if(!o.payment.value)return fail(prefix+'Choose a payment item.',o.payment.box.querySelector('.picker-selection'));if(!o.p.checkValidity())return fail(prefix+'Enter a whole-number price from 0 to 100,000.',o.p)}
   if(!service&&!(draft&&o.q.value==='')&&!o.q.checkValidity())return fail(prefix+'Enter a whole-number quantity from 1 to 100,000.',o.q);
  }return true
 }
 async function saveEditor(draft){if(busy||saving||photoBusy||footer.querySelector('.editor-confirmation'))return;clearIssue();if(!validate(draft))return;saving=true;busy=true;editorChanged();try{const data={draft,photos,id:old?.id,revision:old?.revision,owner_id:assigned?.id||undefined,...(coownerEditor?{coowner_ids:coownerEditor.ids()}:{}),name:n.value,description:d.value,...locationEditor.values(draft),...categoryEditor.values(draft),bulk:b.checked,custom:b.checked,items:editors.map(o=>readItem(o,draft))};await request('shop.save',data);tab=account?.canManage&&tab==='manage'?'manage':'mine';render();message(draft?'Draft saved.':old&&!old.draft?'Shop updated.':'Shop listed.');close()}catch(e){showIssue(e.message)}finally{saving=false;busy=false;if(f.isConnected){submit.disabled=false;if(saveDraft)saveDraft.disabled=false;cancel.disabled=false;if(remove)remove.disabled=false;saveStatus.textContent=snapshot()===initial?'No Unsaved Changes':'Unsaved Changes'}}}
 body.append(f);editorChanged();
}
$('#new-shop').onclick=()=>editShop();
$('#contact-council').onclick=contactCouncil;
$('#search').addEventListener('input',e=>{search=e.target.value;tab='browse';render()});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{message('');tab=b.dataset.tab;if(live&&['incoming','requests','mine','manage'].includes(tab)){load().catch(e=>message(e.message,true))}else{if(!live)demoState();render()}});
// The same Account → Staff view setting used across JMC controls Manage.
function syncView(){
 if(live){account=shoppingAccount(serverAccount)}
 else demoState();
 if(!account?.canManage){manageView='inbox';inboxQuery='';inboxFilter='open';if(tab==='manage')tab='browse'}
 render();
}
document.addEventListener('jmc:staff-view',()=>{if(dialog.open&&account?.canManage&&account.isStaff&&window.jmcStaffView!==true)close();syncView()});
async function initialize(){
 const mark=$('.market-intro-mark');if(mark){const icons=['chest','diamond','emerald'];mark.querySelectorAll(':scope > span').forEach((slot,i)=>slot.append(itemIcon({item_id:icons[i]})))}
 if(!live&&window.jmcSession){
  try{const d=await window.jmcSession(),u=d.user;const r=(u?.roles||[]).map(x=>String(x.name||x).trim().toLowerCase().replace(/[\s_-]+/g,''));
   if(d.authenticated&&u?.in_jmc_discord===true&&!u.pending&&!u.timed_out&&!r.includes('timeout')&&!r.includes('timedout')){
    previewIdentity={id:u.id,name:u.minecraft_username||u.minecraft_name||u.nickname||u.username,canPost:r.includes('whitelisted'),isStaff:r.some(x=>['admin','moderator','helper'].includes(x)),canManageOthers:(u.id==='439974580665188363'&&r.includes('admin'))||(u.id==='617270029892845568'&&(u.roles||[]).some(x=>(x.name||x)==='Shopping Council')),canManage:r.includes('whitelisted')&&((u.roles||[]).some(x=>(x.name||x)==='Shopping Council')||(u.id==='439974580665188363'&&r.includes('admin')))};
    demoMembers.push({id:previewIdentity.id,name:previewIdentity.name});
    // Reconcile local draft/ownership aliases when the named player signs in.
    const alias='preview-import-'+String(previewIdentity.name).toLowerCase();
    let reconciled=false;
    for(const s of local.shops){if(s.owner===alias){s.owner=previewIdentity.id;reconciled=true}for(const c of s.coowners||[])if(c.id===alias){c.id=previewIdentity.id;reconciled=true}}
    if(reconciled)save();
    if(previewIdentity.canManageOthers)seedDiscordShopDrafts();
   }
  }catch{}
 }
 await load();
}
function startMarketplace(){
 if(live)render();
 initialize().catch(e=>{message(e.message,true);content.replaceChildren(empty('Marketplace Unavailable','Please try again in a moment.',btn('Retry',()=>{message('');startMarketplace()},'market-button primary')))});
}
startMarketplace();

