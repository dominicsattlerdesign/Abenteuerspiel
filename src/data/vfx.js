/**
 * Effekte in Schichten (Zauber, Elemente, Treffer) und Treffergefühl.
 * Benutzt von src/systems/SpellFx.js, src/systems/Effects.js, src/systems/PostFX.js,
 * src/systems/EnemyManager.js und src/core/Game.js.
 *
 * Jeder Zauber-Effekt hat vier Schichten:
 *   1. Aufladen   Licht sammelt sich an der Stab-/Handspitze, Funken werden angezogen (AttackFx)
 *   2. Flug       glühender Kern mit Leuchthof, Schweif, Rauch/Funken, Lichtfleck am Boden + Punktlicht
 *   3. Einschlag  heller Blitz, Luftverzerrung (Druckwelle), Funkenregen, Brocken/Splitter, kurzes Licht
 *   4. Nachwirkung Bodenfleck (Brand, Reif, Ruß, Moos), aufsteigender Rauch/Nebel, langsames Verblassen
 */

/**
 * Effektstärke (Optionen → „:sparkle: Effekte“). Wirkt zusätzlich zur Grafikstufe.
 *   particles  Anteil der Partikel
 *   distort    Stärke der Luftverzerrung (0 = aus)
 *   decal      Dauer der Bodenflecken (Faktor)
 *   after      Nachwirkung (Rauch/Glut) an/aus und wie lange
 */
export const FX_LEVELS = [
  { name: 'Wenig', note: 'übersichtlich, schont den Akku', particles: 0.45, distort: 0, decal: 0.5, after: 0.4 },
  { name: 'Normal', note: '', particles: 1, distort: 1, decal: 1, after: 1 },
  { name: 'Viel', note: 'mehr Funken, längere Spuren', particles: 1.4, distort: 1.25, decal: 1.5, after: 1.4 },
];

/**
 * Farbwelt der Gegner: Warnungen und Gegner-Geschosse sind rot-orange (Spielerzauber nie),
 * damit man im Gewusel sofort sieht, wovor man ausweichen muss.
 */
export const ENEMY_FX = {
  warn: 0xff5a3a,     // Warnringe, Warnstreifen, Zielkreise (Enemy.js, Boss.js)
  halo: 0xff4a2a,     // Leuchthof um Gegner-Geschosse
  haloSize: 2.6,      // × Geschossgröße
  rim: 0xff6a3a,      // Rand von Giftpfützen
};

/**
 * Aussehen je Element. arcane = Standard-Zauberkugel der Zauberin (ohne Element), physical = Pfeile/Steine.
 *   core/glow   Kern und Leuchthof im Flug     trail  Schweif-Farben    smoke  Rauchfarbe (null = keiner)
 *   light       Farbe von Flug- und Einschlaglicht
 *   impact      flash (Blitzfarbe), sparks (Funkenfarben), debris ('embers' | 'shards' | 'arcs' | 'leaves' | 'motes'),
 *               n (Funken), distort (Druckwelle 0…1)
 *   after       decal ('burn' | 'frost' | 'scorch' | 'moss' | 'rune'), time (s), rise (aufsteigende Partikel), rate (pro s)
 */
export const SPELL_FX = {
  fire: {
    core: 0xfff0b0, glow: 0xff8a30, trail: [0xffa040, 0xe8783a, 0xffd070], smoke: 0x5a5550, light: 0xff8a3a,
    impact: { flash: 0xfff0c0, sparks: [0xffa040, 0xffe080, 0xe8783a], debris: 'embers', n: 26, distort: 1 },
    after: { decal: 'burn', time: 4.5, rise: [0xff9a40, 0xffd070, 0x5a5550], rate: 14 },
  },
  frost: {
    core: 0xf4fdff, glow: 0x8fd8f0, trail: [0xbfe9f8, 0xffffff, 0x9fd8ec], smoke: 0xd8f0f8, light: 0x9fdcff,
    impact: { flash: 0xf0fcff, sparks: [0xffffff, 0xbfe9f8, 0x8fc8dc], debris: 'shards', n: 22, distort: 0.6 },
    after: { decal: 'frost', time: 5, rise: [0xe8f8ff, 0xbfe6f2], rate: 8 },
  },
  lightning: {
    core: 0xffffff, glow: 0xf2dc6a, trail: [0xfff4a0, 0xffffff], smoke: null, light: 0xfff0a0,
    impact: { flash: 0xffffff, sparks: [0xfff4a0, 0xffffff, 0xf2dc6a], debris: 'arcs', n: 20, distort: 0.7 },
    after: { decal: 'scorch', time: 3, rise: [0xfff4a0], rate: 6 },
  },
  nature: {
    core: 0xe8ffd0, glow: 0x7fd86a, trail: [0x9fe07a, 0xd8f59a, 0x5fbf5f], smoke: null, light: 0x9fe87a,
    impact: { flash: 0xeaffd8, sparks: [0x9fe07a, 0xd8f59a, 0xfff3b0], debris: 'leaves', n: 18, distort: 0.5 },
    after: { decal: 'moss', time: 5, rise: [0xb8e870, 0x7fb85a], rate: 7 },
  },
  arcane: {
    core: 0xfaf4ff, glow: 0xb48cff, trail: [0xd8c4ff, 0xffffff], smoke: null, light: 0xc8a8ff,
    impact: { flash: 0xf4ecff, sparks: [0xd8c4ff, 0xffffff, 0xb48cff], debris: 'motes', n: 16, distort: 0.6 },
    after: { decal: 'rune', time: 2.2, rise: [0xd8c4ff], rate: 6 },
  },
};

/**
 * Größe der Schichten:
 *   glowGround  Lichtfleck unter dem Geschoss (Radius × Geschossgröße)
 *   melee       Einschlag bei Nahkampf-Elementtreffern (klein, höchstens alle `meleeGap` s je Gegner)
 *   arrow       Einschlag elementarer Köcherpfeile
 */
export const SPELL_SIZES = { glowGround: 4.5, melee: 0.45, meleeGap: 0.35, arrow: 0.55, explodeMin: 0.8 };

/** Luftverzerrung (Druckwellen) im Bild: höchstens `max` gleichzeitig */
export const DISTORTION = { max: 4, life: 0.5, width: 0.05, strength: 0.022 };

/**
 * Schadenszahlen: stapeln sich nicht unleserlich.
 *   window  so lange (s) zählt eine Zahl am selben Ort als „frisch“
 *   near    Abstand (m), ab dem zwei Zahlen denselben Ort teilen
 *   lane    neue Zahl so viel höher (m) als die letzte am selben Ort
 *   side    seitlicher Versatz (m), abwechselnd links/rechts
 *   max     mehr als so viele frische Zahlen am selben Ort: die älteste verschwindet
 */
export const DAMAGE_NUMBERS = { window: 0.5, near: 1.2, lane: 0.38, side: 0.35, max: 4 };

/**
 * Treffergeräusche in Schichten: Schwung (AttackFx) + Treffer (Game._hitFeedback) + Material + Element.
 * Material je Gegner (src/data/enemies.js → id); Bosse siehe `boss`.
 */
export const HIT_MATERIAL = {
  grummelpilz: 'wood', schnecke: 'shell', pusteblume: 'plant', schattenwolf: 'fur', spinnchen: 'chitin',
  kaktus: 'plant', skorpion: 'chitin', schlange: 'scale', geier: 'fur',
  schneebestie: 'fur', frostgeist: 'mist', frostbaer: 'fur', splitterling: 'ice',
  boss: 'chitin',
};
/** Geräusch je Material und Element (Namen in src/systems/Audio.js), Lautstärke */
export const HIT_LAYERS = {
  material: { wood: 'matWood', shell: 'matShell', chitin: 'matChitin', fur: 'matFur', plant: 'matPlant', scale: 'matScale', ice: 'matIce', mist: 'matMist' },
  metal: 'matMetal',      // Klinge/Axt auf Panzer: helles Klirren obendrauf (shell, chitin)
  element: { fire: 'elFire', frost: 'elFrost', lightning: 'elLightning', nature: 'elNature' },
  vol: { material: 0.75, metal: 0.5, element: 0.7 },
};

/**
 * Regionswaffen (Kaladronien Schritt 8): Teilchen, die ständig von der Waffe aufsteigen oder fallen
 * (src/systems/RegionAura.js, normal gemischt, darum auch auf Schnee sichtbar).
 * rate = Teilchen pro Sekunde je Stufe (gewöhnlich … legendär; Boss-Waffe = legendär). alpha = Deckkraft.
 *   wald    kleine taumelnde Blätter und (ab magisch) leuchtende Sporen
 *   wueste  Hitzeflimmern (blasse, schnell steigende Schlieren), ab selten Glutfunken
 *   frost   Frostnebel sinkt von der Klinge, ab selten Eisglitzern (die Waffenspur ist durch das Element eisblau)
 */
export const REGION_FX = {
  wald: {
    rate: [1, 2, 3.5, 6],
    leaf: { colors: [0x5f7a34, 0x7f9a44, 0x8a8a3a], size: 0.12, life: 1.9, fall: -0.4, alpha: 0.95, wob: 0.5 },
    spore: { color: 0xe2ee9a, size: 0.09, life: 1.6, rise: 0.4, alpha: 0.85, from: 1 },   // ab Stufe „from“
  },
  wueste: {
    rate: [1.5, 3, 5, 9],
    shimmer: { color: 0xfff2dc, size: 0.3, life: 0.6, rise: 1.3, alpha: 0.28 },
    ember: { colors: [0xffa040, 0xffd070], size: 0.08, life: 0.8, rise: 1.5, alpha: 1, from: 2 },
  },
  frost: {
    rate: [1.2, 2.5, 4.5, 8],
    mist: { color: 0xa9cfe6, size: 0.42, life: 1.4, fall: -0.3, alpha: 0.45 },
    glitter: { color: 0xf4fcff, size: 0.08, life: 0.7, alpha: 1, from: 2 },
  },
};
