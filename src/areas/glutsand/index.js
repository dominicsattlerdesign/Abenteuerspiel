import * as THREE from 'three';
import { AREAS } from '../../data/areas.js';
import { Models } from '../../systems/Models.js';
import { placeLandmarks } from '../../systems/Landmarks.js';
import { Trees } from '../../systems/Trees.js';
import { waterMaterial } from '../../systems/Terrain.js';
import { PALETTE as P } from '../../data/palette.js';
import {
  GLUTSAND, glutsandPathX as pathX, glutsandZoneAt, GLUTSAND_WAYPOINTS, GLUTSAND_LANDMARKS, GLUTSAND_PATHS,
  GLUTSAND_CHESTS, GLUTSAND_LOOK, FLORA, OASIS, TRADING_POST, POST_NPCS,
} from '../../data/glutsand.js';
import { DesertFx } from './fx.js';
import { DesertDetail, planDesertLife } from '../../systems/DesertDetail.js';
import { DesertLife } from '../../systems/DesertLife.js';
import { chunkInstances } from '../../systems/Chunks.js';
import { DESERT_DETAIL, riverbedZ } from '../../data/desertDetail.js';
import { SANDBOSS } from '../../data/sandboss.js';

/**
 * Szenen-Modul der Glutsand-Weiten (Gebiet 2): Kaktussteppe → Dünenmeer → Geierschlucht → Sonnentempel.
 * Zahlen und Orte: src/data/glutsand.js · Modelle: blender/build_glutsand.py.
 * Reihenfolge beim Bauen: Stimmungsorte (halten ihren Platz frei) → Pflanzen → Truhen → Gegnerlager.
 */

/** Kleiner fester Zufall, damit Pflanzen und Lager bei jedem Besuch gleich liegen (Karte bleibt gültig) */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B = { minX: -GLUTSAND.width / 2, maxX: GLUTSAND.width / 2, minZ: GLUTSAND.zMin, maxZ: GLUTSAND.zMax };
const ARENA = { x: pathX(GLUTSAND.arena.z), z: GLUTSAND.arena.z, r: GLUTSAND.arena.radius };
const PROGRESS = { key: 'glutsand', zones: GLUTSAND.zones, start: 4, end: ARENA.z, boss: ':scorpion:' };

// Zonen fürs Licht (World.zoneAt erwartet .light und .crowns)
for (const z of GLUTSAND.zones) z.crowns ||= [P.cactus, P.cactusDark];

/** Gegnerlager entlang des Wegs: abwechselnd links/rechts, nicht auf Wegsteinen, Orten oder Truhen */
function makeCamps() {
  const r = rng(2024), camps = [];
  const busy = [
    ...GLUTSAND_WAYPOINTS.map((w) => ({ x: w.x, z: w.z, r: 11 })),
    ...GLUTSAND_LANDMARKS.filter((l) => l.r).map((l) => ({ x: l.x, z: l.z, r: l.r + 4 })),
    ...GLUTSAND_CHESTS.map((c) => ({ x: c.x, z: c.z, r: 5 })),
    { x: ARENA.x, z: ARENA.z, r: ARENA.r + 10 },
    { x: pathX(4), z: 4, r: 16 },                         // Ankunft bleibt ruhig
  ];
  const free = (x, z) => busy.every((b) => Math.hypot(b.x - x, b.z - z) > b.r)
    && camps.every((c) => Math.hypot(c.x - x, c.z - z) > 12)
    && x > B.minX + 5 && x < B.maxX - 5;
  for (const zn of GLUTSAND.zones) {
    const n = GLUTSAND.camps[zn.id], [lo, hi] = GLUTSAND.campSize[zn.id];
    const zone = { mix: zn.mix, level: zn.level, cap: zn.cap };
    const to = Math.max(zn.to, ARENA.z + ARENA.r + 8);  // keine Lager im oder hinter dem Tempel
    const span = zn.from - to;
    let side = r() < 0.5 ? -1 : 1;
    for (let i = 0; i <= n; i++) {
      const guardian = i === n;                        // letztes Lager der Zone: Wächter mit Elite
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
const CAMPS = makeCamps();

/** Hohe Dünen außerhalb des Spielfelds (im Dünenmeer höher), sanft ansteigend; innen bleibt der Boden eben */
function outerHeight(x, z, out, fbm, smooth) {
  if (out < -2) return 0;
  const k = smooth(-2, 18, out);
  const duneZone = 1 - smooth(10, 40, Math.abs(z + 112));          // Dünenmeer: −75 … −150
  const canyon = 1 - smooth(12, 35, Math.abs(z + 185));            // Schlucht: steile, felsige Ränder
  // Dünenkämme quer zum Wind: scharfe Kante auf der einen, sanfter Hang auf der anderen Seite
  const ph = x * 0.055 + z * 0.02 + fbm(x * 0.02, z * 0.02) * 4;
  const ridge = Math.pow(0.5 + 0.5 * Math.sin(ph), 1.6);
  const h = 3 + ridge * (4 + duneZone * 6) + fbm(x * 0.04 + 5, z * 0.04) * 4 + canyon * 5;
  return k * k * h;
}

const _t = new THREE.Color(), _red = new THREE.Color(P.mesaRed), _dark = new THREE.Color(P.sandDark),
  _light = new THREE.Color(0xf0dcae), _green = new THREE.Color(0x8f9a52), _mud = new THREE.Color(P.mudCrack);

/** Sandrippeln, rötlicher Boden in der Schlucht, etwas Grün an der Oase */
function groundTint(x, z, c, fbm, smooth) {
  const n = fbm(x * 0.1, z * 0.1);
  // breite, weiche Sandwellen (deutlich größer als das Bodenraster von 1,1 m, sonst Treppenmuster)
  const ripple = Math.sin(x * 0.3 + z * 0.12 + n * 2.5);
  c.lerp(ripple > 0 ? _light : _dark, Math.abs(ripple) * 0.05);
  // Dünenmeer: breite Sandwellen (helle Kämme, dunkle Täler), damit der Boden nach Dünen aussieht
  const dune = 1 - smooth(8, 30, Math.abs(z + 112));
  if (dune > 0) {
    const w = Math.sin(x * 0.16 + z * 0.07 + n * 5);
    c.lerp(w > 0 ? _light : _dark, Math.pow(Math.abs(w), 1.5) * dune * (w > 0 ? 0.2 : 0.1));
  }
  const canyon = 1 - smooth(10, 32, Math.abs(z + 185));
  if (canyon > 0) c.lerp(_t.copy(_red).lerp(_dark, fbm(x * 0.2, z * 0.2)), canyon * (0.25 + n * 0.25));
  const od = Math.hypot(x - OASIS.x, z - OASIS.z);
  if (od < 18) c.lerp(_green, (1 - smooth(6, 18, od)) * 0.55);   // üppiges Grün rund um die Oase
  // ausgetrocknetes Flussbett: dunklerer, lehmiger Boden
  const R = DESERT_DETAIL.riverbed;
  if (x > R.fromX - 2 && x < R.toX + 2) {
    const rb = Math.abs(z - riverbedZ(x));
    if (rb < R.half + 1.5) c.lerp(_mud, (1 - smooth(R.half - 0.5, R.half + 1.5, rb)) * 0.5);
  }
}

export default function glutsand(gebiet) {
  const waypoints = GLUTSAND_WAYPOINTS;
  const scene = {
    name: gebiet?.name || 'Glutsand-Weiten',
    bounds: B,
    spawn: { x: pathX(4), z: 4 },
    arrive: { x: pathX(4), z: 4.5 },
    portal: { x: pathX(3) - 4.5, z: 3 },
    light: GLUTSAND_LOOK.light,
    ground: GLUTSAND_LOOK.ground,
    grassTints: GLUTSAND_LOOK.grassTints,
    music: 'desert',
    heatHaze: 1,
    moods: true,                    // Lichtstimmungen je Zone (lighting.js: wuestenmittag, duenen, canyon, wuestengold)
    foreground: false,              // keine überhängenden Äste
    cloudShadows: 0,                // Wüste: wolkenloser Himmel
    decor: 'density',
    decorDensity: { trees: 0, pines: 0, bushes: 0, flowers: 3, grass: 55, rocks: 2.5, fireflies: 0, mushrooms: 0 },
    pathX,
    pathEnd: ARENA.z,               // der Weg endet im Tempelhof
    paths: GLUTSAND_PATHS,
    zoneAt: glutsandZoneAt,
    outerHeight,
    groundNoise: 0,                 // glatter Sand (sonst Toon-Stufen)
    pathSoft: 1.6,                  // Weg läuft weich in den Sand aus (kein Gras verdeckt den Rand)
    groundTint,
    // freie, festgetretene Plätze: Wegsteine, Lager, Handelsposten-Hof, Oase, Tempelhof
    clearings: () => [
      ...waypoints.map((w) => ({ x: w.x, z: w.z, r: 3 })),
      ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: 3.5 })),
      { x: TRADING_POST.x, z: TRADING_POST.z + 1, r: 7 },
      { x: ARENA.x, z: ARENA.z, r: ARENA.r + 1 },
    ],
    // hier wächst keine Deko (Orte aus glutsand.glb)
    reserved: GLUTSAND_LANDMARKS.filter((l) => l.r).map((l) => ({ x: l.x, z: l.z, r: l.r })),
  };

  let fx = null, flora = null;

  return {
    scene,
    waypoints,
    camps: CAMPS,
    prepare: () => Promise.all([Models.load('glutsand'), Models.load('obelisk'), Models.load('sandtyrann'), Models.load('desertlife'),
      ...['tier_eidechse', 'tier_praeriehase', 'tier_falke', 'tier_praeriehund'].map((m) => Models.load(m))]),

    build(game, world) {
      // 1. Stimmungsorte (Handelsposten, Oase, Tempel, Ruinen, Tafelberge, Felsbogen)
      const lm = placeLandmarks(world, GLUTSAND_LANDMARKS, 'glutsand');
      this.places = lm.places;
      oasisWater(world, lm.places.gs_oase);
      // 2. Freiraum für Truhen und Lager, dann Pflanzen
      for (const c of GLUTSAND_CHESTS) world.reserve(c.x, c.z, 2.2);
      for (const c of CAMPS) world.reserve(c.x, c.z, 4);
      for (const w of waypoints) world.reserve(w.x, w.z, 3.5);
      world.reserve(ARENA.x, ARENA.z, ARENA.r + 2);
      const plan = planDesertLife(world);   // Weide, Zeltlager, Feuerstellen, Zaun, Präriehunde: Plätze freihalten
      flora = world.flora = buildFlora(world);
      // Lebendige Wüste: Pflanzen, Gras, Riffel, Wagenspuren, Canyon, Flussbett, Oase, Spuren von Leben
      const detail = new DesertDetail(world, plan);
      chunkInstances(detail.root, 56);
      world._collectCullables(); world.applyQuality();
      // 3. Truhen, Gegner, Portal zurück ins Dorf
      game.loot.placeForestChests(world, GLUTSAND_CHESTS);
      game.enemies.spawnCamps(world, CAMPS);
      world.camps = CAMPS;            // für Karte und Tests
      game._addPortal(scene.portal, 0x6fe0ff, ':home: Dorf', 'Reisen: Dorf Sonnental',
        () => game.travel('village', AREAS.village.arrive));
      // Leute am Handelsposten „Staubkrug“: Händlerin Samira (Laden) und Kundschafter Ruben (Aufträge)
      for (const n of POST_NPCS) game.spawnAreaNpc(n.id, n.icon, TRADING_POST.x + n.dx, TRADING_POST.z + n.dz, n.face);
      // 4. Wind: Staubteufel und Steppenroller
      const M = DESERT_DETAIL.motion;
      fx = game.desertFx = new DesertFx(world, { devils: M.devils, weeds: M.weeds });
      // Tiere, Wind mit Böen, Sandschleier, Sand von den Kämmen, Zeltplanen, Windrad, Geräusche
      const life = game.desertLife = new DesertLife(game, world, detail);
      world.tickers.push((dt) => life.update(dt));
      world.disposers.push(() => { life.dispose(); if (game.desertLife === life) game.desertLife = null; if (game.desertFx === fx) game.desertFx = null; });
      this.zone = null;
      // 5. Boss im Tempelhof: betritt man den Hof, bricht der Sandtyrann aus dem Sand (Game._updateBossFight)
      game.bossFight = { state: 'open', boss: null, area: 'glutsand', cfg: SANDBOSS,
        center: new THREE.Vector3(ARENA.x, 0, ARENA.z), radius: ARENA.r,
        faintWp: 'gs_tempel', introKey: 'sandIntroSeen', doneKey: 'sandBossDefeated' };
      this.warned = false;
    },

    update(game, dt) {
      const p = game.player.position;
      fx?.update(dt, p);
      // Ausblenden verdeckender Pflanzen: World.updateFading (flora ist per registerTrees angemeldet)
      // Neue Zone → Banner
      const zone = glutsandZoneAt(p.z);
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
      // Vorwarnung kurz vor dem Tempelhof
      const bf = game.bossFight;
      if (bf?.state === 'open' && !this.warned && Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.r + 9) {
        this.warned = true;
        game.hud.showBanner(`${SANDBOSS.icon} Sonnentempel`, `${SANDBOSS.text.approach} Empfohlen ab Level ${SANDBOSS.recommended}.`, 3.2);
        game.audio.play('rumble');
        game.rig.shake(0.2);
      }
    },

    mapSymbols(mini) {
      const out = [
        { x: TRADING_POST.x, z: TRADING_POST.z, icon: ':merchant:', label: 'Handelsposten „Staubkrug“' },
        { x: OASIS.x, z: OASIS.z, icon: ':palm:', label: 'Oase Palmenquell' },
        { x: ARENA.x, z: ARENA.z, icon: ':scorpion:', label: 'Sonnentempel' },
      ];
      if (!mini) {
        out.push({ x: pathX(-168), z: -168, icon: ':rock:', label: 'Felsbogen' });
        for (const id of ['gs_ruine_saeulen', 'gs_ruine_mauer', 'gs_ruine_schrein']) {
          const l = GLUTSAND_LANDMARKS.find((q) => q.id === id);
          out.push({ x: l.x, z: l.z, icon: ':temple:', label: 'Alte Ruine' });
        }
      }
      return out;
    },
  };
}

/** Kakteen, Büsche, Gras-Büschel, Steine und Palmen aus glutsand.glb (instanziert) */
function buildFlora(world) {
  const T = new Trees(world.root, 'glutsand', 80);
  T.lights = { hemi: world.hemi, sun: world.sun, key: 'glutsand' };   // Licht für die Tafeln in der Ferne
  const r = rng(77), terr = world.terrain;
  const near = (x, z) => world._nearReserved(x, z);
  for (const zn of GLUTSAND.zones) {
    const area = GLUTSAND.width * (zn.from - zn.to) / 1000;
    for (const [kind, dens] of Object.entries(zn.flora)) {
      const F = FLORA[kind];
      const n = Math.round(dens * area);
      for (let i = 0; i < n; i++) {
        // etwas über den Rand hinaus (auf die Dünen), damit der Rand nicht leer wirkt
        const x = B.minX - 6 + r() * (GLUTSAND.width + 12);
        const z = zn.from - r() * (zn.from - zn.to);
        const inside = world._insideDist(x, z) > 0.5;
        if (terr.pathDist(x, z) < (F.r ? 2.2 : 0.8) || near(x, z)) continue;
        if (F.r && inside && world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + F.r + 0.6)) continue;
        const s = F.scale[0] + r() * (F.scale[1] - F.scale[0]);
        const v = F.parts[Math.floor(r() * F.parts.length)];
        T.add(v, x, world.heightAt(x, z) - 0.04, z, s, r() * Math.PI * 2, 0xffffff, !!F.fade && inside, 1.2 * s);
        if (F.r && inside) world.obstacles.push({ x, z, r: F.r * s });
      }
    }
  }
  // Palmen und Büsche rund um die Oase
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4, d = OASIS.r + 0.5 + r() * 4;
    const x = OASIS.x + Math.cos(a) * d, z = OASIS.z + Math.sin(a) * d;
    if (terr.pathDist(x, z) < 1.2) continue;
    const palm = i % 3 !== 2;
    T.add(palm ? 'gs_palme' : 'gs_busch', x, world.heightAt(x, z) - 0.04, z, 0.9 + r() * 0.35, r() * 6, 0xffffff, palm, 1.4);
    if (palm) world.obstacles.push({ x, z, r: 0.35 });
  }
  T.build();
  world.registerTrees?.(T);   // Sichtweite + Tafeln je Grafikstufe
  return T;
}

/** Oase: das Wasser im Modell bekommt das bewegte Wasser-Material (wie der Bach im Dorf) */
function oasisWater(world, place) {
  const w = place?.part.getObjectByName('water');
  if (!w) return;
  const mat = waterMaterial(true);
  // Blender-Zylinder hat keine passenden UVs → flache Scheibe gleicher Größe (Mitte 0,5/0,5 = tiefstes Wasser)
  w.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox, r = (bb.max.x - bb.min.x) / 2;
    const disc = new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2);
    disc.translate((bb.max.x + bb.min.x) / 2, bb.max.y, (bb.max.z + bb.min.z) / 2);
    o.geometry = disc;
    o.material = mat; o.castShadow = false; o.receiveShadow = false;
  });
  world.tickers.push((dt, t) => { mat.uniforms.uTime.value = t; });
}
