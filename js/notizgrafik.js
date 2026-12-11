'use strict';
// ══ NOTES: MARKET MAP (Nutzer 2026-12-09/10, VERSION-CHECK-877/879/880) ══════════════════════════════════
// Nutzer: "bei der Notes-Kategorie ... Wirtschaftsgrafik bzw. Mindmap ... was aktuell die Maerkte antreibt, was
// Sorgen sind ... auf der Grafik ... nur die Ueberschrift ... zu jeder Notiz eine Karte".
// 877: 10 Varianten als Vorschau. 879: Baum (Variante 7) oben, Karten darunter, Tipp = Sprung zur Karte, am iPad
// ohne Scrollen komplett sichtbar. 880, Nutzer: "bei terms die 1 und bei Ranking die 3 ... nachtraeglich bearbeiten
// ... 5 Optionen wie das Bearbeitungsfenster aussehen koennte ... statt dem dritten Ast hopes ... weg ... Grafik
// leicht nach rechts ... rechts in der Karte ... Zukunftsevents ... auch in einem Ranking aber leicht anders
// designt ... driving in bias bullish Farbe und die andere in bearish Farbe ... die von den negativen Kerzen" +
// "Lass die ganzen Platzhalter auch einfach da und binde alles an ... Assets hinzufuegen hinter den Punkt
// daneben ... 5 Varianten".
// 881, Nutzer 2026-12-11: Assets fest als eigene Spalte (Variante 4), Fenster fest "Bullet list" (Layout 2), keine
// Platz-Zahlen hinter den Balken, Worries = Bias-bearish (Rot), Wurzel neutral, Kartentitel in Astfarbe, Events-
// Kasten so hoch wie der Baum mit dem FX-Logo als Platzhalter der freien Flaeche, alte Themenkarten nur noch zum
// einmaligen Uebernehmen (mmAusThema).
//
// DATEN (Regel 1, docs/state-sync.md): marktMap = {id:{id,k,ti,l[],a[],d,o,c,t,del?}} im snap().
//   k = 'drv' (Driving) | 'wor' (Worries) | 'evt' (Upcoming event), ti = Titel, l = Stichpunkte, a = Assets,
//   d = Termin (nur evt), o = Platz im Ast (1 = wichtigstes), c = angelegt, t = letzte Aenderung.
// Abgleich JE EINTRAG nach neuerem t (gleich alt -> Loeschen gewinnt). Geloeschtes bleibt als Marker {del},
// sonst kaeme es vom anderen Geraet zurueck. Papierkorb-Art 'mmap'.
// Startinhalt (Nutzer: "Platzhalter ... einfach da"): feste Ids 'mm-*' mit t:0 -> jede echte Aenderung gewinnt,
// zwei Geraete legen ihn nicht doppelt an, ein geloeschter kommt nicht zurueck (Marker). Ohne erfundene Zahlen.

let H = null;
export function mmHelfer(h) { H = h; }
export let marktMap = {};

// ── Daten ─────────────────────────────────────────────────────────────────────
const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const zeit = v => isFinite(+v) && +v > 0 ? +v : 0;
const idOk = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const datOk = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const ARTEN = ['drv', 'wor', 'evt'];
const asOk = a => Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && /^[A-Z0-9._-]{1,15}$/.test(x)))].slice(0, 12) : [];
function eintragRein(x) {
  if (!x || !idOk(x.id)) return null;
  if (x.del) return { id: x.id, del: zeit(x.del) || 1, t: zeit(x.t) };
  const r = { id: x.id, k: ARTEN.includes(x.k) ? x.k : 'wor', ti: txt(x.ti, 120).trim() || 'Untitled', o: isFinite(+x.o) ? +x.o : 0, t: zeit(x.t) };
  r.c = zeit(x.c) || r.t;
  const l = Array.isArray(x.l) ? x.l.filter(s => typeof s === 'string').map(s => s.slice(0, 200).trim()).filter(Boolean).slice(0, 12) : [];
  if (l.length) r.l = l;
  const a = asOk(x.a); if (a.length) r.a = a;
  const d = datOk(x.d); if (d && r.k === 'evt') r.d = d;
  return r;
}
export function mmRein(v) {
  const o = {};
  if (v && typeof v === 'object') Object.values(v).forEach(x => { const r = eintragRein(x); if (r) o[r.id] = r; });
  return o;
}
// Startinhalt (Platzhalter des Nutzers) - nur Ids, die es noch gar nicht gibt (auch nicht als Loesch-Marker)
const SAAT = [
  { id: 'mm-fed', k: 'drv', o: 1, ti: 'Fed rate cuts', l: ['Cuts expected for 2027', 'Dot plot shows fewer cuts', 'Watch: next CPI'], a: ['USD', 'SP500'] },
  { id: 'mm-ai', k: 'drv', o: 2, ti: 'AI capex boom', l: ['Hyperscaler capex rising', 'Carries S&P earnings'], a: ['NAS', 'SP500'] },
  { id: 'mm-con', k: 'drv', o: 3, ti: 'Consumer spending', l: ['Retail sales steady', 'Wage growth above inflation'], a: ['USD'] },
  { id: 'mm-inf', k: 'wor', o: 1, ti: 'Sticky inflation', l: ['Core PCE not falling', 'Tariffs feed goods prices'], a: ['USD', 'USYIELD'] },
  { id: 'mm-tar', k: 'wor', o: 2, ti: 'Tariffs', l: ['New round on EU goods', 'Margins under pressure'], a: ['EUR', 'SP500'] },
  { id: 'mm-def', k: 'wor', o: 3, ti: 'Deficit · bond yields', l: ['Long-end yields rising', 'Heavy Treasury supply'], a: ['USYIELD'] },
  { id: 'mm-lab', k: 'wor', o: 4, ti: 'Labour market cooling', l: ['Payrolls slowing', 'Jobless claims edging up'], a: ['USD'] },
  { id: 'mm-pol', k: 'wor', o: 5, ti: 'US politics · Democrats', l: ['Budget fight in Congress', 'Shutdown risk'] },
  { id: 'mm-oil', k: 'wor', o: 6, ti: 'Oil · Middle East', l: ['Supply risk at Hormuz', 'Brent swings'], a: ['OIL', 'CAD'] },
  { id: 'mm-cyb', k: 'wor', o: 7, ti: 'Cybersecurity risk', l: ['Attack on banks = tail risk', 'Hardly on the radar'], a: ['BTC'] },
  { id: 'mm-ev1', k: 'evt', o: 1, ti: 'FOMC rate decision', a: ['USD'] },
  { id: 'mm-ev2', k: 'evt', o: 2, ti: 'US CPI', a: ['USD'] },
  { id: 'mm-ev3', k: 'evt', o: 3, ti: 'ECB rate decision', a: ['EUR'] },
  { id: 'mm-ev4', k: 'evt', o: 4, ti: 'US payrolls', a: ['USD'] },
];
function saat() { SAAT.forEach(s => { if (!(s.id in marktMap)) marktMap[s.id] = eintragRein(Object.assign({}, s, { t: 0, c: 0 })); }); }
export function mmSetzeAlle(v) { marktMap = mmRein(v); saat(); }
export function mmVereinen(lokal, fremd) {
  const a = mmRein(lokal), b = mmRein(fremd), o = {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach(id => {
    const x = a[id], y = b[id];
    o[id] = !x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : (x.t || 0) > (y.t || 0) ? x : (y.del ? y : x);
  });
  return o;
}
saat();
const neuId = () => 'mm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const lebend = () => Object.values(marktMap).filter(x => x && !x.del);
const ast = k => lebend().filter(x => x.k === k).sort((p, q) => (p.o - q.o) || ((p.c || 0) - (q.c || 0)) || p.id.localeCompare(q.id));
const rang = x => ast(x.k).indexOf(x) + 1;
const e = s => H ? H.escH(s) : String(s);

// ── Papierkorb ────────────────────────────────────────────────────────────────
export function mmLabel(d) { return 'Market map · ' + ((d && d.e && d.e.ti) || 'Point'); }
export function mmZurueck(d) {
  const x = d && d.e; if (!x || !idOk(x.id)) return;
  const jetzt = Date.now(), o = ast(x.k).reduce((m, y) => Math.max(m, y.o || 0), 0) + 1;
  const r = eintragRein(Object.assign({}, x, { del: 0, o, t: jetzt })); if (r) marktMap[r.id] = r;
  if (H && H.curPage() === 'notiz') neu();
}

// ── Darstellung ───────────────────────────────────────────────────────────────
// 884 (Nutzer 2026-12-11: "mach what drives markets ... und headwinds and tailwinds") - Map fuer S&P 500/Nasdaq gedacht
const NAME = { drv: 'Tailwinds', wor: 'Headwinds', evt: 'Upcoming events' };
// Farben (Nutzer): Driving = Bias-bullish, Worries = Farbe der negativen Kerze (--cndl-dn). Ueber CSS-Variablen,
// damit die dunkle Vorlage mitdreht (dort ist --cndl-dn hell -> Text dunkel, --ng-wor-ink).
const FILL = { drv: 'var(--ng-drv)', wor: 'var(--ng-wor)' }, INK = { drv: 'var(--ng-drv-ink)', wor: 'var(--ng-wor-ink)' };
// 882: Breite GEMESSEN (Canvas, echte Schrift) statt geschaetzt - die Schaetzung machte die Pillen fuer lange Titel
// zu breit, der zentrierte Text sass dann unterschiedlich weit eingerueckt (Nutzer-Foto 2026-12-11: "ganz komische
// Einrueckungen"; gemessen: links 9-27 px Luft je nach Titel). Jetzt ueberall 12 px.
let _cv = null, _ff = '';
function textB(t, fs, fw) {
  try {
    _cv = _cv || document.createElement('canvas').getContext('2d');
    if (!_ff) { const m = document.getElementById('ngMap'); _ff = getComputedStyle(m || document.body).fontFamily; }
    _cv.font = `${fw} ${fs}px ${_ff}`; return _cv.measureText(String(t)).width;
  } catch (x) { return String(t).length * fs * 0.56; }
}
const tw = (t, fs = 12, fw = 600) => Math.ceil(textB(t, fs, fw)) + 24;

// Assets je Punkt: eigene Spalte rechts hinter den Balken (Nutzer 2026-12-11 aus 5 Varianten: "4 · Eigene Spalte").
// Schmal (senkrechter Baum): Anzahl als Kreis hinter dem Titel.
let _info = '', _ro = null, _lastW = 0;
function assetZahlSvg(x, y, n, k) {
  const a = n.a || []; if (!a.length) return '';
  return `<circle cx="${x + 15}" cy="${y}" r="10" style="fill:var(--card);stroke:${FILL[k]}" stroke-width="1.6"/><text x="${x + 15}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" style="fill:${FILL[k]}">${a.length}</text><title>${e(a.join(', '))}</title>`;
}
function pille(x, y, n) {
  const w = tw(n.ti, 12);
  return { w, svg: `<rect x="${x}" y="${y - 12}" width="${w}" height="24" rx="12" style="fill:${FILL[n.k]}"/><text x="${x + w / 2}" y="${y + 4.3}" text-anchor="middle" font-size="12" font-weight="600" style="fill:${INK[n.k]}">${e(n.ti)}</text>` };
}

// ── Baum (Ranking 3 = Gewichtsbalken) in gemessener Breite W ──
function baumSvg(W) {
  const AE = ['drv', 'wor'].filter(k => ast(k).length), rh = 27, gap = 14;
  if (!AE.length) return `<div class="ng-leer"><i>No points yet</i> · add a <b>driver</b> or a <b>worry</b> below</div>`;
  const alle = AE.flatMap(ast), maxP = Math.max(...alle.map(n => tw(n.ti, 12)));
  const colW = Math.max(0, ...alle.map(n => (n.a || []).length ? Math.ceil(textB(n.a.slice(0, 2).join(' · ') + (n.a.length > 2 ? ` +${n.a.length - 2}` : ''), 11, 700)) : 0));
  const col = colW ? colW + 14 : 0;
  const bw = 104, rw = 118;
  const ohneWurzel = bw + 36 + maxP + 10 + 60 + col;
  let g = '', y = 14; const reihen = {};
  if (W >= ohneWurzel) {
    const mitW = W >= ohneWurzel + rw + 28;
    const x1 = mitW ? rw + 28 : 0, x2 = x1 + bw + 36, barX = x2 + maxP + 10;
    const barMax = Math.max(60, Math.min(140, W - barX - col - 20));
    const inhalt = barX + barMax + col, dx = Math.max(0, Math.round((W - inhalt) / 2));
    AE.forEach(k => { const l = ast(k); reihen[k] = l.map((n, j) => ({ n, y: y + j * rh })); y += l.length * rh + gap; });
    const HH = y - gap + 14, rootY = HH / 2;
    AE.forEach(k => {
      const r = reihen[k], hy = (r[0].y + r[r.length - 1].y) / 2, anz = r.length;
      if (mitW) g += `<path d="M${rw} ${rootY} C ${rw + 16} ${rootY}, ${x1 - 16} ${hy}, ${x1} ${hy}" fill="none" style="stroke:${FILL[k]}" stroke-width="2.4"/>`;
      r.forEach(({ n, y }, j) => {
        g += `<path d="M${x1 + bw} ${hy} C ${x1 + bw + 20} ${hy}, ${x2 - 20} ${y}, ${x2} ${y}" fill="none" style="stroke:var(--t3)" stroke-width="1.2" opacity=".7"/>`;
        const p = pille(x2, y, n), len = Math.max(8, barMax * (anz - j) / anz);
        // 881: keine Platz-Zahl mehr hinter dem Balken (Nutzer: "stoert mich ... diese Zahlen 1, 2, 3") - der Balken zeigt den Rang
        let s = p.svg + `<rect x="${barX}" y="${y - 4}" width="${barMax}" height="8" rx="4" style="fill:var(--bg3)"/><rect x="${barX}" y="${y - 4}" width="${len}" height="8" rx="4" style="fill:${FILL[k]}"/>`;
        if ((n.a || []).length) { const zeig = n.a.slice(0, 2).join(' · '), mehr = n.a.length - 2; s += `<text x="${barX + barMax + 14}" y="${y + 4}" font-size="11" font-weight="700" style="fill:${FILL[k]}">${e(zeig)}${mehr > 0 ? ` +${mehr}` : ''}</text>`; }
        g += `<g class="ng-leaf" data-id="${n.id}" onclick="ngGeh('${n.id}')" role="button" tabindex="0" aria-label="${e(n.ti)}, place ${j + 1}">${s}</g>`;
      });
      g += `<rect x="${x1}" y="${hy - 15}" width="${bw}" height="30" rx="8" style="fill:${FILL[k]}"/><text x="${x1 + bw / 2}" y="${hy + 4.5}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:${INK[k]}">${NAME[k]}</text>`;
    });
    if (mitW) g += `<rect x="0" y="${rootY - 24}" width="${rw}" height="48" rx="12" style="fill:var(--ng-root)"/><text x="${rw / 2}" y="${rootY - 3}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:var(--ng-root-ink)">What drives</text><text x="${rw / 2}" y="${rootY + 13}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:var(--ng-root-ink)">markets</text>`;
    return `<svg class="ng-svg" width="${W}" height="${HH}" viewBox="0 0 ${W} ${HH}" role="img" aria-label="Market map"><g transform="translate(${dx} 0)">${g}</g></svg>`;
  }
  // Schmal: senkrecht, Platz als Zahl vorn, Assets als Zahl hinten
  AE.forEach(k => {
    const l = ast(k), bb = tw(NAME[k], 12.5, 800) + 8, y0 = y + 30;
    g += `<rect x="0" y="${y}" width="${bb}" height="30" rx="8" style="fill:${FILL[k]}"/><text x="${bb / 2}" y="${y + 19.5}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:${INK[k]}">${NAME[k]}</text>`;
    y += 38;
    l.forEach((n, j) => {
      const yy = y + j * rh + rh / 2; g += `<path d="M14 ${y0} L14 ${yy - 6} Q14 ${yy} 20 ${yy} L28 ${yy}" fill="none" style="stroke:var(--t3)" stroke-width="1.2" opacity=".7"/>`;
      const b = `<circle cx="38" cy="${yy}" r="10" style="fill:var(--bg2);stroke:${FILL[k]}" stroke-width="1.2"/><text x="38" y="${yy + 4}" text-anchor="middle" font-size="11" font-weight="800" style="fill:${FILL[k]}">${j + 1}</text>`;
      const p = pille(54, yy, n);
      g += `<g class="ng-leaf" data-id="${n.id}" onclick="ngGeh('${n.id}')" role="button" tabindex="0" aria-label="${e(n.ti)}, place ${j + 1}">${b + p.svg + assetZahlSvg(54 + p.w, yy, n, k)}</g>`;
    });
    y += l.length * rh + gap;
  });
  return `<svg class="ng-svg" width="${W}" height="${y}" viewBox="0 0 ${W} ${y}" role="img" aria-label="Market map">${g}</svg>`;
}

// ── Events rechts: eigenes Ranking (Platz-Kachel + Stufen-Meter) ──
function eventsHtml() {
  const l = ast('evt'), h = heute(), n = l.length;
  const zeile = (x, j) => {
    const stufen = Math.max(1, Math.ceil(5 * (n - j) / n)), alt = x.d && x.d < h;
    const dat = x.d ? H.fmtDayShort(x.d) : 'Add a date';
    // 882: Countdown wie bei den Indikatoren (countdownHtml, ab 7 Tagen hervorgehoben)
    const tg = x.d && !alt ? H.daysUntil(x.d) : null, cd = tg == null ? '' : `<span class="ir-next ng-ev-cd${tg <= 7 ? ' soon' : ''}">${H.countdownHtml(x.d)}</span>`;
    return `<button type="button" class="ng-ev${alt ? ' alt' : ''}" onclick="mmBearbeiten('${x.id}')" title="Edit">
      <span class="ng-ev-r">${j + 1}</span>
      <span class="ng-ev-x"><b>${e(x.ti)}</b><span class="ng-ev-d">${alt ? 'Past · ' : ''}${e(dat)}${(x.a || []).length ? ` · <em>${e(x.a.slice(0, 3).join(' · '))}</em>` : ''}</span></span>
      <span class="ng-ev-re"><span class="ng-ev-m" aria-label="Importance">${[0, 1, 2, 3, 4].map(i => `<i class="${i < stufen ? 'an' : ''}"></i>`).join('')}</span>${cd}</span>
    </button>`;
  };
  return `<div class="ng-evt">
    <div class="ng-evt-hd"><b>Upcoming events</b><span class="ng-gr-n">${n}</span><button type="button" class="btn ng-add" onclick="mmNeu('evt')">${H.icn('plus', 13)}<span>Event</span></button></div>
    <div class="ng-evt-l">${l.map(zeile).join('') || '<div class="ng-leer"><i>No events yet</i></div>'}</div>
  </div>`;
}
function chipsHtml(a) { return (a || []).length ? `<div class="ng-nc-as">${a.map(x => `<span class="ng-chip">${e(x)}</span>`).join('')}</div>` : ''; }
function kartenHtml() {
  return `<div class="ng-gruppen">${['drv', 'wor'].map(k => `<div class="ng-gruppe" style="--c:${FILL[k]}">
      <div class="ng-gr-hd"><span class="ng-gr-dot"></span><b>${NAME[k]}</b><span class="ng-gr-n">${ast(k).length}</span><button type="button" class="btn ng-add" onclick="mmNeu('${k}')">${H.icn('plus', 13)}<span>${k === 'drv' ? 'Driver' : 'Worry'}</span></button></div>
      <div class="ng-ncs">${ast(k).map((n, j) => `<div class="ng-nc" id="ngc-${n.id}" role="button" tabindex="0" onclick="mmBearbeiten('${n.id}')" title="Edit">
        <div class="ng-nc-t"><span class="ng-rang">${j + 1}</span><b>${e(n.ti)}</b><span class="ng-nc-ed">${H.icn('edit', 12)}</span></div>
        ${(n.l || []).length ? `<ul>${n.l.map(x => `<li>${e(x)}</li>`).join('')}</ul>` : '<div class="ng-leer"><i>No bullets yet</i></div>'}
        ${chipsHtml(n.a)}
      </div>`).join('') || '<div class="ng-leer"><i>Nothing here yet</i></div>'}</div>
    </div>`).join('')}</div>`;
}
export function ngHtml(info) {
  _info = info || _info;
  return `<div class="ab-tile ng-karte" id="ngBox">
    <div class="ab-tile-hd"><span class="ab-tile-t">Market map</span>${_info}</div>
    <div class="ng-oben"><div class="ng-map" id="ngMap"${_lastW ? ` data-w="${_lastW}"` : ''}>${_lastW ? baumSvg(_lastW) : ''}</div>${eventsHtml()}</div>
    ${kartenHtml()}
  </div>`;
}
export function ngZeichnen() {
  const m = document.getElementById('ngMap'); if (!m) return;
  const W = Math.floor(m.clientWidth); if (!W) return;
  // 882: der Baum steht schon im HTML (zuletzt gemessene Breite) - nur bei anderer Breite neu, sonst schrumpft die
  // Seite kurz und der Browser setzt die Scroll-Lage zurueck
  if (W !== _lastW || !m.firstElementChild) m.innerHTML = baumSvg(W);
  m.dataset.w = W; _lastW = W;
  if (!ngZeichnen._f && document.fonts && document.fonts.ready) { ngZeichnen._f = 1; document.fonts.ready.then(() => { _ff = ''; const x = document.getElementById('ngMap'); if (x) { x.innerHTML = baumSvg(Math.floor(x.clientWidth) || _lastW); } }).catch(() => { }); }
  if (typeof ResizeObserver === 'function' && m.dataset.ro !== '1') {
    m.dataset.ro = '1'; if (_ro) _ro.disconnect();
    _ro = new ResizeObserver(() => { const x = document.getElementById('ngMap'); if (x && Math.floor(x.clientWidth) !== +x.dataset.w) ngZeichnen(); });
    _ro.observe(m);
  }
}
function neu() {
  const alt = document.getElementById('ngBox'); if (!alt) return;
  const sc = scrollVorfahr(alt), top = sc ? sc.scrollTop : scrollY;
  const t = document.createElement('div'); t.innerHTML = ngHtml(_info); alt.replaceWith(t.firstElementChild); ngZeichnen();
  // Scroll-Lage bleibt (Nutzer 2026-12-11: "dann scrollt das auf einmal ganz nach oben ... immer an der gleichen Stelle bleiben")
  if (sc) { if (Math.abs(sc.scrollTop - top) > 1) sc.scrollTop = top; } else if (Math.abs(scrollY - top) > 1) scrollTo(scrollX, top);
}
// Tipp auf einen Titel der Map -> zur Karte scrollen + kurz hervorheben
function scrollVorfahr(el) { let p = el.parentElement; while (p && p !== document.body) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p; p = p.parentElement; } return null; }
function ngGeh(id) {
  const k = document.getElementById('ngc-' + id); if (!k) return;
  const s = scrollVorfahr(k), r = k.getBoundingClientRect();
  if (s) { const sr = s.getBoundingClientRect(); s.scrollTo({ top: s.scrollTop + r.top - sr.top - (sr.height - r.height) / 2, behavior: 'smooth' }); }
  else window.scrollTo({ top: scrollY + r.top - (innerHeight - r.height) / 2, behavior: 'smooth' });
  document.querySelectorAll('.ng-nc.ng-hl').forEach(x => x.classList.remove('ng-hl'));
  k.classList.add('ng-hl'); clearTimeout(k._hl); k._hl = setTimeout(() => k.classList.remove('ng-hl'), 1800);
}

// ── Fenster: Punkt / Event anlegen und bearbeiten ─────────────────────────────
// Layout "Bullet list" (Nutzer 2026-12-11 aus 5 Varianten: "Ok Layout 2"). Ein Bearbeitungsstand _E; die Nachfrage
// bei ungespeicherten Eingaben (mmZustand) liest nur ihn.
let _E = null;
const g = id => document.getElementById(id);
function anzahlIm(k) { return ast(k).filter(x => x.id !== _E.id).length + 1; }
function oeffnen(x, k) {
  _E = x ? { id: x.id, neu: false, k: x.k, ti: x.ti, l: (x.l || []).slice(), a: (x.a || []).slice(), d: x.d || '', p: rang(x) }
    : { id: neuId(), neu: true, k, ti: '', l: [], a: [], d: k === 'evt' ? heute() : '', p: ast(k).length + 1 };
  _E.k0 = _E.k; _kal = null;
  g('mmTitel').textContent = (x ? 'Edit ' : 'New ') + (_E.k === 'evt' ? 'event' : _E.k === 'drv' ? 'driver' : 'worry');
  g('mmDel').hidden = !x;
  zeichneFenster();
  H.openM('mMarkt'); H.guardArm('mMarkt');
  setTimeout(() => { try { g('mmTi').focus(); } catch (z) { } }, 60);
}
function mmNeu(k) { oeffnen(null, ARTEN.includes(k) ? k : 'wor'); }
function mmBearbeiten(id) { const x = marktMap[id]; if (x && !x.del) oeffnen(x, null); }
export function mmZustand() { return _E ? JSON.stringify([_E.k, _E.ti, _E.l, _E.a, _E.d, _E.p]) : ''; }

const segArt = () => `<span class="no-seg zp mm-art" role="group" aria-label="Type">${[['drv', 'Tailwind'], ['wor', 'Headwind'], ['evt', 'Event']].map(([v, t]) => `<button type="button" class="${_E.k === v ? 'on' : ''}" onclick="mmArt('${v}')">${t}</button>`).join('')}</span>`;
const fTi = cls => `<input class="m-inp ${cls || ''}" id="mmTi" maxlength="120" value="${e(_E.ti)}" placeholder="${_E.k === 'evt' ? 'e.g. FOMC rate decision' : 'e.g. Sticky inflation'}" oninput="mmF('ti',this.value)" onkeydown="if(event.key==='Enter')mmSpeichern()">`;
const fPlatz = () => `<select class="m-inp" id="mmPlatz" data-nativ onchange="mmPlatz(this.value)">${Array.from({ length: anzahlIm(_E.k) }, (_, i) => `<option value="${i + 1}"${i + 1 === _E.p ? ' selected' : ''}>${i + 1}${i === 0 ? ' · most important' : ''}</option>`).join('')}</select>`;
const fDatum = () => _E.k === 'evt' ? `<div><label class="dm-lbl" for="mmD">Date</label><input class="m-inp" id="mmD" type="date" value="${e(_E.d)}" oninput="mmF('d',this.value)"></div>` : '';
const fBulListe = () => `<div class="mm-bl">${_E.l.map((t, i) => `<div class="mm-bl-z"><span class="mm-bl-p"></span><input class="m-inp" value="${e(t)}" maxlength="200" oninput="mmBul(${i},this.value)" aria-label="Bullet ${i + 1}"><button type="button" class="mm-x" onclick="mmBulWeg(${i})" title="Remove bullet" aria-label="Remove bullet">×</button></div>`).join('')}<button type="button" class="btn mm-bl-neu" onclick="mmBulNeu()">${H.icn('plus', 13)}<span>Bullet</span></button></div>`;
const asOpt = () => '<option value="">Add an asset…</option>' + (H.syms() || []).map(s => s.id).filter(id => !_E.a.includes(id)).map(id => `<option value="${e(id)}">${e(id)}</option>`).join('');
const fAssets = () => `<div class="mm-as"><div class="mm-as-chips">${_E.a.map(x => `<button type="button" class="th-as on" onclick="mmAsWeg('${x}')" title="Remove ${e(x)}">${e(x)} ×</button>`).join('') || '<i class="th-leise">No asset linked</i>'}</div><select class="m-inp mm-as-sel" data-nativ onchange="mmAsDazu(this)" aria-label="Add an asset">${asOpt()}</select></div>`;
const L = (t, f) => `<label class="dm-lbl"${f ? ` for="${f}"` : ''}>${t}</label>`;
// 882: Event aus dem Kalender (Nutzer 2026-12-11: "einen Button, mit dem man den Kalender oeffnen kann. Dann soll man
// erst nach dem Asset filtern ... US-Dollar automatisch ausgewaehlt ... alle anderen Waehrungen ... Andere Assets kann
// man nicht auswaehlen, weil die ja eben mit den Waehrungen verknuepft sind"). Liste = getSymEventsAll(Waehrung) ab
// heute (dieselben Termine wie Kalender/Gameplan), Tipp uebernimmt Titel, Datum und Waehrung.
const KAL_CCY = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
let _kal = null;
const WT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function kalTermine(ccy) {
  const h = heute(), seen = new Set();
  let l = [];
  try { l = (H.getSymEventsAll(ccy) || []).filter(ev => ev && ev.date >= h && ev.name); } catch (x) { l = []; }
  return l.filter(ev => { const k = ev.date + '|' + ev.name; if (seen.has(k)) return false; seen.add(k); return true; });
}
function kalHtml() {
  // Standard nur High (sonst ~250 USD-Termine inkl. Bill-Auktionen), "All" zeigt alles
  const ccy = _kal.ccy, l = kalTermine(ccy).filter(ev => _kal.alle || H.evtImpact(ev, ccy) === 'high');
  const imp = `<span class="zp mm-kal-imp" role="group" aria-label="Impact">${[['', 'High'], ['1', 'All']].map(([v, t]) => `<button type="button" class="ind-hist-range-btn${!!v === !!_kal.alle ? ' on' : ''}" onclick="mmKalAlle(${v ? 1 : 0})">${t}</button>`).join('')}</span>`;
  const seg = `<span class="zp mm-kal-seg" role="group" aria-label="Currency">${KAL_CCY.map(c => `<button type="button" class="ind-hist-range-btn${c === ccy ? ' on' : ''}" onclick="mmKalCcy('${c}')">${c}</button>`).join('')}</span>`;
  const zeile = (ev, i) => {
    const d = new Date(ev.date + 'T00:00:00Z'), hi = H.evtImpact(ev, ccy) === 'high';
    const zeit = ev.time && /^\d/.test(ev.time) ? ev.time : '';
    return `<button type="button" class="gp-ke mm-kal-z" onclick="mmKalWahl(${i})"><span class="gp-kd"><b>${d.getUTCDate()}</b><i>${WT[d.getUTCDay()]}</i></span><span class="gp-kn">${e(ev.name)}<i>${e(H.fmtDayShort(ev.date))}${zeit ? ' · ' + e(zeit) : ''}${hi ? ' · <b class="mm-kal-hi">High</b>' : ''}</i></span><span class="gp-kc">${H.countdownHtml(ev.date)}</span></button>`;
  };
  _kal.l = l;
  return `<div class="mm-kal-kopf"><button type="button" class="btn mm-kal-zur" onclick="mmKalZu()">← Back</button><b>Pick from the calendar</b></div>
    ${L('Currency')}${seg}
    ${L('Impact')}${imp}
    ${L('Upcoming · ' + l.length)}<div class="mm-kal-l">${l.map(zeile).join('') || `<div class="ng-leer"><i>No ${_kal.alle ? '' : 'high-impact '}${ccy} events in the calendar window</i></div>`}</div>`;
}
function mmKal() { if (!_E) return; _kal = { ccy: 'USD' }; zeichneFenster(); }
function mmKalCcy(c) { if (_kal && KAL_CCY.includes(c)) { _kal.ccy = c; zeichneFenster(); } }
function mmKalAlle(v) { if (_kal) { _kal.alle = !!+v; zeichneFenster(); } }
function mmKalZu() { _kal = null; zeichneFenster(); }
function mmKalWahl(i) {
  const ev = _kal && _kal.l && _kal.l[i]; if (!ev || !_E) return;
  _E.ti = String(ev.name).slice(0, 120); _E.d = ev.date; _E.k = 'evt';
  if (!_E.a.includes(_kal.ccy)) _E.a = [_kal.ccy, ..._E.a].slice(0, 12);
  _kal = null; zeichneFenster();
}
function koerper() {
  if (_kal) return kalHtml();
  return `${_E.k === 'evt' ? `<button type="button" class="btn mm-kal-btn" onclick="mmKal()">${H.icn('calendar', 14)}<span>From calendar</span></button>` : ''}${L('Title', 'mmTi')}${fTi()}<div class="mm-2"><div>${L('Type')}${segArt()}</div><div>${L('Place', 'mmPlatz')}${fPlatz()}</div>${fDatum()}</div>${L('Bullets')}${fBulListe()}${L('Linked assets')}${fAssets()}`;
}
function zeichneFenster() { const b = g('mmBody'); if (b) b.innerHTML = koerper(); }
function mmF(f, v) {
  if (!_E) return;
  if (f === 'ti') _E.ti = String(v || '').slice(0, 120);
  else if (f === 'd') _E.d = datOk(v);
}
function mmArt(k) { if (!_E || !ARTEN.includes(k)) return; _E.k = k; _E.p = k === _E.k0 && !_E.neu ? Math.min(_E.p, anzahlIm(k)) : anzahlIm(k); if (k === 'evt' && !_E.d) _E.d = heute(); g('mmTitel').textContent = (_E.neu ? 'New ' : 'Edit ') + (k === 'evt' ? 'event' : k === 'drv' ? 'driver' : 'worry'); zeichneFenster(); }
function mmPlatz(p) { if (!_E) return; _E.p = Math.max(1, Math.min(anzahlIm(_E.k), +p || 1)); zeichneFenster(); }
function mmBul(i, v) { if (_E && _E.l[i] != null) _E.l[i] = String(v || '').slice(0, 200); }
function mmBulNeu() { if (!_E || _E.l.length >= 12) return; _E.l.push(''); zeichneFenster(); const z = document.querySelectorAll('.mm-bl-z input'); if (z.length) z[z.length - 1].focus(); }
function mmBulWeg(i) { if (!_E) return; _E.l.splice(i, 1); zeichneFenster(); }
function mmAsDazu(sel) { const v = sel.value; if (v && !_E.a.includes(v) && _E.a.length < 12) _E.a.push(v); zeichneFenster(); }
function mmAsWeg(a) { _E.a = _E.a.filter(x => x !== a); zeichneFenster(); }
function mmSpeichern() {
  if (!_E) return;
  const ti = String(_E.ti || '').trim(); if (!ti) { alert('Please enter a title.'); return; }
  try {
    H.pushU();
    const jetzt = Date.now(), alt = marktMap[_E.id] && !marktMap[_E.id].del ? marktMap[_E.id] : null;
    const r = eintragRein({ id: _E.id, k: _E.k, ti, l: _E.l.map(x => String(x || '').trim()).filter(Boolean), a: _E.a, d: _E.d, o: 0, c: alt ? alt.c : jetzt, t: jetzt });
    // Platz: in die Reihe des Astes einsortieren, geaenderte Plaetze neu stempeln (sonst gewinnt beim Abgleich der alte)
    const reihe = ast(r.k).filter(x => x.id !== r.id); reihe.splice(Math.max(0, Math.min(reihe.length, _E.p - 1)), 0, r);
    reihe.forEach((x, i) => { if (x.id === r.id) { r.o = i + 1; marktMap[r.id] = r; } else if (x.o !== i + 1) marktMap[x.id] = Object.assign({}, x, { o: i + 1, t: jetzt }); });
    H.save();
  } catch (x) { alert('The point could not be saved: ' + (x && x.message || x)); return; }
  fokusWeg(); H.guardArm('mMarkt'); H.closeM('mMarkt'); _E = null; _kal = null; neu();
}
function fokusWeg() { try { const a = document.activeElement; if (a && a.blur && a.closest && a.closest('#mMarkt')) a.blur(); } catch (x) { } }
function mmLoeschen() {
  const x = _E && marktMap[_E.id]; if (!x || x.del) return;
  if (!confirm(`Delete "${x.ti}"? It goes to the Trash.`)) return;
  try {
    H.pushU();
    const jetzt = Date.now();
    H.trashAblegen('mmap', { e: Object.assign({}, x) });
    marktMap[x.id] = { id: x.id, del: jetzt, t: jetzt };
    H.save();
  } catch (z) { alert('The point could not be deleted: ' + (z && z.message || z)); return; }
  fokusWeg(); H.guardArm('mMarkt'); H.closeM('mMarkt'); _E = null; _kal = null; neu();
}

export const MM_WINDOW = { mmSpeichern };
// Alte Notes-Themenkarte EINMALIG in die Market map uebernehmen (Nutzer 2026-12-11: "die 3 bestehenden Karten ...
// schnell einmalig einfuegen in Worries oder in das andere"). Haengt hinten an den Ast an; gibt die neue Id zurueck.
export function mmAusThema(k, x) {
  if (!['drv', 'wor'].includes(k) || !x) return null;
  const jetzt = Date.now(), id = neuId(), o = ast(k).reduce((m, y) => Math.max(m, y.o || 0), 0) + 1;
  const r = eintragRein({ id, k, ti: x.ti, l: x.l, a: x.a, o, c: jetzt, t: jetzt });
  if (r) marktMap[id] = r;
  return r ? id : null;
}
export function mmNeuZeichnen() { neu(); }
export { ngGeh, scrollVorfahr as ngScrollBox };
Object.assign(window, { ngGeh, mmKal, mmKalAlle, mmKalCcy, mmKalZu, mmKalWahl, mmNeu, mmBearbeiten, mmF, mmArt, mmPlatz, mmBul, mmBulNeu, mmBulWeg, mmAsDazu, mmAsWeg, mmSpeichern, mmLoeschen });
