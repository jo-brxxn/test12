'use strict';
// ══ GROSSER PREISCHART (Nutzer 2026-11-27, VERSION-CHECK-825) ════════════════
// Nutzer: "unten rechts Open Preischart ... dann oeffnet sich das Fenster und der Preischart ist da
// einfach nochmal groesser dargestellt. Also praktisch wie Trading View ... schoener gemacht mit der
// Skala ... komplett interaktiv ... Ich brauche ... die ganzen Analyse-Sachen [nicht] ... ueberleg dir
// noch ein paar Sachen ... Bau die direkt ein. Mach Vorschlag 1 bis 5 ... in dem kleinen Preischart ...
// nicht mehr die Marker ... die sollen nur noch in dem grossen Chart drin sein, damit man die dort
// besser anordnen kann".
// Canvas statt des gestreckten Karten-SVGs (240x100, preserveAspectRatio none): scharfe Achsen, freies
// Zoomen/Verschieben. DIESELBEN Daten wie die Karte: tagesKerzen(preisReiheAnzeige), EMA 1D/4H samt
// Neutralband (abTrendOverlayDaten, Schalter der Karte), Gameplan-Linien (gpNiveaus), eigene Marker =
// research.notes mit pm (wie bisher, nur jetzt hier gezeichnet und verschoben).
// Bedienung: Ziehen = verschieben, Rad/zwei Finger = zoomen, Preisachse ziehen = strecken, Doppeltipp = zurueck.
// Vorschlaege (Nutzer entscheidet spaeter, was bleibt):
//   V1 Legende wie TradingView (O/H/L/C, Veraenderung, EMA-Werte) unter dem Fadenkreuz
//   V2 letzter Kurs: gestrichelte Linie + Preisschild an der Achse
//   V3 Releases des Tages in der Legende (Striche an der Zeitachse entfernt 830)
//   V4 Log-Skala + "Auto" (Preisachse zurueck)
//   V5 Tastatur (<- -> Kerze, + - Zoom, Pos1 letzter Kurs) + Bild speichern (PNG)
//
// ── INSTANZEN (2026-11-28, VERSION-CHECK-827) ───────────────────────────────
// Nutzer: "in den Insights eine Kategorie namens Charts ... Vollbild Trading View Chart und man kann da
// alle Assets auswaehlen ... Euro, USD auswaehlt, sieht man ... die Marker von Euro, aber auch von USD"
// und "ueberall, wo man ein Chart sieht, soll dieses Design sein". Deshalb EIN Chart je Behaelter
// (Element mit data-gc): das Fenster mPreisGross ist einer davon, die Seite Charts ein zweiter, spaeter
// Price-Karte und Journal. Alle Elemente werden ueber Klassen IM Behaelter gefunden, nie ueber feste IDs
// (die IDs im Fenster bleiben nur fuer die Waechter stehen).
// Quelle = Asset-ID ('GOLD', 'EUR' = Korb) ODER FX-Paar 'EUR/USD' (preisPaarReihe, nur Schlusskurse).
// Paar: Marker BEIDER Waehrungen (pm.a = Basis oder Quote), Releases beider, keine EMA/Gameplan-Linien
// (die gehoeren zum Korb). Fremde Marker (Notiz einer Waehrung im Paar-Chart) haben eine Preislage im
// Korb-Raum - im Paar stehen sie deshalb an fester Hoehe ueber der Kerze und lassen sich nicht ziehen
// (Ziehen wuerde die Lage im Korb-Chart ueberschreiben). Neue Marke im Paar: Waehrung im Fenster waehlen,
// gespeichert ohne Preislage (bp), damit sie im Korb-Chart an fester Hoehe steht.

let H = null;
export function gcHelfer(h) { H = h; }

const AX_R = 72, AX_B = 30;
// 931 Marker-Ebenen (Nutzer 2026-12-17: "Grob ... laengere Bewegungen ... Detailliert ... Mittel, ungefaehr alle 4 Tage
// ein Marker ... in den Charts umschaltbar"). Eigene Marker (ohne Ebene) stehen auf jeder Ebene.
const EBENEN = [['grob', 'Coarse', 'Markers for the longer moves - one per swing'], ['mittel', 'Medium', 'About one marker every 4 days'], ['detail', 'Detail', 'One marker per day']];
const ebeneOk = (n, st) => !n.pm.st || n.pm.st === st;
const RANGES = [['3M', 63], ['6M', 126], ['1Y', 252], ['3Y', 756], ['MAX', Infinity]];
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888';
const kl = (v, a, b) => Math.max(a, Math.min(b, v));
function schritt(span, n) { const roh = span / n, p = Math.pow(10, Math.floor(Math.log10(roh))), f = roh / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
const zahl = v => { const a = Math.abs(v); return a >= 10000 ? v.toFixed(0) : a >= 100 ? v.toFixed(2) : a >= 1 ? v.toFixed(3) : v.toFixed(4); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const INST = new Map();    // Behaelter-Element -> Instanz
let AKTIV = null;          // zuletzt bediente Instanz (Tastatur, Knoepfe ohne Element)
let MK = null;             // Instanz, deren Marke gerade im Fenster mGcMark steht
// ── NOTIZEN: VARIANTE 4 FEST (Nutzer 2026-12-11, VERSION-CHECK-888) ──────────────────────────────────────
// Aus den 5 Prototypen (863) gewaehlt: "Ich moechte dort die aktuelle Variante ... dass die final umgesetzt wird.
// ... die ganzen Marker ... stehen immer noch im Chart ... die Ausfuehrungen davon. Das soll aber komplett ueber dem
// Chart stehen und komplett unter dem Chart bei den Bearish-Sachen". Daher:
//   - Kaesten (Text) in eigenen Baendern AUSSERHALB der Chartflaeche: oben Basis/bullish+neutral, unten (unter der
//     Zeitachse) Quote/bearish; gleich breite, gleich hohe Kaesten in festen Spalten, Titel rechts
//   - in der Chartflaeche nur die Nummern-Kreise am oberen/unteren Rand + gestrichelte Linie zur Kerze
//   - Schalter "Notes layout", freie Anordnung (Ziehen) und die Varianten 1/2/3/5 entfernt; Tipp = Notizfenster
const mkOffen = () => { const m = document.getElementById('mGcMark'); return !!m && m.style.display !== 'none'; };
const handy = () => { try { return matchMedia('(max-width:700px)').matches; } catch (e) { return false; } };
const paarTeile = q => String(q || '').includes('/') ? String(q).split('/') : null;

// Kopf (Nutzer 828): EINE Zeile - Titel, die Zeit als EINE Pille (gemeinsamer Grund, aktive Zeit als Kapsel),
// Auto / + Mark / Save image als schlichte Textknoepfe, im Fenster Close ganz rechts (keine eigene Zeile darunter).
// Keine Bedienhinweise mehr unter dem Chart.
export function gcKopfHtml(schliessen) {
  return `<div class="gc-leiste"><span class="gc-seg" role="group" aria-label="Time range">${RANGES.map(r => `<button type="button" data-r="${r[0]}" onclick="gcBereich('${r[0]}',this)">${r[0]}</button>`).join('')}</span>
      <span class="gc-tools"><button type="button" class="gc-k gc-k-auto on" onclick="gcAuto(this)" aria-pressed="true" title="Price scale follows the candles - tap after stretching it">Auto</button>
      <button type="button" class="gc-k gc-k-ema" data-ema="d" onclick="gcEma('d',this)" aria-pressed="true" title="Show or hide the daily EMA20 with its neutral band">EMA 1D</button><button type="button" class="gc-k gc-k-ema" data-ema="h" onclick="gcEma('h',this)" aria-pressed="true" title="Show or hide the 4-hour EMA with its neutral band">EMA 4H</button>
      <button type="button" class="gc-k gc-k-vgl" onclick="gcVgl(this)" aria-haspopup="true" title="Add up to 2 prices as lines - the same list as the price card">＋ Compare</button>
      <span class="gc-seg gc-ebene" role="group" aria-label="Marker level">${EBENEN.map(e => `<button type="button" data-st="${e[0]}" onclick="gcEbeneKlick('${e[0]}',this)" title="${e[2]}">${e[1]}</button>`).join('')}</span>
      <span class="gc-mark-w"><button type="button" class="gc-k gc-k-mark" onclick="gcMark(this)" title="Mark a day: move the black line onto a candle, then tap">＋ Mark</button><button type="button" class="gc-k gc-k-span" onclick="gcSpanne(this)" hidden title="Mark a time span: tap the first candle, then the second">Time span</button></span>
      <button type="button" class="gc-k" onclick="gcBild(this)" title="Save the chart as an image (PNG)">Save image</button></span>
      ${schliessen ? `<button type="button" class="btn gc-zu" onclick="closeM('${schliessen}')">Close</button>` : ''}</div>`;
}
/** Markup eines Charts (Kopf + Flaeche) - fuer jede Seite gleich. */
export function gcBoxHtml(wer, extraKopf) {
  return `<div class="gc-box" data-gc="${wer}">
    <div class="gc-hd"><h3 class="gc-titel">Price</h3>${extraKopf || ''}${gcKopfHtml(null)}</div>
    <div class="gc-flaeche"><canvas></canvas><div class="gc-marker"></div><div class="gc-leg"></div></div>
  </div>`;
}

function erstellen(root) {
  const E = { root, f: root.querySelector('.gc-flaeche'), cv: root.querySelector('.gc-flaeche canvas'), M: root.querySelector('.gc-marker'),
    L: root.querySelector('.gc-leg'), leiste: root.querySelector('.gc-leiste'), titel: root.querySelector('.gc-titel'),
    auto: root.querySelector('.gc-k-auto'), mark: root.querySelector('.gc-k-mark') };
  // Notiz-Baender ueber und unter der Chartflaeche (888) - in Fenster und Seite gleich
  // 902 (Nutzer 2026-12-11: "die Marker in den Chart wieder integriert also nicht direkt an die Linien sondern wie
  // gerade aber oben und unten im Chart"): die Baender liegen IN der Chartflaeche - oben unter der Legende, unten ueber
  // der Zeitachse; plan() reserviert ihren Platz (S.pT/S.pB), die Kerzen stehen nur dazwischen.
  if (E.f && !root.querySelector('.gc-bo')) { const d = document.createElement('div'); d.className = 'gc-band gc-bo'; d.hidden = true; E.f.appendChild(d); }
  if (E.f && !root.querySelector('.gc-bu')) { const d = document.createElement('div'); d.className = 'gc-band gc-bu'; d.hidden = true; E.f.appendChild(d); }
  E.BO = root.querySelector('.gc-bo'); E.BU = root.querySelector('.gc-bu');
  // 906 (Nutzer 2026-12-12): "die Ereignisse ... werden durch die Bullish-Faktoren teilweise verdeckt. Entfern die da und
  // ich mache dafuer lieber die Next-Up-Karte mit genau den gleichen Funktionen ... links neben den Chart. Das heisst, der
  // Chart muss ein bisschen kleiner gemacht werden." -> Spalte wie in der Price-Karte (.pk-col), Releases nicht mehr in
  // der Legende. Ohne Kreuz: Next up; Kreuz auf einem Tag: die Releases dieses Tages.
  // 909 (Nutzer 2026-12-12: "das war zu viel. Mach doch den Chart wieder komplett gross. Und pack die [Karte] einfach ganz
  // links in den Chart rein. Auf die Kerzen drauf, ist egal ... der frueheste Marker, der gezeigt wird, [ist] von maximal
  // der Kerze, die gerade noch zu sehen ist, an der Box dran"): die Spalte liegt IN der Flaeche (links, Kerzenzone),
  // sichtbare() zeigt nur Notizen, deren Kerze rechts der Box steht.
  if (E.f && !root.querySelector('.gc-spalte')) { const sp = document.createElement('div'); sp.className = 'pk-col pk-scroll gc-spalte'; E.f.appendChild(sp); }
  E.SP = root.querySelector('.gc-spalte'); E.span = root.querySelector('.gc-k-span'); E.vgl = root.querySelector('.gc-k-vgl');
  const S = { q: null, paar: null, kz: [], ov: [], ovIdx: [], niv: [], rel: {}, notes: [], idx: new Map(), i0: 0, i1: 0, manY: false, yLo: 0, yHi: 1, log: false,
    hov: -1, hy: null, w: 0, h: 0, dpr: 1, pT: 0, pB: 0, legH: 26, vp: null, mark: null, start: null, einheit: '', aktiv: null, markBias: 'neu', markAsset: null, vgl: [], spKey: '' };

  // ── Daten ──────────────────────────────────────────────────────────────────
  function laden() {
    const q = S.q, P = S.paar;
    if (P) {
      S.kz = H.tagesKerzen(H.preisPaarReihe(q) || [], P[0]) || [];
      S.ov = []; S.niv = [];
      const rel = {};
      P.forEach(c => { let r = {}; try { r = H.pkReleases(c) || {}; } catch (e) { }
        Object.keys(r).forEach(d => { (rel[d] = rel[d] || []).push(...(r[d] || []).map(x => Object.assign({}, x, { n: c + ' ' + x.n }))); }); });
      S.rel = rel;
      // Gruppen-Marker (gleicher Treiber, pm.g) im Paar nur einmal - als Marker der Basis
      const st = H.gcEbene(), gs = new Set();
      S.notes = H.resNotes().filter(n => n && n.pm && P.includes(n.pm.a) && n.pm.d && ebeneOk(n, st))
        .sort((x, y) => (x.pm.a === P[0] ? 0 : 1) - (y.pm.a === P[0] ? 0 : 1))
        .filter(n => !n.pm.g || (gs.has(n.pm.g) ? false : (gs.add(n.pm.g), true)));
      S.einheit = '';
    } else {
      S.kz = H.tagesKerzen(H.preisReiheAnzeige(q) || [], q) || [];
      const lin = String(H.abTrendLinien() || '').split(',').filter(Boolean);
      try { S.ov = H.abTrendOverlayDaten(q, S.kz, lin) || []; } catch (e) { S.ov = []; }
      try { S.niv = H.gpNiveaus(q) || []; } catch (e) { S.niv = []; }
      try { S.rel = H.pkReleases(q) || {}; } catch (e) { S.rel = {}; }
      const st = H.gcEbene();
      S.notes = H.resNotes().filter(n => n && n.pm && n.pm.a === q && n.pm.d && ebeneOk(n, st));
      S.einheit = H.YIELD_CCY[q] ? '%' : '';
    }
    // 906 Compare: dieselbe Liste wie die Price-Karte (pkVglListe je Asset), als Linien. Nur Einzel-Asset (kein Paar).
    S.vgl = [];
    if (!P) try { const keys = H.pkVglListe(q) || [], nm = H.preisNamen ? H.preisNamen() : new Map();
      keys.forEach((k, i) => { const dd = H.preisDaten(k, null, null, 'linie'); if (dd && dd.kz && dd.kz.length > 1) S.vgl.push({ k, t: nm.get(k) || k.replace(/^(p|pair):/, ''), col: (c0 => c0.startsWith('var(') ? css(c0.slice(4, -1)) : c0)(H.PREIS_FARBEN[(i + 3) % H.PREIS_FARBEN.length]) /* wie die Karte: nicht die Kerzenfarben, nicht Violett (= EMA 4H) */, m: new Map(dd.kz.map(z => [z.d, z.c])), einheit: dd.einheit || '' }); }); } catch (e) { S.vgl = []; }
    S.ovIdx = S.ov.map(o => ({ k: o.k, m: new Map(o.pkte.map(p => [p.d, p])) }));
    S.idx = new Map(S.kz.map((c, i) => [c.d, i]));
  }
  function naechster(d) {
    if (S.idx.has(d)) return S.idx.get(d);
    let lo = 0, hi = S.kz.length - 1; if (hi < 0) return -1;
    if (d <= S.kz[0].d) return 0; if (d >= S.kz[hi].d) return hi;
    while (lo < hi) { const m = (lo + hi) >> 1; if (S.kz[m].d < d) lo = m + 1; else hi = m; }
    return lo;
  }
  const offen = () => !!E.f && E.f.clientWidth > 0 && E.f.getClientRects().length > 0;
  function titelText() {
    if (S.paar) return S.q;
    const c = H.syms().find(s => s.id === S.q);
    return H.FX.includes(S.q) ? H.korbName(S.q) : (c ? c.name : S.q);
  }
  /** Quelle setzen und neu aufbauen. tage = Startzeitraum in Kalendertagen (null = alles). */
  function setzen(q, tage) {
    S.q = q; S.paar = paarTeile(q); S.manY = false; S.hov = -1; S.mark = null;
    try { if (!S.paar && !H.FX.includes(q)) H.kerzenArchivBei(q, null); } catch (e) { }
    try { H.markerLaden(S.paar || [q]); } catch (e) { }   // 931: Marker-Datei(en) erst jetzt holen
    laden();
    const wochenende = !S.paar && S.kz.length > 2 && H.kerzenWochenende(q);
    // Handy (Nutzer 828, per Rueckfrage): Start mit 3M - bei 1Y auf 390 px nur noch Striche statt Kerzen
    if (handy()) tage = 90;
    bereich(tage == null ? Infinity : Math.round(tage * (wochenende ? 1 : 5 / 7)));
    S.aktiv = tage == null ? 'MAX' : ({ 90: '3M', 182: '6M', 365: '1Y', 1095: '3Y' })[tage] || null;   // Pille zeigt den Startbereich
    if (E.titel) E.titel.textContent = titelText() + ' · Price';
    knoepfe();
    requestAnimationFrame(() => { groesse(); zeichnen(); });
    // Aelteres Kerzen-Archiv kommt nach - einmal nachladen, ohne die Ansicht zu verschieben
    let n = 0; const t = setInterval(() => { n++; if (S.q !== q || !offen()) { if (n > 2) clearInterval(t); return; }
      const alt = S.kz.length; laden(); if (S.kz.length !== alt) { const d = S.kz.length - alt; S.i0 += d; S.i1 += d; zeichnen(); } if (n > 8) clearInterval(t); }, 1000);
  }
  function bereich(nKerzen) {
    const n = S.kz.length; if (!n) return;
    const k = Math.min(n, isFinite(nKerzen) ? nKerzen : n);
    S.i1 = n - 1 + Math.max(2, k * 0.04); S.i0 = S.i1 - k - Math.max(2, k * 0.04) + 1;
    S.start = { i0: S.i0, i1: S.i1 }; S.manY = false;
  }
  function knoepfe() {
    if (E.leiste) E.leiste.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === S.aktiv));
    // Auto zeigt seinen Zustand (Nutzer 828: "faerbt sich die Taste irgendwie nicht"): an = Preisachse folgt den Kerzen
    if (E.auto) { E.auto.classList.toggle('on', !S.manY); E.auto.setAttribute('aria-pressed', String(!S.manY)); }
    // EMA-Schalter (Nutzer 2026-12-02): derselbe gesyncte Zustand wie die Price-Karte (abTrendLinien); im Paar kein EMA
    if (E.leiste) { const an = String(H.abTrendLinien() || '').split(','); E.leiste.querySelectorAll('[data-ema]').forEach(b => { const on = an.includes(b.dataset.ema); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.hidden = !!S.paar; }); }
    if (E.leiste) { const st = H.gcEbene(); E.leiste.querySelectorAll('[data-st]').forEach(b => { b.classList.toggle('on', b.dataset.st === st); b.setAttribute('aria-pressed', String(b.dataset.st === st)); }); }
    if (E.mark) { E.mark.classList.toggle('on', !!S.mark); E.mark.textContent = S.mark ? '✕ Cancel' : '＋ Mark'; }
    if (E.span) { E.span.hidden = !S.mark; E.span.classList.toggle('on', !!(S.mark && S.mark.span)); E.span.setAttribute('aria-pressed', String(!!(S.mark && S.mark.span))); }
    if (E.vgl) { E.vgl.hidden = !!S.paar || !H.vglMoeglich(S.q); E.vgl.classList.toggle('on', S.vgl.length > 0); }
  }

  // ── Geometrie ──────────────────────────────────────────────────────────────
  function groesse() {
    if (!E.f || !E.cv) return;
    S.dpr = window.devicePixelRatio || 1; S.w = E.f.clientWidth; S.h = E.f.clientHeight;
    E.cv.width = Math.round(S.w * S.dpr); E.cv.height = Math.round(S.h * S.dpr);
    E.cv.style.width = S.w + 'px'; E.cv.style.height = S.h + 'px';
  }
  const pw = () => Math.max(50, S.w - AX_R), ph = () => Math.max(50, S.h - AX_B);
  const slot = () => pw() / Math.max(1e-6, S.i1 - S.i0);
  const xOf = i => (i - S.i0 + 0.5) * slot();
  const iOf = x => x / slot() + S.i0 - 0.5;
  // Log-Skala entfernt (Nutzer 828: "diese logarithmische Option sollst du entfernen")
  const tv = v => v, vt = t => t;
  // pT/pB = Nummern-Spuren oben/unten (Legende + Kreise): die Kerzen stehen nur dazwischen
  const yOf = v => 8 + S.pT + (1 - (tv(v) - tv(S.yLo)) / ((tv(S.yHi) - tv(S.yLo)) || 1)) * Math.max(20, ph() - 16 - S.pT - S.pB);
  const vOf = y => vt(tv(S.yLo) + (1 - (y - 8 - S.pT) / Math.max(20, ph() - 16 - S.pT - S.pB)) * ((tv(S.yHi) - tv(S.yLo)) || 1));
  function autoY() {
    if (S.manY) return;
    const a = Math.max(0, Math.floor(S.i0)), b = Math.min(S.kz.length - 1, Math.ceil(S.i1));
    let lo = Infinity, hi = -Infinity;
    for (let i = a; i <= b; i++) { const c = S.kz[i]; if (!c) continue; lo = Math.min(lo, c.l); hi = Math.max(hi, c.h);
      S.ovIdx.forEach(o => { const p = o.m.get(c.d); if (p) { lo = Math.min(lo, p.ema - p.band); hi = Math.max(hi, p.ema + p.band); } }); }
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    const r = (hi - lo) || Math.abs(hi) * 0.02 || 1; S.yLo = lo - r * 0.06; S.yHi = hi + r * 0.06;
  }

  // ── Zeichnen ───────────────────────────────────────────────────────────────
  let _raf = 0;
  // 901: k-ter Handelstag nach der letzten Kerze (Wochenende nur, wenn die Reihe selbst Wochenend-Kerzen hat, z. B. Krypto)
  function datumAb(k) {
    const n = S.kz.length, d0 = S.kz[n - 1].d;
    if (!S._fut || S._fut.d0 !== d0) S._fut = { d0, l: [], we: S.kz.slice(-40).some(c => { const w = new Date(c.d + 'T12:00:00Z').getUTCDay(); return w === 0 || w === 6; }) };
    const F = S._fut, l = F.l; const d = new Date((l.length ? l[l.length - 1] : d0) + 'T12:00:00Z');
    while (l.length < k) { do { d.setUTCDate(d.getUTCDate() + 1); } while (!F.we && (d.getUTCDay() === 0 || d.getUTCDay() === 6)); l.push(d.toISOString().slice(0, 10)); }
    return l[k - 1];
  }
  function zeichnen() { if (_raf) return; _raf = requestAnimationFrame(() => { _raf = 0; zeichnenJetzt(); }); }
  function zeichnenJetzt(ctxFremd) {
    const cv = E.cv; if (!cv) return;
    if (!S.kz.length) { if (!ctxFremd) leer(); return; }
    const ctx = ctxFremd || cv.getContext('2d'), W = S.w, Hh = S.h, PW = pw(), PH = ph();
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    plan(!!ctxFremd);
    autoY();
    const C = { bg: css('--bg2'), t2: css('--t2'), t3: css('--t3'), bd: css('--bd'), up: css('--cndl-up'), dn: css('--cndl-dn'), t0: css('--t0'), act: css('--ui-act') };
    const font = s => `${s}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, Hh);
    // Raster + Preisachse - runde Werte auch auf der Log-Skala (dort nur ungleich weit auseinander)
    const pr = schritt(S.yHi - S.yLo, Math.max(3, PH / 60)), ticks = [];
    for (let v = Math.ceil(S.yLo / pr) * pr; v <= S.yHi; v += pr) ticks.push(v);
    ctx.strokeStyle = C.bd; ctx.lineWidth = 1; ctx.globalAlpha = 0.55;
    ticks.forEach(v => { const y = Math.round(yOf(v)) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke(); });
    // Zeitachse: Monats-/Jahreswechsel, bei engem Zoom Tage
    const a = Math.max(0, Math.floor(S.i0)), b = Math.min(S.kz.length - 1, Math.ceil(S.i1)), sl = slot();
    const zeit = []; let letztX = -1e9;
    // 902 (Nutzer 2026-12-11: "im Chart Hintergrund fehlen diese Linien die von oben runter gehen rechts vom Preis"):
    // Raster + Zeitachse laufen rechts der letzten Kerze weiter - Daten in Handelstagen fortgeschrieben
    const nK = S.kz.length, bz = Math.min(Math.ceil(S.i1), nK - 1 + 4000), dt = i => i < nK ? S.kz[i].d : datumAb(i - nK + 1);
    for (let i = a; i <= Math.max(b, bz); i++) {
      const d = dt(i), p = i > 0 ? dt(i - 1) : '';
      const neuJ = d.slice(0, 4) !== p.slice(0, 4), neuM = d.slice(0, 7) !== p.slice(0, 7);
      const x = xOf(i); if (x < 0 || x > PW) continue;
      let t = null;
      if (sl > 18) t = neuM ? MON[+d.slice(5, 7) - 1] + (neuJ ? ' ' + d.slice(0, 4) : '') : (+d.slice(8, 10)) + '';
      else if (neuJ) t = d.slice(0, 4); else if (neuM && sl > 1.2) t = MON[+d.slice(5, 7) - 1];
      if (t && x - letztX > 64) { zeit.push([x, t, neuJ]); letztX = x; }
    }
    zeit.forEach(([x]) => { ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, PH); ctx.stroke(); });
    root.__gcRaster = { x: zeit.map(z => Math.round(z[0])), preis: Math.round(xOf(nK - 1)), pw: PW };   // 904, check/raster.js
    ctx.globalAlpha = 1;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW, PH); ctx.clip();
    // EMA-Band + Schattierung (wie die Karte: Bias-Ton 11 %)
    S.ov.forEach(o => {
      const pts = o.pkte.map(p => ({ i: S.idx.get(p.d), p })).filter(q => q.i != null && q.i >= a - 1 && q.i <= b + 1);
      if (pts.length < 2) return;
      ctx.fillStyle = C.t3; ctx.globalAlpha = 0.08; ctx.beginPath();
      pts.forEach((q, j) => { const x = xOf(q.i), y = yOf(q.p.ema + q.p.band); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      for (let j = pts.length - 1; j >= 0; j--) { const q = pts[j]; ctx.lineTo(xOf(q.i), yOf(q.p.ema - q.p.band)); }
      ctx.fill(); ctx.globalAlpha = 0.11;
      pts.forEach(q => { if (!q.p.pkt) return; ctx.fillStyle = q.p.pkt > 0 ? H.BC.bull : H.BC.bear; const y1 = yOf(q.p.c), y2 = yOf(q.p.ema); ctx.fillRect(xOf(q.i) - sl / 2, Math.min(y1, y2), sl, Math.abs(y1 - y2)); });
      ctx.globalAlpha = 1; ctx.strokeStyle = o.k === 'd' ? '#7172AC' : '#8E5BE0'; ctx.lineWidth = 1.5; ctx.beginPath();
      pts.forEach((q, j) => { const x = xOf(q.i), y = yOf(q.p.ema); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    });
    // Kerzen / Linie (Einstellung der Karte)
    const linie = H.pxChartTyp() === 'line' && !S.vgl.length, bw = Math.max(1, Math.min(sl * (sl < 3 ? 0.9 : 0.72), 24));
    if (linie) { ctx.strokeStyle = H.BC.bull; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = a; i <= b; i++) { const x = xOf(i), y = yOf(S.kz[i].c); i > a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    else for (let i = a; i <= b; i++) {
      const c = S.kz[i], x = xOf(i), col = c.c >= c.o ? C.up : C.dn;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
      if (c.ohlc !== false && c.h != null) { ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, yOf(c.h)); ctx.lineTo(Math.round(x) + 0.5, yOf(c.l)); ctx.stroke(); }
      const yo = yOf(c.o), yc = yOf(c.c); ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1, Math.abs(yc - yo)));
    }
    // 906 Compare-Linien: je Linie auf die Spanne der sichtbaren Kerzen gestreckt (Tief->Hoch, wie "Low -> high" der Karte)
    if (S.vgl.length) { let klo = Infinity, khi = -Infinity; for (let i = a; i <= b; i++) { const c = S.kz[i]; klo = Math.min(klo, c.l); khi = Math.max(khi, c.h); }
      S.vgl.forEach(v => { let lo = Infinity, hi = -Infinity; for (let i = a; i <= b; i++) { const w = v.m.get(S.kz[i].d); if (w != null) { lo = Math.min(lo, w); hi = Math.max(hi, w); } }
        v.lo = lo; v.hi = hi; if (!isFinite(lo)) return;
        const map = w => klo + (hi > lo ? (w - lo) / (hi - lo) : 0.5) * (khi - klo);
        ctx.strokeStyle = v.col; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); let an = false;
        for (let i = a; i <= b; i++) { const w = v.m.get(S.kz[i].d); if (w == null) continue; const x = xOf(i), y = yOf(map(w)); an ? ctx.lineTo(x, y) : ctx.moveTo(x, y); an = true; }
        ctx.stroke(); }); }
    // Gameplan-Linien
    S.niv.forEach(nv => { const y = Math.round(yOf(nv.v)) + 0.5; ctx.strokeStyle = nv.col; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke(); ctx.setLineDash([]); });
    // V2: letzter Kurs
    const last = S.kz[S.kz.length - 1], lastCol = last.c >= last.o ? H.BC.bull : H.BC.bear;
    { const y = Math.round(yOf(last.c)) + 0.5; ctx.strokeStyle = lastCol; ctx.setLineDash([2, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke(); ctx.setLineDash([]); }
    // V3 (Release-Striche an der Unterkante) entfernt 2026-11-28, 830 (Nutzer: "Diese Punkte unten im Preischart entfernen").
    // Die Releases des Tages stehen weiter in der Legende, sobald das Kreuz auf dem Tag steht.
    // Fadenkreuz
    if (S.hov >= 0 && S.hy != null && !ctxFremd) {
      ctx.strokeStyle = C.t3; ctx.setLineDash([4, 4]); ctx.lineWidth = 1; const x = Math.round(xOf(S.hov)) + 0.5, y = Math.round(S.hy) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, PH); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    // Achsen
    ctx.fillStyle = C.bg; ctx.fillRect(PW, 0, AX_R, Hh); ctx.fillRect(0, PH, W, AX_B);
    ctx.strokeStyle = C.bd; ctx.beginPath(); ctx.moveTo(PW + 0.5, 0); ctx.lineTo(PW + 0.5, PH); ctx.moveTo(0, PH + 0.5); ctx.lineTo(PW, PH + 0.5); ctx.stroke();
    ctx.fillStyle = C.t3; ctx.font = font(11); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    // Keine Achsenzahl unter einem Preisschild (letzter Kurs, Gameplan, Fadenkreuz)
    const schilder = [yOf(last.c), ...S.niv.map(nv => yOf(nv.v))].concat(S.hov >= 0 && S.hy != null && !ctxFremd ? [S.hy] : []);
    ticks.forEach(v => { const y = yOf(v); if (y > 8 && y < PH - 6 && !schilder.some(q => Math.abs(q - y) < 15)) ctx.fillText(zahl(v), PW + 8, y); });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Etiketten nicht am Rand und nicht unter dem Datum des Fadenkreuzes
    const hx = S.hov >= 0 && S.hy != null && !ctxFremd ? xOf(S.hov) : null;
    zeit.forEach(([x, t, j]) => { if (x < 22 || x > PW - 16 || (hx != null && Math.abs(x - hx) < 62)) return; ctx.font = j ? `700 ${font(11)}` : font(11); ctx.fillStyle = j ? C.t0 : C.t3; ctx.fillText(t, x, PH + AX_B / 2); });
    const schild = (y, txt, bg, fg) => { ctx.font = `700 ${font(11)}`; const hh = 20; ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(PW + 2, y - hh / 2, AX_R - 4, hh, 4) : ctx.rect(PW + 2, y - hh / 2, AX_R - 4, hh); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText(txt, PW + 7, y); };
    S.niv.forEach(nv => { const y = yOf(nv.v); if (y > 0 && y < PH) schild(y, zahl(nv.v), nv.col, '#fff'); });
    { const y = yOf(last.c); if (y > 0 && y < PH) schild(y, zahl(last.c), lastCol, '#fff'); }
    if (S.hov >= 0 && S.hy != null && !ctxFremd) {
      schild(S.hy, zahl(vOf(S.hy)), C.act, '#fff');
      const d = S.kz[S.hov] && S.kz[S.hov].d; if (d) { const x = xOf(S.hov), t = `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}`;
        ctx.font = `700 ${font(11)}`; const w = ctx.measureText(t).width + 14; ctx.fillStyle = C.act; ctx.fillRect(kl(x - w / 2, 0, PW - w), PH + 4, w, AX_B - 8); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(t, kl(x, w / 2, PW - w / 2), PH + AX_B / 2); }
    }
    if (!ctxFremd) { legende(); marker(); spalte(); }
  }
  // 906: Spalte links - Next up bzw. die Releases des Tages unter dem Kreuz (gleiche Bausteine wie die Price-Karte)
  function spalte() {
    if (!E.SP) return;
    const z = root.__gcZone; if (z) { E.SP.style.top = Math.round(z.o) + 'px'; E.SP.style.height = Math.max(120, Math.round(z.u - z.o)) + 'px'; }
    const d = S.hov >= 0 && S.kz[S.hov] ? S.kz[S.hov].d : '', key = S.q + '|' + d + '|' + (d ? (S.rel[d] || []).length : '');
    if (S.spKey === key) return; S.spKey = key;
    try { E.SP.innerHTML = H.pkSpalteGrossHtml(S.paar || [S.q], d, d ? (S.rel[d] || []) : null); } catch (e) { E.SP.innerHTML = '<div class="pk-leer">Calendar not available.</div>'; }
  }
  // Keine Kurse: sichtbare Meldung statt einer leeren Flaeche (CLAUDE.md Regel 4 - nichts schaetzen)
  function leer() {
    const ctx = E.cv.getContext('2d'); ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.fillStyle = css('--bg2'); ctx.fillRect(0, 0, S.w, S.h);
    if (E.L) E.L.innerHTML = `<div class="gc-l-z"><b>No price history for ${H.escH(S.q || '')} yet</b></div>`;
    if (E.M) E.M.innerHTML = '';
  }

  // V1: Legende
  function legende() {
    const L = E.L; if (!L) return;
    const i = S.hov >= 0 ? S.hov : S.kz.length - 1, c = S.kz[i]; if (!c) { L.innerHTML = ''; return; }
    const e = H.escH, f = v => e(zahl(v) + S.einheit), d = c.c - c.o, pc = c.o ? d / c.o * 100 : 0;
    const col = d >= 0 ? H.BC.bull : H.BC.bear;
    const ema = S.ovIdx.map(o => { const p = o.m.get(c.d); return p ? `<span class="gc-l-ema gc-l-${o.k}">EMA ${o.k === 'd' ? '1D' : '4H'} <b>${f(p.ema)}</b></span>` : ''; }).join('');
    // 906: Releases stehen in der Spalte links (sie wurden von den Notiz-Baendern verdeckt); hier die Compare-Linien
    const rel = S.vgl.map(v => { const w = v.m.get(c.d); return `<span class="gc-l-rel"><i style="background:${v.col}"></i>${e(v.t)}${w != null ? ` <b>${e(zahl(w) + v.einheit)}</b>` : ''}</span>`; }).join('');
    // Handy: nur die Kurszeile; EMA und Releases nur, solange das Kreuz steht (Nutzer 828)
    const voll = !handy() || S.hov >= 0;
    L.innerHTML = `<div class="gc-l-z"><b class="gc-l-d">${e(c.d)}</b>${c.ohlc !== false ? `<span>O <b style="color:${col}">${f(c.o)}</b></span><span>H <b style="color:${col}">${f(c.h)}</b></span><span>L <b style="color:${col}">${f(c.l)}</b></span>` : `<span>Prev <b>${f(c.o)}</b></span>`}<span>C <b style="color:${col}">${f(c.c)}</b></span><span style="color:${col}"><b>${d >= 0 ? '+' : ''}${e(zahl(d))}</b> (${pc >= 0 ? '+' : ''}${pc.toFixed(2)}%)</span></div>${voll && ema ? `<div class="gc-l-z">${ema}</div>` : ''}${voll && rel ? `<div class="gc-l-z gc-l-rels">${rel}</div>` : ''}`;
  }

  // ══ Notizen (Variante 4, 888) ══════════════════════════════════════════════
  const GAP = 8;
  const farbeB = b => b === 'bull' ? H.BC.bull : b === 'bear' ? H.BC.bear : H.BC.neu;
  const tagKurz = d => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}`;
  const tag = n => S.paar ? `<i class="gc-nt-a">${H.escH(n.pm.a)}</i>` : '';
  const nr = x => `<b class="gc-vnr" style="--c:${farbeB(x.n.bias)}">${x.nr}</b>`;
  // Sichtbare Notizen mit Anker: x = Kerze (Phase: ihr Anfang), Spanne bis pm.bis
  function sichtbare() {
    const PW = pw(), out = [];
    S.notes.slice().sort((x, y) => String(x.pm.d).localeCompare(String(y.pm.d)) || String(x.id).localeCompare(String(y.id))).forEach(n => {
      const ai = naechster(n.pm.d); if (ai < 0) return;
      const bi = n.pm.bis && n.pm.bis > n.pm.d ? Math.max(ai, naechster(n.pm.bis)) : ai;
      const x0 = xOf(ai), x1 = xOf(bi);
      if (x1 < 0 || x0 > PW || x0 < S.boxR) return;   // 909: Kerze unter der Next-up-Box = Notiz nicht zeigen
      // 906: Spanne = Bruecke von der ersten zur letzten Kerze, die Linie zur Nummer beginnt genau in ihrer Mitte
      const xa = kl(x0, 2, PW - 2), xe = Math.min(x1, PW - 2);
      out.push({ n, ai, bi, xa, x: bi > ai ? kl((x0 + x1) / 2, 2, PW - 2) : xa, x1: xe });
    });
    return out;
  }
  // Nummern-Spur: kleine nummerierte Kreise am Rand der Kerzenflaeche, gestrichelte Linie zur Kerze. Erst in
  // derselben Reihe zur Seite ausweichen (bis 3 Kreise weit, Linie knickt ab), dann eine neue Reihe.
  function pinSpur(items, maxRows) {
    const PW = pw(), W = 22, rows = [], out = [];
    items.forEach(it => {
      const soll = kl(it.x - W / 2, 2, PW - W - 2);
      let r = 0, left = soll;
      for (; r < maxRows; r++) {
        const belegt = rows[r] || [], frei = c => c >= 2 && c <= PW - W - 2 && !belegt.some(([a, b]) => c < b + 3 && c + W > a - 3);
        const kand = [soll, ...belegt.flatMap(([a, b]) => [b + 3, a - 3 - W])].filter(c => Math.abs(c - soll) <= 3 * (W + 3) && frei(c));
        if (kand.length) { left = kand.sort((p, q) => Math.abs(p - soll) - Math.abs(q - soll))[0]; break; }
      }
      // 936: kein freier Platz in den erlaubten Reihen -> KEIN Kreis (vorher: in die letzte Reihe auf Soll = auf
      // einen anderen Kreis). Der Kasten im Band bleibt, die Notiz ist ueber ihn erreichbar.
      if (r >= maxRows) return;
      (rows[r] = rows[r] || []).push([left, left + W]); out.push({ it, r, left });
    });
    return { out, rows: rows.length };
  }
  // Raster: gleich breite, gleich hohe Kaesten in festen Spalten (gemeinsame Anfaenge), nach Datum von links
  // oben nach rechts unten. Passt nicht alles: erst eine Textzeile, dann die neuesten + Kachel "+N earlier".
  function raster(items, maxH, minW, BW) {
    const n = items.length, cols = Math.max(1, Math.min(n || 1, Math.floor((BW + GAP) / (minW + GAP))));
    const W = Math.floor((BW - (cols - 1) * GAP) / cols);
    const passt = bh => Math.max(1, Math.floor((maxH + GAP) / (bh + GAP)));
    let BH = eng() ? 28 : 46, z = BH === 28 ? 1 : 2, rows = Math.ceil(n / cols), maxRows = passt(BH);
    if (rows > maxRows && BH > 28) { BH = 28; z = 1; maxRows = passt(BH); }
    let zeigen = items, weg = 0;
    if (rows > maxRows) { const platz = maxRows * cols - 1; weg = n - platz; zeigen = items.slice(n - platz); }
    rows = Math.min(rows, maxRows);
    const zellen = zeigen.map((it, i) => ({ it, c: (i + (weg ? 1 : 0)) % cols, r: Math.floor((i + (weg ? 1 : 0)) / cols) }));
    return { W, BH, z, cols, rows: n ? rows : 0, zellen, weg, h: n ? rows * BH + (rows - 1) * GAP : 0 };
  }
  const eng = () => S.w < 632;
  const minBreite = () => eng() ? 150 : 200;
  const spurH = rows => rows ? rows * 26 - 4 : 0;
  // Vor dem Zeichnen: Kaesten-Raster je Seite (Breite = Chartbreite ohne Titelspalte, hoechstens 2 Reihen) und
  // die Nummern-Spuren in der Flaeche (Platz oben/unten reservieren, die Kerzen ruecken zusammen).
  function plan(fremd) {
    S.pT = 0; S.pB = 0; S.vp = null;
    // 909: rechter Rand der Next-up-Box (px ab Flaeche links); ohne Box (Handy, Bild speichern) 0
    S.boxR = !fremd && E.SP && E.SP.offsetWidth ? E.SP.offsetLeft + E.SP.offsetWidth + 4 : 0;
    if (!S.kz.length) return;
    if (!fremd && S.hov < 0 && E.L) { legende(); S.legH = Math.max(20, E.L.offsetHeight); }
    const PH = ph(), oben = S.legH + 12, it = sichtbare();
    it.forEach((x, i) => { x.nr = i + 1; });
    root.__gcN = it.length;   // fuer check/notizlayout.js: Notizen im Bild
    // Paar: Basis oben, Quote unten. Einzelnes Asset: bullish + neutral oben, bearish unten.
    const tb = eng() ? 0 : 104, BW = Math.max(140, pw() - tb);
    // 936: passt nur EINE Kastenspalte (Handy), gibt es ein einziges Band oben - zwei Baender + zwei Spuren liessen
    // bei 374 px Flaechenhoehe 30 px fuer die Kerzen. Die Richtung zeigt jeder Kasten selbst (Farbe).
    const einBand = Math.floor((BW + GAP) / (minBreite() + GAP)) <= 1;
    const ob = x => einBand ? true : S.paar ? x.n.pm.a === S.paar[0] : x.n.bias !== 'bear';
    const A = it.filter(ob), B = it.filter(x => !ob(x));
    // 936 Hoehenbudget (gemessen GOLD 3M 390 px, Flaeche 374 px, Ebene Detail: Reservierung oben bis 240, unten ab
    // 218 -> Kerzenzone NEGATIV, Kreise aufeinander). Die Kerzen bekommen zuerst ihre Mindesthoehe, Band + Spur
    // teilen sich den Rest je Seite; passt es nicht, zeigt das Band weniger Kaesten ("+N earlier · zoom in").
    const BP = 18;   // Innenabstand 2x8 + Farblinie 2 px des Bandes (903, Variante 5 fest)
    const minK = Math.max(110, Math.round(PH * 0.38)), seite = Math.max(56, (PH - oben - minK) / (einBand ? 1 : 2));
    let maxH = Math.max(28, Math.min((eng() ? 28 : 46) * 2 + GAP, seite - BP - 6 - 26));
    // Nur eine Spalte (Handy): mindestens 2 Reihen = neuester Kasten + Kachel "+N earlier", sonst bliebe nur die Kachel
    if (einBand) maxH = Math.max(maxH, 28 * 2 + GAP);
    const ra = raster(A, maxH, minBreite(), BW), rb = raster(B, maxH, minBreite(), BW);
    ra.titel = S.paar ? S.paar[0] : 'Bullish · neutral'; rb.titel = S.paar ? S.paar[1] : 'Bearish'; ra.tb = rb.tb = tb;
    // Kreise nur fuer Notizen, deren Kasten im Band steht (sonst Nummer ohne Kasten), Reihen nach Restplatz
    const gezeigt = r => new Set(r.zellen.map(z => z.it));
    const spurMax = r => Math.max(1, Math.min(12, Math.floor((seite - (r.rows ? r.h + BP + 6 : 0) + 4) / 26)));
    const ga = gezeigt(ra), gb = gezeigt(rb);
    const sa = pinSpur(A.filter(x => ga.has(x)), spurMax(ra)), sb = pinSpur(B.filter(x => gb.has(x)), spurMax(rb));
    // 901: Band (Kaesten) ganz oben/unten in der Flaeche, dazwischen die Nummern-Spuren, dann die Kerzen
    ra.top = oben; const obenSp = ra.rows ? oben + ra.h + BP + 6 : oben;
    rb.top = rb.rows ? PH - 4 - (rb.h + BP) : PH;
    sa.seite = 'o'; sa.h = spurH(sa.rows); sa.y0 = obenSp;
    sb.seite = 'u'; sb.h = spurH(sb.rows); sb.y0 = rb.top - sb.h - (rb.rows ? 6 : 4);
    S.pT = obenSp + (sa.rows ? sa.h + 10 : 0) - 8;
    S.pB = sb.rows ? PH - sb.y0 + 2 : (rb.rows ? PH - rb.top + 6 : 0);
    root.__gcZone = { o: 8 + S.pT, u: PH - 8 - S.pB };   // 902, check/notizlayout.js: Kerzenzone (px ab Flaeche oben)
    S.vp = { it, oben: ra, unten: rb, spuren: [sa, sb] };
  }
  // Band ausserhalb der Flaeche: Kaesten absolut im Raster, Titel in der rechten Spalte
  function band(el, r) {
    if (!el) return;
    const e = H.escH;
    if (!r || !r.rows) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; el.__h = ''; } return; }
    const x0 = c => c * (r.W + GAP), y0 = rr => rr * (r.BH + GAP);
    let h = r.tb ? `<span class="gc-band-t">${e(r.titel)}</span>` : '';
    if (r.weg) h += `<div class="gc-vmehr" style="left:${x0(0)}px;top:${y0(0)}px;width:${r.W}px;height:${r.BH}px">+${r.weg} earlier · zoom in</div>`;
    r.zellen.forEach(({ it, c, r: rr }) => { const n = it.n;
      h += `<button type="button" class="gc-vb gc-vb-z${r.z}" data-vnt="${e(n.id)}" style="left:${x0(c)}px;top:${y0(rr)}px;width:${r.W}px;height:${r.BH}px;--c:${farbeB(n.bias)}" title="${e(n.title || 'Note')} · ${e(tagKurz(n.pm.d))} · tap to open">${nr(it)}${tag(n)}<span>${e(n.title || 'Note')}</span></button>`; });
    const html = `<div class="gc-band-in" style="height:${r.h}px">${h}</div>`;
    el.style.top = r.top + 'px'; el.style.width = pw() + 'px';
    el.hidden = false; if (el.__h !== html) { el.innerHTML = html; el.__h = html; }
  }
  function marker() {
    const M = E.M, vp = S.vp; if (!M) return;
    M.style.right = AX_R + 'px'; M.style.bottom = AX_B + 'px';
    const e = H.escH, PW = pw(), PH = ph();
    band(E.BO, vp && vp.oben); band(E.BU, vp && vp.unten);
    if (!vp) { M.innerHTML = ''; return; }
    let svg = '', h = '';
    // 940: waagrechte Striche im Bild (letzter Kurs, Gameplan-Niveaus) - eine Klammer darf nicht auf ihnen liegen
    // (gemessen NAS 3M: Klammer y 290.5 genau auf der Kurslinie 27406, check/chartmarker.js G "Klammer auf Kerzen").
    const lastK = S.kz[S.kz.length - 1], striche = [Math.round(yOf(lastK.c)) + 0.5, ...S.niv.map(nv => Math.round(yOf(nv.v)) + 0.5)];
    const frei = (y, oben) => { for (let k = 0; k < 4; k++) { const s = striche.find(l => Math.abs(l - y) < 3); if (s == null) break; y = oben ? s - 3 : s + 3; } return y; };
    const ext = (x, oben) => { let v = oben ? -Infinity : Infinity; for (let i = x.ai; i <= x.bi; i++) { const c = S.kz[i]; if (!c) continue; v = oben ? Math.max(v, c.h != null ? c.h : Math.max(c.o, c.c)) : Math.min(v, c.l != null ? c.l : Math.min(c.o, c.c)); } const y = yOf(v) + (oben ? -5 : 5); return x.bi > x.ai ? frei(y, oben) : y; };
    // Nummern-Spuren + gestrichelte Linie zur Kerze (Phase: Klammer ueber/unter ihren Kerzen)
    vp.spuren.forEach(sp => {
      const unten = sp.seite === 'u';
      sp.out.forEach(({ it, r, left }) => {
        const col = farbeB(it.n.bias), y = unten ? sp.y0 + r * 26 : sp.y0 + (sp.rows - 1 - r) * 26, yk = ext(it, !unten);
        if (it.bi > it.ai) { const t = unten ? -4 : 4; svg += `<path class="gc-ph" data-nt="${e(it.n.id)}" data-s="${it.xa},${yk},${it.x1}" d="M${it.xa} ${yk + t}V${yk}H${it.x1}V${yk + t}" stroke="${col}" stroke-width="1.6" fill="none"/>`; }
        const px = left + 11, y1 = unten ? y : y + 22, yb = y1 + (unten ? -8 : 8);
        svg += px === it.x ? `<line x1="${it.x}" y1="${y1}" x2="${it.x}" y2="${yk}" stroke="${col}" stroke-width="1.1" stroke-dasharray="3 3"/>` : `<path d="M${px} ${y1}V${yb}L${it.x} ${yb + (unten ? -8 : 8)}V${yk}" stroke="${col}" stroke-width="1.1" stroke-dasharray="3 3" fill="none"/>`;
        h += `<span class="gc-dot" style="left:${it.x}px;top:${yk}px;--c:${col}"></span><button type="button" class="gc-vpin" data-vnt="${e(it.n.id)}" style="left:${left}px;top:${y}px;--c:${col}" title="${e(it.n.title || 'Note')}">${it.nr}</button>`;
      });
    });
    let hint = '';
    if (S.mark) {
      const i = markIdx(), xl = Math.round(xOf(i));
      if (S.mark.a != null) { const xa = Math.round(xOf(S.mark.a)); h += `<span class="gc-mlinie gc-mlinie-a" style="left:${xa}px"></span><span class="gc-mspanne" style="left:${Math.min(xa, xl)}px;width:${Math.abs(xl - xa)}px"></span>`; }
      h += `<span class="gc-mlinie" style="left:${xl}px"></span><span class="gc-mtag" style="left:${kl(xl, 40, PW - 40)}px">${e(tagKurz(S.kz[i].d))}</span>`;
      hint = S.mark.span ? (S.mark.a == null ? 'Drag to move the line · tap = first candle' : 'Drag to the second candle · tap = done') : 'Drag to move the line · tap = mark this day';
    }
    M.innerHTML = `<svg class="gc-mk-svg" width="${PW}" height="${PH}">${svg}</svg>${h}${hint ? `<span class="gc-hint">${hint} · Esc cancels</span>` : ''}`;
  }
  // 906 (Nutzer 2026-12-12): "Wenn ich auf Plus-Marker druecke, soll im Chart ein Strich sich von oben nach unten durchziehen,
  // ein schwarzer Strich ... nicht so, dass der Strich dem Finger folgt ... wenn man dann ... einmal drauf tippt, dann hat der
  // Strich den Tag ausgewaehlt" + "unter dem Plus-Marker-Button kommt ein neuer Button ... Zeitspanne ... 2 Kerzen
  // auswaehlen ... die Linie ... soll genau mittig beginnen". Zustand: S.mark = {x (px der Linie), span, a (erste Kerze)}.
  const markIdx = () => kl(Math.round(iOf(kl(S.mark.x, 0, pw()))), 0, S.kz.length - 1);
  function markUmschalten() {
    if (S.mark) S.mark = null;
    else { const iL = S.kz.length - 1, xl = xOf(iL); S.mark = { x: xl >= 0 && xl <= pw() ? xl : pw() / 2, span: false, a: null }; kreuzWeg(); }
    knoepfe(); marker();
  }
  function spanneUmschalten() { if (!S.mark) return; S.mark.span = !S.mark.span; S.mark.a = null; knoepfe(); marker(); }
  function markTipp() {
    if (!S.mark || !S.kz.length) return;
    const i = markIdx();
    if (S.mark.span && S.mark.a == null) { S.mark.a = i; marker(); return; }
    let i0 = i, i1 = i; if (S.mark.span) { i0 = Math.min(S.mark.a, i); i1 = Math.max(S.mark.a, i); }
    markFertig(i0, i1);
  }
  function markKlick(x, y) { if (!S.mark) return false; markTipp(); return true; }
  function markFertig(i0, i1) {
    const c = S.kz[i0];
    S.mark.d = c.d; S.mark.bd = c.d; S.mark.bp = +c.c.toPrecision(7); S.mark.bis = i1 > i0 ? S.kz[i1].d : null; marker();
    try { const t3 = document.querySelector('#mGcMark h3'); if (t3) t3.textContent = S.mark.bis ? `New time span · ${tagKurz(c.d)} – ${tagKurz(S.mark.bis)}` : 'New mark'; } catch (e) { }
    MK = api;
    const t = document.getElementById('gcMarkTi'); t.value = ''; S.markBias = 'neu'; S.markAsset = S.paar ? S.paar[0] : S.q;
    markFensterZeigen();
    H.openM('mGcMark'); H.guardArm('mGcMark'); setTimeout(() => { try { t.focus(); } catch (e) { } }, 60);
    return true;
  }
  function markFensterZeigen() {
    document.querySelectorAll('#mGcMark [data-b]').forEach(x => x.classList.toggle('on', x.dataset.b === S.markBias));
    const w = document.getElementById('gcMarkAsset');
    if (w) { w.hidden = !S.paar; w.querySelector('.no-seg').innerHTML = (S.paar || []).map(c => `<button type="button" data-a="${H.escH(c)}" class="${c === S.markAsset ? 'on' : ''}" onclick="gcMarkAsset('${H.escH(c)}')">${H.escH(c)}</button>`).join(''); }
  }
  function markSpeichern() {
    const t = document.getElementById('gcMarkTi').value.trim(); if (!t) { alert('Please enter a text.'); return; }
    const m = S.mark; if (!m || !m.d) { H.closeM('mGcMark'); return; }
    try {
      H.pushU();
      const now = new Date().toISOString(), id = H.uid();
      // Im Paar-Chart ohne Preislage: bp waere ein Paar-Kurs und stuende im Korb-Chart falsch
      const pm = S.paar ? { a: S.markAsset || S.paar[0], d: m.d, bd: m.d, bo: 0 } : { a: S.q, d: m.d, bd: m.bd, bo: 0, bp: m.bp };
      if (m.bis && m.bis > m.d) pm.bis = m.bis;   // 906: Zeitspanne
      H.research().notes.push({ id, fids: [], title: t, body: '', tags: ['chart'], fav: false, pin: false, arch: false, ts: now, up: now, bias: S.markBias || 'neu', evt: null, asset: '', pm });
      H.save();
    } catch (e) { alert('The note could not be saved: ' + (e && e.message || e)); return; }
    S.mark = null; H.guardArm('mGcMark'); H.closeM('mGcMark'); laden(); knoepfe(); zeichnen();
  }
  // ── Bedienung ──────────────────────────────────────────────────────────────
  const zeiger = new Map(); let G = null;
  function zoomUm(fx, f) {
    const n = S.kz.length, ix = iOf(fx), span = kl((S.i1 - S.i0) * f, 8, Math.max(20, n * 1.3));
    const r = (ix - S.i0) / (S.i1 - S.i0); S.i0 = ix - r * span; S.i1 = S.i0 + span; begrenzen(); S.aktiv = null; knoepfe();
  }
  function begrenzen() { const n = S.kz.length, span = S.i1 - S.i0; if (S.i1 > n - 1 + span * 0.5) { S.i1 = n - 1 + span * 0.5; S.i0 = S.i1 - span; } if (S.i0 < -span * 0.5) { S.i0 = -span * 0.5; S.i1 = S.i0 + span; } }
  function lokal(e) { const r = E.f.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  // ── Fadenkreuz (Nutzer 2026-11-28, 828): "nur erscheint, wenn man ein bisschen laenger tippt ... dann ist es in
  // der Mitte. Und von da bewegt es sich immer. Also springt nicht direkt unter den Finger oder unter die Maus ...
  // nochmal einfach kurz ins Nichts klicke ... dann verschwindet das Kreuz". Zustand: S.hov (Kerze) + S.hy (Hoehe px).
  // Lange druecken = Kreuz in der Mitte; solange es steht, bewegt Ziehen NUR das Kreuz (relativ zum Start), nicht
  // den Chart; kurzes Tippen ins Leere = weg. Kein Hover-Kreuz mehr (auch nicht mit der Maus).
  const LANG_MS = 450;
  const kreuzAn = () => S.hov >= 0 && S.hy != null;
  function kreuzWeg() { S.hov = -1; S.hy = null; zeichnen(); }
  function kreuzMitte() { S.hov = kl(Math.round(iOf(pw() / 2)), 0, S.kz.length - 1); S.hy = ph() / 2; try { navigator.vibrate && navigator.vibrate(8); } catch (x) { } zeichnen(); }
  function kreuzZiehen(kx, ky) { S.hov = kl(Math.round(iOf(kl(kx, 0, pw()))), 0, S.kz.length - 1); S.hy = kl(ky, 0, ph()); zeichnen(); }
  function anbinden() {
    const f = E.f; if (!f) return;
    f.addEventListener('pointerdown', e => {
      if (e.target.closest && e.target.closest('.gc-spalte')) return;   // 909: Box scrollt selbst, kein Chart-Ziehen
      AKTIV = api;
      const vb = e.target.closest && e.target.closest('[data-vnt]');
      const p = lokal(e); zeiger.set(e.pointerId, p);
      try { f.setPointerCapture(e.pointerId); } catch (x) { }
      if (G && G.lang) clearTimeout(G.lang);
      if (zeiger.size === 2) { const [a, b] = [...zeiger.values()]; G = { art: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2 }; return; }
      const art = p.x > pw() ? 'achse' : S.mark ? 'mlinie' : kreuzAn() ? 'kreuz' : 'pan';
      G = { art, x: p.x, y: p.y, i0: S.i0, i1: S.i1, lo: S.yLo, hi: S.yHi, weit: false, mx0: S.mark ? S.mark.x : 0,
        kx0: kreuzAn() ? xOf(S.hov) : 0, ky0: S.hy || 0, lang: 0, neu: false, vnid: vb && vb.dataset.vnt };
      // Langes Druecken auf die Chartflaeche: Kreuz in der Mitte, danach bewegt dieselbe Geste das Kreuz
      if (art === 'pan' && !S.mark && S.kz.length) { const g = G; g.lang = setTimeout(() => { if (G !== g || g.weit) return; kreuzMitte(); g.art = 'kreuz'; g.neu = true; g.x = g.lx || g.x; g.y = g.ly || g.y; g.kx0 = xOf(S.hov); g.ky0 = S.hy; }, LANG_MS); }
    });
    f.addEventListener('pointermove', e => {
      const p = lokal(e);
      if (zeiger.has(e.pointerId)) zeiger.set(e.pointerId, p);
      if (G && G.art === 'pinch' && zeiger.size === 2) { const [a, b] = [...zeiger.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 10) { zoomUm(G.mx, G.d / d); G.d = d; zeichnen(); } return; }
      if (!G) return;   // kein Hover-Kreuz
      G.lx = p.x; G.ly = p.y;
      const dx = p.x - G.x, dy = p.y - G.y; if (Math.abs(dx) + Math.abs(dy) > 6) { G.weit = true; if (G.lang && G.art === 'pan') { clearTimeout(G.lang); G.lang = 0; } }
      if (G.art === 'kreuz') { if (G.weit || G.neu) kreuzZiehen(G.kx0 + dx, G.ky0 + dy); return; }
      if (G.art === 'mlinie') { if (G.weit && S.mark) { S.mark.x = kl(G.mx0 + dx, 0, pw()); marker(); } return; }
      if (G.art === 'pan' && G.weit && !S.mark) { const sh = dx / (pw() / (G.i1 - G.i0)); S.i0 = G.i0 - sh; S.i1 = G.i1 - sh; begrenzen(); S.aktiv = null; knoepfe(); zeichnen(); return; }
      if (G.art === 'achse' && G.weit) { const f2 = Math.exp(dy * 0.006), m = (G.lo + G.hi) / 2, r = (G.hi - G.lo) / 2 * f2; if (!S.manY) { S.manY = true; knoepfe(); } S.yLo = m - r; S.yHi = m + r; zeichnen(); return; }
    });
    const ende = e => {
      const p = lokal(e); zeiger.delete(e.pointerId);
      if (G && G.lang) { clearTimeout(G.lang); G.lang = 0; }
      if (G && G.art === 'kreuz' && !G.weit && !G.neu) kreuzWeg();   // kurz ins Leere = Kreuz weg
      else if (G && G.art === 'pan' && !G.weit && G.vnid && !S.mark) { try { H.openResNote(G.vnid); } catch (x) { alert('The note could not be opened.'); } }   // Nummer: Tipp = Notiz
      else if (G && G.art === 'mlinie' && !G.weit) markTipp();
      if (!zeiger.size) G = null;
    };
    f.addEventListener('pointerup', ende); f.addEventListener('pointercancel', e => { zeiger.delete(e.pointerId); if (G && G.lang) clearTimeout(G.lang); G = null; });
    f.addEventListener('contextmenu', e => e.preventDefault());   // langes Druecken oeffnet kein Systemmenue
    f.addEventListener('wheel', e => {
      if (e.target.closest && e.target.closest('.gc-spalte')) return;   // 909: Rad in der Box = Liste scrollen
      e.preventDefault(); AKTIV = api; const p = lokal(e);
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { const d = (e.deltaX || e.deltaY) / slot(); S.i0 += d; S.i1 += d; begrenzen(); }
      else zoomUm(p.x, Math.exp(e.deltaY * 0.0015));
      zeichnen();
    }, { passive: false });
    f.addEventListener('dblclick', ev => { if (ev.target && ev.target.closest && ev.target.closest('[data-vnt]')) return; if (S.start) { S.i0 = S.start.i0; S.i1 = S.start.i1; } S.manY = false; knoepfe(); zeichnen(); });
    new ResizeObserver(() => { if (offen()) { groesse(); zeichnen(); } }).observe(f);
    // Baender ueber/unter der Flaeche: Tipp auf einen Kasten = Notizfenster
    [E.BO, E.BU].forEach(b => b && b.addEventListener('click', ev => { if (ev.detail) return; /* 901: Zeiger-Tipp oeffnet ueber pointerup der Flaeche, hier nur Tastatur */ const z = ev.target.closest && ev.target.closest('[data-vnt]'); if (z) { AKTIV = api; try { H.openResNote(z.dataset.vnt); } catch (x) { alert('The note could not be opened.'); } } }));
  }
  // V5: Tastatur (der globale Hoerer ruft die aktive, sichtbare Instanz)
  function taste(e) {
    const n = S.kz.length; if (!n) return;
    if (S.mark && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); S.mark.x = kl(xOf(markIdx() + (e.key === 'ArrowLeft' ? -1 : 1)), 0, pw()); marker(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (S.hov < 0) S.hov = n - 1; S.hov = kl(S.hov + (e.key === 'ArrowLeft' ? -1 : 1), 0, n - 1); const c = S.kz[S.hov]; S.hy = yOf(c.c); if (xOf(S.hov) < 0 || xOf(S.hov) > pw()) { const sp = S.i1 - S.i0; S.i0 = S.hov - sp / 2; S.i1 = S.i0 + sp; begrenzen(); } zeichnen(); }
    else if (e.key === '+' || e.key === '=') { zoomUm(pw() / 2, 0.8); zeichnen(); }
    else if (e.key === '-') { zoomUm(pw() / 2, 1.25); zeichnen(); }
    else if (e.key === 'Home') { const sp = S.i1 - S.i0; S.i1 = n - 1 + sp * 0.04; S.i0 = S.i1 - sp; zeichnen(); }
    else if (e.key === 'Escape' && S.mark) { e.stopPropagation(); S.mark = null; knoepfe(); marker(); }
    else if (S.mark && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); markTipp(); }
    else if (e.key === 'Escape' && kreuzAn()) { e.stopPropagation(); kreuzWeg(); }
  }
  // V5: Bild speichern (mit Markern als Kaesten)
  function bild() {
    try {
      if (!S.kz.length) { alert('There is no chart to save yet.'); return; }
      const oT = 0, oU = 0, d = S.dpr;   // 901: Baender liegen in der Flaeche
      const out = document.createElement('canvas'); out.width = Math.round(S.w * d); out.height = Math.round((S.h + oT + oU) * d);
      const ctx = out.getContext('2d'), ff = getComputedStyle(document.body).fontFamily;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = css('--bg2'); ctx.fillRect(0, 0, S.w, S.h + oT + oU);
      const kaesten = (el, dy) => { if (!el || el.hidden) return; const r0 = el.getBoundingClientRect();
        el.querySelectorAll('.gc-vb,.gc-vmehr').forEach(b => { const q = b.getBoundingClientRect(), x = q.left - r0.left, y = q.top - r0.top + dy;
          ctx.fillStyle = css('--bg2'); ctx.fillRect(x, y, q.width, q.height); ctx.strokeStyle = css('--bd'); ctx.strokeRect(x + .5, y + .5, q.width - 1, q.height - 1);
          ctx.fillStyle = getComputedStyle(b).getPropertyValue('--c') || css('--t3'); ctx.fillRect(x, y, 3, q.height);
          ctx.fillStyle = css('--t0'); ctx.font = `600 12px ${ff}`; ctx.textBaseline = 'middle'; ctx.fillText(b.textContent.trim(), x + 10, y + q.height / 2, q.width - 16); }); };
      { const t = document.createElement('canvas'); t.width = E.cv.width; t.height = E.cv.height; zeichnenJetzt(t.getContext('2d')); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(t, 0, Math.round(oT * d)); }
      ctx.save(); ctx.setTransform(d, 0, 0, d, 0, oT * d);
      E.M.querySelectorAll('.gc-vpin').forEach(b => { const x = parseFloat(b.style.left) + 11, y = parseFloat(b.style.top) + 11;
        ctx.fillStyle = getComputedStyle(b).getPropertyValue('--c'); ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `700 11px ${ff}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.textContent, x, y); });
      ctx.restore(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.textAlign = 'left';
      kaesten(E.BO, E.BO ? E.BO.offsetTop : 0); kaesten(E.BU, E.BU ? E.BU.offsetTop : 0);
      const a = document.createElement('a'); a.href = out.toDataURL('image/png'); a.download = `${String(S.q).replace('/', '')}-${S.kz[S.kz.length - 1].d}.png`; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { alert('The image could not be saved: ' + (e && e.message || e)); }
  }

  const api = {
    root, S, setzen, offen, taste, bild, markSpeichern, markFensterZeigen, knoepfe,
    bereich(r) { const x = RANGES.find(z => z[0] === r); if (!x) return; bereich(x[1]); S.aktiv = r; knoepfe(); zeichnen(); },
    auto() { S.manY = false; knoepfe(); zeichnen(); },
    mark: markUmschalten, spanne: spanneUmschalten,
    neu() { if (S.q) { laden(); knoepfe(); zeichnen(); } },
    pruef() { if (!S.kz.length) return; const n = S.kz.length - 1; S.mark = { x: xOf(n), span: false, a: null }; markFertig(n, n); },
    zustand() { return { id: S.q, i0: S.i0, i1: S.i1, n: S.kz.length, lo: S.yLo, hi: S.yHi, hov: S.hov, mark: S.mark, markIdx: S.mark ? markIdx() : null, notes: S.notes.length, vgl: S.vgl.map(v => v.k) }; },
  };
  anbinden();
  return api;
}

function inst(root) {
  if (!root) return null;
  let i = INST.get(root); if (!i) { i = erstellen(root); INST.set(root, i); }
  return i;
}
// Instanz zu einem Knopf (this) oder, ohne Knopf, die zuletzt bediente bzw. das Fenster
function von(btn) {
  const r = btn && btn.closest ? btn.closest('[data-gc]') : null;
  if (r) return inst(r);
  if (AKTIV && AKTIV.offen()) return AKTIV;
  return inst(document.querySelector('#mPreisGross [data-gc]'));
}

// ── Oeffentliche Schnittstelle ──────────────────────────────────────────────
/** Fenster (Price-Karte "Open chart"). */
export function gcAuf(id) {
  const i = inst(document.querySelector('#mPreisGross [data-gc]')); if (!i) return;
  H.openM('mPreisGross'); AKTIV = i;
  i.setzen(id, H.abChartTage());
}
/** Chart in einen Behaelter (Element mit gcBoxHtml-Markup) setzen; gleiche Quelle = nur neu zeichnen. */
export function gcEinbetten(root, q, tage) {
  const i = inst(root); if (!i) return null;
  if (i.S.q !== q) i.setzen(q, tage === undefined ? 365 : tage); else i.neu();
  return i;
}
export function gcBereich(r, btn) { const i = von(btn); if (i) { AKTIV = i; i.bereich(r); } }
export function gcAuto(btn) { const i = von(btn); if (i) { AKTIV = i; i.auto(); } }
export function gcMark(btn) { const i = von(btn); if (i) { AKTIV = i; i.mark(); } }
export function gcSpanne(btn) { const i = von(btn); if (i) { AKTIV = i; i.spanne(); } }
// 906 Compare: dieselbe Auswahl wie die Price-Karte (Fenster am Knopf), danach alle Charts neu
export function gcVgl(btn) { const i = von(btn); if (!i) return; AKTIV = i; try { H.pkVglAuf(btn); } catch (e) { alert('Compare could not be opened: ' + (e && e.message || e)); } }
export function gcBild(btn) { const i = von(btn); if (i) i.bild(); }
export function gcMarkBias(b) { if (!MK) return; MK.S.markBias = MK.S.markBias === b ? 'neu' : b; MK.markFensterZeigen(); }
export function gcMarkAsset(a) { if (!MK) return; MK.S.markAsset = a; MK.markFensterZeigen(); }
export function gcMarkZustand() { return MK ? (MK.S.markBias || 'neu') + '|' + (MK.S.markAsset || '') : 'neu|'; }
export function gcMarkSpeichern() { if (MK) MK.markSpeichern(); else { try { H.closeM('mGcMark'); } catch (e) { } } }
// Fuer check/eingaben.js: Marker-Fenster direkt fuer die letzte Kerze oeffnen (wie zwei Tipps in den Chart).
export function gcMarkPruef(wer) { const i = wer ? inst(document.querySelector(`[data-gc="${wer}"]`)) : von(null); if (i) i.pruef(); }
export function gcZustand(wer) { const i = wer ? inst(document.querySelector(`[data-gc="${wer}"]`)) : von(null); return i ? i.zustand() : null; }
/** Nach Datenwechsel (neue Kurse, Notiz geloescht): jede sichtbare Instanz neu laden. */
export function gcEma(k, btn) { const i = von(btn); if (i) AKTIV = i; try { H.toggleAbTrendLinie(k); } catch (e) { } gcAlleNeu(); INST.forEach(x => { try { x.knoepfe && x.knoepfe(); } catch (e) { } }); }
export function gcEbeneKlick(st, btn) { const i = von(btn); if (i) AKTIV = i; try { H.gcEbeneSetzen(st); } catch (e) { } }
export function gcAlleNeu() { INST.forEach(i => { if (i.offen()) i.neu(); }); }
export function gcStart() {
  if (document.body.dataset.gcTaste) return; document.body.dataset.gcTaste = '1';
  document.addEventListener('keydown', e => {
    if (mkOffen() || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    const m = inst(document.querySelector('#mPreisGross [data-gc]'));
    const modalAuf = (() => { const o = document.getElementById('mPreisGross'); return !!o && o.style.display !== 'none'; })();
    // Offenes Fenster hat Vorrang; sonst die zuletzt bediente sichtbare Instanz, sonst eine sichtbare Seite
    let i = modalAuf ? m : (AKTIV && AKTIV.offen() && AKTIV !== m ? AKTIV : null);
    if (!i && !modalAuf) for (const x of INST.values()) if (x !== m && x.offen() && x.root.dataset.gc === 'charts') { i = x; break; }
    if (i) i.taste(e);
  }, true);
}
Object.assign(window, { gcEbeneKlick, gcSpanne, gcVgl, gcNeu: gcAlleNeu, gcMarkPruef, gcAuf, gcBereich, gcAuto, gcEma, gcMark, gcMarkBias, gcMarkAsset, gcMarkSpeichern, gcBild, gcZustand });
