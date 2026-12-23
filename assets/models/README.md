# 🧩 Blender-Modelle für „Abenteuer in Kaladronien“

Leg hier `.glb`-Dateien ab. Beim nächsten Neuladen ersetzt das Spiel damit automatisch die
Platzhalter-Figuren. Fehlt eine Datei, bleibt einfach der Platzhalter. Kaputt gehen kann also nichts.

## Dateinamen

| Datei | ersetzt |
|---|---|
| `ritter.glb`, `zauberin.glb`, `waldlaeufer.glb`, `druidin.glb` | Spielfigur je Klasse |
| `held_m.glb`, `held_w.glb` | Spielfigur (Körper, Frisuren, Rüstungen, Waffen; `blender/build_heroes.py`) |
| `npc_<körper>.glb` | Dorfbewohner je Körperform (`blender/build_villagers.py`, Aussehen in `src/data/npcs.json`) |
| `grummelpilz.glb`, `schnecke.glb`, `pusteblume.glb`, `spinnchen.glb` (blender/build_enemies.py), `schattenwolf.glb` (blender/build_shadowwolf.py) | Gegner – benannte Teile + Stufen-Teile `tier2_*`/`elite_*`, bewegt von src/entities/EnemyRig.js |
| `koenigin_kribbelbein.glb` | Endboss |
| `truhe.glb` (oder einzeln: `truhe_holz.glb`, `truhe_silber.glb`, `truhe_gold.glb`) | Truhen |

Namen, Größe, Drehung und Animationsnamen kannst du in **`src/data/models.js`** ändern.

## Export aus Blender

1. Wähle **Datei → Exportieren → glTF 2.0** und als Format **„glTF Binary (.glb)“**.
2. Haken bei **„+Y oben“** (Standard). Die Figur schaut in Blender nach **−Y**, also „nach vorne“.
3. Den Ursprung legst du am besten **unten zwischen die Füße**.
4. **Größe ist egal.** Das Spiel skaliert jedes Modell automatisch auf die Höhe aus `models.js`
   (z. B. Ritter 1,9; Grummelpilz 1,3; Königin 4,6).
5. Animationen exportierst du über **Animation → „Aktionen“ / NLA-Spuren**. Jede Aktion wird
   eine Animation.

## Animationsnamen (Blender-Aktionen)

| Zustand | Aktionsname |
|---|---|
| steht | `idle` |
| läuft | `walk` (oder `run`) |
| Nahkampf | `attack` |
| Zauber / Bogen | `cast` |
| Ausweichrolle | `dodge` (oder `roll`) |
| ohnmächtig | `faint` |
| Gegner holt aus | `windup` |
| Gegner betäubt | `dizzy` |
| Boss brüllt / springt | `roar` / `jump` |

Fehlt eine Animation, bewegt das Spiel das Modell selbst: Es lässt es hüpfen, stauchen oder
purzeln. Man kann also auch ganz ohne Animationen anfangen.

## Sonder-Namen für Spielfiguren und Bewohner

- **Materialien `skin`, `hair`, `cloth`** bekommen die Farben aus der Charaktererstellung.
  Hautfarbe, Haarfarbe und Kleidung bleiben also wählbar.
- **Objekte `gear_helm`, `gear_body`, `gear_gloves`, `gear_boots`** sind nur sichtbar, wenn
  dieser Platz ausgerüstet ist. Sie bekommen die Farbe des Gegenstands; Legendäres leuchtet orange.
- **Objekt `hand_R`** (z. B. ein Empty oder ein Knochen in der rechten Hand): Hier hängt das
  Spiel die Waffe an, sodass die Waffenfarbe zur Ausrüstung passt.
- **Objekt `weapon`**: Das Modell bringt eine eigene Waffe mit, und die Spiel-Waffe wird ausgeblendet.

## Truhen

Ein Objekt namens **`lid`** (der Deckel) klappt beim Öffnen auf. Es dreht sich um die eigene
X-Achse; den Ursprung des Deckels legst du deshalb an das Scharnier hinten.

## Tipps

- Low-Poly mit flachen Farben passt am besten zum Stil. Texturen gehen aber auch.
- Materialien werden standardmäßig in matte Spiel-Materialien umgewandelt: Farbe und Textur
  bleiben, Glanz fällt weg. Ausschalten kannst du das in `models.js` mit `MODEL_SETTINGS.matte = false`.
- Starke und Elite-Gegner bekommen ihren blauen bzw. gelben Rand automatisch, auch bei Blender-Modellen.
- Ob alles geladen wurde, siehst du in der Browser-Konsole (F12):
  `🧩 3 Blender-Modell(e) geladen: …`
