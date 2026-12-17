// ── SEITENKOPF = FLACHE KARTE MIT VERLAUFS-RAHMEN, SYMBOL + WASSERZEICHEN (VERSION-CHECK-869) ─────────────────
//
// Verlauf: 862 randloses Pastell-Band ("Ich nehme die 4. Variante") -> 864/868 je 5 Varianten -> Nutzer 2026-12-06:
// "setz die zweite Option um. Aber vorher war die Karte deutlich weniger hoch. Kannst du die wieder flacher machen".
// Geprueft (1366 + 390 px, jede Seite mit .pg-titel ausser Dashboard-Hero, dazu USD + GOLD):
//   A  der Seitentitel steht in einem .pg-band[data-kopf], dessen Tab-Schluessel ein Symbol in TAB_ICONS hat
//   B  Karte in normaler Breite: linke/rechte Kante = Inhaltskante des Eltern-Elements (±1), 2 px Rahmen mit Verlauf
//      (border-box-Hintergrund), runde Ecken, keine Akzentlinie (::after)
//   C  Symbol-Kachel (.pg-ic) sichtbar und links vom Titel, Wasserzeichen (.pg-wm) in der Karte
//   D  Asset-Seite: .ahead dieselbe Karte; D2 (870) ihr Rahmen = Bias-Farbe des Gameplans (bear rot, bull blau,
//      ohne Bias grau), live beim Umschalten, nie der Blau-Violett-Verlauf
//   E  flach (1366): Kopf ohne Knopfreihe <= 90 px, Asset-Kopf <= 125 px (gemessen 77 / 109; Varianten 868: 114 / 144)
//   node check/seitenkopf.js [--gegenprobe]   (COT-Kopf ohne data-kopf + Karte wieder randlos und hoch -> A/B/E rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const TABS = ['mx', 'trends', 'cot', 'sent', 'seas', 'data', 'rate', 'news', 'carry', 'regime', 'charts', 'gameplan', 'econ', 'pairs', 'watch', 'journal', 'notiz', 'cal', 'chk', 'reports'];

(async () => {
  const b = await chromium.launch();
  let n = 0;
  for (const W of [1366, 390]) {
    const p = await b.newPage({ viewport: { width: W, height: 900 } });
    if (GP) await p.route(/\/index\.html/, r => r.fulfill({ status: 200, contentType: 'text/html',
      body: fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')
        .replace('<div class="pg-band pg-kopf" data-kopf="cot">', '<div class="pg-band pg-kopf">')
        .replace('margin:0 0 12px!important;padding:13px 18px}', 'margin:-8px -8px 12px!important;padding:30px 24px}') }));
    const perr = []; p.on('pageerror', e => perr.push(String(e)));
    await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) {} });
    await p.goto(URL); await wartenBisDatenDa(p);
    await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); });
    const ziele = TABS.map(t => ({ t })).concat([{ a: 'USD' }, { a: 'GOLD' }]);
    for (const z of ziele) {
      if (z.a) await p.evaluate(id => gotoSym(id), z.a); else await p.evaluate(t => showTab(t), z.t);
      // Seiten blenden mit page-fade-in (translateY) ein - erst messen, wenn keine Animation mehr laeuft
      await p.waitForTimeout(250);
      await p.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect && a.effect.getTiming().iterations === Infinity), null, { timeout: 4000 }).catch(() => {});
      const r = await p.evaluate(asset => {
        const out = [];
        const rand = (el, wer, maxH) => {
          const r = el.getBoundingClientRect(), par = el.parentElement, pr = par.getBoundingClientRect(), ps = getComputedStyle(par);
          const innenL = pr.left + parseFloat(ps.paddingLeft) + parseFloat(ps.borderLeftWidth), innenR = pr.right - parseFloat(ps.paddingRight) - parseFloat(ps.borderRightWidth);
          if (Math.abs(r.left - innenL) > 1 || Math.abs(r.right - innenR) > 1)
            out.push(`B ${wer}: Karte nicht in normaler Breite (links ${Math.round(r.left)}/${Math.round(innenL)}, rechts ${Math.round(r.right)}/${Math.round(innenR)})`);
          const cs = getComputedStyle(el);
          if (Math.abs(parseFloat(cs.borderTopWidth) - 2) > 0.5 || (cs.backgroundImage.match(/linear-gradient/g) || []).length < 2 || parseFloat(cs.borderTopLeftRadius) < 10)
            out.push(`B ${wer}: kein 2-px-Verlaufsrahmen mit runden Ecken (${cs.borderTopWidth}, r ${cs.borderTopLeftRadius})`);
          const nach = getComputedStyle(el, '::after');
          if (nach && nach.content !== 'none' && parseFloat(nach.height) >= 2) out.push(`B ${wer}: Akzentlinie (::after) noch da`);
          if (maxH && innerWidth > 1000 && r.height > maxH + 0.5) out.push(`E ${wer}: ${Math.round(r.height)} px hoch (max ${maxH})`);
        };
        if (asset) {
          const a = [...document.querySelectorAll('.ahead')].find(e => e.offsetParent); if (!a) return { out: ['D kein Asset-Kopf'], n: 0 };
                    rand(a, 'Asset-Kopf', 125);
          return { out, n: 1 };
        }
        const t = [...document.querySelectorAll('.pg-titel')].find(e => e.offsetParent && !e.closest('.dx-hero'));
        if (!t) return { out: [], n: 0 };
        const wer = '"' + t.textContent.trim() + '"';
        const band = t.closest('.pg-band');
        if (!band || !band.dataset.kopf) { out.push(`A ${wer}: Titel steht in keinem .pg-band[data-kopf]`); return { out, n: 1 }; }
        if (!(window.TAB_ICONS && TAB_ICONS[band.dataset.kopf])) out.push(`A ${wer}: data-kopf="${band.dataset.kopf}" hat kein Symbol in TAB_ICONS`);
        rand(band, wer, band.classList.contains('pg-kopf') ? 90 : 0);
        const ic = band.querySelector('.pg-ic'), wm = band.querySelector(':scope > .pg-wm');
        if (!ic || !ic.offsetParent) out.push(`C ${wer}: Symbol-Kachel fehlt`);
        else if (ic.getBoundingClientRect().right > t.getBoundingClientRect().left) out.push(`C ${wer}: Symbol nicht links vom Titel`);
        if (!wm || getComputedStyle(wm).display === 'none') out.push(`C ${wer}: Wasserzeichen fehlt`);
        return { out, n: 1 };
      }, !!z.a);
      n += r.n; r.out.forEach(x => fail(W + 'px', x));
      // D2 (870): Rahmen des Asset-Kopfs = Bias-Farbe des Gameplans (nicht Blau-Verlauf), live beim Umschalten
      if (z.a === 'USD' && W === 1366) {
        const rahmen = () => p.evaluate(() => { const a = [...document.querySelectorAll('.ahead')].find(e => e.offsetParent); return a ? getComputedStyle(a).backgroundImage.split('linear-gradient').slice(2).join('') : ''; });
        const z0 = await rahmen();
        for (const [bi, rgb] of [['bear', 'rgb(220, 36, 48)'], ['bull', 'rgb(11, 95, 204)'], ['neutral', '']]) {
          await p.evaluate(bi => gpBias('USD', bi), bi); await p.waitForTimeout(250);
          const zb = await rahmen();
          if (rgb && (zb.match(new RegExp(rgb.replace(/[()]/g, '\\$&'), 'g')) || []).length < 2) fail('D2', `Bias ${bi}: Rahmen ${zb.slice(0, 80)} statt ${rgb}`);
        }
        if (/rgb\(\d+, \d+, \d+\).*rgb\(\d+, \d+, \d+\).*rgb\(\d+, \d+, \d+\)/.test(z0)) fail('D2', 'Asset-Kopf hat noch den dreifarbigen Verlaufsrahmen');
      }
    }
    perr.slice(0, 3).forEach(e => fail('JS', e.slice(0, 160)));
    await p.close();
  }
  await b.close();
  if (n < 40) fail('ALLG', `nur ${n} Koepfe geprueft - Pruefweg veraltet?`);
  if (GP) {
    const ok = F.some(f => /A "COT Report"/.test(f)) && F.some(f => /B .*nicht in normaler Breite/.test(f)) && F.some(f => /E .*hoch/.test(f));
    console.log(ok ? 'seitenkopf --gegenprobe: ok (COT ohne data-kopf -> A rot, randlos -> B rot, hoch -> E rot)' : 'seitenkopf --gegenprobe: FEHLT\n' + F.slice(0, 20).join('\n'));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`seitenkopf: ROT (${F.length})\n` + F.slice(0, 40).join('\n')); process.exit(1); }
  console.log(`seitenkopf: ok (${n} Koepfe bei 1366/390 px: flache Karte in normaler Breite mit Verlaufsrahmen, Symbol und Wasserzeichen, Asset-Kopf ebenso)`);
})();
