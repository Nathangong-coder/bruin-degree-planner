// Reads the text of a UCLA DARS audit (page copied with all sections open).
// Keeps only courses, grades, requirements, units and GPA. Name and ID are never kept.
const SUBJ={"MATH":"Math","ECON":"Econ","MGMT":"Mgmt","COM SCI":"Com Sci","COMPTNG":"PIC","PHYSICS":"Physics","STATS":"Stats","EPS SCI":"EPS Sci","POL SCI":"Pol Sci","PSYCTRY":"Psyctry","CLASSIC":"Classic","ENGCOMP":"Engl Comp"};
const nice=c=>{const m=c.match(/^(.*) (\S+)$/);return m?(SUBJ[m[1]]||m[1].toLowerCase().replace(/\b[a-z]/g,x=>x.toUpperCase()))+" "+m[2]:c};
const CODE={};for(const [id,c] of Object.entries(C))CODE[c.t.split(" + ")[0].toUpperCase()]=id;CODE["PIC 10A"]="cs31";
const known=c=>CODE[nice(c).toUpperCase()];
const TERM=/^(WI|SP|FA|S\d|SU)(\d\d)$/,TN={WI:"Winter",SP:"Spring",FA:"Fall"},ORD={WI:0,SP:1,SU:2,FA:3};
const tname=x=>{const m=x.match(TERM);return (TN[m[1]]||"Summer")+" 20"+m[2]},tkey=n=>{const [a,b]=n.split(" ");return +b*4+["Winter","Spring","Summer","Fall"].indexOf(a)};
function termsFrom(start,end){const N=["Winter","Spring","Summer","Fall"],o=[];for(let k=tkey(start);k<=tkey(end)&&o.length<20;k++)if(k%4!==2)o.push(N[k%4]+" "+Math.floor(k/4));return o}
// split a SELECT FROM list into codes, keeping "A OR B" together
function groups(txt){const t=txt.replace(/\*\*[^*]*\*\*/g," ").replace(/\([^)]*\)/g,"").replace(/([A-Z]{0,2}\d+[A-Z]*)\s*[&~]\s*(\d+[A-Z]*)/g,"$1+$2").replace(/\s+/g," ").trim(),g=[];let s="",join=false,range=false;
 for(const m of t.matchAll(/([A-Z][A-Z&~\/]*(?: [A-Z&][A-Z&~\/]*){0,3}(?= [A-Z]{0,2}\d))|([A-Z]{0,2}\d+[A-Z]*(?:\+\d+[A-Z]*)*)|,|\bOR\b|\bTO\b/g)){
  if(m[1]){let w=m[1];if(/^OR /.test(w)){join=true;w=w.slice(3)}if(w==="OR")join=true;else if(w==="TO")range=true;else s=w}
  else if(m[2]){if(!s)continue;const c=s+" "+m[2];if(range&&g.length){g[g.length-1].push("to "+m[2]);range=false}else if(join&&g.length){g[g.length-1].push(c);join=false}else g.push([c])}
  else if(m[0]==="OR")join=true;else if(m[0]==="TO")range=true}
 return g}
function parseDARS(raw){const L=String(raw).replace(/\r/g,"").split("\n"),txt=L.join("\n"),taken={},needs=[];
 for(const l of L){const m=l.trim().match(/^((?:WI|SP|FA|SU|S\d)\d\d)\s+([A-Z][A-Z&~\/ ]*?)\s+([A-Z]{0,2}\d+[A-Z]*|T\d+)\s+(\d+\.\d\d)\s*(?:>\S+\s*)?([A-F][+-]?|IP|AP|P|NP|S|U|NR|TC|T)?\b/);if(m){const c=m[2].replace(/\s+/g," ")+" "+m[3];if(!taken[c]||taken[c].g==="IP")taken[c]={c,term:tname(m[1]),u:+m[4],g:m[5]||""}}}
 // requirement blocks
 let req="",sub=null;const flush=()=>{if(sub&&sub.open&&sub.sel.length)needs.push(sub);sub=null};let mode="";
 for(let i=0;i<L.length;i++){const l=L[i].trim();let m;
  if(m=l.match(/^Requirement:/)){flush();req=l.replace(/^Requirement:\s*/,"").replace(/^.*?Requirement(?: (?:Unfulfilled|Complete|In Progress|Planned))?\s*/,"");if(/PREPARATION|REQUIREMENTS/.test(L[i+1]||"")||/B\.[AS]\.$/.test(req))req+=" "+(L[i+1]||"").trim();mode="";continue}
  if(m=l.match(/^Sub-Requirement(?: (Unfulfilled|Complete|In Progress|Planned))?\s*(.*)/)){flush();sub={req,t:m[2].trim(),open:m[1]==="Unfulfilled",n:0,sel:[]};mode="";continue}
  if(!sub)continue;
  if(/^NEEDS:/.test(l)){const k=l.match(/(\d+)\s+(?:COURSE|Set)/i),u=l.match(/([\d.]+)\s+UNITS/);sub.n=k?+k[1]:u?Math.ceil(+u[1]/4):1;mode="";continue}
  if(/NOT FROM:/.test(l)){mode="not";continue}
  if(/^SELECT FROM:/.test(l)){mode="sel";const r=l.replace(/^SELECT FROM:\s*/,"");if(r)sub.sel.push(r);continue}
  if(mode==="sel"){if(/^[A-Z*(0-9 ][A-Z0-9 ,&~\/().:*+-]*$/.test(l)&&/\d/.test(l))sub.sel.push(l.replace(/^[A-Z ]+:\s*/,""));else if(l)mode=""}
 }flush();
 const major=[...new Set([...txt.matchAll(/^.*?((?:PRE-)?[A-Z][A-Z\/ &-]+ (?:B\.A\.|B\.S\.|B\.A\.S\.|B\.S\.N\.))/gm)].map(m=>m[1].replace(/^.*\b[A-Z]{2}\d{4}\s*/,"").trim()))].filter((x,i,a)=>x.length<70&&!(/^PRE-/.test(x)&&a.some(y=>!/^PRE-/.test(y)))).slice(0,3);
 const gpa=[...txt.matchAll(/(\d\.\d{3})\s*GPA/g)].map(m=>m[1]).pop(),i216=txt.search(/MINIMUM 2\.0 UC GPA/),g2=i216>0?(txt.slice(i216).match(/(\d\.\d{3})\s*GPA/)||[])[1]:null;
 const earned=(txt.match(/MINIMUM 180 UNITS[\s\S]{0,140}?Earned:\s*([\d.]+)/)||[])[1],ud=(txt.match(/UPPER DIVISION REQUIREMENT[\s\S]{0,120}?Earned:\s*([\d.]+)/)||[])[1];
 const end=(txt.match(/Degree Expected Term\s*(20\d\d)\s*(WINTER|SPRING|SUMMER|FALL)/i)||[]);
 return {taken:Object.values(taken),needs,major,gpa:g2||gpa||"",units:+earned||0,ud:+ud||0,end:end[1]?end[2][0]+end[2].slice(1).toLowerCase()+" "+end[1]:""}}
const tc=s=>s.toLowerCase().replace(/(^|[\s\/(-])([a-z])/g,(a,b,c)=>b+c.toUpperCase()).replace(/\b\d+[a-z]+\b/g,x=>x.toUpperCase()).replace(/\bB\.a\./g,"B.A.").replace(/\bB\.s\./g,"B.S.").replace(/ (And|Of|Or|The|From|In|To) /g,x=>x.toLowerCase());
function nowTerm(){const d=new Date(),m=d.getMonth(),y=d.getFullYear();return m===11&&d.getDate()>12?"Winter "+(y+1):m<3?"Winter "+y:m<6?"Spring "+y:m<9?"Fall "+y:"Fall "+y}
function planFrom(A,O={}){const have=new Set(A.taken.filter(t=>t.g!=="IP").map(t=>t.c)),ip=A.taken.filter(t=>t.g==="IP"),start=ip.length?ip.map(t=>t.term).sort((a,b)=>tkey(a)-tkey(b))[0]:nowTerm();
 let end=O.end||A.end&&tkey(A.end)>=tkey(start)?A.end:"Spring "+(+start.split(" ")[1]+(start[0]==="F"?3:2));const terms=termsFrom(start,end),items={};
 const mk=(id,o)=>{let k=id,i=2;while(items[k])k=id+"_"+i++;items[k]=o;return k};
 const base=(c,f)=>{const id=known(c),k=id&&C[id];return k?{id,o:{t:nice(c)===k.t.split(" + ")[0]?k.t:nice(c),u:k.u,f:[f],opt:"",p:/^COMPTNG/.test(c)?["bhusal","ewald"]:k.p.slice(),avg:k.avg,pre:k.pre.slice(),same:(k.same||[]).slice(),n:k.n}}:{id:"c"+c.replace(/\W/g,"").toLowerCase(),o:{t:nice(c),u:4,f:[f],opt:"",p:[],pre:[],same:[],n:""}}};
 for(const t of ip){const b=base(t.c,"In progress");b.o.u=t.u;b.o.q=0;b.o.fixed=1;b.o.req="must";mk(b.id,b.o)}
 const ipc=new Set(ip.map(t=>t.c)),byCode={};
 for(const n of A.needs){let g=(n.groups||groups(n.sel.join(" "))).filter(x=>!ipc.has(x[0]));const ge=/^FOUNDATIONS/.test(n.req),label=tc(ge?n.t:n.t||n.req).slice(0,60)||"Requirement";
  // fold one-unit labs into their lecture
  const labs=g.filter(x=>x.length===1&&/[BL]$/.test(x[0])&&g.some(y=>y[0]===x[0].slice(0,-1)));g=g.filter(x=>!labs.includes(x));
  let count=Math.max(1,(n.n||1)-(g.length+labs.length===n.n?labs.length:0));const all=[...new Set(g.flat())],opts=all.filter(c=>!/^to /.test(c)&&!have.has(c));
  const listed=g.map(x=>x.map((c,i)=>/^to /.test(c)?c:(i?"or ":"")+nice(c)).join(" ")).join(", ").slice(0,900);
  if(count===g.length&&!ge&&!g.some(x=>x.some(c=>/^to /.test(c))))for(const x of g){const b=base(x[0],label);if(items[b.id]&&!items[b.id].fixed){items[b.id].f.push(label);items[b.id].two=1;continue}b.o.opt=x.map(nice).join(" or ");b.o.req="must";if(have.has(x[0]))continue;const l=labs.find(y=>y[0].startsWith(x[0]));if(l&&!/\+/.test(b.o.t)){b.o.t+=" + "+l[0].split(" ").pop();b.o.u+=1}mk(b.id,b.o)}
  else for(let i=0;i<Math.min(count,8);i++)mk("n"+n.t.replace(/\W/g,"").toLowerCase().slice(0,14),{t:(ge?"GE: ":"")+label+(count>1?" "+(i+1)+" of "+count:""),u:ge?5:4,f:[ge?"General education":tc(n.req).slice(0,60)||"Requirement"],opt:listed,choices:opts.slice(0,400).map(nice),p:[],pre:[],same:[],n:"Pick one from the list, then check who's teaching it.",open:1,req:"pick"})}
 // 32A comes before 32B, and so on
 const T2=Object.fromEntries(Object.entries(items).map(([k,x])=>[x.t.split(" + ")[0].toUpperCase(),k]));for(const [k,x] of Object.entries(items)){const m=x.t.split(" + ")[0].match(/^(.*\d)([B-D])$/);if(!m||x.open)continue;const q=T2[(m[1]+String.fromCharCode(m[2].charCodeAt(0)-1)).toUpperCase()];if(q&&!x.pre.includes(q))x.pre.push(q)}
 // place: prerequisites first, evenly spread
 const ids=Object.keys(items).filter(i=>items[i].q===undefined),slots=Math.max(1,terms.length-1),cap=O.max?Math.max(1,Math.round(O.max/4.3)):Math.max(3,Math.ceil(ids.length/slots)),fill=terms.map(()=>0);
 const place=(id,st=[])=>{const x=items[id];if(x.q!==undefined||st.includes(id))return;let lo=terms.length>1?1:0;for(const p of x.pre)if(items[p]){place(p,st.concat(id));if(items[p].q!==undefined)lo=Math.max(lo,items[p].q+(x.same.includes(p)?0:1))}let q=Math.min(lo,terms.length-1);while(q<terms.length-1&&fill[q]>=cap)q++;x.q=q;fill[q]++};
 ids.sort((a,b)=>(items[a].open?1:0)-(items[b].open?1:0)).forEach(i=>place(i));
 return {v:2,title:"My degree plan",major:A.major.map(tc).join(" + "),terms,items,taken:A.taken.filter(t=>t.g!=="IP").map(t=>({t:nice(t.c),g:t.g})),stats:{gpa:A.gpa,units:A.units,ud:A.ud},scheds:[{n:"My schedule",note:"",ev:[]}],actsHead:"Before you enroll",actsSub:"",acts:[["a1","Check the quarters","The first layout only spreads classes evenly and respects the prerequisites it knows. Move anything that looks wrong.",0],["a2","Pick from your open lists","Cards named after a requirement need you to choose a class.",0],["a3","Add your schedule","Put your sections in the week grid to catch clashes.",0]],track:null,about:[],log:[],draft:""}}
// ----- transcripts, typed class lists and pasted requirements
const UC="A&O SCI,AERO ST,AF AMER,AFRC ST,AM IND,AN N EA,ANTHRO,ARABIC,ARCH&UD,ARCHEOL,ARMENIA,ART,ART HIS,ART&ARC,ARTS ED,ASIA AM,ASIAN,ASL,ASTR,BIOENGR,BIOINFO,BIOL CH,BIOSTAT,C&EE,C&S BIO,CCAS,CESC,CH ENGR,CHEM,CHIN,CLASSIC,CLUSTER,COM HLT,COM LIT,COM SCI,COMM,COMPTNG,DANCE,DESMA,DGT HUM,DIS STD,EC ENGR,ECON,EDUC,EE BIOL,ELTS,ENGCOMP,ENGL,ENGR,ENVIRON,EPS SCI,ESL,ETHNMUS,FIAT LX,FILM TV,FOOD ST,FRNCH,GENDER,GEOG,GERMAN,GLBL ST,GREEK,HEBREW,HIST,HNRS,I A STD,INTL DV,IRANIAN,ISLM ST,ITALIAN,JAPAN,JEWISH,KOREA,LATIN,LBR STD,LGBTQS,LIFESCI,LING,M E STD,MAT SCI,MATH,MCD BIO,MECH&AE,MGMT,MIL SCI,MIMG,MUSC,MUSCLG,NAV SCI,NEUROSC,NURSING,PHILOS,PHYSCI,PHYSICS,POL SCI,PSYCH,PSYCTRY,PUB AFF,PUB HLT,PUB PLC,RELIGN,RUSSN,SCAND,SLAVC,SOC GEN,SOC SC,SOCIOL,SOC WLF,SPAN,STATS,THEATER,URBN PL,WL ARTS".split(",").sort((a,b)=>b.length-a.length);
const FULL={"PROGRAM IN COMPUTING":"COMPTNG",PIC:"COMPTNG","COMPUTER SCIENCE":"COM SCI",CS:"COM SCI",MATHEMATICS:"MATH",ECONOMICS:"ECON",MANAGEMENT:"MGMT",STATISTICS:"STATS","STATISTICS AND DATA SCIENCE":"STATS",CHEMISTRY:"CHEM","CHEMISTRY AND BIOCHEMISTRY":"CHEM","LIFE SCIENCES":"LIFESCI",LS:"LIFESCI",PSYCHOLOGY:"PSYCH","POLITICAL SCIENCE":"POL SCI",HISTORY:"HIST",ENGLISH:"ENGL","ENGLISH COMPOSITION":"ENGCOMP",PHILOSOPHY:"PHILOS",SOCIOLOGY:"SOCIOL",COMMUNICATION:"COMM",ANTHROPOLOGY:"ANTHRO",GEOGRAPHY:"GEOG",LINGUISTICS:"LING",NEUROSCIENCE:"NEUROSC","MOLECULAR, CELL, AND DEVELOPMENTAL BIOLOGY":"MCD BIO","ECOLOGY AND EVOLUTIONARY BIOLOGY":"EE BIOL","PHYSIOLOGICAL SCIENCE":"PHYSCI","ELECTRICAL AND COMPUTER ENGINEERING":"EC ENGR","MECHANICAL AND AEROSPACE ENGINEERING":"MECH&AE","CIVIL AND ENVIRONMENTAL ENGINEERING":"C&EE","CHEMICAL ENGINEERING":"CH ENGR",ENGINEERING:"ENGR",EDUCATION:"EDUC","PUBLIC AFFAIRS":"PUB AFF",STATS:"STATS",ASTRONOMY:"ASTR"};
const subj=s=>{const u=s.toUpperCase().replace(/\s+/g," ").trim();return FULL[u]||u},key=c=>{const m=c.toUpperCase().replace(/\s+/g," ").trim().match(/^(.*?)[ -]?([A-Z]{0,2}\d+[A-Z]*(?:\+\d+[A-Z]*)*)$/);return m?subj(m[1])+" "+m[2]:c.toUpperCase().trim()};
const UCRE=new RegExp("(?:^|[\\s\\t])("+UC.map(s=>s.replace(/[&]/g,"[&~]")).join("|")+")\\s+([A-Z]{0,2}\\d{1,3}[A-Z]{0,3})(?=\\s|$)"),GR=/^(A[+-]?|B[+-]?|C[+-]?|D[+-]?|F|P|NP|S|U|IP|TC|T|AP|CR)$/;
// One class a line. Works for UCLA transcripts, and for most others that use codes like CS 101.
function parseTranscript(raw){const out={};let term="";for(const l0 of String(raw).split("\n")){const l=l0.replace(/\s+/g," ").trim(),tm=l.match(/\b(Fall|Winter|Spring|Summer)(?: (?:Quarter|Semester|Sessions?|Term))?(?: [AC])? (20\d\d)\b/i)||(l.match(/\b(20\d\d) (Fall|Winter|Spring|Summer)\b/i)||[]).filter((x,i)=>i).reverse();if(tm&&tm.length>1){const a=/^\d/.test(tm[1])?[tm[2],tm[1]]:[tm[1],tm[2]];if(a[0]&&a[1])term=a[0][0].toUpperCase()+a[0].slice(1).toLowerCase()+" "+a[1]}
 const m=l.match(UCRE)||l.match(/(?:^|\s)([A-Z]{2,8})[ -]?(\d{2,4}[A-Z]{0,2})(?=\s|$)/);if(!m||/^(PAGE|FALL|WINTER|SPRING|SUMMER|TERM|UNITS?|TOTAL|GPA|ROOM|YEAR|CLASS)$/.test(m[1]))continue;
 const rest=l.slice(m.index+m[0].length).split(" "),before=l.slice(0,m.index).split(" "),toks=[...rest,...before],g=toks.find(t=>GR.test(t))||"",nums=rest.filter(t=>/^\d{1,2}(\.\d{1,3})?$/.test(t)).map(Number).filter(n=>n>0&&n<=12);if(!g&&!nums.length)continue;
 const c=key(m[1].replace("~","&")+" "+m[2]);out[c]={c,term:term||"",u:nums[0]||4,g:g||"IP"}}
 const gp=[...String(raw).matchAll(/(?:cumulative|overall|total|UC).{0,60}?\b([0-4]\.\d{2,3})\b/gi)].map(m=>m[1]).pop();return {taken:Object.values(out),gpa:gp||""}}
// "MATH 32A, A" lines a student can edit
const listOut=t=>t.filter(x=>x.g!=="IP").map(x=>x.c+(x.g?", "+x.g:"")).join("\n");
const listIn=s=>s.split(/\n|;/).map(l=>{const p=l.split(","),c=(p[0]||"").trim();return /\d/.test(c)?{c:key(c),term:"",u:4,g:(p[1]||"").trim().toUpperCase().slice(0,3)||"P"}:null}).filter(Boolean);
const WN={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12};
// Requirements copied from any catalog page: "one from", "three courses from", or a plain list of required classes.
function parseReqs(raw){const needs=[],txt=String(raw).replace(/\u00a0/g," ");let head="Requirement";
 for(const line of txt.split(/\n+/)){const l=line.trim();if(!l)continue;if(!/\d/.test(l)&&l.length<70){head=l.replace(/:$/,"");continue}
  for(const s of l.split(/(?<=[a-z0-9)])[.;]\s+(?=[A-Z(])/)){let last="",cur=[],or=false;const grp=[];
   for(const m of s.matchAll(/\b([A-Z][A-Za-z&]*(?:,? (?:and |in |of )?[A-Z&][A-Za-z&]*){0,5})\s+(?:courses?\s+)?((?:[A-Z]{1,2})?\d{1,4}[A-Z]{0,3})\b|\b((?:[A-Z]{1,2})?\d{1,4}[A-Z]{0,3})\b|\bor\b|\b(?:through|to)\b/g)){
    if(m[0]==="or"){or=true;continue}if(m[0]==="through"||m[0]==="to"){cur="to";continue}
    let sub=last,num=m[2]||m[3];if(m[1]){let w=m[1].replace(/^(?:Required|Either|Or|And|Select|Choose|Complete|One|Two|Three|Four|Five|Courses?|From|Any|Both|Plus|The)\b[,:]?\s*/i,"");while(w&&/^(?:Required|Either|Select|Choose|Complete|One|Two|Three|Four|Five|Courses?|From|Any|Both|Plus|The) /i.test(w))w=w.replace(/^\S+\s/,"");if(!w)continue;sub=subj(w)}
    if(!sub||/^(UNITS?|GPA|LEAST|MINIMUM|GRADE)$/.test(sub)||(!m[1]&&/^\s*(?:units?|courses?|hours?|credits?|grade)/i.test(s.slice(m.index+m[0].length))))continue;last=sub;const c=sub+" "+num;
    if(cur==="to"&&grp.length){grp[grp.length-1].push("to "+num);cur=[]}else if(or&&grp.length)grp[grp.length-1].push(c);else {grp.push([c]);grp[grp.length-1].at=m.index}or=false}
   if(!grp.length)continue;let pk=s.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|\d{1,2})\b(?:\s+(?:additional|upper[- ]division|lower[- ]division|elective|approved|other|more))*\s*(?:courses?|classes|electives?)?\s*(?:selected\s+|chosen\s+)?(?:from|of the following|of)\b/i);
   const pre=pk?grp.filter(g=>g.at<pk.index):[];for(const g of pre)needs.push({req:head,t:head,n:1,groups:[g]});if(pre.length)grp.splice(0,pre.length);if(!grp.length)continue;const flat=grp.map(g=>[g]);if(pk){for(let i=0;i<grp.length;i++)if(grp[i].length>1&&!grp[i].some(c=>/^to /.test(c)))grp.splice(i,1,...grp[i].map(c=>[c]));const n=WN[pk[1].toLowerCase()]||+pk[1];needs.push({req:head,t:head,n:Math.min(n,15),groups:grp})}else for(const g of flat)needs.push({req:head,t:head,n:1,groups:g})}}
 return needs}
const major=m=>MAJORS[m].map(([t,n,sel])=>({req:m,t,n,sel:[sel]}));
// Take finished classes out of a requirement list that didn't come from DARS.
function unmet(needs,have){const H=new Set(have.map(key)),used=new Set(),got=c=>{const p=c.split("+");if(p.length===1)return H.has(key(c));const s=key(p[0]).replace(/ \S+$/,"");return H.has(key(p[0]))&&p.slice(1).every(x=>H.has(s+" "+x))};
 return needs.map(n=>{const g=(n.groups||groups(n.sel.join(" "))).map(x=>x.map(c=>/^to /.test(c)?c:key(c)));let k=n.n;const left=[];
  for(const x of g){const hit=x.find(c=>!/^to /.test(c)&&got(c)&&!used.has(c));if(hit&&k>0){used.add(hit);k--;continue}
   const r=x.find(c=>/^to /.test(c));if(r){const a=x[0].match(/^(.*) (?:[A-Z]{0,2})(\d+)/),b=+r.match(/\d+/)[0];for(const h of H){const m=h.match(/^(.*) (?:[A-Z]{0,2})(\d+)/);if(k>0&&m&&a&&m[1]===a[1]&&+m[2]>=+a[2]&&+m[2]<=b&&!used.has(h)){used.add(h);k--}}}left.push(x)}
  return {...n,n:k,groups:left}}).filter(n=>n.n>0&&n.groups.length)}
