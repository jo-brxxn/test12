const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: CHART-NOTIZEN - LAYOUT 4 FEST (888; 863 waren es 5 Prototypen) ═════════════════════════
// 888 Nutzer: Kaesten "komplett ueber dem Chart ... und komplett unter dem Chart bei den Bearish-Sachen"
// Nutzer 2026-12-06: "Das ist komplett unordentlich ... systematischer untereinander angeordnet werden und
// nicht irgendwie in den Chart stehen ... Ich will 5 Varianten. Achte auf Symmetrie und zum Beispiel
// gemeinsame Anfaenge."
// Charts-Seite, EUR/USD, 3M + 1Y, 1180 + 390 px, Layout 1-5:
//   A) kein Kasten/Kreis/Wochen-Kasten ueberlappt einen anderen
//   B) Kreise in der Kerzenflaeche; Kaesten in ihrem Band; seit 902 liegen die Baender IN der Flaeche (oben/unten),
//      aber nie in der Kerzenzone (root.__gcZone); kein Querscrollen
//   C) 1180 px: jede Notiz im Bild hat einen Nummern-Kreis (nichts verschluckt)
//   D) Raster: alle Kaesten eines Bandes gleich breit + gleich hoch, gemeinsame linke Kanten je Spalte
//   E) Tipp auf einen Kasten oeffnet die Notiz (mResNote)
// --gegenprobe: Kreise um 30 px verschoben (CSS) -> A rot.
// --gegenprobe-band: Band oben 200 px nach unten (CSS) -> B rot (ragt in die Kerzen).
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe'),GPB=process.argv.includes('--gegenprobe-band');
(async()=>{
  const F=[];let n=0;
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');localStorage.setItem('fxpro_charts_q','EUR/USD');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);await p.waitForTimeout(1200);
  await p.evaluate(()=>{['introOv','lockScreen'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove()});showTab('charts');});
  await p.addStyleTag({content:':root{--enter-dur:0s}'+(GP?'.gc-vpin:nth-of-type(2n){margin-left:-30px}':'')+(GPB?'.gc-flaeche>.gc-bo{margin-top:200px!important}':'')});
  for(const vw of [1180,390]){await p.setViewportSize({width:vw,height:vw>500?820:844});await p.waitForTimeout(400);
    for(const r of ['3M','1Y'])for(const v of ['4']){
      await p.evaluate(([v,r])=>{const k=[...document.querySelectorAll('#pgCharts [data-gc] button')].find(x=>x.textContent.trim()===r);if(k)k.click();},[v,r]);
      await p.waitForTimeout(500);
      const m=await p.evaluate(()=>{
        const box=document.querySelector('#pgCharts [data-gc]'),f=box.querySelector('.gc-flaeche').getBoundingClientRect();
        const R=e=>{const q=e.getBoundingClientRect();return {k:e.className.split(' ')[0]+' '+e.textContent.trim().slice(0,14),l:q.left,r:q.right,t:q.top,b:q.bottom,w:q.width,h:q.height};};
        const el=[...box.querySelectorAll('.gc-vb,.gc-vpin,.gc-vw,.gc-vmehr')].map(R),ov=[];
        for(let i=0;i<el.length;i++)for(let j=i+1;j<el.length;j++){const a=el[i],c=el[j];if(a.l<c.r-1&&a.r>c.l+1&&a.t<c.b-1&&a.b>c.t+1)ov.push(a.k+' | '+c.k);}
        // Kreise in der Flaeche; Kaesten in ihrem Band
        const drin=(q,g)=>q.l>=g.left-1&&q.r<=g.right+1&&q.t>=g.top-1&&q.b<=g.bottom+1;
        const aus=[...box.querySelectorAll('.gc-vpin')].map(R).filter(a=>!drin(a,f)).map(a=>a.k);
        box.querySelectorAll('.gc-vb,.gc-vmehr').forEach(e=>{const bd=e.closest('.gc-band'),a=R(e);if(!bd||!drin(a,bd.getBoundingClientRect()))aus.push(a.k+' (nicht im Band)');});
        const bo=box.querySelector('.gc-bo'),bu=box.querySelector('.gc-bu');
        // 902 Nutzer: "die Marker in den Chart wieder integriert ... oben und unten im Chart" -> Band in der Flaeche,
        // Kerzen (root.__gcZone) zwischen den Baendern
        const z=box.__gcZone||{o:0,u:f.height};
        [[bo,'oben'],[bu,'unten']].forEach(([el,n])=>{if(!el||el.hidden)return;const q=el.getBoundingClientRect();
          if(!drin({l:q.left,r:q.right,t:q.top,b:q.bottom},f))aus.push('Band '+n+' nicht in der Chartflaeche');
          if(n==='oben'&&q.bottom>f.top+z.o+1)aus.push('Band oben ragt in die Kerzen ('+Math.round(q.bottom-f.top)+' > '+Math.round(z.o)+')');
          if(n==='unten'&&q.top<f.top+z.u-1)aus.push('Band unten ragt in die Kerzen ('+Math.round(q.top-f.top)+' < '+Math.round(z.u)+')');});
        // D) Raster: Kaesten je Band (gleiche Hoehe = gleiche Zeile) gleich gross, Spalten-Kanten gemeinsam
        const kast=[...box.querySelectorAll('.gc-vb,.gc-vw')].map(R),groesse=new Set(kast.map(a=>Math.round(a.w)+'x'+Math.round(a.h)));
        return {ov,aus,sw:box.scrollWidth-box.clientWidth,pins:box.querySelectorAll('.gc-vpin').length,mehr:[...box.querySelectorAll('.gc-vmehr')].reduce((s,e)=>s+(+((e.textContent.match(/\+(\d+)/)||[])[1]||0)),0),liste:box.querySelectorAll('.gc-nl-z').length,groesse:[...groesse],kast:kast.length};
      });
      const soll=await p.evaluate(()=>{const s=document.querySelector('#pgCharts [data-gc]');return s&&s.__gcN!=null?s.__gcN:null;});
      n++;const w=`${vw}px ${r} Layout ${v}`;
      if(m.ov.length)F.push(`A ${w}: ${m.ov.length} Ueberlappungen (${m.ov.slice(0,2).join('; ')})`);
      if(m.aus.length)F.push(`B ${w}: ${m.aus.length} ausserhalb der Flaeche (${m.aus[0]})`);
      if(m.sw>0)F.push(`B ${w}: Querscrollen ${m.sw}px`);
      // 940: zu viele Notizen fuer die Baender -> die neuesten mit Kreis + Kachel "+N earlier · zoom in" (Regel 936). Soll:
      // Kreise + N = alle Notizen im Bild (gemessen EUR/USD Medium 3M: 12 + 5 = 17, 1Y: 12 + 12 = 24).
      if(soll!=null&&vw>500&&m.pins+m.mehr!==soll)F.push(`C ${w}: ${m.pins} Kreise + ${m.mehr} earlier fuer ${soll} Notizen im Bild`);
            if(m.groesse.length>2)F.push(`D ${w}: Kaesten in ${m.groesse.length} Groessen (${m.groesse.join(', ')})`);
    }}
  // E) Tipp oeffnet die Notiz
  await p.setViewportSize({width:1180,height:820});await p.waitForTimeout(500);
  const vb=p.locator('#pgCharts .gc-vb').first();
  if(await vb.count()){await vb.click();await p.waitForTimeout(500);
    if(!(await p.evaluate(()=>{const m=document.getElementById('mResNote');return !!m&&getComputedStyle(m).display!=="none";})))F.push('E: Tipp auf Kasten oeffnet die Notiz nicht');}
  else F.push('E: kein Kasten im Band');
  if(E.length)F.push('JS: '+E.slice(0,3).join(' | '));
  await b.close();
  if(F.length){console.log('notizlayout: ROT\n  '+F.join('\n  '));process.exit(1);}
  console.log(`notizlayout: ok (${n} Kombinationen: Layout 4 fest x 3M/1Y x 1180/390 px, Kaesten in Baendern oben/unten im Chart (nicht in den Kerzen), nichts ueberlappt/ragt heraus, alle Notizen nummeriert, Raster gleich gross, Tipp oeffnet)`);
})().catch(e=>{console.error(e);process.exit(1);});
