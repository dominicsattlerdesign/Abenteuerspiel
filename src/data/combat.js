/**
 * Kampf-Regeln rund um Waffen: Haupt-/Nebenhand, Waffenvertrautheit, Blocken, Beidhändig-Kampf, Köcher.
 * Alle Zahlen hier lassen sich frei anpassen.
 */

/**
 * Waffenarten (Familie = Anfang der modelId, z. B. sword_2 → sword).
 *   hands   1 = Einhand (Haupt- oder Nebenhand), 2 = Zweihand (belegt beide Hände; Ausnahme: Köcher beim Bogen)
 *   basic   welcher Standardangriff mit dieser Waffe ausgeführt wird (Klasse in classes.js → basic)
 *   hold    Haltung/Animation der Figur (Idle_<hold>, Run_<hold> …)
 */
export const WEAPON_FAMILIES = {
  sword:  { name: 'Schwerter',    one: 'Schwert',      hands: 1, basic: 'knight',    hold: 'Sword', icon: '🗡️' },
  axe:    { name: 'Äxte',         one: 'Axt',          hands: 1, basic: 'knight',    hold: 'Sword', icon: '🪓' },
  mace:   { name: 'Streitkolben', one: 'Streitkolben', hands: 1, basic: 'knight',    hold: 'Sword', icon: '🔨' },
  bow:    { name: 'Bögen',        one: 'Bogen',        hands: 2, basic: 'ranger',    hold: 'Bow',   icon: '🏹' },
  staff:  { name: 'Zauberstäbe',  one: 'Zauberstab',   hands: 2, basic: 'sorceress', hold: 'Staff', icon: '🪄' },
  nature: { name: 'Naturstäbe',   one: 'Naturstab',    hands: 2, basic: 'druid',     hold: 'Staff', icon: '🌿' },
  shield: { name: 'Schilde',      one: 'Schild',       icon: '🛡️' },
  quiver: { name: 'Köcher',       one: 'Köcher',       icon: '🎯' },
};
/** Waffengruppen, die Fähigkeiten verlangen können (classes.js → needs) */
export const WEAPON_GROUPS = {
  melee: { families: ['sword', 'axe', 'mace'], text: 'eine Nahkampfwaffe (Schwert, Axt oder Streitkolben)' },
  bow:   { families: ['bow'], text: 'einen Bogen' },
  staff: { families: ['staff', 'nature'], text: 'einen Stab' },
};

/**
 * Waffenvertrautheit: Startknoten jeder Klasse im Fertigkeitsbaum.
 * Vertraute Waffen machen +20 % Schaden; mit fremden Waffen fehlt der Bonus
 * (und die Waffen-Knoten aus dem Bereich der anderen Klasse wirken nicht).
 */
export const FAMILIARITY = {
  bonus: 20,   // Prozent Schaden
  byClass: {
    knight:    ['sword', 'axe', 'mace', 'shield'],
    sorceress: ['staff'],
    ranger:    ['bow', 'quiver'],
    druid:     ['nature'],
  },
};

/**
 * Automatisches Blocken mit Schild (keine Taste nötig).
 *   base    Blockchance des Schilds nach Seltenheit (Prozent)
 *   vsTier  Anteil davon gegen stärkere Angreifer
 *   max     Höchstwert inkl. Fertigkeitsbaum
 * Nicht blockbar: Sprungangriff des Bosses und Flächenangriffe am Boden (ausweichen!).
 */
export const BLOCK = {
  base: { common: 15, magic: 20, rare: 25, legendary: 30 },
  vsTier: { normal: 1, strong: 0.75, elite: 0.5, boss: 0.33 },
  max: 60,
  pause: 0.3,          // so lange (s) ist man nach einem Block unverwundbar
};

/** Zwei Einhandwaffen: schneller, Hiebe abwechselnd links und rechts, aber kein Blocken */
export const DUAL_WIELD = { attackSpeed: 15 };

/**
 * Köcher (nur mit Bogen): Pfeiltyp und Stufe.
 *   chance  Effektchance pro Treffer (Prozent), power = Stärke, jumps = Blitz springt auf so viele Gegner
 *   bonus   zusätzlicher Bogenschaden (Prozent)
 * Gewöhnliche Köcher haben keinen Pfeiltyp – nur normale Pfeile mit kleinem Schadensbonus.
 */
export const QUIVER = {
  common:    { chance: 15, power: 0.6, jumps: 1, bonus: 5 },
  magic:     { chance: 25, power: 1.0, jumps: 2, bonus: 5 },
  rare:      { chance: 35, power: 1.4, jumps: 3, bonus: 8 },
  legendary: { chance: 50, power: 1.9, jumps: 4, bonus: 12 },
};
/**
 * Pfeiltypen. Werte bei Stärke 1 (power skaliert sie):
 *   fire   brennt `time` s lang mit `dps` × Pfeilschaden pro Sekunde, Gegner glüht orange und raucht
 *   frost  verlangsamt um `slow` für `time` s; `freezeHits` Treffer hintereinander frieren `freeze` s ein
 *   spark  Blitz springt auf `jumps` Gegner in `range` m, macht `damage` × Pfeilschaden
 */
export const ARROWS = {
  fire:  { name: 'Brandpfeile', short: 'Brand', icon: '🔥', color: 0xe8783a, time: 3, dps: 0.25 },
  frost: { name: 'Frostpfeile', short: 'Frost', icon: '❄️', color: 0x9fd4e8, time: 2.5, slow: 0.45, freezeHits: 3, freeze: 1.4 },
  spark: { name: 'Blitzpfeile', short: 'Blitz', icon: '⚡', color: 0xf0d860, range: 5, damage: 0.5 },
};
