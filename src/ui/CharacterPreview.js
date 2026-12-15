import * as THREE from 'three';
import { buildCharacter, disposeObject } from '../entities/PlayerModel.js';
import { GearManager } from '../systems/GearManager.js';

/**
 * Kleine 3D-Ansicht der Spielfigur mit ihrer Ausrüstung (Inventar).
 * Drehen: rechter Stick oder Ziehen mit der Maus. Eigener kleiner Renderer, einmal angelegt.
 */
export class CharacterPreview {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'char-preview';
    this.renderer = null;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 0.62, 0.1, 30);
    this.camera.position.set(0, 1.25, 6.2);
    this.camera.lookAt(0, 1.08, 0);
    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a3a2c, 1.6));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.4); key.position.set(-3, 5, 4); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xbcd0ff, 1.4); rim.position.set(3, 3, -4); this.scene.add(rim);
    this.yaw = 0.45; this.spin = 0;
    this.parts = null;
    let drag = null;
    this.canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (drag !== null) { this.yaw += (e.clientX - drag) * 0.012; drag = e.clientX; } });
    this.canvas.addEventListener('pointerup', () => { drag = null; });
  }

  /** Figur neu bauen (nach Ausrüstungswechsel) */
  setPlayer(p) {
    if (this.parts) { this.scene.remove(this.parts.group); disposeObject(this.parts.group); }
    this.parts = buildCharacter(p.def.look, p.colors, p.inventory.equipment, { hero: p.classId });
    // Platzhalter-Teile (Ring, Aura) weg, Waffe in die Hand
    this.parts.ring && (this.parts.ring.visible = false);
    this.parts.aura && (this.parts.aura.visible = false);
    GearManager.place(this.parts, 'hand');
    this.scene.add(this.parts.group);
  }

  /** In ein Element hängen und Größe anpassen */
  mount(el) {
    if (!el) return;
    el.appendChild(this.canvas);
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    }
    const r = el.getBoundingClientRect();
    const w = Math.max(80, r.width), h = Math.max(120, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt, input) {
    if (!this.renderer || !this.parts || !this.canvas.isConnected) return;
    const rx = input?.rstick?.x || 0;
    this.yaw += rx * dt * 2.6;
    this.parts.group.rotation.y = this.yaw;
    this.parts.anim?.play('idle');
    this.parts.anim?.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
