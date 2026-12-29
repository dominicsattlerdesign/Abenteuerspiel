import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ToonMaterial } from './Materials.js';
import { Models } from './Models.js';
import { LOD_BUFFER } from '../data/graphics.js';

/**
 * Bäume aus den Blender-Varianten (props.glb), alle Bäume einer Variante in EINEM InstancedMesh
 * pro Material → wenige Draw-Calls, auch bei Hunderten Bäumen.
 *
 * Laub bekommt eine Farbe pro Baum (instanceColor). Bäume, die die Figur verdecken, werden
 * per „Raster-Durchsicht“ (Dithering) ausgeblendet: Pixel werden in einem feinen Muster
 * weggelassen – das braucht keine Sortierung durchsichtiger Objekte und wirkt sauber.
 *
 * LOD: Bäume weiter weg als `impostorDistance` (Grafikstufe) werden als flache Bild-Tafel („Impostor“)
 * gezeichnet. Das Bild wird beim Bauen einmal pro Sorte aus genau der Spielkamera-Richtung gerendert –
 * die Kamera dreht sich nie, deshalb sieht die Tafel aus wie der echte Baum. Um die Grenze herum gibt es
 * eine Pufferzone (LOD_BUFFER), damit Bäume beim Hin- und Herlaufen nicht flackernd umspringen.
 */

/** Blickrichtung der Spielkamera (zur Kamera hin) – muss zu CAMERA.offset in config.js passen */
export const VIEW_DIR = new THREE.Vector3(0, 15, 12).normalize();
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

/** Renderer zum Vorab-Rendern der Impostor-Bilder (setzt Game beim Start) */
let RENDERER = null;
export function setTreeRenderer(r) { RENDERER = r; }
const IMPOSTOR_CACHE = new Map();   // 'datei|sorte' -> { color, mask, w, b, t } (bleibt für alle Gebiete)

/** Bild + Laub-Maske einer Baumsorte aus der Kamera-Richtung rendern */
function bakeImpostor(file, variant, parts, lights) {
  const key = `${file}|${variant}|${lights?.key || ''}`;
  if (IMPOSTOR_CACHE.has(key)) return IMPOSTOR_CACHE.get(key);
  if (!RENDERER) return null;
  const scene = new THREE.Scene();
  const maskScene = new THREE.Scene();
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const { material, geos } of parts) {
    const leaf = LEAF.test(material.name || '');
    for (const g of geos) {
      scene.add(new THREE.Mesh(g, new ToonMaterial({ color: leaf ? 0xffffff : material.color, flatShading: true })));
      maskScene.add(new THREE.Mesh(g, leaf ? white : black));
    }
  }
  // dasselbe Licht wie im Gebiet: Himmel/Boden + tiefe Sonne von links vorne (ohne Licht: Ersatzwerte)
  const hemi = lights?.hemi ? lights.hemi.clone() : new THREE.HemisphereLight(0xcfe0ff, 0x4a5a3a, 1.2);
  const sun = lights?.sun ? new THREE.DirectionalLight(lights.sun.color, lights.sun.intensity) : new THREE.DirectionalLight(0xffe2b0, 2.2);
  sun.position.copy(lights?.offset || new THREE.Vector3(-17, 17, 11));
  scene.add(hemi, sun);
  // Ausmaß des Baums in Kamera-Ebene (rechts = x, oben = up)
  const up = new THREE.Vector3(0, VIEW_DIR.z, -VIEW_DIR.y);
  const box = new THREE.Box3(); scene.traverse((o) => { if (o.isMesh) box.expandByObject(o); });
  let w = 0, b = Infinity, t = -Infinity;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const v = new THREE.Vector3(x, y, z);
    w = Math.max(w, Math.abs(x)); b = Math.min(b, v.dot(up)); t = Math.max(t, v.dot(up));
  }
  w *= 1.02;
  const cam = new THREE.OrthographicCamera(-w, w, t, b, 0.1, 100);
  cam.position.copy(VIEW_DIR).multiplyScalar(40); cam.up.copy(up); cam.lookAt(0, 0, 0);
  const H = 256, W = Math.max(32, Math.round(H * (2 * w) / (t - b) / 8) * 8);
  const rt = () => {
    const r = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    r.texture.generateMipmaps = true; r.texture.minFilter = THREE.LinearMipmapLinearFilter;
    return r;
  };
  const color = rt(), mask = rt();
  const prev = RENDERER.getRenderTarget(), prevCol = RENDERER.getClearColor(new THREE.Color()), prevA = RENDERER.getClearAlpha();
  const prevShadow = RENDERER.shadowMap.enabled; RENDERER.shadowMap.enabled = false;
  RENDERER.setClearColor(0x000000, 0);
  RENDERER.setRenderTarget(color); RENDERER.clear(); RENDERER.render(scene, cam);
  RENDERER.setRenderTarget(mask); RENDERER.clear(); RENDERER.render(maskScene, cam);
  RENDERER.setRenderTarget(prev); RENDERER.setClearColor(prevCol, prevA); RENDERER.shadowMap.enabled = prevShadow;
  scene.traverse((o) => { if (o.isMesh) o.material.dispose(); });
  const out = { color: color.texture, mask: mask.texture, w, b, t };
  IMPOSTOR_CACHE.set(key, out);
  return out;
}

/** Tafel-Material: Bild unbeleuchtet (Licht ist schon eingebacken), Laub in der Farbe des Baums */
function impostorMaterial(imp) {
  const m = new THREE.MeshBasicMaterial({ map: imp.color, alphaTest: 0.5, fog: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.maskMap = { value: imp.mask };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D maskMap;')
      .replace('#include <color_fragment>', `
        #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
          diffuseColor.rgb *= mix(vec3(1.0), vColor, texture2D(maskMap, vMapUv).r);
        #endif`);
  };
  m.customProgramCacheKey = () => 'treeImpostor';
  return m;
}

export class Trees {
  /** @param file  Sammeldatei mit den Varianten (props = Bäume; glutsand = Kakteen, Palmen …) */
  constructor(root, file = 'props', tile = 48) {
    this.root = root;
    this.file = file;
    this.tile = tile;         // Kachelgröße (m): je Sorte und Kachel ein InstancedMesh
    this.items = [];          // { v, x, y, z, s, ry, color, fade, r }
    this.meshes = [];         // { mesh, attr, list, order }: je Sorte, Kachel und Material
    this.impostors = [];      // { mesh, list }: je Sorte eine Tafel-Sammlung für ferne Bäume
    this.lodDist = Infinity;  // ab hier Tafel (Grafikstufe → impostorDistance)
    this.lights = null;       // { hemi, sun, key }: Licht des Gebiets für die Tafel-Bilder (setzt World)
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
          it.mat ||= m4.compose(pos, q.setFromEuler(e.set(0, it.ry, 0)), sc.setScalar(it.s)).clone();
          it.lod = 'full';
          mesh.setMatrixAt(i, it.mat);
          if (tinted) mesh.setColorAt(i, col.setHex(it.color));
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.dynamic = true;     // Ausblenden ändert aFade
        mesh.userData.cull = 'view';      // Sichtweite der Grafikstufe (World._updateDetail)
        mesh.computeBoundingSphere();     // einmal mit ALLEN Bäumen der Kachel – bleibt so, auch wenn LOD welche abgibt
        this.root.add(mesh);
        this.meshes.push({ mesh, attr, list, order: list, tinted });
      }
    }
    this._buildImpostors();
  }

  /** Je Sorte eine Tafel-Sammlung (InstancedMesh aus Rechtecken), anfangs leer */
  _buildImpostors() {
    const byVariant = new Map();
    for (const it of this.items) { if (!byVariant.has(it.v)) byVariant.set(it.v, []); byVariant.get(it.v).push(it); }
    const up = new THREE.Vector3(0, VIEW_DIR.z, -VIEW_DIR.y), right = new THREE.Vector3(1, 0, 0);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (const [v, list] of byVariant) {
      const parts = Models.partGeometries(this.file, v);
      const imp = parts && bakeImpostor(this.file, v, parts, this.lights);
      if (!imp) continue;
      // Rechteck in der Kamera-Ebene durch den Stammfuß
      const geo = new THREE.BufferGeometry();
      const c = (x, y) => right.clone().multiplyScalar(x).addScaledVector(up, y);
      const p = [c(-imp.w, imp.b), c(imp.w, imp.b), c(imp.w, imp.t), c(-imp.w, imp.t)];
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((q) => [q.x, q.y, q.z]), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const mesh = new THREE.InstancedMesh(geo, impostorMaterial(imp), list.length);
      list.forEach((it, i) => {
        it.card = m4.makeScale(it.s, it.s, it.s).setPosition(it.x, it.y, it.z).clone();
        mesh.setMatrixAt(i, it.card);
        mesh.setColorAt(i, col.setHex(it.color));
      });
      mesh.computeBoundingSphere();
      mesh.count = 0;
      mesh.userData.dynamic = true;
      mesh.name = `impostor_${v}`;
      this.root.add(mesh);
      this.impostors.push({ mesh, list });
    }
  }

  /**
   * Nah = echter Baum, fern = Tafel. Mit Pufferzone: umgeschaltet wird erst LOD_BUFFER Meter hinter der Grenze.
   * Nur wenn sich etwas ändert, werden die Instanz-Listen neu geschrieben.
   */
  updateLod(focus, dist, vis = null) {
    this.lodDist = dist;
    if (!this.impostors.length) dist = Infinity;
    let changed = false;
    for (const it of this.items) {
      const d = Math.hypot(it.x - focus.x, it.z - focus.z);
      // nicht im Bild und wirft keinen Schatten ins Bild → gar nicht zeichnen (vis: World, Ausdünnen pro Stück)
      const want = vis && !vis(it) ? 'off'
        : (it.lod === 'full' ? (d > dist + LOD_BUFFER ? 'far' : 'full') : (d < dist ? 'full' : 'far'));
      if (want !== it.lod) { it.lod = want; changed = true; }
    }
    if (!changed) return false;
    const col = new THREE.Color();
    for (const m of this.meshes) {
      m.order = m.list.filter((it) => it.lod === 'full');
      m.order.forEach((it, i) => {
        m.mesh.setMatrixAt(i, it.mat);
        if (m.tinted) m.mesh.setColorAt(i, col.setHex(it.color));
        m.attr.array[i] = it.opacity;
      });
      m.mesh.count = m.order.length;
      m.mesh.instanceMatrix.needsUpdate = true;
      if (m.mesh.instanceColor) m.mesh.instanceColor.needsUpdate = true;
      m.attr.needsUpdate = true;
    }
    for (const im of this.impostors) {
      let k = 0;
      for (const it of im.list) if (it.lod === 'far') {
        im.mesh.setMatrixAt(k, it.card); im.mesh.setColorAt(k, col.setHex(it.color)); k++;
      }
      im.mesh.count = k;
      im.mesh.instanceMatrix.needsUpdate = true;
      if (im.mesh.instanceColor) im.mesh.instanceColor.needsUpdate = true;
    }
    return true;
  }

  /** Wie viele Bäume gerade echt bzw. als Tafel gezeichnet werden (Debug-Anzeige) */
  lodStats() {
    let full = 0, far = 0;
    for (const it of this.items) if (it.lod === 'far') far++; else if (it.lod === 'full') full++;
    return { full, far };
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
      m.order.forEach((it, i) => { if (m.attr.array[i] !== it.opacity) { m.attr.array[i] = it.opacity; dirty = true; } });
      if (dirty) m.attr.needsUpdate = true;
    }
  }
}
