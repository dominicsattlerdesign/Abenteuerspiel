import * as THREE from 'three';
import { Models, mergeStatic } from './Models.js';
import { addOutline, toon } from './Materials.js';
import { scanMarks } from './VillageBuilder.js';
import { buildCharacter } from '../entities/PlayerModel.js';
import { PALETTE as P } from '../data/palette.js';
import { INTERIOR_NPCS, INTERIOR_LIGHT } from '../data/interiors.js';
import { Settings } from './Settings.js';
import { Quality } from './Quality.js';
import { snapToShadowTexels } from './World.js';

/** Innenräume liegen weit weg vom Dorf (das Dorf ist währenddessen unsichtbar) */
const OFFSET = new THREE.Vector3(400, 0, 0);
const SUN_OFFSET = new THREE.Vector3(-6, 9, 8);

/**
 * Ein Innenraum (Blender-Datei interior_<art>.glb), wird erst beim Betreten geladen.
 * Vertritt im Spiel die „Welt“: gleiche Methoden wie World (Kollision, Licht, Update …).
 */
export class Interior {
  /** Modell nachladen (falls noch nicht geschehen) */
  static async prepare(kind) { return Models.load(`interior_${kind}`); }

  constructor(scene, game, building) {
    this.scene = scene;
    this.game = game;
    this.building = building;
    // smithy, witch, tavern, elder, barn, home_a, home_b … oder ein Haus in einem Gebiet (gh_…, src/data/areaHouses.js)
    this.kind = building.def.interior || building.def.model.replace('house_', '');
    this.areaId = building.areaId || 'village';              // man ist noch im Dorf bzw. Gebiet (Verkaufen, Speichern …)
    this.house = building.house || null;                     // Haus in einem Gebiet: drinnen wird gekämpft
    this.foeSpots = [];
    this.isInterior = true;
    this.root = new THREE.Group();
    this.root.position.copy(OFFSET);
    scene.add(this.root);
    this.obstacles = [];
    this.fadeables = [];
    this.npcs = [];
    this.flames = [];
    this.bounds = { minX: OFFSET.x - 14, maxX: OFFSET.x + 14, minZ: OFFSET.z - 12, maxZ: OFFSET.z + 12 };

    const m = Models.create(`interior_${this.kind}`);
    this.model = m;
    if (m) {
      mergeStatic(m.object, undefined, m.mats);
      this.root.add(m.object);
      this.root.updateMatrixWorld(true);
      this.marks = scanMarks(this, m.object);
      addOutline(m.object, { width: 0.03 });
    } else this.marks = {};
    this._lights();
    this._shafts();
    this._spots();
    // Nebel/Hintergrund fürs Innere (wird beim Verlassen zurückgesetzt)
    this._fog = scene.fog; this._bg = scene.background;
    scene.fog = new THREE.Fog(INTERIOR_LIGHT.fog, 18, 40);
    scene.background = new THREE.Color(INTERIOR_LIGHT.fog);
  }

  /** Weltposition einer Markierung */
  mark(name) {
    const o = this.marks[name]?.[0];
    return o ? o.getWorldPosition(new THREE.Vector3()) : null;
  }

  _lights() {
    const L = INTERIOR_LIGHT;
    this.hemi = new THREE.HemisphereLight(L.sky, L.ground, L.hemi);
    const sun = this.sun = new THREE.DirectionalLight(L.sun, L.sunPower);
    sun.castShadow = true;
    const size = Quality.g.shadows || 512;
    sun.shadow.mapSize.set(size, size);
    sun.castShadow = Quality.g.shadows > 0;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    this.root.add(this.hemi, sun, sun.target);
    // Warme, flackernde Punktlichter (Lampen, Kerzen, Kamin)
    const list = [...(this.marks.fx_light || []), ...(this.marks.fx_fire || [])];
    // Wie viele davon gleichzeitig leuchten, regelt das Lichtbudget der Grafikstufe (src/systems/LightBudget.js)
    this.points = [];
    this.halos = [];
    list.forEach((o) => {
      // weicher Schein um jede Lampe/Kerze und um das Feuer (billig, auch auf schwachen Geräten)
      const fire = (o.name || '').startsWith('fx_fire');
      const h = new THREE.Sprite(haloMaterial());
      h.scale.setScalar(fire ? L.halo.fire : L.halo.lamp);
      h.position.copy(this.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
      h.renderOrder = 5;
      this.root.add(h);
      this.halos.push({ h, base: h.scale.x, seed: Math.random() * 9 });
    });
    list.slice(0, L.maxPoints).forEach((o, i) => {
      const fire = (o.name || '').startsWith('fx_fire');
      const C = fire ? L.fire : L.lamp;
      const l = new THREE.PointLight(C.color, C.power, C.range, 1.8);
      l.position.copy(this.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
      if (!fire) l.position.y = Math.max(l.position.y, 2.7); // nicht direkt neben Köpfen (überstrahlt)
      this.root.add(l);
      this.points.push({ l, base: l.intensity, seed: i * 3.1 });
    });
    for (const f of this.marks.fx_fire || []) this.flames.push(f.getWorldPosition(new THREE.Vector3()));
    this.steam = (this.marks.fx_steam || []).map((o) => o.getWorldPosition(new THREE.Vector3()));
  }

  /** Abendsonne durch die Fenster: Lichtstrahl, Lichtfleck am Boden, tanzender Staub */
  _shafts() {
    this.dust = [];
    const S = INTERIOR_LIGHT.shaft;
    const col = new THREE.Color(S.color);
    for (const o of this.marks.fx_shaft || []) {
      const c = this.root.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
      const s = o.getWorldScale(new THREE.Vector3());
      const w = s.x * 2, h = s.z * 2;      // Fensterbreite (x) und -höhe (Blender z → Spiel y)
      const top = c.y + h / 2, bot = c.y - h / 2;
      // Strahl: vom Fenster schräg nach vorne auf den Boden (Fenster in der Rückwand, Raum-Vorderseite = +z)
      const z0 = c.z, z1 = c.z + S.reach, z2 = c.z + S.reach * (top / Math.max(0.5, bot) * 0.55);
      const pos = [], cols = [];
      const quad = (a, b, cc, d, ka, kb) => {
        pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
        const A = col.clone().multiplyScalar(S.power * ka), B = col.clone().multiplyScalar(S.power * kb);
        for (const k of [A, B, B, A, B, A]) cols.push(k.r, k.g, k.b);
      };
      for (const dx of [-w / 2, w / 2]) {        // zwei Seitenflächen + obere/untere Fläche
        quad([c.x + dx, top, z0], [c.x + dx * 1.15, 0.02, z2], [c.x + dx * 1.15, 0.02, z1], [c.x + dx, bot, z0], 1, 0.15);
      }
      quad([c.x - w / 2, top, z0], [c.x - w / 2 * 1.15, 0.02, z2], [c.x + w / 2 * 1.15, 0.02, z2], [c.x + w / 2, top, z0], 0.8, 0.1);
      quad([c.x - w / 2, bot, z0], [c.x - w / 2 * 1.15, 0.02, z1], [c.x + w / 2 * 1.15, 0.02, z1], [c.x + w / 2, bot, z0], 0.8, 0.1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.renderOrder = 4;
      // Lichtfleck am Boden (weiches Rechteck)
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.2, z2 - z1 + 0.3), new THREE.MeshBasicMaterial({
        map: softRect(), color: col.clone().multiplyScalar(S.floor), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(c.x, 0.025, (z1 + z2) / 2);
      patch.renderOrder = 3;
      this.root.add(beam, patch);
      // Staub im Licht
      const n = Quality.count(S.dust, 'particles');
      if (n > 0) {
        const dp = new Float32Array(n * 3), seeds = [];
        for (let i = 0; i < n; i++) seeds.push({ k: Math.random(), u: Math.random() - 0.5, ph: Math.random() * 6, sp: 0.03 + Math.random() * 0.05 });
        const dg = new THREE.BufferGeometry();
        dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
        const pts = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe0b0, size: 0.035, transparent: true, opacity: 0.8,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        pts.frustumCulled = false;
        this.root.add(pts);
        this.dust.push({ pts, seeds, c, w, top, bot, z0, z1, z2 });
      }
    }
  }

  /** Bewohner, Katze, Truhe auf ihre Plätze */
  _spots() {
    for (const [key, list] of Object.entries(this._allSpots())) for (const o of list) {
      // Name exakt (spot_guest2) oder ohne Nummer (spot_cat001 → cat)
      const exact = o.name.replace('spot_', '');
      if (exact.startsWith('foe')) { this.foeSpots.push({ name: o.name, pos: o.getWorldPosition(new THREE.Vector3()), yaw: this._yawOf(o) }); continue; }
      const id = INTERIOR_NPCS[exact] ? exact : key.replace('spot_', '');
      const def = INTERIOR_NPCS[id];
      const pos = o.getWorldPosition(new THREE.Vector3());
      const yaw = this._yawOf(o);
      if (def && this.npcs.some((n) => n.id === (def.id || id))) continue;
      if (def) {
        const parts = buildCharacter(def.look, def.colors, {}, def.model || null);
        parts.ring.visible = false;
        def.extra?.(parts);
        parts.group.position.copy(pos);
        parts.group.rotation.y = yaw;
        this.scene.add(parts.group);
        this.root.attach(parts.group);
        this.obstacles.push({ x: pos.x, z: pos.z, r: 0.55 });
        this.npcs.push({ id: def.id || id, name: def.name, icon: def.icon, position: pos, parts, time: Math.random() * 5, homeYaw: yaw, talk: def.talk });
      } else if (id === 'cat') {
        this.cat = buildCat();
        this.cat.position.copy(pos).add(new THREE.Vector3(0, 0.2, 0));
        this.cat.rotation.y = yaw;
        this.scene.add(this.cat);
        this.root.attach(this.cat);
      } else if (id === 'chest') {
        this.chestSpot = { pos, yaw };
      }
    }
    this.foeSpots.sort((a, b) => a.name.localeCompare(b.name));
  }

  _allSpots() {
    const out = {};
    this.model?.object.traverse((n) => {
      const base = (n.name || '').replace(/_?\d+$/, '');
      if (base.startsWith('spot_')) (out[base] ||= []).push(n);
    });
    return out;
  }

  /** Blickrichtung eines Empties (Blender: Vorderseite −Y → im Spiel +Z) */
  _yawOf(o) {
    const q = o.getWorldQuaternion(new THREE.Quaternion());
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return Math.atan2(f.x, f.z);
  }

  get exit() { return this.mark('door_exit') || OFFSET.clone(); }
  heightAt() { return 0; }
  standHeight() { return 0; }
  /** Grafikstufe: Schatten an/aus und Auflösung (Lichter regelt das Lichtbudget) */
  applyQuality() {
    const sh = Quality.g.shadows || 512;
    this.sun.castShadow = Quality.g.shadows > 0;
    if (this.sun.shadow.mapSize.x !== sh) { this.sun.shadow.mapSize.set(sh, sh); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }
  reserve() {}

  update(dt, t) {
    for (const p of this.points) p.l.intensity = p.base * (0.85 + Math.sin(t * 11 + p.seed) * 0.06 + Math.sin(t * 6.7 + p.seed) * 0.07 + Math.random() * 0.04);
    for (const h of this.halos) h.h.scale.setScalar(h.base * (0.94 + Math.sin(t * 9 + h.seed) * 0.04 + Math.sin(t * 5.3 + h.seed) * 0.03));
    // Staub: schwebt langsam im Strahl auf und ab
    for (const d of this.dust) {
      const a = d.pts.geometry.attributes.position;
      d.seeds.forEach((s, i) => {
        const k = (s.k + t * s.sp * 0.25) % 1;                   // wandert langsam vom Fenster Richtung Boden
        const y = d.bot + (d.top - d.bot) * (0.5 + Math.sin(t * 0.4 + s.ph) * 0.4);
        const yy = y * (1 - k) + 0.1 * k;
        a.setXYZ(i, d.c.x + s.u * d.w * (1 + k * 0.15) + Math.sin(t * 0.7 + s.ph) * 0.05, yy, d.z0 + ((d.z1 + d.z2) / 2 - d.z0) * k);
      });
      a.needsUpdate = true;
    }
    const fx = this.game.effects;
    for (const f of this.flames) if (Math.random() < dt * 9) {
      fx._emit(f.x + (Math.random() - 0.5) * 0.4, f.y, f.z + (Math.random() - 0.5) * 0.2,
        { vx: (Math.random() - 0.5) * 0.2, vy: 0.6 + Math.random() * 0.8, vz: 0, life: 0.5 + Math.random() * 0.5, size: 0.12 + Math.random() * 0.1, color: Math.random() < 0.5 ? P.ember : P.gold, drag: 0.5 });
    }
    for (const s of this.steam) if (Math.random() < dt * 4) {
      fx._emit(s.x + (Math.random() - 0.5) * 0.5, s.y, s.z + (Math.random() - 0.5) * 0.5,
        { vx: 0, vy: 0.5, vz: 0, life: 0.9, size: 0.18, color: P.grassLight, drag: 0.5 });
    }
    if (this.cat) {
      const tail = this.cat.userData.tail;
      tail.rotation.y = Math.sin(t * 1.5) * 0.5;
      this.cat.userData.body.scale.y = 1 + Math.sin(t * 1.8) * 0.05;
    }
  }

  followTarget(target) {
    // wie draußen: auf das Texelraster der Schattenkarte einrasten (Raum ist ±9 m groß), sonst kriechen Kanten
    const local = this.root.worldToLocal((this._t ||= new THREE.Vector3()).copy(target));   // Raum-Koordinaten
    const p = snapToShadowTexels(local, 18 / this.sun.shadow.mapSize.x, this.game?.world?.snapShadow ?? true, SUN_OFFSET);
    this.sun.position.copy(p).add(SUN_OFFSET);
    this.sun.target.position.copy(p);
  }

  updateFading() {}

  resolveCollision(pos, radius) {
    for (const o of this.obstacles) {
      const dx = pos.x - o.x, dz = pos.z - o.z;
      const d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min && d > 0.0001) { pos.x = o.x + (dx / d) * min; pos.z = o.z + (dz / d) * min; }
    }
    const b = this.bounds;
    pos.x = Math.max(b.minX, Math.min(b.maxX, pos.x));
    pos.z = Math.max(b.minZ, Math.min(b.maxZ, pos.z));
  }

  dispose() {
    this.scene.fog = this._fog;
    this.scene.background = this._bg;
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      if (o.userData.sharedGeometry || o.material?.userData?.isOutline) return;
      if (o.geometry && !o.userData.sharedGeometry) o.geometry.dispose();
    });
  }
}

/** Kleine Katze, die sich auf dem Kissen einrollt */
export function buildCat() {
  const g = new THREE.Group();
  const fur = toon(P.roofOrange), light = toon(P.cream);
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1).scale(1.3, 0.7, 1), fur);
  body.position.y = 0.13;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), fur);
  head.position.set(0.27, 0.15, 0.05);
  const snout = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), light);
  snout.position.set(0.37, 0.12, 0.07);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), fur);
    ear.position.set(0.27, 0.28, 0.05 + s * 0.07);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.05), toon(P.ink));
    eye.position.set(0.38, 0.18, 0.05 + s * 0.055);
    g.add(ear, eye);
  }
  const tail = new THREE.Group();
  tail.position.set(-0.26, 0.1, 0);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.4, 5), fur);
  t.rotation.z = Math.PI / 2; t.position.x = -0.2;
  tail.add(t);
  g.add(body, head, snout, tail);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  addOutline(g, { width: 0.02 });
  g.userData = { tail, body };
  return g;
}

/** Weicher, warmer Schein (Sprite-Textur, einmal erzeugt) */
let _halo = null;
function haloMaterial() {
  if (_halo) return _halo;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const H = INTERIOR_LIGHT.halo;
  _halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: H.color, opacity: H.opacity, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  return _halo;
}

/** Weiches Rechteck (für den Lichtfleck am Boden) */
let _rect = null;
function softRect() {
  if (_rect) return _rect;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), img = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const e = (v) => Math.min(1, Math.min(v, 63 - v) / 18);
    const a = e(x) * e(y);
    const i = (y * 64 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * a * a * (3 - 2 * a); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  _rect = new THREE.CanvasTexture(c);
  return _rect;
}
