const fs=require("fs"),assert=require("assert"),d=__dirname+"/../docs/";
const F=new Function("window",["data.js","programs.js","parse.js","files.js"].map(f=>fs.readFileSync(d+f,"utf8")).join("\n")+";return {parseTranscript,parseReqs,unmet,major,MAJORS,planFrom,listIn,listOut,weekly,PROGS,C}")({});
const T=F.parseTranscript(`STUDENT NAME
Fall Quarter 2025
CALCULUS OF SEVERAL VARIABLES\tMATH 32A\t4.0\t16.0\tA
INTRO TO PROGRAMMING\tCOM SCI 31\t4.0\t14.8\tA-
Winter Quarter 2026
MICROECONOMIC THEORY\tECON 11\t4.0\t16.0\tA
DEATH AND GRIEF\tPHILOS 10\t5.0\t20.0\tA
Term GPA 3.9`);
assert.deepEqual(T.taken.map(t=>[t.c,t.g,t.term]),[["MATH 32A","A","Fall 2025"],["COM SCI 31","A-","Fall 2025"],["ECON 11","A","Winter 2026"],["PHILOS 10","A","Winter 2026"]]);
const o=F.parseTranscript("Fall 2025\nBIOL 1406 General Biology B+ 4.00\nHIST 1301 US History A 3.00").taken;assert.deepEqual(o.map(t=>[t.c,t.g,t.u]),[["BIOL 1406","B+",4],["HIST 1301","A",3]]);
const R=F.parseReqs(`Preparation for the Major
Required: Mathematics 31A, 31B, 32A, and Program in Computing 10A or Computer Science 31.
The Major
Required: Economics 101, 102, and three courses from Economics 106F, 106S, 130, or 141.
Choose two of the following: PSYCH 100A, 100B, 110`);
assert.deepEqual(R.map(n=>n.n+":"+n.groups.length),["1:1","1:1","1:1","1:1","1:1","1:1","3:4","2:3"]);console.log(R.map(n=>n.t+" x"+n.n+": "+n.groups.map(g=>g.join("|")).join(", ")));
for(const m in F.MAJORS){const u=F.unmet(F.major(m),["MATH 31A","MATH 31B","ECON 1","ECON 2","ECON 11","COM SCI 31","ECON 106F"]);const P=F.planFrom({taken:[{c:"ECON 11",g:"A",term:"Fall 2026",u:4}],needs:u,major:[m],gpa:"",units:0,ud:0,end:"Spring 2029"},{max:16});console.log(m,Object.keys(P.items).length,Object.values(P.items).slice(0,40).map(x=>x.t+"@"+x.q).join("; ").slice(0,420))}
const W=F.weekly(`BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART;TZID=America/Los_Angeles:20260929T190000
DTEND;TZID=America/Los_Angeles:20260929T210000
RRULE:FREQ=WEEKLY;BYDAY=TU
SUMMARY:Finance club\\, general meeting
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260929
DTEND;VALUE=DATE:20260930
RRULE:FREQ=WEEKLY
SUMMARY:All day
END:VEVENT
BEGIN:VEVENT
DTSTART:20250101T100000
DTEND:20250101T110000
RRULE:FREQ=WEEKLY;UNTIL=20250301T000000Z
SUMMARY:Old
END:VEVENT
END:VCALENDAR`,new Date(2026,11,27));
assert.deepEqual(W,[{n:"Finance club, general meeting",ev:[[1,19,21]]}]);console.log("parse tests passed");
