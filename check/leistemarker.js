// ══ WAECHTER: GLEITENDE LEISTEN-MARKIERUNG (seit 2026-12-11, VERSION-CHECK-890/899) ═════════════════════
// Nutzer 2026-12-11: "das 4 Eck ... soll jetzt animiert sein wenn man die Kategorie wechselt" + "nur wenn man von
// Dashboard weg oder dahin wechselt dann springt das mehr da hakt es" (gemessen: Bewegung erst nach 330-430 ms,
// weil der Seitenaufbau im selben Schritt lief).
//  A) es gibt genau einen Marker, er liegt nach dem Wechsel deckungsgleich auf dem aktiven Eintrag
//  B) CPU 4x gedrosselt: Klick auf Dashboard/Calendar -> Marker hat sich nach <= 120 ms schon bewegt
//     (Bewegung startet VOR dem Seitenaufbau)
// --gegenprobe: onTabClick ruft selectTab synchron (alter Ablauf) -> B rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe');
(async () => {
  const F = []; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/js\/main\.js/, async r => { const res = await r.fetch(); const t = (await res.text()).replace("requestAnimationFrame(()=>setTimeout(()=>{if(los!==_tabKlickT)return;selectTab(id);", "(f=>f())(()=>((()=>{if(los!==_tabKlickT)return;selectTab(id);"); r.fulfill({ response: res, body: t.replace("if(expandedStack){expandedStack=null;syncNavExpanded();}},0));}", "if(expandedStack){expandedStack=null;syncNavExpanded();}})()));}") }); });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); });
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const [von, nach] of [['journal', 'dash'], ['dash', 'cal'], ['cal', 'dash']]) {
    await p.evaluate(v => showTab(v), von); await p.waitForTimeout(1500);
    const r = await p.evaluate(z => new Promise(res => { const m = () => document.querySelector('#navSidebar>.np-marker');
      // Startzeit der Uebergangs-Animation gegen die Klickzeit (Dokument-Zeitachse): sie zeigt, wann die Bewegung
      // auf dem Compositor beginnt - die Position auf dem Hauptthread ist waehrend des Aufbaus eingefroren.
      const tk = document.timeline.currentTime; let st = null;
      const f = () => { const an = (m().getAnimations ? m().getAnimations() : []).find(a => a.transitionProperty === 'transform');
        if (st === null && an && an.startTime !== null) st = Math.round(an.startTime - tk);
        if (document.timeline.currentTime - tk < 1400) requestAnimationFrame(f); else {
        const a = document.querySelector('#navSidebar>.np.on,#navSidebar>.np.np-stack.has-active'), q = a.getBoundingClientRect(), r2 = m().getBoundingClientRect();
        res({ bew: st, deck: Math.abs(q.top - r2.top) < 1.5 && Math.abs(q.height - r2.height) < 1.5, n: document.querySelectorAll('#navSidebar>.np-marker').length }); } };
      document.querySelector(`#navSidebar>.np[data-tab="${z}"]`).click(); requestAnimationFrame(f); }), nach);
    if (r.n !== 1) F.push(`A ${von}->${nach}: ${r.n} Marker`);
    if (!r.deck) F.push(`A ${von}->${nach}: Marker liegt nicht auf dem aktiven Eintrag`);
    if (r.bew === null || r.bew > 120) F.push(`B ${von}->${nach}: Animation startet erst ${r.bew} ms nach dem Klick (soll <= 120)`);
  }
  err.forEach(e => F.push('JS-Fehler: ' + e)); await b.close();
  if (GP) { const ok = F.some(f => /^B /.test(f)); console.log(ok ? 'leistemarker --gegenprobe: ok (synchroner Aufbau -> B rot)' : 'leistemarker --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('leistemarker: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('leistemarker: ok (ein Marker, deckungsgleich, Bewegung vor dem Seitenaufbau - Dashboard/Calendar, CPU 4x)');
})().catch(e => { console.log('leistemarker: Abbruch ' + e.message); process.exit(1); });
