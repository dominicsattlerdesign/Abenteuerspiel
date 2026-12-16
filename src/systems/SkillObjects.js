import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';

/**
 * Fähigkeiten, die eine Weile "im Spiel bleiben":
 *   orbit  – Kugeln/Blätter kreisen um die Figur (Zauberkugeln, Blätterwirbel)
 *   totem  – banner (heilt in der Nähe), turret (schießt), trap (explodiert bei Berührung),
 *            healCircle (Heilender Kreis der Druidin: heilt, solange man darin steht)
 *   cloud  – Niespulver-Wolke: Schaden über Zeit + verlangsamen
 */
export class SkillObjects {
  constructor(scene, game) {
    this.scene = scene; this.game = game;
    this.list = [];
  }

  spawn(def, owner, dir) {
    const fx = this.game.effects;
    let o;
    if (def.type === 'orbit') {
      // Nur eine Kugelgruppe derselben Art gleichzeitig
      this.list.filter((x) => x.def.id === def.id).forEach((x) => this._remove(x));
      const group = new THREE.Group();
      const geo = def.id === 'leafStorm' ? new THREE.ConeGeometry(0.18, 0.5, 4) : new THREE.IcosahedronGeometry(0.25, 1);
      const mat = new THREE.MeshBasicMaterial({ color: def.color });
      for (let i = 0; i < def.count; i++) group.add(new THREE.Mesh(geo, mat));
      o = { kind: 'orbit', group, hitCd: new Map() };
    } else if (def.type === 'cloud') {
      const at = owner.target ? owner.target.position.clone() : owner.position.clone().addScaledVector(dir, 5);
      const group = new THREE.Group();
      const mat = new ToonMaterial({ color: def.color, transparent: true, opacity: 0.45, depthWrite: false });
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.6 + Math.random() * 0.5, 8, 6), mat);
        const a = (i / 7) * Math.PI * 2, r = i === 0 ? 0 : def.radius * 0.55;
        b.position.set(Math.cos(a) * r, 0.5 + Math.random() * 0.3, Math.sin(a) * r);
        group.add(b);
      }
      group.position.set(at.x, 0, at.z);
      o = { kind: 'cloud', group, tick: 0 };
    } else {
      const at = def.totem === 'healCircle' ? owner.position.clone()
        : owner.position.clone().addScaledVector(dir, def.totem === 'trap' ? 2.2 : 1.5);
      this.game.world.resolveCollision(at, 0.4);
      const group = this._buildTotem(def);
      group.position.set(at.x, 0, at.z);
      o = { kind: def.totem, group, tick: 0, armed: def.totem === 'trap' ? 0.5 : 0 };
      fx.puff(at, [def.color, 0xffffff]);
    }
    Object.assign(o, { def, owner, time: def.time, age: 0 });
    this.scene.add(o.group);
    this.list.push(o);
  }

  _buildTotem(def) {
    const g = new THREE.Group();
    const lam = (c, e) => new ToonMaterial({ color: c, flatShading: true, ...(e || {}) });
    if (def.totem === 'banner') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), lam(0x8a5a32));
      pole.position.y = 1.2;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.04), lam(def.color));
      flag.position.set(0.48, 2.0, 0);
      const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), lam(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.4 }));
      heart.position.set(0.48, 2.0, 0.05);
      g.add(pole, flag, heart);
      g.userData.flag = flag;
      const ring = new THREE.Mesh(new THREE.RingGeometry(def.radius - 0.15, def.radius, 40),
        new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.35, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
      g.add(ring);
    } else if (def.totem === 'healCircle') {
      // Heilender Kreis: grün-goldener Lichtkreis mit kreisenden Blättern
      const disc = new THREE.Mesh(new THREE.CircleGeometry(def.radius, 40),
        new THREE.MeshBasicMaterial({ color: 0xc8d870, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04;
      const ring = new THREE.Mesh(new THREE.RingGeometry(def.radius - 0.18, def.radius, 48),
        new THREE.MeshBasicMaterial({ color: 0xf0e090, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
      const inner = new THREE.Mesh(new THREE.RingGeometry(def.radius * 0.55 - 0.08, def.radius * 0.55, 40),
        new THREE.MeshBasicMaterial({ color: 0x9fd86a, transparent: true, opacity: 0.5, depthWrite: false }));
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.05;
      const leaves = new THREE.Group();
      const lg = new THREE.ConeGeometry(0.12, 0.34, 3); lg.rotateX(Math.PI / 2);
      for (let i = 0; i < 10; i++) {
        const l = new THREE.Mesh(lg, lam(i % 2 ? 0x8fbf5a : 0xd8c860, { emissive: 0x405a20, emissiveIntensity: 0.4 }));
        const a = i / 10 * Math.PI * 2;
        l.position.set(Math.cos(a) * def.radius * 0.8, 0.4 + (i % 3) * 0.25, Math.sin(a) * def.radius * 0.8);
        l.rotation.y = -a;
        leaves.add(l);
      }
      g.add(disc, ring, inner, leaves);
      g.userData.leaves = leaves; g.userData.disc = disc;
      g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
      return g;
    } else if (def.totem === 'turret') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.4, 8), lam(0x8a8fb0));
      base.position.y = 0.2;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), lam(def.color, { emissive: def.color, emissiveIntensity: 0.6 }));
      crystal.position.y = 1.2; crystal.scale.set(0.8, 1.4, 0.8);
      g.add(base, crystal);
      g.userData.crystal = crystal;
    } else { // trap
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 10), lam(0x6b4a2b));
      plate.position.y = 0.06;
      const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2), lam(def.color, { emissive: def.color, emissiveIntensity: 0.8 }));
      spark.position.y = 0.3;
      g.add(plate, spark);
      g.userData.spark = spark;
    }
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    return g;
  }

  _remove(o) {
    this.scene.remove(o.group);
    o.group.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
    this.list.splice(this.list.indexOf(o), 1);
  }

  update(dt, t) {
    const { enemies, effects } = this.game;
    for (const o of [...this.list]) {
      o.time -= dt; o.age += dt;
      const def = o.def;
      if (o.time <= 0 || o.owner.fainted) { effects.puff(o.group.position, [def.color, 0xffffff]); this._remove(o); continue; }

      if (o.kind === 'orbit') {
        // Kugeln kreisen um die Figur; jeder Gegner wird höchstens alle 0,5 s getroffen
        const c = o.owner.position;
        o.group.position.set(c.x, 0, c.z);
        o.group.children.forEach((m, i) => {
          const a = o.age * 3 + (i / o.group.children.length) * Math.PI * 2;
          m.position.set(Math.cos(a) * def.orbitRadius, 1 + Math.sin(o.age * 4 + i) * 0.15, Math.sin(a) * def.orbitRadius);
          m.rotation.set(a, a * 2, 0);
          const wp = m.position.clone().add(o.group.position).setY(0);
          for (const e of enemies.enemies) {
            if (e.position.distanceTo(wp) > e.radius + 0.35) continue;
            if ((o.hitCd.get(e) || 0) > o.age) continue;
            o.hitCd.set(e, o.age + 0.5);
            enemies.damage(e, def, o.owner, wp, true);
          }
        });
      } else if (o.kind === 'cloud') {
        o.group.children.forEach((b, i) => { b.position.y = 0.5 + Math.sin(t * 2 + i) * 0.15; b.rotation.y += dt; });
        o.group.children[0].material.opacity = Math.min(0.45, o.time * 0.4);
        o.tick -= dt;
        if (o.tick <= 0) {
          o.tick = 0.5;
          enemies.hitArea(o.group.position, null, def.radius, Math.PI, def, o.owner);
          effects.sparkleUp(o.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), def.color);
        }
      } else if (o.kind === 'banner') {
        o.group.userData.flag.rotation.y = Math.sin(t * 3) * 0.3;
        o.tick -= dt;
        if (o.tick <= 0) {
          o.tick = 1;
          const p = o.owner;
          if (p.position.distanceTo(o.group.position) < def.radius && p.health < p.maxHealth) {
            const h = Math.round(def.heal);
            p.health = Math.min(p.maxHealth, p.health + h);
            effects.number(p.position, `+${h}`, 'heal');
            effects.sparkleUp(p.position, 0x7dff8a);
          }
        }
      } else if (o.kind === 'healCircle') {
        o.group.userData.leaves.rotation.y += dt * 0.8;
        o.group.userData.disc.material.opacity = 0.18 + Math.sin(t * 3) * 0.06;
        o.tick -= dt;
        if (Math.random() < dt * 10) {   // Lichtfunken steigen auf
          const a = Math.random() * Math.PI * 2, r = Math.random() * def.radius;
          effects._emit(o.group.position.x + Math.cos(a) * r, 0.1, o.group.position.z + Math.sin(a) * r,
            { life: 1, vx: 0, vy: 1.2, vz: 0, size: 0.14, color: Math.random() < 0.5 ? 0xf0e090 : 0x9fd86a, drag: 0.5 });
        }
        if (o.tick <= 0) {
          o.tick = 0.5;
          const p = o.owner;
          if (p.position.distanceTo(o.group.position) < def.radius && p.health < p.maxHealth) {
            const h = Math.max(1, Math.round(def.heal / 2));
            p.health = Math.min(p.maxHealth, p.health + h);
            effects.number(p.position, `+${h}`, 'heal');
          }
        }
      } else if (o.kind === 'turret') {
        o.group.userData.crystal.rotation.y += dt * 2;
        o.group.userData.crystal.position.y = 1.2 + Math.sin(t * 3) * 0.1;
        o.tick -= dt;
        const target = enemies.nearest(o.group.position, def.range);
        if (target && o.tick <= 0) {
          o.tick = def.fireRate;
          const from = o.group.position.clone().setY(1.2);
          const d = target.position.clone().setY(1.2).sub(from).normalize();
          this.game.projectiles.spawn(from, d, { damage: def.damage, speed: 14, range: def.range + 2, size: 0.22, color: def.color }, o.owner);
        }
      } else if (o.kind === 'trap') {
        const sp = o.group.userData.spark;
        sp.position.y = 0.3 + Math.abs(Math.sin(t * 6)) * 0.15;
        o.armed -= dt;
        if (o.armed <= 0 && enemies.nearest(o.group.position, 1.4)) {
          // Bumm! Funkenexplosion mit Betäubung
          enemies.hitArea(o.group.position, null, def.radius, Math.PI, def, o.owner);
          effects.ring(o.group.position, def.radius, def.color);
          effects.puff(o.group.position, [0xffb03a, 0xffe14d, 0xff6b6b, 0xffffff]);
          this.game.shake = Math.max(this.game.shake, 0.2);
          this._remove(o);
        }
      }
    }
  }

  clear() { [...this.list].forEach((o) => this._remove(o)); }
}
