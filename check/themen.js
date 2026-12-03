// ══ WAECHTER: NOTES (Nachrichten-Mindmap, 851) ═══════════════════════════════════════════════════════
// Nutzer 2026-12-03: neue Kategorie Notes (Oberthema + beliebig viele Unterthemen, Titel/Beschreibung/Bias,
// "muss ... Geraet uebertragen und alles gespeichert werden", 5 Designs umschaltbar) + "Pack die Kategorien
// Gameplan und Economy in Insights".
//   A) Leiste: Notes eigener Eintrag; Gameplan + Economy im Insights-Stapel (Neu-Stand UND Bestands-Stapel)
//   B) Fenster: Thema + Unterthema anlegen, bearbeiten (Bias, Assets, Eltern), Werte stehen im snap()
//   C) Abgleich je Knoten: zwei Geraete aendern verschiedene Knoten -> beide bleiben; geloescht + aelterer
//      Stand vom anderen Geraet -> bleibt geloescht (Marker); gleich alt -> Loeschen gewinnt
//   D) Loeschen mit Unterthemen -> Papierkorb; Wiederherstellen bringt alle zurueck
//   E) Designs 1-5: je Design ein Aufbau ohne JS-Fehler, jedes Thema/Unterthema sichtbar (Titel ungekuerzt)
// --gegenprobe: Abgleich ohne Loesch-Marker (Route) -> C rot.
const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
const {chromium}=require(PW);const {wartenBisDatenDa}=require('./warten.js');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
(async()=>{
  const F=[];const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:860},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/themen\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace("if (k.del) return { id: k.id, del: zeit(k.del) || 1, t: zeit(k.t) };","if (k.del) return null;")});});
  const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');
    // Bestands-Geraet: Stapel ohne Gameplan/Economy (Stand vor 851)
    localStorage.setItem('fxpro_tabstacks',JSON.stringify([{id:'s1',name:'Insights',members:['mx','trends','cot','sent','seas','data','rate','news','carry','regime','charts']}]));}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');await wartenBisDatenDa(p);
  const r=await p.evaluate(async()=>{
    ['introOv','lockScreen'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove()});
    const F=[];const M=await import('/js/themen.js');
    // A
    const ins=(tabStacks||[]).find(s=>s.members.includes('charts'));
    if(!ins||!ins.members.includes('gameplan')||!ins.members.includes('econ'))F.push('A: Gameplan/Economy nicht im Insights-Stapel des Bestands-Geraets ('+(ins?ins.members.join(','):'-')+')');
    if(!TAB_ORDER.includes('notiz')||(tabStacks||[]).some(s=>s.members.includes('notiz')))F.push('A: Notes ist kein eigener Eintrag der Leiste');
    showTab('notiz');
    if(document.getElementById('pgNotiz').style.display==='none')F.push('A: Seite Notes oeffnet nicht');
    // B
    thNeu(null);const g=id=>document.getElementById(id);
    g('thTi').value='Cyber attack on payment networks with a deliberately long title so nothing is cut';g('thTx').value='What happened';thEdBias('bear');thSpeichern();
    const wurzel=Object.values(M.themen).find(k=>!k.del&&/Cyber attack/.test(k.ti));
    if(!wurzel)F.push('B: Thema nicht angelegt');
    thNeu(wurzel.id);g('thTi').value='Bitcoin';thEdBias('bear');const sel=g('thAsWahl');sel.value='BTC';thEdAssetDazu(sel);thSpeichern();
    const kind=Object.values(M.themen).find(k=>!k.del&&k.ti==='Bitcoin');
    if(!kind||kind.par!==wurzel.id||kind.b!=='bear'||!(kind.a||[]).includes('BTC'))F.push('B: Unterthema falsch gespeichert '+JSON.stringify(kind));
    if(document.getElementById('mThema').style.display==='flex')F.push('B: Speichern schliesst das Fenster nicht');
    thBearbeiten(kind.id);g('thTi').value='Bitcoin & crypto';thEdBias('neu');thSpeichern();
    if(M.themen[kind.id].ti!=='Bitcoin & crypto'||M.themen[kind.id].b!=='neu')F.push('B: Bearbeiten wirkt nicht');
    if(!JSON.parse(snap()).themen||!JSON.parse(snap()).themen[kind.id])F.push('B: Notes stehen nicht im gespeicherten Stand (snap)');
    // C
    const lokal=JSON.parse(JSON.stringify(M.themen));
    const fremd=JSON.parse(JSON.stringify(M.themen));
    const t=Date.now()+5000;
    fremd[wurzel.id]=Object.assign({},fremd[wurzel.id],{tx:'changed on device 2',t});           // Geraet 2 aendert das Thema
    lokal[kind.id]=Object.assign({},lokal[kind.id],{ti:'Bitcoin (device 1)',t:t+1});           // Geraet 1 aendert das Unterthema
    const z=M.thVereinen(lokal,fremd);
    if(z[wurzel.id].tx!=='changed on device 2'||z[kind.id].ti!=='Bitcoin (device 1)')F.push('C: gleichzeitige Aenderungen an verschiedenen Knoten gehen verloren');
    const geloescht=Object.assign({},lokal,{[kind.id]:{id:kind.id,del:t+10,t:t+10}});
    const alt=JSON.parse(JSON.stringify(M.themen));
    const z2=M.thVereinen(geloescht,alt);
    if(!z2[kind.id]||!z2[kind.id].del)F.push('C: geloeschtes Unterthema kommt vom anderen Geraet zurueck');
    const gleich={[kind.id]:{id:kind.id,del:5,t:5}},z3=M.thVereinen({[kind.id]:Object.assign({},M.themen[kind.id],{t:5})},gleich);
    if(!z3[kind.id]||!z3[kind.id].del)F.push('C: gleich alt - Loeschen gewinnt nicht');
    // D
    thBearbeiten(wurzel.id);thLoeschen();
    if(Object.values(M.themen).some(k=>!k.del&&(k.id===wurzel.id||k.id===kind.id)))F.push('D: Loeschen entfernt Thema/Unterthema nicht');
    const tr=(research.trash||[]).find(x=>x.kind==='thema');
    if(!tr||(tr.data.knoten||[]).length!==2)F.push('D: nicht (vollstaendig) im Papierkorb');
    else{restoreTrashItem(tr.id);if(!M.themen[wurzel.id]||M.themen[wurzel.id].del||!M.themen[kind.id]||M.themen[kind.id].del)F.push('D: Wiederherstellen bringt nicht alles zurueck');}
    try{closeM('mTrash');}catch(e){}
    showTab('notiz');
    // E
    for(const d of [1,2,3,4,5]){thDesign(d);thFokus(wurzel.id);
      const txt=document.getElementById('notizBody').innerText;
      if(!txt.includes(M.themen[wurzel.id].ti))F.push(`E: Design ${d} zeigt das Thema nicht ungekuerzt`);
      if(d!==4&&!txt.includes(M.themen[kind.id].ti))F.push(`E: Design ${d} zeigt das Unterthema nicht`);
      if(!document.querySelector(`.th-design .on`)||!document.querySelector('.th-design .on').textContent.startsWith(String(d)))F.push(`E: Schalter ${d} nicht aktiv`);}
    return F;
  });
  F.push(...r);E.forEach(e=>F.push('JS-Fehler: '+e));await b.close();
  if(GP){const ok=F.some(f=>f.startsWith('C'));console.log(ok?'themen --gegenprobe: ok (ohne Loesch-Marker rot)':'themen --gegenprobe: FEHLER, blieb gruen '+F.join(' | '));process.exit(ok?0:1);}
  if(F.length){console.log('themen: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
  console.log('themen: ok (Notes in der Leiste, Gameplan/Economy in Insights, Anlegen/Bearbeiten, Abgleich je Knoten mit Loesch-Markern, Papierkorb, Designs 1-5)');
})().catch(e=>{console.log('themen: ABBRUCH '+e.message);process.exit(1);});
