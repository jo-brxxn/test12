'use strict';
// ══ NOTES DER ASSET-SEITE: DREI KARTEN + ZENTRALBANK (Nutzer 2026-12-06, VERSION-CHECK-861) ══════════
// Nutzer: "Bei der Kategorie Notes haben wir dieses Kartendesign ... genau dieses Thema auch umsetzt in den
// Asset-Notizen ... nur noch diese Karten ... fuer jedes Asset die 3 festen Karten: Inflation, Arbeitsmarkt
// und Wirtschaftswachstum ... unten eine Karte, die den Namen der jeweiligen Zentralbank traegt ... von ganz
// links bis ganz nach rechts ... so wie sie auch schon im Asset selber vorhanden ist ... komplett bearbeitbar
// ... Alles, was da [in den Mindmaps] dazu steht, ergaenzt das einfach als Stichpunkte in den Karten".
// Rueckfragen: das FENSTER der Notes-Karte wird umgebaut (Ordner -> Karten); Zentralbank = DIESELBEN Daten
// wie die Zentralbank-Karte; Nicht-FX = Karten der verknuepften Waehrung (wie bisher die Waehrungsordner);
// "Old in den Papierkorb"; Pinned notes: beim Antippen Loeschen oder "Move to card".
//
// Vorgeschichte: 813 Ordner mit Mindmap, 820 Mindmap zoomen, 824 Waehrungsordner (AUD + Old, feste Aeste
// Inflation / Labour market / Economy). Die Datenform bleibt - die Karten SIND die drei festen Aeste des
// Waehrungsordners fx-<CCY> (Ids b-infl / b-lab / b-eco). Damit stehen alle bisherigen Punkte ohne
// Umschreiben in den Karten. Nicht-FX ohne verknuepfte Waehrung bekommen einen eigenen Ordner as-<ASSET>.
// Punkte ausserhalb der Aeste (eigene Ordner aus 813, Punkte direkt am Ordner) gehen nicht verloren: sie
// stehen in der Karte "Unsorted" und lassen sich per Card-Auswahl einsortieren.
//
// SPEICHERUNG (Regel 1, docs/state-sync.md): notizOrdner = {ordnerId:{id,name,ccy?,assets[],t,del?,p:{punktId:
// {id,par,ti,tx,b,t,fest?,nur?,del?}}}} im snap(). Abgleich je Ordner (neuerer Stempel gewinnt) und je Punkt
// (neuerer Stempel gewinnt) - Geloeschtes bleibt als Marker {del} (check/geloescht.js-Prinzip).
// Loeschen = Papierkorb (Art 'nopunkt'), wiederherstellbar.

let H = null;
const escJH = v => H.escJH(v);
export function ordnerHelfer(h) { H = h; }
export let notizOrdner = {};

// ── Daten ────────────────────────────────────────────────────────────────────
const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const zeit = v => isFinite(+v) && +v > 0 ? +v : 0;
const biasOk = b => b === 'bull' || b === 'bear' ? b : 'neu';
const idOk = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
function punktRein(p) {
  if (!p || !idOk(p.id)) return null;
  if (p.del) return { id: p.id, del: zeit(p.del) || 1, t: zeit(p.t) };
  const r = { id: p.id, par: idOk(p.par) ? p.par : null, ti: txt(p.ti, 120), tx: txt(p.tx, 4000), b: biasOk(p.b), t: zeit(p.t) };
  if (p.fest) r.fest = true;                                                        // fester Ast = Karte
  if (typeof p.nur === 'string' && /^[A-Z0-9._-]{1,15}$/.test(p.nur)) r.nur = p.nur;   // nur bei diesem Asset sichtbar
  return r;
}
function ordnerRein(o) {
  if (!o || !idOk(o.id)) return null;
  const r = { id: o.id, t: zeit(o.t), p: {} };
  if (o.del) { r.del = zeit(o.del) || 1; return r; }
  r.name = txt(o.name, 80) || 'Untitled folder';
  if (typeof o.ccy === 'string' && /^[A-Z]{3}$/.test(o.ccy)) { r.ccy = o.ccy; if (o.alt) r.alt = true; }
  r.assets = Array.isArray(o.assets) ? [...new Set(o.assets.filter(a => typeof a === 'string' && /^[A-Z0-9._-]{1,15}$/.test(a)))] : [];
  Object.values(o.p && typeof o.p === 'object' ? o.p : {}).forEach(p => { const q = punktRein(p); if (q) r.p[q.id] = q; });
  return r;
}
export function noRein(v) {
  const o = {};
  if (v && typeof v === 'object') Object.values(v).forEach(x => { const r = ordnerRein(x); if (r) o[r.id] = r; });
  return o;
}
export function noSetzeAlle(v) { notizOrdner = noRein(v); }
export function noVereinen(lokal, fremd) {
  const a = noRein(lokal), b = noRein(fremd), o = {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach(id => {
    const x = a[id], y = b[id];
    if (!x || !y) { o[id] = x || y; return; }
    const kopf = (y.t || 0) >= (x.t || 0) ? y : x;
    const r = Object.assign({}, kopf, { p: {} });
    if (r.del) { o[id] = { id, del: r.del, t: r.t, p: {} }; return; }
    new Set([...Object.keys(x.p), ...Object.keys(y.p)]).forEach(pid => {
      const px = x.p[pid], py = y.p[pid];
      r.p[pid] = !px ? py : !py ? px : ((py.t || 0) >= (px.t || 0) ? py : px);
    });
    o[id] = r;
  });
  return o;
}
const neuId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ── Die drei Karten (= feste Aeste) ─────────────────────────────────────────────
// [Ast-Id, Kartentitel, Name der Makro-Karte (Automatic bias), Akzentfarbe (ungenutzt), Symbol]. Seit 2026-12-13 tragen die Karten keine
// Farbkante mehr, sondern ein blaues Symbol (Nutzer: "Mach die Farben weg ... Arbeiter ... Linie, die hochgeht ... Zickzack").
const AESTE = [['b-infl', 'Inflation', 'Inflation', '--a-infl', 'tag'], ['b-lab', 'Labour market', 'Labour Market', '--a-lab', 'worker'], ['b-eco', 'Economic growth', 'Economic Growth', '--a-grow', 'trendUp']];
// Symbol-Kachel (Muster des Seitenkopfs .pg-ic, klein) + blasses Wasserzeichen in der Karte.
const symKachel = (ic, gr) => `<span class="sym-k${gr ? ' sym-k-s' : ''}" aria-hidden="true">${H.icn(ic, gr ? 14 : 18)}</span>`;
const symWz = ic => `<span class="no-wm" aria-hidden="true">${H.icn(ic, 96)}</span>`;
const AST_KARTE = Object.fromEntries(AESTE.map(a => [a[0], a[2]]));
// 946 (Nutzer 2026-12-18 Punkt 6: Notizen automatisch Karte zuordnen statt manuell "Move to card"): Stichwort-
// Vorschlag aus Titel + Text, Englisch und Deutsch. Nur ein Vorschlag (vorausgewaehlt, Nutzer bestaetigt mit Save);
// gleich viele Treffer zweier Karten oder keiner = kein Vorschlag. Die Waehrung folgt dem Asset der Notiz (kartenOrdner).
const KARTE_WORTE = {
  'b-infl': ['inflation', 'inflationary', 'disinflation', 'deflation', 'cpi', 'pce', 'ppi', 'hicp', 'core prices', 'price pressure', 'prices', 'breakeven', 'breakevens', 'inflation expectations', 'teuerung', 'preise', 'preisdruck', 'kerninflation', 'verbraucherpreise', 'inflationserwartung', 'inflationserwartungen'],
  'b-lab': ['payroll', 'payrolls', 'nfp', 'unemployment', 'jobless', 'jobs', 'job', 'employment', 'labour', 'labor', 'wage', 'wages', 'hourly earnings', 'claims', 'jolts', 'hiring', 'layoffs', 'participation', 'arbeitsmarkt', 'arbeitslos', 'arbeitslosigkeit', 'arbeitslosenquote', 'loehne', 'löhne', 'lohn', 'beschaeftigung', 'beschäftigung', 'stellen'],
  'b-eco': ['gdp', 'growth', 'pmi', 'ism', 'retail sales', 'industrial production', 'recession', 'consumer confidence', 'sentiment', 'ifo', 'zew', 'housing', 'trade balance', 'exports', 'imports', 'output', 'manufacturing', 'services pmi', 'wachstum', 'konjunktur', 'bip', 'rezession', 'einzelhandel', 'industrieproduktion', 'export', 'exporte', 'verbrauchervertrauen']
};
const KW_RE = Object.fromEntries(Object.entries(KARTE_WORTE).map(([k, l]) => [k, l.map(w => [w, new RegExp('(^|[^\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'iu')])]));
export function karteVorschlag(text) {
  const t = String(text || ''); if (!t.trim()) return null;
  const r = AESTE.map(([id, ti]) => { const w = KW_RE[id].filter(([, re]) => re.test(t)).map(([w]) => w); return { id, ti, w }; }).sort((a, b) => b.w.length - a.w.length);
  if (!r[0].w.length || r[0].w.length === r[1].w.length) return null;
  return r[0];
}
const istAst = id => AESTE.some(a => a[0] === id);
function linkCcy(asset) { if (H.FX.includes(asset)) return asset; if (!H.isNonFx(asset)) return null; const s = H.syms().find(x => x.id === asset); return s ? H.effLinkCcy(s) : null; }
// Ordner der Karten eines Assets: Waehrung -> fx-<CCY> (Nicht-FX mit Verknuepfung: der der Waehrung), sonst as-<ASSET>.
const kartenId = asset => { const lc = linkCcy(asset); return lc ? `fx-${lc}` : `as-${asset}`; };
function kartenOrdner(asset) {
  if (!asset) return null;
  const lc = linkCcy(asset), id = kartenId(asset);
  let o = notizOrdner[id];
  if (!o || o.del) {
    // feste Id -> zwei Geraete legen nie doppelte Ordner an. Ein Loesch-Marker (nur ueber alte Versionen moeglich)
    // wird ueberschrieben: die drei Karten gibt es bei jedem Asset.
    o = notizOrdner[id] = lc ? { id, name: lc, ccy: lc, assets: [lc], t: o && o.del ? Date.now() : 0, p: {} } : { id, name: asset, assets: [asset], t: o && o.del ? Date.now() : 0, p: {} };
  }
  AESTE.forEach(([pid, ti]) => { const q = o.p[pid]; if (!q || q.del || !q.fest) o.p[pid] = { id: pid, par: null, ti, tx: '', b: 'neu', fest: true, t: q && q.del ? Date.now() : 0 }; });
  return o;
}
const alle = o => Object.values(o.p || {}).filter(p => !p.del).sort((a, b) => (a.t0 || a.t) - (b.t0 || b.t) || a.id.localeCompare(b.id));
// Sichtbar fuer ein Asset: Punkte ohne "nur" ueberall, Punkte mit "nur" nur bei diesem Asset.
const punkte = (o, asset) => alle(o).filter(p => !p.nur || p.nur === (asset || _asset));
const gespiegelt = (o, asset) => !!(o && o.ccy && asset && asset !== o.ccy);
function astVon(o, p) { let q = p, n = 0; while (q && q.par && o.p[q.par] && !o.p[q.par].del && n++ < 50) q = o.p[q.par]; return q && q.fest && istAst(q.id) ? q.id : null; }
// Bias aus Sicht des Assets: bei der Waehrung wie gespeichert; beim verknuepften Asset je Karte nach der Regel.
function regelVon(astId, asset) { const s = H.syms().find(x => x.id === asset), r = s ? (H.effDeriveRules(s) || {})[AST_KARTE[astId]] : null; return r === 'inverse' ? 'inverse' : r === 'same' ? 'same' : 'off'; }
function anzeigeB(o, p, asset) {
  if (!gespiegelt(o, asset) || p.nur) return p.b;
  const a = astVon(o, p); if (!a) return p.b;
  return regelVon(a, asset) === 'inverse' ? (p.b === 'bull' ? 'bear' : p.b === 'bear' ? 'bull' : 'neu') : p.b;
}
// Eigene Ordner (813) des Assets - ihre Punkte stehen in "Unsorted".
const eigeneOrdner = asset => Object.values(notizOrdner).filter(o => !o.del && !o.ccy && o.id !== kartenId(asset) && !/^as-/.test(o.id) && (o.assets || []).includes(asset))
  .sort((a, b) => String(a.name).localeCompare(String(b.name)));
function unterbaum(o, id) { const l = alle(o), weg = new Set([id]); let w = true; while (w) { w = false; l.forEach(q => { if (q.par && weg.has(q.par) && !weg.has(q.id)) { weg.add(q.id); w = true; } }); } return weg; }
function schreiben(fn) {
  try { H.pushU(); fn(); H.save(); }
  catch (e) { alert('Could not save: ' + (e && e.message || e)); }
  zeichnen();
}

// ── "Old" in den Papierkorb (Nutzer 2026-12-06: "Old in den Papierkorb") ─────────────────────────
// Einmalig je Geraet und Stand: jeder Punkt aus fx-<CCY>-old wird samt Unterpunkten EIN Papierkorb-Eintrag
// (wiederherstellbar in dieselbe Karte der Waehrung), der Ordner Old wird ein Loesch-Marker. Laeuft nach jedem
// Laden/Abgleich (main.js applySnap); ohne Old-Ordner tut es nichts. true = geaendert (dann speichern).
export function noAltAufraeumen() {
  // ⚠ Ohne Papierkorb (Helfer noch nicht da / Fehler) wird NICHTS geloescht - sonst waeren die Punkte weg.
  if (!H || typeof H.trashAblegen !== 'function') return false;
  let geaendert = false;
  Object.values(notizOrdner).forEach(o => {
    if (!o || o.del || !o.alt) return;
    const l = alle(o).filter(p => !p.fest), da = new Set(l.map(p => p.id)), t = Date.now();
    const eintraege = l.filter(p => !p.par || !da.has(p.par)).map(w => {
      const ids = unterbaum(o, w.id);
      return { o: `fx-${o.ccy}`, ast: astVon(o, w), ti: w.ti || 'Untitled', pts: l.filter(p => ids.has(p.id)).map(p => Object.assign({}, p)), ccy: o.ccy, alt: true };
    });
    try { eintraege.forEach(d => H.trashAblegen('nopunkt', d)); } catch (e) { return; }
    notizOrdner[o.id] = { id: o.id, del: t, t, p: {} };
    geaendert = true;
  });
  return geaendert;
}
// Papierkorb (Art 'nopunkt'): Beschriftung + Wiederherstellen in die Karte (Ordner fehlt -> Karte der Waehrung).
export function noLabel(d) {
  const k = d && AESTE.find(a => a[0] === d.ast);
  return 'Notes · ' + [d && d.ccy, k ? k[1] : null, (d && d.ti) || 'Point'].filter(Boolean).join(' · ') + (d && d.pts && d.pts.length > 1 ? ` (+${d.pts.length - 1})` : '');
}
export function noZurueck(d) {
  if (!d || !Array.isArray(d.pts) || !d.pts.length) return false;
  let o = d.o && notizOrdner[d.o] && !notizOrdner[d.o].del ? notizOrdner[d.o] : null;
  if (!o && d.ccy) o = kartenOrdner(d.ccy);
  if (!o) return false;
  const t = Date.now(), ids = new Set(d.pts.map(p => p.id));
  d.pts.forEach(x => {
    const p = punktRein(Object.assign({}, x, { t })); if (!p || p.del) return;
    if (!p.par || (!ids.has(p.par) && !(o.p[p.par] && !o.p[p.par].del))) p.par = d.ast && o.p[d.ast] ? d.ast : null;
    o.p[p.id] = p;
  });
  if (offen()) zeichnen();
  return true;
}

// ── Karte "Notes" auf der Asset-Seite ───────────────────────────────────────
// Pinned notes oben (821), darunter die drei Karten als Zeilen (keine Zaehl-Leisten, docs/design-system.md 852).
export function ordnerKarteHtml(c, pinnedZeilen, pinnedAnzahl) {
  const e = H.escH, o = kartenOrdner(c.id), l = punkte(o, c.id);
  const n = a => l.filter(p => !p.fest && astVon(o, p) === a).length;
  const zeilen = AESTE.map(([id, ti, , , ic]) => `<button type="button" class="no-kz" onclick="ordnerAuf('${escJH(c.id)}')" title="Open the ${e(ti)} card">
      ${symKachel(ic, 1)}<span class="no-kz-n">${e(ti)}${gespiegelt(o, c.id) ? `<i>linked via ${e(o.ccy)}</i>` : ''}</span><span class="no-kz-c">${n(id)}</span></button>`).join('');
  const summe = AESTE.reduce((s, a) => s + n(a[0]), 0);
  return `<div class="ab-ntile ab-auf no-karte" onclick="abKarteAuf(event,()=>ordnerAuf('${escJH(c.id)}'))" title="Open notes">
    <div class="ab-tile-hd">${H.abTileIcon()}<span class="ab-tile-t">Notes</span><span class="ab-tile-s">${pinnedAnzahl + summe}</span>${H.abInfoBtn('Notes', ['<b>Pinned notes</b> | on top · tap one to edit, delete or <i>Move to card</i>', '<b>Cards</b> | Inflation · Labour market · Economic growth, plus the central bank — tap to open', '<b>Linked assets</b> | show the cards of their currency · colours follow <i>Automatic bias</i>'])}</div>
    <span class="no-kp-t">Pinned notes · ${pinnedAnzahl}</span>
    <div class="ab-nt-add"><button type="button" class="finp ab-nt-neu" onclick="newResNoteForAsset('${escJH(c.id)}')" title="Opens the note window — pinned to ${e(c.name)}">＋ New pinned note on ${e(c.name)}…</button></div>
    <div class="ab-nt-list">${pinnedZeilen || `<div class="ab-nt-empty"><i>Nothing pinned yet</i></div>`}</div>
    <div class="no-kp"><span class="no-kp-t">Cards · 3</span><div class="no-kl">${zeilen}</div></div>
    <div class="ab-goto"><button class="ab-goto-b" onclick="pinHistAuf('${escJH(c.id)}')" title="Unpinned notes of ${e(c.name)}">History →</button></div>
  </div>`;
}

// ── Fenster: drei Karten nebeneinander, darunter die Zentralbank ueber die volle Breite ─────────────
let _asset = null;
export function ordnerAuf(asset) {
  _asset = asset;
  zeichnen(); H.openM('mNotesOrdner');
  const b = document.getElementById('noBody'); if (b) b.scrollTop = 0;
}
function offen() { const ov = document.getElementById('mNotesOrdner'); return !!ov && ov.style.display !== 'none'; }
const biasFarbe = b => b === 'bull' ? H.BC.bull : b === 'bear' ? H.BC.bear : H.BC.neu;
const eineZeile = t => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s ? `<div class="th-1z" title="${H.escH(s)}">${H.escH(s)}</div>` : ''; };
const tagVon = t => t > 9e11 ? new Date(t).toISOString() : '';   // ohne echten Zeitstempel kein "Jan 1, 70"
// Stichpunkte: jede Ebene eine Zeile, Unterpunkte eingerueckt (anders als bei Notes, wo tiefere Ebenen nur als
// "+N" stehen: hier muss JEDER Punkt antippbar bleiben, sonst waeren Unterpunkte aus der Mindmap unerreichbar).
function zeilenHtml(o, wurzeln, asset, kinder, tiefe, seen) {
  const e = H.escH;
  return wurzeln.map(p => {
    if (seen.has(p.id)) return ''; seen.add(p.id);
    return `<button type="button" class="th-k-z no-z${p.nur ? ' no-z-nur' : ''}" style="--c:${biasFarbe(anzeigeB(o, p, asset))};--t:${Math.min(tiefe, 4)}" data-id="${e(p.id)}" onclick="punktBearbeiten('${escJH(o.id)}','${escJH(p.id)}')" title="${p.nur ? 'Only on this asset · tap to edit' : 'Tap to edit'}">
      <span class="th-k-dot"></span><span class="th-k-zt"><b>${e(p.ti || 'Untitled')}</b>${eineZeile(p.tx)}</span><span class="th-k-zr">${e(H.datumKurz(tagVon(p.t)))}</span></button>`
      + zeilenHtml(o, kinder[p.id] || [], asset, kinder, tiefe + 1, seen);
  }).join('');
}
function kinderVon(l) { const k = {}; l.forEach(p => { if (p.par) (k[p.par] = k[p.par] || []).push(p); }); return k; }
function karteHtml(o, [id, ti, , , ic], asset) {
  const e = H.escH, l = punkte(o, asset).filter(p => !p.fest), kinder = kinderVon(l);
  const eigen = l.filter(p => astVon(o, p) === id);
  const r = gespiegelt(o, asset) ? regelVon(id, asset) : null;
  const letzt = Math.max(0, ...eigen.map(p => p.t || 0));
  return `<div class="ab-tile th-karte no-k" data-ast="${id}">${symWz(ic)}
    <div class="ab-tile-hd">${symKachel(ic)}<span class="ab-tile-t">${e(ti)}</span>${r === 'inverse' ? `<span class="no-inv" title="For this asset the card reads inverse: colours are flipped against the ${e(o.ccy)} view">inverse</span>` : ''}<span class="ab-tile-s">${eigen.length}</span></div>
    <div class="th-k-l">${zeilenHtml(o, kinder[id] || [], asset, kinder, 0, new Set()) || '<div class="th-leer"><i>No points yet</i></div>'}</div>
    <div class="th-k-f"><button type="button" class="btn th-k-add" onclick="punktNeu('${id}')">${H.icn('plus', 13)}<span>Point</span></button></div>
    ${/* Zeile immer da: sonst sitzt "+ Point" der leeren Karte tiefer als bei den Nachbarn (Regel "nebeneinander = gleiche Mitte") */''}<div class="th-k-u"><span>${letzt ? `Updated ${e(H.datumKurz(tagVon(letzt)))}` : '<i>Nothing yet</i>'}</span></div>
  </div>`;
}
// Punkte ohne Karte: direkt am Waehrungsordner (alte "New branch") und die eigenen Ordner aus 813.
function unsortiertHtml(o, asset) {
  const e = H.escH, gruppen = [];
  const ohne = (q) => { const l = punkte(q, asset).filter(p => !p.fest), da = new Set(l.map(p => p.id)), k = kinderVon(l); return { l, k, w: l.filter(p => !astVon(q, p) && (!p.par || !da.has(p.par))) }; };
  const a = ohne(o); if (a.w.length) gruppen.push([o, a]);
  eigeneOrdner(asset).forEach(q => { const b = ohne(q); if (b.w.length) gruppen.push([q, b]); });
  if (!gruppen.length) return '';
  return `<div class="ab-tile th-karte no-k no-unsort">${symWz('folder')}
    <div class="ab-tile-hd">${symKachel('folder')}<span class="ab-tile-t">Unsorted</span><span class="ab-tile-s">${gruppen.reduce((s, g) => s + g[1].l.filter(p => !astVon(g[0], p)).length, 0)}</span></div>
    <div class="no-u-hw"><i>Points without a card</i> · tap one and pick a <b>Card</b></div>
    ${gruppen.map(([q, g]) => `<div class="no-u-g"><span class="no-kp-t">${e(q.name)}</span><div class="th-k-l">${zeilenHtml(q, g.w, asset, g.k, 0, new Set())}</div></div>`).join('')}
  </div>`;
}
function zeichnen() {
  if (H.curPage() === 'cur') { try { H.renderDetail(); } catch (e) { } }
  fensterZeichnen();
}
export function fensterZeichnen() {
  if (!_asset) return;
  const el = document.getElementById('noBody'); if (!el) return;
  const e = H.escH, c = H.syms().find(s => s.id === _asset), o = kartenOrdner(_asset);
  const sumPkt = punkte(o, _asset).filter(p => !p.fest && astVon(o, p)).length;
  const t = document.getElementById('noTitel'); if (t) t.textContent = 'Notes · ' + (c ? c.name : _asset);
  const sub = document.getElementById('noSub'); if (sub) sub.textContent = `3 cards · ${sumPkt} point${sumPkt === 1 ? '' : 's'}`;
  const link = gespiegelt(o, _asset) ? `<div class="no-link"><span class="no-share-l">Linked via</span><b>${e(o.ccy)}</b><span>· your points here stay on <b>${e(c ? c.name : _asset)}</b> · colours as set in <i>Automatic bias</i></span></div>` : '';
  const zb = c ? H.zbKarte(c) : '';
  const scroll = el.scrollTop;
  el.innerHTML = `${link}<div class="no-karten">${AESTE.map(a => karteHtml(o, a, _asset)).join('')}${unsortiertHtml(o, _asset)}<div class="no-zb">${zb}</div></div>`;
  el.scrollTop = scroll;
}
// Sprung aus dem Fenster (Go to … der Zentralbank-Karte) schliesst das Fenster
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#noBody .ab-goto-b') && offen()) H.closeM('mNotesOrdner'); });

// ── Punkt-Fenster ────────────────────────────────────────────────────────────
// _ord = Ordner des bearbeiteten Punkts (bei "Unsorted" ein eigener Ordner), _pt = Punkt-Id, _pinId = Pinned note.
let _pt = null, _ord = null, _pinId = null, _bias = 'neu', _art = 'neu', _nurLesen = false;
export function punktNeu(ast) {
  const o = kartenOrdner(_asset); if (!o) return;
  _pt = null; _pinId = null; _nurLesen = false; _ord = o.id;
  punktFenster({ ti: '', tx: '', b: 'neu', par: null }, istAst(ast) ? ast : 'b-infl');
}
// Gespiegelte Punkte der Waehrung sind beim verknuepften Asset nur zu lesen (Nutzer 824: eigene Punkte "stehen dann nur bei Gold").
export function punktBearbeiten(ordnerId, id) {
  const o = notizOrdner[ordnerId], p = o && o.p[id]; if (!p || p.del) return;
  if (p.fest) { punktNeu(id); return; }
  _pt = id; _ord = ordnerId; _pinId = null; _nurLesen = gespiegelt(o, _asset) && !p.nur;
  punktFenster(Object.assign({}, p, { b: anzeigeB(o, p, _asset), par: istAst(p.par) ? null : p.par }), astVon(o, p) || '');
}
// Pinned note -> Punkt einer Karte (aus dem Notizfenster, Knopf "Move to card"). Uebernimmt die Felder, wie sie
// gerade im Notizfenster stehen; die Notiz verlaesst danach Pinned (landet in der History, geht nicht verloren).
export function karteEinsortieren(noteId, asset, vorlage) {
  if (!asset || !vorlage) return;
  _asset = asset;
  const o = kartenOrdner(asset); if (!o) return;
  _pt = null; _pinId = noteId; _nurLesen = false; _ord = o.id;
  const vs = karteVorschlag((vorlage.ti || '') + ' ' + (vorlage.tx || ''));
  punktFenster({ ti: vorlage.ti || '', tx: vorlage.tx || '', b: biasOk(vorlage.b === 'sbull' ? 'bull' : vorlage.b === 'sbear' ? 'bear' : vorlage.b), par: null }, vs ? vs.id : 'b-infl', vs);
}
function punktFenster(p, karte, vs) {
  const e = H.escH, g = id => document.getElementById(id);
  { const h = g('noPtVs'); if (h) { h.hidden = !(vs && _pinId); h.innerHTML = vs && _pinId ? `Suggested from the text · <b>${e(vs.ti)}</b> <i>${e(vs.w.slice(0, 3).join(', '))}</i>` : ''; } }
  _bias = biasOk(p.b); _art = p.par ? 'ast' : 'neu';
  const oz = notizOrdner[_ord];
  g('noPtTitel').textContent = _nurLesen ? `From ${oz.ccy} · read only` : _pt ? 'Edit point' : _pinId ? 'Move pinned note to a card' : 'New point';
  ['noPtTi', 'noPtTx'].forEach(i => { g(i).readOnly = _nurLesen; });
  document.querySelectorAll('#mNoPunkt .no-seg button').forEach(b => { b.disabled = _nurLesen; });
  g('noPtPar').disabled = _nurLesen; g('noPtKarte').disabled = _nurLesen;
  const sv = document.querySelector('#mNoPunkt .m-btns .btn.g'); if (sv) sv.hidden = _nurLesen;
  g('noPtTi').value = p.ti || ''; g('noPtTx').value = p.tx || '';
  // "Unsorted" nur als Auswahl, solange der Punkt dort steht - neue Punkte gehoeren immer in eine Karte.
  g('noPtKarte').innerHTML = (karte ? '' : '<option value="">Unsorted · no card</option>') + AESTE.map(([id, ti]) => `<option value="${id}">${e(ti)}</option>`).join('');
  g('noPtKarte').value = karte || '';
  g('noPtDel').hidden = !_pt || _nurLesen;
  parListe(p.par);
  segZeichnen();
  H.openM('mNoPunkt'); H.guardArm('mNoPunkt');
  setTimeout(() => { try { g('noPtTi').focus(); } catch (x) { } }, 60);
}
// Ziel: gewaehlte Karte -> Kartenordner des Assets; "Unsorted" -> bleibt im eigenen Ordner.
function ziel() { const k = document.getElementById('noPtKarte').value; return { k, o: k ? kartenOrdner(_asset) : notizOrdner[_ord] }; }
function parListe(gewaehlt) {
  const sel = document.getElementById('noPtPar'); if (!sel) return;
  const { k, o } = ziel();
  const weg = _pt && o && o.id === _ord ? unterbaum(o, _pt) : new Set();
  const l = o ? punkte(o, _asset).filter(p => !p.fest && !weg.has(p.id) && (astVon(o, p) || '') === k) : [];
  const tiefe = p => { let n = 0, q = p; while (q && q.par && o.p[q.par] && !o.p[q.par].fest && n < 20) { q = o.p[q.par]; n++; } return n; };
  sel.innerHTML = l.map(p => `<option value="${H.escH(p.id)}"${p.id === gewaehlt ? ' selected' : ''}>${'– '.repeat(tiefe(p))}${H.escH(p.ti || 'Untitled')}</option>`).join('');
  if (!l.length) _art = 'neu';
  document.getElementById('noPtArtAst').disabled = !l.length || _nurLesen;
}
function segZeichnen() {
  document.querySelectorAll('#noPtBias button').forEach(b => b.classList.toggle('on', b.dataset.v === _bias));
  document.getElementById('noPtArtNeu').classList.toggle('on', _art === 'neu');
  document.getElementById('noPtArtAst').classList.toggle('on', _art === 'ast');
  document.getElementById('noPtPar').hidden = _art !== 'ast';
}
export function punktBias(b) { _bias = biasOk(b); segZeichnen(); }
export function punktArt(a) { _art = a === 'ast' ? 'ast' : 'neu'; segZeichnen(); }
export function punktKarteWechsel() { parListe(null); segZeichnen(); }
// Fuer den Eingabe-Schutz (MODAL_GUARD_TABELLE): Bias, Karte und Platz zaehlen wie Felder.
export function punktZustand() { return _bias + '|' + _art + '|' + (document.getElementById('noPtPar') || {}).value + '|' + (document.getElementById('noPtKarte') || {}).value; }
export function punktSpeichern() {
  if (_nurLesen) return;
  const ti = document.getElementById('noPtTi').value.trim(), tx = document.getElementById('noPtTx').value.trim();
  if (!ti) { alert('Please enter a title.'); return; }
  const { k, o } = ziel();
  if (!o) { alert('Please choose a card.'); return; }
  const par = _art === 'ast' ? (document.getElementById('noPtPar').value || null) : (k || null);
  const pinId = _pinId, quelle = notizOrdner[_ord];
  // Beim verknuepften Asset angelegt -> "nur" dieses Asset, Bias aus seiner Sicht (keine Drehung).
  const nur = gespiegelt(o, _asset) ? _asset : null;
  schreiben(() => {
    const t = Date.now(), daten = { ti: ti.slice(0, 120), tx: tx.slice(0, 4000), b: _bias, par, t };
    if (_pt && quelle && quelle.p[_pt] && quelle.id !== o.id) {
      // Aus "Unsorted" eines eigenen Ordners in eine Karte: Punkt samt Unterpunkten umziehen (gleiche Ids).
      unterbaum(quelle, _pt).forEach(id => {
        const q = Object.assign({}, quelle.p[id], { t }, id === _pt ? daten : {});
        if (nur) q.nur = nur;
        o.p[id] = q; quelle.p[id] = { id, del: t, t };
      });
    } else if (_pt && o.p[_pt]) Object.assign(o.p[_pt], daten);
    else { const id = neuId('np'); o.p[id] = Object.assign({ id }, daten); if (nur) o.p[id].nur = nur; }
    if (pinId) H.pinEntfernen(pinId);
  });
  H.guardArm('mNoPunkt'); H.closeM('mNoPunkt');
}
export function punktLoeschen() {
  const o = notizOrdner[_ord], p = o && o.p[_pt]; if (!p || p.fest || _nurLesen) return;
  const k = punkte(o).filter(q => q.par === p.id).length;
  if (!confirm(`Delete "${p.ti || 'Untitled'}"?${k ? ` Its ${k} sub-point${k > 1 ? 's move' : ' moves'} up one level.` : ''} It goes to the Trash for 30 days.`)) return;
  schreiben(() => {
    const t = Date.now();
    H.trashAblegen('nopunkt', { o: o.id, ast: astVon(o, p), ti: p.ti || 'Untitled', pts: [Object.assign({}, p)], ccy: o.ccy || null });
    punkte(o).forEach(q => { if (q.par === p.id) { q.par = p.par || null; q.t = t; } });
    o.p[p.id] = { id: p.id, del: t, t };
  });
  H.guardArm('mNoPunkt'); H.closeM('mNoPunkt');
}
// Inline-Handler (onclick) brauchen die Funktionen am window.
Object.assign(window, { ordnerAuf, punktNeu, punktBearbeiten, punktBias, punktArt, punktKarteWechsel, punktSpeichern, punktLoeschen });
export const ORDNER_WINDOW = { ordnerAuf, punktNeu, punktBearbeiten, punktBias, punktArt, punktKarteWechsel, punktSpeichern, punktLoeschen };
export { offen as ordnerOffen };
