import {
  RARITIES, RARITY_ORDER, AFFIXES, LEGENDARY_EFFECTS, RARE_PREFIXES, PRICES,
  WEAPON, ARMOR_GROWTH, TIER_TINTS, SLOTS, SLOT_ORDER, STUFEN, WEAPON_KIND, ITEM_TYPES, itemTypesFor, slotUsable,
} from '../data/items.js';
import { CLASSES, CLASS_ORDER } from '../data/classes.js';

/**
 * Erzeugt zufällige Gegenstände und berechnet ihre Werte.
 * Ein Gegenstand ist ein einfaches Objekt (gut für localStorage in Phase 6).
 */
let nextId = 1;
/** Nach dem Laden: neue Gegenstände bekommen IDs hinter den geladenen */
export function ensureNextId(items) {
  for (const it of items) if (it && it.id >= nextId) nextId = it.id + 1;
}
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Zufällige Seltenheit nach Gewichtung, mindestens `min` */
export function rollRarity(min = 'common', legendaryChance = null) {
  const allowed = RARITY_ORDER.slice(RARITY_ORDER.indexOf(min));
  if (legendaryChance !== null && Math.random() < legendaryChance) return 'legendary';
  const pool = allowed.filter((r) => legendaryChance === null || r !== 'legendary');
  const total = pool.reduce((s, r) => s + RARITIES[r].weight, 0);
  let x = Math.random() * total;
  for (const r of pool) { x -= RARITIES[r].weight; if (x <= 0) return r; }
  return pool[0];
}

/** Datenmodell-Felder eines Katalog-Typs an einen Gegenstand hängen */
function applyType(item, t) {
  Object.assign(item, {
    typ: t.typ, klasse: [...t.klasse], stufe: STUFEN[item.rarity], modelId: t.modelId, iconId: t.iconId,
    type: t.art, baseName: t.name,
    icon: t.slot === 'weapon' ? WEAPON_KIND[t.klasse[0]]?.icon || '⚔️' : SLOTS[t.slot].icon,
  });
  item.classId = t.klasse[0]; // Klasse, für die das Modell gebaut ist
}

/**
 * @param {object} o  { level, rarity, slot, classId }
 *   Ohne classId wird eine Klasse gewürfelt; der Schild nur für Klassen, die einen tragen.
 */
export function generateItem({ level = 1, rarity = 'common', slot = null, classId = null } = {}) {
  classId = classId || pick(CLASS_ORDER);
  slot = slot || pick(SLOT_ORDER.filter((s) => slotUsable(s, classId)));
  if (!slotUsable(slot, classId)) classId = ITEM_TYPES.find((t) => t.slot === slot).klasse[0];
  // Aussehen (Typ + Modell) folgt der Seltenheit (gewöhnlich → legendär), die Werte der Stufe
  const tier = Math.max(0, RARITY_ORDER.indexOf(rarity));
  const R = RARITIES[rarity];
  const item = { id: nextId++, slot, rarity, level, tier, affixes: [], tint: TIER_TINTS[tier] };
  const t = pick(itemTypesFor(slot, classId, rarity));
  applyType(item, t);
  const baseName = t.name;

  if (slot === 'weapon') {
    const g = 1 + WEAPON.growth * (level - 1);
    const roll = rand(0.9, 1.1) * R.power * g;
    item.damage = [Math.round(WEAPON.baseDamage[0] * roll), Math.round(WEAPON.baseDamage[1] * roll)];
  } else {
    item.armor = Math.round(rand(t.armor[0], t.armor[1]) * (1 + ARMOR_GROWTH * (level - 1)) * R.power);
  }

  // Bonuswerte würfeln (jeder Typ höchstens einmal)
  const count = randInt(R.affixes[0], R.affixes[1]);
  const pool = AFFIXES.filter((a) => a.slots.includes(slot));
  for (let i = 0; i < count && pool.length; i++) {
    const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const raw = rand(a.min, a.max) + a.perLevel * (level - 1);
    const value = Math.max(1, Math.round(raw * (rarity === 'legendary' ? 1.3 : rarity === 'rare' ? 1.1 : 1)));
    item.affixes.push({ id: a.id, value });
  }

  // Name je nach Seltenheit
  if (rarity === 'magic' && item.affixes.length) {
    item.name = `${baseName} ${AFFIXES.find((a) => a.id === item.affixes[0].id).suffix}`;
  } else if (rarity === 'rare') {
    item.name = `${pick(RARE_PREFIXES)}-${baseName}`;
  } else if (rarity === 'legendary') {
    const fx = pick(LEGENDARY_EFFECTS.filter((e) => e.slots.includes(slot)));
    item.special = fx.id;
    item.name = `${fx.prefix}-${baseName}`;
  } else item.name = baseName;

  item.value = Math.round((PRICES.base + level * PRICES.perLevel) * R.price);
  return item;
}

/** Startwaffe einer Klasse (gewöhnlich, Stufe 1, feste Werte; beim Ritter immer das Kurzschwert) */
export function starterWeapon(classId) {
  const it = generateItem({ level: 1, rarity: 'common', slot: 'weapon', classId });
  const first = ITEM_TYPES.find((t) => t.slot === 'weapon' && t.klasse.includes(classId) && t.stufe === 'common');
  applyType(it, first);
  it.damage = [...WEAPON.baseDamage];
  it.name = first.name;
  return it;
}

/** Startausrüstung neben der Waffe: Schild für Klassen mit Schild, sonst nichts */
export function starterGear(classId) {
  // Startkleidung der Klasse (gewöhnlich) und beim Ritter ein Brett-Rundschild
  const out = {};
  for (const slot of ['body', 'shield']) {
    if (!slotUsable(slot, classId)) continue;
    const s = generateItem({ level: 1, rarity: 'common', slot, classId });
    s.affixes = []; s.armor = slot === 'shield' ? 4 : 5; s.name = s.baseName;
    out[slot] = s;
  }
  return out;
}

/**
 * Ältere Spielstände: Gegenstände ohne Datenmodell (typ/modelId …) bekommen den passenden Typ.
 * Rüstungen waren damals klassenlos – sie gehören dann zur Klasse der Figur.
 */
export function upgradeItem(item, classId) {
  if (!item || item.modelId) return item;
  const cls = item.slot === 'weapon' ? item.classId || classId : classId;
  const types = itemTypesFor(item.slot, cls, item.rarity);
  if (!types.length) return item;
  const oldName = item.name;
  applyType(item, types[0]);
  item.name = oldName; // Namen (mit Vorsilbe/Nachsilbe) behalten
  return item;
}

/** Angebot des Schmieds: Ausrüstung um das Level der Figur, selten auch Seltenes */
export function shopStock(level, classId, count = 10) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const lvl = Math.max(1, level + Math.floor(Math.random() * 3) - 1);
    const r = Math.random();
    const rarity = r < 0.45 ? 'common' : r < 0.85 ? 'magic' : r < 0.98 ? 'rare' : 'legendary';
    const armorSlots = ['helm', 'body', 'gloves', 'boots', 'shield'].filter((s) => slotUsable(s, classId));
    const slot = i < 3 ? 'weapon' : armorSlots[i % armorSlots.length];
    out.push(generateItem({ level: lvl, rarity, slot, classId }));
  }
  return out;
}

/** Zufällige Beute: meist für die eigene Klasse (85 %), sonst für eine andere */
export function randomLoot(level, rarity, classId) {
  const cls = Math.random() < 0.85 ? classId : pick(CLASS_ORDER);
  const slots = ['weapon', 'weapon', 'helm', 'body', 'gloves', 'boots', 'shield'].filter((s) => slotUsable(s, cls));
  return generateItem({ level, rarity, slot: pick(slots), classId: cls });
}

/** Text-Zeilen eines Gegenstands (für Tooltip) */
export function affixText(a) { return AFFIXES.find((x) => x.id === a.id).text(a.value); }
export function specialText(item) { return LEGENDARY_EFFECTS.find((e) => e.id === item.special)?.text; }

/**
 * Zusammenfassung der Werte eines Gegenstands als Zahlen – Grundlage für
 * den Vergleich (grüner/roter Pfeil).
 */
export function itemStats(item) {
  const s = {};
  if (!item) return s;
  if (item.damage) s.weaponDamage = (item.damage[0] + item.damage[1]) / 2;
  if (item.armor) s.armor = item.armor;
  for (const a of item.affixes) s[a.id] = (s[a.id] || 0) + a.value;
  return s;
}

/** Anzeigenamen der vergleichbaren Werte */
export const STAT_LABELS = {
  weaponDamage: 'Waffenschaden', armor: 'Rüstung', damage: '% Schaden', attackSpeed: '% Angriffstempo',
  health: 'Leben', mana: 'Mana', crit: '% Krit. Treffer', moveSpeed: '% Lauftempo', manaRegen: 'Mana/s',
};

/** Grobe Gesamtbewertung (für den Pfeil auf dem Rucksack-Feld) */
export function itemScore(item) {
  if (!item) return 0;
  const s = itemStats(item);
  const w = { weaponDamage: 3, armor: 1, damage: 1.2, attackSpeed: 1.2, health: 0.4, mana: 0.3,
    crit: 1.5, moveSpeed: 1, manaRegen: 2 };
  let total = 0;
  for (const k in s) total += s[k] * (w[k] || 1);
  if (item.special) total += 15;
  return total;
}
