// ── DATENUEBERRASCHUNGEN (945) ──
// Nutzer 2026-12-18 (Punkt 2 der KI-Liste, "Nummer 2 kannst du auch umsetzen"): "Weicht ein Release stark vom
// Forecast ab (z. B. mehr als 1,5 Standardabweichungen der eigenen Historie), kommt eine Meldung mit den betroffenen
// Assets und der Score-Aenderung."
// Reine Rechnung, keine KI, nichts geschaetzt (Regel 4):
//   Ueberraschung = Actual - Forecast. Massstab = Standardabweichung derselben Differenz in der EIGENEN Historie dieser
//   Reihe (gleiche Waehrung + gleicher Titel, cal_hist/ 2016-heute, bis 60 letzte Termine, mindestens 8). Ohne
//   Forecast oder ohne genug Historie -> keine Einstufung (kein Ersatzwert).
// Ergebnis: ueberraschungen.json { stand, schwelle, tage, liste:[{t,ccy,name,imp,a,f,p,d,sd,z,n}] } - alle Releases
// der letzten 7 Tage mit |z| >= 1.5, neueste zuerst. Richtung fuer die Waehrung setzt die App (LOWER_IS_BETTER_RE).
//   node tools/ueberraschung.mjs        (laeuft im Workflow update-ff-calendar.yml nach dem Kalender-Archiv)
import fs from 'fs';
const SCHWELLE = 1.5, TAGE = 7, MIN_N = 8, MAX_N = 60;
const zahl = v => {
  if (v == null) return null; const s = String(v).trim().replace(/,/g, ''); if (!s || /none|n\/a|^-$/i.test(s)) return null;
  const m = /^([+-−]?\d*\.?\d+)\s*([KMBT%]?)/i.exec(s.replace('−', '-')); if (!m) return null;
  const f = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2].toUpperCase()] || 1; const x = parseFloat(m[1]) * f; return isFinite(x) ? x : null;
};
const ev = [];   // [iso, ccy, name, impact, a, f, p]
for (const f of fs.readdirSync('cal_hist').filter(f => /^\d{4}\.json$/.test(f)).sort()) {
  try { JSON.parse(fs.readFileSync('cal_hist/' + f, 'utf8')).ev.forEach(z => ev.push({ t: z[0], c: z[1], n: z[2], imp: z[3], a: z[4], f: z[5], p: z[6] })); } catch (e) { }
}
let ff = []; try { ff = JSON.parse(fs.readFileSync('ff_calendar.json', 'utf8')); } catch (e) { }
ff.forEach(e => ev.push({ t: e.date, c: e.country, n: e.title, imp: e.impact, a: e.actual, f: e.forecast, p: e.previous, ff: true }));
// Doppelte (Archiv + aktueller Kalender) zusammenlegen: gleicher Tag + Reihe, der Kalender gewinnt
const tag = t => String(t).slice(0, 10);
const wichtig = i => i === 1 || i === 0 || i === 'High' || i === 'Medium';
const IMP = i => (i === 1 || i === 'High') ? 'High' : 'Medium';
const map = new Map();
ev.forEach(e => { if (!e.c || !e.n || !e.t) return; const k = e.c + '|' + e.n + '|' + tag(e.t); const alt = map.get(k); if (!alt || e.ff) map.set(k, e); });
const reihe = new Map();
[...map.values()].forEach(e => { const a = zahl(e.a), f = zahl(e.f); if (a == null || f == null) return; const k = e.c + '|' + e.n; (reihe.get(k) || reihe.set(k, []).get(k)).push({ ...e, av: a, fv: f, d: a - f }); });
reihe.forEach(l => l.sort((x, y) => String(x.t).localeCompare(String(y.t))));
const grenze = new Date(Date.now() - TAGE * 864e5).toISOString().slice(0, 10), heute = new Date().toISOString();
const liste = [];
reihe.forEach((l, k) => {
  l.forEach((e, i) => {
    if (tag(e.t) < grenze || String(e.t) > heute) return;
    if (!wichtig(e.imp)) return;   // nur High/Medium (Archiv: 1/0, Kalender: 'High'/'Medium')
    const hist = l.slice(Math.max(0, i - MAX_N), i).map(x => x.d);
    if (hist.length < MIN_N) return;
    const mw = hist.reduce((s, x) => s + x, 0) / hist.length;
    const sd = Math.sqrt(hist.reduce((s, x) => s + (x - mw) ** 2, 0) / (hist.length - 1));
    if (!(sd > 0)) return;
    const z = e.d / sd;
    if (Math.abs(z) < SCHWELLE) return;
    liste.push({ t: String(e.t).slice(0, 16), ccy: e.c, name: e.n, imp: IMP(e.imp), a: String(e.a), f: String(e.f), p: String(e.p || ''), d: +e.d.toPrecision(4), sd: +sd.toPrecision(4), z: +z.toFixed(2), n: hist.length });
  });
});
// Dieselbe Veroeffentlichung unter zwei Titeln (Building Permits / Building Permits Prel): einmal, die laengere Historie
const ein = new Map(); liste.forEach(x => { const k = x.ccy + '|' + x.t.slice(0, 10) + '|' + x.a + '|' + x.f; const alt = ein.get(k); if (!alt || x.n > alt.n) ein.set(k, x); });
liste.length = 0; liste.push(...ein.values());
liste.sort((x, y) => y.t.localeCompare(x.t));
fs.writeFileSync('ueberraschungen.json', JSON.stringify({ stand: heute, schwelle: SCHWELLE, tage: TAGE, liste }));
console.log(`ueberraschungen.json: ${liste.length} Releases mit |z| >= ${SCHWELLE} in ${TAGE} Tagen (${reihe.size} Reihen mit Forecast)`);
liste.slice(0, 12).forEach(x => console.log(`  ${x.t} ${x.ccy} ${x.name}: A ${x.a} F ${x.f} z ${x.z} (n ${x.n})`));
