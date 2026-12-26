/**
 * Fell-Detail für Tiere (nur Modelle mit `fur: true` in models.js): feine Fellstriche in Wuchsrichtung
 * (Helligkeit und – ab mittlerer Grafikstufe – Lichtbrechung), Fellwirbel als leichte Farbschwankung,
 * Bauch/Beine innen dunkler, weicher Glanz quer zum Strich, helle Fellkante im Gegenlicht,
 * glänzende feuchte Nase, Rillen am Geweih. Ohne Texturen: alles prozedural im Modellraum.
 * Werte: FUR in src/data/animals.js. Materialart je Punkt: Attribut „atype“ (Models.js mergeGroup).
 */
import * as THREE from 'three';
import { FUR, FUR_TYPES } from '../data/animals.js';
import { Quality } from './Quality.js';

/** Materialart (0 Fell, 1 Geweih, 2 Nase, 3 Huf, 4 sonst) aus dem Materialnamen */
export function furType(name = '') {
  const base = name.replace(/[._]\d+$/, '');
  for (const [re, t] of FUR_TYPES) if (re.test(base)) return t;
  return 4;
}

const VERT_PARS = /* glsl */`
attribute float atype;
uniform vec3 adFlow;
varying vec3 vAdPos; varying vec3 vAdN; varying float vAdT; varying vec3 vAdTv;`;

const FRAG_PARS = /* glsl */`
varying vec3 vAdPos; varying vec3 vAdN; varying float vAdT; varying vec3 vAdTv;
uniform vec3 adFlow; uniform vec4 adK; uniform vec4 adK2; uniform vec3 adRimCol; uniform vec2 adK3;
float adH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float adN(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(adH(i), adH(i + vec2(1, 0)), f.x), mix(adH(i + vec2(0, 1)), adH(i + vec2(1, 1)), f.x), f.y);
}
// Fellstriche: Rauschen, quer zur Wuchsrichtung fein, längs gestreckt; Rückgabe 0..1
float adFur(vec2 q) { return adN(q) * 0.62 + adN(q * vec2(2.3, 1.7) + 5.1) * 0.38; }
`;

/** Fell-Detail an alle zusammengefassten Meshes eines Tiers hängen (Meshes mit Attribut „atype“) */
export function applyAnimalDetail(root) {
  const lvl = Quality.id;
  if (!FUR.levels.includes(lvl)) return;
  const bump = FUR.bumpLevels.includes(lvl) ? FUR.bump : 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.atype || o.material.userData.ad) return;
    inject(o.material, bump);
  });
}

function inject(mat, bump) {
  const f = new THREE.Vector3(...FUR.flow).normalize();
  const u = {
    adFlow: { value: f },
    adK: { value: new THREE.Vector4(FUR.across, FUR.along, FUR.tone, bump) },
    adK2: { value: new THREE.Vector4(FUR.patch, FUR.occ, FUR.sheen, FUR.rim) },
    adK3: { value: new THREE.Vector2(FUR.nose, FUR.antler) },
    adRimCol: { value: new THREE.Color(FUR.rimColor) },
  };
  mat.userData.ad = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, mat.userData.ad);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAdPos = position; vAdN = normal; vAdT = atype;')
      // Wuchsrichtung in Blickraum (mit Skelett-Verformung), für Glanz und Lichtbrechung
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        vec3 adTo = adFlow - objectNormal * dot(adFlow, objectNormal);
        vAdTv = normalize(normalMatrix * (length(adTo) > 0.05 ? adTo : vec3(1.0, 0.0, 0.0)));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      // Rahmen im Modellraum: T = Wuchsrichtung (auf die Oberfläche gelegt), B quer dazu
      .replace('#include <color_fragment>', `#include <color_fragment>
      int adT = int(vAdT + 0.5);
      vec3 adNo = normalize(vAdN);
      vec3 adTn = adFlow - adNo * dot(adFlow, adNo);
      adTn = length(adTn) > 0.05 ? normalize(adTn) : normalize(cross(adNo, vec3(1.0, 0.0, 0.0)));
      vec3 adBn = cross(adNo, adTn);
      vec2 adQ = vec2(dot(vAdPos, adBn) * adK.x, dot(vAdPos, adTn) * adK.y);
      float adS = 0.5;
      if (adT == 0) {
        adS = adFur(adQ);
        float adPatch = adN(vAdPos.xz * 7.0 + vAdPos.y * 3.0) - 0.5;
        diffuseColor.rgb *= 1.0 + (adS - 0.5) * adK.z * 2.0 + adPatch * adK2.x * 2.0;
        // Umgebungsverdeckung: nach unten gewandt (Bauch, Kehle unten) und Beine innen/oben etwas dunkler
        float down = smoothstep(0.0, -0.8, adNo.y);
        diffuseColor.rgb *= 1.0 - down * adK2.y * 0.6;
      } else if (adT == 1) {
        // Geweih: Längsrillen und Perlung (dunkle Furchen, helle Knoten)
        float gr = adN(vec2(atan(adNo.x, adNo.z) * 6.0, vAdPos.y * 40.0));
        float pearl = adN(vAdPos.xy * 90.0 + vAdPos.z * 50.0);
        diffuseColor.rgb *= 1.0 - smoothstep(0.55, 0.85, gr) * adK3.y * 0.45 + (pearl - 0.5) * adK3.y * 0.35;
      } else if (adT == 3) {
        diffuseColor.rgb *= 0.9 + 0.2 * adN(vec2(vAdPos.y * 120.0, vAdPos.x * 20.0));
      }
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (adK.w > 0.0 && (adT == 0 || adT == 1)) {
        // Striche brechen das Licht: Normale quer zur Wuchsrichtung kippen (Ableitung des Strichmusters)
        float e = 0.35;
        float d = adFur(adQ + vec2(e, 0.0)) - adFur(adQ - vec2(e, 0.0));
        vec3 bV = normalize(cross(normal, normalize(vAdTv)));
        normal = normalize(normal - bV * d * adK.w * (adT == 1 ? 0.5 : 1.0));
      }`)
      .replace('#include <opaque_fragment>', `
      {
        vec3 V = normalize(vViewPosition), N = normalize(normal);
        vec3 L = normalize(vec3(0.3, 0.8, 0.5)), Lc = vec3(1.0);
        #if NUM_DIR_LIGHTS > 0
          L = directionalLights[0].direction; Lc = directionalLights[0].color;
        #endif
        float lit = clamp(dot(N, L), 0.0, 1.0);
        float ndv = 1.0 - clamp(dot(N, V), 0.0, 1.0);
        if (adT == 0) {
          // weicher Glanz quer zum Strich (Kajiya-Kay, sehr gedämpft) und helle Fellkante
          vec3 T = normalize(vAdTv);
          float th = dot(T, normalize(L + V));
          float an = pow(sqrt(max(0.0, 1.0 - th * th)), 24.0) * (0.4 + 0.6 * adS);
          outgoingLight += Lc * diffuseColor.rgb * an * adK2.z * lit;
          float back = clamp(dot(-L, V) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += adRimCol * diffuseColor.rgb * smoothstep(0.45, 0.95, ndv) * (0.35 + 0.65 * back) * adK2.w;
        } else if (adT == 2) {
          float sp = smoothstep(0.35, 0.6, pow(max(dot(N, normalize(L + V)), 0.0), 40.0));
          outgoingLight += Lc * sp * adK3.x + vec3(0.6, 0.7, 0.8) * smoothstep(0.6, 0.95, ndv) * adK3.x * 0.25;
        }
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `animal_fur_${u.adK.value.w > 0 ? 1 : 0}`;
  mat.needsUpdate = true;
}
