// Reads a student's own schedule at any school: which classes they're enrolled in, waitlisted for, or planning. Only reads.
// Like ucla.js it follows the page's text in reading order. It looks for a course code, then a status word such as
// "Registered" or "Waitlisted", then the days and times. A class with no status of its own is never taken as the student's.
(() => {
  if (globalThis.ClashAny) return;
  const C = globalThis.ClashCore, P = globalThis.ClashScan, ROW = P.ROW;

  // ----- terms: "Fall 2026", "Fall Semester 2026", "2026 Fall", "2026-2027 Spring"
  const SEASON = "Fall|Autumn|Winter|Spring|Summer";
  const TERM = new RegExp(`\\b(?:(${SEASON})\\b(?:\\s(?:Quarter|Semester|Term|Session|Sessions|[A-Z]))?,?\\s(20\\d\\d)|(20\\d\\d)(?:\\s?[-\\u2013/]\\s?(?:20)?(\\d\\d))?\\s(${SEASON}))\\b`, "gi");
  const termsIn = t => [...String(t || "").matchAll(TERM)].map(m => {
    const s = (m[1] || m[5]).toLowerCase().replace("autumn", "fall").replace(/^./, x => x.toUpperCase());
    return { at: m.index, name: `${s} ${m[2] || (m[4] && s !== "Fall" ? "20" + m[4] : m[3])}` };
  });
  function chosen() {
    for (const r of [document, ...P.shadows(document)]) for (const s of r.querySelectorAll("select")) {
      const t = termsIn(s.selectedOptions[0]?.textContent)[0]; if (t) return t.name;
    }
    return "";
  }
  // The term a page is showing: the chosen option of a term menu. Otherwise the only term it mentions.
  function term(text = P.textOf(document.body, 20000)) {
    const all = new Set(termsIn(text).map(t => t.name));
    return chosen() || (all.size === 1 ? [...all][0] : "");
  }

  // ----- is this the student's own schedule?
  const URLS = /bwskfshd|P_CrseSchd|registrationHistory|classRegistration|SSR_SSENRL_(?:LIST|SCHD|CART)|SSR_STUDENT_FL|SSR_VW_CLASS|Planning\/DegreePlans/i;
  const TITLE = /\b(?:(?:my|your|student|current|detail(?:ed)?|weekly)\s+(?:\w+\s+){0,2}(?:schedules?|classes|courses|enrollments?|registrations?)|class schedule for|schedule details|(?:registered|enrolled) (?:classes|courses)|registration history|plan (?:&|and) schedule|active registrations?)\b/i;
  const PUBLIC = /\b(?:search|catalog|browse|find)\b/i;
  function isSchedule() {
    if (URLS.test(location.href)) return true;
    const heads = [document, ...P.shadows(document)].flatMap(r => [...r.querySelectorAll("h1,h2,h3,caption,legend,[role=heading]")]).slice(0, 60).map(h => P.textOf(h, 200));
    return [document.title, ...heads].some(t => TITLE.test(t) && !PUBLIC.test(t));
  }

  // ----- status words. The whole piece of text has to be the status, so "Enrolled: 20 of 30" and "Register" don't count.
  const LEAD = "^\\W*(?:status:?\\s*)?(?:(?:web|currently|you are|you're)\\s+)?";
  const STATUS = [
    ["gone", new RegExp(LEAD + "(?:dropped|withdrawn|withdrew|deleted|cancell?ed|not (?:registered|enrolled))\\b(?!:?\\s*\\d)", "i")],
    ["waitlisted", new RegExp(LEAD + "(?:wait[- ]?listed|waiting|on (?:the )?wait[- ]?list)\\b(?!:?\\s*\\d)", "i")],
    ["enrolled", new RegExp(LEAD + "(?:registered|enrolled)\\b\\W*(?:(?:on|via|by|through|but|web|in person)\\b.*)?$", "i")],
    ["planned", new RegExp(LEAD + "planned\\W*$", "i")]];
  const GROUP = /^(?:(?:my|your|current|currently)\s+)*(registered|enrolled|wait[- ]?listed|planned|dropped|withdrawn)(?:\/\w+)?\s+(?:courses|classes|sections)\b.{0,20}$/i;
  const LABEL = /^(?:cap(?:acity)?|seats|avail(?:able)?|max(?:imum)?|open|closed|crn|units|credits|section|days?|times?|wait(?:list)?|remaining|instructor|actual)$/i;
  const kindOf = t => t.length <= 70 ? STATUS.find(([, r]) => r.test(t))?.[0] : undefined;
  const CONTROL = "a,button,label,option,nav,th,[role=tab],[role=button],[role=columnheader],[role=navigation]";

  function statuses(list) {
    const all = list.map((p, i) => {
      const kind = kindOf(p.t), el = P.up(p.node); if (!kind || el.closest(CONTROL)) return null;
      const next = list[i + 1]?.t || "", prev = list[i - 1]?.t || "";
      if (LABEL.test(next) || LABEL.test(prev)) return null; // a column heading
      if (!el.closest("td,[role=cell],[role=gridcell]") && /^:?\s*\d{1,3}(?:\s*(?:\/|of)\s*\d{1,3})?$/.test(next)) return null; // a head count
      return { i, at: p.at, kind };
    }).filter(Boolean);
    // "Enrolled Dropped Waitlisted" side by side explains the icons. It isn't about a class.
    return all.filter(s => !all.some(o => Math.abs(o.i - s.i) === 1 && o.kind !== s.kind));
  }

  // ----- where each class starts
  const sigOf = n => { const c = n.closest("td,th,[role=cell],[role=gridcell]"); return c ? "c" + [...c.parentNode.children].indexOf(c) : n.tagName + "." + n.className; };
  function anchors(list, text, meets) {
    const all = [];
    list.forEach((p, i) => {
      const el = P.up(p.node); if (el.closest("button,nav,option,label")) return;
      const tr = el.closest(ROW), split = i && tr && P.up(list[i - 1].node).closest(ROW) === tr ? P.splitCourse(list[i - 1].t, p.t) : "";
      const long = p.t.match(/(?:^|[|:] ?)([A-Z][A-Za-z&,'\- ]{2,50}) ((?:[A-Z]{1,2})?\d{1,5}[A-Z]{0,3}),? Section\b/), found = long ? { name: `${long[1]} ${long[2]}`, end: long.index + long[0].length - 7 } : C.courseAt(p.t.slice(0, 120));
      if (!split && !found) return;
      const end = split ? p.at + p.t.length : p.at + found.end, name = split || found.name, first = split ? list[i - 1] : p;
      if (meets.some(m => m.index < end && m.end > first.at)) return; // "MoWeFr 9:00AM" is a time
      const near = meets.filter(m => m.end <= first.at).pop();
      const room = near && meets.length && (tr ? tr === P.up(list[near.i].node).closest(ROW) : first.at - near.end < 60);
      const after = text.slice(end, end + 24), sec = after.match(/^\s*(?:[-,:.]\s*)?(?:(?:Section|Sec\.?)\s*#?\s*(\w{1,4})|(\d{2,3}[A-Z]{0,2}|[A-Z]{1,2}\d{1,3}))\b(?![:/.]\d)/i) || after.match(/^\s*[-,.]\s*(\d{1,3}[A-Z]{0,2}|[A-Z]{1,2})\b(?![:/.]\d)/);
      all.push({ at: first.at, end, name, tr, sig: sigOf(el), el, room, sec: (sec?.[1] || sec?.[2] || "").toUpperCase(), score: (/^[A-Z&\-. ]+ /.test(name) ? 2 : 0) + (sec ? 1 : 0) + (long ? 3 : 0) + (split ? 2 : 0) });
    });
    // "Olin 155" after a time is a room, unless it sits where the page puts its course codes.
    const real = new Set(all.filter(a => !a.room).map(a => a.sig));
    return real.size ? all.filter(a => !a.room || real.has(a.sig)) : all;
  }

  const KIND = "Lecture|Laboratory|Discussion|Seminar|Recitation|Tutorial|Studio|Practicum|Clinical|Lec|Lab|Dis|Sem|Rec|Tut";
  const short = k => k.slice(0, 1).toUpperCase() + k.slice(1, 3).toLowerCase();
  const NUMBERED = new RegExp(`(?:^|[\\s(])(?:(\\d{2,3}[A-Z]?|[A-Z]\\d{1,2})[ -]+(${KIND})|(${KIND})[ -]+(?:Section )?(\\d{1,3}[A-Z]?))\\b`, "gi");
  const PLAIN = new RegExp(`\\b(${KIND})\\b`, "i");

  function read(root = document.body) {
    if (!root) return null;
    const { list, text } = P.pieces(root, true);
    if (!C.HAS_CLOCK.test(text) && !list.some(p => kindOf(p.t))) return null;
    const at = x => { let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].at <= x) lo = m; else hi = m - 1; } return lo; };
    const meets = C.parseMeetings(text).map(m => ({ ...m, i: at(m.index) }));
    const marks = statuses(list), groups = list.filter(p => p.t.length < 60 && !P.up(p.node).closest("a,button,label,option,nav,[role=tab]")).map(p => ({ at: p.at, m: p.t.match(GROUP) })).filter(g => g.m).map(g => ({ at: g.at, kind: kindOf(g.m[1]) }));
    const between = (a, b) => marks.some(s => s.at >= a && s.at < b) || meets.some(m => m.index >= a && m.index < b);

    // Several codes can name one class: a title like "Calculus 2", then "MATH 1520".
    const segs = [];
    for (const a of anchors(list, text, meets)) {
      const s = segs.at(-1), l = s?.at(-1);
      if (l && l.tr === a.tr && !(between(l.end, a.at) && (!a.tr || a.sig === s[0].sig))) s.push(a); else segs.push([a]);
    }
    const src = "page:" + location.host + location.pathname, personal = isSchedule();
    const empty = /\b(?:no|any) (?:\w+ )?(?:classes|courses|registrations?)\b|\bnot (?:registered|enrolled) (?:in|for)\b/i.test(text), lost = personal && !empty && C.HAS_CLOCK.test(text);
    if (!segs.length) return lost ? { term: term(text), sections: [], gone: [], sure: false, stated: false, src, unread: true } : null;
    // A status or time can come before the code in its own row.
    const start = segs.map((s, k) => {
      const a = s[0]; if (!a.tr || segs[k - 1]?.[0].tr === a.tr || segs[k + 1]?.[0].tr === a.tr) return a.at;
      const p = list.find(p => a.tr.contains(p.node)); return p && p.at > (segs[k - 1]?.at(-1).end ?? -1) ? p.at : a.at;
    });
    // Everything after the list, such as office hours in a footer, belongs to no class.
    let box = segs[0][0].el; if (segs.length > 1) while (box && !segs.every(s => box.contains(s[0].el))) box = P.up(box);
    const last = segs.length > 1 && box?.nodeType === 1 ? list.filter(p => box.contains(p.node)).pop() : null, stop = last ? last.at + last.t.length : text.length;

    const picked = chosen(), terms = termsIn(text), mine = [], loose = [], gone = [];
    segs.forEach((s, k) => {
      const from = start[k], cut = groups.find(g => g.at > s.at(-1).end)?.at ?? Infinity;
      const to = Math.max(s.at(-1).end, Math.min(start[k + 1] ?? stop, stop, cut, from + (segs.length > 1 ? 3000 : 1200))), body = text.slice(from, to);
      const a = s.reduce((x, y) => y.score > x.score ? y : x), sec = a.sec || s.find(x => x.sec)?.sec || "";
      const own = marks.find(m => m.at >= from && m.at < to), heading = groups.filter(g => g.at < from).pop();
      const status = own?.kind || heading?.kind || "";
      let got = C.parseMeetings(body); if (!got.length) got = C.parseMeetings(body.replaceAll(P.BREAK, " "));
      const nodeOf = m => { const f = from + m.index, t = from + m.end; return list.find(p => p.at < t && p.at + p.t.length > f && (C.HAS_CLOCK.test(p.t) || /^[ap]\.?m\b/i.test(p.t)))?.node; };
      // A class's times share a place in the layout. Hours in a footer or sidebar don't.
      const meetings = []; for (const m of got) {
        m.node = nodeOf(m); m.sig = m.node && (P.up(m.node).closest(ROW) ? "row" : sigOf(P.up(m.node)));
        if (meetings.length && m.sig !== meetings[0].sig) continue;
        if (meetings.length && m.index - meetings.at(-1).end > (segs.length > 1 ? 500 : 250)) break; meetings.push(m);
      }
      const t = termsIn(body)[0]?.name || picked || terms.filter(x => x.at < from).pop()?.name || (new Set(terms.map(x => x.name)).size === 1 ? terms[0].name : "");
      const kind = body.match(PLAIN)?.[1], base = [kind && short(kind), sec].filter(Boolean).join(" "), parts = new Map();
      // PeopleSoft lists a lecture and its lab as rows under one class, each with its own number.
      let name = base, prev = 0;
      for (const m of meetings) {
        const n = [...body.slice(prev, m.index).matchAll(NUMBERED)].pop(); prev = m.end;
        if (n) name = `${short(n[2] || n[3])} ${(n[1] || n[4]).toUpperCase()}`;
        parts.set(name, [...(parts.get(name) || []), m]);
      }
      if (!parts.size) parts.set(base, []);
      for (const [section, ms] of parts) {
        const out = { course: a.name, section, term: t, els: ms.map(m => m.node && P.rowFor(m.node)?.el).filter(Boolean), meetings: ms.map(({ days, s, e }) => ({ days, s, e })) };
        if (status === "gone") gone.push(out);
        else if (status) mine.push({ ...out, status: status === "planned" ? "" : status });
        else if (ms.length) loose.push(out);
      }
    });
    // The same class listed twice, or meeting at two times under one name.
    const join = xs => { const by = new Map(); for (const x of xs) { const id = [x.term, x.course, x.section].join("|"), o = by.get(id); if (!o) by.set(id, x); else { o.els.push(...x.els); for (const m of x.meetings) if (!o.meetings.some(y => C.describe(y) === C.describe(m))) o.meetings.push(m); } } return [...by.values()]; };
    const sections = join(mine);
    // With no status words, a page that says it's the student's schedule might still be. That needs a yes first.
    const guess = !sections.length && personal && loose.length <= 25 ? join(loose).map(x => ({ ...x, status: "enrolled" })) : [];
    return { term: term(text), sections: sections.length ? sections : guess, gone, sure: personal && !!sections.length, stated: !!sections.length, src, unread: personal && !sections.length && !guess.length && !gone.length && lost };
  }

  // Text around the first class time, so an unreadable page can be fixed. Long numbers and emails are blanked out.
  function report() {
    const { text } = P.pieces(document.body), i = Math.max(0, text.search(C.HAS_CLOCK) - 400);
    return `${location.host}${location.pathname}\n` + text.slice(i, i + 3000).replace(/\S+@\S+/g, "[email]").replace(/\d{6,}/g, "[number]");
  }

  globalThis.ClashAny = { read, term, report, isSchedule };
})();
