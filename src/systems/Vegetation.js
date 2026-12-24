import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ToonMaterial, toon } from './Materials.js';
import { PALETTE as P } from '../data/palette.js';
import { VILLAGE } from '../data/areas.js';

/** Gemeinsame Zeit für alle Wind-Shader (wird in World.update gesetzt) */
export const WIND = { value: 0 };
/** Windstärke (1 = ruhig, Böen bis ~2; setzt src/systems/ForestLife.js) */
export const GUST = { value: 1 };
/** Figuren, denen das Gras ausweicht: (x, z, Radius, Stärke), bis zu 8 (setzt ForestLife) */
export const PUSHERS = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) };

/**
 * Wind: verbiegt die Spitzen (abhängig von der Höhe im Modell) sanft hin und her.
 * Jede Pflanze schwingt etwas versetzt (Phase aus ihrer Position).
 */
export function windMaterial(params, strength = 0.12) {
  const m = new ToonMaterial(params);
  m.onBeforeCompile = windShader(strength);
  m.customProgramCacheKey = () => `wind_${strength}`;
  return m;
}

/**
 * Vorhandenes Material (z. B. aus Blender) im gemeinsamen Wind wiegen lassen: Kopie mit Wind-Shader.
 * Je weiter oben (Modell-y), desto stärker; Figuren drücken die Pflanze zur Seite. Kopien werden je Material gemerkt.
 */
const _sway = new Map();
export function swayMaterial(material, strength = 0.08) {
  const key = material.uuid + '|' + strength;
  if (_sway.has(key)) return _sway.get(key);
  const m = material.clone();
  m.onBeforeCompile = windShader(strength);
  m.customProgramCacheKey = () => `wind_${strength}`;
  _sway.set(key, m);
  return m;
}

function windShader(strength) {
  return (sh) => {
    sh.uniforms.uWind = WIND; sh.uniforms.uGust = GUST; sh.uniforms.uPush = PUSHERS;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind, uGust;\nuniform vec4 uPush[8];')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
        #else
          vec2 ip = vec2(0.0);
        #endif
        float ph = ip.x * 0.35 + ip.y * 0.22;
        float sway = (sin(uWind * 1.7 + ph) * 0.7 + sin(uWind * 3.1 + ph * 1.7) * 0.3) * uGust + (uGust - 1.0) * 0.6;
        float bend = max(position.y, 0.0);
        transformed.x += sway * bend * ${strength.toFixed(3)};
        transformed.z += cos(uWind * 1.3 + ph) * bend * ${(strength * 0.5).toFixed(3)} * uGust;
        #ifdef USE_INSTANCING
          // Figuren drücken das Gras zur Seite (Richtung in Welt-Koordinaten → zurück ins Modell)
          vec2 pushW = vec2(0.0);
          for (int i = 0; i < 8; i++) {
            vec4 P = uPush[i];
            if (P.z <= 0.0) continue;
            vec2 d = ip - P.xy; float l = length(d);
            pushW += d / max(l, 0.05) * (1.0 - smoothstep(0.0, P.z, l)) * P.w;
          }
          if (dot(pushW, pushW) > 0.0) {
            mat3 im = mat3(instanceMatrix); float s2 = dot(im[0], im[0]);
            vec3 pl = transpose(im) * vec3(pushW.x, 0.0, pushW.y) / s2;
            transformed.xz += pl.xz * bend;
            transformed.y -= length(pushW) * bend * bend * 0.35;
          }
        #endif`);
  };
}

/** Vertex-Farben: unten dunkel, oben hell (Grashalme wirken plastischer) */
export function gradientColors(geo, bottom, top, h) {
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const a = new THREE.Color(bottom), b = new THREE.Color(top);
  for (let i = 0; i < pos.count; i++) {
    c.copy(a).lerp(b, Math.min(1, Math.max(0, pos.getY(i) / h)));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Ein Grasbüschel: 5 schmale, leicht schräge Halme */
export function tuftGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const h = 0.24 + (i % 3) * 0.08;
    const b = new THREE.ConeGeometry(0.06, h, 3, 1);
    b.translate(0, h / 2, 0);
    b.rotateZ((i - 2) * 0.22);
    b.rotateY(i * 1.3);
    b.translate((i - 2) * 0.05, 0, ((i * 7) % 3 - 1) * 0.05);
    parts.push(b.toNonIndexed());
  }
  return gradientColors(mergeGeometries(parts), 0x98a684, 0xffffff, 0.45);
}

/** Blume: Stiel (grün, Vertex-Farbe) + Blütenkopf (Farbe pro Blume) */
export function flowerGeometries() {
  const stem = new THREE.CylinderGeometry(0.015, 0.02, 0.32, 3);
  stem.translate(0, 0.16, 0);
  const leaf = new THREE.ConeGeometry(0.05, 0.14, 3);
  leaf.rotateZ(1.1); leaf.translate(0.05, 0.1, 0);
  const stems = gradientColors(mergeGeometries([stem.toNonIndexed(), leaf.toNonIndexed()]), P.grassDark, P.leaf, 0.3);
  // Blüte: 5 Blütenblätter + Mitte
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.SphereGeometry(0.055, 5, 3);
    p.scale(1, 0.45, 1);
    const a = (i / 5) * Math.PI * 2;
    p.translate(Math.cos(a) * 0.06, 0.33, Math.sin(a) * 0.06);
    parts.push(p.toNonIndexed());
  }
  const heads = mergeGeometries(parts);
  const centre = new THREE.SphereGeometry(0.04, 5, 3);
  centre.translate(0, 0.35, 0);
  return { stems, heads, centre };
}

/**
 * Instanzierte Kleinpflanzen und Deko: Gras mit Wind, Blumen, Steine, Pilze, Büsche.
 * Menge hängt von der Grafikstufe ab (factor).
 */
export class Vegetation {
  constructor(world, terrain, factor = 1) {
    this.world = world; this.terrain = terrain;
    this.root = world.root;
    const cfg = world.cfg;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
    this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._c = new THREE.Color();
    // factor = Baudichte für Kleinzeug (Gras, Blumen, Pilze); die Grafikstufe dünnt davon aus (World.applyQuality).
    // Steine und Büsche blockieren teils den Weg → immer gleich viele, egal welche Grafikstufe.
    this._grass(Math.round(cfg.grass * factor));
    this._flowers(Math.round(cfg.flowers * factor));
    this._stones(Math.round((cfg.rocks || 0) * 3 + 10));
    // Pilze nur, wo es feucht genug ist (Gebiete können sie mit decorDensity.mushrooms: 0 abschalten)
    if (cfg.mushrooms !== 0) this._mushrooms(Math.round(((cfg.rocks || 0) * 2 + 12) * factor));
    this._bushes(cfg.bushes || 0);
    if (world.areaId === 'village') this._crops();
    // Abschnitte nach Entfernung zeichnen (World._updateDetail): Kleinzeug bis grassDistance, Rest bis viewDistance
    this.root.traverse((o) => {
      if (!o.isInstancedMesh || o.userData.cull || o.userData.dynamic) return;
      o.userData.cull = o.userData.thin ? 'grass' : 'view';
    });
  }

  /** Kleinzeug: wird je Grafikstufe ausgedünnt und nur in der Nähe gezeichnet */
  _thin(...meshes) { for (const m of meshes) m.userData.thin = true; }

  /** Freie Stelle für Kleinzeug (nicht auf Wegen, im Wasser, auf dem Feld, vor Häusern) */
  _spot(pad = 3, pathPad = 0.4, avoidReserved = true, kind = null) {
    const T = this.terrain, A = this.world.area;
    for (let i = 0; i < 30; i++) {
      const [x, z] = this.world._randXZ(pad);
      if (T.pathDist(x, z) < pathPad || T.isWet(x, z) || T.inField(x, z, 0.4)) continue;
      // Gebiete können Stellen sperren (Dorf: Bauplätze, Wüstenviertel ohne Blumen)
      if (kind && A.smallDecorAllowed && !A.smallDecorAllowed(x, z, kind)) continue;
      if (avoidReserved && this.world._nearReserved(x, z)) continue;
      return { x, z, y: T.heightAt(x, z) };
    }
    return null;
  }

  _place(mesh, i, x, y, z, s, rx = 0, ry = Math.random() * 6, rz = 0, sy = s) {
    this._p.set(x, y, z);
    this._e.set(rx, ry, rz);
    mesh.setMatrixAt(i, this._m.compose(this._p, this._q.setFromEuler(this._e), this._s.set(s, sy, s)));
  }

  _grass(n) {
    const mesh = new THREE.InstancedMesh(tuftGeometry(), windMaterial({ vertexColors: true }, 0.14), n);
    // Grasfarben: Gebiete können eigene mitbringen (area.grassTints, z. B. dürres Steppengras)
    const tints = this.world.area.grassTints || [P.grass, P.grassLight, 0x7a944a, P.grass, 0x8a9a56];
    let k = 0;
    for (let i = 0; i < n * 2 && k < n; i++) {
      // Gras wächst gern am Wegrand und in Gruppen
      const s = this._spot(6, 0.1, false, 'grass');
      if (!s) continue;
      const sc = 0.8 + Math.random() * 0.9;
      this._place(mesh, k, s.x, s.y - 0.02, s.z, sc, (Math.random() - 0.5) * 0.2, Math.random() * 6, (Math.random() - 0.5) * 0.2);
      mesh.setColorAt(k, this._c.setHex(tints[k % tints.length]));
      k++;
    }
    mesh.count = k;
    mesh.receiveShadow = true;
    this._thin(mesh);
    this.root.add(mesh);
  }

  _flowers(n) {
    const g = flowerGeometries();
    const stems = new THREE.InstancedMesh(g.stems, windMaterial({ vertexColors: true }, 0.2), n);
    const heads = new THREE.InstancedMesh(g.heads, windMaterial({ color: 0xffffff }, 0.2), n);
    const centres = new THREE.InstancedMesh(g.centre, windMaterial({ color: P.gold }, 0.2), n);
    const cols = [P.pink, P.gold, P.cream, 0x9a86b0, P.roofOrange, 0x8aaabc, P.pink];
    let k = 0;
    for (let i = 0; i < n * 2 && k < n; i++) {
      // Blumen in kleinen Gruppen gleicher Farbe
      const s = this._spot(3, 0.5, true, 'flower');
      if (!s) continue;
      const col = cols[Math.floor(Math.random() * cols.length)];
      const group = 2 + Math.floor(Math.random() * 4);
      for (let j = 0; j < group && k < n; j++) {
        const x = s.x + (Math.random() - 0.5) * 1.2, z = s.z + (Math.random() - 0.5) * 1.2;
        if (this.terrain.pathDist(x, z) < 0.3 || this.terrain.isWet(x, z)) continue;
        const y = this.terrain.heightAt(x, z), sc = 0.8 + Math.random() * 0.6, ry = Math.random() * 6;
        for (const m of [stems, heads, centres]) this._place(m, k, x, y, z, sc, 0, ry);
        heads.setColorAt(k, this._c.setHex(col));
        k++;
      }
    }
    for (const m of [stems, heads, centres]) { m.count = k; this.root.add(m); }
    this._thin(stems, heads, centres);
  }

  _stones(n) {
    const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), toon(0xffffff), n);
    let k = 0;
    for (let i = 0; i < n * 2 && k < n; i++) {
      const s = this._spot(8, 0.2, true, 'stone');
      if (!s) continue;
      const sc = 0.25 + Math.random() ** 2 * 0.9;
      this._place(mesh, k, s.x, s.y + sc * 0.12, s.z, sc, Math.random(), Math.random() * 6, 0, sc * 0.6);
      mesh.setColorAt(k, this._c.setHex(P.stone).lerp(new THREE.Color(P.stoneDark), 0.3 + Math.random() * 0.5));
      // Große Steine im Spielfeld blockieren
      if (sc > 0.8 && this.world._insideDist(s.x, s.z) > 0.5) this.world.obstacles.push({ x: s.x, z: s.z, r: sc * 0.5 });
      k++;
    }
    mesh.count = k;
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  _mushrooms(n) {
    const stemGeo = new THREE.CylinderGeometry(0.05, 0.07, 0.18, 6);
    stemGeo.translate(0, 0.09, 0);
    const capGeo = new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    capGeo.scale(1, 0.75, 1); capGeo.translate(0, 0.16, 0);
    const dotGeo = new THREE.SphereGeometry(0.025, 4, 3);
    const dots = [];
    for (let i = 0; i < 4; i++) {
      const d = dotGeo.clone(), a = i * 1.7;
      d.translate(Math.cos(a) * 0.08, 0.24, Math.sin(a) * 0.08);
      dots.push(d);
    }
    const stems = new THREE.InstancedMesh(stemGeo, toon(P.cream), n);
    const caps = new THREE.InstancedMesh(capGeo, toon(0xffffff), n);
    const dotMesh = new THREE.InstancedMesh(mergeGeometries(dots), toon(P.cream), n);
    const capCols = [P.roofRed, P.roofOrange, 0xa86a40, P.roofRed];
    let k = 0;
    for (let i = 0; i < n * 2 && k < n; i++) {
      const s = this._spot(4, 0.6, true, 'mushroom');
      if (!s) continue;
      for (let j = 0; j < 1 + (i % 3) && k < n; j++) {
        const x = s.x + (Math.random() - 0.5) * 0.6, z = s.z + (Math.random() - 0.5) * 0.6;
        const sc = 0.7 + Math.random() * 0.9, ry = Math.random() * 6, tilt = (Math.random() - 0.5) * 0.3;
        for (const m of [stems, caps, dotMesh]) this._place(m, k, x, s.y, z, sc, tilt, ry);
        caps.setColorAt(k, this._c.setHex(capCols[k % capCols.length]));
        k++;
      }
    }
    for (const m of [stems, caps, dotMesh]) { m.count = k; m.castShadow = true; this.root.add(m); }
    this._thin(stems, caps, dotMesh);
  }

  _bushes(n) {
    // Runder Busch aus 4 Kugeln (eine Geometrie, ein Draw-Call für alle)
    const parts = [[0, 0.42, 0, 0.62], [0.5, 0.32, 0.1, 0.48], [-0.48, 0.3, -0.05, 0.5], [0.05, 0.72, -0.05, 0.42]].map(([x, y, z, r]) => {
      const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.85, 1); g.translate(x, y, z); return g;
    });
    const geo = gradientColors(mergeGeometries(parts), 0x6f8670, 0xffffff, 1.0);
    const mesh = new THREE.InstancedMesh(geo, new ToonMaterial({ vertexColors: true, flatShading: true }), n);
    const berries = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 5, 3), toon(P.pink, { emissive: 0x5a0a20 }), n * 6);
    const cols = [P.leaf, P.grassDark, P.grass, 0x63804a];
    let k = 0, kb = 0;
    for (let i = 0; i < n * 3 && k < n; i++) {
      const s = this._spot(5, 0.8, true, 'bush');
      if (!s) continue;
      // Büsche gern am Rand und an Häusern, nicht mitten auf freier Wiese
      if (this.world._insideDist(s.x, s.z) > 7 && Math.random() < 0.6) continue;
      const sc = 0.8 + Math.random() * 0.6;
      this._place(mesh, k, s.x, s.y, s.z, sc);
      mesh.setColorAt(k, this._c.setHex(cols[k % cols.length]));
      if (k % 3 === 0) for (let j = 0; j < 6; j++) {
        const a = Math.random() * 6;
        this._place(berries, kb++, s.x + Math.cos(a) * 0.55 * sc, s.y + (0.35 + Math.random() * 0.4) * sc, s.z + Math.sin(a) * 0.5 * sc, 1);
      }
      if (this.world._insideDist(s.x, s.z) > 0.5) this.world.obstacles.push({ x: s.x, z: s.z, r: 0.55 * sc });
      k++;
    }
    mesh.count = k; berries.count = kb;
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh, berries);
  }

  /** Dorf-Feld: Reihen mit Kohlköpfen und Weizen */
  _crops() {
    const F = VILLAGE.fields;
    const rows = Math.floor(F.d / 0.93);
    const cab = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 1), toon(0xffffff), 200);
    const wheat = new THREE.InstancedMesh(gradientColors(tuftGeometry(), 0xa07a4a, 0xffffff, 0.5), windMaterial({ vertexColors: true }, 0.18), 400);
    let kc = 0, kw = 0;
    for (let r = 0; r < rows; r++) {
      const z = F.z - F.d / 2 + 0.46 + r * 0.93;
      for (let x = F.x - F.w / 2 + 0.5; x < F.x + F.w / 2 - 0.3; x += 0.8) {
        const jx = x + (Math.random() - 0.5) * 0.15;
        if (x < F.x) { // linke Hälfte Kohl, rechte Hälfte Weizen
          this._place(cab, kc, jx, 0.18, z, 0.9 + Math.random() * 0.3, 0, Math.random() * 6, 0, 0.8);
          cab.setColorAt(kc++, this._c.setHex(r % 2 ? P.grassLight : 0x8a9a5a));
        } else for (let j = 0; j < 2; j++) {
          this._place(wheat, kw, jx + j * 0.35, 0, z + (Math.random() - 0.5) * 0.2, 1.3 + Math.random() * 0.4, 0, Math.random() * 6, 0, 1.8);
          wheat.setColorAt(kw++, this._c.setHex(P.gold));
        }
      }
    }
    cab.count = kc; wheat.count = kw;
    cab.castShadow = true;
    this.root.add(cab, wheat);
    // Feld ist nicht begehbar (sonst zertrampelt man den Kohl!)
    for (let x = F.x - F.w / 2 + 1; x <= F.x + F.w / 2 - 1; x += 2) this.world.obstacles.push({ x, z: F.z, r: F.d / 2 - 0.2 });
  }
}
