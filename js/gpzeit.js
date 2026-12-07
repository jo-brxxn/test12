'use strict';
// ══ GAMEPLAN-ZEITSTRAHL: 5 DESIGNS ZUM UMSCHALTEN (Prototyp, Runde 2, VERSION-CHECK-872) ════════════════════
// Nutzer 2026-12-06: "eine Art Zeitleiste ... Wochentage ... der kommenden naechsten Wochen ... einen Punkt
// hinzufuegen ... ein Asset ... ein passendes Event ... vorgefiltert ... Uhrzeit uebernommen ... Telegram".
// Runde 1 (871: Brett, Agenda, Raster, Spuren, Tagesleiste) - Nutzer 2026-12-07: "Ich finde die alle haesslich.
// Streng dich mal mehr an und mach wirklich ein richtiges Design fuer diesen Zeitstrahl." Runde 2:
//   1 = Rail: horizontaler Zeitstrahl, Fortschritt bis jetzt, Notizen haengen am Tagesknoten
//   2 = Spine: vertikale Achse, Tagesknoten, breite Notizkarten mit Countdown, leere Tage als schmale Zeile
//   3 = Week planner: Wochenansicht mit Uhrzeit-Achse, Notiz an ihrer Uhrzeit, High-Impact-Striche, Now-Linie
//   4 = Up next: Countdown-Hero der naechsten Notiz, darunter Tickets nach Today / In 1d / This week / ...
//   5 = Horizon map: 13 Wochen als Karte der High-Impact-Dichte (Notiz = Punkt), darunter die gewaehlte Woche
// PROTOTYP: Wahl nur fuer die Sitzung (kein Sync), wie js/kopfband.js. Nach der Wahl: Design fest, Rest weg.
// Daten: gameplans[Asset].n (js/gameplan.js) - Cross-Device ueber snap()/gpVereinen, Telegram ueber eventAlerts.
import {escH,escJH,syms,todayStr,getSymEventsAll,assetIconHtml,watchlistedAssetIds,watchlistPairs,watchInvolvedAssets,
  SB_CATS,curPage,openM,calEvts,evtDismissKey,closeM} from './main.js';
import {evtImpact,evtTimeValid,dateAddStr,fmtDayHdr} from './calendar.js';
import {gpNotizenAlle,gpNotiz,gpNotizSpeichern,gpNotizLoeschen,gpFarbe,gpName,renderGameplan} from './gameplan.js';

const VARIANTEN = ['1', '2', '3', '4', '5'];
const NAMEN = { '1': 'Rail', '2': 'Spine', '3': 'Week planner', '4': 'Up next', '5': 'Horizon map' };
let _var = '1';
let _woche = 0;               // Wochen-Versatz ab dieser Woche (Sitzung)
let _w5 = 0;                  // Design 5: gewaehlte Woche in der Karte (Index ab dieser Woche)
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
const zeitpunkt = n => new Date(n.d + 'T' + (n.tm || '23:59') + ':00').getTime();
// Restzeit bis zur Veroeffentlichung: "2d 4h", "3h 20m", "12m"; vorbei -> ''
function rest(n) {
  const ms = zeitpunkt(n) - Date.now(); if (ms < 0) return '';
  const m = Math.floor(ms / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}

// ── Daten ──────────────────────────────────────────────────────────────────
function notizenNachTag() { const m = {}; gpNotizenAlle().forEach(n => { (m[n.d] = m[n.d] || []).push(n); }); return m; }
const impStufe = ev => { const i = String(evtImpact(ev) || '').toLowerCase(); return i === 'high' ? 3 : i === 'medium' ? 2 : 1; };
function eventsAm(d, min) { return (calEvts || []).filter(e => e && e.date === d && impStufe(e) >= min).sort((a, b) => (a.time || '').localeCompare(b.time || '')); }
function hiZahl() { const m = {}; (calEvts || []).forEach(e => { if (e && impStufe(e) >= 3) m[e.date] = (m[e.date] || 0) + 1; }); return m; }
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

// Notizkarte (Design 1, 5): Asset-Zeile mit Uhrzeit, Event fett, Notiz, Telegram
function karte(n, cls) {
  return `<button type="button" class="gz-k${cls ? ' ' + cls : ''}" style="--c:${gpFarbe(n.a)}" onclick="event.stopPropagation();${auf(n)}">
    <span class="gz-k-a">${assetIconHtml(n.a, 18)}<b>${escH(gpName(n.a))}</b><span class="gz-k-tm">${n.tm ? escH(n.tm) : 'Any time'}</span></span>
    ${n.ev ? `<span class="gz-k-ev">${escH(n.ev)}</span>` : ''}
    ${n.tx.trim() ? `<span class="gz-k-tx">${escH(n.tx.trim())}</span>` : ''}
    ${tgAn(n) ? `<span class="gz-k-tg">${glocke()}Telegram</span>` : ''}</button>`;
}
const plusKnopf = (d, txt, cls) => `<button type="button" class="gz-plus${cls ? ' ' + cls : ''}" onclick="event.stopPropagation();${neuAm(d)}" aria-label="Add a note on ${escH(fmtDayHdr(d))}">${txt || '+'}</button>`;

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

// ── 1: Rail ────────────────────────────────────────────────────────────────
function v1() {
  const st = startTag(), tage = werktage(st, 2), heute = todayStr(), N = notizenNachTag(), H = hiZahl(), jetzt = Date.now();
  const L = tage.flatMap(d => N[d] || []);
  const spalten = tage.map((d, i) => {
    const nz = N[d] || [], hi = H[d] || 0;
    // Fortschritt auf der Schiene: vergangene Tage voll, heute bis zur Uhrzeit
    const t0 = new Date(d + 'T00:00:00').getTime(), anteil = Math.max(0, Math.min(1, (jetzt - t0) / 864e5));
    return `<div class="gz1-tag${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}${i === 0 || i === 5 ? ' wstart' : ''}${nz.length ? ' hat' : ''}" data-tag="${d}" style="--f:${(anteil * 100).toFixed(1)}%">
      <div class="gz1-oben">${nz.length ? nz.map(n => karte(n, 'gz1-k')).join('') : plusKnopf(d, '+', 'gz1-plus')}</div>
      <div class="gz1-achse">${i === 5 ? `<span class="gz1-kw">WK ${kw(d)}</span>` : i === 0 ? `<span class="gz1-kw">WK ${kw(d)}</span>` : ''}<span class="gz1-knoten">${nz.length > 1 ? nz.length : ''}</span>${d === heute ? '<i class="gz1-jetzt" title="Now"></i>' : ''}</div>
      <div class="gz1-unten"><span class="gz1-wt">${WT[wtag(d)]}</span><b>${tagZahl(d)}</b><span class="gz1-mo">${monKurz(d)}</span>
        <span class="gz1-hi" title="${hi} high-impact event${hi === 1 ? '' : 's'}">${hi ? `<i class="gz-pips">${'<em></em>'.repeat(Math.min(5, hi))}</i>${hi} high` : '<i>quiet</i>'}</span></div>
    </div>`;
  }).join('');
  return kopf(`${spanne(tage[0], tage[9])} · ${zaehler(L)}`, true) + `<div class="gz1-scroll"><div class="gz1">${spalten}</div></div>`;
}

// ── 2: Spine ───────────────────────────────────────────────────────────────
function v2() {
  const st = startTag(), tage = werktage(st, 2), heute = todayStr(), N = notizenNachTag(), H = hiZahl();
  const L = tage.flatMap(d => N[d] || []);
  let html = '';
  tage.forEach((d, i) => {
    if (i % 5 === 0) html += `<div class="gz2-wo"><b>Week ${kw(d)}</b><span>${spanne(d, tage[i + 4])}</span></div>`;
    const nz = N[d] || [], hi = H[d] || 0;
    const kn = `<div class="gz2-spur"><i class="gz2-kn"></i></div>`;
    if (nz.length) html += `<div class="gz2-tag hat${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}">
        <div class="gz2-dat"><span>${d === heute ? 'Today' : WT[wtag(d)]}</span><b>${tagZahl(d)}</b><span>${monKurz(d)}</span></div>${kn}
        <div class="gz2-li">${nz.map(n => { const r = rest(n);
          return `<button type="button" class="gz2-k" style="--c:${gpFarbe(n.a)}" onclick="${auf(n)}">
            <span class="gz2-tm"><b>${n.tm ? escH(n.tm) : '–'}</b>${r ? `<i>in ${r}</i>` : '<i>released</i>'}</span>
            <span class="gz2-m"><span class="gz2-a">${assetIconHtml(n.a, 20)}<b>${escH(gpName(n.a))}</b>${n.ev ? `<span>${escH(n.ev)}</span>` : ''}</span>${n.tx.trim() ? `<span class="gz2-tx">${escH(n.tx.trim())}</span>` : ''}</span>
            <span class="gz2-r">${tgAn(n) ? `<span class="gz-tg">${glocke()}Telegram</span>` : ''}</span></button>`; }).join('')}
          ${plusKnopf(d, '+ Note', 'gz2-plus')}</div></div>`;
    else html += `<div class="gz2-tag leer${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}">
        <div class="gz2-dat klein"><span>${d === heute ? 'Today' : WT[wtag(d)]}</span><b>${tagZahl(d)}</b></div>${kn}
        <div class="gz2-leer"><span>${hi ? `<i class="gz-pips">${'<em></em>'.repeat(Math.min(5, hi))}</i><b>${hi}</b> high-impact` : '<i>Quiet day</i>'}</span>${plusKnopf(d, '+ Note', 'gz2-plus')}</div></div>`;
  });
  return kopf(`${spanne(tage[0], tage[9])} · ${zaehler(L)}`, true) + `<div class="gz2">${html}</div>`;
}

// ── 3: Week planner ────────────────────────────────────────────────────────
const PX_H = 22;   // Pixel je Stunde
function spuren(nz) {   // Notizen derselben Zeitspanne nebeneinander (Bahnen)
  const ende = [], o = [];
  nz.filter(n => n.tm).sort((a, b) => a.tm.localeCompare(b.tm)).forEach(n => {
    const [h, m] = n.tm.split(':').map(Number), y = (h + m / 60) * PX_H;
    let b = ende.findIndex(e => e <= y); if (b < 0) { b = ende.length; ende.push(0); }
    ende[b] = y + 64; o.push({ n, y, b });
  });
  return { o, bahnen: Math.max(1, ende.length) };
}
function v3() {
  const st = startTag(), tage = werktage(st, 1), heute = todayStr(), N = notizenNachTag(), jetzt = new Date();
  const L = tage.flatMap(d => N[d] || []);
  const achse = [3, 6, 9, 12, 15, 18, 21].map(h => `<span style="top:${h * PX_H}px">${String(h).padStart(2, '0')}:00</span>`).join('');
  // Zeile 1 = Koepfe (gleich hoch, Rasterzeile), Zeile 2 = Felder mit Uhrzeit-Achse
  const koepfe = tage.map(d => { const ohne = (N[d] || []).filter(n => !n.tm);
    return `<div class="gz3-kopf${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}"><span>${d === heute ? 'Today' : WT[wtag(d)]}</span><b>${tagZahl(d)}</b>${ohne.length ? `<span class="gz3-ganz">${ohne.map(n => `<button type="button" class="gz3-gz" style="--c:${gpFarbe(n.a)}" onclick="${auf(n)}">${assetIconHtml(n.a, 14)}<span>${escH(n.ev || n.tx || 'Note')}</span></button>`).join('')}</span>` : ''}</div>`; }).join('');
  const felder = tage.map(d => {
    const nz = N[d] || [], { o, bahnen } = spuren(nz);
    const ev = eventsAm(d, 3).filter(e => evtTimeValid(e.time));
    const striche = ev.map(e => { const [h, m] = e.time.split(':').map(Number); return `<i class="gz3-ev" style="top:${((h + m / 60) * PX_H).toFixed(1)}px" title="${escH(e.time + ' · ' + (e.currencies || '') + ' ' + (e.name || ''))}"></i>`; }).join('');
    const jetztL = d === heute ? `<i class="gz3-now" style="top:${((jetzt.getHours() + jetzt.getMinutes() / 60) * PX_H).toFixed(1)}px"></i>` : '';
    const bloecke = o.map(({ n, y, b }) => `<button type="button" class="gz3-b" style="--c:${gpFarbe(n.a)};top:${y.toFixed(1)}px;left:calc(${(b / bahnen * 100).toFixed(2)}% + 4px);width:calc(${(100 / bahnen).toFixed(2)}% - 8px)" onclick="event.stopPropagation();${auf(n)}">
        <span class="gz3-bt">${assetIconHtml(n.a, 14)}<b>${escH(n.tm)}</b>${tgAn(n) ? glocke(10) : ''}</span><span class="gz3-be">${escH(n.ev || gpName(n.a))}</span></button>`).join('');
    return `<div class="gz3-feld${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}" role="button" tabindex="0" onclick="${neuAm(d)}" aria-label="Add a note on ${escH(fmtDayHdr(d))}" style="height:${24 * PX_H}px">${striche}${jetztL}${bloecke}</div>`;
  }).join('');
  return kopf(`Week ${kw(st)} · ${spanne(tage[0], tage[4])} · ${zaehler(L)}`, true) + `<div class="gz3-w"><div class="gz3">
    <div class="gz3-kopf gz3-ak"></div>${koepfe}<div class="gz3-zahlen" style="height:${24 * PX_H}px">${achse}</div>${felder}</div></div>
    <div class="gz-fuss"><span><i class="gz3-ev-l"></i>high-impact release</span><span><i class="gz3-now-l"></i>now</span><span>Tap a day | <b>add note</b></span></div>`;
}

// ── 4: Up next ─────────────────────────────────────────────────────────────
function v4() {
  const heute = todayStr(), morgen = dateAddStr(heute, 1), mo = basisMontag(), naechsterMo = dateAddStr(mo, 7), uebern = dateAddStr(mo, 14);
  const alle = gpNotizenAlle(), jetzt = Date.now();
  const kommend = alle.filter(n => zeitpunkt(n) >= jetzt || n.d >= heute && !n.tm);
  const vorbei = alle.filter(n => !kommend.includes(n) && n.d >= dateAddStr(heute, -7)).length;
  const next = kommend[0];
  let hero;
  if (next) {
    const ms = zeitpunkt(next) - jetzt, m = Math.max(0, Math.floor(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24);
    const teile = d ? [[d, 'days'], [h % 24, 'hours'], [m % 60, 'min']] : [[h, 'hours'], [m % 60, 'min']];
    hero = `<button type="button" class="gz4-hero" style="--c:${gpFarbe(next.a)}" onclick="${auf(next)}">
      <span class="gz4-cd"><span class="gz4-cd-l">Next release in</span><span class="gz4-cd-z">${teile.map(([z, l]) => `<span><b>${z}</b><i>${l}</i></span>`).join('')}</span></span>
      <span class="gz4-hm"><span class="gz4-ha">${assetIconHtml(next.a, 34)}<span><b>${escH(gpName(next.a))}</b><span>${escH(fmtDayHdr(next.d))}${next.tm ? ' · <b>' + escH(next.tm) + '</b>' : ''}</span></span></span>
        <span class="gz4-hev">${escH(next.ev || 'Note')}</span>${next.tx.trim() ? `<span class="gz4-htx">${escH(next.tx.trim())}</span>` : ''}</span>
      <span class="gz4-hr">${tgAn(next) ? `<span class="gz-tg">${glocke(13)}Telegram at release</span>` : '<span class="gz4-notg">No Telegram</span>'}</span></button>`;
  } else hero = `<div class="gz4-hero leer"><span class="gz4-cd"><span class="gz4-cd-l">Next release</span><span class="gz4-leer-t">No notes planned</span></span><span class="gz4-hm"><span class="gz4-htx">Add a note to an event | the countdown starts here</span></span><span class="gz4-hr"><button type="button" class="btn g" onclick="gpzNeu('','')">+ Add note</button></span></div>`;
  const gruppen = [['Today', n => n.d === heute], ['In 1d', n => n.d === morgen], ['This week', n => n.d > morgen && n.d < naechsterMo], ['Next week', n => n.d >= naechsterMo && n.d < uebern], ['Later', n => n.d >= uebern]];
  const rest4 = kommend.slice(1);
  const liste = gruppen.map(([t, f]) => { const g = rest4.filter(f); if (!g.length) return '';
    return `<div class="gz4-g"><div class="gz4-gt">${t}<span>${g.length}</span></div>${g.map(n => { const r = rest(n);
      return `<button type="button" class="gz4-t" style="--c:${gpFarbe(n.a)}" onclick="${auf(n)}">
        <span class="gz4-stub"><i>${WT[wtag(n.d)]}</i><b>${tagZahl(n.d)}</b><i>${monKurz(n.d)}</i></span>
        <span class="gz4-tb"><span class="gz4-l1"><b class="gz4-tm">${n.tm ? escH(n.tm) : 'Any time'}</b>${assetIconHtml(n.a, 18)}<b>${escH(gpName(n.a))}</b>${n.ev ? `<span class="gz4-ev">${escH(n.ev)}</span>` : ''}</span>${n.tx.trim() ? `<span class="gz4-tx">${escH(n.tx.trim())}</span>` : ''}</span>
        <span class="gz4-tr">${r ? `<span class="gz4-in">in <b>${r}</b></span>` : ''}${tgAn(n) ? `<span class="gz-tg">${glocke()}Telegram</span>` : ''}</span></button>`; }).join('')}</div>`; }).join('');
  return kopf(`Upcoming · ${zaehler(kommend)}${vorbei ? ` · <i>${vorbei} released last 7 days</i>` : ''}`, false)
    + `<div class="gz4">${hero}${liste || (next ? '<div class="gz4-nur"><i>Nothing else planned</i></div>' : '')}</div>`;
}

// ── 5: Horizon map ─────────────────────────────────────────────────────────
const WOCHEN5 = 13;
function v5() {
  const mo = basisMontag(), heute = todayStr(), N = notizenNachTag(), H = hiZahl();
  if (_w5 < 0 || _w5 >= WOCHEN5) _w5 = 0;
  const stufe = n => n >= 7 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0;
  let monate = '', zellen = '';
  for (let w = 0; w < WOCHEN5; w++) {
    const s = dateAddStr(mo, w * 7);
    const neuM = w === 0 || monKurz(s) !== monKurz(dateAddStr(s, -7));
    monate += `<span class="gz5-m" style="grid-column:${w + 2}">${neuM ? monKurz(s) : ''}</span>`;
  }
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((t, r) => {
    zellen += `<span class="gz5-wt" style="grid-row:${r + 2}">${t}</span>`;
    for (let w = 0; w < WOCHEN5; w++) {
      const d = dateAddStr(mo, w * 7 + r), hi = H[d] || 0, nz = (N[d] || []).length;
      zellen += `<button type="button" class="gz5-z s${stufe(hi)}${w === _w5 ? ' gew' : ''}${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" style="grid-row:${r + 2};grid-column:${w + 2}" onclick="gpzW5(${w})" title="${escH(fmtDayHdr(d))} · ${hi} high-impact${nz ? ' · ' + nz + ' note' + (nz > 1 ? 's' : '') : ''}" data-tag="${d}">${nz ? `<i>${nz > 1 ? nz : ''}</i>` : ''}</button>`;
    }
  });
  const ws = dateAddStr(mo, _w5 * 7), tage = werktage(ws, 1);
  const L = gpNotizenAlle().filter(n => n.d >= mo && n.d < dateAddStr(mo, WOCHEN5 * 7));
  const woche = tage.map(d => { const nz = N[d] || [], hi = H[d] || 0;
    return `<div class="gz5-tag${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}">
      <div class="gz5-tk"><span>${WT[wtag(d)]}</span><b>${tagZahl(d)}</b>${hi ? `<span class="gz5-hi"><i class="gz-pips">${'<em></em>'.repeat(Math.min(5, hi))}</i>${hi}</span>` : ''}</div>
      ${nz.map(n => karte(n, 'gz5-k')).join('')}${plusKnopf(d, '+ Note', 'gz5-plus')}</div>`; }).join('');
  return kopf(`Next ${WOCHEN5} weeks · ${zaehler(L)}`, false) + `<div class="gz5">
    <div class="gz5-karte" style="--w:${WOCHEN5}">${monate}${zellen}</div>
    <div class="gz5-leg"><span>Fewer</span>${[0, 1, 2, 3, 4].map(s => `<i class="gz5-z s${s}"></i>`).join('')}<span>More high-impact releases</span><span class="gz5-leg-n"><i class="gz5-z s0 n"><i></i></i>your note</span></div>
    <div class="gz5-wk"><b>Week ${kw(ws)}</b><span>${spanne(tage[0], tage[4])}</span><span class="gz5-wnav"><button type="button" class="btn gz-pf" onclick="gpzW5(${_w5 - 1})"${_w5 <= 0 ? ' disabled' : ''} aria-label="Previous week">&#8249;</button><button type="button" class="btn gz-pf" onclick="gpzW5(${_w5 + 1})"${_w5 >= WOCHEN5 - 1 ? ' disabled' : ''} aria-label="Next week">&#8250;</button></span></div>
    <div class="gz5-woche">${woche}</div></div>`;
}

export function gpzHtml() {
  let inner = '';
  try { inner = ({ '1': v1, '2': v2, '3': v3, '4': v4, '5': v5 })[_var](); } catch (e) { inner = `<div class="gp-leer">Timeline could not be built: ${escH(e && e.message || String(e))}</div>`; }
  return `<div class="gz gz-v${_var}" id="gpZeit">${inner}</div>`;
}
function neu() { if (curPage === 'gameplan') renderGameplan(); }
export function gpzVariante(v) { if (VARIANTEN.includes(v)) { _var = v; neu(); } }
export function gpzWoche(n) { _woche = n === 0 ? 0 : Math.max(WOCHE_MIN, Math.min(WOCHE_MAX, _woche + n)); neu(); }
export function gpzW5(w) { _w5 = Math.max(0, Math.min(WOCHEN5 - 1, +w || 0)); neu(); }
export function gpzStand() { return { v: _var, woche: _woche, w5: _w5 }; }
// Woche, in der ein Tag liegt, ansteuern (Test + "Note gespeichert" springt hin)
export function gpzZeigeTag(d) {
  const w = Math.round((new Date(montag(d) + 'T12:00:00Z') - new Date(basisMontag() + 'T12:00:00Z')) / (7 * 864e5));
  _woche = Math.max(WOCHE_MIN, Math.min(WOCHE_MAX, w)); _w5 = Math.max(0, Math.min(WOCHEN5 - 1, w)); neu();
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
