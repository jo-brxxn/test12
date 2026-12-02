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
  fx: 'America/New_York',      // + 7 h: Wechsel 17:00 New York (FX, Dollar-Index, CME-Futures)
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
function sitzungsTag(markt, t) {
  const zeit = t == null ? Date.now() : +t;
  const zone = ZONE[markt] || 'UTC';
  let d = tagIn(zone, markt === 'fx' ? zeit + 7 * 3600e3 : zeit);
  if (markt !== 'krypto') { const w = wochentag(d); if (w === 6) d = plusTage(d, -1); else if (w === 0) d = plusTage(d, -2); }
  return d;
}
// Vorige Sitzung, deren Schluss die Eroeffnung von `tag` ist (nur durchgehende Maerkte):
// FX innerhalb der Woche (Montag nicht: zwischen Freitag und Montag liegt das Wochenende), Krypto jeden Tag.
function vorigeSitzungDurchgehend(markt, tag) {
  if (markt === 'krypto') return plusTage(tag, -1);
  if (markt === 'fx') { const w = wochentag(tag); return w >= 2 && w <= 5 ? plusTage(tag, -1) : null; }
  return null;
}
// Asset-Id (price_data.json) -> Markt
const PREIS_MARKT = {
  USD: 'fx', EUR: 'fx', GBP: 'fx', CHF: 'fx', JPY: 'fx', CAD: 'fx', AUD: 'fx', NZD: 'fx',
  GOLD: 'fx', SILVER: 'fx', COPPER: 'fx', PLATINUM: 'fx', OIL: 'fx', NATGAS: 'fx', IRONORE: 'sg',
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
function zeileSetzen(series, markt, tag, zeile) {
  const s = (Array.isArray(series) ? series : []).filter(e => e && e[0] !== tag);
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
module.exports = { sitzungsTag, tagIn, plusTage, wochentag, vorigeSitzungDurchgehend, preisMarkt, PREIS_MARKT, ANLEIHE_MARKT, ROHSTOFF_MARKT, zeileSetzen };
