const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

// Execute the actual scoring and metadata code, without starting the site's DOM UI.
const source = fs.readFileSync(path.join(__dirname, '../assets/jmc-stats.js'), 'utf8');
const prefix = source.slice(0, source.indexOf('const poseNames='));
const suffix = `const normUUID=u=>String(u).replace(/-/g,"").toLowerCase();
globalThis.api={jmcAdvancements,eligibleAdvancement,eligibleAdvancements,advName,advMeta,advGroup,firstRecords,overallScores,
 load(list,data){players=list.map(p=>({...p,advancements:eligibleAdvancements(p.advancements)}));firstsData=data;return overallScores(players).scores},
 rows(data){return firstRecords(data)}};})();`;
const calls=[];
const ctx=vm.createContext({document:{addEventListener(){}},fetch(url){calls.push(url);return Promise.resolve({ok:true,json:async()=>({})})}});
vm.runInContext(prefix+suffix,ctx);
const api=ctx.api;
const A='jmc_mp:a_token_of_friendship', C='jmc_mp:cake_committee', H='jmc_mp:bedtime_story',
    R='jmc_mp:coop', T='jmc_mp:event/cake_use', V='minecraft:story/mine_diamond';
const early='2026-12-19 12:00:00 -0500', late='2026-12-19 12:00:01 -0500';
const p=(name,uuid,advancements={},stats={})=>({name,uuid,advancements,stats});
const criteria=(date=early)=>({grant:date});
const row=(advancement,uuid,name,completed='2026-12-19T17:00:00Z')=>({advancement,uuid,name,completed});
const byName=(scores,name)=>scores.find(s=>s.p.name===name);
test('metadata includes all 50 genuine challenges with icons and both groups; excludes roots and trackers',async()=>{
  assert.equal(Object.keys(api.jmcAdvancements).length,50);
  assert.equal(Object.values(api.jmcAdvancements).filter(a=>a.group==='coop').length,36);
  assert.equal(Object.values(api.jmcAdvancements).filter(a=>a.group==='pvp').length,14);
  for(const [id,m] of Object.entries(api.jmcAdvancements)){
    assert.ok(api.eligibleAdvancement(id));assert.ok(m.name);assert.ok(m.icon);assert.ok(['coop','pvp'].includes(m.group));
    assert.equal((await api.advMeta(id)).icon,m.icon);
  }
  assert.equal(api.advName(H),'Bedtime Story');
  assert.equal(api.advGroup(C),'coop');
  assert.equal(api.advName('jmc_mp:look_at_me'),'Look at Me!');
  for(const id of [R,'jmc_mp:pvp',T,'jmc_mp:unknown','minecraft:recipes/foo'])assert.equal(api.eligibleAdvancement(id),false);
  assert.equal(calls.length,1,'no external metadata fetches for JMC advancements');
});
test('first completion awards 10 points once, excludes internal data from totals, and handles nested completion timestamps',()=>{
  const scores=api.load([p('Alice','a',{[A]:{done:true,criteria:{a:early,b:late}},[R]:criteria(),[T]:criteria(),[C]:{done:false,criteria:criteria()}}),p('Bob','b',{[A]:criteria()})],{});
  assert.equal(byName(scores,'Alice').points,0);
  assert.equal(byName(scores,'Bob').points,10);
  assert.deepEqual(Object.keys(byName(scores,'Alice').p.advancements),[A]);
});
test('simultaneous JMC first achievers both earn 10 points; later players and duplicate API rows do not',()=>{
  const data={firsts:[row(C,'a','Alice'),row(C,'a','Alice'),row(T,'c','Charlie'),row(R,'c','Charlie')]};
  const scores=api.load([p('Alice','a',{[C]:criteria()}),p('Bob','b',{[C]:criteria()}),p('Charlie','c',{[C]:criteria(late)})],data);
  assert.equal(byName(scores,'Alice').points,10);
  assert.equal(byName(scores,'Bob').points,10);
  assert.equal(byName(scores,'Charlie').points,0);
  assert.equal(api.rows(data).length,2);
});
test('JMC challenge records are derived from player data even if the API only lists vanilla firsts',()=>{
  const data={firsts:[row(V,'a','Alice')]};
  const scores=api.load([p('Alice','a',{[V]:criteria(),[H]:criteria()}),p('Bob','b',{[V]:criteria(),[C]:criteria()})],data);
  assert.equal(byName(scores,'Alice').points,20);
  assert.equal(byName(scores,'Bob').points,10);
});
test('vanilla firsts still use one winner, retain authoritative records and existing statistic scores',()=>{
  const statsA={'minecraft:custom':{'minecraft:jump':20}};
  const statsB={'minecraft:custom':{'minecraft:jump':10}};
  let scores=api.load([p('Alice','a',{[V]:criteria()},statsA),p('Bob','b',{[V]:criteria()},statsB)],{});
  assert.equal(byName(scores,'Alice').points,25);assert.equal(byName(scores,'Bob').points,10);
  scores=api.load([p('Alice','a',{[V]:criteria()},statsA),p('Bob','b',{[V]:criteria()},statsB)],{firsts:[row(V,'b','Bob'),row(V,'b','Bob')]});
  assert.equal(byName(scores,'Alice').points,15);assert.equal(byName(scores,'Bob').points,20);
});
test('older persisted JMC records prevent later completions being credited',()=>{
  const data={firsts:[row(A,'a','Alice')]};
  const scores=api.load([p('Alice','a'),p('Bob','b',{[A]:criteria(late)})],data);
  assert.equal(byName(scores,'Alice').points,10);assert.equal(byName(scores,'Bob').points,0);
});

test('technical datapack entries and vanilla roots never earn first achiever points',()=>{
  const excluded=['minecraft:story/root','minecraft:husbandry/root','minecraft:adventure/root','minecraft:nether/root','minecraft:end/root','vanillatweaks:root','vanillatweaks:mini_blocks','fast_happy_ghasts:not_riding','minecraft:recipes/foo'];
  for(const id of excluded)assert.equal(api.eligibleAdvancement(id),false);
  const data={firsts:excluded.map(id=>row(id,'a','Alice')).concat(row(V,'a','Alice'))};
  const scores=api.load([p('Alice','a',Object.fromEntries([...excluded,V].map(id=>[id,criteria()])))],data);
  assert.equal(api.rows(data).length,1);
  assert.equal(byName(scores,'Alice').points,10);
  assert.deepEqual(Object.keys(byName(scores,'Alice').p.advancements),[V]);
});
