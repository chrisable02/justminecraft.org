// From Chris's five supplied Discord shopping posts. No photos, coordinates,
// uncertain prices, or guessed Discord account IDs are included.
const sale=(item_id,price)=>({item_id,icon_id:item_id,listing_kind:'vanilla',type:'item',price,currency_id:'diamond',quantity:64,quantity_unit:64,unit:'',stock:'unknown'});
const wood=['acacia_log','birch_log','cherry_log','dark_oak_log','jungle_log','mangrove_log','oak_log','pale_oak_log','poplar_log','spruce_log','crimson_stem','warped_stem'];
const wool=['white','orange','magenta','light_blue','yellow','lime','pink','gray','light_gray','cyan','purple','blue','brown','green','red','black'];
export const discordShopImports=[
 {ownerName:'Rapa81',name:'Lumberyard',description:'All wood types 1 Diamond Per Stack\nStripped variants coming soon tm',categories:['Blocks'],items:wood.map(i=>sale(i,1))},
 {ownerName:'BaconBro_22',name:'Redstone Shop',description:'Selling all the redstone and redstone adjacent components you could need.\n\nMore stock coming shortly.',categories:['Redstone'],items:[]},
 {ownerName:'m4n1ken',name:'Gunpowder shop!',description:'get prepared for those rockets',categories:['Materials'],items:[]},
 {ownerName:'Mr_Whalter',name:"Whalter's Wool & Clothing",description:'All 16 colours of wool are at sale for 2 Diamonds per stack.\nClothing coming soon!',categories:['Blocks','Decorations'],items:wool.map(i=>sale(i+'_wool',2))},
 {ownerName:'CriticalDawn',name:"Dawn's Moss Shop",description:'',categories:['Blocks'],items:[]},
];
export function draftShopPayload(shop,owner_id){return {
 owner_id,name:shop.name,description:shop.description,categories:shop.categories,
 category:shop.categories[0],location_details:{mode:'physical',x:null,y:null,z:null,landmark:'Shopping District'},
 location:'',draft:true,bulk:false,custom:false,photos:[],coowner_ids:[],items:shop.items.map(i=>({...i}))
}}
