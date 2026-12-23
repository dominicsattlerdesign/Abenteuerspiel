# 🎨 Art Style: Abenteuer in Kaladronien

Diese Regeln gelten für alles, was man im Spiel sieht: für Code-Modelle genauso wie für Blender-Assets.
Ein neues Asset ist fertig, wenn es neben den anderen aussieht, als käme es aus derselben Spielzeugkiste.

## Stil in einem Satz
**Gemütliches Bilderbuch-Spielzeug:** stilisierter Low-Poly-Cartoon mit weichen Formen, leicht
übertriebenen Proportionen, dicken Dächern und schiefen, gemütlichen Häusern. Vorbilder sind Torchlight,
die Dörfer aus Kingdom Hearts und A Short Hike.

## Formen
- **Übertreiben:** Dächer 30–50 % dicker als echt, mit Überstand. Türen etwas zu groß,
  Fenster rund oder mit Rundbogen. Köpfe groß, Hände groß, Beine kurz.
- **Schief ist gemütlich:** Häuser leicht verzogen (1–4°), Schornsteine krumm, Zaunpfähle wackelig.
  Nie perfekt symmetrisch.
- **Weiche Kanten:** In Blender bekommt jede Kante einen Bevel (0,02–0,06 m, 1–2 Segmente), damit
  das Licht an den Kanten schön abläuft.
- **Low-Poly:** Flächen sind sichtbar facettiert. Requisiten haben höchstens etwa 800 Dreiecke,
  Häuser etwa 4000.
- **Silhouette zuerst:** Jedes Objekt muss von schräg oben (Spielkamera) als Schattenriss erkennbar sein.

## Farben
- Es gibt nur die Farben aus **`src/data/palette.js`** (rund 30 benannte Farben).
- **Welt: gedämpft, erdig und warm** – wie ein altes Bilderbuch. Gras in Oliv- und Moosgrün, Erde und Wege in Brauntönen,
  Dächer in Ziegel- und Schieferfarben, Holz verwittert, Himmel blass und warm, Wasser grünlich-blau.
  Figuren, Dorfbewohner und Gegner tragen natürliche, leicht entsättigte Töne – freundlich, aber ohne Knallfarben.
  Der Endboss ist pflaumenfarben mit altgoldenen Punkten.
- **Klar bleiben, was man lesen muss:** Lebens- und Manaleiste (tiefes Rot/Blau), Seltenheitsfarben, Questsymbole,
  Gegnerstufen-Ringe und die Warnflächen des Bosses am Boden. Magie und Loot leuchten weiterhin, nur weicher.
- Kein reines Grau (`#808080`), kein reines Schwarz und kein reines Weiß.
  Statt Grau nimmt man warmes Graubraun (`stoneDark`), statt Schwarz Tinte-Lila (`ink`), statt Weiß Creme (`cream`).
- Pro Objekt höchstens 3–4 Palettenfarben. Eine davon darf ein kräftiger Akzent sein (Dach, Tür, Stoff).
- Dachfarben verteilen sich über das Dorf, nie zwei gleiche Dächer nebeneinander.

## Gegenstände: Waffen und Rüstungen
Waffen und Rüstungen sind **mittelalterlich, gedämpft und erdig** – freundlich, aber nicht bunt.
Die Welt darf leuchten, die Ausrüstung wirkt wie aus echtem Leder, Holz, Stoff und Metall.

- Farben nur aus **`ITEM_PALETTE`** in `src/data/palette.js`:

  | Gruppe | Farben |
  |---|---|
  | Leder | Sattelbraun `leatherSaddle`, Nussbraun `leatherNut`, Kastanienbraun `leatherChestnut` |
  | Holz | Eiche `woodOak`, Walnuss `woodWalnut`, verwittertes Graubraun `woodWeathered` |
  | Stoff | Leinen `linen`, Wollgrau `wool`, Moosgrün `moss`, Weinrot `wine`, Taubenblau `dove` |
  | Metall | Eisen `iron`, Stahl `steel`, Bronze `bronze`, Messing `brass`, altes Gold `oldGold` |
  | Akzente (sparsam) | Edelstein `gemBlue`, Bernstein `amber`, Runenglühen `runeGlow` |

- **Keine Signal- oder Neonfarben:** kein reines Orange, kein Knallgelb, kein reines Rot.
  Faustregel: etwa 30–40 % weniger Sättigung als die Welt-Palette.
- **Akzente nur klein:** Wappen, Edelsteine, Runen. Auch sie leicht entsättigt.
- **Echte Bauteile statt glatter Flächen:** Nähte, Steppungen, Nieten, Schnallen, Gürtel, Säume, Falten,
  Kettenstruktur. Metall bekommt Bevel-Kanten, damit es Glanzkanten zeigt.
- **Jeder Typ sieht anders aus, jede Stufe hat ein eigenes Modell** – nie nur eine andere Farbe.
- Nur legendäre Teile glimmen, und zwar warm und dezent (`runeGlow`).

### Seltenheit (gedämpft, aber klar erkennbar)
| Stufe | Farbe | auf dunklem Grund | auf Pergament |
|---|---|---|---|
| Gewöhnlich | Eisengrau | `#bdb8ae` | `#5a554e` |
| Magisch | gedämpftes Blau | `#86a9d4` | `#365a86` |
| Selten | Messing-Gold | `#d9b766` | `#7d5f17` |
| Legendär | Kupfer-Orange, sanftes Glimmen | `#e0925a` | `#9a4818` |

## Oberfläche (Menüs, Inventar, Tooltips, Questlog, Karte)
- **Grund:** dunkles Leder (`#3a2a1f`). **Rahmen:** Holz (`#6b4a2e`) mit feiner Messingkante und Nieten in den Ecken.
- **Text-Karten** (Tooltip, Questlog, Dialoge, Karte): Pergament (`#e8dbbd`) mit dunkelbrauner Tinte (`#3b2a1e`).
- **Plätze für Gegenstände:** geschmiedetes Eisen um dunkles Leder, Rahmenfarbe = Seltenheit.
- **Vergleichspfeile:** gedämpftes Grün (besser) und Ziegelrot (schlechter).
- Schrift bleibt groß und rund. Nur Pergament-Karten nutzen eine Buchschrift (Georgia).

## Farbkorrektur im ganzen Spiel
Die Nachbearbeitung nimmt etwa 20 % Sättigung heraus und wärmt das Bild an
(`GradeShader` in `src/systems/PostFX.js`: `saturation 0.8`, `warmth 0.06`).
Der Bloom ist weich (`strength 0.4`): Leuchtendes bleibt sichtbar, strahlt aber nicht über.
Die Oberfläche (HUD, Menüs) nutzt dieselben Stoffe: Holz, Leder, Pergament, dunkles Metall und Messing.

## Licht
- **Späte Nachmittagssonne:** warmes Gelb-Orange (`sunlight`), tief von links vorne (so sind die Fronten, die man sieht, beleuchtet).
  Dadurch entstehen lange, weiche Schatten.
- **Himmelslicht:** bläulich (`skyFill`) als Fill-Light über ein HemisphereLight. Schattenseiten
  sind dadurch kühl-bläulich, nie grau.
- **Leuchten darf nur, was eine Lichtquelle ist:** Fenster, Laternen, Glut, Magie, Loot.
  Nur diese Dinge bekommen eine Leuchtfarbe (Emissive) und damit Bloom.
- **Innenräume:** warmes, flackerndes Licht von Kamin und Kerzen, insgesamt dunkler als draußen.

## Umgebungsstimmung (Referenz: `referenzen/umgebung_referenz.webp`)
Das Referenzbild zeigt einen alten, nebligen Bergwald. Was die Stimmung ausmacht, in eigenen Worten:

- **Licht von hinten durch Dunst:** Die Sonne steht hinter den Bäumen, verdeckt vom Nebel. Daraus wird ein großer,
  heller, warm-weißer Schein in der Bildmitte und Tiefe, kein harter Sonnenfleck. Wo Licht durch Lücken fällt,
  sieht man weiche Strahlen im Dunst.
- **Warm gegen kalt:** Lichter sind warm-weiß bis zart gelb, Schatten und Nebel kühl grün-blau. Es gibt keine
  schwarzen Schatten: selbst die dunkelsten Stellen sind moosgrün.
- **Kantenlicht:** Äste, Moos und Blätter, die gegen den hellen Dunst stehen, bekommen helle Ränder. Die Formen
  lesen sich als Silhouetten.
- **Tiefe durch Luft:** Je weiter weg, desto heller, blasser und blauer (Luftperspektive). Der Vordergrund ist dunkel
  und kräftig, der Mittelgrund (die Spielfläche) klar, der Hintergrund löst sich im Dunst auf.
- **Gedämpfte, grüne Farbwelt:** Moos- und Salbeigrün, Oliv und Grau-Grün; kaum reine, gesättigte Farben.
  Erdtöne nur am Boden (Laub, Wurzeln).
- **Dichte und Ebenen:** viele Schichten hintereinander: dunkle Zweige ganz vorn, Büsche und Farne, verdrehte
  Stämme, Kronen im Dunst. Nichts ist leer, aber die Mitte bleibt offen und hell (dorthin wandert der Blick).
- **Ruhe und Bewegung:** Der Nebel treibt langsam, Staub und Pollen schweben im Licht, Lichtflecken auf dem Boden
  wandern mit dem Wind in den Blättern.

Umsetzung im Spiel (Funkelwald, Schritt 5 des großen Updates):
- **Lichtstimmungen als Daten** in `src/data/lighting.js` (Morgen, goldener Nachmittag, Abend, Dämmerung).
  Jede Waldzone hat eine Stimmung, die beim Laufen weich überblendet wird.
- **Gegenlicht:** Die Sonne steht im Funkelwald im Nordwesten (hinter dem Bild). Schatten fallen zur Kamera hin,
  die Oberseiten sind warm beleuchtet, die zur Kamera gewandten Seiten kühl.
- **Atmosphäre im Material** (`src/systems/Materials.js`, alle Toon-Materialien): Kantenlicht, wandernde Lichtflecken
  auf dem Boden (Light Cookies) und treibender Bodennebel.
- **Effekte** (`src/systems/Atmosphere.js`): Lichtstrahlen (God Rays), schwebender Staub und Pollen, dunkle
  überhängende Äste in der vordersten Ebene.
- Alles hängt an den Grafikstufen (`src/data/graphics.js`: rim, cookies, fog, godRays, foreground).

## Material & Rendering
- **Ein Material für alles:** `MeshToonMaterial` mit 4-stufiger Verlaufs-Map (`src/systems/Materials.js`).
  Es gibt keine glänzenden PBR-Materialien.
- **Konturen:** Figuren, Gegner, Truhen und Häuser bekommen eine dünne Kontur in `ink`
  (invertierte Hülle, etwa 3–4 cm).
- **Nachbearbeitung:** ACES-Tonemapping, Kontaktschatten (N8AO), Bloom nur für Leuchtendes,
  leichte Vignette, Kantenglättung.
- **Nebel** in Horizontfarbe gibt der Szene Tiefe.

## Blender-Regeln
- **Maßstab:** 1 Einheit = 1 Meter. Der Ursprung liegt unten in der Mitte, auf dem Boden.
- **Ausrichtung:** Die Vorderseite schaut nach −Y (in Blender), im Spiel ist das +Z.
- **Farbe:** Pro Farbe ein Material, benannt nach der Palettenfarbe (z. B. `roofRed`, `woodDark`).
  Das Spiel ersetzt die Farbe dann automatisch durch die Palettenfarbe. Alternativ eine kleine Farbatlas-Textur (256×256).
- **Leuchtteile** heißen `glow…` (z. B. `glowWindow`). Sie leuchten im Spiel und bekommen Bloom.
- **Bevel** an allen Kanten, die man sieht.
- **Vorschau:** Vor dem Export ein Vorschau-Rendering aus der Spielperspektive (schräg von oben)
  anschauen. Fragen dazu: Passt die Silhouette? Passen die Farben zur Palette? Fühlt es sich gemütlich an?
- **Export:** glTF Binary (`.glb`) nach `/assets/models/`.

## Blender-Baukasten (Gebäude)

Die Dorfgebäude entstehen per Skript – nicht von Hand – damit alle Häuser dieselben Regeln einhalten:

```
python blender/build_village.py vorschau.png     # (bpy-Modul) oder: blender -b -P blender/build_village.py -- vorschau.png
```

- `blender/kit.py` – Baukasten: Wände (Fachwerk, Stein, Bretter, Putz), Satteldach mit Ziegelreihen,
  Türen (Türblatt als eigenes Objekt „door“, Drehpunkt am Scharnier), Fenster mit Läden und Blumenkasten,
  Kamine, Laternen, Fässer, Kisten, Blumenbeete.
- `blender/build_village.py` – setzt daraus Schmiede, Hexenhütte, Taverne, Oma Lindes Haus (Uhrturm),
  Lagerhaus, zwei Wohnhäuser und den Brunnen zusammen, exportiert nach `assets/models/` und rendert
  eine Vorschau (Sonne von links vorne, Himmelslicht bläulich) zum Prüfen gegen diese Regeln.
- Markierungen im Modell (Empties), die das Spiel liest:
  `col_…` Kollisions-Rechteck · `door_spot` Stelle vor der Tür · `fx_smoke` Kaminrauch ·
  `fx_light` Laternenlicht · `fx_sparks`/`fx_forge` Funken und Glut · `fx_steam` Kesseldampf · `fx_water` Brunnen.
