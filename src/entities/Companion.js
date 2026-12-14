import * as THREE from 'three';
import { lerpAngle } from './Player.js';

/**
 * Tierfreund der Druidin: ein kleiner Fuchs, der für eine Weile mitkämpft.
 * Er folgt der Figur und beißt Gegner in der Nähe. Gegner greifen ihn nicht an.
 */
export class Companion {
  constructor(scene, def, owner) {
    this.def = def; this.owner = owner; this.scene = scene;
    this.position = owner.position.clone().add(new THREE.Vector3(1, 0, 1));
    this.facing = 0;
    this.time = def.time;
    this.biteTimer = 0;
    this.anim = 0;
    this.mesh = this._build();
    scene.add(this.mesh);
  }

  _build() {
    const g = new THREE.Group();
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const orange = mat(0xff8a3a), white = mat(0xfff4e6), dark = new THREE.MeshBasicMaterial({ color: 0x1d1d2b });
    this.body = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 3, 8), orange);
    torso.rotation.x = Math.PI / 2; torso.position.y = 0.38;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), orange);
    head.position.set(0, 0.6, 0.38);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), white);
    snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.55, 0.62);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), dark);
    nose.position.set(0, 0.56, 0.74);
    for (const sx of [-0.13, 0.13]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), orange);
      ear.position.set(sx, 0.85, 0.35);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), dark);
      eye.position.set(sx * 0.75, 0.66, 0.58);
      this.body.add(ear, eye);
    }
    this.tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 6), orange);
    this.tail.position.set(0, 0.5, -0.5); this.tail.rotation.x = -2.2;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), white);
    tip.position.y = -0.3; this.tail.add(tip);
    this.body.add(torso, head, snout, nose, this.tail);
    this.body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(this.body);
    // Grüner Freundschaftsring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, opacity: 0.6, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    g.add(ring);
    return g;
  }

  /** @returns {boolean} false, wenn die Zeit abgelaufen ist */
  update(dt, game) {
    this.time -= dt;
    if (this.time <= 0 || this.owner.fainted) return false;
    this.biteTimer = Math.max(0, this.biteTimer - dt);
    const target = game.enemies.nearest(this.position, 8);
    let goal, speed = 7;
    if (target) {
      goal = target.position;
      const d = this.position.distanceTo(goal);
      if (d < target.radius + 0.7) {
        speed = 0;
        if (this.biteTimer <= 0) {
          this.biteTimer = 0.8;
          game.enemies.damage(target, this.def, this.owner, target.position, true);
          this.body.position.z = 0.3; // Schnapp!
        }
      }
    } else {
      // Neben der Figur herlaufen
      goal = this.owner.position.clone().add(new THREE.Vector3(Math.sin(this.owner.facing + 2) * 1.4, 0, Math.cos(this.owner.facing + 2) * 1.4));
      if (this.position.distanceTo(goal) < 0.5) speed = 0;
      if (this.position.distanceTo(goal) > 14) this.position.copy(goal);
    }
    const dir = goal.clone().sub(this.position).setY(0);
    if (dir.lengthSq() > 0.01) {
      dir.normalize();
      this.facing = lerpAngle(this.facing, Math.atan2(dir.x, dir.z), Math.min(1, dt * 10));
      this.position.addScaledVector(dir, speed * dt);
    }
    game.world.resolveCollision(this.position, 0.35);
    this.anim += dt * (speed > 0 ? 14 : 3);
    this.body.position.y = speed > 0 ? Math.abs(Math.sin(this.anim)) * 0.12 : 0;
    this.body.position.z *= 0.85;
    this.tail.rotation.z = Math.sin(this.anim * 0.7) * 0.5;
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
    // Kurz vor dem Verschwinden blinken
    this.mesh.visible = this.time > 2 || Math.floor(this.time * 8) % 2 === 0;
    return true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
}

/** Verwaltet alle Tierfreunde */
export class Companions {
  constructor(scene, game) { this.scene = scene; this.game = game; this.list = []; }
  summon(def, owner) {
    // Nur ein Tierfreund gleichzeitig – ein neuer ersetzt den alten
    this.list.forEach((c) => { this.game.effects.puff(c.position); c.dispose(); });
    const c = new Companion(this.scene, def, owner);
    this.list = [c];
    this.game.effects.puff(c.position, [0xffb04a, 0x7dff8a, 0xffffff]);
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if (!c.update(dt, this.game)) {
        this.game.effects.puff(c.position, [0xffb04a, 0x7dff8a, 0xffffff]);
        c.dispose(); this.list.splice(i, 1);
      }
    }
  }
  clear() { this.list.forEach((c) => c.dispose()); this.list = []; }
}
