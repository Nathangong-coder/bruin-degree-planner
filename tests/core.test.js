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
  ["Office open Mon-Fri 9am-5pm", ""],
  ["TBA", ""], ["Meets from 8/3-9/11", ""], ["January 4 - 12, 2027", ""], ["I am at 10-11 people", ""], ["Room S 100-200", ""],
];
let bad = 0;
for (const [t, want] of cases) if (d(t) !== want) { bad++; console.log("FAIL", JSON.stringify(t), "got", d(t), "want", want); }
for (const [t, want] of [["Select Mathematics (MATH) 32B - Calculus Lec 1", "MATH 32B"], ["COM SCI 31 Intro", "COM SCI 31"], ["CS 101A Lecture 2", "CS 101A"], ["Lec 1 Open 57 of 60", ""], ["BIOL-1406 001", "BIOL 1406"], ["Winter 2027", ""], ["Haines Hall 39", ""]])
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
console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
