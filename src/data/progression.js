import { xpLevelMult, xpPenalty } from './scaling.js';

/**
 * Erfahrung und Level.
 */
export const LEVELS = {
  maxLevel: 30,
  // XP für den Aufstieg von Level L auf L+1: 150 × L^1,8 (gerundet)
  //   Level 1 → 150, 2 → 522, 3 → 1.081, 5 → 2.709, 10 → 9.464, 20 → 32.968
  // Ziel: beim ersten Erreichen des Endbosses etwa Level 5–6 (geprüft mit dem Durchlauf, FEHLERBERICHT.md).
  xpBase: 100,
  xpGrowth: 1.8,
  pointsPerLevel: 1,     // Skillpunkte pro Level-Up
  startPoints: 1,        // Startbonus, damit die erste Fähigkeit schon auf Level 2 klappt
  healthPerLevel: 6,     // Grundwerte wachsen mit jedem Level ein bisschen
  manaPerLevel: 4,
};

/**
 * Erfahrung pro besiegtem Gegner.
 *  - Grundwert nach Gegner-Stufe: Stufe 1 (normal), Stufe 2 (stark), Elite (Stufe 3), Endboss
 *  - wächst mit dem Gegnerlevel nach der Formel in scaling.js (xpLevelMult, auch für Bosse)
 *  - Abzug für zu schwache Gegner: 3–5 Level unter der Figur 25 %, mehr als 5 Level 5 % (scaling.js)
 *  - Helfer des Bosses (Spinnchen aus den Eiern): `minionFactor`
 */
export const ENEMY_XP = {
  normal: 20,
  strong: 50,
  elite: 140,
  boss: 230,             // × xpLevelMult(Boss-Level): Königin Kribbelbein (Level 8) ≈ 2.300 XP
  minionFactor: 0.25,
};

export function xpToNext(level) {
  return Math.round(LEVELS.xpBase * Math.pow(level, LEVELS.xpGrowth));
}

/** XP für einen Gegner der Stufe tierId ('normal' | 'strong' | 'elite' | 'boss') auf Level enemyLevel */
export function enemyXp(tierId, enemyLevel, playerLevel) {
  const lv = Math.max(1, enemyLevel);
  const xp = (ENEMY_XP[tierId] ?? ENEMY_XP.normal) * xpLevelMult(lv) * xpPenalty(playerLevel - lv);
  return Math.max(1, Math.round(xp));
}

// Der Fertigkeitsbaum steht in src/data/skilltree.js.
