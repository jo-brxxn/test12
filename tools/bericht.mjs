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
  AVGO: 'Broadcom', ORCL: 'Oracle', PLTR: 'Palantir', CRWV: 'CoreWeave',
  MU: 'Micron', TSM: 'TSMC', JPM: 'JPMorgan', BAC: 'Bank of America', GS: 'Goldman Sachs', MS: 'Morgan Stanley',
  SPCX: 'SpaceX', RKLB: 'Rocket Lab', ASTS: 'AST SpaceMobile', LUNR: 'Intuitive Machines', PL: 'Planet Labs' };
const reihe = {}; Object.keys(P).forEach(k => { const m = new Map(); (P[k].series || []).forEach(z => m.set(z[0], z[1])); reihe[k] = m; });
// letzter Schluss bis einschliesslich Tag d
const schluss = (k, d) => { const m = reihe[k]; if (!m) return null; let best = null; for (const [t, v] of m) if (t <= d && (!best || t > best[0])) best = [t, v]; return best; };
const pct = (k, von, bis) => { const a = schluss(k, von), b = schluss(k, bis); if (!a || !b || a[0] === b[0]) return null; return +((b[1] / a[1] - 1) * 100).toFixed(2); };
function staerke(von, bis) {
  const r = { USD: 0 };
  for (const c of FX) { const a = schluss(c, von), b = schluss(c, bis); if (!a || !b) return null; let l = Math.log(b[1] / a[1]) * 100; if (P[c].invert) l = -l; r[c] = l; }
  const m = Object.values(r).reduce((s, x) => s + x, 0) / 8; const o = {}; Object.keys(r).forEach(c => o[c] = +(r[c] - m).toFixed(2)); return o;
}
// 951: Ausblick (outlook) - von/bis = kommende Woche (Deckblatt), Bewegungen/Niveaus/Platzhalter aus der Basis-Woche
// E.basis {von,bis} (letzte abgeschlossene Woche = "Into the week"); ohne basis wie bisher von/bis.
const B = (E.basis && E.basis.von && E.basis.bis) ? E.basis : { von: E.von, bis: E.bis };
const S = staerke(B.von, B.bis);
if (!S) { console.error('FX-Staerke: Kurse fehlen fuer', B.von, B.bis); process.exit(1); }
const bewegung = (a, von = B.von, bis = B.bis, st = S) => (a === 'USD' || FX.includes(a)) ? { m: st[a], art: 'basket' } : { m: pct(a, von, bis), art: 'pct' };
// Vortag = letzter Handelstag vor d (Referenz EUR fuer FX, sonst die eigene Reihe)
const vortag = (k, d) => { const m = reihe[(k === 'USD' || FX.includes(k)) ? 'EUR' : k]; let best = null;
  // 2026-12-26: Sonntags-Kurs (GOLD, OIL ...) ist kein Vortagesschluss - wie in kursReihe(); sonst Montag GOLD -1.96 % statt -1.05 %
  const we = t => !['BTC', 'ETH', 'SOL'].includes(k) && [0, 6].includes(new Date(t + 'T00:00:00Z').getUTCDay());
  for (const t of m.keys()) if (t < d && !we(t) && (!best || t > best)) best = t; return best; };
const tagBewegung = (a, d) => { const v = vortag(a, d); if (!v) return { m: null, art: 'pct' }; const st = (a === 'USD' || FX.includes(a)) ? staerke(v, d) : null; return bewegung(a, v, d, st); };

// Quellen: Titel-Anfang -> Schlagzeile
const N1 = LESEN('news_archiv.json'), N2 = LESEN('news_data.json');
const NEWS = [].concat(Array.isArray(N1.headlines) ? N1.headlines : Object.values(N1.headlines || {}), N2.items || N2.headlines || N2);
const fehlt = [];
// 938: Beim Neubau eines Berichts sind manche Schlagzeilen schon aus dem rollenden Feed gefallen (17.12.: "Tech rally lifts
// shares ..." am 18.12. weg -> Abbruch, Bericht nicht mehr baubar). Quellen, die beim ersten Bau belegt wurden (stehen im
// gebauten reports/<id>.json mit URL + Datum), gelten weiter - neue Zeilen brauchen weiterhin einen Feed-/Web-Beleg.
const ALT = (() => { const o = []; try { const alt = JSON.parse(fs.readFileSync('reports/' + E.id + '.json', 'utf8'));
  JSON.stringify(alt, (k, v) => { if (v && typeof v === 'object' && typeof v.t === 'string' && typeof v.u === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v.d || '')) o.push(v); return v; }); } catch (e) {} return o; })();
// Quelle = Titel-Anfang einer Feed-Schlagzeile ODER (seit 930) ein Web-Beleg {t,s,u,d} aus der Recherche - immer mit URL + Datum
const quelle = t => {
  if (t && typeof t === 'object') { if (!/^https?:\/\//.test(t.u || '') || !t.t || !t.s || !/^\d{4}-\d{2}-\d{2}$/.test(t.d || '')) { fehlt.push('Web-Quelle unvollstaendig: ' + JSON.stringify(t)); return null; } return { t: t.t, s: t.s, d: t.d, u: t.u, web: true }; }
  const x = NEWS.find(n => n.t.startsWith(t)) || ALT.find(n => n.t.startsWith(t)); if (!x) { fehlt.push(t); return null; } return { t: x.t, s: x.s, d: String(x.d).slice(0, 10), u: x.u }; };
// Niveaus fuer Setups (930): Kurs in Marktnotierung, Kreuzkurse aus den USD-Reihen, Schlusskurs-Basis bis E.bis
const usdWert = k => { const m = new Map(); for (const z of P[k].series) m.set(z[0], P[k].invert ? 1 / z[1] : z[1]); return m; };
function kursReihe(spec) {
  // 2026-12-21: Sonntags-Kurs (Futures-Oeffnung, z. B. GOLD 20.12.) ist kein Handelstag -> {mv:}/Setup-1D sonst gegen Sonntag
  // statt Freitag (GOLD -1.94 % statt -1.02 %). Krypto handelt 7 Tage und bleibt vollstaendig.
  if (!spec.includes('/')) { if (!P[spec]) return null; const krypto = ['BTC', 'ETH', 'SOL'].includes(spec);
    return new Map(P[spec].series.filter(z => krypto || ![0, 6].includes(new Date(z[0] + 'T00:00:00Z').getUTCDay())).map(z => [z[0], z[1]])); }
  const [b, q] = spec.split('/'); if ((b !== 'USD' && !P[b]) || (q !== 'USD' && !P[q])) return null;
  const B = b === 'USD' ? null : usdWert(b), Q = q === 'USD' ? null : usdWert(q), m = new Map();
  for (const d of (B || Q).keys()) { const vb = B ? B.get(d) : 1, vq = Q ? Q.get(d) : 1; if (vb && vq) m.set(d, vb / vq); }
  return m;
}
const stellen = x => x >= 1000 ? 0 : x >= 100 ? 2 : x >= 10 ? 3 : x >= 2 ? 4 : 5;
function niveaus(spec) {
  const m = kursReihe(spec); if (!m) { fehlt.push('Kursreihe fehlt: ' + spec); return null; }
  const d = [...m.keys()].filter(x => x <= B.bis).sort(), v = d.map(x => m.get(x)), n = v.length; if (n < 61) { fehlt.push('Kursreihe zu kurz: ' + spec); return null; }
  const st = stellen(v[n - 1]), f = x => +x.toFixed(st), w = k => v.slice(-k), pc = k => +((v[n - 1] / v[n - 1 - k] - 1) * 100).toFixed(2);
  return { stand: d[n - 1], last: f(v[n - 1]), d1: pc(1), d5: pc(5), d20: pc(20), l10: f(Math.min(...w(10))), h10: f(Math.max(...w(10))), l20: f(Math.min(...w(20))), h20: f(Math.max(...w(20))), l60: f(Math.min(...w(60))), h60: f(Math.max(...w(60))) };
}
// {h20} {l10} {last} ... im Setup-Text -> gerechneter Wert (kein getipptes Niveau)
const fuell = (t, nv) => String(t).replace(/\{(last|h10|l10|h20|l20|h60|l60)\}/g, (a, k) => { if (!nv || nv[k] == null) { fehlt.push('Platzhalter ' + a); return a; } return String(nv[k]); });
// Termine: Waehrung + Name (+ optional Tag) -> Werte
const KAL = (() => { const out = []; try { LESEN('ff_calendar.json').forEach(e => out.push({ t: e.date, c: e.country, n: e.title, a: e.actual, f: e.forecast, p: e.previous })); } catch (e) {}
  for (const j of new Set([B.von.slice(0, 4), B.bis.slice(0, 4), E.von.slice(0, 4), E.bis.slice(0, 4)])) { try { LESEN(`cal_hist/${j}.json`).ev.forEach(z => out.push({ t: z[0], c: z[1], n: z[2], a: z[4], f: z[5], p: z[6] })); } catch (e) {} }
  return out; })();
const termin = x => {
  const ab = x.tag || B.von, bis = x.tag || B.bis;
  const k = KAL.filter(e => e.c === x.ccy && e.n === x.name && String(e.t).slice(0, 10) >= ab && String(e.t).slice(0, 10) <= bis && e.a !== '' && e.a != null);
  if (!k.length) { fehlt.push(`Termin ${x.ccy} ${x.name} ${ab}..${bis}`); return null; }
  const e = k.sort((p, q) => String(q.t).localeCompare(String(p.t)))[0];
  return { ccy: x.ccy, name: x.name, zeit: (/[+-]\d\d:\d\d$/.test(e.t) ? new Date(e.t).toISOString() : String(e.t)).slice(0, 16).replace('Z', ''), a: e.a, f: e.f || '', p: e.p || '', b: x.b || '', note: x.note || '' };
};

// ── 932 ZAHLEN IN KLAMMERN (Nutzer 2026-12-17: "wenn du da in den Berichten Bewegungen beschreibst, beziehungsweise Daten,
// dann bitte ganz kurz in Klammern Actual, Forecast, Previous ... Oder wenn Yields fallen oder steigen ... den Eintageswert")
// Der Entwurf schreibt Platzhalter, das Skript setzt die echten Werte ein (Regel 4 - nichts getippt):
//   {rel:USD|CPI y/y}            -> (A 3.7% · F 3.6% · P 3.5%)     letzter Termin im Berichtszeitraum; |YYYY-MM-DD = genau der Tag
//   {y:USD|10Y}  {y:GBP|2Y}      -> (4.94%, 1D −1.20%)             Rendite am Tag + Veraenderung zum Vortag in % des Werts
//                                  (938, Nutzer 2026-12-17: "yields in Prozent die Änderung so ist es auch auf trading view")
//   {mv:EUR/GBP} {mv:GOLD}       -> (+0.31%)                       Schluss zu Vortags-Schluss; Waehrung allein = vs Korb
// Tag = Berichtsende (E.bis), mit |YYYY-MM-DD ein anderer.
const BOND = (() => { try { return LESEN('bond_data.json'); } catch (e) { return {}; } })();
const vz = (x, st = 2) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(st);
function relWert(ccy, name, tag) {
  const k = KAL.filter(e => e.c === ccy && e.n === name && (tag ? String(e.t).slice(0, 10) === tag : String(e.t).slice(0, 10) >= B.von && String(e.t).slice(0, 10) <= B.bis) && e.a !== '' && e.a != null);
  if (!k.length) return null;
  const e = k.sort((p, q) => String(q.t).localeCompare(String(p.t)))[0];
  return `(A ${e.a} · F ${e.f || '—'} · P ${e.p || '—'})`;
}
function yWert(ccy, lz, tag) {
  const r = BOND[ccy] && BOND[ccy][lz + ' Bond Yield']; if (!r || !Array.isArray(r.series)) return null;
  const z = r.series.filter(x => x[0] <= (tag || B.bis)).sort((a, b) => a[0] < b[0] ? -1 : 1); if (z.length < 2) return null;
  const [d1, v1] = z[z.length - 1], v0 = z[z.length - 2][1]; if (tag && d1 !== tag) return null;
  return `(${(+v1).toFixed(2)}%, 1D ${vz((v1 / v0 - 1) * 100)}%)`;
}
function mvWert(spec, tag) {
  const d = tag || B.bis;
  if (spec === 'USD' || FX.includes(spec)) { const v = vortag(spec, d); const st = v && staerke(v, d); return st ? `(${vz(st[spec])}% vs basket)` : null; }
  const m = kursReihe(spec); if (!m) return null;
  const t = [...m.keys()].filter(x => x <= d).sort(); if (t.length < 2 || t[t.length - 1] !== d) return null;
  return `(${vz((m.get(t[t.length - 1]) / m.get(t[t.length - 2]) - 1) * 100)}%)`;
}
const zahlenEin = t => typeof t !== 'string' ? t : t.replace(/\{(rel|y|mv):([^}|]+)(?:\|([^}|]+))?(?:\|(\d{4}-\d{2}-\d{2}))?\}/g, (a, art, x, y, tag) => {
  // rel: x=Waehrung, y=Name; y: x=Waehrung, y=Laufzeit; mv: x=Asset/Paar, y=Tag
  let w = null;
  if (art === 'rel') w = relWert(x, y, tag);
  else if (art === 'y') w = yWert(x, y, tag);
  else w = mvWert(x, /^\d{4}-\d{2}-\d{2}$/.test(y || '') ? y : tag);
  if (!w) { fehlt.push('Platzhalter ohne Wert: ' + a); return a; }
  return w;
});
const tief = o => Array.isArray(o) ? o.map(tief) : (o && typeof o === 'object') ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'q' ? v : tief(v)])) : zahlenEin(o);
// Handgetippte Daten-Vergleiche ("4.8% vs 4.9% expected") sind verboten -> {rel:...}
const GETIPPT = /\d(?:\.\d+)?\s*%?\*{0,2}\s+vs\.?\s+[−-]?\d/;
JSON.stringify(E, (k, v) => { if (typeof v === 'string' && k !== 'u' && GETIPPT.test(v)) fehlt.push('Getippter Daten-Vergleich (statt {rel:...}): ' + v); return v; });

// 944: Ids je Waehrung fortlaufend ueber alle Eintraege (Sitzung + Reden derselben Bank im selben Bericht) - die
// erste Bank behaelt ihre bisherigen Ids, damit schon uebernommene Punkte weiter als 'Added' erkannt werden.
const vorher = (alle, zi) => alle.slice(0, zi).filter(x => x.ccy === alle[zi].ccy).reduce((n, x) => n + (x.vorschlaege || []).length, 0);
const out0 = {
  v: 1, id: E.id, typ: E.typ, datum: E.datum, von: E.von, bis: E.bis, ...(E.basis ? { basis: B } : {}), stand: E.stand, erstellt: new Date().toISOString(),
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
  zentralbanken: (E.zentralbanken || []).map((z, zi, alle) => ({ bank: z.bank, ccy: z.ccy, tag: z.tag || '', entscheid: z.entscheid, lesart: z.lesart || 'in line',
    erwartet: z.erwartet || [], gesagt: z.gesagt || [], markt: z.markt || [], folge: z.folge || [], q: (z.q || []).map(quelle).filter(Boolean),
    // 932 Vorschlaege fuer die Central-bank-Karte (Nutzer 2026-12-17: "nach jeder Pressekonferenz ... Vorschlag ... zu
    // Stichpunkten ... die ich anklicken kann ... und die werden dann da rein uebernommen"): Saeule s, Richtung b aus Sicht
    // der Bank-Waehrung, Sitzung = Tag des Entscheids. Id fest, damit "schon uebernommen" erkannt wird.
    sitzung: z.sitzung || '', vorschlaege: (z.vorschlaege || []).map((v, i) => ({ id: `${E.id}_${z.ccy}_${i + 1 + vorher(alle, zi)}`, s: v.s, b: v.b || 'neu', t: v.t })) })),
  analyse: (E.analyse || []).map(x => ({ titel: x.titel, b: x.b || 'neutral', p: x.p || [], q: (x.q || []).map(quelle).filter(Boolean) })),
  setups: (E.setups || []).map(x => { const nv = niveaus(x.paar); const f = arr => (arr || []).map(t => fuell(t, nv));
    return { paar: x.paar, richtung: x.richtung, titel: x.titel, niveau: nv, these: f(x.these), trigger: f(x.trigger), bestaetigung: f(x.bestaetigung), ungueltig: f(x.ungueltig), fortsetzung: f(x.fortsetzung), termine: f(x.termine), q: (x.q || []).map(quelle).filter(Boolean) }; }),
  termine: (E.termine || []).map(termin).filter(Boolean),
  weiter: E.weiter || [], beobachten: E.beobachten || [],
};
const out = tief(out0);
// Jede Zeile braucht einen Beleg - ausser sie sagt ausdruecklich, dass es keinen gibt (ohneQuelle: Bewegung im Sog der Gruppe)
out.abschnitte.forEach(ab => ab.zeilen.forEach(z => { if (!z.q.length && !z.ohneQuelle) fehlt.push(`Zeile ohne Quelle: ${ab.titel} / ${z.t}`); }));
if (String(E.kernsatz || '').split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length > 25) fehlt.push('Kernsatz > 25 Woerter (kein Fliesstext, Regel 10)');
out.zentralbanken.forEach(z => { if (!z.q.length) fehlt.push(`Zentralbank ohne Quelle: ${z.bank}`); });
out.zentralbanken.forEach(z => { if (!z.vorschlaege.length) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(z.sitzung)) fehlt.push(`Vorschlaege ohne Sitzungstag: ${z.bank}`);
  z.vorschlaege.forEach(v => { if (!['infl', 'arb', 'wirt', 'allg'].includes(v.s)) fehlt.push(`Vorschlag ohne gueltige Saeule (infl/arb/wirt/allg): ${z.bank} / ${v.t}`);
    if (!['bull', 'bear', 'neu'].includes(v.b)) fehlt.push(`Vorschlag ohne Richtung: ${z.bank} / ${v.t}`); if (!String(v.t || '').trim()) fehlt.push(`Vorschlag ohne Text: ${z.bank}`); }); });
out.analyse.forEach(x => { if (!x.q.length) fehlt.push(`Analyse ohne Quelle: ${x.titel}`); });
out.setups.forEach(x => { if (!['long', 'short'].includes(x.richtung)) fehlt.push(`Setup ohne Richtung: ${x.paar}`); if (!x.ungueltig.length) fehlt.push(`Setup ohne Invalidierung: ${x.paar}`); });
if (fehlt.length) { console.error('ABBRUCH - nicht gefunden:\n  ' + fehlt.join('\n  ')); process.exit(1); }
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(`reports/${E.id}.json`, JSON.stringify(out));
let idx = { v: 1, berichte: [] }; try { idx = LESEN('reports/index.json'); } catch (e) {}
const altEintrag = idx.berichte.find(b => b.id === E.id);   // 944: pdf-Feld beim Neubau behalten (BERICHT_OHNE_PDF)
idx.berichte = idx.berichte.filter(b => b.id !== E.id);
// 942: Titel/Kernsatz aus dem GEBAUTEN Bericht (Platzhalter eingesetzt) - bis 941 stand hier der Rohtext des Entwurfs,
// das Deckblatt 30 Nov - 4 Dec zeigte "{rel:USD|Non Farm Payrolls}" statt (A -6K · F 90K · P 144K).
idx.berichte.push({ id: E.id, typ: E.typ, datum: E.datum, von: E.von, bis: E.bis, titel: out.titel, ton: E.ton, kernsatz: out.kernsatz, ...(altEintrag && altEintrag.pdf ? { pdf: altEintrag.pdf } : {}) });
idx.berichte.sort((a, b) => (b.datum + b.typ).localeCompare(a.datum + a.typ));
idx.stand = out.erstellt;
fs.writeFileSync('reports/index.json', JSON.stringify(idx, null, 1));
// 944: Vorschlaege fuer die Central-bank-Karte aus ALLEN Berichten sammeln -> zb_vorschlaege.json (die Karte zeigt sie).
if (fs.existsSync('tools/zb-vorschlaege.mjs')) try { const { spawnSync } = await import('child_process'); spawnSync(process.execPath, ['tools/zb-vorschlaege.mjs'], { stdio: 'inherit' }); } catch (e) { console.error('[bericht] zb-vorschlaege:', e.message); }
console.log(`[bericht] ${E.id}: ${out.abschnitte.reduce((s, a) => s + a.zeilen.length, 0)} Zeilen, ${out.termine.length} Termine, Quellen ok`);
// 942: PDF gleich mitbauen (tools/bericht-pdf.mjs, A4, Logo-Kopf + Seitenzahl je Seite). Nur im Repo (index.html da);
// check/berichte.js B ruft dieses Skript in einem leeren Ordner auf. Schlaegt der Druck fehl: Bericht bleibt, Exit 2.
if (fs.existsSync('index.html') && !process.env.BERICHT_OHNE_PDF) {
  const { spawnSync } = await import('child_process');
  const r = spawnSync(process.execPath, ['tools/bericht-pdf.mjs', E.id], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('[bericht] PDF fehlt - node tools/bericht-pdf.mjs ' + E.id + ' erneut ausfuehren'); process.exit(2); }
}
