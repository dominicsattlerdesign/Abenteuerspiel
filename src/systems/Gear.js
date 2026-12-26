import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ToonMaterial } from './Materials.js';
import { ITEM_PALETTE, PALETTE } from '../data/palette.js';
import { Models, makeGltfLoader, floatAttributes } from './Models.js';
import { applyGearDetail, matType } from './HeroDetail.js';
import { familyOfModel } from '../data/items.js';

/**
 * Waffen, Schilde, Köcher und Scheiden aus Blender (blender/build_weapons.py →
 * assets/models/weapons/<modelId>.glb). Dasselbe Modell erscheint am Helden, als Beute,
 * im Laden und im Icon.
 *
 * Beim Laden wird jedes Modell zu wenigen Meshes zusammengefasst (Farbe je Eckpunkt):
 *   matt     Holz, Leder, Stoff
 *   metall   Eisen, Stahl, Messing, Bronze, altes Gold – mit hellem Glanzrand (Fresnel)
 *   glow…    leuchtende Runen, Steine, Samen – eigenes Material (Bloom)
 * Teile „float_…“ schweben leicht auf und ab (z. B. der Kristall des legendären Stabs).
 */
const FILES = import.meta.glob('/assets/models/weapons/*.glb', { eager: true, query: '?url', import: 'default' });
const METALS = new Set(['iron', 'steel', 'bronze', 'brass', 'oldGold', 'copper', 'frostSteel', 'ironBlade', 'frostBlade']);
/** Gletschereis (Regionswaffen Frostzinnen): glatt, mit leichtem Eigenleuchten und hellem Rand */
const ICE = new Set(['glacier', 'glacierDeep']);
/** Leuchtfarben (wie blender/itemkit.py) */
const GLOW = { glowRune: 0xe0a85a, glowGem: 0x9fc2e0, glowAmber: 0xe8a64a, glowSeed: 0xf0c060, glowtrim: 0xc9a24e,
  glowEmber: 0xe8783a, glowIce: 0x9fd4e8, glowSpark: 0xf0d860,
  glowSun: 0xf0b04a, glowSpore: 0xb6d07a, glowVenom: 0x9cc84a, glowFrost: 0x8fd2f2 };
const templates = {};   // modelId → [{ geometry, kind, color, float }]
let loading = null;

/** Wo am Helden ein Modell hängt (Andockpunkte aus build_heroes.py → socket_<name>) */
export function gearSocket(modelId) {
  const kind = familyOfModel(modelId || '');
  return { sword: 'sword', axe: 'sword', mace: 'sword', staff: 'hand_r', nature: 'hand_r', bow: 'hand_l',
    shield: 'shield', quiver: 'quiver', scabbard: 'hip' }[kind] || 'hand_r';
}

const baseName = (n) => (n || '').replace(/[._]\d+$/, '');
const colorOf = (n) => ITEM_PALETTE[n] ?? PALETTE[n] ?? GLOW[n] ?? 0xff00ff;

function decodeDataUrl(url) {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

function buildTemplate(scene) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let float = null;
    for (let n = o; n; n = n.parent) if (/^float_/.test(n.name || '')) float = n.name;
    const name = baseName(o.material?.name);
    const kind = name.startsWith('glow') ? name : METALS.has(name) ? 'metal' : ICE.has(name) ? 'ice' : 'matte';
    const key = `${float || ''}|${kind}`;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld);
    const c = new THREE.Color(colorOf(name)), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Materialart für die Detailtextur (Metall, Leder/Holz, Stoff); Leuchtteile ohne
    if (!kind.startsWith('glow')) g.setAttribute('mtype', new THREE.BufferAttribute(new Float32Array(n).fill(matType(name)), 1));
    if (!groups.has(key)) groups.set(key, { kind, float: !!float, geos: [] });
    groups.get(key).geos.push(g);
  });
  return [...groups.values()].map(({ kind, float, geos }) => {
    const geometry = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    if (geos.length > 1) geos.forEach((g) => g.dispose());
    geometry.computeBoundingSphere();
    return { geometry, kind, float, color: GLOW[kind] };
  });
}

/** Toon-Material mit hellem Glanzrand (Metall) */
function metalMaterial() {
  const m = new ToonMaterial({ name: 'metal', vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
      outgoingLight = outgoingLight * 1.08 + vec3(1.0, 0.94, 0.82) * fres * 0.42;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gear_metal';
  return m;
}

/** Eis: leicht selbstleuchtend, kühler heller Rand (wirkt durchscheinend) */
function iceMaterial() {
  const m = new ToonMaterial({ name: 'ice', vertexColors: true, emissive: 0x2a4a60, emissiveIntensity: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.0);
      outgoingLight = outgoingLight * 1.05 + vec3(0.75, 0.92, 1.0) * fres * 0.55;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gear_ice';
  return m;
}

function materialFor(part) {
  if (part.kind === 'metal') return metalMaterial();
  if (part.kind === 'ice') return iceMaterial();
  if (part.kind === 'matte') return new ToonMaterial({ name: 'matte', vertexColors: true });
  return new ToonMaterial({ name: part.kind, color: part.color, emissive: part.color, emissiveIntensity: 1.6 });
}

/**
 * Rüstungsteile gibt es nur am Helden (gehäutet). Für Beute, Laden und Icon wird das Teil aus
 * held_m.glb in Ruhehaltung kopiert: modelId „knight_helm_2“ → Teil „armor_helm_knight_2“.
 */
function armorTemplate(id) {
  const m = /^(knight|sorceress|ranger|druid)_(helm|body|gloves|boots)_(\d)$/.exec(id || '');
  if (!m) return null;
  const part = Models.part('hero_m', `armor_${m[2]}_${m[1]}_${m[3]}`) || Models.part('hero_w', `armor_${m[2]}_${m[1]}_${m[3]}`);
  if (!part) return null;
  templates[id] = buildTemplate(part);
  return templates[id];
}

export const Gear = {
  /** Alle Waffenmodelle laden (beim Spielstart, klein: ~25 Dateien) */
  loadAll() {
    if (loading) return loading;
    const loader = makeGltfLoader();
    loading = Promise.all(Object.entries(FILES).map(async ([path, url]) => {
      const id = path.split('/').pop().replace(/\.glb$/, '');
      try {
        const gltf = url.startsWith('data:') ? await loader.parseAsync(decodeDataUrl(url), '') : await loader.loadAsync(url);
        floatAttributes(gltf.scene);
        templates[id] = buildTemplate(gltf.scene);
      } catch (err) {
        console.warn(`Waffenmodell ${id} fehlt`, err);
      }
    }));
    return loading;
  },

  has(id) { return !!(templates[id] || armorTemplate(id)); },
  list() { return Object.keys(templates); },

  /**
   * Kopie eines Modells (Geometrie geteilt, Materialien eigen).
   * @param {string} id  modelId, z. B. 'sword_2'
   * @param {object} [o] legendary: Glanz/Leuchten verstärken
   */
  create(id, o = {}) {
    const parts = templates[id] || armorTemplate(id);
    if (!parts) return null;
    const g = new THREE.Group();
    g.name = `gear_${id}`;
    for (const p of parts) {
      const mat = materialFor(p);
      if (o.legendary && mat.emissive && p.kind === 'metal') { mat.emissive.setHex(0x6a4210); mat.emissiveIntensity = 0.35; }
      const mesh = new THREE.Mesh(p.geometry, mat);
      mesh.userData.sharedGeometry = true;
      mesh.castShadow = true;
      if (p.float) {
        const ph = Math.random() * 6;
        mesh.onBeforeRender = () => {
          const t = performance.now() / 1000;
          mesh.position.y = Math.sin(t * 2 + ph) * 0.018;
        };
      }
      g.add(mesh);
    }
    applyGearDetail(g);   // Detailtextur, Abnutzung (je Grafikstufe; „Sehr niedrig“ ohne)
    return g;
  },
};
