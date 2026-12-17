// ── BERICHTE BAUEN (Reports, seit 2026-12-17, 928) ──
// Nutzer 2026-12-17: "für jeden Tag ... diesen Report schreiben ... unterteilt in die Asset-Kategorien und immer eine
// klare Struktur" + Wochen-Abschluss (Samstag), Ausblick (Samstag), Wochenend-Update (Sonntag).
//
// Ablauf: Claude schreibt NUR Text in reports/entwurf/<id>.json (Ursachen, Stichpunkte, Quellen als Titel-Anfang
// einer Schlagzeile aus news_data.json / news_archiv.json, Termine als Waehrung + Name). Dieses Skript ergaenzt
// alles, was eine Zahl ist, aus den echten Dateien - keine Zahl wird von Hand getippt (CLAUDE.md Regel 4):
//   - Bewegung je Asset (price_data.json, Schluss von -> bis), FX als Staerke gegen den Korb der 8 Majors
//   - Termine: Actual / Forecast / Previous aus ff_calendar.json bzw. cal_hist/<Jahr>.json
//   - Quellen: Titel, Quelle, Datum, URL aus den News-Dateien (nicht gefunden = Abbruch, kein Bericht ohne Beleg)
// Ergebnis: reports/<id>.json + Eintrag in reports/index.json (neueste zuerst). Die App laedt beides erst, wenn die
// Seite Reports geoeffnet wird.
//   node tools/bericht.mjs reports/entwurf/<id>.json
import fs from 'fs';

const LESEN = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const datei = process.argv[2];
if (!datei) { console.error('Aufruf: node tools/bericht.mjs reports/entwurf/<id>.json'); process.exit(1); }
const E = LESEN(datei);
const P = LESEN('price_data.json');
const FX = ['EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'NZD'];
const NAME = { USD: 'US dollar', EUR: 'Euro', GBP: 'British pound', CHF: 'Swiss franc', JPY: 'Japanese yen', CAD: 'Canadian dollar', AUD: 'Australian dollar', NZD: 'New Zealand dollar',
  GOLD: 'Gold', SILVER: 'Silver', PLATINUM: 'Platinum', COPPER: 'Copper', IRONORE: 'Iron ore', OIL: 'Crude oil', NATGAS: 'Natural gas',
  SP500: 'S&P 500', NAS: 'Nasdaq 100', RUSSELL: 'Russell 2000', DAX: 'DAX', NIKKEI: 'Nikkei 225', BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana',
  NVDA: 'Nvidia', AMD: 'AMD', INTC: 'Intel', AAPL: 'Apple', GOOGL: 'Alphabet', MSFT: 'Microsoft', AMZN: 'Amazon', META: 'Meta', TSLA: 'Tesla',
  AVGO: 'Broadcom', ORCL: 'Oracle', PLTR: 'Palantir', CRWV: 'CoreWeave' };
const reihe = {}; Object.keys(P).forEach(k => { const m = new Map(); (P[k].series || []).forEach(z => m.set(z[0], z[1])); reihe[k] = m; });
// letzter Schluss bis einschliesslich Tag d
const schluss = (k, d) => { const m = reihe[k]; if (!m) return null; let best = null; for (const [t, v] of m) if (t <= d && (!best || t > best[0])) best = [t, v]; return best; };
const pct = (k, von, bis) => { const a = schluss(k, von), b = schluss(k, bis); if (!a || !b || a[0] === b[0]) return null; return +((b[1] / a[1] - 1) * 100).toFixed(2); };
function staerke(von, bis) {
  const r = { USD: 0 };
  for (const c of FX) { const a = schluss(c, von), b = schluss(c, bis); if (!a || !b) return null; let l = Math.log(b[1] / a[1]) * 100; if (P[c].invert) l = -l; r[c] = l; }
  const m = Object.values(r).reduce((s, x) => s + x, 0) / 8; const o = {}; Object.keys(r).forEach(c => o[c] = +(r[c] - m).toFixed(2)); return o;
}
const S = staerke(E.von, E.bis);
if (!S) { console.error('FX-Staerke: Kurse fehlen fuer', E.von, E.bis); process.exit(1); }
const bewegung = (a, von = E.von, bis = E.bis, st = S) => (a === 'USD' || FX.includes(a)) ? { m: st[a], art: 'basket' } : { m: pct(a, von, bis), art: 'pct' };
// Vortag = letzter Handelstag vor d (Referenz EUR fuer FX, sonst die eigene Reihe)
const vortag = (k, d) => { const m = reihe[(k === 'USD' || FX.includes(k)) ? 'EUR' : k]; let best = null; for (const t of m.keys()) if (t < d && (!best || t > best)) best = t; return best; };
const tagBewegung = (a, d) => { const v = vortag(a, d); if (!v) return { m: null, art: 'pct' }; const st = (a === 'USD' || FX.includes(a)) ? staerke(v, d) : null; return bewegung(a, v, d, st); };

// Quellen: Titel-Anfang -> Schlagzeile
const N1 = LESEN('news_archiv.json'), N2 = LESEN('news_data.json');
const NEWS = [].concat(Array.isArray(N1.headlines) ? N1.headlines : Object.values(N1.headlines || {}), N2.items || N2.headlines || N2);
const fehlt = [];
const quelle = t => { const x = NEWS.find(n => n.t.startsWith(t)); if (!x) { fehlt.push(t); return null; } return { t: x.t, s: x.s, d: String(x.d).slice(0, 10), u: x.u }; };
// Termine: Waehrung + Name (+ optional Tag) -> Werte
const KAL = (() => { const out = []; try { LESEN('ff_calendar.json').forEach(e => out.push({ t: e.date, c: e.country, n: e.title, a: e.actual, f: e.forecast, p: e.previous })); } catch (e) {}
  for (const j of new Set([E.von.slice(0, 4), E.bis.slice(0, 4)])) { try { LESEN(`cal_hist/${j}.json`).ev.forEach(z => out.push({ t: z[0], c: z[1], n: z[2], a: z[4], f: z[5], p: z[6] })); } catch (e) {} }
  return out; })();
const termin = x => {
  const ab = x.tag || E.von, bis = x.tag || E.bis;
  const k = KAL.filter(e => e.c === x.ccy && e.n === x.name && String(e.t).slice(0, 10) >= ab && String(e.t).slice(0, 10) <= bis && e.a !== '' && e.a != null);
  if (!k.length) { fehlt.push(`Termin ${x.ccy} ${x.name} ${ab}..${bis}`); return null; }
  const e = k.sort((p, q) => String(q.t).localeCompare(String(p.t)))[0];
  return { ccy: x.ccy, name: x.name, zeit: String(e.t).slice(0, 16).replace('Z', ''), a: e.a, f: e.f || '', p: e.p || '', b: x.b || '', note: x.note || '' };
};

const out = {
  v: 1, id: E.id, typ: E.typ, datum: E.datum, von: E.von, bis: E.bis, stand: E.stand, erstellt: new Date().toISOString(),
  titel: E.titel, ton: E.ton, kernsatz: E.kernsatz, punkte: E.punkte || [],
  kennzahlen: (E.kennzahlen || []).map(a => ({ a, name: NAME[a] || a, ...bewegung(a) })),
  staerke: Object.entries(S).sort((a, b) => b[1] - a[1]).map(([a, m]) => ({ a, m })),
  tage: (E.tage || []).map(t => ({ d: t.d, t: t.t, p: t.p || [], a: (t.a || []).map(a => ({ a, name: NAME[a] || a, ...tagBewegung(a, t.d) })), q: (t.q || []).map(quelle).filter(Boolean) })),
  abschnitte: (E.abschnitte || []).map(ab => ({
    kat: ab.kat, titel: ab.titel, kurz: ab.kurz || '',
    zeilen: ab.zeilen.map(z => {
      const as = Array.isArray(z.a) ? z.a : [z.a];
      return { a: as.map(a => ({ a, name: NAME[a] || a, ...bewegung(a) })), b: z.b, t: z.t, p: z.p || [], q: (z.q || []).map(quelle).filter(Boolean), ohneQuelle: !!z.ohneQuelle };
    }),
  })),
  termine: (E.termine || []).map(termin).filter(Boolean),
  weiter: E.weiter || [], beobachten: E.beobachten || [],
};
// Jede Zeile braucht einen Beleg - ausser sie sagt ausdruecklich, dass es keinen gibt (ohneQuelle: Bewegung im Sog der Gruppe)
out.abschnitte.forEach(ab => ab.zeilen.forEach(z => { if (!z.q.length && !z.ohneQuelle) fehlt.push(`Zeile ohne Quelle: ${ab.titel} / ${z.t}`); }));
if (fehlt.length) { console.error('ABBRUCH - nicht gefunden:\n  ' + fehlt.join('\n  ')); process.exit(1); }
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(`reports/${E.id}.json`, JSON.stringify(out));
let idx = { v: 1, berichte: [] }; try { idx = LESEN('reports/index.json'); } catch (e) {}
idx.berichte = idx.berichte.filter(b => b.id !== E.id);
idx.berichte.push({ id: E.id, typ: E.typ, datum: E.datum, von: E.von, bis: E.bis, titel: E.titel, ton: E.ton, kernsatz: E.kernsatz });
idx.berichte.sort((a, b) => (b.datum + b.typ).localeCompare(a.datum + a.typ));
idx.stand = out.erstellt;
fs.writeFileSync('reports/index.json', JSON.stringify(idx, null, 1));
console.log(`[bericht] ${E.id}: ${out.abschnitte.reduce((s, a) => s + a.zeilen.length, 0)} Zeilen, ${out.termine.length} Termine, Quellen ok`);
