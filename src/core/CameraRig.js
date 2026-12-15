import * as THREE from 'three';
import { CAMERA } from '../data/config.js';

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
  }
  snapTo(target) {
    this.focus.copy(target);
    this._apply();
  }
  update(dt, target) {
    this.focus.lerp(target, 1 - Math.exp(-CAMERA.followLerp * dt));
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 2);
    this._apply();
  }
  _apply() {
    this.camera.position.copy(this.focus).addScaledVector(this.offset, this.zoom);
    this.camera.lookAt(this.focus.x, this.focus.y + 0.8, this.focus.z);
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
