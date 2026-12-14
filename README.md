# ✨ Funkelwald-Abenteuer ✨

Ein fröhliches, kinderfreundliches Action-RPG für den Browser (Three.js + Vite).

## Starten

```bash
npm install
npm run dev
```

Danach die angezeigte Adresse (meist http://localhost:5173) im Browser öffnen.
Controller einfach anschließen und eine Taste drücken – das Spiel erkennt ihn automatisch.

## Steuerung (Stand Phase 2)

| Aktion        | Xbox     | PlayStation | Tastatur/Maus      |
|---------------|----------|-------------|--------------------|
| Laufen        | Linker Stick | Linker Stick | WASD           |
| Angriff (halten = Dauerangriff) | A | ✕ | Leertaste / Linksklick |
| Wirbelschlag (kostet Mana) | X | □     | 1                  |
| Ausweichrolle (kurz unverwundbar) | RB | R1 | Shift          |
| Lebenstrank   | LB       | L1          | Q                  |
| Manatrank     | LT       | L2          | E                  |

**Zielen geht automatisch:** Die Figur dreht sich immer zum nächsten Gegner in der Nähe.
Der rechte Stick hat bewusst keine Funktion.

Weitere Tasten (Fähigkeiten 2–3, Menüs) sind in `src/core/Input.js` schon belegt
und werden in den nächsten Phasen mit Leben gefüllt.

## Ordnerstruktur

```
assets/models/   .glb-Modelle aus Blender (kommen in Phase 9, bis dahin Platzhalter)
src/core/        Spielschleife, Eingabe, Kamera
src/entities/    Spielfigur, Gegner (später Boss)
src/systems/     Welt, Kollision, Gegnerverwaltung, Effekte (später Loot, Speichern)
src/ui/          HUD und Stylesheet
src/data/        Alle anpassbaren Spielwerte
```

## Werte anpassen

| Was                                        | Wo                                   |
|--------------------------------------------|--------------------------------------|
| Leben, Mana, Regeneration der Figur        | `src/data/config.js` → `PLAYER`      |
| Angriffsschaden, Reichweite, Krit-Chance   | `src/data/config.js` → `PLAYER`      |
| Reichweite der Auto-Zielerkennung          | `src/data/config.js` → `PLAYER.autoTargetRange` |
| Fähigkeiten (Manakosten, Schaden)          | `src/data/config.js` → `SKILLS`      |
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
- [ ] Phase 3: Charaktererstellung (4 Klassen)
- [ ] Phase 4: Loot, Inventar, Gold, Truhen
- [ ] Phase 5: XP, Level-Up, Skilltree
- [ ] Phase 6: Dorf, Shops, Speichern
- [ ] Phase 7: Level „Funkelwald"
- [ ] Phase 8: Endboss Königin Kribbelbein
- [ ] Phase 9: Blender-Modelle, Sound, Feinschliff
