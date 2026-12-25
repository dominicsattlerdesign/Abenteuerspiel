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
  sword:  { name: 'Schwerter',    one: 'Schwert',      hands: 1, basic: 'knight',    hold: 'Sword', icon: ':dagger:' },
  axe:    { name: 'Äxte',         one: 'Axt',          hands: 1, basic: 'knight',    hold: 'Sword', icon: ':axe:' },
  mace:   { name: 'Streitkolben', one: 'Streitkolben', hands: 1, basic: 'knight',    hold: 'Sword', icon: ':hammer:' },
  bow:    { name: 'Bögen',        one: 'Bogen',        hands: 2, basic: 'ranger',    hold: 'Bow',   icon: ':cls_ranger:' },
  staff:  { name: 'Zauberstäbe',  one: 'Zauberstab',   hands: 2, basic: 'sorceress', hold: 'Staff', icon: ':wand:' },
  nature: { name: 'Naturstäbe',   one: 'Naturstab',    hands: 2, basic: 'druid',     hold: 'Staff', icon: ':el_nature:' },
  shield: { name: 'Schilde',      one: 'Schild',       icon: ':sk_shield:' },
  quiver: { name: 'Köcher',       one: 'Köcher',       icon: ':target:' },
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
 * Pfeiltypen (Name, Symbol, Farbe). Die Wirkung kommt vom passenden Element in src/data/elements.js
 * (fire → Feuer, frost → Frost, spark → Blitz); power aus QUIVER skaliert sie.
 */
export const ARROWS = {
  fire:  { name: 'Brandpfeile', short: 'Brand', icon: ':el_fire:', color: 0xe8783a },
  frost: { name: 'Frostpfeile', short: 'Frost', icon: ':st_frozen:', color: 0x9fd4e8 },
  spark: { name: 'Blitzpfeile', short: 'Blitz', icon: ':el_lightning:', color: 0xf0d860 },
  vine:  { name: 'Rankenpfeile', short: 'Ranken', icon: ':el_nature:', color: 0x9cc86a },   // Regionsköcher Funkelwald
};

/**
 * Betäubungsleiste (großes Update B2, inspiriert von PoE2).
 * Starke Treffer füllen die Leiste unter dem Lebensbalken; ist sie voll, ist der Gegner „schwer betäubt“:
 * er taumelt, leuchtet kurz auf und nimmt eine Weile mehr Schaden.
 *   fill       Prozent der Leiste je Treffer nach Schlagstärke (src/data/attacks.js → FEEL)
 *   heavyWeapon  Faktor für schwere Waffen (Axt, Streitkolben)
 *   tier       wie schnell sich die Leiste je Gegnerstufe füllt (Boss: eigene, langsame Leiste)
 *   decayAfter Sekunden ohne Treffer, danach sinkt die Leiste …
 *   decay      … um so viel Prozent pro Sekunde
 *   time       Dauer der schweren Betäubung (s) je Stufe
 *   vulnerable Schadensfaktor während der schweren Betäubung
 *   cooldown   danach füllt sich die Leiste so lange nicht (s)
 */
export const STUN_BAR = {
  fill: { light: 6, medium: 10, heavy: 18, finisher: 30, slam: 45, skill: 9, ranged: 4 },
  heavyWeapon: 1.4,
  tier: { normal: 1, strong: 0.75, elite: 0.45, boss: 0.1 },
  decayAfter: 2.5,
  decay: 12,
  time: { normal: 2.4, strong: 2.0, elite: 1.5, boss: 4.5 },
  vulnerable: { normal: 1.3, strong: 1.3, elite: 1.25, boss: 1.5 },
  cooldown: { normal: 1, strong: 1.5, elite: 3, boss: 10 },
};

/**
 * Gegner-Reaktionen (großes Update B1).
 *   flinch     leichter Treffer: kurzes Zucken (Sekunden, Winkel)
 *   launch     Wegschleudern bei starken Schlägen: ab welcher Schlagstärke, wie weit/hoch, Überschlag,
 *              Abprallen am Boden (bounce) und an Wänden (wall), Rollen nach der Landung (roll)
 *   death      besiegt: Fall in Schlagrichtung, liegen bleiben, dann Auflösen von außen nach innen
 *   dissolveFx Partikel beim Auflösen je Gegner (enemies.js → id); sonst 'dust'
 */
export const REACTIONS = {
  flinch: { time: 0.16, angle: 0.22 },
  launch: {
    feels: { finisher: 0.7, slam: 1 },   // Faktor je Schlagstärke (andere schleudern nicht)
    speed: 9, up: 6.5, gravity: 24, spin: 9,
    bounce: 0.35, wall: 0.55, roll: 0.8, friction: 6,
    tiers: { normal: 1, strong: 0.6 },   // Elite und Bosse fliegen nicht
  },
  death: { push: 3.2, fall: 0.28, lie: 0.5, dissolve: 1.0 },
  dissolveFx: {
    grummelpilz: 'leaves', schnecke: 'dust', pusteblume: 'leaves', schattenwolf: 'shadow', spinnchen: 'shadow',
    kaktus: 'sand', skorpion: 'sand', schlange: 'sand', geier: 'dust',
    schneebestie: 'snow', frostbaer: 'snow', splitterling: 'ice',   // Frostgeist: eigenes Auflösen in Eisnebel
  },
};
