// ── TRADINGVIEW-FENSTER VOLLSTAENDIG (2026-12-06) ─────────────────────────────────────────────────────
//
// Nutzer 2026-12-06 (Foto NZD "RBNZ Official Cash Rate": Previous 2.75 % blau als revidiert, "originally reported as
// 2.5 %", in der History stand etwas anderes). Gemessen: die API liefert je Abfrage hoechstens 2000 Events, die
// fruehesten zuerst; jedes Fenster des Laufs 47601996208 kam mit genau 2000 an. Die Merge-Bereinigung (gesehen[])
// loeschte daraus seit 20.10. 327 echte Punkte - u. a. RBNZ 02.09. (2,5 -> 2,75 %), wodurch der vorige Release
// der 08.07. (2,5 %) wurde und der richtige Vorwert 2,75 % als "Revision" erschien. Ebenso AUD BIP.
// Geprueft:
//   A  tools/tv-fenster.mjs gegen eine nachgebaute API (Limit 2000, frueheste zuerst, 4500 Events): alle 4500 kommen
//      an, ohne "abgeschnitten"; bei einer Wand (2000 Events auf demselben Zeitpunkt) steht "abgeschnitten" drin
//   B  der Workflow holt kein Kalender-Fenster mehr per curl an tools/tv-fenster.mjs vorbei, und jedes fenster(...)
//      im Merge nennt seine Datei (sonst zaehlt ein gekapptes Fenster wieder voll als gesehen)
//   node check/tvfenster.js [--gegenprobe]   (Folgeseiten aus + alter curl-Abruf -> A/B rot)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const GP = process.argv.includes('--gegenprobe');
const ROOT = path.join(__dirname, '..');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tvf-'));

let skript = fs.readFileSync(path.join(ROOT, 'tools/tv-fenster.mjs'), 'utf8');
if (GP) skript = skript.replace('const MAX_SEITEN = 8;', 'const MAX_SEITEN = 1;');
const sk = path.join(tmp, 'tv-fenster.mjs'); fs.writeFileSync(sk, skript);
// Nachgebaute API: from/to aus der URL, frueheste zuerst, hoechstens 2000
const mock = path.join(tmp, 'mock.mjs');
fs.writeFileSync(mock, `
import fs from 'node:fs';
const EV = JSON.parse(fs.readFileSync(process.env.TVF_EV, 'utf8'));
globalThis.fetch = async url => {
  const u = new URL(url), f = u.searchParams.get('from'), t = u.searchParams.get('to');
  const r = EV.filter(e => e.date >= f && e.date <= t).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 2000);
  return { ok: true, json: async () => ({ status: 'ok', result: r }) };
};
const st = globalThis.setTimeout; globalThis.setTimeout = (fn) => st(fn, 0);`);
function lauf(ev, from, to) {
  const aus = path.join(tmp, 'aus.json'); try { fs.unlinkSync(aus); } catch (e) { }
  const evf = path.join(tmp, 'ev.json'); fs.writeFileSync(evf, JSON.stringify(ev));
  execFileSync(process.execPath, ['--import', mock, sk, from, to, aus], { env: { ...process.env, TVF_EV: evf }, stdio: 'pipe' });
  return JSON.parse(fs.readFileSync(aus, 'utf8'));
}
const t0 = Date.parse('2026-09-01T00:00:00Z'), spanne = 95 * 864e5;
const ev = Array.from({ length: 4500 }, (_, i) => ({ id: 'e' + i, date: new Date(t0 + Math.floor(i * spanne / 4500)).toISOString(), title: 'X' }));
const a = lauf(ev, new Date(t0).toISOString(), new Date(t0 + spanne).toISOString());
if (a.result.length !== 4500) fail('A', `${a.result.length} von 4500 Events angekommen (Ende des Fensters fehlt)`);
if (a.abgeschnitten) fail('A', `"abgeschnitten" gesetzt, obwohl Folgeseiten alles holen koennten (${a.abgeschnitten})`);
const wand = Array.from({ length: 2300 }, (_, i) => ({ id: 'w' + i, date: '2026-09-01T00:00:00.000Z', title: 'W' }));
const b = lauf(wand, '2026-09-01T00:00:00.000Z', '2026-09-10T00:00:00.000Z');
if (!b.abgeschnitten) fail('A', 'Wand aus 2300 Events auf einem Zeitpunkt ohne "abgeschnitten"-Vermerk');

let wf = fs.readFileSync(path.join(ROOT, '.github/workflows/update-ff-calendar.yml'), 'utf8');
if (GP) wf = wf.replace('node tools/tv-fenster.mjs "$TV_FROM" "$TV_TO" tv_wide.json || true',
  'curl -sL "https://economic-calendar.tradingview.com/events?from=${TV_FROM}&to=${TV_TO}&countries=US" -o tv_wide.json || true')
  .replace('fenster(95,0,"tv_wide.json")', 'fenster(95,0)');
wf.split('\n').forEach((z, i) => {
  if (/^\s*#/.test(z)) return;
  if (/curl[^\n]*economic-calendar\.tradingview\.com\/events|^\s*"https:\/\/economic-calendar\.tradingview\.com\/events\?/.test(z)) fail('B', `Zeile ${i + 1}: Kalender-Fenster per curl (ohne Folgeseiten): ${z.trim().slice(0, 90)}`);
  const m = z.match(/\bfenster\(([^()]*)\)/g);
  if (m && !/const fenster=/.test(z)) m.forEach(x => { if (x.split(',').length < 3) fail('B', `Zeile ${i + 1}: ${x} ohne Datei - gekapptes Fenster zaehlte voll als gesehen`); });
});

fs.rmSync(tmp, { recursive: true, force: true });
if (F.length) { console.log('TV-FENSTER: ' + F.length + ' Befund(e)'); F.forEach(x => console.log('  ' + x)); process.exit(GP ? 0 : 1); }
if (GP) { console.log('GEGENPROBE FEHLGESCHLAGEN: Waechter blieb gruen'); process.exit(1); }
console.log('tvfenster: TradingView-Fenster vollstaendig (Folgeseiten), Merge zaehlt gekappte Fenster nicht als gesehen');
