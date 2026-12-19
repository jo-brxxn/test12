// ══ AUTOMATISCHE MELDUNGEN (945) ═══════════════════════════════════════════
// Zwei Meldungen fuer die Notifications (Dashboard-Kachel + Fenster), beide aus Dateien, die der Daten-Workflow
// stuendlich schreibt - die App rechnet nichts nach und schaetzt nichts (Regel 4):
//  1) DATENUEBERRASCHUNG (Nutzer 2026-12-18, Punkt 2: "Weicht ein Release stark vom Forecast ab (mehr als 1,5
//     Standardabweichungen der eigenen Historie), kommt eine Meldung mit den betroffenen Assets und der
//     Score-Aenderung") - ueberraschungen.json (tools/ueberraschung.mjs). Gezeigt: Releases der letzten 3 Tage.
//     Richtung fuer die Waehrung: hoeher = bullish, ausser die Reihe ist "niedriger ist besser" (LOWER_IS_BETTER_RE,
//     dieselbe Regel wie der Kalender). Betroffen = die Waehrung + jedes Asset, dessen Makro an ihr haengt
//     (macroCcyFor); Score-Aenderung = Summe der Score-Journal-Eintraege dieses Assets am Release-Tag.
//  2) FEED-UEBERWACHUNG (Punkt 3: "ob jeder Feed aktuell ist und meldet Ausfaelle mit Ursache") - feed_status.json
//     (tools/feed-status.mjs): jeder Feed, dessen eigener Datenstand ueber seiner Grenze liegt, mit Grund.
import {DATA_BASE,escH,escJH,icn,syms,macroCcyFor,rerenderBald} from './main.js';
import {LOWER_IS_BETTER_RE} from './calendar.js';
import {jrEintraegeAm,jrTagVon,jrScoreTxt} from './journal.js';
import {BC} from './constants.js';

let _ueb=null,_feed=null,_laeuft=false,_zuletzt=0;
const UEB_TAGE=3;
// Beim Start und danach hoechstens alle 10 min (der Workflow schreibt stuendlich)
function meldungenLaden(){
  if(_laeuft||Date.now()-_zuletzt<6e5)return;_laeuft=true;_zuletzt=Date.now();
  const t='?t='+Math.floor(Date.now()/6e5);
  const holen=f=>fetch(DATA_BASE+f+t,{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).catch(()=>null);
  Promise.all([holen('ueberraschungen.json'),holen('feed_status.json')]).then(([u,f])=>{
    _ueb=u&&Array.isArray(u.liste)?u:null;_feed=f&&Array.isArray(f.feeds)?f:null;
    try{rerenderBald();}catch(e){}
  }).finally(()=>{_laeuft=false;});
}
function uebAktuell(){
  if(!_ueb)return[];
  const grenze=new Date(Date.now()-UEB_TAGE*864e5).toISOString().slice(0,16);
  return _ueb.liste.filter(x=>x&&x.t>=grenze);
}
// Bullish fuer die Waehrung?
function uebRichtung(x){const hoeher=x.z>0;return(LOWER_IS_BETTER_RE.test(x.name)?!hoeher:hoeher)?'bull':'bear';}
function scoreTag(id,iso){
  try{
    const e=jrEintraegeAm(id,jrTagVon(iso));if(!e.length)return null;
    return(+e[e.length-1].e.f)-(+e[0].e.o);
  }catch(err){return null;}
}
function uebBetroffen(ccy){
  const l=[ccy];
  (Array.isArray(syms)?syms:[]).forEach(s=>{if(s&&s.id!==ccy&&macroCcyFor(s.id)===ccy)l.push(s.id);});
  return l;
}
function uebNotifyHtml(){
  meldungenLaden();
  const l=uebAktuell();if(!l.length)return'';
  return`<div class="stale-notify-card ueb-notify-card">
    <div class="stale-notify-hd">${icn('alert',13)}<span>${l.length} data surprise${l.length>1?'s':''} · beyond ${_ueb.schwelle}σ of their own history</span></div>
    ${l.slice(0,5).map(x=>{
      const r=uebRichtung(x),farbe=r==='bull'?BC.bull:BC.bear,iso=x.t+':00Z';
      // Betroffen: die Waehrung immer, verknuepfte Assets nur mit einer Score-Aenderung an dem Tag (sonst nur gezaehlt) -
      // USD haengt an ~38 Assets, alle als Chip waere eine Wand ohne Aussage.
      const betr=uebBetroffen(x.ccy),mitD=betr.map(id=>({id,d:scoreTag(id,iso)}));
      const zeig=mitD.filter((y,i)=>i===0||(y.d!=null&&Math.abs(y.d)>=0.05)).slice(0,6),rest=betr.length-zeig.length;
      const chips=zeig.map(({id,d})=>`<span class="ueb-chip" title="Score change of ${escH(id)} on the release day (score journal)"><b>${escH(id)}</b>${d==null?'<i>no change recorded</i>':`<span style="color:${d>0?BC.bull:d<0?BC.bear:'var(--t3)'}">${escH(jrScoreTxt(d))}</span>`}</span>`).join('');
      return`<button class="stale-notify-row ueb-row" onclick="gotoSym('${escJH(x.ccy)}')" title="Open ${escH(x.ccy)}">
        <span class="stale-notify-sym">${escH(x.ccy)}</span>
        <span class="stale-notify-name"><b>${escH(x.name)}</b> · A <b>${escH(x.a)}</b> · F ${escH(x.f)}${x.p?` · <i>P ${escH(x.p)}</i>`:''}</span>
        <span class="stale-notify-age" style="color:${farbe}">${x.z>0?'+':'−'}${Math.abs(x.z).toFixed(1)}σ ${r==='bull'?'▲':'▼'}</span>
        <span class="ueb-betr">${chips}${rest>0?`<i class="ueb-rest">+${rest} linked asset${rest>1?'s':''}</i>`:''}</span>
      </button>`;}).join('')}
    ${l.length>5?`<div class="stale-notify-more">and ${l.length-5} more</div>`:''}
    <div class="stale-notify-note">σ = spread of actual − forecast over the last <b>up to 60</b> releases of the same series · colour = direction for the currency · chips = score change on the release day</div>
  </div>`;
}
function feedNotifyHtml(){
  meldungenLaden();
  if(!_feed)return'';
  const alt=_feed.feeds.filter(f=>f&&!f.ok);if(!alt.length)return'';
  const stand=new Date(_feed.stand);
  return`<div class="stale-notify-card feed-notify-card">
    <div class="stale-notify-hd">${icn('clock',13)}<span>${alt.length} data feed${alt.length>1?'s':''} behind</span></div>
    ${alt.map(f=>`<div class="stale-notify-row feed-row"><span class="stale-notify-sym">${escH(f.k.toUpperCase())}</span><span class="stale-notify-name"><b>${escH(f.label)}</b> · <i>${escH(f.grund)}</i></span><span class="stale-notify-age">${f.datum?escH(String(f.datum).slice(0,10)):'—'}</span></div>`).join('')}
    <div class="stale-notify-note">Checked ${isNaN(stand)?'':stand.toLocaleString([],{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})} · each feed against its own data date, weekends excluded · values shown are the last real ones, nothing estimated</div>
  </div>`;
}
// Fuer die Waechter (check/meldungen.js)
function meldungenStand(){return{ueb:_ueb,feed:_feed,uebAktuell:uebAktuell()};}
export {meldungenLaden,uebNotifyHtml,feedNotifyHtml,uebRichtung,meldungenStand};
Object.assign(window,{meldungenStand});
