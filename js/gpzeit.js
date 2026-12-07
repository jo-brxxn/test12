'use strict';
// ══ GAMEPLAN-ZEITLEISTE: 5 VARIANTEN ZUM UMSCHALTEN (Prototyp, VERSION-CHECK-868) ═══════════════════════════
// Nutzer 2026-12-06: "Die ganzen Gameplans der Assets sollen erstmal kleiner angezeigt werden. Ich moechte viel
// eher so eine Art Zeitleiste haben, wo die ganzen Wochentage stehen, der kommenden naechsten Wochen. Und dann
// moechte ich bei den Wochentagen einen Punkt hinzufuegen koennen, eine Art Notiz ... ein Asset, also auswaehlen
// und dann auch ein passendes Event dazu. Das ist dann automatisch vorgefiltert ... Und dann wird die Uhrzeit der
// Veroeffentlichung uebernommen. Und dann soll es so sein, dass ich benachrichtigt werde ueber Telegram ...
// Gib mir wieder 5 verschiedene [Designs] dieser Zeitachse ... Es kann auch keine Zeitleiste sein."
// Danach: "Setz das in der App um und dann sage ich es dir" (welche Variante).
//   1 = Wochen-Brett: Mo-Fr als Spalten, 2 Wochen als Zeilen, Notiz-Karten
//   2 = Agenda: Tag fuer Tag untereinander, Zeit | Asset | Event | Notiz | Telegram
//   3 = Kalender-Raster 3 Wochen: Punkte = High-Impact-Events, Notizen als Pillen
//   4 = Asset-Spuren: Zeile je Asset (Gameplan kompakt) x 10 Werktage, Punkt = High-Impact-Event des Assets
//   5 = Tagesleiste + Event-Liste: Tag waehlen, Notiz direkt am Event
// PROTOTYP: Wahl nur fuer die Sitzung (kein Sync), wie js/kopfband.js. Nach der Wahl: Variante fest, Rest weg.
// Daten: gameplans[Asset].n (js/gameplan.js) - Cross-Device ueber snap()/gpVereinen, Telegram ueber eventAlerts.
import {escH,escJH,syms,todayStr,getSymEventsAll,assetIconHtml,watchlistedAssetIds,watchlistPairs,watchInvolvedAssets,
  SB_CATS,curPage,openM,calEvts,evtDismissKey,closeM} from './main.js';
import {evtImpact,evtTimeValid,dateAddStr,fmtDayHdr} from './calendar.js';
import {gameplans,gpNotizenAlle,gpNotiz,gpNotizSpeichern,gpNotizLoeschen,gpFarbe,gpName,renderGameplan} from './gameplan.js';

const VARIANTEN = ['1', '2', '3', '4', '5'];
let _var = '1';
let _woche = 0;               // Wochen-Versatz ab dieser Woche (Sitzung)
let _tag5 = null;             // gewaehlter Tag in Variante 5
let _imp5 = 'high';           // Variante 5: high | med | all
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
const ccyIcon = (c, n) => istAsset(c) ? assetIconHtml(c, n) : `<span class="gpz-ccy">${escH(String(c || '').slice(0, 3))}</span>`;
const zeit = t => t && evtTimeValid(t) ? escH(t) : '';
const glocke = '<svg class="gpz-gl" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';

// Eine Notiz als Karte (1), Pille (3), Kachel (4)
function karte(n) {
  return `<button type="button" class="gpz-n" style="--c:${gpFarbe(n.a)}" onclick="gpzNotizAuf('${escJH(n.a)}','${escJH(n.id)}')">
    <span class="gpz-n-k">${assetIconHtml(n.a, 18)}<b>${escH(n.ev || gpName(n.a))}</b></span>
    <span class="gpz-n-t">${n.tm ? escH(n.tm) : '<i>No time</i>'}${n.tg && n.tm ? ' · ' + glocke : ''} · ${escH(gpName(n.a))}</span>
    ${n.tx.trim() ? `<span class="gpz-n-x">${escH(n.tx.trim())}</span>` : ''}</button>`;
}
function pille(n) {
  return `<button type="button" class="gpz-p" style="--c:${gpFarbe(n.a)}" onclick="event.stopPropagation();gpzNotizAuf('${escJH(n.a)}','${escJH(n.id)}')" title="${escH(gpName(n.a) + ' · ' + (n.ev || '') + (n.tx ? ' · ' + n.tx : ''))}">${assetIconHtml(n.a, 16)}<span class="gpz-p-t">${n.tm ? escH(n.tm) + ' ' : ''}${escH(n.ev || n.tx || 'Note')}</span></button>`;
}
const plus = (d, a, txt) => `<button type="button" class="gpz-plus" onclick="event.stopPropagation();gpzNeu('${escJH(d)}','${escJH(a || '')}')" aria-label="Add a note on ${escH(fmtDayHdr(d))}">${txt || '+'}</button>`;

// ── Kopf mit Woche + Layout-Schalter ────────────────────────────────────────
function kopf(titel) {
  const sch = VARIANTEN.map(k => `<button type="button" class="ind-hist-range-btn${k === _var ? ' on' : ''}" aria-pressed="${k === _var}" onclick="gpzVariante('${k}')">${k}</button>`).join('');
  return `<div class="gpz-kopf"><b class="gpz-kt">${titel}</b>
    <span class="gpz-nav"><button type="button" class="btn gpz-pf" onclick="gpzWoche(-1)" aria-label="Previous week"${_woche <= WOCHE_MIN ? ' disabled' : ''}>&#8249;</button><button type="button" class="btn" onclick="gpzWoche(0)"${_woche === 0 ? ' disabled' : ''}>This week</button><button type="button" class="btn gpz-pf" onclick="gpzWoche(1)" aria-label="Next week"${_woche >= WOCHE_MAX ? ' disabled' : ''}>&#8250;</button></span>
    <span class="gpz-lay"><span class="gpz-lay-l">Layout</span><span class="zp" role="group" aria-label="Timeline layout">${sch}</span></span>
    <button type="button" class="btn g gpz-neu" onclick="gpzNeu('','')">+ Add note</button></div>`;
}

// ── 1: Wochen-Brett ─────────────────────────────────────────────────────────
function v1() {
  const st = startTag(), heute = todayStr(), N = notizenNachTag();
  const kopfZ = [0, 1, 2, 3, 4].map(i => { const d = dateAddStr(st, i); return `<div class="gpz1-h${d === heute ? ' heute' : ''}"><b>${WT[wtag(d)]}</b><span>${monKurz(d)} ${tagZahl(d)}</span></div>`; }).join('');
  const zeilen = [0, 1].map(w => { const s = dateAddStr(st, w * 7);
    return `<div class="gpz1-kw">WK ${kw(s)}</div>` + [0, 1, 2, 3, 4].map(i => { const d = dateAddStr(s, i), L = N[d] || [];
      return `<div class="gpz1-z${d < heute ? ' vorbei' : ''}${d === heute ? ' heute' : ''}" data-tag="${d}"><span class="gpz1-m">${WT[wtag(d)]} ${tagZahl(d)}</span>${L.map(karte).join('')}${plus(d)}</div>`; }).join(''); }).join('');
  return `<div class="gpz1"><div></div>${kopfZ}${zeilen}</div>`;
}
// ── 2: Agenda ───────────────────────────────────────────────────────────────
function v2() {
  const st = startTag(), heute = todayStr(), N = notizenNachTag();
  return `<div class="gpz2">${werktage(st, 2).map((d, i) => { const L = N[d] || [], hi = eventsAm(d, 3).length;
    return `<div class="gpz2-t${i === 5 ? ' neu-w' : ''}${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}">
      <div class="gpz2-d"><span>${d === heute ? 'Today · ' : ''}${WT[wtag(d)]}</span><b>${tagZahl(d)}</b><span>${monKurz(d)}${i === 0 || i === 5 ? ' · WK ' + kw(d) : ''}</span></div>
      <div class="gpz2-l">${L.length ? L.map(n => `<button type="button" class="gpz2-r" style="--c:${gpFarbe(n.a)}" onclick="gpzNotizAuf('${escJH(n.a)}','${escJH(n.id)}')">
          <span class="gpz2-zt">${n.tm ? escH(n.tm) : '–'}</span>${assetIconHtml(n.a, 20)}<b class="gpz2-ev">${escH(n.ev || 'Note')}</b><span class="gpz2-x">${escH(n.tx.trim() || '–')}</span><span class="gpz2-tg">${n.tg && n.tm ? glocke + ' Telegram' : ''}</span></button>`).join('') + `<div class="gpz2-mehr">${plus(d, '', '+ Note')}</div>`
        : `<div class="gpz2-leer"><i>No notes${hi ? ` · ${hi} high-impact event${hi > 1 ? 's' : ''}` : ''}</i>${plus(d, '', '+ Note')}</div>`}</div></div>`; }).join('')}</div>`;
}
// ── 3: Kalender-Raster 3 Wochen ─────────────────────────────────────────────
function v3() {
  const st = startTag(), heute = todayStr(), N = notizenNachTag();
  return `<div class="gpz3">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(t => `<div class="gpz3-h">${t}</div>`).join('')}
    ${werktage(st, 3).map(d => { const L = N[d] || [], hi = Math.min(6, eventsAm(d, 3).length);
      return `<div class="gpz3-c${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}" role="button" tabindex="0" onclick="gpzNeu('${d}','')" aria-label="${escH(fmtDayHdr(d))}">
        <div class="gpz3-k"><b>${tagZahl(d)}</b>${tagZahl(d) === 1 || d === st ? `<span>${monKurz(d)}</span>` : ''}<i class="gpz3-dots" title="${hi} high-impact event${hi === 1 ? '' : 's'}">${'<em></em>'.repeat(hi)}</i></div>
        ${L.map(pille).join('')}</div>`; }).join('')}</div>
    <div class="gpz-fuss"><span><i class="gpz3-dots"><em></em></i> high-impact event</span><span>Tap a day | <b>add note</b></span></div>`;
}
// ── 4: Asset-Spuren ─────────────────────────────────────────────────────────
function spurAssets(tage) {
  const pin = angeheftet(), s = new Set(pin);
  gpNotizenAlle().forEach(n => { if (tage.includes(n.d)) s.add(n.a); });
  Object.keys(gameplans).forEach(id => { const g = gameplans[id]; if (g && (g.b || (g.th || '').trim()) && istAsset(id)) s.add(id); });
  const reihe = syms.map(x => x.id);
  let L = reihe.filter(x => s.has(x));
  if (!L.length) L = ['EUR', 'USD', 'GBP', 'JPY', 'GOLD'].filter(istAsset);
  return L.slice(0, 14);
}
function v4() {
  const st = startTag(), heute = todayStr(), tage = werktage(st, 2), N = notizenNachTag();
  const ids = spurAssets(tage);
  const kopfZ = tage.map((d, i) => `<div class="gpz4-h${d === heute ? ' heute' : ''}${i === 5 ? ' neu-w' : ''}">${WT[wtag(d)].slice(0, 2)} ${tagZahl(d)}</div>`).join('');
  const zeilen = ids.map(id => {
    let ev = []; try { ev = getSymEventsAll(id) || []; } catch (e) { }
    const hiTage = new Set(ev.filter(e => impStufe(e) >= 3).map(e => e.date));
    const g = gameplans[id] || {}, th = (g.th || '').trim();
    return `<button type="button" class="gpz4-a" style="--c:${gpFarbe(id)}" onclick="gpWaehle('${escJH(id)}')">${assetIconHtml(id, 22)}<span><b>${escH(gpName(id))}</b><i>${th ? escH(th) : 'No thesis yet'}</i></span></button>`
      + tage.map((d, i) => { const L = (N[d] || []).filter(n => n.a === id);
        return `<div class="gpz4-c${i === 5 ? ' neu-w' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}" role="button" tabindex="0" onclick="gpzNeu('${d}','${escJH(id)}')" aria-label="Add a note for ${escH(gpName(id))} on ${escH(fmtDayHdr(d))}">
          ${L.length ? `<button type="button" class="gpz4-pin" style="--c:${gpFarbe(id)}" onclick="event.stopPropagation();gpzNotizAuf('${escJH(id)}','${escJH(L[0].id)}')"><b>${L[0].tm ? escH(L[0].tm) + ' ' : ''}${escH(L[0].ev || 'Note')}</b>${L[0].tx.trim() ? `<span>${escH(L[0].tx.trim())}</span>` : ''}${L.length > 1 ? `<i>+${L.length - 1}</i>` : ''}</button>` : hiTage.has(d) ? '<em class="gpz4-ev" title="High-impact event"></em>' : ''}</div>`; }).join('');
  }).join('');
  return `<div class="gpz4-w"><div class="gpz4" style="--n:${tage.length}"><div class="gpz4-h gpz4-h0">Asset · thesis</div>${kopfZ}${zeilen}</div></div>
    <div class="gpz-fuss"><span><em class="gpz4-ev"></em> high-impact event, no note</span><span>Tap a cell | <b>add note</b> · tap an asset | <b>gameplan</b></span></div>`;
}
// ── 5: Tagesleiste + Event-Liste ────────────────────────────────────────────
function v5() {
  const st = startTag(), heute = todayStr(), tage = werktage(st, 3), N = notizenNachTag();
  if (!_tag5 || !tage.includes(_tag5)) _tag5 = tage.includes(heute) ? heute : tage.find(d => d >= heute) || tage[0];
  const leiste = tage.map((d, i) => { const n = (N[d] || []).length;
    return `<button type="button" class="gpz5-d${d === _tag5 ? ' on' : ''}${i % 5 === 0 && i ? ' neu-w' : ''}${d < heute ? ' vorbei' : ''}" aria-pressed="${d === _tag5}" onclick="gpzTag('${d}')"><span>${WT[wtag(d)]}</span><b>${tagZahl(d)}</b><i>${'<em></em>'.repeat(Math.min(3, n))}</i></button>`; }).join('');
  const min = _imp5 === 'high' ? 3 : _imp5 === 'med' ? 2 : 1;
  const L = N[_tag5] || [];
  const ev = eventsAm(_tag5, min);
  const ekNotiz = {}; L.forEach(n => { if (n.ek) (ekNotiz[n.ek] = ekNotiz[n.ek] || []).push(n); });
  const zeilen = ev.map(e => { const k = evtDismissKey(e), nz = ekNotiz[k] || [];
    return `<div class="gpz5-r${nz.length ? ' hat' : ''}" style="--c:${nz.length ? gpFarbe(nz[0].a) : 'var(--bd2)'}"><span class="gpz5-zt">${zeit(e.time) || escH(e.time || '–')}</span>${ccyIcon(e.currencies, 20)}<span class="gpz5-ev"><i class="gpz-imp i${impStufe(e)}"></i>${escH(e.name || '')}</span>
      <span class="gpz5-nz">${nz.length ? nz.map(n => `<button type="button" class="gpz5-n" onclick="gpzNotizAuf('${escJH(n.a)}','${escJH(n.id)}')">${assetIconHtml(n.a, 16)}<span>${escH(n.tx.trim() || 'Note')}</span>${n.tg && n.tm ? glocke : ''}</button>`).join('') : '<span class="gpz5-leer">–</span>'}</span>
      <button type="button" class="btn gpz5-add" onclick="gpzNeu('${_tag5}','',${escH(JSON.stringify(k))})">+ Note</button></div>`; }).join('');
  const ohne = L.filter(n => !n.ek || !ev.some(e => evtDismissKey(e) === n.ek));
  const seg = [['high', 'High only'], ['med', 'Medium +'], ['all', 'All events']].map(([k, l]) => `<button type="button" class="ind-hist-range-btn${k === _imp5 ? ' on' : ''}" aria-pressed="${k === _imp5}" onclick="gpzImp('${k}')">${l}</button>`).join('');
  return `<div class="gpz5-l">${leiste}</div>
    <div class="gpz5-k"><b class="gpz5-t">${escH(fmtDayHdr(_tag5))}</b><span class="zp" role="group" aria-label="Impact">${seg}</span></div>
    <div class="gpz5-list">${zeilen || `<div class="gpz5-keine"><i>No ${_imp5 === 'all' ? '' : _imp5 === 'high' ? 'high-impact ' : 'medium or high '}events this day</i></div>`}
    ${ohne.length ? `<div class="gpz5-sub">Other notes this day</div>${ohne.map(karte).join('')}` : ''}</div>`;
}

const TITEL = { '1': 'Week plan', '2': 'Agenda', '3': 'Calendar', '4': 'Plan by asset', '5': 'Day by day' };
export function gpzHtml() {
  let inner = '';
  try { inner = ({ '1': v1, '2': v2, '3': v3, '4': v4, '5': v5 })[_var](); } catch (e) { inner = `<div class="gp-leer">Timeline could not be built: ${escH(e && e.message || String(e))}</div>`; }
  return `<div class="gpz gpz-v${_var}" id="gpZeit">${kopf(TITEL[_var])}${inner}</div>`;
}
function neu() { if (curPage === 'gameplan') renderGameplan(); }
export function gpzVariante(v) { if (VARIANTEN.includes(v)) { _var = v; neu(); } }
export function gpzWoche(n) { _woche = n === 0 ? 0 : Math.max(WOCHE_MIN, Math.min(WOCHE_MAX, _woche + n)); neu(); }
export function gpzTag(d) { _tag5 = d; neu(); }
export function gpzImp(k) { _imp5 = k; neu(); }
export function gpzStand() { return { v: _var, woche: _woche, tag: _tag5 }; }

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
