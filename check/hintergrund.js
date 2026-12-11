// ── HINTERGRUND ZUM AUSPROBIEREN (887) ───────────────────────────────────────────────────────
// Nutzer 2026-12-11: "Bau alle Varianten in die App ein sodass ich sie ausprobieren kann und mach noch extremere
// Optionen und mach eine rote und eine dunkelblaue Option".
//  S  statisch: Sync wie fxTheme - Push + Export (data.appHg), Import (_imp.appHg), Pull mit prefPending (cd.appHg);
//     Frueh-Weiche im <head> kennt dieselben Ids wie HG_LISTE; jede Id hat eine CSS-Regel
//  A  Settings: Knopfgruppe #hgWahl = .zp mit allen Optionen, Tipp setzt data-hg + localStorage, genau eine "on"
//  B  Rot + Dunkelblau: jeder Text, der direkt auf dem Hintergrund steht (kein eigener Grund dazwischen), hat
//     >= 4,5:1 gegen die Grundfarbe - alle Seiten der Leiste + eine Asset-Seite, 1180 px
//  node check/hintergrund.js [--gegenprobe]   (ohne die hellen Texte fuer Rot/Navy -> B rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const fs = require('fs'); const path = require('path');
const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe');
const ROOT = path.join(__dirname, '..');
(async () => {
  const F = [];
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), js = fs.readFileSync(path.join(ROOT, 'js', 'main.js'), 'utf8');
  if ((js.match(/data\.appHg=appHg/g) || []).length < 2) F.push('S: appHg nicht in Push UND Export');
  if (!/_imp\.appHg!==undefined/.test(js)) F.push('S: Import liest appHg nicht');
  if (!/!prefPending&&cd\.appHg!==undefined/.test(js)) F.push('S: Pull liest appHg nicht (oder ohne prefPending)');
  const liste = [...(js.match(/const HG_LISTE=\[([\s\S]*?)\];/) || ['', ''])[1].matchAll(/id:'(\w+)'/g)].map(m => m[1]);
  const frueh = [...(html.match(/HG=\{([^}]*)\}/) || ['', ''])[1].matchAll(/(\w+):1/g)].map(m => m[1]);
  if (liste.slice().sort().join() !== frueh.slice().sort().join()) F.push(`S: Frueh-Weiche ${frueh} != HG_LISTE ${liste}`);
  liste.forEach(id => { if (!html.includes(`html[data-hg="${id}"]`)) F.push('S: keine CSS-Regel fuer ' + id); });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/index\.html/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/:is\(html\[data-hg="red"\],html\[data-hg="navy"\]\):not\(\[data-fx-theme\]\)[^\n]*\n/g, '') }); });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['lockScreen', 'introOv'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(m => { m.style.display = 'none'; }); });
  // A
  const A = await p.evaluate(() => { const g = document.getElementById('hgWahl'); if (!g) return { fehlt: 1 };
    const kn = [...g.querySelectorAll('button')]; const navy = kn.find(k => k.dataset.hg === 'navy'); if (navy) navy.click();
    return { zp: g.classList.contains('zp'), n: kn.length, soll: HG_LISTE.length, attr: document.documentElement.getAttribute('data-hg'), ls: localStorage.getItem('fxpro_hg'), on: kn.filter(k => k.classList.contains('on')).map(k => k.dataset.hg) }; });
  if (A.fehlt || !A.zp || A.n !== A.soll || A.attr !== 'navy' || A.ls !== 'navy' || A.on.join() !== 'navy') F.push('A: Auswahl ' + JSON.stringify(A));
  // B
  const tabs = await p.evaluate(() => [...new Set([...document.querySelectorAll('#navSidebar [data-tab]')].map(e => e.dataset.tab))]);
  const asset = await p.evaluate(() => (syms.find(s => s.id === 'EUR') || syms[0]).id);
  for (const hg of ['navy', 'red']) {
    await p.evaluate(h => setHg(h), hg);
    for (const t of [...tabs, '#asset']) {
      await p.evaluate(([t, a]) => { try { if (t === '#asset') selSym(a); else showTab(t); } catch (e) { } }, [t, asset]); await p.waitForTimeout(450);
      const B = await p.evaluate(() => {
        const rgb = s => { const m = s.match(/[\d.]+/g) || [0, 0, 0, 1]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]]; };
        const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
        const grund = rgb(getComputedStyle(document.body).backgroundColor);
        const eigen = x => { const c = getComputedStyle(x), bg = rgb(c.backgroundColor); return bg[3] > 0.05 || c.backgroundImage !== 'none'; };
        const aufGrund = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (eigen(x)) return false; return true; };
        const bef = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const e = n.parentElement, r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
          const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || !aufGrund(e)) continue;
          const c = rgb(cs.color), mix = [0, 1, 2].map(i => c[i] * c[3] + grund[i] * (1 - c[3]));
          const L1 = lum(mix), L2 = lum(grund), k = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
          if (k < 4.5) bef.add((e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : e.tagName.toLowerCase()) + ' "' + n.textContent.trim().slice(0, 24) + '" ' + k.toFixed(2) + ':1'); }
        return [...bef].slice(0, 4); });
      if (B.length) F.push(`B: ${hg} ${t}: ${B.join(' | ')}`);
    }
  }
  if (err.length) F.push('Fehler: ' + err.slice(0, 3).join(' | '));
  await b.close();
  if (GP) { const ok = F.some(f => /^B: navy/.test(f)); console.log(ok ? 'hintergrund --gegenprobe: ok (dunkler Text auf Navy gemeldet)' : 'hintergrund --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('hintergrund: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('hintergrund: ok (Auswahl in Settings, Sync wie Dark mode, Rot/Navy: Text direkt auf dem Grund >= 4,5:1 auf allen Seiten + Asset)');
})().catch(e => { console.log('hintergrund: ABBRUCH ' + e.message); process.exit(1); });
