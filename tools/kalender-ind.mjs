// JEDER Indikator-Release in den Kalender (Nutzer 2026-12-09: "im Minikalender soll bitte jeder Indikator
// drin stehen. Aber alle Indikatoren, die in den Score mit einfliessen, die sollen als High Impact ...").
//
// Eingabe: ind_kal_tmp.json aus dem ind_data-Schritt - jeder TradingView-Release im Kalenderfenster
// (heute-3 .. +35 Tage), den DIESELBEN RULES wie Wert und naechster Termin einer Reihe zuordnen, mit
// ind = [Feed-Reihen]. Gemessen 09.12.: 63 Indikator-Termine fehlten im Kalender, weil TradingView sie nur
// als Low fuehrt (z. B. NZD Services PSI, GDT, EUR CPI Final, CHF PPI) - Low nimmt der Kalender sonst nicht.
//
// Ausgabe: ff_calendar.json -
//   - derselbe Release steht schon drin (gleicher kanonischer Titel am ET-Tag, oder dasselbe Indikator-
//     Muster mit gleicher Periode innerhalb 36 h, z. B. FF-Name) -> nur Tag "ind" ergaenzen, ein fehlendes
//     Actual nachtragen;
//   - sonst als TV-Zeile anhaengen (impact "Medium": die Wichtigkeit entscheidet die App je Asset).
// Danach Dedup (tools/kalender-dedup.mjs). Die Datei ind_kal_tmp.json wird geloescht.
import fs from 'fs';
import {canonKey,etDay,dedup} from './kalender-dedup.mjs';
import {IND_EVENT_MATCHERS,periodLabel} from '../js/event-matchers.js';

export function indInKalender(combined,kal){
  const treffer=(t,c)=>Object.keys(IND_EVENT_MATCHERS).filter(k=>{try{return IND_EVENT_MATCHERS[k](t,c);}catch(e){return false;}});
  let neu=0,getaggt=0,actual=0;
  kal.forEach(k=>{
    const ck=canonKey(k.title),tag=etDay(k.date),t=Date.parse(k.date),per=periodLabel(k.title);
    const tk=treffer(k.title,k.country);
    const gleich=combined.filter(ev=>{
      if(ev.country!==k.country)return false;
      if(canonKey(ev.title)===ck&&etDay(ev.date)===tag)return true;
      if(!tk.length||!(Math.abs(Date.parse(ev.date)-t)<=36*3600e3))return false;
      if(periodLabel(ev.title)!==per)return false;
      return tk.some(m=>{try{return IND_EVENT_MATCHERS[m](ev.title,k.country);}catch(e){return false;}});
    });
    if(gleich.length){
      gleich.forEach(ev=>{
        const alt=Array.isArray(ev.ind)?ev.ind:[];const ind=[...new Set(alt.concat(k.ind))];
        if(ind.length!==alt.length){ev.ind=ind;getaggt++;}
        if(!ev.actual&&k.actual){ev.actual=k.actual;actual++;}
      });
      return;
    }
    combined.push({title:k.title,country:k.country,date:k.date,impact:"Medium",forecast:k.forecast||"",
      previous:k.previous||"",actual:k.actual||"",src:"tv",ind:k.ind.slice()});
    neu++;
  });
  return{neu,getaggt,actual};
}

if(/kalender-ind\.mjs$/.test(process.argv[1]||'')){
  let kal=[];try{kal=JSON.parse(fs.readFileSync('ind_kal_tmp.json','utf8'));}catch(e){kal=[];}
  try{fs.unlinkSync('ind_kal_tmp.json');}catch(e){}
  let combined;try{combined=JSON.parse(fs.readFileSync('ff_calendar.json','utf8'));}catch(e){combined=null;}
  if(!Array.isArray(combined)||!Array.isArray(kal)||!kal.length){console.log("Calendar: no indicator releases to add");process.exit(0);}
  const r=indInKalender(combined,kal);
  const {out,removed}=dedup(combined);
  fs.writeFileSync('ff_calendar.json',JSON.stringify(out));
  console.log("Calendar: "+kal.length+" indicator release(s) - "+r.neu+" added, "+r.getaggt+" existing row(s) tagged, "+r.actual+" actual(s) filled, "+removed+" duplicate(s) removed");
}
