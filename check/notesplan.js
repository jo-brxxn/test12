// ══ WAECHTER: NOTES | GAMEPLAN (seit 2026-12-11, VERSION-CHECK-890) ═════════════════════════════════════
// Nutzer 2026-12-11: Gameplan in Notes (Umschalter), Wochen-Zeitleiste (7 Punkte, Sa/So schmal), Kalender-Knopf je
// Tag, Market recap ("What moved the market", Punkte mit Assets -> Marker in deren Charts, feste Spalten Forex |
// Commodities | Indices & stocks | Crypto), Gruppen Risk-on/Risk-off bearbeitbar ("wenn ich auf die Risk-On-Gruppe
// draufklicke ... Sollte ich davor schon ein anderes Asset ausgewaehlt haben, bleibt dieses Asset aber auch
// ausgewaehlt. Das ist wichtig"), Ranking aller Waehrungen + weitere Assets in Bullish/Neutral/Bearish.
// "Nimm Layout 1 und mach metals zu commodeties und die Kalender Farben so wie du gesagt hast".
//  A) gplan in snap() + neueFelderBehalten
//  B) Seitenleiste ohne Gameplan; Notes: Umschalter, Ranking (alle 8 Waehrungen), 7 Punkte, 5+2 Kalender-Knoepfe, 5 Recap
//  C) Ranking: Tipp -> Bullish; Waehrung nicht entfernbar; GOLD rein und wieder raus
//  D) Recap: Gruppe ERGAENZT die Auswahl (vorher gewaehltes BTC bleibt); 4 feste Spalten, jedes Asset in seiner Spalte
//  E) Abgleich: Loesch-Marker bleibt gegen aelteren lebenden Stand; neuerer Stempel gewinnt
//  F) Chart: Recap-Punkt = ein Marker mehr im grossen GOLD-Chart; Tipp darauf oeffnet den Recap des Tages
//  G) Impact-Farben: Tag nur Medium = Orange (--due), Tag mit High = Rot (--red); Kalenderzeilen ebenso
//  H) 390 px: kein Seitenueberlauf, Recap-Spalten bleiben 4
// --gegenprobe: Gruppenklick ERSETZT die Auswahl (Route) -> D rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const fs = require('fs'); const path = require('path');
const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe');
(async () => {
  const F = [];
  const main = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  if (!/function snap\(\)\{[^\n]*marktMap,gplan\}/.test(main)) F.push('A: gplan fehlt in snap()');
  if (!/'marktMap','gplan'\]\.forEach/.test(main)) F.push('A: gplan fehlt in neueFelderBehalten');
  const b = await chromium.launch();
  for (const [W, H] of [[1180, 900], [390, 844]]) {
    const o = W + 'px';
    const ctx = await b.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' });
    if (GP) await ctx.route(/\/js\/notesplan\.js/, async r => { const res = await r.fetch(); const t = (await res.text()).replace("g.a.filter(istAsset).forEach(a => _pick.sel.add(a)); pickFenster();", "_pick.sel = new Set(g.a.filter(istAsset)); pickFenster();"); r.fulfill({ response: res, body: t }); });
    const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
    await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await wartenBisDatenDa(p);
    await p.evaluate(() => { ['introOv', 'lockScreen'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); showTab('notiz'); npSicht('plan'); });
    await p.waitForTimeout(300);
    // B
    const B = await p.evaluate(() => ({ nav: (document.getElementById('navSidebar') || {}).textContent || '', sw: [...document.querySelectorAll('#notizSicht .zp button')].map(x => x.textContent),
      rk: [...document.querySelectorAll('.ngp-rk-b')].map(x => x.getAttribute('onclick')), dots: document.querySelectorAll('.ngp-dot').length,
      kal: document.querySelectorAll('.ngp-kal:not(.we)').length, kalWe: document.querySelectorAll('.ngp-kal.we').length, rc: document.querySelectorAll('.ngp-recap').length }));
    if (W > 1000 && /Gameplan/.test(B.nav)) F.push(o + ' B: "Gameplan" steht noch in der Seitenleiste');
    if (B.sw.join('|') !== 'Market map|Gameplan|Economy') F.push(o + ' B: Umschalter ' + JSON.stringify(B.sw));   // 948: dritte Ansicht Economy (js/kilage.js)
    const fx = ['USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'NZD'].filter(c => !B.rk.some(x => x.includes("'" + c + "'")));
    if (fx.length) F.push(o + ' B: Ranking ohne ' + fx.join(','));
    if (B.dots !== 7 || B.kal !== 5 || B.kalWe !== 2 || B.rc !== 5) F.push(o + ' B: Zeitleiste ' + JSON.stringify({ dots: B.dots, kal: B.kal, kalWe: B.kalWe, rc: B.rc }));
    // C
    const C = await p.evaluate(() => { npRkAuf('USD'); document.querySelector('#npRkBody .ngp-rkw-bull').click();
      const bull = !!document.querySelector('.ngp-rk-sp[data-b=bull] [onclick*="\'USD\'"]'); npRkAuf('EUR'); const fxWeg = !!document.querySelector('#npRkBody .ngp-rkw-weg'); npRkZu();
      npPickAuf('rk'); npPickT('GOLD'); npPickOk(); const gold = !!document.querySelector('.ngp-rk-b[onclick*="\'GOLD\'"]');
      npRkAuf('GOLD'); npRkWeg('GOLD'); const goldWeg = !document.querySelector('.ngp-rk-b[onclick*="\'GOLD\'"]');
      return { bull, fxWeg, gold, goldWeg, snap: JSON.parse(snap()).gplan.r.USD }; });
    if (!C.bull || !C.snap || C.snap.b !== 'bull') F.push(o + ' C: USD nicht Bullish ' + JSON.stringify(C.snap));
    if (C.fxWeg) F.push(o + ' C: Waehrung laesst sich entfernen');
    if (!C.gold || !C.goldWeg) F.push(o + ' C: GOLD rein/raus ' + JSON.stringify({ gold: C.gold, weg: C.goldWeg }));
    // D
    const D = await p.evaluate(() => { const d = dateAddStr(todayStr(), -1); npRecapAuf(d); npRcNeu(); const id = document.querySelector('.ngp-rc-p').dataset.id; npRcText(id, 'WZ recap');
      npPickAuf('rc', id); npPickT('BTC'); npPickGruppe('g_off'); const sel = [...document.querySelectorAll('#npPickBody .ngp-pick-c.on')].map(x => x.getAttribute('onclick')); npPickOk();
      const sp = [...document.querySelectorAll('.ngp-rc-p[data-id="' + id + '"] .ngp-az-sp')].map(s => s.querySelector('.ngp-az-h').textContent + ':' + [...s.querySelectorAll('.ngp-az-x')].map(x => x.getAttribute('onclick').match(/'([^']+)'\)$/)[1]).join('/'));
      const xs = [...document.querySelectorAll('.ngp-rc-p[data-id="' + id + '"] .ngp-az-sp')].map(s => Math.round(s.getBoundingClientRect().left));
      return { id, d, sel, sp, xs, a: JSON.parse(snap()).gplan.p[id].a }; });
    if (!D.a.includes('BTC') || !D.a.includes('GOLD') || !D.a.includes('JPY')) F.push(o + ' D: Gruppe ergaenzt nicht (vorher gewaehltes BTC muss bleiben) ' + JSON.stringify(D.a));
    const soll = ['Forex:USD/CHF/JPY', 'Commodities:GOLD', 'Indices & stocks:', 'Crypto:BTC'];
    if (JSON.stringify(D.sp.map(s => s.split(':')[0] + ':' + s.split(':')[1].split('/').sort().join('/'))) !== JSON.stringify(soll.map(s => s.split(':')[0] + ':' + s.split(':')[1].split('/').sort().join('/')))) F.push(o + ' D: Spalten ' + JSON.stringify(D.sp));
    if (D.xs.length !== 4 || new Set(D.xs).size !== 4) F.push(o + ' D: nicht 4 feste Spalten ' + JSON.stringify(D.xs));
    // E
    const E = await p.evaluate(async id => { const fremd = JSON.parse(snap()).gplan; npRcWeg(id); const lok = JSON.parse(snap()).gplan; const m = await import('/js/notesplan.js');
      const z1 = m.gplVereinen(lok, fremd), z2 = m.gplVereinen(fremd, lok);
      const alt = JSON.parse(JSON.stringify(lok)); alt.r.USD = { b: 'bear', on: true, t: 1 }; const z3 = m.gplVereinen(lok, alt);
      return { d1: !!z1.p[id].del, d2: !!z2.p[id].del, usd: z3.r.USD.b }; }, D.id);
    if (!E.d1 || !E.d2) F.push(o + ' E: geloeschter Recap-Punkt kommt beim Abgleich zurueck ' + JSON.stringify(E));
    if (E.usd !== 'bull') F.push(o + ' E: aelterer Ranking-Stand gewinnt (' + E.usd + ')');
    // F (nur breit: grosser Chart)
    if (W > 1000) {
      const Fm = await p.evaluate(async () => { npRecapZu(); gotoSym('GOLD'); await new Promise(r => setTimeout(r, 1500)); gcAuf('GOLD'); await new Promise(r => setTimeout(r, 800)); const vor = gcZustand().notes; closeM('mPreisGross');
        showTab('notiz'); npSicht('plan'); const d = dateAddStr(todayStr(), -2); npRecapAuf(d); npRcNeu(); const id = [...document.querySelectorAll('.ngp-rc-p')].pop().dataset.id; npRcText(id, 'WZ gold marker'); npPickAuf('rc', id); npPickT('GOLD'); npPickOk(); npRecapZu();
        gotoSym('GOLD'); await new Promise(r => setTimeout(r, 1500)); gcAuf('GOLD'); await new Promise(r => setTimeout(r, 800)); const nach = gcZustand().notes;
        const e = document.querySelector('#mPreisGross [data-vnt="rc:' + id + ':GOLD"]'); if (e) e.click(); await new Promise(r => setTimeout(r, 300));
        return { vor, nach, el: !!e, auf: document.getElementById('mNpRecap').style.display !== 'none' }; });
      if (Fm.nach !== Fm.vor + 1) F.push(o + ' F: GOLD-Chart ' + Fm.vor + ' -> ' + Fm.nach + ' Marker (soll +1)');
      if (!Fm.el || !Fm.auf) F.push(o + ' F: Marker-Tipp oeffnet den Recap nicht ' + JSON.stringify(Fm));
      await p.evaluate(() => { try { npRecapZu(); closeM('mPreisGross'); } catch (e) { } });
    }
    // G
    const G = await p.evaluate(() => { const mk = (cls, css) => { const e = document.createElement('div'); e.className = cls; if (css) e.style.cssText = css; document.body.appendChild(e); const c = getComputedStyle(e); const v = [c.backgroundColor, c.borderLeftColor, c.color]; e.remove(); return v; };
      const ih = mk('abc-d ih')[0], im = mk('abc-d im')[0], rot = mk('', 'background:color-mix(in srgb,var(--red) 16%,transparent)')[0], or = mk('', 'background:color-mix(in srgb,var(--due) 18%,transparent)')[0];
      const zi = mk('cal-row compact ih')[1], zm = mk('cal-row compact im')[1], r1 = mk('', 'border-left:3px solid var(--red)')[1], o1 = mk('', 'border-left:3px solid var(--due)')[1];
      return { ih, im, rot, or, zi, zm, r1, o1 }; });
    if (G.ih !== G.rot) F.push(o + ' G: Tag mit High nicht rot ' + G.ih + ' statt ' + G.rot);
    if (G.im !== G.or) F.push(o + ' G: Tag nur Medium nicht orange ' + G.im + ' statt ' + G.or);
    if (G.zi !== G.r1 || G.zm !== G.o1) F.push(o + ' G: Kalenderzeile ' + JSON.stringify([G.zi, G.zm]));
    // H
    if (W < 500) { const Hh = await p.evaluate(() => { showTab('notiz'); npSicht('plan'); const d = document.documentElement; return { sw: d.scrollWidth, cw: d.clientWidth }; });
      if (Hh.sw > Hh.cw + 1) F.push(o + ' H: Seitenueberlauf ' + JSON.stringify(Hh)); }
    err.forEach(e => F.push(o + ' JS-Fehler: ' + e));
    await ctx.close();
  }
  await b.close();
  if (GP) { const ok = F.some(f => / D: Gruppe ergaenzt nicht/.test(f)); console.log(ok ? 'notesplan --gegenprobe: ok (Gruppe ersetzt -> D rot)' : 'notesplan --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('notesplan: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('notesplan: ok (Umschalter, Ranking, Recap-Spalten, Gruppe ergaenzt, Loesch-Marker, Chart-Marker, Impact-Farben, 1180/390 px)');
})().catch(e => { console.log('notesplan: Abbruch ' + e.message); process.exit(1); });
