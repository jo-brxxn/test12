// ── NACH > 5 MIN IM HINTERGRUND NEU LADEN (926) ──
// Nutzer 2026-12-17: "wenn ich die App ... im Hintergrund [habe], auf meinem iPad, wenn ich ... gerade in Safari bin,
// dass wenn ich dann nach mehr als 5 Minuten wieder auf die App drauf gehe, die App sich ... neu laedt".
//   A) 6 min versteckt -> beim Zurueckkommen laedt die Seite neu
//   B) 2 min versteckt -> kein Neuladen
//   C) 6 min versteckt, aber ein Textfeld mit Fokus und Inhalt -> kein Neuladen (ungespeicherte Eingabe)
// Versteckt/sichtbar und die Uhr werden im Browser nachgestellt (visibilityState + Date.now).
//   node check/neuladen.js [--gegenprobe]  (Gegenprobe: Schwelle auf unendlich -> A rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GEGENPROBE = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const { chromium } = require(PW);
async function fall(b, minuten, eingabe) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  if (GEGENPROBE) await ctx.route(/\/js\/main\.js(\?|$)/, async r => {
    const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('NEU_LADEN_NACH_MS=5*60*1000', 'NEU_LADEN_NACH_MS=Infinity') });
  });
  const p = await ctx.newPage();
  await p.addInitScript(() => sessionStorage.setItem('fxpro_unlocked', '1'));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.openM === 'function', null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__nichtNeu = 1; });
  if (eingabe) await p.evaluate(() => { const t = document.createElement('textarea'); t.id = '__probe'; document.body.appendChild(t); t.value = 'unsaved'; t.focus(); });
  let neu = false; p.on('load', () => { neu = true; });
  await p.evaluate(min => {
    let vs = 'visible'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => vs });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => vs === 'hidden' });
    vs = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
    const echt = Date.now.bind(Date), plus = min * 60000; Date.now = () => echt() + plus;
    vs = 'visible'; document.dispatchEvent(new Event('visibilitychange'));
  }, minuten).catch(() => { neu = true; });
  await p.waitForTimeout(2500);
  const noch = await p.evaluate(() => window.__nichtNeu === 1).catch(() => false);
  await ctx.close();
  return neu || !noch;
}
(async () => {
  const b = await chromium.launch();
  if (!(await fall(b, 6, false))) fail('A NEULADEN', 'nach 6 min im Hintergrund wird nicht neu geladen');
  if (await fall(b, 2, false)) fail('B ZU FRUEH', 'nach 2 min im Hintergrund wird schon neu geladen');
  if (await fall(b, 6, true)) fail('C EINGABE', 'Neuladen trotz offener ungespeicherter Eingabe');
  await b.close();
  if (GEGENPROBE) {
    const ok = F.some(x => x.startsWith('A '));
    console.log(ok ? 'neuladen --gegenprobe: ok (fehlendes Neuladen wird gemeldet)' : 'neuladen --gegenprobe: FEHLER\n  ' + F.join('\n  '));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`neuladen: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log('neuladen: ok (6 min -> neu geladen, 2 min -> bleibt, offene Eingabe -> bleibt)');
})().catch(e => { console.log('neuladen: ABBRUCH ' + e.message); process.exit(1); });
