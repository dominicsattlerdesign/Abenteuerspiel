import * as THREE from 'three';
import { Models } from './Models.js';

const ICE_COLS = [0xd8f0fa, 0xa8d4ea, 0xffffff];
const STONE_COLS = [0x6c727c, 0x3e434c, 0xa8d4ea];

/**
 * Arena des Gletschertempels (Boss Gletscherherz): vier eisüberzogene Säulen, die Deckung gegen den Frostatem geben
 * und zerbrechen (Atem nagt an ihnen, Eisblöcke und Lawinen zerschlagen sie). Teile aus gletscherarena.glb
 * (blender/build_ice_golem.py). Bei jedem neuen Versuch wird das Gebiet neu gebaut: die Säulen stehen wieder.
 *
 *   blocks(a, b)   Säule zwischen zwei Punkten? (für den Frostatem) → Säule oder null
 *   hitNear(at, r, n)  alle Säulen in der Nähe verlieren n Leben (0 → zerbrechen)
 */
export class IceArena {
  constructor(world, center, effects, sound) {
    this.world = world;
    this.center = center.clone();
    this.fx = effects;
    this.sound = sound;
    this.root = new THREE.Group();
    world.root.add(this.root);
    const pick = (name) => {
      const m = Models.create('gletscherarena');
      const part = m?.object.getObjectByName(name);
      if (!part) return null;
      part.parent.remove(part);
      part.position.set(0, 0, 0);
      const g = new THREE.Group();
      g.add(part);
      g.scale.setScalar(m.fit || 1);
      part.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return g;
    };
    this.pick = pick;
    this.pillars = [];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4 + 0.35 * (k % 2 ? 1 : -1);
      const x = center.x + Math.cos(a) * 7.4, z = center.z + Math.sin(a) * 7.4;
      const y = world.heightAt ? world.heightAt(x, z) : 0;
      const whole = pick('saeule'), stump = pick('stumpf');
      if (!whole || !stump) continue;
      whole.position.set(x, y, z); whole.rotation.y = a;
      stump.position.set(x, y, z); stump.rotation.y = a; stump.visible = false;
      this.root.add(whole, stump);
      // eigene Materialien: Risse färben die Säule heller
      const mats = [];
      whole.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); } });
      const ob = { x, z, r: 0.95 };
      world.obstacles.push(ob);
      this.pillars.push({ x, z, r: 1.0, hp: 3, whole, stump, mats, shake: 0, ob, base: mats.map((m) => m.color.clone()) });
    }
    this.debris = [];
  }

  /** Säule zwischen a und b (xz), die noch steht? */
  blocks(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
    for (const p of this.pillars) {
      if (p.hp <= 0) continue;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2));
      if (t < 0.05 || t > 0.98) continue;
      const cx = a.x + dx * t - p.x, cz = a.z + dz * t - p.z;
      if (cx * cx + cz * cz < (p.r + 0.35) ** 2) return p;
    }
    return null;
  }

  /** Säulen im Umkreis verlieren n Leben */
  hitNear(at, r, n = 1) {
    for (const p of this.pillars) {
      if (p.hp > 0 && Math.hypot(p.x - at.x, p.z - at.z) < r + p.r) this.damage(p, n);
    }
  }

  damage(p, n = 1) {
    if (p.hp <= 0) return;
    p.hp = Math.max(0, p.hp - n);
    p.shake = 0.35;
    // Risse: Säule wird fleckig heller (Eis platzt ab)
    const k = 1 - p.hp / 3;
    p.mats.forEach((m, i) => m.color.copy(p.base[i]).lerp(new THREE.Color(0xdff2ff), k * 0.45));
    this.fx?.shatter({ x: p.x, y: 2.5, z: p.z }, 10, ICE_COLS, 0.7);
    this.sound?.('iceCrack', 0.9);
    if (p.hp <= 0) this._break(p);
  }

  _break(p) {
    p.whole.visible = false;
    p.stump.visible = true;
    p.ob.r = 0.8;
    this.fx?.shatter({ x: p.x, y: 3, z: p.z }, 30, STONE_COLS, 1.3);
    this.fx?.dust({ x: p.x, y: 0, z: p.z }, 24, { colors: [0xeef3f7, 0xb8c6d2] });
    this.sound?.('crumble', 1); this.sound?.('shatter', 0.8);
    // Trümmer fliegen weg und bleiben liegen
    for (let i = 0; i < 4; i++) {
      const g = this.pick('brocken');
      if (!g) break;
      const a = Math.random() * Math.PI * 2, s = 2.5 + Math.random() * 3;
      g.position.set(p.x, 2 + Math.random() * 2.5, p.z);
      g.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      g.scale.multiplyScalar(0.7 + Math.random() * 0.5);
      this.root.add(g);
      this.debris.push({ g, vx: Math.cos(a) * s, vy: 3 + Math.random() * 3, vz: Math.sin(a) * s, spin: (Math.random() - 0.5) * 8, rest: false });
    }
  }

  update(dt) {
    for (const p of this.pillars) {
      if (p.shake <= 0) continue;
      p.shake = Math.max(0, p.shake - dt);
      const s = p.shake * 0.25;
      p.whole.position.x = p.x + (Math.random() - 0.5) * s;
      p.whole.position.z = p.z + (Math.random() - 0.5) * s;
    }
    for (const d of this.debris) {
      if (d.rest) continue;
      d.vy -= 18 * dt;
      d.g.position.x += d.vx * dt; d.g.position.y += d.vy * dt; d.g.position.z += d.vz * dt;
      d.g.rotation.x += d.spin * dt; d.g.rotation.z += d.spin * 0.7 * dt;
      if (d.g.position.y <= 0.1) {
        d.g.position.y = 0.1;
        if (Math.abs(d.vy) < 2.5) { d.rest = true; continue; }
        d.vy *= -0.3; d.vx *= 0.5; d.vz *= 0.5; d.spin *= 0.5;
        this.sound?.('thump', 0.3);
      }
    }
  }

  dispose() {
    this.world.root.remove(this.root);
  }
}
