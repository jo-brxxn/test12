# Navigation, Sidebar & Dashboard-Layout (Koyfin-Umbau)

Referenziert von `CLAUDE.md`. Chronologische Iterationsgeschichte des
Koyfin-Stil-Umbaus (dunkle Sidebar, Header V2, Mehrfach-Dashboards,
Abstands-Skala, Klick-/Animationsregeln) inkl. der dabei gefundenen
Layout-Bugs und Waechter-Erweiterungen. Für Schrift/Typo-Skala/generische
UI-Bausteine siehe `docs/design-system.md`.

## Reports (seit 928, 2026-12-17)
- **Seit 942 (Nutzer 2026-12-18: *„mehr als ein Bericht aussehen lassen … draufklickt, soll sich ein Fenster öffnen … darunter scrollen … als PDF-Datei direkt runterzuladen … mehrere Seiten … auf jeder Seite einheitliches Design mit dem Logo“*):**
  - Seite = **Bibliothek aus Deckblättern** je Monat (Band mit Wortmarke + Berichtsart, Zeitraum, Titel, Kernsatz, Ton, *PDF · n pages*), Filter `.zp` in `.chart-leiste`.
  - Klick → Fenster **`#mReport`** (openM, feste Knopfleiste *Download PDF · n pages* | *Close*), scrollt. Inhalt = **Dokument** `.rdoc`: weißes Blatt (auch im dunklen Theme), Kopfband, *Contents*, nummerierte Abschnitte `01 …`, Quellen je Abschnitt zugeklappt, Fußzeile.
  - **PDF = dieselbe Ansicht** (`berDruckSeite` im Druckmodus `html.druck`, Quellen ausgeschrieben, ohne Bedienelemente), gedruckt von `tools/bericht-pdf.mjs` mit Chromium: **A4, Kopfzeile Wortmarke FX Analyst Pro + Art · Zeitraum + Verlaufslinie, Fußzeile Titel + Page n / N — auf jeder Seite**. Datei `reports/<id>.pdf`, `index.json` → `pdf:{seiten,kb}`. `tools/bericht.mjs` ruft den Druck am Ende selbst auf (Exit 2 = PDF fehlt). Download in der App: Blob holen + speichern (fremd-origin auf der Produktivadresse).
  - Geprüft: `check/berichte.js` (A PDF/Deckblatt, C Fenster, D Download).
- **Tab `reports`** seit 932 direkt hinter Calendar (vorher unter Dashboard; Nutzer: *„weiter nach unten“*) (Kürzel `r`), Seite `#pgReports`, Aufbau `renderBerichte()` in `js/berichte.js`.
- **Quellen (932):** nie zwischen den Zeilen — je Karte ein zugeklappter Fuß *Sources n* (`details.rep-qf`), doppelte URLs einmal.
- **Watchlist (932):** Zeilen mit einem Watchlist-Asset (FX-Paar = beide Währungen, z. B. EUR/USD → EUR + USD; XAU/USD → GOLD) stehen in der Karte *On your watchlist* ganz oben, nicht mehr in ihrer Kategorie; Zentralbanken + Set-ups der Watchlist zuerst mit Marke *Watchlist*.
- **Berichtsarten:** `daily` (Tagesbericht), `weekly` (Samstag Rückblick), `outlook` (Samstag Ausblick), `weekend` (Sonntag).
- **Aufbau je Bericht (feste Reihenfolge):** Navy-Kopf mit Wortmarke + Ton (Risk-on/Risk-off/Mixed) → Key points → Key moves → FX strength → Day by day (nur Woche) → Kategorien FX · Metals & Energy · Indices · Stocks · Crypto (Akzentkante `--a-*`) → Releases → Next up/Next week → Watch.
- **Daten:** `reports/index.json` + `reports/<id>.json`, nur beim Öffnen geladen. Gebaut mit `node tools/bericht.mjs reports/entwurf/<id>.json` — Zahlen, Termine, Quellen kommen aus den Dateien, nie aus dem Entwurfstext.
- **Qualität (Nutzer-Regel 2026-12-17, 930):** *„deutlich tiefere Analyse … Wörter, die gefallen sind in den Statements … der Dot-Plot … sonst könnte ich mir auch einfach nur Forex Factory ansehen“*. Pflicht je Bericht:
  - **Central banks:** je Entscheid *Priced* (was eingepreist war) · *What was said* (Statement-Wortlaut, Projektionen, Dots, Pressekonferenz, Abstimmung) · *Market* (Umpreisung Zinsen + Währung) · *Read-through*; Lesart Hawkish/Dovish/In line **gegen die Erwartung**, nicht gegen den letzten Zins.
  - **Analysis:** eigene Verknüpfung der Daten (Entscheid × Daten × Kursreaktion × Positionierung) — Thesen, nicht Nacherzählung.
  - **Trade setups** (Daily + Week ahead; NICHT im Rückblick, sonst Rückschau-Verzerrung): These · Trigger · Bestätigung · **Invalidierung (Pflicht)** · Termine; Niveaus nur als Platzhalter `{h20}` `{l10}` … → `tools/bericht.mjs` rechnet sie aus den Schlusskursen (Kreuzkurse aus den USD-Reihen).
  - **Recherche im Netz** (WebSearch) zusätzlich zu den Feeds; Web-Belege mit Titel, Quelle, URL, Datum. Feed-Schlagzeilen gegenprüfen — Beispiel 17.12.: Feed meldete „50 % Zölle auf Kanada treten in Kraft“ (16.12.), laut Netz seit **August** in Kraft → gestrichen.
- **Zahlen in Klammern (Nutzer-Regel 2026-12-17, 932):** *„Daten … in Klammern Actual, Forecast, Previous … Yields … den Eintageswert“*. Nie tippen, immer Platzhalter: `{rel:USD|Core Inflation Rate YoY}` → *(A 2.9% · F 2.9% · P 2.6%)*, `{y:USD|2Y}` → *(4.78%, 1D −1.04%)* (Yields-Änderung **in % des Werts wie TradingView** — Nutzer 2026-12-17 nach der bp-Fassung: *„yields in Prozent die Änderung so ist es auch auf trading view“*; gilt auch für Marker-Texte, Price-Kachel und *Same day* der Preiskarte. Leitzins-Schritte und Spreads bleiben in bp), `{mv:EUR/GBP}` → *(+0.24%)*, Währung allein → *vs basket*; `|YYYY-MM-DD` = anderer Tag. Getippte Vergleiche („4.8% vs 4.9%“) → Builder-Abbruch.
- **Tiefe (Nutzer-Regel 2026-12-17, 932):** *„Hike-Priced, Hold-Priced … zu wie viel Prozent … analysiere wirklich in Tiefe, wie der Markt reagiert … hinterfrage alles“*:
  - Pricing **immer in %** mit Quelle/Datum (FedWatch, OIS, Swaps, Umfrage) — auch für das nächste Meeting vor/nach dem Entscheid.
  - **Reaktion gegen die Tagesdaten prüfen** (Währung vs Korb, 2y/10y, Aktien, JPY als Haven-Gegenprobe), bevor eine Ursache behauptet wird. Beispiele: Fed 9.12. Dots hawkish, aber 2y −5 bp/USD schwächer → Markt folgte Warsh; USD-Bestag 10.12. mit 2y ±0 bp → Haven-Flow, nicht CPI; SNB 10.12. CHF schwächer an einem Risk-off-Tag, JPY fester → Prämie (17 %) ausgepreist.
  - **Wortlaut** der Notenbanker wörtlich in Anführungszeichen mit Quelle.
  - Behauptungen des Nutzers ebenfalls prüfen (SNB: März-Hike blieb ~66 % eingepreist → Erwartung nicht „weggenommen“).
  - Unplausible Feed-Werte weglassen statt drucken (17.12. DE 2y +21 bp: Tagesbalken öffnet 12 bp über dem Vortagesschluss).
- **Vorschläge für die Central-bank-Karte (Nutzer-Regel 2026-12-17, 934):** *„nach jeder Pressekonferenz … im nächsten Routinelauf einen Vorschlag … zu Stichpunkten … anklicken … übernommen“*. Entwurf je Zentralbank: `sitzung` (Tag des Entscheids) + `vorschlaege: [{s:'infl'|'arb'|'wirt'|'allg', b:'bull'|'bear'|'neu' (Sicht der Bank-Währung), t}]`; Builder vergibt feste Ids `<bericht>_<CCY>_<n>`. In der App: antippen → *Add n to CCY central bank card* → je Punkt eine Zentralbank-Notiz (`cb`, `rv` = Vorschlags-Id, gesynct über research.notes, kein Doppel). 3–5 Punkte je Sitzung, nur Fakten/Wortlaut, keine Meinung.
- **Vorschläge direkt in der Central-bank-Karte (seit 944, Nutzer 2026-12-18 *„Punkt 1 … hol das auch nach für alle letzten Notenbanksitzungen“*):** `tools/zb-vorschlaege.mjs` sammelt alle `vorschlaege` aller gebauten Berichte → `zb_vorschlaege.json` (je Währung Sitzungen neueste zuerst, Bank, Entscheid, Quellen, Punkte). Läuft automatisch am Ende von `tools/bericht.mjs`. **Reden/Protokolle** = eigener Block derselben Währung im Bericht (`bank: "Fed speakers"`) mit `sitzung` = Tag des **letzten Entscheids** → landen in derselben Sitzung (Herkunft kursiv). Karte: Knopf **Suggested n** (offene Punkte aller Sitzungen) neben Archive; rote Stufe nach dem Entscheid zeigt *n suggested points — review*. Fenster `mZbVs`: links Sitzungen (*open · gesamt · current*), rechts Punkte je Säule (Farbe = Sicht der Bank-Währung), *Select all*, Quellen zugeklappt, **Add n to … card** = `berZbUebernehmen` (Notiz mit `rv`, ältere Sitzung → Archiv). Kein neuer Zustand. Builder-Ids je Währung fortlaufend über alle Blöcke (`vorher()`), `pdf`-Feld bleibt beim Neubau. Backfill: alle Sitzungen ab 16.09. (Fed, BoE, BoJ, SNB, RBA, RBNZ, BoC, ECB). Wächter `check/zbvorschlaege.js`.
- **Sprache (Nutzer-Regel 2026-12-17):** *„klassische Marktsprache … ganz natürlich, wie es auch in den Berichten immer ist“* — nüchtern wie Reuters/Bloomberg-Wraps: *higher/lower, gains/losses, held, hiked, priced, underperformed, weakest/strongest*. **Keine** bildhaften Verben/Adjektive (*rips, blinks, flush, rides, scare, bonanza*).
- Bericht/Filter = Sitzungsansicht (`sessionStorage`), kein Sync (nur lesen). Wächter `check/berichte.js`.

## ⚠⚠ STAND SEIT 2026-09-22: feste Icon-Leiste + Asset-Panel (Bild-Design)

**Gilt vor allem, was weiter unten zur Leiste steht** (Einklappen, Zwei-Klick-
Regel, „am PC dauerhaft offen", Asset-Stapel inline). Nutzer-Vorlage per Bild,
per Rückfrage festgelegt:

- **Feste Icon-Leiste** (76 px, 64 px unter 760 px): Symbol, darunter die
  Beschriftung. **Die heutigen Einträge** bleiben mit ihren Namen, Stapeln und
  Umbenennungen erhalten — nichts wurde umbenannt oder umsortiert.
- **Aktiver Eintrag = blaue Kachel** (`--rail-on`); ein Stapel, dessen
  Mitglied aktiv ist (`.has-active`), sieht genauso aus.
- **Jeder Stapel öffnet als Panel neben der Leiste** (seit 2026-09-23, Nutzer:
  *„Mach bei insights den Drop out bitte genau so wie bei Assets also der
  Stapel"*) — Insights, eigene Stapel und Assets identisch: Einträge als Zeile
  mit Symbol + Name, auf per Tipp, zu nach der Wahl (`onTabClick`/`sbClick`)
  und beim Tipp daneben. Vom 2026-09-22 bis dahin klappten Gruppen „richtig
  klein" unter dem Symbol auf. Kein Stapel öffnet mehr von selbst beim
  Seitenwechsel; hervorgehoben wird er über `.has-active`.
- **Panels klappen von der Leistenkante nach rechts auf, nie darüber
  hinaus** (Dauerregel seit 2026-09-30, dritte Meldung: *„dann klappt erst
  ein kleiner Teil zu viel aus der dann verschwindet ich will das der nicht
  mitausklappt"*). Aufgedeckt wird per `clip-path` von `inset(0 100% 0 0)`
  auf das volle Feld; das Panel steht dabei von Anfang an an seiner
  Endposition. **Kein `transform`/Einschieben von links** — das frühere
  `translateX(-10px)` legte das Panel ~150 ms 10 px über die Symbolleiste.
  Kein Bild der Animation ist größer als das Endbild (`check/stapel.js`).
- **Asset-Panel so breit wie der Inhalt** (`width:max-content`, 2026-09-23:
  *„der Name des Assets und der Score enger beisammen"*): der Score steht
  direkt rechts neben der Namensspalte und bleibt untereinander bündig.
- **Die Asset-Liste ist ein Panel NEBEN der Leiste** (`#sidebar.np-assets`,
  `position:fixed`, 250 px, Oberkante = `--nav-top`, von `syncNavExpanded()`
  gemessen). Auf per Tipp auf „Assets", zu nach der Asset-Wahl (`sbClick`,
  außer im Bearbeitungsmodus) und bei jedem Tipp außerhalb von Leiste/Panel.
  **Der Wechsel auf die Asset-Seite öffnet es NICHT mehr** — es läge über dem
  Inhalt. Keine Inline-Höhe für dieses Panel (`syncNavExpanded` überspringt es).
- **Kein Einklappen, keine Zwei-Klick-Regel mehr** — auch nicht auf dem iPad.
  `navBleibtOffen()` liefert immer `true`; die alte Maschinerie läuft darüber
  ins Leere. Jeder erste Tipp wirkt, auf der Leiste wie im Inhalt.
- Geprüft von `check/nav.js` (umgestellt): Touch und Maus, erster Tipp wirkt,
  Leistenbreite unverändert nach Tippen/Scrollen, Panel auf/zu in allen drei
  Wegen. Beim Umstellen gefunden: auf einer Asset-Seite blieb das Panel nach
  der Wahl eines anderen Assets offen (dort läuft `showTab()` nicht durch) —
  behoben in `sbClick`.

## ⚠ NAVIGATION: dunkle Koyfin-Sidebar statt horizontaler Tab-Leiste

Nutzer-Wunsch per `/goal`, mit drei Koyfin.com-Screenshots als Referenz
(WebFetch war fuer praktisch jede externe Domain in dieser Umgebung
`EGRESS_BLOCKED` - org-weite Netzwerk-Policy, kein CLI/MCP-Problem; der
Nutzer hat die Screenshots stattdessen direkt in den Chat geschickt).
Wörtlich: "schwarz aussenrum machen, innendrin weiss, den Marmor-Look im
Hintergrund beibehalten, Kategorien links untereinander".

**Umsetzung:** die horizontale `.tabbar` ist komplett durch eine vertikale
`#navSidebar` ersetzt (App-Shell-Umbau: `.hdr` bleibt oben durchgehend,
darunter liegen `#navSidebar` und `#pageArea` als Flex-Row nebeneinander -
alle 17 `pgXxx`-Seiten stecken jetzt in `#pageArea` statt direkt in
`<body>`). Icon je Tab (`TAB_ICONS`, Feather/Lucide-Stroke-Stil), aktiver
Eintrag ueber blauen linken Rand + blaues Icon + fette weisse Schrift.

**⚠ Dunkle Farbgebung NUR ueber gescopte CSS-Variablen-Ueberschreibung**,
nicht durch Anfassen einzelner Stellen: `.hdr,#navSidebar{--bg0:...;--t0:...;
...}` ueberschreibt die Palette-Variablen NUR innerhalb dieses Teilbaums -
jede der rund 200 Stellen, die bereits `var(--t0)`/`var(--bg3)`/... nutzt,
faerbt sich dadurch automatisch um. Ohne dieses Muster haette jede Buchse
(Buttons, Icons, Logo, Live-Banner, Profil-Avatar) einzeln anfasst werden
muessen. **Bei kuenftigen dunklen/hellen Teilbereichen zuerst pruefen, ob
ein solcher gescopter Variablen-Override reicht**, bevor Einzelstellen
angefasst werden.

Der bestehende Tab-Stack-Mechanismus (`tabStacks`, drag-to-reorder,
`openStackMenu` als Flyout) ist FUNKTIONAL unveraendert geblieben - nur
`renderTabBar()` zielt jetzt auf `#navSidebar` statt `#tabbar` und baut
`.np`-Buttons (Icon+Label) statt `.tp`-Buttons, und `openStackMenu()`
oeffnet das Flyout jetzt RECHTS neben dem Stack-Button statt darunter
(mit Ruecksprung auf "darunter", wenn rechts kein Platz mehr ist) - passt
zu einer vertikalen statt horizontalen Leiste. `.tab-menu`/`.tab-menu-item`
selbst bleiben bewusst HELL (werden per `document.body.appendChild()`
ausserhalb von `#navSidebar` gerendert, erben die dunklen Variablen also
nicht) - ein helles Flyout ueber einer dunklen Sidebar-Kante ist auch bei
Koyfin selbst das uebliche Muster, kein Fehler. (`openStackMenu` wurde in
einer spaeteren Iteration durch ein Inline-Akkordeon ersetzt, siehe unten.)

**Mobile (<760px, Nutzer-Entscheid):** Sidebar wird zu einer reinen 56px-
Icon-Leiste (`.np-lbl{display:none}`), Labels bleiben nur noch als
`title`-Tooltip erreichbar. Bewusst NICHT gewaehlt: Hamburger-Drawer oder
Bottom-Nav (beide waeren groesserer Umbau bzw. zusaetzliche zweite
Nav-Struktur).

**Marmor-Hintergrund bleibt unveraendert** im Content-Bereich (`#pageArea`
setzt keinen eigenen Hintergrund, `body{background-image}` scheint weiter
durch) - nur `.hdr`/`#navSidebar` sind jetzt opak dunkel und verdecken ihn
dort. Bias-Farben (Blau=bullish/Rot=bearish) und der Kartenrand-Wert aus
der Kontrast-Korrektur (V400, 1.58:1) sind unveraendert - reine
Navigations-/Chrome-Aenderung, keine neue Kontrast-Iteration.

## ⚠ NAVIGATION/HEADER V2: Feinschliff nach dem ersten Koyfin-Umbau

Direkt im Anschluss an die dunkle Koyfin-Sidebar kam eine lange, konkrete
Punktliste vom Nutzer per `/goal` - Kernaenderungen, die bei kuenftigen
Aufgaben zu beachten sind:

**Inbox komplett entfernt** (nicht nur ausgeblendet): Button, Badge,
Modal, UND der komplette Postfach-Code - `mkEventNotif`/`syncEvtNotifs`,
`mkScoreNotif`/`syncIndNotifs`, `pruneInbox`, `updInboxBadge`, `openInboxM`,
`renderInbox`, `gotoIndicatorByNotif`, `delInboxItem`, `clearInbox`, das
`inbox`-Array aus `snap()`/`applySnap()`/beiden Initialisierungen/
`cloudPull`. **Wichtig fuer kuenftige "entfern X komplett"-Auftraege:** so
ein Feature ist oft an mehr Stellen verdrahtet als der sichtbare Button -
IMMER nach dem Datenfeld selbst suchen (hier: `inbox`), nicht nur nach dem
UI-Einstiegspunkt. Zwei Nachbar-Features blieben bewusst stehen, weil nicht
explizit genannt: `eventAlerts`/`priceAlerts` (Alarm-KONFIGURATION, feuert
weiterhin serverseitig per Telegram) und das Dashboard-"notification"-
Widget (zeigt weiterhin COT/Stale/Awaiting-Popups, nur der `inbox`-
gespeiste `evtRows`-Teil ist raus, da er nach der Inbox-Entfernung ohnehin
nie mehr etwas liefern konnte).

**Kopfzeile jetzt EINE Reihe** (`display:flex` statt 2-Zeilen-Grid): Logo
→ `.hdr-search` (breites Suchfeld links, Koyfin-Referenz, oeffnet weiter
dasselbe `#mSearch`-Modal) → `.hdr-status` (Saved + Live-Banner, direkt
nebeneinander) → `.hdr-r` (Undo/Redo/Help/Settings, `margin-left:auto`
haelt sie rechts). Die Bull/Bear/Neutral-Zaehlzeile (`updateStat()`,
`#statLine`) ist ersatzlos raus. "Data" (Export/Import/Backups) ist kein
eigenes Header-Dropdown mehr, sondern die erste Zeile im vormaligen
"☁ Cloud Synchronization"-Modal (`#mCloud`), das jetzt schlicht
"⚙ Settings" heisst - Cloud-Sync ist darin nur noch EIN Abschnitt
(eigene `<h3>☁ Cloud Sync</h3>`-Zwischenueberschrift). Bei kuenftigen neuen
Einstellungen: hier rein, nicht wieder einen eigenen Header-Button bauen.

**Sidebar-Breite passt sich dem Inhalt an** statt eines festen Werts:
`#navSidebar{width:max-content;min-width:150px;max-width:230px}` +
`.np{width:100%}` auf den Kindern - der Container sizet sich auf die
intrinsische Breite des breitesten Labels, alle anderen strecken sich
exakt darauf. Standardmuster fuer "Spalte so breit wie noetig, nicht
mehr" - bei kuenftigen aehnlichen Wuenschen (Sidebar, Dropdown-Breite)
zuerst pruefen, ob dieses Muster reicht, bevor ein fester Pixelwert
geraten wird. (Spaeter praezisiert, siehe "NAV-LEISTE: konstante Breite"
unten - die Breite darf sich beim Bedienen nicht mehr NACHTRAEGLICH
aendern.)

**"Insights" (und jeder andere Tab-Stapel) klappt jetzt INLINE auf**,
nicht mehr als Flyout: `renderTabBar()` haengt bei offenem Stapel die
Mitglieder-Buttons (`.np-sub`, kleinere Schrift, eingerueckt) direkt nach
dem Stapel-Button in denselben Sidebar-Fluss. `openStackMenu()` (das
frueher ein `document.body`-Flyout baute) ist komplett entfernt -
`onStackClick()` toggelt nur noch `expandedStack` + `renderTabBar()`.
`showTab()` klappt den Stapel des jeweils aktiven Tabs automatisch auf
(egal ueber welchen Weg navigiert wurde - Klick, Suche, Tastenkuerzel),
damit die aktive Sektion immer sichtbar bleibt (Koyfin-Muster).

**Sidebar klappt automatisch auf Icon-Breite ein**, sobald im Inhalt
(`#pageArea`) gescrollt oder getippt/geklickt wird - und wieder aus, sobald
die Sidebar selbst beruehrt wird (`pointerenter`/`focusin`). Klasse
`.nav-collapsed` auf `#navSidebar` nutzt dieselben CSS-Regeln wie die
Mobil-Icon-Leiste (<760px), nur durch JS statt durch eine Media Query
ausgeloest - bei kuenftigen "Icon-only bei Bedarf"-Wuenschen dieses Muster
wiederverwenden statt eine dritte Regel-Kopie zu bauen. (Die Klick-Regel
dazu ist mehrfach nachgebessert worden, siehe die beiden eigenen
Abschnitte weiter unten - "NAVIGATION V3" und "SIDEBAR-KLICKREGEL".)

**⚠ Kopfzeile/Sidebar sind NICHT mehr dunkel** - direkte Korrektur der
V401-Entscheidung, nachdem der Nutzer das Ergebnis gesehen hatte: "die
dunkel eingefaerbte Spalte links und die Zeile oben soll in dem gleichen
Grauton sein wie bei Assets die Hintergrundfarbe der Karten". Diese Karten
(`.rub-card`) nutzten `--bg3` = `#d7dbe0` - genau dieser Wert ist jetzt
FEST (nicht ueber die Variable) der Hintergrund von `.hdr`/`#navSidebar`.
Weil derselbe Ton nicht gleichzeitig als Kartenfarbe im Inhalt UND als
Chrome-Farbe auftauchen soll ("tausch dann auch ueberall im Inhalt wo
dieses Grau verwendet die Farbe aus durch ein helleres Grau"), wurde die
`--bg3`-VARIABLE selbst auf `#e3e6ea` (= `--bg1`) anghoben - das faerbt
automatisch alle ~60 Verbrauchsstellen (Buttons, `.rub-card`, Badges) im
Inhalt heller, ohne dass jede einzeln angefasst werden musste. Text/Icons
in Kopfzeile/Sidebar sind wieder normale helle-Theme-Tokens (kein
Weiss-auf-Dunkel-Override mehr noetig). (Auch diese Farbe wurde in
spaeteren Iterationen mehrfach nachjustiert, siehe unten.)

**Merksatz fuer den naechsten Farbwunsch dieser Art:** wenn ein Nutzer
"derselbe Grauton wie bei X" sagt, IMMER zuerst den echten Hex-Wert an X
nachschlagen (hier: `.rub-card{background:var(--bg3)}` → `#d7dbe0`) statt
zu schaetzen - der Unterschied zwischen "ungefaehr passend" und "exakt
derselbe Wert" ist bei einem expliziten Farbabgleich-Wunsch genau der
Punkt der Anfrage.

**⚠ Nachtrag Minuten spaeter: "mach das grau aussenrum deutlich
dunkler".** Die eben beschriebene helle #d7dbe0-Angleichung war also nur
ein Zwischenschritt - der Nutzer wollte die Chrome-Flaeche insgesamt
kraeftiger abgesetzt sehen, nicht heller. Jetzt `#454b53`, ein bewusst
NEUTRALES dunkles Grau (kein Blau-/Navy-Stich wie beim ersten
Koyfin-Anlauf - der Nutzer sagte diesmal "grau", nicht "schwarz"). Text/
Icons in `.hdr`/`#navSidebar` sind dafuer wieder auf helle Tokens
umgestellt (`--t0` bis `--t3`, plus `--bg2`-`--bg5`/`--bd`/`--bd2` fuer
Buttons/Suchfeld/Profil-Kreis darin), Kontrast gegen Weiss nachgerechnet:
8.8:1. **Merksatz:** Farbentscheidungen bei einem laufenden `/goal` koennen
sich innerhalb derselben Sitzung mehrfach aendern, wenn der Nutzer das
Zwischenergebnis sieht und nachjustiert - das ist normales iteratives
Feinjustieren, kein Widerspruch zur vorherigen Entscheidung. Immer den
NEUESTEN expliziten Wunsch umsetzen, nicht die aeltere Begruendung
verteidigen.

## ⚠ WAECHTER: check/cards.js + zwei echte Layout-Funde

Nutzer-Wunsch per `/goal`: (1) Sidebar-Klick beim Ein-/Ausklappen darf
nicht gleichzeitig navigieren, (2) Performance-Check, (3) Karten sollen
rechts denselben Abstand haben wie links, (4) "stell durch eine NEUE
REGEL sicher, dass Text oder andere Elemente zu keiner Zeit den Rand der
Karte verlassen".

**Sidebar-Klick-Fix:** `pointerenter`/`focusin` klappt die Sidebar zwar
meist schon VOR einem Klick aus (Hover kommt zeitlich zuerst) - bei Touch/
Trackpad ohne echtes Vor-Hover oder einem sehr schnellen Klick reicht das
nicht. Fix: ein Capture-Phase-Click-Listener auf `#navSidebar` faengt den
Klick ab, SOLANGE `.nav-collapsed` gesetzt ist (`preventDefault`+
`stopPropagation`, bevor der Button-eigene `onclick` greift) und klappt
nur aus - navigiert nicht. Ein zweiter Klick (Sidebar jetzt ausgeklappt)
navigiert normal. Getestet per `dispatchEvent('click')` ohne vorheriges
Hover-Event (simuliert genau den Touch-Fall — dieser Test war spaeter
selbst die Fehlerursache, siehe "SIDEBAR-KLICKREGEL" unten).

**⚠ Echter Layout-Bug gefunden, der Ursache fuer "Karten haben rechts
keine Luecke" war:** `#pageArea{display:flex;flex-direction:column}` und
`.pc`/`.body` (ihre Flex-Kinder) hatten kein `min-width:0`. Flex-Items
haben per Default `min-width:auto` (= "nie kleiner als der Content-
Minimalbreite") - ein breiter Chart (Rate-Probabilities-Track, inline-
block mit voller intrinsischer Breite) zwang dadurch `.pc`, `#pageArea`
UND `.app-shell` ueber den Viewport hinaus, obwohl der Chart selbst brav
in einem `overflow:hidden`-Viewport sass. Die ganze SEITE wurde dadurch
111px breiter als der Viewport und horizontal scrollbar - der rechte
Karten-Randabstand war schlicht nicht mehr sichtbar, weil man ihn erst
nach dem Wegscrollen gesehen haette. Fix: `min-width:0` auf `#pageArea`,
`.pc` UND `.body`. **Merksatz: bei JEDEM neuen `display:flex`-Container in
dieser App - ob Zeile oder Spalte - IMMER pruefen, ob seine Kinder
`min-width:0` (bzw. bei `flex-direction:row` `min-height:0`) brauchen,
sobald sie selbst wieder Inhalt mit intrinsischer Breite enthalten
koennten (Charts, lange Tabellen, `white-space:nowrap`).**

**⚠ Der bestehende `layout.js`-Waechter hatte genau diesen Bug NICHT
gefunden, obwohl er "Seiten-Ueberlauf" bereits prueft** - zwei eigene
Bugs im Waechter selbst:
1. Er maß `document.documentElement.scrollWidth`. `body` ist in dieser
   App `position:fixed` (verhindert iOS-Bounce-Scroll) - dadurch traegt
   KEIN Kind jemals zu `documentElement`s Scroll-Groesse bei, ganz gleich
   wie sehr es ueberlaeuft. Fix: direkt `document.body`/`.app-shell`/
   `#pageArea` messen.
2. Seine `TABS`-Liste hatte veraltete/falsche Ids (`fx` statt `cur`,
   `matrix` statt `mx`, `compare` statt `cmp`, `setups` statt `pairs`,
   ein nicht existierendes `research`) UND liess `edge`/`news`/`carry`
   komplett aus. `showTab()` schluckt eine unbekannte Id per try/catch
   still - der Test lief dadurch mehrfach auf dem zuletzt gueltigen Tab
   statt auf den gemeinten. **Merksatz: die Tab-Id-Liste in JEDEM
   `check/*.js` muss exakt `PAGE_IDS` aus `index.html` spiegeln - bei
   einer neuen Kategorie dort IMMER auch alle `check/*.js`-Dateien mit
   einer eigenen Tab-Liste durchgehen.**

**Neuer Waechter `check/cards.js`:** generalisiert `dashboard.js`s
bewaehrte Logik (Kartenrand-Ueberlauf, Text-vs-Text-Ueberlappung mit
Scroll-Clip-Ausschluss, Text-vs-eigenes-Element-Ueberlauf) von "nur
`#dashWidgets .dw` auf dem Dashboard-Tab" auf ALLE 17 Tabs und ein
breiteres Karten-Klassen-Set, PLUS eine neue Seiten-Ebene-Pruefung (Punkt
0, faengt genau den obigen Fund). Beim ersten echten Lauf sofort einen
zweiten, unabhaengigen Fund geliefert: EUR/CAD-Endpunkt-Labels im
"Implied policy path"-Chart (`termStructureCardHtml()`) ueberlappten sich,
wenn die eingepreisten Zinspfade zweier Notenbanken nah beieinander
liegen - keine Mindestabstand-Logik vorhanden. Gefixt nach demselben
Muster wie beim Rate-Probabilities-Mehrlinien-Chart (siehe
`docs/design-system.md`, "Elemente duerfen sich NIEMALS so ueberlappen"):
Endpunkt-Y-Werte sortieren, von oben nach unten einen Mindestabstand
(12px) erzwingen.

**Performance-Check (Playwright):** DOMContentLoaded ~320ms, alle 17 Tab-
Wechsel unter 220ms (meist <100ms), 20 aufeinanderfolgende Scroll-Events
(Sidebar-Auto-Einklapp-Listener) in 29ms ohne spuerbares Ruckeln, JS-Heap
17/30 MB - unauffaellig. Die einzigen Konsolen-Fehler waren
`ERR_TUNNEL_CONNECTION_FAILED` fuer externe FF-Kalender-Fetches - das ist
die dokumentierte Netzwerk-Einschraenkung dieser Sandbox (siehe
`docs/data-sources.md`), kein echter Bug.

## ⚠ KOYFIN-FARBABGLEICH V2 + Klaerung per AskUserQuestion

Nutzer schickte ein zweites, deutlich detaillierteres Koyfin-Screenshot
(Laptop-Mockup: dunkle Kopfzeile+Sidebar mit "DASHBOARDS"-Abschnitt +
"+NEW"-Button + benannter "My Dashboards"-Liste, 4 weisse Panels mit
Kopfleisten-Toolbar-Icons) mit "so will ich das haben... frag mich so
lange bis du dir komplett sicher bist wie es die Regel sagst" - explizite
Berufung auf die 95%-Sicherheits-Regel (siehe `docs/workflow.md`). Der
Screenshot buendelte mind. 4 Aenderungen unterschiedlichen Umfangs
(Panel-Design, Drag/Resize/Close, Chart-Zeichenwerkzeuge,
Mehrfach-Dashboards) - deshalb 4 gezielte Fragen per `AskUserQuestion`
statt zu raten. Ergebnis, **bindend fuer diese und kuenftige Sitzungen zu
diesem Thema**:
- Umfang: **alle 17 Tabs**, nicht nur Dashboard.
- Tiefe: **nur Design/Farben** ("Mir geht es nur um das seiten leisten
  design und generell die Farben die dort benutzt wurden und die innen
  benutzt wurden") - AUSDRUECKLICH KEIN Drag/Resize/Schliessen(×) fuer
  Karten.
- Chart-Werkzeuge: **keine** neuen Zeichen-/Annotations-Icons.
- Mehrere Dashboards: **ja, neues Feature** - mehrere eigene benannte
  Dashboards wie Koyfins "My Dashboards" + "+NEW".

**Farb-Ergebnis:** die Chrome-Farbe (siehe Abschnitt "NAVIGATION/HEADER
V2" oben) ist am ECHTEN zweiten Referenzfoto nochmal nachgemessen worden -
das dort sichtbare Anthrazit ist NAHEZU SCHWARZ, deutlich dunkler als das
zuvor "geratene" `#454b53`. Jetzt `#14171c` (Kontrast 17.96:1 gegen
Weiss), per Playwright-Screenshot (Dashboard- und Assets-Tab, 1440px)
gegen die Referenz verifiziert - Kopfzeile/Sidebar/aktiver-Nav-Eintrag
sehen dem Foto jetzt sehr nah.

**Merksatz zur 95%-Regel bei Bildreferenzen:** ein einzelner Screenshot
kann mehrere unabhaengige Aenderungswuensche gleichzeitig zeigen (hier:
Farben + Interaktion + neues Feature) - IMMER in einzelne Fragen zerlegen
statt den Umfang aus dem Bild selbst zu erraten, auch wenn "so will ich
das haben" pauschal klingt.

## ⚠ MEHRERE EIGENE DASHBOARDS

Neues Feature, direkte Folge der Klaerung oben (Koyfin-Vorbild "My
Dashboards" + "+NEW"). Nach zwei weiteren `AskUserQuestion`-Fragen bestaetigt:
Liste **inline unter dem 'Dashboard'-Sidebar-Eintrag** (wie der bestehende
"Insights"-Stapel), Umbenennen/Loeschen ueber den **bestehenden Long-Press-
Mechanismus** (den die Tab-Stapel bereits fuer ihr eigenes Rename/Dissolve-
Menue nutzen - `tabPressStart`/`openTabMenu`, neuer `kind:'dashitem'`).

**UI:** `dash` ist jetzt ein Hybrid aus Navigations-Tab und Stapel (`dashBtnHtml`,
≈ Zeile 20759 ff.): Klick auf den Knopf-Koerper navigiert wie bisher
(`onTabClick`), der separate Pfeil (`toggleDashExpand`, `stopPropagation`)
klappt NUR die Liste auf/zu - kein `stackOf('dash')`-Eintrag in `tabStacks`,
eigener Zweig ganz am Anfang von `renderTabBar()`s `TAB_ORDER`-Schleife.
`showTab('dash')` klappt die Liste automatisch auf (`expandedDash=true`),
gleiches Koyfin-Muster wie beim aktiven Tab-Stapel.

**Datenmodell (Kernregel "persistierter State MUSS in den Cross-
Device-Sync", siehe `docs/state-sync.md`):** `dashboards:[{id,name,
widgets,dashRemovedTypes}]` + `activeDashId` sind neue Top-Level-Felder in
`snap()`/`applySnap()` - dadurch automatisch in Undo, lokalem Save UND
Cloud-Sync (kein manuelles `cloudPush`/`cloudPull`-Wiring noetig, da
`cloudPush` sein Objekt aus `JSON.parse(snap())` baut und `cloudPull`
unconditional durch `applySnap()` laeuft - beides bereits bestehende
Aufrufketten).

**Bewusst NICHT die ~40 bestehenden Stellen angefasst, die `widgets`/
`dashRemovedTypes` direkt lesen/schreiben** (Widget hinzufuegen/entfernen/
umbenennen/verschieben, `migrateDash`, `renderDash`, ...): diese beiden
Globals bleiben unveraendert die Arbeitskopie des AKTIVEN Dashboards.
`dashboards[]` ist die Quelle der Wahrheit, aber synchronisiert wird nur an
EINER Stelle - `syncActiveDashboard()`, aufgerufen ganz am Anfang von
`snap()` (dem gemeinsamen Kern-Speicherpunkt fuer Save/Undo/Cloud-Push).
`switchDashboard`/`createDashboard`/`deleteDashboard` laden dafuer beim
Wechsel die Ziel-Widgets in dieselben Globals und rufen `migrateDash()`
erneut auf (damit auch ein lange nicht geoeffnetes Dashboard nachtraeglich
neue Default-Karten bekommt). **Merksatz fuer aehnliche "mehrere benannte
Varianten eines bestehenden Einzel-State"-Wuensche:** dieses Muster (Quelle
der Wahrheit als Array + die bestehenden Globals als Arbeitskopie + EIN
Sync-Punkt in `snap()`) spart massiv Aenderungsflaeche gegenueber dem
Durchfaedeln aller Mutationsstellen - immer zuerst pruefen, ob der State
tatsaechlich nur an einer zentralen Stelle (hier `snap()`) zusammenlaeuft,
bevor man jede einzelne Mutationsfunktion anfasst.

**⚠ RUECKGAENGIG GEMACHT (Nutzer-Wunsch 2026-08-22):** "mach aus dem
Dashboard-Stapel keinen Stapel mehr, sondern einfach eine Kategorie, in der
wie vorher alles zu sehen ist - die taegliche Vorlage bitte loeschen."
Dashboard ist wieder ein normaler, einzelner Sidebar-Tab wie jeder andere
(`tabBtnHtml('dash',false)`, kein `.np-stack`, kein Pfeil, kein Long-Press-
Rename/Delete-Menue mehr - long-press bietet jetzt das normale "zu Stapel
hinzufuegen"). `dashboards[]`/`activeDashId`/`dashSeedV` sowie
`switchDashboard`/`createDashboard`/`renameDashboard`/`deleteDashboard`/
`ensureDashboards`/`syncActiveDashboard`/`fadeDash`/das schlanke
"Taeglich"-Dashboard (`DAILY_KEEP`/`mkDailyWidgets`/`dailyDropTypes`/
`ZONE_LEAN`/`isLeanDash`/`body.dash-lean`) sind komplett entfernt -
`widgets`/`dashRemovedTypes` sind wieder der alleinige, direkte State dafuer,
genau wie vor diesem Feature. **Migration:** `restoreAlltimeDashboard()`
(ersetzt `ensureDashboards()` in `loadState()` UND `applySnap()`) sucht in
einem noch gespeicherten alten `dashboards[]`-Array gezielt den
NICHT-`builtin:'daily'`-Eintrag (= die urspruengliche "Alles"-Sammlung) und
uebernimmt dessen `widgets`/`dashRemovedTypes` - bewusst NICHT einfach den
zuletzt aktiven Stand, da ein Nutzer beim Wegfall des Features gerade
"Taeglich" aktiv gehabt haben kann und sonst dessen reduzierte Kartenauswahl
faelschlich zum neuen Dauerzustand geworden waere. Mit Playwright gegen ein
kunstlich altes `dashboards[]`-Objekt (aktiv=Taeglich) fuer beide
Migrationspfade verifiziert: volle 13-Karten-Auswahl kommt zurueck, nicht
die reduzierte.

## ⚠ VIER FUNDE AUS EINEM NUTZER-FOTO

Nutzer schickte einen iPad-Screenshot (1194px) mit gelben und schwarzen
Markierungen und verwies ausdruecklich auf die 95%-Regel. Farben wurden
vorab per `AskUserQuestion` geklaert (Chrome #2b3038, Karten #eef0f3, alle
abgeschnittenen Texte) - die Bugs selbst waren explizit beauftragt.

**1. Sidebar wurde nie dunkel (gelb markiert) - Kaskaden-Fehler.**
`.hdr,#navSidebar{background:#14171c}` stand VOR der eigentlichen
`#navSidebar`-Regel, die ihrerseits nochmal `background:var(--bg1)` setzte.
Beide haben genau EINEN id-Selektor, also gleiche Spezifitaet - die
SPAETERE gewinnt. Die Kopfzeile (`.hdr`) wurde dunkel, weil ihre
Basis-Regel oberhalb steht; die Sidebar blieb hell. Die Farbe lebt jetzt in
`--chrome-bg` und wird an genau einer Stelle je Element gesetzt.
**Merksatz:** bei einem gescopten Farb-Override IMMER pruefen, ob das Ziel
weiter unten dieselbe Eigenschaft nochmal setzt - gleiche Spezifitaet
entscheidet allein ueber die Reihenfolge im File.

**2. Karten ohne Luecke zum rechten Rand (schwarz markiert) - px-Mindest-
breiten im Raster.** `#dashWidgets.dash-layout` hatte
`minmax(285px,1fr) minmax(230px,1.2fr) minmax(200px,1fr) minmax(360px,2fr)`
= 1075px + 3x9px Luecke = **1102px Mindestbreite**. Ein Grid-Item kann unter
seine minmax-Untergrenze nicht schrumpfen, das Raster war also immer
mindestens 1102px breit. Der Breakpoint `min-width:1100px` rechnete mit der
vollen FENSTERbreite - seit dem Sidebar-Umbau belegt die Sidebar aber
56-230px und `.pc` weitere 44px. Gemessen: **-179px bei 1100, -99px bei
1180, -85px bei 1194** (Geraet des Nutzers), sauber erst ab 1280; zweites
kaputtes Band **1400-1419** aus derselben Ursache im 1400er-Breakpoint.
Fix: `minmax(0,...)` statt px-Untergrenzen (das Raster kann strukturell nie
breiter werden als sein Container) plus Spaltenzahl am Platz (vier Spalten
ab 1320px, darunter zwei). Der 1400er-Breakpoint ist ersatzlos entfallen -
sein einziger Unterschied waren hoehere px-Untergrenzen.
**Merksatz:** eine px-Untergrenze in `grid-template-columns` ist eine
Ueberlauf-GARANTIE, keine Schutzmassnahme. Spaltenzahl gehoert an den
Breakpoint, Breite an `fr`-Anteile. Und: **jede Media Query, die vor dem
Sidebar-Umbau geschrieben wurde, rechnet zu gross** - die Sidebar war
frueher waagerecht und kostete keine Breite.

**Container Queries waeren die saubere Loesung - gehen hier aber NICHT.**
`container-type:inline-size` impliziert `contain:layout`, und damit wird
das Element zum Containing Block fuer `position:fixed`-Nachfahren. In
`#pageArea` liegen `#mPriceAlert`, `#mResNote` (beide `.ov`-Modals) und
`#dashAurora` - die waeren dadurch aus dem Viewport-Bezug gefallen. Vor
einem kuenftigen Container-Query-Versuch also zuerst auf
`position:fixed`-Nachfahren pruefen.

**3. Abgeschnittene Texte (schwarz eingekreist).** Ueber alle 17 Tabs und
8 Breiten gemessen und behoben: Watchlist-Paarnamen, Set-up-Paarnamen,
Kalender-Terminnamen, Nachrichtenquellen, Indikatornamen, Dashboard-
Ereignisnamen, schmale Zahlenspalten. Zwei Muster, bewusst getrennt:
*Fliesstext* (Termine, Indikatoren, Ereignisse) bricht jetzt UM
(`overflow-wrap:anywhere`) statt zu kuerzen - Umbruch kann strukturell nie
ueber den Kartenrand laufen, mehr Breite schon. *Namen, die nicht umbrechen
duerfen* (Waehrungspaare wie `CAD/CHF` - ein Umbruch am Schraegstrich waere
unlesbar) bekommen stattdessen eine echte Mindestbreite in ihrer
Grid-Spalte.
**Der schlimmste Einzelfall:** `.wl-name` war auf **0px** zusammengefallen,
vom Paarnamen war nur das Ellipsis-Zeichen uebrig. Ursache: in einer
Flex-Zeile waren Flaggen, Kursaenderung, Score und Knopf ALLE
`flex-shrink:0` - der Name war das einzige flexible Element und trug die
gesamte Platznot allein. **Merksatz: in einer Flex-Zeile, deren uebrige
Kinder `flex-shrink:0` sind, braucht das flexible Element zwingend eine
Mindestbreite - sonst wird es auf null gequetscht.**

**4. Warum KEIN Waechter das gefunden hat - und was jetzt anders ist.**
`cards.js` und `layout.js` pruefen Ueberlauf ueber `scrollWidth >
clientWidth`. Diese Groesse waechst aber NUR, wenn der Ueberlauf auch
scrollbar ist: wird das herausragende Element von einem
`overflow:hidden`-Vorfahren sauber weggeclippt, bleibt `scrollWidth ===
clientWidth` und beide melden gruen - bei einem 179px-Ueberlauf. `cards.js`
misst deshalb jetzt zusaetzlich die **echte Geometrie** (Kartenkante gegen
die Content-Box von `#pageArea`) und erkennt **auf 0px gequetschten Text**.
Gegenprobe gegen den Stand VOR dem Fix gefahren: der neue Waechter meldet
dort 3 Befunde mit exakt den gemessenen 99px bei 1180 - ein Waechter, der
den echten Verstoss nicht rot meldet, ist wertlos.
**Merksatz:** `scrollWidth` misst SCROLLBAREN Ueberlauf, nicht sichtbaren.
Fuer "steht etwas ueber der Kante?" immer `getBoundingClientRect()` gegen
die Kante des Containers vergleichen. Und beim Schreiben eines Suchlaufs
nie `clientWidth > 0` verlangen - genau der Extremfall (auf null
gequetscht) faellt sonst heraus.

## ⚠ NAVIGATION V3 + ABSTANDS-SKALA

Vier Nutzer-Meldungen, alle bestaetigt und gefixt.

**1. Ein Tab-Stapel blieb dauerhaft ausgewaehlt.** `showTab()` hatte
`const _st=stackOf(activeTabId); if(_st)expandedStack=_st.id;` - **ohne
else-Zweig**. Wer "Insights" oeffnete und danach auf "Assets" wechselte,
liess `expandedStack` auf dem alten Wert stehen; der Stapel blieb
aufgeklappt und hervorgehoben. Jetzt `expandedStack=_st?_st.id:null`, und
`expandedDash=(tab==='dash')` nach demselben Muster. **Merksatz:** ein
`if(x)y=...` ohne else ist bei EXKLUSIVEN Zustaenden (genau einer darf offen
sein) fast immer ein Fehler - der alte Zustand ueberlebt still.

**2. "Erster Klick verstellt nur die Leiste" griff mit Maus nie.** Die
Regel prueft im click-Handler, ob die Leiste GERADE `nav-collapsed` ist.
Mit Maus feuert aber vorher `pointerenter` und klappt aus - zum
Klickzeitpunkt ist die Klasse weg, die Bedingung falsch, der Klick
navigiert sofort. Nur bei Touch (kein Hover) funktionierte es, weshalb es
beim Bau als "getestet" durchging. Jetzt wird der ZUSTANDSWECHSEL gemerkt
(`ebenAusgeklappt`), nicht der Zustand abgefragt; `pointerleave` verwirft
das Merkmal wieder, damit ein spaeterer Klick auf die laengst offene
Leiste normal navigiert. **Merksatz:** wenn Hover denselben Zustand
aendert, den ein Klick-Handler abfragt, ist die Abfrage zum Klickzeitpunkt
grundsaetzlich wertlos - den Uebergang festhalten, nicht den Zustand. Und:
eine Interaktionsregel IMMER mit echtem `hover()` vor `click()` testen,
nicht nur mit `dispatchEvent('click')`. (Der Fix hatte selbst noch eine
Touch-Luecke, siehe "SIDEBAR-KLICKREGEL" unten.)

**3. Gegenrichtung ergaenzt (Nutzer-Wunsch):** ist die Leiste ausgeklappt,
klappt der erste Klick im Inhalt sie nur ein - erst der zweite bedient den
Inhalt. Bewusst nur oberhalb 760px: darunter ist die Leiste per Media
Query dauerhaft schmal OHNE die Klasse zu tragen, dort wuerde sonst jeder
erste Tipper im Inhalt geschluckt.

**4. Abstands-Skala `--gap-block` (12px).** Auf der Assets-Seite standen
untereinander **11 / 11 / 9 / 0 / 22px**, im Raster zusaetzlich 24px
senkrecht gegen 36px waagerecht. Der Nullwert: `.masonry` hatte kein
`margin-bottom` und `.rub-card` kein `margin-top`, die News-Karte klebte
dadurch direkt am Raster. Alle Stellen ziehen jetzt aus einer Variablen.
**Merksatz:** Abstaende gehoeren wie die Schriftgroessen (`--fs-*`) auf
eine Skala. Bei einer neuen Karte/einem neuen Block IMMER `--gap-block`
verwenden statt einen Wert zu waehlen, der "ungefaehr passt" - genau so
sind die fuenf verschiedenen Werte entstanden.

## ⚠ KEINE UNTERE KARTENREIHE MEHR (2026-10-10)

Nutzer: *„beim dashboard die untersten karten die haben einen abstand zu den
oberen das ist falsch sie sollen direkt an den anderen dran hängen“* —
per Rückfrage gewählt: **in die Spalten einhängen**. Economic Calendar
hängt unter Headlines/Surprise (right2), Biggest Movers unter Market
Sentiment (center), Notifications unter Correlation Check (left). Jede
Dashboard-Karte beginnt höchstens 16 px unter der Karte darüber
(Wächter `scrollfuell` D, 1920/1440 px). Eine Reihe quer über vier
ungleich breite Spalten kann nie an alle direkt anschließen — keine neue
untere Reihe einführen. Dreispalter (iPad 1194 px): right2 ist die volle
zweite Reihe und beginnt unter der höchsten Spalte (bewusster Rest,
Alternative maß ~1000 px Leerfläche).

## ⚠ SCHLANKES TAGES-DASHBOARD

Nutzer-Frage: "Wie wuerden Profis das Dashboard gestalten? Nur zwei Karten
nebeneinander finde ich wenig. Manche Informationen brauche ich nicht
taeglich, die kann ich in den Kategorien nachschauen."

**Der Befund, der die Richtung vorgab:** 14 Karten, 2685px hoch - auf einem
1194px-iPad **3,4 Bildschirme Scrollen**. Ein Dashboard, durch das man
scrollen muss, ist per Definition keines mehr (Stephen Few, *Information
Dashboard Design* - dieselbe Quelle, die schon die Typo-Skala begruendet):
"auf einen Blick" setzt voraus, dass alles gleichzeitig sichtbar ist. Die
Headlines-Karte allein war 776px, also fast ein ganzer Bildschirm fuer
etwas, das einen eigenen Tab hat.

**Auswahlkriterium (woertlich vom Nutzer, auf Rueckfrage):** "Es sollen die
Dinge bleiben die sich taeglich veraendern, grossen Einfluss haben und
wichtig sind direkt zu sehen und im Blick zu haben." Danach wurde jede
Karte einzeln geprueft - siehe die Begruendung je Karte im Kommentar bei
`DAILY_KEEP`. Der Leitsatz dahinter: **was einen eigenen Tab hat, gehoert
aufs Dashboard nur als Ausnahme-Meldung, nicht als vollstaendige Kopie**;
und was sich nur alle paar Wochen bewegt (Korrelation, Carry), ist zum
Nachschlagen da, nicht zum Ueberwachen.

**Umsetzung ueber die Mehrfach-Dashboard-Funktion statt destruktiv:** ein
zweites Dashboard `builtin:'daily'` namens "Taeglich" wird einmalig
ausgesaet und aktiv gesetzt, das bisherige bleibt unveraendert als "Alles"
erhalten. Ergebnis 7 Karten, 1427px. Aussaat ueber `DASH_SEED_V`/`dashSeedV`
und NICHT ueber "gibt es schon ein Taeglich?" - sonst kaeme es nach dem
Loeschen beim naechsten Laden zurueck.

**⚠ Zwei Layout-Fallen, die dabei aufgeflogen sind:**

1. **`grid-template-areas` war nie wirksam.** Nur `.dash-zone-bottom` trug
   ein `grid-area`; die vier anderen Zonen lagen per Auto-Platzierung und
   trafen den in der Vorlage beschriebenen Ort beim Vierspalter nur
   ZUFAELLIG. Aufgefallen erst, als eine neue Vorlage (drei Spalten)
   wirkungslos blieb. **Merksatz: `grid-template-areas` platziert nichts -
   ohne `grid-area` am Kind ist die Vorlage ein Kommentar.**
2. **Zeilenueberspannende Bereiche ziehen beide Zeilen hoch.** Eine Zone
   ueber zwei Zeilen (`"left center right" "left center right2"`) machte
   aus 305px-Karten 685px-Zeilen - rund 350px verschenkt. Jede Zone belegt
   jetzt genau eine Zelle.

**Zonen-Verteilung ist im schlanken Dashboard eine andere** (`ZONE_LEAN`,
greift ueber `isLeanDash()` in `dashZoneOf()`): mit der normalen Zuordnung
sammelte sich alles Lange in Spalte 1 und alles Kurze in Spalte 2/3 -
gemessen 685 gegen 330px, also eine grosse sichtbare Luecke. Jetzt
685/665/640, die Schlagzeilen bekommen die zweite Zeile ganz.
**Merksatz:** eine feste Typ→Zone-Tabelle taugt nur fuer EINE
Kartenzusammenstellung; aendert sich die Auswahl, muss die Verteilung
mitgedacht werden, sonst entstehen tote Flaechen.

**Drei-Spalten-Stufe ab 1160px** ergaenzt (vorher sprang das Raster von
zwei direkt auf vier) - auf dem iPad des Nutzers bleiben nach Sidebar und
Padding rund 995px, das traegt drei Spalten von je etwa 310px bequem.

## ⚠ LOCH IM DASHBOARD: justify-content:space-between

Nutzer-Foto, gelb markiert: mitten im Dashboard klaffte zwischen der oberen
und der unteren Kartenreihe eine Luecke von mehreren hundert Pixeln.

**Ursache:** `.dash-zone-*` trug `justify-content:space-between`. Der
Hoehenrest einer kuerzeren Spalte wurde damit auf die Abstaende ZWISCHEN
ihren Karten verteilt. Das war bewusst so gebaut und ging auf, solange alle
vier Spalten innerhalb von rund 50px lagen (der alte Kommentar an der Stelle
begruendet das ausdruecklich). Sobald aber EINE Spalte deutlich hoeher wird -
eine gefuellte Watchlist mit acht Paaren, oder schlicht die andere
Kartenauswahl des schlanken Tages-Dashboards - verteilt sich ein Rest von
mehreren hundert Pixeln auf zwei Karten, und aus "Layout-Luft" wird ein Loch.

**Fix:** `justify-content:flex-start`. Die Karten sammeln sich oben, der Rest
landet unten am Spaltenende, wo keine Karte mehr steht und er als normale
Spalten-Raggedness liest. Gemessen mit gefuellter Watchlist: Abstaende
innerhalb aller Spalten jetzt einheitlich 9px statt bis zu 380px.

Das ist zugleich genau die schon dokumentierte Entscheidung ("Karten sollen
gleich abschliessen, ohne dass eine gestreckt aussieht, nur um die Luecke
zu schliessen", siehe `docs/design-system.md` "NICHTS wird gestreckt") -
`space-between` war ein Rueckfall dahinter.

**Merksatz:** eine Layout-Regel, die einen Hoehenrest "unsichtbar" verteilt,
haelt nur so lange, wie der Rest klein ist. Sie ist damit an eine
Karten-Zusammenstellung gebunden, nicht an das Layout - und bricht, sobald
sich die Zusammenstellung aendert. Rest lieber sichtbar ans Ende legen, wo
er nicht stoert, als ihn zwischen Inhalte zu verteilen.

**Zweiter, unabhaengiger Fund im selben Lauf** (`check/cards.js`): im
Fed-Funds-Chart der Rate-Seite ueberlappten sich zwei Sitzungstermine
("16 SEP" / "28 OCT") um 2px. Die Achsen-Ausduennung (`histStep`) galt nur
fuer die HISTORIE; die Termine wurden immer in voller Groesse gezeichnet und
brauchten bei 34px Slotbreite rund 36px. Ein Termin darf nicht weggelassen
werden - er ist der Inhalt des Charts - deshalb skaliert jetzt die
Schriftgroesse mit der Slotbreite (7,5-10,5px), und erst unterhalb 26px
Slotbreite wird zusaetzlich jeder zweite Termin ausgelassen. Der Fund kam
rein datenbedingt hoch (neue Sitzungstermine aus dem stuendlichen Feed) -
ein gutes Beispiel dafuer, warum die Waechter bei JEDEM Push laufen und
nicht nur nach UI-Aenderungen.

## ⚠ SIDEBAR-KLICKREGEL: zweimal am TEST gescheitert, nicht an der Logik

Die Regel "der erste Klick verstellt nur die Leiste, erst der zweite wirkt"
ist ZWEIMAL beim Nutzer angekommen, obwohl sie beide Male als geprueft galt.
Beide Male war die Logik richtig gedacht und die TESTMETHODE falsch:

1. **Erster Anlauf, mit `dispatchEvent('click')` geprueft.** Damit feuert
   kein `pointerenter`. Mit echter Maus klappt `pointerenter` die Leiste
   aber schon beim Hinbewegen aus - zum Klickzeitpunkt war `nav-collapsed`
   also weg, die Abfrage falsch, der Klick navigierte sofort.
2. **Zweiter Anlauf, mit `hover()+click()` geprueft** (Maus damit korrekt) -
   aber auf dem iPad lautet die Ereignisfolge
   **`pointerenter` → `pointerdown` → `pointerup` → `pointerleave` → `click`**.
   Der Finger "verlaesst" das Element also IMMER vor dem Klick. Das
   `pointerleave`, das bei der Maus sinnvoll das verbrauchte Ausklappen
   zuruecksetzt, loeschte bei Touch das Merkmal, bevor der Klick-Handler es
   lesen konnte. Deshalb navigierte der erste Tipper weiterhin.
   Fix: das Zuruecksetzen gilt nur noch fuer `ev.pointerType==='mouse'`.

**Merksatz:** eine Interaktionsregel IMMER mit der Eingabeart testen, die
der Nutzer tatsaechlich benutzt. `dispatchEvent` laesst die Pointer-Events
ganz aus, `hover()+click()` deckt nur die Maus ab. Bei Touch kommt
`pointerleave` VOR dem `click` - jeder Handler, der sich auf einen dort
zurueckgesetzten Zustand verlaesst, sieht ihn nie.

**Neuer Waechter `check/nav.js`** (11. Pruefung): faehrt die Regel in beiden
Richtungen gegen BEIDE Zeigerarten - Touch ueber
`newContext({hasTouch:true})`+`tap()`, Maus mit echtem `hover()` vor dem
Klick - plus die Gegenprobe, dass ein Klick bei bereits offener Leiste NICHT
geschluckt wird, und dass ein Tab-Stapel nicht ausgewaehlt bleibt. Gegen den
Stand VOR dem Fix gegengeprueft: meldet dort genau den vom Nutzer
beschriebenen Fehler.

**Merksatz zum Waechter selbst:** wenn dieselbe Regel zweimal bricht, ist
ein weiterer Absatz in dieser Datei die falsche Antwort - sie gehoert als
ausfuehrbare Pruefung nach `check/`.

## ⚠ NAVIGATIONS-ANIMATIONEN

Nutzer-Wunsch: Seitenleiste und Insights-Kategorie sollen beim Ein-/Ausklappen
animiert sein, "damit das Ganze cleaner aussieht" - plus die Aufforderung,
selbst zu pruefen, welche der neu gebauten Funktionen ebenfalls eine
Animation brauchen. Umgesetzt sind drei Bewegungen, alle kurz (0,13-0,26s)
und ohne Verzoegerung, damit sich die Bedienung nicht zaeh anfuehlt:

1. **Akkordeon** fuer Tab-Stapel UND die Dashboard-Liste (`.np-sub-wrap`),
   Pfeil dreht sich statt Zeichentausch (▸/▾ → `rotate(90deg)`).
2. **Beschriftungen** der Leiste blenden beim Ein-/Ausklappen weich aus,
   statt per `display:none` zu verschwinden.
3. **Dashboard-Wechsel** blendet den Inhalt ein - bewusst dieselbe
   `page-fade-in`, die schon der Tabwechsel nutzt, statt eines zweiten
   Musters (`fadeDash()`).

**⚠ Die Struktur-Aenderung, ohne die nichts davon moeglich war:** die
Stapel-Mitglieder wurden bisher nur gerendert, WENN der Stapel offen war -
`renderTabBar()` baut die Leiste per `innerHTML` neu. Ein frisch erzeugtes
Element hat keinen Vorher-Zustand und animiert deshalb NIE. Die Mitglieder
stehen jetzt dauerhaft im DOM; nur die Klasse `.open` am Wrapper steuert sie,
und `syncNavExpanded()` schaltet beim Auf-/Zuklappen ausschliesslich diese
Klasse um, ohne neu zu bauen. `renderTabBar()` baut weiterhin mit dem
richtigen Zustand auf - beim Tabwechsel also bewusst ohne Animation, dort
aendert sich ohnehin die ganze Leiste.
**Merksatz:** eine CSS-Transition ist unmoeglich, solange das Element bei
jeder Zustandsaenderung neu erzeugt wird. Erst Zustand von Aufbau trennen,
dann animieren.

**⚠ Zwei Fallen, die dabei zugeschlagen haben:**
1. **`overflow:hidden` entfernt ein Element NICHT aus der intrinsischen
   Breite.** `#navSidebar` ist `width:max-content`; die jetzt dauerhaft
   vorhandenen Mitglieder-Labels ("Rate Probabilities") zogen die Leiste
   permanent auf ihre Breite auf - gemessen so weit, dass ein Klick neben
   der ersten Karte schon auf der Leiste landete und die
   Einklapp-Automatik nicht mehr ausgeloest wurde (`check/nav.js` hat genau
   das rot gemeldet). Der zugeklappte Wrapper braucht deshalb `max-width:0`
   (spaeter wieder entfernt, siehe naechster Abschnitt).
2. **Vor dem Messen der Zielhoehe muss `.open` bereits gesetzt sein.** Im
   zugeklappten Zustand ist der Wrapper 0 breit, jede Zeile bricht um und
   `scrollHeight` liefert einen viel zu grossen Wert.

`syncNavExpanded()` setzt die **exakt gemessene** Zielhoehe als Inline-Wert;
der CSS-Wert ist nur Rueckfall fuer Zustaende ohne Umschalten. Mit einem
pauschalen Deckel (520px gegen 285px echten Inhalt) war die sichtbare
Bewegung nach rund 90ms vorbei, weil die Kurve vorzeitig am Deckel ankam -
gemessen laeuft sie jetzt ueber die vollen ~240ms in beide Richtungen.

**Angebunden ist der App-Schalter** `body.no-ui-anim` (Animations-Schalter
in den Einstellungen). ⚠ Seit 2026-10-11 NICHT mehr `prefers-reduced-motion`:
unter Windows mit „Animationseffekte aus“ meldet Chrome reduzierte Bewegung,
und die App lief am PC ohne jede Animation (Nutzer: *„am pc funktioniert die
start Animation nicht“*). Neue Animationen hängen nur an den App-Schaltern;
Wächter `check/pcbewegung.js`.

## ⚠ NAV-LEISTE: konstante Breite + gleichmaessige Icon-Abstaende

Nutzer-Foto, zwei gelbe Markierungen.

**1. Die Leistenbreite sprang beim Aufklappen von Insights** (155 → 171px),
weil der lange Mitgliedsname "Rate Probabilities" erst dann zur
`width:max-content`-Berechnung beitrug. Woertlich: "Ich will nicht, dass sich
die Breite aendert, sondern dass sie von Anfang an so breit ist." Das
`max-width:0` am zugeklappten Wrapper (einen Tag zuvor eingebaut, um 16px zu
sparen) ist deshalb wieder RAUS - die Untereintraege zaehlen jetzt immer mit,
die Leiste ist konstant 171px. **Merksatz:** eine Leiste, die sich beim
Bedienen selbst verbreitert, verschiebt den gesamten Inhalt daneben - ein
paar gesparte Pixel sind das nie wert.

**2. Ungleiche Symbol-Abstaende in der eingeklappten Icon-Leiste.** Dort blieb
die Dashboard-Liste logisch aufgeklappt und schob einen 83px hohen Block mit
drei kaum unterscheidbaren Icons ("Alles", "Taeglich", "+ Neu") zwischen zwei
Hauptsymbole, waehrend alle uebrigen sauber 36px auseinander lagen. In der
Icon-Leiste werden Untereintraege jetzt gar nicht mehr angezeigt - ein
Untereintrag ohne Beschriftung traegt ohnehin keine Information, zwei
Dashboards sehen als blosses Icon identisch aus. Gemessen jetzt durchgehend
36px ueber alle sieben Symbole.

**⚠ Warum die CSS-Regel dafuer zunaechst wirkungslos blieb:**
`syncNavExpanded()` setzt die gemessene Zielhoehe als **Inline-Stil** - und
Inline-Stile schlagen jeden Selektor, auch einen mit id. Die Regel
`#navSidebar.nav-collapsed .np-sub-wrap{max-height:0}` war damit chancenlos,
sobald der Nutzer vorher einmal auf- oder zugeklappt hatte. In der Icon-Leiste
raeumt `syncNavExpanded()` die Inline-Hoehe deshalb ab, statt sie zu setzen;
`collapse()`/`expand()` rufen die Funktion mit auf, damit der Wechsel in
beide Richtungen greift.
**Merksatz:** wer eine Groesse in JS als Inline-Stil setzt, muss JEDEN
Zustand mitbedienen, in dem CSS sie eigentlich ueberschreiben wollte -
Spezifitaet hilft dort nicht weiter.

## ⚠ ICON-AUSRICHTUNG, ANHEFTEN, EIGENE TOOLTIPS, SCROLL-GEGEN-HOVER

Mehrere Nutzer-Meldungen ueber zwei Sitzungen, alle die eingeklappte
Icon-Leiste betreffend.

**1. Stapel-Icons 15px nach links verschoben.** `.np-arrow` (der unsichtbare
▸-Pfeil bei Stapel-/Dashboard-Buttons) trug weiterhin `margin-left:auto`,
obwohl er im eingeklappten Zustand `max-width:0`/`opacity:0` hatte - ein
Auto-Margin frisst den freien Flex-Platz aber auch bei 0 Breite und schob
Icon+Label nach links. Per Playwright nachgemessen: -15px bei allen
`.np-stack`-Buttons, 0px ueberall sonst. Fix: `margin-left:0` zusaetzlich in
beiden Icon-Leiste-Regeln (Mobil-Media-Query UND `.nav-collapsed`).

**2. Anheften (`navPinned`).** Recherche zu anderen Klapp-Seitenleisten
(VS Code, Slack, Linear) ergab: die reine Hover-Automatik ohne manuellen
Pin ist unueblich. Neuer Pin-Knopf ganz oben in der Leiste (`navPinBtnHtml()`,
ausserhalb von `TAB_ORDER`) schaltet `navPinned` um - `collapse()` in der
Auto-Einklapp-IIFE prueft das zuerst und tut sonst nichts. Volle
Vier-Ecken-Anbindung (`fxpro_nav_pinned`) wie `pinEnabled`/`denseMode` -
**Achtung, Namenskollision vermeiden:** `pinEnabled` ist die PIN-CODE-Sperre,
`navPinned` das Sidebar-Anheften, komplett getrennte Features.

**3. Eigene Tooltips.** `title`-Attribute auf allen `.np`-Buttons durch
`data-tip`/`aria-label` ersetzt (title haette den langsamen, uneinheitlichen
Browser-Tooltip zusaetzlich ausgeloest). Eigenes `#navTooltip`-Element,
delegierte `pointerover`/`pointerout` auf `#navSidebar`, nur aktiv wenn
`nav-collapsed` ODER Viewport <760px. **Eingeschraenkte Wirkung:** auf breiten
Bildschirmen greift der Tooltip in der Praxis kaum, weil `pointerenter` auf
`nav` die Leiste sofort komplett aufklappt (Punkt "Sidebar klappt automatisch
auf" oben) - das Label steht dann eh als Text da, bevor der Tooltip (300ms
Verzoegerung) ueberhaupt erscheinen koennte. Nur bei Viewports <760px (dort
bleibt die Leiste dauerhaft Icon-only, keine Hover-Automatik) tatsaechlich
sichtbar - mit Playwright bestaetigt (0px Sidebar-Breite waehrend
Tooltip-Anzeige).

**4. `overNav`-Merker gegen Scroll-Nachbeben.** Nutzer-Meldung: "kann die
Leiste nicht ausklappen, wenn der Inhalt sich noch bewegt". Ursache: der
`scroll`-Listener auf `#pageArea` feuert bei Momentum-/Traegheits-Scrolling
(Trackpad) noch mehrfach nach, waehrend der Zeiger laengst auf der Leiste
ruht - jedes Nachbeben rief `collapse()` erneut auf. Fix: `overNav` wird bei
`pointerenter`/`focusin` auf der Leiste gesetzt und unterdrueckt `collapse()`,
solange es `true` ist; zurueckgesetzt bei `pointerleave` UND `focusout`
(sonst bliebe es nach Tastatur-Fokuswechsel dauerhaft haengen und die
Auto-Einklapp-Automatik wuerde nie wieder greifen). Das `scroll`-Event selbst
bleibt unangetastet - der Inhalt scrollt weiter ungebremst.

**5. Anheft-Knopf von der Klick-Schluck-Regel ausgenommen (⚠ ÜBERHOLT, siehe
unten).** Direkte Folge-Meldung: "ich kann die Leiste oeffnen, aber sie
schliesst sich gleich wieder." Ursache damals: die "erster Klick verstellt
nur die Leiste"-Regel (siehe "SIDEBAR-KLICKREGEL" oben) schluckte JEDEN
ersten Klick nach einem Hover-Aufklappen per `stopPropagation()` in der
Capture-Phase auf `nav` - auch den auf den Pin-Knopf. Der Knopf reagierte
dadurch beim ersten Klick scheinbar gar nicht (kein Toggle), nur die normale
Auto-Einklapp-Automatik lief unbeeinflusst weiter. Fix damals: der Pin-Knopf
wurde per `ev.target.closest('.nav-pin-btn')`-Fruehausstieg von der Regel
ausgenommen. **Kurz danach hat eine parallel laufende zweite Sitzung
dieselbe Nutzer-Meldung root-cause-naeher geloest** (die Anheften-Funktion
komplett entfernt, stattdessen die Klickregel geraeteabhaengig gemacht:
PC/Maus navigiert der erste Klick sofort, da Hover die Leiste dort ohnehin
schon vorher oeffnet - `hatMausHover`, `matchMedia('(hover:hover) and
(pointer:fine)')`). Beim Zusammenfuehren beider Sitzungen wurde diese
Loesung uebernommen, der Anheft-Knopf existiert seither nicht mehr - Punkt 5
hier nur noch als Fund-Historie stehen gelassen.
**Merksatz (bleibt gueltig):** eine "erster Klick zaehlt nicht"-Regel, die
pauschal auf einen ganzen Container gelegt wird, trifft auch Buttons, fuer
die sie nie gedacht war - bei neuen Buttons in einem so geschuetzten
Container immer pruefen, ob sie tatsaechlich navigieren (Regel gilt) oder
nur umschalten (Regel muss explizit ausgenommen werden).

**6. `overNav` selbst in dieselbe Touch-Falle getappt wie `ebenAusgeklappt`
vorher.** Nutzer-Meldung (nach Punkt 4, spezifisch aufs iPad bezogen): "wenn
ich auf die Leiste druecke, damit sie sich ausklappt, klappt sie sich ganz
kurz aus, aber direkt wieder rein, da das System denkt ich habe den Inhalt
beruehrt, obwohl es immer noch das Scrollen ist." Der `overNav`-Fix aus
Punkt 4 setzte `overNav=false` bei `pointerleave` **unbedingt**, also auch
bei Touch - dort feuert `pointerleave` aber schon VOR dem Klick
(`pointerenter -> pointerdown -> pointerup -> pointerleave -> click`, exakt
dieselbe Ereignisfolge, die `ebenAusgeklappt` schon einmal hereingelegt hat,
siehe "SIDEBAR-KLICKREGEL" oben). Der Schutz war beim Antippen der Leiste
also schon wieder weg, BEVOR das naechste Momentum-Scroll-Nachbeben
ankam - `collapse()` griff sofort erneut durch, die Leiste klappte "kurz
aus, dann sofort wieder zu". Fix: `overNav` wird bei `pointerleave` jetzt
nur noch fuer die Maus zurueckgesetzt (`if(!ev.pointerType||
ev.pointerType==='mouse')`, identischer Guard wie bei `ebenAusgeklappt`);
fuer Touch/Stift stattdessen bei `pageArea`s eigenem `pointerdown` -
zeigerunabhaengig der zuverlaessigste Punkt, an dem der Zeiger nachweislich
im INHALT und nicht mehr auf der Leiste ist. Verifiziert, indem die exakte
Touch-Ereignisfolge manuell per `dispatchEvent` nachgebaut und ein
Scroll-Nachbeben genau in die Luecke zwischen `pointerleave` und `click`
gelegt wurde - blieb offen.
**Merksatz:** JEDER neue Zustand, der bei `pointerenter`/`pointerleave` auf
der Leiste gesetzt/zurueckgesetzt wird, braucht denselben Maus-only-Guard
wie `ebenAusgeklappt` - die Touch-Ereignisfolge dieser App ist an dieser
Stelle mittlerweile dreimal zur Falle geworden (Klickregel selbst, dann
`overNav` unten in Punkt 4, jetzt hier noch einmal). Ein synthetischer
`page.tap()`-Test in Playwright reproduziert dieses Zeitfenster NICHT
zuverlaessig (deckt sich mit der bereits dokumentierten Erfahrung bei der
urspruenglichen Klickregel) - fuer diese Klasse Bug reicht nur ein manuell
per `dispatchEvent` nachgebauter, exakter Ereignis-Zeitplan.

## Assets-Detailseite: eine Spalte + Schnellzugriffszeile (2026-08-23)

Ein zwischenzeitlicher Umbau auf vier Sektionen (Overview/Macro/News/Notes)
wurde auf Nutzer-Wunsch **zurückgenommen**: die Seite zeigt wieder alle Karten
in *einer* Spalte. Wer das erneut anfasst, sollte das wissen — die
Sektions-Aufteilung war bereits da und ist bewusst wieder raus.

Reihenfolge in `renderSpecTab`:
Schnellzugriffszeile → Kursperformance → Score-Kacheln → Bias & Notes →
Rubrik-Detailkarten → News → „Add Rubric".

### Die Schnellzugriffszeile (`assetQuickRowHtml`)
Links `ASSET_QUICK_LINKS` (7 Analyseseiten, jeweils mit vorgewähltem Asset über
`assetQuickGo`), rechts der **Notes**-Umschalter. Die Zeile steht in *beiden*
Ansichten, damit die Sprünge überall erreichbar sind. Bewusst nur an dieser
einen Stelle — nicht zusätzlich in der Bias-&-Notes-Karte.

Von der Zielseite führt die rote Zurück-Pille zu genau diesem Asset zurück
(`_quickReturnAssetId`); ohne gesetzte Asset-ID geht sie ins Archive.

## Archive (Umbau 2026-09-19, davor „Research Terminal")

Zwei Spalten: **Ordnerbaum links** über die volle Höhe, **Inhalt der Auswahl
rechts**. Der Baum ist `researchChildrenOf()`: Kategorie → Asset →
`General Notes` (mit beliebig tiefen eigenen Unterordnern) + `Analysis`.

Entfallen sind die Rubrik-Kartenreihe und die News-Timeline — beides
Analyse-Bausteine, kein Archiv. ⚠ Kein Zugang ist dabei verlorengegangen:
alle fünf Rubrik-Karten stehen weiterhin auf der Assets-Detailseite (die
Lehre aus Bugreport 2026-08-07 sagt genau das), und die Event-Wecker der
Timeline hängen unverändert an `mEvtAlertPicker`/`mEvtAlertList`.

Eine Notiz öffnet **aus dem Archiv heraus als ganze Seite**
(`resOpenNoteShell()` setzt `.res-note-page` auf `#mResNote`), von
Asset-Seite und Watchlist weiterhin als Fenster.

### Current / Archived je Asset (2026-09-19)

Jede Notiz eines Assets steht in genau einer von zwei Stufen, umgeschaltet
über den Zweifach-Knopf oben in der Notizliste (`setResStufe`):

- **Current** — das Vorstadium. Ganz oben die **angehefteten** Notizen, darunter
  eine Trennlinie („By date") und der Rest nach Datum absteigend. Pro Zeile:
  `Archive` (verschiebt) und `✕` (Papierkorb, 30 Tage wiederherstellbar).
- **Archived** — was du aus Current herausgenommen hast, nach Datum. Pro Zeile
  `↩ Restore`.

⚠ **Es wird nichts automatisch verschoben** (Nutzer-Entscheid: „nur von Hand
aber Hinweis"). Notizen in Current, die älter als `RES_STALE_TAGE` (30) sind
und nicht angeheftet, bekommen nur einen Hinweis.

⚠ **Der Zustand ist `n.arch` am Notiz-Objekt** — dadurch liegt er ohne eine
Zeile neuen Sync-Code im bestehenden `snap()`/`mergeResearchNotes`-Abgleich.
**Für Seed-Notizen reicht das NICHT:** `applySeedNoteFlags()` setzt deren
Schalter bei jedem `applySnap` zurück, weil die 1.440 mitgelieferten
Verhaltensnotizen jedes Mal neu entstehen. `arch` muss deshalb zusätzlich in
`seedNoteFlags`. Geprüft von `check/notizen.js` (mit Gegenprobe).

⚠ **Angeheftet und archiviert schließen sich aus.** `archiveResNote()` löst
den Pin beim Verschieben — die Asset-Seite zeigt Pins als „das ist gerade
wichtig", das Archiv sagt das Gegenteil.

### Anheften ohne Obergrenze (2026-09-19)

`ASSET_PIN_MAX=3` ist weg (Nutzer-Wunsch: „mehr als 3"). Eine neue feste Zahl
wäre nur die nächste willkürliche Wand gewesen. Begrenzt wird stattdessen die
**Anzeige**: die Asset-Karte zeigt die `ASSET_PIN_SHOW` (5) neuesten Pins und
verweist mit „+N more" in die Notizansicht.

⚠ **Der Tab-Schlüssel bleibt `notes`.** Er steckt in gespeicherten
`tabStacks` auf den Geräten des Nutzers — eine Umbenennung zerreißt die dort
gemerkten Tab-Stapel. Umbenannt wurde nur, was der Nutzer sieht. Dasselbe
gilt für die Präfixe `res*`/`research*` im Code.

### Notes-Ansicht (`curSub === 'notes'`)
Ordner links, Notizen rechts — **dieselbe Datenbasis und derselbe Renderer wie
im Archive** (`researchNotesFolderOptions` / `researchNotesPanelHtml`),
kein zweiter Nachbau, keine zweite Speicherform. Ordner hängen unter der
Wurzel `asset:<id>:gen`.

⚠ Darunter steht weiterhin die ältere Bullish/Bearish-Tabelle
(`renderNotesSubTab`). Sie trägt Nutzerinhalte und wäre sonst nicht mehr
erreichbar — nicht „aufräumen", ohne vorher zu fragen.

⚠ `rerenderNotesHost()` statt `renderResearch()`: die Ordner- und
Notizfunktionen werden jetzt von *zwei* Seiten benutzt. Ein fester
`renderResearch()`-Aufruf würde von der Assets-Seite auf die Research-Seite
springen. Bei neuen Notiz-Aktionen ebenfalls `rerenderNotesHost()` verwenden.

### Bekannte Eigenheit beim Testen
Der erste Klick im Inhaltsbereich direkt nach einem Seitenwechsel wird vom
Einklapp-Schutz der Navigationsleiste (`ebenEingeklappt`) absichtlich
geschluckt. In Playwright-Tests deshalb zweimal klicken — sonst sieht es wie
ein Fehler aus, ist aber gewolltes Verhalten.

## Notizen: Pins, Assets-Karte und Watchlist (2026-08-23)

Pro Asset lassen sich **bis zu 3 Notizen anpinnen** (`ASSET_PIN_MAX`). Der Pin
hängt als Feld `n.pin` am Notiz-Objekt — genau wie `n.fav` — und liegt damit
**automatisch im Cross-Device-Sync**, ohne zweite Speicherform.

Sichtbar sind die Pins an zwei Stellen, beide aus derselben Quelle
(`assetPinnedNotes`):
- **Assets-Seite**: die Notes-Karte rechts in der Schnellzugriffszeile
  (`assetNotesCardHtml`). Ohne Pins steht dort ein Platzhalter.
- **Watchlist**: `watchAssetNotesHtml` zeigt je beteiligtem Asset einen Block.
  Bei einem FX-Paar sind das **beide Seiten** (USD/CAD → USD und CAD),
  bei einem Non-FX-Eintrag das Asset selbst (`watchInvolvedAssets`).

Über „＋ Note" in der Watchlist legt man eine Notiz **für das jeweilige Asset**
an (`newResNoteForAsset`) — sie landet am Asset selbst, nicht am Paar. Ist noch
ein Pin-Platz frei, wird sie direkt angepinnt: sonst hätte man eine Notiz genau
dort angelegt, wo sie danach nicht auftaucht.

⚠ `rerenderNotesHost()` kennt jetzt drei Ziele (Assets / Watchlist /
Archive). Bei neuen Notiz-Aktionen immer diese Funktion nutzen, nie
`renderResearch()` fest verdrahten.

## History (2026-08-23)

Zeitregler `HIST_RANGES` (1W/2W/1M/2M/3M), Gruppierung nach Wochen ab Montag,
je Tag das Delta gegen den zuletzt aufgezeichneten Wert.

**Automatische Score-Ursachen werden beim Auftreten protokolliert**
(`_logAutoScoreShifts`, ausgelöst in `recomputeAuto`). Vorher war die Ursache
nur flüchtig bekannt (`_flipCauseTag`) — die Telegram-Nachricht konnte sie
nennen, die History nicht.

Zwei Eigenschaften sind bewusst so und werden von `check/score.js` geprüft:
- Der Score-Schnappschuss wird **nur** gezogen, wenn eine Ursache gesetzt ist.
  `recomputeAuto()` läuft sehr oft; sonst wäre das Dauerlast.
- Ohne echte Score-Änderung wird **nichts** geschrieben. Wo eine Bewegung nicht
  belegbar ist, sagt die History das ausdrücklich, statt einen Grund zu
  erfinden.

`pruneScoreLog` hält `HIST_MAX_RANGE+2` Tage — gedeckelt, weil `scoreLog` im
Cross-Device-Sync hängt.

⚠ **Seit 2026-09-26 ist das `auto`-Protokoll NICHT mehr die Quelle der
Ursachen.** Es sah prinzipiell nur Bewegungen mit gesetztem Auslöser —
gemessen: ein Kurs-Update bewegte 11 von 23 Assets, protokolliert 0. Die
History liest an jedem Tag, den das **Score-Journal** (`js/journal.js`,
`docs/score-model.md`) aufgezeichnet hat, dessen exakte Zerlegung je Indikator:
Kopfzeile *Current score · Today · N recorded changes* (nur im Fenster), je
Ursache eine Zeile mit Betrag und sichtbarer Begründung, darunter die
Zeitleiste der Einzeländerungen. Die Beträge ergeben exakt die Tagesänderung.
Tage vor dem Journal zeigen weiter die Bausteine unten (Events, Karten-Split,
Alterung), aber nie mehr einen leeren Wert: Δ steht immer (Modellwechsel als
benannte Ursache statt „n/c"), laufende Zeilen ohne Tageswirkung tragen
„n/r" mit Erklärung. `scoreLog` bleibt für manuelle Änderungen (Beschriftung
„set by you") und den Globus-Feed.

### Aufschlüsselung der Tagesbewegung (`histDeltaParts`)

⚠ **Der angezeigte Score und die Kartenwerte liegen NICHT auf derselben
Skala.** `symScoreCmp = symScore * symCmpFactor` — der Gesamtwert trägt den
Fairness-Faktor, `rubScore` trägt ihn nicht. Rohe Kartenwerte neben den
Gesamtscore zu stellen ergibt deshalb eine Summe, die nie zur Kopfzeile passt
(Nutzer-Bugreport 2026-08-23 „Ergibt keinen sinn": Kopfzeile −0,8,
Kartenzeile in Summe −1,4). **Wer hier etwas ändert, muss jede Zahl auf die
Skala des angezeigten Scores bringen.**

Damit die Zerlegung überhaupt möglich ist, speichert `recordScoreHist` je Tag
zwei zusätzliche Felder: `e[7]` = `symCmpFactor`, `e[8]` = `symScore` (roh).
Der Eintrag ist damit `[Datum, Gesamt, Infl, Labour, Growth, Bias, Modell-Tag,
Faktor, Rohscore]`. Die Rechnung ist algebraisch exakt:

```
tot_h − tot_v = cmp_h·(roh_h − roh_v)  +  roh_v·(cmp_h − cmp_v)
                └── Kartenanteil ──┘      └── Faktoranteil ──┘
```

Angezeigte Teile: die drei aufgezeichneten Karten, `Other cards` (Interest
Rates / COT Data / Risk Environment — die werden nicht je Karte je Tag
gespeichert), `Comparability factor` und ein ausgewiesener `Rounding`-Rest.
Die Rundungsfehler der Kartenwerte kürzen sich im Kartenanteil exakt weg; übrig
bleibt nur die 0,1-Rundung des Gesamtwerts.

Zwei Regeln, beide von `check/score.js` (Block H3) geprüft:
- **Die angezeigten Teile ergeben immer exakt die angezeigte
  Tagesveränderung.** Bleibt ein Rest > `HIST_BRK_MAX_REST` (0,35), wird
  **gar keine** Zerlegung gezeigt — lieber nichts als eine Rechnung, die nicht
  aufgeht.
- **Tage ohne `e[7]`/`e[8]` (vor VERSION-CHECK-434 aufgezeichnet) bekommen
  keine Zerlegung.** Der Faktor ist nachträglich nicht rekonstruierbar; er
  hängt von der damaligen Zahl nicht-veralteter Indikatoren ab, und die ist
  nirgends gespeichert.

## Trends: Paar-Score enthält den Carry (2026-08-23)

`renderTrendsPair` rechnete `be[1] − qe[1]` — Basis minus Kurswährung **ohne**
`pairCarryAdj`. Überall sonst rechnet `pairScore()` mit Carry. Die Trends-Linie
zeigte damit eine andere Zahl als Set-ups, Watchlist und Score-Fenster.

**Rückwirkend ist der Carry exakt rekonstruierbar**, und deshalb wird er es
auch: `ind_data.json` führt je Währung die datierte Beschluss-Historie der
Zentralbank (`Central Bank Rate` → `historyFull`, 12–25 Beschlüsse zurück bis
2023). Ein Leitzins ist eine Treppenfunktion — er gilt vom Beschlusstag bis zum
nächsten Beschluss. `rateAtDate(ccy, datum)` bildet genau das ab,
`pairCarryAdjAt(base, quote, datum)` daraus den Carry jenes Tages.

Drei Regeln, alle von `check/scorediff.js` bzw. den Session-Tests gedeckt:
- **`carryStufe(diff)` ist die EINE Staffel.** `pairCarryAdj` (heute) und
  `pairCarryAdjAt` (Historie) rufen beide sie auf — sie können nicht
  auseinanderlaufen.
- **`pairCarryAdjAt` liefert `null`, nicht `0`**, wenn für eine Seite an dem Tag
  kein Zins bekannt ist. Der Aufrufer muss „kein Carry" von „Carry unbekannt"
  unterscheiden können; die Karte weist die Zahl solcher Tage aus.
- **Vor dem ältesten bekannten Beschluss wird nicht hochgerechnet.** Der heutige
  Zins wird nicht rückwärts fortgeschrieben (Grundsatz: nie schätzen).

⚠ **`rateInfo()` MUSS dieselbe Quelle sehen wie `rateAtDate()`**, sonst rechnet
der heutige Punkt der Trends-Linie mit einem anderen Carry als der Paar-Score.
`rateInfo` kannte den Live-Feed vorher gar nicht und nahm den kuratierten
Recherche-Stand — **alle acht Leitzinsen lagen daneben** (EUR 2,00 statt 2,40 %,
JPY 0,75 statt 1,00 %, NZD 2,25 statt 2,50 %, USD 3,625 statt 3,75 %). Der
Research-Eintrag gewinnt jetzt nur noch, wenn er das jüngere Datum trägt.

## Actual-Farbe folgt der Karten-Einstellung (2026-08-23)

In den Asset-Einstellungen lässt sich je Makro-Karte einstellen, ob starke Daten
der verknüpften Währung für dieses Asset **Bullish** (`same`) oder **Bearish**
(`inverse`) sind. `deriveMacroBiasAll()` drehte Karten- und Indikator-Bias
korrekt um — die **Farbe des Actual-Werts** kannte die Einstellung aber nicht.
Bei GOLD mit Inflation auf „Bearish" stand ein heißer CPI grün da, während
GOLDs eigener Bias für denselben Indikator bearish war.

`actualColor(ev, assetId)` nimmt jetzt einen **optionalen** Asset-Kontext.
`actualColorRaw(ev)` ist die unveränderte Rohrichtung.

⚠ **Nur ANZEIGE-Aufrufer bekommen den Kontext** — Indikator-Tabelle,
Asset-Kalender, History-Panel. Die **bias-ableitenden** Aufrufer
(`indBiasFromEvent`, `researchBias`) und `surpriseIndex` bekommen ihn **nicht**:
dort dreht bereits `deriveMacroBiasAll()`, ein zweites Drehen würde die Umkehr
doppelt anwenden. Wer hier etwas ergänzt, muss diese Trennung halten.

Weitere Grenzen, alle getestet: FX-Währungen werden nie gedreht; COT Data und
Risk Environment werden nie gedreht (asset-eigene Daten, nicht in
`MACRO_DERIVE_RUBS`); ohne `assetId` bleibt immer die Rohrichtung (der
allgemeine Kalender hat kein Asset, dessen Einstellung gelten könnte);
synthetische Events mit `ev.bias` werden nicht gedreht (deren Richtung IST
schon der fertige `ind.bias`). Der Score ändert sich dadurch **nicht** — die
Farbe ist reine Anzeige.

## AAII: Ansicht „Weekly bars" (2026-08-23)

Sechste Ansicht: gestapelte Wochensäulen mit dem Prozentwert in jedem Segment,
darunter der Bullish-Verlauf als eigene Linie. Säulen statt Fläche mit Absicht —
die Umfrage erscheint **einmal pro Woche**, das sind einzelne Messpunkte und
kein stetiger Verlauf.

- **Beschriftung in drei Stufen** nach Säulenbreite: ≥30px → `35.5%`, ≥17px →
  `36` (gerundet), darunter gar nichts. Lieber keine Zahl als eine, die über die
  Nachbarsäule läuft.
- **`setAaiiView('bars')` wählt den Zeitraum datengetrieben** (`aaiiBarsRange()`:
  engster Zeitraum mit ≥10 Umfragewochen), nicht fest. Grund: die AAII-Reihe hat
  eine echte Lücke, ein fester „3 Monate" hätte dort **zwei** Säulen gezeigt.
- ⚠ **Lücken werden in der Zeichnung markiert**, nicht nur im Text: gestrichelter
  Bruch mit „N missing", beide Randwochen bekommen ein Pflicht-Datum in
  Signalfarbe, und die Bullish-Linie wird an der Lücke **unterbrochen** statt
  durchgezogen. Die Säulen sitzen in gleichem Abstand nebeneinander — ohne
  Markierung liest man aus der Achse einen lückenlosen Verlauf, den es nie gab.
  (Konkret fehlen 19.03.2026–12.08.2026 zwanzig Umfragen, weil AAIIs
  veröffentlichte Historien-Datei der eigenen Live-Seite monatelang nachhing.)

## Assets sind ein Stapel in der Navigationsleiste (2026-08-23)

Nutzer-Wunsch: *„mach aus der Kategorie Assets einen Stapel und pack bitte auch
mit bias Farben die ganzen Assets darein also die verschwinden dann aus der
Kategorie"*. Die eigene 138px-Spalte (`.sb#sidebar`) auf der Assets-Seite ist
**weg** — die Detailansicht bekommt die volle Breite. Die Assets hängen als
Stapel-Inhalt unter dem Navigationseintrag „Assets".

Nach `AskUserQuestion` festgelegt: **Name in Bias-Farbe + Score + Richtungspfeil**
(keine Sparkline, dafür ist die Leiste zu schmal), **Kategorie-Zwischen­über­schriften
bleiben** (FX / Crypto / Metals / Energy / Indices), und Hinzufügen/Umsortieren/
Löschen erscheinen **nur im Bearbeitungsmodus**.

### Nur Namen, ein einfarbiges Icon davor, keine Bias-Farben

Nach zwei Korrekturrunden (Nutzer, 2026-08-23) sieht eine Zeile so aus:
**Icon + Name**, sonst nichts. Score und Richtungspfeil sind raus — der Score
steht weiter im Tooltip (`data-tip`), und `check/display.js` prüft ihn genau
dort statt im sichtbaren Text.

⚠ **Ausnahme seit 2026-10-24 — das AUSGEWÄHLTE Asset** (Nutzer: *„mach das
dann die Flagge weht und sie in richtiger Farbe ist und das die Schrift dann
die bullish oder bearish oder neutral bias Farbe hat … Score auch in der
Farbe“*): nur die `.on`-Zeile zeigt das farbige, animierte Symbol
(`assetIconHtml`) statt der Glyphe und trägt Name + Score in Bias-Farbe
(`data-bv` am `.an`, Leisten-Tokens `--sb-bull/-bear/-neu` = **seit 2026-11-22
(797) die echten Bias-Tokens** `--green/--red/--amber` — Nutzer: *„nicht blass“*,
bewusst gewählt trotz Kontrast ~2:1 auf der Zeile; nicht wieder aufhellen). Alle anderen Zeilen
bleiben wie unten beschrieben. `check/display.js` lässt `data-bv` in der
Leiste nur an der `.on`-Zeile zu.

⚠ **Die Liste färbt NICHT nach Bias.** Alle Zeilen tragen `--t2`, die
ausgewählte `--t0` mit Cyan-Balken links — also exakt das Verhalten eines
aktiven Tabs. Cyan ist in der App ausschließlich Interaktion und kollidiert
deshalb nicht mit den Bias-Farben im Inhalt. `check/display.js` prüft
zusätzlich, dass in der Leiste **kein** `data-bv` mehr steht, damit die
Färbung nicht durch die Hintertür zurückkommt.

Der Grund, warum das überhaupt eine Frage war: `BC` (`#0B5FCC` / `#C50F1A` /
`#55617A`) ist für **helle** Flächen gebaut und kommt auf dem Chrome-Grund
`#2A3757` auf **1,98 / 1,94 / 1,89** — praktisch unlesbar. Wer dort je doch
eine Bias-Farbe einsetzen will, misst sie vorher gegen Grund, Hover **und**
offenen Stapel.

### Der einfarbige Icon-Satz (`AI_GLYPHS` / `assetGlyphHtml`)

Ein **zweiter**, bewusst reduzierter Satz. Der farbige, animierte
(`AI_FLAGS` / `AI_SYMBOLS` / `assetIconHtml`) bleibt unangetastet und steht
weiter im Asset-Kopf und auf der Dashboard-Karte.

⚠ **Warum nicht einfach dem alten Satz die Farbe nehmen:** die Flaggen bestehen
aus farbigen *Flächen*. Zwingt man sie auf eine Farbe, wird aus den USA ein
gefülltes Rechteck und aus Japan dasselbe — genau die Unterscheidbarkeit geht
verloren, die den Sinn ausmacht. Jede Flagge ist deshalb neu als **Geometrie**
gezeichnet: Sternenfeld + Streifen, Sternenkreis, Union-Jack-Kreuze,
Schweizerkreuz, Sonnenscheibe, Ahornblatt zwischen zwei Randbalken, Kreuz des
Südens. Dazu Barrenstapel für Gold, ein **einzelner** Barren für Silber (so
bleiben die beiden unterscheidbar), Tropfen für Öl, Münze für BTC und ein
Kursverlauf für alle Indizes — die teilen sich wie im farbigen Satz eine
Zeichnung, eine eigene Metapher je Index wäre Bedeutung, die es nicht gibt.

Alles in `currentColor`, keine Verläufe, keine Animation, keine `url(#…)`.

⚠ **Zeichengröße beachten:** bei 17px Höhe ist eine SVG-Einheit des 36×24-
Viewports nur ~0,7px breit. Jede Linie dünner als etwa **1,8 Einheiten** fällt
unter ein Gerätepixel, und feine Details werden zu Rauschen statt zu Form. Die
erste Fassung hatte 5 Streifen für USD und 11 Sterne für EUR — bei 15px war
davon nur noch ein Fleck übrig. Wer ein Icon ergänzt: wenige, dicke Elemente,
und danach mit einem 3×-Screenshot gegenprüfen.

### Kategorien: aus, dann wieder an (Chronologie, damit niemand das nochmal hin- und herbaut)

Drei Zustände nacheinander, jeweils expliziter Nutzer-Wunsch:

1. **Erst immer sichtbar mit Trenn-Abstand** (Ausgangsbau des Stapels).
2. **Dann ganz weg** — *„Keine Abstände zwischen den Kategorien"*: weder
   Überschrift noch Abstand außerhalb des Bearbeitungsmodus, eine
   durchgehende Liste. Im Bearbeitungsmodus kamen sie zurück, sonst wäre
   nicht erkennbar gewesen, *was* die ▲▼ dort verschieben.
3. **Jetzt wieder dauerhaft sichtbar** (2026-08-24) — *„Füg doch wieder die
   Kategorien hinzu"*: die Überschriften stehen wieder immer da, mit ihrem
   natürlichen Innenabstand (`padding`) als Trennung — kein separates
   `.grp`-Margin mehr nötig, die Überschrift selbst erzeugt den Abstand.
   **Nur** die `.np-cat-mv`-Sortierknöpfe (▲▼ für ganze Kategorien) bleiben
   Bearbeitungsmodus-exklusiv, wie jede andere Bearbeitungssteuerung hier.

Die Gruppierung selbst (`computeSbCats`/`getSbIds`) war in **allen drei**
Zuständen unverändert vorhanden — sie steuert immer Reihenfolge und
Sortieren; nur ihre *Sichtbarkeit als Überschrift* wurde hin- und
herbewegt.

### Leicht kursive Kategorie-Labels (2026-08-24)

Nutzer-Wunsch: *„füg überall bei so Kategorien ein das das leicht kursiv
geschrieben ist"*. `font-style:italic` gilt jetzt für **jedes** Label, das
eine Liste in benannte Gruppen aufteilt — dieselbe Rolle wie `.np-cat-l`:

| Klasse | Wo | Gruppiert |
|---|---|---|
| `.np-cat-l` | Assets-Stapel | FX / Crypto / Metals / Energy / Indices / Yields |
| `.search-grp` | Sucher-Modal | Assets / Indicators / Events / Tabs |
| `.mover-group-hdr` | Dashboard-Widget | Gainers / Losers |
| `.res-lib-sec` | Research-Bibliothek | Topics / Assets |

⚠ **Bewusst nicht app-weit auf jedes `text-transform:uppercase`-Label
übertragen** (davon gibt es über 60 im Code). Tabellenköpfe
(`.ind-table thead th`, `.cot-tbl thead th`, `.cal-col-hdr`, …),
Formularlabel (`.res-flbl` — „Topic", „Asset", „Tags" im Notiz-Formular)
und einzelne Seiten-/Abschnittsüberschriften (`.res-lib-hd`, `.carry-sec`,
`.set-sec`, …) erfüllen eine andere Aufgabe — sie beschriften eine
Spalte/ein Feld/einen Abschnitt, gruppieren aber keine Liste. Nur Labels mit
exakt der `.np-cat-l`-Rolle bekommen die Kursivierung. Wer ein neues
Gruppierungslabel baut, das eine Liste ähnlich aufteilt: hier eintragen und
`font-style:italic` ergänzen, statt eine neue Konvention zu erfinden.

### Neue Kategorie „Yields" (2026-08-24)

Nutzer-Wunsch: *„Füg bitte yields als neue Asset Kategorie hinzu. Mach auch
schon die Assets darein."* Ein Asset pro FX-Major (`US/DE/GB/CH/JP/CA/AU/NZ
Yield`, ids z.B. `USYIELD`), benannt wie TradingViews Bond-Ticker, nur ohne
die Laufzeitzahl und mit „Yield" statt der Ziffer dahinter (`DE10Y` →
„DE Yield"). EUR bekommt bewusst „DE Yield" statt „EU Yield": `bond_data.json`
führt für EUR den deutschen 10Y-Bund als Eurozone-Referenz (Quelle:
investing.com/germany-10-year-bond-yield) — „EU Yield" würde ein Aggregat
vortäuschen, das in den Daten nicht existiert.

**Kein neues Daten-/Score-System** — jedes Yield-Asset ist ein ganz normales,
per `linkCcy` an seine Währung gebundenes Asset, exakt wie GOLD/DAX/GER100
das schon vorher waren (siehe `docs/score-model.md` „6 → 7"-Eintrag für die
Score-Seite). `linkCcy` allein zieht darüber automatisch die echten
10Y/2Y/Spread-Werte, die Makro-Kartentexte und die COT-/Preishistorie-Leere
(kein COT-Kontrakt für eine Rendite) nach — nichts davon ist Yields-
spezifischer Code.

**Icon:** `AI_GLYPHS`/`AI_SYMBOLS` bekommen die 8 Yield-ids als
`scale(.78)`-verkleinerte Kopie der bestehenden Währungs-Flagge plus ein
eigenes Anleihe-Abzeichen (Ticket-Umriss, zwei Linien) im frei werdenden
Eck unten rechts — keine einzige bestehende Flaggen-Koordinate wurde dafür
angefasst, nur die ganze Zeichnung als Gruppe transformiert.

**Quicklinks zeigen die verknüpfte Währung, nicht die Yield-ID selbst:**
`assetQuickGo()` löst für `assetCls(id)==='yield'` bei den fünf "eigene
Daten"-Zielen (Seasonality/Trends/COT/Data/News) auf `macroCcyFor(id)` auf,
weil diese Systeme unter `USYIELD` keine eigenen Einträge kennen (anders als
GOLD/BTC/DAX, die dort echte eigene Daten haben und weiter mit ihrer eigenen
ID verlinken).

**Nebenbefund beim Testen — Quicklink-Audit:** *„generell bei den quicklinks
wenn man die von den Assets benutzt ist teilweise nicht schon die Währung
ausgewählt"*. Stimmte: von den 8 `ASSET_QUICK_LINKS` waren `sent`/`rate`/
`cal` bei JEDEM Asset (nicht nur Yields) nie vorgefiltert — sie fielen auf
`showTab(tabId)` ohne jede Auswahl zurück. Fix betrifft alle Assets
gleichermaßen: `rate`/`cal` rufen jetzt `setRateProbCcy`/`setCalCcyFilter`
mit `macroCcyFor(id)` auf (für eine FX-Währung identisch mit sich selbst),
`sent` wechselt zusätzlich auf den Put/Call-Unterreiter und setzt `pcAsset`.

**Nebenbefund beim Testen — Karten-Zusammenfassungen zeigten die ID:**
mehrere Text-Bausteine in der Zusammenfassungs-Engine (`assetVerdictClause`,
`noSignalFallback`, `summarizeGeneric`, die Risk-Environment-Sätze) bauten
`for ${sym.id}` statt `for ${sym.name}` — bei FX/GOLD/BTC unsichtbar (id ==
Name), bei GER100 leise falsch (“for GER100” statt „for GER 100”), bei den
neuen Yields deutlich sichtbar (“for USYIELD”). Alle 8 Stellen auf
`sym.name` korrigiert.

**Cross-Device-Sync für bereits gespeicherten Zustand:** `loadState()` (der
normale Boot-Pfad) merged fehlende `DEF`-Einträge schon lange automatisch in
gespeicherte `syms` (`DEF.map(def => saved-Version || {...def})`) — neue
eingebaute Assets erscheinen dadurch von selbst bei jedem Reload, auch ohne
eigene Sync-Logik. `applySnap()` (der gemeinsame Trichter für Cloud-Sync/
Undo-Redo/Import) hatte diesen Mechanismus aber NICHT — ein alter Snapshot
hätte die neuen Assets dort stillschweigend wieder entfernt. Neue Funktion
`ensureBuiltinSyms()` schließt diese Lücke (nur echt fehlende `DEF`-ids
werden ergänzt, nichts an vorhandenen/vom Nutzer veränderten Symbolen
angefasst) — beide Pfade getestet (simulierter Reload mit entfernten Yields,
direkter `applySnap()`-Aufruf mit entferntem Snapshot).

### Score-Zahl direkt in der Zeile (2026-08-24)

Nutzer-Wunsch: *„im asset stapel direkt neben dem asset namen bitte ergänz
der kurz einfach noch kurz den score also nur die zahl und nicht in bias
farbe"*. Neue `.np-score`-Spanne direkt nach `.np-lbl` (Name), gedämpft in
`var(--t3)` — bewusst **keine** `BC[bias]`-Färbung, weil die Zeile sonst
komplett bias-farb-frei ist (siehe `renderSidebar`-Kommentar „Keine
Bias-Farbe, kein Glow-Rand"). Der Tooltip (`data-tip`) trug den Score schon
vorher, bleibt unverändert erhalten — die Zeile zeigt ihn jetzt zusätzlich
sichtbar. In der eingeklappten Icon-Leiste (`.nav-collapsed`) ausgeblendet,
im selben Zug wie `.np-lbl`/`.np-arrow`.

### Warum kein Eintrag in `tabStacks`

Der Stapel benutzt bewusst **denselben Mechanismus** wie die echten Tab-Stapel
(`expandedStack`, `.np-sub-wrap`, die Höhenmessung in `syncNavExpanded()`),
steht aber **nicht** in `tabStacks` — die id ist die Konstante
`ASSET_STACK_ID = '__assets'`. Folge: `openTabMenu()` findet sie nicht und bietet
kein Umbenennen/Auflösen für eine Systemkategorie an, und
`addTabToStack`/`dissolveStack` können sie nie versehentlich anfassen.
Zwei Stellen kennen sie explizit:
- `renderTabBar()` — eigener Zweig für `id==='fx'` vor dem `stackOf`-Lookup.
- `showTab()` — `expandedStack = (activeTabId==='fx') ? ASSET_STACK_ID : …`

### Warum das Zielelement weiter `id="sidebar"` heißt

`renderSidebar()` schreibt nach wie vor in ein Element mit dieser id — es wird
nur an anderer Stelle erzeugt (von `renderTabBar()`). Dadurch bleiben
**`updateSidebarSelection()`, die Score-Auffrischung und alle ~35
`renderSidebar()`-Aufrufer unverändert**. Die Asset-Zeilen behalten aus demselben
Grund `class="ab"` und `data-sym`. Die generischen `.ab`-Regeln sind aber für die
helle Spalte gebaut (u. a. `var(--bg5)`, das der Chrome-Scope **nicht**
überschreibt — das wäre eine weiße Zeile auf Navy), deshalb überschreiben
`#navSidebar .ab…`-Regeln sie mit höherer Spezifität.

Zwei Reihenfolge-Regeln:
- `renderTabBar()` ruft am **Ende** `renderSidebar()` — das Zielelement entsteht
  ja erst in diesem Aufruf.
- `renderSidebar()` ruft am Ende `syncNavExpanded()`. Die aufgeklappte Höhe steht
  als **Inline-Wert** und muss nach jeder Inhaltsänderung neu gemessen werden,
  sonst schneidet sie ab (z. B. sobald der Bearbeitungsmodus zwei Knöpfe ergänzt).

### Bearbeitungsmodus

`sbEditMode` (Boolean, bewusst **nicht** persistiert — temporärer Zustand, kein
Nutzer-Inhalt; der gleich gebaute Dashboard- und Indikator-Bearbeitungsmodus
ist seit 2026-10-07 entfernt, dieser hier bleibt). Ein langer Druck auf den
Assets-Kopf **oder** auf ein Asset schaltet ihn ein, „Done" wieder aus. Erst dann
erscheinen ▲▼ je Asset und je Kategorie, × bei eigenen Symbolen und „Add symbol".
Ein Klick auf ein Asset navigiert auch im Bearbeitungsmodus ganz normal und
**lässt den Modus an**, damit sich mehrere Einträge hintereinander sortieren
lassen. Ersetzt die früheren Einzel-Zustände `sbReorderId`/`sbCatReorder` (bei
denen man für jeden Eintrag neu drücken musste); sie sind samt `sbCatClick` und
den toten CSS-Regeln `.sb`/`.sb-lbl`/`.ab-move`/`.ab-del`/`.add-sym` entfernt.

### Drei Fehler im aufgeklappten Stapel (2026-08-24)

Nutzer-Bugreport: *„wenn man den ausklappt ist da keine Animation und man
kommt schnell in den Bearbeitungsmodus aber den sieht man nicht richtig und
man kommt nicht mehr raus."* Alle drei hingen zusammen — beide Wurzeln lagen
im selben CSS-Mechanismus (`.np-sub-wrap` in `#navSidebar`).

**1. Keine Aufklapp-Animation.** `#navSidebar .np-sub-wrap.np-assets.open
{max-height:none}` sollte die generische `520px`-Basisdeckelung für den
langen Assets-Stapel aufheben. `syncNavExpanded()` liest dafür
`w.scrollHeight`, um danach die exakte Pixelhöhe inline zu setzen — und genau
dieses Lesen **zwingt den Browser, den Stil vorher synchron aufzulösen**. In
exakt diesem Zwischenzustand (Klasse `.open` schon gesetzt, Inline-Wert noch
nicht) griff diese `none`-Regel. Von `none` lässt sich nicht zu einem
Pixelwert animieren — der Übergang sprang seither ohne jede Animation direkt
auf die Endgröße. Andere Stapel (z. B. „Insights") waren nicht betroffen: für
sie greift im selben Zwischenzustand nur die generische `520px`-Regel, und
zwischen zwei numerischen Werten kann der Browser sehr wohl interpolieren.
**Fix:** die `none`-Regel ist ersatzlos entfernt — unnötig, denn
`syncNavExpanded()` setzt nach *jedem* `renderSidebar()`-Aufruf ohnehin eine
exakte Inline-Höhe, die die `520px`-Deckelung automatisch schlägt.

**2. Bearbeitungsmodus unsichtbar/unerreichbar.** `.np-sub-wrap` hatte kein
`flex-shrink:0`. `#navSidebar` ist selbst ein Flex-Container mit begrenzter
Höhe — ohne diese Eigenschaft wurde der aufgeklappte Assets-Stapel von den
Nachbar-Einträgen (Dashboard, Insights, …) **zusammengedrückt**, statt dass
die Leiste selbst scrollt (sie ist `overflow-y:auto`). Gemessen: der Wrapper
hatte `max-height` **und** `scrollHeight` korrekt auf `669px` im
Bearbeitungsmodus, wurde aber trotzdem nur `568px` hoch gerendert — die
fehlenden 101px waren exakt der „Done"-Knopf, lautlos abgeschnitten durch das
eigene `overflow:hidden`. **Fix:** `flex-shrink:0` auf `.np-sub-wrap` — die
Navigationsleiste scrollt jetzt korrekt, sobald der Bearbeitungsmodus mehr
Platz braucht, statt Inhalt unsichtbar zu verlieren
(`navSidebarScrollHeight` wich danach messbar von `clientHeight` ab, vorher
waren beide identisch — der Beweis, dass vorher nie echter Überlauf
entstand, weil alles hineingequetscht wurde).

**3. `scrollIntoView()` traf den falschen Vorfahren.** Für die dritte
Verbesserung — die gedrückte Zeile beim Einstieg in den Bearbeitungsmodus
automatisch ins Sichtfeld holen — lag der naheliegende Ansatz
`row.scrollIntoView({block:'nearest'})` nahe. Per Playwright nachgestellt:
das griff **nicht** `#navSidebar` (das einzige für den Nutzer sichtbare
`overflow-y:auto`), sondern `.np-sub-wrap`/`#sidebar` selbst — das trägt
`overflow:hidden` für die Aufklapp-Animation, und `overflow:hidden` zählt für
`scrollIntoView()` als gültiges Scroll-Ziel, obwohl es für den Nutzer gar
keinen Scrollbalken hat. Der Aufruf verschob lautlos dessen **internen**
`scrollTop`, während die tatsächlich sichtbare Navigationsleiste
unverändert blieb — die Zeile blieb weiterhin verdeckt.
**Fix:** eine eigene Funktion `scrollIntoNav(el)`, die explizit gegen
`#navSidebar` rechnet (Vergleich der `getBoundingClientRect()`-Werte gegen
die Leiste selbst, nicht gegen `0`/`clientHeight`), statt sich auf die
Vorfahren-Suche des Browsers zu verlassen. Wird zweimal aufgerufen — sofort
und nochmal nach 300ms, weil der Wrapper beim Wechsel in den
Bearbeitungsmodus über denselben `max-height`-Übergang wächst und die Zeile
sich dabei verschiebt.

⚠ **Merksatz für künftige `.np-sub-wrap`-Änderungen:** jede Sonderregel, die
den generischen `.open`-Zustand überschreibt (Farbe, Deckelung, Höhe, …),
kann `syncNavExpanded()`s `scrollHeight`-Lesen mitten in einem
Zwischenzustand erwischen. Vor jeder solchen Änderung mit Playwright prüfen,
ob der Übergang noch **animiert** (Frame-für-Frame-Messung wie im
Scratchpad-Test, nicht nur der Endzustand) — ein Snap-to-final sieht in
einem einzelnen Screenshot identisch aus wie eine erfolgreiche Animation.

### Was `check/nav.js` jetzt prüft

Prüfung **E** zielte früher auf `fx` als „Tab außerhalb jedes Stapels" — seit
diesem Umbau ist `fx` selbst einer, und dass er aufklappt, ist gewollt. Sie wählt
jetzt einen Tab, der **nachweislich** in keinem Stapel steckt, und prüft gezielt,
dass genau der zuvor geöffnete Stapel wieder zu ist **und** dass überhaupt keiner
offen bleibt — strenger als vorher. Neu dazu **E2** als Gegenprobe: der
Assets-Stapel klappt beim Wechsel auf die Assets-Seite auf, wird hervorgehoben und
enthält mindestens ein Asset. Ohne E2 könnte eine spätere Verschärfung von E den
Stapel dauerhaft zuklappen, ohne dass es auffällt.

## Backtester (Kopfzeile jeder Asset-Seite, seit 2026-09-06)

Knopf `Backtester` in `.dmeta-controls`, zwischen `History` und
`Data quality` — dieselbe Leiste, dieselbe Knopfklasse
(`.dmeta-hist-btn`). Oeffnet das Fenster `#mBt` (`openBacktester(symId)`).

Ganz oben steht die **Jetzt-Zeile** (`bt-now-row`): heutiges Datum, aktuell
geltender Satz mit neutralem `NOW`-Etikett statt Hike/Cut, und dieselben drei
Bereichszellen - dadurch liegt die aktuelle Datenlage im selben Raster wie
jede vergangene Entscheidung. Ein Richtungs-Etikett gibt es dort bewusst
nicht: die naechste Sitzung hat noch nicht stattgefunden.

Inhalt darunter: jeder **echte Zinsschritt** der zustaendigen Notenbank (Hike/Cut,
keine Holds) mit den letzten **drei** Releases vor der Sitzung je Bereich
(Inflation / Labour Market / Economic Growth).

Regeln, die beim Erweitern gelten:

- **Kein eigener Datenpfad.** Beschluesse kommen aus `rateSteps()`, der Anker
  je Bereich aus `RUB_ANCHOR_IND`, die Werte aus `ind.chartHist`. Wer hier
  einen vierten Bereich ergaenzt, traegt ihn in `BT_AREAS` ein und braucht
  dafuer einen Eintrag in `RUB_ANCHOR_IND` — keine zweite Zuordnungstabelle.
- **Pfeilrichtung = Daten, Pfeilfarbe = Bedeutung** (`LOWER_IS_BETTER_RE`).
  Ein steigender Pfeil darf rot sein (Arbeitslosenquote) — das ist gewollt.
- **Kurze Reihen bleiben kurz.** Weniger als `BT_LOOKBACK` Releases vor einer
  Sitzung → `n/3`-Marke bzw. `no data yet`, nie ein hochgerechneter Wert.

Breite Fenster tragen `class="modal modal-wide"` (max. 1080px) — die Regel
dazu steht seit 2026-09-06 im CSS und gilt auch fuer das
Datenqualitaets-Fenster.

## Navigationsleiste: am PC dauerhaft offen (ab 2026-09-13)

Nutzer-Wunsch, wörtlich: *„mach noch das man links die leiste wo man das menü
hat wo man in den kategorien auswählen kann das die am pc dauerhaft da ist"*.

Bis dahin klappte die Leiste bei jedem Scrollen und jedem Klick im Inhalt auf
Icon-Breite ein und beim Hovern wieder aus. Am PC gibt es das nicht mehr:

- **„PC" = `(hover:hover) and (pointer:fine)` UND ≥ 760 px** (`navBleibtOffen()`).
  Dieselbe Prüfung, die schon fürs Klick-Schlucken benutzt wird — `pointer:coarse`
  oder `ontouchstart` wären bei Touch-Displays mit angeschlossener Maus falsch.
- Die Ausnahme steht an **einer** Stelle: in `collapse()`, durch das alle
  Auslöser laufen. Nicht an jedem Auslöser einzeln — sonst lebt die Regel in
  drei Kopien und der nächste Auslöser vergisst sie.
- **Auf Touch bleibt alles wie es war**, inklusive Zwei-Klick-Mechanismus:
  dort ist Breite echter Mangel, und unter 760 px hängt die Icon-Breite ohnehin
  an einer Media Query.
- Dazu ein `resize`-Zuhörer. Ohne ihn landet man beim Vergrössern des Fensters
  mit einer eingeklappten Leiste, die von selbst nie wieder aufgeht: `collapse()`
  greift dort nicht mehr, aber `expand()` ruft auch niemand.

Geprüft von `check/nav.js` (beide Auslöser einzeln, Breite in Pixeln, beide
Zeigerarten, schmal→breit), mit Gegenprobe in beide Richtungen.

### ⚠ Was diese Regel zwei Tage später kaputtgemacht hat (2026-09-14)

**Am PC war danach JEDER Klick im Inhalt tot** — nicht nur der erste.
Gemeldet als *„am ipad geht es aber am pc nicht mehr"*, gemessen mit echten
Mausklicks: der History-Knopf öffnete am PC weder beim ersten noch beim
zweiten noch beim dritten Klick etwas; am iPad wirkte wie vorgesehen der
zweite, unter 760 px der erste.

Der Schluck-Merker des Zwei-Klick-Mechanismus soll **genau einen** Klick
verwerfen: den, der die ausgeklappte Leiste zuklappt. Die Zeile hat das
Zuklappen aber *unterstellt* statt geprüft:

```js
if(breiteLeiste() && !nav.classList.contains('nav-collapsed')) ebenEingeklappt = true;
```

Am PC ist die Leiste seit dieser Regel **immer** offen, `collapse()` kehrt
sofort zurück — die Bedingung war also immer wahr, und jeder Klick wurde
verworfen. Richtig ist, die Wirkung zu messen:

```js
const warOffen = !nav.classList.contains('nav-collapsed');
collapse();
ebenEingeklappt = breiteLeiste() && warOffen && nav.classList.contains('nav-collapsed');
```

**Dauerregel daraus:** *Kein Merker, der eine Wirkung unterstellt.* Wer sich
merkt „diese Geste hat X ausgelöst", muss X vorher/nachher vergleichen — sonst
hält die Annahme nur so lange, bis jemand eine zweite Regel danebenstellt.

**Und für die Prüfmethode:** die Wächter A–E prüfen die Leiste selbst (die war
in Ordnung), alle anderen rufen Funktionen über `p.evaluate()` direkt auf — ein
geschluckter Mausklick ist für sie unsichtbar. Seither prüft `check/nav.js`
(Abschnitt F) mit einem **echten Mausklick auf einen Knopf im Inhalt**, dass am
PC der ERSTE Klick wirkt und auf Touch erst der zweite.

## Scrollstand: drei Dauerregeln (Nutzer 2026-09-23)

1. **Neuzeichnen hält den Scrollstand.** Jede Render-Funktion, die einen
   Scrollbereich per `innerHTML` austauscht, läuft über `scrollHalten()`
   (`renderDetail` und alle Seiten-Render-Funktionen). Grund: WebKit
   (iPad) kürzt `scrollTop` beim Austausch sofort — die Seite sprang nach
   jeder Änderung in einer Karte nach oben. Chromium zeigt das nie; geprüft
   wird mit nachgestelltem WebKit in `check/scrollhalt.js`.
2. **Währungswechsel beginnt oben** (Nutzerwahl „Oben anfangen"): `selSym`
   setzt `#detail` bewusst auf 0.
3. **„Back" führt an die alte Stelle** („wenn man back drückt soll man zur
   alten Position kommen"): die rote Zurück-Pille nach einem Quick-Link
   stellt den Scrollstand der Ausgangsseite wieder her
   (`quickReturnMerken` / `researchBackFromShortcut`).

## Asset-Markierung im Panel (Nutzer 2026-09-23)

Ein Asset ist im Asset-Panel nur markiert, solange man auf SEINER Seite ist.
`syncNavActive()` gleicht die Markierung bei jedem Seitenwechsel ab
(`updateSidebarSelection`) — `showTab` zeichnet die Leiste nicht neu.
Geprüft in `check/nav.js`.


## ⚠ DASHBOARD-NEUAUFBAU 2026-11-05 (VERSION-CHECK-670) — gilt ab jetzt

Nutzer: *„komplett weg von dieser Karten-Optik ... ganz oben je nach Tageszeit
guten Morgen, Trader ... offene Positionen, Bias Scores der einzelnen Assets,
Mini-Kalender welche Events heute sind, größte Mover, Watchlist, Performance
Ranking, kleine Notification-Karte ... schön anordnen, Design deutlich
verbessern, direkt zu den Kategorien kommen bzw. mehr Infos sehen."*
Per Rückfrage festgelegt:
- **Sektionen ohne Kartenrahmen** (Haarlinie oben statt Kasten); nur
  Notifications sind ein hervorgehobener Block.
- **Bias Scores = alle Assets, nach Klasse gruppiert** (Currencies, Metals,
  Energy, Indices, Stocks, Crypto, Yields), je Gruppe nach `symScoreCmp`.
- **Today = heute, High + Medium**, vergangene mit Ist-Wert (Beat/Miss-Farbe),
  der nächste Termin mit Navy-Marke, Liste springt auf ihn.
- **Umfang nur Dashboard**; das Dashboard ist die Designvorlage für spätere
  Tabs (jeweils mit eigenem OK).

**Aufbau** (`renderDash()` + `dash*Html()` in `js/main.js`, Positionen
`tjDashHtml()` in `js/trades.js`, CSS-Block „DASHBOARD (Neuaufbau
2026-11-05)" in `index.html`):
- Kopf: `Good morning` 5–12 · `Good afternoon` 12–18 · `Good evening` 18–5
  (Gerätezeit; „Mittag" und „Nachmittag" sind englisch beide *afternoon*),
  Datum + Uhr + offene Handelssitzungen, drei Sprung-Chips (Positionen,
  Termine heute, Meldungen). Uhr/Gruß laufen per 30-s-Takt im Text mit, ohne
  Neuaufbau.
- ≥1160 px: **Hauptspalte** (Open positions · Bias scores · Biggest movers |
  Watchlist · Performance) + **rechte Leiste** (Notifications · Today) als
  zwei unabhängige Flex-Spalten. **Merksatz:** gekoppelte Rasterreihen mit
  einer langen Meldungs-Spalte erzeugten entweder ein Loch unter dem Kasten
  oder Leerraum im gestreckten Kasten — erst die Entkopplung löst beides.
- <1160 px lösen sich die Spalten per `display:contents` auf; Reihenfolge
  über `grid-template-areas` mit `grid-area` an JEDER Sektion (Selektor
  `.db-grid #id`, nicht `>` — die Sektionen stecken in den Spalten-Hüllen).
- Jede Zeile führt weiter: Asset → Asset-Seite, Score-Zahl → Score-Fenster,
  Paar → Paar-Übersicht, Termin → Kalender, Position → Journal, Close →
  Abschluss-Fenster, Kopf-Link je Sektion zum passenden Tab.
- Performance zeigt Leaders | Laggards (je 6), „Show all" klappt die volle
  Rangliste auf (Sitzungs-Ansicht, kein gespeicherter Zustand).
- Bias-Gruppen fließen nebeneinander (`--n` = Kachelzahl als Flex-Gewicht),
  Kacheln mind. 100 px — **Namen nie gekürzt/umbrochen** (erster Versuch mit
  Seitenlabel-Spalte brach „Nasdaq" in „Nasda q").
- Weggefallen vom Dashboard (alle mit eigenem Tab): Majors-Schiene, Risk
  Sentiment, Correlation Check, Currency Strength, Carry, Volatility
  Leaders, Headlines, Market Sentiment, Surprise Index. `widgets[]` bleibt
  gespeichert und unangetastet (kein Bearbeitungsmodus, Regel 2026-10-07).
- Wächter: `check/dashboard.js` (Sektionen, Bias-Kacheln = `symScoreCmp`,
  volle Namen, Überlappung, Gegenprobe).

## ⚠ DASHBOARD NACH REFERENZBILD 2026-11-06 (VERSION-CHECK-674) — ersetzt den Abschnitt darüber

Nutzer: Optik vom 2026-11-05 „beschissen", Karten-Optik „auch blöd" → vier
Design-Ideen zum Umschalten (672/673) → Nutzer schickt ein Referenzbild
(Dark Mode): *„so bauen, mit der Weltkugel aus Overview, Overview komplett
entfernen, bei Karten ohne passende Daten was ausdenken, oben das Bild
gezeichnet + FX-Analyst-Pro-Logo".* Rückfrage: **folgt dem Theme**, alte
Teile **eingebaut**, Name **Jonathan**, Logo **im Hero-Bild**.

- **Overview ist entfernt** (Tab, Seite, CSS). `showTab('over')` landet auf
  dem Dashboard; die Kugel lebt in „World map" (`#dbGlobe`,
  `GLOBE_PAGES=['dash']`, max. 330 px).
- **Aufbau:** Hero (gezeichnet: `js/heroart.js` — Punkt-Weltkarte aus
  `globe_land.json`, feste Kerzenfolge, Logo `fxLogoSvg`) | 3 Kennzahl-Knöpfe
  (Positionen → Fenster, Termine → Sprung, Meldungen → Fenster) /
  Market overview (Watchlist, mit Standards auf 6 aufgefüllt, 1D–1Y) | World
  map / Key events | Sentiment & COT | Your insights / Bias scores | Biggest
  movers / Performance.
- **Ersatz für Bild-Karten ohne unsere Daten:** „Your insights" zeigt nur
  echte Befunde (scoreLog-Änderungen, größter Score-Abstand, Retail-Extrem,
  nächster High-Termin) — keine erfundenen Texte (Regel 4). COT = Währung mit
  der größten 4-Wochen-Änderung der Nettoposition in % des OI.
- **Ein Gerüst, viele Füllungen:** `renderDash()` füllt nur `[data-slot]`;
  das Gerüst samt Kugel wird einmal gebaut (sonst Kugel-Neuaufbau bei jedem
  Feed-Takt).
- **Hero ohne Schatten, Kennzahlen als `<button>`:** sonst hält
  `check/hierarchie.js` sie für Karten (Titel 24/30 px statt 17). Der
  Seitentitel steht im Hero → Dashboard ist von der LAGE-Regel ausgenommen.
- ⚠ **Klasse `ab` ist vergeben** (Asset-Knopf, `width:100%`): die fallenden
  Hero-Kerzen hießen zuerst so und wurden 759 px breite Balken → `hk-dn`.

### Nachtrag 2026-11-06 (678)
- Reihen: Hero | Kennzahlen / Market overview | World map / **Open trades** | Key events | Sentiment & COT / Bias scores | Your insights / Biggest movers | Performance.
- **Open trades auf dem Dashboard = Kurzansicht** (seit 833): ohne Gameplan-Zeilen (die stehen im Journal), Now-Punkt weiß mit dunklem Ring.
- **Kugel wird nie ohne Not neu gebaut:** `stopGlobe()` parkt Gerüst + Referenzen, `startGlobes()` setzt fort; Neuaufbau nur bei Größenänderung der Karte (ResizeObserver). Kein `resetGlobeLon()` beim Betreten. Keine Leerlauf-Ruhe (Nutzer: *„Es muss nur drehen“*).
- Kugelgröße = kleinere Seite des Kartenkörpers (`globeHostGroesse`), der Host selbst ist rechteckig.
- **Begrüßung (Hero, 2026-11-08):** das Logo bleibt frei - die gezeichneten Kerzen liegen im unteren Drittel und enden unter dem Logo (`js/heroart.js` `Y_OBEN`), keine Linie über den Kerzen. Geprüft: `check/dashboard.js` (Kerzen außerhalb des Logos, jede Breite).
- **Kugel-Farben + Raster (Nutzer-Wahl 2026-11-08 „Ich nehme Atlas“):** heller Modus = Schema `atlas` (hellblaues Meer, blaue Kontinente, weißes Raster), dunkler Modus = `nacht` (bisherige Optik); kein Schalter. Das Viereck-Raster liegt FEST auf der Kugel und dreht mit dem Land (`rasterMalen` in `js/globe-zeichnen.js`), reicht bis an die Küste. Geprüft: `check/dashboard.js` (Schema je Modus), `check/kugelland.js` C.

### Nachtrag 2026-11-07 (684): Watchlist-Eintrag entfernen
- **Jede Seite füllt die Breite (2026-11-09, `check/breit.js`):** Spaltenzahlen gehören an die Zeile, die sie braucht - keine allgemeine Regel (Kompakt-Modus, Breakpoint), die spezifischer ist und eigene Spaltenzahlen überschreibt; Leisten mit wechselnder Zahl von Knöpfen: so viele Spalten wie Knöpfe (`grid-auto-flow:column`), nicht fest.
- **Große Bildschirme (2026-11-08):** Das Dashboard hat ein 1480-px-Raster; ist mehr Platz da, wird es als Ganzes hochskaliert (`zoom` über `--dx-zoom`, `dashZoomSetzen`, höchstens 1,8), statt nur breiter zu werden - Schrift, Karten und Kugel wachsen mit. Wer im Dashboard misst (`getBoundingClientRect`) und Pixel setzt, muss durch den Zoom teilen (Beispiel `lgKarte`). Die Kugel rechnet den Zoom in ihre Auflösung ein. Geprüft: `check/dashboard.js` bis 2560 px.
- Market overview 1D (2026-11-07, Wahl 2026-11-08 „Outline“): Länder-Umriss statt Tageskerze (kein Verlauf im Tag). Paar = Basis (Farbe der Tagesveränderung) / Quote (neutral), Index = sein Land, Gold/Silber/Öl/Krypto = eigenes Symbol. Daten `country_shapes.json` (`tools/laender-umrisse.mjs`, Natural Earth 1:50m, EUR = Euro-Raum vereinigt). Code `js/kachelbild.js`. Globe/Logo-Varianten entfernt.
- Watchlist-Seite: Papierkorb im Kartenkopf; Dashboard Market overview: × nur auf Kacheln, die auf der Watchlist stehen. Beide rufen `watchEntfernen()` (Undo über den Pfeil oben). Kein Bearbeitungsmodus - der Knopf ist immer sichtbar.

## Große Bildschirme: ein Maßstab für alles (2026-11-10)

- **Jede Seite und jedes Fenster wächst im selben Maßstab wie das Dashboard** (Breite / 1480, höchstens 1,8; `--pg-zoom`, `seitenZoomSetzen`).
- **Neue Seite:** nichts zu tun, die Regel hängt an `#pageArea>.pc`. Neue Überlagerung außerhalb von `.modal`: Maßstab selbst übernehmen.
- **Grenzen in `vh`/`dvh` an skalierten Elementen** durch `var(--pg-zoom,1)` teilen.
- Geprüft von `check/breit.js` C.

## MACRO-Zeile: Sectors (2026-11-12, nur Anzeige)

- **Schalter „Sectors“** links neben *Data*: drei Karten *Prices & money*, *Jobs & households*, *Business, trade & government*.
- **Aufbau = Haupt-Karten** (seit 717, Nutzer: *„komplett gleicher Aufbau wie die 3 Main Karten“*): je Gruppe eine `.ind-table` Indicator | Act | Fc | Prev | Next | Trd; Tipp klappt Quellenzeile + Chart der vollen Historie auf (`sektor_hist/<CCY>.json`, erst beim Aufklappen geladen). Aufgeklappt bleibt je Waehrung (GOLD = USD).
- **Karten gleich hoch**, freie Flaeche traegt das Logo (`.sk-card` in `LG_KARTEN`).
- **Nicht im Score**, nicht gespeichert (Sitzungszustand). Daten: `sektor_data.json` (`docs/data-sources.md`).

## MACRO-Zeile: Data (2026-11-12)

- **Ein Schalter „Data“** rechts in der MACRO-Zeile der Asset-Seite; kein Charts-Schalter mehr.
- **An:** die Data-Seite an Ort und Stelle, vorbelegt mit dem offenen Asset; Vergleichen wie auf der Data-Seite.
- **Dieselbe Seite:** `#dataBody` wird umgehängt, nie kopiert. Neue Funktion der Data-Seite = automatisch auch hier.
- **Aus / Sectors an / Seitenwechsel:** `makroDatenZurueck()` hängt sie zurück nach `#pgData`.
- **Nicht gespeichert** (Sitzungszustand). Wächter: `check/makro.js`.

## Price-Karte: Biggest moves (2026-11-11)

- **Spalte links ohne Auswahl:** *Next up* | *Biggest moves* (8 größte Bewegungen im sichtbaren Zeitraum).
- **Nur Fakten des Tages:** Bewegung, Releases mit Beat/Miss, S&P 500, Rendite. Kein „weil“.
- Geprüft von `check/moves.js`.

## Kategorie Stocks (2026-11-13)

**Last results (946):** Earnings-Karte zeigt unter dem SEC-Chart die Zusammenfassung des letzten Zahlentermins aus `earnings_notes.json` (Punkte mit Bias-Punkt, Sources zugeklappt). Nach jedem Zahlentermin nachziehen — `check/earnings.js` S wird rot, sobald die SEC ein neueres Quartal hat. Nie Punkte ohne datierte Quelle.

- **Eigener Stapel** (seit 943, Nutzer 2026-12-17 *„einen neuen Stapel … Stocks“*): Knopf **Stocks** (`__stocks`) direkt unter Assets, Panel `#sidebarStocks` mit allen `STOCK_IDS` in Gruppen. **Keine Aktie im Assets-Panel.** Markiert ist der Stapel des offenen Assets. Im Stocks-Panel kein Kategorie-Verschieben, kein *Add symbol*. Wächter `check/stapel.js` (Gegenprobe `--gegenprobe-stocks`).
- **Assets** (seit 719, Nutzer: *„alle großen Aktien … wie diese big 7 … und auch corewieve“*): AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA (Magnificent 7), AVGO, ORCL, AMD, INTC, PLTR, CRWV (`js/aktien.js`, `STOCK_IDS`), Klasse `stock`, Makro = USD.
- **Gruppen** (seit 936, Nutzer 2026-12-17: *„oben erstmal die Mag 7 … Chip-Hersteller … Financials, also Banken … Raumindustrie wie SpaceX“*): `STOCK_GRUPPEN` (js/aktien.js) = Reihenfolge der Leiste, Zwischentitel `.np-subcat` wo die Gruppe wechselt (auch nach eigener Sortierung). **Mag 7** AAPL MSFT GOOGL AMZN NVDA META TSLA · **Chips & AI infrastructure** AVGO AMD INTC MU TSM CRWV · **Software & cloud** ORCL PLTR · **Financials** JPM BAC GS MS · **Space** RKLB ASTS LUNR PL. SpaceX ist nicht börsennotiert. TSMC = NYSE-ADR in USD; meldet nach IFRS (20-F) → SEC-Quartale leer, nicht geschätzt. Wächter `check/aktien.js` G.
- **Risiko-Markierung** (seit 719, Nutzer: *„wenn es große Risikos wie hohe Verschuldung gibt dann das kennzeichnen“*): oben in der Firmenkarte jede Flagge mit Wert (`STK_RISIKO_REGELN`); in der Seitenleiste ein rotes „!“ nur bei schweren Finanzrisiken (Schulden, Zinsdeckung, Verlust, Cash-Abfluss).
- **Score:** wie der S&P 500 — dieselben Ableitungsregeln (`MACRO_DERIVE_RULES`), VIX/AAII (`SENT_MAP`). Kennzahlen zählen NICHT.
- **Seite:** wie jedes Asset, plus
  - Reihe **Company**: Company (festes Profil: Geschäft, Erlösquellen, Vorteile, Partner & Abhängigkeiten, Risiken, Kurstreiber) | Valuation (Now | 3Y avg | vs own history, P/E-Verlauf 5 Jahre) | Growth & quality.
  - Band **Analysts & earnings** statt Positioning: Analysts | Earnings | Seasonality (kein COT, kein Retail).
- **Symbol:** Kursverlauf im Rahmen wie die Indizes, eigene Akzentfarbe (`STOCK_ACCENT`, kein Rot).
- **Nicht in Trends und Set-ups** (seit 720): Score praktisch = S&P 500 (dieselben USD-Karten) – 13 deckungsgleiche Linien/Zeilen. Nicht im 10-Jahres-Kursarchiv und 4h-Trend (Feed-Größe); 3 Jahre Tageskurse in price_data.json.

## BTC Sentiment (2026-11-14, VERSION-CHECK-723)

- **Einstieg**: Knopf **BTC Sentiment** in der Schnellzugriffszeile der BTC-Seite (`abQuickZeileHtml`, nur `c.id==='BTC'`), oeffnet ein Vollbild im Fenster `mCardInfo` (Klasse `bs-voll`, `dashFensterGross` raeumt sie ab).
- **Aufbau**: Werkzeugleiste (30D/90D/1Y/3Y/Max, Zoom +/−, klebt oben) · Sentiment score · Core indicators · Optional indicators.
- **Je Chart**: Titel 17 px + Einheit, Kopf (Wert, 180-Tage-Perzentil, Einordnung, Datenstand/Quelle), *vs BTC price* (Lin/Log, BTC ueberall `#E8A13A`), Backtest-Knopf.
- **Gemeinsam**: ein Zeitfenster fuer alle Charts, Ziehen = verschieben, Pinch / Strg+Rad = Zoom, Fadenkreuz + Werte in allen Charts gleichzeitig.
- Modul `js/btc-sentiment.js`, Daten `btc_sentiment.json`, Quellen `docs/SOURCES.md`, Waechter `check/btcsentiment.js`.

## Dashboard: Bias scores + Performance mit Kategorie-Filter (2026-11-15, 727)

- Chip-Zeile **All · FX · Crypto · Metals · Energy · Indices · Stocks · Yields**, je Karte eigener Filter, umbrechend (nie abgeschnitten). Performance: Chips links, Zeitraum rechts.
- Bias scores: Podium (Top 3 long/short) + Bullish | Neutral | Bearish **je 3**, "Show all N" je Spalte.
- Geprueft: `check/dashfilter.js`, `check/dashboard.js`.

## Gameplan (seit 2026-11-16, 737)

- **Seitenleiste:** eigener Eintrag *Gameplan* nach *Watchlist* (in keinem Stapel)
- **Seite (G2):** links Liste — *Pinned · Watchlist* zuerst, dann je `SB_CATS`-Kategorie; rechts Detail: Thesis | Upcoming catalysts | Entry | Break, Bias-Schalter oben
- **Asset-Seite (K1):** Leiste **zwischen Kopf und Price-Karte** — Bias, *Gameplan*, These, nächstes High-Impact-Event; Tipp klappt auf: **beginnt bei Entry | Break**, darunter Catalysts, unten Bias-Schalter + *All gameplans*
- **Entry/Break:** freier Text + optional *Date* (Countdown) oder *Price* (Abstand zum letzten Schluss, Linie in der Price-Karte; nicht bei FX-Korb/Renditen)
- **Hinweis:** *Not reviewed for Nd* nach 14 Tagen ohne Änderung
- Code: `js/gameplan.js`, Wächter `check/gameplan.js`
- **Leiste (seit 873, 2026-12-08):** Gameplan wieder **eigener Eintrag**, nie in einem Stapel (Nutzer: *„raus aus dem Stapel“*); `NIE_IM_STAPEL` in `tabStacksOhneEntfernte()` bereinigt auch alte Stände per Sync/Import; Zuordnen per Long-Press wird abgelehnt
- **Seit 872 (2026-12-07):** Seite = **nur die Zeitleiste** (`js/gpzeit.js`); Gameplans über den Knopf **Gameplans** im Zeitleisten-Kopf → Fenster `mGpListe` mit Liste | Detail wie bis 870 (Nutzer: *„einfach einen kleinen Button … öffnet sich ein Fenster … genau wieder die Auswahl wie vorher“*). `gpWaehle(id)` / `gpListeAuf(id)` öffnen das Fenster; Kacheln (871) weg
  - **Zeitleiste Runde 5 (876) — 9 Varianten, iPad ohne Hoch-/Runterscrollen:** Nutzer: *„lass mal die erste Variante bestehen … die nächsten 4 … einen Zeitstrahl … übersichtlich … kompakt und man nicht scrollen muss am iPad hoch und runter … nochmal 4 Varianten … eines Kalenders“*. 1 bleibt (*Calendar · Sessions*, passt bei 1024×768 NICHT) · 2–5 Zeitstrahl (*Week strip*, *Day lanes*, *Asset lanes*, *Two weeks*) · 6–9 Kalender (*Month*, *Two weeks*, *Session grid*, *Day cards*). **Regeln:** feste Höhen, Karte endet bei 1024×768 im Fenster; Pillenbreite gemessen (Canvas), nie geschätzt; **nichts gekürzt** — was nicht in die Zelle passt, nimmt `einpassen()` nach dem Messen heraus und zählt es als „+N“ (erst Chips, dann Notizen, eine Notiz bleibt); Handy: Raster mit Mindestbreite läuft quer. Geprüft: `check/gpzeit.js` J/K
  - **Zeitleiste = Arbeitskalender in 5 Varianten (Prototyp, nur Sitzung, Runde 4, 875):** Nutzer: *„Variante 1 am besten, aber … zu bunt … 2, 3 Farben, die ähnlich sind … nur die wichtigen Sachen eingefärbt … symmetrisch und clean … wie so ein Arbeitskalender, wo halt einfach die ganzen Termine so drin stehen“*. **Eine Farbfamilie (Navy) in drei Stufen:** Notiz = Navy voll | High-Impact-Termin = Navy-Hauch + Navy-Kante | Sitzungen = kaum sichtbare Töne; sonst grau, keine Flaggen/Asset-Farben. Termine stehen ausgeschrieben (Uhrzeit · Währung · Name), Tipp = Notiz dazu; eigener Termin einer Notiz nur einmal. 1 **Sessions** (Zeitraster, Termine in Randspur) · 2 **Hour rows** (Zeilen = Stunden mit Einträgen, Rest „quiet“) · 3 **Agenda** (Spalte je Tag, Sitzung als Zwischenzeile) · 4 **List** (Tag | Uhrzeit | Asset | Eintrag | Notiz) · 5 **Session rows** (Zeilen = Asia / London / London + New York / New York in Ortszeit). Handy: Uhrzeit-Spalte bleibt stehen (sticky), Raster startet bei heute
  - **Telegram je Notiz:** Asset, Event, Notiz + **nur** Forex-Factory-Link auf den Tag (872: kein Actual-Nachschlagen mehr)
  - **Notiz-Fenster `mGpNotiz`:** Day · Asset (2-Spalten-Liste) · Event **nur des Assets** (erst der Tag, dann die nächsten 21 Tage — Wahl stellt den Tag um) · Uhrzeit aus dem Kalender · Note · *Telegram at release*
  - **Gameplan:** Liste *Timeline notes* (kommende Notizen) im Detail und in der aufgeklappten Asset-Leiste
  - **Save to history** leert seit 871 Bias, These, Entry, Break (Nutzer: *„sobald man einen Gameplan in die Historie tut, löschen sich alle Felder“*)
  - Wächter `check/gpzeit.js`

## Economy Map (seit 2026-11-21, 784; zoombare Karte seit 787)

- **Seitenleiste:** Eintrag *Economy* (einzeilig; Seitentitel *Economy Map*) nach *Gameplan*, Seite `pgEcon`, Code `js/wirtschaft.js`, Katalog `js/wirtschaft-katalog.js`
- **Nur börsennotierte Firmen**, jede in GENAU einer Hauptgruppe + Tags (AI exposure, Rate-sensitive, Defensive, Cyclical, China exposure, Government-driven, Commodity price, Nuclear)
- **Sektoren nach Stufe** (Nutzer: Hauptbereiche am größten, kleine im Hintergrund, nichts fällt weg): 1 = AI & Compute (12 Ebenen vom Chip-Design bis zur KI-Software), Space, Energy & Power (Erzeuger, Netze/Versorger, Netztechnik, Nuklear, Öl/Gas, Services, Erneuerbare getrennt); 2 = Health, Finance, Consumer, Software & Internet, Industrials, Defense, Transport (getrennt!), Materials, Telecom, Real Estate; 3 = Agriculture, Leisure & Travel, Business Services, Water & Waste
- **Beziehungen** `[a, b, typ, datum, was, quelle]`, Typ buys/power/invest/partner, NUR mit Quelle (Recherche, Zahlen so wie die Quelle sie nennt); Pfeil = Ware/Dienst vom Verkäufer zum Käufer
- **Orbit (seit 788, Nutzer: *„Ich will das aber als Orbit“*):** Kern, elliptische Bahnen (Breite der Bühne): innen Stufe 1 (große Planeten), Mitte Stufe 2, außen Stufe 3; Gruppen = Monde, Firmen = Satelliten; Abstände so, dass sich keine Systeme berühren. Semantischer Zoom (Geometrie umgerechnet, Schrift fest in echter Größe). Beschriftung je Bild kollisionsfrei nach Rang: Sektoren (im Planeten / außen / innen / seitlich) > gewählte Firma + Links (mit Ausweichplätzen + Haltelinie) > Gruppen (ab 1,7× Zoom) > Firmen (ab 2,4×, Name ab 5,5×); was nicht passt, erscheint erst beim Zoomen (nie gekürzt); Monde max. 9 px. *(787 kurz als Gebietskarte, verworfen.)*
- **Bedienung:** Ziehen = verschieben, Rad-Zoom erst nach Klick in die Karte (Klick daneben sperrt), zwei Finger = Zoom, + / − / Fit, Doppelklick = näher; Tipp auf Sektor = hinzoomen, auf Gruppe = Panel (+ hinzoomen), auf Firma = Firma + alle Links hell, Rest blass, Panel mit Typ, Datum, Quelle, *Company details* (Fenster `mEconFirma`), *Zoom to links*
- **Filter:** Tags (UND), Link-Typen; Ansicht/Filter = Sitzung
- **Thesen links:** wie 784; Verknüpfen-Modus: Gruppe antippen + → − → aus; alte Gruppen-ids werden beim Einlesen umgeschrieben (`EC_ALT`)
- **Firmenfenster:** *What it does* (Gruppe), Umsatz/Gewinn nur echt (SEC, 13 Aktien), Forecasts/CapEx/*Where the money goes* Platzhalter-Rahmen ohne Zahlen, Links mit Quelle, verknüpfte Thesen
- Wächter `check/wirtschaft.js` (A–H + Gegenprobe)

## Asset-Kopf: Knopf „Score“ + Fenster „How the score works“ (seit 2026-11-22, 794)

- Kopfleiste: **Score · History · Backtester · Data quality** + Summary-Schalter. Kein *Next event* (steht in der Gameplan-Leiste), **kein Zahnrad** in der Leiste.
- *Score* öffnet `#mScoreRegeln` (`js/scoreregeln.js`): nur **Regeln**, keine aktuellen Werte (die stehen hinter der Score-Zahl, `openScoreInfoSym`). Blöcke je Kategorie mit eigener Farbe, Zeile = *Ereignis → +x / −x*, nur Regeln für Zeilen, die das Asset hat; Punkte aus denselben Konstanten wie die Rechnung.
- **Zahnrad oben rechts im Fenster**, nur Nicht-FX → Asset-Settings. Neue Regel-Art im Score → Typ in `srTyp`/`srMax` + Block in `srFensterHtml`, sonst wird `check/scoreregeln.js` rot.
- **Settings:** Währung als Chips, verbundene Assets nur als Chips (× löst), neue über die gruppierte Liste „＋ Link asset“ (2-Spalten-Fenster) — nie wieder eine Kachel je Asset.


## Data: Speicherplätze „Saved“ (seit 2026-11-22, 805)
- Knopf **Saved n** in der Werkzeugzeile hinter Display → Menü: *Save current view* (Name, Vorschlag aus Ansicht + Inhalt), Liste: Antippen = laden, Überschreiben / Umbenennen / Löschen
- Gilt für **alle fünf Ansichten**; nichts wird automatisch gespeichert
- Platz mit **genau einem Asset** (By indicator, Compare all mit einem Asset): Auswahl *for* lädt dieselben Charts für ein anderes Asset; was dort fehlt, steht in der Meldung (*not available for GOLD: …*), wird nie ersetzt

## Asset-Seite: Notes = drei Karten + Zentralbank (seit 2026-12-06, 861) — ersetzt die Abschnitte 813/820/824 unten
- **Nutzer:** *„Bei der Kategorie Notes haben wir dieses Kartendesign … auch umsetzt in den Asset-Notizen … nur noch diese Karten … 3 festen Karten: Inflation, Arbeitsmarkt und Wirtschaftswachstum … unten eine Karte, die den Namen der jeweiligen Zentralbank trägt … 3 Karten breit … komplett bearbeitbar“*
- **Rückfragen:** Fenster der Notes-Karte umbauen (Ordner → Karten) · Zentralbank = **dieselben Daten** · Nicht-FX = Karten der verknüpften Währung · **Old in den Papierkorb** · Pinned note antippen = *Delete* oder *Move to card*
- **Karte auf der Asset-Seite:** Pinned notes oben (unverändert), darunter *Cards · 3* (Zeile je Karte mit Akzentfarbe + Anzahl), Tipp öffnet das Fenster
- **Fenster `#mNotesOrdner`:** drei Karten nebeneinander, gleich hoch (≤ 760 px untereinander), darunter die **Zentralbank-Karte über die volle Breite** = `zentralbankKarteHtml(sym,true,'notes')`, Ids mit Suffix `-notes`. Inhalt scrollt senkrecht, das Fenster nicht
  - Karte = Kartendesign der Seite Notes: Titel, Anzahl, Stichpunkte (Bias-Punkt, Titel, Inhalt eine Zeile, Datum), **＋ Point**, *Updated …*
  - Unterpunkte **eingerückt als eigene Zeile** (nicht „+N“ wie bei Notes): jeder Punkt muss antippbar bleiben
  - **Unsorted** (volle Breite, nur wenn vorhanden): Punkte ohne Karte — direkt am Währungsordner oder aus eigenen Ordnern (813). Tipp → *Card* wählen → zieht samt Unterpunkten um
  - Nicht-FX: Zeile *Linked via USD*, Chip *inverse* je Karte; eigene Punkte nur bei diesem Asset (gestrichelt)
- **Punkt-Fenster:** *Card* · Titel · Inhalt · Bias · *Place*: *On the card* | *Under a point*; *Delete* → Papierkorb
- **Pinned note:** im Notizfenster neben *Delete* der Knopf **Move to card** → Punkt-Fenster mit den Feldern der Notiz; Notiz verlässt Pinned (History)
- **Karten-Vorschlag (947):** Stichworte aus Titel + Text → Knopf heißt *Move to Labour market* usw., Punkt-Fenster wählt die Karte vor (Hinweis *Suggested from the text*). Kein stilles Verschieben; ohne eindeutigen Treffer bleibt *Move to card*.
- **Entfallen:** Ordner anlegen/umbenennen/teilen/löschen (`#mNoName`), Mindmap mit Zoom, *Move to Old*
- Wächter `check/notizordner.js` (K A F O D Z E)

## Asset-Seite: Karte „Notes“ (seit 2026-11-23, 813) — ⚠ seit 861 ersetzt, nur Historie

- Ersetzt „Pinned notes“. Karte = Ordnerliste (Name, „shared · n assets“, Bias-Balken, Anzahl Punkte); Tipp irgendwo öffnet `#mNotesOrdner`.
- Fenster: links Leiste (≈ ⅓) mit **＋ Create new folder** und den Ordnern, rechts (≈ ⅔) Kopf mit *Shared with* (Chips, ＋ Asset über das 2-Spalten-Fenster), Rename, Delete, **＋ Add point**; darunter die Mindmap als **Baum von links nach rechts** (Entwurf B): Ordnername links, je Ebene eine Spalte, rechtwinklige Linien in der Bias-Farbe des Hauptasts, Höhen gemessen → nichts überlappt. Leerer Ordner: nur der Name in der Mitte.
- Punkt = Titel (immer ganz), Inhalt (gekürzt), Bias; **New branch** oder **Branch of a point**. Tipp auf einen Punkt = Bearbeiten/Löschen (Unterpunkte rücken eine Ebene hoch). **Kein Verschieben per Ziehen** (Nutzerwahl).
- **Seit 821 (Nutzer 2026-11-25):** Karte = **Pinned notes oben** (mit **＋ New pinned note**, ★, ▲▼, Unpin) und **Ordner darunter**. Im Ordner-Fenster stehen die Pinned notes in der Leiste mit **Move to folder** (freiwillig) → Punkt, Notiz verlässt Pinned (landet in der History).


## Price-Karte: Spalte = Info-Box im Chart (seit 2026-12-06, 865)

- **Info-Box im Chart sichtbar** → Spalte links zeigt **genau diesen Tag**, auch im Wochen-Raster (schmale Kerzen, Handy); nie „Week of …“ beim Fahren/Tippen.
- **Info-Box weg** → *Next up*. Gilt für Maus, Finger, Loslassen und Safaris Maus-Nachereignisse nach einem Tipp.
- **Tag ohne Events** → „No events this day“ + **stilles** FX-Logo (nicht `lg-loop`, das heißt „lädt“).
- **Eine Quelle:** die Spalte hört nur auf `chv-pick` (Ereignis von `chartHoverWrap` am `.chv`); keine eigenen Maus-/Touch-Ereignisse für die Spalte.
- Wächter `check/preiskarte.js` D/D3/W (Gegenproben `--gegenprobe-finger`, `--gegenprobe-loslassen`, `--gegenprobe-woche`).

## Price-Karte: Notiz-Kästen verschieben (seit 2026-11-23, 815)
- **1. Tipp** = Kasten ausgewählt (Ring in Bias-Farbe, Hinweis *Drag to move · tap again to edit*)
- **Ziehen** = nur der Kasten wandert; Punkt + Linie bleiben auf der Kerze (`pm.d`), neue Lage wie beim Setzen gespeichert (`pm.bd/bo/bp`)
- **2. Tipp** = Notiz-Fenster (bearbeiten, Bias, löschen); Tipp daneben / Esc = abwählen
- Maus: Kasten auch ohne Auswahl ziehbar; Finger: erst antippen, sonst scrollt die Seite
- Wächter `check/preiskarte.js` E (Gegenprobe `--gegenprobe-verschieben`)

## Notes-Ordner: Fenster fest, Mindmap verschieben/zoomen (seit 2026-11-25, 820) — ⚠ seit 861 entfallen (keine Mindmap mehr)
- Nutzer (Foto, Fläche rot umrandet): *„Dieses Fenster lässt sich nach rechts und links scrollen. Das soll aber fest sein wenn dann kann man in dem markierten Bereich zoomen und hin und her bewegen mehr aber nicht“*
- Fenster + Überlagerung: `overflow:hidden`, `overscroll-behavior:none` — kein Scrollen, kein Nachfedern
- Mindmap-Fläche `#noCanvas`: scrollt nicht (`overflow:hidden`, `touch-action:none`); Welt-Ebene `#noWelt` per `transform`
  - Ziehen = verschieben · zwei Finger / Strg+Rad = zoomen (0,35–2,5) · Rad = verschieben · Knöpfe **− Fit +** unten rechts
  - Start = **Fit** (ganze Karte, max. 100 %, unten Platz für die Zoom-Leiste); Ansicht je Ordner nur Sitzung
  - Tipp auf einen Punkt = bearbeiten; Ziehen ab 6 px schluckt den Klick; ≥ 60 px der Karte bleiben immer sichtbar
- Wächter `check/notizordner.js` Z (Gegenprobe `--gegenprobe-fest`)

## Checklists (seit 2026-11-25, 822) — `js/checklisten.js`
- Nutzer: *„eine Neue Kategorie, die irgendwie Lists oder so heißt … Listen … die ich aufklappen kann, wo dann schön designt Fragen drin stehen … mehrere Fragen in einen Ordner … mein ganzes Wissen … zu einer Routine zu machen“*; Rückfragen → Name **Checklists**, **keine Kriterien** (Frage = Titel + Erklärung darunter), **nur lesen** (kein Abhaken), **Karten zum Aufklappen**
- Leiste: **Checklists** nach Calendar (Symbol Liste mit Haken), Kürzel `g l`
- Zugeklappt: Farbbalken der Liste, Titel, *n folders · n questions*, Vorschau der ersten 3 Fragen (Anzeige-Reihenfolge), ⓘ, Pfeil
- Aufgeklappt: volle Breite; ＋ Question · Folder · Edit list · Delete; erst Fragen ohne Ordner, dann Ordner als Abschnitte (Name antippen = zuklappen, nur Sitzung)
- Frage: Nummer in Listenfarbe, **Titel** + Erklärung — **jede Zeile ein Stichpunkt** (Regel 10); Antippen = Bearbeiten-Fenster (Titel, Erklärung, Ordner, Delete); ▲▼ = Reihenfolge
- Leer: Start-Karte mit Vorlagen *Rate decision* / *Entry check* (Beispiele des Nutzers) und *Blank list*
- Löschen → Papierkorb (Liste, Ordner mit Fragen, Frage), wiederherstellbar
- Wächter `check/checklisten.js`

## Trash nur über die Settings (seit 2026-11-25, 822)
- Nutzer: *„links in der Leiste … die Kategorie Trash wegkommt. Die soll nur in den Einstellungen öffnbar sein“*
- `'notes'` (Trash-Seite) nicht mehr in `TAB_ORDER`, in `ENTFERNTE_TABS` (fliegt auch aus gespeicherten Stapeln), Kürzel `g r` entfernt; Seite bleibt, geöffnet über den Knopf **Trash** in den Settings (`mCloud`)

## Asset-Liste der Leiste: nur Symbol · Name · Score (seit 2026-11-25, 823)
- Die Liste ist so breit wie ihre breiteste Zeile — jeder Zusatz in einer Zeile (z. B. das frühere rote „!“ bei Aktien, +27 px) streckt sie für alle Assets
- Warnungen zu Aktien stehen nur in der Firmenkarte; Wächter `check/aktien.js` F

## Notes: Währungsordner (seit 2026-11-25, 824) — ⚠ seit 861: Äste = Karten, Old im Papierkorb

- Jede der 8 Währungen hat automatisch den Ordner **„<Währung>“** und direkt darunter **„Old“**, beide mit den festen Ästen **Inflation · Labour market · Economy** (feste Ids `fx-AUD`/`fx-AUD-old`, `b-infl`/`b-lab`/`b-eco`; Gelöschtes wird nicht neu angelegt).
- Tipp auf einen Ast = neuer Punkt an diesem Ast. Im Punkt-Fenster **Move to Old** → Punkt samt Unterpunkten in denselben Ast von Old.
- **Nicht-FX-Assets** zeigen die Ordner ihrer verknüpften Währung („linked via USD“). Bias je Ast nach den Einstellungen **Score → Zahnrad → Automatic bias** (Inflation / Labour Market / Economic Growth): *inverse* dreht die Farbe, *same*/*off* nicht. Gespeichert bleibt der Bias aus Sicht der Währung.
- Punkte der Währung sind beim verknüpften Asset **nur zu lesen**. Dort angelegte Punkte stehen **nur bei diesem Asset** (`p.nur`, gestrichelt) – nicht bei der Währung, nicht bei anderen Assets.
- Kein Teilen/Umbenennen/Löschen für Währungsordner.

## Insights → Charts (seit 2026-11-28, 827) — Seite `pgCharts`, Tab `charts`

- Nutzer: *„in den Insights eine Kategorie namens Charts … Vollbild Trading View Chart … alle Assets auswählen … Euro, USD … die Marker von Euro, aber auch von USD“*; Auswahl per Rückfrage: *„komplett Forex, aber auch die einzelnen Währung alle NOFX“*.
- **Auswahl** `#chWahl` = Gruppe *FX pairs* (`FX_PAIRS_AZ`) + `sbCatsOptgroups` aller Assets (Währung = Korb). Öffnet das 2-Spalten-Fenster.
- **Wahl** `chartsQuelle` (`fxpro_charts_q`) synct wie `regimeCcy`.
- **Paar:** Kurs aus `preisPaarReihe` (nur Schlusskurse). Marker **beider** Währungen mit Kürzel im Kasten. Releases beider Währungen. Kein EMA, keine Gameplan-Linien.
- **Fremde Marker** im Paar (Lage gilt im Korb-Raum) stehen fest über der Kerze und lassen sich **nicht ziehen**, nur antippen.
- **Neue Marke im Paar:** Währung im Fenster wählen. Gespeichert **ohne `bp`**, im Korb-Chart steht sie fest über der Kerze.
- Bedienung direkt (Vollbild-Seite). Die Regel *„erst antippen, dann zoomen“* gilt für eingebettete Charts auf der Asset-Seite (Etappe 2).
- Bestandsnutzer: `tabStacksOhneEntfernte` reiht `charts` hinter `regime` ein (läuft beim Laden, Cloud-Pull, Import).

## Großer Preischart (seit 2026-11-27, 825) — `js/grosschart.js`

- Price-Karte unten rechts **Open chart ⤢** (neben *Go to Trends*) → Fenster `#mPreisGross` (fast voll), Canvas statt des gestreckten Karten-SVGs.
- Gleiche Daten wie die Karte: Kerzen/Linie (Display-Einstellung), EMA 1D/4H mit Neutralband + Schattierung, Gameplan-Linien mit Preisschild.
- Bedienung: Ziehen = verschieben, Rad / zwei Finger = zoomen, Preisachse ziehen = strecken, Doppeltipp = zurück; Kreuz nur per langem Druck (seit 828, siehe `docs/design-system.md` „Charts“); Kopf: Zeit-Pille 3M–MAX, Auto, ＋ Mark, Save image, Close (Log entfernt 828).
- **Marker (eigene Notizen mit `pm`) nur noch hier** (Nutzer: *„nur noch in dem großen Chart … damit man die dort besser anordnen kann“*): ＋ Mark → Kerze → Ort → Fenster (Text, Bias); Kasten ziehen = neue Lage (`pm.bd`, `pm.bp`), Tipp = Notiz-Fenster. In der Karte weder Marker noch ＋ Mark.
- **Notes layout Now | 1–5** (863, Prototyp, nur Sitzung — Nutzer wählt, was bleibt): 1 Raster oben · 2 Nummern + Liste rechts · 3 Nummern + Liste unten · 4 zwei Bänder (Basis/Quote) · 5 Wochen-Kästen. Gleich große Kästen, gemeinsame Kanten, Kerzen rücken zusammen; Tipp = Notiz öffnen, kein Ziehen. Wächter `check/notizlayout.js`.
- **Vorschläge 1–5 (eingebaut, Nutzer entscheidet, was bleibt):** V1 Legende O/H/L/C + EMA unter dem Fadenkreuz · V2 letzter Kurs als Linie + Preisschild · V3 Releases des Tages in der Legende (Striche an der Zeitachse entfernt 830) · V4 Log-Skala + Auto · V5 Tastatur (← → + − Pos1) + Bild speichern.
- Keine Analyse-Werkzeuge (Nutzer: *„die ganzen Analyse-Sachen“* nicht).
- **Instanzen seit 827:** ein Chart je Behälter `[data-gc]` (`gcBoxHtml`, `gcEinbetten`), Elemente über Klassen, nie feste IDs. Fenster = `data-gc="modal"`, Seite Charts = `data-gc="charts"`. Tastatur: offenes Fenster vor der zuletzt bedienten Instanz.
- Kästen: Breite = Inhalt (max. 240 px / 48 %), am rechten Rand nach links aufgeklappt; feste Kästen weichen einander nach oben aus.


## Dashboard: Risk sentiment unter Your insights (seit 2026-11-30, 842) — `js/risiko.js`
- Nutzer (Foto, leere Fläche unter *Your insights* eingekreist): *„die Insights-Karte wird kleiner und der Platz, der entsteht, ist dann für die neue Karte“*
- Reihe 4 rechts: `.dx-r4-r` = *Your insights* (Inhaltshöhe, **höchstens 3 Zeilen**) + *Risk sentiment* (füllt den Rest); zusammen so hoch wie *Bias scores* — die Karte macht die Reihe **nicht** höher (gemessen 473 → 475 px)
- Kompakt: Auswahl (Liste mit Gruppen *Stress indices* / *Market* → 2-Spalten-Fenster) + Zeitraum **1Y · 5Y · Max**; Wert + Änderung + Einstufung + Perzentil; Zeile *≥ p95 extreme … · ≤ p5 extreme … · as of … · Quelle*; Diagramm füllt die Resthöhe: rote/blaue Extremzonen + gestrichelte Grenzen, Hoch/Tief im Zeitraum als Punkt, Achsen als HTML
- Farben: Stress/Angst = Rot, Ruhe = Blau; bei AUD/JPY umgekehrt (hoch = risk-on = Blau)
- Auswahl und Zeitraum nur Sitzung; Wächter `check/risiko.js`
- **Seit 843 (2026-11-30) nur VIX** (Nutzer: *„Setz am Dashboard den vix also Risk Indikator um“* → Rückfrage *„Karte zeigt nur VIX“*): keine Auswahl mehr; Kopfzeile *VIX · S&P 500 fear gauge* + Zeitraum; `tools/risiko.mjs` holt nur noch den VIX (Datei ~50 KB statt ~400 KB). Quellen der übrigen sieben Reihen stehen in `docs/data-sources.md`, falls sie zurückkommen

## Notes – Nachrichten-Mindmap (seit 2026-12-03, 851) — Seite `pgNotiz`, Tab `notiz`
- **Nutzer:** *„eine neue Kategorie … Notes … Nachrichten, die man täglich liest, dort festzuhalten … ein Oberthema und dazu ganz viele Unterthemen … eine Art Mindmap … Überschrift … Beschreibung … Bias … 5 Designs … umschaltbaren Knöpfen“*
- **Leiste:** eigener Eintrag nach dem Journal. Der Schlüssel `notes` gehört seit 755 dem Papierkorb, deshalb `notiz`.
- **Eintrag:** Titel, Beschreibung, Bias, „Belongs to“ (Eltern, beliebig tief), verknüpfte Assets, Datum der Nachricht, Quellen-Link, *Important*, *Pin topic* (nur Oberthema).
- **Leiste der Seite:** New topic · Suche (Titel/Text/Assets) · Bias-Filter · Asset-Filter (Chip antippen).
- **Darstellung (seit 853, Nutzerwahl):** Karte je Thema (Titel, Bias, Beschreibung **eine Zeile**, Stichpunkte, tiefere als „+N“); Tipp auf einen Stichpunkt = bearbeiten. Mindmap (852) zurückgenommen. Keine Zähl-Leisten (`docs/design-system.md`).
- **Economy** liegt seit 851 im Stapel **Insights** (Nutzer: *„Pack die Kategorien Gameplan und Economy in Insights“*); **Gameplan seit 873 wieder eigener Eintrag** (Nutzer 2026-12-08: *„raus aus dem Stapel“*), `NIE_IM_STAPEL`. Bestandsgeräte werden in `tabStacksOhneEntfernte` migriert (Laden, Cloud-Pull, Import).

## Seite Notes — Market map (seit 879, angebunden 880, final 881, Nutzer 2026-12-09/11)

- **Seite = nur die Market map.** Keine Themen-Leiste, kein *New topic*, keine Suche/Filter mehr (881).
- **Alte Themenkarten** (vor 880 angelegt) stehen nur noch darunter als *Older notes* mit **Move to Tailwinds | Headwinds**: Titel bleibt, Beschreibung + Unterthemen → Stichpunkte, Assets aller Knoten; das Thema geht in den Papierkorb. Ist keins mehr da, verschwindet der Bereich.
- **Zwei Äste:** **Tailwinds** (bis 885 *Driving*) = `--bias-bull` · **Headwinds** (bis 885 *Worries*) = `--bias-bear` (881, vorher negative Kerze) · Wurzel *What drives markets* (886, vorher *What moves markets now*; Map gedacht für S&P 500/Nasdaq) = `--bias-neu` (neutral, Nutzer: *„weder bullish noch bearish“*). Wurzel nur, wenn sie in die Breite passt.
- **Ranking:** Gewichtsbalken nach Platz, **ohne Platz-Zahl dahinter** (881). Auf den Karten bleibt die Platz-Nummer.
- **Assets je Punkt:** eigene Spalte rechts hinter den Balken, in Astfarbe (Variante 4, fest). Handy (senkrechter Baum): Anzahl als Kreis.
- **Kartentitel** in Astfarbe (Tailwinds blau, Headwinds rot).
- **Upcoming events:** rechts, Kasten **so hoch wie der Baum**; freie Fläche = **Standard-Logo unten mittig wie jede Karte** (`lgKarte`, ab 84 px frei; seit 883 — vorher eigener, mittiger Baustein). **Countdown** je Event mit Datum wie bei den Indikatoren (`countdownHtml`, ≤ 7 Tage hervorgehoben). Im Event-Fenster **From calendar**: Währung (USD vorgewählt, nur die 8 FX-Währungen — andere Assets hängen an ihnen), Impact **High** (Standard) | All, Termine ab heute aus `getSymEventsAll`; Tipp übernimmt Titel, Datum, Währung. Platz-Kachel + 5-Stufen-Balken, Datum (*Add a date* / Tag kurz / *Past ·*), Tipp = bearbeiten. Unter 820 px Kartenbreite unter dem Baum.
- **Am iPad beim Öffnen komplett sichtbar:** gemessen Baum + Events unten 522 px bei 1024×768 und 1180×820.
- **Pillen** in gemessener Textbreite (Canvas), 12 px Innenabstand (882). **Speichern/Neu/Verschieben halten die Scroll-Lage** (Baum steht gleich im HTML, kein leerer Zwischenstand).
- **Pillen** in gemessener Textbreite (Canvas), 12 px Innenabstand (882). **Speichern/Neu/Verschieben halten die Scroll-Lage** (Baum steht gleich im HTML, kein leerer Zwischenstand).
- **Tipp auf einen Titel** → Karte, 1,8 s hervorgehoben. **Tipp auf Karte/Event** → Fenster `#mMarkt`, Layout *Bullet list* (fest): Titel · Type + Place · Stichpunkte je Feld · Assets; Delete → Papierkorb.
- **Startinhalt:** 14 Platzhalter als bearbeitbarer Inhalt, ohne Datum/Zahlen. Daten/Sync: `docs/state-sync.md` „Market map“. Wächter `check/marktmap.js`.

## Start-Fenster „New releases“ (seit 2026-12-17, 926) — `calStartPruefen()` in `js/main.js`
- **Nutzer:** *„wenn man die App öffnet … direkt auf dem Dashboard ein Fenster … Mini-Kalender … Events, die geschehen sind … Button Forex Factory. Einfach alle Elemente aus dem Kalender … kein neues Event … dann öffnet sich dieses Fenster nicht“*.
- **Wann:** beim Start, nach Cloud-Abgleich, **sobald die eigene Kalenderkopie (`ff_calendar.json`) da ist** — nicht erst nach dem Live-Abruf von Forex Factory (927: der wartete bis 51 s). Nur wenn ein Termin **von heute mit Actual** jünger ist als die Marke `calStartSeen` (synchron, `docs/state-sync.md`).
- **Erstes Mal ohne Marke:** mit Cloud-Sync geht es auf; ohne (frischer Browser, Prüfskripte) wird nur die Marke gesetzt.
- **Inhalt:** fester Kopf (Titel, *N new releases today*, `calToolbarHtml()` = Forex Factory · High impact · Alerts · Refresh) + `calTableHtml()` **nur HEUTE** (Nutzer 927) mit Jetzt-Linie im unteren Drittel. Breite 880 px, Höhe max. 78 vh.
- Knöpfe: **Open calendar** (Seite Calendar) · **Close**. Filter *High impact* = derselbe Zustand wie im Kalender.

## Neu laden nach > 5 min im Hintergrund (seit 2026-12-17, 926)
- **Nutzer:** *„wenn ich dann nach mehr als 5 Minuten wieder auf die App drauf gehe, die App sich sozusagen neu lädt“*.
- `visibilitychange`/`pageshow` (bfcache): versteckt > `NEU_LADEN_NACH_MS` (5 min) → `location.reload()`.
- **Nicht** bei offener ungespeicherter Eingabe (`eingabeOffen()`: geändertes Fenster mit Wächter oder Textfeld mit Fokus und Inhalt) — dann nur der bisherige Abgleich.
- Datenverlust ausgeschlossen: beim Verstecken läuft `flushAndSave()`, ein offener Push wird beim Start nachgeholt. Wächter `check/neuladen.js`.


## Reports → Feedback (950)
- Nutzer 2026-12-19: *„auf der Report-Seite noch ein Segment … Feedback … da sagst du alles, was ich verbessern muss … die direkte Kommunikation von dir zu mir“*.
- Segment `.zp` **Reports | Feedback** links in der Bedienleiste (Zähler = offene Punkte); Typ-Filter nur in *Reports*. Wahl = Sitzung (`fxpro_rep_sicht`).
- `feedback.json`, gepflegt von Claude (Sitzung + Routinen, `docs/routinen.md` Schritt 7): Gruppen **Your call** · **Weaknesses** · **Data gaps**, je Punkt `.ngp-karte` mit Bereich, Priorität, Datum, Stichpunkten, optional Knopf *Open …*; Erledigtes zugeklappt unter *Done*.
- **Nur lesen, kein Sync:** der Nutzer antwortet im Chat, Claude setzt `status: done`.

## KI-Lage (948)
- **Dashboard → Your insights:** oben *What stands out* (3–5 KI-Punkte aus `ki_lage.json`, Bias-Punkt, Herkunft im Tooltip), darunter die regelbasierten Befunde wie bisher.
- **Notes → Economy** (dritter Schalter neben Market map | Gameplan): je Währung eine `.ngp-karte`, drei Säulen mit **Live-Score** + KI-Zeile; Klick öffnet das Asset.
- KI-Texte **ohne Ziffern** (`check/kilage.js` Z); Datei schreibt die Tagesroutine (`docs/routinen.md`).
