const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: KARTEN-VORSCHLAG FUER PINNED NOTES (947, 2026-12-19) ═════════
// Nutzer 2026-12-18 Punkt 6: neue Pinned note automatisch einer Karte (Inflation / Labour market /
// Economic growth) zuordnen statt manuell "Move to card". Umsetzung: Stichwort-Vorschlag, vorausgewaehlt.
//   A) karteVorschlag(): Payrolls/Arbeitsmarkt -> Labour market, CPI -> Inflation, PMI/GDP -> Economic growth,
//      ohne Stichwort / Gleichstand -> kein Vorschlag
//   B) Ablauf: Pinned note auf EUR mit "Payrolls and unemployment" -> Knopf heisst "Move to Labour market",
//      Klick oeffnet das Punkt-Fenster mit Karte = Labour market und sichtbarem Hinweis
// Gegenprobe --gegenprobe: Vorschlag im Fenster abgeschaltet -> B rot.
const {chromium}=require(PW);const { wartenBisDatenDa } = require('./warten.js');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');const F=[];
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/notizordner\.js/,async r=>{const res=await r.fetch();let t=await res.text();t=t.replace("vs ? vs.id : 'b-infl', vs)","'b-infl', null)");r.fulfill({response:res,body:t});});
  const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));p.on('dialog',d=>d.dismiss());
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  try{await p.goto('http://127.0.0.1:'+PORT+'/index.html');}catch(e){console.log('Kein Testserver auf Port '+PORT);process.exit(1);}
  await wartenBisDatenDa(p);
  await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
  const A=await p.evaluate(()=>import('./js/notizordner.js').then(m=>[['NFP 250k, unemployment 4.1%','b-lab'],['Core CPI hot, prices sticky','b-infl'],['PMI and GDP weak, recession risk','b-eco'],['Löhne steigen, Arbeitsmarkt eng','b-lab'],['Lagarde speech tomorrow',null],['CPI and payrolls',null]].map(([t,s])=>{const v=m.karteVorschlag(t);return[t,s,v?v.id:null];})));
  A.forEach(([t,s,v])=>{if(s!==v)F.push('A: "'+t+'" -> '+v+' statt '+s);});
  await p.evaluate(()=>{document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});gotoSym('EUR');});await p.waitForTimeout(1200);
  await p.evaluate(()=>newResNoteForAsset('EUR'));await p.waitForTimeout(400);
  await p.fill('#resNTitle','Payrolls and unemployment surprise');
  await p.evaluate(()=>saveResNote());await p.waitForTimeout(600);
  const id=await p.evaluate(()=>{const n=(research.notes||[]).find(x=>x.title==='Payrolls and unemployment surprise');return n&&n.id;});
  if(!id)F.push('B: Testnotiz nicht gespeichert');
  else{
    await p.evaluate(id=>openResNote(id),id);await p.waitForTimeout(500);
    const k=await p.evaluate(()=>{const e=document.getElementById('resNKarte');return e?{t:e.textContent.trim(),h:e.hidden}:null;});
    if(!k||k.h)F.push('B: Knopf Move to card fehlt');else if(k.t!=='Move to Labour market')F.push('B: Knopf heisst "'+k.t+'"');
    await p.evaluate(()=>resNachKarte());await p.waitForTimeout(600);
    const w=await p.evaluate(()=>({k:document.getElementById('noPtKarte').value,h:document.getElementById('noPtVs').hidden,t:document.getElementById('noPtVs').textContent}));
    if(w.k!=='b-lab')F.push('B: Fenster waehlt '+w.k+' statt b-lab');
    if(w.h||!/Labour market/.test(w.t))F.push('B: Hinweis fehlt ('+w.t+')');
  }
  if(err.length)F.push('JS-Fehler: '+err.slice(0,2).join(' | '));
  await b.close();
  if(F.length){console.log('kartenvorschlag: ROT\n  '+F.join('\n  '));process.exit(1);}
  console.log('kartenvorschlag: OK (Vorschlag + Ablauf Move to card)');
})();
