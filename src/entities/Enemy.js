import * as THREE from 'three';
import { lerpAngle } from './Player.js';

// Geteilte Geometrien für alle Pilze (spart Speicher)
const GEO = {
  stem: new THREE.CylinderGeometry(0.32, 0.4, 0.6, 8),
  cap: new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  dot: new THREE.CircleGeometry(0.11, 8),
  eye: new THREE.SphereGeometry(0.09, 8, 6),
  pupil: new THREE.SphereGeometry(0.05, 6, 4),
  brow: new THREE.BoxGeometry(0.17, 0.04, 0.04),
  foot: new THREE.SphereGeometry(0.13, 6, 4),
  star: new THREE.OctahedronGeometry(0.1),
};

/**
 * Ein Gegner. Phase 2: Grummelpilz (grummelig, aber niedlich).
 * Verhalten: herumstehen -> Spieler bemerken -> hinlaufen ->
 * Angriff ankündigen (Warnring) -> schubsen -> kurz verschnaufen.
 */
export class Enemy {
  constructor(scene, def, x, z) {
    this.def = def;
    this.scene = scene;
    this.position = new THREE.Vector3(x, 0, z);
    this.home = this.position.clone();
    this.radius = def.radius;
    this.maxHealth = def.health;
    this.health = def.health;
    this.state = 'idle';
    this.stateTimer = Math.random() * 2;
    this.facing = Math.random() * Math.PI * 2;
    this.wanderDir = new THREE.Vector3();
    this.knock = new THREE.Vector3();
    this.flash = 0;
    this.time = Math.random() * 10;
    this.dead = false;
    this.slowTimer = 0; this.slowAmount = 0; // Frost: langsamer
    this.rootTimer = 0;                      // Ranken: festgehalten
    this.stunTimer = 0;                      // betäubt/eingeschlafen: keine Bewegung, kein Angriff

    this.mesh = this._build();
    this.mesh.position.copy(this.position);
    scene.add(this.mesh);
  }

  _build() {
    const c = this.def.colors;
    const g = new THREE.Group();
    // Eigene Materialien pro Gegner, damit er beim Treffer kurz aufleuchten kann
    this.mats = [
      new THREE.MeshLambertMaterial({ color: c.stem, flatShading: true }),
      new THREE.MeshLambertMaterial({ color: c.cap, flatShading: true }),
    ];
    this.bodyGroup = new THREE.Group();
    const stem = new THREE.Mesh(GEO.stem, this.mats[0]); stem.position.y = 0.38;
    const cap = new THREE.Mesh(GEO.cap, this.mats[1]); cap.position.y = 0.62; cap.scale.set(1, 0.85, 1);
    const dotMat = new THREE.MeshLambertMaterial({ color: c.dots, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, h = i % 2 ? 0.25 : 0.4;
      const d = new THREE.Mesh(GEO.dot, dotMat);
      const r = Math.cos(h * 1.6) * 0.62;
      d.position.set(Math.sin(a) * r, 0.62 + Math.sin(h * 1.6) * 0.53, Math.cos(a) * r);
      d.lookAt(d.position.x * 2, d.position.y * 1.5 - 0.3, d.position.z * 2);
      this.bodyGroup.add(d);
    }
    // Gesicht: große Augen + grummelige Augenbrauen
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const black = new THREE.MeshBasicMaterial({ color: 0x1d1d2b });
    for (const sx of [-0.13, 0.13]) {
      const e = new THREE.Mesh(GEO.eye, white); e.position.set(sx, 0.46, 0.3);
      const p = new THREE.Mesh(GEO.pupil, black); p.position.set(sx * 0.9, 0.45, 0.37);
      const b = new THREE.Mesh(GEO.brow, black); b.position.set(sx, 0.57, 0.36);
      b.rotation.z = sx > 0 ? 0.45 : -0.45;
      this.bodyGroup.add(e, p, b);
    }
    stem.castShadow = cap.castShadow = true;
    this.bodyGroup.add(stem, cap);
    g.add(this.bodyGroup);
    this.feet = [];
    for (const sx of [-0.18, 0.18]) {
      const f = new THREE.Mesh(GEO.foot, this.mats[0]); f.position.set(sx, 0.08, 0.05);
      f.scale.set(1, 0.6, 1.3); g.add(f); this.feet.push(f);
    }

    // Warnring am Boden: zeigt an, dass gleich ein Angriff kommt
    this.warn = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 24),
      new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0, depthWrite: false }));
    this.warn.rotation.x = -Math.PI / 2; this.warn.position.y = 0.06;
    this.warnScale = this.def.attackRange + 0.4;
    g.add(this.warn);

    // Kreisende Sternchen bei Betäubung
    this.stars = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffe14d });
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(GEO.star, starMat);
      const a = (i / 3) * Math.PI * 2;
      st.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4);
      this.stars.add(st);
    }
    this.stars.position.y = 1.25;
    this.stars.visible = false;
    g.add(this.stars);

    // Kleiner Lebensbalken über dem Kopf (erscheint erst nach dem ersten Treffer)
    this.hpBar = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.13), new THREE.MeshBasicMaterial({ color: 0x222233, depthTest: false }));
    this.hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.08), new THREE.MeshBasicMaterial({ color: 0xff4d6d, depthTest: false }));
    this.hpFill.position.z = 0.001;
    bg.renderOrder = 10; this.hpFill.renderOrder = 11;
    this.hpBar.add(bg, this.hpFill);
    this.hpBar.position.y = 1.45;
    this.hpBar.visible = false;
    g.add(this.hpBar);
    return g;
  }

  /** Schaden nehmen. fromPos = von wo der Treffer kam (für den Rückstoß). */
  takeDamage(amount, fromPos) {
    if (this.dead) return;
    this.health -= amount;
    this.flash = 0.15;
    this.hpBar.visible = true;
    const away = this.position.clone().sub(fromPos).setY(0).normalize();
    this.knock.copy(away).multiplyScalar(7);
    // Ein Treffer bricht den Angriff ab, wenn er gerade erst angekündigt wurde
    if (this.state === 'windup' && this.stateTimer > this.def.windup * 0.5) this._setState('recover', 0.4);
    else if (this.state === 'idle') this._setState('chase', 0);
    if (this.health <= 0) this.dead = true;
  }

  applySlow(amount, time) { this.slowAmount = amount; this.slowTimer = Math.max(this.slowTimer, time); }
  applyRoot(time) { this.rootTimer = Math.max(this.rootTimer, time); }
  applyStun(time) {
    this.stunTimer = Math.max(this.stunTimer, time);
    if (this.state === 'windup') this._setState('recover', 0.2); // Angriff abgebrochen
  }

  _setState(s, t) { this.state = s; this.stateTimer = t; }

  /**
   * @returns {number} Schaden, den der Gegner in diesem Frame am Spieler verursachen will (0 = keiner)
   */
  update(dt, player, world, camera) {
    const d = this.def;
    this.time += dt;
    this.stateTimer -= dt;
    let attackDamage = 0;
    const toPlayer = player.position.clone().sub(this.position).setY(0);
    const dist = toPlayer.length();
    const canSee = !player.fainted;
    let moveSpeed = 0, moveDir = null;

    // Betäubt: nichts tun, nur Sternchen über dem Kopf
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.stars.visible = this.stunTimer > 0;
    if (this.stunTimer > 0) {
      this.stars.rotation.y += dt * 5;
      this.stateTimer = Math.max(this.stateTimer, 0.1);
    } else switch (this.state) {
      case 'idle':
        // Ein bisschen herumschlurfen
        if (this.stateTimer <= 0) {
          this.stateTimer = 1.5 + Math.random() * 2;
          const back = this.home.clone().sub(this.position);
          this.wanderDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).add(back.multiplyScalar(0.15)).normalize();
          if (Math.random() < 0.4) this.wanderDir.set(0, 0, 0);
        }
        moveDir = this.wanderDir; moveSpeed = d.speed * 0.3;
        if (canSee && dist < d.aggroRange) this._setState('chase', 0);
        break;
      case 'chase':
        if (!canSee || dist > d.aggroRange * 1.6) { this._setState('idle', 1); break; }
        moveDir = toPlayer.clone().normalize(); moveSpeed = d.speed;
        if (dist < d.attackRange) this._setState('windup', d.windup);
        break;
      case 'windup':
        // Stillstehen, zittern und Warnring wachsen lassen
        moveDir = toPlayer.clone().normalize(); moveSpeed = 0;
        if (this.stateTimer <= 0) {
          // Schubser! Trifft nur, wenn die Figur noch nah genug ist
          if (dist < d.attackRange + 0.5) {
            attackDamage = d.damage[0] + Math.floor(Math.random() * (d.damage[1] - d.damage[0] + 1));
          }
          this.knock.copy(toPlayer).normalize().multiplyScalar(5); // kleiner Hüpfer nach vorn
          this._setState('recover', d.recover);
        }
        break;
      case 'recover':
        if (this.stateTimer <= 0) this._setState(canSee && dist < d.aggroRange ? 'chase' : 'idle', 0.5);
        break;
    }

    // Zustände: verlangsamt / festgehalten
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    if (this.slowTimer > 0) moveSpeed *= 1 - this.slowAmount;
    if (this.rootTimer > 0) moveSpeed = 0;

    // Bewegung + Rückstoß
    if (moveDir && moveSpeed > 0) this.position.addScaledVector(moveDir, moveSpeed * dt);
    if (moveDir && moveDir.lengthSq() > 0) this.facing = lerpAngle(this.facing, Math.atan2(moveDir.x, moveDir.z), Math.min(1, 8 * dt));
    this.position.addScaledVector(this.knock, dt);
    this.knock.multiplyScalar(Math.exp(-10 * dt));
    world.resolveCollision(this.position, this.radius);

    // --- Animation ---
    const walking = moveSpeed > 0.1;
    const bob = walking ? Math.abs(Math.sin(this.time * 10)) * 0.12 : Math.sin(this.time * 2) * 0.02;
    this.bodyGroup.position.y = bob;
    this.feet[0].position.z = walking ? Math.sin(this.time * 10) * 0.12 : 0.05;
    this.feet[1].position.z = walking ? -Math.sin(this.time * 10) * 0.12 : 0.05;
    let sq = 1;
    if (this.state === 'windup') {
      const k = 1 - Math.max(0, this.stateTimer) / d.windup;
      sq = 1 - k * 0.25; // zusammenstauchen = "gleich springt er!"
      this.bodyGroup.position.x = Math.sin(this.time * 60) * 0.03;
      this.warn.material.opacity = 0.25 + k * 0.5;
      this.warn.scale.setScalar(this.warnScale * (0.3 + k * 0.7));
      // Warnring liegt vor dem Pilz, in Angriffsrichtung
      this.warn.position.set(0, 0.06, d.attackRange * 0.5);
    } else {
      this.bodyGroup.position.x = 0;
      this.warn.material.opacity = Math.max(0, this.warn.material.opacity - dt * 4);
    }
    this.bodyGroup.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6);

    // Treffer-Aufleuchten
    this.flash = Math.max(0, this.flash - dt);
    // Färbung: weiß = getroffen, blau = verlangsamt, grün = festgehalten
    for (const m of this.mats) {
      if (this.flash > 0) m.emissive.setRGB(0.8, 0.8, 0.8);
      else if (this.stunTimer > 0) m.emissive.setRGB(0.35, 0.3, 0.05);
      else if (this.rootTimer > 0) m.emissive.setRGB(0.05, 0.35, 0.05);
      else if (this.slowTimer > 0) m.emissive.setRGB(0.1, 0.25, 0.5);
      else m.emissive.setRGB(0, 0, 0);
    }

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
    // Lebensbalken zur Kamera drehen
    if (this.hpBar.visible) {
      this.hpBar.quaternion.copy(this.mesh.quaternion).invert().multiply(camera.quaternion);
      const f = Math.max(0, this.health / this.maxHealth);
      this.hpFill.scale.x = f; this.hpFill.position.x = -(1 - f) * 0.47;
    }
    return attackDamage;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mats.forEach((m) => m.dispose());
    this.warn.geometry.dispose(); this.warn.material.dispose();
    this.stars.children[0].material.dispose();
  }
}
