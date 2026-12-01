const PW=process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright';
// ══ WAECHTER: FINAL ERSETZT FLASH + SCHRITTGROESSE OHNE FORECAST (Modell 47) ══
// Nutzer-Foto 2026-12-01 (JPY Manufacturing PMI, "Bei einem Beat ein schlechter Score?"):
// Flash 53,7 (24.11.) und Final 53,6 (01.12.) derselben Periode wurden BEIDE in valHist
// angehaengt -> 53,6 vs 53,7 = "gefallen" -> -0.49 statt +0.49 (53,6 vs Vorwert 53,3).
// AUD umgekehrt (falsch bull). Ein frisches Geraet rechnete richtig, ein Geraet mit
// gespeichertem Flash falsch. Zweitens: ohne Forecast zaehlte jeder Schritt die vollen 0,5
// (Nutzer: "wenn der actual um 0.2 oder so groesser oder kleiner ist ... weniger impact").
// Geprueft (synthetische Zeilen, keine Uhr noetig):
//   A) Final (Vorwert = vorletzter Wert, <= 14 T. nach dem Flash) ERSETZT den Flash
//   B) schon falsch gespeicherter Verlauf (Flash + Final) wird beim naechsten Abgleich repariert
//   C) Wochenreihe (Claims) und normaler Monatsschritt bleiben unberuehrt (angehaengt)
//   E) Reihe mit Feed-Historie (>= 3 Punkte, adoptFeedHistory): Regel haelt sich raus, zweiter
//      Abgleich aendert nichts (846 gemessen: sonst pendelten EUR Core CPI/Consumer Confidence,
//      Michigan Inflation Expectations bei jedem Lauf -> check/score.js "Feed nicht idempotent")
//   D) Schrittgroesse: Faktor = Wurzel(|Schritt| / typischer Schritt); Flash-Punkte der
//      Chart-Historie fallen aus dem typischen Schritt; < 5 Schritte -> 1; mit Forecast unberuehrt
// Gegenprobe --gegenprobe: Modell-47-Zeilen per Route entfernt -> A, B, D rot.
// Gegenprobe --gegenprobe-e: Feed-Sperre der Reparatur entfernt -> E rot.
const {chromium}=require(PW);
const PORT=process.env.PORT||8935,GP=process.argv.some(a=>a.startsWith('--gegenprobe'));
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({serviceWorkers:'block'});
  if(GP){
    const umbau=(re,f)=>ctx.route(re,async r=>{const res=await r.fetch();let t=await res.text();const t0=t;t=f(t);if(t===t0)console.log('GEGENPROBE: Ersetzung griff nicht '+re);await r.fulfill({response:res,body:t});});
    const GE=process.argv.includes('--gegenprobe-e');
    await umbau(/\/js\/main\.js(\?|$)/,t=>GE?t.replace('if(ind._feedHist||prevN==null','if(prevN==null').replace('if(!ind._feedHist&&prevN!=null','if(prevN!=null')
      :t.replace('const geheilt=flashFinalHeilen(ind,prevN);','const geheilt=false;').replace('if(!ind._feedHist&&prevN!=null','if(false&&prevN!=null'));
    if(!GE)    await umbau(/\/js\/score\.js(\?|$)/,t=>t.replace('if(f==null&&ind.stepDriven)return indStepMag(ind);',''));
  }
  const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
  await p.goto('http://127.0.0.1:'+PORT+'/index.html');
  await p.waitForFunction(()=>typeof trackIndValues==='function',{timeout:60000});
  const F=await p.evaluate(async()=>{
    const SC=await import('/js/score.js');const F=[];
    const mon=(n)=>{const h=[];for(let i=0;i<n;i++){const d=new Date(Date.UTC(2026,i,1));h.push([d.toISOString().slice(0,10),50+(i%2)]);}return h;};
    const neu=(o)=>Object.assign({name:'Manufacturing PMI',interval:'Monthly',stepDriven:true,chartHist:mon(12)},o);
    const gl=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    // A
    let i=neu({valHist:[55.1,53.3,53.7],valDates:['2026-10-01','2026-11-03','2026-11-24'],valDate:'2026-11-24'});
    trackIndValues(i,null,'2026-12-01','53.6','53.3');
    if(!gl(i.valHist,[55.1,53.3,53.6]))F.push('A Final ersetzt Flash nicht: '+i.valHist.join('>'));
    // B
    i=neu({valHist:[55.1,53.3,53.7,53.6],valDates:['2026-10-01','2026-11-03','2026-11-24','2026-12-01'],valDate:'2026-12-01'});
    trackIndValues(i,null,'2026-12-01','53.6','53.3');
    if(!gl(i.valHist,[55.1,53.3,53.6]))F.push('B falscher Verlauf nicht repariert: '+i.valHist.join('>'));
    if(!gl(i.valDates,['2026-10-01','2026-11-03','2026-12-01']))F.push('B Daten nicht mitrepariert: '+i.valDates.join('>'));
    // C Wochenreihe
    const wo=[];for(let k=0;k<12;k++){const d=new Date(Date.UTC(2026,8,3+7*k));wo.push([d.toISOString().slice(0,10),220+k]);}
    i={name:'Unemployment Claims',interval:'Weekly',chartHist:wo,valHist:[220,225,230],valDates:['2026-11-12','2026-11-19','2026-11-26'],valDate:'2026-11-26'};
    trackIndValues(i,null,'2026-12-03','231','225');
    if(!gl(i.valHist,[220,225,230,231]))F.push('C Wochenreihe veraendert: '+i.valHist.join('>'));
    i=neu({valHist:[52,53],valDates:['2026-10-01','2026-11-01'],valDate:'2026-11-01'});
    trackIndValues(i,null,'2026-12-01','54','53');
    if(!gl(i.valHist,[52,53,54]))F.push('C normaler Monatsschritt nicht angehaengt: '+i.valHist.join('>'));
    // E Feed-Historie besitzt valHist
    {const f={date:'2026-12-01',actual:'2.4%',previous:'2.5%',history:[['2026-10-16','2.5%'],['2026-11-04','2.5%'],['2026-11-18','2.6%'],['2026-12-01','2.4%']]};
     i={name:'Core CPI y/y',interval:'Monthly',chartHist:mon(12)};
     adoptFeedHistory(i,f);trackIndValues(i,null,f.date,f.actual,f.previous);
     const z1=adoptFeedHistory(i,f),z2=trackIndValues(i,null,f.date,f.actual,f.previous);
     if(z1||z2)F.push('E zweiter Abgleich aendert noch (adopt '+z1+', track '+z2+'): '+i.valHist.join('>'));
     if(!gl(i.valHist,[2.5,2.5,2.6,2.4]))F.push('E Feed-Verlauf umgebaut: '+i.valHist.join('>'));}
    // D Schrittgroesse: typischer Schritt 1 (50/51 abwechselnd)
    const r=x=>Math.round(x*1000)/1000;
    i=neu({valHist:[53.3,53.5],research:{actual:'53.5',forecast:null}});
    if(r(SC.indStepScale(i))!==1)F.push('D typischer Schritt '+SC.indStepScale(i)+' statt 1');
    if(r(SC.indSurpriseMag(i))!==r(Math.sqrt(0.2)))F.push('D kleiner Schritt 0,2: Faktor '+r(SC.indSurpriseMag(i))+' statt '+r(Math.sqrt(0.2)));
    i=neu({valHist:[50,53],research:{actual:'53',forecast:null}});
    if(r(SC.indSurpriseMag(i))!==r(Math.sqrt(3)))F.push('D grosser Schritt 3: Faktor '+r(SC.indSurpriseMag(i)));
    // Flash-Punkte (Final 7 T. spaeter, Abweichung 5) zaehlen nicht in den typischen Schritt
    const mf=mon(12);for(let k=1;k<12;k+=2){const d=new Date(Date.UTC(2026,k,1)-7*864e5);mf.push([d.toISOString().slice(0,10),55]);}
    i=neu({chartHist:mf,valHist:[53.3,53.5],research:{actual:'53.5',forecast:null}});
    if(r(SC.indStepScale(i))!==1)F.push('D Flash in der Chart-Historie zaehlt mit: typischer Schritt '+SC.indStepScale(i));
    i=neu({chartHist:mon(5),valHist:[53.3,53.5],research:{actual:'53.5',forecast:null}});
    if(SC.indSurpriseMag(i)!==1)F.push('D duenne Historie (4 Schritte) nicht neutral: '+SC.indSurpriseMag(i));
    i=neu({valHist:[53.3,53.5],research:{actual:'53.5',forecast:'53.5'}});
    if(SC.indSurpriseMag(i)!==1)F.push('D mit Forecast veraendert (keine Abweichungs-Historie -> 1): '+SC.indSurpriseMag(i));
    return F;
  });
  await b.close();
  F.push(...E.map(e=>'pageerror '+e));
  if(GP){console.log(F.length?'GEGENPROBE OK - rot mit '+F.length+' Fund(en):\n  '+F.join('\n  '):'GEGENPROBE FEHLGESCHLAGEN - Waechter blieb gruen');process.exit(F.length?0:1);}
  if(F.length){console.log('FLASHFINAL ROT:\n  '+F.join('\n  '));process.exit(1);}
  console.log('flashfinal OK - Final ersetzt Flash, Reparatur, Wochenreihe unberuehrt, Schrittgroesse 0,4-1,8');
})().catch(e=>{console.error(e);process.exit(1);});
