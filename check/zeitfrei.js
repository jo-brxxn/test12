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
// Gegenprobe --gegenprobe: eine Uhr in reiheLuecken eingefuegt -> rot.
const fs=require('fs'),path=require('path');
const GP=process.argv.includes('--gegenprobe');
const R=path.join(__dirname,'..');
const PRUEF={'js/score.js':['reiheLuecken','indSurpriseScaleRoh','mktMovesFor','indMarketWeight','indCycleDaysCalc','indCycleIsGuessRoh'],
             'js/main.js':['adoptChartHist','chartHistJson','korbReihe']};
const UHR=/Date\.now\s*\(|new Date\(\s*\)|\btodayStr\s*\(|\bnowHM\s*\(|performance\.now\s*\(/;
function koerper(src,name){
  const m=new RegExp('function '+name+'\\s*\\(').exec(src);if(!m)return null;
  let i=src.indexOf('{',m.index),tiefe=0,j=i;
  for(;j<src.length;j++){const c=src[j];if(c==='{')tiefe++;else if(c==='}'){tiefe--;if(!tiefe)break;}}
  return src.slice(i,j+1).replace(/\/\/[^\n]*/g,'').replace(/\/\*[\s\S]*?\*\//g,'');
}
const F=[];let n=0;
for(const [f,namen] of Object.entries(PRUEF)){
  let src=fs.readFileSync(path.join(R,f),'utf8');
  if(GP&&f==='js/score.js')src=src.replace('function reiheLuecken(h){','function reiheLuecken(h){const _t=Date.now();');
  for(const nm of namen){const k=koerper(src,nm);n++;
    if(k==null){F.push(`${f}: Funktion ${nm} nicht gefunden (umbenannt? dann hier nachziehen)`);continue;}
    const u=k.match(UHR);if(u)F.push(`${f}: ${nm} liest eine Uhr ("${u[0]}") - ihr Merker waere dann nicht mehr fuer jeden Zeitpunkt exakt`);}
}
if(GP){const ok=F.some(x=>/reiheLuecken liest eine Uhr/.test(x));console.log(ok?'zeitfrei --gegenprobe: ok (Uhr in reiheLuecken gemeldet)':'zeitfrei --gegenprobe: FEHLER');process.exit(ok?0:1);}
if(F.length){console.log('zeitfrei: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
console.log(`zeitfrei: ok (${n} gemerkte Score-Rechnungen ohne Uhr)`);
