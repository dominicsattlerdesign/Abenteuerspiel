import { WEAPON_FAMILIES, WEAPON_GROUPS, FAMILIARITY, BLOCK, QUIVER, ARROWS } from '../data/combat.js';
import { familyOf, FREE_SLOTS } from '../data/items.js';

/**
 * Regeln für Haupt- und Nebenhand (reine Funktionen, ohne Three.js):
 * Welche Waffe passt wohin, beidhändig, Blockchance, Köcher-Pfeile, Vertrautheit.
 */

/** Wie viele Hände braucht die Waffe? (1 oder 2; Schild/Köcher: 0 = nur Nebenhand) */
export function handsOf(item) {
  if (!item) return 0;
  return WEAPON_FAMILIES[familyOf(item)]?.hands || 0;
}

/** Was liegt in der Nebenhand? 'shield' | 'quiver' | 'weapon' | null */
export function offhandKind(item) {
  if (!item) return null;
  return item.slot === 'weapon' ? 'weapon' : item.slot;
}

/** Waffen/Schilde/Köcher darf jede Klasse tragen */
export const isFreeItem = (item) => FREE_SLOTS.includes(item?.slot);

/**
 * Darf `item` in die Nebenhand, wenn `main` in der Haupthand liegt?
 * @returns {string|null} Grund (kindgerecht), falls nicht
 */
export function offhandProblem(main, item) {
  const kind = offhandKind(item);
  const mainHands = handsOf(main);
  const mainFam = familyOf(main);
  if (kind === 'quiver') return mainFam === 'bow' ? null : 'Ein Köcher geht nur zusammen mit einem Bogen.';
  if (kind === 'shield') return mainHands === 2 ? 'Mit einer Zweihandwaffe hast du keine Hand für den Schild frei.' : null;
  if (kind === 'weapon') {
    if (handsOf(item) === 2) return 'Bögen und Stäbe brauchen beide Hände – sie gehen nur in die Haupthand.';
    if (mainHands === 2) return 'Mit einer Zweihandwaffe ist keine Hand frei.';
    return null;
  }
  return 'Das passt nicht in die Nebenhand.';
}

/** Darf die Nebenhand neben dieser Haupthand bleiben? */
export const offhandFits = (main, off) => !off || !offhandProblem(main, off);

/** Text für das leere Nebenhand-Feld: was ist gerade erlaubt? */
export function offhandHint(main) {
  const fam = familyOf(main);
  if (fam === 'bow') return 'Köcher';
  if (handsOf(main) === 2) return 'frei – Zweihandwaffe';
  return 'Schild oder Einhandwaffe';
}

/** Ausrüstung → Kampfstil */
export function loadout(eq) {
  const main = eq.weapon, off = eq.offhand;
  const fam = familyOf(main) || 'sword';
  const F = WEAPON_FAMILIES[fam] || WEAPON_FAMILIES.sword;
  const offKind = offhandKind(off);
  const dual = offKind === 'weapon' && F.hands === 1;
  const shield = offKind === 'shield' ? off : null;
  const quiver = offKind === 'quiver' && fam === 'bow' ? off : null;
  return {
    family: fam,
    basicClass: F.basic,
    hold: dual ? 'Dual' : F.hold,
    dual, shield, quiver,
    offFamily: dual ? familyOf(off) : null,
  };
}

/** Grund-Blockchance des Schilds (Prozent), 0 ohne Schild */
export function shieldBlock(shield) {
  return shield ? BLOCK.base[shield.rarity] ?? BLOCK.base.common : 0;
}

/** Blockchance gegen einen Angreifer (0..1) */
export function blockChanceVs(blockPercent, tierId) {
  const pct = Math.min(BLOCK.max, blockPercent);
  return (pct / 100) * (BLOCK.vsTier[tierId] ?? 1);
}

/** Pfeile aus dem Köcher (null ohne Köcher/Bogen) */
export function quiverArrows(quiver) {
  if (!quiver) return null;
  const Q = QUIVER[quiver.rarity] || QUIVER.common;
  const kind = quiver.arrow || null;
  return { kind, chance: kind ? Q.chance : 0, power: Q.power, jumps: Q.jumps, bonus: Q.bonus,
    def: kind ? ARROWS[kind] : null };
}

/** Vertraute Waffenfamilien einer Klasse (später zusätzlich aus dem Fertigkeitsbaum) */
export function classFamiliar(classId) {
  return new Set(FAMILIARITY.byClass[classId] || []);
}

/** Ist dieser Gegenstand (Waffe/Schild/Köcher) vertraut? Rüstungen sind es immer. */
export function isFamiliar(item, familiar) {
  if (!item || !isFreeItem(item)) return true;
  return familiar.has(familyOf(item));
}

/** Erfüllt die Ausrüstung die Waffen-Bedingung einer Fähigkeit? (needs: 'melee' | 'bow' | 'staff') */
export function meetsNeeds(needs, eq) {
  if (!needs) return true;
  const G = WEAPON_GROUPS[needs];
  return !!G && G.families.includes(familyOf(eq.weapon));
}
export const needsText = (needs) => WEAPON_GROUPS[needs]?.text || '';
