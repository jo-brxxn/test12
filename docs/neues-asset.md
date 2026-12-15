# Neues Asset hinzufuegen — Pflicht-Checkliste

**Nutzer-Regel 2026-11-16 (Dauerregel):** *„immer, wenn ich sage, du sollst etwas hinzufuegen, dass du immer automatisch gucken sollst fuer Seasonality-Daten und Retail und die ganzen anderen Sachen und das dann direkt automatisch anbindest. Und du sollst auch immer ein eigenes Symbol dafuer hinzufuegen. Wenn ich was vergessen habe, dann mach das selber. Also dass das dann in der Setups-Page ist … auch die Events dazu im Kalender.“*

**USD-Kurse (Nutzer-Regel 2026-11-17):** *„immer wenn du Preise fuer Assets hinzufuegst die usd Kurse benutzen also solusd und xauusd ueberpruef das ueberall“* — jede Kursquelle (live, Historie, Kerzen, Retail) in USD gegen das Asset (`COINBASE:SOLUSD`, `SOL-USD`, `XAUUSD`), nie USDT/EUR; Live und Historie dasselbe Instrument (Spot zu Spot, Future zu Future). Sonde `tools/usd-sonde.mjs`, Waechter `check/assetlisten.js`.

Ohne Rueckfrage, ohne dass der Nutzer es aufzaehlt. Erst **Quellen auf dem Runner messen** (Sonde wie `tools/rohstoff-sonde.mjs`), dann anbinden, was es gibt — was es nicht gibt, offen sagen (nie schaetzen, Regel 4).

| Bereich | Wo | Vorbild |
|---|---|---|
| Asset + Texte (genBull/genBear, Klasseninfo) | `js/main.js` DEF, Info-Block (`SILVER:{extra:…}`) | SILVER, OIL |
| Kategorie / Seitenleiste | `SB_CATS`, `ASSET_CLASS`, `NONFX_IDS` | |
| Score-Regeln | `MACRO_DERIVE_RULES` bzw. `ROH_VORLAGE` (Zahnrad-Regeln der Vorlage), `SENT_MAP`, asset-eigene Zeilen `ASSET_EIGENE_IND` + `ASSET_EIGEN_HALB` | OIL Oil Inventories |
| `SCORE_MODEL_VERSION` + `JR_MODELL_NOTIZ` | `js/score.js`, `js/journal.js` | |
| Symbol klein (farbig + einfarbig) | `js/constants.js` AI_SYMBOLS / `js/marken-icons.js`, `AI_GLYPHS` in main.js | |
| Kopfbild | `ASSET_MOTIVE` + `MOTIV_JE_ASSET` (wenn das Klassen-Motiv nicht passt) | |
| Kurse live / 3J / 4h-Trend / (10J) | Workflow: TradingView-Ticker + MAP + SRC, Yahoo-MAPS (3 Stellen) | |
| **Kerzen-Nachtrag** (Open/High/Low) | `backfill-ohlc.yml`: Yahoo-Liste + `IDS` (fehlte bei Copper/Natural Gas/SOL, `check/assetlisten.js`) | |
| Saisonalitaet | Workflow `PROXY` (Yahoo-Monatskurse) + Pflichtliste, `SEAS_ORDER` | |
| COT | Workflow `MARKETS` (Code + Name), `COT_SYMS`, `COT_NAME`, Matcher-Liste in main.js | |
| Retail | Myfxbook-Symbolliste (Sonde), `SENT_NONFX_PRICE_ID`, Workflow `NONFX` | |
| Put/Call | Workflow `PROXY` der Optionsketten (2 Stellen) | |
| Kalender / News | `js/event-matchers.js`, Workflow TV-ECONOMICS-RULES (+ `HIST_REGELN`), News-Aliasse, `js/calendar.js` Aliasse, `LOWER_IS_BETTER_RE` | |
| Set-ups / Watchlist / Trends | `PAIR_CODE_TO_ID` + 3× `codeToId`, `ALL_PAIRS`, `trendAssets()`, `TREND_COLORS` | |
| Eingabe-Aliasse | `js/trades.js` TJ_ALIAS (Quick capture entfernt 755) | |
| Feed-Groesse | `check/feedgroesse.js` (bewusst anheben, begruenden). **Vorher hochrechnen** (2026-11-16, nach Copper/Natural Gas lag `price_data.json` bei 896/900 KB): jede betroffene Datei auf ihr volles Fenster (`price_data.json`: 1100 Punkte je Asset, Kerzen nur 183 Tage) — nicht nur den heutigen Stand messen | |
| Waechter | betroffene `check/*` (z. B. mpcoel, scorenachrechnung) mitziehen | |


## Neuer Score-Indikator — überall eintragen (Nutzer-Regel 2026-12-15, VERSION-CHECK-918)
*„wenn du einen Indikator einbaust, der auch in den Score zählt, dann muss er auch in jedem Kalender zu finden sein … Dadurch bleibt dann auch nicht die Lücke leer mit dem Countdown … Er muss überall, auch in der Historie … beigefügt werden.“*
- **Kalender (alle):** Muster in `js/event-matchers.js` trifft den **Titel, aus dem der Feed den Wert nimmt** (Feed-`event`). Führt kein Kalender die Reihe: eigene Zeilen schreiben (`ff_calendar.json` nächster Termin + `cal_hist/<Jahr>.json` jeder Release, Vorbild `tools/handel.mjs` `kalender()`).
- **Countdown/Next:** echter Termin — eigener Kalendertermin, `next`/`nextEvent` im Feed oder der Termin des **belegten** Partner-Releases (gleiche Veröffentlichung, an den Release-Tagen der Historie gemessen). Nie raten; gibt die Quelle keinen Termin her → offen sagen (Beispiel CAD-BCPI).
- **Historie:** Feed-Historie mit **Release-Tagen** (`datumArt:'release'`), nicht Monatsende — sonst stehen Chart-Pfeile, Archiv und Release-Abgleich am falschen Tag.
- **Score-Fenster, Erklärtext, Anzeigename, `JR_MODELL_NOTIZ`** wie jede Score-Änderung (CLAUDE.md Regel 3).
- Wächter: `check/scorekalender.js` (A Feed-Titel ↔ Muster, B eigene Titel, C Release-Tage im Archiv).

## Erfahrungen Nikkei/Russell/Platin/Eisenerz (768)

- **Indizes brauchen `AI_INDEX_ACCENT`** (`js/constants.js`), nicht nur `AI_MARKEN`, sonst leeres Symbol. Geprüft von `check/assetlisten.js` C.
- **Lange Namen kosten Set-ups-Breite:** Die Namensspalte ist per `subgrid` gemeinsam. Ein Name, der breiter ist als „Natural Gas“ (98 px), macht jede Zeile zu breit, und die Schrift fällt unter 11 px. Vorher messen; „Russell 2000“ heißt deshalb „Russell“ (Nutzer-Wahl).
- **Begründete Lücken** stehen in `AUSNAHME` von `check/assetlisten.js`. Beispiel: Eisenerz ohne 4H, weil Yahoo TIO=F keine Stundenkurse hat.
