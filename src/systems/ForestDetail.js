import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Models } from './Models.js';
import { Trees } from './Trees.js';
import { tuftGeometry, windMaterial, swayMaterial } from './Vegetation.js';
import { FOREST_DETAIL } from '../data/forestDetail.js';
import { PALETTE as P } from '../data/palette.js';
import { smooth } from './Terrain.js';
import { PLACEMENT } from '../data/areas.js';

/**
 * Lebendiger Funkelwald – Pflanzen, Wegränder, Schlucht (großes Update A3/A4, Werte in src/data/forestDetail.js).
 * Läuft nach dem Aufbau der Welt (World) im Szenen-Modul des Funkelwalds; Modelle aus forestlife.glb.
 *  - Bodendecker (Farne, Moos, Klee, Laub, Zweige), Unterholz (Beerensträucher, Stümpfe, Totholz, Felsen)
 *  - alte knorrige, junge, tote Bäume und Urwaldriesen (mit hängendem Moos; Tafeln in der Ferne wie alle Bäume)
 *  - Wegränder ohne harte Kante: Gras und Klee wachsen in den Weg, Steine am Rand, Wurzeln quer über den Weg
 *  - Schlucht: Felswände, Steine und Schilf am Bach, Trittsteine, umgestürzter Baum als Brücke
 */
/**
 * Ein Blender-Teil (Modell-Datei `key`) vielfach als InstancedMesh, je Material eins.
 * opts: thin (je Grafikstufe ausdünnen), cull ('grass' | 'view'), shadow, receive, tier (Bodendecker-Stufe),
 *       sway (Stärke im Wind wiegen, 0 = steif), prefix (Name), dynamic
 */
export function instancePart(root, key, part, mats, opts = {}) {
  if (!mats.length) return [];
  const parts = Models.partGeometries(key, part);
  if (!parts) return [];
  const out = [];
  for (const { material, geos } of parts) {
    const geo = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))) || geos[0];
    const mesh = new THREE.InstancedMesh(geo, opts.sway ? swayMaterial(material, opts.sway) : material, mats.length);
    mats.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !!opts.shadow;
    mesh.receiveShadow = opts.receive ?? true;
    mesh.name = `${opts.prefix || key}_${part}`;
    if (opts.thin) mesh.userData.thin = true;
    if (opts.tier) mesh.userData.tier = opts.tier;   // ab welcher Bodendecker-Stufe sichtbar (graphics.js → detailTier)
    if (opts.dynamic) mesh.userData.dynamic = true;
    mesh.userData.cull = opts.cull || (opts.thin ? 'grass' : 'view');
    mesh.computeBoundingSphere();
    root.add(mesh);
    out.push(mesh);
  }
  return out;
}

export class ForestDetail {
  constructor(world) {
    this.world = world;
    this.T = world.terrain;
    this.D = FOREST_DETAIL;
    this.root = new THREE.Group();
    this.root.name = 'forestDetail';
    world.root.add(this.root);
    const b = world.bounds, R = this.D.region;
    this.box = { minX: b.minX, maxX: b.maxX, maxZ: Math.min(b.maxZ, R.zFrom), minZ: Math.max(b.minZ, R.zTo) };
    this.area100 = ((this.box.maxX - this.box.minX) * (this.box.maxZ - this.box.minZ)) / 100;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    this.twigSpots = [];   // für Knack-Geräusche (ForestLife)
    this.treeSpots = [];   // für Eichhörnchen
    if (!Models.has('forestlife')) return;
    this._cover();
    this._trees();
    this._grass();
    this._pathEdges();
    if (this.T.ravine) this._ravine();
  }

  // --- Helfer ---------------------------------------------------------------------
  _rand(a, b) { return a + Math.random() * (b - a); }

  /** Zufälliger Punkt im Testbereich (abseits Weg, Schlucht, Lichtungen, Stimmungsorte) */
  _spot(pathPad = 0.6, reserved = true, edgeOnly = false, clearR = 0, gap = PLACEMENT.gap) {
    const B = this.box;
    for (let i = 0; i < 25; i++) {
      const x = this._rand(B.minX - (edgeOnly ? 8 : 1), B.maxX + (edgeOnly ? 8 : 1)), z = this._rand(B.minZ, B.maxZ);
      if (edgeOnly && this.world._insideDist(x, z) > 2) continue;
      if (this.T.pathDist(x, z) < pathPad || this.T.isWet(x, z, 0.3)) continue;
      if (reserved && this.world._nearReserved(x, z)) continue;
      if (clearR > 0 && !this.world.isClear(x, z, clearR, gap)) continue;   // Abstand zu Bäumen, Felsen, Stämmen …
      return { x, z, y: this.T.heightAt(x, z) };
    }
    return null;
  }

  _matrix(x, y, z, s, ry = Math.random() * 6.28, sy = s, rx = 0, rz = 0) {
    return this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e.set(rx, ry, rz)), this._s.set(s, sy, s)).clone();
  }

  /** Ein Blender-Teil vielfach als InstancedMesh (siehe instancePart) */
  _instanced(part, mats, opts = {}) {
    return instancePart(this.root, 'forestlife', part, mats, { prefix: 'fl', ...opts });
  }

  _obstacle(x, z, r) { if (this.world._insideDist(x, z) > 0.5) this.world.obstacles.push({ x, z, r }); }

  // --- Bodendecker + Unterholz ------------------------------------------------------
  _cover() {
    const C = this.D.cover, n = (k) => Math.round(C[k] * this.area100);
    const small = { fern: [0.8, 1.5], moss_pad: [0.7, 1.4], clover: [0.8, 1.3], leaf_litter: [0.8, 1.6], twigs: [0.8, 1.2] };
    // in natürlichen Gruppen (Farnflecken, Moosinseln, Laubhaufen), nicht gleichmäßig verstreut
    const groupSize = { fern: 6, moss_pad: 3, clover: 5, leaf_litter: 4, twigs: 1 };
    const tier = { fern: 1, moss_pad: 2, clover: 2, leaf_litter: 3, twigs: 3 };
    for (const [part, [s0, s1]] of Object.entries(small)) {
      const mats = [], pad = part === 'fern' ? 0.5 : 0.1, total = n(part);
      while (mats.length < total) {
        const c = this._spot(pad, false);
        if (!c) break;
        const k = Math.max(1, Math.round(groupSize[part] * this._rand(0.5, 1.5)));
        for (let j = 0; j < k && mats.length < total; j++) {
          const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (1 + groupSize[part] * 0.3);
          const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
          if (this.T.pathDist(x, z) < pad || this.T.isWet(x, z, 0.3)) continue;
          const p = { x, z, y: this.T.heightAt(x, z) };
          mats.push(this._matrix(p.x, p.y - 0.02, p.z, this._rand(s0, s1) * (1.15 - r * 0.08)));
          if (part === 'twigs') this.twigSpots.push(p);
        }
      }
      this._instanced(part, mats, { thin: true, tier: tier[part], sway: part === 'fern' ? 0.06 : 0 }   // flache Bodendecker: kein eigener Schatten (spart Draw Calls)
);
    }
    // Unterholz: blockiert den Weg teilweise → Hindernisse, nicht ausgedünnt
    const big = { berry_shrub: [0.9, 1.4, 0.55], stump: [0.8, 1.3, 0.45], log_moss: [0.8, 1.1, 0], rock_moss: [0.6, 1.3, 0.9] };
    for (const [part, [s0, s1, r]] of Object.entries(big)) {
      const mats = [];
      for (let i = 0; i < n(part); i++) {
        const s = this._rand(s0, s1), ry = Math.random() * 6.28;
        const p = this._spot(1.4, true, false, part === 'log_moss' ? 2.2 * s : Math.max(r, 0.5) * s);
        if (!p) continue;
        mats.push(this._matrix(p.x, p.y - 0.05, p.z, s, ry));
        if (part === 'log_moss') {   // liegender Stamm: Kette aus Kreisen
          for (let k = -2; k <= 2; k++) this._obstacle(p.x + Math.cos(ry) * k * 0.85 * s, p.z - Math.sin(ry) * k * 0.85 * s, 0.45 * s);
        } else this._obstacle(p.x, p.z, r * s);
      }
      this._instanced(part, mats, { shadow: true, sway: part === 'berry_shrub' ? 0.04 : 0 });
    }
  }

  // --- Bäume --------------------------------------------------------------------------
  _trees() {
    const W = this.world, T = this.trees = new Trees(this.root, 'forestlife');
    T.lights = { hemi: W.hemi, sun: W.sun, key: `${W.areaId}_fl`, offset: W.sunOffset };
    const D = this.D.trees, n = (k) => Math.round(D[k] * this.area100);
    const crowns = (z) => W.zoneAt(z).crowns;
    const place = (v, count, s0, s1, r, opts = {}) => {
      for (let i = 0; i < count; i++) {
        const s = this._rand(s0, s1);
        const p = this._spot(opts.edge ? 2 : 2.2, true, !!opts.edge, (opts.trunk || 0.4) * s, PLACEMENT.treeGap);
        if (!p) continue;
        const inside = W._insideDist(p.x, p.z) > 0.5;
        const cols = crowns(p.z);
        T.add(v, p.x, p.y - 0.05, p.z, s, Math.random() * 6.28, cols[i % cols.length], inside, r * s);
        if (inside) { W.obstacles.push({ x: p.x, z: p.z, r: (opts.trunk || 0.4) * s }); this.treeSpots.push({ x: p.x, z: p.z, s, v }); }
      }
    };
    place('tree_old', n('tree_old'), 0.85, 1.2, 2.2, { trunk: 0.6 });
    place('tree_young', n('tree_young'), 0.8, 1.3, 0.8, { trunk: 0.12 });
    place('dead_tree', n('dead_tree'), 0.8, 1.2, 1.2, { trunk: 0.3 });
    place('tree_giant', n('tree_giant'), 0.9, 1.15, 3.5, { edge: true, trunk: 1.2 });
    T.build();
    W.registerTrees(T);
  }

  // --- Gras: mehr, verschiedene Höhen ---------------------------------------------------
  _grass() {
    const G = this.D.grass, tints = [P.grass, P.grassLight, 0x7a944a, P.grass, 0x8a9a56, 0x6f8a4a];
    const make = (count, tall) => {
      const mesh = new THREE.InstancedMesh(tuftGeometry(), windMaterial({ vertexColors: true }, tall ? 0.2 : 0.14), count);
      const c = new THREE.Color();
      let k = 0;
      for (let i = 0; i < count; i++) {
        const p = this._spot(tall ? 0.9 : 0.05, false);
        if (!p) continue;
        const s = this._rand(0.75, 1.3), sy = tall ? s * this._rand(...G.tallScale) : s;
        mesh.setMatrixAt(k, this._matrix(p.x, p.y - 0.02, p.z, s, Math.random() * 6.28, sy, this._rand(-0.12, 0.12), this._rand(-0.12, 0.12)));
        mesh.setColorAt(k++, c.setHex(tall ? [0x8a9a56, 0x9aa060, 0x7a8a4a][i % 3] : tints[i % tints.length]));
      }
      mesh.count = k;
      mesh.receiveShadow = true;
      mesh.userData.thin = true; mesh.userData.cull = 'grass';
      mesh.name = tall ? 'fl_tallgrass' : 'fl_grass';
      if (tall) mesh.userData.tier = 2;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
      return mesh;
    };
    this.grassMeshes = [make(Math.round(G.extra * this.area100), false), make(Math.round(G.tall * this.area100), true)];
  }

  // --- Wegränder ------------------------------------------------------------------------
  _pathEdges() {
    const E = this.D.pathEdge, B = this.box, len = B.maxZ - B.minZ;
    // Punkt im Randstreifen [lo, hi] (pathDist), häufiger nach außen hin
    const band = (lo, hi) => {
      for (let i = 0; i < 40; i++) {
        const x = this._rand(B.minX, B.maxX), z = this._rand(B.minZ, B.maxZ);
        const d = this.T.pathDist(x, z);
        if (d < lo || d > hi || this.T.isWet(x, z, 0.2) || this.world._nearReserved(x, z)) continue;
        if (Math.random() > 0.25 + 0.75 * (d - lo) / (hi - lo)) continue;
        return { x, z, y: this.T.heightAt(x, z) };
      }
      return null;
    };
    // Gras im Weg (kleiner, zertreten)
    const tufts = Math.round(E.tufts * len / 10 * 2);
    const mesh = new THREE.InstancedMesh(tuftGeometry(), windMaterial({ vertexColors: true }, 0.14), tufts);
    const c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < tufts; i++) {
      const p = band(-E.into, 0.4);
      if (!p) continue;
      const s = this._rand(0.5, 1.0) * (0.6 + 0.4 * smooth(-E.into, 0.4, this.T.pathDist(p.x, p.z)));
      mesh.setMatrixAt(k, this._matrix(p.x, p.y - 0.02, p.z, s));
      mesh.setColorAt(k++, c.setHex([0x8a9a56, P.grass, 0x9aa060, 0x7a944a][i % 4]));
    }
    mesh.count = k; mesh.receiveShadow = true;
    mesh.userData.thin = true; mesh.userData.cull = 'grass'; mesh.name = 'fl_edgegrass';
    mesh.computeBoundingSphere();
    this.root.add(mesh);
    this.grassMeshes.push(mesh);
    const list = (count, lo, hi, s0, s1) => {
      const mats = [];
      for (let i = 0; i < count; i++) { const p = band(lo, hi); if (p) mats.push(this._matrix(p.x, p.y - 0.02, p.z, this._rand(s0, s1))); }
      return mats;
    };
    this._instanced('clover', list(Math.round(E.clover * len / 10 * 2), -0.5, 0.6, 0.7, 1.2), { thin: true, tier: 2 });
    this._instanced('path_stone', list(Math.round(E.stones * len / 10 * 2), -0.25, 0.5, 0.5, 1.1), { shadow: true });
    // Wurzeln quer über den Hauptweg
    const px = this.world.area.pathX, mats = [];
    for (let z = B.maxZ - 6; z > B.minZ + 2; z -= this._rand(...E.rootEvery)) {
      if (this.T.ravine && this.T.ravineDist(px(z), z) < this.T.ravine.top + 3) continue;
      if (this.world._nearReserved(px(z), z)) continue;
      const dir = Math.atan2(px(z - 0.5) - px(z + 0.5), -1);   // quer zur Wegrichtung
      mats.push(this._matrix(px(z) + this._rand(-0.4, 0.4), this.T.heightAt(px(z), z) - 0.02, z, this._rand(0.9, 1.15), dir + Math.PI / 2 + this._rand(-0.35, 0.35)));
    }
    this._instanced('root', mats, { shadow: true });
  }

  // --- Schlucht -----------------------------------------------------------------------------
  _ravine() {
    const T = this.T, R = T.ravine, W = this.world, b = W.bounds;
    const angle = (x) => Math.atan2(T.ravineZ(x + 0.5) - T.ravineZ(x - 0.5), 1);
    const bx = T.bridgeX;
    // Felswände an beiden Seiten (Vorderseite zum Bach)
    // unregelmäßig: verschiedene Breiten, Höhen, Abstände und Winkel, damit es nicht wie ein Kanal aussieht
    const cliffs = [], edgeRocks = [], edgeShrubs = [], edgeFerns = [];
    for (const s of [-1, 1]) {
      for (let x = b.minX - 14; x <= b.maxX + 14; x += this._rand(1.5, 2.7)) {
        const z = T.ravineZ(x) + s * (R.top - this._rand(0.75, 1.2));
        const sy = (R.depth + 0.25) / 2.0 * this._rand(0.85, 1.3);
        const m = this._matrix(x, -R.depth - this._rand(0.25, 0.5), z, 1, -angle(x) + (s > 0 ? Math.PI : 0) + this._rand(-0.3, 0.3), sy);
        m.multiply(new THREE.Matrix4().makeScale(this._rand(0.7, 1.25), 1, this._rand(0.85, 1.2)));
        cliffs.push(m);
        // Kante bewachsen: Moosfelsen, Sträucher, Farne (bricht die gerade Linie)
        const ez = T.ravineZ(x) + s * (R.top + this._rand(0.1, 0.7)), ey = T.heightAt(x, ez);
        if (Math.abs(x - bx) < 2.2) continue;
        const r = Math.random();
        if (r < 0.3) edgeRocks.push(this._matrix(x, ey - 0.15, ez, this._rand(0.45, 0.8), Math.random() * 6, this._rand(0.4, 0.7)));
        else if (r < 0.5) edgeShrubs.push(this._matrix(x, ey - 0.05, ez + s * 0.3, this._rand(0.8, 1.2)));
        if (Math.random() < 0.7) edgeFerns.push(this._matrix(x + this._rand(-0.8, 0.8), ey - 0.03, ez - s * 0.2, this._rand(0.9, 1.4)));
      }
    }
    this._instanced('cliff', cliffs, { shadow: true });
    this._instanced('rock_moss', edgeRocks, { shadow: true });
    this._instanced('berry_shrub', edgeShrubs, { shadow: true, sway: 0.04 });
    this._instanced('fern', edgeFerns, { thin: true, sway: 0.06 });
    // Am Bach: Steine (umspült), Schilf, Farne auf dem Grund, Trittsteine
    const yW = -R.depth + 0.32;
    const rocks = [], reeds = [], ferns = [], steps = [];
    for (let x = b.minX - 10; x <= b.maxX + 10; x += this._rand(1.2, 2.6)) {
      const zc = T.ravineZ(x), near = Math.abs(x - bx) < 2.5;
      if (Math.random() < 0.55) rocks.push(this._matrix(x, yW - 0.12, zc + this._rand(-R.water, R.water) * 0.9, this._rand(0.25, 0.5), Math.random() * 6, this._rand(0.2, 0.4)));
      for (const s of [-1, 1]) {
        if (Math.random() < 0.6 && !near) reeds.push(this._matrix(x + this._rand(-0.5, 0.5), yW - 0.1, zc + s * (R.water + this._rand(0.05, 0.4)), this._rand(0.7, 1.1)));
        if (Math.random() < 0.5) ferns.push(this._matrix(x + this._rand(-0.6, 0.6), T.heightAt(x, zc + s * (R.water + 0.6)), zc + s * this._rand(R.water + 0.4, R.floor), this._rand(0.8, 1.2)));
      }
      if (Math.random() < 0.18 && !near) for (let k = -1; k <= 1; k++) steps.push(this._matrix(x + k * 0.25 + this._rand(-0.1, 0.1), yW - 0.02, zc + k * 0.75, this._rand(0.8, 1.0)));
    }
    this._instanced('rock_moss', rocks, { shadow: true });
    this._instanced('reed', reeds, { thin: false, sway: 0.1 });
    this._instanced('fern', ferns, {});
    this._instanced('stepping_stone', steps, {});
    // Baumstamm-Brücke (der Weg führt drüber) und ein zweiter umgestürzter Stamm weiter weg
    const zc = T.ravineZ(bx);
    const bridgeY = R.bridge.height - 0.56;
    // Stamm liegt genau in Nord-Süd-Richtung (wie die Lauffläche und das Geländer in Terrain._buildRavine)
    this._instanced('log_bridge', [this._matrix(bx, bridgeY, zc, 1, 0)], { shadow: true });
    const x2 = bx + (bx < 0 ? 17 : -17);
    this._instanced('log_bridge', [this._matrix(x2, bridgeY - 0.25, T.ravineZ(x2), 0.95, 0.35)], { shadow: true });
    this.water = { yW, bx, zc };
  }
}
