import * as THREE from 'three';
import { ToonMaterial } from '../systems/Materials.js';
import { BOSS } from '../data/boss.js';
import { lerpAngle } from './Player.js';
import { Models } from '../systems/Models.js';
import { addOutline, FACE_PUSH } from '../systems/Materials.js';
import { Settings } from '../systems/Settings.js';
import { BOSS_POWER, bossPowerFactor } from '../data/scaling.js';
import { webTexture } from '../systems/ForestBuilder.js';
import { glowTexture } from '../systems/World.js';
import { STUN_BAR } from '../data/combat.js';
import { BossRig } from './BossRig.js';

const lam = (c, extra) => new ToonMaterial({ color: c, flatShading: true, ...extra });
const tele = (color = 0xff4a3a) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const EYE_ORDER = [6, 3, 7, 4, 5, 2, 1, 0];   // beim Sieg erlöschen erst die kleinen, zuletzt die großen Augen
/** Farben im Spiel (nach Material-Name aus build_boss.py) – etwas kühler als in Blender, weil das Spiellicht warm ist */
const COLORS = { bossBody: 0x3b2256, bossDark: 0x1f1424, bossPlate: 0x553270, bossRim: 0x8c3624, bossRust: 0x96401f,
  bossHair: 0x150c13, bossFang: 0x2a1a1c, bossThorn: 0x261820 };

/** Gewichtete Zufallsauswahl */
export function pick(weights) {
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
 * Modell: assets/models/koenigin_kribbelbein.glb (blender/build_boss.py) mit 8 Beinen, die per IK
 * laufen (BossRig.js). Ohne Modell: einfacher Platzhalter.
 *
 * Zustände: intro (seilt sich ab, landet, bäumt sich auf, zischt) -> move (pirscht sich an)
 *           -> windup (Ankündigung: Bodenmarkierung, Ausholen, Augen glühen) -> action -> recover -> move …
 *           roar (Phasenwechsel, unverwundbar), dying (bricht zusammen, Augen erlöschen, zerfällt zu Staub)
 */
export class Boss {
  constructor(scene, center, level, opts = {}) {
    this.isBoss = true;
    this.C = opts.cfg || BOSS;      // Zahlen (src/data/boss.js oder sandboss.js)
    this.floorY = this.C.floorY || 0;   // Bodenmarkierungen über einem Arena-Boden (z. B. Tempel-Steinplatten)
    this.weak = this.C.weak; this.resist = this.C.resist;   // Element-Schwäche/-Widerstand
    this.heavy = true;          // wird nicht von kleinen Gegnern geschoben
    this.scene = scene;
    this.center = center.clone();
    this.level = level;
    const extra = Math.max(0, level - this.C.level);
    // stärkere Figur als geplant → mehr Leben und etwas mehr Schaden (src/data/scaling.js → BOSS_POWER)
    this.powerFactor = bossPowerFactor(opts.power, this.C.planPower);
    this.maxHealth = Math.round(this.C.health * (1 + this.C.healthPerLevel * extra) * this.powerFactor * Settings.difficulty.enemyHealth);
    this.health = this.maxHealth;
    this.damageMult = (1 + this.C.damagePerLevel * extra) * (1 + BOSS_POWER.damageShare * (this.powerFactor - 1));
    this.def = { name: this.C.name, radius: this.C.radius, puff: [0x3a2131, 0x9a4320, 0xc27a2e, 0x221418] };
    this.name = this.C.name;
    this.tierId = 'elite';
    this.blockTier = 'boss';         // Schild blockt den Boss seltener (combat.js → BLOCK.vsTier)
    this.hitUnblockable = false;     // Sprung, Spucke und Netzregen kann kein Schild abhalten
    this.radius = this.C.radius;
    this.group = null;
    this.minions = { alive: [] };   // gerufene Spinnchen
    this.position = new THREE.Vector3(center.x, 0, center.z - 4);
    this.facing = 0;
    this.phase = 1;
    // Eigene, langsam füllende Betäubungsleiste (src/data/combat.js → STUN_BAR.tier.boss)
    this.stunBar = 0; this.stunHitT = 0; this.brokenT = 0; this.brokenMax = 1; this.stunCd = 0;
    this.state = 'intro';
    this.stateTimer = 0;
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
    this.lockDir = new THREE.Vector3();
    this.strafe = 1;
    this.strafeT = 2;
    // Intro: beim ersten Mal lang (Kamerafahrt), danach kurz; mit A überspringbar (Game)
    this.introShort = !!opts.shortIntro;
    this.introDur = this.introShort ? this.C.intro.short : this.C.intro.full;
    this.introT = 0;
    this.introFlags = {};
    // Haltung (wird in _animate weich nachgeführt)
    this.pose = { crouch: 0, rear: 0, jaw: 0, head: 0, eye: 0, lean: 0 };
    this.want = { crouch: 0, rear: 0, jaw: 0, head: 0, eye: 0, lean: 0 };
    this.airborne = 0;
    this.legOverrides = {};
    // Phase 3: Netze am Rand ziehen die Arena zusammen, es wird dunkler
    this.arenaR = this.C.arena.radius;
    this.gloom = 0;
    this.dyingT = 0;
    this.globs = [];
    this.puddles = [];
    this._build();
  }

  get P() { return this.C.phases[this.phase - 1]; }

  // =====================================================================
  //  Modell
  // =====================================================================
  _build() {
    this.mesh = new THREE.Group();
    this.model = new THREE.Group();
    this.mesh.add(this.model);
    this.eyeMats = [];
    this.bodyMats = [];
    this.glowMat = null;

    const custom = Models.create(this.C.model || 'kribbelbein');
    if (custom) {
      this.model.add(custom.object);
      custom.object.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          const n = m.name || '', eye = n.match(/^bossEye(\d)/);
          if (eye) {
            m.color.setHex(0xff7a3a); m.emissive?.setHex(0xff4a14);
            this.eyeMats[+eye[1]] = m;
          } else if (/^bossGlow/.test(n)) {
            m.emissive?.setHex(0xe0602a);
            this.glowMat = m;
          } else {
            const cols = this.C.colors || COLORS;
            if (cols[n] !== undefined) m.color.setHex(cols[n]);
            this.bodyMats.push(m);
          }
        }
      });
      const rig = new BossRig(custom.object, this.mesh);
      this.rig = rig.ok ? rig : null;   // nur die Spinnen-Königin hat Beinknochen
    } else this._buildPlaceholder();
    this.eyeBase = this.eyeMats.map((m) => m.color.clone());
    addOutline(this.model, { width: 0.05, push: FACE_PUSH, skip: (m) => m.isSkinnedMesh === false && m.userData.noOutline });

    // Seidenfaden beim Abseilen
    this.thread = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), new THREE.MeshBasicMaterial({ color: 0xe8e4f0 }));
    this.scene.add(this.thread);

    // --- Ankündigungen am Boden ---
    // Fächer vor ihr (Beinhieb) – hängt am Boss und dreht sich mit
    const sw = this.C.sweep;
    const fan = new THREE.CircleGeometry(sw.range, 32, -Math.PI / 2 - sw.arc / 2, sw.arc);
    fan.rotateX(-Math.PI / 2);
    this.sweepTele = new THREE.Mesh(fan, tele());
    this.sweepTele.position.y = 0.08 + this.floorY;
    this.mesh.add(this.sweepTele);
    // Vorstoß: roter Streifen nach vorn
    const lg = new THREE.PlaneGeometry(this.C.lunge.width, this.C.lunge.dist + 2.4); lg.rotateX(-Math.PI / 2); lg.translate(0, 0, (this.C.lunge.dist + 2.4) / 2);
    this.lungeTele = new THREE.Mesh(lg, tele());
    this.lungeTele.position.y = 0.08 + this.floorY;
    this.mesh.add(this.lungeTele);
    // Sprung-Zielkreis
    this.leapRing = new THREE.Mesh(new THREE.RingGeometry(this.C.leap.radius - 0.3, this.C.leap.radius, 40), tele());
    this.leapFill = new THREE.Mesh(new THREE.CircleGeometry(this.C.leap.radius, 40), tele());
    for (const m of [this.leapRing, this.leapFill]) { m.rotation.x = -Math.PI / 2; this.scene.add(m); }
    // Warnstreifen für Netzkugeln
    this.strips = [];
    const stripGeo = new THREE.PlaneGeometry(0.7, this.C.web.range); stripGeo.rotateX(-Math.PI / 2); stripGeo.translate(0, 0, this.C.web.range / 2);
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(stripGeo, tele(0xffffff)); s.position.y = 0.07 + this.floorY; this.scene.add(s); this.strips.push(s); }
    // Netzregen-Kreise
    const circleTele = (r, color) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 32), tele(color));
      const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 32), tele(color));
      ring.rotation.x = fill.rotation.x = -Math.PI / 2;
      this.scene.add(ring, fill);
      return { r: ring, f: fill, pos: new THREE.Vector3() };
    };
    this.rainTele = Array.from({ length: 7 }, () => circleTele(this.C.rain.radius));
    // Giftspucke: grüne Zielkreise, fliegende Tropfen, Pfützen
    this.spitTele = Array.from({ length: 6 }, () => circleTele(this.C.spit.radius, 0x9be05a));
    const globMat = new THREE.MeshBasicMaterial({ color: 0xb8f070 });
    this.globPool = Array.from({ length: 6 }, () => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), globMat);
      m.visible = false; this.scene.add(m); return m;
    });
    this.puddlePool = Array.from({ length: 10 }, () => {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x5fae38, transparent: true, opacity: 0.7, depthWrite: false }));
      const inner = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), new THREE.MeshBasicMaterial({ color: 0xa8e868, transparent: true, opacity: 0.7, depthWrite: false }));
      outer.rotation.x = inner.rotation.x = -Math.PI / 2;
      inner.position.y = 0.01;
      g.add(outer, inner);
      g.visible = false; this.scene.add(g);
      return g;
    });
    // Phase 3: Netzwand am Rand (zieht sich zusammen)
    const wallMat = new THREE.MeshBasicMaterial({ map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0, color: 0xe8dcff });
    this.wallMat = wallMat;
    this.wall = [];
    for (let i = 0; i < 18; i++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.6), wallMat);
      w.userData.a = (i / 18) * Math.PI * 2;
      w.visible = false;
      this.scene.add(w); this.wall.push(w);
    }
    // Staub beim Zerfallen (dunkel, normal gemischt – additive Partikel wären unsichtbar)
    this._buildDust();

    this.mesh.position.set(this.position.x, 16, this.position.z);
    this.scene.add(this.mesh);
    this.rig?.plantAll();
  }

  /** Einfacher Ersatz, falls das Blender-Modell fehlt: Körper, 8 Augen, 8 gespreizte Beine */
  _buildPlaceholder() {
    const body = lam(0x3a2131), dark = lam(0x221418);
    this.bodyMats.push(body, dark);
    const ball = new THREE.SphereGeometry(1, 14, 10);
    const abd = new THREE.Mesh(ball, body); abd.scale.set(1.6, 1.3, 1.9); abd.position.set(0, 2.0, -1.8);
    const pro = new THREE.Mesh(ball, body); pro.scale.set(1.0, 0.6, 1.15); pro.position.set(0, 1.55, 0.55);
    const head = new THREE.Mesh(ball, body); head.scale.set(0.9, 0.6, 0.7); head.position.set(0, 1.7, 1.6);
    this.model.add(abd, pro, head);
    this.glowMat = lam(0xe0602a, { emissive: 0xe0602a, emissiveIntensity: 1 });
    const mark = new THREE.Mesh(ball, this.glowMat); mark.scale.set(0.5, 0.15, 0.8); mark.position.set(0, 3.25, -1.7);
    this.model.add(mark);
    for (let i = 0; i < 8; i++) {
      const m = lam(0xff7a3a, { emissive: 0xff4a14, emissiveIntensity: 1.5 });
      this.eyeMats.push(m);
      const e = new THREE.Mesh(ball, m); e.scale.setScalar(i < 2 ? 0.16 : 0.08);
      const s = i % 2 ? 1 : -1;
      e.position.set(s * (i < 2 ? 0.3 : 0.15 + (i >> 1) * 0.15), i < 2 ? 1.85 : 2.05, 2.25);
      this.model.add(e);
    }
    const stick = new THREE.CylinderGeometry(0.12, 0.08, 1, 6); stick.translate(0, 0.5, 0);
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1, k = i % 4, th = [1.08, 0.38, -0.31, -1.01][k];
      const u = new THREE.Vector3(s * Math.cos(th), 0, Math.sin(th));
      const hip = new THREE.Vector3(u.x * 0.9, 1.45, 0.55 + u.z * 1.0);
      const knee = hip.clone().addScaledVector(u, 1.5).setY(3.0), foot = hip.clone().addScaledVector(u, 3.6).setY(0);
      for (const [a, b] of [[hip, knee], [knee, foot]]) {
        const seg = new THREE.Mesh(stick, dark);
        seg.position.copy(a); seg.scale.y = a.distanceTo(b);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        this.model.add(seg);
      }
    }
    this.model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  _buildDust() {
    const N = 220;
    const geo = new THREE.BufferGeometry();
    this.dust = { N, pos: new Float32Array(N * 3), size: new Float32Array(N), alpha: new Float32Array(N), parts: [], next: 0 };
    for (let i = 0; i < N; i++) this.dust.parts.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, s: 1 });
    geo.setAttribute('position', new THREE.BufferAttribute(this.dust.pos, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.dust.size, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.dust.alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, scale: { value: innerHeight / 2 }, color: { value: new THREE.Color(0x2a1a24) } },
      vertexShader: `attribute float size; attribute float alpha; varying float vA; uniform float scale;
        void main() { vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA;
        void main() { float a = texture2D(map, gl_PointCoord).a * vA; if (a < 0.02) discard; gl_FragColor = vec4(color, a); }`,
      transparent: true, depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  _emitDust(x, y, z) {
    const D = this.dust, i = D.next, p = D.parts[i];
    D.next = (i + 1) % D.N;
    const a = Math.random() * Math.PI * 2, s = 0.4 + Math.random() * 1.2;
    Object.assign(p, { life: 1.4 + Math.random() * 1.2, vx: Math.cos(a) * s, vy: 0.6 + Math.random() * 1.6, vz: Math.sin(a) * s, s: 0.6 + Math.random() * 0.9 });
    p.max = p.life;
    D.pos[i * 3] = x; D.pos[i * 3 + 1] = y; D.pos[i * 3 + 2] = z;
  }

  _updateDust(dt) {
    const D = this.dust;
    for (let i = 0; i < D.N; i++) {
      const p = D.parts[i];
      if (p.life <= 0) { D.alpha[i] = 0; continue; }
      p.life -= dt;
      const damp = Math.exp(-1.2 * dt);
      p.vx *= damp; p.vz *= damp; p.vy = p.vy * damp + 0.3 * dt;
      D.pos[i * 3] += p.vx * dt; D.pos[i * 3 + 1] += p.vy * dt; D.pos[i * 3 + 2] += p.vz * dt;
      const k = Math.max(0, p.life / p.max);
      D.alpha[i] = Math.min(1, (1 - k) * 4) * k * 0.85;
      D.size[i] = p.s * (1.6 - k * 0.8);
    }
    const g = this.dustPoints.geometry.attributes;
    g.position.needsUpdate = g.size.needsUpdate = g.alpha.needsUpdate = true;
  }

  // =====================================================================
  //  Gegner-Schnittstelle
  // =====================================================================
  takeDamage(amount) {
    if (this.dead || this.invulnerable > 0 || this.state === 'dying') return;
    this.health -= amount;
    this.flash = 0.12;
    // Phasenwechsel bei 66 % und 33 %
    const next = this.C.phases[this.phase];
    if (next && this.health / this.maxHealth <= next.from) {
      this.health = this.maxHealth * next.from;
      this.phase++;
      this._clearTele();
      this.legOverrides = {};
      this.state = 'roar'; this.stateTimer = this.C.roarTime;
      this.invulnerable = this.C.roarTime;
      this.events.push({ type: 'phase', phase: this.phase }, { type: 'hiss' });
      return;
    }
    if (this.health <= 0) this._startDying();
  }
  applySlow(amount, time) { this.slowTimer = Math.max(this.slowTimer, time * 0.5); } // halb so lang
  applyRoot() {}   // Königinnen lassen sich nicht festhalten
  applyStun() {}   // … und nicht betäuben (nur über die Betäubungsleiste)

  /** Schwer betäubt: sinkt zu Boden und nimmt mehr Schaden */
  get isBroken() { return this.brokenT > 0; }

  /** Betäubungsleiste füllen; voll = großer Moment: der Boss sinkt zu Boden (Zustand 'broken') */
  addStun(fill) {
    if (this.dead || this.brokenT > 0 || this.stunCd > 0 || this.untargetable) return false;
    if (this.state === 'intro' || this.state === 'dying' || this.state === 'roar') return false;
    this.stunBar = Math.min(100, this.stunBar + fill * STUN_BAR.tier.boss);
    this.stunHitT = STUN_BAR.decayAfter;
    if (this.stunBar < 100) return false;
    if (Math.abs(this.jumpY) > 0.3) { this.stunBar = 99.9; return false; }   // in der Luft/im Sand: erst nach der Landung
    this.stunBar = 0;
    this._clearTele();
    this.legOverrides = {};
    this.jumpY = 0;
    this.state = 'broken';
    this.stateTimer = this.brokenT = this.brokenMax = STUN_BAR.time.boss;
    this.flash = 0.3;
    this.events.push({ type: 'hiss' });
    return true;
  }
  alert() {}
  setAsleep() {}

  _dmg(kind) {
    const d = this.C.damage[kind];
    return Math.round((d[0] + Math.random() * (d[1] - d[0])) * this.damageMult);
  }

  /** Mesh-lokaler Punkt → Welt (Boss steht bei position, schaut nach facing) */
  _local(x, y, z, out = new THREE.Vector3()) {
    const c = Math.cos(this.facing), s = Math.sin(this.facing);
    return out.set(this.position.x + x * c + z * s, this.jumpY + y, this.position.z - x * s + z * c);
  }

  // =====================================================================
  //  Verhalten
  // =====================================================================
  update(dt, player, world, camera) {
    this.time += dt;
    this.stateTimer -= dt;
    if (this.state !== 'intro' && this.state !== 'dying') this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    const P = this.P;
    const to = player.position.clone().sub(this.position).setY(0);
    const dist = to.length();
    let dmg = 0;
    let moving = false;
    this.hitUnblockable = false;
    const W = this.want;
    W.crouch = 0; W.rear = 0; W.jaw = 0; W.head = 0; W.eye = 0; W.lean = 0;
    this.airborne = 0;

    switch (this.state) {
      case 'intro':
        this._updateIntro(dt, to);
        break;
      case 'roar':
        // Phasenwechsel: aufbäumen, Kieferklauen klappern, Augen glühen
        W.rear = 1; W.jaw = 0.5 + Math.sin(this.time * 30) * 0.5; W.eye = 1; W.head = 0.3;
        this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * 3));
        if (this.stateTimer <= 0) {
          this.state = 'move'; this.attackCd = 0.6;
          if (P.summon) this._summon(P.summon);
        }
        break;
      case 'move': {
        // Anpirschen: langsam, mit kurzen Pausen, leicht seitlich umkreisend
        this.strafeT -= dt;
        if (this.strafeT <= 0) { this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeT = 2 + Math.random() * 2.5; }
        const creep = 0.45 + 0.55 * Math.max(0, Math.sin(this.time * 1.7));
        const sp = P.speed * creep * (this.slowTimer > 0 ? 0.7 : 1);
        const dir = to.clone().normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
        const step = new THREE.Vector3();
        const [near, far] = this.C.keep || [3.2, 5.2];   // Wunschabstand zur Figur
        if (dist > far) step.addScaledVector(dir, sp);
        else if (dist < near) step.addScaledVector(dir, -sp * 0.5);
        step.addScaledVector(side, this.strafe * sp * 0.4);
        this.position.addScaledVector(step, dt);
        moving = step.lengthSq() > 0.01;
        W.crouch = 0.35;   // lauernd, geduckt
        W.head = -0.1;
        this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * 3));
        this.attackCd -= dt;
        if (this.attackCd <= 0 && !player.fainted) this._chooseAttack(player, dist, to);
        break;
      }
      case 'windup':
        if (this.attack === 'sweep' || this.attack === 'lunge' || this.attack === 'spit') {
          this.facing = lerpAngle(this.facing, Math.atan2(to.x, to.z), Math.min(1, dt * (this.attack === 'lunge' ? 4 : 1.5)));
        }
        this._animateTele();
        this._windupPose();
        if (this.stateTimer <= 0) dmg = this._release(player);
        break;
      case 'action':
        dmg = this._updateAction(dt, player);
        break;
      case 'recover':
        W.crouch = 0.2;
        if (this.attack === 'lunge') W.jaw = clamp01(this.stateTimer * 2);
        if (this.stateTimer <= 0) { this.state = 'move'; this.legOverrides = {}; }
        break;
      case 'dying':
        this._updateDying(dt);
        break;
      case 'broken': {
        // Betäubungsleiste voll: sackt in sich zusammen, Kopf am Boden, schwankt benommen; richtet sich am Ende wieder auf
        const t = this.brokenMax - this.stateTimer, down = Math.min(1, t * 5, Math.max(0, this.stateTimer) * 1.5);
        W.crouch = 1.6 * down; W.head = -0.5 * down; W.eye = 0;
        W.jaw = 0.25 * down; W.lean = Math.sin(this.time * 2.4) * 0.1 * down;
        this.brokenT = Math.max(0, this.stateTimer);
        if (this.stateTimer <= 0) {
          this.state = 'move'; this.attackCd = 0.9; this.brokenT = 0;
          this.stunCd = STUN_BAR.cooldown.boss;
          this.events.push({ type: 'hiss' });
        }
        break;
      }
    }
    // Betäubungsleiste: sinkt langsam, wenn eine Weile nichts trifft
    this.stunCd = Math.max(0, this.stunCd - dt);
    this.stunHitT = Math.max(0, this.stunHitT - dt);
    if (this.stunHitT === 0 && this.stunBar > 0 && this.state !== 'broken') this.stunBar = Math.max(0, this.stunBar - STUN_BAR.decay * 0.25 * dt);

    dmg += this._updateSpit(dt, player);
    this._updateArena(dt, player);

    // In der Arena bleiben
    const off = this.position.clone().sub(this.center).setY(0);
    const maxR = Math.min(11, this.arenaR - 2);
    if (this.state !== 'intro' && off.length() > maxR) this.position.copy(this.center).addScaledVector(off.normalize(), maxR);

    this.mesh.position.set(this.position.x, this.jumpY, this.position.z);
    this.mesh.rotation.y = this.facing;
    this._animate(dt, moving);
    // Faden nur beim Abseilen
    this.thread.visible = this.state === 'intro' && !this.introFlags.landed;
    if (this.thread.visible) {
      const top = 26, bottom = this.jumpY + 3.0;
      this.thread.scale.y = Math.max(0.1, top - bottom);
      const p = this._local(0, 0, -0.2);
      this.thread.position.set(p.x, bottom + (top - bottom) / 2, p.z);
    }
    if (this.dyingT > 2.5 || this.dustActive) this._updateDust(dt);
    return dmg;
  }

  // ---------------------------------------------------------------------
  //  Intro: Kamera schwenkt hoch, sie seilt sich aus den Baumkronen ab, landet, bäumt sich auf, zischt
  // ---------------------------------------------------------------------
  _updateIntro(dt, to) {
    const F = this.introFlags, W = this.want;
    this.introT += dt;
    const t = this.introT;
    const T = this.introShort
      ? { hang: 0, land: 0.9, hiss: 1.15, name: 1.2, top: 9 }
      : { hang: 1.6, land: 4.0, hiss: 4.45, name: 5.0, top: 17 };
    this.facing = Math.atan2(to.x, to.z);
    if (t < T.land) {
      // hängt am Faden (leicht pendelnd), dann gleichmäßig herab
      const k = t < T.hang ? 0 : ease((t - T.hang) / (T.land - T.hang));
      this.jumpY = 0.6 + (T.top - 0.6) * (1 - k);
      this.facing += Math.sin(t * 1.3) * 0.25 * (1 - k);
      this.airborne = 1;
      W.jaw = 0.15;
    } else {
      if (!F.landed) {
        F.landed = true;
        this.jumpY = 0;
        this.rig?.plantAll();
        this.events.push({ type: 'bossLand', at: this.position.clone(), radius: 4.5, big: true });
      }
      // aufbäumen und zischen
      const r = clamp01((t - T.land) / (this.introShort ? 1.0 : 1.7));
      const up = Math.sin(r * Math.PI);
      W.rear = up; W.jaw = up; W.eye = up; W.head = up * 0.35;
      if (t >= T.hiss && !F.hiss) { F.hiss = true; this.events.push({ type: 'hiss', big: true }); }
      if (t >= T.name && !F.name) { F.name = true; this.events.push({ type: 'introName' }); }
    }
    if (t >= this.introDur) this._endIntro();
  }

  /** Intro abbrechen (Taste A) */
  skipIntro() {
    if (this.state !== 'intro') return;
    const F = this.introFlags;
    if (!F.landed) { F.landed = true; this.jumpY = 0; this.rig?.plantAll(); this.events.push({ type: 'bossLand', at: this.position.clone(), radius: 4.5, big: false }); }
    if (!F.name) { F.name = true; this.events.push({ type: 'introName' }); }
    this._endIntro();
  }

  _endIntro() {
    this.state = 'move'; this.invulnerable = 0; this.attackCd = 1.0; this.jumpY = 0;
    this.events.push({ type: 'introEnd' });
  }

  // ---------------------------------------------------------------------
  //  Angriffe
  // ---------------------------------------------------------------------
  _chooseAttack(player, dist) {
    const P = this.P;
    const w = { ...P.attacks };
    if (dist > this.C.sweep.range + 0.8) w.sweep = 0;                          // Beinhieb nur aus der Nähe
    if (dist < 3.5 || dist > this.C.lunge.dist + 2.5) w.lunge = 0;              // Vorstoß aus mittlerer Entfernung
    if (dist < 3) w.leap = 0;
    if (this.minions.alive.length >= P.maxMinions || !P.summon) w.summon = 0;
    if (!P.rain) w.rain = 0;
    if (this.attack && w[this.attack]) w[this.attack] *= this.attack === 'summon' ? 0 : 0.4;  // selten zweimal dasselbe
    const a = pick(w) || 'web';
    this.attack = a;
    this.state = 'windup';
    const wt = this.C.windup[a] * P.windup;
    this.stateTimer = this.windupTime = wt;
    // Ziele festlegen (damit man ausweichen kann)
    if (a === 'leap') {
      this.target.set(player.position.x, 0, player.position.z);
      this.leapRing.position.set(this.target.x, 0.08 + this.floorY, this.target.z);
      this.leapFill.position.set(this.target.x, 0.075 + this.floorY, this.target.z);
    } else if (a === 'web') {
      const n = P.shots, base = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
      this.shotAngles = Array.from({ length: n }, (_, i) => base + (i - (n - 1) / 2) * 0.3);
      this.shotAngles.forEach((ang, i) => {
        const s = this.strips[i];
        s.position.set(this.position.x, 0.07 + this.floorY, this.position.z); s.rotation.y = ang;
      });
    } else if (a === 'rain') {
      this._pickSpots(this.rainTele, P.rain, player, 2, 9, true);
      this.rainCount = P.rain;
    } else if (a === 'spit') {
      this._pickSpots(this.spitTele, P.spit, player, 1.8, 4.5, false);
      this.spitCount = P.spit;
    } else if (a === 'sweep') {
      // Vorderbein auf der Seite der Figur
      const d = player.position.clone().sub(this.position);
      this.sweepSide = d.x * Math.cos(this.facing) - d.z * Math.sin(this.facing) >= 0 ? 1 : -1;   // Figur links (+x) oder rechts
    }
    this.events.push({ type: 'telegraph', attack: a });
  }

  /** n Zielkreise: einer unter der Figur, die übrigen ringsum (in der Arena) */
  _pickSpots(list, n, player, rMin, rMax, aroundCenter) {
    for (let i = 0; i < n; i++) {
      const t = list[i];
      if (i === 0) t.pos.set(player.position.x, 0, player.position.z);
      else {
        const ang = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
        const c = aroundCenter ? this.center : player.position;
        t.pos.set(c.x + Math.cos(ang) * r, 0, c.z + Math.sin(ang) * r);
        const off = t.pos.clone().sub(this.center).setY(0);
        if (off.length() > this.arenaR - 1) t.pos.copy(this.center).addScaledVector(off.normalize(), this.arenaR - 1);
      }
      t.r.position.set(t.pos.x, 0.08 + this.floorY, t.pos.z); t.f.position.set(t.pos.x, 0.075 + this.floorY, t.pos.z);
    }
  }

  /** Körpersprache während der Ankündigung (jeder Angriff sieht anders aus) */
  _windupPose() {
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime, W = this.want, a = this.attack;
    W.eye = k;
    W.jaw = 0.2 + k * 0.3;
    if (a === 'sweep') {
      W.lean = -this.sweepSide * 0.12 * k; W.crouch = 0.25;
      const id = this.sweepSide > 0 ? 'L1' : 'R1';
      this.legOverrides = { [id]: this._local(this.sweepSide * (2.4 - k * 0.6), 1.5 + ease(k) * 2.4, 2.4 + k * 0.6) };
    } else if (a === 'lunge') { W.crouch = 0.35 + k * 0.6; W.head = -0.15 * k; W.jaw = k; }
    else if (a === 'leap') { W.crouch = 0.4 + k * 0.8; }
    else if (a === 'web') { W.rear = k * 0.7; W.head = 0.2 * k; }
    else if (a === 'spit') { W.rear = k * 0.5; W.head = 0.4 * k; W.jaw = 0.3 + k * 0.7; }
    else if (a === 'summon') { W.rear = k; W.jaw = 0.5 + Math.sin(this.time * 28) * 0.5; }
    else if (a === 'rain') { W.rear = k * 0.9; W.head = 0.3 * k; }
  }

  /** Ankündigungsflächen wachsen/leuchten während der Ankündigung */
  _animateTele() {
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime;
    const a = this.attack;
    if (a === 'sweep') { this.sweepTele.material.opacity = 0.18 + k * 0.42; this.sweepTele.scale.setScalar(0.3 + k * 0.7); }
    if (a === 'lunge') { this.lungeTele.material.opacity = 0.15 + k * 0.45; this.lungeTele.scale.set(1, 1, 0.25 + k * 0.75); }
    if (a === 'leap') {
      this.leapRing.material.opacity = 0.5 + k * 0.4;
      this.leapFill.material.opacity = 0.12 + k * 0.25; this.leapFill.scale.setScalar(0.2 + k * 0.8);
    }
    if (a === 'web') this.shotAngles.forEach((_, i) => { this.strips[i].material.opacity = 0.1 + k * 0.35; });
    const circles = a === 'rain' ? [this.rainTele, this.rainCount] : a === 'spit' ? [this.spitTele, this.spitCount] : null;
    if (circles) for (let i = 0; i < circles[1]; i++) {
      const t = circles[0][i];
      t.r.material.opacity = 0.5 + k * 0.4; t.f.material.opacity = 0.1 + k * 0.3; t.f.scale.setScalar(0.1 + k * 0.9);
    }
  }

  _clearTele() {
    for (const m of [this.sweepTele, this.lungeTele, this.leapRing, this.leapFill]) m.material.opacity = 0;
    this.strips.forEach((s) => { s.material.opacity = 0; });
    for (const t of [...this.rainTele, ...this.spitTele]) t.r.material.opacity = t.f.material.opacity = 0;
  }

  /** Ankündigung vorbei: Angriff ausführen */
  _release(player) {
    const a = this.attack, P = this.P;
    let dmg = 0;
    this._clearTele();
    if (a === 'sweep' || a === 'lunge' || a === 'leap') {
      this.state = 'action'; this.actT = 0; this.hitDone = false;
      this.start.copy(this.position);
      this.lockDir.set(Math.sin(this.facing), 0, Math.cos(this.facing));
      if (a === 'leap') this.events.push({ type: 'leap' });
      if (a === 'lunge') this.events.push({ type: 'lunge' });
      return 0;
    }
    if (a === 'web') {
      for (const ang of this.shotAngles) {
        this.events.push({ type: 'shot', kind: 'web', from: this._local(0, 1.6, 2.4),
          dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), damage: this._dmg('web'),
          speed: this.C.web.speed, range: this.C.web.range, radius: this.C.web.radius, slow: this.C.web.slow });
      }
      this._recover(0.4, 0.4);
    } else if (a === 'spit') {
      const from = this._local(0, 1.5, 2.6);
      for (let i = 0; i < this.spitCount; i++) {
        const m = this.globPool[i];
        m.visible = true; m.position.copy(from);
        this.globs.push({ m, from: from.clone(), to: this.spitTele[i].pos.clone(), t: -i * 0.06 });
      }
      this.events.push({ type: 'spit' });
      this._recover(0.45, 0.4);
    } else if (a === 'summon') {
      this._summon(P.summon);
      this.events.push({ type: 'hiss' });
      this._recover(0.5, 0.5);
    } else if (a === 'rain') {
      const at = [];
      for (let i = 0; i < this.rainCount; i++) {
        const p = this.rainTele[i].pos;
        at.push(p.clone());
        if (Math.hypot(player.position.x - p.x, player.position.z - p.z) < this.C.rain.radius + 0.3) dmg = this._dmg('rain');
      }
      this.events.push({ type: 'rain', at, radius: this.C.rain.radius });
      this.hitUnblockable = true;
      this._recover(0.5, 0.5);
    }
    return dmg;
  }

  _updateAction(dt, player) {
    const a = this.attack, W = this.want;
    this.actT += dt;
    if (a === 'sweep') {
      // Beinhieb: Vorderbein fegt im Bogen vor ihr über den Boden
      const T = this.C.sweep.strike, k = clamp01(this.actT / T);
      const ang = this.sweepSide * (1.3 - 2.6 * ease(k));
      const id = this.sweepSide > 0 ? 'L1' : 'R1';
      this.legOverrides = { [id]: this._local(Math.sin(ang) * 4.8, 0.5 + Math.sin(k * Math.PI) * 0.4, Math.cos(ang) * 4.8) };
      W.lean = this.sweepSide * 0.15; W.crouch = 0.3; W.jaw = 0.6; W.eye = 1;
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
      // Vorstoß: blitzschnell nach vorn, Kieferklauen schnappen zu
      const L = this.C.lunge, k = clamp01(this.actT / L.time);
      this.position.copy(this.start).addScaledVector(this.lockDir, L.dist * (1 - (1 - k) ** 3));
      W.crouch = 0.1; W.head = -0.2; W.jaw = k < 0.8 ? 1 : 0; W.eye = 1;
      if (!this.hitDone) {
        const head = this._local(0, 0, 2.6);
        if (Math.hypot(player.position.x - head.x, player.position.z - head.z) < L.width * 0.5 + 0.6) {
          this.hitDone = true;
          this.events.push({ type: 'snap' });
          return this._dmg('lunge');
        }
      }
      if (k >= 1) { if (!this.hitDone) this.events.push({ type: 'snap' }); this._recover(0.6, 0.5); }
      return 0;
    }
    // Sprung: Bogen zum Ziel, Beine angezogen, Landung mit Schockwelle
    const t = clamp01(this.actT / this.C.leap.time);
    this.position.lerpVectors(this.start, this.target, t);
    this.jumpY = Math.sin(Math.PI * t) * this.C.leap.height;
    this.airborne = t > 0.08 && t < 0.92 ? 1 : 0;
    this.leapRing.material.opacity = 0.9; this.leapFill.material.opacity = 0.35;
    if (t < 1) return 0;
    this.jumpY = 0;
    this.position.copy(this.target);
    this.events.push({ type: 'bossLand', at: this.target.clone(), radius: this.C.leap.radius, big: true });
    // Phase 3: bei der Landung fliegen Netzkugeln ringsum
    if (this.phase === 3) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        this.events.push({ type: 'shot', kind: 'web', from: this.position.clone().setY(1.2),
          dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), damage: this._dmg('shockwave'),
          speed: this.C.web.speed * 0.75, range: 10, radius: this.C.web.radius, slow: this.C.web.slow });
      }
    }
    const d = Math.hypot(player.position.x - this.target.x, player.position.z - this.target.z);
    this._recover(0.6, 0.7);
    this.hitUnblockable = true;
    return d < this.C.leap.radius + 0.3 ? this._dmg('leap') : 0;
  }

  /** Nach dem Angriff kurz verschnaufen (Zeit zum Zurückschlagen), dann Pause bis zum nächsten */
  _recover(time, rest) {
    this._clearTele();
    this.state = 'recover';
    this.stateTimer = time;
    this.attackCd = this.P.pause + rest;
  }

  /** Spinnchen aus Eiern am Arenarand rufen */
  _summon(n) {
    const free = Math.max(0, this.P.maxMinions - this.minions.alive.length);
    const count = Math.min(n, free);
    const at = [];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, r = Math.min(9, this.arenaR - 1.5);
      at.push(new THREE.Vector3(this.center.x + Math.cos(ang) * r, 0, this.center.z + Math.sin(ang) * r));
    }
    if (count) this.events.push({ type: 'summon', at, level: Math.max(2, this.level - 3), kind: this.C.minion });
  }

  // ---------------------------------------------------------------------
  //  Giftspucke: Tropfen fliegen im Bogen, landen als grüne Pfützen, die kurz schaden und verdampfen
  // ---------------------------------------------------------------------
  _updateSpit(dt, player) {
    const S = this.C.spit;
    let dmg = 0;
    for (let i = this.globs.length - 1; i >= 0; i--) {
      const g = this.globs[i];
      g.t += dt / S.flight;
      if (g.t < 0) continue;
      const k = Math.min(1, g.t);
      g.m.position.lerpVectors(g.from, g.to, k);
      g.m.position.y += Math.sin(Math.PI * k) * 3.2;
      g.m.rotation.x += dt * 9;
      if (k < 1) continue;
      g.m.visible = false;
      this.globs.splice(i, 1);
      const pm = this.puddlePool.find((p) => !p.visible);
      if (pm) {
        pm.visible = true; pm.position.set(g.to.x, 0.06 + this.floorY, g.to.z); pm.scale.setScalar(0.2);
        this.puddles.push({ m: pm, at: g.to.clone(), life: S.puddleTime, tick: S.tick * 0.5 });
      }
      this.events.push({ type: 'splat', at: g.to.clone() });
      if (Math.hypot(player.position.x - g.to.x, player.position.z - g.to.z) < S.radius * 0.9) { dmg += this._dmg('spit'); this.hitUnblockable = true; }
    }
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      p.life -= dt;
      const age = S.puddleTime - p.life;
      const grow = Math.min(1, age * 6), fade = Math.min(1, p.life / 1.2);   // breitet sich aus, verdampft am Ende
      p.m.scale.setScalar(S.radius * grow * (0.45 + 0.55 * fade));
      p.m.children[0].material.opacity = 0.7 * fade; p.m.children[1].material.opacity = (0.55 + Math.sin(this.time * 6 + i) * 0.15) * fade;
      if (fade < 1 && Math.random() < dt * 8) this.events.push({ type: 'steam', at: p.at });
      p.tick -= dt;
      if (p.tick <= 0 && fade > 0.4) {
        p.tick = S.tick;
        if (Math.hypot(player.position.x - p.at.x, player.position.z - p.at.z) < S.radius * (0.45 + 0.55 * fade)) {
          dmg += this._dmg('puddle'); this.hitUnblockable = true;
        }
      }
      if (p.life <= 0) {
        p.m.visible = false; p.m.children.forEach((c) => { c.material.opacity = 0.7; });
        this.puddles.splice(i, 1);
      }
    }
    return dmg;
  }

  // ---------------------------------------------------------------------
  //  Phase 3: dunkler, Netzwand zieht sich zusammen
  // ---------------------------------------------------------------------
  _updateArena(dt, player) {
    const A = this.C.arena;
    const p3 = this.phase >= 3 && this.state !== 'dying' && !this.dead;
    this.gloom += ((p3 ? 1 : 0) - this.gloom) * Math.min(1, dt * 0.8);
    if (p3) this.arenaR = Math.max(A.shrinkTo, this.arenaR - ((A.radius - A.shrinkTo) / A.shrinkTime) * dt);
    const show = this.phase >= 3 ? (this.state === 'dying' ? Math.max(0, 1 - (this.dyingT - 3) / 1.5) : 1) : 0;
    this.wallMat.opacity += (show * 0.85 - this.wallMat.opacity) * Math.min(1, dt * 2);
    for (const w of this.wall) {
      w.visible = this.wallMat.opacity > 0.01;
      if (!w.visible) continue;
      const a = w.userData.a;
      w.position.set(this.center.x + Math.cos(a) * this.arenaR, 1.7, this.center.z + Math.sin(a) * this.arenaR);
      w.lookAt(this.center.x, 1.7, this.center.z);
    }
    // Figur bleibt innerhalb der Netzwand
    if (p3 && !player.fainted) {
      const off = player.position.clone().sub(this.center).setY(0);
      const lim = this.arenaR - 0.7;
      if (off.length() > lim) {
        player.position.x = this.center.x + off.x / off.length() * lim;
        player.position.z = this.center.z + off.z / off.length() * lim;
      }
    }
  }

  // ---------------------------------------------------------------------
  //  Besiegt: zusammenbrechen, Augen erlöschen nacheinander, zerfällt zu Staub und Lichtpunkten
  // ---------------------------------------------------------------------
  _startDying() {
    this.health = 0;
    this.state = 'dying';
    this.invulnerable = 99;
    this.dyingT = 0;
    this._clearTele();
    this.legOverrides = {};
    for (const g of this.globs) g.m.visible = false;
    this.globs.length = 0;
    this.eyesOut = 0;
    this.events.push({ type: 'dying', at: this.position.clone() });
  }

  _updateDying(dt) {
    const W = this.want;
    this.dyingT += dt;
    const t = this.dyingT;
    // zusammenbrechen: Körper sinkt, Beine knicken nach außen weg
    const c = clamp01(t / 0.9);
    W.crouch = 0.35 + ease(c) * 1.1;
    W.rear = -0.15 * c;
    W.jaw = t < 1.4 ? 0.6 + Math.sin(t * 14) * 0.3 * (1 - c) : Math.max(0, 0.6 - (t - 1.4));
    W.eye = 0;
    if (this.rig) {
      for (const L of this.rig.legs) {
        const tw = Math.sin(t * 17 + L.k * 2) * 0.25 * Math.max(0, 1 - t / 2);
        this.legOverrides[L.id] = this._local(L.home.x * (1 + 0.18 * c), 0.05 + Math.max(0, tw), L.home.z * (1 + 0.18 * c));
      }
    }
    // Augen erlöschen nacheinander
    while (this.eyesOut < EYE_ORDER.length && t >= 0.9 + this.eyesOut * 0.28) {
      const i = EYE_ORDER[this.eyesOut++];
      this.events.push({ type: 'eyeOut', at: this._eyePos(i), n: this.eyesOut });
    }
    // zerfallen: dunkler Staub + Lichtpunkte, Modell wird durchsichtig
    if (t > 3.2) {
      if (!this.fading) {
        this.fading = true;
        this.events.push({ type: 'dissolve', at: this.position.clone() });
        this.model.traverse((o) => {
          if (!o.isMesh) return;
          if (o.material?.userData?.isOutline) { o.visible = false; return; }
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) { m.transparent = true; m.depthWrite = false; }
        });
      }
      const f = clamp01((t - 3.2) / 1.6);
      this.model.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.opacity = 1 - f;
      });
      this.model.scale.set(1 + f * 0.08, 1 - f * 0.35, 1 + f * 0.08);
      const n = Math.round(dt * 90 * (1 - f * 0.5));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 3;
        this._emitDust(this.position.x + Math.cos(a) * r, 0.4 + Math.random() * 2, this.position.z + Math.sin(a) * r);
      }
      if (Math.random() < dt * 14) this.events.push({ type: 'motes', at: this.position.clone() });
      this.dustActive = true;
    }
    if (t >= 5.0 && !this.dead) {
      this.dead = true;
      this.mesh.visible = false;
    }
  }

  _eyePos(i) {
    const big = i < 2, s = i % 2 ? -1 : 1;
    return this._local(s * (big ? 0.33 : 0.4), 1.9, 2.3);
  }

  // =====================================================================
  //  Animation
  // =====================================================================
  _animate(dt, moving) {
    const p = this.pose, W = this.want, k = Math.min(1, dt * 9);
    for (const key in p) p[key] += (W[key] - p[key]) * (key === 'jaw' ? Math.min(1, dt * 18) : k);
    const breathe = Math.sin(this.time * 2.2) * 0.04;
    const P = this.P;

    // Körper: geduckt / aufgebäumt / seitlich lehnen; Füße bleiben dank IK am Boden
    this.model.position.y = -p.crouch * 0.55 + breathe;
    this.model.rotation.x = -p.rear * 0.5;
    this.model.rotation.z = p.lean;
    this.model.position.x = this.state === 'windup' ? Math.sin(this.time * 55) * 0.03 : 0;

    if (this.rig) {
      // Aufgebäumt: Vorderbeine drohend in die Luft
      const ov = { ...this.legOverrides };
      if (p.rear > 0.35 && this.state !== 'dying' && this.C.rearLegs !== false) {
        for (const [id, s] of [['L1', 1], ['R1', -1]]) {
          if (!ov[id]) ov[id] = this._local(s * (2.3 - p.rear * 0.4), 1.0 + p.rear * 2.6, 2.6 + p.rear * 0.6);
        }
      }
      this.rig.update(dt, { airborne: this.airborne, overrides: ov });
      if (this.rig.steps > 0 && this.state !== 'intro') this.events.push({ type: 'skitter', n: this.rig.steps });
      const hiss = this.state === 'roar' || (this.state === 'intro' && this.introFlags.hiss && p.jaw > 0.4);
      this.rig.setJaw(p.jaw + (hiss ? Math.sin(this.time * 40) * 0.12 : 0));
      this.rig.setHead(p.head);
      // Hinterleib: atmet; Phase 3 pulsiert er deutlich
      const pulse = this.phase >= 3 ? Math.max(0, Math.sin(this.time * 5)) * 0.06 : breathe * 0.5;
      this.rig.setAbdomen(pulse, Math.sin(this.time * 1.3) * 0.05 + p.rear * 0.25);
    }

    // Augen: Grundglühen je Phase + Ankündigung; beim Sterben erlöschen sie nacheinander
    const base = [1.5, 2.3, 3.1][this.phase - 1];
    this.eyeMats.forEach((m, i) => {
      if (!m) return;
      const out = this.state === 'dying' && EYE_ORDER.indexOf(i) < this.eyesOut;
      const target = out ? 0 : base + p.eye * 3;
      m.emissiveIntensity += (target - m.emissiveIntensity) * Math.min(1, dt * (out ? 6 : 12));
      if (out) m.color.lerp(_DARK, Math.min(1, dt * 6));
    });
    // Muster auf dem Hinterleib: Phase 3 pulsiert es rot
    if (this.glowMat) {
      const g = this.glowMat;
      if (this.state === 'dying') g.emissiveIntensity = Math.max(0, g.emissiveIntensity - dt * 1.5);
      else if (this.phase >= 3) {
        const s = 0.5 + 0.5 * Math.sin(this.time * 5);
        g.emissive.setRGB(1, 0.12 + 0.1 * s, 0.05); g.color.setRGB(0.9, 0.15, 0.08);
        g.emissiveIntensity = 0.8 + s * 2.2;
      } else g.emissiveIntensity = this.phase === 2 ? 1.4 : 1.0;
    }
    // Treffer: kurz aufhellen; Phasenwechsel: dunkelrot schimmern
    this.flash = Math.max(0, this.flash - dt);
    for (const m of this.bodyMats) {
      if (!m.emissive) continue;
      if (this.flash > 0) m.emissive.setRGB(0.3, 0.22, 0.3);
      else if (this.state === 'roar') m.emissive.setRGB(0.25 + Math.sin(this.time * 20) * 0.1, 0.03, 0.06);
      else m.emissive.setRGB(0, 0, 0);
    }
  }

  dispose() {
    this.scene.remove(this.mesh, this.thread, this.leapRing, this.leapFill, this.dustPoints, ...this.strips, ...this.wall, ...this.globPool, ...this.puddlePool);
    for (const t of [...this.rainTele, ...this.spitTele]) this.scene.remove(t.r, t.f);
  }
}

const _DARK = new THREE.Color(0x1a1014);
