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

## Steuerung (Stand Phase 3)

| Aktion        | Xbox     | PlayStation | Tastatur/Maus      |
|---------------|----------|-------------|--------------------|
| Laufen        | Linker Stick | Linker Stick | WASD           |
| Angriff (halten = Dauerangriff) | A | ✕ | Leertaste / Linksklick |
| Fähigkeiten 1–3 | X, Y, B | □, △, ○   | 1, 2, 3            |
| Ausweichrolle (kurz unverwundbar) | RB | R1 | Shift          |
| Lebenstrank   | LB       | L1          | Q                  |
| Manatrank     | LT       | L2          | E                  |
| Menü: wählen / bestätigen / zurück | Steuerkreuz, A, B | Steuerkreuz, ✕, ○ | Pfeile, Enter, Esc |

**Zielen geht automatisch:** Die Figur dreht sich immer zum nächsten Gegner in der Nähe.
Der rechte Stick hat bewusst keine Funktion.

## Ordnerstruktur

```
assets/models/   .glb-Modelle aus Blender (kommen in Phase 9, bis dahin Platzhalter)
src/core/        Spielschleife, Eingabe, Kamera
src/entities/    Spielfigur (+ Modell), Gegner, Tierfreund (später Boss)
src/systems/     Welt, Gegnerverwaltung, Fähigkeiten, Geschosse, Effekte (später Loot, Speichern)
src/ui/          HUD, Charaktererstellung, Menü-Navigation (FocusNav), Stylesheet
src/data/        Alle anpassbaren Spielwerte
```

## Werte anpassen

| Was                                        | Wo                                   |
|--------------------------------------------|--------------------------------------|
| Klassenwerte: Leben, Mana, Tempo, Reichweite der Auto-Zielerkennung | `src/data/classes.js` → `stats` |
| Standardangriff & Fähigkeiten (Schaden, Manakosten, Abklingzeit) | `src/data/classes.js` → `basic`, `skills` |
| Farbauswahl, Zufallsnamen                  | `src/data/classes.js` → `PALETTES`, `RANDOM_NAMES` |
| Ausweichrolle, Krit-Schaden                | `src/data/config.js` → `PLAYER`      |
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
- [ ] Phase 4: Loot, Inventar, Gold, Truhen
- [ ] Phase 5: XP, Level-Up, Skilltree
- [ ] Phase 6: Dorf, Shops, Speichern
- [ ] Phase 7: Level „Funkelwald"
- [ ] Phase 8: Endboss Königin Kribbelbein
- [ ] Phase 9: Blender-Modelle, Sound, Feinschliff
