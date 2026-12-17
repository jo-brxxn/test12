// Sonde neue Aktien (2026-12-17): liefern TradingView (live) und Yahoo (3 Jahre Tageskurse, 1h fuer 4H-Trend,
// 10 Jahre Monatskurse fuer Saisonalitaet) jede neue Aktie in USD? Schreibt NICHTS.
// Nutzer 2026-12-17: "noch deutlich mehr Aktien ... Chip-Hersteller ... Financials, also Banken ... Raumindustrie".
// Pflicht-Checkliste docs/neues-asset.md: erst auf dem Runner messen, dann anbinden.
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' };
const log = (...a) => console.log(...a);
async function j(url, opt = {}) { try { const r = await fetch(url, { ...opt, headers: { ...UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(25000) }); const t = await r.text(); try { return { s: r.status, d: JSON.parse(t) }; } catch (e) { return { s: r.status, t: t.slice(0, 200) }; } } catch (e) { return { s: 'ERR', t: e.message }; } }
const NEU = { MU: 'NASDAQ:MU', TSM: 'NYSE:TSM', JPM: 'NYSE:JPM', BAC: 'NYSE:BAC', GS: 'NYSE:GS', MS: 'NYSE:MS', RKLB: 'NASDAQ:RKLB', ASTS: 'NASDAQ:ASTS', LUNR: 'NASDAQ:LUNR', PL: 'NYSE:PL' };
// 1 TradingView-Scanner (live, wie der Preis-Schritt)
const tv = await j('https://scanner.tradingview.com/global/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://www.tradingview.com' },
  body: JSON.stringify({ symbols: { tickers: Object.values(NEU) }, columns: ['close', 'open', 'high', 'low', 'currency', 'description'] }) });
for (const x of (tv.d && tv.d.data) || []) log('TV', x.s, JSON.stringify(x.d));
if (!tv.d || !tv.d.data) log('TV FEHLER', tv.s, tv.t);
// 2 Yahoo: 3 Jahre Tageskerzen, 60 Tage 1h, 10 Jahre Monat
for (const [id, tk] of Object.entries(NEU)) {
  const y = id;
  const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${y}?range=3y&interval=1d`);
  const res = r.d && r.d.chart && r.d.chart.result && r.d.chart.result[0]; const ts = res && res.timestamp, q = res && res.indicators.quote[0];
  const hl = q ? q.high.filter((h, i) => h != null && q.low[i] != null && h > q.low[i]).length : 0;
  const h = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${y}?range=60d&interval=60m`);
  const t2 = h.d && h.d.chart && h.d.chart.result && h.d.chart.result[0] && h.d.chart.result[0].timestamp;
  const m = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${y}?range=10y&interval=1mo`);
  const t3 = m.d && m.d.chart && m.d.chart.result && m.d.chart.result[0] && m.d.chart.result[0].timestamp;
  log('Yahoo', id, r.s, ts ? `3y ${new Date(ts[0] * 1000).toISOString().slice(0, 10)}..${new Date(ts[ts.length - 1] * 1000).toISOString().slice(0, 10)} n=${ts.length} Docht ${hl} ${res.meta.currency}` : JSON.stringify(r.d || r.t).slice(0, 120),
    '| 1h', h.s, t2 ? 'n=' + t2.length : 'keine', '| 1mo', m.s, t3 ? 'n=' + t3.length + ' ab ' + new Date(t3[0] * 1000).toISOString().slice(0, 7) : 'keine');
}
