import { chestClearings } from './chests.js';
/**
 * Das Level „Funkelwald“: ein langer, gewundener Waldweg nach Norden (am Bildschirm nach oben).
 * Start im Süden (z ≈ 4), Boss-Arena im Norden (z ≈ -200).
 * Je weiter man kommt, desto stärker die Gegner.
 *
 * Zonen: von/bis = z-Bereich (z wird nach Norden kleiner).
 *   level      Gegnerlevel [von, bis] (Gebiet 1: Gegner 1–6, Boss 8 → areas.js stufe)
 *   cap        höchstes Gegnerlevel (Wächter sind sonst 1 Level höher)
 *   mix        Gewichtung der Gegnerarten
 *   (Wie viele Gegner wo warten: siehe spawns.js)
 *   (Truhen: feste Orte in chests.js)
 *   mood       Lichtstimmung aus src/data/lighting.js (Licht, Dunst, Strahlen …) – wird beim Laufen weich überblendet
 *   light      alte Stimmung (nur noch ohne Atmosphäre, z. B. Sehr niedrig benutzt sie trotzdem die mood)
 *   crowns     Farben der Baumkronen
 */
export const FOREST = {
  width: 52,                 // Breite des Waldstreifens
  zMax: 12, zMin: -218,      // südlicher und nördlicher Rand
  zones: [
    { id: 'lichtung', name: 'Sonnenlichtung', icon: ':flower:', from: 12, to: -42, level: [1, 2], cap: 6,
      mix: { grummelpilz: 3, schnecke: 2 },
      mood: 'morgen', light: { fog: 0x6f9aa0, hemi: 1.15, sun: 2.6 }, crowns: [0x3f9a45, 0x4fae4c, 0x6bb83f, 0x3a8f3a] },
    { id: 'pilzhain', name: 'Pilzhain', icon: ':mushroom:', from: -42, to: -94, level: [3, 4], cap: 6,
      mix: { grummelpilz: 3, schnecke: 2, pusteblume: 2 },
      mood: 'nachmittag', light: { fog: 0x6f8aa8, hemi: 1.05, sun: 2.3 }, crowns: [0x3f8f6a, 0x2f8a5e, 0x5aa86a, 0x7a9a4a] },
    { id: 'dornen', name: 'Dornendickicht', icon: ':flower:', from: -94, to: -144, level: [4, 5], cap: 6,
      mix: { schattenwolf: 3, pusteblume: 2, schnecke: 2, grummelpilz: 1 },
      mood: 'abend', light: { fog: 0x7a6f9a, hemi: 0.95, sun: 2.0 }, crowns: [0x4a7a4a, 0x5a6a8a, 0x3f6a5a, 0x6a5a8a] },
    { id: 'spinnenweg', name: 'Spinnenweg', icon: ':web:', from: -144, to: -184, level: [5, 6], cap: 6,
      mix: { spinnchen: 4, schattenwolf: 1, pusteblume: 1, schnecke: 1 },
      mood: 'daemmerung', light: { fog: 0x5a5078, hemi: 0.85, sun: 1.7 }, crowns: [0x3a5a5a, 0x4a4a6a, 0x2f4f4f, 0x5a4a6a] },
  ],
  /** Boss-Arena (Phase 8): runder Platz am nördlichen Ende, davor ein Spinnennetz-Tor */
  arena: { z: -201, radius: 14, gateZ: -185 },
  /** Wie viele Bäume usw. pro 1000 m² */
  decorDensity: { trees: 11, pines: 6, bushes: 7, flowers: 40, grass: 260, rocks: 3.5, fireflies: 14 },
};

/** Der Hauptweg schlängelt sich: x-Position des Wegs bei z */
export function forestPathX(z) {
  return Math.sin(z * 0.045) * 9 + Math.sin(z * 0.11) * 2.5;
}

/** Zone an einer z-Position (oder die letzte) */
export function zoneAt(z) {
  const zs = FOREST.zones;
  for (const zn of zs) if (z <= zn.from && z > zn.to) return zn;
  return z > zs[0].from ? zs[0] : zs[zs.length - 1];
}

/**
 * Wegsteine (Schnellreise): am Anfang jeder Zone. Wer vorbeiläuft, aktiviert ihn;
 * danach kann man vom Dorf-Portal direkt dorthin reisen.
 */
export const WAYPOINTS = FOREST.zones.map((zn, i) => {
  const z = i === 0 ? 1 : zn.from - 5;
  return { id: zn.id, name: zn.name, icon: zn.icon, x: forestPathX(z) + (i === 0 ? 4.2 : 3.6), z };
});

/** Letzter Wegstein direkt vor dem Spinnennetz-Tor (Boss-Arena) */
export const ARENA_WAYPOINT = (() => {
  const z = FOREST.arena.gateZ + 5;
  return { id: 'arena', name: 'Vor Kribbelbeins Reich', icon: ':spider:', x: forestPathX(z) + 4.2, z };
})();

/**
 * Stimmungsorte (Blender-Modelle aus landmarks.glb) alle 33–45 m abseits des Wegs, gut sichtbar,
 * aber nicht auf Gegnerlagern oder Wegsteinen. rot dreht die Vorderseite zum Weg; r = freie Fläche.
 * Geheimnisvoll, nicht gruselig.
 */
export const LANDMARKS = [
  { id: 'lm_huette',     name: 'Verlassene Holzfällerhütte', x: 1,   z: -16,  rot: -0.35, r: 5 },
  { id: 'lm_muehle',     name: 'Alte Wassermühle',           x: 5.5, z: -52,  rot: -0.3,  r: 5.5 },
  { id: 'lm_turm',       name: 'Verfallener Wachturm',       x: 0,   z: -92,  rot: 0.3,   r: 5 },
  { id: 'lm_ruine',      name: 'Kapellenruine',              x: -10, z: -137, rot: 0.3,   r: 6 },
  { id: 'lm_steinkreis', name: 'Alter Steinkreis',           x: 3,   z: -176, rot: 0,     r: 5.5 },
];

/** Freie Lichtungen (für Deko-Freiraum): Wegsteine, Kampfplätze, Arena, Stimmungsorte */
export function forestClearings() {
  const list = WAYPOINTS.map((w) => ({ x: forestPathX(w.z), z: w.z, r: 6 }));
  for (const L of LANDMARKS) list.push({ x: L.x, z: L.z, r: L.r });
  list.push(...chestClearings());   // Truhen-Plätze und versteckte Durchgänge
  for (const zn of FOREST.zones) {
    const z = (zn.from + zn.to) / 2;
    list.push({ x: forestPathX(z), z, r: 7 });
  }
  list.push({ x: ARENA_WAYPOINT.x, z: ARENA_WAYPOINT.z, r: 4 });
  const a = FOREST.arena;
  list.push({ x: forestPathX(a.z), z: a.z, r: a.radius });
  return list;
}
