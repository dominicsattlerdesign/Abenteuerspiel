import * as THREE from 'three';
import { ToonMaterial } from '../systems/Materials.js';
import { CHEST_TYPES } from '../data/items.js';
import { Models } from '../systems/Models.js';
import { addOutline } from '../systems/Materials.js';

/** Eine Truhe (Holz, Silber, Gold) mit Öffnungs-Animation */
export class Chest {
  constructor(scene, type, x, z) {
    this.type = type;
    this.def = CHEST_TYPES[type];
    this.position = new THREE.Vector3(x, 0, z);
    this.opened = false;
    this.openTime = 0;
    this.radius = 0.7;
    this.mesh = this._build();
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = Math.random() * 0.6 - 0.3;
    scene.add(this.mesh);
  }

  _build() {
    const d = this.def;
    const g = new THREE.Group();
    const shine = this.type === 'wood' ? {} : { emissive: d.color, emissiveIntensity: 0.15 };
    const body = new ToonMaterial({ color: d.color, flatShading: true, ...shine });
    const trim = new ToonMaterial({ color: d.trim, flatShading: true });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.75), body);
    base.position.y = 0.3;
    // Zierband: Oberkante 3 cm unter dem Deckelrand – lag früher genau auf Höhe der Truhenoberseite
    // (gleiche Ebene = Z-Fighting, flackerte bei offenem Deckel), siehe FEHLERBERICHT.md
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 0.79), trim);
    band.position.y = 0.53;
    // Deckel dreht sich um die hintere Kante
    this.lid = new THREE.Group();
    this.lid.position.set(0, 0.6, -0.375);
    const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 1.1, 10, 1, false, 0, Math.PI), body);
    lidMesh.rotation.z = Math.PI / 2; lidMesh.rotation.y = Math.PI / 2;
    lidMesh.position.z = 0.375;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.06), new ToonMaterial({ color: 0xffd84a }));
    lock.position.set(0, 0.0, 0.76);
    this.lid.add(lidMesh, lock);
    g.add(base, band, this.lid);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });

    // Blender-Modell (truhe_holz.glb / truhe_silber.glb / truhe_gold.glb oder truhe.glb)
    const custom = Models.create([`chest_${this.type}`, 'chest']);
    if (custom) {
      base.visible = band.visible = false;
      this.lid.visible = false;
      g.add(custom.object);
      this.lid = custom.find('lid') || new THREE.Group(); // Deckel aus Blender klappt auf
    }

    addOutline(g);
    // Goldtruhen funkeln leicht, damit man sie im Versteck entdeckt
    if (this.type === 'gold') {
      this.glow = new THREE.PointLight(0xffd84a, 3, 4);
      this.glow.position.y = 1;
      g.add(this.glow);
    }
    return g;
  }

  update(dt, t) {
    if (this.opened && this.openTime < 1) {
      this.openTime = Math.min(1, this.openTime + dt * 2.5);
      // Deckel springt auf und federt etwas nach
      const k = this.openTime;
      this.lid.rotation.x = -(1 - Math.pow(1 - k, 3)) * 1.9 + Math.sin(k * Math.PI * 3) * 0.1 * (1 - k);
    }
    if (!this.opened) {
      // Kleines Wackeln: "Öffne mich!"
      this.mesh.position.y = this.position.y + Math.max(0, Math.sin(t * 3 + this.position.x) * 0.04);
    }
    if (this.glow) this.glow.intensity = this.opened ? Math.max(0, this.glow.intensity - dt * 3) : 2.5 + Math.sin(t * 4) * 1;
  }
}
