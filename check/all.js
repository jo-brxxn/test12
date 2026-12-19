#!/usr/bin/env node
// ── ALLE WAECHTER ─────────────────────────────────────────────────
//     node check/all.js --static        (ohne Browser, ~5 s - VOR JEDEM PUSH)
//     node check/all.js                 (alles, braucht den Testserver, ~40 min lokal)
//     node check/all.js --teil 2/6      (zweites von sechs gleich langen Paketen - so laeuft die CI)
//     node check/all.js --nur makro,altgeraet   (nur diese, z. B. die zur Aenderung passenden)
//     node check/all.js --liste [--teil i/n]    (zeigt nur, was laufen wuerde)
//     node check/all.js --base <ref>    (Vergleichsbasis fuer rules/scorediff/summarydiff)
//
// Seit 2026-10-24 (Nutzer: "pushen und kein Pruefllauf"): vor dem Push nur
// --static; den vollen Lauf macht die CI bei jedem Push auf main, in sechs
// parallelen Paketen (.github/workflows/checks.yml) - ~12 statt ~69 Minuten.
//
// Jede Pruefung hier existiert, weil der zugehoerige Fehler schon einmal
// beim Nutzer angekommen ist. Neue Pruefung dazu = neuer Eintrag in PRUEFUNGEN.
// `s` = Sekunden im CI-Lauf (Lauf 608, 2026-10-24) - danach teilt --teil die
// Pakete auf (laengste zuerst in das jeweils kuerzeste Paket). Bei einer neuen
// oder deutlich veraenderten Pruefung grob nachtragen; falsch ist nur "fehlt".
const { spawnSync } = require('child_process');
const http = require('http');

const args = process.argv.slice(2);
const wertNach = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const nurStatisch = args.includes('--static');
const nurListe = args.includes('--liste');
const basis = wertNach('--base') || process.env.CHECK_BASE || 'origin/main';
const teilArg = wertNach('--teil');
const nurArg = wertNach('--nur');
const PORT = process.env.CHECK_PORT || '8935';
const URL = `http://127.0.0.1:${PORT}/index.html`;

// kette: scorediff + summarydiff MUESSEN vor rules laufen (rules liest deren
// Ergebnis, um zu entscheiden, ob ein SCORE_MODEL_VERSION-/
// SUMMARY_ENGINE_VERSION-Bump wirklich noetig ist) - --teil haelt die drei
// deshalb in EINEM Paket und in dieser Reihenfolge.
const PRUEFUNGEN = [
  { n: 'syntax',    s: 2,   d: 'JS der <script>-Bloecke, alle js/*.js als Modul, YAML und jeder run-Block', f: 'check/syntax.js', args: [], browser: false },
  { n: 'scorediff', s: 43,  d: 'rechnet jeden Score gegen die Basis nach', f: 'check/scorediff.js', args: [basis], browser: true, kette: true },
  { n: 'summarydiff', s: 42, d: 'vergleicht jeden Kartentext gegen die Basis', f: 'check/summarydiff.js', args: [basis], browser: true, kette: true },
  { n: 'rules',     s: 1,   d: 'Versions-Bumps, Workflow-Ausgaben, neue Felder in snap() -> neueFelderBehalten', f: 'check/rules.js', args: [basis], browser: false, kette: true },
  { n: 'speichernzu', s: 1, d: 'Speichern schliesst das Fenster: jeder Save/Create/Add-Knopf einer Fenster-Knopfleiste ruft closeM', f: 'check/speichernzu.js', args: [], browser: false },
  { n: 'structure', s: 1,   d: 'doppelte ids/Bloecke, Handler in der window-Bruecke, jeder Modul-Import exportiert', f: 'check/structure.js', args: ['index.html'], browser: false },
  { n: 'score',     s: 15,  d: 'Rechenkette, _symId, Bias gegen Rohdaten, Idempotenz', f: 'check/score.js', args: ['normalized'], browser: true },
  { n: 'display',   s: 27,  d: 'angezeigte Scores im DOM gegen den Sollwert, Feed-Zuordnung, News-Einordnung', f: 'check/display.js', args: ['normalized'], browser: true },
  { n: 'runtime',   s: 151, d: 'alle Tabs, Modals und Zustaende ohne JS-Fehler', f: 'check/runtime.js', args: [], browser: true },
  { n: 'zeitfrei', s: 1, d: 'Score-Merker haengen an keiner Uhr: jede gemerkte Rechnung ohne Date.now/new Date()/todayStr/nowHM (sonst nicht fuer jeden Zeitpunkt exakt)', f: 'check/zeitfrei.js', args: [], browser: false },
  { n: 'putcall',   s: 1,   d: 'Put/Call: eine Schwellen-Wahrheit, passend zur eigenen Reihe', f: 'check/putcall.js', args: [], browser: false },
  { n: 'datum',     s: 32,  d: 'Jedes Datum mit Jahr, und zwar zweistellig', f: 'check/datum.js', args: [], browser: true },
  { n: 'achsen',    s: 30,  d: 'Achsen: gleiche Abstaende, runde Zahlen, spiegelgleich um die Null', f: 'check/achsen.js', args: [], browser: true },
  { n: 'html',      s: 38,  d: 'Kein zerbrochenes HTML-Attribut (rohes " im Attributtext)', f: 'check/html.js', args: [], browser: true },
  { n: 'notizen',   s: 24,  d: 'Notizen ueberleben Sync: Pinned + History bleiben, Notiz ohne Pin -> Papierkorb + Marker, Wiederherstellen = Pinned, keine Ordner/Beispielnotizen', f: 'check/notizen.js', args: [], browser: true },
  { n: 'layout',    s: 120, d: 'Ueberlauf ueber Viewports und Karten', f: 'check/layout.js', args: [], browser: true },
  { n: 'dashboard', s: 187, d: 'ueberlappende Karten und Zonen-Ueberlauf', f: 'check/dashboard.js', args: [], browser: true },
  { n: 'symbole',   s: 31,  d: 'Flaggen ein Stueck, Glanz begrenzt, jede Karte ein Symbol', f: 'check/symbole.js', args: [], browser: true },
  { n: 'uebergang', s: 39,  d: 'Wisch beim Seitenwechsel, Panel, History-Karte fest', f: 'check/uebergang.js', args: [], browser: true },
  { n: 'logo',      s: 38,  d: 'FX-Logo: Ladebildschirm, leere Kartenflaeche, Intro entfernt', f: 'check/logo.js', args: [], browser: true },
  { n: 'korb',      s: 25,  d: 'Waehrungen als Korb gegen die 7 anderen: Invariante, Node-Nachbau, Price-Karte, Performance', f: 'check/korb.js', args: [], browser: true },
  { n: 'infoi',     s: 29,  d: 'Info-i: 0,6 x Titelschrift, blau, rechts oben auf Titelhoehe, ueberall', f: 'check/infoi.js', args: [], browser: true },
  { n: 'chartpunkte', s: 25, d: 'Punkte/Labels auf SVG-Charts: Bezugsbox = SVG, Punkte auf dem Knick', f: 'check/chartpunkte.js', args: [], browser: true },
  { n: 'klickscroll', s: 60, d: 'Karten-Listen scrollen erst nach einem Klick (Rad ohne Klick = Seite), an der Form erkannt', f: 'check/klickscroll.js', args: [], browser: true },
  { n: 'logoplatz', s: 40, d: 'Logo nie ueber dem Inhalt seiner Karte, auch mit PC-Zoom (1920/2560 px)', f: 'check/logoplatz.js', args: [], browser: true },
  { n: 'selectschnitt', s: 60, d: 'Auswahllisten: Platz >= 1,2 x Schrift, kein abgeschnittener Buchstabe (1920/1194/390 px)', f: 'check/selectschnitt.js', args: [], browser: true },
  { n: 'datavoll', s: 40, d: 'Data-Vollbild: ganze Flaeche, kein Scrollen (6/8 Panels), Kopf einzeilig, ✕ im Bild, Fenster deckt ganz ab, Esc', f: 'check/datavoll.js', args: [], browser: true },
  { n: 'awaitzone', s: 25, d: 'Awaiting-Marke zeitzonenfest: derselbe Release ueber Mitternacht ohne Marke, echter fehlender mit', f: 'check/awaitzone.js', args: [], browser: true },
  { n: 'chartzahlen', s: 40, d: 'Indikator-Charts aller Assets: nur Zahlen, kein NaN (1Y + Max)', f: 'check/chartzahlen.js', args: [], browser: true },
  { n: 'backpille', s: 20, d: 'Zurueck-Pille nur auf der Zielseite des Go-to, jeder andere Seitenwechsel raeumt sie ab', f: 'check/backpille.js', args: [], browser: true },
  { n: 'retailwahl', s: 29, d: 'Go to Retail: Paar-Auswahl (Waehrungen, bei USD + Non-FX getrennt)', f: 'check/retailwahl.js', args: [], browser: true },
  { n: 'meldungen', s: 20, d: 'Meldungen: Datenueberraschung > 1,5 Sigma (Richtung, Historie >= 8), Feed-Grenzen, Notifications-Fenster + Zaehler', f: 'check/meldungen.js', args: [], browser: true },
  { n: 'earnings', s: 15, d: 'Last results je Aktie: 24 Eintraege mit datierten Quellen, nicht hinter der SEC, Anzeige in der Earnings-Karte', f: 'check/earnings.js', args: [], browser: true },
  { n: 'kartenvorschlag', s: 12, d: 'Pinned note -> Karten-Vorschlag aus Stichworten (Knopf Move to <Karte>, Fenster vorausgewaehlt)', f: 'check/kartenvorschlag.js', args: [], browser: true },
  { n: 'kilage', s: 15, d: 'KI-Lage: What stands out (Dashboard) + Economy (Notes), keine Ziffern in KI-Texten, Live-Scores, nicht aelter als 4 Tage', f: 'check/kilage.js', args: [], browser: true },
  { n: 'feedback', s: 15, d: 'Reports > Feedback: feedback.json (Stichpunkte <= 160 Zeichen, nicht aelter als 8 Tage), Segment, Karten = offene Punkte, Ziel-Knoepfe', f: 'check/feedback.js', args: [], browser: true },
  { n: 'fensterquer', s: 12, d: 'Kein Fenster wandert seitlich (overflow-x hidden, kein Ueberstand), Bericht-Blatt fuellt den Leser (1180/1440/390)', f: 'check/fensterquer.js', args: [], browser: true },
  { n: 'zbvorschlaege', s: 25, d: 'Central-bank-Vorschlaege: jede Berichts-Vorschlag in zb_vorschlaege.json, jede Bank, Uebernehmen im Fenster', f: 'check/zbvorschlaege.js', args: [], browser: true },
  { n: 'stapel',    s: 27,  d: 'Asset-Stapel: Panelbreite haengt nicht an den Scores', f: 'check/stapel.js', args: [], browser: true },
  { n: 'archiv',    s: 28,  d: 'Lange Kurshistorie erst bei Bedarf, Lade-Logo, Scores unberuehrt', f: 'check/archiv.js', args: [], browser: true },
  { n: 'cotpreis',  s: 36,  d: 'COT vs Price auf den Balken (Kurs gegen USD nachgerechnet), jedes Asset mit Kurs-Chart', f: 'check/cotpreis.js', args: [], browser: true },
  { n: 'calpast',   s: 28,  d: 'Past Releases: Agenda je Asset in Kalender-Karte und -Fenster, eine Quelle je Tag, kein Zeitfilter - Wochen ab Montag bis 4', f: 'check/calpast.js', args: [], browser: true },
  { n: 'seasvsprice', s: 29, d: 'Seasonality-Kachel: laufendes Jahr fest als Linie auf der Balkenskala, kein Schalter', f: 'check/seasvsprice.js', args: [], browser: true },
  { n: 'chartsync', s: 26,  d: 'Offene Indikator-Charts teilen den Cursor ueber das Datum (Stand am Tag), Compare klein in der Legendenzeile', f: 'check/chartsync.js', args: [], browser: true },
  { n: 'yachse',    s: 48,  d: 'Y-Beschriftung an jedem Daten-Chart, Data: gleicher Indikator = gleiche Skala', f: 'check/yachse.js', args: [], browser: true },
  { n: 'hierarchie', s: 38, d: 'Schrifthierarchie: Seitentitel 24/800 > Kartentitel 17/700 > Text, jede Karte mit ⓘ, alle Seiten', f: 'check/hierarchie.js', args: [], browser: true },
  { n: 'einheit',   s: 42,  d: 'Filter/Zeitfilter/ⓘ/Candles|Line an festen Stellen auf allen Seiten', f: 'check/einheit.js', args: [], browser: true },
  { n: 'datalayout', s: 27, d: 'Data: bis 8 Panels, Charts fuellen den Bildschirm, kompakter Kopf', f: 'check/datalayout.js', args: [], browser: true },
  { n: 'kopfleiste', s: 27, d: 'Asset-Kopf: Knoepfe gross, mittig, rechtsbuendig, Zahnrad = Schrifthoehe', f: 'check/kopfleiste.js', args: [], browser: true },
  { n: 'zellen',    s: 44,  d: 'Werte-Zellen der Indikator-Tabellen: kein Ueberlauf, kein Satz, kein Deutsch', f: 'check/zellen.js', args: [], browser: true },
  { n: 'zeilenfarbe', s: 40, d: 'Actual-Farbe jeder Indikator-Zeile = Score-Bias (43 Assets), jedes verknuepfte Nicht-FX-Asset mit Ableitungsregel', f: 'check/zeilenfarbe.js', args: [], browser: true },
  { n: 'segmente', s: 30, d: 'Segment-Bloecke: jede Einzelauswahl-Gruppe als Pille (.zp), aktiv Navy, Huelle = Knopf + 6, 390 px', f: 'check/segmente.js', args: [], browser: true },
  { n: 'seitenkopf', s: 40, d: 'Seitenkopf: randloses Band mit Symbol, Wasserzeichen, Akzentlinie auf jeder Seite + Asset-Kopf, 1366/390 px', f: 'check/seitenkopf.js', args: [], browser: true },
  { n: 'zeitfilter', s: 28, d: 'Zeitfilter: gross 3M..10Y/Max, Mini 6M/1Y/6Y/Max, nur mit Daten, rechtsbuendig; scrollbare Listen (News) ohne Zeitfilter', f: 'check/zeitfilter.js', args: [], browser: true },
  { n: 'trend',     s: 22,  d: 'Trend 1D/4H: EMA20 +-0,25 ATR, 1D in Node nachgerechnet, Schalter, Overlay', f: 'check/trend.js', args: [], browser: true },
  { n: 'fliesstext', s: 47, d: 'Kein Fliesstext: alle Tabs, Asset-Seite, jedes ⓘ-Fenster und Help nur Punkte/Fakten', f: 'check/fliesstext.js', args: [], browser: true },
  { n: 'pcbewegung', s: 3,  d: 'PC/Windows: Animationen haengen an den App-Schaltern, nicht an prefers-reduced-motion', f: 'check/pcbewegung.js', args: [], browser: true },
  { n: 'positionen', s: 25, d: 'COT als Linie mit Score-Zonen, Retail/COT-Liste als Abweichung von 50 % - gleiche Zahlen, Balken px-genau', f: 'check/positionen.js', args: [], browser: true },
  { n: 'scrollfuell', s: 30, d: 'Mausrad ueber Karten scrollt die Seite, History fuellt ihre Reihe, ⓘ in der Quellenzeile, Dashboard-Karten direkt aneinander', f: 'check/scrollfuell.js', args: [], browser: true },
  { n: 'tabellenfest', s: 30, d: 'Innere Scrollbereiche federn nicht ueber ihre Raender (overscroll none)', f: 'check/tabellenfest.js', args: [], browser: true },
  { n: 'scorenachrechnung', s: 59, d: 'Score unabhaengig nachgerechnet (Indikator bis Paar, Staerke), jede angezeigte Score-Zahl, Datumsgrenze', f: 'check/scorenachrechnung.js', args: [], browser: true },
  { n: 'regeln',    s: 24,  d: 'COT, Rendite-Trends, 2Y-Zinsdifferenz, Carry, Rohstoffe, Score-Fenster, Momentum weg', f: 'check/regeln.js', args: [], browser: true },
  { n: 'niveau',    s: 20,  d: 'Niveau-Block seit Modell 28 entfernt: keine Zeile an keinem Asset, alter Stand wird aufgeraeumt', f: 'check/niveau.js', args: [], browser: true },
  { n: 'modell28',  s: 20,  d: 'Modell 28: Zinskurve 10Y-2Y unabhaengig nachgerechnet, 10Y nur Anzeige bei Waehrungen, Divisor, Deckel', f: 'check/modell28.js', args: [], browser: true },
  { n: 'grosschart', s: 30, d: 'Grosser Preischart: Open chart in der Karte, keine Marker dort; Fenster zoomen/verschieben/Achse strecken, Marker setzen/verschieben, Pfeiltasten', f: 'check/grosschart.js', args: [], browser: true },
  { n: 'charts', s: 30, d: 'Insights Charts: Tab im Stapel (Migration), alle Paare + Assets, Paar mit Markern beider Waehrungen, Waehrungswahl, eigene Instanz, 390 px', f: 'check/charts.js', args: [], browser: true },
  { n: 'notizordner', s: 40, d: 'Notes-Fenster der Asset-Seite: drei Karten + Zentralbank in voller Breite, Unterpunkte, Gold invers, Old im Papierkorb, Pinned -> Karte, Abgleich mit Loesch-Marker', f: 'check/notizordner.js', args: [], browser: true },
  { n: 'profil',    s: 30,  d: 'Country profile: nur bei Waehrungen, als Fenster ueber den 5. Knopf der Schnellzugriffszeile, drei Spalten, Rohstoff-Badges = Score, Knopfbeschriftungen passen, ohne country_data.json fehlerfrei', f: 'check/profil.js', args: [], browser: true },
  { n: 'makro',     s: 82,  d: 'MACRO-Zeile: ein Schalter Data, Data-Seite an Ort und Stelle (Vergleich, zurueck, Asset-Wechsel)', f: 'check/makro.js', args: [], browser: true },
  { n: 'trades',    s: 50,  d: 'Journal: kein Trade geht verloren - Abgleich laedt eigene hoch, alte App, zwei Tabs, Upload-Fehler sichtbar + Wiederholung, Grabstein', f: 'check/trades.js', args: [], browser: true },
  { n: 'altgeraet', s: 46,  d: 'Noch offene alte App loescht keine neuen Felder, bewusste Aenderungen kommen an, veraltete App laedt nicht hoch, Basis ueberlebt Neuladen', f: 'check/altgeraet.js', args: [], browser: true },
  { n: 'snaprunde', s: 12,  d: 'Eigener Stand laesst sich wieder einspielen (applySnap, adoptExternalState, loadState) - kein toter Aufruf auf Sync-/Undo-Wegen', f: 'check/snaprunde.js', args: [], browser: true },
  { n: 'sektoren',  s: 40,  d: 'Sectors der MACRO-Zeile: drei Karten, je Reihe eine Zeile = sektor_data.json, Haupt-Indikatoren = ind_data.json, Verlauf per Tipp, Score unveraendert', f: 'check/sektoren.js', args: [], browser: true },
  { n: 'rtitel', s: 40, d: 'Reihen-Ueberschriften der Asset-Seite (MACRO, POSITIONING): 8 px ueber / 6 px unter der Schrift bei jedem Rasterabstand (1180/1366/390, normal + Kompakt)', f: 'check/rtitel.js', args: [], browser: true },
  { n: 'leistemarker', s: 15, d: 'Leisten-Markierung: ein Kasten, deckungsgleich auf dem aktiven Eintrag, Animation startet vor dem Seitenaufbau (Dashboard/Calendar, CPU 4x)', f: 'check/leistemarker.js', args: [], browser: true },
  { n: 'notesplan', s: 40, d: 'Notes | Gameplan: Umschalter, Ranking aller Waehrungen, Recap-Spalten Forex/Commodities/Indices/Crypto, Gruppe ergaenzt die Auswahl, Loesch-Marker, Chart-Marker, Impact-Farben', f: 'check/notesplan.js', args: [], browser: true },
  { n: 'impactscore', s: 30, d: 'Impact = Score: High nur Score-Zeile/Zinssitzung je Asset, sonst Medium; jeder Indikator-Release im Kalender; Countdown auf rotem Tag', f: 'check/impactscore.js', args: [], browser: true },
  { n: 'naechstertermin', s: 25, d: 'Naechster Termin: exakt aus dem Indikator-Feed (next), keine Tilde, sobald TradingView den Termin fuehrt', f: 'check/naechstertermin.js', args: [], browser: true },
  { n: 'zeilenpaar', s: 60, d: 'Keine zwei halb leeren Bedienzeilen uebereinander (eine links, eine rechts) - alle Seiten, Assets, Kalenderfenster, 1180/390 px', f: 'check/zeilenpaar.js', args: [], browser: true },
  { n: 'symmetrie', s: 90, d: 'Nebeneinanderstehende Bedienelemente: gleiche Mitte, gleiche Hoehe ausser (i) - alle Seiten + Assets, 1180/390/360 px', f: 'check/symmetrie.js', args: [], browser: true },
  { n: 'unveraendert', s: 60, d: 'Geteilte chartHist-Reihen + historyFull eingefroren; Protokoll-Modus: 0 Schreibversuche ueber alle Seiten, Assets, Charts, Speichern/Abgleich/Undo/Feeds', f: 'check/unveraendert.js', args: [], browser: true },
  { n: 'hintergrund', s: 40, d: 'Hintergrund zum Ausprobieren: Umschalter in der Kopfzeile, hell + dunkel, Sync wie Dark mode, Rot/Navy: Text direkt auf dem Grund >= 4,5:1 auf allen Seiten + Asset', f: 'check/hintergrund.js', args: [], browser: true },
  { n: 'themen', s: 20, d: 'Notes: eigener Eintrag, Gameplan/Economy in Insights, Anlegen/Bearbeiten, Abgleich je Knoten mit Loesch-Markern, Papierkorb, Karte einzeilig ohne Zaehl-Leisten, Stichpunkt = bearbeiten', f: 'check/themen.js', args: [], browser: true },
  { n: 'marktmap', s: 20, d: 'Market map (880/881): Abgleich je Punkt mit Loesch-Markern, Platzhalter bleibt geloescht, iPad ganz im Bild, Tipp -> Karte, Bearbeiten/Papierkorb, Farben bull/bear/neutral, keine Rang-Zahlen, Events-Kasten = Baumhoehe + Logo, alte Themen uebernehmen, Pillen 12/12 px, Countdown, From calendar, Scroll bleibt', f: 'check/marktmap.js', args: [], browser: true },
  { n: 'tradechart', s: 20, d: 'Trade-Chart reicht bis zum letzten Kurs, Trade-Tag markiert (auch am Wochenende, auch weit zurueck)', f: 'check/tradechart.js', args: [], browser: true },
  { n: 'fensterstapel', s: 30, d: 'Ein geoeffnetes Fenster liegt immer ganz oben: jedes .ov ueber dem Vollbild-Chart und darunter, Doppeltipp-Weg, Zaehler begrenzt, mUnsaved ueber allem', f: 'check/fensterstapel.js', args: [], browser: true },
  { n: 'notizlayout', s: 60, d: 'Chart-Notizen Layout 4 (888/902: Baender oben/unten IM Chart, nicht in den Kerzen): nichts ueberlappt/ragt heraus, alle Notizen nummeriert, Raster gleich gross, Tipp oeffnet (3M/1Y x 1180/390 px)', f: 'check/notizlayout.js', args: [], browser: true },
  { n: 'chartmarker', s: 120, d: 'Analyse-Marker aus markers/<ASSET>.json: nicht gespeichert, Loeschen/Verschieben, keine Paar-Vergleiche, Kaesten frei von Kerzen/Kaesten/Strichen (1180 + 390 px), Tipp/Doppeltipp, EMA-Schalter', f: 'check/chartmarker.js', args: [], browser: true },
  { n: 'markerebenen', s: 30, d: 'Marker je Asset in markers/ (= tools/marker.mjs aus markers/quelle), Bauer bricht ab, Ebene Coarse/Medium/Detail gesynct + filtert, nichts beim Start, nur die Datei des geoeffneten Charts, Gruppe im Paar einmal', f: 'check/markerebenen.js', args: [], browser: true },
  { n: 'flashfinal', s: 25, d: 'Modell 47: Final ersetzt Flash derselben Periode (+ Reparatur alter Verlaeufe, Wochenreihen nie), Schrittgroesse ohne Forecast 0,4-1,8', f: 'check/flashfinal.js', args: [], browser: true },
  { n: 'startrechnung', s: 35, d: 'Start ohne doppelte Score-Arbeit: gleiche Reihen geteilt, Score-Kette <= 1163x je Asset, Werte geteilt = kalt = im Merker (feste Uhr), Awaiting-Vorfilter gleich', f: 'check/startrechnung.js', args: [], browser: true },
  { n: 'minutentakt', s: 30, d: 'Minutentakt baut Calendar/Dashboard/Matrix nur bei geaendertem Zeitstand neu (vorher 345-920 ms je Minute bei CPU 4x), Jetzt-Linie zieht die Uhrzeit nach', f: 'check/minutentakt.js', args: [], browser: true },
  { n: 'leerlauf',  s: 25,  d: 'Dashboard im Leerlauf: keine Schleife je Bild im Hauptthread (Kugel im ruhigen Takt), hoechstens 40 Stilberechnungen je 4 s', f: 'check/leerlauf.js', args: [], browser: true },
  { n: 'titelzeile', s: 30, d: 'Kartentitel jeder Reihe auf einer Linie (Asset-Seiten + Dashboard, 1366/1180/1024 px)', f: 'check/titelzeile.js', args: [], browser: true },
  { n: 'setupfilter', s: 30, d: 'Set-ups-Filter: Chip je Asset-Klasse, All zeigt jedes Asset, immer nur ein Gruppen-Chip an, Stocks = alle STOCK_IDS', f: 'check/setupfilter.js', args: [], browser: true },
  { n: 'eingabesync', s: 60, d: 'Kein Abgleich/Neuaufbau mitten in Eingabe oder Scrollen: Fokus und Zeichen bleiben, fremde Aenderung kommt danach, Scroll-Stand bleibt', f: 'check/eingabesync.js', args: [], browser: true },
  { n: 'undo', s: 90, d: 'Undo/Redo: Feld = 1 Schritt, Feed bleibt draussen, 20 Schritte, nach Neuladen, Trade mit Grabstein, ueber zwei Geraete', f: 'check/undo.js', args: [], browser: true },
  { n: 'tradegameplan', s: 40, d: 'Neuer Trade: Gameplan im Formular, Kopie am Trade, leerer Plan -> Pflicht-Fenster, Eingabe auch im Gameplan', f: 'check/tradegameplan.js', args: [], browser: true },
  { n: 'fensterrahmen', s: 30, d: 'Fenster zwischen Kopfzeile und Seitenleiste (Handy: unter der Kopfzeile), Pfeil-Tipp schliesst nur, Ungespeichertes fragt nach', f: 'check/fensterrahmen.js', args: [], browser: true },
  { n: 'danebenzu', s: 25, d: 'Klick daneben schliesst nur: jeder Daneben-Schliesser schluckt den Klick (statisch), Fenster + Auswahl zu ohne Seitenwechsel, naechster Tipp wirkt', f: 'check/danebenzu.js', args: [], browser: true },
  { n: 'raster', s: 25, d: 'Chart-Raster laeuft rechts vom Preis gleichmaessig weiter (Chart-Fenster, leere Zukunft), kein Prototyp-Umschalter', f: 'check/raster.js', args: [], browser: true },
  { n: 'leiste', s: 30, d: 'Bedienleiste abgegrenzt: jede Chart-Werkzeugleiste mit eigenem Grund + Trennlinie, Chart-Fenster-Kopf randlos, hell/Midnight/390 px', f: 'check/leiste.js', args: [], browser: true },
  { n: 'ueberlappung', s: 90, d: 'Nichts ueberlappt: Preisleisten (24 Trades), Gameplan-Linien im Chart, Rundgang ueber 8 Seiten (Text auf Text), 1194/390 px', f: 'check/ueberlappung.js', args: [], browser: true },
  { n: 'risiko', s: 40, d: 'Risk sentiment: Datei plausibel (8 Reihen), Wert + Einstufung gegen p5/p95 je Reihe, Extremzonen im Diagramm, Stale, Karte im frei gewordenen Platz unter Your insights, 390 px', f: 'check/risiko.js', args: [], browser: true },
  { n: 'checklisten', s: 30, d: 'Checklists: Leiste ohne Trash (Trash ueber Settings), Vorlage, Frage anlegen/verschieben/umhaengen, Papierkorb, Neuladen, Abgleich mit Loesch-Marker, 17 px, 390 px', f: 'check/checklisten.js', args: [], browser: true },
  { n: 'dataslots', s: 30, d: 'Data: Speicherplaetze - speichern, laden, fuer anderes Asset laden (Fehlendes genannt), Neuladen, Abgleich zweier Geraete, Papierkorb', f: 'check/dataslots.js', args: [], browser: true },
  { n: 'kartenbias', s: 20, d: 'Karten-Badge: Farbe folgt der eigenen Kartensumme, auch bei gespiegelten Makro-Karten (Non-FX same/inverse), COT ausgenommen', f: 'check/kartenbias.js', args: [], browser: true },
  { n: 'randstrich', s: 40, d: 'Kein Trennstrich am Rand: jeder 1-2-px-Strich hat auf seiner Seite einen Nachbarn (auch nach Umbruch), 15 Seiten + Asset-Seite, 1180/390 px', f: 'check/randstrich.js', args: [], browser: true },
  { n: 'chipraster', s: 20, d: 'Auswahlfenster: alle Knoepfe gleich breit, im Raster untereinander', f: 'check/chipraster.js', args: [], browser: true },
  { n: 'zoomhover', s: 30, d: 'PC-Seiten-Zoom: Hover-Linie, Trade-Chart und COT-Tooltip liegen an der Maus', f: 'check/zoomhover.js', args: [], browser: true },
  { n: 'datumfeld', s: 1, d: 'Datum-/Zeit-Felder ragen auf dem iPad nicht ueber ihre Spalte (globale Regel min-width:0/max-width:100%)', f: 'check/datumfeld.js', args: [], browser: false },
  { n: 'assetlisten', s: 1, d: 'Jedes Nicht-FX-Asset in jeder Kursliste (Live, 3J, 4h, Saison, Kerzen-Nachtrag), Krypto/Metalle/Retail in USD', f: 'check/assetlisten.js', args: [], browser: false },
  { n: 'wirtschaft', s: 90, d: 'Economy Map: zoombare Karte, alle Sektoren/Firmen in echter Groesse, nichts ueberlappt, Klick hebt Links + Quellen hervor, Filter, Thesen mit Grabstein/Papierkorb, Firmenfenster nur echte Zahlen', f: 'check/wirtschaft.js', args: [], browser: true },
  { n: 'gameplan', s: 60, d: 'Gameplan: Seite (jedes Asset, Watchlist oben), Bias faerbt, Leiste vor der Price-Karte, aufgeklappt ab Entry|Break, gespeichert, Preislinie, 14-Tage-Hinweis', f: 'check/gameplan.js', args: [], browser: true },
  { n: 'kerzenarchiv', s: 40, d: 'Alte Kerzen (>183 Tage) in price_ohlc.json, Laden nur fuer lange Charts, Rundreise bitgenau, Scores unveraendert', f: 'check/kerzenarchiv.js', args: [], browser: true },
  { n: 'stkmakro', s: 30, d: 'Aktien: Makro-Karten + Zentralbank nicht auf der Seite, Quicklink Macro -> Fenster ~2/3 mit allen Funktionen, FX unveraendert', f: 'check/stkmakro.js', args: [], browser: true },
  { n: 'markenicons', s: 12, d: 'Eigene Symbole fuer S&P 500, Nasdaq, DAX und 13 Aktien: alle verschieden, keins die alte Index-Karte, im Dashboard sichtbar, einfarbige Fassung', f: 'check/markenicons.js', args: [], browser: true },
  { n: 'dashfilter', s: 25, d: 'Dashboard: Kategorie-Filter in Bias scores + Performance (wirkt, gemerkt, synchronisiert), Bias-Spalten je 3 mit Show all', f: 'check/dashfilter.js', args: [], browser: true },
  { n: 'btcsentiment', s: 45, d: 'BTC Sentiment: Knopf nur BTC, 13 Charts mit vs BTC, Kopf = Datei, Backtest ohne Look-ahead (+ Gegenprobe), Fadenkreuz, 30D/Zoom, 390 px, Gewichte in snap()', f: 'check/btcsentiment.js', args: [], browser: true },
  { n: 'aktien',    s: 40,  d: 'Kategorie Stocks: 5 Aktien, Makro wie S&P 500 (USD), Company/Valuation/Growth & quality, Analysts/Earnings/Seasonality, kein COT/Retail', f: 'check/aktien.js', args: [], browser: true },
  { n: 'zeitspanne', s: 71, d: 'Schere: Auswahl nur nach Klick auf die Schere, Spanne gilt fuer alle Charts der Ansicht (Asset-Seite, Chart-Fenster), ein × fuer alle, Touch nur mit Schere', f: 'check/zeitspanne.js', args: [], browser: true },
  { n: 'kartentitel', s: 32, d: 'Kartentitel einheitlich 17 px, Info-i blau und kleiner, Notizen in Bias-Farbe', f: 'check/kartentitel.js', args: [], browser: true },
  { n: 'kalender',  s: 24,  d: 'Kalender-Karte: Heatmap, Zahlen gleich hoch, vergangene Tage blass mit voller Farbe, Releases aus der Historie; Next-Termine inkl. gleicher Veroeffentlichung', f: 'check/kalender.js', args: [], browser: true },
  { n: 'namen',     s: 217, d: 'Asset-/Paarnamen nie gekuerzt (auch mit breiter Schrift wie auf dem iPad), Set-ups-Chip bleibt in seiner Zelle', f: 'check/namen.js', args: [], browser: true },
  { n: 'scrollhalt', s: 103, d: 'Asset-Seite neu gezeichnet: Scrollstand bleibt (WebKit nachgestellt)', f: 'check/scrollhalt.js', args: [], browser: true },
  { n: 'rahmen',    s: 28,  d: 'dunkle Koepfe/Bedienelemente: jeder Text lesbar (helle Vorlage Terminal Pro)', f: 'check/rahmen.js', args: [], browser: true },
  { n: 'cards',     s: 150, d: 'Text/Elemente verlassen nie den Kartenrand (alle Tabs)', f: 'check/cards.js', args: [], browser: true },
  { n: 'nav',       s: 162, d: 'Sidebar-Klickregel, mit Maus UND mit Touch', f: 'check/nav.js', args: [], browser: true },
  { n: 'typo',      s: 35,  d: 'Schrifthierarchie in allen Fenstern', f: 'check/typo.js', args: [], browser: true },
  // Rechnet je Vorlage (Terminal Pro, Midnight Term) Kontrast und Bedeutung
  // nach. ⚠ Bedeutung ueber den FARBTON, nicht ueber Helligkeit - Blau und
  // Rot koennen gleich hell und trotzdem eindeutig sein.
  { n: 'theme',     s: 2,   d: 'Design-Vorlagen Terminal Pro + Midnight Term: Kontrast, Bedeutungsfarben, Tokens', f: 'check/theme.js', args: [], browser: true },
  { n: 'kerzen',    s: 28,  d: 'Kerzen: ein Tag, kein Wochenende, eigene Farben, keine erfundenen Dochte', f: 'check/kerzen.js', args: [], browser: true },
  { n: 'seasretail', s: 28, d: 'Saisonalitaet/Retail: Schwellen, Deckel, Monats-Markierung', f: 'check/seasretail.js', args: [], browser: true },
  { n: 'feedgroesse', s: 1, d: 'Live-Feeds: Groessendeckel, keine Einrueckung, eine Frist', f: 'check/feedgroesse.js', args: [], browser: false },
  { n: 'kalendervorschau', s: 1, d: '3-Monats-Kalender: Workflow-Schritt gegen nachgebaute Quellen, FXStreet-Namen, keine TV-Low-Termine, ins TV-Fenster gerueckte Releases', f: 'check/kalendervorschau.js', args: [], browser: false },
  { n: 'saisonfeed', s: 1, d: 'Saisonalitaet im Workflow: Monat in Boersenzeit (Sommer-/Winterzeit je Bar), gescheiterter Abruf behaelt letzten Stand', f: 'check/saisonfeed.js', args: [], browser: false },
  { n: 'sitzungstag', s: 1, d: 'Kurse nach Handelssitzung statt UTC-Datum: tools/sitzung.cjs (FX 17:00 NY, Boersentage, Wochenende), 5 Workflow-Schritte, FX-Historie ohne doppelte Sitzungen', f: 'check/sitzungstag.js', args: [] },
  { n: 'tvfenster', s: 2,  d: 'TradingView-Kalender: Fenster mit Folgeseiten ueber das 2000-Event-Limit, gekappte Fenster loeschen keine Historie', f: 'check/tvfenster.js', args: [], browser: false },
  { n: 'feedregeln', s: 1,  d: 'Indikator-Feed: eigener Release je Reihe (kein Tag mit zwei Titeln), revidierter Vorwert, keine umdatierten/fremden Historienpunkte, TE-Datum', f: 'check/feedregeln.js', args: [], browser: false },
  { n: 'mpcoel',     s: 1,  d: 'Oil Inventories (OIL, halb, eigener Bias) + MPC Vote Split (GBP, Hike-Cut-Hold, Netto-Stimmen): echter Workflow- und App-Code an cal_hist', f: 'check/mpcoel.js', args: [], browser: false },
  { n: 'geldmenge',  s: 1,  d: 'Money Supply x8: Regeln EUR M3/GBP M4/USD-Jahresrate (nachgerechnet an cal_hist), Zentralbank-Schritt JPY/CHF/AUD/CAD/NZD, App-Zeile, Pfeil am Release', f: 'check/geldmenge.js', args: [], browser: false },
  // csskomm + inlinest: beide 2026-09-19 aus einem Fehler derselben Sitzung
  // (ein CSS-Kommentar verschluckte Regeln, ein Inline-style hebelte eine
  // Zustandsregel aus). Statisch, deshalb im schnellen Teil.
  // nuranzeige: Nutzer-Regel 2026-12-15 - Normalansicht der Makro-Karten nur mit Zeilen, die im Score zaehlen.
  { n: 'nuranzeige', s: 1,  d: 'Makro-Karten: keine neue Nur-Anzeige-Zeile (SCORE_ZERO/M28_NUR_ANZEIGE nur die offenen von 2026-12-15)', f: 'check/nuranzeige.js', args: [], browser: false },
  // scorekalender: Nutzer-Regel 2026-12-15 - jede Score-Zeile im Kalender (Feed-Titel = App-Muster, eigene Zeilen, Archiv).
  { n: 'scorekalender', s: 1,  d: 'Score-Zeilen im Kalender: Feed-Titel trifft App-Muster, eigene Kalenderzeilen, Release-Tage in cal_hist', f: 'check/scorekalender.js', args: [], browser: false },
  // 926 (Nutzer 2026-12-17): Fenster blenden ein, Start-Fenster New releases, Neuladen nach 5 min im Hintergrund.
  { n: 'fensteranim', s: 20, d: 'Jedes Fenster (Dialog, Auswahl-Fenster) blendet beim Erscheinen ein, Klick darin startet es nicht neu', f: 'check/fensteranim.js', args: [], browser: true },
  { n: 'startkalender', s: 30, d: 'Start-Fenster New releases: nur bei neuem Release seit der Marke, Kalenderleiste mit Forex Factory sichtbar, Marke synchron', f: 'check/startkalender.js', args: [], browser: true },
  { n: 'berichte', s: 25, d: 'Reports: jede Zeile belegt (Quelle mit URL oder ohneQuelle), bericht.mjs bricht ohne Quelle ab, laedt erst beim Oeffnen, Tab hinter Calendar, Wortmarke, 390 px', f: 'check/berichte.js', args: [], browser: true },
  { n: 'neuladen', s: 20, d: 'Nach > 5 min im Hintergrund laedt die App neu, nicht nach 2 min und nicht bei offener Eingabe', f: 'check/neuladen.js', args: [], browser: true },
  { n: 'csskomm',   s: 1,   d: 'Kein CSS-Kommentar verschluckt Regeln', f: 'check/csskommentar.js', args: [], browser: false },
  { n: 'inlinest',  s: 1,   d: 'Kein Inline-style, der eine Zustandsregel aushebelt', f: 'check/inlinestyle.js', args: [], browser: false },
  { n: 'kartenlook', s: 34, d: 'Kartenoptik und Kopfleiste der Asset-Seite', f: 'check/kartenlook.js', args: [], browser: true },
  { n: 'regime',    s: 29,  d: 'Regime Radar: Zahlen gegen die Rohdaten, Nenner, Kernbedingung', f: 'check/regime.js', args: [], browser: true },
  { n: 'historie',  s: 70,  d: 'Historie: Score-Linie, Alterung nachgerechnet, jeder Tag einzeln', f: 'check/historie.js', args: [], browser: true },
  { n: 'versionssicht', s: 20, d: 'Kopfzeile: Versionsnummer ab 1000px voll sichtbar, Suchfeld gibt nach', f: 'check/versionssicht.js', args: [], browser: true },
  // 2026-09-26: jede Score-Aenderung mit exakter Ursache (Nutzer: "alles was
  // den Score aendert aufgezeichnet ... kein Wert soll leer bleiben").
  { n: 'journal',   s: 85,  d: 'Score-Journal: jede Bewegung mit Ursache, Teile = Veraenderung, kein leerer Wert', f: 'check/journal.js', args: [], browser: true },
  { n: 'zurueck',   s: 88,  d: 'Nichts springt zurueck: Abgleich waehrend der Eingabe, jede Nutzer-Aenderung markiert, Push waehrend der Eingabe', f: 'check/zurueck.js', args: [], browser: true },
  // 2026-10-28: "wenn ich eine Notiz in der Bank Karte loesche kommt sie direkt wieder zurueck".
  // 2026-10-31: "lass ihn fest stehen ... 2 Spalten" und Preisvergleich in Data.
  { n: 'filterfest', s: 150, d: 'Filter stehen beim Auswaehlen fest (Auswahllisten + Chip-Popups, 1180/390 px), Gruppen in 2 Spalten', f: 'check/filterfest.js', args: [], browser: true },
  { n: 'ratelink', s: 25, d: 'Asset-Seite: Rate Probabilities oeffnet den Link der Bank (CHF Hinweis), Central-bank-Go-to fuehrt in die Kategorie', f: 'check/ratelink.js', args: [], browser: true },
  { n: 'hoverpunkte', s: 25, d: 'Hover bei mehreren Linien: Punkt auf jeder Linie, Karte nach Lage, Linie bis oben; Ein-Linien-Charts unveraendert', f: 'check/hoverpunkte.js', args: [], browser: true },
  { n: 'federn', s: 15, d: 'Seiten federn nativ (iOS-Gummiband), eigenes Federn aus', f: 'check/federn.js', args: [], browser: true },
  { n: 'kugelland', s: 20, d: 'Weltkugel: Land stimmt bei jedem Winkel (720 Winkel ohne Sprung > 3 %, 24 Winkel gegen Rueckprojektion) - kein Keil/Vollkreis am Rand; Raster dreht mit dem Land', f: 'check/kugelland.js', args: [], browser: true },
  { n: 'surprise', s: 20, d: 'Strength Matrix: Surprise-Spalte hat Werte (Feed-Historie, nicht der 2-Tage-Kalender), Zelle = net/n', f: 'check/surprise.js', args: [], browser: true },
  { n: 'breit', s: 60, d: 'Grosse Bildschirme (1600/1920/2560 px): jede Seite fuellt die Breite - keine leeren Rasterspalten, Karten bis an den rechten Rand', f: 'check/breit.js', args: [], browser: true },
  { n: 'webkitkugel', s: 90, d: 'Weltkugel in WebKit (Safari-Engine, dpr 2): Worker mit eigenem Takt, allein >= 58/s p95 <= 20 ms, im Dashboard >= 54/s; ohne WebKit uebersprungen', f: 'check/webkitkugel.js', args: [], browser: true },
  { n: 'datamenu', s: 25, d: 'Data-Kontrollmenue (Option C): Reiter, Display-Knopf mit Zusammenfassung, Menue unter dem Knopf, wirkt sofort', f: 'check/datamenu.js', args: [], browser: true },
  { n: 'preiskarte', s: 40, d: 'Price-Karte: volle Breite + Pinned/History/Calendar, Release-Pfeile, Spalte Next up/Tag, Markers aus, eigene Pfeile (Notiz pm), Vergleich bis 2 Kurse als Linien, Handy', f: 'check/preiskarte.js', args: [], browser: true },
  // 2026-11-02 (CI 675, Nutzer-Wahl Option A): Quelle/Zeit unter den Titel in schmalen Listen.
  { n: 'schlagzeilen', s: 36, d: 'Schlagzeilen: jeder Titel mindestens halbe Zeile (Dashboard, News, Asset-Seite, 360-1366 px), Meta-Zeile in der Zeile, schmal = unter dem Titel', f: 'check/schlagzeilen.js', args: [], browser: true },
  { n: 'kontrollmenue', s: 30, d: 'Kontrollmenue (Option C) auf Trends, COT, Sentiment: Reiter, Display-Menue statt Show-Leiste, keine Pillen', f: 'check/kontrollmenue.js', args: [], browser: true },
  { n: 'preisvergleich', s: 30, d: 'Data Prices + Compare all + Context-Charts: alles waehlbar und waechst mit, Tief unten/Hoch oben, Achsenbruch mit echten Preisen, Kerzenfarben, Side by side, Fenster im Bild', f: 'check/preisvergleich.js', args: [], browser: true },
  { n: 'geloescht', s: 75,  d: 'Geloeschtes bleibt geloescht: zwei Geraete, zwei Tabs, Undo, Wiederherstellen; Vereinigung nur mit Loesch-Markern', f: 'check/geloescht.js', args: [], browser: true },
  { n: 'speichervoll', s: 40, d: 'Voller Speicher (iPad 5 MB): Abgleich-Basis bleibt, Neuladen mit offener Eingabe ueberschreibt nichts', f: 'check/speichervoll.js', args: [], browser: true },
  { n: 'speicherplatz', s: 40, d: 'iPad mit Sync: Abgleich-Basis nur als Unterschied zum Stand (kein 1-MB-Doppel), offene Eingaben ueberleben Neuladen exakt', f: 'check/speicherplatz.js', args: [], browser: true },
  { n: 'gphistory', s: 20, d: 'Gameplan-History: ablegen, Fenster, Loeschen -> Trash, Vereinigung mit Grabstein, Wiederherstellen, Neuladen', f: 'check/gphistory.js', args: [], browser: true },
  { n: 'gpzeit', s: 30, d: 'Gameplan-Zeitleiste: Notiz in 5 Varianten + Gameplan, Telegram zur Event-Zeit, Ueberschreiben -> History, Loeschen mit Grabstein, Ablegen leert Felder, 5 Telegram-Schalter', f: 'check/gpzeit.js', args: [], browser: true },
  { n: 'papierkorb', s: 25, d: 'Papierkorb fuer alles Geloeschte: 12 Arten ueber die echten Loeschwege, Restore, Trash-Seite', f: 'check/papierkorb.js', args: [], browser: true },
  { n: 'notiztitel', s: 30, d: 'Notiz-Ueberschrift nie abgeschnitten (Pinned, Bank, Watchlist, History, Trash) + Entpinnen per Knopf/Haken -> History, auch nach Neuladen', f: 'check/notiztitel.js', args: [], browser: true },
  { n: 'kartenauf', s: 40, d: 'History- und Kalender-Karte: kein inneres Scrollen, Tipp irgendwo oeffnet das Fenster, Knoepfe wirken allein', f: 'check/kartenauf.js', args: [], browser: true },
  { n: 'kugeltipp', s: 20, d: 'Weltkugel: Finger dreht erst nach einem Tipp, sonst scrollt die Seite; Maus unveraendert', f: 'check/kugeltipp.js', args: [], browser: true },
  { n: 'silberregeln', s: 25, d: 'Silber: Karten invers zu USD, ISM invers, China-Block unten gestrichelt, Regel je Indikator im Zahnrad', f: 'check/silberregeln.js', args: [], browser: true },
  { n: 'globalyields', s: 20, d: 'Global Yields: Durchschnitt aller 10Y-Renditen gegen EMA 90, bei allen Nicht-FX ausser Yields, unabhaengig nachgerechnet', f: 'check/globalyields.js', args: [], browser: true },
  { n: 'chartreihen', s: 20, d: 'Berechnete Zeilen (Kurve, Realzins, Global Yields, Gas vs 5Y) mit Historie; keine COT-Geisterzeilen', f: 'check/chartreihen.js', args: [], browser: true },
  { n: 'datakarte', s: 40, d: 'Data-Karte der Macro-Reihe: nichts abgeschnitten, kein eigenes Scrollen, Add ganz sichtbar, Panels wie seit 748', f: 'check/datakarte.js', args: [], browser: true },
  { n: 'hovertip', s: 60, d: 'Hover-Info: ganz sichtbar, oberste Ebene, direkt ueber dem Punkt (Data, Asset-Seite, COT)', f: 'check/hovertip.js', args: [], browser: true },
  { n: 'chinablock', s: 20, d: 'China-Block im Score: AUD 0,5+0,5, Kupfer 0,75+0,375+0,375, Beat bullish, nicht gespiegelt, Kalender-Muster', f: 'check/chinablock.js', args: [], browser: true },
  { n: 'profil', s: 30, d: 'Profil: Vor-/Nachname -> Initialen + Begruessung (sonst Trader), im Sync, langes Druecken = Dark/Light', f: 'check/profil.js', args: [], browser: true },
  { n: 'scoreregeln', s: 45, d: 'Score-Fenster: Score statt Next event auf jeder Asset-Seite, jede Zeile mit Regel und Beitrag <= Fensterwert, Zahnrad nur Nicht-FX, Verbinden ueber Filter', f: 'check/scoreregeln.js', args: [], browser: true },
  { n: 'realzins', s: 30, d: 'US-Realzins: Inflation-Karte nur Nicht-FX ohne Energie/Yields, steigt -0,5 / faellt +0,5 / flach 0, sichtbar', f: 'check/realzins.js', args: [], browser: true },
  { n: 'zusatzzeilen', s: 40, d: 'Eigene Zeilen Silber (ISM/IP), Oel (Rig Count), Erdgas (vs 5 Jahre), BTC (Sentiment-Gesamtwert): Richtung, Gewicht, nur beim Asset', f: 'check/zusatzzeilen.js', args: [], browser: true },
  { n: 'newsarchiv', s: 25, d: 'News: Start nur 30 h, Archiv bei Woche/News-Tab/Asset-Seite, Zahlen wie mit vollem Bestand', f: 'check/newsarchiv.js', args: [], browser: true },
  { n: 'startlast', s: 25, d: 'Gemessene Startlast: jede Start-Datei in FEEDS, nichts aus EINZELN, Summe unter GESAMT_KB', f: 'check/startlast.js', args: [], browser: true },
  { n: 'eingaben',  s: 172, d: 'Kein Fenster verliert Eingaben beim Schliessen, Nachfrage in Bias-Farben, Knopfleiste fest unten', f: 'check/eingaben.js', args: [], browser: true },
  { n: 'filterreset', s: 36, d: '✕ neben Asset-Dropdowns mit "alle"-Ansicht: nur bei Auswahl, direkt daneben, setzt zurueck', f: 'check/filterreset.js', args: [], browser: true },
  { n: 'designregeln', s: 461, d: 'Design-Audit: keine Emojis, eine Schrift, Diagramm-/Mindestschrift 11 px, 3 Hoehen, Trefferflaechen ohne Ueberdeckung, aktiv Navy, Rot nur bearish', f: 'check/designregeln.js', args: [], browser: true },
  // 2026-10-03: "es ruckelt ... Animationen nicht clean ... hakt" - zaehlt statt zu stoppen.
  { n: 'zentralbank', s: 60, d: 'Zentralbank-Karte: auf jedem Asset, Notizen speichern + Neuladen, Asset-Regel (inverse), Banner + Quittung, Archiv nach neuer Sitzung', f: 'check/zentralbank.js', args: [], browser: true },
  { n: 'performance', s: 116, d: 'Endlos-Animationen nur transform/opacity, max. 400 gleichzeitig, nichts haengt nach, Leerlauf ohne Vermessung, ein Aufbau je Asset-Wechsel', f: 'check/performance.js', args: [], browser: true },
  { n: 'backtester', s: 34, d: 'Backtester: Sitzungen, Releases, Kursreaktion gegen die Rohdaten', f: 'check/backtester.js', args: [], browser: true },
  { n: 'erklaerung', s: 40, d: 'Erklaerungen hinter dem ⓘ, zentriert, nicht in der Karte', f: 'check/erklaerung.js', args: [], browser: true },
];

// ── Pakete fuer --teil: laengste Einheit zuerst in das kuerzeste Paket ──
// Rein aus PRUEFUNGEN berechnet, also in jedem CI-Job gleich - jeder Job
// rechnet die Aufteilung selbst und nimmt sich sein Paket.
function pakete(n) {
  const kette = PRUEFUNGEN.filter(p => p.kette);
  const einheiten = [{ p: kette, s: kette.reduce((a, p) => a + p.s, 0) },
    ...PRUEFUNGEN.filter(p => p.browser && !p.kette).map(p => ({ p: [p], s: p.s }))];
  einheiten.sort((a, b) => b.s - a.s);
  const t = Array.from({ length: n }, () => ({ s: 0, p: [] }));
  einheiten.forEach(e => { const k = t.reduce((m, x) => (x.s < m.s ? x : m)); k.p.push(...e.p); k.s += e.s; });
  t.forEach(k => k.p.sort((a, b) => PRUEFUNGEN.indexOf(a) - PRUEFUNGEN.indexOf(b)));
  return t;
}

function auswahl() {
  if (nurArg) {
    const namen = nurArg.split(',').map(x => x.trim().replace(/^check\//, '').replace(/\.js$/, '')).filter(Boolean);
    const unbekannt = namen.filter(x => !PRUEFUNGEN.some(p => p.n === x || p.f === `check/${x}.js`));
    if (unbekannt.length) { console.error(`Unbekannt: ${unbekannt.join(', ')} (Namen siehe node check/all.js --liste)`); process.exit(2); }
    return PRUEFUNGEN.filter(p => namen.includes(p.n) || namen.some(x => p.f === `check/${x}.js`));
  }
  if (teilArg) {
    const m = /^(\d+)\/(\d+)$/.exec(teilArg);
    if (!m || +m[1] < 1 || +m[1] > +m[2]) { console.error('--teil erwartet i/n, z. B. 2/6'); process.exit(2); }
    return pakete(+m[2])[+m[1] - 1].p;
  }
  return PRUEFUNGEN.filter(p => !nurStatisch || !p.browser);
}

function serverErreichbar() {
  return new Promise(ok => {
    const anf = http.get(URL, r => { r.resume(); ok(true); });
    anf.on('error', () => ok(false));
    anf.setTimeout(2500, () => { anf.destroy(); ok(false); });
  });
}

(async () => {
  const liste = auswahl();
  if (nurListe) {
    const n = teilArg ? +teilArg.split('/')[1] : 0;
    if (n && !nurArg) pakete(n).forEach((k, i) => console.log(`Teil ${i + 1}/${n} ~${Math.round(k.s / 60)} min (${k.p.length}): ${k.p.map(p => p.n).join(', ')}`));
    else liste.forEach(p => console.log(`${p.n.padEnd(18)} ${String(p.s).padStart(4)} s  ${p.browser ? 'Browser' : 'statisch'}  ${p.d}`));
    return;
  }
  // Der Testserver wird BEWUSST nicht von hier gestartet: ein Kindprozess,
  // der den Lauf ueberdauert, verhaelt sich je nach Umgebung unterschiedlich.
  // Lokal einmal pro Sitzung starten, in der CI als eigener Schritt:
  //   python3 -m http.server 8935 --directory . &
  if (liste.some(p => p.browser) && !(await serverErreichbar())) {
    console.error(`Kein Testserver auf ${URL}.\n` +
      `  Starten mit:  python3 -m http.server ${PORT} --directory . &\n` +
      `  Oder nur die statischen Pruefungen fahren:  node check/all.js --static`);
    process.exit(1);
  }
  const fehlgeschlagen = [], zeiten = [];
  const T0 = Date.now();
  for (const p of liste) {
    const t0 = Date.now();
    const r = spawnSync('node', [p.f, ...p.args], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: Object.assign({}, process.env, { CHECK_URL: URL })
    });
    const s = Math.round((Date.now() - t0) / 100) / 10;
    zeiten.push([p.n, s]);
    const aus = (r.stdout || '') + (r.stderr || '');
    // Die Playwright-Skripte melden Befunde als JSON und beenden mit 0 -
    // deshalb zusaetzlich auf einen Befund-Zaehler groesser 0 pruefen.
    const zahl = (aus.match(/"(?:fehler|total)"\s*:\s*(\d+)/) || [])[1];
    const schlecht = r.status !== 0 || (zahl != null && Number(zahl) > 0);
    console.log(`${schlecht ? '✗' : '✓'} ${p.n.padEnd(10)} ${String(s + 's').padStart(6)}  ${p.d}`);
    if (schlecht) { fehlgeschlagen.push(p.n); console.log(aus.split('\n').slice(0, 40).map(l => '     ' + l).join('\n')); }
  }
  const ges = Math.round((Date.now() - T0) / 1000);
  if (liste.length > 3) console.log(`\n${liste.length} Pruefungen in ${Math.floor(ges / 60)} min ${ges % 60} s` +
    `${teilArg ? ` (Teil ${teilArg})` : ''}; laengste: ${zeiten.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, s]) => `${n} ${s}s`).join(', ')}`);
  if (fehlgeschlagen.length) {
    console.error(`\nNICHT BESTANDEN: ${fehlgeschlagen.join(', ')}`);
    process.exit(1);
  }
  console.log('Alle Waechter gruen.');
})();
