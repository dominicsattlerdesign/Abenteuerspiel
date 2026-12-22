import * as THREE from 'three';
import { ToonMaterial, addOutline } from './Materials.js';
import { mergeStatic } from './Models.js';
import { BREAKABLES } from '../data/breakables.js';
import { AREA_LEVELS } from '../data/areas.js';
import { forestCamps } from '../data/spawns.js';
import { forestPathX } from '../data/forest.js';
import { glutsandPathX } from '../data/glutsand.js';
import { frostPathX } from '../data/frostzinnen.js';
import { fxLevel } from './SpellFx.js';

/**
 * Zerbrechliche Dinge (Schritt 10, B5): Fässer, Kisten, Tontöpfe, Zaunstücke und kleine Statuen.
 * Jedes Ding besteht aus echten Einzelteilen (Dauben, Bretter, Scherben, Steinbrocken), die beim
 * Zerbrechen in Schlagrichtung davonfliegen, am Boden aufspringen und dann wegschrumpfen.
 * Solange es steht, ist es ein Hindernis (world.obstacles, mit Verweis `brk` für Geschosse).
 * Werte: src/data/breakables.js
 */
const B = BREAKABLES;
const UP = new THREE.Vector3(0, 1, 0);

/** Fester Zufall: Dinge stehen bei jedem Besuch an derselben Stelle */
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (mix, r) => {
  const tot = Object.values(mix).reduce((a, b) => a + b, 0);
  let x = r() * tot;
  for (const [k, w] of Object.entries(mix)) { x -= w; if (x <= 0) return k; }
  return Object.keys(mix)[0];
};

const matCache = new Map();
function mat(color, double = false) {
  const key = color + (double ? 'd' : '');
  if (!matCache.has(key)) matCache.set(key, new ToonMaterial({ color, flatShading: true, side: double ? THREE.DoubleSide : THREE.FrontSide }));
  return matCache.get(key);
}

// ---------------------------------------------------------------------------
//  Modelle aus Einzelteilen (jedes Mesh ist später ein fliegendes Teil)
// ---------------------------------------------------------------------------
function piece(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  return m;
}

const BUILD = {
  barrel(g, C, r) {
    const n = 9, R = 0.4, H = 0.9;
    const stave = new THREE.BoxGeometry(2 * Math.PI * R / n * 1.04, H, 0.07);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // Dauben leicht bauchig: in der Mitte etwas weiter außen (zwei Hälften wären zu viele Teile)
      g.add(piece(stave, i % 3 ? C.wood : C.woodDark, Math.sin(a) * R, H / 2, Math.cos(a) * R, 0, a, 0));
    }
    const hoop = new THREE.TorusGeometry(R + 0.04, 0.03, 4, 14);
    for (const y of [0.2, 0.7]) g.add(piece(hoop, C.metal, 0, y, 0, Math.PI / 2));
    g.add(piece(new THREE.CylinderGeometry(R - 0.02, R - 0.02, 0.06, 10), C.woodDark, 0, H - 0.05, 0));
    g.rotation.y = r() * 6;
  },
  crate(g, C, r) {
    const S = 0.82, T = 0.07;
    const side = new THREE.BoxGeometry(S, S, T);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      g.add(piece(side, C.wood, Math.sin(a) * (S / 2 - T / 2), S / 2, Math.cos(a) * (S / 2 - T / 2), 0, a, 0));
    }
    g.add(piece(new THREE.BoxGeometry(S, T, S), C.woodDark, 0, S - T / 2, 0));
    // Querlatten vorne/hinten
    const slat = new THREE.BoxGeometry(S * 1.25, 0.1, 0.05);
    g.add(piece(slat, C.woodDark, 0, S / 2, S / 2 + 0.01, 0, 0, 0.78));
    g.add(piece(slat, C.woodDark, 0, S / 2, -S / 2 - 0.01, 0, 0, -0.78));
    g.rotation.y = r() * 6;
  },
  pot(g, C, r) {
    // Topfform (Profil) in Scherben zerteilt
    const prof = [[0.01, 0], [0.22, 0.02], [0.33, 0.18], [0.35, 0.34], [0.27, 0.52], [0.17, 0.6], [0.2, 0.66]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const n = 6, sc = 0.9 + r() * 0.35;
    for (let i = 0; i < n; i++) {
      const geo = new THREE.LatheGeometry(prof, 3, (i / n) * Math.PI * 2, Math.PI * 2 / n);
      const m = piece(geo, i % 2 ? C.clay : C.clayDark, 0, 0, 0);
      m.material = mat(i % 2 ? C.clay : C.clayDark, true);   // Scherben: auch von innen sichtbar
      g.add(m);
    }
    // Streifen um den Bauch
    g.add(piece(new THREE.TorusGeometry(0.345, 0.025, 4, 12), C.clayDark, 0, 0.32, 0, Math.PI / 2));
    g.scale.setScalar(sc);
  },
  fence(g, C, r) {
    const post = new THREE.BoxGeometry(0.14, 0.95, 0.14);
    const rail = new THREE.BoxGeometry(1.7, 0.1, 0.06);
    g.add(piece(post, C.woodDark, -0.8, 0.47, 0, 0, 0, (r() - 0.5) * 0.12));
    g.add(piece(post, C.woodDark, 0.8, 0.47, 0, 0, 0, (r() - 0.5) * 0.12));
    g.add(piece(rail, C.wood, 0, 0.68, 0.06, 0, 0, (r() - 0.5) * 0.08));
    g.add(piece(rail, C.wood, 0, 0.36, 0.06, 0, 0, (r() - 0.5) * 0.08));
    g.add(piece(new THREE.BoxGeometry(0.1, 0.8, 0.05), C.wood, 0.1, 0.45, 0.1, 0, 0, 0.6));
    g.rotation.y = r() * Math.PI;
  },
  statue(g, C, r) {
    // kleine Steinfigur: Sockel, Körper, Kopf mit Ohren (eine Eule)
    g.add(piece(new THREE.BoxGeometry(0.62, 0.26, 0.62), C.stone, 0, 0.13, 0));
    g.add(piece(new THREE.CylinderGeometry(0.2, 0.27, 0.5, 7), C.stone, 0, 0.51, 0));
    g.add(piece(new THREE.DodecahedronGeometry(0.22, 0), C.stone, 0, 0.88, 0));
    const ear = new THREE.ConeGeometry(0.06, 0.16, 4);
    g.add(piece(ear, C.stone, -0.11, 1.07, 0, 0, 0, 0.3));
    g.add(piece(ear, C.stone, 0.11, 1.07, 0, 0, 0, -0.3));
    g.add(piece(new THREE.BoxGeometry(0.64, 0.05, 0.64), C.moss, 0, 0.28, 0));   // Moos / Sand auf dem Sockel
    for (const sx of [-0.08, 0.08]) {
      const eye = piece(new THREE.SphereGeometry(0.045, 6, 4), 0x2a2a2a, sx, 0.9, 0.19);
      g.add(eye);
    }
    g.rotation.y = r() * 6;
  },
};

// --- Frostzinnen: Schneemann, Eisblock, Felsüberhang mit Eiszapfen ---
Object.assign(BUILD, {
  snowman(g, C, r) {
    const ball = (rad, y) => g.add(piece(new THREE.IcosahedronGeometry(rad, 1), C.snow, (r() - 0.5) * 0.04, y, (r() - 0.5) * 0.04));
    ball(0.42, 0.36); ball(0.31, 0.92); ball(0.22, 1.34);
    g.add(piece(new THREE.ConeGeometry(0.05, 0.22, 5), C.carrot, 0, 1.34, 0.28, Math.PI / 2));
    for (const sx of [-0.08, 0.08]) g.add(piece(new THREE.SphereGeometry(0.035, 5, 4), C.coal, sx, 1.42, 0.19));
    for (let i = 0; i < 3; i++) g.add(piece(new THREE.SphereGeometry(0.04, 5, 4), C.coal, 0, 0.78 + i * 0.13, 0.3 - Math.abs(i - 1) * 0.02));
    // Arme aus Zweigen, Mütze oder Schal
    for (const s of [-1, 1]) g.add(piece(new THREE.CylinderGeometry(0.02, 0.025, 0.6, 4), C.woodDark, s * 0.45, 1.0, 0, 0, 0, s * 1.0));
    if (r() < 0.5) g.add(piece(new THREE.CylinderGeometry(0.17, 0.2, 0.18, 8), C.cloth, 0, 1.56, 0));
    else g.add(piece(new THREE.TorusGeometry(0.22, 0.05, 4, 10), C.cloth, 0, 1.14, 0, Math.PI / 2));
    g.rotation.y = r() * 1.2 - 0.6;   // schaut ungefähr zur Kamera
  },
  iceblock(g, C, r) {
    // Eisblock aus mehreren Scherben (zerspringt in Splitter)
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.add(piece(new THREE.DodecahedronGeometry(0.32 + r() * 0.1, 0), i % 2 ? C.ice : C.iceLight,
        Math.cos(a) * 0.25, 0.3 + (i % 3) * 0.18, Math.sin(a) * 0.25, r() * 3, r() * 3, 0));
    }
    g.add(piece(new THREE.DodecahedronGeometry(0.3, 0), C.iceDeep, 0, 0.55, 0));
    g.add(piece(new THREE.BoxGeometry(0.7, 0.08, 0.6), C.snow, 0, 0.95, 0, 0, r(), 0));
    g.scale.setScalar(0.95 + r() * 0.3);
  },
  icicles(g, C, r) {
    // Felsüberhang auf zwei Steinen, darunter hängen Eiszapfen – ein Treffer lässt sie herunterfallen
    g.add(piece(new THREE.DodecahedronGeometry(0.3, 0), C.stone, -0.5, 0.3, 0));
    g.add(piece(new THREE.DodecahedronGeometry(0.3, 0), C.stone, 0.5, 0.3, 0));
    g.add(piece(new THREE.BoxGeometry(1.5, 0.22, 0.6), C.stone, 0, 0.72, 0, 0, 0, (r() - 0.5) * 0.1));
    g.add(piece(new THREE.BoxGeometry(1.45, 0.1, 0.58), C.snow, 0, 0.88, 0));
    for (let i = 0; i < 6; i++) {
      const l = 0.22 + r() * 0.3;
      const m = piece(new THREE.ConeGeometry(0.05, l, 5), i % 2 ? C.ice : C.iceLight, -0.55 + i * 0.22, 0.6 - l / 2, (r() - 0.5) * 0.3, Math.PI);
      g.add(m);
    }
    g.rotation.y = r() * 6;
  },
});

const wholeMats = {};
/** Gemeinsames Material für alle verbundenen Dinge (Vertex-Farben); Töpfe zweiseitig */
function wholeMat(double) {
  return (wholeMats[double] ||= new ToonMaterial({ name: 'breakable', vertexColors: true, flatShading: true, side: double ? THREE.DoubleSide : THREE.FrontSide }));
}

export class Breakables {
  constructor(game) {
    this.game = game;
    this.list = [];     // stehende Dinge
    this.flying = [];   // fliegende Teile { m, v, w, life, max, s0 }
    this.broken = 0;    // für Tests
  }

  clear() {
    for (const b of this.list) {
      b.group.parent?.remove(b.group);
      for (const o of b.group.children) if (o.name === 'merged') o.geometry.dispose();
    }
    for (const f of this.flying) f.m.parent?.remove(f.m);
    this.list = []; this.flying = [];
  }

  /** Dinge eines Gebiets aufstellen (an Lagern und am Weg) */
  build(world, areaId) {
    this.clear();
    this.world = world;
    const A = B.areas[areaId];
    if (!A) return;
    const r = rng({ forest: 9187, glutsand: 5521, frostzinnen: 7717 }[areaId] || 4242);
    const lv = AREA_LEVELS[areaId]?.enemies;
    this.level = Array.isArray(lv) ? lv[0] : lv || 1;
    const camps = areaId === 'forest' ? forestCamps() : world.camps || [];
    const pathX = { forest: forestPathX, glutsand: glutsandPathX, frostzinnen: frostPathX }[areaId] || (() => 0);
    const spots = [];
    // 1) am Rand der Lager-Lichtungen
    for (const c of camps) {
      const n = A.camp[0] + Math.floor(r() * (A.camp[1] - A.camp[0] + 1));
      const a0 = r() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = a0 + i * (0.45 + r() * 0.3), d = 3.6 + r() * 1.4;
        spots.push({ x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, camp: true });
      }
    }
    // 2) kleine Gruppen am Wegrand
    const bd = world.bounds;
    for (let z = bd.maxZ - 14; z > bd.minZ + 10; z -= A.path.every * (0.8 + r() * 0.4)) {
      const side = r() < 0.5 ? -1 : 1, off = A.path.offset[0] + r() * (A.path.offset[1] - A.path.offset[0]);
      const cx = pathX(z) + side * off;
      const n = A.path.size[0] + Math.floor(r() * (A.path.size[1] - A.path.size[0] + 1));
      for (let i = 0; i < n; i++) spots.push({ x: cx + (r() - 0.5) * 1.6, z: z + (i - (n - 1) / 2) * 1.15 + (r() - 0.5) * 0.4 });
    }
    const avoid = [
      ...(this.game.loot?.chests || []).map((c) => ({ x: c.position.x, z: c.position.z, r: 2.4 })),
      ...(this.game.waypointStones || []).map((w) => ({ x: w.pos.x, z: w.pos.z, r: 3 })),
      ...(this.game.portals || []).map((p) => ({ x: p.mesh?.position.x ?? 0, z: p.mesh?.position.z ?? 0, r: 3.5 })),
    ];
    const bf = this.game.bossFight;
    if (bf?.center) avoid.push({ x: bf.center.x, z: bf.center.z, r: (bf.radius || 12) + 3 });
    for (const s of spots) {
      if (this.list.length >= B.max) break;
      const type = pick(A.mix, r), T = B.types[type];
      const rad = type === 'fence' ? 0.9 : T.radius;
      if (s.x < bd.minX + 2 || s.x > bd.maxX - 2 || s.z < bd.minZ + 2 || s.z > bd.maxZ - 2) continue;
      if (world.obstacles.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < o.r + rad + 0.25)) continue;
      if (avoid.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < o.r)) continue;
      if (!s.camp && world._nearReserved?.(s.x, s.z)) continue;   // Schlucht, Orte, Wegsteine …
      if ((world.heightAt?.(s.x, s.z) ?? 0) < -0.2) continue;       // nicht in Mulden (Bergsee, Spalten)
      if (this.list.some((b) => Math.hypot(b.x - s.x, b.z - s.z) < b.rad + rad + 0.15)) continue;
      this._place(type, s.x, s.z, A.colors, r);
    }
  }

  _place(type, x, z, colors, r) {
    const T = B.types[type];
    // Einzelteile (für später) und ein verbundenes Ganzes mit Vertex-Farben (1 Mesh + Kontur statt ~10–20)
    const pieces = new THREE.Group();
    BUILD[type](pieces, colors, r);
    const y = this.world.heightAt?.(x, z) || 0;
    pieces.position.set(x, y, z);
    const group = pieces.clone();
    const whole = mergeStatic(group, /(?!)/);
    if (whole) {
      whole.material.dispose();
      whole.material = wholeMat(type === 'pot');
    }
    addOutline(group);
    this.world.root.add(group);
    const b = { type, def: T, x, z, rad: type === 'fence' ? 0.9 : T.radius, hp: T.hp, group, pieces, wobble: 0, obstacles: [] };
    if (type === 'fence') {
      // Zaun: zwei kleine Kreise an den Pfosten statt eines großen
      const a = group.rotation.y;
      for (const s of [-0.65, 0, 0.65]) b.obstacles.push({ x: x + Math.cos(a) * s, z: z - Math.sin(a) * s, r: T.radius, brk: b });
    } else b.obstacles.push({ x, z, r: T.radius, brk: b });
    this.world.obstacles.push(...b.obstacles);
    this.list.push(b);
    return b;
  }

  /** Flächen- und Nahkampftreffer der Figur (aus EnemyManager.hitArea) */
  hitArea(center, dir, range, arc, def) {
    for (const b of [...this.list]) {
      const to = new THREE.Vector3(b.x - center.x, 0, b.z - center.z);
      const d = to.length();
      if (d > range + b.rad) continue;
      if (dir && arc < Math.PI && d > 0.4 && dir.angleTo(to) > arc + 0.15) continue;
      this.hit(b, d > 0.01 ? to.normalize() : dir, def);
    }
  }

  /** Ein Ding wurde getroffen (Richtung = Schlag-/Flugrichtung) */
  hit(b, dir, def) {
    if (!this.list.includes(b)) return;
    const G = this.game;
    b.hp -= def?.feel === 'heavy' || def?.explode ? 2 : 1;
    if (b.hp > 0) {
      b.wobble = B.wobble;
      G.audio?.play(b.type === 'statue' ? 'matChitin' : b.def.hitSound || 'matWood', 0.8);
      G.effects?.impact?.chunks(new THREE.Vector3(b.x, 0, b.z), 4, 0.8);
      return;
    }
    this._break(b, dir || new THREE.Vector3(0, 0, -1));
  }

  _break(b, dir) {
    const G = this.game, fx = G.effects, at = new THREE.Vector3(b.x, 0, b.z);
    this.list.splice(this.list.indexOf(b), 1);
    for (const o of b.obstacles) { const i = this.world.obstacles.indexOf(o); if (i >= 0) this.world.obstacles.splice(i, 1); }
    this.broken++;
    // Das verbundene Ganze gegen die Einzelteile tauschen (Kontur erst jetzt, nur für diese)
    const parent = this.world.root, P = B.burst;
    parent.remove(b.group);
    for (const o of b.group.children) if (o.name === 'merged') o.geometry.dispose();
    b.pieces.rotation.z = b.group.rotation.z;
    addOutline(b.pieces);
    parent.add(b.pieces);
    b.group = b.pieces;
    b.group.updateMatrixWorld(true);
    const center = new THREE.Vector3(b.x, b.group.position.y + 0.4, b.z);
    for (const m of [...b.group.children]) {
      m.updateMatrixWorld(true);
      const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
      m.matrixWorld.decompose(wp, wq, ws);
      parent.add(m);
      m.position.copy(wp); m.quaternion.copy(wq); m.scale.copy(ws);
      const out = wp.clone().sub(center).setY(0);
      if (out.lengthSq() < 0.0001) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      out.normalize();
      const k = 0.6 + Math.random() * 0.8;
      const v = out.multiplyScalar(P.side * 0.55 * k).addScaledVector(dir, P.side * 0.7 * k);
      v.y = P.up * (0.6 + Math.random() * 0.7) + (wp.y - center.y) * 2;
      const life = B.pieceLife[0] + Math.random() * (B.pieceLife[1] - B.pieceLife[0]);
      this.flying.push({ m, v, w: new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(P.spin),
        life, max: life, s0: ws.clone(), r: 0.12 });
    }
    parent.remove(b.group);
    // Staub, Splitter, Geräusch, Kamera
    const stone = b.type === 'statue', clay = b.type === 'pot', cold = b.def.dust != null;
    const dust = cold ? b.def.dust : stone ? 0xb8b2a4 : clay ? 0xc89a74 : 0xb59a76;
    if (cold) G.frostLife?.puffs?.powder(b.x, 0.3, b.z, 10, 1.6);   // Pulverschnee stiebt
    fx?.impact?.dustRing(at, stone ? 1.3 : 0.9, Math.round(12 * fxLevel().particles), dust);
    fx?.impact?.chunks(at, stone ? 10 : 6, 1.2);
    if (fx?._emit) for (let i = 0; i < 10; i++) {
      fx._emit(b.x, 0.5, b.z, { life: 0.5, vx: (Math.random() - 0.5) * 5 + dir.x * 2, vy: 1.5 + Math.random() * 3, vz: (Math.random() - 0.5) * 5 + dir.z * 2,
        size: 0.18, color: cold ? b.def.dust : clay ? 0xd9a07a : stone ? 0xd8d2c4 : 0xd8b88a, drag: 2, grav: -9 });
    }
    G.audio?.play(b.def.sound);
    G.rig?.shake(stone ? 0.18 : 0.1);
    G.input?.rumble?.(stone ? 0.35 : 0.2, 90);
    // Beute (selten)
    const T = b.def, lvK = 1 + (this.level - 1) * 0.15;
    if (Math.random() < T.gold && G.loot) {
      const amount = Math.round((T.goldAmount[0] + Math.random() * (T.goldAmount[1] - T.goldAmount[0])) * lvK);
      G.loot._spawn('gold', at, { amount });
    }
    if (Math.random() < T.potion && G.loot) G.loot._spawn('potion', at, { potion: Math.random() < 0.6 ? 'health' : 'mana' });
  }

  update(dt) {
    // Weit entfernte Dinge nicht zeichnen (jedes besteht aus vielen Einzelteilen)
    const pp = this.game.player?.position, far2 = B.viewDistance * B.viewDistance;
    for (const b of this.list) {
      if (pp) b.group.visible = (b.x - pp.x) ** 2 + (b.z - pp.z) ** 2 < far2;
      if (b.wobble <= 0) continue;
      b.wobble = Math.max(0, b.wobble - dt);
      const k = b.wobble / B.wobble;
      b.group.rotation.z = Math.sin(k * 26) * 0.12 * k;
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i], m = f.m;
      f.life -= dt;
      f.v.y -= 16 * dt;
      m.position.addScaledVector(f.v, dt);
      m.rotation.x += f.w.x * dt; m.rotation.y += f.w.y * dt; m.rotation.z += f.w.z * dt;
      const ground = (this.world?.heightAt?.(m.position.x, m.position.z) || 0) + f.r * 0.5;
      if (m.position.y < ground) {
        m.position.y = ground;
        if (f.v.y < -1.5) { f.v.y *= -0.32; f.v.x *= 0.55; f.v.z *= 0.55; f.w.multiplyScalar(0.5); }
        else { f.v.set(f.v.x * 0.85, 0, f.v.z * 0.85); f.w.multiplyScalar(0.8); }
      }
      // am Ende schrumpfen
      const k = Math.min(1, f.life / 0.45);
      if (k < 1) m.scale.copy(f.s0).multiplyScalar(Math.max(0.001, k));
      if (f.life <= 0) { m.parent?.remove(m); this.flying.splice(i, 1); }
    }
  }
}
