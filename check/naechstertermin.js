// ── NAECHSTER TERMIN: EXAKT, SOBALD TRADINGVIEW IHN FUEHRT (2026-12-09) ───────────────────────────────
//
// Nutzer 2026-12-09 (Foto NZD Economic Growth: Manufacturing PMI "~1d", Services PMI "~4d", Retail Sales "~2d",
// GDT "~6d"): "das muesste da jetzt festgelegt sein ... sich das Ganze auf den exakten Tag ... updaten, ohne
// Ungefaehrzeichen". Gemessen: 135 Zeilen ueber alle Assets nur geschaetzt - (A) Termin im Kalender, App-Muster kennt
// den Titel nicht ("Business NZ PMI"), (B) TV-Low-Termin, den der Kalender bewusst nicht zeigt.
// Seitdem: der Workflow legt je Reihe next/nextEvent ab (dieselben RULES wie der Wert), indNextTermin nimmt ihn.
// Geprueft:
//   S  Workflow schreibt next/nextEvent aus den RULES (statisch)
//   A  App: Feed-Termin (NZD Manufacturing PMI, Services PMI) -> Zelle ohne Tilde, Klasse ohne ir-next-est
//   node check/naechstertermin.js [--gegenprobe]   (indNextTermin ohne Feed-Termin -> A rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
const ROOT = path.join(__dirname, '..');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);

const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/update-ff-calendar.yml'), 'utf8');
const blk = (wf.match(/NAECHSTER TERMIN je Reihe[\s\S]*?next release dates failed/) || [''])[0];
if (!blk) fail('S', 'Workflow-Block "NAECHSTER TERMIN je Reihe" fehlt');
else {
  if (!/RULES\.forEach/.test(blk)) fail('S', 'Termin nicht ueber dieselben RULES wie der Wert');
  if (!/v\.next=iso/.test(blk) || !/v\.nextEvent=/.test(blk)) fail('S', 'next/nextEvent werden nicht geschrieben');
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  // Termine in die Zukunft legen (relativ zu heute, damit der Waechter nicht altert)
  const tag = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10) + 'T12:00:00.000Z';
  await p.route(/ind_data\.json/, async r => {
    const res = await r.fetch(); const d = await res.json();
    Object.assign(d.NZD['Manufacturing PMI'], { next: tag(3), nextEvent: 'Business NZ PMI' });
    Object.assign(d.NZD['Services PMI'], { next: tag(5), nextEvent: 'Services NZ PSI' });
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
  });
  if (GP) await p.route(/\/js\/main\.js/, async r => {
    const res = await r.fetch(); let t = await res.text();
    t = t.replace('const fe=indFeedNaechster(symId,ind);', 'const fe=null;');
    r.fulfill({ status: 200, contentType: 'application/javascript', body: t });
  });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); gotoSym('NZD'); });
  await p.waitForTimeout(1200);
  const z = await p.evaluate(() => ['Manufacturing PMI', 'Services PMI'].map(n => {
    const tr = [...document.querySelectorAll('tr')].find(t => { const c = t.querySelector('td'); return c && c.textContent.trim().startsWith(n); });
    const c = tr && tr.querySelector('.ir-next,.ir-dash');
    return { n, txt: c ? c.textContent.trim() : null, est: c ? c.classList.contains('ir-next-est') : null };
  }));
  z.forEach(x => {
    if (x.txt == null) fail('A', `NZD ${x.n}: Zeile/Zelle nicht gefunden`);
    else if (x.est || /~/.test(x.txt)) fail('A', `NZD ${x.n}: "${x.txt}" geschaetzt, obwohl der Feed den Termin fuehrt`);
  });
  if (perr.length) fail('A', 'Seitenfehler: ' + perr[0]);
  await b.close();
  if (F.length) { console.log('NAECHSTER TERMIN: ' + F.length + ' Befund(e)'); F.forEach(x => console.log('  ' + x)); process.exit(GP ? 0 : 1); }
  if (GP) { console.log('GEGENPROBE FEHLGESCHLAGEN: Waechter blieb gruen'); process.exit(1); }
  console.log('naechstertermin: Feed-Termin ersetzt die Schaetzung (NZD Manufacturing/Services PMI exakt)');
})();
