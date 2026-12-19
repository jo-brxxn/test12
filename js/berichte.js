'use strict';
// ══ REPORTS (Nutzer 2026-12-17, VERSION-CHECK-928) ══════════════════════════════
// Nutzer: "eine neue Kategorie ... Reports ... schnell oeffnen ... vernuenftig designt, nicht nur grau, schwarz,
// weiss ... oben links das FX Analyst Pro Logo ... unterteilt in die Asset-Kategorien und immer eine klare Struktur".
// Berichtsarten: daily (Tagesbericht), weekly (Samstag: Wochenrueckblick), outlook (Samstag: Ausblick naechste Woche),
// weekend (Sonntag: was am Wochenende passiert ist).
//
// DATEN: reports/index.json (Liste) + reports/<id>.json (je Bericht), gebaut von tools/bericht.mjs aus einem Entwurf -
// alle Zahlen (Bewegungen, Termine, Quellen) kommen aus den echten Dateien, nicht aus dem Text (Regel 4).
// GELADEN wird erst, wenn die Seite Reports geoeffnet wird; jeder Bericht erst, wenn er gewaehlt ist (Speicher, Nutzer:
// "nicht immer im Speicher").
// ZUSTAND: nur gelesen. Gewaehlter Bericht + Filter sind Ansichtswahl der Sitzung (sessionStorage), kein Sync noetig.
//
// 942 (Nutzer 2026-12-18: "die Berichte wirklich mehr als ein Bericht aussehen lassen ... wenn man draufklickt, soll
// sich ein Fenster oeffnen und dann kann man darunter scrollen ... als PDF-Datei direkt runterzuladen ... mehrere
// Seiten ... auf jeder Seite einheitliches Design mit dem Logo"):
//   - Seite = Bibliothek aus Deckblaettern (je Monat), Klick oeffnet #mReport (openM, feste Knopfleiste).
//   - Fenster = der Bericht als Dokument (weisses Blatt, nummerierte Abschnitte) - dokHtml().
//   - PDF = DERSELBE dokHtml() im Druckmodus (berDruckSeite), von tools/bericht-pdf.mjs mit Chromium zu A4 gedruckt
//     (Logo-Kopf + Seitenzahl auf jeder Seite), liegt als reports/<id>.pdf neben dem JSON. Ein Muster, zwei Ausgaben.

let H = null;
export function berHelfer(h) { H = h; }

const TYPEN = { daily: 'Daily', weekly: 'Weekly recap', outlook: 'Week ahead', weekend: 'Weekend update' };
const FILTER = [['all', 'All'], ['daily', 'Daily'], ['weekly', 'Recap'], ['outlook', 'Ahead'], ['weekend', 'Weekend']];
const KAT_FARBE = { fx: 'var(--a-rate)', rohstoffe: 'var(--a-infl)', indizes: 'var(--a-cot)', aktien: 'var(--a-grow)', krypto: 'var(--a-lab)' };
const TON = { 'risk-on': ['Risk-on', 'bull'], 'risk-off': ['Risk-off', 'bear'], mixed: ['Mixed', 'neutral'] };

let _index = null, _indexFehler = '', _laedt = false;
const _cache = new Map(), _fehler = new Map();
const SS = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
let _wahl = SS('fxpro_rep_wahl') || '', _filter = SS('fxpro_rep_filter') || 'all';
let _druck = false;   // berDruckSeite: Dokument ohne Bedienelemente, Quellen ausgeschrieben

// ── Laden ───────────────────────────────────────────────────────────────────
async function holeJson(pfad) {
  const r = await fetch(H.DATA_BASE + pfad + '?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(H.FEED_TIMEOUT_MS || 15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function indexLaden() {
  if (_laedt) return; _laedt = true;
  try { _index = await holeJson('reports/index.json'); _indexFehler = ''; }
  catch (e) { _indexFehler = 'Reports could not be loaded (' + (e && e.message || e) + ')'; }
  _laedt = false;
  if (H.curPage() === 'reports') renderBerichte();
}
async function berichtLaden(id) {
  if (_cache.has(id) || _fehler.has(id)) return;
  _fehler.set(id, '');   // laeuft
  try { _cache.set(id, await holeJson('reports/' + encodeURIComponent(id) + '.json')); _fehler.delete(id); }
  catch (e) { _fehler.set(id, 'Report could not be loaded (' + (e && e.message || e) + ')'); }
  if (id === _wahl) fensterZeichnen();
}

// ── Helfer ──────────────────────────────────────────────────────────────────
const esc = s => H.escH(String(s == null ? '' : s));
// **fett**, *kursiv* - der Entwurf schreibt Stichpunkte, keine Saetze (Regel 10)
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dat = (d, wt) => { const x = new Date(d + 'T12:00:00Z'); if (isNaN(x)) return esc(d); return (wt ? WT[x.getUTCDay()] + ' ' : '') + x.getUTCDate() + ' ' + MON[x.getUTCMonth()]; };
// von = Referenz-Schluss (Vortag/Vorwoche) -> angezeigt wird der erste Handelstag danach
const erster = d => { const x = new Date(d + 'T12:00:00Z'); if (isNaN(x)) return d; do x.setUTCDate(x.getUTCDate() + 1); while (x.getUTCDay() === 0 || x.getUTCDay() === 6); return x.toISOString().slice(0, 10); };
const spanne = b => b.typ === 'daily' ? dat(b.bis || b.datum, true) : dat(erster(b.von)) + ' – ' + dat(b.bis);
const bias = m => m == null ? 'neutral' : m > 0.05 ? 'bull' : m < -0.05 ? 'bear' : 'neutral';
const zahl = (m, art) => m == null ? '—' : (m > 0 ? '+' : m < 0 ? '−' : '') + Math.abs(m).toFixed(2) + (art === 'basket' ? '' : '%');
const tipArt = art => art === 'basket' ? 'Strength vs the basket of 8 majors (log %)' : 'Close to close';
const zeitLokal = iso => { const x = new Date(String(iso).replace(/Z?$/, 'Z')); if (isNaN(x)) return ''; return WT[x.getDay()] + ' ' + String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };

function chip(x) {
  return `<span class="rep-chip ${bias(x.m)}" title="${esc(x.name)} · ${tipArt(x.art)}"><span class="rep-chip-n">${esc(x.a)}</span><b>${zahl(x.m, x.art)}</b></span>`;
}
// 932 (Nutzer 2026-12-17: "die Quellen ... unten in die Leiste der Karte, und dann kann man diese ausklappen"):
// keine Quellen mehr zwischen den Zeilen - je Karte EIN Fuss "Sources (n)", zugeklappt, doppelte URLs einmal.
function quellenFuss(q) {
  const m = new Map(); (q || []).forEach(s => { if (s && s.u && !m.has(s.u)) m.set(s.u, s); });
  if (!m.size) return '';
  if (_druck) return `<div class="rdoc-qd"><b>Sources</b><ol>${[...m.values()].map(s => `<li><a href="${esc(s.u)}"><span>${esc(s.s)}</span>${esc(s.t)}</a></li>`).join('')}</ol></div>`;
  return `<details class="rep-qf"><summary>Sources <b>${m.size}</b></summary><div class="rep-q">${[...m.values()].map(s => `<a href="${esc(s.u)}" target="_blank" rel="noopener" title="${esc(s.t)}"><span>${esc(s.s)}</span>${esc(s.t)}</a>`).join('')}</div></details>`;
}
const alleQ = arr => [].concat(...(arr || []).map(x => (x && x.q) || []));
// jede Karte mit Titel bekommt ihr ⓘ (Nutzer 2026-09-26, check/hierarchie.js)
const INFO = {
  'Key points': ['<b>The day in five lines</b> | most important first', '<b>Bold</b> = what moved, <i>italic</i> = context'],
  'Key moves': ['<b>Close to close</b> | from the reference close to the last close in the report', 'Numbers come from the price feed, not from the text'],
  'FX strength': ['<b>Basket strength</b> | log return vs USD, minus the average of all 8 majors', 'Blue = stronger than the basket, red = weaker'],
  'Day by day': ['<b>One line per trading day</b> | the driver + the biggest moves of that day', 'Moves = that day vs the previous close'],
  'Releases': ['<b>Actual / Forecast / Previous</b> | from the calendar feed', 'Colour of the actual = effect on that currency', 'Times in your local time'],
  'Next up': ['<b>What comes next</b> | events that can extend or break the moves above'],
  'Next week': ['<b>What comes next week</b> | events that can extend or break the moves above'],
  'Watch': ['<b>Open questions</b> | what decides whether the move continues'],
  'Central banks': ['<b>For your central bank card</b> | tap points, then Add — each becomes a note in that pillar for this meeting','<b>Priced</b> | what the market expected before the decision', '<b>What was said</b> | statement, projections, dots, press conference', '<b>Market</b> | repricing of rates and the currency', '<b>Read-through</b> | what it means for the currency', 'Badge = reading for the currency: <b>Hawkish</b> supportive, <b>Dovish</b> negative'],
  'Analysis': ['<b>Own analysis</b> | links the day\'s data, decisions and price action', 'Colour = direction of the conclusion', 'Each point with its sources'],
  'On your watchlist': ['<b>News for the assets on your watchlist</b> | moved here from the category cards', 'Changes as soon as your watchlist changes'],
  'Trade setups': ['<b>Ideas, not signals</b> | thesis, trigger, confirmation, invalidation, continuation', '<b>Levels</b> | computed from closing prices up to the report date (10/20/60-day range)', 'No setup without an invalidation level'],
};
const INFO_KAT = ['<b>One card per asset category</b> | the line title says why it moved', 'Chips = move of each asset (FX vs basket, others close to close)', '<b>Sources</b> | headline + outlet, opens the article', '<i>No dedicated headline</i> = moved with its group'];
// 942: aus der Kachel wird ein Abschnitt des Dokuments - Nummer + Titel + Inhalt + Quellen. Die Nummer setzt dokHtml().
// Kein (i) mehr: ein Bericht ist ein Dokument, die Erklaerung steht im Abschnitt selbst (Etiketten, Fussnoten).
const karte = (titel, inhalt, extra = '', stil = '', info = null, q = null) => `<section class="rdoc-s${extra ? ' ' + extra : ''}"${stil ? ` style="${stil}"` : ''}><h2 class="rdoc-h"><span class="rdoc-nr">§</span><span class="rdoc-ht">${titel}</span></h2>${inhalt}${quellenFuss(q)}</section>`;
// 932 Watchlist (Nutzer 2026-12-17: "wenn ich bestimmte Assets auf der Watchlist habe ... muessen die Nachrichten ...
// weiter oben ein bisschen separiert stehen"): Zeilen mit einem Watchlist-Asset wandern in die Karte "On your watchlist"
// ganz oben; Zentralbanken und Set-ups der Watchlist stehen in ihrer Karte zuerst, mit Marke.
const WL_MARKE = '<span class="rep-wl">Watchlist</span>';
// 932 Vorschlaege fuer die Central-bank-Karte: antippen = auswaehlen (nur Sitzung), "Add" legt je Stichpunkt eine
// Zentralbank-Notiz an (research.notes mit cb + rv = Vorschlags-Id, gesynct wie jede Notiz). Schon uebernommen = Haken.
const _vsWahl = new Set();
const SAEULE = { infl: 'Inflation', arb: 'Labour market', wirt: 'Economy', allg: 'General' };
function vorschlagHtml(z, rid) {
  const v = z.vorschlaege || []; if (!v.length || _druck) return '';
  let da = new Set(); try { da = H.zbVorhanden ? H.zbVorhanden() : new Set(); } catch (e) { }
  const offen = v.filter(x => !da.has(x.id)), gew = offen.filter(x => _vsWahl.has(x.id)).length;
  return `<div class="rep-vs-w"><span class="rep-zb-k">For your central bank card</span>
    ${v.map(x => { const ist = da.has(x.id), on = !ist && _vsWahl.has(x.id);
      return `<button type="button" class="rep-vs ${esc(x.b)}${on ? ' on' : ''}${ist ? ' da' : ''}" ${ist ? 'disabled' : `onclick="berVsWahl('${H.escJH(x.id)}')"`} aria-pressed="${on}"><span class="rep-vs-box" aria-hidden="true"></span><span class="rep-vs-s">${SAEULE[x.s] || ''}</span><span class="rep-vs-t">${md(x.t)}</span>${ist ? '<i>Added</i>' : ''}</button>`; }).join('')}
    ${offen.length ? `<button type="button" class="btn g rep-vs-add" ${gew ? '' : 'disabled'} onclick="berVsUebernehmen('${H.escJH(rid)}','${H.escJH(z.ccy)}')">Add ${gew || ''} to ${esc(z.ccy)} central bank card</button>` : ''}
  </div>`;
}

// ── Seite: Bibliothek aus Deckblaettern (942) ───────────────────────────────
const MONAT = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const seitenText = b => b.pdf && b.pdf.seiten ? `PDF · ${b.pdf.seiten} page${b.pdf.seiten === 1 ? '' : 's'}` : '';
function deckblatt(b) {
  const t = TON[b.ton] || TON.mixed, pdf = seitenText(b);
  return `<button type="button" class="rep-cover t-${esc(b.typ)}${b.id === _wahl ? ' zuletzt' : ''}" onclick="berOeffnen('${H.escJH(b.id)}')" title="Open the report">
    <span class="rep-cv-band"><span class="logo rep-cv-logo"><span class="logo-fx">FX</span><span class="logo-rest">Analyst Pro</span></span><span class="rep-typ t-${esc(b.typ)}">${esc(TYPEN[b.typ] || b.typ)}</span></span>
    <span class="rep-cv-body"><span class="rep-cv-dat">${spanne(b)}</span><span class="rep-cv-titel">${esc(b.titel)}</span>${b.kernsatz ? `<span class="rep-cv-kern">${md(b.kernsatz)}</span>` : ''}</span>
    <span class="rep-cv-fuss"><span class="rep-ton ${t[1]}">${t[0]}</span>${pdf ? `<span class="rep-cv-pdf">${pdf}</span>` : ''}</span>
  </button>`;
}
// ── Feedback (950, Nutzer 2026-12-19: "auf der Report-Seite noch ein Segment ... Feedback ... da sagst du alles,
// was ich verbessern muss, auf der Webseite, was dir aufgefallen ist ... die direkte Kommunikation von dir zu mir") ──
// Datei feedback.json, geschrieben von Claude (Sitzung + Routinen); die App liest nur. Antwort des Nutzers im Chat,
// Claude setzt "status":"done" - deshalb kein Nutzer-Zustand und kein Sync. Ansichtswahl = Sitzung.
const SICHT = [['lib', 'Reports'], ['fb', 'Feedback']];
const FB_ART = [['decision', 'Your call', 'var(--a-rate)'], ['weakness', 'Weaknesses', 'var(--red)'], ['data', 'Data gaps', 'var(--a-infl)']];
const FB_PRIO = { high: 'High', mid: 'Medium', low: 'Low' };
let _sicht = SS('fxpro_rep_sicht') === 'fb' ? 'fb' : 'lib', _fb = null, _fbFehler = '', _fbLaedt = false;
async function fbLaden() {
  if (_fbLaedt) return; _fbLaedt = true;
  try { const d = await holeJson('feedback.json'); _fb = d && Array.isArray(d.punkte) ? d : null; _fbFehler = _fb ? '' : 'Feedback file is empty'; }
  catch (e) { _fbFehler = 'Feedback could not be loaded (' + (e && e.message || e) + ')'; }
  _fbLaedt = false;
  if (H.curPage() === 'reports') renderBerichte();
}
function fbZiel(z) {
  if (!z) return '';
  if (z.sym) return `<button type="button" class="btn g fb-go" onclick="gotoSym('${H.escJH(z.sym)}')">Open ${esc(z.sym)}</button>`;
  if (z.tab) return `<button type="button" class="btn g fb-go" onclick="showTab('${H.escJH(z.tab)}')">Open ${esc(z.tab[0].toUpperCase() + z.tab.slice(1))}</button>`;
  return '';
}
function fbKarte(p) {
  return `<div class="ngp-karte fb-k prio-${esc(p.prio || 'low')}">
    <div class="fb-kopf"><span class="fb-ber">${esc(p.bereich || '')}</span><span class="fb-prio">${esc(FB_PRIO[p.prio] || 'Low')}</span><i class="fb-dat">${dat(p.datum)}</i></div>
    <div class="fb-titel">${md(p.titel)}</div>
    <ul class="rep-p fb-ul">${(p.punkte || []).map(x => `<li>${md(x)}</li>`).join('')}</ul>${fbZiel(p.ziel)}</div>`;
}
function fbHtml() {
  if (!_fb) {
    if (!_fbFehler) fbLaden();
    return _fbFehler ? `<div class="ab-tile rep-leer"><b>${esc(_fbFehler)}</b><button type="button" class="btn g" onclick="berFbNeu()">Retry</button></div>` : `<div class="ab-tile rep-leer">Loading feedback …</div>`;
  }
  const offen = _fb.punkte.filter(p => p.status !== 'done'), fertig = _fb.punkte.filter(p => p.status === 'done');
  const rang = { high: 0, mid: 1, low: 2 };
  const alt = !_fb.stand || Date.now() - Date.parse(_fb.stand + 'T23:59:59Z') > 7 * 864e5;
  const kopf = `<div class="fb-info"><b>From Claude</b><span>· open decisions, weaknesses, data gaps</span><i class="${alt ? 'alt' : ''}">updated ${dat(_fb.stand)}</i></div>`;
  const gruppen = FB_ART.map(([k, l, f]) => {
    const g = offen.filter(p => p.art === k).sort((a, b) => (rang[a.prio] ?? 3) - (rang[b.prio] ?? 3));
    return g.length ? `<div class="rep-monat fb-gruppe" style="--fb:${f}"><div class="rep-monat-k"><span>${l}</span><i>${g.length}</i></div><div class="fb-grid">${g.map(fbKarte).join('')}</div></div>` : '';
  }).join('');
  const done = fertig.length ? `<details class="rep-qf fb-done"><summary>Done · ${fertig.length}</summary><ul class="rep-p">${fertig.map(p => `<li><b>${md(p.titel)}</b>${p.erledigt ? ` <i>${esc(p.erledigt)}</i>` : ''}</li>`).join('')}</ul></details>` : '';
  return kopf + (gruppen || `<div class="ab-tile rep-leer">Nothing open right now</div>`) + done;
}
export function berSicht(k) { _sicht = k === 'fb' ? 'fb' : 'lib'; SS('fxpro_rep_sicht', _sicht); renderBerichte(); }
export function berFbNeu() { _fb = null; _fbFehler = ''; renderBerichte(); }

export function renderBerichte() {
  const el = document.getElementById('repBody'); if (!el) return;
  const sichtSeg = `<span class="zp rep-zp" role="group" aria-label="View">${SICHT.map(([k, l]) => `<button type="button" class="${_sicht === k ? 'on' : ''}" onclick="berSicht('${k}')">${l}${k === 'fb' && _fb ? ` <i class="fb-n">${_fb.punkte.filter(p => p.status !== 'done').length}</i>` : ''}</button>`).join('')}</span>`;
  if (_sicht === 'fb') { el.innerHTML = `<div class="chart-leiste rep-leiste">${sichtSeg}</div>${fbHtml()}`; return; }
  if (!_fb && !_fbFehler) fbLaden();
  if (!_index) {
    if (!_indexFehler) indexLaden();
    el.innerHTML = _indexFehler ? `<div class="ab-tile rep-leer"><b>${esc(_indexFehler)}</b><button type="button" class="btn g" onclick="berNeuLaden()">Retry</button></div>` : `<div class="ab-tile rep-leer">Loading reports …</div>`;
    return;
  }
  const alle = (_index.berichte || []);
  const liste = alle.filter(b => _filter === 'all' || b.typ === _filter);
  const seg = `<span class="zp rep-zp" role="group" aria-label="Report type">${FILTER.map(([k, l]) => `<button type="button" class="${_filter === k ? 'on' : ''}" onclick="berFilter('${k}')">${l}</button>`).join('')}</span>`;
  // je Monat ein Abschnitt, neueste zuerst (index.json ist schon so sortiert)
  const gruppen = []; liste.forEach(b => { const d = new Date((b.bis || b.datum) + 'T12:00:00Z'), k = isNaN(d) ? '' : MONAT[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); const g = gruppen[gruppen.length - 1]; if (g && g[0] === k) g[1].push(b); else gruppen.push([k, [b]]); });
  const inhalt = liste.length ? gruppen.map(([k, l]) => `<div class="rep-monat"><div class="rep-monat-k"><span>${esc(k)}</span><i>${l.length}</i></div><div class="rep-covers">${l.map(deckblatt).join('')}</div></div>`).join('')
    : `<div class="ab-tile rep-leer">No reports of this type yet</div>`;
  el.innerHTML = `<div class="chart-leiste rep-leiste">${sichtSeg}${seg}<span class="rep-anz">${alle.length} reports</span></div>${inhalt}`;
}

// ── Fenster (942) ───────────────────────────────────────────────────────────
function fensterZeichnen() {
  const el = document.getElementById('repLeser'), ov = document.getElementById('mReport');
  if (!el || !ov || ov.style.display === 'none' || !_wahl) return;
  const m = el.closest('.modal'), st = m ? m.scrollTop : 0;
  el.innerHTML = leserHtml(_wahl);
  if (m) m.scrollTop = st;
  const b = (_index && _index.berichte || []).find(x => x.id === _wahl), r = _cache.get(_wahl);
  const t = document.getElementById('mReportTitle'); if (t) t.textContent = b ? `${TYPEN[b.typ] || b.typ} · ${b.titel}` : 'Report';
  const k = document.getElementById('repPdfBtn');
  if (k) { const n = b && b.pdf && b.pdf.seiten; k.disabled = !n || !r; k.textContent = n ? `Download PDF · ${n} page${n === 1 ? '' : 's'}` : 'PDF not built yet'; }
  const f = document.getElementById('repPdfMsg'); if (f) f.textContent = '';
}

function leserHtml(id) {
  if (!id) return `<div class="ab-tile rep-leer">No reports yet</div>`;
  const r = _cache.get(id);
  if (!r) {
    const f = _fehler.get(id);
    if (f) return `<div class="ab-tile rep-leer"><b>${esc(f)}</b><button type="button" class="btn g" onclick="berNeuLaden()">Retry</button></div>`;
    berichtLaden(id);
    return `<div class="ab-tile rep-leer">Loading report …</div>`;
  }
  const t = TON[r.ton] || TON.mixed;
  let wl = new Set(); if (!_druck) try { wl = H.watchIds ? H.watchIds() : new Set(); } catch (e) { }
  const istWl = ids => ids.some(a => wl.has(a));
  const wlZuerst = (arr, f) => (arr || []).map((x, i) => [x, i]).sort((a, b) => (istWl(f(b[0])) - istWl(f(a[0]))) || a[1] - b[1]).map(x => x[0]);
  const hero = `<header class="rep-hero rdoc-kopf ton-${t[1]}">
    <div class="rep-hero-zeile">${_druck ? '' : '<div class="logo rep-logo"><span class="logo-fx">FX</span><span class="logo-rest">Analyst Pro</span></div>'}<span class="rep-hero-typ">${esc(TYPEN[r.typ] || r.typ)}</span></div>
    <div class="rep-hero-dat">${spanne(r)}<span>· data until ${esc(zeitLokal(r.stand))}</span></div>
    <div class="rep-hero-titel">${esc(r.titel)}</div>
    <div class="rep-hero-kern">${md(r.kernsatz)}</div>
    <span class="rep-ton gross ${t[1]}">${t[0]}</span>
    <svg class="rep-hero-wm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
  </header>`;
  const punkte = (r.punkte || []).length ? karte('Key points', `<ul class="rep-punkte">${r.punkte.map(p => `<li>${md(p)}</li>`).join('')}</ul>`) : '';
  const kz = (r.kennzahlen || []).length ? karte('Key moves', `<div class="rep-kz">${r.kennzahlen.map(x => `<div class="rep-kz-k ${bias(x.m)}" title="${tipArt(x.art)}"><span>${esc(x.name)}</span><b>${zahl(x.m, x.art)}</b></div>`).join('')}</div>`) : '';
  const max = Math.max(0.01, ...(r.staerke || []).map(x => Math.abs(x.m)));
  const st = (r.staerke || []).length ? karte('FX strength', `<div class="rep-st">${r.staerke.map(x => `<div class="rep-st-z"><span class="rep-st-c">${esc(x.a)}</span><span class="rep-st-bahn"><i class="${bias(x.m)}" style="width:${(Math.abs(x.m) / max * 50).toFixed(1)}%;${x.m >= 0 ? 'left:50%' : 'right:50%'}"></i></span><b class="${bias(x.m)}">${zahl(x.m, 'basket')}</b></div>`).join('')}</div><div class="rep-fuss"><i>vs basket of 8 majors${r.basis ? ` · into the week: ${esc(dat(r.basis.von))} – ${esc(dat(r.basis.bis))}` : ''}</i></div>`) : '';
  const tage = (r.tage || []).length ? karte('Day by day', `<div class="rep-tage">${r.tage.map(d => `<div class="rep-tag"><div class="rep-tag-d">${dat(d.d, true)}</div><div class="rep-tag-i"><b>${md(d.t)}</b>${(d.p || []).length ? `<ul class="rep-p">${d.p.map(p => `<li>${md(p)}</li>`).join('')}</ul>` : ''}<div class="rep-chips">${(d.a || []).map(chip).join('')}</div></div></div>`).join('')}</div>`, 'rep-voll', '', null, alleQ(r.tage)) : '';
  const LES = { hawkish: ['Hawkish', 'bull'], dovish: ['Dovish', 'bear'], 'in line': ['In line', 'neutral'] };
  const liste = (k, arr) => (arr || []).length ? `<div class="rep-zb-z"><span class="rep-zb-k">${k}</span><ul class="rep-p">${arr.map(p => `<li>${md(p)}</li>`).join('')}</ul></div>` : '';
  const zbL = wlZuerst(r.zentralbanken, z => [z.ccy]);
  const zb = zbL.length ? karte('Central banks', `<div class="rep-zb">${zbL.map(z => { const l = LES[z.lesart] || LES['in line'];
    return `<div class="rep-zb-b${istWl([z.ccy]) ? ' wl' : ''}"><div class="rep-zb-kopf"><span class="rep-zb-ccy">${esc(z.ccy)}</span><b>${esc(z.bank)}</b>${z.tag ? `<span class="rep-zb-tag">${esc(z.tag)}</span>` : ''}${istWl([z.ccy]) ? WL_MARKE : ''}<span class="rep-ton ${l[1]}">${l[0]}</span></div>
      <div class="rep-zb-ent">${md(z.entscheid)}</div>${liste('Priced', z.erwartet)}${liste('What was said', z.gesagt)}${liste('Market', z.markt)}${liste('Read-through', z.folge)}${vorschlagHtml(z, id)}</div>`; }).join('')}</div>`, 'rep-voll', '', null, alleQ(r.zentralbanken)) : '';
  const ana = (r.analyse || []).length ? karte('Analysis', `<div class="rep-ana">${r.analyse.map(x => `<div class="rep-ana-p ${esc(x.b)}"><b class="rep-ana-t">${md(x.titel)}</b><ul class="rep-p">${x.p.map(p => `<li>${md(p)}</li>`).join('')}</ul></div>`).join('')}</div>`, 'rep-voll', '', null, alleQ(r.analyse)) : '';
  const nvz = (k, v) => v == null ? '' : `<span><i>${k}</i><b>${esc(v)}</b></span>`;
  const suIds = x => String(x.paar || '').split('/');
  const suL = wlZuerst(r.setups, suIds);
  const setups = suL.length ? karte('Trade setups', `<div class="rep-su">${suL.map(x => { const n = x.niveau || {}, b = x.richtung === 'long' ? 'bull' : 'bear';
    return `<div class="rep-su-b ${b}"><div class="rep-su-kopf"><b class="rep-su-paar">${esc(x.paar)}</b>${istWl(suIds(x)) ? WL_MARKE : ''}<span class="rep-ton ${b}">${x.richtung === 'long' ? 'Long' : 'Short'}</span><span class="rep-su-t">${md(x.titel)}</span></div>
      <div class="rep-su-nv">${nvz('Last', n.last)}${nvz('10d', n.l10 != null ? n.l10 + ' – ' + n.h10 : null)}${nvz('20d', n.l20 != null ? n.l20 + ' – ' + n.h20 : null)}${nvz('60d', n.l60 != null ? n.l60 + ' – ' + n.h60 : null)}</div>
      ${liste('Thesis', x.these)}${liste('Trigger', x.trigger)}${liste('Confirmation', x.bestaetigung)}${liste('Invalidation', x.ungueltig)}${liste('Continuation', x.fortsetzung)}${liste('Events', x.termine)}</div>`; }).join('')}</div><div class="rep-fuss"><i>Ideas, not signals · levels on closing basis up to ${esc(dat((r.basis || r).bis))}</i></div>`, 'rep-voll', '', null, alleQ(r.setups)) : '';
  const zeile = (z, kat) => `<div class="rep-z"${kat ? ` style="--kc:${KAT_FARBE[kat.kat] || 'var(--a-cot)'}"` : ''}>
      <div class="rep-z-kopf">${kat ? `<span class="rep-z-kat">${esc(kat.titel)}</span>` : ''}<span class="rep-z-t ${esc(z.b)}">${md(z.t)}</span><span class="rep-chips">${z.a.map(chip).join('')}</span></div>
      ${(z.p || []).length ? `<ul class="rep-p">${z.p.map(p => `<li>${md(p)}</li>`).join('')}</ul>` : ''}
      ${!z.q.length && z.ohneQuelle ? `<div class="rep-oq"><i>No dedicated headline — moved with its group</i></div>` : ''}
    </div>`;
  const wlZ = [];
  const abschnitte = (r.abschnitte || []).map(ab => {
    const rest = ab.zeilen.filter(z => { if (istWl(z.a.map(x => x.a))) { wlZ.push([z, ab]); return false; } return true; });
    if (!rest.length) return '';
    return karte(`${esc(ab.titel)}${ab.kurz ? `<span class="rep-kurz">${md(ab.kurz)}</span>` : ''}`,
      `<div class="rep-zeilen">${rest.map(z => zeile(z)).join('')}</div>`, 'rep-kat rep-voll', `--kc:${KAT_FARBE[ab.kat] || 'var(--a-cot)'}`, null, alleQ(rest));
  }).join('');
  const wlKarte = wlZ.length ? karte('On your watchlist', `<div class="rep-zeilen">${wlZ.map(([z, ab]) => zeile(z, ab)).join('')}</div>`, 'rep-wlk rep-voll', '', null, alleQ(wlZ.map(x => x[0]))) : '';
  const termine = (r.termine || []).length ? karte('Releases', `<div class="rep-tab-wrap"><table class="rep-tab"><thead><tr><th>Time</th><th>Ccy</th><th>Event</th><th>Actual</th><th>Fcst</th><th>Prev</th></tr></thead><tbody>${r.termine.map(e => `<tr><td>${esc(zeitLokal(e.zeit))}</td><td><b>${esc(e.ccy)}</b></td><td>${esc(e.name)}${e.note ? `<i> · ${esc(e.note)}</i>` : ''}</td><td class="rep-akt ${esc(e.b || 'neutral')}">${esc(e.a)}</td><td>${esc(e.f || '—')}</td><td>${esc(e.p || '—')}</td></tr>`).join('')}</tbody></table></div>`, 'rep-voll') : '';
  const weiter = (r.weiter || []).length ? karte(r.typ === 'daily' ? 'Next up' : 'Next week', `<div class="rep-weiter">${r.weiter.map(w => `<div class="rep-w"><b>${esc(w.ccy)}</b><span>${md(w.t)}</span>${w.note ? `<i>${md(w.note)}</i>` : ''}</div>`).join('')}</div>`) : '';
  const beob = (r.beobachten || []).length ? karte('Watch', `<ul class="rep-punkte">${r.beobachten.map(p => `<li>${md(p)}</li>`).join('')}</ul>`) : '';
  // Nummern + Inhaltsverzeichnis: Reihenfolge = Lesereihenfolge des Dokuments
  const teile = [wlKarte, punkte, kz, st, zb, ana, setups, tage, abschnitte, termine, weiter, beob].join('');
  let nr = 0; const inh = [];
  const nummeriert = teile.replace(/<span class="rdoc-nr">§<\/span><span class="rdoc-ht">([\s\S]*?)<\/span><\/h2>/g, (_, ht) => {
    nr++; const n = String(nr).padStart(2, '0'); inh.push(`<li><span>${n}</span>${ht.split('<span')[0]}</li>`);
    return `<span class="rdoc-nr">${n}</span><span class="rdoc-ht">${ht}</span></h2>`; });
  const inhalt = inh.length > 2 ? `<nav class="rdoc-inh" aria-label="Contents"><b>Contents</b><ol>${inh.join('')}</ol></nav>` : '';
  const ende = `<footer class="rdoc-ende"><span><b>FX Analyst Pro</b> · ${esc(TYPEN[r.typ] || r.typ)} · ${spanne(r)}</span><span><i>Moves from the price feed, releases from the calendar feed · ideas, not signals</i></span></footer>`;
  return `<article class="rdoc">${hero}<div class="rdoc-inhalt">${inhalt}${nummeriert}</div>${ende}</article>`;
}

// ── Bedienung (window-Bruecke in js/main.js) ────────────────────────────────
export function berOeffnen(id) {
  _wahl = id; SS('fxpro_rep_wahl', id);
  const el = document.getElementById('repLeser'); if (!el) return;
  el.innerHTML = ''; H.openM('mReport');
  const m = el.closest('.modal'); if (m) m.scrollTop = 0;
  fensterZeichnen();
  document.querySelectorAll('.rep-cover.zuletzt').forEach(x => x.classList.remove('zuletzt'));
}
export function berZu() { H.closeM('mReport'); renderBerichte(); }
export function berWahl(id) { berOeffnen(id); }
export function berFilter(k) { _filter = k; SS('fxpro_rep_filter', k); renderBerichte(); }
export function berVsWahl(vid) { _vsWahl.has(vid) ? _vsWahl.delete(vid) : _vsWahl.add(vid); fensterZeichnen(); }
export function berVsUebernehmen(rid, ccy) {
  const r = _cache.get(rid); if (!r) return;
  const z = (r.zentralbanken || []).find(x => x.ccy === ccy && (x.vorschlaege || []).some(v => _vsWahl.has(v.id))); if (!z) return;
  const liste = z.vorschlaege.filter(v => _vsWahl.has(v.id)).map(v => ({ id: v.id, ccy: z.ccy, s: v.s, b: v.b, t: v.t, m: z.sitzung }));
  try { H.zbUebernehmen(liste); }
  catch (e) { alert('The points could not be added: ' + (e && e.message || e)); return; }
  liste.forEach(v => _vsWahl.delete(v.id));
  fensterZeichnen();
}
// PDF: fertige Datei reports/<id>.pdf (tools/bericht-pdf.mjs) als Blob holen und speichern - ein a[download] allein
// wirkt fremd-origin nicht (Produktivadresse laedt Daten von raw.githubusercontent.com).
export async function berPdf() {
  const id = _wahl, k = document.getElementById('repPdfBtn'), f = document.getElementById('repPdfMsg');
  const b = (_index && _index.berichte || []).find(x => x.id === id); if (!id || !b) return;
  const alt = k ? k.textContent : '';
  try {
    if (k) { k.disabled = true; k.textContent = 'Preparing PDF …'; }
    const r = await fetch(H.DATA_BASE + 'reports/' + encodeURIComponent(id) + '.pdf?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const blob = await r.blob(); if (!blob.size) throw new Error('empty file');
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = `FX-Analyst-Pro_${(TYPEN[b.typ] || b.typ).replace(/\s+/g, '-')}_${id}.pdf`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (f) f.textContent = 'Saved';
  } catch (e) { if (f) f.textContent = 'PDF could not be loaded (' + (e && e.message || e) + ')'; }
  finally { if (k) { k.disabled = false; k.textContent = alt; } }
}
// Druckmodus fuer tools/bericht-pdf.mjs: die Seite zeigt NUR das Dokument (hell, ohne Bedienelemente, Quellen
// ausgeschrieben). Liefert Titel/Typ/Spanne fuer Kopf- und Fusszeile der PDF.
export async function berDruckSeite(id) {
  _cache.delete(id); _fehler.delete(id); await berichtLaden(id);
  const r = _cache.get(id); if (!r) throw new Error(_fehler.get(id) || 'report missing');
  _druck = true; const html = leserHtml(id); _druck = false;
  document.documentElement.classList.add('druck'); document.documentElement.removeAttribute('data-fx-theme');
  document.body.innerHTML = `<div class="rdoc-druck">${html}</div>`;
  return { titel: r.titel, typ: TYPEN[r.typ] || r.typ, spanne: spanne(r).replace(/<[^>]+>/g, '') };
}
export function berNeuLaden() { _index = null; _indexFehler = ''; _cache.clear(); _fehler.clear(); renderBerichte(); }
export const BER_WINDOW = { berWahl, berOeffnen, berZu, berPdf, berDruckSeite, berFilter, berNeuLaden, berVsWahl, berVsUebernehmen, berSicht, berFbNeu };
Object.assign(window, { berWahl, berOeffnen, berZu, berPdf, berDruckSeite, berFilter, berNeuLaden, berVsWahl, berVsUebernehmen, berSicht, berFbNeu });
