// ══ WAECHTER: NOTES (Nachrichten-Mindmap, 851) ═══════════════════════════════════════════════════════
// Nutzer 2026-12-03: neue Kategorie Notes (Oberthema + beliebig viele Unterthemen, Titel/Beschreibung/Bias,
// "muss ... Geraet uebertragen und alles gespeichert werden", 5 Designs umschaltbar) + "Pack die Kategorien
// Gameplan und Economy in Insights".
//   A) Leiste: Notes eigener Eintrag; Gameplan + Economy im Insights-Stapel (Neu-Stand UND Bestands-Stapel)
//   B) Fenster: Thema + Unterthema anlegen, bearbeiten (Bias, Assets, Eltern), Werte stehen im snap()
//   C) Abgleich je Knoten: zwei Geraete aendern verschiedene Knoten -> beide bleiben; geloescht + aelterer
//      Stand vom anderen Geraet -> bleibt geloescht (Marker); gleich alt -> Loeschen gewinnt
//   D) Loeschen mit Unterthemen -> Papierkorb; Wiederherstellen bringt alle zurueck
//   E) Karte (852): Thema + Stichpunkte, Unter-Unterpunkte erst in der Mindmap, Beschreibung genau EINE Zeile + "…"
//   F) Dauerregel 852: keine Zaehl-Leisten bull/neutral/bear (Nutzer: "Bau die nicht ein ... entfernen die komplett")
//   G) Tipp auf die Karte -> Mindmap oben->unten mit allen Ebenen, keine Linie durch einen Kasten
// --gegenprobe: Abgleich ohne Loesch-Marker (Route) -> C rot.  --gegenprobe-leiste: Zaehl-Leiste eingebaut -> F rot.
const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
const {chromium}=require(PW);const {wartenBisDatenDa}=require('./warten.js');
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe'),GPL=process.argv.includes('--gegenprobe-leiste');
(async()=>{
  const F=[];const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:860},serviceWorkers:'block'});
  if(GP)await ctx.route(/\/js\/themen\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace("if (k.del) return { id: k.id, del: zeit(k.del) || 1, t: zeit(k.t) };","if (k.del) return null;")});});
  if(GPL)await ctx.route(/\/js\/themen\.js(\?|$)/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace("${eineZeile(k.tx, 'th-k-x')}","<span class=\"th-meter\"></span><i>1 bull · 0 neutral · 2 bear</i>${eineZeile(k.tx, 'th-k-x')}")});});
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
    // E-G (852: Karten + aufklappbare Mindmap, keine Zaehl-Leisten, Beschreibung eine Zeile)
    thBearbeiten(kind.id);g('thTx').value='A very long description that certainly needs more than one line in a card of this width, so it must end with an ellipsis after the first line';thSpeichern();
    thNeu(kind.id);g('thTi').value='Exchange hack';thEdBias('bear');thSpeichern();
    const enkel=Object.values(M.themen).find(k=>!k.del&&k.ti==='Exchange hack');
    thAufZu(null);showTab('notiz');
    const karte=[...document.querySelectorAll('.th-karte')].find(k=>k.textContent.includes(M.themen[wurzel.id].ti));
    if(!karte)F.push('E: Karte des Themas fehlt');
    else{
      if(!karte.textContent.includes(M.themen[kind.id].ti))F.push('E: Stichpunkt fehlt auf der Karte');
      if(karte.textContent.includes('Exchange hack'))F.push('E: Unter-Unterpunkt steht schon auf der eingeklappten Karte');
      karte.querySelectorAll('.th-1z').forEach(z=>{const cs=getComputedStyle(z),lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.4;
        if(cs.whiteSpace!=='nowrap'||cs.textOverflow!=='ellipsis'||z.getBoundingClientRect().height>lh*1.3)F.push('E: Beschreibung mehr als eine Zeile ('+z.textContent.slice(0,30)+')');});
      if(!karte.querySelector('.th-1z'))F.push('E: Beschreibung auf der Karte nicht einzeilig gesetzt');
    }
    // F Dauerregel: keine Zaehl-Leisten bull/neutral/bear
    const txt=document.getElementById('notizBody').innerText;
    if(document.querySelector('#notizBody .th-meter')||/\d+\s*bull\s*·\s*\d+\s*neutral|Overall/.test(txt))F.push('F: Zaehl-Leiste bull/neutral/bear auf der Notes-Seite');
    // G aufklappen
    karte&&karte.click();
    const off=document.querySelector('.th-offen');
    if(!off)F.push('G: Tipp auf die Karte klappt keine Mindmap auf');
    else{
      ['ti'].forEach(()=>{[wurzel,kind,enkel].forEach(k=>{if(!off.querySelector(`.th-kn[data-id="${k.id}"]`))F.push('G: Mindmap ohne '+k.ti.slice(0,30));});});
      const kn=[...off.querySelectorAll('.th-kn')].map(x=>x.getBoundingClientRect()),svg=document.getElementById('thBaumSvg'),sr=svg.getBoundingClientRect();
      let quer=0;svg.querySelectorAll('path').forEach(pa=>{const L=pa.getTotalLength();for(let i=2;i<L-2;i+=3){const q=pa.getPointAtLength(i),x=q.x+sr.left,y=q.y+sr.top;if(kn.some(r=>x>r.left+2&&x<r.right-2&&y>r.top+2&&y<r.bottom-2)){quer++;break;}}});
      if(quer)F.push(`G: ${quer} Linie(n) laufen durch einen Kasten`);
    }
    return F;
  });
  F.push(...r);E.forEach(e=>F.push('JS-Fehler: '+e));await b.close();
  if(GPL){const ok=F.some(f=>f.startsWith('F'));console.log(ok?'themen --gegenprobe-leiste: ok (Zaehl-Leiste rot)':'themen --gegenprobe-leiste: FEHLER '+F.join(' | '));process.exit(ok?0:1);}
  if(GP){const ok=F.some(f=>f.startsWith('C'));console.log(ok?'themen --gegenprobe: ok (ohne Loesch-Marker rot)':'themen --gegenprobe: FEHLER, blieb gruen '+F.join(' | '));process.exit(ok?0:1);}
  if(F.length){console.log('themen: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
  console.log('themen: ok (Notes in der Leiste, Gameplan/Economy in Insights, Anlegen/Bearbeiten, Abgleich je Knoten mit Loesch-Markern, Papierkorb, Karte einzeilig ohne Zaehl-Leisten, Mindmap ohne Linie durch Kasten)');
})().catch(e=>{console.log('themen: ABBRUCH '+e.message);process.exit(1);});
