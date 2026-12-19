const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: FENSTER WANDERN NICHT SEITLICH (949, 2026-12-19) ════════════
// Nutzer (iPad-Screenshot, Bericht-Fenster): "die pdf [fuellt] das Fenster nicht richtig aus und man kann sie nach
// links und rechts bewegen obwohl man alles sieht". Ursache: .modal hat overflow-y:auto -> overflow-x wird ebenfalls
// auto; Safari laesst das Fenster schon bei Subpixel-Ueberstand seitlich wandern (Chromium misst 0 px - deshalb
// prueft der Waechter den berechneten Stil, nicht nur den Ueberstand).
//   A) jedes Fenster (.ov > .modal, alle 60+): overflow-x = hidden, und nichts steht ueber (scrollWidth <= clientWidth)
//   B) Bericht-Fenster bei 1180 px (iPad quer) und 1440: das Blatt .rdoc ist so breit wie der Leser #repLeser
// Gegenprobe --gegenprobe: alter Stand (overflow-x auto, Blatt max 820 px) -> A und B rot.
const {chromium}=require(PW);const { wartenBisDatenDa } = require('./warten.js');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');const F=[];
(async()=>{
  const b=await chromium.launch();
  for(const W of [1180,1440,390]){
    const ctx=await b.newContext({viewport:{width:W,height:W<500?844:820},serviceWorkers:'block'});const p=await ctx.newPage();p.on('dialog',d=>d.dismiss());
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    try{await p.goto('http://127.0.0.1:'+PORT+'/index.html');}catch(e){console.log('Kein Testserver auf Port '+PORT);process.exit(1);}
    await wartenBisDatenDa(p);
    if(GP)await p.addStyleTag({content:'.modal{overflow-x:auto!important}.modal.rdoc-modal .rdoc{max-width:820px!important}'});
    await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
    const A=await p.evaluate(()=>{const o=[];document.querySelectorAll('.ov').forEach(ov=>{const m=ov.querySelector(':scope>.modal');if(!m)return;const d=ov.style.display;ov.style.display='flex';
      const s=getComputedStyle(m);if(s.overflowX!=='hidden')o.push(ov.id+' overflow-x '+s.overflowX);if(m.scrollWidth>m.clientWidth)o.push(ov.id+' '+m.scrollWidth+'>'+m.clientWidth);ov.style.display=d;});return o;});
    A.slice(0,5).forEach(x=>F.push(W+'px A: '+x));if(A.length>5)F.push(W+'px A: … +'+(A.length-5));
    if(W>=1180){
      await p.evaluate(()=>{document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});showTab('reports');});await p.waitForTimeout(1200);
      await p.evaluate(()=>{const c=document.querySelector('.rep-cover');if(c)c.click();});
      await p.waitForFunction(()=>document.querySelector('#mReport .rdoc'),null,{timeout:10000}).catch(()=>{});
      const B=await p.evaluate(()=>{const d=document.querySelector('#mReport .rdoc'),l=document.getElementById('repLeser');return d&&l?{d:Math.round(d.getBoundingClientRect().width),l:Math.round(l.getBoundingClientRect().width)}:null;});
      if(!B)F.push(W+'px B: Bericht-Fenster ohne Blatt');else if(B.l-B.d>2)F.push(W+'px B: Blatt '+B.d+' px im '+B.l+' px breiten Leser');
    }
    await ctx.close();
  }
  await b.close();
  if(F.length){console.log('fensterquer: ROT\n  '+F.join('\n  '));process.exit(1);}
  console.log('fensterquer: OK (alle Fenster overflow-x hidden ohne Ueberstand, Bericht-Blatt fuellt den Leser)');
})();
