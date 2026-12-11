// ── GAMEPLAN-ZEITLEISTE (seit 2026-12-06, VERSION-CHECK-871) ─────────────────────────────────
// Nutzer 2026-12-06: Zeitleiste der kommenden Wochen, Notiz je Tag mit Asset + Event des Assets (vorgefiltert),
// Uhrzeit aus dem Kalender, Telegram zur Veroeffentlichung (Asset, Event, Notiz, Forex-Factory-Link), alles auch im
// Gameplan des Assets; Ueberschreiben -> alter Text in die History; Gameplan in die History = Felder leer;
// Telegram-Schalter in fuenf aufgeteilt.
//  A) Notiz ueber das Fenster -> gameplans[A].n, in jeder der 5 Varianten sichtbar, im Gameplan "Timeline notes"
//  B) Telegram: Alarm kind 'gp' zur Event-Zeit mit ffDay; ohne Haken kein Alarm
//  C) zweite Notiz zum selben Event: eine lebende Notiz, alter Text als History-Eintrag (nz)
//  D) Loeschen: Grabstein + Papierkorb + Alarm weg; Abgleich mit Geraet ohne Grabstein bleibt geloescht
//  E) "Save to history" leert These/Entry/Break/Bias
//  F) Workflows lesen die fuenf Schalter (event-alerts own/price/flip, morning, weekly); Einstellungen haben 5 Schalter
//  G) 390 px: kein Seitenueberlauf in den 5 Designs
//  I) (873/875) jedes Design zeigt Kalender-Termine, keins legt ein Termin-Etikett auf einen Notiz-Block
//  J) (876) Designs 2-9 passen am iPad (1024x768, 1180x820, 820x1180) ohne Hoch-/Runterscrollen, kein Querlauf
//  K) (876) nichts abgeschnitten: Notizen/Chips/Zaehler liegen ganz in ihrer Zelle bzw. ihrem Strahl
//  H) Gameplans nicht mehr auf der Seite, sondern ueber den Knopf "Gameplans" im Fenster (Liste + Detail, 872)
// --gegenprobe: Ueberschreiben ohne History -> C rot.  --gegenprobe-i: Notiz-Spur ueber die Termin-Spur -> I rot.
// --gegenprobe-j: Design 7 doppelt so hoch -> J rot.  --gegenprobe-k: ohne Einpassen (gpzNachAufbau) -> K rot.
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PW); const fs = require('fs'); const path = require('path');
const { wartenBisDatenDa } = require('./warten.js');
const PORT = process.env.PORT || 8935, GP = process.argv.includes('--gegenprobe'), GPI = process.argv.includes('--gegenprobe-i'), GPJ = process.argv.includes('--gegenprobe-j'), GPK = process.argv.includes('--gegenprobe-k');
const ROOT = path.join(__dirname, '..');
(async () => {
  const F = [];
  // F (statisch)
  const wf = n => fs.readFileSync(path.join(ROOT, '.github', 'workflows', n), 'utf8');
  const ea = wf('event-alerts.yml');
  if (!/artAn\(artVon\(a\)\)/.test(ea) || !/artAn\('price'\)/.test(ea)) F.push('F: event-alerts.yml prueft die Schalter own/flip/price nicht je Alarm');
  if (!/\?day=' \+ a\.ffDay/.test(ea)) F.push('F: event-alerts.yml ohne Forex-Factory-Link auf den Tag (ffDay)');
  if (/ff_calendar\.json|Actual not out/.test(ea)) F.push('F: event-alerts.yml schlaegt wieder Actual nach (872: nur der FF-Link)');
  if (!/tgArten.*get\('morning'\)/.test(wf('morning-report.yml'))) F.push('F: morning-report.yml liest tgArten.morning nicht');
  if (!/tgArten.*get\('weekly'\)/.test(wf('weekly-report.yml'))) F.push('F: weekly-report.yml liest tgArten.weekly nicht');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ['morning', 'weekly', 'own', 'price', 'flip'].forEach(k => { if (!html.includes(`id="tgArt_${k}"`)) F.push('F: Einstellungen ohne Schalter ' + k); });
  const b = await chromium.launch();
  for (const [W, H] of [[1280, 900], [390, 844]]) {
    const o = W + 'px';
    const ctx = await b.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' });
    if (GP) await ctx.route(/\/js\/gameplan\.js/, async r => { const res = await r.fetch(); let t = await res.text(); t = t.replace("if(x.tx.trim()&&x.tx.trim()!==kern.tx.trim()){", "if(false){"); r.fulfill({ response: res, body: t }); });
    if (GPI) await ctx.route(/\/index\.html/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('.gzk-ln{left:0;right:96px}', '.gzk-ln{left:0;right:0}') }); });
    if (GPJ) await ctx.route(/\/index\.html/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('grid-template-rows:repeat(2,204px)', 'grid-template-rows:repeat(2,404px)') }); });
    if (GPK) await ctx.route(/\/js\/gpzeit\.js/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('if (r) einpassen(r);', '') }); });
    const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('dialog: ' + d.message()); d.accept(); });
    await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
    await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await wartenBisDatenDa(p);
    await p.evaluate(() => { ['lockScreen', 'introOv'].forEach(x => { const e = document.getElementById(x); if (e) e.remove(); }); document.querySelectorAll('.ov').forEach(m => { m.style.display = 'none'; }); showTab('gameplan'); });
    await p.waitForTimeout(500);
    // Event mit Uhrzeit in der Zukunft fuer USD
    const E = await p.evaluate(() => { const ev = calEvts.filter(e => e.currencies === 'USD' && e.date > todayStr() && /^\d{1,2}:\d{2}$/.test(e.time || '')).sort((a, b) => a.date.localeCompare(b.date))[0]; return ev ? { k: evtDismissKey(ev), d: ev.date, t: ev.time, n: ev.name } : null; });
    if (!E) { F.push(o + ' A: kein kuenftiges USD-Event mit Uhrzeit im Kalender'); await ctx.close(); continue; }
    // A
    await p.evaluate(e => { gpzNeu(e.d, 'USD', e.k); document.getElementById('gpzTx').value = 'WZ eins'; gpzSpeichern(); }, E);
    await p.waitForTimeout(300);
    const A = await p.evaluate(() => (JSON.parse(snap()).gameplans.USD || {}).n || []);
    const lebend = A.filter(x => !x.del);
    if (lebend.length !== 1 || lebend[0].tx !== 'WZ eins' || lebend[0].tm !== E.t || lebend[0].ev !== E.n) F.push(o + ' A: Notiz nicht im Gameplan gespeichert ' + JSON.stringify(lebend));
    for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
      await p.evaluate(([v, d]) => { gpzVariante(v); gpzZeigeTag(d); }, [v, E.d]); await p.waitForTimeout(80);
      const sicht = await p.evaluate(() => { const z = document.getElementById('gpZeit'); return !!z && (/WZ eins/.test(z.textContent) || !!z.querySelector('.gzk-n,.gzt-p,.gzt-cn,.gzt5-k')); });
      if (!sicht) F.push(o + ' A: Notiz in Design ' + v + ' nicht sichtbar');
      if (W < 500) { const ue = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ue > 1) F.push(o + ' G: Design ' + v + ' laeuft ' + ue + ' px ueber die Seite'); }
    }
    // Gameplans nur noch ueber den Knopf -> Fenster mit Liste + Detail
    if (await p.evaluate(() => !!document.querySelector('#gameplanBody .gp-li'))) F.push(o + ' H: Gameplan-Liste steht wieder auf der Seite (872: nur im Fenster)');
    await p.evaluate(() => { gpzVariante('1'); document.querySelector('#gpZeit .gz-gpb').click(); }); await p.waitForTimeout(200);
    const Hh = await p.evaluate(() => ({ auf: getComputedStyle(document.getElementById('mGpListe')).display !== 'none', li: document.querySelectorAll('#gpListeBody .gp-li').length }));
    if (!Hh.auf || Hh.li < 5) F.push(o + ' H: Knopf "Gameplans" oeffnet das Fenster nicht ' + JSON.stringify(Hh));
    await p.evaluate(() => gpWaehle('USD')); await p.waitForTimeout(200);
    if (!(await p.evaluate(() => /WZ eins/.test((document.querySelector('#gpListeBody #gpDetail .gp-box-n') || {}).textContent || '')))) F.push(o + ' A: Notiz fehlt unter "Timeline notes" im Gameplan');
    await p.evaluate(() => closeM('mGpListe'));
    // B
    const B = await p.evaluate(() => eventAlerts.filter(a => a.kind === 'gp').map(a => ({ f: a.fireAt, d: a.ffDay, m: a.msg })));
    const soll = await p.evaluate(e => new Date(e.d + 'T' + e.t + ':00').toISOString(), E);
    if (B.length !== 1 || B[0].f !== soll || !/^[a-z]{3}\d{1,2}\.\d{4}$/.test(B[0].d) || !/WZ eins/.test(B[0].m)) F.push(o + ' B: Telegram-Alarm falsch ' + JSON.stringify(B));
    // C
    await p.evaluate(e => { gpzNeu(e.d, 'USD', e.k); document.getElementById('gpzTx').value = 'WZ zwei'; gpzSpeichern(); }, E);
    await p.waitForTimeout(200);
    const C = await p.evaluate(() => { const g = JSON.parse(snap()).gameplans.USD; return { n: (g.n || []).filter(x => !x.del).map(x => x.tx), h: (g.h || []).filter(x => x.nz).map(x => x.nz.tx), al: eventAlerts.filter(a => a.kind === 'gp').length }; });
    if (C.n.join('|') !== 'WZ zwei') F.push(o + ' C: lebende Notizen ' + JSON.stringify(C.n) + ' statt ["WZ zwei"]');
    if (!C.h.includes('WZ eins')) F.push('C: alter Text "WZ eins" nicht in der History (' + JSON.stringify(C.h) + ')');
    if (C.al !== 1) F.push(o + ' C: ' + C.al + ' Telegram-Alarme statt 1');
    // B2: ohne Haken kein Alarm
    await p.evaluate(() => { const n = gpNotizenAlle()[0]; gpzNotizAuf(n.a, n.id); document.getElementById('gpzTg').checked = false; gpzSpeichern(); });
    if (await p.evaluate(() => eventAlerts.some(a => a.kind === 'gp'))) F.push(o + ' B: Telegram aus, Alarm bleibt');
    // D
    const D = await p.evaluate(async () => {
      const n = gpNotizenAlle()[0]; const fremd = JSON.parse(snap()).gameplans;
      gpzNotizAuf(n.a, n.id); gpzLoeschen();
      const lok = JSON.parse(snap()).gameplans; const m = await import('/js/gameplan.js');
      const z = m.gpVereinen(lok, fremd);
      return { lebend: gpNotizenAlle().length, trash: (research.trash || []).filter(t => t.kind === 'gpnotiz').length, nachAbgleich: (z.USD.n || []).filter(x => !x.del).length };
    });
    if (D.lebend !== 0 || D.trash !== 1 || D.nachAbgleich !== 0) F.push(o + ' D: Loeschen ' + JSON.stringify(D));
    // E
    const Ee = await p.evaluate(() => { gpText('EUR', 'th', 'WZ These'); gpBias('EUR', 'bull'); gpHistAblegen('EUR'); const g = JSON.parse(snap()).gameplans.EUR; return { th: g.th, b: g.b, h: (g.h || []).filter(x => !x.del).map(x => x.th) }; });
    if (Ee.th !== '' || Ee.b !== '' || !Ee.h.includes('WZ These')) F.push(o + ' E: nach "Save to history" ' + JSON.stringify(Ee));
    // (882) nur Werktage: die 9 Designs zeigen Mo-Fr; seit 878 ist z. B. "Services NZ PSI" (So 21:30 UTC) High, der
    // Test legte die Notiz dann auf einen Sonntag und fand sie in keinem Design (bl:0) - bekannte Luecke, die neue
    // Wochen-Zeitleiste in Notes (7 Punkte inkl. Sa/So) schliesst sie.
    // I (873): Notiz genau auf einen High-Impact-Termin legen, dann in jedem Design: Termine sichtbar, kein
    // Termin-Etikett auf einem Notiz-Block (Termin != Notiz, "klar erkennbar was nicht zusammengehoert")
    const HI = await p.evaluate(() => { const ids = syms.map(s => s.id); const wt = d => new Date(d + 'T12:00:00Z').getUTCDay(); const ev = calEvts.filter(e => e.date > todayStr() && wt(e.date) % 6 !== 0 && /^\d{1,2}:\d{2}$/.test(e.time || '') && String(evtImpact(e)).toLowerCase() === 'high' && ids.includes(e.currencies)).sort((a, b) => a.date.localeCompare(b.date))[0];
      if (!ev) return null; gpzNeu(ev.date, ev.currencies, evtDismissKey(ev)); document.getElementById('gpzTx').value = 'WZ hi'; document.getElementById('gpzTg').checked = false; gpzSpeichern(); return ev.date; });
    if (!HI) F.push(o + ' I: kein kuenftiger High-Impact-Termin eines Assets');
    else for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
      await p.evaluate(([v, d]) => { gpzVariante(v); gpzZeigeTag(d); }, [v, HI]); await p.waitForTimeout(60);
      const I = await p.evaluate(() => { const z = document.getElementById('gpZeit'), r = e => e.getBoundingClientRect();
        const rel = [...z.querySelectorAll('.gzk-r,.gzk-chip,.gzt-cc,.gzt-tk,.gzt-hb,.gzt-rz,.gzt5-m em')], bl = [...z.querySelectorAll('.gzk-n,.gzt-p,.gzt-cn,.gzt5-k')];
        let ueber = 0; rel.forEach(a => { const A = r(a); if (!A.width) return; bl.forEach(b => { const B = r(b); if (A.left < B.right - 1 && A.right > B.left + 1 && A.top < B.bottom - 1 && A.bottom > B.top + 1) ueber++; }); });
        return { rel: rel.length, bl: bl.length, ueber }; });
      if (!I.rel || !I.bl) F.push(o + ' I: Design ' + v + ' zeigt Termine/Notizen nicht ' + JSON.stringify(I));
      if (I.ueber) F.push(o + ' I: Design ' + v + ': ' + I.ueber + ' Termin-Etikett(en) liegen auf einer Notiz');
    }
    // J (876): Designs 2-9 passen am iPad ohne Hoch-/Runterscrollen (Karte endet im Fenster) und ohne Querlauf.
    // K (876): nichts abgeschnitten - jede Notiz/jeder Chip liegt ganz in seiner Zelle bzw. im Strahl ("Namen nie gekuerzt").
    if (W > 1000 && HI) for (const [iw, ih] of [[1024, 768], [1180, 820], [820, 1180]]) {
      await p.setViewportSize({ width: iw, height: ih }); await p.waitForTimeout(150);
      for (const v of ['2', '3', '4', '5', '6', '7', '8', '9']) {
        await p.evaluate(([v, d]) => { gpzVariante(v); gpzZeigeTag(d); scrollTo(0, 0); }, [v, HI]); await p.waitForTimeout(60);
        const J = await p.evaluate(() => { const z = document.getElementById('gpZeit'), q = z.getBoundingClientRect(), g = z.querySelector('.gzt');
          const box = e => e.closest('.gzt-fit') || e.closest('.gzt3-s,.gzt4-s,.gzt2-oben') || g;
          const ab = [...z.querySelectorAll('.gzt-p,.gzt-cn,.gzt5-k,.gzt-cc,.gzt-mehr,.gzt-rz')].filter(e => e.getBoundingClientRect().width).filter(e => { const a = e.getBoundingClientRect(), c = box(e).getBoundingClientRect();
            return a.left < c.left - 1 || a.right > c.right + 1 || a.top < c.top - 1 || a.bottom > c.bottom + 1; }).map(e => e.textContent.trim().slice(0, 30));
          return { unten: Math.round(q.bottom), h: innerHeight, quer: Math.max(z.scrollWidth - z.clientWidth, document.documentElement.scrollWidth - innerWidth), ab }; });
        if (J.unten > J.h) F.push(`J: ${iw}x${ih} Design ${v}: Karte endet bei ${J.unten} px, Fenster ${J.h} px (Hoch-/Runterscrollen)`);
        if (J.quer > 1) F.push(`J: ${iw}x${ih} Design ${v}: ${J.quer} px Querlauf`);
        if (J.ab.length) F.push(`K: ${iw}x${ih} Design ${v}: abgeschnitten ${JSON.stringify(J.ab.slice(0, 3))}`);
      }
    }
    if (W > 1000) await p.setViewportSize({ width: W, height: H });
    if (err.length) F.push(o + ' Fehler: ' + err.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  if (GPJ) { const ok = F.some(f => /^J: 1024x768 Design 7: Karte endet/.test(f)); console.log(ok ? 'gpzeit --gegenprobe-j: ok (zu hohes Design 7 gemeldet)' : 'gpzeit --gegenprobe-j: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (GPK) { const ok = F.some(f => /^K: .*abgeschnitten/.test(f)); console.log(ok ? 'gpzeit --gegenprobe-k: ok (ohne Einpassen abgeschnittener Text gemeldet)' : 'gpzeit --gegenprobe-k: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (GPI) { const ok = F.some(f => / I: Design 1: /.test(f)); console.log(ok ? 'gpzeit --gegenprobe-i: ok (Notiz-Spur ueber den Terminen gemeldet)' : 'gpzeit --gegenprobe-i: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (GP) { const ok = F.some(f => /^C: alter Text/.test(f)); console.log(ok ? 'gpzeit --gegenprobe: ok (Ueberschreiben ohne History gemeldet)' : 'gpzeit --gegenprobe: FEHLER\n  ' + F.join('\n  ')); process.exit(ok ? 0 : 1); }
  if (F.length) { console.log('gpzeit: ' + F.length + ' Befund(e)\n  ' + F.join('\n  ')); process.exit(1); }
  console.log('gpzeit: ok (Notiz ueber das Fenster in 9 Varianten + Gameplan, Fenster Gameplans, Telegram zur Event-Zeit, Ueberschreiben -> History, Loeschen mit Grabstein, Ablegen leert Felder, 5 Schalter in App + Workflows, 390 px, iPad ohne Hoch-/Runterscrollen, nichts abgeschnitten)');
})().catch(e => { console.log('gpzeit: ABBRUCH ' + e.message); process.exit(1); });
