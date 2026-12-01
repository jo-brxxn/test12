// ── PAST RELEASES: LISTE DER VERGANGENEN TERMINE JE ASSET ─────────────────
//
// Nutzer 2026-09-27: "Ich will noch irgendwo bei Assets haben eine Liste die
// die vergangenen 2 Wochen abspiegelt mit allen events die fuer das Asset
// passiert sind mit dem actual also so aufgebaut wie der Kalender" - per
// Rueckfrage in Kalender-Karte UND -Fenster, Zeitfilter bis 10 Jahre,
// High + Medium.
// Das Archiv (cal_hist/) wird hier nachgestellt (page.route), damit der
// Waechter nicht vom Stand des Datenjobs abhaengt.
// Geprueft (USD):
//   A) Karte: "Past" zeigt die Liste, juengster Tag zuoberst, jede Zeile
//      vergangen, keine Low-Zeile, bei "High-impact only" nur High;
//   B) pro Tag genau EINE Quelle: an einem Tag, den der Live-Kalender kennt,
//      steht keine Archivzeile (sonst Doppelzeilen aus zwei Schreibweisen);
//   C) KEIN Zeitfilter (Nutzer 2026-12-01): Start = laufende Woche ab Montag, "Show previous
//      week" haengt je eine ganze Woche an (Wochenkopf je Block), nach 4 Wochen ist Schluss;
//   D) das Fenster zeigt dieselbe Sicht, der Wochen-Knopf oeffnet es nicht;
//   F) High impact sitzt rechts in der Werkzeugzeile und ueberdeckt nichts (vorher in der
//      Titelzeile ueber dem i, Nutzerfoto 2026-12-01); Agenda-Zeilen: Name nie einspaltig.
//   E) Monat bleibt Standard, der Umschalter bringt das Raster zurueck.
//   node check/calpast.js [--gegenprobe]   (Ein-Quelle-pro-Tag-Regel aus)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const GEGENPROBE = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);

const TAG = 864e5;
function archivJahr(y, liveTag, hist) {
  const ev = [];
  const ende = Math.min(Date.parse((y + 1) + '-01-01'), Date.now() - TAG);
  for (let t = Date.parse(y + '-01-01'); t < ende; t += TAG) {
    const d = new Date(t); if (d.getUTCDay() % 6 === 0) continue;
    const iso = h => new Date(t + h * 36e5).toISOString().slice(0, 16) + 'Z';
    ev.push([iso(12.5), 'USD', 'Archive Retail Sales MoM', 0, '0.4%', '0.2%', '0.1%']);
    ev.push([iso(14), 'USD', 'Archive ISM Factory Index', 1, '49.1', '50.2', '49.8']);
    ev.push([iso(15), 'USD', 'Archive Low Thing', -1, '1', '1', '1']);
    ev.push([iso(16), 'USD', 'Archive Redbook YoY', 0, '5.1%', '', '4.9%']);
    ev.push([iso(13), 'EUR', 'Archive German Inflation Rate YoY', 1, '2.1%', '2.3%', '2.2%']);
  }
  // Eine Archivzeile an einem Tag, den der Live-Kalender schon kennt.
  if (liveTag && liveTag.startsWith(String(y))) ev.push([liveTag + 'T11:00Z', 'USD', 'Archive Duplicate Of Live Day', 1, '1', '2', '3']);
  // G) derselbe Release wie in der Indikator-Historie, aber OHNE Actual (wie
  //    TradingView bei den AUD-Flash-PMIs) - um 23:00 UTC, also am Rand des Tages.
  if (hist && hist.d.startsWith(String(y))) ev.push([hist.d + 'T23:00Z', 'USD', 'Archive Manufacturing PMI Check', 1, '', '', '']);
  return { y, ev };
}

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' })).newPage();
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); localStorage.setItem('fxpro_cal_highonly', '0'); } catch (e) {} });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.goto(URL); await wartenBisDatenDa(p);
  const liveTag = await p.evaluate(gp => {
    ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); });
    if (gp) { window.__calpOhneTagesregel = true; window.__calpOhneHistorie = true; }
    // Eigener vergangener Live-Termin statt des Feed-Stands: ff_calendar.json
    // beginnt sonntags mit der neuen FF-Woche und kennt dann KEINEN
    // vergangenen Tag (am 2026-09-27 so rot gelaufen).
    const tag = dateAddStr(todayStr(), -3);
    calEvts.push({ id: 'calpast-test', name: 'Live Test Release', date: tag, time: '14:30', currencies: 'USD', impact: 'high', actual: '1', forecast: '2', previous: '3', notes: '', src: 'ff' });
    return tag;
  }, GEGENPROBE);
    const VON = new Date(Date.now() - 400 * TAG).toISOString().slice(0, 10);
  await p.route('**/cal_hist/meta.json*', r => r.fulfill({ json: { von: VON, jahre: [+VON.slice(0, 4), new Date().getFullYear()].filter((x, i, a) => a.indexOf(x) === i) } }));
  const hist = await p.evaluate(() => {
    const e = IND_DATA_FEED && IND_DATA_FEED.USD && IND_DATA_FEED.USD['Manufacturing PMI'];
    const h = e && Array.isArray(e.historyFull) ? e.historyFull.filter(x => x && x[1] != null && String(x[0]) < dateAddStr(todayStr(), -20) && String(x[0]) > dateAddStr(todayStr(), -300)) : [];
    const x = h[h.length - 1]; return x ? { d: String(x[0]).slice(0, 10), a: String(x[1]) } : null;
  });
  await p.route(/cal_hist\/\d{4}\.json/, r => r.fulfill({ json: archivJahr(+r.request().url().match(/(\d{4})\.json/)[1], liveTag, hist) }));
  await p.evaluate(() => gotoSym('USD'));
  await p.waitForTimeout(400);

  // E) Standard ist der Monat.
  const start = await p.evaluate(() => ({ grid: !!document.querySelector('#detail .abc-cal .abc-grid'), sw: [...document.querySelectorAll('#detail .abc-cal .calp-sw button')].map(x => x.textContent) }));
  if (!start.grid) fail('E', 'die Kalender-Karte startet nicht im Monatsraster');
  if (start.sw.join('|') !== 'Month|Past') fail('E', `Umschalter fehlt oder falsch beschriftet (${start.sw.join('|')})`);

  await p.click('#detail .abc-cal .calp-sw button:nth-child(2)');
  await p.waitForFunction(() => !document.querySelector('#detail .abc-cal .lade-platz'), null, { timeout: 15000 }).catch(() => fail('A', 'das Archiv laedt nicht fertig'));
  const lesen = () => p.evaluate(() => {
    const k = document.querySelector('#detail .abc-cal');
    const zeilen = [...k.querySelectorAll('.calp-ev .calp-name')].map(r => r.textContent);
    const wochen = [...k.querySelectorAll('.calp-woche .calp-wk')].map(r => r.textContent);
    const rg = [...k.querySelectorAll('.chart-leiste-r button')].map(x => x.textContent);
    const mo = calpMontag(todayStr()), d = calpDaten('USD').evts.map(e => e.date);
    return { zeilen, wochen, rg, mo, aeltester: d[d.length - 1], n: d.length, mehr: !!k.querySelector('.calp-mehr'), grid: !!k.querySelector('.abc-grid'), titel: (k.querySelector('.abc-mon') || {}).textContent };
  });
  // C) Start: nur die laufende Woche, kein Zeitfilter
  const c0 = await lesen();
  if (c0.rg.join('|') !== 'High impact') fail('C', `rechts in der Werkzeugzeile steht "${c0.rg.join('|')}" statt nur "High impact" (kein Zeitfilter)`);
  if (c0.wochen.join('|') !== 'This week') fail('C', `Start zeigt die Wochen ${c0.wochen.join('|')} statt "This week"`);
  if (c0.aeltester && c0.aeltester < c0.mo) fail('C', `Start reicht bis ${c0.aeltester}, Montag ist ${c0.mo}`);
  const wochen = [c0];
  for (let i = 0; i < 3; i++) {
    const k = await p.$('#detail .abc-cal .calp-mehr');
    if (!k) { fail('C', `nach ${i + 1} Woche(n) fehlt "Show previous week"`); break; }
    await k.click(); await p.waitForTimeout(250);
    if (await p.evaluate(() => document.getElementById('mAssetCal').style.display === 'flex')) fail('D', 'der Wochen-Knopf oeffnet zusaetzlich das Fenster');
    wochen.push(await lesen());
  }
  wochen.forEach((w, i) => {
    if (w.wochen.length !== i + 1) fail('C', `${i + 1}. Stand: ${w.wochen.length} Wochenkoepfe`);
    const grenze = dateAddStr0(w.mo, -7 * i);
    if (w.aeltester && w.aeltester < grenze) fail('C', `${i + 1} Woche(n): aeltester Termin ${w.aeltester} vor ${grenze}`);
    if (i && !(w.n > wochen[i - 1].n)) fail('C', `Woche ${i + 1} bringt keine weiteren Termine (${wochen[i - 1].n} -> ${w.n})`);
  });
  const a = wochen[wochen.length - 1];
  if (a.mehr) fail('C', 'nach 4 Wochen steht noch "Show previous week"');
  // A)
  if (a.grid) fail('A', '"Past" zeigt weiter das Monatsraster');
  if (a.titel !== 'PAST RELEASES') fail('A', `Kartentitel "${a.titel}" statt PAST RELEASES`);
  if (!a.zeilen.some(z => /^Archive /.test(z))) fail('A', 'keine Archivzeile in der Liste');
  if (a.zeilen.some(z => /Low Thing/.test(z))) fail('A', 'eine Low-Impact-Zeile steht in der Liste');
  if (a.zeilen.some(z => /German Inflation/.test(z))) fail('A', 'eine EUR-Zeile steht in der USD-Liste');
  const reihenfolge = await p.evaluate(() => {
    const d = calpDaten('USD').evts.map(e => e.date);
    return { absteigend: d.every((x, i) => i === 0 || d[i - 1] >= x), zukunft: calpDaten('USD').evts.filter(e => !isEvtPast(e)).length };
  });
  if (!reihenfolge.absteigend) fail('A', 'die Tage stehen nicht mit dem juengsten zuoberst');
  if (reihenfolge.zukunft) fail('A', `${reihenfolge.zukunft} Termin(e) aus der Zukunft in der Liste`);
  // Agenda lesbar: Namenszeile mindestens 150 px breit, Name hoechstens 3 Zeilen hoch (vorher 1 Buchstabe je Zeile)
  const eng = await p.evaluate(() => [...document.querySelectorAll('#detail .abc-cal .calp-name')].filter(n => { const r = n.getBoundingClientRect(), z = n.parentElement.getBoundingClientRect(), lh = parseFloat(getComputedStyle(n).lineHeight) || 16; return z.width < 150 || r.height > lh * 3.2; }).map(n => n.textContent).slice(0, 3));
  if (eng.length) fail('A', `Eventname zu schmal/zu hoch (unlesbar): ${eng.join(' | ')}`);
  // B)
  const doppel = await p.evaluate(tag => calpDaten('USD').evts.filter(e => e.date === tag).map(e => e.name), liveTag);
  if (!doppel.includes('Live Test Release')) fail('B', `der Live-Termin am ${liveTag} fehlt in der Liste`);
  if (doppel.some(n => /Duplicate Of Live Day/.test(n))) fail('B', `am Live-Tag ${liveTag} steht zusaetzlich eine Archivzeile (Doppelquelle)`);
  // A) High-only
  const nurHigh = await p.evaluate(() => { const alt = calHighOnly; setCalHighOnlyVal(true); const r = calpDaten('USD').evts.filter(e => evtImpact(e) !== 'high').length; setCalHighOnlyVal(alt); return r; });
  if (nurHigh) fail('A', `"High-impact only" laesst ${nurHigh} Nicht-High-Zeile(n) durch`);
  // D) Fenster
  await p.evaluate(() => openAssetCal()); await p.waitForTimeout(500);
  const f = await p.evaluate(() => ({ sw: [...document.querySelectorAll('#assetCalBody .calp-sw button.on')].map(x => x.textContent), rows: document.querySelectorAll('#assetCalBody .calp .cal-row').length, rg: [...document.querySelectorAll('#assetCalBody .chart-leiste-r button')].length }));
  if (f.sw[0] !== 'Past' || !f.rows) fail('D', `das Fenster zeigt nicht dieselbe Past-Liste (${f.sw.join()} / ${f.rows} Zeilen)`);
  if (f.rg) fail('C', `im Fenster stehen ${f.rg} Knoepfe rechts in der Werkzeugzeile (Zeitfilter?)`);
  await p.click('#assetCalBody .calp-sw button:first-child'); await p.waitForTimeout(300);
  if (!(await p.evaluate(() => !!document.querySelector('#assetCalBody .acm-grid')))) fail('E', '"Month" im Fenster bringt das Raster nicht zurueck');
  // F) High-impact-Filter rechts in der Werkzeugzeile, ueberdeckt nichts
  await p.evaluate(() => closeAssetCal());
  await p.evaluate(() => setAbCalSicht('past')); await p.waitForTimeout(300);
  const hf = await p.evaluate(() => { const k = document.querySelector('#detail .abc-cal'), b = k.querySelector('.chart-leiste-r .calp-high'); if (!b) return null;
    const rb = b.getBoundingClientRect(), ueber = [...k.querySelectorAll('.abc-hd *, .calp-sw button')].filter(x => !x.contains(b) && !b.contains(x)).filter(x => { const r = x.getBoundingClientRect(); return r.width && Math.min(r.right, rb.right) - Math.max(r.left, rb.left) > 0.5 && Math.min(r.bottom, rb.bottom) - Math.max(r.top, rb.top) > 0.5; }).map(x => x.className || x.tagName);
    return { on: b.classList.contains('on'), vor: calpDaten('USD').evts.filter(e => evtImpact(e) !== 'high').length, ueber }; });
  if (!hf) fail('F', 'kein High-impact-Filter rechts in der Werkzeugzeile der Past-Karte');
  else {
    if (hf.ueber.length) fail('F', `High impact ueberlappt: ${hf.ueber.join(', ')}`);
    await p.click('#detail .abc-cal .chart-leiste-r .calp-high'); await p.waitForTimeout(400);
    const nach = await p.evaluate(() => ({ on: document.querySelector('#detail .abc-cal .chart-leiste-r .calp-high').classList.contains('on'), rest: calpDaten('USD').evts.filter(e => evtImpact(e) !== 'high').length, fenster: document.getElementById('mAssetCal').style.display === 'flex' }));
    if (!(hf.vor > 0)) fail('F', 'Voraussetzung: keine Medium-Zeile in der Liste');
    if (nach.on === hf.on) fail('F', 'der Filter schaltet nicht um');
    if (nach.on && nach.rest) fail('F', `"High impact" an, aber ${nach.rest} Nicht-High-Zeile(n) in der Liste`);
    if (nach.fenster) fail('F', 'der Klick auf den Filter oeffnet zusaetzlich das Fenster');
    await p.click('#detail .abc-cal .chart-leiste-r .calp-high'); await p.waitForTimeout(300);
  }
  await p.evaluate(() => setAbCalSicht('month')); await p.waitForTimeout(200);
  if (!(await p.evaluate(() => !!document.querySelector('#detail .abc-cal .abc-grid')))) fail('E', '"Month" gilt nicht auch fuer die Karte');
  // G) Monat und Past zeigen denselben Release mit demselben Actual (Nutzer
  //    2026-09-27, AUD-Flash-PMI: einmal mit, einmal ohne Daten).
  if (!hist) fail('G', 'Voraussetzung: keine USD-Manufacturing-PMI-Historie in ind_data.json');
  else {
    const g = await p.evaluate(h => {
      // Der Release liegt meist vor den 4 Wochen der Liste - geprueft wird die gemeinsame Quelle calVergangen.
      const past = calVergangen('USD', dateAddStr(h.d, -1)).evts.filter(e => /Manufacturing PMI Check/.test(e.name));
      const d0 = new Date(h.d + 'T12:00:00'), jetzt = new Date();
      // ⚠ Ueber die echte Bedienfunktion blaettern: abCalMonat ist eine
      // Modul-Variable ohne Schreib-Bruecke - eine Zuweisung von hier landete
      // wirkungslos auf window. Bis 2026-09-30 lag der gepruefte Release
      // zufaellig im laufenden Monat, ab dem Monatswechsel war G rot.
      const versatz = (d0.getFullYear() - jetzt.getFullYear()) * 12 + d0.getMonth() - jetzt.getMonth();
      abCalShift(versatz);
      const m = abCalNachTag('USD'); abCalShift(-versatz);
      const alle = Object.values(m).flat();
      return { past: past.map(e => e.actual), monat: alle.filter(e => /Manufacturing PMI Check/.test(e.name)).map(e => e.actual),
        doppelt: alle.filter(e => e.rekonstruiert && e.name === 'Manufacturing PMI' && Math.abs(Date.parse(e.date) - Date.parse(h.d)) <= 864e5).length };
    }, hist);
    if (g.past.length !== 1 || g.past[0] !== hist.a) fail('G', `Past: ${JSON.stringify(g.past)} statt Actual ${hist.a} aus der Historie (${hist.d})`);
    if (g.monat.length !== 1 || g.monat[0] !== hist.a) fail('G', `Monat: ${JSON.stringify(g.monat)} statt Actual ${hist.a}`);
    if (g.doppelt) fail('G', 'der Release steht zusaetzlich als eigene Historien-Zeile im Monat');
  }
  if (perr.length) fail('Seitenfehler', perr.slice(0, 3).join(' | '));
  await b.close();
  if (F.length) { console.log('✗ Past Releases:\n  ' + F.join('\n  ')); process.exit(1); }
  console.log(`✓ Past Releases: Karte + Fenster, ${c0.zeilen.length} Zeilen diese Woche, ${a.zeilen.length} nach 4 Wochen (bis ${a.aeltester}), eine Quelle je Tag (Live-Tag ${liveTag}), kein Zeitfilter`);
})().catch(e => { console.log('✗ calpast: ' + e.message); process.exit(1); });
function dateAddStr0(d, n) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
