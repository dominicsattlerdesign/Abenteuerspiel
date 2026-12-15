import * as THREE from 'three';
import { ToonMaterial } from '../systems/Materials.js';
import { BOSS } from '../data/boss.js';
import { lerpAngle } from './Player.js';
import { Models } from '../systems/Models.js';
import { addOutline, FACE_PUSH } from '../systems/Materials.js';
import { Settings } from '../systems/Settings.js';

const lam = (c, extra) => new ToonMaterial({ color: c, flatShading: true, ...extra });
const BALL = new THREE.SphereGeometry(1, 16, 12);
const STICK = new THREE.CylinderGeometry(1, 1, 1, 7); STICK.translate(0, 0.5, 0);
const tele = (color = 0xff4a3a) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });

/** Gewichtete Zufallsauswahl */
function pick(weights) {
  const e = Object.entries(weights).filter(([, w]) => w > 0);
  let x = Math.random() * e.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of e) { x -= w; if (x <= 0) return k; }
  return e[0]?.[0];
}

/**
 * Königin Kribbelbein – der Endboss. Verhält sich nach außen wie ein Gegner
 * (Position, radius, takeDamage, update …), damit alle Angriffe und Fähigkeiten
 * der Figur automatisch funktionieren.
 *
 * Zustände: intro (seilt sich ab) -> move -> windup (Ankündigung) -> action -> move …
 *           roar (Phasenwechsel, unverwundbar)
 */
export class Boss {
  constructor(scene, center, level) {
    this.isBoss = true;
    this.heavy = true;          // wird nicht von kleinen Gegnern geschoben
    this.scene = scene;
    this.center = center.clone();
    this.level = level;
    const extra = Math.max(0, level - BOSS.level);
    this.maxHealth = Math.round(BOSS.health * (1 + BOSS.healthPerLevel * extra) * Settings.difficulty.enemyHealth);
    this.health = this.maxHealth;
    this.damageMult = 1 + BOSS.damagePerLevel * extra;
    this.def = { name: BOSS.name, radius: BOSS.radius, puff: [0x8e7298, 0xc9a24e, 0xe0c27a, 0xf0ecdf] };
    this.name = BOSS.name;
    this.tierId = 'elite';
    this.blockTier = 'boss';         // Schild blockt den Boss seltener (combat.js → BLOCK.vsTier)
    this.hitUnblockable = false;     // Sprung und Bodenangriff kann kein Schild abhalten
    this.radius = BOSS.radius;
    this.group = null;
    this.minions = { alive: [] };   // gerufene Spinnchen
    this.position = new THREE.Vector3(center.x, 0, center.z - 4);
    this.facing = 0;
    this.phase = 1;
    this.state = 'intro';
    this.stateTimer = 2.6;
    this.attackCd = 1.2;
    this.invulnerable = 99;
    this.dead = false;
    this.events = [];
    this.time = 0;
    this.flash = 0;
    this.slowTimer = 0;
    this.jumpY = 0;
    this.attack = null;
    this.target = new THREE.Vector3();
    this.start = new THREE.Vector3();
    this._build();
  }

  get P() { return BOSS.phases[this.phase - 1]; }

  // =====================================================================
  //  Modell: große lila Spinne mit Punkten, Riesenaugen, Wimpern, Bäckchen und Krone
  // =====================================================================
  _build() {
    this.mesh = new THREE.Group();
    this.model = new THREE.Group();
    this.mesh.add(this.model);
    // Pflaume mit altgoldenen Punkten (gedämpft, aber gut lesbar)
    const body = lam(0x6a4878), head = lam(0x82609a), dots = lam(0xc9a24e, { emissive: 0x7a5a1e, emissiveIntensity: 0.35 });
    const legA = lam(0x56406a), legB = lam(0xb08e5a);
    this.mats = [body, head, legA];
    this.glowMat = dots;

    // Hinterleib mit rosa Punkten und goldenem Herz
    const abd = new THREE.Mesh(BALL, body);
    abd.scale.set(1.7, 1.45, 1.9); abd.position.set(0, 2.2, -1.5);
    this.model.add(abd);
    this.abdomen = abd;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, b = 0.5 + (i % 3) * 0.35;
      const d = new THREE.Mesh(BALL, dots);
      d.scale.setScalar(0.22);
      d.position.set(Math.sin(b) * Math.cos(a) * 1.7, 2.2 + Math.cos(b) * 1.45, -1.5 + Math.sin(b) * Math.sin(a) * 1.9);
      this.model.add(d);
    }
    // Kopf
    const hd = new THREE.Mesh(BALL, head);
    hd.scale.set(1.25, 1.1, 1.15); hd.position.set(0, 2.0, 0.8);
    this.model.add(hd);
    // Riesige, freundlich-freche Augen mit Wimpern
    const white = new THREE.MeshBasicMaterial({ color: 0xf4efe4 }), black = new THREE.MeshBasicMaterial({ color: 0x3a2619 }); // dunkelbraun statt Schwarz
    this.brows = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(BALL, white); eye.scale.set(0.38, 0.46, 0.25); eye.position.set(sx * 0.45, 2.3, 1.78);
      const pupil = new THREE.Mesh(BALL, black); pupil.scale.set(0.2, 0.26, 0.12); pupil.position.set(sx * 0.42, 2.25, 1.98);
      const shine = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0xffffff })); shine.scale.setScalar(0.07); shine.position.set(sx * 0.36, 2.36, 2.08);
      this.model.add(eye, pupil, shine);
      for (let k = 0; k < 3; k++) { // Wimpern
        const l = new THREE.Mesh(STICK, black); l.scale.set(0.025, 0.22, 0.025);
        l.position.set(sx * (0.3 + k * 0.15), 2.72, 1.8); l.rotation.z = sx * (-0.3 - k * 0.3);
        this.model.add(l);
      }
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), black);
      brow.position.set(sx * 0.45, 2.95, 1.75);
      this.model.add(brow); this.brows.push({ m: brow, sx });
      const cheek = new THREE.Mesh(BALL, lam(0xc08a8e)); cheek.scale.set(0.2, 0.12, 0.08); cheek.position.set(sx * 0.85, 1.85, 1.62);
      this.model.add(cheek);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 5), white); fang.rotation.x = Math.PI;
      fang.position.set(sx * 0.16, 1.45, 1.75);
      this.model.add(fang);
    }
    // Krone
    const gold = lam(0xc9a24e, { emissive: 0x7a5418, emissiveIntensity: 0.5 });
    const crown = new THREE.Group();
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.35, 12, 1, true), gold));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 4), gold); t.position.set(Math.cos(a) * 0.6, 0.35, Math.sin(a) * 0.6);
      const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: [0xc0607a, 0x6aa8c0, 0x7aa870][i % 3] }));
      g.position.set(Math.cos(a) * 0.63, 0.02, Math.sin(a) * 0.63);
      crown.add(t, g);
    }
    crown.position.set(0, 3.15, 0.6); crown.rotation.x = -0.15;
    this.model.add(crown);
    this.crown = crown;

    // 8 gestreifte Beine
    this.legs = [];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1, k = i % 4;
      const leg = new THREE.Group();
      leg.position.set(side * 0.9, 2.1, 0.7 - k * 0.75);
      leg.rotation.y = side < 0 ? Math.PI - (0.55 - k * 0.4) : (0.55 - k * 0.4);
      const up = new THREE.Group(); up.rotation.z = -0.9;
      for (let s = 0; s < 3; s++) {
        const seg = new THREE.Mesh(STICK, s % 2 ? legB : legA); seg.scale.set(0.16, 0.75, 0.16); seg.position.y = s * 0.75;
        up.add(seg);
      }
      // Unterschenkel knickt nach außen-unten ab, Fuß steht auf dem Boden
      const low = new THREE.Group(); low.position.y = 2.25; low.rotation.z = -1.82;
      for (let s = 0; s < 3; s++) {
        const seg = new THREE.Mesh(STICK, s % 2 ? legB : legA); seg.scale.set(0.12, 1.15, 0.12); seg.position.y = s * 1.15;
        low.add(seg);
      }
      up.add(low); leg.add(up);
      this.model.add(leg);
      this.legs.push({ leg, up, base: up.rotation.z, phase: i * 1.3 + (side > 0 ? Math.PI : 0) });
    }
    this.model.traverse((o) => { if (o.isMesh && o.material !== white && o.material !== black) o.castShadow = true; });

    // Blender-Modell „koenigin_kribbelbein.glb“ vorhanden? Dann Platzhalter ausblenden.
    const custom = Models.create('kribbelbein');
    if (custom) {
      this.model.traverse((o) => { if (o.isMesh) o.visible = false; });
      this.model.add(custom.object);
      const em = custom.mats.filter((m) => m.emissive);
      this.mats = em;
      this.glowMat = em[0] || this.glowMat;
      this.anim = custom.anim;
    }

    addOutline(this.model, { width: 0.06, push: FACE_PUSH });

    // Seidenfaden beim Abseilen
    this.thread = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.scene.add(this.thread);

    // --- Ankündigungen (rote Flächen am Boden) ---
    // Fächer vor ihr (Beinhieb) – hängt am Boss und dreht sich mit
    const sw = BOSS.sweep;
    const fan = new THREE.CircleGeometry(sw.range, 32, -Math.PI / 2 - sw.arc / 2, sw.arc);
    fan.rotateX(-Math.PI / 2);
    this.sweepTele = new THREE.Mesh(fan, tele());
    this.sweepTele.position.y = 0.08;
    this.mesh.add(this.sweepTele);
    // Sprung-Zielkreis
    this.leapRing = new THREE.Mesh(new THREE.RingGeometry(BOSS.leap.radius - 0.3, BOSS.leap.radius, 40), tele());
    this.leapFill = new THREE.Mesh(new THREE.CircleGeometry(BOSS.leap.radius, 40), tele());
    for (const m of [this.leapRing, this.leapFill]) { m.rotation.x = -Math.PI / 2; this.scene.add(m); }
    // Warnstreifen für Netzkugeln
    this.strips = [];
    const stripGeo = new THREE.PlaneGeometry(0.7, BOSS.web.range); stripGeo.rotateX(-Math.PI / 2); stripGeo.translate(0, 0, BOSS.web.range / 2);
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(stripGeo, tele(0xffffff)); s.position.y = 0.07; this.scene.add(s); this.strips.push(s); }
    // Netzregen-Kreise
    this.rainTele = [];
    for (let i = 0; i < 7; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(BOSS.rain.radius - 0.25, BOSS.rain.radius, 32), tele());
      const f = new THREE.Mesh(new THREE.CircleGeometry(BOSS.rain.radius, 32), tele());
      r.rotation.x = f.rotation.x = -Math.PI / 2;
      this.scene.add(r, f);
      this.rainTele.push({ r, f, pos: new THREE.Vector3() });
    }

    this.mesh.position.set(this.position.x, 14, this.position.z);
    this.scene.add(this.mesh);
  }

  // =====================================================================
  //  Gegner-Schnittstelle
  // =====================================================================
  takeDamage(amount) {
    if (this.dead || this.invulnerable > 0) return;
    this.health -= amount;
    this.flash = 0.12;
    // Phasenwechsel bei 66 % und 33 %
    const next = BOSS.phases[this.phase];
    if (next && this.health / this.maxHealth <= next.from) {
      this.health = this.maxHealth * next.from;
      this.phase++;
      this._clearTele();
      this.state = 'roar'; this.stateTimer = BOSS.roarTime;
      this.invulnerable = BOSS.roarTime;
      this.events.push({ type: 'phase', phase: this.phase });
      return;
    }
    if (this.health <= 0) this.dead = true;
  }
  applySlow(amount, time) { this.slowTimer = Math.max(this.slowTimer, time * 0.5); } // halb so lang
  applyRoot() {}   // Königinnen lassen sich nicht festhalten
  applyStun() {}   // … und nicht betäuben
  alert() {}
  setAsleep() {}

  _dmg(kind) {
    const d = BOSS.damage[kind];
    return Math.round((d[0] + Math.random() * (d[1] - d[0])) * this.damageMult);
  }

  // =====================================================================
  //  Verhalten
  // =====================================================================
  update(dt, player, world, camera) {
    this.time += dt;
    this.stateTimer -= dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    const P = this.P;
    const to = player.position.clone().sub(this.position).setY(0);
    const dist = to.length();
    let dmg = 0;
    let moving = false;

    switch (this.state) {
      case 'intro': {
        // Seilt sich von oben ab und landet mit einem Rums
        const k = 1 - Math.max(0, this.stateTimer) / 2.6;
        this.jumpY = 14 * (1 - Math.min(1, k * 1.25)) ** 2;
        this.facing = Math.atan2(to.x, to.z);
        if (this.stateTimer <= 0) {
          this.jumpY = 0;
          this.state = 'move'; this.invulnerable = 0; this.attackCd = 1.0;
          this.events.push({ type: 'land', at: this.position.clone(), radius: 4, big: true }, { type: 'roar' });
        }
        break;
      }
      case 'roar':
        // Brüllen beim Phasenwechsel, danach Spinnchen rufen
        if (this.stateTimer <= 0) {
          this.state = 'move'; this.attackCd = 0.8;
          if (P.summon) this._summon(P.summon);
        }
        break;
      case 'move': {
        // Abstand ~4.5 halten, Richtung Figur drehen
        if (dist > 4.5) {
          const sp = P.speed * (this.slowTimer > 0 ? 0.7 : 1);
          this.position.addScaledVector(to.clone().normalize(), sp * dt);
          moving = true;
        }
        this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * 4));
        this.attackCd -= dt;
        if (this.attackCd <= 0 && !player.fainted) this._chooseAttack(player, dist, to);
        break;
      }
      case 'windup':
        if (this.attack === 'sweep') this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * 1.5));
        this._animateTele();
        if (this.stateTimer <= 0) dmg = this._release(player);
        break;
      case 'action':
        dmg = this._updateAction(player);
        break;
    }

    // In der Arena bleiben
    const off = this.position.clone().sub(this.center).setY(0);
    const maxR = 11;
    if (off.length() > maxR) this.position.copy(this.center).addScaledVector(off.normalize(), maxR);

    this._animate(dt, moving);
    this.mesh.position.set(this.position.x, this.jumpY, this.position.z);
    this.mesh.rotation.y = this.facing;
    // Faden nur beim Abseilen
    this.thread.visible = this.state === 'intro';
    if (this.thread.visible) {
      const top = 22, bottom = this.jumpY + 4.2;
      this.thread.scale.y = top - bottom;
      this.thread.position.set(this.position.x, bottom, this.position.z - 1.5);
    }
    return dmg;
  }

  _chooseAttack(player, dist) {
    const P = this.P;
    const w = { ...P.attacks };
    if (dist > BOSS.sweep.range + 1) w.sweep = 0;                       // Beinhieb nur aus der Nähe
    if (this.minions.alive.length >= BOSS.maxMinions || !P.summon) w.summon = 0;
    if (!P.rain) w.rain = 0;
    if (this.attack === 'summon') w.summon = 0;                        // nicht zweimal hintereinander
    const a = pick(w) || 'web';
    this.attack = a;
    this.state = 'windup';
    const wt = { sweep: 0.95, leap: 1.0, web: 0.85, summon: 1.1, rain: 1.4 }[a] * P.windup;
    this.stateTimer = this.windupTime = wt;
    // Ziele festlegen (damit man ausweichen kann)
    if (a === 'leap') {
      this.target.set(player.position.x, 0, player.position.z);
      this.leapRing.position.set(this.target.x, 0.08, this.target.z);
      this.leapFill.position.set(this.target.x, 0.075, this.target.z);
    } else if (a === 'web') {
      const n = P.shots, base = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
      this.shotAngles = Array.from({ length: n }, (_, i) => base + (i - (n - 1) / 2) * 0.32);
      this.shotAngles.forEach((ang, i) => {
        const s = this.strips[i];
        s.position.set(this.position.x, 0.07, this.position.z); s.rotation.y = ang;
      });
    } else if (a === 'rain') {
      const n = P.rain;
      for (let i = 0; i < n; i++) {
        const t = this.rainTele[i];
        if (i === 0) t.pos.set(player.position.x, 0, player.position.z);   // einer immer unter der Figur
        else {
          const ang = Math.random() * Math.PI * 2, r = 2 + Math.random() * 9;
          t.pos.set(this.center.x + Math.cos(ang) * r, 0, this.center.z + Math.sin(ang) * r);
        }
        t.r.position.set(t.pos.x, 0.08, t.pos.z); t.f.position.set(t.pos.x, 0.075, t.pos.z);
      }
      this.rainCount = n;
    }
    this.events.push({ type: 'telegraph', attack: a });
  }

  /** Ankündigungsflächen wachsen/leuchten während der Ankündigung */
  _animateTele() {
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime;
    const a = this.attack;
    if (a === 'sweep') { this.sweepTele.material.opacity = 0.15 + k * 0.4; this.sweepTele.scale.setScalar(0.3 + k * 0.7); }
    if (a === 'leap') {
      this.leapRing.material.opacity = 0.5 + k * 0.4;
      this.leapFill.material.opacity = 0.12 + k * 0.25; this.leapFill.scale.setScalar(0.2 + k * 0.8);
    }
    if (a === 'web') this.shotAngles.forEach((_, i) => { this.strips[i].material.opacity = 0.1 + k * 0.3; });
    if (a === 'rain') for (let i = 0; i < this.rainCount; i++) {
      const t = this.rainTele[i];
      t.r.material.opacity = 0.5 + k * 0.4; t.f.material.opacity = 0.1 + k * 0.3; t.f.scale.setScalar(0.1 + k * 0.9);
    }
  }

  _clearTele() {
    this.sweepTele.material.opacity = 0;
    this.leapRing.material.opacity = this.leapFill.material.opacity = 0;
    this.strips.forEach((s) => { s.material.opacity = 0; });
    this.rainTele.forEach((t) => { t.r.material.opacity = t.f.material.opacity = 0; });
  }

  /** Ankündigung vorbei: Angriff ausführen */
  _release(player) {
    const a = this.attack, P = this.P;
    let dmg = 0;
    if (a === 'sweep') {
      const to = player.position.clone().sub(this.position).setY(0);
      const fwd = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
      if (to.length() < BOSS.sweep.range + 0.4 && fwd.angleTo(to) < BOSS.sweep.arc / 2 + 0.1) dmg = this._dmg('sweep');
      this.hitUnblockable = false;
      this.events.push({ type: 'sweep', at: this.position.clone(), facing: this.facing });
      this._afterAttack(0.6);
    } else if (a === 'leap') {
      this.state = 'action'; this.stateTimer = BOSS.leap.time;
      this.start.copy(this.position);
      return 0;
    } else if (a === 'web') {
      for (const ang of this.shotAngles) {
        this.events.push({ type: 'shot', kind: 'web', from: this.position.clone().setY(1.6),
          dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), damage: this._dmg('web'),
          speed: BOSS.web.speed, range: BOSS.web.range, radius: BOSS.web.radius, slow: BOSS.web.slow });
      }
      this._afterAttack(0.5);
    } else if (a === 'summon') {
      this._summon(P.summon);
      this._afterAttack(0.6);
    } else if (a === 'rain') {
      const at = [];
      for (let i = 0; i < this.rainCount; i++) {
        const p = this.rainTele[i].pos;
        at.push(p.clone());
        if (Math.hypot(player.position.x - p.x, player.position.z - p.z) < BOSS.rain.radius + 0.3) dmg = this._dmg('rain');
      }
      this.events.push({ type: 'rain', at, radius: BOSS.rain.radius });
      this.hitUnblockable = true;
      this._afterAttack(0.6);
    }
    return dmg;
  }

  _updateAction(player) {
    // Sprung: Bogen zum Ziel, Landung mit Schockwelle
    const t = 1 - Math.max(0, this.stateTimer) / BOSS.leap.time;
    this.position.lerpVectors(this.start, this.target, t);
    this.jumpY = Math.sin(Math.PI * t) * BOSS.leap.height;
    this.leapRing.material.opacity = 0.9; this.leapFill.material.opacity = 0.35;
    if (this.stateTimer > 0) return 0;
    this.jumpY = 0;
    this.position.copy(this.target);
    this.events.push({ type: 'land', at: this.target.clone(), radius: BOSS.leap.radius, big: true });
    // Phase 3: bei der Landung fliegen Netzkugeln ringsum
    if (this.phase === 3) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        this.events.push({ type: 'shot', kind: 'web', from: this.position.clone().setY(1.2),
          dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), damage: this._dmg('shockwave'),
          speed: BOSS.web.speed * 0.8, range: 10, radius: BOSS.web.radius, slow: BOSS.web.slow });
      }
    }
    const d = Math.hypot(player.position.x - this.target.x, player.position.z - this.target.z);
    this._afterAttack(0.9);
    this.hitUnblockable = true;
    return d < BOSS.leap.radius + 0.3 ? this._dmg('leap') : 0;
  }

  _afterAttack(rest) {
    this._clearTele();
    this.state = 'move';
    this.attackCd = this.P.pause + rest;
  }

  /** Spinnchen aus Eiern am Arenarand rufen */
  _summon(n) {
    const free = Math.max(0, BOSS.maxMinions - this.minions.alive.length);
    const count = Math.min(n, free);
    const at = [];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      at.push(new THREE.Vector3(this.center.x + Math.cos(ang) * 9, 0, this.center.z + Math.sin(ang) * 9));
    }
    if (count) this.events.push({ type: 'summon', at, level: Math.max(5, this.level - 2) });
  }

  // =====================================================================
  //  Animation
  // =====================================================================
  _animate(dt, moving) {
    if (this.anim) {
      this.anim.play(this.state === 'roar' ? 'roar' : this.state === 'action' ? 'jump'
        : this.state === 'windup' ? 'windup' : moving ? 'walk' : 'idle');
      this.anim.update(dt);
    }
    const wt = this.time * (moving ? 9 : 2);
    this.legs.forEach((l) => {
      l.up.rotation.z = l.base + (moving ? Math.sin(wt + l.phase) * 0.25 : Math.sin(wt + l.phase) * 0.04);
      l.leg.position.y = 2.1 + (moving ? Math.max(0, Math.sin(wt + l.phase)) * 0.15 : 0);
    });
    const breathe = Math.sin(this.time * 2) * 0.04;
    let sy = 1 + breathe, rx = 0, shake = 0;
    const k = this.state === 'windup' ? 1 - Math.max(0, this.stateTimer) / this.windupTime : 0;
    if (this.state === 'windup') {
      if (this.attack === 'leap') sy = 1 - k * 0.25;               // ducken
      if (this.attack === 'web' || this.attack === 'summon') rx = -k * 0.35; // aufbäumen
      if (this.attack === 'sweep') this.legs[0].up.rotation.z = this.legs[4].up.rotation.z = -0.9 - k * 0.9; // Vorderbeine heben
      shake = 0.04;
    }
    if (this.state === 'roar') { rx = -0.4; shake = 0.1; }
    this.model.scale.set(1 + (1 - sy) * 0.5, sy, 1 + (1 - sy) * 0.5);
    this.model.rotation.x += (rx - this.model.rotation.x) * Math.min(1, dt * 8);
    this.model.position.x = shake ? Math.sin(this.time * 50) * shake : 0;
    this.crown.rotation.y += dt * 0.5;
    // Je höher die Phase, desto grimmiger die Augenbrauen und desto heller leuchten die Punkte
    const angry = (this.phase - 1) * 0.25;
    for (const b of this.brows) b.m.rotation.z = -b.sx * angry;
    this.glowMat.emissiveIntensity = 0.3 + (this.phase - 1) * 0.35 + (this.attack === 'web' && this.state === 'windup' ? k : 0);
    this.flash = Math.max(0, this.flash - dt);
    for (const m of this.mats) {
      if (this.flash > 0) m.emissive.setRGB(0.22, 0.18, 0.28);
      else if (this.invulnerable > 0 && this.state === 'roar') m.emissive.setRGB(0.4, 0.1, 0.3);
      else m.emissive.setRGB(0, 0, 0);
    }
  }

  dispose() {
    this.scene.remove(this.mesh, this.thread, this.leapRing, this.leapFill, ...this.strips);
    for (const t of this.rainTele) this.scene.remove(t.r, t.f);
  }
}
