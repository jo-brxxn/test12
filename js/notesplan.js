'use strict';
// ══ NOTES | GAMEPLAN: GROBE ANORDNUNG IN 5 VARIANTEN (Vorschau, VERSION-CHECK-882) ═══════════════════════
// Nutzer 2026-12-11: "die Gameplan-Kategorie in die Notes-Kategorie verschieben ... oben einmal hin und her
// switchen ... keinen klassischen Kalender mehr, sondern eine Zeitleiste ... eine Woche lang ... fuer jeden Tag ein
// Punkt ... 7 Punkte ... Samstag und Sonntag ganz rechts und eher enger zusammen ... graeulicher ... unter diesen
// Punkten untereinander Stichpunkte ... ueber diesen Punkten Kalender-Events ... Strich mit der Uhrzeit ... das erste
// Event ... abgeblasst ... ganz unten ... Market Recap ... What moved the market ... Plus ... Assets hinzufuegen ...
// Marker in deren Charts ... Forex, Metalle, Stocks, Krypto ... Luecken bleiben bestehen ... Risk-On-Gruppe und eine
// Risk-Off-Gruppe ... Ranking ... alle Waehrungen ... Bullish, neutral oder bearish ... Biasfarben".
// Und: "Musst nicht alles direkt umsetzen, du kannst erstmal nur die grobe Anordnung machen der ganzen Elemente.
// Und das kann ich dann Ja sagen und dann setze es erst um."
// => VORSCHAU: nur Anordnung. Wahl gilt nur fuer die Sitzung (kein Sync, nichts gespeichert). Ereignisse und
// Stichpunkte sind echt (Kalender, Zeitleisten-Notizen der Gameplans), das Ranking und der Recap sind BEISPIELE
// (ausdruecklich so beschriftet) - sie bekommen erst nach dem Ja eigene, synchronisierte Daten.
import {escH,syms,todayStr,calEvts,calHighOnly,calCcyFilter,assetIconHtml,SB_CATS,openM,closeM} from './main.js';
import {evtImpact,evtMatchesSym,dateAddStr,fmtDayHdr,calTableHtml,setCalCcyFilter} from './calendar.js';
import {gpNotizenAlle} from './gameplan.js';
import {renderThemen} from './themen.js';
import {BC} from './constants.js';

let _sicht = 'map';      // 'map' = Market map (js/themen.js) | 'plan' = Gameplan
let _var = '1';
let _woche = 0;
const NAMEN = { '1': 'Ranking on top', '2': 'Ranking left', '3': 'Ranking right', '4': 'Ranking strip', '5': 'Timeline first' };
const WT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wtag = d => new Date(d + 'T12:00:00Z').getUTCDay();
const tagZahl = d => new Date(d + 'T12:00:00Z').getUTCDate();
const monKurz = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
function montag(d) { const w = wtag(d); return dateAddStr(d, w === 0 ? -6 : 1 - w); }
const kw = d => { const x = new Date(d + 'T12:00:00Z'); const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate() + 4 - (x.getUTCDay() || 7))); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };

// ── Seite ────────────────────────────────────────────────────────────────
export function renderNotesSeite() {
  const s = document.getElementById('notizSicht'), body = document.getElementById('notizBody'), plan = document.getElementById('notizPlan');
  if (!s || !body || !plan) { renderThemen(); return; }
  s.innerHTML = `<span class="zp ngp-sw" role="group" aria-label="Notes view">${[['map', 'Market map'], ['plan', 'Gameplan']].map(([k, l]) =>
    `<button class="ind-hist-range-btn${_sicht === k ? ' on' : ''}" onclick="npSicht('${k}')">${l}</button>`).join('')}</span>`;
  body.style.display = _sicht === 'map' ? '' : 'none';
  plan.style.display = _sicht === 'plan' ? '' : 'none';
  if (_sicht === 'map') { renderThemen(); return; }
  try { plan.innerHTML = planHtml(); } catch (e) { plan.innerHTML = `<div class="gp-leer">Gameplan preview could not be built: ${escH(e && e.message || String(e))}</div>`; }
}
export function npSicht(k) { _sicht = k === 'plan' ? 'plan' : 'map'; renderNotesSeite(); }
export function npVariante(v) { if (NAMEN[v]) _var = v; renderNotesSeite(); }
export function npWoche(d) { _woche = d === 0 ? 0 : Math.max(-4, Math.min(12, _woche + d)); renderNotesSeite(); }

function planHtml() {
  const leiste = `<div class="ngp-vleiste"><span class="ngp-vl-l">Preview · layout</span><span class="zp" role="group" aria-label="Layout">${Object.keys(NAMEN).map(v =>
    `<button class="ind-hist-range-btn${_var === v ? ' on' : ''}" onclick="npVariante('${v}')" title="${NAMEN[v]}">${v}</button>`).join('')}</span><span class="ngp-vl-n">${NAMEN[_var]}</span></div>`;
  const tl = zeitleisteHtml(), rk = form => rankingHtml(form);
  const inner = {
    '1': `${rk('lanes')}${tl}`,
    '2': `<div class="ngp-2sp ngp-2sp-l">${rk('stack')}${tl}</div>`,
    '3': `<div class="ngp-2sp ngp-2sp-r">${tl}${rk('stack')}</div>`,
    '4': `${rk('strip')}${tl}`,
    '5': `${tl}${rk('lanes')}`
  }[_var];
  return `${leiste}<div class="ngp ngp-v${_var}">${inner}</div>`;
}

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
      rc: `<div style="grid-column:${i + 1}" class="ngp-c ngp-c-rc${we ? ' we' : ''}">${we ? '' : `<button class="ngp-recap" onclick="npRecapAuf('${d}')">Market recap</button>`}</div>`
    };
  };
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

// ── Ranking (BEISPIEL-Verteilung, bis der Nutzer selbst einordnet) ─────────
const BEISPIEL = { bull: ['USD', 'JPY'], neu: ['EUR', 'GBP', 'CHF', 'CAD'], bear: ['AUD', 'NZD'] };
const GR = [['bull', 'Bullish', BC.bull], ['neu', 'Neutral', BC.neu], ['bear', 'Bearish', BC.bear]];
const chip = id => `<span class="ngp-rk-chip">${assetIconHtml(id, 16) || ''}<b>${escH(id)}</b></span>`;
function rankingHtml(form) {
  const kopf = `<div class="ngp-kopf"><div><div class="ngp-kt">Ranking</div><div class="ngp-ks"><i>Example placement</i> · you sort them after the go</div></div><button class="btn ngp-rk-add">+ Asset</button></div>`;
  if (form === 'strip') {
    const alle = [...BEISPIEL.bull.map(i => [i, 'bull']), ...BEISPIEL.neu.map(i => [i, 'neu']), ...BEISPIEL.bear.map(i => [i, 'bear'])];
    return `<div class="ngp-karte ngp-rk ngp-rk-strip">${kopf}<div class="ngp-st">${GR.map(([k, l, c]) =>
      `<div class="ngp-st-z ngp-st-${k}" style="--bc:${c}"><div class="ngp-st-l">${l}</div><div class="ngp-st-c">${alle.filter(x => x[1] === k).map(x => chip(x[0])).join('')}</div></div>`).join('')}</div></div>`;
  }
  return `<div class="ngp-karte ngp-rk ngp-rk-${form}">${kopf}<div class="ngp-rk-g">${GR.map(([k, l, c]) =>
    `<div class="ngp-rk-sp" style="--bc:${c}"><div class="ngp-rk-h"><span>${l}</span><b>${BEISPIEL[k].length}</b></div><div class="ngp-rk-cs">${BEISPIEL[k].map(chip).join('')}</div></div>`).join('')}</div></div>`;
}

// ── Market recap: Fenster, grobe Anordnung (Beispiel-Inhalt) ───────────────
const SPALTEN = [
  ['Forex', ['FX', 'Yields']],
  ['Metals & energy', ['Metals', 'Energy']],
  ['Indices & stocks', ['Indices', 'Stocks']],
  ['Crypto', ['Crypto']]
];
const GRUPPEN = { 'Risk-on': ['AUD', 'NZD', 'CAD', 'SP500', 'NAS', 'RUSSELL', 'DAX', 'BTC', 'SOL', 'COPPER', 'OIL'], 'Risk-off': ['USD', 'JPY', 'CHF', 'GOLD'] };
const idsVon = labels => SB_CATS.filter(c => labels.includes(c.l)).flatMap(c => c.ids).filter(id => syms.some(s => s.id === id));
function zeileHtml(gewaehlt) {
  return `<div class="ngp-az">${SPALTEN.map(([l, cats]) => { const ids = idsVon(cats).filter(i => gewaehlt.includes(i));
    return `<div class="ngp-az-sp"><div class="ngp-az-h">${l}</div><div class="ngp-az-cs">${ids.length ? ids.map(chip).join('') : '<span class="ngp-az-leer">—</span>'}</div></div>`; }).join('')}</div>`;
}
export function npRecapAuf(d) {
  const el = document.getElementById('npRecapBody'), t = document.getElementById('npRecapTitel'); if (!el) return;
  if (t) t.textContent = 'Market recap · ' + WT[wtag(d)] + ' ' + tagZahl(d) + ' ' + monKurz(d);
  const bsp = [
    { tx: 'Fed cut 25 bp, dot plot more hawkish than expected', a: ['USD', 'JPY', 'GOLD', 'SP500', 'NAS', 'BTC'] },
    { tx: 'China data weak, iron ore and AUD lower', a: ['AUD', 'NZD', 'COPPER', 'IRONORE'] }
  ];
  const sel = bsp[0].a.concat(['CHF']);
  el.innerHTML = `<div class="ngp-rc-sek"><div class="ngp-rc-h"><span>What moved the market</span><button class="btn ngp-rc-plus">+ Point</button></div>
      <div class="ngp-rc-hint"><i>Example content</i> · each point becomes a marker in the charts of its assets</div>
      ${bsp.map((p, i) => `<div class="ngp-rc-p"><div class="ngp-rc-pt"><span class="ngp-rc-nr">${i + 1}</span><span class="ngp-rc-tx">${escH(p.tx)}</span><button class="btn ngp-rc-as">Assets</button></div>${zeileHtml(p.a)}</div>`).join('')}
    </div>
    <div class="ngp-rc-sek"><div class="ngp-rc-h"><span>Add assets · point 1</span></div>
      <div class="ngp-pick">
        <div class="ngp-pick-f">${SB_CATS.filter(c => c.ids.some(id => syms.some(s => s.id === id))).map(c => `<div class="ngp-pick-g"><div class="ngp-pick-gl">${escH(c.l)}</div><div class="ngp-pick-cs">${c.ids.filter(id => syms.some(s => s.id === id)).map(id =>
          `<span class="ngp-pick-c${sel.includes(id) ? ' on' : ''}">${escH(id)}</span>`).join('')}</div></div>`).join('')}</div>
        <div class="ngp-pick-gr"><div class="ngp-pick-gl">Groups</div>${Object.keys(GRUPPEN).map(g => `<div class="ngp-grp${g === 'Risk-off' ? ' off' : ''}"><span class="ngp-grp-n">${g}</span><span class="ngp-grp-z">${GRUPPEN[g].length}</span><span class="ngp-grp-e">Edit</span></div>`).join('')}
          <div class="ngp-grp ngp-grp-neu">+ New group</div>
          <div class="ngp-rc-hint">Tap a group: its assets are <b>added</b> to the selection · assets you picked before stay selected</div></div>
      </div></div>`;
  openM('mNpRecap');
}
export function npRecapZu() { closeM('mNpRecap'); }
