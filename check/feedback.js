const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: FEEDBACK (950, 2026-12-19) ═══════════════════════════════════
// Nutzer 2026-12-19: "auf der Report-Seite noch ein Segment ... Feedback ... da sagst du alles, was ich verbessern
// muss, auf der Webseite ... die direkte Kommunikation von dir zu mir". Datei feedback.json, Anzeige js/berichte.js.
//   A) Datei: stand, je Punkt id (eindeutig), art decision|weakness|data, prio high|mid|low, titel, 1-8 Stichpunkte
//      je hoechstens 160 Zeichen (Regel 10: kein Fliesstext), ziel nur {sym} oder {tab}
//   S) veraltet: stand aelter als 8 Tage -> rot (Routinen pflegen die Datei)
//   B) Browser: Reports hat das Segment Reports|Feedback; Feedback zeigt genau die offenen Punkte als Karten, jede mit
//      Titel + Stichpunkten; Ziel-Knopf ruft eine vorhandene Funktion; zurueck auf Reports zeigt wieder Deckblaetter
// Gegenprobe --gegenprobe: Feedback-Ansicht ohne Karten + Stichpunkt mit Fliesstext -> A und B rot.
const fs=require('fs'),path=require('path');
const GP=process.argv.includes('--gegenprobe');const PORT=process.env.PORT||8935;const F=[];
const W=path.join(__dirname,'..');const D=JSON.parse(fs.readFileSync(path.join(W,'feedback.json'),'utf8'));
if(GP)D.punkte[0].punkte.push('This is a long sentence that keeps going and going so that it becomes real flowing text which the rule says must never appear anywhere on the page at all, not in a card and not in a window.');
if(!/^\d{4}-\d\d-\d\d$/.test(D.stand||''))F.push('A: stand fehlt');
else if(Date.now()-Date.parse(D.stand+'T23:59:59Z')>8*864e5)F.push('S: feedback.json vom '+D.stand+' - aelter als 8 Tage');
const P=D.punkte||[];const ids=new Set();
P.forEach((p,i)=>{const w='Punkt '+(p.id||i+1);
  if(!p.id||ids.has(p.id))F.push('A: '+w+' ohne/doppelte id');ids.add(p.id);
  if(!['decision','weakness','data'].includes(p.art))F.push('A: '+w+' art '+p.art);
  if(!['high','mid','low'].includes(p.prio))F.push('A: '+w+' prio '+p.prio);
  if(!p.titel||p.titel.length>80)F.push('A: '+w+' titel fehlt/zu lang');
  const n=(p.punkte||[]).length;if(n<1||n>8)F.push('A: '+w+' '+n+' Stichpunkte (1-8)');
  (p.punkte||[]).forEach(t=>{if(String(t).length>160)F.push('A: '+w+' Stichpunkt > 160 Zeichen');});
  if(p.ziel&&!(p.ziel.sym||p.ziel.tab))F.push('A: '+w+' ziel ohne sym/tab');
  if(p.status&&!['open','done'].includes(p.status))F.push('A: '+w+' status '+p.status);});
const offen=P.filter(p=>p.status!=='done').length;
(async()=>{
  const {chromium}=require(PW);const { wartenBisDatenDa } = require('./warten.js');
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/berichte\.js/,async r=>{const res=await r.fetch();let t=await res.text();t=t.replace("${g.map(fbKarte).join('')}","");r.fulfill({response:res,body:t});});
  const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');sessionStorage.removeItem('fxpro_rep_sicht');}catch(e){}});
  try{await p.goto('http://127.0.0.1:'+PORT+'/index.html');}catch(e){console.log('Kein Testserver auf Port '+PORT);process.exit(1);}
  await wartenBisDatenDa(p);
  await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});showTab('reports');});
  await p.waitForFunction(()=>document.querySelector('#repBody .rep-zp'),null,{timeout:12000}).catch(()=>{});
  const knopf=await p.evaluate(()=>{const b=[...document.querySelectorAll('#repBody .rep-zp button')].find(x=>/^Feedback/.test(x.textContent.trim()));if(!b)return false;b.click();return true;});
  if(!knopf)F.push('B: kein Segment-Knopf "Feedback" auf Reports');
  await p.waitForFunction(()=>document.querySelector('#repBody .fb-k, #repBody .fb-info'),null,{timeout:12000}).catch(()=>{});
  const K=await p.evaluate(()=>({n:document.querySelectorAll('#repBody .fb-k').length,leer:[...document.querySelectorAll('#repBody .fb-k')].filter(k=>!k.querySelector('.fb-titel')?.textContent.trim()||!k.querySelector('.fb-ul li')).length,
    ziele:[...document.querySelectorAll('#repBody .fb-go')].map(b=>(b.getAttribute('onclick')||'').match(/^(\w+)\(/)?.[1]).filter(f=>typeof window[f]!=='function')}));
  if(K.n!==offen)F.push('B: Feedback zeigt '+K.n+' Karten, offen in der Datei '+offen);
  if(K.leer)F.push('B: '+K.leer+' Karten ohne Titel/Stichpunkte');
  if(K.ziele.length)F.push('B: Ziel-Knopf ohne Funktion: '+K.ziele.join(', '));
  await p.evaluate(()=>berSicht('lib'));await p.waitForTimeout(800);
  const dk=await p.evaluate(()=>document.querySelectorAll('#repBody .rep-cover').length);
  if(!dk)F.push('B: zurueck auf Reports ohne Deckblaetter');
  if(err.length)F.push('B: JS-Fehler '+err.slice(0,2).join(' | '));
  await b.close();
  if(F.length){console.log('feedback: ROT\n  '+F.join('\n  '));process.exit(1);}
  console.log('feedback: OK ('+offen+' offene Punkte, Segment, Karten, Ziel-Knoepfe)');
})();
