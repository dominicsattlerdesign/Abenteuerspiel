import * as THREE from 'three';
import { Models } from './Models.js';
import { Quality } from './Quality.js';
import { glowTexture } from './World.js';
import { LAKE, lakeE, FROST } from '../data/frostzinnen.js';
import { PALETTE as P } from '../data/palette.js';

/**
 * Besondere Orte und Effekte der Frostzinnen (von FrostLife gestartet und jedes Bild aktualisiert):
 *  Flames    Feuerschalen, Laternen, Feuer in den Orten: flackernde Flammen, Funken, warmes Punktlicht (Lichtbudget)
 *  LakeIce   zugefrorener Bergsee: Eisfläche mit Rissen, Luftblasen und klaren Stellen, darunter dunkles Wasser und Fische
 *  CloudSea  Wolkenmeer unter dem Gipfel (der Berg fällt am Rand steil ab)
 *  Aurora    Polarlicht über dem Gipfel (Grafikstufe: aurora)
 */
const rand = (a, b) => a + Math.random() * (b - a);

// -----------------------------------------------------------------------------------------
//  Flammen
// -----------------------------------------------------------------------------------------
let _flameTex = null;
function flameTexture() {
  if (_flameTex) return _flameTex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const g = cv.getContext('2d');
  // Tropfenform: unten breit und hell, oben spitz
  const grd = g.createRadialGradient(32, 92, 2, 32, 80, 44);
  grd.addColorStop(0, 'rgba(255,255,230,1)');
  grd.addColorStop(0.35, 'rgba(255,220,140,0.9)');
  grd.addColorStop(1, 'rgba(255,140,60,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(46, 44, 60, 70, 56, 96);
  g.bezierCurveTo(52, 122, 12, 122, 8, 96);
  g.bezierCurveTo(4, 70, 18, 44, 32, 4);
  g.fill();
  _flameTex = new THREE.CanvasTexture(cv);
  return _flameTex;
}

export class Flames {
  /** list: [{ x, y, z, s, lantern?, warm? }] (y = Höhe der Glut über dem Boden) */
  constructor(root, list, heightAt) {
    this.root = root;
    this.fires = [];
    const ftex = flameTexture(), gtex = glowTexture();
    const many = Quality.particle?.() !== false;
    for (const f of list) {
      const y0 = (f.ground ? f.y : heightAt(f.x, f.z) + f.y);
      const fire = { ...f, y0, sprites: [], ph: Math.random() * 6, spark: rand(0, 0.3) };
      if (!f.lantern) {
        for (let k = 0; k < 3; k++) {
          const mat = new THREE.SpriteMaterial({ map: ftex, color: k ? 0xff9a48 : 0xffd27a, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, opacity: 0.85 });
          const s = new THREE.Sprite(mat);
          s.center.set(0.5, 0.12);
          s.position.set(f.x + rand(-0.08, 0.08) * f.s, y0 - 0.05, f.z + rand(-0.08, 0.08) * f.s);
          root.add(s);
          fire.sprites.push({ s, mat, k, ph: rand(0, 6) });
        }
      }
      const gm = new THREE.SpriteMaterial({ map: gtex, color: 0xffa050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
      const glow = new THREE.Sprite(gm);
      glow.scale.setScalar(f.lantern ? 1.4 : 3.2 * f.s);
      glow.position.set(f.x, y0 + (f.lantern ? 0 : 0.35 * f.s), f.z);
      root.add(glow);
      fire.glow = { s: glow, mat: gm };
      // warmes Punktlicht: wie viele leuchten, entscheidet das Lichtbudget (graphics.js → lights)
      if (!f.lantern || f.light) {
        const l = new THREE.PointLight(0xff9448, f.lantern ? 1.4 : 3.2 * f.s, f.lantern ? 6 : 9 * f.s, 1.6);
        l.position.set(f.x, y0 + 0.8, f.z);
        root.add(l);
        fire.light = l; fire.li = l.intensity;
      }
      this.fires.push(fire);
    }
    // Funken: kleine Punkte, steigen auf und verglühen
    const N = many ? 72 : 24;
    this.sparks = Array.from({ length: N }, () => ({ t: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
    const geo = new THREE.BufferGeometry();
    this.sp = new Float32Array(N * 3); this.sa = new Float32Array(N);
    geo.setAttribute('position', new THREE.BufferAttribute(this.sp, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sa, 1));
    this.sparkMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPx: { value: 1 } },
      vertexShader: /* glsl */`attribute float aAlpha; uniform float uPx; varying float vA;
        void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = uPx * 40.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); if (vA < 0.01) discard; gl_FragColor = vec4(1.0, 0.72, 0.35, smoothstep(0.5, 0.0, d) * vA); }`,
    });
    this.points = new THREE.Points(geo, this.sparkMat);
    this.points.frustumCulled = false; this.points.userData.dynamic = true; this.points.userData.cull = 'none';
    root.add(this.points);
    this.si = 0;
  }

  /** nächste wärmende Feuerstelle (für die Kälte, cold.js) */
  nearest(x, z) {
    let best = null, bd = Infinity;
    for (const f of this.fires) {
      if (f.lantern) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bd) { bd = d; best = f; }
    }
    return best ? { fire: best, d: bd } : null;
  }

  update(dt, t, p, wind = 0) {
    for (const f of this.fires) {
      const near = !p || Math.abs(f.z - p.z) < 45;
      f.glow.s.visible = near;
      for (const q of f.sprites) {
        q.s.visible = near;
        if (!near) continue;
        const fl = 0.75 + Math.sin(t * 9 + q.ph) * 0.12 + Math.sin(t * 23 + q.ph * 2) * 0.08;
        const h = (q.k ? 0.75 : 1.05) * f.s * fl, w = (q.k ? 0.55 : 0.42) * f.s * (1.1 - fl * 0.2);
        q.s.scale.set(w, h, 1);
        q.s.position.x = f.x + Math.sin(t * 3 + q.ph) * 0.04 * f.s + wind * 0.08 * f.s;
        q.mat.opacity = (q.k ? 0.6 : 0.85) * (0.85 + Math.sin(t * 13 + q.ph) * 0.15);
      }
      const flick = 0.82 + Math.sin(t * 7.3 + f.ph) * 0.1 + Math.sin(t * 17.1 + f.ph) * 0.08;
      f.glow.mat.opacity = (f.lantern ? 0.42 : 0.5) * flick;
      if (f.light) f.light.intensity = f.li * flick;
      // Funken
      if (near && !f.lantern && (f.spark -= dt) <= 0) {
        f.spark = rand(0.12, 0.35);
        const q = this.sparks[this.si]; this.si = (this.si + 1) % this.sparks.length;
        Object.assign(q, { t: 0, life: rand(0.8, 1.5), x: f.x + rand(-0.15, 0.15), y: f.y0 + 0.2, z: f.z + rand(-0.15, 0.15),
          vx: rand(-0.3, 0.3) + wind * 0.5, vy: rand(1.0, 1.8), vz: rand(-0.3, 0.3) });
      }
    }
    for (let j = 0; j < this.sparks.length; j++) {
      const q = this.sparks[j];
      if (q.t >= q.life) { this.sa[j] = 0; continue; }
      q.t += dt; q.x += (q.vx + Math.sin(q.t * 9 + j) * 0.3) * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      this.sp[j * 3] = q.x; this.sp[j * 3 + 1] = q.y; this.sp[j * 3 + 2] = q.z;
      this.sa[j] = (1 - q.t / q.life) * (0.6 + 0.4 * Math.sin(q.t * 30 + j));
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = true; a.aAlpha.needsUpdate = true;
    this.sparkMat.uniforms.uPx.value = Math.min(2, devicePixelRatio) * innerHeight / 900;
  }

  dispose() {
    for (const f of this.fires) {
      for (const q of f.sprites) { q.mat.dispose(); q.s.removeFromParent(); }
      f.glow.mat.dispose(); f.glow.s.removeFromParent(); f.light?.removeFromParent();
    }
    this.points.geometry.dispose(); this.sparkMat.dispose(); this.points.removeFromParent();
  }
}

// -----------------------------------------------------------------------------------------
//  Zugefrorener Bergsee
// -----------------------------------------------------------------------------------------
function iceTexture(full) {
  const S = full ? 1024 : 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), k = S / 1024;
  // Grund: helles, leicht wolkiges Eis; Alpha = wie viel vom dunklen Wasser durchscheint
  g.fillStyle = 'rgba(170,206,226,0.78)'; g.fillRect(0, 0, S, S);
  const blob = (x, y, r, col) => {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, col); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  // klare, dunkle Stellen (schwarzes Eis): hier sieht man die Fische
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) blob(rand(250, 780) * k, rand(250, 780) * k, rand(70, 150) * k, 'rgba(0,0,0,0.55)');
  g.globalCompositeOperation = 'source-over';
  // milchige Flecken und Schnee in Schlieren
  for (let i = 0; i < 26; i++) blob(rand(0, S), rand(0, S), rand(30, 110) * k, `rgba(226,238,246,${rand(0.25, 0.55)})`);
  // Risse: verzweigte, helle Linien mit dunklem Rand
  const crack = (x, y, a, len, w, depth) => {
    let px = x, py = y;
    const n = Math.max(3, Math.round(len / (18 * k)));
    for (let i = 0; i < n; i++) {
      a += rand(-0.45, 0.45);
      const nx = px + Math.cos(a) * len / n, ny = py + Math.sin(a) * len / n;
      g.strokeStyle = 'rgba(40,70,95,0.45)'; g.lineWidth = w * 2.2;
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      g.strokeStyle = 'rgba(245,250,255,0.9)'; g.lineWidth = w;
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      if (depth > 0 && Math.random() < 0.3) crack(nx, ny, a + rand(-1.2, 1.2), len * 0.45, w * 0.7, depth - 1);
      px = nx; py = ny;
    }
  };
  for (let i = 0; i < 14; i++) crack(rand(80, 940) * k, rand(80, 940) * k, rand(0, 6.28), rand(160, 380) * k, rand(1.2, 2.4) * k, 2);
  // Luftblasen: kleine, helle Kreise in Gruppen (im Eis eingeschlossen)
  for (let i = 0; i < 40; i++) {
    const cx = rand(120, 900) * k, cy = rand(120, 900) * k;
    for (let j = 0; j < 6; j++) {
      const r = rand(2, 7) * k;
      g.fillStyle = 'rgba(250,252,255,0.75)';
      g.beginPath(); g.arc(cx + rand(-30, 30) * k, cy + rand(-30, 30) * k, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(120,160,190,0.5)'; g.lineWidth = 1 * k; g.stroke();
    }
  }
  // Rand: Schnee weht auf das Eis
  const grd = g.createRadialGradient(S / 2, S / 2, S * 0.445, S / 2, S / 2, S * 0.5);
  grd.addColorStop(0, 'rgba(240,244,248,0)'); grd.addColorStop(1, 'rgba(240,244,248,0.95)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Texturfilter: Grafikstufe (THREE.Texture.DEFAULT_ANISOTROPY, gesetzt in PostFX.setLevel)
  return tex;
}

export class LakeIce {
  constructor(root, heightAt) {
    const full = Quality.g.ice === 'full';
    this.root = root;
    this.mat = new THREE.MeshLambertMaterial({ map: iceTexture(full), transparent: true, depthWrite: false,
      emissive: new THREE.Color(P.iceDeep), emissiveIntensity: full ? 0.12 : 0.06 });
    const geo = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.scale.set(LAKE.rx * 1.02, 1, LAKE.rz * 1.02);
    this.mesh.position.set(LAKE.x, 0.03, LAKE.z);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 3;
    root.add(this.mesh);
    // Wasser unter dem Eis: dunkle Fläche knapp unter der Oberfläche (schluckt den Seegrund)
    this.water = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x14283a }));
    this.water.scale.copy(this.mesh.scale).multiplyScalar(0.985);
    this.water.position.set(LAKE.x, -0.9, LAKE.z);
    root.add(this.water);
    // Fische unter dem Eis: dunkle Schatten, die langsam ziehen
    this.fish = [];
    const n = full ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const o = Models.part?.('frostlife', 'fz_fisch');
      if (!o) break;
      o.scale.setScalar(rand(1.1, 1.7));
      o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color?.multiplyScalar(0.55); m.castShadow = false; } });
      const f = { o, a: rand(0, 6.28), r: rand(0.2, 0.75), sp: rand(0.05, 0.12) * (Math.random() < 0.5 ? -1 : 1), y: rand(-0.75, -0.4), ph: rand(0, 6), dart: 0 };
      root.add(o);
      this.fish.push(f);
    }
    // aufsteigende Blasen unter dem Eis (stoßen von unten an und verschwinden)
    this.bubbles = [];
    const bm = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xd8f0ff, transparent: true, depthWrite: false, opacity: 0.5 });
    for (let i = 0; i < (full ? 10 : 4); i++) {
      const s = new THREE.Sprite(bm); s.scale.setScalar(0.12);
      root.add(s);
      this.bubbles.push({ s, t: rand(0, 3), life: rand(2, 4) });
    }
    this.bm = bm;
  }

  _bubble(b) {
    for (let i = 0; i < 6; i++) {
      const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 0.8;
      const x = LAKE.x + Math.cos(a) * r * LAKE.rx, z = LAKE.z + Math.sin(a) * r * LAKE.rz;
      if (lakeE(x, z) < 0.8) { b.x = x; b.z = z; break; }
    }
    b.t = 0; b.life = rand(2.5, 5);
  }

  update(dt, t, p) {
    const vis = !p || Math.abs(p.z - LAKE.z) < 50;
    this.mesh.visible = this.water.visible = vis;
    if (!vis) return;
    for (const f of this.fish) {
      // langsames Ziehen auf Ellipsen-Bahnen, ab und zu ein kurzer Ruck
      if ((f.dart -= dt) < -rand(4, 9)) f.dart = 0.6;
      const sp = f.sp * (f.dart > 0 ? 3.5 : 1);
      f.a += sp * dt;
      const r = f.r + Math.sin(t * 0.13 + f.ph) * 0.08;
      const x = LAKE.x + Math.cos(f.a) * r * LAKE.rx, z = LAKE.z + Math.sin(f.a) * r * LAKE.rz;
      const dx = x - f.o.position.x, dz = z - f.o.position.z;
      f.o.position.set(x, f.y + Math.sin(t * 0.7 + f.ph) * 0.05, z);
      if (dx * dx + dz * dz > 1e-6) f.o.rotation.y = Math.atan2(dx, dz) + Math.sin(t * 6 + f.ph) * 0.12;
    }
    for (const b of this.bubbles) {
      b.t += dt;
      if (b.t > b.life || b.x === undefined) this._bubble(b);
      const k = b.t / b.life;
      b.s.position.set(b.x, -0.7 + Math.min(1, k * 1.4) * 0.66, b.z);
      b.s.material.opacity = 0.45;
      b.s.scale.setScalar(0.08 + k * 0.06);
    }
  }

  dispose() {
    this.mat.map?.dispose(); this.mat.dispose(); this.mesh.removeFromParent();
    this.water.material.dispose(); this.water.removeFromParent();
    for (const f of this.fish) f.o.removeFromParent();
    for (const b of this.bubbles) b.s.removeFromParent();
    this.bm.dispose();
  }
}

// -----------------------------------------------------------------------------------------
//  Wolkenmeer unter dem Gipfel
// -----------------------------------------------------------------------------------------
function cloudTexture() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = rand(0, S), y = rand(0, S), r = rand(30, 90);
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {   // nahtlos kachelbar
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grd.addColorStop(0, `rgba(255,255,255,${rand(0.35, 0.6)})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class CloudSea {
  constructor(root) {
    this.layers = [];
    const tex = cloudTexture();
    for (let k = 0; k < 2; k++) {
      const t = tex.clone(); t.needsUpdate = true; t.repeat.set(4, 3);
      const mat = new THREE.MeshBasicMaterial({ map: t, color: k ? 0xf6e6ea : 0xe8e6f0, transparent: true, depthWrite: false,
        opacity: k ? 0.75 : 0.95, fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 150).rotateX(-Math.PI / 2), mat);
      m.position.set(0, -10 + k * 3.5, FROST.zMin + 50);
      m.renderOrder = 1;
      m.userData.dynamic = true; m.userData.cull = 'none';
      root.add(m);
      this.layers.push({ m, mat, t, sp: k ? 0.006 : 0.0035 });
    }
    // dunstige Untergrundfarbe (sonst sieht man durch die Lücken den Abhang)
    const base = new THREE.Mesh(new THREE.PlaneGeometry(260, 150).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xd4d0de, fog: false }));
    base.position.set(0, -14, FROST.zMin + 50);
    root.add(base);
    this.base = base;
  }

  update(dt, t, p) {
    const vis = !p || p.z < -300;
    this.base.visible = vis;
    for (const L of this.layers) {
      L.m.visible = vis;
      L.t.offset.x += L.sp * dt; L.t.offset.y += L.sp * 0.3 * dt;
    }
  }

  dispose() {
    for (const L of this.layers) { L.t.dispose(); L.mat.dispose(); L.m.removeFromParent(); }
    this.base.material.dispose(); this.base.removeFromParent();
  }
}

// -----------------------------------------------------------------------------------------
//  Polarlicht
// -----------------------------------------------------------------------------------------
export class Aurora {
  /**
   * Die Kamera schaut fast senkrecht nach unten – den Himmel sieht man nie. Darum zeigt sich das Polarlicht als
   * Widerschein: langsam wandernde grün-violette Lichtbänder auf dem Schnee (wie Vorhänge, die sich im Wind wellen).
   */
  constructor(root) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
      vertexShader: /* glsl */`varying vec2 vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`varying vec2 vW; uniform float uTime, uAmount;
        void main() {
          float t = uTime;
          // zwei gewellte Bänder quer über das Bild, die langsam wandern
          float z1 = vW.y * 0.09 + sin(vW.x * 0.07 + t * 0.21) * 1.4 + sin(vW.x * 0.19 - t * 0.33) * 0.5 + t * 0.05;
          float z2 = vW.y * 0.07 + sin(vW.x * 0.05 - t * 0.17 + 2.0) * 1.7 + t * 0.035;
          float b1 = pow(0.5 + 0.5 * sin(z1), 6.0), b2 = pow(0.5 + 0.5 * sin(z2 + 1.3), 8.0);
          float rays = 0.6 + 0.4 * sin(vW.x * 1.3 + sin(vW.y * 0.2 + t) * 2.0 + t * 1.1);
          vec3 green = vec3(0.30, 0.95, 0.62), violet = vec3(0.62, 0.42, 0.98);
          float a = clamp(b1 + b2 * 0.9, 0.0, 1.0) * rays;
          vec3 col = (green * b1 + violet * b2 * 0.9) / max(0.001, b1 + b2 * 0.9);
          // auf weißem Schnee würde Aufhellen nichts zeigen: farbig lasieren
          gl_FragColor = vec4(col, a * uAmount * 0.3);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), this.mat);
    this.mesh.position.y = 0.12;
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false; this.mesh.userData.dynamic = true; this.mesh.userData.cull = 'none';
    root.add(this.mesh);
  }

  update(dt, t, p) {
    const want = p ? Math.max(0, Math.min(1, (-p.z - 336) / 18)) : 1;
    const u = this.mat.uniforms;
    u.uAmount.value += (want - u.uAmount.value) * Math.min(1, dt * 0.8);
    u.uTime.value = t;
    this.mesh.visible = u.uAmount.value > 0.01;
    if (p) this.mesh.position.set(p.x, 0.12, p.z - 6);
  }

  dispose() { this.mat.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}

/** Grate am Rand und Dachfirste, von denen bei Wind Schnee weht (Punkte für FrostLife) */
export function ridgeSpots(world) {
  const out = [], W = FROST.width / 2;
  for (let z = FROST.zMax - 20; z > FROST.zMin + 10; z -= 9) {
    for (const s of [-1, 1]) {
      const x = s * (W + rand(4, 10));
      out.push({ x, y: world.heightAt(x, z) + 0.6, z, ridge: true });
    }
  }
  return out;
}
