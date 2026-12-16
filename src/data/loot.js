/**
 * Beute: wie oft etwas fällt und wie selten es ist – alle Stellschrauben an einem Ort.
 * Prozentwerte stehen als Zahlen 0…100 da, damit man sie direkt mit der Tabelle vergleichen kann.
 * Prüfen: `node tools/sim_loot.mjs` würfelt 10.000 Drops und zeigt die echten Prozentwerte.
 */

/** Wie oft ein Gegner überhaupt etwas fallen lässt (Prozent pro besiegtem Gegner) */
export const DROP_CHANCE = {
  normal: { item: 3,  gold: 30,  potion: 5 },    // Stufe 1
  strong: { item: 8,  gold: 45,  potion: 8 },    // Stufe 2
  elite:  { item: 35, gold: 100, potion: 20 },   // Elite (Stufe 3)
};

/** Endboss: genau 2 Gegenstände (mind. 1× Selten), dazu immer Gold und Tränke */
export const BOSS_DROP = { items: [2, 2], minRare: 1, potions: 3, gold: [300, 450] };

/** Welche Seltenheit ein gefundener Gegenstand hat (Prozent, Summe 100) */
export const RARITY_CHANCE = {
  enemy:  { common: 75, magic: 20, rare: 4.5, legendary: 0.5 },  // normale Gegner (Stufe 1 + 2)
  elite:  { common: 55, magic: 32, rare: 11,  legendary: 2 },
  wood:   { common: 75, magic: 20, rare: 4.5, legendary: 0.5 },  // Holztruhe (wie normale Gegner)
  silver: { common: 55, magic: 32, rare: 11,  legendary: 2 },    // Silbertruhe (wie Elite)
  gold:   { common: 0,  magic: 75, rare: 22,  legendary: 3 },    // Goldtruhe (versteckt)
  boss:   { common: 0,  magic: 40, rare: 48,  legendary: 12 },   // Endboss (mind. 1× Selten garantiert)
};

/**
 * Truhen: Anzahl Gegenstände [min, max], Gold [min, max], Trank-Chance.
 * itemChance: Chance (Prozent), dass überhaupt ein Gegenstand drin ist (Holztruhe: 40 %).
 * Wie viele Truhen es gibt und wo: src/data/chests.js
 */
export const CHEST_LOOT = {
  wood:   { items: [1, 1], itemChance: 40,  gold: [10, 20],  potion: 40 },
  silver: { items: [1, 1], itemChance: 100, gold: [25, 45],  potion: 50 },
  gold:   { items: [2, 2], itemChance: 100, gold: [60, 100], potion: 100 },
};

/**
 * Gold von Gegnern: Grundmenge [min, max] × Stufen-Faktor × (1 + perLevel × (Gegnerlevel − 1)).
 * Etwas mehr als früher, damit Händler wichtiger werden.
 */
export const ENEMY_GOLD = { base: [6, 12], perLevel: 0.4, tier: { normal: 1, strong: 2, elite: 4 } };

/**
 * Bei der Wahl des Gegenstands: so oft (Prozent) etwas, das die eigene Klasse gut nutzen kann
 * (vertraute Waffe, Köcher für Bogenschützen, Schild für den Ritter …), sonst etwas Zufälliges.
 */
export const OWN_CLASS_CHANCE = 60;

/**
 * Glücksbonus: Erst nach 300 Gegenständen ohne Legendäres ist der nächste Fund
 * von einem Elite-Gegner, aus einer Truhe oder vom Boss garantiert legendär.
 * Der Zähler steht im Spielstand.
 */
export const PITY = { after: 300, sources: ['elite', 'wood', 'silver', 'gold', 'boss'] };
