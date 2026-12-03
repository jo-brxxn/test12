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

// ── Ansicht (nur Sitzung) ────────────────────────────────────────────────────
// Nutzer 2026-12-03 (Wahl nach den 5 Entwuerfen): Karten (Design 4) + Mindmap (Design 1) verbunden - die Karte
// zeigt Thema + Stichpunkte, ein Tipp klappt sie ueber die volle Breite zur Mindmap von OBEN NACH UNTEN auf
// (alle Ebenen, dort weitere Unterpunkte). KEINE Zaehl-Leisten bull/neutral/bear (Dauerregel, docs/design-system.md).
// Beschreibung eingeklappt hoechstens EINE Zeile, dann "…"; der Titel steht immer ganz.
const V = { suche: '', bias: 'all', asset: null, offen: null, zu: new Set() };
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
const quelleLink = k => k.src ? `<a class="th-src" href="${e(k.src)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="${e(k.src)}">${H.icn('link', 12)}<span>Source</span></a>` : '';
const plusKnopf = (id, titel) => `<button type="button" class="th-plus" onclick="event.stopPropagation();thNeu('${j(id)}')" title="${e(titel || 'Add a subtopic')}" aria-label="${e(titel || 'Add a subtopic')}">${H.icn('plus', 13)}</button>`;
const eineZeile = (t, cls) => t ? `<div class="th-1z ${cls || ''}" title="${e(t)}">${e(t)}</div>` : '';

// ── Seite ────────────────────────────────────────────────────────────────────
export function renderThemen() {
  const el = document.getElementById('notizBody'); if (!el) return;
  const alle = lebend();
  if (V.offen && !istLebend(V.offen)) V.offen = null;
  const seg = (arr, akt, fn) => arr.map(([v, l]) => `<button type="button" class="ind-hist-range-btn${akt === v ? ' on' : ''}" onclick="${fn}('${v}')">${l}</button>`).join('');
  const leiste = `<div class="th-leiste">
    <button type="button" class="btn g th-neu" onclick="thNeu(null)">${H.icn('plus', 14)}<span>New topic</span></button>
    <input class="th-suche" type="search" placeholder="Search titles, text, assets…" value="${e(V.suche)}" oninput="thSuche(this.value)" aria-label="Search notes">
    <span class="zp th-seg" role="group" aria-label="Bias filter">${seg([['all', 'All'], ['bull', 'Bullish'], ['neu', 'Neutral'], ['bear', 'Bearish']], V.bias, 'thBias')}</span>
    ${V.asset ? `<button type="button" class="th-as on th-as-filter" onclick="thAsset('${j(V.asset)}')" title="Remove the asset filter">${e(V.asset)} ×</button>` : ''}
  </div>`;
  if (!alle.length) {
    el.innerHTML = leiste + `<div class="ab-tile th-start"><div class="ab-tile-hd"><span class="ab-tile-t">Start your news map</span>${H.abInfoBtn('Notes', INFO)}</div>
      <ul class="th-pk"><li><b>Topic</b> | the big theme — e.g. <i>Cyber attacks</i></li><li><b>Subtopics</b> | what it touches — <i>Bitcoin</i>, <i>Banks</i>, as deep as you like</li><li><b>Each entry</b> | title, description, bias, linked assets, date, source</li></ul>
      <div class="th-vorlagen"><button type="button" class="th-vl" onclick="thBeispiel()"><b>Example map</b><span>Cyber attack → Bitcoin · Banks · Safe havens</span></button><button type="button" class="th-vl leer" onclick="thNeu(null)"><b>Blank topic</b><span>start from scratch</span></button></div></div>`;
    return;
  }
  el.innerHTML = leiste + kartenHtml();
  if (V.offen) baumLinien();
}
const INFO = ['<b>Topic</b> | a big theme of the day — e.g. a cyber attack, a tariff wave', '<b>Subtopic</b> | what it affects — assets, sectors, central banks; any depth',
  '<b>Tap a card</b> | opens its full mind map, top to bottom — add points at any level there', '<b>Bias</b> | bullish / neutral / bearish for what the entry is about',
  '<b>Assets</b> | tap a chip to filter everything linked to it', '<b>Saved</b> | on every device, deleted entries go to the Trash'];

// ── Karten (eingeklappt: Thema + Stichpunkte) ─────────────────────────────────
function kartenHtml() {
  const w = wurzeln().filter(sichtbar);
  return `<div class="th-karten">${w.map(k => k.id === V.offen ? offenHtml(k) : karteHtml(k)).join('') || '<div class="th-leer"><i>Nothing matches the filter</i></div>'}<button type="button" class="th-karte-neu" onclick="thNeu(null)">${H.icn('plus', 18)}<span>New topic</span></button></div>`;
}
function kartenKopf(k, offen) {
  return `<div class="ab-tile-hd"><span class="ab-tile-t">${k.pin ? H.icn('pin', 12) : ''}${e(k.ti)}</span>${biasPille(k.b)}${k.hi ? '<span class="th-hi">Important</span>' : ''}
    <button type="button" class="th-mini" onclick="event.stopPropagation();thBearbeiten('${j(k.id)}')" title="Edit topic" aria-label="Edit topic">${H.icn('edit', 13)}</button>
    ${offen ? `<button type="button" class="th-mini" onclick="event.stopPropagation();thAufZu('${j(k.id)}')" title="Close the mind map" aria-label="Close the mind map">×</button>` : ''}</div>`;
}
function karteHtml(k) {
  const ks = kinder(k.id).filter(sichtbar), as = [...new Set([k, ...nachkommen(k.id)].flatMap(x => x.a || []))];
  const tief = nachkommen(k.id).length - kinder(k.id).length;
  const letzt = Math.max(k.t || 0, ...nachkommen(k.id).map(x => x.t || 0));
  return `<div class="ab-tile th-karte" style="--c:${farbe(k.b)}" onclick="thAufZu('${j(k.id)}')" title="Tap to open the mind map">
    ${kartenKopf(k, false)}
    ${eineZeile(k.tx, 'th-k-x')}
    <div class="th-k-l">${ks.map(c => {
      const gs = nachkommen(c.id).length;
      return `<div class="th-k-z" style="--c:${farbe(c.b)}"><span class="th-k-dot"></span><span class="th-k-zt"><b>${e(c.ti)}</b>${eineZeile(c.tx)}</span><span class="th-k-zr">${gs ? `<em>+${gs}</em>` : ''}${e(datumKurz(tagVon(c)))}</span></div>`;
    }).join('') || '<div class="th-leer"><i>No subtopics yet</i></div>'}</div>
    <div class="th-k-f"><span class="th-k-as">${assetChips(as, 6)}</span><button type="button" class="btn th-k-add" onclick="event.stopPropagation();thNeu('${j(k.id)}')">${H.icn('plus', 13)}<span>Subtopic</span></button></div>
    <div class="th-k-u"><span>Updated ${e(datumKurz(new Date(letzt).toISOString().slice(0, 10)))}</span><span class="th-k-auf">${tief > 0 ? `<b>+${tief}</b> more in the map · ` : ''}Open map ›</span></div>
  </div>`;
}

// ── Aufgeklappt: Mindmap von oben nach unten, volle Breite ────────────────────
// Gemessen 852 (iPad 1000 px, "Fed" mit 7 Stichpunkten): ein klassischer Baum wurde 1 500 px breit, das Thema
// stand rechts ausserhalb, waagerecht scrollen - die Breite war gerade NICHT genutzt. Jetzt: Thema oben mittig,
// jeder Stichpunkt ein Ast (Spalte) mit seinen Unterpunkten darunter; die Aeste brechen in die naechste Reihe um.
function knotenHtml(n, wurzel) {
  const ks = kinder(n.id), zu = V.zu.has(n.id) && ks.length;
  return `<div class="th-kn${wurzel ? ' wurzel' : ''}${filterAktiv() && passt(n) ? ' treffer' : ''}" data-id="${e(n.id)}" style="--c:${farbe(n.b)}" onclick="event.stopPropagation();thBearbeiten('${j(n.id)}')" title="Tap to edit">
    <div class="th-kn-t">${n.hi ? '<i class="th-stern" title="Important"></i>' : ''}${e(n.ti)}</div>
    ${wurzel ? '' : eineZeile(n.tx, 'th-kn-x')}
    <div class="th-kn-f">${ks.length && !wurzel ? `<button type="button" class="th-zu" onclick="event.stopPropagation();thZuAuf('${j(n.id)}')" title="${zu ? 'Show' : 'Hide'} ${ks.length} subtopic${ks.length === 1 ? '' : 's'}">${zu ? '+' + ks.length : '−'}</button>` : ''}${wurzel ? '' : assetChips(n.a, 2)}<span class="th-kn-d">${e(datumKurz(tagVon(n)))}</span>${plusKnopf(n.id, wurzel ? 'Add a point' : 'Add a point below')}</div>
  </div>`;
}
function astHtml(n) {
  const ks = V.zu.has(n.id) ? [] : kinder(n.id).filter(sichtbar);
  return knotenHtml(n, false) + (ks.length ? `<div class="th-ast-k">${ks.map(c => `<div class="th-ast-z">${astHtml(c)}</div>`).join('')}</div>` : '');
}
function offenHtml(k) {
  const aeste = kinder(k.id).filter(sichtbar);
  return `<div class="ab-tile th-karte th-offen" style="--c:${farbe(k.b)}">
    ${kartenKopf(k, true)}
    ${k.tx ? `<div class="th-o-x">${e(k.tx)}</div>` : ''}
    <div class="th-o-m">${quelleLink(k)}<span class="th-k-as">${assetChips(k.a)}</span><span class="th-o-tip">Tap a box to edit · ＋ adds a point below</span></div>
    <div class="th-baum" id="thBaum"><svg class="th-map-svg" id="thBaumSvg"></svg>
      <div class="th-b-wurzel">${knotenHtml(k, true)}</div>
      ${aeste.length ? `<div class="th-b-aeste">${aeste.map(c => `<div class="th-ast">${astHtml(c)}</div>`).join('')}</div>` : '<div class="th-leer th-b-leer"><i>No points yet — tap ＋ on the topic</i></div>'}
    </div>
  </div>`;
}
function baumLinien() {
  const box = document.getElementById('thBaum'), svg = document.getElementById('thBaumSvg'), k = themen[V.offen];
  if (!box || !svg || !k) return;
  const br = box.getBoundingClientRect(), W = box.clientWidth, Hh = box.scrollHeight;
  svg.setAttribute('width', W); svg.setAttribute('height', Hh);
  const w = box.querySelector('.th-b-wurzel .th-kn'); if (!w) { svg.innerHTML = ''; return; }
  // Organigramm statt Kurven (852): keine Linie laeuft durch einen Kasten. Je Reihe eine Verteilerlinie ueber den
  // Aesten; der Stamm zwischen den Reihen liegt in einer Spaltenluecke (Handy: eine Spalte -> Stamm am linken Rand).
  const R = el => { const r = el.getBoundingClientRect(); return { l: r.left - br.left, r: r.right - br.left, t: r.top - br.top, b: r.bottom - br.top, m: (r.left + r.right) / 2 - br.left, el }; };
  const wr = R(w), aeste = [...box.querySelectorAll('.th-b-aeste > .th-ast > .th-kn')].map(R);
  const farbeVon = n => { const kn = themen[n.el.dataset.id]; return farbe(kn ? kn.b : 'neu'); };
  const GRAU = 'var(--t3)';
  let d = '';
  const linie = (pfad, c, dick) => { d += `<path d="${pfad}" stroke="${c}" stroke-width="${dick || 2}"/>`; };
  if (aeste.length) {
    const reihen = []; aeste.forEach(a => { const r = reihen.find(x => Math.abs(x[0].t - a.t) < 3); r ? r.push(a) : reihen.push([a]); });
    reihen.sort((x, y) => x[0].t - y[0].t);
    if (reihen[0].length === 1) {
      // eine Spalte: Stamm am linken Rand, kurze Stiche zu jedem Ast
      const sx = aeste[0].l - 9, letzt = aeste[aeste.length - 1];
      linie(`M${wr.m},${wr.b} V${aeste[0].t - 14} H${sx} V${letzt.t + 18}`, GRAU, 1.6);
      aeste.forEach(a => linie(`M${sx},${a.t + 18} H${a.l}`, farbeVon(a), 2.2));
    } else {
      const r0 = reihen[0].slice().sort((x, y) => x.m - y.m);
      // Luecke zwischen zwei Spalten, die der Mitte des Themas am naechsten liegt
      let gx = (r0[0].r + r0[1].l) / 2;
      for (let i = 0; i + 1 < r0.length; i++) { const g = (r0[i].r + r0[i + 1].l) / 2; if (Math.abs(g - wr.m) < Math.abs(gx - wr.m)) gx = g; }
      reihen.forEach((reihe, ri) => {
        const by = reihe[0].t - 15, xs = reihe.map(a => a.m).concat(ri === 0 ? [wr.m] : [gx]);
        linie(`M${Math.min(...xs)},${by} H${Math.max(...xs)}`, GRAU, 1.6);
        reihe.forEach(a => linie(`M${a.m},${by} V${a.t}`, farbeVon(a), 2.2));
      });
      linie(`M${wr.m},${wr.b} V${reihen[0][0].t - 15}`, GRAU, 1.6);
      if (reihen.length > 1) linie(`M${gx},${reihen[0][0].t - 15} V${reihen[reihen.length - 1][0].t - 15}`, GRAU, 1.6);
    }
  }
  svg.innerHTML = d;
  const off = document.querySelector('.th-offen'); if (off && V._springen) { V._springen = false; try { off.scrollIntoView({ block: 'nearest' }); } catch (x) { } }
}
let _rz = 0;
window.addEventListener('resize', () => { clearTimeout(_rz); _rz = setTimeout(() => { try { if (V.offen && H && H.curPage() === 'notiz') baumLinien(); } catch (x) { } }, 120); });

// ── Bedienung ─────────────────────────────────────────────────────────────────
function neu() { renderThemen(); }
let _sT = 0;
function thSuche(v) { V.suche = String(v || ''); clearTimeout(_sT); _sT = setTimeout(() => { const f = document.activeElement && document.activeElement.classList.contains('th-suche'); neu(); if (f) { const i = document.querySelector('.th-suche'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }, 180); }
function thBias(b) { V.bias = ['all', 'bull', 'neu', 'bear'].includes(b) ? b : 'all'; neu(); }
function thAsset(a) { V.asset = V.asset === a ? null : a; neu(); }
function thAufZu(id) { V.offen = V.offen === id ? null : (istLebend(id) ? id : null); V._springen = !!V.offen; neu(); }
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
    if (k.par) { const w = wurzelVon(k.id); if (w) V.offen = w.id; V.zu.delete(k.par); }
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
    H.save();
  } catch (x) { alert('The example could not be saved: ' + (x && x.message || x)); return; }
  neu();
}

export const TH_WINDOW = { thSuche, thBias, thAsset, thAufZu, thZuAuf, thNeu, thBearbeiten, thEdBias, thEdAsset, thEdAssetDazu, thParWechsel, thSpeichern, thLoeschen, thBeispiel };
Object.assign(window, { thSuche, thBias, thAsset, thAufZu, thZuAuf, thNeu, thBearbeiten, thEdBias, thEdAsset, thEdAssetDazu, thParWechsel, thSpeichern, thLoeschen, thBeispiel });
