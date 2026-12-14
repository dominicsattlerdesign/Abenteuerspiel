/**
 * Gegner-Werte. Später kommen Stufe 2 (blau) und Stufe 3 (Elite) hinzu.
 */
export const ENEMIES = {
  grummelpilz: {
    name: 'Grummelpilz',
    health: 34,
    speed: 2.6,
    radius: 0.55,
    damage: [6, 9],
    aggroRange: 9,       // ab hier läuft er auf die Figur zu
    attackRange: 1.3,
    windup: 0.65,        // Ankündigungszeit vor dem Schubser (Warnring am Boden)
    recover: 0.8,
    xp: 10,              // wird ab Phase 5 genutzt
    colors: { cap: 0xd9453b, dots: 0xfff1e0, stem: 0xf3e2c4 },
  },
};

/** Wo im Testlevel Gegnergruppen stehen (x, z, Anzahl) */
export const SPAWN_GROUPS = [
  { x: 10, z: -4, count: 3 },
  { x: -12, z: -14, count: 4 },
  { x: 14, z: -20, count: 3 },
  { x: -16, z: 8, count: 3 },
  { x: 18, z: 12, count: 4 },
  { x: -4, z: -28, count: 5 },
];
export const RESPAWN_DELAY = 20; // Sekunden, bis eine besiegte Gruppe zurückkommt (zum Üben)
