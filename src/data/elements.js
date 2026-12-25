/**
 * Elemente: Feuer, Frost, Blitz, Natur (plus normaler Schaden).
 *
 * Jeder Treffer hat ein Element (Fähigkeit → `element`, sonst normal).
 * Zusätzlich kann der Fertigkeitsbaum Elementarschaden auf ALLE Angriffe legen
 * (Player.stats.elem → add = Prozent Zusatzschaden, chance = Prozent Chance auf die Wirkung).
 *
 * Wirkungen (alle Werte bei Stärke 1):
 *   fire       brennt `time` s, `dps` × Trefferschaden pro Sekunde. Neuer Brand erneuert nur, stapelt nicht.
 *   frost      verlangsamt um `slow` für `time` s. `freezeHits` Frost-Treffer kurz hintereinander
 *              frieren `freeze` s ein; danach `immune` s lang nicht wieder einfrierbar.
 *   lightning  springt auf `jumps` Gegner im Umkreis `range` und macht dort `damage` × Trefferschaden.
 *   nature     Ranken halten `root` s fest (dann `rootImmune` s Pause) und Gift macht `dps` × Schaden für `time` s.
 *
 * Schwächen/Widerstände der Gegner stehen bei den Gegnern (src/data/enemies.js → weak / resist).
 */
export const ELEMENTS = {
  physical: { name: 'Normal', icon: ':swords:', color: 0xf0ecdf, css: '#fff6b0' },
  fire: {
    name: 'Feuer', icon: ':el_fire:', color: 0xd9783a, css: '#f0965a',
    effect: { time: 3, dps: 0.25, maxDps: 40 },
  },
  frost: {
    name: 'Frost', icon: ':st_frozen:', color: 0x8fc8dc, css: '#9fd8ec',
    effect: { time: 2.5, slow: 0.45, freezeHits: 3, freeze: 1.4, immune: 3 },
  },
  lightning: {
    name: 'Blitz', icon: ':el_lightning:', color: 0xe8d060, css: '#f2dc6a',
    effect: { jumps: 1, range: 5, damage: 0.5 },
  },
  nature: {
    name: 'Natur', icon: ':el_nature:', color: 0x7fb85a, css: '#94cc6a',
    effect: { root: 0.9, rootImmune: 2.5, time: 3, dps: 0.15, maxDps: 30 },
  },
};

/** Reihenfolge für Anzeigen (Filter im Fertigkeitsbaum, Werteliste) */
export const ELEMENT_ORDER = ['fire', 'frost', 'lightning', 'nature'];

/**
 * Schwäche und Widerstand:
 *   weak    Schadensfaktor gegen die Schwäche      → Hinweis „Schwachstelle!“
 *   resist  Schadensfaktor gegen den Widerstand    → Hinweis „Widersteht“
 *   hintGap so viele Sekunden zeigt derselbe Gegner den Hinweis höchstens einmal (sonst wird es zu voll)
 *   effectResist  Wirkungen (Brand, Frost …) bei Widerstand nur so stark
 */
export const ELEMENT_RULES = {
  weak: 1.5,
  resist: 0.5,
  hintGap: 1.6,
  effectResist: 0.4,
  /** Pfeiltypen aus Köchern gehören zu diesen Elementen */
  arrowKinds: { fire: 'fire', frost: 'frost', spark: 'lightning', vine: 'nature' },
};

/** Element einer Fähigkeit oder eines Angriffs (null/undefined = normal) */
export function elementOf(def) {
  return def?.element && ELEMENTS[def.element] ? def.element : 'physical';
}
