import * as THREE from 'three';
import { WORLD } from '../data/config.js';

/**
 * Baut eine Waldlichtung aus Three.js-Grundformen (Platzhalter,
 * bis in Phase 9 echte Blender-Modelle kommen).
 * Stimmung: warmes Spätnachmittagslicht, satte, leicht gedämpfte Farben.
 * Liefert außerdem Hindernisse (Kreise) für einfache Kollision.
 */
const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export class World {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = []; // { x, z, r }
    this.fadeables = []; // Bäume, die durchsichtig werden, wenn sie die Figur verdecken
    this.half = WORLD.size / 2;
    this._buildLights();
    this._buildGround();
    this._buildTrees();
    this._buildPines();
    this._buildBushes();
    this._buildRocks();
    this._buildGrassAndFlowers();
    this._buildFireflies();
  }

  _buildLights() {
    // Kühles Himmelslicht + dunkles Moos-Bodenlicht = weiche, leicht dämmrige Grundstimmung
    this.scene.add(new THREE.HemisphereLight(0xb7d3ff, 0x2f4a26, 1.15));
    // Warme, tiefer stehende Sonne -> lange, weiche Schatten
    const sun = new THREE.DirectionalLight(0xffcf8a, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 24;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 80 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    // Leichter Dunst in der Ferne
    this.scene.fog = new THREE.Fog(0x5f8a8f, 26, 62);
    this.scene.background = new THREE.Color(0x5f8a8f);
  }

  _buildGround() {
    // Unterteilte Fläche mit Farbvariation (Vertex-Farben) statt Textur
    const size = WORLD.size + 50, seg = 90;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const grassA = new THREE.Color(0x4f9a3c), grassB = new THREE.Color(0x6fb84a);
    const moss = new THREE.Color(0x3c7a3a), sand = new THREE.Color(0xd9b97e), sandDark = new THREE.Color(0xb99660);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = noise(x * 0.12, z * 0.12);
      c.copy(grassA).lerp(grassB, n);
      if (noise(x * 0.05 + 7, z * 0.05) > 0.68) c.lerp(moss, 0.6);
      // Wege: weicher Übergang von Gras zu Sand
      const pathD = Math.min(Math.abs(x + Math.sin(z * 0.15) * 1.5), Math.abs(z + 8 + Math.sin(x * 0.12) * 1.5));
      const p = 1 - smooth(1.6, 2.8, pathD);
      if (p > 0) c.lerp(sand.clone().lerp(sandDark, noise(x * 0.4, z * 0.4)), p);
      // Ränder dunkler (Waldrand-Gefühl)
      const edge = smooth(this.half - 8, this.half + 6, Math.max(Math.abs(x), Math.abs(z)));
      c.multiplyScalar(1 - edge * 0.45);
      colors.set([c.r, c.g, c.b], i * 3);
      pos.setY(i, (noise(x * 0.3, z * 0.3) - 0.5) * 0.12 * (1 - p)); // minimale Unebenheit
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _isOnPath(x, z) {
    return Math.abs(x + Math.sin(z * 0.15) * 1.5) < 3 || Math.abs(z + 8 + Math.sin(x * 0.12) * 1.5) < 3;
  }

  /** Zufallsposition abseits der Wege und des Startpunkts */
  _randomSpot(margin = 2, ring = false) {
    for (let i = 0; i < 60; i++) {
      const lim = ring ? this.half + 6 : this.half - margin;
      const x = (Math.random() - 0.5) * 2 * lim;
      const z = (Math.random() - 0.5) * 2 * lim;
      if (ring && Math.max(Math.abs(x), Math.abs(z)) < this.half - 2) continue;
      if (!this._isOnPath(x, z) && Math.hypot(x, z - 4) > 6) return { x, z };
    }
    return { x: this.half - 3, z: this.half - 3 };
  }

  _addObstacle(x, z, r, inside) { if (inside) this.obstacles.push({ x, z, r }); }

  _buildTrees() {
    // Laubbäume: Stamm + 2–3 übereinander liegende "Wolken"-Kronen
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 1.6, 6);
    const crownGeo = new THREE.IcosahedronGeometry(1.2, 0);
    const trunkMat = lambert(0x7a5032);
    const crownMats = [0x3f9a45, 0x4fae4c, 0x2f8a4e, 0x6bb83f, 0x3a8f3a].map((c) => lambert(c));
    const n = WORLD.trees;
    for (let i = 0; i < n; i++) {
      const inside = i < n * 0.65;
      const { x, z } = this._randomSpot(2, !inside);
      const s = 0.85 + Math.random() * 0.8;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.8;
      tree.add(trunk);
      const mat = crownMats[i % crownMats.length];
      const blobs = 2 + (i % 2);
      for (let b = 0; b < blobs; b++) {
        const crown = new THREE.Mesh(crownGeo, mat);
        crown.position.set((Math.random() - 0.5) * 0.9, 2.1 + b * 0.75, (Math.random() - 0.5) * 0.9);
        crown.scale.setScalar(1 - b * 0.22);
        crown.rotation.set(Math.random(), Math.random(), 0);
        tree.add(crown);
      }
      tree.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      if (inside) this._makeFadeable(tree, x, z, 2.2 * s);
      tree.scale.setScalar(s);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
      this._addObstacle(x, z, 0.5 * s, inside);
    }
  }

  /** Gibt dem Objekt eigene Materialien, damit es einzeln durchsichtig werden kann */
  _makeFadeable(obj, x, z, r) {
    const mats = [];
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      o.material.transparent = true;
      mats.push(o.material);
    });
    this.fadeables.push({ x, z, r, mats, opacity: 1 });
  }

  _buildPines() {
    // Tannen für etwas dunklere, waldige Akzente
    const coneGeo = new THREE.ConeGeometry(1.2, 1.8, 7);
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 1, 5);
    const mats = [lambert(0x2a6e4a), lambert(0x23604a), lambert(0x337a45)];
    const trunkMat = lambert(0x5e3d26);
    for (let i = 0; i < WORLD.pines; i++) {
      const inside = i < WORLD.pines * 0.5;
      const { x, z } = this._randomSpot(2, !inside);
      const s = 0.9 + Math.random() * 0.9;
      const g = new THREE.Group();
      const t = new THREE.Mesh(trunkGeo, trunkMat); t.position.y = 0.5; g.add(t);
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(coneGeo, mats[i % 3]);
        c.position.y = 1.4 + k * 0.85; c.scale.setScalar(1 - k * 0.25);
        g.add(c);
      }
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      if (inside) this._makeFadeable(g, x, z, 1.6 * s);
      g.scale.setScalar(s); g.position.set(x, 0, z); g.rotation.y = Math.random() * 3;
      this.scene.add(g);
      this._addObstacle(x, z, 0.45 * s, inside);
    }
  }

  _buildBushes() {
    const geo = new THREE.IcosahedronGeometry(0.6, 0);
    const mats = [lambert(0x3f8f3a), lambert(0x4a9e44)];
    const berryGeo = new THREE.SphereGeometry(0.08, 6, 4);
    const berryMat = lambert(0xff5c8a, { emissive: 0x5a0a20 });
    for (let i = 0; i < WORLD.bushes; i++) {
      const { x, z } = this._randomSpot();
      const g = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const b = new THREE.Mesh(geo, mats[k % 2]);
        b.position.set((k - 1) * 0.45, 0.35 + (k === 1 ? 0.15 : 0), (Math.random() - 0.5) * 0.3);
        b.scale.set(1, 0.8, 1);
        b.castShadow = true;
        g.add(b);
      }
      if (i % 3 === 0) for (let k = 0; k < 5; k++) {
        const berry = new THREE.Mesh(berryGeo, berryMat);
        berry.position.set((Math.random() - 0.5) * 1.2, 0.4 + Math.random() * 0.4, 0.45);
        g.add(berry);
      }
      g.position.set(x, 0, z); g.rotation.y = Math.random() * 6;
      this.scene.add(g);
    }
  }

  _buildRocks() {
    const geo = new THREE.DodecahedronGeometry(0.7, 0);
    const mat = lambert(0x9aa3ad);
    const mossMat = lambert(0x5d8f45);
    for (let i = 0; i < WORLD.rocks; i++) {
      const { x, z } = this._randomSpot();
      const s = 0.6 + Math.random() * 0.8;
      const rock = new THREE.Mesh(geo, mat);
      rock.scale.set(s, s * 0.7, s);
      rock.position.set(x, 0.25 * s, z);
      rock.rotation.set(Math.random(), Math.random() * 3, 0);
      rock.castShadow = rock.receiveShadow = true;
      this.scene.add(rock);
      if (i % 2 === 0) { // Moospolster obendrauf
        const m = new THREE.Mesh(geo, mossMat);
        m.scale.set(s * 0.7, s * 0.25, s * 0.7);
        m.position.set(x, 0.55 * s, z);
        this.scene.add(m);
      }
      this.obstacles.push({ x, z, r: 0.6 * s });
    }
  }

  _buildGrassAndFlowers() {
    // InstancedMesh: tausende Halme/Blumen in je einem Draw-Call
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    const e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const L = WORLD.size;

    const grassGeo = new THREE.ConeGeometry(0.06, 0.45, 3);
    grassGeo.translate(0, 0.22, 0);
    const grass = new THREE.InstancedMesh(grassGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), WORLD.grass);
    const greens = [0x5aa845, 0x4c9a3d, 0x6dbb4f, 0x3f8a38];
    for (let i = 0; i < WORLD.grass; i++) {
      // Grasbüschel: mehrere Halme dicht beieinander
      const cx = (Math.random() - 0.5) * L, cz = (Math.random() - 0.5) * L;
      if (this._isOnPath(cx, cz)) { i--; continue; }
      p.set(cx, 0, cz);
      e.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5);
      const s = 0.7 + Math.random() * 0.8;
      m.compose(p, q.setFromEuler(e), sc.set(s, s, s));
      grass.setMatrixAt(i, m);
      grass.setColorAt(i, c.setHex(greens[i % greens.length]));
    }
    this.scene.add(grass);

    const petalGeo = new THREE.IcosahedronGeometry(0.13, 0);
    const flowers = new THREE.InstancedMesh(petalGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), WORLD.flowers);
    const fc = [0xff6fa8, 0xffd84d, 0xf4f0ff, 0xb784ff, 0xff8f3d, 0x6fc8ff];
    for (let i = 0; i < WORLD.flowers; i++) {
      const x = (Math.random() - 0.5) * L, z = (Math.random() - 0.5) * L;
      m.makeTranslation(x, 0.2, z);
      flowers.setMatrixAt(i, m);
      flowers.setColorAt(i, c.setHex(fc[i % fc.length]));
    }
    this.scene.add(flowers);
  }

  _buildFireflies() {
    // Warme Glühwürmchen, die sanft schweben
    const n = WORLD.fireflies;
    const pos = new Float32Array(n * 3);
    this._fireBase = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * WORLD.size;
      pos[i * 3 + 1] = 0.6 + Math.random() * 2.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * WORLD.size;
    }
    this._fireBase.set(pos);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fireflies = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffe58a, size: 0.22, map: glowTexture(), transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.scene.add(this.fireflies);
  }

  update(dt, t) {
    const p = this.fireflies.geometry.attributes.position, b = this._fireBase;
    for (let i = 0; i < p.count; i++) {
      p.array[i * 3] = b[i * 3] + Math.sin(t * 0.7 + i) * 0.6;
      p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 1.3 + i * 2) * 0.3;
      p.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.6 + i) * 0.6;
    }
    p.needsUpdate = true;
    this.fireflies.material.opacity = 0.75 + Math.sin(t * 2.5) * 0.25;
  }

  /** Schiebt einen Kreis (Spieler/Gegner) aus Hindernissen und hält ihn im Spielfeld. */
  resolveCollision(pos, radius) {
    for (const o of this.obstacles) {
      const dx = pos.x - o.x, dz = pos.z - o.z;
      const d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min && d > 0.0001) {
        pos.x = o.x + (dx / d) * min;
        pos.z = o.z + (dz / d) * min;
      }
    }
    const lim = this.half - 1;
    pos.x = Math.max(-lim, Math.min(lim, pos.x));
    pos.z = Math.max(-lim, Math.min(lim, pos.z));
  }

  /**
   * Bäume zwischen Kamera und Figur werden halb durchsichtig,
   * damit man die Figur (und Gegner) immer sieht.
   */
  updateFading(dt, target) {
    for (const f of this.fadeables) {
      const dz = f.z - target.z;            // Kamera steht auf der +Z-Seite
      const hides = dz > -1 && dz < 7 && Math.abs(f.x - target.x) < f.r + 0.6;
      const goal = hides ? 0.28 : 1;
      if (Math.abs(f.opacity - goal) < 0.01) continue;
      f.opacity += (goal - f.opacity) * Math.min(1, dt * 8);
      for (const m of f.mats) {
        m.opacity = f.opacity;
        m.depthWrite = f.opacity > 0.95;
      }
    }
  }

  /** Lässt den Sonnenschatten dem Spieler folgen (spart Schattenauflösung). */
  followTarget(target) {
    this.sun.position.set(target.x - 14, 20, target.z + 10);
    this.sun.target.position.set(target.x, 0, target.z);
  }
}

// --- kleine Helfer ---------------------------------------------------------

/** Einfaches, glattes Pseudo-Rauschen (0..1) ohne externe Bibliothek */
function noise(x, z) {
  return (Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.cos(z * 1.1 + Math.sin(x * 0.7)) + 1) / 2;
}
function smooth(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
let _glow = null;
/** Runder, weicher Leuchtpunkt als Textur (für Glühwürmchen und Funken) */
export function glowTexture() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(cv);
  return _glow;
}
