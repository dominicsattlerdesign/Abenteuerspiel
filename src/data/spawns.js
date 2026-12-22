import { FOREST_DETAIL, ravineZ } from './forestDetail.js';
import { FOREST, WAYPOINTS, forestPathX } from './forest.js';

/**
 * Wo und wie viele Gegner im Funkelwald auftauchen – alle Stellschrauben an einem Ort.
 *
 * Grundidee:
 *  - Am Waldeingang und an jedem Wegstein ist erst einmal Ruhe (Schutzzone).
 *  - Gegner warten in kleinen Gruppen auf festen Lichtungen („Lagern“) neben dem Weg,
 *    statt überall verstreut herumzustehen. Auf der Lichtung ist Platz zum Kämpfen.
 *  - Es wird langsam schwerer: Gruppengröße, starke/Elite-Gegner und Level steigen
 *    über den ganzen Weg hinweg an (Level & Gegnerarten stehen bei den Zonen in forest.js).
 *  - Höchstens `maxAttackers` Gegner greifen gleichzeitig an; die anderen warten, bis einer besiegt ist.
 */
export const SPAWNS = {
  /** Kein Lager näher als so viele Meter am Waldeingang (Startpunkt) */
  safeZone: 26,
  /** …und an den Wegsteinen (Ankunft per Schnellreise); Lager liegen zusätzlich seitlich vom Weg */
  waypointSafe: 8,
  /** Radius einer Lager-Lichtung (dort wachsen keine Bäume/Büsche) */
  campRadius: 5,
  /** Abstand der Lager-Mitte seitlich vom Weg [min, max] in Metern; die Seite wechselt ab */
  campOffset: [4, 6.5],
  /** So viele Gegner greifen höchstens gleichzeitig an */
  maxAttackers: 5,
  /** So groß ist eine Gruppe höchstens (auch mit Käfer-Schwarm) */
  maxGroup: 5,
  /** Ab dieser Entfernung bemerken Gegner die Figur – Faktor auf aggroRange in enemies.js */
  aggroScale: 0.72,
  /** Weiter als aggro × leash weg geben Gegner die Verfolgung auf */
  leash: 1.6,
  /** Nur Gruppenmitglieder so nah am Kampf kommen zu Hilfe (Meter) */
  helpRange: 9,
  /**
   * Ein ganz besiegtes Lager bleibt so viele Minuten leer – auch wenn man zwischendurch ins Dorf
   * geht (gespeichert im Spielstand). Vorher kam beim Betreten des Walds jedes Mal alles neu.
   */
  respawnMinutes: 30,
  /** Wächter-Gruppe kurz vor dem Ende einer Zone (immer mit Elite-Gegner) */
  guardian: { count: 3, before: 12 },
  /**
   * Pro Zone: Zahl der Lager, Gruppengröße [erstes Lager, letztes Lager],
   * Chance pro Gegner auf „stark“, Chance pro Gruppe auf einen Elite-Gegner, Wächter am Zonenende.
   */
  zones: {
    lichtung:   { camps: 2, size: [2, 2], strong: 0.05, elite: 0,    guardian: false },   // Schritt 10: keine Einzelgänger mehr
    pilzhain:   { camps: 3, size: [2, 4], strong: 0.15, elite: 0.2,  guardian: true },
    dornen:     { camps: 3, size: [3, 4], strong: 0.25, elite: 0.3,  guardian: true },
    spinnenweg: { camps: 2, size: [4, 5], strong: 0.3,  elite: 0.4,  guardian: true },
  },
};

/** Kleiner, fester Zufallsgenerator: die Lager liegen bei jedem Besuch an derselben Stelle */
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cache = null;
/**
 * Alle Gegnergruppen des Walds in fester Lage:
 * { x, z, zone, size, t, guardian } – t = Fortschritt in der Zone (0…1), die Gruppengröße wächst mit t.
 * Schutzzonen (Eingang, Wegsteine) bleiben frei.
 */
export function forestCamps() {
  if (cache) return cache;
  const S = SPAWNS, r = rng(7331), camps = [];
  const start = WAYPOINTS[0].z;
  let side = 1;
  FOREST.zones.forEach((zone, zi) => {
    const cfg = S.zones[zone.id];
    if (!cfg) return;
    const own = WAYPOINTS[zi].z, next = WAYPOINTS[zi + 1]?.z;
    const guardZ = zone.to + S.guardian.before;
    const z0 = Math.min(zone.from, own - S.waypointSafe, start - S.safeZone);
    let z1 = cfg.guardian ? guardZ + 7 : zone.to;
    if (next !== undefined) z1 = Math.max(z1, next + S.waypointSafe);
    for (let i = 0; i < cfg.camps; i++) {
      let z = z0 + (z1 - z0) * ((i + 0.5) / cfg.camps) + (r() - 0.5) * 2;
      side = -side;
      const x = forestPathX(z) + side * (S.campOffset[0] + r() * (S.campOffset[1] - S.campOffset[0]));
      const t = cfg.camps > 1 ? i / (cfg.camps - 1) : 0;
      // Lager nie in der Schlucht: auf die nördliche Seite schieben (der Spieler kommt von Süden)
      const R = FOREST_DETAIL.ravine, rz = ravineZ(R, x), need = R.top + S.campRadius + 1;
      if (Math.abs(z - rz) < need) z = rz - need;
      camps.push({ x, z, zone, t, size: Math.round(cfg.size[0] + (cfg.size[1] - cfg.size[0]) * t), r: S.campRadius });
    }
    if (cfg.guardian) camps.push({ x: forestPathX(guardZ), z: guardZ, zone, t: 1, size: S.guardian.count, guardian: true, r: S.campRadius });
  });
  return (cache = camps);
}
