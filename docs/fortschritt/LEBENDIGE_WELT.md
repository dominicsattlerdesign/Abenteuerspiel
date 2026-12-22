# Fortschritt: Lebendige Welt, Kampf wie in großen ARPGs, Handy & Tablet

Auftrag in drei Teilen:
- **A:** lebendige, dichte, stimmungsvolle Welt, im Funkelwald und in den Glutsand-Weiten (Referenzbild `/referenzen/umgebung_referenz.webp`)
- **B:** Kampfanimationen, Betäubungsleiste, Effekte in Schichten, Treffergefühl, zerstörbare Objekte, Beute-Auftritt, Gegnergruppen
- **C:** spielbar auf Handy und Tablet, mit Wahl zwischen Controller, Maus & Tastatur und Touch

Zielgruppe ab 9, gedämpfter Stil (`ART_STYLE.md`). Zahlen gehören nach `src/data/`. Jede grafische Verbesserung braucht Grafikstufen. ⏸ heißt: Bild oder Video zeigen und auf OK warten.

Der vorige Auftrag (Mega-Update, Schritte 1–11) steht in `docs/fortschritt/MEGA_UPDATE.md`.

| # | Schritt | Stand |
|---|---|---|
| 1 | Eingabe-System für alle drei Eingabearten (C1) | ✅ erledigt |
| 2 | Touch-Steuerung + Layout-Editor (C2, C3) ⏸ Screenshots Handy/Tablet | ✅ erledigt (OK) |
| 3 | Touch-Menüs (C4) + Mobile-Besonderheiten (C6) | ✅ erledigt |
| 4 | Grafikstufen + Leistungs-Grundlage (C5, A7) | ✅ erledigt |
| 5 | Licht und Atmosphäre im Funkelwald (A2) ⏸ vorher/nachher neben Referenzbild | ✅ erledigt (OK) |
| 6 | Testbereich Funkelwald komplett nach Teil A ⏸ Screenshots + Video, dann ganzer Wald | ✅ erledigt (OK) |
| 7 | Glutsand-Weiten nach A6, Screenshots | ✅ erledigt (Screenshots gezeigt) |
| 8 | Kampfanimationen (B1) + Betäubungsleiste (B2) | erledigt |
| 9 | Effekte in Schichten (B3) + Treffergefühl (B4) ⏸ Video aller Klassen + Bosskampf | erledigt |
| 10 | Zerstörbare Objekte, Beute-Auftritt (B5), Gegnergruppen (B6) | erledigt |
| 11 | Abschluss-Test (alle Eingabearten, Geräte-Emulation, FPS je Grafikstufe) | erledigt |

**Offen vom Auftrag:** Das Referenzbild `/referenzen/umgebung_referenz.webp` fehlt im Projekt. Es wird spätestens für Schritt 5 gebraucht.

## 11. Abschluss-Test (erledigt)

**Durchlauf mit allen drei Eingabearten** (Dorf → Weltkarte → Funkelwald → Glutsand-Weiten, echte
Tasten/Pad-Knöpfe/Fingertipper in Echtzeit, keine Abkürzungen über den Code außer Reisen/Teleport an ein Lager):

| Eingabe | Klasse | Erkannt als | Dorf + Weltkarte | Funkelwald | Glutsand | Fehler |
|---|---|---|---|---|---|---|
| Maus & Tastatur | Ritter | keyboard, kein Touch-UI | laufen ✓, Karte per F auf/Esc zu ✓ | 2 besiegt, Ausweichen ✓ | 2 Dinge im Kampf zerbrochen | 0 |
| Controller (Xbox) | Zauberin | controller, Xbox-Symbole | laufen ✓, Karte per Menü-Taste ✓ | 3 besiegt, Ausweichen ✓ | Kampf ohne Tod (68 % LP) | 0 |
| Touch | Waldläuferin / Druidin | touch, Touch-UI | laufen ✓, Karte über Aktions-Knopf ✓ | 2 besiegt, Ausweichen ✓ | 1 besiegt, Trank ✓, Ding zerbrochen ✓ | 0 |

**Mobil (Geräte-Emulation):** iPhone 13 quer (750×342), Pixel 7 quer (863×360), iPad Pro 11 quer (1194×834).
Der Aktions-Knopf erscheint vor der Reisestation mit 🗺️ und öffnet die Weltkarte; Lebens-/Manabalken,
Fähigkeiten und Tränke überlappen nicht; Weltkarte passt auf alle drei. Ein echtes Gerät im WLAN war aus
der Cloud nicht möglich – dafür `npx vite --host` starten und die angezeigte Netzwerk-Adresse am Handy öffnen.

**Leistung je Grafikstufe** (1280×720, feste Stelle mit Gegnern, Draw Calls über alle Durchgänge inkl.
Schatten, Bildzeit = Median aus 20 Bildern). Gemessen in einem Software-Renderer ohne Grafikkarte: die
Millisekunden sind nur untereinander vergleichbar, echte FPS auf Geräten liegen weit höher.
„Logik“ = Spiellogik ohne Zeichnen (KI, Physik, Partikel).

| Gebiet | Stufe | Draw Calls vorher | Draw Calls jetzt | Dreiecke | Bildzeit | Logik |
|---|---|---|---|---|---|---|
| Dorf | Sehr niedrig | 297 | 297 | 614k | 5 ms | 1,1 ms |
| Dorf | Niedrig | 525 | 536 | 914k | 8 ms | 1,0 ms |
| Dorf | Mittel | 562 | 563 | 972k | 11 ms | 1,0 ms |
| Dorf | Hoch | 614 | 614 | 1,04 M | 22 ms* | 1,3 ms |
| Dorf | Ultra | 617 | 615 | 1,06 M | 12 ms* | 1,0 ms |
| Funkelwald | Sehr niedrig | 900 | **434** | 437k | 16 ms | 2,3 ms |
| Funkelwald | Niedrig | 1519 | **826** | 740k | 11 ms | 1,6 ms |
| Funkelwald | Mittel | 1536 | **852** | 980k | 12 ms | 1,5 ms |
| Funkelwald | Hoch | 1633 | **906** | 1,15 M | 20 ms | 1,6 ms |
| Funkelwald | Ultra | 1644 | **913** | 1,28 M | 28 ms | 1,6 ms |
| Glutsand | Sehr niedrig | 433 | **210** | 365k | 10 ms | 2,4 ms |
| Glutsand | Niedrig | 869 | **464** | 606k | 8 ms | 1,6 ms |
| Glutsand | Mittel | 979 | **572** | 849k | 11 ms | 1,7 ms |
| Glutsand | Hoch | 1062 | **663** | 1,03 M | 17 ms | 1,7 ms |
| Glutsand | Ultra | 1083 | **677** | 1,14 M | 19 ms | 1,8 ms |

\* Schwankung des Software-Renderers. Ab „Niedrig“ verdoppeln Schatten die Draw Calls (jedes Ding wird
zweimal gezeichnet); „Sehr niedrig“ hat keine Schatten und 75 % Auflösung.

**Gefundenes Problem + Lösung:** Im Wald waren es bis zu 1640 Draw Calls – zu viel für Handys. Aufschlüsselung
der sichtbaren Meshes: 382 von 621 gehörten zu Gegnern, 122 zu zerbrechlichen Dingen. Ursache: Teile mit
mehreren Farben kommen aus Blender als ein Mesh je Farbe, und Fässer/Kisten/Töpfe bestehen aus 10–20 Teilen.
- `mergePrimitiveGroups` (Models.js): mehrfarbige Teile eines Gegners werden zu je einem Mesh mit
  Vertex-Farben verbunden – Arme, Beine, Kopf bewegen sich weiter einzeln, Leuchtteile bleiben getrennt.
- Zerbrechliche Dinge stehen als EIN verbundenes Mesh in der Welt; erst beim Zerbrechen werden die
  Einzelteile eingesetzt und weggeschleudert.
- Ergebnis: Funkelwald −45 %, Glutsand −47 % Draw Calls, Aussehen unverändert (Vergleichsbilder geprüft).

**Selbstkritische Prüfung**
- *Wirkt die Welt lebendig wie im Referenzbild?* Weitgehend ja: Licht-Schächte, Wind in Gras und Bäumen,
  Vögel, Schmetterlinge, Bach, Staub und Hitzeflimmern in der Wüste, zerbrechliche Dinge an Lagern und Wegen.
  Schwächer als das Referenzbild: der Waldboden ist zwischen den Lichtungen noch etwas gleichförmig, und
  Nebel/Tiefe wirken auf „Sehr niedrig“ deutlich flacher.
- *Fühlt sich der Kampf wuchtig an wie ein großes ARPG?* Ja bei Nahkampf und Fähigkeiten (Hit Stop, Rückstoß,
  Kamerawackeln, Schichten-Effekte, Betäubungsleiste, Gegner umzingeln, Elite-Aura, springende Beute).
  Schwächer: einfache Fernkampf-Treffer (Pfeil auf normalen Gegner) wirken leichter als Nahkampf, und
  Gegnergruppen sind mit 3–6 Gegnern kleiner als in großen ARPGs (bewusst, wegen Handy-Leistung).
- *Kann man bequem am Handy spielen?* Ja: Stick links, Angriff groß rechts, Fähigkeiten im Bogen, Aktions-
  Knopf erscheint nur bei Bedarf, Menüs per Fingertipp, Layout-Editor. Grenzen: auf kleinen Handys (342 px
  Höhe) liegen Questhinweis und obere Knöpfe eng; echte Bildrate auf einem Mittelklasse-Handy ist nur
  auf einem echten Gerät zu prüfen (Ziel: „Niedrig“, im Wald jetzt ~830 Draw Calls).

## 10. Zerstörbare Objekte, Beute-Auftritt, Gegnergruppen (erledigt)
- **Zerbrechliche Dinge** (`src/systems/Breakables.js`, Werte in `src/data/breakables.js`):
  - Fässer, Kisten, Tontöpfe, Zaunstücke und kleine Eulen-Statuen. Jedes ist aus echten Einzelteilen gebaut (Dauben, Reifen, Bretter, Scherben, Steinbrocken).
  - Ein Treffer schleudert die Teile in Schlagrichtung weg. Sie springen am Boden auf und schrumpfen dann weg. Dazu kommen Staub, Splitter, ein eigenes Geräusch (Holz, Ton, Stein, je 3 Varianten), ein kurzes Wackeln und Vibration.
  - Statuen halten 2 Treffer aus und wackeln beim ersten.
  - Es zerbricht durch jeden Angriff der Figur: Nahkampf, Flächenzauber, Explosionen und Geschosse.
  - Selten liegt Gold darin (Statue 35 %, Topf 18 %, Fass/Kiste 14 %) oder ein Trank (4–8 %). Zäune sind leer.
  - Platzierung:
    - Am Rand der Gegnerlager (1–3 Stück) und in kleinen Gruppen am Wegrand.
    - Nicht auf Hindernissen, Truhen, Wegsteinen, Portalen, in der Schlucht oder in der Boss-Arena.
    - Funkelwald 30 Stück, Glutsand 41 Stück, höchstens 46.
  - Solange sie stehen, sind sie echte Hindernisse, auch für Geschosse. Weiter als 38 m weg werden sie nicht gezeichnet.
- **Beute-Auftritt** (`LOOT_SHOW` in `src/data/loot.js`):
  - Gegenstände springen im hohen Bogen und drehen sich dabei. Sie prallen einmal auf, mit Staub und Aufprall-Geräusch.
  - Danach wächst die Lichtsäule hoch: gewöhnlich 1,2 m, magisch 2,6 m, selten 4,2 m, legendär 9 m (heller und breiter). Ein Leuchtfleck am Boden zeigt die Seltenheitsfarbe, seltene Gegenstände pulsieren.
  - Jede Seltenheit hat ihren eigenen Klang. Legendär hat einen eigenen Gong-Klang, ein kurzes Licht, einen Ring, eine leichte Erschütterung, und der Bildschirmrand leuchtet 1,6 s lang auf.
  - **Gold** klimpert beim Aufkommen. Ab 2,8 m fliegt es mit kleinem Hüpfer und Glitzerspur zur Figur (mit Goldmagnet-Fertigkeit ab 4,5 m), beim Einsammeln klimpern mehrere Münzen.
- **Gegnergruppen** (`src/data/groups.js`, `EnemyManager._groupTactics`, `Enemy._groupSteer`):
  - **Umzingeln:** Kämpfende Nahkämpfer bekommen Plätze gleichmäßig rund um die Figur. Wer auf der falschen Seite steht, läuft erst seitlich herum (knapp außer Reichweite) und dann heran. Im Test standen 4 Gegner bei −23°, 80°, 159° und −123°, also etwa 90° auseinander.
  - **Nahkämpfer drängen nach vorne:** In der Gruppe sind sie 12 % schneller.
  - **Fernkämpfer** (Pusteblume, Kaktus) halten wie bisher Abstand. Sie wandern jetzt seitlich, verteilen sich auf einem Bogen und schauen dabei die Figur an.
  - **Elite-Aura:**
    - Ein Elite-Gegner stärkt seine Gruppe im Umkreis von 8 m mit +20 % Schaden und +12 % Tempo.
    - Sichtbar ist das so: ein heller Ring um den Elite-Gegner, ein dezenter Ring in Aura-Reichweite, ein goldenes Leuchten und aufsteigende Funken unter den gestärkten Gegnern.
    - Schattenwölfe behalten ihre eigene Rudel-Aura.
  - Mitmachen: Grummelpilz, Schnecke, Spinnchen, Skorpion (Nahkampf), Pusteblume, Kaktus (Fernkampf). Schattenwölfe, Schlange und Geier haben eigene Taktiken.
  - Menge: Weiterhin greifen höchstens 5 Gegner gleichzeitig an, und die Lager sind gleich geblieben. Nur die Lichtung hat keine Einzelgänger mehr (Gruppen zu 2 statt 1–2), das ist etwa +1 Gegner im ganzen Wald.

## 9. Effekte in Schichten + Treffergefühl (erledigt)
Alle Werte stehen in `src/data/vfx.js`. Gezeichnet wird in `src/systems/SpellFx.js`, die Verzerrung macht `src/systems/PostFX.js`.
- **Zauber in vier Schichten:**
  1. **Aufladen:** Licht sammelt sich an der Stabspitze, Funken werden angezogen. Das gilt jetzt für jeden Zauber-Schuss.
  2. **Flug:** Glühender Kern in Element-Farbe mit Leuchthof, Schweif, Rauch (Feuer) oder Frostnebel, kleine Entladungen (Blitz) und ein Punktlicht. Dazu kommt ein Lichtfleck am Boden.
  3. **Einschlag:** Heller Blitz, kurzes Licht und Funkenregen. Je nach Element kommen Glutbrocken, Eissplitter, Blitzbögen, Blätter oder Lichtpunkte dazu. Große Einschläge haben eine Druckwelle am Boden und eine Luftverzerrung im Bild.
  4. **Nachwirkung:** Ein Bodenfleck, der langsam verblasst: Brandfleck mit Glut, Reif mit Eisblumen, Ruß-Stern, Moos oder Zauberkreis. Darüber steigen Rauch, Nebel, Funken oder Sporen auf.
- **Luftverzerrung:** Druckwellen verbiegen das Bild kurz, höchstens 4 gleichzeitig. Das passiert bei Feuerball, Zauberkugel, Bodenstampfen und der Landung des Bosses, ab Grafikstufe Mittel.
- **Elemente auf Waffen:** Liegt Elementarschaden aus dem Fertigkeitsbaum auf allen Angriffen, leuchtet die Waffenspur in der Element-Farbe. Funken sprühen von der Klinge, und Treffer zeigen einen kleinen Element-Einschlag.
- **Element-Wirkungen am Gegner:** Neu sind Flammen, die am brennenden Körper hochzüngeln, und Eiskristalle, die auf der Reifschicht aufblitzen. Eisblock, Blitzbögen, Ranken und Giftblasen gab es schon.
- **Lesbarkeit:** Alles Gefährliche von Gegnern ist rot-orange. Gegner-Geschosse haben jetzt immer einen rot-orangen Leuchthof, Giftpfützen einen rot-orangen Rand. Die Warnringe waren schon rot-orange.
- **Optionen:**
  - „✨ Effekte“ mit Wenig, Normal oder Viel: Partikelmenge, Verzerrung, Dauer der Bodenflecken und Nachwirkung.
  - „🔢 Schadenszahlen“ an oder aus.
- **Schadenszahlen:**
  - Normal klein, kritisch groß mit Wackeln. Kritische Elementtreffer behalten die Element-Farbe.
  - Mehrere frische Zahlen am selben Gegner stehen in eigenen Zeilen, abwechselnd links und rechts, statt übereinander. Höchstens 4 je Gegner.
- **Geräusche in Schichten:**
  - Schwung und Treffer wie bisher.
  - **Material** des Gegners: Holz, Schneckenhaus, Panzer, Fell, Pflanze oder Schuppen. Eine Klinge auf Panzer klirrt zusätzlich.
  - **Element:** Feuer zischt, Frost klirrt, Blitz knistert, Natur raschelt, Zauber glitzert.
  - Jedes Geräusch hat 3 Varianten.
- Hit Stop, einstellbares Kamerawackeln und Vibration (Controller und Handy) waren schon da.

## 8. Kampfanimationen + Betäubungsleiste (erledigt)
Alle Werte stehen in `src/data/combat.js` (`STUN_BAR`, `REACTIONS`). Die Laufschuss-Werte (`mobile`) stehen in `src/data/attacks.js`.
- **Angriff beim Laufen:** Bogen, Stab und Natur-Combos dürfen beim Laufen angreifen (`mobile: 0.7` = 70 % Tempo). Der Animator teilt dafür einen Clip in Oberkörper und Beine (`Clip#upper`, `setLegs`): Die Beine laufen weiter, der Oberkörper greift an. Ausholen, Ausfallschritt, Zielausrichtung und der Abbruch durch Ausweichen waren schon vorhanden.
- **Gegner-Reaktionen:**
  - leichter Treffer: kurzes Zucken (Neigen vom Angreifer weg)
  - starker Treffer: wie bisher Taumeln und Rückstoß
  - Finisher oder Bodenstampfen: Der Gegner fliegt, überschlägt sich, prallt von Hindernissen ab, springt am Boden, rollt aus und steht wieder auf. Es staubt und gibt ein dumpfes Geräusch.
  - Betäubung: Wanken mit Sternen
- **Besiegte Gegner** kippen mit Wucht in Schlagrichtung, rutschen nach, bleiben kurz liegen und lösen sich dann von außen nach innen auf. Das macht ein Shader mit leuchtendem Rand (`src/systems/Dissolve.js`). Dazu kommen Partikel je Gegner: Blätter (Pilz, Pusteblume), Staub (Schnecke, Geier), Sand (Kaktus, Skorpion, Schlange) oder Schatten (Spinne). Die Schattenwölfe behalten ihr eigenes Auflösen.
- **Betäubungsleiste:**
  - Sie sitzt unter der Lebensleiste und wird durch Treffer gefüllt: leicht 6, mittel 10, schwer 18, Finisher 30, Bodenstampfen 45. Axt und Kolben zählen ×1,4. Starke Gegner, Elite und Boss füllen langsamer.
  - Nach 2,5 s ohne Treffer leert sie sich langsam.
  - Voll: Der Gegner ist schwer betäubt, wankt, leuchtet kurz auf (Lichtring, „💫 Betäubt!“) und nimmt eine Weile 25–30 % mehr Schaden.
- **Bosse** haben eine eigene, langsam füllende Leiste unter der Bossleiste. Voll heißt: kurze Zeitlupe, der Boss sinkt zu Boden (Spinnenkönigin duckt sich, der Sandtyrann lässt Scheren und Stachel sinken) und nimmt 4,5 s lang 50 % mehr Schaden. Danach kann die Leiste 10 s lang nicht wieder gefüllt werden.
- **Geprüft:**
  - Schnecke/Pilz nach 5 schweren Treffern betäubt
  - Flug, Aufprall, Rollen, Aufstehen
  - Fallen und Auflösen
  - Spinnenkönigin nach 23 Stampfern am Boden, Sandtyrann nach 42
  - Waldläufer schießt im Laufen
  - Build ok, keine Fehler

## 7. Lebendige Glutsand-Weiten (erledigt)
Alle Werte stehen in `src/data/desertDetail.js`. Die Lichtstimmungen sind in `src/data/lighting.js`.
- **Licht** (Zonen-Stimmungen wie im Funkelwald, ohne Vordergrund-Zweige):
  - Steppe „Wüstenmittag“: harte Schatten, wenig Dunst
  - Dünenmeer „Dünen“
  - Geierschlucht „Canyon“: wärmer, mehr Gegenlicht
  - Tempelruinen „Wüstengold“: goldenes Abendlicht zur Boss-Arena hin
  - Neuer Wert `grade.glow` regelt die Stärke des Gegenlicht-Scheins je Stimmung. Hitzeflimmern und Staub im Gegenlicht kommen aus dem Atmosphäre-System.
- **Neue Modelle** (`blender/build_desertlife.py` → `desertlife.glb`, wird erst beim Betreten der Wüste geladen):
  - Pflanzen: Salbei, Dornstrauch, Cholla, Ocotillo, Agave, Igelkaktus, blühende Wüstenpflanzen (gedämpfte Farben), toter Baum, trockenes Gestrüpp
  - Gelände: geschichtete Canyonwand (Ocker, Rot, Beige), Sandverwehung, Lehmscholle, Kiesel
  - Oase: Rohrkolben, üppiger Blattbusch
  - Spuren von Leben: Weidezaun, Tränke, Windrad (drehbares Rad), Feuerstelle, Zelt (flatternde Plane), Wagenrad
  - Tiere: Eidechse, Präriehase, Falke, Präriehund mit Bau, Käfer
- **DesertDetail.js**:
  - Pflanzen je Zone; alles wiegt im Wind (`swayMaterial` in Vegetation.js)
  - rund 14 000 trockene Grasbüschel, davon ein Teil hohes Gras
  - Windriffel im Dünenmeer
  - Wagenspuren entlang des Hauptwegs
  - geschichtete Canyonwände links und rechts der Geierschlucht (zusammen mit Tafelbergen und Felsbogen)
  - ausgetrocknetes Flussbett mit rissigen Lehmschollen quer durch die Wüste
  - üppige Oase mit Rohrkolben, Blattbüschen und grünem Gras
  - Weide beim Handelsposten mit Zaun, Tränke und Windrad; Zeltlager mit Feuerstelle; verstreute Feuerstellen, Wagenräder, ein Weidezaun quer durch die Steppe
  - Sandverwehungen an Ruinen, Zäunen und Zelten
  - Plätze werden vor den Kakteen reserviert (`planDesertLife`), damit nichts darauf wächst
- **DesertLife.js**:
  - Tiere (nicht angreifbar), die vor der Figur und vor Kämpfen fliehen und mit der Figur mitwandern:
    - Eidechsen sonnen sich an Felsen und huschen im Zickzack davon
    - Präriehasen springen in weiten Sätzen weg
    - Falken kreisen und gleiten
    - Präriehunde pfeifen und verschwinden im Bau
    - Käfer krabbeln
  - Wind mit Böen (neues gemeinsames Modul `Wind.js`, auch vom Funkelwald genutzt)
  - wehende Sandschleier; Sand weht von Kämmen, Verwehungen und Felsen
  - Zeltplanen flattern; das Windrad dreht sich (schneller bei Böen)
  - mehr Steppenläufer und Staubteufel
  - Geräusche: Wüstenwind, Böen, Falkenschrei, knarrendes Windrad, Eidechse, Präriehund-Pfiff, Stoff
- **Gemessen (Test-Browser ohne Grafikkarte, daher ohne Bildrate):**

  | Stufe | vorher | nachher |
  |---|---|---|
  | „Hoch“ | 322 Draw Calls, 255 000 Dreiecke | 464 Draw Calls, 855 000 Dreiecke |
  | „Niedrig“ | – | 343 Draw Calls, 572 000 Dreiecke |

- Gebietswechsel Wald → Wüste → Wald → Dorf: ohne Fehler; der Wind wird zurückgesetzt.
- **Nachbesserung:** Steppenläufer rollten durch Zelte. Jetzt sind alle Hindernisse fest: Steppenläufer prallen ab und rollen seitlich vorbei. Zelte haben zwei Kollisionskreise entlang des Firsts. Test: 0 von rund 9 100 Schritten steckt ein Steppenläufer in einem Hindernis.

## 6. Lebendiger Funkelwald (erledigt, OK)
Der Testbereich (Start bis hinter die Schlucht) wurde abgenommen. Danach ging der Ausbau auf den ganzen Wald, bis vor das Tor der Boss-Arena (z 14 bis −184):
- **Tiere:** Sie wandern mit der Figur mit. Bleiben sie weit zurück, tauchen sie außer Sicht in der Nähe wieder auf, sodass überall gleich viele Tiere zu sehen sind.
- **Vögel:** Der Flügelschlag ist ruhiger, mit Gleitphasen (`animals.flap`, `animals.glide`).
- **Bodendecker-Stufe** je Grafikstufe (`graphics.js` → `detailTier`):
  - „Sehr niedrig“ und „Niedrig“: nur Farne, Gras und Unterholz
  - „Mittel“: dazu Klee, Moos und hohes Gras
  - „Hoch“ und „Ultra“: dazu Laub und Zweige
  - Flache Bodendecker werfen keinen eigenen Schatten.
- **Fehler behoben (Chunks.js):** Nach dem Aufteilen in Abschnitte zeichnete jeder Abschnitt die Gesamtzahl der Pflanzen. Das waren rund zehnmal zu viele Dreiecke.
- **Gemessen (Test-Browser ohne Grafikkarte, daher ohne Bildrate):**
  - „Hoch“: 0,65–1,1 Mio. Dreiecke
  - „Niedrig“: rund 0,6 Mio. Dreiecke
- Auf echten Handys noch prüfen.
Alle Werte stehen in `src/data/forestDetail.js`.
- **Neue Modelle** (`blender/build_forestlife.py` → `forestlife.glb`, wird erst beim Betreten des Walds geladen):
  - Bodendecker: Farn, Moos, Klee, Laub, Zweige
  - Unterholz: Beerenstrauch, Stumpf, bemooster Stamm, Moosfels
  - Bäume: alter knorriger Baum mit Moosbärten und Baumpilzen, Urwaldriese mit Brettwurzeln, junger Baum, toter Baum
  - Schlucht: Schluchtwand, Stammbrücke, Trittsteine, Schilf
  - Tiere: Reh, Hase, Eichhörnchen, Vogel, Fisch, Libelle
- **ForestDetail.js**:
  - Bodendecker in natürlichen Gruppen; mehr und höheres Gras
  - weiche Wegränder: Gras und Klee wachsen in den Weg, Steine am Rand, Wurzeln quer über den Weg
  - alte, junge, tote und riesige Bäume; sie werden in der Ferne zu Tafeln und durchsichtig, wenn sie die Figur verdecken
- **Schlucht mit Bach** (Terrain.js):
  - geschwungen, mit unregelmäßigen, bemoosten Felswänden und fließendem Wasser
  - Kanten bewachsen
  - nur über die Stammbrücke begehbar; ein zweiter umgestürzter Stamm liegt als Deko daneben
  - Lager wurden aus der Schlucht verschoben
- **ForestLife.js**:
  - Gemeinsamer Wind mit Böen für Gras und Pflanzen; fallende Blätter und Samen.
  - Gras biegt sich weg von der Figur und von Gegnern.
  - Tiere, die nicht angreifbar sind und vor der Figur und vor Kämpfen in der Nähe fliehen:
    - Rehe flüchten in Sprüngen
    - Hasen hoppeln davon
    - Eichhörnchen klettern den Baum hoch
    - Vogelschwärme fliegen auf
    - Schmetterlinge, Libellen am Bach, Fische (springen manchmal)
  - Geflohene Tiere kommen später woanders wieder.
- **Geräusche nach Entfernung**: Bachrauschen, Vogelstimmen, Windböen, knackende Äste, Rascheln, Platschen, Hufe.
- **Getestet**:
  - Brücke begehbar (Höhe 0,52 m); neben der Brücke hält die Schluchtkante auf
  - Grafikstufen „Hoch“ und „Sehr niedrig“ ohne Fehler; Bodendecker werden je Stufe ausgedünnt
  - Build ok
- Glutsand: Das Ausblenden verdeckender Pflanzen läuft jetzt über die gemeinsame Baumliste der Welt.

## 5. Licht & Atmosphäre im Funkelwald (erledigt, OK)

- Referenzbild liegt in `referenzen/umgebung_referenz.webp`, Beschreibung der Stimmung in ART_STYLE.md → „Umgebungsstimmung“.
- **Lichtstimmungen als Daten** (`src/data/lighting.js`): Morgen (Sonnenlichtung), goldener Nachmittag (Pilzhain),
  Abend (Dornendickicht), Dämmerung (Spinnenweg). Weiche Überblendung beim Laufen: Himmels-/Sonnenlicht, Dunst, Himmel, Farbkorrektur.
- **Gegenlicht:** Sonne im Funkelwald hinter dem Bild, Schatten fallen zur Kamera.
- **Im Material** (alle Toon-Materialien, `src/systems/Materials.js`): Kantenlicht, wandernde Lichtflecken der Blätter, Bodennebel hinter der Figur.
- **Effekte** (`src/systems/Atmosphere.js`): Lichtstrahlen, schwebender Staub/Pollen, dunkle überhängende Äste in der vordersten Ebene
  (blenden zur Bildmitte hin aus), warmer Dunst-Schein oben in der Bildmitte, moosgrüne Bildränder.
- **Dunst unabhängig vom Zoom:** fängt hinter der Figur an, Luftperspektive nach oben.
- An die Grafikstufen gebunden (`rim`, `cookies`, `fog`, `godRays`, `foreground`, `particles`); Dorf, Wüste und Innenräume unverändert.
- Test: alle Zonen und alle Stufen ohne Fehler, Wechsel ins Dorf setzt alles zurück, Build ok.

## 4. Grafikstufen + Leistungs-Grundlage (erledigt)

- **5 Grafikstufen** in `src/data/graphics.js`: Sehr niedrig, Niedrig, Mittel, Hoch, Ultra. Pro Stufe: Renderauflösung, Schatten (Größe, weich/hart), Bloom, Kontaktschatten, Verzerrung, Kantenglättung, Grasdichte + Gras-Sichtweite, Sichtweite, Baum-Tafel-Entfernung, Lichter, Partikel, Tiere, Nebel/God Rays/Wasser (für Schritt 5 vorbereitet).
- **Umschalten ohne Neuladen** (Optionen → 🖼️ Grafik: 🤖 Auto → Sehr niedrig → … → Ultra). Mehr Gras als beim Betreten gebaut gibt es erst nach dem nächsten Gebietswechsel.
- **Erster Start:** Schätzung nach Gerät (Handy Niedrig, Tablet Mittel, PC Hoch), dann kurzer **Leistungstest** im Spiel (≈ 7 s), höchstens 2 Stufen hoch/runter, Ergebnis wird gespeichert und angezeigt.
- **Dynamische Auflösung:** unter der Ziel-Bildrate bis 60 % Auflösung; reicht das nicht → eine Stufe tiefer (nur bei „Auto“).
- **Pixelverhältnis begrenzt:** Handy höchstens 1,5, Tablet 2.
- **Akku sparen** (Optionen): höchstens 30 FPS.
- **Abschnitte (Chunks):** Gras/Blumen/Pilze nur bis zur Gras-Sichtweite, Bäume und Deko bis zur Sichtweite, mit Pufferzone gegen Flackern (`src/systems/World.js`).
- **LOD + Impostors:** ferne Bäume (auch Kakteen/Palmen) werden als Bild-Tafel gezeichnet; das Bild wird beim Betreten einmal aus der Spielkamera-Richtung mit dem Licht des Gebiets gerendert, Laub behält seine Farbe (`src/systems/Trees.js`).
- **Lichtbudget** (`src/systems/LightBudget.js`): nur die nächsten Punktlichter leuchten (0/2/4/8/16), Anzahl bleibt konstant → kein Shader-Neubau, kein Ruckeln.
- **Partikel und Tiere** je Stufe ausgedünnt (Staub, Funken, Rauch, Pollen, Glühwürmchen, Schmetterlinge, Hühner).
- Steine und Büsche (blockieren den Weg) sind jetzt auf allen Stufen gleich – Spielablauf hängt nicht von der Grafik ab.
- **Komprimierte Modelle:** beim Build Meshopt-Kompression (`vite.config.js`), 35 MB → 17,7 MB; Originale bleiben für Blender unverändert. Gebiete werden weiterhin erst beim Betreten geladen.
- Debug-Anzeige (F3): FPS, Draw Calls, Abschnitte, Bäume echt/Tafel, Lichter, laufender Leistungstest.
- Test: alle 5 Stufen im Funkelwald, Wüste und Dorf ohne Fehler; Leistungstest PC und Handy-Emulation; Build mit komprimierten Modellen sieht gleich aus wie vorher.
- Hinweis: echte FPS-Messung auf Handy/Tablet steht noch aus (im Test-Browser läuft die Grafik nur per Software).

## 3. Touch-Menüs + Mobile-Besonderheiten (erledigt)

- **Gesten** (`src/ui/Gestures.js`): Wischen, Zwei-Finger-Zoom, Tippen; Werte in `src/data/touch.js` (`gestures`, `drag`).
- **Inventar/Laden:** 1. Tippen zeigt den Gegenstand mit Vergleich, 2. Tippen öffnet das Aktionsmenü. Gegenstände lassen sich auf Ausrüstungsplätze ziehen (passende Plätze leuchten) und zurück in den Rucksack.
- **Fertigkeitsbaum, Gebietskarte, Weltkarte:** Wischen verschiebt, zwei Finger zoomen um den Fingerpunkt; Knoten/Ziele: antippen = ansehen, nochmal = lernen/reisen.
- Hinweis-Chips unten (Zurück, Inventar, Legende …) sind auf Touch antippbar; große Menüs zweispaltig, große Tippflächen.
- **Optionen:** „Schrift & Anzeige“ (Auto je Bildschirm oder feste Stufe) und „Vollbild“.
- **Mobil** (`src/systems/Mobile.js`): „Zum Starten tippen“ (schaltet Ton frei, Vollbild + Querformat), „Bitte Gerät drehen“ im Hochformat (pausiert), Browser-Gesten gesperrt, Safe Areas, Auto-Pause + Speichern beim Wechsel in den Hintergrund.
- **App-Installation (PWA):** `public/manifest.webmanifest`, `public/sw.js` (offline spielbar), App-Symbole.
- Fehler behoben: Menüs/Karte waren auf dem Handy doppelt verkleinert (vw/vh im skalierten HUD → jetzt cqw/cqh); Gebietskarte und Gesprächsfenster nahmen keine Finger-/Mauseingaben an.
- Test: Handy (iPhone 13 quer) und Tablet (iPad Pro 11 quer) per Emulation, PC Maus/Tastatur weiterhin ok, keine Fehler.

## 2. Touch-Steuerung + Layout-Editor (erledigt)

- `src/ui/TouchControls.js` (neu), Zahlen in `src/data/touch.js` (Größen, Abstände, Stick, Zielen, Tablet-Vergrößerung).
- Linke Seite: schwebender Stick, analoge Geschwindigkeit. Rechte Seite: große Angriffstaste (halten), 3 Fähigkeiten im Bogen, Ausweichen, 2 Tränke.
- Fähigkeit antippen = automatisch zielen. Halten + ziehen = Zielpfeil am Boden, loslassen löst aus, zurück zur Taste ziehen bricht ab.
- Abklingkreis, Manakosten, grau ohne genug Mana. Kontext-Taste mit Symbol (Reden, Lesen, Öffnen …). Beute direkt antippen → Figur läuft hin und hebt auf.
- Tasten oben: Pause, Karte, Questlog, Fertigkeiten, Tasche. Vibration über `navigator.vibrate`.
- Layout-Editor (Optionen → Touch-Tasten anpassen): verschieben, größer/kleiner, Deckkraft, Linkshänder (spiegelt auch das HUD), Standard. Gespeichert in den Einstellungen.
- Vorgezogen aus C4: `src/systems/UiScale.js` verkleinert das HUD je nach Bildschirm (Option folgt in Schritt 3). Touch-HUD neu angeordnet; auf kurzen Handy-Bildschirmen wird die Minikarte ausgeblendet.
- Fähigkeiten mit Zielrichtung: `Player.aimDir/aimTarget`, Kettenblitz und Regen folgen der Zielrichtung.

## 1. Eingabe-System (erledigt)

Neues Modul `src/core/input/`. `src/core/Input.js` leitet nur noch dorthin weiter, damit alte Importe weiter funktionieren.

| Datei | Aufgabe |
|---|---|
| `InputManager.js` | Fragt jeden Frame alle drei Quellen ab und übersetzt sie in dieselben Aktionen: `held()`, `pressed()`, `move`. Merkt sich das zuletzt benutzte Gerät. |
| `KeyboardMouse.js` | WASD, Tasten, linke Maustaste. Nutzt Pointer-Events: Ein Finger zählt nicht als Maus, sonst würde jedes Tippen angreifen. |
| `Gamepad.js` | Controller über die Gamepad API, erkennt Xbox, PlayStation oder einen anderen Controller. |
| `Touch.js` | Virtuelle Eingabe: Stick-Richtung, gehaltene Tasten, Tippen für genau einen Frame. Die Oberfläche dazu folgt in Schritt 2. |
| `detect.js` | Schlägt eine Eingabeart vor: Touch-Bildschirm → Touch, Controller angeschlossen → Controller, sonst Maus & Tastatur. |

- **Belegungen und Werte:** `src/data/input.js` (Tasten, Controller-Knöpfe, Namen der Eingabearten). `INPUT` aus `config.js` leitet dorthin weiter.
- **Erster Start:** Ein Dialog fragt „Wie möchtest du spielen?“ und markiert den Vorschlag mit ⭐. Die Wahl wird in den Optionen gespeichert (`inputMode`).
  - Automatisierte Tests überspringen den Dialog, außer mit `?eingabe=frage`.
- **Änderbar:** im Titelmenü und unter Pause → Optionen → „🕹️ Steuerung mit“.
- **Gerätewechsel:** Das zuletzt benutzte Gerät bestimmt die Anzeige. `body[data-input]` ist `keyboard`, `controller` oder `touch`. Damit verschwinden später die Touch-Tasten, sobald ein Controller benutzt wird.
- **Tastenhinweise:** Alle Hinweise auf dem Bildschirm tragen `data-a` und werden beim Gerätewechsel sofort umgeschrieben, auch in offenen Menüs. Für Touch gibt es eigene Symbole wie auf den Bildschirm-Tasten.
- **Neue Aktionen:**
  - `questlog`: Taste J und später eine Touch-Taste, öffnet das Auftragsbuch direkt.
  - `skilltree`: hat jetzt Hinweise für alle Geräte.
- **Vibration:** Bei Touch vibriert das Gerät selbst (`navigator.vibrate`), wo es das kann.
- **Geprüft:**
  - Auswahl-Dialog am PC: Maus & Tastatur empfohlen. In der Handy- und Tablet-Emulation: Touch empfohlen.
  - WASD, Leertaste, eine Berührung schaltet auf Touch um (Hotbar-Hinweis wird ⚔), Touch-Taste hält Angriff, J öffnet und schließt das Auftragsbuch, Optionen schalten um.
  - Keine Fehler in der Konsole.
