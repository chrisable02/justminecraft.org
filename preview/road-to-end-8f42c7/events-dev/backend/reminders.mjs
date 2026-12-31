// Discord delivery only. Never enumerate or message the guild membership list.
const SITE='https://justminecraft.org';
const DISCORD='https://discord.com/api/v10';
const MIN=60000;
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
const dueSQL=`WITH slots(kind,slot,lead) AS (
 SELECT 'event','long',long_minutes FROM reminder_settings WHERE id=1 AND enabled=1
 UNION ALL SELECT 'event','short',short_minutes FROM reminder_settings WHERE id=1 AND enabled=1
 UNION ALL SELECT 'voting','close',voting_minutes FROM reminder_settings WHERE id=1 AND enabled=1
), candidates AS (
 SELECT p.account_id,s.kind,e.id AS target,e.start AS deadline,s.slot,s.lead,e.name AS title
 FROM reminder_preferences p JOIN events e ON p.target=e.id JOIN rsvp r ON r.event_id=e.id AND r.account_id=p.account_id
 JOIN slots s ON s.kind='event' WHERE e.removed=0 AND e.cancel=0
 UNION ALL
 SELECT p.account_id,s.kind,c.id,c.end,s.slot,s.lead,c.title
 FROM reminder_preferences p JOIN competitions c ON p.target='official' AND c.event_id IS NULL AND c.archived=0
 JOIN slots s ON s.kind='voting' WHERE c.phase='Auto' AND c.base<=? AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.competition_id=c.id AND b.voter=p.account_id)
) SELECT j.* FROM candidates j LEFT JOIN reminder_deliveries d ON d.account_id=j.account_id AND d.kind=j.kind AND d.target=j.target AND d.deadline=j.deadline AND d.slot=j.slot
 WHERE j.deadline>? AND j.deadline-j.lead*60000<=? AND j.deadline-j.lead*60000>=?-3600000
 AND (j.slot<>'long' OR j.deadline-? > 3600000)
 AND (d.status IS NULL OR d.status='retry' AND d.next_attempt<=?) ORDER BY j.deadline,j.slot,j.account_id LIMIT 4`;
async function stillEligible(env,j,n){
 if(j.deadline<=n)return false;
 const lead=j.slot==='long'?'s.long_minutes':'s.short_minutes';
 if(j.kind==='event')return !!await first(env,`SELECT 1 AS yes FROM events e JOIN rsvp r ON r.event_id=e.id AND r.account_id=? JOIN reminder_preferences p ON p.account_id=r.account_id AND p.target=e.id JOIN reminder_settings s ON s.id=1 AND s.enabled=1 WHERE e.id=? AND e.start=? AND e.removed=0 AND e.cancel=0 AND ? BETWEEN e.start-${lead}*60000 AND e.start-${lead}*60000+3600000 AND (?<>'long' OR e.start-?>3600000)`,j.account_id,j.target,j.deadline,n,j.slot,n);
 return !!await first(env,`SELECT 1 AS yes FROM competitions c JOIN reminder_preferences p ON p.target='official' AND p.account_id=? JOIN reminder_settings s ON s.id=1 AND s.enabled=1 WHERE c.id=? AND c.end=? AND c.event_id IS NULL AND c.archived=0 AND c.phase='Auto' AND c.base<=? AND ? BETWEEN c.end-s.voting_minutes*60000 AND c.end-s.voting_minutes*60000+3600000 AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.competition_id=c.id AND b.voter=p.account_id)`,j.account_id,j.target,j.deadline,n,n)
}
function message(j){
 const time=Math.floor(j.deadline/1000);
 return j.kind==='event'?'JMC event reminder: '+safeTitle(j.title)+' starts <t:'+time+':R> (<t:'+time+':f>).\n'+SITE+'/events/#event/'+j.target+'\nManage your reminders: '+SITE+'/events/#notifications':
 'JMC voting reminder: '+safeTitle(j.title)+' closes <t:'+time+':R> (<t:'+time+':f>).\n'+SITE+'/events/#voting\nManage your reminders: '+SITE+'/events/#notifications'
}
export async function runReminders(env,now=Date.now()){
 if(!usable(env))return;
 const settings=await config(env);if(!settings.enabled)return;
 const runtime=await first(env,'SELECT * FROM reminder_runtime WHERE id=1');if(runtime.blocked_until>now)return;
 const jobs=await all(env,dueSQL,now,now,now,now,now,now);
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
  const claim=await run(env,`INSERT INTO reminder_deliveries(account_id,kind,target,deadline,slot,status,created) VALUES(?,?,?,?,?,'claimed',?)
   ON CONFLICT(account_id,kind,target,deadline,slot) DO UPDATE SET status='claimed' WHERE status='retry' AND next_attempt<=?`,...keys(j),now,now);
  if(claim.meta.changes!==1)continue;
  let stage='membership';
  try{
   const member=await discord(env,'/guilds/'+env.JMC_REMINDER_GUILD_ID+'/members/'+j.account_id);
   if(member.user?.id!==j.account_id||member.user?.bot||member.pending||!Array.isArray(member.roles)||member.roles.some(r=>roleIds.has(r))||(!member.roles.some(r=>allowedRoleIds.has(r))&&!(j.account_id==='439974580665188363'&&member.roles.some(r=>ownerRoleIds.has(r))))||(member.communication_disabled_until&&Date.parse(member.communication_disabled_until)>Date.now())){await update(env,j,'skipped');continue}
   if(!await stillEligible(env,j,Date.now())){await update(env,j,'skipped');continue}
   stage='channel';
   const dm=await discord(env,'/users/@me/channels',{recipient_id:j.account_id});
   if(!SNOW.test(dm.id||'')||dm.type!==1||!dm.recipients?.some(r=>r.id===j.account_id)){await update(env,j,'failed');continue}
   if(!await stillEligible(env,j,Date.now())){await update(env,j,'skipped');continue}
   stage='message';
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(keys(j).join(':'))));
   const nonce=Array.from(digest.slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');
   await discord(env,'/channels/'+dm.id+'/messages',{content:message(j),allowed_mentions:{parse:[]},flags:4,nonce,enforce_nonce:true});
   await update(env,j,'sent');
  }catch(e){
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
 await run(env,"DELETE FROM reminder_preferences WHERE target<>'official' AND EXISTS(SELECT 1 FROM events e WHERE e.id=reminder_preferences.target AND (e.removed=1 OR e.cancel=1 OR e.start+e.duration*60000<?))",now-86400000);
}
export {usable as remindersConfigured};
