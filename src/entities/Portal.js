import * as THREE from 'three';
import { ToonMaterial } from '../systems/Materials.js';

/** Leuchtendes Reiseportal (Dorf <-> Funkelwald) */
export class Portal {
  constructor(parent, x, z, color = 0x8a6bff, label = '') {
    this.position = new THREE.Vector3(x, 0, z);
    this.label = label;
    const g = new THREE.Group();
    const stone = new ToonMaterial({ color: 0xb8b0c8, flatShading: true });
    // Steinbogen aus Blöcken
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (i / 8);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.6), stone);
      b.position.set(Math.cos(a) * 1.6, 0.3 + Math.sin(a) * 2.2, 0);
      b.rotation.z = a;
      b.castShadow = true;
      g.add(b);
    }
    // Wirbelnde Portalfläche (Canvas-Verlauf, dreht sich)
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const col = new THREE.Color(color);
    const grd = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.35, `#${col.getHexString()}`);
    grd.addColorStop(1, 'rgba(40,20,90,0)');
    c.fillStyle = grd; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 5;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(64, 64, 18 + i * 14, i, i + 3.5); c.stroke(); }
    this.swirl = new THREE.Mesh(new THREE.CircleGeometry(1.35, 32),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.swirl.position.y = 1.55; this.swirl.scale.y = 1.25;
    g.add(this.swirl);
    this.light = new THREE.PointLight(color, 4, 7);
    this.light.position.set(0, 1.6, 1);
    g.add(this.light);
    // Leuchtkreis am Boden
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.7, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.06, 0.6);
    g.add(ring);
    g.position.copy(this.position);
    parent.add(g);
    this.mesh = g;
  }

  update(dt, t) {
    this.swirl.rotation.z -= dt * 2;
    this.light.intensity = 3.5 + Math.sin(t * 3) * 1;
  }
}
