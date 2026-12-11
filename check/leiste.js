// ── BEDIENLEISTE ABGEGRENZT (893) ────────────────────────────────────────
// Nutzer 2026-12-11 (Foto Chart-Fenster): "Mach die Leiste abgegrenzt mehr deutlich ... das ist so eine
// Bedienungsleiste ... Da steht kein Inhalt drin. Die muss irgendwie gekennzeichnet sein" - Wahl Variante 1
// "weil man da die Unterteilung durch den anderen Hintergrund gut erkennt".
// Geprueft (1180 px, hell + Midnight; 390 px Midnight):
//   A) jede sichtbare Werkzeugleiste ueber einem Chart (.chart-leiste aus chartLeisteHtml) auf USD, Trends, Data
//      hat einen EIGENEN Grund (anders als der Grund darunter) und eine Trennlinie unten;
//   B) Chart-Fenster (Open chart): Kopf .gc-hd mit eigenem Grund + Linie, randlos ueber die volle Fensterbreite
//      (links/rechts buendig mit dem Fenster, oben an der Kante).
//   node check/leiste.js [--gegenprobe]   (Leisten-Regel per CSS aufgehoben -> muss rot werden)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const GP = process.argv.includes('--gegenprobe');
const F = [];
const MESS = sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && e.getBoundingClientRect().width > 60).map(e => {
  // tatsaechlich sichtbarer Grund: eigene Farbe ueber dem Grund der Vorfahren gemischt
  // ⚠ color-mix liefert "color(srgb 0.93 0.95 0.98 / 0.09)" (Kanaele 0-1), rgb() 0-255
  const farbe = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const k = /^color\(/.test(c) ? 255 : 1; return { r: +m[0] * k, g: +m[1] * k, b: +m[2] * k, a: m[3] === undefined ? 1 : +m[3] }; };
  const unten = x => { let p = x.parentElement; while (p) { const f = farbe(getComputedStyle(p).backgroundColor); if (f && f.a > 0.5) return f; p = p.parentElement; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const u = unten(e), o = farbe(getComputedStyle(e).backgroundColor) || { r: 0, g: 0, b: 0, a: 0 };
  const mix = k => o[k] * o.a + u[k] * (1 - o.a), diff = Math.max(...['r', 'g', 'b'].map(k => Math.abs(mix(k) - u[k])));
  const cs = getComputedStyle(e), linie = parseFloat(cs.borderBottomWidth) >= 1 && cs.borderBottomStyle !== 'none' && farbe(cs.borderBottomColor).a > 0.05;
  const r = e.getBoundingClientRect(), m = e.closest('.modal'), mr = m && m.getBoundingClientRect();
  return { k: (e.closest('[id]') || {}).id || e.className, diff: Math.round(diff), linie, rand: mr ? [Math.round(r.left - mr.left), Math.round(mr.right - r.right), Math.round(r.top - mr.top)] : null };
});
(async () => {
  const b = await chromium.launch();
  for (const [th, w, h] of [['', 1180, 820], ['midnight', 1180, 820], ['midnight', 390, 844]]) {
    const o = (th || 'hell') + ' ' + w + 'px';
    const p = await (await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })).newPage();
    const err = []; p.on('pageerror', e => err.push(String(e)));
    await p.addInitScript(t => { try { localStorage.setItem('fxpro_help_seen', '1'); sessionStorage.setItem('fxpro_unlocked', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); localStorage.setItem('fxpro_theme', t); } catch (e) {} }, th);
    await p.goto(URL); await wartenBisDatenDa(p);
    if (GP) await p.addStyleTag({ content: '.chart-leiste,.gc-hd{background:none!important;border-bottom:0!important}' });
    await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(x => x.style.display = 'none'); });
    let n = 0;
    for (const [wo, fn] of [['USD', "gotoSym('USD')"], ['Trends', "showTab('trends')"], ['Data', "showTab('data')"]]) {
      await p.evaluate(fn); await p.waitForTimeout(1500);
      const l = await p.evaluate(MESS, '.chart-leiste'); n += l.length;
      l.forEach(x => { if (x.diff < 6) F.push(`${o} A ${wo}: Leiste ${x.k} ohne eigenen Grund (Abstand ${x.diff})`); if (!x.linie) F.push(`${o} A ${wo}: Leiste ${x.k} ohne Trennlinie unten`); });
    }
    if (!n) F.push(`${o} A: keine Werkzeugleiste gefunden - Pruefung wirkungslos`);
    await p.evaluate(() => gotoSym('USD')); await p.waitForTimeout(800); await p.evaluate(() => gcAuf('USD')); await p.waitForTimeout(1200);
    const g = (await p.evaluate(MESS, '#mPreisGross .gc-hd'))[0];
    if (!g) F.push(`${o} B: Kopf im Chart-Fenster fehlt`);
    else {
      if (g.diff < 6) F.push(`${o} B: Fenster-Kopf ohne eigenen Grund (Abstand ${g.diff})`);
      if (!g.linie) F.push(`${o} B: Fenster-Kopf ohne Trennlinie`);
      if (g.rand.some(v => Math.abs(v) > 2)) F.push(`${o} B: Fenster-Kopf nicht randlos (links/rechts/oben ${g.rand.join('/')} px, verlangt ~1 px = Fensterrahmen)`);
    }
    err.forEach(e => F.push(o + ' JS-Fehler: ' + e));
    await p.context().close();
    if (!GP) console.log(`  ${o}: ${n} Leisten, Fenster-Kopf ${g ? 'Grund ' + g.diff + ', Rand ' + g.rand.join('/') : '-'}`);
  }
  await b.close();
  if (GP) { const ok = F.some(f => / A /.test(f)) && F.some(f => / B: /.test(f)); console.log(ok ? 'leiste --gegenprobe: ok (Leisten ohne Grund/Linie werden gemeldet)' : 'leiste --gegenprobe: FEHLER - nicht gemeldet'); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log(`leiste: ${F.length} Befund(e)\n  ` + F.slice(0, 20).join('\n  ')); process.exit(1); }
  console.log('leiste: ok (jede Chart-Werkzeugleiste mit eigenem Grund + Trennlinie, Chart-Fenster-Kopf randlos, hell/Midnight/390 px)');
})();
