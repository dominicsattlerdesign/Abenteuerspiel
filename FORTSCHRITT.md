# Fortschritt: Update „Abenteuer in Kaladronien“ – Grafik-Push für Figuren, Dorf, Tiere, Regionswaffen & eigene Icons

Die Gebiete sehen sehr gut aus; dieses Update bringt den Rest des Spiels auf dasselbe Niveau und gibt dem Spiel
seinen neuen Namen. Es gelten alle bisherigen Regeln: ab 9 Jahren, gedämpfter Farbstil (`ART_STYLE.md`), alle
Eingabearten, alle Grafikstufen (auch Handy flüssig), Modelle in Blender, Zahlen in `src/data/`.
⏸ heißt: Bild oder Video zeigen und auf OK warten.

Frühere Aufträge: `docs/fortschritt/FROSTZINNEN.md`, `docs/fortschritt/MEGA_UPDATE.md`, `docs/fortschritt/LEBENDIGE_WELT.md`.

| # | Schritt | Stand |
|---|---|---|
| 1 | Neuer Name, Logo, Titelbildschirm, Manifest, Doku, Übernahme alter Spielstände ⏸ | erledigt (OK) |
| 2 | Wimpelkette weg, Porträt-Kamera in der Charaktererstellung, Durchsicht-Effekt | erledigt |
| 3 | Icons: Bestandsaufnahme `ICONS.md`, Stil ⏸, überall einbauen | erledigt (Stil OK) |
| 4 | Spielfiguren: Ritter ⏸, dann die anderen Klassen, Ausrüstung, Charaktererstellung | Ritter OK; Klassen, Ausrüstung, Erstellung erledigt |
| 5 | NPCs: Oma Linde + Schmied, dann alle | erledigt (alle 31 Bewohner) |
| 6 | Tiere: Reh + Hirsch ⏸, dann alle, Tier-Galerie | erledigt (OK) |
| 7 | Dorf Sonnental ⏸ vorher/nachher, dann ganzes Dorf | erledigt |
| 8 | Regionswaffen + Boss-Waffen ⏸, Effekte, Icons, Beute, Händler | erledigt (OK) |
| 9 | Abschluss-Test | erledigt (Bericht unten) |

## 1. Neuer Name „Abenteuer in Kaladronien“

**Kaladronien** ist das ganze Reich; Sonnental ist ein Dorf darin, Funkelwald, Glutsand-Weiten und Frostzinnen sind
Regionen von Kaladronien.

- **Name an einer Stelle:** `src/data/brand.js` (`BRAND.name`, `short`, `realm`, Pfade zu Logo und Wappen) und
  `TITLE_SCREEN` (Zeiten der Einblendung, Bahn der Kamerafahrt).
- **Logo in Blender:** `blender/build_logo.py` baut Wappen (Wappenschild mit Goldrand, Bergkette, Schwert davor,
  Bronze-Ranken mit Blättern und Beeren) und den Schriftzug (Alegreya Fett als Gold-Relief mit dunkelbrauner Kontur,
  Zierlinien neben „Abenteuer in“). Ergebnis: `public/logo/logo.webp` (Titel), `public/logo/wappen.webp`
  (Lade- und Startbildschirm) und das App-Symbol `public/icons/*` (Wappen auf dunklem Braun mit Goldrand,
  eigene „maskable“-Fassung mit mehr Rand, `favicon-64.png`).
- **Geändert:** Browser-Titel, `apple-mobile-web-app-title`, PWA-Manifest (Name „Abenteuer in Kaladronien“, Kurzname
  „Kaladronien“), App-Symbol, „Zum Starten tippen“-Bildschirm (Logo), Ladebildschirm (Wappen + Name), Weltkarte
  (Überschrift „Kaladronien“ in Kartenschrift: rote Schmuck-Initiale, gesperrte Buchstaben, Zierranken),
  `README.md`, `package.json`/`package-lock.json`, `ART_STYLE.md`, Modell-README, Kommentare.
- **Titelbildschirm:** erscheint jetzt immer (auch beim allerersten Start; vorher ging es ohne Spielstand direkt zur
  Charaktererstellung). Kamerafahrt hoch über Sonnental mit langsam kreisender Bahn, nach 1,2 s blendet das Logo
  über 2,4 s ein und schwebt leicht nach oben, danach erscheint das Menü. Ruhige Titelmusik (wie bisher, pentatonisch,
  78 bpm). „Weiterspielen“ nur, wenn es einen Spielstand gibt. Automatische Tests ohne Spielstand überspringen den
  Titel (außer mit `?titel`).
- **Oma Linde** begrüßt jetzt mit „Willkommen in Sonnental, dem friedlichsten Dorf in ganz Kaladronien … zumindest bisher.“
- **Alte Spielstände übernehmen:** `src/systems/Storage.js` wird als Erstes geladen. Alte Schlüssel
  (`funkelwald-abenteuer-save-v1`, `…-settings-v1`, `funkelwald-debug-stats-v1`) werden einmal auf die neuen
  (`kaladronien-…`) kopiert, wenn es dort noch nichts gibt; die alten bleiben als Sicherung liegen. Alte Kartenbilder
  (reiner Zwischenspeicher) werden gelöscht und neu gemalt. Service-Worker-Cache heißt `kaladronien-v1`; der alte
  `funkelwald-v1` wird beim Aktivieren automatisch gelöscht.
- **Test** (Playwright): Einstellungen nur unter altem Schlüssel → übernommen (Musiklautstärke 0,3 bleibt).
  Spielstand nur unter altem Schlüssel → Titel zeigt „Weiterspielen · Testa · Ritter · Lv 1“, Laden klappt
  (Zustand `play`, Name und Klasse stimmen), altes Kartenbild gelöscht, keine Fehler in der Konsole.

## 2. Wimpelkette weg, Porträt-Kamera, Durchsicht-Effekt

**Charaktererstellung als Porträt** (`Game._tickCreation`, `Game._portraitShot`, Werte in `src/data/config.js → CREATION_PORTRAIT`)
- Kamera auf Augenhöhe statt von schräg oben; die Figur steht ganz im Bild rechts neben dem Menü.
  Das Bild wird dafür seitlich verschoben (`camera.setViewOffset`), nicht die Kamera gedreht – die Figur bleibt frontal.
- Eigenes Licht: warmes Hauptlicht vorne seitlich, kühles Kantenlicht von hinten. Beide Punktlichter bleiben danach mit
  Stärke 0 in der Szene (gleich viele Lichter → kein Shader-Neubau beim Spielstart).
- Hintergrund unscharf (`PostFX.setFocus`, BokehPass; nur Stufen mit Nachbearbeitung, sonst bleibt er scharf).
- Die Wimpelketten am Dorfplatz werden in der Charaktererstellung ausgeblendet (`VillageLife.setBuntingVisible`),
  im Spiel hängen sie wieder.
- Die Klassen-Karte rechts ist schmaler (27 % statt 34 % der Breite), damit sie die Figur nicht verdeckt.
- Nach „Los geht's“ wird alles zurückgesetzt: normales Bildfeld, kein Bildversatz, keine Unschärfe, Wimpel sichtbar (im Test geprüft).

**Durchsicht-Effekt** (`src/systems/SeeThrough.js`, Werte in `src/data/config.js → SEE_THROUGH`)
- Steht etwas zwischen Kamera und Figur (Hausdach, Baum, Tanne, Tafel, Pfosten), wird es in einem Oval um die Figur
  mit einem feinen Raster ausgeblendet – kein Durchsichtig-Rendern, daher keine Sortierfehler und kaum Kosten.
- Ausgeblendet wird nur, was deutlich näher an der Kamera ist als die Figur und höher als ihre Knöchel:
  Boden, Gras, Blumen und Teppiche bleiben immer stehen.
- Wirkt auf alle Materialien der Szene (auch Instanzen und Umrisslinien); Partikel, Himmel und Sprites bleiben unberührt.
  Neue Objekte werden alle 2 s bzw. bei Gebiets-/Raumwechsel erfasst.
- Aus im Titelbildschirm und in der Galerie; weiches Ein-/Ausblenden.
- Debug: `__game.seeThrough.enabled = false` (mit `?debug`).

**Geprüft** (Screenshots je mit und ohne Effekt, Grafikstufe Hoch):
- Charaktererstellung: Figur ganz sichtbar, Wimpel weg, Hintergrund weich.
- Dorf: Anschlagtafel und Schmiededach vor der Figur werden ausgeblendet.
- Funkelwald: große Tanne vor der Figur; Glutsand: Kakteen/Felsen; Frostzinnen: Pfosten an der Mauer.
- Innenräume (Schmiede, Taverne): nichts wird fälschlich ausgeblendet.
- `vite build` ohne Fehler, Regressionstest (alle Gebiete) ohne Konsolenfehler.

## 3. Icons

**Bestandsaufnahme** (`ICONS.md`, erzeugt mit `python3 tools/icon_inventory.py`)
- 207 verschiedene Emoji-/Unicode-Symbole an 891 Stellen in 57 Dateien, gegliedert nach HUD & Kampf, Karte,
  Klassen & Fertigkeiten, Menüs, Quests/Tafel/Dorf, Gegenstände/Elemente, Gebiete und Spielablauf.
- Häufigste: Münze (51), gekreuzte Schwerter (26), Funkeln (23), Karte (23), Haken (21), Schriftrolle (19).
- Keine Icon-Bibliothek eingebunden – alle Symbole sind Schriftzeichen.
- `python3 tools/icon_inventory.py --check` dient im Abschlusstest als Nachweis „keine Emojis mehr“ (Ziel: 0).

**Stilentwurf ⏸ → OK** (`tools/build_icons.mjs` → `public/icons/ui/icons.svg`, Stilregeln in `ICONS.md → Stil`)
- 59 Muster-Icons aus allen Bereichen: HUD, Menüs, Quests & Karte, Elemente & Zustände, Klassen & Fertigkeiten,
  Tasten (Xbox, PlayStation, Tastatur, Maus, Touch).
- Vektor-Atlas (66 KB, eine Datei): Tintenumriss, gemalte Verläufe, Lichtkante, Pinselkante + Körnung, weicher Schatten.
- Geprüft von 16 bis 128 px und auf Leder wie auf Pergament.

**Einbau**
- **180 gemalte Icons** (Musterbogen + `tools/icons_more.mjs`): HUD, Menüs, Quests & Karte, Natur & Tiere, Ausrüstung,
  Elemente & Zustände, Klassen & Fertigkeiten, Tasten. Händler (Waage) und Wirbelschlag neu gezeichnet,
  dunkle Tasten mit heller Innenkante (auf dunklem Leder lesbar).
- **Kürzel statt Emojis:** `tools/emoji_to_icons.py` hat 848 Stellen auf `:id:` umgestellt (Zuordnung im Skript).
  `src/ui/UiIcons.js` lädt den Atlas einmal, macht aus Kürzeln Icons (`uiText`, `icon`, `setIconText`, `uiSlice`)
  und zeichnet sie auf Karten-Canvas (`drawUiIcon`, je Pixelgröße vorgerastert, Einzeldateien `public/icons/ui/single/`).
  Ein Beobachter wandelt übrige Kürzel im Bildschirmtext automatisch um, `title`-Texte bekommen sie ohne Kürzel.
- **Tasten:** Xbox (A/B/X/Y, LB/RB/LT/RT, Stick, Menü/Ansicht, Steuerkreuz) und PlayStation (✕○□△-Formen gemalt, L1/R1/L2/R2,
  Options/Share) als Icons, Tastatur als Tastenkappe mit Text, Touch mit denselben Icons wie die Bildschirm-Tasten.
- Karte, Minikarte, Weltkarte (Gebiete, Schloss, Level-Schild, Dorf-Schild), schwebende Zahlen, Meldungen, Dialoge
  (Schreibmaschinen-Text überspringt Kürzel als Ganzes), Touch-Tasten, Kälte-Anzeige und CSS-Symbole umgestellt.
- Klassen, Wirbelschlag, Bodenstampfen, Kettenblitz, Schmiede, Taverne, Boss-Eingang und Lagertruhe nutzen ihre eigenen Icons;
  Haken = „erledigt/annehmen“, goldenes Fragezeichen = „abgeben“.
- Grafikstufen ohne Nachbearbeitung (Sehr niedrig, Niedrig): Pinselstruktur-Filter aus (glatte Icons, weniger Rechenlast).
- **Prüfung:** `python3 tools/icon_inventory.py --check` → **0 Symbole übrig**; im laufenden Spiel kein übrig gebliebenes
  Kürzel im Bildschirmtext (HUD, Inventar, Fertigkeitsbaum, Aufträge, Karte, Pause, Dialog, Weltkarte; Tastatur, Xbox,
  PlayStation, Touch auf Handy mit Grafik Niedrig). `vite build` OK, Regressionstest (4 Gebiete) ohne Fehler.
- `ICONS.md` ist jetzt die Icon-Liste (Kürzel, Name, Verwendung) mit Stil- und Code-Regeln.


## 4. Spielfiguren – Teil 1: Ritter ⏸

**Körper (Blender, `blender/build_human.py`, `blender/build_heroes.py`):**
- Mehr Dreiecke: Ritter mit Startausrüstung sichtbar ≈ 16 000 (Kopf ≈ 3 600, Hände mit einzelnen Fingern ≈ 1 200,
  Augen mit Lidern und Iris ≈ 1 400, Haar ≈ 3 100). Schlanke Fassung für Handys: `held_m_lod.glb` / `held_w_lod.glb`
  (≈ 4 800 Dreiecke Körper, wird bei den Grafikstufen „Sehr niedrig“ und „Niedrig“ geladen, `HERO_LOD_LEVELS`).
- **Gesichts-Morphs** aus MakeHuman/MPFB-Zielen: Blinzeln, Lächeln, Ärger, Staunen, Traurig, Sprechen,
  vier Gesichtsformen (rund, lang, kantig, große Nase) und Blick links/rechts/oben/unten (Augen drehen sich).
  Brauen, Wimpern, Haar und Bärte folgen den Morphs.
- **Bärte** als Hülle über Kinn und Wangen: Kinnbart, Vollbart, Schnauzer (+ Bartschatten „Stoppeln“ im Shader).
- **Idle-Varianten:** Umschauen, Strecken, Gewicht verlagern – je für jede Waffenhaltung.

**Im Spiel (`src/systems/HeroDetail.js`, Zahlen in `src/data/heroDetail.js`):**
- Detailtexturen mit Normalen je Material (Haut, Stoff, Leder, Metall): 2048 (Hoch/Ultra), 1024 (Mittel), 512 (Niedrig),
  aus bei „Sehr niedrig“. Dreiecks-Projektion, keine UVs nötig.
- Abnutzung: helle Kanten und Kratzer auf Metall, abgewetztes Leder, dunklerer Stoffsaum.
- Haut mit weichem Licht-Übergang, Wangenröte, Sommersprossen, Narben (Auge, Wange, Kinn), Bartschatten.
- Stiefel bekommen je Gebiet Staub, Waldboden, Sand oder Schnee (`BOOT_DUST`).
- Leben: Blinzeln, Blick wandert (und schaut beim Sprechen geradeaus), Ausdrücke bei Angriff (Ärger), Treffer
  (Schmerz), Levelaufstieg (Lächeln), im Gespräch freundlich; Haar federt (Federphysik, `SPRING`).
- Alte Spielstände: fehlende Werte bekommen Standards (Ritter: Bartschatten), nichts muss neu angelegt werden.

## 4. Spielfiguren – Teil 2: alle Klassen, Ausrüstung, Charaktererstellung

- **Alle Klassen** (Ritter, Zauberer, Waldläufer, Druide – je Mann/Frau) nutzen den neuen Körper mit Gesichts-Morphs,
  Detailtexturen und Abnutzung; Rüstungsteile stecken in derselben Datei und bekommen dieselbe Behandlung.
- **Waffen, Schilde, Köcher, Scheiden** (`Gear.js`): Materialart je Ursprungsmaterial (Metall, Leder/Holz, Stoff),
  dieselbe Detailtextur mit Normalen, helle Metallkanten, Kratzer, abgewetztes Leder (`applyGearDetail`,
  Musterfeinheit `GEAR_DETAIL_SCALE`). Gilt am Helden, als Beute, im Laden und in der Inventar-Vorschau.
- **Charaktererstellung** (`CharacterCreation.js`, Zahlen in `config.js` `CREATION_PORTRAIT.face` / `CREATION_VIEW`):
  - Neuer Abschnitt „Gesicht“: Form (6), Bart (nur Mann: kein, Stoppeln, Kinnbart, Schnauzer, Vollbart),
    Narbe (keine, Auge, Wange, Kinn), Sommersprossen (keine, ein paar, viele), Augenfarbe (6).
  - Kamera fährt beim Auswählen von Gesicht, Frisur, Haut- oder Haarfarbe weich ans Gesicht heran, sonst zurück;
    Knopf „Nah ansehen / Ganze Figur“, Mausrad und rechter Stick (hoch/runter) zoomen.
  - Figur drehen: Ziehen mit Maus oder Finger auf der freien Fläche, rechter Stick links/rechts.
  - In der Nahansicht schaut die Figur in die Kamera und lächelt; die Klassen-Info blendet aus.
  - Die Figur atmet, blinzelt und spielt Idle-Varianten (vorher stand sie in der Erstellung in T-Haltung).
  - Alle Werte werden mit gespeichert (`colors.beard/face/scar/freckles/iris`); alte Spielstände ohne diese Werte
    bekommen Standards.

## 4. Spielfiguren – Teil 3: Bewegung und Lebendigkeit ⏸
- **Umhang und Robe schwingen nach** (`blender/build_heroes.py`): Jeder Punkt von Umhang und Rocksaum bekommt in Blender
  einen Wert „wie frei“ (oben 0, unten 1) als eigenes Attribut `_sway` (exportiert mit `export_attributes`). Im Spiel
  schwingt dieser Teil mit derselben Feder wie das Haar, nur stärker (`CLOTH_SWAY` in `heroDetail.js`): Beim Laufen weht
  der Umhang nach hinten, beim Anhalten pendelt er aus. Kein zusätzlicher Zeichenaufruf, auch auf „Niedrig“ (Handy-Figur).
- **Kopf und Augen drehen sich** zum Gegner, den die Figur gerade anvisiert, sonst zum nächsten Bewohner in 4,5 m Nähe
  (`HEAD_LOOK`: Hals 40 %, Kopf 60 %, höchstens ~50°, weiter hinten → geradeaus; die Augen gehen etwas weiter mit).
  Die Drehung wird nach der Animation aufgesetzt und vor dem nächsten Schritt wieder abgezogen (`Animator._applyLook`).
- **Gesicht im Kampf:** Ist ein Gegner im Visier, schaut die Figur leicht konzentriert (`FACE_COMBAT`, Grundausdruck unter den
  Ereignis-Ausdrücken); bei Fähigkeiten angestrengt (`FACE_EVENTS.strain`).
- **Zwei neue Idle-Varianten** (`blender/build_human.py`): Schultern kreisen (Kopf neigt sich mit) und Zurechtrücken –
  ohne Waffe in der Hand zieht die Figur die Armschiene am linken Arm zurecht, mit Waffe hebt sie sie an, schaut sie an
  und dreht sie im Handgelenk (eigene Fassung je Haltung Schwert/Stab/Bogen/Beidhändig). Jetzt 5 Varianten (`IDLE_VARIANTS`).
- Alle vier Figurendateien (`held_m`, `held_w`, je mit Handy-Fassung) neu gebaut. Test: alter Spielstand (Lv 18) läuft
  durch alle Gebiete, Händler, Speichern – keine Fehler; „Hoch“ und „Niedrig“ ohne Fehler.

## 4. Spielfiguren – Teil 4: Materialien, Köcher und Taschen ⏸
- **Materialien klar unterscheidbar** (`HeroDetail.js`, nach dem Licht; Werte in `heroDetail.js` `MATERIAL_LOOK`):
  Metall bekommt einen harten Glanzpunkt und spiegelt leicht Himmel (oben) und Boden (unten); Leder bleibt matt mit
  Glanzkante im Streiflicht und breitem, schwachem Glanz; Haut leuchtet am Rand und im Gegenlicht warm durch (Ersatz für
  Subsurface). Gilt für Spielfiguren, Waffen am Körper und Bewohner; „Sehr niedrig“ wie bisher ohne Detail-Shader.
- **Köcher und Schwertscheide pendeln** (`GearManager._swing`, `GEAR_SWING`): Feder am Andockpunkt, reagiert auf
  Beschleunigung und hängt beim Laufen etwas nach hinten (bis ~9°), pendelt beim Anhalten aus.
- **Gürteltaschen** schwingen unten nach (Blender-Attribut `_sway` wie bei Umhang/Robe); Figurendateien neu gebaut.
- Test: alter Spielstand durch alle Gebiete ohne Fehler, „Hoch“ und „Niedrig“ ohne Fehler.

## 4. Spielfiguren – Teil 5: Haar mit Strähnenebenen ⏸
- **Hair Cards** (`build_heroes.py hair_cards`): über jedem Haarbüschel liegt ein flaches Band (etwas breiter und
  länger), mit Attributen `_card` (quer) und `_cardt` (längs).
- **Im Spiel** (`HeroDetail.js`, Werte `HAIR_CARDS`): das Band wird in feine, zur Spitze schmaler werdende Strähnen
  unterschiedlicher Länge geschnitten; Spitzen lösen sich gerastert auf (wirkt durchscheinend, ohne teures
  Sortieren); Glanzband quer zur Strähne. Keine Kontur um die Bänder.
- „Sehr niedrig“/„Niedrig“ (schlanke Figurendatei) ohne Bänder; ohne Detail-Shader werden sie entfernt (`stripCards`).
- Keine zusätzlichen Zeichenaufrufe (Bänder sind Teil der zusammengefassten Figur).
- Test: alter Spielstand durch alle Gebiete, „Niedrig“, „Mittel“, „Hoch“ ohne Fehler.

## 5. NPCs – Teil 1: Oma Linde und Schmied Bruno ⏸
- **Blender** (`blender/build_villagers.py`): Körper jetzt fast doppelt so fein (`NPC_HQ` = 1,9 × „tris“ aus npcs.json;
  Oma ~11 000, Schmied ~12 000 Dreiecke). Schlanke Fassung für Handys mit `HERO_LOD=1` → `npc_<körper>_lod.glb`.
  Haar und Bart folgen jetzt Gesichtsform und Mimik (gleiche Formziele wie der Kopf). Idle-Varianten (umschauen,
  strecken, Gewicht verlagern) auch für Bewohner.
- **Neues Teil „glasses“**: runde Messingbrille mit Bügeln bis zu den Ohren (Oma Linde).
- **Spiel**: Bewohner bekommen den Detail-Shader der Spielfiguren (Haut, Stoff, Leder, Abnutzung).
  Neu in `npcs.json` je Bewohner `face`: `age` (Falten an Stirn, Augen, Nase–Mund, Tränensäcke), `spots`
  (Altersflecken), `soot` (Ruß), `blush`, `shape`. Opa/Oma bekommen ohne Angabe automatisch Falten.
  Farben/Stärken in `src/data/heroDetail.js` (`FACE.wrinkleDark`, `FACE.sootColor`).
- **Gespräch**: angesprochene Bewohner reden (Mund), lächeln und schauen die Figur an (`NPC_TALK`).
- `models.js`: `lodFile` für alle Bewohner-Körper (fehlt die Datei, nimmt das Spiel die volle).
- Oma + Schmied: OK vom Nutzer.

## 5. NPCs – Teil 2: alle Bewohner
- Alle 8 Körperformen neu gebaut (volle Fassung + `_lod` für Handys): mann, mann_stark, frau, frau_rund, opa, oma, kind_m, kind_w.
- Jeder der 31 Bewohner hat eigene Gesichtsdetails in `npcs.json` („face“): Kinder Sommersprossen und Stupsnase,
  Kurt/Ayla/Linus Ruß, Konrad/Hannes/Hedda Narben, Frostzinnen-Leute rote Wangen, Ältere Falten und Altersflecken.
- Bäcker Benno: kein Haar unter der Bäckermütze (die volleren Haare stachen durch).
- Übersicht aller Bewohner (Gesicht + Ganzkörper) im Spiel gerendert, keine Fehler.
- Offen: Westen haben vorne zackige Ränder; Haare wirken noch etwas wie ein Helm.


## 5. NPCs – Teil 3: Mimik und Porträts im Gespräch ⏸
- Gesten (nicken, lachen …) wurden gebaut und auf Wunsch wieder entfernt – nur das Gesicht zeigt die Stimmung.
- **Stimmung im Gespräch** (`DIALOG_MOODS`, `QUEST_MOOD` in `heroDetail.js`): Auftrag anbieten → besorgt,
  Auftrag läuft → zuversichtlich, Auftrag erledigt/Übergabe → strahlt vor Freude, sonst freundlich.
  Ein Auftrag kann mit `mood` eine eigene Stimmung bekommen.
- **Dialogporträt** zeigt den passenden Gesichtsausdruck (Gesicht wird vor dem Porträtbild sofort gesetzt).
- Test: alter Spielstand durch alle Gebiete, „Niedrig“ und „Hoch“ ohne Fehler.

## 5. NPCs – Teil 4: natürlichere Gesichter (Spielfiguren und Bewohner) ⏸
- **Haut-Shader** (`HeroDetail.js`, Werte in `heroDetail.js` `FACE.real`): weiche Schatten in Augenhöhlen und
  Lidfalte, unter Brauen, Nase, Unterlippe und Kinn (nach unten gewandte Flächen), Wangen-/Schläfenseiten etwas
  dunkler, rötere Nasenspitze, weicherer Licht-Schatten-Verlauf mit warmem Übergang (Licht scheint durch die Haut),
  leichter Hautglanz.
- **Lippen**: Farbe näher an der Hautfarbe, Rand läuft weich in die Haut aus, dunklere Lippenlinie, Oberlippe
  etwas dunkler (Mundlage aus den Lippen-Teilen, `faceInfo` in `Models.js`).
- **Augen** (`refineEyes`, `FACE.eye`): Lidschatten oben auf dem Augapfel und in den Winkeln, Iris mit dunklem Rand,
  hellem Ring um die Pupille und feinen Fasern.
- Gilt auf allen Stufen mit Detail-Shader; keine neuen Zeichenaufrufe.
- Gesten-Animationen wieder aus den Figurendateien entfernt (alle Bewohner und Helden neu gebaut).

## 5. NPCs – Teil 5: saubere Westen und Stickmuster nach Herkunft ⏸
- **Weste** (`build_villagers.py piece_vest`): Rumpf- und Hüfthülle verschweißt (keine Naht mehr quer über den
  Bauch), Schulterkante gerade geschnitten, abstehende Zacken an Armloch/Schulter abgetragen (`prune`), etwas mehr
  Abstand zum Körper, Saum folgt den Oberschenkeln nur halb.
- **Saumband** (`trim`): ringsum entlang aller offenen Stoffkanten (Ausschnitt, Armloch, Saum) ein schmales Band
  mit geglätteter Linie – deckt die Schnittkante ab. Auch an Poncho und Schultertuch.
- **Stickmuster nach Herkunft** (Shader, `heroDetail.js TRIM_PATTERN`, `npcs.json „region“`): Waldviertel Ranke
  (gelb/grün auf Braun), Glutsand Zickzack mit Rauten (ocker/creme auf Rotbraun), Frostzinnen Kreuzstich
  (weiß/eisblau auf Blau). Keine zusätzlichen Zeichenaufrufe.
- Fehler behoben: nach dem Löschen von Punkten legt Blender neue Punkte in frei gewordene Plätze – Gewichte für
  später angefügte Teile (Knöpfe, Band) wurden dadurch falschen Punkten zugeordnet (`add_weights_new`).

## Schritt 9 – Abschluss-Test (zweite Runde: nach Figuren, NPCs, Tieren, Dorf, Waffen verfeinert)

**Spielstände**
- Alter Spielstand von vor dem Update (Waldläufer „Kiki“, Level 18) mit `final.cjs`:
  - lädt mit Level, Klasse und Ausrüstung
  - Durchlauf durch Dorfplatz, Bergviertel, Dorfrand, Funkelwald, Glutsand-Weiten und Frostzinnen
  - Regionsbeute und Händler (Jorin, Samira, Gunnar)
  - Ergebnis: „errors [] count 0“, kein Gegenstand ohne Icon
- Neues Spiel:
  - Zauberin und Druidin starten mit Startwaffe; Speichern (Version 3) und Laden ohne Fehler
  - Ritter (Leistungsmessung) und Waldläufer (alter Spielstand) liefen in den anderen Tests ohne Fehler mit

**Emojis:** `tools/icon_inventory.py --check` findet 0 Symbole.

**Leistung** (`perf9.cjs`, SwiftShader im Container, 1280 × 720, Regionswaffe angelegt). Werte: Draw Calls / Dreiecke / Bildzeit.
Echte FPS lassen sich hier nicht messen (keine Grafikkarte); die Bildzeit zeigt nur das Verhältnis der Stufen.

| Ort | Sehr niedrig | Niedrig | Mittel | Hoch | Ultra |
|---|---|---|---|---|---|
| Dorfplatz | 414 / 1230k / 10 ms | 679 / 1813k / 18 ms | 869 / 2016k / 23 ms | 1019 / 2193k / 34 ms | 1063 / 2262k / 29 ms |
| Bergviertel | 186 / 663k / 8 ms | 273 / 963k / 11 ms | 407 / 1066k / 14 ms | 514 / 1149k / 22 ms | 523 / 1156k / 27 ms |
| Wald Start | 261 / 460k / 7 ms | 390 / 729k / 12 ms | 514 / 943k / 14 ms | 578 / 1179k / 22 ms | 593 / 1390k / 24 ms |
| Wald tief | 296 / 348k / 8 ms | 495 / 552k / 13 ms | 822 / 732k / 14 ms | 943 / 855k / 24 ms | 954 / 955k / 24 ms |
| Wüste Start | 239 / 345k / 7 ms | 388 / 609k / 14 ms | 517 / 830k / 13 ms | 594 / 981k / 19 ms | 611 / 1190k / 18 ms |
| Oase | 285 / 387k / 8 ms | 416 / 624k / 14 ms | 623 / 854k / 15 ms | 733 / 985k / 27 ms | 772 / 1153k / 25 ms |
| Alm | 240 / 540k / 9 ms | 360 / 677k / 17 ms | 472 / 738k / 14 ms | 536 / 766k / 25 ms | 565 / 916k / 21 ms |
| Tannenwald | 248 / 515k / 7 ms | 438 / 659k / 13 ms | 534 / 746k / 13 ms | 634 / 839k / 24 ms | 702 / 988k / 29 ms |

Handy (Pixel-7-Nachbildung, Touch), „Sehr niedrig“ / „Niedrig“, Draw Calls (Dreiecke):

| Ort | Sehr niedrig | Niedrig |
|---|---|---|
| Dorfplatz | 270 (975k) | 527 (1534k) |
| Bergviertel | 127 | 209 |
| Wald Start | 195 | 311 |
| Wald tief | 237 | 427 |
| Wüste Start | 181 | 324 |
| Oase | 136 | 269 |
| Alm | 144 | 281 |
| Tannenwald | 163 | 340 |

Keine Fehler.

Vergleich zur ersten Runde:
- Dorfplatz Handy: 287 → 270 („Sehr niedrig“), 536 → 527 („Niedrig“). Die neue Viertel-Deko kostet also nichts zusätzlich: Bäume sind Instanzen, Kleinteile werden zusammengefasst.
- Die Dreiecke auf dem Dorfplatz sind gestiegen (feinere Figuren, Brunnen, Linde).

**Einschätzung 30 FPS auf dem Handy (Niedrig):**
- In den Gebieten liegt „Niedrig“ bei 270–430 Draw Calls; das sollte auf Mittelklasse-Handys für 30 FPS reichen.
- Der Dorfplatz bleibt mit 527 Draw Calls und 1,5 Mio. Dreiecken der schwerste Ort. Auf schwachen Handys schaltet die Auto-Grafik dort auf „Sehr niedrig“ (270).
- Das muss noch auf einem echten Handy bestätigt werden.

**Selbstkritik**
- Das Dorf ist bei den Dreiecken der teuerste Ort; wenn es auf echten Handys ruckelt, wären der nächste Schritt eine eigene LOD-Stufe für Bewohner und Linde und weniger Gras auf „Niedrig“.
- Im Software-Renderer kann der erste Sprung in einen neuen Dorfteil einen leeren Screenshot liefern (Shader werden übersetzt). Im Spiel selbst fällt das nur als kurzes Stocken auf, wenn überhaupt.
- Die Waffen-Verfeinerung ist bewusst dezent: Formen und Farben waren freigegeben, nur Lesbarkeit und Kanten wurden verbessert.
- Die Pfützen sind in voller Sonne noch etwas hellblau.

## Schritt 8 – Regionswaffen verfeinert ⏸

- `blender/build_region_weapons.py`:
  - **Stäbe** (Zauberstab, Naturstab) aller Regionen: Kopf 45 % größer, Schaft 15 % kräftiger, mit weichem Übergang (`HEAD_SCALE`, `_scale_head`). Liest sich aus der Spielkamera besser.
  - **Bögen**: Wurfarme etwa 30 % dicker.
  - **Klingen der Stufe 0**: neue Metalle `ironBlade` / `frostBlade` (palette.js, in `METALS` von Gear.js und itemkit.py). Geschliffen hell statt fast schwarz; betrifft Wald- und Wüstenschwert, Frostschwert und Frost-Doppelaxt.
  - **Wald-Axt**: Steinkeil 50 % dicker, Bernstein-Ader sitzt außen.
  - **Frost-Köcher**: dunkles Leder (ab Stufe 2 dunkler Pelz) mit Schneehasen-Pelzkragen statt hellem Stoff.
- 96 Regionsmodelle neu exportiert, Icons neu gerendert (198 im Atlas).
- Boss-Waffen unverändert (schon freigegeben).
- **Test**: alter Spielstand, Dorf, drei Regionen, Beute und Händler: „errors [] count 0“, kein Gegenstand ohne Icon.

## Schritt 7 – Dorf (Teil 4: Viertel)

- **Neue Blender-Datei** `blender/build_viertel.py` → `assets/models/viertel.glb` (+ `viertel_lod.glb`):
  - Waldviertel: Birke, Baumstumpf, Farne, Bank aus Stamm, Holzstapel, Pilze, Vogelhaus, Moosfels
  - Wüstenviertel: Palme (9 hängende Wedel aus Fiederblättern), Sonnensegel mit Teppich, Krüge, Teppichgestell, Agave, Sandsteine, Wüstenlaterne mit Licht
  - Bergviertel: verschneite Tanne, Schneefels, Schlitten, Steinmann, Skiständer
- **Zahlen** in `src/data/quarterDecor.js` (`QUARTER_DECOR`, `QUARTER_DECOR_GAP`): Art, Anzahl, Mindestanzahl, Abstand, Größe, Farben je Viertel; auch Süd- und Westviertel bekommen etwas Deko.
- **Verteilung** in `src/systems/QuarterDecor.js`: fester Zufall (immer gleich), hält Abstand zu Bauplätzen, Wegen, Bach, Ständen, Gebäuden, Hindernissen und zueinander.
  - Bäume (Birken, Palmen, Schneetannen) kommen in das normale Baumsystem: Instanzen, Durchsicht-Effekt, Kollision.
  - Die Menge richtet sich nach der Grafikstufe (wie Gras), mit Mindestanzahl auf „Sehr niedrig“.
- **Innenräume** wurden schon in Teil 2 verfeinert und sind unverändert.
- **Test**:
  - Neues Spiel (Hoch / Sehr niedrig) und alter Spielstand: keine Fehler.
  - Regression „errors [] count 0“.
  - Im Software-Renderer des Tests kann der allererste Sprung ins Bergviertel einen leeren Screenshot liefern: Shader werden übersetzt, die Zeichenfläche ist gerade geleert. Das war schon vor diesem Schritt so. Das Spiel zeichnet dabei durchgehend weiter (Bild-für-Bild-Messung).

## Schritt 7 – Dorf (Teil 3: Dorfplatz verfeinert) ⏸
Weiterer Durchgang über den Dorfplatz (Aufbau, Händler und Quests unverändert):
- **Brunnen neu** (`build_village.py → fountain`, einzeln bauen mit `ONLY=fountain`): zweistufiger Sockel aus Platten,
  Beckenwand aus behauenen Quadern in zwei versetzten Lagen, überstehende Decksteine mit Tropfkante, Moos in den Fugen und
  am Fuß, Blüten in Ritzen; Säule mit Ringen und vier Wasserspeiern (Masken mit Bronzerohr), Muschelschale mit gewelltem
  Rand, Seerosenblätter mit Blüte, Holzeimer auf dem Rand. Gleiche Grundfläche und Wasserhöhen wie vorher.
- **Wasser:** Strahlen im Bogen aus den Speiern ins Becken, Tropfen vom Schalenrand, Spritzer, wo die Strahlen auftreffen
  (`villageLife.js → FOUNTAIN_FX`). Kein Brunnengeräusch.
- **Pfützen** (Platz und Wagenspuren, `Materials.js → puddleMaterial`, Werte `village.js → PLAZA_LOOK`): spiegeln Himmel
  und ziehende Wolkenschlieren, kleine Wellenringe von Tropfen, Glitzern; Schatten fallen weiter darauf.
- **Markt:** dritter Stand (Bäcker und Käse: Brotkörbe, Hefezöpfe, Käseräder, Honiggläser, Brezelstange, Mehlsäcke),
  Warenlager mit Säcken, Apfelkörben und Kiste, Handkarren mit Heu und Kohl, drei Blumenkästen (`build_props.py`).
- **Händler** hinter den drei Ständen schauen zum Platz und rufen/winken ab und zu (`VILLAGERS work: 'sell'`, `SELLER_CALL`).
- **Tauben** picken an zwei Stellen auf dem Platz und fliegen auf, wenn man kommt.
- **Dorflinde:** Krone aus 54 kleineren Laubbüscheln in vier Grüntönen (oben sonnig, unten schattig) statt weniger großer Klumpen.
- Getestet: „Hoch“ und „Sehr niedrig“ ohne Fehler. Vorher/Nachher: Dorfplatz gesamt, nah, Ost- und Westseite.

## Schritt 6 – Tiere (Teil 4: alle anderen Tiere verfeinert)
- **Alle 21 Baukasten-Tiere** (blender/animal_kit.py) neu gebaut, volle und schlanke Fassung.
- **Weiche Fellfarben:** `paint()` setzt Fell, Gefieder und Haut als Vertex-Farbe (je Punkt Mittelwert der
  anliegenden Flächen, nach Fläche gewichtet): Kanten laufen weich aus, schmale Abzeichen (Blesse, Katzenstreifen,
  Kuhflecken) bleiben erhalten. Nase, Hufe, Krallen, Euter, Hörner bleiben eigene Materialien.
- **Greifvögel und Eule:** Tropfenflecken auf der Brust statt feiner Streifen, die beim Weichzeichnen verschwanden.
- **Augen:** kleinerer Glanzpunkt. **Ohren:** innen weniger blass (`earInner`).
- **Fell-Shader** (AnimalDetail.js) für alle Tiere eingeschaltet (`fur: true` in models.js). Gefieder bekommt
  feine Federstriche, die Eidechse nur weiche Farben (Haut ohne Fellstriche, `FUR_TYPES`).

## Schritt 6 – Tiere (Teil 3: Reh + Hirsch verfeinert) ⏸
- **Fellfarben weich:** Zonen (dunkler Rücken, heller Bauch/Kehle/Kinn, Spiegel, dunkle Schnauze, Augenring,
  Beine unten) als Vertex-Farben mit weichen Übergängen statt harter Materialgrenzen je Fläche
  (`paint_body` in blender/build_animals.py; Models.js mergeGroup multipliziert Vertex- × Materialfarbe).
- **Kopf:** runderer Schädel mit Stirn, Kinn, tieferer Kiefer; größere Augen mit Oberlid und kleinem Glanzpunkt;
  glänzender Nasenspiegel mit Nasenlöchern; tiefere, löffelförmige Ohren mit dunkler Spitze.
- **Geweih:** knotige Rose am Ansatz, dunklere Stange unten, runder (8 statt 6 Seiten).
- **Fell-Shader (neu, src/systems/AnimalDetail.js):** feine Fellstriche in Wuchsrichtung (Kopf → Schwanz, an den
  Flanken nach unten), ab Grafikstufe „Mittel“ mit Lichtbrechung; Fellwirbel, Bauch dunkler, weicher Glanz quer
  zum Strich, helle Fellkante im Gegenlicht, feucht glänzende Nase, Rillen/Perlung am Geweih.
  Werte: `FUR` und `FUR_TYPES` in src/data/animals.js; eingeschaltet je Modell mit `fur: true` (models.js).
  „Sehr niedrig“: nur Farben.
- **Handy (LOD):** Reh 3 674, Hirsch 4 976 Dreiecke (Ohren/Augen in der schlanken Fassung vereinfacht).
- Galerie: neue Ansicht `kopf` (Nahaufnahme des Kopfes) in `?galerie=tiere`.

## Schritt 6 – Tiere (Teil 1: Reh + Hirsch)

- **`blender/build_animals.py`** (neu): Tiere aus Metaball-Formen statt Kisten, also Brustkorb, Bauch,
  Keule, Widerrist, Schulter und Hals als weich verschmolzene Muskeln. Schlanke Beine mit Gelenken
  (Ellbogen, Vorderfußwurzel, Sprunggelenk, Fesseln), dazu Hufe, Nase, Augen mit Glanzpunkt, schalenförmige
  Ohren mit Innenfarbe sowie Fellzonen (heller Spiegel, Bauch, Kehle, dunkler Rückenstreifen).
  - Der Hirsch hat ein verzweigtes Geweih mit hellen Enden, eine Halsmähne (Fellkarten) und ist größer und kräftiger.
  - Skelett mit 30 Knochen: Ohren und Schwanz bewegen sich mit.
  - 9 Animationen: Idle, IdleLook, IdleShift, Graze, Alert, Walk (Viertakt), Trot, Run (Galopp) und Jump.
  - Aufruf: `python blender/build_animals.py reh,hirsch`. Mit `HERO_LOD=1` entsteht `tier_<id>_lod.glb` (etwa 3000 statt 8000 Dreiecke).
- **`src/data/animals.js`** (neu): Tierliste mit Modell, Gebiet und Animationen, Kontur sowie die Reh-Werte `DEER`
  (Hirschanteil, Tempo, Schreckzeit, Grasen).
- **`src/systems/Animals.js`** (neu): `createAnimal(id)` baut ein Tier mit Kontur und Schatten.
- **ForestLife**: Rehe und Hirsche bewegen sich jetzt mit Skelett und Animationen. Sie grasen, schauen sich um
  und gehen umher. Kommt Gefahr, schrecken sie auf (Kopf hoch), springen ab und fliehen im Galopp.
  Das alte Verhalten mit festen Teilen bleibt als Rückfall, falls das Modell fehlt.
- **Tier-Galerie** `?galerie=tiere` (`src/debug/AnimalGallery.js`): alle Tiere mit der Spielfigur als Maßstab.
  - Ansichten: Reihe, Nahaufnahme ¾ und Seite. Mit ↑/↓ wechselt man die Animation.
  - In der Konsole: `__tiere.show('hirsch','run','seite')`, `__tiere.freeze(0.3)`.

## Schritt 6 – Tiere (Teil 2: alle Tiere)

- **`blender/animal_kit.py`** (neu): ein Baukasten für alle weiteren Tiere. Er enthält:
  - Metaball-Körper mit Muskeln.
  - Mal-Regeln für Fellzonen.
  - Fellkarten an Hals, Rücken und Schwanz.
  - Augen mit Glanzpunkt (je nach Tier mit Iris und Schlitzpupille).
  - Bewegliche Ohren, Krallen und Zehen.
  - Ein Skelett mit Bein-IK: Pfoten bleiben beim Sitzen und Liegen am Boden.

  Aufruf wie bisher: `python blender/build_animals.py fuchs,wolf,…`.
  Familien und ihre Animationen:
  - Vierbeiner (Fuchs, Wolf, Katze, Steinbock): Idle, Umschauen, Ohr/Schwanz, Grasen/Schnuppern, Schreck,
    Gehen, Traben, Galopp, Sprung. Dazu Sitzen, Liegen, Schlafen, Mäusesprung und Biss, beim Wolf auch Heulen.
  - Hasen (Kaninchen, Präriehase, Schneehase): Hoppeln, Rennen, Männchen, Mümmeln, Schreck, Sprung.
  - Nager (Eichhörnchen, Murmeltier, Präriehund): Männchen, Fressen mit den Pfoten, Warnruf, Rennen, Klettern.
  - Eidechse: gespreizte Beine, S-Schwung beim Laufen, Liegestütze.
  - Vögel (Singvogel, Eule, Falke, Adler, Schneehuhn, Huhn):
    - Flügel aus einzelnen Federn (Hand- und Armschwingen, Deckfedern) und ein Schwanzfächer.
    - Am Boden sind die Flügel angelegt, im Flug gespreizt.
    - Animationen: Picken, Hüpfen, Gehen/Rennen, Putzen, ruckartiges Umschauen (Eule bis 150°),
      Auffliegen, Flügelschlag, Gleiten, Flattern.
- Jedes Tier hat eine schlanke Handy-Fassung (`tier_<id>_lod.glb`).
- **`src/data/animals.js`**: alle 19 Tiere mit Gebiet, Animationen, Ruhe-Abwechslung (`idles`) und Schrittlänge
  (`stride`, damit die Beine zum Tempo passen). Die Maßstäbe stehen in `models.js`.
- **`src/systems/Animals.js`**:
  - `animalPart()` baut ein Tier für die Lebens-Systeme.
  - `driveAnimal()` wählt die Animation nach Zustand und Tempo (stehen, gehen, traben, rennen) und wechselt in
    Ruhe zwischen Umschauen, Grasen, Sitzen und so weiter.
- **Eingebaut** (die alten Modelle bleiben als Rückfall, falls ein Modell fehlt):
  - Funkelwald: Kaninchen, Eichhörnchen (klettert), Singvogel-Schwärme (picken, fliegen auf, gleiten),
    neu auch ein Fuchs und eine Eule.
  - Glutsand-Weiten: Eidechse, Präriehase, kreisender Falke, Präriehund am Bau.
  - Frostzinnen: Schneehase, Fuchs (Mäusesprung), Murmeltier, Steinbock, Schneehühner, Adler.
  - Dorf: Hühner und die Katze auf Oma Lindes Bank, die schläft und den Kopf hebt, wenn man näher kommt.
  - Druidin: Der Tierfreund-Wolf ist jetzt der organische Wolf mit Leuchtblättern. Er läuft, rennt und beißt
    mit eigenen Animationen. Sein Modell wird für die Druidin vorab geladen.
- **Tier-Galerie**: Die Reihe zeigt die Tiere des Gebiets, in dem das gewählte Tier lebt.
  Vögel schweben beim Fliegen und Gleiten in der Luft.

## 7. Dorf Sonnental – Teil 2: ganzes Dorf ⏸
- Hausbaukasten (blender/kit.py): Sockel aus einzelnen Bruchsteinen mit Moos, Fachwerkbalken in wechselnden Holztönen mit Maserung,
  einzelne Dachziegel (versetzt, leicht schief) mit Moos und geflickten Stellen, Regenrinnen + Fallrohr, schiefe Fensterläden,
  Efeu an Wänden, verwitterter Putz (Feuchte am Sockel), Ruß über Esse und Schornstein der Schmiede.
  Alle Häuser (Dorfkern, Wald-/Wüsten-/Bergviertel) neu gebaut; 15–31 Tsd. Dreiecke je Haus.
  Handy-Fassung: `HERO_LOD=1` baut `*_lod.glb` ohne Einzelteile (5–13 Tsd.), genutzt auf „Sehr niedrig“/„Niedrig“ (models.js lodFile).
- Wege (src/systems/VillagePaths.js, Werte village.js PATH_LOOK): Hauptwege (Nord, Süd, Wald- und Wüstenviertel) aus einzelnen
  Pflastersteinen (eine InstancedMesh), ausgefranste Ränder mit Moos, dunkle Fugen-Erde; Erdwege mit Wagenspuren und Pfützen;
  Erdwege-Farbe im Dorf weniger orange (areas.js ground).
- Umgebung (blender/build_dorfland.py → dorfland.glb + _lod; Plätze in src/data/villageCountry.js, Logik src/systems/VillageCountry.js):
  Windmühle mit drehenden Flügeln und Weizenfeldern, Vogelscheuche, Heuhaufen; eingezäunte Kuhweide mit Tränke und Gatter;
  Pferdekoppel mit Unterstand (Sattel, Trog, Laterne); Obstwiese (Apfel-, Birnbäume, Bienenkörbe, Beeren); Gemüse- und Kräuterbeete;
  Holzstapel, Hecken. Je Gegend und Material zusammengefügt (wenige Draw-Calls), Zäune und Gebäude mit Kollision, keine Zufallsbäume darin.
- Tiere (blender/animal_kit.py: Kuh, Pferd, Hund, Gans): Kühe grasen und schlendern, Pferde in der Koppel, Gänse im Gänsemarsch
  (weichen aus und schnattern), Hofhund steht auf und begleitet die Figur, Katzen sitzen/liegen und schnurren, Vögel auf den Dachfirsten
  fliegen auf und kommen zurück, mehr Schmetterlinge über Gärten und Wiesen. Laute nach Entfernung (Muhen, Wiehern, Schnauben, Bellen, Schnattern).
- Bewohner (npcs.json: Marga, Hinrich, Erna, Oskar, Rosa, Ole, Ida, Finn): Tagesabläufe mit Stationen (Markt einkaufen, Arbeit im
  Garten und Stall, Pausen, Gesprächsgruppen, die sich zueinander drehen und gestikulieren), winken beim Vorbeigehen; Kinder spielen Fangen.
- Geräusche: Marktgemurmel nahe den Ständen, Glocke (3 Schläge), leiser Wind mit Böen. Kaminrauch im Abendlicht warm getönt.
- Grün an Kanten: Grasbüschel, Blumen und kleine Büsche an Wegrändern, Hauswänden (Lücke vor Türen) und Zäunen (EDGE_GREEN).
- Getestet: Hoch und Sehr niedrig ohne Fehler.
- Innenräume (blender/build_interiors.py → room(), auch für Viertel-Häuser aus build_settlement/build_bergviertel neu gebaut):
  Dielen in versetzten Längen mit Nagelköpfen, unregelmäßige Steinplatten mit Fugen und Moos, Holzvertäfelung mit Leiste,
  Fußleisten, Fachwerk-Ständer und Streben an den Seitenwänden, Deckenbalken-Köpfe, Putzflecken, Fußabtreter.
  Kleinkram: Feuerholz am Kamin, Ruß und Schürhaken, Vorhänge, Pfannen an Haken, Körbe, Säcke, Besen, Töpfe, Bilder,
  Kräuterbündel; Schmiede mit Amboss und Löschfass, Lagerhaus mit Fenster und Heugabel, Bücherstapel bei Oma Linde.
  Licht (src/systems/Interior.js, Werte interiors.js INTERIOR_LIGHT): leuchtende Fenster mit Abendsonnen-Strahl, Lichtfleck
  am Boden und tanzendem Staub; weicher Schein um Lampen, Kerzen und Kamin; wärmere, kräftigere Lampen, dunklere Ecken.

## 7. Dorf Sonnental (Teil 1: Dorfplatz ⏸)

Aufbau, Gebäude, Händler und Quests bleiben gleich. Zuerst der Dorfplatz als Muster für das ganze Dorf:

- **Pflaster aus einzelnen Steinen** (`blender/build_dorfplatz.py` → `assets/models/dorfplatz.glb`, Handy:
  `dorfplatz_lod.glb` mit flachen Steinen): Ringe um den Brunnen („Bogenpflaster“), jeder Stein mit abgerundeten
  Ecken, leicht schief verlegt und eigener Farbe; ausgetretene, hellere Laufspuren zu Häusern, Portal und Brücke;
  Moos und Gras in den Fugen (am Rand und unter der Linde mehr); Pfützen in Mulden mit nassen, dunkleren Steinen
  drumherum; Randsteine und Grasbüschel mit kleinen Blüten am Rand. Werte oben in der Datei (`PLATZ`), Aussehen der
  Pfützen in `src/data/village.js → PLAZA_LOOK`. Gras der Wiese wächst jetzt bis an die Randsteine.
- **Dorflinde mit Rundbank** am Nordwestrand des Platzes (`build_props.py → linde`): dicker Stamm mit Rinde und
  Wurzelanläufen, ausladende Krone, Blumen zwischen den Wurzeln. Bewohner Jakob läuft um sie herum.
- **Marktstände voller Waren:** Obststand mit schrägen Auslagen (Äpfel, Birnen, Pflaumen, Kohl), Möhrenbund, Waage,
  Zwiebelzöpfe unter dem Dach, Kürbisse, Kartoffelkörbe, Kreidetafel; Stoff- und Töpferstand mit gestapelten
  Stoffballen, Krügen, Kräuterbündeln und Bändern, Teppichrolle und Körben.
- **Bänke mit Lehne und Armlehnen**, **Blumenkübel** daneben.
- **Wimpelketten an hohen Masten** (hängen ab ~4,4 m, tiefster Punkt ~3,7 m); die Kette im Süden (immer im
  Vordergrund) ist weg, eine neue führt von der Linde zur Laterne im Osten.
- **Licht der goldenen Stunde** (`src/data/lighting.js → dorf`): tiefe warme Sonne, goldener Dunst in der Ferne,
  Lichtstrahlen, Staub im Licht, Kantenlicht. Eigene Stimmung je Viertel: `dorfwald` (Lichtflecken unter Bäumen,
  Dunst), `dorfwueste` (heller, wärmer, harte Schatten), `dorfberg` (kühler, bläulich) – beim Gehen weich überblendet
  (`village.js → villageMoodAt`). In Innenräumen ist die Dorf-Stimmung aus.

## 8. Regionswaffen + Boss-Waffen ✅
- `blender/build_region_weapons.py`: 3 Regionen (wald, wueste, frost) × 8 Typen (Schwert, Schild, Bogen, Köcher, Zauberstab, Naturstab, Streitkolben, Axt) × 4 Stufen = 96 Modelle, dazu 3 Boss-Waffen (Kribbelbeins Fangzahn, Glutstachel, Splitter des Gletscherherzens). Dateien: `assets/models/weapons/<region>_<typ>_<stufe>.glb`, `boss_*_sword.glb` (zusammen ca. 5 MB, 640–1700 Dreiecke je Modell).
- Schwebende Teile (Sporen, Eissplitter, Sonnenstein) als eigene `float_…`-Objekte, wie bei den bisherigen Waffen.
- Neue Item-Farben in `palette.js` (Rinde, Ranken, Spinnenseide, Kupfer, Chitin, Froststahl, Gletschereis, Horn, glowSun/Spore/Venom/Frost); Eis glatt mit leichtem Eigenleuchten.
- Überarbeitung nach Rückmeldung: Äxte je Region mit eigener Form (Wald: Steinkeil auf krummem Ast, Wüste: Mondsichel an zwei Stegen, Frost: Eis-Doppelaxt); je Boss eine zweite legendäre Waffe (Netzweberin – Bogen, Panzer des Sandtyrannen – Schild, Herz des ewigen Winters – Zauberstab); Glutstachel mit gerader Speerspitze statt Zipfel.
- Modelle freigegeben („Passt weiter“).
- **Daten** (`src/data/items.js`): `REGIONS` (Gebiet, Element, Boss), `REGION_ELEMENT` (eingebautes Element je Stufe: +6/9/14/20 % Zusatzschaden, 4/7/12/20 % Wirkung), `REGION_SHARE` (40 % der Waffen/Schilde/Köcher als Beute in der Region, 55 % beim Händler der Region), `BOSS_WEAPONS` (erster Sieg sicher, danach 30 %, 70 % zur eigenen Klasse), `BOSS_EFFECTS`. 96 Regions-Typen mit Feld `region` und eigenen Namen (z. B. Wurzelschwert, Mondsichel, Gletscherfaust) + 6 Boss-Waffen mit festem Effekt. Rüstung kann später genauso mit `region` ergänzt werden (`itemTypesFor` fällt ohne Regionsware auf die normalen Typen zurück).
- **Element**: Regionswaffen tragen Natur (Wald), Feuer (Wüste) oder Frost (Frost) – wirkt wie die Element-Knoten (Zusatzschaden + Wirkungs-Chance), Waffenspur in Elementfarbe. Regionsköcher ab magisch: Rankenpfeile (neu, Natur), Feuer- bzw. Frostpfeile.
- **Boss-Effekte**: Fangzahn/Netzweberin (Netz: verlangsamt + Gift), Glutstachel (30 % Gift-Explosion), Panzer des Sandtyrannen (Blocken verspritzt Gift), Splitter/Herz des ewigen Winters (Krit → Kristall-Nova, friert ein). Zufällige Legendäre bekommen diese Effekte nie.
- **Aura** (`src/systems/RegionAura.js`, Werte `vfx.js → REGION_FX`): Blätter + Sporen (Wald), Hitzeflimmern + Glutfunken (Wüste), Frostnebel + Eisglitzern (Frost); mehr Teilchen je Stufe, legendär/Boss am stärksten. Eigenes Punktesystem mit normaler Mischung (1 Draw Call), damit Nebel auch auf Schnee sichtbar ist; folgt der Partikelmenge der Grafikstufe.
- **Beute** nur in der eigenen Region (Dorf: keine), **Händler**: Samira + Tarek → Wüste, Gunnar → Frost, Jorin → Wald. Boss-Waffen nur vom eigenen Boss (Zähler im Spielstand `lootState.bossWeapons`).
- Waffenfamilie jetzt über `familyOfModel` (Regions-/Boss-Präfix) in Gear, Loot, Anlege-Klang, Bogenhand, Scheide; neue Metalle Kupfer/Froststahl, Eis-Material mit hellem Rand; Tooltip zeigt Element und Region.
- **Icons** neu gerendert (`render_icons.py` kennt die Präfixe), 102 neue Icons im Atlas.

## 9. Abschluss-Test ✅

**Spielstände**
- Alter Spielstand von vor dem Update (Waldläufer „Kiki“, Level 18, 11 Gegenstände, alle Gebiete offen; mit dem damaligen
  Spiel erzeugt und unter dem alten Schlüssel `funkelwald-abenteuer-save-v1` abgelegt): Der Titel zeigt „Weiterspielen –
  Kiki · Waldläufer · Lv 18“. Laden klappt, Level, Klasse, Ausrüstung, Gebiete sind da, alle Gegenstände haben Icons. Nach
  dem Speichern liegt der Stand unter `kaladronien-save-v1` (Version 3). Keine Fehler in der Konsole.
- Neues Spiel mit allen 4 Klassen (Ritter, Zauberin, Waldläufer, Druidin): Start, Startausrüstung, Speichern und Laden ohne Fehler.

**Emojis/Standard-Icons:** `tools/icon_inventory.py --check` → 0 Symbole übrig. Alle `:id:`-Codes im Code stehen in
`iconList.json`, alle 198 Gegenstands-Typen haben ein Icon im Atlas.

**Durchlauf:** Dorf (Dorfplatz, Bergviertel, Dorfrand), Funkelwald, Glutsand-Weiten, Frostzinnen, ohne Fehler.
- Regionsbeute: je 60 seltene Gegner-Funde → Wald 9, Wüste 10, Frost 5 Regionsgegenstände, immer nur die eigene Region.
- Kaufen: Jorin (Wald, Rankenbogen), Samira (Wüste, Wüstenbogen der Stärke) gekauft, gespeichert, nach dem Laden noch da.
- **Gefunden + behoben:** Gunnar hatte in einem Lauf zufällig keine einzige Frost-Waffe (etwa 4 % Pech). Jetzt hat jeder
  Regionshändler mindestens eine Regionswaffe (`REGION_SHARE.shopMin` in `items.js`; 300 Testläden je Händler: 0 ohne).
- **Gefunden + behoben:** Die Gegenstands-Info im Inventar und Laden war abgeschnitten (nur Name und „Benötigt Level“
  sichtbar). Das HUD ist auf 16:9-Bildschirmen immer ~720 Pixel hoch, da blieb unter dem Rucksack nur Platz für drei
  Zeilen. Jetzt kleineres Bild, Werte zweispaltig, der Rest scrollbar (`style.css`, `@container (max-height: 860px)`).

**Leistung – gefunden + behoben:** Das neue Dorf war auf „Niedrig“ bei ~950 Draw Calls (vor dem Update 311 auf „Sehr
niedrig“). Ursache: 657 Teile warfen echte Schatten, darunter 88 Augen/Pupillen, Hühner-Füße, Tassen, Laternenbügel.
Neu: `src/systems/DetailBudget.js` mit Werten je Stufe in `graphics.js`:
`shadowMinSize` (nur Teile ab 0,6 / 0,6 / 0,3 / 0,15 / 0 m Radius werfen Schatten, Augen nie), `outlineMinSize`
(Kontur nur um Teile ab 0,45 / 0,3 m auf den zwei niedrigen Stufen), `eyeGlints` (Lichtpunkte in Augen erst ab „Mittel“).
Dorfplatz „Niedrig“ 957 → 677 Draw Calls, „Sehr niedrig“ 557 → 434, „Mittel“ 1072 → 857.

Messung (`perf9.cjs`): Software-Grafik (SwiftShader) im Container, 1280 × 720, Regionswaffe angelegt.
Werte: Draw Calls / Dreiecke / Bildzeit. **Echte FPS lassen sich hier nicht messen** (keine Grafikkarte, die CPU zeichnet).
Die Bildzeit zeigt nur das Verhältnis der Stufen; die Logik (Spiel ohne Zeichnen) braucht überall 2–5 ms.

| Ort | Sehr niedrig | Niedrig | Mittel | Hoch | Ultra |
|---|---|---|---|---|---|
| Dorfplatz | 434 / 1072k / 20 ms | 677 / 1576k / 30 ms | 857 / 1761k / 46 ms | 976 / 1928k / 67 ms | 1018 / 1985k / 58 ms |
| Bergviertel | 199 / 607k / 14 ms | 277 / 883k / 20 ms | 410 / 974k / 23 ms | 478 / 1053k / 40 ms | 493 / 1069k / 39 ms |
| Wald Start | 239 / 391k / 9 ms | 371 / 605k / 15 ms | 482 / 753k / 18 ms | 547 / 936k / 34 ms | 563 / 1168k / 45 ms |
| Wald tief | 409 / 347k / 14 ms | 627 / 568k / 20 ms | 971 / 734k / 27 ms | 1090 / 891k / 44 ms | 1100 / 992k / 49 ms |
| Wüste Start | 233 / 352k / 17 ms | 366 / 622k / 14 ms | 487 / 819k / 18 ms | 567 / 961k / 51 ms | 587 / 1178k / 35 ms |
| Oase | 228 / 369k / 10 ms | 357 / 582k / 12 ms | 543 / 817k / 20 ms | 629 / 972k / 33 ms | 679 / 1121k / 42 ms |
| Alm | 223 / 527k / 15 ms | 338 / 615k / 20 ms | 454 / 652k / 26 ms | 548 / 702k / 47 ms | 577 / 841k / 61 ms |
| Tannenwald | 246 / 560k / 15 ms | 419 / 715k / 16 ms | 514 / 789k / 21 ms | 592 / 860k / 39 ms | 619 / 1021k / 37 ms |

Handy (Pixel-7-Nachbildung, Touch, kleiner Bildschirm) – „Sehr niedrig“ / „Niedrig“ (Draw Calls / Dreiecke):
Dorfplatz 287 / 819k · 536 / 1298k, Bergviertel 149 · 229, Wald Start 190 · 315, Wald tief 174 · 351,
Wüste Start 156 · 294, Oase 133 · 276, Alm 142 · 262, Tannenwald 180 · 375. Keine Fehler.

Einschätzung 30 FPS auf dem Handy: In den drei Gebieten liegt „Niedrig“ bei 260–380 Draw Calls; das schaffen
Mittelklasse-Handys erfahrungsgemäß mit 30+ FPS (vergleichbar mit den Werten aus den letzten Abschlusstests).
Das Dorf bleibt der schwerste Ort (536 Draw Calls, 1,3 Mio. Dreiecke auf dem Handy) – auf schwachen Handys kann es dort
knapp werden; die Auto-Grafik schaltet dann selbst auf „Sehr niedrig“ (287 Draw Calls). Bitte einmal auf einem echten
Handy gegenprüfen.

**Selbstkritik**
- Das Dorf ist mit dem Grafik-Push deutlich teurer geworden als die Gebiete. Die Schatten-Ersparnis hilft, aber es sind
  noch viele Einzelteile (Bewohner, Tiere, Marktkram je mit eigener Kontur). Nächster Hebel: Kleinkram im Dorf je
  Viertel zusammenfügen und weit entfernte Tiere/Bewohner auf den niedrigen Stufen ausblenden.
- Echte FPS konnte ich nicht messen, nur Draw Calls, Dreiecke und Bildzeit mit Software-Grafik. Ein Test auf einem
  echten Handy fehlt.
- Die Gegenstands-Info hätte schon in Schritt 3/8 auffallen müssen. Mit Controller lässt sich der scrollbare Rest noch
  nicht erreichen; besser wäre ein größeres Info-Feld (kleinere Rucksack-Felder auf 720-Pixel-Höhe).
- Regionsware gibt es bisher nur für Waffen, Schilde und Köcher, nicht für Rüstungen (vorbereitet, aber nicht gebaut).
- Rare Regionswaffen tragen weiter zufällige Vorsilben („Drachen-Bernsteinklinge“); nur die legendären behalten ihren Namen.
- Der Test lief mit Skripten (Teleport, gezielte Käufe), nicht als komplettes Durchspielen mit Kämpfen und Bossen.

## 9b. Dorf weiter optimiert ✅
Nach dem Abschluss-Test war das Dorf der schwerste Ort. Drei weitere Hebel:
- **Eine Kontur für die ganze Deko:** Dorf-Deko und Umgebung waren schon je Material zusammengefügt, aber jedes Material hatte
  eine eigene Konturhülle (~50 Zeichenaufrufe). Neu `addMergedOutline` in `Materials.js`: eine Hülle für alle festen
  Deko-Teile (VillageLife) bzw. je Gegend (VillageCountry). Aussehen gleich.
- **Ferne Tiere und Bewohner** (Weidetiere, Gänse, Dachvögel, Dorfbewohner mit Tagesablauf) werden ab `detailDistance`
  (graphics.js: 36 / 36 / 50 / 80 m / nie) weder gezeichnet noch animiert – spart auch Rechenzeit. Der obere Bildrand
  liegt etwa 28 m (PC) bis 33 m (Handy quer) entfernt, darum fällt das Ausblenden nicht auf.
- **Schattenbereich:** liegt jetzt `SHADOW_AHEAD` = 3 m in Blickrichtung vor der Figur (die Kamera sieht hinter der Figur
  nur ~13 m, vor ihr bis ~28 m) und ist auf den niedrigen Stufen etwas kleiner (`shadowSpan` 18 statt 19 m).

Draw Calls Dorfplatz (Software-Grafik, 1280 × 720) – vor Schritt 9 → nach Schritt 9 → jetzt:
„Sehr niedrig“ 557 → 434 → 355 · „Niedrig“ 957 → 677 → ~580 · „Mittel“ 1072 → 857 → 770 · „Hoch“ 976 → 911 · „Ultra“ 1018 → 953.
Handy (Pixel-7-Nachbildung) Dorfplatz: „Sehr niedrig“ 287 → 231, „Niedrig“ 536 → ~460; Bergviertel 149 → 120 / 229 → 188.
Gebiete auf „Niedrig“: Wald tief 627 → 441, Wüste 360–370, Alm 309, Tannenwald 420–450 (Zufallsschwankung durch Tiere).
Keine Fehler in allen Läufen.

Offen: Häuser behalten je eine eigene Kontur (Türen und Baustufen bewegen sich), der Boden des Dorfs hat 172 000 Dreiecke
(ein Zeichenaufruf, für Handys unkritisch). Echte FPS auf einem Handy bitte weiter gegenprüfen.


## 9c. Dorf fürs Handy optimiert ✅
Ziel: weniger Zeichenaufrufe im Dorf auf „Niedrig“ / „Sehr niedrig“, ohne dass sich das Aussehen ändert.
- **Material-Kopien zusammengefasst:** Die Deko-Teile aus Blender bringen gleich aussehende Material-Kopien mit
  (`woodDark`, `woodDark.001` …). Bisher wurde je Kopie ein eigenes Mesh gezeichnet (z. B. 14× dunkles Holz).
  Neu fassen `VillageLife` und `VillageCountry` nach Aussehen zusammen (`matLook` + `geoLook` in `Materials.js`). Gelingt
  das Zusammenfügen nicht, bleibt jede Geometrie einzeln (`mergeOrKeep`), damit nie etwas verschwindet. Geprüft:
  Vorher und nachher hat die Deko genau dieselbe Geometrie (263 674 Eckpunkte, je Material gleich). Das ist der größte
  Hebel und wirkt auf allen Stufen.
- **Unsichtbares nicht mehr zeichnen:** Stärkungs-Aura (Ring unter der Figur) und alter Schwung-Bogen hatten nur
  Deckkraft 0, wurden aber bei jeder Figur und jedem Bewohner gezeichnet. Jetzt `visible = false`, bis sie gebraucht werden
  (`PlayerModel.js`, `Player.js`).
- **Konturen in der Ferne:** neue Einstellung `outlineDistance` (graphics.js: 12 / 16 m auf „Sehr niedrig“ / „Niedrig“,
  sonst nie). Kleine Teile (Figuren, Tiere, Werkzeug, Radius bis 2,5 m) weiter weg vom Helden zeichnen ohne Kontur.
  Auf dem Handy-Bildschirm sieht man den Rand dort ohnehin kaum. Häuser behalten ihre Kontur (`DetailBudget.js`).

Draw Calls Dorfplatz:

| | vorher | jetzt |
|---|---|---|
| Handy (Pixel-7-Nachbildung) „Sehr niedrig“ | 270 | **191** |
| Handy „Niedrig“ | 527 | **388** |
| PC 1280 × 720 „Sehr niedrig“ | 414 | **267** |
| PC „Niedrig“ | 673 | **491** |
| PC „Mittel“ | ~860 | **696** |
| PC „Hoch“ | ~1010 | **788** |

Handy „Sehr niedrig“ / „Niedrig“ in den anderen Orten: Bergviertel 118 / 204, Wald Start 187 / 312, Wald tief 187 / 367,
Wüste Start 152 / 279, Oase 121 / 268, Alm 132 / 245, Tannenwald 160 / 362. Damit ist das Dorf auf dem Handy nicht mehr
deutlich schwerer als die Gebiete. Regressionstest mit altem Spielstand: keine Fehler, keine fehlenden Icons.

Offen: Die Dreiecke bleiben gleich (Handy „Niedrig“ ~1,5 Mio. inkl. Schatten). Der Dorfboden (172 000 Dreiecke) und die
Pflastersteine ließen sich auf den niedrigen Stufen noch gröber bauen, das würde aber die Fugen und Wegränder sichtbar
vergröbern. Echte FPS auf einem Handy bitte weiter gegenprüfen.

## 9d. Ruckeln bei niedriger Bildrate behoben ✅

Rückmeldung: im Browser ~26 FPS, läuft aber stark stockend.

| Ursache | Änderung |
|---|---|
| Spielschritt war auf 50 ms begrenzt – unter ~25 FPS verlor das Spiel bei jedem langen Bild Zeit, Bewegung wirkte ruckartig | `AUTO_GRAPHICS.maxDt` = 75 ms (src/data/graphics.js) |
| Automatik senkte die Grafikstufe erst, wenn die Auflösung schon ganz unten war, und dann nach 5 s – auf schwachen Geräten bis zu ~20 s Ruckeln je Stufe | deutlich zu langsam (< 36 FPS, 3 s) → sofort eine Stufe tiefer; 3 s Pause nach jedem Wechsel (Shader) |
| Erster Leistungstest durfte nur 2 Stufen senken (Hoch → Niedrig) | `BENCHMARK.rounds` = 3 (bis Sehr niedrig) |
| Selbst gewählte Stufe (Auto aus): keine Hilfe | einmaliger Hinweis „Das Spiel ruckelt – niedrigere Stufe oder Auto wählen“ |
| F3-Anzeige zeigte nur Durchschnitts-FPS | zusätzlich längstes Bild (ms) der letzten Sekunde und ob Auto an ist |

Test (künstlich ~23 FPS): Auto geht in ~16 s von Hoch auf Sehr niedrig; mit Auto aus erscheint der Hinweis. Prozessor-Anteil ohne Zeichnen: gleichmäßig 60 FPS, keine Hänger (alt wie neu). Regression mit altem Spielstand: errors [] count 0.

## 9e. Dorf: Boden und Deko in Kacheln (weniger Dreiecke fürs Handy) ✅

Rückmeldung: Handy 19 FPS. Messung: das Dorf zeichnete auch auf „Sehr niedrig“ fast 1 Mio. Dreiecke, weil große Teile
**ein einziges Stück über das ganze Dorf** waren – die Grafikkarte musste sie jedes Bild komplett verarbeiten, auch was außerhalb des Bildes liegt.

| Teil | vorher | Änderung |
|---|---|---|
| Boden (Terrain.js) | 1 Fläche, ~172 000 Dreiecke | Kacheln à `GROUND_TILE` = 16 m (Normalen/Farben vorher auf der ganzen Fläche → keine Nähte) |
| Kleinteile der Viertel (Settlement.js) | 1 Stück + Kontur, je ~61 000 | je Feld `DECOR_CELL` = 24 m zusammengefügt |
| Dorf-/Land-Deko (VillageLife.js, VillageCountry.js) | je Material 1 Stück | je Feld zusammengefügt |

Handy-Emulation (Pixel 7), Dreiecke / Zeichenaufrufe:

| Ort | Sehr niedrig vorher → nachher | Niedrig vorher → nachher |
|---|---|---|
| Dorfplatz | 973k / 191 → 659k / 223 | 1547k / 388 → 1176k / 460 |
| Bergviertel | 532k / 118 → 239k / 132 | 843k / 204 → 479k / 220 |

Bild vorher/nachher: gleich (Unterschiede nur durch zufällig verteilte Büsche – zwei Läufe mit gleichem Code weichen gleich stark ab).
Regression mit altem Spielstand: errors [] count 0.

Offen: Konturhüllen der Deko (~70k Dreiecke auf Sehr niedrig) und instanzierte Pflanzen auf „Niedrig“ wären die nächsten Posten.

## 9f. Schärferes Bild, kein Flussrauschen ✅

Rückmeldung: „alles sehr verschwommen“, Flussgeräusch stört. Ursache der Unschärfe: bei Ruckeln senkte das Spiel die Auflösung bis **60 %**
(F3-Zeile beim Spieler: „Hoch · 60 % Auflösung · Auto aus“), dazu weichzeichnende Kantenglättung (FXAA) und „Sehr niedrig“ mit 0,75-facher Auflösung.

| Änderung | Datei |
|---|---|
| Auflösung sinkt höchstens auf **85 %** (`AUTO_GRAPHICS.minScale`); reicht das nicht, eine Stufe tiefer – die neue Stufe startet wieder mit 100 % | graphics.js, Game.js |
| Sehr niedrig 0,75 → 1, Niedrig 1 → 1,25 (Bildpunkte je Bildschirmpunkt) | graphics.js |
| Mittel: SMAA statt FXAA (schärfere Kanten) | graphics.js |
| Neues **Nachschärfen** am Ende (`sharpen` je Stufe, ohne helle Säume – bleibt im Bereich der Nachbarpunkte) | PostFX.js |
| Texturfilter je Stufe (`anisotropy` 4/8/16) für alle Texturen, auch schon geladene → Pflaster/Boden in der Ferne nicht verwaschen | PostFX.js |
| Dauer-Rauschen im Dorf („Wind“, klang wie ein Fluss) und Bachrauschen im Wald entfernt; einzelne Böen bleiben | VillageCountry.js, ForestLife.js |

Handy-Emulation (Pixel 7) Dorfplatz: Sehr niedrig 6,5 ms, Niedrig 12 ms, Mittel 16,5 ms je Bild. Regression: errors [] count 0.

## 9g. Klareres Bild und Charme auf schwachen Rechnern ✅

Rückmeldung: „schärfer und flüssig, könnte noch schärfer sein; Grafik für schlechtere Rechner optimieren, ohne Charme zu verlieren“.
Vergleich aller Stufen zeigte: die Unschärfe kam nicht mehr von der Auflösung, sondern von **weichen Effekten über dem ganzen Bild**.

| Änderung | Datei |
|---|---|
| **Wegränder pro Bildpunkt**: Boden speichert Gras- und Wegfarbe + linearen Weg-Anteil, der Shader zieht den Rand auf ~0,4 m zusammen (vorher ~1,5–2 m verwaschen, weil die Farbe nur alle 0,7 m gespeichert war). Werte: `GROUND_PATH_EDGE` | Terrain.js, graphics.js |
| **Wolkenschatten** innen gleichmäßig, nur der Rand weich (vorher ein großer verlaufender Fleck), etwas heller (0,2 → 0,17) | Sky.js |
| **Klarheit** (`CLARITY` in lighting.js): Dunst beginnt 10 m später, Bodennebel ×0,6, Lichtstrahlen ×0,6, Gegenlicht-Schein ×0,55 – goldene Stimmung bleibt | lighting.js, Atmosphere.js |
| **Sehr niedrig**: runde Schatten unter Held, Gegnern und Dorfbewohnern (ein Zeichenaufruf, `BLOB_SHADOWS`) – Figuren schweben nicht mehr | BlobShadows.js, Game.js |
| **Sehr niedrig / Niedrig**: Vignette als Bild-Ebene (kostet die Grafikkarte nichts, `CSS_VIGNETTE`) – gleicher Look wie die hohen Stufen | PostFX.js |

Handy-Emulation (Pixel 7): Sehr niedrig 4–10 ms, Niedrig 7–14 ms je Bild (unverändert). Regression: errors [] count 0.

## 9h. Kein Wegstein im Dorf, Abstand zwischen Objekten ✅

- **Dorf ohne Wegstein:** `dorf` in `src/data/waypoints.js` hat jetzt `hidden: true`. Es gibt keinen Steinbogen
  und kein Kartensymbol mehr. Der Punkt bleibt aber Reiseziel und Aufwachpunkt, alte Spielstände
  (`lastWaypoint: 'dorf'`) laufen also weiter. Ins Dorf reist man über die Reisestation.
- **Abstand beim Verteilen:** neue Werte `PLACEMENT` in `src/data/areas.js`:
  - `gap` 0,7 m Luft zwischen Hindernissen,
  - `treeGap` 0,9 m zwischen Bäumen.
- **`World.isClear(x, z, r, gap)`** prüft gegen alle Hindernisse. Es nutzt ein 4-m-Raster, das sich selbst
  nachführt, und kostet deshalb fast nichts. Diese Stellen fragen es jetzt ab:
  - Baumverteilung (`_randomSpot`),
  - Funkelwald-Bäume und Unterholz (ForestDetail),
  - Wüstenpflanzen (DesertDetail, Glutsand-Flora),
  - Frostzinnen-Flora,
  - Waldbauten (ForestBuilder).
- **Prüfung:** Messung aller Überschneidungen verschiedener Objekte. Gewollte Ketten wie Wände, Schluchtränder
  und liegende Stämme zählen nicht mit. Gefunden wurde unter anderem eine Gletscherspalte, die mitten durch
  die Westliche Eishöhle lief. Die Spalte endet jetzt früher, und die Höhle steht 12 m weiter westlich.

## 9i. Begehbare Häuser in den Gebieten ✅

- **Blender** (`blender/build_gebietshaeuser.py`): sechs verlassene Häuser, außen und innen.
  - Außen eine Datei je Gebiet: `gebietshaeuser_wald|wueste|frost.glb`.
  - Innen je Haus `interior_gh_<name>.glb`.
  - Funkelwald: Verlassene Jägerhütte (Pilze, Geweih, Holzstapel) und Alter Vorratsspeicher (Stein, Spinnweben, Kokons).
  - Glutsand: Verlassenes Lehmhaus (Sonnensegel, Krüge, Sand) und Verfallene Karawanserei (Kuppel, Säulenhalle, Ladung).
  - Frostzinnen: Verschneite Berghütte (Ski, Kachelofen, Schnee durchs Fenster) und Vereistes Steinhaus (Eis, Kristalle).
  - Markierungen im Innenraum: `spot_foe_…` für Gegnerplätze, `spot_chest`, `door_exit`.
- **Daten** (`src/data/areaHouses.js`):
  - Lage am Weg, Freiraum, Anzahl Gegner, Elite, eigene Gegnermischung (Vorratsspeicher: Spinnchen),
    Truhenart sowie `HOUSE_RULES` (Respawn 20 min, Anteil starker Gegner, Türabstand).
  - Gegnerlevel und -mischung kommen aus der Zone, in der das Haus steht.
- **Spiel:**
  - `AreaHouses.js` stellt die Häuser auf und hält ihnen den Platz frei: kein Bewuchs, keine Kisten.
    Gegnerlager werden aus dem Haus und von der Tür weggeschoben.
  - Die Tür funktioniert wie bei den Dorfhäusern (Überblendung, `Interior`).
  - Drinnen stehen die Gegner draußen, ihre Truhen und Beute beiseite (`EnemyManager.stash/restore`). Die Bewohner
    sitzen auf ihren Plätzen, hinten steht die Truhe.
  - Besiegte Bewohner zählen wie Lager (`quest.clearedCamps["house:<id>"]`). Die Truhe ist eine feste Truhe
    (`quest.openedChests "house_<id>"`).
  - Beim Hinausgehen wird liegengebliebene Beute und Gold eingesammelt.
  - Karte: Haus-Symbol, „(leer)“, sobald es geräumt und die Truhe offen ist.
- **Leistung:** Die Außenmodelle sind zusammengeführt (wenige Draw-Calls) und werden nur im jeweiligen Gebiet
  geladen. Der Innenraum lädt erst an der Tür. Drinnen ist die Welt ausgeblendet.

## 9j. Nur zeichnen, was man sieht (Ausdünnen pro Stück) ✅

- **Ursache:**
  - Viele Pflanzen- und Deko-Sorten (Kakteen, Agaven, Schneewehen, Mauern, Klee, Laub, Beerensträucher, Pflasterwege,
    Dorfrand) waren je ein InstancedMesh über das ganze Gebiet, mit einer Hülle von 100–240 m.
  - Diese Hülle enthält immer die Kamera. three.js hat sie deshalb nie weggeschnitten, und die Grafikkarte zeichnete
    jedes Stück, auch hinter der Kamera und am anderen Ende des Gebiets, und das zweimal (Bild + Schatten).
  - Die Kacheln aus `Chunks.js` griffen erst ab 250 Stück.
- **Lösung:** `src/systems/InstanceCuller.js`.
  - Alle Stücke bleiben im Speicher.
  - Alle 0,3 s, oder sobald Figur oder Kamera 2 m gerückt sind, gehen nur die Stücke an die Grafikkarte, die innerhalb
    der Sichtweite UND im Kamerabild liegen (5 m Rand gegen Aufploppen) oder als Schattenwerfer Schatten ins Bild werfen.
  - Ein Draw Call je Sorte bleibt (keine Kacheln mehr: `Chunks.js` entfällt).
  - Das Ausdünnen von Gras je Grafikstufe läuft jetzt darüber.
  - Werte stehen in `CULLING` in `src/data/graphics.js`.
- **Bäume:** Echte Bäume und Bildtafeln außerhalb des Bildes, die keinen Schatten ins Bild werfen, fallen ebenfalls weg
  (`Trees.updateLod(…, vis)`, `TREE_HEIGHT`).
- **Karte:** Das Kartenfoto von oben zeigt weiter alle Stücke (`culler.showAll()`).
- **Debug:**
  - Die F3-Zeile zeigt „Stücke gezeichnet/gesamt“.
  - Der Schalter „Ausdünnen pro Stück“ im Render-Debug schaltet zum Vergleichen ab.
- **Messung** (Handy-Emulation; „Stücke“ ist an einer Stelle gemessen, Draw Calls und Dreiecke sind pro Bild):

  | Gebiet | Stufe | Stücke gezeichnet | Draw Calls | Dreiecke |
  |---|---|---|---|---|
  | Wald | Sehr niedrig | 2.700 von 19.000 | 204 → 143 | 247k → 87k |
  | Wald | Niedrig | | 323 → 273 | 492k → 186k |
  | Wald tief | Niedrig | | 422 → 327 | 387k → 177k |
  | Wüste | | 1.250 von 17.400 | | |
  | Frost | | 340 von 2.800 | | |
  | Dorf | | 3.000 von 15.700 | | |

  - Im Dorf bleibt vor allem echter, sichtbarer Inhalt (Häuser, Bewohner).
  - Im Pop-in-Test (Sprung um 9 m, Bild nach 2 Bildern) fehlt am Bildrand nichts.

## 9k. PC-Version mit Electron ✅

- Kaladronien als eigenes PC-Programm: Windows als portable .exe oder Installer, Linux als AppImage. Details in `PC_VERSION.md`.
- Funktionen:
  - startet im Vollbild, mit F11 oder Alt+Enter umschaltbar, und merkt sich die Fenstergröße
  - nutzt die starke Grafikkarte
  - „Spiel beenden“ im Pause-Menü
  - Spielstände im Benutzerordner
- Die Browser-Version bleibt unverändert spielbar (Link).
- Getestet hier in der Cloud: das verpackte Programm startet, das Spiel startet, das Pause-Menü funktioniert, Speichern übersteht
  einen Neustart, keine Fehler.
