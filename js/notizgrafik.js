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
//
// DATEN (Regel 1, docs/state-sync.md): marktMap = {id:{id,k,ti,l[],a[],d,o,c,t,del?}} im snap().
//   k = 'drv' (Driving) | 'wor' (Worries) | 'evt' (Upcoming event), ti = Titel, l = Stichpunkte, a = Assets,
//   d = Termin (nur evt), o = Platz im Ast (1 = wichtigstes), c = angelegt, t = letzte Aenderung.
// Abgleich JE EINTRAG nach neuerem t (gleich alt -> Loeschen gewinnt). Geloeschtes bleibt als Marker {del},
// sonst kaeme es vom anderen Geraet zurueck. Papierkorb-Art 'mmap'.
// Startinhalt (Nutzer: "Platzhalter ... einfach da"): feste Ids 'mm-*' mit t:0 -> jede echte Aenderung gewinnt,
// zwei Geraete legen ihn nicht doppelt an, ein geloeschter kommt nicht zurueck (Marker). Ohne erfundene Zahlen.
// Nur Sitzung: Asset-Darstellung 1-5, Fenster-Layout 1-5 (Wahl des Nutzers steht noch aus).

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
const NAME = { drv: 'Driving', wor: 'Worries', evt: 'Upcoming events' };
// Farben (Nutzer): Driving = Bias-bullish, Worries = Farbe der negativen Kerze (--cndl-dn). Ueber CSS-Variablen,
// damit die dunkle Vorlage mitdreht (dort ist --cndl-dn hell -> Text dunkel, --ng-wor-ink).
const FILL = { drv: 'var(--ng-drv)', wor: 'var(--ng-wor)' }, INK = { drv: 'var(--ng-drv-ink)', wor: 'var(--ng-wor-ink)' };
const tw = (t, fs = 12) => t.length * fs * 0.56 + 22;
const cw = t => t.length * 6.9 + 12;   // Asset-Chip 11px/700

// Asset-Darstellung 1-5 (Nutzer: "Assets hinzufuegen hinter den Punkt daneben ... 5 Varianten")
const ASSET_ARTEN = [
  { n: 'Chips', s: '<b>Chips</b> right after the title' },
  { n: 'Count', s: '<b>Count badge</b> after the title, the assets on the card' },
  { n: 'Text', s: '<b>Quiet text</b> after the title' },
  { n: 'Column', s: '<b>Own column</b> on the right, after the bars' },
  { n: 'Capsule', s: '<b>One capsule</b> attached to the title' },
];
let _aArt = 0, _lay = 0, _info = '', _ro = null;

function assetBreite(n, art) {
  const a = n.a || []; if (!a.length) return 0;
  const zeig = a.slice(0, 2), mehr = a.length - zeig.length;
  if (art === 0) return zeig.reduce((s, x) => s + cw(x) + 4, 0) + (mehr ? 26 : 0) + 6;
  if (art === 1) return 30;
  if (art === 2) return (zeig.join(' · ') + (mehr ? ` +${mehr}` : '')).length * 6.2 + 10;
  if (art === 4) return zeig.reduce((s, x) => s + cw(x) - 4, 0) + (mehr ? 24 : 0) + 4;
  return 0;
}
function assetSvg(x, y, n, art, k) {
  const a = n.a || []; if (!a.length) return '';
  const zeig = a.slice(0, 2), mehr = a.length - zeig.length; let s = '';
  if (art === 0) { let xx = x + 6; zeig.forEach(t => { const w = cw(t); s += `<rect x="${xx}" y="${y - 9}" width="${w}" height="18" rx="9" style="fill:var(--bg2);stroke:var(--bd)"/><text x="${xx + w / 2}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" style="fill:var(--t1)">${e(t)}</text>`; xx += w + 4; }); if (mehr) s += `<text x="${xx + 2}" y="${y + 4}" font-size="11" font-weight="700" style="fill:var(--t3)">+${mehr}</text>`; }
  else if (art === 1) s = `<circle cx="${x + 15}" cy="${y}" r="10" style="fill:var(--card);stroke:${FILL[k]}" stroke-width="1.6"/><text x="${x + 15}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" style="fill:${FILL[k]}">${a.length}</text><title>${e(a.join(', '))}</title>`;
  else if (art === 2) s = `<text x="${x + 8}" y="${y + 4}" font-size="11" font-weight="600" style="fill:var(--t2)">${e(zeig.join(' · '))}${mehr ? ` +${mehr}` : ''}</text>`;
  else if (art === 4) { let xx = x - 10; const w0 = zeig.reduce((q, t) => q + cw(t) - 4, 0) + (mehr ? 24 : 0) + 14; s += `<rect x="${xx}" y="${y - 10}" width="${w0}" height="20" rx="10" style="fill:var(--card);stroke:${FILL[k]}" stroke-width="1.3"/>`; xx += 12;
    zeig.forEach((t, i) => { const w = cw(t) - 4; if (i) s += `<line x1="${xx - 2}" y1="${y - 6}" x2="${xx - 2}" y2="${y + 6}" style="stroke:var(--bd)"/>`; s += `<text x="${xx + w / 2 - 2}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" style="fill:${FILL[k]}">${e(t)}</text>`; xx += w; });
    if (mehr) s += `<text x="${xx + 2}" y="${y + 4}" font-size="11" font-weight="700" style="fill:var(--t3)">+${mehr}</text>`; }
  return s;
}
function pille(x, y, n) {
  const w = tw(n.ti, 12);
  return { w, svg: `<rect x="${x}" y="${y - 12}" width="${w}" height="24" rx="12" style="fill:${FILL[n.k]}"/><text x="${x + w / 2}" y="${y + 4.3}" text-anchor="middle" font-size="12" font-weight="600" style="fill:${INK[n.k]}">${e(n.ti)}</text>` };
}

// ── Baum (Ranking 3 = Gewichtsbalken) in gemessener Breite W ──
function baumSvg(W) {
  const AE = ['drv', 'wor'].filter(k => ast(k).length), rh = 27, gap = 14, art = _aArt;
  if (!AE.length) return `<div class="ng-leer"><i>No points yet</i> · add a <b>driver</b> or a <b>worry</b> below</div>`;
  const alle = AE.flatMap(ast), maxP = Math.max(...alle.map(n => tw(n.ti, 12)));
  const slot = art === 3 ? 0 : Math.max(0, ...alle.map(n => assetBreite(n, art)));
  const colW = art === 3 ? Math.max(0, ...alle.map(n => (n.a || []).slice(0, 2).join(' · ').length * 6.6 + ((n.a || []).length > 2 ? 24 : 0))) + 12 : 0;
  const bw = 104, rw = 118;
  const ohneWurzel = bw + 36 + maxP + slot + 10 + 60 + 22 + colW;
  let g = '', y = 14; const reihen = {};
  if (W >= ohneWurzel) {
    const mitW = W >= ohneWurzel + rw + 28;
    const x1 = mitW ? rw + 28 : 0, x2 = x1 + bw + 36, barX = x2 + maxP + slot + 10;
    const barMax = Math.max(60, Math.min(140, W - barX - 22 - colW - 20));
    const inhalt = barX + barMax + 22 + colW, dx = Math.max(0, Math.round((W - inhalt) / 2));
    AE.forEach(k => { const l = ast(k); reihen[k] = l.map((n, j) => ({ n, y: y + j * rh })); y += l.length * rh + gap; });
    const HH = y - gap + 14, rootY = HH / 2;
    AE.forEach(k => {
      const r = reihen[k], hy = (r[0].y + r[r.length - 1].y) / 2, anz = r.length;
      if (mitW) g += `<path d="M${rw} ${rootY} C ${rw + 16} ${rootY}, ${x1 - 16} ${hy}, ${x1} ${hy}" fill="none" style="stroke:${FILL[k]}" stroke-width="2.4"/>`;
      r.forEach(({ n, y }, j) => {
        g += `<path d="M${x1 + bw} ${hy} C ${x1 + bw + 20} ${hy}, ${x2 - 20} ${y}, ${x2} ${y}" fill="none" style="stroke:var(--t3)" stroke-width="1.2" opacity=".7"/>`;
        const p = pille(x2, y, n), len = Math.max(8, barMax * (anz - j) / anz);
        let s = p.svg + assetSvg(x2 + p.w, y, n, art, k);
        s += `<rect x="${barX}" y="${y - 4}" width="${barMax}" height="8" rx="4" style="fill:var(--bg3)"/><rect x="${barX}" y="${y - 4}" width="${len}" height="8" rx="4" style="fill:${FILL[k]}"/><text x="${barX + barMax + 8}" y="${y + 4}" font-size="11" font-weight="700" style="fill:var(--t2)">${j + 1}</text>`;
        if (art === 3 && (n.a || []).length) { const zeig = n.a.slice(0, 2).join(' · '), mehr = n.a.length - 2; s += `<text x="${barX + barMax + 30}" y="${y + 4}" font-size="11" font-weight="700" style="fill:${FILL[k]}">${e(zeig)}${mehr > 0 ? ` +${mehr}` : ''}</text>`; }
        g += `<g class="ng-leaf" data-id="${n.id}" onclick="ngGeh('${n.id}')" role="button" tabindex="0" aria-label="${e(n.ti)}, place ${j + 1}">${s}</g>`;
      });
      g += `<rect x="${x1}" y="${hy - 15}" width="${bw}" height="30" rx="8" style="fill:${FILL[k]}"/><text x="${x1 + bw / 2}" y="${hy + 4.5}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:${INK[k]}">${NAME[k]}</text>`;
    });
    if (mitW) g += `<rect x="0" y="${rootY - 24}" width="${rw}" height="48" rx="12" style="fill:var(--t0)"/><text x="${rw / 2}" y="${rootY - 3}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:var(--card)">What moves</text><text x="${rw / 2}" y="${rootY + 13}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:var(--card)">markets now</text>`;
    return `<svg class="ng-svg" width="${W}" height="${HH}" viewBox="0 0 ${W} ${HH}" role="img" aria-label="Market map"><g transform="translate(${dx} 0)">${g}</g></svg>`;
  }
  // Schmal: senkrecht, Platz als Zahl vorn, Assets als Zahl hinten
  AE.forEach(k => {
    const l = ast(k), bb = tw(NAME[k], 12.5) + 8, y0 = y + 30;
    g += `<rect x="0" y="${y}" width="${bb}" height="30" rx="8" style="fill:${FILL[k]}"/><text x="${bb / 2}" y="${y + 19.5}" text-anchor="middle" font-size="12.5" font-weight="800" style="fill:${INK[k]}">${NAME[k]}</text>`;
    y += 38;
    l.forEach((n, j) => {
      const yy = y + j * rh + rh / 2; g += `<path d="M14 ${y0} L14 ${yy - 6} Q14 ${yy} 20 ${yy} L28 ${yy}" fill="none" style="stroke:var(--t3)" stroke-width="1.2" opacity=".7"/>`;
      const b = `<circle cx="38" cy="${yy}" r="10" style="fill:var(--bg2);stroke:${FILL[k]}" stroke-width="1.2"/><text x="38" y="${yy + 4}" text-anchor="middle" font-size="11" font-weight="800" style="fill:${FILL[k]}">${j + 1}</text>`;
      const p = pille(54, yy, n);
      g += `<g class="ng-leaf" data-id="${n.id}" onclick="ngGeh('${n.id}')" role="button" tabindex="0" aria-label="${e(n.ti)}, place ${j + 1}">${b + p.svg + assetSvg(54 + p.w, yy, n, 1, k)}</g>`;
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
    const dat = x.d ? (x.d === h ? 'Today' : H.fmtDayShort(x.d)) : 'Add a date';
    return `<button type="button" class="ng-ev${alt ? ' alt' : ''}" onclick="mmBearbeiten('${x.id}')" title="Edit">
      <span class="ng-ev-r">${j + 1}</span>
      <span class="ng-ev-x"><b>${e(x.ti)}</b><span class="ng-ev-d">${alt ? 'Past · ' : ''}${e(dat)}${(x.a || []).length ? ` · <em>${e(x.a.slice(0, 3).join(' · '))}</em>` : ''}</span></span>
      <span class="ng-ev-m" aria-label="Importance">${[0, 1, 2, 3, 4].map(i => `<i class="${i < stufen ? 'an' : ''}"></i>`).join('')}</span>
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
  const seg = ASSET_ARTEN.map((x, i) => `<button type="button" class="ind-hist-range-btn${i === _aArt ? ' on' : ''}" onclick="ngAssets(${i})" title="${x.n}">${i + 1}</button>`).join('');
  return `<div class="ab-tile ng-karte" id="ngBox">
    <div class="ab-tile-hd"><span class="ab-tile-t">Market map</span>${_info}</div>
    <div class="ng-leiste"><span class="ng-gw"><span class="ng-gl">Assets</span><span class="zp ng-seg" role="group" aria-label="Asset view">${seg}</span></span><span class="ng-sub">${ASSET_ARTEN[_aArt].s} · <b>tap a title</b> → its card</span></div>
    <div class="ng-oben"><div class="ng-map" id="ngMap"></div>${eventsHtml()}</div>
    ${kartenHtml()}
  </div>`;
}
export function ngZeichnen() {
  const m = document.getElementById('ngMap'); if (!m) return;
  const W = Math.floor(m.clientWidth); if (!W) return;
  m.innerHTML = baumSvg(W); m.dataset.w = W;
  if (typeof ResizeObserver === 'function' && m.dataset.ro !== '1') {
    m.dataset.ro = '1'; if (_ro) _ro.disconnect();
    _ro = new ResizeObserver(() => { const x = document.getElementById('ngMap'); if (x && Math.floor(x.clientWidth) !== +x.dataset.w) ngZeichnen(); });
    _ro.observe(m);
  }
}
function neu() {
  const alt = document.getElementById('ngBox'); if (!alt) return;
  const t = document.createElement('div'); t.innerHTML = ngHtml(_info); alt.replaceWith(t.firstElementChild); ngZeichnen();
}
function ngAssets(i) { _aArt = Math.max(0, Math.min(ASSET_ARTEN.length - 1, +i || 0)); neu(); }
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

// ── Fenster: Punkt / Event anlegen und bearbeiten (Layout 1-5) ─────────────────
// Ein Bearbeitungsstand _E; jedes Layout liest/schreibt nur ihn -> Layout-Wechsel verliert nichts, und die
// Nachfrage bei ungespeicherten Eingaben (mmZustand) haengt nicht am Layout.
const LAYOUTS = ['Form', 'Bullet list', 'Live preview', 'Rank ladder', 'Compact'];
let _E = null;
const g = id => document.getElementById(id);
function anzahlIm(k) { return ast(k).filter(x => x.id !== _E.id).length + 1; }
function oeffnen(x, k) {
  _E = x ? { id: x.id, neu: false, k: x.k, ti: x.ti, l: (x.l || []).slice(), a: (x.a || []).slice(), d: x.d || '', p: rang(x) }
    : { id: neuId(), neu: true, k, ti: '', l: [], a: [], d: k === 'evt' ? heute() : '', p: ast(k).length + 1 };
  _E.k0 = _E.k;
  g('mmTitel').textContent = (x ? 'Edit ' : 'New ') + (_E.k === 'evt' ? 'event' : _E.k === 'drv' ? 'driver' : 'worry');
  g('mmDel').hidden = !x;
  zeichneFenster();
  H.openM('mMarkt'); H.guardArm('mMarkt');
  setTimeout(() => { try { g('mmTi').focus(); } catch (z) { } }, 60);
}
function mmNeu(k) { oeffnen(null, ARTEN.includes(k) ? k : 'wor'); }
function mmBearbeiten(id) { const x = marktMap[id]; if (x && !x.del) oeffnen(x, null); }
export function mmZustand() { return _E ? JSON.stringify([_E.k, _E.ti, _E.l, _E.a, _E.d, _E.p]) : ''; }

const segArt = () => `<span class="no-seg zp mm-art" role="group" aria-label="Type">${[['drv', 'Driving'], ['wor', 'Worries'], ['evt', 'Event']].map(([v, t]) => `<button type="button" class="${_E.k === v ? 'on' : ''}" onclick="mmArt('${v}')">${t}</button>`).join('')}</span>`;
const fTi = cls => `<input class="m-inp ${cls || ''}" id="mmTi" maxlength="120" value="${e(_E.ti)}" placeholder="${_E.k === 'evt' ? 'e.g. FOMC rate decision' : 'e.g. Sticky inflation'}" oninput="mmF('ti',this.value)" onkeydown="if(event.key==='Enter')mmSpeichern()">`;
const fPlatz = () => `<select class="m-inp" id="mmPlatz" data-nativ onchange="mmPlatz(this.value)">${Array.from({ length: anzahlIm(_E.k) }, (_, i) => `<option value="${i + 1}"${i + 1 === _E.p ? ' selected' : ''}>${i + 1}${i === 0 ? ' · most important' : ''}</option>`).join('')}</select>`;
const fDatum = () => _E.k === 'evt' ? `<div><label class="dm-lbl" for="mmD">Date</label><input class="m-inp" id="mmD" type="date" value="${e(_E.d)}" oninput="mmF('d',this.value)"></div>` : '';
const fBulTa = rows => `<textarea class="m-inp mm-ta" id="mmL" rows="${rows || 4}" maxlength="2400" placeholder="One bullet per line" oninput="mmF('lt',this.value)">${e(_E.l.join('\n'))}</textarea>`;
const fBulListe = () => `<div class="mm-bl">${_E.l.map((t, i) => `<div class="mm-bl-z"><span class="mm-bl-p"></span><input class="m-inp" value="${e(t)}" maxlength="200" oninput="mmBul(${i},this.value)" aria-label="Bullet ${i + 1}"><button type="button" class="mm-x" onclick="mmBulWeg(${i})" title="Remove bullet" aria-label="Remove bullet">×</button></div>`).join('')}<button type="button" class="btn mm-bl-neu" onclick="mmBulNeu()">${H.icn('plus', 13)}<span>Bullet</span></button></div>`;
const asOpt = () => '<option value="">Add an asset…</option>' + (H.syms() || []).map(s => s.id).filter(id => !_E.a.includes(id)).map(id => `<option value="${e(id)}">${e(id)}</option>`).join('');
const fAssets = () => `<div class="mm-as"><div class="mm-as-chips">${_E.a.map(x => `<button type="button" class="th-as on" onclick="mmAsWeg('${x}')" title="Remove ${e(x)}">${e(x)} ×</button>`).join('') || '<i class="th-leise">No asset linked</i>'}</div><select class="m-inp mm-as-sel" data-nativ onchange="mmAsDazu(this)" aria-label="Add an asset">${asOpt()}</select></div>`;
const fAssetsRaster = () => `<div class="mm-as-raster">${(H.syms() || []).map(s => s.id).map(id => `<button type="button" class="th-as${_E.a.includes(id) ? ' on' : ''}" onclick="mmAsTog('${id}')">${e(id)}</button>`).join('')}</div>`;
function vorschau() {
  const k = _E.k === 'evt' ? 'drv' : _E.k;
  return `<div class="ng-nc mm-prev" style="--c:${FILL[k]}"><div class="ng-nc-t"><span class="ng-rang">${_E.p}</span><b>${e(_E.ti || 'Title')}</b></div>${_E.l.length ? `<ul>${_E.l.map(x => `<li>${e(x)}</li>`).join('')}</ul>` : '<div class="ng-leer"><i>No bullets yet</i></div>'}${chipsHtml(_E.a)}</div>`;
}
function leiter() {
  const l = ast(_E.k).filter(x => x.id !== _E.id).map(x => x.ti); l.splice(_E.p - 1, 0, null);
  return `<div class="mm-leiter">${l.map((t, i) => t === null ? `<div class="mm-lt on"><span class="ng-rang">${i + 1}</span><b>${e(_E.ti || 'This point')}</b><button type="button" class="mm-pf" onclick="mmPlatz(${i})" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button><button type="button" class="mm-pf" onclick="mmPlatz(${i + 2})" ${i === l.length - 1 ? 'disabled' : ''} aria-label="Move down">▼</button></div>` : `<div class="mm-lt"><span class="ng-rang">${i + 1}</span><span>${e(t)}</span></div>`).join('')}</div>`;
}
const L = (t, f) => `<label class="dm-lbl"${f ? ` for="${f}"` : ''}>${t}</label>`;
function koerper() {
  const lay = _lay;
  if (lay === 0) return `${L('Type')}${segArt()}${L('Title', 'mmTi')}${fTi()}<div class="mm-2"><div>${L('Place', 'mmPlatz')}${fPlatz()}</div>${fDatum()}</div>${L('Bullets', 'mmL')}${fBulTa(4)}${L('Linked assets')}${fAssets()}`;
  if (lay === 1) return `${L('Title', 'mmTi')}${fTi()}<div class="mm-2"><div>${L('Type')}${segArt()}</div><div>${L('Place', 'mmPlatz')}${fPlatz()}</div>${fDatum()}</div>${L('Bullets')}${fBulListe()}${L('Linked assets')}${fAssets()}`;
  if (lay === 2) return `<div class="mm-split"><div>${L('Type')}${segArt()}${L('Title', 'mmTi')}${fTi()}<div class="mm-2"><div>${L('Place', 'mmPlatz')}${fPlatz()}</div>${fDatum()}</div>${L('Bullets', 'mmL')}${fBulTa(4)}${L('Linked assets')}${fAssets()}</div><div class="mm-prev-w">${L('Preview')}<div id="mmPrev">${vorschau()}</div></div></div>`;
  if (lay === 3) return `${fTi('mm-ti-gross')}${segArt()}${L('Rank in ' + NAME[_E.k])}${leiter()}${_E.k === 'evt' ? fDatum() : ''}${L('Bullets')}${fBulListe()}${L('Linked assets')}${fAssets()}`;
  return `<div class="mm-kopf">${fTi()}${segArt()}</div><div class="mm-2"><div>${L('Place')}<span class="mm-step"><button type="button" class="btn" onclick="mmPlatz(${_E.p - 1})" ${_E.p <= 1 ? 'disabled' : ''} aria-label="More important">−</button><b>${_E.p}</b><span>of ${anzahlIm(_E.k)}</span><button type="button" class="btn" onclick="mmPlatz(${_E.p + 1})" ${_E.p >= anzahlIm(_E.k) ? 'disabled' : ''} aria-label="Less important">+</button></span></div>${fDatum()}</div>${L('Bullets', 'mmL')}${fBulTa(3)}${L('Assets · tap to link')}${fAssetsRaster()}`;
}
function zeichneFenster() {
  const s = g('mmLay'); if (s) s.innerHTML = LAYOUTS.map((t, i) => `<button type="button" class="ind-hist-range-btn${i === _lay ? ' on' : ''}" onclick="mmLayout(${i})" title="${t}">${i + 1}</button>`).join('');
  const n = g('mmLayName'); if (n) n.textContent = LAYOUTS[_lay];
  const b = g('mmBody'); if (b) b.innerHTML = koerper();
}
function mmLayout(i) { _lay = Math.max(0, Math.min(4, +i || 0)); zeichneFenster(); }
function mmF(f, v) {
  if (!_E) return;
  if (f === 'lt') _E.l = String(v || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 12);
  else if (f === 'ti') _E.ti = String(v || '').slice(0, 120);
  else if (f === 'd') _E.d = datOk(v);
  const p = g('mmPrev'); if (p) p.innerHTML = vorschau();
}
function mmArt(k) { if (!_E || !ARTEN.includes(k)) return; _E.k = k; _E.p = k === _E.k0 && !_E.neu ? Math.min(_E.p, anzahlIm(k)) : anzahlIm(k); if (k === 'evt' && !_E.d) _E.d = heute(); g('mmTitel').textContent = (_E.neu ? 'New ' : 'Edit ') + (k === 'evt' ? 'event' : k === 'drv' ? 'driver' : 'worry'); zeichneFenster(); }
function mmPlatz(p) { if (!_E) return; _E.p = Math.max(1, Math.min(anzahlIm(_E.k), +p || 1)); zeichneFenster(); }
function mmBul(i, v) { if (_E && _E.l[i] != null) { _E.l[i] = String(v || '').slice(0, 200); mmF(); } }
function mmBulNeu() { if (!_E || _E.l.length >= 12) return; _E.l.push(''); zeichneFenster(); const z = document.querySelectorAll('.mm-bl-z input'); if (z.length) z[z.length - 1].focus(); }
function mmBulWeg(i) { if (!_E) return; _E.l.splice(i, 1); zeichneFenster(); }
function mmAsDazu(sel) { const v = sel.value; if (v && !_E.a.includes(v) && _E.a.length < 12) _E.a.push(v); zeichneFenster(); }
function mmAsWeg(a) { _E.a = _E.a.filter(x => x !== a); zeichneFenster(); }
function mmAsTog(a) { if (_E.a.includes(a)) _E.a = _E.a.filter(x => x !== a); else if (_E.a.length < 12) _E.a.push(a); zeichneFenster(); }
function mmSpeichern() {
  if (!_E) return;
  const ti = String(_E.ti || '').trim(); if (!ti) { alert('Please enter a title.'); return; }
  try {
    H.pushU();
    const jetzt = Date.now(), alt = marktMap[_E.id] && !marktMap[_E.id].del ? marktMap[_E.id] : null;
    const r = eintragRein({ id: _E.id, k: _E.k, ti, l: _E.l, a: _E.a, d: _E.d, o: 0, c: alt ? alt.c : jetzt, t: jetzt });
    // Platz: in die Reihe des Astes einsortieren, geaenderte Plaetze neu stempeln (sonst gewinnt beim Abgleich der alte)
    const reihe = ast(r.k).filter(x => x.id !== r.id); reihe.splice(Math.max(0, Math.min(reihe.length, _E.p - 1)), 0, r);
    reihe.forEach((x, i) => { if (x.id === r.id) { r.o = i + 1; marktMap[r.id] = r; } else if (x.o !== i + 1) marktMap[x.id] = Object.assign({}, x, { o: i + 1, t: jetzt }); });
    H.save();
  } catch (x) { alert('The point could not be saved: ' + (x && x.message || x)); return; }
  H.guardArm('mMarkt'); H.closeM('mMarkt'); _E = null; neu();
}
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
  H.guardArm('mMarkt'); H.closeM('mMarkt'); _E = null; neu();
}

export const MM_WINDOW = { mmSpeichern };
Object.assign(window, { ngAssets, ngGeh, mmNeu, mmBearbeiten, mmLayout, mmF, mmArt, mmPlatz, mmBul, mmBulNeu, mmBulWeg, mmAsDazu, mmAsWeg, mmAsTog, mmSpeichern, mmLoeschen });
