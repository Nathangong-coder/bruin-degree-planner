// Marks conflicting classes on the page and warns on enroll clicks. It never blocks, clicks or submits anything.
(() => {
  if (globalThis.ClashPage) { globalThis.ClashPage.run(); return; }
  const C = globalThis.ClashCore, P = globalThis.ClashScan, U = globalThis.ClashUCLA, KEY = "clash";
  const ENROLL = /\b(enrol+|register|registration|add|swap|exchange|waitlist|wait list|submit|finish|save|select)\b/i;
  let state = null, last = { term: "", rows: [], planner: null }, marks = new Map(), watched = new WeakSet(), timer = 0, alive = true;
  const COLOR = { registered: ["#b3261e", "#fff"], busy: ["#d9d3ea", "#2b2147"], plan: ["#ffd9a8", "#4a2500"], backup: ["#e3e7ea", "#22303a"] };
  const HEAD = { registered: "Clashes with a current class", busy: "Clashes with something outside class", plan: "Clashes with a planned class", backup: "Clashes with a backup plan" };

  function box(css) {
    const h = document.createElement("staggr-mark"), s = h.attachShadow({ mode: "open" });
    h.style.cssText = css; return [h, s];
  }
  const el = (tag, css, text) => { const n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; return n; };

  function badge(hits) {
    const [h, s] = box("all:initial;display:block;clear:both;flex-basis:100%;grid-column:1/-1;margin:4px 0;max-width:420px"), [bg, fg] = COLOR[hits[0].list.kind];
    const b = el("div", `font:600 13px/1.35 system-ui,sans-serif;background:${bg};color:${fg};border-radius:6px;padding:5px 8px;white-space:normal;text-align:left`);
    b.append(el("div", "", HEAD[hits[0].list.kind]));
    hits.slice(0, 4).forEach(x => b.append(el("div", "font-weight:400", C.line(x))));
    if (hits.length > 4) b.append(el("div", "font-weight:400", `and ${hits.length - 4} more`));
    s.append(b); return h;
  }

  function scan() {
    if (!state || !document.body) return [];
    const page = U.read(), name = page ? page.term : U.term(), term = C.termFor(state, name);
    last = { term: name, planner: page, rows: [] };
    // On the planner, a class you already have shouldn't be marked because of one you're only considering.
    last.rows = page?.sections.length
      ? page.sections.map(r => ({ ...r, hits: C.check(r.meetings, r.course, state, term).filter(h => !r.status || /registered|busy/.test(h.list.kind)) }))
      : P.scan().map(r => ({ ...r, hits: C.check(r.meetings, r.course, state, term) }));
    return last.rows;
  }
  // Keep "Current classes" the same as the planner. Writing it triggers another run, which then finds nothing to change.
  function sync(reset) {
    const r = C.sync(state, U.read(), reset);
    if (!r.changed) return;
    state = r.state;
    try { chrome.storage.local.set({ [KEY]: state })?.catch?.(() => {}); } catch { stop(); }
  }
  function run(reset = false) {
    if (!alive || !state) return;
    sync(reset === true);
    const rows = scan(), keep = new Set();
    let n = 0;
    for (const r of rows) {
      if (!r.hits.length) continue;
      n++; keep.add(r.el);
      const sig = r.hits.map(C.line).join("|"), old = marks.get(r.el);
      if (old && old.sig === sig && old.node.isConnected) continue;
      old?.node.remove();
      const node = badge(r.hits);
      let row = r.el; // the time often sits in a narrow column, so widen to the whole row
      for (let i = 0; i < 3 && row.tagName !== "TR"; i++) {
        const up = P.up(row);
        if (!up || up.nodeType !== 1 || /^(BODY|HTML|TBODY|TABLE|UL|OL|MAIN)$/.test(up.tagName)) break;
        const t = P.textOf(up, 700);
        if (t.length > 600 || C.parseMeetings(t).length !== r.meetings.length) break;
        row = up;
      }
      const spot = /^(TR|TBODY|THEAD|TABLE)$/.test(row.tagName) ? [...row.querySelectorAll("td,th")].pop() || row : row;
      (/^(BUTTON|A|INPUT|LABEL)$/.test(spot.tagName) ? P.up(spot) : spot).append(node);
      marks.set(r.el, { node, sig });
    }
    for (const [k, v] of marks) if (!keep.has(k)) { v.node.remove(); marks.delete(k); }
    watch();
    try { chrome.runtime.sendMessage({ type: "count", n })?.catch?.(() => {}); } catch { stop(); }
    return n;
  }

  const seen = new MutationObserver(list => {
    const ours = n => n.nodeName === "STAGGR-MARK";
    if (list.every(m => [...m.addedNodes, ...m.removedNodes].length && [...m.addedNodes, ...m.removedNodes].every(ours))) return;
    later();
  });
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 500); };
  function watch() {
    for (const r of [document.body, ...P.shadows(document.body)]) if (r && !watched.has(r)) {
      watched.add(r); seen.observe(r, { childList: true, subtree: true, characterData: true });
    }
  }
  function stop() { alive = false; seen.disconnect(); clearTimeout(timer); } // extension was updated or removed

  // ----- the warning card
  let card = null;
  function toast(title, lines, tone = "registered") {
    card?.remove();
    const [h, s] = box("all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647;width:min(360px,calc(100vw - 32px))"), [bg, fg] = COLOR[tone];
    const b = el("div", `font:400 15px/1.45 system-ui,sans-serif;background:${bg};color:${fg};border-radius:12px;padding:14px 16px;box-shadow:0 8px 28px #0005`);
    b.setAttribute("role", "alert");
    b.append(el("div", "font-weight:700;margin-bottom:4px", title));
    lines.slice(0, 6).forEach(x => b.append(el("div", "margin:2px 0", x)));
    const c = el("button", `font:600 14px system-ui,sans-serif;margin-top:10px;min-height:40px;padding:6px 14px;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;cursor:pointer`, "Dismiss");
    c.onclick = () => h.remove(); b.append(c); s.append(b);
    document.documentElement.append(h); card = h;
  }
  function warn(rows) {
    const hits = [], names = new Set();
    rows.forEach(r => r.hits.forEach(x => { const l = C.line(x); if (!hits.some(y => C.line(y) === l)) hits.push(x); if (r.course) names.add(r.course); }));
    if (!hits.length) return;
    const kinds = ["registered", "busy", "plan", "backup"], top = kinds.find(k => hits.some(x => x.list.kind === k));
    toast(`Heads up: ${[...names].slice(0, 2).join(" and ") || "this class"} overlaps your schedule`, hits.map(C.line), top);
  }
  // The section around a control, however far up its meeting time sits.
  function near(node) {
    for (let n = node, i = 0; n && n.nodeType === 1 && n !== document.body && i < 12; i++, n = P.up(n)) {
      const t = P.textOf(n, 2000); if (t.length > 1800) return [];
      const meetings = C.parseMeetings(t);
      if (meetings.length > 4) return []; // that's a whole list, not one class
      if (meetings.length) { const course = P.courseFor(n); return [{ meetings, course, hits: C.check(meetings, course, state, C.termFor(state, last.term)) }]; }
    }
    return [];
  }
  const checked = () => [document, ...P.shadows(document)].flatMap(r => [...r.querySelectorAll("input[type=checkbox]:checked,input[type=radio]:checked")]).slice(0, 40).flatMap(near);

  document.addEventListener("click", e => {
    if (!alive || !state) return;
    // "change" events don't leave shadow DOM, clicks do. The box already has its new value here.
    const input = e.composedPath()[0];
    if (input?.matches?.("input[type=checkbox],input[type=radio]")) { if (input.checked) warn(near(input)); return; }
    const t = e.composedPath().find(n => n.nodeType === 1 && n.matches?.("button,a,[role=button],input[type=submit],input[type=button]"));
    if (!t || t.tagName === "STAGGR-MARK") return;
    const label = [t.textContent, t.value, t.title, t.getAttribute("aria-label")].filter(Boolean).join(" ");
    if (label.length < 160 && ENROLL.test(label)) warn([...near(t), ...checked()]);
  }, true);

  function checkText(text) {
    const go = () => {
      const meetings = C.parseMeetings(text), course = C.courseIn(text);
      if (!meetings.length) return toast("No class time found", ["Select the days and the time together, like MWF 9:00-9:50 AM."], "backup");
      const hits = C.check(meetings, course, state);
      hits.length ? warn([{ course, hits }]) : toast("No conflicts", [meetings.map(C.describe).join(", ")], "backup");
    };
    state ? go() : load().then(go);
  }

  // What the popup shows about this page.
  function info(reset) {
    const n = run(reset) || 0, p = last.planner?.sections || [], count = s => p.filter(x => x.status === s).length;
    return { n, term: last.term, checked: !!state && !!C.termFor(state, last.term), found: last.rows.length,
      planner: p.length ? { enrolled: count("enrolled"), waitlisted: count("waitlisted"), planned: count("") } : null,
      unread: !p.length && U.isPlanner() ? U.report() : "",
      hits: last.rows.filter(r => r.hits.length).slice(0, 30).map(r => ({ name: [r.course, r.section || P.sectionFor(r.el)].filter(Boolean).join(" ") || "A class", lines: r.hits.slice(0, 4).map(C.line) })) };
  }

  const load = () => chrome.storage.local.get(KEY).then(r => { state = C.upgrade(r[KEY] || C.blank()); });
  chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c[KEY]) { state = C.upgrade(c[KEY].newValue || C.blank()); run(); } });
  const ready = load();
  globalThis.ClashPage = { run, checkText, info: reset => ready.then(() => info(reset)) };
  ready.then(run);
})();
