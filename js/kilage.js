'use strict';
// ══ KI-LAGE (947, 2026-12-19) ═════════════════════════════════════════════════════════════════════════════
// Nutzer 2026-12-18: "am Dashboard die Karte ... wo die Besonderheiten stehen in den Daten, das kann die [KI]
// auch machen. Und in der Notes-Kategorie die Wirtschaft darstellen auch."
// Datei ki_lage.json (geschrieben von der Tagesroutine): markt = 3-5 Punkte "What stands out" (Dashboard,
// Karte Your insights), wirtschaft = je Waehrung eine Zeile je Saeule (Notes, Ansicht Economy).
// ⚠ Regel 4: KI liefert Einordnung, NIE Zahlen - die Texte enthalten keine Ziffern (check/kilage.js). Die
// Saeulen-Scores daneben rechnet die App live (rubScoreByName), sie stehen nicht in der Datei.
import {DATA_BASE,escH,syms,rubScoreByName,biasCss,rerenderBald} from './main.js';

let _d=null,_laeuft=false,_zuletzt=0;
export function kiLageLaden(){
  if(_laeuft||Date.now()-_zuletzt<6e5)return;_laeuft=true;_zuletzt=Date.now();
  fetch(DATA_BASE+'ki_lage.json?t='+Math.floor(Date.now()/6e5),{cache:'no-store',signal:AbortSignal.timeout(15000)})
    .then(r=>r.ok?r.json():null).then(d=>{_d=d&&Array.isArray(d.markt)?d:null;try{rerenderBald();}catch(e){}})
    .catch(()=>{}).finally(()=>{_laeuft=false;});
}
export function kiLageStand(){return _d;}
const fett=t=>escH(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const stand=d=>{try{return new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});}catch(e){return d;}};
const alt=d=>!d||Date.now()-Date.parse(d+'T23:59:59Z')>3*864e5;

// Dashboard: Block oben in "Your insights"
export function kiMarktHtml(){
  kiLageLaden();
  if(!_d||!_d.markt.length)return'';
  return`<div class="ki-markt"><div class="ki-kopf"><span class="ki-t">What stands out</span><i class="ki-s${alt(_d.stand)?' alt':''}">AI read · ${escH(stand(_d.stand))}</i></div>
    <ul class="ki-ul">${_d.markt.slice(0,5).map(x=>`<li style="--kb:${biasCss(x.b||'neu')}" title="${escH('From: '+(x.q||[]).join(', '))}"><span>${fett(x.t)}</span></li>`).join('')}</ul></div>`;
}

// Notes: Ansicht Economy
const SAEULEN=[['infl','Inflation','Inflation'],['lab','Labour market','Labour Market'],['eco','Economic growth','Economic Growth']];
export function kiWirtschaftHtml(){
  kiLageLaden();
  if(!_d)return`<div class="gp-leer">Loading the economy view …</div>`;
  const w=_d.wirtschaft||{};
  const karten=Object.keys(w).map(id=>{
    const s=syms.find(x=>x.id===id);if(!s)return'';
    const zeilen=SAEULEN.map(([k,l,rub])=>{const sc=rubScoreByName(s,rub),b=sc>0.25?'bull':sc<-0.25?'bear':'neu';
      return`<div class="ki-w-z"><span class="ki-w-l">${l}</span><b class="ki-w-sc" style="color:${biasCss(b)}">${sc>0?'+':''}${sc.toFixed(1)}</b><span class="ki-w-tx">${fett(w[id][k]||'')}</span></div>`;}).join('');
    return`<div class="ngp-karte ki-w-k" role="button" tabindex="0" onclick="gotoSym('${escH(id)}')" title="Open ${escH(id)}"><div class="ki-w-kopf"><b>${escH(id)}</b>${s.name&&s.name!==id?`<span>${escH(s.name)}</span>`:''}</div>${zeilen}</div>`;
  }).join('');
  return`<div class="ki-w"><div class="ki-w-hd"><span class="ki-t">Economy by currency</span><i class="ki-s${alt(_d.stand)?' alt':''}">AI read · ${escH(stand(_d.stand))} · scores live</i></div><div class="ki-w-gr">${karten}</div></div>`;
}
