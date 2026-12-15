import { INPUT } from '../data/config.js';
import { Settings } from '../systems/Settings.js';

/**
 * Einheitliche Eingabe für Gamepad (zuerst!) und Maus/Tastatur.
 *
 * Das Spiel fragt nur abstrakte Aktionen ab, z. B. input.pressed('attack'),
 * egal ob die Taste vom Controller oder von der Tastatur kommt.
 *
 * Gamepad-Belegung (Standard-Mapping der Gamepad API):
 *   0 = A / Kreuz      -> attack
 *   2 = X / Quadrat    -> skill1
 *   3 = Y / Dreieck    -> skill2
 *   1 = B / Kreis      -> skill3
 *   5 = RB / R1        -> dodge
 *   4 = LB / L1        -> potionHealth
 *   6 = LT / L2        -> potionMana
 *   7 = RT / R2        -> interact (aufheben, Truhe öffnen)
 *   9 = Start          -> pause
 *   8 = Select / Share -> inventory
 *  12–15 = Steuerkreuz -> up/down/left/right (in Menüs)
 *  13 = Steuerkreuz unten -> townPortal (im Spiel: Portal ins Dorf öffnen)
 *  12 = Steuerkreuz oben  -> map (große Karte)
 */
const PAD_BUTTONS = {
  attack: 0, skill1: 2, skill2: 3, skill3: 1,
  dodge: 5, potionHealth: 4, potionMana: 6,
  pause: 9, inventory: 8,
  interact: 7,                  // RT / R2: aufheben, Truhe öffnen
  tabL: 4, tabR: 5, skilltree: -1, // skilltree: nur Tastatur (K)             // in Menüs: Reiter wechseln (LB/RB)
  confirm: 0, back: 1,          // in Menüs: A/Kreuz = bestätigen, B/Kreis = zurück
  up: 12, down: 13, left: 14, right: 15,
  townPortal: 13,               // im Spiel: Steuerkreuz unten = Portal ins Dorf
  map: 12,                      // im Spiel: Steuerkreuz oben = große Karte
  legend: 2,                    // auf der Karte: X/Viereck = Legende ein/aus
};

// Tastatur-Alternative
const KEYS = {
  attack: ['Space'],
  skill1: ['Digit1'], skill2: ['Digit2'], skill3: ['Digit3'],
  dodge: ['ShiftLeft', 'ShiftRight'],
  potionHealth: ['KeyQ'], potionMana: ['KeyE'],
  pause: ['Escape', 'KeyP'], inventory: ['KeyI', 'Tab'],
  confirm: ['Enter', 'NumpadEnter'], back: ['Escape'], interact: ['KeyF'],
  tabL: ['KeyQ'], tabR: ['KeyE'], skilltree: ['KeyK'],
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  townPortal: ['KeyT'],
  map: ['KeyM'], legend: ['KeyL'],
};

export const ACTIONS = Object.keys(PAD_BUTTONS);

export class Input {
  constructor(domElement) {
    this.keys = new Set();
    this.mouse = { left: false };
    this.padIndex = null;
    /** 'keyboard' | 'xbox' | 'playstation' | 'generic' */
    this.device = 'keyboard';
    this.onDeviceChange = null;

    this.move = { x: 0, y: 0 };  // Laufrichtung (-1..1), y = "nach oben" am Bildschirm
    // Hinweis: Der rechte Stick ist absichtlich ohne Funktion –
    // gezielt wird automatisch auf den nächsten Gegner (siehe Player.js).
    this.stick = { x: 0, y: 0 }; // linker Stick roh (für Menü-Navigation)
    this.rstick = { x: 0, y: 0 }; // rechter Stick roh (z. B. Figur im Inventar drehen)
    this.onText = null; // optional: Rückruf für echtes Tippen (Namenseingabe)
    this._down = {};   // aktuell gedrückt
    this._prev = {};   // im letzten Frame gedrückt

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (this.onText && this.onText(e)) { e.preventDefault(); return; }
      this.keys.add(e.code);
      this._setDevice('keyboard');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouse.left = true; this._setDevice('keyboard'); }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; });
    domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('gamepadconnected', (e) => {
      this.padIndex = e.gamepad.index;
      this._setDevice(Input.detectPadType(e.gamepad.id));
    });
    window.addEventListener('gamepaddisconnected', (e) => {
      if (this.padIndex === e.gamepad.index) { this.padIndex = null; this._setDevice('keyboard'); }
    });
  }

  /** Erkennt anhand der Gamepad-ID, ob es ein PlayStation- oder Xbox-Controller ist. */
  static detectPadType(id = '') {
    const s = id.toLowerCase();
    // Xbox zuerst prüfen: auch Xbox-Pads heißen manchmal "Wireless Controller"
    if (/045e|xbox|xinput|microsoft/.test(s)) return 'xbox';
    if (/054c|playstation|dualshock|dualsense|wireless controller|ps4|ps5/.test(s)) return 'playstation';
    return 'generic';
  }

  _setDevice(d) {
    if (this.device !== d) {
      this.device = d;
      if (this.onDeviceChange) this.onDeviceChange(d);
    }
  }

  getPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.padIndex !== null && pads[this.padIndex]) return pads[this.padIndex];
    // Falls das "connected"-Event verpasst wurde: ersten verfügbaren Controller nehmen
    for (const p of pads) if (p) { this.padIndex = p.index; return p; }
    return null;
  }

  /** Einmal pro Frame aufrufen, bevor Spiellogik die Eingaben liest. */
  update() {
    this._prev = this._down;
    this._down = {};
    this.padActive = false; // wurde in diesem Frame ein Controller benutzt?
    let mx = 0, my = 0;

    // --- Tastatur ---
    if (this.keys.has('KeyW')) my += 1;
    if (this.keys.has('KeyS')) my -= 1;
    if (this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('KeyD')) mx += 1;
    for (const a of ACTIONS) {
      if (KEYS[a].some((k) => this.keys.has(k))) this._down[a] = true;
    }
    if (this.mouse.left) this._down.attack = true;

    // --- Gamepad ---
    const pad = this.getPad();
    this.stick.x = 0; this.stick.y = 0;
    this.rstick.x = 0; this.rstick.y = 0;
    if (pad) {
      const dz = INPUT.stickDeadzone;
      const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0;
      if (Math.hypot(rx, ry) > dz) { this.rstick.x = rx; this.rstick.y = -ry; }
      const lx = pad.axes[0] || 0, ly = pad.axes[1] || 0;
      let anyPad = false;
      if (Math.hypot(lx, ly) > dz) { mx += lx; my -= ly; anyPad = true; this.stick.x = lx; this.stick.y = -ly; }
      for (const a of ACTIONS) {
        const b = pad.buttons[PAD_BUTTONS[a]];
        if (b && (b.pressed || b.value > 0.5)) { this._down[a] = true; anyPad = true; }
      }
      if (anyPad) this._setDevice(Input.detectPadType(pad.id));
      this.padActive = anyPad;
    }

    // Diagonalen nicht schneller als geradeaus
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    this.move.x = mx; this.move.y = my;
  }

  /** Taste wird gerade gehalten */
  held(action) { return !!this._down[action]; }
  /** Taste wurde in diesem Frame neu gedrückt */
  pressed(action) { return !!this._down[action] && !this._prev[action]; }

  /** Controller-Vibration (falls unterstützt). */
  rumble(strength = 0.5, ms = 120) {
    if (!Settings.get('rumble')) return; // in den Optionen abschaltbar
    const pad = this.getPad();
    const act = pad && pad.vibrationActuator;
    if (act && act.playEffect) {
      act.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 })
        .catch(() => {});
    }
  }
}
