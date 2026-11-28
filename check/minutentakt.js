const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: MINUTENTAKT BAUT NUR BEI GEAENDERTEM ZEITSTAND NEU ═══════════
// Pruefdurchgang 2026-11-28 (Nutzer: "alle Performance Probleme beheben").
// GEMESSEN vorher (CPU 4x, 1180 px): der Minutentakt (js/main.js, "Rote
// Jetzt-Linie + Dimmen") baute Calendar/Dashboard/Matrix JEDE Minute komplett
// neu - Calendar 345-920 ms, Dashboard 370-438 ms, Matrix 333-417 ms
// Stillstand, genau dann, wenn der Nutzer still liest. Nachher 8-36 ms.
// Geprueft (der 60-s-Rueckruf wird abgegriffen und direkt aufgerufen):
//   A) Calendar/Dashboard/Matrix: unveraenderter Zeitstand -> KEIN Neuaufbau
//      (#calEvents, #dashWidgets [data-slot], #mxBody behalten ihre Kinder)
//   B) Calendar: Uhrzeit an der Jetzt-Linie wird trotzdem nachgezogen
//   C) Calendar: ein heutiger Termin wird "vorbei" -> Neuaufbau, er erscheint
//      ausgegraut (cal-past)
// Gegenprobe --gegenprobe: window.__gpMinutentaktVoll (alter Weg) -> A rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.includes('--gegenprobe');
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
  const p=await ctx.newPage();const F=[],E=[];p.on('pageerror',e=>E.push(e.message));
  await p.addInitScript(gp=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}
    if(gp)window.__gpMinutentaktVoll=true;
    const si=window.setInterval.bind(window);window.__minTakt=[];
    window.setInterval=(f,ms,...a)=>{if(ms===60000)window.__minTakt.push(f);return si(f,ms,...a);};},GP);
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  const {wartenBisDatenDa}=require('./warten.js');await wartenBisDatenDa(p);
  await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
  if(!(await p.evaluate(()=>window.__minTakt.length)))F.push('Minutentakt (setInterval 60000) nicht gefunden');
  // nutzerAktiv(): Interaktion < 2 s laesst den Takt aus - deshalb nach jedem Wechsel ruhen
  const ruhe=()=>p.waitForTimeout(2600);
  const takt=()=>p.evaluate(()=>window.__minTakt.forEach(f=>f()));
  for(const [tab,sel] of [['cal','#calEvents'],['dash','#dashWidgets [data-slot="heute"]'],['mx','#mxBody']]){
    await p.evaluate(t=>showTab(t),tab);await ruhe();
    const neu=await p.evaluate(async([sel])=>{
      const el=document.querySelector(sel);if(!el)return -1;let n=0;
      const mo=new MutationObserver(ms=>ms.forEach(m=>{if(m.target===el&&m.type==='childList')n++;}));mo.observe(el,{childList:true});
      window.__minTakt.forEach(f=>f());await new Promise(r=>setTimeout(r,50));mo.disconnect();return n;},[sel]);
    if(neu<0)F.push(`A ${tab}: ${sel} fehlt`);
    else if(neu>0)F.push(`A ${tab}: Minutentakt hat ${sel} neu aufgebaut, obwohl sich der Zeitstand nicht geaendert hat`);
  }
  // B + C: Calendar
  await p.evaluate(()=>showTab('cal'));await ruhe();
  const b2=await p.evaluate(()=>{const z=document.querySelector('#calEvents .cal-now-time');if(!z)return'keine Jetzt-Linie';z.textContent='00:00';window.__minTakt.forEach(f=>f());
    const d=new Date(),hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    return z.textContent===hm?'':`Uhrzeit nicht nachgezogen (${z.textContent} statt ${hm})`;});
  if(b2&&!GP)F.push('B: '+b2);
  const c=await p.evaluate(()=>{
    const d=new Date(Date.now()-60000),hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    if(d.getDate()!==new Date().getDate())return '';   // kurz nach Mitternacht: Fall nicht herstellbar
    calEvts.push({id:'minTaktTest',name:'Minute tick test release',date:todayStr(),time:hm,currencies:'USD',impact:'high'});
    window.__minTakt.forEach(f=>f());
    const r=[...document.querySelectorAll('#calEvents .cal-row')].find(x=>x.textContent.includes('Minute tick test release'));
    return !r?'Termin nicht neu gezeichnet':r.classList.contains('cal-past')?'':'Termin nicht ausgegraut';});
  if(c)F.push('C: '+c);
  await b.close();
  if(E.length)F.push('Seitenfehler: '+E.slice(0,3).join(' | '));
  if(GP){const ok=F.some(x=>/^A /.test(x));console.log(ok?'minutentakt --gegenprobe: ok (voller Neuaufbau gemeldet)':'minutentakt --gegenprobe: FEHLER - nicht gemeldet');process.exit(ok?0:1);}
  if(F.length){console.log('minutentakt: '+F.length+' Befund(e)\n  '+F.join('\n  '));process.exit(1);}
  console.log('minutentakt: ok (Calendar/Dashboard/Matrix ohne Neuaufbau bei gleichem Zeitstand, Uhrzeit nachgezogen, vergangener Termin neu gezeichnet)');
})().catch(e=>{console.log('minutentakt: FEHLER '+e.message);process.exit(1);});
