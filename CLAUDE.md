# Hinweise für Claude

## Projekt
OpenCloud-Web-Extension „GitHub-Vorschau“ (App-Id `md-preview`): zeigt `.md`- und
`.markdown`-Dateien so, wie GitHub eine README darstellt, auch in öffentlichen Links.
Nur Ansicht; dargestellt wird im Browser (unified/remark/rehype), ohne CDN.

- `src/index.ts`: Registrierung und Brücke zu OpenCloud (`src/ocContext.ts`: Dateien des
  Space lesen, Links öffnen, Änderungsereignisse). `src/App.vue`: Oberfläche.
- `src/markdown/`: Pipeline (`pipeline.ts`), Bereinigung (`schema.ts`), GitHub-Markup
  (`github.ts`), Pfade (`paths.ts`), DOM-Nacharbeit für Bilder und Mermaid (`enhance.ts`).
- `examples/`: steht für einen Space; `examples/README.md` ist der Testfall, der alles
  abdeckt. Neue Funktionen dort ergänzen und im Browser-Test prüfen.
- Siehe `README.md`, Abschnitt „Unterschiede zu GitHub“; Änderungen daran dort nachtragen.

## Rahmen
- Zielplattform: OpenCloud 9.2 (Web 8.3.0, Extension-SDK 8.3.0).
- Nicht Standard-App für `.md`: kein `hasPriority`, kein `defaultExtension`; der Texteditor
  bleibt Standard, die Vorschau steht unter „Öffnen mit“.
- Alles wird mit der App ausgeliefert, nichts von fremden Servern (CSP). Neues Markup aus
  Dokumenten läuft durch `rehype-sanitize`; eigenes Markup erst danach einfügen.
  SVG-Bilder nur über `<img>`, nie einbetten.
- Abhängigkeiten mit exakter Version; große Teile (KaTeX, Syntaxhervorhebung, Mermaid)
  nur per dynamischem Import laden.
- Code und Kommentare englisch, Oberflächentexte deutsch.

## Befehle
- Abhängigkeiten: `pnpm install` (Lockfile `pnpm-lock.yaml` mitpflegen)
- Build, Typprüfung und Unit-Tests: `pnpm run check`
- Browser-Test (Playwright, Chromium aus `HARNESS_CHROMIUM`, Standard
  `/opt/pw-browsers/chromium`; kein `playwright install`):
  ```sh
  pnpm run harness > /tmp/vite.log 2>&1 &   # Port 5324
  pnpm run harness:run                      # schreibt test/harness/screenshots/
  kill %1
  ```

## Einsatz
Gebaut und ausgerollt wird in protronic/opencloud-compose (`build-web-extensions.sh`,
Ausgabe `dist/web`, Zielordner `md-preview`). Was dort nötig ist (Submodul, Build-Liste,
CSP), gehört in ein Issue dort; im PR hier aufschreiben.

## Arbeiten über GitHub (AI Coding Agent: Labels `ai:claude`, `ai:claude-opus`, `ai:mistral`, `ai:mistral-large` bzw. Kommentar `@…`)
- Antworte in Issues und PRs auf Deutsch.
- Nicht selbst committen oder pushen; gemergt wird nach Review durch einen Menschen.
- Ist eine Anforderung unklar, ändere nichts und formuliere die Rückfragen in deiner
  Zusammenfassung, statt zu raten.
- Vor der Zusammenfassung `pnpm run check` und den Browser-Test ausführen und das Ergebnis
  nennen. Im PR auflisten, was nach dem Deployment in OpenCloud zu prüfen ist.
- Keine Änderungen an `.github/`, außer das Issue verlangt es ausdrücklich.
