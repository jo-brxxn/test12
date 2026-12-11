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

import { ngHtml, ngZeichnen, mmAusThema, ngGeh, ngScrollBox } from './notizgrafik.js';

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
// Nutzer 2026-12-03/04: Karten (Design 4). Die aufklappbare Mindmap (852) auf Wunsch zurueckgenommen ("Ne mach das
// rueckgaengig zu der Karten Design wieder"). KEINE Zaehl-Leisten bull/neutral/bear (Dauerregel, docs/design-system.md).
// Beschreibung eingeklappt hoechstens EINE Zeile, dann "…"; der Titel steht immer ganz.
// 881: Suche/Filter entfernt (nur noch alte Karten zum Uebernehmen).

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
const assetChips = (a, max) => (a || []).slice(0, max || 99).map(x => `<span class="th-as">${e(x)}</span>`).join('') + ((a || []).length > (max || 99) ? `<span class="th-as-mehr">+${a.length - max}</span>` : '');
const biasPille = b => `<span class="th-bp" style="--c:${farbe(b)}">${BL[b]}</span>`;
const quelleLink = k => k.src ? `<a class="th-src" href="${e(k.src)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="${e(k.src)}">${H.icn('link', 12)}<span>Source</span></a>` : '';
const plusKnopf = (id, titel) => `<button type="button" class="th-plus" onclick="event.stopPropagation();thNeu('${j(id)}')" title="${e(titel || 'Add a subtopic')}" aria-label="${e(titel || 'Add a subtopic')}">${H.icn('plus', 13)}</button>`;
const eineZeile = (t, cls) => t ? `<div class="th-1z ${cls || ''}" title="${e(t)}">${e(t)}</div>` : '';

// ── Seite ────────────────────────────────────────────────────────────────────
export function renderThemen() {
  const el = document.getElementById('notizBody'); if (!el) return;
  // 881 (Nutzer 2026-12-11: "unter den Karten die Karten, die sollen entfernt werden, und die 3 bestehenden Karten
  // von mir laesst du erstmal da ... einmalig einfuegen in Worries oder in das andere ... danach ist alles vorbei"):
  // keine Leiste, kein New topic, kein Start-Block mehr. Bestehende Themen nur noch zum einmaligen Uebernehmen -
  // ist keins mehr da, steht auf der Seite nur die Market map.
  const w = wurzeln();
  // 882: Scroll-Lage halten (Nutzer: "immer wenn man irgendwas hinzugefuegt hat ... scrollt das ... ganz nach oben")
  const sc = el.firstElementChild ? ngScrollBox(el.firstElementChild) : null, top = sc ? sc.scrollTop : 0;
  el.innerHTML = ngHtml(H.abInfoBtn('Market map', NG_INFO)) + (w.length ? altHtml(w) : '');
  ngZeichnen();
  if (sc && Math.abs(sc.scrollTop - top) > 1) sc.scrollTop = top;
}
const NG_INFO = ['<b>Tailwinds</b> | what lifts markets, place 1 = most important', '<b>Headwinds</b> | what weighs on them, same ranking', '<b>Bars</b> | the longer, the higher the place', '<b>Assets</b> | own column after the bars', '<b>Upcoming events</b> | your own ranking of what is coming', '<b>Tap a title</b> | jumps to its card · tap a card or event to edit', '<b>Saved</b> | on every device, deleted points go to the Trash']
// ── Alte Themenkarten: nur noch einmalig in die Market map uebernehmen (881) ─────────────────────────
function altHtml(w) {
  return `<div class="th-alt"><div class="th-alt-hd"><b>Older notes</b><span class="ng-gr-n">${w.length}</span><span class="th-alt-s"><i>move each once</i> · then it is gone here</span></div>
    <div class="th-karten">${w.map(karteHtml).join('')}</div></div>`;
}
function kartenKopf(k) {
  return `<div class="ab-tile-hd"><span class="ab-tile-t">${e(k.ti)}</span>${biasPille(k.b)}
    <button type="button" class="th-mini" onclick="thBearbeiten('${j(k.id)}')" title="Edit or delete" aria-label="Edit or delete">${H.icn('edit', 13)}</button></div>`;
}
function karteHtml(k) {
  const ks = kinder(k.id), as = [...new Set([k, ...nachkommen(k.id)].flatMap(x => x.a || []))];
  return `<div class="ab-tile th-karte" style="--c:${farbe(k.b)}">
    ${kartenKopf(k)}
    ${eineZeile(k.tx, 'th-k-x')}
    <div class="th-k-l">${ks.map(c => {
      const gs = nachkommen(c.id).length;
      return `<button type="button" class="th-k-z" style="--c:${farbe(c.b)}" onclick="thBearbeiten('${j(c.id)}')"><span class="th-k-dot"></span><span class="th-k-zt"><b>${e(c.ti)}</b>${eineZeile(c.tx)}</span><span class="th-k-zr">${gs ? `<em>+${gs}</em>` : ''}${e(datumKurz(tagVon(c)))}</span></button>`;
    }).join('') || '<div class="th-leer"><i>No subtopics</i></div>'}</div>
    <div class="th-k-f"><span class="th-k-as">${assetChips(as, 6)}</span></div>
    <div class="th-mv"><span class="th-mv-l">Move to</span><button type="button" class="btn th-mv-b" style="--c:var(--bias-bull)" onclick="thUebernehmen('${j(k.id)}','drv')">Tailwinds</button><button type="button" class="btn th-mv-b" style="--c:var(--bias-bear)" onclick="thUebernehmen('${j(k.id)}','wor')">Headwinds</button></div>
  </div>`;
}
// Thema -> Market-map-Punkt: Titel bleibt, Beschreibung + Unterthemen werden Stichpunkte, Assets aller Knoten.
// Danach liegt das Thema samt Unterthemen im Papierkorb (wiederherstellbar), die neue Karte wird angesprungen.
function thUebernehmen(id, k) {
  const t = istLebend(id) && themen[id]; if (!t || !['drv', 'wor'].includes(k)) return;
  try {
    H.pushU();
    const ns = nachkommen(t.id), jetzt = Date.now();
    const l = [t.tx, ...ns.map(x => x.ti + (x.tx ? ' · ' + x.tx : ''))].map(x => String(x || '').trim()).filter(Boolean).slice(0, 12);
    const nid = mmAusThema(k, { ti: t.ti, l, a: [...new Set([t, ...ns].flatMap(x => x.a || []))] });
    if (!nid) throw new Error('no point created');
    const alle = [t, ...ns].map(x => Object.assign({}, x));
    H.trashAblegen('thema', { wurzel: t.ti, knoten: alle });
    alle.forEach(x => { themen[x.id] = { id: x.id, del: jetzt, t: jetzt }; });
    H.save();
    neu(); setTimeout(() => ngGeh(nid), 60);
  } catch (x) { alert('The note could not be moved: ' + (x && x.message || x)); }
}

// ── Bedienung ─────────────────────────────────────────────────────────────────
function neu() { renderThemen(); }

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
export const TH_WINDOW = { thNeu, thBearbeiten, thEdBias, thEdAsset, thEdAssetDazu, thParWechsel, thSpeichern, thLoeschen, thUebernehmen };
Object.assign(window, { thNeu, thBearbeiten, thEdBias, thEdAsset, thEdAssetDazu, thParWechsel, thSpeichern, thLoeschen, thUebernehmen });
