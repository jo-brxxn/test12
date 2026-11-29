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
//   B) PIXELGLEICH: alter Aufbau (window.__gpWelleDoppelt, zweite Seite) gegen neuen,
//      jeder Film in Massstab 1 und 3 auf eine Leinwand gezeichnet - 0 abweichende Werte
// Gegenprobe --gegenprobe: alter Aufbau auf der Hauptseite -> A rot.
// Gegenprobe --gegenprobe-pixel: Kontur im neuen Film 1,6 statt 0,6 breit -> B rot.
const {chromium}=require(PW);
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
  let neu=await filme(b,GP);
  if(GPX)neu=neu.map(t=>t.replace(/stroke-width=".6"/g,'stroke-width="1.6"'));
  const flaggen=neu.filter(t=>/<clipPath id="w0"/.test(t));
  if(!flaggen.length)F.push('A: kein Flaggen-Film gefunden');
  flaggen.forEach((t,i)=>{
    const kb=Math.round(t.length/1024);if(kb>MAX_KB)F.push(`A: Flaggen-Film #${i} hat ${kb} KB (Grenze ${MAX_KB})`);
    const pf=[...t.matchAll(/ d="(M[^"]{200,})"/g)].map(m=>m[1]),seen=new Set();let dop=0;pf.forEach(x=>{if(seen.has(x))dop++;seen.add(x);});
    if(dop)F.push(`A: Flaggen-Film #${i}: ${dop} Wellen-Pfade doppelt`);
  });
  if(!GP){
    const alt=await filme(b,true);
    const fehlt=neu.filter(t=>/<clipPath id="w0"/.test(t)).map(t=>[t.match(/href="#ai-([A-Za-z0-9]+)"/),t.match(/^<svg[^>]*?width="([\d.]+)" height="([\d.]+)"/)]).filter(([a,b])=>!a||!b).length;
    if(fehlt)F.push(`B: ${fehlt} Flaggen-Film(e) ohne erkennbare Flagge/Groesse`);
    const ctx=await b.newContext({deviceScaleFactor:1});const p=await ctx.newPage();await p.setContent('<html><body></body></html>');
    // Paare ueber Flagge + Groesse, NICHT ueber die Reihenfolge: welcher Film zuerst im
    // Leerlauf gebaut wird, haengt an der Zeit (erster Entwurf verglich so verschiedene Flaggen).
    const schl=t=>{const id=(t.match(/href="#ai-([A-Za-z0-9]+)"/)||[])[1],wh=(t.match(/^<svg[^>]*?width="([\d.]+)" height="([\d.]+)"/)||[]).slice(1).join('x');return id&&wh?id+'|'+wh:null;};
    const altM=new Map(alt.map(t=>[schl(t),t]));
    let d=0,n=0,m=0,paare=0;
    for(const z of neu){const k=schl(z),a=k&&altM.get(k);if(!a||a===z)continue;paare++;const i0={a,z};
      for(const sk of [1,3]){const r=await p.evaluate(async([a,z,sk])=>{const lade=t=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=URL.createObjectURL(new Blob([t],{type:'image/svg+xml'}));});
        const A=await lade(a),N=await lade(z);const w=Math.round(A.naturalWidth*sk),h=Math.round(A.naturalHeight*sk);
        const px=im=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(im,0,0,w,h);return g.getImageData(0,0,w,h).data;};
        const x=px(A),y=px(N);let d=0,m=0;for(let k=0;k<x.length;k++){const q=Math.abs(x[k]-y[k]);if(q){d++;if(q>m)m=q;}}return{d,m,n:x.length};},[i0.a,i0.z,sk]);
        d+=r.d;n+=r.n;m=Math.max(m,r.m);}}
    if(!paare)F.push('B: kein geaenderter Film zum Vergleichen (Aufbau gleich?)');
    if(d)F.push(`B: ${d} von ${n} Farbwerten verschieden (max ${m}/255) - der neue Aufbau sieht anders aus`);
    console.log(`filmgroesse: ${paare} Flaggen-Filme pixelverglichen (${n} Werte, ${d} verschieden)`);
  }
  await b.close();
  if(GPX){const ok=F.some(x=>/^B:/.test(x));console.log(ok?'filmgroesse --gegenprobe-pixel: ok (Pixelabweichung gemeldet)':'filmgroesse --gegenprobe-pixel: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(GP){const ok=F.some(x=>/^A:/.test(x));console.log(ok?'filmgroesse --gegenprobe: ok (alter Aufbau gemeldet)':'filmgroesse --gegenprobe: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(F.length){console.log('filmgroesse: '+F.length+' Befund(e)\n  '+F.slice(0,6).join('\n  '));process.exit(1);}
  console.log(`filmgroesse: ok (${flaggen.length} Flaggen-Filme je <= ${MAX_KB} KB ohne doppelte Wellen, pixelgleich zum alten Aufbau)`);
})().catch(e=>{console.log('filmgroesse: FEHLER '+e.message);process.exit(1);});
