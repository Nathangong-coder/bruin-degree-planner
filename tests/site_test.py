# Site checks. Needs playwright and Chrome. Makes its own PDF with Chrome.
import os, sys, subprocess, tempfile, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = tempfile.mkdtemp(); shots = os.environ.get('SHOTS'); bad = []
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8766', '-d', R + '/docs'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
def ok(n, v):
    print('ok  ' if v else 'FAIL', n)
    if not v: bad.append(n)
AUDIT = '''<style>body{font:12px sans-serif}td{padding:2px 14px}</style><p>Degree Expected Term 2029 SPRING</p><p>Requirement: Requirement Unfulfilled ECONOMICS B.A.</p><p>CORE REQUIREMENTS FOR THE MAJOR</p><p>Sub-Requirement Unfulfilled ECONOMICS 102, 103, 103L</p><table><tr><td>FA26</td><td>ECON 101</td><td>4.00</td><td>A</td></tr></table><p>NEEDS: 3 COURSES</p><p>SELECT FROM:</p><p>ECON 102,103,103L</p>'''
TRANS = '''<style>td{padding:3px 18px}</style><h3>Unofficial Transcript</h3><p>Fall Quarter 2025</p><table><tr><td>CALCULUS OF SEVERAL VARIABLES</td><td>MATH 32A</td><td>4.0</td><td>16.0</td><td>A</td></tr><tr><td>INTRO PSYCHOLOGY</td><td>PSYCH 10</td><td>4.0</td><td>14.8</td><td>A-</td></tr></table>'''
ICS = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;TZID=America/Los_Angeles:20260929T190000\nDTEND;TZID=America/Los_Angeles:20260929T210000\nRRULE:FREQ=WEEKLY;BYDAY=TU\nSUMMARY:Chess club\nEND:VEVENT\nEND:VCALENDAR\n'
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); errs = []
        for n, h in (('audit', AUDIT), ('trans', TRANS)):
            g = b.new_page(); g.set_content(h); g.pdf(path=f'{T}/{n}.pdf'); g.close()
        open(T + '/c.ics', 'w').write(ICS); subprocess.run([sys.executable, '-m', 'zipfile', '-c', T + '/cal.zip', T + '/c.ics'])
        def page(w=1180):
            c = b.new_context(viewport={'width': w, 'height': 900}); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.goto('http://localhost:8766/'); g.wait_for_timeout(500); return g
        g = page(); ok('setup shows', g.is_visible('#dz'))
        if shots: g.screenshot(path=shots + '/setup.png', full_page=True)
        g.set_input_files('#df', T + '/audit.pdf'); g.wait_for_timeout(1800); ok('audit PDF: ' + g.inner_text('#darsm'), '1 classes, 1 open' in g.inner_text('#darsm'))
        g.set_input_files('#zf', T + '/cal.zip'); g.wait_for_timeout(500); g.check('#zi input'); g.click('#zi button'); ok('calendar zip', 'Chess club, Tue 7pm to 9pm' in g.inner_text('#zl'))
        g.check('[data-q=vi]'); g.click('#darsgo'); g.wait_for_timeout(300); t = g.inner_text('#bd'); ok('plan built', 'Econ 103 + 103L' in t and 'Econ 168' in t and 'Mgmt 1A' in t)
        ok('no name kept', 'DOE' not in g.evaluate('JSON.stringify(localStorage)'))
        g.click('#ed summary'); g.fill('#en', 'CS 31'); g.check('.edys input[value="1"]'); g.fill('#es', '18:00'); g.fill('#ee', '19:50'); g.click('#ea'); ok('club clash', 'Clash: CS 31, Chess club' in g.inner_text('#wkn'))
        ok('priority on the map', 'Required, flexible timing' in g.inner_text('#lg2') and g.locator('#bd .c.k2').count() == 2); g.reload(); g.wait_for_timeout(500); ok('survives reload', 'Chess club' in g.inner_text('#wkn'))
        g.click('nav a[href="#records"]'); g.wait_for_timeout(200); ok('notes locked', g.is_visible('#lock') and not g.is_visible('#open') and g.locator('.d').count() == 0)
        g.fill('#pw', 'wrong'); g.click('#lf button'); g.wait_for_timeout(1500); ok('wrong passcode refused', "didn't work" in g.inner_text('#lm'))
        f = R + '/private/passcode.txt'
        if os.path.exists(f):
            g.fill('#pw', open(f).read().strip()); g.click('#lf button'); g.wait_for_timeout(2000); ok('passcode opens notes', g.locator('.d').count() > 40); g.reload(); g.wait_for_timeout(2000); ok('stays open here', g.locator('.d').count() > 40)
            g.click('#relock'); ok('locks again', g.is_visible('#lock'))
        g.click('nav a[href="#profile"]'); g.fill('#g1', '3.5'); g.fill('#g2', '60'); g.fill('#g3', '3.6'); ok('GPA target: ' + g.inner_text('#gm'), "You'd need" in g.inner_text('#gm'))
        h = page(); h.set_input_files('#df', T + '/trans.pdf'); h.wait_for_timeout(1500); ok('transcript PDF', h.input_value('#tk1') == 'MATH 32A, A\nPSYCH 10, A-')
        h.fill('#mj', 'Psychology B.A.'); h.click('#mja'); h.fill('#rq-0', 'Required: Psychology 10, 100A, 100B, and two courses from Psychology 110, 115, 120A.'); h.click('#darsgo'); h.wait_for_timeout(200); t = h.inner_text('#bd'); ok('any major from pasted rules', 'Psych 100A' in t and '1 of 2' in t and 'Psych 10\n' not in t)
        k = page(); k.fill('#mj', 'Applied Mathematics B.S.'); k.click('#mja'); k.click('#darsgo'); k.wait_for_timeout(200); ok('built-in major', 'Math 142' in k.inner_text('#bd'))
        s = page(390); s.click('#sample'); s.wait_for_timeout(200); ok('plan fits a phone', s.evaluate('document.documentElement.scrollWidth') <= 390); ok('example loads', s.is_visible('#ban') and 'Example' in s.inner_text('#ttl') and 'Clash: Com Sci 31, Finance club' in s.inner_text('#wkn'))
        # sections: older times become real sections, suggestions fill both schedules, enrolled ones stay put
        v = page(); v.click('#sample'); v.wait_for_timeout(200); sel = lambda k: v.eval_on_selector(k, 'e=>e.selectedOptions[0].textContent')
        ok('old times matched to sections', sel('#l-m32b-0').startswith('Lec 1') and sel('#l-cs31-0').startswith('Lec 2')); ok('old times not drawn twice', v.locator('.ev', has_text='Math 32B').count() == 3)
        v.click('#sug'); v.wait_for_timeout(200); ok('first choice avoids the club', 'No clashes' in v.inner_text('#wkn') and v.locator('#cls select[data-d]').count() == 4 and all(v.locator('#cls select[data-d]').evaluate_all('a=>a.map(x=>!!x.value)')))
        first = v.input_value('#l-m32b-0'); v.locator('[data-keep=m32b]').check(); v.click('#sug'); v.wait_for_timeout(200); v.click('#tb-1'); v.wait_for_timeout(100)
        ok('enrolled section kept in the backup', v.input_value('#l-m32b-0') == first and v.is_checked('[data-keep=m32b]')); ok('backup is different', v.input_value('#l-cs31-0') not in ('', '187093200'))
        v.select_option('#l-p1a-0', index=1); v.wait_for_timeout(100); ok('choosing a lecture fills its discussion', v.input_value('#cls select[data-d=p1a]') != ''); v.click('#undo'); v.wait_for_timeout(100)
        v.click('[data-q="3"]'); v.wait_for_timeout(100); ok('another quarter opens below', 'Fall 2027' in v.inner_text('#qh') and 'Math 115A' in v.inner_text('#cls') and not v.is_visible('#wk'))
        v.click('[data-lv="1"]'); ok('legend highlights', v.locator('#bd.f .c.hit').count() == 8); v.click('[data-q="0"]'); v.click('#cio'); v.select_option('#ci-e102', 'A'); v.click('#cis'); v.wait_for_timeout(100); v.click('#cix'); ok('check-in marks it done', v.locator('#bd .c.done').count() == 1)
        v.close(); w = []
        for v in ('records', 'profile', 'check-in'): s.evaluate(f"location.hash='{v}'"); s.wait_for_timeout(120); w.append(s.evaluate('document.documentElement.scrollWidth'))
        ok('old check-in link opens the dialog', s.is_visible('#cid')); s.click('#cix')
        ok('fits a phone ' + str(w), max(w) <= 390); s.click('#bans'); s.wait_for_timeout(100); ok('setup fits a phone', s.evaluate('document.documentElement.scrollWidth') <= 390)
        if shots:
            s.screenshot(path=shots + '/setup_m.png'); e = page(); e.click('#sample'); e.wait_for_timeout(200); e.screenshot(path=shots + '/example.png', full_page=True); e.click('nav a[href="#profile"]'); e.screenshot(path=shots + '/profile.png', full_page=True)
        ok('no script errors ' + str(errs[:3]), not errs); b.close()
finally: srv.terminate()
sys.exit(1 if bad else 0)
