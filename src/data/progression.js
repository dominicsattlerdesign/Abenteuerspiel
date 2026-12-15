/**
 * Erfahrung und Level.
 */
export const LEVELS = {
  maxLevel: 30,
  // XP für den Aufstieg von Level L auf L+1: base × L^growth (gerundet)
  //   Level 1 → 100, 2 → 283, 3 → 520, 5 → 1.118, 10 → 3.162, 20 → 8.944, 29 → 15.617
  // Der erste Aufstieg kommt schnell, danach wird es spürbar langsamer (Ziel: Level 8–10 beim Endboss).
  xpBase: 100,
  xpGrowth: 1.5,
  pointsPerLevel: 1,     // Skillpunkte pro Level-Up
  startPoints: 1,        // Startbonus, damit die erste Fähigkeit schon auf Level 2 klappt
  healthPerLevel: 6,     // Grundwerte wachsen mit jedem Level ein bisschen
  manaPerLevel: 4,
};

/**
 * Erfahrung pro besiegtem Gegner.
 *  - Grundwert nach Gegner-Stufe: Stufe 1 (normal), Stufe 2 (stark), Elite (Stufe 3), Endboss
 *  - perLevel: jedes Gegner-Level über 1 gibt so viel mehr (tiefer im Wald lohnt es sich mehr)
 *  - Gegner, die mehr als `lowGap` Level unter der Figur sind, geben nur `lowFactor` (halbe XP)
 */
export const ENEMY_XP = {
  normal: 10,
  strong: 25,
  elite: 70,
  boss: 1000,
  perLevel: 0.8,
  lowGap: 5,
  lowFactor: 0.5,
};

export function xpToNext(level) {
  return Math.round(LEVELS.xpBase * Math.pow(level, LEVELS.xpGrowth));
}

/** XP für einen Gegner der Stufe tierId ('normal' | 'strong' | 'elite' | 'boss') auf Level enemyLevel */
export function enemyXp(tierId, enemyLevel, playerLevel) {
  const X = ENEMY_XP;
  let xp = (X[tierId] ?? X.normal);
  if (tierId !== 'boss') xp *= 1 + X.perLevel * (Math.max(1, enemyLevel) - 1);
  if (playerLevel - enemyLevel > X.lowGap) xp *= X.lowFactor;
  return Math.round(xp);
}

// Der Fertigkeitsbaum steht in src/data/skilltree.js.
