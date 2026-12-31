// Finds class meetings on any page, including inside open shadow DOM. Only reads.
(() => {
  if (globalThis.ClashScan) return;
  const C = globalThis.ClashCore, SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|TEXTAREA|OPTION|SELECT|STAGGR-MARK)$/i;

  const up = n => n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.assignedSlot || n.parentNode;

  const BREAK = "\u241e", ROW = "tr,[role=row]";
  // Banner and others print all seven day letters and highlight the ones a class meets on. Returns only those days, or
  // nothing if it can't tell which are on. null means this isn't a row of days.
  const WEEK = { MTWTF: "MTWRF", MTWRF: "MTWRF", MTWTFS: "MTWRFS", MTWRFS: "MTWRFS", MTWTFSS: "MTWRFSU", MTWRFSU: "MTWRFSU", SMTWTFS: "UMTWRFS", UMTWRFS: "UMTWRFS" };
  const NAME = { M: "Mon", T: "Tue", W: "Wed", R: "Thu", F: "Fri", S: "Sat", U: "Sun" };
  const ON = /(?:^|[-_ ])(?:highlight(?:ed)?|active|selected|on|checked|meets)(?:$|[-_ ])/i;
  function week(n) {
    const k = n.children; if (!k || k.length < 5 || k.length > 7) return null;
    const words = []; for (const x of k) { if (x.childElementCount > 2) return null; const t = x.textContent.trim(); if (!/^[A-Za-z]{1,9}\.?$/.test(t)) return null; words.push(t); }
    const days = WEEK[words.map(w => /^th/i.test(w) ? "T" : w[0].toUpperCase()).join("")]; if (!days || words.some(w => w.length > 3 && !/day$/i.test(w))) return null;
    const lit = e => ["aria-checked", "aria-selected", "aria-pressed", "aria-current"].some(a => e.getAttribute(a) === "true") || ON.test(e.getAttribute("class") || "") || !!e.checked;
    const on = [...days].filter((_, i) => lit(k[i]) || [...k[i].querySelectorAll("*")].some(lit));
    return on.length && on.length < days.length ? on.map(d => NAME[d]).join(" ") : "";
  }
  // Some sites split a time across elements: "03" ":" "35".
  const tidy = t => t.replace(/\b(\d{1,2}) : ([0-5]\d)\b/g, "$1:$2");

  // Text of an element with a space between pieces, so table cells don't run together.
  function textOf(root, max = 6000) {
    let t = "";
    const go = n => {
      if (t.length > max) return;
      if (n.nodeType === 3) { t += n.data; return; }
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1 && SKIP.test(n.tagName)) return;
      const w = n.nodeType === 1 ? week(n) : null; if (w !== null) { t += ` ${w} `; return; }
      t += " ";
      if (n.shadowRoot) n.shadowRoot.childNodes.forEach(go);
      n.childNodes.forEach(go);
      t += " ";
    };
    go(root);
    return tidy(t.replace(/\s+/g, " ")).trim();
  }

  // The page's text in reading order, remembering which node each piece came from. With rows, table rows are kept apart.
  function pieces(root, rows = false) {
    const list = []; let text = "";
    const add = (node, t) => {
      if (/\d $/.test(text) && /^:(?:$|[0-5]\d)/.test(t) || /\d: $/.test(text) && /^[0-5]\d\b/.test(t)) text = text.slice(0, -1);
      list.push({ node, at: text.length, t }); text += t + " ";
    };
    const go = n => {
      if (n.nodeType === 3) { const t = n.data.replace(/\s+/g, " ").trim(); if (t) add(n, t); return; }
      if (n.nodeType !== 1 && n.nodeType !== 11 || n.nodeType === 1 && SKIP.test(n.tagName)) return;
      const w = n.nodeType === 1 ? week(n) : null; if (w !== null) { if (w) add(n.firstElementChild.firstChild || n.firstElementChild, w); return; }
      const row = rows && n.nodeType === 1 && n.matches(ROW); if (row) text += BREAK + " ";
      if (n.shadowRoot) n.shadowRoot.childNodes.forEach(go);
      n.childNodes.forEach(go);
      if (row) text += BREAK + " ";
    };
    go(root);
    return { list, text };
  }

  // A subject and number in neighboring cells: "MATH" | "1510", or "Computer Science" | "101".
  function splitCourse(a, b) {
    if (!/^(?:[A-Z]{1,2})?\d{1,5}[A-Z]{0,3}$/.test(b) || C.NOT.test(a)) return "";
    return /^[A-Z][A-Z&\- ]{1,9}$/.test(a) && /\d{2}/.test(b) || /^[A-Z][A-Za-z&,'\- ]{2,45}$/.test(a) && /^\d{3,4}[A-Z]{0,2}$/.test(b) && !a.split(" ").some(w => C.NOT.test(w)) ? `${a} ${b}` : "";
  }

  function* walk(root) {
    for (const n of root.childNodes) {
      if (n.nodeType === 3) { if (C.HAS_CLOCK.test(n.data) || /^\s*[ap]\.?m\b/i.test(n.data)) yield n; continue; }
      if (n.nodeType !== 1 || SKIP.test(n.tagName)) continue;
      if (n.shadowRoot) yield* walk(n.shadowRoot);
      yield* walk(n);
    }
  }
  function shadows(root, out = []) {
    root.querySelectorAll("*").forEach(e => { if (e.shadowRoot && !SKIP.test(e.tagName)) { out.push(e.shadowRoot); shadows(e.shadowRoot, out); } });
    return out;
  }

  // Climb from a clock time to the smallest element that holds a whole meeting.
  function rowFor(node) {
    let el = up(node);
    for (let i = 0; el && el.nodeType === 1 && i < 7; i++, el = up(el)) {
      const t = textOf(el, 700);
      if (t.length > 600) return null;
      const all = C.parseMeetings(t);
      if (!all.length) continue;
      // Office hours and stray times must not borrow another class's meeting further up.
      const mine = ((/\d|noon/i.test(node.data) ? node.data : textOf(up(node), 200)).match(/\d{1,2}(?::\d\d)?|noon/gi) || []);
      const m = all.filter(x => mine.some(c => new RegExp(`(?<!\\d)${c}(?![\\d:])`, "i").test(t.slice(x.index, x.end))));
      return m.length && all.length <= 4 ? { el, meetings: m } : null;
    }
    return null;
  }

  // The course a meeting belongs to: the row first, then headings above it.
  function courseFor(el) {
    let n = el;
    const tr = el.closest(ROW), cells = tr ? [...tr.children].map(x => textOf(x, 60)) : [];
    const k = cells.findIndex((x, i) => i && splitCourse(cells[i - 1], x)); if (k > 0) return splitCourse(cells[k - 1], cells[k]);
    for (let i = 0; n && n.nodeType === 1 && i < 9; i++, n = up(n)) {
      if (i < 4) {
        const t = textOf(n, 900);
        if (t.length <= 800) {
          // Rooms come after the time ("Mathematical Sciences 5137"), so there only a code in capitals counts.
          const m = C.parseMeetings(t)[0], c = m ? C.courseIn(t.slice(0, m.index)) || C.courseIn(t.slice(m.end), true) : C.courseIn(t);
          if (c) return c;
        }
      }
      let p = n.previousElementSibling;
      for (let k = 0; p && k < 40; k++, p = p.previousElementSibling) {
        const t = textOf(p, 500), c = C.courseIn(t.slice(0, 300));
        if (c) return c;
      }
    }
    return "";
  }

  function scan(root = document.body) {
    const seen = new Map();
    if (!root) return [];
    for (const n of walk(root)) {
      const r = rowFor(n);
      if (r && !seen.has(r.el)) seen.set(r.el, r);
    }
    // Drop a big container when a smaller element inside it already has the meeting.
    const all = [...seen.values()];
    return all.filter(r => !all.some(o => o !== r && r.el.contains(o.el) && o.meetings.length >= r.meetings.length))
      .map(r => ({ ...r, course: courseFor(r.el) }));
  }

  // Kind of section, for naming imports.
  function sectionFor(el) {
    let n = el;
    for (let i = 0; n && n.nodeType === 1 && i < 6; i++, n = up(n)) {
      const t = textOf(n, 700); if (t.length > 600) return "";
      if (C.parseMeetings(t).length > 1) return ""; // now it covers other classes too
      const m = t.match(/\b(Lec(?:ture)?|Dis(?:cussion)?|Lab(?:oratory)?|Sem(?:inar)?|Tut(?:orial)?|Rec(?:itation)?)\b\.?\s*(\d{1,3}[A-Z]?)?\b/i);
      if (m) return m[1].slice(0, 3).replace(/^./, x => x.toUpperCase()) + (m[2] ? " " + m[2] : "");
    }
    return "";
  }
  globalThis.ClashScan = { SKIP, BREAK, ROW, pieces, splitCourse, scan, textOf, rowFor, courseFor, sectionFor, shadows, up };
})();
