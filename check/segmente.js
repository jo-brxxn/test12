// ── SEGMENT-BLOECKE: JEDE EINZELAUSWAHL-GRUPPE STEHT IN EINER PILLE (.zp) ─────────────
//
// Nutzer 2026-11-30 (845): "du hattest ja fuer mich die Zeitfilter alle schon zu so einem Block
// zusammengefasst vom Design her. Das kann man aber auch mit ganz vielen anderen Kategorien so machen
// ... Find aber auch noch alle anderen Stellen". Gewaehlt: Dashboard-Kategorien (Performance + Bias
// scores), Set-ups Typ, Regime-Waehrung, Kalender Month|Past, AAII-Ansicht, Risk 1Y|5Y|Max und die
// alten eckigen Segmente (Density, Trade journal, Notes, Gameplan, Asset-Einstellungen).
// Geprueft:
//   A  jede gewaehlte Gruppe ist eine .zp, aktive Stufe = Navy (ausser Bias-Wahl), Knoepfe 28 bzw. 34 px,
//      Huelle = Knopf + 6 px (28 -> 34, 34 -> 40), kein Knopf ragt aus der Huelle
//   B  Klassen-Suche: jede sichtbare Gruppe aus >= 2 Knoepfen mit genau einer gewaehlten Stufe ausserhalb
//      einer .zp ist rot - ausser den bewusst ausgenommenen (AUSNAHMEN, je mit Grund)
//   C  390 px: kein waagrechter Ueberlauf
//   node check/segmente.js [--gegenprobe]   (nimmt den Dashboard-Kategorien die Pille -> A und B rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
// Bewusst KEINE Pille (Grund in Klammern)
const AUSNAHMEN = [
  '#navSidebar',          // Navigation, kein Filter
  '.np-sub-wrap',         // Insights-Unterreiter = Navigation
  '.km-tabs',             // Seitenreiter Assets|Pair (Nutzer-Rueckfrage 845: abgeraten, nicht gewaehlt)
  '.tr-legend',           // Trends-Legende, 30+ Eintraege, Fokus-Auswahl
  '.gp2-l',               // Gameplan-Liste, keine Knopfgruppe
  '.gp3',                 // Gameplan-Kacheln (868): Asset-Kacheln, Tipp oeffnet das Detail - keine Knopfgruppe
  '.acfg-chips',          // Linked currency: 9 Chips mit Umbruch im Fenster (845 nicht gefragt)
  '.ec-filter',           // Economy-Tags = Mehrfachauswahl
];
const GRUPPEN = ['.db-kat', '.rs-zeit', '.cmp-filter-grp.zp', '.rg-ccys', '.calp-sw', '.aaii-views', '.gp-arten', '#denseSeg', '.tj-seg', '#mNoPunkt .no-seg', '.acfg-seg'];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  if (GP) await p.route(/\/js\/main\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8').replace('<div class="db-kat zp" role="group"', '<div class="db-kat" role="group"') }));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) {} });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); });
  const gesehen = new Set();
  const pruefe = async ort => {
    const r = await p.evaluate(([GRUPPEN, AUSNAHMEN]) => {
      const out = { a: [], b: [], da: [] };
      const sicht = e => e.offsetParent && e.getBoundingClientRect().width > 0;
      const gewaehlt = c => c.classList.contains('on') || /\bon-/.test(c.className) || c.getAttribute('aria-pressed') === 'true';
      GRUPPEN.forEach(sel => document.querySelectorAll(sel).forEach(g => {
        if (!sicht(g)) return; out.da.push(sel);
        const bs = [...g.children].filter(c => c.tagName === 'BUTTON' && sicht(c));
        if (!g.classList.contains('zp')) { out.a.push(`${sel}: keine Pille (.zp)`); return; }
        const gr = g.getBoundingClientRect(), bh = Math.round(bs[0] ? bs[0].getBoundingClientRect().height : 0);
        if (bh !== 28 && bh !== 34) out.a.push(`${sel}: Knopf ${bh} px statt 28/34`);
        const zeilen = new Set(bs.map(c => Math.round(c.getBoundingClientRect().top))).size;
        if (zeilen === 1 && Math.abs(gr.height - (bh + 6)) > 0.6) out.a.push(`${sel}: Huelle ${gr.height.toFixed(1)} px statt ${bh + 6}`);
        bs.forEach(c => { const cr = c.getBoundingClientRect(); if (cr.right > gr.right - 1.5 || cr.left < gr.left + 1.5 || cr.bottom > gr.bottom - 1.5) out.a.push(`${sel}: "${c.textContent.trim()}" ragt aus der Pille`); });
        const on = bs.find(c => c.classList.contains('on') && !c.classList.contains('b-bull') && !c.classList.contains('b-bear'));
        if (on) { const bg = getComputedStyle(on).backgroundColor, soll = getComputedStyle(document.documentElement).getPropertyValue('--ui-act').trim();
          const t = document.createElement('i'); t.style.color = soll; document.body.appendChild(t); const sollRgb = getComputedStyle(t).color; t.remove();
          if (bg !== sollRgb) out.a.push(`${sel}: aktive Stufe ${bg} statt Navy ${sollRgb}`); }
      }));
      document.querySelectorAll('body *').forEach(el => {
        if (el.closest('.zp') || AUSNAHMEN.some(a => el.closest(a)) || !sicht(el)) return;
        const bs = [...el.children].filter(c => c.tagName === 'BUTTON' && sicht(c));
        if (bs.length < 2) return;
        if (bs.filter(gewaehlt).length !== 1) return;
        out.b.push(`${el.className || el.tagName}${el.id ? '#' + el.id : ''}: ${bs.map(c => c.textContent.trim().slice(0, 12)).join('|').slice(0, 90)}`);
      });
      return out;
    }, [GRUPPEN, AUSNAHMEN]);
    r.da.forEach(s => gesehen.add(s));
    r.a.forEach(x => fail('A ' + ort, x));
    r.b.forEach(x => fail('B ' + ort, 'Einzelauswahl ohne Pille - ' + x));
  };
  const schritt = async (ort, f) => { try { await f(); await p.waitForTimeout(900); await pruefe(ort); } catch (e) { fail(ort, 'Fehler ' + e.message.slice(0, 120)); } };
  await schritt('Dashboard', () => p.evaluate(() => showTab('dash')));
  await schritt('Set-ups', () => p.evaluate(() => showTab('pairs')));
  await schritt('Regime', () => p.evaluate(() => showTab('regime')));
  await schritt('Sentiment AAII', async () => { await p.evaluate(() => showTab('sent')); await p.waitForTimeout(600);
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /AAII/i.test(b.textContent) && b.offsetParent); x && x.click(); }); });
  await schritt('Gameplan', async () => { await p.evaluate(() => showTab('gameplan')); await p.waitForTimeout(600); await p.evaluate(() => { const x = document.querySelector('.gp-li'); x && x.click(); }); });
  await schritt('EUR', () => p.evaluate(() => gotoSym('EUR')));
  await schritt('Gold-Einstellungen', async () => { await p.evaluate(() => gotoSym('GOLD')); await p.waitForTimeout(900); await p.evaluate(() => openAssetCfg()); });
  await p.evaluate(() => closeM('mAssetCfg'));
  await schritt('Settings', () => p.evaluate(() => openM('mCloud')));
  await p.evaluate(() => closeM('mCloud'));
  await schritt('Trade journal', () => p.evaluate(() => tjNeu()));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => { o.style.display = 'none'; }));
  await schritt('Notes-Punkt', () => p.evaluate(() => openM('mNoPunkt')));
  GRUPPEN.forEach(s => { if (!gesehen.has(s)) fail('A', `${s} nirgends sichtbar - Pruefweg veraltet?`); });
  // C: 390 px
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => { o.style.display = 'none'; }));
  for (const t of ['dash', 'pairs', 'regime']) {
    await p.evaluate(t => showTab(t), t); await p.waitForTimeout(900);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > 391) fail('C 390', `${t}: Seite ${sw} px breit`);
  }
  perr.slice(0, 3).forEach(e => fail('JS', e.slice(0, 160)));
  await b.close();
  if (GP) {
    const ok = F.some(f => /^A Dashboard/.test(f) && /\.db-kat/.test(f)) && F.some(f => /^B Dashboard/.test(f) && /db-kat/.test(f));
    console.log(ok ? 'segmente --gegenprobe: ok (Dashboard-Kategorien ohne Pille -> A und B rot)' : 'segmente --gegenprobe: FEHLT - Waechter bemerkt fehlende Pille nicht\n' + F.join('\n'));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log('segmente: ROT\n' + F.join('\n')); process.exit(1); }
  console.log(`segmente: ok (${GRUPPEN.length} Gruppen als Pille, keine Einzelauswahl ohne Pille, 390 px ohne Ueberlauf)`);
})();
