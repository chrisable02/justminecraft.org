import {test} from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import worker from '../backend/worker.mjs';
import {makeTestEnv} from './backend-env.mjs';
const API='https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/';
const ORIGIN='https://justminecraft.org';
test('isolated scale and burst: 50 contests, 300 entries and 1000 voters',async()=>{
  const staff='111111111111111111',member='222222222222222222';
  const {env,conn}=makeTestEnv({
    staff:{id:staff,username:'Fixture Staff',in_jmc_discord:true,roles:[{name:'Admin'}]},
    member:{id:member,username:'Fixture Member',in_jmc_discord:true,roles:[{name:'Whitelisted'}]}
  });
  const now=Date.now(), IDs=[];
  const event=conn.prepare("INSERT INTO events(id,owner,host,name,desc,cat,start,duration,server,dim,created,updated) VALUES(?,?,?,?,?,'[\"Competitions\"]',?,60,'Survival','Any',?,?)");
  const comp=conn.prepare("INSERT INTO competitions(id,event_id,title,base,end,phase,created,updated) VALUES(?,?,?,?,?,?,?,?)");
  const entry=conn.prepare("INSERT INTO entries(id,competition_id,owner,name,host,desc,photos,created,updated) VALUES(?,?,?,?,?,?,'[]',?,?)");
  const ballot=conn.prepare("INSERT INTO ballots(competition_id,voter,choices,updated) VALUES(?,?,?,?)");
  conn.exec('BEGIN');
  try{
    for(let i=0;i<50;i++){
      const id=randomUUID();IDs.push(id);
      event.run(id,staff,'Fixture Staff','Fixture contest '+i,'Synthetic local data',now+86400000+i*3600000,now,now);
      comp.run(id,id,'Fixture competition '+i,now-3600000,now+3600000,i%2?'results':'closed',now,now);
      const es=[];
      for(let j=0;j<6;j++){const eid=randomUUID();es.push(eid);entry.run(eid,id,String(500000000000000000n+BigInt(j)), 'Fixture entry '+j,'Fixture builder '+j,'Synthetic local data',now,now);}
      // 1000 independent fixture ballots, each distributed between 50 contests.
      for(let v=0;v<20;v++)ballot.run(id,String(600000000000000000n+BigInt(i*20+v)),JSON.stringify([es[v%6],es[(v+1)%6],es[(v+2)%6]]),now);
    }
    conn.exec('COMMIT');
  }catch(e){conn.exec('ROLLBACK');throw e}
  let statements=0,batches=0;
  const prepare=env.EVENTS_DB.prepare, batch=env.EVENTS_DB.batch;
  env.EVENTS_DB.prepare=(q)=>{statements++;return prepare(q)};
  env.EVENTS_DB.batch=(s)=>{batches++;return batch(s)};
  async function get(token,staffView=false){
    const t=performance.now(),r=await worker.fetch(new Request(API+'state'+(staffView?'?staff=1':''),{headers:{Origin:ORIGIN,...(token?{Cookie:'jmc_session='+token}:{})}}),env);
    assert.equal(r.status,200,await r.clone().text());
    const b=await r.text(),d=JSON.parse(b);
    return {d,bytes:Buffer.byteLength(b),ms:performance.now()-t};
  }
  const guest=await get(null),mod=await get('staff',true);
  assert.equal(guest.d.events.length,50);
  for(let i=0;i<50;i++){
    const g=guest.d.events.find(e=>e.id===IDs[i]).competition,m=mod.d.events.find(e=>e.id===IDs[i]).competition;
    assert.equal(g.entries.length,6);assert.equal(m.ballotCount,20);
    assert.equal(Object.hasOwn(g,'points'),Boolean(i%2));
    assert.equal(Object.values(m.points).reduce((a,b)=>a+b,0),120);
    assert.deepEqual(g.votes,[]);
  }
  const initialStatements=statements,initialBatches=batches;
  const start=performance.now();
  const burst=await Promise.all(Array.from({length:40},()=>get('member')));
  const elapsed=performance.now()-start;
  assert.ok(burst.every(b=>b.d.events.length===50&&b.d.account.canVote));
  console.log(JSON.stringify({fixture:{contests:50,entries:300,ballots:1000},guest:{bytes:guest.bytes,ms:Math.round(guest.ms)},staff:{bytes:mod.bytes,ms:Math.round(mod.ms)},initialStatements,initialBatches,burst40:{elapsedMs:Math.round(elapsed),statements:statements-initialStatements,batches:batches-initialBatches}},null,2));
  // Bounded query fan-out: two reads should require fewer than 50 statements combined.
  assert.ok(initialStatements<=30,'Unexpected state query fan-out: '+initialStatements);
  assert.ok(initialBatches<=4,'Unexpected batch count: '+initialBatches);
  conn.close();
});
