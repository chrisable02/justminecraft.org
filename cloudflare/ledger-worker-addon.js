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

  try {
    const session=await getSessionUser(request,env);
    if(!session)return reply({error:'Login required'},401);
    const staff=await getStaffVerification(session,env,false,false);
    if(!staff||!staff.roles.some(role=>staff.member.roles.includes(role.id)&&['Admin','Super Admin','Moderator','Helper'].includes(role.name)))
      return reply({error:'Staff only'},403);
    const actor=String(session.id);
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
