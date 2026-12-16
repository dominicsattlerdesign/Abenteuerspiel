import * as THREE from 'three';

/**
 * Prozedurale Beine für Königin Kribbelbein (Modell aus blender/build_boss.py).
 *
 * 8 Beine (L1–L4, R1–R4), je 4 Knochen: coxa → femur → tibia → tarsus.
 * Jeder Fuß steht fest auf dem Boden (Welt-Koordinaten) und macht einen Schritt, sobald er zu weit
 * von seinem Ruheplatz unter dem Körper weg ist. Laufmuster: zwei Vierergruppen im Wechsel
 * (L1 R2 L3 R4 / R1 L2 R3 L4) – wie bei echten Spinnen.
 * Femur + Tibia werden per 2-Knochen-IK zum Fußgelenk gebogen (Knie nach oben-außen), der Tarsus
 * zeigt zum Fuß. Die Knochen werden nur „gezielt“ (kürzeste Drehung) – unabhängig von ihren Achsen.
 *
 * Außerdem: Kopf/Kieferklauen/Hinterleib als Knochen zum Bewegen (Zischen, Pulsieren, Aufbäumen).
 */
const UP = new THREE.Vector3(0, 1, 0);
const SEGS = ['coxa', 'femur', 'tibia', 'tarsus'];
const TARSUS = 1.0;          // Länge des letzten Glieds (Blender: LEN['tarsus'])
const GROUP_A = new Set(['L1', 'R2', 'L3', 'R4']);

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

/** Knochen in Weltrichtung so drehen, dass seine Achse (+Y) von `from` nach `dir` zeigt */
function rotateWorld(bone, q) {
  bone.getWorldQuaternion(_q2);
  bone.parent.getWorldQuaternion(_q3);
  bone.quaternion.copy(_q3.invert().multiply(q.multiply(_q2)));
  bone.updateMatrixWorld(true);
}
function aim(bone, target) {
  bone.getWorldPosition(_v1);
  bone.getWorldQuaternion(_q2);
  _v2.set(0, 1, 0).applyQuaternion(_q2);            // aktuelle Richtung
  _v3.copy(target).sub(_v1);
  if (_v3.lengthSq() < 1e-6) return;
  _q1.setFromUnitVectors(_v2, _v3.normalize());
  rotateWorld(bone, _q1);
}
function rotateAround(bone, axisWorld, angle) {
  _q1.setFromAxisAngle(axisWorld, angle);
  rotateWorld(bone, _q1);
}

export class BossRig {
  /**
   * @param {THREE.Object3D} model  das geladene Modell (enthält die Knochen)
   * @param {THREE.Object3D} space  Gruppe, in der die Ruheplätze der Füße gelten (Boss-mesh: Position + Blickrichtung)
   */
  constructor(model, space) {
    this.model = model;
    this.space = space;
    const bones = {};
    model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    this.bones = bones;
    this.ok = !!(bones.body && bones.leg_L1_coxa);
    if (!this.ok) return;
    this.rest = new Map();
    for (const b of Object.values(bones)) this.rest.set(b, b.quaternion.clone());
    this.bodyRestY = bones.body.position.y;
    this.abdRestScale = bones.abdomen?.scale.clone();
    space.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(space.matrixWorld).invert();
    this.legs = [];
    for (const side of ['L', 'R']) {
      for (let k = 1; k <= 4; k++) {
        const id = `${side}${k}`;
        const chain = SEGS.map((s) => bones[`leg_${id}_${s}`]);
        if (chain.some((b) => !b)) continue;
        const p = chain.map((b) => b.getWorldPosition(new THREE.Vector3()));
        const tip = new THREE.Vector3(0, TARSUS, 0).applyMatrix4(chain[3].matrixWorld);
        const home = tip.clone().applyMatrix4(inv); home.y = 0;
        this.legs.push({
          id, side: side === 'L' ? -1 : 1, k, chain, home, groupA: GROUP_A.has(id),
          l1: p[1].distanceTo(p[2]), l2: p[2].distanceTo(p[3]),
          foot: tip.clone().setY(0), from: new THREE.Vector3(), to: new THREE.Vector3(),
          stepT: -1, stepDur: 0.25, lift: 0.5, override: null,
        });
      }
    }
    this.legCount = this.legs.length;
    this.vel = new THREE.Vector3();
    this._last = null;
    this.tuck = 0;
  }

  /** Füße sofort unter den Körper setzen (nach Teleport, Landung …) */
  plantAll() {
    this.space.updateMatrixWorld(true);
    for (const L of this.legs) { L.foot.copy(L.home).applyMatrix4(this.space.matrixWorld).setY(0); L.stepT = -1; }
  }

  /**
   * @param {number} dt
   * @param {object} o  speed (m/s, fürs Schrittmaß), ground (Bodenhöhe), airborne (0..1 Beine anziehen),
   *                     overrides { L1: Vector3 | null } – Fuß gezielt irgendwohin (Beinhieb)
   */
  update(dt, o = {}) {
    if (!this.ok) return;
    const sp = this.space;
    sp.updateMatrixWorld(true);
    // Geschwindigkeit des Körpers (für Vorausschritte)
    const pos = _v4.setFromMatrixPosition(sp.matrixWorld);
    this.steps = 0;
    if (this._last && Math.hypot(pos.x - this._last.x, pos.z - this._last.z) > 3) { this._last.copy(pos); this.plantAll(); }  // Sprung/Teleport
    if (this._last && dt > 0) this.vel.copy(pos).sub(this._last).divideScalar(dt).setY(0);
    this._last = (this._last || new THREE.Vector3()).copy(pos);
    const speed = this.vel.length();
    const tuckTarget = o.airborne || 0;
    this.tuck += (tuckTarget - this.tuck) * Math.min(1, dt * 10);

    const stepping = { A: false, B: false };
    for (const L of this.legs) if (L.stepT >= 0) stepping[L.groupA ? 'A' : 'B'] = true;
    const reach = speed > 3 ? 1.3 : speed > 0.3 ? 0.9 : 0.45;

    for (const L of this.legs) {
      const want = _v1.copy(L.home).applyMatrix4(sp.matrixWorld).setY(o.ground || 0);
      const ov = o.overrides?.[L.id];
      if (ov) { L.override = (L.override || new THREE.Vector3()).copy(ov); L.stepT = -1; continue; }
      if (L.override) {   // nach dem Beinhieb zurück auf den Boden
        L.from.copy(L.override); L.to.copy(want); L.stepT = 0; L.stepDur = 0.22; L.override = null; L.lift = 0.3;
        continue;
      }
      if (L.stepT >= 0) {
        L.stepT += dt / L.stepDur;
        if (L.stepT >= 1) { L.stepT = -1; L.foot.copy(L.to); }
        else L.to.lerp(want.addScaledVector(this.vel, L.stepDur * 0.5), 0.15);   // Ziel mitführen
        continue;
      }
      const other = L.groupA ? stepping.B : stepping.A;
      const d = Math.hypot(L.foot.x - want.x, L.foot.z - want.z);
      if (d > reach && !other) {
        L.from.copy(L.foot);
        L.stepDur = THREE.MathUtils.clamp(0.3 - speed * 0.018, 0.11, 0.3);
        L.to.copy(want).addScaledVector(this.vel, L.stepDur * 0.9);
        L.lift = 0.35 + Math.min(0.4, speed * 0.05);
        L.stepT = 0;
        this.steps++;
        stepping[L.groupA ? 'A' : 'B'] = true;
      }
    }

    // --- Pose: zuerst Ruhestellung, dann IK je Bein ---
    for (const L of this.legs) for (const b of L.chain) b.quaternion.copy(this.rest.get(b));
    this.model.updateMatrixWorld(true);
    const target = new THREE.Vector3();
    for (const L of this.legs) {
      if (L.override) target.copy(L.override);
      else if (L.stepT >= 0) {
        const t = L.stepT, e = t * t * (3 - 2 * t);
        target.lerpVectors(L.from, L.to, e);
        target.y += Math.sin(Math.PI * t) * L.lift;
      } else target.copy(L.foot);
      if (this.tuck > 0.01) {   // in der Luft: Beine unter den Körper ziehen
        const tuck = _v1.copy(L.home).multiplyScalar(0.55).setY(-0.2).applyMatrix4(sp.matrixWorld);
        target.lerp(tuck, this.tuck);
        if (this.tuck > 0.5) L.foot.copy(target).setY(0);
      }
      this._solve(L, target);
    }
  }

  _solve(L, T) {
    const [coxa, femur, tibia, tarsus] = L.chain;
    // 1) Hüfte (coxa) um die Hochachse zum Ziel drehen
    const hip = coxa.getWorldPosition(new THREE.Vector3());
    const j1 = femur.getWorldPosition(_v3);
    const a0 = Math.atan2(j1.x - hip.x, j1.z - hip.z), a1 = Math.atan2(T.x - hip.x, T.z - hip.z);
    let da = a1 - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    rotateAround(coxa, UP, THREE.MathUtils.clamp(da, -1.0, 1.0));
    // 2) Fußgelenk etwas über und innerhalb vom Fuß
    const J1 = femur.getWorldPosition(new THREE.Vector3());
    const u = new THREE.Vector3(T.x - hip.x, 0, T.z - hip.z);
    if (u.lengthSq() < 1e-4) u.set(L.side, 0, 0);
    u.normalize();
    const ank = T.clone().addScaledVector(UP, TARSUS * 0.93).addScaledVector(u, -TARSUS * 0.37);
    // 3) Knie (2-Knochen-IK), nach oben-außen geknickt
    const d = ank.clone().sub(J1);
    const dist = Math.min(d.length(), L.l1 + L.l2 - 1e-3), dn = d.normalize();
    const x = (L.l1 * L.l1 - L.l2 * L.l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
    const bend = _v2.copy(UP).addScaledVector(u, 0.15);
    bend.addScaledVector(dn, -bend.dot(dn)).normalize();
    const knee = J1.clone().addScaledVector(dn, x).addScaledVector(bend, h);
    const ankle = J1.clone().addScaledVector(dn, dist);
    aim(femur, knee);
    aim(tibia, ankle);
    aim(tarsus, T);
  }

  // --- Körperteile ---
  /** Kieferklauen öffnen (0 = zu, 1 = weit auf) */
  setJaw(open) {
    const B = this.bones;
    for (const [n, s] of [['chel_L', -1], ['chel_R', 1]]) {
      const b = B[n]; if (!b) continue;
      b.quaternion.copy(this.rest.get(b));
      b.updateMatrixWorld(true);
      const fwd = _v1.set(0, 0, 1).transformDirection(this.space.matrixWorld);
      rotateAround(b, fwd, -s * open * 0.45);
    }
  }

  /** Hinterleib: pulsieren (scale) und leicht wippen */
  setAbdomen(pulse, sway = 0) {
    const b = this.bones.abdomen; if (!b) return;
    b.scale.copy(this.abdRestScale).multiplyScalar(1 + pulse);
    b.quaternion.copy(this.rest.get(b));
    b.updateMatrixWorld(true);
    const side = _v1.set(1, 0, 0).transformDirection(this.space.matrixWorld);
    rotateAround(b, side, sway);
  }

  /** Kopf heben/senken (Zischen, Aufbäumen) */
  setHead(pitch) {
    const b = this.bones.head; if (!b) return;
    b.quaternion.copy(this.rest.get(b));
    b.updateMatrixWorld(true);
    const side = _v1.set(1, 0, 0).transformDirection(this.space.matrixWorld);
    rotateAround(b, side, -pitch);
  }
}
