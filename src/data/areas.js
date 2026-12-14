import { FOREST, forestPathX } from './forest.js';
import { PALETTE as P } from './palette.js';

/**
 * Gebiete des Spiels: das sichere Dorf und der Funkelwald.
 * Licht, Größe, Deko-Mengen und wichtige Orte lassen sich hier anpassen.
 */
export const AREAS = {
  village: {
    name: 'Dorf Sonnental',
    bounds: { minX: -23, maxX: 23, minZ: -23, maxZ: 23 },
    spawn: { x: 0, z: 6 },          // Startpunkt bei neuem Spiel / nach Ohnmacht
    arrive: { x: 0, z: -13 },       // Ankunft durch das Portal
    portal: { x: 0, z: -17 },       // Portal in den Funkelwald
    // Späte Nachmittagssonne + bläuliches Himmelslicht (ART_STYLE.md)
    light: { sky: P.skyFill, ground: P.grassDark, hemi: 0.95, sun: P.sunlight, sunPower: 2.4, fog: P.skyHorizon, skyTop: P.skyTop, fogNear: 40, fogFar: 95 },
    decor: { trees: 34, pines: 10, bushes: 26, flowers: 320, grass: 900, rocks: 8, fireflies: 0, edgeOnly: true },
  },
  forest: {
    name: 'Funkelwald',
    // Langer Waldstreifen – Maße und Zonen stehen in src/data/forest.js
    bounds: { minX: -FOREST.width / 2, maxX: FOREST.width / 2, minZ: FOREST.zMin, maxZ: FOREST.zMax },
    spawn: { x: forestPathX(4), z: 4 },
    arrive: { x: forestPathX(4), z: 4.5 },
    portal: { x: forestPathX(3) - 4.5, z: 3 },      // Rückweg ins Dorf (gleich neben dem Start)
    light: { sky: 0xb7d3ff, ground: 0x2f4a26, hemi: 1.15, sun: P.sunlight, sunPower: 2.6, fog: 0x5f8a8f, skyTop: 0x3f78b0, fogNear: 26, fogFar: 62 },
    decor: 'density',  // Menge ergibt sich aus FOREST.decorDensity × Fläche
  },
};

/** Wo im Dorf die Bewohner, Häuser und die Lagertruhe stehen */
export const VILLAGE = {
  smith: { x: -10, z: -3, house: { x: -15, z: -8, roof: 0xc0503a, wall: 0xf0dcb8 } },
  witch: { x: 10, z: -3, house: { x: 15, z: -8, roof: 0x7a4ab8, wall: 0xd8c8f0 } },
  elder: { x: -6, z: 9, house: { x: -14, z: 12, roof: 0x3f8f5a, wall: 0xf5e6c8 } },
  stash: { x: 5, z: 5 },
  townPortal: { x: 6, z: -15 },   // hier erscheint dein Portal zurück in den Wald
  extraHouses: [{ x: 14, z: 12, roof: 0xe0902a, wall: 0xfff0d0 }, { x: 4, z: 17, roof: 0x3a7ad0, wall: 0xf0e8e0 }],
  fountain: { x: 0, z: 0 },
};

/** Was beim Ohnmächtigwerden passiert */
// Wie viel Gold beim Ohnmächtigwerden verloren geht, hängt von der Schwierigkeit ab (src/data/settings.js)
