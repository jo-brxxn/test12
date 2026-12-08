'use strict';
// ══ GAMEPLAN-ZEITSTRAHL: 5 DESIGNS ZUM UMSCHALTEN (Prototyp, Runde 3, VERSION-CHECK-873) ════════════════════
// Nutzer 2026-12-06: "eine Art Zeitleiste ... Wochentage ... der kommenden naechsten Wochen ... einen Punkt
// hinzufuegen ... ein Asset ... ein passendes Event ... vorgefiltert ... Uhrzeit uebernommen ... Telegram".
// Runde 1 (871) + Runde 2 (872: Rail, Spine, Week planner, Up next, Horizon map) - Nutzer 2026-12-08: "Ich finde
// Variante 3 gut aber auch die kann man besser machen benutz mehr Kontraste und Farben und mach klar erkennbar was
// unterschiedlich ist und nicht zusammengehoert gib mir wieder 5 Varianten". Runde 3 = 5 Auspraegungen des Week
// planner (Beschreibung bei planer()).
// PROTOTYP: Wahl nur fuer die Sitzung (kein Sync), wie js/kopfband.js. Nach der Wahl: Design fest, Rest weg.
// Daten: gameplans[Asset].n (js/gameplan.js) - Cross-Device ueber snap()/gpVereinen, Telegram ueber eventAlerts.
import {escH,escJH,syms,todayStr,getSymEventsAll,assetIconHtml,watchlistedAssetIds,watchlistPairs,watchInvolvedAssets,
  SB_CATS,curPage,openM,calEvts,evtDismissKey,closeM} from './main.js';
import {evtImpact,evtTimeValid,dateAddStr,fmtDayHdr} from './calendar.js';
import {gpNotizenAlle,gpNotiz,gpNotizSpeichern,gpNotizLoeschen,gpFarbe,gpBiasVon,gpName,renderGameplan} from './gameplan.js';

const VARIANTEN = ['1', '2', '3', '4', '5'];
const NAMEN = { '1': 'Sessions', '2': 'Two lanes', '3': 'Asset colors', '4': 'Dark board', '5': 'Focus hours' };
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

// ── Week planner: gemeinsames Raster, 5 Auspraegungen (Runde 3) ───────────
// Nutzer 2026-12-08: "Variante 3 gut ... mehr Kontraste und Farben und mach klar erkennbar was unterschiedlich ist
// und nicht zusammengehoert". Drei Dinge werden ueberall getrennt gezeigt: EIGENE Notizen (farbige Bloecke),
// KALENDER-Termine (Amber, nie wie eine Notiz) und ZEIT-Zustand (vorbei schraffiert, heute Navy, jetzt-Linie).
//   1 Sessions     - Hintergrund = Handelssitzung (Asia / London / Overlap / New York), Notiz in Bias-Farbe voll
//   2 Two lanes    - jeder Tag in zwei Spuren: links Releases (Amber), rechts My notes (Asset-Farbe)
//   3 Asset colors - jedes Asset eine eigene Farbe + Legende, Bias als Etikett, Termine als Striche am Rand
//   4 Dark board   - dunkle Tafel, leuchtende Asset-Farben, Termine als Amber-Linien quer, jetzt = Cyan
//   5 Focus hours  - nur die Stunden mit Inhalt (gross), Termine als Liste im Tageskopf statt im Raster
const PAL = ['#2563EB', '#0D9488', '#7C3AED', '#0891B2', '#C026D3', '#4D7C0F', '#4F46E5', '#0284C7', '#9333EA', '#059669'];
function assetFarben() { const m = {}; [...new Set(gpNotizenAlle().map(n => n.a))].sort().forEach((a, i) => { m[a] = PAL[i % PAL.length]; }); return m; }
const stunde = t => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
// Ueberlappungsfrei untereinander (Abstand 2 px), Reihenfolge nach Uhrzeit
function stapeln(items, h) { let ende = -1e9; return items.sort((a, b) => a.y - b.y).map(x => { const y = Math.max(x.y, ende + 2); ende = y + h; return Object.assign({}, x, { y }); }); }
function evGruppen(d) {
  const g = {};
  eventsAm(d, 3).filter(e => evtTimeValid(e.time)).forEach(e => { const k = e.time; g[k] = g[k] || { t: e.time, c: [], n: [] }; if (e.currencies && !g[k].c.includes(e.currencies)) g[k].c.push(e.currencies); g[k].n.push((e.currencies || '') + ' ' + (e.name || '')); });
  return Object.values(g).sort((a, b) => a.t.localeCompare(b.t));
}
function spuren(nz, Y, hoehe) {   // Notizen derselben Zeitspanne nebeneinander (Bahnen)
  const ende = [], o = [];
  nz.filter(n => n.tm).sort((a, b) => a.tm.localeCompare(b.tm)).forEach(n => {
    const y = Y(stunde(n.tm)); let b = ende.findIndex(e => e <= y); if (b < 0) { b = ende.length; ende.push(0); }
    ende[b] = y + hoehe + 4; o.push({ n, y, b });
  });
  return { o, bahnen: Math.max(1, ende.length) };
}
// Handelssitzungen (UTC, Winterzeit) -> lokale Abschnitte fuer Design 1
const SITZ = [['asia', 0, 9], ['ldn', 8, 17], ['ny', 13, 22]];
const SITZ_N = { asia: 'Asia', ldn: 'London', ov: 'London + New York', ny: 'New York', zu: 'Quiet' };
function sitzungen(d) {
  const off = -new Date(d + 'T12:00:00').getTimezoneOffset() / 60, seg = [];
  for (let h = 0; h < 24; h += 0.5) {
    const u = ((h - off) % 24 + 24) % 24, an = SITZ.filter(([, a, b]) => u >= a && u < b).map(x => x[0]);
    const k = an.includes('ldn') && an.includes('ny') ? 'ov' : an.includes('ldn') ? 'ldn' : an.includes('ny') ? 'ny' : an.includes('asia') ? 'asia' : 'zu';
    const l = seg[seg.length - 1]; if (l && l.k === k) l.b = h + 0.5; else seg.push({ k, a: h, b: h + 0.5 });
  }
  return seg;
}
const BIAS_T = { bull: 'Bull', bear: 'Bear' };
const CFG = {
  '1': { px: 22, farbe: 'asset', rel: 'rand', sitz: true, bias: true },
  '2': { px: 22, farbe: 'asset', rel: 'spur' },
  '3': { px: 22, farbe: 'asset', rel: 'strich', legende: true, bias: true },
  '4': { px: 22, farbe: 'asset', rel: 'linie' },
  '5': { px: 76, farbe: 'asset', rel: 'kopf', fokus: true, bias: true },
};
function planer() {
  const cfg = CFG[_var], st = startTag(), tage = werktage(st, 1), heute = todayStr(), N = notizenNachTag(), jetzt = new Date(), FA = assetFarben();
  const L = tage.flatMap(d => N[d] || []), jetztH = jetzt.getHours() + jetzt.getMinutes() / 60;
  let h0 = 0, h1 = 24, PX = cfg.px, H = 24 * PX, Y = h => h * PX, BH = 50, achse = [], luecken = [], zl = '';
  if (cfg.fokus) {
    // Nur Stunden mit Inhalt (Notiz-Stunden + jetzt) als volle Zeile, dazwischen eine schmale "quiet"-Zeile
    const LUECKE = 22, BH5 = 66, hs = [...new Set(L.filter(n => n.tm).map(n => Math.floor(stunde(n.tm))).concat(tage.includes(heute) ? [Math.floor(jetztH)] : []))].sort((a, b) => a - b);
    const zeilen = []; let y = 0;
    (hs.length ? hs : [9]).forEach((h, i, a) => { if (i && h > a[i - 1] + 1) { luecken.push({ a: a[i - 1] + 1, b: h, y }); y += LUECKE; } zeilen.push({ h, y }); y += PX; });
    H = y; BH = BH5; h0 = zeilen[0].h; h1 = zeilen[zeilen.length - 1].h + 1;
    Y = h => { const z = zeilen.find(r => Math.floor(h) === r.h); if (z) return z.y + (h - z.h) * PX; const l = luecken.find(x => h >= x.a && h < x.b); return l ? l.y : 0; };
    zl = zeilen.filter(r => r.y > 0).map(r => `<i class="gzp-zl" style="top:${r.y}px"></i>`).join('');
    achse = zeilen.map(r => `<span class="gzp-fh" style="top:${r.y}px">${String(r.h).padStart(2, '0')}:00</span>`).concat(luecken.map(l => `<span class="gzp-fl" style="top:${l.y}px">quiet</span>`));
  } else {
    const schritt = 3; for (let h = schritt; h < 24; h += schritt) achse.push(`<span style="top:${Y(h)}px">${String(h).padStart(2, '0')}:00</span>`);
  }
  const farbe = n => cfg.farbe === 'asset' ? FA[n.a] : gpFarbe(n.a);
  const seg = cfg.sitz ? sitzungen(tage[0]).filter(x => x.b > h0 && x.a < h1) : [];
  const rand = seg.map(x => `<i class="gzp-sb s-${x.k}" style="top:${Y(Math.max(h0, x.a))}px;height:${(Math.min(h1, x.b) - Math.max(h0, x.a)) * PX}px" title="${SITZ_N[x.k]}"></i>`).join('');
  const block = (n, y, b, bahnen) => {
    const bi = cfg.bias ? gpBiasVon(n.a) : '';
    return `<button type="button" class="gzp-b" style="--c:${farbe(n)};top:${y.toFixed(1)}px;left:calc(${(b / bahnen * 100).toFixed(2)}% + 3px);width:calc(${(100 / bahnen).toFixed(2)}% - 6px);min-height:${BH}px" onclick="event.stopPropagation();${auf(n)}">
      <span class="gzp-bt">${assetIconHtml(n.a, 14)}<b>${escH(n.tm)}</b><span class="gzp-ba">${escH(gpName(n.a))}</span>${tgAn(n) ? glocke(10) : ''}</span>
      <span class="gzp-be">${escH(n.ev || 'Note')}</span>${bi ? `<span class="gzp-bi ${bi}">${BIAS_T[bi]}</span>` : ''}${cfg.fokus && n.tx.trim() ? `<span class="gzp-bx">${escH(n.tx.trim())}</span>` : ''}</button>`;
  };
  const relHtml = (g, y) => `<span class="gzp-r" style="top:${y.toFixed(1)}px" title="${escH(g.t + ' · ' + g.n.join(' · '))}"><b>${escH(g.t)}</b>${escH(g.c.join(' '))}${g.n.length > 1 ? `<em>${g.n.length}</em>` : ''}</span>`;
  const koepfe = tage.map(d => {
    const ohne = (N[d] || []).filter(n => !n.tm), eg = evGruppen(d), anz = eg.reduce((s, g) => s + g.n.length, 0);
    const relKopf = cfg.rel === 'kopf' ? `<span class="gzp-kr">${eg.length ? eg.map(g => `<span class="gzp-krz" title="${escH(g.n.join(' · '))}"><b>${escH(g.t)}</b>${escH(g.c.join(' '))}${g.n.length > 1 ? `<em>${g.n.length}</em>` : ''}</span>`).join('') : '<span class="gzp-krl">No high-impact releases</span>'}</span>`
      : cfg.rel === 'strich' && anz ? `<span class="gzp-kz">${anz} release${anz === 1 ? '' : 's'}</span>` : '';
    return `<div class="gzp-kopf${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}"><span class="gzp-kw">${d === heute ? 'Today' : WT[wtag(d)]}</span><b>${tagZahl(d)}</b>${relKopf}
      ${cfg.rel === 'spur' ? '<span class="gzp-sk"><span>Releases</span><span>My notes</span></span>' : ''}
      ${ohne.length ? `<span class="gzp-ganz">${ohne.map(n => `<button type="button" class="gzp-gz" style="--c:${farbe(n)}" onclick="${auf(n)}">${assetIconHtml(n.a, 14)}<span>${escH(n.ev || n.tx || 'Note')}</span></button>`).join('')}</span>` : ''}</div>`;
  }).join('');
  const felder = tage.map(d => {
    const nz = (N[d] || []).filter(n => n.tm), { o, bahnen } = spuren(nz, Y, BH);
    const eg = cfg.rel === 'kopf' ? [] : evGruppen(d).filter(g => stunde(g.t) >= h0 && stunde(g.t) < h1);
    // quer = ueber die ganze Spalte (Striche/Linien), rel = Etiketten in der eigenen Termin-Spur (nie unter einem Block)
    const quer = cfg.rel === 'strich' ? eg.map(g => `<i class="gzp-st" style="top:${Y(stunde(g.t)).toFixed(1)}px" title="${escH(g.t + ' · ' + g.n.join(' · '))}"></i>`).join('')
      : cfg.rel === 'linie' ? eg.map(g => `<i class="gzp-ln" style="top:${Y(stunde(g.t)).toFixed(1)}px"></i>`).join('') : '';
    const rel = ['rand', 'spur', 'linie'].includes(cfg.rel) ? stapeln(eg.map(g => ({ g, y: Math.max(0, Y(stunde(g.t)) - 9) })), 18).map(x => relHtml(x.g, x.y)).join('') : '';
    const lk = luecken.map(l => `<i class="gzp-lk" style="top:${l.y}px"></i>`).join('');
    const ses = seg.map(x => `<i class="gzp-ses s-${x.k}" style="top:${Y(Math.max(h0, x.a))}px;height:${(Math.min(h1, x.b) - Math.max(h0, x.a)) * PX}px"></i>`).join('');
    const jl = d === heute && jetztH >= h0 && jetztH < h1 ? `<i class="gzp-now" style="top:${Y(jetztH).toFixed(1)}px"></i>` : '';
    const bl = o.map(({ n, y, b }) => block(n, y, b, bahnen)).join('');
    const innen = `${zl}${lk}${ses}${quer}${rel ? `<div class="gzp-lr">${rel}</div>` : ''}<div class="gzp-ln2">${bl}</div>`;
    return `<div class="gzp-feld${d === heute ? ' heute' : ''}${d < heute ? ' vorbei' : ''}" data-tag="${d}" role="button" tabindex="0" onclick="${neuAm(d)}" aria-label="Add a note on ${escH(fmtDayHdr(d))}" style="height:${H}px">${innen}${jl}</div>`;
  }).join('');
  const leg = cfg.legende ? (() => { const ids = [...new Set(L.map(n => n.a))]; return ids.length ? `<div class="gzp-leg">${ids.map(a => `<span class="gzp-lc" style="--c:${FA[a]}">${assetIconHtml(a, 14)}<b>${escH(gpName(a))}</b><em>${L.filter(n => n.a === a).length}</em></span>`).join('')}</div>` : ''; })() : '';
  const fuss = {
    '1': ['asia', 'ldn', 'ov', 'ny'].map(k => `<span><i class="gzp-lg s-${k}"></i>${SITZ_N[k]}</span>`).join('') + '<span><i class="gzp-lg rel"></i>high-impact release</span><span><i class="gzp-lg note"></i>colour = asset</span>',
    '2': '<span><i class="gzp-lg rel"></i>left lane | <b>releases</b></span><span><i class="gzp-lg note"></i>right lane | <b>my notes</b> (colour = asset)</span>',
    '3': '<span><i class="gzp-lg rel"></i>high-impact release</span><span><i class="gzp-lg note"></i>colour = asset</span><span><i class="gzp-lg hatch"></i>past</span>',
    '4': '<span><i class="gzp-lg rel"></i>high-impact release</span><span><i class="gzp-lg now"></i>now</span><span><i class="gzp-lg note"></i>colour = asset</span>',
    '5': `<span>Rows | <b>only hours with a note</b></span><span><i class="gzp-lg hatch"></i><i>quiet</i> | no note</span><span><i class="gzp-lg rel"></i>releases in the day header</span>`,
  }[_var];
  return kopf(`Week ${kw(st)} · ${spanne(tage[0], tage[4])} · ${zaehler(L)}`, true) + leg + `<div class="gzp-w"><div class="gzp" style="--px:${PX}px">
    <div class="gzp-kopf gzp-ak"></div>${koepfe}<div class="gzp-zahlen" style="height:${H}px">${rand}${achse.join('')}</div>${felder}</div></div>
    <div class="gz-fuss">${fuss}<span>Tap a day | <b>add note</b></span></div>`;
}

export function gpzHtml() {
  let inner = '';
  try { inner = planer(); } catch (e) { inner = `<div class="gp-leer">Timeline could not be built: ${escH(e && e.message || String(e))}</div>`; }
  return `<div class="gz gz-v${_var}" id="gpZeit">${inner}</div>`;
}
function neu() { if (curPage === 'gameplan') renderGameplan(); }
// Handy: Raster scrollt quer - heute an den Anfang holen (sonst steht dort der vergangene Montag)
export function gpzNachAufbau() {
  const w = document.querySelector('#gpZeit .gzp-w'), k = w && w.querySelector('.gzp-kopf.heute'), a = w && w.querySelector('.gzp-ak');
  if (w && k && a && w.scrollWidth > w.clientWidth + 2) w.scrollLeft = k.offsetLeft - a.offsetWidth;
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
