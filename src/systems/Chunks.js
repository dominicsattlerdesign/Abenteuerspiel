import * as THREE from 'three';

/**
 * Große, unbewegliche InstancedMeshes (Gras, Blumen, Steine, Büsche …) in Kacheln aufteilen.
 *
 * Ein InstancedMesh über das ganze Gebiet wird nie weggeschnitten (seine Hülle umfasst alles):
 * die Grafikkarte zeichnet jede Instanz – im Bild UND im Schattenbild. In Kacheln von `tile` Metern
 * fallen alle Kacheln außerhalb der Kamera bzw. des Schattenbereichs weg.
 *
 * Übersprungen werden Meshes mit `userData.dynamic` (werden später noch bewegt/verändert)
 * und solche mit eigenen Instanz-Attributen.
 * @returns Zahl der aufgeteilten Meshes
 */
export function chunkInstances(root, tile = 40, minCount = 250) {
  const list = [];
  root.traverse((o) => {
    if (!o.isInstancedMesh || o.userData.dynamic || o.count < minCount) return;
    if (Object.values(o.geometry.attributes).some((a) => a.isInstancedBufferAttribute)) return;
    list.push(o);
  });
  const mat = new THREE.Matrix4(), p = new THREE.Vector3(), col = new THREE.Color();
  for (const m of list) {
    m.updateMatrixWorld(true);
    const groups = new Map();
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, mat);
      p.setFromMatrixPosition(mat).applyMatrix4(m.matrixWorld);
      const k = `${Math.floor(p.x / tile)},${Math.floor(p.z / tile)}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(i);
    }
    if (groups.size < 2) continue;
    for (const ids of groups.values()) {
      const c = new THREE.InstancedMesh(m.geometry, m.material, ids.length);
      ids.forEach((i, j) => {
        m.getMatrixAt(i, mat); c.setMatrixAt(j, mat);
        if (m.instanceColor) { m.getColorAt(i, col); c.setColorAt(j, col); }
      });
      c.name = m.name;
      c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow;
      c.renderOrder = m.renderOrder;
      c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.scale.copy(m.scale);
      c.userData = { ...m.userData, chunk: true };
      delete c.userData.full; delete c.userData.shown;   // eigene Anzahl je Abschnitt (sonst zeichnet jeder Abschnitt die Gesamtzahl)
      c.computeBoundingSphere();
      m.parent.add(c);
    }
    m.parent.remove(m);
    m.dispose?.();
  }
  return list.length;
}
