import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Nachbilder beim Ausweichen: 2–3 halbtransparente Kopien der Figur in der Pose des
 * Augenblicks, die schnell verblassen. Die Kopien werden einmal pro Figur-Modell gebaut
 * (gleiche Geometrie, eigenes Skelett) und danach immer wieder verwendet.
 */
const GHOSTS = 3;
const LIFE = 0.32;          // Sekunden bis unsichtbar
const START_ALPHA = 0.38;
const COLOR = 0xb8a98c;     // gedämpftes Sandgrau (ART_STYLE)

export class Afterimages {
  constructor(scene) {
    this.scene = scene;
    this.source = null;
    this.ghosts = [];
    this.next = 0;
  }

  _build(src) {
    for (const g of this.ghosts) this.scene.remove(g.root);
    this.ghosts = [];
    this.source = src;
    this.srcNodes = [];
    src.traverse((o) => this.srcNodes.push(o));
    for (let i = 0; i < GHOSTS; i++) {
      // userData kann Verweise auf andere Objekte enthalten (z. B. Waffe → Hand) – nicht mitkopieren
      const saved = this.srcNodes.map((o) => o.userData);
      for (const o of this.srcNodes) o.userData = {};
      let root;
      try { root = SkeletonUtils.clone(src); } finally { this.srcNodes.forEach((o, k) => { o.userData = saved[k]; }); }
      const mat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0, depthWrite: false });
      const nodes = [];
      root.traverse((o) => {
        nodes.push(o);
        if (o.isLight || o.isPoints || o.isSprite) { o.visible = false; return; }
        if (o.isMesh) {
          if (o.material?.userData?.isOutline || o.material?.transparent) { o.visible = false; return; }
          o.material = mat; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 2;
        }
      });
      root.visible = false;
      root.matrixAutoUpdate = true;
      this.scene.add(root);
      this.ghosts.push({ root, nodes, mat, t: 0 });
    }
  }

  /** Ein Nachbild an der aktuellen Pose von `src` (das Figur-Modell) erzeugen */
  spawn(src) {
    if (!src) return;
    // Neu bauen, wenn sich das Modell oder seine Ordnung ändert (z. B. Waffe weggesteckt)
    const now = [];
    src.traverse((o) => now.push(o));
    if (src !== this.source || now.length !== this.srcNodes.length || now.some((o, i) => o !== this.srcNodes[i])) this._build(src);
    const g = this.ghosts[this.next++ % GHOSTS];
    const n = Math.min(g.nodes.length, this.srcNodes.length);
    for (let i = 1; i < n; i++) {
      const a = this.srcNodes[i], b = g.nodes[i];
      b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale);
    }
    src.updateWorldMatrix(true, false);
    src.matrixWorld.decompose(g.root.position, g.root.quaternion, g.root.scale);
    g.root.visible = true;
    g.t = LIFE;
    g.mat.opacity = START_ALPHA;
  }

  update(dt) {
    for (const g of this.ghosts) {
      if (g.t <= 0) continue;
      g.t -= dt;
      const k = Math.max(0, g.t / LIFE);
      g.mat.opacity = START_ALPHA * k * k;
      if (g.t <= 0) g.root.visible = false;
    }
  }
}
