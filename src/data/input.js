/**
 * Eingabe: Belegungen und Werte für Controller, Maus & Tastatur und Touch.
 * Das Spiel fragt nur Aktionen ab (input.pressed('attack')); welche Taste dazu gehört, steht hier.
 */

export const INPUT = {
  stickDeadzone: 0.2,
};

/** Die drei Eingabearten (Auswahl beim ersten Start und in den Optionen) */
export const INPUT_MODES = {
  controller: { icon: ':gamepad:', name: 'Controller', note: 'Xbox, PlayStation oder ähnlich' },
  keyboard:   { icon: ':keyboard:', name: 'Maus & Tastatur', note: 'WASD laufen, Leertaste angreifen' },
  touch:      { icon: ':touch_tap:', name: 'Touch (Bildschirm)', note: 'Handy oder Tablet' },
};
export const INPUT_MODE_ORDER = ['controller', 'keyboard', 'touch'];

/**
 * Gamepad-Belegung (Standard-Mapping der Gamepad API):
 *   0 = A / Kreuz      -> attack            2 = X / Quadrat -> skill1
 *   3 = Y / Dreieck    -> skill2            1 = B / Kreis   -> skill3
 *   5 = RB / R1        -> dodge             4 = LB / L1     -> potionHealth
 *   6 = LT / L2        -> potionMana        7 = RT / R2     -> interact
 *   9 = Start          -> pause             8 = Select      -> inventory
 *  12–15 = Steuerkreuz -> up/down/left/right (in Menüs); im Spiel oben = Karte, unten = Portal
 */
export const PAD_BUTTONS = {
  attack: 0, skill1: 2, skill2: 3, skill3: 1,
  dodge: 5, potionHealth: 4, potionMana: 6,
  pause: 9, inventory: 8,
  interact: 7,
  tabL: 4, tabR: 5, skilltree: -1, // skilltree: nur Tastatur (K) bzw. Touch-Taste
  confirm: 0, back: 1,
  up: 12, down: 13, left: 14, right: 15,
  townPortal: 13, map: 12,
  legend: 2,
  questlog: -1,                    // nur Tastatur (J) bzw. Touch-Taste
};

/** Tastatur-Belegung */
export const KEYS = {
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
  questlog: ['KeyJ'],
};
export const MOVE_KEYS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
