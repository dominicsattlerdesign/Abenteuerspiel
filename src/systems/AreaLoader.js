import { AREAS, gebietById } from '../data/areas.js';
import { registerWaypoints } from '../data/waypoints.js';
import { housesIn } from '../data/areaHouses.js';
import { Models } from './Models.js';

/**
 * Lädt die Szenen-Module der Gebiete erst, wenn man sie betritt (oder vorab im Hintergrund).
 *
 * Ein Szenen-Modul (src/areas/<ordner>/index.js) exportiert als default eine Funktion
 * `(gebiet) => ({ scene, waypoints, build(game, world) })`:
 *   scene      Licht, Größe, Start- und Portalpunkt … (wie AREAS.forest in areas.js)
 *   waypoints  Wegsteine des Gebiets [{ id, name, icon, x, z }] – der erste ist der Ankunftsort
 *   build      baut Gegner, Truhen, Portale usw. in die schon erzeugte Welt
 * Siehe NEUES_GEBIET.md.
 */
const cache = new Map();
const pending = new Map();

export function loadArea(id) {
  if (id === 'village') return Promise.resolve(null);
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  if (pending.has(id)) return pending.get(id);
  const g = gebietById(id);
  if (!g?.szene) return Promise.reject(new Error(`Gebiet „${id}“ hat keine Szene`));
  const job = g.szene().then(async (mod) => {
    const area = mod.default(g);
    if (area.prepare) await area.prepare().catch((err) => console.warn(err));   // z. B. Modelle nachladen
    // begehbare Häuser (Außenansicht; der Innenraum lädt erst an der Tür)
    await Promise.all([...new Set(housesIn(id).map((h) => h.file))].map((f) => Models.load(f).catch((err) => console.warn(err))));
    AREAS[id] = { ...area.scene, id };
    registerWaypoints(id, area.waypoints || []);
    cache.set(id, area);
    pending.delete(id);
    return area;
  });
  pending.set(id, job);
  return job;
}

/** Schon geladenes Gebiet (oder undefined) */
export const loadedArea = (id) => cache.get(id);

/** Ein Gebiet ohne Eintrag auf der Weltkarte direkt anmelden (z. B. die Gegner-Galerie) */
export function registerArea(id, area) {
  AREAS[id] = { ...area.scene, id };
  registerWaypoints(id, area.waypoints || []);
  cache.set(id, area);
}
