export const CATEGORIES=['major-updates','changelogs','official-announcements','official','community-announcements','community-voting','my-events','results'];
export const NEWS_CATEGORIES=['major-updates','changelogs','official-announcements'];
const db=(env,s,...args)=>env.EVENTS_DB.prepare(s).bind(...args);
const first=(env,s,...args)=>db(env,s,...args).first();
// Read only published news through the existing service binding. No Auth/News changes.
export async function publishedNews(env){
 const resp=await env.AUTH.fetch(new Request('https://auth.justminecraft.org/news',{headers:{Origin:'https://justminecraft.org','Cache-Control':'no-store'},signal:AbortSignal.timeout(8000)}));
 if(!resp.ok)throw Error('Published news is unavailable.');
 const data=await resp.json();if(!Array.isArray(data.posts))throw Error('Published news is unavailable.');
 return data.posts.filter(p=>Number.isSafeInteger(p.id)&&p.id>0&&p.published!==0&&typeof p.title==='string').map(p=>({id:p.id,title:p.title.slice(0,140),category:String(p.category||'')}));
}
export async function queueNews(env,a,b,check){
 check(a?.isStaff,'Owner permission required.',403);
 check(NEWS_CATEGORIES.includes(b.category)&&Number.isSafeInteger(b.id)&&b.id>0,'Choose a published post and notification category.');
 const post=(await publishedNews(env)).find(p=>p.id===b.id);
 check(post,'Published news post unavailable.',404);
 const now=Date.now();
 const r=await db(env,"INSERT INTO notification_publications(id,category,target,title,created,expires,source) VALUES(?,?,?,?,?,?,'news') ON CONFLICT(id) DO NOTHING",'news:'+post.id,b.category,String(post.id),post.title,now,now+86400000).run();
 check(r.meta.changes===1,'This news post has already been queued for notification.',409);
}
export async function notificationNewsState(env,a,check){
 check(a?.isStaff,'Owner permission required.',403);
 const posts=await publishedNews(env);
 const rows=(await db(env,"SELECT target,category FROM notification_publications WHERE source='news'").all()).results;
 const sent=new Map(rows.map(r=>[Number(r.target),r.category]));
 return {posts:posts.map(p=>({...p,queued:sent.get(p.id)||null}))}
}
// A publication is only eligible for accounts that had explicitly subscribed at publication time.
// Community announcements are bounded to one in any six-hour window per recipient.
export const publicationCandidates=`
 SELECT p.account_id,n.category AS kind,n.id AS target,n.expires AS deadline,'publication' AS slot,0 AS lead,n.title
 FROM notification_publications n JOIN reminder_preferences p ON p.target=n.category AND p.created<=n.created
 WHERE n.created<=? AND n.expires>?
 AND (n.source<>'event' OR EXISTS(SELECT 1 FROM events e WHERE e.id=n.target AND e.removed=0 AND e.cancel=0 AND e.start>? AND e.owner<>p.account_id AND NOT EXISTS(SELECT 1 FROM rsvp r WHERE r.event_id=e.id AND r.account_id=p.account_id)))
 AND (n.source<>'competition' OR EXISTS(SELECT 1 FROM competitions c LEFT JOIN events e ON e.id=c.event_id WHERE c.id=n.target AND (c.event_id IS NULL OR (e.removed=0 AND e.cancel=0))
 AND ((n.category='official-announcements' AND c.archived=0 AND c.phase<>'results' AND c.end>?) OR (n.category='results' AND c.phase='results' AND (EXISTS(SELECT 1 FROM entries en WHERE en.competition_id=c.id AND en.owner=p.account_id AND en.withdrawn=0) OR EXISTS(SELECT 1 FROM ballots b WHERE b.competition_id=c.id AND b.voter=p.account_id))))))
 AND (n.category<>'community-announcements' OR NOT EXISTS(SELECT 1 FROM reminder_deliveries d WHERE d.account_id=p.account_id AND d.kind=n.category AND d.status IN('claimed','sent') AND d.target<>n.id AND d.created>? -21600000))
`;
export async function eligiblePublication(env,j,n){
 const hit=await first(env,`SELECT 1 AS yes FROM (${publicationCandidates}) x JOIN reminder_settings s ON s.id=1 AND s.enabled=1 WHERE x.account_id=? AND x.kind=? AND x.target=? AND x.deadline=?`,n,n,n,n,n,j.account_id,j.kind,j.target,j.deadline);
 return !!hit;
}
export async function publicationDetails(env,j){return first(env,'SELECT * FROM notification_publications WHERE id=?',j.target)}
