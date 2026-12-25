import * as THREE from 'three';
import { Quality } from './Quality.js';
import { FACE_PARTS } from './Materials.js';

/**
 * Spart Zeichenaufrufe nach Grafikstufe (Werte in src/data/graphics.js):
 *  - shadowMinSize: nur Teile ab diesem Radius werfen echte Schatten. Augen, Brauen, Wimpern nie.
 *    (Im Dorf warfen vorher ~660 Teile Schatten – Hühner-Augen, Tassen, Laternenbügel … – das war
 *    auf „Niedrig“ fast die Hälfte aller Zeichenaufrufe.)
 *  - outlineMinSize: Konturhüllen nur um Teile ab diesem Radius (Kontur kostet je Teil einen Aufruf mehr).
 *  - eyeGlints: die kleinen Lichtpunkte in den Augen auf schwachen Stufen weglassen.
 * Läuft alle paar Zehntelsekunden über die Szene (neue Figuren, Tiere, Beute werden so mit erfasst).
 * Der ursprüngliche Schatten-Wunsch jedes Teils bleibt gemerkt, beim Hochschalten kommt alles zurück.
 */
const EVERY = 0.4;          // Sekunden zwischen zwei Durchläufen
const _s = new THREE.Sphere();

/** Weltradius eines Teils (einmal gemessen und gemerkt) */
function radius(o) {
  const u = o.userData;
  if (u.rad === undefined) {
    if (!o.geometry?.boundingSphere) o.geometry?.computeBoundingSphere();
    if (!o.geometry || o.isInstancedMesh) return (u.rad = Infinity);
    _s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    u.rad = _s.radius;
  }
  return u.rad;
}

/** Dorf-Tiere/Bewohner: so weit weg (m), dass sie nicht gezeichnet und nicht animiert werden (graphics.js → detailDistance) */
export function tooFar(dist) { return dist > (Quality.g.detailDistance ?? Infinity); }

export class DetailBudget {
  constructor(scene) {
    this.scene = scene;
    this.t = 0;
  }

  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = EVERY;
    const g = Quality.g, min = g.shadowMinSize ?? 0, omin = g.outlineMinSize ?? 0, glints = g.eyeGlints !== false;
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      const u = o.userData;
      if (u.noOutline && o.material?.userData?.isOutline) {   // Konturhülle: wirft nie Schatten
        const r = radius(o.parent);
        const off = r < omin;
        if (off !== !!u.olOff) { u.olOff = off; o.visible = !off; }
        return;
      }
      if (u.cs0 === undefined) {
        u.cs0 = o.castShadow;
        const name = o.material?.name || '';
        u.face = FACE_PARTS.test(name);
        u.glint = /^eye_glint/.test(name);
      }
      if (u.glint && u.glintOff !== !glints) {
        // nur zurück einblenden, was hier ausgeblendet wurde
        if (!glints && o.visible) { o.visible = false; u.glintOff = true; }
        else if (glints && u.glintOff) { o.visible = true; u.glintOff = false; }
      }
      if (!u.cs0) return;
      if (u.face) { o.castShadow = false; return; }
      o.castShadow = radius(o) >= min;
    });
  }
}
