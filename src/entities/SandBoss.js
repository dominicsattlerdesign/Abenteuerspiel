import * as THREE from 'three';
import { Boss, pick } from './Boss.js';
import { SANDBOSS } from '../data/sandboss.js';
import { lerpAngle } from './Player.js';
import { ToonMaterial } from '../systems/Materials.js';

const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const tele = (color = 0xff4a3a) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
/** Farben im Spiel (Material-Namen aus build_scorpion_boss.py) */
const COLORS = { sandShell: 0x7a4524, sandDark: 0x3a2312, sandPlate: 0x9a6232, sandRim: 0xc8904a, sandGold: 0xd6a840,
  sandClaw: 0x5a3018, sandTip: 0x2a180c };
/** Augen (Mesh-lokal, vorne = +z): 0/1 Mittelaugen, 2–7 Seitenaugen */
const EYE_POS = [[-0.16, 2.12, 1.74], [0.16, 2.12, 1.74], [-0.62, 1.74, 2.42], [-0.72, 1.66, 2.3], [-0.52, 1.66, 2.5],
  [0.62, 1.74, 2.42], [0.72, 1.66, 2.3], [0.52, 1.66, 2.5]];
const TAIL_BONES = ['tail_1', 'tail_2', 'tail_3', 'tail_4', 'tail_5', 'sting'];
const STING_TIP = [0, 4.03, -2.12];   // Blender (0, 2.12, 4.03) → glTF/Mesh-lokal
const SIDES = [['L', 1], ['R', -1]];

const _v1 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
/** Knochen um eine Welt-Achse drehen (Kinder drehen mit) */
function turn(bone, axis, angle) {
  if (!bone || !angle) return;
  _q1.setFromAxisAngle(axis, angle);
  bone.getWorldQuaternion(_q2);
  bone.parent.getWorldQuaternion(_q3);
  bone.quaternion.copy(_q3.invert().multiply(_q1.multiply(_q2)));
  bone.updateMatrixWorld(true);
}

/** Sandwand-Textur (Phase 3 / Arena-Rand): wirbelnde, nach oben auslaufende Sandschlieren */
function sandWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 128);   // dichter Sand unten, oben luftig
  base.addColorStop(0, 'rgba(226,186,120,0.05)'); base.addColorStop(0.5, 'rgba(222,180,112,0.45)'); base.addColorStop(1, 'rgba(206,160,96,0.85)');
  g.fillStyle = base; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 140; i++) {
    const y = Math.pow(Math.random(), 0.6) * 128, x = Math.random() * 256, w = 30 + Math.random() * 90;
    const a = (y / 128) * 0.7 + 0.2;
    g.strokeStyle = `rgba(${220 + Math.random() * 30 | 0},${180 + Math.random() * 40 | 0},${110 + Math.random() * 40 | 0},${a})`;
    g.lineWidth = 2 + Math.random() * 6;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y - 6, x + w * 0.7, y + 6, x + w, y); g.stroke();
    g.beginPath(); g.moveTo(x - 256, y); g.bezierCurveTo(x - 256 + w * 0.3, y - 6, x - 256 + w * 0.7, y + 6, x - 256 + w, y); g.stroke();
  }
  const fade = g.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.3, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade; g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Sandtyrann Glutstachel – Boss der Glutsand-Weiten. Nutzt den Kampf-Rahmen von Königin Kribbelbein (Boss.js:
 * Phasen, Ankündigungen, Giftpfützen, Helfer, Sterben) mit eigenen Angriffen, eigenem Intro und Sandsturm-Arena.
 *
 * Modell: assets/models/sandtyrann.glb (blender/build_scorpion_boss.py): 8 Beine per IK (BossRig.js),
 * Scheren (palp_*, claw_*, pincer_*) und Schwanz (tail_1…5, sting) werden hier bewegt.
 * Schwanz-Stoß: kleine 2D-Vorwärtsrechnung (Grundwinkel + gleichmäßige Krümmung), damit der Stachel das Ziel trifft.
 *
 * Zustände wie Boss.js; zusätzlich beim Abtauchen: unter der Erde unangreifbar (untargetable), ein Sandhügel jagt die Figur.
 */
export class SandBoss extends Boss {
  constructor(scene, center, level, opts = {}) {
    super(scene, center, level, { ...opts, cfg: SANDBOSS });
    this.def.puff = [0xd8b27a, 0xc8904a, 0x7a4524, 0xf0dcb0];
    this.position.set(center.x, 0, center.z - 3);
    this.jumpY = -4.5;
    this.mesh.position.y = this.jumpY;
    this.mesh.visible = false;
    this.untargetable = true;
    // Haltung von Scheren und Schwanz (weich nachgeführt)
    this.cp = { raise: 0, open: 0, swingL: 0, swingR: 0, tailA: 0, tailB: 0, rattle: 0 };
    this.cw = { ...this.cp };
  }

  // =====================================================================
  //  Modell, Ankündigungen, Sand-Optik
  // =====================================================================
  _build() {
    super._build();
    this.thread.visible = false;
    // Augen bernstein-gelb, Stachel glüht
    for (const m of this.eyeMats) { if (!m) continue; m.color.setHex(0xffc04a); m.emissive?.setHex(0xff9a10); }
    this.eyeBase = this.eyeMats.map((m) => m.color.clone());
    this.stingMat = this.bodyMats.find((m) => m.name === 'bossSting') || null;
    if (this.stingMat) { this.bodyMats.splice(this.bodyMats.indexOf(this.stingMat), 1); this.stingMat.emissive?.setHex(0xff7a1a); }
    for (const m of this.bodyMats) if (COLORS[m.name] !== undefined) m.color.setHex(COLORS[m.name]);
    // Knochen und Ruhestellung des Schwanzes (für den Stich)
    const B = this.rig?.ok ? this.rig.bones : null;
    this.B = B;
    if (B) {
      this.mesh.updateMatrixWorld(true);
      const loc = (b) => this.mesh.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
      const pts = TAIL_BONES.map((n) => loc(B[n]));
      const tipW = this.model.localToWorld(new THREE.Vector3(...STING_TIP));
      pts.push(this.mesh.worldToLocal(tipW.clone()));
      this.tailRest = pts.map((p) => [p.z, p.y]);
      this.tipLocal = B.sting.worldToLocal(tipW.clone());
    }
    // Giftfarbe: orange statt grün
    this.globPool[0].material.color.setHex(0xffa040);
    for (const p of this.puddlePool) { p.children[0].material.color.setHex(0xd0601c); p.children[1].material.color.setHex(0xffb050); }
    for (const t of this.spitTele) { t.r.material.color.setHex(0xffb050); t.f.material.color.setHex(0xffb050); }
    // Stachelstoß-Zielkreis
    const r = this.C.sting.radius;
    this.stingRing = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 36), tele());
    this.stingFill = new THREE.Mesh(new THREE.CircleGeometry(r, 36), tele());
    for (const m of [this.stingRing, this.stingFill]) { m.rotation.x = -Math.PI / 2; this.scene.add(m); }
    this.stingAt = new THREE.Vector3();
    // Sandhügel (Abtauchen + Intro)
    this.mound = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      new ToonMaterial({ color: 0xb98550, flatShading: true }));
    this.mound.visible = false;
    this.mound.castShadow = true;
    this.scene.add(this.mound);
    // Sandhaufen, der beim Zerfallen übrig bleibt
    this.pile = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.6, 18, 1), new ToonMaterial({ color: 0xc9955a, flatShading: true }));
    this.pile.visible = false;
    this.scene.add(this.pile);
    // Arena-Rand: Sandsturm statt Netz
    this.wallMat.map = sandWallTexture();
    this.wallMat.color.setHex(0xffe2b0);
    this.wallMat.needsUpdate = true;
    for (const w of this.wall) w.scale.set(1.05, 1.5, 1);
    this.dustPoints.material.uniforms.color.value.setHex(0xc89a5a);
  }

  /** Stachelspitze in Weltkoordinaten */
  _tip(out = new THREE.Vector3()) {
    if (!this.B) return this._local(0, 3.2, 1.5, out);
    this.B.sting.updateMatrixWorld(true);
    return out.copy(this.tipLocal).applyMatrix4(this.B.sting.matrixWorld);
  }

  _eyePos(i) { const e = EYE_POS[i] || EYE_POS[0]; return this._local(e[0], e[1] + this.model.position.y, e[2]); }

  // =====================================================================
  //  Schwanz: 2D-Vorwärtsrechnung (Seitenansicht: z = vorne, y = oben)
  // =====================================================================
  _tailFK(a, b) {
    const P = this.tailRest.map((p) => [p[0], p[1]]);
    for (let i = 0; i < P.length - 1; i++) {
      const th = i === 0 ? a : b, c = Math.cos(th), s = Math.sin(th), [pz, py] = P[i];
      for (let j = i + 1; j < P.length; j++) {
        const dz = P[j][0] - pz, dy = P[j][1] - py;
        P[j][0] = pz + dy * s + dz * c;
        P[j][1] = py + dy * c - dz * s;
      }
    }
    return P[P.length - 1];
  }

  /** Winkel (Grund, Krümmung), damit die Spitze bei (z, y) im Mesh-Raum landet */
  _solveTail(z, y) {
    let best = [0, 0], bd = Infinity;
    for (let a = -0.4; a <= 1.9; a += 0.05) {
      for (let b = -0.3; b <= 0.7; b += 0.05) {
        const t = this._tailFK(a, b), d = Math.hypot(t[0] - z, t[1] - y) + Math.abs(b) * 0.15;
        if (d < bd) { bd = d; best = [a, b]; }
      }
    }
    return best;
  }

  // =====================================================================
  //  Verhalten
  // =====================================================================
  update(dt, player, world, camera) {
    const W = this.cw;
    W.raise = 0; W.open = 0.15; W.swingL = 0; W.swingR = 0; W.tailA = 0; W.tailB = 0; W.rattle = 0;
    if (this.state === 'move') { W.open = 0.25 + 0.15 * Math.sin(this.time * 2.3); W.raise = 0.1; }
    if (this.state === 'roar') { W.raise = 1; W.open = 0.6 + 0.4 * Math.sin(this.time * 22); W.rattle = 1; W.tailA = -0.25; }
    if (this.state === 'broken') { W.open = 0.05; W.tailA = 0.35; W.tailB = 0.12; W.swingL = 0.25; W.swingR = -0.25; }   // betäubt: Schwanz und Scheren sinken
    const dmg = super.update(dt, player, world, camera);
    this.thread.visible = false;
    this.untargetable = this.state === 'intro' || (this.state === 'action' && this.attack === 'burrow' && this.burrowPh !== 'rise')
      || (this.state === 'windup' && this.attack === 'burrow' && this.stateTimer < this.windupTime * 0.35);
    if (this.untargetable) this.invulnerable = Math.max(this.invulnerable, 0.1);
    this.mesh.visible = this.jumpY > -3.6 && !this.dead;
    return dmg;
  }

  // ---------------------------------------------------------------------
  //  Intro: der Tempelhof bebt, ein Sandhügel wölbt sich, er bricht hervor und reckt Scheren und Stachel
  // ---------------------------------------------------------------------
  _updateIntro(dt, to) {
    const F = this.introFlags, W = this.want, C = this.cw;
    this.introT += dt;
    const t = this.introT;
    const T = this.introShort ? { rise: 0.5, land: 0.95, hiss: 1.15, name: 1.25 } : { rise: 2.6, land: 3.15, hiss: 3.6, name: 4.3 };
    this.facing = Math.atan2(to.x, to.z);
    if (t < T.rise) {
      // bebender Sandhügel, Staub
      this.jumpY = -4.5;
      this.airborne = 1;
      const k = clamp01(t / T.rise);
      this._showMound(this.position, 0.55 + k * 0.6, t);
      if (Math.random() < dt * 10) this.events.push({ type: 'dust', at: this._ringPos(2.2), n: 3 });
      if ((F.q || 0) <= t * 2.5) { F.q = Math.floor(t * 2.5) + 1; this.events.push({ type: 'quake', k }); }
    } else if (t < T.land) {
      // hervorbrechen
      const k = ease(clamp01((t - T.rise) / (T.land - T.rise)));
      this.jumpY = -4.5 * (1 - k) + Math.sin(k * Math.PI) * 1.2;
      this.airborne = 1 - k;
      if (!F.burst) {
        F.burst = true;
        this.mound.visible = false;
        this.events.push({ type: 'land', at: this.position.clone(), radius: 4, sand: true, big: true }, { type: 'burrow', out: true });
      }
      C.raise = 1; C.open = 1; C.tailA = -0.3;
    } else {
      if (!F.landed) {
        F.landed = true;
        this.jumpY = 0;
        this.rig?.plantAll();
        this.events.push({ type: 'bossLand', at: this.position.clone(), radius: 4.5, big: true });
      }
      const r = clamp01((t - T.land) / (this.introShort ? 1.0 : 1.9));
      const up = Math.sin(r * Math.PI);
      W.rear = up * 0.6; W.jaw = up; W.eye = up; W.head = up * 0.2;
      C.raise = up; C.open = up * (0.6 + 0.4 * Math.sin(t * 18)); C.tailA = -0.25 * up; C.rattle = up;
      if (t >= T.hiss && !F.hiss) { F.hiss = true; this.events.push({ type: 'hiss', big: true }); }
      if (t >= T.name && !F.name) { F.name = true; this.events.push({ type: 'introName' }); }
    }
    if (t >= this.introDur) this._endIntro();
  }

  skipIntro() {
    if (this.state !== 'intro') return;
    this.mound.visible = false;
    this.mesh.visible = true;
    super.skipIntro();
  }

  _ringPos(r) {
    const a = Math.random() * Math.PI * 2, d = r * (0.4 + Math.random() * 0.6);
    return new THREE.Vector3(this.position.x + Math.cos(a) * d, 0, this.position.z + Math.sin(a) * d);
  }

  _showMound(at, size, t) {
    const m = this.mound;
    m.visible = true;
    m.position.set(at.x, this.floorY - 0.15, at.z);
    const wob = 1 + Math.sin(t * 23) * 0.06;
    m.scale.set(size * wob, size * 0.5 * (2 - wob), size * wob);
  }

  // ---------------------------------------------------------------------
  //  Angriffe
  // ---------------------------------------------------------------------
  _chooseAttack(player, dist) {
    const P = this.P, C = this.C;
    const w = { ...P.attacks };
    if (dist > C.sweep.range + 0.8) w.sweep = 0;
    if (dist < 3.5 || dist > C.lunge.dist + 2.5) w.lunge = 0;
    if (dist > 11) w.sting *= 0.4;
    if (dist < 4) w.burrow *= 0.3;
    if (this.minions.alive.length >= P.maxMinions || !P.summon) w.summon = 0;
    if (!P.rain) w.rain = 0;
    if (this.attack && w[this.attack]) w[this.attack] *= this.attack === 'summon' || this.attack === 'burrow' ? 0 : 0.4;
    const a = pick(w) || 'spines';
    this.attack = a;
    this.state = 'windup';
    this.stateTimer = this.windupTime = C.windup[a] * P.windup;
    if (a === 'sting') {
      this.stingAt.set(player.position.x, 0, player.position.z);
      this.stingRing.position.set(this.stingAt.x, 0.08 + this.floorY, this.stingAt.z);
      this.stingFill.position.set(this.stingAt.x, 0.075 + this.floorY, this.stingAt.z);
    } else if (a === 'spines') {
      const n = P.shots, base = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
      this.shotAngles = Array.from({ length: n }, (_, i) => base + (i - (n - 1) / 2) * 0.28);
      this.shotAngles.forEach((ang, i) => { const s = this.strips[i]; s.position.set(this.position.x, 0.07 + this.floorY, this.position.z); s.rotation.y = ang; });
    } else if (a === 'rain') {
      this._pickSpots(this.rainTele, P.rain, player, 2, 9, true);
      this.rainCount = P.rain;
    } else if (a === 'spit') {
      this._pickSpots(this.spitTele, P.spit, player, 1.8, 4.5, false);
      this.spitCount = P.spit;
    } else if (a === 'sweep') {
      const d = player.position.clone().sub(this.position);
      this.sweepSide = d.x * Math.cos(this.facing) - d.z * Math.sin(this.facing) >= 0 ? 1 : -1;
    }
    this.events.push({ type: 'telegraph', attack: a });
  }

  _windupPose() {
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime, W = this.want, C = this.cw, a = this.attack;
    W.eye = k;
    W.jaw = 0.2 + k * 0.3;
    const dt = this._dt || 0.016;
    if (a === 'sweep') {
      // Schere hoch und nach außen ziehen
      W.lean = -this.sweepSide * 0.08 * k; W.crouch = 0.2;
      C[this.sweepSide > 0 ? 'swingL' : 'swingR'] = this.sweepSide * 0.55 * ease(k);
      C.raise = 0.6 * k; C.open = k;
    } else if (a === 'lunge') { W.crouch = 0.3 + k * 0.5; C.open = 1; C.swingL = 0.35 * k; C.swingR = -0.35 * k; C.raise = 0.25 * k; }
    else if (a === 'sting') {
      // ranpirschen, bis das Ziel zwischen den Scheren liegt; Schwanz holt aus und zittert
      const to = this.stingAt.clone().sub(this.position).setY(0);
      this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * 5));
      const want = 2.8, len = to.length();
      if (len > want) this.position.addScaledVector(to.normalize(), Math.min(len - want, 7 * dt));
      W.crouch = 0.15; C.tailA = -0.35 * ease(k); C.tailB = 0.08 * k; C.rattle = k; C.open = 0.7; C.swingL = 0.3; C.swingR = -0.3;
    } else if (a === 'spit') { W.head = 0.2 * k; C.tailA = -0.15 * k; C.tailB = -0.1 * k; C.rattle = 0.5 * k; }
    else if (a === 'spines') { W.crouch = 0.2; C.tailA = -0.2 * k; C.tailB = -0.15 * k; C.rattle = k; }
    else if (a === 'burrow') {
      // gräbt sich mit den Scheren ein und sinkt in den Sand
      W.crouch = 0.4; C.raise = Math.abs(Math.sin(this.time * 14)) * 0.5; C.open = 0.5;
      this.jumpY = -ease(k) * 1.6;
      this.airborne = k * 0.5;
      if (Math.random() < dt * 14) this.events.push({ type: 'dust', at: this._ringPos(3), n: 4 });
    } else if (a === 'summon') {
      C.raise = Math.abs(Math.sin(this.time * 12)); C.open = 1; W.jaw = 0.5 + Math.sin(this.time * 28) * 0.5;
      if (Math.random() < dt * 8) this.events.push({ type: 'dust', at: this._ringPos(3.5), n: 3 });
    } else if (a === 'rain') { W.rear = k * 0.4; C.tailA = -0.3 * k; C.tailB = -0.2 * k; C.rattle = 1; C.raise = 0.5 * k; }
  }

  _animateTele() {
    super._animateTele();
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime, a = this.attack;
    if (a === 'sting') {
      this.stingRing.material.opacity = 0.5 + k * 0.4;
      this.stingFill.material.opacity = 0.12 + k * 0.28; this.stingFill.scale.setScalar(0.15 + k * 0.85);
    }
    if (a === 'spines') this.shotAngles.forEach((_, i) => { this.strips[i].material.opacity = 0.1 + k * 0.35; });
  }

  _clearTele() {
    super._clearTele();
    if (this.stingRing) this.stingRing.material.opacity = this.stingFill.material.opacity = 0;
  }

  _release(player) {
    const a = this.attack, P = this.P, C = this.C;
    if (a === 'sweep' || a === 'lunge') return super._release(player);
    this._clearTele();
    if (a === 'sting') {
      this.state = 'action'; this.actT = 0; this.hitDone = false;
      this.start.copy(this.position);
      this.lockDir.set(Math.sin(this.facing), 0, Math.cos(this.facing));
      const L = this.mesh.worldToLocal(this.stingAt.clone().setY(0.25));
      this.strikeAng = this._solveTail(L.z - 0.7, -0.5 + this.pose.crouch * 0.55);   // etwas in den Boden zielen: sticht sichtbar ein
      this.stingRing.material.opacity = 0.85; this.stingFill.material.opacity = 0.35;
      this.events.push({ type: 'lunge' });
      return 0;
    }
    if (a === 'burrow') {
      this.state = 'action'; this.actT = 0; this.burrowPh = 'under'; this.hitDone = false;
      this.events.push({ type: 'burrow' });
      return 0;
    }
    if (a === 'spines') {
      const from = this._tip();
      for (const ang of this.shotAngles) {
        this.events.push({ type: 'shot', kind: 'spine', from: from.clone().setY(Math.min(from.y, 2.2)),
          dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), damage: this._dmg('spines'),
          speed: C.spines.speed, range: C.spines.range, radius: C.spines.radius });
      }
      this.events.push({ type: 'spines' });
      this._recover(0.4, 0.4);
      return 0;
    }
    if (a === 'spit') {
      const from = this._tip();
      for (let i = 0; i < this.spitCount; i++) {
        const m = this.globPool[i];
        m.visible = true; m.position.copy(from);
        this.globs.push({ m, from: from.clone(), to: this.spitTele[i].pos.clone(), t: -i * 0.06 });
      }
      this.events.push({ type: 'spit' });
      this._recover(0.45, 0.4);
      return 0;
    }
    if (a === 'rain') {
      const at = [];
      let dmg = 0;
      for (let i = 0; i < this.rainCount; i++) {
        const p = this.rainTele[i].pos;
        at.push(p.clone());
        if (Math.hypot(player.position.x - p.x, player.position.z - p.z) < C.rain.radius + 0.3) dmg = this._dmg('rain');
      }
      this.events.push({ type: 'rain', at, radius: C.rain.radius, color: 0xffd08a, spines: true });
      this.hitUnblockable = true;
      this._recover(0.5, 0.5);
      return dmg;
    }
    if (a === 'summon') {
      this._summon(P.summon);
      this.events.push({ type: 'hiss' });
      this._recover(0.5, 0.5);
    }
    return 0;
  }

  _updateAction(dt, player) {
    const a = this.attack, W = this.want, C = this.cw;
    if (a === 'sweep') {
      this.actT += dt;
      const T = this.C.sweep.strike, k = clamp01(this.actT / T), s = this.sweepSide;
      C[s > 0 ? 'swingL' : 'swingR'] = s * (0.55 - 1.5 * ease(k));
      C.raise = 0.3 * (1 - k); C.open = 1 - k;
      W.lean = s * 0.1; W.crouch = 0.25; W.eye = 1;
      if (k >= 0.45 && !this.hitDone) {
        this.hitDone = true;
        this.events.push({ type: 'sweep', at: this.position.clone(), facing: this.facing });
        const to = player.position.clone().sub(this.position).setY(0);
        const fwd = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
        if (to.length() < this.C.sweep.range + 0.4 && fwd.angleTo(to) < this.C.sweep.arc / 2 + 0.1) return this._dmg('sweep');
      }
      if (k >= 1) this._recover(0.45, 0.3);
      return 0;
    }
    if (a === 'lunge') {
      const k = clamp01((this.actT + dt) / this.C.lunge.time);
      C.open = k < 0.8 ? 1 : 0; C.swingL = k < 0.8 ? 0.35 : -0.1; C.swingR = -C.swingL;
      return super._updateAction(dt, player);
    }
    this.actT += dt;
    if (a === 'sting') {
      const S = this.C.sting, k = clamp01(this.actT / S.strike);
      // Körper ruckt ein Stück nach vorn, Schwanz schnellt über den Rücken
      if (!this.hitDone) this.position.copy(this.start).addScaledVector(this.lockDir, 0.7 * ease(k));
      C.tailA = -0.35 + (this.strikeAng[0] + 0.35) * ease(k);
      C.tailB = 0.08 + (this.strikeAng[1] - 0.08) * ease(k);
      W.crouch = 0.25; W.eye = 1; C.open = 0.7;
      this._snapTail = true;   // Stoß: Schwanz folgt sofort
      if (k >= 1 && !this.hitDone) {
        this.hitDone = true;
        const at = this.stingAt;
        this.events.push({ type: 'sting', at: at.clone() });
        // Giftpfütze an der Einstichstelle
        const pm = this.puddlePool.find((p) => !p.visible);
        if (pm) {
          pm.visible = true; pm.position.set(at.x, 0.06 + this.floorY, at.z); pm.scale.setScalar(0.2);
          this.puddles.push({ m: pm, at: at.clone(), life: this.C.spit.puddleTime, tick: this.C.spit.tick });
        }
        // Phase 3: Stachelkranz aus dem Einstich
        if (this.phase === 3) this._spineRing(at, 6, 9);
        this.hitUnblockable = true;
        const d = Math.hypot(player.position.x - at.x, player.position.z - at.z);
        this._recover(0.9, 0.5);   // Stachel steckt kurz fest: Zeit zum Zurückschlagen
        this.stuckT = 0.7;
        return d < S.radius + 0.3 ? this._dmg('sting') : 0;
      }
      return 0;
    }
    if (a === 'burrow') return this._updateBurrow(dt, player);
    return 0;
  }

  /** Abtauchen → Sandhügel jagt die Figur → Zielkreis → hervorbrechen */
  _updateBurrow(dt, player) {
    const Bw = this.C.burrow, C = this.cw;
    this.airborne = 1;
    if (this.burrowPh === 'under' || this.burrowPh === 'lock') {
      this.jumpY = Math.max(-4.5, this.jumpY - dt * 12);
      const chase = this.burrowPh === 'under';
      if (chase) {
        const to = player.position.clone().sub(this.position).setY(0);
        const d = to.length();
        if (d > 0.3) this.position.addScaledVector(to.normalize(), Math.min(d, Bw.speed * dt));
        this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * 4));
        if (this.actT >= Bw.chase) {
          this.burrowPh = 'lock'; this.actT = 0;
          this.target.set(player.position.x, 0, player.position.z);
          this.leapRing.position.set(this.target.x, 0.08 + this.floorY, this.target.z);
          this.leapFill.position.set(this.target.x, 0.075 + this.floorY, this.target.z);
          this.events.push({ type: 'telegraph', attack: 'burrow' });
        }
      } else {
        this.position.lerp(this.target, Math.min(1, dt * 6));
        const k = clamp01(this.actT / Bw.lock);
        this.leapRing.material.opacity = 0.5 + k * 0.4;
        this.leapFill.material.opacity = 0.12 + k * 0.28; this.leapFill.scale.setScalar(0.15 + k * 0.85);
        if (this.actT >= Bw.lock) {
          this.burrowPh = 'rise'; this.actT = 0;
          this.position.copy(this.target);
          this.mound.visible = false;
          this.events.push({ type: 'land', at: this.target.clone(), radius: Bw.radius, sand: true, big: true }, { type: 'burrow', out: true });
        }
      }
      if (this.burrowPh !== 'rise') {
        this._showMound(this.position, chase ? 1.0 : 1.25, this.time);
        if (Math.random() < dt * 16) this.events.push({ type: 'dust', at: this._ringPos(1.6), n: 2, low: true });
      }
      return 0;
    }
    // hervorbrechen
    const k = clamp01(this.actT / Bw.rise);
    this.jumpY = -4.5 * (1 - ease(k)) + Math.sin(k * Math.PI) * 1.4;
    this.airborne = 1 - k;
    C.raise = 1; C.open = 1;
    this.leapRing.material.opacity = 0.9 * (1 - k); this.leapFill.material.opacity = 0.35 * (1 - k);
    if (k < 1) return 0;
    this.jumpY = 0;
    this.rig?.plantAll();
    this.events.push({ type: 'bossLand', at: this.target.clone(), radius: Bw.radius, big: true });
    if (this.phase === 3) this._spineRing(this.target, 8, 10);
    const d = Math.hypot(player.position.x - this.target.x, player.position.z - this.target.z);
    this._recover(0.7, 0.6);
    this.hitUnblockable = true;
    return d < Bw.radius + 0.3 ? this._dmg('burrow') : 0;
  }

  /** Dornen ringsum (Phase 3) */
  _spineRing(at, n, range) {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      this.events.push({ type: 'shot', kind: 'spine', from: at.clone().setY(1.0),
        dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), damage: this._dmg('shockwave'),
        speed: this.C.spines.speed * 0.75, range, radius: this.C.spines.radius });
    }
  }

  // ---------------------------------------------------------------------
  //  Arena: Sandsturm am Rand hält die Figur drinnen, Phase 3 zieht er sich zusammen
  // ---------------------------------------------------------------------
  _updateArena(dt, player) {
    const A = this.C.arena;
    const fighting = this.state !== 'intro' && this.state !== 'dying' && !this.dead;
    const p3 = this.phase >= 3 && fighting;
    this.gloom += ((p3 ? 0.55 : 0) - this.gloom) * Math.min(1, dt * 0.8);
    if (p3) this.arenaR = Math.max(A.shrinkTo, this.arenaR - ((A.radius - A.shrinkTo) / A.shrinkTime) * dt);
    const show = this.state === 'dying' ? Math.max(0, 1 - this.dyingT / 2.5) : this.state === 'intro' ? 0 : p3 ? 0.95 : 0.6;
    this.wallMat.opacity += (show - this.wallMat.opacity) * Math.min(1, dt * 2);
    this.wallMat.map.offset.x -= dt * (p3 ? 0.5 : 0.25);
    for (const w of this.wall) {
      w.visible = this.wallMat.opacity > 0.01;
      if (!w.visible) continue;
      const a = w.userData.a + this.time * (p3 ? 0.12 : 0.05);
      w.position.set(this.center.x + Math.cos(a) * this.arenaR, 2.6, this.center.z + Math.sin(a) * this.arenaR);
      w.lookAt(this.center.x, 2.6, this.center.z);
    }
    if (p3 && Math.random() < dt * 6) {
      const a = Math.random() * Math.PI * 2;
      this.events.push({ type: 'dust', at: new THREE.Vector3(this.center.x + Math.cos(a) * this.arenaR, 0, this.center.z + Math.sin(a) * this.arenaR), n: 2 });
    }
    if (fighting && !player.fainted) {
      const off = player.position.clone().sub(this.center).setY(0);
      const lim = this.arenaR - 0.7;
      if (off.length() > lim) {
        player.position.x = this.center.x + off.x / off.length() * lim;
        player.position.z = this.center.z + off.z / off.length() * lim;
      }
    }
  }

  // ---------------------------------------------------------------------
  //  Besiegt: bricht zusammen, Schwanz sackt herab, Augen erlöschen, zerfällt zu einem Sandhaufen
  // ---------------------------------------------------------------------
  _startDying() {
    super._startDying();
    this.mound.visible = false;
    this.jumpY = 0;
    this.mesh.visible = true;
  }

  _updateDying(dt) {
    super._updateDying(dt);
    const t = this.dyingT, C = this.cw;
    C.tailA = -0.7 * ease(clamp01(t / 1.2)); C.tailB = -0.12 * clamp01(t / 1.2); C.raise = -0.4 * clamp01(t / 0.9);
    C.open = t < 1.4 ? 0.5 + Math.sin(t * 14) * 0.4 : 0.3;
    if (t > 3.0) {
      const f = clamp01((t - 3.0) / 1.8);
      this.pile.visible = true;
      this.pile.position.set(this.position.x, -0.1 + f * 0.6 - 0.8 * (1 - f), this.position.z);
      this.pile.scale.set(0.4 + f * 0.6, 0.2 + f * 0.8, 0.4 + f * 0.6);
      const n = Math.round(dt * 70 * (1 - f * 0.4));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 4.5;
        this._emitDust(this.position.x + Math.cos(a) * r, 0.3 + Math.random() * 3.5, this.position.z + Math.sin(a) * r);
      }
      if (Math.random() < dt * 10) this.events.push({ type: 'dust', at: this._ringPos(4), n: 4 });
    }
  }

  // =====================================================================
  //  Animation: Scheren und Schwanz
  // =====================================================================
  _animate(dt, moving) {
    this._dt = dt;
    super._animate(dt, moving);
    const p = this.pose;
    this.model.rotation.x = -p.rear * 0.2;       // Skorpione bäumen sich kaum auf
    if (this.stingMat) {
      const g = this.state === 'windup' && ['sting', 'spit', 'spines', 'rain'].includes(this.attack) ? 1 : 0;
      const target = this.state === 'dying' ? 0 : 1.2 + p.eye * 2.5 * g + (this.phase >= 3 ? Math.max(0, Math.sin(this.time * 5)) * 1.2 : 0);
      this.stingMat.emissiveIntensity += (target - this.stingMat.emissiveIntensity) * Math.min(1, dt * 8);
    }
    const B = this.B;
    if (!B) return;
    const c = this.cp, w = this.cw, k = Math.min(1, dt * 10);
    for (const key in c) c[key] += (w[key] - c[key]) * (key === 'open' ? Math.min(1, dt * 18) : k);
    if (this._snapTail) { c.tailA = w.tailA; c.tailB = w.tailB; this._snapTail = false; }
    if (this.stuckT > 0) { this.stuckT -= dt; c.tailA = this.strikeAng[0]; c.tailB = this.strikeAng[1]; }
    // Ruhestellung, dann drehen
    const rest = this.rig.rest;
    for (const n of [...TAIL_BONES, 'palp_L_1', 'palp_R_1', 'claw_L', 'claw_R', 'pincer_L', 'pincer_R']) {
      const b = B[n]; if (b) b.quaternion.copy(rest.get(b));
    }
    if (B.abdomen && this.rig.abdRestScale) B.abdomen.scale.copy(this.rig.abdRestScale);
    this.model.updateMatrixWorld(true);
    const side = _v1.set(1, 0, 0).transformDirection(this.mesh.matrixWorld).clone();
    const up = new THREE.Vector3(0, 1, 0);
    // Schwanz: Grundwinkel + Krümmung, im Leerlauf sanftes Wiegen, „Rasseln“ = schnelles Zittern
    const sway = Math.sin(this.time * 1.1) * 0.12, bob = Math.sin(this.time * 1.7) * 0.05;
    const rat = c.rattle * Math.sin(this.time * 38) * 0.05;
    turn(B.tail_1, up, sway * (this.state === 'action' ? 0.2 : 1));
    turn(B.tail_1, side, c.tailA + bob + rat);
    for (const n of TAIL_BONES.slice(1)) turn(B[n], side, c.tailB + rat * 0.5);
    // Scheren: heben (um die Seitenachse), schwenken (um die Hochachse), Finger öffnen
    const swayC = this.state === 'move' ? Math.sin(this.time * 2.2) * 0.06 : 0;
    for (const [id, s] of SIDES) {
      const swing = id === 'L' ? c.swingL : c.swingR;
      turn(B[`palp_${id}_1`], up, swing + s * swayC);
      turn(B[`palp_${id}_1`], side, -c.raise * 0.55);
      turn(B[`claw_${id}`], side, -c.raise * 0.3);
      turn(B[`pincer_${id}`], up, -s * c.open * 0.55);
    }
  }

  dispose() {
    super.dispose();
    this.scene.remove(this.stingRing, this.stingFill, this.mound, this.pile);
  }
}
