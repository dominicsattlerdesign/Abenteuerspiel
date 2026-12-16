/**
 * Erfahrung und Level.
 */
export const LEVELS = {
  maxLevel: 30,
  // XP für den Aufstieg von Level L auf L+1: 150 × L^1,8 (gerundet)
  //   Level 1 → 150, 2 → 522, 3 → 1.081, 5 → 2.709, 10 → 9.464, 20 → 32.968
  // Ziel: beim ersten Erreichen des Endbosses etwa Level 5–6 (geprüft mit dem Durchlauf, FEHLERBERICHT.md).
  xpBase: 150,
  xpGrowth: 1.8,
  pointsPerLevel: 1,     // Skillpunkte pro Level-Up
  startPoints: 1,        // Startbonus, damit die erste Fähigkeit schon auf Level 2 klappt
  healthPerLevel: 6,     // Grundwerte wachsen mit jedem Level ein bisschen
  manaPerLevel: 4,
};

/**
 * Erfahrung pro besiegtem Gegner.
 *  - Grundwert nach Gegner-Stufe: Stufe 1 (normal), Stufe 2 (stark), Elite (Stufe 3), Endboss
 *  - perLevel: jedes Gegner-Level über 1 gibt so viel mehr (tiefer im Wald lohnt es sich mehr).
 *    Achtung: das ist der größte Hebel! Ein Stufe-1-Gegner auf Level 8 gibt 10 × (1 + 0,8 × 7) = 66 XP.
 *  - Gegner, die `lowGap` oder mehr Level unter der Figur sind, geben nur `lowFactor` (25 %)
 *  - Helfer des Bosses (Spinnchen aus den Eiern): `minionFactor`
 */
export const ENEMY_XP = {
  normal: 10,
  strong: 25,
  elite: 70,
  boss: 1000,
  perLevel: 0.8,
  lowGap: 3,
  lowFactor: 0.25,
  minionFactor: 0.25,
};

export function xpToNext(level) {
  return Math.round(LEVELS.xpBase * Math.pow(level, LEVELS.xpGrowth));
}

/** XP für einen Gegner der Stufe tierId ('normal' | 'strong' | 'elite' | 'boss') auf Level enemyLevel */
export function enemyXp(tierId, enemyLevel, playerLevel) {
  const X = ENEMY_XP;
  let xp = (X[tierId] ?? X.normal);
  if (tierId !== 'boss') xp *= 1 + X.perLevel * (Math.max(1, enemyLevel) - 1);
  if (tierId !== 'boss' && playerLevel - enemyLevel >= X.lowGap) xp *= X.lowFactor;
  return Math.round(xp);
}

// Der Fertigkeitsbaum steht in src/data/skilltree.js.
