// ══ DATEN-FEEDS ══════════════════════════════════════════════════════════
// Dritte ausgekoppelte Kategorie (Nutzer-Wunsch 2026-08-25: "generell das
// Projekt in Kategorien machen"). Indikator-/Anleiherenditen-/Preis-/News-/
// Risk-Index-Live-Abrufe (ind_data.json/bond_data.json/price_data.json/
// news_data.json/risk_index.json) inkl. der zugehoerigen apply*Feed()-
// Funktionen und der Ticker-/Movers-Aufbereitung, plus die Asset-Strength-
// Karten-Konfiguration (ccyAllOptions/openCcyCfgM/renderCcyCfgBody/
// toggleCcyAsset - thematisch benachbart, direkt im selben Abschnitt).
// Bidirektional mit js/main.js verbunden (siehe docs/module-split.md fuer
// das allgemeine Muster) - dieses Modul exportiert deshalb weiter unten
// die Namen, die main.js zurueck braucht.
import {BC,FX} from './constants.js';
import {DATA_BASE,FEED_TIMEOUT_MS,DATA_LIVE_OK,feedEntryFor,kanonIndName,IND_RESEARCH_DATA,LOWER_IS_BETTER_RE,SB_CATS,adoptChartHist,adoptFeedHistory,applyRevisionToValHist,applyTrendModel,checkPriceAlerts,curPage,escH,fmtDayHdr,indBiasInputSig,indBiasPinned,invalidateRateStepCache,isNonFx,macroCcyFor,openM,parseNumLike,pushU,recordScoreHist,renderDash,rerender,rerenderBald,researchBias,resetNonFxIndBias,REALZINS_IND,realzinsGilt,GLOBAL_YIELDS_IND,globalYieldsGilt,resolvePairPriceSeries,save,stripPeriodSuffix,syms,todayStr,trackIndValues,widgets,istAssetEigen,assetEigenFeed} from './main.js';

// ── INDIKATOR-WERTE AUS ECHTER API-QUELLE (ind_data.json) ──
// ind_data.json wird stündlich per GitHub Action aus TradingViews
// Wirtschaftskalender (95-Tage-Fenster) erzeugt und enthält pro Indikator den
// zuletzt veröffentlichten Actual/Forecast/Previous - periodengenau (q/q/m/m/
// y/y). Diese echten Werte werden über die statisch hinterlegte Recherche
// gelegt. Der kuratierte Quellen-Link (z.B. investing.com-Seite) bleibt zur
// Überprüfung erhalten; nur die Zahlen + die daraus berechnete Farbe/Bias
// stammen jetzt aus der API. Indikatoren ohne API-Treffer (z.B. Anleihe-
// renditen, Swaps, länderspezifische Lohnmaße) behalten die Recherchewerte.
let IND_DATA_FEED=null;
async function fetchIndData(){
  DATA_LIVE_OK.ind=false;
  try{
    const res=await fetch(DATA_BASE+'ind_data.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'});
    if(res.ok){const d=await res.json();if(d&&typeof d==='object'&&!Array.isArray(d)){IND_DATA_FEED=d;invalidateRateStepCache();DATA_LIVE_OK.ind=true;}}
  }catch(e){}
}
// Kuratierter Quellen-Link (i.d.R. investing.com) eines Indikators aus der
// statischen Recherche - hat beim Feed-Overlay Vorrang, damit der Link nie
// auf den TradingView-Fallback "herunterfällt".
// Kuratierter (statischer) Research-Eintrag eines Indikators - Quelle fuer
// Felder, die der Live-Feed (TradingView) nicht immer liefert.
// Reihen aus tools/geldmenge.mjs tragen ihre Herkunft in f.source - der Link
// unter der Zeile zeigt auf genau diese Zentralbank (2026-11-23: USD/NZD zeigten
// "tradingview.com", obwohl die Zahl von der Fed bzw. der RBNZ kommt; dieselbe
// Klasse bei CHF/AUD/CAD/JPY). Wächter: check/geldmenge.js.
const FEED_QUELLE_LINK={
  fed:'https://www.federalreserve.gov/releases/h6/',
  rbnz:'https://www.rbnz.govt.nz/statistics/series/lending-and-monetary/depository-corporations-money-and-credit-aggregates',
  snb:'https://data.snb.ch/en/topics/snb#!/cube/snbmonagg',
  rba:'https://www.rba.gov.au/statistics/tables/',
  boc:'https://www.bankofcanada.ca/rates/banking-and-financial-statistics/monetary-aggregates/',
  boj:'https://www.boj.or.jp/en/statistics/money/ms/index.htm',
  boe:'https://www.bankofengland.co.uk/statistics/money-and-credit',   // GBP M4 Jahresrate (LPMVQJW), seit 2026-12-12
};
function indResearchEntry(ccy,base){
  const data=IND_RESEARCH_DATA[ccy];
  if(!data)return null;
  return data.entries.find(x=>x.indicator===base&&x.applicable)||null;
}
function indResearchSource(ccy,base){
  const e=indResearchEntry(ccy,base);
  return e&&e.source?e.source:null;
}
function applyIndDataFeed(){
  if(!IND_DATA_FEED)return false;
  let changed=false;
  syms.forEach(c=>{
    const feed0=IND_DATA_FEED[macroCcyFor(c.id)];
    const fxAsset=!isNonFx(c.id);
    (c.rubrics||[]).forEach(rub=>{
      if(!rub.indicators)return;
      rub.indicators.forEach(ind=>{
        // 790: eigene Zeile mit Einzelregel (Zahnrad, sym.indRules) - der Feed stuft sie "natuerlich" ein,
        // die Regel dreht danach. Damit ein zweiter Lauf ohne neue Daten nichts meldet (Idempotenz,
        // check/score.js F), wird die Regel hier gleich mit angewendet und nur echte Aenderung gezaehlt.
        const _rg=!fxAsset&&window.indRegel&&istAssetEigen(c.id,ind.name)?window.indRegel(c,ind):null;
        const _vor=_rg?JSON.stringify(ind):null,_chVor=changed;
        (()=>{
        const base=stripPeriodSuffix(ind.name).base;
        // Asset-eigene Zeile eines Non-FX-Assets (Oil Inventories bei OIL,
        // 2026-11-01): wird nicht von der Waehrung gespiegelt, also rechnet
        // sie ihren Bias selbst - genau wie eine FX-Zeile.
        const fx=fxAsset||istAssetEigen(c.id,ind.name);
        // ⚠ Nicht mehr feed[base] direkt: ein gespeicherter Name, der den
        // Zeitraum in der anderen Schreibweise traegt ("GDP Growth q/q" statt
        // "GDP Growth QoQ"), fand die Reihe sonst nie - ohne jede Meldung.
        // feedEntryFor() versucht erst exakt, dann kanonisch und nur bei
        // Eindeutigkeit (siehe kanonIndName in js/main.js).
        // Asset-eigene Zeile mit eigener Feed-Waehrung (764: China-Block = CNY)
        const feedCcy=assetEigenFeed(c.id,ind.name)||macroCcyFor(c.id),feed=assetEigenFeed(c.id,ind.name)?IND_DATA_FEED[feedCcy]:feed0;
        // 782 (Nutzer-Foto 2026-11-20: JPY "Corporate Services Price Index" 1,40 %, Investing CSPI 3,7 %):
        // der Feed fuellte die CSPI-Zeile bis 781 aus Trading Economics "CPI services" - einer anderen
        // Reihe. Der Feed liefert das nicht mehr, ein schon uebernommener Fremdwert bliebe aber als
        // "letzter Stand" stehen. Hier einmalig verwerfen: die Zeile zeigt "–" bis zum echten Release.
        if(base==='Services Inflation'&&ind.research&&/CPI services/i.test(String(ind.research.event||''))){
          ind.research={};ind.valHist=[];ind.valDates=[];ind.valDate=null;ind.chartHist=[];changed=true;
        }
        if(!feed)return;
        const f=feedEntryFor(feed,ind.name);
        if(!f||f.actual==null)return;
        if(base==='Services Inflation'&&/CPI services/i.test(String(f.event||'')))return;   // nie wieder als CSPI uebernehmen
        const r=ind.research||{};
        const na=f.actual;let nf=(f.forecast==null?null:f.forecast);const np=(f.previous==null?null:f.previous);
        // Liefert der Live-Feed (TradingView) KEINEN Forecast (z.B. CAD GDP),
        // den kuratierten Research-Forecast als Fallback uebernehmen - aber nur,
        // wenn er denselben Release meint (Datum max. ~4 Tage auseinander), damit
        // kein veralteter Forecast neben einem neueren Actual steht.
        // Gleichquellen-Regel (Nutzer-Wunsch 2026-07-23): KEIN Forecast mehr
        // aus den kuratierten Seed-Daten leihen, wenn der Feed selbst keinen
        // liefert - sonst stuenden Actual (Feed) und Forecast (Seed) aus
        // verschiedenen Quellen nebeneinander. Fehlt der Forecast, bleibt er
        // leer und der Score laeuft ueber den Step/Previous-Vergleich.
        // (Das serverseitige ind_data.json borgt ebenfalls nicht mehr.)
        // src = reiner Anzeige-Link ("Quelle ansehen"), NICHT die Datenherkunft;
        // die echte Datenherkunft steht in f.source (tv/ff/investing).
        const src=FEED_QUELLE_LINK[f.source]||indResearchSource(macroCcyFor(c.id),base)||r.source||'https://www.tradingview.com/economic-calendar/';
        // Trend-System speist sich AUCH aus diesem Feed (deckt weit mehr
        // Indikatoren ab als der Kalender-Sync): Werte-Historie fortschreiben
        // und dasselbe Trend-Modell wie in syncIndicatorBiases anwenden -
        // VOR dem "nichts geaendert"-Return, damit auch Bestandsgeraete ohne
        // Feed-Aenderung ihr Erstkontakt-Seeding + die Trend-Anteile bekommen.
        if(fx){
          if(adoptFeedHistory(ind,f))changed=true;
          if(trackIndValues(ind,feedCcy,f.date,na,np))changed=true;
          // Revision NACH beiden Historien-Schritten einspielen: adoptFeedHistory
          // ueberschreibt valHist komplett aus der Feed-Reihe (die weiter den
          // Erstdruck traegt), eine vorher gesetzte Korrektur waere danach
          // wieder weg (siehe applyRevisionToValHist).
          if(applyRevisionToValHist(ind,f))changed=true;
          // allowBiasReplace=true (Bugreport 2026-08-16, gemessen an 14 echten
          // Indikatoren): OHNE Forecast gibt es KEINE zweite Instanz, die den
          // Bias je korrigiert - die Selbstheilung weiter unten haengt an
          // `nf!=null`. Mit `false` griff in applyTrendModel nur noch
          // `ind.bias==='neu'||ind.stepDriven`; ein Indikator mit einem alten,
          // nicht-neutralen Bias, der nie step-getrieben war, fiel durch JEDEN
          // Zweig und behielt seinen Wert fuer immer - bei VOLLEM Gewicht.
          // Gemessen: AUD Services PMI stand auf bear (-0,96), obwohl der Wert
          // von 50,5 auf 53,6 gestiegen war; AUD Retail Sales auf bear (-0,96)
          // ganz ohne Vergleichswert. Korrigiert bewegte sich AUD von -2,0 auf
          // +1,5, GBP von 5,4 auf 2,9, CHF von 2,7 auf 0,6.
          // Der Schutz fuer eine MANUELLE Wahl haengt nicht an diesem Flag,
          // sondern an indBiasPinned(ind,sig) - das wird in applyTrendModel
          // ZUERST geprueft und bleibt unveraendert wirksam (verifiziert).
          if(applyTrendModel(ind,nf==null,true,indBiasInputSig(na,nf,np,f.date)))changed=true;
        }
        // Verlaufschart-Historie unabhaengig von fx/non-fx (non-FX-Assets
        // zeigen dieselbe gespiegelte Makro-Karte wie ihre verbundene
        // Waehrung, siehe macroCcyFor - der Chart soll dort genauso stehen).
        if(adoptChartHist(ind,f,nf))changed=true;
        // Bias-Selbstheilung (Nutzer-Bugreport 2026-07-19: "CB Consumer
        // Confidence" (Actual 91.2, klar unter Forecast 94.7 UND Previous
        // 93.1) zeigte trotzdem bullish an). Ursache: der "nichts geaendert"-
        // Fruehausstieg direkt darunter uebersprang IMMER auch die
        // Bias-Neuberechnung, sobald sich die Feed-Werte seit dem letzten
        // Lauf nicht mehr aenderten - blieb ind.bias aus irgendeinem Grund
        // (Migrations-Bug, Race Condition, alter manueller Klick auf einem
        // Auto-Indikator) einmal falsch stehen, konnte sich das nie mehr von
        // selbst korrigieren. Jetzt wird der Bias bei JEDEM Lauf mit den
        // AKTUELLEN Feed-Werten neu berechnet, UNABHAENGIG davon, ob sich
        // sonst etwas geaendert hat - idempotent (stimmt er schon, passiert
        // nichts) und selbstheilend (stimmt er nicht, wird er repariert).
        if(fx&&nf!=null&&!indBiasPinned(ind,indBiasInputSig(na,nf,np,f.date))){
          const healedBias=researchBias(base,na,nf,np);
          if(ind.bias!==healedBias){ind.bias=healedBias;changed=true;}
        }
        // Revision uebernehmen (Nutzer-Wunsch 2026-07-21): der Workflow
        // markiert per f.revisedFrom, wenn das previous dieses Release vom
        // urspruenglich gemeldeten Actual des Vor-Release abweicht. Daraus
        // wird ind.revBias abgeleitet (Richtung ueber LOWER_IS_BETTER_RE auf
        // den KANONISCHEN Namen - Claimant-Lehre, siehe CLAUDE.md 2026-07-21:
        // nie den Anzeigenamen fuer Klassifikations-Regex verwenden), der in
        // indScoreParts() mit halbem Basisgewicht additiv in den Score
        // einfliesst. Wie die Bias-Selbstheilung oben VOR dem "nichts
        // geaendert"-Fruehausstieg und bei jedem Lauf neu berechnet -
        // idempotent + selbstheilend, und die Revision verschwindet
        // automatisch, sobald der Feed sie beim naechsten Release nicht mehr
        // mitliefert. Nur fuer FX (wie die Bias-Heilung): Non-FX-Spiegelkarten
        // scoren nicht ueber ihre eigenen Indikator-Biases.
        const nrev=(f.revisedFrom!=null&&f.revisedFrom!=='')?String(f.revisedFrom):null;
        let nRevBias=null;
        if(fx&&nrev!=null&&np!=null){
          const rvNew=parseNumLike(np),rvOld=parseNumLike(nrev);
          if(rvNew!=null&&rvOld!=null&&rvNew!==rvOld){
            const lower=LOWER_IS_BETTER_RE.test(base);
            nRevBias=(lower?rvNew<rvOld:rvNew>rvOld)?'bull':'bear';
          }
        }
        if((ind.revBias||null)!==nRevBias){ind.revBias=nRevBias;changed=true;}
        if((r.revisedFrom||null)!==nrev){r.revisedFrom=nrev;changed=true;}
        if(r.feed&&r.actual===na&&r.forecast===nf&&r.previous===np&&r.date===f.date&&r.source===src)return;
        // Previous = einfach der zuletzt gemeldete Actual-Wert der Vorperiode -
        // keine Faerbung, kein Vergleich mit irgendeinem anderen Wert.
        // (Ausnahme seit 2026-07-21: eine vom Workflow erkannte REVISION des
        // Previous wird angezeigt + gefaerbt, siehe revisedFrom/revBias oben.)
        ind.research={actual:na,forecast:nf,previous:np,date:f.date,source:src,dataSource:f.source||null,feed:true,event:f.event,revisedFrom:nrev};
        // Sekundär-Link (z.B. CPI m/m im ausgeklappten CPI-y/y-Indikator) aus den
        // Recherchedaten erhalten, da der Feed nur den Hauptwert (y/y) liefert.
        if(r.secondarySource){ind.research.secondarySource=r.secondarySource;ind.research.secondaryLabel=r.secondaryLabel;}
        if(r.unit)ind.research.unit=r.unit;
        if(r.interval)ind.research.interval=r.interval;
        ind.name=f.period?base+' '+f.period:base;
        changed=true;
        })();
        if(_rg){window.indRegelEigenSetzen(ind,_rg);changed=JSON.stringify(ind)===_vor?_chVor:true;}
      });
    });
  });
  if(changed)syms.forEach(c=>{if(isNonFx(c.id))resetNonFxIndBias(c);});
  return changed;
}

// ── ANLEIHERENDITEN (bond_data.json) ──────────────────────────────
// bond_data.json wird stuendlich per GitHub Action aus Stooq (taegliche
// Schlusskurse der Staatsanleiherenditen) erzeugt und enthaelt pro Waehrung
// und Laufzeit (2Y/10Y) eine Zeitreihe [Datum, Rendite]. Im Browser wird
// daraus berechnet:
//   actual   = letzter verfuegbarer Wert am/vor "gestern"
//              (Wochenende/Feiertag -> letzter Handelstag davor)
//   previous = letzter verfuegbarer Wert am/vor (actual-Datum minus 10 Tage)
// Faerbung: actual > previous -> blau + Bias bullish; actual < previous ->
// rot + bearish; gleich -> weiss + neutral. Aktualisiert sich taeglich.
const BOND_INDS=['2Y Bond Yield','10Y Bond Yield'];
let BOND_DATA_FEED=null;
async function fetchBondData(){
  DATA_LIVE_OK.bond=false;
  try{
    const res=await fetch(DATA_BASE+'bond_data.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'});
    if(res.ok){const d=await res.json();if(d&&typeof d==='object'&&!Array.isArray(d)){BOND_DATA_FEED=d;DATA_LIVE_OK.bond=true;}}
  }catch(e){}
}
function isoMinusDays(iso,days){
  const t=new Date(iso+'T00:00:00Z');if(isNaN(t))return iso;
  t.setUTCDate(t.getUTCDate()-days);
  return t.toISOString().slice(0,10);
}
// Bond-Signal-Parameter (siehe ausfuehrliche Begruendung in applyBondDataFeed).
// SMA-Laengen in HANDELSTAGEN (die Reihe enthaelt nur Handelstage), Totzone in
// Prozentpunkten: 0.03 = 3 Basispunkte.
const BOND_SMA_FAST=5,BOND_SMA_SLOW=21,BOND_DEAD_BAND=0.03;
// Einfacher gleitender Durchschnitt ueber die letzten n Punkte der Reihe.
// Gibt null zurueck, wenn die Historie dafuer noch nicht reicht oder ein Wert
// unbrauchbar ist - der Aufrufer bleibt dann bewusst neutral, statt auf einer
// zu duennen Basis ein Signal zu erfinden.
function bondSma(series,n){
  if(!Array.isArray(series)||series.length<n)return null;
  let sum=0;
  for(let i=series.length-n;i<series.length;i++){
    const v=Number(series[i][1]);
    if(!isFinite(v))return null;
    sum+=v;
  }
  return sum/n;
}
// Letzter Eintrag der (aufsteigend nach Datum sortierten) Reihe mit Datum <= target.
function bondPick(series,target){
  let pick=null;
  for(let i=0;i<series.length;i++){const d=series[i];if(d&&d[0]<=target)pick=d;else if(d&&d[0]>target)break;}
  return pick;
}
// ⚠ IMMER ZWEI DEZIMALSTELLEN (Nutzer-Bildschirmfoto 2026-09-16).
// Gemeldet wurde eine Inflation-Karte, in der die beiden Renditezeilen so
// standen:
//     2Y Bond Yield    4.67%   –   4.428%
//    10Y Bond Yield    5.0%    –   4.819%
// Also in EINER Spalte zwei verschiedene Genauigkeiten (4.67 neben 5.0) und
// in "Previous" drei Stellen, wo "Actual" zwei hat - waehrend jede andere
// Zeile derselben Tabelle eine Stelle fuehrt (3.4% / 2.4% / 5.4%).
//
// URSACHE war diese Funktion: toFixed(3) und dann die Nullen abschneiden
// ergibt je nach Wert EINE bis DREI Stellen. Bei "Previous" kommt es
// besonders deutlich heraus, weil dort gar kein Vorwert steht, sondern die
// SMA21 - ein Mittelwert hat von Natur aus viele Stellen.
//
// ⚠ FEHLERKLASSE: die Genauigkeit der Quelle unveraendert durchreichen.
// Dieselbe Klasse wie am 2026-09-14 in price_data.json, wo Yahoos
// 102.01000213623047 die Datei verdoppelt hat - dort in der Datei, hier in
// der Anzeige. Zwei Stellen sind am Anleihemarkt die uebliche Notation und
// machen die Spalte gleich breit; mehr Stellen behaupten eine Genauigkeit,
// die ein gleitender Durchschnitt nicht hat.
//
// ⚠ Der SCORE ist davon NICHT betroffen: der Bond-Bias kommt aus
// bondSma()/BOND_DEAD_BAND auf der ROHEN Reihe (siehe applyBondDataFeed),
// nicht aus diesen Zeichenketten. Von check/scorediff.js nachgewiesen.
function fmtYield(v){
  const n=Number(v);if(!isFinite(n))return String(v);
  return n.toFixed(2)+'%';
}
// Signal einer Renditereihe (SMA5 vs SMA21, Totzone) - geteilt von den Renditezeilen und dem
// Realzins (765). Liefert null, wenn kein abgeschlossener Handelstag mit Wert vorliegt.
function bondSignal(series,yesterday){
  // Nur abgeschlossene Handelstage: der heutige (noch laufende) Wert
  // wuerde die kurze SMA sonst mit einem Teiltag verzerren.
  const hist=series.filter(e=>e&&e[0]<=yesterday);
  const use=hist.length>=BOND_SMA_SLOW?hist:series;
  const aEntry=use[use.length-1];
  if(!aEntry)return null;
  const aDate=aEntry[0],aVal=Number(aEntry[1]);
  if(!isFinite(aVal))return null;
  // ── Bond-Signal (Nutzer-Entscheid 2026-08-06) ──────────────────────
  // Vorher gab es ZWEI Fenster nebeneinander: ein 15-Tage-Punktvergleich
  // trieb den Bias, ein 25-Tage-Punktvergleich einen separaten Trend.
  // Das war doppelt problematisch: (1) beide Fenster ueberlappen stark
  // und massen faktisch dasselbe zweimal, (2) sie widersprachen sich
  // regelmaessig (auf den echten Daten 11 von 16 Indikatoren) - das
  // Trend-Modal zeigte das 25-Tage-Fenster und behauptete eine
  // Score-Wirkung, die indScoreParts fuer Bonds ueber `noTrend` ohnehin
  // verwarf. Jetzt gibt es nur noch EIN Signal.
  //
  // Verfahren: kurzer gegen langen gleitenden Durchschnitt (SMA5 vs
  // SMA21) mit einer Totzone von 3 Basispunkten. Zwei Durchschnitte
  // gegeneinander entfernen Rauschen auf BEIDEN Seiten des Vergleichs -
  // ein einzelner Ausreissertag kann weder das "Jetzt" noch die
  // Vergleichsbasis verfaelschen, anders als beim frueheren Vergleich
  // gegen einen einzelnen Stichtag. Die Totzone filtert zusaetzlich
  // Bewegungen heraus, die zu klein sind, um etwas zu bedeuten (vorher
  // kippte der Bias schon bei 0,001 Prozentpunkten Unterschied).
  // Empirisch auf der echten Bond-Historie gemessen (Fehlsignale =
  // Vorzeichenwechsel ueber alle 14 sauberen Indikatoren): 15-Tage-Punkt
  // 26, reine SMA21 30 (schlechter!), SMA5-vs-SMA21 15, mit Totzone 0.
  const fast=bondSma(use,BOND_SMA_FAST),slow=bondSma(use,BOND_SMA_SLOW);
  let bondColor='bond-flat',bias='neu',pStr=null,pDate=null;
  if(fast!=null&&slow!=null){
    const diff=fast-slow;
    if(diff>BOND_DEAD_BAND){bondColor='bond-up';bias='bull';}
    else if(diff<-BOND_DEAD_BAND){bondColor='bond-down';bias='bear';}
    // Vergleichsbasis fuer die Anzeige ist die lange SMA (nicht mehr ein
    // einzelner Stichtagswert), prevDate der Beginn ihres Fensters.
    pStr=fmtYield(slow);
    pDate=use[use.length-BOND_SMA_SLOW][0];
  }
  return{aDate,aVal,bondColor,bias,pStr,pDate};
}
function applyBondDataFeed(){
  if(!BOND_DATA_FEED)return false;
  const today=todayStr();
  const yesterday=isoMinusDays(today,1);
  let changed=false;
  syms.forEach(c=>{
    const bd=BOND_DATA_FEED[macroCcyFor(c.id)];
    if(!bd)return;
    const fx=!isNonFx(c.id);
    (c.rubrics||[]).forEach(rub=>{
      if(!rub.indicators)return;
      rub.indicators.forEach(ind=>{
        const base=stripPeriodSuffix(ind.name).base;
        if(!BOND_INDS.includes(base))return;
        const series=bd[base]&&bd[base].series;
        if(!Array.isArray(series)||!series.length)return;
        const sg=bondSignal(series,yesterday);
        if(!sg)return;
        const {aDate,aVal,bondColor,bias,pStr,pDate}=sg;
        const src=indResearchSource(macroCcyFor(c.id),base)||bd[base].source||(ind.research&&ind.research.source);
        const aStr=fmtYield(aVal);
        const r=ind.research||{};
        if(!(r.bond&&r.actual===aStr&&r.previous===pStr&&r.date===aDate&&r.bondColor===bondColor&&r.prevDate===pDate&&r.source===src)){
          ind.research={actual:aStr,forecast:null,previous:pStr,date:aDate,prevDate:pDate,source:src,bond:true,bondColor:bondColor,sma:true};
          changed=true;
        }
        if(fx&&!indBiasPinned(ind,indBiasInputSig(aStr,null,pStr,aDate))&&ind.bias!==bias){ind.bias=bias;changed=true;}
        // Kein separater Trend mehr bei Anleihen - Altbestaende aktiv raeumen,
        // damit kein eingefrorener Wert aus der Vorversion haengen bleibt.
        if(ind.trendBias&&ind.trendBias!=='neu'){ind.trendBias='neu';changed=true;}
        if(ind.trendCmp){delete ind.trendCmp;changed=true;}
      });
    });
  });
  if(applyRealzinsFeed(yesterday))changed=true;
  if(applyGlobalYieldsFeed(yesterday))changed=true;
  if(changed)syms.forEach(c=>{if(isNonFx(c.id))resetNonFxIndBias(c);});
  return changed;
}
// ── REALZINS (seit 2026-11-19, VERSION-CHECK-765, Score-Modell 36) ──
// Nutzer: "Realzinsen auch ueberall hinzufuegen" -> "nur bei nicht fx und nicht bei Energie".
// Zeile "10Y Real Yield" in der Inflation-Karte (dort stehen die Renditen) jedes Assets der Klassen
// REALZINS_KLASSEN (js/main.js). Signal wie die Renditezeilen; ein STEIGENDER Realzins ist fuer
// Metalle, Krypto, Indizes und Aktien bearish (hoehere Opportunitaetskosten / Abzinsung) -> -0,5.
// Feste Punkte (ind.pkt) wie bei allen Feed-Zeilen: kein Normierungs-Faktor, kein Altersabschlag.
// Ohne Reihe (Feed fehlt) bleibt eine vorhandene Zeile unveraendert stehen; es wird nichts geschaetzt.
const REALZINS_PKT=0.5;
// ── REALZINS JE VERKNUEPFTER WAEHRUNG (Nutzer 2026-11-30, VERSION-CHECK-834, Score-Modell 46) ──
// Nutzer: "Die Realzinsen sollen immer zu der verknuepften Waehrung genommen werden. Das heisst, wenn es mit
// Euro oder JPY verknuepft ist, dann auch von der Waehrung die Inflationsdaten genommen werden und die Zinsen".
// Bis 833 zaehlten Nikkei (JPY) und DAX (EUR) den US-Realzins.
//   USD   = Markt-Realzins (US Treasury Par Real Yield Curve, TIPS) - wie bisher.
//   sonst = 10Y-Staatsanleihe dieser Waehrung MINUS CPI (Headline) y/y derselben Waehrung, Tag fuer Tag mit dem
//           an diesem Tag zuletzt veroeffentlichten CPI (keine Vorwegnahme, nichts geschaetzt). Fuer EUR/JPY/GBP...
//           gibt es keinen frei abrufbaren taeglichen Markt-Realzins; die Rechnung nutzt nur Live-Reihen der App.
// Fehlt Rendite oder CPI: Zeile bleibt stehen, zaehlt 0 und sagt "No data" (Regel 4) - nie der US-Wert als Ersatz.
const RZ_CPI='CPI (Headline)';
const _rzMemo=new Map();
function rzZahl(x){const v=parseFloat(String(x==null?'':x).replace(/[^0-9.+-]/g,''));return isFinite(v)?v:null;}
function realzinsReihe(ccy){
  if(!ccy)return null;
  if(ccy==='USD'){const e=BOND_DATA_FEED&&BOND_DATA_FEED.USD&&BOND_DATA_FEED.USD[REALZINS_IND];
    return e&&Array.isArray(e.series)&&e.series.length?{series:e.series,source:e.source||'',markt:true,ccy}:null;}
  const n=BOND_DATA_FEED&&BOND_DATA_FEED[ccy]&&BOND_DATA_FEED[ccy]['10Y Bond Yield'];
  const f=IND_DATA_FEED&&IND_DATA_FEED[ccy]&&IND_DATA_FEED[ccy][RZ_CPI];
  if(!n||!Array.isArray(n.series)||!n.series.length||!f)return null;
  const schl=n.series.length+'|'+String(n.series[n.series.length-1])+'|'+f.date+'|'+f.actual+'|'+(f.history||[]).length;
  const m=_rzMemo.get(ccy);if(m&&m.schl===schl)return m.r;
  // CPI-Releases: Historie + juengster Wert, je Tag der letzte
  const rel=new Map();
  (Array.isArray(f.history)?f.history:[]).forEach(h=>{const d=String(h&&h[0]||'').slice(0,10),v=rzZahl(h&&h[1]);if(d&&v!=null)rel.set(d,v);});
  {const d=String(f.date||'').slice(0,10),v=rzZahl(f.actual);if(d&&v!=null)rel.set(d,v);}
  const cpi=[...rel.entries()].sort((a,b)=>a[0]<b[0]?-1:1);
  let r=null;
  if(cpi.length){
    const series=[];let k=-1;
    n.series.forEach(e=>{const d=String(e&&e[0]||'').slice(0,10),y=rzZahl(e&&e[1]);if(!d||y==null)return;
      while(k+1<cpi.length&&cpi[k+1][0]<=d)k++;
      if(k<0)return;   // vor dem ersten bekannten CPI: kein Wert
      series.push([d,(Math.round((y-cpi[k][1])*1000)/1000).toFixed(3)]);});
    if(series.length)r={series,source:n.source||'',markt:false,ccy,cpi:cpi[k<0?0:cpi.length-1]};
  }
  _rzMemo.set(ccy,{schl,r});
  return r;
}
function applyRealzinsFeed(yesterday=isoMinusDays(todayStr(),1)){
  const sgMemo=new Map();
  const sigFuer=ccy=>{if(!sgMemo.has(ccy)){const R=realzinsReihe(ccy);sgMemo.set(ccy,R?{R,sg:bondSignal(R.series,yesterday)}:null);}return sgMemo.get(ccy);};
  let changed=false;
  syms.forEach(c=>{
    const rub=(c.rubrics||[]).find(r=>r&&r.name==='Inflation');
    if(!rub||!Array.isArray(rub.indicators))return;
    const idx=rub.indicators.findIndex(i=>i&&i.name===REALZINS_IND);
    if(!realzinsGilt(c.id)){if(idx>=0){rub.indicators.splice(idx,1);changed=true;}return;}
    const ccy=macroCcyFor(c.id)||'USD',S=sigFuer(ccy),sg=S&&S.sg;
    let ind=idx>=0?rub.indicators[idx]:null;
    if(!sg&&!ind)return;   // ohne Daten keine neue Zeile anlegen
    if(!ind){
      ind={id:'rz'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:REALZINS_IND,bias:'neu',imp:false,date:'',interval:'',points:[]};
      const n10=rub.indicators.findIndex(i=>i&&stripPeriodSuffix(i.name).base==='10Y Bond Yield');
      rub.indicators.splice(n10>=0?n10+1:rub.indicators.length,0,ind);changed=true;
    }
    if(!sg){
      // Keine Reihe fuer diese Waehrung: 0 und sichtbar "No data" statt eines fremden (US-)Werts
      const r=ind.research||{};
      if(!(r.realzins&&r.keineDaten&&r.rzCcy===ccy)){ind.research={actual:'',forecast:null,previous:'',date:'',source:'',bond:true,realzins:true,keineDaten:true,rzCcy:ccy,
        note:`No data: ${ccy} needs its 10Y yield and CPI y/y`};changed=true;}
      if(ind.bias!=='neu'){ind.bias='neu';changed=true;}
      if(ind.pkt!==0){ind.pkt=0;changed=true;}
      return;
    }
    // steigt -> bearish (umgekehrt zur Rendite-Richtung)
    const bias=sg.bias==='bull'?'bear':sg.bias==='bear'?'bull':'neu';
    const pkt=bias==='bull'?REALZINS_PKT:bias==='bear'?-REALZINS_PKT:0;
    const aStr=fmtYield(sg.aVal),src=S.R.source||'';
    const r=ind.research||{};
    if(!(r.bond&&r.realzins&&!r.keineDaten&&r.rzCcy===ccy&&r.actual===aStr&&r.previous===sg.pStr&&r.date===sg.aDate&&r.bondColor===sg.bondColor&&r.prevDate===sg.pDate&&r.source===src)){
      ind.research={actual:aStr,forecast:null,previous:sg.pStr,date:sg.aDate,prevDate:sg.pDate,source:src,bond:true,realzins:true,bondColor:sg.bondColor,sma:true,rzCcy:ccy,
        note:S.R.markt?'US 10Y real yield (TIPS, US Treasury)':`${ccy} 10Y yield minus ${ccy} CPI y/y (last release on each day)`};
      changed=true;
    }
    if(ind.bias!==bias){ind.bias=bias;changed=true;}
    if(ind.pkt!==pkt){ind.pkt=pkt;changed=true;}
    if(ind.trendBias&&ind.trendBias!=='neu'){ind.trendBias='neu';changed=true;}
  });
  return changed;
}
// ── GLOBAL YIELDS (seit 2026-11-22, VERSION-CHECK-799, Score-Modell 40) ──
// Ein Durchschnitt der 10Y-Renditen ALLER Waehrungen der App (bond_data.json, 8 Reihen), je Tag mit dem
// letzten bekannten Wert jeder Reihe, erst ab dem Tag, an dem alle Reihen da sind (sonst springt der
// Durchschnitt, wenn eine Reihe dazukommt). Trend: Tagesschluss gegen EMA 90 des Durchschnitts.
// Ueber der EMA -> bearish -0,5, darunter -> bullish +0,5 (feste Punkte, ind.pkt), gleich -> 0.
// Zeile in der Inflation-Karte jedes Nicht-FX-Assets ausser den Yield-Assets (globalYieldsGilt).
// Weniger als 90 gemeinsame Tage -> keine Wertung, nichts geschaetzt.
const GLOBAL_YIELDS_PKT=0.5,GLOBAL_YIELDS_EMA=90;
function globalYieldsReihe(yesterday=isoMinusDays(todayStr(),1)){
  if(!BOND_DATA_FEED)return null;
  const rs=Object.keys(BOND_DATA_FEED).map(c=>{const e=BOND_DATA_FEED[c]&&BOND_DATA_FEED[c]['10Y Bond Yield'];
    const ser=e&&Array.isArray(e.series)?e.series.filter(x=>x&&x[0]&&x[0]<=yesterday&&isFinite(Number(x[1]))).map(x=>[String(x[0]).slice(0,10),Number(x[1])]):[];
    return ser.length?{c,ser}:null;}).filter(Boolean);
  if(rs.length<2)return null;
  const tage=[...new Set(rs.flatMap(r=>r.ser.map(x=>x[0])))].sort();
  const letzte={},idx={};rs.forEach(r=>{idx[r.c]=0;});
  const out=[];
  tage.forEach(d=>{
    rs.forEach(r=>{while(idx[r.c]<r.ser.length&&r.ser[idx[r.c]][0]<=d){letzte[r.c]=r.ser[idx[r.c]][1];idx[r.c]++;}});
    if(rs.every(r=>letzte[r.c]!=null))out.push([d,rs.reduce((a,r)=>a+letzte[r.c],0)/rs.length]);
  });
  return{ccys:rs.map(r=>r.c),reihe:out};
}
function applyGlobalYieldsFeed(yesterday=isoMinusDays(todayStr(),1)){
  const g=globalYieldsReihe(yesterday);
  let sg=null;
  if(g&&g.reihe.length>=GLOBAL_YIELDS_EMA){
    const k=2/(GLOBAL_YIELDS_EMA+1);let ema=g.reihe.slice(0,GLOBAL_YIELDS_EMA).reduce((a,x)=>a+x[1],0)/GLOBAL_YIELDS_EMA;
    for(let i=GLOBAL_YIELDS_EMA;i<g.reihe.length;i++)ema=g.reihe[i][1]*k+ema*(1-k);
    const a=g.reihe[g.reihe.length-1],p=g.reihe[g.reihe.length-2];
    const bias=a[1]>ema?'bear':a[1]<ema?'bull':'neu';
    sg={aDate:a[0],aVal:a[1],pDate:p?p[0]:null,pVal:p?p[1]:null,ema,bias,n:g.ccys.length};
  }
  let changed=false;
  syms.forEach(c=>{
    const rub=(c.rubrics||[]).find(r=>r&&r.name==='Inflation');
    if(!rub||!Array.isArray(rub.indicators))return;
    const idx=rub.indicators.findIndex(i=>i&&i.name===GLOBAL_YIELDS_IND);
    if(!globalYieldsGilt(c.id)){if(idx>=0){rub.indicators.splice(idx,1);changed=true;}return;}
    if(!sg)return;
    let ind=idx>=0?rub.indicators[idx]:null;
    if(!ind){
      ind={id:'gy'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:GLOBAL_YIELDS_IND,bias:'neu',imp:false,date:'',interval:'',points:[]};
      const n=rub.indicators.findIndex(i=>i&&(i.name===REALZINS_IND||stripPeriodSuffix(i.name).base==='10Y Bond Yield'));
      const n2=rub.indicators.findIndex(i=>i&&i.name===REALZINS_IND);
      rub.indicators.splice(n2>=0?n2+1:(n>=0?n+1:rub.indicators.length),0,ind);changed=true;
    }
    const pkt=sg.bias==='bull'?GLOBAL_YIELDS_PKT:sg.bias==='bear'?-GLOBAL_YIELDS_PKT:0;
    const aStr=fmtYield(sg.aVal),pStr=sg.pVal==null?null:fmtYield(sg.pVal),emaStr=fmtYield(sg.ema);
    const bondColor=sg.bias==='bull'?'bond-up':sg.bias==='bear'?'bond-down':'bond-flat';
    const r=ind.research||{};
    if(!(r.bond&&r.globalYields&&r.actual===aStr&&r.previous===pStr&&r.date===sg.aDate&&r.ema===emaStr&&r.ccys===sg.n)){
      ind.research={actual:aStr,forecast:null,previous:pStr,date:sg.aDate,prevDate:sg.pDate,source:'',bond:true,globalYields:true,ema:emaStr,ccys:sg.n,bondColor};
      changed=true;
    }
    if(ind.bias!==sg.bias){ind.bias=sg.bias;changed=true;}
    if(ind.pkt!==pkt){ind.pkt=pkt;changed=true;}
    if(ind.trendBias&&ind.trendBias!=='neu'){ind.trendBias='neu';changed=true;}
  });
  return changed;
}
// ── BERECHNETE ASSET-ZEILEN (seit 2026-11-19, VERSION-CHECK-766, Score-Modell 37) ──
// Nutzer: "Die Vorschlaege von Erdgas und btc auch uebernehmen", Rueckfrage: beide "trotzdem" (ohne Beleg).
// Feste Punkte (ind.pkt) wie jede Feed-Zeile. Fehlt die Quelle, bleibt die Zeile unveraendert - nichts geschaetzt.
const ZEILE_PKT=0.5;
function zeileSetzen(symId,rubName,name,v){   // v: {bias,pkt,research} oder null
  const sym=syms.find(s=>s.id===symId);if(!sym)return false;
  const rub=(sym.rubrics||[]).find(r=>r&&r.name===rubName);if(!rub||!Array.isArray(rub.indicators))return false;
  const ind=rub.indicators.find(i=>i&&i.name===name);if(!ind||!v)return false;
  let ch=false;const r=ind.research||{},n=v.research;
  if(Object.keys(n).some(k=>r[k]!==n[k])||Object.keys(r).some(k=>!(k in n))){ind.research=n;ch=true;}
  if(ind.bias!==v.bias){ind.bias=v.bias;ch=true;}
  if(ind.pkt!==v.pkt){ind.pkt=v.pkt;ch=true;}
  if(ind.trendBias&&ind.trendBias!=='neu'){ind.trendBias='neu';ch=true;}
  if(ind.stepDriven||ind.trendDriven){ind.stepDriven=false;ind.trendDriven=false;ch=true;}
  return ch;
}
// NATGAS: Speicher-Aenderung der letzten EIA-Woche gegen den Schnitt derselben ISO-Woche der fuenf
// Vorjahre (EIA-Praxis "vs 5-year average"). Quelle: ind_data.json USD["Gas Storage"].historyFull.
function isoWoche(d){const t=new Date(d+'T00:00:00Z'),w=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-w+3);const j=new Date(Date.UTC(t.getUTCFullYear(),0,4));return 1+Math.round(((t-j)/864e5-3+((j.getUTCDay()+6)%7))/7);}
// 807: dieselbe Rechnung fuer JEDE Woche der Historie (Chart der Zeile "Gas Storage vs 5Y")
function gasFuenfJahreReihe(){
  const e=IND_DATA_FEED&&IND_DATA_FEED.USD&&IND_DATA_FEED.USD['Gas Storage'];
  const h=e&&Array.isArray(e.historyFull)?e.historyFull:null;if(!h)return[];
  const zahl=x=>{const m=/^\s*(-?\d+(?:\.\d+)?)/.exec(String(x==null?'':x).replace(/,/g,''));return m?+m[1]:null;};
  const pts=h.filter(x=>x&&x[0]).map(x=>[String(x[0]).slice(0,10),zahl(x[1])]).filter(x=>x[1]!=null);
  const out=[];
  pts.forEach(([d,a])=>{const j=+d.slice(0,4),w=isoWoche(d);
    const vj=pts.filter(x=>+x[0].slice(0,4)>=j-5&&+x[0].slice(0,4)<j&&isoWoche(x[0])===w).map(x=>x[1]);
    if(vj.length>=4)out.push([d,Math.round((a-vj.reduce((s,x)=>s+x,0)/vj.length)*10)/10,null]);});
  return out;
}
function gasFuenfJahre(){
  const e=IND_DATA_FEED&&IND_DATA_FEED.USD&&IND_DATA_FEED.USD['Gas Storage'];
  const h=e&&Array.isArray(e.historyFull)?e.historyFull:null;if(!h||!e.date)return null;
  // Rohzahl in der Einheit der Quelle (B = bcf), NICHT parseNumLike (das rechnet 'B' als Milliarden hoch).
  const zahl=x=>{const m=/^\s*(-?\d+(?:\.\d+)?)/.exec(String(x==null?'':x).replace(/,/g,''));return m?+m[1]:null;};
  const a=zahl(e.actual);if(a==null)return null;
  const j=+e.date.slice(0,4),w=isoWoche(e.date);
  const vj=h.filter(x=>x&&x[0]&&+x[0].slice(0,4)>=j-5&&+x[0].slice(0,4)<j&&isoWoche(x[0])===w).map(x=>zahl(x[1])).filter(x=>x!=null);
  if(vj.length<4)return null;   // EIA-Schnitt = 5 Jahre; mit weniger als 4 kein ehrlicher Vergleich
  const m=vj.reduce((s,x)=>s+x,0)/vj.length,diff=a-m;
  const bias=Math.abs(diff)<0.5?'neu':diff<0?'bull':'bear';
  const f=x=>(Math.round(x*10)/10)+'B';
  return{bias,pkt:bias==='bull'?ZEILE_PKT:bias==='bear'?-ZEILE_PKT:0,
    research:{actual:e.actual,forecast:null,previous:'Ø'+f(m),date:e.date,source:'ind_data.json · EIA via TradingView (history '+vj.length+' years)',fuenfJ:true,cotColor:bias==='bull'?'bond-up':bias==='bear'?'bond-down':'bond-flat'}};
}
function applyGasFuenfJFeed(){
  if(typeof IND_DATA_FEED==='undefined'||!IND_DATA_FEED||!Array.isArray(syms))return false;
  return zeileSetzen('NATGAS','Economic Growth','Gas Storage vs 5Y',gasFuenfJahre());
}
// BTC: Gesamtwert der Sentiment-Seite (btc_score.json, vom Workflow mit derselben scoreReihe() gerechnet).
let BTC_SCORE_FEED=null;
async function fetchBtcScore(){
  try{const r=await fetch(DATA_BASE+'btc_score.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'});
    if(r.ok){const d=await r.json();if(d&&isFinite(d.wert))BTC_SCORE_FEED=d;}}catch(e){}
}
const BTC_SCORE_HOCH=70,BTC_SCORE_TIEF=30;
function applyBtcScoreFeed(){
  if(!BTC_SCORE_FEED||!Array.isArray(syms))return false;
  const w=+BTC_SCORE_FEED.wert,bias=w>=BTC_SCORE_HOCH?'bear':w<=BTC_SCORE_TIEF?'bull':'neu';
  return zeileSetzen('BTC','COT Data','BTC Sentiment Score',{bias,pkt:bias==='bull'?ZEILE_PKT:bias==='bear'?-ZEILE_PKT:0,
    research:{actual:w.toFixed(1),forecast:null,previous:'≥'+BTC_SCORE_HOCH+' bear · ≤'+BTC_SCORE_TIEF+' bull',date:BTC_SCORE_FEED.datum,source:'btc_score.json · BTC Sentiment composite ('+BTC_SCORE_FEED.komponenten+' components)',btcScore:true,cotColor:bias==='bull'?'bond-up':bias==='bear'?'bond-down':'bond-flat'}});
}
// ── ASSET-PREISE (price_data.json) ────────────────────────────────
// Fuer den "Score vs Price"-Chart im Trends-Tab: pro Waehrung/Asset eine
// taegliche Kurs-Zeitreihe (TradingView, stuendlich per GitHub Action - siehe
// price_data.json-Schritt im Workflow). Waehrungen sind ueber ihr liquidestes
// USD-Paar abgebildet (invert=true bei USD/XXX-Notierungen wie JPY/CHF/CAD,
// damit "hoeher = staerker" konsistent mit der Score-Richtung ist).
let PRICE_DATA_FEED=null;
// Zeitpunkt des letzten (versuchten) Abrufs - unabhaengig vom Ergebnis, damit
// Ticker/Movers-Karte immer "zuletzt geprueft um HH:MM" zeigen koennen, auch
// wenn der stuendliche Workflow zwischen zwei Abrufen keine neuen Werte hatte.
let priceDataLastFetch=null;
// Rueckgabe: true = NEUER Inhalt (2026-10-24, Pruefdurchgang Performance).
// GEMESSEN: Trends und Regime holen den Feed bei JEDEM Besuch neu und bauten
// sich danach ein zweites Mal komplett auf (renderTrends/renderRegime je 2x),
// auch wenn die Datei Byte fuer Byte gleich war - sie aendert sich nur mit
// dem stuendlichen Workflow. Gleicher Text -> gleiches Objekt bleibt stehen
// (Merker, die am Datenstand haengen, bleiben gueltig), kein neues Parsen.
let _priceDataText=null;
async function fetchPriceData(){
  DATA_LIVE_OK.price=false;
  let neu=false;
  try{
    const res=await fetch(DATA_BASE+'price_data.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'});
    if(res.ok){
      const txt=await res.text();
      if(PRICE_DATA_FEED&&txt===_priceDataText)DATA_LIVE_OK.price=true;
      else{const d=JSON.parse(txt);if(d&&typeof d==='object'&&!Array.isArray(d)){PRICE_DATA_FEED=d;_priceDataText=txt;DATA_LIVE_OK.price=true;neu=true;}}
    }
  }catch(e){}
  priceDataLastFetch=Date.now();
  return neu;
}
// ⚠ Nach dem Preis-Feed EINMAL aufzeichnen. Seit SCORE_MODEL_VERSION 13 wirkt
// die Marktrelevanz wirklich, der Preis-Feed veraendert im Modus normalized
// also jeden Score - und scoreHistAufzeichenbar() verweigert die Aufzeichnung
// so lange, bis er da ist. Ohne diesen Aufruf bekaeme der Tag ueberhaupt
// keinen Eintrag mehr, weil fetchPriceData ausserhalb von
// bootFetchScoreFeeds laeuft und kein save() nach sich zieht.
function autoFetchPriceData(){fetchPriceData().then(neu=>{
  // Seit 2026-09-25 haengt der 1D-Trend (Score) an diesen Kerzen.
  try{if(typeof nachPreisFeed==='function')nachPreisFeed();}catch(e){}
  checkPriceAlerts();try{recordScoreHist();}catch(e){}
  // Unveraenderter Inhalt: neu zeichnen nur auf dem Dashboard - nur dort steht
  // der Abrufzeitpunkt ("Updated HH:MM", Movers/Live Data). Sonst war es ein
  // zweiter, identischer Aufbau der gerade geoeffneten Seite.
  if(neu||curPage==='dash')rerenderBald();});}
// ── FINANZ-SCHLAGZEILEN (news_data.json) ──────────────────────────
// Nutzer-Wunsch 2026-08-06: eigene Dashboard-Karte ganz rechts mit den
// neusten Finanz-Schlagzeilen (Fed-Reden, Geopolitik/Oel, Index-Ausblick,
// ...). Reine Anzeige, KEIN Score-Einfluss - wie price_data ein einfacher,
// eigenstaendiger JSON-Fetch (kein Teil von bootFetchScoreFeeds()). Quelle
// ist Marketaux (Workflow-Schritt "Fetch financial news headlines", nur
// Keyword-Suche auf die in der App gelisteten Assets/Makro-Themen zugeschnitten
// - Grundsatz "nur nuetzliche Daten ziehen"). Ohne konfigurierten
// MARKETAUX_API_KEY-Secret bleibt news_data.json leer/fehlt - die Karte zeigt
// dann ehrlich einen leeren Zustand statt erfundener Schlagzeilen (Grundsatz
// "nie schaetzen").
let NEWS_DATA=null;
function fetchNewsData(){
  return fetch(DATA_BASE+'news_data.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'})
    .then(r=>r.ok?r.json():null)
    .then(d=>{
      if(d&&typeof d==='object'&&Array.isArray(d.headlines)){NEWS_DATA=d;DATA_LIVE_OK.news=true;newsZusammen();}
      else DATA_LIVE_OK.news=false;
    }).catch(()=>{DATA_LIVE_OK.news=false;});
}
// ── NEWS-ARCHIV BEI BEDARF (seit 2026-11-19, VERSION-CHECK-767) ──
// Nutzer: "Du kannst bestimmt noch andere Sachen in externe Ordner verschieben die erst bei Bedarf
// geladen werden und nicht in den Score gehen". news_data.json traegt seit 767 nur die letzten 30 h
// (Feld "ab"); den vollen Bestand (news_archiv.json) holt die App erst, wenn eine Ansicht aeltere
// Schlagzeilen braucht: Dashboard-Karte Woche/Monat, News-Tab, Kalendertage vor "ab".
// Ohne "ab" (Datei aus der Zeit davor) ist news_data.json selbst vollstaendig - nichts nachzuladen.
let NEWS_ARCHIV=null,newsArchivVersprechen=null;
function newsVollstaendig(){return !!(NEWS_DATA&&(!NEWS_DATA.ab||NEWS_DATA.archivDa));}
function newsZusammen(){
  if(!NEWS_ARCHIV||!NEWS_DATA||!Array.isArray(NEWS_DATA.headlines))return;
  const m=new Map();NEWS_ARCHIV.forEach(h=>{if(h&&h.u)m.set(h.u,h);});NEWS_DATA.headlines.forEach(h=>{if(h&&h.u)m.set(h.u,h);});
  NEWS_DATA.headlines=[...m.values()];NEWS_DATA.archivDa=true;
}
function holeNewsArchiv(){
  if(newsVollstaendig())return Promise.resolve(false);
  if(NEWS_ARCHIV){newsZusammen();mergeNewsAi();return Promise.resolve(true);}
  if(newsArchivVersprechen)return newsArchivVersprechen;
  // In der Startphase (News-Karte auf dem Dashboard zaehlt auch Woche/Monat) erst nach 8 s - die
  // Score-Feeds sollen die Leitung beim Start fuer sich haben.
  const warte=Math.max(0,8000-performance.now());
  newsArchivVersprechen=new Promise(res=>setTimeout(res,warte))
    .then(()=>fetch(DATA_BASE+'news_archiv.json?t='+Math.floor(Date.now()/3e5),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS)}))
    .then(r=>r.ok?r.json():null)
    .then(d=>{if(d&&Array.isArray(d.headlines)){NEWS_ARCHIV=d.headlines;newsZusammen();mergeNewsAi();return true;}return false;})
    .catch(()=>false).finally(()=>{newsArchivVersprechen=null;});
  return newsArchivVersprechen;
}
// Ansicht braucht aeltere Schlagzeilen: Archiv holen und die aktuelle Seite neu zeichnen.
// 769: auf der Asset-Seite KEIN Neuaufbau (check/performance.js D: "Asset-Seite 2x aufgebaut", CI 769) -
// dort tauscht newsArchivDa (js/main.js) nur die News-Karte; sonst wie bisher rerenderBald.
// 770b: Rueckruf NUR bei der echten Ankunft. Liegt das Archiv schon vor, wird nur zusammengefuehrt -
// sonst rief newsArchivDa -> newsForAsset -> newsArchivFuer -> (Archiv im Speicher, sofort "ok") ->
// newsArchivDa ... endlos (Microtask-Schleife, Seite eingefroren; gemessen: check/zurueck.js hing, wenn
// news_data.json fehlte und das Archiv schon da war).
function newsArchivFuer(seite){
  if(newsVollstaendig())return;
  if(NEWS_ARCHIV){newsZusammen();mergeNewsAi();return;}
  holeNewsArchiv().then(ok=>{if(!ok)return;try{if(typeof window.newsArchivDa==='function'&&window.newsArchivDa(seite))return;}catch(e){}rerenderBald(seite);});
}
// ── KI-EINORDNUNG DER NACHRICHTEN (news_ai.json) ──────────────────
// Nutzer-Wunsch 2026-09-08: "eine kostenlose Loesung die aber ueber ki
// laeuft ... alle Nachrichten zieht und das automatisch zusammenfasst und
// auswertet".
//
// ⚠ WARUM EINE ZWEITE DATEI und nicht news_data.json selbst: der stuendliche
// Workflow schreibt news_data.json komplett neu. Jede Einordnung, die dort
// hineingeschrieben wuerde, waere eine Stunde spaeter weg. news_ai.json wird
// deshalb GETRENNT gefuehrt und beim Laden ueber die Adresse der Meldung
// zusammengefuehrt - beide Seiten koennen unabhaengig voneinander erneuert
// werden, ohne sich zu ueberschreiben.
//
// Gefuellt wird sie von einer GEPLANTEN CLAUDE-SITZUNG (Routine), nicht von
// der API: die laeuft ueber das Abo des Nutzers und kostet damit nichts pro
// Meldung. Faellt ein Lauf aus, bleibt der letzte Stand stehen und die App
// zeigt an, von wann er ist - erfunden wird nichts.
let NEWS_AI=null;
function fetchNewsAi(){
  return fetch(DATA_BASE+'news_ai.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'})
    .then(r=>r.ok?r.json():null)
    .then(d=>{
      if(d&&typeof d==='object'&&d.items&&typeof d.items==='object'){NEWS_AI=d;mergeNewsAi();return true;}
      return false;
    }).catch(()=>false);
}
// Die Einordnung an die Meldungen heften. Schluessel ist die Adresse (u) -
// sie ist stabil, waehrend sich Titel und Reihenfolge zwischen zwei Laeufen
// aendern koennen.
// ⚠ Eine vorhandene Zuordnung aus dem Workflow wird NICHT ueberschrieben:
// die Stichwort-Regeln sind bei explizit genannten Laendern zuverlaessig, und
// zwei Quellen fuer dasselbe Feld duerfen sich nicht gegenseitig verdraengen.
// Ergaenzt wird nur, was leer war - plus die Bewertung, die es vorher gar
// nicht gab.
function mergeNewsAi(){
  if(!NEWS_AI||!NEWS_DATA||!Array.isArray(NEWS_DATA.headlines))return 0;
  let n=0;
  NEWS_DATA.headlines.forEach(h=>{
    const e=h&&h.u&&NEWS_AI.items[h.u];
    if(!e)return;
    if(Array.isArray(e.a)&&e.a.length&&!(Array.isArray(h.a)&&h.a.length)){h.a=e.a.slice();h.aiA=true;}
    if(e.sum){h.sum=String(e.sum);n++;}
    if(Array.isArray(e.tg)&&e.tg.length&&!(Array.isArray(h.tg)&&h.tg.length))h.tg=e.tg.slice();
    // Notiz-Vorschlag der Routine (Nutzer-Wunsch 2026-09-08). Wird nur
    // durchgereicht, nicht ausgewertet - die Entscheidung trifft der Nutzer
    // mit einem Klick (newsNoteAnnehmen).
    if(e.note&&typeof e.note==='object')h.note=e.note;
  });
  return n;
}
function autoFetchNewsData(){fetchNewsData().then(()=>fetchNewsAi()).then(()=>rerenderBald('dash'));}
// Risk-On/Risk-Off-Index aus echten Marktpreisen (VIX, Gold, AUD/USD,
// USD/JPY - Workflow-Schritt "Build Risk-On/Risk-Off index from market data",
// dort steht die volle Methodik samt Begruendung). Nutzer-Wunsch
// 2026-08-12: ersetzt NUR die automatische RISK-ON/RISK-OFF/NEUTRAL-Einstufung
// in riskSentimentWidgetHtml() (Dashboard-Karte "Risk Sentiment"), nicht
// riskOnOffState() selbst (bleibt fuer Aurora-Faerbung/daily_bias-Widget die
// bestehende Quelle - CLAUDE.md-Dual-Source-Lehre: zwei Anzeigen duerfen sich
// nicht denselben Wert aus verschiedenen Quellen zuschreiben, ohne dass klar
// ist, welche fuehrt). Eigenstaendiger Fetch wie news_data.json, kein Teil von
// bootFetchScoreFeeds() (rein display-only, kein Score-Einfluss). Ohne
// erfolgreichen Workflow-Lauf bleibt risk_index.json leer/fehlt - die Karte
// zeigt dann ehrlich "kein Live-Wert" statt eines geratenen Ersatzes.
let RISK_INDEX_DATA=null;
function fetchRiskIndexData(){
  return fetch(DATA_BASE+'risk_index.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'})
    .then(r=>r.ok?r.json():null)
    .then(d=>{
      if(d&&typeof d==='object'&&d.value!=null){RISK_INDEX_DATA=d;DATA_LIVE_OK.risk=true;}
      else DATA_LIVE_OK.risk=false;
    }).catch(()=>{DATA_LIVE_OK.risk=false;});
}
function autoFetchRiskIndex(){fetchRiskIndexData().then(()=>rerenderBald('dash'));}
// Kurze relative Zeitangabe ("12m"/"3h"/"2d") fuer Schlagzeilen-Zeitstempel -
// feiner als der bestehende daysUntil() (Tages-Granularitaet), da News-
// Zeitstempel minuten-/stundenaktuell sind.
function relTime(iso){
  const t=new Date(iso).getTime();if(!isFinite(t))return'';
  const m=Math.round((Date.now()-t)/60000);
  if(m<1)return'now';
  if(m<60)return m+'m';
  const h=Math.round(m/60);if(h<24)return h+'h';
  return Math.round(h/24)+'d';
}
// Letzter verfuegbarer Punkt einer Preis-Zeitreihe + %-Veraenderung zum
// letzten verfuegbaren Punkt DAVOR (nicht zwingend "gestern" im Kalendersinn -
// an Wochenenden/Feiertagen wird wie beim Bond-Feed der letzte verfuegbare
// Vortageswert genommen). bias folgt direkt dem Vorzeichen der Veraenderung
// (positiv = bullish, negativ = bearish, wie ueberall sonst in der App).
// 811 (Nutzer-Foto 2026-11-23: S&P 500, Nasdaq, NVIDIA "0.0000 (0.00%)" im Dashboard): der Datenlauf traegt fuer
// Tage ohne neuen Kurs (Wochenende, Montag vor Handelsbeginn) eine KOPIE des letzten Schlusses ein - gemessen:
// SP500 21./22./23.11. identisch 6910.39 / 7150.39 / 7198.67 / 6882.66. Fuer jede Veraenderung zaehlt deshalb der
// letzte ECHTE Handelstag: angehaengte, in allen Feldern gleiche Kopien am Ende fallen weg.
function ohneKopienAmEnde(series){
  if(!Array.isArray(series))return series;
  let n=series.length;
  const gleich=(a,b)=>a&&b&&a.length===b.length&&a.slice(1).every((v,i)=>+v===+b[i+1]);
  while(n>2&&gleich(series[n-1],series[n-2]))n--;
  return n===series.length?series:series.slice(0,n);
}
function priceChangeInfo(series){
  series=ohneKopienAmEnde(series);
  if(!Array.isArray(series)||!series.length)return null;
  const latestEntry=series[series.length-1];
  if(!latestEntry)return null;
  const price=Number(latestEntry[1]);
  if(!isFinite(price))return null;
  const prevEntry=bondPick(series.slice(0,-1),isoMinusDays(latestEntry[0],1));
  if(!prevEntry)return{price,date:latestEntry[0],prevDate:null,changePct:null,changeAbs:null,bias:'neu'};
  const prevPrice=Number(prevEntry[1]);
  if(!isFinite(prevPrice)||!prevPrice)return{price,date:latestEntry[0],prevDate:null,changePct:null,changeAbs:null,bias:'neu'};
  const changePct=(price-prevPrice)/prevPrice*100;
  const changeAbs=price-prevPrice;
  const bias=changePct>0.001?'bull':changePct<-0.001?'bear':'neu';
  return{price,date:latestEntry[0],prevDate:prevEntry[0],changePct,changeAbs,bias};
}
// Fuer eine Einzel-Waehrung/Non-FX-Asset (eigene Preisrichtung, invert schon
// angewandt) bzw. fuer ein FX-Paar (synthetischer Kreuzkurs).
function assetTickerInfo(id){return priceChangeInfo(priceSeriesFor(id));}
function pairTickerInfo(base,quote){return priceChangeInfo(resolvePairPriceSeries(base,quote));}
// Die 28 "kanonischen" FX-Kreuzpaare (8 ueber 2) in Marktkonvention - welche
// Waehrung Basis/Kurs ist, richtet sich nach dieser festen Prioritaet (z.B.
// EUR/USD statt USD/EUR, USD/JPY statt JPY/USD), damit nicht beide Richtungen
// (die nur spiegelverkehrt dieselbe Bewegung waeren) doppelt auftauchen.
const FX_PAIR_PRIORITY=['EUR','GBP','AUD','NZD','USD','CAD','CHF','JPY'];
function canonicalFxPairs(){
  const out=[];
  for(let i=0;i<FX_PAIR_PRIORITY.length;i++)for(let j=i+1;j<FX_PAIR_PRIORITY.length;j++)out.push([FX_PAIR_PRIORITY[i],FX_PAIR_PRIORITY[j]]);
  return out;
}
// Preis-Info fuer eine Set-ups-/Carry-/Watchlist-Zeile: "pair" parst den
// Namen ("EUR/USD" -> base/quote), "asset" nutzt die ID direkt.
function tickerInfoForItem(kind,idOrName){
  if(kind==='pair'){
    const parts=(idOrName||'').split('/');
    if(parts.length!==2)return null;
    return pairTickerInfo(parts[0],parts[1]);
  }
  return assetTickerInfo(idOrName);
}
// Wiederverwendbarer Live-Ticker-Chip: Preis + %-Veraenderung seit dem
// letzten verfuegbaren Vortageswert, eingefaerbt nach Vorzeichen (positiv =
// bullish, negativ = bearish - dieselben Bias-Farben wie ueberall sonst).
// Erscheint ueberall, wo ein FX-Paar oder ein Non-FX-Asset in einer Zeile/
// Karte steht (Set-ups, Carry, Dashboard-Watchlist, Non-FX-Detailkopf).
function tickerChipHtml(info){
  if(!info)return'';
  const col=BC[info.bias];
  // Pfeil traegt die Richtung, kein zusaetzliches "+" (2026-11-13: war doppelt und
  // uneinheitlich - "▲ +0.11%" aber "▼ 0.01%"; kostete in den Set-ups bei 390 px die Breite).
  const pctTxt=info.changePct==null?'':(info.changePct>0?'▲ ':info.changePct<0?'▼ ':'· ')+Math.abs(info.changePct).toFixed(2)+'%';
  return`<span class="ticker-chip" style="color:${col};border-color:${col}44;background:${col}14" title="Live price, updates every 10 min${info.prevDate?' · vs. '+fmtDayHdr(info.prevDate):''}">${fmtPriceTick(info.price)}${pctTxt?`<span class="ticker-chip-pct">${pctTxt}</span>`:''}</span>`;
}
// Die groessten FX-Gewinner/-Verlierer seit dem letzten verfuegbaren
// Vortageswert (fuer die "Biggest Movers FX"-Dashboard-Karte) - getrennt nach
// Vorzeichen statt einer gemischten Rangliste nach reinem Betrag, damit z.B.
// ein einzelner grosser Ausreisser nicht alle Verlierer aus der Liste drueckt.
function computeFxMovers(n){
  n=n||2;
  const all=canonicalFxPairs().map(([base,quote])=>{
    const info=pairTickerInfo(base,quote);
    if(!info||info.changePct==null)return null;
    return{base,quote,name:base+'/'+quote,...info};
  }).filter(Boolean);
  // Auf Top 2 statt Top 4 gekuerzt (Nutzer-Wunsch 2026-07-28, tech-design-
  // Skill): dieses Widget fuellt jetzt eine schmale Luecke in der unteren
  // Zeile neben "Notifications" statt einer eigenen vollen Kartenzeile -
  // 2+2 echte Eintraege reichen dafuer und passen ohne das iPad-Layout zu
  // sprengen (kein erfundener Inhalt, nur weniger Zeilen derselben echten
  // Rangliste).
  const gainers=all.filter(m=>m.changePct>0).sort((a,b)=>b.changePct-a.changePct).slice(0,n);
  const losers=all.filter(m=>m.changePct<0).sort((a,b)=>a.changePct-b.changePct).slice(0,n);
  return{gainers,losers};
}
// Zeitreihe eines Assets in "eigener Richtung" (invert angewandt) - das ist
// direkt die Linie fuer den Einzel-Asset-Chart (Waehrung ODER Non-FX-Asset).
// Ein Eintrag ist [Datum, Close] oder - seit 2026-09-13 fuer jeden neu
// geschriebenen Tag - [Datum, Close, Open, High, Low]. Die vier Zusatzfelder
// sind das, was die Kerzen ihre Dochte zeichnen laesst (siehe tagesKerzen in
// main.js); alles andere liest weiterhin nur e[1] und merkt nichts davon.
function priceSeriesFor(id){
  const p=PRICE_DATA_FEED&&PRICE_DATA_FEED[id];
  if(!p||!Array.isArray(p.series)||!p.series.length)return null;
  return reiheInRichtung(p.series,p.invert);
}
// ── ALTE KERZEN BEI BEDARF (price_ohlc.json, seit 2026-11-16) ──────────────
// Nutzer 2026-11-16: "Es werden ja nur die letzt 100 Tage oder so an Preis
// gebraucht fuer Score der Rest kann ja in eine andere Datei und bei Bedarf
// geladen werden". price_data.json lag bei 896/900 KB und waere aufs volle
// 1100-Punkte-Fenster auf 1167 KB gewachsen. Gemessen: 100 Tage reichen nicht
// (Marktrelevanz braucht >= 5 Release-Tage je Indikator), der Score braucht
// aber nur den SCHLUSS. Seitdem (tools/kerzen-auslagern.mjs):
//   price_data.json  Schluss jedes Tages, Open/High/Low nur die letzten 183 Tage
//   price_ohlc.json  Open/High/Low davor - laedt erst, wenn ein Chart dorthin zeigt
// ⚠ NUR fuer die Darstellung (priceSeriesAnzeige -> preisReiheLang, Trades).
// priceSeriesFor() bleibt ohne Archiv: sonst haengen Score und 1D-Trend davon
// ab, ob jemand einen langen Chart geoeffnet hat. Gemessen beim Umbau: alle
// 38 Scores + Marktrelevanz identisch, 1D-ATR bei 7 Assets ~1e-4 relativ
// verschoben (Punkte und Richtung gleich).
let PRICE_OHLC=null,_kerzenVersprechen=null,kerzenArchivFehler=false;
const _kerzenMerk=new Map();
function ladeKerzenArchiv(){
  if(PRICE_OHLC)return Promise.resolve(PRICE_OHLC);
  if(_kerzenVersprechen)return _kerzenVersprechen;
  _kerzenVersprechen=fetch(DATA_BASE+'price_ohlc.json?t='+Date.now(),{signal:AbortSignal.timeout(FEED_TIMEOUT_MS),cache:'no-store'})
    .then(r=>r.ok?r.json():null)
    .then(d=>{if(d&&d.assets&&typeof d.assets==='object'){PRICE_OHLC=d.assets;kerzenArchivFehler=false;_kerzenMerk.clear();}else kerzenArchivFehler=true;})
    .catch(()=>{kerzenArchivFehler=true;})
    .then(()=>{_kerzenVersprechen=null;try{rerenderBald();}catch(e){}return PRICE_OHLC;});
  return _kerzenVersprechen;
}
// Grenze wie in tools/kerzen-auslagern.mjs (KERZEN_TAGE): davor stehen in
// price_data.json nur Schluesse. ⚠ NICHT aus der Reihe ablesen (erster Tag mit
// Kerze): einzelne juengere Tage ohne Kerze (Quelle lieferte kein Hoch/Tief)
// hielten die Grenze sonst falsch fest - gemessen: GOLD lud bei 3M das Archiv.
const KERZEN_TAGE=183;
function kerzenAb(id){
  const s=PRICE_DATA_FEED&&PRICE_DATA_FEED[id]&&PRICE_DATA_FEED[id].series;
  if(!Array.isArray(s)||!s.length)return null;
  const ab=new Date(Date.now()-KERZEN_TAGE*864e5).toISOString().slice(0,10);
  return s[0][0]<ab?ab:null;
}
// Zeigt ein Chart ab `von` (YYYY-MM-DD, null = ganze Reihe) vor diese Grenze,
// und ist das Archiv noch nicht da? Dann laden (einmal je Sitzung).
function kerzenArchivBei(id,von){
  if(PRICE_OHLC||kerzenArchivFehler)return false;
  const ab=kerzenAb(id);
  if(!ab||(von&&von>=ab))return false;
  ladeKerzenArchiv();
  return true;
}
function priceSeriesAnzeige(id){
  const p=PRICE_DATA_FEED&&PRICE_DATA_FEED[id];
  if(!p||!Array.isArray(p.series)||!p.series.length)return null;
  const a=PRICE_OHLC&&PRICE_OHLC[id];
  if(!Array.isArray(a)||!a.length)return reiheInRichtung(p.series,p.invert);
  const m=_kerzenMerk.get(id);
  if(m&&m.s===p.series&&m.a===a)return m.r;
  const k=new Map(a.map(e=>[e[0],e]));
  const roh=p.series.map(e=>{
    if(!Array.isArray(e)||e.length>=5)return e;
    const x=k.get(e[0]);return x?[e[0],e[1],x[1],x[2],x[3]]:e;
  });
  const r=reiheInRichtung(roh,p.invert);
  _kerzenMerk.set(id,{s:p.series,a,r});
  return r;
}
function reiheInRichtung(series,invert){
  const p={series};
  if(!invert)return p.series;
  // ⚠ BEIM KEHRWERT TAUSCHEN HOCH UND TIEF DIE ROLLE. USD/JPY steht als
  // "invert" in der Datei, weil der Kurs FAELLT, wenn der Yen staerker wird.
  // Der Tageshoechstkurs von USD/JPY ist also der TIEFSTE Yen-Kurs des Tages.
  // Ohne dieses Tauschen zeichnete die Kerze ein Hoch unter ihrem eigenen
  // Koerper - ein Docht, der nach innen zeigt.
  return p.series.map(e=>{
    if(!e[1])return null;
    const c=1/e[1];
    const o=Number(e[2]),h=Number(e[3]),l=Number(e[4]);
    if(isFinite(o)&&isFinite(h)&&isFinite(l)&&o&&h&&l)return[e[0],c,1/o,1/l,1/h];
    return[e[0],c];
  }).filter(Boolean);
}
// Synthetischer Cross-Kurs zweier Waehrungen aus ihren (nicht invertierten)
// USD-Kursen: base_in_usd / quote_in_usd (exakt, da beide auf denselben
// Zeitpunkt/USD referenzieren) - nur fuer FX-Waehrungenpaare sinnvoll.
function pairPriceSeries(base,quote){
  const bp=PRICE_DATA_FEED&&PRICE_DATA_FEED[base],qp=PRICE_DATA_FEED&&PRICE_DATA_FEED[quote];
  if(!bp||!qp||!Array.isArray(bp.series)||!Array.isArray(qp.series))return null;
  const bInUsd=e=>bp.invert?(e?1/e:null):e;
  const qInUsd=e=>qp.invert?(e?1/e:null):e;
  const qMap={};qp.series.forEach(e=>{qMap[e[0]]=e[1];});
  const out=[];
  bp.series.forEach(e=>{
    const qv=qMap[e[0]];if(qv==null)return;
    const bU=bInUsd(e[1]),qU=qInUsd(qv);
    if(bU==null||qU==null||!qU)return;
    out.push([e[0],bU/qU]);
  });
  return out.length?out:null;
}
// Kompakte, kursgerechte Nachkommastellen: BTC/Indizes ohne Nachkommastellen,
// Rohstoffe mit 2, FX-Paare mit 4.
function fmtPriceTick(v){
  const a=Math.abs(v);
  if(a>=1000)return v.toFixed(0);
  if(a>=10)return v.toFixed(2);
  return v.toFixed(4);
}
// Rendite-Aenderung fuer die Market-Watch-Dashboard-Karte (Nutzer-Wunsch
// 2026-07-25) - dieselbe Quelle/Rechnung wie applyBondDataFeed() (bondPick,
// Vergleich zum letzten verfuegbaren Vortageswert), nur als reine Anzeige
// ohne Bias-/Score-Nebenwirkung. change ist in Prozentpunkten (pp), nicht
// Prozent-vom-Kurs - bei Renditen ist das die uebliche Angabe.
// ── Asset-Strength-Karte (frueher fest auf die 8 FX-Majors beschraenkt,
// Nutzer-Wunsch 2026-07-27: "soll jetzt eine Asset Karte werden") - frei
// waehlbare Assets statt hartcodiert FX, max. 9, Konfig ueber ein Zahnrad
// wie bei Market Watch (dasselbe Toggle-Grid-Muster, SB_CATS-gruppiert).
// w.ccyAssets leer/fehlend -> Fallback auf die 8 FX-Majors (unveraendertes
// Verhalten fuer alle bestehenden Dashboards ohne eigene Konfiguration).
const CCY_MAX_ASSETS=9;
function ccyAllOptions(){
  return SB_CATS.map(c=>({l:c.l,opts:c.ids.filter(id=>syms.some(s=>s.id===id)).map(id=>({key:id,label:(syms.find(s=>s.id===id)||{}).name||id}))})).filter(g=>g.opts.length);
}
let _ccyEditWidgetId=null;
function openCcyCfgM(widgetId){_ccyEditWidgetId=widgetId;renderCcyCfgBody();openM('mCcyCfg');}
function renderCcyCfgBody(){
  const w=widgets.find(x=>x.id===_ccyEditWidgetId);const body=document.getElementById('ccyCfgBody');
  if(!w||!body)return;
  const sel=new Set(w.ccyAssets&&w.ccyAssets.length?w.ccyAssets:FX);
  const groups=ccyAllOptions();
  const cnt=sel.size;
  body.innerHTML=`<div style="font-size:var(--fs-xs);color:var(--t3);margin-bottom:8px">${cnt}/${CCY_MAX_ASSETS} selected</div>`+groups.map(g=>`
    <div class="dw-notes-sub" style="margin-top:10px">${escH(g.l)}</div>
    <div class="mw-cfg-grid">${g.opts.map(o=>`<button class="btn mw-cfg-opt${sel.has(o.key)?' on':''}" onclick="toggleCcyAsset('${o.key}')" ${(!sel.has(o.key)&&cnt>=CCY_MAX_ASSETS)?'disabled title="Maximum 9 assets - remove one first"':''}>${sel.has(o.key)?'✓ ':''}${escH(o.label)}</button>`).join('')}</div>`).join('');
}
function toggleCcyAsset(id){
  const w=widgets.find(x=>x.id===_ccyEditWidgetId);if(!w)return;
  let list=w.ccyAssets&&w.ccyAssets.length?[...w.ccyAssets]:[...FX];
  if(list.includes(id))list=list.filter(k=>k!==id);
  else{if(list.length>=CCY_MAX_ASSETS)return;list=[...list,id];}
  pushU();w.ccyAssets=list;
  renderCcyCfgBody();save();renderDash();
}
// Zeigt sichtbar an, wann zuletzt versucht wurde, Actual-Werte von Forex
// Factory zu laden (bei jedem Seitenaufruf + jedem Refresh-Klick) - als
// Bestätigung, dass die Abfrage nicht nur stündlich passiert.
function updFFLastUpd(){
  const el=document.getElementById('ffLastUpd');if(!el)return;
  const last=localStorage.getItem('fxpro_ff_last');
  if(!last){el.textContent='';return;}
  const d=new Date(last);
  const time=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const ok=localStorage.getItem('fxpro_ff_lastok')!=='0';
  el.textContent=(ok?'Last updated: ':'Last attempt (error): ')+time;
  DATA_LIVE_OK.calendar=ok;
}


export {
  IND_DATA_FEED,fetchIndData,indResearchEntry,indResearchSource,applyIndDataFeed,BOND_INDS,BOND_DATA_FEED,fetchBondData,applyRealzinsFeed,realzinsReihe,applyGlobalYieldsFeed,globalYieldsReihe,GLOBAL_YIELDS_PKT,GLOBAL_YIELDS_EMA,applyGasFuenfJFeed,gasFuenfJahreReihe,ohneKopienAmEnde,fetchBtcScore,applyBtcScoreFeed,
  isoMinusDays,BOND_SMA_FAST,BOND_SMA_SLOW,BOND_DEAD_BAND,bondSma,bondPick,fmtYield,applyBondDataFeed,
  PRICE_DATA_FEED,priceDataLastFetch,fetchPriceData,autoFetchPriceData,NEWS_DATA,fetchNewsData,autoFetchNewsData,holeNewsArchiv,newsArchivFuer,newsVollstaendig,NEWS_AI,fetchNewsAi,mergeNewsAi,RISK_INDEX_DATA,
  fetchRiskIndexData,autoFetchRiskIndex,relTime,priceChangeInfo,assetTickerInfo,pairTickerInfo,FX_PAIR_PRIORITY,canonicalFxPairs,
  tickerInfoForItem,tickerChipHtml,computeFxMovers,priceSeriesFor,priceSeriesAnzeige,ladeKerzenArchiv,kerzenArchivBei,kerzenAb,pairPriceSeries,fmtPriceTick,CCY_MAX_ASSETS,ccyAllOptions,
  _ccyEditWidgetId,openCcyCfgM,renderCcyCfgBody,toggleCcyAsset,updFFLastUpd,
  REALZINS_PKT,ZEILE_PKT,BTC_SCORE_HOCH,BTC_SCORE_TIEF,
};
// Kompatibilitaets-Bruecke: openCcyCfgM/toggleCcyAsset per inline onclick=/
// onchange=/... im generierten HTML aufgerufen; applyIndDataFeed/
// applyBondDataFeed werden zusaetzlich von check/score.js direkt per
// page.evaluate() als globaler Name aufgerufen (siehe docs/module-split.md).
// ⚠ indFeedSicht() ist eine reine PRUEF-Sicht fuer check/display.js: sie
// beantwortet die Frage "welcher Indikator findet im Feed KEINE Reihe?".
// IND_DATA_FEED selbst bleibt bewusst modul-intern (ein `let`, das die
// Bruecke ohnehin nur einmal einfrieren wuerde). Anlass: der Nutzer hat
// dreimal denselben Indikator gemeldet (AUD GDP), weil ein Namensunterschied
// den Feed-Abgleich still ins Leere laufen liess - ohne Waechter faellt so
// etwas erst dem Nutzer auf.
function indFeedSicht(){
  const out=[];
  if(!IND_DATA_FEED)return out;
  syms.forEach(c=>{
    const feed=IND_DATA_FEED[macroCcyFor(c.id)];
    if(!feed)return;
    (c.rubrics||[]).forEach(rub=>(rub.indicators||[]).forEach(ind=>{
      const f=feedEntryFor(feed,ind.name);
      // kand = wie viele Feed-Reihen tragen denselben kanonischen Namen?
      // 0 -> die Quelle fuehrt diesen Indikator fuer diese Waehrung gar nicht
      //      (z.B. NZD PPI) - eine ehrliche Luecke, kein Fehler.
      // 1 -> muss treffen, sonst ist eine Reihe still verlorengegangen.
      // >1 -> mehrdeutig; feedEntryFor ordnet dann BEWUSST nichts zu, aber
      //      genau das muss auffallen statt lautlos zu passieren.
      const kn=kanonIndName(ind.name);
      const kand=Object.keys(feed).filter(k=>!k.startsWith('_')&&kanonIndName(k)===kn).length;
      out.push({sym:c.id,name:ind.name,treffer:!!f,kand,
        wert:f?(f.actual!=null):null,
        hist:(ind.chartHist&&ind.chartHist.length)||0});
    }));
  });
  return out;
}
// Pruef-Sicht fuer check/news.js: hat die KI-Einordnung die Meldungen
// wirklich erreicht? NEWS_DATA/NEWS_AI bleiben modul-intern (mutable let).
function newsAiSicht(){
  const h=(NEWS_DATA&&NEWS_DATA.headlines)||[];
  const bsp=h.find(x=>x&&x.sum);
  return {
    aiGeladen:!!NEWS_AI,
    aiEintraege:NEWS_AI?Object.keys(NEWS_AI.items||{}).length:0,
    aiStand:NEWS_AI?(NEWS_AI.updated||null):null,
    meldungen:h.length,
    mitEinordnung:h.filter(x=>x&&x.sum).length,
    mitAsset:h.filter(x=>x&&Array.isArray(x.a)&&x.a.length).length,
    durchKiZugeordnet:h.filter(x=>x&&x.aiA).length,
    // Alle Asset-Ids, die die Routine vergeben hat - der Waechter prueft sie
    // gegen die echten Assets. Eine erfundene Id wuerde die Meldung unter
    // einer Waehrung einsortieren, die es nicht gibt.
    aiAssetIds:NEWS_AI?[...new Set(Object.values(NEWS_AI.items||{})
      .flatMap(e=>Array.isArray(e&&e.a)?e.a:[]))]:[],
    // Laengste Einordnung - eine zu lange Zeile sprengt die Meldung.
    maxSumLen:NEWS_AI?Object.values(NEWS_AI.items||{})
      .reduce((m,e)=>Math.max(m,String((e&&e.sum)||'').length),0):0,
    beispiel:bsp?{t:String(bsp.t||'').slice(0,70),a:bsp.a,sum:bsp.sum}:null
  };
}
if(typeof window!=='undefined')Object.assign(window,{openCcyCfgM,toggleCcyAsset,applyIndDataFeed,applyBondDataFeed,indFeedSicht,newsAiSicht});
