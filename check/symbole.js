// ── FLAGGEN UND KARTENSYMBOLE ──────────────────────────────────────────
//
// Nutzer 2026-09-23: "wenn die [Flaggen] sich bewegen entstehen weisse
// Luecken im Bild und die animation muss cleaner sein ... Bei jpy ist die
// flaggenfarbe gleich dem Hintergrund ... der Schimmereffekt ... startet vor
// der Flagge und hoert auch erst danach auf" und "ergaenz bei den Makro
// Karten noch passende icons und mach bei den Sentiment Karten und sonst
// ueberall verschiedene".
//
// Gemessen VOR dem Umbau: die Flagge war in 4/10 Streifen zerschnitten, die
// einzeln kippten (Stufen, Luecken, Saegezahn-Kante); der Glanz lief von
// 107 px vor bis 100 px hinter einer 240-px-Flagge; Weiss #fff auf #F8FAFD.
// Geprueft wird deshalb:
//   A) jede Flagge ist EIN Stueck (genau ein <use> auf ihr Motiv, keine
//      Streifen-Clips), Glanz und Falten liegen IN der Clip-Welle, der Rand
//      ist da, und im Flaggen-Motiv steht kein reines Weiss mehr; seit
//      2026-10-03 zusaetzlich: die Welle bewegt sich im FILMSTREIFEN, und
//      live laeuft keine Animation mehr (kein SMIL, kein CSS auf Symbol-Teilen);
//   B) der Glanz ist am Bildschirm nie ausserhalb der Flagge zu sehen
//      (Pixelvergleich: Flaggenumgebung bleibt Grundfarbe, egal wann - seit
//      2026-10-03 am Filmstreifen, angehalten auf sechs Zeitpunkte);
//   C) jeder sichtbare Kartenkopf auf 11 Seiten traegt GENAU EIN Symbol, und
//      in den Sentiment-Reitern steht kein Emoji mehr.
//   D) Nutzer 2026-09-23: "in manche Flaggen gehoeren Sterne aber da sind nur
//      Punkte" - USD-Flagge (50 Punkte) und die einfarbigen Symbole EUR/AUD/NZD
//      trugen <circle>. Jetzt: kein Kreis, und die Zahl der Sterne stimmt.
//      Dazu "die [Kopf-]Flaggen gehen ueber die Karte drueber und Teile werden
//      oben und unten abgeschnitten": gemessen 510x340 px in 404x113 px -
//      geprueft wird, dass die Flagge GANZ in der Kopfkarte liegt, und dass
//      der Rand nicht mit der Flagge waechst (vector-effect am Defs-Pfad).
//   E) Nutzer 2026-09-23 (iPad): Kopf-Band "komplett weg". In WebKit
//      gemessen: der Filter am Band nahm seine Flaeche aus der Box der
//      gestreckten Randspalte - 9747 statt 144 Einheiten, bei Pixeldichte 2
//      ~91 000 px breit, WebKit zeichnet dann nichts. Seit VERSION-CHECK-550
//      kommt die gezeichnete Flagge ganz ohne Filter aus (Farben vorab
//      umgerechnet) - geprueft wird: KEIN Filter im Band. Chromium zeigt den
//      Fehler nicht, deshalb die Bauform.
//   Seit 2026-11-29 (Nutzer: Wehen + Schimmer weg, schaerfer): A) flach im Zuschnitt
//   #aiFlagR, Rand, keine Welle/Falten/Glanz/Film, keine Animation an Symbolen;
//   B) steht still (Pixel) + Union Jack mit roten Diagonalen in allen vier Vierteln.
//   node check/symbole.js [--gegenprobe]          (Union Jack mit altem, falschem Zuschnitt)
//   node check/symbole.js [--gegenprobe-sterne]   (Punkte + Riesenflagge)
//   node check/symbole.js [--gegenprobe-band]     (Band mit Filter)
//   node check/symbole.js [--gegenprobe-doppelt]  (Symbol im Titel-Span + nachgetragenes)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const GEGENPROBE = process.argv.includes('--gegenprobe');
const GP_STERNE = process.argv.includes('--gegenprobe-sterne');
const GP_BAND = process.argv.includes('--gegenprobe-band');
const GP_DOPPELT = process.argv.includes('--gegenprobe-doppelt');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) {} });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.goto(URL); await wartenBisDatenDa(p);
  await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); });

  // ── A) Aufbau (seit 2026-11-29: flach, still, Vektor) ─────────────
  // Nutzer 2026-11-29: "entfern die wehenden Flaggen also das Wehen und diesen Schimmer
  // ... mach die Flaggen in besserer Aufloesung". Gewaehlt: flach + feiner Rand, Vektor.
  const a = await p.evaluate(() => AI_FLAG_IDS.map(id => {
    const d = document.createElement('div'); d.innerHTML = assetIconHtml(id, 160);
    const uses = d.querySelectorAll(`use[href="#ai-${id}"]`).length;
    const imZuschnitt = !!d.querySelector(`[clip-path="url(#aiFlagR)"] use[href="#ai-${id}"]`);
    const alt = d.querySelectorAll('.ai-sheen,.ai-fold,.ai-shade,[clip-path*="aiWave"],[clip-path*="aiStrip"],.ai-film-win,img').length;
    const sym = document.getElementById('ai-' + id);
    const weiss = sym ? /fill="#fff(fff)?"/i.test(sym.innerHTML) : false;
    return { id, uses, imZuschnitt, alt, rand: !!d.querySelector('rect.ai-rim'), weiss };
  }));
  a.forEach(r => {
    if (r.uses !== 1 || !r.imZuschnitt) fail('FLAGGE NICHT FLACH', `${r.id}: ${r.uses} Kopien des Motivs, im Zuschnitt #aiFlagR: ${r.imZuschnitt} - verlangt EIN Stueck im abgerundeten Rechteck`);
    if (r.alt) fail('WEHEN/GLANZ NOCH DA', `${r.id}: ${r.alt} Teile von Welle/Falten/Glanz/Film - Nutzer 2026-11-29: Wehen + Schimmer weg`);
    if (!r.rand) fail('RAND FEHLT', `${r.id}: kein .ai-rim - weisse Flaechen verschwinden sonst auf dem hellen Grund (JPY)`);
    if (r.weiss) fail('REINES WEISS IN DER FLAGGE', `${r.id}: fill="#fff" im Motiv - auf #F8FAFD unsichtbar (AI_FLAG_WHITE verwenden)`);
  });
  // Keine Bewegung an Asset-Symbolen: kein SMIL in den Vorlagen, kein Metall-Glanz-Element,
  // keine laufende Animation auf einem Symbol (Flaggen, Gold/Silber/BTC/SOL, Oel, Index).
  const still = await p.evaluate(() => ({
    smil: document.querySelectorAll('#aiDefs animate, #aiDefs animateTransform').length,
    glanz: document.querySelectorAll('#aiDefs .ai-sheen-el').length,
    live: document.getAnimations().filter(a => { const t = a.effect && a.effect.target; return t && t.closest && t.closest('.ai-wrap,#aiDefs'); }).map(a => a.animationName || '?')
  }));
  if (still.smil) fail('BEWEGUNG AN SYMBOLEN', `${still.smil} SMIL-Animationen in #aiDefs`);
  if (still.glanz) fail('BEWEGUNG AN SYMBOLEN', `${still.glanz} Metall-Glanz-Elemente (.ai-sheen-el) in den Vorlagen - Nutzer 2026-11-29: Glanz weg`);
  if (still.live.length) fail('BEWEGUNG AN SYMBOLEN', `${still.live.length} laufende Animationen an Asset-Symbolen (${[...new Set(still.live)].join(', ')})`);

  // ── B) Steht still + Union Jack vollstaendig (Pixel) ──────────────
  await p.evaluate(g => {
    const d = document.createElement('div'); d.id = 'symTest';
    d.style.cssText = 'position:fixed;left:0;top:0;z-index:999999;background:#6F84A6;padding:60px;width:620px;height:320px;display:flex;gap:40px';
    // Gegenprobe: alter (falscher) Zuschnitt der roten Diagonalen -> sie fehlen fast ganz
    if (g) { const t = document.querySelector('#aiUjT path'); if (t) t.setAttribute('d', 'M18,0 H36 V12 H18Z M0,12 H18 V24 H0Z'); }
    d.innerHTML = '<span id="symJPY">' + assetIconHtml('JPY', 160) + '</span><span id="symGBP">' + assetIconHtml('GBP', 160) + '</span>';
    document.body.appendChild(d);
  }, GEGENPROBE);
  await p.waitForTimeout(300);
  const box = async sel => p.evaluate(s => { const r = document.querySelector(s + ' .ai-svg').getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }; }, sel);
  const jb = await box('#symJPY'), gb = await box('#symGBP');
  const s1 = await p.screenshot({ clip: jb }); await p.waitForTimeout(1500); const s2 = await p.screenshot({ clip: jb });
  if (!s1.equals(s2)) fail('FLAGGE BEWEGT SICH', 'JPY 160 px: zwei Aufnahmen im Abstand von 1,5 s unterscheiden sich');
  // Union Jack: in JEDEM der vier Viertel (ausserhalb des Mittelkreuzes) liegt Rot der Diagonalen.
  const gbuf = await p.screenshot({ clip: gb });
  const rot = await p.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    const W = c.width, H = c.height, n = [0, 0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / W * 36, fy = y / H * 24;
      if (Math.abs(fx - 18) < 5 || Math.abs(fy - 12) < 5) continue;   // Mittelkreuz samt weissem Saum auslassen
      const i = (y * W + x) * 4; if (d[i] > 160 && d[i + 1] < 60 && d[i + 2] < 80) n[(fy < 12 ? 0 : 2) + (fx < 18 ? 0 : 1)]++;
    }
    return n;
  }, gbuf.toString('base64'));
  if (rot.some(v => v < 150)) fail('UNION JACK OHNE ROTE DIAGONALEN', `rote Pixel je Viertel (oben links/rechts, unten links/rechts): ${rot.join('/')} - verlangt in jedem Viertel >= 150`);
  await p.evaluate(() => document.getElementById('symTest').remove());

  // ── D) Sterne statt Punkte, Rand waechst nicht ─────────────────────
  const d = await p.evaluate(gp => {
    if (gp) document.getElementById('ai-USD').insertAdjacentHTML('beforeend', '<circle cx="2" cy="2" r=".4" fill="#fff"/>');
    const SOLL = { USD: 50, EUR: 12, AUD: 6, NZD: 4 }, out = [];
    const zacken = el => [...el.querySelectorAll('path')].reduce((n, pth) => n + ((pth.getAttribute('d') || '').match(/Z/gi) || []).length, 0);
    for (const id in SOLL) {
      const sym = document.getElementById('ai-' + id);
      const g = document.createElement('div'); g.innerHTML = assetGlyphHtml(id, 40);
      out.push({ id, wo: 'Flagge', kreise: sym.querySelectorAll('circle').length, sterne: zacken(sym), soll: SOLL[id] });
      if (id !== 'USD') out.push({ id, wo: 'Symbol', kreise: g.querySelectorAll('circle').length, sterne: zacken(g), soll: SOLL[id] });
    }
    const t = document.createElement('div'); t.innerHTML = assetIconHtml('JPY', 160); document.body.appendChild(t);
    const rim = t.querySelector('.ai-rim'); const ve = rim ? getComputedStyle(rim).vectorEffect : ''; t.remove();
    return { out, rimFest: ve === 'non-scaling-stroke' };
  }, GP_STERNE);
  d.out.forEach(r => {
    if (r.kreise) fail('PUNKTE STATT STERNE', `${r.id} (${r.wo}): ${r.kreise} <circle> - dort gehoeren Sterne hin`);
    if (r.sterne < r.soll) fail('STERNE FEHLEN', `${r.id} (${r.wo}): ${r.sterne} Sterne, verlangt ${r.soll}`);
  });
  if (!d.rimFest) fail('RAND WAECHST MIT', '.ai-rim ohne vector-effect: non-scaling-stroke - der Rand stand frueher als 9-37 px dicker Rahmen um grosse Flaggen');

  // ── C) Kartensymbole ───────────────────────────────────────────────
  const SEITEN = ['sym:USD', 'sym:GOLD', 'dash', 'cot', 'sent', 'seas', 'data', 'rate',  'carry', 'mx'];
  let koepfe = 0;
  for (const s of SEITEN) {
    await p.evaluate(s => s.startsWith('sym:') ? gotoSym(s.slice(4)) : showTab(s), s);
    await p.waitForTimeout(500);
    // Gegenprobe: den alten COT-Fehler nachbauen - ein Kopf, der sein Symbol
    // im Titel-Span traegt UND ein nachgetragenes .k-ic hat.
    if (GP_DOPPELT && s === 'cot') await p.evaluate(() => { const h = [...document.querySelectorAll('.cot-card-title')].find(x => x.offsetParent && x.querySelector(':scope > .k-ic'));
      if (h) { const sp = document.createElement('span'); sp.innerHTML = icn('bars', 15) + 'Doppelt'; h.appendChild(sp); } });
    const r = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('.rub-hdr,.dw-t,.cot-card-title,.ab-tile-hd').forEach(h => {
        if (!h.offsetParent) return;
        // Titelsymbol = direkt im Kopf ODER als erstes Kind des Titel-Spans
        // (so setzt es z.B. die COT-Karte selbst) - dieselbe Definition wie
        // in kartenIconsNachtragen. Bis 2026-10-04 zaehlte hier nur "direkt":
        // die COT-Karte trug ihr eigenes Symbol im Span PLUS ein
        // nachgetragenes - zwei Symbole, gezaehlt wurde eins. Status-Symbole
        // und Knoepfe (ⓘ, Stern) sind keine Titelsymbole (das Ketten-Zeichen
        // .auto-lock-ic gibt es seit 2026-10-06 nicht mehr).
        const n = h.querySelectorAll(':scope > .k-ic, :scope > .ab-tile-ic, :scope > svg.ic, :scope > span:not(.k-ic):not(.ab-tile-ic) > svg.ic:first-child').length;
        const t = (h.querySelector('.rub-inp') || {}).value || h.textContent.trim().slice(0, 30);
        out.push([t, n]);
      });
      const emoji = [...document.querySelectorAll('.stabs .st')].filter(e => /\p{Extended_Pictographic}/u.test(e.textContent)).map(e => e.textContent.trim());
      return { out, emoji };
    });
    r.out.forEach(([t, n]) => { koepfe++; if (n !== 1) fail('KARTENSYMBOL', `${s}: "${t}" hat ${n} Symbole (verlangt genau 1)`); });
    r.emoji.forEach(e => fail('EMOJI IM REITER', `${s}: "${e}"`));
    if (s === 'sym:USD') {
      const k = await p.evaluate(([gp, gpb]) => { const a = document.querySelector('.ahead'), f = document.querySelector('.ahead-motif-band');
        if (!a || !f) return null; if (gp) { f.style.height = '340px'; f.style.width = '510px'; }
        if (gpb) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('filter', 'url(#x)'); while (f.firstChild) g.appendChild(f.firstChild); f.appendChild(g); }
        // E) kein Filter im Band (weder Attribut noch CSS)
        const filt = [f, ...f.querySelectorAll('*')].filter(e => e.hasAttribute('filter') || getComputedStyle(e).filter !== 'none').map(e => e.tagName + (e.getAttribute('filter') ? ' ' + e.getAttribute('filter') : ''));
        const ar = a.getBoundingClientRect(), fr = f.getBoundingClientRect();
        // statisch: keine Welle, kein Glanz, keine SMIL-/CSS-Animation im Band
        const bewegt = !!f.querySelector('[clip-path*="aiWave"], .ai-sheen, animate, animateTransform') || f.getAnimations({ subtree: true }).length > 0;
        return { bewegt, filt, ar: [ar.left, ar.top, ar.right, ar.bottom].map(Math.round), fr: [fr.left, fr.top, fr.right, fr.bottom].map(Math.round) }; }, [GP_STERNE, GP_BAND]);
      if (k && k.filt.length) fail('KOPF-BAND MIT FILTER', `${k.filt.join(', ')} - WebKit rechnete die Filterflaeche aus der gestreckten Randspalte (9747 statt 144 Einheiten) und zeichnete das Band auf dem iPad gar nicht (2026-09-23); die gezeichnete Flagge braucht keinen Filter (#ai-<id>-g)`);
      if (k && k.bewegt) fail('KOPF-FLAGGE BEWEGT SICH', 'das Band oben rechts traegt Welle/Glanz/Animation - verlangt ist eine statische Zeichnung (Nutzer 2026-09-23)');
      if (!k) fail('KOPF-FLAGGE FEHLT', 'kein .ahead-motif-band auf der USD-Seite');
      else if (k.fr[0] < k.ar[0] || k.fr[1] < k.ar[1] || k.fr[2] > k.ar[2] || k.fr[3] > k.ar[3])
        fail('KOPF-FLAGGE ABGESCHNITTEN', `Flagge ${k.fr.join(',')} ragt aus der Kopfkarte ${k.ar.join(',')}`);
    }
  }
  if (koepfe < 20) fail('ZU WENIG KOEPFE GEFUNDEN', `${koepfe} - Selektoren veraltet?`);
  if (perr.length) perr.forEach(e => fail('PAGEERROR', e));
  await b.close();
  if (GP_STERNE) {
    const ok = ['PUNKTE STATT STERNE', 'KOPF-FLAGGE ABGESCHNITTEN'].every(t => F.some(x => x.startsWith(t)));
    console.log(ok ? 'symbole --gegenprobe-sterne: ok (Punkte und ueberstehende Kopf-Flagge werden gemeldet)' : 'symbole --gegenprobe-sterne: FEHLER - nicht gemeldet: ' + F.join(' | ')); process.exit(ok ? 0 : 1);
  }
  if (GP_DOPPELT) {
    const ok = F.some(x => x.startsWith('KARTENSYMBOL') && x.includes('2 Symbole'));
    console.log(ok ? 'symbole --gegenprobe-doppelt: ok (Symbol im Titel-Span + nachgetragenes wird als 2 gemeldet)' : 'symbole --gegenprobe-doppelt: FEHLER - nicht gemeldet: ' + F.join(' | ')); process.exit(ok ? 0 : 1);
  }
  if (GP_BAND) {
    const ok = F.some(x => x.startsWith('KOPF-BAND MIT FILTER'));
    console.log(ok ? 'symbole --gegenprobe-band: ok (Filter am Kopf-Band wird gemeldet)' : 'symbole --gegenprobe-band: FEHLER - nicht gemeldet'); process.exit(ok ? 0 : 1);
  }
  if (GEGENPROBE) {
    const ok = F.some(x => x.startsWith('UNION JACK OHNE ROTE DIAGONALEN'));
    console.log(ok ? 'symbole --gegenprobe: ok (Union Jack mit altem Zuschnitt wird gemeldet)' : 'symbole --gegenprobe: FEHLER - nicht gemeldet: ' + F.slice(0, 3).join(' | ')); process.exit(ok ? 0 : 1);
  }
  if (F.length) { console.log(`symbole: ${F.length} Befund(e)\n  ` + F.slice(0, 40).join('\n  ')); process.exit(1); }
  console.log(`symbole: ok (${a.length} Flaggen flach im abgerundeten Zuschnitt mit Rand, ohne Welle/Glanz/Film, stehen still, Union Jack mit roten Diagonalen ${rot.join('/')}, keine Animation an Symbolen, Sterne statt Punkte, Kopf-Flagge ganz in der Karte ohne Filter, ${koepfe} Kartenkoepfe mit genau einem Symbol)`);
})();
