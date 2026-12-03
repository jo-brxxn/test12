'use strict';
// ══ NOTES: TAEGLICHES NACHRICHTEN-LOG ALS MINDMAP (Nutzer 2026-12-03, VERSION-CHECK-851) ══════════════
// Nutzer: "eine neue Kategorie ... die Notes heisst. Der Sinn ... Nachrichten, die man taeglich liest, dort
// festzuhalten, dass man einen Ueberblick hat. Zum Beispiel ... Cyberattacken, wie das Bitcoin, aber auch
// Banken ... einen Effekt drauf haben kann ... ein Oberthema ... ganz viele Unterthemen ... so eine Art
// Mindmap ... eine Ueberschrift und auch eine Beschreibung, sowie ein Bias ... Geraet uebertragen und alles
// gespeichert ... 5 Designs ... umschaltbaren Knoepfen, also 1 bis 5".
//
// DATEN (Regel 1, docs/state-sync.md): themen = {id:{id,par,ti,tx,b,a[],d,src,pin,hi,c,t,del?}} im snap().
//   par = Elternknoten (null = Oberthema), a = verknuepfte Assets, d = Tag der Nachricht, src = Quelle,
//   pin = Oberthema oben halten, hi = wichtig, c = angelegt, t = letzte Aenderung.
// Abgleich JE KNOTEN nach neuerem t (gleich alt -> Loeschen gewinnt). Geloeschtes bleibt als Marker {del},
// sonst kaeme es vom anderen Geraet zurueck (Prinzip check/geloescht.js). Papierkorb-Art 'thema'.
// Ansicht (Design 1-5, Suche, Filter, Fokus, Zugeklapptes) ist nur Sitzung.

let H = null;
export function themenHelfer(h) { H = h; }
export let themen = {};

// ── Daten ─────────────────────────────────────────────────────────────────────
const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const zeit = v => isFinite(+v) && +v > 0 ? +v : 0;
const biasOk = b => b === 'bull' || b === 'bear' ? b : 'neu';
const idOk = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const datOk = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
function knotenRein(k) {
  if (!k || !idOk(k.id)) return null;
  if (k.del) return { id: k.id, del: zeit(k.del) || 1, t: zeit(k.t) };
  const r = { id: k.id, par: idOk(k.par) && k.par !== k.id ? k.par : null, ti: txt(k.ti, 140).trim() || 'Untitled', tx: txt(k.tx, 6000), b: biasOk(k.b), t: zeit(k.t) };
  r.c = zeit(k.c) || r.t;
  const a = Array.isArray(k.a) ? [...new Set(k.a.filter(x => typeof x === 'string' && /^[A-Z0-9._-]{1,15}$/.test(x)))].slice(0, 24) : [];
  if (a.length) r.a = a;
  const d = datOk(k.d); if (d) r.d = d;
  const s = txt(k.src, 500).trim(); if (/^https?:\/\/\S+$/.test(s)) r.src = s;
  if (k.pin && !r.par) r.pin = true;
  if (k.hi) r.hi = true;
  return r;
}
export function thRein(v) {
  const o = {};
  if (v && typeof v === 'object') Object.values(v).forEach(x => { const r = knotenRein(x); if (r) o[r.id] = r; });
  return o;
}
export function thSetzeAlle(v) { themen = thRein(v); }
export function thVereinen(lokal, fremd) {
  const a = thRein(lokal), b = thRein(fremd), o = {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach(id => {
    const x = a[id], y = b[id];
    o[id] = !x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : (x.t || 0) > (y.t || 0) ? x : (y.del ? y : x);
  });
  return o;
}
const neuId = () => 'th' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const lebend = () => Object.values(themen).filter(k => k && !k.del);
const istLebend = id => !!(id && themen[id] && !themen[id].del);
// Wurzel = ohne Eltern oder Eltern geloescht (z. B. nach einem Abgleich) - so geht nie ein Eintrag verloren.
const wurzeln = () => lebend().filter(k => !istLebend(k.par)).sort((x, y) => (y.pin ? 1 : 0) - (x.pin ? 1 : 0) || (y.t || 0) - (x.t || 0));
const kinder = id => lebend().filter(k => k.par === id).sort((x, y) => (x.c || 0) - (y.c || 0));
function nachkommen(id) { const out = []; const geh = i => kinder(i).forEach(k => { out.push(k); geh(k.id); }); geh(id); return out; }
function pfad(id) { const p = []; let k = themen[id], n = 0; while (k && istLebend(k.par) && n++ < 50) { k = themen[k.par]; p.unshift(k); } return p; }
const wurzelVon = id => { const p = pfad(id); return p.length ? p[0] : themen[id]; };
function biasZahl(id) {
  const z = { bull: 0, bear: 0, neu: 0 };
  [themen[id], ...nachkommen(id)].forEach(k => { if (k && !k.del) z[k.b]++; });
  return z;
}
const netto = z => z.bull - z.bear;

// ── Ansicht (nur Sitzung) ────────────────────────────────────────────────────
const V = { design: 1, suche: '', bias: 'all', asset: null, fokus: null, zu: new Set(), sel: null };
const DESIGNS = [[1, 'Map'], [2, 'Radial'], [3, 'Outline'], [4, 'Cards'], [5, 'Timeline']];
function passt(k) {
  if (V.bias !== 'all' && k.b !== V.bias) return false;
  if (V.asset && !(k.a || []).includes(V.asset)) return false;
  const q = V.suche.trim().toLowerCase();
  if (q && !((k.ti + ' ' + (k.tx || '') + ' ' + (k.a || []).join(' ')).toLowerCase().includes(q))) return false;
  return true;
}
const filterAktiv = () => V.bias !== 'all' || !!V.asset || !!V.suche.trim();
// sichtbar = passt selbst oder ein Nachkomme passt (Pfad bleibt stehen)
function sichtbar(k) { return !filterAktiv() || passt(k) || nachkommen(k.id).some(passt); }

// ── Kleine Bausteine ─────────────────────────────────────────────────────────
const e = v => H.escH(v == null ? '' : String(v));
const j = v => H.escJH(v == null ? '' : String(v));
const BL = { bull: 'Bullish', bear: 'Bearish', neu: 'Neutral' };
const farbe = b => b === 'bull' ? H.BC.bull : b === 'bear' ? H.BC.bear : H.BC.neu;
function datumKurz(d) {
  if (!d) return '';
  const h = heute(); if (d === h) return 'Today';
  const g = new Date(Date.now() - 864e5); const gs = g.getFullYear() + '-' + String(g.getMonth() + 1).padStart(2, '0') + '-' + String(g.getDate()).padStart(2, '0');
  if (d === gs) return 'Yesterday';
  return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
const tagVon = k => k.d || (k.c ? new Date(k.c).toISOString().slice(0, 10) : '');
const assetChips = (a, max) => (a || []).slice(0, max || 99).map(x => `<button type="button" class="th-as${V.asset === x ? ' on' : ''}" onclick="event.stopPropagation();thAsset('${j(x)}')" title="Show only entries linked to ${e(x)}">${e(x)}</button>`).join('') + ((a || []).length > (max || 99) ? `<span class="th-as-mehr">+${a.length - max}</span>` : '');
const biasPille = b => `<span class="th-bp" style="--c:${farbe(b)}">${BL[b]}</span>`;
function meter(z) {
  const n = z.bull + z.bear + z.neu || 1;
  return `<span class="th-meter" title="${z.bull} bullish · ${z.neu} neutral · ${z.bear} bearish"><i style="width:${z.bull / n * 100}%;background:${H.BC.bull}"></i><i style="width:${z.neu / n * 100}%;background:${H.BC.neu}"></i><i style="width:${z.bear / n * 100}%;background:${H.BC.bear}"></i></span>`;
}
const quelleLink = k => k.src ? `<a class="th-src" href="${e(k.src)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="${e(k.src)}">${H.icn('link', 12)}<span>Source</span></a>` : '';
const plusKnopf = (id, titel) => `<button type="button" class="th-plus" onclick="event.stopPropagation();thNeu('${j(id)}')" title="${e(titel || 'Add a subtopic')}" aria-label="${e(titel || 'Add a subtopic')}">${H.icn('plus', 13)}</button>`;

// ── Seite ────────────────────────────────────────────────────────────────────
export function renderThemen() {
  const el = document.getElementById('notizBody'); if (!el) return;
  const alle = lebend(), w = wurzeln();
  if (V.fokus && !istLebend(V.fokus)) V.fokus = null;
  if (!V.fokus && w.length) V.fokus = w[0].id;
  const h = heute(), neuHeute = alle.filter(k => tagVon(k) === h).length;
  const zG = { bull: 0, bear: 0, neu: 0 }; alle.forEach(k => zG[k.b]++);
  const seg = (arr, akt, fn) => arr.map(([v, l]) => `<button type="button" class="ind-hist-range-btn${akt === v ? ' on' : ''}" onclick="${fn}('${v}')">${l}</button>`).join('');
  const leiste = `<div class="th-leiste">
    <button type="button" class="btn g th-neu" onclick="thNeu(null)">${H.icn('plus', 14)}<span>New topic</span></button>
    <input class="th-suche" type="search" placeholder="Search titles, text, assets…" value="${e(V.suche)}" oninput="thSuche(this.value)" aria-label="Search notes">
    <span class="zp th-seg" role="group" aria-label="Bias filter">${seg([['all', 'All'], ['bull', 'Bullish'], ['neu', 'Neutral'], ['bear', 'Bearish']], V.bias, 'thBias')}</span>
    ${V.asset ? `<button type="button" class="th-as on th-as-filter" onclick="thAsset('${j(V.asset)}')" title="Remove the asset filter">${e(V.asset)} ×</button>` : ''}
    <span class="zp th-seg th-design" role="group" aria-label="Design">${DESIGNS.map(([n, l]) => `<button type="button" class="ind-hist-range-btn${V.design === n ? ' on' : ''}" onclick="thDesign(${n})" title="Design ${n} · ${l}"><b>${n}</b> ${l}</button>`).join('')}</span>
  </div>
  <div class="th-stats">
    <span><b>${w.length}</b> topic${w.length === 1 ? '' : 's'}</span><span><b>${alle.length - w.length}</b> subtopic${alle.length - w.length === 1 ? '' : 's'}</span>
    <span><b>${neuHeute}</b> added today</span>
    <span class="th-stat-b">Overall ${meter(zG)} <b style="color:${farbe(netto(zG) > 0 ? 'bull' : netto(zG) < 0 ? 'bear' : 'neu')}">${netto(zG) > 0 ? '+' : ''}${netto(zG)}</b></span>
  </div>`;
  if (!alle.length) {
    el.innerHTML = leiste + `<div class="ab-tile th-start"><div class="ab-tile-hd"><span class="ab-tile-t">Start your news map</span>${H.abInfoBtn('Notes', INFO)}</div>
      <ul class="th-pk"><li><b>Topic</b> | the big theme — e.g. <i>Cyber attacks</i></li><li><b>Subtopics</b> | what it touches — <i>Bitcoin</i>, <i>Banks</i>, as deep as you like</li><li><b>Each entry</b> | title, description, bias, linked assets, date, source</li></ul>
      <div class="th-vorlagen"><button type="button" class="th-vl" onclick="thBeispiel()"><b>Example map</b><span>Cyber attack → Bitcoin · Banks · Safe havens</span></button><button type="button" class="th-vl leer" onclick="thNeu(null)"><b>Blank topic</b><span>start from scratch</span></button></div></div>`;
    return;
  }
  const inhalt = V.design === 2 ? radialHtml() : V.design === 3 ? outlineHtml() : V.design === 4 ? kartenHtml() : V.design === 5 ? zeitHtml() : mapHtml();
  el.innerHTML = leiste + `<div class="th-body th-d${V.design}">${inhalt}</div>`;
  if (V.design === 1) mapLinien();
  if (V.design === 2) radialLinien();
}
const INFO = ['<b>Topic</b> | a big theme of the day — e.g. a cyber attack, a tariff wave', '<b>Subtopic</b> | what it affects — assets, sectors, central banks; any depth',
  '<b>Bias</b> | bullish / neutral / bearish for what the entry is about', '<b>Assets</b> | tap a chip to filter everything linked to it',
  '<b>Designs 1–5</b> | the same notes in five layouts — pick one to keep', '<b>Saved</b> | on every device, deleted entries go to the Trash'];

// Linke Themenliste (Design 1 + 3)
function themenListe() {
  return `<div class="th-liste">${wurzeln().filter(sichtbar).map(k => {
    const z = biasZahl(k.id), n = nachkommen(k.id).length;
    return `<button type="button" class="th-li${V.fokus === k.id ? ' on' : ''}" style="--c:${farbe(k.b)}" onclick="thFokus('${j(k.id)}')">
      <span class="th-li-t">${k.pin ? H.icn('pin', 11) : ''}${e(k.ti)}</span>
      <span class="th-li-m">${meter(z)}<i>${n} sub · ${e(datumKurz(tagVon(k)))}</i></span></button>`;
  }).join('') || '<div class="th-leer"><i>Nothing matches the filter</i></div>'}</div>`;
}
function detailKopf(k) {
  const z = biasZahl(k.id);
  return `<div class="th-dk"><div class="th-dk-t"><span class="ab-tile-t">${e(k.ti)}</span>${biasPille(k.b)}${k.hi ? '<span class="th-hi">Important</span>' : ''}</div>
    <div class="th-dk-a"><span class="th-dk-m">${meter(z)}<i>${z.bull} bull · ${z.neu} neutral · ${z.bear} bear</i></span>
    <button type="button" class="btn" onclick="thBearbeiten('${j(k.id)}')">Edit</button><button type="button" class="btn g" onclick="thNeu('${j(k.id)}')">${H.icn('plus', 13)}<span>Subtopic</span></button></div></div>`;
}

// ── Design 1: Mindmap (Baum von links nach rechts, geschwungene Aeste) ─────────
const KW = 214, SP = 46, ZG = 16;
// Hoehe je Kasten nach Inhalt (Nutzer-Regel "Namen nie gekuerzt"): Titel ganz, Beschreibung hoechstens 2 Zeilen.
const kastenHoehe = n => { const z = Math.max(1, Math.ceil(n.ti.length / 25)); return 22 + z * 17 + (n.tx ? 32 : 0) + 30; };
let _layout = null;
function mapHtml() {
  const k = themen[V.fokus];
  if (!k) return themenListe();
  // Positionen: Blaetter untereinander (je nach Kastenhoehe), Eltern mittig neben ihren Kindern
  const pos = {}; let y = 0, tiefeMax = 0;
  const lege = (id, t) => {
    tiefeMax = Math.max(tiefeMax, t);
    const h = kastenHoehe(themen[id]);
    const ks = V.zu.has(id) ? [] : kinder(id).filter(sichtbar);
    if (!ks.length) { pos[id] = { x: t * (KW + SP), y, h, t }; y += h + ZG; return; }
    ks.forEach(c => lege(c.id, t + 1));
    const m = ks.map(c => pos[c.id].y + pos[c.id].h / 2);
    let top = (Math.min(...m) + Math.max(...m)) / 2 - h / 2;
    if (top < 0) top = 0;
    pos[id] = { x: t * (KW + SP), y: top, h, t };
    y = Math.max(y, top + h + ZG);
  };
  lege(k.id, 0);
  const W = (tiefeMax + 1) * (KW + SP) - SP + 18, Hh = Math.max(...Object.values(pos).map(p => p.y + p.h)) + 22;
  _layout = { pos, W, Hh };
  const knoten = Object.keys(pos).map(id => {
    const n = themen[id], p = pos[id], ks = kinder(id), zu = V.zu.has(id) && ks.length;
    return `<div class="th-kn${id === k.id ? ' wurzel' : ''}${filterAktiv() && passt(n) ? ' treffer' : ''}" style="left:${p.x}px;top:${p.y}px;width:${KW}px;height:${p.h}px;--c:${farbe(n.b)}" onclick="thBearbeiten('${j(id)}')" title="Tap to edit">
      <div class="th-kn-t">${n.hi ? '<i class="th-stern" title="Important"></i>' : ''}${e(n.ti)}</div>
      ${n.tx ? `<div class="th-kn-x">${e(n.tx)}</div>` : ''}
      <div class="th-kn-f">${ks.length ? `<button type="button" class="th-zu" onclick="event.stopPropagation();thZuAuf('${j(id)}')" title="${zu ? 'Show' : 'Hide'} ${ks.length} subtopic${ks.length === 1 ? '' : 's'}">${zu ? '+' + ks.length : '−'}</button>` : ''}${assetChips(n.a, 3)}<span class="th-kn-d">${e(datumKurz(tagVon(n)))}</span></div>
      ${plusKnopf(id)}
    </div>`;
  }).join('');
  return `${themenListe()}<div class="ab-tile th-flaeche">${detailKopf(k)}
    <div class="th-map-scroll"><div class="th-map" id="thMap" style="width:${W}px;height:${Hh}px"><svg class="th-map-svg" id="thMapSvg" width="${W}" height="${Hh}"></svg>${knoten}</div></div></div>`;
}
function mapLinien() {
  const svg = document.getElementById('thMapSvg'); if (!svg || !_layout) return;
  let d = '';
  Object.keys(_layout.pos).forEach(id => {
    const n = themen[id], p = _layout.pos[id], q = _layout.pos[n.par]; if (!q) return;
    const x1 = q.x + KW, y1 = q.y + q.h / 2, x2 = p.x, y2 = p.y + p.h / 2, m = (x1 + x2) / 2;
    d += `<path d="M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}" stroke="${farbe(n.b)}"/>`;
  });
  svg.innerHTML = d;
}

// ── Design 2: Radial (Thema in der Mitte, Unterthemen im Ring, Detail rechts) ──
function radialHtml() {
  const w = wurzeln().filter(sichtbar);
  const k = themen[V.fokus];
  if (!k) return '';
  const sel = istLebend(V.sel) && (V.sel === k.id || nachkommen(k.id).some(x => x.id === V.sel)) ? themen[V.sel] : k;
  const wahl = `<div class="th-rw">${w.map(x => `<button type="button" class="th-rw-b${x.id === k.id ? ' on' : ''}" style="--c:${farbe(x.b)}" onclick="thFokus('${j(x.id)}')">${e(x.ti)}<i>${nachkommen(x.id).length}</i></button>`).join('')}</div>`;
  return `${wahl}<div class="th-rad-zeile"><div class="ab-tile th-rad-k"><div class="th-rad" id="thRad"><svg class="th-rad-svg" id="thRadSvg"></svg></div></div>
    <div class="ab-tile th-det">${detailHtml(sel)}</div></div>`;
}
function detailHtml(n) {
  const p = pfad(n.id), ks = kinder(n.id);
  return `<div class="ab-tile-hd"><span class="ab-tile-t">${e(n.ti)}</span>${H.abInfoBtn('Notes', INFO)}</div>
    ${p.length ? `<div class="th-pfad">${p.map(x => `<button type="button" onclick="thWahl('${j(x.id)}')">${e(x.ti)}</button>`).join('<span>›</span>')}</div>` : ''}
    <div class="th-det-m">${biasPille(n.b)}${n.hi ? '<span class="th-hi">Important</span>' : ''}<span class="th-det-d">${e(datumKurz(tagVon(n)))}</span>${quelleLink(n)}</div>
    ${n.tx ? `<div class="th-det-x">${e(n.tx)}</div>` : '<div class="th-det-x th-leise"><i>No description yet</i></div>'}
    ${(n.a || []).length ? `<div class="th-det-as">${assetChips(n.a)}</div>` : ''}
    ${ks.length ? `<div class="th-det-k"><span class="th-det-kt">Subtopics</span>${ks.map(c => `<button type="button" class="th-det-ki" style="--c:${farbe(c.b)}" onclick="thWahl('${j(c.id)}')"><b>${e(c.ti)}</b><i>${e(BL[c.b])}</i></button>`).join('')}</div>` : ''}
    <div class="th-det-btn"><button type="button" class="btn" onclick="thBearbeiten('${j(n.id)}')">Edit</button><button type="button" class="btn g" onclick="thNeu('${j(n.id)}')">${H.icn('plus', 13)}<span>Subtopic</span></button></div>`;
}
function radialLinien() {
  const box = document.getElementById('thRad'), svg = document.getElementById('thRadSvg'), k = themen[V.fokus];
  if (!box || !svg || !k) return;
  const W = Math.max(300, box.clientWidth), Hh = Math.max(380, Math.min(620, W * 0.78)), cx = W / 2, cy = Hh / 2;
  box.style.height = Hh + 'px'; svg.setAttribute('width', W); svg.setAttribute('height', Hh);
  const r1 = Math.min(W, Hh) * 0.30, r2 = Math.min(W, Hh) * 0.46;
  const ks = kinder(k.id).filter(sichtbar);
  let html = '', d = '';
  const kn = (n, x, y, cls) => `<button type="button" data-id="${e(n.id)}" class="th-rk ${cls}${V.sel === n.id ? ' on' : ''}${filterAktiv() && passt(n) ? ' treffer' : ''}" style="left:${x}px;top:${y}px;--c:${farbe(n.b)}" onclick="thWahl('${j(n.id)}')" title="${e(n.ti)}">${e(n.ti)}</button>`;
  ks.forEach((c, i) => {
    const w0 = -Math.PI / 2 + (i / Math.max(1, ks.length)) * Math.PI * 2;
    const x = cx + r1 * Math.cos(w0), y = cy + r1 * Math.sin(w0);
    d += `<path d="M${cx},${cy} L${x},${y}" stroke="${farbe(c.b)}" stroke-width="2.2"/>`;
    const gs = kinder(c.id).filter(sichtbar), spann = Math.min(Math.PI * 2 / Math.max(1, ks.length) * 0.8, 1.2);
    gs.forEach((g, gi) => {
      const wg = w0 + (gs.length > 1 ? (gi / (gs.length - 1) - 0.5) * spann : 0);
      const gx = cx + r2 * Math.cos(wg), gy = cy + r2 * Math.sin(wg);
      d += `<path d="M${x},${y} L${gx},${gy}" stroke="${farbe(g.b)}" stroke-width="1.4"/>`;
      const tief = nachkommen(g.id).length;
      html += kn(g, gx, gy, 'th-rk2') + (tief ? `<span class="th-rk-n" style="left:${gx}px;top:${gy + 16}px">+${tief}</span>` : '');
    });
    html += kn(c, x, y, 'th-rk1');
  });
  html += kn(k, cx, cy, 'th-rk0');
  box.querySelectorAll('.th-rk,.th-rk-n').forEach(x => x.remove());
  box.insertAdjacentHTML('beforeend', html);
  // Im Feld halten und Ueberlappungen aufloesen (gemessen 390 px: Kasten ragte ueber den Rand, lag auf "Banks").
  // Die Mitte bleibt fest; die anderen werden schrittweise auseinander und nach innen geschoben.
  const ks2 = [...box.querySelectorAll('.th-rk')], R = 6;
  const st = ks2.map(b => ({ b, x: parseFloat(b.style.left), y: parseFloat(b.style.top), w: b.offsetWidth, h: b.offsetHeight, fest: b.classList.contains('th-rk0') }));
  for (let it = 0; it < 80; it++) {
    let ruhig = true;
    for (let a2 = 0; a2 < st.length; a2++) for (let b2 = a2 + 1; b2 < st.length; b2++) {
      const p1 = st[a2], p2 = st[b2], ox = (p1.w + p2.w) / 2 + R - Math.abs(p1.x - p2.x), oy = (p1.h + p2.h) / 2 + R - Math.abs(p1.y - p2.y);
      if (ox > 0 && oy > 0) { ruhig = false; const ach = oy < ox ? 'y' : 'x', s2 = (ach === 'y' ? oy : ox) / 2 + 0.5, dir = (p2[ach] - p1[ach]) || (b2 % 2 ? 1 : -1), sg = Math.sign(dir);
        if (p1.fest) p2[ach] += sg * s2 * 2; else if (p2.fest) p1[ach] -= sg * s2 * 2; else { p1[ach] -= sg * s2; p2[ach] += sg * s2; } }
    }
    st.forEach(p => { p.x = Math.min(W - p.w / 2 - 4, Math.max(p.w / 2 + 4, p.x)); p.y = Math.min(Hh - p.h / 2 - 4, Math.max(p.h / 2 + 4, p.y)); });
    if (ruhig) break;
  }
  const lage = {}; st.forEach(p => { p.b.style.left = p.x + 'px'; p.b.style.top = p.y + 'px'; lage[p.b.dataset.id] = p; });
  // Linien zu den endgueltigen Lagen
  let d2 = '';
  st.forEach(p => { const n = themen[p.b.dataset.id]; const q = n && lage[n.par]; if (q) d2 += `<path d="M${q.x},${q.y} L${p.x},${p.y}" stroke="${farbe(n.b)}" stroke-width="${p.b.classList.contains('th-rk2') ? 1.4 : 2.2}"/>`; });
  svg.innerHTML = d2;
  box.querySelectorAll('.th-rk-n').forEach(x => x.remove());
}

// ── Design 3: Gliederung (Themenliste links, aufklappbarer Baum rechts) ───────
function outlineHtml() {
  const k = themen[V.fokus]; if (!k) return themenListe();
  const zeile = (n, t) => {
    if (!sichtbar(n)) return '';
    const ks = kinder(n.id), zu = V.zu.has(n.id);
    return `<div class="th-ol" style="--t:${t};--c:${farbe(n.b)}">
      <div class="th-ol-z${filterAktiv() && passt(n) ? ' treffer' : ''}" onclick="thBearbeiten('${j(n.id)}')">
        ${ks.length ? `<button type="button" class="th-ol-pf${zu ? ' zu' : ''}" onclick="event.stopPropagation();thZuAuf('${j(n.id)}')" aria-label="${zu ? 'Expand' : 'Collapse'}">${'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'}</button>` : '<span class="th-ol-pf leer"></span>'}
        <span class="th-ol-dot"></span><b class="th-ol-t">${e(n.ti)}</b>${n.hi ? '<span class="th-hi">Important</span>' : ''}
        <span class="th-ol-r">${assetChips(n.a, 4)}<i>${e(datumKurz(tagVon(n)))}</i>${quelleLink(n)}${plusKnopf(n.id)}</span>
      </div>
      ${n.tx ? `<div class="th-ol-x">${e(n.tx)}</div>` : ''}
      ${zu ? '' : ks.map(c => zeile(c, t + 1)).join('')}
    </div>`;
  };
  return `${themenListe()}<div class="ab-tile th-flaeche">${detailKopf(k)}<div class="th-ol-baum">${zeile(k, 0)}</div></div>`;
}

// ── Design 4: Karten (je Oberthema eine Karte) ────────────────────────────────
function kartenHtml() {
  return `<div class="th-karten">${wurzeln().filter(sichtbar).map(k => {
    const z = biasZahl(k.id), ks = kinder(k.id).filter(sichtbar), as = [...new Set([k, ...nachkommen(k.id)].flatMap(x => x.a || []))];
    const letzt = Math.max(k.t || 0, ...nachkommen(k.id).map(x => x.t || 0));
    return `<div class="ab-tile th-karte" style="--c:${farbe(k.b)}">
      <div class="ab-tile-hd"><span class="ab-tile-t">${k.pin ? H.icn('pin', 12) : ''}${e(k.ti)}</span>${biasPille(k.b)}<button type="button" class="th-mini" onclick="thBearbeiten('${j(k.id)}')" title="Edit topic">${H.icn('edit', 13)}</button></div>
      <div class="th-k-m">${meter(z)}<span><b style="color:${H.BC.bull}">${z.bull}</b> bull · <b>${z.neu}</b> neutral · <b style="color:${H.BC.bear}">${z.bear}</b> bear</span></div>
      ${k.tx ? `<div class="th-k-x">${e(k.tx)}</div>` : ''}
      <div class="th-k-l">${ks.map(c => {
        const gs = kinder(c.id).length;
        return `<button type="button" class="th-k-z" style="--c:${farbe(c.b)}" onclick="thBearbeiten('${j(c.id)}')"><span class="th-k-dot"></span><span class="th-k-zt"><b>${e(c.ti)}</b>${c.tx ? `<i>${e(c.tx)}</i>` : ''}</span><span class="th-k-zr">${gs ? `<em>+${gs}</em>` : ''}${e(datumKurz(tagVon(c)))}</span></button>`;
      }).join('') || '<div class="th-leer"><i>No subtopics yet</i></div>'}</div>
      <div class="th-k-f"><span class="th-k-as">${assetChips(as, 6)}</span><button type="button" class="btn th-k-add" onclick="thNeu('${j(k.id)}')">${H.icn('plus', 13)}<span>Subtopic</span></button></div>
      <div class="th-k-u">Updated ${e(datumKurz(new Date(letzt).toISOString().slice(0, 10)))}</div>
    </div>`;
  }).join('')}<button type="button" class="th-karte-neu" onclick="thNeu(null)">${H.icn('plus', 18)}<span>New topic</span></button></div>`;
}

// ── Design 5: Zeitleiste (taegliches Log, neueste zuerst) ─────────────────────
function zeitHtml() {
  const l = lebend().filter(passt).sort((x, y) => tagVon(y).localeCompare(tagVon(x)) || (y.c || 0) - (x.c || 0));
  const tage = {}; l.forEach(k => (tage[tagVon(k)] = tage[tagVon(k)] || []).push(k));
  return `<div class="ab-tile th-zeit"><div class="ab-tile-hd"><span class="ab-tile-t">Daily log</span>${H.abInfoBtn('Notes', INFO)}</div>${Object.keys(tage).map(d => {
    const z = { bull: 0, bear: 0, neu: 0 }; tage[d].forEach(k => z[k.b]++);
    return `<div class="th-tag"><div class="th-tag-hd"><b>${e(datumKurz(d))}</b><span>${tage[d].length} entr${tage[d].length === 1 ? 'y' : 'ies'}</span>${meter(z)}</div>
      ${tage[d].map(k => {
        const p = pfad(k.id);
        return `<div class="th-ev" style="--c:${farbe(k.b)}" onclick="thBearbeiten('${j(k.id)}')"><span class="th-ev-dot"></span><div class="th-ev-i">
          ${p.length ? `<div class="th-ev-p">${p.map(x => e(x.ti)).join(' › ')}</div>` : '<div class="th-ev-p">Topic</div>'}
          <div class="th-ev-t"><b>${e(k.ti)}</b>${biasPille(k.b)}${k.hi ? '<span class="th-hi">Important</span>' : ''}</div>
          ${k.tx ? `<div class="th-ev-x">${e(k.tx)}</div>` : ''}
          <div class="th-ev-f">${assetChips(k.a)}${quelleLink(k)}${plusKnopf(k.id)}</div></div></div>`;
      }).join('')}</div>`;
  }).join('') || '<div class="th-leer"><i>Nothing matches the filter</i></div>'}</div>`;
}

// ── Bedienung ─────────────────────────────────────────────────────────────────
function neu() { renderThemen(); }
function thDesign(n) { V.design = [1, 2, 3, 4, 5].includes(+n) ? +n : 1; neu(); }
let _sT = 0;
function thSuche(v) { V.suche = String(v || ''); clearTimeout(_sT); _sT = setTimeout(() => { const f = document.activeElement && document.activeElement.classList.contains('th-suche'); neu(); if (f) { const i = document.querySelector('.th-suche'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }, 180); }
function thBias(b) { V.bias = ['all', 'bull', 'neu', 'bear'].includes(b) ? b : 'all'; neu(); }
function thAsset(a) { V.asset = V.asset === a ? null : a; neu(); }
function thFokus(id) { if (istLebend(id)) { V.fokus = id; V.sel = id; } neu(); }
function thWahl(id) { if (!istLebend(id)) return; const w = wurzelVon(id); if (w) V.fokus = w.id; V.sel = id; neu(); }
function thZuAuf(id) { V.zu.has(id) ? V.zu.delete(id) : V.zu.add(id); neu(); }

// ── Fenster: Eintrag anlegen / bearbeiten ─────────────────────────────────────
let _ed = null, _edBias = 'neu', _edAs = [];
function elternOptionen(eigen) {
  const verboten = new Set(eigen ? [eigen, ...nachkommen(eigen).map(x => x.id)] : []);
  const out = ['<option value="">— None · new topic —</option>'];
  const geh = (n, t) => { if (!verboten.has(n.id)) out.push(`<option value="${e(n.id)}">${' '.repeat(t)}${e(n.ti)}</option>`); kinder(n.id).forEach(c => geh(c, t + 1)); };
  wurzeln().forEach(w => geh(w, 0));
  return out.join('');
}
function assetOptionen() {
  const ids = (H.syms() || []).map(s => s.id);
  return '<option value="">Add an asset…</option>' + ids.map(id => `<option value="${e(id)}">${e(id)}</option>`).join('');
}
function edAssetsZeigen() {
  const b = document.getElementById('thAs'); if (!b) return;
  b.innerHTML = _edAs.map(a => `<button type="button" class="th-as on" onclick="thEdAsset('${j(a)}')" title="Remove ${e(a)}">${e(a)} ×</button>`).join('') || '<i class="th-leise">No asset linked</i>';
}
function edBiasZeigen() { document.querySelectorAll('#thBias [data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === _edBias)); }
function oeffnen(k, par) {
  _ed = k ? k.id : null; _edBias = k ? k.b : 'neu';
  _edAs = k ? (k.a || []).slice() : (par && themen[par] ? (themen[par].a || []).slice() : []);
  const g = id => document.getElementById(id);
  g('thTitel').textContent = k ? (k.par ? 'Edit subtopic' : 'Edit topic') : (par ? 'New subtopic' : 'New topic');
  g('thTi').value = k ? k.ti : ''; g('thTx').value = k ? (k.tx || '') : '';
  g('thPar').innerHTML = elternOptionen(k ? k.id : null); g('thPar').value = k ? (istLebend(k.par) ? k.par : '') : (par || '');
  g('thD').value = k ? (k.d || tagVon(k)) : heute(); g('thSrc').value = k ? (k.src || '') : '';
  g('thHi').checked = !!(k && k.hi); g('thPin').checked = !!(k && k.pin);
  g('thAsWahl').innerHTML = assetOptionen();
  g('thDel').hidden = !k;
  thParWechsel();
  edBiasZeigen(); edAssetsZeigen();
  H.openM('mThema'); H.guardArm('mThema');
  setTimeout(() => { try { g('thTi').focus(); } catch (x) { } }, 60);
}
function thParWechsel() { const p = document.getElementById('thPar'), w = document.getElementById('thPinWrap'); if (p && w) w.hidden = !!p.value; }
function thNeu(par) { oeffnen(null, istLebend(par) ? par : null); }
function thBearbeiten(id) { if (istLebend(id)) oeffnen(themen[id], null); }
function thEdBias(b) { _edBias = biasOk(b); edBiasZeigen(); }
function thEdAsset(a) { _edAs = _edAs.filter(x => x !== a); edAssetsZeigen(); }
function thEdAssetDazu(sel) { const v = sel.value; sel.value = ''; if (v && !_edAs.includes(v)) { _edAs.push(v); edAssetsZeigen(); } }
export function thZustand() { return JSON.stringify([_edBias, _edAs, (document.getElementById('thPar') || {}).value || '', (document.getElementById('thHi') || {}).checked]); }
function thSpeichern() {
  const g = id => document.getElementById(id);
  const ti = g('thTi').value.trim(); if (!ti) { alert('Please enter a title.'); return; }
  try {
    H.pushU();
    const jetzt = Date.now(), alt = _ed ? themen[_ed] : null, par = g('thPar').value || null;
    const k = knotenRein({ id: _ed || neuId(), par, ti, tx: g('thTx').value, b: _edBias, a: _edAs, d: g('thD').value, src: g('thSrc').value, hi: g('thHi').checked, pin: !par && g('thPin').checked, c: alt ? alt.c : jetzt, t: jetzt });
    themen[k.id] = k;
    if (!k.par) V.fokus = k.id; else { const w = wurzelVon(k.id); if (w) V.fokus = w.id; }
    V.sel = k.id; if (k.par) V.zu.delete(k.par);
    H.save();
  } catch (x) { alert('The note could not be saved: ' + (x && x.message || x)); return; }
  H.guardArm('mThema'); H.closeM('mThema'); neu();
}
function thLoeschen() {
  const k = _ed && themen[_ed]; if (!k) return;
  const ks = nachkommen(k.id);
  if (!confirm(ks.length ? `Delete "${k.ti}" and its ${ks.length} subtopic${ks.length === 1 ? '' : 's'}? They go to the Trash.` : `Delete "${k.ti}"? It goes to the Trash.`)) return;
  try {
    H.pushU();
    const jetzt = Date.now(), alle = [k, ...ks].map(x => Object.assign({}, x));
    H.trashAblegen('thema', { wurzel: k.ti, knoten: alle });
    alle.forEach(x => { themen[x.id] = { id: x.id, del: jetzt, t: jetzt }; });
    H.save();
  } catch (x) { alert('The note could not be deleted: ' + (x && x.message || x)); return; }
  H.guardArm('mThema'); H.closeM('mThema'); neu();
}
export function thLabel(d) { return 'Notes · ' + ((d && d.wurzel) || 'Topic') + ((d && d.knoten && d.knoten.length > 1) ? ` (+${d.knoten.length - 1})` : ''); }
export function thZurueck(d) {
  const jetzt = Date.now();
  ((d && d.knoten) || []).forEach(x => { const k = knotenRein(Object.assign({}, x, { t: jetzt })); if (k && !k.del) themen[k.id] = k; });
  if (H.curPage() === 'notiz') neu();
}
// Beispiel-Mindmap (Nutzer-Beispiel: Cyberattacke -> Bitcoin, Banken)
function thBeispiel() {
  try {
    H.pushU();
    const t = Date.now(), d = heute(), id = n => 'thx' + t.toString(36) + n;
    const add = (n, par, ti, tx, b, a) => { themen[id(n)] = knotenRein({ id: id(n), par: par ? id(par) : null, ti, tx, b, a, d, c: t + n, t: t + n }); };
    add(1, null, 'Cyber attack on payment networks', 'Large attack reported today — watch who is exposed and where money hides.', 'bear', []);
    add(2, 1, 'Bitcoin', 'Exchanges / custody in focus; security fears can weigh on crypto.', 'bear', ['BTC']);
    add(3, 1, 'Banks', 'Outages + liability risk for affected banks.', 'bear', ['SP500']);
    add(4, 1, 'Safe havens', 'Risk-off flows can lift the franc, yen and gold.', 'bull', ['CHF', 'JPY', 'GOLD']);
    add(5, 3, 'Regulator response', 'Emergency guidance expected this week.', 'neu', []);
    V.fokus = id(1);
    H.save();
  } catch (x) { alert('The example could not be saved: ' + (x && x.message || x)); return; }
  neu();
}

export const TH_WINDOW = { thDesign, thSuche, thBias, thAsset, thFokus, thWahl, thZuAuf, thNeu, thBearbeiten, thEdBias, thEdAsset, thEdAssetDazu, thParWechsel, thSpeichern, thLoeschen, thBeispiel };
Object.assign(window, { thDesign, thSuche, thBias, thAsset, thFokus, thWahl, thZuAuf, thNeu, thBearbeiten, thEdBias, thEdAsset, thEdAssetDazu, thParWechsel, thSpeichern, thLoeschen, thBeispiel });
