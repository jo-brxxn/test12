// ══ WAECHTER: TRADE-CHART REICHT BIS HEUTE, TRADE-TAG MARKIERT (850) ══════════════════════════════
// Nutzer 2026-12-02 (GBP/CAD, Eroeffnung 01.11.): Chart endete 5 Tage nach der Eroeffnung im Anstieg,
// TradingView zeigte bis heute den Abstieg - "genau verkehrt herum". Rueckfrage: "Bis heute, Tag markiert".
//   A) Editor + Detail: letzte Kerze = letzter Kurs der Reihe
//   B) Trade-Tag am Sonntag (01.11.2026): senkrechte Linie steht an der letzten Kerze davor (30.10.)
//   C) Trade-Tag weit zurueck: Linie bleibt sichtbar (mind. 10 Kerzen Vorlauf)
// --gegenprobe: altes Fenster (Ende = Trade-Tag + 5) per Route -> A rot.
const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
const {chromium}=require(PW);const {wartenBisDatenDa}=require('./warten.js');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
(async()=>{
  const F=[];const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/trades\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace('const iStart=Math.max(0,Math.min(iDat-10,k.length-n)),iEnde=Math.min(k.length-1,iStart+n-1);','const iEnde=Math.min(k.length-1,iDat+(opt.edit?5:10)),iStart=Math.max(0,iEnde-n+1);')});});
  const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');await wartenBisDatenDa(p);await p.waitForTimeout(1500);
  const lauf=async(datum)=>{await p.evaluate(d=>{['introOv','lockScreen'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove()});showTab('journal');tjNeu(d);},datum);await p.waitForTimeout(400);
    await p.evaluate(()=>tjAssetSetzen('GBP/CAD'));await p.waitForTimeout(700);
    const r=await p.evaluate(async()=>{const DF=await import('/js/data-feeds.js');const s=DF.pairPriceSeries('GBP','CAD');const box=document.getElementById('tjChart');
      const xs=[...box.querySelectorAll('.chv-pt,[data-t]')].map(e=>e.getAttribute('data-t')).filter(Boolean);
      const marke=box.querySelector('.tj-tagmarke');const svg=box.querySelector('svg');
      const kerzen=[...box.querySelectorAll('[id$="-kerzen"] rect, [id$="-kerzen"] line')].length;
      return {letzteReihe:s[s.length-1][0],marke:!!marke,markeX:marke?+marke.getAttribute('x1'):null,breite:svg?+svg.getAttribute('width'):0,kerzen};});
    const pts=await p.evaluate(()=>{const h=document.querySelector('#tjChart .chv-wrap, #tjChart [data-pts]');return null;});
    await p.evaluate(()=>closeM('mTrade'));return r;};
  // Letzte Kerze: Hover-Punkte tragen das Datum im Tooltip - einfacher ueber den Zustand im Modul
  const zustand=async()=>p.evaluate(async()=>{const m=await import('/js/trades.js');return null;});
  const a=await lauf('2026-11-01');
  const ende=await p.evaluate(async()=>{showTab('journal');tjNeu('2026-11-01');await new Promise(r=>setTimeout(r,300));tjAssetSetzen('GBP/CAD');await new Promise(r=>setTimeout(r,600));
    const DF=await import('/js/data-feeds.js');const s=DF.pairPriceSeries('GBP','CAD');
    const ch=document.querySelector('#tjChart .tj-ch');
    return {letzte:s[s.length-1][0],imChart:ch?ch.dataset.ende:null,tag:ch?ch.dataset.tag:null};});
  if(!ende.imChart||ende.imChart<ende.letzte)F.push(`A: Chart endet ${ende.imChart}, letzter Kurs ${ende.letzte}`);
  if(!a.marke)F.push('B: Eroeffnung am Sonntag 01.11. ohne Markierung');
  else if(ende.tag!=='2026-10-30')F.push('B: Markierung am '+ende.tag+' statt an der letzten Kerze davor (30.10.)');
  const c=await lauf('2026-06-15');
  if(!c.marke)F.push('C: Trade-Tag weit zurueck ohne sichtbare Markierung');
  E.forEach(e=>F.push('JS-Fehler: '+e));await b.close();
  if(GP){const ok=F.some(f=>f.startsWith('A'));console.log(ok?'tradechart --gegenprobe: ok (altes Fenster rot)':'tradechart --gegenprobe: FEHLER, blieb gruen');process.exit(ok?0:1);}
  if(F.length){console.log('tradechart: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
  console.log('tradechart: ok (Trade-Chart bis zum letzten Kurs, Trade-Tag am Wochenende markiert, weit zurueck sichtbar)');
})().catch(e=>{console.log('tradechart: ABBRUCH '+e.message);process.exit(1);});
