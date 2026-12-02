// ══ WAECHTER: KURSE NACH HANDELSSITZUNG, NICHT NACH UTC-DATUM (850) ══════════════════════════════
// Nutzer 2026-12-02 (GBP/CAD im Trade-Fenster gegen TradingView): "die beiden Charts zeigen das gleiche
// Asset, aber sie widersprechen sich ... schau, wo er noch steckt. Verhindert, dass es in der Zukunft
// passiert." GEMESSEN: Workflow legte Kurse unter dem UTC-Datum des Laufs ab; nach dem FX-Wechsel
// (17:00 New York) landete die naechste Sitzung unter dem alten Datum. GBP/CAD 01.12.: App 1,8636,
// TradingView 1,85776; nach Reparatur 1,85774. Median Schluss->Folgeeroeffnung GBP 0,166 % -> 0,000 %.
//   A) tools/sitzung.cjs: FX-Wechsel 17:00 NY (Winter + Sommer), Wochenende -> Freitag, Sonntagabend -> Montag,
//      US/EU/JP-Boersentag, Krypto UTC, Schluss der Vorsitzung = Eroeffnung (nicht ueber das Wochenende)
//   B) Workflow: Preise, Anleihen, Rohstoffe, Sentiment, Put/Call datieren ueber tools/sitzung.cjs, nicht ueber
//      new Date().toISOString().slice(0,10)
//   C) price_data.json, FX + Dollar-Index ab 13.09.: keine Sitzung unter zwei Werktagen (gleiche Eroeffnung),
//      Median |Eroeffnung(t) - Schluss(t-1)| < 0,03 % (vorher 0,1-0,23 %)
// node check/sitzungstag.js [--gegenprobe]  (Datenstand vor 850 aus git + alter Workflow-Text -> B/C rot)
const fs=require('fs'),path=require('path'),{execSync}=require('child_process');
const GP=process.argv.includes('--gegenprobe');
const R=p=>path.join(__dirname,'..',p);
const F=[];
// A
const S=require(R('tools/sitzung.cjs'));
const fall=(m,t,soll)=>{const ist=S.sitzungsTag(m,Date.parse(t));if(ist!==soll)F.push(`A ${m} ${t}: ${ist} statt ${soll}`);};
fall('fx','2026-12-02T21:30:00Z','2026-12-02');fall('fx','2026-12-02T22:30:00Z','2026-12-03');
fall('fx','2026-07-01T20:30:00Z','2026-07-01');fall('fx','2026-07-01T21:30:00Z','2026-07-02');   // Sommerzeit: Wechsel 21:00 UTC
fall('fx','2026-12-05T10:00:00Z','2026-12-04');fall('fx','2026-12-06T23:30:00Z','2026-12-07');
fall('us','2026-12-02T23:30:00Z','2026-12-02');fall('us','2026-12-03T03:00:00Z','2026-12-02');fall('us','2026-12-06T12:00:00Z','2026-12-04');
fall('eu','2026-12-02T23:30:00Z','2026-12-03');fall('jp','2026-12-02T16:00:00Z','2026-12-03');fall('krypto','2026-12-05T10:00:00Z','2026-12-05');
{const s=S.zeileSetzen([['2026-12-01',1.3069,1.3039,1.3092,1.3034]],'fx','2026-12-02',['2026-12-02',1.3029,1.30161,1.3030,1.3009]);
 if(s[0][1]!==1.30161)F.push('A: Schluss der Vorsitzung nicht auf die Eroeffnung gesetzt ('+s[0][1]+')');
 const m=S.zeileSetzen([['2026-12-04',1.30,1.29,1.31,1.28]],'fx','2026-12-07',['2026-12-07',1.31,1.305,1.32,1.30]);
 if(m[0][1]!==1.30)F.push('A: Freitagsschluss wurde ueber das Wochenende mit der Montagseroeffnung ueberschrieben');}
// B
let wf=fs.readFileSync(R('.github/workflows/update-ff-calendar.yml'),'utf8');
if(GP)wf=wf.replace(/require\("\.\/tools\/sitzung\.cjs"\)/g,'NIX');
const schritt=name=>{const i=wf.indexOf('- name: '+name);if(i<0)return null;const j=wf.indexOf('\n      - name:',i+10);return wf.slice(i,j<0?undefined:j);};
['Fetch asset/FX prices (TradingView)','Fetch government bond yields','Fetch commodity prices','Fetch market sentiment','Fetch per-asset put/call'].forEach(n=>{
  const t=schritt(n);if(!t){F.push('B: Schritt fehlt: '+n);return;}
  if(!/require\("\.\/tools\/sitzung\.cjs"\)/.test(t))F.push(`B: "${n}" datiert nicht ueber tools/sitzung.cjs`);
  if(/const today=new Date\(\)\.toISOString\(\)\.slice\(0,10\);/.test(t)&&/push\(\[today|e\[0\]!==today\)/.test(t)&&!/sitzungsTag\("us"\)/.test(t))F.push(`B: "${n}" schreibt Zeilen unter dem UTC-Datum`);
});
// C
let pd;
if(GP){try{pd=JSON.parse(execSync('git show 0218a77:price_data.json',{cwd:R('.'),maxBuffer:64e6}).toString());}catch(e){F.push('C: Gegenprobe-Stand nicht lesbar');}}
else pd=JSON.parse(fs.readFileSync(R('price_data.json'),'utf8'));
const wt=d=>new Date(d+'T12:00:00Z').getUTCDay();
if(pd)['USD','EUR','GBP','CHF','JPY','CAD','AUD','NZD'].forEach(id=>{
  const z=(pd[id]&&pd[id].series||[]).filter(r=>r.length>=5&&r[0]>='2026-09-14'&&wt(r[0])%6);
  const doppelt=[];for(let i=1;i<z.length;i++)if(Math.abs(z[i][2]-z[i-1][2])<1e-12)doppelt.push(z[i][0]);
  if(doppelt.length)F.push(`C ${id}: ${doppelt.length} Werktage mit der Eroeffnung des Vortags (Sitzung doppelt), z. B. ${doppelt.slice(-2).join(', ')}`);
  const g=[];for(let i=1;i<z.length;i++)if(wt(z[i][0])!==1)g.push(Math.abs(z[i][2]-z[i-1][1])/z[i-1][1]*100);
  g.sort((a,b)=>a-b);const med=g.length?g[Math.floor(g.length/2)]:0;
  if(med>=0.03)F.push(`C ${id}: Median |Eroeffnung - Vortagsschluss| ${med.toFixed(3)} % (>= 0,03 %)`);
});
if(GP){const ok=F.some(f=>/^B/.test(f))&&F.some(f=>/^C/.test(f));console.log(ok?`sitzungstag --gegenprobe: ok (alter Stand rot, ${F.length} Befunde)`:'sitzungstag --gegenprobe: FEHLER '+F.join(' | '));process.exit(ok?0:1);}
if(F.length){console.log('sitzungstag: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
console.log('sitzungstag: ok (Sitzungstage FX/US/EU/JP/Krypto inkl. Sommerzeit, 5 Workflow-Schritte, FX-Historie ohne doppelte Sitzungen, Schluss = Folgeeroeffnung)');
