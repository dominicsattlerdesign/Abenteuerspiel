import * as THREE from 'three';
import { glowTexture } from './World.js';
import { Quality } from './Quality.js';
import { fxLevel } from './SpellFx.js';

const MAX = 96;

/**
 * Teilchen der Regionswaffen (Blätter, Sporen, Hitzeflimmern, Frostnebel, Eisglitzern).
 * Eigenes kleines Punktesystem mit normaler Mischung (nicht additiv): so bleibt auch heller Nebel
 * auf Schnee und dunkle Blätter auf Waldboden sichtbar. Ein Draw Call, Werte: src/data/vfx.js → REGION_FX.
 */
export class RegionAura {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.alpha = new Float32Array(MAX);
    this.size = new Float32Array(MAX);
    this.parts = Array.from({ length: MAX }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, a: 1, drag: 1, wob: 0 }));
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, scale: { value: innerHeight / 2 } },
      vertexShader: `
        attribute float size; attribute float alpha; varying vec3 vColor; varying float vA;
        uniform float scale;
        void main() {
          vColor = color; vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec3 vColor; varying float vA;
        void main() {
          float a = texture2D(map, gl_PointCoord).a * vA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(vColor, a);
        }`,
      vertexColors: true, transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    addEventListener('resize', () => { mat.uniforms.scale.value = innerHeight / 2; });
    this._c = new THREE.Color();
  }

  /** o: { life, vx, vy, vz, size, color, alpha, drag, wob (seitliches Taumeln, Blätter) } */
  emit(x, y, z, o) {
    if (!Quality.particle(fxLevel().particles)) return;
    const i = this.next; this.next = (i + 1) % MAX;
    Object.assign(this.parts[i], { life: o.life, max: o.life, vx: o.vx, vy: o.vy, vz: o.vz, a: o.alpha ?? 1,
      drag: o.drag ?? 1, wob: o.wob || 0, t0: Math.random() * 6 });
    this._c.set(o.color);
    this.col[i * 3] = this._c.r; this.col[i * 3 + 1] = this._c.g; this.col[i * 3 + 2] = this._c.b;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.size[i] = o.size;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < MAX; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { if (this.alpha[i]) { this.alpha[i] = 0; any = true; } continue; }
      any = true;
      p.life -= dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp; p.vz *= damp;
      const k = 1 - p.life / p.max;                       // 0 → 1 über die Lebenszeit
      const wob = p.wob ? Math.sin((k * 6 + p.t0) * 2.2) * p.wob : 0;
      this.pos[i * 3] += (p.vx + wob) * dt; this.pos[i * 3 + 1] += p.vy * dt; this.pos[i * 3 + 2] += (p.vz + wob * 0.6) * dt;
      // weich ein- und ausblenden
      this.alpha[i] = Math.max(0, p.a * Math.min(1, k * 5) * Math.min(1, (1 - k) * 2.5));
    }
    if (!any) return;
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = true; a.alpha.needsUpdate = true; a.size.needsUpdate = true;
  }
}
