# Beispiel-README

<p align="center">
  <img src="./docs/logo.svg" width="96" height="96" alt="Logo" onerror="alert('xss')">
</p>

Dieses Dokument dient als Testfall für die **GitHub-Vorschau** :tada:. Es enthält
alles, was GitHub in einer README darstellt.

![Status](https://img.shields.io/badge/status-test-green)

## Inhalt

- [Bilder](#bilder)
- [Hinweise](#hinweise)
- [Tabellen und Listen](#tabellen-und-listen)
- [Mathematik](#mathematik)
- [Diagramm](#diagramm)
- [Code](#code)
- [Links](#links)

## Bilder

Relativ zum Ordner der Datei:

![Landschaft](docs/bild.png)

Absolut zur Wurzel des Space (wie auf GitHub zur Wurzel des Repositorys):

<img src="/docs/bild.png" width="240" alt="Landschaft klein">

Je nach Farbschema ein anderes Bild:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dunkel.svg">
  <img src="docs/hell.svg" alt="Motiv nach Farbschema">
</picture>

Fehlt eine Datei, erscheint ihr Pfad: ![Fehlt](docs/fehlt.png)

## Hinweise

> [!NOTE]
> Nützliche Informationen, die man auch beim Überfliegen lesen sollte.

> [!TIP]
> Hilfreicher Rat, um etwas besser oder einfacher zu machen.

> [!IMPORTANT]
> Wichtige Informationen, um das Ziel zu erreichen.

> [!WARNING]
> Dringende Information, die sofort Aufmerksamkeit braucht.

> [!CAUTION]
> Warnt vor Risiken oder negativen Folgen.

> Ein normales Zitat bleibt ein Zitat.

## Tabellen und Listen

| Funktion        | Status | Bemerkung            |
| :-------------- | :----: | -------------------: |
| Tabellen        |   ✅   | mit Ausrichtung      |
| ~~Durchgestrichen~~ | ✅ | GFM                  |
| Tasten          |   ✅   | <kbd>Strg</kbd> + <kbd>C</kbd> |

- [x] Aufgabenliste erledigt
- [ ] Aufgabenliste offen
  - [ ] verschachtelt

1. Erstens
2. Zweitens

Text mit Fußnote[^1], hochgestellt<sup>2</sup>, tiefgestellt H<sub>2</sub>O und
automatischem Link https://opencloud.eu.

<details>
<summary>Aufklappbarer Abschnitt</summary>

Versteckter Inhalt mit **Markdown**.

</details>

## Mathematik

Inline $E = mc^2$ und als Block:

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

```math
\sum_{k=1}^{n} k = \frac{n(n+1)}{2}
```

## Diagramm

```mermaid
flowchart LR
    A[Markdown] --> B{GitHub-Vorschau}
    B --> C[HTML]
    B --> D[Diagramm]
```

## Code

```js
// JavaScript mit GitHubs Grammatik
export function greet(name) {
  return `Hallo ${name}!`;
}
```

```python
def fib(n: int) -> int:
    return n if n < 2 else fib(n - 1) + fib(n - 2)
```

```sh
pnpm install --frozen-lockfile && pnpm build
```

## Links

- [Anleitung, Schritt 2](docs/anleitung.md#schritt-2) öffnet eine andere Markdown-Datei
- [Ordner docs](docs/) öffnet die Dateiliste
- [OpenCloud](https://opencloud.eu) öffnet einen neuen Tab
- [Nach oben](#beispiel-readme)

<script>document.title = 'script ran';</script>
<a href="javascript:alert('xss')">Gefährlicher Link</a>

[^1]: Die Fußnote steht am Ende des Dokuments.
