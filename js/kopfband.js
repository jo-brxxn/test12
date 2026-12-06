'use strict';
// ══ SEITENKOPF ALS KARTE: 5 VARIANTEN ZUM UMSCHALTEN (Prototyp, VERSION-CHECK-868) ══════════════════════════
// Nutzer 2026-12-06 zu den Baendern aus 864: "Ich finde allerdings alle schlecht. Ich will wieder zurueck, dass der
// Header in diesem Kartendesign war, wie vorher. Aber dass diese Karte sich irgendwie mehr abhebt. Durch Farbe, Form
// oder irgendwie praegnanter, dominanter ist. Gib mir da wieder 5 Umsetzungen."
//   now = Ist-Stand (Pastell-Band, 862) zum Vergleich
//   1 = Navy-Karte · 2 = Verlaufs-Rahmen + Leuchten · 3 = dicke Farbkante links · 4 = Verlaufs-Karte Blau -> Violett
//   5 = Mappe: Navy-Oberkante, Rubrik als Reiter
// Rubrik-Zeile (Stapel der Leiste) ueber dem Titel aus 864 bleibt. CSS: Block "Prototyp 868" in index.html.
// PROTOTYP: Wahl nur fuer die Sitzung (kein Sync). Nach der Wahl: Variante fest ins CSS, Modul + Import + Schalter weg.
// Kein Body-weiter MutationObserver (docs/performance.md): Schalter + Rubrik setzt seitenkopfSymbole() bei den festen
// Koepfen und Data/Trash; der Asset-Kopf wird mit #detail neu gebaut -> Beobachter NUR auf #detail (childList).
const STUFEN = [['now', 'Now'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];
let _stil = 'now';

function schalterHtml() {
  return `<span class="kv-schalter-l">Header</span><span class="zp" role="group" aria-label="Header style">${STUFEN.map(([k, l]) =>
    `<button type="button" class="ind-hist-range-btn${k === _stil ? ' on' : ''}" aria-pressed="${k === _stil}" onclick="kopfBand('${k}')">${l}</button>`).join('')}</span>`;
}

// Rubrik = Name des Stapels in der Leiste, in dem der Tab liegt (z. B. Insights); oberste Punkte haben keine Rubrik
function rubrikVon(tab) {
  const bar = document.getElementById('navSidebar'); if (!bar) return '';
  const np = bar.querySelector(`.np[data-tab="${tab}"]`);
  const wrap = np && np.closest('.np-sub-wrap');
  if (!wrap) return '';
  const st = bar.querySelector(`.np-stack[data-stack="${wrap.dataset.stack}"] .np-lbl`);
  return st ? st.textContent.trim() : '';
}
function katSchluessel(rub, tab) { return (rub || tab || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

function bandAufbereiten(band) {
  if (!band || !band.parentElement) return;
  const asset = band.classList.contains('ahead');
  const tab = asset ? 'fx' : band.dataset.kopf;
  const rub = asset ? 'Assets' : rubrikVon(tab);
  band.dataset.kat = asset ? 'assets' : katSchluessel(rub, tab);
  const ziel = asset ? band.querySelector('.ahead-l') : (band.classList.contains('pg-kopf') ? band : band.querySelector(':scope > .pg-kopf'));
  if (ziel && rub) {
    let r = ziel.querySelector(':scope > .pg-rub');
    if (!r) { r = document.createElement('div'); r.className = 'pg-rub'; ziel.insertBefore(r, asset ? ziel.firstChild : ziel.querySelector(':scope > .pg-titel')); }
    r.textContent = rub;
  }
  let w = band.nextElementSibling;
  if (!w || !w.classList.contains('kv-schalter')) {
    w = document.createElement('div'); w.className = 'kv-schalter'; w.innerHTML = schalterHtml();
    band.parentElement.insertBefore(w, band.nextElementSibling);
  }
}

export function kopfBandSchalter(root) {
  try { (root || document).querySelectorAll('.pg-band[data-kopf], .ahead').forEach(bandAufbereiten); } catch (e) { }
}

export function kopfBand(v) {
  _stil = STUFEN.some(s => s[0] === v) ? v : 'now';
  STUFEN.forEach(([k]) => document.body.classList.toggle('kb-' + k, k === _stil && k !== 'now'));
  document.body.classList.toggle('kb-on', _stil !== 'now');
  // Rubriken neu (die Leiste kann sich seit dem Start geaendert haben) + Schalter-Zustand ueberall
  kopfBandSchalter();
  document.querySelectorAll('.kv-schalter').forEach(w => { w.innerHTML = schalterHtml(); });
}

function start() {
  kopfBandSchalter();
  const det = document.getElementById('detail');
  if (det) try { new MutationObserver(() => kopfBandSchalter(det)).observe(det, { childList: true }); } catch (e) { }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
Object.assign(window, { kopfBand, kopfBandSchalter });
