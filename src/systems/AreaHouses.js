import * as THREE from 'three';
import { Models, mergeStatic } from './Models.js';
import { scanMarks } from './VillageBuilder.js';
import { addOutline } from './Materials.js';
import { housesIn, HOUSE_RULES } from '../data/areaHouses.js';

/**
 * Begehbare Häuser in einem Gebiet aufstellen (Daten: src/data/areaHouses.js).
 * Jedes Haus bekommt wie die Dorfhäuser { def, marks } – damit gehen Tür, Überblendung und Innenraum
 * denselben Weg (Game._enterHouse → Interior). def.house verweist auf die Daten (Gegner, Truhe).
 * @returns Liste der Häuser [{ def, marks, holder, house }]
 */
export function placeAreaHouses(world, areaId) {
  const out = [];
  for (const h of housesIn(areaId)) {
    const m = Models.create(h.file);
    if (!m) continue;                                     // Datei fehlt: Gebiet ohne Häuser
    const part = m.object.getObjectByName(h.part);
    if (!part) continue;
    for (const c of [...part.parent.children]) if (c !== part) part.parent.remove(c);
    const holder = new THREE.Group();
    holder.name = h.id;
    holder.add(m.object);
    holder.position.set(h.x, world.heightAt(h.x, h.z) - 0.05, h.z);
    holder.rotation.y = h.turn || 0;
    world.root.add(holder);
    mergeStatic(m.object, undefined, m.mats);             // wenige Draw-Calls (Tür bleibt beweglich)
    holder.updateMatrixWorld(true);
    const marks = scanMarks(world, m.object);
    addOutline(m.object, { width: 0.04 });
    out.push({ def: { name: h.name, model: h.part, interior: h.interior, icon: h.icon }, house: h, areaId, marks, holder });
  }
  return out;
}

/** Freiraum für die Häuser (vor dem Bewuchs, siehe World) */
export function reserveAreaHouses(world, areaId) {
  for (const h of housesIn(areaId)) world.reserve(h.x, h.z, h.r);
}

/** Sind die Bewohner eines Hauses gerade besiegt (wie Lager: quest.clearedCamps, Schlüssel „house:<id>“)? */
export function houseCleared(quest, id) {
  const t = quest?.clearedCamps?.[`house:${id}`];
  return !!t && Date.now() - t < HOUSE_RULES.respawnMinutes * 60000;
}
