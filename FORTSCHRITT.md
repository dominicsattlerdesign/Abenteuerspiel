# Fortschritt: Gebiet 3 „Frostzinnen“ – Schnee- und Eisberge mit Eisgolem-Boss

Drittes Gebiet nördlich von Sonnental: Bergwiesen → verschneiter Tannenwald → Passstraße mit Bergposten →
Gletscher und Eishöhlen → zugefrorener Bergsee → Gipfel mit Gletschertempel (Boss „Gletscherherz, der Eiswächter“).
Dazu Kälte-Mechanik, 4 neue Gegner, Quests, 3 rettbare Leute, Bergviertel im Dorf.

Es gelten alle bisherigen Regeln: ab 9 Jahren, gedämpfter Stil (`ART_STYLE.md`, hier kühle Töne), Gegner im Stil
von Königin Kribbelbein, alle Eingabearten und Grafikstufen, Modelle aus Blender, Zahlen in `src/data/`.
⏸ heißt: Bild oder Video zeigen und auf OK warten.

Frühere Aufträge: `docs/fortschritt/MEGA_UPDATE.md`, `docs/fortschritt/LEBENDIGE_WELT.md`.

| # | Schritt | Stand |
|---|---|---|
| 1 | Freischaltung, `areas.js`, Ordner aus der Vorlage, Level-Einordnung | erledigt |
| 2 | ⏸ Übersichtskarte des Gebiets | erledigt (OK) |
| 3 | Landschaft: Testbereich ⏸ Screenshots + Video, dann ganzes Gebiet | erledigt (Testbereich OK, ganzes Gebiet gebaut) |
| 4 | Kälte-Mechanik, rutschiges und dünnes Eis | erledigt |
| 5 | ⏸ Übersichtsbild der 4 Gegnertypen, dann animieren und einbauen | erledigt (Entwurf OK) |
| 6 | Eisgolem: Kontrollbilder + Turntable, Rig, Animationen, Arena, Intro, Phasen, Besiegt | erledigt |
| 7 | Bergposten, NPCs, Hauptquest, Nebenquests, Begegnungen, Kopfgeld „Weißfang“ | erledigt |
| 8 | Rettbare NPCs + Dienste ⏸ Plan des Bergviertels, dann Gebäude in Blender | erledigt (Plan OK) |
| 9 | Weltkarte, Auftragstafel, Spielstand-Migration, Doku, Galerie | erledigt |
| 10 | Abschluss-Test | erledigt |

## 1. Freischaltung und Level-Einordnung (erledigt)

- `src/data/areas.js`: Der Platzhalter „Frostgipfel“ heißt jetzt **Frostzinnen** (`id: 'frostzinnen'`), Status
  `gesperrt`, freigeschaltet durch den Sieg über den Sandtyrann Glutstachel (`{ boss: 'glutsand' }`).
  Die Nebel-Animation der Weltkarte und die Händlerstufe greifen automatisch wie bei Gebiet 2.
- Level: Gegner 16–22, Boss 24, Ziel am Ende 21–22 (`stufe`). Beute und Händlerware folgen über `scaling.js`.
  Level 23–30 bleibt frei für spätere Gebiete (Höchstlevel 30, `progression.js`).
- Jedes Gebiet trägt seinen Boss jetzt selbst (`boss: { name, key }`). Freischaltung, Weltkarten-Info und
  Truhenkarte lesen das allgemein, statt Wald und Wüste fest abzufragen.
- `src/data/frostzinnen.js`: 6 Abschnitte mit Level, Gegnermischung, Elite-Wächter und Licht; gewundener Weg,
  der am Pass enger wird; 5 Wegpunkte (Runensäulen), Bergposten, Bergsee, Bergbach, 3 Eishöhlen mit
  Runensteinen, Kristallhöhle, Tempeltor, Schneesturm-Abschnitte, Fundorte der 3 rettbaren Leute,
  Fundorte für Aufträge (Vorratskisten, Schneemänner, Weißfang), 9 Truhen (4 davon im Eis eingefroren).
- `src/areas/frostzinnen/index.js`: spielbarer Rohbau mit Gelände (grüne Wiesen unten, Schnee, Fels am Pass,
  Eis am Gletscher und See), Weg, 25 Lagern, Truhen, Wegpunkten und Platzhalter-Arena. Bis Schritt 5
  stehen Platzhalter-Gegner in den Lagern; die echten Arten sind schon eingetragen.
- Getestet: vor dem Sieg gesperrt, danach offen; Reise hin, alle Abschnitte erreichbar, keine Fehler.

## 2. Übersichtskarte (erledigt, OK)

`docs/bilder/frostzinnen_uebersicht.png`: Draufsicht auf den Rohbau mit den 6 Abschnitten (Level und Gegnerarten),
Hauptweg und Nebenwegen, 5 Wegpunkten, Bergposten, 3 Eishöhlen mit Runensteinen, Kristallhöhle, Bergsee mit
dünnem Eis, Bergbach, Tempeltor, Bossarena, 25 Gegnerlagern, 9 Truhen (4 im Eis), Fundorten der 3 rettbaren
Leute, Vorratskisten, Schneemännern, Begegnungen, Kopfgeld „Weißfang“ und den 3 Schneesturm-Abschnitten.

## 3. Landschaft – Testbereich (Bergwiesen, Bergbach, verschneiter Tannenwald)

Gezeigt: `docs/bilder/frostzinnen_testbereich_*.jpg` und ein kurzes Video (Steg über den Bach, Tannenwald mit Hütte und Tieren).

**Modelle (Blender, `blender/build_frostzinnen.py`)**
- `frostzinnen.glb`: 3 verschneite Tannen (Etagen mit hängender Krempe unter der Schneelast, Schneehauben),
  junge und tote Tanne, umgestürzter Stamm mit Wurzelteller, Baumstumpf, 3 Felsen mit Schneekappen, Latschenbusch,
  Schneewehe, Berggras, Eisbrocken, Kreuzzaun, Wegkreuz mit Dach, Holzsteg, Eisplatten fürs Bachufer.
  Stimmungsorte: Almhütte (Steinsockel, Blockwände, Schindeldach mit dicker Schneedecke, Eiszapfen, warm leuchtende
  Fenster, Kamin mit Rauch, Bank, Schlitten, Holzstapel), Jagdhütte, Heustadel, Felswand mit gefrorenem Wasserfall.
- `runensaeule.glb`: Wegpunkt der Frostzinnen – zwei Runensäulen mit Sturz, Eiszapfen und schwebendem Eiskristall,
  Runen leuchten nach dem Erwecken eisblau (`Waypoints.js`, Stil `runensaeule`).
- `frostlife.glb`: Schneehase, Fuchs, Schneehuhn, Adler, Steinbock, Murmeltier, Fisch (bewegliche Teile für Beine, Flügel, Kopf, Schwanz).

**Spiel**
- `src/data/frostDetail.js`: Dichten je Abschnitt, Bach, Zäune, Wegkreuze, Wetter, Spuren, Tiere, Geräusche.
- `FrostDetail.js`: Tannen und Felsen über `Trees` (Tafeln in der Ferne, ausblenden wenn verdeckend),
  Kleinzeug instanziert und in Abschnitte geteilt; Bergbach über die Schlucht aus `Terrain.js` (jetzt auch schräg: `tilt`)
  mit Eisrändern, verschneiten Ufersteinen und Holzsteg; Eis leuchtet auf höheren Stufen kühl von innen.
- Licht (`lighting.js`): 6 neue Stimmungen (bergwiese, schneewald, pass, gletscher, bergsee, alpengluehen) und
  `schneesturm`; tiefe Wintersonne hinter dem Bild (`WINTER_SUN`) → lange blaue Schatten zur Kamera hin;
  warm nur an Fenstern (und später Feuern/Laternen); Wolkenschatten kühl-blau statt violett; keine dunklen Vordergrund-Äste.
- `Snow.js`: Schneefall (ein Punkt-Mesh, Bewegung im Shader, Stärke je Abschnitt, Sturm treibt seitwärts),
  Fußspuren als Spur-Textur um die Figur (füllen sich in ~40 s wieder, bei Schneefall schneller; sehr niedrige Stufe:
  einzelne Abdrücke), Atemwolken, Pulverschnee, Glitzern auf dem Schnee.
- `FrostLife.js`: Spuren von Figur, Gegnern und Tieren, Atemwolken (Figur und Gegner), Schnee rieselt bei Böen von
  Tannen, Kaminrauch, Fenster-Leuchten; Tiere: Schneehasen (hoppeln, flüchten in Haken), Fuchs (schnürt, springt
  kopfüber in den Schnee), Schneehühner (fliegen gemeinsam auf), Murmeltiere (pfeifen und verschwinden), Steinböcke am
  Hang, kreisende Adler. Geräusche: Wind (im Sturm stärker), Knirschen bei jedem Schritt, Eis knackt, ferne Lawine,
  Adlerschrei, Murmeltier-Pfiff, Schneehühner, Schnee von Ästen.
- Grafikstufen (`graphics.js`): `snow` (Flocken), `trails` ('decal' | 'map'), `trailRes`, `ice`, `aurora`.

### Ganzes Gebiet (nach OK zum Testbereich)

Bilder: `docs/bilder/frostzinnen_gebiet_*.jpg`. Alle vier Gebiete laden ohne Fehler (Regressionstest Wald, Glutsand,
Frostzinnen, Dorf).

- **Blender `frostorte.glb`** (`blender/build_frostorte.py`):
  - Orte: Bergposten mit Ringmauer, Wachhaus, Turm, Feuerschale und Platz für Hedda und Gunnar; Seilbahnstation,
    Hängebrücke, Stollen mit Lore, Eishöhle, Kristallhöhle, Eisfischer-Zelt, Eistor mit drei Runen-Sockeln,
    Gletschertempel (Ring, Säulenstümpfe, Eiswand, Portal, 4 Feuerschalen-Sockel für den Boss).
  - Kleinteile: Mauerstück, Steinmann, Gebetsfahnen, Eiszacken, Kristalle, Eisblock, Laterne, Feuerschale, Lore,
    Wegweiser.
- **Gelände** (`area.heightAdd` → `frostDip`):
  - Zwei Schluchten an der Passstraße mit begehbaren Hängebrücken. Diese sind über `world.floors` begehbar, und die
    Figur folgt dem Durchhang.
  - Gletscherspalten (blau, mit Hindernissen am Rand) und eine flache Mulde für den Bergsee.
  - Am Gipfel ein Grat, hinter dem es steil ins Wolkenmeer abfällt.
- **Bergsee**: durchscheinendes Eis mit Rissen, Luftblasen und Schneerand; darunter dunkles Wasser mit
  schwimmenden Fischen. Tiere meiden das Eis.
- **Wegdeko je Zone**: Trockenmauern, Gebetsfahnen quer und am Rand, Laternen, Feuerschalen mit echten Flammen,
  Funken und Licht, Wegweiser, Steinmänner, Eiszacken und Kristalle (Gletscher).
- **Himmel**:
  - Wolkenmeer unter dem Gipfel.
  - Polarlicht: Da die Kamera fast senkrecht nach unten schaut, zeigt es sich als wandernder grün-violetter
    Widerschein auf dem Schnee. Es blendet am Gipfel ein (ab Grafikstufe Mittel).
- **Schnee**: Bei Böen und im Sturm weht Schnee von Graten und Dächern. Schnee auf den Schultern wächst bei
  Schneefall an und fällt beim Ausweichen, bei Treffern und am Feuer ab.
- **Zerstörbare Dinge**: Schneemann (zerstiebt), Eisblock (zerspringt in Splitter), Felsüberhang mit Eiszapfen (die
  fallen herunter), dazu Fässer und Kisten.
- **Musik**: eigenes ruhiges Bergstück (`mountain` in `music.js`): langsame Flöte, Glocken wie fernes Geläut,
  Klangteppich. Kampftrommeln blenden wie gewohnt ein.

## 4. Kälte, Rutscheis, dünnes Seeeis

Werte: `src/data/cold.js`, System: `src/systems/Cold.js`. Bilder: `docs/bilder/frostzinnen_kaelte_*.jpg`.

- **Kälteanzeige** (0–100): schmale blaue Leiste über dem Leben, mit Raureif am Bildrand.
  - Füllt sich nur im Schneesturm (voller Sturm: etwa 30 s bis ganz kalt); außerhalb taut sie langsam ab.
  - Stufen: Fröstelnd ab 45 (7 % langsamer), Unterkühlt ab 75 (15 % langsamer), Durchgefroren bei 100
    (25 % langsamer und alle 2 s 3 % Leben). Kälte allein senkt das Leben nie unter 30 %.
- **Aufwärmen** (Leiste wird orange, warmer Schimmer um die Figur):
  - an Feuern und Feuerschalen, Wegsteinen (Runensäulen), im ganzen Hof des Bergpostens und an Hütten
  - Feuer-Fähigkeiten (z. B. Feuerball) wärmen ein Stück
- **Rutscheis**: der Bergsee und 9 gefrorene Pfützen am Weg (Pass, Gletscher, Gipfel).
  - Die Figur nimmt langsam Schwung auf und gleitet nach dem Loslassen weiter.
  - Wer auf Eis ausweicht, rutscht weiter.
- **Dünnes Seeeis**: 4 dunkle, klare Stellen im Bergsee.
  - Bleibt man darauf stehen, knackt es immer schneller und Risse wachsen (Laufen: halb so schnell, Ausweichen:
    gar nicht).
  - Dann bricht es: Platschen, die Figur sinkt ein, kommt am nächsten Ufer wieder heraus und ist danach
    stark durchgefroren (+55). Kein Schaden.
  - Das Loch friert nach 25 s wieder zu.

## 5. Frostgegner (erledigt)

Entwurf (`docs/gegner/gebiet3_entwurf.png`) abgesegnet, dann eingebaut. Die Lager der Frostzinnen haben jetzt ihre echten Gegner (die Platzhalter aus Schritt 1 sind weg).

- **Modelle:** `blender/build_frost_enemies.py` → `assets/models/{schneebestie,frostgeist,frostbaer,splitterling}.glb` (Maßstab wie die Spielfigur, Stufen-Teile `tier2_*`/`elite_*`). Leuchtfarben kräftiges Eisblau, damit sie im warmen Licht nicht gelblich wirken.
- **Werte:** `src/data/enemies.js` (Leben, Schaden, Angriffe, Abklingzeiten, Schwächen).
- **Verhalten:** `src/entities/frostAI.js` (gleiche Schnittstelle wie `desertAI.js`).
  - Schneebestie: brüllen und trommeln, Prankenhieb, Schneebrocken bzw. Eisklumpen, Sprung mit Stampfen. Die Elite ruft andere Schneebestien.
  - Frostgeist: steigt aus einer Verwehung und schwebt. Sein Frostatem kommt mit rotem Kegel, verlangsamt und füllt die Kälte. Er verschwindet und taucht hinter der Figur wieder auf, dann folgt ein Klauenhieb. Der Elite-Geist ruft einen Schneesturm; `player.localStorm` lässt die Kälte steigen.
  - Frostbär: Prankenhieb, Ansturm mit Warnstreifen, Aufrichten und Bodenschlag mit Eisspitzen-Ring. Die Elite trägt einen Eispanzer: Er nimmt nur 25 % Schaden, bis die Betäubungsleiste voll ist; dann zerspringt der Panzer.
  - Splitterling: Faustschlag, rollt als Eiskugel los. Wucht (schwere Treffer) richtet ×1,5 Schaden an und füllt die Betäubungsleiste 1,6× schneller. Die Elite zerspringt in einen Eisring.
- **Bewegung:** `src/entities/EnemyRig.js` (`yeti`, `wraith`, `bear`, `shard`).
- **Effekte:** `src/systems/EnemyManager.js`
  - Schneebrocken und Eisklumpen, Eisspitzen, Eisring, Schnee- und Nebelwolken, Frostatem, Schneesturm-Flocken
  - Zerfall in Schnee bzw. Eissplitter; der Frostgeist löst sich in Eisnebel auf
- **Geräusche:** `src/systems/Audio.js`: `yetiRoar`, `grunt`, `frostWail`, `mistWhoosh`, `frostBreath`, `bearGrowl`, `iceClink`, `iceRoll`, `iceSpikes`, `shatter`, `iceBurst`, Treffer-Materialien `matIce` und `matMist`.
- **Doku:**
  - Galerie (`?galerie`) zeigt alle 4 Gegner in 3 Stufen, Bilder unter `screenshots/gegner/`
  - Übersicht: `docs/gegner/gebiet3_uebersicht.png`
  - `GEGNER.md` ergänzt
- **Test:** Alle Gegner und Stufen wurden einzeln gegen die Figur getestet: Ankündigungen, Treffer, Kälte durch Frostatem, Rufen, Panzerbruch, Wucht, Eisring und Auflösen. Ein Durchlauf durch Wald, Glutsand, Frostzinnen und Dorf lief ohne Fehler.

## 6. Boss Gletscherherz (erledigt)

- **Modell:** `blender/build_ice_golem.py` → `assets/models/gletscherherz.glb` (≈ 9 m im Spiel, Gelenke als Teile-Hierarchie: Hüfte, Beine, Rumpf, Kopf, Herz, 4 Eisplatten, Arme, Unterarme, Fäuste) und `gletscherarena.glb` (Säule, Stumpf, Brocken, Eisblock, Eisspitze, Lawinenbrocken). Kontrollbilder `docs/boss/gletscherherz_{vorn,seite,hinten,spiel}.png`, Drehteller `docs/boss/gletscherherz_drehteller.mp4`.
- **Verhalten:** `src/entities/IceBoss.js` (Kampf-Rahmen aus `Boss.js`), Zahlen `src/data/iceboss.js`.
  - Intro: Portal bebt, Eiswand (`eiswand` in `frostorte.glb`) zerspringt, er stapft heraus, brüllt, Schneewelle. Beim zweiten Versuch kurz, A überspringt.
  - Phase 1: Faustschlag mit Schockwelle, Eisspitzen-Linie, Eisblock-Wurf. Faust steckt oft fest: Betäubungsleiste ×3 → Eisplatten brechen, er sinkt aufs Knie.
  - Phase 2: Frostatem (Deckung hinter Säulen), Splitterlinge, Schneesturm mit Eisboden (`cold.patches`), Platten wachsen nach.
  - Phase 3: Doppelfaust, Lawinen, Kristallnova.
  - Besiegt: Knie, Zerfall in Eis und Fels, Sturm endet, Herzsplitter zum Aufsammeln (`quest.heartShard`), Beute 2–3 Gegenstände (mind. 1 selten), 900 Gold beim ersten Sieg.
- **Arena:** `src/systems/IceArena.js`: 4 Säulen (3 Treffer bis zum Bruch, dann Stumpf + Trümmer), 4 Feuerschalen an den `fx_bowl`-Markierungen (wärmen im Sturm).
- **Nebenbei behoben:**
  - Leuchtmaterialien ohne Palettenfarbe leuchteten gelb, auch bei den Frost- und Wüstengegnern. Jetzt nutzen sie die Blender-Farbe (eisblau, Gift grün …).
  - Frostatem zeigt „❄️ Steifgefroren!“ statt „🕸️ Klebrig!“.
- **Bot-Test** (magische Ausrüstung, Bot weicht 65 % der Angriffe aus):

  | Figur | Ergebnis |
  |---|---|
  | Ritter L21 | Sieg nach 2:32, alle 3 Tränke |
  | Zauberin L22 | Sieg nach 3:28, 70 Leben übrig, alle Tränke |
  | Zauberin L21 (vor dem Feinschliff, mehr Schaden) | Ohnmacht in Phase 3 |

  Keine Fehler in der Konsole.

## 7. Bergposten, Aufträge, Begegnungen, Kopfgeld (erledigt)

- **Neue Figuren** (`npcs.json`, gebaut mit `blender/build_villagers.py`, neue Teile Pelzmütze `fur_cap` und Pelzkragen `fur_collar`):
  - Kommandantin Hedda und Händler Gunnar am Bergposten (`FROST_POST_NPCS` in `src/data/frostzinnen.js`)
  - Bergsteiger Anton, Eisfischerin Ylva und Wanderer Sepp als Begegnungen (`ENCOUNTERS` in `src/data/npcs.js`)
- **Hedda:** Lage am Berg, alle Aufträge der Frostzinnen, Kopfgeld „Weißfang“ (auch an der Auftragstafel).
- **Gunnar:**
  - Pelzware: Ware auf Gebietsstufe der Frostzinnen. Rüstung ist immer „Pelz-…“ mit dem neuen Wert **Wärme** (+12–20 %), siehe `furify()` in `src/systems/Items.js`. Neue Ware nach jedem Besuch im Dorf.
  - Heißer Kräutertee: 30 Gold, Kälte auf 0, danach 2 Minuten nur 40 % Kälte im Sturm.
  - Tipps zu den Gegnern.
- **Wärme:** Jeder Prozentpunkt senkt die Kälte im Schneesturm, höchstens 60 % (`Player.stats.warmth`, `src/systems/Cold.js`). Wärme gibt es nur auf Pelzware und auf dem Pelzumhang.
- **Hauptgeschichte** (`src/data/quests.js`):
  1. Der Ruf der Berge: Oma Linde schickt dich zu Hedda.
  2. Spuren im Schnee: Bergführerin Frieda finden. Neuer Auftragstyp `rescue`, er zählt beim Befreien (`Rescue.js` → `quests.onRescue`). Frieda selbst kommt mit Schritt 8; bis dahin bleibt dieser Schritt offen.
  3. Das Tor im Eis: drei Runensteine auf den Sockeln der Eishöhlen einsammeln und zum Tor bringen.
     - Die Steine fliegen in die Fassungen, das Eis schmilzt, die Sperre verschwindet (`src/systems/IceGate.js`).
     - Neues Feld `turnIn`: Abschluss an einem Ort statt beim Auftraggeber.
     - Ältere Spielstände mit besiegtem Boss haben das Tor offen.
  4. Das Herz des Gletschers: Gletscherherz besiegen, den Herzsplitter zu Oma Linde bringen.
     - Neues Feld `target.needs`: abgeben erst mit Splitter; der Pfeil zeigt bis dahin zum Tempel.
     - Oma Linde deutet ein größeres Geheimnis an.
- **Nebenaufträge bei Hedda:**
  - Warme Felle: 8 Frostbärenfelle → Pelzumhang mit 25 % Wärme.
  - Verlorene Vorräte: 4 Kisten in Schneewehen.
  - Die Geister am Pass: 12 Frostgeister.
- **Begegnungen:**
  - Sepp: 5 Schneemänner mit rotem Schal suchen. Nah herangehen zählt; wer einen umhaut, bevor er gezählt ist, verliert ihn für diesen Besuch.
  - Anton: 3 Gipfeltipps und sein Kletterseil am Gletscher.
  - Ylva: Eisfischerin am See mit Tausch (Heiltrank für 40 Gold).
  - Fahrende Händlerin: hat jetzt auch Plätze in den Frostzinnen.
- **Fundstücke merken sich, welche schon gefunden sind** (`log.got`), unabhängig von der Reihenfolge. Sie stehen jetzt auf dem Gelände statt auf Höhe 0 (wichtig für die Berge).
- **Kopfgeld Weißfang** (`BOUNTIES` in `src/data/board.js`):
  - Eigenes Modell (`build_weissfang` in `blender/build_frost_enemies.py` → `weissfang.glb`): Narben, abgebrochenes Horn, Eiskeule.
  - Level 21, 4-faches Leben, 2 Schneebestien als Begleiter (neues Feld `escort`).
  - Namensbalken, sichere seltene Beute. Die Meldung beim Sieg nennt Hedda.
- **Karte:** Symbole für Tor im Eis (zu/offen) und die drei Eishöhlen.
- **Test:**
  - Ganzer Ablauf im Spiel geprüft: Botengang zu Hedda, Rettungsschritt, Runensteine, Tor öffnet sich, Belohnung, „Das Herz des Gletschers“ wird angeboten, Kopfgeld mit Begleitern, Schneemann gezählt, Gunnars Laden und Tee, Speichern der Pelzware.
  - Regression Wald, Glutsand, Frostzinnen, Dorf: keine Fehler. Galerie: 52 Einträge, keine Fehler.
  - Bilder: `docs/frost7/` (Figuren, Posten, Gunnar, Tor, Fundstücke, Begegnungen, Weißfang).

## 8. Bergviertel: Frieda, Olaf, Linus (erledigt)

- Bergviertel im Dorf mit Schneeboden, eigenem Wetter (`src/systems/BergWeather.js`), Feuerplatz und Teich.
- Gebäude aus `blender/build_bergviertel.py`: Berghütte, Kristallwerkstatt, Fischerhütte (Gerüst, fertig, Innenraum).
- Rettung in den Frostzinnen: Frieda unter einer Lawine, Olaf auf einer Eisscholle, Linus im Eisblock (zerschlagen, Feuer taut schneller).
- Dienste:
  - Frieda verkauft Gebietskarten. Sie zeigen Begegnungen und Truhen.
  - Olaf kocht Mahlzeiten (`src/data/meals.js`): Lebensregeneration, Element-Bonus, Wärme.
  - Linus setzt Element-Kristalle in Waffen (`src/data/crystals.js`). Die Kristalle sind seltene Beute.

## 9. Weltkarte, Auftragstafel, Spielstand (erledigt)

- Eingefrorene Truhen (`frozen: true`): Eisblock, auftauen mit Schlägen (−1) oder Feuer (−3), gespeichert in `quest.thawedChests`.
- Neue Zettel an der Tafel: 10 Schneebestien, 8 Frostgeister, 2 Truhen auftauen (neuer Auftragstyp `thaw`), 2 Truhen öffnen.
- Weltkarte: Vorschaubild, Wegsteine fertiger Gebiete werden auch vor dem ersten Besuch gezählt.
- Spielstand Version 3 mit `migrate()` für alte Spielstände. Die Doku steht in `NEUES_GEBIET.md`.

## 10. Abschluss-Test (erledigt)

### Durchlauf mit Bot (`fz10.cjs`, Ritter)

Ausgangslage wie nach Glutsand: Level 16, magische Ausrüstung L15, Gebiete 1 und 2 erledigt.

- **Angenommen:** alle Aufträge der Frostzinnen, die Tafelzettel „Zottelalarm“ und „Eiskalte Schätze“ sowie das Kopfgeld Weißfang.
- **Räumen:** Der Bot räumt das Gebiet von Süden nach Norden.

  | Was | Ergebnis |
  |---|---|
  | Gegner | 103 besiegt, Weißfang dabei |
  | Truhen | 9 geöffnet, davon 4 eingefroren. Je 7 Schläge ohne Feuer zum Auftauen, im Spielstand gemerkt |
  | Gerettet | Frieda, Linus, Olaf |
  | Sammelsachen | Felle, Vorräte, Sepps 5 Schneemänner, Antons Seil |
  | Level | 16 → 23 nur durch Gegner (nach 3 Spielminuten Kampf), mit den Aufträgen 24 |
  | Beute | 21–23 Gegenstände, 2–4 selten, Element-Kristalle von Gegnern und Truhen |

- **Hauptgeschichte:**
  - Alle 4 Schritte funktionieren.
  - Die drei Runensteine öffnen das Tor im Eis.
  - Nach dem Boss liegt der Herzsplitter am Boden. Oma Linde nimmt ihn an, „Das Herz des Gletschers“ ist erledigt.
- **Gletscherherz:**
  - Der Bot (Level 24) gewinnt nach 2:20–3:00 Kampf, ohne Trank und ohne Ohnmacht.
  - Er bekommt dabei 260–290 Schaden.
  - Wer alles mitnimmt, kommt also stark an. Mit dem empfohlenen Level 21 bleibt der Kampf knapp (Schritt 6).
- **Dorf:**
  - Erster Besuch: Berghütte, Kristallwerkstatt und Fischerhütte stehen als Gerüst.
  - Zweiter Besuch: alle drei sind fertig.
  - Die Tafel bietet neue Frost-Zettel an.
- **Spielstand:**
  - Version 3 speichert die aufgetauten Truhen, die Kristalle und den besiegten Boss.
  - Keine Fehler in der Konsole.

### Gefunden und behoben

- Eine eingefrorene Truhe ließ sich direkt mit `openChest` öffnen. Im Spiel war das nicht möglich, weil `interact()` schon vorher sperrt. Jetzt sperrt auch `openChest`.
- Die Sperre gegen Doppeltreffer beim Auftauen zählte echte Zeit statt Spielzeit. Bei Zeitlupe oder Ruckeln gingen so Treffer verloren.
- Brachte eine Quest-Belohnung ein Level und schloss man das Belohnungsfenster mit Esc/B statt „Super!“, blieb oben links das alte Level stehen. Die Zählung und die Gebiets-Freischaltung fehlten dann ebenfalls. Jetzt passiert das sofort, nur Banner und Effekt kommen mit „Super!“.

### Leistung (1280 × 720, Software-Grafik im Test, Zeit pro Bild in ms ohne Grafikkarte)

| Ort | Sehr niedrig | Niedrig | Mittel | Hoch | Ultra |
|---|---|---|---|---|---|
| Dorfplatz (alle 8 Häuser fertig) | 311 Aufrufe / 4,3 | 552 / 6,6 | 595 / 6,9 | 645 / 10,5 | 646 / 10,2 |
| Bergviertel | 194 / 4,2 | 340 / 5,4 | 363 / 5,1 | 405 / 8,0 | 401 / 8,7 |
| Frostzinnen Alm | 231 / 4,6 | 466 / 5,4 | 482 / 6,2 | 551 / 11,6 | 591 / 10,8 |
| Tannenwald | 315 / 4,7 | 641 / 5,8 | 701 / 6,3 | 760 / 11,8 | 788 / 11,7 |
| Bergposten | 239 / 4,2 | 473 / 5,4 | 522 / 5,7 | 588 / 10,6 | 604 / 10,6 |
| Gletscher | 271 / 4,3 | 518 / 6,0 | 544 / 5,9 | 606 / 11,1 | 626 / 10,6 |
| Bergsee | 196 / 3,8 | 422 / 5,2 | 494 / 5,3 | 528 / 10,2 | 509 / 10,5 |
| Gletschertempel | 193 / 3,8 | 421 / 5,1 | 461 / 5,3 | 503 / 10,5 | 528 / 10,5 |

- Spiellogik allein: 1,2–1,8 ms pro Bild in den Frostzinnen, 0,8–1,2 ms im Dorf.
- Dreiecke: 430 000–915 000.
- Die Frostzinnen liegen damit auf Höhe von Funkelwald und Glutsand. Der Tannenwald ist die teuerste Stelle, bleibt aber unter dem Wald-Spitzenwert aus der letzten Messung (1081–1162 Aufrufe).
- Im Bosskampf rechnet die Spiellogik etwa 18-mal schneller als Echtzeit (179 s Kampf in 9 s).
