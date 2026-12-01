// ══ WAECHTER (statisch): SCORE-MERKER HAENGEN AN KEINER UHR ══════════════════
// Pruefdurchgang 2026-11-29 ("zu keinem Zeitpunkt" darf ein Score abweichen).
// Die Merker aus VERSION-CHECK-834 sind nur dann fuer JEDEN Zeitpunkt exakt, wenn
// ihre Rechnung von keiner Uhr abhaengt: dann liefert der Merker zu jeder Zeit
// denselben Wert wie die frische Rechnung (die Eingaben - chartHist, historyFull,
// Kursreihe, Feed-Objekt - werden nie an Ort und Stelle veraendert). Zeitabhaengig
// ist nur, was ausdruecklich je Aufruf neu laeuft (mitScoreMerker-Block,
// awaitingKandidaten) - das prueft check/startrechnung.js E/F im Browser.
// Geprueft: im Koerper jeder gemerkten Rechnung steht keine Uhr
// (Date.now, new Date(), todayStr(), nowHM(), performance.now, Date.parse mit "heute").
// Dazu die zwei zeitabhaengigen Stellen (seit 2026-11-29 beweisbar exakt):
//   - indScoreParts: der Block-Merker gilt nur fuer DIESELBE Millisekunde (leeren, sobald
//     Date.now() weiterspringt) -> ein Treffer IST die Rechnung zur selben Uhrzeit.
//   - indAwaitingEvent: frische Uhr je Indikator; awaitingKandidaten filtert nur mit
//     Sicherheitsabstand vor (Obermenge fuer jeden Zeitpunkt im Abstand).
// Gegenprobe --gegenprobe: eine Uhr in reiheLuecken eingefuegt -> rot.
// Gegenprobe --gegenprobe-tief: Uhr in tagMs (nur indirekt aufgerufen) -> rot.
// Gegenprobe --gegenprobe-schreib: h=ind.chartHist; h.sort() eingefuegt -> rot.
// Gegenprobe --gegenprobe-ms: Millisekunden-Leeren im Block-Merker entfernt -> rot.
const fs=require('fs'),path=require('path');
const GP=process.argv.includes('--gegenprobe'),GPMS=process.argv.includes('--gegenprobe-ms');
const R=path.join(__dirname,'..');
const PRUEF={'js/score.js':['reiheLuecken','indSurpriseScaleRoh','mktMovesFor','indMarketWeight','indCycleDaysCalc','indCycleIsGuessRoh','indStepScaleRoh','indStepMag'],
             'js/main.js':['adoptChartHist','chartHistJson','korbReihe']};
const UHR=/Date\.now\s*\(|new Date\(\s*\)|\btodayStr\s*\(|\bnowHM\s*\(|performance\.now\s*\(/;
function koerper(src,name){
  const m=new RegExp('function '+name+'\\s*\\(').exec(src);if(!m)return null;
  let i=src.indexOf('{',m.index),tiefe=0,j=i;
  for(;j<src.length;j++){const c=src[j];if(c==='{')tiefe++;else if(c==='}'){tiefe--;if(!tiefe)break;}}
  return src.slice(i,j+1).replace(/\/\/[^\n]*/g,'').replace(/\/\*[\s\S]*?\*\//g,'');
}
// ── Transitiv (seit 2026-11-29): auch jede Funktion, die eine gemerkte Rechnung aufruft
// oder als Wert weitergibt, liest keine Uhr. Ohne Parser (CI hat keinen), dafuer bewusst
// UEBER-vorsichtig: jeder Bezeichner im Koerper, der eine bekannte Funktion benennt, zaehlt
// als Aufruf (auch arr.map(fn), auch in Strings/Kommentaren-Resten). Ein Fehlalarm ist so
// moeglich, ein uebersehener Aufruf ueber einen Namen nicht.
const DATEIEN=['js/score.js','js/main.js','js/calendar.js','js/data-feeds.js','js/event-matchers.js','js/constants.js','js/journal.js'];
const QUELLEN={};DATEIEN.forEach(f=>{try{QUELLEN[f]=fs.readFileSync(path.join(R,f),'utf8');}catch(e){}});
if(GP)QUELLEN['js/score.js']=QUELLEN['js/score.js'].replace('function reiheLuecken(h){','function reiheLuecken(h){const _t=Date.now();');
const GPT=process.argv.includes('--gegenprobe-tief');
if(GPT)QUELLEN['js/score.js']=QUELLEN['js/score.js'].replace('function tagMs(t){','function tagMs(t){const _u=Date.now();');
const DEF={};   // Name -> [Datei, Koerper]
for(const [f,src] of Object.entries(QUELLEN)){
  const re=/(?:^|[^\w$.])function\s+([A-Za-z_$][\w$]*)\s*\(/g;let m;
  while((m=re.exec(src))){if(!DEF[m[1]]){const k=koerper(src,m[1]);const kopf=src.slice(m.index,src.indexOf('{',m.index));if(k)DEF[m[1]]=[f,k,kopf];}}
  const re2=/(?:^|\n)\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*\{/g;
  while((m=re2.exec(src))){if(DEF[m[1]])continue;const i=src.indexOf('{',m.index+m[0].length-1);let t=0,j=i;for(;j<src.length;j++){if(src[j]==='{')t++;else if(src[j]==='}'){t--;if(!t)break;}}DEF[m[1]]=[f,src.slice(i,j+1).replace(/\/\/[^\n]*/g,'')];}
}
// Lokal deklarierte Namen verdecken gleichnamige Funktionen (wie in JS): Parameter,
// const/let/var (auch Listen und {a,b}/[a,b]), Pfeil-Parameter, catch(e), for(const x of).
function lokaleNamen(t){
  const L=new Set();const add=x=>(x.match(/[A-Za-z_$][\w$]*/g)||[]).forEach(n=>L.add(n));
  let m;const r1=/\bfunction\b[^(]*\(([^)]*)\)/g;while((m=r1.exec(t)))add(m[1]);
  const r2=/\b(?:const|let|var)\s+([^=;]+?)(?==|;|\bof\b|\bin\b)/g;while((m=r2.exec(t)))add(m[1].replace(/=[^,]*/g,''));
  const r3=/\(([^()]*)\)\s*=>/g;while((m=r3.exec(t)))add(m[1].replace(/=[^,]*/g,''));
  const r4=/([A-Za-z_$][\w$]*)\s*=>/g;while((m=r4.exec(t)))L.add(m[1]);
  const r5=/catch\s*\(\s*([A-Za-z_$][\w$]*)/g;while((m=r5.exec(t)))L.add(m[1]);
  // const a=..., b=... (weitere Namen derselben Deklaration)
  const r6=/\b(?:const|let|var)\s+[^;]*/g;while((m=r6.exec(t))){(m[0].match(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g)||[]).forEach(x=>L.add(x.replace(/[,=\s]/g,'')));}
  return L;
}
function transitiv(start){
  const weg=new Map([[start,null]]),schlange=[start],uhr=[];
  while(schlange.length){const nm=schlange.shift();const d=DEF[nm];if(!d)continue;
    const u=d[1].match(UHR);if(u){let k=nm,kette=[];while(k){kette.unshift(k);k=weg.get(k);}uhr.push(kette.join(' -> ')+' liest "'+u[0]+'"');}
    const lokal=lokaleNamen((d[2]||'')+' '+d[1]);
    for(const t of new Set(d[1].match(/[A-Za-z_$][\w$]*/g)||[]))if(DEF[t]&&!lokal.has(t)&&!weg.has(t)&&!ERLAUBT.has(t)){weg.set(t,nm);schlange.push(t);}}
  return{uhr,n:weg.size,namen:weg.keys()};
}
// Bewusst NICHT verfolgt (mit Grund): Funktionen, die nur bei einem Fehler oder fuer eine
// Meldung laufen und keinen Wert in die gemerkte Rechnung geben.
const ERLAUBT=new Set([]);
const F=[];let n=0;
for(const [f,namen] of Object.entries(PRUEF))for(const nm of namen){const r=transitiv(nm);
  r.uhr.forEach(x=>F.push(`${f}: transitiv ${x} - der Merker von ${nm} waere dann nicht fuer jeden Zeitpunkt exakt`));
  if(process.argv.includes('--zeigen'))console.log(nm,'verfolgt',r.n,'Funktionen:',[...r.namen].join(','));}
for(const [f,namen] of Object.entries(PRUEF)){
  let src=fs.readFileSync(path.join(R,f),'utf8');
  if(GP&&f==='js/score.js')src=src.replace('function reiheLuecken(h){','function reiheLuecken(h){const _t=Date.now();');
  for(const nm of namen){const k=koerper(src,nm);n++;
    if(k==null){F.push(`${f}: Funktion ${nm} nicht gefunden (umbenannt? dann hier nachziehen)`);continue;}
    const u=k.match(UHR);if(u)F.push(`${f}: ${nm} liest eine Uhr ("${u[0]}") - ihr Merker waere dann nicht mehr fuer jeden Zeitpunkt exakt`);}
}
// zeitabhaengige Stellen
{let sc=fs.readFileSync(path.join(R,'js/score.js'),'utf8');
 if(GPMS)sc=sc.replace("const jetzt=Date.now();if(jetzt!==_spMs){_spMerker.clear();_spMs=jetzt;}","");
 const ip=koerper(sc,'indScoreParts'),ia=koerper(sc,'indAwaitingEvent'),ak=koerper(sc,'awaitingKandidaten');n+=3;
 if(!ip||!/if\(!_spMerker\)return indScorePartsRechnen/.test(ip)||!/const jetzt=Date\.now\(\);if\(jetzt!==_spMs\)\{_spMerker\.clear\(\);_spMs=jetzt;\}/.test(ip))
   F.push('js/score.js: indScoreParts - der Block-Merker leert nicht mehr je Millisekunde (dann nicht fuer jeden Zeitpunkt exakt)');
 {const mj=fs.readFileSync(path.join(R,'js/main.js'),'utf8');const db=koerper(mj,'dashBiasDaten');n++;
  if(!db||!/const t=Date\.now\(\);if\(t!==_t\)\{_m\.clear\(\);_t=t;\}/.test(db))F.push('js/main.js: dashBiasDaten - Score-Merker leert nicht je Millisekunde');}
 if(!ia||!/const now=Date\.now\(\);/.test(ia)||/_kand\.now\s*:/.test(ia))F.push('js/score.js: indAwaitingEvent rechnet nicht mehr mit frischer Uhr je Indikator');
 if(!ak||!/now\+AWAIT_VOR_SPIEL_MS-t<AWAIT_GRACE_H\*3600e3/.test(ak)||!/now-t>AWAIT_MAX_DAYS\*864e5/.test(ak))F.push('js/score.js: awaitingKandidaten filtert nicht mehr nur mit Sicherheitsabstand vor');}
// ── B2 statisch: kein Schreibzugriff auf chartHist/historyFull im App-Code (dazu friert die
// App beide zur Laufzeit ein, check/unveraendert.js). Direkt und ueber eine Alias-Variable.
const GPW=process.argv.includes('--gegenprobe-schreib');
{const MUT='push|pop|shift|unshift|splice|sort|reverse|fill|copyWithin';
 const alle=fs.readdirSync(path.join(R,'js')).filter(x=>x.endsWith('.js')).map(x=>'js/'+x);
 for(const f of alle){let src=fs.readFileSync(path.join(R,f),'utf8').replace(/\/\/[^\n]*/g,'');
   if(GPW&&f==='js/main.js')src+='\nfunction __gp(ind){const h=ind.chartHist;h.sort();}';
   const dir=new RegExp('\\.(chartHist|historyFull)(\\[[^\\]]*\\])+\\s*(=(?!=)|\\+=|-=)|\\.(chartHist|historyFull)\\.('+MUT+')\\(','g');let m;
   while((m=dir.exec(src)))F.push(`${f}: Schreibzugriff "${m[0]}" auf eine geteilte Reihe`);
   const al=/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*?\.(?:chartHist|historyFull)\b(?!\s*\.(?:map|filter|slice|concat))[^;\n]*/g;
   while((m=al.exec(src))){const v=m[1];const rest=src.slice(m.index,m.index+4000);
     const w=new RegExp('\\b'+v.replace(/\$/g,'\\$')+'(\\[[^\\]]*\\])+\\s*(=(?!=)|\\+=|-=)|\\b'+v.replace(/\$/g,'\\$')+'\\.('+MUT+')\\(');
     const x=rest.match(w);if(x)F.push(`${f}: Schreibzugriff ueber Alias "${v}" ("${x[0]}") auf eine geteilte Reihe`);}
 }}
if(GPW){const ok=F.some(x=>/Alias "h"/.test(x));console.log(ok?'zeitfrei --gegenprobe-schreib: ok (Schreiben ueber Alias gemeldet)':'zeitfrei --gegenprobe-schreib: FEHLER');process.exit(ok?0:1);}
if(GPT){const ok=F.some(x=>/transitiv reiheLuecken -> tagMs liest/.test(x));console.log(ok?'zeitfrei --gegenprobe-tief: ok (Uhr in tagMs ueber reiheLuecken gemeldet)':'zeitfrei --gegenprobe-tief: FEHLER '+F.slice(0,2).join(' | '));process.exit(ok?0:1);}
if(GPMS){const ok=F.some(x=>/je Millisekunde/.test(x));console.log(ok?'zeitfrei --gegenprobe-ms: ok (fehlendes ms-Leeren gemeldet)':'zeitfrei --gegenprobe-ms: FEHLER');process.exit(ok?0:1);}
if(GP){const ok=F.some(x=>/reiheLuecken liest eine Uhr/.test(x));console.log(ok?'zeitfrei --gegenprobe: ok (Uhr in reiheLuecken gemeldet)':'zeitfrei --gegenprobe: FEHLER');process.exit(ok?0:1);}
if(F.length){console.log('zeitfrei: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
console.log(`zeitfrei: ok (${n-4} gemerkte Score-Rechnungen ohne Uhr; Block-Merker + Dashboard-Bias je Millisekunde, Awaiting mit frischer Uhr + Vorfilter mit Abstand; transitiv verfolgt; kein Schreibzugriff auf geteilte Reihen)`);
