// ── ZEILENFARBE = SCORE: ACTUAL-FARBE JEDER INDIKATOR-ZEILE STIMMT MIT IHREM SCORE-BIAS UEBEREIN ──────
//
// Nutzer 2026-12-04 (CAD GDP 0.5 % in Rot): "Rot ergibt kein Sinn ... schau ob irgendwo noch die bias Farbe
// falsch ist und guck ob das dann auch im Score falsch ist". Gemessen (Modell 47, 43 Assets, 656 Zeilen):
//   - Zinsdifferenz / Zinskurve: Farbe aus Actual gegen Vorwert, Score aus der eigenen Zinsregel
//     (CAD Yield Curve +0.38pp rot bei Score-Bias bullish) -> Farbe folgt jetzt ind.bias
//   - OIL, NATGAS, COPPER, PLATINUM, IRONORE, BTC, SOL, DAX, NIKKEI ohne Ableitungsregel: Makro-Zeilen
//     zaehlten einen eingefrorenen Bias aus den Startdaten (OIL GDP 4.3 % vs 3.5 % = -1.54) -> Regel 'same'
// Geprueft:
//   A  jede sichtbare Indikator-Zeile mit Actual auf jedem Asset: Farbe der Actual-Zelle (gut/schlecht/neutral)
//      = Score-Bias der Zeile (bull/sbull, bear/sbear, neu)
//   B  kein Nicht-FX-Asset mit verknuepfter Waehrung ohne Ableitungsregel (sonst friert der Bias wieder ein)
//   node check/zeilenfarbe.js [--gegenprobe]   (Zins-Zeilen wieder nach Actual gegen Vorwert gefaerbt
//   und OIL ohne Regel -> A und B rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 1000 } });
  if (GP) await p.route(/\/js\/main\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8')
      .replace('(r.bond||r.rohstoff||r.niveau||r.zinsdiff||r.kurve)?biasFarbe', '(r.bond||r.rohstoff||r.niveau)?biasFarbe')
      .replace("['OIL','NATGAS','COPPER'", "['NATGAS','COPPER'") }));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) {} });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); });
  // B
  (await p.evaluate(() => syms.filter(s => isNonFx(s.id) && macroCcyFor(s.id) && !Object.keys(effDeriveRules(s)).length).map(s => s.id)))
    .forEach(id => fail('B', `${id} hat keine Ableitungsregel - Makro-Zeilen zaehlen einen eingefrorenen Bias`));
  // A
  const ids = await p.evaluate(() => syms.map(s => s.id));
  let n = 0;
  for (const id of ids) {
    await p.evaluate(id => gotoSym(id), id); await p.waitForTimeout(350);
    const r = await p.evaluate(() => {
      const s = getSym(), out = []; let n = 0;
      const byId = {}; (s.rubrics || []).forEach(rb => (rb.indicators || []).forEach(i => { byId[i.id] = { i, rb }; }));
      document.querySelectorAll('tr.ind-row[data-indid]').forEach(tr => {
        if (!tr.offsetParent) return; const x = byId[tr.dataset.indid]; if (!x) return;
        const a = tr.querySelector('.ir-act'); const t = a && a.textContent.trim(); if (!t || t === '–') return; n++;
        const c = a.classList;
        const farbe = c.contains('act-good') || c.contains('bond-up') ? 'bull' : c.contains('act-bad') || c.contains('bond-down') ? 'bear' : 'neu';
        // 919: veraltete Zeile zaehlt 0 -> neutral (tr.ind-stale)
        const soll = tr.classList.contains('ind-stale') ? 'neu' : x.i.bias === 'sbull' ? 'bull' : x.i.bias === 'sbear' ? 'bear' : (x.i.bias || 'neu');
        if (farbe !== soll) out.push(`${s.id} | ${x.rb.name} | ${x.i.name} ${t}: Farbe ${farbe}, Score ${x.i.bias}`);
      });
      return { n, out };
    });
    n += r.n; r.out.forEach(x => fail('A', x));
  }
  if (n < 300) fail('A', `nur ${n} Zeilen geprueft - Pruefweg veraltet?`);
  perr.slice(0, 3).forEach(e => fail('JS', e.slice(0, 160)));
  await b.close();
  if (GP) {
    const ok = F.some(f => /^A: .*Yield Curve/.test(f)) && F.some(f => /^B: OIL/.test(f));
    console.log(ok ? 'zeilenfarbe --gegenprobe: ok (Zins-Zeilen nach Vorwert gefaerbt -> A rot, OIL ohne Regel -> B rot)' : 'zeilenfarbe --gegenprobe: FEHLT\n' + F.slice(0, 20).join('\n'));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`zeilenfarbe: ROT (${F.length})\n` + F.slice(0, 40).join('\n')); process.exit(1); }
  console.log(`zeilenfarbe: ok (${ids.length} Assets, ${n} Zeilen: Actual-Farbe = Score-Bias, jedes verknuepfte Nicht-FX-Asset mit Regel)`);
})();
