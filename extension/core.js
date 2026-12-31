// Reads class meeting times out of plain text and compares them. No browser APIs in here.
(() => {
  // A page can still hold scripts from before an update, so a new version replaces them.
  const V = "1.4.0";
  if (globalThis.ClashCore?.V === V) return;
  globalThis.ClashScan = globalThis.ClashUCLA = globalThis.ClashAny = globalThis.ClashPage = undefined;
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const WORD = "(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday|s)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)s?";
  const WORDS = `${WORD}\\.?(?:\\s*(?:,|/|&|\\+|\\band\\b|-|–|—|\\bto\\b|\\bthrough\\b)?\\s*${WORD}\\.?)*`;
  // Compact codes: MWF, TR, TTh, TuTh, MoWeFr, MTWRF, M W F, M/W
  const CODE = "(?:Mo|Tu|We|Th|TH|Fr|Sa|SA|Su|SU|TU|MO|WE|FR|M|T|W|R|H|F|S|U)";
  const CODES = `${CODE}(?:[ ,/]{0,2}${CODE}){0,6}`;
  const DAY = `(?:${WORDS}|${CODES})`;
  const MER = "(?:[ap]\\.?\\s?m\\b\\.?|[ap]\\b)";
  const T = `(?:noon|midnight|(?:[01]?\\d|2[0-3])(?::[0-5]\\d(?::[0-5]\\d)?|[0-5]\\d)?\\s*${MER}?)`;
  const RANGE = `(${T})\\s*(?:-|–|—|~|\\bto\\b|\\buntil\\b)\\s*(${T})`;
  const PAIR = `((?:[01]?\\d|2[0-3]):[0-5]\\d\\s*${MER})\\s+((?:[01]?\\d|2[0-3]):[0-5]\\d\\s*${MER})`;
  const GAP = "[\\s,|:;@·•()]*(?:(?:from|at|time|times|days?)\\b[\\s:]*)?";
  const TIMES = `(?:${RANGE}|${PAIR})`;
  const FIRST = new RegExp(`(?<![A-Za-z0-9])(${DAY})(?![A-Za-z])${GAP}${TIMES}(?![\\d:])`, "gi");
  const LAST = new RegExp(`(?<![\\d:/])${TIMES}(?![\\d:])${GAP}(${DAY})(?![A-Za-z0-9])`, "gi");
  const HAS_TIME = new RegExp(`(?<![\\d:/-])${TIMES}(?![\\d:/])`, "i");
  const HAS_CLOCK = /(?:\d:[0-5]\d|\d\s*[ap]\.?m?\b|noon|\b[012]\d[0-5]\d\b)/i;

  const wordDay = w => ["mo", "tu", "we", "th", "fr", "sa", "su"].indexOf(w.slice(0, 2).toLowerCase());

  function parseDays(raw) {
    const s = raw.trim();
    if (new RegExp(`^${WORDS}$`, "i").test(s) && /[a-z]{3}/i.test(s) && new RegExp(`^${WORD}`, "i").test(s)) {
      const out = new Set();
      const parts = [...s.matchAll(new RegExp(WORD, "gi"))];
      parts.forEach((m, i) => {
        const d = wordDay(m[0]);
        out.add(d);
        const next = parts[i + 1];
        if (!next) return;
        const between = s.slice(m.index + m[0].length, next.index);
        if (/-|–|—|\bto\b|\bthrough\b/i.test(between)) {
          const e = wordDay(next[0]);
          for (let k = d; k <= e; k++) out.add(k);
        }
      });
      return [...out].sort();
    }
    // Compact codes are capitals in real listings. Lowercase "m" or "s" is just prose.
    if (!/^[A-Z]/.test(s)) return null;
    if (/^T\s+T$/.test(s)) return [1]; // UCLA prints the day twice, once for phones. It's Tuesday, not Tue/Thu.
    const out = new Set();
    let i = 0;
    while (i < s.length) {
      const two = s.slice(i, i + 2), one = s[i];
      if (/[ ,/]/.test(one)) { i++; continue; }
      const t = { Mo: 0, MO: 0, Tu: 1, TU: 1, We: 2, WE: 2, Th: 3, TH: 3, Fr: 4, FR: 4, Sa: 5, SA: 5, Su: 6, SU: 6 }[two];
      if (t !== undefined) { out.add(t); i += 2; continue; }
      if (one === "T") { out.add(out.has(1) ? 3 : 1); i++; continue; } // MTWTF, TT
      const d = { M: 0, W: 2, R: 3, H: 3, F: 4, S: 5, U: 6 }[one];
      if (d === undefined) return null;
      out.add(d); i++;
    }
    return out.size ? [...out].sort() : null;
  }

  function clock(raw) {
    const s = raw.trim().toLowerCase();
    if (/^noon/.test(s)) return { h: 12, m: 0, mer: "p", sure: true };
    if (/^midnight/.test(s)) return { h: 0, m: 0, mer: "a", sure: true };
    const m = s.match(/^(\d{1,4})(?::(\d\d))?(?::\d\d)?\s*([ap])?/);
    if (!m) return null;
    let h = +m[1], min = m[2] ? +m[2] : 0;
    if (m[1].length > 2) { h = Math.floor(+m[1] / 100); min = +m[1] % 100; }
    if (h > 23 || min > 59) return null;
    return { h, m: min, mer: m[3] || "", sure: !!m[2] || !!m[3] || m[1].length > 3, zero: /^0\d/.test(m[1]) };
  }
  const mins = (c, mer) => {
    if (!mer) return c.h * 60 + c.m;
    return ((c.h % 12) + (mer === "p" ? 12 : 0)) * 60 + c.m;
  };

  function parseRange(a, b) {
    const x = clock(a), y = clock(b);
    if (!x || !y || !(x.sure || y.sure)) return null;
    if (x.h > 12 || x.zero && !x.mer) x.mer = x.h >= 12 && x.mer ? "p" : "";
    if (y.h > 12) y.mer = "";
    let s, e;
    if (x.mer || x.h > 12) s = mins(x, x.h > 12 ? "" : x.mer);
    if (y.mer || y.h > 12) e = mins(y, y.h > 12 ? "" : y.mer);
    if (s === undefined && e === undefined) {
      if (x.zero || y.zero) { s = mins(x, ""); e = mins(y, ""); }
      else { // "9:00-9:50", "1:00-2:15": classes rarely start before 8am
        s = mins(x, x.h < 7 ? "p" : x.h === 12 ? "p" : "a");
        e = mins(y, "a"); if (e <= s) e += 720;
      }
    } else if (s === undefined) { // "9:00-9:50 AM", "11-12:15pm"
      if (x.zero) s = mins(x, "");
      else { s = mins(x, y.mer || (x.h < 7 ? "p" : "a")); if (s >= e) s = mins(x, "a"); }
    } else if (e === undefined) { // "9am-9:50"
      e = y.zero ? mins(y, "") : mins(y, x.mer || "a"); if (e <= s && e + 720 < 1440) e += 720;
    }
    if (!(e > s) || e - s > 360 || e - s < 15) return null; // skips office hours and typos
    return { s, e };
  }

  function parseMeetings(text) {
    const t = String(text).replace(/[\u00a0\u2007\u202f]/g, " "), found = [];
    const add = (m, days, a, b) => {
      const d = parseDays(days), r = parseRange(a, b);
      if (!d || !r) return;
      if (found.some(f => m.index < f.end && f.index < m.index + m[0].length)) return;
      found.push({ days: d, s: r.s, e: r.e, index: m.index, end: m.index + m[0].length });
    };
    for (const m of t.matchAll(FIRST)) add(m, m[1], m[2] || m[4], m[3] || m[5]);
    for (const m of t.matchAll(LAST)) add(m, m[5], m[1] || m[3], m[2] || m[4]);
    return found.sort((a, b) => a.index - b.index);
  }

  const fmt = x => { const h = Math.floor(x / 60), m = x % 60; return `${(h + 11) % 12 + 1}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`; };
  const describe = m => `${m.days.map(d => DAYS[d]).join("/")} ${fmt(m.s)}-${fmt(m.e)}`;
  const same = (a, b) => a.s === b.s && a.e === b.e && a.days.join() === b.days.join();

  function overlap(a, b) {
    if (a.s >= b.e || b.s >= a.e) return null; // back to back is fine
    const days = a.days.filter(d => b.days.includes(d));
    return days.length ? { days, s: Math.max(a.s, b.s), e: Math.min(a.e, b.e) } : null;
  }

  // "MATH 32B", "Com Sci 31", "CS-101A"
  const COURSE = /\b([A-Z][A-Za-z&]{1,9}(?:[ .-][A-Z][A-Za-z&]{0,9}){0,2})[ -]?((?:[A-Z]{1,2})?(?:\d{3}00|\d{1,4})[A-Z]{0,3})\b/g;
  const NOT = /^(Enrolled|Enrollment|Seats?|Left|Taken|Available|Remaining|Capacity|Waitlist(?:ed)?|Wait|Closed|Status|Credits?|Cr|Online|Floor|Building|Lec|Lecture|Dis|Discussion|Lab|Sem|Seminar|Sec|Section|Room|Rm|Class|Nbr|Number|Hours|Type|Level|Suite|Box|Show|Step|Registered|Planned|Dropped|Waiting|Campus|Hall|Bldg|Building|Pavilion|Auditorium|Center|Tower|Library|Units?|Page|Week|Session|Full|Open|Tut|Spots?|Of|Fall|Winter|Spring|Summer|Term|CRN|(?:Mon|Tues?|Wednes|Wed|Thur?s?|Fri|Satur|Sat|Sun)(?:days?)?|Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|MWF|TR|MW|TTh|(?:Mo|Tu|We|Th|Fr|Sa|Su){2,7}|AM|PM|Date|Start|End)$/i;
  function courseAt(text, capsOnly = false) {
    // "Mathematics (MATH) 32B" style
    const p = String(text).match(/\(([A-Z][A-Z& ]{1,9})\)\s*((?:[A-Z]{1,2})?\d{1,4}[A-Z]{0,3})\b/);
    if (p) return { name: `${p[1]} ${p[2]}`, end: p.index + p[0].length };
    const all = [...String(text).matchAll(COURSE)];
    for (const m of [...all.filter(m => m[1] === m[1].toUpperCase()), ...(capsOnly ? [] : all)]) { // MATH 32B beats Hall 39
      const words = m[1].split(/[ .-]/);
      while (words.length && NOT.test(words[0])) words.shift();
      if (!words.length || words.some(w => NOT.test(w)) || /^(19|20)\d\d$/.test(m[2]) || /\d{5}/.test(m[2]) && m[1] !== m[1].toUpperCase()) continue;
      return { name: `${words.join(" ")} ${m[2]}`, end: m.index + m[0].length };
    }
    return null;
  }
  const courseIn = (text, capsOnly) => courseAt(text, capsOnly)?.name || "";
  const norm = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, "");

  // Compare the meetings on a page with everything saved for the active term.
  function check(meetings, course, state, term = state.terms.find(t => t.id === state.active)) {
    if (!term) return [];
    const out = [];
    for (const list of term.lists) {
      if (list.off) continue;
      for (const c of list.classes) for (const have of c.meetings) for (const m of meetings) {
        const o = overlap(m, have);
        if (!o) continue;
        const mine = !!course && norm(course) === norm(c.course || courseIn(c.name) || c.name);
        if (mine && same(m, have)) continue; // it's the class you already saved
        if (!out.some(x => x.cls === c && x.list === list)) out.push({ cls: c, list, o, mine, same: same(m, have) });
      }
    }
    const rank = { registered: 0, busy: 1, plan: 2, backup: 3 };
    return out.sort((a, b) => rank[a.list.kind] - rank[b.list.kind]);
  }
  const line = c => `${c.cls.name} (${c.list.name}), ${c.o.days.map(d => DAYS[d]).join("/")} ${fmt(c.o.s)}-${fmt(c.o.e)}`
    + (c.mine ? ". Same course, so fine if you're switching" : "");

  // The saved term for the term a page shows. A page about another term isn't checked against this one.
  const isTerm = n => /^(Fall|Winter|Spring|Summer)\b.*\b20\d\d$/i.test(n);
  function termFor(state, name) {
    const active = state.terms.find(t => t.id === state.active) || state.terms[0];
    if (!name) return active;
    return state.terms.find(t => norm(t.name) === norm(name)) || (isTerm(active.name) ? null : active);
  }

  const when = n => { const m = String(n).match(/^(\w+).*(20\d\d)$/); return m ? +m[2] * 10 + ["winter", "spring", "summer", "fall"].indexOf(m[1].toLowerCase()) : 0; };
  // Copy the classes a schedule page shows into the saved term. Replaces only what an earlier read of that page put there.
  function sync(state, page, reset = false) {
    if (!page?.sections.length && !page?.gone?.length) return { state, changed: false };
    const src = page.src || "ucla", idOf = x => (src === "ucla" ? "ucla:" : "read:") + norm(x.course + x.section);
    const next = JSON.parse(JSON.stringify(state));
    let term = termFor(next, page.term);
    let moved = false; // a student can still look at another term while the planner is open
    const was = next.terms.find(t => t.id === next.active);
    if (!term && !page.sections.length) return { state, changed: false };
    if (!term) { term = newTerm(page.term); next.terms.push(term); moved = true; }
    else if (page.term && !isTerm(term.name)) { term.name = page.term; moved = true; }
    if (reset) delete term.skip;
    const skip = new Set(term.skip || []);
    const seen = new Set([...page.sections, ...(page.gone || [])].map(idOf));
    for (const [kind, mine] of [["registered", x => x.status], ["plan", x => !x.status]]) {
      const list = term.lists.find(l => l.kind === kind); if (!list) continue;
      const fresh = page.sections.filter(mine).map(x => ({ id: idOf(x), src, name: `${x.course} ${x.section}`.trim(), course: x.course, section: x.section, ...(x.status ? { status: x.status } : {}), meetings: x.meetings })).filter(x => !skip.has(x.id));
      const names = new Set(fresh.map(x => norm(x.name)));
      // The same class typed in by hand gives way to the one read from the page.
      const twin = c => fresh.some(x => norm(courseIn(c.name) || c.name) === norm(x.course) && x.meetings.length && x.meetings.length === c.meetings.length && x.meetings.every((m, i) => same(m, c.meetings[i])));
      // Keep the order steady, so two open pages don't keep reshuffling each other's classes.
      const had = list.classes.filter(c => c.src).map(c => { const x = fresh.find(x => x.id === c.id); return x ? JSON.stringify({ ...x, src: c.src }) === JSON.stringify(c) ? c : x : (c.src !== src || !page.sections.length) && !seen.has(c.id) ? c : null; }).filter(Boolean);
      const now = [...had, ...fresh.filter(x => !had.some(c => c.id === x.id)), ...list.classes.filter(c => !c.src && !names.has(norm(c.name)) && !twin(c))];
      if (JSON.stringify(now) !== JSON.stringify(list.classes)) moved = true;
      list.classes = now;
    }
    if (moved && !(when(term.name) && when(term.name) < when(was?.name) && was.lists.some(l => l.classes.length))) next.active = term.id; // looking up an old term doesn't switch to it
    return { state: next, changed: JSON.stringify(next) !== JSON.stringify(state) };
  }

  const uid = () => Math.random().toString(36).slice(2, 9);
  const newTerm = name => ({ id: uid(), name, lists: [
    { id: uid(), kind: "registered", name: "Current classes", classes: [] },
    { id: uid(), kind: "busy", name: "Clubs, work, other", classes: [] },
    { id: uid(), kind: "plan", name: "Planned classes", classes: [] },
    { id: uid(), kind: "backup", name: "Backup plan", classes: [] }] });
  const blank = () => { const t = newTerm("My term"); return { v: 1, active: t.id, terms: [t], sites: [] }; };

  // Plans saved by older versions: new list names, and the list for clubs and work.
  function upgrade(state) {
    for (const t of state.terms) {
      if (!t.lists.some(l => l.kind === "busy")) t.lists.splice(1, 0, { id: uid(), kind: "busy", name: "Clubs, work, other", classes: [] });
      for (const l of t.lists) l.name = { Registered: "Current classes", "Current plan": "Planned classes" }[l.name] || l.name;
    }
    return state;
  }

  // Weekly repeating events from an .ics calendar, in local time.
  function weekly(ics, now = new Date()) {
    const out = []; let e = null;
    const when = v => { const m = v.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(Z?)$/); if (!m) return null; const a = m.slice(1, 7).map(Number); return m[7] ? new Date(Date.UTC(a[0], a[1] - 1, ...a.slice(2))) : new Date(a[0], a[1] - 1, ...a.slice(2)); };
    for (const l of ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
      if (l === "BEGIN:VEVENT") { e = {}; continue; }
      if (!e) continue;
      if (l === "END:VEVENT") {
        const { s, t, r, n } = e; e = null;
        if (!s || !t || !r || !n) continue;
        const R = Object.fromEntries(r.split(";").map(x => x.split("=")));
        if (!/^(WEEKLY|DAILY)$/.test(R.FREQ)) continue;
        if (R.UNTIL) { const u = when(R.UNTIL.length === 8 ? R.UNTIL + "T235959" : R.UNTIL); if (u && u < now) continue; }
        const a = s.getHours() * 60 + s.getMinutes(), b = a + Math.round((t - s) / 6e4);
        if (b <= a || b > 1440) continue;
        const D = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
        const days = R.FREQ === "DAILY" ? [0, 1, 2, 3, 4, 5, 6] : [...new Set((R.BYDAY || D[(s.getDay() + 6) % 7]).split(",").map(x => D.indexOf(x.slice(-2))).filter(x => x >= 0))].sort();
        if (!out.some(o => o.name === n && o.meetings[0].s === a && o.meetings[0].days.join() === days.join())) out.push({ name: n, meetings: [{ days, s: a, e: b }] });
        continue;
      }
      const i = l.indexOf(":"), k = l.slice(0, i), v = l.slice(i + 1), day = /VALUE=DATE\b/.test(k);
      if (/^SUMMARY/.test(k)) e.n = v.replace(/\\([,;\\])/g, "$1").trim().slice(0, 60);
      else if (/^DTSTART/.test(k) && !day) e.s = when(v);
      else if (/^DTEND/.test(k) && !day) e.t = when(v);
      else if (/^RRULE/.test(k)) e.r = v;
    }
    return out;
  }

  globalThis.ClashCore = { V, weekly, DAYS, parseMeetings, parseDays, parseRange, overlap, describe, courseIn, courseAt, NOT, check, line, norm, termFor, sync, upgrade, newTerm, blank, uid, HAS_TIME, HAS_CLOCK, fmt };
})();
