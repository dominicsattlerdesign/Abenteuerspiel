import { UiScale } from './UiScale.js';
import * as THREE from 'three';
import { Quality } from './Quality.js';
import { glowTexture } from './World.js';
import { ImpactFx } from './ImpactFx.js';
import { fxLevel } from './SpellFx.js';
import { Settings } from './Settings.js';
import { DAMAGE_NUMBERS } from '../data/vfx.js';
import { setIconText } from '../ui/UiIcons.js';

const MAX_PARTICLES = 800;
const PUFF_COLORS = [0xff6fa8, 0xffd84d, 0x7ee0ff, 0xb784ff, 0x8dff8a, 0xffffff, 0xff9a3d];

/**
 * Bunte Effekte: Sternchen-/Rauchwolke beim Besiegen, Trefferfunken,
 * schwebende Schadenszahlen. Partikel liegen in einem festen Pool
 * (ein einziger Draw-Call) -> gut für 60 FPS.
 */
export class Effects {
  constructor(scene, camera, hudRoot) {
    this.camera = camera;
    this.scene = scene;
    this.rings = [];
    this.lines = [];
    this.pos = new Float32Array(MAX_PARTICLES * 3);
    this.col = new Float32Array(MAX_PARTICLES * 3);
    this.size = new Float32Array(MAX_PARTICLES);
    this.parts = Array.from({ length: MAX_PARTICLES }, () => ({
      life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 0, drag: 2, grav: 0, r: 1, g: 1, b: 1 }));
    this.next = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    // Kleiner Shader: Punktgröße pro Partikel + weiche Leuchttextur
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, scale: { value: innerHeight / 2 } },
      vertexShader: `
        attribute float size; varying vec3 vColor;
        uniform float scale;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec3 vColor;
        void main() {
          vec4 t = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(vColor, t.a);
          if (gl_FragColor.a < 0.02) discard;
        }`,
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // Schadenszahlen als HTML (große, gut lesbare Schrift)
    this.numberLayer = document.createElement('div');
    this.numberLayer.className = 'numbers';
    hudRoot.appendChild(this.numberLayer);
    this.numbers = [];
    this.impact = new ImpactFx(scene);   // Sterne, Glanz, Staub, Brocken, Risse (src/systems/ImpactFx.js)
    addEventListener('resize', () => { mat.uniforms.scale.value = innerHeight / 2; });
  }

  _emit(x, y, z, o) {
    if (!Quality.particle(fxLevel().particles)) return;   // Grafikstufe und Effektstärke: weniger Partikel
    const i = this.next;
    const p = this.parts[i];
    this.next = (this.next + 1) % MAX_PARTICLES;
    Object.assign(p, { life: o.life, max: o.life, vx: o.vx, vy: o.vy, vz: o.vz,
      size: o.size, drag: o.drag ?? 2, grav: o.grav ?? 0 });
    const c = new THREE.Color(o.color);
    p.r = c.r; p.g = c.g; p.b = c.b;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
  }

  /** Bunte Sternchenwolke (statt Blut!). colors = optionale eigene Farben */
  puff(at, colors = PUFF_COLORS) {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 4;
      this._emit(at.x, (at.y > 1 ? at.y : 0.6) + Math.random() * 0.5, at.z, {
        life: 0.6 + Math.random() * 0.6, vx: Math.cos(a) * s, vy: 2 + Math.random() * 4, vz: Math.sin(a) * s,
        size: 0.35 + Math.random() * 0.45, color: colors[i % colors.length], drag: 3, grav: -4 });
    }
    // Weiche weiße "Rauch"-Wölkchen
    for (let i = 0; i < (at.y > 1 ? 0 : 10); i++) { // (Feuerwerk in der Luft: kein Rauch)
      this._emit(at.x + (Math.random() - 0.5), 0.5, at.z + (Math.random() - 0.5), {
        life: 0.7, vx: 0, vy: 1.2, vz: 0, size: 1.4, color: 0x6a6a7a, drag: 1 });
    }
  }

  /** Aufgewirbelter Sand (Wüstengegner graben sich ein, Schlangen-Wellenlinie). low = flach am Boden */
  dust(at, n = 4, o = {}) {
    const cols = o.colors || [0xd8bc88, 0xc8a070, 0xe8d4a8];   // colors: z. B. Schnee in den Frostzinnen
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (o.low ? 0.6 : 1.5) + Math.random() * (o.low ? 0.8 : 2.5);
      this._emit(at.x + Math.cos(a) * 0.3, 0.15, at.z + Math.sin(a) * 0.3, {
        life: 0.5 + Math.random() * 0.4, vx: Math.cos(a) * s, vy: (o.low ? 0.6 : 2) + Math.random() * (o.low ? 0.6 : 2.5), vz: Math.sin(a) * s,
        size: 0.3 + Math.random() * 0.35, color: cols[i % cols.length], drag: 3, grav: -5 });
    }
  }

  /**
   * Besiegter Gegner löst sich auf: Teilchen je nach Gegner (src/data/combat.js → REACTIONS.dissolveFx).
   * dust = heller Staub, sand = Sandkörner, leaves = Blätter (trudeln langsam), shadow macht ShadowFx.
   */
  motes(at, kind = 'dust', n = 3, r = 0.5) {
    const C = { dust: [0xd8d0c0, 0xbfb6a6, 0xeae4d6], sand: [0xd8bc88, 0xc8a070, 0xe8d4a8], leaves: [0x6f8f3a, 0x8aa04a, 0xa8823a, 0x5d7a30],
      snow: [0xffffff, 0xe6eef5, 0xcfdde8], ice: [0xd8f0fa, 0xa8d4ea, 0x7fb4d4, 0x5a5e68] }[kind] || [0xd8d0c0];
    const leaf = kind === 'leaves';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = r * (0.6 + Math.random() * 0.5);
      this._emit(at.x + Math.cos(a) * d, (at.y ?? 0.4) + Math.random() * r, at.z + Math.sin(a) * d, {
        life: leaf ? 1.1 + Math.random() * 0.6 : 0.6 + Math.random() * 0.5,
        vx: Math.cos(a) * (leaf ? 0.9 : 1.4), vy: leaf ? 0.8 + Math.random() : 1 + Math.random() * 1.5, vz: Math.sin(a) * (leaf ? 0.9 : 1.4),
        size: leaf ? 0.32 + Math.random() * 0.2 : 0.25 + Math.random() * 0.3, color: C[i % C.length], drag: leaf ? 2.5 : 3, grav: leaf ? -1.2 : -2.5 });
    }
  }

  /** Eissplitter fliegen auseinander und fallen herunter (Splitterling zerspringt, Eispanzer bricht) */
  shatter(at, n = 20, colors = [0xd8f0fa, 0xa8d4ea], power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (2 + Math.random() * 4) * power;
      this._emit(at.x, at.y ?? 0.6, at.z, {
        life: 0.6 + Math.random() * 0.5, vx: Math.cos(a) * s, vy: 2.5 + Math.random() * 4 * power, vz: Math.sin(a) * s,
        size: 0.14 + Math.random() * 0.2, color: colors[i % colors.length], drag: 1.2, grav: -14 });
    }
  }

  /** Schwere Betäubung: Lichtkranz und Sterne um den Gegner */
  stunBurst(at, r = 0.6) {
    this.ring({ x: at.x, y: 0, z: at.z }, r * 2.2 + 0.6, 0xfff0a0);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this._emit(at.x + Math.cos(a) * r, (at.y ?? 1) + 0.3, at.z + Math.sin(a) * r, {
        life: 0.55, vx: Math.cos(a) * 3.2, vy: 1.5, vz: Math.sin(a) * 3.2, size: 0.4, color: i % 2 ? 0xfff0a0 : 0xffffff, drag: 4 });
    }
  }

  /** Leuchtspur hinter Geschossen */
  trail(at, color) {
    this._emit(at.x, at.y, at.z, { life: 0.25, vx: 0, vy: 0.3, vz: 0, size: 0.35, color, drag: 1 });
  }

  /** Pfeil-/Rankenregen: Funken fallen von oben in den Kreis */
  rain(at, radius, color) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
      this._emit(at.x + Math.cos(a) * r, 2.5 + Math.random() * 2, at.z + Math.sin(a) * r, {
        life: 0.45, vx: 0, vy: -12, vz: 0, size: 0.3, color, drag: 0 });
    }
    this.ring(at, radius, color);
  }

  /** Sich ausbreitender Leuchtring am Boden (Wirbelschlag, Frost, Explosion …) */
  ring(at, radius, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(at.x, 0.1, at.z);
    this.scene.add(m);
    this.rings.push({ m, radius, life: 0.35 });
  }

  /** Zickzack-Blitz zwischen zwei Punkten (Kettenblitz) */
  lightning(from, to, color) {
    const pts = [];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const p = from.clone().lerp(to, i / n);
      if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
      pts.push(p);
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 }));
    this.scene.add(line);
    this.lines.push({ line, life: 0.25 });
    for (const p of pts) this._emit(p.x, p.y, p.z, { life: 0.3, vx: 0, vy: 0, vz: 0, size: 0.5, color, drag: 0 });
  }

  /** Großer Level-Up-Effekt: goldene Säule, Ringe, Konfetti */
  levelUp(at) {
    const cols = [0xffe14d, 0xffffff, 0xff9ad0, 0x7ee0ff, 0x8dff8a];
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.8;
      this._emit(at.x + Math.cos(a) * r, 0.2, at.z + Math.sin(a) * r, {
        life: 1.4 + Math.random(), vx: Math.cos(a) * 1.5, vy: 4 + Math.random() * 6, vz: Math.sin(a) * 1.5,
        size: 0.35 + Math.random() * 0.3, color: cols[i % cols.length], drag: 1.2, grav: -2 });
    }
    this.ring(at, 3, 0xffe14d);
    setTimeout(() => this.ring(at, 4.5, 0xffffff), 150);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 8, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide }));
    pillar.position.set(at.x, 4, at.z);
    this.scene.add(pillar);
    this.lines.push({ line: pillar, life: 1.2, max: 1.2 });
  }

  /**
   * Treffer: Funken + Sternchen + Metallglanz. feel = Schlagstärke (src/data/attacks.js → FEEL),
   * from = Position des Angreifers (Funken spritzen von ihm weg), r = Radius des Gegners.
   */
  hitSpark(at, feel = null, from = null, r = 0.5, color = null) {
    const dir = from ? new THREE.Vector3(at.x - from.x, 0, at.z - from.z) : new THREE.Vector3();
    if (dir.lengthSq() > 1e-4) dir.normalize();
    // Treffpunkt: Vorderseite des Gegners, auf Brusthöhe
    const p = new THREE.Vector3(at.x - dir.x * r * 0.6, 0.85, at.z - dir.z * r * 0.6);
    const n = feel?.spark ?? 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 4;
      this._emit(p.x, p.y, p.z, { life: 0.22 + Math.random() * 0.12,
        vx: Math.cos(a) * s + dir.x * 5, vy: 1 + Math.random() * 4, vz: Math.sin(a) * s + dir.z * 5,
        size: 0.22 + Math.random() * 0.12, color: color ?? (i % 3 ? 0xffe9a8 : 0xffffff), drag: 6, grav: -10 });
    }
    if (feel?.stars) this.impact.starBurst(p, feel.stars, dir);
    if (feel?.flash) this.impact.glint(p, feel.flash);
  }

  /** Geblockt: Metallfunken spritzen vom Schild (Punkt `at`, Höhe y) */
  blockSpark(at, y = 1.1) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 4;
      this._emit(at.x, y, at.z, { life: 0.35, vx: Math.cos(a) * s, vy: 1 + Math.random() * 4, vz: Math.sin(a) * s,
        size: 0.22, color: i % 3 ? 0xffe6a8 : 0xffffff, drag: 5, grav: -14 });
    }
  }

  /** Heil-/Mana-Glitzer, der an der Figur hochsteigt */
  sparkleUp(at, color) {
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      this._emit(at.x + Math.cos(a) * 0.6, 0.2, at.z + Math.sin(a) * 0.6, {
        life: 0.9, vx: 0, vy: 2 + Math.random() * 2, vz: 0, size: 0.35, color, drag: 1 });
    }
  }

  /**
   * Schwebende Zahl/Text über einem Weltpunkt.
   * kind: 'dmg' (Gegner-Schaden), 'crit', 'hurt' (Spieler-Schaden), 'heal', 'mana', 'gold', 'info'
   */
  number(at, text, kind = 'dmg', el = null) {
    // Schadenszahlen sind in den Optionen abschaltbar (Hinweise, Heilung, Gold bleiben)
    const dmgNum = kind === 'dmg' || kind === 'crit' || kind === 'hurt' || kind.startsWith('el-');
    if (dmgNum && Settings.get('numbers') === false) return;
    const div = document.createElement('div');
    // Krit mit Element: groß und wackelnd, aber in der Element-Farbe
    div.className = `num num-${kind}${el && kind === 'crit' ? ` num-el-${el}` : ''}`;
    setIconText(div, text);
    this.numberLayer.appendChild(div);
    // Hinweise (Schwachstelle/Widersteht) stehen höher und gerade, damit die Schadenszahl sie nicht verdeckt
    const hint = kind === 'weak' || kind === 'resist';
    const pos = new THREE.Vector3(at.x, hint ? 2.7 : 1.6, at.z);
    let vx = hint ? 0 : (Math.random() - 0.5) * 30;
    if (dmgNum) {
      // Nicht stapeln: frische Zahlen am selben Ort bekommen eigene „Zeilen“ darüber, abwechselnd links/rechts
      const D = DAMAGE_NUMBERS, fresh = this.numbers.filter((n) => n.dmg && 1 - n.life < D.window
        && Math.hypot(n.anchor.x - at.x, n.anchor.z - at.z) < D.near);
      if (fresh.length >= D.max) { const old = fresh[0]; old.life = Math.min(old.life, 0.12); fresh.shift(); }
      const lane = fresh.length;
      pos.y += lane * D.lane;
      pos.x += lane ? (lane % 2 ? -1 : 1) * D.side : (Math.random() - 0.5) * 0.3;
      vx = (lane % 2 ? -1 : 1) * (4 + Math.random() * 8);
    } else if (!hint) pos.x += (Math.random() - 0.5) * 0.6;
    this.numbers.push({ el: div, pos, anchor: { x: at.x, z: at.z }, dmg: dmgNum, life: hint ? 1.2 : 1.0, vx });
  }

  update(dt) {
    this.impact.update(dt);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { this.size[i] = 0; continue; }
      p.life -= dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp; p.vz *= damp; p.vy = p.vy * damp + p.grav * dt;
      this.pos[i * 3] += p.vx * dt; this.pos[i * 3 + 1] += p.vy * dt; this.pos[i * 3 + 2] += p.vz * dt;
      const k = Math.max(0, p.life / p.max);
      this.size[i] = p.size * (0.4 + k * 0.6);
      this.col[i * 3] = p.r * k; this.col[i * 3 + 1] = p.g * k; this.col[i * 3 + 2] = p.b * k;
    }
    const g = this.points.geometry.attributes;
    g.position.needsUpdate = g.color.needsUpdate = g.size.needsUpdate = true;

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const k = 1 - Math.max(0, r.life) / 0.35;
      r.m.scale.setScalar(r.radius * (0.3 + k * 0.7));
      r.m.material.opacity = 0.8 * (1 - k);
      if (r.life <= 0) {
        this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose();
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.life -= dt;
      l.line.material.opacity = Math.max(0, l.life / (l.max || 0.25)) * (l.max ? 0.5 : 1);
      if (l.max) l.line.scale.set(1 + (1 - l.life / l.max), 1, 1 + (1 - l.life / l.max));
      if (l.life <= 0) {
        this.scene.remove(l.line); l.line.geometry.dispose(); l.line.material.dispose();
        this.lines.splice(i, 1);
      }
    }

    const v = new THREE.Vector3();
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.life -= dt;
      if (n.life <= 0) { n.el.remove(); this.numbers.splice(i, 1); continue; }
      v.copy(n.pos).project(this.camera);
      const t = 1 - n.life;
      // Ganze Pixel und keine Skalierung: sonst rastert der Browser die Zahl unscharf (FEHLERBERICHT.md, Punkt 5).
      // Das „Aufploppen“ übernehmen Deckkraft und ein kurzer Sprung nach oben.
      if (!n.w) { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; }
      // Herausploppen: schnell hoch, leicht zurückfedern. Krit: höher und wackelt kurz hin und her.
      const crit = n.el.classList.contains('num-crit');
      const pop = t < 0.1 ? -(t / 0.1) * (crit ? 26 : 16) : -(crit ? 26 : 16) + Math.min(1, (t - 0.1) / 0.12) * (crit ? 12 : 8);
      const x = Math.round(UiScale.ndcX(v.x) + n.vx * t - n.w / 2);
      const y = Math.round(UiScale.ndcY(v.y) - t * 60 + pop - n.h / 2);
      const wob = crit && t < 0.45 ? Math.sin(t * 46) * 11 * (1 - t / 0.45) : 0;
      n.el.style.transform = wob ? `translate3d(${x}px, ${y}px, 0) rotate(${wob.toFixed(1)}deg)` : `translate3d(${x}px, ${y}px, 0)`;
      n.el.style.opacity = Math.min(1, n.life * 2.5, t / 0.08);
    }
  }
}
