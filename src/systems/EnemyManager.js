import * as THREE from 'three';
import { Enemy } from '../entities/Enemy.js';
import { ENEMIES, SPAWN_GROUPS, RESPAWN_DELAY } from '../data/enemies.js';
import { PLAYER } from '../data/config.js';

/** Verwaltet alle Gegner: Erzeugen, Aktualisieren, Treffer, Besiegen. */
export class EnemyManager {
  constructor(scene, world, effects) {
    this.scene = scene; this.world = world; this.effects = effects;
    this.enemies = [];
    this.groups = SPAWN_GROUPS.map((g) => ({ ...g, alive: [], respawn: 0 }));
    this.groups.forEach((g) => this._spawnGroup(g));
    this.defeated = 0;
  }

  _spawnGroup(g) {
    for (let i = 0; i < g.count; i++) {
      const a = (i / g.count) * Math.PI * 2;
      const e = new Enemy(this.scene, ENEMIES.grummelpilz, g.x + Math.cos(a) * 1.6, g.z + Math.sin(a) * 1.6);
      e.group = g;
      g.alive.push(e);
      this.enemies.push(e);
    }
  }

  /** Nächster lebender Gegner im Radius (für die Auto-Zielerkennung) */
  nearest(pos, range) {
    let best = null, bestD = range;
    for (const e of this.enemies) {
      const d = e.position.distanceTo(pos);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }

  /**
   * Trifft alle Gegner in einem Kreisausschnitt vor dem Spieler.
   * @returns {number} Anzahl getroffener Gegner
   */
  applyHit(player, hit) {
    let count = 0;
    const fwd = new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing));
    for (const e of this.enemies) {
      const to = e.position.clone().sub(player.position).setY(0);
      const d = to.length();
      if (d > hit.range + e.radius) continue;
      if (hit.arc < Math.PI && d > 0.3 && fwd.angleTo(to) > hit.arc) continue;
      const crit = Math.random() < PLAYER.critChance;
      let dmg = hit.damage[0] + Math.random() * (hit.damage[1] - hit.damage[0]);
      if (crit) dmg *= PLAYER.critMultiplier;
      dmg = Math.round(dmg);
      e.takeDamage(dmg, player.position);
      this.effects.hitSpark(e.position);
      this.effects.number(e.position, crit ? `${dmg}!` : `${dmg}`, crit ? 'crit' : 'dmg');
      count++;
    }
    return count;
  }

  update(dt, player, camera, onPlayerHit) {
    for (const e of this.enemies) {
      const dmg = e.update(dt, player, this.world, camera);
      if (dmg > 0) onPlayerHit(dmg, e);
    }
    // Gegner nicht ineinander schieben lassen
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i], b = this.enemies[j];
        const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
        const d = Math.hypot(dx, dz), min = a.radius + b.radius;
        if (d < min && d > 0.001) {
          const push = (min - d) / 2;
          a.position.x -= dx / d * push; a.position.z -= dz / d * push;
          b.position.x += dx / d * push; b.position.z += dz / d * push;
        }
      }
    }
    // Besiegte Gegner verpuffen in einer bunten Sternchenwolke
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.dead) continue;
      this.effects.puff(e.position);
      e.dispose();
      this.enemies.splice(i, 1);
      const g = e.group;
      g.alive.splice(g.alive.indexOf(e), 1);
      if (g.alive.length === 0) g.respawn = RESPAWN_DELAY;
      this.defeated++;
    }
    // Leere Gruppen kommen nach einer Weile zurück (nur außer Sichtweite)
    for (const g of this.groups) {
      if (g.alive.length || g.respawn <= 0) continue;
      g.respawn -= dt;
      if (g.respawn <= 0) {
        if (Math.hypot(player.position.x - g.x, player.position.z - g.z) > 16) this._spawnGroup(g);
        else g.respawn = 3;
      }
    }
  }
}
