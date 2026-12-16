import * as THREE from 'three';
import { glowTexture } from './World.js';

const MAX = 360;

/**
 * Schattenrauch der Schattenwölfe: dunkle, violette Schwaden (normale Mischung, nicht leuchtend –
 * die bunten Effekte in Effects.js addieren Licht und wären auf dunklem Rauch unsichtbar).
 *   smoke(at, n, o)   Schwaden aufsteigen lassen (Rauchspur beim Laufen, Auflösen, Pfütze)
 * Ein einziger Draw-Call für alle Schwaden.
 */
export class ShadowFx {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 4);
    this.size = new Float32Array(MAX);
    this.parts = Array.from({ length: MAX }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 0, s1: 0, a: 0 }));
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, scale: { value: innerHeight / 2 } },
      vertexShader: `
        attribute float size; attribute vec4 color; varying vec4 vColor;
        uniform float scale;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec4 vColor;
        void main() {
          float a = texture2D(map, gl_PointCoord).a * vColor.a;
          if (a < 0.02) discard;
          gl_FragColor = vec4(vColor.rgb, a);
        }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    scene.add(this.points);
    addEventListener('resize', () => { mat.uniforms.scale.value = innerHeight / 2; });
    this._c = new THREE.Color();
  }

  /**
   * @param at   Position (Welt)
   * @param n    Anzahl Schwaden
   * @param o    { color, spread, up, size, life, alpha }
   */
  smoke(at, n = 1, o = {}) {
    const color = this._c.set(o.color ?? 0x2c2536);
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const p = this.parts[i];
      const sp = o.spread ?? 0.3, life = (o.life ?? 0.9) * (0.7 + Math.random() * 0.6);
      Object.assign(p, {
        life, max: life, a: o.alpha ?? 0.7,
        vx: (Math.random() - 0.5) * sp * 2, vy: (o.up ?? 0.6) * (0.6 + Math.random() * 0.8), vz: (Math.random() - 0.5) * sp * 2,
        s0: (o.size ?? 0.9) * (0.6 + Math.random() * 0.5), s1: (o.size ?? 0.9) * 1.8,
      });
      this.pos[i * 3] = at.x + (Math.random() - 0.5) * sp;
      this.pos[i * 3 + 1] = (at.y ?? 0) + Math.random() * sp * 0.5;
      this.pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * sp;
      this.col[i * 4] = color.r; this.col[i * 4 + 1] = color.g; this.col[i * 4 + 2] = color.b;
    }
  }

  update(dt) {
    for (let i = 0; i < MAX; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { this.size[i] = 0; continue; }
      p.life -= dt;
      const k = Math.max(0, p.life / p.max);          // 1 → 0
      p.vx *= Math.exp(-dt * 2); p.vz *= Math.exp(-dt * 2);
      this.pos[i * 3] += p.vx * dt; this.pos[i * 3 + 1] += p.vy * dt; this.pos[i * 3 + 2] += p.vz * dt;
      this.size[i] = p.s0 + (p.s1 - p.s0) * (1 - k);
      this.col[i * 4 + 3] = p.a * Math.min(1, (1 - k) * 6) * k;   // kurz einblenden, langsam ausblenden
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true;
  }
}
