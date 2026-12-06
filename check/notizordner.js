// ── NOTES DER ASSET-SEITE: DREI KARTEN + ZENTRALBANK (seit 2026-12-06, VERSION-CHECK-861) ─────────────
// Vorher (813-859): Ordner mit Mindmap. Nutzer 2026-12-06: Fenster der Notes-Karte = die drei festen Karten
// Inflation / Labour market / Economic growth (Kartendesign der Seite Notes) + darunter die Zentralbank-Karte
// ueber die volle Breite, dieselben Daten wie auf der Asset-Seite; "Old in den Papierkorb"; Pinned notes:
// beim Antippen Loeschen oder "Move to card".
//  K) Fenster: drei Karten in einer Reihe (gleiche Oberkante + Hoehe, "+ Point" auf gleicher Hoehe), Titel in
//     dieser Reihenfolge; Zentralbank-Karte darunter so breit wie die drei Karten; keine doppelte id im DOM
//  A) Punkt + Unterpunkt auf der Karte Inflation: Save schliesst, Unterpunkt eingerueckt unter dem Punkt,
//     gespeichert im Waehrungsordner fx-USD unter dem Ast b-infl
//  F) Gold (Inflation invers): ein bullisher USD-Inflationspunkt ist bei Gold bearish; ein bei Gold angelegter
//     Punkt steht nicht bei USD und nicht bei Silber
//  O) Old -> Papierkorb: Punkte aus fx-USD-old landen als Eintrag im Papierkorb (samt Unterpunkt), der Ordner
//     wird Loesch-Marker; Wiederherstellen legt sie in die Karte Labour market von USD
//  D) Pinned note: Notizfenster zeigt Delete + "Move to card"; einsortiert -> Punkt der Karte, nicht mehr angepinnt
//  Z) Zentralbank im Fenster = dieselben Daten: eine dort angelegte Saeulen-Notiz steht auch auf der Asset-Seite
//  E) Abgleich zweier Geraete (noVereinen): ein geloeschter Punkt kommt NICHT zurueck, neuerer Stand gewinnt
// --gegenprobe: Abgleich ohne Loesch-Marker (alter Punkt gewinnt) -> E rot.
// --gegenprobe-f: Drehung abgeschaltet -> F rot.
// --gegenprobe-alt: Old wird nicht aufgeraeumt -> O rot.
// --gegenprobe-breit: Zentralbank nur in einer Spalte -> K rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const A = process.argv;
const GP = A.includes('--gegenprobe'), GPF = A.includes('--gegenprobe-f'), GPA = A.includes('--gegenprobe-alt'), GPB = A.includes('--gegenprobe-breit');
(async () => {
  const F = [], b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1194, height: 834 }, serviceWorkers: 'block' });
  let NOJS = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'notizordner.js'), 'utf8');
  const ersetze = (a, c) => { if (!NOJS.includes(a)) { console.log('Gegenprobe: Stelle nicht gefunden: ' + a.slice(0, 60)); process.exit(2); } NOJS = NOJS.replace(a, c); };
  if (GP) ersetze('r.p[pid] = !px ? py : !py ? px : ((py.t || 0) >= (px.t || 0) ? py : px);', 'r.p[pid] = (px && !px.del) ? px : (py && !py.del) ? py : (px || py);');
  if (GPF) ersetze("return regelVon(a, asset) === 'inverse' ? (p.b === 'bull' ? 'bear' : p.b === 'bear' ? 'bull' : 'neu') : p.b;", 'return p.b;');
  if (GPA) ersetze('if (!o || o.del || !o.alt) return;', 'return;');
  if (GP || GPF || GPA) await ctx.route(/\/js\/notizordner\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript', body: NOJS }));
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  if (GPB) await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.no-zb{grid-column:auto!important}'; document.head.appendChild(s); }));
  const weg = () => p.evaluate(() => ['introOv', 'lockScreen'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }));
  await p.goto(URL); await wartenBisDatenDa(p); await p.waitForTimeout(1500); await weg();
  await p.addStyleTag({ content: ':root{--enter-dur:0s}.ov{animation:none!important}' });

  // E (reine Logik ueber die echte Modul-Funktion)
  const E = await p.evaluate(async () => {
    const m = await import('./js/notizordner.js');
    const a = { f1: { id: 'f1', name: 'X', assets: ['USD'], t: 10, p: { p1: { id: 'p1', ti: 'alt', b: 'bull', t: 10 } } } };
    const bb = { f1: { id: 'f1', name: 'X', assets: ['USD'], t: 10, p: { p1: { id: 'p1', del: 20, t: 20 }, p2: { id: 'p2', ti: 'neu', b: 'bear', t: 15 } } } };
    const v = m.noVereinen(a, bb), w = m.noVereinen(bb, a);
    return { p1: !!(v.f1.p.p1 && !v.f1.p.p1.del), p1w: !!(w.f1.p.p1 && !w.f1.p.p1.del), p2: !!v.f1.p.p2 };
  });
  if (E.p1 || E.p1w) F.push('E: geloeschter Punkt kommt beim Abgleich zurueck');
  if (!E.p2) F.push('E: neuer Punkt des anderen Geraets fehlt nach dem Abgleich');

  // K
  await p.evaluate(() => { gotoSym('USD'); ordnerAuf('USD'); }); await p.waitForTimeout(500);
  const K = await p.evaluate(() => {
    const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, h: r.height }; };
    const k = [...document.querySelectorAll('#noBody .no-k[data-ast]')], zb = document.querySelector('#noBody .zb-card');
    return { titel: k.map(x => x.querySelector('.ab-tile-t').textContent.trim()), box: k.map(R), plus: k.map(x => { const r = x.querySelector('.th-k-add').getBoundingClientRect(); return r.top + r.height / 2; }),
      zb: zb ? R(zb) : null, zbIds: document.querySelectorAll('[id="zbKarte"]').length, zbFenster: zb ? zb.id : null, kartenZeilen: [...document.querySelectorAll('.no-karte .no-kz-n')].map(e => e.firstChild.textContent.trim()) };
  });
  if (K.titel.join('|') !== 'Inflation|Labour market|Economic growth') F.push(`K: Karten falsch (${K.titel.join(', ')})`);
  if (K.kartenZeilen.join('|') !== 'Inflation|Labour market|Economic growth') F.push(`K: Notes-Karte der Asset-Seite zeigt nicht die drei Karten (${K.kartenZeilen.join(', ')})`);
  if (K.box.length === 3) {
    if (Math.max(...K.box.map(x => x.t)) - Math.min(...K.box.map(x => x.t)) > 1 || Math.max(...K.box.map(x => x.h)) - Math.min(...K.box.map(x => x.h)) > 1) F.push('K: die drei Karten stehen nicht gleich hoch in einer Reihe');
    if (Math.max(...K.plus) - Math.min(...K.plus) > 1) F.push(`K: "+ Point" nicht auf gleicher Hoehe (${K.plus.map(Math.round).join('/')})`);
    if (!K.zb) F.push('K: keine Zentralbank-Karte im Fenster');
    else {
      if (Math.abs(K.zb.l - K.box[0].l) > 2 || Math.abs(K.zb.r - K.box[2].r) > 2) F.push(`K: Zentralbank nicht ueber die volle Breite (${Math.round(K.zb.l)}-${Math.round(K.zb.r)} statt ${Math.round(K.box[0].l)}-${Math.round(K.box[2].r)})`);
      if (K.zb.t < Math.max(...K.box.map(x => x.t + x.h))) F.push('K: Zentralbank steht nicht unter den Karten');
    }
  } else F.push(`K: ${K.box.length} statt 3 Karten`);
  if (K.zbIds !== 1 || K.zbFenster === 'zbKarte') F.push(`K: Zentralbank-Id doppelt (${K.zbIds}x zbKarte, Fenster ${K.zbFenster})`);

  // A
  await p.click('.no-k[data-ast="b-infl"] .th-k-add'); await p.fill('#noPtTi', 'A core cpi'); await p.click('#noPtBias [data-v=bull]'); await p.click('#mNoPunkt .btn.g'); await p.waitForTimeout(300);
  const zu = await p.evaluate(() => document.getElementById('mNoPunkt').style.display === 'none');
  if (!zu) F.push('A: Save schliesst das Punkt-Fenster nicht');
  await p.click('.no-k[data-ast="b-infl"] .th-k-add'); await p.fill('#noPtTi', 'A sub'); await p.click('#noPtArtAst');
  await p.evaluate(() => { const s = document.getElementById('noPtPar'); const o = [...s.options].find(x => x.textContent.includes('A core cpi')); if (o) s.value = o.value; });
  await p.click('#mNoPunkt .btn.g'); await p.waitForTimeout(300);
  const Ar = await p.evaluate(() => {
    const z = [...document.querySelectorAll('#noBody .no-k[data-ast="b-infl"] .no-z')], i = z.findIndex(e => /A core cpi/.test(e.textContent)), j = z.findIndex(e => /A sub/.test(e.textContent));
    const n = JSON.parse(snap()).notizOrdner['fx-USD'], p1 = n && Object.values(n.p).find(x => x.ti === 'A core cpi'), p2 = n && Object.values(n.p).find(x => x.ti === 'A sub');
    return { i, j, ein: j >= 0 && i >= 0 ? z[j].getBoundingClientRect().left - z[i].getBoundingClientRect().left : null, par1: p1 && p1.par, sub: !!(p1 && p2 && p2.par === p1.id) };
  });
  if (Ar.i < 0 || Ar.j !== Ar.i + 1 || !(Ar.ein > 8)) F.push(`A: Unterpunkt steht nicht eingerueckt unter dem Punkt (${JSON.stringify(Ar)})`);
  if (Ar.par1 !== 'b-infl' || !Ar.sub) F.push(`A: falsch gespeichert (${JSON.stringify(Ar)})`);

  // F
  const farbe = a => p.evaluate(a => { closeM('mNotesOrdner'); gotoSym(a); ordnerAuf(a); const n = [...document.querySelectorAll('#noBody .no-z')].find(e => /A core cpi/.test(e.textContent)); return n ? getComputedStyle(n).getPropertyValue('--c').trim().toUpperCase() : null; }, a);
  const fg = await farbe('GOLD');
  if (fg !== '#DC2430') F.push(`F: USD-Inflation bullish wird bei Gold nicht bearish (Farbe ${fg})`);
  await p.waitForTimeout(300);
  await p.click('.no-k[data-ast="b-lab"] .th-k-add'); await p.fill('#noPtTi', 'F gold only'); await p.click('#mNoPunkt .btn.g'); await p.waitForTimeout(300);
  const sicht = a => p.evaluate(a => { closeM('mNotesOrdner'); gotoSym(a); ordnerAuf(a); return [...document.querySelectorAll('#noBody .no-z b')].map(e => e.textContent); }, a);
  if ((await sicht('USD')).includes('F gold only')) F.push('F: Gold-eigener Punkt steht bei USD');
  if ((await sicht('SILVER')).includes('F gold only')) F.push('F: Gold-eigener Punkt steht bei Silber');
  if (!(await sicht('GOLD')).includes('F gold only')) F.push('F: Gold-eigener Punkt fehlt bei Gold');

  // O
  const O = await p.evaluate(() => {
    closeM('mNotesOrdner'); gotoSym('USD');
    const s = JSON.parse(snap()), ast = () => Object.fromEntries([['b-infl', 'Inflation'], ['b-lab', 'Labour market'], ['b-eco', 'Economy']].map(([id, ti]) => [id, { id, par: null, ti, tx: '', b: 'neu', fest: true, t: 0 }]));
    s.notizOrdner['fx-USD-old'] = { id: 'fx-USD-old', name: 'Old', ccy: 'USD', alt: true, assets: ['USD'], t: 5, p: Object.assign(ast(), { o1: { id: 'oW1', par: 'b-lab', ti: 'O old jolts', tx: '', b: 'bear', t: 1764000000000 }, o2: { id: 'oW2', par: 'oW1', ti: 'O old sub', tx: '', b: 'neu', t: 1764000000001 } }) };
    applySnap(JSON.stringify(s));
    const n = JSON.parse(snap()).notizOrdner['fx-USD-old'], t = (research.trash || []).find(x => x.kind === 'nopunkt' && x.data && x.data.ti === 'O old jolts');
    const r = { del: !!(n && n.del), trash: t ? t.data.pts.length : 0 };
    if (t) { restoreTrashItem(t.id); closeM('mTrash'); }
    ordnerAuf('USD');
    r.lab = [...document.querySelectorAll('#noBody .no-k[data-ast="b-lab"] .no-z b')].map(e => e.textContent);
    return r;
  });
  if (!O.del) F.push('O: Ordner Old ist nach dem Laden nicht geloescht');
  if (O.trash !== 2) F.push(`O: Old-Punkt nicht samt Unterpunkt im Papierkorb (${O.trash} Punkte)`);
  if (!(O.lab || []).includes('O old jolts') || !(O.lab || []).includes('O old sub')) F.push(`O: Wiederherstellen legt den Punkt nicht in Labour market (${(O.lab || []).join(', ')})`);

  // D
  const pid = await p.evaluate(() => { closeM('mNotesOrdner'); const id = 'pnW' + Date.now(), j = new Date().toISOString(); research.notes.push({ id, fids: ['asset:USD:gen'], title: 'D pinned view', body: 'hot core', tags: [], fav: false, pin: true, arch: false, ts: j, up: j, bias: 'bear', asset: 'USD' }); save(); renderDetail(); return id; });
  await p.waitForTimeout(300);
  await p.click('.no-karte .ab-nt-tx:has-text("D pinned view")'); await p.waitForTimeout(300);
  const Dk = await p.evaluate(() => ({ karte: !document.getElementById('resNKarte').hidden, del: getComputedStyle(document.getElementById('resNDel')).display !== 'none' }));
  if (!Dk.karte || !Dk.del) F.push(`D: Notizfenster einer Pinned note ohne Delete/Move to card (${JSON.stringify(Dk)})`);
  else {
    await p.click('#resNKarte'); await p.waitForTimeout(300);
    await p.selectOption('#noPtKarte', 'b-eco'); await p.click('#mNoPunkt .btn.g'); await p.waitForTimeout(300);
    const D = await p.evaluate(id => { const n = research.notes.find(x => x.id === id); ordnerAuf('USD'); return { pin: n && n.pin, eco: [...document.querySelectorAll('#noBody .no-k[data-ast="b-eco"] .no-z b')].map(e => e.textContent) }; }, pid);
    if (D.pin !== false || !D.eco.includes('D pinned view')) F.push(`D: Move to card falsch (${JSON.stringify(D)})`);
  }

  // Z
  await p.evaluate(() => { const o = document.getElementById('mNotesOrdner'); if (o.style.display === 'none') ordnerAuf('USD'); });
  await p.click('#noBody .zb-s:nth-child(1) .ab-nt-neu'); await p.waitForTimeout(300);
  await p.fill('#resNTitle', 'Z window bank note'); await p.click('#mResNote .btn.g'); await p.waitForTimeout(400);
  const Z = await p.evaluate(() => ({ f: [...document.querySelectorAll('#noBody .zb-card .ab-nt-ti')].some(e => e.textContent === 'Z window bank note'), s: [...document.querySelectorAll('#zbKarte .ab-nt-ti')].some(e => e.textContent === 'Z window bank note') }));
  if (!Z.f || !Z.s) F.push(`Z: Zentralbank-Notiz aus dem Fenster nicht in beiden Karten (${JSON.stringify(Z)})`);

  if (err.length) F.push('Seitenfehler: ' + err.slice(0, 3).join(' | '));
  await b.close();
  if (F.length) { console.log('ROT notizordner:\n - ' + F.join('\n - ')); process.exit(1); }
  console.log('notizordner gruen: drei Karten + Zentralbank in voller Breite, Unterpunkt eingerueckt, Gold invers, Old im Papierkorb, Pinned -> Karte, Zentralbank dieselben Daten, Abgleich mit Loesch-Marker');
})().catch(e => { console.log('ROT notizordner: ' + (e && e.stack || e)); process.exit(1); });
