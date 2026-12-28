// Finds class meetings on any page, including inside open shadow DOM. Only reads.
(() => {
  if (globalThis.ClashScan) return;
  const C = globalThis.ClashCore, SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|TEXTAREA|OPTION|SELECT|STAGGR-MARK)$/i;

  const up = n => n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.assignedSlot || n.parentNode;

  // Text of an element with a space between pieces, so table cells don't run together.
  function textOf(root, max = 6000) {
    let t = "";
    const go = n => {
      if (t.length > max) return;
      if (n.nodeType === 3) { t += n.data; return; }
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1 && SKIP.test(n.tagName)) return;
      t += " ";
      if (n.shadowRoot) n.shadowRoot.childNodes.forEach(go);
      n.childNodes.forEach(go);
      t += " ";
    };
    go(root);
    return t.replace(/\s+/g, " ").trim();
  }

  function* walk(root) {
    for (const n of root.childNodes) {
      if (n.nodeType === 3) { if (C.HAS_CLOCK.test(n.data)) yield n; continue; }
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
      const mine = (node.data.match(/\d{1,2}(?::\d\d)?|noon/gi) || []);
      const m = all.filter(x => mine.some(c => new RegExp(`(?<!\\d)${c}(?![\\d:])`, "i").test(t.slice(x.index, x.end))));
      return m.length && all.length <= 4 ? { el, meetings: m } : null;
    }
    return null;
  }

  // The course a meeting belongs to: the row first, then headings above it.
  function courseFor(el) {
    let n = el;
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
  globalThis.ClashScan = { SKIP, scan, textOf, rowFor, courseFor, sectionFor, shadows, up };
})();
