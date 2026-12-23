import * as THREE from 'three';
import { Models } from './Models.js';
import { animalPart, driveAnimal } from './Animals.js';
import { Quality } from './Quality.js';
import { WindGusts, updatePushers, resetWind } from './Wind.js';
import { Snowfall, Trails, Puffs, Glitter } from './Snow.js';
import { Flames, LakeIce, CloudSea, Aurora, ridgeSpots } from './FrostFx.js';
import { glowTexture } from './World.js';
import { FROST_DETAIL } from '../data/frostDetail.js';
import { FROST, STORMS, frostZoneAt } from '../data/frostzinnen.js';

/**
 * Leben und Wetter in den Frostzinnen (Werte: src/data/frostDetail.js):
 *  - Schneefall je Zone, Schneesturm in den Sturm-Abschnitten (treibt seitwärts, Wind lauter)
 *  - Fußspuren von Figur, Gegnern und Tieren, die langsam zuschneien; Pulverschnee unter den Füßen; Atemwolken
 *  - Tiere (nicht angreifbar): Schneehasen, Fuchs, Schneehühner, kreisende Adler, Steinböcke an den Hängen, Murmeltiere
 *  - Schnee rieselt bei Böen von Tannenästen, Glitzern auf dem Schnee
 *  - Hütten: warm leuchtende Fenster, Rauch aus dem Kamin
 *  - Geräusche: Wind (im Sturm stark), Knirschen bei jedem Schritt, Eis knackt, ferne Lawine, Adlerschrei, Murmeltier-Pfiff
 */
const rand = (a, b) => a + Math.random() * (b - a);
function turn(cur, want, k) { let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return cur + d * Math.min(1, k); }
const WIND_DIR = new THREE.Vector2(1, 0.35).normalize();

export function stormAt(z) {
  for (const s of STORMS) {
    if (z <= s.from && z >= s.to) return Math.min(1, Math.min(s.from - z, z - s.to) / 6);   // weicher Übergang am Rand
  }
  return 0;
}

export class FrostLife {
  constructor(game, world, detail, places = {}) {
    this.game = game; this.world = world; this.detail = detail;
    this.D = FROST_DETAIL; this.T = world.terrain;
    this.root = new THREE.Group(); this.root.name = 'frostLife';
    world.root.add(this.root);
    this.t = 0;
    this.wind = new WindGusts({ gustEvery: [6, 14], gustLength: [2, 4], gustStrength: 1.9 });
    const soft = (x, z) => detail.soft(x, z), h = (x, z) => world.heightAt(x, z);
    this.snow = new Snowfall(this.root);
    this.trails = new Trails(this.root, h, soft);
    this.puffs = new Puffs(this.root);
    this.glitter = Quality.g.ice === 'full' ? new Glitter(this.root, h, soft) : null;
    this.storm = 0;
    // Schritte der Figur (Abdrücke, Knirschen, Pulver) und der Gegner
    this.lastStep = 0; this.side = 1; this.breathT = rand(1, 2);
    this.feet = new WeakMap();
    // Geräusche
    const S = this.D.sounds;
    this.eagleT = rand(...S.eagleEvery) * 0.4; this.avalancheT = rand(...S.avalancheEvery) * 0.5; this.crackT = rand(...S.crackEvery);
    this.windLoop = game.audio?.loopNoise({ type: 'bandpass', freq: 520, q: 0.45, gain: 0 }) || null;
    this.stormLoop = game.audio?.loopNoise({ type: 'highpass', freq: 900, q: 0.3, gain: 0 }) || null;
    this.branchT = rand(...this.D.branchSnow.every);
    this._huts(places);
    // Feuer (Feuerschalen, Laternen, Feuer in den Orten), Bergsee, Wolkenmeer, Polarlicht
    const fires = [...detail.fires];
    const v = new THREE.Vector3();
    for (const pl of Object.values(places)) {
      for (const n of pl.marks?.fx_fire || []) { n.getWorldPosition(v); fires.push({ x: v.x, y: v.y, z: v.z, s: 0.9, ground: true, warm: true }); }
      for (const n of pl.marks?.fx_lamp || []) { n.getWorldPosition(v); fires.push({ x: v.x, y: v.y, z: v.z, s: 0.45, ground: true, lantern: true }); }
    }
    this.flames = new Flames(this.root, fires, h);
    this.lake = new LakeIce(this.root, h);
    this.clouds = new CloudSea(this.root);
    this.aurora = Quality.g.aurora ? new Aurora(this.root) : null;
    // Schneefahnen: Grate am Rand und Dachfirste
    this.ridges = ridgeSpots(world);
    for (const pl of Object.values(places)) for (const n of pl.marks?.fx_smoke || []) { n.getWorldPosition(v); this.ridges.push({ x: v.x, y: v.y - 0.6, z: v.z, roof: true }); }
    this.driftT = 0;
    this.animals = [];
    if (Models.has('frostlife')) this._spawnAnimals();
  }

  // ---------------------------------------------------------------------------------
  //  Hütten: warme Fenster und Kaminrauch
  // ---------------------------------------------------------------------------------
  _huts(places) {
    const tex = glowTexture();
    this.chimneys = [];
    for (const pl of Object.values(places)) {
      for (const n of pl.marks?.fx_window || []) {
        const mat = new THREE.SpriteMaterial({ map: tex, color: 0xffb860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 });
        const s = new THREE.Sprite(mat); s.scale.setScalar(2.2);
        n.getWorldPosition(s.position);
        this.root.add(s);
        const ph = Math.random() * 6;
        this.world.tickers.push((dt, t) => { mat.opacity = 0.38 + Math.sin(t * 2.3 + ph) * 0.04 + Math.sin(t * 7.1 + ph) * 0.03; });
      }
      for (const n of pl.marks?.fx_smoke || []) this.chimneys.push({ p: n.getWorldPosition(new THREE.Vector3()), t: 0 });
    }
  }

  // ---------------------------------------------------------------------------------
  //  Tiere
  // ---------------------------------------------------------------------------------
  _model(name, scale = 1) {
    // organische Tiere mit Skelett (src/data/animals.js; Maßstab steht dort), sonst die alten Teile aus frostlife.glb
    const sp = { fz_hase: 'schneehase', fz_fuchs: 'fuchs', fz_murmeltier: 'murmeltier', fz_steinbock: 'steinbock', fz_schneehuhn: 'schneehuhn', fz_adler: 'adler' }[name];
    const m = sp && animalPart(this.root, sp);
    if (m) return m;
    const o = Models.part('frostlife', name);
    if (!o) return null;
    o.scale.setScalar(scale);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
    const parts = {};
    o.traverse((m) => { if (m.name && m.name.startsWith(name + '_')) parts[m.name.slice(name.length + 1)] = m; });
    this.root.add(o);
    return { o, parts };
  }

  _spawnAnimals() {
    const A = this.D.animals, k = Quality.g.animals ?? 1, n = (v) => Math.max(v ? 1 : 0, Math.round(v * k));
    for (let i = 0; i < n(A.hare); i++) this._add('hare', 'fz_hase', 1.2);
    for (let i = 0; i < n(A.fox); i++) this._add('fox', 'fz_fuchs', 1.1);
    for (let i = 0; i < n(A.ptarmigan); i++) this._flock(i);
    for (let i = 0; i < n(A.marmot); i++) this._add('marmot', 'fz_murmeltier', 1.2);
    for (let i = 0; i < n(A.ibex); i++) this._add('ibex', 'fz_steinbock', 1);
    for (let i = 0; i < n(A.eagle); i++) this._addEagle(i);
  }

  _add(kind, model, scale) {
    const m = this._model(model, scale);
    if (!m) return;
    const a = { kind, ...m, state: 'idle', timer: rand(0.5, 3), pos: new THREE.Vector3(), yaw: Math.random() * 6.28, phase: Math.random() * 6.28, up: 1, last: new THREE.Vector3() };
    this._place(a);
    this.animals.push(a);
  }

  /** Schneehühner: kleine Gruppe, trippelt, fliegt gemeinsam auf */
  _flock(i) {
    const birds = [];
    for (let k = 0; k < 4; k++) { const m = this._model('fz_schneehuhn', 1.3); if (m) birds.push({ ...m, dx: rand(-0.8, 0.8), dz: rand(-0.8, 0.8), yaw: rand(0, 6), fly: 0, h: 0, ph: rand(0, 6) }); }
    if (!birds.length) return;
    const a = { kind: 'flock', birds, pos: new THREE.Vector3(), state: 'idle', timer: rand(2, 5), yaw: rand(0, 6), o: { visible: true }, phase: i };
    this._place(a);
    this.animals.push(a);
  }

  _addEagle(i) {
    const m = this._model('fz_adler', 1.5);
    if (!m) return;
    if (m.anim) m.o.scale.setScalar(this.D.animals.eagleScale);
    this.animals.push({ kind: 'eagle', ...m, ang: i * Math.PI, h: rand(...this.D.animals.eagleHeight), r: rand(...this.D.animals.eagleRadius),
      speed: rand(0.14, 0.22) * (i % 2 ? 1 : -1), center: new THREE.Vector3(), flap: 0, flapT: rand(3, 8) });
  }

  _win() {
    const p = this.game.player?.position || new THREE.Vector3();
    const W = FROST.width / 2;
    return { minX: Math.max(-W + 2, p.x - 26), maxX: Math.min(W - 2, p.x + 26), minZ: Math.max(FROST.zMin + 4, p.z - 30), maxZ: Math.min(FROST.zMax - 2, p.z + 20) };
  }

  /** Platz suchen: Murmeltiere an Felsen, Steinböcke am Hang draußen, sonst im Schnee abseits des Wegs */
  _place(a, away) {
    const p = this.game.player?.position, W = this._win(), rocks = this.detail.rockSpots;
    for (let i = 0; i < 24; i++) {
      let x = rand(W.minX, W.maxX), z = rand(W.minZ, W.maxZ);
      if (a.kind === 'ibex') { x = (Math.random() < 0.5 ? -1 : 1) * (FROST.width / 2 + rand(4, 9)); }
      else if (a.kind === 'marmot' && rocks.length) {
        const near = rocks.filter((s) => s.x > W.minX && s.x < W.maxX && s.z > W.minZ && s.z < W.maxZ && this.world._insideDist(s.x, s.z) > 1);
        if (near.length) { const s = near[Math.floor(Math.random() * near.length)], g = Math.random() * 6.28; x = s.x + Math.cos(g) * (s.r + 0.6); z = s.z + Math.sin(g) * (s.r + 0.6); }
      }
      const zone = frostZoneAt(z);
      if (a.kind === 'marmot' && !['alm', 'pass', 'see'].includes(zone.id)) continue;
      if (a.kind !== 'ibex') {
        if (this.world._insideDist(x, z) < 1 || this.T.isWet(x, z, 0.3) || this.world.heightAt(x, z) < -0.25) continue;
        if (this.world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.5)) continue;
      }
      if (this.T.pathDist(x, z) < 2) continue;
      if (away && p && Math.hypot(x - p.x, z - p.z) < 18) continue;
      a.pos.set(x, this.world.heightAt(x, z), z);
      a.last?.copy(a.pos);
      a.state = 'idle'; a.timer = rand(1, 4); a.o.visible = true; a.up = 1;
      if (a.o.position) a.o.position.copy(a.pos);
      if (a.birds) for (const b of a.birds) { b.o.visible = true; b.fly = 0; b.h = 0; }
      return;
    }
    a.o.visible = false; a.state = 'away'; a.timer = rand(1, 3);
    if (a.birds) for (const b of a.birds) b.o.visible = false;
  }

  _move(a, speed, dt, r = 0.15) {
    const ox = a.pos.x, oz = a.pos.z;
    a.pos.x += Math.sin(a.yaw) * speed * dt; a.pos.z += Math.cos(a.yaw) * speed * dt;
    if (this.world._insideDist(a.pos.x, a.pos.z) < 0.5 || this.T.isWet(a.pos.x, a.pos.z, 0.2) || this.world.heightAt(a.pos.x, a.pos.z) < -0.25) { a.pos.x = ox; a.pos.z = oz; a.yaw += Math.PI * 0.7; return false; }
    this.world.resolveCollision(a.pos, r);
    a.pos.y = this.world.heightAt(a.pos.x, a.pos.z);
    return true;
  }

  _threat(pos, range, p, fight) {
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < range || (fight && d < this.D.animals.fight)) return Math.atan2(pos.x - p.x, pos.z - p.z);
    return null;
  }

  _gone(a, p) {
    if (Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > 26) {
      a.o.visible = false; a.state = 'away'; a.timer = rand(...this.D.animals.respawn);
      if (a.birds) for (const b of a.birds) b.o.visible = false;
    }
  }

  /** Spur eines Tiers: Pfotenabdrücke alle `step` m */
  _paw(a, step, l, w) {
    const d = Math.hypot(a.pos.x - a.last.x, a.pos.z - a.last.z);
    if (d < step) return;
    a.last.copy(a.pos);
    a.side = -(a.side || 1);
    const yaw = a.yaw, sx = Math.cos(yaw) * w * 1.2 * a.side, sz = -Math.sin(yaw) * w * 1.2 * a.side;
    this.trails.stamp(a.pos.x + sx, a.pos.z + sz, yaw, l, w, 0.7);
  }

  _updateAnimal(a, dt, p, fight) {
    if (a.kind === 'eagle') return this._eagle(a, dt, p);
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    if (Math.abs(a.pos.z - p.z) > 40 || Math.abs(a.pos.x - p.x) > 40) { this._place(a, true); return; }
    const F = this.D.animals.flee;
    if (a.kind === 'hare') return this._hare(a, dt, p, fight, F.hare);
    if (a.kind === 'fox') return this._fox(a, dt, p, fight, F.fox);
    if (a.kind === 'flock') return this._flockUpdate(a, dt, p, fight, F.ptarmigan);
    if (a.kind === 'marmot') return this._marmot(a, dt, p, fight, F.marmot);
    if (a.kind === 'ibex') return this._ibex(a, dt, p, F.ibex);
  }

  /** Schneehase: hockt, mümmelt, hoppelt; flieht in weiten Haken */
  _hare(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'flee') { a.state = 'flee'; a.timer = 4; this._sound('hop', this._vol(a.pos, 18) * 0.8); }
    a.timer -= dt;
    let hop = 0;
    if (a.state === 'flee') {
      a.yaw = turn(a.yaw, (away ?? a.yaw) + Math.sin(this.t * 3 + a.phase) * 0.7, dt * 6);
      this._move(a, 8.5, dt); hop = 1;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(2, 5); }
      this._gone(a, p);
    } else if (a.state === 'hop') {
      this._move(a, 1.8, dt); hop = 0.5;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(2, 6); }
    } else if (a.timer <= 0) { a.state = 'hop'; a.timer = rand(0.5, 1.2); a.yaw += rand(-1.5, 1.5); }
    if (a.anim) {   // Skelett: hoppeln, Haken schlagen, Männchen
      driveAnimal(a, dt, null, hop === 1 ? 8.5 : hop ? 1.8 : 0);
      a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
      if (hop && Math.random() < dt * 5) { this._paw(a, 0.5, 0.2, 0.07); if (hop > 0.6) this.puffs.powder(a.pos.x, a.pos.y, a.pos.z, 1, 0.6); }
      return;
    }
    a.phase += dt * (hop > 0.6 ? 9 : 10) * (hop ? 1 : 0);
    const air = hop ? Math.abs(Math.sin(a.phase)) : 0;
    a.o.position.set(a.pos.x, a.pos.y + air * (hop > 0.6 ? 0.5 : 0.16), a.pos.z);
    a.o.rotation.y = a.yaw;
    a.o.rotation.x = hop > 0.6 ? -Math.cos(a.phase) * 0.25 : 0;
    if (hop && air < 0.12) { this._paw(a, 0.5, 0.2, 0.07); if (hop > 0.6 && Math.random() < dt * 8) this.puffs.powder(a.pos.x, a.pos.y, a.pos.z, 1, 0.6); }
  }

  /** Fuchs: trabt gemächlich (schnürt in einer Linie), schnuppert, springt mit Kopf voran in den Schnee (Mäuse!) */
  _fox(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'flee') { a.state = 'flee'; a.timer = 5; }
    a.timer -= dt;
    let speed = 0, pounce = 0;
    if (a.state === 'flee') {
      a.yaw = turn(a.yaw, away ?? a.yaw, dt * 5); speed = 7.5;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(2, 4); }
      this._gone(a, p);
    } else if (a.state === 'trot') {
      speed = 1.6; a.yaw += Math.sin(this.t * 0.5 + a.phase) * dt * 0.4;
      if (a.timer <= 0) { a.state = Math.random() < 0.3 ? 'pounce' : 'sniff'; a.timer = a.state === 'pounce' ? 1.1 : rand(1.5, 3); }
    } else if (a.state === 'pounce') {
      const k = 1 - a.timer / 1.1;
      pounce = k;
      if (k > 0.25 && k < 0.6) speed = 2.4;
      if (a.timer <= 0) { a.state = 'sniff'; a.timer = rand(1, 2); this.puffs.powder(a.pos.x + Math.sin(a.yaw) * 0.4, a.pos.y, a.pos.z + Math.cos(a.yaw) * 0.4, 6, 1); this.trails.stamp(a.pos.x + Math.sin(a.yaw) * 0.4, a.pos.z + Math.cos(a.yaw) * 0.4, a.yaw, 0.6, 0.35, 1); }
    } else if (a.timer <= 0) { a.state = 'trot'; a.timer = rand(3, 7); a.yaw += rand(-1.2, 1.2); }
    if (speed) { this._move(a, speed, dt); this._paw(a, speed > 3 ? 0.7 : 0.45, 0.14, 0.06); }
    if (a.anim) {   // Skelett: schnüren, schnuppern, Mäusesprung, Galopp
      const st = a.state === 'pounce' ? 'pounce' : a.state === 'sniff' ? 'graze' : a.state === 'trot' ? 'walk' : null;
      driveAnimal(a, dt, st, a.state === 'pounce' ? 0 : speed, a.state === 'pounce');
      a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
      return;
    }
    a.phase += dt * (speed > 3 ? 14 : speed ? 8 : 0);
    const arc = pounce > 0.15 && pounce < 0.75 ? Math.sin((pounce - 0.15) / 0.6 * Math.PI) : 0;
    a.o.position.set(a.pos.x, a.pos.y + arc * 0.7, a.pos.z);
    a.o.rotation.y = a.yaw;
    a.o.rotation.x = arc ? (pounce < 0.45 ? -0.5 : 0.8) * arc : 0;
    const legs = ['leg_fl', 'leg_br', 'leg_fr', 'leg_bl'];
    legs.forEach((n, i) => { if (a.parts[n]) a.parts[n].rotation.x = speed ? Math.sin(a.phase + (i < 2 ? 0 : Math.PI)) * 0.6 : 0; });
    if (a.parts.tail) a.parts.tail.rotation.y = Math.sin(this.t * 2 + a.phase) * 0.25;
    if (a.parts.head) a.parts.head.rotation.x = a.state === 'sniff' ? 0.45 + Math.sin(this.t * 8) * 0.05 : 0;
  }

  /** Schneehühner: trippeln als Gruppe; kommt man nahe, fliegen alle laut auf und landen weiter weg */
  _flockUpdate(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'fly') {
      a.state = 'fly'; a.timer = 2.6; a.yaw = away + rand(-0.4, 0.4);
      this._sound('flutter', this._vol(a.pos, 20)); this._sound('grouse', this._vol(a.pos, 20) * 0.8);
      for (const b of a.birds) this.puffs.powder(a.pos.x + b.dx, a.pos.y, a.pos.z + b.dz, 2, 0.6);
    }
    a.timer -= dt;
    if (a.state === 'fly') {
      a.pos.x += Math.sin(a.yaw) * 7 * dt; a.pos.z += Math.cos(a.yaw) * 7 * dt;
      if (a.timer <= 0) { this._place(a, true); return; }
    } else if (a.timer <= 0) { a.timer = rand(2, 5); a.yaw += rand(-1, 1); }
    const walk = a.state !== 'fly' && a.timer % 2 > 1.2;
    if (walk) { a.pos.x += Math.sin(a.yaw) * 0.35 * dt; a.pos.z += Math.cos(a.yaw) * 0.35 * dt; }
    const gy = this.world.heightAt(a.pos.x, a.pos.z);
    for (const b of a.birds) {
      const fly = a.state === 'fly';
      b.h += ((fly ? 2.2 + b.dx : 0) - b.h) * Math.min(1, dt * (fly ? 1.8 : 4));
      b.o.position.set(a.pos.x + b.dx, gy + b.h, a.pos.z + b.dz);
      b.yaw = fly ? a.yaw : b.yaw + Math.sin(this.t * 1.3 + b.ph) * dt * 0.8;
      b.o.rotation.y = b.yaw;
      if (b.anim) { driveAnimal(b, dt, fly ? (b.h < 1.5 ? 'takeoff' : 'fly') : walk ? 'walk' : null, walk ? 0.35 : 0); continue; }
      const w = fly ? Math.sin(this.t * 26 + b.ph) * 0.9 : 0;
      if (b.parts.wing_l) { b.parts.wing_l.rotation.z = -w; b.parts.wing_r.rotation.z = w; }
      if (!fly) b.o.position.y += Math.abs(Math.sin(this.t * 6 + b.ph)) * (walk ? 0.03 : 0);
    }
  }

  /** Murmeltier: Männchen am Fels; pfeift bei Gefahr und verschwindet hinter dem Stein */
  _marmot(a, dt, p, fight, range) {
    const d = Math.hypot(a.pos.x - p.x, a.pos.z - p.z);
    const danger = d < range || (fight && d < this.D.animals.fight);
    if (danger && a.state !== 'hide') { a.state = 'hide'; a.timer = rand(4, 8); this._sound('whistle', this._vol(a.pos, 26) * this.D.sounds.whistle * 2); }
    a.timer -= dt;
    if (a.state === 'hide' && !danger && a.timer <= 0) { a.state = 'idle'; a.timer = rand(2, 5); }
    if (a.state !== 'hide' && a.timer <= 0) { a.timer = rand(1.5, 4); a.look = rand(-1.4, 1.4); }
    a.up += ((a.state === 'hide' ? 0 : 1) - a.up) * Math.min(1, dt * (a.state === 'hide' ? 8 : 1.5));
    a.o.visible = a.up > 0.05;
    if (a.anim) driveAnimal(a, dt, a.state === 'hide' ? 'alert' : null, 0, a.state === 'hide');
    a.o.position.set(a.pos.x, a.pos.y - (a.anim ? this.D.animals.marmotSink : 0.5) * (1 - a.up), a.pos.z);
    a.o.rotation.y = turn(a.o.rotation.y, (a.look || 0) + Math.atan2(p.x - a.pos.x, p.z - a.pos.z) * 0.5, dt * 3);
  }

  /** Steinbock: steht ruhig am Hang außerhalb des Wegs, äst, hebt den Kopf; springt bei Nähe hangaufwärts davon */
  _ibex(a, dt, p, range) {
    a.timer -= dt;
    const d = Math.hypot(a.pos.x - p.x, a.pos.z - p.z);
    if (d < range && a.state !== 'leap') { a.state = 'leap'; a.timer = 2.5; a.yaw = a.pos.x > 0 ? Math.PI / 2 : -Math.PI / 2; this._sound('hop', this._vol(a.pos, 20) * 0.6); }
    if (a.state === 'leap') {
      a.phase += dt * 7;
      a.pos.x += Math.sin(a.yaw) * 4 * dt; a.pos.z += Math.cos(a.yaw) * 4 * dt;
      a.pos.y = this.world.heightAt(a.pos.x, a.pos.z);
      if (a.timer <= 0) { a.o.visible = false; a.state = 'away'; a.timer = rand(8, 16); }
    } else if (a.timer <= 0) { a.timer = rand(2, 6); a.state = a.state === 'graze' ? 'idle' : 'graze'; a.yaw = turn(a.yaw, Math.atan2(p.x - a.pos.x, p.z - a.pos.z), 0.3); }
    if (a.anim) {   // Skelett: äsen, umschauen, in Sätzen davon
      driveAnimal(a, dt, a.state === 'leap' ? 'run' : a.state === 'graze' ? 'graze' : null, a.state === 'leap' ? 4 : 0);
      a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
      return;
    }
    const air = a.state === 'leap' ? Math.abs(Math.sin(a.phase)) * 0.8 : 0;
    a.o.position.set(a.pos.x, a.pos.y + air, a.pos.z);
    a.o.rotation.y = a.yaw;
    if (a.parts.head) a.parts.head.rotation.x = a.state === 'graze' ? 0.9 : Math.sin(this.t * 0.7 + a.phase) * 0.08;
    ['leg_fl', 'leg_br', 'leg_fr', 'leg_bl'].forEach((n, i) => { if (a.parts[n]) a.parts[n].rotation.x = air ? (i < 2 ? -0.6 : 0.6) * air : 0; });
  }

  /** Adler: kreist hoch über der Figur, gleitet, schlägt selten mit den Flügeln */
  _eagle(a, dt, p) {
    if (a.center.lengthSq() === 0) a.center.copy(p);
    a.center.lerp(p, Math.min(1, dt * 0.12));
    a.ang += a.speed * dt;
    const x = a.center.x + Math.cos(a.ang) * a.r, z = a.center.z + Math.sin(a.ang) * a.r - 8;
    a.o.position.set(x, a.h + Math.sin(this.t * 0.3 + a.r) * 1.2, z);
    const dir = a.speed > 0 ? a.ang + Math.PI / 2 : a.ang - Math.PI / 2;
    a.o.rotation.set(0, -dir + Math.PI / 2, a.speed > 0 ? 0.3 : -0.3, 'YXZ');
    a.flapT -= dt;
    if (a.flapT <= 0) { a.flap = 1.0; a.flapT = rand(4, 9); }
    a.flap = Math.max(0, a.flap - dt);
    if (a.anim) { driveAnimal(a, dt, a.flap > 0 ? 'fly' : 'glide'); return; }
    const w = a.flap > 0 ? Math.sin(this.t * 5) * 0.5 : 0.06 + Math.sin(this.t * 0.6) * 0.03;
    if (a.parts.wing_l) { a.parts.wing_l.rotation.y = -w; a.parts.wing_r.rotation.y = w; }
  }

  // ---------------------------------------------------------------------------------
  //  Spuren, Atem, Pulverschnee
  // ---------------------------------------------------------------------------------
  _player(dt, p) {
    const pl = this.game.player, wt = pl.walkTime || 0;
    // Ein Abdruck alle `step` m gelaufener Strecke, abwechselnd links und rechts
    const lp = this._stepAt ||= p.clone();
    const moved = Math.hypot(p.x - lp.x, p.z - lp.z);
    if (moved > 3) lp.copy(p);   // Teleport (Wegpunkt): keine Spur dazwischen
    else if (moved >= this.D.trails.step) {
      const yaw = Math.atan2(p.x - lp.x, p.z - lp.z);
      this.trails.drag(lp.x, lp.z, p.x, p.z, 0.42, 0.22);   // flache Rinne: die Spur liest sich auch von weitem
      lp.copy(p);
      this.lastStep++; this.side = -this.side;
      const sx = Math.cos(yaw) * 0.13 * this.side, sz = -Math.sin(yaw) * 0.13 * this.side;
      const x = p.x + sx, z = p.z + sz;
      this.trails.stamp(x, z, yaw, 0.4, 0.2, 1);
      const soft = this.detail.soft(x, z);
      if (soft > 0.3) { if (this.lastStep % 2) this.puffs.powder(x, p.y, z, 2, 0.55); this._sound('crunch', this.D.sounds.crunch * (0.6 + Math.random() * 0.4)); }
      else this._sound('crunch', this.D.sounds.crunch * 0.4);
    }
    // Ausweichen / Sprung: breite Schleifspur + viel Pulver
    if (pl.dodgeTimer > 0) { this.trails.drag(this._pp?.x ?? p.x, this._pp?.z ?? p.z, p.x, p.z, 0.45, 0.8); if (Math.random() < dt * 20) this.puffs.powder(p.x, p.y, p.z, 2, 0.9); }
    (this._pp ||= new THREE.Vector3()).copy(p);
    this._wt0 = wt;
    // Atemwolke in der kalten Luft
    this.breathT -= dt;
    if (this.breathT <= 0) {
      this.breathT = rand(...this.D.breath.every) * (this._pp && Math.abs(wt - (this._wt0 || 0)) > 0.01 ? 0.7 : 1);
      this.puffs.breath(p.x, p.y + 1.45, p.z, pl.facing, this.D.breath.size);
    }
  }

  /** Gegner hinterlassen Spuren (Größe nach Gegner), große Gegner wirbeln Pulver auf; manche atmen sichtbar */
  _enemies(dt, p) {
    for (const e of this.game.enemies?.enemies || []) {
      if (e.dead || Math.abs(e.position.x - p.x) > 22 || Math.abs(e.position.z - p.z) > 22) continue;
      let f = this.feet.get(e);
      if (!f) { f = { x: e.position.x, z: e.position.z, side: 1, breath: rand(0, 3) }; this.feet.set(e, f); }
      const d = Math.hypot(e.position.x - f.x, e.position.z - f.z), r = Math.max(0.3, e.radius || 0.5);
      if (d > Math.max(0.5, r * 1.1)) {
        const yaw = Math.atan2(e.position.x - f.x, e.position.z - f.z);
        f.side = -f.side;
        const off = r * 0.4 * f.side;
        if (e.def?.roll || e.rolling) this.trails.drag(f.x, f.z, e.position.x, e.position.z, r * 0.9, 0.8);
        else this.trails.stamp(e.position.x + Math.cos(yaw) * off, e.position.z - Math.sin(yaw) * off, yaw, r * 0.5, r * 0.32, 0.9);
        if (r > 0.8 && Math.random() < 0.5) this.puffs.powder(e.position.x, e.position.y, e.position.z, 2, Math.min(1.4, r));
        f.x = e.position.x; f.z = e.position.z;
      }
      f.breath -= dt;
      if (f.breath <= 0 && Math.hypot(e.position.x - p.x, e.position.z - p.z) < 14) {
        f.breath = rand(2.5, 4.5);
        const h = (e.height || r * 2) * 0.8;
        this.puffs.breath(e.position.x, e.position.y + h, e.position.z, e.mesh?.rotation.y ?? 0, 0.4 + r * 0.3);
      }
    }
  }

  /** Schnee rieselt bei Böen von einer Tanne in der Nähe */
  _branchSnow(dt, p) {
    this.branchT -= dt * (this.wind.v > 1.3 ? 2.5 : 1);
    if (this.branchT > 0) return;
    this.branchT = rand(...this.D.branchSnow.every);
    const R = this.D.branchSnow.range;
    const near = this.detail.treeSpots.filter((s) => Math.abs(s.x - p.x) < R && Math.abs(s.z - p.z) < R);
    if (!near.length) return;
    const s = near[Math.floor(Math.random() * near.length)];
    const h = rand(2.5, 5) * s.s, a = Math.random() * 6.28, d = rand(0.8, 1.8) * s.s;
    const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = this.world.heightAt(s.x, s.z);
    for (let k = 0; k < 4; k++) this.puffs.powder(x + rand(-0.3, 0.3), y + h - k * 0.6, z + rand(-0.3, 0.3), 2, 0.7);
    this.trails.stamp(x, z, a, 0.7, 0.5, 0.5);
    this._sound('flump', this._vol({ x, z }, 16) * this.D.sounds.flump * 2);
  }

  /**
   * Schnee auf den Schultern: wächst bei Schneefall langsam an (im Sturm schneller), fällt beim Ausweichen,
   * bei Treffern und am Feuer wieder ab. Zwei flache Hauben folgen den Schulterknochen der Figur.
   */
  _shoulders(dt, amount) {
    const pl = this.game.player, mesh = pl?.mesh;
    if (!mesh) return;
    if (this._shMesh !== mesh) {
      this._shMesh = mesh;
      const find = (re) => { let f = null; mesh.traverse((o) => { if (!f && re.test(o.name)) f = o; }); return f; };
      this._sh = [[find(/LeftShoulder$/), find(/LeftArm$/)], [find(/RightShoulder$/), find(/RightArm$/)]].filter(([a, b]) => a && b);
      if (!this.shCaps) {
        const geo = new THREE.IcosahedronGeometry(0.13, 1); geo.scale(1.15, 0.42, 1.0);
        const mat = new THREE.MeshLambertMaterial({ color: 0xf2f5f8 });
        this.shCaps = [0, 1].map(() => { const m = new THREE.Mesh(geo, mat); m.castShadow = false; this.root.add(m); return m; });
        this.shMat = mat;
      }
      this.shSnow = 0;
    }
    if (!this._sh.length) { for (const c of this.shCaps) c.visible = false; return; }
    const hpNow = pl.health ?? 0, hit = this._shHp != null && hpNow < this._shHp;
    this._shHp = hpNow;
    const warm = this.flames.nearest(pl.position.x, pl.position.z)?.d < 4;
    if (pl.dodgeTimer > 0 || hit || warm) {
      if (this.shSnow > 0.25 && (pl.dodgeTimer > 0 || hit)) {
        for (const c of this.shCaps) this.puffs.powder(c.position.x, c.position.y - 0.05, c.position.z, 3, 0.6);
      }
      this.shSnow = warm ? Math.max(0, this.shSnow - dt * 0.4) : 0;
    } else if (amount > 0.2) this.shSnow = Math.min(1, this.shSnow + dt * amount / 45);
    const v = this._v1 ||= new THREE.Vector3(), w = this._v2 ||= new THREE.Vector3();
    this._sh.forEach(([a, b], i) => {
      const c = this.shCaps[i];
      c.visible = this.shSnow > 0.08 && mesh.visible !== false;
      if (!c.visible) return;
      a.getWorldPosition(v); b.getWorldPosition(w);
      c.position.copy(v).lerp(w, 0.55); c.position.y += 0.07;
      c.rotation.y = pl.facing ?? 0;
      c.scale.setScalar(0.35 + this.shSnow * 0.75);
    });
  }

  /** Schnee weht von Graten und Dächern: bei Böen und im Sturm, nur in der Nähe der Figur */
  _drift(dt, p) {
    if ((this.driftT -= dt) > 0) return;
    const gust = Math.max(0, this.wind.v - 1.25) + this.storm;
    this.driftT = gust > 0.05 ? rand(0.08, 0.2) : rand(0.6, 1.2);
    if (gust <= 0.05 || !Quality.particle?.()) return;
    const near = this.ridges.filter((r) => Math.abs(r.z - p.z) < 26 && Math.abs(r.x - p.x) < 38);
    if (!near.length) return;
    const r = near[Math.floor(Math.random() * near.length)], k = 2.5 + gust * 3;
    this.puffs.drift(r.x, r.y, r.z, WIND_DIR.x * k, WIND_DIR.y * k, r.roof ? 3 : 4);
  }

  _smoke(dt) {
    for (const c of this.chimneys) {
      c.t -= dt;
      if (c.t > 0) continue;
      c.t = rand(0.25, 0.45);
      if (Math.abs(c.p.z - this.game.player.position.z) > 45) continue;
      const q = this.puffs;
      q._emit(c.p.x + rand(-0.1, 0.1), c.p.y, c.p.z + rand(-0.1, 0.1), WIND_DIR.x * 0.4 * this.wind.v, rand(0.6, 0.9), WIND_DIR.y * 0.4 * this.wind.v, rand(2.5, 3.5), 0.4, 1.6, 0.28);
    }
  }

  // ---------------------------------------------------------------------------------
  _sound(name, vol) { if (vol > 0.02) this.game.audio?.play(name, Math.min(1, vol)); }
  _vol(pos, range) { const p = this.game.player.position; return Math.max(0, 1 - Math.hypot(pos.x - p.x, pos.z - p.z) / range); }

  update(dt) {
    if (!this.game.player) return;
    this.t += dt;
    const p = this.game.player.position, cam = this.game.rig?.camera;
    if (this.wind.update(dt)) this._sound('gust', this.D.sounds.gust * (1 + this.storm));
    updatePushers(this.game, { radius: 1.1, strength: 0.55, max: 8 });
    // Wetter: Schneefall nach Zone, Sturm in den Sturm-Abschnitten
    const zone = frostZoneAt(p.z), S = this.D.snowfall;
    this.storm += (stormAt(p.z) - this.storm) * Math.min(1, dt * 0.6);
    const amount = (S.zones[zone.id] ?? 0.3) + this.storm * (S.storm + 1 - (S.zones[zone.id] ?? 0.3));
    const wind = S.wind * this.storm + 0.8 * (this.wind.v - 1);
    this.snow.set(amount, WIND_DIR.x * wind, WIND_DIR.y * wind);
    if (cam) this.snow.update(dt, cam, p);
    this.trails.update(dt, p, amount);
    this._player(dt, p);
    this._enemies(dt, p);
    this.puffs.update(dt);
    if (this.glitter && cam) this.glitter.update(dt, cam, p);
    this._branchSnow(dt, p);
    this._smoke(dt);
    this._drift(dt, p);
    this._shoulders(dt, amount);
    this.flames.update(dt, this.t, p, WIND_DIR.x * wind * 0.2);
    this.lake.update(dt, this.t, p);
    this.clouds.update(dt, this.t, p);
    this.aurora?.update(dt, this.t, p);
    const fight = this.game._enemiesNearby?.() ? p : null;
    for (const a of this.animals) this._updateAnimal(a, dt, p, fight);
    // Geräusche
    const Sd = this.D.sounds;
    this.windLoop?.setGain(Sd.wind * (0.7 + (this.wind.v - 1) * 1.2) + this.storm * Sd.windStorm * 0.4);
    this.stormLoop?.setGain(this.storm * Sd.windStorm * (0.8 + (this.wind.v - 1) * 0.5));
    if ((this.eagleT -= dt) <= 0) { this.eagleT = rand(...Sd.eagleEvery); if (this.animals.some((a) => a.kind === 'eagle')) this._sound('eagle', Sd.eagle); }
    if ((this.avalancheT -= dt) <= 0) { this.avalancheT = rand(...Sd.avalancheEvery); this._sound('avalanche', Sd.avalanche); }
    if ((this.crackT -= dt) <= 0) {
      this.crackT = rand(...Sd.crackEvery);
      const near = this.T.ravine && this.T.ravineDist(p.x, p.z) < 12;
      if (near || ['gletscher', 'see'].includes(zone.id)) this._sound('iceCrack', Sd.crack);
    }
  }

  dispose() {
    this.windLoop?.stop(); this.windLoop = null;
    this.stormLoop?.stop(); this.stormLoop = null;
    this.snow.dispose(); this.trails.dispose(); this.puffs.dispose(); this.glitter?.dispose();
    for (const c of this.shCaps || []) c.removeFromParent();
    this.shMat?.dispose();
    this.flames.dispose(); this.lake.dispose(); this.clouds.dispose(); this.aurora?.dispose();
    resetWind();
  }
}
