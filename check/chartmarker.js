const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: ANALYSE-MARKER (markers/<ASSET>.json, bis 930 chart_events.json) + KAESTEN NIE AUF KERZEN (848) ══════════════════
// Nutzer 2026-12-02: Marker zu den groesseren Moves je Waehrung, gespeichert im Seed-Muster ("Ok mach
// das so und wenn man Marker Doppel tippt oeffnet sich das Fenster wo man sie komplett bearbeiten und
// loeschen kann") + "die Notizen muessen sich auch immer so anordnen, dass sie nicht die Kerzen
// ueberdecken" + "wenn du ueber den australischen Dollar schreibst ... nicht mit dem US-Dollar vergleichen".
//   A) jeder Eintrag aus chart_events.json steht als Marker (seed 'ce'), aber NICHT im gespeicherten Stand (snap)
//   B) geloescht -> bleibt nach applySeedNoteFlags weg; verschoben -> eigene Notiz (gespeichert), kein Doppel
//   C) Texte: keine Paar-Kurse/-Vergleiche (AUD/USD, USD/CHF, "vs USD", "US cents")
//   D) 1180 px, Charts-Seite, 8 Waehrungen x 3M/1Y: kein Kasten auf einer Kerze (Canvas-Pixel in Kerzenfarbe
//      unter dem Kasten, durchgehende Linien wie Kurslinie/Raster ausgenommen), kein Kasten auf einem anderen
//      + kein Strich laeuft unter/durch einen fremden Kasten; alles auch bei 390 px (zur Not Kasten -> Punkt)
//   E) Tipp auf einen Kasten = Notizfenster (888: Variante 4 fest)
//   D seit 888: Kaesten in Baendern ueber/unter der Flaeche (nie im Chart), Nummern-Kreise nicht auf Kerzen/aufeinander
//   D seit 935: Baender liegen seit 902 IN der Flaeche - Kasten darf nicht in die Kerzenzone (root.__gcZone) ragen
//   F) EMA 1D / 4H im Chart-Kopf schalten den gesyncten Zustand abTrendLinien
//   G) 854 PHASEN (Nutzer 2026-12-05: "Wenn an manchen Tagen immer noch der Faktor den Preis bewegt ...
//      nicht noch einen Marker ... sondern ebenfalls so kennzeichnest"): jeder Eintrag mit bis steht als EINE
//      Klammer (path.gc-ph) ueber/unter den Kerzen der Phase - keine Kerzenfarbe auf der Klammerzeile, kein
//      Kasten auf einer Klammer; Stichpunkt "Period: ..." im Text. Alle Assets mit Markern, 3M/1Y, 1180 + 390 px.
// --gegenprobe: Baender 140 px in die Kerzenzone verschoben (935; vorher: Baender in die Flaeche, seit 902 Normalfall) + Klammer mitten in die Kerzen (Route) -> D und G rot.
const {chromium}=require(PW);const fs=require('fs'),path=require('path');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
// 931: Quelle = markers/<ASSET>.json (gebaut von tools/marker.mjs), geladen erst beim Oeffnen eines Charts
const MD=path.join(__dirname,'..','markers');
const CE=[].concat(...Object.keys(JSON.parse(fs.readFileSync(path.join(MD,'index.json'),'utf8')).assets).map(a=>JSON.parse(fs.readFileSync(path.join(MD,a+'.json'),'utf8')).events));
// je Asset die Ebene mit den meisten Markern - D/G pruefen dort (Ebenen filtern den Chart, 931)
const EBENE={};{const z={};CE.forEach(e=>{z[e.a]=z[e.a]||{};z[e.a][e.st]=(z[e.a][e.st]||0)+1;});Object.keys(z).forEach(a=>{EBENE[a]=Object.entries(z[a]).sort((x,y)=>y[1]-x[1])[0][0];});}
(async()=>{
  const F=[];
  // C) statisch
  CE.forEach(e=>{const t=[e.t,...(e.p||[])].join(' ');if(e.bis&&!(e.bis>e.d))F.push(`G ${e.id}: bis vor d`);if(/\b[A-Z]{3}\/[A-Z]{3}\b|\bvs\.? USD\b|US cents|against the (US )?dollar/i.test(t)&&e.a!=='USD')F.push(`C ${e.id}: Paar-Vergleich im Text "${t}"`);});
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/grosschart\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace("el.style.top = r.top + 'px';","el.style.top = (r.top + (el.classList.contains('gc-bo') ? 140 : -140)) + 'px';").replace("yk = ext(it, !unten);","yk = (ext(it, true) + ext(it, false)) / 2;")});});
  const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
  await p.evaluate(a=>markerLaden(a),[...new Set(CE.map(e=>e.a))]);
  await p.waitForFunction(()=>resNotes().some(n=>n.seed==='ce'),null,{timeout:20000}).catch(()=>F.push('A: keine Analyse-Marker eingespielt'));
  const a=await p.evaluate(ids=>{const da=new Set(resNotes().filter(n=>n.seed==='ce').map(n=>n.id));const s=snap();return {fehlt:ids.filter(i=>!da.has(i)),imSnap:ids.filter(i=>s.includes('"'+i+'"')).length};},CE.map(e=>e.id));
  if(a.fehlt.length)F.push(`A: ${a.fehlt.length} Eintraege fehlen als Marker (${a.fehlt.slice(0,3).join(', ')})`);
  if(a.imSnap)F.push(`A: ${a.imSnap} Analyse-Marker stehen im gespeicherten Stand (Datenbank waechst)`);
  // D + E
  await p.evaluate(()=>{['introOv','lockScreen'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove()});showTab('charts');});
  for(const vw of [1180,390]){await p.setViewportSize({width:vw,height:820});await p.waitForTimeout(400);
  for(const c of [...new Set(CE.map(e=>e.a))])for(const r of ['3M','1Y']){
    await p.evaluate(([c,st])=>{gcEbene=st;chartsWahl(c);gcNeu();},[c,EBENE[c]]);await p.waitForTimeout(500);
    await p.evaluate(r=>{const x=[...document.querySelectorAll('#pgCharts button')].find(y=>y.textContent.trim()===r);if(x)x.click();},r);await p.waitForTimeout(500);
    const d=await p.evaluate(()=>{const fl=document.querySelector('#pgCharts .gc-flaeche'),cv=fl.querySelector('canvas'),cx=cv.getContext('2d'),dpr=cv.width/cv.getBoundingClientRect().width,fr=fl.getBoundingClientRect();
      // 888: Kaesten (Text) stehen in Baendern AUSSERHALB der Flaeche - oben ueber, unten unter dem Chart
      const vb=[...document.querySelectorAll('#pgCharts .gc-vb')],aussen=[];
      // 935: seit 902 liegen die Baender IN der Flaeche (oben/unten), die Kerzen dazwischen - Massstab ist die Kerzenzone
      // root.__gcZone {o,u} (px ab Flaeche oben), nicht mehr der Flaechenrand
      const zr=fl.closest('[data-gc]'),z=zr&&zr.__gcZone;
      vb.forEach(b=>{const r=b.getBoundingClientRect();const inZone=z?(r.bottom>fr.top+z.o+1&&r.top<fr.top+z.u-1):(fl.contains(b)||(r.bottom>fr.top+1&&r.top<fr.bottom-1));if(inZone)aussen.push(b.textContent.slice(0,30));});
      // Nummern-Kreise in der Flaeche: nicht auf Kerzen, nicht aufeinander
      const pins=[...fl.querySelectorAll('.gc-vpin')],kerze=[];
      pins.forEach(b=>{const r=b.getBoundingClientRect(),x0=Math.max(0,Math.round((r.left-fr.left)*dpr)),y0=Math.max(0,Math.round((r.top-fr.top)*dpr)),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(w<4||h<4||x0+w>cv.width||y0+h>cv.height)return;
        const px=cx.getImageData(x0,y0,w,h).data;let n=0;
        for(let y=0;y<h;y++){let z=0;for(let x=0;x<w;x++){const i=(y*w+x)*4,R=px[i],G=px[i+1],B=px[i+2],A=px[i+3];if(A>230&&(R+G+B<260||(B>170&&R<110&&G<140)))z++;}if(z<w*0.3)n+=z;}
        if(n>30)kerze.push('#'+b.textContent+' ('+n+' px)');});
      const ue=[];const rs=[...pins,...vb].map(b=>b.getBoundingClientRect());
      for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){const x=rs[i],y=rs[j];if(x.left<y.right-1&&x.right>y.left+1&&x.top<y.bottom-1&&x.bottom>y.top+1)ue.push(i+'/'+j);}
      const strich=[];const alle=[];
      const sch=(s,q)=>{const x0=s[0],y0=s[1],dx=s[2]-x0,dy=s[3]-y0;let u0=0,u1=1;for(const [pp,qq] of [[-dx,x0-(q.l+2)],[dx,(q.r-2)-x0],[-dy,y0-(q.t+2)],[dy,(q.b-2)-y0]]){if(pp===0){if(qq<0)return false;}else{const t=qq/pp;if(pp<0){if(t>u1)return false;if(t>u0)u0=t;}else{if(t<u0)return false;if(t<u1)u1=t;}}}return u0<u1;};
      const mr=document.querySelector('#pgCharts .gc-marker').getBoundingClientRect();
      pins.forEach(b=>{const r=b.getBoundingClientRect();alle.push({id:b.dataset.vnt,l:r.left-mr.left,r:r.right-mr.left,t:r.top-mr.top,b:r.bottom-mr.top});});
      // G) Phasen-Klammern: Zeile der Klammer frei von Kerzenfarbe, kein Nummern-Kreis auf der Klammer
      const phK=[],phS=[];
      document.querySelectorAll('#pgCharts .gc-marker path.gc-ph').forEach(ph=>{const [x0,y,x1]=String(ph.dataset.s).split(',').map(Number);
        const xa=Math.max(0,Math.round(Math.min(x0,x1)*dpr)),xb=Math.min(cv.width-1,Math.round(Math.max(x0,x1)*dpr)),yy=Math.round(y*dpr);if(xb<=xa||yy<1||yy>=cv.height-1)return;
        let n=0;for(const dy of [-1,0,1]){const px=cx.getImageData(xa,yy+dy,xb-xa,1).data;for(let i=0;i<px.length;i+=4){const R=px[i],G=px[i+1],B=px[i+2],A=px[i+3];if(A>230&&(R+G+B<260||(B>170&&R<110&&G<140)))n++;}}
        if(n>Math.max(6,(xb-xa)*0.08))phK.push(ph.dataset.nt.slice(3)+' ('+n+' px)');
        alle.forEach(q=>{if(sch([x0,y,x1,y],q))phS.push(ph.dataset.nt.slice(3)+' unter Nummer '+q.id.slice(3));});});
      return {n:vb.length+pins.length,aussen,kerze,ue,strich,phK,phS,ph:document.querySelectorAll('#pgCharts .gc-marker path.gc-ph').length};});
    d.phK.forEach(x=>F.push(`G ${c} ${r} ${vw}px: Klammer auf Kerzen: ${x}`));
    d.phS.forEach(x=>F.push(`G ${c} ${r} ${vw}px: ${x}`));
    if(r==='3M'&&vw===1180&&CE.some(e=>e.a===c&&e.bis&&e.st===EBENE[c])&&!d.ph)F.push(`G ${c}: Phase ohne Klammer im Chart`);
    if(!d.n)F.push(`D ${c} ${r} ${vw}px: keine Marker im Chart`);
    d.aussen.forEach(k=>F.push(`D ${c} ${r} ${vw}px: Kasten steht in der Kerzenzone statt im Band oben/unten: ${k}`));
    d.kerze.forEach(k=>F.push(`D ${c} ${r} ${vw}px: Nummer auf Kerzen: ${k}`));
    if(d.ue.length)F.push(`D ${c} ${r} ${vw}px: Kaesten ueberlappen ${d.ue.join(',')}`);
    d.strich.forEach(x=>F.push(`D ${c} ${r} ${vw}px: Strich ${x}`));
  }
  }
  await p.setViewportSize({width:1180,height:820});
  await p.evaluate(st=>{gcEbene=st;chartsWahl('AUD');gcNeu();},EBENE.AUD);await p.waitForTimeout(600);
  const k=await p.$('#pgCharts .gc-vb');
  if(!k)F.push('E: kein Kasten im Band');
  else{await k.click(GP?{force:true,timeout:5000}:{});await p.waitForTimeout(400);
    if(await p.evaluate(()=>document.getElementById('mResNote').style.display)!=='flex')F.push('E: Tipp auf den Kasten oeffnet die Notiz nicht');
    await p.evaluate(()=>closeM('mResNote'));}
  // G) Text: Phase traegt "Period: ..."
  {const g=await p.evaluate(ids=>ids.filter(i=>{const n=resNotes().find(x=>x.id===i);return !n||!n.pm||!n.pm.bis||!/^• Period: /.test(n.body||'');}),CE.filter(e=>e.bis).map(e=>e.id));
   if(g.length)F.push(`G: ${g.length} Phasen ohne pm.bis/"Period" (${g.slice(0,3).join(', ')})`);}
  // F) EMA-Schalter
  const f0=await p.evaluate(()=>abTrendLinien);
  await p.evaluate(()=>{const b=document.querySelector('#pgCharts .gc-k-ema[data-ema="d"]');b.click();});await p.waitForTimeout(300);
  const f1=await p.evaluate(()=>({v:abTrendLinien,on:document.querySelector('#pgCharts .gc-k-ema[data-ema="d"]').classList.contains('on')}));
  if(f1.v===f0||f1.on===f0.includes('d'))F.push(`F: EMA 1D schaltet nicht (${f0} -> ${f1.v}, Knopf an=${f1.on})`);
  await p.evaluate(()=>document.querySelector('#pgCharts .gc-k-ema[data-ema="d"]').click());await p.waitForTimeout(200);
  if(await p.evaluate(()=>abTrendLinien)!==f0)F.push('F: zweiter Klick stellt EMA 1D nicht zurueck');
  // B) loeschen + verschieben
  const bb=await p.evaluate(ids=>{const [i1,i2]=ids;const n1=resNotes().find(x=>x.id===i1);trashResNote(n1);research.notes=research.notes.filter(x=>x!==n1);
    const n2=resNotes().find(x=>x.id===i2);delete n2.seed;n2.pm={...n2.pm,bp:1};applySeedNoteFlags();
    return {weg:!resNotes().some(x=>x.id===i1),doppel:resNotes().filter(x=>x.id===i2).length,gespeichert:snap().includes('"'+i2+'"')};},[CE[0].id,CE[1].id]);
  if(!bb.weg)F.push('B: geloeschter Analyse-Marker kommt zurueck');
  if(bb.doppel!==1)F.push(`B: verschobener Marker steht ${bb.doppel}x da`);
  if(!bb.gespeichert)F.push('B: verschobener Marker nicht gespeichert');
  E.forEach(e=>F.push('JS-Fehler: '+e));
  await b.close();
  if(GP){const ok=F.some(f=>f.startsWith('D '))&&F.some(f=>/^G .*Klammer auf Kerzen/.test(f));console.log(ok?'chartmarker --gegenprobe: ok (ohne Anordnung + Klammer in den Kerzen rot)':'chartmarker --gegenprobe: FEHLER, blieb gruen');process.exit(ok?0:1);}
  if(F.length){console.log('chartmarker: '+F.length+' Befund(e)\n  '+F.slice(0,25).join('\n  '));process.exit(1);}
  console.log(`chartmarker: ok (${CE.length} Analyse-Marker in ${new Set(CE.map(e=>e.a)).size} Assets, ${CE.filter(e=>e.bis).length} Phasen-Klammern frei von Kerzen/Kaesten, nicht gespeichert; Kaesten frei von Kerzen und einander, 3M/1Y; Tipp/Doppeltipp; Loeschen/Verschieben)`);
})().catch(e=>{console.log('chartmarker: ABBRUCH '+e.message);process.exit(1);});
