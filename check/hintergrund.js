// ── FARBEN ZUM AUSPROBIEREN (887 → 889) ──────────────────────────────────────────────────────
// Nutzer 2026-12-11 (889): "mach da 30 Varianten hin, alle mit starken Farben" + je 30 Kartenfarben fuer Light (hell)
// und Dark (dunkel), "wenn ich wechsle, dann wechseln auch die Varianten dafür"; Auswahl ueber Zahlen oben.
//  S  statisch: Sync wie fxTheme - Push + Export (appHg/appHgKl/appHgKd), Import (_imp.*), Pull mit prefPending;
//     window.HG_PAL nur in der Frueh-Weiche (EINE Liste), je 30 Eintraege
//  A  Knopf "Colors" (#hgKnopf) oeffnet die Zahlenleiste: Zeile Background + Zeile Cards (0-30); Tipp setzt data-*,
//     --card und localStorage; Wechsel auf Dark -> Zeile "Cards · Dark" mit eigener Wahl, zurueck -> Light-Wahl wieder da
//     (890) Schalter .hg-tausch: Cards-Zeile oben, ihre Zahlen steuern weiter die Karten; nochmal = zurueck
//  B  Text, der direkt auf dem Hintergrund steht (kein eigener Grund dazwischen), hat >= 4,5:1 gegen JEDEN der
//     30 Hintergruende - gerechnet gegen Grundfarbe UND die beiden Akzente (schlechtester Fall), alle Seiten + Asset
//  C  Textstufen --t1..--t3 auf jeder Kartenfarbe >= 4,5:1 (Light gegen kl, Dark gegen kd)
//  node check/hintergrund.js [--gegenprobe]   (ohne die hellen Texte auf kraeftigem Grund -> B rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const fs = require('fs'); const path = require('path');
const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe');
const ROOT = path.join(__dirname, '..');
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const kon = (a, b) => { const A = lum(a), B = lum(b); return (Math.max(A, B) + .05) / (Math.min(A, B) + .05); };
const mische = (a, b, t) => [0, 1, 2].map(i => a[i] * t + b[i] * (1 - t));
(async () => {
  const F = [];
  const js = fs.readFileSync(path.join(ROOT, 'js', 'main.js'), 'utf8');
  for (const k of ['appHg', 'appHgKl', 'appHgKd']) {
    if ((js.match(new RegExp('data\\.' + k + '=' + k + '\\b', 'g')) || []).length < 2) F.push(`S: ${k} nicht in Push UND Export`);
    if (!new RegExp('_imp\\.' + k + '!==undefined').test(js)) F.push('S: Import liest ' + k + ' nicht');
    if (!new RegExp('cd\\.' + k + '!==undefined').test(js)) F.push('S: Pull liest ' + k + ' nicht');
  }
  if (!/!prefPending&&\(cd\.appHg!==undefined/.test(js)) F.push('S: Pull ohne prefPending');
  if (/HG_PAL\s*=\s*\{bg:\[/.test(js)) F.push('S: zweite Farbliste in js/main.js (EINE Liste: Frueh-Weiche)');
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/index\.html/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/^html\[data-hg\]:not\(\[data-fx-theme\]\) [^\n]*\n/gm, '') }); });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['lockScreen', 'introOv'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(m => { m.style.display = 'none'; }); });
  const PAL = await p.evaluate(() => window.HG_PAL);
  for (const a of ['bg', 'kl', 'kd']) if (!PAL || !PAL[a] || PAL[a].length !== 30) F.push(`S: HG_PAL.${a} hat nicht 30 Eintraege`);
  // A
  const A = await p.evaluate(async () => {
    const z = ms => new Promise(r => setTimeout(r, ms)), d = document.documentElement, L = document.getElementById('hgLeiste');
    if (d.hasAttribute('data-fx-theme')) toggleFxTheme();
    document.getElementById('hgKnopf').click(); await z(50);
    const zeilen = () => [...L.querySelectorAll('.hg-zeile')].map(x => x.querySelector('b').textContent + ':' + x.querySelectorAll('.zp>button').length);
    const r = { offen: !L.hidden, z1: zeilen() };
    L.querySelector('.hg-zeile:nth-child(1) .zp>button:nth-child(4)').click();
    L.querySelector('.hg-zeile:nth-child(2) .zp>button:nth-child(8)').click(); await z(50);
    r.hg = d.dataset.hg; r.kl = d.dataset.hgkl; r.cardL = getComputedStyle(d).getPropertyValue('--card').trim();
    r.ls = localStorage.getItem('fxpro_hg') + '/' + localStorage.getItem('fxpro_hgkl');
    toggleFxTheme(); await z(80); r.z2 = zeilen();
    L.querySelector('.hg-zeile:nth-child(2) .zp>button:nth-child(11)').click(); await z(50);
    r.kd = d.dataset.hgkd; r.cardD = getComputedStyle(d).getPropertyValue('--card').trim(); r.lsd = localStorage.getItem('fxpro_hgkd');
    toggleFxTheme(); await z(80); r.cardL2 = getComputedStyle(d).getPropertyValue('--card').trim(); r.z3 = zeilen();
    L.querySelector('.hg-tausch').click(); await z(30); r.t1 = zeilen()[0] + (L.querySelector('.hg-tausch.on') ? '+on' : '');
    L.querySelector('.hg-zeile:nth-child(1) .zp>button:nth-child(3)').click(); await z(30); r.tkl = d.dataset.hgkl; r.thg = d.dataset.hg;
    L.querySelector('.hg-tausch').click(); await z(30); r.t2 = zeilen()[0];
    hgLeiste(false); r.zu = L.hidden;
    return r; });
  const kl7 = PAL.kl[6][1], kd10 = PAL.kd[9][1];
  if (!A.offen || A.z1.join() !== 'Background:31,Cards · Light:31' || A.hg !== '3' || A.kl !== '7' || A.cardL.toUpperCase() !== kl7 || A.ls !== '3/7'
    || A.z2.join() !== 'Background:31,Cards · Dark:31' || A.kd !== '10' || A.cardD.toUpperCase() !== kd10 || A.lsd !== '10'
    || A.cardL2.toUpperCase() !== kl7 || A.z3[1] !== 'Cards · Light:31' || !A.zu
    || A.t1 !== 'Cards · Light:31+on' || A.tkl !== '2' || A.thg !== '3' || A.t2 !== 'Background:31') F.push('A: Zahlenleiste ' + JSON.stringify(A));
  // B: Textfarben direkt auf dem Grund einsammeln (gleich fuer alle 30, nur der Grund wechselt) und rechnen
  const tabs = await p.evaluate(() => [...new Set([...document.querySelectorAll('#navSidebar [data-tab]')].map(e => e.dataset.tab))]);
  const asset = await p.evaluate(() => (syms.find(s => s.id === 'EUR') || syms[0]).id);
  await p.evaluate(() => setHgArt('bg', 1));
  const texte = new Map();
  for (const t of [...tabs, '#asset']) {
    await p.evaluate(([t, a]) => { try { if (t === '#asset') selSym(a); else showTab(t); } catch (e) { } }, [t, asset]); await p.waitForTimeout(450);
    const T = await p.evaluate(() => {
      const rgb = s => { const m = s.match(/[\d.]+/g) || [0, 0, 0, 1]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]]; };
      const eigen = x => { const c = getComputedStyle(x), bg = rgb(c.backgroundColor); return bg[3] > 0.05 || c.backgroundImage !== 'none'; };
      const aufGrund = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (eigen(x)) return false; return true; };
      const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const e = n.parentElement, r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
        const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || !aufGrund(e)) continue;
        out.push([(e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : e.tagName.toLowerCase()) + ' "' + n.textContent.trim().slice(0, 24) + '"', rgb(cs.color)]); }
      return out; });
    T.forEach(([k, c]) => texte.set(t + ' ' + k, c));
  }
  if (!texte.size) F.push('B: kein Text direkt auf dem Grund gefunden - Messung greift nicht');
  PAL.bg.forEach(([name, g0, g1, g2], i) => {
    const base = hex(g0), gruende = [base, mische(hex(g1), base, .72), mische(hex(g2), base, .68)];
    const bef = [];
    for (const [k, c] of texte) { const w = Math.min(...gruende.map(g => kon(mische(c, g, c[3]), g))); if (w < 4.5) bef.push(k + ' ' + w.toFixed(2) + ':1'); }
    if (bef.length) F.push(`B: ${i + 1} ${name}: ${bef.slice(0, 3).join(' | ')}${bef.length > 3 ? ' (+' + (bef.length - 3) + ')' : ''}`);
  });
  // C: Textstufen auf jeder Kartenfarbe
  for (const [modus, art] of [['', 'kl'], ['dark', 'kd']]) {
    const t = await p.evaluate(m => { const d = document.documentElement; if (!!m !== d.hasAttribute('data-fx-theme')) toggleFxTheme();
      const c = getComputedStyle(document.querySelector('.card') || document.body); return ['--t1', '--t2', '--t3'].map(v => c.getPropertyValue(v).trim()); }, modus);
    PAL[art].forEach(([name, k], i) => t.forEach((f, j) => { if (/^#[0-9a-f]{6}$/i.test(f) && kon(hex(f), hex(k)) < 4.5) F.push(`C: ${art} ${i + 1} ${name}: --t${j + 1} ${f} ${kon(hex(f), hex(k)).toFixed(2)}:1`); }));
  }
  if (err.length) F.push('Fehler: ' + err.slice(0, 3).join(' | '));
  await b.close();
  if (GP) { const ok = F.some(f => /^B: /.test(f)); console.log(ok ? 'hintergrund --gegenprobe: ok (dunkler Text auf kraeftigem Grund gemeldet)' : 'hintergrund --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('hintergrund: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log(`hintergrund: ok (Zahlenleiste 0-30, Karten wechseln mit Light/Dark, Sync wie Dark mode, ${texte.size} Texte direkt auf dem Grund >= 4,5:1 gegen alle 30 Hintergruende, Textstufen auf allen 60 Kartenfarben)`);
})().catch(e => { console.log('hintergrund: ABBRUCH ' + e.message); process.exit(1); });
