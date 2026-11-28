// ── INSIGHTS → CHARTS (Nutzer 2026-11-28, VERSION-CHECK-827) ──────────────────────
//  A) Tab "Charts" steht im Insights-Stapel (auch bei Bestandsnutzern ohne den Tab: Migration)
//  B) Seite: .pg-titel "Charts", Auswahl mit allen FX-Paaren + jedem Asset, Chart in Seitengroesse
//  C) Paar EUR/USD: Marker von EUR UND USD, keine fremden (GOLD); fremde Marker lassen sich nicht ziehen
//  D) Neue Marke im Paar: Waehrung waehlbar, gespeichert mit pm.a = gewaehlte Waehrung, ohne bp
//  E) Wechsel auf ein Asset: Titel/Zustand folgen, Wahl gespeichert (fxpro_charts_q); Fenster mPreisGross
//     laeuft daneben als eigene Instanz (Charts-Chart bleibt unberuehrt)
//  F) 390 px: kein Seiten-Ueberlauf, Marker-Kasten nicht gequetscht (Hoehe < 40 px)
// --gegenprobe: Paar liest nur die Notizen der Basis-Waehrung -> C rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GP = process.argv.includes('--gegenprobe');
(async () => {
  const F = [], b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1194, height: 834 }, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/js\/grosschart\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'grosschart.js'), 'utf8').replace('P.includes(n.pm.a)', 'P[0] === n.pm.a') }));
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0');
    // Bestandsnutzer: Insights-Stapel ohne 'charts'
    localStorage.setItem('fxpro_tabstacks', JSON.stringify([{ id: 'altins', name: 'Insights', members: ['mx', 'trends', 'cot', 'sent', 'seas', 'data', 'rate', 'news', 'carry', 'regime'] }])); } catch (e) { } });
  await p.goto(URL); await wartenBisDatenDa(p); await p.waitForTimeout(1500);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); });
    const now = new Date().toISOString(), k = tagesKerzen(preisPaarReihe('EUR/USD'), 'EUR'), d1 = k[k.length - 20].d, d2 = k[k.length - 60].d;
    const nt = (id, t, a, d) => research.notes.push({ id, fids: [], title: t, body: '', tags: ['chart'], pin: false, ts: now, up: now, bias: 'bull', asset: '', pm: { a, d, bd: d, bo: 0, bp: 1 } });
    nt('chA', 'EUR mark', 'EUR', d1); nt('chB', 'USD mark', 'USD', d2); nt('chC', 'Gold mark', 'GOLD', d2); save(); });
  // A
  const A = await p.evaluate(() => { const st = tabStacks.find(s => s.members.includes('charts')); return { in: st && st.name, nav: [...document.querySelectorAll('#navSidebar .np')].some(x => /^\s*Charts\s*$/.test(x.textContent)) }; });
  if (A.in !== 'Insights') F.push(`A: "charts" nicht im Insights-Stapel (${A.in})`);
  await p.evaluate(() => selectTab('charts')); await p.waitForTimeout(1200);
  // B
  const B = await p.evaluate(() => { const s = document.getElementById('chWahl'), v = [...s.options].map(o => o.value), f = document.querySelector('#pgCharts .gc-flaeche').getBoundingClientRect();
    return { titel: (document.querySelector('#pgCharts .pg-titel') || {}).textContent, paare: FX_PAIRS.every(x => v.includes(x)), assets: syms.every(x => v.includes(x.id)), h: f.height, w: f.width, n: (gcZustand('charts') || {}).n }; });
  if (B.titel !== 'Charts') F.push(`B: Seitentitel "${B.titel}"`);
  if (!B.paare) F.push('B: nicht alle FX-Paare in der Auswahl'); if (!B.assets) F.push('B: nicht jedes Asset in der Auswahl');
  if (B.h < 450 || B.w < 800) F.push(`B: Chartflaeche nur ${Math.round(B.w)}x${Math.round(B.h)}`);
  if (!(B.n > 100)) F.push(`B: Paar-Chart ohne Kerzen (${B.n})`);
  // C
  const C = await p.evaluate(() => [...document.querySelectorAll('#pgCharts .gc-nt')].map(x => x.dataset.nt));
  if (!C.includes('chA') || !C.includes('chB')) F.push(`C: Marker beider Waehrungen fehlen (${C.join(',')})`);
  if (C.includes('chC')) F.push('C: Gold-Marker im EUR/USD-Chart');
  if (C.includes('chA')) {
    const vor = await p.evaluate(() => JSON.stringify(resNotes().find(q => q.id === 'chA').pm));
    const bx = await p.locator('#pgCharts .gc-nt[data-nt=chA]').boundingBox();
    await p.mouse.move(bx.x + 8, bx.y + 6); await p.mouse.down(); await p.mouse.move(bx.x + 8, bx.y + 110, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    if (vor !== await p.evaluate(() => JSON.stringify(resNotes().find(q => q.id === 'chA').pm))) F.push('C: fremder Marker im Paar laesst sich ziehen (ueberschreibt die Korb-Lage)');
    await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => { if (o.style.display !== 'none') closeM(o.id); }));
  }
  // D
  const fb = await p.locator('#pgCharts .gc-flaeche').boundingBox();
  await p.click('#pgCharts .gc-k-mark'); await p.mouse.click(fb.x + fb.width * 0.6, fb.y + fb.height * 0.5); await p.waitForTimeout(120); await p.mouse.click(fb.x + fb.width * 0.5, fb.y + fb.height * 0.3); await p.waitForTimeout(300);
  if (!(await p.isVisible('#mGcMark'))) F.push('D: kein Marken-Fenster');
  else if (!(await p.isVisible('#gcMarkAsset button[data-a=USD]'))) F.push('D: keine Waehrungswahl im Paar');
  else { await p.click('#gcMarkAsset button[data-a=USD]'); await p.fill('#gcMarkTi', 'Pair check'); await p.click('#mGcMark .btn.g'); await p.waitForTimeout(300);
    const n = await p.evaluate(() => { const x = resNotes().find(q => q.title === 'Pair check'); return x && x.pm; });
    if (!n || n.a !== 'USD' || n.bp != null) F.push(`D: Marke falsch gespeichert (${JSON.stringify(n)})`);
    if (await p.isVisible('#mGcMark')) F.push('D: Fenster bleibt nach Save offen'); }
  // E
  await p.selectOption('#chWahl', 'GOLD').catch(() => p.evaluate(() => chartsWahl('GOLD'))); await p.waitForTimeout(800);
  const E = await p.evaluate(() => ({ z: gcZustand('charts'), t: document.querySelector('#pgCharts .gc-titel').textContent, q: localStorage.getItem('fxpro_charts_q') }));
  if (E.z.id !== 'GOLD' || !/Gold/.test(E.t) || E.q !== 'GOLD') F.push(`E: Wechsel auf GOLD greift nicht (${JSON.stringify({ id: E.z.id, t: E.t, q: E.q })})`);
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => { if (o.style.display !== 'none') closeM(o.id); }));
  await p.evaluate(() => gcAuf('SILVER')); await p.waitForTimeout(500);
  const E2 = await p.evaluate(() => ({ m: gcZustand().id, c: gcZustand('charts').id }));
  if (E2.m !== 'SILVER' || E2.c !== 'GOLD') F.push(`E: Fenster und Seite teilen sich den Zustand (${JSON.stringify(E2)})`);
  await p.evaluate(() => closeM('mPreisGross'));
  // F
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); await p.evaluate(() => renderCharts()); await p.waitForTimeout(400);
  const Fm = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, nt: [...document.querySelectorAll('#pgCharts .gc-nt')].map(x => Math.round(x.getBoundingClientRect().height)) }));
  if (Fm.sw > 391) F.push(`F: 390 px Seite ${Fm.sw} px breit`);
  if (Fm.nt.some(h => h > 40)) F.push(`F: Marker-Kasten gequetscht (Hoehen ${Fm.nt.join(',')})`);
  err.forEach(x => F.push('JS-Fehler: ' + x));
  await b.close();
  if (GP) { const ok = F.some(f => /^C: Marker beider/.test(f)); console.log(ok ? 'charts --gegenprobe: ok (nur Basis-Notizen rot)' : 'charts --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log(`charts: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log('charts: ok (Insights-Tab inkl. Migration, alle Paare + Assets, Paar mit Markern beider Waehrungen, Waehrungswahl, Wechsel + Sync-Schluessel, eigene Instanz, 390 px)');
})().catch(e => { console.log('charts: ABBRUCH ' + e.message); process.exit(1); });
