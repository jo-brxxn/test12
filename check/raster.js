// ── CHART-RASTER LAEUFT RECHTS VOM PREIS WEITER (902/904) ───────────────────────────────────────────
// Nutzer 2026-12-11 (Foto USD-Chartfenster): "der Chart-Hintergrund ist ja so kariert, aber rechts vom Preis geht
// das nicht weiter, dieses Muster ... Ich habe dir diese senkrechten Striche links im Preis gezeigt, die sind aber
// rechts nicht. Das muss gleichmaessig sein."
// Ursache war die Zeitachsen-Schleife in js/grosschart.js, die an der letzten Kerze endete (datumAb() seit 902).
// Geprueft im Chart-Fenster (USD, 6M, Chart nach links gezogen -> leere Zukunft rechts), 1000x695 hell + 390x844 Midnight:
//   A) rechts der letzten Kerze stehen senkrechte Rasterlinien (root.__gcRaster), bis nahe an den rechten Rand
//   B) gleichmaessig: Abstaende rechts vom Preis wie links davon (Median +-40 %)
//   C) die Linien sind wirklich gezeichnet (Canvas-Spalte an der Linie heller/dunkler als 3 px daneben)
//   D) kein Prototyp-Umschalter mehr im Fenster (.gc-vsw, 904 entfernt)
// Gegenprobe (manuell, CHANGELOG 904): Schleife wieder nur bis zur letzten Kerze (Math.max(b, bz) -> b) -> A rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const F = [];
(async () => {
  const b = await chromium.launch();
  for (const [th, w, h] of [['', 1000, 695], ['midnight', 390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })).newPage();
    const E = []; p.on('pageerror', e => E.push(e.message));
    await p.addInitScript(th => { try { sessionStorage.setItem('fxpro_unlocked', '1'); localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); if (th) localStorage.setItem('fxpro_theme', th); } catch (e) {} }, th);
    await p.goto(URL); await wartenBisDatenDa(p);
    await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(o => o.style.display = 'none'); gotoSym('USD'); });
    await p.waitForTimeout(900); await p.evaluate(() => gcAuf('USD')); await p.waitForTimeout(1200);
    await p.evaluate(() => { const k = [...document.querySelectorAll('#mPreisGross button')].find(x => x.textContent.trim() === '6M'); if (k) k.click(); });
    await p.waitForTimeout(700);
    const cv = await p.locator('#mPreisGross .gc-flaeche canvas').first().boundingBox();
    for (let z = 0; z < 2; z++) {   // zweimal kurz ziehen (ein langer Zug auf 390 px landet wieder an der letzten Kerze)
      await p.mouse.move(cv.x + cv.width * 0.7, cv.y + cv.height * 0.5); await p.mouse.down();
      await p.mouse.move(cv.x + cv.width * 0.35, cv.y + cv.height * 0.5, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(500);
    }
    const m = await p.evaluate(() => {
      const f = document.querySelector('#mPreisGross .gc-flaeche'), r = f && f.closest('[data-gc]') || document.querySelector('#mPreisGross [data-gc]');
      const R = r && r.__gcRaster; if (!R) return { fehlt: true };
      const c = f.querySelector('canvas'), dpr = c.width / c.getBoundingClientRect().width, ctx = c.getContext('2d');
      const z = r.__gcZone || { o: 20, u: c.height / dpr - 40 }, y = Math.round((z.o + z.u) / 2 * dpr);
      const px = x => { const d = ctx.getImageData(Math.floor(x * dpr), y, 1, 1).data; return d[0] + d[1] + d[2]; };
      const dl = x => Math.abs(px(x + 0.5) - px(x + 3.5));
      const sicht = R.x.filter(x => x > R.preis + 4).map(x => ({ x, diff: dl(x) })), ref = R.x.filter(x => x < R.preis - 4).map(dl);
      return { R, sicht, ref, vsw: !!document.querySelector('#mPreisGross .gc-vsw') };
    });
    const k = `${w}px ${th || 'hell'}`;
    if (m.fehlt) { F.push(`${k}: root.__gcRaster fehlt`); await p.close(); continue; }
    const { R } = m, links = R.x.filter(x => x <= R.preis), rechts = R.x.filter(x => x > R.preis);
    const leer = R.pw - R.preis;
    if (leer < 80) F.push(`${k}: Ziehen hat keine leere Zukunft erzeugt (${leer}px) - Pruefung ungueltig`);
    else {
      if (!rechts.length) F.push(`A ${k}: keine senkrechte Rasterlinie rechts vom Preis (${leer}px leer)`);
      else if (R.pw - rechts[rechts.length - 1] > 220) F.push(`A ${k}: Raster endet ${R.pw - rechts[rechts.length - 1]}px vor dem rechten Rand`);
      const gap = a => a.slice(1).map((x, i) => x - a[i]), med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
      const gl = gap(links), gr = gap([links[links.length - 1], ...rechts].filter(x => x != null));
      if (gl.length && gr.length) { const ml = med(gl); const aus = gr.filter(g => g < ml * 0.6 || g > ml * 1.4); if (aus.length) F.push(`B ${k}: Abstaende rechts ${gr.join('/')} vs. links Median ${ml}`); }
      const rm = m.ref.length ? med(m.ref) : 6, blind = m.sicht.filter(s => s.diff < Math.max(2, rm * 0.5)); if (blind.length) F.push(`C ${k}: ${blind.length} Linie(n) rechts nicht sichtbar gezeichnet (x ${blind.map(s => s.x + ':' + s.diff).join(',')}, links ${rm})`);
    }
    if (m.vsw) F.push(`D ${k}: Prototyp-Umschalter .gc-vsw noch im Fenster`);
    if (E.length) F.push(`JS ${k}: ${E.slice(0, 2).join(' | ')}`);
    console.log(`  ${k}: Linien links ${links.length}, rechts ${rechts.length}, leer ${leer}px`);
    await p.close();
  }
  await b.close();
  if (F.length) { console.log('raster: ROT\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('raster: ok (Rasterlinien laufen rechts vom Preis gleichmaessig weiter, 1000 px hell + 390 px Midnight)');
})().catch(e => { console.log('raster: FEHLER ' + e.message); process.exit(1); });
