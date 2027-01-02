/* Staff preview: use only the count from the role-checked application access response. */
(()=>{
 'use strict';
 const btn=document.getElementById('staffApplicationsBtn');if(!btn)return;
 const badge=document.createElement('span');badge.className='staff-application-count';badge.hidden=true;badge.setAttribute('aria-hidden','true');btn.append(badge);
 let permitted=false;
 function clear(){badge.hidden=true;badge.textContent='';btn.removeAttribute('aria-label');}
 function update(a){if(!permitted||!a?.staffAdmin){clear();return}const s=a.counts?.staff,g=a.counts?.guide;if(!Number.isSafeInteger(s)||s<0||!Number.isSafeInteger(g)||g<0){clear();return}const n=s+g;badge.textContent=n>99?'99+':String(n);badge.hidden=n===0;if(n)btn.setAttribute('aria-label','Applications, '+n+' pending');else btn.removeAttribute('aria-label')}
 document.addEventListener('jmc:staff-authorized',()=>{permitted=true;update(window.jmcApplicationAccess)});
 document.addEventListener('jmc:staff-clear',()=>{permitted=false;clear()});
 document.addEventListener('jmc:application-access',e=>update(e.detail));
 permitted=!!document.getElementById('staffMain')&&!document.getElementById('staffMain').hidden&&!window.jmcStaffAccessRevoked;
 update(window.jmcApplicationAccess);
})();
