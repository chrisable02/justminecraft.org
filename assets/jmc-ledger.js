(() => {
  'use strict';
  const main = document.getElementById('staffMain');
  const panel = document.getElementById('staffLedgerPanel');
  const button = document.getElementById('staffLedgerBtn');
  if (!main || !panel || !button) return;
  const $ = id => document.getElementById('ledger-' + id);
  const fields = {player_id:'players',action_id:'actions',object_id:'objects',old_object_id:'objects',source_id:'sources',world_id:'worlds'};
  const api = 'https://auth.justminecraft.org/staff/ledger';
  const format = v => String(v ?? '').replace(/^minecraft:/,'').replace(/_/g,' ');
  const active = () => !main.hidden && !panel.hidden && !document.hidden;
  const status = message => { $('status').textContent = message; };
  let meta = null, rows = [], pages = [], query = null, cursor = null, currentBefore = null, more = false;
  let controller = null, generation = 0, live = false, timer = null, busy = false, last = 0;
  const cancel = () => { generation++; controller?.abort(); controller = null; clearTimeout(timer); timer = null; busy = false; $('search').disabled = false; };
  function stopLive() {
    live = false; clearTimeout(timer); timer = null;
    $('live').setAttribute('aria-pressed','false'); $('live').textContent = 'Start Live Feed';
  }
  async function get(path, signal) {
    const res = await fetch(api + path, { credentials:'include',cache:'no-store',signal,redirect:'error' });
    let data;
    try { data = await res.json(); } catch { throw Error('Ledger service unavailable.'); }
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        meta = null; rows = []; pages = []; query = null; cursor = null; more = false;
        $('detail').hidden = true; $('detail-body').replaceChildren(); render(); stopLive();
      }
      throw Error(data.error || 'Ledger request failed.');
    }
    return data;
  }
  function option(select,value,label) { const o = document.createElement('option'); o.value=value; o.textContent=label; select.append(o); }
  function fill(data) {
    for (const [field,key] of Object.entries(fields)) {
      const select = $(field), saved = select.value;
      select.replaceChildren(); option(select,'','Any');
      for (const entry of data[key] || []) option(select,String(entry.id),entry.name);
      select.value = saved;
      if (select.selectedIndex < 0) select.selectedIndex = 0;
    }
  }
  function render() {
    const body = $('body'); body.replaceChildren();
    for (const row of rows) {
      const tr = document.createElement('tr');
      const b = document.createElement('button'); b.type='button'; b.textContent = '#' + row.id; b.className='ledger-record'; b.addEventListener('click',()=>showDetail(row.id));
      const td = document.createElement('td'); td.append(b); tr.append(td);
      const values = [row.time+' UTC',row.player || '(No player)',format(row.action),format(row.object),format(row.old_object),format(row.source),format(row.world),[row.x,row.y,row.z].join(', '),row.rolled_back?'Yes':'No'];
      values.forEach(v => { const cell = document.createElement('td'); cell.textContent = v; tr.append(cell); });
      body.append(tr);
    }
    $('prev').disabled = live || pages.length === 0 || busy;
    $('next').disabled = live || !more || busy;
    $('count').textContent = rows.length + (rows.length===1?' record':' records') + (live?' · Latest activity':' · Page '+(pages.length+1));
  }
  async function run(work) {
    cancel(); const seq = generation; const c = new AbortController(); controller = c; busy = true; $('search').disabled = true; render();
    try { await work(c.signal,()=>seq===generation && active()); }
    catch (err) { if (seq===generation && err.name!=='AbortError') { stopLive(); status(err.message || 'Request failed.'); } }
    finally { if (seq===generation) { busy=false; controller=null; $('search').disabled=false; render(); } }
  }
  async function ensureMeta(signal, valid) { if (!meta) { const data = await get('/meta',signal); if (!valid()) return false; meta=data; fill(data); } return true; }
  function makeQuery() {
    const p = new URLSearchParams({limit:'50'});
    for (const field of Object.keys(fields)) if ($(field).value) p.set(field,$(field).value);
    const range = $('range').value;
    if (range === 'custom') {
      const since=$('since').value, until=$('until').value;
      if (!since) throw Error('Enter a start date.');
      const start = new Date(since+'Z'); if (!Number.isFinite(+start)) throw Error('Invalid start date.');
      p.set('since',start.toISOString());
      if (until) { const end = new Date(until+'Z'); if (!Number.isFinite(+end)||end<=start) throw Error('End must be after start.'); p.set('until',end.toISOString()); }
    } else if (range==='all') p.set('since','1970-01-01T00:00:00Z');
    else p.set('since',new Date(Date.now()-Number(range)*3600000).toISOString());
    if ($('rolled_back').value!=='') p.set('rolled_back',$('rolled_back').value);
    const loc=['x','y','z'].map(k=>$(k).value);
    if (loc.some(Boolean)) {
      if (!loc.every(v=>/^-?\d+$/.test(v)) || !p.has('world_id')) throw Error('Enter X, Y, Z and select a dimension.');
      const radius=$('radius').value || '0';
      if (!/^\d+$/.test(radius)||+radius>100) throw Error('Radius must be between 0 and 100.');
      ['x','y','z'].forEach((k,i)=>p.set(k,loc[i])); p.set('radius',radius);
    }
    return p;
  }
  function search(nextPage=false,previous=false) {
    stopLive(); $('detail').hidden=true;
    run(async(signal,valid)=>{
      status('Searching…');
      if (!await ensureMeta(signal,valid)) return;
      const fresh = !nextPage && !previous;
      const q = fresh?makeQuery():new URLSearchParams(query);
      const before = nextPage?cursor:previous?pages[pages.length-1]:null;
      if (before!==null) q.set('before',before);
      const data = await get('/search?'+q,signal);
      if (!valid()) return;
      if(fresh){query=new URLSearchParams(q);query.delete('before');pages=[];} else if(nextPage)pages.push(currentBefore); else if(previous)pages.pop();
      currentBefore=before;
      rows=data.rows;cursor=data.cursor;more=data.more;
      status(rows.length?'Search complete.':'No matching records. Try expanding the filters.'); render();
    });
  }
  function schedule(delay=5000) {
    clearTimeout(timer);
    if (live && active()) timer=setTimeout(tick,delay);
  }
  function tick() {
    if(!live||!active())return;
    if(busy){schedule();return;}
    run(async(signal,valid)=>{
      const data=await get('/live?after='+last+'&limit=100',signal);
      if(!valid()||!live)return;
      last=data.cursor;
      rows=[...data.rows].reverse().concat(rows).slice(0,100);
      status(data.more?'Live · Catching up…':'Live · Updated '+new Date().toLocaleTimeString());
      render();schedule(data.more?1500:5000);
    });
  }
  function startLive() {
    stopLive(); $('detail').hidden=true;
    run(async(signal,valid)=>{
      status('Starting live feed…');
      if(!await ensureMeta(signal,valid))return;
      const h=await get('/health',signal);
      const data=await get('/search?limit=50',signal);
      if(!valid())return;
      last=Math.max(h.latest_id,data.rows[0]?.id||0);
      rows=data.rows;more=false;pages=[];query=null;live=true;
      $('live').setAttribute('aria-pressed','true');$('live').textContent='Stop Live Feed';
      status('Live · All actions (filters do not apply)');render();schedule();
    });
  }
  let detailRequest=0;
  async function showDetail(id) {
    const mine=++detailRequest;
    $('detail').hidden=false; $('detail-heading').textContent='Record #'+id; $('detail-body').textContent='Loading…';
    try {
      const data=await get('/action/'+id);
      if(mine!==detailRequest||!active()||$('detail').hidden)return;
      const content=$('detail-body');content.replaceChildren();
      for(const [label,value] of Object.entries(data.detail)) {
        if(value===null||value===''||label==='truncated')continue;
        const title=document.createElement('h4');title.textContent=format(label);const pre=document.createElement('pre');pre.textContent=String(value);content.append(title,pre);
      }
      if(data.detail.truncated) { const msg=document.createElement('p');msg.textContent='Extra data was truncated.';content.append(msg); }
      if(!content.childNodes.length)content.textContent='No additional data.';
    } catch(e) { if(mine===detailRequest)$('detail-body').textContent=e.message; }
  }
  $('form').addEventListener('submit',e=>{e.preventDefault();search();});
  $('prev').onclick=()=>search(false,true);$('next').onclick=()=>search(true,false);
  $('range').onchange=()=>{$('custom').hidden=$('range').value!=='custom';};
  $('close').onclick=()=>{detailRequest++;$('detail').hidden=true;};
  $('live').onclick=()=>{if(live){stopLive();cancel();status('Live feed paused.');render();}else startLive();};
  $('refresh').onclick=()=>{meta=null;search();};
  button.onclick=()=>{
    if(main.hidden)return;
    for(const p of main.querySelectorAll('[data-staff-view]'))p.hidden=p!==panel;
    for(const b of main.querySelectorAll('.staff-view-nav button[id]'))b.setAttribute('aria-pressed',String(b===button));
    if(!meta&&!busy)search();
  };
  function visibility(){if(!active()){cancel();stopLive();detailRequest++;$('detail').hidden=true;if(main.hidden){rows=[];meta=null;pages=[];query=null;cursor=null;more=false;$('detail-body').replaceChildren();for(const key of Object.keys(fields)){ $(key).replaceChildren();option($(key),'','Any'); }}render();} }
  document.addEventListener('visibilitychange',visibility);
  const observer=new MutationObserver(visibility);
  observer.observe(main,{attributes:true,attributeFilter:['hidden']});observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
})();
