# Ein neues Gebiet hinzufügen

Diese Anleitung zeigt Schritt für Schritt, wie ein neues Gebiet entsteht, auf der Weltkarte erscheint und bereisbar wird.
Beispiel: der **Frostgipfel** im Norden.

## Überblick: wo was steht

| Datei / Ordner | Inhalt |
|---|---|
| `src/data/areas.js` → `GEBIETE` | Liste aller Gebiete der Weltkarte: Name, Lage, Status, Freischalt-Bedingung, Level, Szene, Vorschaubild |
| `src/areas/<ordner>/index.js` | **Szenen-Modul** des Gebiets: Gelände, Licht, Wegsteine, Gegner, Truhen, Boss. Wird erst beim Betreten geladen. |
| `src/areas/_vorlage/index.js` | **Gebiets-Vorlage** zum Kopieren (spielbarer Platzhalter mit allem Nötigen) |
| `src/areas/funkelwald/index.js` | Szenen-Modul des Funkelwalds (fertiges Beispiel) |
| `assets/areas/<name>.jpg` | Vorschaubild für das Info-Feld der Weltkarte (16:9, z. B. 480 × 270) |
| `src/systems/AreaLoader.js` | lädt Szenen-Module bei Bedarf und meldet Gebiet und Wegsteine an |
| `src/ui/WorldMapScreen.js`, `src/ui/WorldMapArt.js` | Weltkarte (Bedienung) und ihre Zeichnung |

## Der Status eines Gebiets

In `GEBIETE` hat jedes Gebiet einen `status`:

| Status | Auf der Karte | Bereisbar? |
|---|---|---|
| `'offen'` | farbig, mit Name und Symbol | ja |
| `'gesperrt'` | unter Nebel, „???“ mit Schloss | sobald die `freischaltBedingung` erfüllt ist (dann bleibt es offen, das steht im Spielstand) |
| `'in Entwicklung'` | unter Nebel, „???“ mit Schloss | nie (das Gebiet ist noch nicht fertig) |

**Ein Gebiet auf `'offen'` zu stellen, reicht.** Danach ist es auf der Weltkarte sichtbar und von der Reisestation aus bereisbar.

Mögliche Freischalt-Bedingungen:

```js
freischaltBedingung: { boss: 'forest' }       // Boss des Funkelwalds besiegt
freischaltBedingung: { level: 10 }            // Level 10 erreicht
freischaltBedingung: { quest: 'kribbelbein' } // Auftrag abgeschlossen
freischaltBedingung: null                     // keine Bedingung
```

## Schritt für Schritt

### 1. Ordner aus der Vorlage kopieren

```bash
cp -r src/areas/_vorlage src/areas/frostgipfel
```

### 2. Szene in `areas.js` eintragen

Den Eintrag in `src/data/areas.js` → `GEBIETE` auf den neuen Ordner zeigen lassen:

```js
{
  id: 'frostgipfel', name: 'Frostgipfel', position: { x: 560, y: 95 },
  status: 'in Entwicklung',                 // während der Arbeit: noch nicht für Spieler
  freischaltBedingung: { boss: 'glutsand' },
  stufe: { gegner: [16, 19], boss: 20, ziel: [18, 19] },   // Gegnerlevel, Boss-Level, Figur-Level am Ende
  szene: () => import('../areas/frostgipfel/index.js'),
  vorschaubild: null, symbol: '🏔️', landschaft: 'berge', umriss: 125,
},
```

- `id` darf sich später **nicht mehr ändern**: es steht im Spielstand.
- `position` ist der Ort auf der Weltkarte: x 0…1000 nach Osten, y 0…700 nach Süden. Sonnental liegt bei (500, 370).
- `landschaft` bestimmt die Zeichnung auf der Karte: `wald`, `berge`, `kueste`, `sumpf`, `wueste`, `insel` oder `himmel`.
- `stufe` legt die Level fest: `gegner` = Gegnerlevel von–bis, `boss` = Boss-Level, `ziel` = Level der Figur am Ende des Gebiets. Daraus entstehen das empfohlene Level auf der Weltkarte und die Ware der Händler; wie Leben, Schaden, XP und Beute mit dem Level wachsen, steht in `src/data/scaling.js`.
- `umriss` ist die ungefähre Größe des Gebiets auf der Karte (Radius in Kartenpunkten).

### 3. Gebiet zum Testen öffnen

Zum Ausprobieren `status: 'offen'` setzen, das Spiel neu laden und im Dorf zur **Reisestation** auf dem Dorfplatz gehen. Mit A (oder F) öffnet sich die Weltkarte; Gebiet wählen und mit A hinreisen.
Man startet am **ersten Wegstein** des Gebiets.

Schneller geht es in der Browser-Konsole mit `?debug` in der Adresse:

```js
__game.travel('frostgipfel', 'start')
```

### 4. Das Szenen-Modul ausbauen (`src/areas/frostgipfel/index.js`)

Das Modul exportiert als `default` eine Funktion, die das Gebiet beschreibt:

```js
export default function frostgipfel(gebiet) {
  return {
    scene: { ... },          // Gelände und Licht (siehe unten)
    waypoints: [ ... ],      // Wegsteine; der erste ist der Ankunftsort
    build(game, world) { ... },  // Gegner, Truhen, Portale, Boss
  };
}
```

**`scene`**: so baut `World.js` das Gelände:

| Feld | Bedeutung |
|---|---|
| `name` | Name (Anzeige oben links) |
| `bounds` | Größe `{ minX, maxX, minZ, maxZ }` in Metern; Norden = −z |
| `spawn`, `arrive` | Startpunkt / Ankunft (ohne Wegstein) |
| `portal` | Ort des Portals zurück ins Dorf |
| `light` | `sky`, `ground`, `hemi`, `sun`, `sunPower`, `fog`, `skyTop`, `fogNear`, `fogFar` |
| `ground` | Bodenfarben `light`, `mid`, `dark`, `path`, `pathDark` (z. B. Schnee, Sand) |
| `decor`, `decorDensity` | `'density'` + Menge je 1000 m²: `trees`, `pines`, `bushes`, `flowers`, `grass`, `rocks`, `fireflies` |
| `pathX(z)` | Mitte des Weges an der Stelle z |
| `zoneAt(z)` | `{ crowns: [Baumkronenfarben], light: { fog, hemi, sun } }` – z. B. dunkler zum Ende hin |
| `clearings()` | Plätze ohne Bäume `[{ x, z, r }]` (Wegsteine, Lager, Arena) |
| `music` | Musikstück (`'forest'` oder `'village'`) |

**`waypoints`**: Liste `{ id, name, icon, x, z }`. Die `id` muss im ganzen Spiel eindeutig sein. Am besten setzt man den Gebietsnamen davor, z. B. `frostgipfel_start`.
Wegsteine leuchten auf, wenn man vorbeiläuft, und erscheinen dann bei der Schnellreise.

**`build(game, world)`** setzt alles Lebendige in die Welt:

```js
game.enemies.spawnCamps(world, camps);        // Gegner-Lager
game.loot.placeForestChests(world, chests);   // Truhen
game._addPortal(scene.portal, 0x6fe0ff, '🏡 Dorf', 'Reisen: Dorf Sonnental',
  () => game.travel('village', AREAS.village.arrive));   // Rückweg ins Dorf
```

- Gegner-Lager: `{ x, z, size, zone: { mix: { grummelpilz: 3, … }, level: [von, bis] }, elite?, strong? }`. Gegnerarten stehen in `src/data/enemies.js`.
- Truhen: `{ type: 'wood' | 'silver' | 'gold', x, z, level }`.
- Bossarena: die Vorlage baut einen Steinkreis als Platzhalter (`buildArena`). Ein echter Boss kann wie Königin Kribbelbein über `game.enemies.spawnBoss(...)` kommen (siehe Funkelwald in `src/core/Game.js`, Abschnitt „Boss“).
  Für einen Gebietsboss mit eigener Arena reicht `game.bossFight = { state: 'open', area, cfg, center, radius, faintWp, introKey, doneKey }`
  (Vorbild: Sandtyrann in `src/areas/glutsand/index.js`); der Sieg setzt `game.quest[doneKey]` und meldet `quests.onBossDefeated(area)`.
- Gegner-Lager mit `eliteType: 'skorpion'` haben einen festen Elite-Gegner (z. B. für einen Auftrag).

### 4b. Leute und Aufträge im Gebiet

- **Figur anlegen**: in `src/data/npcs.json` unter `npcs` (Körper, Frisur, Kleidung, Farben) und mit
  `blender/build_villagers.py <körper>` neu bauen. Wüstenkleidung: `poncho`, `hat_wide`, `headscarf`.
- **Aufstellen** in `build(game, world)`: `game.spawnAreaNpc('samira', '🧺', x, z, blickrichtung)`.
  Die Figur atmet, winkt, dreht sich zur Spielfigur und lässt sich ansprechen (`Game._talkTo(id)`).
- **Als Auftraggeber**: in `QUEST_GIVERS` (`src/data/quests.js`) mit `area` und `at: { x, z }` eintragen.
  Dann erscheinen 📜/✅ über dem Kopf und auf der Karte, und der Pfeil am Boden führt aus dem Dorf
  über die Reisestation dorthin.
- **Aufträge** in `QUESTS` mit `area: '<gebiet>'` und `where: { area: '<gebiet>', … }`. Fundstücke an festen Orten:
  `type: 'find'` mit `target.spots: [{ x, z }, …]`. Boss: `type: 'boss'` mit `target.boss: '<gebiet>'`.
- Eigenes Gespräch oder Laden: in `Game._talkTo` einen Fall ergänzen (Vorbild `_talkSamira`, Laden mit
  `shopScreen.open('smith', player, ware, { title, sub })`).

### 4c. Bewohner zum Retten, Begegnungen, Auftragstafel, Kopfgelder

- **Gefangene Person** (zieht danach nach Sonnental): in `src/data/npcs.js` → `RESCUE_NPCS` eintragen
  (`herkunft: '<gebiet>'`, `ort: { art, path, dx }`, `wachen`, `befreien: { text, dauer }`, `gebaeude`, `dienste`, `dialoge`).
  - `art` = Käfig-Modell aus `settlement.glb`: `kokon`, `baum`, `wagen`, `tuer`, `felsnadel` (neue in `blender/build_settlement.py`).
  - Das Gebiet braucht eine Wegfunktion in `PATH_X` (`src/systems/Rescue.js`, `Encounters.js`, `Board.js`).
  - Bauplatz in `src/data/village.js` → `PLOTS` (`npc`, `house`, `stand`, `route` für den Tagesablauf), Haus, Gerüst
    (`scaffold_<haus>`) und Innenraum in `blender/build_settlement.py` bauen, Modelle in `src/data/models.js` eintragen.
  - Dienst: in `src/systems/Services.js` → `options(id)` ergänzen, Zahlen in `src/data/services.js`.
  - Ablauf: finden → Wachen besiegen → A/F gedrückt halten → Dank → Lichtstrahl am Wegstein →
    nächste Rückkehr: Gerüst → übernächste: fertiges Haus mit Einweihung und Dienst.
  - Eigene Käfige und Häuser gehen auch in einer eigenen Datei (Beispiel Frostzinnen: `blender/build_bergviertel.py`
    → `bergviertel.glb` mit `cage_lawine`, `cage_scholle`, `cage_eisblock`, `scaffold_*`, `bv_*`). In `src/systems/Rescue.js`
    → `HOLD` stehen pro `art`: Modelldatei (`model`), Platz der Person (`at`), was beim Befreien verschwindet (`free`),
    Wasser-Hindernis (`block`), durchsichtiges Eis (`glass`) und „zerschlagen statt halten“ (`smash: { hp, fire }`).
    Feste Orte statt Weg: `ort: { art, at: {x, z}, face }`.
  - **Viertel im Dorf**: `QUARTERS` in `src/data/village.js` (`rect`, `gebiet`), Deko wie `BERG_DECOR` (Platz, Teich, Mauern).
    Das Bergviertel hat Schnee am Boden (`snowAmount`, `groundTint` in `areas.js`) und eigenes Wetter
    (`src/systems/BergWeather.js`: Schneefall, Atemwolken, Feuerschale).
- **Dienste aus Frostzinnen** (Beispiele für neue Dienste):
  - 🧭 Bergführerin Frieda: Gebietskarten (`Services._maps`, gespeichert in `quest.maps`) zeigen unentdeckte Wegsteine,
    Begegnungen und Gefangene auf der Karte (`Services.mapSymbols`).
  - 🎣 Eisfischer Olaf: Mahlzeiten aus `src/data/meals.js` (`regen`, `elem`, `warm`, `time`) → `player.buffs.meal`,
    immer nur eine gleichzeitig.
  - 💎 Kristallschleifer Linus: Element-Kristalle aus `src/data/crystals.js`. Seltene Beute in allen Gebieten
    (`CRYSTAL_RULES.drop`, `Loot.maybeCrystal`), gesammelt in `player.crystals`; eingesetzt als `item.crystal = { el, add }`
    → zählt wie Zusatzschaden aus dem Fertigkeitsbaum (`stats.elem[el].add`).
- **Begegnungen** (Tipps, Tausch, kleine Aufträge): `ENCOUNTERS` in `src/data/npcs.js` mit `area`, `path`, `dx`;
  ein Auftrag dazu in `QUESTS` mit `giver: '<id>'`, `typ: 'begegnung'` (Auftraggeber werden automatisch angelegt).
- **Händlerwagen in Not**: `MERCHANT_EVENT.spots['<gebiet>']` in `src/data/npcs.js` (Chance pro Besuch: `chance`).
- **Auftragstafel**: Vorlagen in `src/data/board.js` → `JOB_TEMPLATES` mit `gebiet: '<gebiet>'`
  (`kill`, `collect`, `chests`). Sie erscheinen, sobald das Gebiet offen ist.
- **Kopfgeld**: `BOUNTIES` in `src/data/board.js` (Gegnerart, Ort, Level, Lebens-Faktor, Farbton, Begleiter, Beute).
- **Felder der Aufträge**: neben den englischen Feldern gibt es `gebiet`, `typ` (`haupt`, `neben`, `auftragstafel`,
  `kopfgeld`, `rettung`, `begegnung`), `questgeber`, `voraussetzungen`, `ziele`, `belohnung`, `folgequest`
  (werden automatisch ergänzt, siehe Kopf von `src/data/quests.js`).

### 4d. Besondere Regeln eines Gebiets (Beispiel Frostzinnen)

- **Kälte** (`src/data/cold.js`, System `src/systems/Cold.js`): Kälteanzeige 0–100 über der Lebensleiste.
  Sie steigt in Schneestürmen (`STORMS` in `frostzinnen.js`) und sinkt an Wärmequellen (Feuer, Wegsteine, Hütten,
  Bergposten, Feuer-Fähigkeiten). Stufen (`stages`) bremsen die Figur, ganz durchgefroren kostet sie langsam Leben
  (nie unter `minHealth`). Dagegen helfen Pelzware mit `warmth` (Händler Gunnar), heißer Tee (`tea`) und Olafs
  Räucherforelle (`meals.js` → `warm`). Ein neues kaltes Gebiet braucht nur eigene Sturm-Strecken und Wärmequellen.
  Rutscheis und dünnes Seeeis stehen ebenfalls in `cold.js` (`slip`, `patches`).
- **Eingefrorene Truhen**: in der Truhenliste `frozen: true` setzen. Die Truhe steckt dann in einem Eisblock
  (`Loot._freeze`), der mit Schlägen (−1) oder Feuer (−3) aufgetaut wird (`Loot.thawHit`, auch durch Geschosse und
  Explosionen). Aufgetaute Truhen stehen im Spielstand unter `quest.thawedChests`.
- **Auftragstafel**: neben `kill`, `collect`, `chests` gibt es `thaw` (eingefrorene Truhen auftauen). Er erscheint
  nur, solange noch genug eingefrorene Truhen übrig sind (`Board._possible`).
- **Weltkarte**: Wegsteine fertiger Gebiete in `src/data/waypoints.js` gleich anmelden (`registerWaypoints`),
  damit die Karte sie zählt, bevor man das Gebiet je betreten hat. Vorschaubild siehe Schritt 5.
- **Spielstand**: neue gespeicherte Felder → `SAVE_VERSION` in `src/systems/SaveGame.js` erhöhen und in
  `migrate()` Startwerte für alte Spielstände ergänzen.

### 5. Vorschaubild

Ein Bild `assets/areas/frostgipfel.jpg` (16:9, etwa 480 × 270) ablegen und in `areas.js` `vorschaubild: 'frostgipfel'` eintragen. Gut geht ein Bildschirmfoto aus dem Spiel, ohne HUD.

### 6. Freischalten für alle

Wenn das Gebiet fertig ist, in `areas.js` umstellen:

- `status: 'gesperrt'` mit einer `freischaltBedingung`: das Gebiet erscheint unter Nebel und wird automatisch frei, wenn die Bedingung erfüllt ist. Es kommt ein Banner „Ein neuer Weg hat sich geöffnet!“, beim nächsten Öffnen der Weltkarte zieht der Nebel über dem Gebiet mit einer kleinen Animation ab, und die Freischaltung wird im Spielstand gespeichert.
- oder `status: 'offen'`: sofort für alle bereisbar.

### 7. Prüfen

- Weltkarte öffnen: Ist das Gebiet farbig, mit Namen, und lässt es sich auswählen?
- Hinreisen: Ladebild mit Gebietsname, Ankunft am ersten Wegstein.
- Wegsteine aktivieren und über die Schnellreise erreichen.
- Zurück ins Dorf über das Portal oder den Dorf-Wegstein.
- Spielen, speichern, neu laden: Gebiet bleibt freigeschaltet.

## Wichtig

- Gebiete werden **erst beim Betreten** geladen (`import()` im Feld `szene`). Was nur dieses Gebiet braucht, gehört in seinen Ordner.
- Farben gedämpft und erdig halten (siehe `ART_STYLE.md`).
- `id`s von Gebieten und Wegsteinen nie umbenennen: sie stehen in Spielständen.
