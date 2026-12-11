// ── FARBPAARE ZUM AUSPROBIEREN (887 → 889 → 892) ─────────────────────────────────────────────
// Nutzer 2026-12-11 (892): "Zweifarbenoptik ... Hintergrundfarbe ohne Verlauf ... zwischen Hintergrundfarbe der Karten und
// der richtigen Hintergrundfarbe ... ein kleiner Farbsprung in der Helligkeit ... Farbenpaare". Light + Dark je 30 Paare.
//  S  statisch: Sync wie fxTheme - Push + Export (appHgKl/appHgKd), Import (_imp.*), Pull mit prefPending;
//     window.HG_PAL nur in der Frueh-Weiche (EINE Liste), je 30 Paare
//  A  Knopf "Colors" (#hgKnopf) oeffnet die Leiste: eine Zeile "Pairs · Light" (0-30); Tipp setzt --bg0 + --card, der
//     Seitengrund ist einfarbig (kein background-image); Dark -> "Pairs · Dark" mit eigener Wahl, zurueck -> Light-Wahl
//  B  Text, der direkt auf dem Seitengrund steht, hat >= 4,5:1 gegen den Grund JEDES Paares (Light + Dark)
//  C  Textstufen --t1..--t3 auf jeder Kartenfarbe >= 4,5:1
//  D  Helligkeitssprung Karte/Grund: Karte heller, Verhaeltnis 1,05-2,0 (sichtbar, aber klein)
//  node check/hintergrund.js [--gegenprobe]   (Verlauf bleibt am Grund -> A rot)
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
  for (const k of ['appHgKl', 'appHgKd']) {
    if ((js.match(new RegExp('data\\.' + k + '=' + k + '\\b', 'g')) || []).length < 2) F.push(`S: ${k} nicht in Push UND Export`);
    if (!new RegExp('_imp\\.' + k + '!==undefined').test(js)) F.push('S: Import liest ' + k + ' nicht');
    if (!new RegExp('cd\\.' + k + '!==undefined').test(js)) F.push('S: Pull liest ' + k + ' nicht');
  }
  if (!/!prefPending&&\(cd\.appHgKl!==undefined/.test(js)) F.push('S: Pull ohne prefPending');
  if (/HG_PAL\s*=\s*\{kl:\[/.test(js)) F.push('S: zweite Farbliste in js/main.js (EINE Liste: Frueh-Weiche)');
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/index\.html/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('body{background-image:none;background-color:var(--bg0)}', 'body{background-color:var(--bg0)}') }); });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['lockScreen', 'introOv'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(m => { m.style.display = 'none'; }); });
  const PAL = await p.evaluate(() => window.HG_PAL);
  for (const a of ['kl', 'kd']) if (!PAL || !PAL[a] || PAL[a].length !== 30) F.push(`S: HG_PAL.${a} hat nicht 30 Paare`);
  // A
  const A = await p.evaluate(async () => {
    const z = ms => new Promise(r => setTimeout(r, ms)), d = document.documentElement, L = document.getElementById('hgLeiste');
    const lies = () => { const c = getComputedStyle(d), bs = getComputedStyle(document.body); return { bg0: c.getPropertyValue('--bg0').trim().toUpperCase(), card: c.getPropertyValue('--card').trim().toUpperCase(), bild: bs.backgroundImage }; };
    if (d.hasAttribute('data-fx-theme')) toggleFxTheme();
    document.getElementById('hgKnopf').click(); await z(50);
    const zeilen = () => [...L.querySelectorAll('.hg-zeile')].map(x => x.querySelector('b').textContent + ':' + x.querySelectorAll('.zp>button').length);
    const r = { offen: !L.hidden, z1: zeilen() };
    L.querySelector('.hg-zeile .zp>button:nth-child(13)').click(); await z(50);
    r.kl = d.dataset.hgkl; r.L = lies(); r.ls = localStorage.getItem('fxpro_hgkl');
    toggleFxTheme(); await z(80); r.z2 = zeilen();
    L.querySelector('.hg-zeile .zp>button:nth-child(4)').click(); await z(50);
    r.kd = d.dataset.hgkd; r.D = lies(); r.lsd = localStorage.getItem('fxpro_hgkd');
    toggleFxTheme(); await z(80); r.L2 = lies(); r.z3 = zeilen();
    hgLeiste(false); r.zu = L.hidden;
    return r; });
  const kl12 = PAL.kl[11], kd3 = PAL.kd[2];
  if (!A.offen || A.z1.join() !== 'Pairs · Light:31' || A.kl !== '12' || A.ls !== '12' || A.L.bg0 !== kl12[1] || A.L.card !== kl12[2] || A.L.bild !== 'none'
    || A.z2.join() !== 'Pairs · Dark:31' || A.kd !== '3' || A.lsd !== '3' || A.D.bg0 !== kd3[1] || A.D.card !== kd3[2] || A.D.bild !== 'none'
    || A.L2.card !== kl12[2] || A.z3.join() !== 'Pairs · Light:31' || !A.zu) F.push('A: Leiste/Paar ' + JSON.stringify(A));
  // B + C je Modus: Textfarben direkt auf dem Grund einsammeln (gleich fuer alle Paare) und gegen jeden Grund rechnen
  const tabs = await p.evaluate(() => [...new Set([...document.querySelectorAll('#navSidebar [data-tab]')].map(e => e.dataset.tab))]);
  const asset = await p.evaluate(() => (syms.find(s => s.id === 'EUR') || syms[0]).id);
  let anzahl = 0;
  for (const [modus, art] of [['', 'kl'], ['dark', 'kd']]) {
    await p.evaluate(([m, a]) => { const d = document.documentElement; if (!!m !== d.hasAttribute('data-fx-theme')) toggleFxTheme(); setHgArt(a, 1); }, [modus, art]);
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
    anzahl += texte.size;
    if (!texte.size) F.push(`B: ${art} kein Text direkt auf dem Grund gefunden - Messung greift nicht`);
    PAL[art].forEach(([name, g], i) => { const G = hex(g), bef = [];
      for (const [k, c] of texte) { const w = kon(mische(c, G, c[3]), G); if (w < 4.5) bef.push(k + ' ' + w.toFixed(2) + ':1'); }
      if (bef.length) F.push(`B: ${art} ${i + 1} ${name}: ${bef.slice(0, 3).join(' | ')}${bef.length > 3 ? ' (+' + (bef.length - 3) + ')' : ''}`); });
    const t = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.card') || document.body); return ['--t1', '--t2', '--t3'].map(v => c.getPropertyValue(v).trim()); });
    PAL[art].forEach(([name, , k], i) => t.forEach((f, j) => { if (/^#[0-9a-f]{6}$/i.test(f) && kon(hex(f), hex(k)) < 4.5) F.push(`C: ${art} ${i + 1} ${name}: --t${j + 1} ${f} ${kon(hex(f), hex(k)).toFixed(2)}:1`); }));
    // D
    PAL[art].forEach(([name, g, k], i) => { const q = kon(hex(g), hex(k));
      if (lum(hex(k)) <= lum(hex(g)) || q < 1.05 || q > 2) F.push(`D: ${art} ${i + 1} ${name}: Karte ${k} / Grund ${g} = ${q.toFixed(2)}:1 (soll Karte heller, 1,05-2,0)`); });
  }
  if (err.length) F.push('Fehler: ' + err.slice(0, 3).join(' | '));
  await b.close();
  if (GP) { const ok = F.some(f => /^A: /.test(f)); console.log(ok ? 'hintergrund --gegenprobe: ok (Verlauf am Grund gemeldet)' : 'hintergrund --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('hintergrund: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log(`hintergrund: ok (Paare Light/Dark je 30, wechseln mit dem Modus, Grund einfarbig, Sync wie Dark mode, ${anzahl} Texte direkt auf dem Grund >= 4,5:1 auf allen Paaren, Textstufen auf allen Karten, Helligkeitssprung 1,05-2,0)`);
})().catch(e => { console.log('hintergrund: ABBRUCH ' + e.message); process.exit(1); });
