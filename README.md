# Markdown Viewer für Chromium

Ein persönlicher, stark umgebauter Fork von
[simov/markdown-viewer](https://github.com/simov/markdown-viewer)
(MIT-Lizenz, siehe [Lizenz](#lizenz)).

Der Fork ist kein bloßes Theme und kein kleiner Patch auf dem Upstream.
Aus der ursprünglich browserübergreifenden Erweiterung mit mehreren
Markdown-Parsern, über 30 Themes und vielen Einstellungen ist ein
schlanker Markdown-Reader für den eigenen Arbeitsalltag geworden:
ein Parser, ein eigenes Theme, feste sinnvolle Optionen und zusätzliche
Werkzeuge für lokale Dateien und Tabellen.

> **Ausrichtung:** ausschließlich Chromium/Chrome. Andere Browser sind
> kein Ziel mehr und sollen keine Komplexität im Code verursachen.
> **Baseline-Ziel:** JavaScript und CSS auf dem Stand von **Chrome 158**.
>
> Ehrlicher Zwischenstand: Das Ziel ist noch nicht vollständig erreicht.
> Im Manifest steht aktuell noch `minimum_chrome_version: "150"`, und im
> Repository liegen noch Altlasten aus der Upstream-Zeit (u. a.
> `manifest.firefox.json`, `firefox.md`, tote Compiler und ein alter
> Build). Die Bereinigung ist als Arbeitspaket in den
> [Issues](https://github.com/grapefruit89/markdown-viewer/issues)
> festgehalten und wird Schritt für Schritt abgearbeitet.

## Herkunft und Umbau

Grundlage war das Repository `simov/markdown-viewer` (Stand 5.3).
Darauf aufbauend wurde die Erweiterung am 22. Dezember 2026 in einem
großen Umbau neu ausgerichtet:

- **Verschlankt:** nur noch ein Markdown-Parser (markdown-it) statt
  mehrerer Compiler, nur noch ein eigenes Theme (`md-reader`, hell /
  dunkel / automatisch) statt Theme-Sammlung, feste Content-Optionen
  statt großer Einstellungsmatrix.
- **Neu gestaltet:** eigenes Design mit Design-Tokens, verschachteltem
  Inhaltsverzeichnis, Toolbar und Einstellungen direkt in der
  gerenderten Seite.
- **Funktionen ergänzt:** Frontmatter-Karten, Obsidian-Callouts,
  sortierbare Tabellen, Dateivorschau und Ordner-Öffnen für lokale
  Dateien (Details unten).
- **Unpacked-first:** Die Erweiterung wird direkt aus dem Repository
  als entpackte Chromium-Erweiterung geladen; das dafür nötige
  `manifest.json` liegt im Repository-Root, Vendor-Dateien und Theme
  sind eingecheckt.
- **Chrome-only als Ziel:** Firefox- und andere Browser-Pfade werden
  entfernt, sobald die Altlasten bereinigt sind; neue Funktionen werden
  nur noch für Chromium gebaut.
- **Baseline angehoben:** Ziel ist Chrome 158 für JavaScript und CSS,
  damit moderne Plattform-Features ohne Fallbacks für alte Browser
  genutzt werden können. Aktuell deklariert das Manifest noch
  Chrome 150 als Minimum.

## Funktionen

### Markdown rendern

- Lokale (`file://`) und freigegebene Remote-Markdown-Dateien rendern
- CommonMark mit GitHub-Flavored Markdown (Tabellen, Strikethrough,
  Task-Listen), Linkify, Sub-/Superscript, Fußnoten, Definitionslisten,
  `==mark==`, `++ins++`, Abkürzungen (Fixture:
  `examples/rendering-fixture.md`)
- Rohes HTML im Dokument wird mit DOMPurify sanitisiert
- Syntax-Highlighting für Codeblöcke (Prism) für die gebündelten
  Sprachen: Bash, JavaScript, JSON, Markdown, Nix, Python, TOML, YAML
  (plus Markup/CSS/Clike aus dem Prism-Core)
- Automatische Erkennung über Dateiendung und Content-Type,
  konfigurierbare Origins und Pfad-Muster
- Auto-Reload bei Dateiänderungen (lokale Dateien und localhost)
- Scrollposition wird gemerkt, Roh- und Render-Ansicht umschaltbar

### Fork-Erweiterungen

- **Frontmatter:** YAML-/TOML-Frontmatter wird als Metadaten-Karte
  unter der ersten Überschrift dargestellt (Badges, Tags, Summary,
  Felder, Roh-YAML aufklappbar)
- **Callouts:** Obsidian-Schreibweise wie `[!info]`, `[!warning]`,
  `[!todo]`, auch einklappbar mit `[!example]-`
- **Inhaltsverzeichnis:** verschachtelt, inklusive Tabellenzeilen als
  Einträge, mit aktiver Spur zur aktuellen Position
- **Tabellen:** sticky Kopfzeile, sortierbar per Klick, Zebra-/Hover-
  Zeilen, tabellarische Ziffern, Zeilen-Anker mit zentriertem Scrollen
  und Flash-Highlight
- **Farb-Spalten:** Farbwörter in Tabellenspalten, deren Kopf `Farbe`
  enthält, werden farbig dargestellt
- **Dateivorschau:** lokale Datei-Links zeigen eine Vollbild-Vorschau
  mit Pfad-Kopfzeile, Codebox, Zeilennummern und Kopier-Button
- **Ordner öffnen:** lokale Links können den enthaltenden Ordner über
  den Native-Messaging-Host `de.moritz.mdv_folder`
  (`tools/mdv-native-host.py`) im Dateimanager öffnen, mit
  Tab-Fallback
- **Systempfade:** Pfade wie `/home/...` im Text werden klickbar und
  öffnen den Dateimanager
- **Weitere Formate:** JSON, Nix, YAML, Bash, JavaScript, Python und
  TOML werden als Quelltext mit Highlighting dargestellt;
  JSON-Link-Checks markieren fehlende lokale JSON-Dateien
- **Inline-Code** ist per Klick kopierbar
- **Debug-Bridge** als Opt-in mit Token (`background/debug.js`,
  `tools/mdv-debug-server.py`) – standardmäßig aus, auch bei unpacked
  Installationen; Einrichtung und Sicherheit stehen in
  [`tools/README.md`](tools/README.md)

### Feste Einstellungen statt Optionsmatrix

Bewusst fest eingestellt: Auto-Reload an, Inhaltsverzeichnis an,
Syntax-Highlighting an, ein Theme (`md-reader`) mit Hell-/Dunkel-/
Auto-Modus. Das Popup schaltet die Erweiterung ein/aus; die
Options-Seite verwaltet Origins und das Extension-Icon.

## Was (noch) nicht geht

Damit diese README nichts verspricht, was der Code nicht hält:

- **Mermaid, MathJax und Emoji-Shortcodes** sind nicht verdrahtet;
  Diagramm-Fences und Formeln bleiben Code bzw. Literaltext.
- **Attribut-Syntax** (`{#id .class}`) ist bewusst deaktiviert, damit
  Dokumente keine Viewer-IDs/-Klassen spoofen können.
- **Syntax-Highlighting** gibt es nur für die oben genannten
  gebündelten Sprachen; andere Fence-Sprachen (z. B. Go, Rust,
  TypeScript) degradieren zu Plaintext.
- Es gibt **keine Store-Installation** dieses Forks; die im Upstream
  verlinkten Chrome-/Firefox-/Edge-Listungen sind nicht dieser Fork.
- Der alte Build (`build/package.sh`) darf **nicht** benutzt werden:
  Er löscht `themes/` und `vendor/` und überschreibt das Manifest mit
  dem Upstream-Stand. Ein neuer, Chrome-only Build ist geplant.

Die vollständige Liste der bekannten Fehler und Baustellen steht in
den [Issues](https://github.com/grapefruit89/markdown-viewer/issues).

## Installation (unpacked)

1. Repository klonen:
   `git clone https://github.com/grapefruit89/markdown-viewer.git`
2. In Chromium `chrome://extensions` öffnen und den
   **Entwicklermodus** aktivieren.
3. **Entpackte Erweiterung laden** und das geklonte Verzeichnis wählen.
4. In den Details der Erweiterung **Zugriff auf Datei-URLs erlauben**
   aktivieren, damit lokale Markdown-Dateien gerendert werden.
5. Für Remote-Dateien in den Erweiterungsoptionen die gewünschten
   Origins freigeben (z. B. `https://raw.githubusercontent.com`).
   Es wird empfohlen, nur die Origins zu erlauben, die wirklich
   gebraucht werden.

Es gibt keine automatischen Updates; Aktualisierung erfolgt per
`git pull` und Neuladen auf `chrome://extensions`.

## Sicherheitshinweise

- Gerendertes HTML wird mit DOMPurify sanitisiert; trotzdem gilt:
  Nur Origins freigeben, denen man vertraut.
- Die **Debug-Bridge** ist für die lokale Entwicklung gedacht und
  standardmäßig aus, auch bei unpacked Installationen. Sie startet nur
  nach ausdrücklichem Opt-in (`mdvDebugBridge: true`) zusammen mit
  einem Token (mindestens 32 Zeichen) in `chrome.storage.local`,
  verbindet sich ausschließlich über Loopback und authentifiziert sich
  gegenseitig per HMAC; der Server startet nur mit
  `MDV_DEBUG_TOKEN`. Details und Einrichtung stehen in
  [`tools/README.md`](tools/README.md).
- Der **Native-Messaging-Host** öffnet nur Ordner innerhalb des
  Home-Verzeichnisses und muss separat als Native Host registriert
  werden; ohne Registrierung greift der Tab-Fallback.

## Projektstruktur

| Pfad | Inhalt |
| --- | --- |
| `manifest.json` | Manifest der unpacked Chromium-Erweiterung |
| `background/` | Service Worker: Erkennung, Injection, Messages, Storage, Ordner-/Debug-Helfer |
| `content/` | Renderer, ToC, Vorschau, Tabellen- und Callout-Logik, CSS |
| `themes/md-reader.css` | Das einzige Theme (hell/dunkel) |
| `popup/`, `options/` | Ein/Aus-Popup und Options-Seite (Origins, Icon) |
| `vendor/` | Eingecheckte Bibliotheken (markdown-it, DOMPurify, Prism, Mithril u. a.) |
| `tools/` | Native-Messaging-Host und Debug-Server (Python) |
| `build/` | Alter Upstream-Build – nicht benutzen, wird ersetzt |

## Roadmap

1. Chrome-only-Bereinigung: ein Manifest, `minimum_chrome_version`
   auf 158, Firefox-/Fremdbrowser-Artefakte und toten Code entfernen.
2. Gängiges Markdown vollständig rendern: Fußnoten,
   Definitionslisten, Mark/Ins, Tabellen-Ausrichtung, Bilder mit
   `srcset`/`picture`, Entscheidung zu Mermaid/MathJax/Emoji.
3. Neuer reproduzierbarer Build, der den Fork-Stand paketiert statt
   ihn zu überschreiben.
4. Fehler aus dem Audit vom 23. Dezember 2026 Issue für Issue
   abarbeiten.

## Lizenz

MIT-Lizenz. Grundlage ist
[simov/markdown-viewer](https://github.com/simov/markdown-viewer);
das Upstream-Copyright bleibt bestehen:

The MIT License (MIT)

Copyright (c) 2013-present, Simeon Velichkov <simeonvelichkov@gmail.com> (https://github.com/simov/markdown-viewer)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
