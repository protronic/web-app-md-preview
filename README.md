# GitHub-Vorschau für OpenCloud

OpenCloud-Web-Extension (`md-preview`), die Markdown-Dateien (`.md`, `.markdown`)
so zeigt, wie GitHub eine README darstellt – direkt in OpenCloud, auch für
Empfänger eines öffentlichen Links. Gedacht für READMEs, die in OpenCloud
geschrieben und später auf GitHub veröffentlicht werden: Bilder und Links mit
relativen Pfaden funktionieren wie im Repository.

- Nur Ansicht, kein Editor. Dargestellt wird vollständig im Browser, ohne CDN
  und ohne fremde Server; nichts verlässt den OpenCloud-Server.
- Angeboten unter **„Öffnen mit“ → „GitHub-Vorschau“**. Standard-App für `.md`
  bleibt der Texteditor von OpenCloud.

## Was dargestellt wird

| Bereich | Umsetzung |
|---|---|
| Markdown | `remark-parse`, `remark-gfm`: Tabellen, Aufgabenlisten, Durchgestrichenes, automatische Links, Fußnoten |
| Hinweise | `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]` mit GitHubs Markup, Farben und Octicons |
| Mathematik | `$…$`, `$$…$$` und ` ```math ` mit KaTeX (`remark-math`, `rehype-katex`) |
| Emoji | Kurzcodes wie `:tada:` (`remark-gemoji`) |
| Überschriften | Anker wie GitHub (`user-content-`-Ids, Slugs von `github-slugger`, Link-Symbol beim Überfahren) |
| HTML | erlaubt, aber mit GitHubs Positivliste bereinigt (`rehype-raw`, `rehype-sanitize`): `<details>`, `<summary>`, `<p align>`, `<img width/height/align>`, `<picture>`/`<source media>`, `<kbd>`, `<sup>`, `<sub>`, `<br>` u. a.; keine Skripte, Styles, Event-Handler oder `javascript:`-Links |
| Code | GitHubs Grammatiken und Farben (`@wooorm/starry-night`, Klassen `pl-*`) |
| Diagramme | ` ```mermaid ` als SVG (`mermaid`, `securityLevel: 'strict'`) |
| Aussehen | `github-markdown-css`, hell und dunkel nach dem OpenCloud-Theme; Inhaltsbreite wie GitHubs README-Kasten (max. 1012 px, 32 px Innenabstand) |

### Relative Bilder und Links

Pfade gelten wie auf GitHub relativ zum Ordner der Markdown-Datei; Pfade mit
`/` am Anfang beziehen sich auf die Wurzel des Space (auf GitHub: des
Repositorys), bei Freigaben und öffentlichen Links auf deren Wurzel.

- **Bilder** (`![](docs/bild.png)`, `<img src>`, `<picture><source srcset>`)
  werden über den OpenCloud-Client (WebDAV) aus dem Space gelesen und als
  Blob-URL gezeigt. SVG-Dateien erscheinen nur über `<img>`, nie eingebettet.
  Fehlt eine Datei, steht dort ihr Pfad.
- **Links auf Markdown-Dateien** öffnen sie in der Vorschau (mit Sprungziel,
  z. B. `docs/anleitung.md#schritt-2`); der Zurück-Knopf des Browsers führt
  zurück.
- **Links auf Ordner und andere Dateien** öffnen die Dateiliste von OpenCloud,
  die Datei ist markiert.
- **`#anker`** scrollt im Dokument, **externe Links** öffnen einen neuen Tab
  (`rel="noopener noreferrer"`).

### Bedienung

Leiste oben: Dateiname, **Bearbeiten** (öffnet die Datei im Texteditor von
OpenCloud; nur mit Schreibrecht, mit Strg-Klick in einem neuen Tab),
**Neu laden**, **Quelltext anzeigen** (darin **Quelltext kopieren**; zeigt das rohe
Markdown) und **?** mit Versionsangaben und dem Hinweis „Vorschau wie auf
GitHub; Abweichungen möglich“. Speichert jemand die Datei (z. B. im Texteditor
in einem anderen Tab), lädt die Vorschau sie von selbst neu; in öffentlichen
Links (ohne Ereignisstrom) hilft „Neu laden“.

**Permalink kopieren** legt einen Link auf diese Datei in der Vorschau in die
Zwischenablage. Er hängt an der Datei-ID, nicht am Pfad, und funktioniert
deshalb auch nach Umbenennen oder Verschieben; wer ihn öffnet, braucht Zugriff
auf die Datei (in öffentlichen Links reicht der Link). Hat die Datei oder
einer ihrer Ordner einen öffentlichen Link, geht der Permalink über diesen
(der nächstgelegene, lesbare, nicht abgelaufene; ohne Passwort bevorzugt) und
braucht keine Anmeldung; die Leiste meldet dann „Öffentlicher Permalink
kopiert“. Ein solcher Link hängt am Pfad unterhalb des geteilten Ordners.
Ein Link nur auf die Datei gibt deren Bilder nicht frei: Zeigt das Dokument
Bilder oder verlinkt andere Dateien, nimmt der Button deshalb lieber den Link
eines Ordners darüber und weist darauf hin, wenn es nur den Link der Datei
gibt. Die öffentliche Ansicht über einen solchen Link erklärt fehlende Bilder
ebenso.
Wurde vorher ein
Abschnitt angesprungen (Inhaltsverzeichnis oder Link-Symbol an der
Überschrift), springt der Link dorthin.

## Unterschiede zu GitHub

- **Externe Bilder** (Badges von shields.io usw.) lädt OpenCloud nicht: die
  Content-Security-Policy (`img-src`) erlaubt nur den eigenen Server. Statt
  eines kaputten Bildes erscheint die Adresse. GitHub leitet sie über seinen
  Bild-Proxy (camo).
- **Mathematik** setzt KaTeX statt MathJax; seltene Befehle können fehlen oder
  anders aussehen. Fehlerhafte Formeln erscheinen rot als Quelltext.
- **Syntaxhervorhebung**: GitHubs `common`-Sprachen von starry-night plus
  gängige weitere (Dockerfile, TOML, PowerShell, Batch, TSX, Terraform/HCL,
  Nix, Protobuf, Scala, Haskell, Elixir, Dart, Zig, Julia, Groovy, nginx,
  MATLAB, OCaml, Clojure, Erlang, F#, CMake, LaTeX) – nicht alle 600+ Sprachen
  von GitHub. Andere Blöcke erscheinen ohne Farben.
- **Mermaid** zeichnet direkt im Dokument (GitHub: in einem iframe mit
  Zoom/Pan); die Mermaid-Version kann von GitHubs abweichen.
- **GitHub-Eigenheiten ohne Repository-Kontext** fehlen: `@erwähnungen`,
  `#123`-Verweise auf Issues, Commit-Hashes, Inhaltsverzeichnis-Knopf,
  Kopier-Knopf an Codeblöcken, ` ```geojson `/` ```stl `-Vorschauen.
- `<picture><source media="(prefers-color-scheme: …)">` folgt dem
  OpenCloud-Theme statt dem Betriebssystem.
- Titel der Hinweise bleiben englisch („Note“, „Warning“ …) wie auf GitHub.

## Entwicklung

```sh
pnpm install
pnpm build          # Produktions-Build nach dist/web
pnpm run check      # Build + Typprüfung + Unit-Tests (vitest)
```

Browser-Test (Playwright mit dem vorinstallierten Chromium, Pfad über
`HARNESS_CHROMIUM`, Standard `/opt/pw-browsers/chromium`):

```sh
pnpm run harness > /tmp/vite.log 2>&1 &   # Vite-Dev-Server, Port 5324
pnpm run harness:run                      # test/harness/run-harness.mjs
kill %1
```

Der Test öffnet [`examples/README.md`](examples/README.md) in einem
nachgebildeten Space (der Ordner `examples/`) und schreibt Bildschirmfotos
(hell/dunkel) nach `test/harness/screenshots/`. Das Beispiel enthält alles, was
die Vorschau können muss: relative und absolute Bilder, `<picture>`, eine
fehlende Datei, ein externes Bild, Hinweise, Tabelle, Aufgabenliste, Fußnote,
Mathematik, Mermaid, Code, Links auf eine andere Markdown-Datei
([`examples/docs/anleitung.md`](examples/docs/anleitung.md)), einen Ordner und
nach außen sowie Skripte, die nicht laufen dürfen.

Aufbau:

| Datei | Inhalt |
|---|---|
| `src/index.ts` | Registrierung (`defineWebApplication`, `AppWrapperRoute`), Zugriff auf den Space (WebDAV), Navigation, Änderungsereignisse |
| `src/App.vue` | Oberfläche: Leiste, Darstellung, Links, Theme |
| `src/markdown/pipeline.ts` | Markdown → HTML (unified/remark/rehype) |
| `src/markdown/schema.ts` | Bereinigung nach GitHubs Positivliste |
| `src/markdown/github.ts` | Hinweise, Überschriften-Anker, Aufgabenlisten, Mermaid-Platzhalter, Pfade |
| `src/markdown/paths.ts` | Auflösung relativer Pfade |
| `src/markdown/enhance.ts` | Bilder als Blob-URL, `<picture>`, Mermaid, Sprungziele |
| `src/markdown/highlight.ts`, `mermaid.ts` | nachgeladene Teile |
| `github-theme.ts` | Vite-Plugin: `github-markdown-css` folgt dem OpenCloud-Theme |

Bundle: das Haupt-Chunk (unified, remark, rehype, Emoji-Tabelle) hat rund
400 KB (120 KB gzip). KaTeX (260 KB), die Syntaxhervorhebung (1,9 MB plus
460 KB Oniguruma-WASM) und Mermaid (rund 5 MB in vielen Teil-Chunks, je
Diagrammtyp) werden nur geladen, wenn ein Dokument sie braucht. Die
KaTeX-Schriften liegen in `dist/web/assets` und werden nur bei Bedarf geholt.

## Einsatz in OpenCloud

Gebaut und ausgerollt wird wie die anderen eigenständigen Apps über
`web-app-submodules/build-web-extensions.sh` in
[protronic/opencloud-compose](https://github.com/protronic/opencloud-compose):

- App-Id und Zielordner: `md-preview` (`OC_APPS_DIR/md-preview/`)
- Build: `pnpm install --frozen-lockfile && pnpm build` im Wurzelverzeichnis
  dieses Repositorys
- Ausgabe: `dist/web` (Module-Federation-Build mit
  `@opencloud-eu/extension-sdk` 8.3.0, `manifest.json` mit `entrypoint`)
- Commit-Hash für den Info-Dialog: Umgebungsvariable `MDPREVIEW_GIT_COMMIT`
  (der Container-Build sieht kein `.git`), sonst aus dem Arbeitsverzeichnis

Dort nötig: Submodul `web-app-submodules/md-preview`, ein Eintrag
`"md-preview|md-preview|dist/web"` in `STANDALONE_PNPM_SUBMODULES`, die
Variable `MDPREVIEW_GIT_COMMIT` wie bei den anderen Apps und `md-preview` in
`OC_WEB_APPS`. Die CSP braucht keine Änderung (`img-src blob:`, `font-src
'self'`, `worker-src blob:` und `'unsafe-eval'` für WASM sind schon erlaubt).

Zielplattform: OpenCloud 9.2 (Web 8.3.0). Die Route ist `authContext: 'hybrid'`
und funktioniert deshalb auch in öffentlichen Links; Bilder und verlinkte
Dateien kommen dann über den Space des Links.

## Lizenz

MIT, siehe [LICENSE](LICENSE). Die Octicon-Pfade in `src/markdown/octicons.ts`
stammen aus [@primer/octicons](https://github.com/primer/octicons) (MIT,
GitHub Inc.).
