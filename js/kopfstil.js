'use strict';
// ══ KOPF-BAND MIT SYMBOL: VARIANTEN ZUM UMSCHALTEN (Prototyp, VERSION-CHECK-855/858/860) ═══════════════
// 855: Nutzer 2026-12-04 "Diese Ecke oben links ... gefaellt mir nicht so gut" -> Kopf-Varianten A-E.
// 858: Nutzer 2026-12-06 nur das Icon gefiel -> 5 Symbol-Varianten.
// 860: Nutzer 2026-12-06 "Nummer 1 gut ... Icon so deutlich und kraftvoll ... bei Nummer 4 ... Hintergrundbild ...
//      Kategoriename ... deutlich sehen, dass man ... in der Kategorie ist ... kein Kartendesign ... anderen
//      Hintergrund ... grosses Viereck ... bis zu den Raendern ... 5 Optionen. Uebernimm aus 4 das Hintergrundfoto
//      und aus 1 das starke Icon" -> Screenshots -> "Erst als Umschalter".
// PROTOTYP: Schalter als Zeile UNTER dem Band (darueber wuerde das randlose Band oben nicht buendig sitzen).
// Wahl nur fuer die Sitzung - sobald der Nutzer waehlt, wird die Variante fest eingebaut und Schalter + Modul entfernt.
//   now = Ist-Stand          1 = Navy          2 = zarter Blauton + Linie          3 = Aurora
//   4   = Pastell + Akzentlinie                 5 = Navy mit Schwung + Punktraster
// In 1-5 immer: Verlaufs-Kachel mit Symbol (aus Symbol-Variante 1) + grosses blasses Wasserzeichen (aus 4).
// Asset-Seiten: der Asset-Kopf .ahead wird zum Band (Flagge = Symbol, vorhandenes Motiv = Wasserzeichen), nur CSS.
const STUFEN = [['now', 'Now'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];
let _stil = 'now';

// Kopf = Elternelement von .pg-titel. Markiert das Band und setzt das Symbol des aktiven Leisten-Punkts (Kachel + Wasserzeichen).
function aufbereiten() {
  // Aktiver Leisten-Punkt; bei Unterpunkten (COT unter Insights) faellt das Symbol auf die Kategorie davor zurueck
  const nav = document.querySelector('#navSidebar .np.on');
  const wrap = nav && nav.closest('.np-sub-wrap');
  const kat = wrap && wrap.previousElementSibling && wrap.previousElementSibling.classList.contains('np') ? wrap.previousElementSibling : nav;
  const svg = (nav && nav.querySelector('svg')) || (kat && kat.querySelector('svg'));
  const icKey = nav ? (nav.getAttribute('onclick') || '') : '';
  document.querySelectorAll('.pg-titel').forEach(t => {
    const k = t.parentElement; if (!k || k.closest('.dx-hero')) return;
    if (!k.classList.contains('pg-kopf')) k.classList.add('pg-kopf');
    const sichtbar = !!t.offsetParent;   // Symbol nur fuer die gerade offene Seite
    // Band = aeusserster Kopf: Zeile mit Knoepfen (Journal, Kalender ...) oder der Kopf selbst
    const reihe = k.parentElement;
    if (reihe && reihe.children.length > 1 && getComputedStyle(reihe).display === 'flex' && !getComputedStyle(reihe).flexDirection.startsWith('column') && !reihe.classList.contains('pc')) reihe.classList.add('pg-kopf-reihe');
    const band = reihe && reihe.classList.contains('pg-kopf-reihe') ? reihe : k;
    if (!band.classList.contains('pg-band')) band.classList.add('pg-band');
    let ic = k.querySelector(':scope > .pg-ic');
    let wm = band.querySelector(':scope > .pg-wm');
    if (sichtbar && svg && (!ic || !wm || ic.dataset.k !== icKey)) {
      if (!ic) { ic = document.createElement('span'); ic.className = 'pg-ic'; ic.setAttribute('aria-hidden', 'true'); k.insertBefore(ic, t); }
      if (!wm) { wm = document.createElement('span'); wm.className = 'pg-wm'; wm.setAttribute('aria-hidden', 'true'); band.appendChild(wm); }
      ic.dataset.k = icKey; ic.textContent = ''; ic.appendChild(svg.cloneNode(true));
      wm.textContent = ''; wm.appendChild(svg.cloneNode(true));
    }
  });
}

let _rahmen = 0;
function bald() { if (_rahmen) return; _rahmen = requestAnimationFrame(() => { _rahmen = 0; try { aufbereiten(); schalterSetzen(); } catch (e) { } }); }

function schalterHtml() {
  return `<span class="kv-schalter-l">Band</span><span class="zp" role="group" aria-label="Header band style">${STUFEN.map(([k, l]) =>
    `<button type="button" class="ind-hist-range-btn${k === _stil ? ' on' : ''}" aria-pressed="${k === _stil}" onclick="kopfStil('${k}')">${l}</button>`).join('')}</span>`;
}
export function kopfStil(v) {
  _stil = STUFEN.some(s => s[0] === v) ? v : 'now';
  STUFEN.forEach(([k]) => document.body.classList.toggle('bd-' + k, k === _stil && k !== 'now'));
  document.body.classList.toggle('band-on', _stil !== 'now');
  const w = document.getElementById('kvSchalter'); if (w) w.innerHTML = schalterHtml();
  bald();
}
// Schalter steht als eigene Zeile UNTER dem Band der offenen Seite (nicht schwebend: ein festes Element deckt beim
// Scrollen Inhalt ab - check/ueberlappung.js hat das bei 1194/390 px rot gemeldet; nicht darueber: dann saesse das
// randlose Band oben nicht buendig).
function schalterSetzen() {
  // Kategorie-Seite: Band um .pg-titel; Asset-Seite: der Asset-Kopf .ahead (Nutzer 2026-12-06 "auch bei den Assets")
  const t = [...document.querySelectorAll('.pg-titel')].find(e => e.offsetParent && !e.closest('.dx-hero'));
  const band = (t && t.closest('.pg-band')) || [...document.querySelectorAll('.ahead')].find(e => e.offsetParent);
  if (!band || !band.parentElement) return;
  let w = document.getElementById('kvSchalter');
  if (!w) { w = document.createElement('div'); w.id = 'kvSchalter'; w.className = 'kv-schalter'; w.innerHTML = schalterHtml(); }
  if (band.nextElementSibling !== w) band.parentElement.insertBefore(w, band.nextElementSibling);
}
function start() {
  if (!document.body) return;
  try { new MutationObserver(m => { if (m.some(x => x.addedNodes && x.addedNodes.length)) bald(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
  // Seitenwechsel ohne Neuaufbau: nur die Klasse .on in der Leiste wandert
  try { const nv = document.getElementById('navSidebar'); if (nv) new MutationObserver(bald).observe(nv, { attributes: true, attributeFilter: ['class'], subtree: true }); } catch (e) { }
  bald();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
Object.assign(window, { kopfStil });
