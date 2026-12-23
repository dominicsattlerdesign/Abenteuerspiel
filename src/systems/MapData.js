import * as THREE from 'three';
import { STORAGE_KEYS } from './Storage.js';

/**
 * Karten-Daten je Gebiet:
 *  - ein Bild von oben (beim Betreten einmal aus der echten 3D-Welt gerendert und wie
 *    auf Pergament getönt)
 *  - der Nebel des Unbekannten: ein grobes Raster (2 m), das beim Laufen aufgedeckt wird
 *    und im Spielstand landet
 */
export const MAP_CELL = 2;          // Rastergröße des Nebels (Meter)
export const REVEAL_RADIUS = 13;    // so weit sieht man um sich herum (Meter)

const PARCH = [0xe8, 0xd6, 0xb0];   // helles Pergament
const INK = [0x5a, 0x40, 0x2a];     // Tinte (dunkle Stellen)
const IMG_KEY = STORAGE_KEYS.mapImage;

export class MapData {
  constructor() {
    this.areas = {};   // areaId -> { bounds, canvas, ppm, cols, rows, fog: Uint8Array }
    this.saved = {};   // areaId -> base64 (Aufgedecktes aus dem Spielstand)
  }

  /** Spielstand: Aufgedecktes je Gebiet */
  serialize() {
    const out = { ...this.saved };
    for (const [id, a] of Object.entries(this.areas)) out[id] = toB64(a.fog);
    return out;
  }

  restore(data) {
    this.saved = { ...(data || {}) };
    for (const [id, a] of Object.entries(this.areas)) if (this.saved[id]) fromB64(this.saved[id], a.fog);
  }

  reset() { this.saved = {}; for (const a of Object.values(this.areas)) a.fog.fill(0); }

  /** Gebiet von oben abfotografieren (beim Aufbau, während der Überblendung) */
  capture(areaId, world, renderer, scene, hide = []) {
    const b = world.bounds;
    const w = b.maxX - b.minX, l = b.maxZ - b.minZ;
    const ppm = Math.min(12, 1800 / Math.max(w, l));
    const W = Math.round(w * ppm), H = Math.round(l * ppm);
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, l / 2, -l / 2, 1, 300);
    cam.position.set((b.minX + b.maxX) / 2, 150, (b.minZ + b.maxZ) / 2);
    cam.up.set(0, 0, -1);  // Norden (−z) oben
    cam.lookAt(cam.position.x, 0, cam.position.z);
    // Für die Aufnahme: kein Nebel, keine Wolken, Schatten über das ganze Gebiet
    const fog = scene.fog, bg = scene.background;
    scene.fog = null; scene.background = new THREE.Color(0x6f8a5a);
    const others = scene.children.filter((o) => o !== world.root && !o.isLight);
    const hidden = [...hide, ...others, world.sky?.group, world.sky?.dome].filter((o) => o && o.visible);
    hidden.forEach((o) => { o.visible = false; });
    const sc = world.sun.shadow.camera, old = [sc.left, sc.right, sc.top, sc.bottom, sc.far];
    const span = Math.max(w, l) / 2 + 4;
    Object.assign(sc, { left: -span, right: span, top: span, bottom: -span, far: 400 });
    sc.updateProjectionMatrix();
    const sunPos = world.sun.position.clone(), tgt = world.sun.target.position.clone();
    world.sun.target.position.set(cam.position.x, 0, cam.position.z);
    world.sun.position.copy(world.sun.target.position).add(sunPos.clone().sub(tgt).setLength(150));
    world.sun.target.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    const px = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
    renderer.setRenderTarget(prevRT);
    rt.dispose();
    // zurück
    [sc.left, sc.right, sc.top, sc.bottom, sc.far] = old;
    sc.updateProjectionMatrix();
    world.sun.position.copy(sunPos); world.sun.target.position.copy(tgt);
    scene.fog = fog; scene.background = bg;
    hidden.forEach((o) => { o.visible = true; });

    // Auf Pergament tönen (Zeilen umdrehen: WebGL liest von unten)
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4;
        const r = px[s], g = px[s + 1], bl = px[s + 2];
        const lum = Math.min(1, (0.3 * r + 0.55 * g + 0.15 * bl) / 190);
        for (let c = 0; c < 3; c++) {
          const tone = INK[c] + (PARCH[c] - INK[c]) * lum;     // Sepia-Ton nach Helligkeit
          const orig = [r, g, bl][c];
          img.data[d + c] = tone * 0.62 + orig * 0.38;          // etwas Farbe bleibt (Wasser, Wiese)
        }
        img.data[d + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Bild merken: so kennt die Karte das Gebiet auch nach dem Neuladen, bevor man es betritt
    try { localStorage.setItem(IMG_KEY + areaId, canvas.toDataURL('image/jpeg', 0.8)); } catch { /* voll: egal */ }
    return this._setArea(areaId, b, canvas, ppm);
  }

  _setArea(areaId, b, canvas, ppm) {
    const w = b.maxX - b.minX, l = b.maxZ - b.minZ;
    const cols = Math.ceil(w / MAP_CELL), rows = Math.ceil(l / MAP_CELL);
    const prev = this.areas[areaId];
    const grid = prev && prev.cols === cols && prev.rows === rows ? prev.fog : new Uint8Array(cols * rows);
    if (!prev && this.saved[areaId]) fromB64(this.saved[areaId], grid);
    this.areas[areaId] = { bounds: { ...b }, w, l, canvas, ppm, cols, rows, fog: grid };
    return this.areas[areaId];
  }

  /** Gemerktes Kartenbild eines Gebiets laden (falls es noch nicht abfotografiert wurde) */
  preload(areaId, bounds) {
    if (this.areas[areaId]) return;
    let url = null;
    try { url = localStorage.getItem(IMG_KEY + areaId); } catch { /* egal */ }
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      if (this.areas[areaId]) return;
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      this._setArea(areaId, bounds, c, img.width / (bounds.maxX - bounds.minX));
    };
    img.src = url;
  }

  /** Um die Figur herum aufdecken. true, wenn sich etwas geändert hat */
  reveal(areaId, x, z, r = REVEAL_RADIUS) {
    const a = this.areas[areaId];
    if (!a) return false;
    const b = a.bounds;
    const cx = (x - b.minX) / MAP_CELL, cz = (z - b.minZ) / MAP_CELL, cr = r / MAP_CELL;
    let changed = false;
    for (let j = Math.max(0, Math.floor(cz - cr)); j <= Math.min(a.rows - 1, Math.ceil(cz + cr)); j++) {
      for (let i = Math.max(0, Math.floor(cx - cr)); i <= Math.min(a.cols - 1, Math.ceil(cx + cr)); i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz);
        if (d > cr) continue;
        const v = d < cr - 1.5 ? 255 : 160;
        const k = j * a.cols + i;
        if (a.fog[k] < v) { a.fog[k] = v; changed = true; }
      }
    }
    return changed;
  }

  /** Alles aufdecken (z. B. Dorf: kennt man ja) */
  revealAll(areaId) { this.areas[areaId]?.fog.fill(255); }

  isRevealed(areaId, x, z) {
    const a = this.areas[areaId];
    if (!a) return false;
    const i = Math.floor((x - a.bounds.minX) / MAP_CELL), j = Math.floor((z - a.bounds.minZ) / MAP_CELL);
    return i >= 0 && j >= 0 && i < a.cols && j < a.rows && a.fog[j * a.cols + i] > 100;
  }
}

function toB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}

function fromB64(str, into) {
  try {
    const s = atob(str);
    for (let i = 0; i < Math.min(s.length, into.length); i++) into[i] = s.charCodeAt(i);
  } catch { /* alter/kaputter Stand: egal */ }
}
