const C = globalThis.ClashCore, $ = i => document.getElementById(i), KEY = "clash", FILES = ["core.js", "scan.js", "content.js"];
let S, tab, origin = "", found = [];
const term = () => S.terms.find(t => t.id === S.active) || S.terms[0];
const save = async () => { await chrome.storage.local.set({ [KEY]: S }); draw(); };
const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const times = c => c.meetings.map(C.describe).join(", ");

function draw() {
  $("term").replaceChildren(...S.terms.map(t => make("option", { value: t.id, textContent: t.name, selected: t.id === S.active })));
  $("tdel").hidden = S.terms.length < 2;
  $("lists").replaceChildren(...term().lists.map(l => {
    const on = make("input", { type: "checkbox", checked: !l.off, onchange: e => { l.off = !e.target.checked; save(); } });
    const head = make("div", { className: "row sp" }, make("label", { className: "row" }, on, make("h2", { textContent: l.name })));
    if (l.kind === "backup" && term().lists.filter(x => x.kind === "backup").length > 1) head.append(make("button", { className: "x", textContent: "Remove plan", onclick: () => { term().lists = term().lists.filter(x => x !== l); save(); } }));
    const ul = make("ul", {}, ...l.classes.map(c => make("li", {}, make("div", {}, make("b", { textContent: c.name }), make("span", { className: "mut", textContent: times(c) })),
      make("button", { className: "x", textContent: "Remove", ariaLabel: `Remove ${c.name}`, onclick: () => { l.classes = l.classes.filter(x => x !== c); save(); } }))));
    return make("section", {}, head, l.classes.length ? ul : make("p", { className: "mut", textContent: "No classes yet." }));
  }));
  for (const id of ["ito", "ato"]) { const v = $(id).value; $(id).replaceChildren(...term().lists.map(l => make("option", { value: l.id, textContent: l.name }))); if (term().lists.some(l => l.id === v)) $(id).value = v; }
}
function put(listId, name, meetings) {
  const l = term().lists.find(x => x.id === listId) || term().lists[0];
  if (l.classes.some(c => c.name === name && times(c) === times({ meetings }))) return;
  l.classes.push({ id: C.uid(), name, meetings: meetings.map(({ days, s, e }) => ({ days, s, e })) });
}

async function inject() { await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: FILES }); }
async function inPage(func) { await inject(); return (await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func })).flatMap(r => r.result ?? []); }
const fail = () => { $("pm").textContent = "Chrome won't let extensions read this page. Add the class by hand below."; };

async function look() {
  try {
    const n = (await inPage(async () => { await new Promise(r => setTimeout(r, 150)); return [globalThis.ClashPage.run() || 0]; })).reduce((a, b) => a + b, 0);
    $("pm").textContent = n ? "" : "No conflicts found on this page.";
    if (n) $("pm").append(make("span", { className: "bad", textContent: `${n} ${n === 1 ? "section conflicts" : "sections conflict"} with your schedule. They're marked on the page.` }));
  } catch { fail(); }
}

$("now").onclick = look;
$("imp").onclick = async () => {
  try {
    found = await inPage(() => globalThis.ClashScan.scan().slice(0, 150).map(r => ({ name: [r.course, globalThis.ClashScan.sectionFor(r.el)].filter(Boolean).join(" ") || "Class", meetings: r.meetings.map(({ days, s, e }) => ({ days, s, e })) })));
  } catch { return fail(); }
  const seen = new Set(); found = found.filter(f => { const k = f.name + times(f); return !seen.has(k) && seen.add(k); });
  $("ib").hidden = !found.length;
  $("pm").textContent = found.length ? "Tick your classes and fix any names." : "I couldn't find class times here. Open your schedule in list view, or add classes by hand below.";
  $("il").replaceChildren(...found.map((f, i) => make("li", {}, make("input", { type: "checkbox", id: "c" + i, checked: found.length <= 12, ariaLabel: `Add ${f.name}` }), make("div", { className: "grow" }, make("input", { type: "text", id: "n" + i, value: f.name, ariaLabel: "Name" }), make("span", { className: "mut", textContent: times(f) })))));
};
$("iadd").onclick = async () => {
  found.forEach((f, i) => { if ($("c" + i).checked) put($("ito").value, $("n" + i).value.trim() || "Class", f.meetings); });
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
if (full) { document.documentElement.classList.add("tab"); $("cb").hidden = false; $("cal").hidden = true; }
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
  S = (await chrome.storage.local.get(KEY))[KEY] || C.blank();
  for (const t of S.terms) if (!t.lists.some(l => l.kind === "busy")) t.lists.splice(1, 0, { id: C.uid(), kind: "busy", name: "Clubs, work, other", classes: [] });
  draw();
  const q = new URLSearchParams(location.search).get("tab"); // used by the tests
  [tab] = q ? [await chrome.tabs.get(+q)] : await chrome.tabs.query({ active: true, currentWindow: true });
  try { const u = new URL(tab.url); if (/^https?:$/.test(u.protocol)) { origin = u.origin; $("pt").textContent = u.hostname; } } catch {}
  if (!origin) { $("pg").hidden = true; return; }
  $("auto").checked = await chrome.permissions.contains({ origins: [origin + "/*"] });
  look();
})();
