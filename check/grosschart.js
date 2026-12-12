// ── GROSSER PREISCHART (Nutzer 2026-11-27, VERSION-CHECK-825) ────────────────────
//  A) Price-Karte: "Open chart" unten rechts, KEIN "+ Mark", KEINE Marker (pk-nt) mehr in der Karte
//  B) Fenster oeffnet, Canvas in Fenstergroesse gezeichnet, Legende mit O/H/L/C
//  C) Rad zoomt (Spanne kleiner), Ziehen verschiebt (i0 aendert sich), Preisachse ziehen streckt, Doppeltipp zurueck
//  D) Marker: vorhandene Notiz mit pm erscheint als Kasten; "+ Mark" -> Kerze -> Ort -> Fenster -> Notiz mit
//     pm {a,d,bd,bp}, Kasten sichtbar; Kasten ziehen speichert neue Lage (bd/bp), pm.d bleibt
//  E) Tastatur: Pfeil links bewegt das Fadenkreuz eine Kerze
//  F) (828) Kein Hover-Kreuz; langes Druecken -> Kreuz in der MITTE (nicht unter dem Zeiger); Ziehen bewegt nur das
//     Kreuz, relativ (Chart bleibt stehen); kurzes Tippen -> weg. Kein Log, keine Bedienhinweise, Close im Kopf
//     (keine eigene Zeile), Auto zeigt seinen Zustand (an / nach Strecken aus / Klick wieder an)
//  G) (830) keine Release-Striche an der Unterkante: Streifen direkt ueber der Zeitachse ohne farbige Pixel
// --gegenprobe: Verschieben des Kastens speichert nicht -> D rot. (856: Ersetzung an 848 angepasst - sie griff
//   seit dem Seed-Loeschen ins Leere, die Gegenprobe war rot = Faelschung lief nicht)
// --gegenprobe-f: kurzes Tippen laesst das Kreuz stehen -> F rot.
//  H) (907) Titel mittig in der Kopfzeile (Abweichung <= 2 px), 24 px/800; Spalte Next up links (mit Kreuz: der Tag),
//     keine Releases mehr in der Legende; + Mark -> schwarze Linie, Ziehen bewegt sie RELATIV (springt nicht unter den
//     Finger), Tipp waehlt den Tag; Time span: zwei Tipps -> pm.bis; Compare -> Linie im Chart
// --gegenprobe-h: Marker-Linie folgt dem Finger -> H rot.
// --gegenprobe-g: Release-Striche wieder gezeichnet -> G rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const GPH = process.argv.includes('--gegenprobe-h'), GP = process.argv.includes('--gegenprobe'), GPF = process.argv.includes('--gegenprobe-f'), GPG = process.argv.includes('--gegenprobe-g');
(async () => {
  const F = [], b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1194, height: 834 }, serviceWorkers: 'block' });
  if (GPH) await ctx.route(/\/js\/grosschart\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'grosschart.js'), 'utf8').replace('S.mark.x = kl(G.mx0 + dx, 0, pw());', 'S.mark.x = kl(p.x, 0, pw());') }));
  if (GPG) await ctx.route(/\/js\/grosschart\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'grosschart.js'), 'utf8').replace('    // Fadenkreuz\n', "    for (let i = a; i <= b; i++) { if (!(S.rel[S.kz[i].d] || []).length) continue; ctx.fillStyle = '#1F5FD6'; ctx.fillRect(xOf(i) - 2, PH - 6, 4, 6); }\n    // Fadenkreuz\n") }));
  if (GPF) await ctx.route(/\/js\/grosschart\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'grosschart.js'), 'utf8').replace("!G.neu) kreuzWeg();", "!G.neu) {}") }));
  if (GP) await ctx.route(/\/js\/grosschart\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'grosschart.js'), 'utf8').replace('if (n.seed) delete n.seed; n.pm = pm;', 'if (n.seed) delete n.seed;') }));
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto(URL); await wartenBisDatenDa(p); await p.waitForTimeout(1500);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); });
    const now = new Date().toISOString(), k = tagesKerzen(preisReiheAnzeige('GOLD'), 'GOLD'), d = k[k.length - 15].d;
    research.notes.push({ id: 'gcchk1', fids: [], title: 'Check mark', body: '', tags: ['chart'], pin: false, ts: now, up: now, bias: 'bear', asset: '', pm: { a: 'GOLD', d, bd: d, bo: 0, bp: k[k.length - 15].c } }); save(); gotoSym('GOLD'); });
  await p.waitForTimeout(1200);
  const A = await p.evaluate(() => ({ open: !!document.querySelector('.ab-ptile.pk .gc-open button'), add: !!document.querySelector('.ab-ptile.pk .pk-add-btn'), nt: document.querySelectorAll('.ab-ptile.pk .pk-nt').length }));
  if (!A.open) F.push('A: kein "Open chart" in der Price-Karte'); if (A.add) F.push('A: "+ Mark" steht noch in der Karte'); if (A.nt) F.push(`A: ${A.nt} Marker noch in der Karte`);
  await p.click('.ab-ptile.pk .gc-open button'); await p.waitForTimeout(700);
  const Bz = await p.evaluate(() => { const c = document.getElementById('gcCanvas'), f = document.getElementById('gcFlaeche').getBoundingClientRect(); return { auf: document.getElementById('mPreisGross').style.display !== 'none', w: c.clientWidth, fw: f.width, h: c.clientHeight, leg: document.getElementById('gcLeg').textContent, z: gcZustand() }; });
  if (!Bz.auf) F.push('B: Fenster oeffnet nicht');
  if (Math.abs(Bz.w - Bz.fw) > 2 || Bz.h < 300) F.push(`B: Canvas ${Bz.w}x${Bz.h} statt Flaechenbreite ${Bz.fw}`);
  if (!/O .*H .*L .*C /.test(Bz.leg) && !/Prev/.test(Bz.leg)) F.push(`B: Legende ohne O/H/L/C (${Bz.leg.slice(0, 60)})`);
  const fb = await p.locator('#gcFlaeche').boundingBox(), z0 = Bz.z;
  await p.mouse.move(fb.x + fb.width * 0.6, fb.y + fb.height * 0.5); await p.mouse.wheel(0, -400); await p.waitForTimeout(150);
  const z1 = await p.evaluate(() => gcZustand());
  if (!((z1.i1 - z1.i0) < (z0.i1 - z0.i0) * 0.95)) F.push('C: Rad zoomt nicht');
  await p.mouse.move(fb.x + fb.width * 0.5, fb.y + fb.height * 0.5); await p.mouse.down(); await p.mouse.move(fb.x + fb.width * 0.5 + 150, fb.y + fb.height * 0.5, { steps: 6 }); await p.mouse.up();
  const z2 = await p.evaluate(() => gcZustand());
  if (!(z2.i0 < z1.i0 - 1)) F.push('C: Ziehen verschiebt nicht');
  await p.mouse.move(fb.x + fb.width - 30, fb.y + fb.height * 0.5); await p.mouse.down(); await p.mouse.move(fb.x + fb.width - 30, fb.y + fb.height * 0.5 + 60, { steps: 4 }); await p.mouse.up();
  const z3 = await p.evaluate(() => gcZustand());
  if (!((z3.hi - z3.lo) > (z2.hi - z2.lo) * 1.1)) F.push('C: Preisachse ziehen streckt nicht');
  await p.dblclick('#gcFlaeche', { position: { x: fb.width * 0.4, y: fb.height * 0.5 } }); await p.waitForTimeout(150);
  const z4 = await p.evaluate(() => gcZustand());
  if (Math.abs(z4.i0 - z0.i0) > 0.5) F.push('C: Doppeltipp setzt nicht zurueck');
  // D
  if (!(await p.locator('#mPreisGross .gc-vb[data-vnt="gcchk1"]').count())) F.push('D: vorhandene Notiz mit pm erscheint nicht als Kasten (Band ueber/unter dem Chart)');
  // 856: mit 150 Analyse-Markern kann an einer festen Stelle ein Kasten/Punkt liegen -> Klick traf ihn statt der
  // Flaeche. Deshalb je Klick die naechste freie Stelle (elementFromPoint = Flaeche/Canvas, kein Marker).
  const freiePos = (fx, fy) => p.evaluate(([fx, fy]) => { const f = document.getElementById('gcFlaeche').getBoundingClientRect();
    for (let d = 0; d < 0.3; d += 0.02) for (const [a, b] of [[fx, fy - d], [fx, fy + d], [fx - d, fy], [fx + d, fy]]) {
      const x = f.left + f.width * a, y = f.top + f.height * b, e = document.elementFromPoint(x, y);
      if (e && !e.closest('[data-vnt]') && (e.id === 'gcCanvas' || e.id === 'gcFlaeche' || e.closest('#gcFlaeche') && !e.closest('path,line'))) return { x, y }; }
    return { x: f.left + f.width * fx, y: f.top + f.height * fy }; }, [fx, fy]);
  await p.click('#gcMarkBtn'); { const q = await freiePos(0.7, 0.5); await p.mouse.click(q.x, q.y); } await p.waitForTimeout(300);
  if (!(await p.isVisible('#mGcMark'))) F.push('D: "+ Mark" -> kein Fenster');
  else { await p.fill('#gcMarkTi', 'GC neu'); await p.click('#mGcMark [data-b=bull]'); await p.click('#mGcMark .btn.g'); await p.waitForTimeout(300); }
  const n = await p.evaluate(() => { const x = resNotes().find(q => q.title === 'GC neu'); return x && { pm: x.pm, b: x.bias }; });
  if (!n || n.pm.a !== 'GOLD' || !n.pm.d || !n.pm.bd || n.pm.bp == null || n.b !== 'bull') F.push(`D: neue Marke falsch gespeichert (${JSON.stringify(n)})`);
  if (!(await p.locator('#mPreisGross .gc-vb:has-text("GC neu")').count())) F.push('D: neue Marke nicht im Band');
  // 888: Kaesten liegen ausserhalb der Flaeche, Tipp = Notizfenster (kein Ziehen mehr)
  await p.locator('#mPreisGross .gc-vb[data-vnt="gcchk1"]').click(); await p.waitForTimeout(300);
  if (await p.evaluate(() => document.getElementById('mResNote').style.display) !== 'flex') F.push('D: Tipp auf den Kasten oeffnet die Notiz nicht');
  await p.evaluate(() => closeM('mResNote')); await p.waitForTimeout(150);
  // E
  await p.evaluate(() => { document.getElementById('gcFlaeche').dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })); });
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(100);
  const z5 = await p.evaluate(() => gcZustand());
  if (z5.hov !== z5.n - 3) F.push(`E: Pfeiltaste -> Fadenkreuz bei ${z5.hov}, erwartet ${z5.n - 3}`);
  // F
  await p.keyboard.press('Escape'); await p.waitForTimeout(80);
  if (!(await p.isVisible('#mPreisGross'))) { await p.evaluate(() => gcAuf('GOLD')); await p.waitForTimeout(600); }
  await p.evaluate(() => { const z = gcZustand(); if (z.hov >= 0) document.getElementById('gcFlaeche').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  const Fk = await p.evaluate(() => { const w = document.querySelector('#mPreisGross .gc-win'), hd = w.querySelector('.gc-hd'), zu = w.querySelector('.gc-zu');
    return { log: !!w.querySelector('.gc-k-log') || /\bLog\b/.test(hd.textContent), tipps: !!w.querySelector('.gc-tipps'), zuImKopf: !!(zu && hd.contains(zu)), zeile: !!w.querySelector('.m-btns') }; });
  if (Fk.log) F.push('F: Log-Knopf noch da'); if (Fk.tipps) F.push('F: Bedienhinweise noch da');
  if (!Fk.zuImKopf || Fk.zeile) F.push(`F: Close nicht im Kopf bzw. eigene Zeile (${JSON.stringify(Fk)})`);
  const fb2 = await p.locator('#gcFlaeche').boundingBox();
  // 909: links liegt die Next-up-Box im Chart - Gesten rechts davon
  await p.mouse.move(fb2.x + fb2.width * 0.45, fb2.y + fb2.height * 0.3); await p.waitForTimeout(120);
  if ((await p.evaluate(() => gcZustand())).hov !== -1) F.push('F: Kreuz erscheint schon beim Darueberfahren');
  await p.mouse.down(); await p.waitForTimeout(650);
  const k1 = await p.evaluate(() => { const z = gcZustand(), f = document.getElementById('gcFlaeche'); return { z, mitte: Math.round((f.clientWidth - 72) / 2 / ((f.clientWidth - 72) / (z.i1 - z.i0)) + z.i0 - 0.5) }; });
  if (k1.z.hov < 0) F.push('F: langes Druecken erzeugt kein Kreuz');
  else if (Math.abs(k1.z.hov - k1.mitte) > 1) F.push(`F: Kreuz nicht in der Mitte (Kerze ${k1.z.hov}, Mitte ${k1.mitte})`);
  await p.mouse.move(fb2.x + fb2.width * 0.45 + 120, fb2.y + fb2.height * 0.3, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(100);
  const k2 = await p.evaluate(() => gcZustand());
  if (k1.z.hov >= 0 && !(k2.hov > k1.z.hov)) F.push('F: Ziehen bewegt das Kreuz nicht');
  if (Math.abs(k2.i0 - k1.z.i0) > 0.01) F.push('F: Ziehen mit Kreuz verschiebt den Chart');
  await p.mouse.click(fb2.x + fb2.width * 0.5, fb2.y + fb2.height * 0.6); await p.waitForTimeout(120);
  if ((await p.evaluate(() => gcZustand())).hov !== -1) F.push('F: kurzes Tippen laesst das Kreuz stehen');
  const auto = () => p.evaluate(() => document.querySelector('#mPreisGross .gc-k-auto').classList.contains('on'));
  const a0 = await auto();
  await p.mouse.move(fb2.x + fb2.width - 30, fb2.y + fb2.height * 0.5); await p.mouse.down(); await p.mouse.move(fb2.x + fb2.width - 30, fb2.y + fb2.height * 0.5 + 60, { steps: 4 }); await p.mouse.up();
  const a1 = await auto(); await p.click('#mPreisGross .gc-k-auto'); const a2 = await auto();
  if (!(a0 && !a1 && a2)) F.push(`F: Auto zeigt den Zustand nicht (${a0}/${a1}/${a2})`);
  // G: Streifen 1-5 px ueber der Zeitachse - nur Hintergrund/graue Rasterlinien, nichts Farbiges
  const Gs = await p.evaluate(() => { const c = document.getElementById('gcCanvas'), ctx = c.getContext('2d'), d = window.devicePixelRatio || 1;
    const PH = c.height / d - 30, PW = c.width / d - 72, img = ctx.getImageData(0, Math.round((PH - 5) * d), Math.round(PW * d), Math.round(4 * d)).data; let n = 0;
    for (let i = 0; i < img.length; i += 4) { const r = img[i], g = img[i + 1], b = img[i + 2]; if (Math.max(r, g, b) - Math.min(r, g, b) > 60) n++; } return n; });
  if (Gs > 20) F.push(`G: ${Gs} farbige Pixel an der Unterkante (Release-Striche?)`);
  // H
  await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => { if (o.style.display !== 'none' && o.id !== 'mPreisGross') closeM(o.id); }); if (document.getElementById('mPreisGross').style.display === 'none') gcAuf('GOLD'); });
  await p.waitForTimeout(700);
  const Hk = await p.evaluate(() => { const h = document.getElementById('gcTitel'), z = document.querySelector('#mPreisGross .gc-zu'), r = h.getBoundingClientRect(), q = z.getBoundingClientRect(), cs = getComputedStyle(h);
    const sp = document.querySelector('#mPreisGross .gc-spalte');
    return { d: Math.abs((r.top + r.height / 2) - (q.top + q.height / 2)), fs: cs.fontSize, fw: cs.fontWeight, sp: sp && sp.offsetWidth > 100 ? (sp.querySelector('.pk-col-t') || {}).textContent : null, rel: !!document.querySelector('#gcLeg .gc-l-rel') && !gcZustand().vgl.length }; });
  if (Hk.d > 2 || Hk.fs !== '24px' || +Hk.fw < 800) F.push(`H: Titel nicht mittig/24px/800 (${JSON.stringify(Hk)})`);
  if (Hk.sp !== 'Next up') F.push(`H: Spalte Next up fehlt (${Hk.sp})`);
  if (Hk.rel) F.push('H: Releases stehen noch in der Legende');
  const fb3 = await p.locator('#gcFlaeche').boundingBox();
  await p.click('#gcMarkBtn'); await p.waitForTimeout(150);
  const m0 = await p.evaluate(() => gcZustand().markIdx);
  // Start an der letzten Kerze; 60 px nach links ziehen, mit dem Finger weit links im Chart (Linie darf NICHT dorthin springen)
  await p.mouse.move(fb3.x + fb3.width * 0.4, fb3.y + fb3.height * 0.5); await p.mouse.down(); await p.mouse.move(fb3.x + fb3.width * 0.4 - 60, fb3.y + fb3.height * 0.5, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(100);
  const m1 = await p.evaluate(() => gcZustand().markIdx);
  if (m0 == null) F.push('H: + Mark zeigt keine Linie');
  else if (!(m1 < m0)) F.push(`H: Ziehen nach links bewegt die Linie nicht (${m0} -> ${m1})`);
  else if (m0 - m1 > 15) F.push(`H: Linie springt unter den Finger statt relativ (${m0} -> ${m1})`);
  await p.click('#mPreisGross .gc-k-span'); await p.mouse.click(fb3.x + fb3.width * 0.5, fb3.y + fb3.height * 0.5); await p.waitForTimeout(80);
  await p.mouse.move(fb3.x + fb3.width * 0.5, fb3.y + fb3.height * 0.5); await p.mouse.down(); await p.mouse.move(fb3.x + fb3.width * 0.5 - 80, fb3.y + fb3.height * 0.5, { steps: 5 }); await p.mouse.up();
  await p.mouse.click(fb3.x + fb3.width * 0.5, fb3.y + fb3.height * 0.5); await p.waitForTimeout(300);
  if (!(await p.isVisible('#mGcMark'))) F.push('H: Time span -> kein Fenster nach dem zweiten Tipp');
  else { await p.fill('#gcMarkTi', 'GC span'); await p.click('#mGcMark .btn.g'); await p.waitForTimeout(300);
    const sp = await p.evaluate(() => { const x = resNotes().find(q => q.title === 'GC span'); return x && x.pm; });
    if (!sp || !sp.bis || !(sp.bis > sp.d)) F.push(`H: Zeitspanne ohne pm.bis (${JSON.stringify(sp)})`); }
  err.forEach(x => F.push('JS-Fehler: ' + x));
  await b.close();
  if (GPH) { const ok = F.some(f => /^H: Linie springt/.test(f)); console.log(ok ? 'grosschart --gegenprobe-h: ok (Linie unter dem Finger -> rot)' : 'grosschart --gegenprobe-h: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (GPG) { const ok = F.some(f => /^G: /.test(f)); console.log(ok ? 'grosschart --gegenprobe-g: ok (Striche -> rot)' : 'grosschart --gegenprobe-g: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (GPF) { const ok = F.some(f => /^F: kurzes Tippen/.test(f)); console.log(ok ? 'grosschart --gegenprobe-f: ok (Kreuz bleibt nach Tipp -> rot)' : 'grosschart --gegenprobe-f: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (GP) { const ok = F.some(f => /^D: Kasten ziehen/.test(f)); console.log(ok ? 'grosschart --gegenprobe: ok (Verschieben ohne Speichern rot)' : 'grosschart --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log(`grosschart: ${F.length} Befund(e)\n  ` + F.join('\n  ')); process.exit(1); }
  console.log('grosschart: ok (Karte: Open chart, keine Marker/+ Mark; Fenster: Canvas, Legende, Zoom, Verschieben, Achse strecken, Doppeltipp; Marker in Baendern anzeigen/setzen, Tipp = Notiz; Pfeiltasten; Kreuz nur per langem Druck in der Mitte, relativ, Tipp weg; kein Log/keine Hinweise, Close im Kopf, Auto mit Zustand; keine Release-Striche; Titel mittig, Next up, Marker-Linie relativ, Zeitspanne)');
})().catch(e => { console.log('grosschart: ABBRUCH ' + e.message); process.exit(1); });
