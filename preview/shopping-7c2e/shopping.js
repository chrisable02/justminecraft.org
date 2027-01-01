const $=s=>document.querySelector(s);
const api='https://auth.justminecraft.org/preview/shopping-7c2e/api/';
const live=window.jmcShoppingLive===true;
const categories=['All','Blocks','Food & Farming','Redstone','Tools & Armor','Enchantments','Materials','Decorations','Other','Services'];
const stockLabels={in:'In Stock',low:'Low Stock',out:'Out of Stock',unknown:'Not Checked'};
const statusLabels={open:'Pending',accepted:'Accepted',completed:'Completed',declined:'Declined',cancelled:'Cancelled'};
const key='jmc-shopping-demo-v2';
const MAX_ITEMS=200, PAGE_SIZE=20;
const P='preview-owner', B='preview-shopper', M='preview-manager';
const examples=[
 {id:'example-wood',owner:P,owner_name:'Example Shopkeeper',name:'The Lumber Yard',description:'Logs, planks and building supplies for your next project.',location:'Shopping District · X: 120, Z: -80',category:'Blocks',bulk:true,custom:true,revision:1,items:[{id:'wood-1',name:'Oak Logs',item_id:'oak_log',price:2,quantity:64,stock:'in'},{id:'wood-2',name:'Spruce Logs',item_id:'spruce_log',price:2,quantity:64,stock:'low'},{id:'wood-3',name:'Dark Oak Logs',item_id:'dark_oak_log',price:3,quantity:64,stock:'out'}]},
 {id:'example-enchant',owner:'preview-other',owner_name:'Example Merchant',name:'The Enchanting Table',description:'Books, tools and enchanted gear. Ask about a custom set.',location:'Shopping District · X: -42, Z: 100',category:'Enchantments',bulk:false,custom:true,revision:1,items:[{id:'ench-1',name:'Mending',item_id:'enchanted_book',price:4,quantity:1,stock:'in'},{id:'ench-2',name:'Efficiency V',item_id:'enchanted_book',price:5,quantity:1,stock:'in'},{id:'ench-3',name:'Unbreaking III',item_id:'enchanted_book',price:3,quantity:1,stock:'low'}]},
 {id:'example-rocket',owner:'preview-other',owner_name:'Example Merchant',name:'The Rocket Shop',description:'Fireworks for your travels and all the supplies to make them.',location:'Shopping District · X: 88, Z: 34',category:'Materials',bulk:true,custom:false,revision:1,items:[{id:'rocket-1',name:'Firework Rockets',item_id:'firework_rocket',price:1,quantity:64,stock:'out'},{id:'rocket-2',name:'Gunpowder',item_id:'gunpowder',price:3,quantity:64,stock:'in'},{id:'rocket-3',name:'Paper',item_id:'paper',price:1,quantity:64,stock:'in'}]}
];
const exampleTime=Date.now();
examples[0].created=exampleTime-86400000*3;examples[1].created=exampleTime-86400000*2;examples[2].created=exampleTime-86400000;
examples.push({id:'example-services',owner:'preview-other',owner_name:'Example Merchant',name:'Terrain & Transport',description:'Landscaping, mob transport and storage organization. Contact us for a quote.',location:'By arrangement',category:'Services',bulk:true,custom:true,revision:1,created:exampleTime-3600000,items:[{id:'svc-1',name:'Terraforming',type:'service',price:0,quantity:1,unit:'Quote',stock:'in',item_id:''},{id:'svc-2',name:'Mob Transport',type:'service',price:5,quantity:1,unit:'per trip',stock:'in',item_id:''},{id:'svc-3',name:'Storage Organization',type:'service',price:3,quantity:1,unit:'per hour',stock:'low',item_id:''}]},{id:'example-single',owner:P,owner_name:'Example Shopkeeper',name:'The Golden Carrot Stall',description:'One simple stall, one great snack.',location:'Shopping District · X: 20, Z: 35',category:'Food & Farming',bulk:true,custom:true,revision:1,created:exampleTime-7200000,items:[{id:'single-1',name:'Golden Carrots',item_id:'golden_carrot',price:1,quantity:64,stock:'in'}]});
const catalogNames=['oak','spruce','birch','jungle','acacia','dark_oak','mangrove','cherry','bamboo','crimson','warped'];
const catalogItems=catalogNames.flatMap(wood=>['planks','stairs','slab','fence','fence_gate','door','trapdoor','button','pressure_plate','sign'].map(part=>wood+'_'+part));
examples.push({id:'example-large',owner:P,owner_name:'Example Shopkeeper',name:'The Builders’ Warehouse',description:'A large example catalog of wood building supplies.',location:'Shopping District · X: -150, Z: 80',category:'Blocks',bulk:true,custom:true,revision:1,created:exampleTime-86400000*5,items:catalogItems.map((id,k)=>({id:'warehouse-'+k,name:id.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),item_id:id,price:2,quantity:64,stock:'in'}))});
function seed(){return {shops:structuredClone(examples),requests:[],prefs:{},updates:[{id:'seed-update',shop_id:'example-wood',kind:'stock',summary:'Spruce Logs are running low.',created:exampleTime-1800000},{id:'seed-update2',shop_id:'example-rocket',kind:'stock',summary:'Firework Rockets are out of stock.',created:exampleTime-7200000}]}}
let local;
try{local=JSON.parse(localStorage.getItem(key))||seed();if(!Array.isArray(local.shops)||!Array.isArray(local.requests))local=seed();local.updates??=[];local.prefs??={}}catch{local=seed()}
let role='buyer',account=null,state={shops:[],requests:[]},tab=new URLSearchParams(location.search).get('tab')==='mine'?'mine':'browse',category='All',search='',icons={},busy=false,viewed=null;
const content=$('#market-content'),dialog=$('#market-dialog'),body=$('#dialog-body'),status=$('#market-status');
const marketId=()=>crypto.randomUUID();
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n}
function add(p,...cs){p.append(...cs.filter(Boolean));return p}
function btn(text,fn,cls='market-button'){const b=node('button',cls,text);b.type='button';b.onclick=fn;return b}
function badge(s,type='item'){const labels=type==='service'?{in:'Available',low:'Limited Availability',out:'Unavailable',unknown:'Ask Owner'}:stockLabels;return node('span','badge '+(s==='low'?'low':s==='out'?'out':''),labels[s]||labels.unknown)}
function price(i){if(i.type==='service'&&i.unit==='Quote')return 'Request Quote';return (i.price===0?'Free':i.price+' diamond'+(i.price===1?'':'s'))+(i.type==='service'?(i.unit&&i.unit!=='Fixed Price'?' '+i.unit:''):' / '+i.quantity)}
function owner(s){return !!account&&s.owner===account.id}
function canAct(){if(account?.canPost)return true;message('Switch to Shopper or Shop Owner in the preview, or log in with an eligible account.',true);return false}
function message(s,error=false){status.textContent=s;status.className=error?'error':''}
function save(){try{localStorage.setItem(key,JSON.stringify(local))}catch{message('Browser storage is unavailable. Changes will last until you close this page.',true)}}
function demoState(){account=role==='guest'?null:{id:role==='owner'?P:role==='manager'?M:B,name:role==='owner'?'Example Shopkeeper':role==='manager'?'Chrisable (Preview)':'Example Shopper',canPost:true,canManage:role==='manager'};state={shops:local.shops,requests:account?local.requests.filter(r=>r.requester===account.id||local.shops.find(s=>s.id===r.shop_id)?.owner===account.id):[],updates:(local.updates||[]).filter(u=>local.shops.some(s=>s.id===u.shop_id)),preference:!!local.prefs?.[account?.id]};return state}
async function request(action,data={}){if(!live){
 if(!account?.canPost)throw Error('Sign in first.');
 if(action==='shop.save'){
  const old=local.shops.find(s=>s.id===data.id);if(old&&!owner(old)&&!account.canManage)throw Error('You do not own this shop.');
  if(data.owner_id&&!account.canManage)throw Error('Only Chrisable can list shops for other players.');
  const shop={...data,id:old?.id||marketId(),owner:old?.owner||data.owner_id||account.id,owner_name:old?.owner_name||({'preview-owner':'Example Shopkeeper','preview-other':'Example Merchant','preview-shopper':'Example Shopper'}[data.owner_id])||account.name,created:old?.created||Date.now(),updated:Date.now(),revision:(old?.revision||0)+1,items:data.items.map(i=>({...i,id:i.id||marketId()}))};
  if(old){const changes=stockChanges(old.items,shop.items);local.shops=local.shops.map(s=>s.id===old.id?shop:s);if(changes)local.updates.unshift({id:marketId(),shop_id:shop.id,kind:'stock',summary:changes,created:Date.now()});}
  else{local.shops.unshift(shop);local.updates.unshift({id:marketId(),shop_id:shop.id,kind:'new',summary:'New shop listed.',created:Date.now()});}local.updates=local.updates.slice(0,100);
 }else if(action==='shop.remove'){
  const s=local.shops.find(s=>s.id===data.id);if(!s||!owner(s)&&!account.canManage)throw Error('You do not own this shop.');
  local.shops=local.shops.filter(s=>s.id!==data.id);local.requests=local.requests.filter(r=>r.shop_id!==data.id);
 }else if(action==='request.create'){
  const s=local.shops.find(s=>s.id===data.shop_id);if(!s||owner(s))throw Error('Choose another player’s shop.');
  if(data.kind==='restock'&&!s.items.some(i=>i.id===data.item_id&&i.type!=='service'))throw Error('Choose an item.');
  if((data.kind==='bulk'||data.kind==='custom')&&!s.bulk&&!s.custom)throw Error('This shop does not accept that type of request.');
  if(data.kind==='restock'&&local.requests.some(r=>r.shop_id===s.id&&r.item_id===data.item_id&&r.requester===account.id&&['open','accepted'].includes(r.status)))throw Error('You already requested a restock for this item.');
  const item=s.items.find(i=>i.id===data.item_id);local.requests.unshift({...data,id:marketId(),requester:account.id,requester_name:account.name,shop_name:s.name,item_name:item?.name||data.item_name||'',status:'open',created:Date.now()});
 }else if(action==='request.status'){
  const r=local.requests.find(r=>r.id===data.id),s=local.shops.find(s=>s.id===r?.shop_id);if(!r||!s)throw Error('Request no longer exists.');
  if(data.status==='cancelled'&&r.requester===account.id&&r.status==='open'||owner(s)&&((r.status==='open'&&['accepted','completed','declined'].includes(data.status))||(r.status==='accepted'&&['completed','declined'].includes(data.status))))r.status=data.status;else throw Error('This request cannot be updated.');
 }else if(action==='preference'){local.prefs[account.id]=!!data.enabled;try{const key='jmc-shopping-preview-notifications';let targets=JSON.parse(localStorage.getItem(key)||'[]');targets=targets.filter(x=>x!=='shop-updates');if(data.enabled)targets.push('shop-updates');localStorage.setItem(key,JSON.stringify(targets))}catch{}}
 else throw Error('Unknown action');
 save();demoState();return state
 }
 const result=await fetch(api+'action',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(15000)});
 const json=await result.json();if(!result.ok)throw Error(json.error||'Request failed.');state=json;account=state.account;return state;
}
async function load(){
 if(live){const r=await fetch(api+'state',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Shopping is unavailable. Please retry.');state=await r.json();account=state.account}
 else demoState();
 render()
}
function itemIcon(i){const el=node('span','item-icon');el.setAttribute('aria-hidden','true');if(i.type==='service'){el.textContent='⚒';return el}const id=i.item_id||'';const path=icons[id];if(path&&/^[a-z0-9-]+\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.(?:png|webp|gif)$/.test(path)){const img=node('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src='https://webisso.github.io/minecraft-item-icons/thumbnails/'+path;img.onerror=()=>{el.textContent='◇'};el.append(img)}else el.textContent='◇';return el}
function itemName(i){return add(node('span','item-name'),itemIcon(i),node('span','',i.name))}
const normalized=s=>String(s||'').toLowerCase().replace(/[_-]/g,' ').trim();
function matches(s){const words=normalized(search).split(/\s+/).filter(Boolean);const match=i=>words.every(w=>normalized(i.name+' '+i.item_id+' '+(i.type==='service'?'service':'')+' '+(i.unit||'')).includes(w));const shopMatch=words.every(w=>normalized(s.name+' '+s.owner_name+' '+s.description).includes(w));return {ok:!words.length||shopMatch||s.items.some(match),items:words.length&&!shopMatch?s.items.filter(match):s.items}}
function categoryButtons(){const box=$('#categories');box.replaceChildren(...categories.map(c=>{const b=btn(c,()=>{category=c;tab='browse';render()},c===category?'active':'');b.setAttribute('aria-pressed',String(c===category));return b}))}
function section(title,sub,action){return add(node('div','section-head'),node('h2','',title),action||node('small','',sub))}
function empty(title,desc,action){return add(node('div','empty-market'),node('h3','',title),node('p','',desc),action)}
function stockChanges(before,after){const old=new Map(before.map(i=>[i.id,i]));const names=after.filter(i=>old.has(i.id)&&old.get(i.id).stock!==i.stock).map(i=>({name:i.name,label:i.type==='service'?({in:'available',low:'limited',out:'unavailable',unknown:'not checked'}[i.stock]):stockLabels[i.stock].toLowerCase()}));const added=after.filter(i=>!old.has(i.id)).length,removed=before.filter(i=>!after.some(j=>j.id===i.id)).length;const bits=names.slice(0,3).map(i=>i.name+' – '+i.label);if(names.length>3)bits.push((names.length-3)+' more stock changes');if(added)bits.push(added+' new listing'+(added===1?'':'s'));if(removed)bits.push(removed+' removed');return bits.join(' · ')}
function dateLabel(t){return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(t||Date.now())}
function highlights(){const wrap=node('section','market-highlights');const latest=[...state.shops].sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,3);const newest=node('div','highlight-panel'),feed=node('div','highlight-panel');newest.append(section('New Shops','Latest 3'));for(const s of latest){const b=btn('',()=>showShop(s.id),'highlight-row');add(b,itemIcon(s.items[0]||{}),add(node('span','highlight-title'),node('strong','',s.name),node('small','','By '+s.owner_name+' · '+s.items.length+' listing'+(s.items.length===1?'':'s'))),node('span','highlight-date',dateLabel(s.created)));newest.append(b)}if(!latest.length)newest.append(node('p','muted','New shops will appear here.'));
 feed.append(section('Shop Updates','Recent Activity'));const updates=(state.updates||[]).slice(0,5);for(const u of updates){const s=state.shops.find(s=>s.id===u.shop_id);if(!s)continue;const b=btn('',()=>showShop(s.id),'highlight-row');add(b,node('span','update-dot',u.kind==='new'?'+':'↻'),add(node('span','highlight-title'),node('strong','',s.name),node('small','',u.summary)),node('span','highlight-date',dateLabel(u.created)));feed.append(b)}if(!updates.length)feed.append(node('p','muted','Stock and catalog changes will appear here.'));return add(wrap,newest,feed)}
function card(s,items){
 const el=node('article','shop-card'),cover=node('div','cover');
 for(const i of s.items.slice(0,3)){const icon=itemIcon(i);icon.classList.add('shop-icon-wrap');cover.append(icon)}
 cover.append(node('span','cover-label',s.category));
 const b=node('div','card-body');add(b,node('h3','',s.name),node('div','shop-meta','By '+s.owner_name),node('p','description',s.description),node('div','shop-meta',s.location));
 const its=node('div','shop-items');for(const i of items.slice(0,3))its.append(add(node('div','item-mini'),itemName(i),node('span','price',price(i)),badge(i.stock,i.type)));if(items.length>3)its.append(node('small','muted','+'+(items.length-3)+' more listings'));b.append(its);
 const actions=node('div','card-actions');actions.append(btn('View Shop',()=>showShop(s.id,tab==='browse'?search:''),'market-button primary'));if(owner(s)||account?.canManage)actions.append(btn('Edit Shop',()=>editShop(s.id)));b.append(actions);
 return add(el,cover,b)
}
function render(){
 categoryButtons();
 $('#new-shop').hidden=!account?.canPost;
 document.querySelector('[data-tab=manage]').hidden=!account?.canManage;if(tab==='manage'&&!account?.canManage)tab='browse';
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab))});
 content.replaceChildren();
 if(tab==='browse'||tab==='mine'||tab==='manage'){
  let shops=state.shops.filter(s=>(tab!=='mine'||owner(s))&&(tab!=='browse'||category==='All'||s.category===category||category==='Services'&&s.items.some(i=>i.type==='service'))).map(s=>({s,...(tab!=='browse'?{ok:true,items:s.items}:matches(s))})).filter(x=>x.ok);
  const title=tab==='manage'?'Manage Shops':tab==='mine'?'My Shops':search.trim()?'Search Results':'All Shops';
  if(tab==='browse'&&!search.trim()&&category==='All')content.append(highlights());
  content.append(section(title,shops.length+' shop'+(shops.length===1?'':'s')));
  if(!shops.length)content.append(empty(tab==='mine'?'You haven’t listed a shop yet':'No shops found',tab==='mine'?'List your first shop and add the items you sell.':'Try a different item, shop name or category.',tab==='mine'&&account?.canPost?btn('List a Shop',()=>editShop(), 'market-button primary'):undefined));
  else{const grid=node('div','shop-grid');grid.append(...shops.map(x=>card(x.s,x.items)));content.append(grid)}
  if(tab==='mine'&&account){const incoming=state.requests.filter(r=>state.shops.some(s=>s.id===r.shop_id&&owner(s)));content.append(section('Incoming Requests',incoming.filter(r=>r.status==='open').length+' pending'));renderRequests(incoming,true)}
 }else{
  const outgoing=state.requests.filter(r=>r.requester===account?.id);content.append(section('My Requests',outgoing.length+' request'+(outgoing.length===1?'':'s')));renderRequests(outgoing,false)
 }
 content.append(node('p','help-note','Listings and stock are updated by shop owners. Purchases and payments take place in-game.'));
}
function renderRequests(reqs,incoming){
 if(!reqs.length){content.append(empty('No requests yet',incoming?'Restock and order requests for your shops will appear here.':'Requests you send to shops will appear here.'));return}
 const list=node('div','request-list');for(const r of reqs){
  const c=node('article','request-card'),name=r.kind==='restock'?'Restock Request':'Custom / Bulk Order';
  add(c,add(node('div','row'),node('h3','',name+' · '+(r.item_name||'Custom Item')),node('span','badge '+(r.status==='declined'?'out':r.status==='open'?'low':''),statusLabels[r.status]||r.status)),node('div','shop-meta',r.shop_name+(incoming?' · From '+r.requester_name:'')),r.quantity?node('div','description','Quantity: '+r.quantity):null,r.note?node('p','description',r.note):null);
  const row=node('div','row');
  if(incoming&&['open','accepted'].includes(r.status)){if(r.status==='open'&&r.kind!=='restock')row.append(btn('Accept',()=>changeStatus(r,'accepted')));row.append(btn(r.kind==='restock'?'Mark Restocked':'Mark Completed',()=>changeStatus(r,'completed'),'market-button primary'),btn('Decline',()=>changeStatus(r,'declined')))}
  if(!incoming&&r.status==='open')row.append(btn('Cancel Request',()=>changeStatus(r,'cancelled')));
  if(row.childNodes.length)c.append(row);list.append(c)
 }content.append(list)
}
async function changeStatus(r,s){await mutate('request.status',{id:r.id,status:s},'Request updated.')}
function open(title){$('#dialog-title').textContent=title;body.replaceChildren();if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
function close(){if(dialog.open)dialog.close()}
dialog.querySelector('.close-button').onclick=close;dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
function showShop(id,initialSearch=''){
 const s=state.shops.find(x=>x.id===id);if(!s)return;viewed=id;open(s.name);
 add(body,node('div','shop-meta','By '+s.owner_name+' · '+s.category),node('p','description',s.description),node('p','',s.location),node('h3','','Items & Services'));
 const actions=node('div','catalog-actions');if(owner(s)||account?.canManage)actions.append(btn('Edit Shop',()=>editShop(id),'market-button primary'));else if(account?.canPost&&(s.bulk||s.custom))actions.append(btn('Request Custom / Bulk Order',()=>orderForm(s),'market-button primary'));if(actions.childNodes.length)body.append(actions);
 const controls=node('div','catalog-controls'),[sw,query]=field('Search This Shop','search',(s.items.length>6&&s.items.some(i=>normalized(i.name+' '+i.item_id).includes(normalized(initialSearch)))?initialSearch:''),{placeholder:'Search items or services'}),[fw,filter]=field('Availability','select','all',{options:[['all','All Listings'],['item','Items'],['service','Services'],['in','In Stock / Available'],['out','Out of Stock / Unavailable']]});if(s.items.length>6)body.append(add(controls,sw,fw));
 const list=node('div','detail-table'),pageControls=node('div','pagination');body.append(list,pageControls);
 let page=0;
 function rows(){const q=normalized(query.value);const filtered=s.items.filter(i=>normalized(i.name+' '+i.item_id).includes(q)&&(filter.value==='all'||filter.value==='item'&&i.type!=='service'||filter.value==='service'&&i.type==='service'||i.stock===filter.value));const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));page=Math.min(page,pages-1);list.replaceChildren();
  for(const i of filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)){const row=add(node('div','detail-item'),add(node('div',''),itemName(i),badge(i.stock,i.type)),node('span','price',price(i)));
  const existing=state.requests.some(r=>r.shop_id===id&&r.item_id===i.id&&r.kind==='restock'&&r.requester===account?.id&&['open','accepted'].includes(r.status));
  if(!owner(s)&&account?.canPost&&i.type!=='service'){const b=btn(existing?'Requested':'Request Restock',()=>restock(s,i));b.disabled=existing;row.append(b)}list.append(row)}
  if(!filtered.length)list.append(node('p','muted','No matching listings.'));pageControls.replaceChildren();if(s.items.length>6){const prev=btn('Previous',()=>{page--;rows()}),next=btn('Next',()=>{page++;rows()});prev.disabled=page===0;next.disabled=page===pages-1;pageControls.append(prev,node('small','muted',filtered.length+' listing'+(filtered.length===1?'':'s')+' · Page '+(page+1)+' of '+pages),next)}
 }
 query.oninput=filter.onchange=()=>{page=0;rows()};rows();
 if(!account)body.append(node('p','','Log in with an eligible JMC account to request items or services.'));
}
function field(label,type,value='',attrs={}){const wrap=node('label','',label),el=node(type==='textarea'?'textarea':type==='select'?'select':'input');if(!['textarea','select'].includes(type))el.type=type;const {options,...properties}=attrs;Object.assign(el,properties);if(type==='select'){for(const [k,v] of attrs.options||[])el.append(new Option(v,k));el.value=value}else if(type==='checkbox')el.checked=!!value;else el.value=value;wrap.append(el);return [wrap,el]}
function formError(f,s){let p=f.querySelector('.error');if(!p){p=node('p','error');p.setAttribute('role','alert');f.prepend(p)}p.textContent=s}
function formActions(form,label,callback,back=close){const cancel=btn('Cancel',back);const submit=node('button','primary',label);submit.type='submit';form.append(add(node('div','form-actions'),cancel,submit));form.onsubmit=async e=>{e.preventDefault();if(busy)return;submit.disabled=true;try{await callback()}catch(e){formError(form,e.message)}finally{submit.disabled=false}}}
async function mutate(action,data,success,after){if(busy)return;busy=true;try{await request(action,data);render();message(success);if(after)after();else close()}catch(e){message(e.message,true);if(dialog.open){const p=node('p','error',e.message);p.setAttribute('role','alert');body.prepend(p)}}finally{busy=false}}
function restock(s,i){if(!canAct())return;open('Request Restock');body.append(node('p','','Let '+s.owner_name+' know that '+i.name+' needs restocking.'));const f=node('form');formActions(f,'Send Restock Request',()=>mutate('request.create',{shop_id:s.id,item_id:i.id,kind:'restock',quantity:0,note:''},'Restock request sent.',()=>showShop(s.id)),()=>showShop(s.id));body.append(f)}
function orderForm(s){
 if(!canAct())return;open('Request Custom / Bulk Order');body.append(node('p','','Send a request to '+s.owner_name+'. Arrange the details and payment in-game.'));
 const f=node('form'),[iw,i]=field('Item or Service','select','custom',{options:[['custom','Something Else (Custom Request)'],...s.items.map(x=>[x.id,x.name])]}),[tw,t]=field('What Do You Need?','text','',{required:true,maxLength:90,placeholder:'Item, service or custom work'}),[qw,q]=field('Quantity','number',1,{required:true,min:1,max:100000}),[nw,n]=field('Order Details','textarea','',{maxLength:600,placeholder:'Special requirements, delivery, quantities or project details'});
 function change(){tw.hidden=i.value!=='custom';t.required=i.value==='custom';const selected=s.items.find(x=>x.id===i.value);q.value=selected?.type==='service'?1:selected?.quantity||1}i.onchange=change;change();
 add(f,iw,tw,qw,nw);formActions(f,'Send Request',()=>mutate('request.create',{shop_id:s.id,kind:i.value==='custom'?'custom':'bulk',item_id:i.value==='custom'?null:i.value,item_name:i.value==='custom'?t.value:'',quantity:Number(q.value),note:n.value},'Order request sent.'),()=>showShop(s.id));body.append(f)
}
function editShop(id){
 if(!canAct())return;const old=state.shops.find(s=>s.id===id);if(old&&!owner(old)&&!account.canManage)return;open(old?'Edit Shop':'List a Shop');
 const f=node('form'),[nw,n]=field('Shop Name','text',old?.name||'',{required:true,maxLength:70}),[dw,d]=field('Description','textarea',old?.description||'',{required:true,maxLength:500}),[lw,l]=field('Location / Coordinates','text',old?.location||'',{required:true,maxLength:120,placeholder:'Shopping District · X: 0, Z: 0'}),[cw,c]=field('Category','select',old?.category||'Blocks',{options:categories.slice(1).map(c=>[c,c])}),[bw,b]=field('Accept Custom / Bulk Orders','checkbox',old?.bulk||old?.custom||false);
 let ownerField=null;if(account.canManage&&!old){const [ow,o]=field('List on Behalf Of',live?'text':'select',live?'':M,{placeholder:'Verified Discord account ID (blank = my own)',options:[[M,'Myself'],[P,'Example Shopkeeper'],['preview-other','Example Merchant'],[B,'Example Shopper']]});ownerField=o;f.append(ow,node('p','','The selected player will own and manage the listing.'));
 if(live){o.type='hidden';ow.hidden=true;const [sw,searchInput]=field('Find a Verified Player','text','',{placeholder:'Minecraft or Discord name',maxLength:80});const selected=node('p','muted','Listing for: Myself');const results=node('div','request-list');let generation=0;
 searchInput.addEventListener('input',()=>{const g=++generation;results.replaceChildren();if(searchInput.value.trim().length<2)return;setTimeout(async()=>{if(g!==generation)return;try{const response=await fetch(api+'members?q='+encodeURIComponent(searchInput.value.trim()),{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(12000)}),data=await response.json();if(!response.ok)throw Error(data.error||'Player lookup unavailable.');if(g!==generation)return;results.replaceChildren(...data.members.map(m=>btn(m.name+' (@'+m.username+')',()=>{o.value=m.id;selected.textContent='Listing for: '+m.name;results.replaceChildren();searchInput.value='';generation++})));if(!data.members.length)results.append(node('p','muted','No active whitelisted players found.'))}catch(e){if(g===generation)results.replaceChildren(node('p','error',e.message))}},350)});
 f.append(sw,selected,results,btn('List for Myself',()=>{o.value='';selected.textContent='Listing for: Myself';searchInput.value='';generation++;results.replaceChildren()}));}
}else if(old)f.append(node('p','','Owner: '+old.owner_name));
 add(f,nw,dw,lw,cw,bw,node('h3','','Items & Services'),node('p','','Add up to '+MAX_ITEMS+' listings. Use the compact editor to manage larger catalogs.'));
 const list=node('div','editor-list'),editors=[],toolbar=node('div','catalog-controls'),[ew,eSearch]=field('Find Listing','search','',{placeholder:'Filter your catalog'}),count=node('small','muted');add(toolbar,ew,count);f.append(toolbar,list);
 const datalist=node('datalist');datalist.id='item-catalog';Object.keys(icons).sort().forEach(k=>datalist.append(new Option(k.replace(/_/g,' '),k)));f.append(datalist);
 function refreshEditors(){const q=normalized(eSearch.value);for(const x of editors)x.row.hidden=!!q&&!normalized(x.i.value).includes(q);count.textContent=editors.length+' / '+MAX_ITEMS+' listings'}
 function addItem(item={},expanded=true){if(editors.length>=MAX_ITEMS){formError(f,'Maximum '+MAX_ITEMS+' listings.');return;}const row=node('details','order-editor'),summary=node('summary','item-summary'),label=node('strong','',item.name||'New Listing'),summaryPrice=node('small','muted',item.name?price(item):'');add(summary,label,summaryPrice);row.open=expanded;
 const [typeW,type]=field('Listing Type','select',item.type||'item',{options:[['item','Minecraft Item'],['service','Service']]}),[iw,i]=field('Listing Name','text',item.name||'',{required:true,maxLength:90,placeholder:'e.g. Oak Logs or Terraforming'}),[kw,k]=field('Minecraft Item ID (Optional)','text',item.item_id||'',{maxLength:100,placeholder:'oak_log'}),[pw,p]=field('Price (Diamonds)','number',item.price??1,{required:true,min:0,max:100000}),[qw,q]=field('Quantity per Sale','number',item.quantity??64,{required:true,min:1,max:100000}),[uw,u]=field('Pricing','select',item.unit||'Quote',{options:[['Quote','Request Quote'],['Fixed Price','Fixed Price'],['per hour','Per Hour'],['per trip','Per Trip'],['per visit','Per Visit'],['per project','Per Project']]}),[sw,s]=field('Stock / Availability','select',item.stock||'unknown',{options:Object.entries(stockLabels)});
 k.setAttribute('list','item-catalog');const obj={item,i,k,p,q,s,type,u,row};editors.push(obj);
 function typeChange(){const service=type.value==='service';kw.hidden=service;qw.hidden=service;uw.hidden=!service;pw.hidden=service&&u.value==='Quote';p.required=!pw.hidden;q.required=!service;const old=s.value;const options=service?{in:'Available',low:'Limited Availability',out:'Unavailable',unknown:'Ask Owner'}:stockLabels;s.replaceChildren(...Object.entries(options).map(([k,v])=>new Option(v,k)));s.value=old;label.textContent=i.value||'New Listing';summaryPrice.textContent=price({type:type.value,unit:u.value,price:Number(p.value),quantity:Number(q.value)})}
 type.onchange=u.onchange=i.oninput=p.oninput=q.oninput=typeChange;
 add(row,summary,add(node('div','editor-fields'),typeW,iw,kw,add(node('div','field-grid'),pw,qw),uw,sw,btn('Remove Listing',()=>{if(editors.length<=1){formError(f,'A shop needs at least one listing.');return}editors.splice(editors.indexOf(obj),1);row.remove();refreshEditors()})));list.append(row);typeChange();refreshEditors()}
 (old?.items||[{}]).forEach((i,k,a)=>addItem(i,a.length<=3));eSearch.oninput=refreshEditors;
 f.append(btn('+ Add Listing',()=>{eSearch.value='';addItem();refreshEditors()},'market-button'));formActions(f,old?'Save Changes':'Publish Shop',()=>mutate('shop.save',{id:old?.id,revision:old?.revision,owner_id:ownerField?.value||undefined,name:n.value,description:d.value,location:l.value,category:c.value,bulk:b.checked,custom:b.checked,items:editors.map(({item,i,k,p,q,s,type,u})=>({id:item.id,name:i.value,type:type.value,unit:type.value==='service'?u.value:'',item_id:type.value==='service'?'':k.value.trim().replace(/^minecraft:/,''),price:type.value==='service'&&u.value==='Quote'?0:Number(p.value),quantity:type.value==='service'?1:Number(q.value),stock:s.value}))},old?'Shop updated.':'Shop listed.',()=>{tab=account?.canManage?'manage':'mine';render();close()}));f.addEventListener('invalid',e=>{const row=e.target.closest('details');if(row){eSearch.value='';refreshEditors();row.open=true}},true);body.append(f);
 if(old){const del=btn('Remove Shop',()=>{open('Remove Shop');body.append(node('p','','Remove this listing and close its outstanding requests?'));const form=node('form');formActions(form,'Remove Shop',()=>mutate('shop.remove',{id:old.id,revision:old.revision},'Shop removed.'),()=>editShop(old.id));body.append(form)});body.append(add(node('div','form-actions'),del))}
}
$('#new-shop').onclick=()=>editShop();
$('#search').addEventListener('input',e=>{search=e.target.value;tab='browse';render()});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});
$('#preview-role').onchange=e=>{role=e.target.value;tab='browse';demoState();message('');render();close()};
if(live){$('#preview-banner').hidden=true}else{const bar=$('#preview-banner');bar.append(btn('Preview Notifications',()=>{open('Notifications');body.append(node('p','','Choose which private Discord notifications you receive. Everything is optional.'));const f=node('form');const [w,c]=field('Shop Updates','checkbox',state.preference);f.append(w,node('p','','Restock requests and custom / bulk orders for shops you own. No real messages are sent in preview.'));formActions(f,'Save Preferences',()=>mutate('preference',{enabled:c.checked},'Preview notification preferences saved.'));body.append(f)}))}
fetch('/assets/jmc-ledger-icons.json').then(r=>r.json()).then(x=>{icons=x;render()}).catch(()=>{});
load().catch(e=>message(e.message,true));
