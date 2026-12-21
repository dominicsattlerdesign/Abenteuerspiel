# Fortschritt: Mega-Update

Klassen-Angriffe, verwobener Fertigkeitsbaum, neue Gegner, Gebiet 2, Quests und ein wachsendes Dorf.
Die Schritte folgen dem Abschnitt „VORGEHEN“ im Auftrag. ⏸ = Halt, Bild zeigen, auf OK warten.

| # | Schritt | Stand |
|---|---|---|
| 1 | Elemente-System mit Schwächen und Widerständen | ✅ erledigt |
| 2 | Zauberin, Waldläufer, Druidin: Combos und Fähigkeiten | ✅ erledigt |
| 3 | Fertigkeitsbaum ⏸ Aufbau als Bild zeigen | ✅ erledigt |
| 4 | Gegner Gebiet 1 neu ⏸ Übersichtsbild | ✅ erledigt |
| 5 | Level-Skalierung, Gegenstandslevel | ✅ erledigt |
| 6 | Gebiet 2 ⏸ Übersichtskarte | ✅ erledigt |
| 7 | Gegner Gebiet 2 | ✅ erledigt |
| 8 | Riesenskorpion | ✅ erledigt |
| 9 | Handelsposten, NPCs, Quests Gebiet 2, Freischaltung | ✅ erledigt |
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

## 2. Klassen-Angriffe (erledigt)

Alle Zeiten (Ausholen, Schlag, Nachschwung) stehen in `src/data/attacks.js` → `ANIM_TIMING`. Die Blender-Posen werden daraus gebaut (`blender/build_human.py` → `animate_combat`).
Jede Klasse hat eine eigene Kampf-Bereitschaft (`Ready_<Klasse>_<Waffe>`), solange gekämpft wird.

**Zauberin** (Stab)
- Combo:
  1. Blitz aus der Stabspitze
  2. Blitz aus der freien Hand
  3. Stab über den Kopf: Kugel, die im Ring explodiert
- Feuerball: Licht sammeln, Rückstoß, Flammenspur, Funken, glühender Boden
- Frostnova: Stab in den Boden, Eisring, Reif
- Kettenblitz: aus der vorgestreckten Hand
- Ausweichen ist ein Teleport-Schritt: in Funken verschwinden und wieder erscheinen

**Waldläufer** (Bogen)
- Combo: 2 schnelle Schüsse, dann voll ausgezogen mit Rücklehne (durchschlagend, wuchtig)
- Aufgeladener Schuss: Taste halten; ab 60 % Ladung durchschlagend
- Salve: 3 Pfeile im Fächer (Ausbau 5)
- Pfeilregen: Pfeil steil nach oben, dann Regen auf eine markierte Fläche
- Rückwärtssprung-Schuss: kurz unverwundbar
- Pfeile haben die Farbe des Köcher-Elements und bleiben kurz im Boden stecken

**Druidin** (Naturstab)
- Combo:
  1. Rankenpeitsche
  2. Gegenpeitsche
  3. Dornen-Halbkreis aus dem Boden
- Wurzelfalle
- Heilender Kreis: heilt alle 0,5 s innerhalb des Kreises
- Dornenhaut: weniger Schaden, Angreifer bekommen Dornen-Schaden zurück
- Tierfreund Waldwolf:
  - Modell aus Blender (`blender/build_companions.py` → `waldwolf.glb`): helles Fell, leuchtende Blätter-Markierung, klar als Freund erkennbar
  - Beine, Kopf und Schweif bewegt das Spiel
  - Erscheint aus einem Blätterwirbel
- Bei Druiden-Zaubern wirbeln Blätter und sprießen Blumen

**Selbstkritik „so wuchtig wie der Ritter?“**
- Fernkampf wirkt jetzt deutlich wuchtiger:
  - Ausholen
  - Rückstoß bei der Figur
  - Hit Stop, Blitz und Kamerawackeln beim Einschlag
  - Finisher mit Bodenglühen bzw. Explosionsring
- Die Druiden-Combo trifft im Nahbereich und fühlt sich am ehesten wie der Ritter an.
- Noch schwächer als beim Ritter:
  - Die ersten beiden Zauberblitze, weil sie bewusst schnell und klein sind. Wucht kommt erst mit dem dritten Schlag.

Bildfolgen und Videos: `docs/kampf/klassen/`

## Zwischenschritt: Schattenwölfe (Wunsch nach dem Baum-OK)

- Modell: `blender/build_shadowwolf.py` → `assets/models/schattenwolf.glb`, Bild `docs/gegner/schattenwoelfe.png`
- Aussehen:
  - fast schwarzes Fell mit violett-grauem Schimmer, Schattenschwaden an Rücken, Schwanz und Beinen
  - ausgemergelt: lange dünne Beine, Rippen-Andeutung, Stachelkamm
  - spitze Schnauze, gefletschte Zähne, angelegte Ohren
  - Augen ohne Pupillen
- Stufen-Teile, je nach Stufe eingeblendet:
  - `tier2_smoke`: dichterer Rauch
  - Graumähne: `elite_mane`, `elite_cracks`, `elite_eyes` (glutrot)
- Verhalten (seit Schritt 4 im Spiel):
  - tauchen aus Schattenpfützen auf
  - Rauchspur beim Laufen
  - lauern geduckt, umkreisen den Spieler, springen abwechselnd an
  - verzerrtes Heulen mit Hall
  - zerfallen beim Besiegen in Rauch, die Augen erlöschen zuletzt
  - Graumähne: Aura, die nahe Wölfe stärkt
- Der Tierfreund der Druidin bleibt hell, mit Blättern.

## 3. Fertigkeitsbaum (erledigt)

- Entwurf: `docs/baum/baum_entwurf.png`, 197 Knoten
- Aufbau:
  - Elementar-Herz in der Mitte
  - Ring 1
  - Speichen
  - Startring mit den 4 Klassen und 4 Element-Toren
  - Klassen-Fächer (3 Äste)
  - Element-Keile
  - 2 äußere Ringe, die alles verweben
- Wege:
  - Nachbarklasse 6 Punkte
  - Gegenüber 12 Punkte
  - Element-Herz 8 Punkte
  - Elementar-Herz 6 Punkte
- Umgesetzt in `src/data/skilltree.js` (Baum-Version 3):
  - Element-Werte `<el>Add/Chance/More` und je Element-Herz eine Sonderwirkung:
    - Brand stärker
    - früher Einfrieren
    - Blitz springt öfter
    - Ranken halten länger
  - Player rechnet sie in `stats.elem` um; `EnemyManager` wendet sie an.
- Ansicht (`SkillTreeScreen`):
  - Tortenstücke je Bereich
  - Filter-Knöpfe (Alle, Fähigkeiten, Leben & Schutz, Angriff, Mana & Tempo, Feuer, Frost, Blitz, Natur), Controller: RT / Taste F
  - Wegvorschau: Knoten wählen → ganzer Weg leuchtet, A lernt ihn auf einmal
  - Steuerkreuz und Stick springen zum nächsten Knoten in Richtung
- Alte Spielstände (Baum-Version 2): alle Punkte zurück, Hinweis „Neuer verwobener Fertigkeitsbaum – mit Elementen!“
- Neue Fähigkeiten (Aufgeladener Schuss, Rückwärtssprung-Schuss, Dornenhaut) sind jetzt erlernbar.
- Bilder: `docs/baum/baum_spiel_nah.png`, `docs/baum/baum_spiel_filter_blitz.png`

## 4. Gegner Gebiet 1 (erledigt)

- Neue Modelle im Stil von Königin Kribbelbein:
  - Skript `blender/build_enemies.py`: Grummelpilz, Panzerschnecke, Dornpuste („Pusteblume“), Spinnchen
  - Schattenwolf aus dem Zwischenschritt
  - Bisher waren alle Gebiet-1-Gegner Platzhalter aus Kugeln und Kegeln im Code.
- 3 sichtbare Stufen je Gegner:
  - Teile `tier2_*` und `elite_*` blendet `Enemy.js` ein, nicht benötigte werden entfernt.
  - Leuchtteile werden je Stufe heller.
  - Stufen-Kontur: dünner bei feingliedrigen Modellen, Leuchtteile ohne Kontur.
- Bewegung: `src/entities/EnemyRig.js`. Die Teile werden je Zustand gedreht:
  - Pilz: Watschelgang und Armstoß
  - Spinne: Viererschritt
  - Pflanze: Kopf zieht zurück und bläht sich auf
  - Schnecke: Augenstiele ein, Haus sinkt
  - Wolf: Kreuzgang, geduckt, Sprung
- Ersetzt:
  - Krabbelkäfer → Panzerschnecke (schwach Blitz, widersteht Waffen). Im Haus nimmt sie nur 35 % Schaden, außer durch Blitz.
  - Stachelchen → Schattenwolf (schwach Feuer, widersteht Frost)
- Schattenwolf im Spiel (neues Verhalten `prowl`):
  - lauert als Schattenpfütze mit blinzelnden Augen
  - steigt mit verzerrtem, hallendem Heulen auf (`Audio.howl`)
  - umkreist die Figur geduckt
  - springt mit Zielkreis an, immer nur einer aus dem Rudel zugleich (`EnemyManager.packFree`)
  - Rauchspur (`src/systems/ShadowFx.js`, dunkle Schwaden)
  - Besiegt: löst sich in Rauch auf, die Augen erlöschen zuletzt
  - Rudelführer Graumähne: Aura-Ring (9 m), Wölfe darin +25 % Schaden, +15 % Tempo, hellere Augen
  - Ein Wolf im Lager bringt immer einen zweiten mit.
- Auftrag „Eisen für die Esse“: Die Eisenbrocken kommen jetzt von Panzerschnecken.
- Galerie, Screenshots, `GEGNER.md` (neue Spalte Schwach/Widersteht) und README sind aktualisiert.
- Übersichtsbild: `docs/gegner/gebiet1_uebersicht.png`

## 5. Level-Skalierung (erledigt)

- Alle Formeln stehen in `src/data/scaling.js`:
  - Gegner: Leben ×(1 + 0,3·(L−1))·1,045^(L−1), Schaden ×(1 + 0,18·(L−1))·1,03^(L−1)
    - Leben: Level 6 ×3,1 · Level 8 ×4,1 · Level 14 ×8,7
    - Schaden: Level 6 ×2,2 · Level 14 ×4,9
    - Gegner in Gebiet 2 sind dadurch deutlich stärker als in Gebiet 1.
  - XP pro Gegner: Grundwert × (1 + 0,7·(L−1))·1,065^(L−1). Grundwerte in `progression.js`: normal 20, stark 50, Elite 140, Boss 230.
  - XP-Abzug für zu schwache Gegner: 3–5 Level unter der Figur 25 %, mehr als 5 Level 5 %.
  - Ausrüstung: Waffenschaden ×(1 + 0,25·(L−1))·1,03^(L−1), Rüstung ×(1 + 0,3·(L−1))·1,03^(L−1). Höhere Gebiete geben also bessere Grundwerte.
- Gebietsstufen stehen in `areas.js` (`stufe` pro Gebiet, `AREA_LEVELS`):

  | Gebiet | Gegnerlevel | Boss | Figur am Ende |
  |---|---|---|---|
  | Funkelwald | 1–6 | 8 | 7–8 |
  | Glutsand-Weiten | 8–14 | 16 | 14–15 |
  | Frostgipfel, Nebelmoor, Muschelküste, Schildkröteninsel, Himmelsfels | 16–30 | 20–32 | bis 30 |

  - Funkelwald-Zonen: Lichtung 1–2, Pilzhain 3–4, Dornen 4–5, Spinnenweg 5–6. Wächter sind 1 Level höher, aber höchstens 6 (`cap`).
  - Truhen haben Level 2–6, die Goldtruhe +1.
  - Königin Kribbelbein ist jetzt Level 8 und wird „ab Level 7“ empfohlen. Leben und Schaden sind gleich geblieben. Ihre Helfer haben Boss-Level − 3.
  - Glutsand heißt jetzt „Glutsand-Weiten“. Freischaltung: Sieg über den Funkelwald-Boss. Das Gebiet bleibt bis Schritt 6 „in Entwicklung“.
- Gegenstandslevel = Gegnerlevel. Der Boss gibt jetzt Level 8 statt Level + 1.
- Mindeststufe zum Tragen = Gegenstandslevel − 1. Das gilt für Waffen, Schilde, Köcher und Rüstung.
  - Tooltip: „Benötigt Level X“, rot mit 🔒, wenn die Figur zu niedrig ist.
  - Rucksack und Schmied zeigen ein 🔒 statt ▲/▼.
  - Anlegen wird verweigert: „Dafür brauchst du Level 6 – du bist Level 3.“
- Händler: Die Ware richtet sich nach dem höchsten freigeschalteten Gebiet.
  - Gegenstandslevel = Figur-Level, begrenzt auf die Gegnerlevel des Gebiets + 1.
  - Neue Ware nach jeder Rückkehr aus einem Gebiet.
  - Für den Handelsposten in Gebiet 2 steht schon eine eigene, bessere Einstellung bereit (`SHOP_LEVELS.tradingPost`: Level bis +2, mehr Seltenes).
- Weltkarte: Unter jedem Gebiet steht ein Schild „⚔️ Level von–bis“, auch bei unerforschten Gebieten. Das Seitenfeld zeigt das empfohlene Level.
- Auftrags-XP ×2,5, passend zu den neuen Gegner-XP.

### Prüfung

`node tools/sim_xp.mjs`: Gebiet 1 nutzt die echten Lager, Gebiet 2 ist eine Hochrechnung, bis es gebaut ist.

| | Level (Spanne) |
|---|---|
| Gebiet 1 vor dem Boss | 7 (7–8) |
| Gebiet 1 nach dem Boss | 8 (7–8) |
| Gebiet 2 nach dem Boss (Hochrechnung, 1,3× so viele Gegner) | 14 (13–15) |

Durchlauf im echten Spiel mit der Debug-Statistik (neuer Ritter, alle Lager, Truhen und Aufträge, dann der Boss), 4 Durchgänge:

| Durchgang | Gegner | XP vor dem Boss | Level vor dem Boss | XP nach dem Boss | Level nach dem Boss |
|---|---|---|---|---|---|
| 1 | 44 | 9.671 | 7 | 11.780 | 8 |
| 2 | 45 | 9.503 | 7 | 11.612 | 8 |
| 3 | 45 | 8.534 | 7 | 10.643 | 8 |
| 4 | 46 | 9.183 | 7 | 11.292 | 8 |

- Ziel 7–8 ist erreicht. Gebiet 2 wird nach dem Bau (Schritte 6–8) mit dem echten Durchlauf geprüft und nachgestellt.
- Zwei Zwischenstände wurden verworfen:
  - Zonen 1–5 mit XP-Faktor 0,8: Der Abzug für schwache Gegner griff zu früh, weil die Figur schneller stieg als die Zonen. Ergebnis: Level 7.
  - Zonen 1–6 mit XP-Faktor 0,8: Ergebnis Level 8–9, das war zu hoch.
- Skillpunkte: 1 pro Level, also 29 bis Level 30, plus Auftragspunkte (Funkelwald: 3). Sie verteilen sich damit von selbst über alle Gebiete.

## 6. Gebiet 2: Glutsand-Weiten, Landschaft (erledigt)

Übersichtskarte: `docs/bilder/glutsand_uebersicht.png`. Daten: `src/data/glutsand.js`, Szene: `src/areas/glutsand/`, Modelle: `blender/build_glutsand.py` (glutsand.glb, obelisk.glb).

- **Größe:** 100 × 312 m, viermal so breit wie der Funkelwald-Streifen. Der Hauptweg schwingt weit nach links und rechts.
- **Zonen** (Gegnerlevel):

  | Zone | Gegnerlevel |
  |---|---|
  | 🌵 Kaktussteppe | 8–9 |
  | 🏜️ Dünenmeer | 10–11 |
  | 🦅 Geierschlucht | 12–13 |
  | ☀️ Sonnentempel | 13–14 |

  Jede Zone hat eigenes Licht, ein eigenes Banner und eine eigene Farbe in der Fortschrittsleiste.
- **Orte:**
  - Handelsposten „Staubkrug“ mit Platz für 2 Händler (die Händler selbst kommen in Schritt 9)
  - Oase mit bewegtem Wasser, Palmen und Wegstein
  - Felsbogen über dem Weg
  - drei Tempelruinen: Säulen, Mauer mit Steinkopf, Sonnenschrein
  - 10 Tafelberge, die die Schlucht eng machen
  - Sonnentempel als Boss-Arena (Radius 13, Eingang im Süden)
- **Wegsteine:** 5 Sandstein-Obelisken (Glutsand-Tor, Oase, Dünenkamm, Geierschlucht, Tempelvorhof).
- **Pflanzen:** Saguaro, Feigen- und Fasskaktus, Büsche, Grasbüschel, Steine und Palmen. Sie sind instanziert, die Dichte gilt je Zone, und große Kakteen sind Hindernisse.
- **Atmosphäre:**
  - hohe Dünen außerhalb des Spielfelds
  - Sandwellen im Dünenmeer, roter Boden in der Schlucht
  - Staubteufel und Steppenroller, Hitzeflimmern in der Ferne
  - wolkenloser Himmel
  - eigene Wüstenmusik mit Windböen und Falkenruf
- **Lager und Truhen:**
  - 16 Gegnerlager entlang des Wegs, je Zone mit einem Wächter-Lager mit Elite. Seit Schritt 7 mit den Wüstengegnern.
  - 8 Truhen (4 Holz, 3 Silber, 1 Gold) mit Level 8–14.
- Das Gebiet bleibt „in Entwicklung“. Die Freischaltung kommt in Schritt 9.
- **Allgemeine Erweiterungen**, an anderen Gebieten ändert sich nichts:
  - Terrain: `outerHeight`, `groundTint`, `groundNoise`, `pathSoft`, `pathEnd`, Nebenwege `paths`
  - Welt: `reserved`, `cloudShadows`
  - Landmarks mit Größe `s` und beliebiger Datei
  - Trees mit beliebiger Datei und Kachelgröße
  - HUD-Fortschrittsleiste je Gebiet
  - Hitzeflimmern in der Nachbearbeitung

### Prüfung

- Reisen ins Gebiet, alle 5 Wegsteine, 8 Truhen und 16 Lager werden erzeugt, keine Fehler in der Konsole. Funkelwald und Dorf sind unverändert, der Build läuft.
- **Gefundener Fehler:** große, treppenartige Flecken auf dem Sand.
  - **Ursache:** Wegrand und Lagerplätze wechselten auf weniger als einem Meter von hell nach dunkel, feiner als das Bodenraster (1,1 m). Im Wald verdeckt Gras das.
  - **Lösung:** weicher Wegrand (`pathSoft`) und ein hellerer Weg.
- Ein Lager hinter dem Tempel und der Weg durch die Arena wurden behoben: Lager stehen nur noch vor dem Tempel, und der Weg endet im Tempelhof.

## 7. Gegner Gebiet 2 (erledigt)

Übersichtsbild: `docs/gegner/gebiet2_uebersicht.png`, Einzelbilder in `screenshots/gegner/`, Tabelle in `GEGNER.md`.
Modelle: `blender/build_desert_enemies.py` (kaktus.glb, skorpion.glb, schlange.glb, geier.glb, je mit `tier2_*`/`elite_*`-Teilen).
Verhalten: `src/entities/desertAI.js`, Bewegung der Teile: `src/entities/EnemyRig.js`, Werte: `src/data/enemies.js`.

| Gegner | Schwach / Widersteht | Verhalten | Elite |
|---|---|---|---|
| Lebender Kaktus | Feuer / Natur | steht getarnt zwischen echten Kakteen (Gesicht eingezogen), wacht nah auf, hält Abstand, Stachel-Fächer (3, Stufe 2: 4) | „Blühender Stachelkönig“: Blüte, 5 Stacheln, jeder 3. Angriff Rollangriff mit Warnstreifen |
| Skorpion | Frost / Feuer | zwickt mit Warnring; ist die Figur weiter weg, gräbt er sich ein (unangreifbar), wandert als Sandhügel unter sie, Zielkreis, bricht heraus | „Zangenfürst“: packt zu – Figur 0,9 s festgehalten („🦂 Gepackt!“), zwickt nach |
| Sandschlange | Frost / Natur | schwimmt als Wellenlinie unter dem Sand (unangreifbar), taucht auf Abstand auf, spuckt Gift, taucht wieder ab | „Giftzunge“: spuckt zweimal, Giftpfützen (4,5 s) |
| Geier | Blitz / Feuer | sitzt am Boden, hebt ab, kreist über der Figur; Schatten gleitet zum Ziel und wird dunkler + Zielkreis, dann Sturzflug; danach 1,7 s am Boden (gut zu treffen). Immer nur einer stürzt zugleich | „Aasfürst Schattenschwinge“ |

- **Zonen-Mischung** (`src/data/glutsand.js`):
  - Kaktussteppe: vor allem Kakteen
  - Dünenmeer: Schlangen und Skorpione
  - Geierschlucht: Geier
  - Sonnentempel: alle vier gemischt
- **Neu im Spiel allgemein:**
  - Spielfigur kann festgehalten werden (`Player.hold`)
  - Gegner können unangreifbar sein (`untargetable`, z. B. eingegraben)
  - Geschoss-Arten Stachel und Giftkugel
  - Giftpfützen
  - Sandstaub-Effekt (`Effects.dust`)
  - fliegende Gegner (`flyY`) mit Bodenschatten
  - die Galerie zeigt auch die Wüstengegner im Angriff
- **XP:** Die echten Lager haben 58 Gegner, etwas mehr als die Hochrechnung in `tools/sim_xp.mjs` (52). Mit 58 Gegnern: Ende Gebiet 2 vor dem Boss knapp Level 14 (Level 13 mit 9075/10118 XP, Spanne 12–14), nach dem Boss Level 14. Das Ziel ist erreicht, deshalb sind keine Änderungen nötig.

### Prüfung

- Glutsand mit echten Lagern: 58 Gegner, 5 Wegsteine, 8 Truhen, keine Fehler. Funkelwald, Dorf und Vorlage-Gebiet sind unverändert, der Build läuft.
- Test mit allen 4 Gegnern in allen 3 Stufen neben der Figur, keine Fehler in der Konsole. Alle Angriffe treffen und lassen sich ausweichen:
  - Kaktus: Stachel-Fächer
  - Skorpion: Zwicken, Packen (Elite), Eingraben, Sandhügel, Ausbruch
  - Schlange: Abtauchen, Auftauchen, Spucke, Giftpfützen (Elite)
  - Geier: Abheben, Kreisen, Schatten, Sturzflug, Landen
- **Anpassungen nach dem Test:**
  - Kaktus bemerkt die Figur etwas früher (8 statt 7,5)
  - Giftpfütze macht weniger Schaden (0,25 statt 0,35 × Grundschaden), weil man sonst zu schnell viel verliert

## 8. Boss Gebiet 2: Sandtyrann Glutstachel (erledigt)

Bilder: `docs/boss/sandtyrann_drehteller.png` (Modell), `docs/boss/sandtyrann_intro.png`, `docs/boss/sandtyrann_angriffe.png`,
`docs/boss/sandtyrann_phasen.png`, `docs/boss/sandtyrann_tod.png`, Galerie `screenshots/gegner/sandtyrann_*.png`, Tabelle in `GEGNER.md`.

- **Modell** (`blender/build_scorpion_boss.py` → `assets/models/sandtyrann.glb`): ein Skelett-Modell, jedes Teil hängt starr an einem Knochen.
  - Größe: etwa 11 m lang, der Stachel ragt 5,5 m hoch. Das ist rund fünfmal so groß wie die Figur.
  - Beine: genau 8, je 4 Knochen. Die Füße setzt das Spiel per IK auf den Boden (`BossRig.js`, wie bei Kribbelbein).
  - Scheren: 2, mit beweglichem Finger.
  - Schwanz: 5 Glieder und ein Stachel.
  - Augen: 8, sie erlöschen beim Sieg nacheinander.
  - Glühende Nähte auf dem Rücken.
  - Das Skript prüft beim Bauen, dass es 8 Beine, 2 Scheren und 8 Augen sind.
- **Verhalten** (`src/entities/SandBoss.js`, Zahlen in `src/data/sandboss.js`): Der Boss nutzt den Kampf-Rahmen von Königin Kribbelbein. `Boss.js` liest seine Zahlen jetzt aus `cfg` statt fest aus `boss.js`, Kribbelbein bleibt unverändert.
  - **Schwach gegen Frost, widersteht Feuer.**
  - **Intro:**
    - Der Tempelhof bebt, ein Sandhügel wölbt sich.
    - Er bricht aus dem Sand, reckt Scheren und Stachel, dann erscheint der Name.
    - A überspringt das Intro. Beim zweiten Versuch ist es kurz.
  - **Angriffe** (alle mit Ankündigung):
    - Scherenhieb: roter Fächer.
    - Zangengriff: roter Streifen.
    - Stachelstoß: roter Zielkreis. Er pirscht heran, der Schwanz zittert und schnellt über den Kopf (kleine Vorwärtsrechnung, damit der Stachel im Kreis landet). Danach steckt der Stachel kurz fest – Zeit zum Zurückschlagen. Es bleibt eine Giftpfütze.
    - Giftstrahl: orange Kreise.
    - Stachelsalve: Warnstreifen.
    - Abtauchen: Er gräbt sich ein und ist unter der Erde unangreifbar. Ein Sandhügel jagt die Figur 2,2 s lang, dann erscheint ein Zielkreis für 1 s und er bricht heraus.
  - **Phase 2:** Er ist schneller, gräbt sich öfter ein und ruft kleine Skorpione aus dem Sand (Gegner `skorpion`, Boss-Level − 3).
  - **Phase 3:**
    - Sandsturm: Die Arena wird dunkler, der Sandwall zieht sie in 25 s von 12,5 auf 8,5 m zusammen.
    - Neuer Angriff Stachelregen.
    - Stachelstoß und Ausbruch schleudern zusätzlich einen Dornenkranz.
  - **Arena:** Ein Sandwall am Rand hält die Figur schon ab Phase 1 im Tempelhof. Die Bodenmarkierungen liegen über den Steinplatten (`floorY`).
  - **Besiegt:**
    - Er bricht zusammen und der Schwanz sackt herab.
    - Die Augen erlöschen nacheinander.
    - Er zerfällt zu Sand, übrig bleibt ein Sandhaufen.
    - Danach: Beute, XP, beim ersten Sieg 600 Gold, Heimreise-Portal.
- **Im Spiel:**
  - Kurz vor dem Tempel erscheint eine Warnung mit „Empfohlen ab Level 14“.
  - Betritt man den Hof, beginnt der Kampf.
  - Die Kamera geht weiter weg (Zoom 1,55), weil der Boss so groß ist.
  - Wird die Figur ohnmächtig, wacht sie am Wegstein „Tempelvorhof“ auf.
  - Der Sieg wird gespeichert (`quest.sandBossDefeated`). Damit gilt die Freischalt-Bedingung „Boss Glutsand“ für das nächste Gebiet.
  - Bosskämpfe funktionieren jetzt in jedem Gebiets-Modul (`game.bossFight` mit `cfg`, `center`, `radius`).
- **Werte (Level 16):** 22000 Leben, Treffer 14–45. XP-Grundwert wie Kribbelbein, auf Level 16 sind das 6803 XP.

### Prüfung und Abstimmung

Kampf-Bot wie bei Kribbelbein (weicht mit 65 % richtig aus, Tränke unter 45 % Leben), magische Ausrüstung, Figur Level 15 (Ende Gebiet 2):

| Boss-Leben | Klasse | Level | Dauer | erlittener Schaden | Tränke | Ergebnis |
|---|---|---|---|---|---|---|
| 19800 | Ritter | 16 | 89 s | 101 | 3 | gewonnen |
| 19800 | Ritter | 15 | 112 s | 141 | 0 | gewonnen |
| 19800 | Waldläuferin | 15 | 120 s | 478 | 2 | ohnmächtig in Phase 3 |
| 22000 | Waldläuferin | 15 | 69 s | 421 | 3 | ohnmächtig in Phase 2 |
| 22000 (neue Werte) | Ritter | 15 | 103 s | 140 | 0 | gewonnen |
| 22000 (neue Werte) | Waldläuferin | 15 | 100 s | 448 | 3 | ohnmächtig in Phase 3 |

Der Test-Bot weicht nur 65 % der Angriffe aus und hält als Waldläuferin zu wenig Abstand (Prankenhieb und Vorstoß trafen 165 Schaden). Wer gezielt Abstand hält und Frost nutzt, schafft den Kampf; ein erster Fehlversuch ist bei einem Gebietsboss gewollt.

- **Danach angepasst:**
  - Leben von 19800 auf 22000, Stachelstoß 34–45 statt 38–50.
  - Nach dem zweiten Test: Ausbruch 28–38 statt 34–46, Stachelsalve 12–16 statt 14–19, Zielkreis beim Abtauchen 1 s statt 0,8 s.
- **Fehler, die die Tests gefunden haben:**
  - Beim Anlauf zum Stachelstoß lief der Boss rückwärts: die Länge wurde nach dem Normieren gelesen.
  - Die Bodenmarkierungen lagen unter den Steinplatten des Tempels.
- Alle Angriffe einzeln mit Bildfolge geprüft (`docs/boss/`), keine Fehler in der Konsole. Glutsand, Funkelwald (mit Kribbelbein) und Dorf laufen unverändert, der Build läuft.

## 9. Handelsposten, Leute und Aufträge in den Glutsand-Weiten (erledigt)

- **Freischaltung:** Die Glutsand-Weiten sind jetzt `gesperrt` statt „in Entwicklung“ und öffnen sich nach dem Sieg über Königin Kribbelbein.
  - Banner „Ein neuer Weg hat sich geöffnet!“ mit Klang.
  - Beim nächsten Öffnen der Weltkarte zieht der Nebel über dem Gebiet ab, das Schloss springt mit Lichtring und Funken auf, Name und Symbol erscheinen (`WorldMapScreen`, `REVEAL`).
  - Gesehene Gebiete stehen im Spielstand (`areas.seen`). Ältere Spielstände, in denen Kribbelbein schon besiegt ist, bekommen die Meldung kurz nach dem Laden.
- **Zwei neue Figuren** aus dem gemeinsamen Grundkörper (`npcs.json`, `blender/build_villagers.py`), mit neuer Wüstenkleidung:
  - `poncho`: weites Tuch über Schultern und Oberarmen, zwei Streifen.
  - `hat_wide`: breiter Filzhut mit Delle und geschwungener Krempe.
  - **Händlerin Samira** 🧺 (Kopftuch, Poncho, langes Kleid) steht vor ihrem Marktstand.
  - **Kundschafter Ruben** 🤠 (Hut, Poncho, Schnurrbart) steht vor dem Haus.
- **Leute in Gebieten:** `Game.spawnAreaNpc(id, icon, x, z, blick)`. Die Figuren atmen, winken, drehen sich zur Spielfigur, haben Porträts im Gespräch und 📜/✅ über dem Kopf.
- **Laden am Handelsposten:** Samira verkauft Ware der Gebietsstufe Glutsand (`SHOP_LEVELS.tradingPost`: bis 2 Level über den Gegnern, 25 % selten, 5 % legendär). Neue Ware nach jedem Besuch im Dorf; die Ware steht im Spielstand.
- **Neuer Wegstein** „Handelsposten Staubkrug“ (`gs_posten`) neben dem Lager.
- **Hauptgeschichte (3 Schritte):**
  1. *Ein Brief für den Staubkrug*: Oma Linde schickt einen Brief an Ruben (Botengang, auch der Pfeil am Boden führt im Dorf zur Reisestation).
  2. *Spuren am Sonnentempel*: Ruben will Beweise. Drei riesige Panzerschuppen liegen vor dem Tempel (glühende Risse, Lichtstrahl).
  3. *Sandtyrann Glutstachel*: Ruben erklärt Schwäche (Frost) und Widerstand (Feuer). Der Sieg zählt auch, wenn er schon vorher gelungen ist.
- **Nebenaufträge am Handelsposten:**
  - Samira: *Geierfedern* (6 von Geiern) und *Verlorene Wasserflaschen* (4 Flaschen im Dünenmeer abseits des Wegs).
  - Ruben: *Der Wächter der Dünen*. Das Wächterlager am Ende des Dünenmeers hat jetzt immer einen Elite-Skorpion (`eliteType` in `glutsand.js`).
- **Auftragssystem erweitert** (gilt für alle späteren Gebiete, siehe `NEUES_GEBIET.md`, Abschnitt 4b):
  - Fundstücke in jedem Gebiet und an mehreren festen Orten (`target.spots`).
  - Boss-Aufträge je Gebiet (`target.boss`).
  - Auftraggeber außerhalb des Dorfs (`QUEST_GIVERS[id].area/at`).
  - Richtungspfeil zeigt im Dorf zur Reisestation.
- **Geprüft:**
  - Freischaltung, Weltkarten-Animation (Bildfolge), Annahme bei Oma Linde, Reise, Botengang, Belohnung, alle Angebote von Ruben und Samira, Laden.
  - Flaschen und Schuppen einsammeln, Boss-Auftrag.
  - Elite-Skorpion im Wächterlager (Level 11).
  - Kräuter und Holzschwert im Funkelwald wie bisher.
  - Gebietstest Dorf/Funkelwald/Frostgipfel, Build. Keine Fehler in der Konsole.

## 10. Sonnental wächst: Bewohner retten, Auftragstafel, Kopfgelder (erledigt)

- **Dorf erweitert** (`src/data/village.js`):
  - Grenzen −64…66 × −48…46.
  - Waldviertel im Westen und Wüstenviertel im Osten (Sandboden, Lehmmauer, Kakteen, keine Laubbäume).
  - Freie Bauplätze im Norden, Süden und Westen, alle mit Zaun und Schild „Bauplatz“.
  - Neue Wege und die Auftragstafel am Dorfplatz.
  - Plan: `docs/bilder/dorfplan_erweiterung.png`.
- **5 neue Gebäude aus Blender** (`blender/build_settlement.py`), je als Gerüst, fertiges Haus und eingerichteter Innenraum:
  - Försterhaus mit Moosdach und Geweih
  - Kräuterhütte mit Glasdach und Pilzbeeten
  - Basarstand
  - Sternwarte mit Kuppel
  - Wüstenschmiede
  - Dazu Käfige (Kokon, hohler Baum, Wagen, verschüttete Tür, Felsnadel), Händlerwagen, Tafel und Schild.
- **5 Bewohner** (gleicher Grundkörper wie die Dorfleute):
  - Jorin, Wilma (Funkelwald)
  - Tarek, Selma, Ayla (Glutsand)
- **Rettungsablauf** (`src/systems/Rescue.js`):
  1. Finden (Banner, ❗, Symbol auf Karte und Minikarte; unentdeckt „❔“ auf der großen Karte).
  2. Wachen besiegen, dann A/F gedrückt halten (Fortschrittskreis).
  3. Dank mit +25 Gold und etwas XP.
  4. Die Person läuft zum Wegstein und verschwindet im Lichtstrahl: „X zieht nach Sonnental!“
  5. Nächste Rückkehr: Gerüst, die Person davor.
  6. Übernächste Rückkehr: fertiges Haus, Einweihung mit Fanfare und Funken, Dienste frei.
  - Fertige Bewohner haben einen Tagesablauf (vor dem Haus arbeiten ↔ Dorfplatz).
- **Dienste** (`src/systems/Services.js`, Zahlen in `src/data/services.js`):
  - Jorin: Bögen und Köcher, Kopfgeld Graumähne.
  - Wilma: Elementtränke (+35 % Schaden eines Elements für 90 s).
  - Tarek: seltene Wüstenware, neu nach jedem Ausflug.
  - Selma: Fertigkeitsbaum zum halben Preis zurücksetzen, Truhenkarte (💰 auf der Karte).
  - Ayla: Ausrüstung verbessern (+8 %, bis zu 3×).
  - Häuser haben Türschilder und Kartensymbole.
- **Auftragstafel** (`src/systems/Board.js`, `src/data/board.js`):
  - Drei Aufträge, nach jeder Rückkehr neu, passend zu den offenen Gebieten (Gegner besiegen, Kaktusblüten sammeln, Truhen öffnen).
  - Belohnung: Gold, XP mit XP-Abzug, manchmal ein Gegenstand.
- **Kopfgelder:**
  - Graumähne (Wolf, Funkelwald) und Stachelmutter (Skorpion, Glutsand).
  - Größer, eingefärbt, mehr Leben, Begleiter, eigener Namensbalken und sichere Beute.
  - Der normale Elite-Wolf heißt jetzt „Rudelführer Silberzahn“.
- **Begegnungen** (`src/systems/Encounters.js`):
  - Wanderer Emil (Tausch: Heiltrank gegen Gold), Schatzsucherin Ida (Tipps), Späher Kian (Auftrag „Freie Sicht für Kian“).
  - Zufallsereignis „Händlerwagen in Not“ (50 % pro Besuch) mit Belohnung.
- **Questlog:**
  - Nach Gebiet gruppiert, mit der Zeile „Bewohner von Sonnental: x / 5 gerettet“ und den gefangenen Leuten.
  - Die Weltkarte zeigt je Gebiet, wer noch zu retten ist (unentdeckt „❔“).
- **Datenfelder:** `quests.js` hat jetzt zusätzlich `gebiet`, `typ`, `questgeber`, `voraussetzungen`, `ziele`, `belohnung` und `folgequest`.
- **Spielstand:** gerettete Leute und Baustufen (`settlement`), Ware der Bewohner (`services`), Auftragstafel und Kopfgelder (`quest.board`, Questlog), Truhenkarte.
- `NEUES_GEBIET.md`, Abschnitt 4c: wie neue Gebiete Bewohner, Begegnungen, Tafel-Aufträge und Kopfgelder bekommen.

### Prüfung

- Draufsicht und Ansicht im Spiel: Viertel, Zäune, Gerüst, fertige Häuser, Bewohner laufen ihren Weg.
- Wilma gerettet (Wachen, Halten, Dank, Lichtstrahl), Jorins Kokon.
- Durchlauf mit allen 5:
  - Rückkehr → 5 Gerüste.
  - Ausflug + Rückkehr → 5 fertige Häuser mit Einweihung.
  - Alle Dienste öffnen; Laden, Verbessern, Innenraum Försterhaus.
  - Speichern + Laden: Stufen, Häuser, Tafel und Verbesserung bleiben erhalten.
- Tafel mit 3 Aufträgen + 2 Kopfgeldern. Stachelmutter mit Namensbalken besiegt → Auftrag „abgeben“.
- Händlerwagen gerettet, Belohnung erhalten.
- `vite build` ohne Fehler, keine Fehler in der Konsole.

## 11. Abschluss-Test (erledigt)

Automatischer Durchlauf mit neuem Charakter, ohne Abkürzungen beim Spielinhalt:
- alle Gegner und Truhen, alle Gefangenen befreien, alle Aufträge abgeben
- je 1 Tafel-Auftrag und 1 Kopfgeld pro Gebiet
- Beute aufheben und das Beste anlegen, Skillpunkte auf dem empfohlenen Weg
- Bosskampf mit dem Kampf-Bot (weicht 65 % der Angriffe aus, Tränke unter 45 % Leben)
- Reihenfolge: Dorf → Funkelwald → Dorf → Glutsand-Weiten → Dorf → Ausflug → Dorf

Werte aus der Debug-Statistik (F9).

### Level, Beute, Bosse

| | Ritter | Waldläuferin |
|---|---|---|
| Level vor Kribbelbein / Ende Funkelwald | 8 / 9 | 8 / 9 |
| Gegenstände Funkelwald (gewöhnlich · magisch · selten · legendär) | 9 · 8 · 1 · 1 | 7 · 6 · 5 · 1 |
| Kribbelbein: Kampfdauer, erlittener Schaden, Tränke | 78 s, 70, 0 | 102 s, 265, 3 |
| Level vor Sandtyrann / Ende Glutsand-Weiten | 14 / 15 | 14 / 15 |
| Gegenstände insgesamt | 16 · 12 · 5 · 1 (34) | 12 · 12 · 7 · 2 (33) |
| Sandtyrann: Kampfdauer, erlittener Schaden, Tränke | 130 s, 172, 0 | 57 s, 174, 0 |
| Ohnmacht | keine | keine |
| Truhen (Holz · Silber · Gold) | 10 · 5 · 2 | 10 · 5 · 2 |

- **Level** passen zu den Zielen der Gebiete: Funkelwald 7–8 vor dem Boss, Glutsand 14–15.
- **Bosse** sind bei vollständig gespieltem Gebiet eher leicht.
  - Kribbelbein ist für 2–3 Minuten ausgelegt.
  - Beim Sandtyrann waren es in Schritt 8 103 s (Ritter, magische Ausrüstung).
  - Mit seltener Level-14-Ausrüstung schafft ihn die Waldläuferin jetzt in unter 1 Minute.
  - Danach angepasst: siehe „Bosse passen sich an starke Figuren an“.

### Bewohner, Auftragstafel, Kopfgeld

- **Alle 5 befreit:**
  - Wilma und Jorin im Funkelwald, Tarek, Selma und Ayla in den Glutsand-Weiten.
  - Jeweils: Wachen besiegen → Halten → Dank → Lichtstrahl.
- **Baustufen:**
  - 1. Rückkehr: Jorin und Wilma Gerüst.
  - 2. Rückkehr: Jorin und Wilma fertig, Tarek, Selma und Ayla Gerüst.
  - Nach einem weiteren Ausflug: alle 5 fertig, 5 Häuser auf den Bauplätzen.
- **Tafel und Kopfgelder, beide Durchläufe:**
  - Funkelwald: je 1 Tafel-Auftrag, Kopfgeld Graumähne.
  - Glutsand-Weiten: Auftrag „Ärger von oben“ bzw. Geier, Kopfgeld Stachelmutter.
  - Alles angenommen, erledigt und an der Tafel abgegeben.
- **Begegnungen:** Händlerwagen in Not 3× aufgetaucht und gerettet. Wanderer Emil, Schatzsucherin Ida und Späher Kian waren da.
- **Danach angepasst:**
  - **Tafel-Aufträge:** Gezählt, wie viele Gegner es pro Ausflug gibt: Wald 9–16 Schattenwölfe, 10–12 Spinnchen, 11–15 Grummelpilze; Glutsand 19–26 Skorpione, 12–13 Geier, 14–23 Kakteen. „15 Wölfe“ und „12 Spinnchen“ waren oft nicht in einem Ausflug zu schaffen. Jetzt gelten 7 Wölfe, 7 Spinnchen, 8 Pilze und 7 Kaktusblüten (Chance 60 %).
  - **Einweihung:** Werden mehrere Häuser auf einmal fertig, heißt das Banner „Einweihung: 3 neue Häuser!“ statt nur nach dem ersten Haus.
  - **Statistik:** Beute von Kopfgeld-Gegnern und vom Händlerwagen zählt jetzt mit.

### Fertigkeitsbaum: 15 Punkte zu einer anderen Klasse

Kürzester Weg vom eigenen Startknoten zum nächsten großen Knoten der anderen Klasse:

| von → nach | Ritter | Zauberin | Druidin | Waldläufer |
|---|---|---|---|---|
| Ritter | – | Sternenregen 9 | Pilzring 14 | Funkenfalle 7 |
| Zauberin | Heldenschild 8 | – | Pilzring 8 | Funkenfalle 13 |
| Druidin | Heldenschild 14 | Zauberkugeln 7 | – | Falkenfreund 8 |
| Waldläufer | Donnerhieb 9 | Zauberkugeln 13 | Pilzring 8 | – |

Jede Klasse erreicht mit 15 Punkten in jeder anderen Klasse einen großen Knoten. Bei Nachbarklassen bleiben 6–8 Punkte übrig, bei der gegenüberliegenden Klasse 1–2.

### Element-Wirkungen im Kampf

Bilder: `docs/abschluss/element_schwachstelle.png`, `element_widerstand.png`, `kopfgeld_galerie.png`, `dorf_alle_haeuser.png`

- Treffer mit dem passenden Element zeigen „🔥 Schwachstelle!“ und ×1,5 Schaden (orange Zahl). Widerstand zeigt „❄️ Widersteht“ und ×0,5 Schaden (blaugraue Zahl). Die Gegner leuchten in der Element-Farbe auf.
- **Danach angepasst:** Die Schadenszahl lag genau auf dem Hinweis und machte ihn unlesbar. Hinweise stehen jetzt höher und gerade über der Zahl.

### Gegner-Galerie und GEGNER.md

- Die Galerie zeigt jetzt auch die Kopfgeld-Gegner Graumähne und Stachelmutter, je 3 Ansichten in `screenshots/gegner/kg_*`.
- `GEGNER.md` hat einen neuen Abschnitt „Kopfgeld-Gegner“ mit Leben, Schaden, XP und Belohnung. Der Elite-Wolf heißt dort jetzt „Rudelführer Silberzahn“.
- **Fehler, den der Test gefunden hat:**
  - Beim Einfärben verloren Kopfgeld-Gegner ihre gelbe Elite-Kontur: Die geklonte Kontur-Farbe verlor ihren Shader.
  - Die Kontur wird jetzt nicht mehr eingefärbt.
  - Graumähne ist dunkler getönt und sieht wieder wie ein Schattenwolf aus.

### Leistung (60 FPS)

Gemessen in einem Browser ohne Grafikkarte (Software-Grafik). Echte FPS lassen sich hier nicht messen. Gemessen wurden darum:
- die Spiel-Logik pro Bild (ohne Zeichnen)
- Draw-Calls und Dreiecke

Das Dorf wurde mit allen 5 fertigen Häusern gemessen.

| Ort | Niedrig: Draw-Calls / Dreiecke | Hoch: Draw-Calls / Dreiecke | Spiel-Logik pro Bild |
|---|---|---|---|
| Dorfplatz | 588 / 888k | 656 / 1028k | 0,9–1,2 ms |
| Dorf an den neuen Häusern | 215–284 / 550–600k | 262–333 / 614–706k | 0,7–1,3 ms |
| Funkelwald (4 Stellen) | 176–1014 / 266–350k | 295–1162 / 272–369k | 0,4–2,5 ms |
| Glutsand-Weiten (4 Stellen) | 435–985 / 275–367k | 335–1009 / 288–366k | 0,8–2,0 ms |

- **Spiel-Logik:** Sie braucht höchstens 2,5 ms von den 16,7 ms, die ein Bild bei 60 FPS hat.
- **Draw-Calls:**
  - Die vollsten Stellen sind das Dornendickicht im Wald und das Dünenmeer: bis rund 1000 Draw-Calls bei 270–370k Dreiecken.
  - Das schafft ein normaler Laptop oder PC mit Grafikkarte bei 60 FPS.
  - Auf schwachen Geräten schaltet die automatische Grafikstufe herunter.
- **Gebietswechsel:** Ein neues Gebiet wird während der Reisekarte aufgebaut (ein einzelnes langes Bild). Danach laufen die Bilder ohne Ruckler.
- **Prüfen auf dem eigenen Gerät:** Spiel mit `?debug` öffnen. Unten rechts stehen FPS und Draw-Calls.

### Bosse passen sich an starke Figuren an (danach umgesetzt)

Der erste Durchlauf zeigte: Wer ein Gebiet ganz durchspielt, hat seltene Ausrüstung. Damit fast doppelte Angriffskraft als geplant, und die Bosse fielen schnell (Sandtyrann in 57 s).

- **Angriffskraft:** Waffenschaden × Angriffstempo × Krit (`attackPower` in `src/data/scaling.js`).
- **Geplante Werte** (gemessen mit magischer Ausrüstung und empfohlenem Baum, alle 4 Klassen):
  - Kribbelbein `planPower` 4,6. Seltene Ausrüstung bringt etwa 8,2.
  - Sandtyrann 11,5. Seltene Ausrüstung bringt etwa 17.
- **Ist die Figur stärker:**
  - Der Boss bekommt im selben Verhältnis mehr Leben, höchstens ×2,2.
  - Dazu ein Viertel davon als Zusatzschaden (`BOSS_POWER`).
  - Schwächere Figuren bekommen den Boss nie leichter als bisher.
- **Kribbelbein:** Grundleben 7600 → 9000, weil auch Figuren nahe am Plan nur rund 1:40 brauchten.

Nachtest mit Durchlauf wie oben:

| Boss | Klasse | Faktor | Boss-Leben | Dauer vorher → nachher | erlittener Schaden | Tränke |
|---|---|---|---|---|---|---|
| Kribbelbein | Ritter | 1,29 | 11572 | 78 s → 106 s | 148 | 6 |
| Kribbelbein | Waldläuferin | 1,07 | 9608 | 102 s → 115 s | 450 | 6 |
| Sandtyrann | Ritter | 1,42 | 31315 | 130 s → 105 s* | 132 | 0 |
| Sandtyrann | Waldläuferin | 1,04 | 22864 | 57 s → 104 s* | 454 | 6 |

\* Mit anderer Zufallsbeute als im ersten Durchlauf. Der Faktor gleicht genau diese Unterschiede aus: Alle Kämpfe liegen jetzt bei 1:45–2:00 statt zwischen 0:57 und 2:10. Keine Ohnmacht.

Der Bot greift ohne Pause an. Ein Kind, das sich mehr bewegt, braucht länger.

### Offene Punkte

- **XP von alten Tafel-Aufträgen:** Funkelwald-Aufträge geben bei Level 9 wegen des XP-Abzugs nur noch etwa 14 XP. Das Gold bleibt voll. So gewollt (kein Farmen), aber spürbar wenig.

## Entscheidungen

- Gegner, die in Schritt 4 ersetzt werden, haben ihre Schwäche schon jetzt:
  - Krabbelkäfer → Schnecke (Blitz / normal)
  - Stachelchen → Schattenwolf (Feuer / Frost)
- Tierfreund: Statt Fuchs ruft die Druidin jetzt den Waldwolf (Falke und Bär bleiben eigene Fähigkeiten).
- Aufgeladener Schuss und Rückwärtssprung-Schuss sind fertig, werden aber erst mit dem neuen Baum (Schritt 3) erlernbar.
- Der Kettenblitz löst die Blitz-Wirkung nur zu 30 % aus, weil er selbst schon springt.
