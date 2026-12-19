# Projektkonventionen

## Dieses Repo liefert EINE App aus

Bis zum 2026-09-19 waren es zwei (`index.html` = FX Analyst Pro,
`rezept.html` = Perfect Rezept, mit einem Auswahlfenster davor). Die zweite
App ist auf Nutzer-Wunsch komplett geloescht worden — App, Daten, Bilder,
Doku, Waechter, Workflow und das Auswahlfenster. `index.html` startet seither
direkt.

⚠ Zwei Reste leben ausserhalb des Repos weiter und duerfen nicht als
"erledigt" behandelt werden, solange nicht jedes Geraet die App einmal
geoeffnet hat:
- `localStorage['dmfx_app_choice']` — wird beim Start geloescht
  (Kopf von `index.html`); ohne das landet ein Geraet auf einer 404-Seite.
- Supabase `fx_sync`: am 2026-12-19 per Supabase-Zugang geprueft — **0 Zeilen
  `:rez:`**, nur die FX-Zeile `fx-tracker-jb` (RLS erlaubt nur diese Kennung,
  Rezept-Zeilen kamen nie an). `purgeRezeptCloudRows()` ist damit ein No-op.
  ⚠ Weiterhin: jeder Filter ausser exakt `<syncId>:rez:` loescht den FX-Stand.
- **Supabase-Backup** seit 2026-12-19: `fx_sync_backup` (Tageskopie, 14 Tage,
  pg_cron 03:07 UTC, kein Anon-Zugriff) — Details `docs/state-sync.md`.

**Alles auf der Oberflaeche ist Englisch** (Nutzer-Regel 2026-09-01,
ausdruecklich als Dauerregel gesetzt).

---

# FX Analyst Pro — Projektkonventionen

Die App ist primär eine `index.html` (HTML + CSS + Hauptskript), die seit
2026-08-25 schrittweise in Kategorie-Module (`js/*.js`, ES-Module, KEIN
Build-Schritt) aufgeteilt wird — Details/Vorgehen: `docs/module-split.md`.

**Diese Datei ist ein Router, kein Nachschlagewerk.** Sie sagt, WO etwas
steht, nicht in voller Länge, WAS dort steht. Grund: jedes Detail als Prosa
hier hineinzuschreiben hat die Datei auf ~25% des Kontextfensters
aufgebläht — bei JEDER Aufgabe geladen, auch wenn sie nur eine von zehn
Themenspalten betraf. Die Themendateien werden dagegen nur gezielt per
Read/Grep nachgeschlagen, wenn die jeweilige Aufgabe sie tatsächlich
betrifft.

## Wo was steht

| Thema | Datei |
|---|---|
| Cross-Device-Sync für persistierten State (Muster + gebundene Felder; **Undo/Redo-Verlauf** `js/undo.js`: 20 Schritte als Unterschied, über alle Geräte; **Gameplan-Kopie am Trade**; **Notizen nur Pinned notes + History, Bank, Chart; Archiv/Quick capture weg, Trash-Seite 30 Tage** (755); **Notes-Karten** `notizOrdner` (Äste = Karten) mit Lösch-Markern (813/861); **Checklists** `checklisten` mit Lösch-Markern (822); **Market map** `marktMap` je Punkt mit Lösch-Markern, Platzhalter t:0 (880); alte Themen einmalig per *Move to* (881)) | `docs/state-sync.md` |
| Score-Modell (Formel, Normierung, Altersgrenze, Stärke 1-10, Versionierung, **Score-Journal** = jede Änderung mit Ursache in der History; **Normalansicht der Makro-Karten = nur Zeilen, die im Score zählen** (Nutzer-Regel 2026-12-15, `check/nuranzeige.js`)) | `docs/score-model.md` |
| Indikator-Datenquellen (Investing.com/Fallback-Policy, PMI/Trading-Economics-Scraping, Awaiting-Value, allgemeine Daten-Grundsätze, **Kalender-Horizont 3 Monate**: TradingView/FXStreet, keine TV-Low-Termine, gemeinsame Muster `js/event-matchers.js`; **Muster = nur der eigene Release** (gegen Release-Tage der Historie prüfen), gleiche Veröffentlichung aus der Historie, EUR nur Eurozone, Feed: US-PMI nur ISM, **kein Tag mit zwei Titeln je Reihe**, Vorwert = TVs revidierter Vorwert, TE-Datum nur aus Kalenderzeile/Nachricht) | `docs/data-sources.md` |
| Design-System (Schrift, Typografie-Skala, wiederkehrende UI-Bausteine, **Kerzen-Regeln**, **Fenster: feste Knopfleiste + Nachfrage bei ungespeicherten Eingaben**, **Design-Audit-Regeln 2026-10-04**: keine Emojis, eine Schrift, Diagramme in echter Größe, Mindestschrift 11 px, 3 Höhen 28/34/40, Trefferflächen, Aktiv = Navy, Rot nur bearish/Warnung; Runde 2: Touch = Hover-Bedienelemente voll sichtbar, drei Textstufen, Kalenderzeile, Trends-Fokus 3+3 mit eigener Palette, Ranglisten als Tabelle, Handy 390 px; **Namen nie gekürzt**, **Zeilen gegen die Karten-Regel ganz unten hinter gestrichelter „Inverse“-Linie** (795), **Seitenkopf = flache Karte in normaler Breite mit 2-px-Verlaufsrahmen + Symbol-Kachel + Wasserzeichen, auch Asset-Kopf** (869, `check/seitenkopf.js`), **nichts überlappt, nirgends** (`check/ueberlappung.js`), **jedes Fenster blendet ein** (926, `check/fensteranim.js`), **Klick daneben schließt nur — der Knopf darunter wirkt nicht** (882, `klickSchlucken()`, `check/danebenzu.js`), **Bedienleiste = eigener Grund + Trennlinie** (894, `.chart-leiste`/`chartLeisteHtml`, `check/leiste.js`), **nebeneinander = gleiche Mitte + gleiche Höhe** (außer (i), `check/symmetrie.js`), **Einzelauswahl = ein Segment-Block `.zp` wie die Zeitfilter** (845, `check/segmente.js`), **scrollbare Listen ohne Zeitfilter: diese Woche ab Montag + „Show previous week“ bis 4 Wochen** (847), **Chart-Marker: Analyse-Marker nur mit eigener Nachricht der Währung (kein Paar-Vergleich), Kästen nie auf Kerzen/Kästen/Strichen, Doppeltipp = bearbeiten** (848), **keine Zähl-Leisten bull/neutral/bear** (852), **kein Bearbeitungsmodus für Dashboard/Indikatoren**, **Filter: jede Auswahlliste mit Gruppen öffnet das 2-Spalten-Fenster (fest, Höhe wie iOS-Liste)**, **Country profile**: nur FX, Fenster über den 5. Knopf der Schnellzugriffszeile, drei Spalten; **Central bank**: jedes Asset, Gebäude mit vier Säulen (Inflation, Labour market, Economy, General), Notizen je Sitzung in `research.notes`, Leitzins + Zinsentscheid als feste erste Zeile in General (aus dem Feed, änderbar)) | `docs/design-system.md` |
| Navigation/Sidebar/Dashboard-Layout (**Reports** seit 928: Tab hinter Calendar (932), **Deckblätter → Fenster mit Dokument + PDF-Download, A4 mit Logo je Seite, `tools/bericht-pdf.mjs`** (942), Quellen je Karte zugeklappt, Watchlist-Zeilen oben, Berichte `reports/*.json` lazy, gebaut von `tools/bericht.mjs` — Zahlen/Quellen nie aus dem Text; **Start-Fenster New releases** beim Start nur bei neuem Release (Marke `calStartSeen` synchron) + **Neuladen nach > 5 min im Hintergrund** seit 926; **Großer Preischart** seit 825: Open chart in der Price-Karte, Canvas mit Zoom/Pan, Marker nur dort, Vorschläge V1–V5; **Checklists** seit 822: Karten zum Aufklappen, Ordner + Fragen mit Stichpunkten, nur lesen; **Trash nicht mehr in der Leiste**, nur über die Settings; **Karte Notes** seit 861: Pinned notes oben, darunter die drei Karten; Fenster = **Inflation · Labour market · Economic growth** (Kartendesign der Seite Notes) + **Zentralbank-Karte über die volle Breite** (dieselben Daten), Old → Papierkorb, Pinned → *Move to card*; Nicht-FX = Karten der verknüpften Währung, nach Automatic bias gedreht; **Asset-Kopf** seit 794: Knopf Score → Regeln-Fenster, Zahnrad nur dort (Nicht-FX), Settings verbinden über Filter; **Economy Map** seit 784: Orbit, Thesen links, Firmen nur echte Zahlen sonst Platzhalter-Rahmen; **Gameplan** seit 737: Seite Liste|Detail, Leiste über der Price-Karte, aufgeklappt ab Entry|Break; **Kategorie Stocks** seit 718, **eigener Stapel Stocks unter Assets seit 943**: Firmenkarte + Kennzahlen nur Anzeige, Score wie S&P 500; Koyfin-Umbau, Mehrfach-Dashboards, Klick-/Animationsregeln) | `docs/navigation.md` |
| Arbeits-Workflow (OK einholen, Version-Bump, Push-Regeln, Syntax-Checks) | `docs/workflow.md` |
| Modul-Aufteilung von `index.html` in `js/*.js` (Vorgehen, window-Bruecke, AST-Verifikation) | `docs/module-split.md` |
| **Regime Radar** (Szenarien, Bausteine, die drei Schutzregeln) | `docs/regime.md` |
| **Makro-Charts** (⚠ GELÖSCHT 716, nur Historie — MACRO-Zeile hat die Schalter **Data** und **Sectors**, siehe `docs/navigation.md`; früher: Table\|Charts-Schalter je Makro-Karte, Charts = eine Karte mit Reitern, jede Spur eigener Block mit Act\|Fc\|Prev\|Next\|Score aus derselben Rechnung wie die Tabelle, **Balken wie Mini-Charts mit ALLEN Werten in Beat/Miss/Neutral-Farbe + Forecast-Linie**, Zielband/Normal/nächster Termin, ~115 px je Spur, keine Surprise-Zeile/Zinsstriche/Einstufungen) | `docs/makro.md` |
| **Performance** (Endlos-Animationen nur transform/opacity, Gruppen- statt Einzel-Animation, Ticker nur Text, eine Seite = ein Aufbau, erst messen dann schreiben; große mitwachsende Scroll-Container = eigene Ebene, kein erzwungenes Layout beim Seitenwechsel, Hintergrund-Feeds gebündelt per `rerenderBald()`) | `docs/performance.md` |
| Prüfskripte (`check/*.js`), was sie prüfen und warum | `check/README.md` |
| **Neues Asset hinzufügen** — Pflicht-Checkliste (alles automatisch anbinden: Kurse, Saison, COT, Retail, Put/Call, Kalender, Symbol, Set-ups; Nutzer-Regel 2026-11-16); **neuer Score-Indikator = in jedem Kalender, mit echtem Countdown und Historie mit Release-Tagen** (Nutzer-Regel 2026-12-15, `check/scorekalender.js`) | `docs/neues-asset.md` |
| **BTC Sentiment** — Quellenprüfung (Endpunkte, Historie, Limits, Urteil je Indikator) | `docs/SOURCES.md` |
| **Routinen** (geplante Läufe: Tagesbericht Mo–Fr 23:10, Sa Recap 08:40 + Ausblick 11:40, So 19:40; Marker je Tag über `tools/marker_detail.py`/`markers/spec/`) | `docs/routinen.md` |
| **Brxxn** — Agenten-System (Koordinator Opus + Worker Sonnet) — **eigenes Repo `jo-brxxn/brxxn`** seit 2026-12-19, nichts mehr hier | `jo-brxxn/brxxn` |
| Volle Änderungshistorie (jeder Bugfix/jede Iteration mit Datum) | `docs/CHANGELOG.md` |

Bei einem Bugreport, der nach einem bekannten Muster riecht, oder um zu
prüfen, ob eine Entscheidung schon bewusst getroffen wurde: gezielt in der
passenden Datei (oder `docs/CHANGELOG.md`) nachschlagen, nicht raten.

## ⚠️ Die Regeln, die IMMER gelten (deshalb hier statt in einer Themendatei)

1. **Persistenter State → Cross-Device-Sync, nie nur `localStorage`.** Jeder
   neue Zustand, den ein Nutzer ändern kann und der erhalten bleiben soll,
   MUSS geräteübergreifend synchronisiert werden. Muster + gebundene Felder:
   `docs/state-sync.md`. Wird eine Liste beim Abgleich **vereinigt** statt
   ersetzt, braucht sie **Lösch-Marker** — sonst kommt Gelöschtes zurück
   (2026-10-28, `research.geloescht`, `check/geloescht.js`).
2. **Umsetzen → sofort pushen → DANN prüfen → Fehler beheben** (Nutzer-Regel 2026-12-11, ersetzt das
   „erst OK einholen“: *„Du sollst die Sachen umsetzen und direkt pushen danach erst die Checks und wenn was
   falsch ist dann beheben“*). Klare Anweisung = ohne Rückfrage umsetzen, nach einem kurzen Funktionstest
   (Seite lädt, keine JS-Fehler) auf beide Branches pushen, danach `--static` + die Wächter der Änderung;
   Rotes sofort beheben und nachpushen. Nachfragen nur bei echtem Widerspruch/Mehrdeutigkeit.
   *Alt (bis 2026-12-11):* **Vor Code-/Design-Änderungen erst das OK des Nutzers einholen.** 95%
   sicher sein, dass die Anfrage vollständig verstanden ist — bei
   Design-/Geschmacksentscheidungen ausdrücklich eingeschlossen. Sonst per
   `AskUserQuestion` mit konkreten Optionen nachfragen. Details:
   `docs/workflow.md`.
3. **VERSION-CHECK-Nummer bei JEDER `index.html`-Änderung bumpen** — auch bei
   kleinen Bugfixes ohne UI-Sichtbarkeit — und die neue Nummer als letzten
   Satz der Chat-Antwort nennen. Bei Score-Formel-Änderungen zusätzlich
   `SCORE_MODEL_VERSION` (plus eine englische Zeile in `JR_MODELL_NOTIZ`,
   `js/journal.js` — sonst steht der Modellwechsel ohne Inhalt in der
   History), bei Formulierungs-Logik `SUMMARY_ENGINE_VERSION`.
   Erzwungen von `check/rules.js` bzw. `check/journal.js`. Details: `docs/workflow.md`.
   **Jede Score-Regeländerung auch im Score-Fenster der betroffenen Assets eintragen** (Nutzer-Regel
   2026-11-23: *„jede Scoreänderung bei den betroffenen Assets eingetragen werden muss“*):
   `js/scoreregeln.js` („How the score works“), die Zeilenregel `cotRegelText`/Erklärtexte und
   `JR_MODELL_NOTIZ` gehören zur selben Änderung wie die Rechnung.
4. **Nie schätzen/raten/hart eintragen.** Fehlt ein echter Wert aus einer
   Live-Quelle, erzeugt das eine Dashboard-Meldung statt eines geschätzten
   Werts. Policy-Details: `docs/data-sources.md`.
5. **Nach jedem Push `node check/all.js --static`** (Sekunden; Reihenfolge seit 2026-12-11, Regel 2), dazu gezielt die
   Wächter der Änderung (`--nur makro,altgeraet`). **Keinen lokalen Volllauf**
   (~40 min) — Nutzer 2026-10-24: *„pushen und kein Prüflauf“*; den vollen Lauf
   macht die CI bei jedem Push auf `main` in 6 parallelen Paketen (~11 min).
   Lokal voll nur auf Ansage des Nutzers. Details: `check/README.md`.
6. **Jedes Bedienelement muss auch wirklich etwas tun.** Ein Button, dessen
   Handler auf keine (exportierte) Funktion zeigt, wirft beim Klick still ein
   `ReferenceError` und sieht für den Nutzer einfach kaputt aus — bei
   ES-Modulen der häufigste Grund dafür ist eine vergessene Zeile in der
   `window`-Brücke. Ebenso gilt: **kein Speicher-/Schreibpfad ohne
   `try/catch` mit sichtbarer Meldung** — eine unbehandelte
   Promise-Rejection sieht für den Nutzer exakt aus wie „die App macht
   nichts". Geprüft von `check/structure.js`.
7. **Immer auch auf `main` pushen** (das ist der Branch, der die
   Produktivadresse — ein Cloudflare Worker hinter Cloudflare Access,
   NICHT primär GitHub Pages — sowie den ungeschützten GitHub-Pages-Mirror
   speist; nicht der Session-Dev-Branch). Details: `docs/workflow.md`.
8. **Gezeigte Bugs immer nach demselben Ablauf** (Nutzer-Regel 2026-09-06,
   ausdrücklich als Dauerregel gesetzt — gilt für Screenshots, beschriebene
   Fehler und Sprachnachrichten gleichermaßen):
   1. **Reproduzieren, nicht raten.** Den Fehler im Browser herstellen und
      MESSEN (Playwright, Bounding-Boxen, `getComputedStyle`), bevor
      irgendeine Zeile geändert wird. Eine aus dem Code abgeleitete
      Vermutung ist keine Reproduktion.
   2. **Ursache belegen.** Erst wenn die Messung die Ursache zeigt, wird
      korrigiert — und zwar an der Wurzel, nicht am Symptom. Steht an einer
      Stelle schon ein Einzel-Patch für dasselbe Problem, ist das ein
      Hinweis, dass die Wurzel noch lebt.
   3. **Dokumentieren** mit den Messwerten in `docs/CHANGELOG.md`.
   4. **Fehlerklasse suchen.** Danach gezielt prüfen, wo derselbe Fehler
      sonst noch auftreten kann, und die Fundstellen mitbeheben.
   5. **Wächter ergänzen**, wo die Klasse automatisch prüfbar ist
      (`check/`) — mit Gegenprobe, dass er den Fehler wirklich rot meldet.

9. **Schrifthierarchie bei JEDER Änderung prüfen — Pflicht** (Nutzer-Regel
   2026-09-26: *„immer wenn man was hinzufügt oder ändert überprüft werden
   soll und sie Pflicht ist"*). Seitentitel `.pg-titel` 24px/800 > Kartentitel
   17px/700 (`--fs-kt`) > Text; nur Stufen der Skala. Neue Seite → `.pg-titel`
   + `.pg-sub`, neue Karte → Titel mit `--fs-kt`. Geprüft von
   `check/hierarchie.js` (erkennt Karten an der Form, nicht am Klassennamen)
   + `check/typo.js` + `check/kartentitel.js`. Details:
   `docs/design-system.md` „Schrifthierarchie".

10. **Kein Fließtext — kurz, knapp, strukturiert** (Nutzer-Regel 2026-10-11:
    *„nirgendswo ein Fließtext immer nur in kurz und knapp die Infos
    übersichtlich vlt manches fett geschrieben manches kursiv oder manches in
    bias Farbe. So will ich das auch die ganze Webseite immer“*). Jeder neue
    oder geänderte Text: Punkte statt Absatz, Etikett | Wert statt Satz,
    Zahlen fett, Nebensachen kursiv, Richtung in Bias-Farbe. Bausteine:
    `kurzHtml()`/`kurzDom()` (läuft automatisch in jedem `openM`-Fenster),
    `faktenFenster()`, `hwZeile()`. Geprüft von `check/fliesstext.js`.
    Details: `docs/design-system.md` „Kein Fließtext".

11. **Ein Muster — was es schon gibt, sieht überall gleich aus** (Nutzer-Regel 2026-12-11: *„Alles auf der
    Webseite, das schon einmal da ist, soll am besten, wenn man es das nächste Mal sieht, immer gleich sein. Also es
    soll ein Muster vorhanden sein“*). Vor jedem neuen Baustein den vorhandenen suchen und **wiederverwenden** (Logo-
    Platzhalter = `lgKarte`/`LG_KARTEN`, Segmente = `.zp`, Countdown = `countdownHtml`, Fenster = `openM` …), keinen
    Nachbau mit eigener Lage/Größe. Abweichungen, die man findet, auf den Standard zurückführen. Beispiel 883: eigene
    mittige Logos in *Upcoming events* und leerem Price-Tag → Standard unten mittig (`check/logo.js` S).

12. **Varianten immer direkt in der App** (Nutzer-Regel 2026-12-11: *„Setz die Varianten immer in der App direkt um
    ich sag dann was ich gut finde mach das als neue Regel“*). Fragt der Nutzer nach Varianten/Vorschlägen fürs
    Design: alle als **Umschalter in der echten App** bauen (Segment `.zp` „Now | 1–N“ an der betroffenen Stelle,
    nur Sitzung via `sessionStorage`, kein Sync, CSS-Block „Prototyp NNN“), pushen — **keine Bild-Vorschau statt
    App, keine Rückfrage vorab**. Nach der Wahl: Variante fest einbauen, Umschalter + Prototyp-Code entfernen.
    Beispiel: 900 *Note fields* im Chart-Fenster (`gcFeldVar`).

## ⏰ Fristen — bei JEDER Sitzung prüfen (Nutzer 2026-11-23: *„Erinner dich selber in einer Datei die du immer liest“*)

Ist das Datum erreicht oder überschritten: **von dir aus ansprechen**, erledigen (mit OK), dann die Zeile löschen.
- **ab 2027-02-01 — USD Money Supply umziehen:** die Fed stellt die fertigen H.6-Pakete (Data Download Program) am **31.03.2027** ein; `tools/geldmenge.mjs` `USD()` liest `datadownload/Output.aspx?rel=H6&filetype=zip`. Vorher per Sonde (`probe-money-history.yml`) den Nachfolger finden und umstellen, sonst steht USD ab April 2027 still.
- **ab 2027-01-01 — NZD-Lücke prüfen:** Broad money 12/2025–07/2026 fehlt (RBNZ-Archivkopie nur bis 11/2025). Prüfen, ob die neue Wayback-Sicherung angekommen ist (`ind_data.json` NZD `levels`); sonst fehlen die NZD-Jahresraten 12/2026–07/2027.

## Meta-Grundsatz: wo eine neue Regel hingehört

**Jede dauerhafte Nutzer-Präferenz muss dokumentiert werden** (Nutzer-Wunsch
2026-07-12) — bei Unsicherheit, ob dauerhaft oder einmalig gemeint: lieber
dokumentieren als auslassen. Faustregel für WOHIN:
- **"Gilt das ab jetzt immer?"** → kompakte Regel in die passende
  Themendatei aus der Tabelle oben (oder, falls sie an keine bestehende
  Themendatei passt, kurz hier in `CLAUDE.md`).
- **"So kam es dazu?"** (Datum, was ausprobiert wurde, Screenshots,
  Messwerte) → `docs/CHANGELOG.md`.
- **Eine neue Konvention, die man automatisch prüfen kann** → als Prüfung
  nach `check/` (siehe `check/README.md`) statt als Absatz irgendwo. Ein
  Absatz erinnert niemanden; ein roter Lauf schon.

## Sprache

**Antworten auf Deutsch. Die Oberfläche der App ist Englisch** — jeder
neue Text, jedes neue Label, jede neue Meldung wird auf Englisch geschrieben,
ohne Rückfrage (Nutzer-Regel 2026-09-01).

**⚠ Deutsche Begriffe des Nutzers werden automatisch übersetzt** (Nutzer-Regel
2026-09-01, wörtlich: *„selbst wenn ich dir deutsche Begriffe nenne übersetz
sie automatisch"*). Nennt der Nutzer eine Kategorie „Zufallsgenerator", einen
Button „Weiterbearbeiten" oder eine Karte „Heutiges Essen", steht in der App
`Random Picker`, `Keep editing`, `Today's Meal` — **ohne Rückfrage**, es ist
keine Interpretationsentscheidung. Die deutsche Formulierung des Nutzers
gehört in den Code-Kommentar bzw. ins `docs/CHANGELOG.md`, damit später
nachvollziehbar bleibt, was gemeint war; auf der Oberfläche erscheint sie nie.
Das gilt auch für Beschriftungen, die aus einem Screenshot oder einer
Sprachnachricht übernommen werden.

## Berichte gehoeren in den Chat

**Keine Artifact-/Befund-Dateien fuer Analysen und Berichte** (Nutzer-Wunsch
2026-08-23: *"warum schickst du mir so eine Befund datei. Das kannst du auch
einfach als Chat Nachricht machen"*). Auch ein umfangreicher Befund mit
Tabellen und Messwerten wird als Chat-Antwort geschrieben, nicht als eigene
Seite verlinkt. Artifacts nur, wenn der Nutzer ausdruecklich danach fragt.
