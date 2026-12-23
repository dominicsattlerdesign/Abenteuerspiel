import { CLASSES, CLASS_ORDER } from './classes.js';
import { ELEMENTS } from './elements.js';

/**
 * Der verwobene Fertigkeitsbaum: EIN Baum für alle Klassen, aufgebaut aus Ringen und Speichen.
 *
 *                       Ritter (oben)
 *          :el_lightning: Blitz                     :el_fire: Feuer
 *   Waldläufer (links)   Elementar-Herz   Zauberin (rechts)
 *          :el_nature: Natur                     :st_frozen: Frost
 *                       Druidin (unten)
 *
 * Aufbau von innen nach außen:
 *   Herz        Elementar-Herz in der Mitte
 *   Ring 1      kleiner Ring um das Herz (16 Knoten)
 *   Speichen    je Klasse und je Element 2 Knoten nach außen
 *   Ring 2      Startring (24 Knoten): die 4 Klassen-Startknoten und dazwischen je ein Element-Tor
 *   Bereiche    je Klasse ein Fächer aus 3 Ästen (Fähigkeiten, Verbesserungen, Meister ganz außen),
 *               je Element ein Keil zwischen zwei Klassen (Elementarschaden, Wirkung, Element-Herz, Element-Meister)
 *   Ring 3 + 4  zwei äußere Ringe verweben Klassen-Äste und Element-Keile miteinander
 *
 * Wege (je Knoten 1 Punkt):
 *   Nachbarklasse   6 Punkte über den Startring bis zu deren Startknoten
 *   Gegenüber      12 Punkte über die Mitte
 *
 * Knotengrößen: small (kleiner Wert), medium (Fähigkeit/Verbesserung/Element-Tor), large (starke Fähigkeit,
 * Startknoten, Element-Herz), master (ganz außen).
 * Werte-Schlüssel wie bei Ausrüstung (items.js → AFFIXES) plus
 *   block, arrowChance, dualSpeed, healthRegen, dodgeRecharge (siehe NODE_STAT_TEXT) und je Element
 *   <el>Add (Zusatzschaden in % auf alle Angriffe), <el>Chance (Chance auf die Element-Wirkung), <el>More (Wirkung stärker).
 * weapon: true = wirkt nur mit vertrauten Waffen DIESES Bereichs.
 */

/** Spielstand-Version des Baums: ändert sie sich, bekommt man alle Punkte zurück (mit Hinweis) */
export const TREE_VERSION = 3;

/** Punkte und Zurücksetzen */
export const TREE_RULES = {
  refundGold: 25,
  resetGoldPerPoint: 10,
  maxSkillSlots: 3,
};

/** Bereiche: Farbe und Richtung (Winkel in Grad, 0 = rechts, 90 = unten) */
export const AREAS = {
  knight:    { name: 'Ritter',     color: '#b4483c', dark: '#5a3a36', angle: -90 },
  sorceress: { name: 'Zauberin',   color: '#4e74b4', dark: '#34405a', angle: 0 },
  druid:     { name: 'Druidin',    color: '#c08a3e', dark: '#5a4630', angle: 90 },
  ranger:    { name: 'Waldläufer', color: '#5f8a44', dark: '#3a4a30', angle: 180 },
  fire:      { name: 'Feuer',      color: '#e0703a', dark: '#5a3426', angle: -45, element: true },
  frost:     { name: 'Frost',      color: '#7cc4e4', dark: '#2e4a5a', angle: 45, element: true },
  nature:    { name: 'Natur',      color: '#8cc85a', dark: '#34502a', angle: 135, element: true },
  lightning: { name: 'Blitz',      color: '#e8d04a', dark: '#5a5226', angle: -135, element: true },
  center:    { name: 'Mitte',      color: '#d6c08a', dark: '#5a5040' },
};
/** Reihenfolge im Kreis (im Uhrzeigersinn ab oben) */
const ORDER = ['knight', 'fire', 'sorceress', 'frost', 'druid', 'nature', 'ranger', 'lightning'];

/** Kleine Knoten der Klassenbereiche (w = nur mit vertrauten Waffen dieses Bereichs) */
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

/** Meister-Knoten der Klassen (ganz außen an den drei Ästen) */
const MASTERS = {
  knight: [
    { name: 'Bollwerk', icon: ':castle:', stats: { block: 10, armor: 20 }, text: 'Mit Schild: viel öfter blocken, mehr Rüstung' },
    { name: 'Heldenherz', icon: ':heart:', stats: { health: 60, healthRegen: 1 }, text: 'Viel mehr Leben' },
    { name: 'Klingentanz', icon: ':swords:', stats: { dualSpeed: 12, damage: 10 }, text: 'Beidhändig noch schneller, mehr Schaden' },
  ],
  sorceress: [
    { name: 'Sternenquelle', icon: ':skillpoint:', stats: { mana: 60, manaRegen: 3 }, text: 'Viel mehr Mana, schnell wieder voll' },
    { name: 'Zauberkraft', icon: ':cls_mage:', stats: { damage: 15 }, text: '+15 % Schaden' },
    { name: 'Funkenglück', icon: ':sparkle:', stats: { crit: 8 }, text: 'Viel öfter kritische Treffer' },
  ],
  druid: [
    { name: 'Waldherz', icon: ':tree:', stats: { health: 50, healthRegen: 2 }, text: 'Viel mehr Leben, heilt sich selbst' },
    { name: 'Naturkraft', icon: ':el_nature:', stats: { damage: 12, mana: 30 }, text: 'Mehr Schaden und Mana' },
    { name: 'Rindenhaut', icon: ':log:', stats: { armor: 25, health: 30 }, text: 'Harte Rinde: Rüstung und Leben' },
  ],
  ranger: [
    { name: 'Falkenblick', icon: ':bird:', stats: { crit: 6, damage: 8 }, text: 'Mehr kritische Treffer und Schaden' },
    { name: 'Pfeilmeister', icon: ':target:', stats: { arrowChance: 15 }, text: 'Köcher-Pfeile wirken viel öfter' },
    { name: 'Windläufer', icon: ':wind:', stats: { moveSpeed: 10, attackSpeed: 10, dodgeRecharge: 25 }, text: 'Schneller laufen, schießen und ausweichen' },
  ],
};

/** Element-Keile: benannte Knoten (Tor am Startring, Mitte, Element-Herz, Meister ganz außen) */
const ELEMENT_NODES = {
  fire: {
    gate: { name: 'Tor der Glut', text: 'Feuer-Zusatzschaden und manchmal Brand' },
    mid: { name: 'Glutfunke', text: 'Öfter Brand' },
    heart: { name: 'Flammenherz', text: 'Viel mehr Feuerschaden, Brand brennt stärker' },
    master: { name: 'Phönixfeder', text: 'Feuer-Meister: Brand bei fast jedem Treffer' },
  },
  frost: {
    gate: { name: 'Tor des Reifs', text: 'Frost-Zusatzschaden und manchmal Verlangsamen' },
    mid: { name: 'Raureif', text: 'Öfter Frost' },
    heart: { name: 'Eisherz', text: 'Viel mehr Frostschaden, Gegner frieren schneller ein' },
    master: { name: 'Ewiger Winter', text: 'Frost-Meister: Frost bei fast jedem Treffer' },
  },
  lightning: {
    gate: { name: 'Tor des Donners', text: 'Blitz-Zusatzschaden und manchmal Überspringen' },
    mid: { name: 'Funkenflug', text: 'Öfter Blitz' },
    heart: { name: 'Donnerherz', text: 'Viel mehr Blitzschaden, springt weiter' },
    master: { name: 'Sturmkrone', text: 'Blitz-Meister: Blitz bei fast jedem Treffer' },
  },
  nature: {
    gate: { name: 'Tor der Wurzeln', text: 'Natur-Zusatzschaden und manchmal Gift' },
    mid: { name: 'Dornenkeim', text: 'Öfter Natur-Wirkung' },
    heart: { name: 'Wurzelherz', text: 'Viel mehr Naturschaden, Ranken halten länger' },
    master: { name: 'Uralter Hain', text: 'Natur-Meister: Natur-Wirkung bei fast jedem Treffer' },
  },
};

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
for (const el of ['fire', 'frost', 'lightning', 'nature']) {
  const n = ELEMENTS[el].name;
  NODE_STAT_TEXT[`${el}Add`] = (v) => `+${v} % ${n}schaden (alle Angriffe)`;
  NODE_STAT_TEXT[`${el}Chance`] = (v) => `+${v} % Chance auf ${n}-Wirkung`;
  NODE_STAT_TEXT[`${el}More`] = (v) => `+${v} % Schaden mit ${n}-Fähigkeiten`;
}
NODE_STAT_TEXT.lightningJumps = (v) => `Blitz springt ${v}× öfter über`;
NODE_STAT_TEXT.natureRoot = (v) => `Ranken halten ${v} % länger`;
NODE_STAT_TEXT.frostFreeze = (v) => `Gegner frieren ${v} Treffer früher ein`;
NODE_STAT_TEXT.fireBurn = (v) => `Brand ${v} % stärker`;
const STAT_ICON = { damage: ':impact:', crit: ':target:', health: ':heart:', armor: ':sk_shield:', mana: ':mana:', manaRegen: ':el_frost:', moveSpeed: ':boots:',
  attackSpeed: ':el_lightning:', block: ':badge:', arrowChance: ':cls_ranger:', dualSpeed: ':swords:', healthRegen: ':heart:', dodgeRecharge: ':wind:' };
const iconOf = (key) => STAT_ICON[key] || ELEMENTS[key.replace(/(Add|Chance|More|Jumps|Root|Freeze|Burn)$/, '')]?.icon || ':xp:';

/** Element-Herzen: je eine besondere Wirkung zusätzlich */
const HEART_EXTRA = { fire: { fireBurn: 30 }, frost: { frostFreeze: 1 }, lightning: { lightningJumps: 1 }, nature: { natureRoot: 40 } };

// Radien (Einheiten der Baum-Ansicht)
const R1 = 2.6, R2 = 6.2, STEP = 1.32;
/** Für die Ansicht: innerer und äußerer Radius der Bereiche */
export const INNER_RADIUS = R2 - 0.6;
export const TREE_RADIUS = R2 + STEP * 8.8;
const BRANCH_OFF = [-21, 0, 21];          // Winkel der drei Klassen-Äste
const SIDE_OFF = 11;                      // Seitenknoten der Element-Keile
const WEAVE = [2, 5];                     // Ast-Stufen, auf denen die äußeren Ringe liegen

let cached = null;

/** Baut den Baum (einmal). @returns {{nodes, links, byId, adj, starts}} */
export function buildTree() {
  if (cached) return cached;
  const nodes = [], links = [];
  const add = (n) => { nodes.push(n); return n; };
  const link = (a, b) => links.push([a.id, b.id]);
  const D = Math.PI / 180;
  const pol = (deg, r) => ({ x: Math.cos(deg * D) * r, y: Math.sin(deg * D) * r });
  const small = (id, area, pos, stats) => {
    const { w, ...st } = stats;
    return add({ id, kind: 'small', area, ...pos, stats: st, weapon: !!w, icon: iconOf(Object.keys(st)[0]) });
  };
  const el = (k, add, chance = 0, more = 0) => ({ ...(add && { [`${k}Add`]: add }), ...(chance && { [`${k}Chance`]: chance }), ...(more && { [`${k}More`]: more }) });

  // --- Elementar-Herz und Ring 1 ---
  const heart = add({ id: 'heart', kind: 'large', area: 'center', x: 0, y: 0, name: 'Elementar-Herz', icon: ':el_frost:',
    stats: { health: 20, mana: 15, fireAdd: 2, frostAdd: 2, lightningAdd: 2, natureAdd: 2 },
    text: 'Etwas von allem: Leben, Mana und ein Hauch aller vier Elemente' });
  const ring1 = [];
  const R1_STATS = [{ health: 12 }, { mana: 10 }, null, { moveSpeed: 3 }];   // null = Element-Knoten
  for (let i = 0; i < 16; i++) {
    const deg = -90 + i * 22.5;
    const elArea = i % 4 === 2 ? ORDER[(i / 2) % 8] : null;          // 2, 6, 10, 14 → Feuer, Frost, Natur, Blitz
    ring1.push(small(`r1_${i}`, 'center', pol(deg, R1), elArea ? el(elArea, 3) : R1_STATS[i % 4]));
  }
  ring1.forEach((n, i) => link(n, ring1[(i + 1) % 16]));
  for (const i of [2, 6, 10, 14]) link(heart, ring1[i]);

  // --- Ring 2 (Startring) mit Startknoten und Element-Toren ---
  const ring2 = new Array(24);
  const starts = {}, gates = {};
  const R2_FILL = [{ health: 10 }, { damage: 4 }, null, { mana: 8 }, { armor: 5 }];
  ORDER.forEach((area, q) => {
    const A = AREAS[area];
    const i = q * 3;
    const pos = pol(A.angle, R2);
    if (!A.element) {
      const C = CLASSES[area], sk0 = C.skills[0];
      ring2[i] = starts[area] = add({ id: `${area}_start`, kind: 'large', area, ...pos, start: true, familiar: area,
        unlock: sk0.id, name: `${C.name}-Pfad`, icon: C.icon, text: `Waffen vertraut (+20 % Schaden) und Fähigkeit „${sk0.name}“` });
    } else {
      const E = ELEMENT_NODES[area];
      ring2[i] = gates[area] = add({ id: `${area}_gate`, kind: 'medium', area, ...pos, name: E.gate.name, icon: ELEMENTS[area].icon,
        stats: el(area, 4, 4), text: E.gate.text });
    }
  });
  for (let i = 0; i < 24; i++) {
    if (ring2[i]) continue;
    const q = Math.floor(i / 3), o = i % 3;      // o = 1 oder 2: Abstand zum vorigen Haupt-Knoten
    const area = ORDER[q], next = ORDER[(q + 1) % 8];
    const cls = AREAS[area].element ? next : area;   // Werte der Klasse, zu der der Knoten näher liegt
    const st = (AREAS[area].element ? [null, { health: 10 }, { damage: 4 }] : [null, { armor: 5 }, { mana: 8 }])[o];
    ring2[i] = small(`r2_${i}`, AREAS[area].element ? next : area, pol(-90 + i * 15, R2), st);
  }
  ring2.forEach((n, i) => link(n, ring2[(i + 1) % 24]));

  // --- Speichen: Startring → Ring 1 (je Klasse und Element 2 Knoten) ---
  const SPOKE = [{ health: 10 }, { mana: 8 }];
  ORDER.forEach((area, q) => {
    const A = AREAS[area];
    let prev = ring2[q * 3];
    for (let k = 1; k <= 2; k++) {
      const r = R2 - (R2 - R1) * k / 3;
      const n = small(`${area}_sp${k}`, A.element ? area : 'center', pol(A.angle, r), A.element ? el(area, 2) : SPOKE[k - 1]);
      link(prev, n); prev = n;
    }
    link(prev, ring1[q * 2]);
  });

  // --- Klassen-Fächer: 3 Äste à 8 Knoten ---
  const weave = { 2: [], 5: [] };   // Knoten auf den äußeren Ringen: [{ deg, n }]
  const recommended = {};
  for (const cls of CLASS_ORDER) {
    const A = AREAS[cls], C = CLASSES[cls];
    const unlocks = C.skills.slice(1);
    // Besonderes je Ast: Fähigkeiten reihum, Verbesserungen im Ast ihrer Fähigkeit
    const per = [[], [], []];
    unlocks.forEach((s, i) => per[i % 3].push({ type: 'u', s, rank: i, big: i >= 4 }));
    C.upgrades.forEach((u, ui) => {
      const si = unlocks.findIndex((s) => s.id === u.skill);
      const b = si >= 0 ? si % 3 : ui % 3;
      per[b].push({ type: 'g', u, ui, rank: (si >= 0 ? si : ui) + 3.5 });
    });
    // Überlauf: höchstens 6 Besondere je Ast
    for (let b = 0; b < 3; b++) while (per[b].length > 6) {
      const to = [0, 1, 2].sort((p, q) => per[p].length - per[q].length)[0];
      per[to].push(per[b].pop());
    }
    const smalls = [...SMALL[cls]], masters = [...MASTERS[cls]];
    recommended[cls] = [];
    per.forEach((list, b) => {
      list.sort((p, q) => p.rank - q.rank);
      // 7 Plätze: Kleine gleichmäßig zwischen die Besonderen streuen, erster Knoten ist eine Fähigkeit
      const nSmall = 7 - list.length;
      const seq = [];
      let si = 0, li = 0;
      for (let k = 0; k < 7; k++) {
        const wantSmall = li >= list.length || (k > 0 && si < nSmall && (k + 1) * nSmall / 7 > si + 0.4);
        if (wantSmall && si < nSmall) { seq.push(null); si++; } else seq.push(list[li++]);
      }
      let last = starts[cls];
      seq.forEach((it, k) => {
        const deg = A.angle + BRANCH_OFF[b] * (1 - 0.15 * k / 7);
        const pos = pol(deg, R2 + STEP * (k + 1));
        const id = `${cls}_${b}_${k}`;
        let n;
        if (!it) n = small(id, cls, pos, smalls.shift() || { health: 10 });
        else if (it.type === 'u') {
          n = add({ id, kind: it.big ? 'large' : 'medium', area: cls, ...pos, unlock: it.s.id, name: it.s.name, icon: it.s.icon, text: it.s.text });
          recommended[cls].push({ id, rank: it.rank });
        } else {
          const s = C.skills.find((x) => x.id === it.u.skill);
          n = add({ id, kind: 'medium', area: cls, ...pos, upgrade: { cls, index: it.ui }, name: it.u.name, icon: s?.icon || ':arr_up:', text: it.u.text });
        }
        link(last, n); last = n;
        if (WEAVE.includes(k)) weave[k].push({ deg, n });
      });
      const m = masters.shift();
      const mn = add({ id: `${cls}_${b}_7`, kind: 'master', area: cls, ...pol(A.angle + BRANCH_OFF[b] * 0.85, R2 + STEP * 8.2),
        stats: m.stats, name: m.name, icon: m.icon, text: m.text });
      link(last, mn);
    });
  }

  // --- Element-Keile: Rückgrat (7) + 4 Seitenknoten ---
  for (const area of ['fire', 'frost', 'nature', 'lightning']) {
    const A = AREAS[area], E = ELEMENT_NODES[area], ic = ELEMENTS[area].icon;
    const plan = [el(area, 3), el(area, 0, 4), 'mid', el(area, 0, 0, 10), el(area, 4), 'heart', 'master'];
    let last = gates[area];
    const spine = [];
    plan.forEach((p, k) => {
      const pos = pol(A.angle, R2 + STEP * (k + 1) + (p === 'master' ? 0.4 : 0));
      const id = `${area}_${k}`;
      let n;
      if (p === 'mid') n = add({ id, kind: 'medium', area, ...pos, name: E.mid.name, icon: ic, stats: el(area, 3, 6), text: E.mid.text });
      else if (p === 'heart') n = add({ id, kind: 'large', area, ...pos, name: E.heart.name, icon: ic, stats: { ...el(area, 10, 8, 25), ...HEART_EXTRA[area] }, text: E.heart.text });
      else if (p === 'master') n = add({ id, kind: 'master', area, ...pos, name: E.master.name, icon: ic, stats: el(area, 6, 25, 15), text: E.master.text });
      else n = small(id, area, pos, p);
      link(last, n); last = n; spine.push(n);
    });
    // Seitenknoten auf den äußeren Ringen, mit Werten der Nachbarklassen
    const q = ORDER.indexOf(area), left = ORDER[(q + 7) % 8], right = ORDER[(q + 1) % 8];
    WEAVE.forEach((k) => {
      for (const [side, cls] of [[-1, left], [1, right]]) {
        const deg = A.angle + side * SIDE_OFF;
        const extra = { knight: { armor: 6 }, sorceress: { mana: 10 }, druid: { health: 12 }, ranger: { attackSpeed: 4 } }[cls];
        const n = small(`${area}_s${k}${side > 0 ? 'r' : 'l'}`, area, pol(deg, R2 + STEP * (k + 1)), { ...el(area, 2), ...extra });
        link(spine[k], n);
        weave[k].push({ deg, n });
      }
      weave[k].push({ deg: A.angle, n: spine[k], spine: true });
    });
  }

  // --- Äußere Ringe 3 und 4: alles auf Stufe 2 bzw. 5 im Kreis verbinden ---
  for (const k of WEAVE) {
    const list = weave[k].map((w) => ({ ...w, a: ((w.deg + 90) % 360 + 360) % 360 })).sort((p, q) => p.a - q.a);
    list.forEach((w, i) => {
      const nx = list[(i + 1) % list.length];
      if (!w.spine && !nx.spine) link(w.n, nx.n);   // das Rückgrat ist schon mit seinen Seitenknoten verbunden
    });
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map(nodes.map((n) => [n.id, []]));
  for (const [a, b] of links) { adj.get(a).push(b); adj.get(b).push(a); }
  for (const cls in recommended) recommended[cls] = recommended[cls].sort((p, q) => p.rank - q.rank).map((x) => x.id);
  cached = { nodes, links, byId, adj, starts, recommended };
  return cached;
}

/** Kürzester Weg (noch zu lernende Knoten) von gelernten Knoten zu `targetId` */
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

/** Empfohlener Weg je Klasse: eigene Fähigkeiten der Reihe nach, dann ins Element-Herz */
export function recommendedPath(classId) {
  const T = buildTree();
  const have = new Set([T.starts[classId].id]);
  const out = [];
  for (const id of [...T.recommended[classId].slice(0, 6), 'heart']) {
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
