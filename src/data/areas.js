import { FOREST, forestPathX } from './forest.js';
import { PALETTE as P } from './palette.js';

/**
 * Gebiete des Spiels: das sichere Dorf und der Funkelwald.
 * Licht, Größe, Deko-Mengen und wichtige Orte lassen sich hier anpassen.
 */
export const AREAS = {
  village: {
    name: 'Dorf Sonnental',
    bounds: { minX: -28, maxX: 28, minZ: -26, maxZ: 27 },
    spawn: { x: 0, z: 6 },          // Startpunkt bei neuem Spiel / nach Ohnmacht
    arrive: { x: 0, z: -15 },       // Ankunft durch das Portal
    portal: { x: 0, z: -20 },       // Portal in den Funkelwald
    // Späte Nachmittagssonne + bläuliches Himmelslicht (ART_STYLE.md)
    light: { sky: P.skyFill, ground: P.grassDark, hemi: 0.95, sun: P.sunlight, sunPower: 2.4, fog: P.skyHorizon, skyTop: P.skyTop, fogNear: 40, fogFar: 95 },
    decor: { trees: 40, pines: 12, bushes: 30, flowers: 420, grass: 3200, rocks: 10, fireflies: 0, edgeOnly: true },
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

/**
 * Aufbau des Dorfs Sonnental (Bildschirm oben = Norden = −z, Kamera schaut von Süden).
 * Hohe Häuser stehen im Norden, Westen und Osten, damit sie die Figur nicht verdecken.
 *
 * buildings: x/z = Mitte, door = Richtung der Haustür ('s' Süden/zur Kamera, 'e' Osten, 'w' Westen),
 *            w/d = Breite/Tiefe in Metern (Welt-x/-z), doorU = Tür seitlich versetzt,
 *            model = Blender-Datei (models.js), wall/roof = Palettenfarben für den Platzhalter
 */
export const VILLAGE = {
  plaza: { x: 0, z: 0, r: 8.5 },         // gepflasterter Dorfplatz
  fountain: { x: 0, z: 0 },
  buildings: [
    { id: 'smithy', model: 'house_smithy', kind: 'smithy', name: 'Schmiede', x: -16, z: -2, doorU: 0.9, door: 'e', w: 5, d: 6, wall: 'stone', roof: 'roofRed' },
    { id: 'witch', model: 'house_witch', kind: 'witch', name: 'Hexenhütte', x: 16, z: -3, doorU: -0.6, door: 'w', w: 4.5, d: 5, wall: 'plasterPink', roof: 'roofPurple' },
    { id: 'tavern', model: 'house_tavern', kind: 'tavern', name: 'Taverne „Zum Fröhlichen Pilz“', x: -11, z: -16, door: 's', w: 8, d: 6, wall: 'plaster', roof: 'roofOrange' },
    { id: 'elder', model: 'house_elder', kind: 'elder', name: 'Haus von Oma Linde', x: 11, z: -16.5, doorU: 0.4, door: 's', w: 7, d: 6, wall: 'plaster', roof: 'roofGreen' },
    { id: 'barn', model: 'house_barn', kind: 'barn', name: 'Lagerhaus', x: 18.5, z: 8.5, door: 'w', w: 6, d: 7, wall: 'wood', roof: 'roofRed' },
    { id: 'home1', model: 'house_home_a', kind: 'home', name: 'Wohnhaus', x: -18.5, z: 9, doorU: -0.8, door: 'e', w: 5, d: 5.5, wall: 'plaster', roof: 'roofBlue' },
    { id: 'home2', model: 'house_home_b', kind: 'home', name: 'Wohnhaus', x: 23, z: -13, doorU: -0.8, door: 'w', w: 4.5, d: 5, wall: 'plasterPink', roof: 'roofOrange' },
  ],
  // Bach im Süden (von West nach Ost) mit Holzbrücke; dahinter Felder
  stream: { z: 17, amp: 1.4, freq: 0.17, width: 2.6, bridgeX: 0 },
  fields: { x: -12, z: 22.5, w: 14, d: 5 },
  // Bewohner (bis sie in ihre Häuser umziehen) und Lagertruhe
  smith: { x: -13.9, z: 2.6 },      // arbeitet am Amboss im Unterstand der Schmiede
  witch: { x: 12.0, z: -5.4 },      // rührt im Kessel vor ihrer Hütte
  elder: { x: 7.5, z: -11.5 },
  stash: { x: 13.5, z: 10.5 },
  paul: { x: 4.2, z: 12.4 },        // Dorfkind Paul spielt am Bach
  konrad: { x: 3.6, z: -18.2 },     // Wache Konrad steht am Portal in den Funkelwald
  townPortal: { x: 5, z: -9 },   // hier erscheint dein Portal zurück in den Wald
};

/** Tür eines Hauses (Weltposition) – dorthin führen die Wege */
export function doorOf(b, extra = 0) {
  const off = (b.door === 'e' || b.door === 'w' ? b.w : b.d) / 2 + extra;
  const dir = { s: [0, 1], e: [1, 0], w: [-1, 0] }[b.door];
  const side = { s: [1, 0], e: [0, -1], w: [0, 1] }[b.door]; // lokale +X-Richtung der Hausfront
  const u = b.doorU || 0;
  return { x: b.x + dir[0] * off + side[0] * u, z: b.z + dir[1] * off + side[1] * u };
}

/** Bach-Mittellinie: z an der Stelle x */
export function streamZ(x) {
  const S = VILLAGE.stream;
  return S.z + Math.sin(x * S.freq) * S.amp;
}

/** Was beim Ohnmächtigwerden passiert */
// Wie viel Gold beim Ohnmächtigwerden verloren geht, hängt von der Schwierigkeit ab (src/data/settings.js)
