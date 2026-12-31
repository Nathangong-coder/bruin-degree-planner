require("../extension/core.js");
const assert = require("node:assert"), C = globalThis.ClashCore;
const d = t => C.parseMeetings(t).map(C.describe).join(" ; ");
const cases = [
  ["TR TR 4pm -5:50pm Haines Hall 39", "Tue/Thu 4pm-5:50pm"],
  ["MWF 9am-9:50am", "Mon/Wed/Fri 9am-9:50am"],
  ["MoWeFr 10:00AM - 10:50AM", "Mon/Wed/Fri 10am-10:50am"],
  ["TuTh 2:00PM - 3:15PM", "Tue/Thu 2pm-3:15pm"],
  ["TTh 9:30-10:45", "Tue/Thu 9:30am-10:45am"],
  ["MTWTF 8:00 AM–8:50 AM", "Mon/Tue/Wed/Thu/Fri 8am-8:50am"],
  ["MTWRF 1:00-1:50 pm", "Mon/Tue/Wed/Thu/Fri 1pm-1:50pm"],
  ["Monday, Wednesday 11:00 am to 12:15 pm", "Mon/Wed 11am-12:15pm"],
  ["Mon - Thu 1300-1350", "Mon/Tue/Wed/Thu 1pm-1:50pm"],
  ["Tuesday and Thursday | 14:00 - 15:20", "Tue/Thu 2pm-3:20pm"],
  ["10:00 AM - 10:50 AM MWF", "Mon/Wed/Fri 10am-10:50am"],
  ["M W F 09:05 - 09:55", "Mon/Wed/Fri 9:05am-9:55am"],
  ["TR 11-12:15PM", "Tue/Thu 11am-12:15pm"],
  ["W 6:00 PM - 8:50 PM", "Wed 6pm-8:50pm"],
  ["Th 12:30-1:45", "Thu 12:30pm-1:45pm"],
  ["MWF 9:00 AM 9:50 AM", "Mon/Wed/Fri 9am-9:50am"],
  ["F 12:00 p.m. - 1:15 p.m.", "Fri 12pm-1:15pm"],
  ["Lec 1 MW 2pm-3:15pm Dis 1A F 12pm-12:50pm", "Mon/Wed 2pm-3:15pm ; Fri 12pm-12:50pm"],
  ["Sat 9:00 AM - 12:00 PM", "Sat 9am-12pm"],
  ["Dis 1H T T 4pm -4:50pm Royce Hall 156", "Tue 4pm-4:50pm"],
  ["Office open Mon-Fri 9am-5pm", ""],
  ["TBA", ""], ["Meets from 8/3-9/11", ""], ["January 4 - 12, 2027", ""], ["I am at 10-11 people", ""], ["Room S 100-200", ""],
];
let bad = 0;
for (const [t, want] of cases) if (d(t) !== want) { bad++; console.log("FAIL", JSON.stringify(t), "got", d(t), "want", want); }
for (const [t, want] of [["Select Mathematics (MATH) 32B - Calculus Lec 1", "MATH 32B"], ["COM SCI 31 Intro", "COM SCI 31"], ["CS 101A Lecture 2", "CS 101A"], ["Lec 1 Open 57 of 60", ""], ["BIOL-1406 001", "BIOL 1406"], ["Winter 2027", ""], ["Haines Hall 39", ""], ["Kinsey Science Teaching Pavilion 1220B", ""], ["Thursday, March 18", ""]])
  if (C.courseIn(t) !== want) { bad++; console.log("FAIL course", t, "got", C.courseIn(t)); }
const M = t => C.parseMeetings(t);
assert(!C.overlap(M("MWF 9am-10am")[0], M("MWF 10am-11am")[0]), "back to back");
assert(!C.overlap(M("MWF 9am-10am")[0], M("TR 9am-10am")[0]), "other days");
const st = C.blank(); st.terms[0].lists[0].classes.push({ id: "a", name: "MATH 32B Lec 1", meetings: M("MWF 9am-9:50am") });
st.terms[0].lists.find(l => l.kind === "backup").classes.push({ id: "b", name: "CS 31", meetings: M("TR 4pm-5:50pm") });
assert.equal(C.check(M("MWF 9am-9:50am"), "MATH 32B", st).length, 0, "own class is quiet");
assert.equal(C.check(M("MWF 9am-9:50am"), "MATH 115A", st).length, 1);
assert.equal(C.check(M("T 5pm-6pm"), "X 1", st)[0].list.kind, "backup");
assert.equal(C.check(M("M 9:30am-10:20am"), "MATH 32B", st)[0].mine, true);
// MyUCLA planner reads
const sec = (course, section, status, t) => ({ course, section, status, meetings: M(t).map(({ days, s, e }) => ({ days, s, e })) });
const page = { term: "Winter 2027", sections: [sec("MATH 33A", "Lec 1", "enrolled", "MWF 9am-9:50am"), sec("COM SCI 31", "Lec 1", "waitlisted", "TR 4pm-5:50pm"), sec("MATH 115A", "Lec 1", "", "MWF 9am-9:50am")] };
const S0 = C.blank(); S0.terms[0].lists[0].classes.push({ id: "z", name: "Math 33A Lec 1", meetings: M("MWF 9am-9:50am") }, { id: "y", name: "Choir", meetings: M("W 6pm-8pm") });
const r1 = C.sync(S0, page), T1 = r1.state.terms[0], L = (t, k) => t.lists.find(l => l.kind === k).classes.map(c => c.name);
assert(r1.changed); assert.equal(T1.name, "Winter 2027", "the unnamed term takes the planner's term");
assert.deepEqual(L(T1, "registered"), ["MATH 33A Lec 1", "COM SCI 31 Lec 1", "Choir"], "enrolled and waitlisted, typed copy replaced, others kept");
assert.deepEqual(L(T1, "plan"), ["MATH 115A Lec 1"]);
assert.equal(C.sync(r1.state, page).changed, false, "settles after one write");
assert.deepEqual(L(C.sync(r1.state, { ...page, sections: page.sections.slice(1) }).state.terms[0], "registered"), ["COM SCI 31 Lec 1", "Choir"], "dropped class goes away");
assert.equal(C.sync(r1.state, { term: "", sections: [] }).changed, false, "an empty read never wipes the list");
const r2 = C.sync(r1.state, { ...page, term: "Spring 2027" }); assert.equal(r2.state.terms.length, 2); assert.equal(r2.state.active, r2.state.terms[1].id); assert.deepEqual(L(r2.state.terms[0], "registered"), L(T1, "registered"), "other terms are left alone");
T1.skip = ["ucla:COMSCI31LEC1"]; assert.deepEqual(L(C.sync(r1.state, page).state.terms[0], "registered"), ["MATH 33A Lec 1", "Choir"], "removed classes stay removed"); assert.equal(L(C.sync(r1.state, page, true).state.terms[0], "registered").length, 3);
assert.equal(C.termFor(r1.state, "Spring 2027"), null, "another term isn't checked against this one"); assert.equal(C.termFor(C.blank(), "Spring 2027").name, "My term");
assert.equal(C.upgrade({ terms: [{ lists: [{ name: "Registered", kind: "registered", classes: [] }] }] }).terms[0].lists[0].name, "Current classes");
// Schedules from other schools
{
const read = (src, sections, term = "Spring 2027", gone = []) => ({ src, term, sections, gone }), cls = (course, section, status = "enrolled", s = 540) => ({ course, section, status, meetings: [{ days: [0, 2], s, e: s + 50 }] });
const a1 = C.sync(C.blank(), read("page:a", [cls("MATH 1520", "001"), cls("CHEM 110", "02", "", 700)])).state, a2 = C.sync(a1, read("page:b", [cls("HIST 20", "01", "enrolled", 800)])).state;
assert.deepEqual(L(a2.terms[0], "registered"), ["MATH 1520 001", "HIST 20 01"], "a second page adds to the first");
const a3 = C.sync(a2, read("page:b", [cls("CHEM 110", "02", "enrolled", 700), cls("HIST 20", "01", "enrolled", 800)])).state; assert.deepEqual(L(a3.terms[0], "plan"), [], "a planned class moves once you enroll"); assert.equal(L(a3.terms[0], "registered").length, 3);
assert.deepEqual(L(C.sync(a2, read("page:b", [], "Spring 2027", [cls("MATH 1520", "001")])).state.terms[0], "registered"), ["HIST 20 01"], "a dropped class goes away");
const typed = C.blank(); typed.terms[0].lists[0].classes.push({ id: "x", name: "MATH 1520 Lecture", meetings: [{ days: [0, 2], s: 540, e: 590 }] }); assert.deepEqual(L(C.sync(typed, read("page:a", [cls("MATH 1520", "001")])).state.terms[0], "registered"), ["MATH 1520 001"], "the typed copy gives way");
for (const [t, c] of [["MA 16100", "MA 16100"], ["MATH-1520-001: Calculus", "MATH 1520"], ["MoWeFr 9:00AM", ""], ["End Date 24100", ""], ["Boston, MA 02139", ""], ["MUS 101", "MUS 101"]]) assert.equal(C.courseIn(t), c, t);
}
assert.equal(C.V, require("../extension/manifest.json").version, "core.js and the manifest carry the same version");
console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
