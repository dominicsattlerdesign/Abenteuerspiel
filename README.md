# ✨ Funkelwald-Abenteuer ✨

Ein fröhliches, kinderfreundliches Action-RPG für den Browser (Three.js + Vite).

## Starten

```bash
npm install
npm run dev
```

Danach die angezeigte Adresse (meist http://localhost:5173) im Browser öffnen.
Controller einfach anschließen und eine Taste drücken – das Spiel erkennt ihn automatisch.

## Charaktererstellung

Beim Start erstellst du deine Figur – komplett per Controller:
Steuerkreuz/Stick bewegt den gelben Fokus-Rahmen, **A/✕** bestätigt, **B/○** löscht
in der Bildschirmtastatur ein Zeichen. Mit 🎲 gibt es einen Zufallsnamen.
Mit echter Tastatur kann man den Namen auch direkt tippen.

| Klasse      | Standardangriff | Fähigkeit 1 (X/□) | Fähigkeit 2 (Y/△) | Fähigkeit 3 (B/○) |
|-------------|-----------------|-------------------|-------------------|-------------------|
| 🛡️ Ritter    | Schwertschlag   | Wirbelschlag      | Schildsprung      | Mutiger Ruf (weniger Schaden) |
| 🔮 Zauberin  | Zauberblitz     | Feuerball         | Frostring (verlangsamt) | Sternensprung (Teleport) |
| 🏹 Waldläufer | Pfeil          | Fächerschuss      | Pfeilregen        | Flinke Füße (schneller) |
| 🌿 Druidin   | Dornenblatt     | Heilblüte         | Dornenranken (hält fest) | Tierfreund (Fuchs) |

## Steuerung (Stand Phase 4)

| Aktion        | Xbox     | PlayStation | Tastatur/Maus      |
|---------------|----------|-------------|--------------------|
| Laufen        | Linker Stick | Linker Stick | WASD           |
| Angriff (halten = Dauerangriff) | A | ✕ | Leertaste / Linksklick |
| Fähigkeiten 1–3 | X, Y, B | □, △, ○   | 1, 2, 3            |
| Ausweichrolle (kurz unverwundbar) | RB | R1 | Shift          |
| Lebenstrank   | LB       | L1          | Q                  |
| Manatrank     | LT       | L2          | E                  |
| Aufheben / Truhe öffnen | RT | R2       | F                  |
| Inventar & Ausrüstung | Select (⧉) | Share | I oder Tab   |
| Menü: wählen / bestätigen / zurück | Steuerkreuz, A, B | Steuerkreuz, ✕, ○ | Pfeile, Enter, Esc |

**Beute:** Gold und Tränke werden beim Darüberlaufen eingesammelt, Gegenstände mit RT/F.
Im Inventar zeigt ▲ (grün) an, dass ein Teil besser ist als das angelegte, ▼ (rot) schlechter.
Mit A/✕ öffnet sich das Aktionsmenü: Ausrüsten, Verkaufen, Wegwerfen.

**Zielen geht automatisch:** Die Figur dreht sich immer zum nächsten Gegner in der Nähe.
Der rechte Stick hat bewusst keine Funktion.

## Ordnerstruktur

```
assets/models/   .glb-Modelle aus Blender (kommen in Phase 9, bis dahin Platzhalter)
src/core/        Spielschleife, Eingabe, Kamera
src/entities/    Spielfigur (+ Modell), Gegner, Tierfreund, Truhe
src/systems/     Welt, Gegner, Fähigkeiten, Geschosse, Effekte, Gegenstände, Inventar, Beute
src/ui/          HUD, Charaktererstellung, Inventar, Menü-Navigation (FocusNav), Stylesheet
src/data/        Alle anpassbaren Spielwerte
```

## Werte anpassen

| Was                                        | Wo                                   |
|--------------------------------------------|--------------------------------------|
| Klassenwerte: Leben, Mana, Tempo, Reichweite der Auto-Zielerkennung | `src/data/classes.js` → `stats` |
| Standardangriff & Fähigkeiten (Schaden, Manakosten, Abklingzeit) | `src/data/classes.js` → `basic`, `skills` |
| Farbauswahl, Zufallsnamen                  | `src/data/classes.js` → `PALETTES`, `RANDOM_NAMES` |
| Ausweichrolle, Krit-Schaden                | `src/data/config.js` → `PLAYER`      |
| Seltenheiten (Farben, Häufigkeit, Anzahl Bonuswerte) | `src/data/items.js` → `RARITIES` |
| Waffenschaden & Rüstung pro Stufe          | `src/data/items.js` → `WEAPON`, `BASES`, `ARMOR_GROWTH` |
| Bonuswerte (Affixe) & legendäre Effekte    | `src/data/items.js` → `AFFIXES`, `LEGENDARY_EFFECTS` |
| Verkaufspreise                             | `src/data/items.js` → `PRICES`       |
| Beute-Chancen der Gegner (Gold, Tränke, Gegenstände) | `src/data/items.js` → `ENEMY_DROPS` |
| Truhen (Inhalt, Positionen)                | `src/data/items.js` → `CHEST_TYPES`, `CHEST_SPOTS` |
| Rucksackgröße, max. Tränke                 | `src/data/items.js` → `INVENTORY`    |
| Tränke (Heilmenge, Startanzahl)            | `src/data/config.js` → `POTIONS`, `PLAYER.potions` |
| Gegnerwerte (Leben, Tempo, Schaden, XP)    | `src/data/enemies.js` → `ENEMIES`    |
| Wo Gegnergruppen stehen, Wiederkehr-Zeit   | `src/data/enemies.js` → `SPAWN_GROUPS`, `RESPAWN_DELAY` |
| Kamerawinkel/-abstand                      | `src/data/config.js` → `CAMERA`      |
| Bäume, Gras, Blumen, Glühwürmchen          | `src/data/config.js` → `WORLD`       |
| Ohnmachtsdauer                             | `src/data/config.js` → `FAINT`       |
| Tastenbelegung                             | `src/core/Input.js` (`PAD_BUTTONS`, `KEYS`) |

## Fortschritt

- [x] Phase 1: Grundgerüst – Szene, Kamera, Figur per Controller & Tastatur
- [x] Phase 2: Kampf, 1 Gegnertyp (Grummelpilz), Leben/Mana, HUD
- [x] Phase 3: Charaktererstellung (4 Klassen, je 3 Fähigkeiten)
- [x] Phase 4: Loot (4 Seltenheiten), Ausrüstung, Inventar, Gold, Truhen
- [ ] Phase 5: XP, Level-Up, Skilltree
- [ ] Phase 6: Dorf, Shops, Speichern
- [ ] Phase 7: Level „Funkelwald"
- [ ] Phase 8: Endboss Königin Kribbelbein
- [ ] Phase 9: Blender-Modelle, Sound, Feinschliff
