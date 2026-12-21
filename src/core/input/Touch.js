/**
 * Touch: virtuelle Steuerung (Stick + Tasten). Die Oberfläche dazu (src/ui/TouchControls.js)
 * meldet hier nur, was gedrückt ist; das Spiel liest es wie jede andere Eingabe.
 */
export class TouchSource {
  constructor(manager) {
    this.manager = manager;
    this.move = { x: 0, y: 0 };   // virtueller Stick (-1…1), y = nach oben am Bildschirm
    this.held = new Set();        // gehaltene Tasten
    this.taps = new Set();        // kurz getippt: genau einen Frame gedrückt
    this.aim = null;              // Zielrichtung/-ort einer Fähigkeit (Bildschirm-Richtung), siehe TouchControls
    // Jede Berührung macht Touch zum aktiven Gerät (Bedienelemente erscheinen, Hinweise passen sich an)
    window.addEventListener('touchstart', () => manager.use('touch'), { passive: true, capture: true });
  }

  setMove(x, y) { this.move.x = x; this.move.y = y; }
  setHeld(action, on) { if (on) this.held.add(action); else this.held.delete(action); }
  tap(action) { this.taps.add(action); }
  clear() { this.held.clear(); this.taps.clear(); this.move.x = this.move.y = 0; this.aim = null; }

  poll(frame) {
    frame.mx += this.move.x; frame.my += this.move.y;
    for (const a of this.held) frame.down[a] = true;
    for (const a of this.taps) frame.down[a] = true;
    this.taps.clear();
  }
}
