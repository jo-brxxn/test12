'use strict';
// ══ GAMEPLAN-ZEITSTRAHL: 5 DESIGNS ZUM UMSCHALTEN (Prototyp, Runde 4, VERSION-CHECK-875) ════════════════════
// Nutzer 2026-12-06: "eine Art Zeitleiste ... Wochentage ... der kommenden naechsten Wochen ... einen Punkt
// hinzufuegen ... ein Asset ... ein passendes Event ... vorgefiltert ... Uhrzeit uebernommen ... Telegram".
// Runde 1 (871) + Runde 2 (872: Rail, Spine, Week planner, Up next, Horizon map) - Nutzer 2026-12-08: "Ich finde
// Variante 3 gut aber auch die kann man besser machen benutz mehr Kontraste und Farben und mach klar erkennbar was
// unterschiedlich ist und nicht zusammengehoert gib mir wieder 5 Varianten". Runde 3 = 5 Auspraegungen des Week
// planner. Runde 4 (875) = Arbeitskalender in Navy-Stufen (Beschreibung unten bei "Arbeitskalender").
// PROTOTYP: Wahl nur fuer die Sitzung (kein Sync), wie js/kopfband.js. Nach der Wahl: Design fest, Rest weg.
// Daten: gameplans[Asset].n (js/gameplan.js) - Cross-Device ueber snap()/gpVereinen, Telegram ueber eventAlerts.
import {escH,escJH,syms,todayStr,getSymEventsAll,assetIconHtml,watchlistedAssetIds,watchlistPairs,watchInvolvedAssets,
  SB_CATS,curPage,openM,calEvts,evtDismissKey,closeM} from './main.js';
import {evtImpact,evtTimeValid,dateAddStr,fmtDayHdr} from './calendar.js';
import {gpNotizenAlle,gpNotiz,gpNotizSpeichern,gpNotizLoeschen,gpName,renderGameplan} from './gameplan.js';

const VARIANTEN = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const NAMEN = { '1': 'Calendar · Sessions', '2': 'Timeline · Week strip', '3': 'Timeline · Day lanes', '4': 'Timeline · Asset lanes', '5': 'Timeline · Two weeks', '6': 'Calendar · Month', '7': 'Calendar · Two weeks', '8': 'Calendar · Session grid', '9': 'Calendar · Day cards' };
let _var = '1';
let _woche = 0;               // Wochen-Versatz ab dieser Woche (Sitzung)
const WOCHE_MIN = -4, WOCHE_MAX = 12;   // Kalender reicht 3 Monate (docs/data-sources.md)
const WT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ── Datum ──────────────────────────────────────────────────────────────────
const wtag = d => new Date(d + 'T12:00:00Z').getUTCDay();
function montag(d) { const w = wtag(d); return dateAddStr(d, w === 0 ? -6 : 1 - w); }
function werktage(start, wochen) { const o = []; for (let w = 0; w < wochen; w++) for (let i = 0; i < 5; i++) o.push(dateAddStr(start, w * 7 + i)); return o; }
const tagZahl = d => new Date(d + 'T12:00:00Z').getUTCDate();
const monKurz = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
const kw = d => { const x = new Date(d + 'T12:00:00Z'); const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate() + 4 - (x.getUTCDay() || 7))); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
// Am Wochenende ist "diese Woche" die kommende (Nutzer: "der kommenden naechsten Wochen")
function basisMontag() { const h = todayStr(), w = wtag(h); return w === 0 || w === 6 ? montag(dateAddStr(h, 2)) : montag(h); }
function startTag() { return dateAddStr(basisMontag(), _woche * 7); }
const spanne = (a, b) => `${monKurz(a)} ${tagZahl(a)} – ${monKurz(b) !== monKurz(a) ? monKurz(b) + ' ' : ''}${tagZahl(b)}`;
// ── Daten ──────────────────────────────────────────────────────────────────
function notizenNachTag() { const m = {}; gpNotizenAlle().forEach(n => { (m[n.d] = m[n.d] || []).push(n); }); return m; }
const impStufe = ev => { const i = String(evtImpact(ev) || '').toLowerCase(); return i === 'high' ? 3 : i === 'medium' ? 2 : 1; };
function eventsAm(d, min) { return (calEvts || []).filter(e => e && e.date === d && impStufe(e) >= min).sort((a, b) => (a.time || '').localeCompare(b.time || '')); }
function angeheftet() {
  const ids = syms.map(s => s.id), s = new Set();
  try { watchlistedAssetIds(ids).forEach(x => s.add(x)); } catch (e) { }
  try { watchlistPairs().forEach(p => watchInvolvedAssets(p.name).forEach(x => { if (ids.includes(x)) s.add(x); })); } catch (e) { }
  return ids.filter(x => s.has(x));
}
const istAsset = id => syms.some(s => s.id === id);
const zeit = t => t && evtTimeValid(t) ? escH(t) : '';
const glocke = (n = 11) => `<svg class="gz-gl" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;
const auf = n => `gpzNotizAuf('${escJH(n.a)}','${escJH(n.id)}')`;
const neuAm = (d, a) => `gpzNeu('${escJH(d)}','${escJH(a || '')}')`;
const tgAn = n => n.tg && n.tm;

// ── Kopf ───────────────────────────────────────────────────────────────────
function kopf(sub, mitNav) {
  const sch = VARIANTEN.map(k => `<button type="button" class="ind-hist-range-btn${k === _var ? ' on' : ''}" aria-pressed="${k === _var}" onclick="gpzVariante('${k}')" title="${NAMEN[k]}">${k}</button>`).join('');
  const nav = mitNav ? `<span class="gz-nav"><button type="button" class="btn gz-pf" onclick="gpzWoche(-1)" aria-label="Previous week"${_woche <= WOCHE_MIN ? ' disabled' : ''}>&#8249;</button><button type="button" class="btn" onclick="gpzWoche(0)"${_woche === 0 ? ' disabled' : ''}>This week</button><button type="button" class="btn gz-pf" onclick="gpzWoche(1)" aria-label="Next week"${_woche >= WOCHE_MAX ? ' disabled' : ''}>&#8250;</button></span>` : '';
  return `<div class="gz-kopf">
    <div class="gz-kt-w"><b class="gz-kt">Timeline</b><span class="gz-ks">${sub}</span></div>
    ${nav}
    <span class="gz-lay"><span class="gz-lay-l">Design · <b>${NAMEN[_var]}</b></span><span class="zp" role="group" aria-label="Timeline design">${sch}</span></span>
    <span class="gz-akt"><button type="button" class="btn gz-gpb" onclick="gpListeAuf()" title="All gameplans in a window">Gameplans</button><button type="button" class="btn g" onclick="gpzNeu('','')">+ Add note</button></span>
  </div>`;
}
function zaehler(L) { const t = L.filter(tgAn).length; return `<b>${L.length}</b> note${L.length === 1 ? '' : 's'}${t ? ` · <b>${t}</b> with Telegram` : ''}`; }

// ── Arbeitskalender: 5 Auspraegungen (Runde 4) ──────────────────────────
// Nutzer 2026-12-09: "Variante 1 am besten, aber das ist auch zu bunt. Nutzt lieber 2, 3 Farben, die aehnlich sind
// ... nur die wichtigen Sachen eingefaerbt ... relativ symmetrisch und clean ... wie so ein Arbeitskalender, wo halt
// einfach die ganzen Termine so drin stehen". Farben: EINE Familie (Navy) in drei Stufen -
//   Notiz = Navy voll (wichtigste), High-Impact-Termin = Navy-Hauch mit Navy-Kante, Sitzungen = kaum sichtbare Toene;
//   alles andere grau. Keine Flaggen, keine Asset-Farben. Termine stehen ausgeschrieben drin (Uhrzeit, Waehrung, Name),
//   Tipp auf einen Termin = Notiz dazu anlegen. Der eigene Termin einer Notiz steht nur einmal (als Notiz).
//   1 Sessions      - Zeitraster 00-24 wie Runde 3 / Design 1 (Sitzungs-Hintergrund), Termine in der Randspur
//   2 Hour rows     - Zeilen = Stunden mit Eintraegen, leere Strecken als "quiet", Zellen gleich breit
//   3 Agenda        - je Tag eine Spalte mit allen Eintraegen der Reihe nach, Sitzung als Zwischenzeile
//   4 List          - Liste der Woche wie die Listenansicht eines Kalenders: Tag | Uhrzeit | Waehrung | Eintrag | Notiz
//   5 Session rows  - Zeilen = Asia / London / London + New York / New York (Ortszeit), Spalten = Tage
const pad = h => String(Math.floor(h)).padStart(2, '0');
const hm = x => { const h = ((Math.floor(x) % 24) + 24) % 24, m = Math.round((x - Math.floor(x)) * 60); return pad(h) + ':' + String(m).padStart(2, '0'); };
const stunde = t => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
const zeitOk = t => !!t && /^\d{1,2}:\d{2}$/.test(t) && evtTimeValid(t);
// Sitzungen in UTC, luecken- und ueberschneidungsfrei (Zeilen von Design 5, Toene von 1/2/3)
const SITZ4 = [['asia', 'Asia', 22, 7], ['ldn', 'London', 7, 12], ['ov', 'London + New York', 12, 16], ['ny', 'New York', 16, 22]];
const offH = d => -new Date(d + 'T12:00:00').getTimezoneOffset() / 60;
function sitzVon(h, d) { const u = ((h - offH(d)) % 24 + 24) % 24; const s = SITZ4.find(([, , a, b]) => a < b ? u >= a && u < b : u >= a || u < b); return s ? s[0] : 'asia'; }
const SITZ_N = Object.fromEntries(SITZ4.map(x => [x[0], x[1]]));
const sitzSpanne = (k, d) => { const s = SITZ4.find(x => x[0] === k), o = offH(d); return hm(s[2] + o) + '–' + hm(s[3] + o); };

function wocheDaten() {
  const st = startTag(), tage = werktage(st, 1), heute = todayStr(), N = notizenNachTag(), jetzt = new Date(), E = {};
  tage.forEach(d => { const nk = new Set((N[d] || []).map(n => n.ek).filter(Boolean)); E[d] = eventsAm(d, 3).filter(e => !nk.has(evtDismissKey(e))); });
  return { st, tage, heute, N, E, jetztH: jetzt.getHours() + jetzt.getMinutes() / 60, L: tage.flatMap(d => N[d] || []) };
}
const vb = (W, d) => d < W.heute ? ' vorbei' : '';
function notizHtml(n, v, mitText) {
  return `<button type="button" class="gzk-n${v}" onclick="event.stopPropagation();${auf(n)}">
    <span class="gzk-z"><b>${zeitOk(n.tm) ? escH(n.tm) : 'All day'}</b><span>${escH(gpName(n.a))}</span>${tgAn(n) ? glocke(10) : ''}</span>
    <span class="gzk-t">${escH(n.ev || 'Note')}</span>${mitText && n.tx.trim() ? `<span class="gzk-x">${escH(n.tx.trim())}</span>` : ''}</button>`;
}
const termKlick = (e, d) => { const c = String(e.currencies || ''); return `gpzNeu('${escJH(d)}','${escJH(istAsset(c) ? c : '')}','${escJH(evtDismissKey(e))}')`; };
function tagKopf(W, d, mehr) {
  const n = (W.N[d] || []).length, r = W.E[d].length;
  return `<div class="gzp-kopf${d === W.heute ? ' heute' : ''}${d < W.heute ? ' vorbei' : ''}"><span class="gzp-kw">${d === W.heute ? 'Today' : WT[wtag(d)]}</span><b>${tagZahl(d)}</b>
    <span class="gzk-kz">${n ? `<b>${n}</b> note${n === 1 ? '' : 's'} · ` : ''}${r} release${r === 1 ? '' : 's'}</span>${mehr || ''}</div>`;
}
const fuss = extra => `<div class="gz-fuss">${extra || ''}<span><i class="gzk-lg n"></i>my note</span><span><i class="gzk-lg r"></i>high-impact release | <i>tap to add a note</i></span><span>Tap a day | <b>add note</b></span></div>`;
const sitzLegende = () => SITZ4.map(([k, l]) => `<span><i class="gzk-lg s-${k}"></i>${l}</span>`).join('');
const wochenKopf = W => kopf(`Week ${kw(W.st)} · ${spanne(W.tage[0], W.tage[4])} · ${zaehler(W.L)}`, true);

// ── 1: Sessions (Zeitraster) ────────────────────────────────────────────────
const PX1 = 24, BH1 = 46;
function spuren(nz, Y, hoehe) {   // Notizen derselben Zeitspanne nebeneinander (Bahnen)
  const ende = [], o = [];
  nz.forEach(n => { const y = Y(stunde(n.tm)); let b = ende.findIndex(e => e <= y); if (b < 0) { b = ende.length; ende.push(0); } ende[b] = y + hoehe + 4; o.push({ n, y, b }); });
  return { o, bahnen: Math.max(1, ende.length) };
}
function stapeln(items, h) { let ende = -1e9; return items.sort((a, b) => a.y - b.y).map(x => { const y = Math.max(x.y, ende + 2); ende = y + h; return Object.assign({}, x, { y }); }); }
function v1() {
  const W = wocheDaten(), Y = h => h * PX1, H = 24 * PX1;
  const achse = [3, 6, 9, 12, 15, 18, 21].map(h => `<span style="top:${Y(h)}px">${pad(h)}:00</span>`).join('');
  // Sitzungs-Abschnitte (halbe Stunden zusammengefasst)
  const seg = []; for (let h = 0; h < 24; h += 0.5) { const k = sitzVon(h, W.tage[0]), l = seg[seg.length - 1]; if (l && l.k === k) l.b = h + 0.5; else seg.push({ k, a: h, b: h + 0.5 }); }
  const band = cls => seg.map(x => `<i class="${cls} s-${x.k}" style="top:${Y(x.a)}px;height:${(x.b - x.a) * PX1}px"${cls === 'gzk-sb' ? ` title="${SITZ_N[x.k]}"` : ''}></i>`).join('');
  const koepfe = W.tage.map(d => { const ganz = (W.N[d] || []).filter(n => !zeitOk(n.tm)); return tagKopf(W, d, ganz.length ? `<span class="gzk-ganz">${ganz.map(n => notizHtml(n, vb(W, d))).join('')}</span>` : ''); }).join('');
  const felder = W.tage.map(d => {
    const v = vb(W, d), nz = (W.N[d] || []).filter(n => zeitOk(n.tm)).sort((a, b) => a.tm.localeCompare(b.tm)), { o, bahnen } = spuren(nz, Y, BH1);
    const g = {}; W.E[d].filter(e => zeitOk(e.time)).forEach(e => { (g[e.time] = g[e.time] || []).push(e); });
    const rel = stapeln(Object.keys(g).map(t => ({ t, y: Math.max(0, Y(stunde(t)) - 10) })), 20).map(x => { const es = g[x.t], c = [...new Set(es.map(e => e.currencies))].join(' ');
      return `<button type="button" class="gzk-chip${v}" style="top:${x.y.toFixed(1)}px" onclick="event.stopPropagation();${termKlick(es[0], d)}" title="${escH(x.t + ' · ' + es.map(e => (e.currencies || '') + ' ' + (e.name || '')).join(' · '))}"><b>${escH(x.t)}</b>${escH(c)}${es.length > 1 ? `<em>${es.length}</em>` : ''}</button>`; }).join('');
    const bl = o.map(({ n, y, b }) => `<div class="gzk-pos" style="top:${y.toFixed(1)}px;left:calc(${(b / bahnen * 100).toFixed(2)}% + 3px);width:calc(${(100 / bahnen).toFixed(2)}% - 6px)">${notizHtml(n, v)}</div>`).join('');
    const jl = d === W.heute ? `<i class="gzk-now" style="top:${Y(W.jetztH).toFixed(1)}px"></i>` : '';
    return `<div class="gzk-feld${d === W.heute ? ' heute' : ''}${v}" data-tag="${d}" role="button" tabindex="0" onclick="${neuAm(d)}" aria-label="Add a note on ${escH(fmtDayHdr(d))}" style="height:${H}px">${band('gzk-ses')}<div class="gzk-lr">${rel}</div><div class="gzk-ln">${bl}</div>${jl}</div>`;
  }).join('');
  return wochenKopf(W) + `<div class="gzk-w"><div class="gzk gzk-zr" style="--px:${PX1}px"><div class="gzp-kopf gzp-ak"></div>${koepfe}
    <div class="gzk-zahlen" style="height:${H}px">${band('gzk-sb')}${achse}</div>${felder}</div></div>` + fuss(sitzLegende());
}

// ══ Runde 5 (876): 2-5 Zeitstrahl, 6-9 Kalender - kompakt, am iPad ohne Hoch-/Runterscrollen ═══════════
// Nutzer 2026-12-09: "lass mal die erste Variante bestehen. Und die naechsten 4 mach mal einen Zeitstrahl ... schoen
// uebersichtlich ... kompakt und man nicht scrollen muss am iPad hoch und runter ... nochmal 4 Varianten ... eines
// Kalenders, der dann auch diese Voraussetzungen erfuellt". Feste Hoehen (Budget ~440 px Inhalt = iPad 1024x768),
// Termine je Waehrung gebuendelt ("USD 7", Namen im Tooltip, Tipp = Notiz fuer die Waehrung), was nicht passt -> "+N".
// Geprueft von check/gpzeit.js J (passt bei 1024x768 / 1180x820 / 820x1180 ohne Scrollen).
function tageDaten(tage) {
  const heute = todayStr(), N = notizenNachTag(), jetzt = new Date(), E = {};
  tage.forEach(d => { const nk = new Set((N[d] || []).map(n => n.ek).filter(Boolean)); E[d] = eventsAm(d, 3).filter(e => !nk.has(evtDismissKey(e))); });
  return { tage, heute, N, E, jetztH: jetzt.getHours() + jetzt.getMinutes() / 60, L: tage.flatMap(d => N[d] || []) };
}
const BREITE = () => { const g = document.getElementById('gameplanBody'); return Math.max(560, ((g && g.clientWidth) || 1000) - 34); };
// Pillenbreite GEMESSEN (Canvas, echte Schrift) statt geschaetzt - die Schaetzung 6,4 px/Zeichen lag
// ~10 % zu knapp und schob Pillen ueber den rechten Rand (876). mitGl = Glocke (10 px + 5 px Abstand).
let _mx = null;
const textB = (s, mitGl) => {
  try {
    if (!_mx) _mx = document.createElement('canvas').getContext('2d');
    const cs = getComputedStyle(document.documentElement);
    _mx.font = `800 ${cs.getPropertyValue('--fs-2xs').trim() || '11px'} ${cs.getPropertyValue('--ff-text').trim() || 'sans-serif'}`;
    return Math.ceil(_mx.measureText(String(s)).width) + 18 + 5 + (mitGl ? 15 : 0) + 4;
  } catch (e) { return String(s).length * 7.4 + 27 + (mitGl ? 15 : 0); }
};
// Pillen in Bahnen legen (px); passt keine Bahn mehr -> b = -1 (wird Punkt auf der Achse)
function packen(items, spurPx, maxB) {
  const ende = [];
  return items.sort((a, b) => a.x - b.x).map(it => {
    const left = Math.max(0, Math.min(it.x, spurPx - it.w)); let b = ende.findIndex(e => e + 6 <= left);
    if (b < 0 && ende.length < maxB) { b = ende.length; ende.push(-1e9); }
    if (b < 0) return Object.assign({}, it, { b: -1, left });
    ende[b] = left + it.w; return Object.assign({}, it, { b, left });
  });
}
const nZeit = n => zeitOk(n.tm) ? stunde(n.tm) : 12;
const pilleText = n => `${zeitOk(n.tm) ? n.tm + ' ' : ''}${gpName(n.a)} · ${n.ev || 'Note'}`;
const pille = (n, v, stil) => `<button type="button" class="gzt-p${v}" style="${stil}" onclick="event.stopPropagation();${auf(n)}" title="${escH(pilleText(n) + (n.tx.trim() ? ' — ' + n.tx.trim() : ''))}"><b>${zeitOk(n.tm) ? escH(n.tm) : 'All day'}</b>${escH(gpName(n.a))} · ${escH(n.ev || 'Note')}${tgAn(n) ? glocke(10) : ''}</button>`;
// Termine je Waehrung buendeln
function ccyGruppen(es) {
  const g = {}; es.forEach(e => { const c = e.currencies || '?'; (g[c] = g[c] || []).push(e); });
  return Object.entries(g).map(([c, l]) => ({ c, es: l, t0: (l.find(e => zeitOk(e.time)) || {}).time || '' })).sort((a, b) => (a.t0 || '99').localeCompare(b.t0 || '99') || a.c.localeCompare(b.c));
}
const ccyChip = (g, d, v) => `<button type="button" class="gzt-cc${v}" onclick="event.stopPropagation();gpzNeu('${escJH(d)}','${escJH(istAsset(g.c) ? g.c : '')}')" title="${escH(g.es.map(e => (zeitOk(e.time) ? e.time + ' ' : '') + e.currencies + ' ' + e.name).join('\n'))}">${g.t0 ? `<span>${escH(g.t0)}</span>` : ''}<b>${escH(g.c)}</b>${g.es.length > 1 ? `<em>${g.es.length}</em>` : ''}</button>`;
const mehr = (k, txt, art) => k > 0 ? `<span class="gzt-mehr"${art ? ` data-k="${art}" data-z="${k}"` : ''}>+${k} ${txt === 'notes' && k === 1 ? 'note' : txt || 'more'}</span>` : '';
const LBL = 128;   // Beschriftungsspalte v3/v4 (Tag bzw. Asset + Zaehler, zweizeilig ohne Umbruch)
const fussT = () => `<div class="gz-fuss"><span><i class="gzk-lg n"></i>my note</span><span><i class="gzk-lg r"></i>high-impact releases | <i>tap = note for that currency</i></span><span>Tap a day | <b>add note</b></span></div>`;
const tagKurz = (d, heute) => d === heute ? 'Today' : WT[wtag(d)];
const anz = (W, d) => { const n = (W.N[d] || []).length, r = W.E[d].length; return `${n ? `<b>${n}</b> note${n === 1 ? '' : 's'} · ` : ''}${r} rel.`; };

// ── 2: Week strip (ein Strahl Mo-Fr, Notizen oben, Termin-Dichte unten) ─────
function v2() {
  const st = startTag(), W = tageDaten(werktage(st, 1)), T = BREITE(), X = (i, h) => (i * 24 + h) / 120 * T, LANE = 34, MB = 3;
  const items = []; W.tage.forEach((d, i) => (W.N[d] || []).forEach(n => items.push({ n, d, x: X(i, nZeit(n)), w: textB(pilleText(n), tgAn(n)) })));
  const P = packen(items, T, MB);
  const pillen = P.filter(p => p.b >= 0).map(p => pille(p.n, vb(W, p.d), `left:${p.left.toFixed(1)}px;top:${(MB - 1 - p.b) * LANE}px`)).join('');
  const punkte = P.map(p => `<i class="gzt-nd${p.b < 0 ? ' weg' : ''}" style="left:${p.x.toFixed(1)}px" title="${escH(pilleText(p.n))}"></i>`).join('');
  const bins = []; W.tage.forEach((d, i) => { const b = {}; W.E[d].filter(e => zeitOk(e.time)).forEach(e => { const k = Math.floor(stunde(e.time) / 2); (b[k] = b[k] || []).push(e); });
    Object.entries(b).forEach(([k, es]) => bins.push({ x: X(i, +k * 2), w: T / 60, es, d })); });
  const maxN = Math.max(1, ...bins.map(b => b.es.length));
  const balken = bins.map(b => `<i class="gzt-hb${vb(W, b.d)}" style="left:${b.x.toFixed(1)}px;width:${(b.w - 1).toFixed(1)}px;height:${(6 + b.es.length / maxN * 34).toFixed(0)}px" title="${escH(b.es.map(e => e.time + ' ' + e.currencies + ' ' + e.name).join('\n'))}"></i>`).join('');
  const tage = W.tage.map((d, i) => `<div class="gzt-tg${d === W.heute ? ' heute' : ''}${vb(W, d)}" style="left:${X(i, 0).toFixed(1)}px;width:${(T / 5).toFixed(1)}px" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}"><b>${tagKurz(d, W.heute)} ${tagZahl(d)}</b><span>${anz(W, d)}</span></div>`).join('');
  const ses = W.tage.map((d, i) => SITZ4.map(([k, , a, b]) => { const o = offH(d), s0 = ((a + o) % 24 + 24) % 24, s1 = ((b + o) % 24 + 24) % 24;
    return (s0 < s1 ? [[s0, s1]] : [[s0, 24], [0, s1]]).map(([u, w]) => `<i class="gzt-ses s-${k}" style="left:${X(i, u).toFixed(1)}px;width:${(X(i, w) - X(i, u)).toFixed(1)}px"></i>`).join(''); }).join('')).join('');
  const ji = W.tage.indexOf(W.heute), jetzt = ji >= 0 ? `<i class="gzt-now" style="left:${X(ji, W.jetztH).toFixed(1)}px"></i>` : '';
  return kopf(`Week ${kw(st)} · ${spanne(W.tage[0], W.tage[4])} · ${zaehler(W.L)}`, true) + `<div class="gzt gzt2" style="width:${T}px">
    <div class="gzt2-oben" style="height:${MB * LANE}px">${pillen}</div>
    <div class="gzt2-achse">${ses}${punkte}${jetzt}</div>
    <div class="gzt2-hist">${balken}</div>
    <div class="gzt2-tage">${tage}</div></div>` + fussT();
}

// ── 3: Day lanes (Zeile je Tag, Achse 00-24) ────────────────────────────────
function v3() {
  const st = startTag(), W = tageDaten(werktage(st, 1)), T = BREITE() - LBL, X = h => h / 24 * T, LANE = 32, MB = 2;
  const achse = [0, 3, 6, 9, 12, 15, 18, 21].map(h => `<span style="left:${X(h).toFixed(1)}px">${pad(h)}:00</span>`).join('');
  const zeilen = W.tage.map(d => {
    const v = vb(W, d), P = packen((W.N[d] || []).map(n => ({ n, x: X(nZeit(n)), w: textB(pilleText(n), tgAn(n)) })), T, MB);
    const g = {}; W.E[d].filter(e => zeitOk(e.time)).forEach(e => { (g[e.time] = g[e.time] || []).push(e); });
    const ticks = Object.entries(g).map(([t, es]) => `<i class="gzt-tk" style="left:${X(stunde(t)).toFixed(1)}px;height:${Math.min(8, 3 + es.length)}px" title="${escH(es.map(e => t + ' ' + e.currencies + ' ' + e.name).join('\n'))}"></i>`).join('');
    const o = offH(d), ses = SITZ4.map(([k, , a, b]) => { const s0 = ((a + o) % 24 + 24) % 24, s1 = ((b + o) % 24 + 24) % 24;
      return (s0 < s1 ? [[s0, s1]] : [[s0, 24], [0, s1]]).map(([u, w]) => `<i class="gzt-ses s-${k}" style="left:${X(u).toFixed(1)}px;width:${(X(w) - X(u)).toFixed(1)}px"></i>`).join(''); }).join('');
    const weg = P.filter(p => p.b < 0);
    return `<div class="gzt3-l${d === W.heute ? ' heute' : ''}${v}"><b>${tagKurz(d, W.heute)} ${tagZahl(d)}</b><span>${anz(W, d)}</span>${mehr(weg.length, 'notes')}</div>
      <div class="gzt3-s${d === W.heute ? ' heute' : ''}${v}" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}" style="width:${T}px">${ses}
        ${P.filter(p => p.b >= 0).map(p => pille(p.n, v, `left:${p.left.toFixed(1)}px;top:${4 + p.b * LANE}px`)).join('')}${ticks}
        ${d === W.heute ? `<i class="gzt-now" style="left:${X(W.jetztH).toFixed(1)}px"></i>` : ''}</div>`;
  }).join('');
  return kopf(`Week ${kw(st)} · ${spanne(W.tage[0], W.tage[4])} · ${zaehler(W.L)}`, true) + `<div class="gzt gzt3"><div class="gzt3-l gzt3-ak"></div><div class="gzt3-a" style="width:${T}px">${achse}</div>${zeilen}</div>` + fussT();
}

// ── 4: Asset lanes (Zeile je Asset/Waehrung, Achse = Woche) ──────────────────
function v4() {
  const st = startTag(), W = tageDaten(werktage(st, 1)), T = BREITE() - LBL, X = (i, h) => (i * 24 + h) / 120 * T, MAXZ = 9;
  const zaehl = {}; W.tage.forEach(d => W.E[d].forEach(e => { zaehl[e.currencies] = (zaehl[e.currencies] || 0) + 1; }));
  const mitNotiz = [...new Set(W.L.map(n => n.a))];
  const ids = mitNotiz.concat(Object.keys(zaehl).filter(c => !mitNotiz.includes(c)).sort((a, b) => zaehl[b] - zaehl[a]));
  const zeigen = ids.slice(0, MAXZ), rest = ids.length - zeigen.length;
  const kopfZ = W.tage.map((d, i) => `<span class="gzt4-t${d === W.heute ? ' heute' : ''}${vb(W, d)}" style="left:${X(i, 0).toFixed(1)}px;width:${(T / 5).toFixed(1)}px">${tagKurz(d, W.heute)} ${tagZahl(d)}</span>`).join('');
  const ji = W.tage.indexOf(W.heute);
  const zeilen = zeigen.map(a => {
    const items = []; W.tage.forEach((d, i) => (W.N[d] || []).filter(n => n.a === a).forEach(n => items.push({ n, d, x: X(i, nZeit(n)), w: textB(`${n.tm || ''} ${n.ev || 'Note'}`, tgAn(n)) })));
    const P = packen(items, T, 1);
    const ticks = []; W.tage.forEach((d, i) => { const g = {}; W.E[d].filter(e => e.currencies === a && zeitOk(e.time)).forEach(e => { (g[e.time] = g[e.time] || []).push(e); });
      Object.entries(g).forEach(([t, es]) => ticks.push(`<i class="gzt-tk" style="left:${X(i, stunde(t)).toFixed(1)}px;height:${Math.min(7, 3 + es.length)}px" title="${escH(es.map(e => fmtDayHdr(d) + ' ' + t + ' ' + e.name).join('\n'))}"></i>`)); });
    const tr = W.tage.map((d, i) => `<i class="gzt4-tr${d === W.heute ? ' heute' : ''}" style="left:${X(i, 0).toFixed(1)}px;width:${(T / 5).toFixed(1)}px"></i>`).join('');
    return `<div class="gzt4-l"><b>${escH(gpName(a))}</b><span>${(W.L.filter(n => n.a === a).length ? W.L.filter(n => n.a === a).length + ' note · ' : '')}${zaehl[a] || 0} rel.</span></div>
      <div class="gzt4-s" style="width:${T}px">${tr}${ticks.join('')}${P.map(p => p.b < 0 ? `<i class="gzt-nd weg" style="left:${p.x.toFixed(1)}px" title="${escH(pilleText(p.n))}"></i>` : `<button type="button" class="gzt-p${vb(W, p.d)}" style="left:${p.left.toFixed(1)}px;top:4px" onclick="${auf(p.n)}" title="${escH(pilleText(p.n))}"><b>${zeitOk(p.n.tm) ? escH(p.n.tm) : 'All day'}</b>${escH(p.n.ev || 'Note')}${tgAn(p.n) ? glocke(10) : ''}</button>`).join('')}
        ${ji >= 0 ? `<i class="gzt-now" style="left:${X(ji, W.jetztH).toFixed(1)}px"></i>` : ''}</div>`;
  }).join('');
  return kopf(`Week ${kw(st)} · ${spanne(W.tage[0], W.tage[4])} · ${zaehler(W.L)}`, true) + `<div class="gzt gzt4"><div class="gzt4-l gzt4-ak"></div><div class="gzt4-k" style="width:${T}px">${kopfZ}</div>${zeilen || '<div class="gzt-leer">No notes or high-impact releases this week</div>'}</div>`
    + (rest ? `<div class="gzt-rest">+${rest} more currencies with releases</div>` : '') + fussT();
}

// ── 5: Two-week horizon (10 Handelstage, Karten ueber/unter der Achse) ──────
function v5() {
  const st = startTag(), W = tageDaten(werktage(st, 2)), MAXH = 150;
  const spalten = W.tage.map((d, i) => {
    const v = vb(W, d), nz = (W.N[d] || []).slice().sort((a, b) => nZeit(a) - nZeit(b));
    let oben = '', unten = '';
    // abwechselnd oben/unten; was nicht passt, nimmt gpzNachAufbau() nach dem MESSEN heraus (+N im Mittelbalken)
    nz.forEach((n, k) => {
      const karte = `<button type="button" class="gzt5-k${v}" onclick="event.stopPropagation();${auf(n)}" title="${escH(pilleText(n))}"><span class="gzk-z"><b>${zeitOk(n.tm) ? escH(n.tm) : 'All day'}</b><span>${escH(gpName(n.a))}</span></span><span class="gzt5-e">${escH(n.ev || 'Note')}${tgAn(n) ? ' ' + glocke(10) : ''}</span></button>`;
      if (k % 2 === 0) oben = karte + oben; else unten += karte; });
    const r = W.E[d].length;
    return `<div class="gzt5-sp${d === W.heute ? ' heute' : ''}${v}${i === 5 ? ' wo' : ''}" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}">
      <div class="gzt5-o gzt-fit" style="height:${MAXH}px">${oben}</div>
      <div class="gzt5-m"><b>${tagKurz(d, W.heute)} ${tagZahl(d)}</b><span>${r ? `<em>${r}</em> rel.` : 'no rel.'}</span></div>
      <div class="gzt5-u gzt-fit" style="height:${MAXH}px">${unten}</div></div>`;
  }).join('');
  return kopf(`Weeks ${kw(W.tage[0])}–${kw(W.tage[9])} · ${spanne(W.tage[0], W.tage[9])} · ${zaehler(W.L)}`, true) + `<div class="gzt-w"><div class="gzt gzt5">${spalten}</div></div>` + fussT();
}

// ── Kalender: Zelle mit Notizen + gebuendelten Terminen, feste Plaetze ──────
function zelleHtml(W, d, platz, mitChips) {
  const v = vb(W, d), nz = (W.N[d] || []).slice().sort((a, b) => nZeit(a) - nZeit(b)), gr = ccyGruppen(W.E[d]);
  const chipZeile = mitChips && gr.length ? 1 : 0, frei = Math.max(0, platz - chipZeile);
  let notes = nz, mehrN = 0; if (nz.length > frei) { notes = nz.slice(0, Math.max(0, frei - 1)); mehrN = nz.length - notes.length; }
  const nh = notes.map(n => `<button type="button" class="gzt-cn${v}" onclick="event.stopPropagation();${auf(n)}" title="${escH(pilleText(n) + (n.tx.trim() ? ' — ' + n.tx.trim() : ''))}"><b>${zeitOk(n.tm) ? escH(n.tm) : 'All day'}</b><span>${escH(gpName(n.a))} · ${escH(n.ev || 'Note')}</span></button>`).join('');
  const chips = mitChips && gr.length ? `<span class="gzt-ccs">${gr.slice(0, mitChips).map(g => ccyChip(g, d, v)).join('')}${mehr(gr.length - mitChips, 'more', 'c')}</span>` : (!mitChips && W.E[d].length ? `<span class="gzt-rz">${W.E[d].length} releases</span>` : '');
  return nh + mehr(mehrN, 'notes', 'n') + chips;
}
// ── 6: Month ────────────────────────────────────────────────────────────────
function v6() {
  const mitte = dateAddStr(startTag(), 2), m0 = mitte.slice(0, 8) + '01', mon = mitte.slice(0, 7);
  let erster = montag(m0); if (wtag(m0) === 0 || wtag(m0) === 6) erster = montag(dateAddStr(m0, 2));
  const wochen = []; for (let w = erster; wochen.length < 5 && werktage(w, 1).some(x => x.slice(0, 7) === mon); w = dateAddStr(w, 7)) wochen.push(w);
  const tage = wochen.flatMap(w => werktage(w, 1)), W = tageDaten(tage);
  const zellen = tage.map(d => `<div class="gzt6-z gzt-fit${d === W.heute ? ' heute' : ''}${vb(W, d)}${d.slice(0, 7) !== mon ? ' fremd' : ''}" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}"><span class="gzt6-d"><b>${tagZahl(d)}</b>${W.E[d].length ? `<span class="gzt-rz">${W.E[d].length} rel.</span>` : ''}</span>${zelleHtml({ heute: W.heute, N: W.N, E: { [d]: [] } }, d, 3, 0)}</div>`).join('');
  const titel = new Date(mon + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return kopf(`${titel} · ${zaehler(W.L)}`, true) + `<div class="gzt-w"><div class="gzt gzt6" style="--r:${wochen.length}">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(x => `<span class="gzt6-h">${x}</span>`).join('')}${zellen}</div></div>` + fussT();
}
// ── 7: Two weeks ────────────────────────────────────────────────────────────
function v7() {
  const st = startTag(), W = tageDaten(werktage(st, 2));
  const zellen = W.tage.map((d, i) => `<div class="gzt7-z gzt-fit${d === W.heute ? ' heute' : ''}${vb(W, d)}" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}"><span class="gzt7-d"><b>${tagKurz(d, W.heute)} ${tagZahl(d)}</b>${i % 5 === 0 ? `<span>Week ${kw(d)}</span>` : ''}</span>${zelleHtml(W, d, 4, 6)}</div>`).join('');
  return kopf(`Weeks ${kw(W.tage[0])}–${kw(W.tage[9])} · ${spanne(W.tage[0], W.tage[9])} · ${zaehler(W.L)}`, true) + `<div class="gzt-w"><div class="gzt gzt7">${zellen}</div></div>` + fussT();
}
// ── 8: Session grid (Woche x Sitzung, kompakt) ──────────────────────────────
function v8() {
  const st = startTag(), W = tageDaten(werktage(st, 1)), d0 = W.tage[0];
  const reihen = SITZ4.map(s => s[0]).sort((a, b) => ((SITZ4.find(x => x[0] === a)[2] + offH(d0) + 24) % 24) - ((SITZ4.find(x => x[0] === b)[2] + offH(d0) + 24) % 24));
  const sub = (d, k) => ({ tage: W.tage, heute: W.heute, N: { [d]: (W.N[d] || []).filter(n => zeitOk(n.tm) ? sitzVon(stunde(n.tm), d) === k : k === reihen[0]) }, E: { [d]: W.E[d].filter(e => zeitOk(e.time) ? sitzVon(stunde(e.time), d) === k : k === reihen[0]) } });
  const z = reihen.map(k => `<div class="gzt8-l s-${k}"><b>${SITZ_N[k]}</b><span>${sitzSpanne(k, d0)}</span></div>` + W.tage.map(d => `<div class="gzt8-z gzt-fit${d === W.heute ? ' heute' : ''}${vb(W, d)}" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}">${zelleHtml(sub(d, k), d, 2, 3)}</div>`).join('')).join('');
  return kopf(`Week ${kw(st)} · ${spanne(W.tage[0], W.tage[4])} · ${zaehler(W.L)}`, true) + `<div class="gzt-w"><div class="gzt gzt8"><span class="gzt8-ak"></span>${W.tage.map(d => `<span class="gzt8-h${d === W.heute ? ' heute' : ''}${vb(W, d)}"><b>${tagKurz(d, W.heute)} ${tagZahl(d)}</b><span>${anz(W, d)}</span></span>`).join('')}${z}</div></div>` + fussT();
}
// ── 9: Day cards (5 gleich hohe Karten) ─────────────────────────────────────
function v9() {
  const st = startTag(), W = tageDaten(werktage(st, 1));
  const karten = W.tage.map(d => { const v = vb(W, d), gr = ccyGruppen(W.E[d]);
    return `<div class="gzt9-k gzt-fit${d === W.heute ? ' heute' : ''}${v}" onclick="${neuAm(d)}" role="button" tabindex="0" aria-label="Add a note on ${escH(fmtDayHdr(d))}">
      <div class="gzt9-h"><span>${tagKurz(d, W.heute)}</span><b>${tagZahl(d)}</b><span>${escH(monKurz(d))}</span></div>
      <div class="gzt9-t">My notes</div><div class="gzt9-n">${zelleHtml({ heute: W.heute, N: W.N, E: { [d]: [] } }, d, 5, 0) || '<span class="gzt-leer2">None</span>'}</div>
      <div class="gzt9-t">Releases | <b>${W.E[d].length}</b></div><div class="gzt-ccs">${gr.slice(0, 8).map(g => ccyChip(g, d, v)).join('')}${mehr(gr.length - 8, 'more', 'c')}${gr.length ? '' : '<span class="gzt-leer2">None</span>'}</div></div>`; }).join('');
  return kopf(`Week ${kw(st)} · ${spanne(W.tage[0], W.tage[4])} · ${zaehler(W.L)}`, true) + `<div class="gzt-w"><div class="gzt gzt9">${karten}</div></div>` + fussT();
}

export function gpzHtml() {
  let inner = '';
  try { inner = ({ '1': v1, '2': v2, '3': v3, '4': v4, '5': v5, '6': v6, '7': v7, '8': v8, '9': v9 })[_var](); } catch (e) { inner = `<div class="gp-leer">Timeline could not be built: ${escH(e && e.message || String(e))}</div>`; }
  return `<div class="gz gz-v${_var}" id="gpZeit">${inner}</div>`;
}
function neu() { if (curPage === 'gameplan') renderGameplan(); }
// Einpassen nach dem MESSEN (876): feste Zellhoehen + frei langer Text -> was nicht passt, wird
// nicht abgeschnitten, sondern herausgenommen und als "+N" gezaehlt. Reihenfolge: erst Waehrungs-Chips,
// dann Notizen (die eigene Notiz ist wichtiger als ein weiterer Termin). Eine Notiz bleibt, solange sie passt.
function mehrZaehlen(z, art, plus, txt, nach) {
  const wo = z.classList.contains('gzt5-o') || z.classList.contains('gzt5-u') ? z.parentElement.querySelector('.gzt5-m') : z;
  let s = wo.querySelector(`.gzt-mehr[data-k="${art}"]`);
  if (!s) { s = document.createElement('span'); s.className = 'gzt-mehr'; s.dataset.k = art; s.dataset.z = '0';
    if (wo !== z) wo.appendChild(s); else if (nach) nach.after(s); else z.appendChild(s); }
  s.dataset.z = String(+s.dataset.z + plus); s.textContent = `+${s.dataset.z} ${txt === 'notes' && s.dataset.z === '1' ? 'note' : txt}`;
}
function einpassen(root) {
  root.querySelectorAll('.gzt-fit').forEach(z => {
    // Kinder-Rechtecke statt scrollHeight: in v5 oben (justify-content:flex-end) laeuft Inhalt nach OBEN
    // ueber, das zaehlt scrollHeight nicht mit.
    const ueber = () => { const r = z.getBoundingClientRect(), cs = getComputedStyle(z), pb = parseFloat(cs.paddingBottom) || 0, pt = parseFloat(cs.paddingTop) || 0;
      return [...z.querySelectorAll('.gzt-cn,.gzt5-k,.gzt-cc,.gzt-mehr,.gzt-rz,.gzt-leer2')].some(c => { const q = c.getBoundingClientRect(); return q.height && (q.bottom > r.bottom - pb + 0.5 || q.top < r.top + pt - 0.5); }); };
    for (let i = 0; i < 40 && ueber(); i++) {
      const cc = [...z.querySelectorAll('.gzt-cc')], nn = [...z.querySelectorAll('.gzt-cn,.gzt5-k')];
      if (cc.length > 1) { const c = cc.pop(), w = c.parentElement; c.remove(); mehrZaehlen(w, 'c', 1, 'more'); continue; }
      if (cc.length === 1) { const w = cc[0].parentElement; cc[0].remove(); mehrZaehlen(w, 'c', 1, 'more'); continue; }
      const oben = z.classList.contains('gzt5-o'), sp5 = oben || z.classList.contains('gzt5-u');
      if (nn.length > 1 || (nn.length === 1 && sp5)) { const n = oben ? nn.shift() : nn.pop(); n.remove(); mehrZaehlen(z, 'n', 1, 'notes', oben ? null : nn[nn.length - 1]); continue; }
      // Letzter Ausweg (877): passt auch die eine Notiz nicht (langer Terminname, gemessen 820x1180 Design 6
      // "SNB Monetary Policy Assessment" 4 px ueber dem Rand), wird sie gezaehlt statt abgeschnitten.
      if (nn.length === 1) { const n = nn.pop(); n.remove(); mehrZaehlen(z, 'n', 1, 'notes'); continue; }
      break;
    }
  });
}
// Handy: Raster scrollt quer - heute an den Anfang holen (sonst steht dort der vergangene Montag)
export function gpzNachAufbau() {
  const r = document.getElementById('gpZeit'); if (r) einpassen(r);
  const w = document.querySelector('#gpZeit .gzk-w'), k = w && w.querySelector('.gzp-kopf.heute'), a = w && w.querySelector('.gzp-ak');
  if (w && k && w.scrollWidth > w.clientWidth + 2) w.scrollLeft = (k.closest('.gzk-sp') || k).offsetLeft - (a ? a.offsetWidth : 0);
}
export function gpzVariante(v) { if (VARIANTEN.includes(v)) { _var = v; neu(); } }
export function gpzWoche(n) { _woche = n === 0 ? 0 : Math.max(WOCHE_MIN, Math.min(WOCHE_MAX, _woche + n)); neu(); }
export function gpzStand() { return { v: _var, woche: _woche }; }
// Woche, in der ein Tag liegt, ansteuern (Test + "Note gespeichert" springt hin)
export function gpzZeigeTag(d) {
  const w = Math.round((new Date(montag(d) + 'T12:00:00Z') - new Date(basisMontag() + 'T12:00:00Z')) / (7 * 864e5));
  _woche = Math.max(WOCHE_MIN, Math.min(WOCHE_MAX, w)); neu();
}

// ══ FENSTER: Notiz anlegen / bearbeiten (mGpNotiz) ══════════════════════════════════════════════════════
let _nid = '', _alt = '';
const $ = id => document.getElementById(id);
function assetOptionen(sel) {
  const pin = angeheftet(), pinS = new Set(pin);
  const opt = id => `<option value="${escH(id)}"${id === sel ? ' selected' : ''}>${escH(gpName(id))}</option>`;
  const gr = SB_CATS.map(c => ({ l: c.l, ids: c.ids.filter(x => istAsset(x) && !pinS.has(x)) })).filter(c => c.ids.length);
  const rest = syms.map(s => s.id).filter(x => !pinS.has(x) && !gr.some(g => g.ids.includes(x)));
  return (pin.length ? `<optgroup label="Watchlist">${pin.map(opt).join('')}</optgroup>` : '')
    + gr.map(c => `<optgroup label="${escH(c.l)}">${c.ids.map(opt).join('')}</optgroup>`).join('')
    + (rest.length ? `<optgroup label="Other">${rest.map(opt).join('')}</optgroup>` : '');
}
// Events des Assets: zuerst der gewaehlte Tag, dann die naechsten 21 Tage (Wahl stellt das Datum um)
function eventListe(a, d) {
  let ev = []; try { ev = getSymEventsAll(a) || []; } catch (e) { }
  const amTag = ev.filter(e => e.date === d);
  const bis = dateAddStr(d, 21);
  const danach = ev.filter(e => e.date > d && e.date <= bis).slice(0, 40);
  return { amTag, danach };
}
function eventOptionen(a, d, ek) {
  const { amTag, danach } = eventListe(a, d);
  const opt = (e, mitTag) => { const k = evtDismissKey(e); return `<option value="${escH(k)}"${k === ek ? ' selected' : ''}>${mitTag ? escH(fmtDayHdr(e.date)) + ' · ' : ''}${zeit(e.time) || escH(e.time || 'No time')} · ${escH(e.currencies || '')} ${escH(e.name || '')}${impStufe(e) >= 3 ? ' (high)' : ''}</option>`; };
  return `<option value=""${ek ? '' : ' selected'}>No event · note only</option>`
    + (amTag.length ? `<optgroup label="${escH(fmtDayHdr(d))}">${amTag.map(e => opt(e, false)).join('')}</optgroup>` : `<optgroup label="${escH(fmtDayHdr(d))}"><option disabled>No ${escH(gpName(a))} events this day</option></optgroup>`)
    + (danach.length ? `<optgroup label="Next ${escH(gpName(a))} events">${danach.map(e => opt(e, true)).join('')}</optgroup>` : '');
}
function evVonKey(k) { return k ? (calEvts || []).find(e => evtDismissKey(e) === k) : null; }
function zeitAnzeigen() {
  const ev = evVonKey($('gpzE').value);
  const t = ev && evtTimeValid(ev.time) ? ev.time : '';
  $('gpzT').innerHTML = ev ? (t ? `<b>${escH(t)}</b> <i>· from calendar</i>` : `<i>${escH(ev.time || 'No time')} · no Telegram</i>`) : '<i>No event · no release time</i>';
  const tg = $('gpzTg'); tg.disabled = !t; if (!t) tg.checked = false;
  $('gpzTgL').classList.toggle('aus', !t);
}
function eventsFuellen(ek) {
  const a = $('gpzA').value, d = $('gpzD').value || todayStr();
  $('gpzE').innerHTML = eventOptionen(a, d, ek);
  if (ek && $('gpzE').value !== ek) $('gpzE').value = '';
  zeitAnzeigen();
}
export function gpzNeu(d, a, ek) {
  _nid = ''; _alt = '';
  const ev = evVonKey(ek);
  d = ev ? ev.date : (d || todayStr());
  if (!a && ev) { const c = String(ev.currencies || ''); a = istAsset(c) ? c : ''; }
  if (!a) { const pin = angeheftet(); a = pin[0] || (istAsset('USD') ? 'USD' : syms[0].id); }
  $('gpzTitel').textContent = 'Add note';
  $('gpzD').value = d;
  $('gpzA').innerHTML = assetOptionen(a);
  $('gpzTx').value = '';
  $('gpzTg').checked = true;
  $('gpzDel').style.display = 'none';
  eventsFuellen(ek || '');
  if (ek && $('gpzE').value === ek) $('gpzTg').checked = !$('gpzTg').disabled;
  openM('mGpNotiz');
}
export function gpzNotizAuf(a, nid) {
  const n = gpNotiz(a, nid); if (!n) return;
  _nid = nid; _alt = a;
  $('gpzTitel').textContent = 'Edit note';
  $('gpzD').value = n.d;
  $('gpzA').innerHTML = assetOptionen(a);
  $('gpzTx').value = n.tx;
  eventsFuellen(n.ek);
  if (n.ek && $('gpzE').value !== n.ek && n.ev) {   // Event nicht mehr im Kalender: als feste Option behalten
    const o = document.createElement('option'); o.value = n.ek; o.textContent = (n.tm || '') + ' · ' + n.ccy + ' ' + n.ev + ' (saved)'; o.selected = true; $('gpzE').appendChild(o);
    $('gpzT').innerHTML = n.tm ? `<b>${escH(n.tm)}</b> <i>· saved</i>` : '<i>No time</i>';
    $('gpzTg').disabled = !n.tm;
  }
  $('gpzTg').checked = !!n.tg && !$('gpzTg').disabled;
  $('gpzDel').style.display = '';
  openM('mGpNotiz');
}
export function gpzAssetWahl() { eventsFuellen($('gpzE').value); }
export function gpzDatumWahl() { eventsFuellen(''); }
export function gpzEventWahl() {
  const ev = evVonKey($('gpzE').value);
  if (ev && ev.date !== $('gpzD').value) { $('gpzD').value = ev.date; eventsFuellen(evtDismissKey(ev)); return; }
  zeitAnzeigen();
  if (ev && !$('gpzTg').disabled) $('gpzTg').checked = true;
}
export function gpzSpeichern() {
  try {
    const a = $('gpzA').value, d = $('gpzD').value, ek = $('gpzE').value, tx = $('gpzTx').value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { alert('Please pick a date.'); return false; }
    const ev = evVonKey(ek);
    const alt = _nid ? gpNotiz(_alt, _nid) : null;
    if (!ev && !tx) { alert('Pick an event or write a note.'); return false; }
    const v = { nid: _nid, alt: _alt, a, d, tx, tg: $('gpzTg').checked ? 1 : 0,
      ek: ev ? ek : (alt && alt.ek === ek ? ek : ''),
      ev: ev ? ev.name || '' : (alt && alt.ek === ek ? alt.ev : ''),
      ccy: ev ? ev.currencies || '' : (alt && alt.ek === ek ? alt.ccy : ''),
      tm: ev ? (evtTimeValid(ev.time) ? ev.time : '') : (alt && alt.ek === ek ? alt.tm : '') };
    gpNotizSpeichern(v);
    closeM('mGpNotiz');
    return true;
  } catch (e) { alert('Could not save the note: ' + (e && e.message || e)); return false; }
}
export function gpzLoeschen() {
  try { if (_nid) gpNotizLoeschen(_alt, _nid); closeM('mGpNotiz'); }
  catch (e) { alert('Could not delete the note: ' + (e && e.message || e)); }
}
export function gpzZustand() { return JSON.stringify([_nid, _alt]); }
