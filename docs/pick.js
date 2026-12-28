// Picks a lecture and its discussion or lab for each class in a quarter, from the snapshot in sections.js.
// Needs key() from parse.js. No page access in here, so tests can run it in Node.
const PICK = (() => {
  const all = () => typeof SECT === "undefined" ? { term: "", c: {} } : SECT;
  const ALIAS = { "ENGL COMP": "ENGCOMP", "INTL DV": "INTL DV" };
  // "Com Sci 31" -> "COM SCI 31", "PIC 10A" -> "COMPTNG 10A"
  const code = s => { const c = key(String(s)), i = c.lastIndexOf(" "); return (ALIAS[c.slice(0, i)] || c.slice(0, i)) + c.slice(i); };
  // "Econ 103 + 103L" is two sign-ups
  function codes(name) {
    const [a, ...rest] = String(name).split(" + "), c = code(a), s = c.slice(0, c.lastIndexOf(" "));
    return [c, ...rest.map(r => /^[A-Z]{0,2}\d/.test(r) ? `${s} ${r}` : code(r))];
  }
  const offered = name => codes(name).filter(c => all().c[c]);
  // Another class that fills the same requirement, when the plan says so in plain words: "Com Sci 31 or PIC 10A"
  function others(x) {
    const m = String(x.opt || "").match(/^([A-Z][\w& ]*? [A-Z]{0,2}\d+[A-Z]*) or ([A-Z][\w& ]*? )?([A-Z]{0,2}\d+[A-Z]*)$/); if (!m) return [];
    const a = code(m[1]), b = m[2] ? code(m[2] + m[3]) : a.slice(0, a.lastIndexOf(" ") + 1) + m[3], own = codes(x.sel || x.t)[0];
    return [a, b].filter(c => c !== own && all().c[c]);
  }

  const wrap = (c, r, kid) => ({ code: c, id: r[0], name: r[1], meet: r[2], room: r[3], prof: r[4], status: r[5], left: r[6], wait: r[7], kids: kid ? [] : r[8] || [], kid: !!kid });
  let byId = null;
  function find(id) {
    if (!byId) { byId = new Map(); for (const [c, v] of Object.entries(all().c)) for (const l of v.s) { byId.set(l[0], wrap(c, l)); for (const k of l[8] || []) byId.set(k[0], { ...wrap(c, k, true), up: l[0] }); } }
    return byId.get(String(id));
  }
  const kind = n => n.split(" ")[0];
  const kinds = l => [...new Set(l.kids.map(k => kind(k[1])))];
  const lectures = c => (all().c[c]?.s || []).map(r => find(r[0]));

  const hits = (A, B) => A.some(([d, s, e]) => B.some(([g, t, f]) => s < f && t < e && d.some(x => g.includes(x))));
  const clash = (A, B) => A.some(x => B.some(y => hits(x.meet, y.meet)));

  // Every way to take one class: a lecture plus one of each kind of small section it comes with.
  function ways(c) {
    return lectures(c).flatMap(l => kinds(l).reduce((acc, k) => acc.flatMap(w => l.kids.filter(r => kind(r[1]) === k).map(r => [...w, find(r[0])])), [[l]]));
  }
  // What's wrong with a set of sections, worst first. busy: [[name, day, start, end]]
  function problems(w, { busy = [], from = 0, to = 24 } = {}) {
    const out = [];
    for (const n of new Set(busy.filter(b => w.some(x => hits(x.meet, [[[b[1]], b[2], b[3]]]))).map(b => b[0]))) out.push({ t: "busy", n, cost: 100 });
    for (const x of w) {
      if (x.status === "c") out.push({ t: "full", n: x.name, cost: 130 });
      else if (x.status === "w") out.push({ t: "wait", n: x.name, w: x.wait, cost: 25 + 10 * (([a, b]) => b ? Math.min(1, a / b) : 0)(x.wait.split(" of ").map(Number)) });
      else if (x.left <= 3) out.push({ t: "few", n: x.name, left: x.left, cost: 2 });
      if (x.meet.some(m => m[1] < from)) out.push({ t: "early", n: x.name, cost: 18 });
      if (x.meet.some(m => m[2] > to)) out.push({ t: "late", n: x.name, cost: 18 });
    }
    return out.sort((a, b) => b.cost - a.cost);
  }

  // want: [{id, codes, others, keep: [section ids]}]. first: {id: [ids]} from the other schedule, to steer a backup away from it.
  function solve(want, opt = {}) {
    const rate = opt.rate || (() => 0), list = want.map(x => {
      let W;
      if (x.keep?.length) W = [x.keep.map(find).filter(Boolean)].map(w => ({ w, cost: 0 }));
      else {
        // A backup is for when the first choice fills, so staying in a nearly full lecture counts against it.
        const sets = [[x.codes, 0], ...(opt.first ? (x.others || []).map(c => [[c], 40]) : [])];
        W = sets.flatMap(([cs, extra]) => cs.filter(c => all().c[c]).reduce((acc, c) => acc.flatMap(a => ways(c).filter(b => !clash(a, b)).map(b => [...a, ...b])), [[]]).filter(w => w.length).map(w => {
          const was = opt.first?.[x.id] || [], same = w.filter(s => was.includes(s.id));
          return { w, cost: extra + problems(w, opt).reduce((a, p) => a + p.cost, 0) + w.reduce((a, s) => a + (s.kid ? 0 : rate(s.prof)), 0) + same.reduce((a, s) => a + (s.kid ? 20 : s.status !== "o" || s.left < 5 ? 95 : s.left > 15 ? 30 : 50), 0) };
        }));
        W.sort((a, b) => a.cost - b.cost); W = W.slice(0, 80);
      }
      return { id: x.id, W };
    }).filter(x => x.W.length && x.W[0].w.length).sort((a, b) => a.W.length - b.W.length);
    const SKIP = 600, floor = list.map((_, i) => list.slice(i).reduce((a, x) => a + Math.min(SKIP, x.W[0].cost), 0)); floor.push(0);
    let best = { cost: Infinity, got: [] }, steps = 0;
    (function go(i, got, cost) {
      if (cost + floor[i] >= best.cost || ++steps > 200000) return;
      if (i === list.length) { best = { cost, got: got.slice() }; return; }
      for (const o of list[i].W) {
        if (cost + o.cost + floor[i + 1] >= best.cost) break;
        if (got.some(g => clash(g[1], o.w))) continue;
        got.push([list[i].id, o.w]); go(i + 1, got, cost + o.cost); got.pop();
      }
      go(i + 1, got, cost + SKIP); // nothing fits beside the rest
    })(0, [], 0);
    return Object.fromEntries(best.got.map(([id, w]) => [id, w.map(s => s.id)]));
  }

  // Older plans only have times. Work out which sections those are.
  function guess(cs, ev) {
    const has = m => m.length && m.every(([d, s, e]) => d.every(x => ev.some(v => v[1] === x && Math.abs(v[2] - s) < .05 && Math.abs(v[3] - e) < .1)));
    const out = [];
    for (const c of cs) { const l = lectures(c).find(l => has(l.meet)); if (!l) continue; out.push(l.id); for (const k of kinds(l)) { const r = l.kids.find(r => kind(r[1]) === k && has(r[2])); if (r) out.push(r[0]); } }
    return out;
  }
  return { all, code, codes, offered, others, find, lectures, kinds, kind, ways, problems, solve, guess, clash, reset: () => byId = null };
})();
if (typeof module !== "undefined") module.exports = PICK;
