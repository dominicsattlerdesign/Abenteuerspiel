import * as THREE from 'three';
import { Quality } from './Quality.js';
import { glowTexture } from './World.js';
import { fxLevel } from './SpellFx.js';

/**
 * Wucht-Effekte für Angriffe (kinderfreundlich: Staub, Funken, Sterne – nichts Brutales).
 *   stars      kleine Sternchen springen beim Treffer heraus
 *   glint      Metallglanz-Blitz am Treffpunkt
 *   dust…      Staubwolken (normal gemischt, nicht leuchtend): Ring, Sog, Wirbel
 *   chunks     Erdbrocken und Steinchen fliegen beim Aufprall
 *   cracks     Bodenrisse, die langsam verblassen (optional glühend = Feuer-Upgrade)
 *   shockwave  Druckwellen-Ring am Boden · marker  Landepunkt-Anzeige
 * Alles liegt in festen Pools → wenige Draw-Calls.
 */
const MAX_DUST = 360, MAX_STARS = 48, MAX_CHUNKS = 64;

let _starTex = null, _glintTex = null, _puffTex = null;
const crackTex = [];

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fünfzackiger Stern mit weichem Schein */
function starTexture() {
  return _starTex ||= canvasTex(64, (g, s) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,220,0.7)'); gr.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22;
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = '#fff6c8'; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(200,140,40,0.9)'; g.stroke();
  });
}

/** Vierstrahliger Glanz (Metall blitzt auf) */
function glintTexture() {
  return _glintTex ||= canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 40);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,246,210,0.7)'); gr.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    for (const [w, h] of [[120, 7], [7, 120]]) {
      const lg = g.createRadialGradient(64, 64, 0, 64, 64, 60);
      lg.addColorStop(0, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(64 - w / 2, 64 - h / 2, w, h);
    }
  });
}

/** Weiches Staub-Wölkchen (etwas unregelmäßig) */
function puffTexture() {
  return _puffTex ||= canvasTex(64, (g, s) => {
    for (let i = 0; i < 6; i++) {
      const x = 32 + (Math.random() - 0.5) * 18, y = 32 + (Math.random() - 0.5) * 18, r = 12 + Math.random() * 10;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
  });
}

/** Bodenriss: verästelte Linien vom Mittelpunkt aus (glow = glühende Variante) */
function crackTexture(variant, glow) {
  const key = variant + (glow ? 'g' : '');
  return crackTex[key] ||= canvasTex(256, (g) => {
    let seed = 7 + variant * 31;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const lines = [];
    const branch = (x, y, a, len, w, depth) => {
      const pts = [[x, y]];
      for (let i = 0; i < 5; i++) {
        a += (rnd() - 0.5) * 0.9;
        x += Math.cos(a) * len / 5; y += Math.sin(a) * len / 5;
        pts.push([x, y]);
        if (depth < 2 && rnd() < 0.3) branch(x, y, a + (rnd() < 0.5 ? 0.8 : -0.8), len * 0.5, w * 0.6, depth + 1);
      }
      lines.push({ pts, w });
    };
    const n = 7 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) branch(128, 128, (i / n) * Math.PI * 2 + rnd() * 0.5, 70 + rnd() * 45, 7, 0);
    g.lineCap = g.lineJoin = 'round';
    // dunkle Spalte mit hellerem, aufgeworfenem Rand
    for (const pass of glow ? [[16, 'rgba(255,120,30,0.35)'], [7, 'rgba(255,190,80,0.95)'], [3, 'rgba(255,245,200,1)']]
      : [[3.5, 'rgba(190,160,120,0.55)'], [1, 'rgba(48,30,20,0.95)']]) {
      for (const l of lines) {
        g.beginPath();
        l.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.lineWidth = l.w * (glow ? pass[0] / 7 : 1) + (glow ? 0 : pass[0]);
        g.strokeStyle = pass[1]; g.stroke();
      }
    }
    // dunkle Delle in der Mitte
    if (!glow) {
      const gr = g.createRadialGradient(128, 128, 0, 128, 128, 46);
      gr.addColorStop(0, 'rgba(40,26,16,0.55)'); gr.addColorStop(1, 'rgba(40,26,16,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }
  });
}

export class ImpactFx {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'impactFx';
    scene.add(this.group);

    // --- Staub: Punkte mit normaler Mischung (Additiv würde Staub leuchten lassen) ---
    this.dust = Array.from({ length: MAX_DUST }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, grow: 1, drag: 2, grav: 0, a: 1 }));
    this.dustNext = 0;
    this.dPos = new Float32Array(MAX_DUST * 3);
    this.dCol = new Float32Array(MAX_DUST * 3);
    this.dSize = new Float32Array(MAX_DUST);
    this.dAlpha = new Float32Array(MAX_DUST);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(this.dPos, 3));
    dg.setAttribute('color', new THREE.BufferAttribute(this.dCol, 3));
    dg.setAttribute('size', new THREE.BufferAttribute(this.dSize, 1));
    dg.setAttribute('alpha', new THREE.BufferAttribute(this.dAlpha, 1));
    this.dustMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: puffTexture() }, scale: { value: innerHeight / 2 } },
      vertexShader: `attribute float size; attribute float alpha; varying vec3 vC; varying float vA; uniform float scale;
        void main() { vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
        void main() { float a = texture2D(map, gl_PointCoord).a * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }`,
      vertexColors: true, transparent: true, depthWrite: false,
    });
    this.dustPts = new THREE.Points(dg, this.dustMat);
    this.dustPts.frustumCulled = false;
    this.dustPts.renderOrder = 2;
    this.group.add(this.dustPts);
    addEventListener('resize', () => { this.dustMat.uniforms.scale.value = innerHeight / 2; });

    // --- Sternchen & Glanzblitze: Sprites ---
    this.stars = [];
    for (let i = 0; i < MAX_STARS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), transparent: true, depthWrite: false, depthTest: false }));
      s.visible = false; s.renderOrder = 5;
      this.group.add(s);
      this.stars.push({ s, life: 0, max: 1, v: new THREE.Vector3(), spin: 0, size: 0.3 });
    }
    this.starNext = 0;
    this.glints = [];
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTexture(), transparent: true, depthWrite: false,
        depthTest: false, blending: THREE.AdditiveBlending, color: 0xfff4d8 }));
      s.visible = false; s.renderOrder = 6;
      this.group.add(s);
      this.glints.push({ s, life: 0, max: 0.12, size: 1 });
    }
    this.glintNext = 0;

    // --- Erdbrocken: ein InstancedMesh ---
    const cg = new THREE.DodecahedronGeometry(1, 0);
    this.chunkMesh = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), MAX_CHUNKS);
    this.chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chunkMesh.castShadow = true;
    this.chunkMesh.frustumCulled = false;
    this.chunkMesh.count = MAX_CHUNKS;
    this.chunkData = Array.from({ length: MAX_CHUNKS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(),
      r: new THREE.Euler(), w: new THREE.Vector3(), s: 0.1 }));
    const col = new THREE.Color();
    for (let i = 0; i < MAX_CHUNKS; i++) {
      col.setHex([0x7a5a3c, 0x8a6a48, 0x6f6a62, 0x9a948a, 0x5e4630][i % 5]);
      this.chunkMesh.setColorAt(i, col);
    }
    this._hideAllChunks();
    this.chunkNext = 0;
    this.group.add(this.chunkMesh);

    this.decals = [];   // Risse, Druckwellen, Landemarker
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3();
  }

  _hideAllChunks() {
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_CHUNKS; i++) this.chunkMesh.setMatrixAt(i, m);
    this.chunkMesh.instanceMatrix.needsUpdate = true;
  }

  // -------------------------------------------------------------------------
  //  Treffer
  // -------------------------------------------------------------------------
  /** Sternchen springen aus dem Treffpunkt (in Schlagrichtung `dir`) */
  starBurst(at, n, dir = null) {
    for (let i = 0; i < n; i++) {
      const st = this.stars[this.starNext]; this.starNext = (this.starNext + 1) % MAX_STARS;
      const a = Math.random() * Math.PI * 2, sp = 2.5 + Math.random() * 2.5;
      st.v.set(Math.cos(a) * sp, 3.5 + Math.random() * 3, Math.sin(a) * sp);
      if (dir) st.v.addScaledVector(dir, 2.5);
      st.s.position.copy(at);
      st.life = st.max = 0.45 + Math.random() * 0.25;
      st.size = 0.26 + Math.random() * 0.16;
      st.spin = (Math.random() - 0.5) * 14;
      st.s.visible = true;
    }
  }

  /** Metallglanz-Blitz: ganz kurz, groß, hell */
  glint(at, size = 1) {
    const g = this.glints[this.glintNext]; this.glintNext = (this.glintNext + 1) % this.glints.length;
    g.s.position.copy(at);
    g.life = g.max = 0.11;
    g.size = size * 1.3;
    g.s.material.rotation = Math.random() * 0.8 - 0.4;
    g.s.visible = true;
  }

  // -------------------------------------------------------------------------
  //  Staub
  // -------------------------------------------------------------------------
  _dust(x, y, z, o) {
    if (!Quality.particle(fxLevel().particles)) return;   // Grafikstufe: weniger Partikel
    const i = this.dustNext; this.dustNext = (this.dustNext + 1) % MAX_DUST;
    const p = this.dust[i];
    Object.assign(p, { life: o.life, max: o.life, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, size: o.size,
      grow: o.grow ?? 1.8, drag: o.drag ?? 3, grav: o.grav ?? 0, a: o.alpha ?? 0.8, delay: o.delay || 0 });
    const c = new THREE.Color(o.color ?? 0xd8c4a0);
    this.dCol[i * 3] = c.r; this.dCol[i * 3 + 1] = c.g; this.dCol[i * 3 + 2] = c.b;
    this.dPos[i * 3] = x; this.dPos[i * 3 + 1] = y; this.dPos[i * 3 + 2] = z;
  }

  /** Staubring, der sich am Boden ausbreitet (Abschluss-Schlag, Landung) */
  dustRing(at, radius = 2, n = 26, color = 0xd8c4a0) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, r = 0.3 + Math.random() * 0.3;
      const sp = radius * (3.2 + Math.random() * 1.2);
      this._dust(at.x + Math.cos(a) * r, 0.25, at.z + Math.sin(a) * r, {
        life: 0.55 + Math.random() * 0.35, vx: Math.cos(a) * sp, vy: 0.5 + Math.random() * 1.2, vz: Math.sin(a) * sp,
        size: 0.9 + Math.random() * 0.6, grow: 2.2, drag: 4.5, color, alpha: 0.75 });
    }
  }

  /** Große Staubwolke (Bodenstampfen) */
  dustCloud(at, radius = 3, color = 0xd2bc96) {
    this.dustRing(at, radius, 34, color);
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius * 0.6;
      this._dust(at.x + Math.cos(a) * r, 0.3 + Math.random() * 0.4, at.z + Math.sin(a) * r, {
        life: 1.0 + Math.random() * 0.6, vx: Math.cos(a) * 1.5, vy: 1.4 + Math.random() * 2.2, vz: Math.sin(a) * 1.5,
        size: 1.4 + Math.random() * 1.0, grow: 1.9, drag: 2.2, color, alpha: 0.6 });
    }
  }

  /** Staub wird angesaugt (Ausholen vor dem Sprung) – ein Aufruf pro Frame */
  dustGather(at, radius = 2.4, color = 0xe0d0b0) {
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2, r = radius * (0.8 + Math.random() * 0.4);
      const t = 0.32;
      this._dust(at.x + Math.cos(a) * r, 0.15, at.z + Math.sin(a) * r, {
        life: t, vx: -Math.cos(a) * r / t, vy: 0.6, vz: -Math.sin(a) * r / t,
        size: 0.45 + Math.random() * 0.3, grow: 0.3, drag: 0.2, color, alpha: 0.7 });
    }
  }

  /** Staubwirbel um die Figur (Wirbelschlag) – ein Aufruf pro Frame */
  dustSwirl(at, angle, radius = 1.8, color = 0xdccaa6) {
    for (let i = 0; i < 2; i++) {
      const a = angle + Math.random() * 0.6, r = radius * (0.7 + Math.random() * 0.4);
      const tx = -Math.sin(a), tz = Math.cos(a);   // tangential (Drehrichtung)
      this._dust(at.x + Math.cos(a) * r, 0.15 + Math.random() * 0.2, at.z + Math.sin(a) * r, {
        life: 0.5, vx: tx * 4 + Math.cos(a) * 1.5, vy: 0.8, vz: tz * 4 + Math.sin(a) * 1.5,
        size: 0.6 + Math.random() * 0.4, grow: 2, drag: 3, color, alpha: 0.55 });
    }
  }

  /** Ein paar Staubwölkchen beim Ausfallschritt */
  dustStep(at, dir, color = 0xd8c4a0) {
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      this._dust(at.x + Math.cos(a) * 0.2, 0.12, at.z + Math.sin(a) * 0.2, {
        life: 0.4 + Math.random() * 0.2, vx: Math.cos(a) * 1.2 - dir.x * 1.5, vy: 0.4, vz: Math.sin(a) * 1.2 - dir.z * 1.5,
        size: 0.45 + Math.random() * 0.25, grow: 1.8, drag: 4, color, alpha: 0.6 });
    }
  }

  // -------------------------------------------------------------------------
  //  Erdbrocken, Risse, Druckwelle, Landemarker
  // -------------------------------------------------------------------------
  chunks(at, n = 14, radius = 2) {
    for (let i = 0; i < n; i++) {
      const c = this.chunkData[this.chunkNext]; this.chunkNext = (this.chunkNext + 1) % MAX_CHUNKS;
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius * 0.45, sp = 2 + Math.random() * 4;
      c.p.set(at.x + Math.cos(a) * r, 0.1, at.z + Math.sin(a) * r);
      c.v.set(Math.cos(a) * sp, 5 + Math.random() * 5, Math.sin(a) * sp);
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
      c.s = 0.06 + Math.random() * 0.1;
      c.life = 1.4 + Math.random() * 0.6;
      c.bounced = false;
    }
  }

  _decal(at, size, tex, { y = 0.035, life = 2, fadeIn = 0, additive = false, opacity = 1, grow = 0, rot = Math.random() * 6.28 } = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive }));
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(at.x, y, at.z);
    m.scale.setScalar(size);
    m.renderOrder = 1;
    this.group.add(m);
    const d = { m, life, max: life, fadeIn, opacity, grow, size };
    this.decals.push(d);
    return d;
  }

  /** Bodenrisse am Aufprallpunkt (fire = glühende Risse, z. B. durch ein Upgrade) */
  cracks(at, size = 3.6, life = 2.6, fire = false) {
    const v = Math.floor(Math.random() * 3);
    this._decal(at, size, crackTexture(v, false), { life, opacity: 0.95 });
    if (fire) this._decal(at, size, crackTexture(v, true), { y: 0.04, life: life * 0.8, additive: true, opacity: 1 });
  }

  /** Druckwelle: heller Ring, der schnell nach außen läuft */
  shockwave(at, radius = 3.4, color = 0xfff0c8) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(at.x, 0.12, at.z);
    this.group.add(m);
    this.decals.push({ m, life: 0.42, max: 0.42, ring: radius, opacity: 0.9 });
    // zweiter, weicher Ring hinterher
    const m2 = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 48), new THREE.MeshBasicMaterial({
      color: 0xd8c4a0, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    m2.rotation.x = -Math.PI / 2;
    m2.position.set(at.x, 0.1, at.z);
    this.group.add(m2);
    this.decals.push({ m: m2, life: 0.6, max: 0.6, ring: radius * 0.85, opacity: 0.5 });
  }

  /** Landepunkt vor dem Sprung: dezenter Ring + Füllung, die sich zusammenzieht. Rückgabe: { set(k), remove() } */
  marker(at, radius, color = 0xfff0c8) {
    const g = new THREE.Group();
    g.position.set(at.x, 0.06, at.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = fill.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(radius); fill.scale.setScalar(radius);
    g.add(ring, fill);
    this.group.add(g);
    return {
      group: g,
      set: (k) => {
        ring.material.opacity = 0.18 + k * 0.32;
        fill.material.opacity = 0.05 + k * 0.1;
        fill.scale.setScalar(radius * (0.25 + k * 0.75));
      },
      move: (p) => g.position.set(p.x, 0.06, p.z),
      remove: () => {
        this.group.remove(g);
        for (const m of [ring, fill]) { m.geometry.dispose(); m.material.dispose(); }
      },
    };
  }

  // -------------------------------------------------------------------------
  update(dt, camera) {
    // Staub
    for (let i = 0; i < MAX_DUST; i++) {
      const p = this.dust[i];
      if (p.life <= 0) { this.dSize[i] = 0; continue; }
      p.life -= dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp; p.vz *= damp; p.vy = p.vy * damp + p.grav * dt;
      this.dPos[i * 3] += p.vx * dt; this.dPos[i * 3 + 1] += p.vy * dt; this.dPos[i * 3 + 2] += p.vz * dt;
      const k = Math.max(0, p.life / p.max);
      this.dSize[i] = p.size * (1 + (1 - k) * (p.grow - 1));
      this.dAlpha[i] = p.a * Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 8 + 0.3);
    }
    const a = this.dustPts.geometry.attributes;
    a.position.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = a.color.needsUpdate = true;

    // Sterne
    for (const st of this.stars) {
      if (st.life <= 0) continue;
      st.life -= dt;
      if (st.life <= 0) { st.s.visible = false; continue; }
      st.v.y -= 14 * dt;
      st.v.multiplyScalar(Math.exp(-1.5 * dt));
      st.s.position.addScaledVector(st.v, dt);
      const k = st.life / st.max, t = 1 - k;
      const pop = t < 0.15 ? t / 0.15 * 1.3 : 1.3 - Math.min(0.3, (t - 0.15) * 1.5);
      st.s.scale.setScalar(st.size * pop * Math.min(1, k * 3));
      st.s.material.rotation += st.spin * dt;
      st.s.material.opacity = Math.min(1, k * 3);
    }
    // Glanzblitze
    for (const g of this.glints) {
      if (g.life <= 0) continue;
      g.life -= dt;
      if (g.life <= 0) { g.s.visible = false; continue; }
      const k = g.life / g.max;
      g.s.scale.setScalar(g.size * (0.6 + (1 - k) * 0.8));
      g.s.material.opacity = k;
    }
    // Brocken: fallen, springen einmal auf, bleiben kurz liegen und versinken
    let any = false;
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const c = this.chunkData[i];
      if (c.life <= 0) continue;
      any = true;
      c.life -= dt;
      c.v.y -= 22 * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < c.s * 0.6) {
        c.p.y = c.s * 0.6;
        if (!c.bounced) { c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; c.bounced = true; }
        else { c.v.set(0, 0, 0); c.w.multiplyScalar(0.8); }
      }
      c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
      const shrink = Math.min(1, c.life / 0.4);
      this._q.setFromEuler(c.r);
      this._m.compose(c.p, this._q, this._v.setScalar(c.life > 0 ? c.s * shrink : 0));
      this.chunkMesh.setMatrixAt(i, this._m);
    }
    if (any || this._chunksDirty) this.chunkMesh.instanceMatrix.needsUpdate = true;
    this._chunksDirty = any;

    // Risse, Ringe
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      const k = Math.max(0, d.life / d.max), t = 1 - k;
      if (d.ring) {
        const e = 1 - (1 - t) ** 3;
        d.m.scale.setScalar(d.ring * (0.15 + e * 0.85));
        d.m.material.opacity = d.opacity * k;
      } else {
        // Risse: sofort da (mit kurzem „Aufreißen“), dann langsam verblassen
        d.m.scale.setScalar(d.size * Math.min(1, 0.55 + t * 12));
        d.m.material.opacity = d.opacity * Math.min(1, k * 2.5);
      }
      if (d.life <= 0) {
        this.group.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose();
        this.decals.splice(i, 1);
      }
    }
  }
}

/** Leuchtpunkt, der an einem Objekt hängt (z. B. Waffe glüht beim Ausholen). Rückgabe: Sprite mit .setGlow(k) */
export function makeGlow(color = 0xfff0c0, size = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending }));
  s.renderOrder = 4;
  s.setGlow = (k) => { s.material.opacity = k; s.scale.setScalar(size * (0.5 + k * 0.7)); s.visible = k > 0.01; };
  s.setGlow(0);
  return s;
}
