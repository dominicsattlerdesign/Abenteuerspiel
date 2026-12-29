import * as THREE from 'three';
import { Quality } from './Quality.js';
import { BLOB_SHADOWS } from '../data/graphics.js';

/**
 * Runde weiche Schatten unter Held, Gegnern und Dorfbewohnern – nur auf Stufen ohne echte Schatten (Sehr niedrig).
 * Ein einziger Zeichenaufruf (InstancedMesh), kostet praktisch nichts, hält die Figuren aber „am Boden“
 * (ohne Schatten wirken sie wie schwebend – ein Teil des Charmes ginge verloren).
 */
export class BlobShadows {
  constructor(scene) {
    const B = BLOB_SHADOWS;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: B.color, transparent: true, opacity: B.opacity,
      depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // weicher Kreis direkt im Shader: innen gleichmäßig, nur der Rand blendet aus
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlob;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlob = uv - 0.5;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlob;')
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.25, 0.5, length(vBlob));');
    };
    mat.customProgramCacheKey = () => 'blobShadow';
    this.mesh = new THREE.InstancedMesh(geo, mat, B.max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.userData.dynamic = true; this.mesh.userData.cull = 'none';
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.m = new THREE.Matrix4();
  }

  /** list: [{ x, z, r }] (Radius in m); heightAt(x, z) für die Bodenhöhe */
  update(list, heightAt) {
    const on = Quality.g.shadows === 0;
    this.mesh.visible = on;
    if (!on) return;
    const B = BLOB_SHADOWS, m = this.m;
    let n = 0;
    for (const s of list) {
      if (n >= B.max) break;
      const d = s.r * B.scale;
      m.makeScale(d, 1, d * B.squash);
      m.setPosition(s.x, heightAt(s.x, s.z) + B.lift, s.z);
      this.mesh.setMatrixAt(n++, m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
