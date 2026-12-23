import { DIFFICULTY, DEFAULT_SETTINGS } from '../data/settings.js';
import { GRAPHICS } from '../data/graphics.js';
import { STORAGE_KEYS } from './Storage.js';

/**
 * Optionen (Musik, Geräusche, Vibration, Schwierigkeit). Gelten für alle Spielstände
 * und werden im Browser gespeichert (localStorage), getrennt vom Spielstand.
 */
const KEY = STORAGE_KEYS.settings;

export const Settings = {
  values: { ...DEFAULT_SETTINGS },

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      this.values = { ...DEFAULT_SETTINGS, ...raw };
      if (!DIFFICULTY[this.values.difficulty]) this.values.difficulty = DEFAULT_SETTINGS.difficulty;
      if (this.values.graphics && !GRAPHICS[this.values.graphics]) this.values.graphics = null;   // unbekannte Stufe → neu wählen
    } catch { this.values = { ...DEFAULT_SETTINGS }; }
    return this.values;
  },

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.values)); } catch { /* privat-Modus o. ä. */ }
  },

  get(k) { return this.values[k]; },
  set(k, v) { this.values[k] = v; this.save(); },

  /** Aktuelle Schwierigkeit (Werte aus src/data/settings.js) */
  get difficulty() { return DIFFICULTY[this.values.difficulty]; },
};
Settings.load();
