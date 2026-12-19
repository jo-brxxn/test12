const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: KI-LAGE (947, 2026-12-19) ═══════════════════════════════════
// Nutzer 2026-12-18: Besonderheiten in den Daten per KI (Dashboard, Karte Your insights) + "in der Notes-Kategorie
// die Wirtschaft darstellen". Datei ki_lage.json, Anzeige js/kilage.js.
//   A) Datei: stand (Datum), markt 3-5 Punkte mit b + t + q (Herkunft), wirtschaft je Waehrung infl/lab/eco
//   Z) KEINE Ziffern in den KI-Texten (Regel 4: KI ordnet ein, Zahlen kommen aus den Feeds)
//   S) veraltet: stand aelter als 4 Tage -> rot (die Tagesroutine schreibt die Datei)
//   B) Browser: Dashboard zeigt "What stands out" mit den Punkten; Notes -> Economy zeigt je Waehrung 3 Saeulen,
//      der Score daneben = rubScoreByName (live, nicht aus der Datei)
// Gegenprobe --gegenprobe: Ziffer in einen Text + Economy-Ansicht ohne Karten -> Z und B rot.
const fs=require('fs'),path=require('path');
const GP=process.argv.includes('--gegenprobe');const PORT=process.env.PORT||8935;const F=[];
const W=path.join(__dirname,'..');const D=JSON.parse(fs.readFileSync(path.join(W,'ki_lage.json'),'utf8'));
if(GP)D.markt[0].t+=' at 4.6';
if(!/^\d{4}-\d\d-\d\d$/.test(D.stand||''))F.push('A: stand fehlt');
else if(Date.now()-Date.parse(D.stand+'T23:59:59Z')>4*864e5)F.push('S: ki_lage.json vom '+D.stand+' - aelter als 4 Tage');
const m=D.markt||[];if(m.length<3||m.length>5)F.push('A: '+m.length+' Punkte in markt (3-5)');
m.forEach((x,i)=>{if(!['bull','bear','neu'].includes(x.b)||!x.t||!(x.q||[]).length)F.push('A: markt '+(i+1)+' ohne b/t/q');});
const w=D.wirtschaft||{};if(Object.keys(w).length<5)F.push('A: wirtschaft nur '+Object.keys(w).length+' Waehrungen');
Object.entries(w).forEach(([c,v])=>['infl','lab','eco'].forEach(k=>{if(!v[k])F.push('A: wirtschaft '+c+' ohne '+k);}));
const texte=[...m.map(x=>['markt',x.t]),...Object.entries(w).flatMap(([c,v])=>Object.entries(v).map(([k,t])=>[c+'.'+k,t]))];
texte.forEach(([wo,t])=>{if(/\d/.test(String(t)))F.push('Z: Ziffer im KI-Text '+wo+': "'+t+'"');});
(async()=>{
  const {chromium}=require(PW);const { wartenBisDatenDa } = require('./warten.js');
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/kilage\.js/,async r=>{const res=await r.fetch();let t=await res.text();t=t.replace("const karten=Object.keys(w)","const karten=[]");r.fulfill({response:res,body:t});});
  const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  try{await p.goto('http://127.0.0.1:'+PORT+'/index.html');}catch(e){console.log('Kein Testserver auf Port '+PORT);process.exit(1);}
  await wartenBisDatenDa(p);
  await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});showTab('dash');});
  await p.waitForFunction(()=>document.querySelector('.ki-markt li'),null,{timeout:12000}).catch(()=>{});
  const n=await p.evaluate(()=>document.querySelectorAll('.ki-markt li').length);
  if(n<3)F.push('B: Dashboard zeigt '+n+' Punkte "What stands out"');
  await p.evaluate(()=>{showTab('notiz');npSicht('eco');});await p.waitForTimeout(1200);
  const E=await p.evaluate(()=>[...document.querySelectorAll('.ki-w-k')].map(k=>{const id=k.querySelector('.ki-w-kopf b').textContent.trim(),s=syms.find(x=>x.id===id);
    return{id,z:[...k.querySelectorAll('.ki-w-z')].map(z=>({sc:z.querySelector('.ki-w-sc').textContent.trim(),l:z.querySelector('.ki-w-l').textContent.trim()})),
      soll:['Inflation','Labour Market','Economic Growth'].map(r=>{const v=rubScoreByName(s,r);return(v>0?'+':'')+v.toFixed(1);})};}));
  if(E.length<5)F.push('B: Economy zeigt '+E.length+' Waehrungskarten');
  E.forEach(k=>{if(k.z.length!==3)F.push('B: '+k.id+' '+k.z.length+' Saeulen');k.z.forEach((z,i)=>{if(z.sc!==k.soll[i])F.push('B: '+k.id+' '+z.l+' zeigt '+z.sc+', live '+k.soll[i]);});});
  if(err.length)F.push('B: JS-Fehler '+err.slice(0,2).join(' | '));
  await b.close();
  if(F.length){console.log('kilage: ROT\n  '+F.join('\n  '));process.exit(1);}
  console.log('kilage: OK (Datei, keine Ziffern, Dashboard + Economy mit Live-Scores)');
})();
