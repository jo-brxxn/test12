// ── IMPACT = SCORE, JEDER INDIKATOR IM KALENDER (2026-12-09) ──────────────────────────────────────────
//
// Nutzer 2026-12-09: "im Minikalender soll bitte jeder Indikator drin stehen. Aber alle Indikatoren, die in den
// Score mit einfliessen, die sollen als High Impact News gekennzeichnet sein. Alle Indikatoren, die es nicht sind,
// sollen als Medium ... Und checken wirklich nochmal ueberall, dass die Countdowns stimmen und richtig verbunden
// sind". Rueckfragen: Zinsentscheid-Sitzung (Statement, Pressekonferenz, Projektionen) = High; China "Je Asset".
// Gemessen vorher: High = grobes Muster ueber alle Waehrungen (USD "CPI-W", "PPI Machinery Manufacturing" High),
// 63 Indikator-Termine fehlten im Kalender (TradingView fuehrt sie nur als Low).
// Geprueft:
//   S  Workflow: Schritt "Add indicator releases" (tools/kalender-ind.mjs) + Probe mit nachgebauten Daten:
//      fehlender Release wird angehaengt (mit ind), ein vorhandener FF-Release desselben Tages nur markiert
//   A  App (synthetische Termine, relativ zu heute): Score-Zeile High, Nebenreihe am selben Tag Medium, Fed-Statement
//      am Zinstag High, Fed-Rede Medium, China Retail Sales bei AUD High + im AUD-Kalender, bei USD Medium; nie "low"
//   B  Tagesfarbe im Monatsraster: nur Medium -> im, High dabei -> ih
//   C  Verbindung: jeder exakte Countdown (<= 35 Tage) einer Score-Zeile liegt im Kalender des Assets auf einem
//      High-Termin desselben Tages (alle Assets, echte Daten)
//   node check/impactscore.js [--gegenprobe]   (evtImpact wie vorher: Muster ueber alle Waehrungen -> A rot)
const PW = process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright';
const URL = process.env.CHECK_URL || 'http://127.0.0.1:8935/index.html';
const { chromium } = require(PW);
const { wartenBisDatenDa } = require('./warten.js');
const fs = require('fs'), path = require('path');
const GP = process.argv.includes('--gegenprobe');
const ROOT = path.join(__dirname, '..');
const F = []; const fail = (t, x) => F.push(`${t}: ${x}`);

(async () => {
  // ── S ──
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/update-ff-calendar.yml'), 'utf8');
  if (!/name: Add indicator releases -> ff_calendar\.json[\s\S]{0,200}node tools\/kalender-ind\.mjs/.test(wf)) fail('S', 'Workflow-Schritt "Add indicator releases" fehlt');
  if (!/fs\.writeFileSync\("ind_kal_tmp\.json"/.test(wf)) fail('S', 'ind_data-Schritt uebergibt die Releases nicht (ind_kal_tmp.json)');
  if (wf.indexOf('ind_kal_tmp.json",JSON') > wf.indexOf('node tools/kalender-ind.mjs')) fail('S', 'kalender-ind laeuft vor dem ind_data-Schritt');
  try {
    const { indInKalender } = await import(path.join(ROOT, 'tools/kalender-ind.mjs'));
    const cal = [
      { title: 'Final CPI y/y', country: 'EUR', date: '2027-03-17T05:00:00-05:00', impact: 'Low', forecast: '', previous: '2.1%' },
      { title: 'Business NZ PMI', country: 'NZD', date: '2027-03-10T21:30:00.000Z', impact: 'Medium', src: 'tv' }
    ];
    const kal = [
      { title: 'Inflation Rate YoY Final', country: 'EUR', date: '2027-03-17T10:00:00.000Z', forecast: '', previous: '2.1%', actual: '', ind: ['CPI (Headline)'] },
      { title: 'Business NZ PMI', country: 'NZD', date: '2027-03-10T21:30:00.000Z', forecast: '', previous: '', actual: '55', ind: ['Manufacturing PMI'] },
      { title: 'Services NZ PSI', country: 'NZD', date: '2027-03-13T21:30:00.000Z', forecast: '', previous: '', actual: '', ind: ['Services PMI'] }
    ];
    const r = indInKalender(cal, kal);
    const psi = cal.find(e => e.title === 'Services NZ PSI');
    if (r.neu !== 1 || !psi || !(psi.ind || []).includes('Services PMI')) fail('S', `fehlender Release nicht angehaengt (neu ${r.neu})`);
    if (!(cal[0].ind || []).includes('CPI (Headline)') || cal.some(e => e.title === 'Inflation Rate YoY Final')) fail('S', 'FF-Release desselben Tages nicht erkannt (Dopplung statt Markierung)');
    if (cal[1].actual !== '55') fail('S', 'fehlendes Actual nicht nachgetragen');
  } catch (e) { fail('S', 'tools/kalender-ind.mjs: ' + e.message); }

  // ── A/B/C ──
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  if (GP) await p.route(/\/js\/calendar\.js/, async r => {
    const res = await r.fetch(); let t = await res.text();
    t = t.replace("return evtIstScoreHigh(ev,symId)?'high':'medium';", "return /cpi|ppi|rate|retail|pmi|statement/i.test(ev.name)?'high':(ev.impact||'medium');");
    r.fulfill({ status: 200, contentType: 'application/javascript', body: t });
  });
  const perr = []; p.on('pageerror', e => perr.push(String(e)));
  await p.addInitScript(() => { try { localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto(URL); await wartenBisDatenDa(p);
  // C zuerst, auf den echten Daten
  const c = await p.evaluate(() => {
    const out = [], heute = todayStr(), bis = dateAddStr(heute, 35);
    syms.forEach(s => {
      const evs = getSymEventsAll(s.id);
      (s.rubrics || []).forEach(rub => ((rub && rub.indicators) || []).forEach(ind => {
        let nt = null; try { nt = indNextTermin(s.id, ind); } catch (e) { }
        if (!nt || !nt.ev || !nt.ev.date || nt.ev.date < heute || nt.ev.date > bis) return;
        if (!evs.some(e => e.date === nt.ev.date && evtIstScoreHigh(e, s.id))) {
          // nur Zeilen, die zaehlen (Anzeige-Zeilen brauchen keinen roten Tag)
          const reg = Object.values(impRegeln(s.id));
          const base = stripPeriodSuffix(ind.name).base;
          if (reg.some(g => g.keys.has(base))) out.push(`${s.id} ${ind.name} -> ${nt.ev.date} (${nt.ev.name})`);
        }
      }));
    });
    return out;
  });
  if (c.length) fail('C', `${c.length} Countdown(s) ohne roten Kalendertag, z. B. ${c.slice(0, 6).join(' | ')}`);

  const a = await p.evaluate(() => {
    const d = dateAddStr(todayStr(), 6), alt = calEvts;
    const mk = (name, ccy, extra) => Object.assign({ id: 'imp-' + name + ccy, name, date: d, time: '13:30', currencies: ccy, impact: 'high', forecast: '', previous: '', actual: '', src: 'ff' }, extra || {});
    const t = [mk('CPI y/y', 'USD', { ind: ['CPI (Headline)'] }), mk('CPI-W', 'USD'), mk('Fed Interest Rate Decision', 'USD'),
      mk('FOMC Statement', 'USD'), mk('FOMC Member Waller Speaks', 'USD'), mk('Retail Sales YoY', 'CNY', { ind: ['China Retail Sales'] })];
    calEvts = alt.filter(e => e.date !== d).concat(t);
    const imp = (n, id) => evtImpact(t.find(e => e.name === n), id);
    const r = {
      cpi: imp('CPI y/y', 'USD'), cpiw: imp('CPI-W', 'USD'), stmt: imp('FOMC Statement', 'USD'), rede: imp('FOMC Member Waller Speaks', 'USD'),
      chinaAud: imp('Retail Sales YoY', 'AUD'), chinaUsd: imp('Retail Sales YoY', 'USD'),
      chinaImAud: getSymEventsAll('AUD').some(e => e.name === 'Retail Sales YoY' && e.date === d),
      low: alt.filter(e => e.src).some(e => evtImpact(e) === 'low')
    };
    // B: Tag nur mit Medium, dann mit High - Klasse im Monatsraster der USD-Seite
    const zelle = () => { const h = assetMonthCalHtml(syms.find(s => s.id === 'USD'), true); const m = h.match(new RegExp('<button class="([^"]*)"[^>]*onclick="[^"]*' + d + '[^"]*"')); return m ? m[1] : ''; };
    const merk = calHighOnly; setCalHighOnlyVal(false);
    calEvts = alt.filter(e => e.date !== d).concat([mk('FOMC Member Waller Speaks', 'USD')]);
    r.zMed = zelle();
    calEvts = alt.filter(e => e.date !== d).concat(t);
    r.zHigh = zelle();
    // High NICHT als erster Termin des Tages (Fehler 2026-12-11: map(evtImpact) gab den Index als Asset weiter)
    calEvts = alt.filter(e => e.date !== d).concat([mk('FOMC Member Waller Speaks', 'USD'), mk('CPI-W', 'USD'), t[0]]);
    r.zHigh2 = zelle();
    setCalHighOnlyVal(merk); calEvts = alt;
    return r;
  });
  if (a.cpi !== 'high') fail('A', `Score-Zeile (USD CPI y/y) ist ${a.cpi}, nicht high`);
  if (a.cpiw !== 'medium') fail('A', `Nebenreihe USD CPI-W ist ${a.cpiw}, nicht medium`);
  if (a.stmt !== 'high') fail('A', `FOMC Statement am Zinstag ist ${a.stmt}, nicht high`);
  if (a.rede !== 'medium') fail('A', `Fed-Rede ist ${a.rede}, nicht medium`);
  if (a.chinaAud !== 'high') fail('A', `China Retail Sales bei AUD ist ${a.chinaAud}, nicht high`);
  if (a.chinaUsd !== 'medium') fail('A', `China Retail Sales bei USD ist ${a.chinaUsd}, nicht medium`);
  if (!a.chinaImAud) fail('A', 'China Retail Sales fehlt im AUD-Kalender');
  if (a.low) fail('A', 'Feed-Termin mit Impact "low" - es gibt nur High und Medium');
  if (!/\bim\b/.test(a.zMed) || /\bih\b/.test(a.zMed)) fail('B', `Tag nur mit Medium: Klasse "${a.zMed}" statt im`);
  if (!/\bih\b/.test(a.zHigh)) fail('B', `Tag mit High: Klasse "${a.zHigh}" statt ih`);
  if (!/\bih\b/.test(a.zHigh2)) fail('B', `High als dritter Termin des Tages: Klasse "${a.zHigh2}" statt ih`);
  if (perr.length) fail('A', 'Seitenfehler: ' + perr[0]);
  await b.close();
  if (F.length) { console.log('IMPACT/SCORE: ' + F.length + ' Befund(e)'); F.forEach(x => console.log('  ' + x)); process.exit(GP ? 0 : 1); }
  if (GP) { console.log('GEGENPROBE FEHLGESCHLAGEN: Waechter blieb gruen'); process.exit(1); }
  console.log('impactscore: High = Score-Zeile/Zinssitzung je Asset, sonst Medium; jeder Countdown auf rotem Kalendertag');
})();
