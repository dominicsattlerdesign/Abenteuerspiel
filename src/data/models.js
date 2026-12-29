/**
 * Blender-Modelle (.glb) – welche Datei wofür benutzt wird.
 *
 * So funktioniert es:
 *   1. In Blender modellieren, als „glTF 2.0 (.glb)“ exportieren.
 *   2. Datei mit dem Namen aus `file` nach /assets/models/ legen.
 *   3. Spiel neu laden – fertig. Fehlt eine Datei, bleibt die Platzhalter-Figur.
 *
 * Werte pro Eintrag:
 *   file     Dateiname in /assets/models/
 *   height   Zielhöhe in Spiel-Einheiten (1 Einheit ≈ 1 Meter). Das Modell wird automatisch
 *            darauf skaliert – egal wie groß es in Blender ist. `scale` statt `height` = feste Skalierung.
 *   rotY     Drehung in Grad, falls das Modell nicht nach vorne (+Z bzw. Blender −Y) schaut
 *   y        Höhenversatz (z. B. wenn der Ursprung nicht unten an den Füßen liegt)
 *   anims    Welche Animation (Name der Aktion in Blender) für welchen Zustand.
 *            Mehrere Namen = der erste vorhandene gewinnt. Fehlt eine Animation, bewegt das
 *            Spiel das Modell wie bisher (Hüpfen, Stauchen, Drehen).
 *
 * Sonderfunktionen für Spielfiguren und Bewohner (siehe assets/models/README.md):
 *   Material „skin“, „hair“, „cloth“, „cloth2“, „pants“ → bekommt die Farben aus der Charaktererstellung / npcs.json
 *   Material „orb“                        → Leuchtfarbe der Klasse (Kristall am Stab)
 *   Formziel „blink“                      → die Figur blinzelt ab und zu
 *   Objekt „gear_helm/body/gloves/boots“  → nur sichtbar, wenn der Platz ausgerüstet ist, in Gegenstandsfarbe
 *   Objekt „weapon“                       → eigene Waffe im Modell (sonst bekommt die Figur die Platzhalter-Waffe)
 *   Objekt „hand_R“                       → hier wird die Platzhalter-Waffe angehängt
 *   Truhen: Objekt „lid“                  → klappt beim Öffnen auf
 */
import { NPC_BODIES } from './npcs.js';
import { ANIMAL_ANIMS } from './animals.js';

const CHAR_ANIMS = {
  idle: ['idle', 'Idle'], walk: ['walk', 'Walk', 'run', 'Run'],
  attack: ['attack', 'Attack'], cast: ['cast', 'Cast', 'attack', 'Attack'],
  dodgeF: ['dodge', 'Dodge'], dodgeB: ['dodge', 'Dodge'], dodgeL: ['dodge', 'Dodge'], dodgeR: ['dodge', 'Dodge'], faint: ['faint', 'Faint', 'death', 'Death'],
  cheer: ['cheer', 'Cheer', 'cast', 'Cast'],
};
/** Dorfbewohner: zusätzlich Winken und Arbeiten (Hämmern / Umrühren / Fegen) */
export const VILLAGER_ANIMS = { ...CHAR_ANIMS, wave: ['wave', 'Wave'], work: ['work', 'Work'] };
const ENEMY_ANIMS = {
  idle: ['idle', 'Idle'], walk: ['walk', 'Walk', 'run', 'Run'],
  windup: ['windup', 'Windup', 'attack', 'Attack'], attack: ['attack', 'Attack'],
  stunned: ['dizzy', 'Dizzy', 'idle', 'Idle'],
};

export const MODELS = {
  // --- Spielfiguren: eine Datei je Körperform mit allen Teilen (blender/build_heroes.py) ---
  // Welche Teile und Animationen eine Klasse nutzt, steht in src/data/heroes.js.
  hero_m: { file: 'held_m.glb', lodFile: 'held_m_lod.glb', scale: 1.2, merge: true, anims: CHAR_ANIMS },
  hero_w: { file: 'held_w.glb', lodFile: 'held_w_lod.glb', scale: 1.2, merge: true, anims: CHAR_ANIMS },

  // --- Bewohner im Dorf: eine Datei je Körperform (blender/build_villagers.py) ---
  // Wer welche Teile, Farben und Animationen nutzt, steht in src/data/npcs.json.
  // Schlanke Fassung npc_<körper>_lod.glb auf schwachen Grafikstufen (fehlt sie, gilt die volle Datei)
  ...Object.fromEntries(NPC_BODIES.map((b) => [`npc_${b}`, { file: `npc_${b}.glb`, lodFile: `npc_${b}_lod.glb`, scale: 1.2, merge: true, anims: VILLAGER_ANIMS }])),

  // --- Gegner (Name = Schlüssel aus src/data/enemies.js) ---
  // blender/build_enemies.py + build_shadowwolf.py: keine Clips, benannte Teile bewegt src/entities/EnemyRig.js;
  // Teile tier2_* / elite_* blendet src/entities/Enemy.js je Stufe ein
  grummelpilz:  { file: 'grummelpilz.glb',  height: 1.35, anims: ENEMY_ANIMS },
  schnecke:     { file: 'schnecke.glb',     height: 0.95, anims: ENEMY_ANIMS },
  pusteblume:   { file: 'pusteblume.glb',   height: 1.6,  anims: ENEMY_ANIMS },
  schattenwolf: { file: 'schattenwolf.glb', height: 1.25, anims: ENEMY_ANIMS },
  spinnchen:    { file: 'spinnchen.glb',    height: 0.85, anims: ENEMY_ANIMS },
  // Wüste (blender/build_desert_enemies.py)
  kaktus:       { file: 'kaktus.glb',       height: 1.4,  anims: ENEMY_ANIMS },
  skorpion:     { file: 'skorpion.glb',     height: 1.0,  anims: ENEMY_ANIMS },
  schlange:     { file: 'schlange.glb',     height: 1.0,  anims: ENEMY_ANIMS },
  geier:        { file: 'geier.glb',        height: 1.15, anims: ENEMY_ANIMS },
  // Frostzinnen (blender/build_frost_enemies.py) – Maßstab wie die Spielfigur (1,2)
  schneebestie: { file: 'schneebestie.glb', scale: 1.2, anims: ENEMY_ANIMS },
  frostgeist:   { file: 'frostgeist.glb',   scale: 1.2, anims: ENEMY_ANIMS },
  frostbaer:    { file: 'frostbaer.glb',    scale: 1.2, anims: ENEMY_ANIMS },
  splitterling: { file: 'splitterling.glb', scale: 1.2, anims: ENEMY_ANIMS },
  weissfang:    { file: 'weissfang.glb',    scale: 1.2, anims: ENEMY_ANIMS },   // Kopfgeld (Schneebestie mit Narben, Eiskeule)

  // --- Tierfreund der Druidin (blender/build_companions.py, Teile body/head/tail/leg_*, prozedural bewegt) ---
  waldwolf: { file: 'waldwolf.glb', height: 1.15 },

  // --- Endboss ---
  // blender/build_boss.py – 1 Einheit = 1 m; Beine laufen prozedural (src/entities/BossRig.js), keine Clips
  kribbelbein: { file: 'koenigin_kribbelbein.glb', scale: 1 },
  sandtyrann:  { file: 'sandtyrann.glb', scale: 1, lazy: true },   // lädt mit den Glutsand-Weiten
  gletscherherz:  { file: 'gletscherherz.glb', scale: 1.2, lazy: true },    // Boss der Frostzinnen (blender/build_ice_golem.py)
  gletscherarena: { file: 'gletscherarena.glb', scale: 1, lazy: true },     // Säulen, Eisblock, Eisspitze, Lawinenbrocken

  // --- Dorfgebäude (aus blender/build_village.py, 1 Einheit = 1 m, daher feste Skalierung) ---
  house_smithy: { file: 'house_smithy.glb', lodFile: 'house_smithy_lod.glb', scale: 1 },
  house_witch:  { file: 'house_witch.glb', lodFile: 'house_witch_lod.glb',  scale: 1 },
  house_tavern: { file: 'house_tavern.glb', lodFile: 'house_tavern_lod.glb', scale: 1 },
  house_elder:  { file: 'house_elder.glb', lodFile: 'house_elder_lod.glb',  scale: 1 },
  house_barn:   { file: 'house_barn.glb', lodFile: 'house_barn_lod.glb',   scale: 1 },
  house_home_a: { file: 'house_home_a.glb', lodFile: 'house_home_a_lod.glb', scale: 1 },
  house_home_b: { file: 'house_home_b.glb', lodFile: 'house_home_b_lod.glb', scale: 1 },
  // Neue Bewohner (blender/build_settlement.py): Häuser, dazu Gerüste/Käfige/Tafel in settlement.glb
  house_forester:    { file: 'house_forester.glb', lodFile: 'house_forester_lod.glb', scale: 1 },
  house_herbal:      { file: 'house_herbal.glb', lodFile: 'house_herbal_lod.glb', scale: 1 },
  house_bazaar:      { file: 'house_bazaar.glb', scale: 1 },
  house_observatory: { file: 'house_observatory.glb', scale: 1 },
  house_desertforge: { file: 'house_desertforge.glb', lodFile: 'house_desertforge_lod.glb', scale: 1 },
  settlement:        { file: 'settlement.glb', scale: 1 },
  // Bergviertel (blender/build_bergviertel.py, Frostzinnen Schritt 8): Häuser, Gerüste, Käfige, Deko
  house_berghuette:  { file: 'house_berghuette.glb', scale: 1 },
  house_kristall:    { file: 'house_kristall.glb', scale: 1 },
  house_fischer:     { file: 'house_fischer.glb', scale: 1 },
  bergviertel:       { file: 'bergviertel.glb', scale: 1 },
  // Deko je Viertel (blender/build_viertel.py): Birken, Farn, Palmen, Sonnensegel, verschneite Tannen …
  viertel:           { file: 'viertel.glb', lodFile: 'viertel_lod.glb', scale: 1 },
  fountain:     { file: 'fountain.glb',     scale: 1 },
  // Dorfplatz aus einzelnen Pflastersteinen, Moos, Pfützen (blender/build_dorfplatz.py); Handy: flache Steine
  dorfplatz:    { file: 'dorfplatz.glb', lodFile: 'dorfplatz_lod.glb', scale: 1 },
  // Requisiten + Bäume in einer Datei (blender/build_props.py); einzelne Teile per Models.part('props', name)
  props:        { file: 'props.glb',        scale: 1 },
  dorfland:     { file: 'dorfland.glb', lodFile: 'dorfland_lod.glb', scale: 1 },   // Windmühle, Weide, Gärten (blender/build_dorfland.py)

  // --- Innenräume (blender/build_interiors.py) – werden erst beim Betreten geladen (lazy) ---
  interior_smithy: { file: 'interior_smithy.glb', scale: 1, lazy: true },
  interior_witch:  { file: 'interior_witch.glb',  scale: 1, lazy: true },
  interior_tavern: { file: 'interior_tavern.glb', scale: 1, lazy: true },
  interior_elder:  { file: 'interior_elder.glb',  scale: 1, lazy: true },
  interior_barn:   { file: 'interior_barn.glb',   scale: 1, lazy: true },
  interior_home_a: { file: 'interior_home_a.glb', scale: 1, lazy: true },
  interior_home_b: { file: 'interior_home_b.glb', scale: 1, lazy: true },
  interior_forester:    { file: 'interior_forester.glb', scale: 1, lazy: true },
  interior_herbal:      { file: 'interior_herbal.glb', scale: 1, lazy: true },
  interior_bazaar:      { file: 'interior_bazaar.glb', scale: 1, lazy: true },
  interior_observatory: { file: 'interior_observatory.glb', scale: 1, lazy: true },
  interior_desertforge: { file: 'interior_desertforge.glb', scale: 1, lazy: true },
  interior_berghuette:  { file: 'interior_berghuette.glb', scale: 1, lazy: true },
  interior_kristall:    { file: 'interior_kristall.glb', scale: 1, lazy: true },
  interior_fischer:     { file: 'interior_fischer.glb', scale: 1, lazy: true },
  // Begehbare Häuser in den Gebieten (blender/build_gebietshaeuser.py, src/data/areaHouses.js)
  gebietshaeuser_wald:   { file: 'gebietshaeuser_wald.glb', scale: 1, lazy: true },
  gebietshaeuser_wueste: { file: 'gebietshaeuser_wueste.glb', scale: 1, lazy: true },
  gebietshaeuser_frost:  { file: 'gebietshaeuser_frost.glb', scale: 1, lazy: true },
  interior_gh_jaegerhuette:  { file: 'interior_gh_jaegerhuette.glb', scale: 1, lazy: true },
  interior_gh_steinkeller:   { file: 'interior_gh_steinkeller.glb', scale: 1, lazy: true },
  interior_gh_lehmhaus:      { file: 'interior_gh_lehmhaus.glb', scale: 1, lazy: true },
  interior_gh_karawanserei:  { file: 'interior_gh_karawanserei.glb', scale: 1, lazy: true },
  interior_gh_berghuette:    { file: 'interior_gh_berghuette.glb', scale: 1, lazy: true },
  interior_gh_eishaus:       { file: 'interior_gh_eishaus.glb', scale: 1, lazy: true },

  // Stimmungsorte im Funkelwald (blender/build_landmarks.py): Hütte, Mühle, Turm, Ruine, Steinkreis
  landmarks:    { file: 'landmarks.glb', scale: 1, lazy: true },
  // Lebendiger Funkelwald (blender/build_forestlife.py): Bodendecker, Totholz, Schlucht, Bäume mit Moos, Tiere
  forestlife:   { file: 'forestlife.glb', scale: 1, lazy: true },
  // Umgebungstiere, organisch mit Skelett (blender/build_animals.py, src/data/animals.js)
  // Größe zur Spielfigur: Reh bis zur Hüfte, Hirsch deutlich größer (Rothirsch)
  tier_reh:     { file: 'tier_reh.glb', lodFile: 'tier_reh_lod.glb', fur: true, scale: 1, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_hirsch:  { file: 'tier_hirsch.glb', lodFile: 'tier_hirsch_lod.glb', fur: true, scale: 1.15, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_fuchs:         { file: 'tier_fuchs.glb', lodFile: 'tier_fuchs_lod.glb', fur: true, scale: 1, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_wolf:          { file: 'tier_wolf.glb', lodFile: 'tier_wolf_lod.glb', fur: true, scale: 1.75, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_katze:         { file: 'tier_katze.glb', lodFile: 'tier_katze_lod.glb', fur: true, scale: 1.05, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_kaninchen:     { file: 'tier_kaninchen.glb', lodFile: 'tier_kaninchen_lod.glb', fur: true, scale: 1.3, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_praeriehase:   { file: 'tier_praeriehase.glb', lodFile: 'tier_praeriehase_lod.glb', fur: true, scale: 1.35, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_schneehase:    { file: 'tier_schneehase.glb', lodFile: 'tier_schneehase_lod.glb', fur: true, scale: 1.3, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_eichhoernchen: { file: 'tier_eichhoernchen.glb', lodFile: 'tier_eichhoernchen_lod.glb', fur: true, scale: 1.5, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_murmeltier:    { file: 'tier_murmeltier.glb', lodFile: 'tier_murmeltier_lod.glb', fur: true, scale: 1.7, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_praeriehund:   { file: 'tier_praeriehund.glb', lodFile: 'tier_praeriehund_lod.glb', fur: true, scale: 1.6, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_eidechse:      { file: 'tier_eidechse.glb', lodFile: 'tier_eidechse_lod.glb', fur: true, scale: 2.4, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_steinbock:     { file: 'tier_steinbock.glb', lodFile: 'tier_steinbock_lod.glb', fur: true, scale: 1, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_vogel:         { file: 'tier_vogel.glb', lodFile: 'tier_vogel_lod.glb', fur: true, scale: 0.6, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_eule:          { file: 'tier_eule.glb', lodFile: 'tier_eule_lod.glb', fur: true, scale: 1.3, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_falke:         { file: 'tier_falke.glb', lodFile: 'tier_falke_lod.glb', fur: true, scale: 1.15, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_adler:         { file: 'tier_adler.glb', lodFile: 'tier_adler_lod.glb', fur: true, scale: 2.1, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_schneehuhn:    { file: 'tier_schneehuhn.glb', lodFile: 'tier_schneehuhn_lod.glb', fur: true, scale: 1.2, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_huhn:          { file: 'tier_huhn.glb', lodFile: 'tier_huhn_lod.glb', fur: true, scale: 1.45, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  // Hof- und Weidetiere im Dorf Sonnental (Kaladronien Schritt 7)
  tier_kuh:           { file: 'tier_kuh.glb', lodFile: 'tier_kuh_lod.glb', fur: true, scale: 1.45, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_pferd:         { file: 'tier_pferd.glb', lodFile: 'tier_pferd_lod.glb', fur: true, scale: 1.65, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_hund:          { file: 'tier_hund.glb', lodFile: 'tier_hund_lod.glb', fur: true, scale: 1.6, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  tier_gans:          { file: 'tier_gans.glb', lodFile: 'tier_gans_lod.glb', fur: true, scale: 1.5, merge: true, lazy: true, anims: ANIMAL_ANIMS },
  // Lebendige Glutsand-Weiten (blender/build_desertlife.py): Wüstenpflanzen, Canyon, Oase, Zäune, Windrad, Zelte, Tiere
  desertlife:   { file: 'desertlife.glb', scale: 1, lazy: true },
  // Glutsand-Weiten (blender/build_glutsand.py): Orte, Tafelberge, Kakteen …; Obelisken-Wegstein der Wüste
  glutsand:     { file: 'glutsand.glb', scale: 1, lazy: true },
  obelisk:      { file: 'obelisk.glb', scale: 1, lazy: true },
  // Frostzinnen (blender/build_frostzinnen.py): verschneite Tannen, Felsen, Hütten, Wasserfall …; Runensäulen-Wegpunkt; Bergtiere
  frostzinnen:  { file: 'frostzinnen.glb', scale: 1, lazy: true },
  runensaeule:  { file: 'runensaeule.glb', scale: 1, lazy: true },
  frostlife:    { file: 'frostlife.glb', scale: 1, lazy: true },
  frostorte:    { file: 'frostorte.glb', scale: 1, lazy: true },   // Bergposten, Seilbahn, Brücken, Höhlen, Tor, Tempel, Kleinzeug

  // --- Truhen (eigene Datei pro Sorte, sonst die gemeinsame „truhe.glb“) ---
  // Wegstein (blender/build_waypoint.py)
  waypoint:     { file: 'wegstein.glb',     scale: 1 },
  chest:        { file: 'truhe.glb',        height: 1.0 },
  chest_wood:   { file: 'truhe_holz.glb',   height: 1.0 },
  chest_silver: { file: 'truhe_silber.glb', height: 1.0 },
  chest_gold:   { file: 'truhe_gold.glb',   height: 1.0 },
};

/** Allgemeine Einstellungen für geladene Modelle */
export const MODEL_SETTINGS = {
  // Materialien in den Spiel-Stil (matt, „Lambert“) umwandeln: passt zum Rest und ist schneller.
  // false = Blender-Materialien (PBR) unverändert übernehmen.
  matte: true,
  castShadow: true,
  fadeTime: 0.2,   // Überblendzeit zwischen Animationen (Sekunden)
};
