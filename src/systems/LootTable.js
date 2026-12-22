/**
 * Würfelt Beute nach den Tabellen in src/data/loot.js – ohne 3D, damit das
 * Simulationsskript (tools/sim_loot.mjs) genau dieselbe Logik benutzt wie das Spiel.
 *
 * Ergebnis eines Wurfs: { gold, potions, items: ['common' | 'magic' | 'rare' | 'legendary', …] }
 */
import { DROP_CHANCE, BOSS_DROP, RARITY_CHANCE, CHEST_LOOT, ENEMY_GOLD, PITY } from '../data/loot.js';

export const RARITY_ORDER = ['common', 'magic', 'rare', 'legendary'];
const between = ([a, b], rnd) => a + Math.floor(rnd() * (b - a + 1));
const pct = (p, rnd) => rnd() * 100 < p;

/** Eine Seltenheit aus einer Prozent-Tabelle ziehen */
export function rollRarityFrom(table, rnd = Math.random) {
  let x = rnd() * RARITY_ORDER.reduce((s, r) => s + (table[r] || 0), 0);
  for (const r of RARITY_ORDER) { x -= table[r] || 0; if (x < 0) return r; }
  return 'common';
}

export class LootRoller {
  /**
   * @param state  wird im Spielstand gespeichert: { sinceLegendary } (Glücksbonus-Zähler)
   * @param rnd    Zufallsfunktion 0…1 (für Tests austauschbar)
   */
  constructor(state = {}, rnd = Math.random) {
    this.state = state;
    this.state.sinceLegendary ??= 0;
    this.rnd = rnd;
  }

  /** Seltenheit für einen Fund aus `source` (Tabellenname) – mit Glücksbonus */
  rarity(source) {
    const S = this.state;
    const r = S.sinceLegendary >= PITY.after && PITY.sources.includes(source)
      ? 'legendary'
      : rollRarityFrom(RARITY_CHANCE[source], this.rnd);
    S.sinceLegendary = r === 'legendary' ? 0 : S.sinceLegendary + 1;
    return r;
  }

  /**
   * Beute eines Gegners.
   * @param tierId  'normal' | 'strong' | 'elite'
   * @param more    Faktor auf die Gegenstands-Chance (Schwierigkeit „Mutig“, Glücksstein)
   * @param goldMore Faktor auf die Goldmenge (Glücks-Bonus auf Ausrüstung)
   */
  enemy(tierId, level = 1, { more = 1, goldMore = 1 } = {}) {
    const C = DROP_CHANCE[tierId] || DROP_CHANCE.normal, rnd = this.rnd;
    const out = { gold: 0, potions: 0, items: [] };
    if (pct(C.gold, rnd)) {
      const g = between(ENEMY_GOLD.base, rnd) * (ENEMY_GOLD.tier[tierId] || 1) * (1 + ENEMY_GOLD.perLevel * (level - 1));
      out.gold = Math.max(1, Math.round(g * goldMore));
    }
    if (pct(C.potion, rnd)) out.potions = 1;
    if (pct(C.item * more, rnd)) out.items.push(this.rarity(tierId === 'elite' ? 'elite' : 'enemy'));
    return out;
  }

  /** Beute einer Truhe ('wood' | 'silver' | 'gold') */
  chest(type) {
    const C = CHEST_LOOT[type], rnd = this.rnd;
    const out = { gold: between(C.gold, rnd), potions: pct(C.potion, rnd) ? 1 : 0, items: [] };
    const n = pct(C.itemChance ?? 100, rnd) ? between(C.items, rnd) : 0;
    for (let i = 0; i < n; i++) out.items.push(this.rarity(type));
    return out;
  }

  /** Beute des Endbosses: BOSS_DROP.items Gegenstände, mindestens einer selten oder besser */
  boss(over = null) {
    const rnd = this.rnd, D = { ...BOSS_DROP, ...over };   // over: Boss-eigene Werte (z. B. ICEBOSS.drop: 2–3 Gegenstände)
    const out = { gold: between(D.gold, rnd), potions: D.potions, items: [] };
    const n = between(D.items, rnd);
    for (let i = 0; i < n; i++) out.items.push(this.rarity('boss'));
    const good = out.items.filter((r) => RARITY_ORDER.indexOf(r) >= 2).length;
    for (let i = 0, k = good; k < D.minRare && i < out.items.length; i++) {
      if (RARITY_ORDER.indexOf(out.items[i]) < 2) { out.items[i] = 'rare'; k++; }
    }
    return out;
  }
}
