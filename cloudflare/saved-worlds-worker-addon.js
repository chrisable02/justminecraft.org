// Append to jmc-auth Worker. In fetch after URL declaration:
// if (url.pathname === '/staff/worlds' || url.pathname.startsWith('/staff/worlds/')) return staffWorlds(request,env,url);
async function staffWorlds(request,env,url){
const site=String(env.SITE_URL||'').replace(/\/$/,''),origin=request.headers.get('Origin'),method=request.method;
const reply=(data,status=200)=>{const h=corsHeaders(env);h.set('Content-Type','application/json');h.set('Cache-Control','no-store');return new Response(JSON.stringify(data),{status,headers:h})};
if(origin&&origin!==site)return reply({error:'Forbidden origin'},403);if(method==='OPTIONS')return new Response(null,{status:204,headers:corsHeaders(env)});if(method!=='GET'&&origin!==site)return reply({error:'Origin required'},403);
  const verify=async()=>{
    const session=await getSessionUser(request,env);
    if(!session)return {error:'Login required',status:401};
    if(!env.JMC_SESSIONS)return {error:'Session cache binding unavailable',status:503};
    const cacheKey='worlds:staff:'+env.DISCORD_GUILD_ID+':'+session.id;
    const cooldownKey='news:discord:cooldown:'+env.DISCORD_GUILD_ID;
    // Only cache a successful, server-verified staff result for 60 seconds.
    try{
      const cached=await env.JMC_SESSIONS.get(cacheKey,'json');
      if(cached&&cached.expires>Date.now()&&cached.id===session.id&&cached.member){
        return {session,member:cached.member};
      }
    }catch(e){console.error('News cache read failed',e)}
    try{
      const cooldown=Number(await env.JMC_SESSIONS.get(cooldownKey)||0);
      if(cooldown>Date.now())return {error:'Discord rate limit active; please retry shortly',status:503};
    }catch(e){console.error('News cooldown read failed',e)}
    const check=async(endpoint)=>{
      const response=await fetch(endpoint,{headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN}});
      if(response.status===429){
        let wait=60;
        const retryHeader=Number(response.headers.get('Retry-After'));
        if(Number.isFinite(retryHeader)&&retryHeader>0)wait=retryHeader;
        else try{
          const body=await response.json();
          if(Number.isFinite(Number(body.retry_after)))wait=Number(body.retry_after);
        }catch{}
        wait=Math.max(1,Math.min(Math.ceil(wait),3600));
        try{await env.JMC_SESSIONS.put(cooldownKey,String(Date.now()+wait*1000),{expirationTtl:Math.max(60,wait)})}
        catch(e){console.error('News cooldown write failed',e)}
        console.warn('News Discord rate limited; retry after seconds:',wait);
      }
      return response;
    };
    const membershipResponse=await check(DISCORD_API+'/guilds/'+env.DISCORD_GUILD_ID+'/members/'+encodeURIComponent(session.id));
    if(membershipResponse.status===404)return {error:'Discord account is not in JMC',status:403};
    if(!membershipResponse.ok){
      console.error('News membership lookup failed',membershipResponse.status);
      return {error:'Discord membership verification temporarily unavailable',status:503};
    }
    const member=await membershipResponse.json();
    const roles=await check(DISCORD_API+'/guilds/'+env.DISCORD_GUILD_ID+'/roles');
    if(!roles.ok){
      console.error('News role lookup failed',roles.status);
      return {error:'Role verification unavailable',status:503};
    }
    const all=await roles.json();
    if(!all.some(role=>member.roles.includes(role.id)&&['Admin','Super Admin','Moderator','Helper'].includes(role.name)))return {error:'Staff only',status:403};
    const safeMember={nick:member.nick||null,admin:all.some(role=>member.roles.includes(role.id)&&['Admin','Super Admin'].includes(role.name))};
    try{await env.JMC_SESSIONS.put(cacheKey,JSON.stringify({id:session.id,member:safeMember,expires:Date.now()+60000}),{expirationTtl:60})}
    catch(e){console.error('News cache write failed',e)}
    return {session,member:safeMember};
  };

try{const staff=await verify();if(staff.error)return reply({error:staff.error},staff.status);const db=env.NEWS_DB;if(!db)return reply({error:'Database unavailable'},503);const id=String(staff.session.id),admin=!!staff.member.admin;const list=async()=>{const r=await db.prepare('SELECT * FROM saved_worlds ORDER BY created DESC,id DESC LIMIT 1000').all();return reply({worlds:r.results.map(v=>({...v,canEdit:admin||v.author_id===id}))})};const notesPath=url.pathname.match(/^\/staff\/worlds\/(\d+)\/notes(?:\/(\d+))?$/);if(notesPath){const world=notesPath[1],note=notesPath[2];if(!await db.prepare('SELECT id FROM saved_worlds WHERE id=?').bind(world).first())return reply({error:'World not found'},404);const notes=async()=>{const r=await db.prepare('SELECT * FROM saved_world_notes WHERE world_id=? ORDER BY created,id LIMIT 500').bind(world).all();return reply({notes:r.results.map(v=>({...v,canEdit:admin||v.author_id===id}))})};if(method==='GET')return notes();if(method==='POST'&&!note){const x=await request.json();if(typeof x.body!=='string'||!x.body.trim()||x.body.length>2000)return reply({error:'Invalid note'},400);await db.prepare('INSERT INTO saved_world_notes(world_id,body,author_id,author_name,created) VALUES(?,?,?,?,?)').bind(world,x.body.trim(),id,staff.member.nick||staff.session.global_name||staff.session.username,Date.now()).run();return notes()}if(!note)return reply({error:'Method not allowed'},405);const n=await db.prepare('SELECT author_id FROM saved_world_notes WHERE id=? AND world_id=?').bind(note,world).first();if(!n)return reply({error:'Note not found'},404);if(!admin&&n.author_id!==id)return reply({error:'Not permitted'},403);if(method==='DELETE')await db.prepare('DELETE FROM saved_world_notes WHERE id=? AND world_id=?').bind(note,world).run();else if(method==='PATCH'){const x=await request.json();if(typeof x.body!=='string'||!x.body.trim()||x.body.length>2000)return reply({error:'Invalid note'},400);await db.prepare('UPDATE saved_world_notes SET body=?,updated=? WHERE id=? AND world_id=?').bind(x.body.trim(),Date.now(),note,world).run()}else return reply({error:'Method not allowed'},405);return notes()}if(method==='GET')return list();if(method==='POST'&&url.pathname==='/staff/worlds'){const x=await request.json();if(typeof x.seed!=='string'||!/^[-]?\d{1,19}$/.test(x.seed)||BigInt(x.seed)<-(1n<<63n)||BigInt(x.seed)>=(1n<<63n)||!Number.isInteger(x.border)||x.border<0||x.border>30000000||![-1,0,1].includes(x.dim)||typeof x.name!=='string'||!x.name.trim()||x.name.length>100)return reply({error:'Invalid world'},400);await db.prepare('INSERT INTO saved_worlds(seed,border,dim,name,author_id,author_name,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(seed,border,dim) DO NOTHING').bind(x.seed,x.border,x.dim,x.name.trim(),id,staff.member.nick||staff.session.global_name||staff.session.username,Date.now()).run();return list()}const m=url.pathname.match(/^\/staff\/worlds\/(\d+)$/);if(!m)return reply({error:'Not found'},404);const row=await db.prepare('SELECT author_id FROM saved_worlds WHERE id=?').bind(m[1]).first();if(!row)return reply({error:'Not found'},404);if(!admin&&row.author_id!==id)return reply({error:'Not permitted'},403);if(method==='DELETE')await db.prepare('DELETE FROM saved_worlds WHERE id=?').bind(m[1]).run();else if(method==='PATCH'){const x=await request.json();if(typeof x.name!=='string'||!x.name.trim()||x.name.length>100)return reply({error:'Invalid name'},400);await db.prepare('UPDATE saved_worlds SET name=? WHERE id=?').bind(x.name.trim(),m[1]).run()}else return reply({error:'Method not allowed'},405);return list()}catch(e){console.error('Saved worlds',e);return reply({error:'Saved worlds unavailable'},503)}
}