/**
 * Gegner-Werte. Alle Zahlen gelten für Gegnerstufe 1 und die Stufe „normal“.
 * Höhere Gegnerlevel und die Stufen „stark“/„Elite“ werden unten (LEVEL_SCALING, TIERS) draufgerechnet.
 *
 * ai = Verhalten:
 *   'melee'   hinlaufen, Warnring vorne, schubsen
 *   'ranged'  Abstand halten, aufpusten, Pusteball schießen (ausweichbar)
 *   'charge'  Warnstreifen am Boden, dann losrollen; danach kurz schwindelig
 *   'leap'    Zielkreis am Boden, dann draufspringen
 */
export const ENEMIES = {
  grummelpilz: {
    name: 'Grummelpilz', model: 'mushroom', ai: 'melee',
    health: 34, speed: 2.6, radius: 0.55, damage: [6, 9],
    aggroRange: 9,       // ab hier läuft er auf die Figur zu
    attackRange: 1.3,
    windup: 0.65,        // Ankündigungszeit vor dem Schubser (Warnring am Boden)
    recover: 0.8,
    xp: 10,
    colors: { cap: 0xd9453b, dots: 0xfff1e0, stem: 0xf3e2c4 },
    puff: [0xff6b6b, 0xfff1e0, 0xffd84a],
  },
  krabbelkaefer: {
    name: 'Krabbelkäfer', model: 'beetle', ai: 'melee',
    health: 18, speed: 4.3, radius: 0.42, damage: [3, 5],
    aggroRange: 10, attackRange: 1.0, windup: 0.45, recover: 0.6, xp: 6,
    colors: { shell: 0x2fb07a, dots: 0xbff7d8, body: 0x23304a },
    puff: [0x5dffa8, 0xbff7d8, 0xffffff],
  },
  pusteblume: {
    name: 'Pusteblume', model: 'dandelion', ai: 'ranged',
    health: 26, speed: 1.6, radius: 0.5, damage: [7, 10],
    aggroRange: 11, attackRange: 9, keepDistance: 6.5, windup: 0.9, recover: 1.3, xp: 12,
    shot: { speed: 7, range: 12, radius: 0.35 },
    colors: { stem: 0x4f9a3c, head: 0xfdfcf0, face: 0xffe58a },
    puff: [0xffffff, 0xfdfcf0, 0xfff3a0],
  },
  stachelchen: {
    name: 'Stachelchen', model: 'hedgehog', ai: 'charge',
    health: 50, speed: 2.2, radius: 0.6, damage: [10, 14],
    aggroRange: 10, attackRange: 7, windup: 0.85, recover: 1.4, xp: 16,
    charge: { speed: 13, time: 0.55 },
    colors: { spikes: 0x7a4f9a, body: 0xd9b48a, nose: 0x2b1d2b },
    puff: [0xb784ff, 0xd9b48a, 0xffffff],
  },
  spinnchen: {
    name: 'Spinnchen', model: 'spider', ai: 'leap',
    health: 40, speed: 3.4, radius: 0.55, damage: [9, 13],
    aggroRange: 11, attackRange: 6, windup: 0.75, recover: 1.0, xp: 15,
    leap: { time: 0.55, radius: 1.5, height: 2.2 },
    colors: { body: 0x3b2f5a, belly: 0x8a6bd8, eyes: 0xffffff },
    puff: [0x8a6bd8, 0xd8c8ff, 0xffffff],
  },
};

/**
 * Gegnerstufen:
 *   normal  – ganz normal
 *   strong  – blau umrandet, mehr Leben/Schaden, bessere Beute
 *   elite   – gelb umrandet mit Krone, viel stärker, garantiert gute Beute
 */
export const TIERS = {
  normal: { name: '', health: 1, damage: 1, speed: 1, scale: 1, xp: 1, outline: null },
  strong: { name: 'Starker', health: 2.2, damage: 1.3, speed: 1.05, scale: 1.15, xp: 2.5, outline: 0x3d8bff },
  elite:  { name: 'Elite', health: 4.5, damage: 1.6, speed: 1.12, scale: 1.4, xp: 6, outline: 0xffd23a },
};

/** Wie stark Gegner pro Gegnerlevel werden (+35 % Leben, +20 % Schaden pro Level über 1) */
export const LEVEL_SCALING = { health: 0.35, damage: 0.2 };

/** Gegner weiter weg als das „schlafen“ (sparen Rechenzeit) */
export const ACTIVE_RANGE = 38;

// Jeder Gegner kennt seinen eigenen Schlüssel (z. B. für das passende Blender-Modell in models.js)
for (const [id, def] of Object.entries(ENEMIES)) def.id = id;
