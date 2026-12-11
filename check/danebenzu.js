// ══ WAECHTER: KLICK DANEBEN SCHLIESST NUR (Dauerregel 2026-12-11, VERSION-CHECK-882) ══════════════════════
// Nutzer 2026-12-11: "Wenn man Fenster oeffnet und dann schliesst, indem man ins Nichts klickt, beziehungsweise
// ausserhalb des Fensters, dann soll dieser Klick nur dazu fuehren, dass sich das Fenster schliesst. Nicht dazu,
// dass das ausgefuehrt wird, wenn zum Beispiel unter dem Klick ein Button liegt."
//   A) statisch: jeder Daneben-Schliesser (pointerdown auf document, beim Oeffnen angemeldet) ruft klickSchlucken()
//      vor dem Schliessen; der Ruecksetzer (pointerdown -> _ovSchluck=false) steht VOR allen Schliessern
//   B) Fenster (.ov, Market map) offen, Tipp auf "Dashboard" in der Seitenleiste: Fenster zu, Seite bleibt
//   C) Ausklapp-Fenster (Data: Add asset) offen, Tipp auf "Dashboard": Fenster zu, Seite bleibt
//   D) danach wirkt der NAECHSTE Tipp normal (kein liegengebliebenes Schlucken): Dashboard oeffnet
// --gegenprobe: klickSchlucken() wirkungslos (Route) -> B/C rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const fs = require('fs'); const path = require('path');
const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe');
const URL = process.env.CHECK_URL || ('http://127.0.0.1:' + PORT + '/index.html');
(async () => {
  const F = [];
  // A) statisch
  const main = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  const namen = new Set();
  for (const m of main.matchAll(/document\.addEventListener\('pointerdown',\s*([A-Za-z_$][\w$]*)\s*,\s*true\)/g)) namen.add(m[1]);
  const ohne = [];
  namen.forEach(n => {
    const m = main.match(new RegExp('function ' + n.replace(/\$/g, '\\$') + '\\(e\\)\\{([\\s\\S]*?)\\n?\\}\\n'));
    const k = m ? m[1] : '';
    if (/(Zu|zu|close|Close)\w*\(\)/.test(k) && !/klickSchlucken\(\)/.test(k)) ohne.push(n);
  });
  if (ohne.length) F.push('A: Daneben-Schliesser ohne klickSchlucken(): ' + ohne.join(', '));
  const iReset = main.indexOf("document.addEventListener('pointerdown',()=>{_ovSchluck=false;},true);");
  if (iReset < 0) F.push('A: Ruecksetzer fuer _ovSchluck fehlt');
  else {
    // feste (beim Laden angemeldete) Daneben-Schliesser vor dem Ruecksetzer wuerden ihr Flag sofort verlieren
    const vorher = main.slice(0, iReset).split('\n').map(z => z.replace(/\/\/.*$/, '')).join('\n');
    if (/klickSchlucken\(\)/.test(vorher)) F.push('A: ein Schliesser mit klickSchlucken() steht vor dem Ruecksetzer');
  }
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/js\/main\.js(\?|$)/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('function klickSchlucken(){_ovSchluck=true;}', 'function klickSchlucken(){}').replace("  _ovSchluck=true;\n  for(let i=offen.length-1", "  for(let i=offen.length-1") }); });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { sessionStorage.setItem('fxpro_unlocked', '1'); localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['lockScreen', 'introOv'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(m => { m.style.display = 'none'; }); });
  const dash = () => p.evaluate(() => { const e = [...document.querySelectorAll('#navSidebar *')].find(x => x.children.length < 4 && /^\s*Dashboard\s*$/.test(x.textContent) && x.getBoundingClientRect().width > 0); const r = (e.closest('button,a,[onclick]') || e).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  // B
  await p.evaluate(() => { showTab('notiz'); }); await p.waitForTimeout(600);
  await p.evaluate(() => mmBearbeiten('mm-fed')); await p.waitForTimeout(300);
  let d = await dash(); await p.touchscreen.tap(d[0], d[1]); await p.waitForTimeout(500);
  const B = await p.evaluate(() => ({ zu: getComputedStyle(document.getElementById('mMarkt')).display === 'none', seite: curPage }));
  if (!B.zu) F.push('B: Fenster bleibt offen');
  if (B.seite !== 'notiz') F.push('B: Tipp daneben hat die Seite gewechselt (' + B.seite + ') - darf nur schliessen');
  // C
  await p.evaluate(() => { showTab('data'); }); await p.waitForTimeout(900);
  const hatKnopf = await p.evaluate(() => { const x = document.getElementById('dataAddBtn'); if (!x) return false; openDataAssetPicker(); return !!document.getElementById('dataAssetPicker'); });
  if (!hatKnopf) F.push('C: Testaufbau - Data-Auswahl nicht geoeffnet');
  else {
    await p.waitForTimeout(300); d = await dash(); await p.touchscreen.tap(d[0], d[1]); await p.waitForTimeout(500);
    const C = await p.evaluate(() => ({ zu: !document.getElementById('dataAssetPicker'), seite: curPage }));
    if (!C.zu) F.push('C: Auswahl bleibt offen');
    if (C.seite !== 'data') F.push('C: Tipp daneben hat die Seite gewechselt (' + C.seite + ') - darf nur schliessen');
  }
  // D
  d = await dash(); await p.touchscreen.tap(d[0], d[1]); await p.waitForTimeout(500);
  const D = await p.evaluate(() => curPage);
  if (D !== 'dash') F.push('D: der naechste Tipp wirkt nicht (Seite ' + D + ') - Schlucken bleibt liegen');
  err.forEach(e => F.push('JS-Fehler: ' + e));
  await b.close();
  if (GP) { const ok = F.some(f => /^[BC]:/.test(f)); console.log(ok ? 'danebenzu --gegenprobe: ok (durchgereichter Klick gemeldet)' : 'danebenzu --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('danebenzu: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('danebenzu: ok (' + namen.size + ' Daneben-Schliesser schlucken, Fenster + Auswahl schliessen nur, naechster Tipp wirkt)');
})().catch(e => { console.error(e); process.exit(2); });
