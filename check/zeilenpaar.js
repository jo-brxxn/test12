const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: ZWEI HALB LEERE BEDIENZEILEN UEBEREINANDER = EINE ZEILE ═══════════════════════════════
// Nutzer 2026-12-06 (Foto "Economic events", Month|Past unter Forex Factory/High-impact/Alert/Refresh):
// "hier stehen jetzt 2 ... Auswahl-Buttons ... in 2 Zeilen, obwohl sie auch in einer stehen koennten. Das
// heisst, in der einen Zeile ist der rechte Teil komplett frei und in der anderen der linke Teil ... Mach
// das gefaelligst in eine Zeile und perfekt nebeneinander. Schau auch, wo das noch auf der Webseite ist ...
// Ich moechte generell wenig Weissflaechen auf der Webseite haben."
// GEMESSEN vorher (1000 px, GBP, Past): Werkzeugzeile y 149, Knoepfe x 461-961 (links 346 px frei);
// Month|Past y 192, x 115-240 (rechts 721 px frei) - zusammen 632 von 846 px.
// Geprueft (alle Seiten, Asset-Seiten, Kalenderfenster Month + Past; 1180 / 390 px): zwei direkt
// aufeinanderfolgende Geschwister-Zeilen, die NUR Bedienelemente tragen, duerfen nicht so stehen, dass
// ihre Inhalte waagrecht nebeneinander passen (eine links, die andere rechts, >= 8 px Luft).
// --gegenprobe: alter Aufbau des Kalenderfensters (zwei Zeilen) -> rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
const TABS=['dash','cur','cal','cot','news','journal','watch','trends','sent','data','seas','pairs','notes','gameplan','carry','charts','chk','reports','econ','mx','rate','regime'];
(async()=>{
  const b=await chromium.launch();const F=new Map();let n=0;
  for(const vw of [1180,390]){
    const ctx=await b.newContext({viewport:{width:vw,height:900},serviceWorkers:'block'});
    if(GP)await ctx.route(/\/js\/main\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).split('calToolbarHtml(calSichtSegHtml())').join('calToolbarHtml()+calSichtLeisteHtml()')});});
    const p=await ctx.newPage();
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    await p.goto('http://127.0.0.1:'+PORT+'/index.html');const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
    await p.addStyleTag({content:':root{--enter-dur:0s}'});
    await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
    const ziele=TABS.map(t=>[t,`showTab('${t}')`]).concat([['Asset USD',"gotoSym('USD')"],['Asset GOLD',"gotoSym('GOLD')"],['Asset GBP',"gotoSym('GBP')"],
      ['Kalenderfenster Month',"gotoSym('GBP');openAssetCal('GBP');setAbCalSicht('month')"],['Kalenderfenster Past',"setAbCalSicht('past')"]]);
    for(const [wo,code] of ziele){
      await p.evaluate(c=>{try{(0,eval)(c);}catch(e){}},code);await p.waitForTimeout(wo.startsWith('Asset')||wo.startsWith('Kal')?1000:600);
      const r=await p.evaluate(()=>{
        const CTL='button,select,input:not([type=hidden]),a.btn,.zp,[role=group],.btn,.tgl';
        const sicht=e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05;};
        const offen=[...document.querySelectorAll('.ov')].filter(o=>o.style.display!=='none'&&sicht(o));
        const wurzel=offen.length?offen[offen.length-1]:document.querySelector('.page.active,.pg.active,main')||document.body;
        // Zeile = nur Bedienelemente: jedes sichtbare Blatt liegt in einem Bedienelement
        const ausdehnung=z=>{let l=1e9,r=-1e9,nur=true,hat=false;
          z.querySelectorAll('*').forEach(e=>{if(!sicht(e))return;if([...e.children].some(sicht))return;
            const inCtl=e.matches(CTL)?e:e.closest(CTL);if(inCtl&&z.contains(inCtl)){hat=true;const q=inCtl.getBoundingClientRect();l=Math.min(l,q.left);r=Math.max(r,q.right);}else if((e.textContent||'').trim()||e.tagName==='IMG'||e.tagName==='CANVAS')nur=false;});
          if(!z.children.length&&z.matches(CTL)){hat=true;const q=z.getBoundingClientRect();l=q.left;r=q.right;}
          return hat&&nur?{l,r}:null;};
        const out=[];
        wurzel.querySelectorAll('*').forEach(par=>{if(!sicht(par))return;const kids=[...par.children].filter(sicht);if(kids.length<2)return;
          const pw=par.getBoundingClientRect().width;
          for(let i=0;i+1<kids.length;i++){const A=kids[i],B=kids[i+1];if(A.matches(CTL)&&B.matches(CTL)&&getComputedStyle(par).display.includes('flex'))continue;
            const a=A.getBoundingClientRect(),c=B.getBoundingClientRect();
            if(a.height>60||c.height>60||a.width<pw*0.8||c.width<pw*0.8)continue;
            if(c.top<a.bottom-1||c.top-a.bottom>16)continue;
            const ea=ausdehnung(A),eb=ausdehnung(B);if(!ea||!eb)continue;
            if(ea.l>=eb.r+8||eb.l>=ea.r+8){const nm=e=>(e.tagName.toLowerCase()+'.'+String(e.className||'').trim().split(/\s+/)[0]).replace(/\.$/,'');
              out.push(`${nm(A)} (x ${Math.round(ea.l)}-${Math.round(ea.r)}) ueber ${nm(B)} (x ${Math.round(eb.l)}-${Math.round(eb.r)})`);}}
        });return out;});
      n++;r.forEach(x=>{const k=`${wo} ${vw}px: ${x}`;F.set(k,1);});
    }
    await ctx.close();
  }
  await b.close();
  const L=[...F.keys()];
  if(GP){const ok=L.some(x=>/Kalenderfenster Past/.test(x));console.log(ok?'zeilenpaar --gegenprobe: ok (zwei Zeilen im Kalenderfenster rot)':'zeilenpaar --gegenprobe: FEHLER, blieb gruen');process.exit(ok?0:1);}
  if(L.length){console.log(`zeilenpaar: ${L.length} Befund(e)`);L.forEach(x=>console.log('  '+x));process.exit(1);}
  console.log(`zeilenpaar: ok (${n} Ansichten, keine zwei halb leeren Bedienzeilen uebereinander)`);
})();
