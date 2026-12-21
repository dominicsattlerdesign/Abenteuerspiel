import { PAD_BUTTONS } from '../../data/input.js';
import { Settings } from '../../systems/Settings.js';
import { KeyboardMouseSource } from './KeyboardMouse.js';
import { GamepadSource } from './Gamepad.js';
import { TouchSource } from './Touch.js';
import { suggestInputMode, modeOf } from './detect.js';

export const ACTIONS = Object.keys(PAD_BUTTONS);

/**
 * Gemeinsames Eingabe-System für Controller, Maus & Tastatur und Touch.
 *
 * Das Spiel fragt nur Aktionen ab (input.pressed('attack'), input.move …), egal woher sie kommen.
 * Alle drei Quellen werden jeden Frame gelesen; das zuletzt benutzte Gerät ist `device`
 * ('keyboard' | 'xbox' | 'playstation' | 'generic' | 'touch'), daraus folgt `mode`
 * ('keyboard' | 'controller' | 'touch'). Tastenhinweise und Touch-Bedienelemente folgen dem Gerät:
 * Wird am Tablet ein Controller benutzt, verschwinden die Touch-Tasten von selbst.
 *
 * Die bevorzugte Eingabeart (Optionen, erster Start) steht in Settings 'inputMode'.
 */
export class Input {
  constructor(domElement) {
    this.onDeviceChange = null;
    this.onText = null;           // optional: Rückruf für echtes Tippen (Namenseingabe)
    this.move = { x: 0, y: 0 };   // Laufrichtung (-1..1), y = "nach oben" am Bildschirm
    // Der rechte Stick zielt absichtlich nicht – gezielt wird automatisch auf den nächsten Gegner (Player.js)
    this.stick = { x: 0, y: 0 };  // linker Stick roh (Menü-Navigation)
    this.rstick = { x: 0, y: 0 }; // rechter Stick roh (z. B. Figur im Inventar drehen)
    this._down = {}; this._prev = {};
    this.padActive = false;

    this.keyboard = new KeyboardMouseSource(this, domElement);
    this.pad = new GamepadSource(this);
    this.touch = new TouchSource(this);

    const pref = Settings.get('inputMode') || suggestInputMode(false);
    this.device = pref === 'controller' ? 'generic' : pref;
    this._applyBodyClass();
  }

  /** Eingabeart des aktiven Geräts: 'keyboard' | 'controller' | 'touch' */
  get mode() { return modeOf(this.device); }

  /** Vorschlag (für die Auswahl beim ersten Start) */
  suggest() { return suggestInputMode(this.pad.connected); }

  /** Bevorzugte Eingabeart festlegen (Optionen) und sofort darauf umschalten */
  setPreferred(mode) {
    Settings.set('inputMode', mode);
    if (mode === 'controller') this.use(this.pad.get() ? GamepadSource.detectType(this.pad.get().id) : 'generic');
    else this.use(mode);
  }

  /** Eine Quelle meldet Benutzung */
  use(device) {
    if (this.device === device) return;
    if (device !== 'touch') this.touch.clear();
    this.device = device;
    this._applyBodyClass();
    this.onDeviceChange?.(device);
  }

  /** Controller abgezogen: zurück zur bevorzugten Art (oder Maus & Tastatur) */
  lostDevice() {
    const pref = Settings.get('inputMode');
    this.use(pref === 'touch' ? 'touch' : 'keyboard');
  }

  _applyBodyClass() {
    const b = document.body;
    if (!b) return;
    b.dataset.input = this.mode;   // CSS: body[data-input="touch"] zeigt die Touch-Tasten
  }

  /** Einmal pro Frame aufrufen, bevor Spiellogik die Eingaben liest. */
  update() {
    this._prev = this._down;
    const frame = { down: {}, mx: 0, my: 0 };
    this.stick.x = this.stick.y = 0;
    this.rstick.x = this.rstick.y = 0;
    this.keyboard.poll(frame, ACTIONS);
    this.padActive = this.pad.poll(frame, ACTIONS, this);
    this.touch.poll(frame);
    this._down = frame.down;
    // Diagonalen nicht schneller als geradeaus
    let { mx, my } = frame;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    this.move.x = mx; this.move.y = my;
  }

  /** Taste wird gerade gehalten */
  held(action) { return !!this._down[action]; }
  /** Taste wurde in diesem Frame neu gedrückt */
  pressed(action) { return !!this._down[action] && !this._prev[action]; }

  /** Vibration: Controller oder (bei Touch) das Gerät selbst, falls unterstützt */
  rumble(strength = 0.5, ms = 120) {
    if (!Settings.get('rumble')) return; // in den Optionen abschaltbar
    if (this.mode === 'touch') { navigator.vibrate?.(Math.round(ms * Math.min(1, strength + 0.3))); return; }
    this.pad.rumble(strength, ms);
  }

  /** Kompatibilität: alter Name */
  static detectPadType(id) { return GamepadSource.detectType(id); }
  getPad() { return this.pad.get(); }
}
