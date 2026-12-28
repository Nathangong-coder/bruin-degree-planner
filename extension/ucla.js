// Reads MyUCLA's Class Planner: which sections you're enrolled in, waitlisted for, or only planning. Only reads.
// It follows the page's text in reading order ("Class 1: Mathematics", "32B - Calculus", "Lec 1", "Enrolled", "MWF", "9am-9:50am"),
// not its tags, so a change to the page's HTML shouldn't break it.
(() => {
  if (globalThis.ClashUCLA) return;
  const C = globalThis.ClashCore, P = globalThis.ClashScan;

  // Subject names from the registrar's Schedule of Classes.
  const SUBJECTS = new Map(`
Aerospace Studies|AERO ST;African American Studies|AF AMER;African Studies|AFRC ST;American Indian Studies|AM IND;American Sign Language|ASL;
Ancient Near East|AN N EA;Anesthesiology|ANES;Anthropology|ANTHRO;Applied Chemical Sciences|APP CHM;Arabic|ARABIC;Archaeology|ARCHEOL;
Architecture and Urban Design|ARCH&UD;Armenian|ARMENIA;Art|ART;Art History|ART HIS;Arts and Architecture|ART&ARC;Arts Education|ARTS ED;Asian|ASIAN;
Asian American Studies|ASIA AM;Astronomy|ASTR;Atmospheric and Oceanic Sciences|A&O SCI;Bioengineering|BIOENGR;Bioinformatics (Graduate)|BIOINFO;
Biological Chemistry|BIOL CH;Biomathematics|BIOMATH;Biomedical Research|BMD RES;Biostatistics|BIOSTAT;Chemical Engineering|CH ENGR;
Chemistry and Biochemistry|CHEM;Chicana/o and Central American Studies|CCAS;Chinese|CHIN;Civil and Environmental Engineering|C&EE;Classics|CLASSIC;
Clusters|CLUSTER;Communication|COMM;Community Engagement and Social Change|CESC;Community Health Sciences|COM HLT;Comparative Literature|COM LIT;
Computational and Systems Biology|C&S BIO;Computer Science|COM SCI;Conservation of Cultural Heritage|CLT HTG;Dance|DANCE;
Data Science in Biomedicine|DS BMED;Design / Media Arts|DESMA;Digital Humanities|DGT HUM;Disability Studies|DIS STD;Dutch|DUTCH;
Earth, Planetary, and Space Sciences|EPS SCI;East Asian Studies|EA STDS;Ecology and Evolutionary Biology|EE BIOL;Economics|ECON;Education|EDUC;
Electrical and Computer Engineering|EC ENGR;Engineering|ENGR;English|ENGL;English as A Second Language|ESL;English Composition|ENGCOMP;
Environment|ENVIRON;Environmental Health Sciences|ENV HLT;Epidemiology|EPIDEM;Ethnomusicology|ETHNMUS;European Languages and Transcultural Studies|ELTS;
Fiat Lux|FIAT LX;Filipino|FILIPNO;Film and Television|FILM TV;Food Studies|FOOD ST;French|FRNCH;Gender Studies|GENDER;Geography|GEOG;German|GERMAN;
Global Health|GLB HLT;Global Jazz Studies|GJ STDS;Global Studies|GLBL ST;Graduate Student Professional Development|GRAD PD;Greek|GREEK;
Health Policy and Management|HLT POL;Healthcare Administration|HLT ADM;Hebrew|HEBREW;Hindi-Urdu|HIN-URD;History|HIST;Honors Collegium|HNRS;
Human Genetics|HUM GEN;Hungarian|HNGAR;Indigenous Languages of the Americas|IL AMER;Indo-European Studies|I E STD;Indonesian|INDO;
Information Studies|INF STD;International and Area Studies|I A STD;International Development Studies|INTL DV;International Migration Studies|I M STD;
Iranian|IRANIAN;Islamic Studies|ISLM ST;Italian|ITALIAN;Japanese|JAPAN;Jewish Studies|JEWISH;Korean|KOREA;Labor Studies|LBR STD;Latin|LATIN;
Latin American Studies|LATN AM;Lesbian, Gay, Bisexual, Transgender, and Queer Studies|LGBTQS;Life Sciences|LIFESCI;Linguistics|LING;Management|MGMT;
Management-Executive MBA|MGMTEX;Management-Full-Time MBA|MGMTFT;Management-Fully Employed MBA|MGMTFE;Management-Master of Financial Engineering|MGMTMFE;
Management-Master of Science in Business Analytics|MGMTMSA;Management-PhD|MGMTPHD;Materials Science and Engineering|MAT SCI;Mathematics|MATH;
Mechanical and Aerospace Engineering|MECH&AE;Medicine|MED;Microbiology, Immunology, and Molecular Genetics|MIMG;Middle Eastern Studies|M E STD;
Military Science|MIL SCI;Molecular and Medical Pharmacology|M PHARM;Molecular Biology|MOL BIO;Molecular Toxicology|MOL TOX;
Molecular, Cell, and Developmental Biology|MCD BIO;Molecular, Cellular, and Integrative Physiology|MC&IP;Music|MUSC;Music Industry|MSC IND;
Musicology|MUSCLG;Naval Science|NAV SCI;Near Eastern Languages|NR EAST;Neurobiology|NEURBIO;Neurology|NEURLGY;Neuroscience (Graduate)|NEURO;
Neuroscience|NEUROSC;Nursing|NURSING;Obstetrics and Gynecology|OBGYN;Ophthalmology|OPTH;Oral Biology|ORL BIO;Pathology and Laboratory Medicine|PATH;
Pediatrics|PEDS;Philosophy|PHILOS;Physics|PHYSICS;Physics and Biology in Medicine|PBMED;Physiological Science|PHYSCI;Physiology|PHYSIOL;Polish|POLSH;
Political Science|POL SCI;Portuguese|PORTGSE;Program in Computing|COMPTNG;Psychiatry and Biobehavioral Sciences|PSYCTRY;Psychology|PSYCH;
Public Affairs|PUB AFF;Public Health|PUB HLT;Public Policy|PUB PLC;Quantum Science and Technology|QNT SCI;Radiation Oncology|RAD ONC;
Radiological Science|RADIOL;Real Estate Development|RE DEV;Religion, Study of|RELIGN;Research Practice|RES PRC;Romanian|ROMANIA;Russian|RUSSN;
Scandinavian|SCAND;Science Education|SCI EDU;Semitic|SEMITIC;Serbian/Croatian|SRB CRO;Slavic|SLAVC;Social Science|SOC SC;Social Thought|SOC THT;
Social Welfare|SOC WLF;Society and Genetics|SOC GEN;Sociology|SOCIOL;South Asian|S ASIAN;Southeast Asian|SEASIAN;Spanish|SPAN;Statistics|STATS;
Surgery|SURGERY;Theater|THEATER;Turkic Languages|TURKIC;University Studies|UNIV ST;Urban Planning|URBN PL;Vietnamese|VIETMSE;
World Arts and Cultures|WL ARTS;Yiddish|YIDDSH;Statistics and Data Science|STATS;Chemistry|CHEM`
    .trim().split(/;\s*/).map(x => { const [n, c] = x.split("|"); return [n.toLowerCase(), c]; }));
  const code = name => {
    const p = name.match(/\(([A-Z][A-Z&\- ]{1,8})\)\s*$/); if (p) return p[1].trim();
    const n = name.toLowerCase().replace(/\s+/g, " ").trim();
    return SUBJECTS.get(n) || (/^[A-Z&\- ]{2,8}$/.test(name) ? name : name.trim());
  };

  const TERM = /\b(Fall|Winter|Spring|Summer)(?: Quarter| Sessions?)? (20\d\d)\b/;
  const termIn = t => { const m = String(t || "").match(TERM); return m ? `${m[1]} ${m[2]}` : ""; };
  // The term a page is showing: the chosen option of a term menu. Otherwise the only term it mentions.
  function term(text = "") {
    for (const r of [document, ...P.shadows(document)]) for (const s of r.querySelectorAll("select")) {
      const t = termIn(s.selectedOptions[0]?.textContent); if (t) return t;
    }
    const all = new Set([...text.matchAll(new RegExp(TERM, "g"))].map(m => termIn(m[0])));
    return all.size === 1 ? [...all][0] : "";
  }

  // The page's text in reading order, remembering which node each piece came from.
  function pieces(root) {
    const list = []; let text = "";
    const go = n => {
      if (n.nodeType === 3) {
        const t = n.data.replace(/\s+/g, " ").trim(); if (!t) return;
        list.push({ node: n, at: text.length, t }); text += t + " "; return;
      }
      if (n.nodeType !== 1 && n.nodeType !== 11 || n.nodeType === 1 && P.SKIP.test(n.tagName)) return;
      if (n.shadowRoot) n.shadowRoot.childNodes.forEach(go);
      n.childNodes.forEach(go);
    };
    go(root);
    return { list, text };
  }

  const SECTION = /^(Lec|Dis|Lab|Sem|Tut|Stu|Fld|Act|Cli|Rec|Res|Rgp)[a-z]*\.?\s+(\d{1,3}[A-Z]{0,2})$/i;
  // The smallest element holding both a section's name and its time.
  function rowOf(a, b) {
    let el = P.up(a);
    for (let i = 0; el && el.nodeType === 1 && i < 12; i++, el = P.up(el)) {
      for (let n = b; n; n = P.up(n)) if (n === el) return el;
    }
    return P.up(a);
  }

  function read(root = document.body) {
    if (!root) return null;
    const { list, text } = pieces(root);
    const heads = [...text.matchAll(/\bClass \d{1,2} ?: ?/g)].map(m => {
      const from = m.index + m[0].length, t = text.slice(from, from + 260);
      const c = t.match(/^(.{2,90}?) ((?:[A-Z]{1,2})?\d{1,3}[A-Z]{0,3}) ?[-\u2013\u2014] ?(?=[A-Za-z])/);
      return c && { at: m.index, course: `${code(c[1])} ${c[2]}` };
    }).filter(Boolean);
    if (!heads.length) return null;

    const marks = list.map((p, i) => { const m = p.t.match(SECTION); return m && { at: p.at, end: p.at + p.t.length, i, name: m[1].slice(0, 3).replace(/^./, x => x.toUpperCase()).replace(/..$/, x => x.toLowerCase()) + " " + m[2].toUpperCase() }; }).filter(Boolean);
    const found = new Map();
    marks.forEach((k, n) => {
      const h = heads.filter(x => x.at < k.at).pop(); if (!h) return;
      const next = [marks[n + 1]?.at, heads.find(x => x.at > k.at)?.at, k.end + 500].filter(Boolean);
      const body = text.slice(k.end, Math.min(...next));
      const status = /\bnot enrolled\b/i.test(body) ? "" : /\bWaitlisted\b/.test(body) ? "waitlisted" : /\bEnrolled\b/.test(body) ? "enrolled" : "";
      // Several meetings sit close together. Anything far past the last one belongs to other text on the page.
      const meetings = [];
      for (const m of C.parseMeetings(body)) { if (meetings.length ? m.index - meetings.at(-1).end > 80 : m.index > 200) break; meetings.push(m); }
      const id = `${h.course} ${k.name}`, old = found.get(id);
      if (old && (old.meetings.length || old.status) && !(meetings.length && !old.meetings.length)) return; // a second copy of the label
      const time = meetings.length && list.find(p => p.at + p.t.length > k.end + meetings[0].index && p.at < k.end + meetings[0].end && C.HAS_CLOCK.test(p.t));
      found.set(id, { course: h.course, section: k.name, status: status || old?.status || "", el: time ? rowOf(list[k.i].node, time.node) : P.up(list[k.i].node), meetings: meetings.map(({ days, s, e }) => ({ days, s, e })) });
    });
    return { term: term(text), sections: [...found.values()] };
  }

  // Shown when the planner is open but nothing could be read, so a student can report it.
  const isPlanner = () => /(^|\.)ucla\.edu$/i.test(location.hostname) && /ClassPlan|StudyList/i.test(location.pathname);
  const report = () => { const t = pieces(document.body).text, i = t.search(/\bClass \d/); return t.slice(Math.max(0, i), Math.max(0, i) + 3000); };

  globalThis.ClashUCLA = { read, term, termIn, code, isPlanner, report };
})();
