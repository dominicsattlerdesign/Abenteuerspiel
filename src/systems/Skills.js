import * as THREE from 'three';

/**
 * Führt Angriffe und Fähigkeiten aus (siehe Typen in src/data/classes.js).
 * Wird vom Spiel aufgerufen, sobald die Figur in ihrer Animation "wirkt".
 */
export function executeSkill(game, def) {
  const p = game.player;
  const dir = p.aimDir();
  const fx = game.effects;
  game.classFx?.onCast(def, p, dir);
  switch (def.type) {
    case 'melee': {
      game.enemies.hitArea(p.position, dir, def.range, def.arc, def, p);
      // Abschluss-Schlag einer Combo: Staubring am Boden, wo die Waffe aufschlägt
      if (def.combo?.ring) {
        const at = p.position.clone().addScaledVector(dir, Math.min(1.4, def.range * 0.55));
        fx.impact.dustRing(at, 1.3, 18);
        fx.impact.shockwave(at, def.range * 0.8, 0xf4e6c0);
      }
      break;
    }

    case 'nova':
      game.enemies.hitArea(p.position, null, def.range, Math.PI, def, p);
      if (!def.noRing) fx.ring(p.position, def.range, def.color ?? 0xffffff);
      break;

    case 'projectile': {
      const count = def.count ?? 1;
      // Zauber aus der freien Hand (2. Schlag der Stab-Combo, Kettenblitz), sonst aus der Waffenspitze
      const hand = def.from === 'handL' && p.parts.custom?.find('mixamorigLeftHand');
      const origin = (hand || p.parts.tip).getWorldPosition(new THREE.Vector3());
      origin.y = Math.max(0.7, Math.min(1.2, origin.y));
      for (let i = 0; i < count; i++) {
        const a = (i - (count - 1) / 2) * (def.spread ?? 0);
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
        game.projectiles.spawn(origin, d, def, p);
      }
      break;
    }

    case 'rain': {
      // Ziel: der anvisierte Gegner, sonst ein Stück vor der Figur
      const at = p.aimTarget() ? p.aimTarget().position.clone() : p.position.clone().addScaledVector(dir, 5);
      game.projectiles.zone(at, def, p);
      break;
    }

    case 'dash':
      p.startDash(def);
      p.invulnerable = Math.max(p.invulnerable, def.dashTime);
      break;

    case 'blink': {
      // Teleport in Laufrichtung (gut zum Flüchten), sonst in Blickrichtung
      const mv = game.input.move;
      const bdir = Math.hypot(mv.x, mv.y) > 0.1
        ? new THREE.Vector3(mv.x, 0, -mv.y).normalize()
        : new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
      fx.puff(p.position, [def.color, 0xffffff]);
      p.position.addScaledVector(bdir, def.distance);
      p.facing = Math.atan2(bdir.x, bdir.z);
      game.world.resolveCollision(p.position, p.radius);
      fx.puff(p.position, [def.color, 0xffffff]);
      p.invulnerable = Math.max(p.invulnerable, 0.4);
      break;
    }

    case 'buff':
      p.addBuff(def.buff, def.color);
      fx.sparkleUp(p.position, def.color);
      fx.ring(p.position, 2, def.color);
      break;

    case 'summon':
      game.companions.summon(def, p);
      break;

    case 'chain': {
      // Blitz springt vom ersten Ziel zu weiteren Gegnern in der Nähe
      const lh = def.from === 'handL' && p.parts.custom?.find('mixamorigLeftHand');
      let from = (lh || p.parts.tip).getWorldPosition(new THREE.Vector3());
      const tg = p.aimTarget();
      let cur = tg && tg.position.distanceTo(p.position) < def.range ? tg
        : p.action?.aim ? inCone(game, p, def.range) : game.enemies.nearest(p.position, def.range);
      const hit = new Set();
      for (let i = 0; i <= def.jumps && cur; i++) {
        hit.add(cur);
        const to = cur.position.clone().setY(0.8);
        fx.lightning(from, to, def.color);
        game.enemies.damage(cur, def, p, cur.position);
        from = to;
        cur = game.enemies.enemies
          .filter((e) => !hit.has(e) && !e.dead && e.position.distanceTo(to.clone().setY(0)) < def.jumpRange)
          .sort((a, b) => a.position.distanceTo(to) - b.position.distanceTo(to))[0];
      }
      if (hit.size === 0) fx.lightning(from, from.clone().addScaledVector(dir, 5), def.color);
      break;
    }

    case 'orbit':
    case 'totem':
    case 'cloud':
      game.skillObjects.spawn(def, p, dir);
      break;
  }
}

/** Touch-Zielen: nächster Gegner ungefähr in der gezogenen Richtung (höchstens etwa 30° daneben) */
function inCone(game, p, range) {
  const a = p.action.aim;
  let best = null, bd = Infinity;
  for (const e of game.enemies.enemies) {
    if (e.dead) continue;
    const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z, d = Math.hypot(dx, dz);
    if (d > range || d < 0.01 || (dx * a.x + dz * a.z) / d < 0.87) continue;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
