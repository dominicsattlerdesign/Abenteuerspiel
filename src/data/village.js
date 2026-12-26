import { PALETTE as P } from './palette.js';
import { COUNTRY_AREAS } from './villageCountry.js';

/**
 * Erweiterung des Dorfs Sonnental: Viertel, Bauplätze und Baustufen.
 * (Plan: docs/bilder/dorfplan_erweiterung.png – Norden = −z oben, Kamera schaut von Süden.)
 *
 * Gerettete Bewohner ziehen auf „ihren“ Bauplatz. Jeder Bauplatz durchläuft drei Baustufen:
 *   'leer'     umzäunt, Schild „Bauplatz“
 *   'geruest'  Baugerüst mit halbem Haus, der Bewohner steht davor (erste Rückkehr ins Dorf nach der Rettung)
 *   'fertig'   fertiges Haus mit kleiner Einweihung, Bewohner bietet seine Dienste an (nächste Rückkehr)
 * Ein neues Gebäude anlegen: siehe NEUES_GEBIET.md, Abschnitt „Bewohner und Gebäude“.
 */
export const BUILD_STAGES = ['leer', 'geruest', 'fertig'];

/** Dorfgrenze mit allen Vierteln (das alte Dorf war x −28…28, z −26…27) */
export const VILLAGE_BOUNDS = { minX: -64, maxX: 66, minZ: -58, maxZ: 46 };
/** Altes Dorf: dort steht nur Deko am Rand (wie bisher) */
export const VILLAGE_CORE = { minX: -28, maxX: 28, minZ: -26, maxZ: 27 };

/**
 * Viertel: Fläche (Rechteck), Bodenart und Name auf der Karte.
 * ground: 'wald' (moosig, Farn) | 'wueste' (Sandboden, Lehmmauer, Kakteen) | 'berg' (immer etwas Schnee) | 'frei' (Wiese)
 * gebiet: zu welchem Gebiet das Viertel gehört (null = für spätere Gebiete)
 */
export const QUARTERS = [
  { id: 'waldviertel', name: 'Waldviertel', ground: 'wald', gebiet: 'forest', rect: [-62, -24, -30, 14] },
  { id: 'wuestenviertel', name: 'Wüstenviertel', ground: 'wueste', gebiet: 'glutsand', rect: [30, -22, 66, 15] },
  // Bergviertel (Frostzinnen, Plan: docs/bilder/bergviertel_plan.png): eigene kleine Wetterzone mit Schnee
  { id: 'bergviertel', name: 'Bergviertel', ground: 'berg', gebiet: 'frostzinnen', rect: [-18, -56, 36, -30] },
  { id: 'suedviertel', name: 'Freie Bauplätze (Süden)', ground: 'frei', gebiet: null, rect: [14, 30, 48, 45] },
  { id: 'westviertel', name: 'Freie Bauplätze (Westen)', ground: 'frei', gebiet: null, rect: [-62, 20, -30, 45] },
];

/**
 * Bauplätze. x/z = Mitte, w/d = Größe des Zauns (Welt-x/-z).
 * npc      = wer hier einzieht (src/data/npcs.js → RESCUE_NPCS), null = frei für später
 * house    = Gebäude, wenn fertig: wie VILLAGE.buildings (model = Blender-Datei, door = Türseite,
 *            hw/hd = Grundfläche des Hauses für Kollision/Platzhalter, doorU = Tür seitlich versetzt)
 * stand    = wo der Bewohner vor dem Haus steht (Dienste), relativ zur Platzmitte
 * scaffold = Blender-Teil des Baugerüsts (settlement.glb)
 */
export const PLOTS = [
  { id: 'bp_jorin', quarter: 'waldviertel', x: -40, z: -17, w: 13, d: 10, npc: 'jorin', route: [[-40,-8.5],[-24,-9],[-14,-9],[-8.5,-6.6]],
    house: { id: 'forester', model: 'house_forester', kind: 'forester', name: 'Försterhaus', door: 's', w: 7, d: 5.5, doorU: 0.8, wall: 'wood', roof: 'roofGreen' },
    stand: { dx: -3.2, dz: 4.2 } },
  { id: 'bp_wilma', quarter: 'waldviertel', x: -53, z: 3, w: 13, d: 11, npc: 'wilma', route: [[-44.5,3],[-44.5,-8.5],[-24,-9],[-14,-9],[-8.8,-5.2]],
    house: { id: 'herbal', model: 'house_herbal', kind: 'herbal', name: 'Kräutergarten-Hütte', door: 'e', w: 5.5, d: 6, doorU: -0.6, wall: 'plaster', roof: 'roofBlue' },
    stand: { dx: 4.6, dz: 2.6 } },
  { id: 'bp_wald_frei', quarter: 'waldviertel', x: -36, z: 6, w: 9, d: 8, npc: null },
  { id: 'bp_tarek', quarter: 'wuestenviertel', x: 40, z: -9, w: 12, d: 9, npc: 'tarek', route: [[40,2],[24,2.2],[14,1.8],[9.2,0.8]],
    house: { id: 'bazaar', model: 'house_bazaar', kind: 'bazaar', name: 'Basarstand', door: 's', w: 7, d: 5, doorU: -1.6, wall: 'plaster', roof: 'roofOrange' },
    stand: { dx: 1.6, dz: 3.6 } },
  { id: 'bp_selma', quarter: 'wuestenviertel', x: 56, z: -9, w: 11, d: 10, npc: 'selma', route: [[56,2],[24,2.2],[14,1.8],[8.9,-1.2]],
    house: { id: 'observatory', model: 'house_observatory', kind: 'observatory', name: 'Sternwarte', door: 's', w: 6, d: 6, wall: 'plaster', roof: 'roofBlue' },
    stand: { dx: 3.1, dz: 4.2 } },
  { id: 'bp_ayla', quarter: 'wuestenviertel', x: 50, z: 10, w: 13, d: 8.5, npc: 'ayla', route: [[41,9.8],[41,2],[24,2.2],[14,1.8],[9.0,2.0]],
    house: { id: 'desertforge', model: 'house_desertforge', kind: 'desertforge', name: 'Wüstenschmiede', door: 'w', w: 6.5, d: 5.5, doorU: 0.8, wall: 'plaster', roof: 'roofRed' },
    stand: { dx: -5.0, dz: -2.6 } },
  { id: 'bp_frieda', quarter: 'bergviertel', x: -6, z: -41, w: 12, d: 10, npc: 'bergfuehrerin', route: [[-6,-35.4],[2,-33.5],[-5,-26],[-3.5,-12],[-3.2,-9.5]],
    house: { id: 'berghuette', model: 'house_berghuette', kind: 'berghuette', name: 'Berghütte', door: 's', w: 7.2, d: 5.6, doorU: 0.9, wall: 'wood', roof: 'roofRed' },
    stand: { dx: 3.4, dz: 4.0 } },
  { id: 'bp_linus', quarter: 'bergviertel', x: 10, z: -48.5, w: 12, d: 10, npc: 'linus', route: [[8.6,-42.6],[8,-37],[2,-33.5],[-5,-26],[-3.5,-12],[-2.6,-9.8]],
    house: { id: 'kristall', model: 'house_kristall', kind: 'kristall', name: 'Kristallwerkstatt', door: 's', w: 7, d: 5.4, doorU: -1.35, wall: 'wood', roof: 'roofPurple' },
    stand: { dx: -3.4, dz: 4.0 } },
  { id: 'bp_olaf', quarter: 'bergviertel', x: 22, z: -40, w: 12, d: 9, npc: 'olaf', route: [[20.8,-35.2],[8,-37],[2,-33.5],[-5,-26],[-3.5,-12],[-4,-9.6]],
    house: { id: 'fischer', model: 'house_fischer', kind: 'fischer', name: 'Fischerhütte', door: 's', w: 6, d: 4.8, doorU: -1.2, wall: 'wood', roof: 'roofBlue' },
    stand: { dx: 0.2, dz: 4.1 } },
  { id: 'bp_sued_1', quarter: 'suedviertel', x: 24, z: 38, w: 12, d: 9, npc: null },
  { id: 'bp_sued_2', quarter: 'suedviertel', x: 38, z: 38, w: 10, d: 9, npc: null },
  { id: 'bp_west_1', quarter: 'westviertel', x: -50, z: 32, w: 12, d: 10, npc: null },
  { id: 'bp_west_2', quarter: 'westviertel', x: -36, z: 38, w: 10, d: 8, npc: null },
];

/** Neue Wege (Linienzüge, Breite w) – an die alten Dorfwege angeschlossen */
export const VILLAGE_PATHS = [
  // Waldviertel: vom Platz zwischen Taverne und Schmiede nach Westen
  { pts: [[-8, -6.5], [-14, -9], [-24, -9], [-36, -8.5], [-50, -8.5]], w: 1.4, paved: true },
  { pts: [[-40, -12], [-40, -8.5]], w: 1.0 },                       // zum Försterhaus
  { pts: [[-44.5, -8.5], [-44.5, 3]], w: 1.0 },                     // zur Kräuterhütte
  { pts: [[-36, -8.5], [-36, 1.5]], w: 0.9 },                       // zum freien Bauplatz
  // Wüstenviertel: zwischen Hexenhütte und Lagerhaus nach Osten
  { pts: [[8.2, 2], [14, 1.8], [24, 2.2], [36, 2], [60, 2]], w: 1.4, paved: true },
  { pts: [[40, -4.5], [40, 2]], w: 1.0 },                           // zum Basar
  { pts: [[56, -4], [56, 2]], w: 1.0 },                             // zur Sternwarte
  { pts: [[41, 2], [41, 9.8], [43.3, 9.8]], w: 1.0 },                // zur Wüstenschmiede (Tür im Westen)
  // Nach Norden an der Taverne vorbei, nach Süden über die Brücke zu den freien Plätzen
  { pts: [[-3.5, -12], [-5, -26], [2, -33.5], [8, -37]], w: 1.2 },
  // Bergviertel: vom Platz mit der Feuerschale zu den drei Häusern und zum Teich
  { pts: [[8, -37], [-1, -35.4], [-5.1, -35.4]], w: 1.1 },
  { pts: [[8, -37], [8.6, -42.6]], w: 1.0 },
  { pts: [[8, -37], [16, -35.2], [20.8, -35.2]], w: 1.1 },
  { pts: [[16, -35.2], [26, -36], [29.6, -44.6]], w: 0.9 },
  { pts: [[1, 26], [14, 28], [24, 33.5]], w: 1.1 },
  { pts: [[0, 26], [-20, 28.5], [-40, 31], [-46, 31]], w: 1.1 },
];

/** Deko im Bergviertel (Teile aus bergviertel.glb): Platz, Brennholz, Teich mit Steg, Schild, Mauerstücke */
export const BERG_DECOR = {
  plaza: { x: 8, z: -37 },
  pond: { x: 31, z: -50, r: 4 },
  parts: [
    { part: 'bv_feuerschale', x: 8, z: -37.2, rot: 0.3 },
    { part: 'bv_brennholz', x: 1.6, z: -39.6, rot: 0.25 },
    { part: 'bv_brennholz', x: 15.0, z: -32.4, rot: -0.2 + Math.PI },
    { part: 'bv_teich', x: 31, z: -50, rot: 0 },
    { part: 'bv_steg', x: 29.6, z: -46.6, rot: 0.4 },
    { part: 'bv_wegweiser', x: 1.4, z: -32.6, rot: -0.35 },
  ],
  walls: [[-17, -54], [-13.6, -55.2], [-17, -48], [34.6, -40], [35, -34]],
};

/** Wie „bergig“ (verschneit) der Boden an der Stelle ist (0…1, weicher Rand) */
export function snowAmount(x, z) {
  const r = QUARTERS.find((q) => q.id === 'bergviertel').rect;
  const d = Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z);
  return Math.max(0, Math.min(1, (d + 3) / 7));
}

/** Lichtstimmung im Dorf (src/data/lighting.js): eigene Stimmung je Viertel, sonst goldene Stunde */
const QUARTER_MOOD = { wald: 'dorfwald', wueste: 'dorfwueste', berg: 'dorfberg' };
export function villageMoodAt(x, z) { return QUARTER_MOOD[quarterAt(x, z, 4)?.ground] || 'dorf'; }

/**
 * Wege im Dorf (src/systems/VillagePaths.js): Hauptwege gepflastert (VILLAGE_PATHS paved / Nord-, Südweg),
 * Nebenwege aus Erde mit Wagenspuren und Pfützen.
 *   stone: Größe eines Pflastersteins entlang/quer (m), Höhe; rows: Abstand der Reihen
 *   colors: Steinfarben, joint: Erde in den Fugen, moss: Moos am Wegrand
 *   rutOffset: Spuren bei ±Anteil der halben Wegbreite, rutMinWidth: erst ab dieser halben Breite
 *   puddles: Anzahl Pfützen auf Erdwegen; minLevel: ab dieser Grafikstufe Steine (sonst nur Farbe)
 */
export const PATH_LOOK = {
  stone: [0.3, 0.26, 0.07], rows: 0.3,
  colors: [0xb4a68d, 0xa89a83, 0xbfb299, 0x9d907c, 0xaea089, 0xb9a688],
  joint: 0x5a4f40, moss: 0x6a7a44,
  rutOffset: 0.42, rutMinWidth: 1.0,
  puddles: 14, minLevel: 'low',
};

/** Dorfplatz (blender/build_dorfplatz.py): Aussehen der Pfützen */
export const PLAZA_LOOK = { puddle: 0x4f5e62, puddleSky: 0x8ea4ad, puddleCloud: 0xf2e8d6, puddleGlow: 0.22, puddleOpacity: 0.78, puddleRipple: 0.55 };

/** Auftragstafel am Dorfplatz (rot = Drehung, Vorderseite zur Kamera) */
export const JOB_BOARD = { x: -6.4, z: 7.4, rot: 0.55 };

/** Farben der Viertel (Karte, Bodenfarbe) */
export const QUARTER_COLORS = { wald: P.grassDark, wueste: 0xd9b27a, frei: P.grass };

export const plotById = (id) => PLOTS.find((p) => p.id === id) || null;
export const plotOfNpc = (npcId) => PLOTS.find((p) => p.npc === npcId) || null;
export const quarterById = (id) => QUARTERS.find((q) => q.id === id) || null;

const inRect = (x, z, r, pad = 0) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;

/** Liegt der Punkt auf einem Bauplatz? */
export function inPlot(x, z, pad = 0) {
  return PLOTS.some((p) => Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.d / 2 + pad);
}

/** Viertel an der Stelle (oder null) */
export function quarterAt(x, z, pad = 0) { return QUARTERS.find((q) => inRect(x, z, q.rect, pad)) || null; }

/**
 * Wie „wüstig“ der Boden an der Stelle ist (0…1, weicher Rand) – fürs Einfärben
 */
export function desertAmount(x, z) {
  const r = quarterById('wuestenviertel').rect;
  const d = Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z);   // > 0 innen
  return Math.max(0, Math.min(1, (d + 2) / 6));
}

/** Darf hier Deko (Bäume, Büsche) stehen? Im alten Dorf nur am Rand, nie auf Bauplätzen */
export function villageDecorAllowed(x, z, kind = 'tree') {
  const c = VILLAGE_CORE;
  const core = Math.min(x - c.minX, c.maxX - x, z - c.minZ, c.maxZ - z);
  if (core > 6) return false;
  if (inPlot(x, z, 2.5)) return false;
  if (Math.hypot(x - JOB_BOARD.x, z - JOB_BOARD.z) < 2.5) return false;
  if (desertAmount(x, z) > 0.2) return false;   // keine Laubbäume im Wüstenviertel
  if (kind !== 'pine' && snowAmount(x, z) > 0.15) return false;    // im Bergviertel nur Tannen
  if (Math.hypot(x - BERG_DECOR.pond.x, z - BERG_DECOR.pond.z) < BERG_DECOR.pond.r + 2) return false;
  // Weide, Koppel, Mühle, Obstwiese, Gärten (src/data/villageCountry.js): keine Zufallsbäume
  for (const R of Object.values(COUNTRY_AREAS)) if (x > R[0] - 2.5 && x < R[2] + 2.5 && z > R[1] - 2.5 && z < R[3] + 2.5) return false;
  return true;
}

/** Tür eines Hauses auf einem Bauplatz (gleiche Form wie VILLAGE.buildings → doorOf) */
export function plotBuildingDef(plot) {
  const h = plot.house;
  return { ...h, id: h.id, x: plot.x, z: plot.z - (h.door === 's' ? 0.6 : 0), plot: plot.id };
}
