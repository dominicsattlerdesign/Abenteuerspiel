import * as THREE from 'three';
import { SPAWNS } from '../data/spawns.js';

/**
 * Verhalten der Wüstengegner (Gebiet 2, Glutsand-Weiten). Werte in src/data/enemies.js.
 *
 *   'cactus'   Lebender Kaktus: steht getarnt wie ein echter Kaktus, öffnet erst nah die Augen,
 *              schießt Stachel-Fächer. Elite blüht und rollt zwischendurch los (Warnstreifen).
 *   'burrow'   Skorpion: Scherenzwicken; gräbt sich ein und wandert als Sandhügel unter die Figur,
 *              ein Zielkreis warnt, dann bricht er heraus. Elite packt mit der Schere zu.
 *   'snake'    Schlange: schlängelt als Wellenlinie unter dem Sand, taucht auf Abstand auf und
 *              spuckt Gift. Elite-Spucke hinterlässt eine Giftpfütze.
 *   'vulture'  Geier: sitzt erst am Boden, kreist dann über der Figur; sein Schatten wandert zum
 *              Ziel und wird dunkler (+ Zielkreis) – dann Sturzflug. Danach kurz am Boden: angreifbar!
 *
 * Jedes Verhalten hat:
 *   init(e)                       einmal beim Erzeugen
 *   update(e, dt, c) → { moveDir, moveSpeed, damage }   c = { player, toPlayer, dist, canSee, reach, world }
 *   animate(e, dt, windupK) → Stauchung (1 = keine)    Hinweise am Boden, Versinken, Schatten
 *   wake(e, hit)                  von der Gruppe gerufen (hit = false) oder getroffen (hit = true)
 *   sleep(e, v) / dispose(e)      weit weg / entfernt
 *   pose(e, target) → Abstand     Gegner-Galerie (src/debug/Gallery.js): typische Ankündigung zeigen
 */

const V = () => new THREE.Vector3();
const SAND = 0xd8bc88;

// Geteilte Formen
const GEO = {
  mound: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  disc: new THREE.CircleGeometry(1, 28),
};
const MAT = {
  mound: new THREE.MeshLambertMaterial({ color: 0xcfae78, flatShading: true }),
};

function windup(e, t, mode) {
  e._setState('windup', t);
  e.windupT = t;
  e.mode = mode;
}

function engage(e, c) {
  return c.canSee && c.dist < e.aggro && e._mayEngage();
}

function lost(e, c) {
  return !c.canSee || c.dist > e.aggro * SPAWNS.leash;
}

function wander(e, speedK) {
  if (e.stateTimer <= 0) {
    e.stateTimer = 1.5 + Math.random() * 2;
    const back = e.home.clone().sub(e.position);
    e.wanderDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).add(back.multiplyScalar(0.15)).normalize();
    if (Math.random() < 0.4) e.wanderDir.set(0, 0, 0);
  }
  return { moveDir: e.wanderDir, moveSpeed: e.speed * speedK };
}

function flatDist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

/** Zielkreis (in Enemy._build angelegt) zeigen: k = 0…1 Ankündigung */
function showRing(e, at, radius, k) {
  if (!e.targetRing) return;
  e.targetRing.position.set(at.x, 0.07, at.z);
  e.targetFill.position.set(at.x, 0.065, at.z);
  e.targetRing.scale.setScalar(radius);
  e.targetFill.scale.setScalar(radius * Math.min(1, 0.2 + k * 0.8));
  e.targetRing.material.opacity = 0.4 + k * 0.5;
  e.targetFill.material.opacity = 0.12 + k * 0.18;
}
function fadeRing(e, dt) {
  if (!e.targetRing) return;
  e.targetRing.material.opacity = Math.max(0, e.targetRing.material.opacity - dt * 4);
  e.targetFill.material.opacity = Math.max(0, e.targetFill.material.opacity - dt * 3);
}

/** Warnring vorne (Zwicken/Biss) wie beim Grummelpilz */
function frontWarn(e, dt, k, range) {
  if (k > 0) {
    e.warn.material.opacity = 0.25 + k * 0.5;
    e.warn.scale.setScalar(((range + 0.4) / e.scale) * (0.3 + k * 0.7));
    e.warn.position.set(0, 0.06, range * 0.5 / e.scale);
  } else e.warn.material.opacity = Math.max(0, e.warn.material.opacity - dt * 4);
}

/** Sandhügel / Sandwelle (hängt am Gegner-Mesh, wandert also mit) */
function addMound(e, sx, sy) {
  const m = new THREE.Mesh(GEO.mound, MAT.mound);
  m.scale.set(sx, sy, sx);
  m.visible = false;
  e.mesh.add(m);
  return m;
}

// =====================================================================
//  Lebender Kaktus
// =====================================================================
const cactus = {
  init(e) {
    e.camo = 1;            // 1 = getarnt (Gesicht eingezogen)
    e.camoT = 0;
    e.attacks = 0;
  },
  wake(e) {
    if (e.state === 'idle') { e._setState('emerge', 0.4); e.events.push({ type: 'dust', at: e.position.clone(), n: 10 }); }
  },
  pose(e) {
    e.camo = 0; e.awake = true;
    if (e.tierId === 'elite') { e.lockDir.set(-1, 0, 0); windup(e, e.def.roll.windup, 'roll'); return 6; }
    windup(e, e.def.windup, 'volley');
    return 6.2;
  },
  update(e, dt, c) {
    const d = e.def;
    let moveDir = null, moveSpeed = 0, damage = 0;
    switch (e.state) {
      case 'idle':
        // steht still wie ein echter Kaktus
        if (engage(e, c)) {
          e._setState('emerge', 0.6);
          e.events.push({ type: 'dust', at: e.position.clone(), n: 12 });
        }
        break;
      case 'emerge':
        moveDir = c.toPlayer.clone().normalize();
        if (e.stateTimer <= 0) e._setState('chase', 0.3);
        break;
      case 'chase': {
        if (lost(e, c)) { e._setState('idle', 1); break; }
        moveDir = c.toPlayer.clone().normalize(); moveSpeed = e.speed;
        if (c.dist < d.keepDistance - 1.5) moveDir.negate(), moveSpeed = e.speed * 0.7;
        else if (c.dist < d.keepDistance + 0.5) moveSpeed = 0;
        if (e.stateTimer > 0 || c.dist > d.attackRange) break;
        const roll = e.tierId === 'elite' && d.roll && e.attacks % d.roll.every === d.roll.every - 1;
        if (roll) {
          e.lockDir.copy(c.toPlayer).normalize();
          e.facing = Math.atan2(e.lockDir.x, e.lockDir.z);
          windup(e, d.roll.windup, 'roll');
        } else windup(e, d.windup, 'volley');
        e.attacks++;
        break;
      }
      case 'windup':
        moveDir = e.mode === 'roll' ? e.lockDir : c.toPlayer.clone().normalize();
        if (e.stateTimer > 0) break;
        if (e.mode === 'roll') { e._setState('action', d.roll.time); e.hitDone = false; break; }
        // Stachel-Fächer
        {
          const V0 = e.def.volley;
          const n = e.tierId === 'elite' ? V0.eliteCount : e.tierId === 'strong' ? V0.count + 1 : V0.count;
          const base = Math.atan2(c.toPlayer.x, c.toPlayer.z);
          const dmg = Math.round(e._rollDamage() * V0.damage);
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * V0.spread;
            e.events.push({ type: 'shot', kind: 'spine', from: e.position.clone().setY(0.85 * e.scale),
              dir: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), damage: dmg, speed: V0.speed, range: V0.range, radius: V0.radius });
          }
          e._setState('recover', d.recover);
        }
        break;
      case 'action': {
        // Elite rollt in die festgelegte Richtung
        e.position.addScaledVector(e.lockDir, d.roll.speed * dt);
        if (!e.hitDone && flatDist(c.player.position, e.position) < e.radius + 0.55) { e.hitDone = true; damage = e._rollDamage(); }
        if (Math.random() < 0.5) e.events.push({ type: 'dust', at: e.position.clone(), n: 1 });
        if (e.stateTimer <= 0) { e._setState('recover', d.recover + 0.4); e.dizzy = true; }
        break;
      }
      case 'recover':
        if (e.stateTimer <= 0) {
          e.dizzy = false;
          e._setState(lost(e, c) ? 'idle' : 'chase', 0.4 + Math.random() * 0.6);
        }
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    // Tarnung: nach einer Weile ohne Kampf wieder eingezogen
    if (e.state === 'idle') e.camoT += dt; else e.camoT = 0;
    const want = e.state === 'idle' && (e.camoT > 3 || !e.awake) ? 1 : 0;
    if (e.state !== 'idle') e.awake = true;
    e.camo += (want - e.camo) * Math.min(1, dt * (want ? 2 : 8));
    // Rollen: Warnstreifen
    if (e.strip) {
      e.strip.material.opacity = e.state === 'windup' && e.mode === 'roll' ? 0.2 + k * 0.4 : Math.max(0, e.strip.material.opacity - dt * 4);
    }
    e.warn.material.opacity = 0;
    if (e.state === 'windup') return 1 - k * (e.mode === 'roll' ? 0.22 : 0.12);
    return 1;
  },
};

// =====================================================================
//  Skorpion
// =====================================================================
const burrow = {
  init(e) {
    e.sink = 0;            // 0 = oben, 1 = ganz eingegraben
    e.burrowCd = 1.5 + Math.random() * 2;
    e.mound = addMound(e, 0.6, 0.26);
  },
  wake(e) {
    if (e.state === 'idle') e._setState('chase', 0);
  },
  sleep(e, v) {
    if (v) { e.sink = 0; e.hidden = false; e.untargetable = false; }
  },
  pose(e, target) {
    e.hidden = true; e.untargetable = true; e.sink = 1;
    e.target.copy(target);
    windup(e, e.def.burrow.windup, 'strike');
    return 1.6;
  },
  update(e, dt, c) {
    const d = e.def, B = d.burrow;
    let moveDir = null, moveSpeed = 0, damage = 0;
    e.burrowCd -= dt;
    switch (e.state) {
      case 'idle':
        ({ moveDir, moveSpeed } = wander(e, 0.3));
        if (engage(e, c)) e._setState('chase', 0);
        break;
      case 'chase':
        if (lost(e, c)) { e._setState('idle', 1); break; }
        moveDir = c.toPlayer.clone().normalize(); moveSpeed = e.speed;
        if (c.dist > B.minDist && e.burrowCd <= 0) {
          e.mode = 'dig'; e._setState('action', B.dig);
          e.events.push({ type: 'dust', at: e.position.clone(), n: 16 });
          break;
        }
        if (c.dist < c.reach) windup(e, d.windup, 'claw');
        break;
      case 'windup':
        if (e.mode === 'claw') {
          moveDir = c.toPlayer.clone().normalize();
          if (e.stateTimer > 0) break;
          e.knock.copy(c.toPlayer).normalize().multiplyScalar(4);
          if (c.dist < c.reach + 0.5) {
            damage = e._rollDamage();
            // Elite: packt mit der Schere zu und zwickt nach
            if (e.tierId === 'elite' && d.grab && c.player.hold(d.grab.time)) {
              e.mode = 'grab'; e._setState('action', d.grab.time);
              break;
            }
          }
          e._setState('recover', d.recover);
          break;
        }
        // 'strike': unter dem Zielkreis lauern, dann herausbrechen
        if (e.stateTimer <= 0) {
          e.hidden = false; e.untargetable = false;
          e.events.push({ type: 'land', at: e.target.clone(), radius: B.radius, sand: true });
          if (flatDist(c.player.position, e.target) < B.radius + 0.3) damage = Math.round(e._rollDamage() * B.damage);
          e._setState('recover', d.recover + 0.3);
          e.burrowCd = B.cooldown[0] + Math.random() * (B.cooldown[1] - B.cooldown[0]);
        } else {
          // Hügel wandert in den ersten Augenblicken zum Ziel
          const to = e.target.clone().sub(e.position).setY(0);
          if (to.length() > 0.05) { moveDir = to.normalize(); moveSpeed = Math.min(B.speed * 1.5, to.length() / dt); }
        }
        break;
      case 'action':
        if (e.mode === 'dig') {
          e.sink = Math.min(1, e.sink + dt / B.dig);
          if (e.stateTimer <= 0) {
            e.hidden = true; e.untargetable = true;
            e.mode = 'tunnel'; e._setState('action', B.maxTime);
          }
        } else if (e.mode === 'tunnel') {
          moveDir = c.toPlayer.clone().normalize(); moveSpeed = B.speed;
          e.dustAcc = (e.dustAcc || 0) + dt;
          if (e.dustAcc > 0.09) { e.dustAcc = 0; e.events.push({ type: 'dust', at: e.position.clone(), n: 2 }); }
          if (c.dist < 1.2 || e.stateTimer <= 0 || !c.canSee) {
            e.target.set(c.player.position.x, 0, c.player.position.z);
            windup(e, B.windup, 'strike');
          }
        } else if (e.mode === 'grab') {
          // hält fest; am Ende noch einmal zwicken
          moveDir = c.toPlayer.clone().normalize();
          if (e.stateTimer <= 0) {
            damage = Math.round(e._rollDamage() * d.grab.damage);
            e._setState('recover', d.recover);
          }
        }
        break;
      case 'recover':
        e.sink = Math.max(0, e.sink - dt * 4);
        if (e.stateTimer <= 0) e._setState(lost(e, c) ? 'idle' : 'chase', 0.3);
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    const under = e.hidden;
    e.bodyGroup.visible = !under;
    if (!under) e.bodyGroup.position.y -= e.sink * 0.7;
    // Sandhügel: beim Graben und Wandern sichtbar, wächst vor dem Herausbrechen
    e.mound.visible = under || (e.state === 'action' && e.mode === 'dig');
    if (e.mound.visible) {
      const grow = e.state === 'windup' ? 1 + k * 0.25 : 1;
      const wob = 1 + Math.sin(e.time * 18) * 0.06;
      e.mound.scale.set(0.6 * grow * wob, 0.26 * grow, 0.6 * grow);
    }
    if (e.state === 'windup' && e.mode === 'strike') showRing(e, e.target, e.def.burrow.radius, k);
    else fadeRing(e, dt);
    frontWarn(e, dt, e.state === 'windup' && e.mode === 'claw' ? k : 0, e.def.attackRange);
    return e.state === 'windup' && e.mode === 'claw' ? 1 - k * 0.18 : 1;
  },
};

// =====================================================================
//  Schlange
// =====================================================================
const snake = {
  init(e) {
    e.sink = 1;
    e.hidden = true;
    e.mound = addMound(e, 0.4, 0.14);
    e.wiggle = Math.random() * 10;
  },
  wake(e, hit) {
    if (hit && (e.state === 'idle' || e.state === 'chase')) { e._setState('emerge', 0.4); e.events.push({ type: 'dust', at: e.position.clone(), n: 10 }); }
    else if (e.state === 'idle') e._setState('chase', e.def.swim.maxTime);
  },
  sleep(e, v) {
    if (v) { e.sink = 1; e.hidden = true; e.untargetable = false; }
  },
  pose(e) {
    e.hidden = false; e.sink = 0;
    windup(e, e.def.windup, 'spit');
    return 5.5;
  },
  update(e, dt, c) {
    const d = e.def;
    let moveDir = null, moveSpeed = 0, damage = 0;
    const underground = () => {
      // Wellenlinie: Sandspur hinter der Schlange
      e.dustAcc = (e.dustAcc || 0) + dt;
      if (e.dustAcc > 0.08) { e.dustAcc = 0; e.events.push({ type: 'dust', at: e.position.clone(), n: 1, low: true }); }
    };
    switch (e.state) {
      case 'idle':
        ({ moveDir, moveSpeed } = wander(e, 0.25));
        e.sink = Math.min(1, e.sink + dt * 2);
        e.hidden = e.sink > 0.9; e.untargetable = false;
        if (moveSpeed > 0 && e.wanderDir.lengthSq() > 0) underground();
        if (engage(e, c)) { e._setState('chase', d.swim.maxTime); e.hidden = true; }
        break;
      case 'chase': {
        if (lost(e, c)) { e._setState('idle', 1); break; }
        e.sink = Math.min(1, e.sink + dt * 3);
        e.hidden = e.sink > 0.9;
        e.untargetable = e.hidden;
        // schlängelt zu einem Punkt im Abstand keepDistance
        const toward = c.toPlayer.clone().normalize();
        const off = c.dist - d.keepDistance;
        e.wiggle += dt * 7;
        const side = new THREE.Vector3(-toward.z, 0, toward.x).multiplyScalar(Math.sin(e.wiggle) * 0.8);
        moveDir = toward.multiplyScalar(Math.sign(off) || 1).add(side).normalize();
        moveSpeed = Math.abs(off) < 0.6 ? e.speed * 0.3 : e.speed;
        underground();
        if ((Math.abs(off) < 1.2 || e.stateTimer <= 0) && c.dist < d.attackRange) {
          e._setState('emerge', 0.45);
          e.events.push({ type: 'dust', at: e.position.clone(), n: 12 });
        }
        break;
      }
      case 'emerge':
        e.hidden = false; e.untargetable = false;
        e.sink = Math.max(0, e.sink - dt / 0.35);
        moveDir = c.toPlayer.clone().normalize();
        if (e.stateTimer <= 0) { e.spits = 0; windup(e, d.windup, 'spit'); }
        break;
      case 'windup':
        moveDir = c.toPlayer.clone().normalize();
        if (e.stateTimer > 0) break;
        {
          const S = d.spit;
          e.events.push({ type: 'shot', kind: 'venom', from: e.position.clone().setY(0.75 * e.scale), dir: c.toPlayer.clone().normalize(),
            damage: e._rollDamage(), speed: S.speed, range: S.range, radius: S.radius,
            puddle: e.tierId === 'elite' ? { ...d.puddle, damage: Math.max(1, Math.round(e._rollDamage() * d.puddle.damage)) } : null });
          e.spits++;
          e._setState('recover', d.recover);
        }
        break;
      case 'recover':
        moveDir = c.toPlayer.clone().normalize();
        if (e.stateTimer > 0) break;
        if (lost(e, c)) { e._setState('idle', 1); break; }
        // noch einmal spucken (stark/Elite) oder abtauchen und neu positionieren
        if (e.spits < (e.tierId === 'normal' ? 1 : 2) && c.dist < d.attackRange) windup(e, d.windup * 0.8, 'spit');
        else { e._setState('chase', d.swim.maxTime); e.events.push({ type: 'dust', at: e.position.clone(), n: 8 }); }
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    e.bodyGroup.visible = e.sink < 0.97;
    e.bodyGroup.position.y -= e.sink * 0.9;
    e.mound.visible = e.sink > 0.5;
    if (e.mound.visible) e.mound.scale.set(0.4 * (1 + Math.sin(e.time * 14) * 0.1), 0.14, 0.55);
    e.warn.material.opacity = 0;
    return e.state === 'windup' ? 1 + k * 0.08 : 1;
  },
};

// =====================================================================
//  Geier
// =====================================================================
const vulture = {
  init(e) {
    e.flyY = 0;
    e.circleSide = Math.random() < 0.5 ? 1 : -1;
    // Schatten am Boden (liegt in der Welt, nicht am fliegenden Geier)
    e.shadowDisc = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({ color: 0x2a1c10, transparent: true, opacity: 0, depthWrite: false }));
    e.shadowDisc.rotation.x = -Math.PI / 2;
    e.shadowDisc.renderOrder = 1;
    e.shadowDisc.visible = false;
    e.scene.add(e.shadowDisc);
  },
  wake(e) {
    if (e.state === 'idle') { e._setState('emerge', e.def.fly.takeoff); e.events.push({ type: 'dust', at: e.position.clone(), n: 10 }); }
  },
  pose(e, target) {
    e.flyY = e.def.fly.height + 0.6;
    e.target.copy(target);
    windup(e, e.def.windup, 'dive');
    return 4.8;
  },
  update(e, dt, c) {
    const d = e.def, F = d.fly;
    let moveDir = null, moveSpeed = 0, damage = 0;
    const toward = c.toPlayer.clone().normalize();
    switch (e.state) {
      case 'idle':
        // sitzt am Boden und pickt im Sand
        e.flyY = Math.max(0, e.flyY - dt * 3);
        ({ moveDir, moveSpeed } = wander(e, 0.15));
        if (engage(e, c)) { e._setState('emerge', F.takeoff); e.events.push({ type: 'dust', at: e.position.clone(), n: 10 }); }
        break;
      case 'emerge':
        // Abheben
        e.flyY = Math.min(F.height, e.flyY + dt * F.height / F.takeoff);
        moveDir = toward;
        if (e.stateTimer <= 0) { e._setState('chase', 0); e.circleT = F.circleTime[0] + Math.random() * (F.circleTime[1] - F.circleTime[0]); }
        break;
      case 'chase': {
        if (lost(e, c)) { e._setState('recover', 0.6); e.landing = true; break; }
        e.flyY += (F.height - e.flyY) * Math.min(1, dt * 2);
        moveSpeed = e.speed;
        if (c.dist > F.circle + 2) { moveDir = toward; break; }
        // im Kreis über der Figur
        const tang = new THREE.Vector3(-c.toPlayer.z, 0, c.toPlayer.x).multiplyScalar(e.circleSide / Math.max(0.1, c.dist));
        moveDir = tang.addScaledVector(c.toPlayer, (c.dist - F.circle) * 0.5 / Math.max(0.1, c.dist)).normalize();
        moveSpeed = e.speed * 0.75;
        e.circleT -= dt;
        if (e.circleT <= 0 && vultureFree(e)) {
          e.target.set(c.player.position.x, 0, c.player.position.z);
          e.start.copy(e.position);
          windup(e, d.windup, 'dive');
        }
        break;
      }
      case 'windup': {
        // schwebt, Schatten wandert zum Ziel; das Ziel folgt der Figur bis kurz vor dem Sturz
        const kk = 1 - Math.max(0, e.stateTimer) / e.windupT;
        if (kk < 0.65) e.target.lerp(new THREE.Vector3(c.player.position.x, 0, c.player.position.z), Math.min(1, dt * 6));
        e.flyY += (F.height + 0.6 - e.flyY) * Math.min(1, dt * 3);
        const look = e.target.clone().sub(e.position).setY(0);
        if (look.lengthSq() > 0.01) moveDir = look.normalize();
        if (e.stateTimer <= 0) {
          e.start.copy(e.position); e.startY = e.flyY;
          e._setState('action', F.dive);
        }
        break;
      }
      case 'action': {
        const t = 1 - Math.max(0, e.stateTimer) / F.dive;
        e.position.lerpVectors(e.start, e.target, t);
        e.flyY = e.startY * (1 - t * t);
        if (e.stateTimer <= 0) {
          e.flyY = 0;
          e.position.copy(e.target);
          e.events.push({ type: 'land', at: e.target.clone(), radius: F.radius, sand: true });
          if (flatDist(c.player.position, e.target) < F.radius + 0.3) damage = e._rollDamage();
          e._setState('recover', d.recover);
          e.landing = false;
        }
        break;
      }
      case 'recover':
        // am Boden: verschnaufen (jetzt gut zu treffen), dann wieder abheben
        e.flyY = Math.max(0, e.flyY - dt * 4);
        if (e.stateTimer <= 0) {
          if (lost(e, c)) { e._setState('idle', 1); break; }
          e._setState('emerge', F.takeoff);
          e.events.push({ type: 'dust', at: e.position.clone(), n: 8 });
          if (Math.random() < 0.5) e.circleSide *= -1;
        }
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    const S = e.shadowDisc;
    const fly = e.flyY / e.def.fly.height;
    let at = e.position, r = 0.7 * e.scale, op = 0.3 * Math.min(1, fly * 2);
    if (e.state === 'windup') {
      // Schatten gleitet zum Ziel und wird größer und dunkler
      at = new THREE.Vector3().lerpVectors(e.position, e.target, Math.min(1, k * 1.6));
      r = (0.7 + k * 0.9) * e.scale; op = 0.3 + k * 0.4;
      showRing(e, e.target, e.def.fly.radius, k);
    } else if (e.state === 'action') {
      showRing(e, e.target, e.def.fly.radius, 1);
      at = e.target; r = 1.5 * e.scale; op = 0.7;
    } else fadeRing(e, dt);
    S.visible = op > 0.02 && !e.asleep;
    S.position.set(at.x, 0.05, at.z);
    S.scale.set(r * 1.4, r, 1);
    S.rotation.z = -e.facing;
    S.material.opacity = op;
    e.warn.material.opacity = 0;
    return 1;
  },
  sleep(e, v) {
    if (v) { e.shadowDisc.visible = false; e.flyY = 0; }
  },
  dispose(e) {
    e.scene.remove(e.shadowDisc);
    e.shadowDisc.material.dispose();
  },
};

/** Höchstens ein Geier stürzt sich zugleich auf die Figur */
function vultureFree(e) {
  for (const o of e.manager?.active || []) {
    if (o === e || o.def.ai !== 'vulture' || o.dead) continue;
    if ((o.state === 'windup' || o.state === 'action') && o.position.distanceTo(e.position) < 16) return false;
  }
  return true;
}

export const DESERT_AI = { cactus, burrow, snake, vulture };

// Gemeinsame Bausteine (auch für die Frostgegner, src/entities/frostAI.js)
export { windup, engage, lost, wander, flatDist, showRing, fadeRing, frontWarn };
