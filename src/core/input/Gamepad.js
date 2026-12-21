import { INPUT, PAD_BUTTONS } from '../../data/input.js';

/** Controller über die Gamepad API (Xbox, PlayStation, sonstige) */
export class GamepadSource {
  constructor(manager) {
    this.manager = manager;
    this.index = null;
    window.addEventListener('gamepadconnected', (e) => {
      this.index = e.gamepad.index;
      manager.use(GamepadSource.detectType(e.gamepad.id));
    });
    window.addEventListener('gamepaddisconnected', (e) => {
      if (this.index !== e.gamepad.index) return;
      this.index = null;
      manager.lostDevice();
    });
  }

  /** Erkennt anhand der Gamepad-ID, ob es ein PlayStation- oder Xbox-Controller ist. */
  static detectType(id = '') {
    const s = id.toLowerCase();
    // Xbox zuerst prüfen: auch Xbox-Pads heißen manchmal "Wireless Controller"
    if (/045e|xbox|xinput|microsoft/.test(s)) return 'xbox';
    if (/054c|playstation|dualshock|dualsense|wireless controller|ps4|ps5/.test(s)) return 'playstation';
    return 'generic';
  }

  get() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.index !== null && pads[this.index]) return pads[this.index];
    // Falls das "connected"-Event verpasst wurde: ersten verfügbaren Controller nehmen
    for (const p of pads) if (p) { this.index = p.index; return p; }
    return null;
  }

  get connected() { return !!this.get(); }

  /** true, wenn in diesem Frame etwas am Controller bewegt/gedrückt wurde */
  poll(frame, actions, m) {
    const pad = this.get();
    if (!pad) return false;
    const dz = INPUT.stickDeadzone;
    let used = false;
    const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0;
    if (Math.hypot(rx, ry) > dz) { m.rstick.x = rx; m.rstick.y = -ry; }
    const lx = pad.axes[0] || 0, ly = pad.axes[1] || 0;
    if (Math.hypot(lx, ly) > dz) { frame.mx += lx; frame.my -= ly; used = true; m.stick.x = lx; m.stick.y = -ly; }
    for (const a of actions) {
      const b = pad.buttons[PAD_BUTTONS[a]];
      if (b && (b.pressed || b.value > 0.5)) { frame.down[a] = true; used = true; }
    }
    if (used) this.manager.use(GamepadSource.detectType(pad.id));
    return used;
  }

  rumble(strength, ms) {
    const act = this.get()?.vibrationActuator;
    act?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }).catch(() => {});
  }
}
