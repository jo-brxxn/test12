'use strict';
// ── KALENDER-EVENT ↔ SCORE-INDIKATOR: die Namensmuster ──────────────────
// Am 2026-10-06 unveraendert aus js/main.js hierher verschoben. Anlass: der
// Kalender soll die kommenden 3 Monate tragen (Nutzer 2026-10-06, per
// Rueckfrage "High/Medium + Score-Indikatoren"). Welche Low-Events einen
// Score-Indikator betreffen, muss der Kalender-Workflow
// (.github/workflows/update-ff-calendar.yml) dafuer GENAU so entscheiden wie
// die App - eine abgeschriebene zweite Liste im Workflow liefe beim naechsten
// neuen Indikator still auseinander. Deshalb laden beide diese Datei.
//
// ⚠ Nichts aus dem Browser anfassen (kein window/document/localStorage, kein
// Import aus main.js): Node laedt die Datei im Workflow direkt.
//
// Verknüpft die manuell gepflegten Indikatoren in den Rubriken "Interest
// Rates"/"Inflation"/"Labour Market" automatisch mit dem jüngsten
// passenden Kalender-Event (Actual/Forecast/Previous) - die Verwendung
// steht in js/main.js (findIndEventHistory, findIndNextEvent,
// applyResearchToCal, fetchFF) und js/score.js.
function mkIndMatcher(include,exclude){
  return name=>{
    const n=(name||'').toLowerCase();
    if(exclude&&exclude.some(re=>re.test(n)))return false;
    return include.some(re=>re.test(n));
  };
}
// Manche Indikatoren werden unter EINER Währung (v.a. EUR) von mehreren,
// methodisch verschiedenen nationalen Umfragen gemeldet (z.B. EU-Kommission
// "Consumer Confidence (Flash)" vs. deutsches "GfK Consumer Confidence" -
// beide unter "EUR" getaggt). Ein generisches Muster würde da leicht das
// falsche Barometer ziehen. "overrides" liefert pro Währung ein striktes,
// eindeutiges Muster; alle anderen Währungen (nur 1 Land je Währung, daher
// unkritisch) nutzen weiterhin das breite "fallback"-Muster. Wird matcher()
// ohne ccy aufgerufen (z.B. für die generelle High-Impact-Einstufung), wird
// breit über alle Muster geprüft.
function mkCcyIndMatcher(overrides,fallback){
  const fb=Array.isArray(fallback)?fallback:[fallback];
  return (name,ccy)=>{
    const n=(name||'').toLowerCase();
    if(ccy)return overrides[ccy]?overrides[ccy].test(n):fb.some(re=>re.test(n));
    return fb.some(re=>re.test(n))||Object.values(overrides).some(re=>re.test(n));
  };
}
// Retail Sales: ueberall den m/m-Release matchen, y/y ausschliessen - ausser
// bei CHF, wo die Schweiz (BFS) den Detailhandelsumsatz nur als y/y meldet
// (keine m/m-Reihe existiert). Gemeinsam von IND_EVENT_MATCHERS (Live-Bias-
// Sync) und CAL_RESEARCH_MATCHERS (Seed-Daten-Matching) genutzt.
// ⚠ 2026-10-07: "Control Group", "Ex Gas/Autos", "ex Fuel" sind Teilreihen
// desselben Releases mit eigenem Wert - derselbe Ausschluss wie im
// Indikator-Feed (update-ff-calendar.yml, RULES "Retail Sales").
function RETAIL_SALES_MATCHER(name,ccy){
  const n=(name||'').toLowerCase();
  // NZD (917): der Feed misst "Electronic Retail Card Spending MoM" (RULES im Workflow) - 0 von 19 Release-Tagen vorher
  if(ccy==='NZD'&&/^electronic retail card spending (mom|m\/m)$/.test(n.trim()))return true;
  if(!/retail sales/.test(n))return false;
  if(/core|inventories|ex auto|control|\bex[\s-]|ex fuel/.test(n))return false;
  if(ccy==='CHF')return true;
  // 2026-12-13 (Nutzer: Retail Sales EUR/GBP auf Year-over-Year "Ja genau, erledige"): Eurozone und UK nur die
  // Jahresrate des Gesamtwerts - "Retail Sales YoY" (TV) / "Retail Sales y/y" (FF); nicht German/Spanish/BRC/ex Fuel.
  if(ccy==='EUR'||ccy==='GBP')return /^retail sales (yoy|y\/y)$/.test(n.trim());
  return !/y\/y|yoy/.test(n);
}
const IND_EVENT_MATCHERS={
  'Central Bank Rate':mkIndMatcher([/^interest rate$/,/rate decision/,/interest rate decision/,/\bcash rate\b/,/bank rate/,/refinancing rate/,/overnight rate/,/policy rate/,/deposit facility/,/official cash rate/,/fed funds/]),
  // Der Headline-CPI heisst je nach Datenquelle "CPI" (Forex Factory) ODER
  // "Inflation Rate" (TradingView, z.B. bei CAD/EUR/CHF). Kern- und Teilmasse
  // (Core/Common/Median/Trimmed/Super, PPI/PCE, Inflationserwartungen, BoJ/
  // Tokyo, Services) werden ausgeschlossen, damit wirklich der Headline-Wert
  // gezogen wird und nicht versehentlich ein Kernmass.
  // "\bex[\s-]": JPY "Inflation Rate Ex-Food and Energy" ist ein Kernmass,
  // keine Headline (dieselbe Ausschlussregel wie EXCORE im Indikator-Feed).
  // 2026-11-07: ohne die bereinigte/unbereinigte Zweitfassung ("... s.a",
  // "... NSA"), die TradingView seit Okt. am SELBEN Tag fuehrt - wie RULES
  // im Indikator-Feed (check/feedregeln.js A2, Historie ausgezaehlt).
  'CPI (Headline)':mkIndMatcher([/\bcpi\b/,/inflation rate/],[/\bs\.a\b/,/\bnsa\b/,/core/,/common/,/median/,/trimmed/,/super/,/\bppi\b/,/\bpce\b/,/expectation/,/\bboj\b/,/tokyo/,/services/,/\bsppi\b/,/wage/,/rent/,/\bex[\s-]/]),
  // Kern-/Core-Inflation: "Core CPI", "Core Inflation Rate".
  // CAD: bewusst die BoC-Kennzahl "CPI-Median" statt der StatCan "Core
  // Inflation Rate" (CPIX) - nur die BoC-Masse liefern im Kalender einen
  // vollstaendigen Datensatz inkl. Forecast, sodass Actual/Forecast/Previous
  // alle drei aus dem Kalender kommen (CPIX hat dort keinen Forecast).
  // ⚠ JPY seit 2026-10-07 nur die LANDESWEITE Kernrate: der Indikator-Feed
  // fuehrt "National Core CPI" (Termine 21.05./18.06./23.07./20.08./17.09.),
  // das Muster traf aber auch "Tokyo Core CPI" (Monatsende) und die BoJ-
  // Kennzahl "BOJ Core CPI" (rund eine Woche spaeter) - an allen 6 gemessenen
  // Terminen dieser beiden lag kein Release der Reihe. Die Next-Spalte haette
  // nach jeder Landes-CPI den Tokioter Termin als bestaetigt gezeigt.
  // ⚠ CAD seit 917 (2026-12-15) wieder "Core Inflation Rate" wie der Feed (RULES im Workflow, Feed-Event "Core
  // Inflation Rate YoY"): das alte /median cpi/ traf TVs Titel "CPI Median YoY" nie (0 von 19 Release-Tagen).
  // AUD: der Feed misst den Trimmed Mean (Trading Economics "Core CPI");
  // FXStreet fuehrt genau diese Reihe als "Trimmed Mean CPI (YoY)".
  'Core CPI':mkCcyIndMatcher(
    {CAD:/core inflation rate/,JPY:/^(national )?core (cpi|inflation rate)\b/,AUD:/trimmed mean cpi|core inflation rate/},
    [/core cpi/,/core inflation rate/,/super core/]
  ),
  'PPI':mkIndMatcher([/\bppi\b/,/producer price/],[/core/,/services/,/import/,/export/,/input/,/\bex[\s-]/,/\btrade\b/]),
  'Core PPI':mkIndMatcher([/core ppi/,/core producer price/]),
  'PCE':mkIndMatcher([/\bpce\b/],[/core/]),
  'Core PCE':mkIndMatcher([/core pce/]),
  // Services-Inflation = Dienstleistungs-ERZEUGERPREISE (JPY: SPPI / Corporate
  // Services Price Index) - bewusst NICHT der Services-PMI.
  'Services Inflation':mkIndMatcher([/\bsppi\b/,/corporate services price/,/services producer price/,/^services ppi\b/]),   // 918: TV "Services PPI YoY" (JPY, seit 10/2026)
  'Unemployment Claims':mkIndMatcher([/unemployment claims/,/jobless claims/,/claimant count/],[/continuing/,/4-week|average/]),
  // NFP / Beschaeftigungsaenderung: "Non Farm" MIT Leerzeichen korrekt erfassen
  // ("non-?farm" verfehlte das); Unemployment-/ADP-/Teilzeit-Varianten raus.
  // ⚠ 2026-10-07: "non farm" traf auch "Nonfarm Productivity QoQ Prel" - die
  // Next-Spalte zeigte NFP deshalb als BESTAETIGTEN Termin am 05.11. (der
  // Produktivitaets-Release) statt am 06.11. Ebenso die jaehrliche Benchmark-
  // Revision ("Non Farm Payrolls Annual Revision Prel" / "Prelim Benchmark
  // Payrolls Revision", 28.08.: -911K Vorwert) und Teilreihen desselben
  // Releases mit eigenem Wert (Private/Manufacturing/Government Payrolls,
  // GBP "HMRC Payrolls Change").
  'NFP / Employment Change':mkIndMatcher([/non[\s-]?farm/,/\bnfp\b/,/\bemployment change\b/,/payrolls/,/net employment/,/employment level/],[/adp/,/unemployment/,/full[\s-]?time/,/part[\s-]?time/,/change in/,/productivity/,/revision/,/benchmark/,/private/,/manufacturing payrolls/,/government payrolls/,/hmrc/]),
  'Unemployment Rate':mkIndMatcher([/unemployment rate/],[/\bs\.a\b/,/\bnsa\b/]),   // CHF "... s.a" seit 05.11. zusaetzlich (2026-11-07)
  'ADP Employment':mkIndMatcher([/\badp\b/],[/weekly/]),
  'JOLTS Job Openings':mkIndMatcher([/jolts/,/job openings/,/job vacanc/],[/quits/]),
  // Lohnwachstum heisst in JEDEM Land anders - das Muster kannte bisher aber
  // faktisch nur die US-Reihe. Ergebnis (2026-08-08 an den echten
  // Kalendertiteln geprueft): GBP "Average Earnings incl. Bonus (3Mo/Yr)" und
  // JPY "Average Cash Earnings y/y" liefen ins Leere, obwohl beide Zeilen im
  // Kalender stehen - genau die zwei, die die App als veraltet meldet. Die
  // waehrungsspezifischen Muster spiegeln jetzt IND_DISPLAY_NAMES: GBP nimmt
  // ausdruecklich die Reihe INKLUSIVE Bonus (Forex Factory fuehrt beide, die
  // Headline ist incl.), CHF den Lohnindex, EUR die EZB-Tarifloehne, CAD die
  // Durchschnittsloehne aus der LFS. AUD (Wage Price Index) und NZD (Labour
  // Cost Index) waren ueber die generische Liste schon abgedeckt.
  'Avg Hourly Earnings':mkCcyIndMatcher(
    {GBP:/average earnings.*incl/,JPY:/average cash earnings/,CHF:/^wage index/,EUR:/negotiated wage/},
    [/average hourly earnings/,/avg hourly earnings/,/average hourly wages/,/wage price index/,/^wage growth/,/labou?r costs? index/]   // 917: TV "Labour Costs Index" (NZD, 0 von 6 vorher)
  ),
  // Economic Growth: GDP-Wachstum, Retail Sales, Manufacturing-/Services-PMI und
  // Consumer Confidence ziehen jetzt ebenfalls LIVE-Werte aus dem Kalender -
  // mit PRAEZISEN, ggf. waehrungsspezifischen Mustern, damit nicht ein falscher
  // Sub-Indikator erwischt wird (z.B. "GDP Price Index" statt GDP-Wachstum oder
  // eine nationale Teil-PMI statt der Eurozone-Aggregat-PMI).
  // ⚠ 2026-10-07: GBP "GDP 3-Month Avg" (monatlich, rollierend) ist nicht
  // die Quartalsreihe - 2 von 3 gemessenen Terminen lagen auf keinem
  // Release-Tag des Feeds. Ebenso Schaetzer/Teilgroessen (NIESR-Tracker,
  // US "GDP Sales").
  // ⚠ 2026-12-04: CAD nur die annualisierte Meldung (wie der Feed, update-ff-calendar.yml): Kanadas
  // QoQ fuehrt bei TradingView nie eine Prognose. Ohne Waehrung (High-Impact-Einstufung) bleibt es breit.
  'GDP Growth QoQ':(()=>{const m=mkIndMatcher([/\bgdp\b/],[/price index/,/implicit price/,/deflator/,/yoy/,/y\/y/,/\bmom\b/,/m\/m/,/3-month/,/niesr/,/tracker/,/sales/]);
    return (name,ccy)=>m(name)&&(ccy!=='CAD'||/annuali[sz]ed/i.test(name||''));})(),
  // Retail Sales: ueberall der m/m-Wert (monatliche Aenderung), NICHT y/y -
  // sonst wuerde bei Waehrungen, die im Kalender BEIDE Varianten melden, die
  // falsche (y/y) gezogen. Einzige Ausnahme: Schweiz (BFS) veroeffentlicht
  // Detailhandelsumsatz nur als y/y - dort gibt es gar keine m/m-Reihe, daher
  // bleibt y/y dort bewusst zugelassen.
  'Retail Sales':RETAIL_SALES_MATCHER,
  // PMI: USA = ISM (Headline) statt S&P-Global-Flash; Eurozone = das Aggregat
  // (kein deutsches/franzoesisches Flash, das ebenfalls als "EUR" getaggt ist).
  //
  // ⚠ Bugfix 2026-08-08 (Nutzer: die veralteten Indikatoren werden an der
  // Quelle sehr wohl aktualisiert): das EUR-Muster war so eng verankert, dass
  // es die Eurozone-Reihe selbst nicht mehr traf. Forex Factory nennt sie
  // "Final Manufacturing PMI" bzw. "Final Services PMI" - "final " stand
  // aber nicht in der Praefix-Liste, also matchte NICHTS: weder das Aggregat
  // (versehentlich) noch die nationalen Varianten (korrekt). Per Test gegen
  // die echten Kalendertitel bestaetigt - EUR war die EINZIGE Waehrung mit
  // null Treffern, alle anderen liefen ueber das generische Muster.
  // Die Verankerung bleibt, sie ist der eigentliche Zweck: "German Final
  // Manufacturing PMI" und die spanische/italienische/franzoesische Reihe
  // tragen alle ebenfalls die Kennung EUR und muessen draussen bleiben.
  'Manufacturing PMI':mkCcyIndMatcher(
    {USD:/ism manufacturing pmi/,EUR:/^(flash |final |s&p global |hcob )*manufacturing pmi( flash| final)?$/,NZD:/^business nz pmi$/},   // NZD 917 wie die RULES (0 von 19 vorher)
    [/manufacturing pmi/]
  ),
  'Services PMI':mkCcyIndMatcher(
    {USD:/ism (services|non-?manufacturing) pmi/,EUR:/^(flash |final |s&p global |hcob )*services pmi( flash| final)?$/,CAD:/ivey.*\bs\.a\b/,NZD:/^services nz psi$/},   // NZD 917 wie die RULES (0 von 19 vorher)   // CAD: nur "Ivey PMI s.a" wie im Feed (2026-11-07)
    [/services pmi/,/non-?manufacturing pmi/]
  ),
  // ⚠ USD seit 2026-10-07 nur die Conference-Board-Reihe: der Indikator-Feed
  // fuehrt sie ausdruecklich (RULES "Consumer Confidence": nicht Michigan),
  // das breite Muster traf aber auch die fuenf Michigan-Titel ("Michigan
  // Consumer Sentiment Prel/Final", "Prelim/Revised UoM Consumer Sentiment",
  // FXStreet "UoM Consumer Sentiment") - 0 von 12 gemessenen Michigan-
  // Terminen lagen auf einem Release-Tag der Reihe. Die Next-Spalte zeigte
  // deshalb "2d" (Michigan am 09.10.) statt des CB-Termins.
  // AUD: die Westpac-Reihe wie im Feed; ohne die "Change"-Zeile, die
  // TradingView zum selben Termin fuehrt (Prozentaenderung statt Indexstand).
  // NZD: seit 2026-10-27 ANZ-Roy Morgan (monatlich) statt Westpac - wie im
  // Feed (Nutzer-Entscheid nach Messung, docs/score-model.md).
  'Consumer Confidence':mkCcyIndMatcher(
    {EUR:/^consumer confidence(\s+(flash|final))?$/,USD:/^(cb )?consumer confidence$|conference board/,
     // 917: Feed-Titel EUR "Consumer Confidence Final", AUD "Consumer Confidence MoM" (TV nennt Westpac seit 11/2026 so)
     AUD:/^westpac consumer (confidence|sentiment)( index)?$|^consumer confidence (mom|m\/m)$/,NZD:/anz roy morgan consumer confidence/,
     // wie im Feed: GBP = GfK, bei TradingView seit 11/2026 "Consumer Confidence
     // Index" (umbenannt, 2026-11-10), nicht LSEG/Ipsos; CHF ohne die s.a-Zweitfassung (FF nennt sie "SECO Consumer Climate")
     GBP:/^(gfk consumer confidence|consumer confidence index)$/,CHF:/^consumer confidence( final)?$|seco consumer climate/},
    [/consumer confidence/,/consumer sentiment/,/consumer climate/]
  ),
  // Umfragen (2026-08-20). ZEW fuehrt der Kalender doppelt - als Eurozone-
  // Aggregat und als "German ZEW ..."; nach der bestehenden Regel gewinnt
  // das Aggregat, das German-Praefix bleibt draussen. Ifo gibt es nur
  // deutsch, das ist die Natur der Reihe.
  'ZEW Economic Sentiment':(n,c)=>c==='EUR'&&/zew economic sentiment/.test((n||'').toLowerCase())&&!/^german|current conditions/.test((n||'').toLowerCase()),
  'Ifo Business Climate':(n,c)=>c==='EUR'&&/ifo business climate/.test((n||'').toLowerCase()),
  // Michigan (FF "UoM"), 1 Jahr - wie im Indikator-Feed. Nicht die Cleveland-
  // Fed-Schaetzung und nicht die NY-Fed-Umfrage (eigene Reihen, eigene Tage).
  'Inflation Expectations':(n,c)=>c==='USD'?/inflation expectation/.test((n||'').toLowerCase())&&/\buom\b|michigan/.test((n||'').toLowerCase())&&!/5|long/.test((n||'').toLowerCase())
    :c==='NZD'&&/business inflation expectations/.test((n||'').toLowerCase()),
  // NZD-Treiber 2026-10-27 - dieselben Titel wie die RULES im Indikator-Feed.
  'Business Confidence':(n,c)=>c==='NZD'&&/^anz business confidence( final)?$/.test((n||'').toLowerCase().trim()),
  'GDT Price Index':(n,c)=>c==='NZD'&&/global dairy trade|\bgdt\b/.test((n||'').toLowerCase()),
  // AUD/JPY (917): eigene Kalenderzeilen aus tools/handel.mjs ("Terms of Trade QoQ" am ABS-GDP-Termin, "Terms of
  // Trade MoM" am BoJ-CGPI-Termin) - TradingView fuehrt beide Reihen nicht (cal_hist 2016-2026: 0 Treffer).
  'Terms of Trade':(n,c)=>(c==='NZD'||c==='AUD'||c==='JPY')&&/terms of trade/.test((n||'').toLowerCase()),
  // CAD (917): BoC-BCPI-Zeile aus tools/handel.mjs. NICHT TVs "Commodity Prices YoY" - andere Zahl (gemessen 15.12.).
  'Commodity Price Index':(n,c)=>c==='CAD'&&/^boc commodity price index/.test((n||'').toLowerCase().trim()),
  'Building Permits':(n,c)=>c==='NZD'&&/building (permits|consents)/.test((n||'').toLowerCase()),
  // Nutzer 2026-11-01. OIL: woechentliche EIA-Bestaende (FF "Crude Oil
  // Inventories", TV "EIA Crude Oil Stocks Change" - dieselbe Zahl am selben
  // Mittwoch); NICHT API (Dienstag), Cushing, Imports.
  'Oil Inventories':(n,c)=>c==='USD'&&/^(eia )?crude oil (inventories|stocks change)$/.test((n||'').toLowerCase().trim()),
  // NATGAS (2026-11-16): woechentliche EIA-Erdgasbestaende (FF "Natural Gas Storage", TV "EIA Natural Gas Stocks Change", Donnerstag).
  'Gas Storage':(n,c)=>c==='USD'&&/^(eia )?natural gas (storage|stocks change)$/.test((n||'').toLowerCase().trim()),
  // China-Block (764) - Asset-eigene Zeilen bei AUD und Kupfer, Feed-Waehrung CNY. Titel aus cal_hist
  // (TV): "New Yuan Loans" 122x, "Retail Sales YoY" 112x (NICHT "YTD"), "NBS Manufacturing PMI" 122x;
  // FF-Schreibweisen ("New Loans", "Retail Sales y/y", "Manufacturing PMI") ebenso. Caixin/RatingDog-PMI nicht.
  'China New Loans':(n,c)=>c==='CNY'&&/^new (yuan )?loans$/.test((n||'').toLowerCase().trim()),
  'China Retail Sales':(n,c)=>c==='CNY'&&/^retail sales (yoy|y\/y)$/.test((n||'').toLowerCase().trim()),
  'China NBS Manufacturing PMI':(n,c)=>c==='CNY'&&/^(nbs |official )?manufacturing pmi$/.test((n||'').toLowerCase().trim()),
  // 2026-12-11: Eisenerz/Kupfer - China Fixed Asset Investment. cal_hist (TV) und FF gleich: "Fixed Asset Investment (YTD) YoY" (112x).
  'China Fixed Asset Investment':(n,c)=>c==='CNY'&&/^fixed asset investment \(ytd\) (yoy|y\/y)$/.test((n||'').toLowerCase().trim()),
  // 790: Silber - China Industrial Production (cal_hist-Titel "Industrial Production YoY")
  'China Industrial Production':(n,c)=>c==='CNY'&&/^industrial production (yoy|y\/y)$/.test((n||'').toLowerCase().trim()),
  // 766: SILVER (US-Industrie) und OIL (Bohrtuerme) - gleichlautend mit den Workflow-RULES.
  'US ISM Manufacturing PMI':(n,c)=>c==='USD'&&/^ism manufacturing pmi$/.test((n||'').toLowerCase().trim()),
  'US Industrial Production':(n,c)=>c==='USD'&&/^industrial production (mom|m\/m)$/.test((n||'').toLowerCase().trim()),
  'Oil Rig Count':(n,c)=>c==='USD'&&/^baker hughes oil rig count$/.test((n||'').toLowerCase().trim()),
  // GBP: MPC-Stimmen. Im Kalender stehen die drei TV-Reihen und die FF-Zeile
  // "MPC Official Bank Rate Votes" - alle am Sitzungstag. Das Muster dient NUR
  // dem Termin (nurTermin unten): der Wert der Zeile ist die Netto-Zahl aus dem
  // Indikator-Feed; "7-0-2" oder eine Einzelreihe als Wert waere falsch.
  'MPC Vote Split':(n,c)=>c==='GBP'&&/mpc official bank rate votes|boe mpc vote (hike|unchanged|cut)/.test((n||'').toLowerCase()),
  // Geldmenge (Nutzer 2026-11-01) - je Waehrung die Groesse, die ihre Zentralbank
  // fuehrt (EUR/CHF/JPY/AUD/NZD M3, GBP M4, USD M2, CAD M2++). Nur fuer den
  // Termin (nurTermin unten): der Wert kommt aus dem Feed - bei USD ist die
  // Kalenderzeile der BESTAND, die Zeile zeigt die Jahresrate.
  'Money Supply':(n,c)=>{const t=(n||'').toLowerCase();
    return c==='GBP'?/\bm4 money supply/.test(t):c==='USD'?/^(m2 )?money supply/.test(t):c==='CAD'?/m2\+\+|money supply/.test(t)
      :c==='JPY'?/\bm[23] money (stock|supply)|^money supply m[23]$/.test(t):/\bm3 money supply|^money supply m3$/.test(t)&&!(c==='EUR'&&/yoy$/.test(t));}   // EUR: "... YoY" fuehrt seit 10/2026 den Bestand,
};

// Nationale Releases unter EUR ("German …", "French …"): die EUR-Indikatoren
// sind Eurozonen-Aggregate, die Muster treffen die nationalen Vorab-Zahlen
// aber mit (gemessen 2026-10-06: "CPI (Headline)" zeigte 24d - die Landes-
// Inflationszahlen am 30.10. - statt 29d, den Eurozonen-Flash am 04.11.). Ifo
// gibt es nur deutsch - dort IST der nationale Release der Indikator.
const EU_LAND_RE=/^(german|french|italian|spanish|dutch|belgian|austrian|irish|portuguese|greek|finnish)\b/i;
const EU_NUR_NATIONAL=new Set(['Ifo Business Climate']);
// ⚠ Seit 2026-10-07 gilt das fuer TERMIN UND WERT (Nutzer-Entscheidung auf
// Rueckfrage: "Ja, nur Eurozone"). Bis dahin filterte nur findIndNextEvent
// (js/main.js) die Landeszahlen heraus; findIndEventHistory (Wert),
// indAwaitingEvent (js/score.js), applyResearchToCal und die Lueckenfueller
// des Kalender-Workflows sahen sie weiter. Deshalb sitzt die Regel jetzt
// HIER, im Muster selbst - jeder Verbraucher bekommt sie, auch kuenftige.
// Aufgerufen ohne Waehrung (isScoreDrivingEvent) greift sie nicht.
function nurEurozone(base,m){
  if(EU_NUR_NATIONAL.has(base))return m;
  return (name,ccy)=>!(ccy==='EUR'&&EU_LAND_RE.test(name||''))&&m(name,ccy);
}
Object.keys(IND_EVENT_MATCHERS).forEach(k=>{IND_EVENT_MATCHERS[k]=nurEurozone(k,IND_EVENT_MATCHERS[k]);});
// Nur fuer den naechsten Termin, nie fuer den Wert (findIndEventHistory).
// Erst NACH nurEurozone setzen - der Wrapper ist eine neue Funktion.
IND_EVENT_MATCHERS['MPC Vote Split'].nurTermin=true;
IND_EVENT_MATCHERS['Money Supply'].nurTermin=true;

// Recherche-Daten → Kalender (applyResearchToCal in js/main.js) nutzt
// dieselben Muster, mit drei bewusst breiteren Ueberschreibungen.
const CAL_RESEARCH_MATCHERS={
  ...IND_EVENT_MATCHERS,
  'GDP Growth QoQ':nurEurozone('GDP Growth QoQ',mkIndMatcher([/\bgdp\b/])),
  'Manufacturing PMI':nurEurozone('Manufacturing PMI',mkIndMatcher([/manufacturing pmi/])),
  'Services PMI':nurEurozone('Services PMI',mkIndMatcher([/services pmi/,/non-manufacturing pmi/,/ivey/])),
  // Retail Sales: bewusst KEIN eigener, loserer Override hier - die geerbte
  // RETAIL_SALES_MATCHER-Regel (m/m bevorzugen, y/y ausschliessen ausser CHF)
  // aus IND_EVENT_MATCHERS soll auch beim Seed-Daten-Matching gelten.
};
// Ein Event "treibt den Score", wenn sein Name zu einem der getrackten
// Indikatoren passt (Zins/Inflation/Arbeitsmarkt/Wachstum). Solche Events
// werden ueberall als High-Impact behandelt - egal was die Quelle (FF) sagt.
function isScoreDrivingEvent(ev){
  if(!ev||!ev.name)return false;
  return Object.values(CAL_RESEARCH_MATCHERS).some(m=>m(ev.name));
}

// Zeitraum eines Kalendertitels ("CPI y/y" -> 'Y/Y'). Mit ihm filtert die App
// beim Suchen nach Wert und naechstem Termin auf die richtige Reihe
// (findIndEventHistory/findIndNextEvent); der Kalender-Workflow erkennt damit
// die m/m-/y/y-Geschwister desselben Releases (tools/kalender-vorschau.mjs).
function periodLabel(tag){
  const t=(tag||'').toLowerCase();
  if(/y\/y|yoy/.test(t))return'Y/Y';
  if(/m\/m|mom/.test(t))return'M/M';
  if(/q\/q|qoq/.test(t))return'Q/Q';
  return null;
}

export {mkIndMatcher,mkCcyIndMatcher,RETAIL_SALES_MATCHER,IND_EVENT_MATCHERS,CAL_RESEARCH_MATCHERS,isScoreDrivingEvent,periodLabel,EU_LAND_RE,EU_NUR_NATIONAL};
