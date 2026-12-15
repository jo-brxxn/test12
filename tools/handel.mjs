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
// Datum: Veroeffentlichung der Quelle (RBA "Publication date", BoJ "Last update"), sonst der Tag, an dem dieser
// Lauf den neuen Monat zuerst sah (bleibt Lauf fuer Lauf stehen). Historie = Ende des Bezugszeitraums (datumArt "ref").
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

const QUELLEN = {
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

function eintrag(r, alt) {
  const map = {};
  r.pts.forEach(([ym, v]) => { map[ym] = pct(v); });
  const yms = Object.keys(map).sort();
  if (!yms.length) return null;
  const neu = yms[yms.length - 1], vor = yms[yms.length - 2];
  const altOk = alt && alt.source === r.quelle;
  // Release: die Quelle nennt ihn; sonst der erste Lauf, der den Zeitraum sah
  const datum = r.pub && r.pub <= heute ? (altOk && alt.ref === neu && alt.date ? alt.date : r.pub) : (altOk && alt.ref === neu && alt.date ? alt.date : heute);
  return {
    actual: map[neu], forecast: null, previous: vor ? map[vor] : null, date: datum,
    event: r.event, period: r.art, source: r.quelle, ref: neu, datumArt: 'ref',
    history: yms.slice(-4).map(ym => [ym === neu ? datum : mEnde(ym), map[ym]]),
    historyFull: yms.map(ym => [mEnde(ym), map[ym], null]),
  };
}

const out = PROBE ? {} : JSON.parse(fs.readFileSync('ind_data.json', 'utf8'));
let alt = {};
try { alt = JSON.parse(fs.readFileSync('hd_prev.json', 'utf8')); } catch (e) {}
for (const [schl, holen] of Object.entries(QUELLEN)) {
  const [ccy, ind] = schl.split('|'), vorher = alt[ccy] && alt[ccy][ind];
  try {
    const r = await holen();
    const e = eintrag(r, vorher);
    if (!e) throw new Error('kein Eintrag');
    console.log(`[hd] ${ccy} ${ind} ${e.actual} (${e.ref}, vorher ${e.previous}, Release ${e.date}, ${e.historyFull.length} Punkte)${r.code || ''}`);
    if (PROBE) console.log('     letzte 4:', JSON.stringify(e.historyFull.slice(-4)));
    else (out[ccy] = out[ccy] || {})[ind] = e;
  } catch (err) {
    console.log(`[hd] ${ccy} ${ind}: ${err.message}` + (vorher ? ` - letzter Stand bleibt (${vorher.actual}, ${vorher.date})` : ' - kein Vorstand'));
    if (!PROBE && vorher) (out[ccy] = out[ccy] || {})[ind] = vorher;
  }
}
if (!PROBE) fs.writeFileSync('ind_data.json', JSON.stringify(out));
