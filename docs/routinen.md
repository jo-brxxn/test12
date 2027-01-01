# Routinen (geplante Läufe) — Ablauf

Angelegt 2026-12-17 (938) nach OK des Nutzers (*„mach alles fertig“* auf den Vorschlag mit Limit-Schätzung).
Jede Routine startet eine **frische Sitzung** mit diesem Repo; sie liest diese Datei und arbeitet sie ab.

**Aufbau seit 951 (2026-12-19) — Steuer-Sitzung:** die ersten Läufe (18./19.12.) liefen OHNE angehängtes Repo
(Anlegen per Tool hat keine Repo-Auswahl, `add_repo` fehlt in Routinen-Sitzungen) → jeder Push **403**, ≈ 9,50 $ verbrannt.
Jetzt: jede Routine schickt ihren Auftrag (`ROUTINE:` / `TITLE:` / `MODEL:` / `PROMPT:`) an die Steuer-Sitzung
**„FX Analyst Pro – Routine host“** (`session_01LVyENr3zT3PGqKvHqupmM1`, Haiku, Repo als Quelle); die startet je Lauf eine
**frische Arbeits-Sitzung** mit `source_url` = dieses Repo (Push getestet: Test-Branch gepusht). Arbeits-Modell: **Opus**
(`MODEL:`-Zeile in jeder Routine; Wechsel auf Sonnet = Nutzer-Entscheid offen). Push-Fehler → Mitteilung ans Handy.
**Stiller Ausfall** (Host weg/archiviert → keine Routine, keine Meldung): `tools/feed-status.mjs` Feed `routinen` prüft je
Berichtsart den letzten geplanten Lauf + 3 h gegen `reports/index.json` → in der App *n data feeds behind*.
⚠ Prompts der Routinen lassen sich nur aus der Host-Sitzung ändern (nicht aus der Hauptsitzung); Host-Anweisungen
stehen nur in seiner ersten Nachricht — bei Verhaltensfehlern dort neu setzen.
Neue Routinen: `trig_01PputBC8yYRtBa2pAAdwRKJ` (daily), `trig_01YAmHZdiKVMcxt96VgjFt7v` (recap), `trig_013x8xwtTykq9WT4yZF4ADXR`
(outlook), `trig_01QQZ9un446kgMFYvSuftE7z` (weekend); die vier alten sind deaktiviert. ⚠ Steuer-Sitzung nie archivieren.
Zeitfenster abends/nachts bzw. Wochenende (Nutzer: *„nachts oder abends, wo ich es selber nicht mehr brauche“*).

| Routine | Zeit (Europe/Berlin) | Bericht `typ` | Zeitraum |
|---|---|---|---|
| Tagesbericht | Mo–Fr 23:10 | `daily` | Vortagesschluss → heute |
| Wochen-Recap | Sa 08:40 | `weekly` | Mo–Fr der Woche |
| Wochenausblick | Sa 11:40 | `outlook` | nächste Woche |
| Wochenend-Update | So 19:40 | `weekend` | Fr-Schluss → So |

## Immer (alle Routinen)

0. **Modell prüfen (951, Nutzer: Berichte auf Opus):** `mcp__claude-code-remote__get_session` ohne `session_id` →
   `session_context.model` bzw. `external_metadata.last_served_model`. Kein Opus (`claude-opus-…`) → kurze Mitteilung
   (PushNotification, Deutsch): *„Routine <Name> läuft auf <Modell> statt Opus“* und **abbrechen**, nichts bauen.
   Grund: fehlt dem Host die `MODEL:`-Zeile, erbt die Arbeits-Sitzung sein Modell (Haiku).
1. `git pull origin main`. Regeln aus `CLAUDE.md` gelten (UI Englisch, kein Raten, Regel 4).
2. **Recherche:** Feeds (`news_data.json`, `news_archiv.json`, `ff_calendar.json`, `cal_hist/`, `price_data.json`,
   `bond_data.json`, `rate_probabilities.json`) + **WebSearch** (Statements, Pressekonferenzen wörtlich, Pricing in %
   mit Quelle, Markt-Wraps). Feed-Schlagzeilen gegen das Netz prüfen.
   **Politische Entscheidungen (Zölle, Sanktionen, Angriffe) direkt vor dem Bau gegen die neuesten Schlagzeilen prüfen**
   — Drohung ≠ Beschluss (31.12.2026: Bericht nannte 50 % Kanada-Autozoll, beschlossen wurden spät am Abend 35 %).
3. **Bericht** nach `docs/navigation.md` → *Reports* (Qualitätsregeln, Zahlen nur als Platzhalter `{rel:…}` `{y:…}`
   `{mv:…}` `{h20}`…, Yields-Änderung in % wie TradingView, klassische Marktsprache, Quellen je Zeile).
   Vorlage: `reports/entwurf/2026-12-17-daily.json`. Entwurf nach `reports/entwurf/<id>.json`, bauen mit
   `node tools/bericht.mjs reports/entwurf/<id>.json` (bricht ohne Beleg ab → Beleg suchen, nie Zeile erfinden).
   Baut seit 942 auch **`reports/<id>.pdf`** (A4, Logo je Seite). Exit 2 = PDF fehlt → `node tools/bericht-pdf.mjs <id>`
   erneut; die PDF gehört in denselben Commit.
4. **Prüfen:** `node check/all.js --static` und `node check/all.js --nur berichte,markerebenen`. Rot → beheben.
5. **Commit + Push auf `main`** (Commit-Footer wie in den bisherigen Commits). Kein VERSION-CHECK nötig, solange
   `index.html` unverändert bleibt.
6. Am Ende eine **kurze** Zusammenfassung (was gebaut, was fehlte, welche Quelle fehlte).
7. **Feedback (950):** `feedback.json` pflegen — neue Schwächen/Datenlücken/Entscheidungen, die beim Lauf auffielen, als Punkt
   (`art` decision|weakness|data, `prio`, `titel`, 1–8 Stichpunkte ≤ 160 Zeichen, optional `ziel` {sym}|{tab}); Erledigtes auf
   `"status":"done"` + `erledigt` (Datum, kurz was). `stand` = heute. Nichts Ausgedachtes: nur Gemessenes/Belegtes.
   `check/feedback.js` (S rot nach 8 Tagen ohne Pflege). Gleicher Commit wie der Bericht.

## Nur Tagesbericht (Mo–Fr)

- **Detail-Marker des Tages:** Eintrag in `markers/spec/detail.json` (Format im Kopf von `tools/marker_detail.py`):
  Gruppen `fx` `risk` `met` `en` `cry` `yld` **an jedem Handelstag** (Nutzer: *„für jeden Tag einen Marker bei jedem
  Asset“*), dazu Einzel-Marker `s` für eigene Nachrichten (RBA-Chefin spricht + AUD bewegt sich stark).
  Max **2 je Asset und Tag**. Kein Auslöser belegt → *„No single headline found — moved with its group“*, Quelle
  *TradingView price data*. Dann `python3 tools/marker_detail.py && node tools/marker.mjs`.
- **Zentralbank-Vorschläge:** Gab es seit dem letzten Lauf einen Entscheid/eine Pressekonferenz, je Bank
  `sitzung` + `vorschlaege` im Entwurf (siehe *Vorschläge für die Central-bank-Karte* in `docs/navigation.md`).
  **Seit 944 auch Protokolle (Minutes/Accounts) und Reden** von Stimmberechtigten: eigener Block `bank: "<Bank> speakers"`
  bzw. `"<Bank> minutes"`, `sitzung` = Tag des letzten Entscheids, 1–3 Punkte. `tools/bericht.mjs` schreibt danach
  `zb_vorschlaege.json` neu — die Datei gehört in denselben Commit.

- **KI-Lage (947):** `ki_lage.json` neu schreiben — `stand` = heute, `markt` 3–5 Punkte *What stands out* (aus Score-Ranking,
  `ueberraschungen.json`, `feed_status.json`, Bericht des Tages), `wirtschaft` je Währung `infl`/`lab`/`eco` = eine Zeile aus den
  Indikator-Richtungen der Säule. **Keine Ziffern** (`check/kilage.js` Z). Gleicher Commit wie der Bericht.
- **Earnings (946):** Hatte eine der 24 Aktien seit dem letzten Lauf Zahlen (`stock_data.json` `naechsteZahlen` ≤ heute), Eintrag in
  `earnings_notes.json` erneuern: `q`, `ende`, `datum`, 3–5 Punkte (Guidance, Treiber, Risiken), **2 Quellen** (Pressemitteilung/SEC +
  ein Bericht) mit Datum. Widersprüchliches nur aus einer Quelle weglassen. `check/earnings.js` S wird sonst rot.
- **Feed-Status lesen:** `feed_status.json` — rote Feeds im Bericht unter *Data notes* nennen; fehlt ein Actual eines High-Impact-
  Termins, NICHT schätzen.

## Nur Samstag (Recap 08:40)

- **Mittel-Marker = festes Raster** (940, Nutzer: *„Such dir ein Intervall aus … es muss Sinn machen“*): Blöcke à
  **4 Handelstage** (FX-Kalender = Tage der EUR-Reihe in `price_data.json`), Anker **Mo 14.09.2026**, je Block ein
  Eintrag je Gruppe `fx` `risk` `met` `en` `cry` `yld` mit `d` = erster, `bis` = letzter Blocktag, `st:"mittel"`.
  Richtung misst `tools/marker_phasen.py` ab dem **Vortagesschluss** über den Block (Schwellen: fx 0,3 · risk/met 1 ·
  en 1,5 · cry 2 · yld 5 bp). Text = Ursache des Blocks mit Quelle; nichts belegt → *„No single headline found —
  moved with its group“*. Zuletzt gebaut: 17.–22.12.; nächster Block: **23.–29.12.** (23., 24., 28., 29.) usw. — die Samstag-Routine schließt jeden
  Block ab, der in der Woche voll geworden ist. Nachträglich fehlende Tage/Blöcke darf jede Routine ergänzen.
- **Grob-Phase**, wenn eine Bewegung über ≥ 5 Tage endet oder dreht (Wendepunkt, `bis`). Danach
  `python3 tools/marker_phasen.py && node tools/marker.mjs`.
- Keine Trade-Setups im Rückblick (Rückschau-Verzerrung).

## Nur Samstag (Ausblick 11:40) und Sonntag

- Ausblick: High-Impact-Termine der Woche, Pricing je Notenbank in %, **Trade-Setups** mit Trigger, Bestätigung,
  Invalidierung (Pflicht), Continuation-Kriterien.
- Sonntag: Was sich am Wochenende getan hat und ob es den Ausblick ändert (Verweis auf den Samstag-Ausblick).

## Backfill (940)

Wochenberichte rückwirkend **14.09.–04.12.2026** (12 Stück, `reports/2026-09-19-weekly` … `2026-12-05-weekly`), dazu
der vorhandene 07.–11.12. Kein Tagesbericht-Backfill: die Tage stehen als Detail-Marker (26.11.–17.12.) im Chart, ein
Tagesbericht im Nachhinein bringt dazu wenig. Ältere Wochen bei Bedarf im selben Format nachtragen.

## Kosten (Limit)

Ein Lauf ≈ ein Bericht wie am 17.12.: 15–30 Websuchen + Bau + Checks. 7 Läufe je Woche. Modell **Sonnet**
(spart Limit). Den echten Verbrauch beim ersten Lauf ablesen und hier eintragen.
