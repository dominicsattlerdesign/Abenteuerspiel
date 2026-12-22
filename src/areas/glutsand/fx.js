import * as THREE from 'three';
import { glowTexture } from '../../systems/World.js';
import { Models } from '../../systems/Models.js';
import { PALETTE as P } from '../../data/palette.js';

/**
 * Wüsten-Effekte der Glutsand-Weiten:
 *   Staubteufel   kleine Sandwirbel, die langsam über die Ebene wandern und wieder vergehen
 *   Steppenroller trockene Büsche, die mit dem Wind (nach +x) über den Boden hüpfen
 * Beide bleiben in der Nähe der Figur (werden vor ihr neu „geboren“), damit es immer etwas zu sehen gibt.
 */
const WIND = { x: 1, z: -0.25 };

export class DesertFx {
  constructor(world, { devils = 3, weeds = 5 } = {}) {
    this.world = world;
    this.root = new THREE.Group();
    this.root.name = 'desertFx';
    world.root.add(this.root);
    this.devils = Array.from({ length: devils }, () => this._makeDevil());
    this.weeds = Array.from({ length: weeds }, () => this._makeWeed()).filter(Boolean);
    this.t = 0;
  }

  // ---------------------------------------------------------------------------
  //  Staubteufel: Punktwolke, die sich im Kreis nach oben schraubt
  // ---------------------------------------------------------------------------
  _makeDevil() {
    const n = 70;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) seed.set([Math.random(), Math.random() * Math.PI * 2, 0.6 + Math.random() * 0.8], i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: glowTexture(), color: new THREE.Color(P.sandDark).lerp(new THREE.Color(P.sand), 0.4),
      size: 0.55, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true, fog: true });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.root.add(pts);
    return { pts, seed, n, life: 0, max: 1, x: 0, z: 0, h: 4, spin: 3, active: false, wait: Math.random() * 6 };
  }

  _spawnDevil(d, target) {
    const b = this.world.bounds;
    // vor oder neben der Figur, aber nicht direkt auf ihr
    const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 14;
    d.x = THREE.MathUtils.clamp(target.x + Math.cos(a) * r, b.minX + 3, b.maxX - 3);
    d.z = THREE.MathUtils.clamp(target.z - Math.abs(Math.sin(a)) * r * 0.9 - 4, b.minZ + 3, b.maxZ - 3);
    d.h = 3 + Math.random() * 3.5;
    d.spin = 2.5 + Math.random() * 2;
    d.max = 7 + Math.random() * 6;
    d.life = 0;
    d.active = true;
  }

  _updateDevil(d, dt, target) {
    if (!d.active) {
      d.wait -= dt;
      if (d.wait <= 0) this._spawnDevil(d, target);
      return;
    }
    d.life += dt;
    d.x += WIND.x * dt * 1.2 + Math.sin(this.t * 0.7 + d.h) * dt * 0.8;
    d.z += WIND.z * dt * 1.2;
    const k = d.life / d.max;
    const fade = Math.min(1, k * 4, (1 - k) * 4);
    d.pts.material.opacity = Math.max(0, fade) * 0.55;
    const pos = d.pts.geometry.attributes.position.array;
    const y0 = this.world.heightAt(d.x, d.z);
    for (let i = 0; i < d.n; i++) {
      const s = d.seed[i * 3], ph = d.seed[i * 3 + 1], sp = d.seed[i * 3 + 2];
      const u = (s + this.t * 0.18 * sp) % 1;           // Höhe 0..1, steigt langsam
      const rad = 0.25 + u * u * 1.6;                     // Trichter: oben breiter
      const ang = ph + this.t * d.spin * sp * (1.4 - u * 0.6);
      pos[i * 3] = d.x + Math.cos(ang) * rad + Math.sin(u * 5 + this.t) * 0.2 * u;
      pos[i * 3 + 1] = y0 + u * d.h;
      pos[i * 3 + 2] = d.z + Math.sin(ang) * rad;
    }
    d.pts.geometry.attributes.position.needsUpdate = true;
    if (d.life >= d.max) { d.active = false; d.wait = 3 + Math.random() * 8; d.pts.material.opacity = 0; }
  }

  // ---------------------------------------------------------------------------
  //  Steppenroller: rollen und hüpfen mit dem Wind
  // ---------------------------------------------------------------------------
  _makeWeed() {
    const m = Models.create('glutsand');
    if (!m) return null;
    const part = m.object.getObjectByName('gs_steppenroller');
    if (!part) return null;
    const holder = new THREE.Group();
    const inner = new THREE.Group();
    holder.add(inner);
    part.parent.remove(part);
    part.position.set(0, 0, 0);       // Kugel um den Ursprung (Radius 0,42 m) → dreht um ihre Mitte
    inner.add(part);
    inner.position.y = 0.42;
    part.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.root.add(holder);
    const s = 0.7 + Math.random() * 0.5;
    holder.scale.setScalar(s);
    holder.visible = false;
    return { holder, inner, s, x: 0, z: 0, vx: 0, vy: 0, y: 0, active: false, wait: Math.random() * 5, life: 0 };
  }

  _spawnWeed(w, target) {
    const b = this.world.bounds;
    w.x = Math.max(b.minX + 1, target.x - 22 - Math.random() * 6);   // kommt von der windabgewandten Seite
    w.z = THREE.MathUtils.clamp(target.z - 2 - Math.random() * 16, b.minZ + 2, b.maxZ - 2);
    w.vx = 3.2 + Math.random() * 2;
    w.vy = 0; w.y = 0; w.life = 0; w.vz = 0;
    w.active = true;
    w.holder.visible = true;
  }

  _updateWeed(w, dt, target) {
    if (!w.active) {
      w.wait -= dt;
      if (w.wait <= 0) this._spawnWeed(w, target);
      return;
    }
    w.life += dt;
    const gust = 0.75 + 0.5 * Math.sin(this.t * 0.6 + w.s * 9);
    w.x += w.vx * gust * dt;
    w.z += (WIND.z * w.vx * 0.3 + w.vz) * dt;
    w.vz *= Math.max(0, 1 - dt * 1.5);
    this._collide(w);
    // kleine Hüpfer, wenn er den Boden berührt
    w.vy -= 14 * dt;
    w.y += w.vy * dt;
    if (w.y <= 0) { w.y = 0; w.vy = 1.5 + Math.random() * 2.8 * gust; }
    w.holder.position.set(w.x, this.world.heightAt(w.x, w.z) + w.y, w.z);
    w.inner.rotation.z -= (w.vx * gust * dt) / (0.42 * w.s);   // rollt in Laufrichtung
    w.inner.rotation.x += dt * 0.4;
    const b = this.world.bounds;
    if (w.x > b.maxX + 6 || w.x > target.x + 30 || w.life > 16) {
      w.active = false; w.holder.visible = false; w.wait = 2 + Math.random() * 7;
    }
  }

  /** Hindernisse (Zelte, Zäune, Felsen, Kakteen, Gebäude) sind fest: abprallen und seitlich vorbeirollen */
  _collide(w) {
    const r = 0.42 * w.s;
    let hit = false;
    for (const o of this.world.obstacles) {
      const dx = w.x - o.x, dz = w.z - o.z, min = o.r + r;
      if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
      const d = Math.hypot(dx, dz);
      if (d >= min) continue;
      const nx = d > 1e-4 ? dx / d : -1, nz = d > 1e-4 ? dz / d : 0;
      w.x = o.x + nx * min; w.z = o.z + nz * min;
      // seitlich ausweichen: Seite beim ersten Anstoßen wählen und beibehalten (sonst bleibt er zwischen zwei Kreisen hängen)
      if (!w.side) w.side = nz >= 0 ? 1 : -1;
      w.vz = w.side * Math.max(Math.abs(w.vz), w.vx * 0.9);
      if (w.vy > 0) w.vy *= 0.5;
      hit = true;
    }
    w.free = hit ? 0 : (w.free || 0) + 1;
    if (w.free > 20) w.side = 0;
  }

  update(dt, target) {
    this.t += dt;
    for (const d of this.devils) this._updateDevil(d, dt, target);
    for (const w of this.weeds) this._updateWeed(w, dt, target);
  }
}
