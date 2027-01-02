/* Unified design preview. Public and authorized read data can be displayed.
   Only the isolated Marketplace preview API can accept real writes. */
(()=>{
  'use strict';
  const host='https://auth.justminecraft.org';
  const marketplace='/preview/shopping-7c2e/api/';
  const fetchOriginal=window.fetch.bind(window);
  window.fetch=(input,options)=>{
    const method=String(options?.method||input?.method||'GET').toUpperCase();
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
    if(!['GET','HEAD','OPTIONS'].includes(method)&&!(url.origin===host&&url.pathname.startsWith(marketplace))){
      return Promise.resolve(new Response(JSON.stringify({error:'This is a visual preview. Live changes and checkout are disabled.',message:'This is a visual preview. Live changes and checkout are disabled.'}),{status:403,headers:{'Content-Type':'application/json'}}));
    }
    return fetchOriginal(input,options);
  };
})();
