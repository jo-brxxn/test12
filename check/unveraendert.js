const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: GETEILTE REIHEN WERDEN NIE VERAENDERT ══════════════════════════
// Pruefdurchgang 2026-11-29. Die Score-Merker aus 834 setzen voraus, dass eine
// geteilte chartHist-Reihe und ihre Quelle f.historyFull nach dem Bau NIE an Ort
// und Stelle geaendert werden (sonst aenderte ein Schreibzugriff still die Reihe
// ALLER Assets, die sie teilen). Die App friert beide ein (Object.freeze) - ein
// Schreibversuch wirft dann, kann aber von einem try/catch der App verschluckt werden.
// Deshalb hier mit window.__frierProtokoll: jede Reihe steckt in einer Huelle, die
// JEDEN Schreibversuch mitschreibt. Danach wird die App breit bedient: alle Seiten,
// jedes Asset, Charts/Zeitraeume/Hover, Cloud-Abgleich-Wege, Undo.
// Geprueft: 0 Schreibversuche, 0 Seitenfehler; Reihen sind eingefroren (ohne Protokoll).
// Gegenprobe --gegenprobe: ein Schreibzugriff auf eine geteilte Reihe -> rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
(async()=>{
  const b=await chromium.launch();const F=[];
  // A) ohne Protokoll: eingefroren
  {const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();
   await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
   await p.goto('http://127.0.0.1:'+PORT+'/index.html');const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
   const r=await p.evaluate(()=>{let n=0,fr=0;syms.forEach(s=>(s.rubrics||[]).forEach(r=>(r.indicators||[]).forEach(i=>{if(Array.isArray(i.chartHist)&&i.chartHist.length){n++;if(Object.isFrozen(i.chartHist)&&i.chartHist.every(x=>Object.isFrozen(x)))fr++;}})));return{n,fr};});
   if(r.fr!==r.n)F.push(`A: ${r.n-r.fr} von ${r.n} Reihen nicht eingefroren`);await ctx.close();}
  // B) mit Protokoll breit bedienen
  const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});const p=await ctx.newPage();const E=[];
  p.on('pageerror',e=>E.push(e.message));p.on('dialog',d=>d.dismiss().catch(()=>{}));
  await p.addInitScript(()=>{window.__frierProtokoll=true;try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
  await p.addStyleTag({content:':root{--enter-dur:0s}'});
  const tabs=['dash','cur','cal','cot','news','journal','watch','trends','sent','data','seas','pairs','notes','gameplan','carry','charts','chk','reports','econ','mx','rate','regime'];
  for(const t of tabs){await p.evaluate(t=>{try{showTab(t);}catch(e){}},t);await p.waitForTimeout(250);}
  const ids=await p.evaluate(()=>syms.map(s=>s.id));
  for(const id of ids){await p.evaluate(id=>{try{gotoSym(id);}catch(e){}},id);await p.waitForTimeout(120);
    // Bedienelemente der Asset-Seite, die Reihen lesen: Zeitraeume, Chart-Schalter, Hover
    await p.evaluate(()=>{document.querySelectorAll('#detail [onclick*="Range"],#detail [onclick*="range"],#detail [onclick*="Zeit"],#detail .perf-win,#detail [onclick*="Chart"]').forEach((e,i)=>{if(i<25)try{e.click();}catch(x){}});
      document.querySelectorAll('#detail svg').forEach((s,i)=>{if(i<12){const r=s.getBoundingClientRect();s.dispatchEvent(new MouseEvent('mousemove',{clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true}));}});});}
  // Wege ueber Speichern/Abgleich/Undo/Feeds
  await p.evaluate(()=>{const z=[()=>flushAndSave(),()=>{applySnap(JSON.parse(snap()));},()=>adoptExternalState(),()=>reapplyLiveFeeds&&reapplyLiveFeeds(),()=>applyIndDataFeed(),()=>recomputeAuto(),()=>renderDash(),()=>{if(window.undoSchritt)undoSchritt(-1);}];z.forEach(f=>{try{f();}catch(e){}});});
  await p.waitForTimeout(1500);
  if(GP)await p.evaluate(()=>{const s=syms.find(x=>(x.rubrics||[]).some(r=>(r.indicators||[]).some(i=>Array.isArray(i.chartHist)&&i.chartHist.length)));const i=s.rubrics.flatMap(r=>r.indicators||[]).find(i=>Array.isArray(i.chartHist)&&i.chartHist.length);try{i.chartHist[0][1]=999;}catch(e){}});
  const v=await p.evaluate(()=>window.__frierVersuche||[]);
  await b.close();
  if(v.length)F.push(`B: ${v.length} Schreibversuch(e) auf geteilte Reihen:\n    `+[...new Set(v)].slice(0,6).join('\n    '));
  if(E.length)F.push('Seitenfehler: '+[...new Set(E)].slice(0,4).join(' | '));
  if(GP){const ok=F.some(x=>/^B:/.test(x));console.log(ok?'unveraendert --gegenprobe: ok (Schreibversuch gemeldet)':'unveraendert --gegenprobe: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(F.length){console.log('unveraendert: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
  console.log(`unveraendert: ok (alle Reihen eingefroren; ${tabs.length} Seiten, ${ids.length} Assets mit Zeitraeumen/Charts/Hover, Speichern/Abgleich/Undo/Feeds: 0 Schreibversuche)`);
})().catch(e=>{console.log('unveraendert: FEHLER '+e.message);process.exit(1);});
