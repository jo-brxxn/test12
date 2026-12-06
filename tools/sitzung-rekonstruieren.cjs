// ══ KURSE AUS DER GIT-HISTORIE NACH HANDELSSITZUNG NEU AUFBAUEN (854) ══════════════════════════════
// Nutzer 2026-12-05: "Korrigiere auch alle Fehler ... bei den nicht korrigierten Kursdaten. Stell sicher,
// dass alles richtig ist und richtiger Tag."
// 850 hat nur FX + Dollar-Index repariert, und zwar aus dem Endstand der Datei (je Tag nur der letzte
// Schnappschuss). GEMESSEN 2026-12-05 (Werktage seit 14.09. mit der Eroeffnung des Vortags):
//   GOLD 13, SILVER 13, OIL 14, COPPER/NATGAS 3, PLATINUM 2, IRONORE 5, NIKKEI 1, SP500/NAS/Aktien 3,
//   NZD-Anleihen 10. Zusaetzlich verlorene Sitzungen: SP500 01.12. (o 7368,47) stand nirgends - die
//   Zeile 01.12. war eine Kopie vom 30.11., die echte Sitzung wurde am 02.12. vor Boersenbeginn unter
//   dem 02.12. abgelegt und spaeter ueberschrieben. Ursache auch nach 850: ein Lauf VOR Handelsbeginn
//   bekommt vom Scanner noch den Balken des Vortags, datierte ihn aber auf heute.
// Weg: jeder Workflow-Commit seit 12.09. ist ein Schnappschuss (Zeit = Commit-Zeit, Balken = die in
// diesem Commit neu geschriebene Zeile). Schnappschuesse mit derselben Eroeffnung = dieselbe Sitzung.
//   Sitzungsdatum = sitzungVon(Markt, erster Schnappschuss der Gruppe)
//     = tools/sitzung.cjs sitzungsTag(markt, t, {boerse:true}) - dieselbe Regel wie der Workflow seit 854
//   Hoch/Tief/Schluss = letzter Schnappschuss; durchgehende Maerkte (fx, cme, krypto): Schluss = Eroeffnung
//   der Folgesitzung (nicht ueber das Wochenende) - exakt wie zeileSetzen.
//   Springt der Scanner auf einen aelteren Balken zurueck (NIKKEI 23.11., Feiertag: kurz ein Balken,
//   dann wieder der vom 20.11.), gelten die Gruppen dazwischen als Fehllieferung.
//   Einpreisige Gruppe (h = l, ein Schnappschuss, z. B. MSFT 19.11. 09:51 UTC vorboerslich) verliert
//   gegen eine echte Gruppe desselben Tages.
//   node tools/sitzung-rekonstruieren.cjs [--schreiben]   (braucht die Git-Historie ab 12.09.)
'use strict';
const { execSync } = require('child_process');
const fs = require('fs');
const S = require('./sitzung.cjs');
const ANLEIHE = S.ANLEIHE_MARKT;
const durchgehend = m => m === 'fx' || m === 'cme';
const sitzungVon = (markt, t) => S.sitzungsTag(markt, Date.parse(t), { boerse: true });
function rekon(snaps, markt) {
  const gr = [], weg = [];
  for (const s of snaps) {
    const g = gr[gr.length - 1];
    // derselbe Balken: gleiche Eroeffnung, Hoch/Tief koennen nur wachsen
    if (g && Math.abs(s.o - g.o) < 1e-12 && s.hi >= g.last.hi - 1e-12 && s.lo <= g.last.lo + 1e-12) { g.rows.push(s); g.last = s; continue; }
    // Rueckfall auf einen der letzten 3 Balken (exakt derselbe Balken: Eroeffnung, Hoch, Tief) -> Gruppen
    // dazwischen waren Fehllieferungen
    const gleich = x => Math.abs(x.o - s.o) < 1e-12 && Math.abs(x.last.hi - s.hi) < 1e-12 && Math.abs(x.last.lo - s.lo) < 1e-12;
    const j = gr.findIndex((x, i) => i >= gr.length - 4 && i < gr.length - 1 && gleich(x));
    if (j >= 0) { weg.push(...gr.splice(j + 1).map(x => x.rows[0].t)); gr[j].rows.push(s); gr[j].last = s; continue; }
    gr.push({ o: s.o, rows: [s], last: s });
  }
  const m = new Map(), konf = [];
  for (const g of gr) {
    g.d = sitzungVon(markt, g.rows[0].t);
    g.flach = g.rows.length === 1 && g.last.hi === g.last.lo;
    const a = m.get(g.d);
    if (a) { konf.push(g.d + ' (' + a.rows[0].t.slice(5, 16) + ' o ' + a.o + ' / ' + g.rows[0].t.slice(5, 16) + ' o ' + g.o + ')'); if (g.flach && !a.flach) continue; }
    m.set(g.d, g);
  }
  const gs = [...m.values()].sort((a, b) => a.d < b.d ? -1 : 1);
  const rows = gs.map((g, i) => {
    let c = g.last.c; const n = gs[i + 1];
    if ((durchgehend(markt) && n && S.wochentag(n.d) !== 1 && S.naechsterWerktag(g.d) === n.d) || (markt === 'krypto' && n && S.plusTage(g.d, 1) === n.d)) c = n.o;
    return [g.d, c, g.o, Math.max(g.last.hi, c, g.o), Math.min(g.last.lo, c, g.o)];
  });
  return { rows, konf, weg };
}
function schnappschuesse(datei, reihen) {
  const log = execSync(`git log --reverse --format='%H %cI %s' --since=2026-09-12 HEAD -- ${datei}`, { maxBuffer: 1e8 }).toString().trim().split('\n');
  let vor = {}; const sn = {};
  for (const z of log) {
    const [h, t, ...s] = z.split(' ');
    let j; try { j = JSON.parse(execSync(`git show ${h}:${datei}`, { maxBuffer: 1e8 }).toString()); } catch (e) { continue; }
    const r = reihen(j);
    if (/Update FF calendar/.test(s.join(' '))) for (const k in r) {
      const alt = new Map((vor[k] || []).map(e => [e[0], JSON.stringify(e)]));
      const neu = r[k].filter(e => e.length >= 5 && e[0] >= '2026-09-12' && alt.get(e[0]) !== JSON.stringify(e));
      if (!neu.length) continue;
      // 857: ein Lauf, der vor einer Reparatur gestartet war, schrieb seine ALTE Fassung zurueck (93f947c1,
      // 05.12. 23:46) - viele alte Zeilen auf einmal geaendert. Das ist kein Schnappschuss eines Balkens.
      const maxD = neu.reduce((a, b) => a[0] > b[0] ? a : b)[0];
      if (neu.filter(e => S.plusTage(e[0], 6) < maxD).length > 2) continue;
      const e = neu.reduce((a, b) => a[0] > b[0] ? a : b);
      (sn[k] = sn[k] || []).push({ t, d: e[0], c: +e[1], o: +e[2], hi: +e[3], lo: +e[4] });
    }
    vor = r;
  }
  return sn;
}
// Reihe ersetzen: alles vor dem ersten Schnappschuss bleibt, ab dort nur die rekonstruierten Sitzungen
// (ab = frueheres von erster Sitzung und Datum, unter dem der erste Schnappschuss stand: IRONORE 19.11.
// war der Balken des 20.11., unter dem 19.11. abgelegt)
function einsetzen(series, rows, alsText, erstD) {
  if (!rows.length) return series;
  const ab = erstD && erstD < rows[0][0] ? erstD : rows[0][0];
  const f = x => alsText ? String(Number(x.toPrecision(7))) : x;
  return series.filter(e => e[0] < ab).concat(rows.map(r => alsText ? [r[0], f(r[1]), f(r[2]), f(r[3]), f(r[4])] : r));
}
module.exports = { rekon, sitzungVon, schnappschuesse, einsetzen };
if (require.main === module) {
  const schreiben = process.argv.includes('--schreiben');
  // price_data.json: alle Reihen mit OHLC
  const pd = JSON.parse(fs.readFileSync('price_data.json', 'utf8'));
  const snP = schnappschuesse('price_data.json', j => { const o = {}; for (const k in j) if (j[k] && Array.isArray(j[k].series)) o[k] = j[k].series; return o; });
  for (const k in snP) {
    if (!pd[k]) continue;
    const r = rekon(snP[k], S.preisMarkt(k));
    const vorher = pd[k].series.length;
    pd[k].series = einsetzen(pd[k].series, r.rows, false, snP[k][0].d);
    console.log(k.padEnd(9), S.preisMarkt(k).padEnd(6), vorher, '->', pd[k].series.length, r.konf.length ? 'gleicher Tag: ' + r.konf.join(',') : '', r.weg.length ? 'Fehllieferung: ' + r.weg.join(',') : '');
  }
  // bond_data.json: nur Reihen, die OHLC-Zeilen tragen (TradingView); Werte als Text
  const bd = JSON.parse(fs.readFileSync('bond_data.json', 'utf8'));
  const snB = schnappschuesse('bond_data.json', j => { const o = {}; for (const c in j) if (j[c] && typeof j[c] === 'object') for (const n in j[c]) if (j[c][n] && Array.isArray(j[c][n].series)) o[c + '|' + n] = j[c][n].series; return o; });
  for (const k in snB) {
    const [c, n] = k.split('|'); const s = bd[c] && bd[c][n] && bd[c][n].series;
    if (!s || s.filter(e => e.length >= 5).length < 10) continue;   // nur dauerhaft OHLC gefuehrte Reihen
    const r = rekon(snB[k], ANLEIHE[c] || 'us');
    const vorher = s.length;
    bd[c][n].series = einsetzen(s, r.rows, true, snB[k][0].d);
    console.log(k.padEnd(22), ANLEIHE[c], vorher, '->', bd[c][n].series.length, r.konf.length ? 'gleicher Tag: ' + r.konf.join(',') : '', r.weg.length ? 'Fehllieferung: ' + r.weg.join(',') : '');
  }
  if (schreiben) { fs.writeFileSync('price_data.json', JSON.stringify(pd)); fs.writeFileSync('bond_data.json', JSON.stringify(bd)); console.log('geschrieben'); }
}
