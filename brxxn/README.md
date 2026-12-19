# Brxxn — Agenten-System (Koordinator + Worker)

Kopie des Routinen-Musters (`docs/routinen.md`: Steuer-Sitzung + frische Arbeits-Sitzungen), Ziel: Geld verdienen.
Angelegt 2026-12-19. **Noch nicht gestartet** — Start nur nach OK des Nutzers (kostet Limit, siehe unten).

| Datei | Zweck |
|---|---|
| `REGELN.md` | Verfassung: Rollen, Messung, Frist/Löschung, Bund + Abstimmung, harte Grenzen, Meldeformat |
| `koordinator-prompt.md` | erste Nachricht der Koordinator-Session (Opus 5.5) |
| `worker-prompt.md` | `append_system_prompt` jedes Workers (Sonnet), Platzhalter `{ID}` `{FRIST}` `{AUFTRAG}` `{KOORDINATOR}` |
| `register.json` | Zustand: Worker, Fristen, verifizierte Beträge, Bünde, Stimmen, Freigaben, Verlauf |
| `brxxn.mjs` | einziges Werkzeug, das das Register ändert; prüft jede Änderung (`pruefen`) |
| `wissen/` | Abschlussberichte (Pflicht vor jeder Löschung) + Bund-Protokolle |

Befehle: `status` `pruefen` `neu --auftrag` `session` `einnahme|kosten <ID> <betrag> <beleg> --bestaetigt` `faellig`
`bund` `stimme <B> <von> <gegen> <grund>` `auszaehlen <B>` `loeschen <ID> --grund` `freigabe` `entscheid`.

## Start (offen)

1. Koordinator-Session anlegen: `create_session`, `model: "opus"`, `source_url` = dieses Repo, `prompt` = `koordinator-prompt.md`.
2. `node brxxn/brxxn.mjs session koordinator <id>`.
3. Geplanter Anstoß täglich in diese Session (`create_trigger`, `persistent_session_id`): *„Tägliche Brxxn-Runde“*.
4. Koordinator erschafft die ersten Worker.

## Kosten

Jede Worker-Session verbraucht Limit, auch ohne Ertrag. 5 Worker × 14 Tage aktiv ≈ das Vielfache der Routinen
(dort ≈ 9,50 $ für zwei Fehlläufe). Echten Verbrauch nach Woche 1 hier eintragen.
