import * as THREE from 'three';

/**
 * Eigene Effekte der Klassen-Angriffe (Werte der Angriffe: src/data/attacks.js und classes.js → fx):
 *   whipR / whipL  Rankenpeitsche der Druidin: eine Ranke schnellt im Bogen nach vorn
 *   thorns         Dornen brechen im Halbkreis aus dem Boden
 *   roots          Wurzelfalle: Wurzeln brechen aus dem Boden
 *   orb            große Magiekugel der Zauberin: Ring-Explosion
 *   fireball       Licht sammelt sich an der Stabspitze, Flammenschweif, Funken und glühender Boden
 *   frostNova      Eisring breitet sich vom Stab aus, Eissplitter
 *   skyArrow       Pfeil steil nach oben, dann Pfeile, die auf die Fläche regnen
 *   powerShot / chargeShot  starker Schuss: Staubstoß und Lichtblitz an der Spitze
 * Dazu: Pfeile bleiben kurz im Boden stecken, Blätter wirbeln und Blumen sprießen bei Druiden-Zaubern,
 * Teleport-Schritt der Zauberin (in Funken verschwinden).
 */
const LEAF_COLORS = [0x8fbf5a, 0xb8d870, 0x6f9a48, 0xd8c860];
const FLOWER_COLORS = [0xe8b8c8, 0xf0e0a0, 0xc8b8e8, 0xf0f0e0];

export class ClassFx {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.items = [];            // laufende Effekte { obj, life, max, update(k, dt) }
    this.arrows = [];           // steckende Pfeile
    this._v = new THREE.Vector3();
    const toon = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.8, flatShading: true });
    this.mat = {
      vine: toon(0x4f7a3a, 0.15), thorn: toon(0x6a5a3a, 0.05), root: toon(0x5a4630, 0.05),
      ice: new THREE.MeshStandardMaterial({ color: 0xbfe6f2, emissive: 0x3a6a80, roughness: 0.15, transparent: true, opacity: 0.8, flatShading: true }),
      arrow: new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.8 }),
      feather: new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.9 }),
    };
    this.geo = {
      thorn: new THREE.ConeGeometry(0.16, 1, 5).translate(0, 0.5, 0),
      seg: new THREE.CylinderGeometry(0.07, 0.09, 1, 5).rotateX(Math.PI / 2),
      shard: new THREE.OctahedronGeometry(0.22, 0),
      shaft: new THREE.CylinderGeometry(0.025, 0.025, 0.75, 4),
      fletch: new THREE.BoxGeometry(0.1, 0.14, 0.01),
      petal: new THREE.SphereGeometry(0.07, 5, 3),
      stem: new THREE.CylinderGeometry(0.015, 0.015, 0.22, 3).translate(0, 0.11, 0),
    };
  }

  get fx() { return this.game.effects; }

  _add(obj, life, update) {
    if (obj) this.scene.add(obj);
    this.items.push({ obj, life, max: life, update });
  }

  /** Wird von executeSkill aufgerufen, bevor die Wirkung ausgeführt wird */
  onCast(def, p, dir) {
    const druid = def.element === 'nature' || p.loadout?.family === 'nature' && (def.combo || def.type !== 'projectile');
    switch (def.fx) {
      case 'whipR': case 'whipL': this.whip(p, dir, def.fx === 'whipL' ? -1 : 1, def.range); break;
      case 'thorns': this.thorns(p.position, dir, def.range, def.arc); break;
      case 'frostNova': this.frostNova(p.position, def.range); break;
      case 'skyArrow': this.skyArrow(p); break;
      case 'fireball': this.burst(p, def.color, 0.5); break;
      case 'powerShot': case 'chargeShot': this.burst(p, 0xfff0c8, 0.6 + (def.chargeK || 0)); this.game.effects.impact.dustStep(p.position, dir.clone().negate()); break;
    }
    // Druiden-Zauber: Blätter wirbeln, kleine Blumen sprießen
    if (druid && p.classId === 'druid' || def.fx === 'whipR' || def.fx === 'whipL' || def.fx === 'thorns') {
      this.leaves(p.position, 10);
      this.flowers(p.position, 3 + (def.fx === 'thorns' ? 4 : 0));
    }
  }

  /** Wird von den Geschossen beim Aufprall aufgerufen (pr.def.fx) */
  onImpact(def, at) {
    const fx = this.game.effects, im = fx.impact;
    if (def.fx === 'orb') {
      im.shockwave(at, (def.explode || 2) * 1.1, 0xd8c4ff);
      fx.ring(at, def.explode || 2, 0xc8a8ff);
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * Math.PI * 2;
        fx._emit(at.x, 0.8, at.z, { life: 0.45, vx: Math.cos(a) * 7, vy: 1, vz: Math.sin(a) * 7, size: 0.22, color: i % 2 ? 0xd8c4ff : 0xffffff, drag: 3 });
      }
      this.game.rig.shake(0.3); this.game.input.rumble(0.6, 140);
    } else if (def.fx === 'fireball') {
      im.cracks(at, 2.6, 1.6, true);   // kurz glühender Boden
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 5;
        fx._emit(at.x, 0.6, at.z, { life: 0.5 + Math.random() * 0.4, vx: Math.cos(a) * v, vy: 2 + Math.random() * 4, vz: Math.sin(a) * v,
          size: 0.16, color: [0xffa040, 0xffe080, 0xe8783a][i % 3], drag: 2, grav: -9 });
      }
      this.game.rig.shake(0.35); this.game.input.rumble(0.7, 160);
    } else if (def.fx === 'powerShot' || def.fx === 'chargeShot') {
      im.dustRing(at, 0.8, 10);
    }
  }

  /** Pfeil, der sein Ziel verfehlt hat, bleibt kurz im Boden stecken */
  stickArrow(at, dir, color) {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(this.geo.shaft, this.mat.arrow);
    shaft.position.y = 0.3;
    const f = new THREE.Mesh(this.geo.fletch, color ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5 }) : this.mat.feather);
    f.position.y = 0.62;
    g.add(shaft, f);
    g.position.set(at.x, 0, at.z);
    g.lookAt(at.x + dir.x, 0, at.z + dir.z);
    g.rotateX(0.9);   // schräg im Boden
    this.scene.add(g);
    this.arrows.push({ g, life: 1.6 });
    if (this.arrows.length > 24) { const o = this.arrows.shift(); this.scene.remove(o.g); }
    this.game.effects.impact.dustRing(at, 0.25, 4);
  }

  // ---------------------------------------------------------------------------
  whip(p, dir, side, range = 4.2) {
    // Ranke aus Segmenten: schnellt in einem Bogen von der Seite nach vorn
    const g = new THREE.Group();
    const N = 12, segs = [];
    for (let i = 0; i < N; i++) { const m = new THREE.Mesh(this.geo.seg, this.mat.vine); g.add(m); segs.push(m); }
    const tip = p.parts.tip?.getWorldPosition(new THREE.Vector3()) || p.position.clone().setY(1.2);
    const base = Math.atan2(dir.x, dir.z);
    this._add(g, 0.32, (k) => {
      const sweep = (k < 0.55 ? k / 0.55 : 1) ;
      const ang = base + side * (1.1 - 2.2 * sweep);   // von der Seite durch die Mitte zur anderen Seite
      const reach = range * Math.min(1, k * 3) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 * 0.6 : 1);
      let prev = tip.clone();
      for (let i = 0; i < N; i++) {
        const t = (i + 1) / N;
        const bend = Math.sin(t * Math.PI) * 0.5 * side * (1 - sweep);
        const pt = new THREE.Vector3(tip.x + Math.sin(ang + bend) * reach * t, 1.2 - t * 0.6 + Math.sin(t * Math.PI) * 0.3, tip.z + Math.cos(ang + bend) * reach * t);
        const s = segs[i];
        s.position.copy(prev).lerp(pt, 0.5);
        s.lookAt(pt);
        s.scale.set(1 - t * 0.6, 1 - t * 0.6, prev.distanceTo(pt));
        prev = pt;
      }
      if (Math.random() < 0.5) this.fx._emit(prev.x, prev.y, prev.z, { life: 0.4, vx: 0, vy: 0.5, vz: 0, size: 0.14, color: LEAF_COLORS[i3()], drag: 2 });
    });
  }

  thorns(at, dir, range = 4, arc = 1.6) {
    const base = Math.atan2(dir.x, dir.z);
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      const dist = 1.2 + r * (range - 1.2) / (rows - 1);
      const n = 5 + r * 3;
      for (let i = 0; i < n; i++) {
        const a = base + (i / (n - 1) - 0.5) * 2 * arc * 0.9;
        const m = new THREE.Mesh(this.geo.thorn, this.mat.thorn);
        const x = at.x + Math.sin(a) * dist, z = at.z + Math.cos(a) * dist;
        m.position.set(x, 0, z);
        m.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);   // nach außen geneigt
        const h = 0.9 + Math.random() * 0.7, delay = r * 0.06 + Math.random() * 0.03;
        m.scale.set(1, 0.01, 1);
        this._add(m, 1.1 + delay, (k, dt, it) => {
          const t = (1 - it.life / it.max) * it.max - delay;   // Sekunden seit Start
          const up = t < 0 ? 0 : t < 0.09 ? t / 0.09 : t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.3) : 1;
          m.scale.set(1, Math.max(0.01, up * h), 1);
        });
        if (i % 2 === 0) this.game.effects.impact.dustStep(new THREE.Vector3(x, 0, z), dir, 0xb8a888);
      }
    }
    this.game.effects.impact.cracks(at.clone().addScaledVector(dir, range * 0.5), range * 1.1, 1.2, false);
  }

  roots(at, radius) {
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + Math.random() * 0.4, d = radius * (0.3 + Math.random() * 0.6);
      const m = new THREE.Mesh(this.geo.thorn, this.mat.root);
      m.position.set(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d);
      m.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      const h = 0.7 + Math.random() * 0.6;
      this._add(m, 1.4, (k) => { const up = k < 0.1 ? k / 0.1 : k > 0.75 ? (1 - k) / 0.25 : 1; m.scale.set(0.8, Math.max(0.01, up * h), 0.8); });
    }
    this.leaves(at, 8);
  }

  frostNova(at, range = 4) {
    const g = new THREE.Group();
    const shards = [];
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(this.geo.shard, this.mat.ice);
      m.userData.a = i / 22 * Math.PI * 2;
      m.scale.set(0.8, 1.6 + Math.random(), 0.8);
      g.add(m); shards.push(m);
    }
    g.position.set(at.x, 0, at.z);
    this._add(g, 0.9, (k) => {
      const r = range * Math.min(1, k / 0.45);
      for (const m of shards) {
        m.position.set(Math.cos(m.userData.a) * r, 0.2, Math.sin(m.userData.a) * r);
        const s = k > 0.6 ? Math.max(0.01, 1 - (k - 0.6) / 0.4) : 1;
        m.scale.y = (1.6 + (m.userData.a % 1)) * s; m.scale.x = m.scale.z = 0.8 * s;
      }
    });
    this.game.effects.impact.shockwave(at, range * 1.1, 0xd8f0f8);
    this.game.effects.ring(at, range, 0x9fd8ec);
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 4;
      this.fx._emit(at.x, 0.3, at.z, { life: 0.6, vx: Math.cos(a) * v, vy: 1 + Math.random() * 2, vz: Math.sin(a) * v, size: 0.15, color: i % 2 ? 0xffffff : 0xbfe6f2, drag: 2.5 });
    }
    this.game.rig.shake(0.25); this.game.input.rumble(0.5, 120);
  }

  skyArrow(p) {
    const from = p.position.clone().setY(1.4);
    const m = new THREE.Mesh(this.geo.shaft, new THREE.MeshBasicMaterial({ color: 0xfff1c0 }));
    m.position.copy(from);
    this._add(m, 0.5, (k) => {
      m.position.y = 1.4 + k * 14;
      this.fx.trail(m.position, 0xfff1c0);
    });
  }

  /** Viele Pfeile fallen auf eine Fläche (Pfeilregen) */
  arrowRain(at, radius, color = 0xfff1c0) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * radius;
      const x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d;
      const m = new THREE.Mesh(this.geo.shaft, new THREE.MeshBasicMaterial({ color }));
      const delay = Math.random() * 0.25;
      m.position.set(x, 12, z); m.visible = false;
      this._add(m, 0.45 + delay, (k, dt, it) => {
        const t = it.max - it.life - delay;
        if (t < 0) return;
        m.visible = true;
        m.position.y = Math.max(0.3, 12 - t * 45);
        if (m.position.y <= 0.3 && !m.userData.hit) { m.userData.hit = true; m.visible = false; this.stickArrow(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 0, 1), null); }
      });
    }
  }

  /** Lichtstoß an der Waffenspitze (Feuerball, starker Schuss) */
  burst(p, color, size = 0.5) {
    const at = p.parts.tip?.getWorldPosition(new THREE.Vector3()) || p.position.clone().setY(1.2);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      this.fx._emit(at.x, at.y, at.z, { life: 0.25, vx: Math.cos(a) * 3 * size, vy: (Math.random() - 0.3) * 3, vz: Math.sin(a) * 3 * size, size: 0.2 * size + 0.08, color, drag: 4 });
    }
    this.game.projectiles.flash(at, color, 10 * size);
  }

  leaves(at, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 0.8;
      this.fx._emit(at.x + Math.cos(a) * r, 0.3 + Math.random() * 1.2, at.z + Math.sin(a) * r,
        { life: 0.8 + Math.random() * 0.5, vx: -Math.sin(a) * 3, vy: 1 + Math.random() * 1.5, vz: Math.cos(a) * 3, size: 0.18, color: LEAF_COLORS[i % 4], drag: 1.5 });
    }
  }

  flowers(at, n = 3) {
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(this.geo.stem, this.mat.vine);
      const col = FLOWER_COLORS[(Math.random() * 4) | 0];
      const pm = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.2 });
      for (let j = 0; j < 4; j++) {
        const pt = new THREE.Mesh(this.geo.petal, pm);
        pt.position.set(Math.cos(j * 1.57) * 0.06, 0.23, Math.sin(j * 1.57) * 0.06);
        g.add(pt);
      }
      g.add(stem);
      const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.4;
      g.position.set(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r);
      this._add(g, 2.2, (k) => { const s = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1; g.scale.setScalar(Math.max(0.01, s * 1.3)); });
    }
  }

  /** Teleport-Schritt der Zauberin: Funkenwolke am Start- und Zielpunkt */
  teleport(at, color = 0xd6b8ff) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2.5;
      this.fx._emit(at.x + Math.cos(a) * 0.3, 0.3 + Math.random() * 1.4, at.z + Math.sin(a) * 0.3,
        { life: 0.45 + Math.random() * 0.3, vx: Math.cos(a) * v, vy: 0.5 + Math.random() * 2, vz: Math.sin(a) * v, size: 0.16, color: i % 3 ? color : 0xffffff, drag: 3 });
    }
    this.game.projectiles.flash(at.clone().setY(1), color, 6);
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      const k = Math.min(1, 1 - it.life / it.max);
      it.update?.(k, dt, it);
      if (it.life <= 0) {
        if (it.obj) this.scene.remove(it.obj);
        this.items.splice(i, 1);
      }
    }
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;
      if (a.life < 0.3) a.g.position.y = -0.3 * (1 - a.life / 0.3);   // versinkt
      if (a.life <= 0) { this.scene.remove(a.g); this.arrows.splice(i, 1); }
    }
  }

  clear() {
    for (const it of this.items) if (it.obj) this.scene.remove(it.obj);
    for (const a of this.arrows) this.scene.remove(a.g);
    this.items = []; this.arrows = [];
  }
}

let _i = 0;
function i3() { _i = (_i + 1) % 4; return _i; }
