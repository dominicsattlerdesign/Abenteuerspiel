import * as THREE from 'three';
import { Input } from './Input.js';
import { CameraRig } from './CameraRig.js';
import { World } from '../systems/World.js';
import { Player } from '../entities/Player.js';
import { Hud } from '../ui/Hud.js';

/**
 * Hauptklasse: Renderer, Szene, Spielschleife.
 * Spätere Phasen hängen hier weitere Systeme ein (Kampf, Loot, Dorf …).
 */
export class Game {
  constructor(container, hudRoot) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Pixeldichte begrenzen -> stabile 60 FPS auch auf Laptops mit hochauflösendem Display
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fd3ff);
    this.rig = new CameraRig();
    this.input = new Input(this.renderer.domElement);
    this.world = new World(this.scene);
    this.player = new Player(this.scene);
    this.hud = new Hud(hudRoot);
    this.hud.setDevice(this.input.device);
    this.input.onDeviceChange = (d) => this.hud.setDevice(d);

    this.rig.snapTo(this.player.position);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.clock = new THREE.Clock();
    this.time = 0;

    addEventListener('resize', () => {
      this.rig.resize();
      this.renderer.setSize(innerWidth, innerHeight);
    });
  }

  /** Ermittelt den Zielpunkt: rechter Stick (relativ zur Figur) oder Mausposition am Boden. */
  getAimPoint() {
    const p = this.player.position;
    if (this.input.aim.active) {
      return new THREE.Vector3(p.x + this.input.aim.x * 5, 0, p.z - this.input.aim.y * 5);
    }
    if (this.input.device === 'keyboard' && this.input.mouse.moved) {
      this.raycaster.setFromCamera(this.input.mouse, this.rig.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return hit;
    }
    return null; // -> Figur schaut in Laufrichtung (später: Auto-Ausrichtung auf Gegner)
  }

  start() {
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05); // große Sprünge (Tab-Wechsel) abfangen
    this.time += dt;
    this.input.update();
    this.player.update(dt, this.input, this.getAimPoint(), this.world);
    this.world.update(dt, this.time);
    this.world.followTarget(this.player.position);
    this.rig.update(dt, this.player.position);
    this.hud.update(dt);
    this.renderer.render(this.scene, this.rig.camera);
  }
}
