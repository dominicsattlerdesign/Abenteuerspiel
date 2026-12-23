import * as THREE from 'three';
import { AREAS } from '../../data/areas.js';
import { ToonMaterial } from '../../systems/Materials.js';

/**
 * GEBIETS-VORLAGE – Ausgangspunkt für jedes neue Gebiet (Anleitung: NEUES_GEBIET.md).
 *
 * Baut ein spielbares Platzhalter-Gebiet: ein langer Streifen mit gewundenem Weg,
 * Gelände und Deko in der Farbe der Landschaft, zwei Wegsteinen, drei Gegner-Lagern,
 * vier Truhen und einer leeren Bossarena (Steinkreis) am Ende.
 * Alle Gebiete auf der Weltkarte, die noch „in Entwicklung“ sind, zeigen auf diese Vorlage.
 *
 * Für ein echtes Gebiet: Ordner kopieren (z. B. src/areas/frostgipfel/), Werte unten anpassen,
 * eigene Gegner/Deko/Boss einbauen und in src/data/areas.js bei `szene` auf den neuen Ordner zeigen.
 */

/** Farben und Licht je Landschaftsart (gedämpft, erdig – ART_STYLE.md) */
const LANDSCHAFT = {
  wald:   { ground: {}, crowns: [0x4f6e40, 0x63804a, 0x45663f],
            light: { sky: 0xb4c0cc, ground: 0x34432a, hemi: 1.1, sunPower: 2.5, fog: 0x6a8480, skyTop: 0x5f7f98 } },
  berge:  { ground: { light: 0xd8d6cc, mid: 0xb9bab0, dark: 0x8a8f86, path: 0x9c8f7c, pathDark: 0x6f665a },
            crowns: [0x4a5e50, 0x56685a, 0x3f5248],
            light: { sky: 0xc8d2dc, ground: 0x5a6068, hemi: 1.2, sunPower: 2.3, fog: 0x9aa8b4, skyTop: 0x7890a8 } },
  kueste: { ground: { light: 0xd9c9a0, mid: 0xb8b07a, dark: 0x8a8f5e, path: 0xd2bd8f, pathDark: 0xa8936a },
            crowns: [0x5e7a4a, 0x6e8a52, 0x4f6a44],
            light: { sky: 0xbcccd4, ground: 0x5a6a4a, hemi: 1.15, sunPower: 2.6, fog: 0x8aa4ac, skyTop: 0x6a90a8 } },
  sumpf:  { ground: { light: 0x7d8a58, mid: 0x5e6c44, dark: 0x3f4a34, path: 0x6a5a40, pathDark: 0x4a3e2e },
            crowns: [0x4a5a3a, 0x3f4f36, 0x56603e],
            light: { sky: 0xa4ac9c, ground: 0x2f3626, hemi: 0.95, sunPower: 1.8, fog: 0x6a7462, skyTop: 0x5a6a62 } },
  wueste: { ground: { light: 0xe0c896, mid: 0xcfae78, dark: 0xa88a5e, path: 0xbf9a68, pathDark: 0x92724c },
            crowns: [0x7a8450, 0x6a7a48, 0x8a8a58],
            light: { sky: 0xd4c4a8, ground: 0x7a6248, hemi: 1.25, sunPower: 2.9, fog: 0xc4ac88, skyTop: 0x9aa0a4 } },
  insel:  { ground: { light: 0xa8b070, mid: 0x7e9452, dark: 0x5a7044, path: 0xd8c496, pathDark: 0xae9a70 },
            crowns: [0x5a8048, 0x6a8a50, 0x4a6a40],
            light: { sky: 0xb8ccd0, ground: 0x4a5a40, hemi: 1.15, sunPower: 2.7, fog: 0x88a8b0, skyTop: 0x6894ac } },
  himmel: { ground: { light: 0xc8ccb8, mid: 0xa4ac94, dark: 0x7e8676, path: 0xb4a888, pathDark: 0x8a7e66 },
            crowns: [0x6a7e6a, 0x7a8e78, 0x5a6e5e],
            light: { sky: 0xd4dce4, ground: 0x6a7078, hemi: 1.3, sunPower: 2.4, fog: 0xbcc8d4, skyTop: 0x8aa4c4 } },
};

/** Gegnerarten für die Platzhalter-Lager (bis das Gebiet eigene Gegner bekommt) */
const GEGNER_MIX = { grummelpilz: 3, schnecke: 2, pusteblume: 2, schattenwolf: 1 };

export default function vorlage(gebiet) {
  const art = LANDSCHAFT[gebiet.landschaft] || LANDSCHAFT.wald;
  const [lvFrom, lvTo] = gebiet.stufe?.gegner || [1, 3];

  // --- Größe und Weg -------------------------------------------------------
  const LENGTH = 150, WIDTH = 46;
  const pathX = (z) => Math.sin(z * 0.05) * 7 + Math.sin(z * 0.13) * 1.8;
  const ARENA = { z: -LENGTH + 22, radius: 12 };

  // --- Wegsteine (der erste ist der Ankunftsort beim Reisen über die Weltkarte) ---
  const wp = (suffix, name, icon, z) => ({ id: `${gebiet.id}_${suffix}`, name, icon, x: pathX(z) + 4, z });
  const waypoints = [
    wp('start', `${gebiet.name} – Ankunft`, gebiet.symbol || ':waypoint:', 1),
    wp('mitte', `${gebiet.name} – Wegmitte`, ':waypoint:', -70),
  ];

  // --- Gegner-Lager, Truhen ----------------------------------------------
  const zone = { mix: GEGNER_MIX, level: [lvFrom, Math.max(lvFrom, lvTo - 1)] };
  const camp = (z, side, size, extra = {}) => ({ x: pathX(z) + side * 5.5, z, size, zone, ...extra });
  const camps = [camp(-34, 1, 2), camp(-52, -1, 3), camp(-92, 1, 3, { elite: true }), camp(-110, -1, 4)];
  const chests = [
    { type: 'wood', x: pathX(-25) - 6, z: -25, level: lvFrom },
    { type: 'wood', x: pathX(-62) + 6, z: -62, level: lvFrom },
    { type: 'silver', x: pathX(-100) - 6.5, z: -100, level: lvTo },
    { type: 'gold', x: pathX(ARENA.z) + 4, z: ARENA.z - 5, level: lvTo },
  ];

  // --- Szene: so baut World.js das Gelände -------------------------------
  const zoneInfo = { crowns: art.crowns, light: { fog: art.light.fog, hemi: art.light.hemi, sun: art.light.sunPower } };
  const scene = {
    name: gebiet.name,
    bounds: { minX: -WIDTH / 2, maxX: WIDTH / 2, minZ: -LENGTH, maxZ: 12 },
    spawn: { x: pathX(4), z: 4 },
    arrive: { x: pathX(4), z: 4.5 },
    portal: { x: pathX(3) - 4.5, z: 3 },          // Rückweg ins Dorf
    light: { sun: 0xffe2b0, fogNear: 26, fogFar: 66, ...art.light },
    ground: art.ground,
    music: 'forest',
    decor: 'density',
    decorDensity: { trees: 8, pines: 5, bushes: 6, flowers: 25, grass: 200, rocks: 5, fireflies: 6 },
    pathX,
    zoneAt: () => zoneInfo,
    clearings: () => [
      ...waypoints.map((w) => ({ x: pathX(w.z), z: w.z, r: 6 })),
      ...camps.map((c) => ({ x: c.x, z: c.z, r: 5 })),
      { x: pathX(ARENA.z), z: ARENA.z, r: ARENA.radius + 2 },
    ],
  };

  return {
    scene,
    waypoints,
    build(game, world) {
      game.enemies.spawnCamps(world, camps);
      game.loot.placeForestChests(world, chests);
      game._addPortal(scene.portal, 0x6fe0ff, ':home: Dorf', 'Reisen: Dorf Sonnental',
        () => game.travel('village', AREAS.village.arrive));
      buildArena(world, pathX(ARENA.z), ARENA.z, ARENA.radius);
    },
  };
}

/** Bossarena als Platzhalter: Kreis aus Steinen mit Schild in der Mitte (hier kommt später der Boss hin) */
export function buildArena(world, cx, cz, r) {
  const stone = new ToonMaterial({ color: 0x8a7f72, flatShading: true });
  const wood = new ToonMaterial({ color: 0x6a5038, flatShading: true });
  const g = new THREE.Group();
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (Math.abs(Math.sin(a / 2)) > 0.97) continue;       // Lücke im Süden = Eingang
    const h = 1.6 + ((i * 37) % 5) * 0.25;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.7), stone);
    m.position.set(cx + Math.sin(a) * r, h / 2, cz + Math.cos(a) * r);
    m.rotation.y = a + 0.2 * Math.sin(i * 3.1);
    m.castShadow = true;
    g.add(m);
    world.obstacles.push({ x: m.position.x, z: m.position.z, r: 0.6 });
  }
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.6, 6), wood);
  post.position.set(cx, 0.8, cz);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.1), wood);
  sign.position.set(cx, 1.45, cz + 0.06);
  g.add(post, sign);
  world.root.add(g);
  return g;
}
