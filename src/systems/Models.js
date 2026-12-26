import * as THREE from 'three';
import { ToonMaterial, addOutline, FACE_PARTS } from './Materials.js';
import { PALETTE, ITEM_PALETTE } from '../data/palette.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** GLTF-Lader, der auch komprimierte Modelle (Meshopt, siehe vite.config.js) lesen kann */
export function makeGltfLoader() {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}

/**
 * Komprimierte Modelle speichern Normalen als kleine Ganzzahlen. Das Spiel fügt Geometrien zusammen
 * und rechnet mit ihnen → beim Laden wieder in normale Kommazahlen umwandeln (wie unkomprimiert).
 */
export function floatAttributes(root) {
  root.traverse((o) => {
    const g = o.geometry;
    if (!g) return;
    for (const name of ['position', 'normal', 'tangent', 'uv', 'uv1']) {
      const a = g.attributes[name];
      if (!a || a.array instanceof Float32Array || a.isInterleavedBufferAttribute && a.data.array instanceof Float32Array) continue;
      const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
    }
  });
}
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS, MODEL_SETTINGS } from '../data/models.js';
import { applyHeroDetail, FaceRig, matType } from './HeroDetail.js';
import { applyAnimalDetail, furType } from './AnimalDetail.js';
import { HERO_LOD_LEVELS, IDLE_VARIANTS, HEAD_LOOK, CLOTH_SWAY } from '../data/heroDetail.js';
import { Quality } from './Quality.js';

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
/** Teile der Spielfiguren-Dateien, die `opts.parts` ein-/ausblenden kann */
const PART_RE = /^(body_|hair_|beard_|base_|outfit_|armor_|weapon_|quiver_|scabbard_|tool_)/;
/** Färbbare Materialien: genau „skin“, „hair“, „cloth“, „cloth2“, „pants“ (evtl. mit Nummer „.001“/„_1“) */
const COLOR_RE = /^(skin|hair|cloth2|cloth|pants)(?:[._]\d+)*$/;

const FACE_TMP = new THREE.Color();
/**
 * Gesicht passend zu Haar und Haut (FEHLERBERICHT.md, Punkt 4): Brauen sind eine dunklere,
 * bräunliche Haarfarbe (nie reines Schwarz), Lippen und Wangen ein wärmerer Hautton.
 */
function faceTint(m, n, colors) {
  if (n === 'brow' && colors.hair !== undefined) {
    m.color.setHex(colors.hair).lerp(FACE_TMP.setHex(0x4a3222), 0.55);
  } else if (n === 'lips' && colors.skin !== undefined) {
    m.color.setHex(colors.skin).lerp(FACE_TMP.setHex(0xb8645a), 0.42);
  } else if (n === 'iris' && colors.iris !== undefined) {
    m.color.setHex(colors.iris);
  } else if (n === 'blush' && colors.skin !== undefined) {
    m.color.setHex(colors.skin).lerp(FACE_TMP.setHex(0xe07a70), 0.22);
  }
}

/**
 * Blender-Material in das Spiel-Material (Toon) umwandeln: gleiche Farbe/Textur.
 * Heißt das Material wie eine Palettenfarbe (z. B. „roofRed“), kommt die Farbe aus palette.js.
 * Materialien „glow…“ leuchten (Fenster, Laternen) und bekommen dadurch Bloom.
 */
function toMatte(m) {
  if (!MODEL_SETTINGS.matte || !m || m.isMeshToonMaterial || m.isMeshBasicMaterial) return m;
  const base = (m.name || '').replace(/[._]\d+$/, '');
  const pal = ITEM_PALETTE[base] ?? PALETTE[base] ?? PALETTE[base.replace(/^glow/, '').replace(/^./, (c) => c.toLowerCase())];
  if (/^glowrune/i.test(base)) {   // Runen auf legendären Klingen
    return new ToonMaterial({ name: m.name, color: 0x8fe8ff, emissive: 0x6fd8ff, emissiveIntensity: 1.8 });
  }
  if (/^glowtrim/i.test(base)) {   // leuchtende Goldborte legendärer Rüstungen
    return new ToonMaterial({ name: m.name, color: 0xc9a24e, emissive: 0x9a6a1e, emissiveIntensity: 0.6 });
  }
  if (base === 'eye_glint') {       // Glanzpunkt im Auge: immer hell, auch im Schatten
    return new ToonMaterial({ name: m.name, color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 0.9 });
  }
  if (/^glow/i.test(base)) {
    // ohne Palettenfarbe: die in Blender gewählte Leuchtfarbe (z. B. eisblaues Herz, grünes Gift), sonst warmes Laternenlicht
    const col = pal ?? (m.color ? m.color.getHex() : PALETTE.glow);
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
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = new Map(clips.map((c) => [c.name, c]));
    this.map = map;
    this.current = null; this.state = null;
    this.blinkMeshes = [];  // Meshes mit Formziel „blink“
    this.blinkT = 1 + Math.random() * 3;
  }

  _clip(state) {
    const h = state.indexOf('#');
    if (h > 0) return this._part(state.slice(0, h), state.slice(h + 1));
    for (const n of this.map[state] || [state]) if (this.clips.has(n)) return this.clips.get(n);
    return null;
  }

  has(state) { return !!this._clip(state); }

  /**
   * Teil-Animation: 'Name#upper' = alles außer Beinen und Hüfte, 'Name#legs' = nur Beine und Hüfte.
   * Damit kann der Oberkörper angreifen, während die Beine weiterlaufen (Angriff im Laufen).
   */
  _part(name, part) {
    const key = `${name}#${part}`;
    if (this.clips.has(key)) return this.clips.get(key);
    const base = this._clip(name);
    if (!base) return null;
    const LEGS = /(UpLeg|Leg|Foot|Toe\w*|Hips)\.(quaternion|position|scale)$/;
    const tracks = base.tracks.filter((t) => LEGS.test(t.name) === (part === 'legs'));
    const clip = new THREE.AnimationClip(key, base.duration, tracks);
    this.clips.set(key, clip);
    return clip;
  }

  /** Beine getrennt laufen lassen (state = Laufen-Animation) oder die Beinschicht ausblenden (null) */
  setLegs(state, speed = 1) {
    if (!state) {
      if (this.legs) { this.legs.fadeOut(0.15); this.legs = null; this.legsState = null; }
      return;
    }
    const clip = this._part(state, 'legs');
    if (!clip) return;
    if (this.legsState !== state) {
      const a = this.mixer.clipAction(clip);
      a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.enabled = true; a.setEffectiveWeight(1); a.play();
      if (this.legs) a.crossFadeFrom(this.legs, 0.12, false); else a.fadeIn(0.12);
      this.legs = a; this.legsState = state;
    }
    this.legs.timeScale = speed;
  }

  /** Zustand wechseln (weiche Überblendung). `once`: nicht wiederholen, am Ende stehen bleiben. */
  play(state, once = false, restart = false, fade = MODEL_SETTINGS.fadeTime) {
    if (state === this.state && !restart) return;
    this.state = state;
    this._idleVar = null; this._idleT = null;
    const clip = this._clip(state);
    if (!clip) { // keine passende Aktion: laufende ausblenden -> Grundhaltung
      this.current?.fadeOut(MODEL_SETTINGS.fadeTime);
      this.current = null;
      return;
    }
    const action = this.mixer.clipAction(clip);
    if (this.current?.getClip() === clip) { if (restart) action.reset().play(); return; }
    action.timeScale = 1;
    action.enabled = true; action.setEffectiveWeight(1);
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.play();
    if (this.current) action.crossFadeFrom(this.current, fade, false);
    else action.fadeIn(fade);
    this.current = action;
  }

  /** Laufende Animation an eine feste Stelle setzen (Sekunden); sie steht dann, bis das Spiel sie weiterstellt */
  setTime(t) { if (this.current) { this.current.timeScale = 0; this.current.time = Math.max(0, t); } }

  /** Abspieltempo der laufenden Animation (1 = normal) */
  setSpeed(k) { if (this.current) this.current.timeScale = k; }

  /** Länge (Sekunden) der Animation zu einem Zustand */
  duration(state) { return this._clip(state)?.duration || 0; }

  /**
   * Idle-Varianten (Spielfiguren: IdleLook, IdleStretch, IdleShift – je Haltung „…_Sword“ usw.):
   * nach einigen Sekunden Stillstehen einmal abspielen, dann weich zurück. Der Zustand bleibt 'idle'.
   */
  _idleVariants(dt) {
    if (this.state !== 'idle' || !this.current) { this._idleT = null; return; }
    const v = this._idleVar;
    if (v) {
      if (v.act.time < v.act.getClip().duration - IDLE_VARIANTS.fade) return;
      const base = v.base;
      base.enabled = true; base.setEffectiveWeight(1); base.reset(); base.play();
      base.crossFadeFrom(v.act, IDLE_VARIANTS.fade, false);
      this.current = base; this._idleVar = null; this._idleT = null;
      return;
    }
    this._idleT ??= IDLE_VARIANTS.wait[0] + Math.random() * (IDLE_VARIANTS.wait[1] - IDLE_VARIANTS.wait[0]);
    this._idleT -= dt;
    if (this._idleT > 0) return;
    this._idleT = null;
    const baseName = this.current.getClip().name;
    const opts = IDLE_VARIANTS.names.map((n) => this.clips.get(baseName.replace(/^Idle/, n))).filter(Boolean);
    if (!opts.length || !/^Idle/.test(baseName)) { this._idleT = 999; return; }
    const act = this.mixer.clipAction(opts[Math.floor(Math.random() * opts.length)]);
    act.enabled = true; act.setEffectiveWeight(1); act.reset();
    act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play();
    act.crossFadeFrom(this.current, IDLE_VARIANTS.fade, false);
    this._idleVar = { act, base: this.current };
    this.current = act;
  }

  /** Kopf zu einem Ziel drehen: Winkel (Bogenmaß) im Modellraum, + = nach links (Modell +x) bzw. oben; null = geradeaus */
  setLook(yaw, pitch = 0) { this.lookWant = yaw === null ? null : { yaw, pitch }; }

  /** Kopfdrehung nach der Animation aufsetzen (vor dem nächsten Mixer-Schritt wieder abziehen) */
  _applyLook(dt) {
    if (this._head === undefined) {
      this._head = null;
      this.root.traverse((o) => { if (o.isBone && /Head$/.test(o.name)) this._head = o; if (o.isBone && /Neck$/.test(o.name)) this._neck = o; });
      this.look = { yaw: 0, pitch: 0 };
    }
    if (!this._head) return;
    const w = this.lookWant || { yaw: 0, pitch: 0 }, k = 1 - Math.exp(-dt * HEAD_LOOK.speed);
    this.look.yaw += (w.yaw - this.look.yaw) * k; this.look.pitch += (w.pitch - this.look.pitch) * k;
    this._lookSaved = null;
    if (Math.abs(this.look.yaw) + Math.abs(this.look.pitch) < 0.01) return;
    this.root.getWorldQuaternion(_lq);
    this._lookSaved = [];
    const share = HEAD_LOOK.neck;
    for (const [b, f] of [[this._neck, share], [this._head, 1 - share]]) {
      if (!b?.parent) continue;
      this._lookSaved.push([b, b.quaternion.clone()]);
      b.parent.getWorldQuaternion(_pq).invert().multiply(_lq);   // Modellraum → Raum des Elternknochens
      _ax.set(0, 1, 0).applyQuaternion(_pq); _q1.setFromAxisAngle(_ax, this.look.yaw * f);
      _ax.set(1, 0, 0).applyQuaternion(_pq); _q2.setFromAxisAngle(_ax, -this.look.pitch * f);
      b.quaternion.premultiply(_q2).premultiply(_q1);
    }
  }

  update(dt) {
    if (this._lookSaved) for (const [b, q] of this._lookSaved) b.quaternion.copy(q);
    this.mixer.update(dt);
    this._idleVariants(dt);
    this._applyLook(dt);
    this.face?.update(dt);
    this.detail?.update(dt, this.root);
    if (!this.blinkMeshes.length) return;
    // Blinzeln: alle 2–5 s kurz die Lider schließen (0,15 s)
    this.blinkT -= dt;
    const k = this.blinkT < 0.15 && this.blinkT > 0 ? Math.sin((this.blinkT / 0.15) * Math.PI) : 0;
    if (this.blinkT <= 0) this.blinkT = 2 + Math.random() * 3;
    for (const m of this.blinkMeshes) m.morphTargetInfluences[m.morphTargetDictionary.blink] = k;
  }
}

const _lq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _ax = new THREE.Vector3();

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
      const loader = (this._loader ||= makeGltfLoader());
      // Spielfiguren: auf schwachen Grafikstufen die schlanke Fassung (held_<g>_lod.glb)
      const lod = cfg.lodFile && HERO_LOD_LEVELS.includes(Quality.id) && urlFor(cfg.lodFile);
      const url = lod || urlFor(cfg.file);
      // Im Build sind die Modelle als data:-Adresse ins Skript eingebettet. Manche Seiten (z. B. der
      // geteilte Link) verbieten fetch() auf data:-Adressen → selbst dekodieren und direkt einlesen.
      const gltf = url.startsWith('data:')
        ? await loader.parseAsync(decodeDataUrl(url), '')
        : await loader.loadAsync(url);
      const scene = gltf.scene;
      floatAttributes(scene);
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
  /** Alle (geteilten) Materialien einer geladenen Datei, z. B. um Eis leuchten zu lassen */
  materials(key) {
    const set = new Set();
    loaded[key]?.scene.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => set.add(m)); });
    return [...set];
  },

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
    // Nur gewünschte Teile behalten (Spielfiguren: Kleidung, Frisur, Waffen je Klasse)
    if (opts.parts) {
      const walk = (o) => {
        for (const c of [...o.children]) {
          if (PART_RE.test(c.name || '')) { if (!opts.parts(c.name)) c.parent.remove(c); }
          else walk(c);
        }
      };
      walk(inner);
    }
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
        const slot = COLOR_RE.exec(n)?.[1];
        if (slot && colors[slot] !== undefined) m.color.setHex(colors[slot]);
        faceTint(m, n.replace(/([._]\d+)+$/, ''), colors);
        if (n.startsWith('orb') && colors.orb !== undefined) {
          m.color.setHex(colors.orb);
          if (m.emissive) { m.emissive.setHex(colors.orb); m.emissiveIntensity = 1.6; }
        }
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

    let face = null;
    if (L.cfg.merge) {
      face = mergeSkinned(inner, mats, !!L.cfg.fur);
      // Waffen und Zubehör an den Knochen: je Teil ein Mesh
      const gear = [];
      inner.traverse((o) => { if (/^(weapon_|quiver_|scabbard_)/.test(o.name || '') && !o.isMesh) gear.push(o); });
      for (const o of gear) mergeStatic(o, /(?!)/, mats);
    }
    if (L.cfg.fur) applyAnimalDetail(inner);   // Tiere: Fellstriche, Geweih-Rinde, glänzende Nase (AnimalDetail.js)
    if (!opts.detail) stripCards(inner);   // Strähnenebenen brauchen den Detail-Shader (Schnitt in Strähnen)
    const anim = L.clips.length ? new Animator(inner, L.clips, opts.anims || L.cfg.anims) : null;
    if (anim) {
      inner.traverse((o) => { if (o.morphTargetDictionary?.blink !== undefined) anim.blinkMeshes.push(o); });
      // Spielfiguren: Detail (Texturen, Abnutzung, Gesicht, Federn) und lebendes Gesicht
      if (opts.detail) {
        anim.detail = applyHeroDetail(inner, face);
        if (!anim.detail) stripCards(inner);
        anim.face = new FaceRig(anim.blinkMeshes);
        anim.root = object;
      }
      anim.play('idle');
    }
    const find = (name) => {
      const want = name.toLowerCase();
      let hit = null;
      inner.traverse((o) => { if (!hit && (o.name || '').toLowerCase() === want) hit = o; });   // genauer Name zuerst
      if (!hit) inner.traverse((o) => { if (!hit && (o.name || '').toLowerCase().startsWith(want)) hit = o; });
      return hit;
    };
    /** Kontur in Weltgröße `width` um alle sichtbaren Teile legen */
    const outline = (color, width = 0.05, push = 0) => addOutline(object, { color, width, push });
    return { key, object, anim, mats, fit: L.fit, height: L.height, find, outline };
  },
};

/**
 * Unbewegliche Teile eines Modells (Haus, Innenraum) zu EINEM Mesh zusammenfassen:
 * Materialfarbe → Vertex-Farbe. Aus ~15 Teilen (+ Kontur) werden 1–2 Draw-Calls.
 * Bleiben getrennt: leuchtende (glow…) und durchsichtige Materialien, Skelett-Meshes
 * und alles unter beweglichen Objekten (Tür, Schild …, siehe `keep`).
 * @returns das neue Mesh (oder null, wenn es nichts zu verbinden gab)
 */
export function mergeStatic(root, keep = /^(door|sign)/, mats = null) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const geos = [], victims = [];
  const M = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    const m = o.material;
    if (m.transparent || /^(glow|orb)/i.test(m.name || '') || !m.color || m.map) return;
    for (let n = o; n && n !== root; n = n.parent) if (keep.test(n.name || '')) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld));
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = m.color;
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(g);
    victims.push(o);
  });
  if (geos.length < 2) return null;
  const merged = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  if (!merged) return null;
  for (const o of victims) o.parent.remove(o);
  const mat = new ToonMaterial({ name: 'merged', vertexColors: true });
  mats?.push(mat);
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = 'merged';
  mesh.castShadow = true; mesh.receiveShadow = true;
  // Position relativ zu root: Matrix ist schon eingerechnet
  root.add(mesh);
  return mesh;
}

/**
 * Gegner-Modelle (Schritt 11, Leistung): Ein Knoten aus Blender mit mehreren Materialien kommt als
 * Gruppe aus mehreren Meshes an (eins pro Farbe). Solche reinen Material-Gruppen werden zu EINEM
 * Mesh mit Vertex-Farben – Bewegung bleibt erhalten, weil nur Geschwister im selben Knoten verbunden
 * werden (Arme, Beine, Kopf … bewegen sich weiter einzeln).
 * Ausgenommen: Leuchtteile (glow…), durchsichtige/texturierte Materialien, Skelett- und Formziel-Meshes.
 * @returns Zahl der eingesparten Meshes
 */
export function mergePrimitiveGroups(root, mats = null) {
  const groups = [];
  root.traverse((o) => {
    if (o.isMesh || o.children.length < 2) return;
    if (!o.children.every((c) => c.isMesh && !c.isSkinnedMesh && !c.morphTargetInfluences && !c.children.length)) return;
    groups.push(o);
  });
  let saved = 0;
  for (const node of groups) {
    const geos = [], victims = [];
    for (const c of node.children) {
      const m = c.material;
      if (Array.isArray(m) || m.transparent || /^(glow|orb)/i.test(m.name || '') || !m.color || m.map) continue;
      let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      c.updateMatrix();
      g.applyMatrix4(c.matrix);
      const n = g.attributes.position.count, col = new Float32Array(n * 3), cc = m.color;
      for (let i = 0; i < n; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geos.push(g); victims.push(c);
    }
    if (geos.length < 2) { geos.forEach((g) => g.dispose()); continue; }
    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    for (const c of victims) node.remove(c);
    const mat = new ToonMaterial({ name: 'merged', vertexColors: true });
    mats?.push(mat);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = `${node.name || 'part'}_merged`;
    mesh.castShadow = true; mesh.receiveShadow = true;
    node.add(mesh);
    saved += victims.length - 1;
  }
  return saved;
}

/**
 * Teile einer Skelett-Figur (ein Teil pro Farbe) zu EINEM SkinnedMesh mit Vertex-Farben verbinden.
 * Teile mit Formzielen (Kopf mit „blink“) werden getrennt davon zu einem zweiten Mesh verbunden.
 */
function mergeSkinned(inner, mats, animal = false) {
  const all = [];
  inner.traverse((o) => {
    if (o.isSkinnedMesh && !Array.isArray(o.material) && !o.material.transparent && !/^(glow|orb)/i.test(o.material.name || '')) all.push(o);
  });
  // Gesicht (Augen, Brauen, Wimpern) für sich: ohne Konturhülle, sonst liegt ein dunkler Rand ums Auge.
  // Glanzpunkt (leuchtet) bleibt ein eigenes Mesh.
  const isFace = (o) => FACE_PARTS.test(o.material.name || '');
  for (const o of all) if (isFace(o)) o.userData.noOutline = true;
  // Augenmitte und -abstand (Ruhehaltung) für Gesichtsdetails merken
  const face = faceInfo(all.filter((o) => /^iris/.test(o.material.name || '')), all);
  // Nur Teile mit gleichen Formzielen (Namen und Reihenfolge) lassen sich verbinden
  const sig = (o) => Object.keys(o.morphTargetDictionary || {}).join(',');
  const groups = new Map();
  for (const o of all) {
    if (/^eye_glint/.test(o.material.name)) continue;
    const k = `${isFace(o) ? 'face' : 'body'}|${sig(o)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  }
  for (const [k, parts] of groups) {
    const mesh = mergeGroup(parts, mats, animal);
    if (mesh && k.startsWith('face')) { mesh.userData.noOutline = true; mesh.castShadow = false; }
  }
  return face;
}

/** Augenmitte (Modellraum, Ruhehaltung) und Augenabstand aus den Iris-Teilen */
function faceInfo(irises, all = []) {
  if (!irises.length) return null;
  const box = new THREE.Box3(), b = new THREE.Box3();
  for (const o of irises) { o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); box.union(b); }
  const center = box.getCenter(new THREE.Vector3());
  const sep = Math.max(0.01, (box.max.x - box.min.x) * 0.5);
  // Je Auge: Iris-Mitte und -Radius (für Irisring und Lidschatten, HeroDetail.js refineEyes)
  const eyes = [1, -1].map((side) => {
    const c = new THREE.Vector3(); let n = 0, r = 0;
    for (const o of irises) {
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) if ((P.getX(i) - center.x) * side > 0) { c.x += P.getX(i); c.y += P.getY(i); c.z += P.getZ(i); n++; }
    }
    if (!n) return null;
    c.divideScalar(n);
    for (const o of irises) {
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) if ((P.getX(i) - center.x) * side > 0) r = Math.max(r, Math.hypot(P.getX(i) - c.x, P.getY(i) - c.y));
    }
    return { c, r };
  });
  // Mund (Lippen, Ruhehaltung): Mitte und halbe Breite/Höhe – für weiche Lippenränder und die Lippenlinie
  let mouth = null;
  const lips = all.filter((o) => /^lips/.test(o.material.name || ''));
  if (lips.length) {
    const mb = new THREE.Box3();
    for (const o of lips) { o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); mb.union(b); }
    const mc = mb.getCenter(new THREE.Vector3());
    mouth = { x: mc.x, y: mc.y, w: Math.max(0.005, (mb.max.x - mb.min.x) / 2), h: Math.max(0.003, (mb.max.y - mb.min.y) / 2) };
  }
  return { center, sep, eyes: eyes[0] && eyes[1] ? eyes : null, mouth };
}

/** Strähnenebenen entfernen (ohne Detail-Shader wären es flache, volle Bänder): Dreiecke mit card.x > 0.5 weg */
function stripCards(root) {
  root.traverse((o) => {
    const g = o.isMesh && o.geometry, c = g && g.attributes.card;
    if (!c || g.index) return;
    const keep = [];
    for (let i = 0; i < c.count; i += 3) if (c.getX(i) < 0.5) keep.push(i);
    if (keep.length * 3 === c.count) return;
    const ng = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) {
      if (k === 'card') continue;
      const s = a.itemSize, out = new a.array.constructor(keep.length * 3 * s);
      keep.forEach((i, j) => out.set(a.array.subarray(i * s, (i + 3) * s), j * 3 * s));
      ng.setAttribute(k, new THREE.BufferAttribute(out, s, a.normalized));
    }
    for (const [k, list] of Object.entries(g.morphAttributes)) {
      ng.morphAttributes[k] = list.map((a) => {
        const s = a.itemSize, out = new Float32Array(keep.length * 3 * s);
        keep.forEach((i, j) => out.set(a.array.subarray(i * s, (i + 3) * s), j * 3 * s));
        return new THREE.BufferAttribute(out, s);
      });
    }
    ng.morphTargetsRelative = g.morphTargetsRelative;
    ng.boundingSphere = g.boundingSphere;
    o.geometry = ng;
  });
}

function mergeGroup(parts, mats, animal = false) {
  const first = parts[0];
  if (parts.length < 2) return;
  if (parts.some((p) => p.skeleton.bones[0] !== first.skeleton.bones[0] || !p.bindMatrix.equals(first.bindMatrix))) return;
  const keepAttr = ['position', 'normal', 'skinIndex', 'skinWeight'];
  const sway = parts.some((p) => matType(p.material.name) === 4 || p.geometry.attributes._sway);
  const morph = !!first.geometry.morphAttributes.position;
  const cards = parts.some((p) => p.geometry.attributes._card);
  const trims = parts.some((p) => p.geometry.attributes._trim);
  const geos = parts.map((o) => {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const clothSway = g.attributes._sway;
    const cardU = g.attributes._card, cardT = g.attributes._cardt;   // Strähnenebenen (build_heroes.py hair_cards)
    const trimV = g.attributes._trim, trimU = g.attributes._trimu;   // Saumbänder (build_villagers.py trim)
    const vcol = g.attributes.color;   // eigene Vertex-Farben (Tierfell mit weichen Zonen): × Materialfarbe
    for (const k of Object.keys(g.attributes)) if (!keepAttr.includes(k)) g.deleteAttribute(k);
    for (const k of Object.keys(g.morphAttributes)) if (!morph || k !== 'position') delete g.morphAttributes[k];
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = o.material.color;
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    if (vcol) for (let i = 0; i < n; i++) { col[i * 3] *= vcol.getX(i); col[i * 3 + 1] *= vcol.getY(i); col[i * 3 + 2] *= vcol.getZ(i); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Materialart (Haut, Stoff, Leder, Metall, Haar, Lippen) für das Figuren-Detail (HeroDetail.js)
    g.setAttribute('mtype', new THREE.BufferAttribute(new Float32Array(n).fill(matType(o.material.name)), 1));
    // Tiere: Materialart für das Fell-Detail (AnimalDetail.js): Fell, Geweih, Nase, Huf, sonst
    if (animal) g.setAttribute('atype', new THREE.BufferAttribute(new Float32Array(n).fill(furType(o.material.name)), 1));
    if (cards) {   // (quer 1..2 auf Strähnenebenen, sonst 0; längs 0..1)
      const cd = new Float32Array(n * 2);
      if (cardU) for (let i = 0; i < n; i++) { cd[i * 2] = cardU.getX(i); cd[i * 2 + 1] = cardT ? cardT.getX(i) : 0; }
      g.setAttribute('card', new THREE.BufferAttribute(cd, 2));
    }
    if (trims) {   // (quer 1..2 auf Saumbändern, sonst 0; längs in Metern)
      const td = new Float32Array(n * 2);
      if (trimV) for (let i = 0; i < n; i++) { td[i * 2] = trimV.getX(i); td[i * 2 + 1] = trimU ? trimU.getX(i) : 0; }
      g.setAttribute('trim', new THREE.BufferAttribute(td, 2));
    }
    // Federn: Haar und Bart schwingen nach – oben fest, nach unten zunehmend
    if (sway) {
      const sw = new Float32Array(n);
      const cloth = clothSway;   // Umhang/Robe: in Blender je Punkt festgelegt (0 fest … 1 frei)
      if (cloth) for (let i = 0; i < n; i++) sw[i] = cloth.getX(i) * CLOTH_SWAY;
      else if (matType(o.material.name) === 4) {
        const P = g.attributes.position;
        let top = -Infinity;
        for (let i = 0; i < n; i++) top = Math.max(top, P.getY(i));
        for (let i = 0; i < n; i++) sw[i] = Math.min(1, Math.max(0, (top - P.getY(i) - 0.06) / 0.35));
      }
      g.setAttribute('sway', new THREE.BufferAttribute(sw, 1));
    }
    return g;
  });
  const merged = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  if (!merged) return;
  // mergeGeometries übernimmt das nicht: glTF-Formziele sind Verschiebungen (relativ). Ohne diese Zeile
  // wurden sie als absolute Lagen gelesen – beim Blinzeln fiel der ganze Kopf in sich zusammen
  // (kurz ein Loch statt Gesicht, FEHLERBERICHT.md Punkt 4)
  merged.morphTargetsRelative = first.geometry.morphTargetsRelative;
  // Beidseitig: offene Stoffteile (Umhang, Kapuze, Rocksaum) sind auch von innen richtig beleuchtet
  const mat = new ToonMaterial({ name: 'merged', vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(merged, mat);
  mesh.name = first.name;
  first.parent.add(mesh);
  mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
  mesh.bind(first.skeleton, first.bindMatrix);
  if (morph) {
    mesh.morphTargetDictionary = { ...first.morphTargetDictionary };
    mesh.morphTargetInfluences = [...first.morphTargetInfluences].fill(0);
  }
  // Außerhalb von Bild und Schattenbereich weglassen: Hülle aus der Ruhehaltung, großzügig für
  // ausgestreckte Arme und Waffen
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius *= 1.5;
  for (const p of parts) p.parent.remove(p);
  mats.push(mat);
  return mesh;
}

/** data:…;base64,… → ArrayBuffer (ohne fetch) */
function decodeDataUrl(url) {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
