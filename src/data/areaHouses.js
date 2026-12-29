import { forestPathX, zoneAt as forestZoneAt } from './forest.js';
import { glutsandPathX, glutsandZoneAt } from './glutsand.js';
import { frostPathX, frostZoneAt } from './frostzinnen.js';

/**
 * Begehbare Gebäude in den Gebieten (blender/build_gebietshaeuser.py).
 * Verlassene Häuser abseits des Weges; drinnen haben sich Gegner der Gegend eingenistet, hinten steht eine Truhe.
 *
 *   area      Gebiet (forest, glutsand, frostzinnen)
 *   file      Modell-Datei der Außenansicht (src/data/models.js), part = Teil darin
 *   interior  Innenraum interior_<interior>.glb (Plätze spot_foe… für Gegner, spot_chest für die Truhe)
 *   z, side, off   Lage: off Meter links (−1) oder rechts (+1) vom Weg auf Höhe z
 *   turn      Drehung zum Weg hin (rad; 0 = Tür schaut zur Kamera)
 *   r         Freiraum ringsum (kein Bewuchs, keine Lager, keine Kisten)
 *   foes      so viele Gegner drinnen (je ein Platz im Raum); elite = der erste ist ein Elite-Gegner
 *   mix       eigene Gegnermischung (sonst die der Zone)
 *   chest     Truhenart (wood/silver/gold); Level = Gegnerlevel der Gegend (+1 bei Gold)
 */
export const HOUSE_RULES = {
  respawnMinutes: 20,   // besiegte Bewohner kommen nach so vielen Minuten wieder (wie Lager draußen)
  strong: 0.25,         // Anteil starker Gegner drinnen
  enterRange: 1.7,      // so nah muss man an der Tür stehen
};

const at = (pathX, z, side, off) => ({ x: pathX(z) + side * off, z });

export const AREA_HOUSES = [
  { id: 'h_jaeger', area: 'forest', file: 'gebietshaeuser_wald', part: 'gh_jaegerhuette', interior: 'gh_jaegerhuette',
    name: 'Verlassene Jägerhütte', icon: ':home:', ...at(forestPathX, -66, 1, 12), turn: -0.45, r: 6,
    foes: 4, elite: false, chest: 'silver' },
  { id: 'h_keller', area: 'forest', file: 'gebietshaeuser_wald', part: 'gh_steinkeller', interior: 'gh_steinkeller',
    name: 'Alter Vorratsspeicher', icon: ':home:', ...at(forestPathX, -116, -1, 12), turn: 0.45, r: 6.5,
    foes: 5, elite: true, chest: 'gold', mix: { spinnchen: 3, schattenwolf: 1 } },   // Spinnweben überall: Spinnchen wohnen hier
  { id: 'h_lehm', area: 'glutsand', file: 'gebietshaeuser_wueste', part: 'gh_lehmhaus', interior: 'gh_lehmhaus',
    name: 'Verlassenes Lehmhaus', icon: ':home:', ...at(glutsandPathX, -64, 1, 14), turn: -0.4, r: 6,
    foes: 4, elite: false, chest: 'silver' },
  { id: 'h_karawane', area: 'glutsand', file: 'gebietshaeuser_wueste', part: 'gh_karawanserei', interior: 'gh_karawanserei',
    name: 'Verfallene Karawanserei', icon: ':home:', ...at(glutsandPathX, -126, -1, 16), turn: 0.35, r: 7.5,
    foes: 5, elite: true, chest: 'gold' },
  { id: 'h_berg', area: 'frostzinnen', file: 'gebietshaeuser_frost', part: 'gh_berghuette', interior: 'gh_berghuette',
    name: 'Verschneite Berghütte', icon: ':home:', ...at(frostPathX, -114, 1, 14), turn: -0.4, r: 6,
    foes: 4, elite: false, chest: 'silver' },
  { id: 'h_eis', area: 'frostzinnen', file: 'gebietshaeuser_frost', part: 'gh_eishaus', interior: 'gh_eishaus',
    name: 'Vereistes Steinhaus', icon: ':home:', ...at(frostPathX, -322, 1, 14), turn: -0.4, r: 6.5,
    foes: 5, elite: true, chest: 'gold' },
];

/** Gegnermischung und Level dort, wo das Haus steht */
export function houseZone(h) {
  if (h.area === 'forest') {
    const zn = forestZoneAt(h.z);
    return { mix: h.mix || zn.mix, level: zn.level, cap: zn.cap };
  }
  const zn = h.area === 'glutsand' ? glutsandZoneAt(h.z) : frostZoneAt(h.z);
  return { mix: h.mix || zn.mix, level: zn.level, cap: zn.cap };
}

export const housesIn = (areaId) => AREA_HOUSES.filter((h) => h.area === areaId);
export const houseById = (id) => AREA_HOUSES.find((h) => h.id === id);
