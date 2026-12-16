import * as THREE from 'three';
import { CAMERA } from '../data/config.js';
import { SHAKE_LEVELS } from '../data/attacks.js';
import { Settings } from '../systems/Settings.js';

/** Leicht schräge Top-Down-Kamera, die dem Ziel weich folgt. */
export class CameraRig {
  constructor() {
    // Nah-Ebene 2 m (Kamera ist immer 12–25 m entfernt): 4× genauere Tiefe als mit 0,5 m – vorher konnten
    // dicht hintereinander liegende Flächen (z. B. Truhenbeschläge) bei Kantenglättung durchflackern.
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, innerWidth / innerHeight, 2, 200);
    this.offset = new THREE.Vector3(CAMERA.offset.x, CAMERA.offset.y, CAMERA.offset.z);
    this.focus = new THREE.Vector3();
    this.zoom = 1;        // >1 = weiter weg (z. B. im Bosskampf)
    this.zoomTarget = 1;
    this.trauma = 0;      // Kamerawackeln 0…1 (Stärke² = Ausschlag → kleine Treffer kaum, große deutlich)
    this.kickV = new THREE.Vector3(); // kurzer Ruck in eine Richtung (z. B. nach unten beim Aufprall)
    this.shakeT = 0;
  }
  /** Kamera wackeln lassen (0…1). Abschaltbar/verringerbar in den Optionen. */
  shake(amount, dir = null) {
    const k = SHAKE_LEVELS[Settings.get('shake') ?? 2]?.k ?? 1;
    if (k <= 0) return;
    this.trauma = Math.min(1, Math.max(this.trauma, amount * k) + amount * k * 0.25);
    if (dir) this.kickV.addScaledVector(dir, amount * k * 0.35);
  }
  snapTo(target) {
    this.focus.copy(target);
    this._apply();
  }
  update(dt, target) {
    this.focus.lerp(target, 1 - Math.exp(-CAMERA.followLerp * dt));
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 2);
    this._apply(dt);
  }
  _apply(dt = 0) {
    this.camera.position.copy(this.focus).addScaledVector(this.offset, this.zoom);
    this.camera.lookAt(this.focus.x, this.focus.y + 0.8, this.focus.z);
    if (this.trauma > 0 || this.kickV.lengthSq() > 1e-6) {
      // Weiches Rauschen (Summe von Sinus) statt Zufallszittern: wirkt wuchtig, nicht nervös
      this.shakeT += dt;
      const t = this.shakeT * 38, a = this.trauma * this.trauma * 0.55;
      const n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.3 + p * 1.7) * 0.4;
      this.camera.position.x += n(1.0, 0.3) * a + this.kickV.x;
      this.camera.position.y += n(1.3, 2.1) * a + this.kickV.y;
      this.camera.position.z += n(0.9, 4.2) * a * 0.5 + this.kickV.z;
      this.camera.rotateZ(n(0.7, 5.3) * a * 0.035);
      this.trauma = Math.max(0, this.trauma - dt * 1.7);
      this.kickV.multiplyScalar(Math.exp(-dt * 16));
    }
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
