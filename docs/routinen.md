# Routinen (geplante Läufe) — Ablauf

Angelegt 2026-12-17 (938) nach OK des Nutzers (*„mach alles fertig“* auf den Vorschlag mit Limit-Schätzung).
Jede Routine startet eine **frische Sitzung** mit diesem Repo; sie liest diese Datei und arbeitet sie ab.
Zeitfenster abends/nachts bzw. Wochenende (Nutzer: *„nachts oder abends, wo ich es selber nicht mehr brauche“*).

| Routine | Zeit (Europe/Berlin) | Bericht `typ` | Zeitraum |
|---|---|---|---|
| Tagesbericht | Mo–Fr 23:10 | `daily` | Vortagesschluss → heute |
| Wochen-Recap | Sa 08:40 | `weekly` | Mo–Fr der Woche |
| Wochenausblick | Sa 11:40 | `outlook` | nächste Woche |
| Wochenend-Update | So 19:40 | `weekend` | Fr-Schluss → So |

## Immer (alle Routinen)

1. `git pull origin main`. Regeln aus `CLAUDE.md` gelten (UI Englisch, kein Raten, Regel 4).
2. **Recherche:** Feeds (`news_data.json`, `news_archiv.json`, `ff_calendar.json`, `cal_hist/`, `price_data.json`,
   `bond_data.json`, `rate_probabilities.json`) + **WebSearch** (Statements, Pressekonferenzen wörtlich, Pricing in %
   mit Quelle, Markt-Wraps). Feed-Schlagzeilen gegen das Netz prüfen.
3. **Bericht** nach `docs/navigation.md` → *Reports* (Qualitätsregeln, Zahlen nur als Platzhalter `{rel:…}` `{y:…}`
   `{mv:…}` `{h20}`…, Yields-Änderung in % wie TradingView, klassische Marktsprache, Quellen je Zeile).
   Vorlage: `reports/entwurf/2026-12-17-daily.json`. Entwurf nach `reports/entwurf/<id>.json`, bauen mit
   `node tools/bericht.mjs reports/entwurf/<id>.json` (bricht ohne Beleg ab → Beleg suchen, nie Zeile erfinden).
4. **Prüfen:** `node check/all.js --static` und `node check/all.js --nur berichte,markerebenen`. Rot → beheben.
5. **Commit + Push auf `main`** (Commit-Footer wie in den bisherigen Commits). Kein VERSION-CHECK nötig, solange
   `index.html` unverändert bleibt.
6. Am Ende eine **kurze** Zusammenfassung (was gebaut, was fehlte, welche Quelle fehlte).

## Nur Tagesbericht (Mo–Fr)

- **Detail-Marker des Tages:** Eintrag in `markers/spec/detail.json` (Format im Kopf von `tools/marker_detail.py`):
  Gruppen `fx` `risk` `met` `en` `cry` `yld` **an jedem Handelstag** (Nutzer: *„für jeden Tag einen Marker bei jedem
  Asset“*), dazu Einzel-Marker `s` für eigene Nachrichten (RBA-Chefin spricht + AUD bewegt sich stark).
  Max **2 je Asset und Tag**. Kein Auslöser belegt → *„No single headline found — moved with its group“*, Quelle
  *TradingView price data*. Dann `python3 tools/marker_detail.py && node tools/marker.mjs`.
- **Zentralbank-Vorschläge:** Gab es seit dem letzten Lauf einen Entscheid/eine Pressekonferenz, je Bank
  `sitzung` + `vorschlaege` im Entwurf (siehe *Vorschläge für die Central-bank-Karte* in `docs/navigation.md`).

## Nur Samstag (Recap 08:40)

- **Mittel-/Grob-Marker** pflegen: `markers/spec/phasen.json` — mittlere Stufe etwa alle 4 Handelstage
  (Wendetag mit Beleg), grobe Phase, wenn eine Bewegung über ≥ 5 Tage endet oder dreht. Richtung wird gemessen.
  Dann `python3 tools/marker_phasen.py && node tools/marker.mjs`.
- Keine Trade-Setups im Rückblick (Rückschau-Verzerrung).

## Nur Samstag (Ausblick 11:40) und Sonntag

- Ausblick: High-Impact-Termine der Woche, Pricing je Notenbank in %, **Trade-Setups** mit Trigger, Bestätigung,
  Invalidierung (Pflicht), Continuation-Kriterien.
- Sonntag: Was sich am Wochenende getan hat und ob es den Ausblick ändert (Verweis auf den Samstag-Ausblick).

## Kosten (Limit)

Ein Lauf ≈ ein Bericht wie am 17.12.: 15–30 Websuchen + Bau + Checks. 7 Läufe je Woche. Modell **Sonnet**
(spart Limit). Den echten Verbrauch beim ersten Lauf ablesen und hier eintragen.
