import * as THREE from 'three';
import { WORLD } from '../data/config.js';

/**
 * Baut eine fröhliche Test-Wiese aus Three.js-Grundformen (Platzhalter,
 * bis in Phase 9 echte Blender-Modelle kommen).
 * Liefert außerdem eine Liste von Hindernissen (Kreise) für einfache Kollision.
 */
export class World {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = []; // { x, z, r }
    this.half = WORLD.size / 2;
    this._buildLights();
    this._buildGround();
    this._buildTrees();
    this._buildRocks();
    this._buildFlowers();
    this._buildSparkles();
  }

  _buildLights() {
    // Himmel- und Bodenlicht für weiche, bunte Grundhelligkeit
    this.scene.add(new THREE.HemisphereLight(0xcfefff, 0x6bbf59, 1.3));
    // "Sonne" mit Schatten – die Schattenkamera folgt später dem Spieler
    const sun = new THREE.DirectionalLight(0xfff2cc, 2.2);
    sun.position.set(12, 25, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 22;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 70 });
    sun.shadow.bias = -0.0005;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    this.scene.fog = new THREE.Fog(0x8fd3ff, 35, 70);
  }

  _buildGround() {
    const geo = new THREE.PlaneGeometry(WORLD.size + 40, WORLD.size + 40, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x7ed957 }));
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.ground = ground;

    // Sandige Wege als flache Streifen
    const pathMat = new THREE.MeshLambertMaterial({ color: 0xf2d49b });
    const paths = [
      { x: 0, z: 0, w: 4, l: WORLD.size, rot: 0 },
      { x: 0, z: -8, w: 4, l: WORLD.size * 0.7, rot: Math.PI / 2 },
    ];
    for (const p of paths) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.l), pathMat);
      m.rotation.x = -Math.PI / 2; m.rotation.z = p.rot;
      m.position.set(p.x, 0.01, p.z);
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  /** Zufallsposition, die nicht auf den Wegen und nicht am Startpunkt liegt */
  _randomSpot(margin = 2) {
    for (let i = 0; i < 50; i++) {
      const x = (Math.random() - 0.5) * (WORLD.size - margin * 2);
      const z = (Math.random() - 0.5) * (WORLD.size - margin * 2);
      const onPath = Math.abs(x) < 3 || Math.abs(z + 8) < 3;
      if (!onPath && Math.hypot(x, z) > 6) return { x, z };
    }
    return { x: this.half - 3, z: this.half - 3 };
  }

  _buildTrees() {
    // Geteilte Geometrien/Materialien = wenig Speicher, gute Performance
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.4, 6);
    const crownGeo = new THREE.IcosahedronGeometry(1.4, 0);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x9b6a3c, flatShading: true });
    const crownMats = [0x3fbf5a, 0x58d36b, 0x2fae6e, 0x8ad14f].map(
      (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));

    for (let i = 0; i < WORLD.trees; i++) {
      const { x, z } = this._randomSpot();
      const s = 0.8 + Math.random() * 0.7;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.7;
      const crown = new THREE.Mesh(crownGeo, crownMats[i % crownMats.length]);
      crown.position.y = 2.2;
      crown.scale.set(1, 1.15, 1);
      trunk.castShadow = crown.castShadow = true;
      tree.add(trunk, crown);
      tree.scale.setScalar(s);
      tree.position.set(x, 0, z);
      tree.rotation.y = Math.random() * Math.PI;
      this.scene.add(tree);
      this.obstacles.push({ x, z, r: 0.5 * s });
    }
  }

  _buildRocks() {
    const geo = new THREE.DodecahedronGeometry(0.7, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xb8c4d6, flatShading: true });
    for (let i = 0; i < WORLD.rocks; i++) {
      const { x, z } = this._randomSpot();
      const s = 0.6 + Math.random() * 0.8;
      const rock = new THREE.Mesh(geo, mat);
      rock.scale.set(s, s * 0.7, s);
      rock.position.set(x, 0.25 * s, z);
      rock.rotation.set(Math.random(), Math.random() * 3, 0);
      rock.castShadow = rock.receiveShadow = true;
      this.scene.add(rock);
      this.obstacles.push({ x, z, r: 0.6 * s });
    }
  }

  _buildFlowers() {
    // InstancedMesh: hunderte Blumen in einem einzigen Draw-Call
    const geo = new THREE.IcosahedronGeometry(0.14, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(geo, mat, WORLD.flowers);
    const colors = [0xff6fa8, 0xffe14d, 0xffffff, 0xb784ff, 0xff9a3d, 0x6fd0ff];
    const m = new THREE.Matrix4(); const c = new THREE.Color();
    for (let i = 0; i < WORLD.flowers; i++) {
      const x = (Math.random() - 0.5) * WORLD.size;
      const z = (Math.random() - 0.5) * WORLD.size;
      m.makeTranslation(x, 0.15, z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHex(colors[i % colors.length]));
    }
    this.scene.add(mesh);
  }

  _buildSparkles() {
    // Glitzernde Lichtpunkte, die langsam in der Luft tanzen
    const n = 150;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * WORLD.size;
      pos[i * 3 + 1] = 0.5 + Math.random() * 3;
      pos[i * 3 + 2] = (Math.random() - 0.5) * WORLD.size;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkles = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xfff7b0, size: 0.18, transparent: true, opacity: 0.9, depthWrite: false,
    }));
    this.scene.add(this.sparkles);
  }

  update(dt, t) {
    const p = this.sparkles.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.array[i * 3 + 1] += Math.sin(t * 1.5 + i) * dt * 0.3;
    }
    p.needsUpdate = true;
    this.sparkles.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;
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

  /** Lässt den Sonnenschatten dem Spieler folgen (spart Schattenauflösung). */
  followTarget(target) {
    this.sun.position.set(target.x + 12, 25, target.z + 8);
    this.sun.target.position.set(target.x, 0, target.z);
  }
}
