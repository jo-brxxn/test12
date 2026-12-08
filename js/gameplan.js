// ══ GAMEPLAN (seit 2026-11-16, VERSION-CHECK-737) ═══════════════════════════
// Nutzer 2026-11-16: "eine ganz neue Kategorie ... Gameplan ... fuer jedes Asset
// einen Gameplan ... wenn bestimmte Assets in der Watchlist sind, sollen die
// Gameplans davon ganz oben angezeigt werden, angeheftet ... einen Schalter fuer
// Bullish, Bearish ... die ganze Karte ... in der Farbe ... These ... Upcoming
// Catalysts ... ganz kleiner Kalender ... die naechsten High-Impact-Events ...
// Break Kriterium ... Entry Kriterium ... diese Karte dann auch innerhalb des
// Assets ... nur in einer kleinen Form".
// Wahl aus drei Entwuerfen (2026-11-16): Seite = G2 (Liste links, Detail rechts);
// Asset-Seite = K1-Leiste "direkt zwischen Asset Name und der Price Karte", Tipp
// klappt auf, der ausgeklappte Teil sieht aus wie G1 "beginnt halt erst bei entry
// und break der Rest dadrueber kommt weg". Bearbeiten ueberall direkt.
// Extras: Hinweis nach 14 Tagen ohne Aenderung; Entry/Break = eigener Text, wahlweise
// "mit einem Kalenderdatum oder Preislevel verknuepfen".
//
// Zustand: gameplans = {Asset:{b:'bull'|'bear'|'', th, en:{t,k,v}, br:{t,k,v}, t}}
//   k = '' (nur Text) | 'd' (Datum, v = YYYY-MM-DD) | 'p' (Preis, v = Zahl als Text)
//   t = letzte Aenderung (ms) - Abgleich je Asset: der neuere gewinnt (gpVereinen)
// Laeuft ueber snap()/applySnap() (Undo, Speichern, Cloud) + neueFelderBehalten.
// Ansichtswahl (gewaehltes Asset auf der Seite, aufgeklappte Leiste) nur Sitzung.
// Geprueft von check/gameplan.js.
import {BC} from './constants.js';
import {escH,escJH,syms,pushU,saveSoon,save,todayStr,getSymEventsAll,assetIconHtml,watchlistedAssetIds,
  watchlistPairs,watchInvolvedAssets,SB_CATS,YIELD_CCY,renderDetail,curPage,ar,abInfoBtn,openM,trashAblegen,newsNoteHinweis,eventAlerts} from './main.js';
import {gpzHtml,gpzNachAufbau} from './gpzeit.js';
import {isEvtPast,evtImpact,countdownHtml,fmtDayHdr} from './calendar.js';
import {priceSeriesFor} from './data-feeds.js';
import {FX} from './constants.js';

export let gameplans={};
const GP_STALE_TAGE=14;
const GP_KAT_TAGE=21, GP_KAT_N=5;
let gpSel=null;                 // gewaehltes Asset auf der Gameplan-Seite (Sitzung)
const gpOffen=new Set();        // aufgeklappte Leisten auf der Asset-Seite (Sitzung)

// ── Zustand ──────────────────────────────────────────────────────────────
const kritRein=k=>{const o=k&&typeof k==='object'?k:{};const art=o.k==='d'||o.k==='p'?o.k:'';
  return{t:typeof o.t==='string'?o.t.slice(0,600):'',k:art,v:typeof o.v==='string'?o.v.slice(0,40):''};};
// History (756, Nutzer 2026-11-17: "bei den gameplans ... muss es einen Button geben um das da
// abzulegen"): h = [{id, at, b, th, en, br}] - abgelegte Staende, neueste zuletzt. Geloescht =
// Grabstein {id, at, del:1} (Liste wird beim Abgleich VEREINIGT -> Loesch-Marker, Regel 1);
// der Inhalt liegt dann im Papierkorb (research.trash, kind 'gphist').
const GP_HIST_MAX=60;
function histRein(h){
  if(!Array.isArray(h))return[];
  return h.filter(x=>x&&typeof x==='object'&&typeof x.id==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(x.id)).map(x=>x.del
    ?{id:x.id,at:+x.at||0,u:+x.u||+x.at||0,del:1}
    :Object.assign({id:x.id,at:+x.at||0,u:+x.u||+x.at||0,b:x.b==='bull'||x.b==='bear'?x.b:'',th:typeof x.th==='string'?x.th.slice(0,2000):'',en:kritRein(x.en),br:kritRein(x.br)},
      x.nz&&typeof x.nz==='object'?{nz:notizKern(x.nz)}:{}));
}
// ── Zeitleisten-Notizen (871) ──────────────────────────────────────────────
// Nutzer 2026-12-06: "eine Art Zeitleiste ... Wochentage der kommenden Wochen ... bei den Wochentagen einen
// Punkt hinzufuegen ... ein Asset ... und ein passendes Event dazu ... vorgefiltert ... Uhrzeit uebernommen ...
// ueber Telegram benachrichtigt ... alles, was ich in der Zeitleiste eintrage, wird auch automatisch im Asset,
// im Gameplan dort eingetragen. Wenn dann da schon was steht ... das alte wird in die Historie getan".
// n = [{id, d:'YYYY-MM-DD', tm:'HH:MM'|'', ev, ek (evtDismissKey), ccy, tx, tg:0|1, u}] je Asset; geloescht =
// Grabstein {id,u,del:1} (Liste wird beim Abgleich VEREINIGT -> Loesch-Marker, Regel 1). Ueberschrieben wird
// nur dieselbe Notiz oder eine Notiz zum selben Event - der alte Text geht als History-Eintrag (nz) ab.
const sx=(v,n)=>typeof v==='string'?v.slice(0,n):'';
function notizKern(x){return{d:/^\d{4}-\d{2}-\d{2}$/.test(x.d)?x.d:'',tm:/^\d{2}:\d{2}$/.test(x.tm)?x.tm:'',ev:sx(x.ev,160),ek:sx(x.ek,240),ccy:sx(x.ccy,12),tx:sx(x.tx,1000),tg:x.tg?1:0};}
const GP_N_GRAB_TAGE=120;
function notizRein(n){
  if(!Array.isArray(n))return[];
  const alt=Date.now()-GP_N_GRAB_TAGE*864e5;
  return n.filter(x=>x&&typeof x==='object'&&typeof x.id==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(x.id))
    .map(x=>x.del?{id:x.id,u:+x.u||0,del:1}:Object.assign({id:x.id,u:+x.u||0},notizKern(x)))
    .filter(x=>x.del?x.u>alt:!!x.d);
}
function notizVereinen(a,b){
  const m=new Map();
  [...notizRein(a),...notizRein(b)].forEach(x=>{const v=m.get(x.id);if(!v||x.u>v.u||(x.u===v.u&&x.del))m.set(x.id,x);});
  return[...m.values()].sort((x,y)=>(x.d||'').localeCompare(y.d||'')||(x.tm||'').localeCompare(y.tm||''));
}
// je Eintrag gewinnt die juengere Aenderung u (Loeschen ODER Wiederherstellen); gleich alt -> geloescht
function histVereinen(a,b){
  const m=new Map();
  [...histRein(a),...histRein(b)].forEach(x=>{const v=m.get(x.id);if(!v||x.u>v.u||(x.u===v.u&&x.del))m.set(x.id,x);});
  return[...m.values()].sort((x,y)=>x.at-y.at);
}
function eintragRein(e){
  if(!e||typeof e!=='object')return null;
  const o={b:e.b==='bull'||e.b==='bear'?e.b:'',th:typeof e.th==='string'?e.th.slice(0,2000):'',en:kritRein(e.en),br:kritRein(e.br),t:+e.t||0};
  const h=histRein(e.h);if(h.length)o.h=h;
  const n=notizRein(e.n);if(n.length)o.n=n;
  return o;
}
export function gpRein(v){
  const o={};if(!v||typeof v!=='object'||Array.isArray(v))return o;
  Object.keys(v).forEach(id=>{const e=eintragRein(v[id]);if(e&&/^[A-Z0-9_]{1,12}$/.test(id))o[id]=e;});
  return o;
}
export function gpSetzeAlle(v){gameplans=gpRein(v);}
// Zwei Geraete bearbeiten verschiedene Assets: je Asset gewinnt die juengere Aenderung.
export function gpVereinen(lokal,fremd){
  const a=gpRein(lokal),b=gpRein(fremd),o=Object.assign({},a);
  Object.keys(b).forEach(id=>{
    const h=histVereinen(a[id]&&a[id].h,b[id].h),n=notizVereinen(a[id]&&a[id].n,b[id].n);
    if(!o[id]||(b[id].t||0)>=(o[id].t||0))o[id]=b[id];
    if(h.length)o[id]=Object.assign({},o[id],{h});
    o[id]=Object.assign({},o[id]);if(n.length)o[id].n=n;else delete o[id].n;
  });
  return o;
}
const leer=()=>({b:'',th:'',en:{t:'',k:'',v:''},br:{t:'',k:'',v:''},t:0});
function gp(id){return gameplans[id]||leer();}
function hatInhalt(g){return!!(g.b||g.th.trim()||g.en.t.trim()||g.br.t.trim()||g.en.v||g.br.v);}
function veraendert(id,fn){
  const g=gameplans[id]?gameplans[id]:(gameplans[id]=leer());
  fn(g);g.t=Date.now();saveSoon();
}
const name=id=>{const s=syms.find(x=>x.id===id);return s?(s.name||s.id):id;};
const farbe=b=>b==='bull'?BC.bull:b==='bear'?BC.bear:BC.neu;
const veraltet=g=>hatInhalt(g)&&g.t&&Date.now()-g.t>GP_STALE_TAGE*864e5;

// ── Upcoming catalysts: die naechsten High-Impact-Termine ──────────────────
function katalysatoren(id){
  const heute=todayStr(),bis=new Date(Date.now()+GP_KAT_TAGE*864e5).toISOString().slice(0,10);
  let ev=[];try{ev=getSymEventsAll(id)||[];}catch(e){ev=[];}
  return ev.filter(e=>e&&e.date>=heute&&e.date<=bis&&!isEvtPast(e)&&evtImpact(e)==='high').slice(0,GP_KAT_N);
}
function katHtml(id){
  const L=katalysatoren(id);
  if(!L.length)return`<div class="gp-leer">No high-impact events in the next ${GP_KAT_TAGE} days</div>`;
  return`<div class="gp-kat">${L.map(e=>{const d=new Date(e.date+'T12:00:00Z');
    return`<div class="gp-ke" title="${escH(fmtDayHdr(e.date))}"><div class="gp-kd"><b>${d.getUTCDate()}</b><i>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]}</i></div><div class="gp-kn">${escH(e.name||'')}<i>${escH(e.currencies||'')}${e.time&&/^\d/.test(e.time)?' · '+escH(e.time):''}</i></div><span class="gp-kc">${countdownHtml(e.date)}</span></div>`;}).join('')}</div>`;
}
function naechster(id){const L=katalysatoren(id);return L.length?L[0]:null;}

// ── Verknuepfung eines Kriteriums (Datum | Preis) ─────────────────────────
function letzterKurs(id){
  if(FX.includes(id)||YIELD_CCY[id])return null;   // FX: Korb im Chart, Level gilt fuer das Paar; Renditen: kein Kurs
  const s=priceSeriesFor(id);if(!Array.isArray(s)||!s.length)return null;
  const v=+s[s.length-1][1];return v>0?v:null;
}
const zahlFmt=v=>{const n=+v;if(!isFinite(n))return escH(String(v));const st=Math.abs(n)>=1000?0:Math.abs(n)>=10?2:4;return n.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:st});};
function bezugHtml(id,k){
  if(k.k==='d'&&/^\d{4}-\d{2}-\d{2}$/.test(k.v))return`<span class="gp-bez" title="Linked date">${escH(fmtDayHdr(k.v))} · ${k.v<todayStr()?'passed':countdownHtml(k.v)}</span>`;
  if(k.k==='p'&&k.v!==''&&isFinite(+k.v)){
    const last=letzterKurs(id);
    const ab=last?((+k.v/last-1)*100):null;
    return`<span class="gp-bez" title="${last?'Distance from the last close':'Linked price level'}">@ <b>${zahlFmt(k.v)}</b>${ab!=null?` · ${ab>0?'+':''}${ab.toFixed(2)}% away`:''}</span>`;
  }
  return'';
}
function kritHtml(id,feld,titel,cls){
  const k=gp(id)[feld];
  const art=[['','Text'],['d','Date'],['p','Price']].map(([a,l])=>`<button type="button" class="gp-art${k.k===a?' on':''}" onclick="gpArt('${escJH(id)}','${feld}','${a}')" aria-pressed="${k.k===a}">${l}</button>`).join('');
  const feldWert=k.k==='d'?`<input type="date" class="gp-in gp-in-d" value="${escH(k.v)}" onchange="gpWert('${escJH(id)}','${feld}',this.value)" aria-label="${titel} date">`
    :k.k==='p'?`<input type="text" inputmode="decimal" class="gp-in gp-in-p" value="${escH(k.v)}" placeholder="Price level" onchange="gpWert('${escJH(id)}','${feld}',this.value)" aria-label="${titel} price level">`:'';
  return`<div class="gp-krit ${cls}"><div class="gp-lab">${titel}</div>
    <textarea class="gp-ta" rows="2" placeholder="${feld==='en'?'What has to happen before you enter?':'What proves the idea wrong?'}" oninput="ar(this);gpText('${escJH(id)}','${feld}',this.value)">${escH(k.t)}</textarea>
    <div class="gp-link"><span class="gp-arten zp" role="group" aria-label="Link ${titel}">${art}</span>${feldWert}${bezugHtml(id,k)}</div></div>`;
}
function biasSchalter(id){
  const b=gp(id).b;
  return`<span class="gp-sw" role="group" aria-label="Bias"><button type="button" class="${b==='bull'?'on b':''}" onclick="event.stopPropagation();gpBias('${escJH(id)}','bull')" aria-pressed="${b==='bull'}">Bullish</button><button type="button" class="${b==='bear'?'on r':''}" onclick="event.stopPropagation();gpBias('${escJH(id)}','bear')" aria-pressed="${b==='bear'}">Bearish</button></span>`;
}
const staleHtml=g=>veraltet(g)?`<span class="gp-stale" title="Last change ${escH(new Date(g.t).toISOString().slice(0,10))}">Not reviewed for ${Math.floor((Date.now()-g.t)/864e5)}d</span>`:'';

// ── Asset-Seite: K1-Leiste, aufgeklappt wie G1 ab Entry/Break ──────────────
export function gpLeisteHtml(c){
  const id=c.id,g=gp(id),offen=gpOffen.has(id),n=naechster(id);
  const th=g.th.trim();
  return`<div class="gp-k1${offen?' auf':''}" id="gpLeiste" data-gp="${escH(id)}" style="--c:${farbe(g.b)}">
    <div class="gp-k1-z" role="button" tabindex="0" aria-expanded="${offen}" onclick="gpAuf('${escJH(id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();gpAuf('${escJH(id)}')}">
      <b class="gp-k1-t">Gameplan</b>
      <span class="gp-bd">${g.b==='bull'?'Bullish':g.b==='bear'?'Bearish':'No bias'}</span>
      ${offen?`<textarea class="gp-th-in" rows="1" placeholder="Your thesis" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" oninput="ar(this);gpText('${escJH(id)}','th',this.value)" aria-label="Thesis">${escH(g.th)}</textarea>`
        :`<span class="gp-k1-th" data-gp-th="${escH(id)}">${th?escH(th):'<i>No thesis yet · tap to plan</i>'}</span>`}
      ${n?`<span class="gp-k1-n">Next <b>${escH(n.name||'')}</b> ${countdownHtml(n.date)}</span>`:''}
      ${staleHtml(g)}
      <span class="gp-chev" aria-hidden="true">${offen?'&#9652;':'&#9662;'}</span>
      ${abInfoBtn('Gameplan',['<b>Tap</b> the bar | Entry, Break, upcoming catalysts','<b>Entry / Break</b> | own text, optional <b>date</b> or <b>price</b> (price = dashed line in the chart)','<b>Catalysts</b> | next high-impact events, '+GP_KAT_TAGE+' days','<b>Not reviewed</b> | after '+GP_STALE_TAGE+' days without a change','All plans | sidebar <b>Gameplan</b>'])}
    </div>
    ${/* ausgeklappt wie G1, beginnt aber direkt bei Entry | Break (Nutzer: "der Rest
         dadrueber kommt weg") - Bias-Schalter und Link zur Seite stehen unten */''}
    ${offen?`<div class="gp-k1-a">
      <div class="gp-zwei">${kritHtml(id,'en','Entry','e')}${kritHtml(id,'br','Break','x')}</div>
      ${notizenHtml(id)}
      <div class="gp-lab">Upcoming catalysts</div>${katHtml(id)}
      <div class="gp-k1-fuss">${biasSchalter(id)}<div class="gp-hk"><button type="button" class="btn" onclick="gpHistAblegen('${escJH(id)}')" title="Store the current gameplan with today's date">Save to history</button><button type="button" class="btn" onclick="gpHistAuf('${escJH(id)}')">History${gpHist(id).length?' · '+gpHist(id).length:''}</button></div></div>
      <div class="ab-goto"><button class="ab-goto-b" onclick="showTab('gameplan');gpWaehle('${escJH(id)}')" title="Open the Gameplan page with this asset selected">Go to Gameplan →</button></div>
    </div>`:''}
  </div>`;
}
// Preislinien fuer die Price-Karte (nur echte Kurs-Charts: nicht FX-Korb, nicht Rendite)
export function gpNiveaus(id){
  if(FX.includes(id)||YIELD_CCY[id])return[];
  const g=gameplans[id];if(!g)return[];
  const o=[];
  [['en','Entry',BC.bull],['br','Break',BC.bear]].forEach(([f,t,col])=>{const k=g[f];if(k&&k.k==='p'&&k.v!==''&&isFinite(+k.v)&&+k.v>0)o.push({v:+k.v,t,col});});
  return o;
}

// ── Seite (G2: Liste links, Detail rechts) ────────────────────────────────
function angeheftet(){
  const ids=syms.map(s=>s.id),s=new Set();
  try{watchlistedAssetIds(ids).forEach(x=>s.add(x));}catch(e){}
  try{watchlistPairs().forEach(p=>watchInvolvedAssets(p.name).forEach(x=>{if(ids.includes(x))s.add(x);}));}catch(e){}
  return ids.filter(x=>s.has(x));
}
function listeZeile(id){
  const g=gp(id),th=g.th.trim();
  return`<button type="button" class="gp-li${gpSel===id?' on':''}" style="--c:${farbe(g.b)}" onclick="gpWaehle('${escJH(id)}')" data-gp-li="${escH(id)}">
    <i class="gp-li-s" aria-hidden="true"></i>${assetIconHtml(id,22)}<span class="gp-li-tx"><b>${escH(name(id))}</b><span data-gp-th="${escH(id)}">${th?escH(th):'<i>No gameplan yet</i>'}</span></span>${veraltet(g)?'<span class="gp-li-st" title="Not reviewed for 14 days">14d+</span>':''}</button>`;
}
function detailHtml(id){
  const g=gp(id);
  return`<div class="gp-d" style="--c:${farbe(g.b)}">
    <div class="gp-d-k">${assetIconHtml(id,30)}<b class="gp-d-t">${escH(name(id))}</b>${staleHtml(g)}${biasSchalter(id)}</div>
    <div class="gp-d-g">
      <div class="gp-box"><div class="gp-lab">Thesis</div><textarea class="gp-ta gp-ta-th" rows="3" placeholder="Why should this asset move, and which way?" oninput="ar(this);gpText('${escJH(id)}','th',this.value)">${escH(g.th)}</textarea></div>
      <div class="gp-box"><div class="gp-lab">Upcoming catalysts</div>${katHtml(id)}</div>
      <div class="gp-box gp-box-n">${notizenHtml(id)}</div>
      ${kritHtml(id,'en','Entry','e gp-box')}
      ${kritHtml(id,'br','Break','x gp-box')}
    </div>
    <div class="gp-d-f"><div class="gp-hk"><button type="button" class="btn" onclick="gpHistAblegen('${escJH(id)}')" title="Store the current gameplan with today's date">Save to history</button><button type="button" class="btn" onclick="gpHistAuf('${escJH(id)}')">History${gpHist(id).length?' · '+gpHist(id).length:''}</button></div><button type="button" class="gp-zur" onclick="gotoSym('${escJH(id)}')">Open ${escH(name(id))}</button></div>
  </div>`;
}
export function renderGameplan(){
  const el=document.getElementById('gameplanBody');if(!el)return;
  // 872 (Nutzer 2026-12-07): Seite = nur der Zeitstrahl (js/gpzeit.js); die Gameplans "muessen auch nicht alle
  // Assets da stehen ... einen kleinen Button ... oeffnet sich ein Fenster ... genau wieder die Auswahl wie vorher"
  // -> Fenster mGpListe (G2: Liste links, Detail rechts), Knopf "Gameplans" im Kopf des Zeitstrahls.
  el.innerHTML=gpzHtml();try{gpzNachAufbau();}catch(e){}
  gpListeRender();
}
// Fenster "Gameplans": Liste (Watchlist oben, dann je Kategorie) + Detail - wie die Seite bis 870
function gpListeRender(){
  const ov=document.getElementById('mGpListe'),el=document.getElementById('gpListeBody');
  if(!ov||!el||ov.style.display==='none')return;
  const pin=angeheftet(),pinS=new Set(pin);
  if(!gpSel||!syms.some(s=>s.id===gpSel))gpSel=pin[0]||(syms[0]&&syms[0].id)||null;
  const gruppen=SB_CATS.map(c=>({l:c.l,ids:c.ids.filter(x=>syms.some(s=>s.id===x)&&!pinS.has(x))})).filter(c=>c.ids.length);
  const alt=el.querySelector('.gp2-l'),st=alt?alt.scrollTop:0;
  el.innerHTML=`<div class="gp2">
    <div class="gp2-l">${pin.length?`<div class="gp-grp">Pinned · Watchlist</div>${pin.map(listeZeile).join('')}`:''}
      ${gruppen.map(c=>`<div class="gp-grp">${escH(c.l)}</div>${c.ids.map(listeZeile).join('')}`).join('')}</div>
    <div class="gp2-r" id="gpDetail">${gpSel?detailHtml(gpSel):''}</div>
  </div>`;
  const neuL=el.querySelector('.gp2-l');if(neuL)neuL.scrollTop=st;
  el.querySelectorAll('.gp-ta').forEach(ar);
}
export function gpListeAuf(id){
  if(id)gpSel=id;
  const ov=document.getElementById('mGpListe');if(!ov)return;
  if(ov.style.display==='none'||!ov.style.display)openM('mGpListe');
  gpListeRender();
}

// ── Bedienung ────────────────────────────────────────────────────────────
function neuZeichnen(id){
  if(curPage==='gameplan')renderGameplan();else gpListeRender();
  const l=document.getElementById('gpLeiste');
  const pc=document.querySelector('#detail .ab-ptile.pk .pk-col');if(pc&&l&&l.dataset.gp===id)pc.style.setProperty('--gpc',farbe(gp(id).b));
  const ah=document.querySelector('#detail .ahead');if(ah&&l&&l.dataset.gp===id)ah.style.setProperty('--gpc',farbe(gp(id).b));   // Asset-Kopf-Rahmen (870)
  if(l&&l.dataset.gp===id){const t=document.createElement('div');t.innerHTML=gpLeisteHtml({id});l.replaceWith(t.firstElementChild);document.querySelectorAll('#gpLeiste .gp-ta,#gpLeiste .gp-th-in').forEach(ar);}
}
// Gameplan eines Assets im Fenster oeffnen (Liste + Detail), auch "Go to Gameplan" von der Asset-Seite
export function gpWaehle(id){gpSel=id;gpListeAuf();
  const d=document.getElementById('gpDetail');if(d&&innerWidth<760)d.scrollIntoView({block:'start',behavior:'smooth'});}
export function gpAuf(id){if(gpOffen.has(id))gpOffen.delete(id);else gpOffen.add(id);neuZeichnen(id);}
export function gpBias(id,b){pushU();veraendert(id,g=>{g.b=g.b===b?'':b;});neuZeichnen(id);}
export function gpText(id,feld,v){
  veraendert(id,g=>{if(feld==='th')g.th=String(v||'').slice(0,2000);else g[feld].t=String(v||'').slice(0,600);});
  // nur die Kurzanzeigen nachziehen - kein Neuaufbau, der Cursor bleibt
  if(feld==='th')document.querySelectorAll(`[data-gp-th="${id}"]`).forEach(x=>{x.innerHTML=v.trim()?escH(v):'<i>No thesis yet</i>';});
}
export function gpArt(id,feld,a){pushU();veraendert(id,g=>{if(g[feld].k!==a){g[feld].k=a;g[feld].v='';}});neuZeichnen(id);if(curPage==='cur')renderDetail();}
export function gpWert(id,feld,v){
  let w=String(v||'').trim();
  if(gp(id)[feld].k==='p'){w=w.replace(/,/g,'');if(w!==''&&!isFinite(+w))w='';}
  veraendert(id,g=>{g[feld].v=w;});
  neuZeichnen(id);if(curPage==='cur'&&gp(id)[feld].k==='p')renderDetail();
}

// ── Gameplan am Trade (Nutzer 2026-11-17: "wenn ich ja ein Asset auswaehle direkt die These
// angehaengt wird ... Wenn der gameplan leer ist dann oeffnet sich beim hinzufuegen druecken
// ein Fenster und man kann ihn [dann] ausfuellen das wird dann auch so fuer den gameplan
// uebernommen"). Rueckfrage: Kopie beim Speichern; ohne These kein Trade (Pflicht).
// ── History (756) ──
export function gpHist(id){return((gameplans[id]&&gameplans[id].h)||[]).filter(x=>!x.del).slice().reverse();}
export function gpHistAblegen(id){
  const g=gp(id);
  if(!hatInhalt(g)){alert('Nothing to store yet - write a thesis, entry or break first.');return;}
  try{
    pushU();
    veraendert(id,x=>{x.h=histRein(x.h);x.h.push({id:'h'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:Date.now(),u:Date.now(),b:x.b,th:x.th,en:{...x.en},br:{...x.br}});
      histKappen(x);
      // Nutzer 2026-12-06 (871): "sobald man einen Gameplan in die Historie tut, loeschen sich alle Felder
      // daraus, sodass man dann direkt den neuen eintragen kann" - Notizen der Zeitleiste bleiben (eigene Termine).
      x.b='';x.th='';x.en={t:'',k:'',v:''};x.br={t:'',k:'',v:''};});
    save();neuZeichnen(id);gpHinweis('Gameplan stored in the history · fields cleared');
  }catch(e){alert('Could not store the gameplan: '+(e&&e.message||e));}
}
function histKappen(x){const lebend=x.h.filter(e=>!e.del);if(lebend.length>GP_HIST_MAX){const weg=lebend[0].id;x.h=x.h.map(e=>e.id===weg?{id:e.id,at:e.at,u:Date.now(),del:1}:e);}}
let _gpHistId=null;
export function gpHistAuf(id){
  _gpHistId=id;
  const el=document.getElementById('gpHistBody');if(!el)return;
  document.getElementById('gpHistTitel').textContent='Gameplan history · '+name(id);
  const kz=(k,t)=>k.t||k.v?`<span><b>${t}</b> ${escH(k.t||'')}${k.v?` <i>${escH(k.k==='p'?'@ '+k.v:k.v)}</i>`:''}</span>`:'';
  const L=gpHist(id);
  el.innerHTML=L.length?L.map(x=>x.nz?`<div class="ph-z" style="--nb:${farbe('')}">
      <div class="ph-tx"><i>${escH(new Date(x.at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}))} · Timeline note replaced</i><b>${escH(x.nz.tx||'')}</b><span><b>${escH(x.nz.ev||'No event')}</b> <i>${escH(x.nz.d?fmtDayHdr(x.nz.d):'')}${x.nz.tm?' · '+escH(x.nz.tm):''}</i></span></div>
      <div class="ph-kn"><button class="btn" onclick="gpHistLoeschen('${escJH(id)}','${escJH(x.id)}')">Delete</button></div>
    </div>`:`<div class="ph-z" style="--nb:${farbe(x.b)}">
      <div class="ph-tx"><i>${escH(new Date(x.at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}))} · ${x.b==='bull'?'Bullish':x.b==='bear'?'Bearish':'No bias'}</i><b>${x.th?escH(x.th):'<i>No thesis</i>'}</b>${kz(x.en,'Entry')}${kz(x.br,'Break')}</div>
      <div class="ph-kn"><button class="btn" onclick="gpHistLoeschen('${escJH(id)}','${escJH(x.id)}')">Delete</button></div>
    </div>`).join(''):'<div class="ph-leer"><i>Nothing stored yet</i> · "Save to history" keeps the current gameplan with its date</div>';
  openM('mGpHist');
}
export function gpHistLoeschen(id,hid){
  const g=gameplans[id];if(!g||!Array.isArray(g.h))return;
  const x=g.h.find(e=>e.id===hid&&!e.del);if(!x)return;
  try{
    pushU();
    trashAblegen('gphist',{asset:id,e:JSON.parse(JSON.stringify(x))});
    veraendert(id,y=>{y.h=y.h.map(e=>e.id===hid?{id:e.id,at:e.at,u:Date.now(),del:1}:e);});
    save();neuZeichnen(id);if(_gpHistId)gpHistAuf(_gpHistId);
  }catch(e){alert('Could not delete the entry: '+(e&&e.message||e));}
}
// Papierkorb -> zurueck (aus main.js restoreTrashItem)
export function gpHistZurueck(d){
  if(!d||!d.asset||!d.e||!d.e.id)return;
  veraendert(d.asset,y=>{y.h=histRein(y.h).filter(e=>e.id!==d.e.id);y.h.push(Object.assign(histRein([d.e])[0],{u:Date.now()}));y.h.sort((a,b)=>a.at-b.at);});
  neuZeichnen(d.asset);
}
function gpHinweis(t){try{newsNoteHinweis(t);}catch(e){}}
// Rahmen der Event-Spalte der Price-Karte in der Bias-Farbe des Gameplans (790)
export function gpFarbe(id){return farbe(gp(id).b);}
export function gpBiasVon(id){return gp(id).b||'';}
export function gpHatThese(id){return!!gp(id).th.trim();}
export function gpKopie(id){const g=gameplans[id];if(!(g&&hatInhalt(g)))return null;const k=JSON.parse(JSON.stringify(g));delete k.h;return k;}   // ohne History
export function gpName(id){return name(id);}
export function gpAusTrade(id,v){
  pushU();
  veraendert(id,g=>{
    if(v.b==='bull'||v.b==='bear')g.b=v.b;
    g.th=String(v.th||'').trim().slice(0,2000);
    if(String(v.en||'').trim())g.en.t=String(v.en).trim().slice(0,600);
    if(String(v.br||'').trim())g.br.t=String(v.br).trim().slice(0,600);
  });
  save();   // sofort: Plan + Trade sind EIN Undo-Schritt (saveSoon kaeme 400 ms spaeter)
  neuZeichnen(id);
}
// Anzeige im Trade-Formular / in den Trade-Details / auf der Karte "Open trades"
export function gpTradeHtml(k,id,titel,kurz){
  const g=eintragRein(k)||leer(),f=farbe(g.b);
  const wert=x=>escH(x.t||'')+(x.v?`${x.t?' · ':''}<b>${escH(x.v)}</b>`:'');
  const krit=(lab,x)=>x.t||x.v?`<div class="tj-gp-r"><span>${lab}</span><span>${wert(x)}</span></div>`:'';
  if(kurz)return g.th.trim()?`<div class="tj-gp-kurz" style="border-left-color:${f}"><span class="tj-gp-dot" style="background:${f}"></span><b>${escH(name(id))}</b><i>${escH(g.th.trim())}</i></div>`:'';
  return`<div class="tj-gp-k" style="border-left-color:${f}">
    <div class="tj-gp-t"><b>${escH(titel||'Gameplan')} · ${escH(name(id))}</b>${g.b?`<span class="tj-gp-b" style="color:${f}">${g.b==='bull'?'Bullish':'Bearish'}</span>`:''}</div>
    ${g.th.trim()?`<div class="tj-gp-th">${escH(g.th.trim())}</div>`:`<div class="tj-gp-th leer"><i>No thesis yet · required when you save</i></div>`}
    ${krit('Entry',g.en)}${krit('Break',g.br)}
  </div>`;
}

// These immer ganz sichtbar (Nutzer 2026-11-17): das aufgeklappte Feld waechst mit dem Text -
// auch wenn die Leiste mit der Asset-Seite neu aufgebaut wird (nicht nur ueber neuZeichnen).
try{new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&n.querySelector&&n.querySelector('.gp-th-in'))))requestAnimationFrame(()=>document.querySelectorAll('.gp-th-in').forEach(ar));}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}

// ── Zeitleisten-Notizen: Lesen, Speichern, Loeschen, Telegram (871) ────────────
export function gpNotizenAlle(){
  const o=[];
  Object.keys(gameplans).forEach(a=>(gameplans[a].n||[]).forEach(n=>{if(!n.del)o.push(Object.assign({a},n));}));
  return o.sort((x,y)=>x.d.localeCompare(y.d)||(x.tm||'99').localeCompare(y.tm||'99')||x.a.localeCompare(y.a));
}
export function gpNotiz(a,nid){const g=gameplans[a];const n=g&&(g.n||[]).find(x=>x.id===nid&&!x.del);return n?Object.assign({a},n):null;}
// Notizen aendern NICHT g.t: der Abgleich vereinigt n getrennt, eine Notiz soll keine fremde These ueberstimmen
function notizAendern(a,fn){const g=gameplans[a]?gameplans[a]:(gameplans[a]=leer());g.n=notizRein(g.n);fn(g);if(!g.n.length)delete g.n;}
const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
export function gpFfTag(d){const x=new Date(d+'T12:00:00Z');return MON[x.getUTCMonth()]+x.getUTCDate()+'.'+x.getUTCFullYear();}
const alarmId=n=>'gpn_'+n.id+'_'+n.d.replace(/-/g,'')+(n.tm||'').replace(':','');
function alarmWeg(nid){for(let i=eventAlerts.length-1;i>=0;i--){const x=eventAlerts[i];if(x&&typeof x.id==='string'&&x.id.indexOf('gpn_'+nid+'_')===0)eventAlerts.splice(i,1);}}
// Telegram zur Veroeffentlichung: Asset, Event, Zeit, Notiz; der Workflow haengt Actual (falls schon im Feed)
// und den Forex-Factory-Link des Tages an (event-alerts.yml, kind 'gp', ffDay).
function alarmSetzen(a,n){
  alarmWeg(n.id);
  if(!n.tg||!n.tm)return;
  const f=new Date(n.d+'T'+n.tm+':00');if(isNaN(f.getTime())||f.getTime()<Date.now()-60000)return;
  const tag=new Date(n.d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
  eventAlerts.push({id:alarmId(n),kind:'gp',name:'Gameplan · '+name(a)+' · '+(n.ev||'Note'),
    msg:name(a)+' · '+(n.ev||'Note')+'\n'+tag+' · '+n.tm+(n.tx.trim()?'\n\nNote: '+n.tx.trim():''),
    fireAt:f.toISOString(),ffLink:true,ffDay:gpFfTag(n.d),evName:n.ev||'',evCcy:n.ccy||'',evDate:n.d});
}
export function gpNotizHatAlarm(a,nid){const n=gpNotiz(a,nid);return!!(n&&eventAlerts.some(x=>x&&x.id===alarmId(n)));}
// v = {nid, alt, a, d, tm, ev, ek, ccy, tx, tg}. Gibt die Notiz-ID zurueck.
export function gpNotizSpeichern(v){
  const kern=notizKern(v);
  if(!kern.d)throw new Error('No date');
  if(!syms.some(s=>s.id===v.a))throw new Error('Unknown asset '+v.a);
  const jetzt=Date.now();
  const nid=v.nid||('n'+jetzt.toString(36)+Math.random().toString(36).slice(2,6));
  pushU();
  // Asset gewechselt: beim alten Asset als geloescht markieren
  if(v.nid&&v.alt&&v.alt!==v.a)notizAendern(v.alt,g=>{g.n=g.n.map(x=>x.id===v.nid?{id:x.id,u:jetzt,del:1}:x);});
  notizAendern(v.a,g=>{
    const alte=g.n.filter(x=>!x.del&&(x.id===nid||(kern.ek&&x.ek===kern.ek)));
    alte.forEach(x=>{
      // Ueberschreiben = der alte Text geht in die History (Nutzer: "das alte wird in die Historie getan")
      if(x.tx.trim()&&x.tx.trim()!==kern.tx.trim()){g.h=histRein(g.h);g.h.push({id:'h'+jetzt.toString(36)+Math.random().toString(36).slice(2,6),at:jetzt,u:jetzt,b:'',th:'',en:{t:'',k:'',v:''},br:{t:'',k:'',v:''},nz:notizKern(x)});histKappen(g);}
      if(x.id!==nid)alarmWeg(x.id);
    });
    const weg=new Set(alte.map(x=>x.id));
    g.n=g.n.map(x=>weg.has(x.id)&&x.id!==nid?{id:x.id,u:jetzt,del:1}:x).filter(x=>x.id!==nid);
    g.n.push(Object.assign({id:nid,u:jetzt},kern));
  });
  if(v.nid&&v.alt&&v.alt!==v.a)alarmWeg(v.nid);
  alarmSetzen(v.a,Object.assign({id:nid},kern));
  save();neuZeichnen(v.a);if(v.alt&&v.alt!==v.a)neuZeichnen(v.alt);
  return nid;
}
export function gpNotizLoeschen(a,nid){
  const n=gpNotiz(a,nid);if(!n)return;
  pushU();
  trashAblegen('gpnotiz',{asset:a,n:JSON.parse(JSON.stringify(n))});
  notizAendern(a,g=>{g.n=g.n.map(x=>x.id===nid?{id:x.id,u:Date.now(),del:1}:x);});
  alarmWeg(nid);
  save();neuZeichnen(a);
}
// Papierkorb -> zurueck (aus main.js restoreTrashItem)
export function gpNotizZurueck(d){
  if(!d||!d.asset||!d.n||!d.n.id)return;
  const kern=notizKern(d.n);if(!kern.d)return;
  notizAendern(d.asset,g=>{g.n=g.n.filter(x=>x.id!==d.n.id);g.n.push(Object.assign({id:d.n.id,u:Date.now()},kern));});
  alarmSetzen(d.asset,Object.assign({id:d.n.id},kern));
  neuZeichnen(d.asset);
}
export function gpNotizText(d){const n=d&&d.n||{};return(d&&d.asset||'')+' · '+(n.ev||'Note')+' · '+(n.tx||'').slice(0,60);}
// Liste "Timeline notes" im Gameplan (Seite + Asset-Leiste): kommende Notizen dieses Assets
function notizenHtml(id){
  const heute=todayStr();
  const L=((gameplans[id]&&gameplans[id].n)||[]).filter(x=>!x.del&&x.d>=heute);
  const zeilen=L.map(n=>{const d=new Date(n.d+'T12:00:00Z');
    return`<button type="button" class="gp-ke gp-nz" onclick="event.stopPropagation();gpzNotizAuf('${escJH(id)}','${escJH(n.id)}')"><div class="gp-kd"><b>${d.getUTCDate()}</b><i>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]}</i></div><div class="gp-kn">${escH(n.tx||n.ev||'Note')}<i>${escH(n.ev||'No event')}${n.tm?' · '+escH(n.tm):''}</i></div>${n.tg&&n.tm?'<span class="gp-nz-tg" title="Telegram at release">Telegram</span>':''}</button>`;}).join('');
  return`<div class="gp-lab gp-lab-z"><span>Timeline notes</span><button type="button" class="btn gp-nz-neu" onclick="event.stopPropagation();gpzNeu('','${escJH(id)}')">+ Note</button></div>${L.length?`<div class="gp-kat">${zeilen}</div>`:'<div class="gp-leer">No notes yet · add one here or on the timeline</div>'}`;
}
