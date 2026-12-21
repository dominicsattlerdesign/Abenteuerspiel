import { KEYS, MOVE_KEYS } from '../../data/input.js';

/** Maus & Tastatur: WASD laufen, Tasten laut src/data/input.js, linke Maustaste = Angriff */
export class KeyboardMouseSource {
  constructor(manager, domElement) {
    this.keys = new Set();
    this.mouseLeft = false;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (manager.onText && manager.onText(e)) { e.preventDefault(); return; }
      this.keys.add(e.code);
      manager.use('keyboard');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseLeft = false; });
    // Pointer-Events: ein Finger auf dem Bildschirm ist keine Maus (sonst würde jedes Tippen angreifen)
    domElement.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      this.mouseLeft = true;
      manager.use('keyboard');
    });
    window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) this.mouseLeft = false; });
    domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Schreibt gedrückte Aktionen und Laufrichtung in frame */
  poll(frame, actions) {
    const k = this.keys;
    if (k.has(MOVE_KEYS.up)) frame.my += 1;
    if (k.has(MOVE_KEYS.down)) frame.my -= 1;
    if (k.has(MOVE_KEYS.left)) frame.mx -= 1;
    if (k.has(MOVE_KEYS.right)) frame.mx += 1;
    for (const a of actions) if (KEYS[a]?.some((c) => k.has(c))) frame.down[a] = true;
    if (this.mouseLeft) frame.down.attack = true;
  }
}
