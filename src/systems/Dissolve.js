import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';

/**
 * Auflöse-Shader für besiegte Gegner (großes Update B1): die Figur zerfällt von außen nach innen.
 * Jedes Material bekommt eine eigene Kopie mit drei zusätzlichen Werten:
 *   uDCenter  Mitte der Figur (Welt)
 *   uDRadius  Größe der Figur
 *   uDProg    Fortschritt 0 (ganz) … 1 (weg)
 * Ein Bildpunkt verschwindet, sobald „Abstand zur Mitte + etwas Rauschen“ über der Schwelle liegt;
 * kurz davor leuchtet er in der Randfarbe auf.
 */
const NOISE = /* glsl */`
  float dsHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dsNoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dsHash(i), dsHash(i + vec3(1,0,0)), f.x), mix(dsHash(i + vec3(0,1,0)), dsHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dsHash(i + vec3(0,0,1)), dsHash(i + vec3(1,0,1)), f.x), mix(dsHash(i + vec3(0,1,1)), dsHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

function patch(sh, U) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vDsW;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvDsW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  const body = `{
      float dsR = length((vDsW - uDCenter) * vec3(1.0, 0.8, 1.0)) / uDRadius;
      float dsCut = dsR * 0.75 + dsNoise(vDsW * 7.0) * 0.35;
      float dsTh = 1.15 - uDProg * 1.3;
      if (dsCut > dsTh) discard;
      float dsEdge = smoothstep(dsTh - 0.09, dsTh, dsCut);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uDEdge, dsEdge * 0.85);
    }`;
  let fs = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDsW;\nuniform vec3 uDCenter, uDEdge;\nuniform float uDRadius, uDProg;\n${NOISE}`);
  fs = fs.includes('#include <dithering_fragment>')
    ? fs.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${body}`)
    : fs.replace(/}\s*$/, `${body}\n}`);
  sh.fragmentShader = fs;
}

/**
 * Bereitet eine Figur zum Auflösen vor. Konturen werden ausgeblendet, alle Materialien kopiert.
 * @returns {{ set(prog: number, center: THREE.Vector3): void, dispose(): void }}
 */
export function makeDissolvable(root, radius, edgeColor = 0xfff0c8) {
  const U = {
    uDCenter: { value: new THREE.Vector3() },
    uDRadius: { value: Math.max(0.3, radius) },
    uDProg: { value: 0 },
    uDEdge: { value: new THREE.Color(edgeColor) },
  };
  const made = new Map();
  root.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    if (list.some((m) => m?.userData?.isOutline)) { o.visible = false; return; }
    const next = list.map((m) => {
      if (!m || m.isShaderMaterial) return m;
      if (made.has(m)) return made.get(m);
      const c = m.clone();
      // ToonMaterial nimmt die eigene Anpassung über den Setter (Atmosphäre läuft danach weiter)
      c.onBeforeCompile = (sh) => patch(sh, U);
      if (!(c instanceof ToonMaterial)) c.customProgramCacheKey = () => 'dissolve';
      made.set(m, c);
      return c;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
  return {
    set(prog, center) { U.uDProg.value = prog; if (center) U.uDCenter.value.copy(center); },
    dispose() { for (const m of made.values()) m.dispose(); made.clear(); },
  };
}
