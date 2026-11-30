'use strict';
// ══ RISK SENTIMENT: Dashboard-Karte (Nutzer 2026-11-29/30, VERSION-CHECK-840) ══════════════
// Nutzer: "was es fuer gute Risk-Sentiment-Indikatoren gibt ... neue Karte, wo du einmal den aktuellen
// Wert zeigst, die Extremwerte und dann so ein Diagramm ... wo die Extremwerte markiert sind und ...
// den Verlauf ... Historie ... jeden Tag updaten ... die Insights-Karte wird kleiner und der Platz, der
// entsteht, ist dann fuer die neue Karte". Rueckfragen: ALLE umschaltbar, Extreme aus der eigenen
// Historie (unterste / oberste 5 % aller Werte der Reihe).
// Daten: risk_sentiment.json (tools/risiko.mjs, Workflow-Schritt "Fetch risk sentiment"). Nie geschaetzt:
// fehlt die Datei, steht das da; eine veraltete Reihe (NFCI: Quelle seit 04/2026 ohne neuen Wert) traegt
// sichtbar "Stale" mit ihrem echten Datum.
// Gewaehlter Reiter und Zeitraum = nur Sitzung (wie andere Ansichtswahlen, docs/state-sync.md).

let H = null;
export function risikoHelfer(h) { H = h; }
export let RISK_SENT = null;
let _laedt = false, _fehler = false, _wahl = 'vix', _zeit = '5Y';
const REITER = [['stress', 'Stress indices', ['ofr', 'ciss', 'nfci']], ['markt', 'Market', ['vix', 'move', 'vixkurve', 'skew', 'audjpy']]];
const ZEITEN = [['1Y', 1], ['5Y', 5], ['Max', 0]];

export function risikoLaden() {
  if (_laedt || RISK_SENT) return;
  _laedt = true;
  fetch(H.DATA_BASE + 'risk_sentiment.json?t=' + Date.now(), { signal: AbortSignal.timeout(H.FEED_TIMEOUT_MS), cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d && d.ind && typeof d.ind === 'object') { RISK_SENT = d; _fehler = false; } else _fehler = true; })
    .catch(() => { _fehler = true; })
    .finally(() => { _laedt = false; risikoNachziehen(); });
}
export function risikoNeu() { RISK_SENT = null; risikoLaden(); }   // stuendlicher Feed-Takt

// Zustand eines Werts gegen die Extremzonen der eigenen Historie
function lage(r, v) {
  const angst = r.hoch === 'angst';
  if (v >= r.p95) return { t: angst ? 'Extreme stress' : 'Extreme risk-on', c: angst ? H.BC.bear : H.BC.bull, extrem: true };
  if (v <= r.p5) return { t: angst ? 'Extreme calm' : 'Extreme risk-off', c: angst ? H.BC.bull : H.BC.bear, extrem: true };
  return { t: 'Normal range', c: H.BC.neu, extrem: false };
}
const fmt = (r, v) => { const n = Math.abs(v) >= 100 ? 1 : Math.abs(v) >= 10 ? 2 : Math.abs(v) >= 1 ? 2 : 3; return (+v).toFixed(r.id === 'vixkurve' ? 3 : n); };
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

function diagramm(r) {
  const jahre = (ZEITEN.find(z => z[0] === _zeit) || ZEITEN[1])[1];
  const ab = jahre ? new Date(Date.now() - jahre * 365.25 * 864e5).toISOString().slice(0, 10) : '';
  const pts = (r.h || []).filter(p => p[0] >= ab);
  if (pts.length < 2) return '<div class="rs-leer"><i>Not enough history in this range</i></div>';
  const vals = pts.map(p => p[1]);
  let lo = Math.min(...vals, r.p5), hi = Math.max(...vals, r.p95);
  const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
  const W = 600, Hh = 160, n = pts.length;
  const x = i => i / (n - 1) * W, y = v => (1 - (v - lo) / (hi - lo)) * Hh;
  const angst = r.hoch === 'angst', obenF = angst ? H.BC.bear : H.BC.bull, untenF = angst ? H.BC.bull : H.BC.bear;
  const pfad = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
  let iMax = 0, iMin = 0; vals.forEach((v, i) => { if (v > vals[iMax]) iMax = i; if (v < vals[iMin]) iMin = i; });
  // Extremzonen = Flaechen ueber der 95-%- und unter der 5-%-Grenze, Grenzen gestrichelt
  const svg = `<svg class="rs-svg" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" aria-hidden="true">
    <rect x="0" y="0" width="${W}" height="${y(r.p95).toFixed(1)}" fill="${obenF}" opacity=".10"/>
    <rect x="0" y="${y(r.p5).toFixed(1)}" width="${W}" height="${(Hh - y(r.p5)).toFixed(1)}" fill="${untenF}" opacity=".10"/>
    <line x1="0" x2="${W}" y1="${y(r.p95).toFixed(1)}" y2="${y(r.p95).toFixed(1)}" stroke="${obenF}" stroke-dasharray="5 4" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity=".7"/>
    <line x1="0" x2="${W}" y1="${y(r.p5).toFixed(1)}" y2="${y(r.p5).toFixed(1)}" stroke="${untenF}" stroke-dasharray="5 4" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity=".7"/>
    <path d="${pfad}" fill="none" stroke="var(--t1)" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  </svg>`;
  // Beschriftung als HTML ueber dem gestreckten SVG (docs/design-system.md), im selben Rahmen wie Linie und Punkte
  const ticks = H.achsenTicks(lo, hi, 4), schritt = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  const dez = schritt >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(schritt) - 1e-9));   // so viele Stellen, wie der Schritt braucht
  const yL = ticks.map(t => `<span class="rs-ay" style="top:${((1 - (t - lo) / (hi - lo)) * 100).toFixed(2)}%">${(+t).toFixed(dez)}</span>`).join('');
  const xL = [[0, 0, 'start'], [50, Math.floor((n - 1) / 2), 'mid'], [100, n - 1, 'end']].map(([pc, i, an]) => `<span class="rs-ax ${an}" style="left:${pc}%">${H.escH(H.fmtDayHdr(pts[i][0]))}</span>`).join('');
  const pk = [[iMax, 'High in range'], [iMin, 'Low in range']].map(([i, w]) => ({ xPct: x(i) / W * 100, yPct: y(vals[i]) / Hh * 100, farbe: lage(r, vals[i]).c, tip: `${w} ${fmt(r, vals[i])} · ${H.fmtDayHdr(pts[i][0])}`, klick: '' }));
  const hp = pts.map((p, i) => { const l = lage(r, p[1]); return { fx: x(i) / W, fy: y(p[1]) / Hh, col: l.c, t: p[0], tip: `<div class="chv-tip-d">${H.escH(H.fmtDayHdr(p[0]))}</div><b>${fmt(r, p[1])}</b>${l.extrem ? ` · <span style="color:${l.c}">${l.t}</span>` : ''}` }; });
  return `<div class="rs-chart"><div class="rs-plot">${H.chartHoverWrap(svg, hp, 'position:absolute;inset:0')}${H.chartPunkteHtml(pk)}${yL}${xL}</div></div>`;
}
export function risikoHtml() {
  if (!RISK_SENT) {
    if (!_fehler) risikoLaden();
    return _fehler ? `<div class="rs-leer"><b>Risk data unavailable</b><i>risk_sentiment.json could not be loaded</i></div>` : `<div class="rs-leer"><i>Loading risk data</i></div>`;
  }
  const ind = RISK_SENT.ind;
  if (!ind[_wahl]) _wahl = Object.keys(ind)[0];
  const r = Object.assign({ id: _wahl }, ind[_wahl]);
  if (!r || !r.last) return `<div class="rs-leer"><b>No data</b></div>`;
  const e = H.escH, v = r.last[1], l = lage(r, v);
  const opt = REITER.map(([g, gt, ids]) => `<optgroup label="${gt}">${ids.filter(id => ind[id]).map(id => { const x = ind[id], lx = lage(x, x.last[1]); return `<option value="${id}"${id === _wahl ? ' selected' : ''}>${e(x.kurz)}${lx.extrem ? ' · ' + lx.t : ''}${x.stale ? ' · stale' : ''}</option>`; }).join('')}</optgroup>`).join('');
  const d = r.prev ? v - r.prev[1] : null;
  const angst = r.hoch === 'angst';
  const zeit = `<div class="perf-winbar rs-zeit" role="group" aria-label="Time range">${ZEITEN.map(([z]) => `<button class="perf-win${z === _zeit ? ' on' : ''}" onclick="risikoZeit('${z}')">${z}</button>`).join('')}</div>`;
  const leiste = `<div class="rs-leiste"><select class="dw-sel rs-wahl" onchange="risikoWahl(this.value)" aria-label="Risk gauge">${opt}</select>${zeit}</div>`;
  const kopf = `<div class="rs-wert">
      <b class="rs-big" style="color:${l.extrem ? l.c : 'var(--t0)'}">${fmt(r, v)}</b>${d != null ? `<span class="rs-d" style="color:${d === 0 ? 'var(--t3)' : (d > 0) === angst ? H.BC.bear : H.BC.bull}">${d > 0 ? '+' : ''}${fmt(r, d)}</span>` : ''}
      <span class="rs-tag" style="--c:${l.c}">${l.t}</span>
      <span class="rs-pct"><b>${ord(r.pct)}</b> pct · since ${e(String(r.ab).slice(0, 4))}</span>
    </div>
    <div class="rs-ext"><span><b style="color:${angst ? H.BC.bear : H.BC.bull}">≥ ${fmt(r, r.p95)}</b> <i>${angst ? 'extreme stress' : 'extreme risk-on'}</i></span><span><b style="color:${angst ? H.BC.bull : H.BC.bear}">≤ ${fmt(r, r.p5)}</b> <i>${angst ? 'extreme calm' : 'extreme risk-off'}</i></span><span>${r.stale ? '<span class="rs-stale">Stale</span> ' : ''}<i>${r.stale ? 'last' : 'as of'}</i> <b>${e(H.fmtDayHdr(r.last[0]))}</b> · <a href="${e(r.link)}" target="_blank" rel="noopener" title="${e(r.was)} · record ${fmt(r, r.max[1])} (${e(H.fmtDayHdr(r.max[0]))}), low ${fmt(r, r.min[1])} (${e(H.fmtDayHdr(r.min[0]))})">${e(r.quelle)} ↗</a></span></div>`;
  return `<div class="rs">${leiste}${kopf}${diagramm(r)}</div>`;
}
export function risikoWahl(id) { _wahl = id; risikoNachziehen(); }
export function risikoZeit(z) { _zeit = z; risikoNachziehen(); }
// nur die Karte tauschen (das Dashboard baut sein Geruest nur einmal)
export function risikoNachziehen() {
  const b = document.querySelector('#dashWidgets [data-slot="risk"] .dw-body'); if (!b) return;
  b.innerHTML = risikoHtml();
  try { H.attachChartHovers(b); } catch (e) { }
}
Object.assign(window, { risikoWahl, risikoZeit });
