/**
 * Gegner-Werte. Alle Zahlen gelten für Gegnerstufe 1 und die Stufe „normal“.
 * Höhere Gegnerlevel und die Stufen „stark“/„Elite“ werden unten (LEVEL_SCALING, TIERS) draufgerechnet.
 *
 * weak / resist = Element-Schwäche und -Widerstand (fire, frost, lightning, nature, physical)
 *
 * ai = Verhalten:
 *   'melee'   hinlaufen, Warnring vorne, schubsen
 *   'ranged'  Abstand halten, aufpusten, Pusteball schießen (ausweichbar)
 *   'charge'  Warnstreifen am Boden, dann losrollen; danach kurz schwindelig
 *   'leap'    Zielkreis am Boden, dann draufspringen
 *   'prowl'   Schattenwolf: taucht aus einer Schattenpfütze auf, umkreist geduckt die Figur,
 *             springt dann (immer nur einer aus dem Rudel zugleich) mit Zielkreis an
 */
export const ENEMIES = {
  grummelpilz: {
    name: 'Grummelpilz', model: 'mushroom', ai: 'melee',
    weak: 'fire', resist: 'nature',   // Schwäche / Widerstand (src/data/elements.js)
    health: 34, speed: 2.6, radius: 0.55, damage: [6, 9],
    aggroRange: 9,       // ab hier läuft er auf die Figur zu
    attackRange: 1.3,
    windup: 0.65,        // Ankündigungszeit vor dem Schubser (Warnring am Boden)
    recover: 0.8,
    colors: { cap: 0xb4513f, dots: 0xeee2cc, stem: 0xe0d2b6 },
    puff: [0xd07a6a, 0xeee2cc, 0xd8b85a],
  },
  schnecke: {
    name: 'Panzerschnecke', model: 'snail', ai: 'melee',
    weak: 'lightning', resist: 'physical',   // Schwäche / Widerstand (src/data/elements.js)
    health: 30, speed: 2.3, radius: 0.5, damage: [5, 8],
    aggroRange: 9, attackRange: 1.15, windup: 0.6, recover: 1.1,
    // Nach jedem Angriff und manchmal nach einem Treffer zieht sie sich ins Haus zurück:
    // dann nimmt sie viel weniger Schaden. Blitze zucken trotzdem durchs Haus!
    shell: { guard: 0.65, afterHitChance: 0.3, time: 1.4, pierce: 'lightning' },
    colors: { shell: 0x5a4636, body: 0x3a3c52, eyes: 0xd8f070 },
    puff: [0x6ad8ff, 0x9a7a52, 0xf0ecdf],
  },
  pusteblume: {
    name: 'Pusteblume', model: 'dandelion', ai: 'ranged',
    weak: 'fire', resist: 'frost',   // Schwäche / Widerstand (src/data/elements.js)
    health: 26, speed: 1.6, radius: 0.5, damage: [7, 10],
    aggroRange: 11, attackRange: 9, keepDistance: 6.5, windup: 0.9, recover: 1.3,
    shot: { speed: 7, range: 12, radius: 0.35 },
    colors: { stem: 0x5e7d44, head: 0xf0ecdc, face: 0xe2c878 },
    puff: [0xf0ecdf, 0xf0ecdc, 0xe8d898],
  },
  schattenwolf: {
    name: 'Schattenwolf', model: 'wolf', ai: 'prowl',
    weak: 'fire', resist: 'frost',   // Schwäche / Widerstand (src/data/elements.js)
    eliteName: 'Rudelführer Graumähne',   // Elite-Wolf heißt so (statt „Elite Schattenwolf“)
    health: 42, speed: 5.4, radius: 0.55, damage: [9, 13],
    aggroRange: 13, attackRange: 5.2, windup: 0.55, recover: 0.8,
    // Lauern: im Kreis um die Figur schleichen (Abstand circle), dann nacheinander anspringen
    prowl: { circle: 4.6, lurk: [1.2, 2.6] },
    leap: { time: 0.42, radius: 1.15, height: 1.1 },
    // Rudelführer Graumähne stärkt Wölfe in der Nähe
    pack: { radius: 9, damage: 0.25, speed: 0.15 },
    colors: { fur: 0x1e1924, eyes: 0xc9a8ff, ember: 0xff5a2a },
    puff: [0x4a3f5e, 0x2c2536, 0xc9a8ff],
    dissolve: true,   // löst sich beim Besiegen in Schattenrauch auf, die Augen erlöschen zuletzt
  },
  spinnchen: {
    name: 'Spinnchen', model: 'spider', ai: 'leap',
    weak: 'fire', resist: 'nature',   // Schwäche / Widerstand (src/data/elements.js)
    health: 40, speed: 3.4, radius: 0.55, damage: [9, 13],
    aggroRange: 11, attackRange: 6, windup: 0.75, recover: 1.0,
    leap: { time: 0.55, radius: 1.5, height: 2.2 },
    colors: { body: 0x423a54, belly: 0x7c6c9a, eyes: 0xffffff },
    puff: [0x8a7cae, 0xd2c8e0, 0xf0ecdf],
  },
};

/**
 * Gegnerstufen:
 *   normal  – ganz normal
 *   strong  – blau umrandet, mehr Leben/Schaden, bessere Beute
 *   elite   – gelb umrandet mit Krone, viel stärker, garantiert gute Beute
 */
export const TIERS = {
  normal: { name: '', health: 1, damage: 1, speed: 1, scale: 1, outline: null },
  strong: { name: 'Starker', health: 2.2, damage: 1.3, speed: 1.05, scale: 1.15, outline: 0x3d8bff },
  elite:  { name: 'Elite', health: 4.5, damage: 1.6, speed: 1.12, scale: 1.4, outline: 0xffd23a },
};

/** Wie stark Gegner pro Gegnerlevel werden (+35 % Leben, +20 % Schaden pro Level über 1) */
export const LEVEL_SCALING = { health: 0.35, damage: 0.2 };

/** Gegner weiter weg als das „schlafen“ (sparen Rechenzeit) */
export const ACTIVE_RANGE = 38;

// Jeder Gegner kennt seinen eigenen Schlüssel (z. B. für das passende Blender-Modell in models.js)
for (const [id, def] of Object.entries(ENEMIES)) def.id = id;
