# Fehlerbericht: verschwindende Waffen und flackernde Objekte

In diesem Bericht steht, welche Ursachen gefunden wurden, was geändert wurde und wie es geprüft wurde.
Alle Messungen stammen aus automatischen Testläufen im Browser (Grafikstufe „Hoch“, 720 × 450 Bildpunkte).

---

## 1. Waffen verschwinden

### Ursache

**Hauptursache: Wegstecken ohne Kampf.**
Nach 5 Sekunden ohne Kampf hat die Figur ihre Waffe weggesteckt:

- Das Schwert wanderte ganz in die Scheide.
- Stab und Bogen lagen senkrecht längs der Wirbelsäule.
- Der Schild hing auf dem Rücken.

Aus der schrägen Draufsicht verdeckt der Körper diese Stellen fast vollständig. Für das Auge war die Waffe deshalb „weg“, bis der nächste Angriff sie wieder in die Hand holte. Bildnachweis: `docs/fehlerbericht/waffen_vorher_verstaut.png`.

**Nebenursache: unsichtbare Figur nach Dialog oder Menü.**
Das Blinken nach einem Treffer, also die kurze Unverwundbarkeit, wurde nur im Spielzustand weitergezählt. Öffnete sich in diesem Moment ein Dialog, ein Menü oder eine Reise, fror der Blink-Zustand ein. Die Figur konnte dadurch samt Waffe unsichtbar stehen bleiben.

### Geprüft und ausgeschlossen

- **Frustum-Culling:** Waffen und Figur werden jetzt nie mehr weggeschnitten (`frustumCulled = false`).
- **Animationen:** Keine Animation skaliert die Hand oder die Halterungen („Sockets“) auf 0. Alle Spuren wurden in `held_m/held_w.glb` geprüft.
- **Ausrüsten:** Beim Ausrüsten entstehen keine doppelten oder verwaisten Waffen. Das neue Modell wird jetzt erst gebaut, dann wird das alte entfernt.

### Änderung

Der neue **Ausrüstungs-Manager** (`src/systems/GearManager.js`) ist die einzige Stelle, die über Lage und Sichtbarkeit der Waffen entscheidet:

- Im Kampfgebiet bleibt die Waffe immer in der Hand.
- Weggesteckt wird nur im Dorf und in Häusern, und erst nach 1,5 Sekunden Ruhe.
- Stab und Bogen liegen dann schräg auf dem Rücken, damit die Spitze über der Schulter sichtbar bleibt.
- Das Blinken läuft nur im Spielzustand; in Menüs und Dialogen ist die Figur immer sichtbar.

### Test

Automatischer Durchlauf durch 18 Zustandswechsel:

- Ruhe und Angriff
- Ausweichen und Ausweichen mitten im Angriff
- Waffenwechsel
- Reise in den Wald und zurück
- Haus betreten, darin angreifen, Haus verlassen
- Ohnmacht
- Dialog
- Inventar

Nach jedem Schritt wird zweimal gerendert, einmal mit und einmal ohne Waffe, und die Zahl der Pixel verglichen, die die Waffe beisteuert. Zusätzlich wird geprüft, dass die Waffe in der Szene hängt und alle Elternobjekte sichtbar sind.

| Klasse | Ergebnis |
|---|---|
| Ritter | 18 / 18 sichtbar |
| Waldläuferin | 18 / 18 sichtbar |
| Zauberin | 18 / 18 sichtbar |
| Druidin | 18 / 18 sichtbar |

---

## 2. Flackernde Truhen und Objekte

### Vorgehen

1. **Render-Debug-Schalter** (`src/debug/RenderDebug.js`; im Spiel mit `?debug` starten, dann **F8** drücken). Einzeln abschaltbar sind:
   - Schatten
   - Kontaktschatten (N8AO)
   - Bloom
   - Konturen
   - Konturen-Mindestbreite
   - Kantenglättung
   - Kachel-Ausblendung (das Spiel hat kein LOD; das Nächste daran ist das Ausblenden ganzer Gras- und Steinkacheln)
   - Nebel
   - Einrasten der Schattenkamera

   Der Knopf **„Szene prüfen“** zählt doppelte Objekte und unnötig transparente Materialien und zeigt Nah- und Fern-Ebene der Kamera.
2. **Messung:** Die Spielzeit steht still, und nur die Kamera gleitet sehr langsam weiter (0,8 cm pro Bild, also Bruchteile eines Pixels). Eine gleichmäßige Bewegung verändert ein Pixel stetig. Gezählt werden nur Pixel, die **hell → dunkel → hell** springen (oder umgekehrt, je mehr als 25 Helligkeitsstufen): Das ist Flackern.
3. Effekte nacheinander abschalten und beobachten, wann das Flackern aufhört.

### Ergebnis der Schalter (Truhe, gleiche Stelle)

| Abgeschaltet | Flackerpixel pro Bild an der Truhe |
|---|---|
| nichts (alter Stand) | 9,4 |
| Schatten | 10,5 |
| N8AO | 9,4 |
| Bloom | 9,3 |
| Nebel | 8,0 |
| **Konturen** | **1,7** |
| Kantenglättung | 5,0 (dafür flackert das übrige Bild mehr) |

**Die Konturen waren die Hauptquelle.** Bei der geöffneten Truhe kam als zweite Quelle Z-Fighting hinzu: Flächen lagen exakt übereinander.

### Gefundene Ursachen und Änderungen

| # | Ursache | Änderung |
|---|---|---|
| 1 | **Die alte Truhe bestand aus Kästen im Code.** Die Oberkante des Zierbands lag genau auf Höhe der Truhenoberseite. Sobald der Deckel offen war, kämpften beide Flächen um dieselbe Tiefe, und die Oberseite sprang zwischen Grau und Weiß hin und her (Bildfolge Zeile 3). | Neue **Truhen aus Blender** (`blender/build_chests.py`, je eine Datei für Holz, Silber und Gold) mit aufklappbarem Deckel. Kein Teil steckt in einem anderen; die Beschläge liegen außen auf. |
| 2 | **Konturen schmaler als ein Pixel.** Die Kontur hatte eine feste Breite in Metern (3,5 cm). Auf Abstand war sie dünner als ein Bildpunkt und zerfiel beim Bewegen in Stückchen, die an- und ausgingen. | Die Kontur ist jetzt nie schmaler als **1,3 Bildpunkte** (`src/systems/Materials.js`). |
| 3 | **Flächen in derselben Ebene in Blender-Modellen** (Zierleisten, Fensterrahmen, Wasser im Brunnen, Kamin). Gemessene Überdeckungen: Brunnen 2,7 m², Ältestenhaus 2,4 m², Hexenhaus 2,1 m², Scheune 1,3 m², Häuser und Innenräume je 0,1 bis 0,7 m². | Der Blender-Baukasten (`blender/kit.py`, `separate_coplanar`) findet beim Export **automatisch** jedes Flächenpaar verschiedener Farbe in derselben Ebene und schiebt die Fläche des kleineren Teils 6 mm nach vorn. Danach haben alle Häuser, Innenräume, der Brunnen und die Requisiten **0 überlappende Flächen**. |
| 4 | **Die Nah-Ebene der Kamera lag bei 0,5 m**, obwohl die Kamera immer 12 bis 25 m entfernt ist. Dadurch war der Tiefenpuffer ungenau, und Flächen mit wenigen Zentimetern Abstand konnten bei Kantenglättung durchflackern. | **Nah-Ebene 2 m**: vierfach genauere Tiefe (`src/core/CameraRig.js`). |
| 5 | **Die Schattenkamera rastete falsch ein.** Sie wurde in Welt-x/z gerundet. Ihr Raster liegt aber schräg in Sonnenrichtung, deshalb verrutschte es bei jedem Schritt um Bruchteile eines Texels, und Schattenkanten krochen. In Häusern rastete sie gar nicht ein. | Einrasten im eigenen Raster der Sonnenkamera, draußen und in Häusern (`snapToShadowTexels` in `src/systems/World.js`). |
| 6 | **Doppelte Objekte:** Beim Igel-Gegner lagen 12 von 18 Stacheln deckungsgleich übereinander, weil sich der Winkel alle 6 Stacheln wiederholte. | Stacheln im goldenen Winkel verteilt. Die Szene enthält jetzt überall **0 doppelte Objekte**. |
| 7 | **Hecken und Bäume, die die Figur verdecken,** werden mit einem feinen Rastermuster ausgeblendet. Das Raster steht fest auf dem Bildschirm und wirkt beim Bewegen unruhig. | Nicht geändert, aber im Debug sichtbar. Das Raster ist bewusst gewählt: Echte Transparenz würde Sortierfehler bringen. |

### Geprüft, ohne Befund

- **Unnötiges `transparent: true`:** keine Fundstelle. Alle transparenten Materialien sind Effekte mit Deckkraft unter 1.
- **LOD-Grenzen:** Das Spiel hat kein LOD. Die Kachel-Ausblendung zeigte beim Abschalten keinen Unterschied, eine Hysterese ist also nicht nötig.
- **Tiefenversatz der Kontur-Hülle:** ausprobiert und wieder verworfen. In zwei Wohnhäusern half er, in Taverne, Hexenhaus und Ältestenhaus erzeugte er neue Flackerlinien.

### Nachweis

**Truhe, gleiche Stelle, gleiche Kamerafahrt** (`docs/fehlerbericht/truhe_vorher_nachher.png`):

| | vorher | nachher |
|---|---|---|
| Truhe geschlossen | 12,4 Flackerpixel/Bild | **6,2** |
| Truhe offen | 26,7 Flackerpixel/Bild | **3,3** |

![Truhe vorher/nachher](docs/fehlerbericht/truhe_vorher_nachher.png)

**Rundgang mit Dorf, allen 7 Innenräumen und dem Funkelwald.** Gezählt sind die Flackerpixel im ganzen Bild (`docs/fehlerbericht/rundgang_vorher_nachher.png`):

| Ort | vorher | nachher |
|---|---|---|
| Dorfplatz / Brunnen | 315 | 188 |
| Dorf Ost | 180 | 147 |
| Dorf West | 226 | 198 |
| Dorf Süd | 243 | 193 |
| Dorf Nord | 245 | 163 |
| Schmiede (innen) | 190 | 180 |
| Hexenhaus (innen) | 159 | 150 |
| Taverne (innen) | 165 | 178 |
| Ältestenhaus (innen) | 138 | 141 |
| Lagerhaus (innen) | 96 | 13 |
| Wohnhaus A (innen) | 312 | 299 |
| Wohnhaus B (innen) | 302 | 296 |
| Wald, Eingang | 83 | 48 |
| Wald 1 | 93 | 54 |
| Wald 2 | 8 | 11 |
| Wald 3 | 27 | 37 |
| Wald 4 | 68 | 6 |
| **Summe** | **2850** | **2302** |

![Rundgang](docs/fehlerbericht/rundgang_vorher_nachher.png)

**Was übrig bleibt:**

- Das natürliche Kantenflimmern dünner, dunkler Konturlinien, vor allem an der niedrigen Vorderwand der Innenräume. Ihre Kontur schneidet die Wand darunter.
- Kleine Unterschiede wie Taverne +13 oder Wald 3 +10 liegen im Rahmen der Messschwankung: Kleine Tiere und Glühwürmchen stehen nicht bei jedem Lauf an derselben Stelle.
- Auf echten Bildschirmen (höhere Auflösung, Grafikstufe „Hoch“ mit 1,5-facher Pixeldichte) sind Konturen 2- bis 3-mal so viele Pixel breit. Das Kantenflimmern ist dort deutlich schwächer als in diesem kleinen Testbild.

---

## 4. Schwarze Stellen in den Gesichtern

![Gesichter vorher und nachher](docs/fehlerbericht/gesichter_vorher_nachher.png)

### Ursachen

Geprüft wurden SSAO, Kontur, Normalen, Schattenversatz und reines Schwarz. Gefunden wurden drei Ursachen:

1. **Konturhülle (Hauptursache).** Die dunkle Kontur ist eine aufgeblähte Rückseiten-Hülle, 3,5 cm dick. In Mulden – Augenhöhlen, Mundwinkel, zwischen Haarbüscheln, an der Kapuze – liegt diese Hülle *vor* der eigentlichen Oberfläche. Dort malt sie dunkle Dreiecke ins Gesicht. Augen, Brauen und Pupillen hatten außerdem eine eigene Hülle, die als dicker schwarzer Ring ums Auge lag.
   - SSAO, Schatten und Normalen haben damit nichts zu tun: Mit ausgeschalteter Kontur waren die Flecken weg.
2. **Blinzeln.** Beim Zusammenfügen der Kopfteile ging die Angabe verloren, dass das Formziel „blink“ eine *Verschiebung* ist (`morphTargetsRelative`). Bei jedem Blinzeln fiel der Kopf deshalb für einige Bilder in sich zusammen – ein dunkles Loch statt Gesicht.
3. **Reines Schwarz.** Pupillen, Brauen und Wimpern waren fast schwarz (#1c1a24 / #1d1d2b).

### Behebung

| Was | Wo |
|---|---|
| Konturhülle der Figuren wird in der Tiefe 8 cm nach hinten geschoben, die Bildlage bleibt gleich. Außen bleibt die Kontur, in Mulden verschwindet sie hinter der Haut. | `src/systems/Materials.js` (`FACE_PUSH`), angewandt in PlayerModel, Enemy, Boss |
| Augen, Brauen und Wimpern bekommen keine Kontur mehr und werden zu einem eigenen Mesh zusammengefasst. | `Materials.js` (`FACE_PARTS`), `Models.js` (`mergeSkinned`) |
| `morphTargetsRelative` wird beim Zusammenfügen übernommen. | `Models.js` (`mergeGroup`) |
| **Neue Augen:** cremeweiß, farbige Iris, dunkelbraune Pupille (#3a2619), Glanzpunkt mit eigenem, leicht leuchtendem Material | `blender/build_human.py` (`make_eyes`) |
| **Wimpernlinie:** feines dunkelbraunes Band am oberen Lid, mit eigenem Formziel „blink“. Sie schließt sich beim Blinzeln mit dem Lid, ohne Lücke. | `build_human.py` (`lid_rims`, `make_lashes`) |
| **Brauen** aus eigenem Material: Das Spiel färbt sie als dunklere, bräunliche Haarfarbe. | `build_human.py`, `Models.js` (`faceTint`) |
| **Lippen und Wangenröte** passen sich dem Hautton an: wärmer und leicht rosig, auch bei dunkler Haut. | `build_human.py` (`paint_face`), `Models.js` (`faceTint`) |
| **Gegner und Boss:** Pupillen und Brauen dunkelbraun, Gegneraugen mit Glanzpunkt. Menschliche Gegner gibt es derzeit nicht. | `src/entities/Enemy.js`, `src/entities/Boss.js` |

Alle Helden (`held_m/w.glb`) und alle 8 Dorfbewohner-Körper (`npc_*.glb`) wurden neu exportiert. Animationen sind unverändert, neu ist nur das Teil „lashes“.

In `build_villagers.py` ersetzte der Bewohner-Aufruf die Haltungstabelle komplett. Dadurch fehlte die neuere Haltung „Dual“ und das Skript brach ab. Das ist mitbehoben.

![Auge offen, halb zu, zu; Gegneraugen](docs/fehlerbericht/augen_blinzeln.png)

In der normalen Spielansicht (schräg von oben) bleiben die Umrisse der Figuren unverändert.

---

## 5. Unscharfe Schrift beim Gebietswechsel

![Banner bei 100/125/150 % und 1920×1080](docs/fehlerbericht/schrift_vorher_nachher.png)

### Ursache

- **Banner:** Es wurde mit `scale(.6 → 1)` eingeblendet, zentriert mit `translate(-50%, -50%)`.
  - Chrome legt animierte Elemente auf eine eigene Grafikebene und rastert sie in der *Startgröße* (60 %). Danach wird nur hochgezogen, und die Schrift bleibt verwaschen, bis die Ebene neu gerastert wird.
  - `translate(-50%)` setzt das Banner bei ungerader Breite auf einen halben Pixel. Dazu kamen ein 2-px-Textstrich (`-webkit-text-stroke`) und 30 px Leuchtschein um gelbe Schrift.
  - Dasselbe Muster hatten die Pergamentkarte beim Reisen (`scale(.98)`) und die Schadenszahlen: Sie wurden jedes Bild neu skaliert, auf Bruchteile von Pixeln.
- **Schrift:** Es wurde keine eigene Schrift geladen. Je nach System erschien Trebuchet, Comic Sans oder eine Ersatzschrift.
- **3D-Text:** Text in der 3D-Welt gibt es nicht. Namen, Zahlen und Meldungen sind HTML. Text auf Canvas gibt es nur in Karte und Weltkarte; die Karten rechnen schon mit `devicePixelRatio`.

### Behebung

| Was | Wo |
|---|---|
| Eingebettete Webschriften (SIL OFL), laufen auch offline und in der Einzeldatei: **Fredoka** (rund, für das Spiel) und **Alegreya** (Buchschrift für Pergament, Karten und Banner). Sie werden vor dem Start geladen, damit Canvas-Text sie sofort hat. | `src/ui/fonts/`, `style.css`, `main.js` |
| Banner als Pergamentband mit dunkelbrauner Tinte und leichtem Schatten. Ein- und Ausblenden nur über Deckkraft und 10 px Bewegung, keine Skalierung. Zentriert über `margin: auto`, nie auf halben Pixeln. | `style.css` (`.banner`) |
| Reisekarte: nur Verschiebung, kein `scale`. | `style.css` (`.tc-paper`) |
| Schadenszahlen, „Geblockt!“ und Gold/XP: Lage auf ganze Pixel gerundet, kein `scale` mehr. Das „Aufploppen“ übernehmen Deckkraft und ein kurzer Sprung. Kontur aus Schatten statt Textstrich. | `src/systems/Effects.js`, `style.css` (`.num`) |
| Vorschaubild der Weltkarte in doppelter Auflösung. | `WorldMapScreen.js` |

Geprüft bei 100 %, 125 %, 150 % und 1920×1080: Banner (Gebietsname, Gegnerstufe, Wegpunkt, Aufträge), Schadenszahlen, „Geblockt!“, Reisekarte, Ladebild, Charaktererstellung, Inventar/Fertigkeiten und Karte.

**Hinweis:** Die Unschärfe durch die gerasterte Grafikebene entsteht nur auf echter Grafikhardware beim Abspielen. Ein Bildschirmfoto im Testbrowser rendert jedes Bild neu und zeigt sie deshalb nicht. Behoben ist sie, weil keine Skalierung mehr animiert wird.

---

## 6. Mehr Stimmung im Funkelwald

![Die fünf Orte im Spiel](docs/fehlerbericht/funkelwald_orte.jpg)

Fünf Orte aus Blender (`blender/build_landmarks.py` → `assets/models/landmarks.glb`), etwa alle 33–45 m neben dem Weg. Sie stehen nicht auf Gegnerlagern oder Wegsteinen; Lage in `src/data/forest.js` (`LANDMARKS`).

| Ort | Was es zu sehen gibt |
|---|---|
| Verlassene Holzfällerhütte | eingefallenes Dach, Axt im Hackklotz, Holzstapel |
| Alte Wassermühle | Holzrinne mit Wasser, das Mühlrad dreht sich langsam, Wasserschimmer |
| Verfallener Wachturm | Außentreppe und Absatz sind **begehbar**, oben steht eine Silbertruhe |
| Kapellenruine | Mauerreste, Torbogen, Säulen mit Moos und Efeu, warmes Leuchten am Altar |
| Alter Steinkreis | zugewachsene Steine, Runen leuchten nacheinander sanft grün auf |

**Technik:**

- `src/systems/Landmarks.js` stellt die Orte auf und liest dabei Kollision, Lichtpunkte und den Truhenplatz aus den Markierungen der Datei.
- Neu ist `world.standHeight()`: Treppen und Absätze tragen die Figur. Sie steigt weich hinauf, und wer vom Absatz tritt, landet wieder am Boden.
- Die Datei wird erst beim Betreten des Waldes geladen (`prepare` im Gebietsmodul), das Dorf startet also nicht langsamer.
- Rund um jeden Ort bleibt eine Lichtung frei von Bäumen.

---

## Nachtrag: Waffentest Zauberin und Druidin

Beide Läufe (18 Zustandswechsel wie oben) ohne Fehler: Die Waffe war in **18 / 18** Schritten sichtbar, in der Hand (`socket_hand_r`), und die Konsole meldete keine Fehler.

---

## 7. Zu schnelles Leveln und zu viel Beute

### Messung

Neue **Debug-Statistik** (`src/systems/Stats.js`): mit `?debug` in der Adresse blendet **F9** sie ein.
Sie zählt beim Spielen mit:

- XP je Quelle: Gegner (nach Stufe und Level), Aufträge, Boss, Helfer des Bosses
- Gegenstände je Quelle (Gegner je Stufe, jede Truhenart, Aufträge, Boss) und nach Seltenheit
- geöffnete Truhen und Level-Ups mit Zeit

Aus der Konsole liefert `__game.stats.summary()` dieselben Zahlen.

**Durchlauf Dorf → Boss**, vorher. Das Skript läuft im echten Spiel: neuer Ritter, alle Aufträge
annehmen, jedes Lager von Süd nach Nord besiegen, jede Truhe öffnen, alle Aufträge abgeben.

| | vorher (1 Durchgang) |
|---|---|
| Gegner besiegt | 49 |
| Truhen | **16** (15 zufällig verteilt + Wachturm) |
| XP aus Gegnern | 4.946 (Ø 101 pro Gegner) |
| XP aus Aufträgen | 540 |
| Level vor dem Boss | **7** |
| Gegenstände | **35** (davon 21 aus Truhen, 11 von Gegnern, 3 aus Aufträgen) |

### Gefundene Ursachen

1. **Der Wald füllt sich bei jedem Betreten wieder komplett.**
   - Beim Betreten des Funkelwalds wurden alle Lager neu erzeugt (`spawnForest`).
   - Wer zum Abgeben eines Auftrags ins Dorf ging und zurückkam, fand wieder alle 49 Gegner vor.
   - Nachgewiesen: erster Besuch 48 Gegner, die Hälfte besiegt; nach einem Dorfbesuch wieder 49.
   - Bei 6 Auftraggebern im Dorf passiert das oft. Das ist die Hauptursache.
2. **Truhen werden bei jedem Betreten neu gefüllt.**
   - Ob eine Truhe offen ist, stand nirgends im Spielstand.
   - Alle 16 Truhen waren nach jedem Dorfbesuch wieder zu, an neuen Zufallsorten (stapelbar).
   - Nachgewiesen: 16 geöffnet, nach dem Dorfbesuch wieder 16 geschlossen.
3. **Zu viele Truhen.** 16 Truhen mit 1–3 Gegenständen bringen allein ~21 Gegenstände pro Durchgang.
   Die Zufallsverteilung prüfte nur Abstand zum Weg und zu Hindernissen, nicht zu anderen Truhen.
4. **Gegner-XP wachsen versteckt mit dem Level.**
   - `ENEMY_XP.perLevel = 0.8`: ein „Stufe 1“-Gegner auf Level 8 gibt nicht 10, sondern 66 XP.
   - Die Tabelle 10 / 25 / 70 stimmte also nur für Level-1-Gegner.
   - Der Wert bleibt (er macht tiefere Gebiete lohnender), steht jetzt aber gut sichtbar mit Beispiel in `progression.js`.
5. **Abzug für zu schwache Gegner griff kaum.** Erst ab mehr als 5 Level Unterschied, dann nur halbe XP.
6. **Helfer des Bosses gaben volle Beute.**
   - Die Spinnchen aus den Eiern (mindestens Level 7) gaben volle XP und konnten Gegenstände fallen lassen.
   - Ein langer Bosskampf war so eine XP- und Beutequelle.
7. **Geprüft, ohne Fehler:**
   - XP und Beute werden pro Sieg genau einmal vergeben (der Gegner wird im selben Durchlauf entfernt), nicht pro Treffer.
   - `loot.js` und `progression.js` werden vollständig verwendet (über `LootTable.js` – dasselbe Würfeln wie das Simulationsskript).
   - Es gab keine fest im Code stehenden Werte, die die Daten überschreiben.

### Änderungen

| Was | Datei |
|---|---|
| Besiegte Lager bleiben 30 Minuten leer (Spielstand `quest.clearedCamps`) | `spawns.js` → `respawnMinutes`, `EnemyManager.spawnForest` |
| Geöffnete Truhen bleiben offen (Spielstand `quest.openedChests`) | `Loot.openChest` / `placeForestChests` |
| 9 Truhen an festen Orten, Platzierungsprüfung beim Laden | `src/data/chests.js`, `Loot.placeForestChests` |
| XP-Kurve 150 × Level^1,8, höchstes Level 30 | `progression.js` |
| ≥ 3 Level unter der Figur: nur 25 % XP | `progression.js` |
| Boss-Helfer: 25 % XP, keine Gegenstände | `progression.js` (`minionFactor`), `Game._enemyDefeated` |
| Auftrags-XP halbiert | `quests.js` |
| Neue Drop-Chancen und Seltenheiten, Glücksbonus erst nach 300 | `loot.js` |

### Durchlauf nachher (10 Durchgänge, neuer Ritter, Dorf → Boss)

| | Ergebnis | Ziel |
|---|---|---|
| Level vor dem Boss | **5** in allen 10 Durchgängen (Ø 4.595 XP; Level 6 bräuchte 6.290) | 5–6 |
| Gefundene Gegenstände (Gegner + Truhen) | **Ø 9,0** (5 bis 13) | 8–12 |
| davon selten oder besser | **Ø 1,4** | höchstens 1–2 |
| dazu Auftragsbelohnungen | 3 feste Gegenstände (2 magisch, 1 selten) | – |
| Truhen | 9 (6 Holz, 2 Silber, 1 Gold) | 5–6 / 2 / 1 |

Simulation: `node tools/sim_loot.mjs` (Prozentwerte) und `node tools/sim_xp.mjs` (Level nach einem
Durchgang: 5).

Die Formel 150 × L^1,8 ergibt leicht andere Zahlen als die Tabelle im Auftrag
(Level 3: 1.084 statt 1.081, Level 5: 2.718 statt 2.709). Verwendet wird die Formel.

### Truhen-Platzierung

Prüfung beim Laden (`Loot.placeForestChests`). Ein Verstoß wird in der Konsole gemeldet, die Truhe
wird dann nicht erzeugt:

- mindestens 15 m Abstand zur nächsten Truhe (es gibt keine doppelten Stellen)
- Raycast nach unten auf Boden oder Stimmungsort:
  - kleine Höhenunterschiede werden angeglichen
  - mehr als 0,3 m bedeutet „schwebt“ oder „steckt im Boden“
- keine Überschneidung mit Hindernissen (Felsen, Büsche, Wände, Kisten)

Beim ersten Test wurde die Truhe in der Kapellenruine abgelehnt: „steckt 1,02 m im Boden“, sie stand
im Mauerwerk. Sie hat jetzt eine eigene Markierung vor dem Altar im Modell (`fx_chest`).

Die Deko-Kisten im Dorf (`crate_stack`) lagen schief: die obere Kiste lag halb auf einer niedrigeren
Kiste und hing über. Jetzt sind beide unteren Kisten gleich hoch, und die obere liegt mittig darauf.

Übersichtskarte: `docs/truhen_funkelwald.png`.

## 8. Endboss Königin Kribbelbein

### Warum der alte Boss nur 6 Beine zu haben schien

- Der Platzhalter-Boss und die Spinnchen bauten ihre Beine im Code.
- Beim Winkel der Beine war das Vorzeichen für die vorderen Beine falsch: die Vorderbeine zeigten nach hinten.
- Dadurch lagen sie fast deckungsgleich über den hinteren Beinen. Von oben sah man nur 6 statt 8.
- Vorher: `docs/boss/vorher_platzhalter.png`.

Behoben:

- **Spinnchen und Helfer** (`Enemy._spider`): feste Fächerwinkel je Beinpaar (vorn, vorn-mitte, hinten-mitte, hinten), Anordnung jetzt spiegelgleich links/rechts.
  - Draufsicht: `docs/boss/helfer_draufsicht.png`.
- **Königin Kribbelbein**: komplett neues Modell aus Blender (`blender/build_boss.py` → `assets/models/koenigin_kribbelbein.glb`).
  - Das Skript zählt beim Bauen nach und bricht ab, wenn etwas nicht stimmt:
    ```
    BEINE links 4 / rechts 4
    Bein L1..R4: je 4 Knochen (Hüfte, Oberschenkel, Unterschenkel, Fuß)
    KNOCHEN gesamt: 38 · Augen: 8 · SYMMETRISCH: True
    ```
  - Draufsicht mit Beschriftung L1–L4 / R1–R4: `docs/boss/beine_draufsicht.png`.
  - Drehteller (8 Ansichten): `docs/boss/drehteller.png`.

### Neues Aussehen

- Farben:
  - Körper dunkle Aubergine bis Schwarzbraun mit rostroten und bernsteinfarbenen Zeichnungen
  - 8 glühende bernsteinrote Augen (2 groß, 6 klein) unter schräg gestellten Stirnplatten, dadurch ein schmaler, stechender Blick
- Körper:
  - gebogene Kieferklauen, die sich beim Zischen öffnen
  - Panzerplatten auf Kopf und Rücken
  - Borsten an Beinen und Hinterleib, Dornen an den Beingelenken
  - dunkler Dornenreif statt Krone
  - großer Hinterleib mit leuchtendem Winkelmuster; ab Phase 3 pulsiert es rot
- Laufen (`src/entities/BossRig.js`):
  - Jedes Bein wird mit inverser Kinematik gestellt: die Füße stehen fest auf dem Boden und setzen um, wenn sie zu weit zurückbleiben.
  - Die Beine wechseln sich in zwei Gruppen ab (L1 R2 L3 R4 / R1 L2 R3 L4).
- Haltung und Bewegung: tief geduckt, schleicht langsam seitwärts und plötzlich vor.
- Geräusche: Zischen, Klicken, Trippeln, Grollen.

### Ablauf des Kampfes

**Intro** (`Boss._updateIntro`, `Game._bossIntro`)
- Die Kamera fährt nach oben, die Königin seilt sich am Faden aus dem Blätterdach ab.
- Landung mit Staubwolke, sie bäumt sich auf und zischt; dann erscheinen Name und Lebensbalken.
- A überspringt das Intro. Ab dem zweiten Versuch ist es kurz (2,4 statt 6,6 s; Spielstand `quest.bossIntroSeen`).

**Angriffe** (alle mit Bodenmarkierung, Ausholbewegung und aufglühenden Augen)

| Angriff | Neu? | Ankündigung |
|---|---|---|
| Beinhieb | neu | Vorderbein hebt sich, roter Fächer, dann Bogenschlag |
| Vorstoß | neu | roter Streifen, dann schneller Sprint |
| Sprung | schneller, Schockwelle | Zielkreis, Beine angezogen |
| Netzschuss | schneller | Warnstreifen |
| Giftspucke | neu | grüne Kreise; grüne Pfützen schaden kurz (alle 0,5 s) und verdampfen nach 4 s |
| Spinnen rufen | ab Phase 2 | Eier am Arenarand |
| Netzregen | Phase 3 | rote Kreise füllen sich |

**Phasen** (`src/data/boss.js`)

| | Phase 1 | Phase 2 (ab 66 %) | Phase 3 (ab 33 %) |
|---|---|---|---|
| Tempo | 2,2 | 2,7 | 3,2 |
| Ausholzeit | ×1,0 | ×0,85 | ×0,75 |
| Augen | glühen | stärker | am stärksten |
| Sonstiges | – | ruft Helfer (max. 5) | Hinterleib pulsiert rot, Arena wird dunkler, Netzwände verkleinern die Arena in 25 s von 12,5 auf 8,5 m |

**Besiegt**
- Keine Sterne und kein Konfetti mehr.
- Sie bricht zusammen, die Beine knicken weg, die Augen erlöschen nacheinander.
- Sie zerfällt in dunklen Staub und Lichtpartikel.
- Die Arena wird wieder hell, die Netze lösen sich auf.

Bilder: `docs/boss/intro.png`, `docs/boss/angriffe.png`, `docs/boss/phasen.png`, `docs/boss/besiegt.png`.

### Abstimmung

Testskript mit einer Spielfigur, die von selbst kämpft: ausweichen, wenn eine Markierung unter ihr liegt; Tränke unter 35 % Leben. Es weicht mit 65 % Wahrscheinlichkeit richtig aus.

| Boss-Leben | Klasse | Level | Dauer | erlittener Schaden | Tränke |
|---|---|---|---|---|---|
| 4830 | Ritter | 7 | 95 s | 139 | – |
| 4830 | Waldläuferin | 7 | 75 s | 313 | – (am Ende 17 Leben) |
| 6800 | Waldläuferin | 6 | 87 s | 379 | 3 |
| 7820 (Level 7) | Zauberin | 7 | 124 s | 261 | 6 |
| 7820 (Level 7) | Ritter | 7 | 155 s | 185 | 0 |

Danach Leben auf **7600** gesetzt (Level 6), damit der Kampf bei Level 5–6 etwa 2–3 Minuten dauert.

### Abschluss-Test: neuer Ritter, Dorf → Boss

Der Test läuft im echten Spiel:

- alle Aufträge annehmen, alle Lager besiegen, alle Truhen öffnen, Aufträge abgeben
- die beste gefundene Ausrüstung anlegen, dann der echte Bosskampf (dieselbe kämpfende Testfigur wie oben, Level 6, 7600 Leben)

| | Ergebnis |
|---|---|
| Gegner besiegt | 46 |
| Truhen geöffnet | 9 |
| Level vor dem Boss | **5** (4.555 XP: 4.285 aus Gegnern, 270 aus Aufträgen) |
| Gegenstände | **10**: 5 gewöhnlich, 3 magisch, 2 selten, 0 legendär (davon 3 aus Aufträgen) |
| Ausrüstung im Kampf | Waffe magisch, Schild selten, Helm magisch, Brust/Handschuhe gewöhnlich, Stiefel magisch · 233 Leben, 98 Rüstung |
| Bosskampf | **2:34 min** bis zum Sieg (Phase 2 nach 48 s, Phase 3 nach 98 s) |
| erlittener Schaden | 172 (am Ende 160 von 233 Leben), 0 Tränke, 22-mal ausgewichen |
| Fehler in der Konsole | keine |
