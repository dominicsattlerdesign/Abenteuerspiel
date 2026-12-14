# ✨ Funkelwald-Abenteuer ✨

Ein fröhliches, kinderfreundliches Action-RPG für den Browser (Three.js + Vite).

## Starten

```bash
npm install
npm run dev
```

Danach die angezeigte Adresse (meist http://localhost:5173) im Browser öffnen.
Controller einfach anschließen und eine Taste drücken – das Spiel erkennt ihn automatisch.

## Steuerung (Stand Phase 1)

| Aktion        | Xbox     | PlayStation | Tastatur/Maus      |
|---------------|----------|-------------|--------------------|
| Laufen        | Linker Stick | Linker Stick | WASD           |
| Zielen        | Rechter Stick | Rechter Stick | Maus          |
| Angriff (Schwung) | A    | ✕           | Leertaste / Linksklick |
| Ausweichrolle | RB       | R1          | Shift              |

Weitere Tasten (Fähigkeiten, Tränke, Menüs) sind in `src/core/Input.js` schon belegt
und werden in den nächsten Phasen mit Leben gefüllt.

## Ordnerstruktur

```
assets/models/   .glb-Modelle aus Blender (kommen in Phase 9, bis dahin Platzhalter)
src/core/        Spielschleife, Eingabe, Kamera
src/entities/    Spielfigur (später Gegner, Boss)
src/systems/     Welt/Level, Kollision (später Kampf, Loot, Speichern)
src/ui/          HUD und Stylesheet
src/data/        Alle anpassbaren Spielwerte
```

## Werte anpassen

| Was                              | Wo                    |
|----------------------------------|-----------------------|
| Laufgeschwindigkeit, Ausweichrolle | `src/data/config.js` → `PLAYER` |
| Kamerawinkel/-abstand            | `src/data/config.js` → `CAMERA` |
| Anzahl Bäume/Blumen/Steine       | `src/data/config.js` → `WORLD`  |
| Stick-Totzone                    | `src/data/config.js` → `INPUT`  |
| Tastenbelegung                   | `src/core/Input.js` (`PAD_BUTTONS`, `KEYS`) |

Schaden, Preise und XP folgen in den nächsten Phasen ebenfalls in `src/data/`.

## Fortschritt

- [x] Phase 1: Grundgerüst – Szene, Kamera, Figur per Controller & Tastatur
- [ ] Phase 2: Kampf, 1 Gegnertyp, Leben/Mana, HUD
- [ ] Phase 3: Charaktererstellung (4 Klassen)
- [ ] Phase 4: Loot, Inventar, Gold, Truhen
- [ ] Phase 5: XP, Level-Up, Skilltree
- [ ] Phase 6: Dorf, Shops, Speichern
- [ ] Phase 7: Level „Funkelwald"
- [ ] Phase 8: Endboss Königin Kribbelbein
- [ ] Phase 9: Blender-Modelle, Sound, Feinschliff
