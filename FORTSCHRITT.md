# Fortschritt: Mega-Update

Klassen-Angriffe, verwobener Fertigkeitsbaum, neue Gegner, Gebiet 2, Quests und ein wachsendes Dorf.
Die Schritte folgen dem Abschnitt „VORGEHEN“ im Auftrag. ⏸ = Halt, Bild zeigen, auf OK warten.

| # | Schritt | Stand |
|---|---|---|
| 1 | Elemente-System mit Schwächen und Widerständen | ✅ erledigt |
| 2 | Zauberin, Waldläufer, Druidin: Combos und Fähigkeiten | in Arbeit |
| 3 | Fertigkeitsbaum ⏸ Aufbau als Bild zeigen | offen |
| 4 | Gegner Gebiet 1 neu ⏸ Übersichtsbild | offen |
| 5 | Level-Skalierung, Gegenstandslevel | offen |
| 6 | Gebiet 2 ⏸ Übersichtskarte | offen |
| 7 | Gegner Gebiet 2 | offen |
| 8 | Riesenskorpion | offen |
| 9 | Handelsposten, NPCs, Quests Gebiet 2, Freischaltung | offen |
| 10 | Teil E ⏸ Dorfplan, 5 NPCs mit Gebäuden | offen |
| 11 | Abschluss-Test | offen |

## 1. Elemente (erledigt)

- `src/data/elements.js`: Feuer, Frost, Blitz und Natur. Je Element: Farbe, Symbol, Wirkung und Obergrenzen.
- Regeln für Schwäche (×1,5) und Widerstand (×0,5); Wirkungen bei Widerstand nur 40 % stark.
- Jeder Gegner hat `weak` und `resist` (`enemies.js`, Boss in `boss.js`).
- Eine gemeinsame Schadensberechnung (`EnemyManager.damage`):
  - Element des Treffers aus der Fähigkeit (`element`, optional `effectChance`)
  - Elementarschaden aus dem Fertigkeitsbaum für alle Angriffe: `player.stats.elem[el] = { add, chance, more }` (kommt in Schritt 3)
  - Köcherpfeile nutzen dieselben Wirkungen (Brand → Feuer, Frost → Frost, Blitz → Blitz)
- Sichtbare Wirkungen:
  - Feuer: Brand mit Glut und Rauch
  - Frost: Reif-Flocken; nach 3 Treffern Eisblock, danach 3 s Pause
  - Blitz: knisternde Funken, springt auf Nachbarn über
  - Natur: Dornenranken an den Füßen, Gift mit grünen Bläschen
- Anzeigen:
  - Schadenszahlen in Element-Farbe
  - „🔥 Schwachstelle!“ bzw. „❄️ Widersteht“ (je Gegner höchstens alle 1,6 s)
- Keine Wirkung stapelt endlos: Brand und Gift erneuern nur, mit Höchstschaden pro Sekunde; Einfrieren und Festhalten haben Pausen.
- Testbild: `docs/kampf/elemente_test.png`

## Entscheidungen

- Gegner, die in Schritt 4 ersetzt werden, haben ihre Schwäche schon jetzt:
  - Krabbelkäfer → Schnecke (Blitz / normal)
  - Stachelchen → Wolf (Feuer / Frost)
- Der Kettenblitz löst die Blitz-Wirkung nur zu 30 % aus, weil er selbst schon springt.
