import * as THREE from 'three';
import { Models } from './Models.js';
import { DEER } from '../data/animals.js';
import { animalPart, driveAnimal } from './Animals.js';
import { Quality } from './Quality.js';
import { WindGusts, updatePushers, resetWind } from './Wind.js';
import { FOREST_DETAIL } from '../data/forestDetail.js';

/**
 * Leben im Funkelwald (großes Update A3/A5; Werte in src/data/forestDetail.js):
 *  - Tiere (nicht angreifbar): Rehe, Hasen, Eichhörnchen, Vogelschwärme, Schmetterlinge, Libellen am Bach, Fische.
 *    Sie fliehen vor der Figur und vor Kämpfen in der Nähe und kommen später an anderer Stelle wieder.
 *  - Wind mit Böen (für Gras, Blätter, Moos, Partikel gemeinsam), fallende Blätter und vorbeiwehende Samen
 *  - Gras weicht Figur und Gegnern aus
 *  - Geräusche nach Entfernung: Bachrauschen, Vogelstimmen, Böen, knackende Äste, Rascheln, Platschen
 */
const rand = (a, b) => a + Math.random() * (b - a);
const angTo = (dx, dz) => Math.atan2(dx, dz);   // Modelle schauen nach +z
/** Organische Tiere mit Skelett (src/data/animals.js) statt der alten Teile aus forestlife.glb */
const SPECIES = { rabbit: 'kaninchen', squirrel: 'eichhoernchen', bird: 'vogel', fox: 'fuchs', owl: 'eule' };
function turn(cur, want, k) { let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return cur + d * Math.min(1, k); }

export class ForestLife {
  constructor(game, world, detail) {
    this.game = game; this.world = world; this.detail = detail;
    this.D = FOREST_DETAIL;
    this.T = world.terrain;
    this.box = detail.box;
    this.root = new THREE.Group(); this.root.name = 'forestLife';
    world.root.add(this.root);
    this.t = 0;
    this.wind = new WindGusts(this.D.wind);
    this.birdT = rand(1, 3);
    this.twigCd = 0; this.rustleCd = 0; this.lastPos = new THREE.Vector3();
    this.animals = [];
    if (Models.has('forestlife')) this._spawnAnimals();
    this._buildLeaves();
    this._startSounds();
  }

  // ---------------------------------------------------------------------------------
  //  Tiere
  // ---------------------------------------------------------------------------------
  _model(name) {
    // Rehe und Hirsche: organische Modelle mit Skelett und Animationen (blender/build_animals.py)
    if (name === 'deer') {
      const m = animalPart(this.root, Math.random() < DEER.stagShare ? 'hirsch' : 'reh');
      if (m) return m;
    }
    if (SPECIES[name]) {
      const m = animalPart(this.root, SPECIES[name]);
      if (m) return m;
    }
    const o = Models.part('forestlife', name);
    if (!o) return null;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
    const parts = {};
    o.traverse((m) => { if (m.name && m.name.startsWith(name + '_')) parts[m.name.slice(name.length + 1)] = m; });
    this.root.add(o);
    return { o, parts };
  }

  /** Bereich, in dem Tiere leben: rund um die Figur (innerhalb des lebendigen Walds) */
  get _win() {
    const p = this.game.player?.position, B = this.box;
    if (!p) return B;
    return { minX: B.minX, maxX: B.maxX, maxZ: Math.min(B.maxZ, p.z + 24), minZ: Math.max(B.minZ, p.z - 32) };
  }

  _freeSpot(pad = 1.5, onPath = false) {
    const B = this._win;
    for (let i = 0; i < 30; i++) {
      const x = rand(B.minX + 2, B.maxX - 2), z = rand(B.minZ + 1, B.maxZ - 1);
      if (!onPath && this.T.pathDist(x, z) < pad) continue;
      if (this.T.isWet(x, z, 0.5)) continue;
      if (this.world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.5)) continue;
      return { x, z };
    }
    return null;
  }

  _spawnAnimals() {
    const A = this.D.animals, k = Quality.g.animals ?? 1, n = (v) => Math.max(v ? 1 : 0, Math.round(v * k));
    for (let i = 0; i < n(A.deer); i++) this._add('deer');
    for (let i = 0; i < n(A.rabbit); i++) this._add('rabbit');
    for (let i = 0; i < n(A.squirrel); i++) this._add('squirrel');
    for (let i = 0; i < n(A.birdFlocks); i++) this._addFlock();
    for (let i = 0; i < n(A.fox || 0); i++) this._add('fox');
    for (let i = 0; i < n(A.owl || 0); i++) this._addFlock('owl', 1);
    for (let i = 0; i < n(A.butterflies); i++) this._addButterfly();
    if (this.T.ravine) {
      for (let i = 0; i < n(A.dragonflies); i++) this._add('dragonfly');
      for (let i = 0; i < n(A.fish); i++) this._add('fish');
    }
  }

  _add(kind) {
    const m = this._model(kind);
    if (!m) return;
    const a = { kind, ...m, state: 'idle', timer: rand(1, 4), pos: new THREE.Vector3(), yaw: Math.random() * 6.28, speed: 0, phase: Math.random() * 6.28, cool: 0 };
    this._place(a);
    this.animals.push(a);
  }

  /** (Neu) hinsetzen: abseits der Figur und nicht im Bild, wenn es ein Neustart ist */
  _place(a, away) {
    const R = this.T.ravine, p = this.game.player?.position;
    let ok = false;
    for (let i = 0; i < 20; i++) {
      let s;
      if (a.kind === 'dragonfly' || a.kind === 'fish') {
        const x = rand(this.box.minX - 4, this.box.maxX + 4), zc = this.T.ravineZ(x);
        s = { x, z: zc + rand(-R.water, R.water) * (a.kind === 'fish' ? 0.6 : 1.4) };
      } else if (a.kind === 'squirrel' && this.detail.treeSpots.length) {
        const W = this._win, near = this.detail.treeSpots.filter((t) => t.z > W.minZ && t.z < W.maxZ);
        const list = near.length ? near : this.detail.treeSpots;
        const t = list[Math.floor(Math.random() * list.length)];
        const ang = Math.random() * 6.28;
        s = { x: t.x + Math.cos(ang) * 1.2, z: t.z + Math.sin(ang) * 1.2, tree: t };
      } else s = this._freeSpot(a.kind === 'deer' ? 3 : 1.5);
      if (!s) continue;
      if (away && p && Math.hypot(s.x - p.x, s.z - p.z) < 22) continue;
      a.pos.set(s.x, 0, s.z);
      a.tree = s.tree || null;
      ok = true;
      break;
    }
    // kein freier Platz außer Sicht → kurz warten und neu versuchen
    if (!ok && away) { a.o.visible = false; a.state = 'away'; a.timer = rand(1, 3); return; }
    const R2 = this.T.ravine;
    if (a.kind === 'fish') a.pos.y = -R2.depth + 0.22;
    else if (a.kind === 'dragonfly') a.pos.y = -R2.depth + rand(0.9, 1.6);
    else a.pos.y = this.world.standHeight(a.pos.x, a.pos.z);
    a.state = 'idle'; a.timer = rand(1, 4); a.climb = 0; a.o.visible = true; a.o.scale.setScalar(1);
    a.o.position.copy(a.pos);
  }

  _addFlock(model = 'bird', fixed = 0) {
    const s = this._freeSpot(1);
    if (!s) return;
    const [n0, n1] = this.D.animals.birdsPerFlock, birds = [];
    const count = fixed || Math.max(2, Math.round(rand(n0, n1) * (Quality.g.animals ?? 1)));
    for (let i = 0; i < count; i++) {
      const m = this._model(model);
      if (!m) return;
      if (fixed) m.off = new THREE.Vector3();
      if (!m) return;
      const b = { off: new THREE.Vector3(rand(-1.4, 1.4), 0, rand(-1.4, 1.4)), ...m, vel: new THREE.Vector3(), phase: Math.random() * 6.28, peck: Math.random() * 3 };
      birds.push(b);
    }
    const f = { kind: 'flock', birds, home: new THREE.Vector3(s.x, 0, s.z), state: 'ground', timer: 0, owl: model === 'owl' };
    for (const b of birds) this._land(b, f);
    this.animals.push(f);
  }

  _addButterfly() {
    const g = new THREE.Group();
    const col = [0xd9b45a, 0xc08a90, 0xb6c4d8, 0xe6dcc0, 0x9a86b0][Math.floor(Math.random() * 5)];
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const wg = new THREE.CircleGeometry(0.09, 6).translate(0.09, 0, 0);
    const L = new THREE.Mesh(wg, mat), R = new THREE.Mesh(wg, mat);
    R.rotation.y = Math.PI;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a3028 }));
    g.add(L, R, body);
    this.root.add(g);
    const s = this._freeSpot(0) || { x: 0, z: 0 };
    this.animals.push({ kind: 'butterfly', o: g, L, R, pos: new THREE.Vector3(s.x, 0.8, s.z), target: new THREE.Vector3(s.x, 0.8, s.z), phase: Math.random() * 6.28, timer: 0 });
  }

  // ---------------------------------------------------------------------------------
  //  Wind, Blätter, Samen
  // ---------------------------------------------------------------------------------
  _buildLeaves() {
    const W = this.D.wind, k = Quality.g.particles ?? 1;
    const n = Math.round((W.leaves + W.seeds) * k);
    this.nLeaves = Math.round(W.leaves * k);
    const geo = new THREE.PlaneGeometry(0.16, 0.1);
    this.leafMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true }), Math.max(1, n));
    this.leafMesh.frustumCulled = false;
    this.leafMesh.userData.dynamic = true;
    this.leaves = [];
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const seed = i >= this.nLeaves;
      this.leafMesh.setColorAt(i, c.setHex(seed ? 0xf2ecdc : [0xc08a46, 0xc28a3a, 0x8a9a56, 0xa86a40, 0x7a8a4a][i % 5]));
      this.leaves.push({ seed, p: new THREE.Vector3(), v: new THREE.Vector3(), rot: new THREE.Euler(), spin: rand(1, 4), rest: 0, s: seed ? 0.35 : rand(0.8, 1.3) });
    }
    this.leafMesh.count = n;
    this.root.add(this.leafMesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._sv = new THREE.Vector3();
    this.leavesInit = false;
  }

  _respawnLeaf(L, focus, initial) {
    L.p.set(focus.x + rand(-15, 15), L.seed ? rand(0.6, 2.5) : initial ? rand(0.2, 9) : rand(6, 9.5), focus.z + rand(-14, 8));
    L.v.set(rand(-0.3, 0.3), L.seed ? 0 : -rand(0.5, 0.9), rand(-0.2, 0.2));
    L.rest = 0;
  }

  _updateLeaves(dt, focus) {
    const g = this.wind.v, m = this._m;
    for (let i = 0; i < this.leaves.length; i++) {
      const L = this.leaves[i];
      if (!this.leavesInit) this._respawnLeaf(L, focus, true);
      if (L.rest > 0) {   // liegt kurz am Boden
        L.rest -= dt;
        if (L.rest <= 0) this._respawnLeaf(L, focus);
      } else {
        const wind = 0.6 + (g - 1) * 2.2;
        L.p.x += (L.v.x + wind + Math.sin(this.t * 1.3 + i) * 0.5) * dt;
        L.p.z += (L.v.z + Math.cos(this.t * 0.9 + i * 1.7) * 0.4 - wind * 0.25) * dt;
        L.p.y += (L.v.y + (L.seed ? Math.sin(this.t * 0.7 + i) * 0.15 : Math.sin(this.t * 2 + i) * 0.25)) * dt;
        L.rot.x += L.spin * dt; L.rot.z += L.spin * 0.7 * dt;
        const gy = this.world.standHeight(L.p.x, L.p.z);
        if (!L.seed && L.p.y <= gy + 0.02) { L.p.y = gy + 0.02; L.rest = rand(1.5, 4); L.rot.x = -Math.PI / 2; }
        if (Math.abs(L.p.x - focus.x) > 18 || Math.abs(L.p.z - focus.z) > 16 || (L.seed && Math.random() < dt * 0.02)) this._respawnLeaf(L, focus);
      }
      this.leafMesh.setMatrixAt(i, m.compose(L.p, this._q.setFromEuler(L.rot), this._sv.setScalar(L.s)));
    }
    this.leavesInit = true;
    this.leafMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------------
  //  Geräusche
  // ---------------------------------------------------------------------------------
  _sound(name, vol) { if (vol > 0.02) this.game.audio?.play(name, Math.min(1, vol)); }
  _distVol(x, z, range) {
    const p = this.game.player.position, d = Math.hypot(x - p.x, z - p.z);
    return Math.max(0, 1 - d / range);
  }

  _startSounds() {
    if (this.T.ravine) this.stream = this.game.audio?.loopNoise({ type: 'lowpass', freq: 950, q: 0.6, gain: 0 }) || null;
  }

  _updateSounds(dt, p, moving) {
    const S = this.D.sounds;
    if (this.stream) {
      const d = this.T.ravineDist(p.x, p.z);
      this.stream.setGain(S.stream.vol * (1 - THREE.MathUtils.smoothstep(d, S.stream.near, S.stream.far)));
    }
    // Vögel: zwitschern aus den Bäumen und von den Schwärmen am Boden
    this.birdT -= dt;
    if (this.birdT <= 0) {
      this.birdT = rand(...S.birds.every);
      const flocks = this.animals.filter((a) => a.kind === 'flock' && a.state === 'ground');
      const f = flocks[Math.floor(Math.random() * flocks.length)];
      const vol = f && Math.random() < 0.6 ? this._distVol(f.home.x, f.home.z, S.birds.range) : rand(0.15, 0.45);
      this._sound('chirp', vol);
    }
    // Äste knacken, Farne rascheln, wenn man durchläuft
    this.twigCd -= dt; this.rustleCd -= dt;
    if (moving) {
      if (this.twigCd <= 0 && this.detail.twigSpots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 0.7)) { this._sound('twig', S.twig); this.twigCd = 1.2; }
      if (this.rustleCd <= 0 && this.T.pathDist(p.x, p.z) > 0.6 && Math.random() < dt * 1.5) { this._sound('rustle', S.rustle); this.rustleCd = 0.8; }
    }
  }

  // ---------------------------------------------------------------------------------
  update(dt) {
    if (!this.game.player) return;
    this.t += dt;
    const p = this.game.player.position;
    const moving = this.lastPos.distanceToSquared(p) > (0.5 * dt) ** 2 * 4;
    this.lastPos.copy(p);
    if (this.wind.update(dt)) this._sound('gust', this.D.sounds.gust);
    updatePushers(this.game, this.D.push);
    if (this.leafMesh.count) this._updateLeaves(dt, p);
    const fight = this.game._enemiesNearby?.() ? p : null;
    for (const a of this.animals) {
      // weit hinter/vor der Figur zurückgeblieben → außer Sicht in ihrer Nähe neu hinsetzen (gleich viele Tiere, egal wo)
      if (a.kind !== 'flock' && a.kind !== 'butterfly' && a.kind !== 'fish' && a.kind !== 'dragonfly' && a.state !== 'flee' && a.state !== 'climb'
        && Math.abs(a.pos.z - p.z) > 40) { this._place(a, true); continue; }
      if (a.kind === 'flock' && a.state === 'ground' && Math.abs(a.home.z - p.z) > 40) { a.state = 'away'; a.timer = rand(3, 8); for (const b of a.birds) b.o.visible = false; continue; }
      this._updateAnimal(a, dt, p, fight);
    }
    this._updateSounds(dt, p, moving);
  }

  /** Muss das Tier fliehen? → Richtung weg (oder null) */
  _threat(pos, range, p, fight) {
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < range || (fight && d < this.D.animals.fight)) return Math.atan2(pos.x - p.x, pos.z - p.z);
    return null;
  }

  _updateAnimal(a, dt, p, fight) {
    const A = this.D.animals;
    switch (a.kind) {
      case 'deer': return this._deer(a, dt, p, fight, A.flee.deer);
      case 'rabbit': return this._rabbit(a, dt, p, fight, A.flee.rabbit);
      case 'squirrel': return this._squirrel(a, dt, p, fight, A.flee.squirrel);
      case 'flock': return this._flock(a, dt, p, fight, a.owl ? A.flee.owl : A.flee.bird);
      case 'fox': return this._fox(a, dt, p, fight, A.flee.fox);
      case 'butterfly': return this._butterfly(a, dt, p);
      case 'dragonfly': return this._dragonfly(a, dt);
      case 'fish': return this._fish(a, dt);
    }
  }

  /** Bewegung mit Hindernissen und Gebietsgrenzen; false = ging nicht weiter (z. B. Schlucht) */
  _move(a, speed, dt) {
    const nx = a.pos.x + Math.sin(a.yaw) * speed * dt, nz = a.pos.z + Math.cos(a.yaw) * speed * dt;
    if (this.T.isWet(nx, nz, 0.2)) { a.yaw += Math.PI * 0.6; return false; }
    const old = a.pos.clone();
    a.pos.x = nx; a.pos.z = nz;
    this.world.resolveCollision(a.pos, a.kind === 'deer' ? 0.5 : 0.2);
    if (a.pos.distanceToSquared(old) < (speed * dt * 0.3) ** 2) { a.yaw += rand(0.8, 2); return false; }
    a.pos.y = this.world.standHeight(a.pos.x, a.pos.z);
    return true;
  }

  _gone(a, p) {
    // Weit weg geflohen → später woanders wieder auftauchen
    if (Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > 26 || this.world._insideDist(a.pos.x, a.pos.z) < 1) {
      a.o.visible = false; a.state = 'away'; a.timer = rand(...this.D.animals.respawn);
    }
  }

  _deer(a, dt, p, fight, range) {
    if (a.anim) return this._deerAnimated(a, dt, p, fight, range);
    const P = a.parts, away = this._threat(a.pos, range, p, fight);
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    if (away !== null && a.state !== 'flee') { a.state = 'flee'; a.timer = 6; this._sound('hop', this._distVol(a.pos.x, a.pos.z, 20)); }
    let gait = 0;
    if (a.state === 'flee') {
      a.yaw = turn(a.yaw, away ?? a.yaw, dt * 4);
      this._move(a, 7.5, dt); gait = 1;
      a.timer -= dt;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(2, 5); }
      this._gone(a, p);
    } else if (a.state === 'walk') {
      this._move(a, 1.1, dt); gait = 0.35;
      a.timer -= dt; if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(3, 7); }
    } else {   // grasen, aufschauen
      a.timer -= dt;
      if (a.timer <= 0) { a.state = 'walk'; a.timer = rand(1.5, 3); a.yaw += rand(-1.2, 1.2); }
    }
    a.phase += dt * (gait > 0.5 ? 13 : 6);
    const sw = Math.sin(a.phase) * (gait > 0.5 ? 0.9 : 0.35) * (gait ? 1 : 0);
    if (P.leg_fl) { P.leg_fl.rotation.x = sw; P.leg_br.rotation.x = sw; P.leg_fr.rotation.x = -sw; P.leg_bl.rotation.x = -sw; }
    const graze = a.state === 'idle' ? (Math.sin(this.t * 0.6 + a.phase * 0.1) > -0.3 ? 0.95 : 0.05) : gait > 0.5 ? -0.15 : 0.1;
    if (P.head) P.head.rotation.x += (graze - P.head.rotation.x) * Math.min(1, dt * 3);
    a.o.position.set(a.pos.x, a.pos.y + (gait > 0.5 ? Math.abs(Math.sin(a.phase)) * 0.25 : 0), a.pos.z);
    a.o.rotation.y = a.yaw;
    a.o.rotation.x = gait > 0.5 ? Math.sin(a.phase) * 0.08 : 0;
  }

  /**
   * Reh/Hirsch mit Skelett: grasen und umschauen (Idle-Varianten), gehen; bei Gefahr erschrecken
   * (Kopf hoch, Stampfen), absprinten (Sprung) und im Galopp fliehen. Zahlen: src/data/animals.js DEER.
   */
  _deerAnimated(a, dt, p, fight, range) {
    const Z = DEER, an = a.anim;
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'flee' && a.state !== 'alert') {
      a.state = 'alert'; a.timer = Z.alertTime * rand(0.7, 1.3); a.fleeYaw = away;
      an.play('alert', true);
      this._sound('hop', this._distVol(a.pos.x, a.pos.z, 20));
    }
    if (a.state === 'alert') {
      a.yaw = turn(a.yaw, a.fleeYaw, dt * 3);
      a.timer -= dt;
      if (a.timer <= 0) { a.state = 'flee'; a.timer = 6; a.jumpT = an.duration('jump') * 0.6; an.play('jump', true, true, 0.1); }
    } else if (a.state === 'flee') {
      if (away !== null) a.fleeYaw = away;
      a.yaw = turn(a.yaw, a.fleeYaw, dt * 4);
      this._move(a, Z.speed.run, dt);
      if ((a.jumpT -= dt) <= 0) { an.play('run', false, false, 0.15); an.setSpeed(Z.animSpeed.run); }
      a.timer -= dt;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(2, 5); an.play('idle'); }
      this._gone(a, p);
    } else if (a.state === 'walk') {
      this._move(a, Z.speed.walk, dt);
      an.play('walk'); an.setSpeed(Z.animSpeed.walk);
      a.timer -= dt;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(3, 7); a.grazing = Math.random() < Z.grazeShare; }
    } else {   // grasen oder stehen und umschauen (Idle-Varianten)
      an.play(a.grazing ? 'graze' : 'idle');
      a.timer -= dt;
      if (a.timer <= 0) { a.state = 'walk'; a.timer = rand(1.5, 3); a.yaw += rand(-1.2, 1.2); }
    }
    an.update(dt);
    a.o.position.copy(a.pos);
    a.o.rotation.y = a.yaw;   // Modell schaut nach +Z (Blender −Y)
  }

  _rabbit(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    if (away !== null && a.state !== 'flee') { a.state = 'flee'; a.timer = 4; }
    a.timer -= dt;
    let hop = 0;
    if (a.state === 'flee') {
      a.yaw = turn(a.yaw, away ?? a.yaw, dt * 6);
      this._move(a, this.D.animals.speed.rabbitRun, dt); hop = 1;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(2, 6); }
      this._gone(a, p);
    } else if (a.state === 'hop') {
      this._move(a, this.D.animals.speed.rabbitHop, dt); hop = 0.5;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(2, 6); }
    } else if (a.timer <= 0) { a.state = 'hop'; a.timer = rand(0.5, 1.2); a.yaw += rand(-1.5, 1.5); }
    if (a.anim) {   // Skelett: hoppeln, rennen, grasen, Männchen machen
      driveAnimal(a, dt, null, hop === 1 ? this.D.animals.speed.rabbitRun : hop ? this.D.animals.speed.rabbitHop : 0);
      a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
      return;
    }
    a.phase += dt * (hop ? 11 : 0);
    a.o.position.set(a.pos.x, a.pos.y + (hop ? Math.abs(Math.sin(a.phase)) * 0.22 * hop * 1.5 : 0), a.pos.z);
    a.o.rotation.y = a.yaw;
    a.o.scale.y = a.state === 'idle' ? 1 + Math.sin(this.t * 4 + a.phase) * 0.02 : 1;   // atmen/schnuppern
  }

  _squirrel(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    const tail = a.parts.tail;
    if (tail) tail.rotation.x = Math.sin(this.t * 5 + a.phase) * 0.25;
    if ((away !== null || a.state === 'climb') && a.tree) {
      // zum Baum flitzen und am Stamm hoch
      a.state = 'climb';
      const tx = a.tree.x, tz = a.tree.z, d = Math.hypot(tx - a.pos.x, tz - a.pos.z);
      const r = 0.45 * (a.tree.s || 1);
      if (d > r + 0.05) {
        a.yaw = angTo(tx - a.pos.x, tz - a.pos.z);
        const step = Math.min(d - r, 6 * dt);
        a.pos.x += Math.sin(a.yaw) * step; a.pos.z += Math.cos(a.yaw) * step;
        a.o.rotation.set(0, a.yaw, 0);
        driveAnimal(a, dt, 'run', 6);
      } else {
        a.climb += dt * 3.2;
        a.o.rotation.set(-Math.PI / 2, a.yaw, 0, 'YXZ');
        driveAnimal(a, dt, 'climb');
        if (a.climb > 4.5) { a.o.visible = false; a.state = 'away'; a.timer = rand(...this.D.animals.respawn); }
      }
      a.o.position.set(a.pos.x, a.pos.y + a.climb, a.pos.z);
      return;
    }
    a.timer -= dt;
    const run = this.D.animals.speed.squirrelRun;
    if (a.state === 'run') {
      this._move(a, run, dt);
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(1.5, 4); }
    } else if (a.timer <= 0) { a.state = 'run'; a.timer = rand(0.3, 0.8); a.yaw += rand(-2, 2); }
    if (a.anim) {
      driveAnimal(a, dt, null, a.state === 'run' ? run : 0);
      a.o.position.copy(a.pos); a.o.rotation.set(0, a.yaw, 0);
      return;
    }
    a.o.position.set(a.pos.x, a.pos.y + (a.state === 'run' ? Math.abs(Math.sin(this.t * 18)) * 0.06 : 0), a.pos.z);
    a.o.rotation.set(0, a.yaw, 0);
  }

  _flock(f, dt, p, fight, range) {
    const d = Math.hypot(f.home.x - p.x, f.home.z - p.z);
    if (f.state === 'ground') {
      for (const b of f.birds) {   // picken, hüpfen
        if (b.anim) { driveAnimal(b, dt); continue; }
        b.peck -= dt;
        if (b.peck < 0) { b.peck = rand(0.6, 2.5); b.o.rotation.y += rand(-1, 1); }
        b.o.rotation.x = b.peck < 0.25 ? 0.6 : 0;
        b.parts.wing_l && (b.parts.wing_l.rotation.z = 0, b.parts.wing_r.rotation.z = 0);
      }
      if (d < range || (fight && d < this.D.animals.fight)) {
        f.state = 'fly'; f.timer = 0;
        this._sound('flutter', this._distVol(f.home.x, f.home.z, 18));
        for (const b of f.birds) {
          const a = Math.atan2(f.home.x - p.x, f.home.z - p.z) + rand(-0.6, 0.6);
          b.vel.set(Math.sin(a) * rand(4, 6), rand(3, 5), Math.cos(a) * rand(4, 6));
          b.lift = rand(0.25, 0.45);   // so lange (s) kräftiges Auffliegen
          if (b.anim) b.o.rotation.y = Math.atan2(b.vel.x, b.vel.z);
        }
      }
    } else if (f.state === 'fly') {
      f.timer += dt;
      for (const b of f.birds) {
        b.vel.y -= dt * 0.6;
        if (b.anim) {   // Skelett: Auffliegen, Flügelschlag, Gleiten (Körperneigung steckt in der Animation)
          if (b.lift > 0) { b.lift -= dt; b.o.position.addScaledVector(b.vel, dt * 0.35); driveAnimal(b, dt, 'takeoff', 0, true); continue; }
          b.o.position.addScaledVector(b.vel, dt);
          b.o.rotation.set(0, turn(b.o.rotation.y, Math.atan2(b.vel.x, b.vel.z), dt * 4), 0);
          const A = this.D.animals, gl = Math.sin(f.timer * 1.7 + b.off.x * 3) > 1 - A.glide * 2 && f.timer > 1;
          driveAnimal(b, dt, gl ? 'glide' : 'fly');
          continue;
        }
        b.o.position.addScaledVector(b.vel, dt);
        b.o.rotation.set(-0.3, Math.atan2(b.vel.x, b.vel.z), 0);
        // ruhiger Flügelschlag mit Gleitphasen (nicht flirren)
        const A = this.D.animals, gl = Math.sin(f.timer * 1.7 + b.off.x * 3) > 1 - A.glide * 2 && f.timer > 0.8;
        b.phase += dt * A.flap * (gl ? 0.15 : 1) * (f.timer < 0.8 ? 1.4 : 1);
        const flap = gl ? 0.25 + Math.sin(b.phase) * 0.08 : Math.sin(b.phase) * 0.9;
        if (b.parts.wing_l) { b.parts.wing_l.rotation.z = flap; b.parts.wing_r.rotation.z = -flap; }
      }
      if (f.timer > 5) { f.state = 'away'; f.timer = rand(...this.D.animals.respawn); for (const b of f.birds) b.o.visible = false; }
    } else {
      f.timer -= dt;
      if (f.timer <= 0) {
        const s = this._freeSpot(1);
        if (s && Math.hypot(s.x - p.x, s.z - p.z) > 18) {
          f.home.set(s.x, 0, s.z); f.state = 'ground';
          for (const b of f.birds) this._land(b, f);
        }
      }
    }
  }

  /** Vogel am Boden absetzen (neben dem Schwarm-Mittelpunkt) */
  _land(b, f) {
    b.o.visible = true;
    b.o.position.copy(f.home).add(b.off);
    b.o.position.y = b.anim ? this.world.standHeight(b.o.position.x, b.o.position.z) : 0.09;
    b.o.rotation.set(0, Math.random() * 6.28, 0);
    if (b.anim) { b._clip = null; driveAnimal(b, 0, 'idle'); }
  }

  /**
   * Fuchs: streift umher, setzt sich, legt sich hin; schreckt auf und flieht im Galopp.
   * Ohne Skelett-Modell (nicht geladen) wird er nicht gesetzt.
   */
  _fox(a, dt, p, fight, range) {
    const V = this.D.animals.speed;
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'flee' && a.state !== 'alert') { a.state = 'alert'; a.timer = rand(0.3, 0.6); a.fleeYaw = away; }
    let speed = 0, st = null, once = false;
    a.timer -= dt;
    if (a.state === 'alert') {
      a.yaw = turn(a.yaw, a.fleeYaw, dt * 3); st = 'alert'; once = true;
      if (a.timer <= 0) { a.state = 'flee'; a.timer = 5; }
    } else if (a.state === 'flee') {
      if (away !== null) a.fleeYaw = away;
      a.yaw = turn(a.yaw, a.fleeYaw, dt * 4);
      this._move(a, V.foxRun, dt); speed = V.foxRun;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(3, 7); }
      this._gone(a, p);
    } else if (a.state === 'walk') {
      this._move(a, V.foxWalk, dt); speed = V.foxWalk;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(4, 9); }
    } else if (a.timer <= 0) { a.state = 'walk'; a.timer = rand(2, 5); a.yaw += rand(-1.4, 1.4); }
    driveAnimal(a, dt, st, speed, once);
    a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
  }

  _butterfly(a, dt, p) {
    a.timer -= dt;
    if (a.timer <= 0 || a.pos.distanceTo(a.target) < 0.3) {
      a.timer = rand(2, 5);
      const s = Math.random() < 0.5 ? this._freeSpot(0.4) : null;
      a.target.set(s ? s.x : a.pos.x + rand(-4, 4), rand(0.4, 1.8), s ? s.z : a.pos.z + rand(-4, 4));
      if (Math.hypot(a.target.x - p.x, a.target.z - p.z) > 22) a.target.set(p.x + rand(-10, 10), 1, p.z + rand(-8, 6));
    }
    const dir = a.target.clone().sub(a.pos);
    a.pos.addScaledVector(dir.normalize(), dt * 1.4);
    a.pos.y += Math.sin(this.t * 6 + a.phase) * dt * 0.8;
    a.o.position.copy(a.pos);
    a.o.rotation.y = Math.atan2(dir.x, dir.z);
    const flap = Math.sin(this.t * 22 + a.phase) * 1.1;
    a.L.rotation.z = flap; a.R.rotation.z = -flap;
    a.R.rotation.y = Math.PI;
  }

  _dragonfly(a, dt) {
    const R = this.T.ravine;
    a.timer -= dt;
    if (a.timer <= 0) { a.timer = rand(0.6, 2.2); a.yaw = Math.random() * 6.28; a.speed = Math.random() < 0.4 ? 0 : rand(1.5, 4); }
    a.pos.x += Math.sin(a.yaw) * a.speed * dt; a.pos.z += Math.cos(a.yaw) * a.speed * dt;
    const zc = this.T.ravineZ(a.pos.x);
    if (Math.abs(a.pos.z - zc) > R.water * 1.6) a.yaw = angTo(0, zc - a.pos.z);
    a.pos.x = THREE.MathUtils.clamp(a.pos.x, this.box.minX - 4, this.box.maxX + 4);
    a.o.position.set(a.pos.x, a.pos.y + Math.sin(this.t * 3 + a.phase) * 0.08, a.pos.z);
    a.o.rotation.y = turn(a.o.rotation.y, a.yaw, dt * 10);
    const flap = Math.sin(this.t * 60 + a.phase) * 0.5;
    if (a.parts.wing_l) { a.parts.wing_l.rotation.z = flap; a.parts.wing_r.rotation.z = -flap; }
  }

  _fish(a, dt) {
    const R = this.T.ravine;
    a.phase += dt * 8;
    a.timer -= dt;
    if (a.state === 'jump') {
      a.jt += dt;
      a.o.position.y = a.pos.y + Math.sin(Math.min(1, a.jt / 0.6) * Math.PI) * 0.6;
      a.o.rotation.x = -Math.cos(Math.min(1, a.jt / 0.6) * Math.PI) * 0.8;
      if (a.jt > 0.6) { a.state = 'swim'; a.o.rotation.x = 0; this._sound('splash', this._distVol(a.pos.x, a.pos.z, 16) * this.D.sounds.splash); }
    } else {
      if (a.timer <= 0) {
        a.timer = rand(1, 4);
        if (Math.random() < 0.15) { a.state = 'jump'; a.jt = 0; this._sound('splash', this._distVol(a.pos.x, a.pos.z, 16) * this.D.sounds.splash * 0.6); }
        else a.yaw = Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;   // stromauf/-ab
      }
      a.pos.x += Math.sin(a.yaw) * 0.9 * dt;
      if (Math.abs(a.pos.x - this.detail.water.bx) > 24) a.yaw = angTo(this.detail.water.bx - a.pos.x, 0);
      a.pos.z += (this.T.ravineZ(a.pos.x) + Math.sin(this.t * 0.4 + a.phase * 0.05) * R.water * 0.5 - a.pos.z) * dt;
      a.o.position.copy(a.pos);
    }
    a.o.rotation.y = a.yaw;
    if (a.parts.tail) a.parts.tail.rotation.y = Math.sin(a.phase) * 0.6;
  }

  dispose() {
    this.stream?.stop(); this.stream = null;
    resetWind();
  }
}
