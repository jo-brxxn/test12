// ══ RISK SENTIMENT: acht Risiko-/Stress-Reihen fuer die Dashboard-Karte ═══════════
// Nutzer 2026-11-29/30: "was es fuer gute Risk-Sentiment-Indikatoren gibt ... neue Karte ... aktuellen
// Wert ... die Extremwerte ... Diagramm, wo die Extremwerte markiert sind ... Historie ... jeden Tag
// updaten, automatisch, und ... einmalig die Historie". Rueckfrage: ALLE umschaltbar; Extreme aus der
// eigenen Historie (oberste/unterste 5 % aller Tage).
// Gemessen per Sonde (probe-risk-indices.yml, 2026-11-30) - erreichbar vom GitHub-Laeufer:
//   OFR FSI      financialresearch.gov fsi.csv        taeglich ab 2000
//   ECB CISS     data-api.ecb.europa.eu (SS_CIN)       taeglich ab 1980
//   NFCI         chicagofed.org nfci-data-series-csv   woechentlich ab 1971 - Datei endet 2026-04-24 (veraltet -> stale)
//   VIX, VIX3M, SKEW  cdn.cboe.com *_History.csv       taeglich ab 1990 / 2009 / 1990
//   MOVE, AUD/JPY     Yahoo chart API (period1, 1d)    taeglich ab 2002 / 2003
//   St. Louis Fed FSI: NICHT erreichbar (FRED/DBnomics Zeitueberschreitung) -> nicht dabei.
// Ausgabe risk_sentiment.json: je Reihe letzter Wert, Vorwert, 5-%/95-%-Grenze, Min/Max, Perzentil des
// aktuellen Werts, Verlauf (letzte 3 Jahre taeglich, davor ein Wert je Woche). Nie geschaetzt (Regel 4):
// faellt eine Quelle aus, bleibt ihr letzter Stand aus der Datei - mit seinem echten Datum.
// Holt neu, wenn der letzte Stand aelter als 6 h ist (der Workflow laeuft zweimal je Stunde).
// Aufruf: node tools/risiko.mjs [--probe] [--force]
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const PROBE = process.argv.includes('--probe'), FORCE = process.argv.includes('--force');
const DATEI = 'risk_sentiment.json';
async function hol(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return await r.text();
}
const iso = (m, d, y) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function csvZeilen(t) { return t.split(/\r?\n/).filter(Boolean).map(z => z.split(',')); }
function sortiert(pts) {
  const m = new Map(); pts.forEach(([d, v]) => { if (d && isFinite(v)) m.set(d, v); });
  return [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1);
}
async function cboe(sym) {   // DATE (MM/DD/YYYY), ..., CLOSE  bzw. DATE, SKEW
  const z = csvZeilen(await hol(`https://cdn.cboe.com/api/global/us_indices/daily_prices/${sym}_History.csv`));
  const kopf = z[0].map(s => s.trim().toUpperCase()), sp = kopf.indexOf('CLOSE') >= 0 ? kopf.indexOf('CLOSE') : kopf.length - 1;
  return sortiert(z.slice(1).map(r => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((r[0] || '').trim()); return m ? [iso(m[1], m[2], m[3]), +r[sp]] : [null, NaN]; }));
}
async function yahoo(sym) {
  const jetzt = Math.floor(Date.now() / 1000);
  const j = JSON.parse(await hol(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=946684800&period2=${jetzt}&interval=1d`));
  const r = j.chart.result[0], ts = r.timestamp, cl = r.indicators.quote[0].close;
  return sortiert(ts.map((t, i) => [new Date(t * 1000).toISOString().slice(0, 10), cl[i] == null ? NaN : +cl[i]]));
}
// hoch: 'angst' = hoher Wert heisst Stress/Angst; 'risikoan' = hoher Wert heisst Risikofreude (AUD/JPY)
const REIHEN = {
  ofr: { name: 'OFR Financial Stress', kurz: 'OFR FSI', gruppe: 'stress', hoch: 'angst', takt: 'd', einheit: '', stellen: 2,
    quelle: 'US Office of Financial Research', link: 'https://www.financialresearch.gov/financial-stress-index/',
    was: '33 market variables · credit, equity valuation, funding, safe assets, volatility · 0 = average stress',
    async hol() { const z = csvZeilen(await hol('https://www.financialresearch.gov/financial-stress-index/data/fsi.csv')); return sortiert(z.slice(1).map(r => [/^\d{4}-\d{2}-\d{2}$/.test(r[0]) ? r[0] : null, +r[1]])); } },
  ciss: { name: 'ECB Systemic Stress (CISS)', kurz: 'ECB CISS', gruppe: 'stress', hoch: 'angst', takt: 'd', einheit: '', stellen: 3,
    quelle: 'European Central Bank', link: 'https://data.ecb.europa.eu/data/datasets/CISS',
    was: 'Euro area · money, bond, equity, FX markets and banks · 0 = no stress, 1 = maximum',
    async hol() {
      const z = csvZeilen(await hol('https://data-api.ecb.europa.eu/service/data/CISS/D.U2.Z0Z.4F.EC.SS_CIN.IDX?format=csvdata&detail=dataonly'));
      const k = z[0], d = k.indexOf('TIME_PERIOD'), v = k.indexOf('OBS_VALUE');
      return sortiert(z.slice(1).map(r => [/^\d{4}-\d{2}-\d{2}$/.test(r[d]) ? r[d] : null, +r[v]]));
    } },
  nfci: { name: 'Chicago Fed NFCI', kurz: 'NFCI', gruppe: 'stress', hoch: 'angst', takt: 'w', einheit: '', stellen: 2,
    quelle: 'Federal Reserve Bank of Chicago', link: 'https://www.chicagofed.org/research/data/nfci/current-data',
    was: '105 measures of financial conditions · positive = tighter than average, negative = looser',
    async hol() { const z = csvZeilen(await hol('https://www.chicagofed.org/-/media/publications/nfci/nfci-data-series-csv.csv')); return sortiert(z.slice(1).map(r => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(r[0] || ''); return m ? [iso(m[1], m[2], m[3]), +r[1]] : [null, NaN]; })); } },
  vix: { name: 'VIX', kurz: 'VIX', gruppe: 'markt', hoch: 'angst', takt: 'd', einheit: '', stellen: 2,
    quelle: 'Cboe', link: 'https://www.cboe.com/tradable_products/vix/',
    was: 'Expected 30-day volatility of the S&P 500 · equity fear gauge', async hol() { return cboe('VIX'); } },
  move: { name: 'MOVE', kurz: 'MOVE', gruppe: 'markt', hoch: 'angst', takt: 'd', einheit: '', stellen: 1,
    quelle: 'ICE BofA via Yahoo Finance', link: 'https://finance.yahoo.com/quote/%5EMOVE/',
    was: 'Expected volatility of US Treasuries · bond market fear gauge', async hol() { return yahoo('^MOVE'); } },
  vixkurve: { name: 'VIX term structure', kurz: 'VIX / VIX3M', gruppe: 'markt', hoch: 'angst', takt: 'd', einheit: '', stellen: 3,
    quelle: 'Cboe (VIX ÷ VIX3M)', link: 'https://www.cboe.com/tradable_products/vix/term_structure/',
    was: 'Short-term vs 3-month fear · above 1 = acute panic (curve inverted)',
    async hol() { const [a, b] = await Promise.all([cboe('VIX'), cboe('VIX3M')]); const m = new Map(b); return a.filter(([d]) => m.get(d) > 0).map(([d, v]) => [d, v / m.get(d)]); } },
  skew: { name: 'SKEW', kurz: 'SKEW', gruppe: 'markt', hoch: 'angst', takt: 'd', einheit: '', stellen: 1,
    quelle: 'Cboe', link: 'https://www.cboe.com/us/indices/dashboard/skew/',
    was: 'Price of protection against an S&P 500 crash · high = tail-risk hedging', async hol() { return cboe('SKEW'); } },
  audjpy: { name: 'AUD/JPY', kurz: 'AUD/JPY', gruppe: 'markt', hoch: 'risikoan', takt: 'd', einheit: '', stellen: 2,
    quelle: 'Yahoo Finance', link: 'https://finance.yahoo.com/quote/AUDJPY%3DX/',
    was: 'Classic FX risk barometer · rising = risk-on, falling = risk-off', async hol() { return yahoo('AUDJPY=X'); } },
};
function quantil(sortVals, q) { const i = (sortVals.length - 1) * q, a = Math.floor(i), b = Math.ceil(i); return sortVals[a] + (sortVals[b] - sortVals[a]) * (i - a); }
const rund = (v, n) => +(+v).toFixed(n);
function auswerten(def, pts) {
  if (pts.length < 50) throw new Error('nur ' + pts.length + ' Werte');
  const vals = pts.map(p => p[1]).slice().sort((a, b) => a - b), n = def.stellen + 1;
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  const min = pts.reduce((m, p) => p[1] < m[1] ? p : m), max = pts.reduce((m, p) => p[1] > m[1] ? p : m);
  const pct = Math.round(vals.filter(v => v <= last[1]).length / vals.length * 100);
  // Verlauf: letzte 3 Jahre jeder Wert, davor der letzte Wert je Kalenderwoche (Datei klein halten)
  const grenze = new Date(Date.now() - 3 * 365.25 * 864e5).toISOString().slice(0, 10), woche = new Map(), h = [];
  pts.forEach(p => { if (p[0] >= grenze) h.push(p); else { const d = new Date(p[0] + 'T00:00:00Z'), k = Math.floor((d.getTime() / 864e5 + 3) / 7); woche.set(k, p); } });
  const verlauf = [...woche.values(), ...h].map(([d, v]) => [d, rund(v, n)]);
  const alterTage = (Date.now() - Date.parse(last[0] + 'T00:00:00Z')) / 864e5;
  return {
    last: [last[0], rund(last[1], n)], prev: prev ? [prev[0], rund(prev[1], n)] : null,
    p5: rund(quantil(vals, 0.05), n), p95: rund(quantil(vals, 0.95), n),
    min: [min[0], rund(min[1], n)], max: [max[0], rund(max[1], n)], pct, n: pts.length, ab: pts[0][0],
    stale: alterTage > (def.takt === 'w' ? 21 : 7), h: verlauf,
  };
}
let alt = {};
try { alt = JSON.parse(fs.readFileSync(DATEI, 'utf8')); } catch (e) { }
if (!PROBE && !FORCE && alt.updated && Date.now() - Date.parse(alt.updated) < 6 * 3600e3) {
  console.log(`[risk] Stand ${alt.updated} juenger als 6 h - nichts zu tun`); process.exit(0);
}
const out = { updated: new Date().toISOString(), method: 'Extremes = lowest / highest 5 % of all observations of each series', ind: {} };
for (const [id, def] of Object.entries(REIHEN)) {
  const meta = { name: def.name, kurz: def.kurz, gruppe: def.gruppe, hoch: def.hoch, takt: def.takt, quelle: def.quelle, link: def.link, was: def.was };
  try {
    const e = auswerten(def, await def.hol());
    out.ind[id] = Object.assign(meta, e);
    console.log(`[risk] ${id}: ${e.last[0]} ${e.last[1]} · p5 ${e.p5} p95 ${e.p95} · Perzentil ${e.pct} · ${e.n} Werte ab ${e.ab} · Verlauf ${e.h.length}${e.stale ? ' · VERALTET' : ''}`);
  } catch (err) {
    const v = alt.ind && alt.ind[id];
    console.log(`[risk] ${id}: ${err.message}` + (v ? ` - letzter Stand bleibt (${v.last && v.last[0]})` : ' - kein Vorstand'));
    if (v) out.ind[id] = Object.assign({}, v, meta, { stale: v.stale || (Date.now() - Date.parse(v.last[0] + 'T00:00:00Z')) / 864e5 > (def.takt === 'w' ? 21 : 7) });
  }
}
if (PROBE) { console.log('[risk] Probe - nichts geschrieben, Groesse waere', JSON.stringify(out).length, 'Zeichen'); process.exit(0); }
if (!Object.keys(out.ind).length) { console.log('[risk] keine einzige Reihe - Datei bleibt'); process.exit(1); }
fs.writeFileSync(DATEI, JSON.stringify(out));
console.log('[risk] geschrieben:', Object.keys(out.ind).join(', '), '·', JSON.stringify(out).length, 'Zeichen');
