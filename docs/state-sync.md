# Cross-Device-Sync für persistierten State

Referenziert von `CLAUDE.md` — dortige Kernregel: **jeder neue Zustand, den
ein Nutzer ändern kann und der erhalten bleiben soll, muss geräteübergreifend
synchronisiert werden**, nicht nur in `localStorage` abgelegt werden. (Genau
dieser Fehler ist bei `tabStacks` einmal passiert: nur localStorage → kam
nicht auf anderen Geräten an.)

## Supabase-Backup (seit 2026-12-19)

- Tabelle `fx_sync_backup` (`snap_date`, `id`, `data`, `src_updated_at`): Tageskopie von `fx_sync`, **14 Tage**.
- `pg_cron`-Job `fx-sync-daily-backup` `7 3 * * *` UTC ruft `public.fx_sync_snapshot()` (security definer):
  Kopie, alte Kopien weg, `fx_alert_log` > 7 Tage weg (der Workflow räumt nur auf, wenn ein Alarm fällig ist).
- RLS an, **keine Policy** → App-Schlüssel (anon) kommt nicht dran; Lesen nur über Dashboard/SQL.
- Wiederherstellen: `update fx_sync set data=b.data from fx_sync_backup b where b.snap_date='YYYY-MM-DD' and fx_sync.id=b.id;`
  — danach auf jedem Gerät neu laden, sonst schreibt ein offenes Gerät den alten Stand zurück.

## Beim Anlegen von neuem persistentem State IMMER prüfen/anbinden

1. **Gehört es in `snap()`?** `snap()` (≈ Zeile 2855) serialisiert den Kern-State
   und wird für Speichern, Undo UND Cloud-Sync genutzt. Wenn der State ins
   Undo/in den normalen Save gehört → Feld zu `snap()` UND `applySnap()`
   hinzufügen. Fertig (Sync läuft dann automatisch mit).

2. **Soll es NICHT ins Undo (UI-Präferenz, Flags)?** Dann nach dem Muster von
   `greenDismissed` / `tabStacks` anbinden — alle vier Stellen:
   - **`cloudPush`** (≈ 3049): `data.<feld>=<feld>;`
   - **`cloudPull`** (≈ 3093): `if(cd.<feld>){<feld>=cd.<feld>; localStorage.setItem(...); <neu rendern>;}`
   - **Save-Funktion des Felds**: `localStorage.setItem('fxpro_updated', new Date().toISOString());`
     und `cloudAutoSync();` aufrufen, damit die Änderung als neue Version in die
     Cloud geht. (Die *Default*-Anlage bleibt rein lokal, ohne Sync-Anstoß.)
   - **`exportData`** (≈ 2989) und **`importData`** (≈ 2993): Feld mit
     exportieren bzw. beim Import anwenden.

Der Sync vergleicht Versionen über `fxpro_updated` (Gleichheits-Check gegen
`fxpro_cloud_seen`). Wenn eine Änderung `fxpro_updated` nicht bumpt, propagiert
sie NICHT — deshalb in der Save-Funktion bumpen.

Nach diesem Muster angebundene Felder: `greenDismissed`, `tabStacks`,
`compactLevel` (+Legacy-Boolean `compactView`), `pinEnabled`, `designHue`
(Designer/🎨: null = Auto-Risk-Sentiment-Färbung der Aurora, Zahl 0–360 =
Nutzer-Farbton; beim Pull `!==undefined`-Check, damit auch "zurück auf
Auto" = null ankommt), `setupKlasse` (Set-ups-Filter je Asset-Klasse, `'stock'`/`'yield'`…, `fxpro_setup_klasse`, seit 2026-11-15; `setupYieldsOnly` als Alias), `dashMktWahl` (Market overview: Watchlist an/aus + eigene Assets, `fxpro_dash_mkt`, seit 779), `dashBiasKat`/`dashPerfKat` (Kategorie-Filter der Dashboard-Karten Bias scores / Performance, `'ALL'`/`'fx'`/`'stock'`…, `fxpro_dash_bias_kat`/`fxpro_dash_perf_kat`, seit 2026-11-15), `setupCcyFilter`/`setupFxOnly`
(Set-ups-Waehrungsfilter/FX-Quick-Filter), `calHighOnly`/`calCcyFilter`
(Kalender-Filter), `abTrendLinien` (EMA20-Linien 1D/4H im Price-Chart,
`'d,h'`, seit 2026-09-25), `pxChartTyp` (Candles | Line fuer ALLE
Preis-Charts, `'candle'`/`'line'`, seit 2026-09-26), `pkMarkenAn` (Release-Pfeile der Price-Karte an/aus, `fxpro_pk_marken`, seit 2026-11-01), `chartsQuelle` (gewähltes Asset/Paar der Seite Insights → Charts, `fxpro_charts_q`, seit 2026-11-28, 827), `cotVsPrice` (Kurslinie im
COT-Verlauf an/aus, seit 2026-09-27), `telegramEnabled`,
`newsSeenTs`, `calStartSeen` (seit 926: Marke des Start-Fensters *New releases* = jüngster Release beim letzten Aufgehen, ISO/UTC, `fxpro_calstart_seen`, gleicher Weg wie `newsSeenTs`, Übernahme nur wenn jünger), `zbQuittung` (seit 2026-10-27, läuft über `snap()`/`applySnap()` + `neueFelderBehalten()`: je Bank-Währung das Datum der Sitzung, deren roter Banner auf der Zentralbank-Karte weggeklickt wurde, `{USD:'2026-10-28'}`, bereinigt über `zbQuittungRein()`), `bsGewichte` (seit 2026-11-14, VERSION-CHECK-723, gleicher Weg wie `zbEntscheid`: Gewichte der Komponenten im BTC-Sentiment-Score, `{mvrv:2}`, fehlend = 1, bereinigt ueber `bsGewichteRein()`; Zeitfenster/Backtest-Einstellungen des Fensters sind bewusst nur Sitzung), `zbEntscheid` (seit 2026-10-27, VERSION-CHECK-645, gleicher Weg: je Bank-Währung und Sitzung der von Hand gewählte Zinsentscheid in Prozentpunkten, `{USD:{'2026-09-16':0.25}}`, überschreibt den Feed-Wert; gleich dem Feed = kein Eintrag; bereinigt über `zbEntscheidRein()`), `kontextSlots` (seit 2026-10-11: je Asset die drei Kontext-Charts, `{EUR:[null,'p:GOLD',null]}`, `fxpro_kontext_slots`), `denseMode` (seit 2026-10-11 dreiwertig: `'auto'`/`true`/`false`, gespeichert `auto`/`1`/`0`, `normDense()` nimmt alte Booleans an), `fxTheme` (seit 2026-10-24 nur `''` = Terminal Pro oder `'midnight'`; Altwerte über `normFxTheme()` migriert — dieselbe Liste in der Frueh-Weiche im `<head>`), ~~`appBg`~~ (Hintergrund-Wahl, entfernt 2026-10-24 — wird weder gesendet noch gelesen), `appHgKl`, `appHgKd` (seit 2026-12-11, VERSION-CHECK-887/889/892, gleicher Weg wie `fxTheme`: Farbpaare zum Ausprobieren [Seitengrund, Karte], Zahl 0 = bisheriger Stand, 1-30 = `window.HG_PAL` (EINE Liste in der Frueh-Weiche im `<head>`): `appHgKl` Paar nur Light (`fxpro_hgkl`), `appHgKd` nur Dark (`fxpro_hgkd`); `appHg` (kraeftiger Hintergrund, 889) entfallen, `fxpro_hg` wird beim Start geloescht; Waechter `check/hintergrund.js`), `assetAnimEnabled` (und die drei weiteren
Animations-Schalter aus demselben Vier-Schalter-Satz), `econThesen` (Thesen der Economy Map, seit 2026-11-21, 784: über `snap()`/`applySnap()` + `neueFelderBehalten()`; Abgleich je These die jüngere Änderung `t`, `econVereinen` in `js/wirtschaft.js`; Löschen = Grabstein `{del:1,t}` (gewinnt bei Gleichstand, 1 Jahr), Inhalt in den Papierkorb `econth`; gewählte These/Gruppe/Verknüpfen-Modus nur Sitzung), `gameplans` (Gameplan je Asset, seit 2026-11-16, 737: über `snap()`/`applySnap()` + `neueFelderBehalten()`; beim Cloud-Abgleich je Asset die jüngere Änderung, `gpVereinen` in `js/gameplan.js`; gewähltes Asset/aufgeklappte Leiste nur Sitzung), `dashboards`/
`activeDashId` (siehe `docs/navigation.md`, Mehrfach-Dashboards — laufen
über `snap()`/`applySnap()`, kein manuelles Wiring nötig). Details/
Fundgeschichte einzelner Felder ggf. in `docs/CHANGELOG.md` nachschlagen.

**Bewusst NICHT synchronisiert (nur Sitzung):** `abCalSicht` (Kalender-Karte
Month | Past) und `calpRange` (Zeitfilter der Past-Liste) - die Karte startet
immer im Monat, die Liste immer bei 2W, wie `cotHistRange`. Ebenso die **gezogenen Zeitspannen** (`abZoom`, `histZoom`, `mkZoom`, CUSTOM per Ziehen, seit 2026-10-20: ein Blick bis zum × oder Neuladen), das **Chart-Fenster des Country profile** (`cpfListe`, `cpfRange`, seit 2026-10-25: Ansicht bis zum Neuladen) und
die **Price-Karte** (gewählter Tag, Hinzufügen-Modus, Vergleichs-Kurse je Asset und ihre Skala, seit 2026-11-01 — wie die Auswahl in Data) und
`trendsFokus` (eigene Linienwahl im Trends-Fokus, seit 592): per Rueckfrage
festgelegt "die Auswahl gilt bis zum Neuladen, wie andere Ansichtswahlen" -
nach dem Neuladen wieder die 3 staerksten + 3 schwaechsten. Wird daraus je
eine Praeferenz, die bleiben soll, gilt das Vier-Ecken-Muster oben.

## Sonderfall `scoreHist`: Merge statt Overwrite

**`scoreHist` (Score-Verlauf für Trends/History, Stand 2026-07-20) ist ein
Sonderfall des Musters:** normalerweise gewinnt beim Pull einfach der
Cloud-Stand (`cd.<feld>` übernehmen). Bei `scoreHist` würde das aber Historie
LÖSCHEN, weil zwei Geräte typischerweise DISJUNKTE Tage angesammelt haben
(jedes Gerät schreibt nur Tage, an denen es tatsächlich offen war) — ein
simples Overwrite hätte genau den gemeldeten Bug verursacht (Handy nur 2 Tage
Historie, obwohl das iPad viel mehr hatte). Deshalb **`mergeScoreHist(base,
override)`** (bei `SCOREHIST_KEY`, ≈ Zeile 8688): vereinigt beide Objekte je
Symbol nach Datum, `override` gewinnt nur bei einer echten Datums-Kollision
(typischerweise "heute", falls beide Geräte am selben Tag schon einen
Eintrag geschrieben haben — dann gewinnt der lokale, weil der gerade frisch
per Live-Feed korrigiert wurde). Bei künftigen `scoreHist`-artigen Feldern
(Log/Historie, die auf mehreren Geräten UNABHÄNGIG voneinander waechst)
immer prüfen, ob ein Merge statt Overwrite nötig ist, statt blind dem
Standard-Muster zu folgen. Die Save-Funktion ist hier `recordScoreHist()`
selbst (nicht `save()`, da `scoreHist` bewusst außerhalb von `snap()` liegt
und `save()`s eigener Change-Diff es daher nicht automatisch erkennt) —
bumpt `fxpro_updated`+ruft `cloudAutoSync()` selbst auf, wenn sich etwas
geändert hat.

## Sonderfall `scoreJournal` (Score-Journal, seit 2026-09-26): Merge + Kette

Dritter Fall der Art, vor der der `scoreHist`-Abschnitt warnt. `scoreJournal`
(`js/journal.js`, Schlüssel `fxpro_scorejournal`) liegt bewusst **außerhalb**
von `snap()` (Undo darf das Protokoll nicht zurücknehmen) und ist an allen vier
Stellen angebunden: `cloudPush` (`data.scoreJournal`), `cloudPull` und
`importData` (`jrUebernehmen()`), `exportData`. Die Save-Funktion ist
`jrErfassen()` in `recordScoreHist()` — bumpt `fxpro_updated` und ruft
`cloudAutoSync()` über `recordScoreHist()` mit auf.

Merge-Regeln (`mergeScoreJournal`):
- **Läufe:** Vereinigung nach `id` — zwei Geräte zeichnen disjunkte Zeiten auf.
- **Basis je Asset:** die JÜNGERE gewinnt. Sie MUSS mitsynchronisiert werden,
  sonst zerlegt ein Gerät die nächste Änderung gegen seinen eigenen, älteren
  Stand und zählt Bewegungen doppelt, die das andere schon aufgezeichnet hat.
- **Doppelte Aufzeichnung** (beide Geräte gleichzeitig offen) löst die
  Anzeige, nicht der Merge: `jrKette()` nimmt vom jüngsten Eintrag rückwärts
  immer den nächsten, der VOR dem Beginn des späteren endet. Ein Eintrag
  bekommt nie eine Zeit vor seiner Basis (Uhren zweier Geräte weichen ab).
- `offen` (wann die App je Tag offen war): frühester Beginn, spätestes Ende.
  `seit` (erster Schnappschuss überhaupt): Minimum.

Geprüft von `check/journal.js` (Stufe F: drei Läufe zweier Geräte, jüngere
Basis, Kette = +1,0 ohne Doppelzählung; Stufe H: alle vier Anbindungen).

## Sonderfall `tradeJournal` (Trading Journal, seit 2026-10-24): Merge + Grabstein

Vierter Fall der Art. `trades` (`js/trades.js`, Schlüssel `fxpro_trades`) liegt
außerhalb von `snap()` (Undo nimmt keinen Trade zurück), angebunden an allen
vier Stellen: `cloudPush`/`exportData` (`data.tradeJournal`), `cloudPull`/
`importData` (`tjUebernehmen()`). Save-Funktion `tjSpeichern()` bumpt
`fxpro_updated` + `markPrefEdit()` + `cloudAutoSync()`.
- **Merge** (`mergeTrades`): Vereinigung nach `id`, bei Kollision gewinnt das jüngere `up`.
- **Löschen = Grabstein** (`{id,del:true,up}`), nie Entfernen — sonst bringt der nächste Merge den Trade vom anderen Gerät zurück.
- Angezeigter Monat (`tjMonat`) bewusst nur Sitzung.
- Seit 628 zusätzlich `w0`/`w1` (Zeitspanne des Positions-Werkzeugs, Datum). Seit 627 je Trade `st` (`open`/`closed`), `cd`/`ct` (Schluss) — dieselbe Zeile, derselbe Merge; alte Einträge ohne `st` gelten als geschlossen.
- **Sicherung (seit 627, `check/trades.js`):** `cloudPull` ruft `tjUebernehmen()` IMMER (auch ohne Feld) und lädt hoch, wenn der Cloud eigene Trades fehlen (`tjFehlt`, wie `prefPending`). Vor jedem Schreiben/Upload/Export Vereinigung mit localStorage (`tjVonPlatte`), `storage`-Ereignis. Sichtbarer Cloud-Stand + Wiederholung alle 15 s (`fxpro_trades_cloud`/`fxpro_trades_cloud_err`, beide nur lokal).
- ⚠ Muster für jedes künftige Log-Feld dieser Art: ein Pull, der vereinigt, MUSS hochladen, wenn das Ergebnis mehr enthält als die Cloud — sonst bleibt der Rest nur lokal.

## Notizen seit 2026-11-17 (VERSION-CHECK-755): nur Pinned notes + History, Bank, Chart

Nutzer-Regel: *„Es soll nur noch Notizen in pinned Notes, gameplan geben und die werden dort in den historys gespeichert. Und im Papierkorb soll alles reinkommen was auf der Webseite gelöscht wird.“*

- **Archiv weg:** keine Ordner, keine Beispielnotizen, kein Quick capture. Menüpunkt `notes` = **Trash**-Seite (`renderResearch()`).
- **Was bleibt in `research.notes`:** `pin`, `cb` (Bank), `pm`/Tag `chart` (Price-Karte) oder `hist` (entpinnt = History der Pinned notes).
  - Alles andere räumt `seedAssetBehaviorNotes()` bei JEDEM Laden/Abgleich in den Papierkorb, mit Lösch-Marker `n:<id>`.
  - Grund: Ein altes Gerät brächte die Notiz sonst per Abgleich zurück.
- **Entpinnen:** setzt `n.hist` (ISO-Zeit), Anpinnen löscht `n.hist`. History-Fenster `mPinHist`.
  - ⚠ Für JEDEN Weg über `notizHistStempel()`: Karten-Knopf, Haken im Notizfenster, neue Notiz ohne Pin.
  - 758: Der Haken setzte keinen Stempel, die Notiz landete beim nächsten Laden im Trash.
- **Wiederherstellen aus dem Trash:** Eine normale Notiz kommt als **Pinned note** zurück.
- **Angepinnte Beispielnotiz** (`seedNoteFlags[sid].pin`): wird einmal zur eigenen Notiz `pin_<sid>`.
  - Feste Id → zwei Geräte erzeugen dieselbe.
  - Passiert in `seedPinsUmwandeln()` und auch in `applySeedNoteFlags()`, weil die Schalter beim Laden erst danach ankommen.
- **Papierkorb:** `research.trash`, 30 Tage (`TRASH_TTL_MS`). Allgemein über `trashAblegen(kind,data)`. **Jeder neue Löschweg legt dort ab** (Nutzer-Regel 2026-11-17: *„im Papierkorb soll alles reinkommen was auf der Webseite gelöscht wird“*). Arten: `note`, `gphist`, `trade`, `calev` (nur eigene, nicht Feed), `pair`, `watch`, `palert`, `ealert`, `sym`, `rub`, `ind`, `widget`. Zurück über `trashZurueck()`. Geprüft von `check/papierkorb.js`.
- **Zeitleisten-Notizen (871):** `gameplans[id].n = [{id, d, tm, ev, ek, ccy, tx, tg, u}]`, Löschen = Grabstein `{id,u,del:1}` (120 Tage), Abgleich **vereinigt** je Notiz (jüngeres `u`, Gleichstand → gelöscht, `notizVereinen`). Notizen ändern **nicht** `g.t` (eine Notiz überstimmt keine fremde These). Gleiche Notiz/gleiches Event überschrieben → alter Text als History-Eintrag `{…, nz:{d,tm,ev,tx}}`. Telegram = `eventAlerts`-Eintrag `{id:'gpn_<id>_<datumzeit>', kind:'gp', ffDay, evName, evCcy, evDate}`. Papierkorb-Art `gpnotiz`.
- **Telegram-Schalter (871):** `tgArten = {morning, weekly, own, price, flip}` — localStorage `fxpro_tg_arten`, Cloud `data.tgArten` (Push/Pull mit prefPending, Export/Import); `telegramEnabled` = „irgendeiner an“ für alte Clients. Stand ohne `tgArten` → alle fünf folgen `telegramEnabled`. Workflows lesen je Art.
- **Gameplan-History (756):** `gameplans[id].h = [{id, at, u, b, th, en, br}]`.
  - Löschen = Grabstein `{id, at, u, del:1}`, der Inhalt geht in den Papierkorb (`kind 'gphist'`).
  - `gpVereinen` vereinigt `h` je Id; die jüngere Änderung `u` gewinnt, bei Gleichstand der Grabstein.
  - `gpKopie` (Trade) ohne `h`.
  - Geprüft von `check/gphistory.js`.
- **Geprüft von:** `check/notizen.js`, `check/geloescht.js`.

## Zentralbank-Notizen (seit 2026-10-27): KEINE eigene Speicherform

**Gleiches Muster seit 2026-11-01: eigene Pfeile der Price-Karte** (`js/preiskarte.js`) = Notizen mit `pm = {a: Asset, d: Tag}`, Titel = Text, `bias`, `tags:['chart']`, ohne `asset`/`fids`. Löschen wie `resNoteToTrash` (Papierkorb + aus der Liste; Marker setzt `snap()`).

Die Notizen der Zentralbank-Karte (`js/zentralbank.js`) sind ganz normale
Einträge in `research.notes` mit einem Feld `cb = {b: Bank-Währung, s: 'infl'|'arb'|'wirt'|'allg', m: Sitzungsdatum}` (`'allg'` = General, seit 644; eine ältere App-Version blendet solche Notizen nur aus, der Abgleich nach `id` behält sie)
(ohne `asset`/`fids`, erscheinen also in keiner Asset-Ordneransicht, aber in der
globalen Suche). Damit gelten Merge nach `id`, `navigator.locks`, Drei-Wege-Abgleich
und Papierkorb unverändert. Gespeichert wird der Bias in der Sicht der
**Bank-Währung**; die Sicht eines verknüpften Assets (Asset-Regel `inverse`)
entsteht nur beim Anzeigen/Eingeben. „Archivieren“ verschiebt nichts: eine Notiz
behält `m`, die Karte zeigt die Notizen der letzten Sitzung, das Archiv die
älteren. Angelegt/bearbeitet wird über das normale Notizfenster (`resZbNeu()`/
`openResNote()`, Kontext `_resZb` in `js/main.js`) — derselbe Speicherpfad
`saveResNote()` wie jede Notiz, kein eigener. Geprüft von `check/zentralbank.js`.

## Sonderfall `research`/`researchFolders` (Notizen/Ordner/Papierkorb): Merge statt Overwrite + `navigator.locks`

**Zweiter Sonderfall genau der Art, vor der der `scoreHist`-Abschnitt oben
warnt** (Nutzer-Bugreport 2026-09-01, zweimal hintereinander gemeldeter
Notiz-Datenverlust, per Playwright reproduziert): `research.notes`/
`research.trash`/`researchFolders` liegen zwar in `snap()`/`applySnap()`
(laufen also grundsätzlich automatisch mit), litten aber am selben Problem
wie `scoreHist` vor dessen Merge-Fix — zwei Tabs/Geräte können UNABHÄNGIG
voneinander neue Notizen anlegen, ein simples Overwrite bei
`adoptExternalState()`/`cloudPull()` hätte die jeweils andere Seite gelöscht.
Fix, zwei Ebenen:

1. **`mergeResearchNotes(base,override)`/`mergeResearchFolders(base,override)`/
   `mergeResearchTrash(base,override)`** (neben `mergeScoreHist`, ≈ Zeile
   11170): Vereinigung nach `id`, bei einer Notiz-Kollision gewinnt die
   zuletzt bearbeitete (`n.up`). Angewendet in `applySnap()` (nur für die
   PASSIVEN Sync-Pfade, `_flipCauseTag==='sync'` — Undo/Redo/Backup-Restore/
   Import bleiben bewusst echter Overwrite) UND zusätzlich direkt im
   Schreibpfad von `save()`/`cloudPull()` gegen den GERADE AUF DER PLATTE
   stehenden Inhalt, unmittelbar vor dem eigentlichen Schreiben.
2. **`navigator.locks`** (Web Locks API, `save()`/`cloudPull()`, Lock-Name
   `'fxpro_sync_lock'`): selbst ein "lies Disk, merge, schreib"-Ablauf OHNE
   echte Sperre lässt eine kleine, aber unter Last (per Playwright mit
   künstlich hoher Hintergrund-Save-Frequenz reproduzierbar) reale Lücke
   zwischen zwei GLEICHZEITIG schreibenden Tabs. `navigator.locks.request()`
   serialisiert den kompletten Lese-Merge-Schreib-Zyklus ECHT über alle Tabs
   desselben Ursprungs hinweg (seit 2022 breit unterstützt: Chrome/Edge 69+,
   Firefox 96+, Safari 15.4+), Fallback (kein `navigator.locks`): der alte,
   direkte synchrone Ablauf. **Wichtig, falls das Muster auf ein neues Feld
   übertragen wird:** die Sperre schützt nur, wenn WIRKLICH JEDER Schreiber
   denselben Lock-Namen benutzt — ein "nur für automatische Saves gesperrt,
   frische Nutzer-Edits bleiben ungesperrt"-Kompromiss (erste, per Playwright
   widerlegte Fassung dieses Fixes) lässt die Race weiter offen, weil beide
   Seiten sich gegenseitig unterlaufen können.

Details/Reproduktionsmethode: `docs/CHANGELOG.md`, Einträge vom 2026-09-01.

### ⚠ Löschen über Geräte und Tabs: Lösch-Marker (seit 2026-10-28, VERSION-CHECK-650)

*Anlass:* *„wenn ich eine Notiz in der Bank Karte lösche kommt sie direkt wieder zurück"*. Gemessen (`check/geloescht.js`): die Vereinigung oben hatte **keine Lösch-Marker** — der Kommentar nannte das einen „bewussten Kompromiss". Jede Kopie (Cloud, zweites Gerät, zweiter Tab, Platte) brachte Gelöschtes zurück; die zweite Vereinigung in `applySnap` überstimmte sogar das richtige Ergebnis von `syncMerge3`.

- **`research.geloescht`** = `{'n:<Notiz>'|'f:<Ordner>'|'t:<Papierkorb-Eintrag>': ISO-Zeit}`, reist in `research` mit (`snap()`, Cloud).
- **Festhalten an EINER Stelle:** `geloeschtFesthalten()` in `snap()` vergleicht mit dem zuletzt bekannten Stand. Fehlt etwas → Marker. Kommt etwas mit Marker wieder (Papierkorb, Undo, Import, Backup) → neuer Stempel `up`. Geändert ohne neuen `up` → neuer `up`. **Neue Lösch-/Bearbeitungsfunktionen brauchen keine eigene Zeile.**
- **Vereinigen nur über `researchVereinen()`** (`applySnap` bei `'sync'`, `researchMitPlatte()` in `save()`/`cloudPull`). Marker beider Seiten, jüngster gewinnt; raus fällt, was nach seinem letzten `up` gelöscht wurde. Später anderswo bearbeitet → bleibt. Seed-Notizen ausgenommen (`seedNoteFlags`).
- **Vergleichsstand:** nach einem passiven Abgleich (`'sync'`) neu gesetzt; nach Undo/Redo/Import/Backup bewusst nicht → deren Löschen/Wiederholen zählt als eigene Änderung.
- **Notiz, die nur über den Vergleich verschwindet** (Undo eines Anlegens, Import) → zusätzlich in den Papierkorb (`grund:'auto'`).
- Marker leben `GELOESCHT_TTL_MS` (1 Jahr).
- **Regel:** wird eine neue Liste beim Abgleich *vereinigt* statt ersetzt, braucht sie Lösch-Marker — sonst kommt Gelöschtes zurück. Wächter `check/geloescht.js` D meldet jeden direkten `mergeResearch*`-Aufruf außerhalb von `researchVereinen()`.

## Drei-Wege-Abgleich, Warteschlange, Zähler (seit 2026-09-30) — nichts springt zurück

Nutzer: *„wenn ich ein paar button drücke … kommt auf einmal ein Moment und dann
gehen die Buttons zurück auf den Zustand von davor … das war schonmal so"*.
Gemessen: der Pull beim Öffnen/Zurückkommen ersetzte per `applySnap(cd)` den
GANZEN Kernzustand — was während des Abgleichs getippt wurde, war danach weg.
`prefPending` schützte nur die Einstellungen daneben. Drei Bausteine:

1. **`syncMerge3(basis,lokal,cloud)`** in `cloudPull`: je Feld gilt lokal, wenn
   DIESES Gerät es seit dem letzten gemeinsamen Stand (`_syncBasis`) geändert
   hat, sonst die Cloud. Listen mit `id` je Eintrag (lokal angelegt bleibt,
   anderswo angelegt kommt dazu, lokal gelöscht bleibt weg). `_syncBasis` wird
   gesetzt beim Start (nur wenn nichts Offenes ansteht), nach jedem Push (der
   gesendete Stand) und nach jedem Pull (der Cloud-Stand, wie diese App ihn
   serialisiert). Ohne Basis kein Abgleich — dann wie früher.
2. **Warteschlange `syncSeriell`**: `cloudPush`/`cloudPull` laufen nie
   gleichzeitig. Vorher startete eine Eingabe während des Start-Pulls schon
   einen Push, der die Änderungen des anderen Geräts in der Cloud
   überschrieb. Innerhalb eines Schritts die Roh-Funktionen
   (`cloudPushRoh`/`cloudPullRoh`) rufen, sonst wartet er auf sich selbst.
   Der Push prüft jetzt auch MIT eigenen offenen Änderungen zuerst die
   Cloud-Version und gleicht vorher ab (außer ohne Basis).
3. **`_userEditZaehler`**: Push und Pull löschen die Markierung „noch nicht
   oben" nur, wenn seit ihrem Start keine neue Eingabe dazukam.

**Regel für jede neue Funktion:** jede Nutzer-Aktion, die gespeicherten
Zustand ändert, ruft `pushU()` (Kernzustand in `snap()`) oder `markPrefEdit()`
(Einstellung außerhalb von `snap()`) auf — sonst ersetzt der nächste Push sie
durch einen Pull des fremden Stands. Eine Liste dafür muss niemand pflegen:
`check/zurueck.js` klickt sich durch alle Bedienelemente aller Seiten und meldet
jeden speichernden Klick ohne Markierung, und es spielt den Abgleich während
der Eingabe mit allem durch, was dort gespeichert wird.

## Alte App-Stände dürfen nichts löschen (seit 2026-10-21, VERSION-CHECK-619)

*Anlass:* Makro-Schalter sprang nach Sekunden von Charts auf Table zurück. Gemessen: ein noch offenes Gerät mit App 613 lud ohne `mkAnsicht`/Einstufungen hoch.

- **Neues synchronisiertes Feld → in `neueFelderBehalten()` (`js/main.js`) eintragen.** Stand 716: `zbQuittung`, `zbEntscheid`, `researchAnalysis[ccy][karte].tags/.hist` (`mkAnsicht`/`mkTab`/`mkOpt`/`rub.mkInds`/`rub.mkRange` mit der Charts-Ansicht 2026-11-12 gelöscht). Fehlt der Schlüssel im fremden Stand *ganz*, kannte der Schreiber ihn nicht → eigener Wert bleibt.
- **Zurücksetzen nie per `delete`** eines dort gelisteten Schlüssels — `null` bzw. `{}` schreiben, sonst wirkt das Zurücksetzen auf anderen Geräten nicht.
- **`APP_VER`** (= VERSION-CHECK-Nummer) reist mit jedem Upload (`appVer`). Höhere Nummer in der Cloud bzw. in `fxpro_app_ver` → diese App lädt nicht hoch, lädt neu (mit offener Eingabe: Hinweis *Reload*).
- **Basis überlebt Neuladen:** `fxpro_sync_basis` = `{seen, gleich:1}` (Basis = gespeicherter Stand) oder `{seen, d:[…]}` (Unterschied zu `fxpro_v1`, nach JEDEM Schreiben von `fxpro_v1` neu) bzw. als Rückfall `{seen, o:{…}}`; altes Format `{seen, s:"…"}` wird noch gelesen. Gilt nur, wenn `seen` = `fxpro_cloud_seen`. ⚠ Nie wieder als volle Kopie: das waren ~1 MB doppelt und füllte das iPad (2026-11-17, `check/speicherplatz.js`).
- **Basis geht vor Sicherungen (seit 2026-10-28):** `basisSetzen` schreibt über `schreibeMitPlatz()` — bei vollem Speicher weichen erst lokale Sicherungen, COT- und Score-Verlaufs-Cache (nie das Score-Journal). Gemessen mit iPad-Kontingent (~2,6 Mio. Zeichen): vorher scheiterte die Basis bei jedem Abgleich, nach Neuladen mit offener Eingabe lud die App blind hoch, die Umstellung des anderen Geräts sprang zurück. Das Zurückschreiben nach einem Pull läuft über `schreibeSnapshot` (Rettungs-Leiter + Leiste) statt rohem `setItem`; `save()` setzt `fxpro_user_pending` nach erfolgreichem Schreiben erneut. Wächter `check/speichervoll.js`.
- **Gescheiterte Vorab-Prüfung (CHK) → kein Upload.** Vorher lud die App dann blind hoch.
- Wächter: `check/altgeraet.js` (Gegenprobe `--gegenprobe`).

## `markPrefEdit()` in der Save-Funktion nicht vergessen

**Zusätzlich in der Save-Funktion `markPrefEdit()` aufrufen** (2. Ursache des
"Hide-Button springt zurück"-Bugs, gefixt 2026-07-07): Ohne das Flag stuft die
optimistische Versionsprüfung in `cloudPush()` den Toggle als "nur
Auto-Refresh" ein, ersetzt den Push durch einen Pull und zieht die alte
Cloud-Stufe drüber, sobald irgendein anderes Gerät zwischen Toggle und
1,5-s-Push gepusht hat. `cloudPull` lässt bei gesetztem Pending-Flag die
lokalen Präferenz-Felder (Kompakt-Stufe, designHue) in Ruhe und schiebt sie
danach als neue Version hoch; ein MANUELLER Download übernimmt weiter alles.

## Regel: was nur ein Live-Feed füllt, muss nach `applySnap()` neu darübergelegt werden

`applySnap()` ist der EINE gemeinsame Trichter für Cloud-Sync, Undo/Redo,
Backup-Restore und Import — und er ersetzt `syms` **komplett** durch den
Snapshot. Alles, was normalerweise erst ein Feed-Abruf in `syms` hineinschreibt,
ist danach also auf dem Stand des Snapshots, nicht auf dem der Quelle.

Betroffen sind heute vier Feeds mit ihren Zielfeldern:

| Feed | `apply*`-Funktion | schreibt in |
|---|---|---|
| `ind_data.json` | `applyIndDataFeed()` | `ind.research`, `ind.chartHist`, `ind.valHist`, Bias |
| `bond_data.json` | `applyBondDataFeed()` | `ind.research` der Renditen |
| `cot_data.json` | `applyCotDataFeed()` | `ind.research` der COT-Indikatoren |
| `sentiment_data.json` | `applySentimentFeed()` | `ind.research` der Sentiment-Indikatoren |
| `price_data.json` + `trend_data.json` | `applyTrendFeed()` (seit 2026-09-25) | Zeilen `Trend 1D/4H (EMA20)` der COT-Data-Karte, `ind.pkt` |

Deshalb ruft `applySnap()` seit VERSION-CHECK-472 `reapplyLiveFeeds()` direkt
vor `recomputeAuto()` auf. **Kommt ein fünfter Feed dazu, der in `syms`
schreibt, gehört er dort hinein** — sonst zieht der nächste Cloud-Pull die App
still auf einen alten Stand zurück, und zwar sichtbar als „OUT OF DATE" plus
leerem Verlaufschart (so 2026-09-06 an AUD GDP gemeldet, siehe
`docs/CHANGELOG.md`).

Voraussetzung, damit der Aufruf in jedem Pfad unschädlich bleibt: jede
`apply*`-Funktion muss **idempotent** sein und mit `false` aussteigen, solange
ihr Feed nicht geladen ist (`if(!X_FEED)return false`) — ein Import auf einem
frisch geöffneten Tab darf nichts kaputtmachen.

## `btReasons` (Backtester: „Decisive factor") — Fall 1, über `snap()`

Die selbst geschriebenen Begründungen je Zinsentscheid laufen über
`snap()`/`applySnap()` und brauchen deshalb **kein** manuelles Sync-Wiring —
Cloud-Sync, Undo/Redo, Export und Import laufen automatisch mit.

Schlüssel ist **Währung + Datum** (`btReasonKey`), nicht Asset + Datum: der
Grund gehört zur Entscheidung, und Gold, die Yields und die Indizes spiegeln
dieselbe Notenbanksitzung wie ihre verbundene Währung.

Zwei Feinheiten, die beim Anfassen leicht kaputtgehen:

- `btReasonText()` prüft auf **`undefined`**, nicht auf Wahrheitswert. Ein
  leeres eigenes Feld ist eine Entscheidung des Nutzers und muss den
  recherchierten Seed schlagen; mit einem Wahrheitswert-Check käme der Seed
  zurück, sobald jemand das Feld leert.
- Setzt der Nutzer den Text exakt auf den Seed-Text, **löscht**
  `setBtReason()` den Eintrag. Sonst friert eine spätere Korrektur der
  Recherche für diesen Nutzer für immer ein.

## Seed-Notizen stehen NICHT im gespeicherten Zustand (seit 2026-09-07)

Die 1.440 mitgelieferten Verhaltensnotizen (`js/asset-notes-seed.js`) werden
bei jedem Start neu erzeugt und von `researchForSnap()` aus `snap()`
herausgefiltert. Grund: gemessen 679 KB von 1.421 KB — 48 % des Zustands, der
sonst in `localStorage`, jeden Cloud-Push, jede Sicherungskopie und bis zu 60
Undo-Schritte kopiert wurde.

Was der Nutzer an einer Seed-Notiz tut, überlebt über **drei** Wege — alle drei
müssen halten, sonst geht eigene Arbeit verloren:

| Aktion | wo es landet |
|---|---|
| **bearbeiten** | `saveResNote` macht `delete n.seed` → normale eigene Notiz, voll gespeichert. `replacesSeed` merkt die Id des Originals, damit die Seed-Fassung nicht zusätzlich erscheint. |
| **anpinnen / favorisieren** | `seedNoteFlags[id] = {pin,fav}` — löscht das seed-Flag nicht, braucht also einen eigenen Platz |
| **löschen** | `seedNoteFlags[id] = {del:true}` — sonst ist sie beim nächsten Start wieder da |

Drei Fallstricke, die beim Bau je einen echten Datenverlust erzeugt haben:

1. **Die Id muss aus dem Seed kommen, nicht aus dem Zustand.**
   `seedNoteId()` benutzt den Index **innerhalb der Bias-Gruppe**. Der erste
   Wurf nahm `r.notes.length` — sobald der Nutzer eine eigene Notiz hatte,
   verschoben sich alle folgenden Ids, Pins zeigten ins Leere.
2. **`applySeedNoteFlags()` läuft NACH dem Laden**, weil `seedNoteFlags` in
   `applySnap()` später zugewiesen wird als `research` erzeugt wird.
3. **Neue Felder in `snap()` müssen auch in `loadState()` gelesen werden.**
   `loadState()` weist einzeln zu, `applySnap()` übernimmt einen Snapshot —
   wer nur eine der beiden Stellen ergänzt, merkt beim Speichern nichts und
   verliert den Wert beim nächsten Start. Geprüft vom sechsten Netz in
   `check/structure.js`.

## Was NICHT in den Schnappschuss gehört

Zwei Dinge werden bewusst **nicht** gespeichert, obwohl sie im Zustand stehen:

| Feld | Warum nicht | Gemessen |
|---|---|---|
| mitgelieferte Notizen (`n.seed`) | stehen ohnehin im Code, siehe `researchForSnap()` | −679 KB (2026-09-05) |
| `ind.chartHist` | reine Feed-Ableitung, `adoptChartHist()` baut sie bei jedem Start neu auf | −258 KB von 748 KB, 35 % (2026-09-07) |
| Aktien-Makrozeilen: `research`/`valHist`/`valDates`/`valDate`, wenn **exakt** gleich der USD-Zeile gleichen Namens | Kopie von USD; `symsFuerSnap()` lässt sie weg, `makroKopienAuffuellen()` setzt sie beim Laden (loadState + applySnapRoh, vor jeder Migration) aus USD wieder ein. Abweichende Werte (eigene Zeile/Regel, Handeintrag) bleiben gespeichert | −210 KB (941, 2026-12-18; je Aktie 21,7K → 13,0K) |

Beides läuft über `snap()`: die Notizen über `researchForSnap()`, die
Chart-Historie über `SNAP_REPLACER` (ein JSON-Replacer, der den Schlüssel
`chartHist` überall verwirft — kein Kopieren des Baums nötig).

**Regel daraus:** ein Feld, das bei jedem Start ohnehin aus einer Quelle neu
entsteht, gehört nicht zusätzlich in localStorage, in jeden Cloud-Push, in
jede Sicherungskopie und in 60 Undo-Schritte. Prüfen lässt sich das an einer
Frage: *Ginge etwas verloren, das der Nutzer selbst getan hat?* Bei
`chartHist` lautet die Antwort nein — nach `applySnap(snap())` sind alle 346
Reihen mit 10 746 Punkten wieder da (`reapplyLiveFeeds()`), und kein Score
ändert sich. Was der Nutzer an mitgelieferten Notizen getan hat, steht dagegen
in `seedNoteFlags` — winzig, aber gespeichert.

## Wege, die nur bei Sync/Undo/Tab-Wechsel laufen (2026-11-12, VERSION-CHECK-716)

*Anlass:* Beim Löschen der Makro-Charts blieb in `applySnap()` ein Aufruf `makroAnsichtSetzen()` stehen. Die Seite lud fehlerfrei; erst jeder Cloud-Abgleich warf `ReferenceError`, der Fehler wurde still geschluckt, die offene Eingabe des Geräts war weg (gemessen mit `check/altgeraet.js` D).

- **Beim Löschen eines Moduls/Feldes alle Übernahme-Wege mitprüfen:** `applySnap`, `loadState`, `adoptExternalState`, `snap`, `neueFelderBehalten`.
- Wächter `check/snaprunde.js`: spielt den eigenen Stand über alle drei Wege wieder ein.

## Kein Abgleich mitten in die Eingabe (seit 2026-11-16, 740)

- **Automatischer Pull wartet**, solange `nutzerAktiv()` (Fokus in Eingabefeld oder Interaktion < 2 s) → `syncNachEingabe()` holt nach (push/pull, Drei-Wege-Abgleich)
- **Hintergrund-Neuaufbau** (Feeds `rerenderBald`, Pull `rerenderHintergrund`, Stunden-/Minuten-Takt) wartet ebenso und rettet den Scroll-Stand (`scrollMerken/scrollZurueck`)
- Neuer Hintergrund-Takt, der neu zeichnet → **immer** über `rerenderHintergrund()` / `nutzerAktiv()`, nie direkt `rerender()`
- Geprüft von `check/eingabesync.js`

## Undo/Redo-Verlauf (seit 2026-11-17, 741) — `js/undo.js`

- **20 Schritte, dauerhaft, über alle Geräte** (Nutzer-Wahl). `localStorage['fxpro_undo_log']` = `{t,pos,e:[{ts,g,fs,l,d}]}`; Cloud-Feld `undoLog` (in `cloudPushRoh` angehängt, in `cloudPullRoh` per `undoUebernehmen` — **jüngeres `t` gewinnt, ganzes Objekt**). Nicht in `snap()`.
- Ein Schritt = **nur der Unterschied** (`d` = Pfade mit alt/neu; Listen mit `id` je Eintrag + Reihenfolge). `snap()` misst 924 KB — volle Kopien passen nicht. Deckel 1,2 MB, älteste fliegen raus.
- **Was ein Schritt ist:** `save()` mit Nutzer-Markierung (`pushU`/`markUserEditTs`/`markPrefEdit` innerhalb 2 s; `saveSoon` nur für das Speichern aus dem Tipp-Takt) + jedes `tjSpeichern`. `pushU` = Grenze (Wartendes speichern, offenen Schritt abschließen). Ein Feld = ein Schritt (wartet, bis Getipptes gespeichert ist).
- **Nie im Schritt:** `save()` ohne Markierung (Feeds, Kalender, Trend/COT/Sentiment) — mitten in einer Eingabe wird ihre Änderung gemerkt (`aus`) und herausgefiltert; Abgleich/anderer Tab über `undoFremd()` (schließt vorher ab, Basis danach neu).
- **Undo setzt nur die Pfade des Schritts** — Fremdes an anderer Stelle bleibt. Zeitstempel frisch (Notiz `up`, Gameplan `t`, Trade `up`), entfernter Gameplan → leerer Plan mit frischem `t`, entfernter Trade → **Grabstein** — sonst holt der Abgleich (jüngster gewinnt / Vereinigung) das Rückgängig-Gemachte zurück.
- Neuer vereinigter Zustand (Liste/Objekt je Eintrag) → in `zeitstempelFrisch()` ergänzen. Geprüft von `check/undo.js` (A–F, zwei Geräte).

## Gameplan am Trade (seit 2026-11-17, 741)

- `trade.gp = [{id, b, th, en, br, t}]` — **Kopie** beim Speichern (neuer Trade oder anderes Asset), reist mit dem Trade (`tradeJournal`). FX-Paar = beide Währungen.
- Fehlt die These → Fenster `mTradeGp` (Pflicht), Eingabe geht über `gpAusTrade()` in `gameplans` (synchronisiert wie jeder Plan). Geprüft von `check/tradegameplan.js`.

- **`indRules` je Asset (seit 792):** Regel je Indikator aus dem Zahnrad (`{Basisname:'same'|'inverse'}`). Steht in `ASSET_SYNC_FIELDS` und reist mit `syms`. Die Marke `_m790` verhindert, dass die einmalige Silber-Einstellung eine spätere eigene Wahl auf einem anderen Gerät überschreibt.

## Profil (seit 2026-11-22, 801)

- `profil` = {vor, nach} im Snapshot (`snap()`), Pflege über `profilRein()`; in `neueFelderBehalten` geschützt. Kein `localStorage`-Eigenleben. Der frühere Benutzername (`cfg.username`, nur lokal) ist entfernt.


## Data-Speicherplätze (seit 2026-11-22, 805)

- `dataSlots` = `{id:{n,t,m,r,f,to,px,s}}` im Snapshot (`snap()`), Pflege über `dataSlotsRein()`; beim Abgleich `dataSlotsVereinen` (je Platz jüngere Änderung `t`, Grabstein `{del:1,t}` gewinnt bei Gleichstand, nach 1 Jahr weg); in `neueFelderBehalten` geschützt. Inhalt beim Löschen in den Papierkorb (`dslot`).
- `m` = Ansicht (`assets`/`inds`/`vs`/`preis`/`alle`), `s` = nur deren Auswahl, `r`/`f`/`to` = Zeitraum, `px` = Candles|Line (setzt beim Laden `pxChartTyp`).
- Die laufende Auswahl der Data-Seite bleibt weiter **nur Sitzung** — gespeichert wird nur, was der Nutzer bewusst auf einen Platz legt (Rückfrage: *„Nur Speicherplätze“*).
- Wächter `check/dataslots.js`.

## Notes-Ordner (seit 2026-11-23, 813)

- `notizOrdner` im Snapshot: `{ordnerId:{id,name,assets[],t,del?,p:{punktId:{id,par,ti,tx,b,t,del?}}}}` (`js/notizordner.js`, `noRein`).
- Abgleich `noVereinen`: Ordnerkopf (Name, Assets, Löschen) nach neuerem `t`, **jeder Punkt einzeln** nach neuerem `t`. Gelöschtes bleibt als Marker `{del}` — ohne ihn käme es vom anderen Gerät zurück (`check/notizordner.js` E).
- Geteilt = **ein** Ordner mit mehreren Assets in `assets[]`, keine Kopie.
- Währungsordner (824): Ordner tragen `ccy` (+ `alt` für Old), Punkte optional `fest` (Ast) und `nur` (Asset-Id). Feste Ids → kein Doppel beim Abgleich; angelegt mit `t:0`, damit jeder echte Stand gewinnt.
- In `neueFelderBehalten` geschützt.
- **Seit 861 (drei Karten):** die Karten SIND die festen Äste `b-infl`/`b-lab`/`b-eco` des Ordners `fx-<CCY>` (Nicht-FX ohne Währung: `as-<ASSET>`, gleiche Äste) — keine neue Datenform. `alt`-Ordner (Old) räumt `noAltAufraeumen()` nach jedem Laden/Abgleich ab: je Punkt samt Unterpunkten ein Papierkorb-Eintrag `nopunkt`, Ordner = Lösch-Marker. Gelöschte Punkte ebenfalls → `nopunkt` (wiederherstellbar). Eigene Ordner (813) bleiben als Daten, ihre Punkte stehen in *Unsorted*.


## Checklists (seit 2026-11-25, 822)
- `checklisten` = `{listeId:{id,name,c,o,t,del?,f:{ordnerId:{id,name,o,t,del?}},q:{frageId:{id,fid,ti,tx,o,t,del?}}}}` im Snapshot (`snap()`), Pflege über `chkRein()`; Abgleich `chkVereinen` je Liste/Ordner/Frage (neuerer Stempel gewinnt, gleich alt → Löschen gewinnt); in `neueFelderBehalten` geschützt; Papierkorb-Arten `chkl`/`chkf`/`chkq`
- Auf-/Zugeklappt nur Sitzung

## Analyse-Marker (seed `'ce'`, seit 2026-12-02, 848) — nicht im Zustand
- Quelle seit 931: `markers/quelle/*.json` → `node tools/marker.mjs` → `markers/<ASSET>.json` + `markers/index.json` (bis 930 `chart_events.json`). Geladen erst beim Öffnen eines großen Charts (`markerLaden([q])`, Paar: beide Währungen). **Ebene** `st` = `grob`/`mittel`/`detail` → `pm.st`; Gruppen-Marker (`a` = Objekt Asset→Richtung, `g` = Name) stehen in jeder Mitglieds-Datei (`<id>_<ASSET>`, `pm.g`). Gewählte Ebene `gcEbene` (Coarse/Medium/Detail) ist gesynct: `data.gcEbene` in cloudPush + Export, `cd.gcEbene` in cloudPull, `_imp.gcEbene` im Import (`check/markerebenen.js`).
- Vorher: `chartEventsEinsetzen()` setzt sie bei jedem `applySeedNoteFlags()` als Notizen mit `seed:'ce'`, `pm`, `tags:['chart','driver']` neu ein. `researchForSnap()` filtert `n.seed`, damit wächst der gespeicherte Stand nicht.
- Nutzer-Änderungen bleiben:
  - **verschoben** (`markerVerschieben`) oder **bearbeitet** (`saveResNote`): `seed` entfällt, es entsteht eine eigene Notiz mit **derselben Id**, die den Seed ersetzt.
  - **gelöscht:** `seedNoteFlags[id].del` bzw. der Lösch-Marker `n:<id>`.
- Begründung (Nutzer: *„Ist sie dann nicht schnell voll?“*): der Stand liegt bei ~924 KB; volle Notizen hätten ~1 MB/Jahr in jeden Push und jeden Undo-Schritt gebracht.

## Notes – Nachrichten-Mindmap (seit 2026-12-03, 851)
- `themen` im Snapshot: `{id:{id,par,ti,tx,b,a[],d,src,pin,hi,c,t,del?}}` (`js/themen.js`, `thRein`)
  - `par` = Eltern, `null` = Oberthema; `a` = verknüpfte Assets; `d` = Tag der Nachricht; `src` = Quelle
  - `pin` = Thema oben; `hi` = wichtig; `c` = angelegt; `t` = letzte Änderung
- Abgleich `thVereinen` **je Knoten** nach neuerem `t`; gleich alt → Löschen gewinnt. Gelöschtes bleibt als Marker `{del}`.
- Ist der Eltern-Knoten gelöscht, das Kind aber nicht (Abgleich-Rand), wird das Kind als Oberthema gezeigt. Es geht also nichts verloren.
- Papierkorb-Art `thema` (Knoten samt Unterthemen); in `neueFelderBehalten` geschützt.
- Nur Sitzung: Design 1–5, Suche, Filter, gewähltes Thema, Zugeklapptes.
- Wächter `check/themen.js`.

## Market map (seit 2026-12-10, 880)
- `marktMap` im Snapshot: `{id:{id,k,ti,l[],a[],d,o,c,t,del?}}` (`js/notizgrafik.js`, `mmRein`)
  - `k` = `drv` Tailwinds (bis 885 Driving) | `wor` Headwinds (bis 885 Worries) | `evt` Event — Schlüssel bleiben, nur die Beschriftung ist neu (886); `o` = Platz im Ast; `l` = Stichpunkte; `a` = Assets; `d` = Datum (nur Events)
- Abgleich `mmVereinen` **je Punkt** nach neuerem `t`; gleich alt → Löschen gewinnt; Marker `{id,del,t}`.
- Verschieben stempelt **jeden** Punkt neu, dessen Platz sich ändert — sonst gewinnt beim Abgleich die alte Reihenfolge.
- **Platzhalter** (`SAAT`, feste Ids `mm-*`) mit `t:0`: nur ergänzt, wenn die Id gar nicht existiert — auch nicht als Marker. Jede echte Änderung/Löschung (`t>0`) schlägt sie.
- Papierkorb-Art `mmap`; in `neueFelderBehalten`; Undo stempelt über `zeitstempelFrisch` (`js/undo.js`).
- Alte Notes-Themen (`themen`) werden per *Move to* einmalig zu `marktMap`-Punkten; das Thema geht als Papierkorb-Art `thema` weg (Marker in `themen`) — beide Seiten synchron (881).
- Wächter `check/marktmap.js`.

- `gplan` im Snapshot (890, `js/notesplan.js`): `{r:{asset:{b,on,t}}, p:{id:{id,d,tx,a[],c,t,del?}}, g:{id:{id,n,a[],o,t,del?}}}` — Ranking, Market-recap-Punkte, Asset-Gruppen; Abgleich je Eintrag (neuerer `t`, Gleichstand → `del`), Saat-Gruppen `g_on`/`g_off` mit `t:0`.


## Reports → Central-bank-Karte (934)
- `berZbUebernehmen(liste)` legt je gewähltem Vorschlag eine normale Zentralbank-Notiz in `research.notes` an (`cb:{b,s,m}`, `rv` = Vorschlags-Id). Damit gesynct wie jede Notiz (snap/cloudPush), Löschen = Papierkorb + Lösch-Marker wie gewohnt. Die Auswahl vor dem *Add* ist nur Sitzungszustand (`_vsWahl` im Modul), nicht persistent.
