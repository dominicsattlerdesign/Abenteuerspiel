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
 *   Material „skin“, „hair“, „cloth…“     → bekommt die Farben aus der Charaktererstellung
 *   Material „orb“                        → Leuchtfarbe der Klasse (Kristall am Stab)
 *   Formziel „blink“                      → die Figur blinzelt ab und zu
 *   Objekt „gear_helm/body/gloves/boots“  → nur sichtbar, wenn der Platz ausgerüstet ist, in Gegenstandsfarbe
 *   Objekt „weapon“                       → eigene Waffe im Modell (sonst bekommt die Figur die Platzhalter-Waffe)
 *   Objekt „hand_R“                       → hier wird die Platzhalter-Waffe angehängt
 *   Truhen: Objekt „lid“                  → klappt beim Öffnen auf
 */
const CHAR_ANIMS = {
  idle: ['idle', 'Idle'], walk: ['walk', 'Walk', 'run', 'Run'],
  attack: ['attack', 'Attack'], cast: ['cast', 'Cast', 'attack', 'Attack'],
  dodge: ['dodge', 'Dodge', 'roll', 'Roll'], faint: ['faint', 'Faint', 'death', 'Death'],
  cheer: ['cheer', 'Cheer', 'cast', 'Cast'],
};
/** Dorfbewohner: zusätzlich Winken und Arbeiten (Hämmern / Umrühren / Fegen) */
const VILLAGER_ANIMS = { ...CHAR_ANIMS, wave: ['wave', 'Wave'], work: ['work', 'Work'] };
const ENEMY_ANIMS = {
  idle: ['idle', 'Idle'], walk: ['walk', 'Walk', 'run', 'Run'],
  windup: ['windup', 'Windup', 'attack', 'Attack'], attack: ['attack', 'Attack'],
  stunned: ['dizzy', 'Dizzy', 'idle', 'Idle'],
};

export const MODELS = {
  // --- Spielfiguren: eine Datei je Körperform mit allen Teilen (blender/build_heroes.py) ---
  // Welche Teile und Animationen eine Klasse nutzt, steht in src/data/heroes.js.
  hero_m: { file: 'held_m.glb', scale: 1.2, merge: true, anims: CHAR_ANIMS },
  hero_w: { file: 'held_w.glb', scale: 1.2, merge: true, anims: CHAR_ANIMS },

  // --- Bewohner im Dorf ---
  // (aus blender/build_characters.py, im Spiel-Maßstab gebaut → scale 1)
  smith: { file: 'schmied.glb',      scale: 1, merge: true, anims: VILLAGER_ANIMS },
  witch: { file: 'kraeuterhexe.glb', scale: 1, merge: true, anims: VILLAGER_ANIMS },
  elder: { file: 'oma_linde.glb',    scale: 1, merge: true, anims: VILLAGER_ANIMS },
  host:  { file: 'wirtin.glb',       scale: 1, merge: true, anims: VILLAGER_ANIMS },
  villager_m: { file: 'dorf_mann.glb', scale: 1, merge: true, anims: VILLAGER_ANIMS },
  villager_f: { file: 'dorf_frau.glb', scale: 1, merge: true, anims: VILLAGER_ANIMS },

  // --- Gegner (Name = Schlüssel aus src/data/enemies.js) ---
  grummelpilz:   { file: 'grummelpilz.glb',   height: 1.3, anims: ENEMY_ANIMS },
  krabbelkaefer: { file: 'krabbelkaefer.glb', height: 0.7, anims: ENEMY_ANIMS },
  pusteblume:    { file: 'pusteblume.glb',    height: 1.6, anims: ENEMY_ANIMS },
  stachelchen:   { file: 'stachelchen.glb',   height: 0.9, anims: ENEMY_ANIMS },
  spinnchen:     { file: 'spinnchen.glb',     height: 0.9, anims: ENEMY_ANIMS },

  // --- Endboss ---
  kribbelbein: { file: 'koenigin_kribbelbein.glb', height: 4.6,
    anims: { ...ENEMY_ANIMS, roar: ['roar', 'Roar', 'attack', 'Attack'], jump: ['jump', 'Jump', 'attack', 'Attack'] } },

  // --- Dorfgebäude (aus blender/build_village.py, 1 Einheit = 1 m, daher feste Skalierung) ---
  house_smithy: { file: 'house_smithy.glb', scale: 1 },
  house_witch:  { file: 'house_witch.glb',  scale: 1 },
  house_tavern: { file: 'house_tavern.glb', scale: 1 },
  house_elder:  { file: 'house_elder.glb',  scale: 1 },
  house_barn:   { file: 'house_barn.glb',   scale: 1 },
  house_home_a: { file: 'house_home_a.glb', scale: 1 },
  house_home_b: { file: 'house_home_b.glb', scale: 1 },
  fountain:     { file: 'fountain.glb',     scale: 1 },
  // Requisiten + Bäume in einer Datei (blender/build_props.py); einzelne Teile per Models.part('props', name)
  props:        { file: 'props.glb',        scale: 1 },

  // --- Innenräume (blender/build_interiors.py) – werden erst beim Betreten geladen (lazy) ---
  interior_smithy: { file: 'interior_smithy.glb', scale: 1, lazy: true },
  interior_witch:  { file: 'interior_witch.glb',  scale: 1, lazy: true },
  interior_tavern: { file: 'interior_tavern.glb', scale: 1, lazy: true },
  interior_elder:  { file: 'interior_elder.glb',  scale: 1, lazy: true },
  interior_barn:   { file: 'interior_barn.glb',   scale: 1, lazy: true },
  interior_home_a: { file: 'interior_home_a.glb', scale: 1, lazy: true },
  interior_home_b: { file: 'interior_home_b.glb', scale: 1, lazy: true },

  // --- Truhen (eigene Datei pro Sorte, sonst die gemeinsame „truhe.glb“) ---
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
