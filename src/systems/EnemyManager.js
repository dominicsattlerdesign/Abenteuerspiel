import * as THREE from 'three';
import { Enemy } from '../entities/Enemy.js';
import { ENEMIES, SPAWN_GROUPS, RESPAWN_DELAY } from '../data/enemies.js';

/** Verwaltet alle Gegner: Erzeugen, Aktualisieren, Treffer, Besiegen. */
export class EnemyManager {
  constructor(scene, world, effects) {
    this.scene = scene; this.world = world; this.effects = effects;
    this.enemies = [];
    this.groups = [];
    this.defeated = 0;
    this.hits = 0; // Treffer seit dem letzten Frame (für Vibration)
  }

  /** Alle Gegnergruppen des Funkelwalds erzeugen (beim Betreten) */
  spawnForest(world) {
    this.clear();
    this.world = world;
    this.groups = SPAWN_GROUPS.map((g) => ({ ...g, alive: [], respawn: 0 }));
    this.groups.forEach((g) => this._spawnGroup(g));
  }

  /** Alle Gegner entfernen (Gebietswechsel, z. B. ins Dorf) */
  clear(world) {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
    this.groups = [];
    if (world) this.world = world;
  }

  _spawnGroup(g) {
    for (let i = 0; i < g.count; i++) {
      const a = (i / g.count) * Math.PI * 2;
      const e = new Enemy(this.scene, ENEMIES.grummelpilz, g.x + Math.cos(a) * 1.6, g.z + Math.sin(a) * 1.6);
      e.group = g;
      // Gegnerstufe steigt mit der Entfernung vom Startpunkt (bessere Beute)
      e.level = 1 + Math.min(4, Math.floor(Math.hypot(g.x, g.z - 4) / 12));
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
   * Fügt einem Gegner Schaden zu (mit Krit-Chance, Zahl, Funken, Zuständen).
   * @param def    Angriffs-Definition mit damage [von, bis], optional slow/root
   * @param owner  die Spielfigur (für Krit-Chance & Schadensbonus)
   */
  damage(e, def, owner, fromPos, quiet = false) {
    if (e.dead) return;
    const st = owner.stats;
    const crit = Math.random() < st.critChance;
    let dmg = (def.damage[0] + Math.random() * (def.damage[1] - def.damage[0])) * st.damageMult;
    if (crit) dmg *= st.critMultiplier;
    dmg = Math.max(1, Math.round(dmg));
    e.takeDamage(dmg, fromPos);
    if (def.slow) e.applySlow(def.slow.amount, def.slow.time);
    if (def.root) e.applyRoot(def.root.time);
    if (def.stun) e.applyStun(def.stun);
    this.effects.hitSpark(e.position);
    this.effects.number(e.position, crit ? `${dmg}!` : `${dmg}`, crit ? 'crit' : 'dmg');
    if (!quiet) this.hits++;
    // Legendäre Effekte
    if (owner.specials.heartLeech && !def.isRainbow) owner.health = Math.min(owner.maxHealth, owner.health + 2);
    if (owner.specials.rainbow && !def.isRainbow && Math.random() < 0.35) this._rainbow(e.position, dmg, owner);
  }

  /** Regenbogen-Funken: kleiner bunter Zusatzschaden rund um den Treffer */
  _rainbow(at, dmg, owner) {
    const center = at.clone();
    this.effects.puff(center, [0xff4d4d, 0xff9a2a, 0xffe14d, 0x6fdc5a, 0x4da6ff, 0xa66bff]);
    const extra = Math.max(1, Math.round(dmg * 0.5));
    const def = { damage: [extra, extra], isRainbow: true };
    for (const e of [...this.enemies]) {
      if (e.position.distanceTo(center) < 2.5) this.damage(e, def, owner, center, true);
    }
  }

  /**
   * Trifft alle Gegner in einem Kreis (dir = null) oder Kreisausschnitt vor `center`.
   * @returns {number} Anzahl getroffener Gegner
   */
  hitArea(center, dir, range, arc, def, owner) {
    let count = 0;
    for (const e of [...this.enemies]) {
      const to = e.position.clone().sub(center).setY(0);
      const d = to.length();
      if (d > range + e.radius) continue;
      if (dir && arc < Math.PI && d > 0.3 && dir.angleTo(to) > arc) continue;
      this.damage(e, def, owner, center);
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
      if (this.onDefeat) this.onDefeat(e);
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
