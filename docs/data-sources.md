# Indikator-Datenquellen: Policy + PMI/Trading-Economics-Scraping

Referenziert von `CLAUDE.md`.

## Kommunikations-Grundsatz: nie schätzen → Dashboard-Meldung (Nutzer-Wunsch 2026-07-23)

**Wenn ein echter Wert nicht aus einer Live-Quelle beschafft werden kann, NIEMALS
schätzen/raten/hart eintragen — stattdessen eine Meldung auf dem Dashboard erzeugen.**
Die Dashboard-Meldung ist der Kanal, über den die App (und ich) dem Nutzer mitteilt,
dass etwas Aufmerksamkeit braucht (fehlende Daten, Quelle nicht erreichbar, Entscheidung
nötig). Steht auch in der `README.md`. Gilt generell, nicht nur für den Indikator-Feed.

**Indikator-Datenquellen-Policy (nur Makro-Indikatoren wie CPI/GDP/PPI/PMI/NFP/Retail
Sales/Consumer Confidence — NICHT COT/Yields/Put-Call/Risk-Sentiment):**
- Primärquelle **Investing.com** (Actual+Forecast+Previous aus einer Quelle).
- Fallback NUR bei Block (nach mehreren Versuchen), **pro Indikator** die Alternativquelle
  mit vollständigen Werten (FF/TE/FXStreet/TradingView).
- Fallback-Werte werden im UI hervorgehoben + ein Dashboard-Popup listet die betroffenen
  Indikatoren. Ein eigener `*/10`-Min-Workflow versucht Investing.com erneut, aber NUR
  solange ein Fallback aktiv ist (sonst sofortiger No-Op); bei Erfolg wird der Wert
  zurückgeschrieben und Highlight/Popup lösen sich selbst.
- Zwei getrennte Meldungen: *temporär geblockt* (selbstlösend) vs. *Investing.com führt
  den Indikator nie* (eigene Dauer-Meldung, Nutzer kümmert sich selbst darum).

## Allgemeine Daten-Grundsätze

- **⚠️ GRUNDSATZ — nur nützliche Daten ziehen (Nutzer-Wunsch 2026-07-11):**
  Beim Abrufen von Daten aus dem Internet über APIs IMMER nur die Daten
  speichern/ziehen, die tatsächlich einen Nutzen haben — konkret nur für die
  Assets, die in der App gelistet sind (FX-Majors `USD/EUR/GBP/CHF/JPY/CAD/
  AUD/NZD` + Non-FX `GOLD/SILVER/OIL(WTI)/BTC/SP500/NAS`, siehe `FX`/`COT_NAME`
  in `index.html`). Kein „alles speichern und im Browser filtern". Beispiel:
  die Myfxbook-Retail-Quelle liefert ~186 Symbole (viele Exoten/Einzelaktien)
  — im Workflow werden davon nur die FX-Major-Paare + je ein kanonisches
  Non-FX-Symbol behalten (Schritt „Fetch market sentiment"). Neue Feeds nach
  demselben Prinzip von vornherein auf die gelisteten Assets filtern.
- **⚠️ GRUNDSATZ — nie Schätzungen oder veraltend-manuelle Werte (Nutzer-
  Wunsch 2026-07-11):** Niemals geschätzte/geratene Zahlen in die App oder
  die Daten-JSONs schreiben. Und niemals einen Wert, der sich über Zeit
  ändert (Kurs, Ratio, Score, Zins, Volumen, …), als fester manuell
  eingetragener Wert im Code oder in einer Daten-Datei hinterlegen — der
  wird nie wieder aktualisiert und ist ab dem Moment des Schreibens falsch.
  Variable Werte kommen IMMER aus einem lebenden Feed (Workflow-Fetch,
  API-Call), der bei jedem Lauf neu zieht — oder das Feld bleibt leer/fehlt,
  bis eine echte Quelle existiert. Das gilt auch für Backfills: nur echte
  historische Werte einer Quelle nachladen (wie beim OCC-Put/Call-Backfill),
  nie Zwischenwerte interpolieren oder schätzen, um eine Lücke zu füllen.
- **⚠️ GRUNDSATZ — ein nötiges kostenloses Konto ist KEIN Abbruchgrund
  (Nutzer-Wunsch 2026-07-11):** Wenn eine Datenquelle nur nach Anmeldung
  (kostenloses Konto/Login) Daten herausgibt, ist das kein Grund, die Suche
  dort zu beenden — der Nutzer registriert sich bei Bedarf überall kostenlos
  und legt die Zugangsdaten als Repo-Secrets an (Muster: `MYFXBOOK_EMAIL`/
  `MYFXBOOK_PASSWORD`, siehe Retail-Positionierung). Erst wenn eine
  Quelle nachweislich eine BEZAHLTE Stufe für die gebrauchten Daten verlangt
  (nicht nur Registrierung), ist das ein echter Abbruchgrund. Vor dem
  Verwerfen einer Quelle wegen "braucht Login" daher IMMER erst klären, ob
  ein kostenloses Konto reicht, statt das anzunehmen.
- Daten-JSONs (`ff_calendar.json`, `ind_data.json`, `bond_data.json`,
  `cot_data.json`) werden stündlich vom GitHub-Action-Workflow
  `.github/workflows/update-ff-calendar.yml` erzeugt und nach `main` gepusht.
  Diese Dateien NICHT manuell editieren — den Workflow fixen und ggf. neu
  auslösen (`workflow_dispatch`).
- **COT-Marktauswahl**: pro Markt den kanonischen Kontrakt per größtem Open
  Interest wählen (Cross-Rate-/Nano-Varianten ausschließen). Diese Logik
  existiert ZWEIMAL und muss synchron bleiben: im Workflow-Node-Skript UND im
  Browser (`cotParseRaw` in `index.html`).
- **EUR-Indikatoren** (ind_data): bei mehreren Quellen das Eurozone-Aggregat
  (TV-Land `EU`) bevorzugen, nicht nationale Releases (DE/FR/IT/ES).
- Netzwerk in dieser Sandbox ist eingeschränkt: CFTC/FF/TradingView direkt sind
  meist blockiert. Live-Daten-Checks daher über die GitHub-Action-Logs bzw. den
  committed Stand auf `origin/main`, nicht über direkte Fetches.

## Kalender-Horizont: 3 Monate (seit 2026-10-06, VERSION-CHECK-593)

Nutzer: *„ich will das immer der Kalender schon für die kommenden 3 Monate
geladen wird“* (Rückfrage: High/Medium + Score-Indikatoren). Gemessen mit
`probe-calendar-horizon.yml`: **TradingView** reicht nur ~30 Tage (alle
Stufen); **FXStreet** liefert öffentlich **nur High**, das aber über +95 Tage;
FF-Monatsansicht Cloudflare-gesperrt, Investing.com leer, Trading-Economics-
Gastzugang eingestellt. Daraus, im Schritt „Add upcoming events …“ von
`update-ff-calendar.yml`:

- TradingView High + Medium bis zu seinem Ende (ist für seine Zukunft
  maßgeblich, alte TV-Termine werden je Lauf ersetzt).
- **Ausnahme seit 2026-12-09: jeder Indikator-Release.** Der ind_data-Schritt gibt jeden TV-Release im Fenster (heute−3 … +35), den die RULES (+ `NUR_TERMIN`) einer Reihe zuordnen, über `ind_kal_tmp.json` an `tools/kalender-ind.mjs`: fehlt er, wird er angehängt (auch Low), sonst nur mit `ind` = [Feed-Reihen] markiert. Die App stuft über `ind` ein (Impact = Score). Dedup liegt in `tools/kalender-dedup.mjs`.
- **Keine TradingView-Low-Termine** — auch nicht die, die ein Score-Muster
  trifft (133 in 33 Tagen, u. a. Landes-CPIs und „Jobless Claims 4-week
  Average“; dieselben Muster speisen die Score-Werte).
- FXStreet High **hinter** dem TV-Ende bis heute+92; davor nur Lückenfüller
  für Score-Releases, die TradingView nur als Low führt. Namen auf
  FF-Schreibweise (`tools/kalender-vorschau.mjs`), nur Name/Datum/Zeit
  (kein Forecast/Previous so weit voraus).
- Medium-Termine für Monat 2–3 gibt es aus keiner erreichbaren Quelle — das
  ⓘ der Kalender-Karte sagt es.
- **Eine Wahrheit für die Muster:** `js/event-matchers.js` (Score-Indikator ↔
  Kalendertitel, `periodLabel`, `EU_LAND_RE`) lädt die App UND der Workflow.
- App: `FF_WINDOW_DAYS = 92`. Next-Countdown (`findIndNextEvent`): m/m und
  y/y desselben Indikators zählen als derselbe Termin (q/q nicht); bei EUR
  zählen nationale Vorab-Zahlen nicht (Ifo ausgenommen). Ohne Kalendertermin
  bleibt die ~Schätzung aus dem eigenen Rhythmus (Nutzerwahl 2026-10-06).
- Wächter: `check/kalendervorschau.js` (statisch, führt den Workflow-Schritt
  gegen nachgebaute Quellen aus), `check/kalender.js` F.
- Workflow-Takt: **Minute 17** (`17 * * * *`, seit 2026-10-07). Mit Minute 0
  liefen nur 4–6 von 24 Läufen pro Tag — GitHub verwirft geplante Läufe zur
  vollen Stunde zuerst.
- Der TradingView-Schritt dedupliziert **ohne** die künftigen FXStreet-Termine
  des letzten Laufs (die entscheidet der FXStreet-Schritt neu). Sonst fällt ein
  Release, der ins TV-Fenster rückt, ganz raus (NFP 06.11., 2026-10-07).

## Indikator-Muster: jede Reihe nur aus IHREM Release (Dauerregel seit 2026-10-07)

Ein Muster in `js/event-matchers.js` darf nur Kalenderzeilen treffen, die auf
einem Release-Tag der Feed-Reihe liegen. Ein zu breites Muster liefert einen
**bestätigten, aber falschen** Termin (NFP zeigte „Nonfarm Productivity“) und
im Ersatzpfad einen falschen Wert. Prüfung bei jeder Muster-Änderung: alle
Kalenderstände (auch aus der Git-Historie) gegen `ind_data.json`-Release-Tage
— ein Titel, dessen vergangene Termine nicht auf Release-Tagen liegen, ist
ein fremder Release. Ausgeschlossen sind u. a. Produktivität/Benchmark-
Revisionen/Teil-Payrolls (NFP), Michigan (USD = Conference Board), Cleveland/
NY Fed (Inflationserwartung = Michigan 1 Jahr), „GDP 3-Month Avg“/NIESR
(GBP GDP q/q), Tokyo-/BoJ-Kernrate (JPY = landesweit), Control Group/ex-
Reihen (Retail Sales), Continuing/4-Wochen-Schnitt (Claims), ANZ (NZD =
Westpac). Die Ausschlüsse spiegeln die RULES des Indikator-Feeds.

- **EUR = Eurozone, Termin UND Wert:** nationale Zahlen („German …“,
  „French …“) schließt `nurEurozone()` im Muster selbst aus, Ifo ausgenommen
  (Nutzer-Entscheidung 2026-10-07). Kein Verbraucher prüft das separat.
- **Gleiche Veröffentlichung:** hat eine Reihe keinen (oder einen späteren)
  eigenen Kalendertermin, gilt der früheste Termin einer Reihe, mit der sie
  nachweislich am selben Tag erscheint (`indNextTermin`/`indGeschwister` in
  `js/main.js`: höchstens 1 der letzten 6 eigenen Release-Tage abweichend UND
  ≥ 80 % der Partner-Tage im Zeitraum auch eigene). Kein Schätzwert: das
  Datum steht im Kalender, die Kopplung belegen die eigenen Termine; der
  Tooltip nennt beides. Beispiele: US-Arbeitslosenquote/NFP/Stundenlöhne,
  GBP PPI/CPI, CAD Core CPI/CPI, CAD Löhne/LFS. Gegenbeispiel (abgelehnt):
  EUR-Beschäftigung/GDP-Flash (5 von 7).
- **Quartalsreihen** (jüngster Takt ≥ 80 Tage, Median der letzten 6
  Abstände): q/q und y/y sind derselbe Termin, eine m/m-Zeile nie. Monatliche
  Reihen: m/m = y/y, q/q getrennt.
- Die ~Schätzung (letzter Termin + Median aller Abstände) bleibt: Backtest
  2026-10-07 auf 2121 Releases — 46 % ±1 Tag; Kalendermuster brachten 46–48 %.
- Wächter: `check/kalender.js` G, `check/kalendervorschau.js` A/E.

## Indikator-Feed: keine fremden Punkte in der Historie (Dauerregel seit 2026-10-07)

Die RULES in `update-ff-calendar.yml` folgen derselben Regel: USD-PMI nur
**ISM** (S&P Global ist eine andere Umfrage — ihr Flash stand vom ~23. bis zum
ISM-Termin als Live-Wert im Score), USD-NFP **ohne** Benchmark-Revision.
Weil `historyFull` über `prevOut` von Lauf zu Lauf mitgeführt wird, entfernt
`keinRelease()` bei **jedem** Lauf, was ein altes Muster eingeschleppt hat
(US-ISM: Punkte ab Tag 15; NFP: Punkt ohne Prognose < 25 Tage nach dem
vorigen) — auch gegen einen zeitgleichen Lauf mit altem Stand. Wächter:
`check/feedregeln.js`.

**Seit 2026-10-27 zusätzlich** (Nutzer-Meldung NZD BIP/Konsumklima, Details
`docs/CHANGELOG.md`):
- **Kein Tag mit zwei Titeln je Reihe.** Kommen Headline und Fremdreihe am
  selben Tag (USD *Retail Sales Control Group*, CAD *Retail Sales Prel*, EUR
  Beschäftigung y/y), gewinnt sonst die Sortierung. Muster entsprechend eng.
- **Vorwert = TradingViews Vorwert** (Vorperiode, revidiert), nicht der
  Erstdruck des vorigen Release — der ist bei Stufen-Releases (Flash/Final)
  sogar derselbe Monat. `revisedFrom` nur gegen **denselben Release-Titel**.
- **Historie:** ein Punkt in einem Zeitraum, den der Lauf gesehen hat, den TV
  dort für die Reihe aber nicht führt, fällt weg (umdatierte Releases,
  Scheinpunkte, Fremdreihen). Wer RULES so ändert, dass gespeicherte Historie
  falsch ist, hebt `HIST_REGELN` → einmaliger Neuabruf bis 2013.
- **Nächster Termin je Reihe = `next`/`nextEvent` im Feed** (2026-12-09): frühester künftiger TV-Termin ohne Actual,
  **jede Wichtigkeit**, mit **denselben RULES** wie der Wert (tv.json heute−3 … +35 Tage + Fenster). Der Kalender
  bleibt ohne Low-Termine — nur das Datum reist im Feed. App: `indNextTermin` nimmt den früheren von Kalender und
  Feed; „~“ (Rhythmus-Schätzung) nur noch, wenn TradingView den Termin noch gar nicht führt (`check/naechstertermin.js`).
- **TradingView-Fenster nur über `tools/tv-fenster.mjs`** (2026-12-06): die API liefert je Abfrage höchstens
  **2000 Events, die frühesten zuerst** — der Rest fehlt ohne Fehlermeldung. Das Skript holt Folgeseiten ab dem
  letzten gelieferten Zeitpunkt; bleibt ein Fenster trotzdem voll, steht `abgeschnitten` in der Datei und die
  Bereinigung oben zählt es nur bis dort als gesehen. Nie wieder `curl …/events` direkt (`check/tvfenster.js`).
- **Trading-Economics-Datum:** Kalenderzeile der Seite (gleicher Actual +
  Referenzperiode) → jüngste Nachricht ab Beginn der Referenzperiode →
  gespeicherter Stand (gleiche Referenz) → *erstmals gesehen*. Nie mehr „irgendein
  Datum auf der Seite“ (das war das Ende des Berichtszeitraums oder eine fremde
  Nachricht). Gleicher Wert wie TV = derselbe Release, TV führt.
- **CAD Services PMI = Ivey** (TV, mit Prognose). Die TE-Seite ist S&P Global —
  nur Kalenderzeile (`TE_NUR_KALENDER`), nie die Ivey-Reihe.
- **NZD:** LCI (*Labour Costs Index YoY*) und PPI (*PPI Output QoQ*) live über
  TV. **Core CPI = Non-tradables CPI** aus der offiziellen Stats-NZ-Datei
  `…/Download-data/consumers-price-index-<monat>-<jahr>-quarter-tradeables-and-non-tradeables.csv`
  (Reihe `CPIQ.SE9NS6500`, Indexstand; Vorjahresrate = Index / Index vor
  4 Quartalen, Termin = NZD-CPI-Release aus TV). Gefunden im Quelltext der
  JS-gerenderten Releaseseite. Nicht nutzbar: RBNZ (sperrt den Runner), TE
  (3,20 % ohne Messgröße), OECD „ohne Nahrung/Energie“ (ein Jahr Verzug).
- **NZD seit Modell 29:** Konsumklima = *ANZ Roy Morgan Consumer Confidence*
  (nicht mehr Westpac), neu *ANZ Business Confidence* (ohne Prel), *Global
  Dairy Trade Price Index*, *Terms of Trade QoQ*, *Building Permits MoM*,
  *Business Inflation Expectations* (Zeile „Inflation Expectations“, die bei
  USD Michigan ist). Feed-RULES und `js/event-matchers.js` mit demselben Muster.

- **Seit Modell 30 (2026-11-01):** *Oil Inventories* = TV *EIA Crude Oil
  Stocks Change* im USD-Feed (nur EIA-Gesamtbestände; nicht API, Cushing,
  Imports), Zeile nur bei OIL. *MPC Vote Split* (GBP) = die drei TV-Reihen
  *BoE MPC Vote Hike/Cut/Unchanged* je Sitzung im Workflow zusammengelegt
  (`mpcVoteSplit`), Wert `Hike-Cut-Hold` wie FF; fehlt eine der drei Zahlen,
  gibt es keinen Wert. `HIST_REGELN=2026-11-01` holt die Tiefen-Historie
  einmal neu.

- **Seit Modell 31 (2026-11-01): Money Supply** — EUR/GBP aus TV-RULES; **seit Modell 43 (2026-11-23): USD = M2 sa monatlich (`M2.M`) aus dem Fed-H.6-Paket (Data Download Program, ab 01/1959, Jahresrate ab 01/1960; ⚠ Fed stellt die Pakete am 31.03.2027 ein → vorher umziehen), NZD = Jahresrate des RBNZ Broad money (C50 `MCA.MDB.BM`) aus der Wayback-Kopie von `hc50-long-run.xlsx` (ab 03/1988, RBNZ selbst sperrt den Runner) + die zwei neuesten Bestände von TE („Money Supply M3“ = dieselbe Zahl); Bestände reisen im Eintrag (`levels`), ist die Archivkopie älter als 30 Tage, stößt der Lauf eine neue Sicherung an; Monate ohne echten Bestand bleiben leer (Lücke 12/2025–07/2026).** Die TV-Rate `usM2Jahresrate` ist entfernt (eine Quelle je Zeile). JPY/CHF/AUD/CAD/NZD aus `tools/geldmenge.mjs` (Workflow-Schritt *Fetch money supply*, Sonden `probe-money-sources.yml`): SNB-CSV, RBA-D1-CSV (Datum TT/MM/JJJJ, Publication date), BoC Valet `M2PP_12MTH`, BoJ-HTML (M3-Vorjahresspalte), NZD über TE-Seitenbeschreibung (RBNZ 403). Fällt eine Quelle aus, bleibt ihr letzter Stand.

## ⚠️ PMI-FEED: TradingView liefert fuer S&P Global/HCOB/Jibun KEINE Actuals

Belegt am 2026-08-08 durch die Titel-Diagnose im Workflow (`ind_data TITLE
DIAG`, dauerhaft eingebaut, gibt alle Kalendertitel im Themenfeld je
Waehrung aus, mit Hinweis ob ein Actual dranhaengt - 126 Reihen im
Testlauf).

**Jede** S&P-Global-, HCOB- und Jibun-Bank-PMI-Reihe kommt ohne Actual an,
bei allen acht Waehrungen, auch bei USD. Actuals liefern ausschliesslich:
**ISM** (USD), **procure.ch** (CHF, nur Manufacturing), **Ivey** (CAD),
**BusinessNZ** (NZD). Genau diese vier stehen auch in `ind_data.json` -
kein Zufall, das ist die vollstaendige Erklaerung.

**Daraus folgt: fuer EUR/GBP/JPY/AUD Manufacturing + Services PMI hilft an
TradingView KEIN Regel-Fix.** Nicht nochmal Zeit mit Muster-Basteln
verbrennen.

### ✅ GELOEST (2026-08-09): Trading-Economics-Laenderseiten

Vorher geprueft, welche freie Quelle vom Runner aus ueberhaupt erreichbar
ist UND die Zahl fuehrt (Sonde, Ergebnisse im Job-Log):

| Quelle | Ergebnis |
|---|---|
| FXStreet-Kalender | **0** PMI-Reihen im gesamten Payload |
| FF-Website / TradingEconomics-API / TV (`altActuals`) | 4 PMI-Reihen, nur `CAD Ivey` mit Wert |
| Investing.com | Cloudflare, `invcal.json: 3 bytes`, 3/3 Versuche |
| S&P Global Release-Uebersicht | 200, 92 KB - aber nur eine LISTE, Zahlen erst in den Einzelmitteilungen |
| HCOB | vom Runner **nicht erreichbar** (curl 000, 0 Byte) |
| **tradingeconomics.com/`<land>`/`<kind>`-pmi** | **200, ~300 KB, Wert im KLARTEXT** ✅ |

Der Berichtssatz dort lautet z.B. *"Manufacturing PMI in Japan decreased
to 54.50 points in July from 54.80 points in June of 2026."* - Actual,
Vorwert, Referenzmonat und Jahr in einem Zug. Schritt **"Fetch PMI actuals
from Trading Economics country pages"**, 6 Waehrungen × mfg/svc.

**⚠️ Drei Fallen, die dort schon geloest sind - nicht neu aufmachen:**

1. **Die Verben sind abschliessend aufgezaehlt** (`increased|decreased|
   rose|fell|declined|edged up|edged down|was unchanged at|remained at|
   stood at`). Auf derselben Seite stehen Prognose- ("is expected to be"),
   Durchschnitts- ("averaged") und Ausblickssaetze ("projected to trend")
   mit demselben Satzbau. Ein offenes Muster liest die Prognose als Actual.
   Geprueft: 6/6 Formulierungen geparst, 3/3 Nicht-Treffer verworfen.
2. **Der Wert geht DIREKT nach `ind_data`, nicht nur ueber den Kalender.**
   Erster Livelauf: 12/12 Werte geholt, **0 zuzuordnen** - der FF-Feed
   umfasst nur zwei Wochen, die PMI-Zeile vom 3.-5.8. war am 9.8. schon
   weg. Der Kalender-Pfad bleibt zusaetzlich bestehen (fuellt die Zeile,
   solange es sie gibt), traegt aber nicht allein.
3. **Ohne echtes Release-Datum wird NICHTS eingetragen.** Das Datum wird
   von derselben Seite gelesen (juengstes nicht-zukuenftiges, beide
   Schreibweisen) - daran haengen Altersgrenze und Zyklus-Rechnung, ein
   geratenes waere schlimmer als kein Eintrag. Live: 9 geschrieben,
   1 uebersprungen (CHF Services fuehrt kein Datum), 2 hatten schon einen
   juengeren Wert. `ind_data` dadurch von 84 auf **99** Werte.

Bei der Zuordnung im Kalender bleiben die nationalen Teilreihen der
Eurozone (`German`/`French`/`Italian`/`Spanish` …) ausdruecklich
ausgeschlossen - sonst landet der Eurozone-Wert auf der deutschen Zeile.

### ✅ AUSGEBAUT (2026-08-09): TE-Laenderseiten als ALLGEMEINE Indikatorquelle

Anlass war AUD Retail Sales unter Economic Growth: Wert vom 31.07.2025,
15 eigene Zyklen ueberfaellig, weil das ABS die Handelsumsatz-Reihe 2025
durch den **Household Spending Indicator** ersetzt hat. Die Nachfolgereihe
laeuft weiter - die App kannte sie nur nicht.

Der Schritt heisst jetzt **"Fetch indicator actuals from Trading Economics
country pages"** und zieht 23 Seiten: PMI (6 Waehrungen × mfg/svc) plus
AUD Retail Sales (alte UND neue Reihe), AUD/CHF Core CPI, CHF PPI, JPY
GDP/Erwerbstaetige/offene Stellen, EUR Beschaeftigungsaenderung.

**⚠️ Die Satzmuster sind an den ECHTEN Seiten gemessen, nicht geraten.**
Fuenf Iterationen waren noetig, jede durch die eingebaute Fehlerdiagnose
aufgeklaert (bei Nicht-Treffer werden bis zu 3 Fenster um jedes
Ankervorkommen ausgegeben). Was dabei herauskam - nicht neu aufmachen:

| Falle | Beispiel von der echten Seite |
|---|---|
| Anker trifft zuerst die **Navigation** | `Retail Sales MoM Calendar News Markets …` - ein einzelnes `exec()` bleibt dort haengen. Es werden ALLE Vorkommen durchprobiert. |
| Quartalsformulierung | `in the second quarter of 2026` statt `in June of 2026` |
| Datum **ohne** `of` | `held steady at 3.6% in June 2026` |
| Zustands- statt Bewegungsverb | `held steady at`, `was`, `came in at` |
| Prozentzeichen **ohne** Leerzeichen | `rose 1.2%` statt `1.2 percent` |
| **Gar keine Einheit** | `increased by 0.10 in March of 2026` → Einheit wird vom Durchschnittssatz derselben Seite gelesen (`averaged 0.21 percent`), NICHT geraten |
| Fuellwoerter vor der Periode | `rose 1.2% month-on-month in June 2025` |
| Datum nur im **Attribut** | Das Tag-Strippen entfernt `data-date="2026-08-04"` - die Datumssuche laeuft deshalb auch auf dem ROHEN HTML |

**Zwei Schutzmechanismen, die dabei bleiben muessen:**
1. **Perioden-Anhang ist Pflicht.** Auf derselben Seite stehen Prognose-
   (`is expected to be … by the end of this quarter`), Durchschnitts-
   (`averaged … from 1994 until 2026`) und Ausblickssaetze. Sie haben
   diesen Anhang nicht - genau das haelt sie draussen, nicht die Verbliste.
2. **Jahres-Check + 120-Tage-Fenster.** `reaching an all time high of 10.70
   percent in March of 1990` wird ueber das Bezugsjahr verworfen; ein
   Release-Datum aelter als 120 Tage gilt nicht als aktuell. Genau das
   faengt AUD Retail Sales ab, dessen ALTE Reihe bei der Quelle selbst
   stehengeblieben ist (ihr Satz spricht noch von Juni 2025) - der Wert
   wird erkannt, aber nicht eingetragen, und Household Spending liefert
   stattdessen den aktuellen Stand.

**Ohne echtes Release-Datum wird NIE etwas eingetragen** - daran haengen
Altersgrenze und Zyklus-Rechnung.

**Drei Satzformen** (in dieser Reihenfolge probiert): **A** `… to X <Einheit>
in <Monat> from Y <Einheit> in <Monat> of <Jahr>` (Actual + Vorwert), **B**
`… X <Einheit> in <Periode> of <Jahr>` (nur Actual), **C** `… X <Einheit> in
<Monat>.` OHNE Jahr - nur als letzte Rueckfalloption, Jahr aus dem Monat
abgeleitet (juengstes nicht-zukuenftiges Vorkommen), Monate aelter als ein
halbes Jahr werden verworfen.

**Prognose + Vorwert aus demselben Berichtssatz** (Pruefdurchgang
2026-08-09). Die Formen B und C nennen keinen Vorwert - sechs Eintraege
standen dadurch mit Actual, aber ohne Forecast UND ohne Previous da und
trugen **0** zum Score bei, obwohl sie taufrisch waren (weder Beat/Miss
noch Step-Signal ist ohne Vergleichswert moeglich). Beide Zahlen stehen
aber meist im selben Satz. Zwei Grenzen halten den Unsinn draussen:
1. **Nur eindeutig benannte Formulierungen.** Forecast nur aus
   `expectations|forecasts|estimates|consensus of X`, Vorwert nur aus
   `from|after|compared with/to X percent|%|points`. `is expected to be …
   by the end of this quarter` (Ausblick) und `averaged … percent`
   (Langzeitmittel) stehen auf denselben Seiten und werden dadurch NICHT
   gelesen - live bestaetigt an CHF Core CPI und AUD Retail Sales.
2. **Das Fenster endet am Satzende** (`. ` + Grossbuchstabe; Dezimalpunkte
   stehen vor einer Ziffer und zaehlen nicht). Direkt hinter dem
   Berichtssatz stehen die Nachbarreihen - ohne diese Grenze koennte deren
   Konsens als unserer gelesen werden. An den zwischengespeicherten echten
   Seiten gemessen: 0 Treffer ausserhalb des Satzes, die Grenze kostet
   also nichts und schliesst den Fall trotzdem.

**Einheiten-Formatierung nur an EINER Stelle** (`SUF`/`fmtU`): Actual,
Vorwert und Forecast teilen sich dieselbe Tabelle. Eine zweite daneben war
schon nach wenigen Minuten auseinandergelaufen - der Forecast kannte
`percent of gdp` nicht und haette die Zahl ohne Prozentzeichen neben einen
Actual MIT Prozentzeichen geschrieben.

**⚠️ Historie NICHT erben, wenn die Reihe gewechselt hat.** Ein eigenes
`label` heisst per Definition: die Quelle misst etwas anderes als bisher.
AUD Retail Sales hat 32 `historyFull`-Punkte der eingestellten
ABS-Handelsumsatzreihe weitergeschleppt, obwohl der Wert inzwischen
Household Spending ist - Verlaufschart, Trend-Signal und im normalisierten
Modus auch die Streuung der Prognosefehler haetten damit zwei Messgroessen
vermischt. `sameSeries=!e.label` entscheidet das; lieber keine Historie als
eine vermischte, sie baut sich neu auf. Der Verwurf wird geloggt
(`Historie der alten Reihe verworfen`).

**⚠️ Drei Reihen messen NICHT exakt dasselbe wie der Kartenname** und tragen
deshalb ein eigenes Label, damit das auf der Karte sichtbar ist statt
stillschweigend gleichgesetzt zu werden:
- JPY `NFP / Employment Change` ← **Employed Persons** (Japan fuehrt keine
  monatliche Beschaeftigungsaenderung; fuer den Score zaehlt die Richtung
  gegen den Vorwert, und die ist dieselbe Aussage)
- AUD `Retail Sales` ← **Household Spending** (ABS hat die Handelsumsatz-
  Reihe 2025 eingestellt; verifiziert als Monatsrate: *"increased 6 percent
  in June of 2026 over the previous month"*)
- JPY `Services Inflation` ← **CPI-Dienstleistungskomponente** des
  Innenministeriums, NICHT der Unternehmens-Dienstleistungspreisindex der BoJ

**Ausnahme, eng gefasst:** fehlt der Termin auf der Seite, darf er von der
SCHWESTERREIHE derselben Veroeffentlichung uebernommen werden - aber nur,
wenn beide denselben Berichtsmonat und dasselbe Jahr melden (`SIBLING`).
Aktuell nur `svc_CHF` ← `mfg_CHF`: procure.ch bringt beide Schweizer PMIs
in einer gemeinsamen Mitteilung. Weicht der Monat ab, bleibt der Eintrag
ohne Datum und wird nicht geschrieben.

### ⚠️ Zyklus-Untergrenze: Reihen mit Vorabschaetzung UND Endstand

`indCycleDaysCalc` misst den Zyklus als Median der echten Release-Abstaende.
Bei Reihen mit ZWEI Terminen je Periode wechseln sich kurze und lange
Abstaende ab - und der Median landet auf dem KURZEN. Gemessen an EUR
Employment Change: 21/70/21/68/23 Tage → Median 23, obwohl die Reihe
quartalsweise erscheint; JPY GDP ebenso mit 25 statt 90. Die Altersgrenze
hat beide dadurch nach gut zwei Monaten faelschlich auf 0 gesetzt, obwohl
die Quelle schlicht noch nichts Neues hatte.

Der angegebene Turnus (`ind.interval`) dient deshalb als **Untergrenze**
(`Math.max(median, turnus*0,6)`). Das wirkt ausschliesslich entschaerfend -
die Grenze kann nie strenger werden als vorher, echte Terminverschiebungen
(Feiertage, unregelmaessige Termine) laufen weiter durch. Bei kuenftigen
Aenderungen an der Zyklus-Messung diesen Fall mitpruefen: Prel/Final-Reihen
sind der Normalfall bei BIP und Beschaeftigung, nicht die Ausnahme.

Bei "Indikator veraltet"-Meldungen deshalb IMMER zuerst die TITLE-DIAG-
Zeile im Job-Log lesen und unterscheiden:
- Titel steht da MIT `[actual]`, aber kein Wert in `ind_data` → Regel-Luecke, fixbar.
- Titel steht da mit `[kein actual]` → Quellenproblem, Regel-Fix sinnlos.
- Titel steht gar nicht da → die Quelle fuehrt die Reihe nicht.

So gefunden und gefixt (2026-08-08): **Lohnwachstum** war in den RULES auf
USD gegated, obwohl fuer GBP (`Average Earnings incl. Bonus (3Mo/Yr)`),
JPY (`Average Cash Earnings YoY`), CAD (`Average Hourly Wages YoY`), EUR
(`Negotiated Wage Growth`), AUD (`Wage Price Index YoY`) und NZD (`Labour
Cost Index QoQ`) je eine Reihe MIT Actual existiert. Und **CAD Services
PMI** heisst `Ivey PMI s.a` und traf weder `services pmi` noch
`non-manufacturing pmi` - die App kannte die Zuordnung laengst
(`IND_EVENT_MATCHERS` hat `CAD:/ivey/`), nur der Workflow nicht.

**Echte Datenluecken (keine Quelle, kein Bug):** CHF Core CPI, CHF PPI,
CHF Services PMI, JPY Employment Change, JPY Services Inflation (CSPI,
bewusst aus den RULES ausgelassen), AUD Core CPI (Trimmed Mean), AUD
Retail Sales (ABS-Reihe 2025 eingestellt).

**Zweite, unabhaengige Baustelle (erledigt 2026-08-08):** im `ff_calendar`
hatten **82 bereits vergangene** Events immer noch kein Actual. Die
Unmatched-Diagnose der Enrichment-Stufe meldete NUR High/Medium - PMIs
laufen dort als "Low" und fielen still durch, ausgerechnet die
Indikatoren also, ueber die es nie eine Meldung gab. Die Diagnose zaehlt
jetzt jede Impact-Stufe; dazu gibt eine **Quellen-Diagnose** die rohen
FXStreet- und Alt-Payloads nach PMI-Reihen aus, damit die Frage nach
einer Ersatzquelle mit Messwerten statt Vermutungen beantwortet wird.

## ⚠️ "Release faellig, aber kein Wert" muss GEMELDET werden

Nutzer-Vermutung 2026-08-08, bestaetigt: "bei dem automatischen Update
bei neuen Releases [muss] einen Bug geben wenn die Quelle da nicht
gefunden wird". Es war eine LUECKE, keine Fehlrechnung.

`findIndEventHistory()` verwirft jedes Kalender-Event **ohne Actual**
(`if(!ev.actual...)return false`), und der Feed-Pfad kennt die betroffenen
Indikatoren teils gar nicht. Ein Release, das stattgefunden hat, dessen
Zahl aber von keiner Quelle kam, war damit **unsichtbar**: die Karte zeigt
unveraendert den ALTEN Wert mit dem ALTEN Datum, als waere er aktuell.
Erst nach `IND_STALE_CYCLES`=2 eigenen Zyklen greift die Altersgrenze -
bei einem monatlichen Indikator also erst nach rund zwei Monaten, ohne
ein einziges Signal dazwischen.

Loesung nach dem Grundsatz "nie schaetzen → Dashboard-Meldung":
`indAwaitingEvent(symId,ind)` sucht ein Kalender-Event, das (a) faellig
war (`AWAIT_GRACE_H`=6h Karenz), (b) NEUER ist als `ind.research.date`
und (c) immer noch keinen Actual hat. `awaitingIndicators()` sammelt sie;
sichtbar als **`AWAITING VALUE`** an der Indikator-Zeile (gestrichelter
Rahmen, bewusst ruhiger als das amberfarbene `OUT OF DATE`) und als
eigene Dashboard-Karte `awaitingNotifyHtml()`.

**Bewusst zwei getrennte Zustaende, nicht einer:** `OUT OF DATE` heisst
"zaehlt nicht mehr", `AWAITING VALUE` heisst "der angezeigte Wert ist
womoeglich ueberholt, wir haben die neue Zahl nur nicht bekommen". An der
ZEILE wird nur eine Marke gezeigt (`OUT OF DATE` gewinnt, weil sie den
Score-Beitrag 0 erklaert), im Dashboard erscheinen beide.

**⚠️ Grenze, die man kennen muss:** der FF-Feed umfasst nur diese +
naechste Woche. Eine verpasste Zeile rollt also binnen Tagen aus dem
Kalender und ist danach nicht mehr erkennbar - genau das ist beim Test am
2026-08-09 passiert (die PMI-Zeilen vom 3.-5.8. waren weg, die Erkennung
meldete korrekt 0). Die Meldung faengt den Fall also im Zeitfenster, sie
ist keine rueckwirkende Buchhaltung. Bei JEDER neuen Regel, die ein Event
ohne Actual verwirft, hier mitpruefen.

## Live-Status der acht Hintergrund-Feeds (`DATA_LIVE_OK`, 2026-08-25)

Bugreport: nach dem Privat-Stellen des GitHub-Repos luden Risk Sentiment und
Performance Ranking keine Daten mehr. Ursache: **alle zehn Live-Daten-JSONs**
laufen ausserhalb jedes Deploy-Mechanismus per anonymem `fetch()` direkt von
`raw.githubusercontent.com` (siehe `DATA_BASE`-Kommentar vor `const
DATA_BASE=...` in `index.html`) - das erfordert ein OEFFENTLICHES Repo, sonst
404. Details zur Produktionsadresse (Cloudflare Worker, nicht GitHub Pages):
`docs/workflow.md`.

Nutzer-Wunsch danach: "immer aktuelle Daten, nie veraltete" - bisher fiel ein
fehlgeschlagener Fetch komplett unter den Tisch, die App zeigte kommentarlos
den letzten synchronisierten Wert weiter. Jetzt trackt `DATA_LIVE_OK` (Objekt
bei `DATA_BASE`) fuer alle acht Quellen (`ind`/`bond`/`cot`/`sentiment`/
`price`/`news`/`risk`/`calendar`), ob der letzte Abruf DIESER Sitzung
erfolgreich war. `dataFeedStaleNotifyHtml()` zeigt bei mindestens einer
fehlgeschlagenen Quelle eine Dashboard-Notification-Karte (gleiches
`.stale-notify-card`-Muster wie `staleNotifyHtml()`/`awaitingNotifyHtml()`).
**Ersetzt bewusst KEINEN Wert** (Nutzer-Entscheidung: Warnung zusaetzlich,
nicht statt des alten Werts) - Cross-Device-Sync bleibt die einzige Quelle
ausserhalb der aktuellen Session, die alte Zahl ist echt, nur nicht mehr
live bestaetigt.

COT und Kalender haben je einen ZWEITEN, vom Repo unabhaengigen Live-Weg
(CFTC-Direktabruf bzw. FF-Live-Proxys) - `DATA_LIVE_OK.cot`/`.calendar`
spiegeln deshalb den finalen Erfolg NACH beiden Versuchen, nicht nur den
ersten DATA_BASE-Fetch.

**Ungeloest:** ein privates Repo bleibt damit weiterhin kaputt fuer diese
zehn JSONs - die Warnung macht es nur sichtbar, behebt es nicht. Echte
Loesung waere ein serverseitiger Proxy im Cloudflare Worker (der haelt einen
GitHub-Token als Secret und kann private Repos lesen) statt des anonymen
Client-Fetches - der Worker-Code liegt aber NICHT in diesem Repo (siehe
`docs/workflow.md`), kann also nicht von hier aus umgesetzt werden.

## ⚠️ EUR-PMI-Kalendermatcher: "Final" nicht vergessen

`IND_EVENT_MATCHERS['Manufacturing PMI'/'Services PMI']` hat fuer EUR ein
VERANKERTES Muster, damit "German Final Manufacturing PMI" und die
spanische/italienische/franzoesische Reihe (alle ebenfalls als EUR
getaggt) draussen bleiben. Genau diese Verankerung hat bis 2026-08-08 aber
auch das Aggregat selbst ausgesperrt: Forex Factory nennt es **"Final
Manufacturing PMI"**, und `final ` stand nicht in der Praefix-Liste - EUR
war die EINZIGE Waehrung mit null Treffern. Bei kuenftigen Aenderungen an
diesem Muster IMMER gegen die echten FF-Titel testen, nicht nur gegen den
theoretischen Reihennamen.

## ⚠️ Verlaufschart: die Reihe kommt aus DEMSELBEN Feed wie der Wert

Merksatz aus dem Bugreport 2026-09-02 (Details: `docs/CHANGELOG.md`):
**`ind.chartHist` ist NUR der Kalender-Pfad** — es wird ausschliesslich von
`adoptChartHist()` aus `ind_data.json` (`historyFull`) gefuellt. Ein
Indikator, dessen angezeigter Wert aus einem ANDEREN Feed stammt, bekommt
darueber nie einen Chart, egal wie lange man wartet.

Wer einen Indikator an eine neue Quelle haengt, muss deshalb BEIDES
anbinden — den aktuellen Wert und die Reihe. Fuer die Reihe ist
`indChartSeries(ind,symId)` (`js/main.js`) die eine Stelle; sie faellt der
Reihe nach zurueck auf:

| Quelle | Feld | Indikatoren |
|---|---|---|
| `ind.chartHist` | `historyFull` aus `ind_data.json` | Kalender-Indikatoren |
| `bond_data.json` | `[ccy][base].series` | 2Y/10Y Bond Yield |
| dieselben zwei Reihen | 10Y − 2Y je Tag | 2Y/10Y Spread |
| `cot_data.json` | `symbols[ccy].history` via `cotHistRowMetrics()` | COT long%/short%/WoW |
| `sentiment_data.json` | `series` bzw. `history` (AAII) | VIX, Fear&Greed, AAII |
| `ind.valHist`/`valDates` | lokal mitgeschriebene Releases | Kalender-Indikatoren mit noch kurzer `historyFull` |

Zwei Punkte, die dabei bewusst so sind:
1. **Abgeleitete Reihen werden NICHT in `ind.chartHist` persistiert.** Sie
   kommen bei jedem Laden frisch aus dem Feed; im `snap()`-Schnappschuss
   (Undo-Stapel UND Cloud-Sync) waeren es zehntausende Punkte extra.
2. **Ohne Reihe wird keine erfunden.** Kuratierte Einzelwerte
   (`IND_RESEARCH_DATA`) haben nur einen Stand — dort bleibt der Chart leer,
   mit einem Hinweistext, der genau das sagt (kein „baut sich auf", das dort
   nie eintritt). Undatierte Punkte aus `valHist` (Erstkontakt-Seeding, siehe
   `trackIndValues()`) zaehlen ebenfalls nicht: ohne echtes Release-Datum
   gibt es keinen Punkt auf der Zeitachse.

## Preisdaten: `price_data.json` — Schluss aus TradingView, Dochte aus Yahoo

`price_data.json` enthält je Asset `{source, invert, series:[…]}`. Ein Tag steht
entweder als `[Datum, Close]` oder — seit 2026-09-13 — als
`[Datum, Close, Open, High, Low]`. Abgedeckt sind die acht FX-Währungen (über
ihr liquidestes USD-Paar, `invert:true` bei USD/XXX-Notierungen) plus GOLD,
SILVER, OIL, BTC, DAX, SP500 und NAS. Alles andere (Yields, GER100,
Einzelaktien) hat **keine** Reihe; der Preischart sagt das dort ausdrücklich,
statt etwas zu zeichnen.

**Zwei Quellen, zwei Rollen — und das ist Absicht:**

- Der **Schluss** kommt vom TradingView-Scanner und wird **nie** angefasst. Er
  hängt an Tagesperformance, Marktrelevanz-Gewichtung der Indikatoren,
  Korrelationen und der Saisonalitäts-Überlagerung.
- **Open/High/Low** kommen aus dem Yahoo-Backfill und tragen **keine
  Richtungsaussage**. Der Kerzenkörper ist deshalb weiter **close-to-close**
  (Vortagesschluss → Schluss), der Docht ist das gemessene Tageshoch/-tief,
  **auf den Körper geklemmt**. Gemessen am 2026-09-13: vom echten Open aus
  gezeichnet wechselten 352 von 710 EUR-Kerzen ihre Farbe, weil die beiden
  Quellen den Handelstag verschieden schneiden.

## Alte Kerzen in `price_ohlc.json` (seit 2026-11-16, 735)

- **`price_data.json`**: Schluss **jedes** Tages (1100-Punkte-Fenster); Open/High/Low **nur die letzten 183 Tage** (`KERZEN_TAGE`)
- **`price_ohlc.json`**: Open/High/Low davor, `[Datum, Open, High, Low]`, Rohnotierung wie `price_data.json`
- **Schreiber**: `tools/kerzen-auslagern.mjs` — Workflow-Schritt *Move old candles* nach beiden Preis-Schreibern; `backfill-ohlc.yml` holt vorher mit `--einlesen` zurück
- **App**: `priceSeriesFor()` (Score, 1D-Trend, Marktrelevanz, Ranglisten) **nie mit Archiv**; `priceSeriesAnzeige()` → `preisReiheLang`, Trades = Anzeige mit Archiv
- **Laden**: `kerzenArchivBei(id, von)` — nur wenn ein Chart vor die 183-Tage-Grenze zeigt (Price-Karte 1Y+, Data-Seite, Trades)
- *Warum*: 896/900 KB, hochgerechnet 1167 KB; Score braucht nur den Schluss (100 Tage reichen nicht: Marktrelevanz ≥ 5 Release-Tage)
- Geprüft von `check/kerzenarchiv.js`

## ⚠️ Wie groß darf ein Live-Feed werden? (Regel seit 2026-09-14)

**Ein Feed, der beim Nutzer nicht mehr ankommt, sieht nicht nach einem Fehler
aus, sondern nach fehlenden Daten.** Gemeldeter Fall: der OHLC-Backfill hat
`price_data.json` von 512 auf 1299 KB gebracht und damit die damalige
8-Sekunden-Frist gerissen; auf dem iPad standen der PRICE-Streifen und die
S&P-500-Kachel leer, obwohl drei Jahre Historie in der Datei liegen.

Daraus drei feste Regeln, erzwungen von `check/feedgroesse.js`:

1. **Große Feeds werden minifiziert geschrieben** (`JSON.stringify(obj)`, keine
   Einrückung). Bei `price_data.json` waren 31 % der Datei Leerzeichen.
   Ausgenommen sind die kleinen Dateien (< 200 KB) — dort ist das Nachsehen im
   Repo mehr wert als die Kilobytes.
2. **Kein Gleitkomma-Rauschen in Open/High/Low.** Yahoo liefert
   `102.01000213623047` für einen Wert mit zwei sinnvollen Stellen. `toPrecision(7)`
   reicht; danach **wieder auf den Körper klemmen**, sonst rutschen Dochte
   einen Hauch unter den Schluss (gemessen: 115 von 12 229).
3. **Deckel:** 900 KB je Datei, 3500 KB für alle zusammen — sie werden beim
   Start parallel geholt und teilen sich die Leitung.

Die Abruf-Frist steht an **einer** Stelle (`FEED_TIMEOUT_MS` in `js/main.js`),
nicht an zwölf. Eine zu knappe Frist sieht auf einer langsamen Leitung immer
wie ein Datenausfall aus.

## ⚠️ Dochte für die Anleiherenditen: genau EINE Quelle existiert

Gemessen (`probe-ohlc-sources.yml`, Runde 3 am 2026-09-14), nicht vermutet:

| gesucht | Symbol | HTTP | Tage | mit Docht |
|---|---|---|---|---|
| **US 10Y** | **`^TNX`** | 200 | 1255 | **99 %** |
| US 5Y / 30Y / 13W | `^FVX` `^TYX` `^IRX` | 200 | 1255 | 99 / 99 / 88 % |
| US 2Y | `^US2Y` | **404** | – | – |
| US 2Y (Future) | `2YY=F` | 200 | 1255 | 72 % |
| DE, GB, CH, JP, CA, AU, NZ 10Y | 9 Symbole geprüft | **alle 404** | – | – |

Von sechzehn Renditen-Tickern bekommt also **genau einer** eine Historie mit
Dochten. `2YY=F` ist ein **Future auf** die Zweijahresrendite, nicht die
Kassarendite — eine andere Zahl unter derselben Überschrift kommt nicht in die
Datei. Die übrigen fünfzehn wachsen nur vorwärts, einen Docht pro Tag, und
sagen das in ihrer Fußzeile („N with a measured high/low") samt Erklärung im
Tooltip (`abDochtGrund`).

## ⚠️ `ind.research.unit` ist eine ART, kein Suffix

`unit` ist ausschließlich `'count'`, `'level'` oder `'percent'` — eine
Klassifizierung für das Hinweis-Badge (`IND_UNIT_LABEL`), **kein anhängbares
Zeichen**. Wer es an einen Wert hängt, schreibt `115000count` in den Chart
(gefunden 2026-09-05 an den Event-Kärtchen des Preischarts, die dieselbe
Formatierung nutzen wie `indHistChart` — der Fehler steckte dort schon länger,
war nur nie sichtbar, weil die meisten Indikatoren gar kein `unit` tragen).

Ein echtes Suffix gibt es nur bei abgeleiteten Reihen; das liefert
`indChartSeries()` als `_cs.unit` (`'%'`). Zahlen selbst formatiert
`fmtIndVal(v, unit)`: ab 10.000 mit Tausendertrennzeichen, sonst auf zwei
Nachkommastellen gerundet — **keine** K/M-Abkürzung, die würde Stellen
verschlucken.

## Indikator-Historie: wie tief und warum (seit 2026-09-07)

Der Kalender-Abruf (`update-ff-calendar.yml`) holt die Tiefen-Historie in
**60-Tage-Häppchen**: Häppchen *i* deckt die Tage 95+60·*i* bis 95+60·(*i*+1)
ab. Drei Werte hängen zusammen und dürfen nie auseinanderlaufen:

| Wert | Ort | Bedeutung |
|---|---|---|
| `IND_HIST_MAX_FROM` | `js/main.js` | was die Zeitraum-Leiste als `Max` **anbietet** — heute `2007-01-01` |
| `HIST_FULL_FROM` | Workflow | ab wann beim Zusammenbauen **behalten** wird |
| `TARGET_CHUNKS` | Workflow | wie weit überhaupt **geholt** wird — heute 119 |

`check/rules.js` Regel 8 prüft die drei gegeneinander und rechnet den
Häppchen-Bedarf gegen das **heutige** Datum, meldet sich also von selbst,
wenn 119 mit den Jahren nicht mehr reicht.

**Feste statt rollende Untergrenze.** Bis 2026-09-07 kappte der Workflow
rollend auf 3 Jahre (`HIST_FULL_DAYS=1095`). Das ist falsch, sobald die
Oberfläche einen festen Zeitraum anbietet: 2007 wäre im Jahr 2027 still wieder
weggeworfen worden, während die Leiste ihn weiter anbietet.

**Wie weit die Quelle reicht — gemessen am 2026-09-07** (Workflow
`Probe indicator history depth`, Lauf 1):

| Jahr | HTTP | Events im Januar-Fenster | davon mit Actual |
|---|---|---|---|
| 2006–2012 | 200 | **0** | 0 |
| 2013 | 200 | 40 | 2 |
| 2014 | 200 | 584 | 527 |
| 2016 | 200 | 700 | 589 |

HTTP 200 und trotzdem null Events: der Kalender von
`economic-calendar.tradingview.com` **beginnt 2013**. Das ist keine Drosselung
und kein Fehler, sondern die Grenze der Quelle. `TARGET_CHUNKS` steht deshalb
auf **82** (rund 2012-12) — jedes weitere Häppchen wäre ein garantierter
Leerabruf, stündlich. `HIST_FULL_FROM` bleibt auf 2007, damit eine später
ergänzte, tiefere Quelle nichts verliert.

⚠ Wer die Jahre davor will, braucht eine **zweite Quelle** — und muss wissen:
Statistikämter und FRED liefern nur **Actuals**, keine Forecasts. Ohne
Forecast gibt es keine Überraschung, und ohne Überraschung fließt ein Wert
nicht in den Score. Solche Jahre würden die Balken verlängern, aber weder die
Forecast-Linie noch die Score-Historie.

Deshalb steht neben der Leiste das
**echte** Anfangsdatum der jeweiligen Reihe (`series starts …`), sobald der
gewählte Zeitraum weiter zurückreicht als die Daten. Aufgefüllt oder
hochgerechnet wird nichts (Grundsatz „nie schätzen/raten").

**Chart-Historie wird nicht gespeichert.** `ind.chartHist` ist reine
Feed-Ableitung und steht seit 2026-09-07 nicht mehr im Schnappschuss (siehe
`SNAP_REPLACER`, `docs/state-sync.md`) — sonst hätte die tiefere Historie den
localStorage sofort wieder gesprengt.

## Wie ein Indikator seine Datenreihe findet (seit 2026-09-07)

Der Abgleich läuft über den **Namen** des Indikators, nicht über eine ID. Das
ist die empfindlichste Stelle der ganzen Datenkette — dreimal derselbe
Bugreport (AUD GDP) ging darauf zurück.

`feedEntryFor(feed, name)` in `js/main.js`:

1. **Exakt**: `feed[stripPeriodSuffix(name).base]` — der Normalfall.
2. **Kanonisch** (Rückfall): `kanonIndName()` räumt den Zeitraum in *beiden*
   Schreibweisen ab (`QoQ`/`q/q`, `YoY`/`y/y`, `MoM`/`m/m`), kleinschreibt und
   normalisiert Leerzeichen. `GDP Growth QoQ` und `GDP Growth q/q` zeigen
   damit auf dieselbe Reihe.
3. **Nur bei Eindeutigkeit**: passen mehrere Feed-Schlüssel auf denselben
   kanonischen Namen, wird **nichts** zugeordnet. Eine falsche Reihe wäre
   schlimmer als eine leere. Stand 2026-09-07: 0 Kollisionen über alle 109
   Einträge der acht Währungen.

**Regel für neue Indikatoren:** der Name im Zustand und der Schlüssel im Feed
müssen kanonisch übereinstimmen. Ist das nicht der Fall, meldet
`check/display.js` (2d) das als *stillen Verlust* — aber nur, wenn es die
Reihe wirklich gibt. Führt die Quelle den Indikator für diese Währung gar
nicht (z. B. NZD PPI), ist das eine ehrliche Lücke und kein Fehler.

**Anzeige vs. Schlüssel:** angezeigt wird `indName(ind)` — dort steht der
Zeitraum immer nur einmal. Der *gespeicherte* Name bleibt unverändert, weil
Feed, Kalender und Recherche über ihn zusammenfinden. Wer den Namen ändert,
kappt die Verbindung zu den Daten.

## ⚠ Retail Positioning: dieselbe Zahl, zwei Blickwinkel — beide beschriftet

Myfxbook führt **Paare, nicht Beine**. „95 % long NZD/JPY" heißt für den
Neuseeland-Dollar long und für den Yen short — dieselbe Zahl, entgegengesetzte
Aussage. Daraus entstand am 2026-09-14 ein gemeldeter Widerspruch: der
Sentiment-Tab zeigte *„NZDJPY 95 % long"*, die JPY-Kachel daneben *„5 %"*.

**Seit 2026-10-27 (VERSION-CHECK-646) gilt auf der Retail-Karte der
Asset-Seite:** die eigene Währung steht **immer vorn**, Name **und** Zahl
werden gemeinsam gedreht (Nutzer: *„immer die Währung an erster Stelle
schreibst aber nur auf der Karte also musst du dann auch die Werte dahinter
teilweise drehen“*). Auf der USD-Karte steht also *USD/NZD 22 % long* statt
*NZD/USD 78 % long*. Der Kern der Regel vom 2026-09-14 bleibt: **eine Zahl
gehört immer zu genau dem Namen daneben** — verboten ist die gedrehte Zahl
neben dem ungedrehten Ticker. Der **Sentiment-Tab** zeigt weiter die
Broker-Quote. Die Karte nutzt dafür `nameAsset` + `langAsset`.

**Regel bis 646 (Karte), weiter gültig für den Sentiment-Tab:** eine
Retail-Zeile zeigt **die Quote des Brokers, unverändert**. Gedreht wird nur, was über das ganze Buch aussagt — und das
trägt dann ausdrücklich das Kürzel des Assets im Text.

| Feld in `abRetailZeilen()` | Bedeutung | wo es hingehört |
|---|---|---|
| `lang` / `kurz` | Broker-Quote, unverändert | Tooltip der Karte (*Broker quote …*); Sentiment-Tab |
| `nameAsset` | Paar mit diesem Asset vorn (`USD/NZD`) | **Name jeder Zeile der Karte** (seit 646) |
| `langAsset` | dieselbe Quote auf dieses Asset gedreht | **Zahl jeder Zeile der Karte** (seit 646), Kopfzahl, Fußzeile, **`retailBiasFor()` / Score** |

**Warum es beides braucht und der gedrehte Wert nicht einfach wegfallen kann:**
bei USD steht das Asset mal vorn (USD/JPY) und mal hinten (EUR/USD). Ein
Mittelwert über ungedrehte Zeilen wäre die Vermischung zweier Blickrichtungen
in einer Zahl — und der Score würde messen, wie die Menge in irgendwelchen
Paaren steht statt auf diesem Asset.

Sichtbar gemacht wird die Seite durch das **hervorgehobene Kürzel im
Paarnamen** (`.ab-bar-me`). Das frühere ⇄-Zeichen für „gedrehte Quote" ist
damit weggefallen; es markierte eine Drehung, die es nicht mehr gibt.

⚠ **Wer eine dieser beiden Größen anfasst, muss prüfen, welche der beiden er
meint.** `retailBiasFor()` liest ausschließlich `langAsset` — mit `lang` würde
der Score still die falsche Seite bewerten, ohne dass irgendwo ein Strich oder
eine Fehlermeldung erscheint.

---

## ⚠️ Schwellen gehören zur Reihe, nicht zur Kennzahl (2026-09-15)

**Regel, die aus dem Put/Call-Bug entstanden ist:** Eine Schwelle, die aus
der Fachliteratur oder von einem Datenanbieter stammt, gilt für **dessen**
Zeitreihe — nicht automatisch für die eigene, auch wenn beide dieselbe
Kennzahl heißen.

**Der Fall:** Die App zeigt eine Put/Call-Ratio und wertete sie an den
gängigen Marken `≥1.0 = Angst` / `≤0.7 = Sorglosigkeit` aus. Diese Marken
gelten für die **CBOE-Total**-Ratio (Median ≈ 0,95). Der Workflow summiert
aber Calls und Puts über **alle US-Optionsbörsen** aus dem
OCC-`daily-volume-totals`-Report — das ist eine Mischung aus Equity-, Index-
und ETF-Optionen, und deren Median liegt bei **0,76**. Folge, an 84
Handelstagen gemessen: `≥1.0` wurde **nie** erreicht (Reihenmaximum 0,93),
`≤0.7` traf 26,2 % der Tage. Ein Extrem, das nie oder ständig anschlägt.

**Zum Vergleich, CBOE am 01.09.2026:** Total 0,95 · Equity 0,67 · Index 1,03.
Drei Reihen, drei Niveaus, ein Name.

### Woran man es erkennt

Die Frage ist nicht „ist die Zahl richtig gerechnet", sondern **„ist es
dieselbe Reihe, aus der die Schwelle stammt"**. Konkret prüfen:

1. **Aggregationsebene** — Equity-only, Index-only, oder alles zusammen?
2. **Quelle** — CBOE, OCC, ein Broker, ein ETF-Proxy? Die summieren
   unterschiedliche Universen.
3. **Gegenprobe an den eigenen Daten** — wie oft schlägt die Schwelle in der
   eigenen Historie an? Liegt das weit weg von dem, was sie bedeuten soll
   (ein „Extrem" sollte grob 5–10 % der Zeit gelten), passt sie nicht.

### Was stattdessen gilt

**Schwellen aus der eigenen Verteilung ableiten** (Perzentile über ein
rollierendes Fenster), nicht aus einer Faustzahl. Das passt sich jeder Reihe
an und ist die Praxis der Sentiment-Dienste. Umsetzung: `pcThresholds()` in
`js/main.js`, geprüft von `check/putcall.js`.

**Zwei Einschränkungen, ebenfalls gemessen:**

- **Mindesthistorie** (`PC_MIN_HIST` = 60): darunter keine Extrem-Aussage.
  Lieber „noch keine Basis" als eine erfundene Marke.
- **Robustheit** (`PC_MAX_SPREAD` = 15, gemessen am **Roh**-Spread p90/p10):
  Perzentile sind gegen einzelne Ausreißer robust, nicht gegen eine Reihe,
  die überwiegend aus ihnen besteht. Die dünnen Währungs-ETFs streuen roh um
  Faktor 65–210, gesunde Reihen um 1,4–7,2.

### Wo die Regel sonst noch greift

`sentEval()` trägt für **VIX** (≥28/≤13) und die **Fear&Greed-Indizes**
(≤25/≥75) weiterhin feste Grenzen. Das ist hier **richtig**: beide sind
normierte Skalen, die der Herausgeber selbst so publiziert — der
Fear&Greed-Index ist per Konstruktion 0–100 mit definierten Zonen, der VIX
eine standardisierte Volatilitätsrechnung. Bei Put/Call war die Zahl dagegen
eine **selbst zusammengesetzte** OCC-Summe. Faustregel: **kommt die Zahl
fertig von der Quelle, dürfen ihre Schwellen mitkommen; wird sie im eigenen
Workflow gebildet, müssen die Schwellen aus den eigenen Daten kommen.**

## ⚠️ Der Name eines Indikators ist ein Versprechen (2026-09-15)

Aus demselben Fall: die App hatte eine Karte „Net Options Flow", die
`(Call−Put)/(Call+Put)` aus **EOD-Kontraktvolumen** rechnete. In der Branche
bedeutet der Begriff aber **Käufe minus Verkäufe** — Trades gegen Bid/Ask
klassifiziert, prämiengewichtet, meist delta-adjustiert. Im Volumen zählen
ein gekaufter und ein verkaufter Put identisch, obwohl sie entgegengesetzte
Positionen sind.

**Regel:** Trägt eine Karte einen Fachbegriff, muss sie das messen, was der
Begriff bedeutet — oder anders heißen. Was sie **nicht** kann, gehört
sichtbar in den Info-Text, nicht nur in einen Code-Kommentar. Die Karte
heißt jetzt „Call/Put Balance" und sagt ausdrücklich, dass sie
volumenbasiert ist.

**Quellenlage für einen echten Options Flow** (Recherche 2026-09-15):

| Komponente | Lage |
|---|---|
| Prämie | machbar — Yahoo liefert `bid`/`ask`/`lastPrice` je Kontrakt, der Sammellauf holt die Ketten schon komplett und wirft alles außer `volume` weg |
| Delta | machbar für heute (Marketdata-Greeks oder Black-Scholes aus der IV). Rückwirkend **nicht**: bei `?date=` sind `iv`/`delta`/`gamma` laut Doku null |
| Richtung | ohne Trade-Ticks mit NBBO nicht messbar; frei nirgends verfügbar (CBOE LiveVol, Polygon nur kostenpflichtig) |

Gemessen wird das von `.github/workflows/probe-options-flow-sources.yml`,
bevor Sammelcode entsteht — dasselbe Vorgehen wie bei der OHLC-Quellensuche.


---

## ⚠️ Optionsketten: zwei Fallen, die stille falsche Werte erzeugen (2026-09-19)

Beide beim Vergleich eines Gold-Charts mit einem fremden Tool gefunden
(„die Kurve und ausschlage bewegen sich nicht ansatzweise gleich"). Beide
erzeugen **keinen Fehler im Log** — die Reihe sieht vollständig aus.

### 1. Ein Gate im falschen Zweig schreibt Phantom-Handelstage

Der Sammelschritt hatte eine Wochenend-Sperre, aber nur im `schedule`-Zweig:

```bash
if [ "$GITHUB_EVENT_NAME" = "schedule" ]; then
  DOW=$(date -u +%u); if [ "$DOW" -ge 6 ]; then exit 0; fi   # ⚠ nur hier
else
  echo "manual dispatch - EOD gate bypassed for verification"
fi
```

Ein manueller Lauf umging sie **und schrieb dabei**. Ergebnis: in 12 von 13
Reihen lagen Samstags- und Sonntagspunkte, paarweise mit demselben Wert
(Yahoo liefert am Wochenende den Freitagsstand). Gold trug 71 Punkte in
einem Fenster mit 65 Werktagen.

**Regel:** Ein Gate, das eine Zeitreihe schützt, darf nicht vom Auslöser
abhängen. *Verifizieren heißt nachsehen, nicht schreiben* — der Fetch darf
bei einem Testlauf gern durchlaufen und loggen, der Schreibpfad nicht.

**Und auf der Leseseite absichern:** `pcRawSeries()` filtert Wochenendtage
zentral, damit eine Altlast in der Datei nirgends mehr in eine Rechnung
eingeht. Dieselbe Klasse wie bei den Kerzen (`check/kerzen.js`) — auch dort
trugen die Feeds Wochenendtage mit wiederholtem Freitagswert.

### 2. Ein gescheiterter Teil-Abruf wird als Null mitgezählt

Die Kette wird pro Verfallstermin geholt und aufsummiert. Vorher:

```bash
VALS=$(node -e '…catch(e){console.log("0 0");}')   # ⚠ Fehler sieht aus wie leer
CV=$((CV + ${VALS%% *})); NEXP=$((NEXP+1))
```

Ein fehlgeschlagener Abruf war von einer legitim leeren Kette **nicht
unterscheidbar**. Die Tagesratio entstand dann aus einer halben Kette. Fällt
ein call-lastiger Verfall weg, springt sie nach oben — so entstanden die
GLD-Ratios von 4,2 / 5,0 / 5,9 bei einem Median von 0,72, gehäuft an einem
Wochentag (Do-Median 0,98 gegen 0,63–0,75 sonst; dasselbe bei EUR 1,54×,
GBP 1,64×, JPY 2,00×, aber **nicht** bei SPY/QQQ/USO).

**Regel:** Wo über mehrere Teil-Abrufe summiert wird, muss „leer" von
„gescheitert" unterscheidbar sein, und ein unvollständiger Satz darf **gar
keinen** Punkt erzeugen. Ein Teilergebnis, das wie ein Gesamtergebnis
aussieht, ist schlimmer als eine Lücke.

### Auswertung: gleitender Median, nicht Mittelwert

Wo die Quelle solche Artefakte enthalten *kann*, ist ein gleitender **Median**
dem Mittelwert vorzuziehen: er ignoriert einen Einzelausreißer, statt ihn
über das ganze Fenster zu verschleppen — und er erfindet nichts, denn jeder
ausgegebene Wert ist ein echter gemessener Tag. Kappen oder Interpolieren
wären dagegen geschätzte Werte und damit nach Regel 4 ausgeschlossen.

### ETF-Proxy ist ein anderer Markt, nicht dieselbe Zahl

Ein Vergleich mit fremden Tools geht oft schon daran schief: diese App liest
die Optionen des **ETF** (GLD für Gold, SPY für den S&P, FXE für den Euro),
weil es für die meisten Währungen und Rohstoffe keinen frei zugänglichen
eigenen Optionsmarkt gibt. Ein Terminmarkt auf dasselbe Underlying hat andere
Teilnehmer und andere Absicherungsmuster. Gleiche Kennzahl, anderes
Universum — eine Abweichung ist dort zu erwarten und kein Rechenfehler.


---

## ⚠️ Ein Anteil kennt die Stückzahl nicht (2026-09-19)

**Regel aus einem Nutzer-Einwand**, der genauer war als meine Erklärung:
*„wenn an einem Tag ganz wenig Optionen gehandelt wird können einzelne Käufe
sich ja extrem auswirken"*.

Jede Kennzahl der Form `(A−B)/(A+B)` — Call/Put-Balance, Retail-Netto,
Bull-Bear-Spread — ist ein **Anteil** und damit unabhängig von der Größe der
Stichprobe. `10:2` ergibt exakt denselben Wert wie `10.000:2.000`.

Das ist beim Vergleich über Zeit erwünscht (sonst misst man Aktivität statt
Richtung), erzeugt aber eine Falle: **an einem dünnen Tag misst die Zahl
einzelne Teilnehmer, sieht aber aus wie ein Markt.** Gemessen an der
Options-Balance, Verschiebung durch einen einzelnen 80-Kontrakt-Block:

| Tagesvolumen | Verschiebung |
|---|---|
| 40 | 1,333 — Vorzeichen dreht |
| 1.500 | 0,068 — sichtbar |
| 30.000 | 0,004 — unsichtbar |

**Regel:** Wo eine Anteilszahl aus einer zählbaren Grundgesamtheit entsteht,
gehört eine **Mindestgröße** dazu, und die muss an *beiden* Enden dieselbe
sein — im Sammellauf (schreibt den Punkt gar nicht erst) und in der App
(zeigt ihn nicht an). Bei den Optionsreihen sind das `VOL_CUTOFF` und
`PC_THIN_VOL`, beide 5.000; `check/putcall.js` vergleicht sie miteinander.

**Und die Grundgesamtheit muss mitgespeichert werden.** Wer nur das
Verhältnis ablegt, kann später nicht mehr unterscheiden, ob hinter einem
Wert 12 oder 12.000 Kontrakte standen — und ein sonst liquides Asset kann an
einem Feiertag einbrechen. Die Options-Reihen tragen deshalb seit dem
19.09. ein drittes Feld: `[Datum, Ratio, Volumen]`.

## country_data.json — Country profile (seit 2026-10-25, nur Anzeige)

| Teil | Quelle | Takt |
|---|---|---|
| `wb.countries` (BIP-Verwendung, Exporte/Importe, Leistungsbilanz, Schulden, Wachstum, Arbeitslosigkeit, Exportmix) | Weltbank WDI-API, 17 Kennzahlen, 13 Länder (8 Währungsräume + DE/FR/IT/ES/NL), je jüngster Jahreswert `[Jahr, Wert]` | einmal am Tag (`wb.fetched`) |
| `y10` IT/FR/ES/DE | TradingView-Scanner `TVC:xx10Y` | jeder Werktag angehängt, 800 Tage |
| `snb.series` | SNB-Datenportal, Cube `snbgwdchfsgw` (Mio. CHF) | wöchentlich |
| `china.pmi`, `boe.votes` | Kalenderarchiv `cal_hist/` (kein neuer Abruf) | mit dem Kalender |

- **Fällt eine Quelle aus, bleibt ihr alter Stand**; die anderen laufen weiter (`continue-on-error`).
- **Kein Score-Teil.** China-PMI und BoE-Stimmen wurden gemessen und haben keinen Vorhersagewert (CHANGELOG 632).
- Rohstoff-Feed: **GAS** (TTF, `ICEEUR:TFM1!`, Historie `TTF=F`) und **LNG** (JKM, `NYMEX:JKM1!`, eigene Aufzeichnung) — nur Anzeige im Country profile.

## Saisonalitaet (`seasonality_data.json`, Schritt *Fetch seasonality*)

- Yahoo-Monats-Bars, 15 Jahre, Monat **in der Zeitzone der Boerse je Bar**
  (`Intl`, nie der heutige Versatz - Sommerzeit-Fehler vom 25.10.2026).
- Waehrungen: **Korb gegen die sieben anderen** aus den 28 Paaren
  (`EURAUD=X` …), wie `korbReihe` in der App. Paare unter `pairs`, nur Anzeige.
- Non-FX: GLD, SLV, USO, SPY, QQQ, ^GDAXI, BTC-USD, ETH-USD; US 10Y = ^TNX in bp.
  Die anderen Renditen haben keine freie 15-Jahres-Monatsreihe.
- Was ein Lauf nicht rechnen kann, behaelt seinen letzten Stand.
- Waechter: `check/saisonfeed.js` (Workflow-Block), `check/seasretail.js` 8 (Seite).

## TradingView benennt Reihen um (2026-11-10)

- **Ein Titel, der in `cal_hist` steht, wird nicht zwingend noch geliefert.** `cal_hist` ist ein Archiv. Was TradingView JETZT führt, zeigt nur die Sonde `probe-tv-titel.yml` (`tools/tv-sonde.mjs`, Runner).
- **Neuer Titel am selben Tag mit gleichem Wert = Umbenennung, keine Zweitfassung.** Erst die Sonde laufen lassen, dann die Regel ändern.
- **Fällt eine Reihe aus `ind_data.json`, zeigt die App ihren Startwert** — Abschnitt B der Sonde listet jede Reihe ohne Treffer (`!!`).
- **Verschwundene Reihe wird nicht durch eine ähnliche ersetzt** (anderer Indikator) — Entscheidung des Nutzers.

## Hochgerechnete Werte (2026-11-10, Ausnahme von „nie schätzen“)

- **Nur auf ausdrückliche Ansage des Nutzers**, nie von selbst.
- **Ort:** `feed_zusatz.json` — Wert, Prognose, Datum, Rechnung mit Spanne. Eingespielt von `tools/feed-zusatz.mjs` (Workflow).
- **Sichtbar:** Marke **EST** in der Indikatorzeile, Rechnung im Tooltip. Zählt voll im Score.
- **Befristet:** ein jüngerer oder gleich alter echter Release ersetzt ihn automatisch. Erledigte Einträge aus der Datei löschen.

## sektor_data.json — Sectors der MACRO-Zeile (seit 2026-11-12, nur Anzeige)

- **Nutzer:** *„die Wirtschaft soll in jeden Sektor auseinander genommen werden … jedes Investment … jede Nachfrage jeden Markt egal ob Haus oder yields"*; 2026-11-12 *„Mach nur anzeigen"* → **kein Score-Teil**.
- **Katalog:** `js/sektoren-katalog.js` (EINE Liste für Feed und App). Je Zeile Titel-Muster des TradingView-Kalenders in Rangfolge, oder `ind` (Wert aus `ind_data.json`, damit Haupt-Tabelle und Sectors dieselbe Zahl zeigen), oder `anl` (Rendite aus `bond_data.json`).
- **Feed:** Workflow-Schritt *Build sector view* → `node tools/sektoren.mjs`; kein Netz, liest `cal_hist/`, `ind_data.json`, `bond_data.json`.
- **Nie geschätzt:** ohne Veröffentlichung in `SEKTOR_FRISCH_TAGE` (200) gibt es die Zeile nicht. Dieselbe Veröffentlichung nie in zwei Zeilen.
- **EUR nur Eurozone** (Länderzeilen mit Vorsatz German/French/Italian/Spanish ausgeschlossen).
- **Zeitraum** (y/y, m/m, q/q) steht nicht im Katalognamen, er kommt aus dem Titel der Quelle (NZD-CPI ist q/q).
- **Volle Historie** je Währung in `sektor_hist/<CCY>.json` (seit 717): Archiv-Reihen ab 2016 (`cal_hist`), Haupt-Indikatoren aus `historyFull`, Renditen wöchentlich. Gemessen 2026-11-12: 658 KB roh für alle 8, USD 218 KB (47 KB gzip). Geladen nur beim Aufklappen, kein localStorage.
- Wächter: `check/sektoren.js`.

## stock_data.json — Kategorie Stocks (seit 2026-11-13, nur Anzeige)

- **Nutzer:** *„neue Kategorie … stocks also Aktien … nvidia, amd, Intel, Apple, Google … neue Karten zu wichtigen Indikatoren also ich kenne zB PE“*.
- **Werkzeug:** `tools/aktien.mjs` (Workflow-Schritt *Fetch stock fundamentals*). Quellen geprüft mit `tools/aktien-sonde.mjs` (Workflow *Probe stock fundamentals sources*):
  - **Yahoo quoteSummary** (Cookie + Crumb): Forward/TTM P/E, P/S, EV/EBITDA, PEG, Margen, Wachstum, ROE, Debt/Equity (Yahoo liefert % → `/100`), Dividende, Analysten-Verteilung, Kursziele, nächste Zahlen, institutioneller Anteil, Insider.
  - **SEC EDGAR companyfacts** (UA ohne persönliche Angaben): Quartalsumsatz, Gewinn, operativer Cashflow, Capex, Aktienzahl → TTM-Reihen, P/E-/P/S-/P/FCF-Verlauf, 3-Jahres-Schnitt.
  - **Yahoo chart 10y/1wk (adjclose):** Wochenkurse für den Verlauf.
- **Regeln:**
  - 10-Q-Cashflows sind Jahr-bis-heute → Quartal = Differenz zweier YTD-Werte mit gleichem Start; Q4 = Jahr − 9 Monate.
  - Ein Quartal zählt erst ab seinem Meldedatum (`filed`) — keine Vorausschau.
  - Mehrere Aktienklassen (Alphabet A/B/C) mit gleichem Stichtag in derselben Meldung werden addiert.
  - Splits: gemeldete Aktienzahl vor dem Split × Faktor (Sprung zur nächsten Meldung nahe einer ganzen Zahl ≥ 2).
  - 3-Jahres-Schnitt nur, wenn die Kennzahl in ≥ 60 % der Wochen existierte (Intel: meist Verlust → kein P/E-Schnitt statt 266).
  - Kein Branchen-Durchschnitt: keine freie, verlässliche Quelle.
- **Nicht übernommen (bewusst):** COT (die CFTC führt keine Einzelaktien), Retail-Positionierung (kein Broker-Feed), Institutional Activity aus 13F (quartalsweise, 45 Tage verzögert — nur der Anteil institutioneller Halter), Momentum/Overextension (Price-Karte und Trend zeigen das schon), eigener Gesamt-Score à la StockBox (proprietär).
- **Risiko-Schwellen** (`STK_RISIKO_REGELN`, js/aktien.js): High debt = D/E > 1,5 oder Nettoschulden > 3× EBITDA · Weak interest coverage = EBIT/Zinsen < 3 (SEC, TTM) · Loss-making = Nettomarge < 0 · Burning cash = FCF TTM < 0 · Heavy dilution = Aktienzahl > +5 % y/y (SEC) · Extreme valuation = P/E > 100 oder P/S > 25 · Very volatile = Beta > 2.
- **Nicht aufgenommen:** TSMC und andere ausländische Werte (melden per 20-F/6-K, keine Quartals-XBRL bei der SEC → keine Historie, keine 3J-Schnitte).
- CIK je Ticker aus `https://www.sec.gov/files/company_tickers.json` (Rückfall: Zahl in `AKTIEN`).
- Wächter: `check/aktien.js` (mit Testdaten `check/fixtures/stock_test.json`).


## Gold/Silber: Spot live, Historie aus Futures (Nutzer-Entscheid 2026-11-18)

- **Live:** Spot `TVC:GOLD`/`TVC:SILVER` (≈ XAUUSD/XAGUSD).
- **Historie:** COMEX-Futures (`GC=F`/`SI=F`), Abstand ca. 1 USD.
- **Warum:** Eine freie Spot-Historie war nicht erreichbar (Yahoo 404, stooq/LBMA 403).
- Nutzer: *„silberpreis und Gold so lassen“*. Nicht wieder aufrollen.


## China-Daten im Indikator-Feed (seit 2026-11-18, 764)

- TradingView-Abrufe mit `CN` → `CNY`.
- Nur drei Reihen:
  - `China New Loans` (TV „New Yuan Loans“)
  - `China Retail Sales` (y/y, nicht YTD)
  - `China NBS Manufacturing PMI` (nicht Caixin)
- Muster gleichlautend in `js/event-matchers.js`.


## US-Realzins 10Y (seit 2026-11-19, 765)

- **Quelle:** US Treasury „Daily Treasury Par Real Yield Curve Rates“, Spalte `10 YR` (CSV je Jahr).
- **Ablage:** `bond_data.json` → `USD["10Y Real Yield"]`, 400 Tage.
- **Geprüft** mit `probe-realzins.yml`: HTTP 200 für 2016–2026.
- ⚠ **Nicht nutzbar:**
  - FRED `DFII10`: von den Runnern tot.
  - TradingView kennt `FRED:DFII10` nicht.


## Silber / Öl / Erdgas / BTC / Aktien (seit 2026-11-19, 766)

- **USD-Regeln** für die Silber-Zeilen (nur bei SILVER, allgemeine USD-Zeile bleibt):
  - `US ISM Manufacturing PMI` (TV „ISM Manufacturing PMI“)
  - `US Industrial Production` (TV „Industrial Production MoM“)
- **Öl:** `Oil Rig Count` (TV „Baker Hughes Oil Rig Count“, ohne Forecast → gegen Vorwoche).
- **Erdgas vs 5 Jahre:** aus `ind_data.json` USD `Gas Storage` `historyFull`.
- **BTC:** `btc_score.json` (Start-Feed, ~0,2 KB). `btc_sentiment.json` bleibt beim Fenster.
- **Öl-Terminkurve:** `oel_kurve.json`, TradingView-Scanner `NYMEX:CL1!`, `NYMEX:CL2!`, `ICEEUR:BRN1!`, täglich. Nicht im Browser geladen.


## Nikkei 225, Russell 2000, Platin, Eisenerz (seit 2026-11-19, 768)

Gemessen mit Sonde `tools/neue-assets-sonde.mjs`:

| | Live (TradingView) | Historie (Yahoo) | 4H | COT | Retail | Put/Call |
|---|---|---|---|---|---|---|
| Nikkei 225 | TVC:NI225 (JPY-Punkte, Index wie DAX) | ^N225 | ✓ | 240743 (Yen) | – | EWJ |
| Russell 2000 | TVC:RUT | ^RUT | ✓ | 239742 E-mini | – | IWM |
| Platin | TVC:PLATINUM (Spot USD) | PL=F (Future, wie Gold) | ✓ | 076651 | XPTUSD | PPLT |
| Eisenerz | SGX:FEF1! (USD/t) | TIO=F | **–** | **–** | – | – |

- **Eisenerz:**
  - TIO=F ohne Stundenkurse → kein 4H-Trend.
  - Nur 108 von 3039 Tagen mit Docht → kaum Kerzen.
  - Kein CFTC-Kontrakt.
  - Fehlende Daten werden angezeigt, nicht geschätzt.
- **Platin:** PL=F hat nur 834 von 2518 Tagen mit Docht → ältere Kerzen ohne echten Docht.

## Risk sentiment (seit 2026-11-30, 842) — `tools/risiko.mjs` → `risk_sentiment.json`
- Acht Reihen, Sonde `probe-risk-indices.yml` (CI): **OFR FSI** (financialresearch.gov `fsi.csv`, täglich ab 2000) · **ECB CISS** (data-api.ecb.europa.eu `CISS/D.U2.Z0Z.4F.EC.SS_CIN.IDX`, täglich ab 1980) · **Chicago Fed NFCI** (chicagofed.org CSV, wöchentlich ab 1971 — Datei endet 2026-04-24 → *Stale*) · **VIX / VIX3M / SKEW** (cdn.cboe.com `*_History.csv`) · **MOVE / AUD/JPY** (Yahoo chart API, `period1` + `interval=1d`; `range=max` liefert nur Monatswerte)
- **Nicht dabei:** St. Louis Fed FSI — nur über FRED, vom Runner nicht erreichbar (Zeitüberschreitung, auch DBnomics); Cboe `MOVE_History.csv` 403
- Extreme = unterste/oberste **5 %** aller Werte der jeweiligen Reihe (Nutzerwahl „aus der eigenen Historie“); Perzentil des aktuellen Werts; Verlauf letzte 3 Jahre täglich, davor 1 Wert je Woche (Datei ~400 KB)
- Workflow-Schritt *Fetch risk sentiment* (`continue-on-error`), holt neu, wenn der Stand > 6 h alt ist; fällt eine Quelle aus, bleibt ihr letzter Stand mit echtem Datum; > 7 Tage (wöchentlich > 21) alt → `stale`
- **Seit 2026-11-30 (843): Skript holt nur noch VIX** (Karte zeigt nur VIX). Die übrigen sieben Quellen oben bleiben als gemessene Wege dokumentiert; `probe-risk-indices.yml` prüft sie weiter auf Abruf

## Datum = Handelssitzung, nicht UTC-Datum des Laufs (Dauerregel seit 2026-12-02, 850)
- **Nutzer:** *„die beiden Charts zeigen das gleiche Asset, aber sie widersprechen sich … Verhindert, dass es in der Zukunft passiert.“*
- **Regel:** Jede stündliche Marktreihe (Preise, Anleihen, Rohstoffe, Sentiment, Put/Call) datiert ihre Zeile über **`tools/sitzung.cjs`**, nie über `new Date().toISOString().slice(0,10)`.
  - **Auch der Yahoo-Backfill (FX, seit 866):** Yahoos FX-Tageskerze beginnt im britischen Sommer um 23:00 UTC am Vortag — nach UTC datiert stand Montag unter Sonntag und der Freitag fehlte (jeder Sommer seit 2023). Reparatur `tools/fx-freitag-reparieren.mjs`, Wächter `check/sitzungstag.js` F.
  - **FX, Dollar-Index, TVC-Metalle, CME-Futures:** Wechsel 17:00 New York (+7 h), Sommer- und Winterzeit automatisch.
  - **US-Indizes und -Aktien, Sentiment, Put/Call:** New-York-Datum. **DAX:** Berlin. **Nikkei:** Tokio. **Anleihen:** Börse des Landes. **Krypto:** UTC.
  - **Wochenende → Freitag** (außer Krypto). Der Scanner liefert nach Handelsschluss die fertige Freitagskerze. Sonntagabend nach 17:00 New York gehört schon zum Montag.
  - **Durchgehende Märkte** (FX innerhalb der Woche, Krypto): Der Schluss der Vorsitzung wird auf die Eröffnung der neuen Sitzung gesetzt, so exakt wie bei TradingView. Nicht über das Wochenende.
- **Historie FX + DXY ab 13.09.** einmalig repariert (`tools/sitzung-reparieren.mjs`):
  - Zeilen mit gleicher Eröffnung = eine Sitzung. Schluss = Eröffnung der Folgesitzung, verlorene Sitzungen mit ihrem Schluss ergänzt.
  - Wochenend-Kopien entfallen.
  - Zeilen davor (Yahoo, nur Schluss) bleiben, wie sie sind.
- **Seit 856 — Börsen-Regel `sitzungsTag(markt, t, {boerse:true})`** (Preise + Anleihen im Workflow):
  - **Vor Handelsbeginn = voriger Werktag.** Grund: ein Lauf vor der Eröffnung bekommt vom Scanner noch den Vortagsbalken (SP500 01.12. ging so ganz verloren). Beginn Ortszeit: US/CA 09:30, EU/JP/CH-… 09:00, UK/CH/NZ 08:00, AU 10:00.
  - **SGX-Eisenerz (`sg`):** Abendsitzung ab 21:00 Singapur = nächster Werktag, Wochenende → Montag.
  - **CME-Futures (`cme` = Öl, Kupfer, Erdgas):** wie FX, aber CME-Feiertage haben keinen Handelstag (Thanksgiving zählt zum Freitag).
  - **Derselbe Balken unter neuem Datum** (Feiertag, Scanner vor Beginn): `zeileSetzen` aktualisiert die vorige Zeile statt eine Kopie anzulegen. Gleiche Eröffnung + Hoch/Tief umschließen den alten Stand. Nicht bei SGX (0,05er-Ticks).
- **Historie aller OHLC-Reihen ab 13.09. neu aufgebaut** (`tools/sitzung-rekonstruieren.cjs`, 856):
  - Quelle: jeder Workflow-Commit = ein Schnappschuss. Gruppen gleicher Eröffnung = eine Sitzung, Datum aus dem ersten Schnappschuss.
  - Ergebnis: keine Kopien unter zwei Werktagen, keine Zeilen an Börsenfeiertagen (US 26.11., Japan 21.–23.09./12.10./03.11./23.11., NZ 26.10.), verlorene Sitzungen zurück (SP500 01.12., Gold 24.11./30.11. …).
  - Nicht wiederherstellbar: Eisenerz 19.11. (kein Schnappschuss der Sitzung). Eisenerz vor 19.11. = alte Nachlade-Zeilen ohne Spanne.
- Geprüft von `check/sitzungstag.js` (statisch, vor jedem Push; D = alle OHLC-Reihen).

## GDP-Reihen je Währung (2026-12-04, Sonde `probe-gdp-yoy.yml`)
- **CAD:** „GDP Growth Rate Annualized“ (mit Prognose). „GDP Growth Rate QoQ“ hat bei TradingView **nie** eine Prognose.
- **CHF:** „GDP Growth Rate QoQ Final“ (mit Prognose); „… (Sport-Adjusted)“ ausgeschlossen.
- **y/y vorhanden** (nicht eingebaut, Nutzer: *„Nicht einbauen“*): EUR, GBP, AUD, NZD, CHF mit Prognose · CAD „GDP YoY“ ohne · USD nur „YoY Adv“ (2 Termine, ohne) · JPY keine.

- **Push-Konflikt im Daten-Workflow (857):** eine Nicht-Workflow-Änderung auf `main` (Reparatur, Code) gewinnt den Konflikt, sonst die Fassung des Laufs. Grund: 05.12. hat ein älterer Lauf die Kurs-Reparatur 856 zurückgeschrieben. Wächter `check/sitzungstag.js` E.

## Retail Sales: Zeitraum je Währung (Stand 2026-12-13)

- **y/y:** CHF (nur y/y vorhanden), **EUR und GBP** (seit 2026-12-13; Jahresrate mit Prognose).
- **m/m:** USD, CAD, NZD (Card Spending). Der Jahreswert hat dort keine Prognose (USD 2/122, CAD 0/122).


## BCPI (CAD) + Terms of Trade (AUD, JPY) (seit 2026-12-15, 916) — `tools/handel.mjs`
- Sonde `probe-handel.yml` (Zentralbanken aus der Claude-Umgebung gesperrt → GitHub-Läufer).
- **CAD Commodity Price Index:** BoC Valet `BCPI_MONTHLY` / `M.BCPI` (Total, US$, 1972=100), ab 01/1972 → m/m %. Wöchentlich (`W.BCPI`) gäbe es auch, nicht genutzt.
- **AUD Terms of Trade:** RBA-Tabelle H1, `GOPITT` (Index, quartalsweise, ABS National Accounts), ab Q3/1959 → q/q %. Datum = RBA *Publication date*.
- **JPY Terms of Trade:** BoJ stat-search `pr01_m_1`: *Export Price Index / yen basis* ÷ *Import Price Index / yen basis* (All commodities), ab 01/1960 → m/m %. Datum = BoJ *Last update*. Quotient zweier veröffentlichter Indizes (Regel 4).
- Workflow-Schritt nach der Geldmenge; fällt eine Quelle aus, bleibt ihr Stand (`hd_prev.json`).
- **Seit 918 — Kalender, Next, Historie** (Nutzer-Regel „Score-Indikator überall“):
  - **JPY ToT** = derselbe BoJ-Release wie der CGPI (TV „PPI MoM/YoY“, 23:50 UTC). Release eines Monats = erster JPY-PPI-Termin 1–45 Tage nach Monatsende.
  - **AUD ToT** = ABS National Accounts = TV „GDP Growth Rate QoQ“ / FXS „GDP q/q“. Release eines Quartals = erster GDP-Termin 1–100 Tage nach Quartalsende.
  - Beide: Historie mit Release-Tagen (`datumArt:'release'`, ab Beginn `cal_hist` 2016), `next`/`nextEvent`, eigene Kalenderzeilen „Terms of Trade MoM/QoQ“ (`ff_calendar.json` + `cal_hist`).
  - **CAD BCPI:** kein Release-Kalender der BoC, und TVs CAD „Commodity Prices YoY“ ist **eine andere Reihe** (gemessen: TV Sep 27 %, BCPI Sep 23,3 % in US$ / 24,5 % in CAD) → keine Kopplung. Release = der Lauf, der den neuen Monat zuerst sieht (`gesehen`), dann eigene Kalenderzeile „BoC Commodity Price Index MoM“. Next bleibt geschätzt (`~`), bis die BoC einen Termin nennt.
- **JPY Services Inflation (seit 919):** BoJ SPPI, `pr02_m_1`, Reihe `PR02'PRCS20_5200000000%` (All items y/y) über `tools/handel.mjs`. Vorher nur der Startwert 02/2026 (TE-Seite war die VPI-Dienstleistungsinflation, 782 entfernt). Termin = TV „Services PPI YoY“ (seit 10/2026 im Kalender, 23:50 UTC); Historie Bezugsmonat, jüngster Wert am Release-Tag.
- **CHF Employment / Wage Index (Stand 919):** TE `switzerland/wage-growth` liefert den Wert ohne Release-Datum (→ verworfen, Regel „TE-Datum nur aus Kalenderzeile/Nachricht“), `employed-persons` ohne Berichtssatz; kein Kalender (TV/FF/FXS) führt BFS-Beschäftigung oder Lohnindex. TV ECONOMICS `CHWG`/`CHEMC` hat die Werte (Q3/2026), aber ohne Termin. → Entscheid Nutzer offen (entfernen vs. Werte ohne Countdown).

## Datenüberraschungen + Feed-Überwachung (seit 945)

- **Überraschung** (`tools/ueberraschung.mjs` → `ueberraschungen.json`, stündlich im Workflow): Actual − Forecast gegen die **Standardabweichung derselben Differenz in der eigenen Historie** (gleiche Währung + Titel, `cal_hist/` + Kalender, bis 60 letzte Termine, **mindestens 8**). Nur High/Medium, letzte 7 Tage, **|z| ≥ 1,5**. Ohne Forecast/Historie keine Einstufung. Gleiche Veröffentlichung unter zwei Titeln einmal (längere Historie).
- **App** (`js/meldungen.js`, Notifications): Releases der letzten **3 Tage**; Richtung für die Währung über `LOWER_IS_BETTER_RE`; Chips = Währung + verknüpfte Assets **nur mit Score-Änderung** am Release-Tag (Score-Journal), Rest gezählt.
- **Feed-Status** (`tools/feed-status.mjs` → `feed_status.json`): jeder Feed gegen **seinen eigenen Datenstand** (nicht das Dateidatum): Kurse 2 Handelstage, Renditen/Zinswahrscheinlichkeiten 3, COT 10 Kalendertage, Kalender = High-Impact-Release > 3 h ohne Actual (ohne Reden/Statements), Dateien mit `updated` je Rhythmus (News 6 h … Länderprofile 72 h). Grund = was die Datei hergibt (Reihen, `fehler`-Feld). App: Karte *n data feeds behind*.
