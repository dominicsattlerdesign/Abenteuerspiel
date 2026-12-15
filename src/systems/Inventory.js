import { INVENTORY } from '../data/items.js';

/**
 * Rucksack (Raster), angelegte Ausrüstung und Gold.
 * Jeder Gegenstand belegt genau ein Feld – einfach und kinderfreundlich.
 */
export class Inventory {
  constructor() {
    this.size = INVENTORY.columns * INVENTORY.rows;
    this.bag = new Array(this.size).fill(null);
    this.equipment = { weapon: null, shield: null, helm: null, body: null, gloves: null, boots: null };
    this.gold = 0;
  }

  get freeSlots() { return this.bag.filter((x) => !x).length; }

  /** In den Rucksack legen. @returns {boolean} false, wenn voll */
  add(item) {
    const i = this.bag.indexOf(null);
    if (i < 0) return false;
    this.bag[i] = item;
    return true;
  }

  /** Kann die Klasse diesen Gegenstand tragen? */
  canEquip(item, classId) { return item.klasse ? item.klasse.includes(classId) : item.slot !== 'weapon' || item.classId === classId; }

  /** Aus dem Rucksack anlegen; das alte Teil kommt an dieselbe Stelle zurück */
  equipFromBag(index) {
    const item = this.bag[index];
    if (!item) return false;
    const old = this.equipment[item.slot];
    this.equipment[item.slot] = item;
    this.bag[index] = old;
    return true;
  }

  /** Ausrüstung ablegen (in den Rucksack). Waffe bleibt immer angelegt. */
  unequip(slot) {
    if (slot === 'weapon' || !this.equipment[slot]) return false;
    if (!this.add(this.equipment[slot])) return false;
    this.equipment[slot] = null;
    return true;
  }

  removeFromBag(index) {
    const it = this.bag[index];
    this.bag[index] = null;
    return it;
  }
}
