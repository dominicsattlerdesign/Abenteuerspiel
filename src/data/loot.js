/**
 * Beute: wie oft etwas fällt und wie selten es ist – alle Stellschrauben an einem Ort.
 * Prozentwerte stehen als Zahlen 0…100 da, damit man sie direkt mit der Tabelle vergleichen kann.
 * Prüfen: `node tools/sim_loot.mjs` würfelt 10.000 Drops und zeigt die echten Prozentwerte.
 */

/** Wie oft ein Gegner überhaupt etwas fallen lässt (Prozent pro besiegtem Gegner) */
export const DROP_CHANCE = {
  normal: { item: 6,  gold: 35,  potion: 8 },    // Stufe 1
  strong: { item: 15, gold: 50,  potion: 12 },   // Stufe 2
  elite:  { item: 60, gold: 100, potion: 25 },   // Elite (Stufe 3)
};

/** Endboss: so viele Gegenstände garantiert [min, max], dazu immer Gold und Tränke */
export const BOSS_DROP = { items: [2, 3], minRare: 1, potions: 3, gold: [300, 450] };

/** Welche Seltenheit ein gefundener Gegenstand hat (Prozent, Summe 100) */
export const RARITY_CHANCE = {
  enemy:  { common: 70, magic: 22, rare: 7,  legendary: 1 },   // normale Gegner (Stufe 1 + 2)
  elite:  { common: 45, magic: 35, rare: 17, legendary: 3 },
  wood:   { common: 60, magic: 30, rare: 9,  legendary: 1 },   // Holztruhe
  silver: { common: 30, magic: 45, rare: 22, legendary: 3 },   // Silbertruhe
  gold:   { common: 0,  magic: 40, rare: 48, legendary: 12 },  // Goldtruhe (versteckt)
  boss:   { common: 0,  magic: 30, rare: 50, legendary: 20 },  // Endboss (mind. 1× Selten garantiert)
};

/** Truhen: Anzahl Gegenstände [min, max] und Gold [min, max] */
export const CHEST_LOOT = {
  wood:   { items: [1, 1], gold: [10, 20], potion: 50 },
  silver: { items: [1, 2], gold: [25, 45], potion: 60 },
  gold:   { items: [2, 3], gold: [60, 100], potion: 100 },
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
 * Glücksbonus: Nach so vielen Gegenständen ohne Legendäres ist der nächste Fund
 * von einem Elite-Gegner, aus einer Truhe oder vom Boss garantiert legendär.
 * Der Zähler steht im Spielstand.
 */
export const PITY = { after: 150, sources: ['elite', 'wood', 'silver', 'gold', 'boss'] };
