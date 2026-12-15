// ── NORMALANSICHT DER MAKRO-KARTEN = NUR ZEILEN IM SCORE (Nutzer-Regel 2026-12-15) ───────────────────────────
// Nutzer: "Man kann ja bei den Makrokarten umschalten auf diese detailreichere Ansicht mit diesen ganzen vielen
// Indikatoren. Ich möchte das auf der normalen Ansicht, wo die weniger stehen, alle Indikatoren davon auch im
// Score wirklich drin sind." -> Eine Zeile der Makro-Karten darf nicht fest "nur Anzeige" sein. Die beiden Wege
// dorthin stehen in js/score.js: SCORE_ZERO (alle Assets) und M28_NUR_ANZEIGE (FX, gemessen ohne Effekt).
// Bei Einfuehrung der Regel gab es dort schon Zeilen (gemessen 2026-12-15, 43 Assets) - sie stehen unten in
// OFFEN, bis der Nutzer je Zeile entscheidet (in den Score oder raus aus der Normalansicht). JEDE weitere ist rot.
// Statisch (kein Browser). Gegenprobe: --gegenprobe fuegt eine neue Nur-Anzeige-Zeile ein -> rot.
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
let s = fs.readFileSync(path.join(__dirname, '..', 'js', 'score.js'), 'utf8');
if (GP) s = s.replace("const SCORE_ZERO=new Set([", "const SCORE_ZERO=new Set(['Gegenprobe Zeile',");
// Offen seit 2026-12-15 (Entscheid des Nutzers steht aus) - Name -> wo/warum
const OFFEN = {
  'MPC Vote Split': 'GBP (+ GBYIELD) · gemessen ohne Effekt',
  'Net Bullish Positioning': 'COT aller 20 COT-Assets · Nutzer 2026-11-22 "komplett neutral"',
  'Net Bearish Positioning': 'COT aller 20 COT-Assets · Nutzer 2026-11-22 "komplett neutral"',
  '_alle:PCE': 'USD · aus CPI/PPI vorhersagbar',
  '_alle:ZEW Economic Sentiment': 'EUR · gemessen gegenlaeufig',
  'EUR:GDP Growth QoQ': 'EUR · gemessen gegenlaeufig',
  'EUR:Retail Sales': 'EUR · gemessen (damals m/m) gegenlaeufig',
  'GBP:Retail Sales': 'GBP · gemessen (damals m/m) gegenlaeufig',
};
const F = [];
const zm = s.match(/const SCORE_ZERO=new Set\(\[([^\]]*)\]\)/);
if (!zm) F.push('SCORE_ZERO nicht gefunden');
const zero = zm ? [...zm[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
const mm = s.match(/const M28_NUR_ANZEIGE=(\{[^\n]*\});/);
if (!mm) F.push('M28_NUR_ANZEIGE nicht gefunden');
let m28 = {};
try { m28 = mm ? Function('return ' + mm[1])() : {}; } catch (e) { F.push('M28_NUR_ANZEIGE nicht lesbar: ' + e.message); }
const ist = zero.concat(Object.entries(m28).flatMap(([k, l]) => (l || []).map(n => k + ':' + n)));
ist.filter(x => !(x in OFFEN)).forEach(x => F.push(`NEUE NUR-ANZEIGE-ZEILE "${x}" - die Normalansicht der Makro-Karten zeigt nur Zeilen, die im Score zaehlen (Nutzer-Regel 2026-12-15). In den Score nehmen oder aus der Normalansicht (nur Data-Seite).`));
const erledigt = Object.keys(OFFEN).filter(x => !ist.includes(x));
if (F.length) { console.log('nuranzeige: ROT'); F.forEach(f => console.log('  ✗ ' + f)); process.exit(1); }
console.log(`nuranzeige: ok (keine neue Nur-Anzeige-Zeile; offen ${ist.length}: ${ist.join(', ')}${erledigt.length ? ' · erledigt, aus OFFEN streichen: ' + erledigt.join(', ') : ''})`);
