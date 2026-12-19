// ── AUTOMATISCHE MELDUNGEN (945): Datenueberraschung + Feed-Ueberwachung ─────
// Nutzer 2026-12-18, Punkte 2 + 3 der KI-Liste. Prueft:
//  A  tools/ueberraschung.mjs in einem Testordner: eine Reihe mit 30 ruhigen Terminen und einem Ausreisser (> 1,5 Sigma)
//     steht in ueberraschungen.json, ein normaler Termin derselben Reihe nicht, eine Reihe mit < 8 Terminen nie.
//  B  tools/feed-status.mjs im Testordner: eine Kursreihe 6 Handelstage alt -> Feed "Prices" rot mit Reihenname,
//     frische Reihen gruen.
//  C  Browser: mit untergeschobenen Dateien zeigt das Notifications-Fenster die Ueberraschung (Richtung bullish bei
//     hoeherem Actual, bearish bei Arbeitslosenquote hoeher) und den veralteten Feed; Zaehler der Kachel stimmt.
// Gegenprobe --gegenprobe: Schwelle im Testlauf auf 99 (A rot) + veraltete Reihe frisch (B rot) + keine Dateien (C rot).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GP = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const ROOT = path.resolve(__dirname, '..');
const iso = (tage, h = 13) => new Date(Date.now() - tage * 864e5).toISOString().slice(0, 11) + String(h).padStart(2, '0') + ':30Z';
const tag = tage => new Date(Date.now() - tage * 864e5).toISOString().slice(0, 10);
(async () => {
  // ── A ──
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meld-')); fs.mkdirSync(path.join(dir, 'cal_hist'));
  const ev = [];
  for (let i = 40; i >= 10; i--) ev.push([iso(i * 7), 'USD', 'Test Index', 1, String(50 + (i % 3) * 0.1), '50', '']);
  for (let i = 5; i >= 1; i--) ev.push([iso(i * 9), 'EUR', 'Short Series', 1, '9', '1', '']);
  fs.writeFileSync(path.join(dir, 'cal_hist', '2026.json'), JSON.stringify({ y: 2026, ev }));
  fs.writeFileSync(path.join(dir, 'ff_calendar.json'), JSON.stringify([
    { date: iso(1), country: 'USD', title: 'Test Index', impact: 'High', actual: '53', forecast: '50', previous: '50' },
    { date: iso(2), country: 'USD', title: 'Test Index', impact: 'High', actual: '50.1', forecast: '50', previous: '50' },
    { date: iso(1), country: 'EUR', title: 'Short Series', impact: 'High', actual: '20', forecast: '1', previous: '' }]));
  let src = fs.readFileSync(path.join(ROOT, 'tools/ueberraschung.mjs'), 'utf8'); if (GP) src = src.replace('const SCHWELLE = 1.5', 'const SCHWELLE = 99');
  fs.writeFileSync(path.join(dir, 'u.mjs'), src);
  const r = spawnSync(process.execPath, ['u.mjs'], { cwd: dir, encoding: 'utf8' });
  if (r.status !== 0) fail('A LAUF', r.stderr.slice(0, 200));
  else {
    const u = JSON.parse(fs.readFileSync(path.join(dir, 'ueberraschungen.json'), 'utf8')).liste;
    if (!u.some(x => x.name === 'Test Index' && x.a === '53')) fail('A AUSREISSER', 'Test Index 53 vs 50 fehlt');
    if (u.some(x => x.name === 'Test Index' && x.a === '50.1')) fail('A NORMAL', 'normaler Termin als Ueberraschung');
    if (u.some(x => x.name === 'Short Series')) fail('A HISTORIE', 'Reihe mit < 8 Terminen eingestuft');
  }
  // ── B ──
  const P = { EUR: { series: [[tag(0), 1]] }, GBP: { series: [[GP ? tag(0) : tag(9), 1]] } };
  fs.writeFileSync(path.join(dir, 'price_data.json'), JSON.stringify(P));
  fs.writeFileSync(path.join(dir, 'f.mjs'), fs.readFileSync(path.join(ROOT, 'tools/feed-status.mjs'), 'utf8'));
  const r2 = spawnSync(process.execPath, ['f.mjs'], { cwd: dir, encoding: 'utf8' });
  if (r2.status !== 0) fail('B LAUF', r2.stderr.slice(0, 200));
  else {
    const fe = JSON.parse(fs.readFileSync(path.join(dir, 'feed_status.json'), 'utf8')).feeds.find(f => f.k === 'price');
    if (!fe || fe.ok || !fe.teile.includes('GBP')) fail('B VERALTET', 'GBP 9 Tage alt nicht gemeldet: ' + JSON.stringify(fe));
  }
  fs.rmSync(dir, { recursive: true, force: true });
  // ── C ──
  const { chromium } = require(PW); const { wartenBisDatenDa } = require('./warten.js');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  const jetzt = new Date().toISOString().slice(0, 16);
  const UEB = { stand: jetzt, schwelle: 1.5, tage: 7, liste: [
    { t: jetzt, ccy: 'USD', name: 'Test Index', imp: 'High', a: '53', f: '50', p: '50', d: 3, sd: 1, z: 3, n: 30 },
    { t: jetzt, ccy: 'EUR', name: 'Unemployment Rate', imp: 'High', a: '7.0%', f: '6.5%', p: '6.5%', d: 0.5, sd: 0.2, z: 2.5, n: 30 }] };
  const FEED = { stand: new Date().toISOString(), ok: false, feeds: [{ k: 'cot', label: 'COT (CFTC)', ok: false, datum: '2026-01-01', alter: 99, grenze: 10, einheit: 'd', grund: 'Testgrund', teile: [] }] };
  if (!GP) {
    await p.route('**/ueberraschungen.json*', rt => rt.fulfill({ contentType: 'application/json', body: JSON.stringify(UEB) }));
    await p.route('**/feed_status.json*', rt => rt.fulfill({ contentType: 'application/json', body: JSON.stringify(FEED) }));
  } else {
    await p.route('**/ueberraschungen.json*', rt => rt.fulfill({ status: 404, body: '' }));
    await p.route('**/feed_status.json*', rt => rt.fulfill({ status: 404, body: '' }));
  }
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => ['introOv', 'lockScreen'].forEach(x => document.getElementById(x)?.remove()));
  await p.waitForFunction(() => window.meldungenStand && (meldungenStand().ueb || meldungenStand().feed), null, { timeout: 8000 }).catch(() => { });
  await p.evaluate(() => { renderDash(); dashMeldungenFenster(); }); await p.waitForTimeout(500);
  const c = await p.evaluate(() => {
    const k = document.querySelector('#mCardInfoBody .ueb-notify-card'), f = document.querySelector('#mCardInfoBody .feed-notify-card');
    const zeilen = k ? [...k.querySelectorAll('.ueb-row')].map(z => ({ t: z.textContent, pfeil: z.querySelector('.stale-notify-age').textContent })) : [];
    return { ueb: !!k, zeilen, feed: f ? f.textContent : '', n: document.querySelectorAll('#mCardInfoBody .nb-list > *').length, kachel: +(document.querySelector('.dx-stat .dx-stat-n:last-of-type') && [...document.querySelectorAll('.dx-stat')].pop().querySelector('.dx-stat-n').textContent) };
  });
  if (!c.ueb) fail('C UEBERRASCHUNG', 'keine Karte im Notifications-Fenster');
  else {
    const t = c.zeilen.find(z => /Test Index/.test(z.t)), u = c.zeilen.find(z => /Unemployment/.test(z.t));
    if (!t || !/▲/.test(t.pfeil)) fail('C RICHTUNG', 'Test Index hoeher nicht bullish: ' + (t && t.pfeil));
    if (!u || !/▼/.test(u.pfeil)) fail('C RICHTUNG', 'Arbeitslosenquote hoeher nicht bearish: ' + (u && u.pfeil));
  }
  if (!/Testgrund/.test(c.feed)) fail('C FEED', 'veralteter Feed nicht gemeldet');
  if (c.n && c.kachel !== c.n) fail('C ZAEHLER', `Kachel ${c.kachel} vs ${c.n} Meldungen`);
  if (perr.length) fail('JS', perr.slice(0, 3).join(' | '));
  await b.close();
  if (GP) { const a = F.some(f => f.startsWith('A')), bb = F.some(f => f.startsWith('B')), cc = F.some(f => f.startsWith('C'));
    if (a && bb && cc) { console.log(`meldungen --gegenprobe: ok (rot wie erwartet, ${F.length})`); process.exit(0); }
    console.log('meldungen --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(1); }
  if (F.length) { console.log('meldungen: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('meldungen: ok (Ueberraschung > 1,5 Sigma, Richtung, Feed-Grenze, Fenster + Zaehler)');
})();
