import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../backend/worker.mjs';
import {makeTestEnv} from './backend-env.mjs';
const BASE='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/';
const ORIGIN='https://justminecraft.org';
const user=(id,name,roles,active=true)=>({id,name,username:name,nickname:name,in_jmc_discord:active,roles:roles.map(name=>({name}))});
const members={
 a:user('111111111111111111','Alice',['Whitelisted']),
 b:user('222222222222222222','Bob',['Whitelisted']),
 c:user('333333333333333333','Cat',['Whitelisted']),
 admin:user('444444444444444444','Admin',['Admin']),
 mod:user('555555555555555555','Mod',['Moderator']),
 helper:user('666666666666666666','Helper',['Helper']),
 timeout:user('777777777777777777','Timeout',['Admin','Whitelisted','Timeout']),
 impostor:user('888888888888888888','Former',['Admin'],false),
 eventTeam:user('999999999999999999','EventStaff',['Whitelisted','Event Team']),
 noWhitelist:user('123456789012345678','Member',[]),
 outage:'outage'
};
function suite(){
 const fixture=makeTestEnv({...members});
 async function req(path,account,body,expected=200,headers={}){
  const init={headers:{Origin:ORIGIN,...(account?{Cookie:'jmc_session='+account}:{}),...headers}};
  if(body!==undefined){
   init.method='POST';
   init.body=body instanceof Uint8Array?body:JSON.stringify(body);
   if(!headers['Content-Type'])init.headers['Content-Type']='application/json';
  }
  const res=await worker.fetch(new Request(BASE+path,init),fixture.env);
  const data=await res.json();
  assert.equal(res.status,expected,JSON.stringify(data));
  return data;
 }
 const action=(account,body,code=200,staff=false)=>req('action'+(staff?'?staff=1':''),account,body,code);
 const state=(account,staff=false,code=200)=>req('state'+(staff?'?staff=1':''),account,undefined,code);
 async function upload(account){const u=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jM1sAAAAASUVORK5CYII=','base64'));return (await req('media',account,u,201,{'Content-Type':'image/png'})).url}
 async function entry(account,name,competitionId){const photo=await upload(account);return action(account,{action:'entry.save',competitionId,name,host:name,desc:'Build',photos:[photo]})}
 const attrs=(over={})=>({name:'Local test event',desc:'Test only',cat:['PvP'],start:Date.now()+600000,duration:30,server:'Survival',dim:'Any',coords:'0, 65, 0',cap:1,co:'Bob',rules:'',prize:'',photo:null,...over});
 const event=(account,over={},id)=>action(account,{action:'event.save',id,event:attrs(over)});
 const mode=(phase,base=Date.now()+100000,end=Date.now()+200000,account='admin')=>action(account,{action:'competition.settings',title:'Nether Hub',base,end,phase},200,true);
 return { ...fixture,req,action,state,upload,entry,event,attrs,mode};
}
test('default state contains real contest, historical top-three only; no sample events or results',async()=>{
 const s=suite(),d=await s.state(null);
 assert.equal(d.account,null);assert.deepEqual(d.events,[]);
 assert.equal(d.competition.title,'Nether Hub Design Contest'); assert.equal(d.competition.base,Date.parse('2027-01-09T17:00:00Z'));assert.equal(d.competition.end,Date.parse('2027-01-11T17:00:00Z'));
 assert.deepEqual(d.competition.entries,[]);assert.ok(!Object.hasOwn(d.competition,'points'));
 assert.deepEqual(d.archive[0].winners,['ScottRadish','Mr_Whalter','_Smooch_']);
 assert.ok(!Object.hasOwn(d.archive[0],'points'));
});
test('server-side role verification denies spoofing, outsider, timeout, outage; staff only correct roles',async()=>{
 const s=suite();
 for(const n of ['admin','mod','helper'])assert.equal((await s.state(n,true)).account.isStaff,true);
 for(const n of ['a','eventTeam','timeout','impostor','noWhitelist'])assert.equal((await s.state(n,true)).account.isStaff,false);
 for(const n of ['timeout','impostor','noWhitelist'])await s.action(n,{action:'event.save',event:s.attrs()},403);
 await s.action(null,{action:'event.save',event:s.attrs(),account:{isStaff:true}},401);
 await s.state('outage',false,503);
 await s.req('action','a',{action:'competition.settings',phase:'results'},403);
 await s.req('action','admin',{action:'competition.settings'},403,{Origin:'https://evil.example'});
 const res=await worker.fetch(new Request(BASE+'action',{method:'POST',headers:{Cookie:'jmc_session=admin','Content-Type':'application/json'},body:'{}'}),s.env);assert.equal(res.status,403);
});
test('R2 uploads, ownership, valid image fetch after reference, no unlinked media enumeration',async()=>{
 const s=suite();const url=await s.upload('a'),id=url.split('/').at(-1);
 assert.ok(s.images.has(id));
 assert.equal((await worker.fetch(new Request(url),s.env)).status,404);
 await s.action('b',{action:'entry.save',name:'Copied',host:'Bob',desc:'x',photos:[url]},403);
 const d=await s.action('a',{action:'entry.save',name:'Real test',host:'Alice',desc:'x',photos:[url]});
 assert.equal(d.competition.entries.length,1);
 const res=await worker.fetch(new Request(url),s.env);
 assert.equal(res.status,200);assert.equal(res.headers.get('Content-Type'),'image/png');assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff');
 await s.req('media','a',new Uint8Array([1,2,3]),400,{'Content-Type':'image/png'});
 await s.req('media','a',new Uint8Array([1,2,3]),400,{'Content-Type':'image/svg+xml'});
 await s.req('media','a',new Uint8Array(1000001),413,{'Content-Type':'image/png'});
});
test('submission deadline, one entry per account, ownership, withdrawal and staff edit',async()=>{
 const s=suite();
 const d=await s.entry('a','Alice');const id=d.competition.entries[0].id,photo=d.competition.entries[0].photos[0];
 await s.action('a',{action:'entry.save',name:'Second',host:'Alice',desc:'x',photos:[photo]},409);
 await s.action('b',{action:'entry.save',id,name:'Hijack',host:'Bob',desc:'x',photos:[photo]},403);
 await s.action('b',{action:'entry.withdraw',id},403);
 await s.action('a',{action:'entry.withdraw',id});
 assert.equal((await s.state()).competition.entries.length,0);
 const back=await s.action('a',{action:'entry.save',name:'Alice',host:'Alice',desc:'re-entry',photos:[photo]});assert.equal(back.competition.entries.length,1);
 await s.mode('open');
 await s.action('a',{action:'entry.save',id,name:'Changed',host:'Alice',desc:'x',photos:[photo]},409);
 const mod=await s.action('mod',{action:'entry.save',id,name:'Edited by staff',host:'Alice',desc:'fixed',photos:[photo]},200,true);assert.equal(mod.competition.entries[0].name,'Edited by staff');
 await s.action('timeout',{action:'entry.save',id,name:'X',host:'Alice',desc:'x',photos:[photo]},403);
 await s.action('a',{action:'entry.withdraw',id},409);
});
test('five phase modes, editable ranked ballot, anonymity, points and self-voting',async()=>{
 const s=suite();await s.entry('a','Alice');await s.entry('b','Bob');await s.entry('c','Cat');
 let d=await s.state('a');const [alice,bob,cat]=['Alice','Bob','Cat'].map(n=>d.competition.entries.find(e=>e.name===n).id);
 await s.action('a',{action:'ballot.save',choices:[alice]},409);
 await s.mode('scheduled',Date.now()-2000,Date.now()-1000);
 await s.action('a',{action:'ballot.save',choices:[alice]},409);
 await s.mode('open',Date.now()-2000,Date.now()-1000);
 await s.action('timeout',{action:'ballot.save',choices:[alice]},403);
 await s.action('a',{action:'ballot.save',choices:[alice,alice]},400);
 await s.action('a',{action:'ballot.save',choices:[crypto.randomUUID()]},409);
 await s.action('a',{action:'ballot.save',choices:[alice,bob,cat]}); // self-voting
 await s.action('a',{action:'ballot.save',choices:[bob,alice]}); // replace
 await Promise.all([s.action('b',{action:'ballot.save',choices:[bob,cat,alice]}),s.action('b',{action:'ballot.save',choices:[bob,cat,alice]})]);
 assert.equal(s.conn.prepare('SELECT count(*) AS n FROM ballots').get().n,2);
 d=await s.state('c');assert.deepEqual(d.competition.votes,[]);assert.ok(!Object.hasOwn(d.competition,'points'));
 assert.ok(!Object.hasOwn((await s.state('admin',true)).competition,'points'),'No results while open, even staff');
 await s.action('admin',{action:'competition.settings',title:'Nether Hub',base:Date.now()+1000,end:Date.now()+2000,phase:'scheduled'},409,true);
 await s.mode('closed');
 assert.ok(!Object.hasOwn((await s.state('a')).competition,'points'));
 const staff=await s.state('helper',true);
 assert.deepEqual(staff.competition.points,{[alice]:3,[bob]:6,[cat]:2});
 assert.equal(staff.competition.ballotCount,2);
 assert.ok(!JSON.stringify(staff.history).includes('ballot.save'));
 await s.action('a',{action:'ballot.save',choices:[cat]},409);
 await s.mode('results');
 assert.deepEqual((await s.state(null)).competition.points,{[alice]:3,[bob]:6,[cat]:2});
 await s.action('admin',{action:'competition.settings',title:'Nether Hub',base:Date.now()-2000,end:Date.now()+100000,phase:'open'},409,true);
 await s.action('admin',{action:'competition.archive'},200,true);
 d=await s.state(null);assert.equal(d.competition,null);assert.equal(d.archive.length,2);
 await s.action('admin',{action:'competition.new',title:'Next contest'},200,true);
 assert.ok((await s.state(null)).competition);
});
test('automatic submission and ballot cutoff using stored schedule',async()=>{
 const s=suite();await s.entry('a','Alice');const id=(await s.state('a')).competition.entries[0].id;
 await s.mode('Auto',Date.now()-5000,Date.now()+60000);
 await s.action('a',{action:'ballot.save',choices:[id]});
 await s.mode('Auto',Date.now()-100000,Date.now()-50000);
 assert.equal((await s.state()).competition.effectivePhase,'closed');
 await s.action('a',{action:'ballot.save',choices:[id]},409);
 assert.equal((await s.state('admin',true)).competition.points[id],3);
});
test('attendance, waitlist, host identity, reports, moderation, cancellation',async()=>{
 const s=suite();const created=await s.event('a');const id=created.savedEventId;
 await s.action('b',{action:'event.cancel',id},403);
 await s.action('b',{action:'event.save',id,event:s.attrs({host:'Alice',owner:members.b.id})},403);
 await s.action('a',{action:'rsvp',id,status:'Going'});
 let d=await s.action('b',{action:'rsvp',id,status:'Going'});assert.equal(d.rsvp[id],'Waitlisted');assert.equal(d.events[0].guests.length,1);
 await s.action('a',{action:'rsvp',id,status:'Leave'});
 d=await s.state('b');assert.equal(d.rsvp[id],'Going');assert.deepEqual(d.events[0].guests,['Bob']);
 await s.action('a',{action:'event.update',id,message:'Verified host update'});
 assert.deepEqual((await s.state('b')).events[0].updates,['Verified host update']);
 await s.action('b',{action:'report.create',id,reason:'Other',message:'Check this'});
 assert.deepEqual((await s.state('a',true)).reports,[]);
 const report=(await s.state('helper',true)).reports[0];assert.equal(report.t,'Check this');
 await s.action('a',{action:'report.resolve',id:report.id},403);
 await s.action('helper',{action:'report.resolve',id:report.id},200,true);
 assert.equal((await s.state('admin',true)).reports.length,0);
 await s.action('helper',{action:'event.feature',id},200,true);
 assert.equal((await s.state()).events[0].featured,true);
 await s.action('a',{action:'event.cancel',id});
 await s.action('b',{action:'rsvp',id,status:'Going'},409);
 await s.action('mod',{action:'event.remove',id},200,true);
 assert.equal((await s.state()).events.length,0);
 assert.ok((await s.state('admin',true)).history.length>=6);
});
test('recurrence creates only three events, concurrent limits and custom competitions',async()=>{
 const s=suite();const d=await s.event('a',{repeat:'Weekly (3 dates)'}),id=d.savedEventId;
 assert.equal(d.events.length,3);
 await s.action('a',{action:'event.save',event:s.attrs()},409);
 const start=Date.now()+86400000,end=start+86400000;
 const custom=await s.action('admin',{action:'event.save',id,event:s.attrs({voteStart:start,voteEnd:end,host:'Alice',owner:members.a.id})},200,true);
 assert.equal(custom.events.find(e=>e.id===id).competition.id,id);
 await s.entry('b','Custom build',id);
 assert.equal((await s.state('b')).events.find(e=>e.id===id).competition.entries.length,1);
});
