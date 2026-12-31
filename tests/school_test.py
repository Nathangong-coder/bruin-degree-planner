# Schedules at schools other than UCLA, on made-up pages laid out like the common systems. Same needs as browser_test.py.
import json, os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); shots = os.environ.get('SHOTS'); bad = []; errs = []
ext = tempfile.mkdtemp(); shutil.copytree(R + '/extension', ext, dirs_exist_ok=True)
m = json.load(open(ext + '/manifest.json')); m['host_permissions'] = ['http://localhost/*']; json.dump(m, open(ext + '/manifest.json', 'w'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8768', '-d', R + '/tests/pages'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def ok(name, v, got=''):
    print('ok  ' if v else 'FAIL', name, '' if v else got)
    if not v: bad.append(name)
MWF, TR = 'Mon/Wed/Fri 9am-9:50am', 'Tue/Thu 11am-12:15pm'
WANT = {
    'banner9': (['Mathematics 1520 001 enrolled ' + MWF, 'Art 101 02 waitlisted Tue 2:10pm-5pm'], []),
    'banner8': (['MATH 1520 Lec 001 enrolled ' + MWF + ', Thu 1pm-1:50pm', 'BIOL 1510 Lec 002 waitlisted ' + TR], []),
    'peoplesoft': (['MATH 1520 Lec 001 enrolled ' + MWF, 'MATH 1520 Lab 01A enrolled Tue 1pm-2:50pm', 'CHEM 110 Lec 002 waitlisted ' + TR], []),
    'workday': (['MATH 1520 Lec 001 enrolled ' + MWF, 'CHEM 110 Lab L02 waitlisted ' + TR], []),
    'colleague': (['MATH 1520 Lec 001 enrolled ' + MWF, 'CHEM 110 Lec 02 waitlisted ' + TR], ['ENGL 220 Lec 01  Mon/Wed 1pm-2:15pm']),
    'columns': (['MA 16100 001 enrolled ' + MWF, 'CS 18000 LE2 waitlisted ' + TR], []),
    'one': (['MATH 1520 enrolled ' + MWF], []),
    'repeat': (['MATH 1520 Lec 001 enrolled Mon/Wed 9am-9:50am, Fri 2pm-3:15pm'], []),
    'headings': (['MATH 1520 enrolled ' + MWF, 'CHEM 110 waitlisted ' + TR], []),
}
D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; F = lambda x: f"{(x // 60 + 11) % 12 + 1}{':%02d' % (x % 60) if x % 60 else ''}{'am' if x < 720 else 'pm'}"
READ = "async()=>{const s=(await chrome.storage.local.get('clash')).clash;if(!s)return null;const t=s.terms.find(t=>t.id===s.active);return {term:t.name,l:Object.fromEntries(t.lists.map(l=>[l.kind,l.classes.map(c=>[c.name,c.status||'',c.meetings])]))}}"
try:
    with sync_playwright() as p:
        c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=False,
            ignore_default_args=['--disable-extensions'], args=['--headless=new', '--no-sandbox', f'--load-extension={ext}', f'--disable-extensions-except={ext}'])
        w = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker', timeout=10000)
        xid = w.url.split('/')[2]; time.sleep(1)
        def saved():
            s = w.evaluate(READ); return ({k: [f"{n} {st} " + ', '.join(f"{'/'.join(D[d] for d in m['days'])} {F(m['s'])}-{F(m['e'])}" for m in ms) for n, st, ms in v] for k, v in s['l'].items()}, s['term']) if s else ({}, '')
        def visit(k):
            g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.goto(f'http://localhost:8768/school.html?s={k}'); time.sleep(1.1); return g
        def popup(k):
            tid = w.evaluate("async k=>(await chrome.tabs.query({})).find(t=>t.url?.endsWith('s='+k)).id", k); q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.set_viewport_size({'width': 380, 'height': 900}); q.goto(f'chrome-extension://{xid}/popup.html?tab={tid}'); time.sleep(.6); return q
        clear = lambda: (w.evaluate("chrome.storage.local.clear()"), time.sleep(.15))
        for k, (cur, plan) in WANT.items():
            clear(); g = visit(k); s = saved(); ok(f'{k} fills in', s[0].get('registered') == cur and s[0].get('plan') == plan and s[1] == 'Spring 2027', s)
            n = g.locator('staggr-mark').count(); ok(f'{k} doesn\'t mark your own classes', n == 0, n); g.close()
        for k in ('search', 'counts', 'legend', 'syllabus'):
            clear(); g = visit(k); s = saved(); ok(f'{k} is left alone', not s[0], s); q = popup(k); ok(f'{k} isn\'t offered', not q.is_visible('#ask') and not q.is_visible('#rep'), q.inner_text('#pg')); q.close(); g.close()
        clear(); g = visit('frame'); s = saved(); ok('a schedule inside a frame fills in', s[0].get('registered') == WANT['peoplesoft'][0], s); q = popup('frame'); ok('popup reads the frame', 'Read 3 sections from this page: 2 enrolled, 1 waitlisted.' in q.inner_text('#pm') and not q.is_visible('#rep'), q.inner_text('#pm')); q.close(); g.close()
        visit('old').close(); s = saved(); ok("looking at an old term doesn't switch to it", s[1] == 'Spring 2027' and w.evaluate("async()=>(await chrome.storage.local.get('clash')).clash.terms.length") == 2, s)
        clear(); g = visit('broken'); q = popup('broken'); ok('an unreadable schedule offers a report', q.is_visible('#rep') and "couldn't read it" in q.inner_text('#pm'), q.inner_text('#pm'))
        r = w.evaluate("async()=>{const t=(await chrome.tabs.query({})).find(t=>t.url?.endsWith('s=broken'));return (await chrome.scripting.executeScript({target:{tabId:t.id},func:()=>globalThis.ClashAny.report()}))[0].result}"); ok('the report hides emails and long numbers', '[email]' in r and '[number]' in r and '9:00 AM' in r, r); q.close(); g.close()
        # Your classes, then conflicts on a search page at the same school
        clear(); visit('peoplesoft').close(); g = visit('search'); ok('conflicts marked on a search page', g.locator('staggr-mark').count() == 2, g.locator('staggr-mark').count()); g.close()
        for k in ('unsure', 'nostatus'):
            clear(); g = visit(k); ok(f'{k} asks first', not saved()[0]); q = popup(k); ok(f'{k} names the classes', 'Are these your classes? MATH 1520, CHEM 110.' in q.inner_text('#pm'), q.inner_text('#pm'))
            if shots: q.screenshot(path=f'{shots}/ask_{k}.png')
            q.click('#yes'); time.sleep(.9); s = saved(); ok(f'{k} fills in after a yes', len(s[0].get('registered', [])) == 2 and not q.is_visible('#ask'), s); q.close(); g.close()
            w.evaluate("async()=>{const s=(await chrome.storage.local.get('clash')).clash;s.terms.forEach(t=>t.lists.forEach(l=>l.classes=[]));await chrome.storage.local.set({clash:s})}"); g = visit(k); n = len(saved()[0]['registered']); ok(f"{k} {'is remembered' if k == 'unsure' else 'asks every time'}", n == (2 if k == 'unsure' else 0), n); g.close()
        ok('no script errors ' + str(errs), not errs); c.close()
finally: srv.terminate()
sys.exit(1 if bad else 0)
