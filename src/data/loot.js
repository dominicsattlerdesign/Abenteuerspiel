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

/**
 * Beute-Auftritt (Schritt 10, B5): Gegenstände springen im Bogen heraus, prallen kurz auf,
 * Lichtsäule und Klang je Seltenheit; legendär mit eigenem Klang, hellem Strahl und Bildschirmrand.
 * Gold fliegt beim Aufsammeln zur Figur (Magnet) und klimpert.
 */
export const LOOT_SHOW = {
  /** Sprung: Höhe [min, max], seitlich [min, max] (m/s), Schwerkraft, Abprall (Anteil der Fallgeschwindigkeit) */
  jump: { up: [6, 7.5], side: [1.2, 2.8], gravity: 18, bounce: 0.32 },
  /** Lichtsäule: Höhe (m), Deckkraft, Zeit zum Hochwachsen (s) */
  beam: { common: 1.2, magic: 2.6, rare: 4.2, legendary: 9 },
  beamOpacity: { common: 0.12, magic: 0.28, rare: 0.36, legendary: 0.5 },
  beamGrow: 0.45,
  /** Leuchtfleck am Boden (Größe in m, 0 = keiner) */
  glow: { common: 0, magic: 1.1, rare: 1.5, legendary: 2.4 },
  /** Klang beim Landen (zusätzlich zum Aufprall) */
  sound: { common: null, magic: 'dropMagic', rare: 'dropRare', legendary: 'dropLegendary' },
  /** Bildschirmrand leuchtet kurz in der Seltenheitsfarbe (Sekunden; nur legendär) */
  edgeFlash: 1.6,
  /** Gold: ab dieser Entfernung fliegt es zur Figur (mit „Goldmagnet“-Fertigkeit weiter), Tempo */
  goldMagnet: 2.8, goldMagnetSkill: 4.5, goldSpeed: 9,
};
