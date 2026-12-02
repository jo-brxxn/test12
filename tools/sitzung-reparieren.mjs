// ══ EINMALIGE REPARATUR: FX + Dollar-Index seit Beginn der OHLC-Zeilen (13.09.) nach Handelssitzung ══
// Nutzer 2026-12-02 ("Ja, reparieren"). Vor 850 schrieb der Workflow jeden Kurs unter das UTC-Datum
// des Laufs (siehe tools/sitzung.cjs). Zeilen derselben Sitzung tragen dieselbe Eroeffnung - daran
// werden sie wieder zusammengefasst:
//   Sitzungsdatum = letzter Werktag der Gruppe (Wochenend-Zeilen sind Freitags-Kopien),
//   Schluss       = Eroeffnung der Folgesitzung, wenn die Folgesitzung der naechste Werktag ist
//                   (durchgehender Markt; nicht ueber das Wochenende), sonst letzter Stand,
//   verlorene Sitzung (vom Folgelauf ueberschrieben) -> nur ihr Schluss = Eroeffnung der Folgesitzung.
// Zeilen ohne OHLC (Yahoo-Backfill davor) bleiben unberuehrt. Idempotent: eine schon reparierte
// Reihe hat keine Gruppen mit mehreren Werktagen mehr und ergibt dieselbe Reihe.
//   node tools/sitzung-reparieren.mjs [--schreiben]
import fs from 'fs';
const IDS = ['USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'NZD'];
const wt = d => new Date(d + 'T12:00:00Z').getUTCDay();
const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const naechsterWerktag = d => { let x = plus(d, 1); while (wt(x) === 0 || wt(x) === 6) x = plus(x, 1); return x; };
const vorigerWerktag = d => { let x = plus(d, -1); while (wt(x) === 0 || wt(x) === 6) x = plus(x, -1); return x; };
export function reparieren(series) {
  const alt = series.filter(r => !(Array.isArray(r) && r.length >= 5));
  const neu = series.filter(r => Array.isArray(r) && r.length >= 5);
  if (!neu.length) return series;
  const gr = [];
  neu.forEach(r => { const g = gr[gr.length - 1]; if (g && Math.abs(r[2] - g.o) < 1e-12) g.rows.push(r); else gr.push({ o: r[2], rows: [r] }); });
  gr.forEach(g => { const w = g.rows.filter(r => wt(r[0]) !== 0 && wt(r[0]) !== 6); g.last = (w.length ? w : g.rows)[(w.length ? w : g.rows).length - 1]; g.d = g.last[0]; });
  // Gruppe nur aus einer Wochenend-Zeile (Sonntag nach dem Wechsel) -> gehoert zum Montag
  gr.forEach(g => { if (wt(g.d) === 0 || wt(g.d) === 6) g.d = naechsterWerktag(g.d); });
  const out = new Map();
  gr.forEach((g, i) => {
    const hi = Math.max(...g.rows.map(r => r[3])), lo = Math.min(...g.rows.map(r => r[4]));
    let c = g.last[1];
    const n = gr[i + 1];
    if (n) {
      if (naechsterWerktag(g.d) === n.d && wt(n.d) !== 1) c = n.o;          // durchgehend, nicht ueber das Wochenende
      else if (naechsterWerktag(g.d) < n.d) {                                 // dazwischen fehlt eine Sitzung
        const fehlt = vorigerWerktag(n.d);
        if (wt(n.d) !== 1 && !out.has(fehlt)) out.set(fehlt, [fehlt, n.o]);
      }
    }
    out.set(g.d, [g.d, c, g.o, Math.max(hi, c, g.o), Math.min(lo, c, g.o)]);
  });
  const erst = neu[0][0];
  return alt.filter(r => r[0] < erst).concat([...out.values()].sort((a, b) => a[0] < b[0] ? -1 : 1));
}
if (process.argv[1] && process.argv[1].endsWith('sitzung-reparieren.mjs')) {
  const pd = JSON.parse(fs.readFileSync('price_data.json', 'utf8'));
  IDS.forEach(id => { const s = pd[id] && pd[id].series; if (!Array.isArray(s)) return; const r = reparieren(s); console.log(id, s.length, '->', r.length, 'Zeilen'); pd[id].series = r; });
  if (process.argv.includes('--schreiben')) { fs.writeFileSync('price_data.json', JSON.stringify(pd)); console.log('price_data.json geschrieben'); }
}
