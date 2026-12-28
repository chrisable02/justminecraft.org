// JMC auth Worker add-on. Append this function to the current Worker.
// Inside its fetch handler, after URL declaration and before fallback routing:
// if (url.pathname.startsWith('/staff/ledger/')) return staffLedger(request,env,url);
// Required encrypted Worker secrets: JMC_LEDGER_TOKEN, JMC_LEDGER_ACCESS_ID, JMC_LEDGER_ACCESS_SECRET.
// Keep the tunnel hostname protected by a Cloudflare Access Service Auth policy.
async function staffLedger(request,env,url){
  const site=String(env.SITE_URL||'https://justminecraft.org').replace(/\/$/,''),origin=request.headers.get('Origin');
  const reply=(data,status=200)=>{
    const h=corsHeaders(env);h.set('Content-Type','application/json; charset=utf-8');h.set('Cache-Control','private, no-store');h.set('X-Content-Type-Options','nosniff');h.set('Vary','Origin');
    return new Response(JSON.stringify(data),{status,headers:h});
  };
  if(origin&&origin!==site)return reply({error:'Forbidden origin'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:corsHeaders(env)});
  if(request.method!=='GET')return reply({error:'Read only'},405);
  const route=url.pathname.slice('/staff/ledger'.length);
  if(!/^\/(health|meta|search|live|action\/[0-9]{1,10})$/.test(route))return reply({error:'Not found'},404);
  if(url.search.length>3500)return reply({error:'Request too large'},400);
  const verify=async()=>{
    const session=await getSessionUser(request,env);
    if(!session)return {error:'Login required',status:401};
    if(!env.JMC_SESSIONS)return {error:'Session cache binding unavailable',status:503};
    const cacheKey='ledger:staff:'+env.DISCORD_GUILD_ID+':'+session.id;
    const cooldownKey='news:discord:cooldown:'+env.DISCORD_GUILD_ID;
    // Only cache a successful, server-verified staff result for 60 seconds.
    try{
      const cached=await env.JMC_SESSIONS.get(cacheKey,'json');
      if(cached&&cached.expires>Date.now()&&cached.id===session.id&&cached.member){
        return {session,member:cached.member};
      }
    }catch(e){console.error('Ledger cache read failed',e)}
    try{
      const cooldown=Number(await env.JMC_SESSIONS.get(cooldownKey)||0);
      if(cooldown>Date.now())return {error:'Discord rate limit active; please retry shortly',status:503};
    }catch(e){console.error('Ledger cooldown read failed',e)}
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
        catch(e){console.error('Ledger cooldown write failed',e)}
        console.warn('Ledger Discord rate limited; retry after seconds:',wait);
      }
      return response;
    };
    const membershipResponse=await check(DISCORD_API+'/guilds/'+env.DISCORD_GUILD_ID+'/members/'+encodeURIComponent(session.id));
    if(membershipResponse.status===404)return {error:'Discord account is not in JMC',status:403};
    if(!membershipResponse.ok){
      console.error('Ledger membership lookup failed',membershipResponse.status);
      return {error:'Discord membership verification temporarily unavailable',status:503};
    }
    const member=await membershipResponse.json();
    const roles=await check(DISCORD_API+'/guilds/'+env.DISCORD_GUILD_ID+'/roles');
    if(!roles.ok){
      console.error('Ledger role lookup failed',roles.status);
      return {error:'Role verification unavailable',status:503};
    }
    const all=await roles.json();
    if(!all.some(role=>member.roles.includes(role.id)&&['Admin','Super Admin','Moderator','Helper'].includes(role.name)))return {error:'Staff only',status:403};
    const safeMember={nick:member.nick||null,admin:all.some(role=>member.roles.includes(role.id)&&['Admin','Super Admin'].includes(role.name))};
    try{await env.JMC_SESSIONS.put(cacheKey,JSON.stringify({id:session.id,member:safeMember,expires:Date.now()+60000}),{expirationTtl:60})}
    catch(e){console.error('Ledger cache write failed',e)}
    return {session,member:safeMember};
  };

  try {
    const staff=await verify();
    if(staff.error)return reply({error:staff.error},staff.status);
    const actor=String(staff.session.id);
    if(!/^\d{5,25}$/.test(actor))return reply({error:'Invalid staff session'},403);
    if(!/^[a-f0-9]{64}$/.test(env.JMC_LEDGER_TOKEN||'')||!env.JMC_LEDGER_ACCESS_ID||!env.JMC_LEDGER_ACCESS_SECRET)
      return reply({error:'Ledger backend is not configured'},503);
    const upstream=new URL('https://ledger-api.justminecraft.org'+route);
    upstream.search=url.search;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
    try {
      const response=await fetch(upstream,{method:'GET',redirect:'error',cache:'no-store',signal:controller.signal,headers:{
        Authorization:'Bearer '+env.JMC_LEDGER_TOKEN,
        'X-JMC-Staff':actor,
        'CF-Access-Client-Id':env.JMC_LEDGER_ACCESS_ID,
        'CF-Access-Client-Secret':env.JMC_LEDGER_ACCESS_SECRET
      }});
      if(![200,400,404,429,503].includes(response.status)||!(response.headers.get('Content-Type')||'').includes('application/json'))
        return reply({error:'Ledger backend unavailable'},503);
      const body=await response.text();
      if(body.length>2500000)return reply({error:'Ledger response too large'},503);
      return reply(JSON.parse(body),response.status);
    }finally{clearTimeout(timeout);}
  }catch(e){console.error('Ledger proxy request failed');return reply({error:'Ledger service unavailable'},503);}
}
