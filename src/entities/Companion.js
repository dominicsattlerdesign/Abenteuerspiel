import * as THREE from 'three';
import { ToonMaterial } from '../systems/Materials.js';
import { lerpAngle } from './Player.js';
import { Models } from '../systems/Models.js';
import { driveAnimal } from '../systems/Animals.js';

/** Eigenschaften der Tierfreunde */
const ANIMALS = {
  fox:    { speed: 7, biteEvery: 0.8, reach: 0.7, fly: 0, scale: 1 },
  falcon: { speed: 11, biteEvery: 0.6, reach: 0.8, fly: 1.6, scale: 0.9 },
  bear:   { speed: 5.5, biteEvery: 1.1, reach: 1.0, fly: 0, scale: 1.7 },
  wolf:   { speed: 8.5, biteEvery: 0.7, reach: 0.9, fly: 0, scale: 1, lunge: 2.2 },
};

/**
 * Tierfreund (Waldwolf, Fuchs, Falke, Bär), der für eine Weile mitkämpft.
 * Er folgt der Figur und greift Gegner in der Nähe an. Gegner greifen ihn nicht an.
 */
export class Companion {
  constructor(scene, def, owner) {
    this.def = def; this.owner = owner; this.scene = scene;
    this.kind = def.animal || 'fox';
    this.stats = ANIMALS[this.kind];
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
    const mat = (c) => new ToonMaterial({ color: c, flatShading: true });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1d1d2b });
    if (this.kind === 'falcon') return this._buildFalcon(g, mat, dark);
    if (this.kind === 'wolf') { const w = this._buildWolf(g); if (w) return w; }
    // Fuchs (orange) oder Bär (braun, größer, runde Ohren)
    const bear = this.kind === 'bear';
    const orange = mat(bear ? 0x9a6a42 : 0xff8a3a), white = mat(bear ? 0xd9b48a : 0xfff4e6);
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
      const ear = new THREE.Mesh(bear ? new THREE.SphereGeometry(0.08, 6, 4) : new THREE.ConeGeometry(0.08, 0.2, 4), orange);
      ear.position.set(sx, 0.85, 0.35);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), dark);
      eye.position.set(sx * 0.75, 0.66, 0.58);
      this.body.add(ear, eye);
    }
    this.tail = new THREE.Mesh(bear ? new THREE.SphereGeometry(0.1, 6, 4) : new THREE.ConeGeometry(0.15, 0.6, 6), orange);
    this.tail.position.set(0, 0.5, -0.5); this.tail.rotation.x = -2.2;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), white);
    tip.position.y = -0.3; this.tail.add(tip);
    this.body.add(torso, head, snout, nose, this.tail);
    this.body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.body.scale.setScalar(this.stats.scale);
    g.add(this.body);
    // Grüner Freundschaftsring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, opacity: 0.6, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    g.add(ring);
    return g;
  }

  /**
   * Waldwolf aus Blender. Neu: organischer Wolf mit Skelett (tier_wolf, Animationen gehen/traben/rennen,
   * Biss, Sitzen …); solange der nicht geladen ist, der alte Wolf, dessen Teile hier bewegt werden.
   */
  _buildWolf(g) {
    const rigged = Models.has('tier_wolf');
    const m = Models.create(rigged ? 'tier_wolf' : 'waldwolf');
    if (!m) return null;
    this.model = m;
    this.body = new THREE.Group();
    this.body.add(m.object);
    m.outline(0x2b1d36, 0.035);
    if (rigged) this.wolfA = { anim: m.anim, species: 'wolf' };
    const part = (n) => m.find(n);
    this.parts = rigged ? { legs: [] } : { head: part('head'), tail: part('tail'), legs: ['leg_fl', 'leg_fr', 'leg_bl', 'leg_br'].map(part) };
    for (const mt of m.mats) if ((mt.name || '').toLowerCase().startsWith('glow') && mt.emissive) {
      mt.emissive.setHex(0xa8d870); mt.emissiveIntensity = 1.4;
    }
    this.body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(this.body);
    // Kein Ring am Boden: der Wolf trägt seine leuchtenden Blätter als Erkennungszeichen; dazu ein sanfter Schein
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20),
      new THREE.MeshBasicMaterial({ color: 0xa8d870, transparent: true, opacity: 0.22, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; glow.scale.z = 1.5;
    g.add(glow);
    return g;
  }

  /** Wolf: Beine im Kreuzgang, Kopf nickt, Schweif wedelt; beim Biss Kopf vor und Sprung */
  _animWolf(dt, moving) {
    const P = this.parts;
    const s = moving ? Math.sin(this.anim * 0.8) : 0;
    const k = Math.min(1, dt * 12);
    P.legs.forEach((l, i) => {
      if (!l) return;
      const ph = (i === 0 || i === 3) ? 1 : -1;
      l.rotation.x += (s * 0.7 * ph - l.rotation.x) * k;
    });
    const bite = Math.max(0, this.biteTimer - (this.stats.biteEvery - 0.22)) / 0.22;
    if (P.head) P.head.rotation.x += ((bite > 0 ? 0.45 * Math.sin(bite * Math.PI) : (moving ? 0.06 * Math.cos(this.anim * 1.6) : Math.sin(this.anim * 0.3) * 0.05)) - P.head.rotation.x) * k;
    if (P.tail) {
      P.tail.rotation.y = Math.sin(this.anim * (moving ? 1.2 : 2.2)) * 0.45;
      P.tail.rotation.x = moving ? -0.35 : -0.1;
    }
    this.body.position.y = moving ? Math.abs(Math.sin(this.anim * 0.8)) * 0.07 : 0;
    this.body.rotation.x = bite > 0 ? -0.15 * Math.sin(bite * Math.PI) : 0;
  }

  /** Falke: Körper, Flügel, Schnabel – fliegt über dem Boden */
  _buildFalcon(g, mat, dark) {
    this.body = new THREE.Group();
    const brown = mat(0xb07a4a), cream = mat(0xf5e6c8), yellow = mat(0xffc83a);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), brown);
    torso.scale.set(1, 0.9, 1.4);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), cream);
    head.position.set(0, 0.12, 0.25);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), yellow);
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.1, 0.42);
    this.wings = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.28), brown);
      w.geometry.translate(0.3 * sx, 0, 0);
      w.position.set(0.1 * sx, 0.05, 0);
      this.wings.push(w); this.body.add(w);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), dark);
      eye.position.set(0.07 * sx, 0.16, 0.36); this.body.add(eye);
    }
    this.tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.25), brown);
    this.tail.position.set(0, 0, -0.32);
    this.body.add(torso, head, beak, this.tail);
    this.body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(this.body);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 20),
      new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, opacity: 0.5, depthWrite: false }));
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
    const A = this.stats;
    let goal, speed = A.speed;
    if (target) {
      goal = target.position;
      const d = this.position.distanceTo(goal);
      if (d < target.radius + A.reach) {
        speed = 0;
        if (this.biteTimer <= 0) {
          this.biteTimer = A.biteEvery;
          game.enemies.damage(target, this.def, this.owner, target.position, true);
          this.body.position.z = this.kind === 'wolf' ? 0.5 : 0.3; // Schnapp!
          if (this.kind === 'wolf') game.classFx?.leaves?.(target.position, 5);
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
    if (this.kind === 'falcon') {
      // Flügelschlag; beim Angriff stürzt er nach unten
      this.anim += dt * 6;
      this.wings[0].rotation.z = Math.sin(this.anim) * 0.6;
      this.wings[1].rotation.z = -Math.sin(this.anim) * 0.6;
      const dive = this.biteTimer > A.biteEvery - 0.25 ? 1.1 : 0;
      this.body.position.y += ((A.fly - dive + Math.sin(this.anim * 0.3) * 0.15) - this.body.position.y) * Math.min(1, dt * 8);
    } else if (this.wolfA) {
      // Biss: kurz zuschnappen (Animation „Bite“), sonst nach Tempo gehen/traben/rennen oder sitzen und schauen
      const biting = this.biteTimer > A.biteEvery - 0.35;
      driveAnimal(this.wolfA, dt, biting ? 'bite' : null, speed > 0 ? speed : 0, biting);
    } else if (this.parts) {
      this._animWolf(dt, speed > 0);
    } else {
      this.body.position.y = speed > 0 ? Math.abs(Math.sin(this.anim)) * 0.12 : 0;
      this.tail.rotation.z = Math.sin(this.anim * 0.7) * 0.5;
    }
    this.body.position.z *= 0.85;
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
    // Kurz vor dem Verschwinden blinken
    this.mesh.visible = this.time > 2 || Math.floor(this.time * 8) % 2 === 0;
    return true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => {
      if (o.geometry && !o.userData.sharedGeometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach((m) => m.dispose());
    });
  }
}

/** Verwaltet alle Tierfreunde */
export class Companions {
  constructor(scene, game) {
    this.scene = scene; this.game = game; this.list = [];
  }
  /** Druidin im Spiel: organischen Wolf vorab laden (sonst erscheint beim ersten Rufen der alte Wolf) */
  _preloadWolf() {
    if (this._wolfReq || this.game.state !== 'play' || this.game.player?.classId !== 'druid') return;
    this._wolfReq = true;
    Models.load('tier_wolf').catch(() => {});
  }
  summon(def, owner) {
    // Von jeder Tierart nur einer gleichzeitig – ein neuer ersetzt den alten
    this.list.filter((c) => c.kind === (def.animal || 'fox')).forEach((c) => {
      this.game.effects.puff(c.position); c.dispose(); this.list.splice(this.list.indexOf(c), 1);
    });
    const c = new Companion(this.scene, def, owner);
    this.list.push(c);
    if (c.kind === 'wolf') {
      // Der Wolf tritt aus einem Blätterwirbel
      this.game.classFx?.leaves?.(c.position, 18);
      this.game.effects.puff(c.position, [0xa8d870, 0x7dff8a, 0xf0ead8]);
    } else this.game.effects.puff(c.position, [0xffb04a, 0x7dff8a, 0xffffff]);
  }
  update(dt) {
    this._preloadWolf();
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
