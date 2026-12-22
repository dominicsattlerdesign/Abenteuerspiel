import { GRAPHICS, GRAPHICS_ORDER, GFX_MOBILE } from '../data/graphics.js';
import { Settings } from './Settings.js';

/**
 * Aktuelle Grafikstufe für alle Systeme (Werte aus src/data/graphics.js).
 * Solange beim ersten Start noch nichts gewählt ist, gilt die Geräte-Schätzung (Quality.guess).
 */
export const Quality = {
  /** 'phone' | 'tablet' | 'desktop' */
  get device() {
    const touch = matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
    if (!touch) return 'desktop';
    return Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'phone';
  },
  get id() {
    const g = Settings.get('graphics');
    return GRAPHICS[g] ? g : (this._guess ||= this.guess());
  },
  /** Werte der aktuellen Stufe */
  get g() { return GRAPHICS[this.id]; },
  /** Erste Schätzung nach Gerät (vor dem Leistungstest) */
  guess() {
    const order = { phone: 'low', tablet: 'medium', desktop: 'high' };
    let id = order[this.device];
    // schwache Rechner (wenige Kerne) eine Stufe tiefer
    if ((navigator.hardwareConcurrency || 8) <= 2) id = GRAPHICS_ORDER[Math.max(0, GRAPHICS_ORDER.indexOf(id) - 1)];
    return id;
  },
  /** Höchstes Pixelverhältnis: Stufe, Bildschirm und (Handy/Tablet) Obergrenze */
  maxPixelRatio(level = this.id) {
    const d = this.device;
    const cap = d === 'phone' ? GFX_MOBILE.maxPixelRatio : d === 'tablet' ? GFX_MOBILE.tabletMaxPixelRatio : Infinity;
    return Math.min(devicePixelRatio || 1, GRAPHICS[level].pixelRatio, cap);
  },
  /** Partikel ausdünnen: true = diesen Partikel erzeugen */
  particle(k = 1) { const p = this.g.particles * k; return p >= 1 || Math.random() < p; },
  /** Anzahl an die Stufe anpassen (Partikel) */
  count(n, key = 'particles') { return Math.max(0, Math.round(n * this.g[key])); },
};
