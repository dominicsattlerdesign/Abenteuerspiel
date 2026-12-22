import * as THREE from 'three';
import { Quality } from './Quality.js';
import { FROST_DETAIL } from '../data/frostDetail.js';

/**
 * Schnee-Wetter der Frostzinnen (Werte: src/data/frostDetail.js, Stufen: src/data/graphics.js → snow, trails, trailRes):
 *  - Snowfall   Flocken um die Kamera (ein Punkt-Mesh, Bewegung ganz im Shader); Stärke 0–1, Sturm treibt seitwärts
 *  - Trails     Fußspuren/Schleifspuren, die sich langsam wieder mit Schnee füllen:
 *               'map'   Spur-Textur (Canvas) um die Figur, als Multiplizier-Schicht knapp über dem Boden
 *               'decal' einzelne Abdrücke (sehr niedrige Stufe)
 *  - Puffs      Atemwolken und aufstiebender Pulverschnee (ein Punkt-Mesh)
 *  - Glitter    feines Glitzern auf dem Schnee rund um die Figur
 */
const rand = (a, b) => a + Math.random() * (b - a);
const SHADOW = new THREE.Color(0x8ea4c4);   // Farbe einer tiefen Spur (kühler Schatten im Schnee)

// -----------------------------------------------------------------------------------------
//  Schneefall
// -----------------------------------------------------------------------------------------
export class Snowfall {
  constructor(root) {
    const S = FROST_DETAIL.snowfall;
    this.max = Math.round((Quality.g.snow ?? 1000) * 2);   // im Sturm bis doppelt so viele sichtbar
    const geo = new THREE.BufferGeometry();
    const seed = new Float32Array(this.max * 3), rnd = new Float32Array(this.max * 2);
    for (let i = 0; i < this.max; i++) {
      seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random();
      rnd[i * 2] = Math.random(); rnd[i * 2 + 1] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...S.box) },
        uTime: { value: 0 }, uAmount: { value: 0 }, uWind: { value: new THREE.Vector2() }, uPx: { value: 1 },
        uSpeed: { value: new THREE.Vector2(...S.speed) }, uDrift: { value: S.drift }, uColor: { value: new THREE.Color(0xf4f8ff) },
      },
      vertexShader: /* glsl */`
        attribute vec2 aRnd;
        uniform vec3 uCenter, uBox; uniform float uTime, uAmount, uPx, uDrift; uniform vec2 uWind, uSpeed;
        varying float vA;
        void main() {
          // Flocke i ist nur sichtbar, solange ihr Zufallswert unter der Stärke liegt (0..1 normal, bis 2 Sturm)
          float on = step(aRnd.x * 2.0, uAmount);
          float sp = mix(uSpeed.x, uSpeed.y, aRnd.y) * (1.0 + uAmount * 0.35);
          vec3 p = position * uBox;
          p.y -= uTime * sp;
          p.x += sin(uTime * (0.6 + aRnd.y) + aRnd.x * 40.0) * uDrift + uWind.x * uTime * (0.7 + aRnd.y * 0.6);
          p.z += cos(uTime * (0.5 + aRnd.x) + aRnd.y * 30.0) * uDrift + uWind.y * uTime * (0.7 + aRnd.y * 0.6);
          vec3 lo = uCenter - uBox * 0.5;
          vec3 w = lo + mod(p - lo, uBox);   // um die Kamera „mitwandern“: Flocken bleiben in der Welt stehen
          vec4 mv = modelViewMatrix * vec4(w, 1.0);
          float d = -mv.z;
          vA = on * smoothstep(0.5, 3.0, d) * (1.0 - smoothstep(uBox.z * 0.45, uBox.z * 0.62, d)) * (0.55 + aRnd.y * 0.45);
          gl_PointSize = on * uPx * (0.08 + aRnd.x * 0.06) * 620.0 / max(d, 0.5);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; varying float vA;
        void main() { float r = length(gl_PointCoord - 0.5); if (vA < 0.01) discard;
          gl_FragColor = vec4(uColor, smoothstep(0.5, 0.15, r) * vA * 0.85); }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.userData.dynamic = true; this.points.userData.cull = 'none';
    root.add(this.points);
    this.amount = 0; this.target = 0;
    this.wind = new THREE.Vector2(); this._windTarget = new THREE.Vector2();
    this._off = new THREE.Vector2();
  }

  /** amount 0–1 (Schneefall), bis 2 = Schneesturm; wind: Treiben (m/s) als Vector2 (x, z) */
  set(amount, wx = 0, wz = 0) { this.target = amount; this._windTarget.set(wx, wz); }

  update(dt, camera, focus) {
    this.amount += (this.target - this.amount) * Math.min(1, dt * 0.5);
    this.wind.lerp(this._windTarget, Math.min(1, dt * 0.4));
    const u = this.mat.uniforms;
    u.uTime.value += dt;
    // Treiben aufsummieren statt Zeit × Wind (sonst springen alle Flocken, wenn sich der Wind ändert)
    this._off.addScaledVector(this.wind, dt);
    u.uWind.value.set(0, 0);
    u.uCenter.value.set(camera.position.x * 0.35 + focus.x * 0.65 - this._off.x, focus.y + 7, camera.position.z * 0.35 + focus.z * 0.65 - this._off.y);
    this.points.position.set(this._off.x, 0, this._off.y);
    u.uAmount.value = this.amount;
    u.uPx.value = Math.min(2, devicePixelRatio) * innerHeight / 900;
    this.points.visible = this.amount > 0.01;
  }

  dispose() { this.points.geometry.dispose(); this.mat.dispose(); this.points.removeFromParent(); }
}

// -----------------------------------------------------------------------------------------
//  Spuren im Schnee
// -----------------------------------------------------------------------------------------
export class Trails {
  /** @param {(x:number,z:number)=>number} heightAt  @param {(x:number,z:number)=>number} soft  0 = keine Spur (Eis, Weg), 1 = tiefer Schnee */
  constructor(root, heightAt, soft) {
    this.root = root; this.heightAt = heightAt; this.soft = soft;
    this.T = FROST_DETAIL.trails;
    this.mode = Quality.g.trails || 'map';
    this.fillK = 1;
    if (this.mode === 'map') this._buildMap(); else this._buildDecals();
  }

  // --- Spur-Textur -------------------------------------------------------------------
  _buildMap() {
    const res = this.res = Quality.g.trailRes || 256, span = this.T.span;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = res;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, res, res);
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.origin = new THREE.Vector2(Infinity, Infinity);
    const geo = new THREE.PlaneGeometry(span, span, 24, 24).rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uMap: { value: this.tex }, uShadow: { value: SHADOW } },
      vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap; uniform vec3 uShadow; varying vec2 vUv;
        void main() {
          float v = texture2D(uMap, vUv).r;
          // Rand des Abdrucks etwas heller als die Mitte: wirkt eingedrückt
          float px = 1.5 / ${this.res}.0;
          float n = (texture2D(uMap, vUv + vec2(px, 0.0)).r + texture2D(uMap, vUv - vec2(0.0, px)).r) * 0.5;
          float t = smoothstep(0.07, 0.75, v);
          float rim = clamp((n - v) * 2.5, 0.0, 0.35);
          float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          vec3 c = mix(vec3(1.0), uShadow, clamp(t * 0.85 + rim, 0.0, 1.0) * edge);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
    this.mesh.userData.dynamic = true; this.mesh.userData.cull = 'none';
    this.root.add(this.mesh);
    this.fadeT = 0; this.dirty = false; this.upT = 0;
  }

  _recenter(p) {
    const span = this.T.span, snap = span / 4;
    const nx = Math.round(p.x / snap) * snap, nz = Math.round(p.z / snap) * snap;
    if (nx === this.origin.x && nz === this.origin.y) return;
    const res = this.res, ctx = this.ctx;
    if (Number.isFinite(this.origin.x)) {
      // vorhandene Spuren mitschieben, Rest leeren
      const dx = (this.origin.x - nx) / span * res, dz = (this.origin.y - nz) / span * res;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(this.canvas, dx, dz);
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, res, res);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.origin.set(nx, nz);
    this.mesh.position.set(nx, 0, nz);
    const pos = this.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.heightAt(nx + pos.getX(i), nz + pos.getZ(i)) + 0.02);
    pos.needsUpdate = true;
    this.dirty = true;
  }

  /** Ein Abdruck: Ellipse (Länge l, Breite w in m), gedreht in Laufrichtung yaw; k = Tiefe 0–1 */
  stamp(x, z, yaw, l = 0.27, w = 0.13, k = 1) {
    k *= this.soft(x, z);
    if (k <= 0.02) return;
    if (this.mode !== 'map') return this._decal(x, z, yaw, l, w, k);
    const span = this.T.span, res = this.res;
    const u = ((x - this.origin.x) / span + 0.5) * res, v = ((z - this.origin.y) / span + 0.5) * res;
    if (u < 2 || v < 2 || u > res - 2 || v > res - 2) return;
    const ctx = this.ctx, s = res / span;
    ctx.save();
    ctx.translate(u, v); ctx.rotate(-yaw);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, l * 0.5 * s);
    const a = Math.min(1, k);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.65, `rgba(255,255,255,${a * 0.85})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.globalCompositeOperation = 'lighten';
    ctx.scale(w / l, 1);
    ctx.beginPath(); ctx.arc(0, 0, l * 0.5 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    this.dirty = true;
  }

  /** Schleifspur (z. B. rollender Splitterling, Schwanz): breite, weiche Linie */
  drag(x0, z0, x1, z1, w = 0.4, k = 0.7) {
    if (this.mode !== 'map') return this.stamp((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), Math.hypot(x1 - x0, z1 - z0) + w, w, k);
    k *= this.soft(x1, z1);
    if (k <= 0.02) return;
    const span = this.T.span, res = this.res, s = res / span, ctx = this.ctx;
    const P = (x, z) => [((x - this.origin.x) / span + 0.5) * res, ((z - this.origin.y) / span + 0.5) * res];
    const [u0, v0] = P(x0, z0), [u1, v1] = P(x1, z1);
    ctx.globalCompositeOperation = 'lighten';
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, k)})`;
    ctx.lineWidth = w * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    this.dirty = true;
  }

  // --- einfache Abdrücke (sehr niedrige Stufe) -----------------------------------------------
  _buildDecals() {
    const n = this.T.decals;
    const geo = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending,
      premultipliedAlpha: true, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    this.mesh.userData.dynamic = true; this.mesh.userData.cull = 'none';
    this.decals = Array.from({ length: n }, () => ({ age: Infinity, k: 0 }));
    this.next = 0;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, m);
    this.root.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  _decal(x, z, yaw, l, w, k) {
    const i = this.next; this.next = (i + 1) % this.decals.length;
    this.decals[i].age = 0; this.decals[i].k = k;
    this.mesh.setMatrixAt(i, this._m.compose(this._p.set(x, this.heightAt(x, z) + 0.02, z), this._q.setFromEuler(this._e.set(0, yaw, 0)), this._s.set(w, 1, l)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** snowing 0–1: frischer Schnee füllt die Spuren schneller */
  update(dt, p, snowing = 0) {
    const fill = this.T.fill + (this.T.fillSnow - this.T.fill) * Math.min(1, snowing);
    if (this.mode !== 'map') {
      const col = this.mesh.instanceColor.array, c = new THREE.Color();
      this.decals.forEach((d, i) => {
        if (d.age === Infinity) return;
        d.age += dt;
        const k = Math.max(0, 1 - d.age / fill) * d.k;
        c.setRGB(1, 1, 1).lerp(SHADOW, k * 0.85);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      });
      this.mesh.instanceColor.needsUpdate = true;
      return;
    }
    this._recenter(p);
    // Spuren füllen sich: alle 0,5 s ein Hauch Schwarz darüber (exponentiell; der Shader schneidet den Rest ab)
    this.fadeT += dt;
    if (this.fadeT > 0.5) {
      const a = 1 - Math.pow(0.08, this.fadeT / fill);
      this.fadeT = 0;
      this.ctx.globalCompositeOperation = 'source-over';
      this.ctx.fillStyle = `rgba(0,0,0,${a.toFixed(4)})`;
      this.ctx.fillRect(0, 0, this.res, this.res);
      this.dirty = true;
    }
    this.upT -= dt;
    if (this.dirty && this.upT <= 0) { this.tex.needsUpdate = true; this.dirty = false; this.upT = 1 / 20; }
  }

  dispose() {
    this.mesh?.geometry.dispose(); this.mat?.dispose(); this.tex?.dispose(); this.mesh?.removeFromParent();
  }
}

// -----------------------------------------------------------------------------------------
//  Atemwolken und Pulverschnee
// -----------------------------------------------------------------------------------------
export class Puffs {
  constructor(root, n = 160) {
    this.n = n;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.alpha = new Float32Array(n); this.size = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uPx: { value: 1 }, uColor: { value: new THREE.Color(0xf4f8ff) } },
      vertexShader: /* glsl */`attribute float aAlpha, aSize; uniform float uPx; varying float vA;
        void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = uPx * aSize * 600.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform vec3 uColor; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); if (vA < 0.005) discard; gl_FragColor = vec4(uColor, smoothstep(0.5, 0.05, d) * vA); }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.points.userData.dynamic = true; this.points.userData.cull = 'none';
    root.add(this.points);
    this.list = Array.from({ length: n }, () => ({ t: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0, s1: 0, a: 0 }));
    this.i = 0;
  }

  _emit(x, y, z, vx, vy, vz, life, s0, s1, a) {
    const q = this.list[this.i]; this.i = (this.i + 1) % this.n;
    Object.assign(q, { t: 0, life, x, y, z, vx, vy, vz, s0, s1, a });
  }

  /** Atemwolke vor dem Mund (dir = Blickrichtung) */
  breath(x, y, z, yaw, size = 0.5) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let k = 0; k < 3; k++) {
      const sp = rand(0.35, 0.6);
      this._emit(x + fx * 0.12, y, z + fz * 0.12, fx * sp + rand(-0.08, 0.08), rand(0.12, 0.25), fz * sp + rand(-0.08, 0.08),
        rand(1.1, 1.6), size * 0.25, size * rand(0.8, 1.1), 0.32);
    }
  }

  /** Schneefahne: Schnee weht von Graten und Dachfirsten (vx, vz = Wind) */
  drift(x, y, z, vx, vz, n = 3) {
    for (let j = 0; j < n; j++) {
      this._emit(x + rand(-0.8, 0.8), y + rand(0, 0.4), z + rand(-0.8, 0.8), vx * rand(0.7, 1.3), rand(0.3, 0.8), vz * rand(0.7, 1.3),
        rand(1.4, 2.4), 0.35, rand(1.0, 1.7), 0.32);
    }
  }

  /** Pulverschnee stiebt auf (Schritt, Treffer, Ausweichen); n Flocken, Stärke k */
  powder(x, y, z, n = 3, k = 1) {
    if (!Quality.particle()) return;
    for (let j = 0; j < n; j++) {
      const a = Math.random() * 6.28, sp = rand(0.4, 1.2) * k;
      this._emit(x + rand(-0.1, 0.1), y + 0.05, z + rand(-0.1, 0.1), Math.cos(a) * sp, rand(0.5, 1.4) * k, Math.sin(a) * sp,
        rand(0.5, 0.9), 0.12 * k, 0.35 * k, 0.55);
    }
  }

  update(dt) {
    for (let j = 0; j < this.n; j++) {
      const q = this.list[j];
      if (q.t >= q.life) { this.alpha[j] = 0; continue; }
      q.t += dt;
      const f = Math.min(1, q.t / q.life);
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      q.vx *= 1 - dt * 1.8; q.vz *= 1 - dt * 1.8; q.vy = q.vy * (1 - dt * 1.5) - dt * 0.6;
      this.pos[j * 3] = q.x; this.pos[j * 3 + 1] = q.y; this.pos[j * 3 + 2] = q.z;
      this.size[j] = q.s0 + (q.s1 - q.s0) * Math.sqrt(f);
      this.alpha[j] = q.a * Math.sin(Math.PI * Math.min(1, f * 1.3 + 0.0)) * (1 - f);
    }
    const g = this.points.geometry.attributes;
    g.position.needsUpdate = true; g.aAlpha.needsUpdate = true; g.aSize.needsUpdate = true;
    this.mat.uniforms.uPx.value = Math.min(2, devicePixelRatio) * innerHeight / 900;
  }

  dispose() { this.points.geometry.dispose(); this.mat.dispose(); this.points.removeFromParent(); }
}

// -----------------------------------------------------------------------------------------
//  Glitzern auf dem Schnee
// -----------------------------------------------------------------------------------------
export class Glitter {
  constructor(root, heightAt, soft, n = 260) {
    this.heightAt = heightAt; this.soft = soft; this.n = n;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3);
    const seed = new Float32Array(n).map(() => Math.random());
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uCam: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */`attribute float aSeed; uniform float uTime, uPx; uniform vec3 uCam; varying float vA;
        void main() {
          // funkelt nur kurz auf, wenn Blickwinkel und Zeit passen (wie Licht auf Eiskristallen)
          vec3 toCam = normalize(uCam - position);
          float tw = pow(max(0.0, sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 60.0 + dot(toCam.xz, vec2(9.0, 7.0)))), 24.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vA = tw * (1.0 - smoothstep(14.0, 24.0, -mv.z));
          gl_PointSize = uPx * (2.0 + aSeed * 2.5) * tw;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`varying float vA;
        void main() { vec2 c = gl_PointCoord - 0.5; float s = max(0.0, 1.0 - (abs(c.x) + abs(c.y)) * 2.2) + max(0.0, 1.0 - length(c) * 3.0);
          if (vA < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.98, 0.94) * s * vA, 1.0); }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 2;
    this.points.userData.dynamic = true; this.points.userData.cull = 'none';
    root.add(this.points);
    this.center = new THREE.Vector2(Infinity, Infinity);
  }

  update(dt, camera, p) {
    // Punkte neu verteilen, wenn die Figur weit gelaufen ist
    if (Math.hypot(p.x - this.center.x, p.z - this.center.y) > 8) {
      this.center.set(p.x, p.z);
      for (let i = 0; i < this.n; i++) {
        let x = 0, z = 0;
        for (let k = 0; k < 4; k++) { x = p.x + rand(-20, 20); z = p.z + rand(-20, 12); if (this.soft(x, z) > 0.5) break; }
        this.pos[i * 3] = x; this.pos[i * 3 + 1] = this.heightAt(x, z) + 0.04; this.pos[i * 3 + 2] = z;
      }
      this.points.geometry.attributes.position.needsUpdate = true;
    }
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uCam.value.copy(camera.position);
    this.mat.uniforms.uPx.value = Math.min(2, devicePixelRatio) * innerHeight / 900;
  }

  dispose() { this.points.geometry.dispose(); this.mat.dispose(); this.points.removeFromParent(); }
}
