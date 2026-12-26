// ══ HANDELSSITZUNG STATT UTC-DATUM (Nutzer 2026-12-02, VERSION-CHECK-850) ══════════════════════
// Anlass: GBP/CAD im Trade-Fenster widersprach TradingView. GEMESSEN: der stuendliche Workflow legte
// jeden Kurs unter dem UTC-Kalenderdatum des Laufs ab. Ein FX-Tag endet aber um 17:00 New York
// (22:00 UTC im Winter, 21:00 im Sommer). Der letzte Lauf eines UTC-Tages nach dem Wechsel schrieb
// darum schon Eroeffnung/Hoch/Tief der NAECHSTEN Sitzung unter das alte Datum (GBP/USD 24.11.:
// Spanne 0,06 %, Eroeffnung 1,31142 = Sitzung 25.11.), die eigentliche Sitzung ging verloren.
// Folge: GBP/CAD 01.12. in der App 1,8636, TradingView 1,85776.
//
// sitzungsTag(markt, t) = Datum der Handelssitzung, zu der der Zeitpunkt t gehoert - so, wie
// TradingView die Tageskerze datiert. Wochenende -> Freitag (ausser Krypto): nach Handelsschluss am
// Freitag liefert der Scanner bis Sonntag die fertige Freitagskerze.
'use strict';
const ZONE = {
  fx: 'America/New_York',      // + 7 h: Wechsel 17:00 New York (FX, Dollar-Index, TVC-Metalle)
  cme: 'America/New_York',     // wie fx, plus CME-Feiertage (854)
  us: 'America/New_York', ca: 'America/Toronto',
  uk: 'Europe/London', eu: 'Europe/Berlin', ch: 'Europe/Zurich',
  jp: 'Asia/Tokyo', au: 'Australia/Sydney', nz: 'Pacific/Auckland', sg: 'Asia/Singapore',
  krypto: 'UTC',
};
function tagIn(zone, t) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t));
  const g = k => p.find(x => x.type === k).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}
function plusTage(d, n) { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function wochentag(d) { return new Date(d + 'T12:00:00Z').getUTCDay(); }
// ── 854: Boersen-Regeln (opt.boerse) ─────────────────────────────────────────────────────────────
// GEMESSEN 2026-12-05 an 322 Workflow-Commits: ein Lauf VOR Handelsbeginn bekommt vom Scanner noch den
// Balken des Vortags (SP500 03.12. 14:10 UTC = Kopie vom 02.12.; die echte Sitzung 01.12. ging so ganz
// verloren). Mit opt.boerse gilt darum: vor Handelsbeginn (Ortszeit) -> voriger Werktag.
// Fruehester neuer Balken in den Daten: US 09:52, DAX 09:27, GB-Anleihen 08:27, CH 08:14, NZ 08:22 Ortszeit.
// SGX-Eisenerz (sg): die Abendsitzung gehoert zum naechsten Handelstag - Wechsel zwischen 20:34 (alter
// Balken) und 22:39 Singapur (neuer) gemessen -> ab 21:00 naechster Werktag, Wochenende -> Montag.
// CME-Futures (cme = Oel, Kupfer, Erdgas): wie fx, aber CME-Feiertage haben keinen Handelstag - der
// Handel von Thanksgiving zaehlt zum Freitag (GEMESSEN: OIL/COPPER/NATGAS ein Balken von Mi 18:00 bis Fr).
const BEGINN = { us: 570, ca: 570, eu: 540, uk: 480, ch: 480, jp: 540, nz: 480, au: 600 };   // Minuten Ortszeit
const CME_FREI = new Set(['2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24']);
function minutenIn(zone, t) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
  return +p.find(x => x.type === 'hour').value * 60 + +p.find(x => x.type === 'minute').value;
}
const istWE = d => wochentag(d) % 6 === 0;
function naechsterWerktag(d) { let x = plusTage(d, 1); while (istWE(x)) x = plusTage(x, 1); return x; }
function vorigerWerktag(d) { let x = plusTage(d, -1); while (istWE(x)) x = plusTage(x, -1); return x; }
function sitzungsTag(markt, t, opt) {
  const zeit = t == null ? Date.now() : +t;
  const zone = ZONE[markt] || 'UTC';
  const boerse = !!(opt && opt.boerse);
  let d = tagIn(zone, (markt === 'fx' || markt === 'cme') ? zeit + 7 * 3600e3 : zeit);
  if (boerse && markt === 'sg') return (istWE(d) || minutenIn(zone, zeit) >= 1260) ? naechsterWerktag(d) : d;
  if (boerse && BEGINN[markt] != null && !istWE(d) && minutenIn(zone, zeit) < BEGINN[markt]) return vorigerWerktag(d);
  if (markt !== 'krypto') { const w = wochentag(d); if (w === 6) d = plusTage(d, -1); else if (w === 0) d = plusTage(d, -2); }
  if (markt === 'cme') while (CME_FREI.has(d) || istWE(d)) d = naechsterWerktag(d);
  return d;
}
// Vorige Sitzung, deren Schluss die Eroeffnung von `tag` ist (nur durchgehende Maerkte):
// FX innerhalb der Woche (Montag nicht: zwischen Freitag und Montag liegt das Wochenende), Krypto jeden Tag.
function vorigeSitzungDurchgehend(markt, tag) {
  if (markt === 'krypto') return plusTage(tag, -1);
  if (markt === 'fx' || markt === 'cme') { const w = wochentag(tag); return w >= 2 && w <= 5 ? plusTage(tag, -1) : null; }
  return null;
}
// Asset-Id (price_data.json) -> Markt
const PREIS_MARKT = {
  USD: 'fx', EUR: 'fx', GBP: 'fx', CHF: 'fx', JPY: 'fx', CAD: 'fx', AUD: 'fx', NZD: 'fx',
  GOLD: 'fx', SILVER: 'fx', PLATINUM: 'fx', COPPER: 'cme', OIL: 'cme', NATGAS: 'cme', IRONORE: 'sg',
  BTC: 'krypto', ETH: 'krypto', SOL: 'krypto',
  DAX: 'eu', NIKKEI: 'jp',
};
function preisMarkt(id) { return PREIS_MARKT[id] || 'us'; }   // Indizes/Aktien der USA
// Anleihen: Datum der eigenen Boerse
const ANLEIHE_MARKT = { USD: 'us', EUR: 'eu', GBP: 'uk', CHF: 'ch', JPY: 'jp', CAD: 'ca', AUD: 'au', NZD: 'nz' };
// Rohstoffe (commodity_data.json)
const ROHSTOFF_MARKT = { IRON: 'sg', COAL: 'eu', DAIRY: 'nz', GOLD: 'fx', OIL: 'fx', GAS: 'eu', LNG: 'fx' };
// Zeile [Datum, Schluss, (Open, High, Low)] der Sitzung `tag` schreiben; bei durchgehenden Maerkten
// den Schluss der vorigen Sitzung auf die Eroeffnung dieser Sitzung setzen (exakt wie TradingView).
// 854: derselbe Balken unter einem neuen Datum (Feiertag, Scanner vor Handelsbeginn) -> die vorige Zeile
// wird aktualisiert statt eine Kopie anzulegen. Derselbe Balken = gleiche Eroeffnung und Hoch/Tief
// umschliessen den alten Stand (ein Balken kann nur wachsen). NIKKEI 23.11. (Feiertag) und SP500 26.11.
// (Thanksgiving) standen so als Kopie in der Datei. Nicht bei SGX (sg): 0,05er-Ticks, gleiche
// Eroeffnung kommt dort echt vor; die 21:00-Regel trennt die Sitzungen.
function selberBalken(alt, neu) {
  if (!alt || alt.length < 5 || neu.length < 5) return false;
  // 2026-12-26: price_data.json speichert Open/High/Low auf 7 Stellen gerundet, der Scanner liefert mehr (NAS, RUSSELL)
  // -> ohne gleiches Runden galt der Feiertagsbalken vom 25.12. als neue Sitzung.
  const n = x => Number(Number(x).toPrecision(7));
  return Math.abs(n(alt[2]) - n(neu[2])) < 1e-12 && n(neu[3]) >= n(alt[3]) - 1e-12 && n(neu[4]) <= n(alt[4]) + 1e-12;
}
// SGX: nur ein in allen vier Werten gleicher Balken (mit Spanne) ist eine Kopie - IRONORE 25.12. stand auch unter 28.12.
function balkenKopie(alt, neu) {
  if (!alt || alt.length < 5 || neu.length < 5) return false;
  const n = x => Number(Number(x).toPrecision(7));
  return n(neu[3]) > n(neu[4]) && [1, 2, 3, 4].every(i => n(alt[i]) === n(neu[i]));
}
function zeileSetzen(series, markt, tag, zeile) {
  let s = (Array.isArray(series) ? series : []).filter(e => e && e[0] !== tag);
  {
    const vorZ = s.filter(e => e[0] < tag).pop();
    if (vorZ && (markt === 'sg' ? balkenKopie : selberBalken)(vorZ, zeile) && vorZ[0] >= plusTage(tag, -5)) { tag = vorZ[0]; zeile = [tag].concat(zeile.slice(1)); s = s.filter(e => e[0] !== tag); }
  }
  const o = zeile.length >= 5 ? Number(zeile[2]) : NaN;
  const vor = vorigeSitzungDurchgehend(markt, tag);
  if (vor && isFinite(o) && o > 0) {
    const i = s.findIndex(e => e && e[0] === vor);
    if (i >= 0 && !s.some(e => e && e[0] === tag)) {
      const e = s[i].slice(); e[1] = typeof e[1] === 'string' ? String(o) : o;
      if (e.length >= 5) { e[3] = Math.max(Number(e[3]), o); e[4] = Math.min(Number(e[4]), o); if (typeof s[i][3] === 'string') { e[3] = String(e[3]); e[4] = String(e[4]); } }
      s[i] = e;
    }
  }
  s.push(zeile);
  s.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return s;
}
module.exports = { selberBalken, naechsterWerktag, vorigerWerktag, BEGINN, CME_FREI, sitzungsTag, tagIn, plusTage, wochentag, vorigeSitzungDurchgehend, preisMarkt, PREIS_MARKT, ANLEIHE_MARKT, ROHSTOFF_MARKT, zeileSetzen };
