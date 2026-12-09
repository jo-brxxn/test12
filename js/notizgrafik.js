'use strict';
// ══ NOTES: MARKET MAP (Nutzer 2026-12-09, VERSION-CHECK-877/879) ════════════════════════════════════════
// Nutzer: "bei der Notes-Kategorie ... Wirtschaftsgrafik bzw. Mindmap ... was aktuell die Maerkte antreibt, was
// Sorgen sind und worauf gesetzt wird ... auf der Grafik ... nur die Ueberschrift ... zu jeder Notiz eine Karte".
// 877: 10 Varianten als Vorschau (Leiste 1-10). 879, Nutzer: "Version 7 ist am besten aber mach bitte die Market
// Map oben und darunter die ganzen Karten dazu ... wenn man auf einen Stichpunkt der Market Map klickt, es runter
// scrollt zu der Karte ... 5 Stueck, dass dann da immer neue Begriffe stehen ... 5 neue Varianten ... nicht mit
// diesem Preis-In ... sondern ein Ranking nach Wichtigkeit ... grafisch schoen" + "am iPad direkt die komplette
// Market Map sehen. Also die darf nicht zu gross sein."
// Rueckfragen: erst Platzhalter; bisherige Themenkarten bleiben ganz unten; Ranking = feste Reihenfolge 1, 2, 3 ...
//
// ⚠ REINE VORSCHAU: Beispielinhalt, KEINE Daten, KEIN Speichern, KEIN Sync (kein Nutzer-Zustand; Begriffe- und
// Ranking-Wahl gelten nur fuer die Sitzung). Sichtbar als "example content" markiert (Regel 4).
// Baum = Variante 7 (Mind map 2). Gezeichnet in der GEMESSENEN Breite der Karte (Schrift bleibt echte Groesse,
// Regel "Diagramme in echter Groesse"), unter 640 px senkrecht. Neu gezeichnet per ResizeObserver.

const C = { navy: '#0D1B2F', blue: '#0B5FCC', blue2: '#2C64C8', lb: '#8FB4EA', lb2: '#DCE7F7', lb3: '#EEF3FA', grey: '#55617A', grey2: '#A3AFC2', grey3: '#E3E8F0', ink: '#141B2E' };
const AESTE = ['drv', 'wor', 'bet'];
// Beispiel: k = Ast, Reihenfolge im Array = Rang innerhalb des Astes (1 = wichtigstes)
const N = [
  { id: 'fed', t: 'Fed rate cuts', k: 'drv', l: ['3 cuts expected for 2027', 'Dot plot shows only 2', 'Watch: CPI 15 Dec'] },
  { id: 'ai', t: 'AI capex boom', k: 'drv', l: ['Hyperscalers +40 % capex', 'Carries S&P earnings'] },
  { id: 'con', t: 'Consumer spending', k: 'drv', l: ['Retail sales steady', 'Wage growth still above inflation'] },
  { id: 'inf', t: 'Sticky inflation', k: 'wor', l: ['Core PCE not falling', 'Tariffs feed goods prices'] },
  { id: 'tar', t: 'Tariffs', k: 'wor', l: ['New round on EU goods', 'Margins under pressure'] },
  { id: 'def', t: 'Deficit · bond yields', k: 'wor', l: ['10Y back above 4.6 %', 'Heavy Treasury supply'] },
  { id: 'lab', t: 'Labour market cooling', k: 'wor', l: ['Payrolls slowing', 'Jobless claims edging up'] },
  { id: 'pol', t: 'US politics · Democrats', k: 'wor', l: ['Budget fight in Congress', 'Shutdown risk in Q1'] },
  { id: 'oil', t: 'Oil · Middle East', k: 'wor', l: ['Supply risk at Hormuz', 'Brent swings ±5 %'] },
  { id: 'cyb', t: 'Cybersecurity risk', k: 'wor', l: ['Attack on banks = tail risk', 'Hardly on the radar'] },
  { id: 'chn', t: 'China stimulus', k: 'bet', l: ['New credit package expected', 'Lifts metals and AUD'] },
  { id: 'sft', t: 'Soft landing', k: 'bet', l: ['Growth slows, no recession', 'Base case of most banks'] },
];
const rangVon = n => N.filter(x => x.k === n.k).indexOf(n) + 1;
const astListe = k => N.filter(n => n.k === k);

// ── Begriffe 1-5 fuer die drei Aeste (Nutzer: "Driving und Worries gut ... das andere ... 5 Stueck") ──
const BEGRIFFE = [
  { drv: 'Driving', wor: 'Worries', bet: 'Hopes', n: 'Driving · Worries · Hopes' },
  { drv: 'Tailwinds', wor: 'Headwinds', bet: 'Wildcards', n: 'Tailwinds · Headwinds · Wildcards' },
  { drv: 'Drivers', wor: 'Risks', bet: 'Catalysts', n: 'Drivers · Risks · Catalysts' },
  { drv: 'Fuel', wor: 'Brakes', bet: 'Upside bets', n: 'Fuel · Brakes · Upside bets' },
  { drv: 'Carrying it', wor: 'Weighing on it', bet: 'Waiting for', n: 'Carrying it · Weighing on it · Waiting for' },
];
// ── Ranking-Darstellung 1-5 (feste Reihenfolge, Platz 1 = wichtigstes) ──
const RANKING = [
  { n: 'Numbered', s: '<b>Badge</b> with the place in front of each title' },
  { n: 'Fading', s: '<b>Place 1</b> strongest colour, every place below a step lighter' },
  { n: 'Weight bars', s: '<b>Bar</b> next to each title, the longer the more important' },
  { n: 'Top 3', s: '<b>Top 3</b> as large titles, the rest as a quiet list' },
  { n: 'Line weight', s: '<b>Branch line</b> thicker the more important, place as a small number' },
];

const FARBE = { drv: C.blue, wor: C.navy, bet: C.blue2 };
const tw = (t, fs = 12) => t.length * fs * 0.56 + 22;
// Abstufungen fuer "Fading" (Platz 1 = volle Farbe); Text ab hellen Stufen dunkel
const STUFEN = { drv: ['#0B5FCC', '#3D7ED6', '#6F9EE1', '#A3C1EC'], wor: ['#0D1B2F', '#26344C', '#3F4D69', '#5B6884', '#7B86A0', '#9BA5BA', '#BCC4D3'] };
function pille(x, y, n, o = {}) {
  const fs = o.fs || 12, h = o.h || 24, w = tw(n.t, fs);
  let fill = n.k === 'bet' ? '#fff' : FARBE[n.k], ink = n.k === 'bet' ? C.blue : '#fff', sw = 1.4, fw = o.fw || 600;
  if (o.stufe != null && n.k !== 'bet') { const st = STUFEN[n.k], i = Math.min(o.stufe, st.length - 1); fill = st[i]; ink = i >= (n.k === 'drv' ? 2 : 4) ? C.ink : '#fff'; }
  if (o.stufe != null && n.k === 'bet') sw = Math.max(0.8, 2.2 - o.stufe * 0.7);
  return { w, svg: `<rect x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="${n.k === 'bet' ? C.blue2 : 'none'}" stroke-width="${sw}"/><text x="${x + w / 2}" y="${y + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="${fw}" fill="${ink}">${n.t}</text>` };
}

let _begr = 0, _rank = 0, _info = '', _ro = null;

// ── Ein Blatt in der gewaehlten Ranking-Darstellung; gibt {svg, w} zurueck (w = belegte Breite ab x) ──
function blatt(x, y, n, R, barX, barMax) {
  const r = rangVon(n), anz = astListe(n.k).length;
  const klick = s => `<g class="ng-leaf" data-id="${n.id}" onclick="ngGeh('${n.id}')" role="button" tabindex="0" aria-label="${n.t}, place ${r}">${s}</g>`;
  if (R === 0) { // Numbered
    const b = `<circle cx="${x + 10}" cy="${y}" r="10" fill="${C.lb3}" stroke="${FARBE[n.k]}" stroke-width="1.2"/><text x="${x + 10}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${FARBE[n.k]}">${r}</text>`;
    const p = pille(x + 26, y, n); return { svg: klick(b + p.svg), w: 26 + p.w };
  }
  if (R === 1) { // Fading
    const p = pille(x, y, n, { stufe: r - 1 }); return { svg: klick(p.svg + `<text x="${x + p.w + 8}" y="${y + 4}" font-size="11" font-weight="700" fill="${C.grey}">${r}</text>`), w: p.w + 20 };
  }
  if (R === 2) { // Weight bars (Laenge nach Platz, keine Messgroesse)
    const p = pille(x, y, n), len = Math.max(10, barMax * (anz - r + 1) / anz);
    const bar = `<rect x="${barX}" y="${y - 4}" width="${barMax}" height="8" rx="4" fill="${C.grey3}"/><rect x="${barX}" y="${y - 4}" width="${len}" height="8" rx="4" fill="${n.k === 'bet' ? C.lb : FARBE[n.k]}"/><text x="${barX + barMax + 8}" y="${y + 4}" font-size="11" font-weight="700" fill="${C.grey}">${r}</text>`;
    return { svg: klick(p.svg + bar), w: barX - x + barMax + 22 };
  }
  if (R === 3) { // Top 3
    if (r <= 3) { const p = pille(x, y, n, { fs: 12.5, h: 26, fw: 700 }); return { svg: klick(p.svg + `<text x="${x + p.w + 8}" y="${y + 4}" font-size="11" font-weight="800" fill="${FARBE[n.k]}">${r}</text>`), w: p.w + 20 }; }
    return { svg: klick(`<rect x="${x}" y="${y - 10}" width="${tw(n.t, 11.5) + 14}" height="20" fill="transparent"/><text x="${x + 4}" y="${y + 4}" font-size="11.5" font-weight="600" fill="${C.grey}"><tspan font-weight="800">${r}.</tspan> ${n.t}</text>`), w: tw(n.t, 11.5) + 14 };
  }
  // Line weight: Linie wird beim Ast gezeichnet, hier nur Pille + kleine Zahl
  const p = pille(x, y, n); return { svg: klick(p.svg + `<text x="${x + p.w + 8}" y="${y + 4}" font-size="11" font-weight="700" fill="${C.grey}">${r}</text>`), w: p.w + 20 };
}
const linienBreite = (R, n) => R === 4 ? Math.max(1, 4.6 - (rangVon(n) - 1) * 0.7) : 1.3;
const linienFarbe = (R, n) => R === 4 ? (n.k === 'bet' ? C.lb : FARBE[n.k]) : C.grey2;

// ── Baum zeichnen in Breite W ──
function baumSvg(W) {
  const B = BEGRIFFE[_begr], R = _rank, rh = 27, gap = 12;
  const maxPille = Math.max(...N.map(n => tw(n.t, 12.5))) + 26;
  let g = '', y = 14; const reihen = {};
  if (W >= 640) {
    // Waagerecht: Wurzel | Aeste | Blaetter (+ Ranking-Spalte)
    const x0 = 0, rw = 124, x1 = Math.round(Math.max(160, W * 0.17)), bw = 116, x2 = Math.round(x1 + bw + Math.max(40, W * 0.06));
    const barX = x2 + maxPille + 10, barMax = Math.max(40, Math.min(160, W - barX - 30));
    const inhaltB = R === 2 ? barX + barMax + 22 : x2 + maxPille + 24, dx = Math.max(0, Math.round((W - inhaltB) / 2));
    AESTE.forEach(k => { const l = astListe(k); reihen[k] = l.map((n, j) => ({ n, y: y + j * rh })); y += l.length * rh + gap; });
    const H = y - gap + 14, rootY = H / 2;
    AESTE.forEach(k => {
      const r = reihen[k], hy = (r[0].y + r[r.length - 1].y) / 2;
      g += `<path d="M${x0 + rw} ${rootY} C ${x0 + rw + 40} ${rootY}, ${x1 - 40} ${hy}, ${x1} ${hy}" fill="none" stroke="${FARBE[k]}" stroke-width="2.4"/>`;
      r.forEach(({ n, y }) => { g += `<path d="M${x1 + bw} ${hy} C ${x1 + bw + 40} ${hy}, ${x2 - 40} ${y}, ${x2} ${y}" fill="none" stroke="${linienFarbe(R, n)}" stroke-width="${linienBreite(R, n)}"/>`; g += blatt(x2, y, n, R, barX, barMax).svg; });
      g += `<rect x="${x1}" y="${hy - 15}" width="${bw}" height="30" rx="8" fill="${k === 'bet' ? '#fff' : FARBE[k]}" stroke="${FARBE[k]}" stroke-width="2"/><text x="${x1 + bw / 2}" y="${hy + 4.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${k === 'bet' ? FARBE[k] : '#fff'}">${B[k]}</text>`;
    });
    g += `<rect x="${x0}" y="${rootY - 24}" width="${rw}" height="48" rx="12" fill="${C.navy}"/><text x="${x0 + rw / 2}" y="${rootY - 3}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">What moves</text><text x="${x0 + rw / 2}" y="${rootY + 13}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">markets now</text>`;
    return `<svg class="ng-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Market map"><g transform="translate(${dx} 0)">${g}</g></svg>`;
  }
  // Senkrecht (schmal): Ast als Zeile, Blaetter eingerueckt
  const x2 = 30, barX = x2 + maxPille + 6, barMax = Math.max(30, Math.min(90, W - barX - 26)), barOk = barX + 40 < W;
  AESTE.forEach(k => {
    const l = astListe(k), bw = tw(B[k], 12.5) + 8, by0 = y + 15;
    g += `<rect x="0" y="${y}" width="${bw}" height="30" rx="8" fill="${k === 'bet' ? '#fff' : FARBE[k]}" stroke="${FARBE[k]}" stroke-width="2"/><text x="${bw / 2}" y="${y + 19.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${k === 'bet' ? FARBE[k] : '#fff'}">${B[k]}</text>`;
    y += 30 + 8;
    l.forEach((n, j) => { const yy = y + j * rh + rh / 2; g += `<path d="M14 ${by0 + 15} L14 ${yy - 6} Q14 ${yy} 20 ${yy} L${x2} ${yy}" fill="none" stroke="${linienFarbe(R, n)}" stroke-width="${linienBreite(R, n)}"/>`; g += blatt(x2, yy, n, R === 2 && !barOk ? 0 : R, barX, barMax).svg; });
    y += l.length * rh + gap;
  });
  const H = y;
  return `<svg class="ng-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Market map">${g}</svg>`;
}

// ── Karte (Markup); die Zeichnung kommt per ngZeichnen() in der gemessenen Breite ──
export function ngHtml(info) {
  _info = info || _info;
  const seg = (arr, akt, fn) => arr.map((x, i) => `<button type="button" class="ind-hist-range-btn${i === akt ? ' on' : ''}" onclick="${fn}(${i})" title="${x.n}">${i + 1}</button>`).join('');
  return `<div class="ab-tile ng-karte" id="ngBox">
    <div class="ab-tile-hd"><span class="ab-tile-t">Market map</span>${_info}</div>
    <div class="ng-leiste">
      <span class="ng-gw"><span class="ng-gl">Terms</span><span class="zp ng-seg" role="group" aria-label="Terms">${seg(BEGRIFFE, _begr, 'ngBegriffe')}</span></span>
      <span class="ng-gw"><span class="ng-gl">Ranking</span><span class="zp ng-seg" role="group" aria-label="Ranking">${seg(RANKING, _rank, 'ngRanking')}</span></span>
    </div>
    <div class="ng-sub"><b>${BEGRIFFE[_begr].n}</b> · ${RANKING[_rank].s} · <i>example content</i></div>
    <div class="ng-map" id="ngMap"></div>
    ${kartenHtml()}
  </div>`;
}
function kartenHtml() {
  const B = BEGRIFFE[_begr];
  return `<div class="ng-gruppen">${AESTE.map(k => `<div class="ng-gruppe" style="--c:${FARBE[k]}">
      <div class="ng-gr-hd"><span class="ng-gr-dot${k === 'bet' ? ' leer' : ''}"></span><b>${B[k]}</b><span class="ng-gr-n">${astListe(k).length}</span></div>
      <div class="ng-ncs">${astListe(k).map(n => `<div class="ng-nc" id="ngc-${n.id}"><div class="ng-nc-t"><span class="ng-rang">${rangVon(n)}</span><b>${n.t}</b></div><ul>${n.l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
    </div>`).join('')}</div>`;
}
export function ngZeichnen() {
  const m = document.getElementById('ngMap'); if (!m) return;
  const W = Math.floor(m.clientWidth); if (!W) return;
  m.innerHTML = baumSvg(W); m.dataset.w = W;
  if (typeof ResizeObserver === 'function' && m.dataset.ro !== '1') {
    m.dataset.ro = '1';
    if (_ro) _ro.disconnect();
    _ro = new ResizeObserver(() => { const x = document.getElementById('ngMap'); if (x && Math.floor(x.clientWidth) !== +x.dataset.w) ngZeichnen(); });
    _ro.observe(m);
  }
}
function neu() {
  const alt = document.getElementById('ngBox'); if (!alt) return;
  const t = document.createElement('div'); t.innerHTML = ngHtml(_info); alt.replaceWith(t.firstElementChild); ngZeichnen();
}
function ngBegriffe(i) { _begr = Math.max(0, Math.min(BEGRIFFE.length - 1, +i || 0)); neu(); }
function ngRanking(i) { _rank = Math.max(0, Math.min(RANKING.length - 1, +i || 0)); neu(); }
// Klick auf einen Titel der Map -> zur Karte scrollen + kurz hervorheben
function scrollVorfahr(el) { let p = el.parentElement; while (p && p !== document.body) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p; p = p.parentElement; } return null; }
function ngGeh(id) {
  const k = document.getElementById('ngc-' + id); if (!k) return;
  const s = scrollVorfahr(k), r = k.getBoundingClientRect();
  if (s) { const sr = s.getBoundingClientRect(); s.scrollTo({ top: s.scrollTop + r.top - sr.top - (sr.height - r.height) / 2, behavior: 'smooth' }); }
  else window.scrollTo({ top: scrollY + r.top - (innerHeight - r.height) / 2, behavior: 'smooth' });
  document.querySelectorAll('.ng-nc.ng-hl').forEach(x => x.classList.remove('ng-hl'));
  k.classList.add('ng-hl'); clearTimeout(k._hl); k._hl = setTimeout(() => k.classList.remove('ng-hl'), 1800);
}
export const NG_WINDOW = { ngBegriffe, ngRanking, ngGeh };
Object.assign(window, { ngBegriffe, ngRanking, ngGeh });
