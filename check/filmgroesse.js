const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: FLAGGEN-FILME OHNE WIEDERHOLTEN WELLEN-PFAD, PIXELGLEICH ═════
// Pruefdurchgang 2026-11-29. GEMESSEN vorher: jeder Flaggen-Film (aiFilm, 108
// Bilder) war 272-283 KB SVG - der Wellen-Pfad stand je Bild zweimal (Zuschnitt
// + Kontur), Bild k und k+n/2 tragen dieselbe Welle. Jeder Film wird als eigenes
// SVG-Dokument geparst: CPU 4x 100-150 ms je Film, 4,5 MB SVG nach dem Start.
// Jetzt steht jede Welle einmal in den defs, Zuschnitt + Kontur per <use>:
// 117-123 KB je Film, 2,45 MB gesamt, Long Tasks nach den Feeds ~-25 %.
// Geprueft:
//   A) jeder Flaggen-Film <= 160 KB, und kein Wellen-Pfad steht mehr als einmal im Film
//   B) PIXELGLEICH: alter Aufbau (window.__gpWelleDoppelt) gegen neuen in DERSELBEN Seite,
//      8 Flaggen x 4 Groessen, Massstab 1 und 3 auf eine Leinwand gezeichnet - 0 abweichende Werte.
//      Laeuft auch in WebKit: BROWSER=webkit (PLAYWRIGHT_BROWSERS_PATH mit webkit).
// Gegenprobe --gegenprobe: alter Aufbau auf der Hauptseite -> A rot.
// Gegenprobe --gegenprobe-pixel: neuer Film um 1 px versetzt gezeichnet -> B rot.
const pwm=require(PW);const chromium=process.env.BROWSER==='webkit'?pwm.webkit:pwm.chromium;
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe'),GPX=process.argv.includes('--gegenprobe-pixel');
const MAX_KB=160;
async function filme(b,alt){
  const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});const p=await ctx.newPage();
  await p.addInitScript(alt=>{if(alt)window.__gpWelleDoppelt=true;const C=URL.createObjectURL;window.__ft=[];
    URL.createObjectURL=function(bl){try{if(bl&&bl.type==='image/svg+xml'){const i=window.__ft.length;window.__ft.push(null);bl.text().then(t=>window.__ft[i]=t);}}catch(e){}return C.apply(this,arguments);};
    try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}},alt);
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);await p.waitForTimeout(5000);
  const t=await p.evaluate(()=>window.__ft);await ctx.close();return t.filter(Boolean);
}
(async()=>{
  const b=await chromium.launch();const F=[];
  const neu=await filme(b,GP);
  const flaggen=neu.filter(t=>/<clipPath id="w0"/.test(t));
  if(!flaggen.length)F.push('A: kein Flaggen-Film gefunden');
  flaggen.forEach((t,i)=>{
    const kb=Math.round(t.length/1024);if(kb>MAX_KB)F.push(`A: Flaggen-Film #${i} hat ${kb} KB (Grenze ${MAX_KB})`);
    const pf=[...t.matchAll(/ d="(M[^"]{200,})"/g)].map(m=>m[1]),seen=new Set();let dop=0;pf.forEach(x=>{if(seen.has(x))dop++;seen.add(x);});
    if(dop)F.push(`A: Flaggen-Film #${i}: ${dop} Wellen-Pfade doppelt`);
  });
  if(!GP){
    // B in EINER Seite: alter (window.__gpWelleDoppelt) und neuer Aufbau aus DENSELBEN
    // abgetasteten Tabellen (WebKit tastet sie zwischen zwei Laeufen nicht gleich ab).
    const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});const p=await ctx.newPage();
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    await p.goto('http://127.0.0.1:'+PORT+'/index.html');
    const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
    const r=await p.evaluate(async GPX=>{let d=0,n=0,m=0,paare=0;
      const lade=u=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(new Error('Bild laedt nicht'));im.src=u;});
      for(const id of AI_FLAG_IDS)for(const h of [14,16,34,44]){
        window.__gpWelleDoppelt=true;const fa=aiFilm(id,h);window.__gpWelleDoppelt=false;const fn=aiFilm(id,h);
        if(!fa||!fn||fa.url===fn.url)continue;paare++;
        const A=await lade(fa.url),N=await lade(fn.url);
        for(const sk of [1,3]){const w=Math.round(A.naturalWidth*sk),hh=Math.round(A.naturalHeight*sk);
          const px=(im,dx)=>{const c=document.createElement('canvas');c.width=w;c.height=hh;const g=c.getContext('2d');g.drawImage(im,dx,0,w,hh);return g.getImageData(0,0,w,hh).data;};
          const x=px(A,0),y=px(N,GPX?1:0);for(let k=0;k<x.length;k++){const q=Math.abs(x[k]-y[k]);if(q){d++;if(q>m)m=q;}}n+=x.length;}}
      return{d,n,m,paare};},GPX);
    await ctx.close();
    if(!r.paare)F.push('B: kein Film-Paar gebaut (Gegenprobe-Schalter wirkt nicht?)');
    if(r.d)F.push(`B: ${r.d} von ${r.n} Farbwerten verschieden (max ${r.m}/255) - der neue Aufbau sieht anders aus`);
    console.log(`filmgroesse: ${r.paare} Film-Paare (8 Flaggen x 4 Groessen) pixelverglichen, ${r.n} Werte, ${r.d} verschieden`);
  }
  await b.close();
  if(GPX){const ok=F.some(x=>/^B:/.test(x));console.log(ok?'filmgroesse --gegenprobe-pixel: ok (Pixelabweichung gemeldet)':'filmgroesse --gegenprobe-pixel: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(GP){const ok=F.some(x=>/^A:/.test(x));console.log(ok?'filmgroesse --gegenprobe: ok (alter Aufbau gemeldet)':'filmgroesse --gegenprobe: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(F.length){console.log('filmgroesse: '+F.length+' Befund(e)\n  '+F.slice(0,6).join('\n  '));process.exit(1);}
  console.log(`filmgroesse: ok (${flaggen.length} Flaggen-Filme je <= ${MAX_KB} KB ohne doppelte Wellen, pixelgleich zum alten Aufbau)`);
})().catch(e=>{console.log('filmgroesse: FEHLER '+e.message);process.exit(1);});
