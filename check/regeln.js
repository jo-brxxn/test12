// ── DIE REGEL-BASIERTEN SCORE-TEILE (2026-09-24) ──────────────────────────
//
// Nutzer 2026-09-24, in einem Paket freigegeben: COT (Netto ab 60 % ±0,75,
// Wochenaenderung ab 3/5/7,5/10 Punkten 0,75/1,05/1,275/1,35, Summe hoechstens
// ±1,5), Retail (Paar-Stimmen ab 65/35, doppelt bei Wachstum - geprueft in
// check/seasretail.js), Rendite-Trends je 0,75, 2Y-Zinsdifferenz ueber 20
// Handelstage (±0,5 ab 10 bp, ±0,75 ab 25 bp), Carry (2Y, Carry-to-Risk,
// VIX-Sprung), Rohstoffe fuer AUD/NZD/CAD, CB Tone und Next CB Move weg,
// Momentum nur Anzeige, neues Score-Fenster.
// Jede Regel wird hier UNABHAENGIG aus den Rohdateien nachgerechnet (Node
// liest bond_data.json/commodity_data.json selbst) und gegen die Zeile im
// Score gelegt - eine zweite Rechnung, die nicht aus demselben Code stammt.
//   node check/regeln.js [--gegenprobe]   (verfaelscht eine COT-Zeile -> rot)
const fs = require('fs');
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const GEGENPROBE = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const FX = ['USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'NZD'];
const lies = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };

// ── Unabhaengige Nachrechnung der 2Y-Zinsdifferenz ──
function zinsSoll(bond, ccy) {
  const reihe = c => ((bond[c] || {})['2Y Bond Yield'] || {}).series;
  const r = c => (reihe(c) || []).map(e => [String(e[0]).slice(0, 10), Number(e[1])]).filter(e => isFinite(e[1])).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const gestern = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const eigen = r(ccy).filter(e => e[0] <= gestern);
  if (eigen.length <= 20) return null;
  const d1 = eigen[eigen.length - 1][0], d0 = eigen[eigen.length - 21][0];
  const am = (rr, d) => { let v = null; rr.forEach(e => { if (e[0] <= d) v = e[1]; }); return v; };
  const andere = FX.filter(c => c !== ccy).map(r);
  const abst = d => { const e = am(r(ccy), d), o = andere.map(x => am(x, d)); if (e == null || o.some(v => v == null)) return null; return e - o.reduce((a, b) => a + b, 0) / o.length; };
  const a = abst(d1), b = abst(d0); if (a == null || b == null) return null;
  const bp = Math.round((a - b) * 1000) / 10;
  return Math.abs(bp) >= 25 ? Math.sign(bp) * 0.75 : Math.abs(bp) >= 10 ? Math.sign(bp) * 0.5 : 0;
}

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1180, height: 900 }, serviceWorkers: 'block' })).newPage();
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); } catch (e) {} });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { document.getElementById('lockScreen')?.remove(); });
  if (GEGENPROBE) await p.evaluate(() => { const s = syms.find(x => x.id === 'USD'), r = s.rubrics.find(x => x.name === 'COT Data'); const i = r.indicators.find(x => /WoW/.test(x.name)); i.pkt = (i.pkt || 0) + 0.4; });

  // A) COT-Tabelle an eingespeisten Werten + echte Zeilen gegen die Regel
  const a = await p.evaluate(() => {
    const out = { tab: [], zeilen: [] };
    // Modell 42 (2026-11-22): Netto-Positionierung zaehlt 0 (nur Anzeige), Woche mit dem Trend bis +-1,35
    [[62, 38, 0, 0, 0], [55, 45, 3, 0, 0.75], [55, 45, -5, 0, -1.05], [55, 45, 7.5, 0, 1.275], [55, 45, 12, 0, 1.35],
     [60, 40, 10, 0, 1.35], [30, 70, -12, 0, -1.35], [30, 70, 5, 0, 1.05], [59.9, 40.1, 2.9, 0, 0],
     // Modell 44: Serie = Wochen in Folge gleicher Richtung; ab 3 -> 0, Umschwung (Serie 1) nach Staffel
     [55, 45, 4, 0, 0.75, 2], [55, 45, 4, 0, 0, 3], [55, 45, -10.8, 0, 0, 5], [55, 45, -3, 0, -0.75, 1]]
      .forEach(([l, s, d, netz, wow, serie]) => { const c = cotPunkte({ longPct: l, shortPct: s, dNetPct: d, serie }); out.tab.push({ l, d, netz, wow, serie, ist: c }); });
    syms.forEach(sym => {
      const rub = (sym.rubrics || []).find(r => r.name === 'COT Data'); if (!rub || !COT_DATA || !COT_DATA.symbols || !COT_DATA.symbols[sym.id]) return;
      const m = cotMetrics(COT_DATA.symbols[sym.id]); if (!m) return;
      // Serie UNABHAENGIG aus dem Verlauf (nicht cotSerie): Long-Anteil je Woche, Aenderung auf 0,1 Pkt
      const sx = COT_DATA.symbols[sym.id], hh = (sx.history || []).map(x => x.long / (x.long + x.short) * 100);
      const la = (sx.history || []).slice(-1)[0]; if (!la || la.long !== sx.long || la.short !== sx.short) hh.push(sx.long / (sx.long + sx.short) * 100);
      let n = 0, dir = 0; for (let i = hh.length - 1; i > 0; i--) { const dd = Math.sign(Math.round((hh[i] - hh[i - 1]) * 10)); if (!dd || (dir && dd !== dir)) break; dir = dd; n++; }
      const s0 = cotPunkte(Object.assign({}, m, { serie: n })), k = 1;   // Modell 42: ueberall mit dem Trend (Modell 28 drehte die Waehrungen)
      out.serien = out.serien || []; out.serien.push(sym.id + ':' + n + (m.serie !== n ? '≠' + m.serie : ''));
      const soll = { netz: k * s0.netz, wow: k * s0.wow };
      const w = n => { const i = rub.indicators.find(x => stripPeriodSuffix(x.name).base === n); return i ? indScore(i, rub) : null; };
      out.zeilen.push({ id: sym.id, soll, netz: roundSc((w('Net Bullish Positioning') || 0) + (w('Net Bearish Positioning') || 0)), wow: w('WoW Change in Net Position (%)') });
    });
    return out;
  });
  a.tab.forEach(c => { if (Math.abs(c.ist.netz - c.netz) > 1e-9 || Math.abs(c.ist.wow - c.wow) > 1e-9) fail('COT-REGEL', `long ${c.l}% · Woche ${c.d}${c.serie ? ' · Serie ' + c.serie : ''} -> netto ${c.ist.netz} / Woche ${c.ist.wow}, Soll ${c.netz} / ${c.wow}`); });
  (a.serien || []).filter(x => x.includes('≠')).forEach(x => fail('COT-SERIE', `${x} (unabhaengig ≠ App)`));
  a.zeilen.forEach(z => {
    if (Math.abs(z.netz - z.soll.netz) > 0.006) fail('COT-ZEILE NETTO', `${z.id}: ${z.netz} statt ${z.soll.netz}`);
    if (z.wow != null && Math.abs(z.wow - roundTo(z.soll.wow)) > 0.006) fail('COT-ZEILE WOCHE', `${z.id}: ${z.wow} statt ${z.soll.wow}`);
    if (Math.abs(z.netz + (z.wow || 0)) > 1.5 + 1e-9) fail('COT UEBER 1,5', `${z.id}: ${z.netz + z.wow}`);
  });
  if (!a.zeilen.length) fail('COT', 'keine COT-Zeilen gefunden');

  // B) Rendite-Trends je 0,75, 2Y-Zinsdifferenz, CB Tone/Next CB Move weg
  const bz = await p.evaluate(() => {
    const out = { bond: [], gap: {}, weg: [] };
    syms.forEach(sym => (sym.rubrics || []).forEach(rub => (rub.indicators || []).forEach(i => {
      const t = indScoreParts(i, rub);
      const istFx = ['USD','EUR','GBP','CHF','JPY','CAD','AUD','NZD'].includes(sym.id);
      // Modell 39: 10Y zaehlt wieder ueberall, 2Y + 10Y zusammen gedeckelt (t.deckel) - sonst je 0,75.
      if (/^(2Y|10Y) Bond Yield$/.test(i.name) && !t.deckel && ![0, 0.75, -0.75].includes(roundSc(t.total))) out.bond.push({ id: sym.id, n: i.name, v: t.total });
      if (i.name === '2Y Yield Gap (20d)' && istFx) out.gap[sym.id] = i.pkt;
      if (i.name === 'CB Tone' || i.name === 'Next CB Move') out.weg.push(sym.id + ':' + i.name);
    })));
    return out;
  });
  bz.bond.forEach(x => fail('RENDITE-TREND NICHT 0,75', JSON.stringify(x)));
  bz.weg.forEach(x => fail('INDIKATOR SOLLTE WEG SEIN', x));
  const bond = lies('bond_data.json');
  if (bond) FX.forEach(c => { const soll = zinsSoll(bond, c); if (soll == null) return; const ist = bz.gap[c];
    if (ist == null) fail('ZINSDIFFERENZ FEHLT', c); else if (Math.abs(ist - soll) > 1e-9) fail('ZINSDIFFERENZ', `${c}: ${ist} statt ${soll} (unabhaengig aus bond_data.json)`); });

  // C) Rohstoffe: AUD/NZD/CAD gegen commodity_data.json nachgerechnet.
  // Seit Modell 20 (2026-09-28): Schluss des letzten geschlossenen Handelstags
  // gegen EMA20, neutral innerhalb ±0,25 x ATR14 (Schluss-zu-Schluss, Wilder),
  // ausserhalb ±0,5, ab 10 Tagen auf derselben Seite ±0,75, ab 20 ±1, mal
  // Gewicht; unter 20 Tagen Reihe 0; aelter als 7 Tage 0. Hier UNABHAENGIG
  // von der App-Funktion gerechnet.
  const com = lies('commodity_data.json');
  if (com && com.items) {
    // Modell 28: CAD-Oel 0,5 (die Oel-Regel sagt den CAD nicht voraus); JPY/USD-Oel getestet und NICHT im Score.
    // Modell 54 (2026-12-15): CAD ohne Oel - Rohstoffe ueber die Zeile Commodity Price Index (BCPI, Nulllinie, halbes Gewicht).
    const KORB = { AUD: [['IRON', 'Iron Ore (EMA20)', 0.5], ['COAL', 'Coal (EMA20)', 0.3], ['GOLD', 'Gold (EMA20)', 0.2]] };
    const cadOel = await p.evaluate(() => { const s = syms.find(x => x.id === 'CAD'), r = s && (s.rubrics || []).find(x => x.name === 'Economic Growth'); return r ? (r.indicators || []).filter(i => i.name === 'Crude Oil (EMA20)' || /^Commodity Price Index/.test(i.name)).map(i => i.name) : []; });
    if (cadOel.includes('Crude Oil (EMA20)')) fail('CAD-OEL', 'CAD traegt seit Modell 54 keine Oel-Zeile mehr (ersetzt durch den BCPI)');
    if (!cadOel.some(n => /^Commodity Price Index/.test(n))) fail('CAD-BCPI', 'CAD: Zeile Commodity Price Index fehlt in Economic Growth');
    const heute = await p.evaluate(() => todayStr());
    const ohneOel = await p.evaluate(() => ['GOLD', 'SP500', 'NAS', 'USYIELD', 'JPYIELD'].filter(id => { const s = syms.find(x => x.id === id), r = s && (s.rubrics || []).find(x => x.name === 'Economic Growth'); return r && (r.indicators || []).some(i => i.name === 'Crude Oil (EMA20)'); }));
    ohneOel.forEach(id => fail('OEL-ZEILE AM FALSCHEN ASSET', `${id}: eine Oel-Zeile gehoert seit Modell 28 nur zu CAD (USD/JPY-Oel getestet, durchgefallen)`));
    const jpUs = await p.evaluate(() => ['USD', 'JPY'].filter(id => { const s = syms.find(x => x.id === id), r = s && (s.rubrics || []).find(x => x.name === 'Economic Growth'); return r && (r.indicators || []).some(i => i.name === 'Crude Oil (EMA20)'); }));
    jpUs.forEach(id => fail('OEL-ZEILE OHNE BELEG', `${id}: Oel-Regel ohne Vorhersagewert (|t| < 0,7) - nur Anzeige im Country Profile`));
    const ist = await p.evaluate(() => { const o = {}; ['AUD', 'NZD', 'CAD'].forEach(id => { const s = syms.find(x => x.id === id), r = s.rubrics.find(x => x.name === 'Economic Growth'); o[id] = {}; r.indicators.forEach(i => { if (/\((1M|EMA20)\)$/.test(i.name)) o[id][i.name] = indScore(i, r); }); }); return o; });
    const soll = it => {
      const q = Array.isArray(it.yhist) && it.yhist.length > 20 ? it.yhist : (it.history || []);
      const m = new Map(); q.forEach(e => { const d = String(e[0]).slice(0, 10), v = +e[1], w = new Date(d + 'T00:00:00Z').getUTCDay(); if (d < heute && v > 0 && w > 0 && w < 6) m.set(d, v); });
      const x = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
      let ema = null, atr = null; const tr = [], seite = [];
      x.forEach(([d, c], i) => {
        if (i === 19) ema = x.slice(0, 20).reduce((a, y) => a + y[1], 0) / 20; else if (i > 19) ema = c * 2 / 21 + ema * 19 / 21;
        if (i > 0) { const t = Math.abs(c - x[i - 1][1]); if (atr == null) { tr.push(t); if (tr.length === 14) atr = tr.reduce((a, y) => a + y, 0) / 14; } else atr = (atr * 13 + t) / 14; }
        seite.push(ema != null && atr > 0 ? (Math.abs((c - ema) / atr) <= 0.25 ? 0 : Math.sign(c - ema)) : null);
      });
      const s0 = seite[seite.length - 1]; if (s0 == null) return 0;
      let n = 0; if (s0) for (let i = seite.length - 1; i >= 0 && seite[i] === s0; i--) n++;
      const alt = Math.round((Date.parse(heute) - Date.parse(x[x.length - 1][0])) / 864e5);
      return alt > 7 ? 0 : s0 * (n >= 20 ? 1 : n >= 10 ? 0.75 : s0 ? 0.5 : 0);
    };
    Object.keys(KORB).forEach(c => KORB[c].forEach(([id, name, g]) => {
      const it = com.items[id]; if (!it) return;
      const sl = Math.round(soll(it) * g * 1000) / 1000;
      const v = ist[c][name];
      if (v == null) fail('ROHSTOFF-ZEILE FEHLT', `${c}: ${name}`);
      else if (Math.abs(v - sl) > 0.006) fail('ROHSTOFF-REGEL', `${c} ${name}: ${v} statt ${sl}`);
      if (Object.keys(ist[c]).some(n => /\(1M\)$/.test(n))) fail('ROHSTOFF-ALTZEILE', `${c}: alte (1M)-Zeile steht noch im Score`);
    }));
  }

  // D) Carry: Stufe passt zu Differenz/Schwankung, VIX-Sprung schaltet ab
  const cy = await p.evaluate(() => (ALL_PAIRS || []).filter(n => { const q = n.split('/'), F8 = ['USD','EUR','GBP','CHF','JPY','CAD','AUD','NZD']; return F8.includes(q[0]) && F8.includes(q[1]); }).map(n => ({ n, c: carryDetails(n) })));
  cy.forEach(({ n, c }) => {
    if (!c.ok) return;
    const soll = c.vixAus ? 0 : Math.abs(c.ratio) >= 0.4 ? Math.sign(c.ratio) : Math.abs(c.ratio) >= 0.2 ? Math.sign(c.ratio) * 0.5 : 0;
    if (Math.abs(c.adj - soll) > 1e-9) fail('CARRY-REGEL', `${n}: ${c.adj} statt ${soll} (Verhaeltnis ${c.ratio.toFixed(3)}, VIX ${c.vix})`);
    if (Math.abs(c.ratio - c.diff / c.vol) > 1e-6) fail('CARRY-VERHAELTNIS', n);
  });
  if (!cy.some(x => x.c.ok)) fail('CARRY', 'fuer kein Paar berechenbar');

  // E) Score-Fenster: jede Karte = Summe ihrer Zeilen, keine Fehler; Momentum auf der Seite
  const e = await p.evaluate(() => {
    const out = { fehler: [], karten: 0 };
    syms.forEach(s => { try { openScoreInfoSym(s.id); } catch (x) { out.fehler.push(s.id + ': ' + x); return; }
      const body = document.getElementById('scoreInfoBody');
      const k = body.querySelectorAll('.sw-karte'); out.karten += k.length;
      if (!body.querySelector('.sw-kopf') || !body.querySelector('.sw-bars')) out.fehler.push(s.id + ': Kopf/Uebersicht fehlt'); });
    closeM('mScoreInfo');
    gotoSym('AUD');
    return out;
  });
  e.fehler.forEach(x => fail('SCORE-FENSTER', x));
  await p.waitForTimeout(900);
  // Momentum-Karte ist seit 2026-09-25 entfernt (Nutzer) - darf nicht zurueckkommen.
  const m = await p.evaluate(() => document.querySelectorAll('#detail .ab-mom').length);
  if (m) fail('MOMENTUM-KARTE', 'entfernt am 2026-09-25, steht aber wieder auf der Seite');

  // GDT = Nulllinie (Modell 50, Nutzer 2026-12-06: "dann macht die Regel ... bei ueber 0 ... nur halbem
  // Scoregewicht"): Vorzeichen des Actual statt Vorwert-Vergleich, Grundgewicht 0,5, kein Dairy (EMA20) mehr.
  // --gegenprobe-gdt: Zeile umbenannt (faellt aus der Regel) -> +1 % nach +3 % waere bearish -> rot.
  const g = await p.evaluate(gp => {
    gotoSym('NZD'); const c = getSym(); let ind, rub;
    (c.rubrics || []).forEach(r => (r.indicators || []).forEach(i => { if (/^GDT Price Index/.test(i.name)) { ind = i; rub = r; } }));
    if (!ind) return { fehlt: true };
    const t = (vh, act) => { const k = JSON.parse(JSON.stringify(ind)); if (gp) k.name = 'Dairy Index'; k.valHist = vh; k.research = Object.assign({}, k.research, { actual: act, forecast: null }); applyTrendModel(k, true, true, null); return k.bias; };
    const teil = indScoreParts(Object.assign(JSON.parse(JSON.stringify(ind)), { bias: 'bull', stepDriven: false }), rub, 'NZD');
    return { hoch: t([3, 1], '1%'), runter: t([-1, -0.5], '-0.5%'), null0: t([2, 0], '0%'), w: teil.w,
      dairy: [...document.querySelectorAll('#detail *')].some(e => e.children.length === 0 && /^Dairy \(EMA20\)$/.test(e.textContent.trim())) };
  }, process.argv.includes('--gegenprobe-gdt'));
  if (g.fehlt) fail('GDT', 'NZD hat keine Zeile GDT Price Index');
  else {
    if (g.hoch !== 'bull') fail('GDT', `+1 % nach +3 % ist ${g.hoch} statt bull (Vorzeichen zaehlt, nicht der Vorwert)`);
    if (g.runter !== 'bear') fail('GDT', `-0,5 % nach -1 % ist ${g.runter} statt bear`);
    if (g.null0 !== 'neu') fail('GDT', `0 % ist ${g.null0} statt neutral`);
    if (g.w !== 0.5) fail('GDT', `Grundgewicht ${g.w} statt 0,5`);
    if (g.dairy) fail('GDT', 'Dairy (EMA20) steht wieder auf der NZD-Seite (seit Modell 49 entfernt)');
  }
  if (process.argv.includes('--gegenprobe-gdt')) { const rot = F.some(f => /^GDT/.test(f)); console.log(rot ? 'regeln --gegenprobe-gdt: ok (rot wie erwartet)' : 'regeln --gegenprobe-gdt: FEHLER - Waechter bleibt gruen'); await b.close(); process.exit(rot ? 0 : 1); }

  perr.forEach(x => fail('JS-FEHLER', x));
  await b.close();
  if (GEGENPROBE) { if (F.length) { console.log(`regeln --gegenprobe: ok (rot wie erwartet, ${F.length} Befund(e))`); process.exit(0); } console.log('regeln --gegenprobe: FEHLER - Waechter bleibt gruen'); process.exit(1); }
  if (F.length) { console.log(`regeln: ${F.length} Befund(e)`); F.slice(0, 30).forEach(f => console.log('  ' + f)); process.exit(1); }
  console.log(`regeln: ok (COT-Tabelle + ${a.zeilen.length} Assets, Rendite-Trends 0,75, 2Y-Zinsdifferenz unabhaengig nachgerechnet, ${cy.filter(x => x.c.ok).length} Carry-Paare, Rohstoffe ${com ? 'gegen commodity_data.json' : '(Datei fehlt noch)'}, Score-Fenster ${e.karten} Karten, Momentum-Karte weg, GDT Vorzeichen/halbes Gewicht)`);
})().catch(e => { console.log('regeln: ABBRUCH ' + e.message); process.exit(1); });
function roundTo(v) { return Math.round((v + (v >= 0 ? 1 : -1) * Number.EPSILON) * 100) / 100; }
