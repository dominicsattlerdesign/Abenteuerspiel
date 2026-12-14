import { CLASSES } from './classes.js';

/**
 * Erfahrung, Level und Skilltree.
 */
export const LEVELS = {
  maxLevel: 30,
  // XP für den Aufstieg von Level L auf L+1: base * L^growth
  xpBase: 50,
  xpGrowth: 1.5,         // Phase 9: etwas langsamer, damit man mit ~Level 10 beim Boss ankommt
  pointsPerLevel: 1,     // Skillpunkte pro Level-Up
  startPoints: 1,        // Startbonus, damit die erste Fähigkeit schon auf Level 2 klappt
  healthPerLevel: 6,     // Grundwerte wachsen mit jedem Level ein bisschen
  manaPerLevel: 4,
  enemyXpPerLevel: 0.3,  // Gegner höherer Stufe geben 30 % mehr XP pro Stufe
};

export function xpToNext(level) {
  return Math.round(LEVELS.xpBase * Math.pow(level, LEVELS.xpGrowth));
}

/** Kosten zum Zurücksetzen des Skilltrees im Dorf (Phase 6): Gold pro verteiltem Punkt */
export const RESPEC_GOLD_PER_POINT = 10;

/**
 * Kleine Knoten: Werte je "Arm" des Baums (Themen).
 * Schlüssel wie bei Ausrüstungs-Bonuswerten (siehe items.js → AFFIXES).
 */
const ARMS = [
  { name: 'Kraft',     icon: '💥', color: '#ff7a5a', small: [{ damage: 6 }, { crit: 3 }, { damage: 6 }, { damage: 8 }, { crit: 3 }] },
  { name: 'Schutz',    icon: '❤️', color: '#ff5a7a', small: [{ health: 15 }, { armor: 6 }, { health: 15 }, { health: 20 }, { armor: 8 }] },
  { name: 'Magie',     icon: '💧', color: '#5aa8ff', small: [{ mana: 12 }, { manaRegen: 1 }, { mana: 12 }, { mana: 15 }, { manaRegen: 1 }] },
  { name: 'Flinkheit', icon: '👟', color: '#7ee05a', small: [{ moveSpeed: 4 }, { attackSpeed: 6 }, { attackSpeed: 6 }, { moveSpeed: 5 }, { attackSpeed: 8 }] },
];
const CROSS = { health: 10, mana: 6 }; // Verbindungsknoten zwischen zwei Armen

/** Welche Fähigkeit / Verbesserung auf welchem großen Knoten liegt: [arm][n2, n4, n7] */
const BIG_LAYOUT = [
  [{ unlock: 1 }, { unlock: 5 }, { upgrade: 1 }],
  [{ unlock: 2 }, { unlock: 6 }, { upgrade: 2 }],
  [{ unlock: 3 }, { unlock: 7 }, { upgrade: 3 }],
  [{ unlock: 4 }, { upgrade: 0 }, { upgrade: 4 }],
];

/**
 * Baut den Skilltree einer Klasse (37 Knoten): Startknoten in der Mitte,
 * 4 Arme mit je 9 Knoten, Querverbindungen zwischen den Armen = ein Netz.
 * Jede Klasse startet in ihrer eigenen Ecke des Netzes (rotiert).
 * @returns {{nodes: object[], links: [string,string][]}}
 */
export function buildSkillTree(classId) {
  const cls = CLASSES[classId];
  const nodes = [];
  const links = [];
  const add = (n) => { nodes.push(n); return n; };
  const link = (a, b) => links.push([a.id, b.id]);
  // Jede Klasse beginnt in einer anderen Ausrichtung des Netzes
  const rot = { knight: 0, sorceress: 1, ranger: 2, druid: 3 }[classId];
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const start = add({ id: 'start', kind: 'start', x: 0, y: 0, name: 'Start', icon: cls.icon });
  const firstOfArm = [];

  for (let a = 0; a < 4; a++) {
    const arm = ARMS[a];
    const [dx, dy] = dirs[(a + rot) % 4];
    const [px, py] = [-dy, dx];
    const P = (d, p) => ({ x: dx * d + px * p, y: dy * d + py * p });
    const small = (i, pos) => {
      const stats = arm.small[i];
      return add({ id: `a${a}s${i}`, kind: 'small', ...pos, stats, icon: arm.icon, color: arm.color, arm: arm.name });
    };
    const big = (k, pos) => {
      const b = BIG_LAYOUT[a][k];
      const n = { id: `a${a}b${k}`, kind: 'big', ...pos, color: arm.color, arm: arm.name };
      if (b.unlock !== undefined) {
        const sk = cls.skills[b.unlock];
        Object.assign(n, { unlock: sk.id, name: sk.name, icon: sk.icon, text: sk.text });
      } else {
        const up = cls.upgrades[b.upgrade];
        const sk = cls.skills.find((s) => s.id === up.skill);
        Object.assign(n, { upgrade: b.upgrade, name: up.name, icon: sk.icon, text: up.text });
      }
      return add(n);
    };
    const n1 = small(0, P(1.4, 0));
    const n2 = big(0, P(2.8, 0));
    const n3 = small(1, P(3.7, 1.15));
    const n4 = big(1, P(4.7, 1.8));
    const n5 = small(2, P(3.7, -1.15));
    const n6 = small(3, P(4.7, -1.8));
    const n9 = small(4, P(4.6, 0));
    const n7 = big(2, P(5.7, 0));
    link(start, n1); link(n1, n2); link(n2, n3); link(n3, n4); link(n2, n5); link(n5, n6);
    link(n3, n9); link(n5, n9); link(n9, n7);
    firstOfArm.push({ n1, P });
  }
  // Querverbindungen: je ein Knoten zwischen zwei benachbarten Armen
  for (let a = 0; a < 4; a++) {
    const A = firstOfArm[a], B = firstOfArm[(a + 1) % 4];
    const x = (A.n1.x + B.n1.x) * 1.3, y = (A.n1.y + B.n1.y) * 1.3;
    const c = add({ id: `x${a}`, kind: 'small', x, y, stats: { ...CROSS }, icon: '⭐', color: '#ffd84a', arm: 'Allrounder' });
    link(A.n1, c); link(c, B.n1);
  }
  return { nodes, links };
}

/** Text für die Werte eines kleinen Knotens */
export const NODE_STAT_TEXT = {
  damage: (v) => `+${v} % Schaden`, crit: (v) => `+${v} % Kritische Treffer`,
  health: (v) => `+${v} Leben`, armor: (v) => `+${v} Rüstung`,
  mana: (v) => `+${v} Mana`, manaRegen: (v) => `+${v} Mana pro Sekunde`,
  moveSpeed: (v) => `+${v} % Lauftempo`, attackSpeed: (v) => `+${v} % Angriffstempo`,
};
