import * as THREE from 'three';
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
const GEAR_SLOTS = ['helm', 'body', 'gloves', 'boots'];

/** Blender-PBR-Material in ein mattes Spiel-Material umwandeln (gleiche Farbe/Textur) */
function toMatte(m) {
  if (!MODEL_SETTINGS.matte || !m || m.isMeshLambertMaterial || m.isMeshBasicMaterial) return m;
  const out = new THREE.MeshLambertMaterial({
    name: m.name, color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap,
    emissiveIntensity: m.emissiveIntensity ?? 1, transparent: m.transparent, opacity: m.opacity,
    alphaTest: m.alphaTest, side: m.side, vertexColors: m.vertexColors, flatShading: m.flatShading,
  });
  return out;
}

/** Umriss für starke/Elite-Gegner: Rückseiten etwas „aufgeblasen“ (klappt auch mit Skelett-Animation) */
const OUTLINES = {};
function outlineMaterial(color, width) {
  const key = `${color}_${width.toFixed(3)}`;
  if (OUTLINES[key]) return OUTLINES[key];
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\n transformed += normalize(normal) * ${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => key;
  return (OUTLINES[key] = m);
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
    const loader = new GLTFLoader();
    const jobs = Object.entries(MODELS).filter(([, cfg]) => urlFor(cfg.file));
    let done = 0;
    await Promise.all(jobs.map(async ([key, cfg]) => {
      try {
        const gltf = await loader.loadAsync(urlFor(cfg.file));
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
        loaded[key] = { scene, clips: gltf.animations || [], cfg, fit, height: h * fit, y: -box.min.y * fit + (cfg.y || 0) };
      } catch (err) {
        console.warn(`Modell ${cfg.file} konnte nicht geladen werden – Platzhalter bleibt.`, err);
      }
      onProgress?.(++done, jobs.length);
    }));
    return Object.keys(loaded).length;
  },

  has(key) { return !!loaded[key]; },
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
    /** Umriss in Weltgröße `width` um alle Teile legen */
    const outline = (color, width = 0.05) => {
      const om = outlineMaterial(color, width / L.fit);
      const meshes = [];
      inner.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); });
      for (const m of meshes) {
        let o;
        if (m.isSkinnedMesh) { o = new THREE.SkinnedMesh(m.geometry, om); o.bind(m.skeleton, m.bindMatrix); }
        else o = new THREE.Mesh(m.geometry, om);
        o.userData.sharedGeometry = true;
        o.castShadow = false; o.frustumCulled = m.frustumCulled;
        m.add(o);
      }
    };
    return { key, object, anim, mats, fit: L.fit, height: L.height, find, outline };
  },
};
