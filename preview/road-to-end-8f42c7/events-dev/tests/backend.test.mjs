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
test('stale competing ballot revisions cannot overwrite a newer ballot; duplicate retries remain one record',async()=>{
 const s=suite(),a=await s.entry('a','A'),firstId=a.competition.entries[0].id;
 const b=await s.entry('b','B'),secondId=b.competition.entries.find(x=>x.name==='B').id;
 await s.mode('open');
 assert.equal((await s.state('a')).competition.ballotRevision,0);
 await s.action('a',{action:'ballot.save',choices:[firstId],expectedRevision:0});
 assert.equal((await s.state('a')).competition.ballotRevision,1);
 await s.action('a',{action:'ballot.save',choices:[secondId],expectedRevision:0},409);
 const outcomes=await Promise.allSettled([s.action('a',{action:'ballot.save',choices:[secondId],expectedRevision:1}),s.action('a',{action:'ballot.save',choices:[firstId],expectedRevision:1})]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
 const latest=(await s.state('a')).competition;
 assert.equal(latest.ballotRevision,2);assert.equal(s.conn.prepare('SELECT count(*) n FROM ballots').get().n,1);
 assert.equal((await s.state('b')).competition.ballotRevision,0);
});
test('entry, event and competition stale revision guards; stale writes create no audit',async()=>{
 const s=suite(),d=await s.entry('a','A'),entry=d.competition.entries[0],photo=entry.photos[0];
 await s.action('a',{action:'entry.save',id:entry.id,name:'Newer',host:'A',desc:'x',photos:[photo],expectedRevision:entry.revision});
 const count=()=>s.conn.prepare("SELECT count(*) n FROM history").get().n;
 let before=count();
 await s.action('a',{action:'entry.save',id:entry.id,name:'Stale',host:'A',desc:'x',photos:[photo],expectedRevision:entry.revision},409);
 await s.action('a',{action:'entry.withdraw',id:entry.id,expectedRevision:entry.revision},409);
 assert.equal(count(),before);
 const event=await s.event('a'),eid=event.savedEventId,e=event.events.find(x=>x.id===eid);
 await s.action('a',{action:'event.save',id:eid,event:s.attrs({name:'Newest',revision:e.revision})});
 before=count();
 await s.action('a',{action:'event.save',id:eid,event:s.attrs({name:'Older',revision:e.revision})},409);
 assert.equal(count(),before);
 const comp=(await s.state('admin',true)).competition;
 await s.mode('scheduled');
 before=count();
 await s.action('admin',{action:'competition.settings',phase:'open',base:Date.now()+10000,end:Date.now()+20000,title:'Stale',expectedRevision:comp.revision},409);
 assert.equal(count(),before);
});
test('waitlist promotes FIFO atomically on capacity raise and departure',async()=>{
 const s=suite(),event=await s.event('a'),id=event.savedEventId;
 await s.action('a',{action:'rsvp',id,status:'Going'});
 await s.action('b',{action:'rsvp',id,status:'Going'});
 await s.action('c',{action:'rsvp',id,status:'Going'});
 assert.equal((await s.state('c')).rsvp[id],'Waitlisted');
 await s.action('a',{action:'event.save',id,event:s.attrs({cap:2})});
 assert.equal((await s.state('b')).rsvp[id],'Going');assert.equal((await s.state('c')).rsvp[id],'Waitlisted');
 await Promise.all([s.action('a',{action:'rsvp',id,status:'Leave'}),s.action('eventTeam',{action:'rsvp',id,status:'Going'})]);
 const state=await s.state('c');
 assert.equal(state.rsvp[id],'Going');
 assert.equal(state.events[0].guests.length,2);
 assert.equal((await s.state('eventTeam')).rsvp[id],'Waitlisted');
});
test('cancel abuse, ended-event resurrection, owner quota and host update flood blocked',async()=>{
 const s=suite();const created=await s.event('a'),id=created.savedEventId;
 s.conn.prepare('UPDATE events SET start=?,duration=5 WHERE id=?').run(Date.now()-3600000,id);
 await s.action('a',{action:'event.save',id,event:s.attrs()},409);
 for(let i=0;i<3;i++)await s.event('a');
 await s.action('a',{action:'event.save',event:s.attrs()},409);
 // Seed local-only old cancelled events to exercise persisted daily quota.
 s.conn.prepare('UPDATE events SET cancel=1 WHERE owner=?').run(members.a.id);
 for(let i=4;i<12;i++){const d=await s.event('a');s.conn.prepare('UPDATE events SET cancel=1 WHERE id=?').run(d.savedEventId)}
 await s.action('a',{action:'event.save',event:s.attrs()},429);
 const b=await s.event('b'),bid=b.savedEventId;
 for(let i=0;i<30;i++)await s.action('b',{action:'event.update',id:bid,message:'Update '+i});
 await s.action('b',{action:'event.update',id:bid,message:'Too many'},409);
});
test('voted event cannot be concealed by host, staff moderation retains ballots',async()=>{
 const s=suite(),d=await s.event('a'),id=d.savedEventId;
 const base=Date.now()+86400000,end=base+86400000;
 await s.action('admin',{action:'event.save',id,event:s.attrs({voteStart:base,voteEnd:end,host:'Alice',owner:members.a.id})});
 await s.entry('b','Custom design',id);
 const cid=(await s.state('b')).events.find(e=>e.id===id).competition.entries[0].id;
 await s.action('admin',{action:'competition.settings',competitionId:id,title:'Custom',base,end,phase:'open'});
 await s.action('b',{action:'ballot.save',competitionId:id,choices:[cid]});
 await s.action('a',{action:'event.cancel',id},409);
 await s.action('a',{action:'event.save',id,event:s.attrs({start:Date.now()+172800000})},409);
 await s.action('mod',{action:'event.cancel',id},200,true);
 assert.equal(s.conn.prepare('SELECT count(*) n FROM ballots WHERE competition_id=?').get(id).n,1);
 assert.equal((await s.state()).events[0].competition,undefined);
});
test('staff may review legitimate unpublished legacy recap but public cannot see it; grouped DB snapshot scales',async()=>{
 const s=suite(),created=await s.event('a'),id=created.savedEventId;
 const edited=await s.action('admin',{action:'event.save',id,event:s.attrs({recap:'Private pending recap',standings:['Private result']})},200,true);
 assert.equal(edited.events[0].recap,'Private pending recap'); assert.deepEqual(edited.events[0].standings,['Private result']);
 assert.equal((await s.state('a')).events[0].recap,'');assert.deepEqual((await s.state()).events[0].standings,[]);
 for(let i=0;i<75;i++){
  s.conn.prepare("INSERT INTO competitions(id,title,base,end,phase,archived,created,updated) VALUES(?, 'Fixture archive only',0,1,'results',1,0,0)").run(crypto.randomUUID());
 }
 let batchCount=0,statements=0,prepareCount=0;
 const bind=s.env.EVENTS_DB,oldBatch=bind.batch.bind(bind),oldPrepare=bind.prepare.bind(bind);
 bind.batch=async stmts=>{batchCount++;statements+=stmts.length;return oldBatch(stmts)};
 bind.prepare=sql=>{prepareCount++;return oldPrepare(sql)};
 const state=await s.state('admin',true);
 assert.equal(state.archive.length,76);
 assert.equal(batchCount,1);assert.equal(statements,11);assert.equal(prepareCount,11);
 assert.ok(state.archive.every(x=>!x.votes?.length));
});
test('malformed account response, invalid scalar input, oversized media, upload reservation fail closed',async()=>{
 const s=suite();
 s.accounts.bad={...members.a,roles:[null]};
 await s.state('bad',false,503);
 s.accounts.numeric={...members.a,id:123456789012345678};
 await s.state('numeric',false,503);
 for(const cap of [true,[],{},' 1 ','1.5'])await s.action('a',{action:'event.save',event:s.attrs({cap})},400);
 const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jM1sAAAAASUVORK5CYII=','base64'));
 const oversized=png.slice();new DataView(oversized.buffer).setUint32(16,65535);
 await s.req('media','a',oversized,400,{'Content-Type':'image/png'});
 await s.req('media','a',png.slice(0,35),400,{'Content-Type':'image/png'});
 const anim=png.slice();anim.set([97,99,84,76],37);await s.req('media','a',anim,400,{'Content-Type':'image/png'});
 const put=s.env.EVENT_IMAGES.put;s.env.EVENT_IMAGES.put=async()=>{throw Error('mock R2 test failure')};
 await s.req('media','a',png,503,{'Content-Type':'image/png'});
 const notReady=s.conn.prepare('SELECT id FROM media WHERE ready=0').get().id;
 await s.action('a',{action:'entry.save',name:'Not ready',host:'Alice',photos:[BASE+'media/'+notReady]},403);
 s.env.EVENT_IMAGES.put=put;
 // Simulate prior usage with local-only metadata rows; quota is actual DB sum, not caller input.
 for(let i=0;i<68;i++)s.conn.prepare("INSERT INTO media(id,owner,mime,size,ready,created) VALUES(?,?, 'image/png',1000000,1,0)").run(crypto.randomUUID(),members.a.id);
 await s.req('media','a',png,429,{'Content-Type':'image/png'});
});

test('withdrawal hides media immediately without cache persistence; staff uncancel cannot exceed host limit',async()=>{
 const s=suite(),d=await s.entry('a','A'),entry=d.competition.entries[0],url=entry.photos[0];
 const before=await worker.fetch(new Request(url),s.env);
 assert.equal(before.status,200);assert.equal(before.headers.get('Cache-Control'),'private,no-store');
 await s.action('a',{action:'entry.withdraw',id:entry.id,expectedRevision:entry.revision});
 assert.equal((await worker.fetch(new Request(url),s.env)).status,404);
 const first=await s.event('a'),id=first.savedEventId;
 await s.action('a',{action:'event.cancel',id});
 for(let i=0;i<3;i++)await s.event('a');
 await s.action('admin',{action:'event.save',id,event:s.attrs({cancel:false,host:'Alice',owner:members.a.id})},409,true);
 assert.equal((await s.state()).events.find(e=>e.id===id).cancel,true);
});
