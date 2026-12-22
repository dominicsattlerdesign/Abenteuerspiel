import * as THREE from 'three';
import { Boss, pick } from './Boss.js';
import { ICEBOSS } from '../data/iceboss.js';
import { lerpAngle } from './Player.js';
import { Models } from '../systems/Models.js';
import { glowTexture } from '../systems/World.js';

const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const tele = (color = 0xff4a3a) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const ICE_COLS = [0xd8f0fa, 0xa8d4ea, 0xffffff];
const SNOW_COLS = [0xffffff, 0xeef3f7, 0xd8e4ee];
const ROCK_COLS = [0x3a3f4a, 0x58606c, 0xa8d4ea];
const JOINTS = ['hips', 'leg_l', 'leg_r', 'shin_l', 'shin_r', 'torso', 'head', 'heart', 'arm_l', 'arm_r', 'fore_l', 'fore_r', 'fist_l', 'fist_r',
  'plate_1', 'plate_2', 'plate_3', 'plate_4'];
/** Haltung: Gelenkwinkel (rad), weich nachgeführt */
const POSE0 = { hipY: 0, lean: 0, bend: 0, twist: 0, headX: 0, headY: 0,
  lArmX: 0, lArmZ: 0, lForeX: 0, rArmX: 0, rArmZ: 0, rForeX: 0, lLegX: 0, lShinX: 0, rLegX: 0, rShinX: 0 };
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

/** Schneewand-Textur (Arena-Rand): wirbelnde, nach oben auslaufende Schneeschlieren */
function snowWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, 'rgba(240,248,255,0.05)'); base.addColorStop(0.5, 'rgba(232,242,250,0.45)'); base.addColorStop(1, 'rgba(220,234,246,0.85)');
  g.fillStyle = base; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 150; i++) {
    const y = Math.pow(Math.random(), 0.6) * 128, x = Math.random() * 256, w = 30 + Math.random() * 90;
    g.strokeStyle = `rgba(255,255,255,${(y / 128) * 0.7 + 0.2})`;
    g.lineWidth = 1.5 + Math.random() * 5;
    for (const o of [0, -256]) { g.beginPath(); g.moveTo(x + o, y); g.bezierCurveTo(x + o + w * 0.3, y - 6, x + o + w * 0.7, y + 6, x + o + w, y); g.stroke(); }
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

/** Kreis-Ankündigung (Rand + Füllung) */
function circleTele(scene, r, color = 0xff4a3a) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.28, r, 40), tele(color));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 40), tele(color));
  ring.rotation.x = fill.rotation.x = -Math.PI / 2;
  scene.add(ring, fill);
  return { r: ring, f: fill, pos: new THREE.Vector3(), rad: r };
}

/**
 * Gletscherherz, der Eiswächter – Boss der Frostzinnen. Nutzt den Kampf-Rahmen aus Boss.js (Phasen, Betäubungsleiste,
 * Helfer, Ankündigungen) mit eigenem Modell, eigenen Angriffen, Intro (bricht aus der Eiswand im Tempelportal) und
 * Zerfall in Eis und Fels.
 *
 * Modell: assets/models/gletscherherz.glb (blender/build_ice_golem.py) – steife Fels- und Eisbrocken in einer
 * Gelenk-Hierarchie (hips → Beine, torso → Kopf, Herz, Eisplatten, Arme → Unterarme → Fäuste); hier per Winkel bewegt.
 *
 * Zusätzliche Zustände (über this.attack in 'action'): 'stuck' – die Faust steckt nach dem Schlag im Boden fest:
 * Betäubungsleiste füllt sich schneller; voll → Eisplatten brechen ab, er sinkt auf ein Knie ('broken').
 */
export class IceBoss extends Boss {
  constructor(scene, center, level, opts = {}) {
    super(scene, center, level, { ...opts, cfg: ICEBOSS });
    this.def.puff = [0xd8f0fa, 0xa8d4ea, 0x58606c, 0xffffff];
    this.def.brittle = { ...this.C.brittle, stun: 1.3 };
    this.def.iceShell = { guard: 0, stunFill: 1 };
    this.arena = opts.arena || null;
    this.fx = opts.fx || null;            // Effects (Splitter, Schnee)
    this.cold = opts.cold || null;        // Kälte-System (Eisboden über cold.patches)      // Säulen (src/systems/IceArena.js)
    this.iceWall = opts.wall || null;     // Eiswand im Tempelportal (bricht im Intro)
    this.platesUp = [true, true, true, true];
    this.plateGrow = [1, 1, 1, 1];
    this.regrowT = this.C.plates.regrow;
    this.shellUp = true;
    // Startpunkt: im Portal hinter der Eiswand (Norden), Blick in die Arena
    this.portal = new THREE.Vector3(center.x, 0, center.z - 19.2);
    this.fightStart = new THREE.Vector3(center.x, 0, center.z - 6.5);
    this.position.copy(this.introShort ? this.fightStart : this.portal);
    this.facing = 0;
    this.untargetable = true;
    this.walkPh = 0; this.stepSide = 0;
    this.stormT = 0; this.stormCd = 6;
    this.patches = [];
    this.waves = [];
    this.spikeRows = [];
    this.blocks = [];
    this.boulders = [];
    this.parts = [];
    this.hold = null;       // Eisblock in der Hand
  }

  // =====================================================================
  //  Modell
  // =====================================================================
  _build() {
    super._build();
    this.thread.visible = false;
    this.glowMats = [];
    for (const m of [...this.bodyMats]) {
      if (/^glow/.test(m.name || '')) { this.bodyMats.splice(this.bodyMats.indexOf(m), 1); this.glowMats.push(m); m.userData.g0 = m.emissiveIntensity || 2.4; }
    }
    this.heartMat = this.glowMats.find((m) => /Heart/.test(m.name)) || null;
    this.eyeMat = this.glowMats.find((m) => /Eye/.test(m.name)) || null;
    // Gelenke
    this.J = {};
    this.model.traverse((o) => { if (JOINTS.includes(o.name) && !this.J[o.name]) this.J[o.name] = o; });
    this.hipRest = this.J.hips ? this.J.hips.position.y : 0;
    // Herz schimmert durch die Eisplatten: Platten leicht durchsichtig, davor ein weicher Lichthof (pulsiert mit dem Herz)
    for (let i = 1; i <= 4; i++) {
      this.J[`plate_${i}`]?.traverse((o) => {
        if (!o.isMesh || /^glow/.test(o.material.name || '')) return;
        o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.72;
      });
    }
    if (this.J.heart) {
      this.heartGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x6fd0ff, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
      this.heartGlow.position.copy(this.J.heart.position).add(new THREE.Vector3(0, 0, 0.45));   // vor den Platten (das Herz dreht sich)
      this.heartGlow.scale.setScalar(2.6);
      this.J.heart.parent.add(this.heartGlow);
    }
    this.pose = { ...this.pose, ...POSE0 };
    this.want = { ...this.want, ...POSE0 };
    this.g = { ...POSE0 };
    this.gw = { ...POSE0 };

    // --- Ankündigungen ---
    this.slamTele = [circleTele(this.scene, this.C.slam.radius), circleTele(this.scene, this.C.double.radius)];
    const sl = this.C.spikes;
    const sg = new THREE.PlaneGeometry(sl.width, sl.length); sg.rotateX(-Math.PI / 2); sg.translate(0, 0, sl.length / 2);
    this.spikeTele = new THREE.Mesh(sg, tele());
    this.scene.add(this.spikeTele);
    this.throwTele = circleTele(this.scene, this.C.throw.radius);
    const B = this.C.breath;
    const fan = new THREE.CircleGeometry(B.range, 40, -Math.PI / 2 - B.arc / 2, B.arc); fan.rotateX(-Math.PI / 2);
    this.breathTele = new THREE.Mesh(fan, tele());
    this.breathTele.position.y = 0.08 + this.floorY;
    this.mesh.add(this.breathTele);
    this.avaTele = Array.from({ length: 7 }, () => circleTele(this.scene, this.C.avalanche.radius));
    const N = this.C.nova;
    this.novaTele = new THREE.Mesh(new THREE.RingGeometry(N.inner, N.outer, 64), tele());
    this.novaFill = new THREE.Mesh(new THREE.RingGeometry(N.inner, N.inner + 0.1, 64), tele());
    this.novaSafe = new THREE.Mesh(new THREE.RingGeometry(N.inner - 0.12, N.inner, 64), tele(0x9fe8ff));
    for (const m of [this.novaTele, this.novaFill, this.novaSafe]) { m.rotation.x = -Math.PI / 2; this.scene.add(m); }
    // Schockwellen: flache Ringe, die nach außen rollen
    this.waveMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    this.waveGeo = new THREE.RingGeometry(0.82, 1, 56); this.waveGeo.rotateX(-Math.PI / 2);
    // Eisspitzen, Eisblöcke, Lawinenbrocken (aus gletscherarena.glb; ohne Modell einfache Formen)
    this.spikePool = Array.from({ length: 16 }, () => this._piece('eisspitze', () => new THREE.ConeGeometry(0.45, 2.6, 5).translate(0, 1.3, 0), 0xa8d4ea));
    this.blockPool = Array.from({ length: 2 }, () => this._piece('eisblock', () => new THREE.IcosahedronGeometry(0.9, 0), 0x9fcde8));
    this.boulderPool = Array.from({ length: 7 }, () => this._piece('lawine', () => new THREE.IcosahedronGeometry(0.7, 0), 0xeef3f7));
    // Schneesturm-Rand der Arena
    this.wallMat.map = snowWallTexture();
    this.wallMat.color.setHex(0xffffff);
    this.wallMat.needsUpdate = true;
    for (const w of this.wall) w.scale.set(1.05, 1.6, 1);
    this.dustPoints.material.uniforms.color.value.setHex(0xe8f2fa);
    // Eisboden (Phase 2): glatte Flächen
    this.patchMat = new THREE.MeshBasicMaterial({ color: 0x9fd6f2, transparent: true, opacity: 0, depthWrite: false });
    this.patchGeo = new THREE.CircleGeometry(1, 28); this.patchGeo.rotateX(-Math.PI / 2);
  }

  /** Teil aus gletscherarena.glb als eigenes Objekt (unsichtbar im Pool) */
  _piece(name, geo, color) {
    let g = null;
    const m = Models.create('gletscherarena');
    const part = m?.object.getObjectByName(name);
    if (part) {
      part.parent.remove(part); part.position.set(0, 0, 0);
      g = new THREE.Group(); g.add(part); g.scale.setScalar(m.fit || 1);
      part.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    } else {
      g = new THREE.Mesh(geo(), new THREE.MeshLambertMaterial({ color, flatShading: true }));
    }
    g.visible = false;
    this.scene.add(g);
    return g;
  }

  /** Punkt im Boss-Raum (x seitlich, z vorne) → Welt (Boden) */
  _at(x, z, out = new THREE.Vector3()) { return this._local(x, 0, z, out).setY(0); }

  // =====================================================================
  //  Schaden, Platten, Betäubung
  // =====================================================================
  get plateCount() { return this.platesUp.filter(Boolean).length; }

  addStun(fill) {
    const stuck = this.state === 'action' && this.attack === 'stuck';
    const ok = super.addStun(fill * (stuck ? this.C.stuckStun : 1));
    if (ok) {
      this._clearIceTele();
      this.hold = null;
      this.blockPool.forEach((b) => { if (!this.blocks.some((x) => x.m === b)) b.visible = false; });
      this.events.push({ type: 'golemRoar', small: true });
      if (this.plateCount > 0) this._breakPlates();
    }
    return ok;
  }

  _breakPlates() {
    for (let i = 0; i < 4; i++) {
      if (!this.platesUp[i]) continue;
      this.platesUp[i] = false;
      const p = this.J[`plate_${i + 1}`];
      if (p) { const c = p.clone(); p.parent.add(c); c.position.copy(p.position); p.visible = false; this._fling(c, 4, true); }
    }
    this.shellUp = false;
    this.regrowT = this.C.plates.regrow;
    const at = this._heartPos();
    this.fx?.shatter(at, 40, ICE_COLS, 1.6);
    this.events.push({ type: 'plates' });
  }

  _heartPos(out = new THREE.Vector3()) {
    const h = this.J.heart;
    if (!h) return this._local(0, 7, 2.4, out);
    return h.getWorldPosition(out);
  }

  // =====================================================================
  //  Verhalten
  // =====================================================================
  update(dt, player, world, camera) {
    this._dt = dt;
    this.player = player;
    const dmg = super.update(dt, player, world, camera);
    this.thread.visible = false;
    this.untargetable = this.state === 'intro';
    if (this.untargetable) this.invulnerable = Math.max(this.invulnerable, 0.1);
    // Platten: Schadensminderung; ab Phase 2 wachsen sie nach
    this.def.iceShell.guard = this.C.plates.reduce * this.plateCount;
    this.shellUp = this.plateCount > 0;
    if (this.phase >= 2 && this.state !== 'dying' && this.state !== 'broken' && this.plateCount < 4) {
      this.regrowT -= dt;
      if (this.regrowT <= 0) {
        this.regrowT = this.C.plates.regrow;
        const i = this.platesUp.indexOf(false);
        this.platesUp[i] = true; this.plateGrow[i] = 0;
        const p = this.J[`plate_${i + 1}`];
        if (p) { p.visible = true; p.scale.setScalar(0.01); }
        this.events.push({ type: 'regrow' });
      }
    }
    for (let i = 0; i < 4; i++) {
      if (this.plateGrow[i] >= 1) continue;
      this.plateGrow[i] = Math.min(1, this.plateGrow[i] + dt / 1.6);
      const p = this.J[`plate_${i + 1}`];
      if (p) p.scale.setScalar(Math.max(0.01, ease(this.plateGrow[i])));
      if (Math.random() < dt * 10) this.fx?.shatter(this._heartPos(), 2, ICE_COLS, 0.3);
    }
    return dmg + this._updateIce(dt, player);
  }

  // ---------------------------------------------------------------------
  //  Intro: das Portal bebt, die Eiswand zerspringt, er stapft heraus, brüllt – eine Schneewelle rollt über die Arena
  // ---------------------------------------------------------------------
  _updateIntro(dt, to) {
    const F = this.introFlags, W = this.gw;
    this.introT += dt;
    const t = this.introT, S = this.introShort;
    const T = S ? { burst: 0.15, out: 0.2, walk: 0.25, roar: 0.45, wave: 0.95, name: 1.2 }
      : { burst: 1.7, out: 1.9, walk: 5.0, roar: 5.2, wave: 5.9, name: 6.6 };
    this.facing = 0;
    if (t < T.burst) {
      // Portal bebt, Eiswand zittert, Risse (Eissplitter rieseln)
      this.mesh.visible = false;
      if (this.iceWall) this.iceWall.position.x = (this.iceWall.userData.x0 ??= this.iceWall.position.x) + Math.sin(t * 60) * 0.06 * clamp01(t);
      if ((F.q || 0) <= t * 3) { F.q = Math.floor(t * 3) + 1; this.events.push({ type: 'quake', k: clamp01(t / T.burst) }); }
      if (Math.random() < dt * 8) this.fx?.shatter({ x: this.portal.x + (Math.random() - 0.5) * 6, y: 2 + Math.random() * 5, z: this.portal.z + 1 }, 3, ICE_COLS, 0.5);
    } else if (!F.burst) {
      F.burst = true;
      this.mesh.visible = true;
      if (this.iceWall) this.iceWall.visible = false;
      const at = { x: this.portal.x, y: 4, z: this.portal.z + 1.2 };
      this.fx?.shatter(at, 70, ICE_COLS, 2.2);
      this.fx?.dust({ x: at.x, y: 0, z: at.z + 1 }, 40, { colors: SNOW_COLS });
      this.events.push({ type: 'wallBreak', at: new THREE.Vector3(at.x, 0, at.z) });
      for (let i = 0; i < 6; i++) this._flingBlock(at);
    }
    if (t >= T.out) {
      // herausstapfen
      const k = clamp01((t - T.out) / Math.max(0.01, T.walk - T.out));
      this.position.lerpVectors(this.portal, this.fightStart, S ? 1 : k);
      if (k < 1 && !S) { this.walkPh += dt * 3.2; this._walkPose(1); }
    }
    if (t >= T.roar) {
      const r = clamp01((t - T.roar) / (S ? 1.2 : 2.2)), up = Math.sin(r * Math.PI);
      W.lArmX = W.rArmX = -2.4 * up; W.lArmZ = 0.5 * up; W.rArmZ = -0.5 * up; W.headX = -0.4 * up; W.bend = -0.2 * up;
      if (!F.roar) { F.roar = true; this.events.push({ type: 'golemRoar', big: true }); }
    }
    if (t >= T.wave && !F.wave) {
      F.wave = true;
      // Schneewelle über die ganze Arena (ohne Schaden)
      this.waves.push({ at: this.position.clone(), r: 1, max: 17, speed: 15, hit: true, snow: true, mesh: this._waveMesh(0xffffff) });
      this.events.push({ type: 'bossLand', at: this.position.clone(), radius: 6, big: true });
      this.fx?.dust({ x: this.position.x, y: 0, z: this.position.z }, 60, { colors: SNOW_COLS });
    }
    if (t >= T.name && !F.name) { F.name = true; this.events.push({ type: 'introName' }); }
    if (t >= this.introDur) this._endIntro();
  }

  skipIntro() {
    if (this.state !== 'intro') return;
    this.mesh.visible = true;
    if (this.iceWall) this.iceWall.visible = false;
    this.position.copy(this.fightStart);
    const F = this.introFlags;
    if (!F.name) { F.name = true; this.events.push({ type: 'introName' }); }
    this.introFlags.landed = true;
    this._endIntro();
  }

  _endIntro() {
    this.state = 'move'; this.invulnerable = 0; this.attackCd = 1.4; this.jumpY = 0;
    this.events.push({ type: 'introEnd' });
  }

  // ---------------------------------------------------------------------
  //  Angriffe wählen und ankündigen
  // ---------------------------------------------------------------------
  _chooseAttack(player, dist) {
    const P = this.P, C = this.C;
    const w = { ...P.attacks };
    if (dist > C.slam.reach + C.slam.radius + 2.5) { w.slam = (w.slam || 0) * 0.25; w.double = (w.double || 0) * 0.25; }
    if (dist < 4.5) { w.throw = (w.throw || 0) * 0.3; w.spikes = (w.spikes || 0) * 0.5; }
    if (this.minions.alive.length >= P.maxMinions || !P.summon) w.summon = 0;
    if (this.stormT > 0 || this.stormCd > 0) w.storm = 0;
    if (!P.avalanche) w.avalanche = 0;
    if (this.attack && w[this.attack]) w[this.attack] *= ['summon', 'storm', 'nova'].includes(this.attack) ? 0 : 0.4;
    const a = pick(w) || 'slam';
    this.attack = a;
    this.state = 'windup';
    this.stateTimer = this.windupTime = C.windup[a] * P.windup;
    this.sideS = this._playerSide(player);
    if (a === 'slam') this._placeSlam(0, this.sideS, C.slam.reach, C.slam.radius);
    else if (a === 'double') { this._placeSlam(0, 1, C.double.reach, C.double.radius, C.double.side); this._placeSlam(1, -1, C.double.reach, C.double.radius, C.double.side); }
    else if (a === 'throw') {
      const d = Math.min(C.throw.max, Math.max(C.throw.min, dist));
      const dir = _v.set(player.position.x - this.position.x, 0, player.position.z - this.position.z).normalize();
      this.throwTele.pos.copy(this.position).addScaledVector(dir, d).setY(0);
      this._clampArena(this.throwTele.pos);
      this._placeCircle(this.throwTele);
      this.hold = this.blockPool.find((b) => !b.visible) || null;
      if (this.hold) this.hold.visible = true;
    } else if (a === 'spikes') this.spikeDir = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
    else if (a === 'avalanche') {
      const n = P.avalanche;
      for (let i = 0; i < n; i++) {
        const t = this.avaTele[i];
        if (i === 0) t.pos.set(player.position.x, 0, player.position.z);
        else { const an = Math.random() * Math.PI * 2, r = 2 + Math.random() * 10; t.pos.set(this.center.x + Math.cos(an) * r, 0, this.center.z + Math.sin(an) * r); }
        this._clampArena(t.pos);
        this._placeCircle(t);
      }
      this.avaCount = n;
    } else if (a === 'nova') {
      for (const m of [this.novaTele, this.novaFill, this.novaSafe]) m.position.set(this.position.x, 0.09 + this.floorY, this.position.z);
    }
    this.events.push({ type: 'telegraph', attack: a });
  }

  _playerSide(player) {
    const d = _v.copy(player.position).sub(this.position);
    return d.x * Math.cos(this.facing) - d.z * Math.sin(this.facing) >= 0 ? 1 : -1;
  }

  /** Faustschlag-Kreis: vor ihm, auf der Seite der Figur (s = +1 links/−1 rechts im Boss-Raum) */
  _placeSlam(i, s, reach, radius, side = 2.2) {
    const t = this.slamTele[i];
    this._at(s * side, reach, t.pos);
    t.side = s;
    this._placeCircle(t);
  }

  _placeCircle(t) {
    t.r.position.set(t.pos.x, 0.09 + this.floorY, t.pos.z);
    t.f.position.set(t.pos.x, 0.085 + this.floorY, t.pos.z);
  }

  _clampArena(p) {
    const off = _v2.copy(p).sub(this.center).setY(0);
    const lim = this.arenaR - 1.2;
    if (off.length() > lim) p.copy(this.center).addScaledVector(off.normalize(), lim);
    return p;
  }

  /** Körpersprache während der Ankündigung */
  _windupPose() {
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime, W = this.gw, a = this.attack, dt = this._dt || 0.016;
    const pl = this.player, e = ease(k);
    const toP = pl ? Math.atan2(pl.position.x - this.position.x, pl.position.z - this.position.z) : this.facing;
    if (['throw', 'breath', 'spikes'].includes(a) && k < 0.6) this.facing = lerpAngle(this.facing, toP, Math.min(1, dt * 2.5));
    if (a === 'spikes' && k < 0.6) this.spikeDir = lerpAngle(this.spikeDir, toP, Math.min(1, dt * 4));
    this.heartBoost = k * 0.6;
    if (a === 'slam' || a === 'double') {
      const both = a === 'double', s = this.sideS;
      for (const [sx, L] of [[1, 'l'], [-1, 'r']]) {
        if (!both && sx !== s) continue;
        W[`${L}ArmX`] = -2.6 * e; W[`${L}ForeX`] = -0.7 * e; W[`${L}ArmZ`] = sx * 0.25 * e;
      }
      W.bend = -0.22 * e; W.twist = both ? 0 : s * 0.25 * e; W.headX = -0.15 * e;
    } else if (a === 'spikes') {
      W.lArmX = W.rArmX = -2.7 * e; W.lForeX = W.rForeX = -0.5 * e; W.bend = -0.25 * e; W.headX = -0.2 * e;
    } else if (a === 'throw') {
      const L = this.sideS > 0 ? 'l' : 'r';
      W[`${L}ArmX`] = -2.9 * e; W[`${L}ForeX`] = -0.9 * e; W.twist = this.sideS * 0.4 * e; W.bend = -0.15 * e;
      if (this.hold) {
        const s = Math.min(1, k * 2.5);
        this.hold.visible = true; this.hold.scale.setScalar(Math.max(0.05, s) * (this.hold.userData.s0 ??= this.hold.scale.x || 1));
        this._fistPos(this.sideS, this.hold.position); this.hold.position.y += 1.4;
        this.hold.rotation.y += dt * 2;
        if (Math.random() < dt * 10) this.fx?.shatter(this.hold.position, 2, ICE_COLS, 0.3);
      }
    } else if (a === 'breath') {
      W.headX = -0.45 * e; W.bend = -0.3 * e; W.lArmZ = 0.55 * e; W.rArmZ = -0.55 * e; W.lArmX = W.rArmX = -0.4 * e;
      if (Math.random() < dt * 12) this._breathPuff(0.4);
    } else if (a === 'summon' || a === 'storm' || a === 'avalanche') {
      W.lArmX = W.rArmX = -2.5 * e; W.lArmZ = 0.45 * e; W.rArmZ = -0.45 * e; W.headX = -0.45 * e; W.bend = -0.25 * e;
      if (a !== 'summon' && Math.random() < dt * 14) this.fx?.dust(this._ringPos(9), 3, { colors: SNOW_COLS });
      if (a === 'summon' && Math.random() < dt * 8) this.fx?.dust(this._ringPos(9), 3, { colors: ICE_COLS });
    } else if (a === 'nova') {
      // zusammenkauern, Herz gleißt
      W.hipY = -0.8 * e; W.bend = 0.35 * e; W.lArmX = W.rArmX = -0.9 * e; W.lArmZ = -0.35 * e; W.rArmZ = 0.35 * e;
      W.lForeX = W.rForeX = -1.2 * e; W.headX = 0.3 * e;
      this.heartBoost = 0.5 + k * 3;
      if (Math.random() < dt * 20) this.fx?.shatter(this._heartPos(), 2, [0x9fe8ff, 0xffffff], 0.5);
    }
  }

  _animateTele() {
    const k = 1 - Math.max(0, this.stateTimer) / this.windupTime, a = this.attack;
    const circ = (t) => { t.r.material.opacity = 0.5 + k * 0.4; t.f.material.opacity = 0.12 + k * 0.28; t.f.scale.setScalar(0.12 + k * 0.88); };
    if (a === 'slam') circ(this.slamTele[0]);
    if (a === 'double') { circ(this.slamTele[0]); circ(this.slamTele[1]); }
    if (a === 'throw') circ(this.throwTele);
    if (a === 'avalanche') for (let i = 0; i < this.avaCount; i++) circ(this.avaTele[i]);
    if (a === 'spikes') {
      const s = this.spikeTele;
      s.position.copy(this.position).setY(0.08 + this.floorY);
      s.position.x += Math.sin(this.spikeDir) * 2.5; s.position.z += Math.cos(this.spikeDir) * 2.5;
      s.rotation.y = this.spikeDir;
      s.material.opacity = 0.15 + k * 0.45; s.scale.set(1, 1, 0.2 + k * 0.8);
    }
    if (a === 'breath') { this.breathTele.material.opacity = 0.15 + k * 0.42; this.breathTele.scale.setScalar(0.3 + k * 0.7); }
    if (a === 'nova') {
      this.novaTele.material.opacity = 0.18 + k * 0.3;
      this.novaSafe.material.opacity = 0.6;
      const r = this.C.nova, rr = r.inner + (r.outer - r.inner) * k;
      this.novaFill.geometry.dispose();
      this.novaFill.geometry = new THREE.RingGeometry(r.inner, Math.max(r.inner + 0.05, rr), 64);
      this.novaFill.material.opacity = 0.3 + k * 0.2;
    }
  }

  _clearIceTele() {
    for (const t of [...this.slamTele, this.throwTele, ...this.avaTele]) t.r.material.opacity = t.f.material.opacity = 0;
    for (const m of [this.spikeTele, this.breathTele, this.novaTele, this.novaFill, this.novaSafe]) if (m) m.material.opacity = 0;
  }

  _clearTele() {
    super._clearTele();
    if (this.slamTele) this._clearIceTele();
  }

  // ---------------------------------------------------------------------
  //  Angriffe ausführen
  // ---------------------------------------------------------------------
  _release(player) {
    const a = this.attack, P = this.P;
    this._clearIceTele();
    this.state = 'action'; this.actT = 0; this.hitDone = false; this.ticks = 0;
    if (a === 'slam' || a === 'double') {
      for (const t of a === 'double' ? this.slamTele : [this.slamTele[0]]) { t.r.material.opacity = 0.85; t.f.material.opacity = 0.35; t.f.scale.setScalar(1); }
      this.events.push({ type: 'lunge' });
      return 0;
    }
    if (a === 'spikes') { this.events.push({ type: 'lunge' }); return 0; }
    if (a === 'throw') {
      if (this.hold) {
        const from = this.hold.position.clone();
        this.blocks.push({ m: this.hold, from, to: this.throwTele.pos.clone(), t: 0 });
        this.hold = null;
      }
      this.throwTele.r.material.opacity = 0.85; this.throwTele.f.material.opacity = 0.3;
      this.events.push({ type: 'golemThrow' });
      this._recover(0.6, 0.4);
      this.throwShown = true;
      return 0;
    }
    if (a === 'breath') { this.breathBlocked = new Set(); this.events.push({ type: 'golemBreath' }); return 0; }
    if (a === 'summon') {
      this._summon(P.summon);
      this.events.push({ type: 'golemRoar' });
      this._recover(0.6, 0.6);
      return 0;
    }
    if (a === 'storm') {
      this.stormT = this.C.storm.time;
      this.stormCd = this.C.storm.every[0] + Math.random() * (this.C.storm.every[1] - this.C.storm.every[0]);
      this._freezeFloor();
      this.events.push({ type: 'golemStorm' }, { type: 'golemRoar' });
      this._recover(0.6, 0.5);
      return 0;
    }
    if (a === 'avalanche') {
      for (let i = 0; i < this.avaCount; i++) {
        const m = this.boulderPool[i];
        const at = this.avaTele[i].pos.clone();
        m.visible = true; m.position.set(at.x, 16, at.z);
        this.boulders.push({ m, at, t: -i * 0.08, tele: this.avaTele[i] });
        this.avaTele[i].r.material.opacity = 0.85; this.avaTele[i].f.material.opacity = 0.35;
      }
      this.events.push({ type: 'golemAvalanche' });
      this._recover(0.7, 0.6);
      return 0;
    }
    if (a === 'nova') {
      const N = this.C.nova, d = Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z);
      const at = this._heartPos();
      this.fx?.shatter(at, 60, [0x9fe8ff, 0xffffff, 0x6fd0ff], 2.6);
      this.waves.push({ at: this.position.clone(), r: N.inner, max: N.outer + 0.5, speed: 26, hit: true, nova: true, mesh: this._waveMesh(0x9fe8ff) });
      this.events.push({ type: 'golemNova' });
      this.hitUnblockable = true;
      this._recover(0.9, 0.7);
      return d > N.inner - 0.2 && d < N.outer + 0.3 && !player.isDodging ? this._dmg('nova') : 0;
    }
    this._recover(0.4, 0.4);
    return 0;
  }

  _updateAction(dt, player) {
    const a = this.attack, W = this.gw;
    this.actT += dt;
    if (a === 'slam' || a === 'double') {
      const S = this.C.slam, k = clamp01(this.actT / S.strike), e = ease(k);
      const both = a === 'double';
      for (const [sx, L] of [[1, 'l'], [-1, 'r']]) {
        if (!both && sx !== this.sideS) continue;
        W[`${L}ArmX`] = -2.6 + 1.85 * e; W[`${L}ForeX`] = -0.7 + 0.55 * e; W[`${L}ArmZ`] = sx * (0.25 - 0.4 * e);
      }
      W.bend = -0.22 + 0.62 * e; W.hipY = -0.5 * e; W.twist = both ? 0 : this.sideS * (0.25 - 0.1 * e); W.headX = 0.15 * e;
      this._snap = true;
      if (k < 1 || this.hitDone) return 0;
      this.hitDone = true;
      let dmg = 0;
      for (const t of both ? this.slamTele : [this.slamTele[0]]) {
        const r = both ? this.C.double.radius : S.radius;
        this.events.push({ type: 'golemSlam', at: t.pos.clone(), radius: r });
        this.fx?.shatter({ x: t.pos.x, y: 0.8, z: t.pos.z }, 26, ICE_COLS, 1.4);
        this.arena?.hitNear(t.pos, r + 0.5, 2);
        this.waves.push({ at: t.pos.clone(), r: r * 0.6, max: S.wave, speed: S.wave / S.waveTime, hit: false, mesh: this._waveMesh(0xdff4ff) });
        if (Math.hypot(player.position.x - t.pos.x, player.position.z - t.pos.z) < r + 0.3) dmg = this._dmg(both ? 'double' : 'slam');
        t.r.material.opacity = t.f.material.opacity = 0;
      }
      this.hitUnblockable = true;
      // Faust bleibt manchmal stecken (Phase 1 öfter)
      if (!both && Math.random() < S.stuckChance[this.phase - 1]) {
        this.attack = 'stuck'; this.actT = 0;
        this.events.push({ type: 'stuck' });
      } else this._recover(both ? 1.0 : 0.8, 0.5);
      return dmg;
    }
    if (a === 'stuck') {
      // zerrt an der Faust: Oberkörper ruckt, Eis knackt; danach reißt er sie heraus
      const T = this.C.slam.stuck, L = this.sideS > 0 ? 'l' : 'r';
      W[`${L}ArmX`] = -0.75; W[`${L}ForeX`] = -0.15; W[`${L}ArmZ`] = -this.sideS * 0.15;
      W.bend = 0.4 + Math.sin(this.actT * 9) * 0.05; W.hipY = -0.55; W.twist = this.sideS * (0.15 + Math.sin(this.actT * 7) * 0.12);
      W.headX = 0.1 + Math.sin(this.actT * 5) * 0.08;
      this.heartBoost = 1.2;
      if (Math.random() < dt * 4) { this.fx?.shatter({ x: this.slamTele[0].pos.x, y: 0.4, z: this.slamTele[0].pos.z }, 4, ICE_COLS, 0.6); this.events.push({ type: 'quake', k: 0.2 }); }
      if (this.actT >= T) {
        this.fx?.shatter({ x: this.slamTele[0].pos.x, y: 0.6, z: this.slamTele[0].pos.z }, 24, ICE_COLS, 1.2);
        this.events.push({ type: 'golemFree' });
        this._recover(0.6, 0.3);
      }
      return 0;
    }
    if (a === 'spikes') {
      // beide Fäuste krachen vor ihm auf, dann brechen Eisspitzen der Reihe nach aus dem Boden
      const k = clamp01(this.actT / 0.3), e = ease(k), Sp = this.C.spikes;
      W.lArmX = W.rArmX = -2.7 + 1.95 * e; W.lForeX = W.rForeX = -0.5 + 0.35 * e; W.bend = -0.25 + 0.6 * e; W.hipY = -0.4 * e;
      this._snap = true;
      if (k >= 1 && !this.rowStarted) {
        this.rowStarted = true;
        const dir = new THREE.Vector3(Math.sin(this.spikeDir), 0, Math.cos(this.spikeDir));
        this.spikeRows.push({ from: this.position.clone().addScaledVector(dir, 2.5).setY(0), dir, d: 0, next: 0, hit: false, out: [] });
        this.events.push({ type: 'golemSlam', at: this.position.clone().addScaledVector(dir, 3), radius: 2, small: true });
      }
      if (this.actT >= 0.3 + Sp.length / Sp.speed * 0.6) { this.rowStarted = false; this._recover(0.6, 0.4); }
      return 0;
    }
    if (a === 'breath') {
      // eisiger Atem: Kälte und langsamer; hinter einer Säule ist man sicher
      const B = this.C.breath;
      W.headX = 0.15; W.bend = 0.2; W.lArmZ = 0.4; W.rArmZ = -0.4; W.lArmX = W.rArmX = -0.3;
      this.breathTele.material.opacity = 0.2;
      for (let i = 0; i < 3; i++) this._breathPuff(1);
      let dmg = 0;
      this.ticks -= dt;
      if (this.ticks <= 0) {
        this.ticks = B.tick;
        const to = _v.copy(player.position).sub(this.position).setY(0);
        const fwd = _v2.set(Math.sin(this.facing), 0, Math.cos(this.facing));
        if (to.length() < B.range + 0.3 && fwd.angleTo(to) < B.arc / 2 + 0.05 && !player.isDodging) {
          const head = this._local(0, 0, 3.0);
          const cover = this.arena?.blocks(head, player.position);
          if (cover) { this.breathBlocked.add(cover); if (Math.random() < 0.5) this.fx?.shatter({ x: cover.x, y: 2, z: cover.z }, 3, ICE_COLS, 0.5); }
          else { dmg = this._dmg('breath'); this.hitCold = B.cold; this.hitSlow = B.slow; this.hitUnblockable = true; }
        }
      }
      if (this.actT >= B.time) {
        for (const p of this.breathBlocked) this.arena?.damage(p, 1);
        this._recover(0.6, 0.5);
      }
      return dmg;
    }
    this._recover(0.4, 0.4);
    return 0;
  }

  /** Atemwolke aus dem Kopf (k = Stärke) */
  _breathPuff(k) {
    if (!this.fx) return;
    const head = this.J.head ? this.J.head.getWorldPosition(_v) : this._local(0, 9, 2.5, _v);
    const f = this.facing, B = this.C.breath;
    const fx = Math.sin(f), fz = Math.cos(f);
    const sp = (Math.random() - 0.5) * B.arc * (k > 0.5 ? 1 : 0.3), dx = Math.sin(f + sp), dz = Math.cos(f + sp);
    const s = k > 0.5 ? 9 + Math.random() * 4 : 2;
    const life = k > 0.5 ? B.range / s : 0.6;
    this.fx._emit(head.x + fx * 1.4, head.y - 0.4, head.z + fz * 1.4, { life, vx: dx * s, vy: -(head.y - 0.5) / life * (k > 0.5 ? 1 : 0.3),
      vz: dz * s, size: (0.7 + Math.random() * 0.6) * (k > 0.5 ? 1.4 : 0.6), color: Math.random() < 0.5 ? 0xd8f0ff : 0x9fd4f2, drag: 0.3 });
  }

  _fistPos(s, out = new THREE.Vector3()) {
    const f = this.J[s > 0 ? 'fist_l' : 'fist_r'];
    if (!f) return this._local(s * 4, 1.5, 1.5, out);
    return f.getWorldPosition(out);
  }

  _ringPos(r) {
    const a = Math.random() * Math.PI * 2, d = r * Math.sqrt(Math.random());
    return new THREE.Vector3(this.center.x + Math.cos(a) * d, 0, this.center.z + Math.sin(a) * d);
  }

  _waveMesh(color) {
    const m = new THREE.Mesh(this.waveGeo, this.waveMat.clone());
    m.material.color.setHex(color);
    this.scene.add(m);
    return m;
  }

  /** Splitterlinge aus dem Eis am Arenarand */
  _summon(n) {
    const free = Math.max(0, this.P.maxMinions - this.minions.alive.length);
    const count = Math.min(n, free), at = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.min(10, this.arenaR - 2);
      const p = new THREE.Vector3(this.center.x + Math.cos(a) * r, 0, this.center.z + Math.sin(a) * r);
      at.push(p);
      this.fx?.shatter({ x: p.x, y: 0.5, z: p.z }, 14, ICE_COLS, 1);
    }
    if (count) this.events.push({ type: 'summon', at, level: Math.max(2, this.level - 3), kind: this.C.minion });
  }

  /** Phase 2: Eisboden – glatte Flächen in der Arena (Cold.slipAt liest sie über game.cold.patches) */
  _freezeFloor() {
    const S = this.C.storm, cold = this.cold;
    for (let i = 0; i < S.patches; i++) {
      const p = this._ringPos(11);
      const r = S.patchR[0] + Math.random() * (S.patchR[1] - S.patchR[0]);
      const m = new THREE.Mesh(this.patchGeo, this.patchMat.clone());
      m.position.set(p.x, 0.05 + this.floorY, p.z); m.scale.set(r, 1, r * 0.8);
      m.renderOrder = 3;
      this.scene.add(m);
      const patch = { x: p.x, z: p.z, rx: r, rz: r * 0.8, c: 1, s: 0, boss: true };
      cold?.patches?.push(patch);
      this.patches.push({ m, patch, life: S.patchLife, max: S.patchLife });
    }
  }

  // ---------------------------------------------------------------------
  //  Wellen, Eisspitzen, Eisblöcke, Lawinen, Sturm, Eisboden
  // ---------------------------------------------------------------------
  _updateIce(dt, player) {
    let dmg = 0;
    const P = player.position;
    // Schockwellen: wer nicht ausweicht, wird beim Durchlaufen getroffen
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.r += w.speed * dt;
      const k = clamp01(w.r / w.max);
      w.mesh.position.set(w.at.x, 0.12 + this.floorY, w.at.z);
      w.mesh.scale.set(w.r, 1, w.r);
      w.mesh.material.opacity = 0.85 * (1 - k * k);
      if (!w.hit) {
        const d = Math.hypot(P.x - w.at.x, P.z - w.at.z);
        if (Math.abs(d - w.r) < this.C.slam.waveWidth && !player.isDodging && !player.fainted) { w.hit = true; dmg += this._dmg('wave'); this.hitUnblockable = true; }
      }
      if (w.snow && Math.random() < dt * 30) {
        const a = Math.random() * Math.PI * 2;
        this.fx?.dust({ x: w.at.x + Math.cos(a) * w.r, y: 0, z: w.at.z + Math.sin(a) * w.r }, 2, { colors: SNOW_COLS, low: true });
      }
      if (w.r >= w.max) { this.scene.remove(w.mesh); w.mesh.material.dispose(); this.waves.splice(i, 1); }
    }
    // Eisspitzen-Linie
    const Sp = this.C.spikes;
    for (let i = this.spikeRows.length - 1; i >= 0; i--) {
      const row = this.spikeRows[i];
      row.d += Sp.speed * dt;
      while (row.next <= Math.min(row.d, Sp.length)) {
        const m = this.spikePool.find((s) => !s.visible);
        if (m) {
          const at = row.from.clone().addScaledVector(row.dir, row.next);
          const side = (Math.random() - 0.5) * Sp.width * 0.5;
          at.x += row.dir.z * side; at.z -= row.dir.x * side;
          m.visible = true; m.position.set(at.x, -0.1, at.z); m.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
          m.userData.t = 0; m.userData.s0 ??= m.scale.x; m.scale.set(m.userData.s0, 0.01, m.userData.s0);
          row.out.push(m);
          if (row.out.length % 2) this.fx?.shatter({ x: at.x, y: 0.4, z: at.z }, 5, ICE_COLS, 0.8);
          this.events.push({ type: 'iceSpikeUp' });
          this.arena?.hitNear(at, 0.5, 1);
        }
        row.next += 1.15;
      }
      if (!row.hit && !player.isDodging && !player.fainted) {
        const rel = _v.copy(P).sub(row.from).setY(0), along = rel.dot(row.dir), lat = Math.abs(rel.x * row.dir.z - rel.z * row.dir.x);
        if (along > 0 && along < Math.min(row.d, Sp.length) && along > row.d - 2.2 && lat < Sp.width / 2 + 0.35) { row.hit = true; dmg += this._dmg('spikes'); this.hitUnblockable = true; }
      }
      for (const m of row.out) {
        m.userData.t += dt;
        const t = m.userData.t, kk = t < 0.12 ? t / 0.12 : t < 0.12 + Sp.hold ? 1 : Math.max(0, 1 - (t - 0.12 - Sp.hold) / 0.4);
        m.scale.y = Math.max(0.01, kk) * m.userData.s0;
        if (kk <= 0 && t > 0.5) m.visible = false;
      }
      if (row.d > Sp.length && row.out.every((m) => !m.visible)) this.spikeRows.splice(i, 1);
    }
    // Eisblöcke im Flug
    const Th = this.C.throw;
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      b.t += dt / Th.flight;
      const k = Math.min(1, b.t);
      b.m.position.lerpVectors(b.from, b.to, k);
      b.m.position.y = b.from.y * (1 - k) + Math.sin(Math.PI * k) * 6;
      b.m.rotation.x += dt * 4; b.m.rotation.z += dt * 3;
      if (k < 1) continue;
      b.m.visible = false;
      this.blocks.splice(i, 1);
      this.throwTele.r.material.opacity = this.throwTele.f.material.opacity = 0;
      this.fx?.shatter({ x: b.to.x, y: 0.8, z: b.to.z }, 34, ICE_COLS, 1.5);
      this.fx?.dust(b.to, 12, { colors: SNOW_COLS });
      this.events.push({ type: 'golemImpact', at: b.to.clone(), radius: Th.radius });
      this.arena?.hitNear(b.to, Th.radius + 0.3, 2);
      if (Math.hypot(P.x - b.to.x, P.z - b.to.z) < Th.radius + 0.3 && !player.isDodging) { dmg += this._dmg('throw'); this.hitUnblockable = true; }
    }
    // Lawinenbrocken
    const Av = this.C.avalanche;
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      b.t += dt / Av.fall;
      if (b.t < 0) continue;
      const k = Math.min(1, b.t);
      b.m.position.set(b.at.x, 16 * (1 - k * k), b.at.z);
      b.m.rotation.x += dt * 5;
      if (k < 1) continue;
      b.m.visible = false;
      this.boulders.splice(i, 1);
      b.tele.r.material.opacity = b.tele.f.material.opacity = 0;
      this.fx?.dust(b.at, 30, { colors: SNOW_COLS });
      this.fx?.shatter({ x: b.at.x, y: 0.6, z: b.at.z }, 18, [...SNOW_COLS, 0xa8d4ea], 1.3);
      this.fx?.ring(b.at, Av.radius, 0xffffff);
      this.events.push({ type: 'golemImpact', at: b.at.clone(), radius: Av.radius, snow: true });
      this.arena?.hitNear(b.at, Av.radius, 3);
      if (Math.hypot(P.x - b.at.x, P.z - b.at.z) < Av.radius + 0.3 && !player.isDodging) { dmg += this._dmg('avalanche'); this.hitUnblockable = true; }
    }
    // Schneesturm über der Arena (Kälte steigt, Feuerschalen wärmen – Cold.js liest player.localStorm)
    this.stormCd = Math.max(0, this.stormCd - dt);
    if (this.stormT > 0) {
      this.stormT -= dt;
      if (Math.hypot(P.x - this.center.x, P.z - this.center.z) < this.arenaR + 2) player.localStorm = Math.max(player.localStorm || 0, 1);
      for (let i = 0; i < 4; i++) this.events.push({ type: 'blizzard', at: P.clone(), r: 9 });
    }
    // Eisboden: blendet ein und schmilzt wieder
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const p = this.patches[i];
      p.life -= dt;
      const a = Math.min(1, (p.max - p.life) * 2) * Math.min(1, p.life / 1.5);
      p.m.material.opacity = 0.55 * a;
      if (p.life <= 0) this._removePatch(i);
    }
    // Eisblock in der Hand folgt der Faust
    if (this.hold && this.state === 'windup') { this._fistPos(this.sideS, this.hold.position); this.hold.position.y += 1.4; }
    return dmg;
  }

  _removePatch(i) {
    const p = this.patches[i];
    this.scene.remove(p.m); p.m.material.dispose();
    const list = this.cold?.patches;
    if (list) { const j = list.indexOf(p.patch); if (j >= 0) list.splice(j, 1); }
    this.patches.splice(i, 1);
  }

  /** Brocken fliegt aus der Eiswand (Intro) */
  _flingBlock(at) {
    const m = this.boulderPool.find((b) => !b.visible);
    if (!m) return;
    m.visible = true; m.position.set(at.x + (Math.random() - 0.5) * 4, at.y, at.z);
    const s = 5 + Math.random() * 5, a = (Math.random() - 0.5) * 1.6;
    this.parts.push({ o: m, vx: Math.sin(a) * s, vy: 4 + Math.random() * 4, vz: Math.cos(a) * s, spin: 6, life: 2.2, pool: true });
  }

  // ---------------------------------------------------------------------
  //  Arena: Schneesturm-Wand am Rand hält die Figur drinnen; Phase 3 wird es dunkler
  // ---------------------------------------------------------------------
  _updateArena(dt, player) {
    const fighting = this.state !== 'intro' && this.state !== 'dying' && !this.dead;
    const p3 = this.phase >= 3 && fighting;
    this.gloom += ((p3 ? 0.4 : this.stormT > 0 ? 0.2 : 0) - this.gloom) * Math.min(1, dt * 0.8);
    const show = this.state === 'dying' ? Math.max(0, 1 - this.dyingT / 2.5) : this.state === 'intro' ? 0 : p3 || this.stormT > 0 ? 0.9 : 0.55;
    this.wallMat.opacity += (show - this.wallMat.opacity) * Math.min(1, dt * 2);
    this.wallMat.map.offset.x -= dt * (p3 ? 0.45 : 0.22);
    for (const w of this.wall) {
      w.visible = this.wallMat.opacity > 0.01;
      if (!w.visible) continue;
      const a = w.userData.a + this.time * (p3 ? 0.1 : 0.04);
      w.position.set(this.center.x + Math.cos(a) * this.arenaR, 2.8, this.center.z + Math.sin(a) * this.arenaR);
      w.lookAt(this.center.x, 2.8, this.center.z);
    }
    if (fighting && !player.fainted) {
      const off = _v.copy(player.position).sub(this.center).setY(0);
      const lim = this.arenaR - 0.7;
      if (off.length() > lim) {
        player.position.x = this.center.x + off.x / off.length() * lim;
        player.position.z = this.center.z + off.z / off.length() * lim;
      }
    }
  }

  // ---------------------------------------------------------------------
  //  Besiegt: taumelt, sinkt auf die Knie, zerfällt in Eis und Fels; der Sturm legt sich
  // ---------------------------------------------------------------------
  _startDying() {
    super._startDying();
    this._clearIceTele();
    this.stormT = 0;
    this.hold = null;
    for (const b of this.blocks) b.m.visible = false;
    this.blocks.length = 0;
    for (let i = this.patches.length - 1; i >= 0; i--) this.patches[i].life = Math.min(this.patches[i].life, 1.5);
  }

  _updateDying(dt) {
    const W = this.gw;
    this.dyingT += dt;
    const t = this.dyingT;
    // taumeln, dann aufs Knie
    const c = clamp01(t / 1.1);
    Object.assign(W, this._kneel(c));
    W.twist = Math.sin(t * 6) * 0.08 * (1 - c);
    this.heartBoost = t < 1.6 ? 1 + Math.sin(t * 22) * 1.2 : 0;
    if (t < 1.6 && Math.random() < dt * 10) this.fx?.shatter(this._heartPos(), 3, ICE_COLS, 0.8);
    // zerfallen: alle Teile lösen sich und stürzen herab
    if (t >= 1.6 && !this.fallen) {
      this.fallen = true;
      this.events.push({ type: 'golemCollapse', at: this.position.clone() });
      this.mesh.updateMatrixWorld(true);
      const order = ['head', 'arm_l', 'arm_r', 'fore_l', 'fore_r', 'fist_l', 'fist_r', 'torso', 'leg_l', 'leg_r', 'shin_l', 'shin_r', 'hips'];
      for (const n of order) if (this.J[n]) this._fling(this.J[n], 2.5 + Math.random() * 2, false);
      this.fx?.shatter(this._local(0, 5, 0), 80, [...ICE_COLS, ...ROCK_COLS], 2.4);
      this.fx?.dust(this.position, 60, { colors: SNOW_COLS });
    }
    if (t > 1.6 && t < 4.5 && Math.random() < dt * 12) this.fx?.dust({ x: this.position.x + (Math.random() - 0.5) * 8, y: 0, z: this.position.z + (Math.random() - 0.5) * 8 }, 4, { colors: SNOW_COLS });
    if (t > 3.0 && !this.fading) { this.fading = true; this.events.push({ type: 'dissolve', at: this.position.clone() }); }
    if (t > 2.5 && Math.random() < dt * 8) this.events.push({ type: 'motes', at: this.position.clone() });
    if (t >= 6.2 && !this.dead) {
      this.dead = true;
      this.mesh.visible = false;
    }
  }

  /** Teil löst sich vom Golem und fliegt/fällt (bleibt kurz als Trümmer liegen) */
  _fling(node, power, small) {
    const wp = node.getWorldPosition(new THREE.Vector3()), wq = node.getWorldQuaternion(new THREE.Quaternion()), ws = node.getWorldScale(new THREE.Vector3());
    // Kinder bleiben am Teil (z. B. Faust am Unterarm), wenn sie nicht selbst geschleudert werden
    this.scene.add(node);
    node.position.copy(wp); node.quaternion.copy(wq); node.scale.copy(ws);
    const a = Math.atan2(wp.x - this.position.x, wp.z - this.position.z) + (Math.random() - 0.5) * 0.8;
    this.parts.push({ o: node, vx: Math.sin(a) * power, vy: small ? 3 + Math.random() * 2 : 1 + Math.random() * 2, vz: Math.cos(a) * power,
      spin: (Math.random() - 0.5) * (small ? 9 : 3), life: small ? 1.8 : 4.4, small });
  }

  _updateParts(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i], o = p.o;
      p.life -= dt;
      p.vy -= 16 * dt;
      o.position.x += p.vx * dt; o.position.y += p.vy * dt; o.position.z += p.vz * dt;
      o.rotation.x += p.spin * dt * 0.6; o.rotation.z += p.spin * dt * 0.4;
      if (o.position.y < (p.small || p.pool ? 0.2 : 0.8)) {
        o.position.y = p.small || p.pool ? 0.2 : 0.8;
        if (Math.abs(p.vy) > 3) { this.fx?.dust({ x: o.position.x, y: 0, z: o.position.z }, 8, { colors: SNOW_COLS }); if (!p.small) this.events.push({ type: 'quake', k: 0.4 }); }
        p.vy *= -0.2; p.vx *= 0.4; p.vz *= 0.4; p.spin *= 0.4;
      }
      // am Ende in den Schnee sinken
      if (p.life < 1.2) o.position.y -= dt * 1.6;
      if (p.life <= 0) {
        if (p.pool) o.visible = false;
        else { o.visible = false; this.scene.remove(o); }
        this.parts.splice(i, 1);
      }
    }
  }

  // =====================================================================
  //  Animation
  // =====================================================================
  /** Laufen: Beine schwingen, Arme pendeln gegenläufig, schwerer Schritt */
  _walkPose(amt) {
    const W = this.gw, s = Math.sin(this.walkPh), c = Math.cos(this.walkPh);
    W.lLegX = s * 0.38 * amt; W.rLegX = -s * 0.38 * amt;
    W.lShinX = Math.max(0, -c) * 0.55 * amt; W.rShinX = Math.max(0, c) * 0.55 * amt;
    W.lArmX = -s * 0.22 * amt; W.rArmX = s * 0.22 * amt;
    W.hipY = -Math.abs(c) * 0.12 * amt;
    W.twist = s * 0.06 * amt;
    const side = s >= 0 ? 1 : -1;
    if (side !== this.stepSide) {
      this.stepSide = side;
      if (amt > 0.3) this.events.push({ type: 'golemStep', at: this._fistPos(side) });
    }
  }

  _kneel(k) {
    return { hipY: -1.5 * k, bend: 0.32 * k, headX: 0.35 * k, lLegX: -1.25 * k, lShinX: 1.35 * k, rLegX: 0.4 * k, rShinX: 1.9 * k,
      lArmX: -0.35 * k, rArmX: -0.15 * k, lForeX: -0.3 * k, rForeX: -0.2 * k, lArmZ: 0, rArmZ: 0, twist: 0, headY: 0 };
  }

  _animate(dt, moving) {
    const W = this.gw;
    // Grundhaltung je Zustand (Angriffe setzen ihre Winkel in _windupPose/_updateAction; hier der Rest)
    if (this.state === 'move') {
      this.walkPh += dt * 2.8 * (moving ? 1 : 0.3);
      this._walkPose(moving ? 1 : 0.15);
      W.headY = Math.sin(this.time * 0.7) * 0.1;
    } else if (this.state === 'roar') {
      const k = Math.sin(clamp01(1 - this.stateTimer / this.C.roarTime) * Math.PI);
      Object.assign(W, { lArmX: -2.5 * k, rArmX: -2.5 * k, lArmZ: 0.5 * k, rArmZ: -0.5 * k, headX: -0.45 * k, bend: -0.25 * k, lForeX: -0.4 * k, rForeX: -0.4 * k });
      this.heartBoost = 1.5 * k;
      if (this.stateTimer < this.C.roarTime - 0.3 && !this.roared) { this.roared = true; this.events.push({ type: 'golemRoar', big: true }); }
    } else if (this.state === 'broken') {
      const t = this.brokenMax - this.stateTimer, down = Math.min(1, t * 4, Math.max(0, this.stateTimer) * 1.5);
      Object.assign(W, this._kneel(down));
      W.twist = Math.sin(this.time * 2.2) * 0.05 * down;
      this.heartBoost = 1.4;
    } else if (this.state === 'recover' && !['slam', 'stuck', 'double', 'spikes'].includes(this.attack)) {
      // nichts: Winkel laufen weich zurück
    }
    if (this.state !== 'roar') this.roared = false;
    // weich nachführen (beim Zuschlagen sofort)
    const g = this.g, rate = this._snap ? 1 : Math.min(1, dt * 7);
    for (const k in g) g[k] += (W[k] - g[k]) * rate;
    this._snap = false;
    // zurücksetzen für den nächsten Frame
    for (const k in W) W[k] = 0;
    const J = this.J, breathe = Math.sin(this.time * 1.6) * 0.02;
    if (J.hips) { J.hips.position.y = this.hipRest + g.hipY; J.hips.rotation.set(0, g.twist * 0.3, 0); }
    if (J.torso) J.torso.rotation.set(g.bend + breathe, g.twist, 0);
    if (J.head) J.head.rotation.set(g.headX, g.headY, 0);
    if (J.arm_l) J.arm_l.rotation.set(g.lArmX, 0, g.lArmZ);
    if (J.arm_r) J.arm_r.rotation.set(g.rArmX, 0, g.rArmZ);
    if (J.fore_l) J.fore_l.rotation.set(g.lForeX, 0, 0);
    if (J.fore_r) J.fore_r.rotation.set(g.rForeX, 0, 0);
    if (J.leg_l) J.leg_l.rotation.set(g.lLegX, 0, 0);
    if (J.leg_r) J.leg_r.rotation.set(g.rLegX, 0, 0);
    if (J.shin_l) J.shin_l.rotation.set(g.lShinX, 0, 0);
    if (J.shin_r) J.shin_r.rotation.set(g.rShinX, 0, 0);
    this.model.position.y = 0;
    this.model.rotation.set(0, 0, 0);
    // Herz und Augen: Grundglühen je Phase, Ankündigung, Treffer
    const hb = this.heartBoost || 0;
    this.heartBoost = Math.max(0, hb - dt * 2);
    const base = [1.0, 1.3, 1.7][this.phase - 1] * (this.plateCount < 4 ? 1.3 : 1);
    if (this.heartMat) {
      const target = this.state === 'dying' && this.fallen ? 0 : (base + hb) * 2.4 * (1 + Math.sin(this.time * (this.phase >= 3 ? 6 : 2.5)) * 0.15);
      this.heartMat.emissiveIntensity += (target - this.heartMat.emissiveIntensity) * Math.min(1, dt * 8);
    }
    if (this.eyeMat) {
      const target = this.state === 'dying' ? Math.max(0, 2.4 - this.dyingT * 2) : 2.4 * (base + (this.state === 'windup' ? 0.8 : 0));
      this.eyeMat.emissiveIntensity += (target - this.eyeMat.emissiveIntensity) * Math.min(1, dt * 8);
    }
    if (J.heart) J.heart.rotation.y += dt * (0.6 + hb);
    if (this.heartGlow) {
      const k = this.heartMat ? this.heartMat.emissiveIntensity / 2.4 : 1;
      this.heartGlow.material.opacity = Math.min(1, 0.25 + k * 0.3) * (this.plateCount < 4 ? 1.2 : 1);
      this.heartGlow.scale.setScalar(2.2 + k * 0.6);
    }
    // Treffer: kurz aufhellen; Phasenwechsel: eisblau schimmern
    this.flash = Math.max(0, this.flash - dt);
    for (const m of this.bodyMats) {
      if (!m.emissive) continue;
      if (this.flash > 0) m.emissive.setRGB(0.22, 0.26, 0.32);
      else if (this.state === 'roar') m.emissive.setRGB(0, 0.03 + Math.sin(this.time * 14) * 0.02, 0.07);
      else m.emissive.setRGB(0, 0, 0);
    }
    this._updateParts(dt);
  }

  dispose() {
    super.dispose();
    for (const t of [...this.slamTele, this.throwTele, ...this.avaTele]) this.scene.remove(t.r, t.f);
    this.scene.remove(this.spikeTele, this.novaTele, this.novaFill, this.novaSafe, ...this.spikePool, ...this.blockPool, ...this.boulderPool);
    for (const w of this.waves) this.scene.remove(w.mesh);
    for (const p of this.parts) this.scene.remove(p.o);
    for (let i = this.patches.length - 1; i >= 0; i--) this._removePatch(i);
  }
}
