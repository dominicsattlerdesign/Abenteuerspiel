import { WAYPOINTS, ARENA_WAYPOINT } from './forest.js';
import { GLUTSAND_WAYPOINTS } from './glutsand.js';
import { FROST_WAYPOINTS } from './frostzinnen.js';

/**
 * Alle Wegsteine (Schnellreise + Aufwachpunkte nach einer Ohnmacht).
 *   area   'village' | 'forest' | weitere Gebiete (aus ihrem Szenen-Modul, siehe registerWaypoints)
 *   x, z   Mitte des Steinkreises (Modell: assets/models/wegstein.glb, blender/build_waypoint.py)
 * Aktiviert wird ein Wegstein, wenn man daran vorbeiläuft. Der Dorf-Wegstein ist von Anfang an aktiv.
 *   hidden  kein Steinbogen und kein Kartensymbol – nur Reiseziel und Aufwachpunkt (Dorf: dort reist man über die
 *           Reisestation, ein Wegstein wäre überflüssig)
 */
export const WAYPOINT_LIST = [
  { id: 'dorf', area: 'village', name: 'Dorf Sonnental', icon: ':home:', x: -6.5, z: 9.5, hidden: true },
  ...WAYPOINTS.map((w) => ({ ...w, area: 'forest' })),
  { ...ARENA_WAYPOINT, area: 'forest', boss: true },
];

/**
 * Wegsteine eines nachgeladenen Gebiets anmelden (passiert beim Laden seines Szenen-Moduls).
 * Jeder Eintrag: { id, name, icon, x, z } – area wird ergänzt.
 */
export function registerWaypoints(areaId, list) {
  for (const w of list) if (!WAYPOINT_LIST.some((q) => q.id === w.id)) WAYPOINT_LIST.push({ ...w, area: areaId });
}

// Wegsteine der fertigen Gebiete gleich anmelden: so zählt die Weltkarte sie auch, bevor das Gebiet geladen war
registerWaypoints('glutsand', GLUTSAND_WAYPOINTS);
registerWaypoints('frostzinnen', FROST_WAYPOINTS);

/** Erster Wegstein eines Gebiets = Ankunft beim Reisen über die Weltkarte */
export const firstWaypointOf = (areaId) => WAYPOINT_LIST.find((w) => w.area === areaId && !w.boss);

export const waypointById = (id) => WAYPOINT_LIST.find((w) => w.id === id) || WAYPOINT_LIST[0];

/** Ankunftspunkt: vor dem Steinbogen (Richtung Kamera) */
export const arrivalAt = (w) => ({ x: w.x, z: w.z + 2.4 });

/** Diese Wegsteine sind bei einem neuen Spiel schon aktiv */
export const START_WAYPOINTS = ['dorf'];
