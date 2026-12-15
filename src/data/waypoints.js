import { WAYPOINTS, ARENA_WAYPOINT } from './forest.js';

/**
 * Alle Wegsteine (Schnellreise + Aufwachpunkte nach einer Ohnmacht).
 *   area   'village' | 'forest'
 *   x, z   Mitte des Steinkreises (Modell: assets/models/wegstein.glb, blender/build_waypoint.py)
 * Aktiviert wird ein Wegstein, wenn man daran vorbeiläuft. Der Dorf-Wegstein ist von Anfang an aktiv.
 */
export const WAYPOINT_LIST = [
  { id: 'dorf', area: 'village', name: 'Dorf Sonnental', icon: '🏡', x: -6.5, z: 9.5 },
  ...WAYPOINTS.map((w) => ({ ...w, area: 'forest' })),
  { ...ARENA_WAYPOINT, area: 'forest', boss: true },
];

export const waypointById = (id) => WAYPOINT_LIST.find((w) => w.id === id) || WAYPOINT_LIST[0];

/** Ankunftspunkt: vor dem Steinbogen (Richtung Kamera) */
export const arrivalAt = (w) => ({ x: w.x, z: w.z + 2.4 });

/** Diese Wegsteine sind bei einem neuen Spiel schon aktiv */
export const START_WAYPOINTS = ['dorf'];
