import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIGHT_MOODS, NO_ATMOSPHERE, RAYS, FOREGROUND, CLARITY } from '../data/lighting.js';
import { ATMOS } from './Materials.js';
import { Quality } from './Quality.js';

/**
 * Licht & Atmosphäre (ART_STYLE.md → Umgebungsstimmung, Referenz referenzen/umgebung_referenz.webp).
 * Nur in Gebieten mit Lichtstimmungen (area.moods, bisher der Funkelwald):
 *  - Stimmung je Zone (src/data/lighting.js), beim Laufen weich überblendet: Himmels-/Sonnenlicht, Dunst, Farbkorrektur
 *  - Kantenlicht, Lichtflecken und Bodennebel im Material (Materials.js → ATMOS)
 *  - Lichtstrahlen (God Rays), schwebender Staub/Pollen, dunkle Äste in der vordersten Ebene
 * Alles hängt an der Grafikstufe (src/data/graphics.js: rim, cookies, fog, godRays, foreground, particles).
 */

/** Farbkorrektur, die PostFX jedes Bild übernimmt, solange `active` ist */
export const MOOD_GRADE = {
  active: false, saturation: 0.8, warmth: 0.06, vignette: 0.35, bloom: 0.4,
  glow: 0, glowColor: new THREE.Color(0xffffff), glowPos: new THREE.Vector2(0.5, 1.15),
  vigTint: new THREE.Color(0.72, 0.86, 0.74),
};

const COLOR_KEYS = ['sky', 'ground', 'sun', 'fog', 'skyTop', 'rim', 'mist', 'rays', 'motes'];
const NUM_KEYS = ['hemi', 'sunPower', 'fogNear', 'fogFar', 'rimPower', 'cookies', 'mistPower', 'mistHeight', 'rayPower', 'rayCount', 'moteCount'];
const GRADE_KEYS = ['saturation', 'warmth', 'vignette', 'bloom', 'glow'];   // glow: Stärke des Gegenlicht-Scheins (1 = normal)

/** Atmosphäre im Material ausschalten (Dorf, Wüste, Innenräume, Baum-Tafeln backen) */
export function clearAtmosphere() {
  ATMOS.uRim.value = 0; ATMOS.uCookie.value = 0; ATMOS.uMist.value = 0;
  MOOD_GRADE.active = false;
}

export class Atmosphere {
  /** @param {import('./World.js').World} world */
  constructor(world) {
    this.world = world;
    this.group = new THREE.Group();
    world.root.add(this.group);
    const sp = world.area.spawn || { x: 0, z: 0 };
    const first = LIGHT_MOODS[world.area.moodAt?.(sp.x, sp.z) ?? world.zoneAt(sp.z).mood] || LIGHT_MOODS.morgen;
    this.state = this._copy(first);
    this.target = first;
    this.focus = new THREE.Vector3();
    this._buildRays();
    this._buildMotes();
    this._buildForeground();
    this.apply(true);
  }

  _copy(m) {
    const s = { grade: { glow: 1, ...m.grade } };
    for (const k of COLOR_KEYS) s[k] = new THREE.Color(m[k]);
    for (const k of NUM_KEYS) s[k] = m[k];
    return s;
  }

  /** Grafikstufe gewechselt: Effekte an/aus */
  applyQuality() { this.apply(true); }

  // -------------------------------------------------------------------------
  //  Lichtstrahlen: weiche, schräge Lichtbänder in Sonnenrichtung, die langsam auf- und abblenden
  // -------------------------------------------------------------------------
  _buildRays() {
    const max = 16;
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);   // unten = Boden, oben = Richtung Sonne
    this.rayMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color() }, uPower: { value: 0 }, uTime: ATMOS.uAtmTime },
      vertexShader: /* glsl */`
        attribute float aFade; attribute float aSeed; varying vec2 vUv; varying float vFade; varying float vSeed;
        void main() { vUv = uv; vFade = aFade; vSeed = aSeed;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uPower, uTime; varying vec2 vUv; varying float vFade; varying float vSeed;
        void main() {
          float side = smoothstep(0.0, 0.32, vUv.x) * smoothstep(1.0, 0.68, vUv.x);   // weiche Ränder
          float len = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);    // unten und oben auslaufend
          float flick = 0.75 + 0.25 * sin(uTime * 0.7 + vSeed * 6.28 + vUv.y * 3.0);  // Blätter bewegen sich im Wind
          float stripes = 0.7 + 0.3 * sin(vUv.x * 11.0 + vSeed * 17.0);
          gl_FragColor = vec4(uColor * side * len * flick * stripes * uPower * vFade, 1.0);
        }`,
    });
    this.rays = new THREE.InstancedMesh(geo, this.rayMat, max);
    this.rays.frustumCulled = false;
    this.rays.renderOrder = 5;
    this.rays.userData.dynamic = true; this.rays.userData.cull = 'none';
    this.rayFade = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.raySeed = new THREE.InstancedBufferAttribute(new Float32Array(max).map(() => Math.random()), 1);
    geo.setAttribute('aFade', this.rayFade); geo.setAttribute('aSeed', this.raySeed);
    this.rayList = Array.from({ length: max }, () => ({ x: 0, z: 0, t: 1, life: 0, w: 2 }));
    this.rays.count = 0;
    this.group.add(this.rays);
  }

  _spawnRay(r, around, initial) {
    const a = Math.random() * Math.PI * 2, d = RAYS.radius[0] + Math.random() * (RAYS.radius[1] - RAYS.radius[0]);
    r.x = around.x + Math.cos(a) * d; r.z = around.z + Math.sin(a) * d * 0.8 - 4;   // eher vor der Figur (Bildmitte/oben)
    r.life = RAYS.life[0] + Math.random() * (RAYS.life[1] - RAYS.life[0]);
    r.t = initial ? Math.random() * r.life : 0;
    r.w = RAYS.width[0] + Math.random() * (RAYS.width[1] - RAYS.width[0]);
  }

  _updateRays(dt, camera) {
    const n = Quality.g.godRays ? Math.min(this.rayList.length, Math.round(this.state.rayCount)) : 0;
    if (this.rays.count !== n) { for (let i = this.rays.count; i < n; i++) this._spawnRay(this.rayList[i], this.focus, true); this.rays.count = n; }
    if (!n) return;
    const sun = this.world.sunOffset, dir = this._rayDir ||= new THREE.Vector3();
    dir.copy(sun).normalize();
    const m = this._m ||= new THREE.Matrix4(), side = this._side ||= new THREE.Vector3(), up = this._up ||= new THREE.Vector3();
    const toCam = this._toCam ||= new THREE.Vector3(), pos = this._pos ||= new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const r = this.rayList[i];
      r.t += dt;
      if (r.t > r.life || Math.hypot(r.x - this.focus.x, r.z - this.focus.z) > RAYS.radius[1] + 10) this._spawnRay(r, this.focus, false);
      const k = r.t / r.life;
      this.rayFade.array[i] = Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
      // Band liegt entlang der Sonnenrichtung und dreht sich um diese Achse zur Kamera
      pos.set(r.x, 0, r.z);
      up.copy(dir).multiplyScalar(RAYS.length);
      toCam.copy(camera.position).sub(pos);
      side.crossVectors(dir, toCam).normalize().multiplyScalar(r.w);
      const z = this._z ||= new THREE.Vector3();
      z.crossVectors(side, up).normalize();
      m.makeBasis(side, up, z).setPosition(pos);
      this.rays.setMatrixAt(i, m);
    }
    this.rays.instanceMatrix.needsUpdate = true;
    this.rayFade.needsUpdate = true;
  }

  // -------------------------------------------------------------------------
  //  Schwebender Staub und Pollen im Licht (Punkte um die Figur, wandern mit ihr mit)
  // -------------------------------------------------------------------------
  _buildMotes() {
    const max = 120, box = this.moteBox = { w: 34, h: 5, d: 30 };
    const pos = new Float32Array(max * 3), seed = new Float32Array(max);
    for (let i = 0; i < max; i++) {
      pos.set([(Math.random() - 0.5) * box.w, 0.3 + Math.random() * box.h, (Math.random() - 0.5) * box.d], i * 3);
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.moteMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: new THREE.Color() }, uTime: ATMOS.uAtmTime, uCenter: { value: new THREE.Vector3() },
        uBox: { value: new THREE.Vector3(box.w, box.h, box.d) }, uPx: { value: 1 } },
      vertexShader: /* glsl */`
        attribute float aSeed; uniform float uTime, uPx; uniform vec3 uCenter, uBox; varying float vA;
        void main() {
          vec3 p = position;
          p += vec3(sin(uTime * 0.21 + aSeed * 40.0) * 1.2 + uTime * 0.25, sin(uTime * 0.33 + aSeed * 23.0) * 0.5, cos(uTime * 0.17 + aSeed * 31.0) * 1.2);
          // um die Figur herum wiederholen (Kachel), so wandert der Staub mit, ohne zu springen
          vec3 rel = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5; rel.y = p.y;
          vec4 mv = modelViewMatrix * vec4(uCenter.x + rel.x, rel.y, uCenter.z + rel.z, 1.0);
          float edge = smoothstep(0.5, 0.36, max(abs(rel.x) / uBox.x, abs(rel.z) / uBox.z));
          vA = edge * (0.55 + 0.45 * sin(uTime * (0.8 + aSeed) + aSeed * 50.0));
          gl_PointSize = (1.6 + aSeed * 2.4) * uPx * 26.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uColor * a * a * vA, 1.0); }`,
    });
    this.motes = new THREE.Points(geo, this.moteMat);
    this.motes.frustumCulled = false;
    this.motes.userData.dynamic = true; this.motes.userData.cull = 'none';
    this.motes.renderOrder = 6;
    this.group.add(this.motes);
  }

  // -------------------------------------------------------------------------
  //  Vordergrund: dunkle, überhängende Äste hoch über dem Boden. Sie ziehen beim Laufen schneller vorbei
  //  als der Boden (Tiefe!) und blenden zur Bildmitte hin aus, damit sie nie die Figur verdecken.
  // -------------------------------------------------------------------------
  _buildForeground() {
    const W = this.world, b = W.bounds, parts = [];
    const bark = new THREE.Color(0x1d2419), leaf = [new THREE.Color(0x1f2d1c), new THREE.Color(0x26351f), new THREE.Color(0x1b281e)];
    const paint = (g, c) => {
      const col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    const pathX = W.area.pathX || ((z) => (b.minX + b.maxX) / 2);
    let side = 1;
    for (let z = b.maxZ - 4; z > b.minZ + 4; z -= FOREGROUND.every * (0.7 + Math.random() * 0.6)) {
      side = -side;
      const x0 = pathX(z) + side * (FOREGROUND.edge[0] + Math.random() * (FOREGROUND.edge[1] - FOREGROUND.edge[0]));
      const h = FOREGROUND.height[0] + Math.random() * (FOREGROUND.height[1] - FOREGROUND.height[0]);
      // gebogener Ast, der vom Rand ins Bild hängt
      const pts = [], reach = 6 + Math.random() * 5, dz = (Math.random() - 0.5) * 4;
      for (let k = 0; k <= 4; k++) {
        const s = k / 4;
        pts.push(new THREE.Vector3(x0 - side * reach * s, h + Math.sin(s * Math.PI) * 1.4 - s * s * 2.2, z + dz * s));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const branch = new THREE.TubeGeometry(curve, 8, 0.2, 5, false);
      parts.push(paint(branch.toNonIndexed(), bark));
      // Laubbüschel entlang des Asts (nach unten hängend)
      const clumps = 6 + Math.floor(Math.random() * 4);
      for (let c = 0; c < clumps; c++) {
        const p = curve.getPoint(Math.min(1, 0.3 + 0.7 * (c / clumps) + Math.random() * 0.08));
        p.x += (Math.random() - 0.5) * 1.5; p.z += (Math.random() - 0.5) * 1.5;
        const s = 0.4 + Math.random() * 0.55;
        const g = new THREE.IcosahedronGeometry(1, 0).scale(s * 1.5, s * 0.6, s * 1.2)
          .rotateY(Math.random() * 3).translate(p.x, p.y - s * 0.5, p.z);
        parts.push(paint(g.toNonIndexed(), leaf[c % leaf.length]));
        // feine hängende Ranken (Moos), wie im Referenzbild
        if (Math.random() < 0.6) {
          const vine = new THREE.CylinderGeometry(0.05, 0.02, 1.6 + Math.random() * 1.8, 3)
            .translate(p.x + (Math.random() - 0.5), p.y - s - 0.9, p.z + (Math.random() - 0.5));
          parts.push(paint(vine.toNonIndexed(), leaf[0]));
        }
      }
    }
    const geo = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
    parts.forEach((g) => g.dispose());
    this.fgMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: true });
    this.fgMat.onBeforeCompile = (sh) => {
      sh.uniforms.uScreen = this.fgScreen = { value: new THREE.Vector2(1, 1) };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uScreen;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          // zur Bildmitte hin weich ausblenden: die Figur und die Kampffläche bleiben immer frei
          vec2 sc = gl_FragCoord.xy / uScreen - 0.5;
          float e = length(sc * vec2(1.0, 1.3));
          gl_FragColor.a *= 0.94 * smoothstep(0.34, 0.52, e);
          if (gl_FragColor.a < 0.01) discard;`);
    };
    this.foreground = new THREE.Mesh(geo, this.fgMat);
    this.foreground.frustumCulled = false;
    this.foreground.userData.dynamic = true; this.foreground.userData.cull = 'none';
    this.foreground.renderOrder = 4;
    this.group.add(this.foreground);
  }

  // -------------------------------------------------------------------------
  /** Stimmung weich zur Zielzone überblenden und alles anwenden */
  update(dt, t, camera, focus) {
    if (focus) this.focus.copy(focus);
    ATMOS.uAtmTime.value = t;
    const want = LIGHT_MOODS[this.world.area.moodAt?.(this.focus.x, this.focus.z) ?? this.world.zoneAt(this.focus.z).mood];   // moodAt: z. B. Schneesturm
    if (want) this.target = want;
    const k = 1 - Math.exp(-dt * 0.55), s = this.state, T = this.target;
    const c = this._c ||= new THREE.Color();
    for (const key of COLOR_KEYS) s[key].lerp(c.setHex(T[key]), k);
    for (const key of NUM_KEYS) s[key] += (T[key] - s[key]) * k;
    for (const key of GRADE_KEYS) s.grade[key] += ((T.grade[key] ?? 1) - s.grade[key]) * k;
    this.apply(false, camera);
    if (camera) {
      this._updateRays(dt, camera);
      this.moteMat.uniforms.uCenter.value.copy(this.focus);
      if (this.fgScreen) {
        const r = this.world._renderer || null;
        this.fgScreen.value.set(innerWidth * (r?.getPixelRatio?.() ?? devicePixelRatio), innerHeight * (r?.getPixelRatio?.() ?? devicePixelRatio));
      }
    }
  }

  apply(force, camera) {
    const W = this.world, s = this.state, G = Quality.g;
    W.hemi.color.copy(s.sky); W.hemi.groundColor.copy(s.ground); W.hemi.intensity = s.hemi;
    W.sun.color.copy(s.sun); W.sun.intensity = s.sunPower;
    // Dunst: ab kurz vor der Figur bis weit hinter ihr (unabhängig vom Zoom) → Luftperspektive
    const camDist = camera ? camera.position.distanceTo(this.focus) : 19.2;
    W.scene.fog.color.copy(s.fog); W.scene.background.copy(s.fog);
    W.scene.fog.near = camDist + s.fogNear + CLARITY.fog; W.scene.fog.far = camDist + s.fogFar + CLARITY.fog;
    W.sky?.setColors?.(s.fog, s.skyTop, s.sun);
    // Material-Atmosphäre je Grafikstufe
    ATMOS.uRim.value = G.rim ? s.rimPower : 0; ATMOS.uRimColor.value.copy(s.rim);
    ATMOS.uCookie.value = G.cookies ? s.cookies : 0;
    ATMOS.uMist.value = (G.fog === 'height' ? s.mistPower : G.fog ? s.mistPower * 0.5 : 0) * CLARITY.mist;
    ATMOS.uMistColor.value.copy(s.mist); ATMOS.uMistHeight.value = s.mistHeight;
    // Effekte
    this.rayMat.uniforms.uColor.value.copy(s.rays); this.rayMat.uniforms.uPower.value = s.rayPower * CLARITY.rays;
    const motes = Math.round(Math.min(120, s.moteCount * G.particles));
    this.motes.geometry.setDrawRange(0, motes);
    this.motes.visible = motes > 0;
    this.moteMat.uniforms.uColor.value.copy(s.motes).multiplyScalar(0.9);
    this.moteMat.uniforms.uPx.value = Math.min(2, devicePixelRatio) * innerHeight / 720;
    this.foreground.visible = !!G.foreground && this.world.area.foreground !== false;   // Wüste: keine Äste
    this.rays.visible = !!G.godRays;
    // Farbkorrektur + warmer Gegenlicht-Schein oben in der Bildmitte (nur mit Nachbearbeitung)
    Object.assign(MOOD_GRADE, s.grade, { active: true, glow: (G.godRays ? 0.32 : 0.24) * (s.grade.glow || 0) * CLARITY.glow });
    MOOD_GRADE.glowColor.copy(s.rays);
    void force;
  }

  dispose() {
    clearAtmosphere();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.group.removeFromParent();
  }
}

export { NO_ATMOSPHERE };
