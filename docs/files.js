// Reads files a student drops in: PDF, text, HTML, .ics calendars and Google's calendar .zip. Everything stays in the browser.
const script=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(Error("Couldn't load the PDF reader."));document.head.append(s)});
async function pdfText(buf){if(!window.pdfjsLib){await script("vendor/pdf.min.js");await script("vendor/pdf.worker.min.js")}
 const doc=await pdfjsLib.getDocument({data:buf,isEvalSupported:false}).promise,out=[];
 for(let p=1;p<=Math.min(doc.numPages,40);p++){const c=await (await doc.getPage(p)).getTextContent(),rows=[];
  for(const it of c.items){if(!it.str)continue;const x=it.transform[4],y=it.transform[5];let r=rows.find(r=>Math.abs(r.y-y)<2.5);if(!r)rows.push(r={y,t:[]});r.t.push([x,it.str,it.width||0])}
  // transcripts often have two columns, so split a row where there's a wide gap
  rows.sort((a,b)=>b.y-a.y);const W=(await doc.getPage(p)).view[2],mid=W/2,two=rows.filter(r=>r.t.some(t=>t[0]<mid-20)&&r.t.some(t=>t[0]>mid)&&!r.t.some(t=>t[0]<mid-4&&t[0]+t[2]>mid+4)).length>rows.length*.4;
  const line=t=>{t.sort((a,b)=>a[0]-b[0]);let s="",e=null;for(const [x,w,d] of t){if(e!==null&&x-e>1)s+=x-e>12?"\t":" ";s+=w;e=x+d}return s.trim()};
  if(two){for(const f of[t=>t[0]<mid,t=>t[0]>=mid])for(const r of rows){const s=line(r.t.filter(f));if(s)out.push(s)}}else for(const r of rows)out.push(line(r.t))}
 return out.join("\n")}
async function unzip(buf){const v=new DataView(buf),u=new Uint8Array(buf),out=[];let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error("That zip couldn't be opened.");
 let n=v.getUint16(e+10,true),p=v.getUint32(e+16,true);for(;n--&&out.length<40;){const m=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true),name=new TextDecoder().decode(u.subarray(p+46,p+46+nl));
  const st=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),raw=u.slice(st,st+cs);if(/\.ics$/i.test(name))out.push(m===0?new TextDecoder().decode(raw):await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());p+=46+nl+xl+cl}return out}
async function readFile(f){if(f.size>25e6)throw Error("That file is over 25 MB.");const buf=await f.arrayBuffer(),h=new TextDecoder("latin1").decode(buf.slice(0,5));
 if(h.startsWith("%PDF")){const t=await pdfText(buf);if(t.replace(/\s/g,"").length<80)throw Error("That PDF is a scan, so there's no text to read. Download it from MyUCLA again, or type your classes in.");return {kind:"text",text:t}}
 if(h.startsWith("PK")){if(/\.(docx|xlsx|pptx)$/i.test(f.name))throw Error("Save that as a PDF first.");return {kind:"ics",list:await unzip(buf)}}
 const t=new TextDecoder().decode(buf);if(/BEGIN:VCALENDAR/.test(t.slice(0,400)))return {kind:"ics",list:[t]};
 if(/<html|<!doctype/i.test(t.slice(0,600))){const d=new DOMParser().parseFromString(t,"text/html");d.querySelectorAll("script,style").forEach(x=>x.remove());d.querySelectorAll("tr,div,p,li,br,h1,h2,h3").forEach(x=>x.append("\n"));d.querySelectorAll("td").forEach(x=>x.append("\t"));return {kind:"text",text:d.body.textContent}}
 return {kind:"text",text:t}}
// Weekly repeating events, in local time: {n,ev:[[day 0=Mon,start,end]]}
function weekly(ics,now=new Date()){const L=ics.replace(/\r?\n[ \t]/g,"").split(/\r?\n/),out=new Map();let e=null;
 const when=(k,v)=>{const m=v.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(Z?)$/);if(!m)return null;const a=m.slice(1,7).map(Number);return m[7]?new Date(Date.UTC(a[0],a[1]-1,...a.slice(2))):new Date(a[0],a[1]-1,...a.slice(2))};
 for(const l of L){if(l==="BEGIN:VEVENT"){e={};continue}if(!e)continue;
  if(l==="END:VEVENT"){const {s,t,r,n}=e;e=null;if(!s||!t||!r||!n)continue;const R=Object.fromEntries(r.split(";").map(x=>x.split("=")));if(!/^(WEEKLY|DAILY)$/.test(R.FREQ))continue;if(R.UNTIL){const u=when("",R.UNTIL.length===8?R.UNTIL+"T235959":R.UNTIL);if(u&&u<now)continue}
   if(R.COUNT&&!R.UNTIL&&+R.COUNT*7*(+R.INTERVAL||1)*864e5+ +s<+now)continue;const h=s.getHours()+s.getMinutes()/60,g=(t-s)/36e5;if(!(g>0&&g<=12)||h+g>24)continue;
   const D=["MO","TU","WE","TH","FR","SA","SU"],d0=(s.getDay()+6)%7;let ds=R.FREQ==="DAILY"?[0,1,2,3,4,5,6]:(R.BYDAY||D[d0]).split(",").map(x=>D.indexOf(x.slice(-2))).filter(x=>x>=0);
   const k=n+"|"+h+"|"+g,o=out.get(k)||{n,ev:[]};for(const d of ds)if(!o.ev.some(x=>x[0]===d))o.ev.push([d,h,h+g]);o.ev.sort((a,b)=>a[0]-b[0]);out.set(k,o);continue}
  const i=l.indexOf(":"),k=l.slice(0,i),v=l.slice(i+1);if(/^SUMMARY/.test(k))e.n=v.replace(/\\([,;\\])/g,"$1").replace(/\\n/gi," ").trim().slice(0,40);else if(/^DTSTART/.test(k)&&!/VALUE=DATE\b/.test(k))e.s=when(k,v);else if(/^DTEND/.test(k)&&!/VALUE=DATE\b/.test(k))e.t=when(k,v);else if(/^RRULE/.test(k))e.r=v}
 return [...out.values()]}
