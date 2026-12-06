'use strict';
// ══ SEITEN-SYMBOL IM KOPF: VARIANTEN ZUM UMSCHALTEN (Prototyp, VERSION-CHECK-855/858) ═════════════════════
// 855: Nutzer 2026-12-04 "Diese Ecke oben links ... gefaellt mir nicht so gut" -> Kopf-Varianten A-E als Schalter.
// 858: Nutzer 2026-12-06 "keins von diesen 5 Designs wirklich gut, ausser eins, wo dann auch so ein ... Icon ist
// ... 5 verschiedene Vorschlaege, wie man dieses Symbol umsetzen kann ... kuenstlerisch" -> Screenshots 1-5 ->
// "Setz das um ueberall" + "Erst als Umschalter". A-D sind damit raus, nur das Symbol bleibt.
// PROTOTYP: Schalter als Zeile ueber dem Seitenkopf, gilt fuer jede Seite mit .pg-titel. Wahl nur fuer die Sitzung
// (keine Einstellung, die bleiben soll - sobald der Nutzer waehlt, wird die Variante fest eingebaut und dieser
// Schalter samt Modul entfernt).
//   now = Ist-Stand (kein Symbol)
//   1   = Verlaufs-Kachel mit Glanz      2 = Verlaufsrand        3 = Duoton-Fleck
//   4   = Wasserzeichen (kleiner Kreis + grosses blasses Symbol rechts im Band)       5 = Orbit
const STUFEN = [['now', 'Now'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];
let _stil = 'now';

// Kopf = Elternelement von .pg-titel. Setzt das Symbol des aktiven Leisten-Punkts (Kachel + Wasserzeichen).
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
    let ic = k.querySelector(':scope > .pg-ic');
    if (sichtbar && svg && (!ic || ic.dataset.k !== icKey)) {
      if (!ic) { ic = document.createElement('span'); ic.className = 'pg-ic'; ic.setAttribute('aria-hidden', 'true'); k.insertBefore(ic, t); }
      let wm = k.querySelector(':scope > .pg-wm');
      if (!wm) { wm = document.createElement('span'); wm.className = 'pg-wm'; wm.setAttribute('aria-hidden', 'true'); k.appendChild(wm); }
      ic.dataset.k = icKey; ic.textContent = ''; ic.appendChild(svg.cloneNode(true));
      wm.textContent = ''; wm.appendChild(svg.cloneNode(true));
    }
    // Zeile, in der der Kopf mit Knoepfen nebeneinander steht (Journal, Set-ups ...): Schalter kommt davor
    const reihe = k.parentElement;
    if (reihe && reihe.children.length > 1 && getComputedStyle(reihe).display === 'flex' && !getComputedStyle(reihe).flexDirection.startsWith('column') && !reihe.classList.contains('pc')) reihe.classList.add('pg-kopf-reihe');
  });
}

let _rahmen = 0;
function bald() { if (_rahmen) return; _rahmen = requestAnimationFrame(() => { _rahmen = 0; try { aufbereiten(); schalterSetzen(); } catch (e) { } }); }

function schalterHtml() {
  return `<span class="kv-schalter-l">Icon</span><span class="zp" role="group" aria-label="Page icon style">${STUFEN.map(([k, l]) =>
    `<button type="button" class="ind-hist-range-btn${k === _stil ? ' on' : ''}" aria-pressed="${k === _stil}" onclick="kopfStil('${k}')">${l}</button>`).join('')}</span>`;
}
export function kopfStil(v) {
  _stil = STUFEN.some(s => s[0] === v) ? v : 'now';
  STUFEN.forEach(([k]) => document.body.classList.toggle('ic-' + k, k === _stil && k !== 'now'));
  const w = document.getElementById('kvSchalter'); if (w) w.innerHTML = schalterHtml();
  bald();
}
// Schalter steht als eigene Zeile UEBER dem Kopf der offenen Seite (nicht schwebend: ein festes Element
// deckt beim Scrollen Inhalt ab - check/ueberlappung.js hat das bei 1194/390 px rot gemeldet).
function schalterSetzen() {
  const t = [...document.querySelectorAll('.pg-titel')].find(e => e.offsetParent && !e.closest('.dx-hero'));
  if (!t) return;
  const k = t.parentElement, ziel = k.parentElement && k.parentElement.classList.contains('pg-kopf-reihe') ? k.parentElement : k;
  let w = document.getElementById('kvSchalter');
  if (!w) { w = document.createElement('div'); w.id = 'kvSchalter'; w.className = 'kv-schalter'; w.innerHTML = schalterHtml(); }
  if (ziel.previousElementSibling !== w) ziel.parentElement.insertBefore(w, ziel);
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
