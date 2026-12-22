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
    this.kind = building.def.model.replace('house_', '');   // smithy, witch, tavern, elder, barn, home_a, home_b
    this.areaId = 'village';                                 // man ist noch im Dorf (Verkaufen, Speichern …)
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
    list.slice(0, 4).forEach((o, i) => {
      const fire = (o.name || '').startsWith('fx_fire');
      const l = new THREE.PointLight(fire ? P.ember : P.glow, fire ? 3.6 : 2, fire ? 7 : 5, 1.8);
      l.position.copy(this.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
      if (!fire) l.position.y = Math.max(l.position.y, 2.7); // nicht direkt neben Köpfen (überstrahlt)
      this.root.add(l);
      this.points.push({ l, base: l.intensity, seed: i * 3.1 });
    });
    for (const f of this.marks.fx_fire || []) this.flames.push(f.getWorldPosition(new THREE.Vector3()));
    this.steam = (this.marks.fx_steam || []).map((o) => o.getWorldPosition(new THREE.Vector3()));
  }

  /** Bewohner, Katze, Truhe auf ihre Plätze */
  _spots() {
    for (const [key, list] of Object.entries(this._allSpots())) for (const o of list) {
      // Name exakt (spot_guest2) oder ohne Nummer (spot_cat001 → cat)
      const exact = o.name.replace('spot_', '');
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
  /** Grafikstufe: Schatten an/aus und Auflösung (Lichter regelt das Lichtbudget) */
  applyQuality() {
    const sh = Quality.g.shadows || 512;
    this.sun.castShadow = Quality.g.shadows > 0;
    if (this.sun.shadow.mapSize.x !== sh) { this.sun.shadow.mapSize.set(sh, sh); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }
  reserve() {}

  update(dt, t) {
    for (const p of this.points) p.l.intensity = p.base * (0.85 + Math.sin(t * 11 + p.seed) * 0.06 + Math.sin(t * 6.7 + p.seed) * 0.07 + Math.random() * 0.04);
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
