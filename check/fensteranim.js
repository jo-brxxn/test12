// ── JEDES FENSTER BLENDET EIN (926) ──
// Nutzer 2026-12-17: "jedes Mal, wenn man irgendwo draufklickt und sich dann ein neues Fenster oeffnet ... das
// kleiner ist, sodass man den Hintergrund noch sieht, dass eine kleine kurze Animation beim Erscheinen benutzt wird".
// Gemessen vor 926: .ov/.modal blendeten ein, aber die Einstellungs-Dialoge (#mSettings/#mCfg/#mAssetCfg, Ausnahme
// von 2026-08-23) und alle Auswahl-Fenster (.data-picker, Zentralbank-Entscheid .zb-ent-pop, Firmen-Makro
// .stk-mk-fenster) erschienen ohne Animation.
//   A) statisch: jede Fenster-Klasse traegt eine animation, keine animation:none-Ausnahme fuer ein Fenster
//   B) Browser: jedes .ov-Fenster laeuft beim openM() eine Animation (Hintergrund UND Fenster), ein Auswahl-Fenster
//      (gwAuf) ebenso; ein Klick IM Auswahl-Fenster startet sie nicht neu (kein Flackern)
//   node check/fensteranim.js [--gegenprobe]  (Gegenprobe: .data-picker{animation:none} -> rot)
const fs = require('fs'), path = require('path');
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GEGENPROBE = process.argv.includes('--gegenprobe');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);
const ROOT = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const FENSTER = ['.ov', '.modal', '.data-picker', '.zb-ent-pop', '.stk-mk-fenster', '.stk-mk-bg', '.bias-picker', '.tab-menu', '.rtp'];
const regeln = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), b: m[2] }));
for (const k of FENSTER) {
  const da = regeln.some(r => r.sel.split(',').some(s => s.trim() === k) && /animation:\s*(?!none)[a-zA-Z]/.test(r.b));
  if (!da) fail('A STATISCH', `${k} hat keine Einblend-Animation`);
}
regeln.filter(r => /animation:\s*none/.test(r.b)).forEach(r => {
  r.sel.split(',').map(s => s.trim()).forEach(s => {
    if (/no-ui-anim|res-note-page/.test(s)) return; // Vollseite / App-Schalter
    if (/^#m[A-Z]\w*(\s+\.modal)?$/.test(s) || FENSTER.some(k => s === k || s.endsWith(' ' + k))) fail('A STATISCH', `"${s}" schaltet die Fenster-Animation ab`);
  });
});
const { chromium } = require(PW);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  if (GEGENPROBE) await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.data-picker{animation:none!important}'; document.head.appendChild(st); }));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.openM === 'function' && document.getElementById('mAssetCfg'), null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const lauf = el => el ? el.getAnimations().filter(a => a.playState === 'running' || a.playState === 'pending').map(a => a.animationName || a.id || 'anim') : [];
    const ohne = [];
    const ids = [...document.querySelectorAll('.ov[id]')].filter(o => !o.classList.contains('res-note-page') && getComputedStyle(o).display === 'none').map(o => o.id);
    for (const id of ids) {
      const o = document.getElementById(id);
      try { window.openM(id); } catch (e) { continue; }
      const m = o.querySelector('.modal');
      const a = lauf(o), c = m ? lauf(m) : ['-'];
      if (!a.length || !c.length) ohne.push(`${id} (Hintergrund ${a.join('+') || 'keine'}, Fenster ${c.join('+') || 'keine'})`);
      try { window.closeM(id); } catch (e) { o.style.display = 'none'; }
    }
    // Auswahl-Fenster: erstes <select> mit Gruppen
    let picker = null, nachKlick = null;
    let sel = [...document.querySelectorAll('select')].find(s => s.querySelector('optgroup'));
    if (!sel) { sel = document.createElement('select'); sel.title = 'Test'; sel.innerHTML = '<optgroup label="A"><option>a1</option><option>a2</option></optgroup><optgroup label="B"><option>b1</option></optgroup>'; document.body.appendChild(sel); }
    if (sel && typeof window.gwAuf === 'function') {
      window.gwAuf(sel);
      const el = document.getElementById('gwPicker');
      picker = lauf(el);
      await new Promise(res => setTimeout(res, 400));
      const chip = el && el.querySelector('.cmp-chip:not([disabled])');
      if (chip) { chip.click(); const el2 = document.getElementById('gwPicker'); nachKlick = el2 ? lauf(el2) : []; }
      try { window.gwZu && window.gwZu(); } catch (e) {}
    }
    return { n: ids.length, ohne, picker, sel: !!sel, nachKlick };
  });
  await b.close();
  if (r.n < 20) fail('MESSUNG', `nur ${r.n} Fenster gefunden`);
  r.ohne.forEach(x => fail('B FENSTER', `${x} erscheint ohne Animation`));
  if (!r.sel) fail('MESSUNG', 'kein <select> mit Gruppen fuer das Auswahl-Fenster');
  else if (!r.picker || !r.picker.length) fail('B AUSWAHL', 'Auswahl-Fenster (gwAuf) erscheint ohne Animation');
  if (r.nachKlick && r.nachKlick.length) fail('B FLACKERN', `Klick im Auswahl-Fenster startet die Einblendung neu (${r.nachKlick.join('+')})`);
  if (GEGENPROBE) {
    const ok = F.some(x => x.startsWith('A ') || x.startsWith('B AUSWAHL'));
    console.log(ok ? 'fensteranim --gegenprobe: ok (Auswahl-Fenster ohne Animation wird gemeldet)' : 'fensteranim --gegenprobe: FEHLER\n  ' + F.join('\n  '));
    process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`fensteranim: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log(`fensteranim: ok (${r.n} Fenster + Auswahl-Fenster blenden ein, kein Neustart beim Klick)`);
})().catch(e => { console.log('fensteranim: ABBRUCH ' + e.message); process.exit(1); });
