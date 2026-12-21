import { UI_SCALE } from '../data/settings.js';
import { Settings } from './Settings.js';

/**
 * Größe von HUD und Menüs (Option „Schrift & Anzeige“, Standard abhängig von der Bildschirmgröße).
 * Das ganze #hud wird mit CSS zoom verkleinert und dafür entsprechend größer angelegt: Innen sieht das HUD
 * immer einen Bildschirm von mindestens etwa 1280 × 720 Pixeln, auf dem Handy wird alles passend kleiner.
 * Wer Dinge per JavaScript über der 3D-Welt platziert (Namensschilder, Schadenszahlen), rechnet mit vw/vh.
 */
export const UiScale = {
  value: 1,
  /** Breite/Höhe des Bildschirms in HUD-Pixeln */
  get vw() { return innerWidth / this.value; },
  get vh() { return innerHeight / this.value; },

  auto() {
    const R = UI_SCALE.ref;
    return Math.max(UI_SCALE.min, Math.min(UI_SCALE.max, innerWidth / R.w, innerHeight / R.h));
  },

  apply() {
    const want = Settings.get('uiScale');
    this.value = typeof want === 'number' ? want : this.auto();
    const hud = document.getElementById('hud');
    if (hud) {
      hud.style.zoom = this.value;
      hud.style.setProperty('--ui', this.value);
      hud.style.width = `${innerWidth / this.value}px`;
      hud.style.height = `${innerHeight / this.value}px`;
    }
    // kurze Bildschirme (Handy quer): Platz sparen (z. B. Minikarte bei Touch ausblenden)
    document.body.dataset.short = innerHeight < 480 ? '1' : '';
  },
};
addEventListener('resize', () => UiScale.apply());
