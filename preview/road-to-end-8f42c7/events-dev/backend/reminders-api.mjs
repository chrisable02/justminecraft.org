import {CATEGORIES} from './notification-categories.mjs';
import {remindersConfigured,verifyReminderBot,scheduledTestStatus} from './reminders.mjs';
const db=(env,s,...args)=>env.EVENTS_DB.prepare(s).bind(...args);
const first=(env,s,...args)=>db(env,s,...args).first();
const all=async(env,s,...args)=>(await db(env,s,...args).all()).results;
const run=(env,s,...args)=>db(env,s,...args).run();
export async function reminderState(env,a,staff){
 if(!a)return undefined;
 const settings=await first(env,'SELECT * FROM reminder_settings WHERE id=1');
 const rows=await all(env,'SELECT target FROM reminder_preferences WHERE account_id=?',a.id);
 const r={categoriesVersion:2,enabled:!!settings.enabled,configured:remindersConfigured(env),targets:rows.map(r=>r.target),longMinutes:settings.long_minutes,shortMinutes:settings.short_minutes,votingMinutes:settings.voting_minutes};
 if(staff&&a.isStaff&&a.id==='439974580665188363'){const runtime=await first(env,'SELECT last_run,last_status FROM reminder_runtime WHERE id=1');r.admin={canTest:true,canScheduleTest:true,scheduledTest:await scheduledTestStatus(env,a,()=>{}),revision:settings.revision,lastRun:runtime.last_run,lastStatus:runtime.last_status}}
 return r
}
export async function changeReminder(env,a,b,check){
 check(a,'Sign in to JMC.',401);
 check(typeof b.enabled==='boolean','Invalid preference.');
 const t=b.target;
 check(t==='all'||CATEGORIES.includes(t)||typeof t==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(t),'Invalid reminder.');
 if(!b.enabled){
  if(t==='all')await run(env,'DELETE FROM reminder_preferences WHERE account_id=?',a.id);
  else await run(env,'DELETE FROM reminder_preferences WHERE account_id=? AND target=?',a.id,t);
  return
 }
 check(a.canAttend,'Active Whitelisted membership required.',403);
 check(t!=='all','Choose a specific reminder.');
 if(!CATEGORIES.includes(t)){
  const eligible=await first(env,'SELECT 1 AS yes FROM events e JOIN rsvp r ON e.id=r.event_id AND r.account_id=? WHERE e.id=? AND e.removed=0 AND e.cancel=0 AND e.start>?',a.id,t,Date.now());
  check(eligible,'RSVP to this upcoming event before subscribing.',409)
 }
 await run(env,'INSERT INTO reminder_preferences(account_id,target,created) VALUES(?,?,?) ON CONFLICT(account_id,target) DO NOTHING',a.id,t,Date.now())
}
export async function changeReminderSettings(env,a,b,check){
 check(a?.isStaff,'Owner permission required.',403);
 check(typeof b.enabled==='boolean','Invalid setting.');
 check(!b.enabled||remindersConfigured(env),'Configure the JMC bot before enabling reminders.',409);
 const valid=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 check(valid(b.longMinutes,60,10080)&&valid(b.shortMinutes,5,60)&&b.longMinutes>b.shortMinutes&&valid(b.votingMinutes,5,1440)&&valid(b.revision,1,Number.MAX_SAFE_INTEGER),'Invalid reminder times.');
 if(b.enabled)check(await verifyReminderBot(env),'Could not verify the configured JMC bot and server. Delivery remains unchanged.',409);
 const r=await run(env,'UPDATE reminder_settings SET enabled=?,long_minutes=?,short_minutes=?,voting_minutes=?,revision=revision+1 WHERE id=1 AND revision=?',+b.enabled,b.longMinutes,b.shortMinutes,b.votingMinutes,b.revision);
 check(r.meta.changes===1,'Reminder settings changed. Refresh and try again.',409);
 if(!b.enabled)await run(env,"UPDATE reminder_deliveries SET status='skipped' WHERE account_id=? AND kind='test' AND target='owner' AND slot='scheduled' AND status='retry' AND EXISTS(SELECT 1 FROM reminder_settings WHERE id=1 AND enabled=0)",a.id)
}


