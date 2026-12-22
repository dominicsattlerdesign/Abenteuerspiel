import * as THREE from 'three';
import { Quality } from './Quality.js';

/**
 * Lichtbudget: Jedes Punktlicht kostet in jedem Pixel Rechenzeit. Die Grafikstufe legt fest,
 * wie viele gleichzeitig leuchten dürfen (src/data/graphics.js → lights): die nächsten zur Figur,
 * eingeschaltete (Intensität > 0) vor ausgeschalteten.
 *
 * Die ANZAHL sichtbarer Lichter bleibt dabei immer gleich (= min(Budget, vorhandene Lichter)) –
 * es wird nur getauscht, welche. So muss Three.js keine Shader neu bauen (das würde kurz ruckeln).
 */
export class LightBudget {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.scanT = 0; this.t = 0;
    this._p = new THREE.Vector3();
  }

  /** Sofort neu verteilen (z. B. nach Stufenwechsel oder Gebietswechsel) */
  refresh() { this.scanT = 0; this.t = 0; }

  update(dt, focus) {
    this.scanT -= dt; this.t -= dt;
    if (this.scanT <= 0) {
      this.scanT = 1.5;
      this.list = [];
      this.scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) this.list.push(o); });
    }
    if (this.t > 0 || !focus) return;
    this.t = 0.25;
    const max = Quality.g.lights;
    if (this.list.length <= max) { for (const l of this.list) l.visible = true; return; }
    for (const l of this.list) {
      l.getWorldPosition(this._p);
      // eingeschaltete Lichter zuerst, dann nach Entfernung
      l.userData._score = this._p.distanceToSquared(focus) + (l.intensity > 0 ? 0 : 1e6);
    }
    this.list.sort((a, b) => a.userData._score - b.userData._score);
    this.list.forEach((l, i) => { l.visible = i < max; });
  }
}
