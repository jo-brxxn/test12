// ── START-FENSTER "NEW RELEASES" (926) ──
// Nutzer 2026-12-17: "wenn man die App oeffnet ... direkt auf dem Dashboard ein Fenster offen ... Mini-Kalender ...
// die Events, die geschehen sind ... direkt den Button Forex Factory. Einfach alle Elemente aus dem Kalender ...
// kein neues Event ... dann oeffnet sich dieses Fenster nicht. Wenn ein neues Event rausgekommen ist, oeffnet es sich
// wieder."
//   A) Marke aelter als der juengste Release -> Fenster offen, mit Kalenderleiste (Forex Factory, High impact,
//      Alerts, Refresh) + Kalenderzeilen; Marke steht danach auf dem juengsten Release; Kopf mit Forex Factory sichtbar
//   B) gleiche Marke beim naechsten Start -> Fenster bleibt zu
//   C) ohne Marke und ohne Cloud-Sync (frischer Browser) -> Fenster bleibt zu, Marke wird gesetzt
//   D) statisch: calStartSeen geht ueber alle vier Sync-Ecken (cloudPush, cloudPull, exportData, importData)
//   node check/startkalender.js [--gegenprobe]  (Gegenprobe: Vergleich mit der Marke entfernt -> B rot)
const fs = require('fs'), path = require('path');
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GEGENPROBE = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const ROOT = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
if (!/data\.calStartSeen=calStartSeen/.test(main)) fail('D SYNC', 'cloudPush/exportData senden calStartSeen nicht');
if ((main.match(/data\.calStartSeen=calStartSeen/g) || []).length < 2) fail('D SYNC', 'calStartSeen fehlt in cloudPush ODER exportData');
if (!/cd\.calStartSeen/.test(main)) fail('D SYNC', 'cloudPull liest calStartSeen nicht');
if (!/_imp\.calStartSeen/.test(main)) fail('D SYNC', 'importData liest calStartSeen nicht');
const { chromium } = require(PW);
async function lauf(b, seen) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  if (GEGENPROBE) await ctx.route(/\/js\/main\.js(\?|$)/, async r => {
    const res = await r.fetch(); const t = (await res.text()).replace('if(calStartSeen&&juengster<=calStartSeen)return false;', '');
    await r.fulfill({ response: res, body: t });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => { sessionStorage.setItem('fxpro_unlocked', '1'); if (s) localStorage.setItem('fxpro_calstart_seen', s); }, seen);
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.getElementById('mCalStart') && typeof window.calStartPruefen === 'function', null, { timeout: 30000 });
  // Pruefung laeuft nach dem ersten Kalender-Abruf; warten, bis die Marke steht
  await p.waitForFunction(() => !!localStorage.getItem('fxpro_calstart_seen') && localStorage.getItem('fxpro_calstart_seen') !== window.__alt, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const o = document.getElementById('mCalStart'), m = o.querySelector('.modal');
    const ff = o.querySelector('a[href*="forexfactory"]'), mr = m.getBoundingClientRect(), fr = ff ? ff.getBoundingClientRect() : null;
    return { offen: getComputedStyle(o).display !== 'none', ff: !!ff, ffSichtbar: !!(fr && fr.top >= mr.top && fr.bottom <= mr.bottom && fr.height > 0),
      leiste: o.querySelectorAll('.cal-toolbar .btn').length, zeilen: o.querySelectorAll('.cal-row').length, marke: localStorage.getItem('fxpro_calstart_seen') };
  });
  await ctx.close();
  return { ...r, errs };
}
(async () => {
  const b = await chromium.launch();
  const a = await lauf(b, '2000-01-01T00:00:00.000Z');
  if (a.errs.length) fail('JS', a.errs.slice(0, 2).join(' | '));
  if (!a.offen) fail('A OFFEN', 'Fenster bleibt trotz neuer Releases zu');
  else {
    if (!a.ff) fail('A LEISTE', 'kein Forex-Factory-Knopf im Fenster');
    else if (!a.ffSichtbar) fail('A LEISTE', 'Forex-Factory-Knopf nicht im sichtbaren Teil des Fensters');
    if (a.leiste < 4) fail('A LEISTE', `nur ${a.leiste} Knoepfe der Kalenderleiste (Soll: Forex Factory, High impact, Alerts, Refresh)`);
    if (!a.zeilen) fail('A ZEILEN', 'keine Kalenderzeilen im Fenster');
  }
  if (!a.marke || a.marke <= '2000-01-01T00:00:00.000Z') fail('A MARKE', `Marke nicht weitergesetzt (${a.marke})`);
  const bb = await lauf(b, a.marke);
  if (bb.offen) fail('B ZU', 'Fenster geht auf, obwohl seit der Marke nichts Neues erschienen ist');
  const c = await lauf(b, '');
  if (c.offen) fail('C ERSTES MAL', 'Fenster geht im frischen Browser ohne Cloud-Sync auf');
  if (!c.marke) fail('C ERSTES MAL', 'Marke im frischen Browser nicht gesetzt');
  await b.close();
  if (GEGENPROBE) {
    const ok = F.some(x => x.startsWith('B '));
    console.log(ok ? 'startkalender --gegenprobe: ok (Fenster ohne Neues wird gemeldet)' : 'startkalender --gegenprobe: FEHLER\n  ' + F.join('\n  '));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`startkalender: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log(`startkalender: ok (neu -> Fenster mit ${a.leiste} Leistenknoepfen + ${a.zeilen} Zeilen, nichts Neues -> zu, frischer Browser -> nur Marke)`);
})().catch(e => { console.log('startkalender: ABBRUCH ' + e.message); process.exit(1); });
