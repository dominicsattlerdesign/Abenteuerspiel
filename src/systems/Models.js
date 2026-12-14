import * as THREE from 'three';
import { ToonMaterial, addOutline } from './Materials.js';
import { PALETTE } from '../data/palette.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { MODELS, MODEL_SETTINGS } from '../data/models.js';

/**
 * Lädt Blender-Modelle (.glb) aus /assets/models/ und ersetzt damit die Platzhalter.
 *
 * Vite findet beim Start automatisch alle .glb-Dateien im Ordner (import.meta.glob) –
 * es wird also nichts „ins Blaue“ geladen. Welche Datei wofür ist, steht in src/data/models.js.
 * Fehlt eine Datei oder ist sie kaputt, bleibt einfach der Platzhalter.
 */
const FILES = import.meta.glob('/assets/models/*.glb', { eager: true, query: '?url', import: 'default' });
const urlFor = (file) => FILES[`/assets/models/${file}`];

const loaded = {};  // Schlüssel -> { scene, clips, cfg, fit, y }
const pending = {}; // Schlüssel -> laufendes Nachladen (Promise)
const GEAR_SLOTS = ['helm', 'body', 'gloves', 'boots'];

/**
 * Blender-Material in das Spiel-Material (Toon) umwandeln: gleiche Farbe/Textur.
 * Heißt das Material wie eine Palettenfarbe (z. B. „roofRed“), kommt die Farbe aus palette.js.
 * Materialien „glow…“ leuchten (Fenster, Laternen) und bekommen dadurch Bloom.
 */
function toMatte(m) {
  if (!MODEL_SETTINGS.matte || !m || m.isMeshToonMaterial || m.isMeshBasicMaterial) return m;
  const base = (m.name || '').replace(/[._]\d+$/, '');
  const pal = PALETTE[base] ?? PALETTE[base.replace(/^glow/, '').replace(/^./, (c) => c.toLowerCase())];
  if (/^glow/i.test(base)) {
    const col = pal ?? PALETTE.glow;
    return new ToonMaterial({ name: m.name, color: col, emissive: col, emissiveIntensity: 2.4 });
  }
  const out = new ToonMaterial({
    name: m.name, color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap,
    emissiveIntensity: m.emissiveIntensity ?? 1, transparent: m.transparent, opacity: m.opacity,
    alphaTest: m.alphaTest, side: m.side, vertexColors: m.vertexColors, flatShading: m.flatShading,
  });
  if (pal !== undefined) out.color.setHex(pal);
  return out;
}

/**
 * Spielt Animationen aus der .glb-Datei nach Spielzustand ab ('idle', 'walk', 'attack' …).
 * Welcher Zustand welche Blender-Aktion nutzt, steht in models.js unter `anims`.
 */
export class Animator {
  constructor(root, clips, map = {}) {
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = new Map(clips.map((c) => [c.name, c]));
    this.map = map;
    this.current = null; this.state = null;
  }

  _clip(state) {
    for (const n of this.map[state] || [state]) if (this.clips.has(n)) return this.clips.get(n);
    return null;
  }

  has(state) { return !!this._clip(state); }

  /** Zustand wechseln (weiche Überblendung). `once`: nicht wiederholen, am Ende stehen bleiben. */
  play(state, once = false) {
    if (state === this.state) return;
    this.state = state;
    const clip = this._clip(state);
    if (!clip) { // keine passende Aktion: laufende ausblenden -> Grundhaltung
      this.current?.fadeOut(MODEL_SETTINGS.fadeTime);
      this.current = null;
      return;
    }
    const action = this.mixer.clipAction(clip);
    if (this.current?.getClip() === clip) return;
    action.enabled = true; action.setEffectiveWeight(1);
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.play();
    if (this.current) action.crossFadeFrom(this.current, MODEL_SETTINGS.fadeTime, false);
    else action.fadeIn(MODEL_SETTINGS.fadeTime);
    this.current = action;
  }

  update(dt) { this.mixer.update(dt); }
}

export const Models = {
  /** Alle vorhandenen Dateien laden. Gibt die Anzahl geladener Modelle zurück. */
  async loadAll(onProgress) {
    const jobs = Object.entries(MODELS).filter(([, cfg]) => urlFor(cfg.file) && !cfg.lazy);
    let done = 0;
    await Promise.all(jobs.map(async ([key, cfg]) => {
      await this._loadOne(key, cfg);
      onProgress?.(++done, jobs.length);
    }));
    return Object.keys(loaded).length;
  },

  /** Ein Modell bei Bedarf nachladen (z. B. Innenräume). true = vorhanden */
  async load(key) {
    if (loaded[key]) return true;
    const cfg = MODELS[key];
    if (!cfg || !urlFor(cfg.file)) return false;
    pending[key] ||= this._loadOne(key, cfg);
    await pending[key];
    return !!loaded[key];
  },

  async _loadOne(key, cfg) {
    try {
      const gltf = await (this._loader ||= new GLTFLoader()).loadAsync(urlFor(cfg.file));
      const scene = gltf.scene;
      // Materialien einmal umwandeln, Schatten setzen
      scene.traverse((o) => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map(toMatte) : toMatte(o.material);
        o.castShadow = MODEL_SETTINGS.castShadow;
        o.frustumCulled = !o.isSkinnedMesh; // Skelett-Modelle nicht fälschlich ausblenden
      });
      // Größe messen -> automatisch auf Zielhöhe skalieren, Füße auf den Boden
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene);
      const h = Math.max(0.001, box.max.y - box.min.y);
      const fit = cfg.scale ?? (cfg.height ? cfg.height / h : 1);
      const y = cfg.scale ? (cfg.y || 0) : -box.min.y * fit + (cfg.y || 0);
      loaded[key] = { scene, clips: gltf.animations || [], cfg, fit, height: h * fit, y };
    } catch (err) {
      console.warn(`Modell ${cfg.file} konnte nicht geladen werden – Platzhalter bleibt.`, err);
    }
  },

  has(key) { return !!loaded[key]; },

  /**
   * Ein einzelnes Teil (Objekt mit Namen) aus einer Sammeldatei kopieren, z. B. Models.part('props', 'bench').
   * Geometrie und Materialien werden geteilt (spart Speicher) – nur für unbewegte Deko.
   */
  part(key, name) {
    const L = loaded[key];
    if (!L) return null;
    let src = null;
    L.scene.traverse((o) => { if (!src && o.name === name) src = o; });
    if (!src) return null;
    const copy = src.clone(true);
    copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0); copy.scale.set(1, 1, 1);
    copy.traverse((o) => { if (o.isMesh) o.userData.sharedGeometry = true; });
    return copy;
  },

  /** Geometrien eines Teils, nach Material zusammengefasst (für InstancedMesh): [{ geometry, material }] */
  partGeometries(key, name) {
    const obj = this.part(key, name);
    if (!obj) return null;
    obj.updateMatrixWorld(true);
    const byMat = new Map();
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const m = o.material;
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m).push(g);
    });
    return [...byMat].map(([material, geos]) => ({ material, geos }));
  },
  list() { return Object.keys(loaded); },

  /**
   * Eine Kopie eines Modells bauen.
   * @param {string|string[]} keys  Schlüssel aus models.js (der erste vorhandene wird genommen)
   * @param {object} [opts]  colors: {skin,hair,cloth}, equip: Ausrüstung, glow(item): Leuchtwerte
   * @returns {null | {object, anim, mats, fit, height, find(name), outline(color, width)}}
   */
  create(keys, opts = {}) {
    const key = [].concat(keys).find((k) => loaded[k]);
    if (!key) return null;
    const L = loaded[key];
    const inner = cloneSkinned(L.scene);
    const object = new THREE.Group();
    object.name = `model_${key}`;
    object.add(inner);
    object.scale.setScalar(L.fit);
    object.position.y = L.y;
    object.rotation.y = THREE.MathUtils.degToRad(L.cfg.rotY || 0);

    // Eigene Materialien pro Kopie (für Färben und Treffer-Aufleuchten)
    const mats = [];
    inner.traverse((o) => {
      if (!o.isMesh) return;
      o.userData.sharedGeometry = true; // Geometrie gehört dem Original – nicht freigeben
      const own = (m) => { const c = m.clone(); mats.push(c); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
    });

    // Farben aus der Charaktererstellung
    const { colors, equip, glow } = opts;
    if (colors) {
      for (const m of mats) {
        const n = (m.name || '').toLowerCase();
        for (const part of ['skin', 'hair', 'cloth']) if (n.startsWith(part) && colors[part] !== undefined) m.color.setHex(colors[part]);
      }
    }
    // Ausrüstungsteile: nur sichtbar, wenn ausgerüstet; in Gegenstandsfarbe
    if (equip) {
      inner.traverse((o) => {
        const n = (o.name || '').toLowerCase();
        if (!n.startsWith('gear_')) return;
        const slot = GEAR_SLOTS.find((s) => n.slice(5).startsWith(s));
        if (!slot) return;
        const item = equip[slot];
        o.visible = !!item;
        if (!item) return;
        const g = glow?.(item) || {};
        o.traverse((c) => {
          if (!c.isMesh) return;
          for (const m of [].concat(c.material)) {
            m.color.setHex(item.tint);
            if (g.emissive !== undefined && m.emissive) { m.emissive.setHex(g.emissive); m.emissiveIntensity = g.emissiveIntensity; }
          }
        });
      });
    }

    const anim = L.clips.length ? new Animator(inner, L.clips, L.cfg.anims) : null;
    if (anim) anim.play('idle');
    const find = (name) => {
      const want = name.toLowerCase();
      let hit = null;
      inner.traverse((o) => { if (!hit && (o.name || '').toLowerCase().startsWith(want)) hit = o; });
      return hit;
    };
    /** Kontur in Weltgröße `width` um alle sichtbaren Teile legen */
    const outline = (color, width = 0.05) => addOutline(object, { color, width });
    return { key, object, anim, mats, fit: L.fit, height: L.height, find, outline };
  },
};
