import { CLASSES, CLASS_ORDER } from './classes.js';

/**
 * Der große gemeinsame Fertigkeitsbaum (alle Klassen teilen sich EINEN Baum).
 *
 *   Ritter oben links (rot/eisen)      Zauberin oben rechts (blau)
 *                  gemeinsame Mitte (Leben, Mana, Tempo)
 *   Waldläufer unten links (moosgrün)  Druidin unten rechts (bernstein/braun)
 *
 * Jede Figur beginnt am Startknoten ihrer Klasse (Waffen vertraut, Startfähigkeit).
 * Von dort führen drei Äste nach außen (Fähigkeiten, Verbesserungen, Meister-Knoten am Ende),
 * ein Pfad nach innen zur Mitte und Brücken zu den Nachbar-Bereichen.
 * Wer den Startknoten einer anderen Klasse erreicht, wird mit deren Waffen vertraut
 * und bekommt deren Startfähigkeit.
 *
 * Knotengrößen:
 *   small   kleiner Wert (+Leben, +Schaden …)
 *   medium  Fähigkeit freischalten oder verbessern
 *   large   starke Fähigkeit oder Startknoten einer Klasse
 *   master  Meister-Knoten ganz außen
 * Jeder Knoten kostet 1 Punkt und muss mit einem gelernten Knoten verbunden sein.
 *
 * Werte-Schlüssel wie bei Ausrüstung (items.js → AFFIXES) plus
 *   block (Blockchance %, nur mit Schild), arrowChance (Köcher-Effekt +%), dualSpeed (Angriffstempo beidhändig),
 *   healthRegen (Leben pro Sekunde), dodgeRecharge (Ausweich-Ladungen füllen sich schneller, %).
 * weapon: true = wirkt nur mit vertrauten Waffen DIESES Bereichs (z. B. Bogenknoten nur mit Bogen).
 */

/** Punkte und Zurücksetzen */
export const TREE_RULES = {
  refundGold: 25,          // einen einzelnen Punkt zurücknehmen (nur Endknoten eines Pfades)
  resetGoldPerPoint: 10,   // alles zurücksetzen bei Oma Linde
  maxSkillSlots: 3,        // 3 Fähigkeiten + Standardangriff
};

/** Aussehen der Bereiche */
export const AREAS = {
  knight:    { name: 'Ritter',     color: '#b4483c', dark: '#5a3a36', sx: -1, sy: -1 },
  sorceress: { name: 'Zauberin',   color: '#4e74b4', dark: '#34405a', sx: 1, sy: -1 },
  ranger:    { name: 'Waldläufer', color: '#5f8a44', dark: '#3a4a30', sx: -1, sy: 1 },
  druid:     { name: 'Druidin',    color: '#c08a3e', dark: '#5a4630', sx: 1, sy: 1 },
  center:    { name: 'Mitte',      color: '#d6c08a', dark: '#5a5040' },
  bridge:    { name: 'Pfad',       color: '#a89a7a', dark: '#4a4236' },
};

/**
 * Kleine Knoten je Bereich: Liste wird der Reihe nach auf die kleinen Plätze verteilt.
 * w = nur mit vertrauten Waffen dieses Bereichs.
 */
const SMALL = {
  knight: [
    { damage: 6, w: 1 }, { armor: 8 }, { health: 15 }, { block: 3 }, { attackSpeed: 5, w: 1 }, { damage: 6, w: 1 },
    { health: 20 }, { armor: 10 }, { block: 3 }, { crit: 2, w: 1 }, { damage: 8, w: 1 }, { health: 15 }, { armor: 8 }, { block: 4 },
  ],
  sorceress: [
    { mana: 12 }, { damage: 6, w: 1 }, { manaRegen: 1 }, { crit: 3 }, { mana: 15 }, { damage: 6, w: 1 },
    { manaRegen: 1 }, { crit: 3 }, { damage: 8, w: 1 }, { mana: 12 }, { attackSpeed: 5, w: 1 }, { manaRegen: 1 }, { mana: 15 }, { crit: 3 },
  ],
  ranger: [
    { attackSpeed: 5, w: 1 }, { crit: 3 }, { moveSpeed: 4 }, { arrowChance: 5 }, { damage: 6, w: 1 }, { attackSpeed: 5, w: 1 },
    { dodgeRecharge: 12 }, { crit: 3 }, { arrowChance: 5 }, { damage: 8, w: 1 }, { health: 12 }, { attackSpeed: 6, w: 1 }, { crit: 3 }, { arrowChance: 5 },
  ],
  druid: [
    { health: 15 }, { healthRegen: 1 }, { damage: 6, w: 1 }, { mana: 12 }, { health: 15 }, { healthRegen: 1 },
    { damage: 6, w: 1 }, { armor: 8 }, { mana: 12 }, { health: 20 }, { damage: 8, w: 1 }, { healthRegen: 1 }, { armor: 8 }, { mana: 15 },
  ],
};

/** Meister-Knoten (ganz außen an den Ästen) */
const MASTERS = {
  knight: [
    { name: 'Bollwerk', icon: '🏰', stats: { block: 10, armor: 20 }, text: 'Mit Schild: viel öfter blocken, mehr Rüstung' },
    { name: 'Klingentanz', icon: '⚔️', stats: { dualSpeed: 12, damage: 10 }, text: 'Beidhändig noch schneller, mehr Schaden' },
    { name: 'Heldenherz', icon: '❤️', stats: { health: 60, healthRegen: 1 }, text: 'Viel mehr Leben' },
  ],
  sorceress: [
    { name: 'Sternenquelle', icon: '🌟', stats: { mana: 60, manaRegen: 3 }, text: 'Viel mehr Mana, schnell wieder voll' },
    { name: 'Zauberkraft', icon: '🔮', stats: { damage: 15 }, text: '+15 % Schaden' },
    { name: 'Funkenglück', icon: '✨', stats: { crit: 8 }, text: 'Viel öfter kritische Treffer' },
  ],
  ranger: [
    { name: 'Falkenblick', icon: '🦅', stats: { crit: 6, damage: 8 }, text: 'Mehr kritische Treffer und Schaden' },
    { name: 'Pfeilmeister', icon: '🎯', stats: { arrowChance: 15 }, text: 'Köcher-Pfeile wirken viel öfter' },
    { name: 'Windläufer', icon: '🌬️', stats: { moveSpeed: 10, attackSpeed: 10, dodgeRecharge: 25 }, text: 'Schneller laufen, schießen und ausweichen' },
  ],
  druid: [
    { name: 'Waldherz', icon: '🌳', stats: { health: 50, healthRegen: 2 }, text: 'Viel mehr Leben, heilt sich selbst' },
    { name: 'Naturkraft', icon: '🍃', stats: { damage: 12, mana: 30 }, text: 'Mehr Schaden und Mana' },
    { name: 'Rindenhaut', icon: '🪵', stats: { armor: 25, health: 30 }, text: 'Harte Rinde: Rüstung und Leben' },
  ],
};

/** Mitte: Ring aus Leben, Mana und Tempo */
const CENTER_RING = [{ health: 12 }, { mana: 10 }, { moveSpeed: 3 }];
const SPOKE = [{ health: 10 }, { mana: 8 }, { dodgeRecharge: 8 }];
const BRIDGE = [{ health: 10 }, { damage: 4 }, { mana: 8 }, { armor: 5 }];

/** Text für die Werte eines Knotens */
export const NODE_STAT_TEXT = {
  damage: (v) => `+${v} % Schaden`, crit: (v) => `+${v} % Kritische Treffer`,
  health: (v) => `+${v} Leben`, armor: (v) => `+${v} Rüstung`,
  mana: (v) => `+${v} Mana`, manaRegen: (v) => `+${v} Mana pro Sekunde`,
  moveSpeed: (v) => `+${v} % Lauftempo`, attackSpeed: (v) => `+${v} % Angriffstempo`,
  block: (v) => `+${v} % Blocken (mit Schild)`, arrowChance: (v) => `+${v} % Köcher-Pfeil-Chance`,
  dualSpeed: (v) => `+${v} % Angriffstempo (beidhändig)`, healthRegen: (v) => `+${v} Leben pro Sekunde`,
  dodgeRecharge: (v) => `+${v} % schnelleres Ausweichen (Ladungen)`,
};
const STAT_ICON = { damage: '💥', crit: '🎯', health: '❤️', armor: '🛡️', mana: '💧', manaRegen: '🔹', moveSpeed: '👟',
  attackSpeed: '⚡', block: '🔰', arrowChance: '🏹', dualSpeed: '⚔️', healthRegen: '💗', dodgeRecharge: '💨' };

/**
 * Ast-Vorlage eines Klassenbereichs (lokale Richtung: along = nach außen, across = quer).
 * Je Eintrag: Art des Knotens. 'u' = Fähigkeit (medium), 'U' = starke Fähigkeit (large),
 * 'g' = Verbesserung, 's' = klein, 'M' = Meister.
 */
const BRANCHES = [
  { angle: -0.6, plan: ['s', 'u', 's', 'g', 'U', 's', 'g', 'M'] },
  { angle: 0,    plan: ['s', 'u', 's', 'U', 'g', 's', 'U', 'M'] },
  { angle: 0.6,  plan: ['s', 'u', 's', 'g', 'U', 's', 'g', 'M'] },
];
const STEP = 1.35;        // Abstand der Knoten auf einem Ast
const START_R = 6;        // Entfernung Startknoten ↔ Mitte
const CENTER_R = 2.4;     // Radius des Rings in der Mitte

let cached = null;

/** Baut den Baum (einmal, danach aus dem Zwischenspeicher). @returns {{nodes, links, byId, starts}} */
export function buildTree() {
  if (cached) return cached;
  const nodes = [], links = [];
  const add = (n) => { nodes.push(n); return n; };
  const link = (a, b) => links.push([a.id, b.id]);
  const smallNode = (id, area, x, y, stats) => {
    const { w, ...st } = stats;
    const key = Object.keys(st)[0];
    return add({ id, kind: 'small', area, x, y, stats: st, weapon: !!w, icon: STAT_ICON[key] || '⭐' });
  };

  // --- Mitte ---
  const ring = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    ring.push(smallNode(`c${i}`, 'center', Math.cos(a) * CENTER_R, Math.sin(a) * CENTER_R, CENTER_RING[i % 3]));
  }
  ring.forEach((n, i) => link(n, ring[(i + 1) % 12]));
  const hub = add({ id: 'heart', kind: 'large', area: 'center', x: 0, y: 0, name: 'Herz des Waldes', icon: '🌳',
    stats: { health: 25, mana: 20, moveSpeed: 4 }, text: 'Mehr Leben, Mana und Tempo' });
  for (const i of [1, 4, 7, 10]) link(hub, ring[i]);

  const starts = {};
  const areaNodes = {};
  for (const cls of CLASS_ORDER) {
    const A = AREAS[cls], C = CLASSES[cls];
    const ux = A.sx / Math.SQRT2, uy = A.sy / Math.SQRT2;   // nach außen
    const vx = -uy, vy = ux;                                  // quer
    const P = (along, across) => ({ x: ux * along + vx * across, y: uy * along + vy * across });
    // Startknoten: Waffen vertraut + Startfähigkeit
    const sk0 = C.skills[0];
    const start = add({ id: `${cls}_start`, kind: 'large', area: cls, ...P(START_R, 0), start: true, familiar: cls,
      unlock: sk0.id, name: `${C.name}-Pfad`, icon: C.icon,
      text: `Waffen vertraut (+20 % Schaden) und Fähigkeit „${sk0.name}“` });
    starts[cls] = start;
    // Speiche zur Mitte (3 Knoten)
    const ringIdx = { knight: 7, sorceress: 10, ranger: 4, druid: 1 }[cls];   // Ringknoten in Richtung des Bereichs
    let prev = ring[ringIdx];
    const target = ring[ringIdx];
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      const n = smallNode(`${cls}_sp${k}`, 'center', target.x + (start.x - target.x) * t, target.y + (start.y - target.y) * t, SPOKE[k - 1]);
      link(prev, n); prev = n;
    }
    link(prev, start);
    // Äste
    const unlocks = C.skills.slice(1).map((s) => s.id);         // 7 Fähigkeiten
    const strong = unlocks.slice(3);                            // die 4 späteren = große Knoten
    const early = unlocks.slice(0, 3);
    const upgrades = C.upgrades.map((u, i) => i);               // 5 Verbesserungen
    const smalls = [...SMALL[cls]];
    const masters = [...MASTERS[cls]];
    const list = [];
    BRANCHES.forEach((br, b) => {
      let last = start;
      br.plan.forEach((kind, k) => {
        // Fächer: drei Äste laufen schräg auseinander nach außen
        const d = STEP * (k + 1);
        const along = START_R + d * Math.cos(br.angle);
        const across = d * Math.sin(br.angle);
        const pos = P(along, across);
        const id = `${cls}_${b}_${k}`;
        let n;
        if (kind === 's') n = smallNode(id, cls, pos.x, pos.y, smalls.shift() || { health: 10 });
        else if (kind === 'u' || kind === 'U') {
          const sid = kind === 'u' ? early.shift() : strong.shift();
          const s = C.skills.find((x) => x.id === sid);
          n = add({ id, kind: kind === 'u' ? 'medium' : 'large', area: cls, ...pos, unlock: sid, name: s.name, icon: s.icon, text: s.text });
        } else if (kind === 'g') {
          const ui = upgrades.shift();
          const up = C.upgrades[ui];
          const s = C.skills.find((x) => x.id === up.skill);
          n = add({ id, kind: 'medium', area: cls, ...pos, upgrade: { cls, index: ui }, name: up.name, icon: s.icon, text: up.text });
        } else {
          const m = masters.shift();
          n = add({ id, kind: 'master', area: cls, ...pos, stats: m.stats, name: m.name, icon: m.icon, text: m.text });
        }
        link(last, n); last = n;
        list.push({ n, b, k });
      });
    });
    // Querverbindungen zwischen den Ästen (macht ein Netz, kein reiner Fächer)
    const at = (b, k) => list.find((x) => x.b === b && x.k === k).n;
    link(at(0, 2), at(1, 2)); link(at(1, 5), at(2, 5));
    areaNodes[cls] = list.map((x) => x.n);
  }

  // --- Brücken zwischen Nachbarbereichen (4 Knoten) ---
  const pairs = [['knight', 'sorceress'], ['sorceress', 'druid'], ['druid', 'ranger'], ['ranger', 'knight']];
  pairs.forEach(([a, b], pi) => {
    const mid = { x: (AREAS[a].sx + AREAS[b].sx) * START_R * 0.62, y: (AREAS[a].sy + AREAS[b].sy) * START_R * 0.62 };
    const near = (cls) => areaNodes[cls].filter((n) => n.kind === 's' || n.kind === 'small')
      .sort((p, q) => Math.hypot(p.x - mid.x, p.y - mid.y) - Math.hypot(q.x - mid.x, q.y - mid.y))[0];
    const from = near(a), to = near(b);
    let prev = from;
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      // leicht nach außen gebogen
      const bx = from.x + (to.x - from.x) * t, by = from.y + (to.y - from.y) * t;
      const bulge = Math.sin(t * Math.PI) * 1.2;
      const len = Math.hypot(mid.x, mid.y) || 1;
      const n = smallNode(`br${pi}_${k}`, 'bridge', bx + (mid.x / len) * bulge, by + (mid.y / len) * bulge, BRIDGE[(k - 1) % 4]);
      link(prev, n); prev = n;
    }
    link(prev, to);
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map(nodes.map((n) => [n.id, []]));
  for (const [a, b] of links) { adj.get(a).push(b); adj.get(b).push(a); }
  cached = { nodes, links, byId, adj, starts };
  return cached;
}

/**
 * Kürzester Weg (Knoten, die noch zu lernen sind) von gelernten Knoten zu `targetId`.
 * @returns {string[]} ids in Lern-Reihenfolge (leer = schon gelernt / unerreichbar)
 */
export function pathTo(allocated, targetId) {
  const T = buildTree();
  if (allocated.has(targetId)) return [];
  const prev = new Map(), queue = [];
  for (const id of allocated) { prev.set(id, null); queue.push(id); }
  while (queue.length) {
    const id = queue.shift();
    if (id === targetId) break;
    for (const nb of T.adj.get(id) || []) if (!prev.has(nb)) { prev.set(nb, id); queue.push(nb); }
  }
  if (!prev.has(targetId)) return [];
  const out = [];
  for (let id = targetId; id && !allocated.has(id); id = prev.get(id)) out.unshift(id);
  return out;
}

/**
 * Empfohlener Weg je Klasse (optional, im Baum als goldene Spur sichtbar):
 * die Fähigkeiten der eigenen Klasse der Reihe nach, dann in die Mitte.
 */
export function recommendedPath(classId) {
  const T = buildTree();
  const order = [`${classId}_0_1`, `${classId}_1_1`, `${classId}_2_1`, `${classId}_1_3`, `${classId}_0_4`, `${classId}_2_4`,
    `${classId}_1_6`, 'heart'];
  const have = new Set([T.starts[classId].id]);
  const out = [];
  for (const id of order) {
    if (!T.byId.has(id)) continue;
    for (const p of pathTo(have, id)) { out.push(p); have.add(p); }
  }
  return out;
}

/** Kann der Knoten weg, ohne dass andere gelernte Knoten den Anschluss verlieren? */
export function canRemove(allocated, id, startId) {
  if (id === startId || !allocated.has(id)) return false;
  const T = buildTree();
  const rest = new Set(allocated); rest.delete(id);
  const seen = new Set([startId]), queue = [startId];
  while (queue.length) {
    const c = queue.shift();
    for (const nb of T.adj.get(c)) if (rest.has(nb) && !seen.has(nb)) { seen.add(nb); queue.push(nb); }
  }
  return seen.size === rest.size;
}
