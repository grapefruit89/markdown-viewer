---
title: Rendering-Fixture
type: fixture
status: aktiv
summary: Alle unterstützten Markdown-Erweiterungen auf einer Seite.
tags: [fixture, rendering]
---

# Rendering-Fixture

Diese Datei ist der Testfall für die unterstützten Erweiterungen
(Issues #10, #41, #21). Alles hier muss sauber rendern.

## Fußnoten

Ein Satz mit Fußnote.[^1] Und noch eine.[^lang]

[^1]: Die erste Fußnote.
[^lang]: Eine längere Fußnote mit **Formatierung**.

## Definitionsliste

Begriff
: Die Definition dazu.

Zweiter Begriff
: Erste Definition.
: Zweite Definition.

## Mark, Ins, Abbr, Sub, Sup

==Markierter Text== und ++eingefügter Text++ und H~2~O und x^2^.

Die HTML-Spezifikation beschreibt das.

*[HTML]: HyperText Markup Language

## Task-Liste

- [x] Erledigt
- [ ] Offen
- Normaler Punkt

## Callouts und GitHub-Alerts

> [!NOTE]
> GitHub-Note.

> [!IMPORTANT]
> GitHub-Important.

> [!CAUTION]
> GitHub-Caution.

> [!tldr]
> Obsidian-Alias tldr.

> [!check] Mit `Code` im Titel
> Obsidian-Alias check, Titel mit Inline-Code.

> [!failure]
> Obsidian-Alias failure.

## Code-Fences

Gebündelte Sprache (JavaScript, wird gehighlightet):

```js
const x = 1
```

Nicht gebündelte Sprache (Go, degradiert zu Plaintext, keine Endlosschleife):

```go
package main
```

Ebenfalls nicht gebündelt (Rust, TypeScript):

```rust
fn main() {}
```

```ts
const y: number = 2
```
