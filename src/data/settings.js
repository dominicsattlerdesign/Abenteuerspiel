/**
 * Schwierigkeitsstufen – jederzeit im Pausenmenü unter „⚙️ Optionen“ umstellbar.
 *
 *   enemyDamage  Schaden, den Monster austeilen (1 = normal)
 *   enemyHealth  Lebenspunkte der Monster
 *   potionBonus  Tränke heilen so viel mehr (0.5 = +50 %)
 *   goldLoss     Anteil Gold, der beim Ohnmächtigwerden verloren geht
 *   loot         Mehr/weniger Beute (Faktor auf die Drop-Chancen)
 */
export const DIFFICULTY = {
  cozy: {
    name: '🌼 Gemütlich', note: 'Für kleine Abenteurer: Monster hauen sanft, Tränke heilen mehr.',
    enemyDamage: 0.6, enemyHealth: 0.8, potionBonus: 0.5, goldLoss: 0, loot: 1,
  },
  adventure: {
    name: '⚔️ Abenteuer', note: 'So ist das Spiel gedacht.',
    enemyDamage: 1, enemyHealth: 1, potionBonus: 0, goldLoss: 0.1, loot: 1,
  },
  brave: {
    name: '🔥 Mutig', note: 'Für Profis: stärkere Monster, dafür mehr Beute.',
    enemyDamage: 1.35, enemyHealth: 1.3, potionBonus: 0, goldLoss: 0.15, loot: 1.3,
  },
};
export const DIFFICULTY_ORDER = ['cozy', 'adventure', 'brave'];

/**
 * Grafikstufen – im Pausenmenü unter „⚙️ Optionen“ umstellbar.
 *   pixelRatio  max. Auflösungsfaktor (Retina-Displays)    shadows  Schattenauflösung (0 = aus)
 *   post        Nachbearbeitung an                          ao       Kontaktschatten ('full'|'half'|false)
 *   msaa        Kantenglättung im Render-Ziel               aa       zusätzliche Glättung ('smaa'|'fxaa'|null)
 *   decor       Faktor für Gras/Blumen-Menge
 */
export const GRAPHICS = {
  low:    { name: '🐢 Niedrig', pixelRatio: 1,    shadows: 1024, post: false, ao: false,  msaa: 0, aa: null,   decor: 0.5 },
  medium: { name: '🙂 Mittel',  pixelRatio: 1.25, shadows: 2048, post: true,  ao: false,  msaa: 0, aa: 'fxaa', decor: 0.8 },
  high:   { name: '✨ Hoch',    pixelRatio: 1.5,  shadows: 2048, post: true,  ao: 'half', msaa: 4, aa: null,   decor: 1 },
};
export const GRAPHICS_ORDER = ['low', 'medium', 'high'];
/**
 * Automatische Anpassung (abschaltbar in den Optionen):
 *   target   Ziel-Bilder pro Sekunde: darunter wird die Auflösung schrittweise bis 60 % gesenkt
 *   fps, seconds  reicht das nicht – länger als `seconds` unter `fps` → eine Grafikstufe tiefer
 */
export const AUTO_GRAPHICS = { target: 60, fps: 42, seconds: 5 };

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
  difficulty: 'adventure',
  graphics: 'high',
  autoGraphics: true,  // bei Ruckeln automatisch eine Stufe runter
};
