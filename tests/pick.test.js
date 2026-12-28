// Section picking, on a small made-up timetable.
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert");
const D = __dirname + "/../docs/", ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(D + "data.js", "utf8") + fs.readFileSync(D + "parse.js", "utf8") + `
const S=(id,n,d,a,b,st="o",left=20,wait="0 of 5",kids)=>[id,n,[[d,a,b]],"Room","Prof, "+id,st,left,wait,...(kids?[kids]:[])];
var SECT={term:"Winter 2027",c:{
"MATH 32B":{t:"",u:4,s:[S("1","Lec 1",[0,2,4],9,9.83,"o",9,"",[S("11","Dis 1A",[1],9,9.83),S("12","Dis 1B",[3],9,9.83)]),S("2","Lec 2",[0,2,4],13,13.83,"o",9,"",[S("21","Dis 2A",[1],13,13.83)])]},
"COM SCI 31":{t:"",u:4,s:[S("3","Lec 1",[1,3],18,19.83,"o",9,"",[S("31","Dis 1A",[4],10,11.83)])]},
"COMPTNG 10A":{t:"",u:5,s:[S("4","Lec 1",[0,2,4],14,14.83)]},
"MATH 115A":{t:"",u:5,s:[S("5","Lec 1",[0,2,4],9,9.83,"o",50),S("6","Lec 2",[0,2,4],11,11.83,"c",0)]},
"ECON 103":{t:"",u:4,s:[S("7","Lec 1",[0,2],15,16.25)]},"ECON 103L":{t:"",u:1,s:[S("8","Lec 1",[4],15,15.83,"o",9,"",[S("81","Lab 1A",[2],15.5,16),S("82","Lab 1B",[1],8,8.83)])]}}};`
  + fs.readFileSync(D + "pick.js", "utf8") + ";globalThis.PICK=PICK", ctx);
const P = ctx.PICK, J = x => JSON.parse(JSON.stringify(x)), w = (id, name, o = {}) => ({ id, codes: J(P.codes(name)), others: J(P.others({ t: name, opt: o.opt })), ...o });
assert.deepEqual(J(P.codes("Econ 103 + 103L")), ["ECON 103", "ECON 103L"]); assert.equal(P.code("PIC 10A"), "COMPTNG 10A"); assert.equal(P.code("CS 31"), "COM SCI 31");
assert.deepEqual(J(P.others({ t: "Com Sci 31", opt: "Com Sci 31 or PIC 10A" })), ["COMPTNG 10A"]); assert.deepEqual(J(P.others({ t: "Math 115A", opt: "Math 115A or 115AH" })), []);
let r = J(P.solve([w("a", "Math 32B"), w("b", "Math 115A")]));
assert.deepEqual(r, { a: ["2", "21"], b: ["5"] }, "moves 32B so both fit in open sections");
r = J(P.solve([w("a", "Math 32B", { keep: ["1", "11"] }), w("b", "Math 115A")])); assert.deepEqual(r, { a: ["1", "11"], b: ["6"] }, "an enrolled section never moves");
r = J(P.solve([w("e", "Econ 103 + 103L")])); assert.deepEqual(r, { e: ["7", "8", "82"] }, "a class with a lab course gets both, without overlap");
const club = [["Club", 1, 19, 21]], cs = w("c", "Com Sci 31", { opt: "Com Sci 31 or PIC 10A" }), first = J(P.solve([cs], { busy: club }));
assert.deepEqual(first, { c: ["3", "31"] }, "first choice keeps the planned class"); assert.equal(P.problems(first.c.map(P.find), { busy: club })[0].n, "Club", "and says what it runs into");
assert.deepEqual(J(P.solve([cs], { busy: club, first })), { c: ["4"] }, "backup may use the other class that counts");
r = J(P.solve([w("a", "Math 32B")], { first: { a: ["2", "21"] } })); assert.equal(r.a[0], "1", "backup prefers another lecture");
r = J(P.solve([w("a", "Math 32B")], { first: { a: ["2", "21"] }, busy: [["Job", 0, 9, 11]] })); assert.equal(r.a[0], "2", "but not one that runs into a job");
r = J(P.solve([w("a", "Math 32B")], { from: 10 })); assert.equal(r.a[0], "2", "respects the earliest start");
assert.deepEqual(J(P.guess(["MATH 32B"], [["Math 32B", 0, 9, 9.83], ["Math 32B", 2, 9, 9.83], ["Math 32B", 4, 9, 9.83]])), ["1"]);
// The real snapshot: a full load solves quickly, never double-books, and is complete.
const real = vm.createContext({}); vm.runInContext(["data.js", "parse.js", "sections.js", "pick.js"].map(f => fs.readFileSync(D + f, "utf8")).join("\n") + ";globalThis.PICK=PICK;globalThis.SECT=SECT", real);
const Q = real.PICK, names = ["Math 32B", "Physics 1A", "Com Sci 31", "Econ 102", "Math 115A"].filter(n => J(Q.offered(n)).length), t0 = Date.now();
const sol = Q.solve(names.map(n => ({ id: n, codes: Q.codes(n), others: [] })), { busy: [["Club", 4, 18, 20]] }), sets = Object.values(sol).map(v => v.map(Q.find));
assert(Date.now() - t0 < 3000, "fast enough"); assert.equal(sets.length, names.length); sets.forEach((a, i) => { assert.equal(a.length, 1 + Q.kinds(a[0]).length); sets.forEach((b, j) => j > i && assert(!Q.clash(a, b))); });
console.log("all passed", Date.now() - t0 + "ms", names.map(n => n + ": " + Q.find && sol[n].map(i => Q.find(i).name).join("/")).join(", "));
