const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: KATEGORIE STOCKS (2026-11-13) ═══════════════════════════════
// Nutzer: "neue Kategorie ... stocks also Aktien ... nvidia, amd, Intel,
// Apple, Google ... Indikatoren sollen die gleichen wie bei sp500 sein ...
// das sind dann die vom usd ... feste Karte in der übersichtlich das
// Unternehmen erklärt wird ... neue Karten zu wichtigen Indikatoren".
// Daten: check/fixtures/stock_test.json (TESTDATEN, nur fuer diesen Waechter,
// nach dem Muster der echten stock_data.json) - die echte Datei schreibt der
// Feed (tools/aktien.mjs) und ist lokal nicht abrufbar.
// Geprueft (1440 und 390 px):
//   A) Kategorie Stocks mit NVDA, AMD, INTC, AAPL, GOOGL; Klasse stock, Makro = USD
//   B) Makro-Karten zaehlen wie beim S&P 500: Inflation, Labour Market,
//      Economic Growth je Aktie mit demselben Karten-Score wie SP500
//   C) Reihe Company: Company | Valuation | Growth & quality; darunter
//      Analysts | Earnings | Seasonality; KEINE COT- und keine Retail-Karte
//   D) Werte = Datei: NVDA TTM P/E 21.0, 3Y 52.1, "Undervalued"; INTC TTM P/E "loss"
//   E) kein Seitenueberlauf, keine JS-Fehler
//   F) Risiko-Markierung (Nutzer 2026-11-13: "wenn es große Risikos wie hohe
//      Verschuldung gibt dann das kennzeichnen"): CRWV (Testdaten: D/E 4.8,
//      Verlust, Cash-Abfluss) traegt "High debt" in der Firmenkarte. Seit 2026-11-25 KEIN Warnzeichen
//      mehr in der Seitenleiste (Nutzer: machte die Asset-Liste "extrem breit") - keine Zeile traegt .np-risk
// Gegenprobe --gegenprobe: ausgeliefertes main.js ohne die Company-Reihe -> C rot.
// Gegenprobe --gegenprobe-risiko: Schulden-Regel aus -> F rot (Firmenkarte ohne "High debt").
const {chromium}=require(PW);const path=require('path');
const { wartenBisDatenDa } = require('./warten.js');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe'),GPR=process.argv.includes('--gegenprobe-risiko');
// 936 (Nutzer 2026-12-17: Stapel Stocks mit Mag 7, Chips, Financials, Space): 23 Aktien in 5 Gruppen.
//   G) Seitenleiste: Zwischentitel in Gruppenreihenfolge, jede Aktie unter ihrem Titel (--gegenprobe-gruppen: Titel weg -> rot)
const GRUPPEN=[['Mag 7',['AAPL','MSFT','GOOGL','AMZN','NVDA','META','TSLA']],['Chips & AI infrastructure',['AVGO','AMD','INTC','MU','TSM','CRWV']],
  ['Software & cloud',['ORCL','PLTR']],['Financials',['JPM','BAC','GS','MS']],['Space',['SPCX','RKLB','ASTS','LUNR','PL']]];
const AKTIEN=GRUPPEN.flatMap(g=>g[1]);
const GPG=process.argv.includes('--gegenprobe-gruppen');
(async()=>{
  const b=await chromium.launch();const F=[];
  for(const [W,H] of [[1440,900],[390,844]]){
    const ctx=await b.newContext({viewport:{width:W,height:H},serviceWorkers:'block'});
    await ctx.route(/stock_data\.json/,r=>r.fulfill({path:path.join(__dirname,'fixtures','stock_test.json'),contentType:'application/json'}));
    if(GP)await ctx.route(/\/js\/main\.js/,async r=>{const res=await r.fetch();let t=await res.text();t=t.replace("${aktie?`${abReihenTitel('Company')}","${false?`${abReihenTitel('Company')}");r.fulfill({response:res,body:t});});
    if(GPG)await ctx.route(/\/js\/main\.js/,async r=>{const res=await r.fetch();let t=await res.text();t=t.replace('`<div class="np-subcat">${escH(g)}</div>`',"''");r.fulfill({response:res,body:t});});
    if(GPR)await ctx.route(/\/js\/aktien\.js/,async r=>{const res=await r.fetch();let t=await res.text();t=t.replace("return (s.de!=null&&s.de>1.5)","return false&&(s.de!=null&&s.de>1.5)");r.fulfill({response:res,body:t});});
    const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    await p.goto('http://127.0.0.1:'+PORT+'/index.html');await wartenBisDatenDa(p);
    await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
    const o=W+'px';
    const A=await p.evaluate(ids=>({kat:!!document.querySelector('#navSidebar .np-stack[data-stack="__stocks"]')&&!!document.getElementById('sidebarStocks'),
      s:ids.map(id=>{const s=syms.find(x=>x.id===id);return s?id+':'+assetCls(id)+':'+macroCcyFor(id):id+':fehlt';})}),AKTIEN);
    if(!A.kat)F.push(o+' A: kein Stapel "Stocks" (__stocks + #sidebarStocks) in der Leiste');   // seit 943 eigener Stapel
    // G) Gruppen-Zwischentitel: Reihenfolge der Leiste ablesen (Titel und Aktien-Zeilen in DOM-Reihenfolge)
    const G=await p.evaluate(ids=>[...document.querySelectorAll('#sidebarStocks .np-subcat, #sidebarStocks [data-sym]')].map(e=>e.classList.contains('np-subcat')?'#'+e.textContent.trim():e.dataset.sym).filter(x=>x[0]==='#'||ids.includes(x)),AKTIEN);
    let akt=null;const unter={};G.forEach(x=>{if(x[0]==='#')akt=x.slice(1);else unter[x]=akt;});
    const titel=G.filter(x=>x[0]==='#').map(x=>x.slice(1));
    if(titel.join('|')!==GRUPPEN.map(g=>g[0]).join('|'))F.push(o+' G: Zwischentitel '+JSON.stringify(titel)+' statt '+GRUPPEN.map(g=>g[0]).join(', '));
    GRUPPEN.forEach(([l,ids])=>ids.forEach(id=>{if(unter[id]!==l)F.push(o+' G: '+id+' steht unter '+(unter[id]||'keinem Titel')+' statt '+l);}));
    A.s.forEach(x=>{if(!/:stock:USD$/.test(x))F.push(o+' A: '+x+' (erwartet Klasse stock, Makro USD)');});
    // F) Warnzeichen in der Seitenleiste (Daten laden nach ~2,5 s)
    await p.waitForTimeout(3500);
    const sb=await p.evaluate(()=>document.querySelectorAll('#sidebar .np-risk, #sidebarStocks .np-risk').length);
    if(sb)F.push(o+' F: '+sb+' Warnzeichen "!" in der Seitenleiste (entfernt 2026-11-25, machte die Liste breit)');
    // Fehlerklasse: die Liste ist so breit wie ihre breiteste Zeile - jede Zeile nur Symbol, Name, Score
    const extra=await p.evaluate(()=>[...document.querySelectorAll('#sidebar .np-asset, #sidebarStocks .np-asset')].filter(x=>x.children.length>3).map(x=>x.dataset.sym));
    if(extra.length)F.push(o+' F: Zeilen mit Zusatz neben Symbol/Name/Score (streckt die ganze Liste): '+extra.slice(0,5).join(', '));
    for(const id of ['NVDA','INTC','CRWV']){
      await p.evaluate(id=>{document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});gotoSym(id);},id);await p.waitForTimeout(1800);
      const L=await p.evaluate(()=>{
        const risk=[...document.querySelectorAll('#detail .stk-risk-b')].map(x=>x.textContent.trim());
        const titel=[...document.querySelectorAll('#detail .ab-tile-t')].map(x=>x.textContent.trim());
        const rub=n=>{const s=getSym(),sp=syms.find(x=>x.id==='SP500');const a=s.rubrics.find(r=>r.name===n),b=sp.rubrics.find(r=>r.name===n);return[a?a.bias:null,b?b.bias:null];};
        const zelle=(karte,metrik)=>{const k=[...document.querySelectorAll('#detail .ab-tile')].find(t=>(t.querySelector('.ab-tile-t')||{}).textContent===karte);if(!k)return null;const z=[...k.querySelectorAll('tr.stk-z')].find(r=>r.querySelector('.ir-name').textContent.trim()===metrik);return z?[...z.children].map(c=>c.textContent.trim()):null;};
        return{risk,titel,makro:['Inflation','Labour Market','Economic Growth'].map(n=>[n,...rub(n)]),pe:zelle('Valuation','TTM P/E'),ueber:document.documentElement.scrollWidth-innerWidth};});
      const t=L.titel;
      for(const k of ['Company','Valuation','Growth & quality','Analysts','Earnings','Seasonality'])if(!t.includes(k))F.push(`${o} ${id} C: Karte "${k}" fehlt`);
      for(const k of ['COT Positioning','Retail Positioning'])if(t.includes(k))F.push(`${o} ${id} C: Karte "${k}" steht da (gibt es fuer Einzelaktien nicht)`);
      L.makro.forEach(([n,a,b])=>{if(a!==b)F.push(`${o} ${id} B: ${n} Bias ${a}, beim S&P 500 ${b} (soll gleich gewertet werden)`);});
      if(id==='NVDA'&&L.pe&&(L.pe[1]!=='21.0'||L.pe[2]!=='52.1'||L.pe[3]!=='Undervalued'))F.push(`${o} D: NVDA TTM P/E ${L.pe.join(' | ')} (erwartet 21.0 | 52.1 | Undervalued)`);
      if(id==='INTC'&&L.pe&&(L.pe[1]!=='loss'||L.pe[2]!=='–'))F.push(`${o} D: INTC TTM P/E ${L.pe.join(' | ')} (erwartet loss | –)`);
      if(!L.pe&&!GP)F.push(`${o} ${id} D: Zeile TTM P/E fehlt`);
      if(L.ueber>1)F.push(`${o} ${id} E: Seite laeuft ${L.ueber} px ueber`);
      if(id==='CRWV'&&!L.risk.includes('High debt'))F.push(`${o} F: CoreWeave-Firmenkarte ohne "High debt" (${L.risk.join(', ')})`);
    }
    err.forEach(e=>F.push(o+' E JS-Fehler: '+e));
    await ctx.close();
  }
  await b.close();
  if(GPG){const ok=F.some(f=>/ G: Zwischentitel/.test(f));console.log(ok?'aktien --gegenprobe-gruppen: ok (fehlende Zwischentitel gemeldet)':'aktien --gegenprobe-gruppen: FEHLER');process.exit(ok?0:1);}
  if(GPR){const ok=F.some(f=>/F: CoreWeave-Firmenkarte/.test(f));console.log(ok?'aktien --gegenprobe-risiko: ok (fehlende Risiko-Markierung gemeldet)':'aktien --gegenprobe-risiko: FEHLER');process.exit(ok?0:1);}
  if(GP){const ok=F.some(f=>/C: Karte "Company" fehlt/.test(f));console.log(ok?'aktien --gegenprobe: ok (fehlende Company-Reihe gemeldet)':'aktien --gegenprobe: FEHLER\n  '+F.join('\n  '));process.exit(ok?0:1);}
  if(F.length){console.log('aktien: '+F.length+' Befund(e)\n  '+F.slice(0,30).join('\n  '));process.exit(1);}
  console.log('aktien: ok (Kategorie Stocks mit '+AKTIEN.length+' Aktien in '+GRUPPEN.length+' Gruppen, Risiko-Markierung, Makro wie S&P 500, Company/Valuation/Growth & quality + Analysts/Earnings/Seasonality, Werte = Datei)');
})().catch(e=>{console.log('aktien: ABBRUCH '+e.message);process.exit(1);});
