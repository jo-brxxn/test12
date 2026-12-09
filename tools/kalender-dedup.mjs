// Kalender-Dedup fuer ff_calendar.json - aus dem Workflow-Schritt "Deduplicate ff_calendar.json"
// herausgezogen (2026-12-09), weil ihn jetzt auch tools/kalender-ind.mjs braucht. Schluessel und Regel
// unveraendert: Waehrung | kanonischer Titel | ET-Tag; behalten wird die Zeile mit den meisten Werten,
// bei Gleichstand die FF-Zeile (ohne src). Neu: der Tag "ind" (welche Indikator-Reihen der Release
// traegt) geht beim Zusammenlegen nicht verloren.
// ⚠ canonKey gibt es im Workflow noch dreimal inline (Kalender-, Anreicherungs-, Investing-Schritt) -
// bei einer Aenderung alle mitziehen.
import fs from 'fs';

export function canonKey(s){
  s=String(s||"").toLowerCase().trim().replace(/\s+/g," ");
  s=s.replace(/\(mom\)|\bmom\b/g,"m/m").replace(/\(yoy\)|\byoy\b/g,"y/y").replace(/\(qoq\)|\bqoq\b/g,"q/q");
  s=s.replace(/growth rate/g,"");
  s=s.replace(/ex food (?:&|and) energy/g,"core");
  s=s.replace(/producer price index|producer prices/g,"ppi");
  s=s.replace(/consumer price index|inflation rate/g,"cpi");
  s=s.replace(/, final demand|final demand/g,"");
  s=s.replace(/initial jobless claims/g,"unemployment claims");
  s=s.replace(/non.?farm (?:payrolls|employment change)/g,"nfp");
  s=s.replace(/\bflash\b/g,"");
  s=s.replace(/\b(?:final|prel|prelim|preliminary|advance|adv|second estimate|2nd estimate)\b/g," ");
  s=s.replace(/\bindex\b/g," ").replace(/\bnational\b/g," ");
  s=s.replace(/consumer sentiment/g,"consumer confidence");
  s=s.replace(/\bfrench\b/g,"france").replace(/\bgerman\b/g,"germany").replace(/\bspanish\b/g,"spain").replace(/\bitalian\b/g,"italy").replace(/\bdutch\b/g,"netherlands");
  s=s.replace(/\bs ?& ?p global\b|\bhcob\b|\bihs markit\b|\bmarkit\b/g,"");
  s=s.replace(/[^a-z0-9\/ ]/g," ").replace(/\s+/g," ").trim();
  return s.split(" ").sort().join(" ");
}
// ET-Kalendertag (FF-Feed-Tage sind in US-Eastern)
export function etDay(iso){const t=new Date(iso).getTime();if(isNaN(t))return null;return new Date(t-4*3600e3).toISOString().slice(0,10);}
export const dedupKey=ev=>ev.country+"|"+canonKey(ev.title)+"|"+etDay(ev.date);

export function dedup(combined){
  const groups=new Map();
  combined.forEach(ev=>{const k=dedupKey(ev);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(ev);});
  let removed=0;const out=[];
  groups.forEach(list=>{
    if(list.length===1){out.push(list[0]);return;}
    list.sort((a,b)=>{
      const af=["actual","forecast","previous"].filter(k=>a[k]).length;
      const bf=["actual","forecast","previous"].filter(k=>b[k]).length;
      if(bf!==af)return bf-af;
      return (a.src?1:0)-(b.src?1:0);
    });
    const ind=[...new Set(list.flatMap(ev=>Array.isArray(ev.ind)?ev.ind:[]))];
    const keep=ind.length?{...list[0],ind}:list[0];
    out.push(keep);removed+=list.length-1;
  });
  out.sort((x,y)=>new Date(x.date)-new Date(y.date));
  return{out,removed};
}

// CLI: node tools/kalender-dedup.mjs [datei]
if(/kalender-dedup\.mjs$/.test(process.argv[1]||'')){
  const datei=process.argv[2]||'ff_calendar.json';
  let combined;
  try{combined=JSON.parse(fs.readFileSync(datei,'utf8'));}catch(e){process.exit(0);}
  if(!Array.isArray(combined))process.exit(0);
  const {out,removed}=dedup(combined);
  if(removed){fs.writeFileSync(datei,JSON.stringify(out));console.log("Dedup: removed "+removed+" duplicate calendar event(s)");}
  else console.log("Dedup: no duplicates found");
}
