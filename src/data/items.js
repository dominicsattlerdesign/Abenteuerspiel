/**
 * Alle Werte rund um Gegenstände, Beute und Truhen.
 * Hier lassen sich Seltenheiten, Bonuswerte, Namen und Preise anpassen.
 */

/** Die 4 Seltenheitsstufen */
/** Die 4 Seltenheitsstufen. color = auf dunklem Grund, ink = auf Pergament (beides gedämpft) */
export const RARITIES = {
  common:    { name: 'Gewöhnlich', color: '#bdb8ae', ink: '#5a554e', hex: 0xa8a39a, affixes: [0, 0], power: 1.0,  price: 1,  weight: 60 },
  magic:     { name: 'Magisch',    color: '#86a9d4', ink: '#365a86', hex: 0x6f93c0, affixes: [1, 1], power: 1.06, price: 2.5, weight: 28 },
  rare:      { name: 'Selten',     color: '#d9b766', ink: '#7d5f17', hex: 0xc9a54e, affixes: [2, 3], power: 1.14, price: 5,  weight: 10 },
  legendary: { name: 'Legendär',   color: '#e0925a', ink: '#9a4818', hex: 0xd27a3e, affixes: [3, 3], power: 1.3,  price: 12, weight: 2 },
};
export const RARITY_ORDER = ['common', 'magic', 'rare', 'legendary'];

/** Ausrüstungsplätze */
export const SLOTS = {
  weapon: { name: 'Waffe' },
  helm:   { name: 'Helm',          icon: '🪖' },
  body:   { name: 'Körperrüstung', icon: '🦺' },
  gloves: { name: 'Handschuhe',    icon: '🧤' },
  boots:  { name: 'Schuhe',        icon: '👢' },
};
export const SLOT_ORDER = ['weapon', 'helm', 'body', 'gloves', 'boots'];

/**
 * Grundtypen: Name und Aussehen am Helden folgen der Seltenheit
 * (gewöhnlich, magisch, selten, legendär). Waffen gehören immer zu einer Klasse.
 */
export const BASES = {
  weapon: {
    knight:    { icon: '🗡️', type: 'Schwert',     names: ['Holzschwert', 'Eisenschwert', 'Ritterschwert', 'Kristallklinge'] },
    sorceress: { icon: '🪄', type: 'Zauberstab',  names: ['Zauberstab', 'Sternenstab', 'Mondstab', 'Kristallstab'] },
    ranger:    { icon: '🏹', type: 'Bogen',       names: ['Kurzbogen', 'Jagdbogen', 'Langbogen', 'Elfenbogen'] },
    druid:     { icon: '🌿', type: 'Naturstab',   names: ['Blätterstab', 'Eichenstab', 'Blütenstab', 'Weltenbaumstab'] },
  },
  helm:   { names: ['Lederkappe', 'Kettenhaube', 'Ritterhelm', 'Kronenhelm'], armor: [3, 5] },
  body:   { names: ['Wams', 'Kettenhemd', 'Brustpanzer', 'Prunkrüstung'], armor: [6, 10] },
  gloves: { names: ['Lederhandschuhe', 'Kettenhandschuhe', 'Ritterstulpen', 'Glitzerhandschuhe'], armor: [2, 4] },
  boots:  { names: ['Lederstiefel', 'Hohe Stiefel', 'Eisenstiefel', 'Siebenmeilenstiefel'], armor: [2, 4] },
};

/** Farbe je Seltenheitsstufe (Beute am Boden, Platzhalter-Figur) */
export const TIER_TINTS = [0x9a6b45, 0xa3adb8, 0x6f8fe0, 0xc9a8ff];

/** Waffenschaden: Grundwert bei Stufe 1, wächst pro Stufe um weaponGrowth (25 %) */
export const WEAPON = { baseDamage: [8, 12], growth: 0.25, referenceAvg: 10 };
/** Rüstung wächst pro Stufe um diesen Anteil */
export const ARMOR_GROWTH = 0.3;

/**
 * Bonuswerte (Affixe). min/max gelten für Stufe 1, perLevel kommt pro Stufe dazu.
 * suffix: Namenszusatz bei magischen Gegenständen.
 */
export const AFFIXES = [
  { id: 'damage',      text: (v) => `+${v} % Schaden`,          min: 5, max: 12, perLevel: 2,   slots: ['weapon', 'gloves', 'helm'], suffix: 'der Stärke' },
  { id: 'attackSpeed', text: (v) => `+${v} % Angriffstempo`,    min: 5, max: 10, perLevel: 1,   slots: ['weapon', 'gloves'],         suffix: 'der Flinkheit' },
  { id: 'health',      text: (v) => `+${v} Leben`,              min: 8, max: 18, perLevel: 4,   slots: ['helm', 'body', 'gloves', 'boots', 'weapon'], suffix: 'des Lebens' },
  { id: 'mana',        text: (v) => `+${v} Mana`,               min: 6, max: 14, perLevel: 3,   slots: ['helm', 'body', 'gloves', 'weapon'], suffix: 'der Magie' },
  { id: 'crit',        text: (v) => `+${v} % Kritische Treffer`, min: 2, max: 5, perLevel: 0.5, slots: ['weapon', 'gloves', 'helm'], suffix: 'des Glücks' },
  { id: 'moveSpeed',   text: (v) => `+${v} % Lauftempo`,        min: 4, max: 9,  perLevel: 0.5, slots: ['boots'],                    suffix: 'des Windes' },
  { id: 'manaRegen',   text: (v) => `+${v} Mana pro Sekunde`,   min: 1, max: 2,  perLevel: 0.3, slots: ['helm', 'body', 'weapon'],   suffix: 'der Quelle' },
  { id: 'armor',       text: (v) => `+${v} Rüstung`,            min: 3, max: 7,  perLevel: 1.5, slots: ['helm', 'body', 'gloves', 'boots'], suffix: 'des Schutzes' },
];

/** Spezialeffekte legendärer Gegenstände (umgesetzt in EnemyManager/Player/Loot) */
export const LEGENDARY_EFFECTS = [
  { id: 'rainbow',  prefix: 'Regenbogen', slots: ['weapon'],
    text: 'Treffer lassen Regenbogen-Funken fliegen, die extra Schaden machen' },
  { id: 'heartLeech', prefix: 'Herzchen', slots: ['weapon', 'gloves'],
    text: 'Jeder Treffer heilt dich um 2 Leben' },
  { id: 'manaSaver', prefix: 'Sternen', slots: ['helm', 'body'],
    text: 'Fähigkeiten kosten 25 % weniger Mana' },
  { id: 'goldMagnet', prefix: 'Glücks', slots: ['gloves', 'body', 'boots'],
    text: 'Mehr Gold und Gold fliegt dir von weiter weg zu' },
  { id: 'sparkStep', prefix: 'Funkel', slots: ['boots', 'helm'],
    text: 'Nach der Ausweichrolle bist du 2 Sekunden lang viel schneller' },
];

/** Namensvorsilben für seltene Gegenstände (z. B. „Sturm-Eisenhelm“) */
export const RARE_PREFIXES = ['Sonnen', 'Mond', 'Sturm', 'Honig', 'Wolken', 'Feen', 'Bären', 'Drachen', 'Blitz', 'Eulen'];

/** Verkaufswert: (base + Stufe * perLevel) * Seltenheits-Preisfaktor */
export const PRICES = { base: 5, perLevel: 4 };

/** Was Gegner fallen lassen (Chancen 0..1) */
export const ENEMY_DROPS = {
  goldChance: 0.65, gold: [2, 6],
  potionChance: 0.12,
  itemChance: 0.2,
  /**
   * Bessere Beute von stärkeren Gegnern:
   *   gold        Goldmenge × Faktor
   *   itemChance  Chance auf einen Gegenstand (ersetzt die normale)
   *   items       zusätzliche garantierte Gegenstände [min, max]
   *   minRarity   Mindest-Seltenheit der Gegenstände
   */
  tiers: {
    normal: { gold: 1, itemChance: 0.2, items: [0, 0], minRarity: 'common', legendaryChance: null },
    strong: { gold: 2, itemChance: 0.5, items: [0, 0], minRarity: 'common', legendaryChance: null },
    elite:  { gold: 4, itemChance: 1, items: [1, 2], minRarity: 'magic', legendaryChance: 0.1 },
  },
};

/** Truhen: Anzahl Gegenstände (wie viele pro Zone: src/data/forest.js → zones[].chests), Mindest-Seltenheit, Gold, Chance auf Legendär */
export const CHEST_TYPES = {
  wood:   { name: 'Holztruhe',   color: 0x9a6236, trim: 0x6b4226, items: [1, 2], minRarity: 'common', gold: [8, 15],  legendaryChance: 0.02 },
  silver: { name: 'Silbertruhe', color: 0xb8c4d4, trim: 0x7d8796, items: [2, 3], minRarity: 'magic',  gold: [15, 30], legendaryChance: 0.08 },
  gold:   { name: 'Goldtruhe',   color: 0xffc83a, trim: 0xd18a1a, items: [3, 4], minRarity: 'rare',   gold: [40, 70], legendaryChance: 0.35 },
};

export const INVENTORY = { columns: 8, rows: 5, maxPotions: 9 };

/** Läden im Dorf */
export const SHOP = {
  buyFactor: 3.5,                    // Kaufpreis = Wert × buyFactor (Verkauf bringt den Wert)
  stockSize: 10,
  potionPrice: { health: 15, mana: 15 },
  stashSize: 40,                     // Felder in der Lagertruhe
};
