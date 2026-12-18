const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: STARTRECHNUNG OHNE DOPPELTE SCORE-ARBEIT, WERTE BITGENAU ═════
// Pruefdurchgang 2026-11-28 (Nutzer: "beseitige auch diesen Performance Fehler,
// aber so, dass es nicht zu Kosten des Scores passiert. Zu keinem Zeitpunkt").
// GEMESSEN vorher (CPU 4x): Start 5.785 ms Long Tasks (Median), indScore 81.691x.
// Ursachen: 774 chartHist-Reihen mit nur 125 Inhalten (gespiegelte Makro-Zeilen)
// liefen je Kopie kalt durch alle Merker; recordScoreHist/Journal/Paare rechneten
// jeden Indikator 3-4x; dashBiasDaten rechnete im Sortier-Vergleich.
// Nachher: 4.816 ms, Score-Kette 37.347x.
// Geprueft:
//   A) Teilen ist unsichtbar: alle Indikator-Teile, Karten-, Asset-, Paar-Scores
//      und Awaiting-Termine sind gleich, wenn jede Zeile ihre EIGENE Reihe bekommt
//      (Kopien, alle Merker kalt) - und gleich innerhalb von mitScoreMerker.
//   B) awaitingIndicators (vorgefilterte Termine) = indAwaitingEvent je Zeile ohne Vorfilter
//   C) gleiche Reihen-Inhalte = ein Array (Zahl der Arrays = Zahl der Inhalte)
//   D) Score-Kette beim Start hoechstens 50.000x (vorher 81.691)
//   E) ECHTE Uhr, zweite Seite: 100 Runden ueber ~15 s - gerundete Scores (Indikator,
//      Karte, Asset, Vergleich, Paar) + Awaiting mit Merker = ohne Merker = kalte Kopien.
//   F) 80 ZUFAELLIGE Zeitpunkte (Nov 2026 - Jan 2027, feste Saat): alle Score-Teile neuer Weg =
//      alter Weg (kein Merker, kalte Kopien), Awaiting je Indikator mit = ohne Vorfilter (dasselbe Objekt).
// Gegenprobe --gegenprobe: window.__gpOhneTeilen (alter Weg) -> C und D rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
// 938: Grenze JE ASSET statt fest - 50.000 galt fuer 43 Assets (1163 je Asset); mit 11 neuen Aktien (936/938) stieg die
// Kette linear auf 50.546 bei 54 Assets (= 936 je Asset, also sparsamer als vorher). Gemessen wird weiter die Summe.
const MAX_JE_ASSET=1163;let MAX_RECHNUNG=50000;
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  const p=await ctx.newPage();const F=[],E=[];p.on('pageerror',e=>E.push(e.message));
  // Feste Uhr: die Score-Teile altern mit Date.now (Decay in Tagesbruchteilen) - zwei
  // Messungen mit echter Uhr unterscheiden sich schon durch die verstrichene Zeit.
  if(!process.argv.includes('--echte-uhr'))await p.clock.setFixedTime(Date.now());
  await p.addInitScript(gp=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}if(gp)window.__gpOhneTeilen=true;},GP);
  const c=await ctx.newCDPSession(p);await c.send('Profiler.enable');await c.send('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);await p.waitForTimeout(3000);
  const {result}=await c.send('Profiler.takePreciseCoverage');await c.send('Profiler.stopPreciseCoverage');
  MAX_RECHNUNG=MAX_JE_ASSET*await p.evaluate(()=>syms.length);
  let rechn=0;for(const s of result)if(/\/js\/score\.js/.test(s.url))for(const f of s.functions)if(f.functionName==='indScorePartsRechnen')rechn+=f.ranges[0].count;
  const r=await p.evaluate(async()=>{
    const SC=await import('/js/score.js');
    const FXL=['USD','EUR','GBP','JPY','CHF','AUD','CAD','NZD'];
    const fp=()=>JSON.stringify({
      i:syms.map(s=>(s.rubrics||[]).map(r=>(r.indicators||[]).map(i=>{const q=SC.indScoreParts(i,r);const q2=SC.indScoreParts(i,r,s.id);return[SC.indScore(i,r),q.total,q.w,q.base,q.norm,!!q.stale,q2.total];}))),
      s:syms.map(s=>[SC.symScore(s),SC.symScoreCmp(s)]),
      p:(pairs||[]).map(x=>SC.pairScore(x.name)),
      a:SC.awaitingIndicators()});
    const arrs=new Set(),inh=new Set();
    syms.forEach(s=>(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{if(Array.isArray(i.chartHist)&&i.chartHist.length){arrs.add(i.chartHist);inh.add(JSON.stringify(i.chartHist));}})));
    const geteilt=fp();
    const imMerker=SC.mitScoreMerker(fp);
    // B: Vorfilter gegen den Weg ohne Vorfilter
    const ohneVor=[];syms.forEach(s=>{if(!FXL.includes(s.id))return;(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{const e=SC.indAwaitingEvent(s.id,i);if(e)ohneVor.push(s.id+'|'+i.name+'|'+e.name+'|'+e.date);}));});
    const mitVor=SC.awaitingIndicators().map(x=>x.sym+'|'+x.event+'|'+x.date).sort();
    const ohneVorKurz=ohneVor.map(x=>{const t=x.split('|');return t[0]+'|'+t[2]+'|'+t[3];}).sort();
    // A: jede Zeile eigene Kopie, alle Merker kalt
    syms.forEach(s=>(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{if(Array.isArray(i.chartHist))i.chartHist=i.chartHist.map(x=>x.slice());})));
    SC.invalidateNormCache();
    const kalt=fp();
    return{gleichKalt:geteilt===kalt,gleichMerker:geteilt===imMerker,awGleich:JSON.stringify(mitVor)===JSON.stringify(ohneVorKurz),nAw:mitVor.length,arrs:arrs.size,inh:inh.size,len:geteilt.length};
  });
  // E) echte Uhr
  const p2=await ctx.newPage();
  await p2.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p2.goto('http://127.0.0.1:'+PORT+'/index.html');await wartenBisDatenDa(p2);
  const e2=await p2.evaluate(async N=>{const SC=await import('/js/score.js');
    const fp=()=>JSON.stringify([syms.map(s=>(s.rubrics||[]).map(r=>[SC.rubScore(r),(r.indicators||[]).map(i=>SC.indScore(i,r))])),syms.map(s=>[SC.symScore(s),SC.symScoreCmp(s)]),(pairs||[]).map(x=>SC.pairScore(x.name)),SC.awaitingIndicators().map(a=>a.sym+a.event+a.date)]);
    let diff=0;for(let k=0;k<N;k++){
      const a=SC.mitScoreMerker(fp);window.__gpOhneTeilen=true;const b2=SC.mitScoreMerker(fp);window.__gpOhneTeilen=false;if(a!==b2)diff++;
      if(k%25===0){const alt=new Map();syms.forEach(s=>(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{if(Array.isArray(i.chartHist)){alt.set(i,i.chartHist);i.chartHist=i.chartHist.map(x=>x.slice());}})));SC.invalidateNormCache();
        if(fp()!==a)diff++;alt.forEach((v,i)=>{i.chartHist=v;});SC.invalidateNormCache();}
      await new Promise(r=>setTimeout(r,150));}
    return diff;},100);
  // F) zufaellige Zeitpunkte
  const p3=await ctx.newPage();await p3.clock.setFixedTime(Date.parse('2026-11-29T12:00:00'));
  await p3.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p3.goto('http://127.0.0.1:'+PORT+'/index.html');await wartenBisDatenDa(p3);
  let fDiff=0;const fBsp=[];let saat=987654;const rnd=()=>{saat=(saat*1103515245+12345)%2147483648;return saat/2147483648;};
  const T0=Date.parse('2026-11-20T00:00:00'),T1=Date.parse('2027-01-31T23:59:59');
  for(let k=0;k<80;k++){const T=Math.floor(T0+(T1-T0)*rnd());await p3.clock.setFixedTime(T);
    const ok=await p3.evaluate(async()=>{const SC=await import('/js/score.js');const FXL=['USD','EUR','GBP','JPY','CHF','AUD','CAD','NZD'];
      const w=()=>JSON.stringify([syms.map(s=>(s.rubrics||[]).map(r=>(r.indicators||[]).map(i=>{const q=SC.indScoreParts(i,r),q2=SC.indScoreParts(i,r,s.id);return[q.total,q.w,q.base,q.norm,!!q.stale,q2.total];}))),syms.map(s=>[SC.symScore(s),SC.symScoreCmp(s)]),(pairs||[]).map(x=>SC.pairScore(x.name))]);
      const neu=SC.mitScoreMerker(w);window.__gpOhneTeilen=true;
      const alt=new Map();syms.forEach(s=>(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{if(Array.isArray(i.chartHist)){alt.set(i,i.chartHist);i.chartHist=i.chartHist.map(x=>x.slice());}})));SC.invalidateNormCache();
      const ref=w();alt.forEach((v,i)=>{i.chartHist=v;});SC.invalidateNormCache();window.__gpOhneTeilen=false;
      const K=SC.awaitingKandidaten();let aw=true;syms.forEach(s=>{if(!FXL.includes(s.id))return;(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{if(SC.indAwaitingEvent(s.id,i,K)!==SC.indAwaitingEvent(s.id,i))aw=false;}));});
      return neu===ref&&aw;});
    if(!ok){fDiff++;if(fBsp.length<3)fBsp.push(new Date(T).toISOString());}}
  await b.close();
  if(fDiff)F.push(`F: an ${fDiff} von 80 zufaelligen Zeitpunkten weichen Scores/Awaiting ab (${fBsp.join(', ')})`);
  if(e2)F.push(`E: mit echter Uhr ${e2} Runde(n), in denen gerundete Scores/Awaiting je nach Weg abweichen`);
  if(!r.gleichKalt)F.push('A: Scores mit geteilten Reihen weichen von eigenen Kopien (kalte Merker) ab');
  if(!r.gleichMerker)F.push('A: Scores innerhalb von mitScoreMerker weichen ab');
  if(!r.awGleich)F.push('B: awaitingIndicators (Vorfilter) weicht von indAwaitingEvent ohne Vorfilter ab');
  if(r.arrs!==r.inh)F.push(`C: ${r.arrs} chartHist-Arrays fuer ${r.inh} Inhalte - gleiche Reihen werden nicht geteilt`);
  if(rechn>MAX_RECHNUNG)F.push(`D: Score-Kette beim Start ${rechn}x (Grenze ${MAX_RECHNUNG}, vorher 81.691)`);
  if(E.length)F.push('Seitenfehler: '+E.slice(0,3).join(' | '));
  if(process.argv.includes('--zeigen'))console.log(JSON.stringify(r),F);
  if(GP){const ok=F.some(x=>/^C:/.test(x))&&F.some(x=>/^D:/.test(x));console.log(ok?`startrechnung --gegenprobe: ok (C+D gemeldet: ${r.arrs} Arrays, ${rechn}x)`:'startrechnung --gegenprobe: FEHLER - nicht gemeldet ('+F.join(' / ')+')');process.exit(ok?0:1);}
  if(F.length){console.log('startrechnung: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
  console.log(`startrechnung: ok (Score-Kette beim Start ${rechn}x, ${r.arrs} Reihen = ${r.inh} Inhalte, Werte geteilt = kalt = im Merker, ${r.nAw} Awaiting-Termine gleich, echte Uhr 100 Runden gleich, 80 zufaellige Zeitpunkte gleich)`);
})().catch(e=>{console.log('startrechnung: FEHLER '+e.message);process.exit(1);});
