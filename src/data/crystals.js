/**
 * Element-Kristalle (Kristallschleifer Linus, Bergviertel – Frostzinnen Schritt 8).
 *
 * Kristalle sind seltene Beute in ALLEN Gebieten (Gegner und Truhen). Man sammelt sie
 * (Player.crystals = { fire: 2, … }); Linus setzt einen davon in eine Waffe:
 *   item.crystal = { el: 'fire', add: 14 }  →  jeder Treffer mit dieser Waffe macht zusätzlich
 *   add % des Schadens als Elementschaden (wie die „Zusatzschaden“-Knoten im Fertigkeitsbaum,
 *   Player.recalcStats → stats.elem[el].add).
 * Eine Waffe hat höchstens einen Kristall; ein neuer ersetzt den alten (der alte geht verloren).
 */
export const CRYSTALS = {
  fire: { name: 'Feuerkristall', icon: ':el_fire:', color: 0xff8a3c },
  frost: { name: 'Frostkristall', icon: ':st_frozen:', color: 0x8fd8ff },
  lightning: { name: 'Blitzkristall', icon: ':el_lightning:', color: 0xffe46a },
  nature: { name: 'Naturkristall', icon: ':el_nature:', color: 0x8ee07a },
};
export const CRYSTAL_ORDER = ['fire', 'frost', 'lightning', 'nature'];

export const CRYSTAL_RULES = {
  // Zusatzschaden in % je nach Gebietsstufe der Waffe (Gegenstandslevel): Grundwert + pro Level, höchstens max
  add: { base: 10, perLevel: 0.25, max: 22 },
  // Preis fürs Einsetzen bei Linus
  cost: { base: 40, perLevel: 5 },
  // Fundchance in Prozent
  drop: { normal: 0.8, strong: 3, elite: 8, boss: 60, chest: 6, goldChest: 18 },
};

export const crystalAdd = (itemLevel) => Math.min(CRYSTAL_RULES.add.max, Math.round(CRYSTAL_RULES.add.base + CRYSTAL_RULES.add.perLevel * (itemLevel || 1)));
export const crystalCost = (itemLevel) => CRYSTAL_RULES.cost.base + CRYSTAL_RULES.cost.perLevel * (itemLevel || 1);
/** Zufälliges Element (für Beute) */
export const randomCrystal = () => CRYSTAL_ORDER[Math.floor(Math.random() * CRYSTAL_ORDER.length)];
