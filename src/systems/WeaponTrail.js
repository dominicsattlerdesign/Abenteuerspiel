import * as THREE from 'three';
import { TRAIL } from '../data/attacks.js';

/**
 * Waffenspur: halbtransparentes Band zwischen Griff-Nähe und Klingenspitze, das hinter der
 * Waffe herläuft und schnell verblasst. Gedämpftes Weiß-Gold, bei legendären Waffen in der
 * Farbe der Seltenheit (src/data/attacks.js → TRAIL).
 *
 * Die zwei Punkte werden einmal aus der Form der Waffe bestimmt (längste Achse = Klinge).
 * Zwischen zwei Bildern wird weich (Catmull-Rom) aufgefüllt, damit auch sehr schnelle
 * Schläge (2–4 Bilder) einen runden Bogen ergeben.
 */
const MAX = 160;

export class WeaponTrail {
  constructor(scene) {
    this.scene = scene;
    this.samples = [];   // { a: Vector3, b: Vector3, t }
    this.pivot = null;   // Drehpunkt (Wirbelschlag): Zwischenpunkte auf dem Kreis
    this.time = 0;
    this.active = false;
    this.life = TRAIL.life;
    this.weapon = null;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 2 * 3);
    this.alpha = new Float32Array(MAX * 2);
    this.uv = new Float32Array(MAX * 2 * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < MAX - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(TRAIL.color) }, opacity: { value: TRAIL.opacity } },
      vertexShader: `attribute float alpha; varying float vA; varying vec2 vUv;
        void main() { vA = alpha; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // zur Klingenspitze hin kräftiger, zum Griff hin weich auslaufend
      fragmentShader: `uniform vec3 color; uniform float opacity; varying float vA; varying vec2 vUv;
        void main() { float edge = smoothstep(0.0, 0.55, vUv.y) * (0.75 + 0.25 * vUv.y);
          float a = vA * edge * opacity; if (a < 0.01) discard;
          gl_FragColor = vec4(mix(color, vec3(1.0), vUv.y * vA * 0.5), a); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }

  /** Waffe (Object3D) festlegen; legendary → Farbe der Seltenheit; elemColor → Farbe des Elementarschadens auf der Waffe */
  setWeapon(obj, legendary = false, elemColor = null) {
    this.weapon = obj;
    this.mat.uniforms.color.value.setHex(elemColor ?? (legendary ? TRAIL.legendary : TRAIL.color));
    this.mat.uniforms.opacity.value = legendary || elemColor ? Math.min(0.8, TRAIL.opacity + 0.15) : TRAIL.opacity;
    this.base = null; this.tip = null;
    if (!obj) return;
    // Klinge = längste Achse der Waffenform (in Waffen-Koordinaten); Spitze = weiter entferntes Ende
    obj.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    obj.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      o.geometry.computeBoundingBox();
      tmp.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      box.union(tmp);
    });
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const far = Math.abs(box.max[ax]) >= Math.abs(box.min[ax]) ? box.max[ax] : box.min[ax];
    const near = far === box.max[ax] ? box.min[ax] : box.max[ax];
    const center = box.getCenter(new THREE.Vector3());
    this.tip = center.clone(); this.tip[ax] = far;
    this.base = center.clone(); this.base[ax] = near + (far - near) * 0.35;
  }

  /** Spur ein-/ausschalten. long = längere Spur (Wirbelschlag: durchgehender Kreis) */
  setActive(on, long = false) {
    if (on && !this.active) this.samples.length = 0;
    this.active = on;
    this.life = long ? TRAIL.lifeWhirl : TRAIL.life;
  }

  update(dt) {
    this.time += dt;
    if (this.active && this.weapon && this.tip && this.weapon.visible !== false) {
      this.weapon.updateWorldMatrix(true, false);
      const a = this._a.copy(this.base).applyMatrix4(this.weapon.matrixWorld);
      const b = this._b.copy(this.tip).applyMatrix4(this.weapon.matrixWorld);
      const last = this.samples[this.samples.length - 1];
      if (!last || last.b.distanceToSquared(b) > 0.0004 || dt === 0) {
        // Zwischenpunkte (weicher Bogen auch bei großen Sprüngen zwischen zwei Bildern)
        if (last && this.samples.length >= 2) {
          const p0 = this.samples[this.samples.length - 2], p1 = last;
          const pv = this.pivot;
          const steps = Math.min(pv ? 16 : 6, Math.floor(p1.b.distanceTo(b) / (pv ? 0.08 : 0.12)));
          for (let i = 1; i <= steps; i++) {
            const t = i / (steps + 1);
            // Drehung um die Figur (Wirbelschlag): auf dem Kreis auffüllen statt auf der Sehne
            this.samples.push({ a: pv ? arc(pv, p1.a, a, t) : catmull(p0.a, p1.a, a, a, t),
              b: pv ? arc(pv, p1.b, b, t) : catmull(p0.b, p1.b, b, b, t),
              t: p1.t + (this.time - p1.t) * t });
          }
        }
        this.samples.push({ a: a.clone(), b: b.clone(), t: this.time });
      } else last.t = this.time;
    }
    // alte Punkte entfernen
    while (this.samples.length && this.time - this.samples[0].t > this.life) this.samples.shift();
    while (this.samples.length > MAX) this.samples.shift();
    const n = this.samples.length;
    this.mesh.visible = n >= 2;
    if (n < 2) return;
    for (let i = 0; i < MAX; i++) {
      const s = this.samples[Math.min(i, n - 1)];
      const k = i < n ? Math.max(0, 1 - (this.time - s.t) / this.life) : 0;
      const fade = k * k * (i < n ? Math.min(1, (i + 1) / 3) : 0);
      this.pos.set([s.a.x, s.a.y, s.a.z], i * 6);
      this.pos.set([s.b.x, s.b.y, s.b.z], i * 6 + 3);
      this.alpha[i * 2] = fade; this.alpha[i * 2 + 1] = fade;
      this.uv[i * 4] = i / MAX; this.uv[i * 4 + 1] = 0;
      this.uv[i * 4 + 2] = i / MAX; this.uv[i * 4 + 3] = 1;
    }
    const g = this.mesh.geometry.attributes;
    g.position.needsUpdate = g.alpha.needsUpdate = g.uv.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose(); this.mat.dispose();
  }
}

/** Punkt zwischen p und q, um die senkrechte Achse durch c gedreht (Radius, Höhe linear) */
function arc(c, p, q, t) {
  const a0 = Math.atan2(p.x - c.x, p.z - c.z), a1 = Math.atan2(q.x - c.x, q.z - c.z);
  let d = a1 - a0; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  const r0 = Math.hypot(p.x - c.x, p.z - c.z), r1 = Math.hypot(q.x - c.x, q.z - c.z);
  const ang = a0 + d * t, r = r0 + (r1 - r0) * t;
  return new THREE.Vector3(c.x + Math.sin(ang) * r, p.y + (q.y - p.y) * t, c.z + Math.cos(ang) * r);
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return new THREE.Vector3(
    0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    0.5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3));
}
