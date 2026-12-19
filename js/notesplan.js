'use strict';
// ══ NOTES | GAMEPLAN (seit 2026-12-11) ════════════════════════════════════════════════════════════════════
// Nutzer 2026-12-11: Gameplan zieht in Notes (Umschalter oben), Wochen-Zeitleiste mit 7 Punkten (Sa/So schmal +
// grau), Stichpunkte unter den Punkten, Market recap je Tag ("What moved the market", Punkte mit Assets -> Marker in
// deren Charts, Spalten Forex | Commodities | Indices & stocks | Crypto mit festen Luecken, Gruppen Risk-on/Risk-off
// bearbeitbar, Klick auf eine Gruppe ERGAENZT die Auswahl), Ranking aller Waehrungen + frei hinzugefuegter Assets in
// Bullish / Neutral / Bearish. Vorschau 884-886, Wahl 2026-12-11: "Nimm Layout 1 und mach metals zu commodeties".
// Termine ueber den Punkten: ein Knopf je Tag -> Kalender des Tages (886).
//
// Daten: gplan (Teil von snap(), Cloud-Sync) = { r: {assetId:{b,on,t}}, p: {id:{id,d,tx,a[],c,t,del?}},
//   g: {id:{id,n,a[],o,t,del?}} }. Abgleich je Eintrag, neuerer Stempel t gewinnt, Loeschen = Marker del (kommt
//   sonst beim Vereinigen zurueck, Regel 1). Saat-Gruppen g_on/g_off mit t:0 (jede Bearbeitung schlaegt die Saat).
import {escH,syms,todayStr,calEvts,calHighOnly,calCcyFilter,assetIconHtml,SB_CATS,openM,closeM,pushU,save} from './main.js';
import {evtImpact,evtMatchesSym,dateAddStr,fmtDayHdr,calTableHtml,setCalCcyFilter} from './calendar.js';
import {gpNotizenAlle,gpName} from './gameplan.js';
import {renderThemen} from './themen.js';
import {BC} from './constants.js';
import {kiWirtschaftHtml} from './kilage.js';

let _sicht = 'map';      // 'map' = Market map (js/themen.js) | 'plan' = Gameplan  (Ansicht, nur Sitzung)
let _woche = 0;
const WT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wtag = d => new Date(d + 'T12:00:00Z').getUTCDay();
const tagZahl = d => new Date(d + 'T12:00:00Z').getUTCDate();
const monKurz = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
function montag(d) { const w = wtag(d); return dateAddStr(d, w === 0 ? -6 : 1 - w); }
const kw = d => { const x = new Date(d + 'T12:00:00Z'); const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate() + 4 - (x.getUTCDay() || 7))); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
const neuId = k => k + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ── Daten ────────────────────────────────────────────────────────────────
const SAAT_G = {
  g_on: { id: 'g_on', n: 'Risk-on', a: ['AUD', 'NZD', 'CAD', 'SP500', 'NAS', 'RUSSELL', 'DAX', 'BTC', 'SOL', 'COPPER', 'OIL'], o: 0, t: 0 },
  g_off: { id: 'g_off', n: 'Risk-off', a: ['USD', 'JPY', 'CHF', 'GOLD'], o: 1, t: 0 }
};
export let gplan = { r: {}, p: {}, g: {} };
const liste = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && x))] : [];
const zahl = v => Number.isFinite(+v) ? +v : 0;
export function gplRein(v) {
  const o = { r: {}, p: {}, g: {} }, x = v && typeof v === 'object' ? v : {};
  Object.entries(x.r || {}).forEach(([id, e]) => { if (e && typeof e === 'object') o.r[id] = { b: ['bull', 'neu', 'bear'].includes(e.b) ? e.b : 'neu', on: e.on !== false, t: zahl(e.t) }; });
  Object.entries(x.p || {}).forEach(([id, e]) => { if (e && typeof e === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(e.d || ''))) o.p[id] = Object.assign({ id, d: e.d, tx: String(e.tx || ''), a: liste(e.a), c: zahl(e.c), t: zahl(e.t) }, e.del ? { del: true } : {}); });
  Object.entries(x.g || {}).forEach(([id, e]) => { if (e && typeof e === 'object') o.g[id] = Object.assign({ id, n: String(e.n || 'Group'), a: liste(e.a), o: zahl(e.o), t: zahl(e.t) }, e.del ? { del: true } : {}); });
  Object.keys(SAAT_G).forEach(id => { if (!o.g[id]) o.g[id] = JSON.parse(JSON.stringify(SAAT_G[id])); });
  return o;
}
export function gplSetzeAlle(v) { gplan = gplRein(v); }
export function gplVereinen(lokal, fremd) {
  const a = gplRein(lokal), b = gplRein(fremd), o = { r: {}, p: {}, g: {} };
  ['r', 'p', 'g'].forEach(k => new Set([...Object.keys(a[k]), ...Object.keys(b[k])]).forEach(id => {
    const x = a[k][id], y = b[k][id];
    o[k][id] = !x ? y : !y ? x : y.t > x.t ? y : x.t > y.t ? x : (y.del ? y : x);
  }));
  return o;
}
gplSetzeAlle(null);
function aendern(fn) { try { pushU(); fn(); save(); } catch (e) { alert('Could not save: ' + (e && e.message || e)); } }

const istAsset = id => syms.some(s => s.id === id);
const FX_IDS = () => ((SB_CATS.find(c => c.l === 'FX') || {}).ids || []).filter(istAsset);
const label = id => FX_IDS().includes(id) ? id : (gpName(id) || id);
const chip = (id, extra) => `<span class="ngp-rk-chip"${extra || ''}>${assetIconHtml(id, 16) || ''}<b>${escH(label(id))}</b></span>`;
function punkte(d) { return Object.values(gplan.p).filter(p => !p.del && p.d === d).sort((x, y) => (x.c - y.c) || x.id.localeCompare(y.id)); }
function gruppen() { return Object.values(gplan.g).filter(g => !g.del).sort((x, y) => (x.o - y.o) || x.id.localeCompare(y.id)); }

// Marker in den Charts (js/grosschart.js liest resNotes + diese): je Punkt und Asset ein Eintrag mit pm
export function npRecapNotizen() {
  const o = [];
  Object.values(gplan.p).forEach(p => { if (p.del || !p.tx.trim()) return; p.a.forEach(a => o.push({ id: 'rc:' + p.id + ':' + a, title: 'Market recap · ' + p.tx.trim(), body: '', bias: 'neu', pm: { a, d: p.d }, rc: true })); });
  return o;
}
export function npRecapVonMarker(id) { const p = gplan.p[String(id).split(':')[1]]; if (p) npRecapAuf(p.d); }

// ── Seite ────────────────────────────────────────────────────────────────
export function renderNotesSeite() {
  const s = document.getElementById('notizSicht'), body = document.getElementById('notizBody'), plan = document.getElementById('notizPlan');
  if (!s || !body || !plan) { renderThemen(); return; }
  s.innerHTML = `<span class="zp ngp-sw" role="group" aria-label="Notes view">${[['map', 'Market map'], ['plan', 'Gameplan'], ['eco', 'Economy']].map(([k, l]) =>
    `<button class="ind-hist-range-btn${_sicht === k ? ' on' : ''}" onclick="npSicht('${k}')">${l}</button>`).join('')}</span>`;
  body.style.display = _sicht === 'map' ? '' : 'none';
  plan.style.display = _sicht !== 'map' ? '' : 'none';
  if (_sicht === 'map') { renderThemen(); return; }
  // 947 (Nutzer 2026-12-18: "in der Notes-Kategorie die Wirtschaft darstellen"): Saeulen je Waehrung, KI-Zeile + Live-Score
  if (_sicht === 'eco') { try { plan.innerHTML = kiWirtschaftHtml(); } catch (e) { plan.innerHTML = `<div class="gp-leer">The economy view could not be built: ${escH(e && e.message || String(e))}</div>`; } return; }
  try { plan.innerHTML = `<div class="ngp ngp-v1">${rankingHtml()}${zeitleisteHtml()}</div>`; }
  catch (e) { plan.innerHTML = `<div class="gp-leer">The gameplan could not be built: ${escH(e && e.message || String(e))}</div>`; }
}
export function npSicht(k) { _sicht = k === 'plan' || k === 'eco' ? k : 'map'; renderNotesSeite(); }
export function npWoche(d) { _woche = d === 0 ? 0 : Math.max(-4, Math.min(12, _woche + d)); renderNotesSeite(); }
export function npStand() { return { sicht: _sicht, woche: _woche }; }

// ── Zeitleiste ───────────────────────────────────────────────────────────
function zeitleisteHtml() {
  const heute = todayStr(), w = wtag(heute);
  const basis = (w === 0 || w === 6) ? montag(dateAddStr(heute, 2)) : montag(heute);
  const start = dateAddStr(basis, _woche * 7), tage = [0, 1, 2, 3, 4, 5, 6].map(i => dateAddStr(start, i));
  // 886 (Nutzer 2026-12-11): "die ganzen News ueber dem Zeitstrahl ... einfach einen Button hin und dann oeffnet sich
  // ein Fenster zu den jeweiligen Tagen ... der ganz normale Kalender ... Mini-Fenster fuer den Tag ... alle Optionen
  // mit Filter". Der Knopf zaehlt mit denselben Filtern wie das Fenster (tagEvts).
  const notiz = {}; try { gpNotizenAlle().forEach(n => { (notiz[n.d] = notiz[n.d] || []).push(n); }); } catch (e) { }
  const spalte = (d, i) => {
    // Wochenende (884): Sonntagabend-UTC-Releases (NZD/AUD/JPY = Montagmorgen dort) nicht verschlucken - als Zaehler
    const we = i >= 5, ist = d === heute, vorbei = d < heute, n = tagEvts(d).length;
    const knopf = `<button class="ngp-kal${we ? ' we' : ''}${ist ? ' heute' : ''}${vorbei ? ' vorbei' : ''}" onclick="npTagAuf('${d}')" title="Open the calendar for ${WT[wtag(d)]} ${tagZahl(d)} ${monKurz(d)}"><b>${n}</b>${we ? '' : ` release${n === 1 ? '' : 's'}`}</button>`;
    const nn = notiz[d] || [];
    const punkte = nn.map(n => `<li>${n.a ? `<b>${escH(n.a)}</b> ` : ''}${escH(n.tx || n.ev || '')}</li>`).join('');
    return {
      ev: `<div style="grid-column:${i + 1}" class="ngp-c ngp-c-ev${we ? ' we' : ''}">${knopf}</div>`,
      pt: `<div style="grid-column:${i + 1}" class="ngp-c ngp-c-pt${we ? ' we' : ''}${ist ? ' heute' : ''}${vorbei ? ' vorbei' : ''}"><span class="ngp-dot"></span><span class="ngp-tag"><b>${WT[wtag(d)]}</b> ${tagZahl(d)}${ist ? ' · Today' : ''}</span></div>`,
      bl: `<div style="grid-column:${i + 1}" class="ngp-c ngp-c-bl${we ? ' we' : ''}">${we ? (nn.length ? `<span class="ngp-we-n">${nn.length}</span>` : '') : `${punkte ? `<ul class="ngp-pk">${punkte}</ul>` : ''}<button class="ngp-add" onclick="gpzNeu('${d}')">+ Point</button>`}</div>`,
      rc: `<div style="grid-column:${i + 1}" class="ngp-c ngp-c-rc${we ? ' we' : ''}">${we ? '' : `<button class="ngp-recap${rc(d) ? ' hat' : ''}" onclick="npRecapAuf('${d}')">Market recap${rc(d) ? ` <b>${rc(d)}</b>` : ''}</button>`}</div>`
    };
  };
  const rc = d => punkte(d).length;
  const sp = tage.map(spalte);
  const reihe = k => sp.map(x => x[k]).join('');
  const nav = `<span class="ngp-nav"><button class="btn ngp-nb" onclick="npWoche(-1)" aria-label="Previous week">‹</button><button class="btn ngp-nb${_woche === 0 ? ' on' : ''}" onclick="npWoche(0)">This week</button><button class="btn ngp-nb" onclick="npWoche(1)" aria-label="Next week">›</button></span>`;
  return `<div class="ngp-karte ngp-tl">
    <div class="ngp-kopf"><div><div class="ngp-kt">Timeline</div><div class="ngp-ks">Week ${kw(start)} · ${monKurz(start)} ${tagZahl(start)} – ${tagZahl(tage[6])}</div></div>
      <div class="ngp-kopf-r">${nav}<button class="btn" onclick="gpListeAuf()">Gameplans</button></div></div>
    <div class="ngp-gr">${reihe('ev')}<div class="ngp-linie"></div>${reihe('pt')}${reihe('bl')}${reihe('rc')}</div>
  </div>`;
}

// ── Tagesfenster: der normale Kalender fuer einen Tag (886) ─────────────────
// Ein Muster (Regel 11): Zeilen = calTableHtml wie auf der Kalenderseite (Jetzt-Linie, Vergangenes blass, Glocke,
// Countdown), Filter = DIESELBEN Einstellungen wie dort (calCcyFilter/calHighOnly, synchronisiert) - wer hier
// filtert, filtert auch die Kalenderseite und umgekehrt.
let _tag = '';
function tagEvts(d) {
  return (calEvts || []).filter(e => e && e.date === d)
    .filter(e => !calHighOnly || evtImpact(e) === 'high')
    .filter(e => calCcyFilter === 'ALL' || evtMatchesSym(e, calCcyFilter))
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
}
function tagFenster() {
  const el = document.getElementById('npTagBody'), t = document.getElementById('npTagTitel'); if (!el || !_tag) return;
  const d = _tag;
  if (t) t.textContent = fmtDayHdr(d);
  const opt = (document.getElementById('calCcySel') || {}).innerHTML || '<option value="ALL">All currencies</option>';
  const evs = tagEvts(d);
  const leer = calCcyFilter !== 'ALL' ? `No events for ${escH(calCcyFilter)} on this day.` : (calHighOnly ? 'No high-impact events on this day.' : 'No events on this day.');
  el.innerHTML = `<div class="ngp-tg-leiste">
      <span class="ngp-tg-nav"><button class="btn" onclick="npTagSchritt(-1)" aria-label="Previous day">‹</button><button class="btn" onclick="npTagSchritt(1)" aria-label="Next day">›</button></span>
      <span class="ngp-tg-f">${calCcyFilter !== 'ALL' ? `<button class="btn flt-x" onclick="npTagCcy('ALL')" title="Reset filter — back to All currencies" aria-label="Reset filter — back to All currencies">✕</button>` : ''}<select class="btn" id="npTagCcy" onchange="npTagCcy(this.value)" title="Filter the calendar by a single currency">${opt}</select><button class="btn${calHighOnly ? ' active' : ''}" onclick="npTagHigh()" title="Hides medium-/low-impact events and shows only high-impact news">${calHighOnly ? 'High-impact only' : 'All impacts'}</button></span>
    </div>
    <div class="ngp-tg-liste">${evs.length ? calTableHtml(evs, { collapsePast: false, allDates: [d], showNowLine: true }) : `<div class="cal-empty-day">${leer}</div>`}</div>`;
  const s = document.getElementById('npTagCcy'); if (s) s.value = calCcyFilter;
}
export function npTagAuf(d) { _tag = d; tagFenster(); openM('mNpTag'); }
export function npTagZu() { closeM('mNpTag'); _tag = ''; }
export function npTagSchritt(n) { if (!_tag) return; _tag = dateAddStr(_tag, n); tagFenster(); }
export function npTagCcy(v) { setCalCcyFilter(v); tagFenster(); renderNotesSeite(); }
export function npTagHigh() { window.toggleCalHighOnly(); tagFenster(); renderNotesSeite(); }


// ── Ranking: alle Waehrungen immer, weitere Assets frei; Bullish / Neutral / Bearish ─────────────────────
const GR = [['bull', 'Bullish', BC.bull], ['neu', 'Neutral', BC.neu], ['bear', 'Bearish', BC.bear]];
function rankingIds() {
  const fx = FX_IDS(), mehr = Object.entries(gplan.r).filter(([id, e]) => e.on && !fx.includes(id) && istAsset(id)).map(([id]) => id);
  return [...fx, ...mehr];
}
const biasVon = id => (gplan.r[id] && gplan.r[id].b) || 'neu';
function rankingHtml() {
  const ids = rankingIds();
  const kopf = `<div class="ngp-kopf"><div><div class="ngp-kt">Ranking</div><div class="ngp-ks"><b>Tap</b> an asset to move it · <i>drag on desktop</i></div></div><button class="btn ngp-rk-add" onclick="npPickAuf('rk')">+ Asset</button></div>`;
  return `<div class="ngp-karte ngp-rk ngp-rk-lanes">${kopf}<div class="ngp-rk-g">${GR.map(([k, l, c]) => {
    const da = ids.filter(id => biasVon(id) === k);
    return `<div class="ngp-rk-sp" data-b="${k}" style="--bc:${c}" ondragover="event.preventDefault()" ondrop="npRkDrop(event,'${k}')"><div class="ngp-rk-h"><span>${l}</span></div><div class="ngp-rk-cs">${da.map(id =>
      `<button type="button" class="ngp-rk-chip ngp-rk-b" draggable="true" ondragstart="event.dataTransfer.setData('text/plain','${escH(id)}')" onclick="npRkAuf('${escH(id)}')" title="${escH(gpName(id) || id)}">${assetIconHtml(id, 16) || ''}<b>${escH(label(id))}</b></button>`).join('') || '<span class="ngp-leer">Drop or tap an asset</span>'}</div></div>`;
  }).join('')}</div></div>`;
}
let _rk = '';
export function npRkSetze(id, b) {
  if (!['bull', 'neu', 'bear'].includes(b) || !istAsset(id)) return;
  aendern(() => { const e = gplan.r[id] || { on: true }; gplan.r[id] = { b, on: e.on !== false, t: Date.now() }; });
  if (_rk) { closeM('mNpRk'); _rk = ''; }
  renderNotesSeite();
}
export function npRkDrop(ev, b) { try { ev.preventDefault(); const id = ev.dataTransfer.getData('text/plain'); if (id) npRkSetze(id, b); } catch (e) { } }
export function npRkWeg(id) {
  if (FX_IDS().includes(id)) return;
  aendern(() => { const e = gplan.r[id] || { b: 'neu' }; gplan.r[id] = { b: e.b || 'neu', on: false, t: Date.now() }; });
  closeM('mNpRk'); _rk = ''; renderNotesSeite();
}
export function npRkAuf(id) {
  _rk = id; const el = document.getElementById('npRkBody'), t = document.getElementById('npRkTitel'); if (!el) return;
  if (t) t.textContent = gpName(id) || id;
  const b = biasVon(id);
  el.innerHTML = `<div class="ngp-rkw"><span class="zp ngp-rkw-zp" role="group" aria-label="Bias">${GR.map(([k, l, c]) =>
    `<button class="ind-hist-range-btn ngp-rkw-${k}${b === k ? ' on' : ''}" style="--bc:${c}" onclick="npRkSetze('${escH(id)}','${k}')">${l}</button>`).join('')}</span>
    ${FX_IDS().includes(id) ? '<div class="ngp-rc-hint"><i>Currencies always stay in the ranking</i></div>' : `<button class="btn ngp-rkw-weg" onclick="npRkWeg('${escH(id)}')">Remove from ranking</button>`}</div>`;
  openM('mNpRk');
}
export function npRkZu() { closeM('mNpRk'); _rk = ''; }

// ── Market recap ─────────────────────────────────────────────────────────
// Feste Spalten (Nutzer: "die Luecken dazwischen bleiben bestehen") - Commodities = Metals + Energy (Wahl
// 2026-12-11), Yields stehen bei Forex.
const SPALTEN = [
  ['Forex', ['FX', 'Yields']],
  ['Commodities', ['Metals', 'Energy']],
  ['Indices & stocks', ['Indices', 'Stocks']],
  ['Crypto', ['Crypto']]
];
const idsVon = labels => labels.flatMap(l => (SB_CATS.find(c => c.l === l) || {}).ids || []).filter(istAsset);
function zeileHtml(p) {
  return `<div class="ngp-az">${SPALTEN.map(([l, cats]) => { const ids = idsVon(cats).filter(i => p.a.includes(i));
    return `<div class="ngp-az-sp"><div class="ngp-az-h">${l}</div><div class="ngp-az-cs">${ids.length ? ids.map(id =>
      `<span class="ngp-rk-chip ngp-az-c">${assetIconHtml(id, 16) || ''}<b>${escH(label(id))}</b><button type="button" class="ngp-az-x" onclick="npRcAssetWeg('${p.id}','${escH(id)}')" aria-label="Remove ${escH(label(id))}" title="Remove ${escH(label(id))}">×</button></span>`).join('') : '<span class="ngp-az-leer">—</span>'}</div></div>`; }).join('')}</div>`;
}
let _rcTag = '';
function recapFenster() {
  const el = document.getElementById('npRecapBody'), t = document.getElementById('npRecapTitel'); if (!el || !_rcTag) return;
  const d = _rcTag, ps = punkte(d);
  if (t) t.textContent = 'Market recap · ' + WT[wtag(d)] + ' ' + tagZahl(d) + ' ' + monKurz(d);
  el.innerHTML = `<div class="ngp-rc-sek"><div class="ngp-rc-h"><span>What moved the market</span><button class="btn ngp-rc-plus" onclick="npRcNeu()">+ Point</button></div>
      <div class="ngp-rc-hint">Each point = <b>marker</b> in the charts of its assets</div>
      ${ps.length ? ps.map((p, i) => `<div class="ngp-rc-p" data-id="${p.id}"><div class="ngp-rc-pt"><span class="ngp-rc-nr">${i + 1}</span>
        <input class="finp ngp-rc-in" id="npRcTx_${p.id}" value="${escH(p.tx)}" placeholder="What moved the market?" onchange="npRcText('${p.id}',this.value)">
        <button class="btn ngp-rc-as" onclick="npPickAuf('rc','${p.id}')">+ Assets</button><button class="btn ngp-rc-weg" onclick="npRcWeg('${p.id}')" aria-label="Delete point" title="Delete point">Delete</button></div>${zeileHtml(p)}</div>`).join('')
        : '<div class="ngp-leer ngp-rc-leer">No point yet · tap <b>+ Point</b></div>'}
    </div>`;
}
export function npRecapAuf(d) { _rcTag = d; recapFenster(); openM('mNpRecap'); }
export function npRecapZu() { closeM('mNpRecap'); _rcTag = ''; renderNotesSeite(); }
export function npRcNeu() {
  if (!_rcTag) return; const id = neuId('rc'), now = Date.now();
  aendern(() => { gplan.p[id] = { id, d: _rcTag, tx: '', a: [], c: now, t: now }; });
  recapFenster(); const i = document.getElementById('npRcTx_' + id); if (i) try { i.focus(); } catch (e) { }
}
export function npRcText(id, v) {
  const p = gplan.p[id]; if (!p || p.del || p.tx === String(v)) return;
  aendern(() => { gplan.p[id] = Object.assign({}, p, { tx: String(v), t: Date.now() }); });
}
export function npRcWeg(id) {
  const p = gplan.p[id]; if (!p) return;
  if (p.tx.trim() && !confirm('Delete this point and its chart markers?')) return;
  aendern(() => { gplan.p[id] = Object.assign({}, p, { del: true, t: Date.now() }); });
  recapFenster();
}
export function npRcAssetWeg(id, a) {
  const p = gplan.p[id]; if (!p) return;
  aendern(() => { gplan.p[id] = Object.assign({}, p, { a: p.a.filter(x => x !== a), t: Date.now() }); });
  recapFenster();
}

// ── Asset-Auswahl: kompletter Filter nach Gruppen (in den 4 Recap-Spalten) + eigene Gruppen daneben ─────────
// Ziel 'rc' (Assets eines Recap-Punkts), 'rk' (Ranking), 'grp' (Mitglieder einer Gruppe bearbeiten).
// Klick auf eine Gruppe ERGAENZT die Auswahl - vorher gewaehlte Assets bleiben (Nutzer: "Das ist wichtig").
let _pick = null; const _pickStapel = [];
function pickFenster() {
  const el = document.getElementById('npPickBody'), t = document.getElementById('npPickTitel'), ok = document.getElementById('npPickOk'); if (!el || !_pick) return;
  const P = _pick, grp = P.k === 'grp' ? gplan.g[P.id] : null;
  if (t) t.textContent = P.k === 'grp' ? 'Edit group' : P.k === 'rk' ? 'Assets in the ranking' : 'Assets for this point';
  if (ok) ok.textContent = P.k === 'grp' ? 'Save group' : 'Apply';
  const fx = FX_IDS();
  const links = `<div class="ngp-pick-f">${SPALTEN.map(([l, cats]) => `<div class="ngp-pick-sp"><div class="ngp-az-h">${l}</div>${cats.map(c => { const ids = idsVon([c]); if (!ids.length) return '';
    return `<div class="ngp-pick-g">${cats.length > 1 ? `<div class="ngp-pick-gl">${escH(c)}</div>` : ''}<div class="ngp-pick-cs">${ids.map(id => { const fest = P.k === 'rk' && fx.includes(id);
      return `<button type="button" class="ngp-pick-c${P.sel.has(id) ? ' on' : ''}${fest ? ' fest' : ''}"${fest ? ' disabled title="Currencies always stay in the ranking"' : ''} onclick="npPickT('${escH(id)}')">${escH(label(id))}</button>`; }).join('')}</div></div>`; }).join('')}</div>`).join('')}</div>`;
  const rechts = grp
    ? `<div class="ngp-pick-gr"><div class="ngp-pick-gl">Group name</div><input class="finp" id="npGrpName" value="${escH(grp.n)}" maxlength="40">
        <div class="ngp-rc-hint"><b>${P.sel.size}</b> assets selected</div><button class="btn ngp-grp-weg" onclick="npGrpWeg()">Delete group</button></div>`
    : `<div class="ngp-pick-gr"><div class="ngp-pick-gl">Groups</div>${gruppen().map(g => `<div class="ngp-grp${g.id === 'g_off' ? ' off' : ''}">
        <button type="button" class="ngp-grp-n" onclick="npPickGruppe('${g.id}')" title="Add all ${g.a.filter(istAsset).length} assets of ${escH(g.n)}">${escH(g.n)}<span class="ngp-grp-z">${g.a.filter(istAsset).length}</span></button>
        <button type="button" class="ngp-grp-e" onclick="npGrpAuf('${g.id}')">Edit</button></div>`).join('')}
        <button type="button" class="ngp-grp ngp-grp-neu" onclick="npGrpNeu()">+ New group</button>
        <div class="ngp-rc-hint">Tap a group: its assets are <b>added</b> · assets picked before <b>stay</b></div></div>`;
  el.innerHTML = `<div class="ngp-pick">${links}${rechts}</div>`;
}
function pickStart(P) { if (_pick) _pickStapel.push(_pick); _pick = P; pickFenster(); openM('mNpPick'); }
export function npPickAuf(k, id) {
  if (k === 'rc') { const p = gplan.p[id]; if (!p) return; pickStart({ k, id, sel: new Set(p.a) }); }
  else if (k === 'rk') pickStart({ k, sel: new Set(rankingIds()) });
}
export function npPickT(id) { if (!_pick) return; if (_pick.sel.has(id)) _pick.sel.delete(id); else _pick.sel.add(id); pickFenster(); }
export function npPickGruppe(gid) { const g = gplan.g[gid]; if (!_pick || !g) return; g.a.filter(istAsset).forEach(a => _pick.sel.add(a)); pickFenster(); }
function pickWeiter() { _pick = _pickStapel.pop() || null; if (_pick) pickFenster(); else closeM('mNpPick'); }
export function npPickZu() { pickWeiter(); }
export function npPickOk() {
  const P = _pick; if (!P) return;
  if (P.k === 'rc') { const p = gplan.p[P.id]; if (p) aendern(() => { gplan.p[P.id] = Object.assign({}, p, { a: [...P.sel], t: Date.now() }); }); }
  else if (P.k === 'rk') aendern(() => { const fx = FX_IDS(), now = Date.now();
    Object.keys(gplan.r).forEach(id => { if (!fx.includes(id) && gplan.r[id].on && !P.sel.has(id)) gplan.r[id] = Object.assign({}, gplan.r[id], { on: false, t: now }); });
    P.sel.forEach(id => { if (fx.includes(id)) return; const e = gplan.r[id]; if (!e || !e.on) gplan.r[id] = { b: (e && e.b) || 'neu', on: true, t: now }; }); });
  else if (P.k === 'grp') { const g = gplan.g[P.id], n = (document.getElementById('npGrpName') || {}).value;
    if (g) aendern(() => { gplan.g[P.id] = Object.assign({}, g, { n: String(n || g.n).trim() || g.n, a: [...P.sel], t: Date.now() }); }); }
  pickWeiter(); recapFenster(); renderNotesSeite();
}
// Gruppen
export function npGrpAuf(gid) { const g = gplan.g[gid]; if (!g) return; pickStart({ k: 'grp', id: gid, sel: new Set(g.a.filter(istAsset)) }); }
export function npGrpNeu() {
  const id = neuId('g'), o = gruppen().reduce((m, g) => Math.max(m, g.o), 0) + 1;
  aendern(() => { gplan.g[id] = { id, n: 'New group', a: [], o, t: Date.now() }; });
  npGrpAuf(id);
}
export function npGrpWeg() {
  const P = _pick; if (!P || P.k !== 'grp') return; const g = gplan.g[P.id]; if (!g) return;
  if (!confirm('Delete the group "' + g.n + '"?')) return;
  aendern(() => { gplan.g[P.id] = Object.assign({}, g, { del: true, t: Date.now() }); });
  pickWeiter();
}
