/**
 * HUD für Phase 1: Titel, erkanntes Eingabegerät, passende Tastenhinweise, FPS.
 * Die Tastensymbole passen sich automatisch dem Controller an.
 */
export const BUTTON_LABELS = {
  xbox: {
    attack: ['A', '#3cb44b'], skill1: ['X', '#2f7bff'], skill2: ['Y', '#f5c400'], skill3: ['B', '#e6353b'],
    dodge: ['RB', '#555'], move: ['L', '#555'], aim: ['R', '#555'], pause: ['☰', '#555'],
  },
  playstation: {
    attack: ['✕', '#5b8cff'], skill1: ['□', '#e86fc4'], skill2: ['△', '#2fbf8f'], skill3: ['○', '#ff5a5a'],
    dodge: ['R1', '#555'], move: ['L', '#555'], aim: ['R', '#555'], pause: ['OPT', '#555'],
  },
  keyboard: {
    attack: ['Leer', '#555'], skill1: ['1', '#555'], skill2: ['2', '#555'], skill3: ['3', '#555'],
    dodge: ['⇧', '#555'], move: ['WASD', '#555'], aim: ['Maus', '#555'], pause: ['Esc', '#555'],
  },
};
BUTTON_LABELS.generic = BUTTON_LABELS.xbox;

const DEVICE_NAMES = {
  keyboard: '⌨️ Maus & Tastatur', xbox: '🎮 Xbox-Controller',
  playstation: '🎮 PlayStation-Controller', generic: '🎮 Controller',
};

export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="hud-title">✨ Funkelwald-Abenteuer ✨</div>
      <div class="hud-device"></div>
      <div class="hud-fps"></div>
      <div class="hud-hints"></div>`;
    this.deviceEl = root.querySelector('.hud-device');
    this.hintsEl = root.querySelector('.hud-hints');
    this.fpsEl = root.querySelector('.hud-fps');
    this.frames = 0; this.fpsTime = 0;
  }

  btn(device, action) {
    const [label, color] = (BUTTON_LABELS[device] || BUTTON_LABELS.keyboard)[action];
    return `<span class="btn" style="background:${color}">${label}</span>`;
  }

  setDevice(device) {
    this.deviceEl.textContent = DEVICE_NAMES[device] || DEVICE_NAMES.generic;
    this.hintsEl.innerHTML = `
      <span>${this.btn(device, 'move')}Laufen</span>
      <span>${this.btn(device, 'aim')}Zielen</span>
      <span>${this.btn(device, 'attack')}Angriff</span>
      <span>${this.btn(device, 'dodge')}Ausweichen</span>`;
  }

  update(dt) {
    this.frames++; this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fpsEl.textContent = `${Math.round(this.frames / this.fpsTime)} FPS`;
      this.frames = 0; this.fpsTime = 0;
    }
  }
}
