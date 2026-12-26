import * as THREE from 'three';
import { OUTLINE } from '../data/palette.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DECOR_CELL } from '../data/graphics.js';

/**
 * Einheitliches Material für das ganze Spiel (siehe ART_STYLE.md):
 * MeshToonMaterial mit einer 4-stufigen Verlaufs-Map → weiche Cartoon-Schattierung
 * mit klaren Hell-Dunkel-Stufen. Wird überall dort benutzt, wo früher Lambert stand.
 */
function makeGradient(steps) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; // harte Stufen
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
/** Helligkeit der 4 Licht-Stufen: Schatten, Halbschatten, Licht, Glanzlicht */
export const TOON_GRADIENT = makeGradient([105, 165, 225, 255]);

// ---------------------------------------------------------------------------
//  Atmosphäre im Material (ART_STYLE.md → Umgebungsstimmung)
// ---------------------------------------------------------------------------
/**
 * Gemeinsame Werte für alle Toon-Materialien. Gesetzt von src/systems/Atmosphere.js je Gebiet/Stimmung
 * und Grafikstufe; 0 = aus (Dorf, Wüste, Innenräume sehen aus wie vorher).
 *   uRim         Kantenlicht (helle Ränder gegen den Dunst)
 *   uCookie      wandernde Lichtflecken der Blätter auf Oberseiten (nur wo Sonne hinkommt: steckt im direkten Licht)
 *   uMist        treibender Bodennebel (nach unten dichter, in Schwaden)
 */
export const ATMOS = {
  uAtmTime: { value: 0 },
  uRim: { value: 0 }, uRimColor: { value: new THREE.Color(0xffffff) },
  uCookie: { value: 0 }, uCookieScale: { value: 0.42 },
  uMist: { value: 0 }, uMistColor: { value: new THREE.Color(0xffffff) }, uMistHeight: { value: 1.8 },
};

const ATM_PARS = /* glsl */`
uniform float uAtmTime, uRim, uCookie, uCookieScale, uMist, uMistHeight;
uniform vec3 uRimColor, uMistColor;
varying vec3 vAtmW; varying vec3 vAtmN;
float atmWave(vec2 p) { return sin(p.x) * sin(p.y) * 0.5 + sin(p.x * 0.63 + p.y * 0.81 + 1.7) * 0.5; }`;

/** Hängt Kantenlicht, Lichtflecken und Bodennebel in einen Toon-Shader */
function injectAtmosphere(sh) {
  if (sh.vertexShader.includes('vAtmW')) return;
  Object.assign(sh.uniforms, ATMOS);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAtmW;\nvarying vec3 vAtmN;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 atmW = vec4(transformed, 1.0);
      vec3 atmN = objectNormal;
      #ifdef USE_INSTANCING
        atmW = instanceMatrix * atmW; atmN = mat3(instanceMatrix) * atmN;
      #endif
      vAtmW = (modelMatrix * atmW).xyz;
      vAtmN = normalize(mat3(modelMatrix) * atmN);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + ATM_PARS)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (uCookie > 0.0) {
        // Lichtflecken: zwei langsam wandernde Wellenmuster; nur auf Oberseiten, nur im Sonnenlicht
        vec2 cp = vAtmW.xz * uCookieScale;
        float ck = atmWave(cp * 2.3 + vec2(uAtmTime * 0.21, -uAtmTime * 0.17)) + 0.6 * atmWave(cp * 5.1 + vec2(-uAtmTime * 0.35, uAtmTime * 0.27));
        ck = smoothstep(-0.25, 0.65, ck);
        reflectedLight.directDiffuse *= mix(1.0, mix(0.5, 1.45, ck), uCookie * clamp(vAtmN.y, 0.0, 1.0));
      }`)
    .replace('#include <opaque_fragment>', `
      if (uRim > 0.0) {
        // Kantenlicht: Flächen, die fast seitlich zur Kamera stehen, leuchten in der Dunstfarbe auf
        float atmF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += uRimColor * atmF * uRim * (0.55 + 0.45 * clamp(vAtmN.y + 0.5, 0.0, 1.0));
      }
      #include <opaque_fragment>`)
    .replace('#include <fog_fragment>', `#include <fog_fragment>
      if (uMist > 0.0) {
        // Bodennebel: nach unten dichter, in treibenden Schwaden
        float atmH = clamp(1.0 - vAtmW.y / uMistHeight, 0.0, 1.0);
        atmH *= smoothstep(20.0, 42.0, length(vViewPosition));   // erst hinter der Figur: Spielfläche bleibt klar
        vec2 mp = vAtmW.xz * 0.075 + vec2(uAtmTime * 0.03, uAtmTime * 0.012);
        float atmM = smoothstep(-0.35, 0.9, atmWave(mp * 1.7) + 0.5 * atmWave(mp * 3.9 + 2.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistColor, uMist * atmH * atmH * atmM);
      }`);
}

/** Drop-in-Ersatz für MeshLambertMaterial: gleiche Parameter, aber Toon-Look (+ Atmosphäre) */
export class ToonMaterial extends THREE.MeshToonMaterial {
  constructor(params = {}) {
    const { reflectivity, ...rest } = params; // Lambert-only Werte ignorieren
    super({ gradientMap: TOON_GRADIENT, ...rest });
  }
  // Eigene Shader-Anpassungen (Wind, Durchsicht …) bleiben möglich: sie laufen zuerst, danach die Atmosphäre
  get onBeforeCompile() {
    return this._atmObc ||= (sh, r) => { this._userObc?.(sh, r); injectAtmosphere(sh); };
  }
  set onBeforeCompile(fn) { this._userObc = fn; }
  customProgramCacheKey() { return `atm|${this._userObc ? this._userObc.toString() : ''}`; }
}

/** Kurzform: Toon-Material in einer Farbe (geteilt, wenn keine Extras) */
const CACHE = new Map();
export function toon(color, extra) {
  if (extra) return new ToonMaterial({ color, flatShading: true, ...extra });
  if (!CACHE.has(color)) CACHE.set(color, new ToonMaterial({ color, flatShading: true }));
  return CACHE.get(color);
}

// ---------------------------------------------------------------------------
//  Konturen (invertierte Hülle)
// ---------------------------------------------------------------------------
const OUTLINE_MATS = new Map();
/** Mindestbreite der Konturen: 2 · Pixel / Bildhöhe in Pixeln (PostFX hält das bei Größenänderung aktuell) */
let outlineMinPx = 1.3, outlineViewH = 800;
const OUTLINE_PX = { value: (2 * outlineMinPx) / outlineViewH };
export function setOutlineViewport(heightPx) { outlineViewH = Math.max(1, heightPx); OUTLINE_PX.value = (2 * outlineMinPx) / outlineViewH; }
/** Debug (Vorher/Nachher): an = Mindestbreite 1,3 px; aus = alte Konturen in reinen Metern */
export function setOutlineFix(on) { outlineMinPx = on ? 1.3 : 0; setOutlineViewport(outlineViewH); }
let outlinesOn = true;
/** Debug (src/debug/RenderDebug.js): alle Konturen ein-/ausblenden */
export function setOutlinesVisible(on) {
  outlinesOn = on;
  for (const m of OUTLINE_MATS.values()) m.visible = on;
}

/**
 * Material für die Kontur: Rückseiten, entlang gemittelter Normalen nach außen geschoben.
 * Gemittelte Normalen („outlineNormal“) sorgen dafür, dass auch kantige Formen (Würfel,
 * flach schattierte Kugeln) eine geschlossene Kontur ohne Lücken an den Ecken bekommen.
 * Funktioniert auch mit Skelett-Animation (die Verschiebung passiert vor dem Skinning).
 */
/** Gesichtsteile (Materialnamen aus build_human.py): bekommen keine Konturhülle */
export const FACE_PARTS = /^(eye_white|iris|pupil|eye_glint|brow|lash)([._]\d+)*$/;
/** Tiefenversatz der Konturhülle für Figuren mit Gesicht (Meter) */
export const FACE_PUSH = 0.08;

export function outlineMaterial(color = OUTLINE.color, width = OUTLINE.width, push = 0) {
  const key = `${color}_${width.toFixed(4)}_${push.toFixed(3)}`;
  if (OUTLINE_MATS.has(key)) return OUTLINE_MATS.get(key);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOutlinePx = OUTLINE_PX;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 outlineNormal;\nattribute vec2 card;\nuniform float uOutlinePx;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        // Breite in Metern, aber nie schmaler als ~1,3 Bildpunkte: sonst zerfällt die Kontur auf Abstand
        // in Stückchen, die beim Bewegen der Kamera an- und ausgehen (Flackern, siehe FEHLERBERICHT.md)
        float olDepth = projectionMatrix[2][3] == 0.0 ? 1.0 : -(modelViewMatrix * vec4(position, 1.0)).z;
        float olScale = max(1e-4, length(modelMatrix[0].xyz));
        float olW = max(${width.toFixed(4)}, olDepth * uOutlinePx / projectionMatrix[1][1] / olScale);
        transformed += normalize(outlineNormal) * olW;`);
    // Figuren: die Hülle nur in der Tiefe ein Stück nach hinten schieben (Bildlage bleibt gleich).
    // Sonst sticht sie in Mulden (Augenhöhlen, Mundwinkel, Haarbüschel) durch die Oberfläche
    // und malt dort schwarze Flecken ins Gesicht (siehe FEHLERBERICHT.md, Punkt 4).
    if (push > 0) sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 olBack = projectionMatrix * (mvPosition - vec4(0.0, 0.0, ${push.toFixed(3)}, 0.0));
        gl_Position.z = olBack.z / olBack.w * gl_Position.w;`);
    // Haar-Strähnenebenen bekommen keine Kontur (sonst dicke Ränder um durchsichtige Bänder): aus dem Bild schieben
    sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
        if (card.x > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
  };
  m.customProgramCacheKey = () => `outline_${key}`;
  m.userData.isOutline = true;
  m.visible = outlinesOn;
  OUTLINE_MATS.set(key, m);
  return m;
}

/** Gemittelte Normalen je Eckpunkt-Position (einmal pro Geometrie berechnet) */
function ensureOutlineNormals(geo) {
  if (geo.attributes.outlineNormal) return;
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  if (!nor) geo.computeVertexNormals();
  const n = geo.attributes.normal;
  const map = new Map(), keyOf = (i) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = keyOf(i);
    const v = map.get(k) || [0, 0, 0];
    v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i);
    map.set(k, v);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = map.get(keyOf(i)), l = Math.hypot(v[0], v[1], v[2]) || 1;
    out.set([v[0] / l, v[1] / l, v[2] / l], i * 3);
  }
  geo.setAttribute('outlineNormal', new THREE.BufferAttribute(out, 3));
}

/**
 * Hängt eine Kontur an alle (sichtbaren) Meshes eines Objekts.
 * @param {THREE.Object3D} obj
 * @param {object} [o] color, width (in Metern; Objektskalierung wird ausgeglichen), skip(mesh) -> bool,
 *   push (Meter, Tiefenversatz der Hülle nach hinten; für Figuren mit Gesichtern)
 */
export function addOutline(obj, o = {}) {
  const color = o.color ?? OUTLINE.color;
  obj.updateMatrixWorld(true);
  const meshes = [];
  obj.traverse((m) => {
    if (!m.isMesh || m.userData.noOutline || m.material?.userData?.isOutline) return;
    if (m.material?.transparent || m.material?.isMeshBasicMaterial || m.isInstancedMesh) return; // Effekte, Augen, Ringe
    if (FACE_PARTS.test(m.material?.name || '')) return;   // Augen, Brauen, Wimpern: keine Kontur
    if (o.skip?.(m)) return;
    meshes.push(m);
  });
  const s = new THREE.Vector3();
  for (const m of meshes) {
    ensureOutlineNormals(m.geometry);
    m.getWorldScale(s);
    const w = (o.width ?? OUTLINE.width) / Math.max(0.01, (s.x + s.y + s.z) / 3);
    const mat = outlineMaterial(color, Math.round(w * 1000) / 1000, o.push ?? 0);
    let hull;
    if (m.isSkinnedMesh) {
      hull = new THREE.SkinnedMesh(m.geometry, mat); hull.bind(m.skeleton, m.bindMatrix);
      if (m.boundingSphere) hull.boundingSphere = m.boundingSphere.clone();
    }
    else hull = new THREE.Mesh(m.geometry, mat);
    if (m.geometry.morphAttributes.position) {
      // Hülle folgt Formzielen (Ausdrücke, Gesichtsform): gleiche Einflüsse wie das Mesh (gemeinsames Feld)
      hull.updateMorphTargets();
      if (m.morphTargetInfluences) hull.morphTargetInfluences = m.morphTargetInfluences;
    }
    hull.userData.sharedGeometry = true;
    hull.userData.noOutline = true;
    hull.castShadow = false; hull.receiveShadow = false;
    hull.frustumCulled = m.frustumCulled;
    hull.raycast = () => {};
    m.add(hull);
  }
  return meshes.length;
}

/**
 * Eine gemeinsame Kontur für viele feste Teile (z. B. Dorf-Deko, je Material schon zusammengefügt):
 * statt einer Hülle je Mesh nur eine Hülle für alle – ein Zeichenaufruf statt vieler.
 * Die Meshes müssen unbewegt sein; ihre Lage wird in die Hülle eingerechnet (relativ zu `parent`).
 */
/** Schlüssel für das Aussehen eines Materials: gleicher Schlüssel = darf gemeinsam gezeichnet werden */
export function matLook(m) {
  if (m.map || m.emissiveMap || m.userData?.isOutline) return m.uuid;
  const hex = (c) => (c ? c.getHexString() : '-');
  return [m.type, (m.name || '').replace(/[._]\d+$/, ''), hex(m.color), hex(m.emissive), m.emissiveIntensity ?? '',
    m.transparent ? m.opacity : 1, m.side, !!m.vertexColors].join('/');
}

/** Schlüssel für das Format einer Geometrie: nur gleiche Formate lassen sich zusammenfügen */
export function geoLook(g) {
  return Object.keys(g.attributes).sort().map((k) => {
    const a = g.attributes[k];
    return `${k}:${a.itemSize}:${a.normalized ? 1 : 0}:${a.array.constructor.name}`;
  }).join(',') + (g.morphAttributes.position ? '|morph' : '');
}

/** Geometrien zusammenfügen; klappt das nicht, bleibt jede einzeln (nichts verschwindet) */
/** Feld-Schlüssel für räumliches Zusammenfügen (Deko): Felder von DECOR_CELL m (src/data/graphics.js) */
export function cellKey(p) { return `${Math.floor(p.x / DECOR_CELL)},${Math.floor(p.z / DECOR_CELL)}`; }

export function mergeOrKeep(geos) {
  const geo = geos.length > 1 ? mergeGeometries(geos) : geos[0];
  return geo ? [geo] : geos;
}

export function addMergedOutline(parent, meshes, o = {}) {
  parent.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
  const geos = [];
  for (const m of meshes) {
    if (!m.isMesh || !m.geometry?.attributes.position) continue;
    m.updateMatrixWorld(true);
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', m.geometry.attributes.position.clone());
    if (m.geometry.index) g.setIndex(m.geometry.index.clone());
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    g.computeVertexNormals();
    geos.push(g);
  }
  const geo = geos.length && mergeGeometries(geos);
  if (!geo) return null;
  ensureOutlineNormals(geo);
  const hull = new THREE.Mesh(geo, outlineMaterial(o.color ?? OUTLINE.color, Math.round((o.width ?? OUTLINE.width) * 1000) / 1000, 0));
  hull.userData.noOutline = true;
  hull.castShadow = hull.receiveShadow = false;
  hull.raycast = () => {};
  hull.name = 'mergedOutline';
  parent.add(hull);
  return hull;
}


/**
 * Pfütze: spiegelt den Himmel (hell zur Kamera-abgewandten Seite), Wolkenschlieren ziehen langsam darüber,
 * ab und zu laufen kleine Wellenringe auseinander (Tropfen), Sonne blitzt. Schatten fallen weiter darauf.
 * Werte: PLAZA_LOOK (data/village.js). Zeit: PUDDLE_TIME (World/Terrain setzt sie jedes Bild).
 */
export const PUDDLE_TIME = { value: 0 };
export function puddleMaterial(L) {
  const m = new ToonMaterial({ color: L.puddle, emissive: L.puddleSky, emissiveIntensity: L.puddleGlow,
    transparent: true, opacity: L.puddleOpacity, depthWrite: false });
  const sky = new THREE.Color(L.puddleSky), cloud = new THREE.Color(L.puddleCloud ?? 0xf4efe4);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPudTime = PUDDLE_TIME;
    sh.uniforms.uPudSky = { value: sky };
    sh.uniforms.uPudCloud = { value: cloud };
    sh.uniforms.uPudRipple = { value: L.puddleRipple ?? 0.5 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPudW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPudW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPudW;
        uniform float uPudTime, uPudRipple;
        uniform vec3 uPudSky, uPudCloud;
        float pudH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float pudN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(pudH(i), pudH(i + vec2(1, 0)), f.x), mix(pudH(i + vec2(0, 1)), pudH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec2 w = vPudW.xz;
          // Wellenringe: je Zelle ein Tropfen, der zu zufälliger Zeit fällt
          float rip = 0.0;
          for (int k = 0; k < 2; k++) {
            vec2 q = w * 1.6 + float(k) * 3.7;
            vec2 c = floor(q);
            vec2 ctr = c + 0.2 + 0.6 * vec2(pudH(c), pudH(c + 5.3));
            float t = fract(uPudTime * 0.35 + pudH(c + 9.1));
            float d = length(q - ctr);
            rip += smoothstep(0.05, 0.0, abs(d - t * 0.55)) * (1.0 - t) * step(0.45, pudH(c + floor(uPudTime * 0.35 + pudH(c + 9.1))));
          }
          // Wolkenschlieren (gespiegelter Himmel), leicht verzerrt durch die Ringe
          float cl = pudN(vec2(w.x * 0.45 + uPudTime * 0.05, w.y * 0.9) + rip * 0.3);
          vec3 refl = mix(uPudSky, uPudCloud, smoothstep(0.45, 0.8, cl));
          float glint = step(0.93, pudN(w * 3.0 + vec2(uPudTime * 0.4, 0.0))) * 0.6;
          totalEmissiveRadiance = mix(totalEmissiveRadiance, refl * 0.4, 0.7) + uPudCloud * (rip * uPudRipple + glint * 0.6);
        }`);
  };
  return m;
}
