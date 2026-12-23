# Abenteuer in Kaladronien

Ein fröhliches, kinderfreundliches Action-RPG für den Browser (Three.js + Vite).

**Kaladronien** ist das Reich, in dem das Spiel spielt. Sonnental ist ein Dorf darin; der Funkelwald,
die Glutsand-Weiten und die Frostzinnen sind Regionen von Kaladronien. (Bis Dezember 2026 hieß das
Spiel „Funkelwald-Abenteuer“ – alte Spielstände und Einstellungen werden beim ersten Start automatisch
übernommen, siehe `src/systems/Storage.js`.)

Logo, Wappen und App-Symbol: `blender/build_logo.py` → `public/logo/`, `public/icons/`.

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

Jede Klasse hat **8 Fähigkeiten**: Mit der ersten startet man, die anderen 7 werden im
Skilltree freigeschaltet. Welche Fähigkeit auf X/□, Y/△ und B/○ liegt, wählt man im Skilltree.

| Klasse      | Start         | Im Skilltree freischalten |
|-------------|---------------|---------------------------|
| 🛡️ Ritter    | Wirbelschlag  | Schildsprung, Mutiger Ruf, Erdbebenstampfer, Schwertwurf, Donnerhieb, Heldenschild, Freundschaftsbanner |
| 🔮 Zauberin  | Feuerball     | Frostring, Sternensprung, Kettenblitz, Eisspeer, Sternenregen, Zauberkugeln, Zauberturm |
| 🏹 Waldläufer | Fächerschuss | Pfeilregen, Flinke Füße, Netzpfeil, Durchschuss, Falkenfreund, Funkenfalle, Pfeilwirbel |
| 🌿 Druidin   | Dornenranken  | Heilblüte, Fuchsfreund, Niespulver-Wolke, Blätterwirbel, Pilzring, Sonnenstrahl, Bärenfreund |

## Erfahrung, Level und Skilltree

- Besiegte Gegner geben XP (lila Balken ganz unten). Jedes Level bringt 1 Skillpunkt,
  etwas mehr Leben/Mana und heilt komplett. Zum Start gibt es 1 Bonuspunkt.
- **Skilltree** (37 Knoten pro Klasse): Select/Share öffnet ihn, wenn Skillpunkte da sind
  (sonst das Inventar – mit LB/RB zwischen den Reitern wechseln; Tastatur: K).
  - Kleine Knoten: +Schaden, +Leben, +Mana, +Tempo usw.
  - Große Knoten: neue Fähigkeit oder Verbesserung (mit „+“), z. B. „Feuerball +40 % Schaden“.
  - Lernbar ist ein Knoten, wenn er mit einem gelernten verbunden ist (pulsierender Rand).
- **Gebietsstufen:** Funkelwald Gegnerlevel 1–6 (Boss 8, man endet bei Level 7–8), Glutsand-Weiten 8–14
  (Boss 16, Ende 14–15), spätere Gebiete bis 30. Gegner 3–5 Level unter der Figur geben nur 25 % XP,
  noch schwächere 5 %. Beute hat das Level des Gegners. Waffen und Rüstung brauchen mindestens
  Gegenstandslevel − 1. Die Weltkarte zeigt das empfohlene Level jedes Gebiets.

## Dorf Sonnental, Speichern & Reisen

- **Neues Spiel** beginnt im Dorf. Beim nächsten Start erscheint ein Titelbildschirm mit
  „Weiterspielen“ (zeigt Name, Klasse und Level) und „Neues Spiel“.
- **Häuser betreten:** An jeder Haustür erscheint „A/F: Betreten“. Die Tür geht auf, es wird kurz
  dunkel, und du stehst im Haus (nähere Kamera, warmes Kerzen- und Kaminlicht). Hinaus geht es
  durch die Tür unten oder mit „Hinausgehen“ – du stehst dann wieder vor genau dieser Tür.
- **Oma Linde 👵** (gelbes ❗) wohnt im Haus mit dem Uhrturm. Sie erklärt in 7 Seiten alles – mit den
  Tastensymbolen deines Controllers – und gibt dir die Aufgabe: *Besiege Königin Kribbelbein*.
- **Schmied Bruno ⚒️** (in der Schmiede): kauft (Preis = Wert × 3,5) und verkauft Ausrüstung. Neue Ware nach
  jedem Ausflug in den Wald. Verkauftes kann man zurückkaufen, bis die Ware wechselt.
  Draußen am Amboss übt Geselle Kurt.
- **Kräuterhexe Mathilda 🧪** (in der Hexenhütte, mit Katze): Lebens- und Manatränke (je 15 Gold) und der
  **Vergessenstrank** – gibt alle Skillpunkte zurück (10 Gold pro verteiltem Punkt).
- **Taverne „Zum Fröhlichen Pilz“ 🍄**: Wirtin Greta füllt mit einem Pilzkakao dein Leben auf,
  die Gäste verraten Tipps für den Funkelwald.
- **Lagertruhe 📦** (im Lagerhaus): 40 Felder; A/✕ verschiebt einen Gegenstand sofort zwischen Truhe und Rucksack.
- **Geheimtipp:** In einem der Wohnhäuser steht eine versteckte Schatztruhe (einmal pro Spielstand).
- **Portal** nördlich des Platzes führt in den Funkelwald, im Wald steht gleich daneben das Portal zurück.
- **Eigenes Portal** (Steuerkreuz ▼ / T, oder im Pausenmenü): öffnet überall im Wald ein Portal ins Dorf.
  Im Dorf erscheint dann ein zweites Portal „Dein Portal“, das dich genau dorthin zurückbringt.
- **Speichern**: automatisch bei jeder Ankunft im Dorf, von Hand im Pausenmenü (Start/Esc).
  Gespeichert wird im Browser (localStorage): Figur, Level, Skilltree, Rucksack, Ausrüstung, Gold,
  Tränke, Lagertruhe, Schmied-Ware und Aufgaben.
- **Ohnmacht**: Du wachst im Dorf auf und verlierst 10 % deines Golds – nie Gegenstände.
- Verkaufen im Rucksack geht nur im Dorf (beim Schmied oder direkt im Inventar).

## Der Funkelwald (Phase 7)

Ein langer, gewundener Waldweg nach Norden (am Bildschirm nach oben) mit 4 Zonen –
je weiter man kommt, desto stärker die Gegner. Oben in der Mitte zeigt eine Leiste 🧭, wie weit es noch ist.

| Zone | Gegnerstufe | Wer wohnt dort? | Stimmung |
|------|-------------|-----------------|----------|
| 🌼 Sonnenlichtung | 1–2 | Grummelpilze, Panzerschnecken | hell, grün |
| 🍄 Pilzhain | 3–4 | + Pusteblumen | Leuchtpilze, bläulich |
| 🌹 Dornendickicht | 5–6 | + Schattenwölfe | Dornenranken mit Rosen, lila |
| 🕸️ Spinnenweg | 7–8 | Spinnchen & Co. | Spinnweben, dämmrig |
| 🕷️ Kribbelbeins Reich | 9+ | Endboss Königin Kribbelbein, hinter einem Spinnennetz-Tor | Steinkreis, Riesennetze |

**Gegnerarten** – jeder Angriff wird vorher deutlich angekündigt:

| Gegner | Verhalten | Ankündigung |
|--------|-----------|-------------|
| 🍄 Grummelpilz | watschelt hin und schubst mit Wurzelarmen (schwach: Feuer) | oranger Warnring vor ihm |
| 🐌 Panzerschnecke | langsam, zieht sich nach dem Biss ins Haus zurück – dann kaum Schaden, aber Blitze treffen voll | Warnring, Augenstiele ducken sich |
| 🌼 Dornpuste (Pusteblume) | hält Abstand, schießt langsame Samenkugeln (schwach: Feuer) | bläht den Kopf auf – ausweichen! |
| 🐺 Schattenwolf | lauert als Schattenpfütze, heult, umkreist dich im Rudel und springt abwechselnd an; Rudelführer „Graumähne“ stärkt die anderen (schwach: Feuer) | roter Zielkreis am Boden |
| 🕷️ Spinnchen | springt auf dich (schwach: Feuer) | roter Zielkreis am Boden – raus da! |

**Gegnerstufen:** normal · **stark** (blauer Rand, blauer Lebensbalken, ×2,2 Leben) ·
**Elite** (gelber Rand + Krone 👑, ×4,5 Leben, immer 2–3 gute Gegenstände). Am Ende jeder Zone wartet
eine Wächter-Gruppe mit Elite-Gegner.

**Wegsteine 🗿** am Anfang jeder Zone: Vorbeilaufen aktiviert sie (wird gespeichert). Danach kann man
vom Dorf-Portal oder von jedem Wegstein direkt dorthin reisen.
Beim Betreten wird der Wald neu aufgebaut (Gegner und Truhen sind wieder da).

## Endboss: Königin Kribbelbein (Phase 8)

Am Ende des Funkelwalds: mit RT/F am Spinnennetz-Tor bestätigen, dann in die Arena laufen.
Das Tor schließt sich, die Königin seilt sich von oben ab. Oben erscheint ihre Lebensleiste.
**Jeder Angriff wird vorher am Boden angezeigt** (rote/weiße Flächen) – raus da oder Ausweichrolle!

| Angriff | Ankündigung | ab Phase |
|---------|-------------|----------|
| Beinhieb | roter Fächer vor ihr, sie hebt die Vorderbeine | 1 |
| Sprung | roter Zielkreis unter dir, sie duckt sich | 1 (Phase 3: + Netzkugeln ringsum) |
| Netzschuss | weiße Streifen; 3 / 5 / 7 Netzkugeln – Treffer macht kurz „klebrig“ (langsam) | 1 |
| Spinnchen rufen | sie bäumt sich auf, Spinnchen erscheinen am Rand | 2 |
| Netzregen | mehrere rote Kreise füllen sich, einer immer unter dir | 3 |

- **Phasen** bei 66 % und 33 % Leben: Sie brüllt (kurz unverwundbar), wird schneller und grimmiger.
- Sie lässt sich nicht betäuben oder festhalten.
- **Sieg:** Konfetti, Siegesfanfare, garantierte Beute (1 legendär für deine Klasse, 2 selten, 1 magisch,
  viel Gold, Tränke) und ein Heimreise-Portal. Bei Oma Linde gibt es dann 300 Gold und einen
  legendären Helm, und im Dorf gibt es ab jetzt Feuerwerk. Revanche ist jederzeit möglich (wieder mit Beute).
- Ohnmacht im Kampf: wie immer im Dorf aufwachen; der Kampf beginnt beim nächsten Mal von vorn.

## Musik, Optionen & Blender-Modelle (Phase 9)

- **Musik:** Jedes Gebiet hat eigene Musik (Titel, Dorf, Wald, Bosskampf, Siegesmelodie). Sie wird
  live im Browser erzeugt, Musikdateien braucht es keine. Im Wald setzen Trommeln ein, sobald Monster
  in der Nähe kämpfen. Im Dorf und im Wald zwitschern Vögel, und in Menüs wird die Musik leiser.
  Tempo, Akkorde und Melodien stehen in `src/data/music.js`; ein anderer `seed` ergibt eine neue Melodie.
- **Neue Geräusche:** für Schwerthieb, Zauber, Bogen, Stärkung, Rolle, Trank, Portal und Menü-Ticken.
- **⚙️ Optionen** (Pausenmenü): Musik- und Geräusche-Lautstärke, Vibration an/aus und Schwierigkeit.
  Die Einstellungen gelten für alle Spielstände und werden sofort gespeichert.

  | Schwierigkeit | Monster-Schaden | Monster-Leben | Tränke | Gold-Verlust bei Ohnmacht | Beute |
  |---|---|---|---|---|---|
  | 🌼 Gemütlich | 60 % | 80 % | +50 % Heilung | keiner | normal |
  | ⚔️ Abenteuer | 100 % | 100 % | normal | 10 % | normal |
  | 🔥 Mutig | 135 % | 130 % | normal | 15 % | +30 % |

  Für sehr junge Kinder empfehlen wir **Gemütlich**. Neues Monster-Leben gilt ab dem nächsten Betreten des Walds.
- **Blender-Modelle:** Einfach `.glb`-Dateien nach `assets/models/` legen, zum Beispiel `ritter.glb`
  oder `grummelpilz.glb`. Sie ersetzen automatisch die Platzhalter. Größe, Animationen, Farben
  aus der Charaktererstellung und sichtbare Ausrüstung funktionieren mit. Die Anleitung steht in
  **[assets/models/README.md](assets/models/README.md)**.
- **Balancing:** Ein Test-Bot hat den Wald mit mehreren Klassen durchgespielt. Danach steigt die
  XP-Kurve etwas steiler (man kommt mit Level ≈ 10 statt 13 beim Boss an), und Monster werden pro
  Level etwas kräftiger.

## Grafik & Blender-Baukasten

Stil und Farben stehen in **`ART_STYLE.md`** (Palette: `src/data/palette.js`, später Nachmittag,
weiche Toon-Schatten, dunkle Konturen, keine reinen Grau- oder Schwarztöne).

- **Grafikstufen** (Pausenmenü → ⚙️ Optionen): 🐢 Niedrig, 🙂 Mittel, ✨ Hoch. Auf „Hoch“ kommen
  Bloom, Kontaktschatten (AO), Kantenglättung und Punktlichter (Esse, Zauber) dazu. Läuft das Spiel
  zu langsam, schaltet es automatisch eine Stufe herunter.
- **Debug-Anzeige:** `?debug` an die Adresse hängen → FPS, Draw-Calls und Dreiecke unten rechts.
- **Gelände:** Hügel um das Dorf, Bach mit Holzbrücke, Gras, das im Wind schwingt, Blumen, Felder.
- **Dorfleben:** Bewohner laufen ihre Wege, winken und arbeiten; Hühner, Katze, Vögel (fliegen auf,
  wenn man kommt), Schmetterlinge, Rauch aus den Kaminen, Wimpel und Wäsche im Wind.
- **Effekte:** Gegner leuchten bei Treffern auf und federn nach (Squash & Stretch); Zauber leuchten
  und werfen Licht; Beute zeigt einen Lichtstrahl in Seltenheitsfarbe; beim Laufen staubt es.

Alle Modelle entstehen per Skript in Blender (Python, `bpy`) und landen als `.glb` in `assets/models/`:

| Skript | Erzeugt |
|--------|---------|
| `blender/kit.py` | Baukasten: Palette-Materialien, Wände, Dächer, Fenster, Türen, Laternen … |
| `blender/build_village.py` | Häuser (Schmiede, Hexenhütte, Taverne, Oma Lindes Haus, Lagerhaus, 2 Wohnhäuser), Brunnen |
| `blender/build_props.py` | Marktstände, Laternen, Bänke, Zäune, Bäume, Büsche (`props.glb`) |
| `blender/build_interiors.py` | 7 Innenräume (`interior_*.glb`, werden erst beim Betreten geladen) |
| `blender/build_human.py` | Grundkörper aus MPFB2 (MakeHuman) mit Mixamo-Skelett, Gesicht, Frisuren, 20+ Animationen (Testfigur `blender/mensch_basis.glb`) |
| `blender/build_heroes.py` | Held und Heldin (`held_m.glb`, `held_w.glb`): Körper in Zonen, 5 Frisuren, Startausrüstung aller 4 Klassen, Waffen |
| `blender/build_armor.py` | Rüstungen in 4 Stufen je Klasse (Kopf, Körper) und Handschuhe/Stiefel (Metall/Leder) – Aussehen folgt der Seltenheit |
| `blender/build_weapons.py` | Schwert, Schild, Bogen, Stab in 4 Stufen; Legendäres leuchtet (Runen, Gold, Funken im Spiel) |
| `blender/build_villagers.py` | Dorfbewohner (`npc_<körper>.glb`): 8 Körperformen (Mann, kräftig, Frau, rundlich, Opa, Oma, Junge, Mädchen), Berufskleidung, Bärte, Werkzeuge – beschrieben in `src/data/npcs.json` |

Aufruf (Blender 4.x/5.x oder das Python-Modul `bpy`), optional mit Vorschaubild:

```
blender -b -P blender/build_village.py -- vorschau.png
```

Für die Menschen-Figuren wird zusätzlich [MPFB2](https://github.com/makehumancommunity/mpfb2) gebraucht
(nur der Quellcode, kein Blender-Add-on nötig):

```
git clone --depth 1 https://github.com/makehumancommunity/mpfb2
MPFB_SRC=$PWD/mpfb2/src python blender/build_heroes.py m --render vorschau/
MPFB_SRC=$PWD/mpfb2/src python blender/build_heroes.py w --render vorschau/
MPFB_SRC=$PWD/mpfb2/src python blender/build_villagers.py --render vorschau/
```

Markierungen in den Modellen (Empties): `col_…` Kollision, `door_spot` Türpunkt, `fx_smoke/light/fire/steam/sparks`
Effekte, `spot_<name>` Platz für Bewohner im Innenraum, `door_exit` Ausgang. Unbewegliche Teile werden im
Spiel zu einem Mesh zusammengefasst (wenige Draw-Calls), Innenräume werden erst beim Betreten geladen.

## Steuerung

| Aktion        | Xbox     | PlayStation | Tastatur/Maus      |
|---------------|----------|-------------|--------------------|
| Laufen        | Linker Stick | Linker Stick | WASD           |
| Angriff (halten = Dauerangriff) | A | ✕ | Leertaste / Linksklick |
| Fähigkeiten 1–3 | X, Y, B | □, △, ○   | 1, 2, 3            |
| Ausweichrolle (kurz unverwundbar) | RB | R1 | Shift          |
| Lebenstrank   | LB       | L1          | Q                  |
| Manatrank     | LT       | L2          | E                  |
| Aufheben / Truhe öffnen / Sprechen / Reisen | RT | R2 | F            |
| Portal ins Dorf | Steuerkreuz ▼ | Steuerkreuz ▼ | T              |
| Pausenmenü    | Start (☰) | Options    | Esc / P            |
| Inventar & Skilltree | Select (⧉) | Share | I / Tab, K = Skilltree |
| Menü-Reiter wechseln | LB / RB | L1 / R1 | Q / E            |
| Menü: wählen / bestätigen / zurück | Steuerkreuz, A, B | Steuerkreuz, ✕, ○ | Pfeile, Enter, Esc |
| Auftragsbuch  | (Pausenmenü) | (Pausenmenü) | J              |

**Eingabeart:** Beim ersten Start fragt das Spiel, ob du mit Controller, Maus & Tastatur oder Touch spielen willst (Vorschlag passend zum Gerät). Ändern kannst du das im Titelmenü und unter Pause → Optionen → „Steuerung mit“. Das Spiel merkt von selbst, welches Gerät du gerade benutzt, und zeigt die passenden Tastenhinweise. Belegungen: `src/data/input.js`, Code: `src/core/input/`.

**Beute:** Gold und Tränke werden beim Darüberlaufen eingesammelt, Gegenstände mit RT/F.
Im Inventar zeigt ▲ (grün) an, dass ein Teil besser ist als das angelegte, ▼ (rot) schlechter.
Mit A/✕ öffnet sich das Aktionsmenü: Ausrüsten, Verkaufen, Wegwerfen.

**Zielen geht automatisch:** Die Figur dreht sich immer zum nächsten Gegner in der Nähe.
Der rechte Stick hat bewusst keine Funktion.

## Ordnerstruktur

```
assets/models/   .glb-Modelle aus Blender (optional, sonst Platzhalter) – Anleitung: assets/models/README.md
src/core/        Spielschleife, Eingabe, Kamera
src/systems/     … außerdem Musik (Music), Optionen (Settings), Blender-Lader (Models)
src/entities/    Spielfigur (+ Modell), Gegner, Endboss, Tierfreund, Truhe, Portal
src/systems/     Welt, Gegner, Fähigkeiten, Geschosse, Fähigkeits-Objekte, Effekte, Sound, Gegenstände, Inventar, Beute,
                 Dorf-Aufbau (VillageBuilder), Wald-Aufbau (ForestBuilder), Speichern (SaveGame),
                 Gelände & Bach (Terrain), Gras & Blumen (Vegetation), Bäume (Trees), Himmel (Sky),
                 Dorfleben (VillageLife), Innenräume (Interior), Nachbearbeitung (PostFX)
blender/         Python-Skripte, die alle .glb-Modelle in Blender bauen
src/ui/          HUD, Charaktererstellung, Inventar, Skilltree, Schmied/Lagertruhe (ShopScreen),
                 Dialoge/Pause/Titel (MenuScreen), Menü-Navigation (FocusNav), Stylesheet
src/data/        Alle anpassbaren Spielwerte
```

## Werte anpassen

| Was                                        | Wo                                   |
|--------------------------------------------|--------------------------------------|
| Klassenwerte: Leben, Mana, Tempo, Reichweite der Auto-Zielerkennung | `src/data/classes.js` → `stats` |
| Standardangriff & Fähigkeiten (Schaden, Manakosten, Abklingzeit) | `src/data/classes.js` → `basic`, `skills` |
| Verbesserungen aus dem Skilltree           | `src/data/classes.js` → `upgrades`   |
| XP-Kurve, Skillpunkte, Werte pro Level     | `src/data/progression.js` → `LEVELS` |
| Skilltree-Knoten (Werte, Lage der Fähigkeiten) | `src/data/progression.js` → `ARMS`, `BIG_LAYOUT` |
| XP pro Gegner                              | `src/data/enemies.js` → `xp`         |
| Farbauswahl, Zufallsnamen                  | `src/data/classes.js` → `PALETTES`, `RANDOM_NAMES` |
| Ausweichrolle, Krit-Schaden                | `src/data/config.js` → `PLAYER`      |
| Seltenheiten (Farben, Häufigkeit, Anzahl Bonuswerte) | `src/data/items.js` → `RARITIES` |
| Waffenschaden & Rüstung pro Stufe          | `src/data/items.js` → `WEAPON`, `BASES`, `ARMOR_GROWTH` |
| Bonuswerte (Affixe) & legendäre Effekte    | `src/data/items.js` → `AFFIXES`, `LEGENDARY_EFFECTS` |
| Verkaufspreise                             | `src/data/items.js` → `PRICES`       |
| Beute-Chancen der Gegner (Gold, Tränke, Gegenstände) | `src/data/items.js` → `ENEMY_DROPS` |
| Truhen (Inhalt; Anzahl pro Zone in `forest.js`) | `src/data/items.js` → `CHEST_TYPES` |
| Rucksackgröße, max. Tränke                 | `src/data/items.js` → `INVENTORY`    |
| Tränke (Heilmenge, Startanzahl)            | `src/data/config.js` → `POTIONS`, `PLAYER.potions` |
| Gegnerwerte (Leben, Tempo, Schaden, XP, Verhalten) | `src/data/enemies.js` → `ENEMIES` |
| Stark/Elite: Leben, Schaden, Größe, XP     | `src/data/enemies.js` → `TIERS`      |
| Stärke, XP und Beute pro Level, XP-Abzug, Mindeststufe, Händler-Level | `src/data/scaling.js` |
| Gegnerlevel, Boss-Level, Ziel-Level je Gebiet | `src/data/areas.js` → `GEBIETE[].stufe` |
| Zonen: Gegnerlevel, Gegner-Mischung, Gruppen, Elite-Chance, Truhen, Licht | `src/data/forest.js` → `FOREST.zones` |
| Länge/Breite des Walds, Boss-Arena, Deko-Dichte | `src/data/forest.js` → `FOREST` |
| Verlauf des Waldwegs                       | `src/data/forest.js` → `forestPathX` |
| Beute von starken/Elite-Gegnern            | `src/data/items.js` → `ENEMY_DROPS.tiers` |
| Endboss: Leben, Schaden, Phasen, Angriffe, Beute, Belohnung | `src/data/boss.js` → `BOSS` |
| Kamerawinkel/-abstand                      | `src/data/config.js` → `CAMERA`      |
| Bäume, Gras, Blumen, Licht je Gebiet       | `src/data/areas.js` → `AREAS`        |
| Wo im Dorf Häuser, Bewohner, Truhe stehen  | `src/data/areas.js` → `VILLAGE`      |
| Deko, Laufwege der Bewohner, Tiere im Dorf | `src/data/villageLife.js`            |
| Bewohner in den Häusern, Tavernen-Tipps, Innenlicht | `src/data/interiors.js`     |
| Farbpalette                                | `src/data/palette.js`                |
| Grafikstufen                               | `src/data/settings.js` → `GRAPHICS`  |
| Goldverlust bei Ohnmacht, Schwierigkeitsstufen | `src/data/settings.js` → `DIFFICULTY` |
| Standard-Lautstärken, Vibration, Start-Schwierigkeit | `src/data/settings.js` → `DEFAULT_SETTINGS` |
| Musikstücke (Tempo, Tonart, Akkorde, Melodie, Trommeln), Vögel | `src/data/music.js` → `MUSIC` |
| Blender-Modelle: Dateinamen, Größe, Animationsnamen | `src/data/models.js` → `MODELS` |
| Kaufpreise, Trankpreise, Ware, Truhengröße | `src/data/items.js` → `SHOP`         |
| Preis des Vergessenstranks                 | `src/data/progression.js` → `RESPEC_GOLD_PER_POINT` |
| Ohnmachtsdauer                             | `src/data/config.js` → `FAINT`       |
| Tastenbelegung                             | `src/core/Input.js` (`PAD_BUTTONS`, `KEYS`) |

## Fortschritt

- [x] Phase 1: Grundgerüst – Szene, Kamera, Figur per Controller & Tastatur
- [x] Phase 2: Kampf, 1 Gegnertyp (Grummelpilz), Leben/Mana, HUD
- [x] Phase 3: Charaktererstellung (4 Klassen, je 3 Fähigkeiten)
- [x] Phase 4: Loot (4 Seltenheiten), Ausrüstung, Inventar, Gold, Truhen
- [x] Phase 5: XP, Level-Up, Skilltree (+ 5 neue Fähigkeiten pro Klasse, Sound-Effekte)
- [x] Phase 6: Dorf, Shops, Speichern
- [x] Phase 7: Level „Funkelwald" (4 Zonen, 5 Gegnerarten, 3 Gegnerstufen, Wegsteine)
- [x] Phase 8: Endboss Königin Kribbelbein (3 Phasen, 5 angekündigte Angriffe, Sieg & Belohnung)
- [x] Phase 9: Blender-Modell-Lader, Musik, mehr Geräusche, Optionen & Schwierigkeit, Balancing
- [x] Grafik-Überarbeitung: Art Direction, Toon-Licht & Post-Processing, Gelände mit Bach, Blender-Häuser,
      lebendiges Dorf, begehbare Häuser, animierte Bewohner, Treffer-/Zauber-/Staubeffekte
