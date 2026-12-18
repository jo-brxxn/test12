// ── REPORTS (928) ──
// Nutzer 2026-12-17: Tagesbericht + Samstag Rueckblick/Ausblick + Sonntag Wochenend-Update, "unterteilt in die
// Asset-Kategorien", eigene Kategorie Reports "schnell oeffnen", "nicht immer im Speicher", jede Aussage belegt.
//   A) statisch: jeder Bericht in reports/index.json existiert, hat Pflichtfelder, jede Zeile hat eine Quelle mit URL
//      oder sagt ausdruecklich ohneQuelle; jede Bewegung ist eine Zahl (kommt aus price_data, nicht aus dem Text)
//   B) tools/bericht.mjs bricht bei einer unbekannten Quelle ab (kein Bericht ohne Beleg)
//   C) App: Reports steht in der Leiste direkt hinter Calendar (932, vorher unter Dashboard); vor dem Oeffnen wird KEINE Datei aus reports/ geladen;
//      nach dem Oeffnen Kopf mit Wortmarke FX Analyst Pro, so viele Zeilen wie im neuesten Bericht, keine JS-Fehler,
//      bei 390 px kein seitliches Scrollen
//   D) 942 PDF + Fenster (Nutzer 2026-12-18: "Fenster ... darunter scrollen ... als PDF-Datei direkt runterzuladen ...
//      mehrere Seiten ... auf jeder Seite ... das Logo"): jeder Bericht hat reports/<id>.pdf (beginnt mit %PDF, Seitenzahl
//      wie in index.json), Deckblatt-Text ohne offenen Platzhalter; Klick auf ein Deckblatt oeffnet #mReport, das
//      Fenster scrollt, "Download PDF" liefert eine Datei, die mit %PDF beginnt
//   node check/berichte.js [--gegenprobe]  (Gegenprobe: Zeile ohne Quelle in A, unbekannte Quelle muss in B abbrechen,
//   Laden beim Start in C -> A und C rot)
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GEGENPROBE = process.argv.includes('--gegenprobe');
const ROOT = path.join(__dirname, '..');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const lies = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// ── A ──
function pruefeBericht(r, id) {
  for (const k of ['id', 'typ', 'datum', 'von', 'bis', 'titel', 'ton', 'kernsatz', 'abschnitte', 'staerke'])
    if (r[k] == null || r[k] === '') fail('A FELD', `${id}: ${k} fehlt`);
  if (!['daily', 'weekly', 'outlook', 'weekend'].includes(r.typ)) fail('A TYP', `${id}: ${r.typ}`);
  (r.abschnitte || []).forEach(ab => (ab.zeilen || []).forEach(z => {
    if (!(z.q || []).length && !z.ohneQuelle) fail('A QUELLE', `${id} / ${ab.titel} / ${z.t}: keine Quelle`);
    (z.q || []).forEach(q => { if (!/^https?:\/\//.test(q.u || '')) fail('A URL', `${id} / ${z.t}: Quelle ohne URL`); });
    (z.a || []).forEach(x => { if (typeof x.m !== 'number') fail('A ZAHL', `${id} / ${z.t}: Bewegung ${x.a} keine Zahl`); });
  }));
  // 930: Zentralbanken + Analyse mit Beleg, Setups mit Richtung, Invalidierung und gerechneten Niveaus, kein offener Platzhalter
  (r.zentralbanken || []).forEach(z => { if (!(z.q || []).length) fail('A ZB', `${id} / ${z.bank}: keine Quelle`); });
  (r.analyse || []).forEach(x => { if (!(x.q || []).length) fail('A ANALYSE', `${id} / ${x.titel}: keine Quelle`); });
  // 932 Vorschlaege fuer die Central-bank-Karte: Sitzungstag, Saeule, Richtung, feste Id
  (r.zentralbanken || []).forEach(z => (z.vorschlaege || []).forEach(v => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(z.sitzung || '')) fail('A VORSCHLAG', `${id} / ${z.bank}: kein Sitzungstag`);
    if (!['infl', 'arb', 'wirt', 'allg'].includes(v.s) || !['bull', 'bear', 'neu'].includes(v.b) || !v.id || !v.t) fail('A VORSCHLAG', `${id} / ${z.bank}: ${JSON.stringify(v)}`);
  }));
  (r.setups || []).forEach(x => {
    if (!['long', 'short'].includes(x.richtung)) fail('A SETUP', `${id} / ${x.paar}: Richtung fehlt`);
    if (!(x.ungueltig || []).length) fail('A SETUP', `${id} / ${x.paar}: keine Invalidierung`);
    if (!x.niveau || typeof x.niveau.last !== 'number') fail('A SETUP', `${id} / ${x.paar}: Niveaus nicht gerechnet`);
    if (/\{(last|[hl](10|20|60))\}/.test(JSON.stringify(x))) fail('A SETUP', `${id} / ${x.paar}: offener Platzhalter`);
  });
  // 932 (Nutzer: Daten mit Actual/Forecast/Previous, Bewegungen mit Tageswert in Klammern): kein offener Platzhalter,
  // kein getippter Daten-Vergleich "4.8% vs 4.9%" - Zahlen kommen ueber {rel:} {y:} {mv:} aus den Dateien
  const roh = JSON.stringify(r, (k, v) => k === 'q' ? undefined : v);
  if (/\{(rel|y|mv):/.test(roh)) fail('A PLATZHALTER', `${id}: offener Zahlen-Platzhalter`);
  const get = roh.match(/\d(?:\.\d+)?\s*%?\*{0,2}\s+vs\.?\s+[−-]?\d[^"]{0,30}/);
  if (get) fail('A GETIPPT', `${id}: getippter Daten-Vergleich "${get[0]}"`);
}
let idx = null;
try { idx = lies('reports/index.json'); } catch (e) { fail('A INDEX', 'reports/index.json fehlt'); }
let neuester = null;
if (idx) {
  if (!(idx.berichte || []).length) fail('A INDEX', 'keine Berichte');
  (idx.berichte || []).forEach((b, i) => {
    let r; try { r = lies(`reports/${b.id}.json`); } catch (e) { fail('A DATEI', `reports/${b.id}.json fehlt`); return; }
    if (GEGENPROBE && i === 0) { r = JSON.parse(JSON.stringify(r)); r.abschnitte[0].zeilen[0].q = []; r.abschnitte[0].zeilen[0].ohneQuelle = false; if (r.setups && r.setups[0]) r.setups[0].ungueltig = []; r.punkte.push('CPI 3.7% vs 3.6% expected {rel:USD|X}'); if (r.zentralbanken[0]) r.zentralbanken[0].vorschlaege = [{ id: 'x', s: 'foo', b: 'bull', t: 'x' }]; }
    pruefeBericht(r, b.id); if (i === 0) neuester = r;
    // 942: Deckblatt (index.json) ohne offenen Platzhalter; PDF vorhanden, Seitenzahl stimmt
    const bx = GEGENPROBE && i === 0 ? { ...b, kernsatz: b.kernsatz + ' {rel:USD|X}', pdf: { seiten: 99 } } : b;
    if (/\{(rel|y|mv):/.test((bx.titel || '') + (bx.kernsatz || ''))) fail('A DECKBLATT', `${b.id}: offener Platzhalter im Deckblatt`);
    let pdf = null; try { pdf = fs.readFileSync(path.join(ROOT, `reports/${b.id}.pdf`)); } catch (e) { }
    if (!pdf || pdf.slice(0, 4).toString() !== '%PDF') fail('A PDF', `reports/${b.id}.pdf fehlt oder ist keine PDF`);
    else { const n = (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
      if (!bx.pdf || bx.pdf.seiten !== n) fail('A PDF', `${b.id}: ${n} Seiten in der Datei, index.json sagt ${bx.pdf && bx.pdf.seiten}`); }
  });
}

// ── B ──
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ber-'));
  const entw = lies('reports/entwurf/2026-12-17-daily.json');
  entw.id = 'check-tmp'; entw.abschnitte = [{ kat: 'fx', titel: 'FX', zeilen: [{ a: 'EUR', b: 'bull', t: 'x', q: [GEGENPROBE ? 'ECB Hikes for Third Time' : 'Diese Schlagzeile gibt es nicht 4711'] }] }];
  entw.termine = []; const f = path.join(tmp, 'e.json'); fs.writeFileSync(f, JSON.stringify(entw));
  // in einer Kopie arbeiten: das Skript schreibt nach reports/ - nur bei Erfolg, darum Kopie der Eingabedateien
  for (const d of ['price_data.json', 'news_archiv.json', 'news_data.json', 'ff_calendar.json', 'bond_data.json']) fs.copyFileSync(path.join(ROOT, d), path.join(tmp, d));
  fs.mkdirSync(path.join(tmp, 'cal_hist')); fs.copyFileSync(path.join(ROOT, 'cal_hist/2026.json'), path.join(tmp, 'cal_hist/2026.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/bericht.mjs'), f], { cwd: tmp, encoding: 'utf8' });
  if (r.status === 0) fail('B ABBRUCH', 'bericht.mjs baut einen Bericht mit unbekannter Quelle');
  // 932: getippter Vergleich + Platzhalter ohne Wert muessen ebenfalls abbrechen
  entw.abschnitte[0].zeilen[0].q = ['ECB Hikes for Third Time']; entw.punkte = [GEGENPROBE ? 'ok' : 'CPI 3.7% vs 3.6% expected', GEGENPROBE ? 'ok' : '{rel:USD|Gibt es nicht}']; fs.writeFileSync(f, JSON.stringify(entw));
  for (const d of ['bond_data.json']) fs.copyFileSync(path.join(ROOT, d), path.join(tmp, d));
  const r2 = spawnSync(process.execPath, [path.join(ROOT, 'tools/bericht.mjs'), f], { cwd: tmp, encoding: 'utf8' });
  if (r2.status === 0 || !/Getippter/.test(r2.stderr) || !/Platzhalter ohne Wert/.test(r2.stderr)) fail('B ABBRUCH', 'bericht.mjs baut trotz getipptem Vergleich / Platzhalter ohne Wert');
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ── C ──
(async () => {
  const { chromium } = require(PW);
  const b = await chromium.launch();
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    if (GEGENPROBE) await ctx.route(/\/js\/main\.js(\?|$)/, async r => {
      const res = await r.fetch(); const t = (await res.text()).replace("try{berHelfer({", "setTimeout(()=>renderBerichte(),0);try{berHelfer({");
      await r.fulfill({ response: res, body: t });
    });
    await ctx.route(/faireconomy|corsproxy|allorigins|codetabs/, r => r.abort());
    const p = await ctx.newPage(); const errs = [], geladen = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('request', q => { if (/\/reports\//.test(q.url())) geladen.push(q.url()); });
    await p.addInitScript(() => { sessionStorage.setItem('fxpro_unlocked', '1'); });
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof window.showTab === 'function' && typeof window.berWahl === 'function', null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    if (geladen.length) fail(`C LAZY ${w}`, `vor dem Oeffnen geladen: ${geladen.length} Datei(en) aus reports/`);
    const leiste = await p.evaluate(() => [...document.querySelectorAll('#navSidebar > .np, #navSidebar > .np-stack')].map(x => x.dataset.tab || x.dataset.stack));
    if (leiste.indexOf('reports') !== leiste.indexOf('cal') + 1) fail(`C LEISTE ${w}`, `Reports nicht direkt hinter Calendar: ${leiste.join(',')}`);
    // 932: EUR/USD auf die Watchlist (nur in diesem Test-Profil) - EUR- und USD-Zeilen muessen nach oben
    await p.evaluate(() => { try { setWatched('EUR/USD', true); } catch (e) { } });
    await p.evaluate(() => { document.querySelectorAll('.modal-bg').forEach(m => { m.style.display = 'none'; }); showTab('reports'); });
    // 942: Bibliothek aus Deckblaettern - das neueste antippen oeffnet das Fenster mit dem Dokument
    await p.waitForFunction(() => document.querySelector('#repBody .rep-cover'), null, { timeout: 15000 }).catch(() => {});
    const dk = await p.evaluate(() => ({ n: document.querySelectorAll('#repBody .rep-cover').length, roh: [...document.querySelectorAll('#repBody .rep-cover')].filter(c => /\{(rel|y|mv):/.test(c.textContent)).length }));
    if (dk.n !== idx.berichte.length) fail(`C DECKBLATT ${w}`, `${dk.n} Deckblaetter, ${idx.berichte.length} Berichte`);
    if (dk.roh) fail(`C DECKBLATT ${w}`, `${dk.roh} Deckblatt/Deckblaetter mit offenem Platzhalter`);
    await p.evaluate(() => { const c = document.querySelector('#repBody .rep-cover'); if (c) c.click(); });
    await p.waitForFunction(() => document.querySelector('#repLeser .rdoc-kopf'), null, { timeout: 15000 }).catch(() => {});
    // 932: Quellen nur im zugeklappten Fuss je Karte; Watchlist-Zeilen in "On your watchlist" (nicht doppelt)
    const r = await p.evaluate(() => ({ logo: !!document.querySelector('#mReport .rdoc-kopf .logo-fx'), offen: getComputedStyle(document.getElementById('mReport')).display !== 'none',
      scrollt: (() => { const m = document.querySelector('#mReport .modal'); return !!m && m.scrollHeight > m.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(m).overflowY); })(), zeilen: document.querySelectorAll('#repLeser .rep-z').length,
      qFrei: [...document.querySelectorAll('#repLeser .rep-q')].filter(q => !q.closest('details.rep-qf')).length,
      qOffen: [...document.querySelectorAll('#repLeser details.rep-qf')].filter(d => d.open).length, qFuss: document.querySelectorAll('#repLeser details.rep-qf').length,
      wl: (() => { const w = new Set(); try { watchlistPairs().forEach(x => watchInvolvedAssets(x.name).forEach(a => w.add(a))); } catch (e) { } return [...w]; })(),
      wlZ: [...document.querySelectorAll('#repLeser .rep-wlk .rep-z')].map(z => [...z.querySelectorAll('.rep-chip-n')].map(c => c.textContent)),
      fremd: [...document.querySelectorAll('#repLeser .rep-kat .rep-z')].map(z => [...z.querySelectorAll('.rep-chip-n')].map(c => c.textContent)),
      sw: document.documentElement.scrollWidth, vw: innerWidth }));
    if (!r.offen) fail(`C FENSTER ${w}`, 'Klick auf das Deckblatt oeffnet kein Fenster');
    if (!r.scrollt) fail(`C FENSTER ${w}`, 'Fenster scrollt nicht');
    if (!r.logo) fail(`C LOGO ${w}`, 'Kopf ohne Wortmarke FX Analyst Pro');
    if (r.qFrei) fail(`C QUELLEN ${w}`, `${r.qFrei} Quellenliste(n) ausserhalb des Karten-Fusses`);
    if (r.qOffen || !r.qFuss) fail(`C QUELLEN ${w}`, `Fuss: ${r.qFuss} Karten, ${r.qOffen} aufgeklappt (erwartet zu)`);
    if (r.wlZ.some(z => !z.some(a => r.wl.includes(a)))) fail(`C WATCHLIST ${w}`, 'Zeile ohne Watchlist-Asset in "On your watchlist"');
    if (!r.wl.includes('EUR')) fail(`C WATCHLIST ${w}`, 'Test-Watchlist EUR/USD nicht gesetzt: ' + r.wl.join(','));
    if (r.fremd.some(z => z.some(a => r.wl.includes(a)))) fail(`C WATCHLIST ${w}`, 'Watchlist-Zeile steht noch in ihrer Kategorie-Karte');
    if (r.wl.length && neuester && neuester.abschnitte.some(a => a.zeilen.some(z => z.a.some(x => r.wl.includes(x.a)))) && !r.wlZ.length) fail(`C WATCHLIST ${w}`, 'Karte "On your watchlist" fehlt');
    const soll = neuester ? neuester.abschnitte.reduce((s, a) => s + a.zeilen.length, 0) : -1;
    if (r.zeilen !== soll) fail(`C ZEILEN ${w}`, `${r.zeilen} gezeigt, ${soll} im neuesten Bericht`);
    if (r.sw > r.vw + 1) fail(`C BREITE ${w}`, `seitliches Scrollen: ${r.sw} > ${r.vw}`);
    // 932 Vorschlaege: zwei antippen + Add -> zwei Zentralbank-Notizen (cb, rv), Haken; zweites Add legt nichts doppelt an
    if (w === 1440 && neuester && (neuester.zentralbanken || []).some(z => (z.vorschlaege || []).length >= 2)) {
      const v = await p.evaluate(() => { const b = [...document.querySelectorAll('#repLeser .rep-zb-b')].find(x => x.querySelectorAll('.rep-vs').length >= 2); if (!b) return null;
        const vs = b.querySelectorAll('.rep-vs'); vs[0].click(); return true; });
      await p.waitForTimeout(150);
      await p.evaluate(() => { const b = [...document.querySelectorAll('#repLeser .rep-zb-b')].find(x => x.querySelectorAll('.rep-vs').length >= 2); b.querySelectorAll('.rep-vs')[1].click(); });
      await p.waitForTimeout(150);
      await p.evaluate(() => { const b = [...document.querySelectorAll('#repLeser .rep-zb-b')].find(x => x.querySelector('.rep-vs.on')); b.querySelector('.rep-vs-add').click(); });
      await p.waitForTimeout(400);
      const e = await p.evaluate(() => ({ n: resNotes().filter(n => n.rv && n.cb && n.cb.m && n.cb.s).length, da: document.querySelectorAll('#repLeser .rep-vs.da').length, imSnap: snap().includes('"rv"') }));
      if (!v || e.n !== 2 || e.da !== 2) fail('C VORSCHLAG', `nach Add: ${e.n} Notizen, ${e.da} Haken (erwartet 2/2)`);
      if (!e.imSnap) fail('C VORSCHLAG', 'uebernommene Punkte nicht im gespeicherten Stand (Sync)');
      const n2 = await p.evaluate(() => { berZbUebernehmen(resNotes().filter(n => n.rv).map(n => ({ id: n.rv, ccy: n.cb.b, s: n.cb.s, b: n.bias, t: n.title, m: n.cb.m }))); return resNotes().filter(n => n.rv).length; });
      if (n2 !== 2) fail('C VORSCHLAG', `zweites Add legt doppelt an (${n2})`);
    }
    // 942 Download: Knopf aktiv, liefert eine echte PDF-Datei
    if (w === 1440) {
      const k = await p.evaluate(() => { const b = document.getElementById('repPdfBtn'); return b ? { dis: b.disabled, t: b.textContent } : null; });
      if (!k || k.dis) fail('D DOWNLOAD', `Knopf fehlt oder gesperrt: ${k && k.t}`);
      else {
        const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }).catch(() => null), p.click('#repPdfBtn')]);
        let kopf = ''; if (dl) { try { const f = await dl.path(); kopf = fs.readFileSync(f).slice(0, 4).toString(); } catch (e) { } }
        if (kopf !== '%PDF') fail('D DOWNLOAD', dl ? `Datei ${dl.suggestedFilename()} ist keine PDF` : 'kein Download nach Klick');
      }
    }
    if (errs.length) fail(`C JS ${w}`, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  if (F.length) { console.log('REPORTS FEHLER' + (GEGENPROBE ? ' (Gegenprobe)' : '') + ':\n  ' + F.join('\n  ')); process.exit(1); }
  console.log(`Reports ok: ${idx.berichte.length} Berichte belegt, Abbruch ohne Quelle, laedt erst beim Oeffnen, Leiste, Deckblaetter, Fenster, Logo, Zeilen, PDF + Download, 390 px`);
})().catch(e => { console.log('REPORTS FEHLER: ' + e.message); process.exit(1); });
