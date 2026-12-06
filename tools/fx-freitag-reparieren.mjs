// ══ EINMALIGE REPARATUR: FX-FREITAGE + YAHOO-SOMMERZEILEN (Nutzer 2026-12-06, VERSION-CHECK-866) ══════
// Nutzer (iPad-Screenshot NZD Basket 6M): "da sind teilweise zwischen den Kerzen weisse Luecken. Ich glaube,
// das muessten die Wochenenden sein ... Mach einfach die Freitagskerze direkt neben die Montagskerze."
// GEMESSEN: es waren keine Wochenenden (die Achse zaehlt seit 2026-09-13 nur Werktage), sondern FEHLENDE
// FREITAGE - der Korb braucht alle 7 Waehrungen, und allen 7 Yahoo-FX-Reihen fehlte derselbe Tag.
//   (1) Yahoo-Backfill datierte nach UTC. Im britischen Sommer beginnt Yahoos FX-Tageskerze um 23:00 UTC
//       am VORTAG -> Montag stand unter Sonntag, ..., Freitag unter Donnerstag, der Freitag fehlte
//       (EUR 2025-07-13 So 1.16821 = Montag; jeder Sommer seit 2023, 101 Sonntage je Reihe).
//   (2) tools/sitzung-reparieren.mjs (850) behielt Zeilen OHNE OHLC nur VOR der ersten OHLC-Zeile
//       (2026-06-08) - die Freitage dazwischen waren reine Schluss-Zeilen und wurden geloescht
//       (EUR 04.09. 1.1613 stand im Commit davor cb3d54b3, danach nicht mehr).
// Reparatur je Reihe (EUR GBP CHF JPY CAD AUD NZD; USD = Dollar-Index hatte keinen Fehler):
//   a) fehlende Werktage ab der ersten OHLC-Zeile aus dem Stand vor 850 (pd_vor850.json) zurueckholen
//   b) reine Schluss-Zeilen VOR der ersten OHLC-Zeile, deren Datum um 23:00 UTC in London schon der
//      Folgetag ist (Sommerzeit) -> einen Tag spaeter (der Tag, zu dem Yahoos Kerze gehoert)
//   c) Wochenend-Zeilen weg (FX-Sitzung: Wochenende -> Freitag, tools/sitzung.cjs)
// Idempotent: nach dem Lauf gibt es keine Yahoo-Sonntage mehr - (b) verschiebt dann nichts.
//   node tools/fx-freitag-reparieren.mjs <pd_vor850.json> [--schreiben]
import fs from 'fs';
const IDS = ['EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'NZD'];
const wt = d => new Date(d + 'T12:00:00Z').getUTCDay();
const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const londonTag = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const sommer = d => londonTag(Date.parse(d + 'T23:00:00Z')) !== d;   // 23:00 UTC ist in London schon morgen
export function reparieren(series, vor) {
  const ohlc = series.filter(r => Array.isArray(r) && r.length >= 5);
  const erst = ohlc.length ? ohlc[0][0] : '9999';
  // Yahoo-Zeilen = reine Schluss-Zeilen VOR der ersten TradingView-OHLC-Zeile (im Stand vor 850 frueher
  // als heute: 850 hat TV-Zeilen davor zu reinen Schluss-Zeilen gemacht - die sind richtig datiert).
  const vorOhlc = (vor || []).find(r => Array.isArray(r) && r.length >= 5);
  const tvAb = vorOhlc && vorOhlc[0] < erst ? vorOhlc[0] : erst;
  const m = new Map(series.map(r => [r[0].slice(0, 10), r]));
  const st = { zurueck: 0, verschoben: 0, weg: 0 };
  // b) jede Yahoo-Zeile im britischen Sommer gehoert zum Folgetag (absteigend: nichts ueberschreibt sich).
  const yahoo = series.filter(r => r[0] < tvAb && r.length < 5).map(r => r[0].slice(0, 10)).sort().reverse();
  // Schon repariert (keine Yahoo-Sonntage mehr) -> nichts verschieben; sonst waere ein zweiter Lauf ein neuer Fehler
  const ungeprueft = yahoo.some(d => wt(d) === 0);
  const neu = new Map(m);
  yahoo.forEach(d => {
    if (!ungeprueft || !sommer(d) || wt(d) === 5 || wt(d) === 6) return;
    const z = plus(d, 1);
    if (neu.has(z)) return;
    const r = neu.get(d); neu.delete(d); neu.set(z, [z, ...r.slice(1)]); st.verschoben++;
  });
  // a) Freitage (und andere Werktage) ab der ersten OHLC-Zeile aus dem Stand vor 850
  if (vor) vor.forEach(r => {
    const d = r[0].slice(0, 10);
    if (d < erst || wt(d) === 0 || wt(d) === 6 || neu.has(d)) return;
    neu.set(d, r.slice()); st.zurueck++;
  });
  // c) Wochenende raus
  [...neu.keys()].forEach(d => { if (wt(d) === 0 || wt(d) === 6) { neu.delete(d); st.weg++; } });
  return { series: [...neu.values()].sort((a, b) => a[0] < b[0] ? -1 : 1), st };
}
if (process.argv[1] && process.argv[1].endsWith('fx-freitag-reparieren.mjs')) {
  const pd = JSON.parse(fs.readFileSync('price_data.json', 'utf8'));
  const vor = process.argv[2] && !process.argv[2].startsWith('--') ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : {};
  IDS.forEach(id => {
    const s = pd[id] && pd[id].series; if (!Array.isArray(s)) return;
    const r = reparieren(s, vor[id] && vor[id].series);
    console.log(id, s.length, '->', r.series.length, JSON.stringify(r.st));
    pd[id].series = r.series;
  });
  if (process.argv.includes('--schreiben')) { fs.writeFileSync('price_data.json', JSON.stringify(pd)); console.log('price_data.json geschrieben'); }
}
