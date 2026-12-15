// ── SCORE-ZEILE = IM KALENDER (Nutzer-Regel 2026-12-15, VERSION-CHECK-918) ─────────────────────────────
// Nutzer: "wenn du einen Indikator einbaust, der auch in den Score zaehlt, dann muss er auch in jedem Kalender zu
// finden sein ... Dadurch bleibt dann auch nicht die Lücke leer mit dem Countdown ... Er muss ueberall, auch in der
// Historie ... beigefuegt werden." Gemessen 15.12.: das App-Muster (js/event-matchers.js) kannte den Titel von sieben
// Feed-Reihen nicht (NZD "Business NZ PMI", "Services NZ PSI", "Labour Costs Index YoY", "Electronic Retail Card
// Spending MoM", CAD "Core Inflation Rate YoY", EUR "Consumer Confidence Final", AUD "Consumer Confidence MoM") - der
// Wert kam aus dem Feed, aber Kalender-Historie, High-Markierung und Chart-Pfeile fanden die Termine nicht.
// Statisch, ohne Browser:
//   A  Jede Feed-Reihe mit Wert aus dem TradingView-Kalender (ind_data.json source "tv") wird vom App-Muster ihrer
//      Zeile erkannt (Muster mit nurTermin ausgenommen - dort ist der Wert absichtlich ein anderer).
//   B  Die eigenen Kalenderzeilen aus tools/handel.mjs (Terms of Trade AUD/JPY, BoC-BCPI) trifft das App-Muster;
//      TVs CAD "Commodity Prices YoY" (andere Reihe, gemessen 15.12.) trifft es NICHT.
//   D  Veraltete Zeile (zaehlt 0) ohne Bias-Leuchten/Beat-Miss-Farbe; OUT OF DATE passt in die Zelle (919).
//   E  Ref-datierte Reihen nie Partner; ind-getaggte Low-Termine bleiben; Nur-Termin-Muster = High (922).
//   C  Reihen mit datumArt "release" aus tools/handel.mjs: jeder der letzten 6 Release-Tage steht mit eigenem Titel
//      in cal_hist/ (Historie im Kalender).
// node check/scorekalender.js [--gegenprobe]   (NZD-PMI-Muster entfernt -> A rot)
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const GP = process.argv.includes('--gegenprobe');
const F = [];
(async () => {
  let src = fs.readFileSync(path.join(ROOT, 'js/event-matchers.js'), 'utf8');
  if (GP) src = src.replace(',NZD:/^business nz pmi$/', '');
  const tmp = path.join(os.tmpdir(), 'scorekalender-matchers-' + process.pid + '.mjs');
  fs.writeFileSync(tmp, src);
  const { IND_EVENT_MATCHERS: M } = await import('file://' + tmp);
  fs.unlinkSync(tmp);
  const strip = k => k.replace(/\s+(m\/m|y\/y|q\/q)$/i, '');
  const trifft = (b, t, c) => { const m = M[b]; if (!m) return null; try { return !!m(t, c); } catch (e) { return false; } };

  const feed = JSON.parse(fs.readFileSync(path.join(ROOT, 'ind_data.json'), 'utf8'));
  let nA = 0;
  for (const [c, o] of Object.entries(feed)) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    for (const [k, e] of Object.entries(o)) {
      if (!e || typeof e !== 'object' || e.source !== 'tv' || !e.event) continue;
      const b = strip(k), m = M[b];
      if (!m || m.nurTermin) continue;
      nA++;
      if (!trifft(b, e.event, c)) F.push(`A ${c} ${k}: Feed-Titel "${e.event}" trifft das App-Muster nicht (Kalender/Historie/Pfeile finden den Release nicht)`);
    }
  }
  if (nA < 50) F.push(`A nur ${nA} TV-Reihen im Feed geprueft - Feed unvollstaendig?`);

  const hd = fs.readFileSync(path.join(ROOT, 'tools/handel.mjs'), 'utf8');
  const partner = [...hd.matchAll(/'(\w{3})\|([^']+)':\s*\{[^}]*titel:\s*'([^']+)'/g)].map(m => ({ c: m[1], ind: m[2], titel: m[3] }));
  if (partner.length < 3) F.push(`B tools/handel.mjs: nur ${partner.length} Kalender-Titel gefunden`);
  partner.forEach(p => { if (!trifft(p.ind, p.titel, p.c)) F.push(`B ${p.c} ${p.ind}: eigener Kalendertitel "${p.titel}" trifft das App-Muster nicht`); });
  if (trifft('Commodity Price Index', 'Commodity Prices YoY', 'CAD')) F.push('B CAD: TVs "Commodity Prices YoY" (andere Reihe) trifft das BCPI-Muster');

  const arch = new Set();
  fs.readdirSync(path.join(ROOT, 'cal_hist')).filter(f => /^\d{4}\.json$/.test(f)).forEach(f => {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'cal_hist', f), 'utf8'));
    (d.ev || []).forEach(z => arch.add(z[1] + '|' + z[2] + '|' + String(z[0]).slice(0, 10)));
  });
  let nC = 0;
  partner.forEach(p => {
    const e = feed[p.c] && feed[p.c][p.ind];
    if (!e || e.datumArt !== 'release') return;
    (e.historyFull || []).slice(-6).forEach(h => { nC++; if (!arch.has(p.c + '|' + p.titel + '|' + String(h[0]).slice(0, 10))) F.push(`C ${p.c} ${p.ind}: Release ${h[0]} fehlt in cal_hist ("${p.titel}")`); });
  });

  // D (919): veraltete Zeile = neutral (zaehlt 0) - kein Bias-Leuchten, kein Beat/Miss-Actual; Marke passt in die Zelle
  const mj = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8'), ih = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  if (!/if\(stale\)actCls='';/.test(mj) || !/class="ind-row \$\{stale\?'':glowClass\(ind\.bias\)\}/.test(mj)) F.push('D renderIndRow: veraltete Zeile leuchtet weiter in Bias-Farbe');
  // E (922): Ref-datierte Reihen (Monatsende) sind nie "gleiche Veroeffentlichung"; getaggte Indikator-Releases (ind)
  // ueberleben den Kalender-Import auch als FF-"Low"; Nur-Termin-Muster faerben den Countdown-Tag rot.
  if (!/function indRefDatiert\(/.test(mj) || !/if\(indRefDatiert\(symId,b\)\)return;/.test(mj)) F.push('E indGeschwister: Ref-datierte Reihen werden als gleiche Veroeffentlichung gewertet (JPY ToT zeigte den M2-Termin)');
  if (!/isScoreDrivingEvent\(\{name:ev\.title\}\)\|\|\(Array\.isArray\(ev\.ind\)&&ev\.ind\.length>0\)/.test(mj)) F.push('E Kalender-Import: getaggte Indikator-Releases (ind) mit FF-Impact Low fallen raus');
  if (/if\(mt&&!mt\.nurTermin\)g\.m\.push/.test(mj)) F.push('E impRegelnSym: Nur-Termin-Muster faerben den Countdown-Tag nicht rot');
  ['ir-stale', 'ir-await'].forEach(k => { const m = ih.match(new RegExp('\\.' + k + '\\{[^}]*\\}')); if (!m || !/max-width:calc\(100% - 6px\)/.test(m[0])) F.push(`D .${k}: max-width ohne Abzug des margin-left (ragt 4-5 px aus der Zelle, gemessen 390/1024 px)`); });
  if (F.length) { console.log('scorekalender: ' + F.length + ' Befund(e)'); F.forEach(x => console.log('  ' + x)); process.exit(1); }
  console.log(`scorekalender: ok (${nA} TV-Feed-Reihen vom App-Muster erkannt, ${partner.length} eigene Kalendertitel, ${nC} Release-Tage in cal_hist)`);
})().catch(e => { console.log('scorekalender: Fehler ' + e.message); process.exit(1); });
