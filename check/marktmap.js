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
//   F) Farben (881): Driving = --bias-bull, Worries = --bias-bear, Wurzel neutral (--bias-neu), Kartentitel in Astfarbe
//   H) 881: keine Platz-Zahlen hinter den Balken; Events-Kasten unten = Baum unten; Logo nur bei freier Flaeche
//   J) 882: Pillen-Innenabstand links = rechts = 12 px (gemessene Textbreite statt Schaetzung, Nutzer: "komische
//      Einrueckungen"); Event mit Datum zeigt Countdown (.ir-next, <= 7 Tage .soon); "From calendar": USD vorgewaehlt,
//      nur die 8 Waehrungen, Tipp uebernimmt Titel/Datum/Waehrung; Speichern + Neu halten die Scroll-Lage
//   I) 881: alte Themenkarte -> "Move to Worries" legt einen Punkt an, Thema in den Papierkorb, keine Leiste/New topic
//   G) window-Bruecke: jeder onclick-Handler existiert
// --gegenprobe: Loesch-Marker wirkungslos (Route) -> A und B rot.
// --gegenprobe-zahl: Platz-Zahl hinter dem Balken zurueck (Route) -> H rot.
// --gegenprobe-pille: geschaetzte Pillenbreite (alte Formel) -> J rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe'), GPZ = process.argv.includes('--gegenprobe-zahl'), GPP = process.argv.includes('--gegenprobe-pille'), GPL = process.argv.includes('--gegenprobe-logo');
const URL = process.env.CHECK_URL || ('http://127.0.0.1:' + PORT + '/index.html');
(async () => {
  const F = []; const ok = m => console.log('  ✓ ' + m), rot = m => { console.log('  ✗ ' + m); F.push(m); };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block' });
  if (GP) await ctx.route(/\/js\/notizgrafik\.js(\?|$)/, async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('if (x.del) return { id: x.id, del: zeit(x.del) || 1, t: zeit(x.t) };', 'if (x.del) return null;') }); });
  if (GPZ) await ctx.route(/\/js\/notizgrafik\.js(\?|$)/, async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('style="fill:${FILL[k]}"/>`;', 'style="fill:${FILL[k]}"/><text x="${barX + barMax + 4}" y="${y + 4}" font-size="11">${j + 1}</text>`;') }); });
  if (GPP) await ctx.route(/\/js\/notizgrafik\.js(\?|$)/, async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('const tw = (t, fs = 12, fw = 600) => Math.ceil(textB(t, fs, fw)) + 24;', 'const tw = (t, fs = 12) => t.length * fs * 0.56 + 22;') }); });
  if (GPL) await ctx.route(/\/js\/main\.js(\?|$)/, async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(",.ng-evt,.pk-leer-tag'", "'") }); });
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
    const root = [...document.querySelectorAll('#ngMap svg rect')].find(r => (r.getAttribute('style') || '').includes('--ng-root'));
    const titel = k => { const b = document.querySelector('#ngc-' + (k === 'drv' ? 'mm-fed' : 'mm-inf') + ' .ng-nc-t b'); return b ? getComputedStyle(b).color : ''; };
    return { drv: fill('drv'), wor: fill('wor'), root: root ? getComputedStyle(root).fill : '', tDrv: titel('drv'), tWor: titel('wor'), bull: norm(cs.getPropertyValue('--bias-bull').trim()), bear: norm(cs.getPropertyValue('--bias-bear').trim()), neu: norm(cs.getPropertyValue('--bias-neu').trim()) }; });
  console.log('F) Farben');
  (f.drv && f.drv === f.bull) ? ok('Driving = --bias-bull') : rot('Driving-Farbe ' + f.drv + ' statt ' + f.bull);
  (f.wor && f.wor === f.bear) ? ok('Worries = --bias-bear') : rot('Worries-Farbe ' + f.wor + ' statt ' + f.bear);
  (!f.root || f.root === f.neu) ? ok('Wurzel neutral' + (f.root ? '' : ' (bei 1024 ohne Wurzel)')) : rot('Wurzel-Farbe ' + f.root + ' statt ' + f.neu);
  (f.tDrv === f.bull && f.tWor === f.bear) ? ok('Kartentitel in Astfarbe') : rot('Kartentitel ' + f.tDrv + ' / ' + f.tWor);

  // H: keine Zahlen hinter den Balken, Kasten gleich hoch, Logo
  const h = await p.evaluate(() => { const s = document.querySelector('#ngMap svg').getBoundingClientRect(), ev = document.querySelector('.ng-evt').getBoundingClientRect();
    const z = [...document.querySelectorAll('#ngMap svg text')].filter(t => /^\d+$/.test(t.textContent.trim())).length;
    return { z, sB: Math.round(s.bottom), eB: Math.round(ev.bottom), eT: Math.round(ev.top), sT: Math.round(s.top) }; });
  // 883: Logo = Standard-Platzhalter (.lg-frei via lgKarte) unten mittig wie jede Karte (Nutzer 2026-12-11) -
  // mit nur einem Event (freie Flaeche) messen; die uebrigen Zeilen werden dafuer aus dem DOM genommen.
  await p.evaluate(() => document.querySelectorAll('.ng-evt-l > *').forEach((x, i) => { if (i) x.remove(); })); await p.waitForTimeout(400);
  const lgm = await p.evaluate(() => { const box = document.querySelector('.ng-evt'), lg = box.querySelector(':scope > .lg-frei'), alt = box.querySelector('.ng-evt-logo');
    const br = box.getBoundingClientRect(), cs = getComputedStyle(box), innen = br.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom), li = box.querySelector('.ng-evt-l').getBoundingClientRect();
    if (!lg || getComputedStyle(lg).display === 'none') return { da: false, alt: !!alt, frei: Math.round(innen - li.bottom) };
    const r = lg.getBoundingClientRect(); return { da: true, alt: !!alt, frei: Math.round(innen - li.bottom), luft: Math.round(innen - r.bottom), ueber: Math.round(r.top - li.bottom), mitte: Math.round((r.left + r.right) / 2 - (br.left + br.right) / 2), w: Math.round(r.width) }; });
  h.lg = lgm.da && !lgm.alt && lgm.luft <= 40 && lgm.luft >= 0 && lgm.ueber >= 0 && Math.abs(lgm.mitte) <= 2;
  console.log('H) Ranking-Zahlen, Events-Kasten, Logo');
  h.z === 0 ? ok('keine Zahlen im Baum') : rot(h.z + ' Zahlen im Baum (Platz-Zahlen sollen weg)');
  (Math.abs(h.eB - h.sB) <= 2 && Math.abs(h.eT - h.sT) <= 2) ? ok('Events-Kasten so hoch wie der Baum (' + h.eT + '-' + h.eB + ')') : rot('Events-Kasten ' + h.eT + '-' + h.eB + ', Baum ' + h.sT + '-' + h.sB);
  h.lg ? ok('Logo unten mittig wie jede Karte (' + lgm.w + ' px, ' + lgm.luft + ' px ueber dem Rand, ' + lgm.frei + ' px frei)') : rot('Logo nicht als Standard-Platzhalter unten mittig: ' + JSON.stringify(lgm));
  await p.evaluate(() => showTab('dash')); await p.waitForTimeout(300); await p.evaluate(() => showTab('notiz')); await p.waitForTimeout(700);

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

  // J: 882
  console.log('J) Pillen, Countdown, Kalender, Scroll');
  const j1 = await p.evaluate(async () => { const M = await import('/js/notizgrafik.js'), t = Date.now();
    M.marktMap['mm-def'] = Object.assign({}, M.marktMap['mm-def'], { ti: 'Yields pricing in a recession', t });
    M.marktMap['mm-ev1'] = Object.assign({}, M.marktMap['mm-ev1'], { d: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), t });
    showTab('dash'); showTab('notiz'); await new Promise(r => setTimeout(r, 500));
    const pad = [...document.querySelectorAll('#ngMap .ng-leaf')].map(g => { const a = g.querySelector('rect').getBBox(), x = g.querySelector('text').getBBox(); return [x.x - a.x, a.x + a.width - x.x - x.width]; });
    const ev = [...document.querySelectorAll('.ng-ev')].find(x => x.textContent.includes('FOMC')), cd = ev && ev.querySelector('.ng-ev-cd');
    return { pad: pad.filter(([l, r]) => Math.abs(l - 12) > 1.5 || Math.abs(r - 12) > 1.5).map(x => x.map(Math.round).join('/')), cd: cd ? cd.textContent + (cd.classList.contains('soon') ? ' soon' : '') : '' }; });
  j1.pad.length ? rot('Pillen ungleich eingerueckt: ' + j1.pad.join(' ')) : ok('alle Pillen 12 px links/rechts');
  j1.cd === '3d soon' ? ok('Countdown 3d (hervorgehoben)') : rot('Countdown "' + j1.cd + '" statt "3d soon"');
  await p.evaluate(() => mmNeu('evt')); await p.waitForTimeout(200); await p.click('.mm-kal-btn'); await p.waitForTimeout(300);
  const j2 = await p.evaluate(() => ({ on: (document.querySelector('.mm-kal-seg .on') || {}).textContent, ccy: [...document.querySelectorAll('.mm-kal-seg button')].map(b => b.textContent).join(','), n: document.querySelectorAll('.mm-kal-z').length }));
  j2.on === 'USD' ? ok('Kalender: USD vorgewaehlt') : rot('Kalender: vorgewaehlt ' + j2.on);
  j2.ccy === 'USD,EUR,GBP,JPY,CHF,CAD,AUD,NZD' ? ok('nur die 8 Waehrungen') : rot('Auswahl: ' + j2.ccy);
  if (j2.n) {
    await p.evaluate(() => mmKalCcy('EUR')); await p.waitForTimeout(150);
    const name = await p.evaluate(() => { const z = document.querySelector('.mm-kal-z'); return z ? z.querySelector('.gp-kn').firstChild.textContent : ''; });
    await p.click('.mm-kal-z'); await p.waitForTimeout(150);
    const j3 = await p.evaluate(() => ({ ti: document.getElementById('mmTi').value, d: document.getElementById('mmD').value, a: document.querySelector('.mm-as-chips').textContent }));
    (name && j3.ti === name && /^\d{4}-\d\d-\d\d$/.test(j3.d) && j3.a.includes('EUR')) ? ok('Termin uebernommen (' + name + ', ' + j3.d + ', EUR)') : rot('Uebernahme: ' + JSON.stringify(j3) + ' / ' + name);
  } else console.log('  · Kalender ohne USD-Termine (Testdaten) - Uebernahme nicht geprueft');
  await p.evaluate(() => closeM('mMarkt'));
  await p.evaluate(() => document.getElementById('ngc-mm-cyb').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  const st = () => p.evaluate(() => { const k = document.getElementById('ngc-mm-cyb'); let q = k.parentElement; while (q && q !== document.body) { const o = getComputedStyle(q).overflowY; if ((o === 'auto' || o === 'scroll') && q.scrollHeight > q.clientHeight + 1) return q.scrollTop; q = q.parentElement; } return scrollY; });
  const s0 = await st();
  await p.evaluate(() => mmBearbeiten('mm-lab')); await p.waitForTimeout(200); await p.fill('#mmTi', 'Labour market cooling'); await p.click('#mMarkt .m-btns .btn.g'); await p.waitForTimeout(400);
  const s1 = await st();
  await p.evaluate(() => mmNeu('wor')); await p.waitForTimeout(200); await p.fill('#mmTi', 'Scroll test'); await p.click('#mMarkt .m-btns .btn.g'); await p.waitForTimeout(400);
  const s2 = await st();
  (s0 > 50 && Math.abs(s1 - s0) <= 2 && Math.abs(s2 - s0) <= 2) ? ok('Scroll-Lage bleibt (' + s0 + ' / ' + s1 + ' / ' + s2 + ')') : rot('Scroll springt: ' + s0 + ' -> ' + s1 + ' -> ' + s2);

  // I: alte Themenkarte uebernehmen
  console.log('I) Alte Themenkarten');
  const i0 = await p.evaluate(async () => { const T = await import('/js/themen.js'), t = Date.now();
    Object.assign(T.themen, { xa: { id: 'xa', par: null, ti: 'Fed old', tx: 'Old text', b: 'bear', a: ['USD'], c: t, t }, xb: { id: 'xb', par: 'xa', ti: 'Inflation hot', b: 'bear', a: ['EUR'], c: t + 1, t: t + 1 } });
    showTab('dash'); showTab('notiz'); await new Promise(r => setTimeout(r, 400));
    return { karten: document.querySelectorAll('.th-alt .th-karte').length, leiste: !!document.querySelector('.th-leiste,.th-suche,.th-karte-neu') }; });
  i0.karten === 1 ? ok('alte Karte steht unten') : rot('alte Karten: ' + i0.karten);
  !i0.leiste ? ok('keine Leiste / kein New topic') : rot('Leiste oder New topic noch da');
  await p.click('.th-alt .th-mv-b:nth-of-type(2)'); await p.waitForTimeout(500);
  const i1 = await p.evaluate(() => { const s = JSON.parse(snap()), p = Object.values(s.marktMap).find(x => x.ti === 'Fed old' && !x.del);
    return { p: p ? { k: p.k, l: p.l, a: p.a } : null, weg: !!(s.themen.xa && s.themen.xa.del && s.themen.xb && s.themen.xb.del), trash: ((s.research || {}).trash || []).some(t => t.kind === 'thema' && t.data && t.data.wurzel === 'Fed old'), alt: !!document.querySelector('.th-alt') }; });
  (i1.p && i1.p.k === 'wor' && JSON.stringify(i1.p.l) === JSON.stringify(['Old text', 'Inflation hot']) && JSON.stringify(i1.p.a) === JSON.stringify(['USD', 'EUR'])) ? ok('Punkt in Worries (Text + Unterthema als Stichpunkte, Assets)') : rot('Uebernahme: ' + JSON.stringify(i1.p));
  i1.weg && i1.trash ? ok('Thema weg + im Papierkorb') : rot('Thema nicht sauber entfernt: ' + JSON.stringify(i1));
  !i1.alt ? ok('nichts mehr uebrig -> Bereich weg') : rot('Bereich Older notes bleibt leer stehen');

  // G: Bruecke
  const g = await p.evaluate(() => { const n = new Set(); document.querySelectorAll('.ng-karte [onclick], #mMarkt [onclick], #mMarkt [onchange], #mMarkt [oninput], .ng-karte [onchange], .th-alt [onclick]').forEach(el => ['onclick', 'onchange', 'oninput'].forEach(a => { const v = el.getAttribute(a); if (v) (v.match(/\b([A-Za-z_$][\w$]*)\s*\(/g) || []).forEach(m => n.add(m.replace(/\s*\($/, ''))); })); const fehlt = [...n].filter(x => !['if', 'return', 'function', 'event', 'stopPropagation', 'preventDefault'].includes(x) && typeof window[x] !== 'function' && !/^(this|parseInt|Number|String)$/.test(x)); return { n: n.size, fehlt }; });
  console.log('G) window-Bruecke');
  g.fehlt.length ? rot('Handler ohne Funktion: ' + g.fehlt.join(', ')) : ok(g.n + ' Handler, alle vorhanden');

  E.length ? rot('JS-Fehler: ' + E.slice(0, 3).join(' | ')) : ok('keine JS-Fehler');
  await b.close();
  console.log(F.length ? '\n✗ marktmap: ' + F.length + ' Fehler' : '\n✓ marktmap: alles gruen');
  process.exit(F.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
