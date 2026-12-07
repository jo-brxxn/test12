// ── TradingView-Kalender: ein Zeitfenster VOLLSTAENDIG holen (2026-12-06) ─────────────────────────
// node tools/tv-fenster.mjs <fromISO> <toISO> <ausgabe.json> [Laender]
//
// Anlass (Nutzer 2026-12-06, Foto NZD "RBNZ Official Cash Rate": Previous 2.75 % blau als "revised from 2.5 %",
// im Verlaufschart fehlte die Sitzung vom 02.09.): die API liefert je Abfrage hoechstens 2000 Events, die FRUEHESTEN
// zuerst. Gemessen im Lauf 47601996208 (06.12. 03:11 UTC): "2000 TV events in 95d window ... hist windows:
// 2000/2000/2000/2000/2000" - JEDES Fenster war abgeschnitten, das Ende fehlte. Die Bereinigung im Merge (gesehen[])
// hielt das ganze Fenster trotzdem fuer gesehen und loeschte jeden frueheren Punkt aus dem fehlenden Ende: seit
// 20.10. 327 echte Release-Punkte (NZD Zinsentscheid + AUD BIP 02.09., USD NFP 06.03., AUD Zins 05.05. ...).
// Hier: ist eine Antwort voll, wird ab dem letzten gelieferten Zeitpunkt weitergeholt (Folgeseiten), bis das Fenster
// ausgeschoepft ist. Ausgabe im Format der API ({status, result}); bleibt das Fenster trotz MAX_SEITEN voll, steht
// "abgeschnitten": <ISO des letzten Events> darin - der Merge zaehlt dann nur bis dorthin als gesehen.
import fs from 'node:fs';

const [from, to, aus, laender] = process.argv.slice(2);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const LAENDER = laender || 'US,EU,DE,GB,JP,CA,AU,NZ,CH,CN';
const LIMIT = 2000;      // gemessen: volle Antworten haben exakt 2000 Events
const MAX_SEITEN = 8;

async function seite(f) {
  const url = `https://economic-calendar.tradingview.com/events?from=${encodeURIComponent(f)}&to=${encodeURIComponent(to)}&countries=${LAENDER}`;
  const r = await fetch(url, { headers: { 'User-Agent': UA, Origin: 'https://www.tradingview.com' }, signal: AbortSignal.timeout(60000) });   // wie curl --max-time 60
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return Array.isArray(j) ? j : (j && Array.isArray(j.result) ? j.result : null);
}

const schluessel = e => e.id != null ? String(e.id) : `${e.date}|${e.country}|${e.title}`;
(async () => {
  const alle = new Map();
  let ab = from, abgeschnitten = null, seiten = 0;
  try {
    while (seiten < MAX_SEITEN) {
      const ev = await seite(ab); seiten++;
      if (!ev) { if (seiten === 1) process.exit(0); break; }   // erste Seite kaputt -> keine Datei = wie ein Fehlabruf
      ev.forEach(e => alle.set(schluessel(e), e));
      if (ev.length < LIMIT) { abgeschnitten = null; break; }
      const letzt = ev.reduce((m, e) => (e.date > m ? e.date : m), '');
      // Kein Fortschritt (2000 Events auf demselben Zeitpunkt) -> aufhoeren, Rest gilt als nicht gesehen
      if (!letzt || letzt <= ab) { abgeschnitten = letzt || ab; break; }
      abgeschnitten = letzt; ab = letzt;
      await new Promise(r => setTimeout(r, 1500));
    }
  } catch (e) {
    if (!alle.size) { console.log(`[tv-fenster] ${from} .. ${to}: ${e.message}`); process.exit(0); }
    abgeschnitten = [...alle.values()].reduce((m, x) => (x.date > m ? x.date : m), '');
  }
  const result = [...alle.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const out = { status: 'ok', result };
  if (abgeschnitten) out.abgeschnitten = abgeschnitten;
  fs.writeFileSync(aus, JSON.stringify(out));
  console.log(`[tv-fenster] ${from.slice(0, 10)} .. ${to.slice(0, 10)}: ${result.length} events in ${seiten} page(s)${abgeschnitten ? ', STILL CAPPED at ' + abgeschnitten : ''}`);
})();
