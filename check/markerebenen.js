const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: MARKER-EBENEN + DATEIEN JE ASSET (931) ══════════════════════════════════════════════════
// Nutzer 2026-12-17: "die Marker in einer eigenen Datei speichern mit einer festen Struktur und erst laden, wenn der
// passende Chart geoeffnet wird" + Ebenen "Grob ... Detailliert ... Mittel, ungefaehr alle 4 Tage ... umschaltbar" +
// gemeinsame Treiber "als einen Marker" + "zwei Marker an einem Tag ist auch moeglich".
//   Q) markers/<A>.json + index.json sind genau das, was tools/marker.mjs aus markers/quelle/ baut (nicht von Hand)
//   B) der Bauer bricht ab: Ebene fehlt, 3 Marker an einem Tag, Gruppe mit Paar-Vergleich, Quelle fehlt
//   S) Ebene ist gesynct (cloudPush data / cloudPull cd / Export / Import)
//   L) beim Start wird nichts aus markers/ geladen; Chart AMD oeffnen -> nur index.json + AMD.json
//   E) Coarse/Medium/Detail im Chart-Kopf: gcEbene wechselt, Knopf an, der Chart zeigt genau die Marker der Ebene
//   G) Gruppen-Marker (beide Waehrungen) steht im Paar-Chart EINMAL
// --gegenprobe: Ebenen-Filter + Paar-Entdopplung aus grosschart.js entfernt -> E und G rot.
const {chromium}=require(PW);const fs=require('fs'),path=require('path');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
const ROOT=path.join(__dirname,'..'),MD=path.join(ROOT,'markers');
(async()=>{
  const F=[];
  const {bauen}=await import(path.join(ROOT,'tools','marker.mjs'));
  // Q
  const q=fs.readdirSync(path.join(MD,'quelle')).filter(f=>f.endsWith('.json')).sort().map(f=>[f,JSON.parse(fs.readFileSync(path.join(MD,'quelle',f),'utf8')).events||[]]);
  const g=bauen(q);if(g.F.length)F.push('Q: Quelle fehlerhaft: '+g.F.slice(0,3).join(' | '));
  const idx=JSON.parse(fs.readFileSync(path.join(MD,'index.json'),'utf8')).assets;
  g.je.forEach((ev,a)=>{const f=path.join(MD,a+'.json');if(!fs.existsSync(f))return F.push(`Q: ${a}.json fehlt - node tools/marker.mjs laufen lassen`);
    if(JSON.stringify(JSON.parse(fs.readFileSync(f,'utf8')).events)!==JSON.stringify(ev))F.push(`Q: ${a}.json weicht von der Quelle ab - node tools/marker.mjs`);
    if(!idx[a])F.push(`Q: ${a} fehlt in index.json`);});
  Object.keys(idx).forEach(a=>{if(!g.je.has(a))F.push(`Q: index.json nennt ${a} ohne Quelle`);});
  // B
  const ok={id:'x1',a:'AUD',d:'2026-12-01',b:'bull',st:'mittel',t:'RBA hawkish',p:[],src:'Reuters, Dec 1'};
  const faelle=[['Ebene fehlt',[Object.assign({},ok,{st:undefined})]],['3 am Tag',[ok,Object.assign({},ok,{id:'x2'}),Object.assign({},ok,{id:'x3'})]],
    ['Gruppe Paar-Vergleich',[{id:'g1',g:'Risk-on',a:{AUD:'bull',JPY:'bear'},d:'2026-12-01',st:'mittel',t:'AUD/JPY higher',src:'x'}]],['Quelle fehlt',[Object.assign({},ok,{src:''})]]];
  faelle.forEach(([n,ev])=>{if(!bauen([['t.json',ev]]).F.length)F.push('B: Bauer bricht nicht ab bei: '+n);});
  if(bauen([['t.json',[ok,Object.assign({},ok,{id:'x2'})]]]).F.length)F.push('B: zwei Marker an einem Tag werden abgelehnt (erlaubt)');
  {const r=bauen([['t.json',[{id:'g2',g:'Risk-on',a:{AUD:'bull',JPY:'bear'},d:'2026-12-01',st:'grob',t:'Risk-on',src:'x'}]]]).je;
   if(!(r.get('AUD')&&r.get('JPY')&&r.get('JPY')[0].b==='bear'&&r.get('AUD')[0].grp==='g2'))F.push('B: Gruppen-Marker nicht in jede Mitglieds-Datei mit eigener Richtung');}
  // S
  const mj=fs.readFileSync(path.join(ROOT,'js','main.js'),'utf8');
  if((mj.match(/data\.gcEbene=gcEbene/g)||[]).length<2)F.push('S: gcEbene nicht in cloudPush + Export');
  if(!/cd\.gcEbene!==undefined/.test(mj))F.push('S: gcEbene nicht in cloudPull');
  if(!/_imp\.gcEbene!==undefined/.test(mj))F.push('S: gcEbene nicht im Import');
  // Browser
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/grosschart\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace('const ebeneOk = (n, st) => !n.pm.st || n.pm.st === st;','const ebeneOk = () => true;').replace(".filter(n => !n.pm.g || (gs.has(n.pm.g) ? false : (gs.add(n.pm.g), true)));",";")});});
  // G: Gruppen-Marker in EUR und USD einspielen (Antwort der Dateien ergaenzt)
  const GRP=a=>({id:'cg_test_'+a,a,b:a==='EUR'?'bull':'bear',d:'2026-12-10',st:'detail',t:'Test driver',p:['Same driver: EUR ▲ · USD ▼'],src:'Test',grp:'cg_test',g:'Test'});
  await ctx.route(/\/markers\/(EUR|USD)\.json/,async r=>{const res=await r.fetch();const j=JSON.parse(await res.text());const a=r.request().url().includes('EUR.json')?'EUR':'USD';j.events.push(GRP(a));await r.fulfill({response:res,body:JSON.stringify(j)});});
  const p=await ctx.newPage();const E=[],R=[];p.on('pageerror',e=>E.push(e.message));
  p.on('request',r=>{const u=r.url();if(u.includes('/markers/'))R.push(u.split('/markers/')[1].split('?')[0]);});
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');sessionStorage.setItem('fxpro_unlocked','1');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);await p.waitForTimeout(1500);
  if(R.length)F.push('L: beim Start geladen: '+R.join(', '));
  await p.evaluate(()=>{['introOv','lockScreen'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove()});document.querySelectorAll('.modal-bg').forEach(m=>m.style.display='none');gcAuf('AMD');});
  await p.waitForFunction(()=>resNotes().some(n=>n.seed==='ce'&&n.pm.a==='AMD'),null,{timeout:15000}).catch(()=>F.push('L: AMD-Marker kamen nach dem Oeffnen nicht'));
  {const x=[...new Set(R)].sort().join(',');if(x!=='AMD.json,index.json')F.push('L: beim Oeffnen von AMD geladen: '+x+' (erwartet AMD.json,index.json)');}
  const amd=JSON.parse(fs.readFileSync(path.join(MD,'AMD.json'),'utf8')).events;
  for(const st of ['grob','mittel','detail']){
    await p.evaluate(st=>document.querySelector(`#mPreisGross [data-st="${st}"]`).click(),st);await p.waitForTimeout(250);
    const z=await p.evaluate(()=>({e:gcEbene,on:[...document.querySelectorAll('#mPreisGross [data-st].on')].map(b=>b.dataset.st).join(),n:gcZustand().notes}));
    const soll=amd.filter(e=>e.st===st).length;
    if(z.e!==st||z.on!==st)F.push(`E: Knopf ${st} schaltet nicht (gcEbene=${z.e}, an=${z.on})`);
    if(z.n!==soll)F.push(`E: Ebene ${st}: Chart zeigt ${z.n} Marker, Datei hat ${soll}`);
  }
  await p.evaluate(()=>{closeM('mPreisGross');gcAuf('EUR/USD');});
  await p.waitForFunction(()=>resNotes().some(n=>n.id==='cg_test_USD'),null,{timeout:15000}).catch(()=>F.push('G: Test-Gruppe nicht geladen'));
  await p.evaluate(()=>document.querySelector('#mPreisGross [data-st="detail"]').click());await p.waitForTimeout(300);
  {const n=await p.evaluate(()=>{const z=gcZustand();return z.notes;});// 936: echte Gruppen (Backfill) stehen in BEIDEN Dateien -> erwartet = eindeutig je grp (sonst je Id)
   const ein=new Set((JSON.parse(fs.readFileSync(path.join(MD,'EUR.json'),'utf8')).events.concat(JSON.parse(fs.readFileSync(path.join(MD,'USD.json'),'utf8')).events)).filter(e=>e.st==='detail').map(e=>e.grp||e.id)).size;
   if(n!==ein+1)F.push(`G: Paar EUR/USD zeigt ${n} Detail-Marker, erwartet ${ein+1} (Gruppe einmal)`);}
  await p.evaluate(()=>{gcEbeneSetzen('mittel');closeM('mPreisGross');});
  E.forEach(e=>F.push('JS-Fehler: '+e));
  await b.close();
  if(GP){const ok=F.some(f=>f.startsWith('E: Ebene'))&&F.some(f=>f.startsWith('G: Paar'));console.log(ok?'markerebenen --gegenprobe: ok (ohne Filter/Entdopplung rot)':'markerebenen --gegenprobe: FEHLER, blieb gruen\n  '+F.join('\n  '));process.exit(ok?0:1);}
  if(F.length){console.log('markerebenen: '+F.length+' Befund(e)\n  '+F.slice(0,25).join('\n  '));process.exit(1);}
  console.log(`markerebenen: ok (${g.je.size} Dateien = Quelle, Bauer bricht bei 4 Fehlern ab, Ebene gesynct, nichts beim Start, AMD laedt nur seine Datei, 3 Ebenen filtern, Gruppe im Paar einmal)`);
})().catch(e=>{console.log('markerebenen: ABBRUCH '+e.message);process.exit(1);});
