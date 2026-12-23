import * as THREE from 'three';
import { SEE_THROUGH } from '../data/config.js';
import { ToonMaterial } from './Materials.js';

/**
 * „Durchsicht“: Alles, was zwischen Kamera und Spielfigur gerät (Wimpelketten, Dächer, Äste, Baumkronen,
 * Säulen, Zäune …), wird rund um die Figur weich ausgeblendet – als feines Raster (Dither), das nach außen
 * ausläuft. So bleibt die Figur nie verdeckt, und es braucht keine Sortierung durchsichtiger Flächen.
 *
 * Funktioniert per Shader-Ergänzung an den Materialien der Welt (auch zusammengefasste Häuser und
 * instanzierte Bäume). Ausgeblendet wird ein Bildpunkt nur, wenn
 *   - er in einer Ellipse um die Figur auf dem Bildschirm liegt,
 *   - er deutlich näher an der Kamera ist als die Figur (`margin`),
 *   - er höher liegt als die Füße + `minHeight` (Boden, Gras und Blumen davor bleiben stehen).
 * Die Figur selbst und alles hinter ihr bleibt also immer ganz.
 *
 * Werte in src/data/config.js → SEE_THROUGH.
 */
const U = {
  uSeeP: { value: new THREE.Vector4(0, 0, 0, 0) },   // Bildschirm x, y (Pixel), Tiefe der Figur (m), Stärke 0…1
  uSeeR: { value: new THREE.Vector4(1, 0, 1, 1) },   // Radius (Pixel), Höhe der Füße, Abstand nach vorn (m), Höhe/Breite der Ellipse
};

const VERT_HEAD = 'varying float vSeeY;\nvarying float vSeeD;\n';
const VERT_BODY = `
  {
    vec4 seeW = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      seeW = instanceMatrix * seeW;
    #endif
    seeW = modelMatrix * seeW;
    vSeeY = seeW.y;
    vSeeD = -mvPosition.z;
  }`;
const FRAG_HEAD = `varying float vSeeY;
varying float vSeeD;
uniform vec4 uSeeP;
uniform vec4 uSeeR;
float seeBayer(vec2 p) {
  // 4×4-Bayer-Matrix: gleichmäßiges Raster statt Rauschen
  vec2 q = mod(floor(p), 4.0);
  float b = q.x + q.y * 4.0;
  return (mod(b * 11.0 + floor(b / 4.0) * 3.0, 16.0) + 0.5) / 16.0;
}
`;
const FRAG_BODY = `
  if (uSeeP.w > 0.0) {
    vec2 seeV = (gl_FragCoord.xy - uSeeP.xy) * vec2(1.0, 1.0 / uSeeR.w);
    float seeIn = 1.0 - smoothstep(uSeeR.x * 0.5, uSeeR.x, length(seeV));
    float seeFront = smoothstep(uSeeR.z, uSeeR.z + 1.2, uSeeP.z - vSeeD);
    float seeUp = smoothstep(uSeeR.y, uSeeR.y + 0.35, vSeeY);
    float seeA = seeIn * seeFront * seeUp * uSeeP.w;
    if (seeA > 0.001 && seeA * ${'MAXA'} > seeBayer(gl_FragCoord.xy)) discard;
  }
`;

const patched = new WeakSet();

function patchShader(sh) {
  sh.uniforms.uSeeP = U.uSeeP;
  sh.uniforms.uSeeR = U.uSeeR;
  if (!sh.vertexShader.includes('#include <project_vertex>') || !sh.fragmentShader.includes('void main() {')) return;
  sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>${VERT_BODY}`);
  sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('void main() {', `void main() {${FRAG_BODY.replace('MAXA', SEE_THROUGH.maxFade.toFixed(3))}`);
}

/** Material ergänzen (einmal). Eigene onBeforeCompile-Ergänzungen (Wind, Konturen …) laufen weiter zuerst. */
function patchMaterial(m) {
  if (!m || patched.has(m)) return;
  patched.add(m);
  if (m.isShaderMaterial || m.isRawShaderMaterial || m.isPointsMaterial || m.isSpriteMaterial || m.isLineBasicMaterial
    || m.userData?.noSeeThrough) return;
  const prevKey = m.customProgramCacheKey();
  if (m instanceof ToonMaterial) {
    // ToonMaterial: der Setter ersetzt nur die eigene Ergänzung, die Atmosphäre läuft danach weiter
    const user = m._userObc;
    m.onBeforeCompile = (sh, r) => { user?.(sh, r); patchShader(sh); };
  } else {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); patchShader(sh); };
  }
  m.customProgramCacheKey = () => `${prevKey}|see`;
  m.needsUpdate = true;
}

export const SeeThrough = {
  uniforms: U,
  enabled: true,

  /** Alle Materialien unter `root` ergänzen (nach dem Bau eines Gebiets, Innenraums …; neue Objekte später nochmal). */
  apply(root) {
    root.traverse((o) => {
      if (!(o.isMesh || o.isInstancedMesh) || o.userData.noSeeThrough) return;
      if (Array.isArray(o.material)) o.material.forEach(patchMaterial); else patchMaterial(o.material);
    });
  },

  /**
   * Jedes Bild: Lage der Figur auf dem Bildschirm übergeben.
   * @param camera   aktive Kamera
   * @param renderer für die Bildgröße in echten Pixeln
   * @param pos      Füße der Figur (Weltkoordinaten)
   * @param strength 0 = aus, 1 = an (z. B. in Zwischensequenzen ausblenden)
   */
  update(camera, renderer, pos, strength = 1) {
    const S = SEE_THROUGH, p = U.uSeeP.value, r = U.uSeeR.value;
    if (!this.enabled || !pos || strength <= 0) { p.w = 0; return; }
    const size = renderer.getDrawingBufferSize(this._size || (this._size = new THREE.Vector2()));
    const v = this._v || (this._v = new THREE.Vector3());
    v.set(pos.x, pos.y + S.centerHeight, pos.z);
    const depth = -v.clone().applyMatrix4(camera.matrixWorldInverse).z;
    v.project(camera);
    if (v.z > 1 || depth <= 0) { p.w = 0; return; }
    // Radius in Pixeln: feste Größe in Metern, mit der Entfernung kleiner (Perspektive)
    const f = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) * (camera.zoom || 1);
    p.set((v.x * 0.5 + 0.5) * size.x, (v.y * 0.5 + 0.5) * size.y, depth, strength);
    r.set(Math.max(S.minRadiusPx * size.y / 720, S.radius * f / depth), pos.y + S.minHeight, S.margin, S.aspect);
  },
};
