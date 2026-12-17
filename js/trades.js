'use strict';
// ══ TRADING JOURNAL ════════════════════════════════════════════════════
// Nutzer-Wunsch 2026-10-24: "ein neues Fenster ... das Journal heisst. Man
// soll da in einer schoenen grossen Kalender Uebersicht trades eintragen
// koennen die man genommen hat. Es soll angezeigt werden welches Asset
// welche Richtung und wie viel Profit. Wenn man draufklickt kommen alle
// anderen wichtigen Daten. Je nach win oder loss auch dann in bias Farbe."
//
// Umbau am selben Tag ("Ich will ein deutlich hochwertigeres Design"), per
// Rueckfrage festgelegt: TradeZella-Stil - Kennzahl-Kacheln (Net P/L, Win
// rate als Halbkreis, Profit factor, Avg win : loss, Win-Streak-Flamme),
// Equity-Kurve des Monats, Kalender mit grosser Tagessumme + Trade-Zeilen,
// Wochensumme rechts, Wochenende schmal. Detail-Fenster mit Kopf, Kacheln,
// Preisleiste SL-Entry-Exit-TP und Kurs-Chart. Im Editor ein Kurs-Chart mit
// Positions-Werkzeug wie auf TradingView ("dann kann ich da stoploss und
// takeprofit rausziehen"), Hit TP / Hit SL fuer den Exit, Live-R:R.
//
// Offene Trades (Nutzer 2026-10-24: "erst nur eingibt was man hat und am
// Ende erst wie es geendet ist ... ganz oben ein Bereich fuer open trades"),
// per Rueckfrage: Schalter Open | Closed im Editor, offene Trades oben mit
// Live-Stand aus dem Kursfeed als R + Kursabstand (KEIN Geldbetrag - ohne
// Wert je Punkt waere der geschaetzt, Regel 4), Abschluss per kleinem
// Fenster, im Kalender steht ein Trade an seinem SCHLUSSTAG (cd).
// Felder: st ('open' | 'closed', alt ohne st = geschlossen), d/t = Eroeffnung,
// cd/ct = Schluss (alt ohne cd: d).
//
// ⚠ NICHT verwechseln mit dem Score-Journal (js/journal.js, Schluessel
// fxpro_scorejournal) - das protokolliert Score-Aenderungen, dieses Modul
// eigene Trades. Eigener Schluessel, eigenes Sync-Feld (tradeJournal).
//
// SYNC (CLAUDE.md Regel 1, Muster docs/state-sync.md): liegt ausserhalb von
// snap() (Undo soll keinen Trade zuruecknehmen) und waechst auf mehreren
// Geraeten UNABHAENGIG - deshalb Merge statt Overwrite, wie bei scoreHist:
// Vereinigung nach id, bei Kollision gewinnt der zuletzt bearbeitete (up).
// Geloeschte Trades bleiben als Grabstein (del:true) stehen, sonst brachte
// der naechste Merge sie vom anderen Geraet zurueck.
//
// NIE GESCHAETZT (CLAUDE.md Regel 4): P/L traegt der Nutzer selbst ein. Das
// R-Vielfache entsteht nur aus Entry + Stop + Exit. Der Kurs-Chart zeigt nur
// echte Tageskerzen; ohne Reihe steht dort eine Meldung statt eines Charts.
// Einzige Vorgabe des Werkzeugs: beim ersten Tipp liegen SL/TP 1 bzw. 2
// ATR14 (aus echten Hoch/Tief) neben dem Entry - sichtbar in den Feldern,
// zum Verschieben gedacht, kein Wert, der still im Hintergrund entsteht.
import {escH,escJH,openM,closeM,uid,cloudAutoSync,markLsUpdatedSeen,markPrefEdit,curPage,syms,pairs,getCloudCfg,
  icn,achsenTicks,chartHoverWrap,attachChartHovers,tagesKerzen,ladeLogoHtml,abInfoBtn,
  FX_PAIRS_AZ,COT_NAME,SB_CATS,watchlistedAssetIds,watchlistPairs,trashAblegen,save} from './main.js';
import {PRICE_DATA_FEED,priceSeriesFor,priceSeriesAnzeige,kerzenArchivBei,pairPriceSeries,autoFetchPriceData} from './data-feeds.js';
import {fmtDayHdr,fmtDayShort,fmtStamp} from './calendar.js';
import {FX,BC} from './constants.js';
import {undoTradeGespeichert,undoTradeBasis} from './undo.js';
import {gpHatThese,gpKopie,gpAusTrade,gpTradeHtml,gpName} from './gameplan.js';

const TRADES_KEY='fxpro_trades';
let trades=(()=>{try{const v=JSON.parse(localStorage.getItem(TRADES_KEY)||'[]');return Array.isArray(v)?v.filter(tjGueltig):[];}catch(e){return[];}})();
// Angezeigter Monat 'YYYY-MM' - bewusst NICHT synchronisiert (Ansichtswahl
// wie abCalSicht): die Seite startet immer im aktuellen Monat.
let tjMonat=null;
let _tjEdit=null;     // id des Trades im Editor, null = neuer Trade
let _tjView=null;     // id des Trades im Detail-Fenster
let _tjTag=null;      // Datum im Tages-Fenster
let _tjZu=null;       // id des offenen Trades im Abschluss-Fenster

function tjGueltig(t){return t&&typeof t==='object'&&typeof t.id==='string'&&t.id;}
function tjAktiv(){return trades.filter(t=>!t.del);}
function tjOffen(t){return!!t&&t.st==='open';}
function tjZu(){return tjAktiv().filter(t=>!tjOffen(t));}
function tjOffeneListe(){return tjAktiv().filter(tjOffen);}
// Kalendertag eines geschlossenen Trades = Schlusstag (Rueckfrage 2026-10-24).
function tjTagVon(t){return t.cd||t.d;}

// ── Merge (zwei Geraete, disjunkte Eintraege) ─────────────────────────
function mergeTrades(base,override){
  const m=new Map();
  (Array.isArray(base)?base:[]).filter(tjGueltig).forEach(t=>m.set(t.id,t));
  (Array.isArray(override)?override:[]).filter(tjGueltig).forEach(t=>{
    const a=m.get(t.id);
    if(!a||String(t.up||'')>=String(a.up||''))m.set(t.id,t);
  });
  return[...m.values()];
}
// ── SICHERUNG (Nutzer 2026-10-24: "stell sicher das die Sachen gespeichert
// werden und nicht verloren gehen also alle in supabase sicher landen") ──
// Vier Wege, auf denen ein Trade verloren ging (gemessen mit nachgestellter
// Cloud, check/trades.js):
//  A) Abgleich holt fremde Trades, die EIGENEN fehlen der Cloud aber - der
//     Pull lud nur bei anstehender Bearbeitung wieder hoch -> tjUebernehmen
//     meldet "fehlt in der Cloud", cloudPull laedt dann hoch.
//  B) Cloud-Stand ganz ohne tradeJournal (alte App) -> derselbe Weg.
//  C) Zwei Tabs: der aeltere schrieb seinen Speicherstand ueber den des
//     anderen -> vor JEDEM Schreiben und Hochladen mit der Platte vereinigen
//     (tjVonPlatte), plus storage-Ereignis.
//  D) Upload scheitert -> still liegen geblieben. Jetzt sichtbarer Stand in
//     der Monatsleiste + Wiederholung alle 15 s, bis die Cloud ihn hat.
const TJ_CLOUD_KEY='fxpro_trades_cloud',TJ_CLOUD_ERR='fxpro_trades_cloud_err';
// Nur fuer check/trades.js --gegenprobe: schaltet die vier Sicherungen ab.
function _tjGp(){return typeof window!=='undefined'&&!!window.__gpTj;}
function tjVonPlatte(){
  if(_tjGp())return;
  try{const v=JSON.parse(localStorage.getItem(TRADES_KEY)||'[]');if(Array.isArray(v)&&v.length)trades=mergeTrades(v,trades);}catch(e){}
}
// Fingerabdruck eines Stands (id + Bearbeitungszeit) - "liegt genau das in der Cloud?"
function tjSig(list){
  const l=(list||[]).filter(tjGueltig),s=l.map(t=>t.id+'@'+(t.up||'')).sort().join('|');
  let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;
  return l.length+':'+(h>>>0).toString(36);
}
function tjCloudMerken(list){
  try{localStorage.setItem(TJ_CLOUD_KEY,JSON.stringify({sig:tjSig(list),ts:Date.now()}));localStorage.removeItem(TJ_CLOUD_ERR);}catch(e){}
  tjCloudAnzeige();
}
// Aus cloudPushRoh: erfolgreich hochgeladen bzw. gescheitert.
function tjGesendet(list){tjCloudMerken(list);}
function tjSendeFehler(){try{localStorage.setItem(TJ_CLOUD_ERR,String(Date.now()));}catch(e){}tjCloudAnzeige();}
function tjCloudStand(){
  let cfg=null;try{cfg=getCloudCfg();}catch(e){}
  if(!cfg)return{k:'lokal'};
  let c=null;try{c=JSON.parse(localStorage.getItem(TJ_CLOUD_KEY)||'null');}catch(e){}
  if(c&&c.sig===tjSig(trades))return{k:'ok',ts:c.ts};
  return{k:+(localStorage.getItem(TJ_CLOUD_ERR)||0)?'fehler':'warte'};
}
function tjCloudHtml(){
  const s=tjCloudStand(),n=tjAktiv().length;
  if(s.k==='lokal')return`<div class="tj-cloud lokal" id="tjCloud">${icn('cloud',15)}<span><b>Only on this device</b> · <i>no cloud sync set up</i></span><button class="btn" onclick="openCloudM()">Set up sync</button></div>`;
  if(s.k==='ok')return`<div class="tj-cloud ok" id="tjCloud" title="Every trade on this device is in the cloud">${icn('cloud',15)}<span><b>${n} trade${n===1?'':'s'} in the cloud</b> · <i>${escH(fmtStamp(s.ts))}</i></span></div>`;
  if(s.k==='fehler')return`<div class="tj-cloud fehler" id="tjCloud" role="alert">${icn('cloud',15)}<span>Not in the cloud yet · <i>retrying every 15 s</i></span><button class="btn" onclick="tjJetztHochladen()">Retry now</button></div>`;
  return`<div class="tj-cloud warte" id="tjCloud">${icn('cloud',15)}<span><i>Uploading to the cloud …</i></span></div>`;
}
function tjCloudAnzeige(){const el=document.getElementById('tjCloud');if(el)el.outerHTML=tjCloudHtml();}
function tjJetztHochladen(){try{cloudAutoSync();}catch(e){}}
// Fuer cloudPush/exportData: immer der vereinigte Stand (Platte + Speicher).
function tjFuerCloud(){tjVonPlatte();return trades;}
// Cloud-Pull und Import: nie ueberschreiben, immer vereinigen. Rueckgabe:
// true = dieses Geraet hat Trades, die der Cloud fehlen (oder neuer sind) -
// dann muss der Pull hochladen (Verlustweg A/B).
function tjUebernehmen(remote){
  const r=Array.isArray(remote)?remote.filter(tjGueltig):[];
  tjVonPlatte();
  const vorher=JSON.stringify(trades);
  trades=mergeTrades(trades,r);
  if(JSON.stringify(trades)!==vorher){
    try{localStorage.setItem(TRADES_KEY,JSON.stringify(trades));}catch(e){}
    try{undoTradeBasis();}catch(e){}
    if(curPage==='journal')renderJournal();
  }
  if(_tjGp())return false;
  const R=new Map(r.map(t=>[t.id,String(t.up||'')]));
  const fehlt=trades.some(t=>!R.has(t.id)||String(t.up||'')>R.get(t.id));
  if(!fehlt)tjCloudMerken(r);
  return fehlt;
}
// Undo/Redo (js/undo.js): ganze Liste setzen; Zeitstempel/Grabsteine setzt undo.js.
function tjUndoSetzen(list){trades=(Array.isArray(list)?list:[]).filter(tjGueltig);const ok=tjSpeichern();try{if(curPage==='journal')renderJournal();}catch(e){}return ok;}
function tjSpeichern(){
  try{
    // Vorher mit der Platte vereinigen: ein zweiter Tab kann inzwischen
    // einen Trade geschrieben haben, den dieser Speicher nicht kennt (C).
    tjVonPlatte();
    localStorage.setItem(TRADES_KEY,JSON.stringify(trades));
    localStorage.setItem('fxpro_updated',new Date().toISOString());
    markLsUpdatedSeen();markPrefEdit();cloudAutoSync();
    tjCloudAnzeige();
    try{undoTradeGespeichert();}catch(e){}
    return true;
  }catch(e){alert('The trade could not be saved: '+(e&&e.message||e));return false;}
}

// ── Formate ───────────────────────────────────────────────────────────
const TJ_MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const TJ_WT=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const TJ_WT2=['Mo','Tu','We','Th','Fr','Sa','Su'];   // Handy-Kopf (Spalten 23-40 px)
function tjPad(n){return String(n).padStart(2,'0');}
function tjHeute(){const d=new Date();return`${d.getFullYear()}-${tjPad(d.getMonth()+1)}-${tjPad(d.getDate())}`;}
// Monat mit Jahr zweistellig (Datumsregel docs/design-system.md).
function tjMonTitel(y,m){return`${TJ_MON[m-1]} '${String(y).slice(2)}`;}
function tjNum(v){if(v===''||v==null)return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null;}
function tjGeld(n){
  if(n==null||!isFinite(n))return'–';
  const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  return(n>0?'+':n<0?'−':'')+s;
}
// Kompakt fuer schmale Zellen (Handy, Wochenende): +1.3k / −310. Die volle
// Zahl steht in der Tabelle und im Detail-Fenster.
function tjKurz(n){
  if(n==null||!isFinite(n))return'–';
  const a=Math.abs(n),v=a>=1000?(a/1000).toFixed(a>=10000?0:1)+'k':String(Math.round(a));
  return(n>0?'+':n<0?'−':'')+v;
}
function tjKlasse(t){return t.pnl>0?'win':t.pnl<0?'loss':'be';}
function tjErgebnis(t){return t.pnl>0?'Win':t.pnl<0?'Loss':'Break-even';}
function tjFarbe(n){return n>0?'var(--bias-bull)':n<0?'var(--bias-bear)':'var(--bias-neu)';}
function tjSeite(dir){return dir==='short'?'Short':'Long';}
function tjSeiteHtml(dir){return`<span class="tj-side ${dir==='short'?'short':'long'}">${tjSeite(dir)}</span>`;}
// Preis-Genauigkeit nach Groessenordnung: FX 5, JPY/Silber 3, Indizes/Gold 2.
function tjDez(v){const a=Math.abs(v);return a>=1000?2:a>=20?3:5;}
function tjPreis(v){return v==null||!isFinite(v)?'–':(+v).toFixed(tjDez(v));}
// R-Vielfaches nur aus echten Eingaben (Entry, Stop, Exit) - sonst null.
function tjR(t){
  const e=tjNum(t.entry),s=tjNum(t.sl),x=tjNum(t.exit);
  if(e==null||s==null||x==null||e===s)return null;
  const risiko=t.dir==='short'?s-e:e-s;
  if(!(risiko>0))return null;
  return(t.dir==='short'?e-x:x-e)/risiko;
}
// Geplantes Chance-Risiko aus Entry/Stop/Ziel.
function tjRRPlan(t){
  const e=tjNum(t.entry),s=tjNum(t.sl),p=tjNum(t.tp);
  if(e==null||s==null||p==null)return null;
  const ri=t.dir==='short'?s-e:e-s,re=t.dir==='short'?e-p:p-e;
  return ri>0&&re>0?re/ri:null;
}
function tjRText(r){return r==null?'–':`${r>0?'+':r<0?'−':''}${Math.abs(r).toFixed(2)}R`;}

// ── Kennzahlen ───────────────────────────────────────────────────────
function tjChrono(list){
  const k=t=>String(tjTagVon(t))+(t.cd?(t.ct||''):(t.t||''));
  return list.slice().sort((a,b)=>k(a).localeCompare(k(b))||String(a.up||'').localeCompare(String(b.up||'')));
}
function tjStats(list){
  const w=list.filter(t=>t.pnl>0),l=list.filter(t=>t.pnl<0);
  const gw=w.reduce((s,t)=>s+t.pnl,0),gl=-l.reduce((s,t)=>s+t.pnl,0);
  return{n:list.length,wins:w.length,losses:l.length,be:list.length-w.length-l.length,net:gw-gl,gw,gl,
    quote:w.length+l.length?w.length/(w.length+l.length):null,
    pf:gl>0?gw/gl:null,avgW:w.length?gw/w.length:null,avgL:l.length?gl/l.length:null};
}
// Serie ueber ALLE Trades in zeitlicher Reihenfolge. Break-even bricht sie
// nicht ab (kein Verlust), zaehlt aber auch nicht mit.
function tjStreak(){
  let cur=0,best=0;
  tjChrono(tjZu()).forEach(t=>{if(t.pnl>0){cur++;if(cur>best)best=cur;}else if(t.pnl<0)cur=0;});
  return{cur,best};
}

// ── Kurse zum Asset ──────────────────────────────────────────────────
// Freitext -> Feed-Reihe. Nur echte Reihen aus price_data.json; was nicht
// zuzuordnen ist, bekommt keinen Chart (Meldung statt Schaetzung).
const TJ_ALIAS={XAU:'GOLD',XAUUSD:'GOLD',GOLD:'GOLD',XAG:'SILVER',XAGUSD:'SILVER',SILVER:'SILVER',XCU:'COPPER',XCUUSD:'COPPER',COPPER:'COPPER',HG:'COPPER',XPT:'PLATINUM',XPTUSD:'PLATINUM',PLATINUM:'PLATINUM',PLAT:'PLATINUM',IRON:'IRONORE',IRONORE:'IRONORE',TIO:'IRONORE',FEF:'IRONORE',NIKKEI:'NIKKEI',JP225:'NIKKEI',JPN225:'NIKKEI',N225:'NIKKEI',RUSSELL:'RUSSELL',US2000:'RUSSELL',RUT:'RUSSELL',RTY:'RUSSELL',XNG:'NATGAS',XNGUSD:'NATGAS',NATGAS:'NATGAS',NG:'NATGAS',
  BTC:'BTC',BTCUSD:'BTC',BITCOIN:'BTC',SOL:'SOL',SOLUSD:'SOL',SOLANA:'SOL',NAS:'NAS',NAS100:'NAS',NASDAQ:'NAS',US100:'NAS',NDX:'NAS',
  NVDA:'NVDA',NVIDIA:'NVDA',AMD:'AMD',INTC:'INTC',INTEL:'INTC',AAPL:'AAPL',APPLE:'AAPL',GOOGL:'GOOGL',GOOG:'GOOGL',ALPHABET:'GOOGL',GOOGLE:'GOOGL',
  MSFT:'MSFT',MICROSOFT:'MSFT',AMZN:'AMZN',AMAZON:'AMZN',META:'META',FACEBOOK:'META',TSLA:'TSLA',TESLA:'TSLA',AVGO:'AVGO',BROADCOM:'AVGO',ORCL:'ORCL',ORACLE:'ORCL',PLTR:'PLTR',PALANTIR:'PLTR',CRWV:'CRWV',COREWEAVE:'CRWV',
  MU:'MU',MICRON:'MU',TSM:'TSM',TSMC:'TSM',JPM:'JPM',JPMORGAN:'JPM',BAC:'BAC',BOFA:'BAC',GS:'GS',GOLDMAN:'GS',MS:'MS',MORGANSTANLEY:'MS',
  SPCX:'SPCX',SPACEX:'SPCX',RKLB:'RKLB',ROCKETLAB:'RKLB',ASTS:'ASTS',LUNR:'LUNR',PL:'PL',PLANETLABS:'PL',
  SP500:'SP500',US500:'SP500',SPX:'SP500',SPX500:'SP500','S&P500':'SP500',
  DAX:'DAX',GER40:'DAX',DE40:'DAX',GER30:'DAX',DAX40:'DAX',OIL:'OIL',USOIL:'OIL',WTI:'OIL',XTIUSD:'OIL'};
// USD/xxx aus der xxx-Reihe: Kehrwert, Hoch und Tief tauschen die Rolle
// (Kerzen-Regel 4, docs/design-system.md).
function tjKehr(e){
  if(!e||!e[1])return null;
  const c=1/e[1],o=Number(e[2]),h=Number(e[3]),l=Number(e[4]);
  if(isFinite(o)&&isFinite(h)&&isFinite(l)&&o&&h&&l)return[e[0],c,1/o,1/l,1/h];
  return[e[0],c];
}
function tjReihe(asset){
  const roh=String(asset||'').toUpperCase().replace(/\s+/g,'');
  if(!roh)return null;
  const ali=TJ_ALIAS[roh.replace('/','')];
  // Anzeige-Reihe (mit alten Kerzen aus price_ohlc.json, sobald geladen)
  const ps=id=>{kerzenArchivBei(id,null);return priceSeriesAnzeige(id);};
  if(ali){const s=ps(ali);return s?{s,id:ali}:null;}
  const m=/^([A-Z]{3})\/?([A-Z]{3})$/.exec(roh);
  if(m&&FX.includes(m[1])&&FX.includes(m[2])&&m[1]!==m[2]){
    const b=m[1],q=m[2];
    if(q==='USD'){const s=ps(b);return s?{s,id:b}:null;}
    if(b==='USD'){const s=ps(q);return s?{s:s.map(tjKehr).filter(Boolean),id:q}:null;}
    const s=pairPriceSeries(b,q);return s?{s,id:b}:null;
  }
  const s=ps(roh);return s?{s,id:roh}:null;
}
let _tjLaedt=false;
function tjPreiseLaden(){if(_tjLaedt)return;_tjLaedt=true;try{autoFetchPriceData();}catch(e){}}

// ── Seite ─────────────────────────────────────────────────────────────
// ⓘ an jeder Karte mit Titel (Dauerregel 2026-09-26) - kurze Punkte, kein Fliesstext.
const TJ_ERKL={
  offen:['Trades you are in right now. Tap one to close it.','Now = latest price of the daily series. The feed updates every hour.',
    'R = move since entry ÷ distance from entry to stop. Needs a stop loss.','No money value: that needs the value per point of your contract.'],
  equity:['Closed trades of this month, added up day by day.','Blue above zero, red below.','Max drawdown = biggest drop from an earlier high in this month.'],
  kalender:['Each closed trade sits on the day it was closed.','Day total in bias colour, one row per trade.','Week = total, number of trades and win rate of that row.','Tap a day to add a trade closed on that day.'],
  tabelle:['All closed trades of this month, newest first.','R = result in units of the first risk. Needs entry, stop and exit.'],
};
function tjTitel(text,erkl){return`<div class="tj-kt">${text}${abInfoBtn(String(text).replace(/<[^>]+>/g,''),erkl)}</div>`;}
function tjMonatSetzen(delta){
  const[y,m]=(tjMonat||tjHeute().slice(0,7)).split('-').map(Number);
  const d=new Date(y,m-1+delta,1);
  tjMonat=`${d.getFullYear()}-${tjPad(d.getMonth()+1)}`;
  renderJournal();
}
function tjMonatHeute(){tjMonat=tjHeute().slice(0,7);renderJournal();}

function tjGaugeSvg(st){
  const r=46,cx=60,cy=56,L=Math.PI*r,bogen=`M ${cx-r} ${cy} A ${r} ${r} 0 0 1 ${cx+r} ${cy}`;
  const q=st.quote;
  const grund=q==null?'rgba(var(--t3-rgb),.2)':st.losses?'var(--bias-bear)':'rgba(var(--t3-rgb),.2)';
  return`<svg class="tj-gauge" width="120" height="64" viewBox="0 0 120 64" aria-hidden="true">
    <path d="${bogen}" fill="none" stroke="${grund}" stroke-width="10" stroke-linecap="round"/>
    ${q?`<path d="${bogen}" fill="none" stroke="var(--bias-bull)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(q*L).toFixed(1)} ${(L+20).toFixed(1)}"/>`:''}
    <text x="60" y="54" text-anchor="middle" class="tj-gauge-t">${q==null?'–':Math.round(q*100)+'%'}</text>
  </svg>`;
}
function tjSplit(a,b){
  const s=(a||0)+(b||0);
  if(!(s>0))return'<div class="tj-split leer"></div>';
  return`<div class="tj-split"><span class="w" style="width:${(a/s*100).toFixed(1)}%"></span><span class="l" style="width:${(b/s*100).toFixed(1)}%"></span></div>`;
}
function tjKachel(lbl,inhalt,sub,cls){
  return`<div class="tj-kachel${cls?' '+cls:''}"><div class="tj-kl">${lbl}</div><div class="tj-ki">${inhalt}</div>${sub?`<div class="tj-ksub">${sub}</div>`:''}</div>`;
}
function tjKachelnHtml(st,sk,y,m){
  const b=v=>`<b style="color:var(--bias-bull)">${v}</b>`,r=v=>`<b style="color:var(--bias-bear)">${v}</b>`;
  const net=tjKachel('Net P/L',`<div class="tj-kv tj-kv-xl" style="color:${tjFarbe(st.net)}">${st.n?tjGeld(st.net):'–'}</div>`,
    `<b>${st.n}</b> trade${st.n===1?'':'s'} · <i>${tjMonTitel(y,m)}</i>`,'net');
  const quote=tjKachel('Win rate',tjGaugeSvg(st),
    st.n?`${b(st.wins)} W · ${r(st.losses)} L${st.be?` · <b>${st.be}</b> BE`:''}`:'<i>No trades yet</i>','quote');
  const pfWert=st.pf!=null?st.pf.toFixed(2):st.gw>0?'No losses':'–';
  const pf=tjKachel('Profit factor',`<div class="tj-kv" style="color:${st.pf==null?(st.gw>0?'var(--bias-bull)':'var(--t3)'):st.pf>=1?'var(--bias-bull)':'var(--bias-bear)'}">${pfWert}</div>${tjSplit(st.gw,st.gl)}`,
    st.n?`${b(tjGeld(st.gw))} won · ${r(tjGeld(-st.gl))} lost`:'<i>Won ÷ lost</i>');
  const ratio=st.avgW!=null&&st.avgL!=null?st.avgW/st.avgL:null;
  const avg=tjKachel('Avg win : loss',`<div class="tj-kv" style="color:${ratio==null?'var(--t3)':ratio>=1?'var(--bias-bull)':'var(--bias-bear)'}">${ratio==null?'–':ratio.toFixed(2)}</div>${tjSplit(st.avgW,st.avgL)}`,
    `${st.avgW!=null?b(tjGeld(st.avgW)):'<b>–</b>'} | ${st.avgL!=null?r(tjGeld(-st.avgL)):'<b>–</b>'}`);
  const streak=tjKachel('Win streak',`<div class="tj-flamme${sk.cur?' an':''}" title="${sk.cur?sk.cur+' winning trade'+(sk.cur===1?'':'s')+' in a row':'No winning streak right now'}">${icn('flame',30)}<b class="tj-kv">${sk.cur}</b></div>`,
    `Best <b>${sk.best}</b> · <i>all trades</i>`,'streak');
  return`<div class="tj-kacheln">${net}${quote}${pf}${avg}${streak}</div>`;
}

// Equity-Kurve: aufsummierter P/L je Handelstag des Monats. In echter
// Groesse gebaut (Breite vorher gemessen, Regel C), Y-Achse links.
function tjEquityHtml(list,y,m,W){
  const H=W<520?176:214,pl=56,pr=16,pt=12,pb=26,pw=W-pl-pr,ph=H-pt-pb;
  const tage=new Date(y,m,0).getDate();
  const proTag={};list.forEach(t=>{const d=tjTagVon(t);proTag[d]=(proTag[d]||0)+(t.pnl||0);});
  let kum=0;const pk=[{tag:0,v:0,d:null}];
  Object.keys(proTag).sort().forEach(ds=>{kum+=proTag[ds];pk.push({tag:+ds.slice(8),v:kum,d:ds,dv:proTag[ds]});});
  let lo=Math.min(0,...pk.map(p=>p.v)),hi=Math.max(0,...pk.map(p=>p.v));
  if(lo===hi){hi+=1;lo-=1;}
  const ticks=achsenTicks(lo,hi,4);lo=Math.min(lo,ticks[0]);hi=Math.max(hi,ticks[ticks.length-1]);
  const X=tag=>pl+(tag/tage)*pw,Y=v=>pt+(1-(v-lo)/(hi-lo))*ph,y0=Y(0);
  const id='tjEq'+(++_tjSvgSeq);
  let s=`<svg class="tj-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Equity curve">`;
  s+=`<defs><clipPath id="${id}o"><rect x="${pl}" y="${pt}" width="${pw}" height="${Math.max(0,y0-pt).toFixed(1)}"/></clipPath><clipPath id="${id}u"><rect x="${pl}" y="${y0.toFixed(1)}" width="${pw}" height="${Math.max(0,pt+ph-y0).toFixed(1)}"/></clipPath></defs>`;
  ticks.forEach(t=>{const yy=Y(t).toFixed(1);
    s+=`<line x1="${pl}" x2="${pl+pw}" y1="${yy}" y2="${yy}" class="${t===0?'tj-null':'tj-gitter'}"/><text x="${pl-8}" y="${(+yy+4).toFixed(1)}" text-anchor="end" class="y-lbl">${tjKurz(t).replace('+','')}</text>`;});
  const mm=tjPad(m);let letzte=-1e9;
  [1,8,15,22,tage].forEach(tg=>{const x=X(tg);if(x-letzte<70&&tg!==tage)return;if(tg===tage&&x-letzte<70)return;letzte=x;
    s+=`<text x="${x.toFixed(1)}" y="${H-7}" text-anchor="${tg===tage?'end':'middle'}" class="x-lbl">${escH(fmtDayShort(`${y}-${mm}-${tjPad(tg)}`))}</text>`;});
  const P=pk.map(p=>[X(p.tag),Y(p.v)]);
  const linie=P.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const flaeche=`${linie} L ${P[P.length-1][0].toFixed(1)} ${y0.toFixed(1)} L ${P[0][0].toFixed(1)} ${y0.toFixed(1)} Z`;
  s+=`<path d="${flaeche}" class="tj-fl-o" clip-path="url(#${id}o)"/><path d="${flaeche}" class="tj-fl-u" clip-path="url(#${id}u)"/>`;
  s+=`<path d="${linie}" class="tj-li-o" clip-path="url(#${id}o)"/><path d="${linie}" class="tj-li-u" clip-path="url(#${id}u)"/>`;
  const pts=[];
  pk.forEach((p,i)=>{if(!p.d)return;const[x,yy]=P[i];
    s+=`<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="3" class="${p.v>=0?'tj-pk-o':'tj-pk-u'}"/>`;
    pts.push({fx:x/W,fy:yy/H,t:p.d,col:p.v>=0?BC.bull:BC.bear,
      tip:`<b>${escH(fmtDayHdr(p.d))}</b><br>Day <b style="color:${tjFarbe(p.dv)}">${tjGeld(p.dv)}</b> · Total <b style="color:${tjFarbe(p.v)}">${tjGeld(p.v)}</b>`});});
  s+='</svg>';
  return chartHoverWrap(s,pts);
}
let _tjSvgSeq=0;
function tjEquityZeichnen(){
  const box=document.getElementById('tjEqBox');if(!box)return;
  const W=Math.max(200,box.clientWidth||0);
  const[y,m]=tjMonat.split('-').map(Number);
  const list=tjZu().filter(t=>String(tjTagVon(t)||'').slice(0,7)===tjMonat);
  if(!list.length){box.innerHTML='<div class="tj-eq-leer"><i>No trades in this month yet</i></div>';return;}
  box.innerHTML=tjEquityHtml(list,y,m,W);
  attachChartHovers(box);
}
function tjDrawdown(list){
  let kum=0,peak=0,dd=0;
  const proTag={};list.forEach(t=>{const d=tjTagVon(t);proTag[d]=(proTag[d]||0)+(t.pnl||0);});
  Object.keys(proTag).sort().forEach(ds=>{kum+=proTag[ds];if(kum>peak)peak=kum;if(kum-peak<dd)dd=kum-peak;});
  return dd;
}

function tjZeileHtml(t){
  return`<button class="tj-zl ${tjKlasse(t)}" onclick="event.stopPropagation();tjZeigen('${escJH(t.id)}')" title="${escH(tjName(t.a))} · ${tjSeite(t.dir)} · ${tjGeld(t.pnl)}"><span class="tj-za">${escH(tjName(t.a))}</span>${tjSeiteHtml(t.dir)}<b class="tj-zp">${tjGeld(t.pnl)}</b></button>`;
}
function tjKalenderHtml(y,m,proTag){
  const erster=new Date(y,m-1,1),tage=new Date(y,m,0).getDate(),vorlauf=(erster.getDay()+6)%7,heute=tjHeute();
  const felder=[];for(let i=0;i<vorlauf;i++)felder.push(null);
  for(let d=1;d<=tage;d++)felder.push(`${y}-${tjPad(m)}-${tjPad(d)}`);
  while(felder.length%7)felder.push(null);
  let html=`<div class="tj-kal"><div class="tj-kal-kopf">${TJ_WT.map((w,i)=>`<div class="${i>4?'we':''}"><span class="lang">${w}</span><span class="kurz">${TJ_WT2[i]}</span></div>`).join('')}<div class="wo">Week</div></div>`;
  for(let w=0;w<felder.length/7;w++){
    const woche=felder.slice(w*7,w*7+7);let wl=[];
    html+='<div class="tj-kal-reihe">';
    woche.forEach((ds,i)=>{
      if(!ds){html+=`<div class="tj-tag tj-leer${i>4?' we':''}"></div>`;return;}
      const l=proTag[ds]||[];wl=wl.concat(l);
      const summe=l.reduce((s,t)=>s+(t.pnl||0),0),n=l.length;
      const ton=!n?'':summe>0?' plus':summe<0?' minus':' null';
      const kopf=`<div class="tj-tk"><span class="tj-tn">${+ds.slice(8)}</span>${n&&i<5?`<span class="tj-tc">${n} trade${n>1?'s':''}</span>`:''}</div>`;
      const summeHtml=n?`<b class="tj-ts" style="color:${tjFarbe(summe)}">${tjGeld(summe)}</b><b class="tj-tsk" style="color:${tjFarbe(summe)}">${tjKurz(summe)}</b>`:'';
      html+=`<div class="tj-tag${i>4?' we':''}${ton}${ds===heute?' heute':''}" role="button" tabindex="0" onclick="tjTagKlick('${ds}')" title="${escH(fmtDayHdr(ds))}${n?` · ${n} trade${n>1?'s':''}`:' · add a trade'}">${kopf}${summeHtml}${n&&i<5?`<div class="tj-zeilen">${l.map(tjZeileHtml).join('')}</div>`:''}</div>`;
    });
    const st=tjStats(wl),ton=!st.n?'':st.net>0?' plus':st.net<0?' minus':' null';
    html+=`<div class="tj-woche${ton}"><div class="tj-wl">Week ${w+1}</div>${st.n?`<b class="tj-wp" style="color:${tjFarbe(st.net)}">${tjGeld(st.net)}</b><b class="tj-wpk" style="color:${tjFarbe(st.net)}">${tjKurz(st.net)}</b><div class="tj-wn">${st.n} trade${st.n>1?'s':''}</div>${st.quote!=null?`<div class="tj-wq">Win <b>${Math.round(st.quote*100)}%</b></div>`:''}`:'<div class="tj-wn">–</div>'}</div>`;
    html+='</div>';
  }
  return html+'</div>';
}

function renderJournal(){
  const el=document.getElementById('journalBody');if(!el)return;
  if(!tjMonat)tjMonat=tjHeute().slice(0,7);
  const[y,m]=tjMonat.split('-').map(Number);
  const imMonat=tjChrono(tjZu().filter(t=>String(tjTagVon(t)||'').slice(0,7)===tjMonat));
  const proTag={};imMonat.forEach(t=>{const d=tjTagVon(t);(proTag[d]=proTag[d]||[]).push(t);});
  const st=tjStats(imMonat),sk=tjStreak(),dd=tjDrawdown(imMonat);

  const leiste=`<div class="tj-leiste">
    <div class="tj-nav">
      <button class="btn tj-navb" onclick="tjMonatSetzen(-1)" title="Previous month" aria-label="Previous month">${icn('chevronLeft',16)}</button>
      <div class="tj-monat">${tjMonTitel(y,m)}</div>
      <button class="btn tj-navb" onclick="tjMonatSetzen(1)" title="Next month" aria-label="Next month">${icn('chevronRight',16)}</button>
      <button class="btn tj-heute" onclick="tjMonatHeute()" title="Back to the current month">Today</button>
    </div>
    ${tjCloudHtml()}
  </div>`;
  const eq=`<div class="tj-card tj-eq">
    <div class="tj-kh">${tjTitel('Equity curve',TJ_ERKL.equity)}<div class="tj-kh-r">
      <span>Net <b style="color:${tjFarbe(st.net)}">${st.n?tjGeld(st.net):'–'}</b></span>
      <span>Max drawdown <b style="color:${dd<0?'var(--bias-bear)':'var(--t2)'}">${st.n?tjGeld(dd):'–'}</b></span></div></div>
    <div id="tjEqBox" class="tj-eq-box"></div>
  </div>`;
  const kal=`<div class="tj-card">
    <div class="tj-kh">${tjTitel('Calendar',TJ_ERKL.kalender)}<div class="tj-kh-r"><i>Tap a day to add a trade · tap a trade for all details</i></div></div>
    ${tjKalenderHtml(y,m,proTag)}
  </div>`;
  const neueste=imMonat.slice().reverse();
  const liste=`<div class="tj-card">
    <div class="tj-kh">${tjTitel(`Trades · ${tjMonTitel(y,m)}`,TJ_ERKL.tabelle)}</div>
    ${neueste.length?`<div class="tj-tab-wrap"><table class="tj-tab"><thead><tr><th class="c-d">Date</th><th>Asset</th><th class="c-s">Side</th><th class="c-set">Setup</th><th class="r c-r">R</th><th class="r c-p">P/L</th></tr></thead><tbody>
      ${neueste.map(t=>`<tr class="${tjKlasse(t)}" onclick="tjZeigen('${escJH(t.id)}')" title="Show all details"><td class="c-d">${escH(fmtDayShort(tjTagVon(t)))}${(t.cd?t.ct:t.t)?` <i>${escH(t.cd?t.ct:t.t)}</i>`:''}</td><td class="c-a"><b>${escH(tjName(t.a))}</b><span class="c-a-s">${tjSeiteHtml(t.dir)}</span></td><td class="c-s">${tjSeiteHtml(t.dir)}</td><td class="c-set">${t.setup?escH(t.setup):'<i>–</i>'}</td><td class="r c-r">${(()=>{const r=tjR(t);return r==null?'–':`<span style="color:${tjFarbe(r)}">${tjRText(r)}</span>`;})()}</td><td class="r c-p"><b style="color:${tjFarbe(t.pnl)}">${tjGeld(t.pnl)}</b></td></tr>`).join('')}
    </tbody></table></div>`:`<div class="tj-leertext"><i>No trades in this month yet</i><button class="btn g" onclick="tjNeu()">＋ Add trade</button></div>`}
  </div>`;
  el.innerHTML=tjOffenHtml()+leiste+tjKachelnHtml(st,sk,y,m)+eq+kal+liste;
  tjEquityZeichnen();
  tjOffeneChartsAuffrischen();
}

// Tipp auf einen Tag: am PC (Wochentag) neuer Trade - die Trades haben ihre
// eigenen Zeilen. Kompakte Zellen (Handy, Wochenende) zeigen keine Zeilen,
// dort oeffnet ein Tag mit Trades das Tages-Fenster.
function tjTagKlick(ds){
  const l=tjZu().filter(t=>tjTagVon(t)===ds);
  const wt=(new Date(ds+'T00:00:00').getDay()+6)%7;
  const kompakt=wt>4||(window.matchMedia&&window.matchMedia('(max-width:760px)').matches);
  if(l.length&&kompakt)tjTagFenster(ds);else tjNeu(ds);
}
function tjTagFenster(ds){
  _tjTag=ds;
  const l=tjChrono(tjZu().filter(t=>tjTagVon(t)===ds)),st=tjStats(l);
  document.getElementById('tjdTitle').textContent=fmtDayHdr(ds);
  document.getElementById('tjdBody').innerHTML=`<div class="tjd-sum"><span><b>${st.n}</b> trade${st.n===1?'':'s'}</span><b style="color:${tjFarbe(st.net)}">${tjGeld(st.net)}</b></div>
    <div class="tjd-liste">${l.map(t=>`<button class="tjd-z ${tjKlasse(t)}" onclick="tjTagZuTrade('${escJH(t.id)}')"><span class="tjd-a"><b>${escH(tjName(t.a))}</b>${tjSeiteHtml(t.dir)}${(t.cd?t.ct:t.t)?`<i>${escH(t.cd?t.ct:t.t)}</i>`:''}</span><b style="color:${tjFarbe(t.pnl)}">${tjGeld(t.pnl)}</b></button>`).join('')}</div>`;
  openM('mTradeDay');
}
function tjTagZuTrade(id){closeM('mTradeDay');tjZeigen(id);}
function tjTagNeu(){const ds=_tjTag;closeM('mTradeDay');tjNeu(ds);}

// ── Kurs-Chart mit Positions-Werkzeug ─────────────────────────────────
// Ein Baustein fuer Editor (ziehbar) und Detail-Fenster (nur Anzeige).
// Tageskerzen nach den Kerzen-Regeln (tagesKerzen: kein Wochenende ausser
// Krypto, Koerper close-to-close, Docht nur aus echtem Hoch/Tief), Achse
// rechts (Preis-Chart), Breite vor dem Bauen gemessen.
const TJ_CH={};
const TJ_FELD={entry:'tjEntry',sl:'tjSl',tp:'tjTp',exit:'tjExit'};
function tjEbenen(boxId){
  const st=TJ_CH[boxId];if(!st)return{};
  if(!st.edit)return st.lv||{};
  const o={};Object.keys(TJ_FELD).forEach(k=>{const e=document.getElementById(TJ_FELD[k]);o[k]=e?tjNum(e.value):null;});
  return o;
}
function tjChartBauen(boxId,opt){
  const box=document.getElementById(boxId);if(!box||!box.clientWidth)return;
  // Im Editor so hoch wie die Feldspalte daneben (sonst bleibt unter dem Chart Leerraum).
  const W=Math.max(200,box.clientWidth),H=W<520?260:opt.edit?430:320;
  const r=tjReihe(opt.asset);
  const leer=(titel,sub)=>{TJ_CH[boxId]=null;box.innerHTML=`<div class="tj-ch-leer" style="height:${H}px"><b>${titel}</b><i>${sub}</i></div>`;};
  if(!r){
    if(!PRICE_DATA_FEED){box.innerHTML=`<div class="tj-ch-leer" style="height:${H}px">${ladeLogoHtml('Loading prices')}</div>`;tjPreiseLaden();return;}
    if(!String(opt.asset||'').trim())return leer('Pick an asset','The daily chart appears here');
    return leer(`No price data for ${escH(opt.asset)}`,opt.edit?'Enter entry, stop and target in the fields':'Levels are shown in the bar above');
  }
  const k=tagesKerzen(r.s,r.id);
  if(k.length<5)return leer(`No price data for ${escH(opt.asset)}`,'Not enough daily candles in the feed');
  const pl=6,pr=66,pt=10,pb=24,pw=W-pl-pr,ph=H-pt-pb;
  const n=Math.max(20,Math.min(110,Math.floor(pw/7)));
  const datum=opt.datum&&/^\d{4}-\d{2}-\d{2}$/.test(opt.datum)?opt.datum:k[k.length-1].d;
  let iDat=-1;k.forEach((c,i)=>{if(c.d<=datum)iDat=i;});
  if(iDat<0)iDat=0;
  // Bis zum letzten Kurs (Nutzer 2026-12-02, GBP/CAD mit Eroeffnung 01.11.: der Chart endete 5 Tage
  // danach im Anstieg, TradingView zeigte bis heute den Abstieg - "genau verkehrt herum"). Der Trade-Tag
  // bleibt markiert und mit mindestens 10 Kerzen Vorlauf sichtbar; nur wenn beides nicht in die Breite
  // passt, endet der Ausschnitt frueher.
  const iStart=Math.max(0,Math.min(iDat-10,k.length-n)),iEnde=Math.min(k.length-1,iStart+n-1);
  // Rechts Platz fuer kuenftige Tage (wie TradingView): sonst klebte das
  // Werkzeug eines heute eroeffneten Trades als eine Kerze am rechten Rand.
  const kk=k.slice(iStart,iEnde+1),zukunft=opt.edit?14:6,nSlots=kk.length+zukunft,slot=pw/nSlots;
  // ATR14 aus echten Hoch/Tief bis zum Trade-Tag - nur fuer die erste Lage des Werkzeugs.
  const atrK=k.slice(Math.max(0,iDat-13),iDat+1).filter(c=>c.ohlc);
  const atr=atrK.length>=5?atrK.reduce((s,c)=>s+(c.h-c.l),0)/atrK.length:null;
  const krypto=kk.some(c=>{const w=new Date(c.d+'T00:00:00Z').getUTCDay();return w===0||w===6;});
  const st={edit:!!opt.edit,lv:opt.lv||{},dir:opt.dir,pl,pr,pt,pb,pw,ph,W,H,kk,atr,datum,asset:opt.asset,n:nSlots,slot,krypto};
  TJ_CH[boxId]=st;
  tjSkala(boxId);
  let svg=`<svg class="tj-svg tj-ch-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily chart ${escH(opt.asset)}">`;
  svg+=`<g id="${boxId}-achse">${tjAchseSvg(boxId)}</g>`;
  const step=Math.max(1,Math.ceil(78/slot));
  for(let i=kk.length-1;i>=0;i-=step){const x=pl+(i+.5)*slot;if(x<pl+30)break;
    svg+=`<text x="${x.toFixed(1)}" y="${H-7}" text-anchor="middle" class="x-lbl">${escH(fmtDayShort(kk[i].d))}</text>`;}
  // Trade-Tag am Wochenende/Feiertag (01.11.2026 = Sonntag): Linie an der letzten Kerze davor - vorher fehlte sie ganz
  const iD=kk.findIndex(c=>c.d===k[iDat].d);
  if(iD>=0){const x=pl+(iD+.5)*slot;svg+=`<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${pt}" y2="${pt+ph}" class="tj-tagmarke"/>`;}
  svg+=`<g id="${boxId}-kerzen">${tjKerzenSvg(boxId)}</g><g id="${boxId}-tool"></g></svg>`;
  const pts=kk.map((c,i)=>({fx:(pl+(i+.5)*slot)/W,fy:st.y(c.c)/H,t:c.d,col:'var(--t2)',
    tip:`<b>${escH(fmtDayHdr(c.d))}</b><br>Close <b>${tjPreis(c.c)}</b>${c.ohlc?` · H ${tjPreis(c.h)} · L ${tjPreis(c.l)}`:''}`}));
  box.innerHTML=`<div class="tj-ch${st.edit?' edit':''}" data-ende="${escH(kk[kk.length-1].d)}" data-tag="${iD>=0?escH(kk[iD].d):''}" style="height:${H}px">${chartHoverWrap(svg,pts)}<div class="tj-ch-hd" id="${boxId}-hd"></div></div>`;
  attachChartHovers(box);
  if(st.edit){
    const flaeche=box.querySelector('.tj-ch');
    flaeche.addEventListener('click',ev=>{if(ev.target.closest('.tj-hd,.tj-wd,.tj-wbox'))return;tjPlatzieren(boxId,ev);});
  }
  tjToolZeichnen(boxId);
}
// Skala aus Kerzen + Ebenen; wird nach dem Ziehen neu gesetzt, damit eine
// gezogene Linie nie aus dem Bild laeuft.
function tjSkala(boxId){
  const st=TJ_CH[boxId];if(!st)return;
  let hi=Math.max(...st.kk.map(c=>c.h)),lo=Math.min(...st.kk.map(c=>c.l));
  const lv=tjEbenen(boxId);Object.values(lv).forEach(v=>{if(v!=null&&isFinite(v)){hi=Math.max(hi,v);lo=Math.min(lo,v);}});
  const pad=(hi-lo)*0.07||Math.abs(hi)*0.01||1;hi+=pad;lo-=pad;
  st.lo=lo;st.hi=hi;st.dez=tjDez((hi+lo)/2);
  st.y=v=>st.pt+(1-(v-st.lo)/(st.hi-st.lo))*st.ph;
  st.v=yy=>st.lo+(1-(yy-st.pt)/st.ph)*(st.hi-st.lo);
}
function tjAchseSvg(boxId){
  const st=TJ_CH[boxId];let s='';
  achsenTicks(st.lo,st.hi,5).forEach(t=>{const yy=st.y(t);if(yy<st.pt-1||yy>st.pt+st.ph+1)return;
    s+=`<line x1="${st.pl}" x2="${st.pl+st.pw}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="tj-gitter"/><text x="${st.pl+st.pw+6}" y="${(yy+4).toFixed(1)}" class="y-lbl">${(+t).toFixed(Math.max(0,tjDez(t)-1))}</text>`;});
  return s;
}
function tjKerzenSvg(boxId){
  const st=TJ_CH[boxId],slot=st.slot,bw=Math.max(1,Math.min(9,slot*0.62));
  return st.kk.map((c,i)=>{
    const x=st.pl+(i+.5)*slot,auf=c.c>=c.o,col=auf?'var(--cndl-up)':'var(--cndl-dn)';
    const y1=st.y(Math.max(c.o,c.c)),y2=st.y(Math.min(c.o,c.c));
    return(c.ohlc?`<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${st.y(c.h).toFixed(1)}" y2="${st.y(c.l).toFixed(1)}" stroke="${col}" stroke-width="1"/>`:'')+
      `<rect x="${(x-bw/2).toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1,y2-y1).toFixed(1)}" fill="${col}"/>`;
  }).join('');
}
function tjNeuSkalieren(boxId){
  const st=TJ_CH[boxId];if(!st)return;
  tjSkala(boxId);
  const a=document.getElementById(boxId+'-achse'),k=document.getElementById(boxId+'-kerzen');
  if(a)a.innerHTML=tjAchseSvg(boxId);if(k)k.innerHTML=tjKerzenSvg(boxId);
  tjToolZeichnen(boxId);
}
// ── Zeitspanne des Werkzeugs (Nutzer 2026-10-25: "von dem Werkzeug im Chart
// auch die Breite verstellen ... nicht die gesamte Breite ... richtig an die
// Stelle machen"). Anfang/Ende als DATUM (w0/w1, mit dem Trade gespeichert und
// synchronisiert), nicht als Pixel: Fensterbreite und Zeitraum aendern sich.
// Ohne Angabe: ab dem Trade-Tag, TJ_BREITE Kerzen breit.
const TJ_BREITE=12;
function tjTagPlus(d,n,krypto){
  let t=Date.parse(d+'T00:00:00Z'),k=0;
  while(k<n){t+=86400000;const w=new Date(t).getUTCDay();if(krypto||(w!==0&&w!==6))k++;}
  return new Date(t).toISOString().slice(0,10);
}
function tjIdxDatum(st,i){const L=st.kk.length;return i<L?st.kk[Math.max(0,i)].d:tjTagPlus(st.kk[L-1].d,i-(L-1),st.krypto);}
function tjDatumIdx(st,d){
  if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(d))return null;
  const L=st.kk.length;if(d<=st.kk[0].d)return 0;
  if(d<=st.kk[L-1].d){let x=0;st.kk.forEach((c,i)=>{if(c.d<=d)x=i;});return x;}
  let i=L-1;while(i<st.n-1&&tjIdxDatum(st,i)<d)i++;return i;
}
function tjSpanne(boxId){
  const st=TJ_CH[boxId];
  const w0=st.edit?(document.getElementById('tjW0')||{}).value:st.lv.w0,w1=st.edit?(document.getElementById('tjW1')||{}).value:st.lv.w1;
  let i0=tjDatumIdx(st,w0),i1=tjDatumIdx(st,w1);
  if(i0==null){i0=tjDatumIdx(st,st.datum);if(i0==null)i0=st.kk.length-1;}
  if(i1==null||i1<i0)i1=i0+TJ_BREITE-1;
  i0=Math.max(0,Math.min(st.n-1,i0));i1=Math.max(i0,Math.min(st.n-1,i1));
  return{i0,i1,x1:st.pl+i0*st.slot,x2:st.pl+(i1+1)*st.slot};
}
function tjSpanneSetzen(boxId,i0,i1){
  const st=TJ_CH[boxId],a=document.getElementById('tjW0'),b=document.getElementById('tjW1');
  if(a)a.value=tjIdxDatum(st,i0);if(b)b.value=tjIdxDatum(st,i1);
}
function tjToolZeichnen(boxId){
  const st=TJ_CH[boxId];if(!st)return;
  const g=document.getElementById(boxId+'-tool'),hd=document.getElementById(boxId+'-hd');if(!g||!hd)return;
  const lv=tjEbenen(boxId),dir=st.edit?(document.getElementById('tjDir')||{}).value:st.dir;
  const sp=tjSpanne(boxId),x1=sp.x1,w=sp.x2-sp.x1,yv=v=>Math.max(st.pt,Math.min(st.pt+st.ph,st.y(v)));
  const ok=v=>v!=null&&isFinite(v);
  let s='';
  const zone=(a,b,cls)=>{const ya=yv(a),yb=yv(b);return`<rect x="${x1}" y="${Math.min(ya,yb).toFixed(1)}" width="${w}" height="${Math.abs(ya-yb).toFixed(1)}" class="${cls}"/>`;};
  if(ok(lv.entry)&&ok(lv.tp))s+=zone(lv.entry,lv.tp,'tj-z-tp');
  if(ok(lv.entry)&&ok(lv.sl))s+=zone(lv.entry,lv.sl,'tj-z-sl');
  ['sl','tp','entry','exit'].forEach(k=>{if(ok(lv[k])){const yy=yv(lv[k]).toFixed(1);s+=`<line x1="${x1}" x2="${x1+w}" y1="${yy}" y2="${yy}" class="tj-l-${k}"/>`;}});
  g.innerHTML=s;
  const t={entry:lv.entry,sl:lv.sl,exit:lv.exit,dir};
  const label={entry:'Entry',sl:'SL',tp:'TP',exit:'Exit'};
  const zusatz=k=>{
    if(k==='tp'){const r=tjRRPlan({entry:lv.entry,sl:lv.sl,tp:lv.tp,dir});return r!=null?` · ${r.toFixed(2)}R`:'';}
    if(k==='exit'){const r=tjR(t);return r!=null?` · ${tjRText(r)}`:'';}
    return'';
  };
  const da=Object.keys(TJ_FELD).filter(k=>ok(lv[k]));
  hd.querySelectorAll('.tj-hd').forEach(e=>{if(!da.includes(e.dataset.k))e.remove();});
  // Beschriftungen nicht uebereinander: von oben nach unten mindestens 22 px Abstand.
  const lage=da.map(k=>({k,y:yv(lv[k])})).sort((a,b)=>a.y-b.y);
  for(let i=1;i<lage.length;i++)if(lage[i].y-lage[i-1].y<22)lage[i].y=lage[i-1].y+22;
  lage.forEach(({k,y})=>{
    let e=hd.querySelector(`.tj-hd[data-k="${k}"]`);
    const zieh=st.edit&&k!=='exit';
    if(!e){
      e=document.createElement('div');e.className=`tj-hd k-${k}${zieh?' zieh':''}`;e.dataset.k=k;
      if(zieh){e.setAttribute('role','slider');e.setAttribute('aria-label',`Drag ${label[k]}`);e.tabIndex=0;
        e.addEventListener('pointerdown',ev=>tjZiehStart(ev,boxId,k));}
      hd.appendChild(e);
    }
    e.style.top=Math.min(y,st.pt+st.ph+10).toFixed(1)+'px';
    // Schmaler Chart (Handy): ohne R-Zusatz - der steht in der Zeile darunter.
    e.innerHTML=`${zieh?'<span class="tj-hd-griff"></span>':''}${label[k]} <b>${tjPreis(lv[k])}</b>${st.W<520?'':zusatz(k)}`;
    // Etikett AUSSERHALB des Kastens (rechts, sonst links): ueber dem Kasten
    // verdeckte es Kanten und Mitte - gemessen 2026-10-25, Ziehen an der
    // rechten Kante und in der Mitte landete beim Etikett.
    // Rechts darf es bis in die Achsenspalte reichen.
    const bw=e.offsetWidth||130,rechts=x1+w+12;
    e.style.left=(rechts+bw<=st.W-2?rechts:x1-12-bw>=2?x1-12-bw:x1+12).toFixed(1)+'px';
  });
  // Kasten verschieben (Mitte) und Breite ziehen (Kanten) - nur im Editor,
  // nur wenn ein Entry da ist. Die Etiketten liegen darueber (Hoehe ziehen).
  const griffe=[['wbox','m'],['wd tj-wd-l','l'],['wd tj-wd-r','r']];
  if(st.edit&&ok(lv.entry)){
    const ys=['entry','sl','tp'].filter(k=>ok(lv[k])).map(k=>yv(lv[k]));
    let oben=Math.min(...ys),unten=Math.max(...ys);if(unten-oben<24){oben-=12;unten+=12;}
    // Reihenfolge im Stapel: Flaeche unten, Kanten darueber, Etiketten oben.
    const neu=[];
    griffe.forEach(([kl,art])=>{
      let e=hd.querySelector(`.tj-${kl.replace(' ','.')}`);
      if(!e){
        e=document.createElement('div');e.className=`tj-${kl}`;e.dataset.art=art;
        e.setAttribute('role','slider');e.tabIndex=-1;
        e.setAttribute('aria-label',art==='m'?'Move the position in time':art==='l'?'Drag the start of the position':'Drag the end of the position');
        e.title=art==='m'?'Drag to move in time':'Drag to change the width';
        e.addEventListener('pointerdown',ev=>tjBreiteStart(ev,boxId,art));
        neu.push(e);
      }
      const x=art==='m'?x1:art==='l'?x1:x1+w;
      e.style.top=oben.toFixed(1)+'px';e.style.height=Math.max(24,unten-oben).toFixed(1)+'px';
      if(art==='m'){e.style.left=x1.toFixed(1)+'px';e.style.width=Math.max(1,w).toFixed(1)+'px';}
      else e.style.left=x.toFixed(1)+'px';
    });
    neu.reverse().forEach(e=>hd.insertBefore(e,hd.firstChild));
  }else hd.querySelectorAll('.tj-wbox,.tj-wd').forEach(e=>e.remove());
  if(st.edit)tjRRZeigen();
}
// Maus -> Chart-Pixel. ⚠ Seiten-Zoom (PC, --pg-zoom, auch im Fenster): clientX/Y und
// getBoundingClientRect sind Bildschirm-Pixel, st.pl/st.slot/st.pt Chart-Pixel (W =
// clientWidth). Ohne Teilen durch k landete ein Tipp bei 1920 px (Zoom 1,205) 68 px, bei
// 2560 px (1,616) 294 px rechts der Maus (VERSION-CHECK-751, check/zoomhover.js).
function tjMass(svg,st){const r=svg.getBoundingClientRect();return{l:r.left,o:r.top,k:(r.width&&st.W)?r.width/st.W:1};}
// Waagerecht ziehen: Kante = Anfang/Ende auf eine Kerze einrasten, Mitte =
// ganzen Kasten verschieben (Breite bleibt). Mindestens eine Kerze breit.
function tjBreiteStart(ev,boxId,art){
  const st=TJ_CH[boxId];if(!st)return;
  ev.preventDefault();ev.stopPropagation();
  const el=ev.currentTarget;try{el.setPointerCapture(ev.pointerId);}catch(e){}
  const svg=document.querySelector(`#${boxId} svg.tj-ch-svg`);if(!svg)return;
  const M=tjMass(svg,st),links=M.l,sp0=tjSpanne(boxId),x0=ev.clientX;
  const idx=cx=>Math.floor(((cx-links)/M.k-st.pl)/st.slot);
  el.classList.add('aktiv');
  const zieh=e=>{
    let i0=sp0.i0,i1=sp0.i1;
    if(art==='m'){const breit=i1-i0,d=Math.round((e.clientX-x0)/M.k/st.slot);i0=Math.max(0,Math.min(st.n-1-breit,sp0.i0+d));i1=i0+breit;}
    else if(art==='l')i0=Math.max(0,Math.min(i1,idx(e.clientX)));
    else i1=Math.max(i0,Math.min(st.n-1,idx(e.clientX)));
    tjSpanneSetzen(boxId,i0,i1);tjToolZeichnen(boxId);
  };
  const los=()=>{
    el.classList.remove('aktiv');
    el.removeEventListener('pointermove',zieh);el.removeEventListener('pointerup',los);el.removeEventListener('pointercancel',los);
  };
  el.addEventListener('pointermove',zieh);el.addEventListener('pointerup',los);el.addEventListener('pointercancel',los);
}
function tjZiehStart(ev,boxId,k){
  const st=TJ_CH[boxId];if(!st)return;
  ev.preventDefault();ev.stopPropagation();
  const el=ev.currentTarget;try{el.setPointerCapture(ev.pointerId);}catch(e){}
  const svg=document.querySelector(`#${boxId} svg.tj-ch-svg`);if(!svg)return;
  const M=tjMass(svg,st);
  el.classList.add('aktiv');
  const feld=document.getElementById(TJ_FELD[k]);
  const zieh=e=>{
    const yy=Math.max(st.pt,Math.min(st.pt+st.ph,(e.clientY-M.o)/M.k));
    if(feld)feld.value=st.v(yy).toFixed(st.dez);
    tjToolZeichnen(boxId);
  };
  const los=()=>{
    el.classList.remove('aktiv');
    el.removeEventListener('pointermove',zieh);el.removeEventListener('pointerup',los);el.removeEventListener('pointercancel',los);
    tjNeuSkalieren(boxId);
  };
  el.addEventListener('pointermove',zieh);el.addEventListener('pointerup',los);el.addEventListener('pointercancel',los);
}
// Erster Tipp in den Chart: Entry an diese Stelle, SL 1 ATR14 und TP 2 ATR14
// daneben (ohne ATR: 8 % der sichtbaren Spanne). Fehlen nur SL/TP, ergaenzt
// der Tipp diese um den vorhandenen Entry.
function tjPlatzieren(boxId,ev){
  const st=TJ_CH[boxId];if(!st)return;
  const lv=tjEbenen(boxId);
  if(lv.entry!=null&&lv.sl!=null&&lv.tp!=null)return;
  const svg=document.querySelector(`#${boxId} svg.tj-ch-svg`);if(!svg)return;
  const M=tjMass(svg,st);
  const yy=Math.max(st.pt,Math.min(st.pt+st.ph,(ev.clientY-M.o)/M.k));
  const e=lv.entry!=null?lv.entry:st.v(yy);
  // Der Kasten beginnt an der angetippten Kerze (Zeit), TJ_BREITE Kerzen breit.
  const w0=document.getElementById('tjW0');
  if(w0&&!w0.value){const i0=Math.max(0,Math.min(st.n-1,Math.floor(((ev.clientX-M.l)/M.k-st.pl)/st.slot)));tjSpanneSetzen(boxId,i0,Math.min(st.n-1,i0+TJ_BREITE-1));}
  const d=st.atr||(st.hi-st.lo)*0.08,kurz=(document.getElementById('tjDir')||{}).value==='short';
  const setz=(k,v)=>{const f=document.getElementById(TJ_FELD[k]);if(f&&!String(f.value).trim())f.value=v.toFixed(st.dez);};
  setz('entry',e);setz('sl',kurz?e+d:e-d);setz('tp',kurz?e-2*d:e+2*d);
  tjNeuSkalieren(boxId);
}
function tjRRZeigen(){
  const el=document.getElementById('tjRR');if(!el)return;
  const lv=tjEbenen('tjChart');const g=k=>{const e=document.getElementById(TJ_FELD[k]);return e?tjNum(e.value):null;};
  const e=lv.entry!=null?lv.entry:g('entry'),sl=lv.sl!=null?lv.sl:g('sl'),tp=lv.tp!=null?lv.tp:g('tp'),x=lv.exit!=null?lv.exit:g('exit');
  const dir=(document.getElementById('tjDir')||{}).value;
  const teile=[];const dz=v=>v.toFixed(tjDez(e||v));
  if(e!=null&&sl!=null)teile.push(`Risk <b>${dz(Math.abs(e-sl))}</b>`);
  if(e!=null&&tp!=null)teile.push(`Reward <b>${dz(Math.abs(tp-e))}</b>`);
  const rr=tjRRPlan({entry:e,sl,tp,dir});if(rr!=null)teile.push(`Planned R:R <b>1 : ${rr.toFixed(2)}</b>`);
  const r=tjR({entry:e,sl,exit:x,dir});if(r!=null)teile.push(`Result <b style="color:${tjFarbe(r)}">${tjRText(r)}</b>`);
  const warn=[];
  if(e!=null&&sl!=null&&(dir==='short'?sl<=e:sl>=e))warn.push(`Stop is ${dir==='short'?'below':'above'} entry for a ${tjSeite(dir).toLowerCase()}`);
  if(e!=null&&tp!=null&&(dir==='short'?tp>=e:tp<=e))warn.push(`Target is ${dir==='short'?'above':'below'} entry for a ${tjSeite(dir).toLowerCase()}`);
  el.innerHTML=(teile.length?teile.join('<span class="tj-sep">·</span>'):'<i>Tap the chart to place the position · then drag Entry, SL and TP</i>')+
    warn.map(w=>`<span class="tj-warn">${escH(w)}</span>`).join('');
}
// Open date geaendert (Nutzer 2026-11-17: "wenn man das entry Datum eingibt soll sich diese
// Tool am Chart direkt dahin bewegen"): das Werkzeug beginnt am neuen Datum und behaelt seine
// Breite in Kerzen. Vorher blieb es an der alten, per Tipp gesetzten Stelle stehen (w0/w1).
let _tjBreiteNach=null;
function tjDatumNeu(){
  const d=(document.getElementById('tjDate')||{}).value||'',a=document.getElementById('tjW0'),b=document.getElementById('tjW1'),st=TJ_CH.tjChart;
  if(a&&a.value&&/^\d{4}-\d{2}-\d{2}$/.test(d)){
    const i0=st?tjDatumIdx(st,a.value):null,i1=st?tjDatumIdx(st,b&&b.value):null;
    _tjBreiteNach=i0!=null&&i1!=null&&i1>=i0?i1-i0:TJ_BREITE-1;
    a.value=d;if(b)b.value='';
  }
  tjEdEingabe(true);
}
function tjEdChart(){
  const a=tjAssetWert(),d=document.getElementById('tjDate');
  // Titel = Name ("Copper"), nicht die Kennung ("COPPER")
  const t=document.getElementById('tjChTitel');
  if(t)t.textContent=tjName(a)||'Price chart';
  tjChartBauen('tjChart',{asset:a,datum:d?d.value:'',edit:true});
  if(_tjBreiteNach!=null){
    const st=TJ_CH.tjChart,w0=document.getElementById('tjW0');
    const i0=st&&w0?tjDatumIdx(st,w0.value):null;
    if(i0!=null){tjSpanneSetzen('tjChart',i0,Math.min(st.n-1,i0+_tjBreiteNach));tjToolZeichnen('tjChart');}
    _tjBreiteNach=null;
  }
  tjRRZeigen();
}
let _tjEdT=0;
// Ebenen-Felder: nur neu skalieren (schnell). Asset/Datum: Chart neu bauen.
function tjEdEingabe(neuBauen){if(neuBauen)tjGpBox();clearTimeout(_tjEdT);_tjEdT=setTimeout(()=>{if(TJ_CH.tjChart&&!neuBauen)tjNeuSkalieren('tjChart');else tjEdChart();},neuBauen?250:90);}
function tjRichtung(dir){
  const h=document.getElementById('tjDir');if(!h)return;
  const alt=h.value;h.value=dir==='short'?'short':'long';
  document.querySelectorAll('#mTrade .tj-seg-b[data-dir]').forEach(b=>{const on=b.dataset.dir===h.value;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');});
  // Werkzeug spiegeln, wenn SL/TP noch fuer die andere Seite liegen.
  if(alt&&alt!==h.value){
    const g=k=>tjNum((document.getElementById(TJ_FELD[k])||{}).value);
    const e=g('entry'),sl=g('sl'),tp=g('tp');
    const falsch=e!=null&&((sl!=null&&(h.value==='short'?sl<e:sl>e))||(tp!=null&&(h.value==='short'?tp>e:tp<e)));
    if(falsch){const dz=tjDez(e);
      if(sl!=null)document.getElementById('tjSl').value=(2*e-sl).toFixed(dz);
      if(tp!=null)document.getElementById('tjTp').value=(2*e-tp).toFixed(dz);}
  }
  if(TJ_CH.tjChart)tjNeuSkalieren('tjChart');else tjRRZeigen();
}
// "takeprofit und exit sind oft gleich" (Nutzer 2026-10-24): ein Tipp
// uebernimmt TP bzw. SL als Exit.
function tjExitAuf(k){
  const q=document.getElementById(TJ_FELD[k]),x=document.getElementById('tjExit');
  if(!q||!x)return;
  if(!String(q.value).trim()){const err=document.getElementById('tjErr');if(err){err.textContent=`Set the ${k==='tp'?'take profit':'stop loss'} first`;err.hidden=false;}return;}
  x.value=q.value;
  if(TJ_CH.tjChart)tjNeuSkalieren('tjChart');else tjRRZeigen();
}
function tjOffeneChartsAuffrischen(){
  const offen=id=>{const e=document.getElementById(id);return e&&e.style.display!=='none'&&e.style.display!=='';};
  if(offen('mTrade'))tjEdChart();
  if(offen('mTradeClose')&&_tjZu){const t=trades.find(x=>x.id===_tjZu);if(t)tjZuInfo(t);}
  if(offen('mTradeView')&&_tjView){const t=trades.find(x=>x.id===_tjView);if(t)tjDetailChart(t);}
}

// ── Detail-Fenster ───────────────────────────────────────────────────
function tjPreisleisteHtml(t,jetzt){
  const e=tjNum(t.entry),sl=tjNum(t.sl),tp=tjNum(t.tp),x=jetzt!=null?jetzt:tjNum(t.exit);
  if(e==null||(sl==null&&tp==null))return'';
  const werte=[e,sl,tp,x].filter(v=>v!=null);
  const lo=Math.min(...werte),hi=Math.max(...werte),sp=hi-lo||1;
  // Risiko links, Chance rechts - bei Short faellt der Kurs nach rechts.
  const pos=v=>(t.dir==='short'?(hi-v)/sp:(v-lo)/sp)*100;
  const zone=(a,b,cls)=>a==null||b==null?'':`<span class="tjp-zone ${cls}" style="left:${Math.min(pos(a),pos(b)).toFixed(2)}%;width:${Math.abs(pos(a)-pos(b)).toFixed(2)}%"></span>`;
  const marken=[['sl','SL',sl],['entry','Entry',e],[jetzt!=null?'now':'exit',jetzt!=null?'Now':'Exit',x],['tp','TP',tp]].filter(m=>m[2]!=null).sort((a,b)=>pos(a[2])-pos(b[2]));
  // Beschriftungen immer abwechselnd oben/unten: der Abstand in % sagt nichts
  // ueber Pixel (in einer 270-px-Karte ueberlappten SL und Entry bei 26 %).
  // Lage ohne Pixel: abwechselnd oben/unten (erste Anzeige, ohne Skript). Die echte Anordnung
  // macht tjpAnordnen() nach Pixeln - siehe dort.
  // Karte "Open trades": Entry steht schon in der Zeile darueber - kein zweites Etikett (Nutzer 2026-11-17)
  const mk=marken.map(([k,l,v],i)=>{const p=pos(v),unten=i%2===1,ohne=jetzt!=null&&k==='entry';
    return`<span class="tjp-mk k-${k}${unten?' unten':''}${p<10?' li':p>90?' re':''}" data-p="${p.toFixed(3)}" style="left:${p.toFixed(2)}%"><span class="tjp-pkt"></span>${ohne?'':`<span class="tjp-lbl">${l} <b>${tjPreis(v)}</b></span>`}</span>`;}).join('');
  return`<div class="tjp${jetzt!=null?' klein':''}"><div class="tjp-bahn">${zone(sl,e,'risk')}${zone(e,tp,'reward')}${mk}</div></div>`;
}
// ── Keine Ueberlappung (Nutzer 2026-11-17, iPad-Foto: "SL 1.22149" lag auf "Entry 1.22825";
// Dauerregel: "Es darf zu keiner Zeit egal wo auf der Webseite Elemente ueberlappen").
// Gemessen: 390 px, AUD/NZD Long -> 20,3 x 15,4 px Ueberlappung. Ursache: die Beschriftungen
// wechselten stur nach Reihenfolge oben/unten - SL und Entry landeten beide oben, egal wie nah
// sie in Pixeln stehen. Jetzt nach PIXELN: Punkte halten Mindestabstand (Reihenfolge bleibt,
// der genaue Wert steht in der Beschriftung), jede Beschriftung nimmt die erste freie Reihe
// (oben 1, unten 1, oben 2, unten 2 ...), die Karte waechst um die belegten Reihen.
const TJP_PKT=16,TJP_LUFT=8,TJP_REIHE=17;
function tjpAnordnen(el){
  const bahn=el.querySelector('.tjp-bahn');if(!bahn)return;
  const W=bahn.clientWidth;if(!W)return;
  const mks=[...bahn.querySelectorAll('.tjp-mk')];if(!mks.length)return;
  // 1) Punkte: Mindestabstand, innerhalb der Bahn
  const x=mks.map(m=>Math.max(0,Math.min(W,(+m.dataset.p||0)/100*W)));
  for(let i=1;i<x.length;i++)x[i]=Math.max(x[i],x[i-1]+TJP_PKT);
  for(let i=x.length-1;i>=0;i--){x[i]=Math.min(x[i],i===x.length-1?W:x[i+1]-TJP_PKT);}
  for(let i=0;i<x.length;i++)x[i]=Math.max(x[i],i===0?0:x[i-1]+TJP_PKT);
  mks.forEach((m,i)=>{m.style.left=x[i].toFixed(1)+'px';m.classList.remove('li','re','unten');});
  // 2) Beschriftungen: erste freie Reihe
  const reihen=[];let obenMax=0,untenMax=0,unten=false;
  mks.forEach((m,i)=>{
    const l=m.querySelector('.tjp-lbl');if(!l)return;
    const w=l.offsetWidth;
    const L=Math.max(-6,Math.min(W+6-w,x[i]-w/2));
    for(let r=0;;r++){
      const belegt=reihen[r]||(reihen[r]=[]);
      if(!belegt.some(([a,b])=>L<b+TJP_LUFT&&L+w+TJP_LUFT>a)){
        belegt.push([L,L+w]);
        const oben=r%2===0,stufe=r>>1;
        l.style.left=(L-x[i]).toFixed(1)+'px';l.style.transform='none';l.style.right='auto';
        if(oben){l.style.bottom=(18+stufe*TJP_REIHE)+'px';l.style.top='auto';obenMax=Math.max(obenMax,stufe);}
        else{l.style.top=(18+stufe*TJP_REIHE)+'px';l.style.bottom='auto';untenMax=Math.max(untenMax,stufe);unten=true;}
        break;
      }
      if(r>12)break;
    }
  });
  el.style.paddingTop=obenMax?`calc(var(--tjp-pt) + ${obenMax*TJP_REIHE}px)`:'';
  // Keine Beschriftung unten -> keine leere Zeile freihalten (Nutzer 2026-11-29: Karten "nicht so in die Laenge";
  // gemessen Dashboard: 24 px Innenabstand unter der Leiste ohne eine einzige Beschriftung darunter)
  el.style.paddingBottom=!unten?'12px':untenMax?`calc(var(--tjp-pb) + ${untenMax*TJP_REIHE}px)`:'';
}
function tjpAlle(root){(root||document).querySelectorAll('.tjp').forEach(tjpAnordnen);}
let _tjpT=0;
function tjpBald(){cancelAnimationFrame(_tjpT);_tjpT=requestAnimationFrame(()=>tjpAlle());}
if(typeof window!=='undefined'){
  try{new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&(n.classList.contains('tjp')||n.querySelector&&n.querySelector('.tjp')))))tjpBald();}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}
  addEventListener('resize',tjpBald);
  try{if(document.fonts&&document.fonts.ready)document.fonts.ready.then(tjpBald);}catch(e){}
}
function tjZeigen(id){
  const t=trades.find(x=>x.id===id&&!x.del);if(!t)return;
  if(tjOffen(t))return tjAbschliessen(id);
  _tjView=id;
  const r=tjR(t),rr=tjRRPlan(t);
  const kacheln=[
    ['R multiple',r==null?null:`<b style="color:${tjFarbe(r)}">${tjRText(r)}</b>`],
    ['Planned R:R',rr==null?null:`<b>1 : ${rr.toFixed(2)}</b>`],
    ['Size',t.size?`<b>${escH(String(t.size))}</b>`:null],
    ['Setup',t.setup?`<b>${escH(t.setup)}</b>`:null],
  ].filter(k=>k[1]);
  document.getElementById('tjvTitle').textContent='Trade details';
  document.getElementById('tjvBody').innerHTML=`
    <div class="tjv-kopf ${tjKlasse(t)}">
      <div class="tjv-kl"><div class="tjv-asset">${escH(tjName(t.a))} ${tjSeiteHtml(t.dir)}</div><div class="tjv-datum">${t.cd&&t.cd!==t.d?`Opened <b>${escH(fmtDayShort(t.d))}</b>${t.t?` <i>${escH(t.t)}</i>`:''} · Closed <b>${escH(fmtDayShort(t.cd))}</b>${t.ct?` <i>${escH(t.ct)}</i>`:''}`:`${escH(fmtDayHdr(tjTagVon(t)))}${(t.ct||t.t)?` · <i>${escH(t.ct||t.t)}</i>`:''}`}</div></div>
      <div class="tjv-kr"><div class="tjv-erg">${tjErgebnis(t)}</div><b class="tjv-pnl" style="color:${tjFarbe(t.pnl)}">${tjGeld(t.pnl)}</b></div>
    </div>
    ${kacheln.length?`<div class="tjv-kacheln">${kacheln.map(([l,v])=>`<div class="tjv-k"><div class="tj-kl">${l}</div><div class="tjv-kv">${v}</div></div>`).join('')}</div>`:''}
    ${tjPreisleisteHtml(t)}
    <div class="tjv-ch-kopf"><b>${escH(tjName(t.a))}</b> <i>daily · trade day marked</i></div>
    <div id="tjvChart" class="tjv-chart"></div>
    ${Array.isArray(t.gp)&&t.gp.length?`<div class="tjv-gp">${t.gp.map(k=>gpTradeHtml(k,k.id,'Gameplan at entry')).join('')}</div>`:''}
    ${t.notes?`<div class="tjv-notiz"><div class="tj-kl">Notes</div><i>${escH(t.notes)}</i></div>`:''}`;
  openM('mTradeView');
  requestAnimationFrame(()=>tjDetailChart(t));
}
function tjDetailChart(t){
  tjChartBauen('tjvChart',{asset:t.a,datum:t.d,dir:t.dir,edit:false,
    lv:{entry:tjNum(t.entry),sl:tjNum(t.sl),tp:tjNum(t.tp),exit:tjNum(t.exit),w0:t.w0,w1:t.w1}});
}
function tjBearbeiten(){const id=_tjView;closeM('mTradeView');if(id)tjNeu(null,id);}
function tjLoeschen(){
  const t=trades.find(x=>x.id===_tjView);if(!t)return;
  if(!confirm(`Delete this trade?\n${tjName(t.a)} · ${tjGeld(t.pnl)}`))return;
  const alt={...t};
  // Grabstein statt Entfernen - sonst holt der Merge ihn vom anderen Geraet zurueck.
  Object.keys(t).forEach(k=>{if(k!=='id')delete t[k];});
  t.del=true;t.up=new Date().toISOString();
  if(!tjSpeichern()){Object.keys(t).forEach(k=>{if(k!=='id')delete t[k];});Object.assign(t,alt);return;}
  try{trashAblegen('trade',{t:alt});save();}catch(e){}   // Papierkorb (757)
  closeM('mTradeView');renderJournal();
}
// Aus dem Papierkorb zurueck (757): Grabstein durch den alten Trade ersetzen, neuer Stempel.
function tjWiederherstellen(alt){
  if(!alt||!alt.id)return false;
  let t=trades.find(x=>x.id===alt.id);
  if(!t){t={id:alt.id};trades.push(t);}
  Object.keys(t).forEach(k=>{if(k!=='id')delete t[k];});
  Object.assign(t,alt,{up:new Date().toISOString()});delete t.del;
  const ok=tjSpeichern();try{renderJournal();}catch(e){}
  return ok;
}

// ── Editor ───────────────────────────────────────────────────────────
// ⚠ tjAsset (seit 741 eine Auswahlliste) muss das erste Feld nach Datum/Zeit bleiben (check/eingaben.js waehlt dort);
// die versteckten Felder tjSt/tjDir stehen deshalb dahinter.
// Open/Close time, Setup, Notes entfernt (Nutzer 2026-11-17: "Entry und exit time kann komplett weg auch Notes und setup").
// Alte Trades behalten ihre Werte (t, ct, setup, notes): das Formular fasst sie nicht mehr an.
const TJ_FELDER=['tjDate','tjAsset','tjSt','tjDir','tjW0','tjW1','tjPnl','tjEntry','tjExit','tjSl','tjTp','tjSize','tjCDate'];
const TJ_SCHLUESSEL=['d','a','st','dir','w0','w1','pnl','entry','exit','sl','tp','size','cd'];
function tjUhr(){const d=new Date();return`${tjPad(d.getHours())}:${tjPad(d.getMinutes())}`;}
// Schalter Open | Closed: bei Open sind Schluss, Exit und P/L ausgeblendet.
function tjStatus(st){
  const h=document.getElementById('tjSt');if(!h)return;
  h.value=st==='closed'?'closed':'open';
  document.querySelectorAll('#mTrade .tj-st-b').forEach(b=>{const on=b.dataset.st===h.value;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');});
  const zu=document.getElementById('tjZuBlock');if(zu)zu.hidden=h.value!=='closed';
  const cd=document.getElementById('tjCDate');
  if(h.value==='closed'&&cd&&!cd.value)cd.value=tjHeute();
}
// Asset-Auswahl wie jeder Asset-Filter (Nutzer 2026-11-17: "beim Trade hinzufuegen der Asset
// Filter soll nach Kategorien sortiert sein wie jeder Asset Filter"): <select> mit Gruppen ->
// oeffnet automatisch das 2-Spalten-Fenster (gwAuf). Reihenfolge: Watchlist, FX Pairs, dann die
// Kategorien der Seitenleiste (SB_CATS, ohne die Einzelwaehrungen), Other. Ein alter Trade mit
// einem Asset ausserhalb der Liste (frei getippt vor 741) behaelt es unter Other.
function tjAssetOptionen(akt){
  const opt=(v,t)=>`<option value="${escH(v)}">${escH(t||v)}</option>`;
  const name=id=>COT_NAME[id]||((syms||[]).find(x=>x&&x.id===id)||{}).name||id;
  const ids=(syms||[]).map(x=>x&&x.id).filter(id=>id&&!FX.includes(id));
  const wlP=(watchlistPairs()||[]).map(p=>p&&p.name).filter(n=>FX_PAIRS_AZ.includes(n));
  const wlA=watchlistedAssetIds(ids);
  const da=new Set([...wlP,...wlA]);
  let h='<option value="" disabled hidden>Filter</option>';
  if(da.size)h+=`<optgroup label="Watchlist">${wlP.map(p=>opt(p)).join('')}${wlA.map(id=>opt(id,name(id))).join('')}</optgroup>`;
  const fx=FX_PAIRS_AZ.filter(p=>!da.has(p));
  if(fx.length)h+=`<optgroup label="FX Pairs">${fx.map(p=>opt(p)).join('')}</optgroup>`;
  const inKat=new Set();
  SB_CATS.forEach(c=>{
    const l=c.ids.filter(id=>ids.includes(id));
    l.forEach(id=>inKat.add(id));
    const z=l.filter(id=>!da.has(id));
    if(z.length)h+=`<optgroup label="${escH(c.l)}">${z.map(id=>opt(id,name(id))).join('')}</optgroup>`;
  });
  const rest=ids.filter(id=>!inKat.has(id)&&!da.has(id)).map(id=>opt(id,name(id)));
  if(akt&&!FX_PAIRS_AZ.includes(akt)&&!ids.includes(akt))rest.push(opt(akt));
  if(rest.length)h+=`<optgroup label="Other">${rest.join('')}</optgroup>`;
  return h;
}
// Asset setzen (auch ein Wert ausserhalb der Liste - alte Trades, Waechter)
function tjAssetSetzen(a){
  const e=document.getElementById('tjAsset');if(!e)return;
  const v=String(a||'');
  if(v&&![...e.options].some(o=>o.value===v)){e.innerHTML=tjAssetOptionen(v);}
  e.value=v;
  const x=document.getElementById('tjAssetTxt');if(x)x.value=v?tjName(v):'';
  tjEdEingabe(true);
}
// Geteiltes Feld (Nutzer 2026-11-17, iPad-Foto "Audnzd"): "links wo man reinschreibt und rechts
// wo man den Filter oeffnen kann und wenn man links was reinschreibt wird das rechts im Filter
// ausgewaehlt und da steht nicht mehr Filter und wenn man was im Filter auswaehlt wird der
// Asset Name links ausgefuellt". Gespeichert wird die Kennung aus der Liste (Kurse, Gameplan),
// angezeigt der Name. Passt nichts, gilt der getippte Text.
const tjNorm=x=>String(x||'').toUpperCase().replace(/[\s/\-_.]/g,'');
function tjAssetFinden(txt){
  const n=tjNorm(txt);if(!n)return'';
  const e=document.getElementById('tjAsset');if(!e)return'';
  const os=[...e.options].filter(o=>o.value);
  const o=os.find(o=>tjNorm(o.value)===n)||os.find(o=>tjNorm(o.textContent)===n);
  if(o)return o.value;
  const ali=TJ_ALIAS[n];
  return ali&&os.some(o=>o.value===ali)?ali:'';
}
function tjAssetTippen(){
  const x=document.getElementById('tjAssetTxt'),e=document.getElementById('tjAsset');if(!x||!e)return;
  e.value=tjAssetFinden(x.value);
  tjEdEingabe(true);
}
function tjAssetGewaehlt(){
  const x=document.getElementById('tjAssetTxt'),e=document.getElementById('tjAsset');if(!x||!e)return;
  if(e.value)x.value=tjName(e.value);
  tjEdEingabe(true);
}
// Asset fuer Chart, Plan und Speichern: Wahl im Filter, sonst der getippte Text
function tjAssetWert(){
  const e=document.getElementById('tjAsset'),x=document.getElementById('tjAssetTxt');
  return(e&&e.value)||(x&&x.value.trim())||'';
}
// Anzeige-Name einer gespeicherten Kennung (COPPER -> Copper, NAS -> Nasdaq)
function tjName(a){
  const v=String(a||'');if(!v)return'';
  if(COT_NAME[v]&&!FX.includes(v))return COT_NAME[v];
  const s=(syms||[]).find(x=>x&&x.id===v);
  return s&&s.name&&!FX.includes(v)?s.name:v;
}
// ── Gameplan am Trade (Nutzer 2026-11-17) ───────────────────────────
// "wenn ich ja ein Asset auswaehle direkt die These angehaengt wird zu dem Asset also den
// aktuellen gameplan ... Wenn der gameplan leer ist dann oeffnet sich beim hinzufuegen
// druecken ein Fenster und man kann ihn [dann] ausfuellen das wird dann auch so fuer den
// gameplan uebernommen". Rueckfrage: KOPIE beim Speichern (t.gp, der Plan von damals bleibt
// sichtbar, auch wenn der Gameplan spaeter geaendert wird); ohne These kein neuer Trade.
// FX-Paar = beide Waehrungen (EUR/USD -> EUR + USD), sonst das Asset selbst.
// Kein Gameplan moeglich (Asset ohne eigene Seite): kein Fenster, kein Block.
function tjGpIds(asset){
  const roh=String(asset||'').toUpperCase().replace(/\s+/g,'');if(!roh)return[];
  const da=id=>(syms||[]).some(x=>x&&x.id===id);
  const ali=TJ_ALIAS[roh.replace('/','')];
  if(ali)return da(ali)?[ali]:[];
  const m=/^([A-Z]{3})\/?([A-Z]{3})$/.exec(roh);
  if(m&&FX.includes(m[1])&&FX.includes(m[2])&&m[1]!==m[2])return[m[1],m[2]].filter(da);
  return da(roh)?[roh]:[];
}
// Formular: Plan zum gewaehlten Asset. Beim Bearbeiten mit unveraendertem Asset die Kopie.
function tjGpBox(){
  const box=document.getElementById('tjGpBox');if(!box)return;
  const a=tjAssetWert();
  const alt=_tjEdit?trades.find(x=>x.id===_tjEdit):null;
  const kopie=alt&&Array.isArray(alt.gp)&&alt.a===a.trim()?alt.gp:null;
  const ids=kopie?kopie.map(k=>k.id):tjGpIds(a);
  box.hidden=!ids.length;
  box.innerHTML=ids.map(id=>gpTradeHtml(kopie?kopie.find(k=>k.id===id):gpKopie(id),id,kopie?'Gameplan at entry':'Gameplan')).join('');
}
// Gameplan-Fenster (Nutzer 2026-11-17, Nachtrag: "bei Forex wichtig das man den in zwei Teilen hat
// fuer beide Waehrungen und fueg doch skip hinzu und es reicht wenn man nur die These hinzufuegt"):
// je Asset/Waehrung nur die These; Forex = immer beide Teile, eine vorhandene These steht schon
// drin; Skip speichert den Trade ohne neue These (Kopie dessen, was schon da ist).
let _tjgIds=[],_tjgSkip=false;
function tjGpFensterAuf(ids){
  _tjgIds=ids.slice(0,2);
  [0,1].forEach(i=>{
    const id=_tjgIds[i],sek=document.getElementById('tjgS'+i);if(!sek)return;
    sek.hidden=!id;
    const e=document.getElementById('tjgTh'+i);if(e)e.value=id?((gpKopie(id)||{}).th||''):'';
    const t=document.getElementById('tjgN'+i);if(t&&id)t.innerHTML=`Thesis · ${escH(gpName(id))}`;
  });
  const err=document.getElementById('tjgErr');if(err){err.textContent='';err.hidden=true;}
  openM('mTradeGp');
  setTimeout(()=>{const e=[0,1].map(i=>document.getElementById('tjgTh'+i)).find(x=>x&&!x.closest('[hidden]')&&!x.value.trim());if(e)e.focus();},50);
}
function tjGpFensterSpeichern(){
  const w=i=>String((document.getElementById('tjgTh'+i)||{}).value||'').trim();
  const fehlt=_tjgIds.filter((id,i)=>!w(i));
  const err=document.getElementById('tjgErr');
  if(fehlt.length){if(err){err.textContent='Missing: thesis for '+fehlt.map(gpName).join(' · ')+' · or tap Skip';err.hidden=false;}return false;}
  try{
    _tjgIds.forEach((id,i)=>{if(w(i)!==((gpKopie(id)||{}).th||'').trim())gpAusTrade(id,{th:w(i)});});
  }catch(e){if(err){err.textContent='Gameplan not saved: '+(e&&e.message||e);err.hidden=false;}return false;}
  closeM('mTradeGp');
  return tjFormSpeichern();
}
function tjGpSkip(){
  closeM('mTradeGp');
  _tjgSkip=true;
  try{return tjFormSpeichern();}finally{_tjgSkip=false;}
}
const TJG_GUARD={felder:['tjgTh0','tjgTh1'],save:()=>tjGpFensterSpeichern(),was:'This gameplan'};
function tjNeu(datum,id){
  const t=id?trades.find(x=>x.id===id&&!x.del):null;
  _tjEdit=t?t.id:null;
  document.getElementById('tjFormTitle').textContent=t?'Edit trade':'New trade';
  const sa=document.getElementById('tjAsset');
  if(sa)sa.innerHTML=tjAssetOptionen(t&&t.a);
  TJ_FELDER.forEach((f,i)=>{
    const e=document.getElementById(f);if(!e)return;
    const k=TJ_SCHLUESSEL[i];
    let v=t?t[k]:'';
    if(!t&&k==='d')v=datum||tjHeute();
    if(!t&&k==='dir')v='long';
    // Neu ueber "+ Add trade" = offen; Tipp auf einen Kalendertag = an
    // diesem Tag geschlossen (der Kalender zeigt Schlusstage).
    if(!t&&k==='st')v=datum?'closed':'open';
    if(!t&&k==='cd')v=datum||'';
    if(t&&k==='st')v=tjOffen(t)?'open':'closed';
    if(t&&k==='cd'&&!tjOffen(t))v=t.cd||t.d;
    e.value=v==null?'':String(v);
  });
  {const x=document.getElementById('tjAssetTxt');if(x)x.value=t?tjName(t.a):'';}
  tjStatus(document.getElementById('tjSt').value);
  const h=document.getElementById('tjDir');
  document.querySelectorAll('#mTrade .tj-seg-b[data-dir]').forEach(b=>{const on=b.dataset.dir===(h&&h.value||'long');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');});
  const err=document.getElementById('tjErr');if(err){err.textContent='';err.hidden=true;}
  delete TJ_CH.tjChart;const c=document.getElementById('tjChart');if(c)c.innerHTML='';
  tjGpBox();
  openM('mTrade');
  requestAnimationFrame(tjEdChart);
}
function tjFormSpeichern(){
  const v={};TJ_FELDER.forEach((f,i)=>{const e=document.getElementById(f);v[TJ_SCHLUESSEL[i]]=e?String(e.value||'').trim():'';});
  v.a=tjAssetWert();
  const fehl=[],zu=v.st==='closed';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v.d))fehl.push('Open date');
  if(!v.a)fehl.push('Asset');
  const pnl=tjNum(v.pnl);
  if(zu){if(!/^\d{4}-\d{2}-\d{2}$/.test(v.cd))fehl.push('Close date');if(pnl==null)fehl.push('P/L');}
  const err=document.getElementById('tjErr');
  if(fehl.length){if(err){err.textContent='Missing: '+fehl.join(' · ');err.hidden=false;}return false;}
  if(zu&&v.cd<v.d){if(err){err.textContent='Close date is before the open date';err.hidden=false;}return false;}
  const neu={...v,st:zu?'closed':'open',dir:v.dir==='short'?'short':'long',pnl:zu?pnl:null,up:new Date().toISOString()};
  if(!zu){neu.exit='';neu.cd='';neu.ct='';}
  const alt=_tjEdit?trades.find(x=>x.id===_tjEdit):null;
  // Gameplan: neuer Trade oder anderes Asset -> Kopie des aktuellen Plans; ohne These erst das Fenster
  if(!alt||alt.a!==v.a){
    const ids=tjGpIds(v.a),ohne=ids.filter(id=>!gpHatThese(id));
    // Forex: beide Waehrungen im Fenster, sobald einer die These fehlt (vorhandene vorbelegt)
    if(ohne.length&&!_tjgSkip){tjGpFensterAuf(ids);return false;}
    neu.gp=ids.map(id=>gpKopie(id)?Object.assign({id},gpKopie(id)):null).filter(Boolean);
  }
  const sicherung=alt?{...alt}:null;
  if(alt)Object.assign(alt,neu);else trades.push({id:uid(),...neu});
  if(!tjSpeichern()){
    if(alt){Object.keys(alt).forEach(k=>delete alt[k]);Object.assign(alt,sicherung);}else trades.pop();
    if(err){err.textContent='Not saved - storage is full or blocked';err.hidden=false;}
    return false;
  }
  if(zu)tjMonat=v.cd.slice(0,7);
  closeM('mTrade');renderJournal();
  return true;
}
// Fuer MODAL_GUARD_TABELLE (js/main.js) - Nachfrage bei ungespeicherten Eingaben.
const TJ_GUARD={felder:[...TJ_FELDER,'tjAssetTxt'],save:()=>tjFormSpeichern(),was:'This trade'};

// ── Offene Trades: Live-Stand + Abschluss ─────────────────────────────
// Aktueller Kurs = letzter Wert der Tagesreihe (Feed stuendlich). Stand nur
// als Kursabstand und R - ein Geldbetrag braeuchte den Wert je Punkt.
function tjJetzt(asset){
  const r=tjReihe(asset);if(!r)return null;
  for(let i=r.s.length-1;i>=0;i--){const v=Number(r.s[i][1]);if(isFinite(v)&&v>0)return{v,d:r.s[i][0]};}
  return null;
}
function tjLive(t){
  const j=tjJetzt(t.a),e=tjNum(t.entry),sl=tjNum(t.sl);
  if(!j||e==null)return{j,e};
  const zug=t.dir==='short'?e-j.v:j.v-e,ri=sl==null?null:(t.dir==='short'?sl-e:e-sl);
  return{j,e,zug,r:ri>0?zug/ri:null};
}
// Eine offene Position als Karte (Journal UND Dashboard-Karte "Open trades",
// Nutzer 2026-11-06: "fueg die Karte Open trades hinzu wie auf dem Bild").
// kurz = Dashboard-Kurzansicht: ohne Gameplan-Zeilen (Nutzer 2026-11-29: "die Gameplans aus dieser Kurzansicht
// entfernst ... damit sich diese Karten dann nicht so in die Laenge ziehen"); im Journal bleiben sie.
function tjOffenKarte(t,kurz){
  const L=tjLive(t),dz=L.e!=null?tjDez(L.e):5;
  const kl=L.zug==null?'':L.zug>0?' plus':L.zug<0?' minus':'';
  const stand=L.r!=null?`<b class="tjo-r" style="color:${tjFarbe(L.r)}">${tjRText(L.r)}</b>`:L.zug!=null?`<b class="tjo-r" style="color:${tjFarbe(L.zug)}">${L.zug>0?'+':L.zug<0?'−':''}${Math.abs(L.zug).toFixed(dz)}</b>`:'<b class="tjo-r" style="color:var(--t3)">–</b>';
  const zeile1=L.e==null?'<i>Add an entry price to track it live</i>':`Entry <b>${tjPreis(L.e)}</b> · Now <b>${L.j?tjPreis(L.j.v):'–'}</b>`;
  const zeile2=L.zug!=null?`<b style="color:${tjFarbe(L.zug)}">${L.zug>0?'+':L.zug<0?'−':''}${Math.abs(L.zug).toFixed(dz)}</b> since entry${L.r==null?' · <i>add a stop for R</i>':''}`:(L.e!=null?(PRICE_DATA_FEED?`<i>No price data for ${escH(tjName(t.a))}</i>`:'<i>Loading prices</i>'):'');
  return`<div class="tjo${kl}" role="button" tabindex="0" onclick="tjAbschliessen('${escJH(t.id)}')" title="Close this trade">
    <div class="tjo-kopf"><div class="tjo-a"><b>${escH(tjName(t.a))}</b>${tjSeiteHtml(t.dir)}</div>${stand}</div>
    ${!kurz&&Array.isArray(t.gp)?t.gp.map(k=>gpTradeHtml(k,k.id,'',true)).join(''):''}
    <div class="tjo-z">${zeile1}</div>
    ${zeile2?`<div class="tjo-z">${zeile2}</div>`:''}
    ${L.j&&L.e!=null?tjPreisleisteHtml(t,L.j.v):''}
    <div class="tjo-fuss"><i>Opened ${escH(fmtDayShort(t.d))}${L.j?` · price ${escH(fmtDayShort(L.j.d))}`:''}</i><button class="btn g tjo-btn" onclick="event.stopPropagation();tjAbschliessen('${escJH(t.id)}')">Close</button></div>
  </div>`;
}
// Nur die Karten (ohne Journal-Kopf) - fuer das Dashboard.
function tjOffenKartenHtml(){
  const l=tjChrono(tjOffeneListe());
  if(l.length&&!PRICE_DATA_FEED)tjPreiseLaden();
  if(!l.length)return`<div class="db-leer"><i>No open trades</i><button class="btn g" onclick="tjNeu()">＋ Add open trade</button></div>`;
  return`<div class="tjo-grid dx-tjo">${l.map(t=>tjOffenKarte(t,true)).join('')}</div>`;
}
function tjOffenHtml(){
  const l=tjChrono(tjOffeneListe());
  if(l.length&&!PRICE_DATA_FEED)tjPreiseLaden();
  const kopf=`<div class="tj-kh">${tjTitel(`Open trades${l.length?` <span class="tj-anz">${l.length}</span>`:''}`,TJ_ERKL.offen)}<div class="tj-kh-r"><i>${l.length?'Tap a trade to close it':'Log a position you are in now - close it later'}</i></div></div>`;
  if(!l.length)return`<div class="tj-card tj-offen leer">${kopf}<div class="tj-leertext"><i>No open trades</i><button class="btn g" onclick="tjNeu()">＋ Add open trade</button></div></div>`;
  return`<div class="tj-card tj-offen">${kopf}<div class="tjo-grid">${l.map(t=>tjOffenKarte(t,false)).join('')}</div></div>`;
}
// ── DASHBOARD: OFFENE POSITIONEN ─────────────────────────────────────────
// Nutzer 2026-11-05 ("Dann sollen da die offenen Positionen stehen"): kompakte
// Tabelle der offenen Trades fuer das Dashboard. Dieselbe Rechnung wie die
// Journal-Karte oben (tjLive) - Stand als R + Kursabstand, kein Geldbetrag
// (Regel 4). Zeile -> Journal, "Close" -> Abschluss-Fenster.
function tjDashHtml(){
  const l=tjChrono(tjOffeneListe()).reverse();
  if(l.length&&!PRICE_DATA_FEED)tjPreiseLaden();
  if(!l.length)return`<div class="db-leer"><i>No open positions</i><button class="btn g" onclick="tjNeu()">＋ Add position</button></div>`;
  const zeile=t=>{
    const L=tjLive(t),dz=L.e!=null?tjDez(L.e):5;
    const zug=L.zug!=null?`<b style="color:${tjFarbe(L.zug)}">${L.zug>0?'+':L.zug<0?'−':''}${Math.abs(L.zug).toFixed(dz)}</b>`:'<i>–</i>';
    const r=L.r!=null?`<b class="db-pos-r" style="color:${tjFarbe(L.r)}">${tjRText(L.r)}</b>`:'<b class="db-pos-r" style="color:var(--t3)">–</b>';
    return`<div class="db-row db-pos-row" role="button" tabindex="0" onclick="showTab('journal')" title="Open the journal">
      <span class="db-pos-a"><b>${escH(tjName(t.a))}</b>${tjSeiteHtml(t.dir)}</span>
      <span class="db-pos-px"><i>Entry</i> <b>${tjPreis(L.e)}</b></span>
      <span class="db-pos-px"><i>Now</i> <b>${L.j?tjPreis(L.j.v):'–'}</b></span>
      <span class="db-pos-z">${zug}</span>
      ${r}
      <button class="btn g db-pos-btn" onclick="event.stopPropagation();tjAbschliessen('${escJH(t.id)}')" title="Close this trade">Close</button>
    </div>`;
  };
  return`<div class="db-pos-list">${l.map(zeile).join('')}</div>`;
}
function tjOffenAnzahl(){return tjOffeneListe().length;}
// Nur die Info-Zeile - beim Nachladen der Kurse bleiben die Eingaben stehen.
function tjZuInfo(t){
  const L=tjLive(t),el=document.getElementById('tjcInfo');
  if(el)el.innerHTML=L.e==null?'<i>No entry price</i>':
    `Entry <b>${tjPreis(L.e)}</b>${L.j?` · Now <b>${tjPreis(L.j.v)}</b>`:''}${L.r!=null?` · <b style="color:${tjFarbe(L.r)}">${tjRText(L.r)}</b>`:''}${tjNum(t.sl)!=null?` · SL <b>${tjPreis(tjNum(t.sl))}</b>`:''}${tjNum(t.tp)!=null?` · TP <b>${tjPreis(tjNum(t.tp))}</b>`:''}`;
  const b=document.getElementById('tjcNow');if(b)b.disabled=!L.j;
  return L;
}
function tjAbschliessen(id){
  const t=trades.find(x=>x.id===id&&!x.del&&tjOffen(x));if(!t)return;
  _tjZu=id;
  document.getElementById('tjcTitle').textContent=`Close ${tjName(t.a)} · ${tjSeite(t.dir)}`;
  const L=tjZuInfo(t);
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v==null?'':String(v);};
  set('tjcExit','');set('tjcPnl','');set('tjcDate',tjHeute());
  const knopf=(id,an)=>{const b=document.getElementById(id);if(b)b.disabled=!an;};
  knopf('tjcHitTp',tjNum(t.tp)!=null);knopf('tjcHitSl',tjNum(t.sl)!=null);knopf('tjcNow',!!L.j);
  const err=document.getElementById('tjcErr');if(err){err.textContent='';err.hidden=true;}
  tjZuErgebnis();
  openM('mTradeClose');
}
function tjZuExit(k){
  const t=trades.find(x=>x.id===_tjZu);if(!t)return;
  const x=document.getElementById('tjcExit');if(!x)return;
  if(k==='now'){const j=tjJetzt(t.a);if(j)x.value=j.v.toFixed(tjDez(j.v));}
  else if(tjNum(t[k])!=null)x.value=t[k];
  tjZuErgebnis();
}
// Ergebnis-Zeile im Abschluss-Fenster: R aus dem Exit + Widerspruch zum P/L.
function tjZuErgebnis(){
  const el=document.getElementById('tjcRR');const t=trades.find(x=>x.id===_tjZu);if(!el||!t)return;
  const x=tjNum((document.getElementById('tjcExit')||{}).value),p=tjNum((document.getElementById('tjcPnl')||{}).value);
  const r=tjR({entry:t.entry,sl:t.sl,exit:x,dir:t.dir}),e=tjNum(t.entry);
  const teile=[];
  if(r!=null)teile.push(`Result <b style="color:${tjFarbe(r)}">${tjRText(r)}</b>`);
  if(p!=null)teile.push(`P/L <b style="color:${tjFarbe(p)}">${tjGeld(p)}</b>`);
  let warn='';
  if(x!=null&&e!=null&&p!=null&&p!==0){const zug=t.dir==='short'?e-x:x-e;
    if(zug!==0&&Math.sign(zug)!==Math.sign(p))warn=`<span class="tj-warn">P/L is ${p<0?'negative':'positive'} but the exit is ${zug>0?'in profit':'at a loss'}</span>`;}
  el.innerHTML=(teile.length?teile.join('<span class="tj-sep">·</span>'):'<i>Set the exit and enter the P/L</i>')+warn;
}
function tjZuSpeichern(){
  const t=trades.find(x=>x.id===_tjZu);if(!t)return false;
  const g=id=>String((document.getElementById(id)||{}).value||'').trim();
  const pnl=tjNum(g('tjcPnl')),cd=g('tjcDate'),err=document.getElementById('tjcErr');
  const fehl=[];if(!/^\d{4}-\d{2}-\d{2}$/.test(cd))fehl.push('Close date');if(pnl==null)fehl.push('P/L');
  if(!fehl.length&&cd<t.d)fehl.push('Close date before open date');
  if(fehl.length){if(err){err.textContent='Missing: '+fehl.join(' · ');err.hidden=false;}return false;}
  const alt={...t};
  Object.assign(t,{st:'closed',exit:g('tjcExit'),pnl,cd,up:new Date().toISOString()});
  if(!tjSpeichern()){Object.keys(t).forEach(k=>delete t[k]);Object.assign(t,alt);if(err){err.textContent='Not saved - storage is full or blocked';err.hidden=false;}return false;}
  tjMonat=cd.slice(0,7);
  closeM('mTradeClose');renderJournal();
  return true;
}
function tjZuBearbeiten(){const id=_tjZu;closeM('mTradeClose');if(id)tjNeu(null,id);}
const TJ_GUARD_ZU={felder:['tjcExit','tjcPnl','tjcDate'],save:()=>tjZuSpeichern(),was:'Closing this trade'};

// Wiederholung (D): solange ein Stand nicht in der Cloud liegt, alle 15 s
// erneut hochladen - auch ohne neue Eingabe, und sofort beim Wieder-online.
if(typeof window!=='undefined'){
  const nochmal=()=>{if(_tjGp())return;const s=tjCloudStand();if((s.k==='warte'||s.k==='fehler')&&navigator.onLine!==false)tjJetztHochladen();};
  setInterval(nochmal,15000);
  window.addEventListener('online',nochmal);
  // Anderer Tab hat geschrieben (C): vereinigen, Stand neu zeigen.
  window.addEventListener('storage',e=>{
    if(e.key===TRADES_KEY){tjVonPlatte();if(curPage==='journal')renderJournal();}
    else if(e.key===TJ_CLOUD_KEY||e.key===TJ_CLOUD_ERR)tjCloudAnzeige();
  });
}
// Groessenaenderung: Equity-Kurve und offene Charts in echter Breite neu bauen.
if(typeof window!=='undefined'){
  let _tjRs=0;
  window.addEventListener('resize',()=>{clearTimeout(_tjRs);_tjRs=setTimeout(()=>{
    if(curPage==='journal'&&tjMonat)tjEquityZeichnen();
    tjOffeneChartsAuffrischen();},160);});
}

export {tjWiederherstellen,trades,tjUndoSetzen,TJG_GUARD,TRADES_KEY,mergeTrades,tjUebernehmen,renderJournal,tjDashHtml,tjOffenKartenHtml,tjOffenAnzahl,tjNeu,tjZeigen,tjFormSpeichern,TJ_GUARD,TJ_GUARD_ZU,tjR,tjReihe,
  tjFuerCloud,tjGesendet,tjSendeFehler};
if(typeof window!=='undefined'){
  Object.assign(window,{tjGpSkip,tjAssetTippen,tjAssetGewaehlt,tjGpFensterAuf,tjDatumNeu,tjAssetSetzen,tjGpFensterSpeichern,renderJournal,tjDashHtml,tjOffenKartenHtml,tjOffenAnzahl,tjNeu,tjZeigen,tjBearbeiten,tjLoeschen,tjFormSpeichern,tjMonatSetzen,tjMonatHeute,
    mergeTrades,tjUebernehmen,tjR,tjReihe,tjTagKlick,tjTagFenster,tjTagZuTrade,tjTagNeu,tjRichtung,tjExitAuf,tjEdEingabe,tjStreak,tjStats,
    tjStatus,tjAbschliessen,tjZuExit,tjZuErgebnis,tjZuSpeichern,tjZuBearbeiten,tjJetzt,tjLive,
    tjFuerCloud,tjCloudStand,tjJetztHochladen,tjSig});
  Object.defineProperty(window,'trades',{get:()=>trades,configurable:true});
}
