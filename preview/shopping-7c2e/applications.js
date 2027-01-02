/* Shared applications UX for the unified preview. All storage and authorization
   are server-side; application contents are never put in local/session storage. */
(()=>{
  'use strict';
  const api='https://auth.justminecraft.org/preview/shopping-7c2e/api/applications/';
  const css='/preview/shopping-7c2e/applications.css?v=1';
  const styleRoot=root=>{if(!root.querySelector('link[data-jmc-app-style]')){const link=document.createElement('link');link.rel='stylesheet';link.href=css;link.dataset.jmcAppStyle='1';(root===document?document.head:root).append(link)}};
  const types={
    staff:{title:'Staff',heading:'Apply for Staff',prompt:'Tell us why you would like to join the JMC staff team and what you would bring to it.'},
    guide:{title:'World Guide',heading:'Apply to Be a Guide',prompt:'Tell us why you would like to help new players and share your knowledge of JMC.'},
    'event-team':{title:'Event Team',heading:'Apply to the Event Team',prompt:'Tell us why you would like to join the Event Team and what types of events you would enjoy organizing.'}
  };
  const eventSubjects={application:'Event Team Application',event_idea:'Official Event Suggestion',event_question:'Event Question',competition:'Competition or Voting Question',concern:'Report an Event Concern',other:'Other'};
  const subjectName=x=>eventSubjects[x.subject||'application']||'Event Team Application';
  const states={new:'New',in_review:'In Review',closed:'Closed'};
  const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
  const button=(txt,primary=false)=>{const b=node('button',primary?'jmc-app-action primary':'jmc-app-action',txt);b.type='button';return b};
  const wrap=(label,control)=>{const l=node('label','jmc-app-field');l.append(node('span','',label),control);return l};
  const status=(txt,err=false)=>{const p=node('p',err?'jmc-app-error':'jmc-app-note',txt);p.setAttribute('role',err?'alert':'status');return p};
  const fmt=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  async function request(route,data){
    const r=await fetch(api+route,{credentials:'include',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
    const body=await r.json().catch(()=>null);
    if(!r.ok)throw new Error(r.status===404?'Applications are not enabled on this preview yet.':body?.error||'Applications are temporarily unavailable.');
    if(!body||typeof body!=='object')throw new Error('Applications are temporarily unavailable.');
    return body;
  }
  let accessPromise=null,dialog,trigger,busy=false,openGeneration=0;
  const loadAccess=(retry=false)=>{
    if(retry)accessPromise=null;
    if(!accessPromise)accessPromise=request('access').then(a=>{
      const counts={};for(const k of ['staff','guide','event-team'])if(Number.isSafeInteger(a.counts?.[k])&&a.counts[k]>=0)counts[k]=a.counts[k];
      const x={canApply:a.canApply===true,staffAdmin:a.staffAdmin===true,eventTeamAdmin:a.eventTeamAdmin===true,eventContactEnabled:a.eventContactEnabled===true,counts};
      window.jmcApplicationAccess=x;document.dispatchEvent(new CustomEvent('jmc:application-access',{detail:x}));return x;
    }).catch(e=>{accessPromise=null;throw e});
    return accessPromise;
  };
  const close=()=>{if(!busy&&dialog?.open)dialog.close()};
  function ensureDialog(){
    if(dialog)return dialog;
    dialog=node('dialog','jmc-application-dialog');dialog.setAttribute('aria-labelledby','jmc-app-heading');
    dialog.addEventListener('cancel',e=>e.preventDefault()); // editors use explicit Cancel
    dialog.addEventListener('close',()=>{openGeneration++;dialog.replaceChildren();trigger?.focus?.();trigger=null;busy=false});
    document.body.append(dialog);return dialog;
  }
  function renderHeading(kind){const h=node('h2','',kind==='event-team'?'Contact the Event Team':types[kind].heading);h.id='jmc-app-heading';return h}
  async function openApplication(kind,from){
    if(!Object.hasOwn(types,kind)||dialog?.open)return;trigger=from;const opening=++openGeneration;
    ensureDialog().replaceChildren(renderHeading(kind),status('Checking your account…'));
    const cancel=button('Cancel');cancel.onclick=close;dialog.append(cancel);dialog.showModal();
    let a,previewOnly=false;
    try{a=await loadAccess()}catch(e){if(e.message==='Applications are not enabled on this preview yet.'){previewOnly=true;a={canApply:true}}else{if(dialog.open&&opening===openGeneration)dialog.replaceChildren(renderHeading(kind),status(e.message,true),cancel);return}}
    if(!dialog.open||opening!==openGeneration)return;
    const isEvent=kind==='event-team';
    if(!a.canApply){
      dialog.replaceChildren(renderHeading(kind),status('Log in with Discord using your active Whitelisted JMC account to '+(isEvent?'contact the Event Team.':'apply.')));
      const login=node('a','jmc-app-action primary','Log In with Discord');login.href='https://auth.justminecraft.org/login';
      dialog.append(login,cancel);return;
    }
    const intro=node('p','jmc-app-note',isEvent?'Send an idea, question, concern, or application to the Event Team.':types[kind].prompt);
    const privacy=node('p','jmc-app-note',isEvent?'Your message is private to you and the Event Team. Check My Events for a response.':'Your application is private and only available to the appropriate review team.');
    const form=node('form','jmc-app-form');
    const subject=node('select');subject.required=true;const blank=node('option','','Choose a Subject');blank.value='';subject.append(blank);for(const [value,label] of Object.entries(eventSubjects)){const o=node('option','',label);o.value=value;subject.append(o)};
    const message=node('textarea');message.required=true;message.minLength=20;message.maxLength=2000;message.rows=7;
    message.placeholder=isEvent?'Tell the Event Team what you need help with…':'Tell us about your interest and relevant experience';
    const error=status('');const actions=node('div','jmc-app-actions');const submit=button(isEvent?'Send Message':'Submit Application',true);submit.type='submit';
    actions.append(cancel,submit);const messageField=wrap(isEvent?'Message':'Application',message);if(isEvent){subject.addEventListener('change',()=>{message.placeholder=subject.value==='application'?'Tell us why you would like to join the Event Team and the events you would enjoy organizing.':'Tell the Event Team what you need help with…'});const count=node('small','jmc-app-note','0 / 2,000 Characters');message.addEventListener('input',()=>{count.textContent=message.value.length.toLocaleString()+' / 2,000 Characters'});messageField.append(count);form.append(wrap('Subject',subject))}form.append(messageField,error,actions);
    const history=node('section','jmc-app-history');
    dialog.replaceChildren(renderHeading(kind),intro,privacy,form,history);
    if(previewOnly||isEvent&&!a.eventContactEnabled){submit.disabled=true;error.textContent=isEvent?'Event Team messaging is awaiting the preview backend update.':'Applications are not enabled on this preview yet.';return}
    request('mine').then(r=>{
      if(!history.isConnected)return;
      const mine=(r.applications||[]).filter(x=>x.kind===kind);
      if(!mine.length)return;
      history.append(node('h3','',isEvent?'Your Event Team Messages':'Your Applications'));
      for(const x of mine){
        const row=node('div','jmc-app-history-row');
        row.append(node('strong','',isEvent?subjectName(x)+' · '+(states[x.status]||x.status):states[x.status]||x.status),node('small','',fmt(x.created)));if(isEvent)row.append(node('p','',x.message));
        if(x.reply)row.append(node('p','',x.reply));
        history.append(row);
      }
      if(isEvent){const openSubjects=new Set(mine.filter(x=>x.status!=='closed').map(x=>x.subject||'application'));for(const o of subject.options)if(openSubjects.has(o.value))o.disabled=true;}else if(mine.some(x=>x.status!=='closed')){submit.disabled=true;message.disabled=true;error.textContent='You already have an open application for this team.'}
    }).catch(()=>{});
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy)return;
      busy=true;submit.disabled=true;cancel.disabled=true;error.textContent='';
      try{await request('submit',{kind,message:message.value,...(isEvent?{subject:subject.value}:{})});
        form.remove();history.replaceChildren(status(isEvent?'Message sent. You can check its status in My Events.':'Application submitted. You can check its status here later.'));
      }catch(e){error.textContent=e.message;error.className='jmc-app-error';error.setAttribute('role','alert');submit.disabled=false}
      finally{busy=false;cancel.disabled=false;if(!form.isConnected){if(isEvent){cancel.textContent='Done';const view=button('View My Events',true);view.onclick=()=>{close();location.hash='mine'};const row=node('div','jmc-app-actions');row.append(cancel,view);dialog.append(row)}else dialog.append(cancel)}}
    });
  }
  function inboxMount(mount){
    if(mount.dataset.appReady)return;mount.dataset.appReady='1';
    const mode=mount.dataset.jmcApplicationsInbox;
    if(!['staff','event-team'].includes(mode))return;
    const options=mode==='staff'?['staff','guide']:['event-team'];
    let kind=options[0],filter='open',cursor=null,generation=0,busy=false;
    const toolbar=node('div','jmc-app-queue-tabs'),body=node('div','jmc-app-queue-body');
    const queueButtons=options.map(k=>{const b=button(mode==='event-team'?'Event Team Messages':types[k].title+' Applications');b.onclick=()=>{kind=k;cursor=null;load(false)};toolbar.append(b);return b});
    const list=button('Open');const archive=button('Closed');list.onclick=()=>{filter='open';cursor=null;load(false)};archive.onclick=()=>{filter='closed';cursor=null;load(false)};
    toolbar.append(list,archive);mount.replaceChildren(toolbar,body);
    function row(x){
      const card=node('article','jmc-app-entry'),head=node('div','jmc-app-entry-head');
      head.append(node('strong','',x.kind==='event-team'?subjectName(x)+' · '+x.applicant_name:x.applicant_name),node('small','',fmt(x.created)),node('span','jmc-app-badge',states[x.status]||x.status));
      const message=node('p','jmc-app-entry-message',x.message);card.append(head,message);
      if(x.availability)card.append(node('p','jmc-app-note','Availability: '+x.availability));
      if(x.reviewer_name)card.append(node('p','jmc-app-note','Reviewed by '+x.reviewer_name));
      const details=node('details','jmc-app-review'),summary=node('summary','',x.kind==='event-team'?'Open Message':'Review Application'),f=node('form','jmc-app-form');
      const select=node('select');for(const [v,t] of Object.entries(states)){const o=node('option','',t);o.value=v;select.append(o)}select.value=x.status;
      const reply=node('textarea');reply.maxLength=2000;reply.rows=3;reply.value=x.reply||'';reply.placeholder=x.kind==='event-team'?'Optional response visible to the player':'Optional reply visible to the applicant';
      const output=status('');const save=button('Save Review',true);save.type='submit';
      f.append(wrap('Status',select),wrap('Reply (Optional)',reply),output,save);details.append(summary,f);card.append(details);
      f.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;output.textContent='';try{
        await request('review',{id:x.id,kind:x.kind,revision:x.revision,status:select.value,reply:reply.value});
        document.dispatchEvent(new CustomEvent('jmc:application-review-saved',{detail:{kind:x.kind}}));
        loadAccess(true).catch(()=>{});cursor=null;load(false);
      }catch(e){output.textContent=e.message;output.className='jmc-app-error';save.disabled=false}});
      return card;
    }
    async function load(append=false){
      const n=++generation;
      if(!append){body.replaceChildren(status(mode==='event-team'?'Loading messages…':'Loading applications…'));cursor=null}
      queueButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(options[i]===kind)));list.setAttribute('aria-pressed',String(filter==='open'));archive.setAttribute('aria-pressed',String(filter==='closed'));
      try{
        const a=await loadAccess();
        if(n!==generation)return;
        if(!(mode==='staff'?a.staffAdmin:a.eventTeamAdmin)){body.replaceChildren(status('This application queue is restricted.',true));return}
        const params=new URLSearchParams({kind,status:filter,...(append&&cursor?{before:String(cursor.before),beforeId:cursor.beforeId}:{})});
        const data=await request('inbox?'+params);
        if(n!==generation||!mount.isConnected)return;
        if(!append)body.replaceChildren();
        body.querySelector('.jmc-app-more')?.remove();
        for(const x of data.applications||[])body.append(row(x));
        if(!append&&!(data.applications||[]).length)body.append(status('No '+(filter==='open'?'open':'closed')+(mode==='event-team'?' messages.':' applications.')));
        cursor=data.next;
        if(cursor){const more=button('Load More');more.classList.add('jmc-app-more');more.onclick=()=>{if(busy)return;busy=true;more.disabled=true;load(true).finally(()=>{busy=false})};body.append(more)}
      }catch(e){if(n===generation){body.replaceChildren(status(e.message,true));const retry=button('Retry');retry.onclick=()=>{loadAccess(true).catch(()=>{});load(false)};body.append(retry)}}
    }
    // Load only when the manager opens an inbox, not every page load.
    if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load(false)}});observer.observe(mount)}else load(false);
  }
  function ownMessages(mount){
    if(mount.dataset.appReady)return;mount.dataset.appReady='1';
    mount.append(status('Loading messages…'));request('mine').then(r=>{
      if(!mount.isConnected)return;mount.replaceChildren();
      const messages=(r.applications||[]).filter(x=>x.kind==='event-team');
      if(!messages.length){mount.append(status('No Event Team messages yet.'));return}
      for(const x of messages){const row=node('details','jmc-app-entry'),head=node('summary','jmc-app-entry-head');
        head.append(node('strong','',subjectName(x)),node('small','',fmt(x.created)),node('span','jmc-app-badge',states[x.status]||x.status));row.append(head,node('p','jmc-app-entry-message',x.message));if(x.reply){row.append(node('h4','','Event Team Response'),node('p','jmc-app-entry-message',x.reply))}else row.append(status('No response yet.'));mount.append(row)}
    }).catch(e=>{if(mount.isConnected)mount.replaceChildren(status(e.message,true))})
  }
  function scan(){for(const root of [document,document.querySelector('#eventsRoot')?.shadowRoot].filter(Boolean)){styleRoot(root);for(const m of root.querySelectorAll('[data-jmc-applications-inbox]'))inboxMount(m);for(const m of root.querySelectorAll('[data-jmc-event-messages]'))ownMessages(m)}}
  document.addEventListener('click',e=>{
    const b=e.composedPath().find(n=>n instanceof Element&&n.matches('[data-jmc-apply]'));
    if(b){e.preventDefault();openApplication(b.dataset.jmcApply,b)}
  });
  document.addEventListener('jmc:events-rendered',scan);
  document.addEventListener('jmc:staff-authorized',()=>{loadAccess(true).catch(()=>{});scan()});
  document.addEventListener('jmc:staff-clear',()=>{accessPromise=null;window.jmcApplicationAccess=undefined});
  const init=()=>{scan();if(document.querySelector('#eventsRoot')||document.querySelector('[data-jmc-applications-inbox="staff"]'))loadAccess().catch(()=>{});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
