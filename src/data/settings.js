/**
 * Schwierigkeitsstufen – jederzeit im Pausenmenü unter „⚙️ Optionen“ umstellbar.
 *
 *   enemyDamage  Schaden, den Monster austeilen (1 = normal)
 *   enemyHealth  Lebenspunkte der Monster
 *   potionBonus  Tränke heilen so viel mehr (0.5 = +50 %)
 *   goldLoss     Anteil Gold, der beim Ohnmächtigwerden verloren geht
 *   loot         Mehr/weniger Beute (Faktor auf die Drop-Chancen)
 */
export const DIFFICULTY = {
  cozy: {
    name: '🌼 Gemütlich', note: 'Für kleine Abenteurer: Monster hauen sanft, Tränke heilen mehr.',
    enemyDamage: 0.6, enemyHealth: 0.8, potionBonus: 0.5, goldLoss: 0, loot: 1,
  },
  adventure: {
    name: '⚔️ Abenteuer', note: 'So ist das Spiel gedacht.',
    enemyDamage: 1, enemyHealth: 1, potionBonus: 0, goldLoss: 0.1, loot: 1,
  },
  brave: {
    name: '🔥 Mutig', note: 'Für Profis: stärkere Monster, dafür mehr Beute.',
    enemyDamage: 1.35, enemyHealth: 1.3, potionBonus: 0, goldLoss: 0.15, loot: 1.3,
  },
};
export const DIFFICULTY_ORDER = ['cozy', 'adventure', 'brave'];

/** Grundeinstellungen beim allerersten Start */
export const DEFAULT_SETTINGS = {
  music: 0.6,          // Musiklautstärke 0…1
  sfx: 0.8,            // Geräusche 0…1
  rumble: true,        // Controller-Vibration
  difficulty: 'adventure',
};
