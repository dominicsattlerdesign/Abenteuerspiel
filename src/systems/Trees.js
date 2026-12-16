import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ToonMaterial } from './Materials.js';
import { Models } from './Models.js';

/**
 * Bäume aus den Blender-Varianten (props.glb), alle Bäume einer Variante in EINEM InstancedMesh
 * pro Material → wenige Draw-Calls, auch bei Hunderten Bäumen.
 *
 * Laub bekommt eine Farbe pro Baum (instanceColor). Bäume, die die Figur verdecken, werden
 * per „Raster-Durchsicht“ (Dithering) ausgeblendet: Pixel werden in einem feinen Muster
 * weggelassen – das braucht keine Sortierung durchsichtiger Objekte und wirkt sauber.
 */
export const TREE_VARIANTS = ['tree_round', 'tree_fruit', 'tree_tall', 'tree_pine'];
const LEAF = /^(leaf|grass)/i;

/** Material mit Ausblend-Attribut „aFade“ (1 = sichtbar, 0 = weg) */
function fadeMaterial(src, tinted) {
  const m = new ToonMaterial({ color: tinted ? 0xffffff : src.color, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('void main() {', `void main() {
        if (vFade < 0.99) {
          vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
          float b = mod(p.x * 2.0 + p.y * 3.0 + floor(p.y / 2.0) * 5.0, 8.0) / 8.0; // kleines Ordered-Dither-Muster
          if (b > vFade) discard;
        }`);
  };
  m.customProgramCacheKey = () => 'treefade';
  return m;
}

export class Trees {
  /** @param file  Sammeldatei mit den Varianten (props = Bäume; glutsand = Kakteen, Palmen …) */
  constructor(root, file = 'props', tile = 48) {
    this.root = root;
    this.file = file;
    this.tile = tile;         // Kachelgröße (m): je Sorte und Kachel ein InstancedMesh
    this.items = [];          // { v, x, y, z, s, ry, color, fade, r }
    this.meshes = [];         // { mesh, fade: Float32Array, attr, ids }
  }

  static available() { return Models.has('props'); }

  add(variant, x, y, z, s, ry, color, fadeable = false, r = 2) {
    this.items.push({ v: variant, x, y, z, s, ry, color, fadeable, r, opacity: 1 });
  }

  build() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    // Je Sorte und Kachel (48 m) ein InstancedMesh: was nicht im Bild/Schattenbereich liegt, fällt weg
    const tiles = new Map();
    for (const it of this.items) {
      const k = `${it.v}|${Math.floor(it.x / this.tile)},${Math.floor(it.z / this.tile)}`;
      if (!tiles.has(k)) tiles.set(k, []);
      tiles.get(k).push(it);
    }
    for (const [key, list] of tiles) {
      const v = key.split('|')[0];
      const parts = Models.partGeometries(this.file, v);
      if (!parts) continue;
      for (const { material, geos } of parts) {
        const geo = mergeGeometries(geos.map((g) => g.index ? g.toNonIndexed() : g)) || geos[0];
        const fade = new Float32Array(list.length).fill(1);
        const attr = new THREE.InstancedBufferAttribute(fade, 1);
        attr.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('aFade', attr);
        const tinted = LEAF.test(material.name || '');
        const mesh = new THREE.InstancedMesh(geo, fadeMaterial(material, tinted), list.length);
        list.forEach((it, i) => {
          pos.set(it.x, it.y, it.z);
          mesh.setMatrixAt(i, m4.compose(pos, q.setFromEuler(e.set(0, it.ry, 0)), sc.setScalar(it.s)));
          if (tinted) mesh.setColorAt(i, col.setHex(it.color));
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.dynamic = true;     // Ausblenden ändert aFade
        mesh.computeBoundingSphere();
        this.root.add(mesh);
        this.meshes.push({ mesh, attr, list });
      }
    }
  }

  /** Bäume zwischen Kamera (Süden, +z) und Figur ausblenden */
  updateFading(dt, target) {
    let changed = false;
    for (const it of this.items) {
      if (!it.fadeable) continue;
      const dz = it.z - target.z;
      const hides = dz > -1 && dz < 7 && Math.abs(it.x - target.x) < it.r + 0.6;
      const goal = hides ? 0.3 : 1;
      if (Math.abs(it.opacity - goal) < 0.01) continue;
      it.opacity += (goal - it.opacity) * Math.min(1, dt * 8);
      changed = true;
    }
    if (!changed) return;
    for (const m of this.meshes) {
      let dirty = false;
      m.list.forEach((it, i) => { if (m.attr.array[i] !== it.opacity) { m.attr.array[i] = it.opacity; dirty = true; } });
      if (dirty) m.attr.needsUpdate = true;
    }
  }
}
