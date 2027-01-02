// Marketplace delivery templates are separate from the live Events notification system.
const SITE='https://justminecraft.org',ROOT=SITE+'/preview/shopping-7c2e/';
const specs={
 'restock-report':{label:'Out of Stock Report',target:'shop-updates',heading:'JMC Shop Updates',tokens:['shop','item'],body:'Out of stock report for {shop}: {item}.',tab:'incoming'},
 'order-request':{label:'Custom / Bulk Order Request',target:'shop-updates',heading:'JMC Shop Updates',tokens:['shop','item','quantity'],body:'Custom / bulk order request for {shop}: {item} · {quantity}.',tab:'incoming'},
 'restock-completed':{label:'Restock Alert',target:'restock-updates',heading:'JMC Restock Update',tokens:['shop','item'],body:'{shop} has restocked {item}.',tab:'requests'},
 'shop-inactive':{label:'Shop Marked Inactive',target:'shop-updates',heading:'JMC Shop Updates',tokens:['shop'],body:'The Shopping Council has temporarily labelled {shop} as inactive. Your shop and listings are unchanged. We hope to see you return soon!',tab:'mine'}
};
const sample={shop:'Example Lumberyard',item:'Oak Log',quantity:'2 stacks'};
const clean=value=>String(value??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/[@<>*_~|\x60\\]/g,'');
export function validMarketplaceTemplate(key,body){
 const spec=Object.hasOwn(specs,key)?specs[key]:null;
 if(!spec||typeof body!=='string'||!body.trim()||body.length>1000)return false;
 // Only known, unambiguous token syntax is accepted.
 const left=body.replace(/\{([a-z-]+)\}/g,(all,token)=>spec.tokens.includes(token)?'':all);
 if(/[{}]/.test(left))return false;
 // Bound worst-case expansion (shop and item names are capped at 70/90; quantity < 25).
 const max={shop:70,item:90,quantity:25};
 const expanded=body.replace(/\{([a-z-]+)\}/g,(_,token)=>'x'.repeat(max[token])).length;
 return expanded<=1700;
}
export function renderMarketplaceTemplate(key,body,values={}){
 const spec=specs[key];if(!spec||!validMarketplaceTemplate(key,body))throw Error('Invalid Marketplace notification template.');
 const detail=body.trim().replace(/\{([a-z-]+)\}/g,(_,token)=>clean(values[token]));
 const link=(spec.tab==='mine'?'View your shop: ':'View your requests: ')+ROOT+'shopping/?tab='+spec.tab;
 const message='**'+spec.heading+'**\n'+detail+'\n'+link+'\nManage notifications: '+ROOT+'#notifications';
 if(message.length>2000)throw Error('Notification message is too long.');
 return message;
}
export async function marketplaceTemplates(env){
 const rows=(await env.SHOP_DB.prepare('SELECT category,body,revision FROM marketplace_notification_templates').bind().all()).results;
 return Object.entries(specs).map(([category,spec])=>{
  const row=rows.find(r=>r.category===category);
  return {category,label:spec.label,target:spec.target,heading:spec.heading,tokens:spec.tokens,defaultBody:spec.body,body:row?.body??spec.body,revision:row?.revision??0,sample:{...sample},preview:renderMarketplaceTemplate(category,row?.body??spec.body,sample)};
 });
}
export async function marketplaceMessage(env,key,values){
 const row=await env.SHOP_DB.prepare('SELECT body FROM marketplace_notification_templates WHERE category=?').bind(key).first();
 return renderMarketplaceTemplate(key,row?.body??specs[key].body,values);
}
export async function saveMarketplaceTemplate(env,key,body,revision,actor){
 if(!validMarketplaceTemplate(key,body)||!Number.isSafeInteger(revision)||revision<0||revision>1e9)return null;
 const statement=revision===0?
  env.SHOP_DB.prepare('INSERT OR IGNORE INTO marketplace_notification_templates(category,body,revision,updated,actor_id) VALUES(?,?,1,?,?)').bind(key,body.trim(),Date.now(),actor):
  env.SHOP_DB.prepare('UPDATE marketplace_notification_templates SET body=?,revision=revision+1,updated=?,actor_id=? WHERE category=? AND revision=?').bind(body.trim(),Date.now(),actor,key,revision);
 const result=await statement.run();return result.meta.changes===1;
}
export async function marketplaceNotificationAdmin(env){
 const templates=await marketplaceTemplates(env);
 const counts=await env.SHOP_DB.prepare('SELECT COALESCE(SUM(enabled),0) AS shop_updates,COALESCE(SUM(restock_enabled),0) AS restock_updates FROM preferences').bind().first();
 return {templates,counts:{'shop-updates':counts.shop_updates,'restock-updates':counts.restock_updates},deliveryEnabled:env.DELIVERY_ENABLED==='true',privateTestEnabled:false};
}
export function marketplacePreview(category,body){
 return validMarketplaceTemplate(category,body)?renderMarketplaceTemplate(category,body,sample):null;
}
