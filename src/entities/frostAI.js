import * as THREE from 'three';
import { windup, engage, lost, wander, flatDist, showRing, fadeRing, frontWarn } from './desertAI.js';

/**
 * Verhalten der Frostgegner (Gebiet 3, Frostzinnen). Werte in src/data/enemies.js.
 *
 *   'yeti'    Schneebestie: brüllt und trommelt auf die Brust, sobald sie die Figur bemerkt.
 *             Prankenhieb (Warnring vorn), wirft Schneebrocken (stark/Elite: Eisklumpen),
 *             springt mit Bodenstampfen (Zielkreis). Elite ruft andere Schneebestien.
 *   'wraith'  Frostgeist: liegt in einer Schneeverwehung, gleitet lautlos über dem Boden.
 *             Frostatem (Kegel am Boden): verlangsamt und füllt die Kälte. Verschwindet im Nebel
 *             und taucht hinter der Figur auf (kurzer Warnring, dann Klauenhieb).
 *             Elite ruft einen kleinen Schneesturm (Kälte steigt in der Nähe).
 *   'bear'    Frostbär: Prankenhieb, Ansturm (Warnstreifen), richtet sich auf und schlägt auf den
 *             Boden – Eisspitzen brechen im Ring hervor. Elite trägt einen Eispanzer
 *             (EnemyManager: erst die Betäubungsleiste füllen, dann bricht er).
 *   'shard'   Splitterling: kleine Eisgolems in Gruppen. Faustschlag; rollt sich zur Eiskugel und
 *             rollt los (Warnstreifen), danach kurz schwindelig. Elite zerspringt in einen Eisring.
 *
 * Gleiche Schnittstelle wie src/entities/desertAI.js (init, update, animate, wake, sleep, pose, dispose).
 */

const rnd = ([a, b]) => a + Math.random() * (b - a);
const toward = (c) => c.toPlayer.clone().normalize();

// Schneeverwehung, in der der Frostgeist liegt
const DRIFT_GEO = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const DRIFT_MAT = new THREE.MeshLambertMaterial({ color: 0xeef3f8, flatShading: true });

// =====================================================================
//  Schneebestie
// =====================================================================
const yeti = {
  init(e) {
    const d = e.def;
    e.throwCd = 1 + Math.random() * 2;
    e.leapCd = 2.5 + Math.random() * 2;
    e.callCd = e.tierId === 'elite' ? rnd(d.call.every) * 0.5 : Infinity;
    e.roared = false;
    e.flyY = 0;
  },
  wake(e) {
    if (e.state !== 'idle') return;
    if (!e.roared) yeti._roar(e); else e._setState('chase', 0);
  },
  _roar(e) {
    e.roared = true;
    e._setState('emerge', e.def.roar);
    e.events.push({ type: 'frostCry', kind: 'yeti', at: e.position.clone(), big: e.tierId !== 'normal' });
  },
  pose(e, target) {
    e.target.copy(target);
    windup(e, e.def.leap.windup, 'leap');
    return 5.2;
  },
  update(e, dt, c) {
    const d = e.def, T = d.throw, L = d.leap;
    let moveDir = null, moveSpeed = 0, damage = 0;
    e.throwCd -= dt; e.leapCd -= dt; e.callCd -= dt;
    switch (e.state) {
      case 'idle':
        ({ moveDir, moveSpeed } = wander(e, 0.3));
        if (engage(e, c)) yeti._roar(e);
        break;
      case 'emerge':   // brüllen + Brusttrommeln
        moveDir = toward(c);
        if (e.stateTimer <= 0) e._setState('chase', 0.2);
        break;
      case 'chase':
        if (lost(e, c)) { e._setState('idle', 1); e.roared = false; break; }
        moveDir = toward(c); moveSpeed = e.speed;
        if (e.stateTimer > 0) break;
        if (e.callCd <= 0) { windup(e, d.call.windup, 'call'); break; }
        if (c.dist > T.minDist && c.dist < T.maxDist && e.throwCd <= 0 && Math.random() < 0.6) { windup(e, T.windup, 'throw'); break; }
        if (c.dist > L.minDist && c.dist < L.maxDist && e.leapCd <= 0) {
          e.target.set(c.player.position.x, 0, c.player.position.z);
          windup(e, L.windup, 'leap');
          break;
        }
        if (c.dist < c.reach) windup(e, d.windup, 'swipe');
        break;
      case 'windup':
        moveDir = toward(c);
        if (e.mode === 'leap') {
          const k = 1 - Math.max(0, e.stateTimer) / e.windupT;
          if (k < 0.55) e.target.lerp(new THREE.Vector3(c.player.position.x, 0, c.player.position.z), Math.min(1, dt * 5));
          moveDir = e.target.clone().sub(e.position).setY(0);
          if (moveDir.lengthSq() < 1e-4) moveDir = null; else moveDir.normalize();
        }
        if (e.stateTimer > 0) break;
        if (e.mode === 'swipe') {
          e.knock.copy(c.toPlayer).normalize().multiplyScalar(4);
          if (c.dist < c.reach + 0.5) damage = e._rollDamage();
          e._setState('recover', d.recover);
        } else if (e.mode === 'throw') {
          const chunk = e.tierId !== 'normal';
          const from = e.position.clone().setY(2.3 * e.scale);
          e.events.push({ type: 'shot', kind: chunk ? 'iceChunk' : 'snowball', from, dir: toward(c),
            damage: Math.round(e._rollDamage() * T.damage * (chunk ? T.chunk : 1)), speed: T.speed, range: T.range, radius: T.radius * (chunk ? 1.15 : 1) });
          e.events.push({ type: 'frostCry', kind: 'throw', at: e.position.clone() });
          e.throwCd = rnd(T.cooldown);
          e._setState('recover', d.recover * 0.8);
        } else if (e.mode === 'leap') {
          e.start.copy(e.position);
          e._setState('action', L.time);
          e.events.push({ type: 'frostCry', kind: 'jump', at: e.position.clone() });
        } else if (e.mode === 'call') {
          e.events.push({ type: 'frostCall', from: e, kind: 'schneebestie', radius: d.call.radius, max: d.call.max });
          e.callCd = rnd(d.call.every);
          e._setState('recover', 0.5);
        }
        break;
      case 'action': {   // Sprung mit Bodenstampfen
        const t = 1 - Math.max(0, e.stateTimer) / L.time;
        e.position.lerpVectors(e.start, e.target, t);
        e.flyY = Math.sin(Math.PI * t) * L.height;
        if (e.stateTimer <= 0) {
          e.flyY = 0;
          e.position.copy(e.target);
          e.events.push({ type: 'land', at: e.target.clone(), radius: L.radius, snow: true, big: e.tierId === 'elite' });
          if (flatDist(c.player.position, e.target) < L.radius + 0.3) damage = Math.round(e._rollDamage() * L.damage);
          e.leapCd = rnd(L.cooldown);
          e._setState('recover', d.recover + 0.3);
        }
        break;
      }
      case 'recover':
        if (e.stateTimer <= 0) e._setState(lost(e, c) ? 'idle' : 'chase', 0.3 + Math.random() * 0.5);
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    if (e.state !== 'action') e.flyY = Math.max(0, (e.flyY || 0) - dt * 6);
    const leap = (e.state === 'windup' && e.mode === 'leap') || e.state === 'action';
    if (leap) showRing(e, e.target, e.def.leap.radius, e.state === 'action' ? 1 : k);
    else fadeRing(e, dt);
    frontWarn(e, dt, e.state === 'windup' && e.mode === 'swipe' ? k : 0, e.def.attackRange);
    if (e.state === 'windup' && e.mode === 'leap') return 1 - k * 0.22;
    if (e.state === 'windup' && e.mode === 'swipe') return 1 - k * 0.1;
    return 1;
  },
  sleep(e, v) { if (v) { e.flyY = 0; e.roared = false; } },
};

// =====================================================================
//  Frostgeist
// =====================================================================
const wraith = {
  init(e) {
    const d = e.def;
    e.sink = 1; e.hidden = true;
    e.breathCd = 0.8 + Math.random();
    e.blinkCd = rnd(d.blink.cooldown) * 0.6;
    e.stormCd = e.tierId === 'elite' ? rnd(d.storm.every) * 0.5 : Infinity;
    e.stormT = 0;
    e.vanish = 0;      // 0 = sichtbar, 1 = ganz im Nebel verschwunden
    e.flyY = 0;
    // Schneeverwehung am Boden
    e.drift = new THREE.Mesh(DRIFT_GEO, DRIFT_MAT);
    e.drift.scale.set(0.85, 0.32, 0.7);
    e.mesh.add(e.drift);
    // Frostatem: Kegel am Boden (zeigt nach vorn)
    const B = d.breath;
    e.cone = new THREE.Mesh(new THREE.CircleGeometry(B.range, 22, -Math.PI / 2 - B.arc, B.arc * 2),
      new THREE.MeshBasicMaterial({ color: 0xff7a4a, transparent: true, opacity: 0, depthWrite: false }));   // Gefahr: rot-orange wie alle Ankündigungen
    e.cone.rotation.x = -Math.PI / 2;
    e.cone.position.y = 0.07;
    e.cone.scale.setScalar(1 / e.scale);
    e.cone.renderOrder = 1;
    e.cone.visible = false;
    e.mesh.add(e.cone);
  },
  wake(e) {
    if (e.state === 'idle') wraith._rise(e);
  },
  _rise(e) {
    e._setState('emerge', 0.8);
    e.hidden = false; e.untargetable = false;
    e.events.push({ type: 'snowBurst', at: e.position.clone(), n: 18 });
    e.events.push({ type: 'frostCry', kind: 'wail', at: e.position.clone() });
  },
  sleep(e, v) {
    if (v) { e.sink = 1; e.hidden = true; e.untargetable = false; e.vanish = 0; e.stormT = 0; e.flyY = 0; }
  },
  pose(e) {
    e.sink = 0; e.hidden = false; e.flyY = 0.3;
    windup(e, e.def.windup, 'breath');
    return 3.6;
  },
  update(e, dt, c) {
    const d = e.def, B = d.breath, K = d.blink;
    let moveDir = null, moveSpeed = 0, damage = 0;
    e.breathCd -= dt; e.blinkCd -= dt; e.stormCd -= dt;
    // Elite-Schneesturm: Kälte steigt nahe am Geist (src/systems/Cold.js liest player.localStorm)
    if (e.stormT > 0) {
      e.stormT -= dt;
      if (flatDist(c.player.position, e.position) < d.storm.radius) c.player.localStorm = Math.max(c.player.localStorm || 0, 1);
      e.stormAcc = (e.stormAcc || 0) + dt;
      if (e.stormAcc > 0.05) { e.stormAcc = 0; e.events.push({ type: 'blizzard', at: e.position.clone(), r: d.storm.radius }); }
    }
    switch (e.state) {
      case 'idle':
        e.sink = Math.min(1, e.sink + dt * 1.5);
        e.hidden = e.sink > 0.95;
        if (engage(e, c)) wraith._rise(e);
        break;
      case 'emerge':
        e.sink = Math.max(0, e.sink - dt / 0.6);
        moveDir = toward(c);
        if (e.stateTimer <= 0) e._setState('chase', 0.3);
        break;
      case 'chase': {
        if (lost(e, c)) { e._setState('idle', 1.5); break; }
        // lautlos gleiten, im Wunschabstand seitlich schweben
        const to = toward(c), off = c.dist - d.keepDistance;
        e.side = e.side || (Math.random() < 0.5 ? -1 : 1);
        const tang = new THREE.Vector3(-to.z, 0, to.x).multiplyScalar(e.side * 0.6);
        moveDir = to.multiplyScalar(THREE.MathUtils.clamp(off * 0.6, -1, 1)).add(tang).normalize();
        moveSpeed = Math.abs(off) > 1.5 ? e.speed : e.speed * 0.55;
        if (Math.random() < dt * 0.3) e.side *= -1;
        if (e.stateTimer > 0) break;
        if (e.stormCd <= 0) { windup(e, 1.0, 'storm'); break; }
        if (e.blinkCd <= 0 && c.dist < 10) {
          e.mode = 'vanish'; e._setState('action', K.fade);
          e.untargetable = true;
          e.events.push({ type: 'snowBurst', at: e.position.clone(), n: 10, mist: true });
          e.events.push({ type: 'frostCry', kind: 'vanish', at: e.position.clone() });
          break;
        }
        if (c.dist < B.range - 0.4 && e.breathCd <= 0) windup(e, d.windup, 'breath');
        break;
      }
      case 'windup':
        moveDir = toward(c);
        if (e.stateTimer > 0) break;
        if (e.mode === 'breath') {
          e.mode = 'breath'; e._setState('action', B.time); e.hitDone = false;
          e.events.push({ type: 'frostCry', kind: 'breath', at: e.position.clone() });
        } else if (e.mode === 'claw') {
          e.knock.copy(c.toPlayer).normalize().multiplyScalar(3);
          if (c.dist < K.reach + 0.4) damage = e._rollDamage();
          e._setState('recover', d.recover);
        } else if (e.mode === 'storm') {
          e.stormT = d.storm.time;
          e.stormCd = rnd(d.storm.every) + d.storm.time;
          e.events.push({ type: 'frostCry', kind: 'storm', at: e.position.clone() });
          e._setState('recover', 0.4);
        }
        break;
      case 'action':
        if (e.mode === 'breath') {
          // Atem strömt nach vorn; trifft einmal, wenn die Figur im Kegel steht
          const fwd = new THREE.Vector3(Math.sin(e.facing), 0, Math.cos(e.facing));
          e.events.push({ type: 'frostBreath', at: e.position.clone().setY(1.55 * e.scale + (e.flyY || 0)), dir: fwd, range: B.range });
          if (!e.hitDone && c.dist < B.range + 0.3 && c.dist > 0.01) {
            const ang = fwd.angleTo(c.toPlayer.clone().normalize());
            if (ang < B.arc + 0.12) {
              e.hitDone = true;
              damage = Math.max(1, Math.round(e._rollDamage() * B.damage));
              e.hitCold = e.tierId === 'elite' ? B.eliteCold : B.cold;
              e.hitSlow = B.slow;
            }
          }
          if (e.stateTimer <= 0) { e.breathCd = rnd(B.cooldown); e._setState('recover', d.recover); }
        } else if (e.mode === 'vanish') {
          e.vanish = Math.min(1, e.vanish + dt / (K.fade * 0.8));
          e.hidden = e.vanish > 0.9;
          if (e.stateTimer <= 0) {
            // hinter der Figur wieder auftauchen
            const pf = new THREE.Vector3(Math.sin(c.player.facing), 0, Math.cos(c.player.facing));
            e.position.set(c.player.position.x - pf.x * K.behind, 0, c.player.position.z - pf.z * K.behind);
            e.facing = Math.atan2(pf.x, pf.z);
            e.mode = 'appear'; e._setState('action', 0.3);
            e.hidden = false;
            e.events.push({ type: 'snowBurst', at: e.position.clone(), n: 14, mist: true });
          }
        } else if (e.mode === 'appear') {
          e.vanish = Math.max(0, e.vanish - dt / 0.3);
          moveDir = toward(c);
          if (e.stateTimer <= 0) {
            e.untargetable = false; e.vanish = 0;
            e.blinkCd = rnd(K.cooldown);
            windup(e, K.claw, 'claw');
          }
        }
        break;
      case 'recover':
        moveDir = toward(c); moveSpeed = 0;
        if (e.stateTimer <= 0) e._setState(lost(e, c) ? 'idle' : 'chase', 0.4 + Math.random() * 0.5);
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    // Schweben über dem Boden, aus der Verwehung aufsteigen
    const hover = 0.28 + Math.sin(e.time * 2.1) * 0.07;
    e.flyY = (1 - e.sink) * hover;
    e.bodyGroup.visible = e.sink < 0.97 && e.vanish < 0.97;
    e.bodyGroup.position.y -= e.sink * 1.6;
    e.drift.visible = e.sink > 0.15;
    e.drift.scale.set(0.85, 0.32 * Math.min(1, e.sink * 1.4) * (1 + Math.sin(e.time * 1.3) * 0.04), 0.7);
    e.drift.position.y = -(e.flyY || 0) / e.scale;
    // Kegel des Frostatems
    const C = e.cone.material;
    if (e.state === 'windup' && e.mode === 'breath') C.opacity = 0.12 + k * 0.3;
    else if (e.state === 'action' && e.mode === 'breath') C.opacity = 0.42;
    else C.opacity = Math.max(0, C.opacity - dt * 3);
    e.cone.visible = C.opacity > 0.01;
    e.cone.position.y = 0.07 / e.scale - (e.flyY || 0) / e.scale;
    frontWarn(e, dt, e.state === 'windup' && e.mode === 'claw' ? k : 0, e.def.blink.reach);
    e.warn.position.y = 0.06 - (e.flyY || 0) / e.scale;
    if (e.state === 'windup' && e.mode === 'breath') return 1 + k * 0.08;
    return 1;
  },
  dispose(e) {
    e.cone.geometry.dispose(); e.cone.material.dispose();
  },
};

// =====================================================================
//  Frostbär
// =====================================================================
const bear = {
  init(e) {
    const d = e.def;
    e.rollCd = 1.5 + Math.random() * 2;
    e.slamCd = 2 + Math.random() * 2;
    e.shellUp = e.tierId === 'elite' && !!d.iceShell;   // Elite: Eispanzer (EnemyManager.damage)
  },
  wake(e) {
    if (e.state === 'idle') bear._growl(e);
  },
  _growl(e) {
    e._setState('emerge', 0.6);
    e.events.push({ type: 'frostCry', kind: 'growl', at: e.position.clone(), big: e.tierId !== 'normal' });
  },
  pose(e) {
    if (e.tierId === 'elite') { windup(e, e.def.slam.windup, 'slam'); return 2.6; }
    e.lockDir.set(-1, 0, 0); e.facing = -Math.PI / 2;
    windup(e, e.def.roll.windup, 'charge');
    return 7;
  },
  update(e, dt, c) {
    const d = e.def, R = d.roll, S = d.slam;
    let moveDir = null, moveSpeed = 0, damage = 0;
    e.rollCd -= dt; e.slamCd -= dt;
    switch (e.state) {
      case 'idle':
        ({ moveDir, moveSpeed } = wander(e, 0.25));
        if (engage(e, c)) bear._growl(e);
        break;
      case 'emerge':
        moveDir = toward(c);
        if (e.stateTimer <= 0) e._setState('chase', 0.2);
        break;
      case 'chase':
        if (lost(e, c)) { e._setState('idle', 1); break; }
        moveDir = toward(c); moveSpeed = e.speed;
        if (e.stateTimer > 0) break;
        if (c.dist > R.minDist && c.dist < R.maxDist && e.rollCd <= 0) {
          e.lockDir.copy(c.toPlayer).normalize();
          e.facing = Math.atan2(e.lockDir.x, e.lockDir.z);
          windup(e, R.windup, 'charge');
          break;
        }
        if (c.dist < S.radius - 0.2 && e.slamCd <= 0) { windup(e, S.windup, 'slam'); break; }
        if (c.dist < c.reach) windup(e, d.windup, 'swipe');
        break;
      case 'windup':
        moveDir = e.mode === 'charge' ? e.lockDir : toward(c);
        if (e.stateTimer > 0) break;
        if (e.mode === 'swipe') {
          e.knock.copy(c.toPlayer).normalize().multiplyScalar(4);
          if (c.dist < c.reach + 0.5) damage = e._rollDamage();
          e._setState('recover', d.recover);
        } else if (e.mode === 'charge') {
          e._setState('action', R.time); e.hitDone = false;
          e.events.push({ type: 'frostCry', kind: 'growl', at: e.position.clone() });
        } else if (e.mode === 'slam') {
          e.events.push({ type: 'iceSpikes', at: e.position.clone(), radius: S.radius, big: e.tierId === 'elite' });
          if (c.dist < S.radius + 0.3) damage = Math.round(e._rollDamage() * S.damage);
          e.slamCd = rnd(S.cooldown);
          e._setState('recover', d.recover + 0.4);   // danach kurz verschnaufen: angreifbar
        }
        break;
      case 'action':
        e.position.addScaledVector(e.lockDir, R.speed * dt);
        if (!e.hitDone && flatDist(c.player.position, e.position) < e.radius + 0.6) {
          e.hitDone = true; damage = Math.round(e._rollDamage() * R.damage);
          e.knock.set(0, 0, 0);
        }
        e.dustAcc = (e.dustAcc || 0) + dt;
        if (e.dustAcc > 0.06) { e.dustAcc = 0; e.events.push({ type: 'snowBurst', at: e.position.clone(), n: 2, low: true }); }
        if (e.stateTimer <= 0) { e.rollCd = rnd(R.cooldown); e._setState('recover', d.recover + 0.2); }
        break;
      case 'recover':
        if (e.stateTimer <= 0) e._setState(lost(e, c) ? 'idle' : 'chase', 0.3 + Math.random() * 0.4);
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    if (e.strip) {
      e.strip.material.opacity = e.state === 'windup' && e.mode === 'charge' ? 0.2 + k * 0.4 : Math.max(0, e.strip.material.opacity - dt * 4);
    }
    if (e.state === 'windup' && e.mode === 'slam') showRing(e, e.position, e.def.slam.radius, k);
    else fadeRing(e, dt);
    frontWarn(e, dt, e.state === 'windup' && e.mode === 'swipe' ? k : 0, e.def.attackRange);
    if (e.state === 'windup' && e.mode === 'charge') return 1 - k * 0.12;
    return 1;
  },
};

// =====================================================================
//  Splitterling
// =====================================================================
const shard = {
  init(e) {
    e.rollCd = 1 + Math.random() * 3;
    e.curl = 0;     // 0 = aufrecht, 1 = zur Kugel gerollt (Rig)
  },
  wake(e) {
    if (e.state === 'idle') { e._setState('chase', 0.2); e.events.push({ type: 'frostCry', kind: 'clink', at: e.position.clone() }); }
  },
  pose(e) {
    e.lockDir.set(-1, 0, 0); e.facing = -Math.PI / 2;
    windup(e, e.def.roll.windup, 'roll');
    return 5.5;
  },
  update(e, dt, c) {
    const d = e.def, R = d.roll;
    let moveDir = null, moveSpeed = 0, damage = 0;
    e.rollCd -= dt;
    switch (e.state) {
      case 'idle':
        ({ moveDir, moveSpeed } = wander(e, 0.35));
        if (engage(e, c)) shard.wake(e);
        break;
      case 'chase':
        if (lost(e, c)) { e._setState('idle', 1); break; }
        moveDir = toward(c); moveSpeed = e.speed;
        if (e.stateTimer > 0) break;
        if (c.dist > R.minDist && c.dist < R.maxDist && e.rollCd <= 0) {
          e.lockDir.copy(c.toPlayer).normalize();
          e.facing = Math.atan2(e.lockDir.x, e.lockDir.z);
          windup(e, R.windup, 'roll');
          break;
        }
        if (c.dist < c.reach) windup(e, d.windup, 'punch');
        break;
      case 'windup':
        moveDir = e.mode === 'roll' ? e.lockDir : toward(c);
        if (e.stateTimer > 0) break;
        if (e.mode === 'punch') {
          e.knock.copy(c.toPlayer).normalize().multiplyScalar(4);
          if (c.dist < c.reach + 0.45) damage = e._rollDamage();
          e._setState('recover', d.recover);
        } else {
          e._setState('action', R.time); e.hitDone = false;
          e.events.push({ type: 'frostCry', kind: 'roll', at: e.position.clone() });
        }
        break;
      case 'action':
        e.position.addScaledVector(e.lockDir, R.speed * dt);
        if (!e.hitDone && flatDist(c.player.position, e.position) < e.radius + 0.5) { e.hitDone = true; damage = Math.round(e._rollDamage() * R.damage); }
        e.dustAcc = (e.dustAcc || 0) + dt;
        if (e.dustAcc > 0.07) { e.dustAcc = 0; e.events.push({ type: 'snowBurst', at: e.position.clone(), n: 1, low: true, ice: true }); }
        if (e.stateTimer <= 0) { e.rollCd = rnd(R.cooldown); e._setState('recover', d.recover + 0.4); e.dizzy = true; }
        break;
      case 'recover':
        if (e.stateTimer <= 0) { e.dizzy = false; e._setState(lost(e, c) ? 'idle' : 'chase', 0.3 + Math.random() * 0.4); }
        break;
    }
    return { moveDir, moveSpeed, damage };
  },
  animate(e, dt, k) {
    const want = (e.state === 'windup' && e.mode === 'roll') ? k : e.state === 'action' ? 1 : 0;
    e.curl += (want - e.curl) * Math.min(1, dt * 10);
    if (e.strip) {
      e.strip.material.opacity = e.state === 'windup' && e.mode === 'roll' ? 0.2 + k * 0.4 : Math.max(0, e.strip.material.opacity - dt * 4);
    }
    frontWarn(e, dt, e.state === 'windup' && e.mode === 'punch' ? k : 0, e.def.attackRange);
    if (e.state === 'windup' && e.mode === 'punch') return 1 - k * 0.15;
    return 1;
  },
};

export const FROST_AI = { yeti, wraith, bear, shard };
