import * as THREE from 'three';
import { PLAYER } from '../data/config.js';

/**
 * Die Spielfigur. Solange noch kein Blender-Modell existiert,
 * wird sie aus einfachen Grundformen zusammengesetzt (Platzhalter).
 */
export class Player {
  constructor(scene, colors = {}) {
    this.colors = { skin: 0xffd1a8, hair: 0x7a4a24, cloth: 0x4a8cff, ...colors };
    this.position = new THREE.Vector3(0, 0, 4);
    this.facing = 0;         // Blickrichtung (Rotation um Y)
    this.radius = 0.45;
    this.velocity = new THREE.Vector3();
    this.walkTime = 0;
    this.dodgeTimer = 0;     // > 0 während der Ausweichrolle
    this.dodgeCooldown = 0;
    this.dodgeDir = new THREE.Vector3();
    this.attackTimer = 0;    // kurze Schwung-Animation (Kampf folgt in Phase 2)

    this.mesh = this._buildPlaceholder();
    scene.add(this.mesh);
  }

  _buildPlaceholder() {
    const g = new THREE.Group();
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.5, 4, 8), mat(this.colors.cloth));
    body.position.y = 0.75;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mat(this.colors.skin));
    head.position.y = 1.5;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(this.colors.hair));
    hair.position.y = 1.56; hair.rotation.x = -0.25;
    // Große Kulleraugen (zeigen auch die Blickrichtung an)
    const eyeGeo = new THREE.SphereGeometry(0.07, 8, 6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222233 });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.13, 1.52, 0.31);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.13;
    // Füße für die Laufanimation
    const footGeo = new THREE.BoxGeometry(0.2, 0.15, 0.3);
    const footMat = mat(0x6b4a2b);
    this.footL = new THREE.Mesh(footGeo, footMat); this.footL.position.set(-0.17, 0.08, 0);
    this.footR = new THREE.Mesh(footGeo, footMat); this.footR.position.set(0.17, 0.08, 0);
    // Platzhalter-Waffe (Holzschwert) am rechten Arm
    this.arm = new THREE.Group(); this.arm.position.set(0.45, 0.9, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.9), mat(0xdfe6f0));
    blade.position.z = 0.5;
    this.arm.add(blade);

    this.body = new THREE.Group();
    this.body.add(body, head, hair, eyeL, eyeR, this.arm);
    g.add(this.body, this.footL, this.footR);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });

    // Weicher Ring unter der Figur, damit Kinder sie immer schnell finden
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    g.add(ring);
    return g;
  }

  /**
   * @param {number} dt Zeit seit letztem Frame (s)
   * @param {Input} input
   * @param {THREE.Vector3|null} aimPoint Weltpunkt, auf den gezielt wird (Maus/rechter Stick)
   * @param {World} world für Kollision
   */
  update(dt, input, aimPoint, world) {
    // Kamera schaut von "Süden" -> Bildschirm-oben = Welt -Z
    const mv = new THREE.Vector3(input.move.x, 0, -input.move.y);
    const moving = mv.lengthSq() > 0.0001;

    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (input.pressed('dodge') && this.dodgeTimer <= 0 && this.dodgeCooldown <= 0) {
      this.dodgeTimer = PLAYER.dodgeDuration;
      this.dodgeCooldown = PLAYER.dodgeCooldown;
      this.dodgeDir.copy(moving ? mv.clone().normalize()
        : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)));
    }
    if (input.pressed('attack') && this.attackTimer <= 0) {
      this.attackTimer = 0.3;
      input.rumble(0.3, 80);
    }

    if (this.dodgeTimer > 0) {
      // Ausweichrolle: schnell in eine Richtung, Figur dreht sich einmal
      this.dodgeTimer -= dt;
      this.position.addScaledVector(this.dodgeDir, PLAYER.dodgeSpeed * dt);
      const k = 1 - Math.max(0, this.dodgeTimer) / PLAYER.dodgeDuration;
      this.body.rotation.x = k * Math.PI * 2;
      this.body.position.y = -Math.sin(k * Math.PI) * 0.35;
      this.facing = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    } else {
      this.body.rotation.x = 0;
      this.position.addScaledVector(mv, PLAYER.moveSpeed * dt);
      // Blickrichtung: Zielen hat Vorrang, sonst Laufrichtung
      let target = null;
      if (aimPoint) target = Math.atan2(aimPoint.x - this.position.x, aimPoint.z - this.position.z);
      else if (moving) target = Math.atan2(mv.x, mv.z);
      if (target !== null) this.facing = lerpAngle(this.facing, target, Math.min(1, PLAYER.turnSpeed * dt));

      // Einfache Lauf-Animation (Wippen + Füße)
      if (moving) this.walkTime += dt * 10 * mv.length();
      else this.walkTime *= 0.8;
      const sw = Math.sin(this.walkTime);
      this.body.position.y = Math.abs(sw) * 0.08;
      this.footL.position.z = sw * 0.22;
      this.footR.position.z = -sw * 0.22;
    }

    // Angriffs-Schwung
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const k = 1 - this.attackTimer / 0.3;
      this.arm.rotation.y = Math.sin(k * Math.PI) * -1.8 + 0.6;
    } else {
      this.arm.rotation.y = 0;
    }

    world.resolveCollision(this.position, this.radius);
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
  }
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
