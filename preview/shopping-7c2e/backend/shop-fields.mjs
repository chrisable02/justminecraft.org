export const categories=['Blocks','Food & Farming','Redstone','Tools & Armor','Enchantments','Materials','Decorations','Potions','Services'];
export const dimensions=[['overworld','Overworld'],['nether','Nether'],['end','End']];
export function validateCategories(value){
 if(!Array.isArray(value)||!value.length||value.some(c=>!categories.includes(c))||new Set(value).size!==value.length)throw Error('Choose at least one valid category, without duplicates.');
 return categories.filter(c=>value.includes(c));
}
export function validateLocation(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Choose a location type.');
 if(value.mode==='arrangement')return {mode:'arrangement'};
 if(value.mode!=='physical')throw Error('Choose a valid location type.');
 if(value.dimension!=null&&!dimensions.some(([k])=>k===value.dimension))throw Error('Invalid legacy dimension.');
 const coord=(n,label,min,max)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(label+' must be a whole number between '+min+' and '+max+'.');return n};
 const x=coord(value.x,'X',-30000000,30000000),z=coord(value.z,'Z',-30000000,30000000),y=value.y==null?null:coord(value.y,'Y',-64,value.dimension==='nether'?255:319);
 if(typeof (value.landmark??'')!=='string'||value.landmark?.trim().length>40)throw Error('Landmark must be 40 characters or fewer.');
 return {mode:'physical',...(value.dimension?{dimension:value.dimension}:{}),x,y,z,landmark:(value.landmark||'').trim()};
}
export function formatLocation(l){
 if(l.mode==='arrangement')return 'By Arrangement';
 return [l.landmark,`X: ${l.x}${l.y==null?'':', Y: '+l.y}, Z: ${l.z}`].filter(Boolean).join(' · ');
}
export function shopCategories(s){return Array.isArray(s?.categories)&&s.categories.length?s.categories:[s?.category].filter(c=>categories.includes(c)||c==='Other')}
export function legacyLocation(s){
 if(s?.location_details)return s.location_details;
 const legacy=s?.location||'';
 if(/^by arrangement$/i.test(legacy.trim()))return {mode:'arrangement'};
 const coord=k=>{const n=legacy.match(new RegExp('(?:^|[\\s,·])'+k+'\\s*:\\s*(-?\\d+)(?![\\d.])','i'));return n?Number(n[1]):null};
 const x=coord('X'),y=coord('Y'),z=coord('Z'),dimension=/\bnether\b/i.test(legacy)?'nether':/\b(?:the )?end\b/i.test(legacy)?'end':'overworld';
 const landmark=legacy.split(/\s*·\s*|\bX\s*:/i)[0].trim().replace(/\b(?:overworld|nether|the end|end)\b/i,'').trim().slice(0,40);
 return {mode:'physical',dimension,x,y,z,landmark};
}
