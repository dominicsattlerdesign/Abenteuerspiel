import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Models } from './Models.js';
import { ToonMaterial } from './Materials.js';
import { tuftGeometry, windMaterial } from './Vegetation.js';
import { instancePart } from './ForestDetail.js';
import { DESERT_DETAIL, riverbedZ } from '../data/desertDetail.js';
import { GLUTSAND, glutsandPathX as pathX, OASIS, TRADING_POST, GLUTSAND_LANDMARKS } from '../data/glutsand.js';
import { PALETTE as P } from '../data/palette.js';

/**
 * Lebendige Glutsand-Weiten – Pflanzen, Gelände und Spuren von Leben (großes Update A6, Werte in src/data/desertDetail.js).
 * Modelle aus desertlife.glb (blender/build_desertlife.py).
 *
 * Zwei Schritte im Szenen-Modul (src/areas/glutsand/index.js):
 *   1. planDesertLife(world)  – Orte für Weide, Zeltlager, Feuerstellen, Zaun, Präriehund-Kolonie suchen und freihalten
 *                               (vor den Kakteen, damit dort nichts wächst)
 *   2. new DesertDetail(world, plan) – alles aufstellen: Wüstenpflanzen, trockenes Gras, Windriffel, Wagenspuren,
 *                               Canyonwände, ausgetrocknetes Flussbett, üppige Oase, Zäune, Tränke, Windrad, Zelte …
 */
const rand = (a, b) => a + Math.random() * (b - a);
const B = { minX: -GLUTSAND.width / 2, maxX: GLUTSAND.width / 2, minZ: GLUTSAND.zMin, maxZ: GLUTSAND.zMax };

/** Freien Platz (Radius r) möglichst nahe bei (x, z) suchen: nicht auf dem Weg, nicht an Orten/Lagern/Truhen */
function findFree(world, x, z, r) {
  const T = world.terrain;
  for (let ring = 0; ring < 14; ring++) {
    const n = ring ? 10 : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + ring, d = ring * 1.5;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (world._insideDist(px, pz) < r + 1) continue;
      if (T.pathDist(px, pz) < r + 1.5) continue;
      if ((world.reserved || []).some((q) => Math.hypot(q.x - px, q.z - pz) < q.r + r)) continue;
      if (world.obstacles.some((o) => Math.hypot(o.x - px, o.z - pz) < o.r + r)) continue;
      return { x: px, z: pz };
    }
  }
  return null;
}

/** Schritt 1: Plätze für die Spuren von Leben festlegen und freihalten */
export function planDesertLife(world) {
  const L = DESERT_DETAIL.life, plan = {};
  const side = (q) => ({ x: pathX(q.z) + q.side * q.dist, z: q.z });
  const take = (name, x, z, r) => { const s = findFree(world, x, z, r); if (s) { world.reserve(s.x, s.z, r); plan[name] = s; } return s; };
  take('ranch', TRADING_POST.x + L.ranch.dx, TRADING_POST.z + L.ranch.dz, 6.5);
  const t = side(L.tents); take('tents', t.x, t.z, 5.5);
  plan.fires = L.fires.map((q, i) => { const s = side(q); return take('fire' + i, s.x, s.z, 1.6); }).filter(Boolean);
  plan.wheels = L.wheels.map((q, i) => { const s = side(q); return take('wheel' + i, s.x, s.z, 1); }).filter(Boolean);
  const c = side(L.colony); take('colony', c.x, c.z, L.colony.r + 1);
  // Zaun quer durch die Steppe: Felder einzeln, Lücken wo etwas im Weg ist
  const F = L.fenceLine, x0 = pathX(F.z) + F.side * F.from;
  plan.fence = [];
  for (let d = 0; d < F.length; d += 3.1) {
    const x = x0 + F.side * d, z = F.z + Math.sin(d * 0.15) * 1.2;
    if (Math.random() < 0.18) continue;   // umgefallene Felder → Lücken
    if (world.terrain.pathDist(x, z) < 2 || world._nearReserved(x, z) || world._insideDist(x, z) < 2) continue;
    const dz = Math.cos(d * 0.15) * 0.18;   // Richtung des Zauns (Modell liegt entlang x)
    plan.fence.push({ x, z, ry: Math.atan2(-dz, F.side) });
    world.reserve(x, z, 1.6);
  }
  return plan;
}

export class DesertDetail {
  constructor(world, plan) {
    this.world = world;
    this.T = world.terrain;
    this.D = DESERT_DETAIL;
    this.plan = plan || {};
    this.root = new THREE.Group();
    this.root.name = 'desertDetail';
    world.root.add(this.root);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    this.rockSpots = [];    // Eidechsen sonnen sich hier (DesertLife)
    this.burrows = [];      // Präriehund-Baue
    this.tents = [];        // flatternde Planen
    this.windmills = [];    // drehende Räder
    this.drifts = [];
    if (!Models.has('desertlife')) return;
    this._cover();
    this._grass();
    this._ripples();
    this._ruts();
    this._canyon();
    this._riverbed();
    this._oasis();
    this._life();
    this._driftsAtPlaces();
  }

  // --- Helfer ---------------------------------------------------------------------
  _matrix(x, y, z, s, ry = Math.random() * 6.28, sy = s, rx = 0, rz = 0) {
    return this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e.set(rx, ry, rz)), this._s.set(s, sy, s)).clone();
  }

  _instanced(part, mats, opts = {}) { return instancePart(this.root, 'desertlife', part, mats, { prefix: 'dl', ...opts }); }

  _obstacle(x, z, r) { if (this.world._insideDist(x, z) > 0.5) this.world.obstacles.push({ x, z, r }); }

  /** Zufälliger Punkt in einer Zone (etwas über den Rand hinaus, damit der Rand nicht leer wirkt) */
  _spot(zn, pad, reserved = true) {
    for (let i = 0; i < 20; i++) {
      const x = rand(B.minX - 5, B.maxX + 5), z = rand(zn.to, zn.from);
      if (this.T.pathDist(x, z) < pad || this.T.isWet(x, z, 0.4)) continue;
      if (reserved && this.world._nearReserved(x, z)) continue;
      return { x, z, y: this.world.heightAt(x, z) };
    }
    return null;
  }

  /** Ein Modell-Teil einzeln (für bewegliche Teile: Windrad, Zeltplane) */
  _single(part, x, z, ry, s = 1) {
    const o = Models.part('desertlife', part);
    if (!o) return null;
    o.position.set(x, this.world.heightAt(x, z) - 0.03, z);
    o.rotation.y = ry; o.scale.setScalar(s);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.root.add(o);
    return o;
  }

  // --- Wüstenpflanzen ---------------------------------------------------------------
  _cover() {
    const per = {};
    for (const zn of GLUTSAND.zones) {
      const area100 = (GLUTSAND.width + 10) * (zn.from - zn.to) / 100;
      for (const [kind, dens] of Object.entries(this.D.cover[zn.id] || {})) {
        const C = this.D.plants[kind];
        (per[kind] ||= []);
        for (let i = 0, n = Math.round(dens * area100); i < n; i++) {
          const p = this._spot(zn, C.r ? 2.2 : 0.7);
          if (!p) continue;
          if (C.r && this.world.obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + C.r + 0.5)) continue;
          const s = rand(...C.scale);
          per[kind].push(this._matrix(p.x, p.y - 0.03, p.z, s));
          if (C.r) this._obstacle(p.x, p.z, C.r * s);
          if (kind === 'pebbles' && Math.random() < 0.4) this.rockSpots.push(p);
        }
      }
    }
    for (const [kind, mats] of Object.entries(per)) {
      const C = this.D.plants[kind];
      this._instanced(C.part || kind, mats, { shadow: !!C.r || kind === 'sage', thin: !C.r, tier: C.tier > 1 ? C.tier : 0, sway: C.sway });
    }
    // Felsen der Kakteen-Steppe (Hindernisse aus der Pflanzen-Sammlung) sind auch Sonnenplätze
    for (const o of this.world.obstacles) if (o.r > 0.5 && this.rockSpots.length < 220) this.rockSpots.push({ x: o.x, z: o.z, y: 0, r: o.r });
  }

  // --- deutlich mehr trockenes Gras (wiegt im Wind, weicht Figuren aus) ---------------------------------------
  _grass() {
    const G = this.D.grass, tints = [P.dryGrass, 0xb8a064, 0xd0bc84, 0xa89a5a, 0xc0a868, 0x9e9058];
    const mats = [[], []];
    for (const zn of GLUTSAND.zones) {
      const n = Math.round((G[zn.id] || 0) * (GLUTSAND.width + 10) * (zn.from - zn.to) / 100);
      for (let i = 0; i < n; i++) {
        const tall = Math.random() < G.tall;
        const p = this._spot(zn, tall ? 1 : 0.2, false);
        if (!p) continue;
        // in Büscheln: um den Punkt herum 1–3 Halme
        const s = rand(0.75, 1.25), sy = tall ? s * rand(...G.tallScale) : s;
        mats[tall ? 1 : 0].push(this._matrix(p.x, p.y - 0.02, p.z, s, Math.random() * 6.28, sy, rand(-0.12, 0.12), rand(-0.12, 0.12)));
      }
    }
    const c = new THREE.Color();
    this.grassMeshes = mats.map((list, tall) => {
      const mesh = new THREE.InstancedMesh(tuftGeometry(), windMaterial({ vertexColors: true }, tall ? 0.22 : 0.15), Math.max(1, list.length));
      list.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHex(tints[(i * 7) % tints.length])); });
      mesh.count = list.length;
      mesh.receiveShadow = true;
      mesh.userData.thin = true; mesh.userData.cull = 'grass';
      if (tall) mesh.userData.tier = 2;
      mesh.name = tall ? 'dl_tallgrass' : 'dl_grass';
      mesh.computeBoundingSphere();
      this.root.add(mesh);
      return mesh;
    });
  }

  // --- Windriffel im Dünenmeer: flache, leicht gebogene Sandrippen -------------------------------------------------
  _ripples() {
    const R = this.D.ripples;
    const parts = [];
    for (let k = 0; k < 7; k++) {   // ein Feld: 7 parallele Rippen, je ~3 m lang, gebogen
      const g = new THREE.PlaneGeometry(3.2, 0.13, 8, 1).rotateX(-Math.PI / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + k * 0.42 + Math.sin(pos.getX(i) * 0.9 + k * 0.5) * 0.18);
      parts.push(g);
    }
    const geo = mergeGeometries(parts).translate(0, 0.02, -1.3);
    parts.forEach((g) => g.dispose());
    const mat = new ToonMaterial({ color: new THREE.Color(P.sandDark).lerp(new THREE.Color(P.sand), 0.35), polygonOffset: true, polygonOffsetFactor: -2 });
    const zn = { from: R.zone.from, to: R.zone.to };
    const n = Math.round(R.perArea * (GLUTSAND.width + 10) * (zn.from - zn.to) / 100);
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const p = this._spot(zn, 1.2, true);
      if (!p) continue;
      // quer zum Wind (Wind weht nach +x): Rippen laufen in z-Richtung → um 90° gedreht, etwas zufällig
      mesh.setMatrixAt(k++, this._matrix(p.x, p.y, p.z, rand(0.8, 1.4), Math.PI / 2 + rand(-0.25, 0.25), 1));
    }
    mesh.count = k;
    mesh.receiveShadow = true;
    mesh.userData.thin = true; mesh.userData.cull = 'grass'; mesh.userData.tier = 2;
    mesh.name = 'dl_ripples';
    mesh.computeBoundingSphere();
    this.root.add(mesh);
  }

  // --- Wagenspuren: zwei dunklere Rillen im Hauptweg ------------------------------------------------------------
  _ruts() {
    const R = this.D.ruts, mats = [];
    for (let z = GLUTSAND.zMax - 2; z > GLUTSAND.arena.z + GLUTSAND.arena.radius + 4; z -= R.every) {
      const x = pathX(z), dx = (pathX(z - 0.5) - pathX(z + 0.5));
      const ry = Math.atan2(dx, -1) + Math.PI;
      for (const s of [-1, 1]) {
        if (Math.random() < 0.12) continue;   // stellenweise verweht
        const ox = Math.cos(ry) * R.offset * s, oz = -Math.sin(ry) * R.offset * s;
        mats.push(this._matrix(x + ox, this.world.heightAt(x + ox, z + oz) + 0.012, z + oz, 1, ry, 1));
      }
    }
    const geo = new THREE.PlaneGeometry(R.width, R.every * 1.05).rotateX(-Math.PI / 2);
    const mat = new ToonMaterial({ color: new THREE.Color(0x9a7250).lerp(new THREE.Color(0x8a6444), 0.5), transparent: true, opacity: 0.38,
      polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false });
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = true;
    mesh.userData.cull = 'grass';
    mesh.name = 'dl_ruts';
    mesh.computeBoundingSphere();
    this.root.add(mesh);
  }

  // --- Geierschlucht: geschichtete Canyonwände links und rechts -----------------------------------------------
  _canyon() {
    const C = this.D.canyon, mats = [];
    for (const side of [-1, 1]) {
      for (let z = C.from; z > C.to; ) {
        const s = rand(...C.scale);
        const x = pathX(z) + side * rand(...C.dist);
        z -= 3.6 * s;
        // Tafelberge dürfen überlappen (bilden zusammen die Schlucht); Lager, Truhen, Wegsteine, Ruinen bleiben frei
        if ((this.world.reserved || []).some((q) => q.r < 7.5 && Math.hypot(q.x - x, q.z - z) < q.r + 2.5) || this.world._insideDist(x, z) < -6) continue;
        // Wandstück: lange Seite entlang z, Front zur Wegmitte
        const ry = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        mats.push(this._matrix(x, this.world.heightAt(x, z) - 0.2, z, s, ry + rand(-0.12, 0.12), s * rand(0.9, 1.25)));
        for (let k = -2; k <= 2; k++) this._obstacle(x + side * 1.1 * s, z + k * 0.9 * s, 1.0 * s);   // Wand reicht vom Fuß nach außen
        this.rockSpots.push({ x: x - side * 1.0 * s, z, y: 0, r: 0.2 });
      }
    }
    this._instanced('canyon_wall', mats, { shadow: true });
  }

  // --- Ausgetrocknetes Flussbett mit Lehmschollen (Risse dazwischen) ----------------------------------------------
  _riverbed() {
    const R = this.D.riverbed, plates = [], pebbles = [];
    for (let x = R.fromX; x < R.toX; x += 0.78) {
      const zc = riverbedZ(x);
      for (let w = -R.half; w <= R.half; w += 0.78) {
        const px = x + rand(-0.12, 0.12), pz = zc + w + rand(-0.12, 0.12);
        if (this.T.pathDist(px, pz) < 1.1 || this.world._nearReserved(px, pz)) continue;
        const edge = Math.abs(w) / R.half;
        if (edge > 0.75 && Math.random() < 0.5) continue;   // ausgefranste Ränder
        plates.push(this._matrix(px, this.world.heightAt(px, pz) - 0.03, pz, rand(0.85, 1.05) * (1 - edge * 0.25), Math.random() * 6.28, rand(0.7, 1.2)));
      }
      if (Math.random() < 0.3) pebbles.push(this._matrix(x, this.world.heightAt(x, zc), zc + rand(-R.half, R.half), rand(0.8, 1.3)));
    }
    this._instanced('mud_plate', plates, { receive: true });
    this._instanced('pebbles', pebbles, {});
  }

  // --- Oase: Rohrkolben am Ufer, üppige Blattbüsche, grünes Gras ---------------------------------------------------
  _oasis() {
    const O = this.D.oasis, lm = GLUTSAND_LANDMARKS.find((l) => l.id === 'gs_oase'), rot = lm?.rot || 0;
    const toWorld = (lx, ly) => {   // Blender (x, y) → three (x, −y), dann um rot gedreht
      const x = lx, z = -ly;
      return { x: OASIS.x + x * Math.cos(rot) + z * Math.sin(rot), z: OASIS.z - x * Math.sin(rot) + z * Math.cos(rot) };
    };
    const cat = [], lush = [], grass = [];
    for (let i = 0; i < O.cattails; i++) {
      const a = (i / O.cattails) * Math.PI * 2 + rand(-0.1, 0.1), d = rand(0.98, 1.2);
      const p = toWorld(Math.cos(a) * O.rx * d, Math.sin(a) * O.ry * d);
      if (this.T.pathDist(p.x, p.z) < 1) continue;
      cat.push(this._matrix(p.x, this.world.heightAt(p.x, p.z) - 0.05, p.z, rand(0.8, 1.2)));
    }
    for (let i = 0; i < O.lush; i++) {
      const a = rand(0, Math.PI * 2), d = rand(1.45, 2.1);
      const p = toWorld(Math.cos(a) * O.rx * d, Math.sin(a) * O.ry * d);
      if (this.T.pathDist(p.x, p.z) < 1.2) continue;
      lush.push(this._matrix(p.x, this.world.heightAt(p.x, p.z) - 0.05, p.z, rand(0.8, 1.3)));
    }
    for (let i = 0; i < O.grass; i++) {
      const a = rand(0, Math.PI * 2), d = rand(1.25, 3.2);
      const p = toWorld(Math.cos(a) * O.rx * d, Math.sin(a) * O.ry * d);
      if (this.T.pathDist(p.x, p.z) < 0.5) continue;
      grass.push(this._matrix(p.x, this.world.heightAt(p.x, p.z) - 0.02, p.z, rand(0.9, 1.4), Math.random() * 6.28, rand(1.1, 1.8)));
    }
    this._instanced('cattail', cat, { sway: 0.12 });
    this._instanced('lush', lush, { shadow: true, sway: 0.06 });
    const c = new THREE.Color(), greens = [0x6f9a4a, 0x7fa856, 0x5f8f4a, 0x88a860];
    const mesh = new THREE.InstancedMesh(tuftGeometry(), windMaterial({ vertexColors: true }, 0.16), grass.length);
    grass.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHex(greens[i % greens.length])); });
    mesh.receiveShadow = true; mesh.userData.cull = 'grass'; mesh.name = 'dl_oasisgrass';
    mesh.computeBoundingSphere();
    this.root.add(mesh);
  }

  // --- Spuren von Leben ---------------------------------------------------------------------------------------------
  _life() {
    const plan = this.plan, fences = [], troughs = [], fires = [], wheels = [], burrows = [];
    // Weide beim Handelsposten: Zaun-Rechteck mit Tor, Tränke, Windrad
    if (plan.ranch) {
      const { x, z } = plan.ranch, w = 4.65;
      for (const [fx, fz, ry] of [[-3.1, -w, 0], [0, -w, 0], [3.1, -w, 0], [-3.1, w, 0], [3.1, w, 0],
        [-w, -3.1, Math.PI / 2], [-w, 0, Math.PI / 2], [-w, 3.1, Math.PI / 2], [w, -3.1, Math.PI / 2], [w, 3.1, Math.PI / 2]]) {
        fences.push(this._matrix(x + fx, this.world.heightAt(x + fx, z + fz), z + fz, 1, ry + rand(-0.04, 0.04), 1));
        for (let k = -1; k <= 1; k++) this._obstacle(x + fx + (ry ? 0 : k * 1.2), z + fz + (ry ? k * 1.2 : 0), 0.4);
      }
      troughs.push(this._matrix(x - 1.2, this.world.heightAt(x, z), z + 1, 1, 0.2, 1));
      this._obstacle(x - 1.2, z + 1, 0.9);
      const wm = this._single('windmill', x + 2.2, z - 2, 0.6);
      if (wm) { this.windmills.push({ o: wm, rotor: wm.getObjectByName('windmill_rotor'), x: x + 2.2, z: z - 2 }); this._obstacle(x + 2.2, z - 2, 1.0); }
      this.drifts.push({ x: x + w + 0.6, z, s: 1.1 }, { x: x - w + 0.6, z: z + 2, s: 0.9 });
    }
    // Zelte im Halbkreis um eine Feuerstelle
    if (plan.tents) {
      const { x, z } = plan.tents;
      fires.push(this._matrix(x, this.world.heightAt(x, z), z, 1, 0, 1));
      this.campfires = [{ x, z }];
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.95, d = 3.4;
        const tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
        const ry = Math.atan2(x - tx, z - tz) + Math.PI, s = rand(0.9, 1.1);
        const t = this._single('tent', tx, tz, ry, s);
        if (t) {
          this.tents.push({ o: t, flap: t.getObjectByName('tent_flap'), x: tx, z: tz, ph: Math.random() * 6 });
          // längliches Zelt (2,4 m): zwei Kreise entlang der Firstlinie
          for (const k of [-0.65, 0.65]) this._obstacle(tx + Math.sin(ry) * k * s, tz + Math.cos(ry) * k * s, 1.05 * s);
        }
        this.drifts.push({ x: tx + 1.2, z: tz + 0.6, s: 0.6 });
      }
      wheels.push(this._matrix(x + 2.6, this.world.heightAt(x, z) + 0.2, z + 2, 1, 0.4, 1));
    }
    for (const f of plan.fires || []) fires.push(this._matrix(f.x, this.world.heightAt(f.x, f.z), f.z, 1, Math.random() * 6, 1));
    for (const w of plan.wheels || []) wheels.push(this._matrix(w.x, this.world.heightAt(w.x, w.z) + 0.15, w.z, 1, Math.random() * 6, 1, rand(-0.2, 0.2), rand(-0.1, 0.1)));
    for (const f of plan.fence || []) {
      fences.push(this._matrix(f.x, this.world.heightAt(f.x, f.z), f.z, 1, f.ry, 1, 0, Math.random() < 0.25 ? rand(-0.25, 0.25) : 0));
      this._obstacle(f.x, f.z, 0.35);
      if (Math.random() < 0.5) this.drifts.push({ x: f.x + 0.4, z: f.z + 0.6, s: 0.6 });
    }
    // Präriehund-Kolonie: Baue im Kreis
    if (plan.colony) {
      const C = this.D.life.colony;
      for (let i = 0; i < C.burrows; i++) {
        const a = (i / C.burrows) * Math.PI * 2 + rand(-0.3, 0.3), d = rand(1, C.r);
        const bx = plan.colony.x + Math.cos(a) * d, bz = plan.colony.z + Math.sin(a) * d;
        burrows.push(this._matrix(bx, this.world.heightAt(bx, bz), bz, rand(0.9, 1.1), Math.random() * 6, 1));
        this.burrows.push({ x: bx, z: bz });
      }
    }
    this._instanced('fence', fences, { shadow: true });
    this._instanced('trough', troughs, { shadow: true });
    this._instanced('campfire', fires, {});
    this._instanced('wagon_wheel', wheels, { shadow: true });
    this._instanced('burrow', burrows, {});
    this.campfires = [...(this.campfires || []), ...(plan.fires || [])];
  }

  /** Sandverwehungen an Ruinen, Zäunen, Zelten (Windseite) */
  _driftsAtPlaces() {
    const n = this.D.life.drifts, mats = [];
    for (const l of GLUTSAND_LANDMARKS) {
      if (!/ruine|tempel|handelsposten/.test(l.id)) continue;
      for (let i = 0; i < n; i++) {
        const a = rand(-0.9, 0.9), d = (l.r || 5) * rand(0.75, 1.0);
        this.drifts.push({ x: l.x + Math.cos(a) * d, z: l.z + Math.sin(a) * d, s: rand(0.9, 1.4), ry: a });
      }
    }
    for (const d of this.drifts) {
      if (this.T.pathDist(d.x, d.z) < 1) continue;
      // steile Seite (−Y im Modell → +z) zum Hindernis, flach auslaufend in Windrichtung (+x)
      mats.push(this._matrix(d.x, this.world.heightAt(d.x, d.z), d.z, d.s, (d.ry ?? 0) + Math.PI / 2 + rand(-0.3, 0.3), d.s));
    }
    this._instanced('drift', mats, { receive: true });
  }
}
