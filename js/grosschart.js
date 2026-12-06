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
const RANGES = [['3M', 63], ['6M', 126], ['1Y', 252], ['3Y', 756], ['MAX', Infinity]];
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888';
const kl = (v, a, b) => Math.max(a, Math.min(b, v));
function schritt(span, n) { const roh = span / n, p = Math.pow(10, Math.floor(Math.log10(roh))), f = roh / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
const zahl = v => { const a = Math.abs(v); return a >= 10000 ? v.toFixed(0) : a >= 100 ? v.toFixed(2) : a >= 1 ? v.toFixed(3) : v.toFixed(4); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const INST = new Map();    // Behaelter-Element -> Instanz
let AKTIV = null;          // zuletzt bediente Instanz (Tastatur, Knoepfe ohne Element)
let MK = null;             // Instanz, deren Marke gerade im Fenster mGcMark steht
// ── NOTIZ-ANORDNUNG: 5 VARIANTEN ZUM UMSCHALTEN (Prototyp, Nutzer 2026-12-06, VERSION-CHECK-862) ──────────
// Nutzer (Foto Charts EUR/USD, Notizen eingekreist): "Das ist komplett unordentlich. Irgendwie muessen die
// Notizen besser und schoener, also systematischer untereinander angeordnet werden und nicht irgendwie in den
// Chart stehen ... 5 Varianten ... Achte auf Symmetrie und zum Beispiel gemeinsame Anfaenge."
// Gemeinsam in 1-5: Notizen stehen NICHT mehr zwischen den Kerzen, sondern in eigenen Baendern ueber/unter den
// Kerzen bzw. in einer Liste; alle Kaesten einer Variante gleich breit und gleich hoch, Text beginnt immer an
// derselben Stelle, Verbindung = senkrechte Linie an der linken Kastenkante (gemeinsamer Anfang) bis zur Kerze.
// Kein Ziehen (die Lage ist automatisch); Tipp = Notizfenster. Gespeicherte Lagen (pm.bd/bp) bleiben unberuehrt.
//   now = Ist-Stand (frei im Chart)       1 = Band oben (eine Notiz je Kasten, Zeilen)
//   2   = Nummern im Chart + Liste rechts 3 = Nummern im Chart + Liste unten (2 Spalten)
//   4   = Zwei Baender: oben Basis/bullish, unten Quote/bearish   5 = je Woche ein Kasten im Band oben
// Wahl nur fuer die Sitzung; sobald der Nutzer waehlt, wird die Variante fest und der Schalter entfernt.
const LAYOUTS = [['now', 'Now'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];
let LAYOUT = 'now';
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
      <button type="button" class="gc-k gc-k-mark" onclick="gcMark(this)" title="Write a note into the chart: tap a candle, then where the label goes">＋ Mark</button>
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
  // Prototyp-Schalter (Zeile unter dem Kopf) + Notizliste (Varianten 2/3) - in Fenster und Seite gleich
  if (E.f && !root.querySelector('.gc-var')) { const d = document.createElement('div'); d.className = 'gc-var'; E.f.parentNode.insertBefore(d, E.f); }
  if (E.f && !root.querySelector('.gc-nl')) { const d = document.createElement('div'); d.className = 'gc-nl'; E.f.after(d); }
  E.V = root.querySelector('.gc-var'); E.NL = root.querySelector('.gc-nl');
  const S = { q: null, paar: null, kz: [], ov: [], ovIdx: [], niv: [], rel: {}, notes: [], idx: new Map(), i0: 0, i1: 0, manY: false, yLo: 0, yHi: 1, log: false,
    hov: -1, hy: null, w: 0, h: 0, dpr: 1, pT: 0, pB: 0, legH: 26, vp: null, mark: null, start: null, einheit: '', aktiv: null, markBias: 'neu', markAsset: null };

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
      S.notes = H.resNotes().filter(n => n && n.pm && P.includes(n.pm.a) && n.pm.d);
      S.einheit = '';
    } else {
      S.kz = H.tagesKerzen(H.preisReiheAnzeige(q) || [], q) || [];
      const lin = String(H.abTrendLinien() || '').split(',').filter(Boolean);
      try { S.ov = H.abTrendOverlayDaten(q, S.kz, lin) || []; } catch (e) { S.ov = []; }
      try { S.niv = H.gpNiveaus(q) || []; } catch (e) { S.niv = []; }
      try { S.rel = H.pkReleases(q) || {}; } catch (e) { S.rel = {}; }
      S.notes = H.resNotes().filter(n => n && n.pm && n.pm.a === q && n.pm.d);
      S.einheit = H.YIELD_CCY[q] ? '%' : '';
    }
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
    // Prototyp-Schalter der Notiz-Anordnung (VERSION-CHECK-862)
    if (E.V) E.V.innerHTML = `<span class="kv-schalter-l">Notes layout</span><span class="zp" role="group" aria-label="Notes layout">${LAYOUTS.map(([k, l]) => `<button type="button" class="ind-hist-range-btn${k === LAYOUT ? ' on' : ''}" aria-pressed="${k === LAYOUT}" onclick="gcLayout('${k}')">${l}</button>`).join('')}</span>`;
    ['2', '3'].forEach(k => root.classList.toggle('gc-lay-' + k, LAYOUT === k));
    if (E.leiste) E.leiste.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === S.aktiv));
    // Auto zeigt seinen Zustand (Nutzer 828: "faerbt sich die Taste irgendwie nicht"): an = Preisachse folgt den Kerzen
    if (E.auto) { E.auto.classList.toggle('on', !S.manY); E.auto.setAttribute('aria-pressed', String(!S.manY)); }
    // EMA-Schalter (Nutzer 2026-12-02): derselbe gesyncte Zustand wie die Price-Karte (abTrendLinien); im Paar kein EMA
    if (E.leiste) { const an = String(H.abTrendLinien() || '').split(','); E.leiste.querySelectorAll('[data-ema]').forEach(b => { const on = an.includes(b.dataset.ema); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.hidden = !!S.paar; }); }
    if (E.mark) { E.mark.classList.toggle('on', !!S.mark); E.mark.textContent = S.mark ? '✕ Cancel' : '＋ Mark'; }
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
  // pT/pB = Notiz-Baender oben/unten (Varianten 1-5): die Kerzen stehen nur dazwischen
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
    for (let i = a; i <= b; i++) {
      const d = S.kz[i].d, p = i > 0 ? S.kz[i - 1].d : '';
      const neuJ = d.slice(0, 4) !== p.slice(0, 4), neuM = d.slice(0, 7) !== p.slice(0, 7);
      const x = xOf(i); if (x < 0 || x > PW) continue;
      let t = null;
      if (sl > 18) t = neuM ? MON[+d.slice(5, 7) - 1] + (neuJ ? ' ' + d.slice(0, 4) : '') : (+d.slice(8, 10)) + '';
      else if (neuJ) t = d.slice(0, 4); else if (neuM && sl > 1.2) t = MON[+d.slice(5, 7) - 1];
      if (t && x - letztX > 64) { zeit.push([x, t, neuJ]); letztX = x; }
    }
    zeit.forEach(([x]) => { ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, PH); ctx.stroke(); });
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
    const linie = H.pxChartTyp() === 'line', bw = Math.max(1, Math.min(sl * (sl < 3 ? 0.9 : 0.72), 24));
    if (linie) { ctx.strokeStyle = H.BC.bull; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = a; i <= b; i++) { const x = xOf(i), y = yOf(S.kz[i].c); i > a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    else for (let i = a; i <= b; i++) {
      const c = S.kz[i], x = xOf(i), col = c.c >= c.o ? C.up : C.dn;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
      if (c.ohlc !== false && c.h != null) { ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, yOf(c.h)); ctx.lineTo(Math.round(x) + 0.5, yOf(c.l)); ctx.stroke(); }
      const yo = yOf(c.o), yc = yOf(c.c); ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1, Math.abs(yc - yo)));
    }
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
    if (!ctxFremd) { legende(); marker(); }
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
    const rel = (S.rel[c.d] || []).slice(0, 4).map(r => `<span class="gc-l-rel"><i style="background:${r.col}"></i>${e(r.n)} <b>${e(r.a)}</b>${r.f ? ` <em>fc ${e(r.f)}</em>` : ''}</span>`).join('');
    // Handy: nur die Kurszeile; EMA und Releases nur, solange das Kreuz steht (Nutzer 828)
    const voll = !handy() || S.hov >= 0;
    L.innerHTML = `<div class="gc-l-z"><b class="gc-l-d">${e(c.d)}</b>${c.ohlc !== false ? `<span>O <b style="color:${col}">${f(c.o)}</b></span><span>H <b style="color:${col}">${f(c.h)}</b></span><span>L <b style="color:${col}">${f(c.l)}</b></span>` : `<span>Prev <b>${f(c.o)}</b></span>`}<span>C <b style="color:${col}">${f(c.c)}</b></span><span style="color:${col}"><b>${d >= 0 ? '+' : ''}${e(zahl(d))}</b> (${pc >= 0 ? '+' : ''}${pc.toFixed(2)}%)</span></div>${voll && ema ? `<div class="gc-l-z">${ema}</div>` : ''}${voll && rel ? `<div class="gc-l-z gc-l-rels">${rel}</div>` : ''}`;
  }

  // ── Marker (eigene Notizen mit pm), nur im grossen Chart ──────────────────
  // fremd = Notiz, deren Preislage nicht in diesem Chart gilt (Waehrungs-Notiz im Paar-Chart)
  const fremd = n => !!S.paar;
  // Nutzer 2026-12-02: "die Notizen muessen sich auch immer so anordnen, dass sie nicht die Kerzen
  // ueberdecken". Kaesten ohne eigene Lage (bp, also nie vom Nutzer gezogen) werden nach dem Zeichnen
  // gemessen und frei gestellt: zuerst ueber dem hoechsten Docht im eigenen x-Bereich, sonst darunter;
  // kein Kasten auf einem anderen oder auf der Legende. Vom Nutzer gezogene Kaesten bleiben, wo er sie hinlegte.
  function kaestenAnordnen() {
    const M = E.M; if (!M || !S.kz.length) return;
    const mr = M.getBoundingClientRect(), PH = ph(), PW = pw(), RAND = 6;
    const rel = r => ({ l: r.left - mr.left, r: r.right - mr.left, t: r.top - mr.top, b: r.bottom - mr.top });
    let kaesten = [], striche = [];   // belegte Rechtecke und Verbindungsstriche
    const legende = E.L && E.L.getBoundingClientRect && E.L.getBoundingClientRect();
    // Legende: kein Kasten darauf; Striche duerfen unter ihr beginnen (856 GEMESSEN 1Y 390 px: die letzten
    // Kerzen liegen unter der Legende, jeder Strich von dort "schnitt" sie - kein Platz, Kaesten uebereinander)
    if (legende && legende.width) kaesten.push(Object.assign(rel(legende), { leg: true }));
    // Strich gegen Rechteck (Liang-Barsky): schneidet die Strecke das (etwas verkleinerte) Rechteck?
    const schneidet = (s, q) => { const x0 = s[0], y0 = s[1], dx = s[2] - x0, dy = s[3] - y0; let u0 = 0, u1 = 1;
      for (const [pp, qq] of [[-dx, x0 - (q.l + 1)], [dx, (q.r - 1) - x0], [-dy, y0 - (q.t + 1)], [dy, (q.b - 1) - y0]]) {
        if (pp === 0) { if (qq < 0) return false; } else { const t = qq / pp; if (pp < 0) { if (t > u1) return false; if (t > u0) u0 = t; } else { if (t < u0) return false; if (t < u1) u1 = t; } } }
      return u0 < u1; };
    const linie = b => M.querySelector(`line[data-nt="${CSS.escape(b.dataset.nt)}"]`);
    // Phasen-Klammern (854) sind Striche: kein Kasten liegt auf ihnen
    M.querySelectorAll('path.gc-ph').forEach(p => { const [x0, y, x1] = String(p.dataset.s || '').split(',').map(Number); if (isFinite(x0 + y + x1)) striche.push([x0, y, x1, y]); });
    const boxen = [...M.querySelectorAll('.gc-nt')];
    boxen.forEach(b => b.classList.remove('gc-nt-punkt'));
    // vom Nutzer gezogene Kaesten bleiben - sie und ihre Striche sind Hindernisse
    boxen.filter(b => !b.dataset.fest).forEach(b => { kaesten.push(rel(b.getBoundingClientRect())); const ln = linie(b); if (ln) striche.push(['x1', 'y1', 'x2', 'y2'].map(k => +ln.getAttribute(k))); });
    const frei = (q, s) => !kaesten.some(o => q.l < o.r + RAND && q.r > o.l - RAND && q.t < o.b + RAND && q.b > o.t - RAND)
      && !striche.some(x => schneidet(x, { l: q.l - 2, r: q.r + 2, t: q.t - 2, b: q.b + 2 }))
      && !kaesten.some(o => !o.leg && schneidet(s, o));
    // Nutzer 2026-12-02: Kaesten nie auf Kerzen, nie aufeinander, kein Kasten verdeckt einen Strich (und kein
    // Strich laeuft durch einen Kasten). Reihenfolge: ueber den Kerzen, darunter, seitlich versetzt, schmaler
    // (160/120 px), zuletzt nur ein Punkt am Strich (Tipp klappt den Text auf) - Nutzerwahl "Kasten wird zum Punkt".
    const platz = (b, ax, ay, punkt) => {
      const r0 = rel(b.getBoundingClientRect()), hh = r0.b - r0.t, links = b.classList.contains('gc-nt-l');
      const suche = dx => {
        const l = r0.l + dx, r = r0.r + dx; if (l < 2 || r > PW - 2) return null;
        const i0 = Math.max(0, Math.floor(iOf(l - RAND))), i1 = Math.min(S.kz.length - 1, Math.ceil(iOf(r + RAND)));
        let ob = Infinity, un = -Infinity;
        for (let i = i0; i <= i1; i++) { const c = S.kz[i]; if (!c) continue; ob = Math.min(ob, yOf(c.h != null ? c.h : Math.max(c.o, c.c))); un = Math.max(un, yOf(c.l != null ? c.l : Math.min(c.o, c.c))); }
        if (!isFinite(ob)) { ob = PH; un = 0; }
        const k = [];
        for (let m = ob - RAND - hh / 2; m >= hh / 2 + 4; m -= 6) k.push(m);
        for (let m = un + RAND + hh / 2; m <= PH - hh / 2 - 4; m += 6) k.push(m);
        const sx = links ? r : l;
        for (const m of k) { const q = { l, r, t: m - hh / 2, b: m + hh / 2 }; if (frei(q, [ax, ay, sx, m])) return { m, q, s: [ax, ay, sx, m] }; }
        return null;
      };
      let dx = 0, z = suche(0);
      for (let st = 1; !z && st <= 12; st++) for (const d of [-st * 40, st * 40]) { const y = suche(d); if (y) { dx = d; z = y; break; } }
      return z ? { dx, z } : null;
    };
    // 856 GEMESSEN 1Y bei 390 px (Flaeche 206 px, 9 Marker auf ~40 px): die ersten Kaesten belegten den Platz,
    // die spaeteren fanden nicht einmal als Punkt Platz und lagen aufeinander/auf Kerzen. Deshalb: passt
    // nicht jeder Kasten, wird der ganze Chart neu angeordnet - alle Kaesten als Punkte (Tipp klappt auf).
    const fest = boxen.filter(b => b.dataset.fest);
    const start = fest.map(b => { const ln = linie(b); return { b, ln, left: b.style.left, top: b.style.top, mw: b.style.maxWidth, x2: ln && ln.getAttribute('x2'), y2: ln && ln.getAttribute('y2') }; });
    const k0 = kaesten.slice(), s0 = striche.slice();
    const lauf = alsPunkt => {
      let ok = true;
      fest.forEach(b => {
        const ln = linie(b), ax = ln ? +ln.getAttribute('x1') : 0, ay = ln ? +ln.getAttribute('y1') : 0, left0 = parseFloat(b.style.left) || 0;
        const offen = S.auf === b.dataset.nt;
        if (alsPunkt && !offen) b.classList.add('gc-nt-punkt');
        let erg = platz(b, ax, ay);
        if (!erg && !offen && !alsPunkt) for (const w of [160, 120]) { b.style.maxWidth = w + 'px'; erg = platz(b, ax, ay); if (erg) break; }
        if (!erg && !offen && !alsPunkt) { b.classList.add('gc-nt-punkt'); erg = platz(b, ax, ay); }
        if (!erg) {   // nicht einmal fuer den Punkt Platz: Punkt ueber der Kerze, so hoch, dass er nichts verdeckt
          ok = false;
          const r0 = rel(b.getBoundingClientRect()), hh = r0.b - r0.t, m0 = Math.max(hh, ay - 24);
          const belegt = y => kaesten.some(o => r0.l < o.r && r0.r > o.l && y - hh / 2 < o.b && y + hh / 2 > o.t);
          let m = m0;
          for (let d = 0; d < PH; d += 4) { if (m0 - d >= hh / 2 + 2 && !belegt(m0 - d)) { m = m0 - d; break; } if (m0 + d <= PH - hh / 2 - 2 && !belegt(m0 + d)) { m = m0 + d; break; } }
          b.style.top = m + 'px';
          if (ln) ln.setAttribute('y2', m);
          kaesten.push(rel(b.getBoundingClientRect())); return; }
        b.style.top = erg.z.m + 'px'; if (erg.dx) b.style.left = (left0 + erg.dx) + 'px';
        if (ln) { ln.setAttribute('x2', erg.z.s[2]); ln.setAttribute('y2', erg.z.m); }
        kaesten.push(erg.z.q); striche.push(erg.z.s);
      });
      return ok;
    };
    if (lauf(false)) return;
    start.forEach(x => { x.b.style.left = x.left; x.b.style.top = x.top; x.b.style.maxWidth = x.mw; x.b.classList.remove('gc-nt-punkt');
      if (x.ln) { if (x.x2 != null) x.ln.setAttribute('x2', x.x2); if (x.y2 != null) x.ln.setAttribute('y2', x.y2); } });
    kaesten = k0.slice(); striche = s0.slice();
    lauf(true);
  }
  // ══ Varianten 1-5 ══════════════════════════════════════════════════════════
  const GAP = 8;
  const farbeB = b => b === 'bull' ? H.BC.bull : b === 'bear' ? H.BC.bear : H.BC.neu;
  const tagKurz = d => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}`;
  // Sichtbare Notizen mit Anker: x = Kerze (Phase: ihr Anfang), Spanne bis pm.bis, Lage hoch/tief der Spanne
  function sichtbare() {
    const PW = pw(), out = [];
    S.notes.slice().sort((x, y) => String(x.pm.d).localeCompare(String(y.pm.d)) || String(x.id).localeCompare(String(y.id))).forEach(n => {
      const ai = naechster(n.pm.d); if (ai < 0) return;
      const bi = n.pm.bis && n.pm.bis > n.pm.d ? Math.max(ai, naechster(n.pm.bis)) : ai;
      const x0 = xOf(ai), x1 = xOf(bi);
      if (x1 < 0 || x0 > PW) return;
      out.push({ n, ai, bi, x: kl(x0, 2, PW - 2), x1: Math.min(x1, PW - 2) });
    });
    return out;
  }
  // Nummern-Spur: kleine nummerierte Kreise in einer Spur am Rand der Kerzenflaeche, gestrichelte Linie zur
  // Kerze. Nahe Kerzen stapeln sich zu einer Saeule (Linien liegen hinter den Kreisen) - nie auf einer Kerze.
  function pinSpur(items, maxRows) {
    // Erst in derselben Reihe zur Seite ausweichen (naechste freie Stelle, bis 3 Kreise weit, Linie knickt dann ab), erst danach eine
    // neue Reihe - so bleibt die Spur flach und die Nummern stehen links -> rechts aufsteigend.
    const PW = pw() - (S.resR || 0), W = 22, rows = [], out = [];
    items.forEach(it => {
      const soll = kl(it.x - W / 2, 2, PW - W - 2);
      let r = 0, left = soll;
      for (; r < maxRows; r++) {
        const belegt = rows[r] || [], frei = c => c >= 2 && c <= PW - W - 2 && !belegt.some(([a, b]) => c < b + 3 && c + W > a - 3);
        const kand = [soll, ...belegt.flatMap(([a, b]) => [b + 3, a - 3 - W])].filter(c => Math.abs(c - soll) <= 3 * (W + 3) && frei(c));
        if (kand.length) { left = kand.sort((p, q) => Math.abs(p - soll) - Math.abs(q - soll))[0]; break; }
      }
      if (r >= maxRows) { r = maxRows - 1; left = soll; }
      (rows[r] = rows[r] || []).push([left, left + W]); out.push({ it, r, left });
    });
    return { out, rows: rows.length };
  }
  // Raster: gleich breite, gleich hohe Kaesten in festen Spalten (gemeinsame Anfaenge), nach Datum von links
  // oben nach rechts unten. Passt nicht alles: erst eine Textzeile, dann die neuesten + Kachel "+N earlier".
  // fest = feste Kastenhoehe (Wochen-Kaesten), sonst 46 px (2 Zeilen) -> 28 px (1 Zeile).
  function raster(items, maxH, minW, fest) {
    const PW = pw() - (S.resR || 0), n = items.length;
    const cols = Math.max(1, Math.min(n || 1, Math.floor((PW + GAP) / (minW + GAP))));
    const W = Math.floor((PW - (cols - 1) * GAP) / cols);
    const passt = bh => Math.max(1, Math.floor((maxH + GAP) / (bh + GAP)));
    let BH = fest || (eng() ? 28 : 46), z = BH === 28 ? 1 : 2, rows = Math.ceil(n / cols), maxRows = passt(BH);
    if (!fest && rows > maxRows && BH > 28) { BH = 28; z = 1; maxRows = passt(BH); }
    let zeigen = items, weg = 0;
    if (rows > maxRows) { const platz = maxRows * cols - 1; weg = n - platz; zeigen = items.slice(n - platz); }
    rows = Math.min(rows, maxRows);
    const zellen = zeigen.map((it, i) => ({ it, c: (i + (weg ? 1 : 0)) % cols, r: Math.floor((i + (weg ? 1 : 0)) / cols) }));
    return { W, BH, z, cols, rows: n ? rows : 0, zellen, weg, h: n ? rows * BH + (rows - 1) * GAP : 0 };
  }
  const eng = () => pw() < 560;
  const minBreite = () => eng() ? 150 : 200;
  const spurH = rows => rows ? rows * 26 - 4 : 0;
  // Vor dem Zeichnen: Baender planen und Platz oben/unten reservieren (Kerzen ruecken zusammen).
  // Budget: Kaesten + Nummern-Spur zusammen hoechstens 45 % (Variante 4: je Seite 27 %) der Flaeche.
  function plan(fremd) {
    S.pT = 0; S.pB = 0; S.vp = null; S.resR = 0;
    if (LAYOUT === 'now' || !S.kz.length) return;
    if (!fremd && S.hov < 0 && E.L) { legende(); S.legH = Math.max(20, E.L.offsetHeight); }
    const PH = ph(), oben = S.legH + 12, it = sichtbare();
    it.forEach((x, i) => { x.nr = i + 1; });
    const vp = { art: LAYOUT, it, raster: [], spuren: [] };
    root.__gcN = it.length;   // fuer check/notizlayout.js: Notizen im Bild
    const spur = (liste, seite, y0) => { const p = pinSpur(liste, 12); p.seite = seite; p.h = spurH(p.rows); p.y0 = y0; vp.spuren.push(p); return p; };
    const rest = (anteil, liste) => Math.max(28, PH * anteil - spurH(pinSpur(liste, 12).rows) - 12);
    if (LAYOUT === '1' || LAYOUT === '5') {
      let liste = it, fest = 0;
      if (LAYOUT === '5') {   // je Kalenderwoche (Montag) EIN Kasten, alle gleich hoch (groesste Woche, max. 3 Zeilen + "+N more")
        const wo = new Map();
        it.forEach(x => { const d = new Date(x.n.pm.d + 'T12:00:00Z'), m = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); (wo.get(m) || wo.set(m, []).get(m)).push(x); });
        liste = [...wo.entries()].map(([m, l]) => ({ woche: m, l }));
        const z = Math.max(1, ...liste.map(w => Math.min(3, w.l.length) + (w.l.length > 3 ? 1 : 0)));
        fest = 26 + z * 19;
      }
      const r = raster(liste, rest(0.45, it), LAYOUT === '5' ? Math.max(minBreite(), eng() ? 150 : 230) : minBreite(), fest);
      if (fest) r.z = (fest - 26) / 19;
      r.y0 = oben; vp.raster.push(r);
      const sp = spur(it, 'o', oben + r.h + (r.h ? 12 : 0));
      S.pT = sp.y0 + sp.h + 10 - 8;
    } else if (LAYOUT === '2' || LAYOUT === '3') {
      const sp = spur(it, 'o', oben); S.pT = sp.y0 + sp.h + 10 - 8;
    } else if (LAYOUT === '4') {
      // Paar: Basis oben, Quote unten. Einzelnes Asset: bullish + neutral oben, bearish unten.
      // Schmal: kein Titel-Rand rechts (Waehrungs-Etikett steht ohnehin in jedem Kasten).
      S.resR = eng() ? 0 : 96;
      const ob = x => S.paar ? x.n.pm.a === S.paar[0] : x.n.bias !== 'bear';
      const A = it.filter(ob), B = it.filter(x => !ob(x));
      const ra = raster(A, rest(0.27, A), minBreite()), rb = raster(B, rest(0.27, B), minBreite());
      ra.y0 = oben; ra.titel = S.resR ? (S.paar ? S.paar[0] : 'Bullish · neutral') : ''; vp.raster.push(ra);
      const sa = spur(A, 'o', oben + ra.h + (ra.h ? 12 : 0)); S.pT = sa.y0 + sa.h + 10 - 8;
      const sbH = spurH(pinSpur(B, 12).rows);
      rb.y0 = PH - rb.h - 4; rb.titel = S.resR ? (S.paar ? S.paar[1] : 'Bearish') : ''; vp.raster.push(rb);
      const sb = spur(B, 'u', rb.y0 - (rb.h ? 12 : 0) - sbH);
      S.pB = PH - sb.y0 + 10 - 8;
    }
    S.vp = vp;
  }
  function markerVariante() {
    const M = E.M, vp = S.vp; if (!M) return;
    M.style.right = AX_R + 'px'; M.style.bottom = AX_B + 'px';
    const e = H.escH, PW = pw(), PH = ph();
    if (!vp) { M.innerHTML = ''; if (E.NL) E.NL.innerHTML = ''; return; }
    let svg = '', h = '';
    const ext = (x, oben) => { let v = oben ? -Infinity : Infinity; for (let i = x.ai; i <= x.bi; i++) { const c = S.kz[i]; if (!c) continue; v = oben ? Math.max(v, c.h != null ? c.h : Math.max(c.o, c.c)) : Math.min(v, c.l != null ? c.l : Math.min(c.o, c.c)); } return yOf(v) + (oben ? -5 : 5); };
    const tag = n => S.paar ? `<i class="gc-nt-a">${e(n.pm.a)}</i>` : '';
    const nr = (x, cls) => `<b class="${cls || 'gc-vnr'}" style="--c:${farbeB(x.n.bias)}">${x.nr}</b>`;
    // Baender (Hintergrund) fuer Raster
    vp.raster.forEach(r => {
      if (!r.rows && !r.titel) return;
      if (r.rows) h += `<div class="gc-vband" style="top:${r.y0 - 6}px;height:${r.h + 12}px">${r.titel ? `<span class="gc-vband-t">${e(r.titel)}</span>` : ''}</div>`;
      const x0 = c => c * (r.W + GAP), y0 = rr => r.y0 + rr * (r.BH + GAP);
      if (r.weg) h += `<div class="gc-vmehr" style="left:${x0(0)}px;top:${y0(0)}px;width:${r.W}px;height:${r.BH}px">+${r.weg} earlier · zoom in</div>`;
      r.zellen.forEach(({ it, c, r: rr }) => {
        if (it.woche) {
          const l = it.l, z = l.slice(0, 3).map(x => `<button type="button" class="gc-vw-z" data-vnt="${e(x.n.id)}" title="${e(x.n.title || 'Note')}">${nr(x)}${tag(x.n)}<span>${e(x.n.title || 'Note')}</span></button>`).join('');
          h += `<div class="gc-vw" style="left:${x0(c)}px;top:${y0(rr)}px;width:${r.W}px;height:${r.BH}px"><b class="gc-vw-k">Week of ${e(tagKurz(it.woche))}<em>${l.length}</em></b>${z}${l.length > 3 ? `<span class="gc-vw-m">+${l.length - 3} more · zoom in</span>` : ''}</div>`;
        } else {
          const n = it.n;
          h += `<button type="button" class="gc-vb gc-vb-z${r.z}" data-vnt="${e(n.id)}" style="left:${x0(c)}px;top:${y0(rr)}px;width:${r.W}px;height:${r.BH}px;--c:${farbeB(n.bias)}" title="${e(n.title || 'Note')} · ${e(tagKurz(n.pm.d))} · tap to open">${nr(it)}${tag(n)}<span>${e(n.title || 'Note')}</span></button>`;
        }
      });
    });
    // Nummern-Spuren + gestrichelte Linie zur Kerze (Phase: Klammer ueber/unter ihren Kerzen)
    vp.spuren.forEach(sp => {
      const unten = sp.seite === 'u';
      sp.out.forEach(({ it, r, left }) => {
        const col = farbeB(it.n.bias), y = unten ? sp.y0 + r * 26 : sp.y0 + (sp.rows - 1 - r) * 26, yk = ext(it, !unten);
        if (it.bi > it.ai) { const t = unten ? -4 : 4; svg += `<path d="M${it.x} ${yk + t}V${yk}H${it.x1}V${yk + t}" stroke="${col}" stroke-width="1.6" fill="none"/>`; }
        const px = left + 11, y1 = unten ? y : y + 22, yb = y1 + (unten ? -8 : 8);
        svg += px === it.x ? `<line x1="${it.x}" y1="${y1}" x2="${it.x}" y2="${yk}" stroke="${col}" stroke-width="1.1" stroke-dasharray="3 3"/>` : `<path d="M${px} ${y1}V${yb}L${it.x} ${yb + (unten ? -8 : 8)}V${yk}" stroke="${col}" stroke-width="1.1" stroke-dasharray="3 3" fill="none"/>`;
        h += `<span class="gc-dot" style="left:${it.x}px;top:${yk}px;--c:${col}"></span><button type="button" class="gc-vpin" data-vnt="${e(it.n.id)}" style="left:${left}px;top:${y}px;--c:${col}" title="${e(it.n.title || 'Note')}">${it.nr}</button>`;
      });
    });
    if (S.mark && S.mark.d) { const ai = naechster(S.mark.d), c = S.kz[ai]; h += `<span class="gc-dot gc-dot-neu" style="left:${xOf(ai)}px;top:${yOf((c.o + c.c) / 2)}px"></span>`; }
    M.innerHTML = `<svg class="gc-mk-svg" width="${PW}" height="${PH}">${svg}</svg>${h}${S.mark ? `<span class="gc-hint">${S.mark.d ? 'Tap where the label goes' : 'Tap a candle to mark'} · Esc cancels</span>` : ''}`;
    // Liste (2 rechts, 3 unten): neueste zuerst, Nummer = dieselbe wie im Chart
    if (E.NL) {
      if (vp.art === '2' || vp.art === '3') {
        const l = vp.it.slice().reverse();
        E.NL.innerHTML = `<div class="gc-nl-hd"><b>Notes in view</b><span>${l.length}</span></div>` + (l.length ? `<div class="gc-nl-l">${l.map(x => `<button type="button" class="gc-nl-z" data-vnt="${e(x.n.id)}" style="--c:${farbeB(x.n.bias)}">${nr(x, 'gc-nl-n')}<span class="gc-nl-t">${tag(x.n)}<span>${e(x.n.title || 'Note')}</span></span><span class="gc-nl-d">${e(tagKurz(x.n.pm.d))}</span></button>`).join('')}</div>` : '<div class="gc-nl-leer"><i>No notes in this range</i></div>');
      } else E.NL.innerHTML = '';
    }
  }
  function marker() {
    const M = E.M; if (!M) return;
    if (LAYOUT !== 'now') { markerVariante(); return; }
    if (E.NL) E.NL.innerHTML = '';
    // Ebene nur ueber der Chartflaeche: Kaesten ragen nie in die Achsen (dort greift sonst das Strecken nicht)
    M.style.right = AX_R + 'px'; M.style.bottom = AX_B + 'px';
    const e = H.escH, PW = pw(), PH = ph();
    let svg = '', h = '';
    const belegt = [];   // feste Kaesten (ohne eigene Lage) weichen einander nach oben aus - nichts ueberlappt
    const klammern = [];   // Phasen-Klammern (854), stapeln sich, wenn sie sich zeitlich ueberschneiden
    S.notes.slice().sort((x, y) => String(x.pm.d).localeCompare(String(y.pm.d))).forEach(n => {
      const ai = naechster(n.pm.d); if (ai < 0) return;
      const c = S.kz[ai], fr = fremd(n), fest = fr || n.pm.bp == null;
      let ax = xOf(ai), ay = yOf((c.o + c.c) / 2), ph = '';
      // ── PHASE (Nutzer 2026-12-05: "Wenn an manchen Tagen immer noch der Faktor den Preis bewegt wie an anderen
      // Tagen ... nicht noch einen Marker ... sondern ebenfalls so kennzeichnest") - pm.bis = letzter Tag desselben
      // Treibers: EINE Klammer ueber allen Kerzen der Phase (ueber dem hoechsten Docht, sonst unter dem tiefsten),
      // der Kasten haengt an ihrer Mitte. Die Klammer liegt nie auf einer Kerze und ist Hindernis fuer jeden Kasten.
      const bi2 = n.pm.bis && n.pm.bis > n.pm.d ? naechster(n.pm.bis) : -1;
      if (bi2 > ai) {
        let hi = -Infinity, lo = Infinity;
        for (let i = ai; i <= bi2; i++) { const k = S.kz[i]; if (!k) continue; hi = Math.max(hi, k.h != null ? k.h : Math.max(k.o, k.c)); lo = Math.min(lo, k.l != null ? k.l : Math.min(k.o, k.c)); }
        const x0 = xOf(ai), x1 = xOf(bi2);
        let unten = false, yb = yOf(hi) - 9;
        if (yb < 14) { unten = true; yb = yOf(lo) + 9; }
        for (let w = 0; w < 8 && klammern.some(q => q.x0 < x1 + 6 && q.x1 > x0 - 6 && Math.abs(q.y - yb) < 8); w++) yb += unten ? 8 : -8;
        klammern.push({ x0, x1, y: yb });
        const t = unten ? -5 : 5, colP = n.bias === 'bull' ? H.BC.bull : n.bias === 'bear' ? H.BC.bear : H.BC.neu;
        ph = `<path class="gc-ph" data-nt="${e(n.id)}" data-s="${x0},${yb},${x1}" d="M${x0} ${yb + t}V${yb}H${x1}V${yb + t}" stroke="${colP}" stroke-width="1.6" fill="none"/>`;
        ax = (x0 + x1) / 2; ay = yb;
        if (x1 < -40 || x0 > PW + 40) return;
      }
      const bi = n.pm.bd ? naechster(n.pm.bd) : ai;
      const bx = fr ? ax : xOf(bi);
      let by = !fest ? yOf(+n.pm.bp) : ay - 60;
      if (fest) { let w = 0; while (w++ < 12 && belegt.some(q => Math.abs(q.x - bx) < 170 && Math.abs(q.y - by) < 30)) by -= 32; belegt.push({ x: bx, y: by }); }
      // Am rechten Rand nach links aufklappen (gemessen 390 px: Kasten sonst auf eine Buchstabenbreite gequetscht);
      // Breite = Inhalt (max-content), hoechstens 240 px bzw. 48 % der Flaeche - so passt er immer auf eine Seite
      const links = bx > Math.max(PW / 2, PW - 250);
      if (!ph && (ax < -40 || ax > PW + 40) && (bx < -40 || bx > PW + 40)) return;
      const col = n.bias === 'bull' ? H.BC.bull : n.bias === 'bear' ? H.BC.bear : H.BC.neu;
      svg += ph + `<line data-nt="${e(n.id)}" x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${col}" stroke-width="1.3"/>`;
      h += `<span class="gc-dot" style="left:${ax}px;top:${ay}px;--c:${col}"></span><button type="button" class="gc-nt${fr ? ' gc-nt-fr' : ''}${links ? ' gc-nt-l' : ''}" data-nt="${e(n.id)}"${fest ? ' data-fest="1"' : ''} style="left:${kl(bx, 4, PW - 4)}px;top:${kl(by, 4, PH - 4)}px;--c:${col}" title="${fr ? 'Tap for details · double-tap to edit' : 'Drag to move · tap for details · double-tap to edit'}">${S.paar ? `<i class="gc-nt-a">${e(n.pm.a)}</i>` : ''}${e(String(n.title || 'Note'))}${S.auf === n.id && n.body ? `<span class="gc-nt-bd">${String(n.body).split('\n').map(z => `<span>${e(z)}</span>`).join('')}</span>` : ''}</button>`;
    });
    if (S.mark && S.mark.d) { const ai = naechster(S.mark.d), c = S.kz[ai]; h += `<span class="gc-dot gc-dot-neu" style="left:${xOf(ai)}px;top:${yOf((c.o + c.c) / 2)}px"></span>`; }
    M.innerHTML = `<svg class="gc-mk-svg" width="${PW}" height="${PH}">${svg}</svg>${h}${S.mark ? `<span class="gc-hint">${S.mark.d ? 'Tap where the label goes' : 'Tap a candle to mark'} · Esc cancels</span>` : ''}`;
    kaestenAnordnen();
    // Aufgeklappter Kasten (Stichpunkte) bleibt ganz in der Flaeche - sonst oben/unten abgeschnitten (848, gemessen AUD 1Y)
    const auf = S.auf && M.querySelector(`.gc-nt[data-nt="${CSS.escape(S.auf)}"]`);
    if (auf) { const mr = M.getBoundingClientRect(), r = auf.getBoundingClientRect(), t = parseFloat(auf.style.top) || 0;
      if (r.top < mr.top + 4) auf.style.top = (t + (mr.top + 4 - r.top)) + 'px'; else if (r.bottom > mr.bottom - 4) auf.style.top = (t - (r.bottom - mr.bottom + 4)) + 'px'; }
  }
  function markUmschalten() { S.mark = S.mark ? null : { d: null }; knoepfe(); marker(); }
  function markKlick(x, y) {
    if (!S.mark || !S.kz.length) return false;
    const i = kl(Math.round(iOf(x)), 0, S.kz.length - 1);
    if (!S.mark.d) { S.mark.d = S.kz[i].d; marker(); return true; }
    S.mark.bd = S.kz[i].d; S.mark.bp = +vOf(y).toPrecision(7);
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
      H.research().notes.push({ id, fids: [], title: t, body: '', tags: ['chart'], fav: false, pin: false, arch: false, ts: now, up: now, bias: S.markBias || 'neu', evt: null, asset: '', pm });
      H.save();
    } catch (e) { alert('The note could not be saved: ' + (e && e.message || e)); return; }
    S.mark = null; H.guardArm('mGcMark'); H.closeM('mGcMark'); laden(); knoepfe(); zeichnen();
  }
  function markerVerschieben(nid, x, y) {
    const n = H.resNotes().find(q => q && q.id === nid && q.pm); if (!n) return;
    try {
      const i = kl(Math.round(iOf(x)), 0, S.kz.length - 1), pm = Object.assign({}, n.pm);
      pm.bd = S.kz[i].d; pm.bo = 0; pm.bp = +vOf(y).toPrecision(7); delete pm.by;
      // Analyse-Marker (seed 'ce'): verschoben = eigene Notiz mit derselben Id, ersetzt den Seed (848)
      H.pushU(); if (n.seed) delete n.seed; n.pm = pm; n.up = new Date().toISOString(); H.save();
    } catch (e) { alert('The note could not be moved: ' + (e && e.message || e)); }
    laden(); zeichnen();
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
      AKTIV = api;
      const nt = e.target.closest && e.target.closest('.gc-nt');
      const vb = e.target.closest && e.target.closest('[data-vnt]');
      const p = lokal(e); zeiger.set(e.pointerId, p);
      try { f.setPointerCapture(e.pointerId); } catch (x) { }
      if (G && G.lang) clearTimeout(G.lang);
      if (zeiger.size === 2) { const [a, b] = [...zeiger.values()]; G = { art: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2 }; return; }
      const art = nt ? 'nt' : p.x > pw() ? 'achse' : (kreuzAn() && !S.mark) ? 'kreuz' : 'pan';
      G = { art, x: p.x, y: p.y, i0: S.i0, i1: S.i1, lo: S.yLo, hi: S.yHi, nid: nt && nt.dataset.nt, fr: !!(nt && nt.classList.contains('gc-nt-fr')), weit: false,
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
      if (G.art === 'pan' && G.weit && !S.mark) { const sh = dx / (pw() / (G.i1 - G.i0)); S.i0 = G.i0 - sh; S.i1 = G.i1 - sh; begrenzen(); S.aktiv = null; knoepfe(); zeichnen(); return; }
      if (G.art === 'achse' && G.weit) { const f2 = Math.exp(dy * 0.006), m = (G.lo + G.hi) / 2, r = (G.hi - G.lo) / 2 * f2; if (!S.manY) { S.manY = true; knoepfe(); } S.yLo = m - r; S.yHi = m + r; zeichnen(); return; }
      if (G.art === 'nt' && G.weit && !G.fr) { const b = f.querySelector(`.gc-nt[data-nt="${CSS.escape(G.nid)}"]`); if (b) { b.style.left = kl(p.x, 4, pw() - 4) + 'px'; b.style.top = kl(p.y, 4, ph() - 4) + 'px'; } }
    });
    const ende = e => {
      const p = lokal(e); zeiger.delete(e.pointerId);
      if (G && G.lang) { clearTimeout(G.lang); G.lang = 0; }
      if (G && G.art === 'nt') { if (G.weit && !G.fr) markerVerschieben(G.nid, kl(p.x, 4, pw() - 4), kl(p.y, 4, ph() - 4)); else if (!G.weit) {
        // Nutzer 2026-12-02: Doppeltipp = Fenster zum Bearbeiten/Loeschen; einfacher Tipp klappt die Stichpunkte auf
        const t = Date.now();
        if (S.tipp && S.tipp.id === G.nid && t - S.tipp.t < 400) { S.auf = S.tipp.vor; S.tipp = null; marker(); try { H.openResNote(G.nid); } catch (x) { alert('The note could not be opened.'); } }
        else { S.tipp = { id: G.nid, t, vor: S.auf }; S.auf = S.auf === G.nid ? null : G.nid; marker(); }
      } }
      else if (G && G.art === 'kreuz' && !G.weit && !G.neu) kreuzWeg();   // kurz ins Leere = Kreuz weg
      else if (G && G.art === 'pan' && !G.weit && G.vnid && !S.mark) { try { H.openResNote(G.vnid); } catch (x) { alert('The note could not be opened.'); } }   // Varianten: Tipp = Notiz
      else if (G && G.art === 'pan' && !G.weit) markKlick(p.x, p.y);
      if (!zeiger.size) G = null;
    };
    f.addEventListener('pointerup', ende); f.addEventListener('pointercancel', e => { zeiger.delete(e.pointerId); if (G && G.lang) clearTimeout(G.lang); G = null; });
    f.addEventListener('contextmenu', e => e.preventDefault());   // langes Druecken oeffnet kein Systemmenue
    f.addEventListener('wheel', e => {
      e.preventDefault(); AKTIV = api; const p = lokal(e);
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { const d = (e.deltaX || e.deltaY) / slot(); S.i0 += d; S.i1 += d; begrenzen(); }
      else zoomUm(p.x, Math.exp(e.deltaY * 0.0015));
      zeichnen();
    }, { passive: false });
    f.addEventListener('dblclick', ev => { if (ev.target && ev.target.closest && ev.target.closest('.gc-nt,[data-vnt]')) return; if (S.start) { S.i0 = S.start.i0; S.i1 = S.start.i1; } S.manY = false; knoepfe(); zeichnen(); });
    new ResizeObserver(() => { if (offen()) { groesse(); zeichnen(); } }).observe(f);
    // Liste der Varianten 2/3 (ausserhalb der Flaeche): Tipp = Notizfenster
    if (E.NL) E.NL.addEventListener('click', ev => { const z = ev.target.closest && ev.target.closest('[data-vnt]'); if (z) { try { H.openResNote(z.dataset.vnt); } catch (x) { alert('The note could not be opened.'); } } });
  }
  // V5: Tastatur (der globale Hoerer ruft die aktive, sichtbare Instanz)
  function taste(e) {
    const n = S.kz.length; if (!n) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (S.hov < 0) S.hov = n - 1; S.hov = kl(S.hov + (e.key === 'ArrowLeft' ? -1 : 1), 0, n - 1); const c = S.kz[S.hov]; S.hy = yOf(c.c); if (xOf(S.hov) < 0 || xOf(S.hov) > pw()) { const sp = S.i1 - S.i0; S.i0 = S.hov - sp / 2; S.i1 = S.i0 + sp; begrenzen(); } zeichnen(); }
    else if (e.key === '+' || e.key === '=') { zoomUm(pw() / 2, 0.8); zeichnen(); }
    else if (e.key === '-') { zoomUm(pw() / 2, 1.25); zeichnen(); }
    else if (e.key === 'Home') { const sp = S.i1 - S.i0; S.i1 = n - 1 + sp * 0.04; S.i0 = S.i1 - sp; zeichnen(); }
    else if (e.key === 'Escape' && S.mark) { e.stopPropagation(); S.mark = null; knoepfe(); marker(); }
    else if (e.key === 'Escape' && kreuzAn()) { e.stopPropagation(); kreuzWeg(); }
  }
  // V5: Bild speichern (mit Markern als Kaesten)
  function bild() {
    try {
      if (!S.kz.length) { alert('There is no chart to save yet.'); return; }
      const cv = E.cv, out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height;
      const ctx = out.getContext('2d'); zeichnenJetzt(ctx);
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.font = `600 12px ${getComputedStyle(document.body).fontFamily}`;
      E.f.querySelectorAll('.gc-nt').forEach(b => { const w = ctx.measureText(b.textContent).width + 16, x = parseFloat(b.style.left) - (b.classList.contains('gc-nt-l') ? w : 0), y = parseFloat(b.style.top);
        ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 12, w, 24); ctx.strokeStyle = getComputedStyle(b).getPropertyValue('--c'); ctx.strokeRect(x, y - 12, w, 24); ctx.fillStyle = '#141B2E'; ctx.textBaseline = 'middle'; ctx.fillText(b.textContent, x + 8, y); });
      const a = document.createElement('a'); a.href = out.toDataURL('image/png'); a.download = `${String(S.q).replace('/', '')}-${S.kz[S.kz.length - 1].d}.png`; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { alert('The image could not be saved: ' + (e && e.message || e)); }
  }

  const api = {
    root, S, setzen, offen, taste, bild, markSpeichern, markFensterZeigen, knoepfe,
    bereich(r) { const x = RANGES.find(z => z[0] === r); if (!x) return; bereich(x[1]); S.aktiv = r; knoepfe(); zeichnen(); },
    auto() { S.manY = false; knoepfe(); zeichnen(); },
    mark: markUmschalten,
    neu() { if (S.q) { laden(); zeichnen(); } },
    pruef() { if (!S.kz.length) return; const c = S.kz[S.kz.length - 1]; S.mark = { d: c.d }; markKlick(xOf(S.kz.length - 1), yOf(c.c)); },
    zustand() { return { id: S.q, i0: S.i0, i1: S.i1, n: S.kz.length, lo: S.yLo, hi: S.yHi, hov: S.hov, mark: S.mark, notes: S.notes.length }; },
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
export function gcLayout(v) {
  LAYOUT = LAYOUTS.some(x => x[0] === v) ? v : 'now';
  INST.forEach(i => { try { i.knoepfe(); if (i.offen()) i.neu(); } catch (e) { } });
}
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
Object.assign(window, { gcLayout, gcMarkPruef, gcAuf, gcBereich, gcAuto, gcEma, gcMark, gcMarkBias, gcMarkAsset, gcMarkSpeichern, gcBild, gcZustand });
