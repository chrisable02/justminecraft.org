import {publicationCandidates,eligiblePublication,publicationDetails,publishedNews} from './notification-categories.mjs';
// Discord delivery only. Never enumerate or message the guild membership list.
const SITE='https://justminecraft.org';
const DISCORD='https://discord.com/api/v10';
const MIN=60000;
const OWNER='439974580665188363';
const TEST_WINDOW=30*MIN;
const isScheduledTest=j=>j.kind==='test'&&j.target==='owner'&&j.slot==='scheduled'&&j.account_id===OWNER;
const SNOW=/^\d{15,22}$/;
const db=(env,s,...args)=>env.EVENTS_DB.prepare(s).bind(...args);
const first=(env,s,...args)=>db(env,s,...args).first();
const all=async(env,s,...args)=>(await db(env,s,...args).all()).results;
const run=(env,s,...args)=>db(env,s,...args).run();
const usable=env=>!!(env.JMC_REMINDER_BOT_TOKEN&&SNOW.test(env.JMC_REMINDER_BOT_ID||'')&&SNOW.test(env.JMC_REMINDER_GUILD_ID||''));
const keys=j=>[j.account_id,j.kind,j.target,j.deadline,j.slot];
const config=async env=>first(env,'SELECT * FROM reminder_settings WHERE id=1');
const safeTitle=t=>String(t).replace(/[\r\n\x00-\x1f\x7f]/g,' ').replace(/[\\*_~`|>\[\]<>]/g,'').slice(0,100);
class DiscordError extends Error{
 constructor(status,retry=0){super('Discord HTTP '+status);this.status=status;this.retry=retry}
}
async function discord(env,path,body){
 const r=await fetch(DISCORD+path,{method:body?'POST':'GET',headers:{Authorization:'Bot '+env.JMC_REMINDER_BOT_TOKEN,'Content-Type':'application/json','User-Agent':'DiscordBot (https://justminecraft.org, 1.0)'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});
 if(!r.ok){let retry=0;if(r.status===429){const b=await r.json().catch(()=>({}));retry=Math.min(3600,Math.max(5,Number(b.retry_after)||Number(r.headers.get('Retry-After'))||60))*1000}throw new DiscordError(r.status,retry)}
 return r.json()
}
export async function verifyReminderBot(env){
 if(!usable(env))return false;
 try{const bot=await discord(env,'/users/@me');if(bot.id!==env.JMC_REMINDER_BOT_ID||!bot.bot)return false;
 const guild=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID);return guild.id===env.JMC_REMINDER_GUILD_ID}catch{return false}
}
const update=async(env,j,status,next=0)=>run(env,'UPDATE reminder_deliveries SET status=?,next_attempt=? WHERE account_id=? AND kind=? AND target=? AND deadline=? AND slot=? AND status=\'claimed\'',status,next,...keys(j));
const pause=async(env,n,message)=>run(env,'UPDATE reminder_runtime SET blocked_until=max(blocked_until,?),last_status=? WHERE id=1',n,message);
const stamp=async(env,n,message)=>run(env,'UPDATE reminder_runtime SET last_run=?,last_status=? WHERE id=1',n,message);
// Explicit owner-only diagnostic. It never creates a publication, an event, or a subscription.
export async function sendTestReminder(env,a,check){
 check(a?.isStaff&&a.id===OWNER,'Owner permission required.',403);
 check(usable(env),'Configure the JMC Discord bot first.',409);
 const settings=await config(env);
 check(settings?.enabled,'Enable Discord delivery first.',409);
 const now=Date.now(),j={account_id:OWNER,kind:'test',target:'owner',deadline:now,slot:'manual'};
 // One attempt per minute, including ambiguous network failures, with an atomic D1 claim.
 const claim=await run(env,`INSERT INTO reminder_deliveries(account_id,kind,target,deadline,slot,status,created)
 SELECT ?,?,?,?,?,'claimed',? WHERE NOT EXISTS(SELECT 1 FROM reminder_deliveries WHERE account_id=? AND kind='test' AND created>?)`,...keys(j),now,OWNER,now-MIN);
 check(claim.meta.changes===1,'Wait one minute before sending another test.',429);
 let stage='verify',success=false,error='Could not verify the JMC bot or membership.',code=503;
 try{
  const bot=await discord(env,'/users/@me');
  if(bot.id!==env.JMC_REMINDER_BOT_ID||!bot.bot)throw Error('bot mismatch');
  const guild=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID);
  if(guild.id!==env.JMC_REMINDER_GUILD_ID)throw Error('guild mismatch');
  const roles=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles');
  const permitted=new Set(roles.filter(r=>['Admin','Moderator','Helper'].includes(r.name)).map(r=>r.id));
  const timeout=new Set(roles.filter(r=>['timeout','timedout'].includes(String(r.name).toLowerCase().replace(/[\s_-]+/g,''))).map(r=>r.id));
  const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+OWNER);
  if(member.user?.id!==OWNER||member.user?.bot||member.pending||!Array.isArray(member.roles)||!member.roles.some(r=>permitted.has(r))||member.roles.some(r=>timeout.has(r))||(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>Date.now()))throw Error('membership invalid');
  stage='channel';
  const dm=await discord(env,'/users/@me/channels',{recipient_id:OWNER});
  if(!SNOW.test(dm.id||'')||dm.type!==1||!Array.isArray(dm.recipients)||dm.recipients.length!==1||dm.recipients[0]?.id!==OWNER)throw Error('recipient mismatch');
  if(!(await config(env))?.enabled)throw Error('delivery disabled');
  stage='message';
  await discord(env,'/channels/'+dm.id+'/messages',{content:'JMC test notification: Your Discord notifications are working. This is a private test sent only to your account.\nManage notifications: '+SITE+'/events/#notifications',allowed_mentions:{parse:[]},flags:4,nonce:crypto.randomUUID().replace(/-/g,'').slice(0,24),enforce_nonce:true});
  success=true;
 }catch(e){
  if(e.status===429){error='Discord is rate limiting requests. Wait before trying again.';code=429}
  else if(e.status===403||e.status===404){error='Discord could not deliver the test. Check your DM settings and server membership.';code=409}
  else if(stage==='message')error='Discord did not confirm delivery. Check your DMs before retrying.';
  else if(stage==='channel')error='Could not verify your private Discord DM channel.';
 }
 await update(env,j,success?'sent':'failed');
 check(success,error,code);
}
// Schedule a single private diagnostic through the same production cron and delivery claim.
export async function scheduledTestStatus(env,a,check,now=Date.now()){
 check(a?.isStaff&&a.id===OWNER,'Owner permission required.',403);
 const j=await first(env,"SELECT deadline,status,created FROM reminder_deliveries WHERE account_id=? AND kind='test' AND target='owner' AND slot='scheduled' ORDER BY created DESC LIMIT 1",OWNER);
 if(!j)return null;
 const expired=j.deadline+TEST_WINDOW<=now;
 const status=j.status==='retry'?(expired?'expired':'queued'):j.status==='claimed'?(expired?'unconfirmed':'sending'):j.status;
 return {due:j.deadline,status,created:j.created};
}
export async function queueScheduledTest(env,a,check){
 check(a?.isStaff&&a.id===OWNER,'Owner permission required.',403);
 check(usable(env),'Configure the JMC Discord bot first.',409);
 const now=Date.now(),deadline=now+MIN;
 // Existing delivery table is the queue; retry means a job waiting for its first attempt.
 // In a single write, require enabled delivery and no pending/ambiguous scheduled test.
 const result=await run(env,`INSERT INTO reminder_deliveries(account_id,kind,target,deadline,slot,status,created,next_attempt)
 SELECT ?,'test','owner',?,'scheduled','retry',?,?
 WHERE EXISTS(SELECT 1 FROM reminder_settings WHERE id=1 AND enabled=1)
 AND NOT EXISTS(SELECT 1 FROM reminder_deliveries WHERE account_id=? AND kind='test' AND
 (created>? OR (target='owner' AND slot='scheduled' AND status IN('retry','claimed') AND deadline>?)))`,
 OWNER,deadline,now,deadline,OWNER,now-MIN,now-TEST_WINDOW);
 check(result.meta.changes===1,'Enable Discord delivery and wait for any pending test to finish before scheduling another.',409);
 return scheduledTestStatus(env,a,check,now);
}
const dueSQL=`WITH slots(kind,slot,lead) AS (
 SELECT 'event','long',long_minutes FROM reminder_settings WHERE id=1 AND enabled=1
 UNION ALL SELECT 'event','short',short_minutes FROM reminder_settings WHERE id=1 AND enabled=1
 UNION ALL SELECT 'voting','close',voting_minutes FROM reminder_settings WHERE id=1 AND enabled=1
 UNION ALL SELECT 'community-voting','close',voting_minutes FROM reminder_settings WHERE id=1 AND enabled=1
), timed AS (
 SELECT DISTINCT p.account_id,s.kind,e.id AS target,e.start AS deadline,s.slot,s.lead,e.name AS title
 FROM reminder_preferences p JOIN rsvp r ON r.account_id=p.account_id JOIN events e ON e.id=r.event_id
 JOIN slots s ON s.kind='event' WHERE (p.target=e.id OR p.target='my-events') AND e.removed=0 AND e.cancel=0
 UNION ALL
 SELECT p.account_id,s.kind,c.id,c.end,s.slot,s.lead,c.title
 FROM reminder_preferences p JOIN competitions c ON c.archived=0 AND ((p.target='official' AND c.event_id IS NULL) OR (p.target='community-voting' AND c.event_id IS NOT NULL))
 LEFT JOIN events e ON e.id=c.event_id
 JOIN slots s ON s.kind=CASE WHEN c.event_id IS NULL THEN 'voting' ELSE 'community-voting' END
 WHERE (c.event_id IS NULL OR (e.removed=0 AND e.cancel=0)) AND c.phase IN('Auto','open') AND c.base<=?
 AND EXISTS(SELECT 1 FROM entries en WHERE en.competition_id=c.id AND en.withdrawn=0)
 AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.competition_id=c.id AND b.voter=p.account_id)
), candidates AS (
 SELECT * FROM timed j WHERE j.deadline>? AND j.deadline-j.lead*60000<=? AND j.deadline-j.lead*60000>=?-3600000
 AND (j.slot<>'long' OR j.deadline-? > 3600000)
 UNION ALL
 ${publicationCandidates}
) SELECT j.* FROM candidates j LEFT JOIN reminder_deliveries d ON d.account_id=j.account_id AND d.kind=j.kind AND d.target=j.target AND d.deadline=j.deadline AND d.slot=j.slot
 WHERE (d.status IS NULL OR d.status='retry' AND d.next_attempt<=?)
 ORDER BY CASE WHEN j.slot='publication' THEN 1 ELSE 0 END,j.deadline,j.slot,j.account_id LIMIT 4`;
async function stillEligible(env,j,n){
 if(isScheduledTest(j))return !!await first(env,`SELECT 1 AS yes FROM reminder_deliveries d JOIN reminder_settings s ON s.id=1 AND s.enabled=1 WHERE d.account_id=? AND d.kind='test' AND d.target='owner' AND d.slot='scheduled' AND d.deadline=? AND d.status IN('retry','claimed') AND d.deadline<=? AND d.deadline>?`,OWNER,j.deadline,n,n-TEST_WINDOW);
 if(j.deadline<=n)return false;
 if(j.slot==='publication')return eligiblePublication(env,j,n);
 const lead=j.slot==='long'?'s.long_minutes':'s.short_minutes';
 if(j.kind==='event')return !!await first(env,`SELECT 1 AS yes FROM events e JOIN rsvp r ON r.event_id=e.id AND r.account_id=? JOIN reminder_preferences p ON p.account_id=r.account_id AND (p.target=e.id OR p.target='my-events') JOIN reminder_settings s ON s.id=1 AND s.enabled=1 WHERE e.id=? AND e.start=? AND e.removed=0 AND e.cancel=0 AND ? BETWEEN e.start-${lead}*60000 AND e.start-${lead}*60000+3600000 AND (?<>'long' OR e.start-?>3600000)`,j.account_id,j.target,j.deadline,n,j.slot,n);
 return !!await first(env,`SELECT 1 AS yes FROM competitions c LEFT JOIN events e ON e.id=c.event_id JOIN reminder_preferences p ON p.target=CASE WHEN c.event_id IS NULL THEN 'official' ELSE 'community-voting' END AND p.account_id=? JOIN reminder_settings s ON s.id=1 AND s.enabled=1 WHERE c.id=? AND c.end=? AND (c.event_id IS NULL OR (e.removed=0 AND e.cancel=0)) AND c.archived=0 AND c.phase IN('Auto','open') AND c.base<=? AND ? BETWEEN c.end-s.voting_minutes*60000 AND c.end-s.voting_minutes*60000+3600000 AND EXISTS(SELECT 1 FROM entries en WHERE en.competition_id=c.id AND en.withdrawn=0) AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.competition_id=c.id AND b.voter=p.account_id)`,j.account_id,j.target,j.deadline,n,n)
}
function message(j,publication){
 const time=Math.floor(j.deadline/1000),footer='\nManage notifications: '+SITE+'/events/#notifications';
 if(isScheduledTest(j))return 'JMC scheduled test notification: The automatic Discord reminder scheduler is working. This is a private test sent only to your account.'+footer;
 if(publication){
  const labels={'major-updates':'Major JMC server update','changelogs':'JMC server changelog','official-announcements':'Official JMC event','community-announcements':'New JMC community event','results':'JMC competition results are published'};
  const url=publication.source==='news'?SITE+'/news/':publication.source==='event'?SITE+'/events/#event/'+publication.target:publication.category==='results'?SITE+'/events/#past':SITE+'/events/#voting';
  return labels[j.kind]+': '+safeTitle(j.title)+'\n'+url+footer
 }
 return (j.kind==='event'?'JMC event reminder: '+safeTitle(j.title)+' starts <t:'+time+':R> (<t:'+time+':f>).\n'+SITE+'/events/#event/'+j.target:
 'JMC voting reminder: '+safeTitle(j.title)+' closes <t:'+time+':R> (<t:'+time+':f>).\n'+SITE+'/events/#voting'+(j.kind==='community-voting'?'/'+j.target:''))+footer
}
export async function runReminders(env,now=Date.now()){
 if(!usable(env))return;
 const settings=await config(env);if(!settings.enabled){
  await run(env,"UPDATE reminder_deliveries SET status='skipped' WHERE account_id=? AND kind='test' AND target='owner' AND slot='scheduled' AND status='retry' AND EXISTS(SELECT 1 FROM reminder_settings WHERE id=1 AND enabled=0)",OWNER);
  return
 }
 const runtime=await first(env,'SELECT * FROM reminder_runtime WHERE id=1');if(runtime.blocked_until>now)return;
 const scheduledTest=await first(env,`SELECT * FROM reminder_deliveries WHERE account_id=? AND kind='test' AND target='owner' AND slot='scheduled' AND status='retry' AND next_attempt<=? AND deadline<=? AND deadline>? ORDER BY created LIMIT 1`,OWNER,now,now,now-TEST_WINDOW);
 const jobs=await all(env,dueSQL,...Array(11).fill(now));
 if(scheduledTest){jobs.unshift(scheduledTest);if(jobs.length>4)jobs.pop()}
 if(!jobs.length){await stamp(env,now,'Ready');return}
 let roleIds=new Set,allowedRoleIds=new Set,ownerRoleIds=new Set;
 try{
  // Verify the exact existing bot and guild before sending anything.
  const bot=await discord(env,'/users/@me');
  if(bot.id!==env.JMC_REMINDER_BOT_ID||!bot.bot){await pause(env,now+3600000,'Bot ID mismatch');return}
  const roles=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/roles');
  if(!Array.isArray(roles))throw Error('Unable to verify guild roles');
  allowedRoleIds=new Set(roles.filter(r=>String(r.name).trim().toLowerCase()==='whitelisted').map(r=>r.id));
  ownerRoleIds=new Set(roles.filter(r=>['Admin','Moderator','Helper'].includes(r.name)).map(r=>r.id));
  roleIds=new Set(roles.filter(r=>['timeout','timedout'].includes(String(r.name).toLowerCase().replace(/[\s_-]+/g,''))).map(r=>r.id));
 }catch(e){await pause(env,now+(e.retry||3600000),'Bot or guild verification failed');return}
 for(const j of jobs){
  if(!SNOW.test(j.account_id)||!await stillEligible(env,j,Date.now()))continue;
  const scheduled=isScheduledTest(j);
  const claim=scheduled?await run(env,`UPDATE reminder_deliveries SET status='claimed' WHERE account_id=? AND kind='test' AND target='owner' AND slot='scheduled' AND deadline=? AND status='retry' AND next_attempt<=? AND deadline<=? AND deadline>? AND EXISTS(SELECT 1 FROM reminder_settings WHERE id=1 AND enabled=1)`,OWNER,j.deadline,now,now,now-TEST_WINDOW):await run(env,`INSERT INTO reminder_deliveries(account_id,kind,target,deadline,slot,status,created) SELECT ?,?,?,?,?,'claimed',? WHERE (?<>'community-announcements' OR NOT EXISTS(SELECT 1 FROM reminder_deliveries d WHERE d.account_id=? AND d.kind='community-announcements' AND d.target<>? AND d.status IN('claimed','sent') AND d.created>?))
   ON CONFLICT(account_id,kind,target,deadline,slot) DO UPDATE SET status='claimed' WHERE status='retry' AND next_attempt<=?`,...keys(j),now,j.kind,j.account_id,j.target,now-21600000,now);
  if(claim.meta.changes!==1)continue;
  let stage='membership';
  let publication=null;
  try{
   if(scheduled){
    const guild=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID);
    if(guild.id!==env.JMC_REMINDER_GUILD_ID){await update(env,j,'failed');continue}
   }
   if(j.slot==='publication'){
    publication=await publicationDetails(env,j);
    if(!publication){await update(env,j,'skipped');continue}
    if(publication.source==='event'){
     const e=await first(env,'SELECT name FROM events WHERE id=?',publication.target);if(e)j.title=e.name
    }else if(publication.source==='competition'){
     const c=await first(env,'SELECT title FROM competitions WHERE id=?',publication.target);if(c)j.title=c.title
    }else if(publication.source==='news'){
     const post=(await publishedNews(env)).find(p=>String(p.id)===publication.target);
     if(!post){await update(env,j,'skipped');continue}
     j.title=post.title;
    }
   }
   const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+j.account_id);
   if(member.user?.id!==j.account_id||member.user?.bot||member.pending||!Array.isArray(member.roles)||member.roles.some(r=>roleIds.has(r))||(scheduled?!member.roles.some(r=>ownerRoleIds.has(r)):(!member.roles.some(r=>allowedRoleIds.has(r))&&!(j.account_id===OWNER&&member.roles.some(r=>ownerRoleIds.has(r)))))||(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>Date.now())){await update(env,j,'skipped');continue}
   if(!await stillEligible(env,j,Date.now())){await update(env,j,'skipped');continue}
   stage='channel';
   const dm=await discord(env,'/users/@me/channels',{recipient_id:j.account_id});
   if(!SNOW.test(dm.id||'')||dm.type!==1||!dm.recipients?.some(r=>r.id===j.account_id)||(scheduled&&(!Array.isArray(dm.recipients)||dm.recipients.length!==1||dm.recipients[0]?.id!==OWNER))){await update(env,j,'failed');continue}
   if(!await stillEligible(env,j,Date.now())){await update(env,j,'skipped');continue}
   stage='message';
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(keys(j).join(':'))));
   const nonce=Array.from(digest.slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');
   await discord(env,'/channels/'+dm.id+'/messages',{content:message(j,publication),allowed_mentions:{parse:[]},flags:4,nonce,enforce_nonce:true});
   await update(env,j,'sent');
  }catch(e){
   if(scheduled){
    await update(env,j,e.status===403||e.status===404?'blocked':'failed');
    if(e.status===429){await pause(env,Date.now()+e.retry,'Discord rate limited');return}
    if(e.status===401){await pause(env,Date.now()+3600000,'Bot authorization failed');return}
    if(stage==='message'||!e.status){await pause(env,Date.now()+300000,'Discord temporarily unavailable');return}
    continue
   }
   if(e.status===429){await update(env,j,'retry',Date.now()+e.retry);await pause(env,Date.now()+e.retry,'Discord rate limited');return}
   if(e.status===401){await update(env,j,'retry',Date.now()+3600000);await pause(env,Date.now()+3600000,'Bot authorization failed');return}
   if(e.status===403||e.status===404){await update(env,j,'blocked');continue}
   // If a message request might have reached Discord, don't retry it and risk a duplicate.
   await update(env,j,stage==='message'?'failed':'retry',Date.now()+300000);
   if(stage==='message'||!e.status){await pause(env,Date.now()+300000,'Discord temporarily unavailable');return}
  }
 }
 await stamp(env,now,'Ready');
 // Old delivery keys are irrelevant once their deadlines are long past.
 await run(env,'DELETE FROM reminder_deliveries WHERE deadline<?',now-90*86400000);
 await run(env,"DELETE FROM reminder_preferences WHERE length(target)=36 AND EXISTS(SELECT 1 FROM events e WHERE e.id=reminder_preferences.target AND (e.removed=1 OR e.cancel=1 OR e.start+e.duration*60000<?))",now-86400000);
}
export {usable as remindersConfigured};


