(() => {
  'use strict';
  const main = document.getElementById('staffMain'), panel = document.getElementById('staffLedgerPanel'), button = document.getElementById('staffLedgerBtn');
  if (!main || !panel || !button) return;
  const $ = id => document.getElementById('ledger-' + id);
  const fields = {player_id:'players',action_id:'actions',object_id:'objects',old_object_id:'objects',source_id:'sources',world_id:'worlds'};
  const api = 'https://auth.justminecraft.org/staff/ledger';
  const active = () => !main.hidden && !panel.hidden && !document.hidden;
  const node = (tag, cls, value) => { const e=document.createElement(tag); if(cls)e.className=cls;if(value!==undefined)e.textContent=String(value);return e; };
  const strip = v => String(v??'').replace(/^minecraft:/,'');
  const format = v => strip(v).replace(/[_-]/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  const normalized = v => strip(v).toLowerCase().replace(/[_-]/g,' ').trim();
  const dim = v => ({overworld:'Overworld',the_nether:'Nether',the_end:'The End'})[strip(v)] || format(v);
  const actions = {'block-break':'Block Break','block-place':'Block Place','block-change':'Block Change','item-insert':'Item Insert','item-remove':'Item Remove','item-pick-up':'Item Pickup','item-drop':'Item Drop','entity-kill':'Entity Kill','entity-change':'Entity Change','entity-mount':'Mount','entity-dismount':'Dismount','player-death':'Player Death','death-drop':'Death Drop'};
  const actionLabel = v => actions[v] || format(v);
  const tone = v => /death|kill/.test(v)?'death':/break|remove/.test(v)?'remove':/place|insert/.test(v)?'add':/drop|pick-up|mount/.test(v)?'move':/change/.test(v)?'change':'neutral';
  const locationText = r => [r.x,r.y,r.z].join(', ');
  const isAir = v => !v || ['air','cave_air','void_air'].includes(strip(v));
  const timeFmt=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'});
  const dateFmt=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'});
  const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone || 'device time';
  $('zone').textContent='Local Time · '+timezone.replace(/_/g,' ');
  function parseTime(v) {
    const text=String(v||'').trim().replace(' ','T');
    return new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(text)?text:text+'Z');
  }
  function when(v) { const d=parseTime(v);return Number.isFinite(+d)?{time:timeFmt.format(d),date:dateFmt.format(d),utc:d.toISOString()}:{time:String(v??''),date:'',utc:String(v??'')}; }
  const status = (message,kind='') => { $('status').textContent=message;$('status').dataset.kind=kind; };
  let meta=null,rows=[],pages=[],query=null,cursor=null,currentBefore=null,more=false,partial=false;
  let controller=null,generation=0,live=false,timer=null,busy=false,last=0,hasSearched=false;
  let icons=null,iconPromise=null,renderedRows=null,renderedIcons=null;
  let liveEmpty=0,apiVersion=1,forceMeta=false,liveTarget=null;
  const rowNodes=new Map(), combos=new Map(), lookup=new Map(), localIcons=new Set(['compass','repeater','grass_block','barrier','diamond_ore','redstone','creeper_spawn_egg','emerald','name_tag','ender_pearl','writable_book','iron_sword','diamond','paper','firework_rocket','purple_dye','command_block']);
  const cdn='https://webisso.github.io/minecraft-item-icons/thumbnails/';
  function loadIcons() {
    if(icons||iconPromise)return;
    iconPromise=fetch('/assets/jmc-ledger-icons.json?v=qol-2',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
      icons=data;renderedIcons=null;rowNodes.clear();if(active())render();
    }).catch(()=>{}).finally(()=>{iconPromise=null;});
  }
  function objectIcon(v) {
    const icon=node('span','ledger-object-icon');
    icon.setAttribute('aria-hidden','true');
    if(isAir(v)){icon.append(node('span','ledger-icon-fallback','○'));return icon;}
    const key=strip(v).toLowerCase();
    if(localIcons.has(key)){icon.append(node('span','jmc-item-icon jmc-item-icon--'+key.replace(/_/g,'-')));return icon;}
    const path=!String(v).includes(':')||String(v).startsWith('minecraft:')?icons?.[key]:null;
    if(typeof path==='string'&&/^[a-z0-9-]+\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.(?:png|webp|gif)$/.test(path)){
      const img=node('img');img.alt='';img.width=24;img.height=24;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
      img.onerror=()=>{icon.replaceChildren(node('span','ledger-icon-fallback','◇'));};img.src=cdn+path;icon.append(img);
    }else icon.append(node('span','ledger-icon-fallback','◇'));
    return icon;
  }
  // Icons illustrate a logged source, not proof that a particular item was used.
  // Source strings can be vanilla Ledger categories, entities, damage types, or mod-defined values.
  const sourceGroups = {
    feather:'gravity fall falling fall_damage',
    fire_charge:'fire onfire on_fire burn burning infire in_fire fireball unattributed_fireball',
    lava_bucket:'lava',
    leather_boots:'trample trampling stomp',
    tnt:'explosion explode player_explosion bad_respawn_point',
    firework_rocket:'fireworks firework',
    player_head:'player',
    iron_pickaxe:'broke break broken remove',
    oak_leaves:'decay leaf_decay',
    dead_bush:'dry',
    water_bucket:'wet fluid flow flowing_water water fill drown drowning extinguish',
    ice:'melt frost_walker frostwalker freeze frozen',
    redstone:'redstone',
    bucket:'drain',
    pointed_dripstone:'drip stalagmite falling_stalactite fallingstalactite',
    snowball:'snow',
    sponge:'sponge',
    hopper:'insert',
    stone_button:'interact',
    bread:'consume starvation starve',
    bone_meal:'grow growth bonemeal',
    carved_pumpkin:'snow_golem snowgolem',
    obsidian:'portal nether_portal end_portal',
    command_block:'command console generic_kill generickill',
    arrow:'projectile arrow thrown indirect_magic',
    minecart:'vehicle',
    shield:'equip',
    compass:'rotate unknown environment generic system',
    shears:'shear',
    purple_dye:'dye',
    armor_stand:'statue',
    golden_apple:'conversion',
    copper_golem:'copper_golem coppergolem',
    honeycomb:'wax',
    totem_of_undying:'reanimate',
    lightning_rod:'lightning lightning_bolt lightningbolt',
    anvil:'falling_anvil fallinganvil falling_block fallingblock',
    cactus:'cactus thorns',
    sweet_berries:'sweet_berry_bush sweetberrybush',
    wither_rose:'wither',
    spider_eye:'poison',
    splash_potion:'magic potion dragon_breath dragonbreath',
    elytra:'fly_into_wall flyintowall',
    stone:'in_wall inwall cramming',
    magma_block:'magma hot_floor hotfloor',
    ender_pearl:'out_of_world outofworld void outside_border outsideborder',
    wooden_sword:'mob_attack mobattack mob_attack_no_aggro mobattacknoaggro player_attack playerattack',
    piston:'piston',
    dispenser:'dispenser',
    end_crystal:'end_crystal endcrystal',
    powder_snow_bucket:'powder_snow powdersnow'
  };
  const sourceKey=v=>String(v??'').trim().replace(/^@/,'').replace(/^minecraft:/i,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const sourceItems=new Map();
  for(const [item,aliases] of Object.entries(sourceGroups))for(const alias of aliases.split(' '))sourceItems.set(sourceKey(alias),item);
  const sourceLabels=new Map([['onfire','On Fire'],['infire','In Fire'],['frostwalker','Frost Walker'],['snowgolem','Snow Golem'],['coppergolem','Copper Golem'],['outofworld','Void'],['inwall','In Wall'],['flyintowall','Fly Into Wall'],['hotfloor','Hot Floor'],['playerattack','Player Attack'],['mobattack','Mob Attack'],['lightningbolt','Lightning Bolt']]);
  const sourceLabel=v=>sourceLabels.get(sourceKey(v))||format(String(v??'').replace(/^@/,'').replace(/([a-z])([A-Z])/g,'$1 $2'))||'Unknown Source';
  function sourceItem(value){
    const key=sourceKey(value);
    if(sourceItems.has(key))return sourceItems.get(key);
    // Mob-specific sources may already match a known item or mob icon.
    const raw=String(value??'').trim().replace(/^@/,'');
    if(!raw.includes(':')||raw.startsWith('minecraft:')){
      const id=strip(raw).replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase().replace(/[ -]+/g,'_');
      if(localIcons.has(id)||Object.prototype.hasOwnProperty.call(icons||{},id))return id;
      if(Object.prototype.hasOwnProperty.call(icons||{},id+'_spawn_egg'))return id+'_spawn_egg';
    }
    return 'compass';
  }
  function sourceIcon(v){return objectIcon('minecraft:'+sourceItem(v));}
  function playerIcon(v) {
    const icon=node('span','ledger-avatar');
    icon.setAttribute('aria-hidden','true');
    if(!/^[a-zA-Z0-9_]{1,16}$/.test(String(v||''))){icon.textContent='·';return icon;}
    icon.textContent=String(v).charAt(0).toUpperCase();
    const img=node('img');img.alt='';img.width=24;img.height=24;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
    img.onerror=()=>{icon.textContent=String(v).charAt(0).toUpperCase();};
    // Reuse the skin-face provider already used by JMC, without sending any record or location data.
    img.src='https://crafthead.net/helm/'+encodeURIComponent(v)+'/64';icon.replaceChildren(img);
    return icon;
  }
  const cancel=()=>{generation++;controller?.abort();controller=null;clearTimeout(timer);timer=null;busy=false;$('search').disabled=false;};
  function updateLiveButton(){
    const b=$('live'),selected=Boolean($('player_id').value);
    const label=live?(liveTarget?'Stop Player Feed':'Stop Live Feed'):(selected?'Watch Player Live':'Start Live Feed');
    b.setAttribute('aria-pressed',String(live));
    b.title=live?(liveTarget?'Stop watching '+liveTarget.name:'Stop the live feed'):'Select a player to watch only that player, or leave Player set to Any for all activity.';
    if(b.dataset.label!==label){b.dataset.label=label;b.replaceChildren(node('span','ledger-live-dot'),document.createTextNode(' '+label));}
  }
  function stopLive() {live=false;liveTarget=null;clearTimeout(timer);timer=null;updateLiveButton();}
  function hideDetail(){detailRequest++;detailController?.abort();if($('detail').open)$('detail').close();$('detail-body').replaceChildren();}
  function clearData(){
    lookup.clear();meta=null;rows=[];pages=[];query=null;cursor=null;currentBefore=null;more=false;partial=false;forceMeta=false;hasSearched=false;
    hideDetail();for(const key of Object.keys(fields)){if(combos.has(key))combos.get(key).populate([]);else {$(key).replaceChildren();option($(key),'','Any');}}
    rowNodes.clear();renderedRows=null;render();stopLive();
  }
  async function get(path,signal){
    const res=await fetch(api+path,{credentials:'include',cache:'no-store',signal,redirect:'error'});
    let data;try{data=await res.json();}catch{throw Error('Ledger service unavailable.');}
    if(!res.ok){if(res.status===401||res.status===403)clearData();throw Error(data.error||'Ledger request failed.');}
    return data;
  }
  function option(select,value,label){const o=node('option','',label);o.value=value;select.append(o);}
  function nameFor(field,name){return field==='player_id'?String(name):field==='world_id'?dim(name):field==='action_id'?actionLabel(name):field==='source_id'?sourceLabel(name):format(name);}
  function setupCombo(field) {
    const select=$(field),label=select.parentElement,container=node('div','ledger-combo');
    const input=node('input');input.type='text';input.placeholder='Any · type to search';input.id='ledger-type-'+field;input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');input.autocomplete='off';
    input.setAttribute('aria-label',label.firstChild.textContent.trim());
    const dropdown=node('div','ledger-suggestions');dropdown.id='ledger-options-'+field;dropdown.setAttribute('role','listbox');dropdown.hidden=true;input.setAttribute('aria-controls',dropdown.id);
    const toggle=node('button','ledger-combo-toggle','▾');toggle.type='button';toggle.title='Show choices';toggle.setAttribute('aria-label','Show choices');toggle.tabIndex=-1;
    select.hidden=true;container.append(input,toggle,dropdown);label.append(container);
    let entries=[],shown=[],highlight=-1;
    function close(){dropdown.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');highlight=-1;}
    function setHighlight(i){highlight=i;const options=dropdown.querySelectorAll('[role=option]');options.forEach((e,j)=>e.setAttribute('aria-selected',String(i===j)));if(i>=0&&options[i]){input.setAttribute('aria-activedescendant',options[i].id);options[i].scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');}
    function selectEntry(entry){select.replaceChildren();option(select,'','Any');if(entry)option(select,String(entry.id),nameFor(field,entry.name));select.value=entry?String(entry.id):'';input.value=entry?nameFor(field,entry.name):'';input.setAttribute('aria-invalid','false');close();if(field==='player_id')updateLiveButton();}
    function find(value){const term=normalized(value);return entries.find(e=>normalized(e.name)===term||normalized(nameFor(field,e.name))===term);}
    function open(showAll=false) {
      const term=showAll?'':normalized(input.value);
      // Prefix matches first; only a small window of suggestions is rendered.
      let filtered=term?entries.filter(e=>normalized(e.name).includes(term)):entries;
      if(term)filtered=filtered.slice().sort((a,b)=>Number(normalized(b.name).startsWith(term))-Number(normalized(a.name).startsWith(term)));
      shown=[null,...filtered.slice(0,45)];dropdown.replaceChildren();highlight=-1;
      shown.forEach((e,i)=>{const opt=node('div','ledger-choice');opt.id=dropdown.id+'-'+i;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');
        if(e)opt.append(field==='player_id'?playerIcon(e.name):objectIcon(e.name));
        opt.append(node('span','ledger-choice-name',e?nameFor(field,e.name):'Any'));
        opt.addEventListener('pointerdown',event=>event.preventDefault());
        opt.addEventListener('click',()=>selectEntry(e));dropdown.append(opt);
      });
      if(filtered.length>45)dropdown.append(node('div','ledger-suggest-note','Type to narrow '+filtered.length.toLocaleString()+' choices.'));
      else if(!filtered.length)dropdown.append(node('div','ledger-suggest-note','No matching choices.'));
      dropdown.hidden=false;input.setAttribute('aria-expanded','true');
    }
    input.addEventListener('input',()=>{select.value='';input.setAttribute('aria-invalid','false');if(field==='player_id')updateLiveButton();open();});
    input.addEventListener('focus',()=>open(!input.value));
    input.addEventListener('blur',()=>{setTimeout(()=>{if(!container.contains(document.activeElement))close();},100);});
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'){close();return;}
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(dropdown.hidden)open();setHighlight(event.key==='ArrowDown'?Math.min(shown.length-1,highlight+1):Math.max(0,highlight-1));}
      else if(event.key==='Enter'&&!dropdown.hidden&&highlight>=0){event.preventDefault();selectEntry(shown[highlight]);}
      else if(event.key==='Enter'&&!dropdown.hidden&&input.value.trim()){const exact=find(input.value);if(exact){event.preventDefault();selectEntry(exact);}}
    });
    toggle.addEventListener('pointerdown',e=>e.preventDefault());
    toggle.onclick=()=>{if(dropdown.hidden){input.focus();open(true);}else close();};
    document.addEventListener('pointerdown',e=>{if(!container.contains(e.target))close();});
    combos.set(field,{
      populate(data){const saved=select.value,typed=input.value;entries=data;select.replaceChildren();option(select,'','Any');const chosen=entries.find(e=>String(e.id)===saved);if(chosen)selectEntry(chosen);else {select.value='';input.value=data.length?typed:'';close();}},
      choose(id){const found=entries.find(e=>String(e.id)===String(id));selectEntry(found||null);return Boolean(found);},
      value(){if(!input.value.trim()){select.value='';return '';}if(select.value)return select.value;const found=find(input.value);if(!found){input.setAttribute('aria-invalid','true');throw Error('Choose a matching '+(field==='player_id'?'player':'object')+' from the list.');}selectEntry(found);return select.value;}
    });
  }
  ['player_id','object_id','old_object_id'].forEach(setupCombo);
  function fill(data) {
    for(const [field,key] of Object.entries(fields)){
      const entries=data[key]||[];
      const exact=new Map(), normal=new Map();for(const e of entries){exact.set(String(e.name),e.id);if(!normal.has(normalized(e.name)))normal.set(normalized(e.name),e.id);}lookup.set(field,{exact,normal});
      if(combos.has(field)){combos.get(field).populate(entries);continue;}
      const select=$(field),saved=select.value;select.replaceChildren();option(select,'','Any');
      for(const entry of entries)option(select,String(entry.id),nameFor(field,entry.name));
      select.value=saved;if(select.selectedIndex<0)select.selectedIndex=0;
    }
  }
  function idFor(field,value) {
    const cache=lookup.get(field);return cache?.exact.get(String(value))??cache?.normal.get(normalized(value));
  }
  function setField(field,id) {if(id===undefined||id===null)return false;if(combos.has(field))return combos.get(field).choose(id);$(field).value=String(id);return $(field).value!=='';}
  function resetFilters() {
    for(const field of Object.keys(fields)){if(combos.has(field))combos.get(field).choose('');else $(field).value='';}
    $('range').value='24';$('custom').hidden=true;$('rolled_back').value='';
    for(const k of ['x','y','z','since','until'])$(k).value='';
    $('radius').value='5';$('location').open=false;updateLocationSummary();
  }
  function quickFilter(field,value) {
    if(!active()||busy)return;
    const id=field==='player_id'&&typeof value==='number'?value:idFor(field,value);
    if(id===undefined)return;
    hideDetail();if(live)resetFilters();if(setField(field,id))search();
  }
  function quickLocation(row) {
    if(!active()||busy)return;
    const world=idFor('world_id',row.world);if(world===undefined)return;
    hideDetail();if(live)resetFilters();setField('world_id',world);
    ['x','y','z'].forEach(k=>$(k).value=row[k]);$('radius').value='5';$('location').open=true;updateLocationSummary();search();
  }
  function updateLocationSummary(){const values=['x','y','z'].map(k=>$(k).value);$('location-summary').textContent=values.every(v=>v!=='')?values.join(', ')+' · '+($('radius').value||'0')+' blocks':'';}
  function objectNode(v,field='object_id',clickable=true) {
    const name=v?format(v):'Unknown';
    const canFilter=clickable&&!isAir(v)&&idFor(field,v)!==undefined;
    const el=node(canFilter?'button':'span',canFilter?'ledger-quick ledger-object':'ledger-object');
    if(canFilter){el.type='button';el.title='Search '+name+' in '+(field==='old_object_id'?'Previous Object':'Object');el.onclick=()=>quickFilter(field,v);}
    el.append(objectIcon(v),node('span','ledger-object-name',name));
    return el;
  }
  function rowObject(row,clickable=true) {
    const box=node('div','ledger-change'),old=row.old_object,obj=row.object;
    if(row.action==='block-break'&&!isAir(old)){box.append(objectNode(old,'old_object_id',clickable));if(!isAir(obj)&&obj!==old)box.append(node('span','ledger-arrow','→'),objectNode(obj,'object_id',clickable));}
    else if(row.action==='block-change'&&!isAir(old)&&old!==obj){box.append(objectNode(old,'old_object_id',clickable),node('span','ledger-arrow','→'),objectNode(obj,'object_id',clickable));}
    else {box.append(objectNode(obj,'object_id',clickable));if(!isAir(old)&&old!==obj){const previous=node('span','ledger-sub','Previously: '+format(old));previous.title=old;box.append(previous);}}
    return box;
  }
  function actionNode(action){const e=node('span','ledger-action',actionLabel(action));e.dataset.tone=tone(action);e.title=action||'';return e;}
  function playerNode(row,clickable=true){
    const el=node('div','ledger-player');
    if(row.player){
      const nameBox=node('div'),btn=node(clickable?'button':'span',clickable?'ledger-player-name ledger-quick':'ledger-player-name',row.player);
      if(clickable){btn.type='button';btn.title='Search actions by '+row.player;btn.onclick=()=>quickFilter('player_id',row.player_id??row.player);}
      el.append(playerIcon(row.player));nameBox.append(btn);
      if(row.source&&row.source!=='player')nameBox.append(node('span','ledger-sub',sourceLabel(row.source)));el.append(nameBox);
    } else {
      const box=node('div'),label=sourceLabel(row.source),canFilter=clickable&&idFor('source_id',row.source)!==undefined;
      const name=node(canFilter?'button':'span',canFilter?'ledger-player-name ledger-quick':'ledger-player-name',label);
      if(canFilter){name.type='button';name.title='Search actions from '+label;name.onclick=()=>quickFilter('source_id',row.source);}
      box.append(name,node('span','ledger-sub','No Player'));el.append(sourceIcon(row.source),box);
    }
    return el;
  }
  function renderRow(row) {
    const tr=node('tr');const make=()=>{const td=node('td');tr.append(td);return td;};
    const w=when(row.time),time=make();time.title=w.utc;time.append(node('span','ledger-time-main',w.time),node('span','ledger-sub',w.date));
    make().append(playerNode(row));make().append(actionNode(row.action));
    const object=make();object.append(rowObject(row));
    const loc=make(),lc=node('button','ledger-quick ledger-coordinates',locationText(row));lc.type='button';lc.title='Search within 5 blocks of this location';lc.onclick=()=>quickLocation(row);loc.append(lc,node('span','ledger-sub',dim(row.world)));
    const td=make(),b=node('button','ledger-record','#'+row.id);b.type='button';b.title='Open record details';b.onclick=()=>showDetail(row.id);
    td.append(b);if(row.rolled_back)td.append(node('span','ledger-rolled','Rolled Back'));
    return tr;
  }
  function render(){
    if(rows!==renderedRows||icons!==renderedIcons){
      const next=new Map(),elements=[];
      for(const row of rows){const cached=rowNodes.get(row.id);const el=cached&&cached.row===row?cached.el:renderRow(row);next.set(row.id,{row,el});elements.push(el);}
      $('body').replaceChildren(...elements);rowNodes.clear();for(const [k,v] of next)rowNodes.set(k,v);renderedRows=rows;renderedIcons=icons;
    }
    $('prev').disabled=live||pages.length===0||busy;$('next').disabled=live||!more||busy;
    $('limit').disabled=live||busy;updateLiveButton();
    $('reset').disabled=busy;$('refresh').disabled=busy;$('live').disabled=busy&&!live;
    $('next').textContent=partial?'Continue Search':'Next';
    $('next').title=partial?'Continue checking older records':'Next page';
    $('empty').hidden=!hasSearched||busy||rows.length>0;
    $('empty').textContent=partial?'No matches in this search batch. Continue Search to check older records.':'No matching records. Try adjusting the search filters.';
    $('count').textContent=rows.length.toLocaleString()+(rows.length===1?' record':' records')+(live?(liveTarget?' · Watching '+liveTarget.name:' · Live activity'):' · Page '+(pages.length+1))+(more&&!live?(partial?' · More history to check':' · More results available'):'');
  }
  async function run(work){
    cancel();const seq=generation,c=new AbortController();controller=c;busy=true;$('search').disabled=true;render();
    try{await work(c.signal,()=>seq===generation&&active());}
    catch(err){if(seq===generation&&err.name!=='AbortError'){stopLive();status(err.message||'Request failed.','error');}}
    finally{if(seq===generation){busy=false;controller=null;$('search').disabled=false;render();}}
  }
  async function ensureMeta(signal,valid){
    if(!meta){const data=await get('/meta'+(forceMeta&&apiVersion>=2?'?refresh=1':''),signal);if(!valid())return false;forceMeta=false;apiVersion=data.api_version||1;meta=data;fill(data);rowNodes.clear();renderedRows=null;}
    return true;
  }
  function makeQuery(){
    const p=new URLSearchParams({limit:$('limit').value||'50'});
    for(const field of Object.keys(fields)){const value=combos.has(field)?combos.get(field).value():$(field).value;if(value)p.set(field,value);}
    const range=$('range').value;
    if(range==='custom'){
      const since=$('since').value,until=$('until').value;
      if(!since)throw Error('Enter a start date.');
      // datetime-local contains the viewer's local time; convert it to UTC for the Ledger API.
      const start=new Date(since);if(!Number.isFinite(+start))throw Error('Invalid start date.');
      p.set('since',start.toISOString());
      if(until){const end=new Date(until);if(!Number.isFinite(+end)||end<=start)throw Error('End must be after start.');p.set('until',end.toISOString());}
    }else if(range==='all')p.set('since','1970-01-01T00:00:00Z');
    else p.set('since',new Date(Date.now()-Number(range)*3600000).toISOString());
    if($('rolled_back').value!=='')p.set('rolled_back',$('rolled_back').value);
    const loc=['x','y','z'].map(k=>$(k).value);
    if(loc.some(Boolean)){
      if(!loc.every(v=>/^-?\d+$/.test(v))||!p.has('world_id'))throw Error('Enter X, Y, Z and select a dimension.');
      const radius=$('radius').value||'0';if(!/^\d+$/.test(radius)||+radius>100)throw Error('Radius must be between 0 and 100.');
      ['x','y','z'].forEach((k,i)=>p.set(k,loc[i]));p.set('radius',radius);
    }
    return p;
  }
  function search(nextPage=false,previous=false){
    if(busy)return;
    stopLive();hideDetail();loadIcons();
    run(async(signal,valid)=>{
      status('Searching…');
      if(!await ensureMeta(signal,valid))return;
      const fresh=!nextPage&&!previous,q=fresh?makeQuery():new URLSearchParams(query);
      const before=nextPage?cursor:previous?pages[pages.length-1]:null;
      if(before!==null)q.set('before',before);
      const data=await get('/search?'+q,signal);if(!valid())return;
      if(fresh){query=new URLSearchParams(q);query.delete('before');pages=[];}else if(nextPage)pages.push(currentBefore);else if(previous)pages.pop();
      currentBefore=before;rows=data.rows;cursor=data.cursor;more=data.more;partial=Boolean(data.partial);hasSearched=true;
      status(partial?'Search paused at its safety limit. Continue Search to check older records.':rows.length?'Search complete.':'No matching records.');render();$('scroll').scrollTop=0;
    });
  }
  function schedule(delay=5000){clearTimeout(timer);if(live&&active())timer=setTimeout(tick,delay);}
  function tick(){
    if(!live||!active())return;if(busy){schedule();return;}
    run(async(signal,valid)=>{
      const params=new URLSearchParams({after:String(last),limit:'100'});
      if(liveTarget)params.set('player_id',liveTarget.id);
      const data=await get('/live?'+params,signal);if(!valid()||!live)return;
      last=data.cursor;if(data.rows.length){rows=[...data.rows].reverse().concat(rows).slice(0,100);liveEmpty=0;}else liveEmpty=Math.min(liveEmpty+1,4);
      const target=liveTarget?'Watching '+liveTarget.name:'All actions';
      status('Live · '+target+' · '+(data.more?'Catching up…':data.rows.length?new Date().toLocaleTimeString():'No new activity · '+new Date().toLocaleTimeString()),'live');
      render();schedule(data.more?2000:liveTarget?Math.min(10000,3000+liveEmpty*2000):Math.min(15000,5000+liveEmpty*2500));
    });
  }
  function startLive(){
    if(busy)return;
    stopLive();liveEmpty=0;hideDetail();loadIcons();
    run(async(signal,valid)=>{
      status('Starting live feed…');
      if(!await ensureMeta(signal,valid))return;
      const player=combos.get('player_id').value();
      const selected=player?meta.players.find(p=>String(p.id)===player):null;
      const h=await get('/health',signal);if(!valid())return;
      if(player&&Number(h.api_version||0)<3)throw Error('Player live feeds require Ledger API v3. Update the API, then retry.');
      const params=new URLSearchParams({limit:'50'});if(player)params.set('player_id',player);
      const data=await get('/search?'+params,signal);if(!valid())return;
      liveTarget=player?{id:player,name:selected?.name||'Selected Player'}:null;
      last=Math.max(h.latest_id,data.rows[0]?.id||0);rows=data.rows;more=false;partial=false;pages=[];query=null;live=true;hasSearched=true;
      status(liveTarget?'Live · Watching '+liveTarget.name+' (other filters do not apply)':'Live · All actions (filters do not apply)','live');
      render();$('scroll').scrollTop=0;schedule(liveTarget?3000:5000);
    });
  }
  let detailRequest=0,detailController=null;
  async function copyText(value,button){try{await navigator.clipboard.writeText(value);const old=button.textContent;button.textContent='Copied';setTimeout(()=>{if(button.isConnected)button.textContent=old;},1500);}catch{const field=node('textarea');field.value=value;button.after(field);field.select();}}
  function detailCard(grid,label,content){const c=node('div','ledger-detail-card');c.append(node('h4','',label));if(typeof content==='string')c.append(node('p','',content));else c.append(content);grid.append(c);}
  function detailButton(label,callback){const b=node('button','',label);b.type='button';b.onclick=()=>callback(b);return b;}
  async function showDetail(id) {
    detailController?.abort();const c=new AbortController();detailController=c;
    const mine=++detailRequest;
    $('detail-heading').textContent='Record #'+id;$('detail-subheading').textContent='';$('detail-body').textContent='Loading…';
    if(!$('detail').open)$('detail').showModal();
    try {
      const data=await get('/action/'+id,c.signal);if(mine!==detailRequest||!active()||!$('detail').open)return;
      const r=data.record||rows.find(row=>row.id===id),content=$('detail-body');content.replaceChildren();
      if(r){
        const w=when(r.time);$('detail-subheading').textContent=w.date+' · '+w.time+' (Local Time)';
        const grid=node('div','ledger-detail-grid');
        detailCard(grid,'Player / Source',playerNode(r,false));detailCard(grid,'Action',actionNode(r.action));
        detailCard(grid,'Object',objectNode(r.object,'object_id',false));detailCard(grid,'Previous Object',objectNode(r.old_object,'old_object_id',false));
        detailCard(grid,'Location',dim(r.world)+' · '+locationText(r));detailCard(grid,'Rollback Status',r.rolled_back?'Rolled Back':'Not Rolled Back');
        detailCard(grid,'Exact UTC Time',w.utc);detailCard(grid,'Source',sourceLabel(r.source));
        content.append(grid);
        const buttons=node('div','ledger-actions');
        buttons.append(detailButton('Search This Location',()=>quickLocation(r)),detailButton('Copy Coordinates',b=>copyText(locationText(r),b)));
        if(/^minecraft:[a-z0-9_]+$/.test(r.world||'')&&[r.x,r.y,r.z].every(Number.isInteger))
          buttons.append(detailButton('Copy Teleport Command',b=>copyText('/execute in '+r.world+' run tp @s '+[r.x,r.y,r.z].join(' '),b)));
        if(r.player_id!=null){
          buttons.append(detailButton('Search This Player',()=>quickFilter('player_id',r.player_id)));
          buttons.append(detailButton('Watch Player Live',()=>{if(!busy&&setField('player_id',r.player_id))startLive();}));
        }
        content.append(buttons);
      }
      let count=0;
      for(const [label,value] of Object.entries(data.detail||{})){
        if(value===null||value===''||label==='truncated')continue;
        content.append(node('h4','',format(label)),node('pre','',typeof value==='object'?JSON.stringify(value,null,2):String(value)));count++;
      }
      if(data.detail?.truncated)content.append(node('p','ledger-note','Extra data was truncated.'));
      if(!count)content.append(node('p','ledger-note','No additional data for this record.'));
    }catch(e){if(mine===detailRequest&&e.name!=='AbortError')$('detail-body').textContent=e.message;}
    finally{if(detailController===c)detailController=null;}
  }
  $('form').addEventListener('submit',e=>{e.preventDefault();search();});
  $('prev').onclick=()=>search(false,true);$('next').onclick=()=>search(true,false);
  $('limit').onchange=()=>search();
  $('range').onchange=()=>{$('custom').hidden=$('range').value!=='custom';};
  for(const k of ['x','y','z','radius'])$(k).addEventListener('input',updateLocationSummary);
  $('close').onclick=hideDetail;
  $('detail').addEventListener('close',()=>{if(!$('detail').open){detailRequest++;detailController?.abort();$('detail-body').replaceChildren();}});
  $('live').onclick=()=>{if(live){stopLive();cancel();status('Live feed paused.');render();}else startLive();};
  $('reset').onclick=()=>{if(busy)return;resetFilters();search();};
  $('refresh').onclick=()=>{if(busy)return;forceMeta=true;meta=null;search();};
  button.onclick=()=>{
    if(main.hidden)return;
    for(const p of main.querySelectorAll('[data-staff-view]'))p.hidden=p!==panel;
    for(const b of main.querySelectorAll('.staff-view-nav button[id]'))b.setAttribute('aria-pressed',String(b===button));
    loadIcons();if(!meta&&!busy)search();
  };
  function visibility(){if(!active()){if(live)status('Live feed paused.');cancel();stopLive();hideDetail();if(main.hidden)clearData();render();}}
  document.addEventListener('visibilitychange',visibility);
  const observer=new MutationObserver(visibility);observer.observe(main,{attributes:true,attributeFilter:['hidden']});observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
})();
