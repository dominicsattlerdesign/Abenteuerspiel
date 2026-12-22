import { UI_SCALE } from '../data/settings.js';
import { Settings } from './Settings.js';

/**
 * Größe von HUD und Menüs (Option „Schrift & Anzeige“, Standard abhängig von der Bildschirmgröße).
 * Das ganze #hud wird mit CSS zoom verkleinert und dafür entsprechend größer angelegt: Innen sieht das HUD
 * immer einen Bildschirm von mindestens etwa 1280 × 720 Pixeln, auf dem Handy wird alles passend kleiner.
 * Wer Dinge per JavaScript über der 3D-Welt platziert (Namensschilder, Schadenszahlen), rechnet mit vw/vh.
 */
/** Sichere Ränder (Notch, abgerundete Ecken, Home-Balken) in CSS-Pixeln, über ein unsichtbares Messelement */
function safeInsets() {
  let probe = document.getElementById('safe-probe');
  if (!probe) {
    probe = document.createElement('div');
    probe.id = 'safe-probe';
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const s = getComputedStyle(probe), n = (v) => parseFloat(v) || 0;
  return { t: n(s.paddingTop), r: n(s.paddingRight), b: n(s.paddingBottom), l: n(s.paddingLeft) };
}

export const UiScale = {
  value: 1,
  safe: { t: 0, r: 0, b: 0, l: 0 },
  /** Breite/Höhe des HUD in HUD-Pixeln (ohne die sicheren Ränder) */
  get vw() { return (innerWidth - this.safe.l - this.safe.r) / this.value; },
  get vh() { return (innerHeight - this.safe.t - this.safe.b) / this.value; },

  /** 3D-Bildschirmkoordinate (NDC −1…1, z. B. aus vector.project) → HUD-Pixel */
  ndcX(x) { return ((x + 1) / 2 * innerWidth - this.safe.l) / this.value; },
  ndcY(y) { return ((1 - y) / 2 * innerHeight - this.safe.t) / this.value; },
  /** Bildschirm-Pixel (clientX/Y, getBoundingClientRect) → HUD-Pixel */
  hudX(x) { return (x - this.safe.l) / this.value; },
  hudY(y) { return (y - this.safe.t) / this.value; },

  auto() {
    const R = UI_SCALE.ref;
    return Math.max(UI_SCALE.min, Math.min(UI_SCALE.max, innerWidth / R.w, innerHeight / R.h));
  },

  apply() {
    const want = Settings.get('uiScale');
    this.value = typeof want === 'number' ? want : this.auto();
    const hud = document.getElementById('hud');
    this.safe = safeInsets();
    if (hud) {
      // das HUD bleibt innerhalb der sicheren Ränder (Notch, Home-Balken); die 3D-Welt geht bis zum Rand
      const s = this.safe;
      hud.style.zoom = this.value;
      hud.style.setProperty('--ui', this.value);
      hud.style.left = `${s.l / this.value}px`;
      hud.style.top = `${s.t / this.value}px`;
      hud.style.width = `${this.vw}px`;
      hud.style.height = `${this.vh}px`;
    }
    // kurze Bildschirme (Handy quer): Platz sparen (z. B. Minikarte bei Touch ausblenden)
    document.body.dataset.short = innerHeight < 480 ? '1' : '';
  },
};
addEventListener('resize', () => UiScale.apply());
