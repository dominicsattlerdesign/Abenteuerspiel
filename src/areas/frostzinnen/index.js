import * as THREE from 'three';
import { AREAS } from '../../data/areas.js';
import {
  FROST, frostPathX as pathX, frostZoneAt, FROST_WAYPOINTS, FROST_LANDMARKS, FROST_PATHS, FROST_CHESTS, FROST_RESCUE,
  FROST_LOOK, MOUNTAIN_POST, LAKE, GORGES, gorgeZ, CREVASSES, crevasseAt, lakeE, frostDip, FROST_POST_NPCS, ICE_GATE, ICE_CAVES, FROST_SPOTS,
} from '../../data/frostzinnen.js';
import { IceGate } from '../../systems/IceGate.js';
import { buildArena } from '../_vorlage/index.js';
import { Models } from '../../systems/Models.js';
import { placeLandmarks } from '../../systems/Landmarks.js';
import { chunkInstances } from '../../systems/Chunks.js';
import { FrostDetail } from '../../systems/FrostDetail.js';
import { FrostLife, stormAt } from '../../systems/FrostLife.js';
import { Cold } from '../../systems/Cold.js';
import { FROST_DETAIL } from '../../data/frostDetail.js';
import { IceArena } from '../../systems/IceArena.js';
import { ICEBOSS } from '../../data/iceboss.js';

/**
 * Szenen-Modul der Frostzinnen (Gebiet 3): Bergwiesen → Tannenwald → Passstraße → Gletscher → Bergsee → Gipfel.
 * Zahlen und Orte: src/data/frostzinnen.js. Aufbau in Schritten (FORTSCHRITT.md):
 *   Schritt 1  spielbarer Rohbau (Gelände, Weg, Wegpunkte, Lager, Truhen, Platzhalter-Arena)
 *   Schritt 3  Landschaft aus Blender (frostzinnen.glb), Schnee, Licht, Tiere (FrostDetail, FrostLife, Snow)
 *   Schritt 4  Kälte, Rutscheis, dünnes Seeeis (Cold.js, Werte: src/data/cold.js)
 *   Schritt 5  eigene Gegner: Schneebestie, Frostgeist, Frostbär, Splitterling (src/entities/frostAI.js)
 *   Schritt 6  Boss Gletscherherz im Gletschertempel (src/entities/IceBoss.js, src/systems/IceArena.js)
 *   Schritt 7  Bergposten (Hedda, Gunnar), Aufträge (src/data/quests.js), Tor im Eis mit Runensteinen (src/systems/IceGate.js)
 */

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
const PROGRESS = { key: 'frostzinnen', zones: FROST.zones, start: 4, end: ARENA.z, boss: ':ice_block:' };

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
  const inGorge = (x, z) => GORGES.some((g) => Math.abs(z - gorgeZ(g, x)) < g.top + 4)
    || (z < -195 && z > -280 && crevasseAt(x, z).d < 5);
  const free = (x, z) => busy.every((b) => Math.hypot(b.x - x, b.z - z) > b.r) && !onLake(x, z) && !inGorge(x, z)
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

/** Berghänge außerhalb des Spielfelds: steil und felsig, Richtung Gipfel höher */
function outerHeight(x, z, out, fbm, smooth) {
  if (out < -2) return 0;
  const k = smooth(-2, 16, out);
  const up = smooth(0, -330, z);                       // Richtung Gipfel höhere Wände
  const pass = 1 - smooth(10, 40, Math.abs(z + 166));  // Pass: enge Felswände
  const h = 4 + fbm(x * 0.05, z * 0.05) * 7 + up * 10 + pass * 6 + Math.abs(fbm(x * 0.12 + 3, z * 0.12)) * 3;
  // Gipfel: hinter einem Felsrand fällt der Berg steil ab – unten liegt das Wolkenmeer (FrostLife: Wolken)
  const summit = smooth(-332, -352, z);
  if (summit <= 0) return k * k * h;
  const rim = smooth(-2, 3, out) * (1 - smooth(3, 9, out)) * (1.2 + fbm(x * 0.2, z * 0.2) * 1.5);
  const drop = -smooth(4, 16, out) * 26;
  return k * k * h * (1 - summit) + (rim + drop) * summit;
}

const _snow = new THREE.Color(0xf2f4f6), _blue = new THREE.Color(0xc8d6e4), _meadow = new THREE.Color(FROST_LOOK.meadow),
  _rock = new THREE.Color(FROST_LOOK.rock), _ice = new THREE.Color(FROST_LOOK.ice),
  _rockDark = new THREE.Color(0x4a4a54), _deep = new THREE.Color(0x355a7a);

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
  const lake = lakeE(x, z);
  if (lake < 1.2) c.lerp(_ice, (1 - smooth(0.85, 1.2, lake)) * 0.8);
  if (lake < 0.95) c.lerp(_deep, 1 - smooth(0.4, 0.95, lake));            // Seegrund unter dem Eis: dunkel
  for (const g of GORGES) {                                                // Schluchtwände: dunkler Fels, unten Eis
    const d = Math.abs(z - gorgeZ(g, x));
    if (d < g.top + 0.6) c.lerp(_rockDark, (1 - smooth(g.top - 0.6, g.top + 0.6, d)) * 0.85);
    if (d < g.floor + 0.4) c.lerp(_deep, 0.6);
  }
  if (z < -195 && z > -280) {                                              // Gletscherspalten: tiefes Blau
    const cv = crevasseAt(x, z);
    if (cv.c && cv.open > 0) c.lerp(_deep, (1 - smooth(cv.c.w * cv.open * 0.4, cv.c.w * cv.open + 0.5, cv.d)) * 0.9);
  }
}

/**
 * Schluchten (Hängebrücken), Gletscherspalten und Seeeis begehbar bzw. gesperrt machen:
 * Ränder als Hindernisse, Brücken und Eisfläche als Laufflächen (world.walkways), kein Bewuchs darin.
 */
function gorgesAndIce(world) {
  const b = world.bounds, ob = world.obstacles;
  for (const g of GORGES) {
    const bx = pathX(g.z), L = 10, sag = 0.35;
    for (let x = b.minX - 3; x <= b.maxX + 3; x += 0.8) {
      const zc = gorgeZ(g, x);
      world.reserve(x, zc, g.top + 1.2);
      if (Math.abs(x - bx) < 1.5) continue;
      for (const s of [-1, 1]) ob.push({ x, z: zc + s * (g.top - 0.4), r: 0.55 });
    }
    for (let z = g.z - g.top - 0.4; z <= g.z + g.top + 0.4; z += 0.6) {
      for (const s of [-1, 1]) ob.push({ x: bx + s * 1.2, z, r: 0.35 });   // Geländer
    }
    world.floors.push((x, z) => {
      const lx = x - bx, lz = z - g.z;
      if (Math.abs(lx) > 0.95 || Math.abs(lz) > L / 2) return -Infinity;
      return -sag * (1 - (2 * lz / L) ** 2) + 0.02;
    });
  }
  for (const c of CREVASSES) {
    const len = Math.hypot(c.b.x - c.a.x, c.b.z - c.a.z);
    for (let d = 0; d <= len; d += 0.7) {
      const t = d / len, open = Math.min(1, Math.min(t, 1 - t) * 5);
      ob.push({ x: c.a.x + (c.b.x - c.a.x) * t, z: c.a.z + (c.b.z - c.a.z) * t, r: c.w * open + 0.35 });
    }
  }
  // Seeeis: die Figur steht wie überall auf Höhe 0 (die Mulde darunter ist der dunkle Seegrund, FrostLife: Eisfläche)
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
    ground: { ...FROST_LOOK.ground, mud: 0x4c5260 },   // mud: Bachbett (dunkler, nasser Fels)
    grassTints: FROST_LOOK.grassTints,
    music: 'mountain',              // ruhige Bergmusik (music.js)
    moods: true,                    // Lichtstimmungen je Zone (lighting.js: bergwiese … alpengluehen, schneesturm)
    moodAt: (x, z) => (stormAt(z) > 0.45 ? 'schneesturm' : null),
    backlight: 'winter',
    cloudShadow: { color: 0x4a64a0, opacity: 0.13 },   // Wolkenschatten auf Schnee: kühles Blau
    foreground: false,              // keine dunklen Ast-Silhouetten am Bildrand (wirken auf Schnee wie Löcher)            // tiefe Wintersonne hinter dem Bild: lange blaue Schatten zur Kamera hin
    ravine: FROST_DETAIL.brook,     // Bergbach mit Eisrändern (Terrain-Schlucht, flach und schräg)
    decor: 'density',
    decorDensity: { trees: 0, pines: 0, bushes: 0, flowers: 0, grass: 0, rocks: 0, fireflies: 0, mushrooms: 0 },
    pathX,
    pathEnd: ARENA.z,
    paths: FROST_PATHS,
    zoneAt: frostZoneAt,
    outerHeight,
    groundNoise: 0,
    groundTint,
    heightAdd: (x, z, smooth) => frostDip(x, z, smooth),   // Schluchten am Pass, Gletscherspalten, Seemulde
    clearings: () => [
      ...waypoints.map((w) => ({ x: w.x, z: w.z, r: 3 })),
      ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: 3.5 })),
      { x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, r: MOUNTAIN_POST.r },
      { x: ARENA.x, z: ARENA.z, r: ARENA.r + 1 },
    ],
    reserved: [
      ...FROST_LANDMARKS.filter((l) => l.r).map((l) => ({ x: l.x, z: l.z, r: l.r })),
      ...FROST_DETAIL.huts.map((h) => ({ x: h.x, z: h.z, r: 5 })),
      ...Object.values(FROST_RESCUE).map((r) => ({ x: r.x, z: r.z, r: 6 })),   // Rettungsorte frei (Lawine nicht hinter Tannen)
      { x: LAKE.x, z: LAKE.z, r: Math.max(LAKE.rx, LAKE.rz) + 2 },
      ...CREVASSES.flatMap((c) => [0, 0.25, 0.5, 0.75, 1].map((t) => ({ x: c.a.x + (c.b.x - c.a.x) * t, z: c.a.z + (c.b.z - c.a.z) * t, r: c.w + 1.6 }))),
    ],
  };

  return {
    scene,
    waypoints,
    camps: CAMPS,
    prepare: () => Promise.all([Models.load('frostzinnen'), Models.load('runensaeule'), Models.load('frostlife'), Models.load('frostorte'), Models.load('gletscherherz'), Models.load('gletscherarena'),
      ...['tier_schneehase', 'tier_fuchs', 'tier_murmeltier', 'tier_steinbock', 'tier_schneehuhn', 'tier_adler'].map((m) => Models.load(m))]),

    build(game, world) {
      // 1. Stimmungsorte: frostzinnen.glb (Almhütte, Heustadel, Wasserfall, Jagdhütte) und frostorte.glb (Rest)
      const lmA = placeLandmarks(world, [...FROST_LANDMARKS.filter((l) => !l.file), ...FROST_DETAIL.huts.map((h) => ({ ...h, r: 5 }))], 'frostzinnen');
      const lmB = placeLandmarks(world, FROST_LANDMARKS.filter((l) => l.file === 'frostorte')
        .map((l) => (l.id === 'fz_haengebruecke' ? { ...l, y: 0 } : l)), 'frostorte');
      const lm = { places: { ...lmA.places, ...lmB.places } };
      this.places = game.frostPlaces = lm.places;   // frostPlaces: für Tests (?debug)
      gorgesAndIce(world);
      // 2. Freiraum für Truhen, Lager, Wegpunkte; dann Tannen, Felsen, Bach, Zäune
      for (const c of FROST_CHESTS) world.reserve(c.x, c.z, 2.2);
      for (const c of CAMPS) world.reserve(c.x, c.z, 4);
      for (const w of waypoints) world.reserve(w.x, w.z, 3.5);
      world.reserve(ARENA.x, ARENA.z, ARENA.r + 2);
      // Gletschertempel: Feuerschalen an den vier Markierungen, Eiswand im Portal (bricht im Boss-Intro)
      const tempel = lm.places.fz_tempel;
      const v = new THREE.Vector3();
      // Runensteine genau auf die Sockel fx_runestone der Eishöhlen legen (Auftrag „Das Tor im Eis“)
      ICE_CAVES.forEach((c, i) => {
        const n = lm.places[c.id]?.marks?.fx_runestone?.[0];
        if (n) { n.getWorldPosition(v); Object.assign(FROST_SPOTS.runen[i], { x: v.x, z: v.z, ay: v.y }); }
      });
      world.arenaFires = (tempel?.marks.fx_bowl || []).map((n) => { n.getWorldPosition(v); return { x: v.x, y: v.y, z: v.z }; });
      const iceWall = tempel?.part.getObjectByName('eiswand') || null;
      const done = !!game.quest?.frostBossDefeated;
      if (iceWall && done) iceWall.visible = false;
      const detail = new FrostDetail(world);
      chunkInstances(detail.root, 56);
      world._collectCullables(); world.applyQuality();
      game.loot.placeForestChests(world, FROST_CHESTS);
      game.enemies.spawnCamps(world, CAMPS);
      world.camps = CAMPS;
      game._addPortal(scene.portal, 0x6fe0ff, ':home: Dorf', 'Reisen: Dorf Sonnental',
        () => game.travel('village', AREAS.village.arrive));
      if (!lm.places.fz_tempel) buildArena(world, ARENA.x, ARENA.z, ARENA.r);   // Platzhalter, falls frostorte.glb fehlt
      // 3. Wetter, Spuren, Tiere, Geräusche
      const life = game.frostLife = new FrostLife(game, world, detail, lm.places);
      world.tickers.push((dt) => life.update(dt));
      world.disposers.push(() => { life.dispose(); if (game.frostLife === life) game.frostLife = null; });
      // 4. Kälte, Rutscheis, dünnes Seeeis (src/data/cold.js)
      const cold = game.cold = new Cold(game, world, life);
      world.tickers.push((dt) => cold.update(dt));
      world.disposers.push(() => { cold.dispose(); if (game.cold === cold) game.cold = null; });
      this.zone = null;
      // 5. Boss-Kampf im Gletschertempel (src/entities/IceBoss.js): Säulen als Deckung, Feuerschalen wärmen
      const center = new THREE.Vector3(ARENA.x, 0, ARENA.z);
      const arena = new IceArena(world, center, game.effects, (n, v) => game.audio.play(n, v));
      world.tickers.push((dt) => arena.update(dt));
      world.disposers.push(() => arena.dispose());
      game.bossFight = { state: done ? 'done' : 'open', boss: null, area: 'frostzinnen', cfg: ICEBOSS, center, radius: ARENA.r,
        faintWp: 'fz_tempel', introKey: 'frostIntroSeen', doneKey: 'frostBossDefeated', arena, wall: iceWall };
      this.warned = false;
      // 6. Bergposten: Kommandantin Hedda (Aufträge, Kopfgeld) und Händler Gunnar (Pelzware, Tee)
      for (const n of FROST_POST_NPCS) game.spawnAreaNpc(n.id, n.icon, MOUNTAIN_POST.x + n.dx, MOUNTAIN_POST.z + n.dz, n.face);
      // 7. Tor im Eis vor dem Tempel: öffnet sich mit den drei Runensteinen (Hauptgeschichte „Das Tor im Eis“)
      this.gate = game.iceGate = new IceGate(game, world, lm.places.fz_tor, done);
      world.tickers.push((dt) => this.gate.update(dt));
      world.disposers.push(() => this.gate.dispose());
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
      // Vorwarnung auf der Tempeltreppe
      const bf = game.bossFight;
      if (bf?.state === 'open' && !this.warned && Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.r + 9) {
        this.warned = true;
        game.hud.showBanner(`${ICEBOSS.icon} Gletschertempel`, `${ICEBOSS.text.approach} Empfohlen ab Level ${ICEBOSS.recommended}.`, 3.2);
        game.audio.play('rumble');
        game.rig.shake(0.2);
      }
    },

    mapSymbols() {
      return [
        { x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, icon: ':sk_shield:', label: 'Bergposten' },
        { x: ICE_GATE.x, z: ICE_GATE.z, icon: this.gate?.open ? ':temple:' : ':lock:', label: this.gate?.open ? 'Tor im Eis (offen)' : 'Tor im Eis (zugefroren)' },
        ...ICE_CAVES.map((c) => ({ x: c.x, z: c.z, icon: ':cave:', label: c.name })),
        { x: LAKE.x, z: LAKE.z, icon: ':fishing:', label: 'Zugefrorener Bergsee' },
        { x: ARENA.x, z: ARENA.z, icon: ':ice_block:', label: 'Gletschertempel' },
      ];
    },
  };
}
