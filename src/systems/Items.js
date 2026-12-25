import { OWN_CLASS_CHANCE } from '../data/loot.js';
import { weaponMult, armorMult, shopItemLevel, SHOP_LEVELS } from '../data/scaling.js';
import { AREA_LEVELS } from '../data/areas.js';
import {
  RARITIES, RARITY_ORDER, AFFIXES, LEGENDARY_EFFECTS, RARE_PREFIXES, PRICES,
  WEAPON, TIER_TINTS, SLOTS, SLOT_ORDER, STUFEN, WEAPON_KIND, ITEM_TYPES, itemTypesFor, slotUsable,
  REGIONS, REGION_ELEMENT, REGION_SHARE, familyOfModel,
} from '../data/items.js';
import { CLASSES, CLASS_ORDER } from '../data/classes.js';
import { WEAPON_FAMILIES } from '../data/combat.js';
import { shieldBlock, quiverArrows } from './Loadout.js';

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

/** Datenmodell-Felder eines Katalog-Typs an einen Gegenstand hängen */
function applyType(item, t) {
  Object.assign(item, {
    typ: t.typ, klasse: [...t.klasse], stufe: STUFEN[item.rarity], modelId: t.modelId, iconId: t.iconId,
    type: t.art, baseName: t.name,
    icon: t.slot === 'weapon' ? WEAPON_FAMILIES[familyOfModel(t.modelId)]?.icon || WEAPON_KIND[t.klasse[0]]?.icon || ':swords:' : SLOTS[t.slot].icon,
  });
  if (t.arrow) item.arrow = t.arrow; else delete item.arrow;   // Köcher: Pfeiltyp
  // Regionsware: eingebautes Element (Stärke nach Seltenheit, src/data/items.js → REGION_ELEMENT)
  // (nur Waffen; Regionsköcher schießen dafür Elementpfeile, Regionsschilde tragen nur das Aussehen)
  delete item.region; delete item.elem;
  if (t.region) {
    item.region = t.region;
    const k = Math.max(0, RARITY_ORDER.indexOf(item.rarity));
    if (t.slot === 'weapon') item.elem = { el: REGIONS[t.region].element, add: REGION_ELEMENT.add[k], chance: REGION_ELEMENT.chance[k] };
  }
  if (t.boss) item.boss = t.boss; else delete item.boss;
  item.classId = t.klasse[0]; // Klasse, für die das Modell gebaut ist
}

/**
 * @param {object} o  { level, rarity, slot, classId }
 *   Ohne classId wird eine Klasse gewürfelt; der Schild nur für Klassen, die einen tragen.
 */
export function generateItem({ level = 1, rarity = 'common', slot = null, classId = null, region = null, type = null } = {}) {
  classId = classId || pick(CLASS_ORDER);
  slot = slot || pick(SLOT_ORDER.filter((s) => slotUsable(s, classId)));
  if (!slotUsable(slot, classId)) classId = ITEM_TYPES.find((t) => t.slot === slot).klasse[0];
  // Aussehen (Typ + Modell) folgt der Seltenheit (gewöhnlich → legendär), die Werte der Stufe
  const tier = Math.max(0, RARITY_ORDER.indexOf(rarity));
  const R = RARITIES[rarity];
  const item = { id: nextId++, slot, rarity, level, tier, affixes: [], tint: TIER_TINTS[tier] };
  const t = type || pick(itemTypesFor(slot, classId, rarity, region));
  applyType(item, t);
  const baseName = t.name;

  if (slot === 'weapon') {
    const g = weaponMult(level);
    const roll = rand(0.9, 1.1) * R.power * g;
    item.damage = [Math.round(WEAPON.baseDamage[0] * roll), Math.round(WEAPON.baseDamage[1] * roll)];
  } else if (t.armor) {
    item.armor = Math.round(rand(t.armor[0], t.armor[1]) * armorMult(level) * R.power);
  }

  // Bonuswerte würfeln (jeder Typ höchstens einmal)
  const count = randInt(R.affixes[0], R.affixes[1]);
  const pool = AFFIXES.filter((a) => a.slots.includes(slot) && !a.only);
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
  } else if (rarity === 'legendary' && t.special) {
    item.special = t.special;          // Boss-Waffe: fester Effekt und eigener Name
    item.name = baseName;
  } else if (rarity === 'legendary') {
    const fx = pick(LEGENDARY_EFFECTS.filter((e) => e.slots.includes(slot) && !e.boss));
    item.special = fx.id;
    item.name = t.region ? baseName : `${fx.prefix}-${baseName}`;   // Regionswaffen haben schon eigene Namen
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

/**
 * Startausrüstung neben der Waffe (Schlüssel = Platz am Körper):
 * Startkleidung, beim Ritter ein Brett-Rundschild, beim Waldläufer ein Lederköcher.
 */
export function starterGear(classId) {
  const out = {};
  for (const slot of ['body', 'shield', 'quiver']) {
    if (!slotUsable(slot, classId)) continue;
    const s = generateItem({ level: 1, rarity: 'common', slot, classId });
    s.affixes = []; s.name = s.baseName;
    if (slot === 'shield') s.armor = 4; else if (slot === 'body') s.armor = 5;
    out[slot === 'body' ? 'body' : 'offhand'] = s;
  }
  return out;
}

/**
 * Ältere Spielstände: Gegenstände ohne Datenmodell (typ/modelId …) bekommen den passenden Typ.
 * Rüstungen waren damals klassenlos – sie gehören dann zur Klasse der Figur.
 */
export function upgradeItem(item, classId) {
  if (!item || item.modelId) return item;
  const free = ['weapon', 'shield', 'quiver'].includes(item.slot);
  const cls = free ? item.classId || ITEM_TYPES.find((t) => t.slot === item.slot && t.klasse.includes(classId))?.klasse[0]
    || ITEM_TYPES.find((t) => t.slot === item.slot).klasse[0] : classId;
  const types = itemTypesFor(item.slot, cls, item.rarity);
  if (!types.length) return item;
  const oldName = item.name;
  applyType(item, types[0]);
  item.name = oldName; // Namen (mit Vorsilbe/Nachsilbe) behalten
  return item;
}

/**
 * Angebot eines Händlers: Waffen, Schilde, Köcher und Rüstung um das Level der Figur, aber passend zum Gebiet
 * (areaLevels = AREA_LEVELS[höchstes freigeschaltetes Gebiet], kind 'village' | 'tradingPost', siehe scaling.js)
 */
export function shopStock(level, classId, count = 10, areaLevels = AREA_LEVELS.forest, kind = 'village', region = null) {
  const out = [];
  const chances = SHOP_LEVELS[kind].rarity;
  for (let i = 0; i < count; i++) {
    const lvl = shopItemLevel(level, areaLevels, kind);
    let r = Math.random() * 100, rarity = 'common';
    for (const k of ['common', 'magic', 'rare', 'legendary']) { if (r < chances[k]) { rarity = k; break; } r -= chances[k]; }
    const armorSlots = ['helm', 'body', 'gloves', 'boots', 'shield', 'quiver'];
    const slot = i < 3 ? 'weapon' : armorSlots[i % armorSlots.length];
    // Schild/Köcher bekommt jeder; die Waffe ab und zu auch aus einer anderen Familie
    // Händler einer Region: Waffen, Schilde und Köcher oft als Regionsware (REGION_SHARE.shop)
    const reg = region && ['weapon', 'shield', 'quiver'].includes(slot) && Math.random() * 100 < REGION_SHARE.shop ? region : null;
    if (i === 2) { out.push(generateItem({ level: lvl, rarity, slot, classId: pick(CLASS_ORDER), region: reg })); continue; }
    out.push(generateItem({ level: lvl, rarity, slot, classId, region: reg }));
  }
  // Regionshändler: immer mindestens REGION_SHARE.shopMin Regionswaffen (eigene Klasse zuerst)
  for (let i = 0; region && i < Math.min(3, count) && out.filter((it) => it.region && it.slot === 'weapon').length < (REGION_SHARE.shopMin ?? 0); i++) {
    if (out[i].region) continue;
    out[i] = generateItem({ level: out[i].level, rarity: out[i].rarity, slot: 'weapon', classId: i === 2 ? pick(CLASS_ORDER) : classId, region });
  }
  return out;
}

/** Zufällige Beute: meist für die eigene Klasse (85 %), sonst für eine andere */
export function randomLoot(level, rarity, classId, region = null) {
  // meist etwas, das die eigene Klasse gut nutzen kann (OWN_CLASS_CHANCE in loot.js), sonst Zufall
  const cls = Math.random() * 100 < OWN_CLASS_CHANCE ? classId : pick(CLASS_ORDER);
  const slots = ['weapon', 'weapon', 'helm', 'body', 'gloves', 'boots', 'shield', 'quiver'].filter((s) => slotUsable(s, cls));
  const slot = pick(slots);
  // in einer Region: Waffen, Schilde und Köcher manchmal als Regionsware (nur dort, REGION_SHARE.loot)
  const reg = region && ['weapon', 'shield', 'quiver'].includes(slot) && Math.random() * 100 < REGION_SHARE.loot ? region : null;
  return generateItem({ level, rarity, slot, classId: cls, region: reg });
}

/** Legendäre Boss-Waffe (Katalog-Typ aus bossItemsOf) mit festem Spezialeffekt */
export function bossItem(t, level) {
  return generateItem({ level, rarity: 'legendary', slot: t.slot, classId: t.klasse[0], type: t });
}

/** Text-Zeilen eines Gegenstands (für Tooltip) */
/** Pelzware (Bergposten, Frostzinnen): Rüstungsteil bekommt den Wert „Wärme“ und heißt „Pelz-…“ */
export function furify(item, value = null) {
  if (!['helm', 'body', 'gloves', 'boots'].includes(item.slot) || item.affixes.some((a) => a.id === 'warmth')) return item;
  const A = AFFIXES.find((a) => a.id === 'warmth');
  item.affixes.unshift({ id: 'warmth', value: value ?? Math.round(A.min + Math.random() * (A.max - A.min)) });
  if (item.rarity !== 'legendary' && !item.name.startsWith('Pelz')) item.name = `Pelz-${item.name.replace(/^[A-ZÄÖÜ][a-zäöüß]+-(?=[A-ZÄÖÜ])/, '')}`;
  item.value = Math.round(item.value * 1.2);
  return item;
}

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
  if (item.elem) s.elemAdd = item.elem.add;
  if (item.armor) s.armor = item.armor;
  if (item.slot === 'shield') s.block = shieldBlock(item);
  if (item.slot === 'quiver') { const q = quiverArrows(item); s.arrowBonus = q.bonus; if (q.kind) s.arrowChance = q.chance; }
  for (const a of item.affixes) s[a.id] = (s[a.id] || 0) + a.value;
  return s;
}

/** Anzeigenamen der vergleichbaren Werte */
export const STAT_LABELS = {
  weaponDamage: 'Waffenschaden', armor: 'Rüstung', damage: '% Schaden', attackSpeed: '% Angriffstempo',
  health: 'Leben', mana: 'Mana', crit: '% Krit. Treffer', moveSpeed: '% Lauftempo', manaRegen: 'Mana/s',
  block: '% Blocken', arrowBonus: '% Bogenschaden', arrowChance: '% Pfeil-Effekt', elemAdd: '% Elementschaden',
};

/** Grobe Gesamtbewertung (für den Pfeil auf dem Rucksack-Feld) */
export function itemScore(item) {
  if (!item) return 0;
  const s = itemStats(item);
  const w = { weaponDamage: 3, armor: 1, damage: 1.2, attackSpeed: 1.2, health: 0.4, mana: 0.3,
    crit: 1.5, moveSpeed: 1, manaRegen: 2, block: 1, arrowBonus: 1.5, arrowChance: 0.6, elemAdd: 1 };
  let total = 0;
  for (const k in s) total += s[k] * (w[k] || 1);
  if (item.special) total += 15;
  return total;
}
