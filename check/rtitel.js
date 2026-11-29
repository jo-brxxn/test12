const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: REIHEN-UEBERSCHRIFTEN DER ASSET-SEITE MIT LUFT ══════════════════
// Nutzer 2026-09-23: Ueberschriften (MACRO, POSITIONING ...) enger - Ziel 8 px ueber, 6 px unter
// der Schrift. Nutzer 2026-11-29 (iPad-Foto NZD, "POSITIONING" klebte an den Karten): "schau dir
// da mal den Abstand an beheb das". GEMESSEN: die festen Raender -6/-8 px waren auf 14 px
// Rasterabstand gerechnet; seit der Abstand 8 px (--gap-block) bzw. 10 px (Kompakt) ist, standen
// nur noch 4 / 2 px (1180 px) bzw. 6 / 4 px da. Jetzt aus --ab-gap berechnet.
// Geprueft: jede .ab-cards>.ab-rtitel auf NZD/USD/GOLD/AAPL bei 1180/1366/390 px, normal + Kompakt:
// 8 px (+-1) zwischen Karte darueber und Schrift, 6 px (+-1) zwischen Schrift und Karte darunter.
// Gegenprobe --gegenprobe: alte feste Raender -6/-8 px -> rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
(async()=>{
  const b=await chromium.launch();const F=[];let n=0;
  for(const [vw,vh] of [[1180,820],[1366,1024],[390,844]]){
    const ctx=await b.newContext({viewport:{width:vw,height:vh},serviceWorkers:'block'});const p=await ctx.newPage();
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    await p.goto('http://127.0.0.1:'+PORT+'/index.html');const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
    await p.addStyleTag({content:':root{--enter-dur:0s}'+(GP?'.ab-cards>.ab-rtitel{margin:-6px 0 -8px!important}':'')});
    await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
    for(const dicht of [false,true])for(const id of ['NZD','USD','GOLD','AAPL']){
      await p.evaluate(([id,d])=>{document.body.classList.toggle('dense-mode',d);gotoSym(id);},[id,dicht]);await p.waitForTimeout(700);
      const r=await p.evaluate(()=>[...document.querySelectorAll('.ab-cards>.ab-rtitel')].filter(t=>t.getClientRects().length&&t.querySelector('span')).map(t=>{
        const sp=t.querySelector('span').getBoundingClientRect();
        let v=t.previousElementSibling;while(v&&!v.getClientRects().length)v=v.previousElementSibling;
        let w=t.nextElementSibling;while(w&&!w.getClientRects().length)w=w.nextElementSibling;
        return{t:t.textContent.trim().slice(0,22),ueber:v?Math.round((sp.top-v.getBoundingClientRect().bottom)*10)/10:null,unter:w?Math.round((w.getBoundingClientRect().top-sp.bottom)*10)/10:null};}));
      r.forEach(x=>{n++;const wo=`${vw} px ${dicht?'Kompakt':'normal'} ${id} "${x.t}"`;
        if(x.ueber!=null&&Math.abs(x.ueber-8)>1)F.push(`${wo}: ${x.ueber} px ueber der Schrift (verlangt 8)`);
        if(x.unter!=null&&Math.abs(x.unter-6)>1)F.push(`${wo}: ${x.unter} px unter der Schrift (verlangt 6)`);});
    }
    await ctx.close();
  }
  await b.close();
  if(!n)F.push('keine Reihen-Ueberschrift gefunden - Selektor veraltet?');
  if(GP){const ok=F.some(x=>/verlangt/.test(x));console.log(ok?'rtitel --gegenprobe: ok (alte Raender gemeldet)':'rtitel --gegenprobe: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(F.length){console.log('rtitel: '+F.length+' Befund(e)\n  '+F.slice(0,20).join('\n  '));process.exit(1);}
  console.log(`rtitel: ok (${n} Reihen-Ueberschriften auf 4 Assets x 3 Breiten x normal/Kompakt: 8 px ueber, 6 px unter der Schrift)`);
})().catch(e=>{console.log('rtitel: FEHLER '+e.message);process.exit(1);});
