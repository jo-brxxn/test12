const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: EIN GEOEFFNETES FENSTER LIEGT IMMER GANZ OBEN (849) ══════════════════════════════
// Nutzer 2026-12-02: "Wenn ich doppeltippe auf die Markernotiz und in dem Vollbildfenster bin, oeffnet sich
// das Fenster ... unter dem anderen Fenster. Es soll aber immer so sein, dass wenn ich ein Fenster oeffne,
// egal wie, es immer ganz oben sein muss." Gemessen vorher: alle .ov auf z-index 200, die HTML-Reihenfolge
// entschied (mResNote Platz 10 lag unter mPreisGross Platz 32).
//   A) Vollbild-Chart offen, Doppeltipp-Weg (openResNote) -> Notizfenster oben (elementFromPoint)
//   B) JEDES .ov-Fenster, ueber dem Vollbild-Chart geoeffnet, liegt oben (und umgekehrt)
//   C) erneutes openM auf ein offenes Fenster laesst den Zaehler nicht wachsen; alles zu -> wieder 200
//   E) Escape schliesst das oberste Fenster (nicht das letzte im HTML)
//   D) die Nachfrage "ungespeichert" (mUnsaved) bleibt ueber allem
// --gegenprobe: ovNachOben ausgebaut (Route) -> A/B rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
(async()=>{
  const F=[];const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/main\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace("el.style.display='flex';ovNachOben(el);","el.style.display='flex';")});});
  const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
  const r=await p.evaluate(()=>{
    ['introOv','lockScreen'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove()});
    const F=[];
    const oben=id=>{const el=document.getElementById(id);const k=[...el.children].find(c=>c.getBoundingClientRect().width>20)||el;const r=k.getBoundingClientRect();
      const t=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,40));return !!t&&(t.closest('.ov')||{}).id===id;};
    const allesZu=()=>document.querySelectorAll('.ov').forEach(o=>{if(o.style.display==='flex'){o.style.display='none';o.style.zIndex='';}});
    gotoSym('AUD');
    // A
    gcAuf('AUD');const n=resNotes().find(x=>x.pm&&x.pm.a==='AUD')||resNotes()[0];
    if(n){openResNote(n.id);if(!oben('mResNote'))F.push('A: Notizfenster (Doppeltipp) liegt unter dem Vollbild-Chart');}
    allesZu();
    // B
    const ids=[...document.querySelectorAll('.ov[id]')].map(o=>o.id).filter(id=>!['mPreisGross','mUnsaved'].includes(id));
    ids.forEach(id=>{try{openM('mPreisGross');openM(id);if(!oben(id))F.push('B: '+id+' oeffnet unter dem Vollbild-Chart');allesZu();
      openM(id);openM('mPreisGross');if(!oben('mPreisGross'))F.push('B: Vollbild-Chart oeffnet unter '+id);}catch(e){F.push('B: '+id+' '+e.message);}allesZu();});
    // C
    openM('mPreisGross');openM('mResNote');const z1=document.getElementById('mResNote').style.zIndex;for(let i=0;i<50;i++)openM('mResNote');
    if(document.getElementById('mResNote').style.zIndex!==z1)F.push(`C: erneutes openM laesst den Zaehler wachsen (${z1} -> ${document.getElementById('mResNote').style.zIndex})`);
    closeM('mResNote');closeM('mPreisGross');openM('mResNote');if(document.getElementById('mResNote').style.zIndex!=='201')F.push('C: alles zu, aber der Zaehler beginnt nicht wieder bei 201 ('+document.getElementById('mResNote').style.zIndex+')');
    // E (851) Escape schliesst das OBERSTE Fenster, nicht das letzte im HTML
    openM('mPreisGross');openM('mResNote');document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    if(document.getElementById('mResNote').style.display==='flex'||document.getElementById('mPreisGross').style.display!=='flex')F.push('E: Escape schliesst nicht das oberste Fenster (Notizfenster ueber dem Vollbild-Chart)');
    try{document.getElementById('mUnsaved').style.display='none';}catch(e){}
    allesZu();
    // D
    openM('mUnsaved');if(!oben('mUnsaved'))F.push('D: mUnsaved liegt nicht ueber allem');
    allesZu();
    return {F,n:ids.length};
  });
  F.push(...r.F);E.forEach(e=>F.push('JS-Fehler: '+e));await b.close();
  if(GP){const ok=F.some(f=>/^[AB]:/.test(f));console.log(ok?`fensterstapel --gegenprobe: ok (ohne Stapel rot, ${F.length} Befunde)`:'fensterstapel --gegenprobe: FEHLER, blieb gruen');process.exit(ok?0:1);}
  if(F.length){console.log('fensterstapel: '+F.length+' Befund(e)\n  '+F.slice(0,30).join('\n  '));process.exit(1);}
  console.log(`fensterstapel: ok (${r.n} Fenster je ueber dem Vollbild-Chart oben und darunter, Doppeltipp-Weg, Zaehler begrenzt, Nachfrage ueber allem)`);
})().catch(e=>{console.log('fensterstapel: ABBRUCH '+e.message);process.exit(1);});
