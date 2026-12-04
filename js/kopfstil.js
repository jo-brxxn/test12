'use strict';
// ══ KOPFZEILE: VARIANTEN ZUM UMSCHALTEN (Nutzer 2026-12-04, VERSION-CHECK-855) ══════════════════
// Nutzer: "Diese Ecke oben links, wo immer die Ueberschrift und so Sachen stehen, das gefaellt mir nicht so
// gut. Bitte gib mir da neue Designs ... generell bei allen Sachen, wo oben links so eine Ueberschrift ...
// steht". Rueckfrage mit Screenshots A-E -> "Setz es um mit Schaltern zum Wechseln ich sag dann welches" +
// "Mach daraus auch eine Variante" (D = eine Zeile).
// PROTOTYP: Schalter als Zeile ueber dem Seitenkopf, gilt fuer jede Seite mit .pg-titel. Wahl nur fuer die Sitzung (keine
// Einstellung, die bleiben soll - sobald der Nutzer waehlt, wird die Variante fest eingebaut und dieser
// Schalter samt Modul entfernt).
//   now  = Ist-Stand
//   A    = Band: Kopf als weisse Karte ueber die volle Breite
//   B    = Akzent-Strich links + Untertitel als Chips
//   C    = Rubrik (z. B. INSIGHTS) ueber dem Titel + Trennlinie
//   D    = Titel und Untertitel in einer Zeile
//   E    = Icon-Kachel mit dem Symbol der Seite
// Auf der COT-Seite wird der Countdown in A-E zur Pille (statt Etikett + grosser Zahl untereinander).

const STUFEN = [['now', 'Now'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['E', 'E']];
let _stil = 'now';

// Kopf = Elternelement von .pg-titel. Merkt Rubrik (aktiver Leisten-Punkt), Symbol und Untertitel-Teile.
function aufbereiten() {
  // Aktiver Leisten-Punkt; bei Unterpunkten (COT unter Insights) ist die Rubrik die Kategorie davor
  const nav = document.querySelector('#navSidebar .np.on');
  const wrap = nav && nav.closest('.np-sub-wrap');
  const kat = wrap && wrap.previousElementSibling && wrap.previousElementSibling.classList.contains('np') ? wrap.previousElementSibling : nav;
  const name = el => el ? (el.querySelector('.np-l,.lbl') || el).textContent.replace(/[^A-Za-z &-]/g, '').trim() : '';
  const rubrik = name(kat);
  const svg = (nav && nav.querySelector('svg')) || (kat && kat.querySelector('svg'));
  const icKey = nav ? (nav.getAttribute('onclick') || '') : '';
  document.querySelectorAll('.pg-titel').forEach(t => {
    const k = t.parentElement; if (!k || k.closest('.dx-hero')) return;
    if (!k.classList.contains('pg-kopf')) k.classList.add('pg-kopf');
    const sichtbar = !!t.offsetParent;   // Rubrik/Symbol nur fuer die gerade offene Seite
    if (sichtbar && rubrik && k.dataset.rubrik !== rubrik) k.dataset.rubrik = rubrik;
    let ic = k.querySelector(':scope > .pg-ic');
    if (sichtbar && svg && (!ic || ic.dataset.k !== icKey)) {
      if (!ic) { ic = document.createElement('span'); ic.className = 'pg-ic'; ic.setAttribute('aria-hidden', 'true'); k.insertBefore(ic, t); }
      ic.dataset.k = icKey; ic.textContent = ''; ic.appendChild(svg.cloneNode(true));
    }
    // Zeile, in der der Kopf mit Knoepfen nebeneinander steht (Journal, Set-ups ...): als Band markieren
    const reihe = k.parentElement;
    if (reihe && reihe.children.length > 1 && getComputedStyle(reihe).display === 'flex' && !getComputedStyle(reihe).flexDirection.startsWith('column') && !reihe.classList.contains('pc')) reihe.classList.add('pg-kopf-reihe');
    const s = k.querySelector(':scope > .pg-sub');
    if (s && !s.dataset.kv) {
      const teile = s.textContent.split(/\s+·\s+/).map(x => x.trim()).filter(Boolean);
      if (teile.length > 1 && !s.querySelector('a,button,input,select')) {
        s.textContent = '';
        teile.forEach(x => { const sp = document.createElement('span'); sp.className = 'pg-sub-t'; sp.textContent = x; s.appendChild(sp); });
      }
      s.dataset.kv = '1';
    }
  });
}

let _rahmen = 0;
function bald() { if (_rahmen) return; _rahmen = requestAnimationFrame(() => { _rahmen = 0; try { aufbereiten(); schalterSetzen(); } catch (e) { } }); }

function schalterHtml() {
  return `<span class="kv-schalter-l">Header</span><span class="zp" role="group" aria-label="Header style">${STUFEN.map(([k, l]) =>
    `<button type="button" class="ind-hist-range-btn${k === _stil ? ' on' : ''}" aria-pressed="${k === _stil}" onclick="kopfStil('${k}')">${l}</button>`).join('')}</span>`;
}
export function kopfStil(v) {
  _stil = STUFEN.some(s => s[0] === v) ? v : 'now';
  STUFEN.forEach(([k]) => document.body.classList.toggle('kopf-' + k, k === _stil && k !== 'now'));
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
