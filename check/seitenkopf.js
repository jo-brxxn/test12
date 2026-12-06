// ── SEITENKOPF = RANDLOSES BAND MIT SYMBOL + WASSERZEICHEN (VERSION-CHECK-861) ───────────────────────────
//
// Nutzer 2026-12-06 nach drei Entwurfsrunden (855 A-E, 858 Symbol 1-5, 860 Band 1-5): "Ich nehme die 4. Variante".
// Wunsch dahinter: "man muss halt deutlich sehen koennen, dass man jetzt aktuell in der Kategorie ist ... kein
// Kartendesign ... anderen Hintergrund ... bis zu den Raendern ... aus 4 das Hintergrundfoto und aus 1 das starke
// Icon" + "Bau das bitte auch bei den Assets so ein. Mit der obersten Karte."
// Geprueft (1366 + 390 px, jede Seite mit .pg-titel ausser Dashboard-Hero, dazu USD + GOLD):
//   A  der Seitentitel steht in einem .pg-band[data-kopf], dessen Tab-Schluessel ein Symbol in TAB_ICONS hat
//   B  Band randlos: linke Kante = linke Kante des Inhaltsbereichs, rechte = rechter Rand, oben = Unterkante Kopfzeile (±1)
//   C  Symbol-Kachel (.pg-ic) sichtbar und links vom Titel, Wasserzeichen (.pg-wm) im Band, Akzentlinie (::after) da
//   D  Asset-Seite: .ahead ebenso randlos, ohne Kartenrahmen, mit Akzentlinie
//   node check/seitenkopf.js [--gegenprobe]   (COT-Kopf ohne data-kopf + Band-Rand zurueck auf 0 -> A/B/C rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const TABS = ['mx', 'trends', 'cot', 'sent', 'seas', 'data', 'rate', 'news', 'carry', 'regime', 'charts', 'gameplan', 'econ', 'pairs', 'watch', 'journal', 'notiz', 'cal', 'chk'];

(async () => {
  const b = await chromium.launch();
  let n = 0;
  for (const W of [1366, 390]) {
    const p = await b.newPage({ viewport: { width: W, height: 900 } });
    if (GP) await p.route(/\/index\.html/, r => r.fulfill({ status: 200, contentType: 'text/html',
      body: fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')
        .replace('<div class="pg-band pg-kopf" data-kopf="cot">', '<div class="pg-band pg-kopf">')
        .replace('margin:-8px -8px 12px!important;padding:22px 24px;', 'margin:0 0 12px!important;padding:22px 24px;') }));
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
        const hdr = document.querySelector('.hdr').getBoundingClientRect();
        const nav = document.getElementById('navSidebar').getBoundingClientRect();
        const randL = nav.right, randR = document.documentElement.clientWidth, randO = hdr.bottom;
        const rand = (el, wer) => {
          const r = el.getBoundingClientRect();
          if (Math.abs(r.left - randL) > 1 || Math.abs(r.right - randR) > 1 || Math.abs(r.top - randO) > 1)
            out.push(`B ${wer}: Band nicht randlos (links ${Math.round(r.left)}/${Math.round(randL)}, rechts ${Math.round(r.right)}/${randR}, oben ${Math.round(r.top)}/${Math.round(randO)})`);
          const nach = getComputedStyle(el, '::after');
          if (!nach || nach.content === 'none' || parseFloat(nach.height) < 2) out.push(`C ${wer}: Akzentlinie (::after) fehlt`);
        };
        if (asset) {
          const a = [...document.querySelectorAll('.ahead')].find(e => e.offsetParent); if (!a) return { out: ['D kein Asset-Kopf'], n: 0 };
          const cs = getComputedStyle(a);
          if (parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderTopLeftRadius) > 0) out.push('D Asset-Kopf hat noch Kartenrahmen/-ecken');
          rand(a, 'Asset-Kopf');
          return { out, n: 1 };
        }
        const t = [...document.querySelectorAll('.pg-titel')].find(e => e.offsetParent && !e.closest('.dx-hero'));
        if (!t) return { out: [], n: 0 };
        const wer = '"' + t.textContent.trim() + '"';
        const band = t.closest('.pg-band');
        if (!band || !band.dataset.kopf) { out.push(`A ${wer}: Titel steht in keinem .pg-band[data-kopf]`); return { out, n: 1 }; }
        if (!(window.TAB_ICONS && TAB_ICONS[band.dataset.kopf])) out.push(`A ${wer}: data-kopf="${band.dataset.kopf}" hat kein Symbol in TAB_ICONS`);
        rand(band, wer);
        const ic = band.querySelector('.pg-ic'), wm = band.querySelector(':scope > .pg-wm');
        if (!ic || !ic.offsetParent) out.push(`C ${wer}: Symbol-Kachel fehlt`);
        else if (ic.getBoundingClientRect().right > t.getBoundingClientRect().left) out.push(`C ${wer}: Symbol nicht links vom Titel`);
        if (!wm || getComputedStyle(wm).display === 'none') out.push(`C ${wer}: Wasserzeichen fehlt`);
        return { out, n: 1 };
      }, !!z.a);
      n += r.n; r.out.forEach(x => fail(W + 'px', x));
    }
    perr.slice(0, 3).forEach(e => fail('JS', e.slice(0, 160)));
    await p.close();
  }
  await b.close();
  if (n < 40) fail('ALLG', `nur ${n} Koepfe geprueft - Pruefweg veraltet?`);
  if (GP) {
    const ok = F.some(f => /A "COT Report"/.test(f)) && F.some(f => /B .*Band nicht randlos/.test(f));
    console.log(ok ? 'seitenkopf --gegenprobe: ok (COT ohne data-kopf -> A rot, Band mit Rand -> B rot)' : 'seitenkopf --gegenprobe: FEHLT\n' + F.slice(0, 20).join('\n'));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`seitenkopf: ROT (${F.length})\n` + F.slice(0, 40).join('\n')); process.exit(1); }
  console.log(`seitenkopf: ok (${n} Koepfe bei 1366/390 px: randloses Band mit Symbol, Wasserzeichen und Akzentlinie, Asset-Kopf ebenso)`);
})();
