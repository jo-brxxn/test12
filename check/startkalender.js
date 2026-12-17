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
//   E) 927 "zu spaet erschienen": Live-Quellen (Forex Factory + Proxys) antworten nicht -> Fenster trotzdem < 8 s
//      nach dem Laden offen (vorher 51 s: es wartete auf 5 Quellen x 10 s Timeout)
//   F) 927 "nur der heutige Tag": genau ein Tageskopf, und der ist heute
// Damit A an jedem Tag (auch Wochenende) pruefbar ist, haengt der Lauf an ff_calendar.json einen Release von vor
// 2 Minuten an (USD "Check Release", Actual 1.0).
//   node check/startkalender.js [--gegenprobe]  (Gegenprobe: Markenvergleich raus + Fenster erst nach dem Live-Abruf
//   -> B und E rot)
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
async function lauf(b, seen, gp) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  // Gegenprobe je Lauf: 'zeit' = Fenster erst nach dem Live-Abruf (Stand 926), 'marke' = Markenvergleich raus
  if (gp) await ctx.route(/\/js\/main\.js(\?|$)/, async r => {
    const res = await r.fetch(); let t = await res.text();
    t = gp === 'zeit' ? t.replace('autoFetchFF(pr)', 'autoFetchFF()') : t.replace('if(calStartSeen&&juengster<=calStartSeen)return false;', '').replace('(!calStartSeen||z>calStartSeen)', 'true');
    await r.fulfill({ response: res, body: t });
  });
  await ctx.route(/faireconomy|corsproxy|allorigins|codetabs/, () => {}); // Live-Quellen haengen (E)
  await ctx.route(/ff_calendar\.json/, async r => {
    const res = await r.fetch(); let a = []; try { a = await res.json(); } catch (e) {}
    if (Array.isArray(a)) a.push({ title: 'Check Release', country: 'USD', date: new Date(Date.now() - 120000).toISOString(), impact: 'High', forecast: '0.9', previous: '0.8', actual: '1.0' });
    await r.fulfill({ response: res, body: JSON.stringify(a) });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => { sessionStorage.setItem('fxpro_unlocked', '1'); if (s) localStorage.setItem('fxpro_calstart_seen', s); }, seen);
  const t0 = Date.now();
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.getElementById('mCalStart') && typeof window.calStartPruefen === 'function', null, { timeout: 30000 });
  // Pruefung laeuft, sobald die eigene Kalenderkopie da ist: warten bis Fenster offen oder 12 s
  const offenNach = await p.waitForFunction(() => getComputedStyle(document.getElementById('mCalStart')).display !== 'none', null, { timeout: 12000, polling: 100 })
    .then(() => Date.now() - t0).catch(() => null);
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const o = document.getElementById('mCalStart'), m = o.querySelector('.modal');
    const ff = o.querySelector('a[href*="forexfactory"]'), mr = m.getBoundingClientRect(), fr = ff ? ff.getBoundingClientRect() : null;
    return { offen: getComputedStyle(o).display !== 'none', ff: !!ff, ffSichtbar: !!(fr && fr.top >= mr.top && fr.bottom <= mr.bottom && fr.height > 0),
      leiste: o.querySelectorAll('.cal-toolbar .btn').length, zeilen: o.querySelectorAll('.cal-row').length, marke: localStorage.getItem('fxpro_calstart_seen'),
      tage: [...o.querySelectorAll('.cal-day-hdr')].map(h => ({ heute: h.classList.contains('today'), t: h.textContent.trim().slice(0, 24) })) };
  });
  await ctx.close();
  return { ...r, errs, offenNach };
}
(async () => {
  const b = await chromium.launch();
  const a = await lauf(b, '2000-01-01T00:00:00.000Z', GEGENPROBE ? 'zeit' : null);
  if (a.errs.length) fail('JS', a.errs.slice(0, 2).join(' | '));
  if (!a.offen) fail('A OFFEN', 'Fenster bleibt trotz neuer Releases zu');
  else {
    if (!a.ff) fail('A LEISTE', 'kein Forex-Factory-Knopf im Fenster');
    else if (!a.ffSichtbar) fail('A LEISTE', 'Forex-Factory-Knopf nicht im sichtbaren Teil des Fensters');
    if (a.leiste < 4) fail('A LEISTE', `nur ${a.leiste} Knoepfe der Kalenderleiste (Soll: Forex Factory, High impact, Alerts, Refresh)`);
    if (!a.zeilen) fail('A ZEILEN', 'keine Kalenderzeilen im Fenster');
    if (a.tage.length !== 1 || !a.tage[0].heute) fail('F NUR HEUTE', `Tage im Fenster: ${a.tage.map(t => t.t).join(' | ') || 'keine'}`);
  }
  if (a.offenNach == null || a.offenNach > 8000) fail('E ZEIT', `Fenster erst nach ${a.offenNach == null ? '> 12 000' : a.offenNach} ms (Soll < 8 000 ms, Live-Quellen haengen)`);
  if (!a.marke || a.marke <= '2000-01-01T00:00:00.000Z') fail('A MARKE', `Marke nicht weitergesetzt (${a.marke})`);
  const bb = await lauf(b, GEGENPROBE ? new Date(Date.now() - 1000).toISOString() : a.marke, GEGENPROBE ? 'marke' : null);
  if (bb.offen) fail('B ZU', 'Fenster geht auf, obwohl seit der Marke nichts Neues erschienen ist');
  const c = await lauf(b, '');
  if (c.offen) fail('C ERSTES MAL', 'Fenster geht im frischen Browser ohne Cloud-Sync auf');
  if (!c.marke) fail('C ERSTES MAL', 'Marke im frischen Browser nicht gesetzt');
  await b.close();
  if (GEGENPROBE) {
    const ok = F.some(x => x.startsWith('B ')) && F.some(x => x.startsWith('E '));
    console.log(ok ? 'startkalender --gegenprobe: ok (Fenster ohne Neues + spaetes Fenster werden gemeldet)' : 'startkalender --gegenprobe: FEHLER\n  ' + F.join('\n  '));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`startkalender: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log(`startkalender: ok (neu -> Fenster nach ${a.offenNach} ms, nur heute, ${a.leiste} Leistenknoepfe + ${a.zeilen} Zeilen, nichts Neues -> zu, frischer Browser -> nur Marke)`);
})().catch(e => { console.log('startkalender: ABBRUCH ' + e.message); process.exit(1); });
