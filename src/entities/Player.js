import * as THREE from 'three';
import { PLAYER, SKILLS, POTIONS } from '../data/config.js';

/**
 * Die Spielfigur. Solange noch kein Blender-Modell existiert,
 * wird sie aus einfachen Grundformen zusammengesetzt (Platzhalter).
 *
 * Zielen: Es gibt keine manuelle Zielsteuerung. Die Figur richtet sich
 * automatisch zum nächsten Gegner in Reichweite aus (Auto-Zielerkennung).
 */
export class Player {
  constructor(scene, colors = {}) {
    this.colors = { skin: 0xffd1a8, hair: 0x7a4a24, cloth: 0x3f7fe0, ...colors };
    this.spawn = new THREE.Vector3(0, 0, 4);
    this.position = this.spawn.clone();
    this.facing = Math.PI;   // zu Beginn Richtung Bildschirm-oben
    this.radius = 0.45;
    this.walkTime = 0;

    // Werte
    this.maxHealth = PLAYER.maxHealth;
    this.maxMana = PLAYER.maxMana;
    this.health = this.maxHealth;
    this.mana = this.maxMana;
    this.potions = { ...PLAYER.potions };
    this.fainted = false;
    this.invulnerable = 0;

    // Aktionen
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDir = new THREE.Vector3();
    this.attack = null;      // { kind, timer, duration, hitDone }
    this.pendingHits = [];   // vom Spiel abgeholte Treffer-Anfragen
    this.events = [];        // kleine Meldungen fürs Spiel (Trank, kein Mana …)

    this.mesh = this._buildPlaceholder();
    scene.add(this.mesh);
  }

  _buildPlaceholder() {
    const g = new THREE.Group();
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    this.clothMat = mat(this.colors.cloth);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.5, 4, 8), this.clothMat);
    body.position.y = 0.75;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 10), mat(0x6b4a2b));
    belt.position.y = 0.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mat(this.colors.skin));
    head.position.y = 1.5;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(this.colors.hair));
    hair.position.y = 1.56; hair.rotation.x = -0.25;
    // Große Kulleraugen mit Glanzpunkt (zeigen die Blickrichtung an)
    const eyeGeo = new THREE.SphereGeometry(0.075, 8, 6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1d1d2b });
    const shineGeo = new THREE.SphereGeometry(0.025, 6, 4);
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const head2 = new THREE.Group();
    for (const sx of [-0.13, 0.13]) {
      const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(sx, 1.52, 0.31);
      const s = new THREE.Mesh(shineGeo, shineMat); s.position.set(sx + 0.03, 1.55, 0.37);
      head2.add(e, s);
    }
    // Füße für die Laufanimation
    const footGeo = new THREE.BoxGeometry(0.2, 0.15, 0.3);
    const footMat = mat(0x5a3d24);
    this.footL = new THREE.Mesh(footGeo, footMat); this.footL.position.set(-0.17, 0.08, 0);
    this.footR = new THREE.Mesh(footGeo, footMat); this.footR.position.set(0.17, 0.08, 0);
    // Platzhalter-Waffe (Schwert) am rechten Arm
    this.arm = new THREE.Group(); this.arm.position.set(0.45, 0.9, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.9), mat(0xdfe6f0));
    blade.position.z = 0.55;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.08), mat(0xe0b040));
    guard.position.z = 0.1;
    this.arm.add(blade, guard);
    // Schwung-Effekt (heller Bogen), nur während des Angriffs sichtbar
    this.swoosh = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 2.0, 20, 1, -PLAYER.attackArc, PLAYER.attackArc * 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    this.swoosh.rotation.x = -Math.PI / 2; this.swoosh.rotation.z = Math.PI / 2;
    this.swoosh.position.y = 0.7;

    this.body = new THREE.Group();
    this.body.add(body, belt, head, hair, head2, this.arm);
    g.add(this.body, this.footL, this.footR, this.swoosh);
    g.traverse((o) => { if (o.isMesh && o !== this.swoosh) o.castShadow = true; });

    // Leuchtring unter der Figur, damit Kinder sie immer schnell finden
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.55, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.05;
    g.add(this.ring);
    return g;
  }

  get isDodging() { return this.dodgeTimer > 0; }

  /**
   * @param {number} dt Zeit seit letztem Frame (s)
   * @param {Input} input
   * @param {Enemy|null} target nächster Gegner (Auto-Zielerkennung) oder null
   * @param {World} world für Kollision
   */
  update(dt, input, target, world) {
    if (this.fainted) return;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.mana = Math.min(this.maxMana, this.mana + PLAYER.manaRegen * dt);
    this.health = Math.min(this.maxHealth, this.health + PLAYER.healthRegen * dt);

    // Kamera schaut von "Süden" -> Bildschirm-oben = Welt -Z
    const mv = new THREE.Vector3(input.move.x, 0, -input.move.y);
    const moving = mv.lengthSq() > 0.0001;

    // --- Tränke ---
    if (input.pressed('potionHealth')) this._drink('health');
    if (input.pressed('potionMana')) this._drink('mana');

    // --- Ausweichrolle ---
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (input.pressed('dodge') && !this.isDodging && this.dodgeCooldown <= 0) {
      this.dodgeTimer = PLAYER.dodgeDuration;
      this.dodgeCooldown = PLAYER.dodgeCooldown;
      this.attack = null;
      this.dodgeDir.copy(moving ? mv.clone().normalize()
        : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)));
    }

    // --- Angriffe starten ---
    if (!this.attack && !this.isDodging) {
      if (input.held('attack')) {
        this.attack = { kind: 'basic', timer: 0, duration: PLAYER.attackDuration, hitDone: false };
      } else if (input.pressed('skill1')) {
        const sk = SKILLS.whirl;
        if (this.mana >= sk.manaCost) {
          this.mana -= sk.manaCost;
          this.attack = { kind: 'whirl', timer: 0, duration: sk.duration, hitDone: false };
        } else this.events.push({ type: 'noMana' });
      }
    }

    // --- Auto-Zielerkennung: zum Gegner drehen, sonst in Laufrichtung ---
    let targetAngle = null;
    if (target) targetAngle = Math.atan2(target.position.x - this.position.x, target.position.z - this.position.z);
    else if (moving) targetAngle = Math.atan2(mv.x, mv.z);

    if (this.isDodging) {
      this.dodgeTimer -= dt;
      this.position.addScaledVector(this.dodgeDir, PLAYER.dodgeSpeed * dt);
      const k = 1 - Math.max(0, this.dodgeTimer) / PLAYER.dodgeDuration;
      this.body.rotation.x = k * Math.PI * 2;
      this.body.position.y = -Math.sin(k * Math.PI) * 0.35;
      this.facing = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    } else {
      this.body.rotation.x = 0;
      // Beim Angreifen etwas langsamer laufen
      const speed = PLAYER.moveSpeed * (this.attack ? 0.45 : 1);
      this.position.addScaledVector(mv, speed * dt);
      if (targetAngle !== null) this.facing = lerpAngle(this.facing, targetAngle, Math.min(1, PLAYER.turnSpeed * dt));

      // Lauf-Animation (Wippen + Füße)
      if (moving) this.walkTime += dt * 10 * mv.length();
      else this.walkTime *= 0.8;
      const sw = Math.sin(this.walkTime);
      this.body.position.y = Math.abs(sw) * 0.08;
      this.footL.position.z = sw * 0.22;
      this.footR.position.z = -sw * 0.22;
    }

    this._updateAttack(dt);

    world.resolveCollision(this.position, this.radius);
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;

    // Blinken während der Schonzeit
    this.body.visible = this.invulnerable <= 0 || Math.floor(this.invulnerable * 20) % 2 === 0;
  }

  _updateAttack(dt) {
    const a = this.attack;
    this.body.rotation.y = 0;
    if (!a) { this.arm.rotation.y = 0; this.swoosh.material.opacity = 0; return; }
    a.timer += dt;
    const k = Math.min(1, a.timer / a.duration);
    if (a.kind === 'basic') {
      this.arm.rotation.y = 0.9 - Math.sin(k * Math.PI) * 2.4;
      this.swoosh.rotation.z = Math.PI / 2;
      this.swoosh.material.opacity = Math.sin(k * Math.PI) * 0.45;
      this.swoosh.scale.setScalar(1);
      // Treffer genau in der Mitte des Schwungs
      if (!a.hitDone && k >= 0.45) {
        a.hitDone = true;
        this.pendingHits.push({ kind: 'basic', range: PLAYER.attackRange, arc: PLAYER.attackArc,
          damage: PLAYER.attackDamage });
      }
    } else if (a.kind === 'whirl') {
      // Wirbelschlag: Figur dreht sich einmal komplett, trifft rundherum
      const sk = SKILLS.whirl;
      this.body.rotation.y = k * Math.PI * 2;
      this.arm.rotation.y = -1.2;
      this.swoosh.rotation.z = k * Math.PI * 2;
      this.swoosh.scale.setScalar(sk.range / 2);
      this.swoosh.material.opacity = Math.sin(k * Math.PI) * 0.6;
      if (!a.hitDone && k >= 0.5) {
        a.hitDone = true;
        this.pendingHits.push({ kind: 'whirl', range: sk.range, arc: Math.PI, damage: sk.damage });
      }
    }
    if (k >= 1) this.attack = null;
  }

  _drink(kind) {
    const full = kind === 'health' ? this.health >= this.maxHealth : this.mana >= this.maxMana;
    if (this.potions[kind] <= 0) { this.events.push({ type: 'noPotion', kind }); return; }
    if (full) { this.events.push({ type: 'full', kind }); return; }
    this.potions[kind]--;
    const amount = POTIONS[kind].restore;
    if (kind === 'health') this.health = Math.min(this.maxHealth, this.health + amount);
    else this.mana = Math.min(this.maxMana, this.mana + amount);
    this.events.push({ type: 'drink', kind, amount });
  }

  /** Schaden abbekommen. Gibt den tatsächlichen Schaden zurück (0 = ausgewichen/geschützt). */
  takeDamage(amount) {
    if (this.fainted || this.isDodging || this.invulnerable > 0) return 0;
    this.health = Math.max(0, this.health - amount);
    this.invulnerable = PLAYER.hurtInvulnerable;
    if (this.health <= 0) this.fainted = true;
    return amount;
  }

  /** Nach der Ohnmacht am Startpunkt aufwachen */
  wakeUp() {
    this.fainted = false;
    this.health = this.maxHealth;
    this.mana = this.maxMana;
    this.position.copy(this.spawn);
    this.attack = null; this.dodgeTimer = 0;
    this.invulnerable = 1.5;
    this.mesh.rotation.z = 0;
    this.body.visible = true;
  }
}

export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
