# restomap: Regeln für Claude Code

Private Karte der Berliner Gastronomie: PWA mit MapLibre GL JS, gehostet auf GitHub Pages aus diesem öffentlichen Repo. Daten im Google Sheet (gelesen als CSV über gviz, geschrieben über einen Apps-Script-Endpunkt).

## Arbeitsweise

- Arbeitssprache Deutsch. Vor dem Loslegen klärende Fragen stellen. Bei Mehrdeutigkeit nachfragen statt annehmen.
- Ein Commit je Schritt, die Nachricht nennt den Zweck.
- Nach jeder Änderung am Anwendungscode die Prüfskripte unter `pruefung/` laufen lassen.
- Am Ende jeder Phase: Zusammenfassung plus `git log`, dann Freigabe einholen.
- Nicht Geprüftes heißt „ungeprüft“. Zahlen im Bericht sind gemessen, nie geschätzt.

## Deploy-Gefahr

- Das Repo ist öffentlich, Pages baut aus `main`. Es gibt keine Vorschau: Jeder Merge nach `main` ist sofort live.
- Gearbeitet wird auf dem Branch `arbeit`, nie direkt auf `main`. Änderungen kommen per Pull Request nach `main`.
- Gemergt wird mit `gh pr merge --merge`, erst nach Martins Freigabe genau dieses Pull Requests.
- `git push` erst nach Nachfrage, jedes Mal: Auch der Branch ist öffentlich sichtbar.
- Die nächtliche Backup-Action committet auf `main`. Vor jedem neuen Pull Request `git pull origin main` in `arbeit` holen. Dateien unter `data/` nie selbst anfassen.

## Git

- Commit-Adresse im Repo ist die GitHub-noreply-Adresse (`git config user.email`). Nie die private Adresse.
- Keine bestehenden Commits umschreiben: kein rebase, kein `--amend`, kein `push --force`.

## Geheimnisse

- Apps-Script-Token und Google-Places-Schlüssel liegen nur in den Skript-Eigenschaften des Apps Script. Sie gehören in keine Datei im Repo.
- Keine privaten Pfade oder Adressen in committete Dateien (CLAUDE.md, `.claude/settings.json`). Was einen privaten Pfad braucht, steht in `.claude/settings.local.json` (per `.gitignore` ausgeschlossen).

## Projektdoku

- Liegt in Martins Google Drive, nur lesen. Dort wird nie geschrieben.
- Gepflegt wird sie von einem begleitenden Cowork-Task, genau ein Schreiber je Datei. Muss eine Doku-Datei geändert werden: Martin Bescheid sagen.

## Nicht Aufgabe dieser Sitzungen

- Neue Funktionen (G4, G5), der Bewertungsdefekt im Karten-Popup und der Monats-Quellen-Check (bleibt eine Cowork-Aufgabe, nur Martin ändert sie).
