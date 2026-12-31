const C = globalThis.ClashCore, $ = i => document.getElementById(i), KEY = "clash", FILES = ["core.js", "scan.js", "ucla.js", "any.js", "content.js"];
let S, tab, origin = "", found = [];
const term = () => S.terms.find(t => t.id === S.active) || S.terms[0];
const save = async () => { await chrome.storage.local.set({ [KEY]: S }); draw(); };
const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const times = c => c.meetings.map(C.describe).join(", ") || "No set time";
const EMPTY = { registered: "Open your class schedule on your school's site and these fill in by themselves. If they don't, use Add classes from this page.", busy: "Add clubs, work or practice below, so classes that overlap them get marked.", plan: "Classes you've planned but not enrolled in show here.", backup: "Nothing yet." };

function draw() {
  $("term").replaceChildren(...S.terms.map(t => make("option", { value: t.id, textContent: t.name, selected: t.id === S.active })));
  $("tdel").hidden = S.terms.length < 2;
  $("lists").replaceChildren(...term().lists.map(l => {
    const on = make("input", { type: "checkbox", checked: !l.off, onchange: e => { l.off = !e.target.checked; save(); } });
    const head = make("div", { className: "row sp" }, make("label", { className: "row", title: "Untick to stop checking against this list" }, on, make("h2", { textContent: l.name })));
    if (l.kind === "backup" && term().lists.filter(x => x.kind === "backup").length > 1) head.append(make("button", { className: "x", textContent: "Remove plan", onclick: () => { term().lists = term().lists.filter(x => x !== l); save(); } }));
    // A lecture and its discussion belong together, so sections of one course share a row.
    const groups = new Map();
    for (const c of l.classes) { const k = c.course ? "c:" + c.course : c.id; groups.set(k, [...(groups.get(k) || []), c]); }
    const ul = make("ul", {}, ...[...groups.values()].map(g => {
      const name = g[0].course || g[0].name, title = make("div", {}, make("b", { textContent: name }));
      if (g.some(c => c.status === "waitlisted")) title.append(" ", make("span", { className: "wait", textContent: "Waitlisted" }));
      return make("li", { className: "cls" }, title, ...g.map(c => make("div", { className: "m" }, ...(c.section ? [make("i", { textContent: c.section })] : []), make("span", { textContent: times(c) }))),
        make("button", { className: "x", textContent: "Remove", ariaLabel: `Remove ${name}`, onclick: () => {
          const ids = new Set(g.map(c => c.id)); l.classes = l.classes.filter(x => !ids.has(x.id));
          const read = g.filter(c => c.src).map(c => c.id); if (read.length) term().skip = [...new Set([...(term().skip || []), ...read])]; // stays gone until "Check again"
          save();
        } }));
    }));
    return make("section", {}, head, l.classes.length ? ul : make("p", { className: "mut none", textContent: EMPTY[l.kind] }));
  }));
  for (const id of ["ito", "ato"]) { const v = $(id).value; $(id).replaceChildren(...term().lists.map(l => make("option", { value: l.id, textContent: l.name }))); if (term().lists.some(l => l.id === v)) $(id).value = v; }
}
function put(listId, name, meetings, extra = {}) {
  const l = term().lists.find(x => x.id === listId) || term().lists[0];
  if (l.classes.some(c => c.name === name && times(c) === times({ meetings }))) return;
  l.classes.push({ id: C.uid(), name, ...extra, meetings: meetings.map(({ days, s, e }) => ({ days, s, e })) });
}

async function inject() { await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: FILES }); }
async function inPage(func, args = []) { await inject(); return (await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func, args })).flatMap(r => r.result ?? []); }
const fail = () => { $("pm").textContent = "Chrome won't let extensions read this page. Add the class by hand below."; };

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
async function look(reset = false, yes = false) {
  let all;
  try { all = await inPage((r, y) => globalThis.ClashPage.info(r, y), [reset, yes]); } catch { return fail(); }
  S = C.upgrade((await chrome.storage.local.get(KEY))[KEY] || S); draw(); // the page may have just filled in your classes
  const n = all.reduce((a, x) => a + x.n, 0), page = all.find(x => x.planner), asks = page ? null : all.find(x => x.ask)?.ask, lost = page || asks ? null : all.find(x => x.unread), p = page?.planner, term = (page || all[0])?.term;
  const saved = S.terms.some(t => t.lists.some(l => l.classes.length)), other = all.length && all.every(x => !x.checked);
  const read = p ? [p.enrolled && `${p.enrolled} enrolled`, p.waitlisted && `${p.waitlisted} waitlisted`, p.planned && `${p.planned} planned`].filter(Boolean).join(", ") : "";
  $("pm").textContent = (p ? `Read ${count(p.enrolled + p.waitlisted + p.planned, "section", "sections")} from ${p.ucla ? "your planner" : "this page"}: ${read}. ` : "")
    + (asks ? `Are these your classes? ${asks.names.join(", ")}.${asks.stated ? " Add them once and this page keeps them up to date." : ""} `
    : lost ? "This looks like your class schedule, but Staggr couldn't read it. Try a list view if there is one. Otherwise copy a report and send it in, so it can be fixed. Read it first: it's text from this page, so it could include your name." : n ? `${count(n, "section conflicts", "sections conflict")}. ${n === 1 ? "It's" : "They're"} marked on the page.`
    : other ? `Nothing saved for ${term} yet, so there's nothing to check.` : !saved ? "Nothing to check against yet." : "No conflicts found on this page.");
  $("ask").hidden = !asks; $("yes").onclick = () => look(false, true);
  $("rep").hidden = !lost; $("rep").onclick = async () => { await navigator.clipboard.writeText(`Staggr ${C.V} schedule report\n${lost.unread}`); $("rep").textContent = "Copied"; };
  $("hits").replaceChildren(...all.flatMap(x => x.hits).map(h => make("li", {}, make("b", { textContent: h.name }), ...h.lines.map(l => make("span", { textContent: `Overlaps ${l}` })))));
}

$("now").onclick = () => look(true);
$("imp").onclick = async () => {
  try {
    found = await inPage(() => {
      const min = m => m.map(({ days, s, e }) => ({ days, s, e })), U = globalThis.ClashUCLA.read();
      if (U?.sections.length) return U.sections.map(x => ({ name: `${x.course} ${x.section}`, course: x.course, section: x.section, meetings: min(x.meetings), mine: !!x.status }));
      const A = globalThis.ClashAny.read();
      if (A?.sections.length) return A.sections.filter(x => x.meetings.length).map(x => ({ name: `${x.course} ${x.section}`.trim(), course: x.course, section: x.section, meetings: min(x.meetings), mine: !!x.status }));
      return globalThis.ClashScan.scan().slice(0, 150).map(r => ({ name: [r.course, globalThis.ClashScan.sectionFor(r.el)].filter(Boolean).join(" ") || "Class", meetings: min(r.meetings) }));
    });
  } catch { return fail(); }
  const seen = new Set(); found = found.filter(f => { const k = f.name + times(f); return !seen.has(k) && seen.add(k); });
  $("ib").hidden = !found.length;
  $("pm").textContent = found.length ? "Tick your classes and fix any names." : "I couldn't find class times here. Open your schedule in list view, or add classes by hand below.";
  $("hits").replaceChildren();
  $("il").replaceChildren(...found.map((f, i) => make("li", {}, make("input", { type: "checkbox", id: "c" + i, checked: f.mine ?? found.length <= 12, ariaLabel: `Add ${f.name}` }), make("div", { className: "grow" }, make("input", { type: "text", id: "n" + i, value: f.name, ariaLabel: "Name" }), make("span", { className: "mut", textContent: times(f) })))));
};
$("iadd").onclick = async () => {
  found.forEach((f, i) => { if ($("c" + i).checked) { const n = $("n" + i).value.trim() || "Class"; put($("ito").value, n, f.meetings, f.course && n === f.name ? { course: f.course, section: f.section } : {}); } });
  $("ib").hidden = true; await save(); look();
};
$("af").onsubmit = async e => {
  e.preventDefault();
  const t = $("at").value, m = C.parseMeetings(t);
  if (!m.length) { $("am").textContent = "Include the days and both times, like TR 4:00-5:50 PM."; return; }
  const name = t.slice(0, m[0].index).replace(/[\s,:|-]+$/, "").trim() || C.courseIn(t) || "Class";
  put($("ato").value, name, m); $("at").value = ""; $("am").textContent = `Added ${name}, ${m.map(C.describe).join(", ")}.`; await save();
};
$("auto").onchange = async e => {
  const o = { origins: [origin + "/*"] };
  try { if (e.target.checked) { e.target.checked = await chrome.permissions.request(o); if (e.target.checked) look(); } else await chrome.permissions.remove(o); }
  catch { e.target.checked = false; fail(); }
};
$("term").onchange = e => { S.active = e.target.value; save(); };
$("tnew").onclick = () => { $("tf").hidden = !$("tf").hidden; $("tname").focus(); };
$("tf").onsubmit = e => { e.preventDefault(); const n = $("tname").value.trim(); if (!n) return; const t = C.newTerm(n); if (S.terms.length === 1 && S.terms[0].name === "My term" && S.terms[0].lists.every(l => !l.classes.length)) S.terms = []; S.terms.push(t); S.active = t.id; $("tname").value = ""; $("tf").hidden = true; save(); };
$("bnew").onclick = () => { const k = term().lists.filter(l => l.kind === "backup").length + 1; term().lists.push({ id: C.uid(), kind: "backup", name: `Backup plan ${k}`, classes: [] }); save(); };
// Choosing a file closes a popup, so calendars are imported in a full tab.
const full = new URLSearchParams(location.search).has("cal");
let evs = [];
$("cal").onclick = () => full ? $("cf").click() : chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?cal=1") });
if (full) { document.documentElement.classList.add("tab"); $("cb").hidden = false; $("cal").hidden = true; $("dcal").open = true; }
$("cf").onchange = async () => {
  const f = $("cf").files[0]; if (!f) return;
  evs = C.weekly(await f.text()).slice(0, 80);
  $("cm").textContent = evs.length ? "Tick what you can't miss." : "No weekly events in that file.";
  $("cl").replaceChildren(...evs.map((v, i) => make("li", {}, make("label", { className: "row" }, make("input", { type: "checkbox", id: "e" + i }), make("span", { textContent: `${v.name}, ${times(v)}` })))));
  $("ca").hidden = !evs.length;
};
$("ca").onclick = async () => { const l = term().lists.find(x => x.kind === "busy"); evs.forEach((v, i) => { if ($("e" + i).checked) put(l.id, v.name, v.meetings); }); $("cl").replaceChildren(); $("ca").hidden = true; $("cm").textContent = "Added."; await save(); };
let armed = 0; $("tdel").onclick = () => { if (Date.now() - armed > 5000) { armed = Date.now(); $("tdel").textContent = "Delete for good?"; setTimeout(() => $("tdel").textContent = "Delete this term", 5000); return; } armed = 0; S.terms = S.terms.filter(t => t.id !== S.active); S.active = S.terms[0].id; save(); };

(async () => {
  S = C.upgrade((await chrome.storage.local.get(KEY))[KEY] || C.blank());
  chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c[KEY]?.newValue && JSON.stringify(c[KEY].newValue) !== JSON.stringify(S)) { S = C.upgrade(c[KEY].newValue); draw(); } });
  draw();
  const q = new URLSearchParams(location.search).get("tab"); // used by the tests
  [tab] = q ? [await chrome.tabs.get(+q)] : await chrome.tabs.query({ active: true, currentWindow: true });
  try { const u = new URL(tab.url); if (/^https?:$/.test(u.protocol)) { origin = u.origin; $("pt").textContent = u.hostname; } } catch {}
  if (!origin) { $("pg").hidden = true; return; }
  $("auto").checked = await chrome.permissions.contains({ origins: [origin + "/*"] });
  look();
})();
