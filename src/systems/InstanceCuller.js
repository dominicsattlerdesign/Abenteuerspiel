import * as THREE from 'three';
import { CULLING } from '../data/graphics.js';

/**
 * Ausdünnen pro Einzelstück für große, unbewegliche InstancedMeshes (Gras, Sträucher, Steine, Wehen …).
 *
 * Ein InstancedMesh, dessen Stücke übers ganze Gebiet verteilt sind, schneidet three.js nie weg: seine Hülle
 * enthält immer die Kamera. Die Grafikkarte zeichnet dann jedes Stück – auch hinter der Kamera und am anderen
 * Ende des Gebiets, und das zweimal (Bild + Schattenbild).
 *
 * Hier bleiben alle Stücke im Speicher (Originalmatrizen), an die Grafikkarte gehen aber nur die, die
 *   - näher als die Sichtweite der Grafikstufe liegen (Gras: grassDistance, Rest: viewDistance) UND
 *   - im Kamerabild liegen (mit Rand CULLING.margin) ODER als Schattenwerfer im Schattenbereich um die Figur stehen.
 * Neu sortiert wird alle CULLING.interval Sekunden oder sobald die Figur/Kamera weiter als CULLING.move gerückt ist.
 * Ein Draw Call je Sorte bleibt erhalten (keine Kacheln nötig).
 */
export class InstanceCuller {
  constructor() {
    this.items = [];
    this.frustum = new THREE.Frustum();
    this._pm = new THREE.Matrix4();
    this._sphere = new THREE.Sphere();
    this._last = { x: Infinity, z: Infinity, cx: Infinity, cz: Infinity, zoom: 0, t: 0 };
    this.stats = { total: 0, drawn: 0 };
  }

  /** Mesh übernehmen. false: nicht geeignet (bewegt sich, eigene Instanz-Attribute) */
  track(mesh) {
    if (!mesh.isInstancedMesh || mesh.userData.dynamic) return false;
    if (Object.values(mesh.geometry.attributes).some((a) => a.isInstancedBufferAttribute)) return false;
    if (this.items.some((it) => it.mesh === mesh)) return true;
    mesh.updateMatrixWorld(true);
    const full = mesh.userData.full ?? mesh.count;
    const src = mesh.instanceMatrix.array.slice(0, full * 16);
    const col = mesh.instanceColor ? mesh.instanceColor.array.slice(0, full * 3) : null;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const gs = mesh.geometry.boundingSphere, pos = new Float32Array(full * 4);
    const m = new THREE.Matrix4(), c = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < full; i++) {
      m.fromArray(src, i * 16).premultiply(mesh.matrixWorld);
      c.copy(gs.center).applyMatrix4(m);
      s.setFromMatrixScale(m);
      pos[i * 4] = c.x; pos[i * 4 + 1] = c.y; pos[i * 4 + 2] = c.z;
      pos[i * 4 + 3] = gs.radius * Math.max(s.x, s.y, s.z);
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();   // Hülle aller Stücke: bleibt, three.js schneidet nichts mehr weg
    this.items.push({ mesh, src, col, pos, full, use: full, drawn: -1 });
    return true;
  }

  forget(mesh) { this.items = this.items.filter((it) => it.mesh !== mesh); }

  /** Anzahl nutzbarer Stücke (Grafikstufe dünnt Kleinzeug aus: die ersten n) */
  setUse(mesh, n) {
    const it = this.items.find((x) => x.mesh === mesh);
    if (it) { it.use = Math.min(it.full, n); this.force(); }
    return !!it;
  }

  /** Alle (nutzbaren) Stücke zeigen – z. B. fürs Kartenfoto von oben */
  showAll() {
    for (const it of this.items) {
      const m = it.mesh;
      m.instanceMatrix.array.set(it.src.subarray(0, it.use * 16));
      if (it.col && m.instanceColor) m.instanceColor.array.set(it.col.subarray(0, it.use * 3));
      m.count = it.use; it.drawn = it.use;
      m.instanceMatrix.clearUpdateRanges?.(); m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) { m.instanceColor.clearUpdateRanges?.(); m.instanceColor.needsUpdate = true; }
      m.visible = !m.userData.hidden;
    }
  }

  force() { this._last.t = 0; this._last.x = Infinity; }

  /**
   * @param focus   Figur (Sichtweite, Schattenbereich)
   * @param camera  Spielkamera (Bildausschnitt)
   * @param o { grass, view, shadowSpan, shadowFocus, shadows, now }
   * @returns true, wenn neu sortiert wurde
   */
  update(focus, camera, o) {
    if (this.off) return false;   // Debug: Ausdünnen aus (zum Vergleichen)
    const L = this._last, now = o.now ?? performance.now();
    const cp = camera.position;
    const moved = Math.hypot(focus.x - L.x, focus.z - L.z) > CULLING.move || Math.hypot(cp.x - L.cx, cp.z - L.cz) > CULLING.move
      || Math.abs((camera.zoom || 1) - L.zoom) > 0.02;
    if (!moved && now - L.t < CULLING.interval * 1000) return false;
    L.x = focus.x; L.z = focus.z; L.cx = cp.x; L.cz = cp.z; L.zoom = camera.zoom || 1; L.t = now;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const F = this.frustum, sph = this._sphere, margin = CULLING.margin;
    const sf = o.shadowFocus || focus, span = (o.shadowSpan || 0) * CULLING.shadowReach;
    let total = 0, drawn = 0;
    for (const it of this.items) {
      const m = it.mesh;
      if (m.userData.hidden) { if (m.visible) m.visible = false; continue; }   // z. B. Bodendecker-Stufe zu niedrig
      const lim = m.userData.cull === 'grass' ? o.grass : o.view;
      const lim2 = lim * lim, shadow = o.shadows && m.castShadow;
      const dst = m.instanceMatrix.array, src = it.src, P = it.pos;
      const dc = m.instanceColor?.array, sc = it.col;
      let k = 0;
      for (let i = 0; i < it.use; i++) {
        const x = P[i * 4], z = P[i * 4 + 2], r = P[i * 4 + 3];
        const dx = x - focus.x, dz = z - focus.z;
        const rr = lim + r;
        if (dx * dx + dz * dz > Math.max(lim2, rr * rr)) continue;
        sph.center.set(x, P[i * 4 + 1], z); sph.radius = r + margin;
        let vis = F.intersectsSphere(sph);
        if (!vis && shadow) vis = Math.abs(x - sf.x) < span + r && Math.abs(z - sf.z) < span + r;
        if (!vis) continue;
        dst.set(src.subarray(i * 16, i * 16 + 16), k * 16);   // Platz k kann vorher ein anderes Stück gehalten haben
        if (dc && sc) dc.set(sc.subarray(i * 3, i * 3 + 3), k * 3);
        k++;
      }
      total += it.use; drawn += k;
      if (k > 0 || it.drawn !== 0) {
        m.count = k;
        m.instanceMatrix.clearUpdateRanges?.(); m.instanceMatrix.addUpdateRange?.(0, k * 16);
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) { m.instanceColor.clearUpdateRanges?.(); m.instanceColor.addUpdateRange?.(0, k * 3); m.instanceColor.needsUpdate = true; }
      }
      it.drawn = k;
      const show = k > 0;
      if (m.visible !== show) m.visible = show;
    }
    this.stats.total = total; this.stats.drawn = drawn;
    return true;
  }
}
