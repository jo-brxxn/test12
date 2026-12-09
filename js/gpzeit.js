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

const VARIANTEN = ['1', '2', '3', '4', '5'];
const NAMEN = { '1': 'Sessions', '2': 'Hour rows', '3': 'Agenda', '4': 'List', '5': 'Session rows' };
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
function termHtml(e, d, v) {
  return `<button type="button" class="gzk-r${v}" onclick="event.stopPropagation();${termKlick(e, d)}" title="Add a note for this release">
    <span class="gzk-z"><b>${zeitOk(e.time) ? escH(e.time) : 'All day'}</b><span>${escH(e.currencies || '')}</span></span><span class="gzk-t">${escH(e.name || '')}</span></button>`;
}
// Eintraege eines Tages: Notizen + Termine, der Reihe nach (ganztaegig zuerst, bei gleicher Zeit Notiz zuerst)
function eintraege(W, d, mitText) {
  const v = vb(W, d);
  return (W.N[d] || []).map(n => ({ h: zeitOk(n.tm) ? stunde(n.tm) : -1, n: 1, html: notizHtml(n, v, mitText) }))
    .concat(W.E[d].map(e => ({ h: zeitOk(e.time) ? stunde(e.time) : -1, n: 0, html: termHtml(e, d, v) })))
    .sort((a, b) => a.h - b.h || b.n - a.n);
}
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

// ── 2: Hour rows ────────────────────────────────────────────────────────────
function v2() {
  const W = wocheDaten(), E = {}; W.tage.forEach(d => { E[d] = eintraege(W, d); });
  const hs = new Set(); W.tage.forEach(d => E[d].forEach(x => { if (x.h >= 0) hs.add(Math.floor(x.h)); }));
  const jetztIn = W.tage.includes(W.heute); if (jetztIn) hs.add(Math.floor(W.jetztH));
  const std = [...hs].sort((a, b) => a - b);
  const zelle = (d, f) => `<div class="gzk-c${d === W.heute ? ' heute' : ''}${vb(W, d)}" data-tag="${d}" onclick="${neuAm(d)}">${E[d].filter(f).map(x => x.html).join('')}</div>`;
  let z = '', alt = '';
  if (W.tage.some(d => E[d].some(x => x.h < 0))) z += `<div class="gzk-h"><b>All day</b></div>` + W.tage.map(d => zelle(d, x => x.h < 0)).join('');
  std.forEach((h, i) => {
    if (i && h > std[i - 1] + 1) z += `<div class="gzk-q">quiet | ${pad(std[i - 1] + 1)}:00 – ${pad(h)}:00</div>`;
    const k = sitzVon(h + 0.5, W.tage[0]), jetzt = jetztIn && Math.floor(W.jetztH) === h;
    z += `<div class="gzk-h s-${k}${jetzt ? ' jetzt' : ''}"><b>${pad(h)}:00</b>${k !== alt ? `<span>${SITZ_N[k]}</span>` : ''}${jetzt ? '<em>Now</em>' : ''}</div>` + W.tage.map(d => zelle(d, x => x.h >= h && x.h < h + 1)).join('');
    alt = k;
  });
  if (!z) z = `<div class="gzk-q">No notes or high-impact releases this week</div>`;
  return wochenKopf(W) + `<div class="gzk-w"><div class="gzk gzk-raster"><div class="gzp-kopf gzp-ak"></div>${W.tage.map(d => tagKopf(W, d)).join('')}${z}</div></div>` + fuss(sitzLegende());
}

// ── 3: Agenda ───────────────────────────────────────────────────────────────
function v3() {
  const W = wocheDaten();
  const spalten = W.tage.map(d => {
    let alt = '', liste = '';
    eintraege(W, d, true).forEach(x => { const k = x.h < 0 ? 'ganz' : sitzVon(x.h, d); if (k !== alt) liste += `<div class="gzk-sd${k === 'ganz' ? '' : ' s-' + k}">${k === 'ganz' ? 'All day' : SITZ_N[k]}</div>`; alt = k; liste += x.html; });
    return `<div class="gzk-sp${d === W.heute ? ' heute' : ''}${vb(W, d)}">${tagKopf(W, d)}<div class="gzk-li" data-tag="${d}" onclick="${neuAm(d)}">${liste || '<span class="gzk-leer">Free day</span>'}<span class="gzk-plus">+ Note</span></div></div>`;
  }).join('');
  return wochenKopf(W) + `<div class="gzk-w"><div class="gzk gzk-ag">${spalten}</div></div>` + fuss(sitzLegende());
}

// ── 4: List ─────────────────────────────────────────────────────────────────
function v4() {
  const W = wocheDaten();
  const zeilen = W.tage.map(d => {
    const v = vb(W, d), xs = [];
    (W.N[d] || []).forEach(n => xs.push({ h: zeitOk(n.tm) ? stunde(n.tm) : -1, n: 1, html: `<button type="button" class="gzk-z4 note${v}" onclick="${auf(n)}"><b>${zeitOk(n.tm) ? escH(n.tm) : 'All day'}</b><span class="gzk-c4">${escH(gpName(n.a))}</span><span class="gzk-e4">${escH(n.ev || 'Note')}${tgAn(n) ? ` ${glocke(10)}` : ''}</span><span class="gzk-x4">${escH(n.tx.trim())}</span></button>` }));
    W.E[d].forEach(e => xs.push({ h: zeitOk(e.time) ? stunde(e.time) : -1, n: 0, html: `<button type="button" class="gzk-z4${v}" onclick="${termKlick(e, d)}" title="Add a note for this release"><b>${zeitOk(e.time) ? escH(e.time) : 'All day'}</b><span class="gzk-c4">${escH(e.currencies || '')}</span><span class="gzk-e4">${escH(e.name || '')}</span><span class="gzk-x4"></span></button>` }));
    xs.sort((a, b) => a.h - b.h || b.n - a.n);
    return `<div class="gzk-t4${d === W.heute ? ' heute' : ''}${v}"><span class="gzk-tk4"><b>${d === W.heute ? 'Today' : WT[wtag(d)]} ${tagZahl(d)}</b><span>${escH(monKurz(d))}</span></span><button type="button" class="btn gzk-p4" onclick="${neuAm(d)}">+ Note</button></div>`
      + (xs.length ? xs.map(x => x.html).join('') : '<div class="gzk-z4 leer"><span>No entries</span></div>');
  }).join('');
  return wochenKopf(W) + `<div class="gzk-w"><div class="gzk-l4"><div class="gzk-k4"><span>Time</span><span>Asset</span><span>Entry</span><span>My note</span></div>${zeilen}</div></div>` + fuss();
}

// ── 5: Session rows ─────────────────────────────────────────────────────────
function v5() {
  const W = wocheDaten(), E = {}; W.tage.forEach(d => { E[d] = eintraege(W, d); });
  const zelle = (d, f) => `<div class="gzk-c${d === W.heute ? ' heute' : ''}${vb(W, d)}" data-tag="${d}" onclick="${neuAm(d)}">${E[d].filter(f).map(x => x.html).join('')}</div>`;
  // Reihenfolge nach Ortszeit des Sitzungsbeginns
  const reihen = SITZ4.map(s => s[0]).sort((a, b) => ((SITZ4.find(x => x[0] === a)[2] + offH(W.tage[0]) + 24) % 24) - ((SITZ4.find(x => x[0] === b)[2] + offH(W.tage[0]) + 24) % 24));
  let z = '';
  if (W.tage.some(d => E[d].some(x => x.h < 0))) z += `<div class="gzk-h"><b>All day</b></div>` + W.tage.map(d => zelle(d, x => x.h < 0)).join('');
  reihen.forEach(k => { z += `<div class="gzk-h s-${k}"><b>${SITZ_N[k]}</b><span>${sitzSpanne(k, W.tage[0])}</span></div>` + W.tage.map(d => zelle(d, x => x.h >= 0 && sitzVon(x.h, d) === k)).join(''); });
  return wochenKopf(W) + `<div class="gzk-w"><div class="gzk gzk-raster gzk-s5"><div class="gzp-kopf gzp-ak"></div>${W.tage.map(d => tagKopf(W, d)).join('')}${z}</div></div>` + fuss(sitzLegende());
}

export function gpzHtml() {
  let inner = '';
  try { inner = ({ '1': v1, '2': v2, '3': v3, '4': v4, '5': v5 })[_var](); } catch (e) { inner = `<div class="gp-leer">Timeline could not be built: ${escH(e && e.message || String(e))}</div>`; }
  return `<div class="gz gz-v${_var}" id="gpZeit">${inner}</div>`;
}
function neu() { if (curPage === 'gameplan') renderGameplan(); }
// Handy: Raster scrollt quer - heute an den Anfang holen (sonst steht dort der vergangene Montag)
export function gpzNachAufbau() {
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
