// ── RISK SENTIMENT (Dashboard-Karte, Nutzer 2026-11-30, VERSION-CHECK-842) ─────────
//  A) risk_sentiment.json: VIX (seit 2026-11-30 nur noch VIX - Nutzer "Karte zeigt nur VIX"), je letzter Wert, p5 < p95, Verlauf aufsteigend, letzter Wert = Ende des Verlaufs
//  B) Karte: KEINE Auswahl mehr, Titel VIX; angezeigter Wert = Dateiwert; Einstufung (Extreme stress / calm /
//     risk-on / risk-off / Normal range) UNABHAENGIG gegen p5/p95 nachgerechnet - fuer jede Reihe
//  C) Diagramm: zwei Extremzonen (Flaechen) + zwei gestrichelte Grenzen, Linie, Hoch/Tief-Punkt, Achsen als HTML
//  D) Reihe mit altem letztem Wert (NFCI) traegt "Stale" mit echtem Datum
//  E) Platz: Risk sentiment unter Your insights, rechte Spalte endet mit Bias scores (+-2 px) - die Karte
//     sitzt im frei gewordenen Platz (bei 1180 + 1440 px)
//  F) 390 px: nichts ragt aus der Karte
// --gegenprobe: 95-%-Grenze unter den aktuellen Wert gelegt (Soll: "Extreme stress") UND Einstufung ignoriert
//   die Grenzen (immer "Normal range") -> B rot. Ohne die verschobene Grenze haette ein VIX im Normalbereich nichts gezeigt.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW);
const fs = require('fs'), path = require('path');
const { wartenBisDatenDa } = require('./warten.js');
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GP = process.argv.includes('--gegenprobe');
const F = [];
// A
let RS = null;
try { RS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'risk_sentiment.json'), 'utf8')); } catch (e) { F.push('A: risk_sentiment.json nicht lesbar: ' + e.message); }
const IDS = ['vix'];
if (GP && RS && RS.ind.vix) RS.ind.vix.p95 = +(RS.ind.vix.last[1] - 0.01).toFixed(2);
if (RS) IDS.forEach(id => {
  const r = RS.ind && RS.ind[id]; if (!r) { F.push('A: Reihe ' + id + ' fehlt'); return; }
  if (!(r.p5 < r.p95)) F.push(`A: ${id} p5 ${r.p5} nicht unter p95 ${r.p95}`);
  const h = r.h || []; if (h.length < 100) F.push(`A: ${id} nur ${h.length} Verlaufspunkte`);
  for (let i = 1; i < h.length; i++) if (!(h[i][0] > h[i - 1][0])) { F.push(`A: ${id} Verlauf nicht aufsteigend bei ${h[i][0]}`); break; }
  if (h.length && (h[h.length - 1][0] !== r.last[0] || h[h.length - 1][1] !== r.last[1])) F.push(`A: ${id} letzter Wert ${r.last} ≠ Verlaufsende ${h[h.length - 1]}`);
});
(async () => {
  const b = await chromium.launch();
  for (const W of [1180, 1440, 390]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 900 }, serviceWorkers: 'block' });
    if (GP) await ctx.route(/risk_sentiment\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(RS) }));
    if (GP) await ctx.route(/\/js\/risiko\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
      body: fs.readFileSync(path.join(__dirname, '..', 'js', 'risiko.js'), 'utf8').replace('if (v >= r.p95) return', 'if (false) return').replace('if (v <= r.p5) return', 'if (false) return') }));
    const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
    await p.goto(URL); await wartenBisDatenDa(p);
    await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); showTab('dash'); });
    await p.waitForSelector('#dbRisk .rs', { timeout: 15000 }).catch(() => {});
    const o = W + 'px';
    if (W !== 390) {
      // B + C + D je Reihe
      for (const id of IDS) {
        if (!RS || !RS.ind[id]) continue;
        const k = await p.evaluate(() => { const c = document.getElementById('dbRisk'); if (!c) return null;
          return { opt: c.querySelectorAll('select').length, titel: (c.querySelector('.rs-titel b') || {}).textContent, wert: (c.querySelector('.rs-big') || {}).textContent, tag: (c.querySelector('.rs-tag') || {}).textContent,
            zonen: c.querySelectorAll('.rs-svg rect').length, linien: c.querySelectorAll('.rs-svg line').length, pfad: !!c.querySelector('.rs-svg path'), pkt: c.querySelectorAll('.cax-p').length,
            ay: c.querySelectorAll('.rs-ay').length, ax: c.querySelectorAll('.rs-ax').length, stale: !!c.querySelector('.rs-stale') }; });
        const r = RS.ind[id], v = r.last[1], angst = r.hoch === 'angst';
        const soll = v >= r.p95 ? (angst ? 'Extreme stress' : 'Extreme risk-on') : v <= r.p5 ? (angst ? 'Extreme calm' : 'Extreme risk-off') : 'Normal range';
        if (!k) { F.push(`${o} B: Karte "Risk sentiment" fehlt`); break; }
        if (k.opt || k.titel !== 'VIX') F.push(`${o} B: Karte zeigt ${k.opt} Auswahlliste(n), Titel "${k.titel}" (soll: nur VIX, keine Auswahl)`);
        if (Math.abs(parseFloat(k.wert) - v) > Math.abs(v) * 0.001 + 0.001) F.push(`${o} B: ${id} Wert ${k.wert} statt ${v}`);
        if (k.tag !== soll) F.push(`${o} B: ${id} Einstufung "${k.tag}" statt "${soll}" (${v} gegen p5 ${r.p5} / p95 ${r.p95})`);
        if (k.zonen !== 2 || k.linien !== 2 || !k.pfad || k.pkt !== 2 || k.ay < 2 || k.ax !== 3) F.push(`${o} C: ${id} Diagramm ${JSON.stringify(k)}`);
        if (r.stale !== k.stale) F.push(`${o} D: ${id} Stale-Zeichen ${k.stale}, Datei ${r.stale}`);
      }
      // E
      const E = await p.evaluate(() => { const g = s => document.querySelector(s).getBoundingClientRect(); const bi = g('#dbBias'), ins = g('#dbInsight'), rk = g('#dbRisk');
        return { unter: rk.top > ins.bottom - 1 && Math.abs(rk.left - ins.left) < 2, diff: Math.round(rk.bottom - bi.bottom), chart: Math.round(document.querySelector('#dbRisk .rs-plot').getBoundingClientRect().height) }; });
      if (!E.unter) F.push(`${o} E: Risk sentiment steht nicht unter Your insights`);
      if (Math.abs(E.diff) > 2) F.push(`${o} E: rechte Spalte endet ${E.diff} px gegen Bias scores (Karte sitzt nicht im frei gewordenen Platz)`);
      if (E.chart < 60) F.push(`${o} E: Diagramm nur ${E.chart} px hoch`);
    } else {
      const ueber = await p.evaluate(() => { const c = document.getElementById('dbRisk'); if (!c) return ['keine Karte']; const kr = c.getBoundingClientRect();
        return [...c.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > kr.right + 1 || r.left < kr.left - 1); }).map(e => e.className || e.tagName).slice(0, 4); });
      if (ueber.length) F.push(`${o} F: ragt aus der Karte: ${ueber.join(' | ')}`);
    }
    err.forEach(x => F.push(o + ' JS-Fehler: ' + x));
    await ctx.close();
  }
  await b.close();
  if (GP) { const ok = F.some(f => /B: .*Einstufung/.test(f)); console.log(ok ? 'risiko --gegenprobe: ok (Einstufung ohne Extremgrenzen rot)' : 'risiko --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log(`risiko: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log('risiko: ok (VIX in der Datei plausibel, Karte nur VIX: Wert, Einstufung gegen p5/p95, Zonen + Grenzen + Hoch/Tief, Stale, im frei gewordenen Platz bei 1180/1440, 390 ohne Ueberstand)');
})().catch(e => { console.log('risiko: ABBRUCH ' + e.message); process.exit(1); });
