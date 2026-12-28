// Saves a snapshot of UCLA's public Schedule of Classes for the classes the planner knows, in docs/sections.js.
//   node tools/sections.mjs 27W                       the usual list
//   node tools/sections.mjs 27W "ART HIS 21" "MATH 32B"   refresh or add just these
// Term codes: 27W winter, 27S spring, 26F fall. Seats change hourly, so run it again before you enroll.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const [term, ...only] = process.argv.slice(2);
if (!/^\d\d[WSF]$/.test(term || "")) { console.error('Give a term, like: node tools/sections.mjs 27W'); process.exit(1); }
const OUT = new URL("../docs/sections.js", import.meta.url), TERM = { W: "Winter", S: "Spring", F: "Fall" }[term[2]] + " 20" + term.slice(0, 2);
const LIST = {
  MATH: "1 3A 3B 3C 11 19 31A 31AL 31B 32A 32AH 32B 32BH 33A 33AH 33B 61 70 106 110A 110AH 110B 110C 111 115A 115AH 115B 116 117 118 120A 120B 121 123 131A 131AH 131B 131BH 131C 132 132H 133 134 135 136 142 146 151A 151B 155 156 164 167 168 170A 170B 170E 170S 171 174E 175A 177 178A 178B 179 180 181 182 184",
  ECON: "1 2 5 11 41 101 102 103 103L 104 104L 106A 106D 106E 106F 106FB 106G 106GL 106I 106M 106ML 106P 106PL 106S 106SL 106T 106TL 106V 106VL 107 110 111 112 113 114 120 121 122 130 131 132 134 137 141 143 144 145 146 147 148 150 151 160 162 165 167 168 169 170 171 173A 177 181 187",
  MGMT: "1A 1B 88 101 108 109 120A 120B 122 123 124 126 127A 127B 127C 130A 140 142A 159 160 161 162 163 164 165 167 168 169 170 180 182",
  STATS: "10 12 13 15 20 21 100A 100B 100C 101A 101B 101C 102A 102B 102C 105 C183",
  "COM SCI": "1 30 31 32 33 35L M51A 111 118 131 M146 143 145 M148 161 180 181", COMPTNG: "10A 10B 10C 16A 16B 20A 40A",
  PHYSICS: "1A 1AH 1B 1BH 1C 1CH 4AL 4BL 5A 5B 5C 10 11", CHEM: "14A 14AE 14B 14BL 14C 14CL 14D 17 20A 20AH 20B 20L 30A 30AL 30B 30BL 30C",
  LIFESCI: "7A 7B 7C 15 23L 30A 30B 40", PSYCH: "10 15 85 100A 100B 110 115 120A 120B 127A 127B 130 133B 135", ENGCOMP: "1 2 3 131B 131C",
  PSYCTRY: "79 M182", "EPS SCI": "1 3 9 13 15 17", "SOC GEN": "5 102", NURSING: "3 13", "MCD BIO": "50", GEOG: "1 3 4 5 6 7", PHYSCI: "5", "POL SCI": "10 20 30 40 50", "INTL DV": "1",
  SLAVC: "87", LGBTQS: "M114 M137", ANTHRO: "1 2 3 4 135S", EDUC: "10", HIST: "1A 1B 1C 12A 12B 13A 13B 13C 20 22", CLASSIC: "10 20 30 51A 51B 52", "PUB AFF": "10 40 60 80", PHILOS: "1 3 4 5 6 7 8 21 22 31",
  SOCIOL: "1 20", COMM: "1 10", LING: "1 20", ASTR: "3 5", "A&O SCI": "1 2 3", "ART HIS": "20 21 22 23", MUSCLG: "3 5 7", "GLBL ST": "1", ENVIRON: "10 12"
};
const want = only.length ? only : Object.entries(LIST).flatMap(([s, n]) => n.split(" ").map(x => `${s} ${x}`));
const flags = JSON.stringify({ enrollment_status: "O,W,C,X,T,S", advanced: "y", meet_days: "M,T,W,R,F,S,U", start_time: "7:00 am", end_time: "11:00 pm", meet_locations: null, meet_units: null, instructor: null, class_career: null, impacted: null, enrollment_restrictions: null, enforced_requisites: null, individual_studies: null, summer_session: null });
const catalog = n => { const m = n.match(/^([A-Z]{0,2})(\d+)([A-Z]{0,2})$/); return (m[2].padStart(4, "0") + (m[1] ? m[3].padEnd(2) + m[1] : m[3])).padEnd(8); };
const text = h => h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

async function rows(subj, num, sec) {
  const cat = catalog(num), path = (sec ? sec.id + "_" : "") + (subj + cat).replace(/\s/g, "");
  const model = { Term: term, SubjectAreaCode: subj.padEnd(7), CatalogNumber: cat, IsRoot: !sec, SessionGroup: sec ? null : "%", ClassNumber: sec ? sec.no : "%", SequenceNumber: sec ? "1" : null, Path: path, MultiListedClassFlag: "n", Token: Buffer.from(cat + path).toString("base64") };
  const u = "https://sa.ucla.edu/ro/public/soc/Results/GetCourseSummary?" + new URLSearchParams({ model: JSON.stringify(model), FilterFlags: flags, _: Date.now() });
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { headers: { "X-Requested-With": "XMLHttpRequest" }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw Error(r.status); return parse(await r.text()); }
    catch (e) { if (i > 2) throw Error(`${subj} ${num}: ${e.message}`); await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}
const DAY = { M: 0, T: 1, W: 2, R: 3, F: 4, S: 5, U: 6 };
const hour = t => { const m = t.match(/^(\d+)(?::(\d\d))?(am|pm)$/); return m ? +m[1] % 12 + (m[3] === "pm" ? 12 : 0) + (+(m[2] || 0)) / 60 : NaN; };
function parse(html) {
  return html.split(/<div class="row-fluid data_row/).slice(1).map(b => {
    const id = b.match(/id="(\d+)_/)?.[1], cell = k => { const i = b.search(new RegExp(`id="[^"]*-${k}"`)); return i < 0 ? "" : b.slice(b.indexOf(">", i) + 1, b.indexOf("</div>", i)); };
    const label = text(b.match(/class="screenReaderOnly">(Select [^<]*)/)?.[1] || ""), name = text(b.match(/title="Class Detail for \d+">([^<]*)/)?.[1] || ""), no = b.match(/"ClassNumber":"([^"]*)"/)?.[1];
    const days = [...cell("days_data").matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => text(m[1])), tb = b.slice(b.search(/id="[^"]*-time_data"/)), times = [...tb.slice(0, tb.search(/id="[^"]*-location_data"/)).matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => text(m[1]));
    const meet = [];
    times.join(" ").split(/ (?=\d{1,2}(?::\d\d)?[ap]m ?-)/).forEach((t, i) => { const m = t.match(/^(\S+?) ?- ?(\S+)$/), d = (days.join(" ").split(" ")[i] || ""); if (!m || !/^[MTWRFSU]+$/.test(d)) return; const a = hour(m[1]), z = hour(m[2]); if (z > a) meet.push([[...d].map(x => DAY[x]), +a.toFixed(3), +z.toFixed(3)]); });
    const st = text(cell("status_data")), left = st.match(/(\d+) Spots? Left/), wl = text(cell("waitlist_data"));
    // o open, w waitlist only, c closed, x cancelled or not open for enrollment
    const s = /^Open/i.test(st) ? "o" : /^Waitlist/i.test(st) ? "w" : /cancel|tentative/i.test(st) ? "x" : "c";
    return { id, no, name, title: label.replace(/^.*? - /, "").replace(/ [A-Z][a-z]{2} \d+[A-Z]*$/, ""), units: text(cell("units_data")), row: [name, meet, text(cell("location_data")), text(cell("instructor_data")), s, left ? +left[1] : 0, wl.replace(/ Taken$/, "")] };
  }).filter(r => r.id && r.name && r.row[4] !== "x");
}

const load = () => new Function(readFileSync(OUT, "utf8") + ";return SECT")();
const old = existsSync(OUT) ? load() : null, c = only.length && old?.term === TERM ? { ...old.c } : {};
let done = 0, asked = 0;
async function course(code) {
  const i = code.lastIndexOf(" "), subj = code.slice(0, i), num = code.slice(i + 1), top = await rows(subj, num); asked++;
  if (!top.length) { delete c[code]; return; }
  const secs = [];
  for (const t of top) { const kids = await rows(subj, num, t); asked++; secs.push([t.id, ...t.row, ...(kids.length ? [kids.map(k => [k.id, ...k.row])] : [])]); }
  c[code] = { t: top[0].title, u: parseFloat(top[0].units) || 0, s: secs }; done++;
}
const queue = [...want], fails = [];
await Promise.all([1, 2, 3, 4, 5].map(async () => { while (queue.length) { const q = queue.shift(); try { await course(q); } catch (e) { fails.push(e.message); if (old?.term === TERM && old.c[q]) c[q] = old.c[q]; } } }));
if (!done) { console.error("Nothing came back, so docs/sections.js wasn't changed.", fails.slice(0, 3)); process.exit(1); }
const sorted = Object.keys(c).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
writeFileSync(OUT, `// Sections from UCLA's public Schedule of Classes. Rebuild with: node tools/sections.mjs ${term}
// c[code] = {t: title, u: units, s: [[class id, name, [[days, start, end]], room, instructor, status, seats left, waitlist, [discussions or labs, same shape]]]}
const SECT={"term":${JSON.stringify(TERM)},"code":${JSON.stringify(term)},"at":${JSON.stringify(new Date().toISOString())},"c":{
${sorted.map(k => JSON.stringify(k) + ":" + JSON.stringify(c[k])).join(",\n")}
}};
`);
console.log(`${TERM}: ${done} classes, ${asked} requests${fails.length ? ". Kept or skipped after errors: " + fails.join("; ") : ""}`);
