---
title: "Filament-Inventar (Beispielkopie)"
type: inventory
status: active
summary: "Dokumentierter Filamentbestand für den Bambu Lab P1S mit Materialzuordnung, Einkaufspreisen und OrcaSlicer-Presets."
aliases: [Spulenliste, Filamentlager]
tags: [3d-print, filaments, orca-slicer, inventar]
drucker: Bambu Lab P1S
platte: Textured PEI Plate
duesen_mm: [0.4, 0.2]
slicer: OrcaSlicer
preset_root: /home/moritz/Obsidian/3D-print/orca/
spool_count: 12
preset_count: 27
created: 2026-12-21
updated: 2026-12-23
reviewed: 2026-12-22
related: [_index]
cssclasses: [filament-inventar]
id: filament-inventar
language: de
audience: [human, llm]
canonical_source: https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/filament-inventar.md
snapshot_date: 2026-12-23
example_for: grapefruit89/markdown-viewer
entities:
  spools: 12
  filament_presets: 24
  process_presets: 3
---

# Filament-Inventar

Alle Spulen, Preise und Orca-Presets des Bambu Lab P1S an einem Ort. Die Übersicht ist die **Single Source of Truth**; Details, Belege und Recherche stehen darunter.

> [!info] Beispielkopie für den Markdown Viewer
> Dies ist eine Kopie des [kanonischen Inventars im Obsidian-Vault](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/filament-inventar.md) vom 2026-12-23. Sie dient als realistisches Beispiel- und Testdokument für den [Markdown Viewer](https://github.com/grapefruit89/markdown-viewer): Standard-Markdown, das für Menschen gut lesbar und für LLMs schnell parsebar ist – stabile IDs, explizite Tabellen, jede Abhängigkeit als Link. Bei Abweichungen gilt immer das Original im Vault.

## Dokumentkarte

Für LLMs und Menschen, die nur einen Teil brauchen: Jede Sektion hat einen stabilen Anker, die Abhängigkeiten stehen explizit dabei.

| Sektion | Inhalt | Hängt ab von |
|---|---|---|
| [Übersicht](#übersicht) | Alle 12 Spulen mit Material, Netto, Preis, €/kg, Kauf | [Belege und Quellen](#belege-und-quellen) |
| [Belegte Spulen](#belegte-spulen) | Temperaturen und Orca-Preset-Links pro Spule | [Übersicht](#übersicht), [Orca-Presets](#orca-presets) |
| [Orca-Presets](#orca-presets) | 3 Prozess-Presets, 24 Filament-Presets | [Belegte Spulen](#belegte-spulen) |
| [Abhängigkeiten](#abhängigkeiten) | Spule → Material → Preset → Prozess → Drucker | alle Datensektionen |
| [Druckhinweise](#druckhinweise) | Material- und Spulen-Hinweise | [Belegte Spulen](#belegte-spulen) |
| [Belege und Quellen](#belege-und-quellen) | Codes, SKUs, Bestellungen pro Spule | [Übersicht](#übersicht) |
| [Datenmodell](#datenmodell) | Felddefinitionen, Einheiten, ID-Konventionen | – |
| [Recherchestand](#recherchestand) | Wie Zuordnungen verifiziert wurden | [Belege und Quellen](#belege-und-quellen) |

**Fakten auf einen Blick:** Drucker [Bambu Lab P1S](#übersicht) · 12 Spulen (10× PLA, 1× [PETG](#spule-5), 1× [Nylon](#spule-11)) · 10,5 kg netto · 27 Orca-Presets · offene Preise: [#2](#spule-2), [#3](#spule-3), [#4](#spule-4), [#7](#spule-7).


> [!tip] Inhalt
> [Übersicht](#übersicht) · [Belegte Spulen](#belegte-spulen) · [Orca-Presets](#orca-presets) · [Druckhinweise](#druckhinweise) · [Belege und Quellen](#belege-und-quellen) · [Recherchestand](#recherchestand) · [Abhängigkeiten](#abhängigkeiten) · [Datenmodell](#datenmodell) · [Verwandte Notizen](#verwandte-notizen)

> [!abstract] Setup
> **Drucker:** Bambu Lab P1S · **Platte:** Textured PEI Plate · **Düsen:** 0,4 mm und 0,2 mm
> **Slicer:** OrcaSlicer · **Preset-Root:** `/home/moritz/Obsidian/3D-print/orca/`

> [!info] Pfade und Konventionen
> **Kanonisch:** `/home/moritz/Obsidian/3D-print/orca/` (`filament/`, `process/`)
> **Orca-Sync:** `/home/moritz/.config/OrcaSlicer/user/default/` (automatische Kopien via `orca-clean`)
> **Preise:** €/kg ist der kanonische Vergleichswert; „anteilig“ markiert aufgeteilte Sammelbestellungen.
> **Farben:** Nur die Spalte „Farbe / Spule“ wird farbig hervorgehoben.

> [!warning] Vor dem Druck
> - **Nylon (PA):** gründlich trocknen; auf Textured PEI Trennmittel/Kleber nutzen.
> - **PETG:** trocknen; nicht mit PETG HF verwechseln; bei Stringing `Avoid crossing walls` aktivieren.
> - **Silk PLA:** langsamer drucken, neigt zu Fadenbildung.

> [!todo] Offene Daten
> - [ ] Preise für #2, #3, #4 und #7 nachtragen
> - [ ] Restmenge und Status (versiegelt/angebrochen/leer) pro Spule erfassen
> - [ ] Dichte messen (kommt derzeit aus dem jeweiligen Elternprofil)
> - [x] Alle 12 Spulen sicher zugeordnet
> - [x] 24 Filament-Presets + 3 Prozess-Presets angelegt
>
> Flow Ratio, Pressure Advance und Max Volumetric Speed bleiben unverändert, bis sie gemessen sind.

> [!example]- Änderungshistorie
> - **2026-12-23:** KI-Navigation: TOC-Leiste, `sections:`, `anchors:`; Enums auf `inventory`/`active`.
> - **2026-12-22:** Musterdatei v2: Frontmatter erweitert, Callouts ergänzt, Preset-Links verkürzt, Belege nach unten verschoben, Preise #9/#10 nach Gewicht aufgeteilt.
> - **2026-12-21:** Erstfassung, 12 Spulen erfasst.

## Übersicht

| # | Farbe / Spule | Hersteller / Typ | Material | Netto | Preis | €/kg | Gekauft |
|---|---|---|---|---:|---:|---:|---|
| <a id="spule-1"></a>[#1](#detail-1) | Schwarz matt | SUNLU PLA Matte Black | PLA Matte | 1 kg | 10,90 € anteilig | 10,90 | AliExpress 2025-11-01 |
| <a id="spule-2"></a>[#2](#detail-2) | Grau | Elegoo PLA Grey | PLA | 1 kg | - | - | - |
| <a id="spule-3"></a>[#3](#detail-3) | Dunkelblau | Elegoo PLA Dark Blue | PLA | 1 kg | - | - | - |
| <a id="spule-4"></a>[#4](#detail-4) | Grün | Bambu Lab PLA Basic Green | PLA Basic | 1 kg | - | - | - |
| <a id="spule-5"></a>[#5](#detail-5) | Grün | eSun PETG Solid Green | PETG | 1 kg | 17,64 € | 17,64 | AliExpress 2023-09-29 |
| <a id="spule-6"></a>[#6](#detail-6) | Knochenweiß | Geeetech PLA Bone White | PLA | 1 kg | 6,34 € | 6,34 | AliExpress 2026-02-22 |
| <a id="spule-7"></a>[#7](#detail-7) | Silk White | German RepRap PLA Performance | PLA | 1 kg | - | - | - |
| <a id="spule-8"></a>[#8](#detail-8) | Orange matt | SUNLU PLA Matte Orange | PLA Matte | 1 kg | 10,90 € anteilig | 10,90 | AliExpress 2025-11-01 |
| <a id="spule-9"></a>[#9](#detail-9) | Schwarz | SUNLU PLA Black | PLA | 1 kg | 5,90 € anteilig | 5,90 | Amazon 2025-11-11 |
| <a id="spule-10"></a>[#10](#detail-10) | Weiß | JAYO PLA White | PLA | 1,1 kg | 6,48 € anteilig | 5,90 | Amazon 2025-11-11 |
| <a id="spule-11"></a>[#11](#detail-11) | Schwarz | Eryone Nylon Black | Nylon (PA) | 200 g | 9,24 € | 46,20 | AliExpress 2023-09-30 |
| <a id="spule-12"></a>[#12](#detail-12) | Schwarz / Gold | Eryone Silk PLA Dual Color | PLA Silk | 200 g | 8,93 € | 44,65 | AliExpress 2023-11-24 |

**Bestand:** 12 Spulen · davon 12 sicher zugeordnet, 0 offen.

| Kennzahl | Wert |
|---|---:|
| Spulen gesamt | 12 |
| Netto-Filament gesamt | 10,5 kg |
| Davon PLA (alle Varianten) | 10 Spulen |
| PETG / Nylon (PA) | 1 / 1 Spule |
| Bekannte Einkaufssumme (8 von 12 Spulen) | 76,33 € |
| Günstigster €/kg-Wert | 5,90 €/kg (#9, #10) |
| Orca-Presets | 24 Filament + 3 Prozess = 27 |

> [!success] Zuordnung abgeschlossen
> Alle 12 Spulen sind identifiziert und haben je ein 0,4-mm- und ein 0,2-mm-Preset. Offen sind nur noch die Preise von #2, #3, #4 und #7.

> **Nicht den aktuellen 12 Spulen zugeordnet:** eSUN Upgraded Matte PLA Dark Black (1 kg, 19,79 €, Bestellung vom 2023-08-21) sowie ältere Bestellungen SUNLU PETG Rot (11,37 €) und eSun PLA Matte Milky White (20,35 €) – vermutlich ältere/verbrauchte Rollen.

## Belegte Spulen

| # | Farbe | Hersteller / Typ | Düse | Bett | Orca 0,4 mm | Orca 0,2 mm |
|---|---|---|---|---|---|---|
| <a id="detail-1"></a>[#1](#spule-1) | Schwarz matt | SUNLU PLA Matte Black | SUNLU-Profil | SUNLU-Profil | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Black.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Black%20%280.2%29.json) |
| <a id="detail-2"></a>[#2](#spule-2) | Grau | Elegoo PLA Grey | 215 °C (Hersteller 190–230) | 60 °C (Hersteller 35–65) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Grey.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Grey%20%280.2%29.json) |
| <a id="detail-3"></a>[#3](#spule-3) | Dunkelblau | Elegoo PLA Dark Blue | 215 °C (Hersteller 190–230) | 60 °C (Hersteller 35–65) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Dark%20Blue.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Dark%20Blue%20%280.2%29.json) |
| <a id="detail-4"></a>[#4](#spule-4) | Grün | Bambu Lab PLA Basic Green | Bambu-Profil | Bambu-Profil | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Bambu%20PLA%20Basic%20Green.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Bambu%20PLA%20Basic%20Green%20%280.2%29.json) |
| <a id="detail-5"></a>[#5](#spule-5) | Grün | eSun PETG Solid Green | 240 °C (Hersteller 230–250) | 80 °C (Hersteller 75–90) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/eSun%20PETG%20Solid%20Green.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/eSun%20PETG%20Solid%20Green%20%280.2%29.json) |
| <a id="detail-6"></a>[#6](#spule-6) | Knochenweiß | Geeetech PLA Bone White | 205 °C (Hersteller 185–215) | 55 °C (Hersteller 25–60) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Geeetech%20PLA%20Bone%20White.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Geeetech%20PLA%20Bone%20White%20%280.2%29.json) |
| <a id="detail-7"></a>[#7](#spule-7) | Silk White | German RepRap PLA Performance | 200 °C (Hersteller) | 55 °C (Hersteller) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/German%20RepRap%20PLA%20Performance%20Silk%20White.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/German%20RepRap%20PLA%20Performance%20Silk%20White%20%280.2%29.json) |
| <a id="detail-8"></a>[#8](#spule-8) | Orange matt | SUNLU PLA Matte Orange | 215 °C (Generic PLA) | 60 °C (Generic PLA) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Orange%2002650528A.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Orange%2002650528A%20%280.2%29.json) |
| <a id="detail-9"></a>[#9](#spule-9) | Schwarz | SUNLU PLA Black | 215 °C (Generic PLA) | 60 °C (Generic PLA) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Black.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Black%20%280.2%29.json) |
| <a id="detail-10"></a>[#10](#spule-10) | Weiß | JAYO PLA White | 215 °C (Generic PLA) | 60 °C (Generic PLA) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/JAYO%20PLA%20White.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/JAYO%20PLA%20White%20%280.2%29.json) |
| <a id="detail-11"></a>[#11](#spule-11) | Schwarz | Eryone Nylon Black | 250 °C (Eryone 250–280) | 60 °C | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Nylon%20Black.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Nylon%20Black%20%280.2%29.json) |
| <a id="detail-12"></a>[#12](#spule-12) | Schwarz / Gold | Eryone Silk PLA Dual Color | 215 °C (Generic PLA) | 60 °C (Generic PLA) | [0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Silk%20PLA%20Dual%20Color%20Black%20Gold.json) | [0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Silk%20PLA%20Dual%20Color%20Black%20Gold%20%280.2%29.json) |

> **Düse/Bett:** Temperatur in °C; Angaben wie „SUNLU-Profil“ oder „Bambu-Profil“ bedeuten: Der Wert wird durch das jeweilige Orca-Preset vorgegeben.
>
> Die genaue Charge/das Produktionsdatum der German-RepRap-Spule ist nicht eindeutig; die Temperaturwerte (200 °C / 55 °C) sind in beiden Presets hinterlegt.

## Orca-Presets

### Prozess-Presets

Für Bambu Lab P1S mit Textured PEI Plate:

| Preset | Basis | Besonderheit |
|---|---|---|
| [P1S 0.4 - Funktional](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/process/P1S%200.4%20-%20Funktional.json) | `0.20mm Standard @BBL X1C` | 0,20 mm Schicht, 3 Wände, 5 Deckschichten, 4 Bodenschichten, 30 % Gyroid; Wände zuerst (`Inner/Outer`), Infill-Retraction reduziert, Avoid-crossing-walls aus |
| [P1S 0.4 - Optik](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/process/P1S%200.4%20-%20Optik.json) | `0.12mm High Quality @BBL X1C` | 0,12 mm Schicht, 3 Wände, 6 Deckschichten, 4 Bodenschichten, 20 % Gyroid; `Inner/Outer/Inner`, Wände zuerst, Avoid-crossing-walls an, Seam `aligned_back` |
| [P1S 0.2 - Fein](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/process/P1S%200.2%20-%20Fein.json) | `0.10mm High Quality @BBL X1C 0.2 nozzle` | Feine Details mit 0,2-mm-Düse |

### Filament-Presets

Alle 12 Spulen liegen als 0,4-mm- und `(0.2)`-Variante vor – zusammen **24 Filament-Presets**; die Links stehen in [Belegte Spulen](#belegte-spulen). Kanonische Quelle:

- `/home/moritz/Obsidian/3D-print/orca/filament/` (24 Presets, kanonische Quelle)
- `/home/moritz/Obsidian/3D-print/orca/process/` (3 Prozess-Presets, kanonische Quelle)
- `/home/moritz/.config/OrcaSlicer/user/default/` und aktiver Account-Ordner (automatische Kopien via `orca-clean`)

## Druckhinweise

- **PLA:** Textured PEI Plate mit Spülmittel reinigen; Flow-Kalibrierung pro neuer Rolle einmal laufen lassen.
- **PETG (eSun Solid Green):** vor dem Druck trocknen; nicht mit PETG HF verwechseln; `Avoid crossing walls` aktivieren, falls Stringing auftritt.
- **Bambu PLA Basic Green:** wird im AMS per RFID erkannt.
- **Vase-Modus:** für Deko/Behälter ohne Stabilitätsanspruch; für Funktionsteile [P1S 0.4 - Funktional](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/process/P1S%200.4%20-%20Funktional.json) verwenden.
- **0,2-mm-Düse:** nur für feine Details/Miniaturen, langsamer und mit den `(0.2)`-Presets arbeiten.
- **Eryone Nylon Black (PA):** vor dem Druck gründlich trocknen (Nylon zieht stark Feuchtigkeit); auf der Textured-PEI klebt Nylon sehr stark – Trennmittel/Kleber verwenden; mit 0,2-mm-Düse langsamer drucken und Flow beobachten.
- **Eryone Silk PLA Dual Color:** langsamer drucken (High-Quality-Prozess), da Silk-PLA zu Fadenbildung neigt.

<details>
<summary>Kalibrierungs-Checkliste für eine neue Rolle</summary>

1. Spule wiegen und Restmenge hier eintragen.
2. Flow-Kalibrierung in OrcaSlicer laufen lassen.
3. Pressure Advance mit dem Kalibrierungsmuster prüfen.
4. Ergebnis ins Filament-Preset übernehmen und Preset hier verlinken.

</details>

## Belege und Quellen

- [#1](#spule-1) · `03950610Z` · 2er-Pack 21,79 € (Schwarz/Orange)
- [#2](#spule-2) · `50.203.0040` · `1-2305-0523`
- [#3](#spule-3) · `50.203.0068` · `1-2305-0527`
- [#4](#spule-4) · RFID · Farbcode 10500/10501
- [#5](#spule-5) · –
- [#6](#spule-6) · `700-001-1839` · `BTBF1015BN` · Ref. `3069066822901966` (Gesamt 6,34 €)
- [#7](#spule-7) · `100406` · Charge nicht eindeutig
- [#8](#spule-8) · `02650528A` · SKU `BK OR` (2er-Pack wie #1)
- [#9](#spule-9) · `00650611Z` · Sammelbestellung 12,38 € für SUNLU + JAYO (2,1 kg); nach Gewicht: #9 5,90 €, #10 6,48 €
- [#10](#spule-10) · `00550421A` · Listenpreis laut Nutzer 10,99 €
- [#11](#spule-11) · `PO 230912002`
- [#12](#spule-12) · `PO231011005` · `SKU: B0102092`

## Recherchestand

- **3dfilamentprofiles.com** (im Debug-Browser über die Filament-Suche geprüft):
  - `03950610Z` → Treffer **SUNLU PLA Matte Black** ✅
  - `00650611Z` → kein Treffer (per Amazon-Bestellung vom 11.11.2025 als **SUNLU PLA Black** zugeordnet)
  - `02650528A` → kein Treffer bei 3dfilamentprofiles; per AliExpress-Bestellung vom 01.11.2025 (SUNLU Tech Store, SKU `BK OR`, Doppelpack Schwarz/Orange) als **SUNLU PLA Matte Orange** zugeordnet ✅
  - `00550421A` → kein Treffer (per Amazon-Bestellung vom 11.11.2025 als **JAYO PLA White, 1,1 kg** zugeordnet)
- Die früheren F003-Codes sind per Nutzerangabe geklärt: `PO 230912002` = **Eryone Nylon Black**, `PO231011005` / `B0102092` = **Eryone Silk PLA Dual Color Schwarz/Gold**.
- Weitere Quellen: 3DJake, OCTO24, Herstellerseiten, OrcaSlicer-Systemprofile.
- `02650528A` ist öffentlich nicht als Produkt-/SKU-Code indexiert; es wirkt wie ein Chargen- oder Produktionscode auf dem Spulenetikett. Die Zuordnung zu SUNLU PLA Matte Orange stammt aus der AliExpress-Bestellung mit SKU `BK OR` (Schwarz/Orange-Doppelpack).

## Abhängigkeiten

Jede Spule hängt an genau einem Material, zwei Filament-Presets (0,4 mm und 0,2 mm) und den [Prozess-Presets](#prozess-presets) des [Bambu Lab P1S](#übersicht). Alle Ziele sind verlinkt, damit Mensch und LLM die Kette ohne Suchen verfolgen können.

| Spule | Material | Filament-Preset 0,4 mm | Filament-Preset 0,2 mm | Prozess |
|---|---|---|---|---|
| [#1 Schwarz matt](#spule-1) | SUNLU PLA Matte Black | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Black.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Black%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#2 Grau](#spule-2) | Elegoo PLA Grey | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Grey.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Grey%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#3 Dunkelblau](#spule-3) | Elegoo PLA Dark Blue | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Dark%20Blue.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Elegoo%20PLA%20Dark%20Blue%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#4 Grün](#spule-4) | Bambu Lab PLA Basic Green | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Bambu%20PLA%20Basic%20Green.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Bambu%20PLA%20Basic%20Green%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#5 Grün](#spule-5) | eSun PETG Solid Green | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/eSun%20PETG%20Solid%20Green.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/eSun%20PETG%20Solid%20Green%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#6 Knochenweiß](#spule-6) | Geeetech PLA Bone White | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Geeetech%20PLA%20Bone%20White.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Geeetech%20PLA%20Bone%20White%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#7 Silk White](#spule-7) | German RepRap PLA Performance | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/German%20RepRap%20PLA%20Performance%20Silk%20White.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/German%20RepRap%20PLA%20Performance%20Silk%20White%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#8 Orange matt](#spule-8) | SUNLU PLA Matte Orange | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Orange%2002650528A.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Matte%20Orange%2002650528A%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#9 Schwarz](#spule-9) | SUNLU PLA Black | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Black.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/SUNLU%20PLA%20Black%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#10 Weiß](#spule-10) | JAYO PLA White | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/JAYO%20PLA%20White.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/JAYO%20PLA%20White%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#11 Schwarz](#spule-11) | Eryone Nylon Black | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Nylon%20Black.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Nylon%20Black%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |
| [#12 Schwarz / Gold](#spule-12) | Eryone Silk PLA Dual Color | [Preset 0,4](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Silk%20PLA%20Dual%20Color%20Black%20Gold.json) | [Preset 0,2](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/orca/filament/Eryone%20Silk%20PLA%20Dual%20Color%20Black%20Gold%20%280.2%29.json) | [Prozess-Presets](#prozess-presets) |

### Material-Index

| Material | Spulen |
|---|---|
| PLA / PLA Basic / PLA Matte / PLA Silk | [#1](#spule-1), [#2](#spule-2), [#3](#spule-3), [#4](#spule-4), [#6](#spule-6), [#7](#spule-7), [#8](#spule-8), [#9](#spule-9), [#10](#spule-10), [#12](#spule-12) |
| PETG | [#5](#spule-5) |
| Nylon (PA) | [#11](#spule-11) |

### Hersteller-Index

| Hersteller | Spulen |
|---|---|
| SUNLU | [#1](#spule-1), [#8](#spule-8), [#9](#spule-9) |
| Elegoo | [#2](#spule-2), [#3](#spule-3) |
| Bambu Lab | [#4](#spule-4) |
| eSun | [#5](#spule-5) |
| Geeetech | [#6](#spule-6) |
| German RepRap | [#7](#spule-7) |
| JAYO | [#10](#spule-10) |
| Eryone | [#11](#spule-11), [#12](#spule-12) |

## Datenmodell

Konventionen, damit das Dokument ohne Raten parsebar ist:

| Feld | Bedeutung | Einheit / Format |
|---|---|---|
| `#N` | Stabile Spulen-ID, Anker `#spule-N` (Übersicht) und `#detail-N` (Details) | Ganzzahl, nie wiederverwenden |
| Netto | Filamentmenge der Spule | kg oder g, wie angegeben |
| Preis | Einkaufspreis der Spule; „anteilig“ = aufgeteilte Sammelbestellung | EUR, deutsches Dezimalkomma |
| €/kg | Kanonischer Vergleichswert, Preis ÷ Netto | EUR/kg |
| `-` | Wert unbekannt, **nicht** null | – |
| Düse / Bett | Drucktemperatur; „X-Profil“ heißt: Wert steht im verlinkten Orca-Preset | °C |
| Orca 0,4 / 0,2 | Filament-Preset für die jeweilige Düse | Link auf JSON im Vault |

### Typische Abfragen

| Frage | Antwort steht in |
|---|---|
| Welche Spulen sind PETG oder Nylon? | [Material-Index](#material-index) |
| Welches Preset gehört zu Spule #5 mit 0,2-mm-Düse? | [Abhängigkeiten](#abhängigkeiten), Zeile [#5](#spule-5) |
| Was ist die günstigste Spule pro kg? | [Übersicht](#übersicht), Spalte €/kg sortieren |
| Welche Preise fehlen noch? | `-` in der [Übersicht](#übersicht) |
| Warum ist Spule #8 als SUNLU Matte Orange zugeordnet? | [Recherchestand](#recherchestand), Code `02650528A` |
| Was muss ich vor dem Druck mit Nylon beachten? | [Druckhinweise](#druckhinweise), [#11](#spule-11) |


## Verwandte Notizen

- [_index](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/_index.md) – Index des 3D-Druck-Bereichs im Vault
- [Kanonisches Original](https://github.com/grapefruit89/obsidian-vault/blob/main/3D-print/filament-inventar.md) – diese Kopie kann veralten
- [Markdown Viewer](https://github.com/grapefruit89/markdown-viewer) – Repo, für das diese Beispielkopie liegt

