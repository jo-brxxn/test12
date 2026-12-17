const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: NEBENEINANDER = SYMMETRISCH ═══════════════════════════════════
// Nutzer 2026-11-29 (Screenshot: Schere neben 3M|6M|1Y): "Ich will das Elemente
// nebeneinander immer symmetrisch sind und nicht so verschoben ... beheben ueberall".
// GEMESSEN vorher: Schere 28 px neben der Zeitraum-Leiste 34 px, oben ausgerichtet -> Mitte
// 3 px versetzt (Asset-Seite, Data, Trends); Handy 390 px Leiste zweizeilig -> 18 px. Dazu
// Carry: Paar-Auswahl 34 px neben 2Y|10Y 28 px; Kalender-Zeile Glocke 13 neben x 15 px.
// Geprueft (alle Seiten + Asset-Seiten, 1180 / 390 / 360 px): Bedienelemente, die in EINER
// Flex-Zeile nebeneinander stehen, haben
//   A) dieselbe Mitte (+-1,5 px) - immer, auch das kleinere (i);
//   B) dieselbe Hoehe (+-1,5 px) - ausser dem (i) (.info-b/.rinfo, Design-Regel "Info-i kleiner").
// Gegenprobe --gegenprobe: Schere ohne Huelle (28 px), Zeile oben ausgerichtet (alter Stand) -> rot.
// Loesung 2026-11-29: Schere in eigener .zp-Huelle (34 px wie die Leiste), Knopf bleibt 28 (Hoehenstufe S,
// check/designregeln.js E); Carry 2Y|10Y ebenso; Kalender-Glocke 15 px wie das x, Trefferflaeche 36 px.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
const TABS=['dash','cur','cal','cot','news','journal','watch','trends','sent','data','seas','pairs','notes','gameplan','carry','charts','chk','reports','econ','mx','rate','regime'];
const KLEIN_OK='.info-b,.rinfo';
(async()=>{
  const b=await chromium.launch();const F=new Map();let n=0;
  for(const vw of [1180,390,360]){
    const ctx=await b.newContext({viewport:{width:vw,height:900},serviceWorkers:'block'});const p=await ctx.newPage();
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    await p.goto('http://127.0.0.1:'+PORT+'/index.html');const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
    await p.addStyleTag({content:':root{--enter-dur:0s}'+(GP?'.br-huelle{padding:0!important;border:0!important;background:none!important}.ab-rgs,.ind-hist-range-bar,.histp-range{align-items:flex-start!important}':'')});
    await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
    const ziele=TABS.map(t=>[t,`showTab('${t}')`]).concat([['Asset USD',"gotoSym('USD')"],['Asset GOLD',"gotoSym('GOLD')"],['Asset EUR',"gotoSym('EUR')"]]);
    for(const [wo,code] of ziele){
      await p.evaluate(c=>{try{(0,eval)(c);}catch(e){}},code);await p.waitForTimeout(700);
      const r=await p.evaluate(KLEIN=>{const CTL='button,select,input:not([type=hidden]):not([type=checkbox]):not([type=radio]),.zp,.btn,.tgl,[role=group]';
        const sichtbar=e=>{const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05;};
        const name=e=>(e.tagName.toLowerCase()+'.'+String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).trim().split(/\s+/).slice(0,2).join('.')).replace(/\.$/,'');
        const out=[];let paare=0;const eltern=new Set();
        document.querySelectorAll(CTL).forEach(e=>{if(e.parentElement&&!e.closest('.zp>*')&&!e.closest('#aiDefs'))eltern.add(e.parentElement);});
        eltern.forEach(par=>{const ps=getComputedStyle(par);if(!/flex/.test(ps.display)||/column/.test(ps.flexDirection))return;
          const kids=[...par.children].filter(k=>k.matches(CTL)&&sichtbar(k));if(kids.length<2)return;
          const R=kids.map(k=>({k,r:k.getBoundingClientRect()}));
          for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i].r,c=R[j].r;if(a.bottom<=c.top||c.bottom<=a.top)continue;paare++;
            const dm=Math.abs((a.top+a.height/2)-(c.top+c.height/2)),dh=Math.abs(a.height-c.height);
            const klein=R[i].k.matches(KLEIN)||R[j].k.matches(KLEIN);
            if(dm>1.5)out.push(`A ${name(par)}: ${name(R[i].k)} und ${name(R[j].k)} - Mitte ${dm.toFixed(1)} px versetzt`);
            else if(dh>1.5&&!klein)out.push(`B ${name(par)}: ${name(R[i].k)} ${Math.round(a.height)} px neben ${name(R[j].k)} ${Math.round(c.height)} px`);}});
        return{out,paare};},KLEIN_OK);
      n+=r.paare;r.out.forEach(x=>{const k=vw+' px '+x;if(!F.has(k))F.set(k,new Set());F.get(k).add(wo);});
    }
    await ctx.close();
  }
  await b.close();
  const L=[...F].map(([k,s])=>k+' ['+[...s].join(', ')+']');
  if(GP){const ok=L.some(x=>/br-huelle|br-sch/.test(x));console.log(ok?'symmetrie --gegenprobe: ok (alte Schere gemeldet)':'symmetrie --gegenprobe: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(L.length){console.log('symmetrie: '+L.length+' Befund(e)\n  '+L.slice(0,30).join('\n  '));process.exit(1);}
  console.log(`symmetrie: ok (${n} nebeneinanderstehende Bedienelement-Paare auf 24 Ansichten x 3 Breiten: gleiche Mitte, gleiche Hoehe ausser (i))`);
})().catch(e=>{console.log('symmetrie: FEHLER '+e.message);process.exit(1);});
