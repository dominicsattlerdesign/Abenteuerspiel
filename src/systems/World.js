import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { AREAS, VILLAGE } from '../data/areas.js';
import { FOREST, forestPathX, forestClearings, zoneAt } from '../data/forest.js';
import { Sky } from './Sky.js';
import { Settings } from './Settings.js';
import { GRAPHICS } from '../data/settings.js';

/**
 * Baut eine Waldlichtung aus Three.js-Grundformen (Platzhalter,
 * bis in Phase 9 echte Blender-Modelle kommen).
 * Stimmung: warmes Spätnachmittagslicht, satte, leicht gedämpfte Farben.
 * Liefert außerdem Hindernisse (Kreise) für einfache Kollision.
 */
const lambert = (color, extra = {}) => new ToonMaterial({ color, flatShading: true, ...extra });

export class World {
  /** @param {'forest'|'village'} areaId */
  constructor(scene, areaId = 'forest') {
    this.scene = scene;
    this.areaId = areaId;
    this.area = AREAS[areaId];
    // Rechteckiges Gebiet (Dorf: Quadrat, Funkelwald: langer Streifen)
    const b = this.bounds = this.area.bounds;
    this.w = b.maxX - b.minX; this.l = b.maxZ - b.minZ;
    this.cx = (b.minX + b.maxX) / 2; this.cz = (b.minZ + b.maxZ) / 2;
    if (this.area.decor === 'density') {
      // Menge der Deko aus der Dichte × Fläche
      const k = (this.w * this.l) / 1000;
      this.cfg = { edgeOnly: false };
      for (const [key, v] of Object.entries(FOREST.decorDensity)) this.cfg[key] = Math.round(v * k);
      this.clearings = forestClearings();
    } else this.cfg = { ...this.area.decor };
    // Alles kommt in eine Gruppe, damit man das Gebiet beim Reisen leicht wieder entfernen kann
    this.root = new THREE.Group();
    scene.add(this.root);
    this.obstacles = []; // { x, z, r }
    this.fadeables = []; // Bäume, die durchsichtig werden, wenn sie die Figur verdecken
    this._buildLights();
    this.reserve(this.area.portal.x, this.area.portal.z, 4);
    this.reserve(this.area.spawn.x, this.area.spawn.z, 4);
    if (areaId === 'village') {
      // Dorf: Platz für Häuser, Bewohner, Brunnen und Lagertruhe freihalten
      const V = VILLAGE;
      for (const h of [V.smith.house, V.witch.house, V.elder.house, ...V.extraHouses]) this.reserve(h.x, h.z, 5);
      for (const q of [V.smith, V.witch, V.elder, V.stash, V.fountain]) this.reserve(q.x, q.z, 3.5);
      this.reserve(V.elder.x - 3, V.elder.z + 1.5, 3);
    }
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
    const L = this.area.light;
    this.hemi = new THREE.HemisphereLight(L.sky, L.ground, L.hemi);
    this.root.add(this.hemi);
    // Warme, tiefer stehende Sonne -> lange, weiche Schatten
    const sun = new THREE.DirectionalLight(L.sun, L.sunPower);
    sun.castShadow = true;
    const size = GRAPHICS[Settings.get('graphics')]?.shadows || 2048;
    sun.shadow.mapSize.set(size, size);
    // Enger Schattenbereich um die Figur (folgt ihr) -> scharfe Schatten
    const s = this.shadowSpan = 19;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 80 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3; // weicher Rand (PCFSoft)
    this.root.add(sun, sun.target);
    this.sun = sun;
    // Leichter Dunst in der Ferne
    this.scene.fog = new THREE.Fog(L.fog, L.fogNear, L.fogFar);
    this.scene.background = new THREE.Color(L.fog);
    // Himmel mit Wolken und wandernden Wolkenschatten
    this.sky = new Sky(this.root, { horizon: L.fog, top: L.skyTop, area: this.area,
      sunDir: SUN_OFFSET.clone().normalize(), shadows: this.areaId === 'village' ? 6 : 10 });
  }

  _buildGround() {
    // Unterteilte Fläche mit Farbvariation (Vertex-Farben) statt Textur
    const gw = this.w + 50, gl = this.l + 50;
    const geo = new THREE.PlaneGeometry(gw, gl, Math.ceil(gw / 1.6), Math.ceil(gl / 1.6));
    geo.rotateX(-Math.PI / 2);
    geo.translate(this.cx, 0, this.cz);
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
      const pathD = this._pathDist(x, z);
      const p = 1 - smooth(1.6, 2.8, pathD);
      if (p > 0) {
        if (this.areaId === 'village') {
          // Pflastersteine: helles Grau-Beige mit Fleckenmuster
          const stone = new THREE.Color(0xd8cdb8).lerp(new THREE.Color(0xb3a892), noise(x * 1.3, z * 1.3));
          c.lerp(stone, p);
        } else c.lerp(sand.clone().lerp(sandDark, noise(x * 0.4, z * 0.4)), p);
      }
      // Ränder dunkler (Waldrand-Gefühl)
      const edge = smooth(-8, 6, -this._insideDist(x, z));
      c.multiplyScalar(1 - edge * (this.areaId === 'village' ? 0.2 : 0.45));
      colors.set([c.r, c.g, c.b], i * 3);
      pos.setY(i, (noise(x * 0.3, z * 0.3) - 0.5) * 0.12 * (1 - p)); // minimale Unebenheit
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new ToonMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    this.root.add(ground);
  }

  /** Abstand zum nächsten Weg (Wege sind im Dorf anders als im Wald) */
  _pathDist(x, z) {
    if (this.areaId === 'village') {
      const plaza = Math.max(0, Math.hypot(x, z) - 8);              // runder Dorfplatz
      const north = Math.abs(x + Math.sin(z * 0.2) * 0.6) + (z > 0 ? 99 : 0); // Weg zum Portal
      const cross = Math.abs(z + 3 + Math.sin(x * 0.2) * 0.6);      // Weg zu Schmied & Hexe
      const south = Math.abs(x + 3 + Math.sin(z * 0.25)) + (z < 0 ? 99 : 0);
      return Math.min(plaza, north, cross, south);
    }
    // Funkelwald: ein langer, gewundener Hauptweg + Lichtungen
    let d = Math.abs(x - forestPathX(z));
    for (const c of this.clearings) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
    return d;
  }

  /** Wie weit innen (positiv) bzw. außerhalb (negativ) des Gebiets ein Punkt liegt */
  _insideDist(x, z) {
    const b = this.bounds;
    return Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
  }

  /** Zufälliger Punkt im Gebiet (pad = zusätzlicher Rand nach außen) */
  _randXZ(pad = 0) {
    const b = this.bounds;
    return [b.minX - pad + Math.random() * (this.w + pad * 2), b.minZ - pad + Math.random() * (this.l + pad * 2)];
  }

  _isOnPath(x, z) { return this._pathDist(x, z) < 3; }

  /** Zufallsposition abseits der Wege und des Startpunkts */
  _randomSpot(margin = 2, ring = false) {
    for (let i = 0; i < 60; i++) {
      const [x, z] = this._randXZ(ring ? 6 : -margin);
      const d = this._insideDist(x, z);
      if (ring && d > 2) continue;
      // Im Dorf bleibt die Mitte frei (Deko nur am Rand)
      if (this.cfg.edgeOnly && !ring && d > 6) continue;
      const sp = this.area.spawn;
      if (!this._isOnPath(x, z) && Math.hypot(x - sp.x, z - sp.z) > 6 && !this._nearReserved(x, z)) return { x, z };
    }
    return { x: this.bounds.maxX - 3, z: this.bounds.maxZ - 3 };
  }

  /** Plätze, an denen nichts wachsen soll (Portal, Häuser …) */
  reserve(x, z, r) { (this.reserved ||= []).push({ x, z, r }); }
  _nearReserved(x, z) { return (this.reserved || []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r); }

  _addObstacle(x, z, r, inside) { if (inside) this.obstacles.push({ x, z, r }); }

  _buildTrees() {
    // Laubbäume: Stamm + 2–3 übereinander liegende "Wolken"-Kronen
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 1.6, 6);
    const crownGeo = new THREE.IcosahedronGeometry(1.2, 0);
    const trunkMat = lambert(0x7a5032);
    const crownMats = [0x3f9a45, 0x4fae4c, 0x2f8a4e, 0x6bb83f, 0x3a8f3a].map((c) => lambert(c));
    // Im Funkelwald: Kronenfarben passend zur Zone (wird dunkler und lila Richtung Spinnenweg)
    const zoneMats = new Map();
    const crownFor = (i, z) => {
      if (!this.clearings) return crownMats[i % crownMats.length];
      const cols = zoneAt(z).crowns, col = cols[i % cols.length];
      if (!zoneMats.has(col)) zoneMats.set(col, lambert(col));
      return zoneMats.get(col);
    };
    const n = this.cfg.trees;
    for (let i = 0; i < n; i++) {
      const inside = i < n * 0.65;
      const { x, z } = this._randomSpot(2, !inside);
      const s = 0.85 + Math.random() * 0.8;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.8;
      tree.add(trunk);
      const mat = crownFor(i, z);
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
      this.root.add(tree);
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
    for (let i = 0; i < this.cfg.pines; i++) {
      const inside = i < this.cfg.pines * 0.5;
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
      this.root.add(g);
      this._addObstacle(x, z, 0.45 * s, inside);
    }
  }

  _buildBushes() {
    const geo = new THREE.IcosahedronGeometry(0.6, 0);
    const mats = [lambert(0x3f8f3a), lambert(0x4a9e44)];
    const berryGeo = new THREE.SphereGeometry(0.08, 6, 4);
    const berryMat = lambert(0xff5c8a, { emissive: 0x5a0a20 });
    for (let i = 0; i < this.cfg.bushes; i++) {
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
      this.root.add(g);
    }
  }

  _buildRocks() {
    const geo = new THREE.DodecahedronGeometry(0.7, 0);
    const mat = lambert(0x9aa3ad);
    const mossMat = lambert(0x5d8f45);
    for (let i = 0; i < this.cfg.rocks; i++) {
      const { x, z } = this._randomSpot();
      const s = 0.6 + Math.random() * 0.8;
      const rock = new THREE.Mesh(geo, mat);
      rock.scale.set(s, s * 0.7, s);
      rock.position.set(x, 0.25 * s, z);
      rock.rotation.set(Math.random(), Math.random() * 3, 0);
      rock.castShadow = rock.receiveShadow = true;
      this.root.add(rock);
      if (i % 2 === 0) { // Moospolster obendrauf
        const m = new THREE.Mesh(geo, mossMat);
        m.scale.set(s * 0.7, s * 0.25, s * 0.7);
        m.position.set(x, 0.55 * s, z);
        this.root.add(m);
      }
      this.obstacles.push({ x, z, r: 0.6 * s });
    }
  }

  _buildGrassAndFlowers() {
    // InstancedMesh: tausende Halme/Blumen in je einem Draw-Call
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    const e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();

    const grassGeo = new THREE.ConeGeometry(0.06, 0.45, 3);
    grassGeo.translate(0, 0.22, 0);
    const grass = new THREE.InstancedMesh(grassGeo, new ToonMaterial({ color: 0xffffff }), this.cfg.grass);
    const greens = [0x5aa845, 0x4c9a3d, 0x6dbb4f, 0x3f8a38];
    for (let i = 0; i < this.cfg.grass; i++) {
      // Grasbüschel: mehrere Halme dicht beieinander
      const [cx, cz] = this._randXZ(4);
      if (this._isOnPath(cx, cz)) { i--; continue; }
      p.set(cx, 0, cz);
      e.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5);
      const s = 0.7 + Math.random() * 0.8;
      m.compose(p, q.setFromEuler(e), sc.set(s, s, s));
      grass.setMatrixAt(i, m);
      grass.setColorAt(i, c.setHex(greens[i % greens.length]));
    }
    this.root.add(grass);

    const petalGeo = new THREE.IcosahedronGeometry(0.13, 0);
    const flowers = new THREE.InstancedMesh(petalGeo, new ToonMaterial({ color: 0xffffff }), this.cfg.flowers);
    const fc = [0xff6fa8, 0xffd84d, 0xf4f0ff, 0xb784ff, 0xff8f3d, 0x6fc8ff];
    for (let i = 0; i < this.cfg.flowers; i++) {
      let x, z, tries = 0;
      do { [x, z] = this._randXZ(2); } // nicht auf Wege/Plätze
      while (++tries < 20 && (this._isOnPath(x, z) || this._nearReserved(x, z)));
      m.makeTranslation(x, 0.2, z);
      flowers.setMatrixAt(i, m);
      flowers.setColorAt(i, c.setHex(fc[i % fc.length]));
    }
    this.root.add(flowers);
  }

  _buildFireflies() {
    // Warme Glühwürmchen, die sanft schweben
    const n = this.cfg.fireflies;
    const pos = new Float32Array(n * 3);
    this._fireBase = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [x, z] = this._randXZ(0);
      pos[i * 3] = x;
      pos[i * 3 + 1] = 0.6 + Math.random() * 2.5;
      pos[i * 3 + 2] = z;
    }
    this._fireBase.set(pos);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fireflies = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffe58a, size: 0.22, map: glowTexture(), transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.root.add(this.fireflies);
  }

  update(dt, t, camera) {
    if (camera) this.sky.update(dt, camera);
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
    const b = this.bounds;
    pos.x = Math.max(b.minX + 1, Math.min(b.maxX - 1, pos.x));
    pos.z = Math.max(b.minZ + 1, Math.min(b.maxZ - 1, pos.z));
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

  /** Gebiet entfernen (beim Reisen) und Speicher freigeben */
  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }

  /** Lässt den Sonnenschatten dem Spieler folgen (spart Schattenauflösung). */
  followTarget(target) {
    // Auf das Schatten-Texelraster einrasten, damit Schattenkanten beim Laufen nicht flimmern
    const step = (this.shadowSpan * 2) / this.sun.shadow.mapSize.x;
    const x = Math.round(target.x / step) * step, z = Math.round(target.z / step) * step;
    this.sun.position.set(x + SUN_OFFSET.x, SUN_OFFSET.y, z + SUN_OFFSET.z);
    this.sun.target.position.set(x, 0, z);
    if (this.clearings) this._updateMood(target.z);
  }

  /** Funkelwald: Nebelfarbe & Licht weich an die aktuelle Zone anpassen */
  _updateMood(z) {
    const L = zoneAt(z).light, k = 0.03;
    this._fogCol ||= new THREE.Color();
    this._fogCol.setHex(L.fog);
    this.scene.fog.color.lerp(this._fogCol, k);
    this.scene.background.lerp(this._fogCol, k);
    this.hemi.intensity += (L.hemi - this.hemi.intensity) * k;
    this.sun.intensity += (L.sun - this.sun.intensity) * k;
  }
}

// --- kleine Helfer ---------------------------------------------------------

/** Richtung zur Sonne (relativ zur Figur): tief von links vorne -> lange, weiche Schatten */
const SUN_OFFSET = new THREE.Vector3(-17, 17, 11);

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
