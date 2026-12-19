const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: LAST RESULTS JE AKTIE (946, 2026-12-19) ═════════════════════
// Nutzer 2026-12-18 ("Nummer 4 auch"): nach jedem 10-Q/8-K eine kurze
// Zusammenfassung je Aktie in der Earnings-Karte. Zahlen im Chart bleiben aus
// der SEC (stock_data.json), die Punkte stehen in earnings_notes.json.
// Geprueft:
//   A) Datei: jede der 24 Aktien hat einen Eintrag; 1-6 Punkte (b bull|bear|neu, <=150 Zeichen);
//      datum >= Quartalsende und nicht in der Zukunft; jede Quelle mit Titel, Seite, https-Link, Datum >= Quartalsende
//   S) veraltet: hat die SEC (stock_data.quartale) schon ein neueres Quartal als die Zusammenfassung -> rot
//      (die Routine muss nach dem Zahlentermin nachziehen)
//   B) Browser: NVDA + TSM (TSM ohne SEC-Quartale) zeigen "Last results" mit Punkten und zugeklapptem Sources-Block
// Gegenprobe --gegenprobe: NVDA ohne Quellen + ausgelieferte Datei ohne Punkte -> A und B rot.
const fs=require('fs'),path=require('path');
const GP=process.argv.includes('--gegenprobe');const PORT=process.env.PORT||8935;
const W=path.join(__dirname,'..');const F=[];
const ids=[...fs.readFileSync(path.join(W,'js/aktien.js'),'utf8').matchAll(/ids:\[([^\]]+)\]/g)].flatMap(m=>m[1].match(/'([A-Z]+)'/g).map(x=>x.slice(1,-1)));
const N=JSON.parse(fs.readFileSync(path.join(W,'earnings_notes.json'),'utf8'));
if(GP)N.stocks.NVDA.quellen=[];
let SD={stocks:{}};try{SD=JSON.parse(fs.readFileSync(path.join(W,'stock_data.json'),'utf8'));}catch(e){}
const heute=new Date().toISOString().slice(0,10);
if(ids.length<20)F.push('A: nur '+ids.length+' Aktien in js/aktien.js gefunden');
for(const id of ids){
  const n=N.stocks[id];if(!n){F.push('A: '+id+' fehlt in earnings_notes.json');continue;}
  if(!n.q||!/^\d{4}-\d\d-\d\d$/.test(n.ende||'')||!/^\d{4}-\d\d-\d\d$/.test(n.datum||''))F.push('A: '+id+' ohne q/ende/datum');
  if(n.datum<n.ende)F.push('A: '+id+' gemeldet vor Quartalsende');
  if(n.datum>heute)F.push('A: '+id+' Meldedatum in der Zukunft');
  const p=n.punkte||[];if(p.length<1||p.length>6)F.push('A: '+id+' '+p.length+' Punkte (1-6)');
  p.forEach((x,i)=>{if(!['bull','bear','neu'].includes(x.b))F.push('A: '+id+' Punkt '+(i+1)+' ohne Richtung');if(!x.t||x.t.length>150)F.push('A: '+id+' Punkt '+(i+1)+' leer oder > 150 Zeichen');});
  const q=n.quellen||[];if(!q.length)F.push('A: '+id+' ohne Quelle');
  q.forEach((x,i)=>{if(!x.t||!x.s||!/^https:\/\//.test(x.u||'')||!/^\d{4}-\d\d-\d\d$/.test(x.d||''))F.push('A: '+id+' Quelle '+(i+1)+' unvollstaendig');else if(x.d<n.ende)F.push('A: '+id+' Quelle '+(i+1)+' aelter als das Quartal');});
  const sq=(SD.stocks[id]&&SD.stocks[id].quartale)||[];const l=sq.length?sq[sq.length-1][0]:null;
  if(l&&n.ende&&l>n.ende)F.push('S: '+id+' SEC hat Quartal '+l+', Zusammenfassung erst '+n.ende+' - nachziehen');
}
(async()=>{
  const {chromium}=require(PW);const { wartenBisDatenDa } = require('./warten.js');
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  if(GP)await ctx.route(/earnings_notes\.json/,async r=>{const d=JSON.parse(fs.readFileSync(path.join(W,'earnings_notes.json'),'utf8'));Object.values(d.stocks).forEach(x=>{x.punkte=[];});r.fulfill({contentType:'application/json',body:JSON.stringify(d)});});
  const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  try{await p.goto('http://127.0.0.1:'+PORT+'/index.html');}catch(e){console.log('Kein Testserver auf Port '+PORT);process.exit(1);}
  await wartenBisDatenDa(p);
  await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
  for(const id of ['NVDA','TSM']){
    await p.evaluate(id=>{document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});gotoSym(id);},id);
    await p.waitForFunction(()=>{const e=document.querySelector('.stk-erg');return e&&!/Loading/.test(e.textContent);},null,{timeout:15000}).catch(()=>{});
    const r=await p.evaluate(()=>{const e=document.querySelector('.stk-erg');if(!e)return null;return{li:e.querySelectorAll('.stk-ul li').length,q:!!e.querySelector('details.rep-qf'),offen:!!e.querySelector('details.rep-qf[open]'),t:e.textContent.slice(0,80)};});
    if(!r)F.push('B: '+id+' ohne Block "Last results"');
    else{if(r.li<3)F.push('B: '+id+' nur '+r.li+' Punkte ('+r.t+')');if(!r.q)F.push('B: '+id+' ohne Sources-Block');if(r.offen)F.push('B: '+id+' Sources aufgeklappt (soll zu sein)');}
  }
  if(err.length)F.push('B: JS-Fehler '+err.slice(0,2).join(' | '));
  await b.close();
  if(F.length){console.log('earnings: ROT\n  '+F.join('\n  '));process.exit(1);}
  console.log('earnings: OK ('+ids.length+' Aktien, Quellen + Anzeige)');
})();
