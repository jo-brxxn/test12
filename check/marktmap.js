// ══ WAECHTER: MARKET MAP (Notes, 880) ═══════════════════════════════════════════════════════════════
// Nutzer 2026-12-10: Market map oben auf Notes (Driving | Worries + Upcoming events), Karten nachtraeglich
// bearbeitbar, Assets je Punkt, Platzhalter bleiben als Startinhalt, "binde alles an und mach alles ready".
// 879: "am iPad direkt die komplette Market Map sehen. Also die darf nicht zu gross sein".
//   A) Abgleich je Punkt (mmVereinen): neuer gewinnt; gleich alt -> Loeschen gewinnt; zwei Geraete aendern
//      verschiedene Punkte -> beide bleiben
//   B) Startinhalt: geloeschter Platzhalter kommt NICHT zurueck (Loesch-Marker); keine Doppelten
//   C) iPad 1024x768: Baum UND Events-Liste ganz im Bild
//   D) Tipp auf einen Titel im Baum -> seine Karte im Bild + markiert
//   E) Fenster: Titel aendern + speichern -> snap().marktMap neu mit Stempel; Loeschen -> Marker + Papierkorb
//   F) Farben: Driving = --bias-bull, Worries = --cndl-dn (negative Kerze)
//   G) window-Bruecke: jeder onclick-Handler existiert
// --gegenprobe: Loesch-Marker wirkungslos (Route) -> A und B rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe');
const URL = process.env.CHECK_URL || ('http://127.0.0.1:' + PORT + '/index.html');
(async () => {
  const F = []; const ok = m => console.log('  ✓ ' + m), rot = m => { console.log('  ✗ ' + m); F.push(m); };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/js\/notizgrafik\.js(\?|$)/, async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('if (x.del) return { id: x.id, del: zeit(x.del) || 1, t: zeit(x.t) };', 'if (x.del) return null;') }); });
  const p = await ctx.newPage(); const E = []; p.on('pageerror', e => E.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { sessionStorage.setItem('fxpro_unlocked', '1'); localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(o => { if (o.id !== 'mMarkt' && o.id !== 'mUnsaved') o.style.display = 'none'; }); });

  // A + B: Daten
  const r = await p.evaluate(async () => {
    const M = await import('/js/notizgrafik.js'); const o = {};
    const v1 = M.mmVereinen({ a: { id: 'a', k: 'wor', ti: 'A', o: 1, t: 100 } }, { a: { id: 'a', del: 200, t: 200 } });
    o.neuerMarker = !!(v1.a && v1.a.del);
    const v2 = M.mmVereinen({ a: { id: 'a', k: 'wor', ti: 'A2', o: 1, t: 300 } }, { a: { id: 'a', del: 200, t: 200 } });
    o.neuereAenderung = !!(v2.a && !v2.a.del && v2.a.ti === 'A2');
    const v3 = M.mmVereinen({ a: { id: 'a', k: 'wor', ti: 'A', o: 1, t: 200 } }, { a: { id: 'a', del: 200, t: 200 } });
    o.gleichAlt = !!(v3.a && v3.a.del);
    const v4 = M.mmVereinen({ a: { id: 'a', k: 'drv', ti: 'A-neu', o: 1, t: 500 }, b: { id: 'b', k: 'wor', ti: 'B', o: 1, t: 100 } },
      { a: { id: 'a', k: 'drv', ti: 'A', o: 1, t: 100 }, b: { id: 'b', k: 'wor', ti: 'B-neu', o: 1, t: 600 } });
    o.zweiGeraete = v4.a.ti === 'A-neu' && v4.b.ti === 'B-neu';
    const vorher = JSON.stringify(M.marktMap);
    M.mmSetzeAlle({ 'mm-cyb': { id: 'mm-cyb', del: 50, t: 50 } });
    o.saatMarker = !!(M.marktMap['mm-cyb'] && M.marktMap['mm-cyb'].del);
    // Abgleich: frisches Geraet (Platzhalter t:0) gegen Cloud mit Marker
    M.mmSetzeAlle({});
    const frisch = JSON.parse(JSON.stringify(M.marktMap));
    M.mmSetzeAlle(M.mmVereinen(frisch, { 'mm-cyb': { id: 'mm-cyb', del: 50, t: 50 } }));
    o.saatAbgleich = !!(M.marktMap['mm-cyb'] && M.marktMap['mm-cyb'].del);
    o.keineDoppelten = Object.values(M.marktMap).filter(x => x.ti === 'Fed rate cuts').length === 1;
    o.saatZahl = Object.values(frisch).filter(x => !x.del).length;
    M.mmSetzeAlle(JSON.parse(vorher));
    return o;
  });
  console.log('A) Abgleich je Punkt');
  r.neuerMarker ? ok('neuerer Loesch-Marker gewinnt') : rot('neuerer Loesch-Marker verliert gegen aelteren Stand');
  r.neuereAenderung ? ok('neuere Aenderung gewinnt gegen aelteren Marker') : rot('neuere Aenderung verliert');
  r.gleichAlt ? ok('gleich alt -> Loeschen gewinnt') : rot('gleich alt -> Geloeschtes kommt zurueck');
  r.zweiGeraete ? ok('zwei Geraete, verschiedene Punkte -> beide bleiben') : rot('Aenderung eines Geraets geht verloren');
  console.log('B) Startinhalt');
  r.saatMarker ? ok('geloeschter Platzhalter bleibt geloescht') : rot('geloeschter Platzhalter kommt zurueck (mmSetzeAlle)');
  r.saatAbgleich ? ok('frisches Geraet uebernimmt den Marker der Cloud') : rot('frisches Geraet bringt geloeschten Platzhalter zurueck');
  r.keineDoppelten ? ok('Platzhalter nicht doppelt') : rot('Platzhalter doppelt');
  r.saatZahl === 14 ? ok('14 Platzhalter (3 Driving, 7 Worries, 4 Events)') : rot('Platzhalter-Zahl ' + r.saatZahl + ' statt 14');

  // C: iPad
  await p.evaluate(() => showTab('notiz')); await p.waitForTimeout(700);
  const c = await p.evaluate(() => { const s = document.querySelector('#ngMap svg'), ev = document.querySelector('.ng-evt'); return { svg: s ? Math.round(s.getBoundingClientRect().bottom) : -1, ev: ev ? Math.round(ev.getBoundingClientRect().bottom) : -1, vh: innerHeight, scroll: scrollY + (document.querySelector('.main') || {}).scrollTop || 0 }; });
  console.log('C) iPad 1024x768');
  (c.svg > 0 && c.svg <= c.vh) ? ok('Baum ganz im Bild (unten ' + c.svg + ' <= ' + c.vh + ')') : rot('Baum nicht ganz im Bild: unten ' + c.svg + ', Bild ' + c.vh);
  (c.ev > 0 && c.ev <= c.vh) ? ok('Upcoming events ganz im Bild (unten ' + c.ev + ')') : rot('Upcoming events nicht ganz im Bild: unten ' + c.ev);

  // F: Farben
  const f = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement), norm = v => { const d = document.createElement('div'); d.style.color = v; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
    const fill = k => { const g = [...document.querySelectorAll('#ngMap .ng-leaf')].find(x => x.dataset.id === (k === 'drv' ? 'mm-fed' : 'mm-inf')) || null; const rc = g && g.querySelector('rect'); return rc ? getComputedStyle(rc).fill : ''; };
    return { drv: fill('drv'), wor: fill('wor'), bull: norm(cs.getPropertyValue('--bias-bull').trim()), dn: norm(cs.getPropertyValue('--cndl-dn').trim()) }; });
  console.log('F) Farben');
  (f.drv && f.drv === f.bull) ? ok('Driving = --bias-bull') : rot('Driving-Farbe ' + f.drv + ' statt ' + f.bull);
  (f.wor && f.wor === f.dn) ? ok('Worries = --cndl-dn') : rot('Worries-Farbe ' + f.wor + ' statt ' + f.dn);

  // D: Tipp -> Karte
  await p.evaluate(() => { const g = [...document.querySelectorAll('#ngMap .ng-leaf')].find(x => x.dataset.id === 'mm-oil'); g && g.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await p.waitForTimeout(1200);
  const d = await p.evaluate(() => { const k = document.getElementById('ngc-mm-oil'); if (!k) return null; const r = k.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, hl: k.classList.contains('ng-hl') }; });
  console.log('D) Tipp auf Titel');
  (d && d.top >= 0 && d.bottom <= d.vh) ? ok('Karte im Bild (' + d.top + '-' + d.bottom + ')') : rot('Karte nicht im Bild: ' + JSON.stringify(d));
  (d && d.hl) ? ok('Karte markiert') : rot('Karte nicht markiert');

  // E: Fenster
  console.log('E) Bearbeiten');
  await p.evaluate(() => mmBearbeiten('mm-tar')); await p.waitForTimeout(200);
  await p.fill('#mmTi', 'Tariffs W'); await p.click('#mMarkt .m-btns .btn.g'); await p.waitForTimeout(300);
  const e1 = await p.evaluate(() => { const x = (JSON.parse(snap()).marktMap || {})['mm-tar']; return { ti: x && x.ti, t: x && x.t, zu: getComputedStyle(document.getElementById('mMarkt')).display === 'none' || !document.getElementById('mMarkt').classList.contains('open') }; });
  (e1.ti === 'Tariffs W' && e1.t > 0) ? ok('gespeichert mit Stempel') : rot('Speichern: ' + JSON.stringify(e1));
  await p.evaluate(() => mmBearbeiten('mm-pol')); await p.waitForTimeout(200); await p.click('#mmDel'); await p.waitForTimeout(300);
  const e2 = await p.evaluate(() => { const s = JSON.parse(snap()), x = (s.marktMap || {})['mm-pol']; return { marker: !!(x && x.del && x.t > 0), karte: !!document.getElementById('ngc-mm-pol'), trash: ((s.research || {}).trash || []).some(t => t.kind === 'mmap' && t.data && t.data.e && t.data.e.id === 'mm-pol') }; });
  e2.marker ? ok('Loeschen setzt Marker mit Stempel') : rot('Loeschen ohne Marker');
  !e2.karte ? ok('Karte weg') : rot('Karte nach Loeschen noch da');
  e2.trash ? ok('im Papierkorb') : rot('nicht im Papierkorb');

  // G: Bruecke
  const g = await p.evaluate(() => { const n = new Set(); document.querySelectorAll('.ng-karte [onclick], #mMarkt [onclick], #mMarkt [onchange], #mMarkt [oninput], .ng-karte [onchange]').forEach(el => ['onclick', 'onchange', 'oninput'].forEach(a => { const v = el.getAttribute(a); if (v) (v.match(/\b([A-Za-z_$][\w$]*)\s*\(/g) || []).forEach(m => n.add(m.replace(/\s*\($/, ''))); })); const fehlt = [...n].filter(x => !['if', 'return', 'function', 'event', 'stopPropagation', 'preventDefault'].includes(x) && typeof window[x] !== 'function' && !/^(this|parseInt|Number|String)$/.test(x)); return { n: n.size, fehlt }; });
  console.log('G) window-Bruecke');
  g.fehlt.length ? rot('Handler ohne Funktion: ' + g.fehlt.join(', ')) : ok(g.n + ' Handler, alle vorhanden');

  E.length ? rot('JS-Fehler: ' + E.slice(0, 3).join(' | ')) : ok('keine JS-Fehler');
  await b.close();
  console.log(F.length ? '\n✗ marktmap: ' + F.length + ' Fehler' : '\n✓ marktmap: alles gruen');
  process.exit(F.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
