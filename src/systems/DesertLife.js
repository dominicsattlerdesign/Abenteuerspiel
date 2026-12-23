import * as THREE from 'three';
import { Models } from './Models.js';
import { animalPart, driveAnimal } from './Animals.js';
import { Quality } from './Quality.js';
import { WindGusts, updatePushers, resetWind } from './Wind.js';
import { DESERT_DETAIL } from '../data/desertDetail.js';
import { GLUTSAND } from '../data/glutsand.js';
import { PALETTE as P } from '../data/palette.js';

/**
 * Leben in den Glutsand-Weiten (großes Update A6; Werte in src/data/desertDetail.js):
 *  - Tiere (nicht angreifbar): Eidechsen huschen über Felsen, Präriehasen springen davon, Falken kreisen hoch oben,
 *    Präriehunde verschwinden in ihren Löchern, Käfer krabbeln durch den Sand. Fliehen vor der Figur und vor Kämpfen.
 *  - Wind mit Böen (gemeinsam mit Gras und Pflanzen), wehende Sandschleier, Sand weht von den Kämmen,
 *    flatternde Zeltplanen, ein Windrad dreht sich (schneller bei Böen)
 *  - Geräusche: Wüstenwind, Böen, Falkenschrei, knarrendes Windrad, huschende Eidechsen, Präriehund-Pfiff, Stoff
 */
const rand = (a, b) => a + Math.random() * (b - a);
const WIND_DIR = new THREE.Vector2(1, -0.25).normalize();   // wie DesertFx (Steppenläufer, Staubteufel)
function turn(cur, want, k) { let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return cur + d * Math.min(1, k); }

export class DesertLife {
  constructor(game, world, detail) {
    this.game = game; this.world = world; this.detail = detail;
    this.D = DESERT_DETAIL;
    this.T = world.terrain;
    this.root = new THREE.Group(); this.root.name = 'desertLife';
    world.root.add(this.root);
    this.t = 0;
    this.wind = new WindGusts(this.D.motion);
    this.hawkT = rand(...this.D.sounds.hawk.every);
    this.creakT = 0;
    this.animals = [];
    if (Models.has('desertlife')) this._spawnAnimals();
    this._buildVeils();
    this._buildSpray();
    this.windLoop = game.audio?.loopNoise({ type: 'bandpass', freq: 420, q: 0.5, gain: 0 }) || null;
  }

  // ---------------------------------------------------------------------------------
  //  Tiere
  // ---------------------------------------------------------------------------------
  _model(name) {
    // organische Tiere mit Skelett (src/data/animals.js), sonst die alten Teile aus desertlife.glb
    const sp = { lizard: 'eidechse', jackrabbit: 'praeriehase', hawk: 'falke', prairie_dog: 'praeriehund' }[name];
    const m = sp && animalPart(this.root, sp);
    if (m) return m;
    const o = Models.part('desertlife', name);
    if (!o) return null;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
    const parts = {};
    o.traverse((m) => { if (m.name && m.name.startsWith(name + '_')) parts[m.name.slice(name.length + 1)] = m; });
    this.root.add(o);
    return { o, parts };
  }

  _spawnAnimals() {
    const A = this.D.animals, k = Quality.g.animals ?? 1, n = (v) => Math.max(v ? 1 : 0, Math.round(v * k));
    for (let i = 0; i < n(A.lizard); i++) this._add('lizard');
    for (let i = 0; i < n(A.jackrabbit); i++) this._add('jackrabbit');
    for (let i = 0; i < n(A.beetle); i++) this._add('beetle');
    for (let i = 0; i < n(A.hawk); i++) this._addHawk(i);
    // Präriehunde: je einer an einem Bau der Kolonie
    for (const b of this.detail.burrows.slice(0, n(A.prairieDogs))) {
      const m = this._model('prairie_dog');
      if (!m) break;
      const y = this.world.heightAt(b.x, b.z);
      m.o.position.set(b.x, y, b.z);
      m.o.rotation.y = Math.random() * 6.28;
      this.animals.push({ kind: 'dog', ...m, b, y, up: Math.random(), want: 1, timer: rand(1, 4), look: 0 });
    }
  }

  _add(kind) {
    const m = this._model(kind === 'beetle' ? 'beetle' : kind);
    if (!m) return;
    const a = { kind, ...m, state: 'idle', timer: rand(0.5, 3), pos: new THREE.Vector3(), yaw: Math.random() * 6.28, phase: Math.random() * 6.28 };
    this._place(a);
    this.animals.push(a);
  }

  /** Bereich, in dem Tiere leben: rund um die Figur */
  _win() {
    const p = this.game.player?.position;
    if (!p) return { minX: -40, maxX: 40, minZ: -30, maxZ: 10 };
    return { minX: Math.max(-GLUTSAND.width / 2 + 2, p.x - 26), maxX: Math.min(GLUTSAND.width / 2 - 2, p.x + 26),
      minZ: Math.max(GLUTSAND.zMin + 4, p.z - 30), maxZ: Math.min(GLUTSAND.zMax - 2, p.z + 22) };
  }

  _place(a, away) {
    const p = this.game.player?.position, W = this._win(), spots = this.detail.rockSpots;
    for (let i = 0; i < 24; i++) {
      let x, z;
      if (a.kind === 'lizard' && spots.length) {   // auf/an Felsen in der Nähe
        const near = spots.filter((s) => s.x > W.minX && s.x < W.maxX && s.z > W.minZ && s.z < W.maxZ);
        const s = (near.length ? near : spots)[Math.floor(Math.random() * (near.length || spots.length))];
        const ang = Math.random() * 6.28, r = (s.r || 0.3) + 0.25;
        x = s.x + Math.cos(ang) * r; z = s.z + Math.sin(ang) * r;
      } else { x = rand(W.minX, W.maxX); z = rand(W.minZ, W.maxZ); }
      if (this.world._insideDist(x, z) < 1 || this.T.isWet(x, z, 0.3)) continue;
      if (a.kind !== 'lizard' && this.world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.4)) continue;
      if (away && p && Math.hypot(x - p.x, z - p.z) < 18) continue;
      a.pos.set(x, this.world.heightAt(x, z), z);
      a.state = 'idle'; a.timer = rand(1, 4); a.o.visible = true;
      a.o.position.copy(a.pos);
      return;
    }
    a.o.visible = false; a.state = 'away'; a.timer = rand(1, 3);
  }

  _addHawk(i) {
    const m = this._model('hawk');
    if (!m) return;
    const A = this.D.animals;
    m.o.scale.setScalar(m.anim ? A.hawkScale : 1.6);
    m.o.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.animals.push({ kind: 'hawk', ...m, ang: (i / 3) * Math.PI * 2, h: rand(...A.hawkHeight), r: rand(...A.hawkRadius),
      speed: rand(0.22, 0.34) * (i % 2 ? 1 : -1), center: new THREE.Vector3(), flap: 0, flapT: rand(2, 6) });
  }

  // ---------------------------------------------------------------------------------
  //  Wehende Sandschleier: flache, lange Bänder dicht über dem Boden, ziehen mit dem Wind
  // ---------------------------------------------------------------------------------
  _buildVeils() {
    const n = Math.round(this.D.motion.veils * Math.min(1, Quality.g.particles ?? 1));
    const geo = new THREE.PlaneGeometry(9, 2.2, 6, 1).rotateX(-Math.PI / 2);
    this.veilMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsLib.fog, uColor: { value: new THREE.Color(P.sand).lerp(new THREE.Color(0xfff0d0), 0.3) }, uTime: { value: 0 }, uGust: { value: 1 } },
      vertexShader: /* glsl */`
        #include <fog_pars_vertex>
        attribute float aLife; attribute float aSeed; varying vec2 vUv; varying float vLife; varying float vSeed;
        void main() { vUv = uv; vLife = aLife; vSeed = aSeed;
          vec3 p = position; p.y += sin(uv.x * 6.0 + aSeed * 9.0) * 0.12;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <fog_pars_fragment>
        uniform vec3 uColor; uniform float uTime, uGust; varying vec2 vUv; varying float vLife; varying float vSeed;
        float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 q = vec2(vUv.x * 5.0 - uTime * 1.6 * uGust + vSeed * 7.0, vUv.y * 2.2);
          float streak = n(q) * 0.6 + n(q * 2.3 + 3.0) * 0.4;
          float edge = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
          float a = smoothstep(0.45, 0.85, streak) * edge * sin(3.14159 * vLife) * 0.32 * min(1.4, uGust);
          gl_FragColor = vec4(uColor, a);
          #include <fog_fragment>
        }`,
    });
    this.veils = new THREE.InstancedMesh(geo, this.veilMat, Math.max(1, n));
    this.veilLife = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n)), 1);
    geo.setAttribute('aLife', this.veilLife);
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n)).map(() => Math.random()), 1));
    this.veils.count = n;
    this.veils.frustumCulled = false;
    this.veils.renderOrder = 3;
    this.veils.userData.dynamic = true;
    this.veilList = Array.from({ length: n }, () => ({ x: 0, z: 0, t: 0, life: 1, init: true }));
    this.root.add(this.veils);
  }

  _updateVeils(dt, p) {
    if (!this.veils.count) return;
    const m = this._vm ||= new THREE.Matrix4(), q = this._vq ||= new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-WIND_DIR.y, WIND_DIR.x));
    const pos = this._vp ||= new THREE.Vector3(), sc = this._vs ||= new THREE.Vector3(1, 1, 1);
    const speed = 2.2 * this.wind.v;
    this.veilList.forEach((v, i) => {
      v.t += dt;
      if (v.init || v.t > v.life || Math.hypot(v.x - p.x, v.z - p.z) > 30) {
        v.x = p.x + rand(-24, 14); v.z = p.z + rand(-20, 10); v.life = rand(5, 10); v.t = v.init ? rand(0, v.life) : 0; v.init = false;
      }
      v.x += WIND_DIR.x * speed * dt; v.z += WIND_DIR.y * speed * dt;
      this.veilLife.array[i] = Math.min(1, v.t / v.life);
      pos.set(v.x, this.world.heightAt(v.x, v.z) + 0.25, v.z);
      sc.set(1 + (i % 3) * 0.3, 1, 1);
      this.veils.setMatrixAt(i, m.compose(pos, q, sc));
    });
    this.veils.instanceMatrix.needsUpdate = true;
    this.veilLife.needsUpdate = true;
    this.veilMat.uniforms.uTime.value = this.t;
    this.veilMat.uniforms.uGust.value = this.wind.v;
  }

  // ---------------------------------------------------------------------------------
  //  Sand weht von Dünenkämmen, Verwehungen und Felskanten (Punkte, die mit dem Wind davonfliegen)
  // ---------------------------------------------------------------------------------
  _buildSpray() {
    const n = Math.round(this.D.motion.spray * Math.min(1, Quality.g.particles ?? 1));
    const geo = new THREE.BufferGeometry();
    this.sprayPos = new Float32Array(Math.max(1, n) * 3);
    this.sprayAlpha = new Float32Array(Math.max(1, n));
    geo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sprayAlpha, 1));
    this.sprayMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(P.sand).lerp(new THREE.Color(0xfff4dc), 0.25) }, uPx: { value: 1 } },
      vertexShader: /* glsl */`attribute float aAlpha; uniform float uPx; varying float vA;
        void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = uPx * 34.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform vec3 uColor; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d); gl_FragColor = vec4(uColor, a * vA); }`,
    });
    this.spray = new THREE.Points(geo, this.sprayMat);
    this.spray.frustumCulled = false;
    this.spray.renderOrder = 4;
    this.spray.userData.dynamic = true;
    geo.setDrawRange(0, n);
    this.sprayList = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vy: 0, t: 1, life: 0 }));
    this.root.add(this.spray);
  }

  _sprayOrigin(p) {
    // Quellen: Verwehungen und Felsen in der Nähe, im Dünenmeer zusätzlich überall (Kämme)
    const inDunes = p.z < -75 && p.z > -150;
    const near = this._sprayNear ||= [];
    if (!near.length || Math.random() < 0.02) {
      near.length = 0;
      for (const d of [...this.detail.drifts, ...this.detail.rockSpots]) if (Math.abs(d.x - p.x) < 20 && Math.abs(d.z - p.z) < 18) near.push(d);
    }
    if (near.length && (!inDunes || Math.random() < 0.4)) {
      const s = near[Math.floor(Math.random() * near.length)];
      return { x: s.x + rand(-0.8, 0.8), z: s.z + rand(-0.8, 0.8) };
    }
    return inDunes || Math.random() < 0.3 ? { x: p.x + rand(-20, 16), z: p.z + rand(-18, 10) } : null;
  }

  _updateSpray(dt, p) {
    const n = this.sprayList.length;
    if (!n) return;
    const gust = this.wind.v, rate = (gust - 0.9) * 0.9;   // bei Böen deutlich mehr
    for (let i = 0; i < n; i++) {
      const s = this.sprayList[i];
      s.t += dt;
      if (s.t > s.life) {
        const o = Math.random() < rate * dt * 8 || s.life === 0 ? this._sprayOrigin(p) : null;
        if (!o) { this.sprayAlpha[i] = 0; continue; }
        s.x = o.x; s.z = o.z; s.y = this.world.heightAt(o.x, o.z) + 0.1; s.vy = rand(0.2, 0.7); s.t = 0; s.life = rand(1.2, 2.6);
      }
      const sp = (2.5 + gust * 2.5) * dt;
      s.x += WIND_DIR.x * sp; s.z += WIND_DIR.y * sp + Math.sin(this.t * 3 + i) * 0.3 * dt;
      s.y += s.vy * dt; s.vy -= 0.25 * dt;
      this.sprayPos[i * 3] = s.x; this.sprayPos[i * 3 + 1] = s.y; this.sprayPos[i * 3 + 2] = s.z;
      this.sprayAlpha[i] = Math.sin(Math.PI * s.t / s.life) * 0.55;
    }
    this.spray.geometry.attributes.position.needsUpdate = true;
    this.spray.geometry.attributes.aAlpha.needsUpdate = true;
    this.sprayMat.uniforms.uPx.value = Math.min(2, devicePixelRatio) * innerHeight / 720;
  }

  // ---------------------------------------------------------------------------------
  _sound(name, vol) { if (vol > 0.02) this.game.audio?.play(name, Math.min(1, vol)); }
  _distVol(x, z, range) {
    const p = this.game.player.position;
    return Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / range);
  }

  update(dt) {
    if (!this.game.player) return;
    this.t += dt;
    const p = this.game.player.position;
    if (this.wind.update(dt)) this._sound('gust', this.D.sounds.gust);
    updatePushers(this.game, { radius: 1.1, strength: 0.55, max: 8 });
    const fight = this.game._enemiesNearby?.() ? p : null;
    for (const a of this.animals) this._updateAnimal(a, dt, p, fight);
    this._updateVeils(dt, p);
    this._updateSpray(dt, p);
    this._updateProps(dt, p);
    // Wüstenwind: leises Rauschen, bei Böen lauter
    this.windLoop?.setGain(this.D.sounds.wind * (0.6 + (this.wind.v - 1) * 0.9));
    this.hawkT -= dt;
    if (this.hawkT <= 0) {
      this.hawkT = rand(...this.D.sounds.hawk.every);
      if (this.animals.some((a) => a.kind === 'hawk')) this._sound('hawk', this.D.sounds.hawk.vol);
    }
  }

  /** Zeltplanen flattern, Windrad dreht sich (schneller bei Böen) und knarrt */
  _updateProps(dt, p) {
    const g = this.wind.v;
    for (const t of this.detail.tents) {
      if (!t.flap) continue;
      t.flap.rotation.x = -0.15 - (0.25 + Math.sin(this.t * 7 + t.ph) * 0.12 + Math.sin(this.t * 13.7 + t.ph * 2) * 0.06) * (g - 0.4);
      t.flap.rotation.z = Math.sin(this.t * 4.3 + t.ph) * 0.08 * g;
    }
    this.creakT -= dt;
    for (const w of this.detail.windmills) {
      if (w.rotor) w.rotor.rotation.z += dt * (0.8 + (g - 1) * 2.4);
      if (this.creakT <= 0) {
        const v = this._distVol(w.x, w.z, this.D.sounds.creak.range);
        if (v > 0) { this._sound('creak', v * this.D.sounds.creak.vol); this.creakT = rand(3, 7); }
      }
    }
    const near = this.detail.tents.find((t) => Math.hypot(t.x - p.x, t.z - p.z) < 6);
    if (near && g > 1.4 && Math.random() < dt * 0.8) this._sound('rustle', this.D.sounds.cloth);
  }

  _threat(pos, range, p, fight) {
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < range || (fight && d < this.D.animals.fight)) return Math.atan2(pos.x - p.x, pos.z - p.z);
    return null;
  }

  _updateAnimal(a, dt, p, fight) {
    const A = this.D.animals;
    if (a.kind === 'hawk') return this._hawk(a, dt, p);
    if (a.kind === 'dog') return this._dog(a, dt, p, fight);
    if (a.state === 'away') { a.timer -= dt; if (a.timer <= 0) this._place(a, true); return; }
    if (Math.abs(a.pos.z - p.z) > 38 || Math.abs(a.pos.x - p.x) > 34) { this._place(a, true); return; }   // mitwandern
    if (a.kind === 'lizard') return this._lizard(a, dt, p, fight, A.flee.lizard);
    if (a.kind === 'jackrabbit') return this._hare(a, dt, p, fight, A.flee.jackrabbit);
    if (a.kind === 'beetle') return this._beetle(a, dt);
  }

  _move(a, speed, dt, r = 0.15) {
    const old = this._old ||= new THREE.Vector3();
    old.copy(a.pos);
    a.pos.x += Math.sin(a.yaw) * speed * dt; a.pos.z += Math.cos(a.yaw) * speed * dt;
    if (this.world._insideDist(a.pos.x, a.pos.z) < 0.5) { a.pos.copy(old); a.yaw += Math.PI * 0.7; return false; }
    this.world.resolveCollision(a.pos, r);
    a.pos.y = this.world.heightAt(a.pos.x, a.pos.z);
    return true;
  }

  _gone(a, p) {
    if (Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > 24) { a.o.visible = false; a.state = 'away'; a.timer = rand(...this.D.animals.respawn); }
  }

  /** Eidechse: sonnt sich (Kopfnicken), huscht in kurzen, schnellen Stößen; flieht blitzschnell */
  _lizard(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'flee') { a.state = 'flee'; a.timer = 2.5; this._sound('scurry', this._distVol(a.pos.x, a.pos.z, 10) * this.D.sounds.scurry); }
    a.timer -= dt;
    let speed = 0;
    const V = this.D.animals.speed;
    if (a.state === 'flee') {
      a.yaw = turn(a.yaw, (away ?? a.yaw) + Math.sin(this.t * 9 + a.phase) * 0.6, dt * 12);   // Zickzack
      speed = V.lizardRun;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(1, 3); }
      this._gone(a, p);
    } else if (a.state === 'dart') {
      speed = V.lizardDart;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(1.5, 4); }
    } else if (a.timer <= 0) { a.state = 'dart'; a.timer = rand(0.2, 0.5); a.yaw += rand(-2, 2); }
    if (speed) this._move(a, speed, dt, 0.05);
    if (a.anim) {   // Skelett: Sonnen, Liegestütze, Huschen mit S-Schwung
      driveAnimal(a, dt, null, speed);
      a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
      return;
    }
    const bob = a.state === 'idle' && Math.sin(this.t * 2 + a.phase) > 0.9 ? 0.02 : 0;   // Kopfnicken in der Sonne
    a.o.position.set(a.pos.x, a.pos.y + 0.02 + bob, a.pos.z);
    a.o.rotation.y = a.yaw;
    if (a.parts.tail) a.parts.tail.rotation.y = Math.sin(this.t * (speed ? 22 : 2) + a.phase) * (speed ? 0.6 : 0.15);
  }

  /** Präriehase: hockt, hoppelt; flieht in weiten Sprüngen */
  _hare(a, dt, p, fight, range) {
    const away = this._threat(a.pos, range, p, fight);
    if (away !== null && a.state !== 'flee') { a.state = 'flee'; a.timer = 4; this._sound('hop', this._distVol(a.pos.x, a.pos.z, 18)); }
    a.timer -= dt;
    let hop = 0;
    const V = this.D.animals.speed;
    if (a.state === 'flee') {
      a.yaw = turn(a.yaw, away ?? a.yaw, dt * 6);
      this._move(a, V.hareRun, dt); hop = 1;
      if (a.timer <= 0 && away === null) { a.state = 'idle'; a.timer = rand(2, 5); }
      this._gone(a, p);
    } else if (a.state === 'hop') {
      this._move(a, V.hareHop, dt); hop = 0.5;
      if (a.timer <= 0) { a.state = 'idle'; a.timer = rand(2, 6); }
    } else if (a.timer <= 0) { a.state = 'hop'; a.timer = rand(0.5, 1.2); a.yaw += rand(-1.5, 1.5); }
    if (a.anim) {
      driveAnimal(a, dt, null, hop === 1 ? V.hareRun : hop ? V.hareHop : 0);
      a.o.position.copy(a.pos); a.o.rotation.y = a.yaw;
      return;
    }
    a.phase += dt * (hop > 0.6 ? 8 : 10) * (hop ? 1 : 0);
    a.o.position.set(a.pos.x, a.pos.y + (hop ? Math.abs(Math.sin(a.phase)) * (hop > 0.6 ? 0.55 : 0.18) : 0), a.pos.z);
    a.o.rotation.y = a.yaw;
    a.o.rotation.x = hop > 0.6 ? -Math.cos(a.phase) * 0.25 : 0;
  }

  /** Käfer: krabbelt langsam, ändert oft die Richtung */
  _beetle(a, dt) {
    a.timer -= dt;
    if (a.timer <= 0) { a.timer = rand(0.8, 2.5); a.yaw += rand(-1.2, 1.2); a.state = Math.random() < 0.25 ? 'idle' : 'walk'; }
    if (a.state === 'walk') this._move(a, 0.35, dt, 0.02);
    a.o.position.set(a.pos.x, a.pos.y + 0.005, a.pos.z);
    a.o.rotation.y = a.yaw;
    a.o.scale.setScalar(1.6);
  }

  /** Falke: kreist hoch über der Figur, gleitet meist, schlägt ab und zu mit den Flügeln */
  _hawk(a, dt, p) {
    a.center.lerp(p, Math.min(1, dt * 0.15));
    if (a.center.lengthSq() === 0) a.center.copy(p);
    a.ang += a.speed * dt;
    const x = a.center.x + Math.cos(a.ang) * a.r, z = a.center.z + Math.sin(a.ang) * a.r - 6;
    a.o.position.set(x, a.h + Math.sin(this.t * 0.4 + a.r) * 0.6, z);
    const dir = a.speed > 0 ? a.ang + Math.PI / 2 : a.ang - Math.PI / 2;
    a.o.rotation.set(0, -dir + Math.PI / 2, 0, 'YXZ');
    a.o.rotation.z = a.speed > 0 ? 0.35 : -0.35;   // in die Kurve legen
    a.flapT -= dt;
    if (a.flapT <= 0) { a.flap = 1.2; a.flapT = rand(3, 7); }
    a.flap = Math.max(0, a.flap - dt);
    if (a.anim) { driveAnimal(a, dt, a.flap > 0 ? 'fly' : 'glide'); return; }
    const w = a.flap > 0 ? Math.sin(this.t * 9) * 0.6 : 0.08 + Math.sin(this.t * 0.8) * 0.04;
    if (a.parts.wing_l) { a.parts.wing_l.rotation.y = -w; a.parts.wing_r.rotation.y = w; }
  }

  /** Präriehund: steht am Bau und schaut sich um; kommt man näher, pfeift er und verschwindet im Loch */
  _dog(a, dt, p, fight) {
    const d = Math.hypot(a.b.x - p.x, a.b.z - p.z);
    const danger = d < this.D.animals.flee.prairieDog || (fight && d < this.D.animals.fight);
    if (danger && a.want > 0) { a.want = 0; a.timer = rand(3, 7); this._sound('squeak', this._distVol(a.b.x, a.b.z, 16) * this.D.sounds.squeak); }
    a.timer -= dt;
    if (!danger && a.want === 0 && a.timer <= 0) { a.want = 1; a.timer = rand(2, 6); }
    if (a.want && a.timer <= 0) { a.timer = rand(1.5, 4); a.look = rand(-1.2, 1.2); }
    a.up += ((a.want ? 1 : 0) - a.up) * Math.min(1, dt * (a.want ? 2 : 9));
    // Skelett: Männchen machen, umschauen, Warnruf; beim Abtauchen geduckt
    if (a.anim) driveAnimal(a, dt, a.want ? null : 'alert', 0, !a.want);
    a.o.position.y = a.y - (a.anim ? this.D.animals.dogSink : 0.42) * (1 - a.up);
    a.o.visible = a.up > 0.05;
    a.o.rotation.y = turn(a.o.rotation.y, a.look + Math.atan2(p.x - a.b.x, p.z - a.b.z) * 0.3, dt * 3);
  }

  dispose() {
    this.windLoop?.stop(); this.windLoop = null;
    resetWind();
  }
}
