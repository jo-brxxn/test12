# Score-Modell: der vollständige Stand

Referenziert von `CLAUDE.md`. Diese Uebersicht ist die Referenz fuer den
Score - bei Widerspruch zu irgendeiner aelteren Herleitung in
`docs/CHANGELOG.md` gilt IMMER diese hier.

**⚠️ Bei JEDER Score-Formel-Änderung `SCORE_MODEL_VERSION` hochzählen** —
siehe eigenen Abschnitt weiter unten, sonst vergleicht die Stärke-Note zwei
verschiedene Rechnungen.

## ⚠️ Stand 2026-11-01 (SCORE_MODEL_VERSION 31): Money Supply bei allen acht Währungen

Nutzer: *„Ergänz noch überall den Indikator m3 money supply bei inflation“*; per Rückfrage **im Score** (gegen die Messung) und für die Währungen ohne TradingView-Reihe **Quellen der Zentralbanken**.

| Währung | Reihe (Anzeige) | Quelle | Wertung | Gemessen |
|---|---|---|---|---|
| EUR | M3 Money Supply y/y | TV (EZB) | Beat/Miss ±1 | Release-Tag +4,0 bp, t 0,93 (n 106) |
| GBP | M4 Money Supply **y/y** (seit 2026-12-12, Modell 52; vorher m/m) | **BoE IADB LPMVQJW** (`tools/geldmenge.mjs`) | ohne Prognose: vs Vormonat | m/m gemessen: −1,3 bp, t −0,19 (n 34) |
| USD | M2 Money Supply y/y | TV-Bestand → Jahresrate im Workflow (`usM2Jahresrate`) | Step ±0,5 | – (keine Prognose) |
| CHF | M3 Money Supply y/y | SNB-API `snbmonagg` (GM3, VV) | Step ±0,5 | – |
| JPY | M3 Money Stock y/y | BoJ stat-search `md02_m_1_en` | Step ±0,5 | – |
| AUD | M3 Money Supply y/y | RBA D1 `DGFAM312` | Step ±0,5 | – |
| CAD | M2++ Money Supply y/y | BoC Valet `M2PP_12MTH` (die BoC führt kein M3) | Step ±0,5 | – |
| NZD | M3 Money Supply m/m | Trading Economics (RBNZ sperrt den Runner, 403) | Step ±0,5 | – |

- ⚠ **Gegen die Aufnahme-Regel** („neue Zeile nur mit Test“): kein belegter Effekt; vom Nutzer trotz Hinweis gewählt. Zählt im Divisor.
- Höheres Wachstum = bullish (mehr Inflationsdruck → hawkish).
- Zentralbank-Reihen: Historie mit Monatsende des Bezugsmonats (`datumArt:'ref'`), Release = SNB/RBA-Veröffentlichungsdatum bzw. erster Lauf, der den Monat sah. Kein Kalendertermin (TV führt Geldmengen als Low) → NEXT „–“.
- Geprüft von `check/geldmenge.js`.

## ⚠️ Stand 2026-11-01 (SCORE_MODEL_VERSION 30): Oil Inventories, MPC Vote Split

Nutzer: *„füg bei Öl den Indikator oil inventories hinzu bei economy und bei gbp die stimmverteilung“*. Gemessen 2016–2026 (`cal_hist` + Kursarchiv, Schluss D−1 bis D):

| Zeile | Asset / Karte | Wertung | Gemessen | Entscheid |
|---|---|---|---|---|
| **Oil Inventories** = EIA Crude Oil Stocks Change (wöchentlich, Mi) | **nur OIL** / Economic Growth | Beat/Miss, **halbes Gewicht**, Abbau (unter Prognose) = bullish | n 519, Release-Tag **+32,7 bp** in Signalrichtung (t **2,29**), bis D+5 +42 bp (t 1,23) | aufgenommen (halb) |
| **MPC Vote Split** (Hike-Cut-Hold, FF-Folge) | GBP (+ GBYIELD gespiegelt) / Inflation, unter BoE Bank Rate | **0** (`SCORE_ZERO`) | 25 Überraschungen in 71 Sitzungen, GBPUSD Release-Tag −5,1 bp (t −0,35), D+5 +6,9 bp (t 0,24) | nur Anzeige |

- **Asset-eigene Zeile** (`ASSET_EIGENE_IND` in `js/main.js`): steht in der von USD gespiegelten Karte, wird aber NICHT gespiegelt — Bias rechnet `applyIndDataFeed` wie bei FX, `resetNonFxIndBias` lässt ihn stehen. Zählt im Divisor von OIL mit.
- **MPC-Wert** `"7-0-2"`: `parseNumLike` liest Hike minus Cut (Netto-Stimmen) — gilt auch für die FF-Kalenderzeile *MPC Official Bank Rate Votes*. Kalender-Muster nur für den Termin (`nurTermin`).
- Geprüft von `check/mpcoel.js`.

## ⚠️ Stand 2026-10-27 (SCORE_MODEL_VERSION 29): NZD-Treiber

Nutzer-Entscheid nach Messung (NZD-Korb gegen die sieben anderen, `cal_hist`
2016–2026, Release-Tag = Schluss D−1 bis D+1, Drift = D+1 bis D+6/D+21):

| Zeile | Karte | Wertung | Gemessen | Entscheid |
|---|---|---|---|---|
| **Business Confidence** (ANZ, monatlich) | Economic Growth | Step ±0,5 | Release-Tag +11,6 bp (t 2,2), 20 T +39 bp (t 2,5), n 104 | aufgenommen |
| **Consumer Confidence** = ANZ-Roy Morgan (monatlich) statt Westpac (quartalsweise) | Economic Growth | Step, Deckel ±0,5 wie bisher | ANZ-RM 5 T +15,3 bp (t 2,1), n 110; Westpac Release-Tag −9,6 bp (t −1,3), n 39 | ersetzt |
| **Core CPI** = Non-tradables CPI (Stats NZ) | Inflation | Step (keine Prognose) | – (vorher ohne Live-Quelle) | live |
| **GDT Price Index** (2-wöchentlich) | Economic Growth | Vorzeichen ±0,5 (seit Modell 50; vorher Step ±0,5) | Release-Tag +6 bp (t 1,7), keine Nachwirkung | **gegen die Messung** aufgenommen |
| **Terms of Trade** q/q | Economic Growth | Beat/Miss ±1 | t −0,9 | **gegen die Messung** aufgenommen |
| **Building Permits** m/m (Consents) | Economic Growth | Step ±0,5 | t 0,4 | **gegen die Messung** aufgenommen |
| **Inflation Expectations** (RBNZ Business, 2 J.) | Inflation | Step ±0,5 | t −1,9 (falsches Vorzeichen) | **gegen die Messung** aufgenommen |

- ⚠ Die vier unteren Zeilen verletzen die Aufnahme-Regel („neue Zeile nur mit
  Test“). Der Nutzer hat sie trotz Hinweis gewählt (*„Alle in den Score“*).
  Sie zählen im Divisor mit und verdünnen damit die belegten Zeilen.
- ~~GDT und die bestehende Zeile **Dairy (EMA20)** messen dasselbe Thema
  (Milchpreis) und zählen derzeit beide voll.~~ **Modell 49 (2026-12-06):** Dairy (EMA20) entfernt
  (Nutzer: *„entferne ihn und füge den Indikator GDT-Preisindex hinzu“*) — Milch zählt für NZD nur über GDT
  (höher als die Vorauktion = bullish).
- **Modell 50 (2026-12-06):** GDT zählt das **Vorzeichen** (Nutzer: *„dann macht die Regel … bei über 0 dann einfach bei nur halbem Scoregewicht“*): **> 0 % = bullish, < 0 % = bearish, 0 = neutral**, Grundgewicht **0,5** (× Alter/Marktwirkung wie jede Zeile). Vorher Schritt gegen den Vorwert: +1 % nach +3 % war bearish, obwohl die Preise stiegen. Code: `NULLLINIE_RE` (`js/calendar.js`), `applyTrendModel`, `indIsHalfWeight`; Wächter `check/regeln.js` (GDT), Gegenprobe `--gegenprobe-gdt`.
- Bei der Messung mitgefallen (nicht umgesetzt, nur Beleg): Reihen **ohne
  Prognose** bewegen den Korb über die **Veränderung** zum Vorwert (27 Reihen,
  8 Währungen: Release-Tag IC +0,048, t 2,2; 5 T t 2,1), **nicht über das
  Niveau** gegen 50/100 (Drift t −0,6 bis +0,9) oder gegen das eigene Mittel
  (≈ 0). Eine Rückkehr-zum-Mittel-Bereinigung verbessert nur den Release-Tag
  (IC +0,070), nicht die Nachwirkung. NZD Beat/Miss mit Prognose: +19,7 bp am
  Release-Tag (t 5,9).

## ⚠️ Stand 2026-10-25 (SCORE_MODEL_VERSION 28): Umbau nach Messung, nur die acht Waehrungen

Nutzer: *„setz bitte alle deine Vorschläge um“* (nach der Recherche „was bewegt
jede Währung wirklich“) + Einzelentscheidungen per Rückfrage. Gemessen an den
eigenen Daten 2016-10 bis 2026-10, Währung als **Korb gegen die sieben anderen**
(Skripte und Zahlen: `docs/CHANGELOG.md`, VERSION-CHECK-632). Gilt **nur für
USD/EUR/GBP/JPY/CHF/CAD/AUD/NZD** — Nicht-FX (Gold, Indizes, Renditen) rechnen
wie bisher (`m28Fx` in `js/score.js`).

| Teil | Vorher | Seit Modell 28 | Beleg |
|---|---|---|---|
| Niveau-Block (Inflation vs Target, Unemployment vs Normal, Wages vs Normal) | feste Punkte | **entfernt** (auch Nicht-FX), `NIV={}`, Zeilen in `NIV_ALT` | Nutzer-Entscheid |
| COT Netto + Woche | mit den Spekulanten | **gegen die Spekulanten** (= mit den Commercials) | Regel-Punkte >0 → 4 W −16 bp, <0 → +9 bp, t −2,1; Long-Anteil kreuzt 60 % → davor +197 bp, danach −28/−56 bp (4/13 W); 8 von 8 |
| 10Y Bond Yield | ±0,75 Trend | **nur Anzeige**; neu **Yield Curve (10Y-2Y)** ±0,5: Abstand 10Y−2Y, SMA5 vs SMA21, 3 bp Totzone, steiler = bearish | Nutzer-Regel; 2026: Versteilerung bei 8/8 negativ korreliert |
| 2Y-Trend + 2Y Yield Gap | je bis ±0,75 | **zusammen ≤ ±1,25** (Deckel, anteilig gekürzt) | beide = Zinserwartung |
| Beschäftigung + Arbeitslosenquote | je ±1 × Faktor | **zusammen ≤ ±1** | eine Veröffentlichung |
| Consumer Confidence | ±1 × Faktor (bis 1,8) | **≤ ±0,5** | Release-Tag-Effekt ≈ 0 (USD t 0,6, EUR −0,3, GBP −0,5) |
| PPI / Core PPI, Unemployment Claims | voll / Core-Paar | **× 0,5** | PPI nur USD t 1,9, sonst ≈ 0; Claims t 0,27 |
| PCE, ZEW, EUR GDP, EUR + GBP Retail Sales | gewertet | **nur Anzeige**, nicht im Divisor | PCE aus CPI/PPI vorhersagbar; die übrigen t −1,25 bis −1,83 |
| CAD Öl | Gewicht 1 | **0,5** | Öl-EMA20-Regel → CAD 5 T t +0,30, 20 T t −0,56 |

**Getestet und NICHT aufgenommen** (nur Anzeige im Country Profile):
JPY-Öl / USD-Öl (|t| < 0,7), China-PMI-Überraschung für AUD/NZD (t ≤ 1,16,
gemischt), BoE-Stimmenverhältnis für GBP (t −0,5 bis +0,25), Risiko als
Score-Zeile (Nutzer-Entscheid: nur Anzeige „Hafen ja/nein“; die klassische
Hafen-Regel hatte vorhersagend das falsche Vorzeichen, t −1,8).

**Bewusst unverändert (Nutzer-Entscheid):** Trend 1D/4H (gemessen ohne
Vorhersagewert: EMA20 → 20 T −0,9 bp, t −0,1 — Nutzer: *„Lass es erstmal im
Score“*), Saisonalität 15 Jahre (10 Jahre gemessen schlechter: Filter auf
Zufallsniveau; außerhalb der Stichprobe schwach positiv, t 0,35–1,25).

**Merksätze:**
- Nur-Anzeige-Zeilen (`M28_NUR_ANZEIGE`) zählen **nicht im Divisor**
  (`symTrackedCount`) — sonst doppelt bestraft.
- Deckel kürzen alle Mitglieder eines Blocks **im selben Verhältnis**
  (`indScoreParts` → `deckel`), das Score-Fenster nennt den Grund.
- Neue Zeile nur mit Test (Release-Tag-Effekt bzw. Vorhersage über 5–20
  Tage) — dieselbe Aufnahme-Regel wie beim Niveau-Block.
- Wächter: `check/modell28.js` (Kurve unabhängig aus `bond_data.json`,
  10Y, Divisor, Deckel), `check/scorenachrechnung.js` (jede Zahl unabhängig
  mit den Modell-28-Regeln), `check/regeln.js` (COT gedreht, CAD 0,5),
  `check/niveau.js` (Block weg).

## ⚠️ Es gibt nur EINEN Modus: `normalized` (seit 2026-09-24)

Nutzer: *„Entfern bitte den einfachen Modus"*. Der Modus `classic` (jeder
Beat/Miss ±1 unabhängig von der Größe; seit 2026-08-07 per Schalter, bis dahin
Standard) ist komplett entfernt: Schalter in den Einstellungen, Setter,
Import-/Cloud-Übernahme von `scoreMode`, `localStorage['fxpro_score_mode']`
(wird beim Start gelöscht) und der Wächterlauf `score-cl`. `scoreMode` bleibt
als Konstante `'normalized'` stehen, weil `SCORE_MODEL_TAG()` ihn schreibt —
die bisherige normalized-Historie bleibt damit gültig, **kein**
`SCORE_MODEL_VERSION`-Bump (die Rechnung selbst ist unverändert,
`check/scorediff.js` 0 Unterschiede). Alte `…:classic`-Einträge fallen wie
jede fremde Rechnung aus der Stärke-Note. `cloudPush` schreibt `scoreMode`
weiter (immer `'normalized'`), damit noch nicht aktualisierte Geräte
umschalten. Überall unten, wo „nur im Modus normalized" steht, gilt das jetzt
immer. Der Edge-Tab rekonstruiert weiterhin nur mit Basisgewichten (die
Normierungsfaktoren lassen sich für vergangene Tage nicht ehrlich nachbauen).

## ⚠️ Stand 2026-09-24 (SCORE_MODEL_VERSION 15): Regel-Teile mit festen Punkten

Nutzer-Paket, in einem Versionssprung umgesetzt. **Feste Punkte** stehen als
Zahl in `ind.pkt`, gesetzt vom jeweiligen Feed; `indScoreParts` zaehlt sie
genau so — VOR der Altersgrenze, ohne Normierungs-Faktor (Nutzer: *„bei COT
will ich, dass der Score nicht altert"*). Von Hand gesetzter Bias loescht
`pkt`, dann gilt wieder Bias × Gewicht.

| Teil | Regel | Wo | Feed |
|---|---|---|---|
| COT Netto | Long- bzw. Short-Anteil ≥ 60 % → ±0,75 | COT Data | `applyCotDataFeed` / `cotPunkte` |
| COT Woche | Änderung des Long-Anteils ≥ 3/5/7,5/10 Pkt → ±0,75/1,05/1,275/1,35; Summe mit Netto max ±1,5 (Woche wird gekürzt) | COT Data | dito |
| Retail | je Paar ≥ 65 % long → −0,5, ≤ 35 % → +0,5, doppelt bei ≥ 3 Pkt Wachstum in 5 Tagen; Währung = Mittel, max ±1 | COT Data | `retailBiasFor` |
| Rendite-Trend 2Y/10Y | SMA5 vs SMA21, 3 bp Totzone → je ±0,75, kein Faktor | Inflation | `BOND_PKT` |
| 2Y Yield Gap (20d) | eigene 2Y minus Ø der anderen 7; Änderung in 20 Handelstagen ≥ 10 bp → ±0,5, ≥ 25 bp → ±0,75 | Inflation | `applyZinsDiffFeed` |
| Rohstoffe (seit Modell 20, 2026-09-28) | AUD: Eisenerz 0,5 / Kohle 0,3 / Gold 0,2; CAD: Öl 0,5 (Exportanteile; NZD-Milch bis Modell 48, seit 49 nur GDT). Schluss des letzten geschlossenen Handelstags gegen **1D EMA20**, neutral innerhalb ±0,25 × ATR14 (Schluss-zu-Schluss); außerhalb ±0,5, ab 10 Handelstagen durchgehend auf derselben Seite ±0,75, ab 20 ±1; × Gewicht. Reihe: Eisenerz/Gold/Öl Yahoo-Tagesschlüsse, Kohle/Milch eigene Aufzeichnung (bis 20 Tage → 0, „building up“); Daten > 7 Tage → 0. Zeilen „… (EMA20)“, alte „(1M)“-Zeilen werden entfernt | Economic Growth | `rohstoffTrend`/`applyRohstoffFeed`, `commodity_data.json` |
| Trend 1D + 4H (seit v16, 2026-09-25; v17: 4H 0,5; v18: 4H EMA38) | Schluss der letzten GESCHLOSSENEN Kerze gegen EMA20 (1D) bzw. EMA38 (4H, `emaN` in der Datei); innerhalb ±0,25 × ATR14 → 0, sonst 1D ±0,75, 4H ±0,5; Summe max ±1,25. **Die acht Währungen seit v19 als Korb** (gleichgewichtet gegen die sieben anderen, `korbReihe`; ATR dort Schluss-zu-Schluss). 1D aus `price_data.json` (dieselben Kerzen wie der Chart, heutiger Tag offen), 4H aus `trend_data.json` (Yahoo 1h → 4h-Blöcke UTC 00/04/…, Block > 4 Tage alt → Zeile fehlt) | COT Data | `applyTrendFeed`, `trendWerte` |
| Carry (nur Paar-Score) | (2Y Basis − 2Y Kurs) ÷ Jahres-Schwankung des Paares: ≥ 0,2 → ±0,5, ≥ 0,4 → ±1; VIX +30 % in 20 Handelstagen → 0 | Set-ups | `carryDetails` |

Nicht-FX-Assets übernehmen Zinsdifferenz und Rohstoffe über die Karten-Regel
(same/inverse); ohne Regel liest `zinsdiffRichtung` die Richtung an den
eigenen Rendite-Zeilen ab. **Entfernt:** CB Tone, Next CB Move (Hand-
Einschätzungen, überall neutral), der Edge-Tab. **Nicht im Score:** Momentum
(eigene Karte, nur Anzeige), Zinswahrscheinlichkeiten (nur Link).
Geprüft von `check/regeln.js` (Zinsdifferenz und Rohstoffe unabhängig aus den
Rohdateien nachgerechnet) und `check/seasretail.js` (Retail-Tabelle).

## ⚠️ Niveau-Block (Modell 22–27) — SEIT MODELL 28 ENTFERNT

> Nutzer 2026-10-25: *„Entfern bitte komplett den indikator inflation vs
> target“* und *„inflation vs ziel komplett raus und arbeitslosigkeit vs
> normal und löhne vs normal auch raus“*. Der Abschnitt bleibt als Protokoll
> (Backtests, Aufnahme-Regel); keine dieser Zeilen zählt mehr.

### Historisch: „wie steht die Zahl gegen ihr Normal“

Nutzer: *„es ist aktuell viel actual vs forecast aber nicht ist die Inflation
über Target und wie weit usw gleiches gilt für alle anderen Zahlen“*. Bis
Modell 20 maß der Score fast nur **Überraschungen** (Actual vs Forecast) –
ein kurzer Horizont (Citi baute den CESI für kurzfristige FX-Signale, er
kehrt per Konstruktion zur Null zurück). Der Niveau-Block ergänzt den
mittleren Horizont, wie ihn Quant-Research für FX nutzt (Quellen und
Messwerte: `docs/CHANGELOG.md`, VERSION-CHECK-605–610). Seit Modell 27
drei Zeilen mit **festen Punkten** (`applyNiveauFeed`, Quelle `ind_data.json`):

| Zeile | Karte | Messung | Stufen |
|---|---|---|---|
| Inflation vs Target | Inflation | Ø Headline- und Core-Inflation y/y (USD: PCE, Fed-Ziel) minus offizielles Ziel (`INFL_ZIEL`; Spannen → Mitte: CHF 0–2 → 1, CAD 1–3 → 2, AUD 2–3 → 2,5, NZD 1–3 → 2) | 0,5/1/2 pp → ±0,5/0,75/1 |
| Unemployment vs Normal | Labour Market | 10-J-Median minus Ø der letzten 3 Monate, robuster z (Median-Abweichung × 1,4826) – niedriger = straff = bullish | 0,5/1/1,5σ → ±0,5/0,75/1 |
| Wages vs Normal | Labour Market | Lohnwachstum y/y (3 Monate) gegen 10-J-Median, robuster z | 0,75/1,5σ → ±0,5/0,75 |

- **Modell 27 (2026-10-20, Nutzer-Entscheid):** die Trend-Zeilen Inflation /
  Unemployment / Consumer Confidence Trend (3M) sind **raus aus dem Score**
  (Nutzer: *„das mit Trend … ist doch egal“*, auf Rückfrage *„auch aus dem
  Score nehmen“*; Hinweis gegeben: im Backtest hob confT den Block-IC
  0,052 → 0,070). Die Richtung bleibt sichtbar in den Makro-Charts
  (`docs/makro.md`), zählt aber nicht. Stehen in `NIV_ALT` → werden entfernt.
- **Währungen RELATIV:** Punkte aus dem eigenen Abstand minus dem Ø der
  anderen sieben (wie das Macrosynergy-FX-Scorecard, „relative to the base
  currency area“). Gemessen am 2026-10-16: Inflation über Ziel bei 6 von 8 –
  absolut wären fast alle Währungen bullish, ohne
  dass eine gegen die andere gewinnt.
- **Nicht-FX** (Gold, Indizes, Renditen) lesen das **absolute** Niveau ihrer
  Währung über die Karten-Regel (same/inverse; Inflation-Karte wie die
  Zinsdifferenz über `zinsdiffRichtung`).
- **Robust gegen 2020:** Median und Median-Abweichung statt Mittelwert/σ.
- **Keine Geisterzeilen:** Reihe fehlt, < 5 Jahre (Fenster 10 Jahre) oder
  älter als 2,5 eigene Zyklen → keine Zeile. Kein `research.date` (Zustand,
  keine Veröffentlichung); der Datenstand steht in `research.stand`.
- ACT zeigt den **absoluten** Abstand (z. B. „+1.2pp“ über Ziel), die Farbe
  folgt den Punkten; Score-Fenster/Journal nennen absolut, Peers und relativ.
- **Nur Zeilen mit Beleg (Modell 24):** `tools/niveau_backtest.py`
  (point-in-time, Monatsende 2018–2026, Korb-Rendite vs Ø der anderen
  sieben, Rang-IC/Trefferquote/Long-Short). Entfernt, weil IC negativ:
  **Real Rate vs Peers** (1M −0,045) und **Growth vs Trend** (1M −0,016,
  3M −0,032). Block ohne beide: IC +0,072/+0,017 (1M, beide Hälften
  positiv) statt +0,029/+0,036. `NIV_ALT` löscht die alten Zeilen.
- **Modell 25 – Archiv-Backtest** `tools/niveau_backtest_archiv.py`
  (Reihen aus `cal_hist/`, TradingView-Erstveröffentlichung ab 2016):
  - **Rate Path vs Peers** raus: 2Y-Auktionsrendite minus Leitzins
    (USD/EUR/CAD/JPY) sagt das **Gegenteil** voraus, IC je Monat
    **−0,154** (1M) / **−0,308** (3M, t −2,34). *Niveau der Erwartung ist
    eingepreist* – bewegt nur die Änderung = „2Y Yield Gap (20d)“.
  - **PMI vs 50** raus: IC ±0,03, Treffer < 50 % (nur ISM, procure.ch,
    BusinessNZ frei; S&P-Global-PMIs ohne Actual im Archiv).
  - **Wages vs Normal** bleibt: 7 von 8 Währungen, Pool-IC **+0,043**
    (1M) / **+0,069** (3M), Treffer 53,5/54,6 %.
- **Aufnahme-Regel (Stand Modell 26, für ALLE Zeilen gleich):**
  1. Pool-IC (alle Monate × Währungen) über 1M **und** 3M > 0;
  2. Block mit der Zeile: Ø-IC der vier Felder (1M/3M × 2018–22/2022–26)
     steigt, **kein Feld negativ**.
  - *Trefferquote nur Info* – bei gestuften Punkten zu verrauscht (sie hätte
    Unemployment vs Normal entfernt, obwohl der Block ohne sie schlechter
    wird: Ø 0,052 → 0,040).
  - ⚠ Regel *nach* dem ersten Lauf auf zwei Stufen umgestellt – offen
    dokumentiert in `docs/CHANGELOG.md` (VERSION-CHECK-610).
- **Economic Growth (Modell 26):** einzige Zeile = **Consumer Confidence
  Trend (3M)** (Pool-IC +0,089/+0,092; Block Ø 0,052 → **0,070**, 2022–26
  1M +0,017 → +0,076). Durchgefallen: Vertrauen-Niveau und Retail Sales
  (je ein negatives Block-Feld), GDP, PMI, Industrieproduktion, Retail-
  Momentum, Value.
  - *Grenze:* Indexpunkte über verschieden skalierte Indizes (CB ~100,
    GfK negativ) – so getestet, nicht nachträglich normiert.
- **Smart-Money-Methoden → Umsetzung** (Primärquellen: `docs/CHANGELOG.md`
  VERSION-CHECK-605 und Eintrag „Primärquellen + Value“ 2026-10-17):

  | Methode (wer) | Im Score | Status |
  |---|---|---|
  | Surprise-Index (Citi CESI) | Actual vs Forecast | kurzer Horizont |
  | Excess Inflation (Macrosynergy, 10 DM seit 2000) | Inflation vs Target | **IC +0,071** |
  | Economic Momentum (Dahlquist/Hasseltoft, JFE 2020) | Inflation/Unemployment Trend 3M | **IC +0,058 / +0,054 (3M)** |
  | Labour Tightening (Macrosynergy) | Unemployment vs Normal, Wages | IC +0,017 / +0,043 |
  | Zinserwartung (Bank-FX-Research) | 2Y Yield Gap (20d) = *Änderung* | Niveau getestet: **negativ** → nur Änderung |
  | Carry/Real Rate | Carry-Zeilen; Real Rate vs Peers | Real Rate **negativ** → raus |
  | Positionierung (CFTC) | COT | bestehend |
  | Value/Momentum (AQR, Asness et al. 2013) | Trend-Treiber (Preis-Momentum) | Momentum bestehend; **Value getestet** (5J reale FX-Änderung, AQR-Definition): IC −0,000/−0,079, Treffer 41 % → *nicht aufgenommen* |
  | Fair Value (DBS DEER: Inflations-/Produktivitäts-/ToT-Differenzen) | – | langer Horizont, keine point-in-time-Inputs frei |
- **Beleg schwach:** kein positiver t-Wert ≥ 2 – Block ist Ergänzung zum mittleren
  Horizont, kein eigenständiges Signal. Neue Niveau-Zeile nur mit
  Backtest-Lauf.
- Geprüft von `check/niveau.js` (unabhängig nachgerechnet, Gegenprobe
  absolut statt relativ).

## ⚠️ Score-Journal: jede Änderung wird mit Ursache aufgezeichnet (seit 2026-09-26)

Nutzer-Auftrag: *„alles was den Score ändert aufgezeichnet … auch wenn es nur
0,1 ist … immer den Grund daneben ausführlich … kein Wert soll leer
bleiben"*. Umsetzung: `js/journal.js`, Herleitung und Messwerte in
`docs/CHANGELOG.md` (VERSION-CHECK-575).

- **Zustandsvergleich, kein Auslöser-Raten.** Je Asset ein Schnappschuss aller
  Indikator-Beiträge; ändert sich die angezeigte Zahl (auch 0,1) oder ein
  diskreter Eingang um ≥ 0,05, wird die Differenz exakt zerlegt:
  `faktor_neu × Σ ΔBeitrag` (je Indikator) + `roh_alt × Δfaktor`
  (Vergleichsfaktor) + Rundung. Die Teile ergeben IMMER die angezeigte
  Änderung.
- **Keine zweite Formel.** Beiträge aus `indScore`/`indScoreParts`, Faktoren aus
  `indNormBreakdown`. Ein neuer Score-Treiber wird damit AUTOMATISCH erfasst.
  Für einen lesbaren Text braucht eine neue Regel-Art aber einen Zweig in
  `jrTyp()`/`jrEingabeText()` (sonst steht dort nur der rohe `research.actual`).
- **⚠ Bei jedem `SCORE_MODEL_VERSION`-Bump eine englische Zeile in
  `JR_MODELL_NOTIZ` (`js/journal.js`).** Sonst steht an einem Modellwechsel in
  der History „score model vA → vB" ohne Inhalt. `check/journal.js` (Stufe H)
  wird rot, wenn die aktuelle Version fehlt.
- Modellwechsel sind seitdem eine **benannte Ursache**, keine Verweigerung: die
  History zeigt die Tagesänderung immer (vorher „n/c"). Der Grundsatz von
  2026-08-30 (Formel-Umstellung nicht als Marktbewegung ausgeben) bleibt
  erfüllt, weil die Zeile den Wechsel ausdrücklich nennt.
- **Nie mitten im Feed-Durchlauf aufzeichnen:** `bootFetchScoreFeeds` sperrt
  das Journal, bis `recomputeAuto` gelaufen ist (dieselbe Lehre wie
  `scoreHistAufzeichenbar()`).

## Was in den Score einfliesst

| Bestandteil | Gewicht | Bemerkung |
|---|---|---|
| Beat/Miss gegen Forecast | ±1 | Basis. Halbgewicht ±0,5 bei Core-Paaren, Bonds, COT-Netto, CB Tone (`IND_PAIR_GROUPS`/`indPairGroupPositions()` in `index.html` zeigt die Halbgewicht-Paare zusaetzlich als gemeinsam umrandete Box in der Indikator-Tabelle, wenn sie direkt benachbart stehen - Bias/Score bleiben pro Zeile eigenstaendig) |
| Step-Signal (Actual vs. Previous) | ±0,5 | NUR wenn kein Forecast existiert - Ersatz fuer Beat/Miss. Betrifft am Stand 2026-09-20 **61** Indikator-Instanzen (die Zahl waechst mit jedem neuen Asset - sie stand hier lange auf 38, dem Stand vor den Yield-Assets) |
| Normierung (nur Modus `normalized`) | ×0,4 bis ×1,8 | drei gemessene Faktoren, siehe unten |
| **Saisonalitaet** | ±0,5 / Graubereich ±0,25 | seit 2026-09-14, Graubereich seit Modell 45 (2026-11-25), siehe unten |
| **Retail-Positionierung** | ±0,5 / ±1 | seit 2026-09-14, gegen die Menge, siehe unten |
| **Niveau-Block** | feste Punkte, je Zeile max ±0,75/±1 | seit Modell 22 (Stand 25): Inflation vs Ziel + Trend, Arbeitslosigkeit gegen 10-J-Normal + Trend, Löhne gegen 10-J-Normal – siehe Abschnitt oben |

### Saisonalitaet und Retail (seit 2026-09-14)

Beide sitzen als Indikator in der Karte **COT Data** (`applySeasRetailFeed()`
in `js/main.js`), beide sind **Halbgewicht** (`SEAS_RETAIL_HALF` in
`js/score.js`) — `bull`/`bear` ergeben damit ±0,5, `sbull`/`sbear` ±1.
Angezeigt wird der Beitrag aber in der jeweiligen **Kachel** der Asset-Seite
(`abScoreZeile()`), nicht in einer eigenen Karte: Nutzer-Vorgabe *„Das kommt
zu sesonality kurz dadrunter … Und retail kommt zu retail dadrunter"*.
`abScoreZeile()` liest `indScore()` — nie eine zweite Rechnung danebenstellen,
sonst nennen Kachel und Score-Fenster verschiedene Zahlen.

**Quelle seit 2026-10-27** (Nutzer-Entscheide): Waehrung = **Korb gegen die
sieben anderen** aus den 28 Yahoo-FX-Paaren (dieselbe Formel wie `korbReihe`,
vorher CurrencyShares-ETF gegen USD); neu **ETH** (ab 12/2017) und **US 10Y**
(`USYIELD`, Monatsaenderung in **Basispunkten**, `unit:'bp'`) - beide zaehlen
nach derselben Regel ±0,5. Die **28 Paare** (`pairs`) sind **nur Anzeige**:
der Paar-Score ist Basis minus Quote und traegt beide Waehrungen schon.

**Saisonalitaet** (`seasBiasFor`, `SEAS_HIT_HOCH=60` / `SEAS_HIT_TIEF=40` /
`SEAS_GRAU_PKT=0.25`), abgestuft seit Modell 45 (Nutzer-Wahl 2026-11-25):

| Lage | Beitrag | Kachel *Signal* |
|---|---|---|
| Schnitt ≥ 0 **und** ≥ 60 % gestiegene Jahre (bzw. < 0 und ≤ 40 %) | **±0,5** (Bias × Halbgewicht) | *aligned* |
| Graubereich: Trefferquote 40–60 %, Schnitt ≠ 0 | **±0,25** in Richtung des Schnitts (feste Punkte `ind.pkt`) | *partial* |
| Trefferquote zeigt in die Gegenrichtung (OIL Sep: +0,32 % bei 38 %) oder Schnitt genau 0 | **0** | *mixed* |

Die Gegenrichtungs-Regel traegt weiter: der Schnitt allein haette bei OIL
Rueckenwind in den Score geschrieben. Nie `sbull`/`sbear`, also nie mehr als
±0,5. ⚠ Schwaeche: auch ein praktisch flacher Schnitt im Graubereich zaehlt
±0,25 (CHF Nov −0,02 % bei 50 % → −0,25) — eine Mindest-Schnitt-Schwelle
waere die naechste Stellschraube, ist aber nicht beauftragt.

**Retail** (`retailBiasFor`, seit Modell 15 / 2026-09-24): gegen die Menge,
**je Paar eine Stimme** (auf das Asset gedreht): ≥ `RETAIL_AB`=65 % long → −0,5,
≤ 35 % → +0,5, dazwischen 0; ist das Extrem in 5 Tagen um ≥ 3 Punkte weiter
gewachsen → doppelt (±1). Währung = Durchschnitt ihrer Paare, Einzel-Asset =
das eine Buch; höchstens ±1 (`ind.pkt`).
⚠ Bis 2026-10-16 stand hier noch die alte Regel von 2026-09-14
(`RETAIL_EXTREM=85`/`RETAIL_MILD=60`, Anteil der Paare) — der Code rechnet
seit Modell 15 nach der Paar-Stimmen-Regel oben (Prüfdurchgang 2026-10-16).

**Kein `research.date`** bei beiden, mit Absicht: es sind Zustaende, keine
Veroeffentlichungen. Mit Datum wuerde `indOverdueCycles` einen 15-Jahres-
Mittelwert nach zwei Zyklen als OUT OF DATE markieren. **Keine Geisterzeile:**
wo es keine Datenlage gibt, wird der Indikator entfernt statt mit einem
geschaetzten Nullwert stehen gelassen.

Geprueft von `check/seasretail.js` (Schwellen an eingespeisten Werten,
Deckel, Geisterzeilen, Kachel gegen Score, Monats-Markierung im DOM) und
`check/score.js` Abschnitt E1c (Halbgewicht, Deckel und `indNormFactor === 1`
in **beiden** Score-Modi).

## Was NICHT (mehr) in den Score einfliesst

| Bestandteil | Seit | Grund |
|---|---|---|
| 2-Schritt-Trend | 2026-08-08 | war als Bonus gedacht, war faktisch gleichrangiger Treiber (USD 47%, AUD 100% des Scores). Citis CESI hat aus demselben Grund keinen Trend-Term: Ueberraschung und Momentum wirken auf verschiedenen Zeithorizonten. Chip/Sparkline bleiben sichtbar. |
| Revision des Previous | 2026-08-08 | kam unzuverlaessig an (TVs previous-Feld traegt sie nur ~3 Tage; bei geblocktem Workflow fuer immer weg) UND die Bonus-Dauer hing an der Frequenz (NZD GDP 91 Tage vs. GBP NFP 28). Anzeige + Bias-Faerbung bleiben. |
| Veraltete Releases | 2026-08-08 | siehe Altersgrenze unten |
| ★ Wichtig (+0,5 additiv) | 2026-07-28 | Auf Nutzer-Wunsch entfernt. ⚠ Stand bis 2026-09-20 trotzdem noch in DIESER Tabelle (als Bestandteil), im Tooltip jeder Score-Badge und im Hilfetext - drei Versprechen fuer eine Rechnung, die es nicht mehr gibt (`ind.imp` ist app-weit bei 0 von 559 Indikatoren gesetzt und wird von `indBaseWeight()` nicht gelesen; einen ★-Schalter am Indikator gibt es auch nicht mehr). Nutzer 2026-09-20: *„Wo kann man Sachen markieren mit additiv 0.5? Das gibt es doch nicht mehr"*. |
| 2Y/10Y Spread | laenger | `SCORE_ZERO`, bewusst display-only |
| **Risk Environment (ganze Karte)** | 2026-09-13 | Nutzer-Entscheid: *„loesch Risk Environment und alles was dazu gehoert bitte von der kompletten Webseite"*. ⚠ Gemessen VOR dem Entfernen: die Karte trug bei **allen 24 Assets exakt 0 Punkte** bei — `Risk Correlation` und `Geopolitics` standen durchgehend auf neutral. Trotzdem aendern sich **11 von 24 Scores**, weil ihre Indikatoren im Divisor mitzaehlten: BTC +3,6→+3,4, S&P −3,9→−3,6, Nasdaq −4,7→−4,4, JP Yield +7,7→+7,4, die uebrigen ±0,1. Die acht FX-Majors, DAX, GER 100, US Yield und CA Yield bleiben unveraendert. Mit entfernt: der Dashboard-Regler None/Half/Full, die Reaktionsrichtung je Asset, die speicherbaren Szenarien, das Konfigurationsfenster, die Sonntags-Erinnerung und der Accent-Token `--a-risk`. Der **Risiko-Index aus Marktpreisen** auf dem Dashboard bleibt — er ist reine Anzeige und haengt an keinem Score. |

## Altersgrenze (`IND_STALE_CYCLES = 2`)

Ein Release, das mehr als 2 EIGENE Zyklen ueberfaellig ist, traegt 0 bei.
Relativ zum eigenen Zyklus gemessen (`indCycleDays`, Median der echten
Abstaende der eigenen Historie), NICHT in festen Tagen - sonst waeren
quartalsweise berichtende Volkswirtschaften strukturell benachteiligt.

Ausgenommen: manuelle/qualitative Indikatoren (CB Tone, Geopolitics, Risk
Correlation - kein Release-Konzept) sowie Bond/COT/Sentiment (laufen
kontinuierlich).

Anlass: AUD Retail Sales, Release 31.07.2025, 372 Tage alt, 14,9 Zyklen
ueberfaellig, mit vollem +1 im Score. Die Reihe ist in ind_data.json
komplett zu Ende - das ABS hat sie 2025 ersetzt. Citi/Bloomberg loesen
das beide mit hartem Schnitt statt Ausfaden (CESI: rollierendes
3-Monats-Fenster).

Sichtbar an drei Stellen: `OUT OF DATE`-Marke an der Indikator-Zeile,
Dashboard-Meldung (`staleNotifyHtml`), und im Score-Modal AUSDRUECKLICH
EINZELN aufgefuehrt statt in der Sammelzeile "N weitere bei 0 (neutral)" -
denn neutral sind sie gerade nicht.

**⚠️ Merksatz:** `symTrackedCount` MUSS veraltete Indikatoren
ueberspringen. Ohne das wird ein Asset doppelt bestraft - einmal durch das
fehlende Signal, noch einmal durch den zu grossen Divisor in
`symScoreCmp`. Gemessen: JPY verlor dadurch 0,7 Punkte (Faktor 0,97 statt
1,15). Bei JEDER kuenftigen Regel, die einen Indikator auf 0 setzt, hier
mitpruefen.

## Die drei Normierungs-Faktoren (nur Modus `normalized`)

| Faktor | Funktion | Was er misst |
|---|---|---|
| Ueberraschungsgroesse | `indSurpriseMag` | \|Actual − Forecast\| / `indSurpriseScale` (der typischen Abweichung dieses Indikators), dann Wurzel. Erst dadurch sind NFP (Abweichungen in Zehntausenden) und CPI (in Hundertsteln eines Prozents) vergleichbar. Ab `NORM_MIN_OBS`=5 Beobachtungen, sonst neutral statt geraten. |
| Zeit-Decay | `indDecayWeight` | Halbwertszeit = `DECAY_HALFLIFE_CYCLES`=1,5 EIGENE Zyklen. Bei einem 28-Tage-Zyklus also 42 Tage. Zyklus-relativ, damit Quartalswerte langsamer altern. |
| Marktrelevanz | `indMarketWeight` | durchschnittliche Kursbewegung an den Release-Tagen dieses Indikators, geteilt durch die durchschnittliche Bewegung aller Tage. Wurzel-gedaempft. Gemessen, nicht zugewiesen. Braucht ≥60 Preistage und ≥5 Treffer. |

### ⚠️ Der Marktrelevanz-Cache muss sich SELBST fuer ungueltig erklaeren (seit 2026-09-20)

`indMarketWeight()` cached in `_mktWeightCache`. Der Schluessel war bis zum
2026-09-20 nur `symId|indName`, geleert wurde ausschliesslich von
`invalidateNormCache()` — also beim Modus-Wechsel und beim Import, **nicht**
beim Eintreffen eines Feeds. Beim Boot laeuft `recomputeAuto()` aber VOR
jeder Live-Feed-Korrektur: `ind.chartHist` ist dann leer, `indMarketWeight`
liefert 1 — und dieser Wert war fuer die ganze Sitzung zementiert.

Gemessen am echten Stand: von 182 wertbaren Indikator/Asset-Paaren trugen
**108 die eingefrorene 1** und nur 74 den echten Wert; welches Asset welchen
bekam, haengte allein an der Boot-Reihenfolge. Der Score mischte damit zwei
verschiedene Gewichtungen. Nach einer Cache-Leerung aenderten sich **alle 24
Asset-Scores** (USD roh 3,93→4,19, JPY 6,15→6,40, GOLD −1,89→−2,15). Im
Fenster *Data quality & weighting* standen 18 von 19 USD-Zeilen auf
`Impact 1.00×`, obwohl die Spalte ausdruecklich *„Measured, not assigned"*
verspricht (echte Spanne 0,92× bis 1,23×).

**Loesung: Objekt-Identitaet statt Name.** Beide Eingaben werden beim
Eintreffen neuer Daten KOMPLETT ERSETZT — `adoptChartHist()` schreibt ein
neues `chartHist`-Array (und zwar nur, wenn sich der Inhalt wirklich
geaendert hat), `fetchPriceData()` ein neues `PRICE_DATA_FEED`-Objekt. Ein
`===`-Vergleich erkennt das exakt und kostet nichts. Dieselbe Behandlung
haben `_sigCache`/`_cycCache` bekommen: sie schluesselten auf die LAENGE der
Historie, eine Revision ohne neuen Punkt blieb dadurch unbemerkt.

**Merksatz:** eine Invalidierung, die an einer AUFRUFSTELLE haengt, wird beim
naechsten neuen Feed vergessen — dieselbe Lehre wie bei `_fxRefCountCache`.
Die Laenge taugt hier bewusst NICHT als Schluessel: `priceSeriesFor()` baut
bei invertierten Paaren die Reihe bei jedem Aufruf neu auf, sie vor dem
Cache-Treffer aufzurufen waere genau die Rechnung, die der Cache einspart.

Geprueft von `check/score.js` Abschnitt **E1d**: (1) der Faktor muss
streuen (300 von 346), (2) eine Cache-Leerung darf KEINEN Score bewegen
(0 von 24). Gegenprobe mit dem alten Schluessel: beides rot, 0 streuend und
20 von 24 Assets bewegt.

Produkt geklemmt auf `SCORE_NORM_MIN`=0,4 bis `SCORE_NORM_MAX`=1,8 und um
1,0 zentriert - die Schwellen ±2/±3 sind auf ±1-Einheiten kalibriert, ein
frei laufender Faktor haette sie still bedeutungslos gemacht.

### Der Massstab: mittlere absolute Abweichung, nicht Sigma (seit 2026-09-06)

`indSurpriseScale()` liefert die **mittlere absolute Abweichung** (MAD) der
historischen Prognosefehler, gemessen **um deren Mittelwert**. Vorher war es
die Standardabweichung. Nutzer-Vorgabe, gegen die echten Daten geprueft
(76 Indikatoren mit ≥5 Beobachtungen, 2.387 Releases):

- **Warum nicht Sigma:** die Varianz quadriert, ein einzelner Ausreisser
  dominiert sie. Normal liegt MAD/σ bei rund 0,78 (Median hier 0,772,
  Theoriewert 0,798) — bei USD PCE aber bei 0,55, bei GBP Unemployment
  Claims 0,54, bei EUR Core CPI 0,61. Dort blaeht ein Ausreisser das Sigma
  so auf, dass jede normale Abweichung danach winzig wirkt (USD PCE: z fiel
  von 2,83 auf 1,56).
- **Warum um den Mittelwert statt um die Null:** ein systematischer
  Konsens-Bias ist keine Ueberraschung, sondern bekannt und eingepreist.
  \|Mittelwert\|/MAD ist im Median nur 0,215, im obersten Zehntel aber 0,844
  (JPY PPI 0,67, CHF CPI Headline 0,35) — dort waere sonst der Grossteil der
  „Ueberraschung" ein Dauer-Bias.
- **Warum die Wurzel bleibt:** gegen linear (klemmt 60% aller Indikatoren
  weg), `1+ln(z)/ln 3` (54%), `z^0,75` (51%) und `z^0,4` (38%) gemessen. Die
  Wurzel liegt bei 43%, und `z^0,4` ist so flach, dass die
  Ueberraschungsgroesse den Score kaum noch bewegt.
- **Wirkung:** MAD ist rund 23% kleiner als Sigma, z-Werte steigen
  entsprechend (Median 0,48 → 0,60), Faktor-Median 0,69 → 0,78. Am echten
  Stand aendern 120 von 258 Indikator-Instanzen ihren Faktor, Median +0,101,
  Maximum +0,348 (USD PCE). Ueberwiegend eine Massstabsaenderung — die
  Rangfolge der Indikatoren untereinander verschiebt sich kaum.

⚠ **z = 1 heisst nicht „Median-Release".** Der Durchschnitt der Abweichungen
wird von den wenigen grossen Fehlschuessen nach oben gezogen; mehr als die
Haelfte aller Releases liegt darunter (z-Median 0,60, Faktor 0,78). z = 1
heisst „so gross wie der durchschnittliche Fehlschuss" und ist damit bereits
ein ueberdurchschnittliches Ereignis. Von der Klemmung ist fast alles die
UNTERgrenze und gewollt: 25 der 68 Indikatoren trafen den Forecast
punktgenau (app-weit 691 von 2.387 Releases = 29%) → z = 0.

Derselbe Massstab speist den **Surprise Index** (`esiForCcy`/`esiSeries`) —
eine Aenderung hier wirkt dort mit.

## Datenstand-Regel (Vintages)

Standard aus der Real-Time-Data-Praxis, bei Bloomberg strukturell erzwungen:

- **Ueberraschung** (Beat/Miss) → immer gegen den **Erstdruck**, nie neu geschrieben
- **Niveau und Pfad** (`valHist`, Step-Signal) → immer **neuester Stand**, also revidiert
- **Revision selbst** → eigenes Ereignis, kein Score-Term

`applyRevisionToValHist()` setzt den vorletzten valHist-Punkt auf den
revidierten Wert. MUSS nach `adoptFeedHistory` laufen - die ueberschreibt
valHist komplett aus der Feed-Reihe, die weiter den Erstdruck traegt.

Anlass: GBP Unemployment Claims stand als 26.800/26.500/31.200/6.700 in
der Historie; die 31.200 wurden auf 1.300 revidiert. Bei 3 von 8
Revisionen kippte dadurch die Signalrichtung.

## Datenqualitaets-Fenster (`openDataQuality`)

Pro Asset erreichbar ueber den Knopf "Data quality" in der Kopfzeile der
Detailseite. Zeigt je Indikator: Beobachtungen, Median-Ueberraschung
(Median statt Mittelwert - ein Ausreisser verschiebt den Mittelwert stark,
den Median kaum), durchschnittliche Abweichung ("Avg miss", siehe
`indSurpriseScale`), aktuelle Ueberraschung als Vielfaches davon, Zyklus in
Tagen, Halbwertszeit in Tagen, gemessene Marktrelevanz, resultierender
Gewichtsfaktor. Alles aus denselben Funktionen wie der Score - nichts
eigens fuer die Anzeige gerechnet.

## Surprise Index: duenne Basis

`ESI_THIN_N`=8. Gemessen: USD 18 Indikatoren, EUR/GBP 9, CHF/JPY 6,
AUD/NZD 5, CAD 4. Unter 8 wird die Zahl neben dem Kuerzel ausgewiesen.
Citi hat das Problem nicht, weil Citi Laender gar nicht absolut
vergleicht - diese App muss es (sie stellt sie nebeneinander), also wird
die Basis ausgewiesen statt verschwiegen.

## ⚠️ Die Asset-ID MUSS bis in `indScoreParts` durchkommen

Im normalisierten Modus haengt ein Faktor am Asset: `indMarketWeight(ind,
symId)` misst die Kursbewegung an den Release-Tagen **im Preisverlauf
dieses Assets**. `indScoreParts(ind,rub,symId)` nimmt die ID entgegen -
aber `symScore -> rubScore -> indScore` gab sie NICHT weiter, und der
Rueckfall war das GLOBAL gewaehlte Asset (`selId`).

Folge (Nutzer-Bugreport 2026-08-09, drei Screenshots): beim Wechsel
zwischen Assets aenderten sich ALLE Scores in der Leiste, jedes Mal mit
Zaehl-Animation - der Score jedes Assets wurde mit dem Preisverlauf des
gerade GEOEFFNETEN gewichtet. Gemessen: `symScore('USD')` = -4,38 / -3,99 /
-3,97 / -3,85 je nach offenem Asset, und exakt wieder -3,99, sobald EUR
erneut geoeffnet wurde. Ueber die ±3-Schwelle kippte dadurch sogar die
Bull/Bear-Zaehlung im Kopf (2 Bull -> 3 Bull).

**Loesung: `stampRubOwners()` in `recomputeAuto()`** stempelt jeder Rubrik
ihr Asset als nicht-enumerierbares `rub._symId` auf (nicht-enumerierbar =
faellt aus `snap()`/Cloud-Sync). `indScoreParts` nutzt die Reihenfolge
*uebergebene ID → `rub._symId` → `selId`*. Bewusst NICHT durch die rund 16
`rubScore`-Aufrufstellen gefaedelt: eine davon zu vergessen haette den
Fehler still zurueckgebracht.

**Merksatz:** JEDE neue Groesse, die vom Asset abhaengt, muss ueber
`rub._symId` gehen - nie ueber `selId`. `selId` ist die ANZEIGE-Auswahl,
nicht der Besitzer der Daten. Das Score-Fenster (`indNormBreakdown`) liest
dieselbe Quelle, sonst zeigt es einen anderen Faktor als die Rechnung.

**⚠️ Nachtrag 2026-08-09 (Pruefdurchgang): Der Stempel ueberlebt keine
JSON-Rundreise.** `syncAssetGroup()` klont die Rubriken tief
(`JSON.parse(JSON.stringify(...))`), um verknuepfte Assets anzugleichen -
dabei faellt `_symId` weg, weil es nicht-enumerierbar ist (genau die
Eigenschaft, die es aus `snap()` heraushaelt). Und `save()` ruft
`syncAssetGroup()` auf, OHNE dass danach `recomputeAuto()` laeuft: der
Zustand haette also bis zur naechsten Struktur-Aenderung Bestand. Gemessen:
SP500 -1,31 mit SP500 offen, -1,4 mit JPY offen - der Bug war zurueck.
`syncAssetGroup()` stempelt jetzt am Ende selbst nach.

**Merksatz:** bei JEDER neuen Stelle, die Rubriken kopiert, serialisiert
oder ersetzt, `stampRubOwners()` nachziehen. Der Test dafuer ist billig und
sollte bei Verdacht immer gefahren werden: ueber alle Symbole/Rubriken
zaehlen, wie viele `_symId` gar nicht oder falsch tragen (Soll: 0/0), und
denselben Score einmal je geoeffnetem Asset messen (Soll: identisch).

## STAERKE 1-10 aus der eigenen Historie

Nur im Modus `normalized`. Drei Stufen, bewusst getrennt (alle bei
`symScoreCmp`, ≈ Zeile 4366):

| Funktion | Was sie liefert |
|---|---|
| `symScoreAvg` | Mittelwert: Punkte je getracktem Indikator. `symScoreCmp` ist derselbe Mittelwert, nur mit der Ø-FX-Indikatorzahl zurueckskaliert, damit die ±3-Schwellen weiter passen. |
| `symOwnZ` | Dieser Wert gemessen an der EIGENEN Historie des Assets (z-Wert). Quelle ist `scoreHist` - dieselbe wie Trends/History-Karte, KEINE zweite Aufzeichnung. Der heutige Eintrag wird ausgelassen, sonst misst man den Tag gegen sich selbst. |
| `symStrength10` | z auf 1-10 abgebildet, `STRENGTH_Z_BANDS` (9 feste Grenzen). |

Anzeige: `strengthBadgeHtml()` neben dem Punkte-Score im Asset-Kopf,
volle Rechnung + Grenzen in `symStrengthSectionHtml()` im Score-Fenster.

**⚠️ Zwei Entscheidungen, die NICHT neu aufgerollt werden sollten:**

1. **Feste Sigma-Baender, KEIN Perzentil-Rang.** Ein Rang macht jede
   Waehrung per Konstruktion gleich (jede hat ihr eigenes Maximum) und
   verschluckt damit die Groessenordnung. An der echten Historie vom
   2026-08-08 nachgerechnet: JPY +7,3 (mit Abstand am staerksten), CAD
   -1,0 und NZD -1,4 landeten ALLE DREI im selben Dezil 4.
2. **Die Note ersetzt den Punkte-Score NICHT, sie steht daneben.** Note
   allein = keine Groessenordnung; Punkte allein = keine Aussage, ob der
   Wert fuer DIESES Asset ungewoehnlich ist. Erst zusammen ergeben sie
   beides. Fuer Asset-Vergleiche bleiben die Punkte massgeblich.

`STRENGTH_MIN_OBS`=10. Darunter - oder bei einer Reihe ohne jede Varianz -
erscheint ausdruecklich `–/10` mit Begruendung statt einer Note. Eine
geratene Note waere schlechter als keine (Grundsatz "nie schaetzen").

## ⚠️ `SCORE_MODEL_VERSION` - bei JEDER Score-Formel-Aenderung hochzaehlen

`scoreHist` traegt seit 2026-08-08 ein 7. Feld: `SCORE_MODEL_TAG()` =
`SCORE_MODEL_VERSION + ':' + scoreMode`. `symOwnHistory()` nimmt NUR
Eintraege mit dem aktuellen Tag - alles andere waere ein Vergleich zweier
verschiedener Rechnungen.

Anlass (Nutzer-Bugreport per Foto): JPY zeigte `1/10`, obwohl es mit
Abstand die staerkste Waehrung war. Kein Rechenfehler, sondern zwei
Bruchstellen gleichzeitig: (1) das MODELL hat sich geaendert - Revisionen
und Trend sind seit V327 raus, die Altersgrenze kam in V329 dazu; JPYs
aufgezeichnete Reihe stand im Mittel bei 7,6, dieselbe Lage liefert heute
3,0, gemessen z = -6,55. (2) Der MODUS wurde mitgeschrieben, aber nicht
mitgedacht - `classic` und `normalized` haben verschiedene
Groessenordnungen und landeten in derselben Reihe.

Nach dem Fix fallen alle Alt-Eintraege (ohne Tag) aus der z-Rechnung, die
Note zeigt ehrlich `–/10 - noch N Tage` und baut sich taeglich neu auf.
**Ohne den Versions-Bump vergleicht die Note wieder stillschweigend zwei
verschiedene Rechnungen** - dieselbe Pflicht wie bei
`SUMMARY_ENGINE_VERSION`. Der Trends-Chart liest bewusst weiter die VOLLE
Reihe: dort ist jeder Punkt fuer sich der Wert, der an dem Tag galt, und
das bleibt richtig - nur ein z-Wert QUER ueber die Reihe braucht eine
einheitliche Skala.

**⚠️ Der Tag muss AUCH durch die server-seitige Historie** (Fund im
Pruefdurchgang 2026-08-09). `score_hist.json` (Workflow-Schritt "Fetch
score snapshot from cloud sync") schrieb ein SECHSstelliges Tupel ohne
Tag - `symOwnHistory()` verlangt aber `e[6]===SCORE_MODEL_TAG()`. Damit
zaehlte **kein einziger** server-ergaenzter Tag zur Note: ausgerechnet die
Tage, an denen kein Geraet offen war und fuer die diese Historie
ueberhaupt gebaut wurde. Gemessen: 14 Eintraege → 0 gezaehlt → `–/10`;
mit Tag 14 von 14 und eine echte Note. `cloudPush()` schickt den Tag
jetzt als `data.scoreModelTag` mit, der Workflow haengt ihn als 7. Element
an. Fehlt er (alter Client), wird NICHTS geraten - der Eintrag bleibt
sechsstellig und faellt wie bisher aus der Notenrechnung.

**⚠️ Ein Tag-Vergleich muss PAARWEISE sein, nicht nur "gegen live"**
(Nutzer-Bugreport 2026-08-30 "History hat viele Fehler", VERSION-CHECK-454).
`renderSymHistoryPanel()`s Tagesdelta prüfte bis dahin nur, ob DER
GEPRÜFTE Tag zum aktuellen Live-Tag passt - nicht, ob er zum VORTAG passt,
gegen den das Delta ueberhaupt berechnet wird. Am Tag eines Modellwechsels
matcht der neue Tag das Live-Modell (gilt selbst also nicht als "alt"),
sein Vortag steht aber noch unter der alten Version - das Delta wurde
trotzdem berechnet und als echte Score-Bewegung gezeigt, obwohl nur die
Formel gewechselt hatte (bei den 6 Versionswechseln der letzten 3 Wochen
rund 80 solcher erfundener Spruenge in der echten Historie). Fix:
`histTagsComparable(a,b)` verlangt beide Tage bekannt UND identisch - jeder
Vergleich zwischen zwei aufgezeichneten Tagen (nicht nur "gegen heute")
braucht diese Funktion, nicht nur `e[6]===SCORE_MODEL_TAG()`.

**Merksatz:** zwei Features, die je fuer sich richtig sind, muessen nicht
zusammenpassen. Bei jedem neuen Feld in `scoreHist` pruefen, ob der
SERVER-Pfad (`cloudPush` → Workflow → `score_hist.json` → `mergeScoreHist`)
es genauso mitfuehrt wie der Client-Pfad - sonst ist die Server-Historie
fuer die neue Auswertung still wertlos.

**⚠️ Und genau das ist danach noch einmal passiert — mit den Feldern 8-12**
(Fund im Pruefdurchgang 2026-09-20). Der Client schreibt seit dem 2026-08-23
ein ZWOELFstelliges Tupel (8 = Fairness-Faktor, 9 = Rohscore) und seit dem
2026-09-06 zusaetzlich Interest Rates (10) und COT Data (11);
`data.scoreSnapshot` in `cloudPush()` schickte aber weiter nur
`score/bias/infl/labour/growth`. Der Workflow konnte daraus hoechstens
sieben Felder schreiben.

Gemessen an `score_hist.json`: von **1295 server-ergaenzten Eintraegen trug
kein einziger** die Felder 8-12. `histDeltaParts()` braucht Faktor UND
Rohscore fuer BEIDE verglichenen Tage und liefert sonst nichts — die
Ursachen-Aufschluesselung der History („What moved it"), gebaut nach dem
Bugreport 2026-08-23 *„Ergibt keinen sinn"*, war damit auf jedem Geraet fuer
jeden Tag leer ausser dem einen, den es selbst aufgezeichnet hat.
Nachgemessen im Fenster: EUR 15 Tage mit Delta, 0 mit Aufschluesselung;
JPY 18 zu 0.

Behoben an beiden Enden: `scoreSnapshot` traegt jetzt `cmp/raw/ir/cot`, der
Workflow haengt sie GESCHLOSSEN an (das Format ist positionsbasiert, ein
einzeln nachgereichtes Feld stuende an der falschen Stelle). Fehlen sie bei
einem aelteren Client, bleibt der Eintrag siebenstellig — es wird nichts
geraten. Mit korrigiert: die Meldung an einem Tag ohne Aufschluesselung sagte
pauschal *„so this day predates the breakdown"* und behauptete damit eine
Ursache (Alter), die fuer fast alle betroffenen Tage falsch war.

**⚠️ Blinder Fleck in `scoreSurface.js` (2026-08-21):** `addSurveyInds`
(eine WURZEL der Score-Oberflaeche) hatte einen Kommentar mit
`` `loadState()` `` in Backticks (Markdown-Code-Span, der durchgehende
Kommentarstil dieser Codebasis). Die naive Aufruf-Erkennung (`NAME(`-Regex
ueber den rohen Funktionskoerper, OHNE Kommentare zu entfernen) las das als
echten Aufruf - dadurch rutschte `loadState()`s komplette Aufrufkette
(`migrateDash`, `mkWidgets`, `recomputeAuto`, `applyRubOrder`, ... 13
Funktionen) faelschlich in die Score-Oberflaeche, obwohl keine davon die
Score-FORMEL betrifft. Fix in `scoreSurface.js`: ein `NAME(`-Treffer zaehlt
nicht als Aufruf, wenn ihm unmittelbar ein Backtick vorausgeht (echte
Aufrufe sehen in dieser Codebasis nie so aus). **Merksatz:** bei jedem
kuenftigen Falsch-Alarm von `rules.js` erst pruefen, ob es ein ECHTER
Score-Bezug ist, bevor man `SCORE_MODEL_VERSION` bumpt - ein unnoetiger
Bump schadet genauso wie ein vergessener, nur in die andere Richtung.

**6 → 7 (2026-08-24, neue Yields-Asset-Kategorie):** `isNonFx()` bekam eine
neue Klasse (`'yield'`) fuer die 8 neuen Yield-Assets (siehe `docs/
navigation.md` fuer die Assets-Stapel-Seite dieser Aenderung) -
`check/rules.js` flaggte das automatisch als Score-Formel-Aenderung
(`isNonFx` ist Teil der Ableitungs-Kette `rubAutoDerived`/
`deriveMacroBiasAll`), `check/scorediff.js` zaehlte 72 geaenderte Stellen.
**Wichtig fuer kuenftiges Nachvollziehen:** das ist KEINE Formel-Aenderung
fuer irgendein BESTEHENDES Asset - `isNonFx('USD')`/`isNonFx('GOLD')` etc.
liefern exakt wie vorher `false`/`true`, die 72 Stellen sind ausschliesslich
die neu hinzugekommenen Yield-Assets selbst (die vorher schlicht nicht
existierten, also auch keine "alte Rechnung" hatten, mit der man sie
verwechseln koennte). Trotzdem gebumpt, weil `rules.js` als Waechter hier
bewusst konservativ ist (siehe Merksatz oben) und ein neuer, echter
Eintrag in der Ableitungs-Kette (`MACRO_DERIVE_RULES`/`RISK_ENV_DEFAULT_DIR`
je 8 neue Eintraege) grundsaetzlich score-relevant genug ist, um im Zweifel
zu bumpen statt zu riskieren, dass eine kuenftige echte Aenderung an
`isNonFx()` faelschlich als "schon mal genehmigt" durchgewunken wird.

**7 → 8 (2026-08-24, zwei Indikatoren entfernt):** `NFIB Small Business
Optimism` und `Leading Index` (beide USD, Economic-Growth-Karte) auf
Nutzer-Wunsch entfernt (`RUB_IND_REMOVE['Economic Growth']`). Diesmal
ECHT score-relevant, anders als der 6→7-Fall oben: `check/scorediff.js`
zaehlte 21 geaenderte Stellen - die Indikatorenzahl in USDs Economic-Growth-
Karte sinkt, das wirkt sich (Modus `normalized`) auch auf die vergleichende
Staerke-Note ANDERER Waehrungen aus, nicht nur auf USD selbst.

**13 → 14 (2026-09-24, CB Tone entfernt):** Beitrag überall 0, zählte aber im Divisor — `check/scorediff.js`: NAS, CHYIELD, NAS/USD je ±0,1.

**KEIN Bump am 2026-09-22 (Leitzins in die Inflation-Karte) — bewusst:**
Nutzer-Wunsch *„bei der Inflationskarte ganz oben direkt den Indikator
interest rate"*, ausdrücklich als Verschieben. `moveRateIndToInflation()`
legt das Indikator-Objekt an die Spitze der Inflation-Karte; über
`NO_TREND_INDS` bleibt die Rate trendfrei wie vorher in Interest Rates. Die
**Summe** kann sich dadurch nicht ändern (nachgemessen EUR mit Bias `bull`:
−0,5 vorher = −0,5 nachher), `check/scorediff.js`: 0/48 Symbol-Scores,
0/240 Kartenwerte verändert. Ein Bump hätte die Stärke-Note für ~10 Tage auf
`–/10` gesetzt, ohne dass sich die Rechnung geändert hat. ⚠ Was sich ändert:
an einem Tag mit Zinsentscheid wandert deren Beitrag in der „What moved
it"-Aufschlüsselung von Interest Rates zu Inflation.

### Altersgrenze: zwei Bedingungen, die sie NICHT stellen darf (seit 2026-09-06)

`indIsStale()` ist eine harte Aussage ueber einen Indikator. Sie unterbleibt
in zwei Faellen, in denen die App die noetige Grundlage nicht hat:

1. **Zyklus nur geraten** (`indCycleIsGuess`). Ohne `chartHist` zum Messen und
   ohne `ind.interval` faellt `indCycleDaysCalc()` auf pauschale 30 Tage
   zurueck. Fuer einen Quartalswert ist die Grenze damit 60 statt 180 Tage.
   Fuer die GEWICHTUNG (Decay/Halbwertszeit) bleibt der Notnagel - dort ist
   irgendein Wert noetig und er wirkt weich; fuer die Altersgrenze nicht.
2. **Indikator-Feed diese Sitzung nicht angekommen**
   (`DATA_LIVE_OK.ind===false`). Dann weiss die App nichts ueber den aktuellen
   Stand und darf nicht einzelnen Indikatoren die Schuld geben - gemessen
   trugen sonst 286 von 591 die Marke, obwohl die Ursache eine war. Der echte
   Grund steht als "Live data unavailable: Indicators" auf dem Dashboard.

Dieselbe Ueberlegung wie beim aelteren `SCORE_ZERO`-Ausschluss: keine Marke
fuer einen Grund, den es so nicht gibt. Geprueft von `check/score.js`,
Abschnitt E2 (stellt den Feed-Ausfall an Kopien echter Indikatoren nach).

**20 → 21 (2026-10-16, Prüfdurchgang „rechne alles nach“):** `symCmpFactor`
rundet den Vergleichsfaktor auf 4 statt 2 Stellen. Vorher Doppelrundung
(Faktor 2 Stellen, Ergebnis 1 Stelle): unabhängig nachgerechnet lagen
GBYIELD 5,0 statt 5,1, CAYIELD −2,2 statt −2,3, AUYIELD −5,8 statt −5,9.
Alle übrigen 20 Assets und alle Paare unverändert.

## Wo der Paar-Score gezeigt wird: IMMER `pairScore()` (mit Carry)

Set-ups, Dashboard, Watchlist, Score-Fenster, Trends (Paar-Modus), Paar-
Übersicht und — seit 2026-10-16 — die **Matrix-Heatmap** zeigen dieselbe Zahl:
Basis minus Kurswährung (je Vergleichs-Score) **plus Carry**. Die Tagesreihe
für Trends und Paar-Übersicht kommt aus EINER Funktion
(`pairScoreTagesReihe`). Gemessen vor dem Fix: Heatmap 36 von 56 Zellen
falsch (USD/CHF −0,9 statt +0,1), Paar-Übersicht ohne Carry. Geprüft von
`check/scorenachrechnung.js` (B, C).

## „Heute“ ist der LOKALE Tag

`recordScoreHist` schreibt `todayStr()` (lokal). Jeder Vergleich mit „heute“
muss dasselbe nehmen — nie `new Date().toISOString().slice(0,10)` (UTC). Bis
2026-10-16 nahm `symOwnHistory` das UTC-Datum: zwischen 00:00 und 02:00
Berlin zählte die Stärke-Note den heutigen Live-Tag als Vergangenheit und
ließ gestern weg. Geprüft von `check/scorenachrechnung.js` (D, E).

## BTC Sentiment Score — NICHT Teil des Asset-Scores (2026-11-14, 723)

- Eigener Wert 0–100 im Fenster BTC Sentiment (`js/btc-sentiment.js`, `scoreReihe`).
- Formel: gewichtetes Mittel der **rollierenden Perzentile** (365 Tage VOR dem Tag) von ETF-Flows, Funding, OI Binance, Stablecoin-30T, MVRV, STH-SOPR, Preis vs. STH-Kosten; hoch = heiss/euphorisch.
- Ein Tag zaehlt erst ab **3 Komponenten**; jede Komponente zaehlt ihr letztes Perzentil hoechstens **7 Tage** weiter (STH ~7 Tage verzoegert, Binance-Funding monatlich - echte Daten 2026-11-14: sonst nur 2 von 7 am letzten Tag); Gewichte `bsGewichte` (synchronisiert, Standard 1).
- **Andocken**: `btcSentimentScore()` (auch `window.btcSentimentScore`) → `{datum, wert, komponenten, gewichte}`. Fliesst bewusst NICHT in `SCORE_MODEL_VERSION`/BTC-Bias ein — das waere eine Score-Formel-Aenderung mit eigenem OK + Versions-Bump.

## Welche Assets Journal und Score-Verlauf fuehren: `scoreAssets()` (2026-11-14, 726)

- `scoreAssets()` = `trendAssets()` + Aktien. **Nie `trendAssets()` fuer "alle Assets mit Score"** nehmen: dort fehlen die Aktien bewusst (nur Anzeige in Trends).
- Genutzt von `jrLauf` (js/journal.js) und `recordScoreHist`. Geprueft von `check/journal.js` A.


## China-Block (seit 2026-11-18, Modell 35, VERSION-CHECK-764)

- **Nutzer:** *„wenn die Indikatoren bei aud so gut sind dann bau die in den Score ein … maximal 1,5 Gewicht … in Economic Growth … auch bei Kupfer“*.
- **Auswahl** nach Ereignisstudie (`cal_hist` 2016–2026, Überraschung Actual − Forecast gegen die Kursreaktion), Rückfrage „je nach Messung“:

  | Asset | Zeile | Gewicht | Messung |
  |---|---|---|---|
  | AUD | China New Loans | 0,5 | t +2,7 nach 5 T, n 119 |
  | AUD | China Retail Sales | 0,5 | t +2,0 / +2,1 nach 1 / 5 T, n 106 |
  | Kupfer | China NBS Manufacturing PMI | 0,75 | +1,5 / +1,8 / +1,6, n 26 |
  | Kupfer | China New Loans | 0,375 | |
  | Kupfer | China Retail Sales | 0,375 | |

  - Summe je Asset ≤ 1,5.
- **Umsetzung:**
  - Asset-eigene Zeilen (`ASSET_EIGENE_IND`), Gewicht `ASSET_EIGEN_GEWICHT` → `ind.gew`, Vorrang in `indBaseWeight`.
  - Feed-Währung `CNY` (`ASSET_EIGEN_FEED`, Weiche in `applyIndDataFeed`).
  - Beat → bullish. Der übliche Altersabschlag gilt.
- **Daten:** Der Workflow holt TradingView jetzt mit `CN`. Für `CNY` gelten NUR die drei China-Regeln.
  - Die Tiefen-Historie füllt sich erst mit neuen Abrufen; der Score braucht nur den jüngsten Release.
- ⚠ **Mehrfachtest:** 162 Kombinationen geprüft, 6 mit |t| ≥ 2. Das ist am Rand des Zufalls, deshalb das kleine Gewicht.
  - Kupfer hatte nur 3 Jahre Kurse; mit 10 Jahren nachmessen.
- **Geprüft von** `check/chinablock.js`.


## US-Realzins (seit 2026-11-19, Modell 36, VERSION-CHECK-765)

- **Nutzer:** *„Realzinsen auch überall hinzufügen“*, Rückfrage → *„Mach es nur bei nicht fx und nicht bei Energie“*.
- **Wo:** Zeile `10Y Real Yield` in der **Inflation-Karte** (dort stehen die Renditen; Interest Rates wird auf der Asset-Seite nicht gezeichnet).
  - Klassen `metal`, `crypto`, `index`, `stock` (`REALZINS_KLASSEN`, js/main.js).
  - **Nicht** bei FX, Energie, Yield-Assets (US-TIPS in DE/JP-Renditen sinnlos, in US-Renditen Teil der eigenen Rendite).
- **Rechnung:** wie die Renditezeilen (SMA5 vs SMA21, Totzone 3 bp). **Steigt → bearish.** Feste ±0,5 (`ind.pkt`), kein Altersabschlag.
- **Backtest 2016–2026** (Treasury-Kurve, nicht überlappende Blöcke, Signalrendite 5 T / 20 T):

  | Asset | 5 T | 20 T |
  |---|---|---|
  | Gold | +0,06 % (t +0,5) | +0,43 % (t +1,1) |
  | Silber | +0,15 % (t +0,7) | +0,25 % (t +0,3) |
  | Kupfer | **−0,27 % (t −0,7)** | **−0,97 % (t −0,8)** |
  | BTC | +0,33 % (t +0,9) | +0,74 % (t +0,5) |
  | SOL | +1,74 % (t +2,0) | +2,91 % (t +0,8) |
  | S&P 500 | +0,13 % (t +1,0) | +0,41 % (t +0,9) |
  | Nasdaq | +0,16 % (t +1,0) | +0,63 % (t +1,2) |
  | DAX | +0,06 % (t +0,5) | +0,12 % (t +0,3) |

  - Richtung stimmt außer bei Kupfer; **kein Wert mit |t| ≥ 2** → schwaches Signal.
- ⚠ **FX bewusst ohne:** „Real Rate vs Peers“ flog in Modell 24 raus (IC negativ, siehe Niveau-Block).
- **Geprüft von** `check/realzins.js`.


## Eigene Zeilen Silber / Öl / Erdgas / BTC + Aktien-Trend (seit 2026-11-19, Modell 37, VERSION-CHECK-766)

- **Nutzer:** *„Füg bei Silber auch die Industrieindikatoren hinzu aber aus usa … füg die Sachen bei Öl hinzu … Die Vorschläge von Erdgas und btc auch übernehmen. Bei DAX und Aktien kannst du die Sachen auch umsetzen.“*
- **Gemessen** (Ereignisstudie `cal_hist` 2016–2026, Signalrendite, t): Entscheidungen nach Vorlage der Messung (Rückfragen 2026-11-19).

  | Asset | Zeile | Gewicht | Messung | Entscheid |
  |---|---|---|---|---|
  | Silber | US ISM Manufacturing PMI | 0,5 | Beat → Silber **fällt** (1 T t −1,6) | *„Wie gesagt (Beat bullish)“* |
  | Silber | US Industrial Production m/m | 0,5 | Beat → Silber **fällt** (1 T t −2,2) | dito |
  | Öl | Baker Hughes Oil Rig Count | 0,5 | mehr Rigs → Öl fällt (5 T t +2,3) | übernommen |
  | Erdgas | Speicher vs 5-Jahres-Schnitt | fest 0,5 | kein Signal (5 T t −1,3, nur 3 J Kurse) | *„trotzdem“* |
  | BTC | Sentiment-Gesamtwert | fest 0,5 | IC +0,02/+0,06/−0,10 (7/30/90 T) | *„trotzdem“* |
  | Aktien | Trend 1D + 4H | wie Index | – (bestehende Regel) | übernommen |
  | DAX | China / DE-IP | – | DE-IP t +0,1; China Exports t +2,2 | *„Weglassen“* |

- ⚠ **Silber gegen die Messung:** Die Zeilen zählen Beat bullish, obwohl US-Industriedaten Silber über den Zinskanal drücken. Bewusste Nutzerwahl.
- **Erdgas:** Die Speicheränderung der letzten EIA-Woche wird mit dem Schnitt derselben ISO-Woche der fünf Vorjahre verglichen (aus `historyFull`, mind. 4 Jahre). Darunter → +0,5, darüber → −0,5, Abstand < 0,5 bcf → 0.
- **BTC:**
  - `btc_score.json`, vom Workflow mit derselben `scoreReihe()` wie die Seite gerechnet, Standardgewichte 1.
  - ≥ 70 euphorisch → −0,5, ≤ 30 ängstlich → +0,5, so wie die Seite ihre Extreme einordnet.
  - ⚠ In der Stichprobe lief BTC nach ≥ 70 eher besser.
- **Aktien:**
  - Trend 1D und 4H nach derselben Regel wie Indizes.
  - Die 1D-Zeile fehlte, weil die Tageskerzen erst 7 Tage Hoch/Tief hatten (ATR braucht 14). Backfill `backfill-ohlc.yml` um die 13 Aktien ergänzt.
  - 4H im Trend-Schritt, `e4` nur 30 Tage (Feed-Größe).
- **Öl-Terminkurve:** wird nur gesammelt (`oel_kurve.json`: WTI 1./2. Monat, Brent), nicht gewertet.
- **Geprüft von** `check/zusatzzeilen.js`.


## Modell 39 (2026-11-22, VERSION-CHECK-792): Renditen-Deckel überall, Silber invers, Regel je Indikator

- **Nutzer:** *„überall den Score-Einfluss von dem 2-Year, 10-Year Yield auf insgesamt 1“* — Rückfrage: *„Überall 2Y+10Y = 1“*.
  - `DECKEL_ALLE` in `js/score.js`: 2Y + 10Y zusammen höchstens ±1, bei **jedem** Asset.
  - Der 10Y zählt bei Währungen wieder; er ist nicht mehr in `M28_NUR_ANZEIGE`. Damit ist die Modell-28-Entscheidung zurückgenommen.
  - Liegt eine Zeile in zwei Deckeln (FX: 2Y auch in „Rate expectations“ mit dem Yield Gap ≤ 1,25), gilt der stärkste Schnitt.
- **Silber:** Zahnrad Inflation, Interest Rates, Labour Market und Economic Growth = **inverse**, wie beim Dollar umgedreht (`MACRO_DERIVE_RULES.SILVER`).
  - Einmalig gesetzt durch `silberRegeln790`, die Marke `indRules._m790` wird synchronisiert.
  - Eigene Zeile **US ISM Manufacturing PMI**: inverse (Nutzer: *„Den manufacturing inverse den anderen so lassen“*). **US Industrial Production** zählt weiter Beat = bullish.
  - ⚠ ISM steckt doppelt drin: als gespiegelte *Manufacturing PMI* (Gewicht 1) und als eigene Zeile (0,5). Beide zählen invers.
- **China-Block Silber:** NBS Manufacturing PMI + China Industrial Production, je 0,5, Beat = bullish (Nachfrage). Die Zeilen sind asset-eigen und vom Karten-Invers unberührt.
  - Sie stehen unten in Economic Growth, mit gestrichelter Linie abgetrennt (`.ind-china-start`, gilt für jeden China-Block).
  - **Gemessen** (`cal_hist` 2016–2026, Überraschung gegen den Silberkurs, Signalrendite):

    | Zeile | 1 T | 5 T | 20 T |
    |---|---|---|---|
    | NBS PMI | −0,23 % (t −0,9) | +0,62 % (t +1,3) | +1,52 % (t +1,8) |
    | Industrial Production | +0,29 % (t +1,3) | +0,20 % (t +0,4) | −0,86 % (t −0,8) |

  - Ergebnis: kein |t| ≥ 2, Industrial Production ohne erkennbares Signal. Aufgenommen auf Nutzerwahl.
- **Regel je Indikator** (`sym.indRules`, in `ASSET_SYNC_FIELDS`): Im Zahnrad hat jede Karte darunter „Single indicators“ mit der Wahl *Card/Default*, *Bullish* oder *Bearish*.
  - Bei einer gespiegelten Zeile wird statt der Karten-Regel die USD-Zeile gleich oder umgedreht übernommen.
  - Bei einer eigenen Zeile wird sie zustandslos aus Actual/Forecast/Previous neu eingestuft (`indRegelnAnwenden` am Ende von `deriveMacroBiasAll`).
- **Geprüft von** `check/silberregeln.js`, `check/modell28.js`, `check/scorenachrechnung.js`, `check/chinablock.js` und `check/zusatzzeilen.js`.


## Modell 40 (2026-11-22, VERSION-CHECK-799): Global Yields

- **Nutzer:** *„einen neuen Indikator bei Inflation … global yields. Es sollen alle 10y yields der Währungen genommen werden … daraus ein yield … Trend durch einen Daily 90 Ema … überall bei Non fx außer yields … über Ema negativ 0.5“*.
- **Rechnung** (`applyGlobalYieldsFeed`, `js/data-feeds.js`):
  - Durchschnitt der acht 10Y-Renditen aus `bond_data.json` (USD, EUR, GBP, CHF, JPY, CAD, AUD, NZD), je Tag mit dem letzten bekannten Wert jeder Reihe.
  - Erst ab dem Tag, an dem alle acht Reihen Werte haben; heute ab 2026-06-14, 161 Tage.
  - Tagesschluss (bis gestern) gegen EMA 90 des Durchschnitts. Über der EMA → **−0,5**, darunter → **+0,5**, gleich → 0.
  - Feste Punkte (`ind.pkt`), kein Altersabschlag, nicht im 2Y+10Y-Deckel.
- **Wo:** Inflation-Karte jedes Nicht-FX-Assets außer den Yield-Assets, also auch Energie (`globalYieldsGilt`).
  - Die Zeile zählt als eigene Zeile mit natürlicher Richtung „inverse“: Bei Karten mit Regel *same* steht sie unter „Inverse“.
- **Stand 2026-11-21:** Durchschnitt 3,78 %, EMA 3,84 % → +0,5 überall.
- ⚠ **Ohne Messung aufgenommen** (Nutzerwunsch). Die gemeinsame Historie beginnt erst im Juni 2026, ein Backtest ist damit noch nicht sinnvoll.
- **Geprüft von** `check/globalyields.js`: unabhängig aus `bond_data.json` nachgerechnet; die Gegenprobe mit gedrehtem Vorzeichen wird rot.

## Karten-Bias = eigene Kartensumme (seit 2026-11-22, 800)
- Jede Makro-Karte: Bias aus **ihrer eigenen** Summe, Schwelle ±2 — auch gespiegelte Karten auf Non-FX-Assets (same/inverse); die Zeilen werden weiter einzeln gespiegelt
- Ausnahme COT Data (Vorzeichen-Regel)
- Grund: Badge zeigte -3.97 in Neutral-Farbe (SILVER), weil der Bias 1:1 von USD kam. Wächter `check/kartenbias.js`


## Modell 41 (2026-11-22, VERSION-CHECK-808): keine COT-Geisterzeilen

- Assets ohne COT-Bericht (`COT_SYMS`), also Eisenerz, DAX, die 8 Yields und die 13 Aktien, trugen drei **leere** Zeilen: Net Bullish, Net Bearish und WoW Change.
- Diese Zeilen zählten im Teiler mit (`symTrackedCount`) und verdünnten den Score; gemessen bei 23 Assets, z. B. Eisenerz 30 → 27, DAX 25 → 22.
- `applyCotDataFeed` entfernt sie jetzt (Regel „keine Geisterzeile“). Geprüft von `check/chartreihen.js` B.


## Modell 42 (2026-11-22, VERSION-CHECK-810): COT mit dem Trend, Netto nur Anzeige

- **Nutzer:** *„ich möchte praktisch Trends mitnehmen. Das heißt, eine positive Week-over-Week-Änderung bleibt bullish … und auch andersrum … stelle es bitte aktuell auf komplett neutral, sodass man es nur sieht“*.
- **Wochenänderung:**
  - Zählt bei **allen** Assets in Richtung der Änderung, Stufen 3/5/7,5/10 Punkte → 0,75/1,05/1,275/1,35.
  - Modell 28 hatte sie bei den acht Währungen gedreht. Das ist damit zurückgenommen, **gegen die Messung** von 2016–2026 (t −2,1 für die alte Regel mit den Spekulanten).
- **Netto-Positionierung** (Net Bullish/Bearish): nur Anzeige, `SCORE_ZERO`, nicht im Teiler.
- **Offen:** die Regel des Nutzers „ab 3 Wochen Zunahme/Abnahme Effekt 0, danach zählt die neue Richtung“. Siehe Erinnerung in `CLAUDE.md`.
- **Geprüft von** `check/regeln.js` (COT-Tabelle + echte Zeilen), `check/scorenachrechnung.js` und `check/modell28.js`.

## Modell 44 (2026-11-24): COT-Wochenänderung ruht ab der 3. Woche in Folge
- Nutzer (Entwurf 22.11., entschieden 24.11.): *„ab 3 Wochen Zunahme oder Abnahme soll der Score-Effekt erstmal 0 sein; geht es danach eine Woche wieder in eine Richtung, zählt diese“* → *„dann ist die Regel in die andere Richtung“*
- Rückfrage: gilt für die **Wochenänderung**; die drehende Woche zählt nach der **normalen Staffel** (≥ 3/5/7,5/10 Pkt → 0,75/1,05/1,275/1,35)
- Serie = Wochen in Folge, in denen der Long-Anteil in dieselbe Richtung lief (Änderung auf 0,1 Pkt gerundet, „0.0“ unterbricht), aus `COT_DATA.symbols[id].history` (`cotSerie`); ab `COT_SERIE_RUHE` = 3 → 0
- Wochen 1–2 einer Serie zählen wie bisher; Netto-Positionierung bleibt 0 (Anzeige)
- Score-Fenster: Zeile *3rd+ week in a row same direction → 0*; `cotRegelText`; `JR_MODELL_NOTIZ` 44
- Wächter `check/regeln.js` (Tabelle mit Serie + Serie unabhängig aus dem Verlauf nachgerechnet)


## Fairness-Faktor: 4-Stellen-Rundung ist Modell (Nutzer-Entscheidung 2026-11-29)

- `symCmpFactor` rundet auf 4 Stellen. An einer x,x5-Kante kann das den Vergleichs-Score um 0,1 kippen (AAPL/META/TSLA: 9,11 × 0,7958 = 7,2497 → 7,2, ungerundet 7,3). Das bleibt so.
- `check/scorenachrechnung.js` rechnet dieselbe Rundung nach.


## Beweis: Startlast-Optimierung ändert keinen Score, zu keinem Zeitpunkt (834–836)

**Behauptung:** Für jeden App-Zustand Z und jede Uhrzeit t liefert der neue Code bei jeder Score-Rechnung denselben Wert wie der alte Code bei derselben Rechnung zu derselben Uhrzeit t.

**Bausteine (jeder maschinell geprüft):**
- **B1 Uhrfrei:** Die 9 gemerkten Rechnungen (seit Modell 47 + `indStepScaleRoh`, `indStepMag`) (`reiheLuecken`, `indSurpriseScaleRoh`, `mktMovesFor`, `indMarketWeight`, `indCycleDaysCalc`, `indCycleIsGuessRoh`, `adoptChartHist`, `chartHistJson`, `korbReihe`) lesen keine Uhr → `check/zeitfrei.js` (statisch, vor jedem Push).
- **B2 Unveränderlich:** Ihre Eingaben (geteilte `chartHist`-Reihe, `f.historyFull`) sind eingefroren (`Object.freeze`, strict mode). Der Test-Modus protokolliert jeden Schreibversuch, auch verschluckte: 0 → `check/unveraendert.js`.
- **B3 Gleiche Eingabe = gleicher Wert:** Aus B1 + B2 ist jede gemerkte Rechnung eine reine Funktion unveränderlicher Eingaben. Der Merker gibt zu jedem t denselben Wert wie die frische Rechnung.
- **B4 Uhr-Merker:** `mitScoreMerker` und `dashBiasDaten` merken nur innerhalb DERSELBEN Millisekunde von `Date.now()` (`new Date()`/`todayStr` lesen dieselbe Uhr). Ein Treffer = die Rechnung zur selben Uhrzeit t → `check/zeitfrei.js` (Gegenprobe `--gegenprobe-ms`).
- **B5 Awaiting:** `indAwaitingEvent` prüft alle Bedingungen mit frischer Uhr je Indikator, wie vor 834. `awaitingKandidaten` lässt nur Termine weg, die für JEDES t' in [t, t+60 s] die Bedingung `t'−T ≥ Grace` bzw. `t'−T ≤ Max` verfehlen. Damit ist es eine Obermenge, die Reihenfolge bleibt erhalten, außerhalb des Abstands gilt der volle Weg → `check/zeitfrei.js`.
- **B6 Keine Ablaufänderung:** Boot-Bündelung, Journal-Sperre, Zahl der Neuberechnungen und Formeln sind unverändert → `check/scorediff.js` + `check/rules.js` (kein `SCORE_MODEL_VERSION`-Bump nötig).

**Schluss:** Jede Score-Rechnung des neuen Codes ist entweder unverändert (B6), eine reine Funktion unveränderlicher, uhrfreier Eingaben (B1–B3) oder ein Merker-Treffer derselben Millisekunde (B4/B5). In allen drei Fällen ist der Wert gleich dem alten zur selben Uhrzeit. ∎

**Zusätzlich gemessen (keine Beweisbausteine):** 15 Kanten- und 550 zufällige Zeitpunkte, 300 Runden mit echter Uhr, Chromium + WebKit. Alles gleich, ebenso jede beim Start angezeigte Score-Folge.

## Realzins je verknüpfter Währung (seit 2026-11-30, Modell 46, VERSION-CHECK-841)

- **Nutzer:** *„Die Realzinsen sollen immer zu der verknüpften Währung genommen werden … wenn es mit Euro oder JPY verknüpft ist, dann auch von der Währung die Inflationsdaten genommen werden und die Zinsen.“*
- **Quelle je Währung** (`realzinsReihe` in `js/data-feeds.js`, Währung = `macroCcyFor` des Assets):
  - **USD:** Markt-Realzins, US Treasury Par Real Yield 10Y (TIPS), wie seit Modell 36.
  - **Andere Währungen:** 10Y-Staatsanleihe minus CPI (Headline) y/y derselben Währung. Je Tag gilt der an diesem Tag zuletzt veröffentlichte CPI, also keine Vorwegnahme.
  - Für EUR, JPY usw. gibt es keinen frei abrufbaren täglichen Markt-Realzins. Die Rechnung nutzt nur Live-Reihen, die die App ohnehin lädt.
- **Signal, Richtung und Punkte unverändert:** SMA5 gegen SMA21, 3 bp Totzone; steigt = bearish −0,5.
- **Ab Werk betroffen:** DAX (EUR), Nikkei (JPY). Jedes Asset, dessen Verknüpfung umgestellt wird, folgt sofort (`assetCfgApply`).
- **Fehlen Rendite oder CPI:** Die Zeile zählt 0 und zeigt „No data“. Nie wird der US-Wert als Ersatz genommen.
- ⚠ **Unterschied zum USD:** Der berechnete Realzins ist rückblickend (Ist-Inflation), der US-Wert marktbasiert (erwartete Inflation). Ein CPI-Release springt deshalb sichtbar in die Reihe.
- Geprüft von `check/realzins.js` D, Gegenprobe `--gegenprobe-d`.


## Modell 48 (2026-12-04, VERSION-CHECK-854): jedes verknüpfte Asset mit Regel · CAD GDP annualisiert

- **Nutzer:** *„schau ob irgendwo noch die bias Farbe falsch ist und guck ob das dann auch im Score falsch ist“* → Rückfrage → *„Regel 'same' setzen“*.
- **OIL, NATGAS, COPPER, PLATINUM, IRONORE, BTC, SOL, DAX, NIKKEI:** alle vier Makro-Karten `same` (`MACRO_DERIVE_RULES`). Vorher ohne Regel → Zeilen-Bias der Startdaten eingefroren.
- **Dauerregel:** Kein Nicht-FX-Asset mit verknüpfter Währung ohne Regel. Geprüft von `check/zeilenfarbe.js` B.
- **Actual-Farbe = Score-Bias jeder Zeile**, auch Zinsdifferenz/Zinskurve (`check/zeilenfarbe.js` A).
- **CAD GDP = „GDP Growth Rate Annualized“** (hat Prognose; QoQ bei TradingView nie). Wie USD.

## Modell 47 (2026-12-01, VERSION-CHECK-846): Final ersetzt Flash · Schrittgröße ohne Forecast

- **Nutzer:** *„Bei einem Beat ein schlechter Score?“* (JPY Manufacturing PMI −0.49) · *„wenn der actual um 0.2 oder so größer oder kleiner ist dann sollte das weniger impact haben und nicht fast die vollen 0,5“*.
- **Final ersetzt Flash** (`trackIndValues`, `flashFinalHeilen` in `js/main.js`):
  - Bedingung: neue Meldung ≤ 14 Tage nach der letzten · ihr Vorwert = **vorletzter** gemerkter Wert (≠ letzter) · Zyklus der Reihe > 20 Tage.
  - Dann wird der letzte Wert (Flash) **ersetzt**, nicht angehängt. Verglichen wird Final gegen den Vormonat, nie Final gegen Flash.
  - **Reparatur:** Ein schon gespeicherter Verlauf mit Flash + Final (alte Geräte) wird beim nächsten Abgleich bereinigt.
  - **Wochenreihen nie** (Claims: Abstand 7 T., Revisionen können zufällig dem Vorvorwert gleichen).
- **Schrittgröße ohne Forecast** (`indStepMag`/`indStepScale` in `js/score.js`):
  - Nur `stepDriven`-Zeilen ohne Forecast. Faktor = √(|Schritt| / typischer Schritt) und ersetzt die Überraschungsgröße. Er läuft in `indNormFactor` mit Alter und Markteinfluss, Klammer **0,4–1,8**.
  - Schritt = letzte zwei Werte von `valHist`, also derselbe Schritt, aus dem die Richtung kommt.
  - Typischer Schritt = Mittel der |Schritte| der Chart-Historie. Bei Reihen mit Median-Abstand > 20 T. fällt ein Flash weg, dem ≤ 14 T. später der Final folgt.
  - **< 5 Schritte Historie → Faktor 1** (nicht auf dünner Basis raten). Stand 01.12.: die Flash-PMIs haben nur 3–4 Chartpunkte und bleiben bei ×1, bis die Historie reicht.
- Geprüft von `check/flashfinal.js` (Gegenprobe `--gegenprobe`) + `check/scorenachrechnung.js` (unabhängig nachgebaut).

## China-Block neu (seit 2026-12-11, Modell 51, VERSION-CHECK-903)

- **Nutzer:** *„bei nzd maximales Gewicht auf 0,5 und bei silber lass es unverändert und Eisen und Kupfer mach das so wie dein Vorschlag“*. Grundlage: Ereignisstudie `cal_hist` 2016–2026 mit Tageskursen und Prüfung der Verfügbarkeit. Caixin-PMI hat keine Historie, RRR/LPR liefern kaum Signal, bei TSF fehlen Prognosen.

  | Asset | Zeilen (Gewicht) | Summe |
  |---|---|---|
  | AUD | New Yuan Loans 0,5 · Retail Sales 0,5 | 1,0 (unverändert) |
  | NZD | New Yuan Loans 0,25 · Retail Sales 0,25 | 0,5 (neu) |
  | Kupfer | NBS Manufacturing PMI 1,0 · Fixed Asset Investment 0,25 | 1,25 (vorher PMI 0,75 + Loans 0,375 + Retail 0,375) |
  | Eisenerz | Fixed Asset Investment 0,5 · New Yuan Loans 0,5 · NBS Manufacturing PMI 0,5 | 1,5 (neu) |
  | Silber | NBS PMI 0,5 · Industrial Production 0,5 | 1,0 (unverändert) |

- **Neue Reihe** China Fixed Asset Investment = „Fixed Asset Investment (YTD) YoY“ (TV und FF gleich, 112 Termine mit Prognose). Workflow-RULE, `IND_EVENT_MATCHERS`, Feed-Währung CNY. `HIST_REGELN` 2026-12-11 holt die Tiefen-Historie (`historyFull`) einmal neu.
- **Beat = bullish**, unten in Economic Growth, gestrichelt abgetrennt. Asset-eigen, von der Karten-Regel unberührt.
- **Gestrichene China-Zeilen fallen beim Aufbau weg** (`addAssetEigeneInds`: Zeilen mit Feed-Währung, die für das Asset nicht vorgesehen sind).
- Score-Fenster und Kalender-Impact (High je Asset) folgen automatisch aus den Zeilen.
- Geprüft von `check/chinablock.js` A–E, Gegenproben `--gegenprobe` und `--gegenprobe-weg`.


## Modell 54 (2026-12-15, VERSION-CHECK-916): CAD-Rohstoffe = BCPI · Terms of Trade AUD/JPY
- **Nutzer:** *„ersetzt Öl und was dann noch da ist beim CAD, um Rohstoffe zu tracken, durch diesen BCPI und binde den auch so in den Score an, dass er das gleiche Gewicht hat. Nach diesen Terms of Trade auf jeden Fall auch bei JPY rein. Und AUD“*.
- **CAD:** *Crude Oil (EMA20)* (Gewicht 0,5) raus. Neu **Commodity Price Index** (Economic Growth) = BoC BCPI Total, **m/m in %**.
  - Regel wie GDT (`NULLLINIE_RE`): > 0 % bullish, < 0 % bearish, **halbes Gewicht** → max ±0,5 = Höchstwert der alten Ölzeile.
- **Terms of Trade** neu bei **AUD** (RBA H1 `GOPITT`, q/q) und **JPY** (BoJ Exportpreisindex ÷ Importpreisindex, Yen, m/m).
  - Regel wie jede Zeile ohne Prognose: besser/schlechter als der Vorwert, volles Gewicht. NZD unverändert (mit Prognose).
  - **Bleibt so** (Nutzer 2026-12-17 auf die Frage nach der Vorzeichen-Regel: *„JPY nicht umstellen … es kommt ja auf die Entwicklung drauf an“*) — ein weniger starker Rückgang (−2,4 % nach −3,4 %) zählt bullish. Nicht erneut vorschlagen.
- **Nicht getestet** (Nutzer-Entscheid, Aufnahme ohne Messung wie Modell 29).
- Country Profile zeigt Öl weiter als Kurve (nur Anzeige, kein Score).

## Modell 55 (2026-12-15, VERSION-CHECK-917): EUR GDP + Retail Sales EUR/GBP zählen wieder
- **Nutzer:** *„bei Euro das GDP wieder in den Score rein. Retail Sales bei Euro und GBP ebenfalls“*.
- Aus `M28_NUR_ANZEIGE` entfernt: EUR `GDP Growth QoQ`, EUR + GBP `Retail Sales` (YoY seit Modell 53). Regel wie jede Zeile mit Prognose.
- **MPC Vote Split bleibt nur Anzeige** (Nutzer-Entscheid) — aufgeklappt steht klein *„display only, not in the score“* (`nurAnzHw`, main.js; gilt für jede SCORE_ZERO-/M28-Zeile).

## ⚠ Regel: Normalansicht der Makro-Karten = nur Zeilen im Score (Nutzer-Regel 2026-12-15)
- **Nutzer:** *„auf der normalen Ansicht, wo die weniger stehen, [sollen] alle Indikatoren davon auch im Score wirklich drin sein“*. Die Detailansicht (Schalter *Data*) darf mehr zeigen.
- **Keine neue Zeile** über `SCORE_ZERO` oder `M28_NUR_ANZEIGE` (fest „nur Anzeige“). Entweder sie zählt, oder sie steht nur auf der Data-Seite.
- **Offen bei Einführung** (gemessen 2026-12-15, 43 Assets): USD PCE · EUR GDP Growth QoQ, Retail Sales, ZEW · GBP Retail Sales, MPC Vote Split (+ GBYIELD) · COT Net Bullish/Bearish Positioning (20 Assets).
  - Modell 55: EUR GDP + Retail EUR/GBP zählen wieder. **Ausnahme mit Nutzer-Entscheid:** MPC Vote Split (aufgeklappt „display only“). Offen: PCE, ZEW, COT net.
- **Vorübergehend 0 wegen Altersgrenze** (Datenproblem, kein Regelbruch): CHF Employment (Stand 06/2026), CHF Wages (04/2026), JPY Services Inflation (02/2026).
- Wächter: `check/nuranzeige.js` (statisch, Gegenprobe `--gegenprobe`).
