import * as THREE from 'three';
import {
  MATERIAL_LOOK, HAIR_CARDS, TRIM_PATTERN, MAT_TYPES, TYPE_TILE, TYPE_SCALE, TYPE_STRENGTH, DETAIL_TEX, GEAR_DETAIL_SCALE, WEAR, BOOT_DUST, FACE, EXPRESSIONS, SPRING,
} from '../data/heroDetail.js';
import { Quality } from './Quality.js';

/**
 * Detail der Spielfiguren (Zahlen: src/data/heroDetail.js)
 *
 *  • Oberflächen: prozedural gemalter Atlas (Haut, Stoffgewebe, Leder, gehämmertes Metall) mit Höhe und
 *    Normalen, 2048/1024/512 Pixel je Grafikstufe. Dreiplanar in Ruhehaltung aufgetragen (wandert nicht
 *    mit der Animation), Normalen über einen Tangentenrahmen aus Bildschirm-Ableitungen.
 *  • Abnutzung: Kanten (Wölbung je Ecke) an Metall und Leder heller, Kratzer, Stoffsäume unten dunkler.
 *  • Gesicht: weiche Wangen, Sommersprossen, Narben, Bartschatten – im Gesichtsraster um die Augen.
 *  • Stiefel: Staub, Sand oder Schnee je Gebiet.
 *  • Federn: Haar und Bart schwingen bei Bewegung nach (Feder-Dämpfer, im Vertex-Shader).
 *  • Gesicht lebt: Blinzeln, Blick, Ausdrücke (Formziele aus build_heroes.py).
 */

/** Materialart (Zahl) zu einem Materialnamen */
export function matType(name = '') {
  const n = name.replace(/([._]\d+)+$/, '');
  for (const [re, t] of MAT_TYPES) if (re.test(n)) return t;
  return 1;
}

// ---------------------------------------------------------------------------
//  Atlas: 2 × 2 Kacheln, R = Höhe, G/B = Normale (x/y), A = Zusatzmaske (Kratzer, Flecken, Punkte)
// ---------------------------------------------------------------------------
const ATLAS = new Map();

function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
/** kachelbares Wertrauschen (Periode p Zellen) */
function vnoise(u, v, p, s) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const g = (a, b) => hash(((a % p) + p) % p, ((b % p) + p) % p, s);
  const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(u, v, p, s, oct = 4) {
  let t = 0, amp = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { t += vnoise(u, v, p << o, s + o) * amp; n += amp; amp *= 0.5; }
  return t / n;
}
/** kachelbares Zellmuster: Abstand zum nächsten und zweitnächsten Punkt */
function cells(u, v, p, s) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % p) + p) % p, wy = ((cy % p) + p) % p;
    const dx = cx + hash(wx, wy, s) - x, dy = cy + hash(wx, wy, s + 7) - y;
    const d = dx * dx + dy * dy;
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return [Math.sqrt(d1), Math.sqrt(d2)];
}

/** Höhe und Zusatzmaske je Kachel an (u, v) ∈ [0, 1) */
const TILES = [
  // 0 Haut: feine Poren, kaum Relief; Maske = Sommersprossen-Punkte
  (u, v) => {
    const pores = 1 - Math.min(1, cells(u, v, 48, 3)[0] * 2.2);
    const h = 0.55 + 0.25 * fbm(u, v, 8, 1, 3) - 0.18 * pores * pores;
    const [d] = cells(u, v, 14, 21);
    return [h, Math.max(0, 1 - d * 3.2) * (hash(Math.floor(u * 14), Math.floor(v * 14), 5) > 0.35 ? 1 : 0)];
  },
  // 1 Stoff: Leinwandbindung (Kett- und Schussfäden abwechselnd oben); Maske = Flecken
  (u, v) => {
    const N = 16, x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const over = (xi + yi) % 2 === 0;
    const warp = Math.sin(Math.PI * fx), weft = Math.sin(Math.PI * fy);
    const along = over ? 0.75 + 0.25 * Math.sin(Math.PI * fy) : 0.75 + 0.25 * Math.sin(Math.PI * fx);
    let h = (over ? warp : weft) * along;
    h = 0.15 + 0.7 * h + 0.15 * fbm(u, v, 32, 2, 2);
    return [h, Math.max(0, fbm(u, v, 3, 9, 4) - 0.55) * 3];
  },
  // 2 Leder: Narbung (Zellen) + Falten; Maske = Abschürfungen
  (u, v) => {
    const [d1, d2] = cells(u, v, 22, 4);
    const grain = Math.min(1, (d2 - d1) * 2.4);
    const crease = Math.abs(fbm(u, v, 4, 8, 3) - 0.5) * 2;
    const h = 0.25 + 0.5 * grain + 0.25 * Math.min(1, crease * 3);
    return [h, Math.max(0, fbm(u, v, 5, 13, 4) - 0.52) * 3.5];
  },
  // 3 Metall: gehämmerte Dellen + feine Schliff-Linien; Maske = Kratzer
  (u, v) => {
    const [d1] = cells(u, v, 7, 6);
    const dent = 1 - Math.min(1, d1 * 1.4) ** 2;
    const brush = vnoise(u * 0.02, v, 256, 3) * 0.5 + vnoise(u * 0.05, v, 128, 5) * 0.5;
    const h = 0.55 - 0.3 * dent + 0.12 * brush;
    let sc = 0;
    for (let k = 0; k < 9; k++) {     // gerade Kratzer (kachelbar über Sinus)
      const a = hash(k, 1, 77) * Math.PI, ox = hash(k, 2, 77), oy = hash(k, 3, 77);
      const t = (u - ox) * Math.cos(a) + (v - oy) * Math.sin(a);
      const s2 = (u - ox) * -Math.sin(a) + (v - oy) * Math.cos(a);
      const line = Math.abs(Math.sin(t * Math.PI * (1 + k % 3)));
      const len = Math.max(0, Math.cos(s2 * Math.PI * 2) - 0.6) * 2.5;
      sc = Math.max(sc, Math.max(0, 1 - line * 90) * len);
    }
    return [h, Math.min(1, sc)];
  },
];

/** Atlas-Textur in Größe `size` (einmal je Größe berechnet) */
export function detailAtlas(size) {
  if (ATLAS.has(size)) return ATLAS.get(size);
  const half = size / 2, data = new Uint8Array(size * size * 4);
  const H = new Float32Array(half * half);
  for (let t = 0; t < 4; t++) {
    const ox = (t % 2) * half, oy = Math.floor(t / 2) * half;
    const mask = new Float32Array(half * half);
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      const [h, m] = TILES[t](x / half, y / half);
      H[y * half + x] = h; mask[y * half + x] = m;
    }
    const k = half / 64;   // Normalen-Stärke unabhängig von der Auflösung
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      const at = (xx, yy) => H[((yy + half) % half) * half + ((xx + half) % half)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k;
      const l = Math.hypot(dx, dy, 1);
      const i = ((oy + y) * size + ox + x) * 4;
      data[i] = Math.round(Math.min(1, Math.max(0, H[y * half + x])) * 255);
      data[i + 1] = Math.round((-dx / l * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((-dy / l * 0.5 + 0.5) * 255);
      data[i + 3] = Math.round(Math.min(1, mask[y * half + x]) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;   // Texturfilter: Grafikstufe (PostFX.setLevel)
  tex.needsUpdate = true;
  ATLAS.set(size, tex);
  return tex;
}

// ---------------------------------------------------------------------------
//  Geometrie: Materialart und Wölbung je Ecke
// ---------------------------------------------------------------------------
/** Wölbung (konvex > 0) je Ecke über gleiche Positionen gemittelt → Attribut „wear“ (0..1) */
export function addWear(geo) {
  const pos = geo.attributes.position, n = pos.count;
  const key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const ids = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) { const k = key(i); if (!map.has(k)) map.set(k, map.size); ids[i] = map.get(k); }
  const m = map.size, nrm = new Float32Array(m * 3), acc = new Float32Array(m), cnt = new Float32Array(m);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const idx = geo.index ? geo.index.array : null, tri = (idx ? idx.length : n) / 3;
  const I = (k) => (idx ? idx[k] : k);
  for (let t = 0; t < tri; t++) {   // Flächennormalen je Position aufsummieren
    const i0 = I(t * 3), i1 = I(t * 3 + 1), i2 = I(t * 3 + 2);
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
    for (const i of [i0, i1, i2]) { const j = ids[i] * 3; nrm[j] += e1.x; nrm[j + 1] += e1.y; nrm[j + 2] += e1.z; }
  }
  for (let t = 0; t < tri; t++) {
    const tr = [I(t * 3), I(t * 3 + 1), I(t * 3 + 2)];
    for (let s = 0; s < 3; s++) {
      const i = tr[s], j = ids[i];
      const L = Math.hypot(nrm[j * 3], nrm[j * 3 + 1], nrm[j * 3 + 2]) || 1;
      a.fromBufferAttribute(pos, i);
      for (const o of [tr[(s + 1) % 3], tr[(s + 2) % 3]]) {
        b.fromBufferAttribute(pos, o).sub(a);
        const l = b.length();
        if (l < 1e-6) continue;
        acc[j] += -(b.x * nrm[j * 3] + b.y * nrm[j * 3 + 1] + b.z * nrm[j * 3 + 2]) / (l * L);
        cnt[j]++;
      }
    }
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = ids[i]; out[i] = cnt[j] ? acc[j] / cnt[j] : 0; }
  geo.setAttribute('wear', new THREE.BufferAttribute(out, 1));
}

// ---------------------------------------------------------------------------
//  Shader
// ---------------------------------------------------------------------------
const VERT_PARS = /* glsl */`
attribute float mtype;
attribute float wear;
attribute float sway;
attribute vec2 card;
attribute vec2 trim;
uniform vec3 hdSway;
varying vec2 vHdCard;
varying vec2 vHdTrim;
varying vec3 vHdPos;
varying vec3 vHdN;
varying float vHdType;
varying float vHdWear;`;

const FRAG_PARS = /* glsl */`
uniform sampler2D hdAtlas;
uniform float hdOn;
uniform vec4 hdScale0; uniform vec2 hdScale1;            // Kachelgröße je Materialart
uniform vec4 hdAlb0; uniform vec2 hdAlb1;                // Helligkeits-Muster
uniform vec4 hdNrm0; uniform vec2 hdNrm1;                // Normalen-Stärke
uniform vec4 hdWearK;                                    // edgeFrom, edgeTo, metal, leather
uniform vec3 hdWearK2;                                   // scratches, hemHeight, hemDirt
uniform vec4 hdBoot; uniform vec3 hdBootColor;           // amount, height, -, -
uniform vec4 hdFace;                                     // Augenmitte (x, y, z) + Augenabstand
uniform vec4 hdFaceK;                                    // blush, freckles, stubble, scar-Typ
uniform vec4 hdScar;                                     // Narbe (x0, y0, x1, y1)
uniform vec3 hdBlushColor, hdFreckleColor, hdStubbleColor, hdScarColor;
uniform vec4 hdAge;                                      // Falten, Altersflecken, Ruß, Faltentiefe
uniform vec3 hdSootColor;
uniform vec4 hdMat;                                      // metalSpec, metalEnv, leatherRim, skinWarm
uniform vec3 hdSky, hdGround, hdSkinGlow; uniform float hdShine;
varying vec3 vHdPos;
varying vec3 vHdN;
varying float vHdType;
varying float vHdWear;
varying vec2 vHdCard;
uniform vec4 hdCard;                                     // Strähnen je Band, Breite, Glanz, Glanzverschiebung
varying vec2 vHdTrim;                                    // Saumband: quer 1…2 (0 = kein Band), längs in Metern
uniform vec4 hdTrim; uniform vec3 hdTrimBase, hdThread, hdThread2;   // Muster, Wiederholung, Stärke | Farben
uniform vec4 hdReal; uniform vec4 hdReal2;               // Gesicht: socket, crease, under, redden | sheen, sheenPow, terminator, soft
uniform vec4 hdLip; uniform vec2 hdLipK; uniform float hdSide;  // Wangen-/Schläfenseiten dunkler
 uniform vec3 hdSkinCol;   // Mund (x, y, halbe Breite/Höhe), lipSkin/lipLine, Hautfarbe
float hdSoftK = 0.0;
float hdFloor = 0.0;   // Haar: Schattenstufe heller (sonst schwarze Spalten zwischen den Strähnen)
float hdPick4(vec4 a, vec2 b, int t) { return t < 4 ? a[t] : b[t - 4]; }
vec4 hdTex(int tile, vec2 uv) {
  vec2 off = vec2(float(tile % 2), float(tile / 2)) * 0.5;
  vec2 f = fract(uv);
  f = clamp(f, 0.002, 0.998);
  return textureGrad(hdAtlas, off + f * 0.5, dFdx(uv) * 0.5, dFdy(uv) * 0.5);
}
mat3 hdFrame(vec3 p, vec3 N, vec2 uv) {
  vec3 q0 = dFdx(p), q1 = dFdy(p);
  vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 q1p = cross(q1, N), q0p = cross(N, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
  float d = max(dot(T, T), dot(B, B));
  float sc = d == 0.0 ? 0.0 : inversesqrt(d);
  return mat3(T * sc, B * sc, N);
}
float hdH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hdVN(vec2 p) {   // weiches Wertrauschen (Ruß-Flecken)
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hdH(i), hdH(i + vec2(1, 0)), f.x), mix(hdH(i + vec2(0, 1)), hdH(i + vec2(1, 1)), f.x), f.y);
}
float hdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}`;

/** Detail in ein Toon-Material einbauen. Gibt die Uniforms zurück (für Federn, Stiefel, Gesicht). */
function inject(mat, atlas) {
  const S = TYPE_SCALE, A = TYPE_STRENGTH.map((x) => x[0]), N = TYPE_STRENGTH.map((x) => x[1]);
  const col = (h) => new THREE.Color(h), ML = MATERIAL_LOOK, FR = FACE.real;
  const u = {
    hdAtlas: { value: atlas }, hdOn: { value: 1 },
    hdScale0: { value: new THREE.Vector4(1 / S[0], 1 / S[1], 1 / S[2], 1 / S[3]) },
    hdScale1: { value: new THREE.Vector2(1 / S[4], 1 / S[5]) },
    hdAlb0: { value: new THREE.Vector4(A[0], A[1], A[2], A[3]) }, hdAlb1: { value: new THREE.Vector2(A[4], A[5]) },
    hdNrm0: { value: new THREE.Vector4(N[0], N[1], N[2], N[3]) }, hdNrm1: { value: new THREE.Vector2(N[4], N[5]) },
    hdWearK: { value: new THREE.Vector4(WEAR.edgeFrom, WEAR.edgeTo, WEAR.metal, WEAR.leather) },
    hdWearK2: { value: new THREE.Vector3(WEAR.scratches, WEAR.hemHeight, WEAR.hemDirt) },
    hdBoot: { value: new THREE.Vector4(0, 0.25, 0, 0) }, hdBootColor: { value: col(0x8a7458) },
    hdFace: { value: new THREE.Vector4(0, 1.5, 0.2, 0.1) },
    hdFaceK: { value: new THREE.Vector4(FACE.blush, 0, 0, 0) },
    hdScar: { value: new THREE.Vector4() },
    hdBlushColor: { value: col(FACE.blushColor) }, hdFreckleColor: { value: col(FACE.freckleColor) },
    hdStubbleColor: { value: col(FACE.stubbleColor) }, hdScarColor: { value: col(FACE.scarColor) },
    hdSway: { value: new THREE.Vector3() },
    hdAge: { value: new THREE.Vector4(0, 0, 0, FACE.wrinkleDark) }, hdSootColor: { value: col(FACE.sootColor) },
    hdMat: { value: new THREE.Vector4(ML.metalSpec, ML.metalEnv, ML.leatherRim, ML.skinWarm) }, hdShine: { value: ML.metalShine },
    hdSky: { value: col(ML.sky) }, hdGround: { value: col(ML.ground) }, hdSkinGlow: { value: col(ML.skinGlow) },
    hdCard: { value: new THREE.Vector4(HAIR_CARDS.strands, HAIR_CARDS.width, HAIR_CARDS.gloss, HAIR_CARDS.shift) },
    hdTrim: { value: new THREE.Vector4(0, 0, 0, 0) },
    hdTrimBase: { value: new THREE.Color() }, hdThread: { value: new THREE.Color() }, hdThread2: { value: new THREE.Color() },
    hdReal: { value: new THREE.Vector4(FR.socket, FR.crease, FR.under, FR.redden) },
    hdReal2: { value: new THREE.Vector4(FR.sheen, FR.sheenPow, FR.terminator, FR.soft) },
    hdLip: { value: new THREE.Vector4(0, 0, 0, 0) }, hdLipK: { value: new THREE.Vector2(FR.lipSkin, FR.lipLine) }, hdSide: { value: FR.side },
    hdSkinCol: { value: new THREE.Color(0xe8b896) },
  };
  // eigene Ergänzung davor (z. B. Glanzrand der Waffen-Metalle) zuerst anwenden. ToonMaterial: nur die Nutzer-Ergänzung
  // nehmen – der Getter liefert die Hülle mit Atmosphäre, die sich sonst selbst aufrufen würde
  const prev = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(mat), 'onBeforeCompile')?.get ? mat._userObc : mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    Object.assign(sh.uniforms, mat.userData.hd);
    // Haut: Toon-Stufen weich auslaufen lassen (4 Proben um die Stufenkante), sonst zeichnen die Stufen
    // die Dreiecke des Gesichts nach. Stoff, Leder, Metall behalten die harten Stufen.
    sh.fragmentShader = sh.fragmentShader.replace('#include <gradientmap_pars_fragment>',
      THREE.ShaderChunk.gradientmap_pars_fragment.replace(
        'return vec3( texture2D( gradientMap, coord ).r );',
        `if (hdSoftK > 0.0) {
          float w = 0.09 * hdSoftK, g = 0.0;
          for (int i = 0; i < 4; i++) g += texture2D( gradientMap, coord + vec2((float(i) - 1.5) * w, 0.0) ).r;
          return vec3( max(g * 0.25, hdFloor) );
        }
        return vec3( texture2D( gradientMap, coord ).r );`));
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vHdPos = position; vHdN = normal; vHdType = mtype; vHdWear = wear; vHdCard = card; vHdTrim = trim;`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        transformed += hdSway * sway;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
      // Saumband mit Stickmuster der Herkunft (Ranke, Zickzack mit Rauten, Kreuzstich)
      if (vHdTrim.x > 0.5 && hdTrim.x > 0.5) {
        float tu = vHdTrim.y * hdTrim.y, tv = clamp((vHdTrim.x - 1.5) * 2.0, -1.0, 1.0);
        float fu = fract(tu), m1 = 0.0, m2 = 0.0;
        int pat = int(hdTrim.x + 0.5);
        if (pat == 1) {
          float wv = sin(tu * 6.2832) * 0.42;
          m1 = 1.0 - smoothstep(0.1, 0.2, abs(tv - wv));
          vec2 lf = vec2((fract(tu + 0.25) - 0.5) * 2.2, tv + 0.5 * sign(cos(tu * 6.2832)));
          m2 = (1.0 - smoothstep(0.22, 0.32, length(lf * vec2(1.0, 1.6)))) * (1.0 - m1);
        } else if (pat == 2) {
          float tri = abs(fu - 0.5) * 4.0 - 1.0;
          m1 = 1.0 - smoothstep(0.1, 0.2, abs(tv - tri * 0.62));
          m2 = (1.0 - smoothstep(0.24, 0.32, abs(fract(tu + 0.5) - 0.5) * 2.4 + abs(tv - 0.0) * 0.9)) * (1.0 - m1)
               * step(0.35, abs(tri));
          m1 = max(m1, 1.0 - smoothstep(0.08, 0.14, 1.0 - abs(tv)));        // Randlinien
        } else {
          vec2 c = vec2((fu - 0.5) * 2.0, tv);
          float x1 = abs(c.x - c.y * 0.55), x2 = abs(c.x + c.y * 0.55);
          m1 = (1.0 - smoothstep(0.1, 0.2, min(x1, x2))) * step(abs(c.y), 0.7);
          m2 = (1.0 - smoothstep(0.1, 0.18, length(vec2(abs(c.x) - 1.0, c.y)))) * (1.0 - m1);
        }
        diffuseColor.rgb = mix(hdTrimBase, hdThread, m1 * hdTrim.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, hdThread2, m2 * hdTrim.z);
      }
      // Haar-Strähnenebene: in feine Strähnen schneiden, die zur Spitze schmaler werden und unterschiedlich lang
      // sind; die Spitzen lösen sich gerastert auf (wirkt durchscheinend, ohne Sortierung durchsichtiger Flächen)
      float hdCardT = vHdCard.y;
      if (vHdCard.x > 0.5) {
        float u = (vHdCard.x - 1.0) * hdCard.x, id = floor(u), k = fract(u);
        float r = hdH(vec2(id, 7.0)), r2 = hdH(vec2(id, 13.0));
        float len = 0.72 + 0.28 * r;
        float w = hdCard.y * (0.7 + 0.5 * r2) * pow(max(0.0, 1.0 - hdCardT / len), 0.6);
        float c = 0.5 + (r - 0.5) * 0.35 + sin(hdCardT * 9.0 + id * 2.3) * 0.08;   // leicht gewellt
        if (abs(k - c) > w * 0.5 || hdCardT > len) discard;
        float dith = hdH(floor(gl_FragCoord.xy));
        if (hdCardT / len > 0.55 && dith > (1.0 - (hdCardT / len - 0.55) / 0.45 * 0.8)) discard;
        diffuseColor.rgb *= 0.82 + 0.3 * hdCardT + 0.12 * (r2 - 0.5);   // Ansatz dunkler, Spitzen heller
      }
      int hdT = int(vHdType + 0.5);
      hdSoftK = (hdT == 0 || hdT == 5) ? hdReal2.w / 0.09 : (hdT == 4 ? 0.6 : 0.0);
      hdFloor = hdT == 4 ? 0.58 : 0.0;
      int hdTile = hdT == 4 ? 1 : (hdT == 5 ? 0 : hdT);
      vec3 hdW = pow(abs(normalize(vHdN)), vec3(4.0)); hdW /= (hdW.x + hdW.y + hdW.z);
      float hdS = hdPick4(hdScale0, hdScale1, hdT);
      vec3 hdP = vHdPos * hdS;
      // Haar: Strähnen-Muster in Wuchsrichtung gestreckt
      if (hdT == 4) hdP *= vec3(3.0, 0.35, 3.0);
      vec2 uvX = hdP.zy, uvY = hdP.xz, uvZ = hdP.xy;
      vec4 tX = hdTex(hdTile, uvX), tY = hdTex(hdTile, uvY), tZ = hdTex(hdTile, uvZ);
      vec4 hdD = tX * hdW.x + tY * hdW.y + tZ * hdW.z;
      float hdOnT = hdOn;
      // Helligkeits-Muster
      diffuseColor.rgb *= mix(1.0, 0.78 + 0.44 * hdD.r, hdPick4(hdAlb0, hdAlb1, hdT) * hdOnT);
      float hdEdge = smoothstep(hdWearK.x, hdWearK.y, vHdWear);
      if (hdT == 3) {          // Metall: helle Kanten, Kratzer
        float k = hdEdge * hdWearK.z + hdD.a * hdWearK2.x;
        diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), diffuseColor.rgb * 1.45 + 0.12), clamp(k, 0.0, 1.0) * hdOnT);
      } else if (hdT == 2) {   // Leder: abgeschabte Kanten und Stellen
        float k = hdEdge * hdWearK.w + hdD.a * 0.18;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.05, clamp(k, 0.0, 1.0) * hdOnT);
      } else if (hdT == 1) {   // Stoff: Säume unten etwas schmutziger, ein paar Flecken
        float hem = (1.0 - smoothstep(0.0, hdWearK2.y, vHdPos.y)) * hdWearK2.z + hdD.a * 0.08;
        diffuseColor.rgb *= 1.0 - clamp(hem, 0.0, 0.5) * hdOnT;
      }
      // Gesicht (Haut und Lippen): Raster um die Augen, Einheit = Augenabstand
      if (hdT == 0 || hdT == 5) {
        vec2 fp = vec2(vHdPos.x - hdFace.x, vHdPos.y - hdFace.y) / hdFace.w;
        float front = smoothstep(0.1, 0.5, normalize(vHdN).z) * step(hdFace.z - hdFace.w * 1.6, vHdPos.z);
        if (hdT == 0) {
          vec2 cp = vec2(abs(fp.x) - 0.62, fp.y + 0.95);
          float bl = (1.0 - smoothstep(0.15, 0.62, length(cp * vec2(1.0, 1.35)))) * front;
          diffuseColor.rgb = mix(diffuseColor.rgb, hdBlushColor, bl * hdFaceK.x);
          // Natürlicheres Gesicht: Schatten wie Umgebungsverdeckung (Augenhöhlen, Lidfalte), rötere Nasenspitze
          float ax = abs(fp.x);
          float sock = (1.0 - smoothstep(0.3, 1.0, length(vec2((ax - 0.8) / 0.95, (fp.y - 0.06) / 0.55))))
                       * (0.65 + 0.35 * (1.0 - smoothstep(0.5, 1.1, ax)));
          float crease = (1.0 - smoothstep(0.03, 0.1, abs(fp.y - 0.34 + 0.06 * (ax - 0.8) * (ax - 0.8))))
                         * (1.0 - smoothstep(0.3, 0.6, abs(ax - 0.8)));
          float side = smoothstep(0.35, 0.9, abs(normalize(vHdN).x)) * step(fp.y, 1.6);   // Wangen-/Schläfenseiten
          diffuseColor.rgb *= 1.0 - (sock * hdReal.x + crease * hdReal.y) * front * hdOnT;
          diffuseColor.rgb *= 1.0 - side * hdSide * step(hdFace.z - hdFace.w * 1.6, vHdPos.z) * step(-3.0, fp.y) * hdOnT;
          float nose = (1.0 - smoothstep(0.1, 0.42, length(vec2(fp.x, (fp.y + 1.05) * 0.8)))) * front;
          diffuseColor.rgb = mix(diffuseColor.rgb, hdBlushColor, nose * hdReal.w * hdOnT);
          // Sommersprossen über Nase und Wangen
          float fr = (1.0 - smoothstep(0.55, 1.25, length(vec2(fp.x * 0.8, (fp.y + 0.7) * 1.6)))) * front;
          vec4 dots = hdTex(0, vec2(vHdPos.x, vHdPos.y) * hdS * 0.75);
          diffuseColor.rgb = mix(diffuseColor.rgb, hdFreckleColor, smoothstep(0.2, 0.6, dots.a) * fr * hdFaceK.y * 0.75);
          // Bartschatten: unter der Nase, Kinn, Kiefer
          float jaw = (1.0 - smoothstep(-1.45, -1.2, fp.y)) * smoothstep(-0.2, 0.25, normalize(vHdN).z + 0.35)
                      * (1.0 - smoothstep(1.35, 1.7, abs(fp.x)));
          float st = jaw * (0.6 + 0.4 * smoothstep(0.3, 0.7, dots.r)) * hdFaceK.z;
          diffuseColor.rgb = mix(diffuseColor.rgb, hdStubbleColor, st * smoothstep(0.25, 0.6, dots.r) * 0.38);
        }
        if (hdFaceK.w > 0.5) {   // Narbe: helle Linie mit kleinen Stichen
          float d = hdSeg(fp, hdScar.xy, hdScar.zw);
          vec2 dir = normalize(hdScar.zw - hdScar.xy);
          float along = dot(fp - hdScar.xy, dir);
          float stitch = (1.0 - smoothstep(0.0, 0.05, abs(fract(along * 4.0) - 0.5) - 0.36)) * (1.0 - smoothstep(0.1, 0.17, d)) * step(0.0, along) * step(along, length(hdScar.zw - hdScar.xy));
          float sc = (1.0 - smoothstep(0.045, 0.085, d)) * front;
          diffuseColor.rgb = mix(diffuseColor.rgb, hdScarColor, clamp(sc * 0.85 + stitch * 0.45 * front, 0.0, 1.0));
        }
      }
      // Haut: nach unten gewandte Flächen (unter Brauen, Nase, Unterlippe, Kinn, Ohrläppchen) etwas dunkler
      if (hdT == 0) {
        float dn = smoothstep(-0.05, -0.65, normalize(vHdN).y);
        diffuseColor.rgb *= 1.0 - dn * hdReal.z * hdOnT;
      }
      // Lippen: Farbe näher an der Haut, Rand läuft weich in die Haut aus, dunklere Lippenlinie in der Mitte
      if (hdT == 5 && hdLip.z > 0.0) {
        vec2 mq = (vHdPos.xy - hdLip.xy) / hdLip.zw;
        float edge = smoothstep(0.45, 1.0, length(vec2(mq.x, mq.y * 0.8)));
        diffuseColor.rgb = mix(diffuseColor.rgb, hdSkinCol * vec3(1.0, 0.9, 0.88), clamp(hdLipK.x + edge * 0.65, 0.0, 1.0) * hdOnT);
        float line = (1.0 - smoothstep(0.0, 0.2, abs(mq.y + 0.04))) * (1.0 - smoothstep(0.55, 1.0, abs(mq.x)));
        diffuseColor.rgb *= 1.0 - line * hdLipK.y * hdOnT;
        diffuseColor.rgb *= 1.0 - smoothstep(-0.1, 0.9, mq.y) * 0.12 * hdOnT;   // Oberlippe etwas dunkler
      }
      // Alter (NPCs): Falten auf Stirn, an den Augen, Nase–Mund, Tränensäcke; Altersflecken auf der Haut
      if (hdT == 0 && hdAge.x + hdAge.y > 0.0) {
        vec2 fq = vec2(vHdPos.x - hdFace.x, vHdPos.y - hdFace.y) / hdFace.w;
        float frontQ = smoothstep(0.1, 0.5, normalize(vHdN).z) * step(hdFace.z - hdFace.w * 1.6, vHdPos.z);
        float ax = abs(fq.x), wr = 0.0;
        for (int i = 0; i < 3; i++) {   // Stirn: drei leicht gebogene Linien
          float y0 = 0.8 + 0.15 * float(i) + 0.08 * fq.x * fq.x + 0.03 * sin(fq.x * 9.0 + float(i) * 2.0);
          wr = max(wr, (1.0 - smoothstep(0.015, 0.04, abs(fq.y - y0))) * (1.0 - smoothstep(0.35 - 0.08 * float(i), 0.7 - 0.1 * float(i), ax)) * 0.8);
        }
        for (int i = 0; i < 3; i++) {   // Krähenfüße
          float a = -0.4 + 0.4 * float(i);
          vec2 o = vec2(1.3, 0.05);
          wr = max(wr, 1.0 - smoothstep(0.015, 0.04, hdSeg(vec2(ax, fq.y), o, o + vec2(cos(a), sin(a)) * 0.3)));
        }
        {   // Nase–Mund-Falte
          float t = clamp((-fq.y - 0.8) / 0.8, 0.0, 1.0);
          float xc = 0.42 + 0.3 * t + 0.06 * sin(t * 3.14);
          wr = max(wr, (1.0 - smoothstep(0.02, 0.055, abs(ax - xc))) * step(0.8, -fq.y) * step(-fq.y, 1.6));
        }
        {   // Tränensäcke
          float d = length(vec2((ax - 0.8) / 0.34, (fq.y + 0.36) / 0.12));
          wr = max(wr, (1.0 - smoothstep(0.0, 0.14, abs(d - 1.0))) * step(fq.y, -0.3) * 0.7);
        }
        diffuseColor.rgb *= 1.0 - wr * frontQ * hdAge.x * hdAge.w * hdOnT;
        // Altersflecken: wenige, etwas größere hellbraune Punkte
        float sp = hdTex(0, vec2(vHdPos.x + vHdPos.z, vHdPos.y) * hdS * 0.33).a;
        diffuseColor.rgb = mix(diffuseColor.rgb, hdFreckleColor, smoothstep(0.78, 0.9, sp) * hdAge.y * 0.4);
      }
      // Ruß (Schmied): große, weiche Flecken auf Haut, Stoff und Leder, auf der Wange ein Wischer
      if (hdAge.z > 0.0 && hdT < 4) {
        vec2 sq = vec2(vHdPos.x + vHdPos.z * 0.7, vHdPos.y + vHdPos.z * 0.3) * 9.0;
        float n = hdVN(sq) * 0.65 + hdVN(sq * 2.7) * 0.35;
        float m = smoothstep(0.55, 0.8, n) * (hdT == 3 ? 0.5 : 1.0) * (hdT == 0 ? 0.6 : 1.0);
        if (hdT == 0) {
          vec2 fq = vec2(vHdPos.x - hdFace.x, vHdPos.y - hdFace.y) / hdFace.w;
          float frontQ = smoothstep(0.1, 0.5, normalize(vHdN).z) * step(hdFace.z - hdFace.w * 1.6, vHdPos.z);
          float smear = (1.0 - smoothstep(0.0, 1.0, length(vec2((fq.x + 0.95) / 0.42, (fq.y + 0.55) / 0.2)))) * frontQ;
          m = max(m, smear * (0.7 + 0.3 * hdD.r));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, hdSootColor, m * hdAge.z * 0.6 * hdOnT);
      }
      // Stiefel: Staub, Sand, Schnee (nach oben auslaufend, fleckig)
      float boot = (1.0 - smoothstep(hdBoot.y * 0.55, hdBoot.y, vHdPos.y)) * smoothstep(0.25, 0.75, hdD.r * 0.6 + fract(sin(dot(floor(vHdPos.xz * 60.0), vec2(12.9898, 78.233))) * 43758.5453) * 0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, hdBootColor, boot * hdBoot.x);
      `)
      .replace('#include <opaque_fragment>', `
      {   // Materialwirkung: Metall glänzt und spiegelt leicht, Leder mit Glanzkante, Haut warm am Rand
        vec3 V = normalize(vViewPosition), N = normalize(normal);
        float ndv = 1.0 - clamp(dot(N, V), 0.0, 1.0), fres = ndv * ndv * ndv, fres2 = ndv * ndv;
        vec3 L = normalize(vec3(0.3, 0.8, 0.5)), Lc = vec3(1.0);
        #if NUM_DIR_LIGHTS > 0
          L = directionalLights[0].direction; Lc = directionalLights[0].color;
        #endif
        float lit = clamp(dot(N, L), 0.0, 1.0);
        if (hdT == 3) {
          float sp = smoothstep(0.3, 0.5, pow(max(dot(N, normalize(L + V)), 0.0), hdShine));
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 env = mix(hdGround, hdSky, smoothstep(-0.25, 0.45, dot(reflect(-V, N), up)));
          outgoingLight = mix(outgoingLight, outgoingLight * 0.55 + env * diffuseColor.rgb * 0.75, hdMat.y * hdOn)
                        + Lc * sp * hdMat.x * hdOn;
        } else if (hdT == 2) {
          float rim = smoothstep(0.3, 0.6, fres2) * (0.3 + 0.7 * lit);
          float gl = smoothstep(0.55, 0.75, pow(max(dot(N, normalize(L + V)), 0.0), 10.0)) * 0.6;   // breiter, matter Glanz
          outgoingLight += Lc * diffuseColor.rgb * (rim + gl) * hdMat.z * hdOn;
        } else if (hdT == 4 && vHdCard.x > 0.5) {
          // Haarglanz quer zur Strähne (wie ein Glanzband): Richtung der Strähne aus dem Verlauf von „längs“
          vec3 eye = -vViewPosition;
          vec3 T = dFdx(eye) * dFdx(hdCardT) + dFdy(eye) * dFdy(hdCardT);
          T = length(T) > 1e-8 ? normalize(T) : vec3(0.0, -1.0, 0.0);
          vec3 H = normalize(L + V);
          float th = dot(T, H) + hdCard.w;
          float an = pow(sqrt(max(0.0, 1.0 - th * th)), 60.0);
          outgoingLight += Lc * mix(diffuseColor.rgb, vec3(1.0), 0.45) * an * hdCard.z * (0.4 + 0.6 * lit) * hdOn;
        } else if (hdT == 0 || hdT == 5) {
          float back = clamp(dot(-L, V) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += hdSkinGlow * diffuseColor.rgb * smoothstep(0.15, 0.6, fres2) * (0.5 + 0.5 * back) * hdMat.w * hdOn;
          // warmer Übergang Licht → Schatten (Licht scheint durch die Haut) und leichter Hautglanz
          float nl = dot(N, L);
          float band = smoothstep(-0.15, 0.12, nl) * (1.0 - smoothstep(0.12, 0.5, nl));
          outgoingLight += hdSkinGlow * diffuseColor.rgb * band * hdReal2.z * hdOn;
          float sh = pow(max(dot(N, normalize(L + V)), 0.0), hdReal2.y) * lit;
          outgoingLight += Lc * sh * hdReal2.x * (hdT == 5 ? 1.6 : 1.0) * hdOn;
        }
      }
      #include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float k = hdPick4(hdNrm0, hdNrm1, hdT) * hdOn;
        if (k > 0.0) {
          vec3 eye = -vViewPosition;
          vec3 nX = hdFrame(eye, normal, uvX) * vec3((tX.gb * 2.0 - 1.0) * k, 1.0);
          vec3 nY = hdFrame(eye, normal, uvY) * vec3((tY.gb * 2.0 - 1.0) * k, 1.0);
          vec3 nZ = hdFrame(eye, normal, uvZ) * vec3((tZ.gb * 2.0 - 1.0) * k, 1.0);
          normal = normalize(nX * hdW.x + nY * hdW.y + nZ * hdW.z);
        }
      }`);
  };
  mat.userData.hd = u;
  mat.needsUpdate = true;
  return u;
}

/**
 * Detail auf Waffen, Schilde, Köcher und Scheiden (Gear.js): Meshes mit Attribut „mtype“ (je Ursprungsmaterial).
 * Gleiche Detailtextur wie die Figur; Stoffsaum und Stiefelstaub aus (gelten nur für Figuren).
 */
export function applyGearDetail(root) {
  const size = DETAIL_TEX[Quality.id] ?? 1024;
  if (!size) return;
  const atlas = detailAtlas(size);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.mtype || o.material.userData.hd) return;
    const g = o.geometry;
    if (!g.attributes.wear) addWear(g);
    if (!g.attributes.sway) g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    const key = o.material.customProgramCacheKey?.();
    const u = inject(o.material, atlas);
    u.hdWearK2.value.z = 0;
    u.hdScale0.value.multiplyScalar(GEAR_DETAIL_SCALE); u.hdScale1.value.multiplyScalar(GEAR_DETAIL_SCALE);
    if (key && key !== o.material.uuid) o.material.customProgramCacheKey = () => `${key}_hd`;
  });
}

/** Hautfarbe einer zusammengefassten Figur: Vertex-Farbe des ersten Haut-Punkts (mtype 0) */
function skinColor(g) {
  const T = g.attributes.mtype, C = g.attributes.color;
  if (!T || !C) return null;
  for (let i = 0; i < T.count; i++) if (T.getX(i) === 0) return new THREE.Color(C.getX(i), C.getY(i), C.getZ(i));
  return null;
}

/**
 * Augen natürlicher: Lidschatten oben auf dem Augapfel und in den Winkeln, Iris mit dunklem Rand, hellem Ring
 * um die Pupille und feinen Fasern. Gilt für das zusammengefasste Gesichts-Mesh (Augen, Brauen, Wimpern).
 */
function refineEyes(root, face) {
  const E = FACE.eye, [L, R] = face.eyes;
  root.traverse((o) => {
    const T = o.isSkinnedMesh && o.geometry.attributes.mtype;
    if (!T || o.material.userData.eyes) return;
    let has = false;
    for (let i = 0; i < T.count && !has; i++) has = T.getX(i) === 6 || T.getX(i) === 7;
    if (!has) return;
    const m = o.material;
    const u = {
      eyL: { value: new THREE.Vector4(L.c.x, L.c.y, L.c.z, L.r) }, eyR: { value: new THREE.Vector4(R.c.x, R.c.y, R.c.z, R.r) },
      eyK: { value: new THREE.Vector4(E.lid, E.corner, E.limbal, E.inner) }, eyF: { value: E.fibers },
      eyWhite: { value: new THREE.Color(E.white) },
    };
    const prev = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(m), 'onBeforeCompile')?.get ? m._userObc : m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(m, sh, r);
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float mtype;\nvarying vec3 vEyP;\nvarying float vEyT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyP = position; vEyT = mtype;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vEyP; varying float vEyT;
          uniform vec4 eyL, eyR, eyK; uniform float eyF; uniform vec3 eyWhite;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            int et = int(vEyT + 0.5);
            if (et == 6 || et == 7) {
              vec4 e = vEyP.x > (eyL.x + eyR.x) * 0.5 ? (eyL.x > eyR.x ? eyL : eyR) : (eyL.x > eyR.x ? eyR : eyL);
              vec2 q = (vEyP.xy - e.xy) / e.w;
              float lid = smoothstep(-0.3, 1.4, q.y);
              if (et == 6) {
                diffuseColor.rgb = eyWhite;
                diffuseColor.rgb *= 1.0 - lid * eyK.x - smoothstep(1.1, 2.6, abs(q.x)) * eyK.y;
              } else {
                float d = length(q), a = atan(q.y, q.x);
                diffuseColor.rgb *= 1.0 - smoothstep(0.62, 0.98, d) * eyK.z;
                diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.55 + 0.06, (1.0 - smoothstep(0.28, 0.6, d)) * eyK.w);
                float fib = 0.5 + 0.5 * sin(a * 31.0 + sin(a * 7.0) * 2.0) * sin(a * 13.0 + 1.3);
                diffuseColor.rgb *= 1.0 - fib * eyF * smoothstep(0.25, 0.4, d);
                diffuseColor.rgb *= 1.0 - lid * eyK.x * 0.7;
              }
            }
          }`);
    };
    m.userData.eyes = u;
    m.needsUpdate = true;
  });
}

/**
 * Detail auf eine zusammengefasste Figur legen (nach mergeSkinned): Meshes mit Attribut „mtype“.
 * @param {THREE.Object3D} root   innere Szene der Figur
 * @param {object} face            { center: Vector3, sep } aus den Augen (Ruhehaltung, Modellraum)
 * @returns Steuerung { update(dt, object), setBoot(area), setFace(opts), setRegion(region) } oder null (Grafikstufe ohne Detail)
 */
export function applyHeroDetail(root, face) {
  const size = DETAIL_TEX[Quality.id] ?? 1024;
  if (!size) return null;
  const atlas = detailAtlas(size);
  const uniforms = [];
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.attributes.mtype || o.material.userData.hd || o.userData.noOutline) return;   // Augen, Brauen: ohne
    const g = o.geometry;
    if (!g.attributes.wear) addWear(g);
    if (!g.attributes.sway) g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    const u = inject(o.material, atlas);
    if (face) u.hdFace.value.set(face.center.x, face.center.y, face.center.z, face.sep);
    if (face?.mouth) u.hdLip.value.set(face.mouth.x, face.mouth.y, face.mouth.w, face.mouth.h);
    const skin = skinColor(g);
    if (skin) u.hdSkinCol.value.copy(skin);
    uniforms.push(u);
  });
  if (face?.eyes) refineEyes(root, face);
  if (!uniforms.length) return null;
  const spring = { off: new THREE.Vector3(), vel: new THREE.Vector3(), last: null, t: Math.random() * 10 };
  const tmp = new THREE.Vector3(), acc = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    uniforms,
    /** Stiefel je Gebiet (Schlüssel in BOOT_DUST) */
    setBoot(area) {
      const b = BOOT_DUST[area] || BOOT_DUST.village;
      for (const u of uniforms) { u.hdBoot.value.x = b.amount; u.hdBoot.value.y = b.height; u.hdBootColor.value.setHex(b.color); }
    },
    /** Gesichtsdetails: { freckles, stubble, age (Falten), spots (Altersflecken), soot (Ruß) je 0..1, blush, scar, hair: Farbe } */
    setFace(f = {}) {
      const sc = FACE.scars[f.scar];
      for (const u of uniforms) {
        u.hdFaceK.value.set(f.blush ?? FACE.blush, f.freckles || 0, f.stubble || 0, sc ? 1 : 0);
        u.hdAge.value.set(f.age || 0, f.spots || 0, f.soot || 0, FACE.wrinkleDark);
        if (sc) u.hdScar.value.set(...sc);
        if (f.hair !== undefined) u.hdStubbleColor.value.setHex(f.hair).lerp(new THREE.Color(FACE.stubbleColor), 0.5);
      }
    },
    /** Saumbänder: Stickmuster der Herkunft (TRIM_PATTERN: wald, sand, frost) */
    setRegion(region = 'wald') {
      const T = TRIM_PATTERN[region] || TRIM_PATTERN.wald;
      for (const u of uniforms) {
        u.hdTrim.value.set(T.pattern, T.freq, T.strength, 0);
        u.hdTrimBase.value.setHex(T.base); u.hdThread.value.setHex(T.thread); u.hdThread2.value.setHex(T.thread2);
      }
    },
    /** Federn: Haar schwingt der Bewegung nach (in Weltkoordinaten gerechnet, in Modellraum übergeben) */
    update(dt, object) {
      if (!object || dt <= 0) return;
      object.getWorldPosition(tmp);
      spring.t += dt;
      if (!spring.last) { spring.last = tmp.clone(); spring.lastVel = new THREE.Vector3(); return; }
      const v = tmp.clone().sub(spring.last).divideScalar(Math.min(dt, 0.1));
      acc.copy(v).sub(spring.lastVel).divideScalar(Math.min(dt, 0.1));
      spring.last.copy(tmp); spring.lastVel.copy(v);
      // Feder: hängt der Beschleunigung nach (träge), schwingt zurück, leichter Wind
      const f = spring.off.clone().multiplyScalar(-SPRING.stiffness)
        .addScaledVector(spring.vel, -SPRING.damping).addScaledVector(acc, -0.06);
      f.x += Math.sin(spring.t * 1.7) * SPRING.wind * SPRING.stiffness;
      spring.vel.addScaledVector(f, Math.min(dt, 0.05));
      spring.off.addScaledVector(spring.vel, Math.min(dt, 0.05));
      if (spring.off.length() > SPRING.max) spring.off.setLength(SPRING.max);
      spring.off.y = Math.min(spring.off.y, 0.02);
      object.getWorldQuaternion(q).invert();
      const s = object.getWorldScale(tmp).x || 1;
      const local = spring.off.clone().applyQuaternion(q).divideScalar(s);
      for (const u of uniforms) u.hdSway.value.copy(local);
    },
  };
}

// ---------------------------------------------------------------------------
//  Gesicht lebt: Ausdrücke, Blick, Reden, Gesichtsform
// ---------------------------------------------------------------------------
const EXPR = ['smile', 'angry', 'surprised', 'sad'];
const SHAPES = ['face_round', 'face_long', 'face_square', 'nose_big'];

export class FaceRig {
  constructor(meshes) {
    this.meshes = meshes.filter((m) => m.morphTargetDictionary && m.morphTargetDictionary.look_l !== undefined);
    this.expr = { smile: 0, angry: 0, surprised: 0, sad: 0 };
    this.want = null; this.wantT = 0;
    this.shape = {};
    this.gaze = { x: 0, y: 0 }; this.gazeWant = { x: 0, y: 0 }; this.gazeT = 1; this.target = null;
    this.talking = false; this.talkT = 0;
  }
  get ok() { return this.meshes.length > 0; }
  /** Ausdruck zeigen (null = neutral); `hold` Sekunden, danach zurück (0 = bleibt) */
  express(name, amount = 1, hold = 0) { this.want = name ? { [name]: amount } : null; this.wantT = hold; }
  /** Grundausdruck, wenn kein anderer läuft (z. B. konzentriert im Kampf); null = neutral */
  setBase(name, amount = 1) { this.base = name ? { [name]: amount } : null; }
  /** Gesichtsform aus der Charaktererstellung: { face_round: -1..1, … } */
  setShape(shape = {}) { this.shape = shape; }
  /** Reden (Mund bewegt sich) an/aus */
  talk(on) { this.talking = on; }
  /** Blickziel in Modell-Richtung (x: −1 rechts … 1 links, y: −1 unten … 1 oben) oder null = umherschauen */
  lookAt(x, y) { this.target = x === null ? null : { x, y }; }
  update(dt) {
    if (!this.ok) return;
    const f = Math.min(1, dt / EXPRESSIONS.fade);
    if (this.wantT > 0) { this.wantT -= dt; if (this.wantT <= 0) this.want = null; }
    const goal = this.want || this.base;
    for (const k of EXPR) this.expr[k] += ((goal?.[k] || 0) - this.expr[k]) * f;
    // Blick: Ziel oder kleine Blickwechsel
    this.gazeT -= dt;
    if (this.target) this.gazeWant = this.target;
    else if (this.gazeT <= 0) {
      const [a, b] = EXPRESSIONS.idleLook;
      this.gazeT = a + Math.random() * (b - a);
      this.gazeWant = Math.random() < 0.45 ? { x: 0, y: 0 } : { x: (Math.random() * 2 - 1) * 0.7, y: (Math.random() * 2 - 1) * 0.35 };
    }
    const gf = Math.min(1, dt * 14);   // Augen springen schnell (Sakkaden)
    this.gaze.x += (this.gazeWant.x - this.gaze.x) * gf; this.gaze.y += (this.gazeWant.y - this.gaze.y) * gf;
    this.talkT += dt;
    const talk = this.talking ? Math.max(0, Math.sin(this.talkT * EXPRESSIONS.talkRate) * 0.6 + Math.sin(this.talkT * 13.7) * 0.4) : 0;
    const L = EXPRESSIONS.lookAmount;
    for (const m of this.meshes) {
      const d = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      for (const k of EXPR) inf[d[k]] = this.expr[k];
      for (const k of SHAPES) inf[d[k]] = this.shape[k] || 0;
      inf[d.talk] = talk;
      inf[d.look_l] = Math.max(0, this.gaze.x) * L; inf[d.look_r] = Math.max(0, -this.gaze.x) * L;
      inf[d.look_u] = Math.max(0, this.gaze.y) * L; inf[d.look_d] = Math.max(0, -this.gaze.y) * L;
    }
  }
}
