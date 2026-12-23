import * as THREE from 'three';
import { ToonMaterial, addOutline } from './Materials.js';
import { questById } from '../data/quests.js';
import { ICE_GATE } from '../data/frostzinnen.js';

const QID = 'fz_tor';           // Hauptgeschichte „Das Tor im Eis“ (src/data/quests.js)
const _v = new THREE.Vector3();

/**
 * Tor im Eis auf dem Gipfelgrat (Modell fz_tor in frostorte.glb): Eiswand „icewall“ sperrt den Weg zum Tempel.
 * Hat die Figur die drei Runensteine aus den Eishöhlen (Auftrag fz_tor ist „ready“) und kommt ans Tor,
 * fliegen die Steine in die Fassungen fx_socket_1..3, die Eiswand schmilzt, dann gibt es die Belohnung.
 * Offen bleibt es, sobald der Auftrag erledigt oder der Boss schon besiegt ist (ältere Spielstände).
 */
export class IceGate {
  constructor(game, world, place, bossDone) {
    this.game = game;
    this.world = world;
    this.center = new THREE.Vector3(ICE_GATE.x, 0, ICE_GATE.z);
    this.wall = place?.part?.getObjectByName('icewall') || null;
    // Fassungen fx_socket_1..3 (scanMarks fasst sie unter „fx_socket“ zusammen), von links nach rechts
    const marks = (place?.marks?.fx_socket || []).map((n) => n.getWorldPosition(new THREE.Vector3())).sort((a, b) => a.x - b.x);
    this.sockets = marks.length === 3 ? marks
      : [-1, 0, 1].map((k) => new THREE.Vector3(ICE_GATE.x + k * 2.2, (world.heightAt?.(ICE_GATE.x, ICE_GATE.z) || 0) + 0.75, ICE_GATE.z + 2.4));
    // Kollision der Eiswand (col_eis): Kreise mitten im Tor
    this.blockers = world.obstacles.filter((o) => Math.abs(o.x - ICE_GATE.x) < 1.75 && Math.abs(o.z - ICE_GATE.z) < 0.8);
    // col_eis deckt nur die Mitte ab: bis an die Torpfosten (±2,6) zusätzlich sperren, sonst schlüpft man seitlich durch
    if (!bossDone && game.quests.st(QID) !== 'done') {
      for (let dx = -2.1; dx <= 2.11; dx += 0.35) {
        const o = { x: ICE_GATE.x + dx, z: ICE_GATE.z, r: 0.3 };
        world.obstacles.push(o);
        this.blockers.push(o);
      }
    }
    this.stones = this.sockets.map((p) => {
      const s = makeStone();
      s.position.copy(p);
      s.visible = false;
      world.root.add(s);
      return s;
    });
    this.anim = null;
    this.hinted = false;
    this.time = 0;
    this.open = false;
    if (game.quests.st(QID) === 'done' || bossDone) this._setOpen(true);
  }

  _setOpen(instant) {
    this.open = true;
    for (const s of this.stones) { s.visible = true; s.position.y = s.userData.rest ?? s.position.y; }
    if (this.wall) this.wall.visible = false;
    for (const o of this.blockers) { const i = this.world.obstacles.indexOf(o); if (i >= 0) this.world.obstacles.splice(i, 1); }
    if (!instant) this.game._refreshLabels?.();
  }

  update(dt) {
    const g = this.game, p = g.player.position;
    this.time += dt;
    // Runen in den Fassungen glimmen
    for (const s of this.stones) if (s.visible) s.userData.glow.material.emissiveIntensity = 1.2 + Math.sin(this.time * 2.5 + s.position.x) * 0.4;
    if (this.anim) { this._animate(dt); return; }
    if (this.open) return;
    const d = Math.hypot(p.x - this.center.x, p.z - this.center.z);
    const st = g.quests.st(QID);
    if (st === 'ready' && d < 7 && g.state === 'play' && !g.player.fainted) { this._start(); return; }
    if (d < 9 && !this.hinted) {
      this.hinted = true;
      g.hud.toast(st === 'active'
        ? `:el_frost: Das Tor ist zugefroren. Bring die drei Runensteine aus den Eishöhlen her! (${g.quests.n(QID)}/3)`
        : ':ice_block: Dickes Eis versperrt das Tor. Vielleicht weiß man am Bergposten, wie man es öffnet.');
    }
    if (d > 16) this.hinted = false;
  }

  /** Steine fliegen aus der Tasche in die Fassungen, dann schmilzt das Eis */
  _start() {
    const g = this.game;
    this.anim = { t: 0, from: g.player.position.clone().setY(1.2), melted: false };
    for (const s of this.stones) { s.userData.rest = s.position.y; s.visible = true; s.position.copy(this.anim.from); }
    g.audio.play('questReady');
    g.hud.showBanner(':el_frost: Die Runensteine erwachen!', 'Sie fliegen zu ihren Fassungen …', 2.2);
  }

  _animate(dt) {
    const g = this.game, A = this.anim;
    A.t += dt;
    // 0–1,4 s: die drei Steine fliegen nacheinander im Bogen zu den Fassungen
    this.stones.forEach((s, i) => {
      const k = THREE.MathUtils.clamp((A.t - i * 0.25) / 0.9, 0, 1), e = k * k * (3 - 2 * k);
      _v.copy(A.from).lerp(this.sockets[i], e);
      _v.y = A.from.y + (this.sockets[i].y - A.from.y) * e + Math.sin(e * Math.PI) * 1.6;
      s.position.copy(_v);
      s.rotation.y += dt * 6 * (1 - e);
      if (k >= 1 && !s.userData.landed) {
        s.userData.landed = true;
        g.audio.play('unlock');
        g.effects.sparkleUp(this.sockets[i], 0x8fe0ff);
      }
    });
    // 1,6–3,8 s: Eiswand schmilzt (sinkt in den Boden), Dampf und Eissplitter
    if (A.t > 1.6 && this.wall) {
      const k = THREE.MathUtils.clamp((A.t - 1.6) / 2.2, 0, 1);
      this.wall.scale.y = Math.max(0.01, 1 - k);
      this.wall.position.y = -k * 0.4;
      if (!A.melted) { A.melted = true; g.audio.play('rumble'); g.rig.shake(0.35); }
      A.puff = (A.puff || 0) - dt;
      if (A.puff <= 0 && k < 1) {
        A.puff = 0.12;
        const at = this.center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.4, 0.4 + (1 - k) * 4 * Math.random(), 0.3));
        g.effects.puff(at, [0xdff2fb, 0xffffff, 0xa8d8f0]);
      }
    }
    if (A.t > 4.0) {
      this.anim = null;
      this._setOpen(false);
      g.hud.showBanner(':temple: Das Tor im Eis ist offen!', 'Der Weg zum Gletschertempel ist frei', 3);
      g.audio.play('questDone');
      const q = questById(QID);
      if (q && g.quests.st(QID) === 'ready') g._questReward(q);
    }
  }

  dispose() {
    for (const s of this.stones) s.removeFromParent();
  }
}

/** Runenstein in der Fassung: sechseckiger Stein mit leuchtender Rune */
function makeStone() {
  const g = new THREE.Group();
  const stone = new ToonMaterial({ color: 0x6f8194 });
  const rune = new ToonMaterial({ color: 0x9fe8ff, emissive: 0x3cc0ff, emissiveIntensity: 1.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 6), stone); body.position.y = 0.21;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 6), stone); cap.position.y = 0.49;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.03), rune); r1.position.set(0, 0.22, 0.235);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.03), rune); r2.position.set(0, 0.28, 0.235);
  g.add(body, cap, r1, r2);
  addOutline(g, { color: 0x2b1d36, width: 0.02 });
  g.userData.glow = r1;
  return g;
}
