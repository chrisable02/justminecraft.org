#!/usr/bin/env python3
"""Local browser smoke test. Every external request is intercepted; zero production writes."""
import json, os, pathlib, sys, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(site)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)
owner='439974580665188363'
shopData={'account':{'id':owner,'name':'Chrisable','canPost':True,'canManage':True,'canManageOthers':True,'isStaff':True},
          'shops':[],'archivedShops':[],'requests':[],'wanted':[],'updates':[],'enquiries':[],'councilEnquiries':[],
          'shoppingRules':{'body':'','revision':0},'shoppingAnnouncements':[],'preference':False,'restockPreference':False,'deliveryEnabled':False}
eventData={'account':{'id':owner,'canPost':True,'canVote':True,'canAttend':True,'canReport':True,'canManageEvents':True,'isStaff':True},
 'events':[],'competition':None,'rsvp':{},'reminders':{'targets':['official'],'enabled':True,'configured':True,'categoriesVersion':2,
 'longMinutes':1440,'shortMinutes':60,'votingMinutes':60},'serverNow':1736000000000}
calls=[]
auth={'authenticated':True,'user':{'id':owner,'username':'Chrisable','nickname':'Chrisable','in_jmc_discord':True,'roles':[{'name':'Whitelisted','id':'10'},{'name':'Admin','id':'20'}]}}
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1440,'height':900})
    def route(r):
        u=r.request.url
        if u.startswith(base):return r.continue_()
        calls.append((r.request.method,u,r.request.post_data))
        if u.startswith('https://auth.justminecraft.org/me'):
            return r.fulfill(json=auth)
        if '/marketplace-api/' in u:
            if '/action' in u:
                d=r.request.post_data_json
                if d['action']=='preference':
                    if d['target']=='all':shopData.update(preference=False,restockPreference=False)
                    else:shopData['preference' if d['target']=='shop-updates' else 'restockPreference']=d['enabled']
            return r.fulfill(json=shopData)
        if '/preview/road-to-end-8f42c7/events-api/' in u:
            if '/action' in u:
                d=r.request.post_data_json
                if d['action']=='reminder.preference':
                    target=d['target'];prefs=eventData['reminders']['targets']
                    if target=='all':prefs.clear()
                    elif d['enabled'] and target not in prefs:prefs.append(target)
                    elif not d['enabled'] and target in prefs:prefs.remove(target)
            return r.fulfill(json=eventData)
        if 'auth.justminecraft.org/store/funding' in u:return r.fulfill(json={'currency':'USD','amount_cents':15000,'goal_cents':11500})
        if 'api.mcstatus.io' in u:return r.fulfill(json={'online':True,'players':{'online':0,'max':40,'list':[]}})
        if 'auth.justminecraft.org/heartbeat' in u:return r.fulfill(json={})
        if 'js.tebex.io' in u:return r.fulfill(body='window.Tebex={checkout:{init(){},launch(){}}};',content_type='application/javascript')
        if r.request.resource_type in ['fetch','xhr']:return r.fulfill(json={})
        return r.abort()
    ctx.route('**/*',route)
    page=ctx.new_page()
    page_errors=[]
    missing=[]
    page.on('pageerror',lambda e:page_errors.append(str(e)))
    page.on('response',lambda r:missing.append(r.url) if r.url.startswith(base) and r.status>=400 else None)
    page.goto(base+'/',wait_until='domcontentloaded');page.wait_for_timeout(600)
    assert page.locator('#jmcNotificationsLink').count()==1,'notification link did not initialize'
    page.locator('#jmcUserBtn').click();page.locator('#jmcNotificationsLink').click()
    page.locator('#jmcNotificationsDialog [role=switch]').first.wait_for()
    assert page.get_by_role('switch',name='Official Voting Reminders').get_attribute('aria-checked')=='true'
    assert page.get_by_role('switch',name='Shop Updates').get_attribute('aria-checked')=='false'
    page.get_by_role('switch',name='Shop Updates').click()
    page.wait_for_function("[...document.querySelectorAll('#jmcNotificationsDialog [role=switch]')].find(b=>b.textContent==='Shop Updates')?.getAttribute('aria-checked')==='true'")
    assert shopData['preference']==True
    page.get_by_role('button',name='Turn Off All Notifications').click()
    page.get_by_role('button',name='Turn Off All Notifications').wait_for(state='hidden')
    assert not eventData['reminders']['targets'] and not shopData['preference'],'both opt-outs not sent'
    assert any(m=='POST' and 'marketplace-api/action' in u for m,u,d in calls)
    assert any(m=='POST' and 'events-api/action' in u for m,u,d in calls)
    print('Notification dialog: real backend endpoints exercised independently and Turn Off All saved both, via mocked network')
    for path in ['/marketplace/','/store/','/events/','/world/','/stats/','/gallery/','/rules/','/server-info/','/news/','/staff/','/404.html']:
        page.goto(base+path,wait_until='domcontentloaded');page.wait_for_timeout(250)
        nav=page.locator('header.nav .nav-links a').all_text_contents()
        assert nav[:8]==['Home','Info','Rules','World Guide','Events','Marketplace','Leaderboards','Store'],(path,nav)
        assert page.locator('footer.jmc-footer').count()==1,path
        assert page.locator('header.nav .nav-links a[href="/marketplace/"]').count()==1,path
        if path=='/marketplace/':assert page.locator('h1').inner_text()=='Marketplace'
        if path=='/store/':assert page.locator('.store-rank button').first.is_enabled()
    assert not missing,missing
    print('All production route shells, Marketplace link, Store checkout button enable state, local assets loaded')
    print('Runtime errors from mocked services:',page_errors)
    b.close()
server.shutdown()
