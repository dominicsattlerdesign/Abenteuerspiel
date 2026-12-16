import { INVENTORY } from '../data/items.js';
import { handsOf, offhandProblem, offhandFits, isFreeItem } from './Loadout.js';
import { requiredLevel } from '../data/scaling.js';

/**
 * Rucksack (Raster), angelegte Ausrüstung und Gold.
 * Jeder Gegenstand belegt genau ein Feld – einfach und kinderfreundlich.
 */
export class Inventory {
  constructor() {
    this.size = INVENTORY.columns * INVENTORY.rows;
    this.bag = new Array(this.size).fill(null);
    this.equipment = { weapon: null, offhand: null, helm: null, body: null, gloves: null, boots: null };
    this.lastProblem = null;   // Grund, warum etwas nicht angelegt werden konnte
    this.gold = 0;
    this.ownerLevel = () => 1; // Level der Figur (setzt Player) – für die Mindeststufe zum Tragen
  }

  get freeSlots() { return this.bag.filter((x) => !x).length; }

  /** In den Rucksack legen. @returns {boolean} false, wenn voll */
  add(item) {
    const i = this.bag.indexOf(null);
    if (i < 0) return false;
    this.bag[i] = item;
    return true;
  }

  /** Kann die Klasse diesen Gegenstand tragen? Waffen, Schilde und Köcher: jede Klasse; Rüstung: nur die eigene */
  canEquip(item, classId) {
    if (isFreeItem(item)) return true;
    return item.klasse ? item.klasse.includes(classId) : item.classId === classId;
  }

  /** Wohin kommt der Gegenstand beim normalen „Ausrüsten“? */
  targetSlot(item) {
    if (item.slot === 'shield' || item.slot === 'quiver') return 'offhand';
    return item.slot;
  }

  /** Darf eine Einhandwaffe zusätzlich in die Nebenhand? */
  canDual(item) {
    return item?.slot === 'weapon' && handsOf(item) === 1 && handsOf(this.equipment.weapon) === 1;
  }

  /** Grund, warum `item` nicht nach `slot` darf (oder null) */
  problem(item, slot = this.targetSlot(item)) {
    const need = requiredLevel(item);
    if (need > this.ownerLevel()) return `Dafür brauchst du Level ${need} – du bist Level ${this.ownerLevel()}.`;
    if (slot === 'offhand') return offhandProblem(this.equipment.weapon, item);
    return null;
  }

  /**
   * Aus dem Rucksack anlegen; das alte Teil kommt an dieselbe Stelle zurück.
   * Zweihandwaffe in die Haupthand: was nicht mehr passt (Schild, zweite Waffe, Köcher ohne Bogen) wandert in den Rucksack.
   * @param {number} index  Feld im Rucksack
   * @param {string} [slot] Ziel ('offhand' für eine zweite Einhandwaffe)
   * @returns {boolean} false + this.lastProblem, wenn es nicht geht
   */
  equipFromBag(index, slot) {
    const item = this.bag[index];
    this.lastProblem = null;
    if (!item) return false;
    slot = slot || this.targetSlot(item);
    const why = this.problem(item, slot);
    if (why) { this.lastProblem = why; return false; }
    const old = this.equipment[slot];
    const off = this.equipment.offhand;
    if (slot === 'weapon' && off && !offhandFits(item, off)) {
      // Die Nebenhand muss frei werden: braucht einen Platz im Rucksack (außer dem frei werdenden Feld, falls die Haupthand leer war)
      const free = this.bag.some((x, i) => !x && i !== index) || !old;
      if (!free) { this.lastProblem = 'Dein Rucksack ist voll – mach erst Platz für den Gegenstand aus der Nebenhand.'; return false; }
      this.equipment.offhand = null;
      this.bag[index] = old;
      this.equipment.weapon = item;
      this.add(off);
      return true;
    }
    this.equipment[slot] = item;
    this.bag[index] = old;
    return true;
  }

  /** Ausrüstung ablegen (in den Rucksack). Die Haupthand bleibt immer belegt. */
  unequip(slot) {
    if (slot === 'weapon' || !this.equipment[slot]) return false;
    if (!this.add(this.equipment[slot])) return false;
    this.equipment[slot] = null;
    return true;
  }

  /** Ältere Spielstände: Schild-Platz → Nebenhand */
  migrate() {
    const eq = this.equipment;
    if ('shield' in eq) {
      if (eq.shield && !eq.offhand) eq.offhand = eq.shield;
      else if (eq.shield) this.add(eq.shield);
      delete eq.shield;
    }
    if (eq.offhand && !offhandFits(eq.weapon, eq.offhand)) { if (this.add(eq.offhand)) eq.offhand = null; }
  }

  removeFromBag(index) {
    const it = this.bag[index];
    this.bag[index] = null;
    return it;
  }
}
