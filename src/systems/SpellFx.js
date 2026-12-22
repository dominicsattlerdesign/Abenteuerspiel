import * as THREE from 'three';
import { Settings } from './Settings.js';
import { Quality } from './Quality.js';
import { glowTexture } from './World.js';
import { SPELL_FX, SPELL_SIZES, FX_LEVELS } from '../data/vfx.js';
import { ELEMENT_RULES } from '../data/elements.js';

/** Effektstärke aus den Optionen (src/data/vfx.js → FX_LEVELS) */
export const fxLevel = () => FX_LEVELS[Settings.get('fx') ?? 1] || FX_LEVELS[1];

// ---------------------------------------------------------------------------
//  Bodenflecken (Nachwirkung), auf Canvas gezeichnet
// ---------------------------------------------------------------------------
const texCache = {};
function canvasTex(key, size, draw) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  let seed = 1 + key.length * 977;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  draw(g, size, rnd);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (texCache[key] = t);
}
const blob = (g, x, y, r, col) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Brandfleck: Ruß in der Mitte, unregelmäßiger Rand */
const burnTex = () => canvasTex('burn', 256, (g, s, rnd) => {
  for (let i = 0; i < 14; i++) {
    const a = rnd() * 6.28, d = rnd() * 52;
    blob(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 40 + rnd() * 40, 'rgba(34,22,16,0.55)');
  }
  blob(g, 128, 128, 70, 'rgba(20,12,8,0.7)');
});
/** Glut im Brandfleck (leuchtet, verblasst schneller) */
const emberTex = () => canvasTex('ember', 256, (g, s, rnd) => {
  for (let i = 0; i < 30; i++) {
    const a = rnd() * 6.28, d = 10 + rnd() * 70;
    blob(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 4 + rnd() * 9, 'rgba(255,150,50,0.95)');
  }
  blob(g, 128, 128, 40, 'rgba(255,120,40,0.45)');
});
/** Reif: helle Fläche mit Eiskristall-Strahlen */
const frostTex = () => canvasTex('frost', 256, (g, s, rnd) => {
  blob(g, 128, 128, 110, 'rgba(225,245,255,0.55)');
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.28 + rnd() * 0.3, len = 60 + rnd() * 55;
    const x1 = 128 + Math.cos(a) * len, y1 = 128 + Math.sin(a) * len;
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(128, 128); g.lineTo(x1, y1); g.stroke();
    for (let j = 1; j < 4; j++) {   // kleine Seitenäste wie bei Eisblumen
      const t = j / 4, bx = 128 + Math.cos(a) * len * t, by = 128 + Math.sin(a) * len * t, bl = 14 * (1 - t) + 6;
      g.lineWidth = 1.6;
      for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + sd * 0.7) * bl, by + Math.sin(a + sd * 0.7) * bl); g.stroke(); }
    }
  }
});
/** Ruß-Stern vom Blitz */
const scorchTex = () => canvasTex('scorch', 256, (g, s, rnd) => {
  blob(g, 128, 128, 50, 'rgba(30,24,30,0.6)');
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let x = 128, y = 128, a = rnd() * 6.28;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 17; y += Math.sin(a) * 17; g.lineTo(x, y); }
    g.strokeStyle = 'rgba(28,22,28,0.7)'; g.lineWidth = 4; g.stroke();
  }
});
/** Moos/Sporen der Natur: grüner, fleckiger Teppich */
const mossTex = () => canvasTex('moss', 256, (g, s, rnd) => {
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.28, d = rnd() * 75;
    blob(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 18 + rnd() * 26, i % 3 ? 'rgba(96,150,60,0.55)' : 'rgba(170,210,100,0.55)');
  }
  for (let i = 0; i < 16; i++) {   // kleine Blättchen-Punkte
    const a = rnd() * 6.28, d = 20 + rnd() * 80;
    blob(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5, 'rgba(220,245,150,0.9)');
  }
});
/** Leuchtender Zauberkreis (verblasst schnell) */
const runeTex = () => canvasTex('rune', 256, (g, s, rnd) => {
  g.strokeStyle = 'rgba(220,200,255,0.9)';
  for (const [r, w] of [[100, 4], [82, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(128, 128, r, 0, 6.28); g.stroke(); }
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {   // Sternzacken
    const a = i / 6 * 6.28, b = a + 6.28 / 3;
    g.beginPath(); g.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); g.lineTo(128 + Math.cos(b) * 82, 128 + Math.sin(b) * 82); g.stroke();
  }
});
const DECALS = {
  burn: [{ tex: burnTex, opacity: 0.85 }, { tex: emberTex, opacity: 1, additive: true, life: 0.45 }],
  frost: [{ tex: frostTex, opacity: 0.85 }],
  scorch: [{ tex: scorchTex, opacity: 0.8 }],
  moss: [{ tex: mossTex, opacity: 0.8 }],
  rune: [{ tex: runeTex, opacity: 0.9, additive: true }],
};

const SHARD_GEO = new THREE.OctahedronGeometry(1, 0).scale(0.45, 1.3, 0.45);

/**
 * Effekte in Schichten für Zauber und Elementtreffer (Werte: src/data/vfx.js → SPELL_FX):
 *   attach/flight/detach  Flug: Leuchthof am Kern, Schweif, Rauch, Lichtfleck am Boden
 *   impact                Einschlag: Blitz, Luftverzerrung, Funkenregen, Glut/Eissplitter/Bögen/Blätter, Licht
 *   after                 Nachwirkung: Bodenfleck + aufsteigender Rauch/Nebel/Sporen, der langsam vergeht
 * Das Aufladen (Licht sammelt sich an der Stabspitze) zeichnet AttackFx.
 */
export class SpellFx {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.group.name = 'spellFx';
    game.scene.add(this.group);
    this.flashes = [];
    this.lingers = [];
    this.shards = [];
    this.lastMelee = new WeakMap();
    this.shardMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.9 });
    this.shardMat.color.multiplyScalar(1.4);
  }

  get fx() { return this.game.effects; }

  /** Element-Aussehen eines Geschosses (null = normaler Pfeil ohne Zauberschichten) */
  static kindOf(def) {
    if (def.element && SPELL_FX[def.element]) return def.element;
    const q = def.quiverArrow?.kind;
    if (q) return ELEMENT_RULES.arrowKinds[q] || null;
    if (def.arrow) return null;
    return 'arcane';
  }

  _emit(x, y, z, o) { this.fx._emit(x, y, z, o); }

  /** Partikel-Anzahl nach Effektstärke */
  _n(n) { const k = fxLevel().particles; return Math.max(0, Math.round(n * k + (Math.random() < (n * k) % 1 ? 1 : 0))); }

  // -------------------------------------------------------------------------
  //  Schicht 2: Flug
  // -------------------------------------------------------------------------
  attach(pr) {
    const el = SpellFx.kindOf(pr.def);
    if (!el) return;
    const S = SPELL_FX[el], size = pr.def.size ?? 0.25, arrow = !!pr.def.arrow;
    // Leuchthof um den Kern (Kugel bleibt im Bloom hell, der Hof macht sie weich und groß)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: S.glow, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: arrow ? 0.6 : 0.85 }));
    halo.scale.setScalar(size * (arrow ? 3.2 : 3.6));
    halo.position.copy(pr.mesh.position);
    this.group.add(halo);
    // Lichtfleck am Boden (wirft Licht auf den Boden, auch ohne echtes Punktlicht)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture(), color: S.light,
      transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    ground.rotation.x = -Math.PI / 2;
    ground.scale.setScalar(size * SPELL_SIZES.glowGround);
    ground.renderOrder = 1;
    this.group.add(ground);
    if (!arrow) { pr.mesh.material.color.setHex(S.core).multiplyScalar(2.2); }
    pr.sfx = { el, halo, ground, t: 0, smoke: 0, arc: 0, size, arrow };
  }

  flight(pr, dt) {
    const s = pr.sfx;
    if (!s) return;
    const S = SPELL_FX[s.el], p = pr.mesh.position;
    s.t += dt;
    s.halo.position.copy(p);
    s.halo.material.opacity = (s.arrow ? 0.55 : 0.8) + Math.sin(s.t * 31) * 0.12;   // leichtes Flackern
    s.ground.position.set(p.x, 0.05, p.z);
    // Schweif: dichte, kurze Partikel hinter dem Kern
    const n = this._n(s.arrow ? 1 : 2);
    for (let i = 0; i < n; i++) {
      const j = s.size * 0.6;
      this._emit(p.x + (Math.random() - 0.5) * j, p.y + (Math.random() - 0.5) * j, p.z + (Math.random() - 0.5) * j, {
        life: 0.25 + Math.random() * 0.2, vx: -pr.dir.x * 1.5 + (Math.random() - 0.5), vy: s.el === 'fire' ? 0.9 : 0.2,
        vz: -pr.dir.z * 1.5 + (Math.random() - 0.5), size: s.size * (s.arrow ? 0.9 : 1.3) * (0.6 + Math.random() * 0.5),
        color: S.trail[(Math.random() * S.trail.length) | 0], drag: 2.5 });
    }
    // Rauch (Feuer) bzw. Frostnebel, etwas seltener
    s.smoke -= dt;
    if (S.smoke && s.smoke <= 0) {
      s.smoke = 0.05 / fxLevel().particles;
      this.fx.impact._dust(p.x, p.y, p.z, { life: 0.7, vx: (Math.random() - 0.5) * 0.4, vy: 0.5, vz: (Math.random() - 0.5) * 0.4,
        size: s.size * 2.2, grow: 2.2, drag: 1.5, color: S.smoke, alpha: s.el === 'fire' ? 0.45 : 0.3 });
    }
    // Blitz: kleine Entladungen zucken um den Kern
    if (s.el === 'lightning') {
      s.arc -= dt;
      if (s.arc <= 0) {
        s.arc = 0.06;
        const a = p.clone(), b = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.2));
        this.fx.lightning(a, b, S.glow);
      }
    }
  }

  detach(pr) {
    const s = pr.sfx;
    if (!s) return;
    for (const m of [s.halo, s.ground]) { this.group.remove(m); m.geometry?.dispose?.(); m.material.dispose(); }
    pr.sfx = null;
  }

  // -------------------------------------------------------------------------
  //  Schicht 3: Einschlag
  // -------------------------------------------------------------------------
  /**
   * @param at     Einschlagpunkt
   * @param el     'fire' | 'frost' | 'lightning' | 'nature' | 'arcane'
   * @param scale  1 = großer Zauber (Explosion), ~0.5 = Pfeil/Nahkampf-Treffer
   * @param radius Explosionsradius (für Druckwelle und Bodenfleck)
   */
  impact(at, el, scale = 1, radius = 1.5) {
    const S = SPELL_FX[el];
    if (!S) return;
    const I = S.impact, G = this.game, y = Math.max(0.5, Math.min(1.1, at.y ?? 0.8));
    const c = new THREE.Vector3(at.x, y, at.z);
    // heller Blitz
    // große Einschläge: heller Blitz + Farbschein; kleine (Pfeil, Nahkampf): nur ein dezenter Farbschein
    if (scale >= 0.8) {
      this._flash(c, I.flash, 1 + scale * 1.4 + radius * 0.25, 0.14 + scale * 0.05, 0.85);
      this._flash(c, S.glow, 1.6 + scale * 2 + radius * 0.45, 0.3, 0.55);
    } else this._flash(c, S.glow, 0.8 + scale * 1.4, 0.2, 0.35);
    // kurzes Licht
    if (scale >= 0.5) G.projectiles?.flash(c, S.light, 4 + scale * 10);
    // Luftverzerrung (nur bei größeren Einschlägen)
    if (scale >= 0.8) G.postfx?.distort(c, radius * 1.3, I.distort * scale);
    // Funkenregen
    const n = this._n(I.n * (0.4 + scale * 0.6));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (3 + Math.random() * 5) * (0.6 + scale * 0.5);
      this._emit(c.x, c.y, c.z, { life: 0.35 + Math.random() * 0.3, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 4.5, vz: Math.sin(a) * v,
        size: 0.14 + Math.random() * 0.1, color: I.sparks[i % I.sparks.length], drag: 3, grav: -11 });
    }
    // Brocken / Splitter / Bögen / Blätter
    switch (I.debris) {
      case 'embers': {   // glühende Brocken springen heraus und glimmen nach
        for (let i = 0; i < this._n(10 * scale + 3); i++) {
          const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 4;
          this._emit(c.x, c.y, c.z, { life: 0.9 + Math.random() * 0.6, vx: Math.cos(a) * v, vy: 3 + Math.random() * 4, vz: Math.sin(a) * v,
            size: 0.2, color: i % 2 ? 0xffb050 : 0xff7a2a, drag: 1.2, grav: -12 });
        }
        if (scale >= 0.8) this.fx.impact.dustCloud(at, radius * 0.7, 0x6a5a50);
        break;
      }
      case 'shards': this._shards(c, Math.round(4 + scale * 6), scale); break;
      case 'arcs':
        for (let i = 0; i < Math.round(3 + scale * 4); i++) {
          const a = Math.random() * Math.PI * 2, r = radius * (0.5 + Math.random() * 0.6);
          this.fx.lightning(c.clone(), new THREE.Vector3(c.x + Math.cos(a) * r, 0.1, c.z + Math.sin(a) * r), S.glow);
        }
        break;
      case 'leaves': G.classFx?.leaves(c, Math.round(4 + scale * 8)); break;
      case 'motes':
        for (let i = 0; i < this._n(14 * scale + 4); i++) {
          const a = i / 18 * Math.PI * 2;
          this._emit(c.x, c.y, c.z, { life: 0.5, vx: Math.cos(a) * 6 * scale, vy: 0.5, vz: Math.sin(a) * 6 * scale, size: 0.2, color: I.sparks[i % 3], drag: 3 });
        }
        break;
    }
    if (scale >= 0.8) this.fx.impact.shockwave(at, radius * 1.05, S.glow);
  }

  /** Großer, kurzer Leuchtblitz (Sprite) */
  _flash(at, color, size, life, opacity = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, depthWrite: false,
      depthTest: false, blending: THREE.AdditiveBlending }));
    s.position.copy(at);
    s.renderOrder = 6;
    this.group.add(s);
    this.flashes.push({ s, life, max: life, size, opacity });
  }

  /** Eissplitter fliegen heraus, fallen und schmelzen */
  _shards(at, n, scale) {
    for (let i = 0; i < this._n(n); i++) {
      const m = new THREE.Mesh(SHARD_GEO, this.shardMat);
      m.position.copy(at);
      m.scale.setScalar(0.07 + Math.random() * 0.06 * (0.6 + scale));
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.group.add(m);
      const a = Math.random() * Math.PI * 2, v = 2.5 + Math.random() * 3.5;
      this.shards.push({ m, v: new THREE.Vector3(Math.cos(a) * v, 2.5 + Math.random() * 3, Math.sin(a) * v),
        w: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0), life: 0.9 + Math.random() * 0.4, s0: m.scale.x });
    }
  }

  // -------------------------------------------------------------------------
  //  Schicht 4: Nachwirkung
  // -------------------------------------------------------------------------
  after(at, el, scale = 1, radius = 1.5) {
    const S = SPELL_FX[el];
    if (!S) return;
    const L = fxLevel(), A = S.after, im = this.fx.impact;
    const size = Math.max(1, radius * 1.6) * (0.5 + scale * 0.5);
    const life = A.time * L.decal * (0.5 + scale * 0.5);
    const rot = Math.random() * 6.28;
    for (const d of DECALS[A.decal] || []) {
      im._decal(at, size, d.tex(), { life: life * (d.life ?? 1), opacity: d.opacity, additive: !!d.additive, rot, y: d.additive ? 0.045 : 0.04 });
    }
    if (L.after > 0) this.lingers.push({ at: new THREE.Vector3(at.x, 0, at.z), S, r: size * 0.35, t: life * 0.6 * L.after, max: life * 0.6 * L.after, acc: 0, scale });
  }

  /** Einschlag + Nachwirkung zusammen (Zauber-Explosion, Elementpfeil, Nahkampf-Elementtreffer) */
  hit(at, el, scale = 1, radius = 1.5) {
    this.impact(at, el, scale, radius);
    this.after(at, el, scale, radius);
    this.game.audio?.play({ fire: 'elFire', frost: 'elFrost', lightning: 'elLightning', nature: 'elNature', arcane: 'elArcane' }[el], 0.5 + scale * 0.5);
  }

  /** Nahkampf-Treffer mit Element: kleiner Einschlag, höchstens alle SPELL_SIZES.meleeGap s je Gegner */
  meleeHit(e, el, from) {
    if (!SPELL_FX[el]) return;
    const now = this.game.time ?? performance.now() / 1000, last = this.lastMelee.get(e) ?? -9;
    if (now - last < SPELL_SIZES.meleeGap) return;
    this.lastMelee.set(e, now);
    const dir = from ? new THREE.Vector3(e.position.x - from.x, 0, e.position.z - from.z) : new THREE.Vector3();
    if (dir.lengthSq() > 1e-4) dir.normalize();
    const at = new THREE.Vector3(e.position.x - dir.x * e.radius * 0.6, 0.9, e.position.z - dir.z * e.radius * 0.6);
    this.impact(at, el, SPELL_SIZES.melee, 0.8);
  }

  update(dt) {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      const k = Math.max(0, f.life / f.max), t = 1 - k;
      f.s.scale.setScalar(f.size * (0.55 + (1 - (1 - t) ** 3) * 0.7));
      f.s.material.opacity = k * k * f.opacity;
      if (f.life <= 0) { this.group.remove(f.s); f.s.material.dispose(); this.flashes.splice(i, 1); }
    }
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      s.v.y -= 16 * dt;
      s.m.position.addScaledVector(s.v, dt);
      if (s.m.position.y < 0.05) { s.m.position.y = 0.05; s.v.set(s.v.x * 0.3, Math.abs(s.v.y) * 0.25, s.v.z * 0.3); s.w.multiplyScalar(0.5); }
      s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt;
      s.m.scale.setScalar(s.s0 * Math.min(1, s.life / 0.35));
      if (s.life <= 0) { this.group.remove(s.m); this.shards.splice(i, 1); }
    }
    // Nachwirkung: Rauch, Reifnebel, Funken oder Sporen steigen auf und werden weniger
    for (let i = this.lingers.length - 1; i >= 0; i--) {
      const L = this.lingers[i];
      L.t -= dt;
      if (L.t <= 0) { this.lingers.splice(i, 1); continue; }
      const k = L.t / L.max;
      L.acc += dt * L.S.after.rate * (0.3 + L.scale * 0.7) * k * fxLevel().particles;
      while (L.acc >= 1) {
        L.acc -= 1;
        if (!Quality.particle()) continue;
        const a = Math.random() * Math.PI * 2, d = Math.random() * L.r;
        const x = L.at.x + Math.cos(a) * d, z = L.at.z + Math.sin(a) * d;
        const col = L.S.after.rise[(Math.random() * L.S.after.rise.length) | 0];
        if (col === 0x5a5550 || (L.S === SPELL_FX.frost && col === 0xbfe6f2)) {
          // Rauch und Nebel: weich, nicht leuchtend
          this.fx.impact._dust(x, 0.2, z, { life: 1.4, vx: 0, vy: 0.6, vz: 0, size: 0.6, grow: 2.4, drag: 0.6, color: col, alpha: 0.35 });
        } else {
          this._emit(x, 0.1, z, { life: 0.8 + Math.random() * 0.6, vx: (Math.random() - 0.5) * 0.3, vy: 0.7 + Math.random() * 1.2,
            vz: (Math.random() - 0.5) * 0.3, size: 0.12 + Math.random() * 0.1, color: col, drag: 0.8 });
        }
      }
    }
  }

  clear() {
    for (const f of this.flashes) { this.group.remove(f.s); f.s.material.dispose(); }
    for (const s of this.shards) this.group.remove(s.m);
    this.flashes = []; this.shards = []; this.lingers = [];
  }
}
