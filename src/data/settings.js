/**
 * Schwierigkeitsstufen – jederzeit im Pausenmenü unter „:settings: Optionen“ umstellbar.
 *
 *   enemyDamage  Schaden, den Monster austeilen (1 = normal)
 *   enemyHealth  Lebenspunkte der Monster
 *   potionBonus  Tränke heilen so viel mehr (0.5 = +50 %)
 *   goldLoss     Anteil Gold, der beim Ohnmächtigwerden verloren geht
 *   loot         Mehr/weniger Beute (Faktor auf die Drop-Chancen)
 */
export const DIFFICULTY = {
  cozy: {
    name: ':flower: Gemütlich', note: 'Für kleine Abenteurer: Monster hauen sanft, Tränke heilen mehr.',
    enemyDamage: 0.6, enemyHealth: 0.8, potionBonus: 0.5, goldLoss: 0, loot: 1,
  },
  adventure: {
    name: ':swords: Abenteuer', note: 'So ist das Spiel gedacht.',
    enemyDamage: 1, enemyHealth: 1, potionBonus: 0, goldLoss: 0.1, loot: 1,
  },
  brave: {
    name: ':el_fire: Mutig', note: 'Für Profis: stärkere Monster, dafür mehr Beute.',
    enemyDamage: 1.35, enemyHealth: 1.3, potionBonus: 0, goldLoss: 0.15, loot: 1.3,
  },
};
export const DIFFICULTY_ORDER = ['cozy', 'adventure', 'brave'];

// Grafikstufen und automatische Anpassung stehen jetzt in src/data/graphics.js
export { GRAPHICS, GRAPHICS_ORDER, AUTO_GRAPHICS } from './graphics.js';

/** Grundeinstellungen beim allerersten Start */
/**
 * Größe von HUD und Menüs. „auto“ richtet sich nach dem Bildschirm: ab 1280 × 720 Pixel 100 %,
 * kleinere Bildschirme (Handy) entsprechend kleiner, aber nie unter min. Die Touch-Tasten haben ihre eigene Größe.
 */
export const UI_SCALE = {
  ref: { w: 1280, h: 720 },
  min: 0.5, max: 1,
  steps: ['auto', 0.6, 0.75, 0.9, 1, 1.15],   // Optionen: „Schrift & Anzeige“
};

export const DEFAULT_SETTINGS = {
  music: 0.6,          // Musiklautstärke 0…1
  sfx: 0.8,            // Geräusche 0…1
  rumble: true,        // Vibration (Controller, bei Touch das Gerät)
  touchLayout: {},     // eigene Touch-Tasten: { id: { r, b, s } } (Layout-Editor, src/ui/TouchControls.js)
  touchOpacity: 0.85,  // Deckkraft der Touch-Tasten
  touchLefty: false,   // Linkshänder: Stick rechts, Tasten links
  uiScale: 'auto',     // Größe von HUD und Menüs (UI_SCALE)
  inputMode: null,     // bevorzugte Eingabe: 'controller' | 'keyboard' | 'touch' (null = beim ersten Start fragen)
  shake: 2,            // Kamerawackeln: 0 aus, 1 wenig, 2 normal (src/data/attacks.js → SHAKE_LEVELS)
  fx: 1,               // Effektstärke: 0 wenig, 1 normal, 2 viel (src/data/vfx.js → FX_LEVELS)
  numbers: true,       // Schadenszahlen anzeigen
  difficulty: 'adventure',
  graphics: null,      // Grafikstufe (src/data/graphics.js); null = beim ersten Start automatisch wählen (Leistungstest)
  autoGraphics: true,  // bei Ruckeln Auflösung senken, notfalls eine Stufe runter
  batterySaver: false, // „Akku sparen“: höchstens 30 Bilder pro Sekunde
};
