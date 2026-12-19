// ── FEED-UEBERWACHUNG (945) ──
// Nutzer 2026-12-18 (Punkt 3 der KI-Liste, "Nummer 3 auch"): "Die Routine prueft taeglich, ob jeder Feed aktuell ist
// und meldet Ausfaelle mit Ursache. Heute merkst du einen veralteten Feed erst in der App."
// Prueft jede Datendatei auf ihren eigenen Datenstand (nicht auf das Datei-Datum - eine Datei kann jede Stunde neu
// geschrieben werden und trotzdem seit Tagen keinen neuen Wert enthalten). Grenze je Feed nach seinem Rhythmus,
// Handelstage beachtet (Wochenende zaehlt nicht). Ursache = was die Datei selbst sagt (Feld "fehler", fehlende Reihen,
// letzter Wert), kein Raten.
// Ergebnis: feed_status.json { stand, ok, feeds:[{k,label,ok,datum,alter,grenze,einheit,grund,teile:[...]}] }
//   node tools/feed-status.mjs        (Workflow update-ff-calendar.yml nach allen Abrufen + taegliche Routine)
import fs from 'fs';
const jetzt = new Date();
const L = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const stunden = iso => (jetzt - new Date(iso)) / 36e5;
// Handelstage zwischen d (YYYY-MM-DD) und heute, ohne Sa/So
function handelstage(d) {
  let n = 0; const t = new Date(d + 'T00:00:00Z'), e = new Date(jetzt.toISOString().slice(0, 10) + 'T00:00:00Z');
  for (let x = new Date(t.getTime() + 864e5); x <= e; x = new Date(x.getTime() + 864e5)) { const w = x.getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
const feeds = [];
const add = (k, label, ok, datum, alter, grenze, einheit, grund, teile) => feeds.push({ k, label, ok, datum, alter: alter == null ? null : +alter.toFixed(1), grenze, einheit, grund: ok ? '' : grund, teile: teile || [] });
// Datei mit Feld "updated": Alter in Stunden
function nachUpdated(k, label, datei, grenzeH, extra) {
  const d = L(datei); if (!d) return add(k, label, false, null, null, grenzeH, 'h', `${datei} missing or unreadable`);
  const up = d.updated || d.stand; if (!up) return add(k, label, false, null, null, grenzeH, 'h', `${datei} has no timestamp`);
  const a = stunden(up), f = extra ? extra(d) : null;
  add(k, label, a <= grenzeH && !f, String(up).slice(0, 16), a, grenzeH, 'h', f || `last update ${a.toFixed(0)} h ago (limit ${grenzeH} h) — the fetch step stopped writing`);
}
// Reihen mit Tagesdaten: letzter Tag je Reihe, Grenze in Handelstagen
function nachReihen(k, label, reihen, grenzeT) {
  const teile = reihen.filter(r => r.d).map(r => ({ n: r.n, d: r.d, t: handelstage(r.d) }));
  if (!teile.length) return add(k, label, false, null, null, grenzeT, 'td', 'no series with data');
  const alt = teile.filter(x => x.t > grenzeT);
  const neu = teile.map(x => x.d).sort().pop();
  add(k, label, !alt.length, neu, Math.max(...teile.map(x => x.t)), grenzeT, 'td',
    `${alt.length} of ${teile.length} series behind: ${alt.slice(0, 6).map(x => `${x.n} (${x.d})`).join(', ')}${alt.length > 6 ? ' …' : ''}`, alt.map(x => x.n));
}
// Kurse
(() => { const p = L('price_data.json'); if (!p) return add('price', 'Prices', false, null, null, 2, 'td', 'price_data.json missing');
  nachReihen('price', 'Prices', Object.keys(p).filter(k => Array.isArray(p[k].series) && p[k].series.length).map(k => ({ n: k, d: p[k].series[p[k].series.length - 1][0] })), 2); })();
// Renditen
(() => { const b = L('bond_data.json'); if (!b) return add('bond', 'Bond yields', false, null, null, 3, 'td', 'bond_data.json missing');
  const r = []; Object.entries(b).forEach(([c, o]) => Object.entries(o || {}).forEach(([n, s]) => { if (s && Array.isArray(s.series) && s.series.length && !/Real/.test(n)) r.push({ n: c + ' ' + n.replace(' Bond Yield', ''), d: s.series[s.series.length - 1][0] }); }));
  nachReihen('bond', 'Bond yields', r, 3); })();
// Zinswahrscheinlichkeiten
(() => { const r = L('rate_probabilities.json'); if (!r) return add('rates', 'Rate probabilities', false, null, null, 3, 'td', 'rate_probabilities.json missing');
  nachReihen('rates', 'Rate probabilities', Object.entries(r).filter(([, o]) => o && Array.isArray(o.history) && o.history.length).map(([c, o]) => ({ n: c, d: o.history[o.history.length - 1][0] })), 3); })();
// COT: woechentlich (Freitag fuer Dienstag), Grenze 10 Kalendertage
(() => { const c = L('cot_data.json'); const d = c && c.report_date; const t = d ? (jetzt - new Date(d + 'T00:00:00Z')) / 864e5 : null;
  add('cot', 'COT (CFTC)', t != null && t <= 10, d, t, 10, 'd', d ? `last report ${d} (${t.toFixed(0)} days) — CFTC weekly report missing` : 'cot_data.json has no report date'); })();
// Kalender: High-Impact-Termine der letzten 2 Tage ohne Actual
(() => { const ff = L('ff_calendar.json'); if (!Array.isArray(ff)) return add('cal', 'Calendar', false, null, null, 0, 'n', 'ff_calendar.json missing');
  const von = new Date(jetzt - 2 * 864e5).toISOString(), bis = new Date(jetzt - 3 * 36e5).toISOString();
  const offen = ff.filter(e => e.impact === 'High' && e.date >= von && e.date <= bis && (e.actual == null || e.actual === '' || e.actual === 'None') && !/speech|speaks|press conference|statement|summary|minutes|summit|testimony|meeting|auction|holiday|report/i.test(e.title || ''));
  const neu = offen.length ? offen.map(e => e.date).sort()[0] : ff.map(e => e.date).filter(d => d && d <= jetzt.toISOString() && ff.some(x => x.date === d && x.actual)).sort().pop();
  add('cal', 'Calendar actuals', !offen.length, neu && neu.slice(0, 16), offen.length, 0, 'n', `${offen.length} high-impact release(s) without an actual: ${offen.slice(0, 5).map(e => `${e.country} ${e.title}`).join(', ')}`, offen.map(e => e.country + ' ' + e.title)); })();
// Dateien mit Zeitstempel (Workflow laeuft stuendlich: 6 h = mehrere Laeufe hintereinander ohne Ergebnis)
nachUpdated('news', 'News headlines', 'news_data.json', 6);
nachUpdated('sent', 'Sentiment (VIX, F&G, retail)', 'sentiment_data.json', 12);
nachUpdated('comm', 'Commodities', 'commodity_data.json', 12);
nachUpdated('trend', '4h trend', 'trend_data.json', 12);
nachUpdated('stock', 'Stock fundamentals', 'stock_data.json', 48);
nachUpdated('btc', 'BTC sentiment', 'btc_sentiment.json', 12, d => (d.fehler && (Array.isArray(d.fehler) ? d.fehler.length : Object.keys(d.fehler).length)) ? 'source errors: ' + JSON.stringify(d.fehler).slice(0, 160) : null);
nachUpdated('tvecon', 'Indicator history (TradingView)', 'tvecon_data.json', 36);
nachUpdated('risk', 'Risk sentiment', 'risk_sentiment.json', 24);
nachUpdated('sektor', 'Sector view', 'sektor_data.json', 24);
nachUpdated('country', 'Country profiles', 'country_data.json', 72);
// Routinen-Berichte (951, Nutzer 2026-12-19: Verbesserung 3 "stiller Ausfall"): faellt die Steuer-Sitzung der Routinen
// weg, laeuft kein Bericht mehr und niemand meldet es. Je Berichtsart: letzter geplanter Lauf (Europe/Berlin) + 3 h
// Puffer muss einen Bericht dieses Typs mit datum >= Lauftag in reports/index.json haben. Erst ab dem Start des
// Steuer-Aufbaus (ab), aeltere Luecken (z. B. Sonntag 13.12., Routinen gab es noch nicht) zaehlen nicht.
(() => {
  const PLAN = [['daily', 'Daily report', [1, 2, 3, 4, 5], '23:10', '2026-12-21'], ['weekly', 'Saturday recap', [6], '08:40', '2026-12-19'],
    ['outlook', 'Week ahead', [6], '11:40', '2026-12-19'], ['weekend', 'Weekend update', [0], '19:40', '2026-12-20']];
  const berlin = d => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`; };
  const grenze = berlin(new Date(jetzt - 3 * 36e5));
  const idx = L('reports/index.json'); const alle = (idx && idx.berichte) || [];
  const teile = [], alt = [];
  for (const [typ, name, tage, zeit, ab] of PLAN) {
    let soll = null;
    for (let i = 0; i < 9; i++) { const d = new Date(jetzt - i * 864e5), tag = berlin(d).slice(0, 10), wd = new Date(tag + 'T12:00:00Z').getUTCDay();
      if (tage.includes(wd) && `${tag} ${zeit}` <= grenze) { soll = tag; break; } }
    if (!soll || soll < ab) continue;
    const da = alle.filter(b => b.typ === typ).map(b => b.datum).sort().pop() || null;
    teile.push({ n: name, d: da });
    if (!da || da < soll) alt.push(`${name} for ${soll} (due ${zeit}) — last ${da || 'none'}`);
  }
  const neu = alle.map(b => b.datum).sort().pop() || null;
  add('routinen', 'Routine reports', !alt.length, neu, alt.length, 0, 'n', `${alt.join('; ')} — check the session "FX Analyst Pro – Routine host" and the routines`, alt);
})();
const out = { stand: jetzt.toISOString(), ok: feeds.every(f => f.ok), feeds };
fs.writeFileSync('feed_status.json', JSON.stringify(out));
console.log(`feed_status.json: ${feeds.filter(f => f.ok).length}/${feeds.length} ok`);
feeds.filter(f => !f.ok).forEach(f => console.log(`  ✗ ${f.label}: ${f.grund}`));
