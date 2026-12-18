// ── CENTRAL-BANK-VORSCHLAEGE (944) ──────────────────────────────────────
// Nutzer 2026-12-18: Notenbank-Karten nach Sitzung/Protokoll/Rede automatisch mit Stichpunkten je Saeule vorbefuellen,
// per Klick uebernehmen, alle letzten Sitzungen nachholen. Prueft:
//  A  zb_vorschlaege.json enthaelt JEDEN Vorschlag aller Berichte (gleiche Id, Sitzung, Saeule), Ids eindeutig,
//     jede der 8 Banken hat mindestens eine Sitzung (Backfill).
//  B  Browser: JPY-Karte hat den Knopf "Suggested", das Fenster listet die Sitzungen, Auswahl + "Add" legt je Punkt
//     eine Zentralbank-Notiz mit rv an, der Punkt steht danach als "Added" und der Zaehler sinkt.
// Gegenprobe --gegenprobe: ein Vorschlag fehlt in der Datei (A rot) und der Uebernehmen-Weg ist abgeklemmt (B rot).
const fs = require('fs');
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GP = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
(async () => {
  const zb = JSON.parse(fs.readFileSync('zb_vorschlaege.json', 'utf8'));
  const inDatei = new Map(); const ids = [];
  Object.entries(zb.ccy || {}).forEach(([c, l]) => l.forEach(s => s.v.forEach(v => { ids.push(v.id); inDatei.set(v.id, { c, m: s.m, s: v.s }); })));
  if (GP) inDatei.delete(ids[0]);
  if (new Set(ids).size !== ids.length) fail('A DOPPELT', 'Vorschlags-Id mehrfach');
  for (const f of fs.readdirSync('reports').filter(f => /^\d{4}-\d{2}-\d{2}-[a-z]+\.json$/.test(f))) {
    const r = JSON.parse(fs.readFileSync('reports/' + f, 'utf8'));
    (r.zentralbanken || []).forEach(z => (z.vorschlaege || []).forEach(v => {
      const x = inDatei.get(v.id);
      if (!x) fail('A FEHLT', `${v.id} (${z.bank}) nicht in zb_vorschlaege.json - node tools/zb-vorschlaege.mjs`);
      else if (x.c !== z.ccy || x.m !== z.sitzung || x.s !== v.s) fail('A ABWEICHUNG', `${v.id}: ${JSON.stringify(x)} statt ${z.ccy}/${z.sitzung}/${v.s}`);
    }));
  }
  ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'].forEach(c => { if (!(zb.ccy[c] || []).length) fail('A BACKFILL', `keine Sitzung fuer ${c}`); });
  // ── B Browser ──
  const { chromium } = require(PW); const { wartenBisDatenDa } = require('./warten.js');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(x => document.getElementById(x)?.remove()); gotoSym('JPY'); });
  await p.waitForFunction(() => document.querySelector('.zb-card .zb-vs-btn'), null, { timeout: 15000 }).catch(() => { });
  const vor = await p.evaluate(() => { const k = document.querySelector('.zb-card .zb-vs-btn'); return k ? +k.querySelector('b').textContent : null; });
  if (vor == null) fail('B KNOPF', 'kein "Suggested" in der JPY-Karte');
  else {
    await p.click('.zb-card .zb-vs-btn'); await p.waitForTimeout(500);
    const tage = await p.$$eval('#zbVsBody .zb-a-tag', e => e.length);
    if (tage < 1) fail('B FENSTER', 'keine Sitzung im Fenster');
    const offen = await p.$$('#zbVsBody .rep-vs:not(.da)');
    if (!offen.length) fail('B FENSTER', 'kein offener Punkt');
    else {
      await offen[0].click(); if (GP) await p.evaluate(() => document.getElementById('zbVsAdd').removeAttribute('onclick')); await p.click('#zbVsAdd'); await p.waitForTimeout(400);
      await p.evaluate(() => { if (document.getElementById('mZbVs').style.display === 'none') document.querySelector('.zb-card .zb-vs-btn').click(); }); await p.waitForTimeout(400);
      const r = await p.evaluate(() => ({ da: document.querySelectorAll('#zbVsBody .rep-vs.da').length, rv: (window.research && research.notes || []).filter(n => n.rv && n.cb && n.cb.b === 'JPY').length, nach: +document.querySelector('.zb-card .zb-vs-btn b').textContent }));
      if (!r.da) fail('B ADD', 'Punkt nicht als Added markiert');
      if (!GP && !r.rv) fail('B ADD', 'keine Notiz mit rv angelegt');
      if (r.nach !== vor - 1) fail('B ZAEHLER', `Zaehler ${vor} -> ${r.nach}`);
    }
  }
  if (perr.length) fail('JS', perr.slice(0, 3).join(' | '));
  await b.close();
  if (GP) { if (F.some(f => f.startsWith('A')) && F.some(f => f.startsWith('B'))) { console.log(`zbvorschlaege --gegenprobe: ok (rot wie erwartet, ${F.length})`); process.exit(0); } console.log('zbvorschlaege --gegenprobe: FEHLER - bleibt gruen\n  ' + F.join('\n  ')); process.exit(1); }
  if (F.length) { console.log('zbvorschlaege: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log(`zbvorschlaege: ok (${ids.length} Vorschlaege, ${Object.keys(zb.ccy).length} Banken, Uebernehmen im Fenster)`);
})();
