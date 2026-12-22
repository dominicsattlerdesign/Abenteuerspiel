/**
 * Level-Skalierung: alle Formeln, mit denen Gegnerwerte, Erfahrung und Beute mit dem Level wachsen.
 *
 * Gebietsstufen (Gegnerlevel, Boss-Level und Ziel-Spielerlevel stehen pro Gebiet in areas.js → AREA_LEVELS):
 *   Gebiet 1 Funkelwald      Gegner 1–6,  Boss 8,  Figur am Ende ca. 7–8
 *   Gebiet 2 Glutsand-Weiten Gegner 8–14, Boss 16, Figur am Ende ca. 14–15
 *   spätere Gebiete          Gegner 16–30, Boss bis 32
 *
 * Grundidee: Gegner wachsen etwas schneller als linear (Faktor `curve` pro Level),
 * Ausrüstung wächst ebenfalls, aber langsamer – so sind Gegner in Gebiet 2 deutlich stärker,
 * und man braucht die bessere Beute und die Fertigkeiten von dort.
 *
 * Geprüft mit `node tools/sim_xp.mjs` und dem Durchlauf im echten Spiel (docs/fortschritt/MEGA_UPDATE.md, Schritt 5).
 */

/** Gegnerwerte: Faktor = (1 + linear × (L−1)) × curve^(L−1) */
export const ENEMY_SCALING = {
  health: { linear: 0.3, curve: 1.045 },   // L2 1,37 · L6 3,1 · L8 4,1 · L14 8,7 · L20 16
  damage: { linear: 0.18, curve: 1.03 },   // L2 1,21 · L6 2,2 · L8 2,8 · L14 4,9 · L20 8,1
};

/** Erfahrung pro Gegner: Grundwert der Stufe (progression.js) × (1 + linear × (L−1)) × curve^(L−1) */
export const XP_SCALING = {
  linear: 0.7,
  curve: 1.065,
  // Abzug für zu schwache Gegner (Figur-Level minus Gegnerlevel):
  //   3–5 Level darunter → 25 %,  mehr als 5 Level darunter → 5 %
  penalty: [
    { gap: 6, factor: 0.05 },
    { gap: 3, factor: 0.25 },
  ],
};

/** Ausrüstung: Grundwerte (Waffenschaden, Rüstung) × (1 + linear × (L−1)) × curve^(L−1) */
export const ITEM_SCALING = {
  weapon: { linear: 0.25, curve: 1.03 },   // L6 2,6 · L8 3,3 · L14 6,2
  armor: { linear: 0.3, curve: 1.03 },
  // Mindeststufe zum Tragen: Gegenstandslevel minus so viel (Waffen und Rüstungen; Schmuck hat keine)
  requireBelow: 1,
  requireSlots: ['weapon', 'shield', 'quiver', 'helm', 'body', 'gloves', 'boots'],
};

/**
 * Händler-Ware: Gegenstandslevel passend zum höchsten freigeschalteten Gebiet.
 *   Level = Figur-Level, aber begrenzt auf [niedrigstes Gegnerlevel, höchstes Gegnerlevel + over] dieses Gebiets,
 *   dazu ein wenig Zufall (spread). Der Handelsposten in Gebiet 2 hat eigene, bessere Ware (`tradingPost`).
 *   rarity: Chancen in Prozent (gewöhnlich, magisch, selten, legendär)
 */
export const SHOP_LEVELS = {
  village: { over: 1, spread: [-1, 1], rarity: { common: 45, magic: 40, rare: 13, legendary: 2 } },
  tradingPost: { over: 2, spread: [0, 1], rarity: { common: 20, magic: 50, rare: 25, legendary: 5 } },
  mountainPost: { over: 2, spread: [0, 1], rarity: { common: 15, magic: 50, rare: 30, legendary: 5 } },   // Gunnar (Frostzinnen)
};

/** Gegenstandslevel der Ware: areaLevels = AREA_LEVELS[gebiet] (areas.js) */
export function shopItemLevel(playerLevel, areaLevels, kind = 'village') {
  const S = SHOP_LEVELS[kind], [lo, hi] = areaLevels.enemies;
  const base = Math.min(hi + S.over, Math.max(lo, playerLevel));
  const d = S.spread[0] + Math.floor(Math.random() * (S.spread[1] - S.spread[0] + 1));
  return Math.max(1, Math.min(hi + S.over, base + d));
}

const grow = (s, L) => (1 + s.linear * (Math.max(1, L) - 1)) * Math.pow(s.curve, Math.max(1, L) - 1);

export const enemyHealthMult = (L) => grow(ENEMY_SCALING.health, L);
export const enemyDamageMult = (L) => grow(ENEMY_SCALING.damage, L);
export const xpLevelMult = (L) => grow(XP_SCALING, L);
export const weaponMult = (L) => grow(ITEM_SCALING.weapon, L);
export const armorMult = (L) => grow(ITEM_SCALING.armor, L);

/** XP-Faktor für einen Gegner, der `gap` Level unter der Figur ist */
export function xpPenalty(gap) {
  for (const p of XP_SCALING.penalty) if (gap >= p.gap) return p.factor;
  return 1;
}

/** Mindest-Figurlevel, um einen Gegenstand zu tragen (0 = keine Mindeststufe) */
export function requiredLevel(item) {
  if (!item || !ITEM_SCALING.requireSlots.includes(item.slot)) return 0;
  return Math.max(1, (item.level || 1) - ITEM_SCALING.requireBelow);
}

export const canWear = (item, playerLevel) => playerLevel >= requiredLevel(item);

/**
 * Bosse passen sich an starke Figuren an (Abschluss-Test, docs/fortschritt/MEGA_UPDATE.md Schritt 11):
 * Wer ein Gebiet ganz durchspielt, hat oft seltene Ausrüstung und fast doppelte Angriffskraft – der Boss fiel dann
 * in einer Minute. Ist die Angriffskraft der Figur höher als geplant (BOSS.planPower), bekommt der Boss mehr Leben
 * (und etwas mehr Schaden). Schwächer als geplant → keine Änderung (nie leichter als die Grundwerte).
 *   Lebensfaktor  = (Angriffskraft / planPower) ^ exponent, zwischen 1 und max
 *   Schadensfaktor = 1 + damageShare × (Lebensfaktor − 1)
 */
export const BOSS_POWER = {
  exponent: 1,
  max: 2.2,
  damageShare: 0.25,
};

/** Angriffskraft einer Figur: Waffenschaden-Faktor × Angriffstempo × Krit (Player.stats) */
export function attackPower(st) {
  if (!st) return 0;
  return st.damageMult * st.attackSpeed * (1 + (st.critChance || 0) * ((st.critMultiplier || 1) - 1));
}

/** Lebensfaktor eines Bosses für diese Angriffskraft */
export function bossPowerFactor(power, planPower) {
  if (!power || !planPower) return 1;
  return Math.min(BOSS_POWER.max, Math.max(1, (power / planPower) ** BOSS_POWER.exponent));
}
