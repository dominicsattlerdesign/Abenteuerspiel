import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { PATH_LOOK, PLAZA_LOOK } from '../data/village.js';
import { VILLAGE } from '../data/areas.js';
import { Quality } from './Quality.js';

/**
 * Wege im Dorf Sonnental (Kaladronien Schritt 7):
 *  - Hauptwege aus einzelnen Pflastersteinen (eine InstancedMesh = ein Draw-Call), Reihen quer zum Weg,
 *    versetzt verlegt, ausgefranste Ränder, Moos an den Kanten; Fugen-Erde färbt Terrain.js darunter
 *  - Erdwege: Wagenspuren (Terrain.js färbt sie), Pfützen in den Spuren
 * Werte: src/data/village.js → PATH_LOOK. Auf „Sehr niedrig“ nur die Farbe am Boden (keine Steine).
 */
const LEVELS = ['veryLow', 'low', 'medium', 'high', 'ultra'];

export function buildVillagePaths(terrain) {
  const L = PATH_LOOK, W = terrain.world;
  const rnd = mulberry(42);
  const onPlaza = (x, z) => Math.hypot(x - VILLAGE.plaza.x, z - VILLAGE.plaza.z) < VILLAGE.plaza.r + 0.35;
  const okLevel = LEVELS.indexOf(Quality.id) >= LEVELS.indexOf(L.minLevel);

  // --- Pflastersteine ---
  if (okLevel) {
    const items = [], grid = new Map();
    const key = (x, z) => `${Math.round(x / 0.25)},${Math.round(z / 0.25)}`;
    const near = (x, z) => {
      const gx = Math.round(x / 0.25), gz = Math.round(z / 0.25);
      for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
        for (const p of grid.get(`${gx + i},${gz + k}`) || []) if (Math.hypot(p[0] - x, p[1] - z) < 0.22) return true;
      }
      return false;
    };
    for (const s of terrain.segments) {
      if (!s.paved) continue;
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux, yaw = Math.atan2(ux, uz);
      const across = Math.max(2, Math.round((s.w * 2) / L.stone[1]));
      const step = (s.w * 2) / across;
      for (let r = 0, t = 0; t < len + s.w * 0.6; r++, t += L.rows) {
        for (let k = 0; k < across + 1; k++) {
          let o = -s.w + (k + (r % 2 ? 0 : 0.5)) * step;
          if (o > s.w + 0.05) continue;
          const edge = Math.abs(o) / s.w;
          if (edge > 0.82 && rnd() < (edge - 0.8) * 2.5) continue;      // ausgefranster Rand
          const x = s.a.x + ux * t + nx * o + (rnd() - 0.5) * 0.03, z = s.a.z + uz * t + nz * o + (rnd() - 0.5) * 0.03;
          if (onPlaza(x, z) || terrain.isWet(x, z, -0.2) || near(x, z)) continue;
          const g = key(x, z);
          (grid.get(g) || grid.set(g, []).get(g)).push([x, z]);
          items.push({ x, z, yaw: yaw + (rnd() - 0.5) * 0.18, edge, t });
        }
      }
    }
    // Stein: rechteckige Platte, oben schmaler (abgeschrägte Kante fängt im Toon-Licht einen hellen Rand)
    const geo = new THREE.CylinderGeometry(0.6, 0.71, 1, 4, 1);
    geo.translate(0, 0.5, 0);
    geo.rotateY(Math.PI / 4);
    const mat = new ToonMaterial({ color: 0xffffff, flatShading: true });
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const c = new THREE.Color(), moss = new THREE.Color(L.moss);
    items.forEach((it, i) => {
      const h = L.stone[2] * (0.75 + rnd() * 0.5);
      p.set(it.x, terrain.heightAt(it.x, it.z) - 0.02, it.z);
      e.set((rnd() - 0.5) * 0.06, it.yaw, (rnd() - 0.5) * 0.06);
      sc.set(L.stone[1] * (0.85 + rnd() * 0.3), h, L.stone[0] * (0.8 + rnd() * 0.4));
      mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e), sc));
      c.setHex(L.colors[Math.floor(rnd() * L.colors.length)]).multiplyScalar(0.92 + rnd() * 0.14);
      if (it.edge > 0.6) c.lerp(moss, rnd() * 0.45 * (it.edge - 0.5) * 2);    // Moos am Rand
      mesh.setColorAt(i, c);
    });
    mesh.receiveShadow = true;
    mesh.name = 'pflasterwege';
    terrain.root.add(mesh);
    terrain.pavedStones = items.length;
  }

  // --- Pfützen in den Wagenspuren der Erdwege ---
  const dirt = terrain.segments.filter((s) => !s.paved && s.w >= L.rutMinWidth);
  const total = dirt.reduce((a, s) => a + Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), 0);
  const puddleMat = new ToonMaterial({ color: PLAZA_LOOK.puddle, emissive: PLAZA_LOOK.puddleSky, emissiveIntensity: PLAZA_LOOK.puddleGlow,
    transparent: true, opacity: PLAZA_LOOK.puddleOpacity, depthWrite: false });
  const shapes = [];
  for (let n = 0; n < L.puddles && total > 0; n++) {
    let r = rnd() * total, s = dirt[0];
    for (const d of dirt) { const l = Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z); if (r < l) { s = d; break; } r -= l; }
    const len = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), t = 0.15 + rnd() * 0.7;
    const ux = (s.b.x - s.a.x) / len, uz = (s.b.z - s.a.z) / len;
    const side = (rnd() < 0.5 ? -1 : 1) * s.w * L.rutOffset;
    const x = s.a.x + (s.b.x - s.a.x) * t - uz * side, z = s.a.z + (s.b.z - s.a.z) * t + ux * side;
    if (onPlaza(x, z) || terrain.isWet(x, z, 0.5)) continue;
    const pts = [], k = 14, a = 0.35 + rnd() * 0.4, b = 0.16 + rnd() * 0.1;
    for (let i = 0; i < k; i++) {
      const ang = (i / k) * Math.PI * 2, f = 1 + 0.18 * Math.sin(ang * 3 + n) + 0.08 * Math.sin(ang * 5);
      pts.push(new THREE.Vector2(Math.cos(ang) * a * f, Math.sin(ang) * b * f));
    }
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
    g.rotateX(-Math.PI / 2);
    g.rotateY(-Math.atan2(uz, ux));
    g.translate(x, terrain.heightAt(x, z) + 0.03, z);
    shapes.push(g);
  }
  if (shapes.length) {
    const geo = mergeAll(shapes);
    const mesh = new THREE.Mesh(geo, puddleMat);
    mesh.renderOrder = 1;
    mesh.name = 'pfuetzen';
    terrain.root.add(mesh);
  }
}

function mergeAll(geos) {
  let n = 0;
  for (const g of geos) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(n * 3);
  let o = 0;
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.set(g.attributes.position.array, o);
    o += g.attributes.position.array.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
