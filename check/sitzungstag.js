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
//   854 (Nutzer 2026-12-05 "Korrigiere auch alle Fehler ... bei den nicht korrigierten Kursdaten ... richtiger
//   Tag"): A+) Boersen-Regel {boerse:true}: vor Handelsbeginn = Vortag, SGX-Abend = Folgetag, CME-Feiertag
//   -> Freitag, derselbe Balken unter neuem Datum aktualisiert die vorige Zeile; B+) Preise + Anleihen mit
//   {boerse:true}; D) ALLE OHLC-Reihen (Preise + GBP/CHF/NZD-Anleihen): keine Kopie eines Balkens unter
//   zwei Werktagen, keine Zeile an Boersenfeiertagen (US 26.11., Japan 23.11., CME 26.11.), durchgehende
//   Maerkte (fx/cme/krypto) ab 20.11. (alle Reihen im Workflow; davor Yahoo-Nachlade-Zeilen eigener Art)
//   Median |Eroeffnung - Vortagsschluss| < 0,03 %.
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
// A+ (854)
const fallB=(m,t,soll)=>{const ist=S.sitzungsTag(m,Date.parse(t),{boerse:true});if(ist!==soll)F.push(`A+ ${m} ${t} (boerse): ${ist} statt ${soll}`);};
fallB('us','2026-12-03T14:10:00Z','2026-12-02');fallB('us','2026-12-03T15:00:00Z','2026-12-03');fallB('us','2026-11-30T05:00:00Z','2026-11-27');
fallB('eu','2026-12-02T04:38:00Z','2026-12-01');fallB('eu','2026-12-02T11:36:00Z','2026-12-02');
fallB('jp','2026-12-02T16:00:00Z','2026-12-02');fallB('jp','2026-12-03T01:00:00Z','2026-12-03');
fallB('sg','2026-11-26T12:34:00Z','2026-11-26');fallB('sg','2026-11-24T14:39:00Z','2026-11-25');fallB('sg','2026-11-27T15:24:00Z','2026-11-30');
fallB('cme','2026-11-25T23:30:00Z','2026-11-27');fallB('cme','2026-11-24T23:30:00Z','2026-11-25');fallB('fx','2026-11-25T23:30:00Z','2026-11-26');
{const n=S.zeileSetzen([['2026-11-20',56436.65,58551.56,58707.48,56436.65]],'jp','2026-11-23',['2026-11-23',56436.65,58551.56,58707.48,56436.65]);
 if(n.length!==1||n[0][0]!=='2026-11-20')F.push('A+: Feiertags-Kopie (NIKKEI 23.11.) als eigene Sitzung abgelegt');
 const o=S.zeileSetzen([['2026-11-10',86.39,86.43,86.93,83.88]],'cme','2026-11-11',['2026-11-11',86.35,86.43,86.45,86.22]);
 if(o.length!==2)F.push('A+: echte Folgesitzung mit zufaellig gleicher Eroeffnung (OIL 11.11.) verschluckt');
 // 2026-12-26: gespeicherte OHL sind auf 7 Stellen gerundet, der Scanner nicht (NAS 25.12.); SGX: vollstaendige Kopie (IRONORE 28.12.)
 const r=S.zeileSetzen([['2026-12-24',28003.5117,27945.75,28118.45,27938.34]],'us','2026-12-25',['2026-12-25',28003.5117,27945.7534,28118.4467,27938.3441]);
 if(r.length!==1||r[0][0]!=='2026-12-24')F.push('A+: Feiertags-Kopie mit ungerundeten Scanner-Werten (NAS 25.12.) als eigene Sitzung abgelegt');
 const e=S.zeileSetzen([['2026-12-25',88.1,88.25,88.3,88.05]],'sg','2026-12-28',['2026-12-28',88.1,88.25,88.3,88.05]);
 if(e.length!==1||e[0][0]!=='2026-12-25')F.push('A+: SGX-Kopie (IRONORE 28.12.) als eigene Sitzung abgelegt');
 const g=S.zeileSetzen([['2026-12-23',88.4,88.25,88.5,88.05]],'sg','2026-12-24',['2026-12-24',88.3,88.25,88.35,88.2]);
 if(g.length!==2)F.push('A+: echte SGX-Folgesitzung mit gleicher Eroeffnung verschluckt');}
// B
let wf=fs.readFileSync(R('.github/workflows/update-ff-calendar.yml'),'utf8');
if(GP)wf=wf.replace(/require\("\.\/tools\/sitzung\.cjs"\)/g,'NIX');
const schritt=name=>{const i=wf.indexOf('- name: '+name);if(i<0)return null;const j=wf.indexOf('\n      - name:',i+10);return wf.slice(i,j<0?undefined:j);};
['Fetch asset/FX prices (TradingView)','Fetch government bond yields','Fetch commodity prices','Fetch market sentiment','Fetch per-asset put/call'].forEach(n=>{
  const t=schritt(n);if(!t){F.push('B: Schritt fehlt: '+n);return;}
  if(!/require\("\.\/tools\/sitzung\.cjs"\)/.test(t))F.push(`B: "${n}" datiert nicht ueber tools/sitzung.cjs`);
  if((n==='Fetch asset/FX prices (TradingView)'||n==='Fetch government bond yields')&&!/sitzungsTag\(markt,null,\{boerse:true\}\)/.test(t))F.push(`B+: "${n}" datiert ohne Boersen-Regel (vor Handelsbeginn = Vortag)`);
  if(/const today=new Date\(\)\.toISOString\(\)\.slice\(0,10\);/.test(t)&&/push\(\[today|e\[0\]!==today\)/.test(t)&&!/sitzungsTag\("us"\)/.test(t))F.push(`B: "${n}" schreibt Zeilen unter dem UTC-Datum`);
});
// E (857): Push-Konflikt im Workflow - eine Nicht-Workflow-Aenderung auf main (Reparatur) gewinnt; sonst
// schreibt ein vor der Reparatur gestarteter Lauf seine alte Fassung zurueck (GEMESSEN 05.12. 23:46, 93f947c1)
{const wfE=GP?wf.replace('git checkout --ours -- "$f"','git checkout --theirs -- "$f"'):wf;
 if(!/letzte=\$\(git log -1 --format=%s origin\/main -- "\$f"/.test(wfE)||!/git checkout --ours -- "\$f"/.test(wfE))F.push('E: Push-Konflikt ueberschreibt Reparaturen auf main mit der alten Fassung des Laufs');}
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
// D (854)
let bd=null;
if(GP){try{bd=JSON.parse(execSync('git show 0218a77:bond_data.json',{cwd:R('.'),maxBuffer:64e6}).toString());}catch(e){}}
else bd=JSON.parse(fs.readFileSync(R('bond_data.json'),'utf8'));
const FEIER={us:['2026-11-26','2026-12-25'],jp:['2026-11-23','2026-11-03'],cme:['2026-11-26','2026-12-25'],nz:['2026-10-26']};
const pruefD=(name,series,markt)=>{
  const z=(series||[]).filter(r=>r.length>=5&&r[0]>='2026-09-14'&&+r[3]>+r[4]);
  const kopie=[];for(let i=1;i<z.length;i++)if([2,3,4].every(j=>Math.abs(+z[i][j]-+z[i-1][j])<1e-12))kopie.push(z[i][0]);
  if(kopie.length)F.push(`D ${name}: ${kopie.length} Balken als Kopie unter einem weiteren Werktag, z. B. ${kopie.slice(-2).join(', ')}`);
  const fei=(FEIER[markt]||[]).filter(d=>z.some(r=>r[0]===d));
  if(fei.length)F.push(`D ${name}: Zeile an Boersenfeiertag ${fei.join(', ')}`);
  if(markt==='fx'||markt==='cme'||markt==='krypto'){const g=[];for(let i=1;i<z.length;i++)if(z[i-1][0]>='2026-11-20'&&(markt==='krypto'||wt(z[i][0])!==1))g.push(Math.abs(+z[i][2]-+z[i-1][1])/+z[i-1][1]*100);
    g.sort((a,b)=>a-b);const med=g.length?g[Math.floor(g.length/2)]:0;if(med>=0.03)F.push(`D ${name}: Median |Eroeffnung - Vortagsschluss| ${med.toFixed(3)} % (>= 0,03 %)`);}
};
if(pd)Object.keys(pd).forEach(id=>{if(pd[id]&&Array.isArray(pd[id].series))pruefD(id,pd[id].series,S.preisMarkt(id));});
if(bd)['GBP','CHF','NZD'].forEach(c=>['10Y Bond Yield','2Y Bond Yield'].forEach(n=>pruefD(c+' '+n,bd[c]&&bd[c][n]&&bd[c][n].series,S.ANLEIHE_MARKT[c])));
// F (866, Nutzer 2026-12-06 "zwischen den Kerzen weisse Luecken ... Freitagskerze direkt neben die Montagskerze"):
// FX-Reihen ohne Wochenend-Zeile, kein fehlender Freitag in den britischen Sommern 2024/2025 (Yahoo-Muster:
// Montag unter Sonntag, Freitag fehlt), Yahoo-Backfill datiert FX ueber tools/sitzung.cjs.
// --gegenprobe-f: committeter Stand vor der Reparatur (git HEAD~ der Reparatur) + alter Backfill-Text -> F rot.
const GPF=process.argv.includes('--gegenprobe-f');
{
  let pf=pd,wfF=wf;
  if(GPF){try{pf=JSON.parse(execSync('git show 74cae61:price_data.json',{cwd:R('.'),maxBuffer:64e6}).toString());}catch(e){F.push('F: Gegenprobe-Stand nicht lesbar');}
    wfF=wf.replace('const d=FXID?SITZ.sitzungsTag("fx",ts[i]*1000):new Date(ts[i]*1000).toISOString().slice(0,10);','const d=new Date(ts[i]*1000).toISOString().slice(0,10);');}
  if(!/const d=FXID\?SITZ\.sitzungsTag\("fx",ts\[i\]\*1000\)/.test(wfF))F.push('F: Yahoo-Backfill datiert FX nach UTC (im britischen Sommer Montag unter Sonntag, Freitag fehlt)');
  if(pf)['EUR','GBP','CHF','JPY','CAD','AUD','NZD'].forEach(id=>{
    const da=new Set((pf[id]&&pf[id].series||[]).map(r=>String(r[0]).slice(0,10)));
    const we=[...da].filter(d=>wt(d)%6===0);
    if(we.length)F.push(`F ${id}: ${we.length} Wochenend-Zeilen (z. B. ${we.slice(-2).join(', ')})`);
    const fr=[];for(let t=Date.parse('2024-04-01');t<=Date.parse('2025-10-24');t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(wt(d)===5&&!da.has(d)&&new Date(t).getUTCMonth()>=3&&new Date(t).getUTCMonth()<=8&&!['2025-04-18','2024-03-29'].includes(d))fr.push(d);}
    if(fr.length)F.push(`F ${id}: ${fr.length} fehlende Freitage Apr-Sep 2024/2025 (z. B. ${fr.slice(0,2).join(', ')})`);
  });
  if(GPF){const ok=F.some(f=>/^F .*Wochenend/.test(f))&&F.some(f=>/^F .*Freitage/.test(f))&&F.some(f=>/^F: Yahoo/.test(f));console.log(ok?`sitzungstag --gegenprobe-f: ok (alter Stand rot, ${F.length} Befunde)`:'sitzungstag --gegenprobe-f: FEHLER '+F.join(' | '));process.exit(ok?0:1);}
}
if(GP){const ok=F.some(f=>/^B/.test(f))&&F.some(f=>/^C/.test(f))&&F.some(f=>/^E/.test(f));console.log(ok?`sitzungstag --gegenprobe: ok (alter Stand rot, ${F.length} Befunde)`:'sitzungstag --gegenprobe: FEHLER '+F.join(' | '));process.exit(ok?0:1);}
if(F.length){console.log('sitzungstag: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
console.log('sitzungstag: ok (Sitzungstage FX/US/EU/JP/Krypto inkl. Sommerzeit, Boersen-Regel vor Handelsbeginn/SGX/CME, 5 Workflow-Schritte, alle OHLC-Reihen ohne Kopien und Feiertagszeilen, Schluss = Folgeeroeffnung; FX ohne Wochenend-Zeilen, Sommer-Freitage da, Yahoo-Backfill nach Sitzung)');
