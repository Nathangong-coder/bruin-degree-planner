# The MyUCLA Class Planner: enrolled classes should fill in by themselves. Same needs as browser_test.py.
import json, os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ext = tempfile.mkdtemp(); shutil.copytree(R + '/extension', ext, dirs_exist_ok=True)
m = json.load(open(ext + '/manifest.json')); m['host_permissions'] = ['http://localhost/*']; json.dump(m, open(ext + '/manifest.json', 'w'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8767', '-d', R + '/tests/pages'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
shots = os.environ.get('SHOTS'); bad = []; errs = []
def ok(name, v):
    print('ok  ' if v else 'FAIL', name)
    if not v: bad.append(name)
try:
    with sync_playwright() as p:
        c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=False,
            ignore_default_args=['--disable-extensions'], args=['--headless=new', '--no-sandbox', f'--load-extension={ext}', f'--disable-extensions-except={ext}'])
        w = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker', timeout=10000)
        xid = w.url.split('/')[2]; time.sleep(1)
        w.evaluate("chrome.storage.local.clear()"); time.sleep(.3)
        want = {'registered': ['MATH 33A Lec 1 enrolled Mon/Wed/Fri 9am-9:50am', 'MATH 33A Dis 1A enrolled Tue 9am-9:50am', 'PHYSICS 1B Lec 1 enrolled Tue/Thu 10am-11:50am', 'PHYSICS 1B Dis 1A enrolled Mon 8am-8:50am', 'COM SCI 31 Lec 1 waitlisted Tue/Thu 4pm-5:50pm', 'COM SCI 31 Dis 1D waitlisted Fri 12pm-1:50pm', 'STATS M12 Lec 1 enrolled '], 'plan': ['MATH 115A Lec 1  Mon/Wed/Fri 9am-9:50am', 'MATH 115A Dis 1B  Tue/Thu 1pm-1:50pm']}
        READ = "async()=>{const s=(await chrome.storage.local.get('clash')).clash;if(!s)return null;const t=s.terms.find(t=>t.id===s.active);return {term:t.name,n:s.terms.length,l:Object.fromEntries(t.lists.map(l=>[l.kind,l.classes.map(c=>[c.name,c.status||'',c.meetings])]))}}"
        D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; F = lambda x: f"{(x // 60 + 11) % 12 + 1}{':%02d' % (x % 60) if x % 60 else ''}{'am' if x < 720 else 'pm'}"
        def saved():
            s = w.evaluate(READ); return s and {k: [f"{n} {st} " + ', '.join(f"{'/'.join(D[d] for d in m['days'])} {F(m['s'])}-{F(m['e'])}" for m in ms) for n, st, ms in v] for k, v in s['l'].items() if k in ('registered', 'plan')}, s and s['term'], s and s['n']
        for v in ('table', 'div', 'shadow'):
            w.evaluate("chrome.storage.local.clear()"); time.sleep(.2)
            m = c.new_page(); m.on('pageerror', lambda e: errs.append(str(e))); m.set_viewport_size({'width': 1000, 'height': 900}); m.goto(f'http://localhost:8767/planner.html?v={v}'); time.sleep(1.8)
            s = saved(); ok(f'planner ({v}) fills current classes', s and s[0] == want and s[1:] == ('Winter 2027', 1))
            if not (s and s[0] == want): print(s)
            k = m.evaluate("(()=>{const r=document.querySelector('#host').shadowRoot||document;return [...r.querySelectorAll('.row')].map(r=>r.querySelectorAll('staggr-mark').length).join()})()")
            ok(f'planner ({v}) marks only the planned class that overlaps: {k}', k == '0,0,0,0,0,0,1,0,0')
            if v == 'table':
                if shots: m.screenshot(path=shots + '/planner.png')
                tid = w.evaluate("async()=>(await chrome.tabs.query({})).find(t=>t.url?.includes('planner.html')).id"); q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.set_viewport_size({'width': 380, 'height': 1000}); q.goto(f'chrome-extension://{xid}/popup.html?tab={tid}'); time.sleep(.8)
                ok('popup shows what it read: ' + q.inner_text('#pm'), 'Read 9 sections from your planner: 5 enrolled, 2 waitlisted, 2 planned. 1 section conflicts' in q.inner_text('#pm')); ok('popup names the conflict', 'MATH 115A Lec 1' in q.inner_text('#hits') and 'MATH 33A Lec 1 (Current classes)' in q.inner_text('#hits'))
                ok('sections grouped by course', q.locator('#lists section').nth(0).locator('li').count() == 4)
                if shots: q.screenshot(path=shots + '/popup_planner.png', full_page=True)
                q.locator('#lists li', has_text='PHYSICS 1B').locator('button').click(); time.sleep(1); ok('a removed class stays removed', q.locator('#lists li', has_text='PHYSICS 1B').count() == 0)
                q.click('#now'); time.sleep(.6); ok('Check again brings it back', q.locator('#lists li', has_text='PHYSICS 1B').count() == 1); q.close()
                m.goto('http://localhost:8767/planner.html?drop=1'); time.sleep(1.8); ok('a dropped class leaves the list', not any('PHYSICS' in x for x in saved()[0]['registered']))
                m.goto('http://localhost:8767/planner.html?term=Fall%202027'); time.sleep(1.8); ok('another term is kept apart', saved()[1:] == ('Fall 2027', 2))
            m.close()
        # Two planner tabs, one opened before a class was dropped, must settle instead of overwriting each other forever.
        w.evaluate("chrome.storage.local.clear()"); time.sleep(.2); a = c.new_page(); a.goto('http://localhost:8767/planner.html'); time.sleep(1.2); b = c.new_page(); b.goto('http://localhost:8767/planner.html?drop=1'); time.sleep(1.2)
        n = w.evaluate("async()=>{let n=0;const f=()=>n++;chrome.storage.onChanged.addListener(f);await new Promise(r=>setTimeout(r,1500));chrome.storage.onChanged.removeListener(f);return n}"); ok(f'two open planner tabs settle: {n} writes', n == 0); ok('the newer tab wins', not any('PHYSICS' in x for x in saved()[0]['registered']))
        ok('no script errors ' + str(errs), not errs); c.close()
finally: srv.terminate()
sys.exit(1 if bad else 0)
