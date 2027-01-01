import {queueNews,notificationNewsState} from './notification-categories.mjs';
import {runReminders,sendTestReminder,queueScheduledTest,scheduledTestStatus} from './reminders.mjs';
import {reminderState,changeReminder,changeReminderSettings} from './reminders-api.mjs';
// JMC Events API. Discord delivery uses a separately provisioned Worker secret; never return it to clients.
const PREFIX='/preview/road-to-end-8f42c7/events-api/';
const HOST='auth.justminecraft.org', SITE='https://justminecraft.org', API='https://'+HOST+PREFIX;
const PHASES=['Auto','scheduled','open','closed','results'];
const CATS=['PvP','Minigames','Competitions','Building','Community','Social'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ACCOUNT=/^\d{15,22}$/;
const MS_NOW="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const phaseExpr="CASE WHEN phase='Auto' THEN CASE WHEN "+MS_NOW+"<base THEN 'scheduled' WHEN "+MS_NOW+"<end THEN 'open' ELSE 'closed' END ELSE phase END";
class Failure extends Error{constructor(code,msg){super(msg);this.code=code}}
const fail=(code,msg)=>{throw new Failure(code,msg)};
const check=(condition,msg,code=400)=>{if(!condition)fail(code,msg)};
function headers(){return {'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin','X-Robots-Tag':'noindex, nofollow'}}
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers:{...headers(),'Content-Type':'application/json; charset=utf-8'}})}
function txt(x,max=1000,min=0){check(typeof x==='string'||(x==null&&!min),'Invalid text');const v=String(x??'').trim();check(v.length>=min&&v.length<=max,'Invalid text length');return v}
function enumVal(x,allowed){check(allowed.includes(x),'Invalid option');return x}
function int(x,min,max){const n=typeof x==='string'&&/^\d+$/.test(x)?Number(x):x;check(Number.isSafeInteger(n)&&n>=min&&n<=max,'Invalid number');return n}
function millis(x){return int(x,0,4102444800000)}
function identifier(x){check(typeof x==='string'&&(UUID.test(x)||x==='nether-hub'),'Invalid identifier');return x}
function list(x,max){check(Array.isArray(x)&&x.length<=max,'Invalid list');return x}
function norm(x){return String(x).trim().toLowerCase().replace(/[\s_-]+/g,'')}
function currentPhase(c,now=Date.now()){return c.phase==='Auto'?(now<c.base?'scheduled':now<c.end?'open':'closed'):c.phase}
function played(e){return Number(e.start)+Number(e.duration)*60000<=Date.now()}
function bool(x){return x===true||x===1}
function parse(x){return JSON.parse(x)}
const db=(env,sql,...args)=>env.EVENTS_DB.prepare(sql).bind(...args);
const first=(env,sql,...args)=>db(env,sql,...args).first();
const all=async(env,sql,...args)=>(await db(env,sql,...args).all()).results;
const run=(env,sql,...args)=>db(env,sql,...args).run();
function expectedRevision(b,fallback){const v=b?.expectedRevision??b?.revision;return v==null?fallback:int(v,0,Number.MAX_SAFE_INTEGER)}
function ensureChanged(r){check(r?.meta?.changes===1,'State changed. Refresh and try again.',409)}
function requireAccount(a){check(a,'Sign in to JMC.',401);return a}
function requireAllowed(a){requireAccount(a);check(a.canPost,'Requires active Whitelisted membership without Timeout.',403)}
function requireStaff(a){requireAccount(a);check(a.isStaff,'Staff permission required.',403)}
function requireManager(a,e){requireAccount(a);check(a.isStaff||a.canPost&&e.owner===a.id,'Event owner or staff required.',403)}
function audit(env,a,action,target,detail,conditional=false,at=Date.now()){return db(env,'INSERT INTO history (id,actor,name,action,target,detail,created) SELECT ?,?,?,?,?,?,?'+(conditional?' WHERE changes()=1':''),crypto.randomUUID(),a.id,a.name,action,target,JSON.stringify(detail),at)}
async function account(request,env){
 const cookie=request.headers.get('Cookie')||'';
 // Pass only the original host-only session cookie. Neither client-supplied identities nor a client role claim are accepted.
 const hit=cookie.split(';').map(s=>s.trim()).filter(s=>s.startsWith('jmc_session='));
 if(!hit.length)return null;
 check(hit.length===1&&hit[0].length<4096,'Invalid session.',401);
 let resp;
 try{resp=await env.AUTH.fetch(new Request('https://'+HOST+'/me',{headers:{Cookie:hit[0],Origin:SITE,'Cache-Control':'no-store'}}))}catch{fail(503,'Account verification unavailable.')}
 check(resp.ok,'Account verification unavailable.',503);
 const data=await resp.json().catch(()=>null);
 check(data&&typeof data.authenticated==='boolean','Account verification unavailable.',503);
 if(!data.authenticated)return null;
 const u=data.user;
 check(u&&typeof u.id==='string'&&ACCOUNT.test(u.id)&&Array.isArray(u.roles)&&u.roles.every(r=>typeof r==='string'||r&&typeof r.name==='string'),'Account verification unavailable.',503);
 const roles=u.roles.map(r=>norm(r.name||r)),active=u.in_jmc_discord===true&&!roles.some(r=>['timeout','timedout'].includes(r));
 const canPost=active&&roles.includes('whitelisted');
 const isStaff=active&&u.id==='439974580665188363'&&u.roles.some(r=>['Admin','Moderator','Helper'].includes(r.name||r));
 return {id:u.id,name:String(u.minecraft_username||u.minecraft_name||u.nickname||u.username||'Member').slice(0,100),canPost,isStaff,canVote:canPost,canReport:canPost||isStaff,canAttend:canPost||isStaff};
}
async function official(env){return first(env,'SELECT * FROM competitions WHERE event_id IS NULL AND archived=0')}
async function comp(env,id){
 const c=id?await first(env,'SELECT c.* FROM competitions c LEFT JOIN events e ON e.id=c.event_id WHERE c.id=? AND c.archived=0 AND (c.event_id IS NULL OR (e.cancel=0 AND e.removed=0))',identifier(id)):await official(env);
 check(c,'Competition unavailable.',404);
 return c
}
async function event(env,id){const e=await first(env,'SELECT * FROM events WHERE id=? AND removed=0',identifier(id));check(e,'Event unavailable.',404);return e}
async function entry(env,c,id){const e=await first(env,'SELECT * FROM entries WHERE id=? AND competition_id=? AND withdrawn=0',identifier(id),c.id);check(e,'Entry unavailable.',404);return e}
// Every state response uses one transactional batch. No unbounded per-contest query fan-out,
// and a staff results preview cannot mix a "closed" snapshot with newer ballots after reopening.
async function state(env,a,staff){
 staff=Boolean(staff&&a?.isStaff);
 const now=Date.now();
 const visiblePhaseSql="(c.phase='results' OR (?=1 AND (c.phase='closed' OR (c.phase='Auto' AND c.end<=?))))";
 const queries=[
  db(env,'SELECT * FROM events WHERE removed=0 ORDER BY start,id'),
  db(env,'SELECT r.event_id,r.account_id,r.name,r.status FROM rsvp r JOIN events e ON r.event_id=e.id WHERE e.removed=0 ORDER BY r.created,r.account_id'),
  db(env,'SELECT u.event_id,u.message FROM updates u JOIN events e ON e.id=u.event_id WHERE e.removed=0 ORDER BY u.created DESC,u.id'),
  db(env,`SELECT c.* FROM competitions c LEFT JOIN events e ON c.event_id=e.id WHERE c.archived=1 OR c.event_id IS NULL OR e.removed=0`),
  db(env,`SELECT en.* FROM entries en JOIN competitions c ON c.id=en.competition_id LEFT JOIN events e ON e.id=c.event_id WHERE en.withdrawn=0 AND (c.archived=1 OR c.event_id IS NULL OR (e.removed=0 AND e.cancel=0)) ORDER BY en.id`),
  db(env,`SELECT b.competition_id,b.choices,b.revision FROM ballots b JOIN competitions c ON c.id=b.competition_id LEFT JOIN events e ON e.id=c.event_id WHERE b.voter=? AND c.archived=0 AND (c.event_id IS NULL OR (e.removed=0 AND e.cancel=0))`,a?.id||''),
  db(env,`SELECT b.competition_id,j.value AS entry_id,sum(3-cast(j.key AS integer)) AS points FROM ballots b JOIN competitions c ON c.id=b.competition_id,json_each(b.choices) j JOIN entries en ON en.id=j.value AND en.competition_id=b.competition_id AND en.withdrawn=0 WHERE ${visiblePhaseSql} GROUP BY b.competition_id,j.value`,+staff,now),
  db(env,`SELECT b.competition_id,count(*) AS n FROM ballots b JOIN competitions c ON c.id=b.competition_id WHERE ${visiblePhaseSql} GROUP BY b.competition_id`,+staff,now),
  db(env,'SELECT id,title,winners,note,created FROM historical_results ORDER BY created DESC'),
  db(env,'SELECT * FROM featured_banner WHERE id=1')
 ];
 if(staff)queries.push(
  db(env,'SELECT id,event_id AS eventId,event_id AS target,reason,message,message AS t,name AS by,created AS at FROM reports WHERE resolved IS NULL ORDER BY created DESC'),
  db(env,'SELECT id,name,action,target,detail,created FROM history ORDER BY created DESC,id LIMIT 200')
 );
 const result=await env.EVENTS_DB.batch(queries);
 const [eventRows,rsvpRows,updateRows,comps,entryRows,mine,rankRows,countRows,archive,bannerRows,reports=[],history=[]]=result.map(r=>r.results||[]);
 const group=(items,key)=>{const m=new Map;for(const item of items){const k=item[key];if(!m.has(k))m.set(k,[]);m.get(k).push(item)}return m};
 const entries=group(entryRows,'competition_id'),rsvps=group(rsvpRows,'event_id'),updates=group(updateRows,'event_id'),ranks=group(rankRows,'competition_id'),counts=new Map(countRows.map(x=>[x.competition_id,x.n])),ballots=new Map(mine.map(x=>[x.competition_id,x])),rsvp={};
 for(const r of rsvpRows)if(a?.id===r.account_id)rsvp[r.event_id]=r.status;
 const buildComp=(c,archived=false)=>{
  const en=entries.get(c.id)||[],effectivePhase=currentPhase(c,now),visible=effectivePhase==='results'||staff&&effectivePhase==='closed';
  const points={},ballot=archived?null:ballots.get(c.id),order=en.map(e=>e.id);
  if(visible){
   for(const e of en)points[e.id]=0;
   for(const r of ranks.get(c.id)||[])points[r.entry_id]=r.points;
   order.sort((x,y)=>points[y]-points[x]||x.localeCompare(y));
  }
  return {id:c.id,title:c.title,base:c.base,end:c.end,phase:c.phase,effectivePhase,revision:c.revision,...(!c.event_id&&!archived?{featuredBanner:{tag:c.featured_tag??'Season 7 · Official JMC Event',title:c.featured_title??'',description:c.featured_description??(c.id==='nether-hub'?'Submit your Nether hub design in Creative. The winning design will be used in Survival.':'View entries, voting dates and results.')}}:{}),entries:en.map(e=>({id:e.id,owner:!archived&&(staff||a?.id===e.owner)?e.owner:undefined,name:e.name,host:e.host,desc:e.desc,photos:parse(e.photos),revision:e.revision})),order,votes:ballot?parse(ballot.choices).filter(id=>order.includes(id)):[],ballotRevision:ballot?.revision||0,...(visible?{points,ballotCount:counts.get(c.id)||0}:{})}
 };
 const byId=new Map;
 const activeEventIds=new Set(eventRows.filter(e=>!e.cancel).map(e=>e.id));
 for(const c of comps)if(c.event_id&&activeEventIds.has(c.event_id))byId.set(c.event_id,buildComp(c,!!c.archived));
 const hasComp=new Set(comps.filter(c=>c.event_id).map(c=>c.event_id));
 const official=comps.find(c=>!c.event_id&&!c.archived);
 for(const x of archive)x.winners=parse(x.winners);
 for(const c of comps.filter(c=>c.archived&&c.phase==='results').sort((a,b)=>b.updated-a.updated))archive.push(buildComp(c,true));
 const events=eventRows.map(e=>{
  const competition=byId.get(e.id),ended=e.start+e.duration*60000<=now;
  return {...e,owner:a?.id===e.owner||staff?e.owner:undefined,canManage:!!(a&&(a.isStaff||a.canPost&&a.id===e.owner)),cat:parse(e.cat),featured:bool(e.featured),cancel:bool(e.cancel),
   guests:(rsvps.get(e.id)||[]).filter(r=>r.status==='Going').map(r=>r.name),
   updates:(updates.get(e.id)||[]).map(u=>u.message),
   voteStart:competition?.base??null,voteEnd:competition?.end??null,competition,
   standings:e.legacy_standings==='[]'||hasComp.has(e.id)?[]:staff||ended?parse(e.legacy_standings):[],
   legacy_standings:undefined,recap:staff||ended&&(!hasComp.has(e.id)||competition?.effectivePhase==='results')?e.recap:''};
 });
 const banner=bannerRows[0],target=banner?.event_id?events.find(e=>e.id===banner.event_id&&!e.cancel&&e.start+e.duration*60000>now):null;
 const featuredBanner={revision:banner?.revision??1,configuredTarget:banner?.event_id??null,target:target?.id??null,unavailableTarget:!!banner?.event_id&&!target,tag:banner?.tag??official?.featured_tag??'Season 7 · Official JMC Event',title:banner?.title??official?.featured_title??'',description:banner?.description??official?.featured_description??(official?.id==='nether-hub'?'Submit your Nether hub design in Creative. The winning design will be used in Survival.':'View entries, voting dates and results.'),imageMode:banner?.image_mode??'default',image:banner?.image??null};
 return {historicalEntryEditing:true,featuredBanner,canDuplicateEvents:true,account:a,reminders:await reminderState(env,a,staff),events,rsvp,competition:official?buildComp(official):null,archive,reports,history:history.map(h=>({...h,detail:parse(h.detail)})),serverNow:now};
}
async function roadmap(env,a){
 const c=await official(env);
 const b=c&&a?await first(env,'SELECT 1 AS yes FROM ballots WHERE competition_id=? AND voter=?',c.id,a.id):null;
 const events=await all(env,'SELECT id,name,start,duration,cancel FROM events WHERE removed=0 AND cancel=0 AND start+duration*60000>? ORDER BY start LIMIT 5',Date.now());
 return {competition:c?{id:c.id,title:c.title,base:c.base,end:c.end,phase:c.phase,effectivePhase:currentPhase(c),hasBallot:!!b}:null,events,serverNow:Date.now()};
}
async function mediaIds(env,a,photos,existing=[]){
 const values=list(photos,6);
 check(new Set(values).size===values.length,'Duplicate image.');
 for(const src of values){
  check(typeof src==='string'&&src.startsWith(API+'media/'),'Upload images through JMC.');
  const id=src.slice((API+'media/').length);
  check(UUID.test(id),'Invalid image reference.');
  let m=await first(env,'SELECT owner FROM media WHERE id=? AND ready=1',id);
  check(m&&(m.owner===a.id||existing.includes(src)),'Image unavailable.',403);
 }return values;
}
async function boundedBody(request,max){
 const n=request.headers.get('Content-Length');if(n!==null)check(/^\d+$/.test(n)&&Number(n)<=max,'Request too large.',413);
 const reader=request.body?.getReader();check(reader,'Request body required.');
 let len=0;const buffers=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;len+=value.length;if(len>max){await reader.cancel();fail(413,'Request too large.')}buffers.push(value)}}finally{reader.releaseLock();}
 if(n!==null)check(Number(n)===len,'Invalid request length.');
 const out=new Uint8Array(len);let at=0;for(const b of buffers){out.set(b,at);at+=b.length}return out;
}
// Parse bounded image container metadata to reject oversized decode dimensions, truncation and
// expensive animated image payloads. No server-side decoder or external image fetch is used.
function validImage(data,mime){
 const v=new DataView(data.buffer,data.byteOffset,data.byteLength),str=(at,n)=>String.fromCharCode(...data.subarray(at,at+n));
 const dimensions=(w,h)=>Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=4096&&h<=4096&&w*h<=16000000;
 const u24le=at=>data[at]|data[at+1]<<8|data[at+2]<<16;
 if(mime==='image/png'){
  if(data.length<45||data[0]!==137||str(1,7)!=='PNG\r\n\x1a\n')return false;
  if(v.getUint32(8)!==13||str(12,4)!=='IHDR'||!dimensions(v.getUint32(16),v.getUint32(20)))return false;
  let at=8,image=false,ended=false;
  while(at+12<=data.length){
   const len=v.getUint32(at),type=str(at+4,4),next=at+12+len;if(next>data.length||ended)return false;
   if(type==='acTL'||type==='fcTL'||type==='fdAT'||type==='IHDR'&&at!==8)return false;
   if(type==='IDAT'&&len>0)image=true;
   if(type==='IEND'){if(len!==0||next!==data.length)return false;ended=true;}
   at=next;
  }
  return at===data.length&&image&&ended;
 }
 if(mime==='image/jpeg'){
  const n=data.length;if(n<12||data[0]!==255||data[1]!==216||data[n-2]!==255||data[n-1]!==217)return false;
  let at=2,frame=false;
  while(at+4<n){
   if(data[at++]!==255)return false;while(data[at]===255)at++;
   const marker=data[at++];if(marker===0||marker===0xd8||marker===0xd9)return false;
   if(marker>=0xd0&&marker<=0xd7||marker===1)continue;
   if(at+2>n)return false;const len=v.getUint16(at);if(len<2||at+len>n)return false;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
    if(frame||len<8||!dimensions(v.getUint16(at+5),v.getUint16(at+3)))return false;frame=true;
   }
   if(marker===0xda)return frame&&at+len<n-2;
   at+=len;
  }
  return false;
 }
 if(mime==='image/webp'){
  if(data.length<30||str(0,4)!=='RIFF'||str(8,4)!=='WEBP'||v.getUint32(4,true)+8!==data.length)return false;
  let at=12,frames=0,extended=false,canvasW=0,canvasH=0,imageW=0,imageH=0;
  while(at+8<=data.length){
   const type=str(at,4),len=v.getUint32(at+4,true),body=at+8,next=body+len+(len&1);
   if(next>data.length||type==='ANIM'||type==='ANMF')return false;
   if(type==='VP8X'){
    if(at!==12||extended||len!==10||data[body]&2||!dimensions(canvasW=1+u24le(body+4),canvasH=1+u24le(body+7)))return false;
    extended=true;
   }
   if(type==='VP8 '){
    if(++frames!==1||len<10||(data[body]&1)!==0||data[body+3]!==157||data[body+4]!==1||data[body+5]!==42||!dimensions(imageW=v.getUint16(body+6,true)&16383,imageH=v.getUint16(body+8,true)&16383))return false;
   }
   if(type==='VP8L'){
    if(++frames!==1||len<5||data[body]!==47)return false;
    const bits=v.getUint32(body+1,true);
    if(!dimensions(imageW=1+(bits&16383),imageH=1+((bits>>>14)&16383))||(bits>>>29)!==0)return false;
   }
   at=next;
  }
  return at===data.length&&frames===1&&(!extended||canvasW===imageW&&canvasH===imageH);
 }
 return false;
}
async function upload(request,env,a){
 requireAccount(a);check(a.canPost||a.isStaff,'No upload permission.',403);
 const mime=request.headers.get('Content-Type');
 enumVal(mime,['image/png','image/jpeg','image/webp']);
 const data=await boundedBody(request,1000000);
 check(validImage(data,mime),'Invalid, animated or oversized image (maximum 4096px / 16 MP).');
 const id=crypto.randomUUID(),created=Date.now();
 // Rate limiting is atomic at D1 metadata insert, before writing the R2 object.
 const r=await run(env,'INSERT INTO media(id,owner,mime,size,created) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM media WHERE owner=? AND created>?)<? AND (SELECT count(*) FROM media WHERE owner=? AND created>?)<? AND COALESCE((SELECT sum(size) FROM media WHERE owner=?),0)+?<=? AND COALESCE((SELECT sum(size) FROM media),0)+?<=268435456',id,a.id,mime,data.length,created,a.id,created-3600000,a.isStaff?120:24,a.id,created-86400000,a.isStaff?240:60,a.id,data.length,a.isStaff?134217728:67108864,data.length);
 check(r.meta.changes===1,'Upload limit or preview storage quota reached.',429);
 try{await env.EVENT_IMAGES.put(id,data,{httpMetadata:{contentType:mime}});await run(env,'UPDATE media SET ready=1 WHERE id=?',id)}catch{fail(503,'Image storage unavailable. Retry later.')}
 return json({url:API+'media/'+id},201);
}
async function serveMedia(env,id){
 identifier(id);check(UUID.test(id),'Image unavailable.',404);
 const url=API+'media/'+id;
 const ref=await first(env,`SELECT 1 AS ok FROM events WHERE removed=0 AND photo=? UNION ALL SELECT 1 FROM entries en JOIN competitions c ON c.id=en.competition_id LEFT JOIN events e ON e.id=c.event_id WHERE en.withdrawn=0 AND (c.event_id IS NULL OR e.removed=0 AND e.cancel=0) AND EXISTS(SELECT 1 FROM json_each(en.photos) WHERE value=?) UNION ALL SELECT 1 FROM historical_results h,json_each(CASE WHEN json_valid(h.note) THEN h.note ELSE '{}' END,'$.entries') e,json_each(e.value,'$.photos') p WHERE p.value=? UNION ALL SELECT 1 FROM featured_banner WHERE id=1 AND image_mode='custom' AND image=? LIMIT 1`,url,url,url,url);
 check(ref,'Image unavailable.',404);
 const m=await first(env,'SELECT mime,size FROM media WHERE id=? AND ready=1',id);
 check(m,'Image unavailable.',404);
 const o=await env.EVENT_IMAGES.get(id);check(o,'Image unavailable.',404);
 return new Response(o.body,{headers:{...headers(),'Content-Type':m.mime,'Content-Length':String(m.size),'Content-Disposition':'inline','Cache-Control':'private,no-store','Cross-Origin-Resource-Policy':'same-site','Content-Security-Policy':"default-src 'none'; sandbox"}});
}
async function saveHistoricalEntry(env,a,b){
 requireStaff(a);check(typeof b.archiveId==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(b.archiveId),'Invalid archive.');
 const row=await first(env,'SELECT note FROM historical_results WHERE id=?',b.archiveId);check(row,'Historical event unavailable.',404);
 let poll;try{poll=parse(row.note)}catch{fail(409,'Historical entries unavailable.')}
 check(poll?.type==='discord-poll'&&Array.isArray(poll.results),'Historical entries unavailable.',409);
 const key=txt(b.key,100,1);check(poll.results.some(r=>r.name===key),'Unknown historical entry.',404);
 const entries=Array.isArray(poll.entries)?poll.entries:[],old=entries.find(e=>e.key===key);
 check(expectedRevision(b,old?.revision||0)===(old?.revision||0),'Entry changed. Refresh and try again.',409);
 const name=txt(b.name,90,1),host=txt(b.host,240,1),desc=txt(b.desc,1000),photos=await mediaIds(env,a,b.photos,old?.photos||[]);
 const entry={key,name,host,desc,photos,revision:(old?.revision||0)+1};
 const note=JSON.stringify({...poll,entries:[...entries.filter(e=>e.key!==key),entry]});
 const out=await env.EVENTS_DB.batch([db(env,'UPDATE historical_results SET note=? WHERE id=? AND note=?',note,b.archiveId,row.note),audit(env,a,'historical.entry.edit',b.archiveId,{entry:key},true)]);
 ensureChanged(out[0]);
}
async function saveEntry(env,a,b){
 requireAccount(a);const c=await comp(env,b.competitionId);
 const old=b.id?await entry(env,c,b.id):null;
 const staffEdit=!!old&&a.isStaff;
 if(old)check(expectedRevision(b,old.revision)===old.revision,'Entry changed in another session. Refresh and try again.',409);
 if(!staffEdit){requireAllowed(a);check(currentPhase(c)==='scheduled','Submissions are closed.',409);check(!old||old.owner===a.id,'Entry owner required.',403)}
 const name=txt(b.name,90,1),host=txt(b.host,240,1),desc=txt(b.desc,1000);
 const photos=await mediaIds(env,a,b.photos,old?parse(old.photos):[]);
 check(photos.length>0,'Add at least one photo.');
 const now=Date.now(),id=old?.id||crypto.randomUUID();
 const guard=`EXISTS(SELECT 1 FROM competitions WHERE id=? AND archived=0 AND (event_id IS NULL OR EXISTS (SELECT 1 FROM events WHERE events.id=competitions.event_id AND removed=0 AND cancel=0))`+(staffEdit?')':` AND (${phaseExpr})='scheduled')`);
 let q;
 if(old)q=db(env,`UPDATE entries SET name=?,host=?,desc=?,photos=?,updated=?,revision=revision+1 WHERE id=? AND revision=? AND withdrawn=0 AND ${guard}`,name,host,desc,JSON.stringify(photos),now,id,old.revision,c.id);
 else q=db(env,`INSERT INTO entries(id,competition_id,owner,name,host,desc,photos,created,updated) SELECT ?,?,?,?,?,?,?,?,? WHERE ${guard} ON CONFLICT(competition_id,owner) DO UPDATE SET name=excluded.name,host=excluded.host,desc=excluded.desc,photos=excluded.photos,updated=excluded.updated,withdrawn=0,revision=entries.revision+1 WHERE entries.withdrawn=1`,id,c.id,a.id,name,host,desc,JSON.stringify(photos),now,now,c.id);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,old?'entry.edit':'entry.submit',old?.id||c.id,{competition:c.id},true)]);
 ensureChanged(out[0]);
}
async function withdrawEntry(env,a,b){
 requireAllowed(a);const c=await comp(env,b.competitionId),e=await entry(env,c,b.id);check(e.owner===a.id,'Entry owner required.',403);
 check(expectedRevision(b,e.revision)===e.revision,'Entry changed in another session. Refresh and try again.',409);
 const q=db(env,`UPDATE entries SET withdrawn=1,revision=revision+1,updated=? WHERE id=? AND withdrawn=0 AND revision=? AND EXISTS (SELECT 1 FROM competitions WHERE id=? AND archived=0 AND (event_id IS NULL OR EXISTS(SELECT 1 FROM events WHERE events.id=competitions.event_id AND removed=0 AND cancel=0)) AND (${phaseExpr})='scheduled') AND NOT EXISTS(SELECT 1 FROM ballots b,json_each(b.choices) j WHERE b.competition_id=? AND j.value=entries.id)`,Date.now(),e.id,e.revision,c.id,c.id);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,'entry.withdraw',e.id,{competition:c.id},true)]);
 ensureChanged(out[0]);
}
async function ballot(env,a,b){
 requireAccount(a);check(a.canVote,'Voting requires active Whitelisted membership without Timeout.',403);
 const c=await comp(env,b.competitionId);
 const expected=expectedRevision(b,null),choices=list(b.choices,3).map(identifier);check(choices.length>0&&new Set(choices).size===choices.length,'Choose up to three distinct entries.');
 // Validation and UPSERT are one SQL statement, preserving one ballot per account even under simultaneous updates.
 const sql=`INSERT INTO ballots(competition_id,voter,choices,updated) SELECT ?,?,?,${MS_NOW}
 WHERE EXISTS(SELECT 1 FROM competitions c LEFT JOIN events e ON c.event_id=e.id
 WHERE c.id=? AND c.archived=0 AND (c.event_id IS NULL OR (e.removed=0 AND e.cancel=0)) AND (${phaseExpr})='open')
 AND (SELECT count(*) FROM entries en JOIN json_each(?) j ON en.id=j.value WHERE en.competition_id=? AND en.withdrawn=0)=?
 AND (? IS NULL OR COALESCE((SELECT revision FROM ballots WHERE competition_id=? AND voter=?),0)=?)
 ON CONFLICT(competition_id,voter) DO UPDATE SET choices=excluded.choices,updated=excluded.updated,revision=ballots.revision+1`;
 const result=await run(env,sql,c.id,a.id,JSON.stringify(choices),c.id,JSON.stringify(choices),c.id,choices.length,expected,c.id,a.id,expected);
 ensureChanged(result);
 // Intentionally never write voter identity or selections to moderation history.
}
async function settings(env,a,b){
 requireStaff(a);const c=await comp(env,b.competitionId);
 const base=millis(b.base),end=millis(b.end),phase=enumVal(b.phase,PHASES),title=txt(b.title,90,1);
 check(end>base,'Closing must follow opening.');
 check(expectedRevision(b,c.revision)===c.revision,'Competition changed in another session. Refresh and try again.',409);
 const was=currentPhase(c),next=currentPhase({base,end,phase});
 check(was!=='results'||next==='results','Published competitions cannot be reopened.',409);
 check(next!=='results'||was==='closed'||was==='results','Close voting before publishing results.',409);
 // A previously cast ballot freezes the submission phase so edits/withdrawals cannot invalidate votes.
 const guard=next==='scheduled'?' AND NOT EXISTS(SELECT 1 FROM ballots WHERE competition_id=competitions.id)':'';
 const q=db(env,'UPDATE competitions SET title=?,base=?,end=?,phase=?,revision=revision+1,updated=? WHERE id=? AND revision=? AND archived=0'+guard,title,base,end,phase,Date.now(),c.id,c.revision);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,'competition.settings',c.id,{phase,base,end,title},true)]);
 ensureChanged(out[0]);
}
async function featured(env,a,b){
 requireStaff(a);const c=await comp(env,b.competitionId);
 check(c.event_id===null,'Only the official competition has a featured banner.',400);
 check(expectedRevision(b,c.revision)===c.revision,'Competition changed in another session. Refresh and try again.',409);
 const tag=txt(b.tag,80),title=txt(b.title,90),description=txt(b.description,350);
 const q=db(env,'UPDATE competitions SET featured_tag=?,featured_title=?,featured_description=?,revision=revision+1,updated=? WHERE id=? AND revision=? AND event_id IS NULL AND archived=0',tag,title,description,Date.now(),c.id,c.revision);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,'competition.featured',c.id,{tag,title,description},true)]);ensureChanged(out[0]);
}
async function saveBanner(env,a,b){
 requireStaff(a);
 const row=await first(env,'SELECT * FROM featured_banner WHERE id=1');
 check(row&&expectedRevision(b,row.revision)===row.revision,'Banner changed in another session. Refresh and try again.',409);
 const target=b.target===null?null:identifier(b.target);
 if(target){const e=await event(env,target);check(!e.cancel&&!played(e),'Choose an upcoming event.',409);}
 const tag=txt(b.tag,80),title=txt(b.title,90),description=txt(b.description,350),mode=enumVal(b.imageMode,['default','none','custom']);
 let image=null;
 if(mode==='custom')image=(await mediaIds(env,a,[b.image],row.image?[row.image]:[]))[0];
 const q=db(env,`UPDATE featured_banner SET event_id=?,tag=?,title=?,description=?,image_mode=?,image=?,revision=revision+1 WHERE id=1 AND revision=? AND (? IS NULL OR EXISTS(SELECT 1 FROM events WHERE id=? AND removed=0 AND cancel=0 AND start+duration*60000>${MS_NOW}))`,target,tag,title,description,mode,image,row.revision,target,target);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,'banner.save',target||'official',{tag,title,description,imageMode:mode},true)]);ensureChanged(out[0]);
}
async function archiveCompetition(env,a,b){
 requireStaff(a);const c=await comp(env,b.competitionId);check(c.phase==='results','Publish results before archiving.',409);
 const q=db(env,"UPDATE competitions SET archived=1,revision=revision+1,updated=? WHERE id=? AND phase='results' AND archived=0",Date.now(),c.id);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,'competition.archive',c.id,{},true)]);ensureChanged(out[0]);
}
async function newCompetition(env,a,b){
 requireStaff(a);const prior=await official(env);
 // Never discard an ongoing contest or its submissions.
 check(!prior,'Archive the current published competition first.',409);
 const title=txt(b.title??'New competition',90,1),base=millis(b.base??Date.now()+86400000),end=millis(b.end??base+86400000*2);
 check(end>base,'Closing must follow opening.');
 const id=crypto.randomUUID(),now=Date.now();
 const out=await env.EVENTS_DB.batch([db(env,"INSERT INTO competitions(id,title,base,end,phase,created,updated) SELECT ?,?,?,?,'Auto',?,? WHERE NOT EXISTS(SELECT 1 FROM competitions WHERE event_id IS NULL AND archived=0)",id,title,base,end,now,now),audit(env,a,'competition.new',id,{title},true)]);
 ensureChanged(out[0]);
}
function validateEvent(o,old,staff){
 const name=txt(o.name,70,1),desc=txt(o.desc,1500,1),cat=list(o.cat,6).map(c=>enumVal(c,CATS));
 check(cat.length&&new Set(cat).size===cat.length,'Select at least one category.');
 const start=millis(o.start),duration=int(o.duration,staff?1:5,staff?60*24*366:Math.max(old?.duration||0,1440));
 check(staff||start>Date.now(),'Choose a future start time.');
 const coords=txt(o.coords,100);
 if(coords){const p=coords.split(/\s*,\s*|\s+/);check(p.length===3&&p.every(x=>/^[+-]?\d+$/.test(x)&&Math.abs(Number(x))<=29999999),'Enter all three whole coordinates.')}
 const cap=int(o.cap??0,0,10000);
 return {name,desc,cat:JSON.stringify(cat),start,duration,server:enumVal(o.server,['Survival','Creative']),dim:enumVal(o.dim||'Any',['Any','Overworld','Nether','End']),coords,cap,co:txt(o.co,240),rules:txt(o.rules,4000),prize:txt(o.prize,4000)}
}
function recurrence(start,repeat){
 enumVal(repeat||'Once',['Once','Weekly (3 dates)','Monthly (3 dates)']);
 if(!repeat||repeat==='Once')return [start];
 if(repeat.startsWith('Weekly'))return [0,1,2].map(i=>start+i*7*86400000);
 return [0,1,2].map(i=>{const d=new Date(start),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+i);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return +d})
}
async function saveEvent(env,a,b){
 requireAccount(a);const o=b.event;check(o&&typeof o==='object'&&!Array.isArray(o),'Event required.');
 const old=b.id?await event(env,b.id):null;
 let source=null;
 if(b.duplicateSource!==undefined){
   check(!old,'A duplicate must be a new event.');
   requireAllowed(a);
   source=await event(env,b.duplicateSource);requireManager(a,source);
   check(played(source)||source.cancel,'Choose a past event.',409);
   check(b.confirmDuplicate===true,'Confirm publishing the new event.');
   check(o.repeat==='Once','Duplicates are single events.');
 }
 const staff=!!old&&a.isStaff;
 if(old){requireManager(a,old);check(expectedRevision(b,expectedRevision(o,old.revision))===old.revision,'Event changed in another session. Refresh and try again.',409);if(!staff)check(!played(old)&&!old.cancel,'Finished or cancelled events cannot be reopened by hosts.',409);}else requireAllowed(a);
 const data=validateEvent(o,old,staff);
 let photo=old?.photo??null;
 if(Object.hasOwn(o,'photo')){
  if(o.photo===null)photo=null;
  else photo=(await mediaIds(env,a,[o.photo],old?.photo?[old.photo]:source?.photo?[source.photo]:[]))[0];
 }
 let host=old?.host??a.name,owner=old?.owner??a.id,featured=old?.featured??0,cancel=old?.cancel??0,recap=old?.recap??'',standings=old?.legacy_standings??'[]';
 if(staff){
  host=txt(o.host??host,100,1);
  if(Object.hasOwn(o,'owner')){owner=txt(o.owner,22);check(!owner||ACCOUNT.test(owner),'Invalid owner Discord ID.')}
  // Clearing owner is deliberate; only staff will manage a legacy event without an assigned account.
  featured=Object.hasOwn(o,'featured')?+bool(o.featured):featured;
  cancel=Object.hasOwn(o,'cancel')?+bool(o.cancel):cancel;
  recap=txt(o.recap??recap,4000);
  // Manual competition placements never override real voting results.
  if(Object.hasOwn(o,'standings'))standings=JSON.stringify(list(o.standings,100).map(v=>txt(v,240,1)));
 }
 if(old&&!staff){
  const voted=await first(env,'SELECT 1 AS n FROM competitions c JOIN ballots b ON b.competition_id=c.id WHERE c.event_id=? LIMIT 1',old.id);
  check(!voted||data.start===old.start&&data.duration===old.duration,'Staff must adjust the schedule of an event with submitted ballots.',409);
 }
 const currentGoing=old?(await first(env,"SELECT count(*) AS n FROM rsvp WHERE event_id=? AND status='Going'",old.id)).n:0;
 check(!data.cap||data.cap>=currentGoing,'Limit is below current attendance.');
 const now=Date.now(),starts=old?[data.start]:recurrence(data.start,o.repeat),createdId=old?.id||crypto.randomUUID();
 const cols=Object.keys(data),values=cols.map(k=>data[k]);
 if(old){
  const stmts=[];
  const q=db(env,`UPDATE events SET ${cols.map(k=>k+'=?').join(',')},photo=?,host=?,owner=?,featured=?,cancel=?,recap=?,legacy_standings=?,revision=revision+1,updated=? WHERE id=? AND revision=? AND removed=0 AND (?=0 OR (SELECT count(*) FROM rsvp WHERE event_id=events.id AND status='Going')<=?) AND (?=1 OR ?='' OR ?+?*60000<=${MS_NOW} OR (SELECT count(*) FROM events x WHERE x.owner=? AND x.id<>events.id AND x.removed=0 AND x.cancel=0 AND x.start+x.duration*60000>${MS_NOW})<3)`,...values,photo,host,owner,featured,cancel,recap,standings,now,old.id,old.revision,data.cap,data.cap,cancel,owner,data.start,data.duration,owner);
  stmts.push(q,audit(env,a,'event.edit',old.id,{name:data.name},true));
  if(staff&&Object.hasOwn(o,'voteStart')&&Object.hasOwn(o,'voteEnd')){
    const prior=await first(env,'SELECT * FROM competitions WHERE event_id=?',old.id);
    if(o.voteStart===null&&o.voteEnd===null){
      check(!prior,'Existing competitions cannot be silently removed. Close or archive them instead.',409);
    }else{
      const base=millis(o.voteStart),end=millis(o.voteEnd);check(end>base,'Closing must follow opening.');
      if(prior){
        // Configure custom competitions through their own settings; event metadata cannot silently reset phase.
        check(prior.base===base&&prior.end===end,'Use competition settings to change voting dates.',409);
      }else{
        check(base>Date.now(),'Set a future opening date for submissions.');
        stmts.push(db(env,"INSERT INTO competitions(id,event_id,title,base,end,phase,created,updated) SELECT ?,?,?,?,?,'Auto',?,? WHERE changes()=1",old.id,old.id,data.name,base,end,now,now));
      }
    }
  }
  // Preserve existing participant IDs; manual names cannot create or edit attendance identities.
  if(staff&&Array.isArray(o.guests)){
   const existing=(await all(env,"SELECT name FROM rsvp WHERE event_id=? AND status='Going' ORDER BY created,account_id",old.id)).map(x=>x.name);
   check(JSON.stringify(o.guests)===JSON.stringify(existing),'Attendance is recorded by signed-in accounts; manual participant replacement is not supported.',409);
  }
  if(staff&&Array.isArray(o.updates)){
   const existing=(await all(env,'SELECT message FROM updates WHERE event_id=? ORDER BY created DESC,id',old.id)).map(x=>x.message);
   check(JSON.stringify(o.updates)===JSON.stringify(existing),'Use Post update to add authenticated host updates.',409);
  }
  stmts.push(promoteWaitlist(env,old.id));
  const out=await env.EVENTS_DB.batch(stmts);ensureChanged(out[0]);return createdId;
 }
 // Create all repeats atomically. Validate max 3 upcoming per account within D1 batch, and reject
 // the whole group when capacity is insufficient via a CHECK constraint using a deliberate invalid duration.
 const existing=await first(env,`SELECT count(*) AS n FROM events WHERE owner=? AND removed=0 AND cancel=0 AND start+duration*60000>${MS_NOW}`,a.id);
 const recent=await first(env,'SELECT count(*) AS n FROM events WHERE owner=? AND created>?',a.id,now-86400000);
 check(recent.n+starts.length<=12,'Daily event creation limit reached.',429);
 check(existing.n+starts.length<=3,'You can host up to three upcoming events.',409);
 const colsSql=cols.concat(['id','owner','host','photo','created','updated']).join(',');
 const stmts=starts.map((start,i)=>{
  const vals=cols.map(k=>k==='start'?start:k==='duration'?data.duration:data[k]);
  const valsSql=cols.map(k=>k==='duration'?`CASE WHEN (SELECT count(*) FROM events WHERE owner=? AND removed=0 AND cancel=0 AND start+duration*60000>${MS_NOW})<3 AND (SELECT count(*) FROM events WHERE owner=? AND created>${MS_NOW}-86400000)<12 THEN ? ELSE -1 END`:'?').concat(['?','?','?','?','?','?']).join(',');
  const bound=[];cols.forEach((k,j)=>{if(k==='duration')bound.push(a.id,a.id);bound.push(vals[j])});
  return db(env,`INSERT INTO events(${colsSql}) VALUES(${valsSql})`,...bound,i===0?createdId:crypto.randomUUID(),owner,host,photo,now,now);
 });
 stmts.push(audit(env,a,source?'event.duplicate':'event.create',createdId,{name:data.name,repeats:starts.length,...(source?{source:source.id}:{})}));
 try{await env.EVENTS_DB.batch(stmts)}catch{fail(409,'Could not save events; refresh and check your upcoming event limit.')}
 return createdId
}
function promoteWaitlist(env,eventId){
 return db(env,`UPDATE rsvp SET status='Going' WHERE event_id=? AND account_id IN (SELECT r.account_id FROM rsvp r JOIN events e ON e.id=r.event_id WHERE r.event_id=? AND r.status='Waitlisted' AND e.removed=0 AND e.cancel=0 AND e.start+e.duration*60000>${MS_NOW} ORDER BY r.created,r.account_id LIMIT (SELECT CASE WHEN cap=0 THEN 10000 ELSE max(0,cap-(SELECT count(*) FROM rsvp WHERE event_id=events.id AND status='Going')) END FROM events WHERE id=?))`,eventId,eventId,eventId);
}
async function eventAction(env,a,b){
 requireAccount(a);const e=await event(env,b.id),now=Date.now();
 if(b.action==='rsvp'){
  check(a.canAttend,'Active membership required.',403);check(!e.cancel&&!played(e),'This event is over or cancelled.',409);
  const status=enumVal(b.status,['Going','Interested','Leave']);
  const q=status==='Leave'
   ?db(env,`DELETE FROM rsvp WHERE event_id=? AND account_id=? AND EXISTS(SELECT 1 FROM events WHERE id=? AND removed=0 AND cancel=0 AND start+duration*60000>${MS_NOW})`,e.id,a.id,e.id)
   :db(env,`INSERT INTO rsvp(event_id,account_id,name,status,created)
     SELECT ?,?,?,CASE WHEN ?='Going' AND EXISTS(SELECT 1 FROM rsvp WHERE event_id=events.id AND account_id=? AND status='Going') THEN 'Going'
       WHEN ?='Going' THEN 'Waitlisted' ELSE 'Interested' END,${MS_NOW}
     FROM events WHERE id=? AND removed=0 AND cancel=0 AND start+duration*60000>${MS_NOW}
     ON CONFLICT(event_id,account_id) DO UPDATE SET name=excluded.name,status=excluded.status,created=CASE WHEN rsvp.status=excluded.status THEN rsvp.created ELSE excluded.created END`,e.id,a.id,a.name,status,a.id,status,e.id);
  const out=await env.EVENTS_DB.batch([q,promoteWaitlist(env,e.id),...(status==='Leave'?[db(env,'DELETE FROM reminder_preferences WHERE account_id=? AND target=?',a.id,e.id)]:[])]);
  if(status!=='Leave')ensureChanged(out[0]);
  return
 }
 if(b.action==='report.create'){
  check(a.canReport,'Active membership required.',403);
  const reason=enumVal(b.reason,['Misleading information','Inappropriate content','Spam','Other']),message=txt(b.message,1500,1);
  const r=await run(env,'INSERT INTO reports(id,event_id,actor,name,reason,message,created) SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM reports WHERE actor=? AND created>?)<10 AND NOT EXISTS (SELECT 1 FROM reports WHERE actor=? AND event_id=? AND resolved IS NULL) AND EXISTS(SELECT 1 FROM events WHERE id=? AND removed=0)',crypto.randomUUID(),e.id,a.id,a.name,reason,message,now,a.id,now-3600000,a.id,e.id,e.id);
  check(r.meta.changes===1,'Report already open or hourly limit reached.',429);return
 }
 let q;
 if(b.action==='event.update'){
  requireManager(a,e);check(!e.cancel&&!played(e),'Event has ended.',409);
  const message=txt(b.message,1500,1);
  q=db(env,`INSERT INTO updates(id,event_id,message,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM events WHERE id=? AND removed=0 AND cancel=0 AND revision=? AND start+duration*60000>${MS_NOW}) AND (SELECT count(*) FROM updates WHERE event_id=? AND created>${MS_NOW}-86400000)<30`,crypto.randomUUID(),e.id,message,now,e.id,e.revision,e.id);
 }else if(b.action==='event.cancel'){
  requireManager(a,e);check(!e.cancel&&!played(e),'Event has ended.',409);
  q=db(env,`UPDATE events SET cancel=1,revision=revision+1,updated=? WHERE id=? AND removed=0 AND cancel=0 AND revision=? AND start+duration*60000>${MS_NOW} AND (?=1 OR NOT EXISTS (SELECT 1 FROM competitions c JOIN ballots b ON b.competition_id=c.id WHERE c.event_id=events.id))`,now,e.id,e.revision,+a.isStaff);
 }else if(b.action==='event.feature'){
  requireStaff(a);q=db(env,'UPDATE events SET featured=1-featured,revision=revision+1,updated=? WHERE id=? AND removed=0',now,e.id);
 }else if(b.action==='event.remove'){
  requireStaff(a);q=db(env,'UPDATE events SET removed=1,revision=revision+1,updated=? WHERE id=? AND removed=0',now,e.id);
 }else fail(400,'Unknown event action.');
 const out=await env.EVENTS_DB.batch([q,audit(env,a,b.action,e.id,{},true)]);ensureChanged(out[0]);
}
async function reportResolve(env,a,b){
 requireStaff(a);const id=identifier(b.id);
 const q=db(env,'UPDATE reports SET resolved=?,resolved_by=? WHERE id=? AND resolved IS NULL',Date.now(),a.id,id);
 const out=await env.EVENTS_DB.batch([q,audit(env,a,'report.resolve',id,{},true)]);ensureChanged(out[0])
}
async function action(request,env,a,url){
 requireAccount(a);check(request.headers.get('Content-Type')?.split(';')[0]==='application/json','Expected JSON.');
 let b;try{b=JSON.parse(new TextDecoder().decode(await boundedBody(request,65536)))}catch(e){if(e instanceof Failure)throw e;fail(400,'Malformed JSON.')}
 check(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request.');
 let savedEventId;
 switch(b.action){
  case 'event.save':savedEventId=await saveEvent(env,a,b);break;
  case 'event.cancel':case 'event.feature':case 'event.remove':case 'event.update':case 'rsvp':case 'report.create':await eventAction(env,a,b);break;
  case 'report.resolve':await reportResolve(env,a,b);break;
  case 'entry.save':await saveEntry(env,a,b);break;
  case 'historical.entry.save':await saveHistoricalEntry(env,a,b);break;
  case 'entry.withdraw':await withdrawEntry(env,a,b);break;
  case 'ballot.save':await ballot(env,a,b);break;
  case 'competition.settings':await settings(env,a,b);break;
   case 'competition.featured':await featured(env,a,b);break;
   case 'banner.save':await saveBanner(env,a,b);break;
   case 'reminder.preference':await changeReminder(env,a,b,check);break;
   case 'reminder.settings':await changeReminderSettings(env,a,b,check);break;
   case 'reminder.test':await sendTestReminder(env,a,check);return json({ok:true});
   case 'reminder.test.schedule':return json({ok:true,test:await queueScheduledTest(env,a,check)});
   case 'reminder.news':await queueNews(env,a,b,check);break;
  case 'competition.archive':await archiveCompetition(env,a,b);break;
  case 'competition.new':await newCompetition(env,a,b);break;
  default:fail(400,'Unknown action.')
 }
 return json({...await state(env,a,url.searchParams.get('staff')==='1'),...(savedEventId?{savedEventId}:{})});
}
export default {
 async scheduled(controller,env,ctx){await runReminders(env)},
 async fetch(request,env){
  try{
   const url=new URL(request.url);
   check(url.hostname===HOST&&url.pathname.startsWith(PREFIX),'Not found.',404);
   const origin=request.headers.get('Origin');
   check(!origin||origin===SITE,'Forbidden origin.',403);
   const route=url.pathname.slice(PREFIX.length);
   if(request.method==='OPTIONS'){check(origin===SITE,'Forbidden origin.',403);return new Response(null,{status:204,headers:headers()})}
   if(request.method==='POST'){check(origin===SITE,'Forbidden origin.',403);check(route==='action'||route==='media','Not found.',404);const a=await account(request,env);return route==='action'?await action(request,env,a,url):await upload(request,env,a)}
   check(request.method==='GET','Method not allowed.',405);
   if(route.startsWith('media/'))return await serveMedia(env,route.slice(6));
   check(route==='state'||route==='roadmap'||route==='notification-news'||route==='reminder-test-status','Not found.',404);
   const a=await account(request,env);
   if(route==='notification-news')return json(await notificationNewsState(env,a,check));
   if(route==='reminder-test-status')return json({ok:true,test:await scheduledTestStatus(env,a,check)});
   return json(route==='roadmap'?await roadmap(env,a):await state(env,a,url.searchParams.get('staff')==='1'));
  }catch(e){if(e instanceof Failure)return json({error:e.message},e.code);console.error('Events preview:',e?.name||'Error',e?.message||'Unknown error');return json({error:'Events service unavailable.'},503)}
 }
};




