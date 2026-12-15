// ══ ROHSTOFFPREISE + TERMS OF TRADE AUS DEN QUELLEN DER ZENTRALBANKEN (seit 2026-12-15) ═══════════════
// Nutzer 2026-12-15: "ersetzt Oel und was dann noch da ist beim CAD, um Rohstoffe zu tracken, durch diesen
// BCPI und binde den auch so in den Score an, dass er das gleiche Gewicht hat. Nach diesen Terms of Trade auf
// jeden Fall auch bei JPY rein. Und AUD". Gemessen per Sonde (probe-handel.yml, 2026-12-15):
//   CAD  Commodity Price Index  BoC Valet, Gruppe BCPI_MONTHLY, Reihe M.BCPI (Total, USD, 1972=100), ab 01/1972
//                               -> Veraenderung zum Vormonat in %
//   AUD  Terms of Trade         RBA-Tabelle H1, Reihe GOPITT (Index, quartalsweise, aus den ABS National Accounts),
//                               ab Q3/1959 -> Veraenderung zum Vorquartal in %
//   JPY  Terms of Trade         BoJ stat-search pr01_m_1: Export Price Index / yen basis (All commodities) geteilt
//                               durch Import Price Index / yen basis (All commodities), ab 01/1960 -> Veraenderung
//                               des Verhaeltnisses zum Vormonat in %. Die BoJ veroeffentlicht kein eigenes Verhaeltnis;
//                               es ist der Quotient zweier veroeffentlichter Indizes (Regel 4: nichts geschaetzt).
// ── RELEASE-TAGE, KALENDER, HISTORIE (917, Nutzer 2026-12-15: "wenn du einen Indikator einbaust, der auch in den
// Score zaehlt, dann muss er auch in jedem Kalender zu finden sein ... Er muss ueberall, auch in der Historie"):
//   JPY  Die Export-/Importpreisindizes erscheinen in DERSELBEN BoJ-Veroeffentlichung wie der CGPI (TV "PPI MoM",
//        23:50 UTC). Release eines Monats = der erste JPY-"PPI MoM"-Termin 1..45 Tage nach Monatsende (cal_hist +
//        ff_calendar). Gemessen 2026-12-15: BoJ "Last update" 2026/12/10 (JST) = TV-Termin 09.12. 23:50 UTC.
//   AUD  GOPITT stammt aus den ABS National Accounts = derselbe Release wie TV "GDP Growth Rate QoQ". Release eines
//        Quartals = der erste AUD-GDP-q/q-Termin 1..100 Tage nach Quartalsende.
//   CAD  Die BoC nennt keinen festen Tag fuer den Monats-BCPI, und TVs CAD "Commodity Prices YoY" ist NICHT dieselbe
//        Reihe (gemessen 2026-12-15: TV Sep 27 %, BCPI Sep in USD 23,3 %, in CAD umgerechnet 24,5 %). Release = der
//        Lauf, der den neuen Monat zuerst sieht (nur wenn der Vorstand den Vormonat hatte - sonst unbekannt, Regel 4).
// Ausgabe je Reihe: Historie mit Release-Tagen (JPY/AUD, ab Beginn von cal_hist; CAD Bezugsmonat, datumArt "ref"),
// next/nextEvent aus ff_calendar, eigene Kalenderzeilen in ff_calendar.json (naechster Termin + letzte Tage) und
// cal_hist/<Jahr>.json (jeder Release) - der Titel trifft das Muster in js/event-matchers.js.
// Aufruf: node tools/handel.mjs [--probe]   (--probe: nur ausgeben). Vorstand aus hd_prev.json (= HEAD:ind_data.json).
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const PROBE = process.argv.includes('--probe');
const heute = new Date().toISOString().slice(0, 10);
const pct = v => (Math.round(v * 10) / 10).toFixed(1) + '%';
const mEnde = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const MON = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };

async function hol(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return await r.text();
}
// Aenderung in % zwischen aufeinanderfolgenden Punkten [[ym, Stand], ...] -> [[ym, %], ...]
const aenderung = lv => lv.slice(1).map(([ym, v], i) => [ym, (v / lv[i][1] - 1) * 100]).filter(([, v]) => isFinite(v));

// Kalender: Archiv (cal_hist, [utc, ccy, titel, wichtigkeit, actual, forecast, previous]) + ff_calendar.json
const ARCHIV = [];
try { fs.readdirSync('cal_hist').filter(f => /^\d{4}\.json$/.test(f)).forEach(f => { const d = JSON.parse(fs.readFileSync('cal_hist/' + f, 'utf8')); (d.ev || []).forEach(z => ARCHIV.push({ t: Date.parse(z[0]), ccy: z[1], titel: z[2] })); }); } catch (e) {}
let KAL = [];
try { KAL = JSON.parse(fs.readFileSync('ff_calendar.json', 'utf8')); if (!Array.isArray(KAL)) KAL = []; } catch (e) { KAL = []; }
// 924: + "next" der Feed-Reihen (ind_data.json und Vorstand). Der Schritt "Add indicator releases" laeuft erst NACH
// diesem Skript - ohne das fehlte JPY ToT der naechste PPI-Termin (13.01.2027 stand nur als Feed-next da).
const FEEDNEXT = [];
['ind_data.json', 'hd_prev.json'].forEach(f => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); Object.keys(d).forEach(ccy => { const x = d[ccy]; if (!x || typeof x !== 'object' || /^_/.test(ccy)) return; Object.values(x).forEach(e => { if (e && e.next && (e.nextEvent || e.event)) FEEDNEXT.push({ t: Date.parse(e.next), ccy, titel: e.nextEvent || e.event }); }); }); } catch (e) {} });
const termine = (ccy, re) => {
  const m = new Map();
  ARCHIV.concat(KAL.map(e => ({ t: Date.parse(e.date), ccy: e.country, titel: e.title })), FEEDNEXT).forEach(e => {
    if (e.ccy === ccy && isFinite(e.t) && re.test(String(e.titel || '').trim())) m.set(e.t, e.t);
  });
  return [...m.values()].sort((a, b) => a - b);
};
// Release des Bezugszeitraums ym (Monat bzw. letzter Quartalsmonat): erster Termin 1..maxTage nach dessen Ende
const releaseVon = (tage, ym, maxTage) => { const ende = Date.parse(mEnde(ym) + 'T23:59:59Z'); return tage.find(t => t > ende && t - ende <= maxTage * 864e5) || null; };
const PARTNER = {
  'JPY|Terms of Trade': { re: /^ppi (mom|yoy|m\/m|y\/y)$/i, max: 45, titel: 'Terms of Trade MoM' },
  'AUD|Terms of Trade': { re: /^gdp (growth rate qoq|q\/q)$/i, max: 100, titel: 'Terms of Trade QoQ' },
  'CAD|Commodity Price Index': { re: null, titel: 'BoC Commodity Price Index MoM' },
  // 918: SPPI - TV fuehrt den Termin seit 10/2026 selbst ("Services PPI YoY", 23:50 UTC), also keine eigene Zeile;
  // Historie bleibt Bezugsmonat (TV kennt nur 2 Termine), nur der juengste Wert traegt den Release-Tag.
  'JPY|Services Inflation': { re: /^services (ppi|producer price index) (yoy|y\/y)$/i, max: 45, titel: null, refHist: true },
};

const QUELLEN = {
  // 918 (Nutzer: "Services Inflation ... komplett veraltet ... reparier das"): BoJ SPPI, Tabelle pr02_m_1, Reihe
  // PR02'PRCS20_5200000000% "[Basic grouping index] All items/ Year-on-year change" (gemessen 15.12.: 10/2026 4,2 %,
  // Update 2026/11/25 = TV "Services PPI YoY" 24.11. 23:50 UTC 4,2 %). Vorher nur der Startwert 02/2026.
  'JPY|Services Inflation': async () => {
    const h = await hol('https://www.stat-search.boj.or.jp/ssi/mtshtml/pr02_m_1_en.html');
    const zeilen = [...h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(x => x[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()));
    const codes = zeilen.find(z => z[0] === 'Series code') || [];
    const i = codes.indexOf("PR02'PRCS20_5200000000%");
    if (i < 1) throw new Error('BoJ pr02_m_1: SPPI All items y/y fehlt');
    const upd = (zeilen.find(z => z[0] === 'Last update') || [])[i] || '';
    const pub = /^\d{4}\/\d\d\/\d\d$/.test(upd) ? upd.replace(/\//g, '-') : null;
    const pts = [];
    zeilen.forEach(z => { const m = (z[0] || '').match(/^(\d{4})\/(\d\d)$/); const v = Number(z[i]); if (m && z[i] !== '' && z[i] !== 'ND' && isFinite(v)) pts.push([`${m[1]}-${m[2]}`, v]); });
    if (pts.length < 24) throw new Error('BoJ SPPI: nur ' + pts.length + ' Monate');
    return { quelle: 'boj', event: 'Services PPI YoY (BoJ SPPI)', art: 'y/y', pub, pts, code: ` SPPI ${pts.length} Monate, letzter ${pts[pts.length - 1].join(' ')}, Update ${pub}` };
  },
  'CAD|Commodity Price Index': async () => {
    const j = JSON.parse(await hol('https://www.bankofcanada.ca/valet/observations/group/BCPI_MONTHLY/json'));
    const lv = (j.observations || []).map(o => [String(o.d).slice(0, 7), Number(o['M.BCPI'] && o['M.BCPI'].v)]).filter(([ym, v]) => /^\d{4}-\d\d$/.test(ym) && v > 0);
    if (lv.length < 24) throw new Error('BoC BCPI: nur ' + lv.length + ' Monate');
    return { quelle: 'boc', event: 'BoC Commodity Price Index (BCPI) MoM', art: 'm/m', pts: aenderung(lv), code: ` M.BCPI ${lv.length} Monate, letzter Stand ${lv[lv.length - 1].join(' ')}` };
  },
  'AUD|Terms of Trade': async () => {
    const l = (await hol('https://www.rba.gov.au/statistics/tables/csv/h1-data.csv')).split(/\r?\n/);
    const zeile = p => (l.find(x => x.startsWith(p)) || '').split(',');
    const id = zeile('Series ID'), i = id.indexOf('GOPITT');
    if (i < 1) throw new Error('RBA H1: Reihe GOPITT fehlt');
    const pubT = zeile('Publication date')[1] || '', pm = pubT.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    const pub = pm ? `${pm[3]}-${MON[pm[2].toLowerCase()]}-${pm[1].padStart(2, '0')}` : null;
    const lv = [];
    l.forEach(x => {
      const c = x.split(','), m = (c[0] || '').match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
      const v = m ? Number(c[i]) : NaN;
      if (m && c[i] !== '' && v > 0) lv.push([`${m[3]}-${m[2]}`, v]);
    });
    if (lv.length < 24) throw new Error('RBA H1: nur ' + lv.length + ' Quartale');
    return { quelle: 'rba', event: 'Terms of Trade QoQ (RBA H1 / ABS)', art: 'q/q', pub, pts: aenderung(lv), code: ` GOPITT ${lv.length} Quartale, letzter Stand ${lv[lv.length - 1].join(' ')}, Pub ${pub}` };
  },
  'JPY|Terms of Trade': async () => {
    const h = await hol('https://www.stat-search.boj.or.jp/ssi/mtshtml/pr01_m_1_en.html');
    const zeilen = [...h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(x => x[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()));
    const namen = zeilen.find(z => z[0] === 'Name of time-series') || [];
    const ex = namen.indexOf('[Export Price Index / yen basis] All commodities'), im = namen.indexOf('[Import Price Index / yen basis] All commodities');
    if (ex < 1 || im < 1) throw new Error('BoJ pr01_m_1: Export-/Importpreisindex (Yen) fehlt');
    const upd = (zeilen.find(z => z[0] === 'Last update') || [])[ex] || '';
    const pub = /^\d{4}\/\d\d\/\d\d$/.test(upd) ? upd.replace(/\//g, '-') : null;
    const lv = [];
    zeilen.forEach(z => { const m = (z[0] || '').match(/^(\d{4})\/(\d\d)$/); const a = Number(z[ex]), b = Number(z[im]); if (m && a > 0 && b > 0) lv.push([`${m[1]}-${m[2]}`, a / b * 100]); });
    if (lv.length < 24) throw new Error('BoJ: nur ' + lv.length + ' Monate');
    return { quelle: 'boj', event: 'Terms of Trade MoM (BoJ export ÷ import prices, yen)', art: 'm/m', pub, pts: aenderung(lv), code: ` ${lv.length} Monate, letztes Verhaeltnis ${lv[lv.length - 1][0]} ${lv[lv.length - 1][1].toFixed(2)}, Update ${pub}` };
  },
};

function eintrag(r, alt, schl) {
  const map = {};
  r.pts.forEach(([ym, v]) => { map[ym] = pct(v); });
  const yms = Object.keys(map).sort();
  if (!yms.length) return null;
  const neu = yms[yms.length - 1], vor = yms[yms.length - 2];
  const altOk = alt && alt.source === r.quelle;
  const pa = PARTNER[schl] || {};
  const tage = pa.re ? termine(schl.split('|')[0], pa.re) : null;
  const iso = t => new Date(t).toISOString();
  if (tage && pa.refHist) {
    // JPY SPPI: Historie = Bezugsmonat (datumArt "ref"), juengster Wert am Kalendertermin (sonst BoJ "Last update")
    const t = releaseVon(tage, neu, pa.max);
    const datum = t ? iso(t).slice(0, 10) : (r.pub && r.pub <= heute ? r.pub : mEnde(neu));
    const nx = tage.find(x => x > Date.now() && (!t || x > t));
    return {
      actual: map[neu], forecast: null, previous: vor ? map[vor] : null, date: datum,
      event: r.event, period: r.art, source: r.quelle, ref: neu, datumArt: 'ref',
      ...(nx ? { next: iso(nx), nextEvent: 'Services PPI YoY' } : {}),
      history: yms.slice(-4).map(ym => [ym === neu ? datum : mEnde(ym), map[ym]]),
      historyFull: yms.map(ym => [ym === neu ? datum : mEnde(ym), map[ym], null]),
      _rel: [],
    };
  }
  if (tage) {
    // JPY/AUD: jeder Wert am Tag seines Releases (Termin des Partner-Releases, belegt - siehe Kopf)
    const rel = {};
    yms.forEach(ym => { const t = releaseVon(tage, ym, pa.max); if (t) rel[ym] = t; });
    const mit = yms.filter(ym => rel[ym]);
    if (!rel[neu]) throw new Error('kein Release-Termin fuer ' + neu + ' im Kalender (' + tage.length + ' Termine)');
    const nx = tage.find(t => t > Date.now() && t > rel[neu]);
    return {
      actual: map[neu], forecast: null, previous: vor ? map[vor] : null, date: iso(rel[neu]).slice(0, 10),
      event: r.event, period: r.art, source: r.quelle, ref: neu, datumArt: 'release',
      ...(nx ? { next: iso(nx), nextEvent: pa.titel } : {}),
      history: mit.slice(-4).map(ym => [iso(rel[ym]).slice(0, 10), map[ym]]),
      historyFull: mit.map(ym => [iso(rel[ym]).slice(0, 10), map[ym], null]),
      _rel: mit.map((ym, i) => ({ t: rel[ym], actual: map[ym], previous: i ? map[mit[i - 1]] : (yms[yms.indexOf(ym) - 1] ? map[yms[yms.indexOf(ym) - 1]] : '') })),
    };
  }
  // CAD: Release nur, wenn dieser Lauf den Wechsel des Bezugsmonats gesehen hat (Vorstand = Vormonat)
  let datum = null, gesehen = null;
  if (altOk && alt.ref === neu && alt.gesehen) { datum = alt.date; gesehen = alt.gesehen; }
  else if (altOk && alt.ref === vor) { gesehen = new Date().toISOString(); datum = gesehen.slice(0, 10); }
  else if (r.pub && r.pub <= heute) datum = r.pub;
  if (!datum) datum = mEnde(neu);   // Release unbekannt: Ende des Bezugsmonats (datumArt "ref"), kein geschaetzter Tag
  return {
    actual: map[neu], forecast: null, previous: vor ? map[vor] : null, date: datum,
    event: r.event, period: r.art, source: r.quelle, ref: neu, datumArt: 'ref', ...(gesehen ? { gesehen } : {}),
    history: yms.slice(-4).map(ym => [ym === neu ? datum : mEnde(ym), map[ym]]),
    historyFull: yms.map(ym => [mEnde(ym), map[ym], null]),
    _rel: gesehen ? [{ t: Date.parse(gesehen), actual: map[neu], previous: vor ? map[vor] : '' }] : [],
  };
}

// Eigene Kalenderzeilen: ff_calendar.json (naechster Termin + Releases der letzten 3 Tage) und cal_hist (jeder Release)
function kalender(ccy, ind, e, src) {
  const pa = PARTNER[ccy + '|' + ind];
  if (!pa || !pa.titel) return { ff: 0, ar: 0 };
  const titel = pa.titel, rel = e._rel || [];
  let ff = 0, ar = 0;
  const kal = KAL.filter(x => !(x.country === ccy && x.title === titel));
  const jetzt = Date.now();
  rel.filter(x => x.t >= jetzt - 3 * 864e5).forEach(x => { kal.push({ title: titel, country: ccy, date: new Date(x.t).toISOString(), impact: 'Medium', forecast: '', previous: x.previous || '', actual: x.actual, src, ind: [ind] }); ff++; });
  if (e.next) { kal.push({ title: titel, country: ccy, date: e.next, impact: 'Medium', forecast: '', previous: e.actual || '', actual: '', src, ind: [ind] }); ff++; }
  kal.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  KAL = kal;
  const jahre = {};
  rel.forEach(x => { const z = new Date(x.t).toISOString().slice(0, 16) + 'Z'; (jahre[z.slice(0, 4)] = jahre[z.slice(0, 4)] || []).push([z, ccy, titel, 0, x.actual, '', x.previous || '']); });
  Object.entries(jahre).forEach(([y, zs]) => {
    const f = 'cal_hist/' + y + '.json';
    let d = null; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (err) { d = null; }
    if (!d || !Array.isArray(d.ev)) return;   // nur in vorhandene Jahre (das Archiv legt der Kalender-Schritt an)
    const m = new Map(d.ev.filter(z => !(z[1] === ccy && z[2] === titel)).map(z => [z[0] + '|' + z[1] + '|' + z[2], z]));
    zs.forEach(z => { m.set(z[0] + '|' + z[1] + '|' + z[2], z); ar++; });
    const neuEv = [...m.values()].sort((p, q) => p[0].localeCompare(q[0]));
    if (JSON.stringify(neuEv) !== JSON.stringify(d.ev)) { d.ev = neuEv; if (!PROBE) fs.writeFileSync(f, JSON.stringify(d)); }
  });
  return { ff, ar };
}

const out = PROBE ? {} : JSON.parse(fs.readFileSync('ind_data.json', 'utf8'));
let alt = {};
try { alt = JSON.parse(fs.readFileSync('hd_prev.json', 'utf8')); } catch (e) {}
for (const [schl, holen] of Object.entries(QUELLEN)) {
  const [ccy, ind] = schl.split('|'), vorher = alt[ccy] && alt[ccy][ind];
  try {
    const r = await holen();
    const e = eintrag(r, vorher, schl);
    if (!e) throw new Error('kein Eintrag');
    const k = kalender(ccy, ind, e, r.quelle);
    delete e._rel;
    console.log(`[hd] ${ccy} ${ind} ${e.actual} (${e.ref}, vorher ${e.previous}, Release ${e.date}, next ${e.next || '-'}, ${e.historyFull.length} Punkte, Kalender ${k.ff} + Archiv ${k.ar})${r.code || ''}`);
    if (PROBE) console.log('     letzte 4:', JSON.stringify(e.historyFull.slice(-4)));
    else (out[ccy] = out[ccy] || {})[ind] = e;
  } catch (err) {
    console.log(`[hd] ${ccy} ${ind}: ${err.message}` + (vorher ? ` - letzter Stand bleibt (${vorher.actual}, ${vorher.date})` : ' - kein Vorstand'));
    if (!PROBE && vorher) (out[ccy] = out[ccy] || {})[ind] = vorher;
  }
}
if (!PROBE) { fs.writeFileSync('ind_data.json', JSON.stringify(out)); fs.writeFileSync('ff_calendar.json', JSON.stringify(KAL)); }
