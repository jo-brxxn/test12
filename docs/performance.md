# Performance — Dauerregeln

Anlass: Nutzer 2026-10-03, *„Die Webseite hat Performance Probleme also es
ruckelt manchmal und Animationen und so sind einfach nicht clean und es hakt
und braucht teilweise länger zu laden"*. Messwerte und Verlauf:
`docs/CHANGELOG.md`, VERSION-CHECK-587. Geprüft von `check/performance.js`
(zählt, statt Zeiten zu stoppen — Zeiten schwanken mit der Last, Zählwerte
nicht).

## 1. Endlos-Animationen bewegen nur `transform`/`opacity`

`box-shadow`, `background-position`, `filter`, Größen, Farben … malen in
JEDEM Bild neu. Ein einziger box-shadow-Puls (COT-Hinweiskarte) kostete auf
dem Dashboard 608 ms Paint je 4 s Leerlauf. Gleicher Look geht fast immer
GPU-freundlich:
- Schatten-Puls → zweiter Schatten auf `::after`, dessen `opacity` pulst.
- Ring aus `box-shadow`-spread → Scheibe auf `::after`, `transform:scale` + `opacity`.
- wandernde Streifen per `background-position` → Streifenfläche auf `::before`
  (um eine Periode höher, Eltern `overflow:hidden`), `transform:translateY`.
Ausnahmen nur mit Grund in `ERLAUBT_MALEND` (`check/performance.js` S).
⚠ Innerhalb eines Inline-SVG wird nie auf der GPU animiert — auch
`transform` auf einem SVG-Kind malt das SVG neu. Deshalb sparsam.

## 2. Viele gleichartige Elemente nie einzeln animieren

Trend-Punkte, Balken, Listenzeilen: EINE Animation auf der Gruppe (`<g>`,
Container), nicht eine pro Element mit Versatz. 3292 Punkt-Animationen auf
Trends = 2,1 s PrePaint und ~250 ms je Bild, solange sie liefen.
Grenze im Wächter: 400 gleichzeitige Animationen je Seite.

## 3. Einblendungen enden mit `fill-mode: backwards`

Wenn der Endzustand der natürliche ist (opacity 1, keine Verschiebung), nicht
`both`/`forwards` — eine fertige Animation mit `both` bleibt als Effekt am
Element hängen. Nur wo der Endwert vom Normalzustand abweicht (z. B.
`.tr-halo-fade` endet bei .7), bleibt `both`.

## 4. Ticker schreiben Text, nie Element-HTML

Was sich jede Sekunde oder jedes Bild ändert (Uhr, Countdown, Globus-
Beschriftung, Zähler): Gerüst EINMAL bauen, danach nur `textContent`
bestehender Elemente — und nur, wenn sich der Text wirklich ändert. Ein
`innerHTML` mit Elementen ist eine Element-Mutation und weckt die
Seiten-Beobachter (`kartenIconsNachtragen`, `infoKnoepfeEinordnen`,
`kopfTitelEinpassen`, `lgAlleKarten`), die dann die ganze Seite vermessen.
Reine Textwechsel filtern sie seit 2026-10-03 heraus (`nurTextMutation`).

## 5. Eine Seite wird EINMAL aufgebaut

Zustand (z. B. `selId`) VOR `showTab` setzen, statt `showTab` die alte Seite
zeichnen zu lassen und danach die neue (`gotoSym`, `sbClick`). Nachladende
Daten, die nur eine Karte betreffen, tauschen nur diese Karte
(`calpNeuZeichnen` → Kalenderkarte), nicht `renderDetail`.

## 6. Erst alles messen, dann alles schreiben

Abwechselnd lesen (`getBoundingClientRect`, `getComputedStyle` auf
Layout-Werte, `offsetWidth`) und schreiben erzwingt nach jedem Schreiben ein
neues Layout. Schleifen messen zuerst alle Elemente, dann setzen sie alle
(`lgAlleKarten`). Billige Prüfungen VOR teuren Lesungen (`tagName` vor
`getComputedStyle`, `infoKnoepfeEinordnen`). Probier-Schleifen halbieren
statt Stufe für Stufe (`kopfTitelEinpassen`).

## 7. Pro Bild nichts neu rechnen, was sich nicht pro Bild ändert

Globus: Scores der Labels höchstens einmal je Sekunde, feste
Winkelfunktionen der Küstenpunkte einmal je Ring (`globeRingPre`).
Score-Zwischenwerte, die für alle Indikatoren eines Assets gleich sind,
einmal je Asset und Datenstand (`mktMovesFor`).

## 8. Dauerbewegung = Filmstreifen, nie Live-Animation in geteilten Vorlagen

⚠ **Seit 2026-11-29 gibt es an Asset-Symbolen keine Dauerbewegung mehr** (Nutzer: Wehen + Schimmer weg), das Film-System ist entfernt. Die Regel gilt weiter für jede KÜNFTIGE Dauerbewegung.

Nutzer 2026-10-03 auf die Frage, ob die Asset-Animationen kürzer laufen
sollen: *„Das kann nicht sein dann baust du das falsch die Animationen werden
nur ganz am Anfang einmal geladen dann nur wiederholt das ist nicht
anspruchsvoll. Bau das besser"*. Gemessen bestätigt: Die Animationen liefen
live in den GETEILTEN Vorlagen (`#aiDefs`, SMIL-Welle + CSS in `<symbol>`s),
auch für unsichtbare Symbole — selbst mit allen Symbolen ausgeblendet 557 ms
je 4 s, mit einem sichtbaren Symbol 1439 ms (Paint/PrePaint/Layerize/Layout
über die ganze Seite in jedem Bild).

Regel: Eine Dauerbewegung wird EINMAL als Filmstreifen vorberechnet
(`aiFilm`, 30 Bilder/s, aus denselben Formeln/Keyframes) und per
`transform` + `steps()` abgespielt — Arbeit pro Bild: null auf dem
Hauptthread. Alle Filme laufen auf der gemeinsamen Uhr (negative
`animation-delay` aus `performance.now()`), ein Neuzeichnen setzt sie nicht
zurück. Filme werden im Leerlauf gebaut (`aiFilmeNachziehen`), nie im
Render-Pfad (5 ms je Film). Nachher: Asset-Seite und Dashboard 0 %
Hauptthread im Leerlauf (vorher 28 %/33 %), Wisch bei 4× Drossel Median
17 ms je Bild (vorher 50). Geprüft: `check/performance.js` E,
`check/symbole.js` A/B.

⚠ Nicht in WebKit gemessen (Download in der Cloud-Umgebung gesperrt) — die
iPad-Prüfung steht beim Nutzer aus (Stand 2026-10-03).

## 9. Nichts zeichnen, was man nicht sieht — und Register räumen sich selbst auf

(Prüfdurchgang 2026-10-16, gemessen.)
- **Overview-Kugel:** neu gezeichnet wird nur, wenn sich die Oberfläche seit
  dem letzten Bild um ≥ 0,5 px bewegt hätte (Normaltempo 0,35 px je Bild →
  jedes zweite Bild); Boost/Schub/Ziehen weiter jedes Bild, der Radar-Strahl
  immer. Küstenpunkte < 0,6 px Abstand werden ausgelassen, `Math.round`
  statt `toFixed`. Aus dem Bild gescrollt → gar nicht. Leerlauf vorher
  ~1.760 ms je 5 s, danach ~1.180 (Rest: HUD-Animationen und Muster-Ebenen,
  GPU). `check/performance.js` G.
- **Register mit Zähler-IDs** (`_chvReg` der Chart-Tooltips) löschen
  Einträge, deren Element nicht mehr im Dokument steht. Vorher +3,5 MB je 40
  Seitenwechsel, unbegrenzt. `check/performance.js` F. Neue Register dieser
  Art brauchen dasselbe (oder eine Obergrenze wie `HW_DET`/`JR_DET`).
- **Kugel ruht im Leerlauf** (2026-10-17): nach `GLOBE_RUHE_MS` (60 s) ohne
  Eingabe läuft die Drehung in ~2 s aus, Endlos-Animationen der Kugel
  pausieren (`.globe-ruht`). Jede Maus-/Tipp-/Tasten-/Scroll-Eingabe weckt sie
  sofort. Gemessen: Overview-Leerlauf **1.206 → 125 ms je 5 s** (inkl.
  Auslaufen). Billiger ZEICHNEN ging nicht: Canvas gemessen **5–10× teurer**,
  gröbere Küste nur −13 %. `check/performance.js` H.
- **Küstenpfad als Ganzzahlen** (2026-10-17): Koordinaten in Zehntel-Pixeln,
  Pfad unter `scale(.1)`, Viereck-Muster dazu unter `patternTransform=scale(10)`.
  Ganzzahl → Text ist ~3,5× schneller als Kommazahl → Text, Pfad 14 % kürzer.
  Pixelvergleich alt/neu: 5 von 490.000 Pixeln (dpr 1) bzw. 24 von 1.960.000
  (dpr 2) verschieden, max. 1/255. Drehende Kugel **1.168 → 860 ms je 5 s
  (−27 %)**. `check/performance.js` G prüft Ganzzahlen + beide Transforms.
- **Merker statt Neurechnen** auch für `indCycleIsGuess` (Array-Identität
  von `chartHist`): Score-Kette beim Laden 366 → 210 ms.

## 10. Großer, mitwachsender Scroll-Container = eigene Ebene

(Prüfdurchgang 2026-10-24, gemessen, VERSION-CHECK-631.) Ein Element mit
`overflow:auto`, das NICHT selbst senkrecht scrollt (z. B. `overflow-x` nur
für schmale Bildschirme) und viele Elemente hält, bekommt
`will-change: transform`. Sonst ordnet Chrome es in JEDEM Bild der
Seiten-Einblendung (`pageFadeIn`, `translateY`) neu: Calendar-Tabelle
(5.215 Elemente, 17.700 px) 7× ~170 ms Layerize, Wechsel **1.294 ms**
(Handy dpr 3: 929 ms) → **160–180 ms**. Echte Scrollbereiche (`.detail`,
`.histp`) sind nicht betroffen (gemessen). Geprüft: `check/performance.js` I
(ab 1.000 Elementen).

## 11. Beim Seitenwechsel kein Layout erzwingen

`void el.offsetWidth` vor dem Neuaufbau legt die Zielseite mit ihrem ALTEN
Inhalt komplett aus — Calendar 133 ms, Asset 90 ms, Trends 48 ms je Wechsel,
reine Verschwendung. Eine CSS-Animation startet von selbst neu, wenn das
Element aus `display:none` kommt; nur bei derselben, schon sichtbaren Seite
braucht es einen Neustart, und dafür reicht `getComputedStyle` (Stil, kein
Layout). Neue Animations-Neustarts: genauso.

## 12. Hintergrund-Daten zeichnen gebündelt — und nur, wenn sich etwas ändert

- Was im Hintergrund ankommt (Feeds), ruft `rerenderBald()` statt
  `rerender()`/`renderDash()`: alles innerhalb von 150 ms = EIN Aufbau.
  Dashboard beim Start 6 → 4 Aufbauten. Nutzeraktionen zeichnen weiter sofort.
- Gleicher Feed-Inhalt = kein neuer Aufbau (`fetchPriceData` vergleicht den
  Text). Trends/Regime bauten sich bei JEDEM Besuch zweimal auf, weil der
  Besuch den Preis-Feed neu holte — jetzt einmal. Ausnahme Dashboard: dort
  steht der Abrufzeitpunkt.

## 13. Heiße reine Helfer: Merker mit Obergrenze, Datum je Schleife einmal lesen

Beim Start liefen `parseNumLike` 381.000×, `istWochenende` 65.000×,
`indOverdueCycles` 90.000× — für wenige tausend verschiedene Eingaben.
Reine Funktionen eines Textes bekommen einen `Map`-Merker (Obergrenze 20.000,
dann leeren). Doppelschleifen lesen Daten nicht je Paar: `applyResearchToCal`
(345 × 570 Paare, je zwei `Date.parse`) und der Actual-Abgleich in `fetchFF`
(`evts.find` mit `new Date` je Kalender-Zeile → Index). Ein
`Intl.DateTimeFormat` wird einmal gebaut (`cotNyParts`). Gemessen
(Eigenzeit beim Start, alt → neu): `parseNumLike` 167 → 58 ms,
Kalender-Abgleich 131 → ~0, FF-Abgleich 93 → ~0, `indOverdueCycles` 63 → 20,
`indCycleDaysCalc` 59 → 16, `istWochenende` 38 → ~0.


## Teil-Aufbau statt ganzer Seite (seit 2026-10-24, VERSION-CHECK-626)

*Anlass:* Nutzer *„Mach es maximal schnell“* (Makro-Analyse). Gemessen CPU 4x: jeder Makro-Klick 0,9–1,9 s bis zum Bild.

- **Eine Bedienung, die nur einen Bereich ändert, baut nur diesen Bereich neu.** Makro: `makroReiheNeu()` (`[data-mkreihe]`) statt `renderDetail()` — der volle Aufbau kostete 595–717 ms, das Zeichnen 84–137 ms.
- **Nie zweimal zeichnen:** der Nachlauf im nächsten Bild zeichnet nur, was fehlt (`makroZeichnenFehlende`).
- **Zwischenspeicher je Datenstand:** leeren bei jedem vollen Aufbau (jede Datenänderung), behalten bei Teil-Aufbauten.
- **Nachbearbeitung je Karte, nie die ganze Seite:** Logo-Freiraum (`lgKartenPlanen`) misst nur Karten mit eigener Mutation oder ResizeObserver-Meldung. Vorher 742 ms je 12 Bedienungen.
- **Reine Ansichts-Zustände speichern gebündelt** (`saveSoon`): jedes `save()` rechnet Score-Historie + Journal neu (~170 ms bei CPU 4x).
- **Hover höchstens einmal je Bild**, nächster Punkt per binärer Suche.
- Wächter: `check/makro.js` H (0 volle Aufbauten, genau 1x zeichnen je Bedienung, Gegenprobe = alter Weg).


## ⚠ Weltkugel zeichnet im Web Worker (2026-11-06, VERSION-CHECK-682)

- **Merksatz:** Jede Änderung im Dokument je Bild — auch nur ein SVG-Attribut
  oder ein `transform` — lässt Chromium die Ebenen der GANZEN Seite neu
  zusammensetzen (Layerize/Commit); die Kosten wachsen mit der Seite, nicht
  mit dem animierten Element. Gemessen: Kugel allein 60 Bilder/s bei 4× CPU,
  im vollen Dashboard 34.
- Deshalb: Land, Marker, Ringe, Beschriftungen auf OffscreenCanvas im Worker
  (`js/globe-worker.js`, `js/globe-zeichnen.js`) mit eigenem rAF-Takt; der
  Hauptthread schickt nur Zustand (Winkel, Geschwindigkeit, Zeit). Radar-Keil
  als CSS-Animation. In der Kugel-Karte ändert sich je Bild nichts im Dokument.
- Wächter `check/performance.js` G (4× CPU ≥ 54 Bilder/s am Kugel-Takt).

- **Nachtrag 2026-11-07 (WebKit):** EINE Canvas-Flaeche (Meer, Land, Rand,
  Radar, Marker); keine Dauer-Animation INNERHALB des Kugel-SVG (Flamme nur
  beim Boost). Wächter `check/webkitkugel.js`.
- **Merksatz WebKit:** Ein sehr hoher Scroll-Container (hier 18.000 px) legt
  WebKit in voller Höhe an - Speicher bis zum Absturz. Hohe Inhalte nie als
  eigenen Scroll-Container; für bloßes Abschneiden `overflow:clip`.
- **Merksatz Drehung (2026-11-07):** Ein Takt, der aus dem letzten Stand eines
  ANDEREN Threads hochrechnet, springt zurück, sobald der Stand verspätet
  ankommt. Gleichmäßige Bewegung = Zeitfunktion (Start + Tempo × Zeit), die
  beide Seiten aus derselben Uhr rechnen; Stände nur bei Eingriffen.
- **Merksatz Pfadpunkte (2026-11-07):** Die Kosten einer Fläche, die je Bild neu
  gefüllt wird, laufen mit der Zahl der Pfadpunkte, nicht mit dem Muster. Küsten
  deshalb einmal je Kugelgröße vereinfachen (`KUESTE_PX` = 1 px Abweichung,
  `js/globe-zeichnen.js`), nicht je Bild mit größerem Mindestabstand (Küste
  flimmert). Wächter `check/performance.js` G (≤ 6.000 Punkte).
- **Merksatz Worker-Takt (2026-11-07):** Den Worker anhalten, BEVOR seine Fläche
  versteckt wird (`showTab` ruft `stopGlobe()` vor dem Ausblenden). In WPE WebKit
  (Linux, Skia über OpenGL) stürzt der Seitenprozess ab, wenn der Worker in eine
  versteckte Fläche liefert oder während er zeichnet Nachrichten bekommt; mit
  CPU-Raster (`WEBKIT_SKIA_ENABLE_CPU_RENDERING=1`) nie. Nachrichten an den
  Worker nur bei Änderung (`seg`, `meta` vergleichen schon).
- **Merksatz Bahn (2026-11-08):** JEDE Bewegung der Kugel ist eine Zeitfunktion
  (`js/globe-bahn.js`: lin / abkling / ziel), die Hauptthread und Worker aus
  derselben Uhr rechnen; neue Bahn nur bei Änderung. Nie wieder „Stand je
  Hauptthread-Bild + Hochrechnung" - beim schnellen Drehen gab das 22-27
  Rückwärts-Schritte je Wisch. Wächter `check/performance.js` G (Wisch bei
  belegtem Hauptthread, Gegenprobe `--gegenprobe-schwung`).
- **Merksatz Raster auf der Kugel (2026-11-08):** Was auf der Kugel festsitzen
  soll, wird je Bild projiziert - ein Bildschirm-Muster in der Füllung steht still.
  **WebKit zahlt je kleiner Form, Chromium (ohne Grafikkarte) je umgerechnetem
  Bildpixel:** ~2.000 Vierecke als Strich-Pfad WebKit 10-13 ms je Bild (Chromium
  2,8), dieselben als Stempel aus einem festen Bildatlas WebKit 5 ms (Chromium 7).
  Deshalb zwei Wege nach Engine (`globeRasterWeg`, `js/globe.js`). **Nie je Bild
  Pixel hochladen** (putImageData: WebKit-Dashboard 49-52 statt 61/s; als
  CPU-Fläche stürzt WPE ab). Zuschnitt an der Küste EINMAL beim Aufbau (Chromium
  `clip()` 23 ms, `source-atop` 5 ms je Bild). Viele kleine Umrisse ohne
  `closePath()` (+2 ms). Wächter `check/kugelland.js` C, `check/webkitkugel.js`.


## 14. Im Leerlauf keine Schleife je Bild im Hauptthread (2026-11-12, VERSION-CHECK-716)

*Anlass:* Nutzer: *„find selber die Performance Probleme sie sind überall wenn man iwas neulädt oder öffnet"*. Gemessen (CPU 4x, 1180 px): Dashboard im Leerlauf **70 %** Hauptthread, Asset-Seite 5 %, Kalender 3 %.

- **Ursache:** Die Kugel-Schleife (`js/globe.js`, `frame`) lief per `requestAnimationFrame` in JEDEM Bild, obwohl der Worker mit eigener Uhr zeichnet. Jedes Hauptthread-Bild rechnet die Stile ALLER laufenden CSS-Animationen nach — auch der auf die GPU ausgelagerten (55 Symbol-Filme). Beleg: eine einzelne Testanimation im Dashboard → 241 Stilberechnungen je 4 s; an `body` mit derselben Schleife 0; ohne Schleife auch im Dashboard 0–1.
- **Regel:** Eine Dauer-Schleife im Hauptthread nur, solange sich etwas bewegt, das nur der Hauptthread bewegen kann (Ziehen, Boost, Regler, Jet-Reise). Sonst ruhiger Takt (`GLOBE_RUHIG_MS` = 250 ms) und **sofort wecken** bei Eingabe (`globeWecken()`).
- **Ergebnis:** Dashboard-Leerlauf 70 % → 24 % (der Rest ist der Kugel-Worker im eigenen Thread), Stilberechnungen ~240 → 0 je 4 s.
- **Wächter:** `check/leerlauf.js` (höchstens 40 Stilberechnungen je 4 s; Gegenprobe `__gpGlobusJedesBild`).

## 15. Erst messen, dann schreiben — auch in Einordnungs-Helfern (2026-11-12)

- `infoKnoepfeEinordnen`: je Titelzeile messen und sofort verschieben erzwang nach jedem `after()` ein Layout der ganzen Seite. Jetzt alle messen, dann alle verschieben. Asset öffnen (CPU 4x): 1.096 → 855 ms.
- `syncNavExpanded`: `--nav-top` per `getBoundingClientRect` direkt nach jedem Seitenaufbau = erzwungenes Layout (310 ms beim Asset-Öffnen, 13× beim Laden). Jetzt ein `ResizeObserver` auf Kopfzeile und Leiste.
- **Timer je Element bündeln:** `triggerFlipGlow` hatte je Asset einen eigenen Timer mit eigenem `renderSidebar()` (9 volle Leisten beim Laden). Jetzt ein Timer.
- **Nachgeladene Teile tauschen nur ihren Teil:** Länderumrisse der 1D-Kacheln ersetzen nur `.dx-mkt-grid`, nicht das Dashboard (vorher ein voller `renderDash`, ~290 ms bei CPU 4x).
- **Startphase länger bündeln:** `rerenderBald` bündelt in den ersten 9 s 700 ms statt 150 ms (vorher drei volle Dashboard-Aufbauten zwischen 2,9 und 5,2 s).


## Startlast: nur, was der Score oder die erste Ansicht braucht (seit 2026-11-19, VERSION-CHECK-767)

- **Nutzer:** *„Du kannst bestimmt noch andere Sachen in externe Ordner verschieben die erst bei Bedarf geladen werden und nicht in den Score gehen“*.
- **Regel:** Daten, die nicht in den Score gehen und die die erste Ansicht nicht braucht, laden **bei Bedarf** (eigene Datei, `EINZELN` in `check/feedgroesse.js`).
- **Erste Umsetzung:** News.
  - `news_data.json` hat nur noch 30 h (Feld `ab`).
  - `news_archiv.json` lädt bei Woche/Monat, im News-Tab, auf der Asset-Seite und für Kalendertage vor `ab`; in den ersten 8 s verzögert.
- **Startliste gemessen, nicht angenommen:** `check/startlast.js`.
  - Vorher wirklich **3263 KB**, gezählt 3675.
  - Jetzt **2897 KB**.
- ⚠ **Offen:** Die Asset-Seite lädt `cal_hist/<Jahr>.json` (2026: **842 KB**) — nächster Kandidat zum Verkleinern.

- **Keine Animation an Elementen IM Kugel-SVG** (781, gemessen `check/webkitkugel.js`): auch eine reine opacity-Animation an einem SVG-Kind zeichnet in WebKit das ganze SVG jedes Bild neu (Kondensstreifen: p95 33,5 statt 22,8 ms). Bewegung nur über das transform der Fahrzeug-Gruppe (vorhanden) oder Canvas.

## 16. Ein Takt baut nur neu, wenn sich sein Zeitstand geändert hat (2026-11-28, VERSION-CHECK-831)

- **Gemessen:** Der Minutentakt baute Calendar/Dashboard/Matrix jede Minute komplett neu (CPU 4x 345–920 ms), nur für Jetzt-Linie und Ausgrauen.
- **Regel:** Ein Zeit-Takt berechnet zuerst einen billigen Stand dessen, was sich mit der Uhr ändert (`minTaktStand`), und vergleicht ihn mit dem Stand, den die Render-Funktion zuletzt gezeigt hat (`minTaktMerken`). Gleich → nur Text nachziehen. Anders → einmal neu bauen.
- **Sicherheitsnetze speichern nichts doppelt:** gleicher Inhalt = kein `setItem`; Sicherheitsnetz-Takte laufen über `requestIdleCallback`.
- ⚠ Zustand, den eine Render-Funktion beim Start braucht, die VOR der Deklaration im Modul läuft: `var`, nicht `const`/`let` (TDZ).
- Wächter: `check/minutentakt.js`.

## 17. Gleiche Daten = ein Objekt, reine Rechnung einmal je Objekt (2026-11-29, VERSION-CHECK-834)

- **Gemessen:** 774 `chartHist`-Reihen mit 125 Inhalten (Spiegel-Zeilen) liefen je Kopie kalt durch alle Score-Merker. Start bei 4x CPU 5.785 → 4.816 ms.
- **Regel:** Eine Feed-Ableitung, die mehrere Zeilen gleich bekommen, wird EINMAL gebaut und als dasselbe (nie veränderte) Objekt zugewiesen. Reine Rechnungen darauf werden je Objekt gemerkt (`WeakMap`), die Merker je Zeile bleiben davor.
- **Merker über Score-Werte nur begrenzt:** `mitScoreMerker(fn)` nur um reine Lese-Schleifen, in denen sich kein Score-Eingang ändert. Danach verworfen. Nie global, nie über Aufrufe hinweg.
- **Kein Neurechnen im Sortier-Vergleich:** Werte vorher einmal je Element.
- **Exaktheit mit fester Uhr prüfen** (`p.clock.setFixedTime`): Die Score-Rohwerte altern mit `Date.now`.
- Wächter: `check/startrechnung.js`, dazu `check/scorediff.js` gegen `origin/main`.

## 18. Ein generiertes SVG wiederholt nichts (2026-11-29, VERSION-CHECK-835)

- Jedes `<img>` mit SVG-Quelle ist ein eigenes Dokument, das der Browser im Hauptthread parst. Die Kosten wachsen mit dem Text.
- Gleiche Pfade/Formen in einem generierten SVG stehen EINMAL in den `<defs>` und werden per `<use>` verwendet (Filmstreifen: 279 → 118 KB, pixelgleich; die Filme selbst sind seit 2026-11-29 entfernt).
- Optik-Gleichheit wird per Pixelvergleich belegt (Maßstab 1 und 3, Paare über einen Schlüssel). Wächter: `check/filmgroesse.js`.

## 19. Startlast ist Ausführen, nicht Übersetzen (gemessen 2026-11-29)

- Seiten-Module bei Bedarf zu laden bringt < 0,4 % (< 30 ms von 7.809 ms bei CPU 4x). Der Browser parst sie im Hintergrund und führt sie erst beim Öffnen aus. **Nicht wieder anfangen**, ohne neu zu messen (`docs/CHANGELOG.md` 2026-11-29). Nutzer-Entscheidung: nicht umbauen.
- Hebel beim Start sind Doppelarbeit im Startcode und in der Score-Kette (§17), nicht die Dateigröße.
