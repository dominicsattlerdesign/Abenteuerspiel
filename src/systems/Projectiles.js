import * as THREE from 'three';

const ORB_GEO = new THREE.IcosahedronGeometry(1, 1);
const ARROW_GEO = new THREE.BoxGeometry(0.06, 0.06, 0.7);

/**
 * Geschosse der Figur (Zauberblitze, Pfeile, Feuerbälle) und
 * verzögerte Flächenangriffe (Pfeilregen, Dornenranken) mit Bodenmarkierung.
 */
export class Projectiles {
  constructor(scene, game) {
    this.scene = scene; this.game = game;
    this.list = [];
    this.zones = [];
  }

  /** Alle Geschosse & Flächen entfernen (Gebietswechsel, Ohnmacht) */
  clear() {
    for (const p of this.list) this.scene.remove(p.mesh);
    for (const z of this.zones) this.scene.remove(z.mesh, z.fill);
    this.list = []; this.zones = [];
  }

  spawn(origin, dir, def, owner) {
    let mesh;
    if (def.arrow) {
      mesh = new THREE.Mesh(ARROW_GEO, new THREE.MeshBasicMaterial({ color: def.color }));
    } else {
      mesh = new THREE.Mesh(ORB_GEO, new THREE.MeshBasicMaterial({ color: def.color }));
      mesh.scale.setScalar(def.size);
    }
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);
    this.list.push({ mesh, dir: dir.clone(), def, owner, travelled: 0, trail: 0, hitSet: new Set() });
  }

  /** Flächenangriff: Leuchtkreis am Boden, nach def.delay Sekunden Schaden */
  zone(at, def, owner) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32),
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.8, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(at.x, 0.07, at.z);
    mesh.scale.setScalar(def.radius);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.2, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.copy(mesh.position); fill.scale.setScalar(0.01);
    this.scene.add(mesh, fill);
    this.zones.push({ mesh, fill, def, owner, timer: 0, pos: new THREE.Vector3(at.x, 0, at.z), waves: def.waves || 1 });
  }

  update(dt) {
    const { enemies, effects, world } = this.game;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const pr = this.list[i];
      const step = pr.def.speed * dt;
      pr.mesh.position.addScaledVector(pr.dir, step);
      pr.travelled += step;
      if (!pr.def.arrow) pr.mesh.rotation.x += dt * 10;
      // Leuchtspur
      pr.trail -= dt;
      if (pr.trail <= 0) { pr.trail = 0.03; effects.trail(pr.mesh.position, pr.def.color); }

      let hit = null;
      for (const e of enemies.enemies) {
        if (pr.hitSet.has(e)) continue;
        if (e.position.distanceTo(pr.mesh.position.clone().setY(0)) < e.radius + (pr.def.size ?? 0.2)) { hit = e; break; }
      }
      // Durchschlagende Geschosse fliegen weiter und treffen jeden Gegner einmal
      if (hit && pr.def.pierce) {
        pr.hitSet.add(hit);
        enemies.damage(hit, pr.def, pr.owner, pr.mesh.position);
        hit = null;
      }
      const blocked = world.obstacles.some((o) =>
        Math.hypot(o.x - pr.mesh.position.x, o.z - pr.mesh.position.z) < o.r);
      if (hit || blocked || pr.travelled > pr.def.range) {
        if (pr.def.explode) {
          enemies.hitArea(pr.mesh.position, null, pr.def.explode, Math.PI, pr.def, pr.owner);
          effects.ring(pr.mesh.position, pr.def.explode, pr.def.color);
          effects.puff(pr.mesh.position, [pr.def.color, 0xffe14d, 0xffffff]);
          if (pr.def.root) effects.ring(pr.mesh.position, pr.def.explode, 0xffffff);
        } else if (hit) {
          enemies.damage(hit, pr.def, pr.owner, pr.mesh.position);
        } else effects.hitSpark(pr.mesh.position);
        this.scene.remove(pr.mesh);
        pr.mesh.material.dispose();
        this.list.splice(i, 1);
      }
    }

    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.timer += dt;
      const k = Math.min(1, z.timer / z.def.delay);
      z.fill.scale.setScalar(z.def.radius * k);       // füllt sich bis zum Einschlag
      z.mesh.material.opacity = 0.5 + Math.sin(z.timer * 20) * 0.3;
      if (k >= 1) {
        enemies.hitArea(z.pos, null, z.def.radius, Math.PI, z.def, z.owner);
        effects.rain(z.pos, z.def.radius, z.def.color);
        if (z.def.heal) { // Sonnenstrahl heilt die Figur
          const o = z.owner;
          o.health = Math.min(o.maxHealth, o.health + z.def.heal);
          effects.number(o.position, `+${z.def.heal}`, 'heal');
        }
        // Weitere Wellen (Sternenregen, Wolkenbruch)
        if (--z.waves > 0) { z.timer = z.def.delay * 0.35; continue; }
        this.scene.remove(z.mesh, z.fill);
        z.mesh.geometry.dispose(); z.mesh.material.dispose();
        z.fill.geometry.dispose(); z.fill.material.dispose();
        this.zones.splice(i, 1);
      }
    }
  }
}
