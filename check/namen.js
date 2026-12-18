// ── ASSET- UND PAARNAMEN WERDEN NIE GEKUERZT ─────────────────────────────
// Nutzer 2026-10-06 (iPad): "Bei set ups sind teilweise Asset Namen
// abgekuerzt das darf nicht passieren" - per Rueckfrage: Namen endeten mit
// "…" ("GBP/C…"). In der Test-Umgebung trat das nie auf: das iPad rendert
// mit SF Pro (-apple-system), hier greift eine schmalere Arial-Ersatzschrift.
// Nachgestellt mit einer BREITEREN Schrift (DejaVu Sans): 1180x820 fiel die
// Set-ups-Namensspalte auf ihre feste Untergrenze 72px (68px Inhalt), 37 von
// 43 Namen gekuerzt; dieselbe Klasse in Performance Ranking und Correlation
// Check (.perf-name, feste 58px mit Ellipse).
//
// Geprueft wird deshalb ZWEIMAL - mit der normalen Schrift und mit der
// breiten Ersatzschrift als Stellvertreter fuer die iPad-Schrift -, auf allen
// Tabs, der Asset-Seite und einem Dashboard mit ALLEN Kartentypen, bei
// 1180x820, 820x1180, 1366x1024 und 390x844:
//   A) kein Element, dessen eigener Text einen Asset-/Paarnamen enthaelt, ist
//      per Ellipse/overflow gekuerzt (scrollWidth > clientWidth);
//   B) Set-ups: der Preis-Chip ragt nie in seine Nachbarzelle (er gibt Platz
//      ab, indem die Tagesveraenderung umbricht).
//   C) Set-ups-Zeilen sind FEST (Nutzer 2026-10-11: "nichts nach links und
//      rechts scrollbar ... teilweise steht der Score bei Non fx Sachen weiter
//      links"): keine Zeile laesst sich seitlich verschieben (alle 43 waren
//      Scroll-Container mit Ueberhang - eine gewischte Zeile zeigte Score und
//      Stern versetzt), und die Score-Zellen jeder Spalte enden buendig.
//   node check/namen.js [--gegenprobe]   (alte 72-px-Spalte mit Ellipse)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const GEGENPROBE = process.argv.includes('--gegenprobe');
// --gegenprobe-umbruch: alter Chip (bricht um, breite Innenabstaende) -> D rot
const GP_UMBRUCH = process.argv.includes('--gegenprobe-umbruch');
const GP_UMBRUCH_CSS = '.setups-cols .ticker-chip{flex-wrap:wrap!important;white-space:normal!important;padding:2px 6px!important;gap:5px!important}.setups-cols .rate-diff{padding:2px 6px!important}.setups-cols .sym-row{gap:5px!important}@media (max-width:379px){.setups-cols .ticker-chip,.setups-cols .rate-diff{font-size:11px!important}.setups-cols .sym-row .sym-name,.setups-cols .sym-row .row-score{font-size:13px!important}}';
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const BREIT = 'DejaVu Sans';
const GP_CSS = '.setups-col-rows{grid-template-columns:minmax(72px,1fr) minmax(0,auto) auto auto auto!important}' +
  '.setups-cols .sym-row .dw-pname{overflow:hidden!important;text-overflow:ellipsis!important}' +
  '.setups-cols .sym-row{overflow-x:auto!important;touch-action:auto!important}';

(async () => {
  const b = await chromium.launch();
  let geprueft = 0, breitDa = null;
  const laeufe = [[1180, 820, true], [820, 1180, true], [1366, 1024, true], [390, 844, true], [375, 812, true], [360, 780, true], [1180, 820, false]];
  for (const [w, h, breit] of laeufe) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: true });
    const p = await ctx.newPage();
    await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) {} });
    const perr = []; p.on('pageerror', e => perr.push(String(e)));
    await p.goto(URL); await wartenBisDatenDa(p);
    if (breit) await p.addStyleTag({ content: `:root{--ff-text:'FX Sym','${BREIT}',sans-serif!important}` });
    if (GEGENPROBE) await p.addStyleTag({ content: GP_CSS });
    if (GP_UMBRUCH) await p.addStyleTag({ content: GP_UMBRUCH_CSS });
    if (breit && breitDa == null) breitDa = await p.evaluate(s => document.fonts.check(`700 17px "${s}"`), BREIT);
    const ort = `${w}x${h}${breit ? ' breite Schrift' : ''}`;
    const scan = async wo => p.evaluate(wo => {
      const namen = new Set(); (syms || []).forEach(x => { namen.add(x.id); if (x.name) namen.add(x.name); }); (pairs || []).forEach(x => { if (x.name) namen.add(x.name); });
      const nm = [...namen].filter(n => n && n.length >= 3);
      const out = []; let n = 0;
      document.querySelectorAll('body *').forEach(e => {
        if (!e.offsetParent) return;
        const eigen = [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('').trim();
        if (!eigen || !nm.some(x => eigen.includes(x))) return;
        n++;
        const cs = getComputedStyle(e);
        if ((cs.textOverflow === 'ellipsis' || /hidden|clip/.test(cs.overflowX)) && e.scrollWidth > e.clientWidth + 1)
          out.push(`${wo}: ${e.className.toString().split(' ')[0] || e.tagName.toLowerCase()} "${eigen}" ${e.clientWidth}/${e.scrollWidth}px`);
      });
      return { out, n };
    }, wo);
    await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); });
    const tabs = await p.evaluate(() => TAB_ORDER.slice());
    for (const t of tabs) {
      await p.evaluate(t => { try { showTab(t); } catch (e) {} }, t); await p.waitForTimeout(350);
      const r = await scan('Tab ' + t); r.out.forEach(x => fail('NAME GEKUERZT ' + ort, x)); geprueft += r.n;
    }
    // B) Set-ups: Chip bleibt in seiner Zelle
    await p.evaluate(() => showTab('pairs')); await p.waitForTimeout(400);
    const chip = await p.evaluate(() => {
      let raus = 0, n = 0;
      document.querySelectorAll('#pgPairs .setups-cols .ticker-chip').forEach(c => {
        // 942: unter 420 px ist die Δ-Zelle ausgeblendet (display:none, Box bei x=0) - Nachbar = naechste SICHTBARE Zelle
        n++; let nb = c.nextElementSibling; while (nb && !nb.getClientRects().length) nb = nb.nextElementSibling; if (!nb) return;
        const rg = document.createRange(); rg.selectNodeContents(c); const rechts = Math.max(c.getBoundingClientRect().right, rg.getBoundingClientRect().right);
        if (rechts > nb.getBoundingClientRect().left + 0.5) raus++;
      });
      return { raus, n };
    });
    if (chip.raus) fail('CHIP UEBER NACHBAR ' + ort, `${chip.raus} von ${chip.n} Preis-Chips in Set-ups ragen in die Δ-Zelle`);
    // D) Set-ups-Zeile einzeilig (Nutzer 2026-10-20: "das soll alles in einer
    //    Reihe stehen sonst mach die schriftgroese kleiner"). Gemessen vorher:
    //    Preis-Chip zweizeilig in 10/43 Zeilen bei 390 px, 34/43 bei 375 px.
    const zeile = await p.evaluate(() => {
      let zwei = 0, n = 0; const bsp = [];
      document.querySelectorAll('#pgPairs .setups-cols .sym-row').forEach(r => {
        n++; const c = r.querySelector('.ticker-chip'), pc = c && c.querySelector('.ticker-chip-pct');
        let z = false;
        if (pc && c.firstChild) { const rg = document.createRange(); rg.selectNodeContents(c.firstChild); z = Math.abs(pc.getBoundingClientRect().top - rg.getBoundingClientRect().top) > 4; }
        const nm = r.querySelector('.sym-name'); if (nm && nm.getClientRects().length > 1) z = true;
        if (z) { zwei++; if (bsp.length < 3) bsp.push((nm && nm.textContent.trim()) || '?'); }
      });
      const pg = document.getElementById('pgPairs');
      return { zwei, n, bsp, seitlich: pg.scrollWidth > pg.clientWidth + 1 };
    });
    if (zeile.zwei) fail('ZEILE ZWEIZEILIG ' + ort, `${zeile.zwei} von ${zeile.n} Set-ups-Zeilen brechen um (z.B. ${zeile.bsp.join(', ')})`);
    if (zeile.seitlich) fail('SEITE SCROLLT SEITLICH ' + ort, 'Set-ups-Seite breiter als der Bildschirm');
    // C) Set-ups-Zeilen fest + Score-Kanten je Spalte buendig
    const fest = await p.evaluate(() => {
      let scroll = 0, n = 0; const versatz = [];
      document.querySelectorAll('#pgPairs .setups-col-rows').forEach((c, ci) => {
        const kanten = new Set();
        c.querySelectorAll('.sym-row').forEach(r => {
          n++; r.scrollLeft = 40; if (r.scrollLeft > 0) scroll++; r.scrollLeft = 0;
          const s = r.querySelector('.row-score'); if (s) kanten.add(Math.round(s.getBoundingClientRect().right));
        });
        if (kanten.size > 1) versatz.push(`Spalte ${ci + 1}: Score-Kanten ${[...kanten].join('/')}px`);
      });
      return { scroll, n, versatz };
    });
    if (fest.n < 10) fail('ZU WENIG SET-UPS-ZEILEN ' + ort, `nur ${fest.n}`);
    if (fest.scroll) fail('ZEILE SCROLLBAR ' + ort, `${fest.scroll} von ${fest.n} Set-ups-Zeilen lassen sich seitlich verschieben`);
    fest.versatz.forEach(x => fail('SCORE VERSETZT ' + ort, x));
    // Asset-Seite + Dashboard mit allen Kartentypen (nur im Test, nicht gespeichert)
    await p.evaluate(() => gotoSym('GOLD')); await p.waitForTimeout(800);
    let r = await scan('Asset GOLD'); r.out.forEach(x => fail('NAME GEKUERZT ' + ort, x)); geprueft += r.n;
    await p.evaluate(() => { const da = new Set(widgets.map(x => x.type)); W_TYPES.forEach((t, i) => { if (!da.has(t.type)) widgets.push({ id: 'namentest' + i, type: t.type, title: t.label, order: widgets.length, content: '' }); }); showTab('dash'); renderDash(); });
    await p.waitForTimeout(800);
    r = await scan('Dashboard alle Karten'); r.out.forEach(x => fail('NAME GEKUERZT ' + ort, x)); geprueft += r.n;
    perr.forEach(x => fail('JS-FEHLER ' + ort, x));
    await ctx.close();
  }
  await b.close();
  if (breitDa === false) fail('BREITE SCHRIFT FEHLT', `"${BREIT}" ist auf diesem Rechner nicht installiert - der Stellvertreter fuer die iPad-Schrift greift nicht`);
  if (geprueft < 500) fail('ZU WENIG GEMESSEN', `nur ${geprueft} Namensstellen gefunden`);
  if (GP_UMBRUCH) {
    const ok = F.some(x => x.startsWith('ZEILE ZWEIZEILIG'));
    console.log(ok ? `namen --gegenprobe-umbruch: ok (alter Chip wird gemeldet, ${F.filter(x => x.startsWith('ZEILE ZWEIZEILIG')).length} Befunde)` : 'namen --gegenprobe-umbruch: FEHLER - nicht gemeldet'); process.exit(ok ? 0 : 1);
  }
  if (GEGENPROBE) {
    const ok = F.some(x => x.startsWith('NAME GEKUERZT')) && F.some(x => x.startsWith('ZEILE SCROLLBAR'));
    console.log(ok ? `namen --gegenprobe: ok (alte 72-px-Spalte + scrollbare Set-ups-Zeilen werden gemeldet, ${F.length} Befunde)` : 'namen --gegenprobe: FEHLER - nicht gemeldet'); process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`namen: ${F.length} Befund(e)`); [...new Set(F)].slice(0, 30).forEach(x => console.log('  ' + x)); process.exit(1); }
  console.log(`namen: ok (${geprueft} Namensstellen auf allen Tabs, Asset-Seite und Dashboard mit allen Kartentypen, 6 Breiten mit breiter Ersatzschrift + 1180 normal: keiner gekuerzt, Set-ups-Chips bleiben in ihrer Zelle, Set-ups-Zeilen einzeilig, Set-ups-Zeilen fest mit buendigen Score-Kanten)`);
})().catch(e => { console.log('namen: ABBRUCH ' + e.message); process.exit(1); });
