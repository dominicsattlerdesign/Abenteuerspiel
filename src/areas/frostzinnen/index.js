import * as THREE from 'three';
import { AREAS } from '../../data/areas.js';
import {
  FROST, frostPathX as pathX, frostZoneAt, FROST_WAYPOINTS, FROST_LANDMARKS, FROST_PATHS, FROST_CHESTS,
  FROST_LOOK, MOUNTAIN_POST, LAKE,
} from '../../data/frostzinnen.js';
import { buildArena } from '../_vorlage/index.js';

/**
 * Szenen-Modul der Frostzinnen (Gebiet 3): Bergwiesen → Tannenwald → Passstraße → Gletscher → Bergsee → Gipfel.
 * Zahlen und Orte: src/data/frostzinnen.js. Aufbau in Schritten (FORTSCHRITT.md):
 *   Schritt 1  spielbarer Rohbau (Gelände, Weg, Wegpunkte, Lager, Truhen, Platzhalter-Arena)
 *   Schritt 3  Landschaft aus Blender (frostzinnen.glb), Schnee, Licht, Tiere
 *   Schritt 5  eigene Gegner (bis dahin stehen Platzhalter-Gegner in den Lagern)
 */

/** Platzhalter-Gegner bis Schritt 5 (die Lager kennen schon ihre echten Arten, FROST.zones[].mix) */
const STAND_IN = { schneebestie: 'schattenwolf', frostgeist: 'pusteblume', frostbaer: 'skorpion', splitterling: 'grummelpilz' };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B = { minX: -FROST.width / 2, maxX: FROST.width / 2, minZ: FROST.zMin, maxZ: FROST.zMax };
const ARENA = { x: pathX(FROST.arena.z), z: FROST.arena.z, r: FROST.arena.radius };
const PROGRESS = { key: 'frostzinnen', zones: FROST.zones, start: 4, end: ARENA.z, boss: '🧊' };

for (const z of FROST.zones) z.crowns ||= [0x4a5e50, 0x56685a];

/** Gegnerlager entlang des Wegs (gleiche Regeln wie in den Glutsand-Weiten) */
export function makeFrostCamps() {
  const r = rng(3033), camps = [];
  const busy = [
    ...FROST_WAYPOINTS.map((w) => ({ x: w.x, z: w.z, r: 11 })),
    ...FROST_LANDMARKS.filter((l) => l.r).map((l) => ({ x: l.x, z: l.z, r: l.r + 4 })),
    ...FROST_CHESTS.map((c) => ({ x: c.x, z: c.z, r: 5 })),
    { x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, r: MOUNTAIN_POST.r + 12 },   // Schutzzone Bergposten
    { x: ARENA.x, z: ARENA.z, r: ARENA.r + 12 },
    { x: pathX(4), z: 4, r: 16 },
  ];
  const onLake = (x, z) => ((x - LAKE.x) / (LAKE.rx + 3)) ** 2 + ((z - LAKE.z) / (LAKE.rz + 3)) ** 2 < 1;
  const free = (x, z) => busy.every((b) => Math.hypot(b.x - x, b.z - z) > b.r) && !onLake(x, z)
    && camps.every((c) => Math.hypot(c.x - x, c.z - z) > 12) && x > B.minX + 5 && x < B.maxX - 5;
  for (const zn of FROST.zones) {
    const n = FROST.camps[zn.id], [lo, hi] = FROST.campSize[zn.id];
    const zone = { mix: zn.mix, level: zn.level, cap: zn.cap };
    const to = Math.max(zn.to, ARENA.z + ARENA.r + 10);
    const span = zn.from - to;
    let side = r() < 0.5 ? -1 : 1;
    for (let i = 0; i <= n; i++) {
      const guardian = i === n;
      for (let tries = 0; tries < 80; tries++) {
        const z = zn.from - span * ((i + 0.5 + (r() - 0.5) * 0.6) / (n + 1));
        const x = pathX(z) + side * (5 + r() * 9);
        if (!free(x, z)) { if (tries % 3 === 2) side *= -1; continue; }
        const size = guardian ? hi : lo + Math.floor(r() * (hi - lo + 1));
        camps.push({ x, z, size, zone, zoneId: zn.id, elite: guardian, guardian, strong: guardian ? 0.3 : 0.12,
          eliteType: guardian ? zn.eliteType : undefined });
        side *= -1;
        break;
      }
    }
  }
  return camps;
}
const CAMPS = makeFrostCamps();

/** Lager mit Platzhalter-Gegnern (bis Schritt 5) */
function standInCamps(camps) {
  const sub = (id) => STAND_IN[id] || id;
  return camps.map((c) => ({ ...c, eliteType: c.eliteType && sub(c.eliteType),
    zone: { ...c.zone, mix: Object.fromEntries(Object.entries(c.zone.mix).map(([k, v]) => [sub(k), v])) } }));
}

/** Berghänge außerhalb des Spielfelds: steil und felsig, Richtung Gipfel höher */
function outerHeight(x, z, out, fbm, smooth) {
  if (out < -2) return 0;
  const k = smooth(-2, 16, out);
  const up = smooth(0, -420, z);                       // Richtung Gipfel höhere Wände
  const pass = 1 - smooth(10, 40, Math.abs(z + 166));  // Pass: enge Felswände
  const h = 4 + fbm(x * 0.05, z * 0.05) * 7 + up * 10 + pass * 6 + Math.abs(fbm(x * 0.12 + 3, z * 0.12)) * 3;
  return k * k * h;
}

const _snow = new THREE.Color(0xf2f4f6), _blue = new THREE.Color(0xc8d6e4), _meadow = new THREE.Color(FROST_LOOK.meadow),
  _rock = new THREE.Color(FROST_LOOK.rock), _ice = new THREE.Color(FROST_LOOK.ice);

/** Schnee mit blauen Mulden, grüne Flecken auf den Bergwiesen, Fels am Pass, Eis am Gletscher und See */
function groundTint(x, z, c, fbm, smooth) {
  const n = fbm(x * 0.08, z * 0.08);
  c.lerp(n > 0.5 ? _snow : _blue, Math.abs(n - 0.5) * 0.5);
  const meadow = smooth(-70, -10, z);                  // Bergwiesen: unten grün, nach oben verschneit
  if (meadow > 0) c.lerp(_meadow, meadow * smooth(0.35, 0.7, fbm(x * 0.06 + 9, z * 0.06)) * 0.85);
  const pass = 1 - smooth(12, 40, Math.abs(z + 166));
  if (pass > 0) c.lerp(_rock, pass * smooth(0.45, 0.8, fbm(x * 0.15, z * 0.15)) * 0.6);
  const glacier = 1 - smooth(20, 45, Math.abs(z + 236));
  if (glacier > 0) c.lerp(_ice, glacier * smooth(0.5, 0.85, fbm(x * 0.05 + 4, z * 0.05)) * 0.55);
  const lake = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
  if (lake < 1.2) c.lerp(_ice, (1 - smooth(0.85, 1.2, lake)) * 0.8);
}

export default function frostzinnen(gebiet) {
  const waypoints = FROST_WAYPOINTS;
  const scene = {
    name: gebiet?.name || 'Frostzinnen',
    bounds: B,
    spawn: { x: pathX(4), z: 4 },
    arrive: { x: pathX(4), z: 4.5 },
    portal: { x: pathX(3) - 4.5, z: 3 },
    light: FROST_LOOK.light,
    ground: FROST_LOOK.ground,
    grassTints: FROST_LOOK.grassTints,
    music: 'forest',
    moods: false,
    decor: 'density',
    decorDensity: { trees: 0, pines: 9, bushes: 2, flowers: 4, grass: 60, rocks: 5, fireflies: 0, mushrooms: 0 },
    pathX,
    pathEnd: ARENA.z,
    paths: FROST_PATHS,
    zoneAt: frostZoneAt,
    outerHeight,
    groundNoise: 0,
    groundTint,
    clearings: () => [
      ...waypoints.map((w) => ({ x: w.x, z: w.z, r: 3 })),
      ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: 3.5 })),
      { x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, r: MOUNTAIN_POST.r },
      { x: ARENA.x, z: ARENA.z, r: ARENA.r + 1 },
    ],
    reserved: [
      ...FROST_LANDMARKS.filter((l) => l.r).map((l) => ({ x: l.x, z: l.z, r: l.r })),
      { x: LAKE.x, z: LAKE.z, r: Math.max(LAKE.rx, LAKE.rz) + 2 },
    ],
  };

  return {
    scene,
    waypoints,
    camps: CAMPS,
    build(game, world) {
      for (const c of FROST_CHESTS) world.reserve(c.x, c.z, 2.2);
      for (const c of CAMPS) world.reserve(c.x, c.z, 4);
      game.loot.placeForestChests(world, FROST_CHESTS);
      game.enemies.spawnCamps(world, standInCamps(CAMPS));
      world.camps = CAMPS;
      game._addPortal(scene.portal, 0x6fe0ff, '🏡 Dorf', 'Reisen: Dorf Sonnental',
        () => game.travel('village', AREAS.village.arrive));
      buildArena(world, ARENA.x, ARENA.z, ARENA.r);
      this.zone = null;
    },

    update(game) {
      const p = game.player.position;
      const zone = frostZoneAt(p.z);
      if (zone !== this.zone) {
        const first = !this.zone;
        this.zone = zone;
        game.hud.setArea(`${scene.name} · ${zone.icon} ${zone.name}`);
        if (!first) {
          game.hud.showBanner(`${zone.icon} ${zone.name}`, `Gegnerstufe ${zone.level[0]}–${zone.level[1]}`, 2.4);
          game.audio.play('unlock');
        }
      }
      game.hud.setProgress(Math.max(0, Math.min(1, (4 - p.z) / (4 - ARENA.z))), PROGRESS);
    },

    mapSymbols() {
      return [
        { x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, icon: '🛡️', label: 'Bergposten' },
        { x: LAKE.x, z: LAKE.z, icon: '🎣', label: 'Zugefrorener Bergsee' },
        { x: ARENA.x, z: ARENA.z, icon: '🧊', label: 'Gletschertempel' },
      ];
    },
  };
}
